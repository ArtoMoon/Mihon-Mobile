# Mihon Mobil

Mihon müzik çaların Android sürümü. Reklamsız, sade, koyu mor arayüzle YouTube Music
kataloğundan arama yapar, şarkıları telefona indirip çalar.

Masaüstü sürümü: [ArtoMoon/Mihon](https://github.com/ArtoMoon/Mihon)

## İndir

**[Mihon.apk — son sürümü indir](https://github.com/ArtoMoon/Mihon-Mobile/releases/latest/download/Mihon.apk)**

1. APK'yı telefona indir.
2. Dosyaya dokun; Android "bilinmeyen kaynaklardan yükleme" izni ister, ver.
3. Kur ve aç.

> Şu an **test sürümü** (debug). Yalnızca 64 bit (arm64) Android 8.0+ telefonlarda çalışır.

## Özellikler

- Şarkı, sanatçı ve albüm arama
- Çalma listeleri, Beğenilenler, Geçmiş
- AI Keşif: çalan şarkıya benzer öneriler
- Spotify çalma listelerini içe aktarma
- Senkronize şarkı sözleri
- Temalar: 9 hazır renk teması ve özel renk (Kitaplık → Temalar)
- Dünya Müzik Türleri: 15 bölgeden 251 tür, denediğin türler işaretlenir
- Audius: aramada YouTube | Audius seçimi; YouTube'dan inmeyen şarkı Audius'ta varsa oradan çalar
- Önden indirme: sıradaki 0-9 şarkı arka planda iner, geçişte bekleme olmaz
- Çalınan şarkılar önbelleğe iner; tekrar dinlerken internet harcamaz
- Ekran kapalıyken ve uygulama arka plandayken çalmaya devam eder
- Kilit ekranı, bildirim ve kulaklık tuşlarıyla kontrol
- Güncelleme kontrolü: Kitaplık → Güncellemeleri kontrol et (yeni APK'yı indirir)

## Nasıl çalışıyor

| Parça | Ne yapar |
|---|---|
| `app/` | Next.js + React arayüz. Telefon genişliğinde alt sekmeler ve mini oynatıcı gösterir. |
| `src-tauri/src/` | Rust arka uç (Tauri 2): YouTube Music ve Audius araması, öneriler, önbellek. |
| `src-tauri/plugins/tauri-plugin-mihon-stream/` | Android eklentisi: [NewPipe Extractor](https://github.com/TeamNewPipe/NewPipeExtractor) ile şarkının ses adresini bulur. Masaüstündeki yt-dlp'nin yerini tutar. |

Rust, ses adresini Kotlin eklentisinden alır, dosyayı 10 MB'lık parçalarla indirir ve
yalnızca tamamen inince önbelleğe taşır.

## Derleme

Gerekenler: Node.js, Rust (`aarch64-linux-android` hedefiyle), Android SDK (platform 36),
NDK ve JDK 21.

```powershell
$env:JAVA_HOME = "C:\yol\jdk21"
$env:ANDROID_HOME = "C:\yol\Android\sdk"
$env:NDK_HOME = "C:\yol\Android\sdk\ndk\29.0.14206865"
npm install
npx tauri android build --debug --apk --target aarch64
```

APK: `src-tauri/gen/android/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk`

Windows'ta Tauri derlenen kütüphane için sembolik bağlantı oluşturur; bunun için
**Ayarlar → Sistem → Geliştiriciler için → Geliştirici Modu** açık olmalı.

### Ses çözümlemeyi telefonsuz test etmek

YouTube değiştiğinde ilk bozulan yer ses çözümlemedir. Bilgisayarda gerçek bir şarkıyla test etmek için:

```powershell
cd src-tauri/gen/android
./gradlew :tauri-plugin-mihon-stream:testDebugUnitTest -PmihonLiveTest=true
```

Test başarısızsa `src-tauri/plugins/tauri-plugin-mihon-stream/android/build.gradle.kts`
içindeki NewPipeExtractor sürümünü yükselt.

## Lisans

[GPL-3.0](LICENSE). NewPipe Extractor GPL-3.0 lisanslı olduğu için bu uygulama da GPL-3.0 ile yayınlanır.
