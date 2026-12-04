package com.mihon.stream

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.util.concurrent.Executors

@InvokeArg
class ResolveArgs {
    lateinit var videoId: String
}

@InvokeArg
class NowPlayingArgs {
    var title: String = ""
    var artist: String = ""
    var artwork: String? = null
    var playing: Boolean = false
    var positionMs: Long = 0
    var durationMs: Long = 0
}

/**
 * Masaüstündeki yt-dlp'nin Android karşılığı: bir YouTube video kimliği için
 * doğrudan indirilebilir ses adresini bulur. İndirme işini Rust tarafı yapar.
 */
@TauriPlugin
class StreamPlugin(private val hostActivity: Activity) : Plugin(hostActivity) {

    private val worker = Executors.newFixedThreadPool(2)
    private val main = Handler(Looper.getMainLooper())

    override fun load(webView: WebView) {
        MediaBridge.webView = webView
    }

    /** Çalan parça değişti / oynatma durumu değişti: bildirim ve kilit ekranını güncelle. */
    @Command
    fun updateNowPlaying(invoke: Invoke) {
        val a = invoke.parseArgs(NowPlayingArgs::class.java)
        val np = NowPlaying(
            title = a.title,
            artist = a.artist,
            artwork = a.artwork,
            playing = a.playing,
            positionMs = a.positionMs.coerceAtLeast(0),
            durationMs = a.durationMs.coerceAtLeast(0),
        )
        val ctx = hostActivity.applicationContext
        main.post { MediaPlaybackService.update(ctx, np) }
        invoke.resolve()
    }

    @Command
    fun stopNowPlaying(invoke: Invoke) {
        main.post { MediaPlaybackService.stop() }
        invoke.resolve()
    }

    @Command
    fun resolveAudio(invoke: Invoke) {
        val videoId = invoke.parseArgs(ResolveArgs::class.java).videoId
        if (!AudioResolver.isValidVideoId(videoId)) {
            invoke.reject("Geçersiz parça kimliği")
            return
        }

        worker.execute {
            try {
                val audio = AudioResolver.resolve(videoId)
                val ret = JSObject()
                ret.put("url", audio.url)
                ret.put("ext", audio.ext)
                ret.put("userAgent", OkHttpDownloader.USER_AGENT)
                ret.put("contentLength", audio.contentLength)
                invoke.resolve(ret)
            } catch (e: Throwable) {
                Log.e(TAG, "Ses adresi çözülemedi ($videoId)", e)
                invoke.reject(e.message ?: e.javaClass.simpleName)
            }
        }
    }

    companion object {
        private const val TAG = "MihonStream"
    }
}
