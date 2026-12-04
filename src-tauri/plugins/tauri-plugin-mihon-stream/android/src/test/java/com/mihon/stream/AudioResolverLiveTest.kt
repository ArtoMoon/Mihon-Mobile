package com.mihon.stream

import okhttp3.OkHttpClient
import okhttp3.Request
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * YouTube'a gerçek istek atar; ağ gerektirir. Çalıştırmak için:
 *   gradlew :tauri-plugin-mihon-stream:testDebugUnitTest -PmihonLiveTest=true
 */
class AudioResolverLiveTest {

    @Test
    fun resolvesAndServesAudioBytes() {
        assumeTrue(System.getProperty("mihon.liveTest") == "true")

        val audio = AudioResolver.resolve("dQw4w9WgXcQ")
        println("ext=${audio.ext} length=${audio.contentLength} url=${audio.url.take(80)}…")
        assertTrue(audio.url.startsWith("https://"))
        assertTrue(audio.ext == "webm" || audio.ext == "m4a")

        // Rust tarafının yaptığı gibi: aynı User-Agent ile Range isteği
        val resp = OkHttpClient().newCall(
            Request.Builder()
                .url(audio.url)
                .header("User-Agent", OkHttpDownloader.USER_AGENT)
                .header("Range", "bytes=0-65535")
                .build()
        ).execute()
        resp.use {
            println("HTTP ${it.code} content-range=${it.header("Content-Range")}")
            assertEquals(206, it.code)
            assertEquals(65536, it.body!!.bytes().size)
        }
    }
}
