# tauri-plugin-mihon-stream

Android'de `yt-dlp.exe` çalışmadığı için şarkının ses adresini
[NewPipe Extractor](https://github.com/TeamNewPipe/NewPipeExtractor) ile bulur.
İndirme, önbellek ve atomik taşıma `src/audio.rs` içindeki Android yolunda yapılır.
Masaüstünde bu eklenti hiçbir şey yapmaz; orada yt-dlp kullanılmaya devam eder.

## Akış

1. `audio::ensure_audio` → Android'de `download_audio_inner` (cfg `target_os = "android"`)
2. `resolve_audio_blocking(id)` → Kotlin `StreamPlugin.resolveAudio`
3. NewPipe, YouTube'dan doğrudan indirilebilir ses akışını seçer (yt-dlp ile aynı itag sırası)
4. Rust, adresi 10 MB'lık Range parçalarıyla `.tmp/<id>_….part` dosyasına indirir,
   bitince önbelleğe taşır. Hata olursa adres yeniden çözülüp bir kez daha denenir.

## İlk Android kurulumu

1. Android Studio'yu kur; SDK Manager'dan **SDK Platform 34**, **NDK (Side by side)** ve
   **Command-line Tools** paketlerini yükle.
2. Ortam değişkenlerini ayarla (PowerShell, sürüm numarasını kendi NDK klasörüne göre değiştir):

   ```powershell
   [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
   [Environment]::SetEnvironmentVariable("NDK_HOME", "$env:LOCALAPPDATA\Android\Sdk\ndk\27.0.12077973", "User")
   ```

3. `spo-tauri` klasöründe Android projesini oluştur:

   ```powershell
   npx tauri android init
   ```

4. Oluşan `src-tauri/gen/android` projesinde iki ayar gerekir:
   - `settings.gradle` (veya kök `build.gradle.kts`) depolarına JitPack:
     `maven { url = uri("https://jitpack.io") }`
   - `app/build.gradle.kts` içinde desugaring:

     ```kotlin
     android { compileOptions { isCoreLibraryDesugaringEnabled = true } }
     dependencies { coreLibraryDesugaring("com.android.tools:desugar_jdk_libs_nio:2.1.2") }
     ```

5. Telefonu USB hata ayıklama ile bağlayıp çalıştır:

   ```powershell
   npx tauri android dev
   ```

## Bakım

YouTube değiştiğinde ses çözümleme bozulabilir. Çoğu zaman çözüm,
`android/build.gradle.kts` içindeki NewPipeExtractor sürümünü en yenisine yükseltmektir.

NewPipe Extractor **GPL-3.0** lisanslıdır; bu eklentiyle dağıtılan APK'nın kaynak kodu da
GPL-3.0 uyumlu olarak açık olmalıdır.
