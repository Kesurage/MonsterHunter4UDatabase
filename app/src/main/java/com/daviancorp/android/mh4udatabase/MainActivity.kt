package com.daviancorp.android.mh4udatabase

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import android.util.Base64

/**
 * Single-activity shell hosting the offline web app in assets/www.
 *
 * The app's UI is a self-contained bundle (HTML/CSS/JS/JSON data) so it stays
 * fast and fully offline. Requests to VIRTUAL_HOST are intercepted and mapped
 * onto packaged assets, which keeps XHR/fetch same-origin and avoids the
 * file:// restrictions of modern WebViews.
 *
 * Navigation is stack-based inside the web layer (MH.go / MH.androidBack):
 * the hardware back button asks the app to pop one view and only exits when
 * the stack is empty.
 *
 * MHNative is the Save Monitor bridge: the web layer asks it to pick a save
 * folder (SAF tree), then lists/reads/stat()s files under it so the app can
 * track a real MH4U save (4u-native port folder, Checkpoint/JKSM dump,
 * Citra/Azahar user folder). The bridge is strictly read-only.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val VIRTUAL_HOST = "mh4u.internal"
        private const val START_URL = "https://$VIRTUAL_HOST/www/index.html"
        private const val PREFS = "mh4u"
        private const val PREF_TREE = "save_tree_uri"
        private const val PREF_DIRECT_ROOT = "save_direct_root"

        /* the 4u-native port's own save model (its SaveFolder.java) */
        private val TITLES = arrayOf("00126300", "00126100")   // USA, Europe
        private const val ZEROS = "00000000000000000000000000000000"
        private const val PORT_GAME = "MH4U"                    // khorne-ports/MH4U
        private const val PORT_SUB = "MH4U save"               // its export subfolder
        private val SCAN_SKIP = setOf(
            "Android", "DCIM", "Pictures", "Screenshots", "Movies", "Music", "Alarms",
            "Notifications", "Ringtones", "Podcasts", "Audiobooks", "Fonts", "Recordings"
        )
    }

    private lateinit var webView: WebView
    private var saveTree: Uri? = null
    private var scanCache: String? = null   // last background scan result (JSON array)

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        saveTree = getSharedPreferences(PREFS, MODE_PRIVATE).getString(PREF_TREE, null)?.let(Uri::parse)

        val root = FrameLayout(this)
        root.fitsSystemWindows = true
        root.setBackgroundColor(Color.parseColor("#14100d"))
        root.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(root)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true          // localStorage: favorites, mode, saved sets
            loadWithOverviewMode = true
            useWideViewPort = true
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            @Suppress("DEPRECATION")
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false
            // No zoom at all: double-taps always tap buttons (never zoom),
            // so no press is ever eaten by a zoom gesture.
            setSupportZoom(false)
            builtInZoomControls = false
            // System font scale support
            @Suppress("DEPRECATION")
            textZoom = resources.configuration.fontScale.let { fs -> (fs * 100).toInt() }
        }
        // A dark app on a dark page: let the web theme own the look.
        webView.setBackgroundColor(Color.parseColor("#14100d"))
        webView.isVerticalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER

        // Save Monitor bridge (read-only SAF access to the chosen save folder)
        webView.addJavascriptInterface(SaveBridge(), "MHNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val url = request.url
                if (url.host == VIRTUAL_HOST) {
                    val path = url.path ?: return null
                    return serveAsset(path)
                }
                return null
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                // Everything in-app is served from the virtual host.
                // Any other host would be an external link: never happens
                // in this offline bundle, but block it just in case.
                return request.url.host != VIRTUAL_HOST
            }
        }

        // Hardware back: delegate to the web layer's own view stack. If the
        // page says there is nothing to pop (or fails to answer), exit.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            private var waitingForJs = false
            private val handler = Handler(Looper.getMainLooper())

            override fun handleOnBackPressed() {
                if (waitingForJs) return
                waitingForJs = true
                val timeout = Runnable {
                    if (waitingForJs) {
                        waitingForJs = false
                        finish()
                    }
                }
                handler.postDelayed(timeout, 400)
                webView.evaluateJavascript("MH.androidBack()") { result ->
                    handler.removeCallbacks(timeout)
                    waitingForJs = false
                    if (!isFinishing) {
                        // result is a JSON-encoded string: "handled" or "exit"
                        if (result == "\"exit\"" || result == "null" || result == "undefined") {
                            finish()
                        }
                        // "handled": the web layer popped its stack — do nothing.
                    }
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(START_URL)
        }
    }

    /* ------------------------------------------------------------------ */
    /* Save Status bridge. Primary path: plain java.io.File access to the  */
    /* save folder — exactly how the 4u-native port itself reads its save  */
    /* (the port's SaveFolder.java: All files access, the sdmc/ layout,    */
    /* the khorne-ports/MH4U shared folder, "MH4U save" subfolders, the    */
    /* in-use marker files). SAF stays as a fallback for SD-card folders.  */
    /* The bridge is strictly read-only for the save.                      */
    private inner class SaveBridge {

        private fun prefs() = getSharedPreferences(PREFS, MODE_PRIVATE)

        /** Launch the SAF folder picker; JS learns the outcome via MHSave._onPick. */
        @JavascriptInterface
        fun pickFolder() {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            }
            runOnUiThread { startActivityForResult(intent, 4101) }
        }

        @JavascriptInterface
        fun savedFolder(): String = saveTree?.toString() ?: ""

        /** Forget the SAF folder and release its permission. */
        @JavascriptInterface
        fun forgetFolder() {
            saveTree?.let {
                try {
                    contentResolver.releasePersistableUriPermission(
                        it, Intent.FLAG_GRANT_READ_URI_PERMISSION
                    )
                } catch (_: Exception) {}
            }
            saveTree = null
            prefs().edit().remove(PREF_TREE).apply()
        }

        /* ---- access + the port's own folder model ---- */

        /** True when the app can read storage directly — the port's own permission model. */
        @JavascriptInterface
        fun allFilesAccess(): Boolean {
            return if (Build.VERSION.SDK_INT >= 30) Environment.isExternalStorageManager()
            else checkSelfPermission(android.Manifest.permission.READ_EXTERNAL_STORAGE) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
        }

        /** Open the system "All files access" screen (Android 11+), or ask
         *  for storage permission on older Androids. */
        @JavascriptInterface
        fun requestAllFiles() {
            if (Build.VERSION.SDK_INT >= 30) {
                try {
                    startActivity(
                        Intent(
                            android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                            Uri.parse("package:$packageName")
                        )
                    )
                } catch (e: Exception) {
                    startActivity(Intent(android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
                }
            } else {
                androidx.core.app.ActivityCompat.requestPermissions(
                    this@MainActivity,
                    arrayOf(
                        android.Manifest.permission.READ_EXTERNAL_STORAGE,
                        android.Manifest.permission.WRITE_EXTERNAL_STORAGE
                    ),
                    4102
                )
            }
        }

        /** A folder holds an MH4U save the way the port's own describe() sees one:
         *  a 512-byte system file in the sdmc/ title layout. */
        private fun holdsSave(dir: File): Boolean {
            for (t in TITLES) {
                val system = File(dir, "sdmc/Nintendo 3DS/$ZEROS/$ZEROS/title/00040000/$t/data/00000001/system")
                if (system.isFile && system.length() == 512L) return true
            }
            return false
        }

        /** The port's resolve(): khorne-ports/<game>, a folder that already holds
         *  a save, or its "MH4U save" subfolder; null when none of those. */
        private fun resolveCandidate(dir: File): File? {
            if (dir.name == PORT_GAME && dir.parentFile?.name == "khorne-ports" && holdsSave(dir)) return dir
            if (holdsSave(dir)) return dir
            val sub = File(dir, PORT_SUB)
            if (holdsSave(sub)) return sub
            return null
        }

        /** The roots the port itself knows about, in its order of preference. */
        private fun storages(): List<File> {
            val out = ArrayList<File>()
            try { out.add(Environment.getExternalStorageDirectory()) } catch (_: Exception) {}
            try {
                Environment.getExternalStorageDirectory().parentFile?.listFiles()?.forEach {
                    if (it.isDirectory && it.canRead() &&
                        it.name.matches(Regex("^[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}$"))) out.add(it)
                }
            } catch (_: Exception) {}
            return out
        }

        /** Every save folder the app can find on its own: the port's shared
         *  khorne-ports folder, the port's own folder (readable on older
         *  Androids), and a shallow scan for exports and Checkpoint dumps. */
        @JavascriptInterface
        fun directRoots(): String {
            val arr = JSONArray()
            if (!allFilesAccess()) return arr.toString()
            for (s in storages()) {
                for (k in arrayOf(
                    File(s, "khorne-ports/$PORT_GAME"),
                    File(s, "khorne-ports-test/$PORT_GAME"),
                    File(s, "Android/data/com.mh4u.native/files/user")
                )) {
                    resolveCandidate(k)?.let { arr.put(it.absolutePath) }
                }
            }
            /* a shallow, bounded scan: any top-level folder (and one level in)
             * that holds a save directly or in its "MH4U save" subfolder.
             * Hard wall-clock deadline — big storages must never stall the
             * first run for minutes behind a spinner. */
            val deadline = android.os.SystemClock.elapsedRealtime() + 6000
            directRootsOuter@ for (s in storages()) {
                val top = try { s.listFiles()?.filter { it.isDirectory } ?: continue } catch (_: Exception) { continue }
                var checked = 0
                for (d in top) {
                    if (checked++ > 120) break
                    if (android.os.SystemClock.elapsedRealtime() > deadline) break@directRootsOuter
                    if (d.name in SCAN_SKIP || d.name.startsWith(".")) continue
                    try {
                        resolveCandidate(d)?.let { arr.put(it.absolutePath) }
                        if (android.os.SystemClock.elapsedRealtime() > deadline) break@directRootsOuter
                        val inner = d.listFiles()?.filter { it.isDirectory } ?: continue
                        var innerChecked = 0
                        for (e in inner) {
                            if (innerChecked++ > 25) break
                            if (e.name.startsWith(".")) continue
                            resolveCandidate(e)?.let { arr.put(it.absolutePath) }
                        }
                    } catch (_: Exception) {}
                }
            }
            /* de-duplicate, keep order */
            val seen = HashSet<String>()
            val out = JSONArray()
            for (i in 0 until arr.length()) {
                val p = arr.optString(i)
                if (seen.add(p)) out.put(p)
            }
            return out.toString()
        }

        /** Everything the web layer needs to decide, in one call. This is
         *  FAST: it never scans. A folder picked before through the system
         *  picker is migrated on the spot to a direct root (reading through
         *  the picker queries every file one by one and is far slower), and
         *  new scans run in the background via scanAsync(). */
        @JavascriptInterface
        fun getSaveMode(): String {
            val o = JSONObject()
            o.put("granted", allFilesAccess())
            var mode = "none"
            val saved = prefs().getString(PREF_DIRECT_ROOT, null)
            if (saved != null) {
                val f = File(saved)
                if (f.isDirectory && f.canRead()) mode = "direct"
                else prefs().edit().remove(PREF_DIRECT_ROOT).apply()
            }
            if (mode == "none" && saveTree != null) {
                mode = if (try { migrateSafTree() } catch (_: Exception) { false }) "direct" else "saf"
            }
            o.put("mode", mode)
            if (mode == "direct") o.put("root", prefs().getString(PREF_DIRECT_ROOT, null))
            return o.toString()
        }

        /** Convert a previously picked SAF folder into a direct root: the
         *  picker's document id "primary:<path>" maps to the primary
         *  storage, which All files access can read directly. */
        private fun migrateSafTree(): Boolean {
            if (!allFilesAccess()) return false
            val tree = saveTree ?: return false
            val docId = try { DocumentsContract.getTreeDocumentId(tree) } catch (_: Exception) { return false }
            if (!docId.startsWith("primary:") || docId.length <= "primary:".length) return false
            val dir = File(Environment.getExternalStorageDirectory(), docId.substring("primary:".length))
            if (!dir.isDirectory || !dir.canRead()) return false
            val resolved = resolveCandidate(dir) ?: return false
            return setDirectRoot(resolved.absolutePath)
        }

        /* ---- background scanning: never on the bridge thread ---- */

        /** Look for save folders in the background and hand the result to
         *  MHSave._onScan(jsonArrayString) on the UI thread. The result is
         *  cached for the app's run, so opening the section again is
         *  instant; rescanAsync() clears the cache. */
        @JavascriptInterface
        fun scanAsync() {
            scanCache?.let { pushScan(it); return }
            Thread {
                val result = try { directRoots() } catch (e: Exception) { "[]" }
                if (allFilesAccess()) scanCache = result
                pushScan(result)
            }.start()
        }

        /** A re-check after a change (permission granted, save exported):
         *  forget the cached scan and look again. */
        @JavascriptInterface
        fun rescanAsync() {
            scanCache = null
            scanAsync()
        }

        private fun pushScan(json: String) {
            val payload = JSONObject.quote(json)
            runOnUiThread {
                try {
                    webView.evaluateJavascript(
                        "if(window.MHSave&&MHSave._onScan)MHSave._onScan($payload)", null
                    )
                } catch (_: Exception) {}
            }
        }

        /** Choose a found folder (absolute path) as the direct root. */
        @JavascriptInterface
        fun setDirectRoot(path: String): Boolean {
            val f = File(path)
            if (!f.isDirectory || !f.canRead()) return false
            prefs().edit().putString(PREF_DIRECT_ROOT, path).apply()
            return true
        }

        /** Back to auto: forget the chosen direct root. */
        @JavascriptInterface
        fun clearDirectRoot() {
            prefs().edit().remove(PREF_DIRECT_ROOT).apply()
        }

        /* ---- direct I/O: plain File reads, fast enough to feel instant ---- */

        @JavascriptInterface
        fun listFilesDirect(root: String): String {
            return try {
                val out = JSONArray()
                walkDirect(File(root), "", out, 0)
                out.toString()
            } catch (e: Exception) { "[]" }
        }

        private fun walkDirect(dir: File, rel: String, out: JSONArray, depth: Int) {
            if (depth > 12 || out.length() > 3000) return
            val kids = try { dir.listFiles() } catch (_: Exception) { null } ?: return
            for (k in kids) {
                if (out.length() > 3000) return
                val childRel = if (rel.isEmpty()) k.name else "$rel/${k.name}"
                val o = JSONObject()
                o.put("p", childRel)
                o.put("s", try { k.length() } catch (_: Exception) { 0L })
                o.put("m", try { k.lastModified() / 1000 } catch (_: Exception) { 0L })
                out.put(o)
                if (k.isDirectory) walkDirect(k, childRel, out, depth + 1)
            }
        }

        @JavascriptInterface
        fun readFileBase64Direct(root: String, path: String): String {
            return try {
                val bytes = File(root, path).readBytes()
                Base64.encodeToString(bytes, Base64.NO_WRAP)
            } catch (e: Exception) { "" }
        }

        @JavascriptInterface
        fun statFilesDirect(root: String, pathsJson: String): String {
            val out = JSONArray()
            try {
                val paths = JSONArray(pathsJson)
                for (i in 0 until paths.length()) {
                    val p = paths.optString(i, "")
                    if (p.isEmpty()) continue
                    val obj = JSONObject()
                    obj.put("p", p)
                    try {
                        val f = File(root, p)
                        obj.put("s", f.length())
                        obj.put("m", f.lastModified() / 1000)
                    } catch (e: Exception) { obj.put("s", 0L); obj.put("m", 0L) }
                    out.put(obj)
                }
            } catch (e: Exception) { /* malformed input: empty result */ }
            return out.toString()
        }

        /* ---- SAF fallback (SD-card folders, exotic locations) ---- */

        /** Recursively list the SAF folder: JSON [{p, s, m}] of relative paths.
         *  The save never sits loose in a big tree: it lives under one of the
         *  known roots (the port's shared folder, an export, a dump's sdmc).
         *  Probe those first so a storage-root pick finds the port save
         *  instantly; the bounded full walk stays as the fallback. */
        @JavascriptInterface
        fun listFiles(): String {
            val tree = saveTree ?: return "[]"
            return try {
                val root = DocumentsContract.getTreeDocumentId(tree)
                val out = JSONArray()
                var probed = false
                for (rel in arrayOf(
                    "khorne-ports/MH4U", "MH4U", "MH4U save", "sdmc", "Checkpoint", "JKSM"
                )) {
                    if (probeDir(tree, "$root/$rel", rel, out)) probed = true
                }
                if (!probed) walkTree(tree, root, "", out, 0)
                out.toString()
            } catch (e: Exception) { "[]" }
        }

        /** Walk one known subfolder if it exists under the picked tree;
         *  true when it produced anything. */
        private fun probeDir(tree: Uri, docId: String, rel: String, out: JSONArray): Boolean {
            return try {
                val uri = DocumentsContract.buildDocumentUriUsingTree(tree, docId)
                var isDir = false
                contentResolver.query(
                    uri, arrayOf(DocumentsContract.Document.COLUMN_MIME_TYPE), null, null, null
                )?.use { c -> if (c.moveToFirst()) isDir = c.getString(0) == DocumentsContract.Document.MIME_TYPE_DIR }
                if (!isDir) return false
                walkTree(tree, docId, rel, out, 0)
                out.length() > 0
            } catch (_: Exception) { false }
        }

        /** Read one file (relative path) as base64. */
        @JavascriptInterface
        fun readFileBase64(path: String): String {
            val tree = saveTree ?: return ""
            return try {
                val docId = DocumentsContract.getTreeDocumentId(tree) + "/" + path
                val uri = DocumentsContract.buildDocumentUriUsingTree(tree, docId)
                val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return ""
                Base64.encodeToString(bytes, Base64.NO_WRAP)
            } catch (e: Exception) { "" }
        }

        /** Stat several files: JSON [{p, s, m}] (m = mtime seconds, 0 if unknown). */
        @JavascriptInterface
        fun statFiles(pathsJson: String): String {
            val tree = saveTree ?: return "[]"
            val out = JSONArray()
            try {
                val paths = JSONArray(pathsJson)
                for (i in 0 until paths.length()) {
                    val p = paths.optString(i, "")
                    if (p.isEmpty()) continue
                    val obj = JSONObject()
                    obj.put("p", p)
                    try {
                        val docId = DocumentsContract.getTreeDocumentId(tree) + "/" + p
                        val uri = DocumentsContract.buildDocumentUriUsingTree(tree, docId)
                        contentResolver.query(uri, null, null, null, null)?.use { c ->
                            if (c.moveToFirst()) {
                                val si = c.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
                                val mi = c.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
                                obj.put("s", if (si >= 0) c.getLong(si) else 0L)
                                obj.put("m", if (mi >= 0) c.getLong(mi) / 1000 else 0L)
                            } else { obj.put("s", 0L); obj.put("m", 0L) }
                        } ?: { obj.put("s", 0L); obj.put("m", 0L) }()
                    } catch (e: Exception) { obj.put("s", 0L); obj.put("m", 0L) }
                    out.put(obj)
                }
            } catch (e: Exception) { /* malformed input: empty result */ }
            return out.toString()
        }

        /** SAF walk bounded so a mis-picked folder can't hang the app. */
        private fun walkTree(tree: Uri, parentDocId: String, rel: String, out: JSONArray, depth: Int) {
            if (depth > 16 || out.length() > 8000) return
            val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentDocId)
            contentResolver.query(
                children,
                arrayOf(
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE,
                    DocumentsContract.Document.COLUMN_SIZE,
                    DocumentsContract.Document.COLUMN_LAST_MODIFIED
                ),
                null, null, null
            )?.use { c ->
                while (c.moveToNext() && out.length() <= 8000) {
                    val docId = c.getString(0)
                    val name = c.getString(1) ?: continue
                    val mime = c.getString(2) ?: ""
                    val size = c.getLong(3)
                    val mtime = c.getLong(4) / 1000
                    val childRel = if (rel.isEmpty()) name else "$rel/$name"
                    val obj = JSONObject()
                    obj.put("p", childRel)
                    obj.put("s", size)
                    obj.put("m", mtime)
                    out.put(obj)
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        walkTree(tree, docId, childRel, out, depth + 1)
                    }
                }
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 4101) return
        var ok = false
        if (resultCode == RESULT_OK && data?.data != null) {
            val uri = data.data!!
            try {
                contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                )
            } catch (_: Exception) {
                // some pickers grant read only; persist what we can
                try {
                    contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } catch (_: Exception) {}
            }
            saveTree = uri
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                .putString(PREF_TREE, uri.toString()).apply()
            ok = true
        }
        val msg = if (ok) "'ok'" else "'cancel'"
        webView.post {
            webView.evaluateJavascript("if(window.MHSave)MHSave._onPick($msg)", null)
        }
    }

    /** Map a /www/... virtual path to a packaged asset and guess its MIME type. */
    private fun serveAsset(path: String): WebResourceResponse? {
        val clean = path.removePrefix("/").substringBefore("#").substringBefore("?")
        val ext = clean.substringAfterLast('.', "").lowercase()
        val mime = when (ext) {
            "html" -> "text/html"
            "css" -> "text/css"
            "js" -> "application/javascript"
            "json" -> "application/json"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "svg" -> "image/svg+xml"
            "webp" -> "image/webp"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "wav" -> "audio/wav"
            "mp3" -> "audio/mpeg"
            else -> "application/octet-stream"
        }
        return try {
            val stream: InputStream = assets.open(clean) ?: return null
            WebResourceResponse(mime, null, stream)
        } catch (e: Exception) {
            null
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        webView.onResume()
        super.onResume()
        // Returning from the All-files-access screen (or the SAF picker):
        // let the web layer re-check on its own instead of waiting for a
        // manual re-check tap.
        try {
            webView.evaluateJavascript(
                "if(window.MHSave&&MHSave._onResume)MHSave._onResume()", null
            )
        } catch (_: Exception) {}
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // Keep the web app's own text zoom in sync with system font scale.
        @Suppress("DEPRECATION")
        webView.settings.textZoom = (newConfig.fontScale * 100).toInt()
    }
}
