package com.mihon.stream

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.util.Log
import android.webkit.WebView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.media.session.MediaButtonReceiver
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/** Arayüzde çalan parçanın bilgisi (JS → Rust → eklenti). */
data class NowPlaying(
    val title: String = "",
    val artist: String = "",
    val artwork: String? = null,
    val playing: Boolean = false,
    val positionMs: Long = 0,
    val durationMs: Long = 0,
)

/** Bildirim / kilit ekranı / kulaklık tuşlarından gelen komutları arayüze iletir. */
object MediaBridge {
    @Volatile
    var webView: WebView? = null

    fun send(action: String) {
        val wv = webView ?: return
        wv.post {
            wv.evaluateJavascript(
                "window.__mihonMedia && window.__mihonMedia(${JSONObject.quote(action)})",
                null
            )
        }
    }
}

/**
 * Müzik WebView içindeki <audio> ile çalar. Bu ön plan servisi, uygulama arka plandayken
 * ya da ekran kapalıyken sürecin dondurulmasını engeller ve medya bildirimini gösterir.
 */
class MediaPlaybackService : Service() {

    private lateinit var session: MediaSessionCompat
    private var wakeLock: PowerManager.WakeLock? = null
    private var current = NowPlaying()
    private var artUrl: String? = null
    private var art: Bitmap? = null
    private val artLoader = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannel()
        session = MediaSessionCompat(this, "Mihon").apply {
            setCallback(object : MediaSessionCompat.Callback() {
                override fun onPlay() = MediaBridge.send("play")
                override fun onPause() = MediaBridge.send("pause")
                override fun onStop() = MediaBridge.send("pause")
                override fun onSkipToNext() = MediaBridge.send("next")
                override fun onSkipToPrevious() = MediaBridge.send("prev")
                override fun onSeekTo(pos: Long) = MediaBridge.send("seek:$pos")
            })
            launchIntent()?.let { setSessionActivity(it) }
            isActive = true
        }
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android, startForegroundService'ten sonra birkaç saniye içinde startForeground ister
        apply(pending ?: current)
        if (intent?.action == Intent.ACTION_MEDIA_BUTTON) {
            MediaButtonReceiver.handleIntent(session, intent)
        }
        return START_NOT_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Uygulama son kullanılanlardan kaydırılıp kapatıldı: WebView de gitti, bildirimi kaldır
        shutdown()
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        instance = null
        releaseWakeLock()
        session.isActive = false
        session.release()
        artLoader.shutdownNow()
        super.onDestroy()
    }

    fun apply(np: NowPlaying) {
        pending = null
        current = np

        if (np.artwork != artUrl) {
            artUrl = np.artwork
            art = null
            np.artwork?.takeIf { it.startsWith("https://") }?.let { loadArt(it) }
        }

        session.setMetadata(
            MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, np.title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, np.artist)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, np.durationMs)
                .putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art)
                .build()
        )
        session.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setActions(
                    PlaybackStateCompat.ACTION_PLAY or
                        PlaybackStateCompat.ACTION_PAUSE or
                        PlaybackStateCompat.ACTION_PLAY_PAUSE or
                        PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                        PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
                        PlaybackStateCompat.ACTION_SEEK_TO or
                        PlaybackStateCompat.ACTION_STOP
                )
                .setState(
                    if (np.playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED,
                    np.positionMs,
                    if (np.playing) 1f else 0f,
                    SystemClock.elapsedRealtime()
                )
                .build()
        )

        try {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                buildNotification(np),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
            )
        } catch (e: Exception) {
            Log.e(TAG, "Ön plan servisi başlatılamadı", e)
        }

        if (np.playing) acquireWakeLock() else releaseWakeLock()
    }

    private fun buildNotification(np: NowPlaying) =
        NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_mihon_note)
            .setContentTitle(np.title.ifBlank { "Mihon" })
            .setContentText(np.artist)
            .setLargeIcon(art)
            .setContentIntent(launchIntent())
            .setDeleteIntent(
                MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_STOP)
            )
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setOngoing(np.playing)
            .addAction(
                R.drawable.ic_mihon_prev, "Önceki",
                MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS)
            )
            .addAction(
                if (np.playing) R.drawable.ic_mihon_pause else R.drawable.ic_mihon_play,
                if (np.playing) "Duraklat" else "Oynat",
                MediaButtonReceiver.buildMediaButtonPendingIntent(
                    this,
                    if (np.playing) PlaybackStateCompat.ACTION_PAUSE else PlaybackStateCompat.ACTION_PLAY
                )
            )
            .addAction(
                R.drawable.ic_mihon_next, "Sonraki",
                MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_SKIP_TO_NEXT)
            )
            .setStyle(
                androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(session.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2)
            )
            .build()

    private fun loadArt(url: String) {
        artLoader.execute {
            val bmp = try {
                val conn = URL(url).openConnection() as HttpURLConnection
                conn.connectTimeout = 8000
                conn.readTimeout = 8000
                conn.inputStream.use { BitmapFactory.decodeStream(it) }
            } catch (e: Exception) {
                null
            } ?: return@execute
            main.post {
                if (artUrl == url && instance === this) {
                    art = bmp
                    apply(current)
                }
            }
        }
    }

    private fun launchIntent(): PendingIntent? {
        val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return null
        intent.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        return PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Çalan şarkı", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "Oynatıcı kontrolleri"
                    setShowBadge(false)
                }
            )
        }
    }

    private fun acquireWakeLock() {
        if (wakeLock?.isHeld == true) return
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Mihon:playback").apply {
            setReferenceCounted(false)
            acquire(6 * 60 * 60 * 1000L)
        }
    }

    private fun releaseWakeLock() {
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
    }

    private fun shutdown() {
        releaseWakeLock()
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    companion object {
        private const val TAG = "MihonMedia"
        private const val CHANNEL_ID = "mihon_playback"
        private const val NOTIFICATION_ID = 4107

        @Volatile
        private var instance: MediaPlaybackService? = null

        @Volatile
        private var pending: NowPlaying? = null

        /** Ana iş parçacığında çağrılmalı. */
        fun update(context: Context, np: NowPlaying) {
            val svc = instance
            if (svc != null) {
                svc.apply(np)
                return
            }
            // Duraklatılmış bir parça için servisi yeniden başlatma
            if (!np.playing) return
            pending = np
            try {
                ContextCompat.startForegroundService(
                    context, Intent(context, MediaPlaybackService::class.java)
                )
            } catch (e: Exception) {
                Log.e(TAG, "Servis başlatılamadı", e)
            }
        }

        fun stop() {
            pending = null
            instance?.shutdown()
        }
    }
}
