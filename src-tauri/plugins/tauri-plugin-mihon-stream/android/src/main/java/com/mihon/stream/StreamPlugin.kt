package com.mihon.stream

import android.app.Activity
import android.util.Log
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

/**
 * Masaüstündeki yt-dlp'nin Android karşılığı: bir YouTube video kimliği için
 * doğrudan indirilebilir ses adresini bulur. İndirme işini Rust tarafı yapar.
 */
@TauriPlugin
class StreamPlugin(activity: Activity) : Plugin(activity) {

    private val worker = Executors.newFixedThreadPool(2)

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
