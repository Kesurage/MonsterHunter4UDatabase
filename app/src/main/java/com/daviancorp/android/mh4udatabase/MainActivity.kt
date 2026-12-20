package com.daviancorp.android.mh4udatabase

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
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
    }

    private lateinit var webView: WebView
    private var saveTree: Uri? = null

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
    /* Save Monitor bridge: every method runs on the JS bridge thread and  */
    /* returns plain strings the web layer JSON-parses.                    */
    private inner class SaveBridge {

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

        /** Forget the save folder and release its permission. */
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
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove(PREF_TREE).apply()
        }

        /** Recursively list the folder: JSON [{p, s, m}] of relative paths. */
        @JavascriptInterface
        fun listFiles(): String {
            val tree = saveTree ?: return "[]"
            return try {
                val root = DocumentsContract.getTreeDocumentId(tree)
                val out = JSONArray()
                walkTree(tree, root, "", out, 0)
                out.toString()
            } catch (e: Exception) { "[]" }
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

        /** BFS/DFS walk bounded so a mis-picked folder can't hang the app. */
        private fun walkTree(tree: Uri, parentDocId: String, rel: String, out: JSONArray, depth: Int) {
            if (depth > 10 || out.length() > 4000) return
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
                while (c.moveToNext() && out.length() <= 4000) {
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
