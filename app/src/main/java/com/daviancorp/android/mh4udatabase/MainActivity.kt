package com.daviancorp.android.mh4udatabase

import android.annotation.SuppressLint
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import java.io.InputStream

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
 * the stack is empty — unlike WebView history, which would loop through every
 * hash change this side of the splash screen.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val VIRTUAL_HOST = "mh4u.internal"
        private const val START_URL = "https://$VIRTUAL_HOST/www/index.html"
    }

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)

        // Inset-safe container: on notch/cutout devices the WebView lays out
        // below the status bar instead of drawing behind the cutout.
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
        super.onResume()
        webView.onResume()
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
