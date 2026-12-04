package com.mihon.stream

import org.schabi.newpipe.extractor.MediaFormat
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization
import org.schabi.newpipe.extractor.stream.AudioStream
import org.schabi.newpipe.extractor.stream.DeliveryMethod

/** Çözülmüş ses akışı: Rust tarafına bu alanlar gönderilir. */
data class ResolvedAudio(
    val url: String,
    val ext: String,
    val contentLength: Long,
)

/**
 * Android'e bağımlı olmayan çözümleyici: hem eklentiden hem de bilgisayardaki
 * JVM testlerinden (YouTube'a gerçek istekle) çağrılabilir.
 */
object AudioResolver {
    private val VIDEO_ID = Regex("^[A-Za-z0-9_-]{6,20}$")

    // Masaüstündeki yt-dlp ayarıyla aynı tercih sırası: küçük ve hızlı açılan ses akışları
    private val PREFERRED_ITAGS = listOf(600, 249, 139, 599, 250, 251, 140)

    @Volatile
    private var initialized = false

    fun isValidVideoId(id: String): Boolean = VIDEO_ID.matches(id)

    private fun ensureInit() {
        if (initialized) return
        synchronized(this) {
            if (!initialized) {
                NewPipe.init(
                    OkHttpDownloader.instance,
                    Localization("tr", "TR"),
                    ContentCountry("TR")
                )
                initialized = true
            }
        }
    }

    fun resolve(videoId: String): ResolvedAudio {
        require(isValidVideoId(videoId)) { "Geçersiz parça kimliği" }
        ensureInit()

        val extractor = ServiceList.YouTube
            .getStreamExtractor("https://www.youtube.com/watch?v=$videoId")
        extractor.fetchPage()

        val stream = pickAudioStream(extractor.audioStreams)
            ?: throw IllegalStateException("Bu parça için uygun ses akışı bulunamadı")

        val ext = if (stream.format == MediaFormat.M4A) "m4a" else "webm"
        return ResolvedAudio(
            url = stream.content,
            ext = ext,
            contentLength = stream.itagItem?.contentLength ?: 0L,
        )
    }

    fun pickAudioStream(streams: List<AudioStream>): AudioStream? {
        val usable = streams.filter {
            it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP
        }
        if (usable.isEmpty()) return null

        for (itag in PREFERRED_ITAGS) {
            usable.firstOrNull { it.itag == itag }?.let { return it }
        }
        return usable.minByOrNull {
            if (it.averageBitrate > 0) it.averageBitrate else Int.MAX_VALUE
        }
    }
}
