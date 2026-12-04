package com.helios.player

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  private var webView: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    // Koyu arayüz: durum ve gezinme çubuğu simgeleri açık renkte kalsın
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
    )
    super.onCreate(savedInstanceState)
    window.decorView.setBackgroundColor(BG)

    // Android WebView, CSS env(safe-area-inset-*) değerlerini güvenilir vermiyor:
    // sistem çubuklarını (ve açıkken klavyeyi) yerel tarafta boşluk olarak bırak.
    // WebView eklendiğinde henüz bir üst görünümü olmayabiliyor; bu yüzden her zaman var
    // olan içerik alanına (android.R.id.content) uygula.
    val content = findViewById<View>(android.R.id.content)
    content.setBackgroundColor(BG)
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)

    // Geri tuşu: önce uygulama içinde bir önceki sayfaya dön (tam ekran oynatıcı, sanatçı,
    // albüm...). Gidecek yer kalmadıysa uygulamayı kapatma, arka plana al ki müzik sürsün.
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = webView
        if (wv == null) {
          moveTaskToBack(true)
          return
        }
        wv.evaluateJavascript("(window.__mihonBack && window.__mihonBack()) === true") { result ->
          if (result != "true") moveTaskToBack(true)
        }
      }
    })
  }

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView
    webView.setBackgroundColor(BG)

    findViewById<View>(android.R.id.content)?.let { ViewCompat.requestApplyInsets(it) }

    // Ekran kapalıyken / uygulama arka plandayken sayfa (ve ses) yavaşlatılmasın
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
    }
  }

  override fun onPause() {
    super.onPause()
    // WryActivity burada WebView'i duraklatıyor; bu da arka planda müziği kesiyor.
    // Müzik çalar olduğumuz için WebView'i çalışır durumda bırak.
    webView?.onResume()
  }

  companion object {
    private val BG = Color.parseColor("#09070F")
  }
}
