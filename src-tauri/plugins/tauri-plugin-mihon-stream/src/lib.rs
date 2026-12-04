//! Android'de `yt-dlp.exe` çalıştırılamadığı için, YouTube ses akışının doğrudan
//! indirme adresini Kotlin tarafındaki NewPipe Extractor ile çözer. Ayrıca arka planda
//! çalma için medya servisini (bildirim ve kilit ekranı kontrolleri) yönetir.
//!
//! Rust tarafı yalnızca adresi alır; indirme, önbellek ve atomik taşıma işini
//! uygulamanın kendi `audio.rs` modülü yapar. Masaüstünde bu eklenti boş kalır.

use serde::Deserialize;
use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

/// Kotlin `StreamPlugin.resolveAudio` komutunun döndürdüğü ses akışı.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedStream {
    /// Doğrudan indirilebilir (progressive HTTP) ses adresi.
    pub url: String,
    /// Önbellekte kullanılacak dosya uzantısı: `webm` veya `m4a`.
    pub ext: String,
    /// Adres çözülürken kullanılan User-Agent; indirmede de aynısı gönderilmeli.
    pub user_agent: String,
    /// Bilinen dosya boyutu (bayt); bilinmiyorsa 0.
    #[serde(default)]
    pub content_length: u64,
}

#[cfg(target_os = "android")]
mod mobile {
    use serde_json::Value;
    use std::sync::OnceLock;

    type Caller = Box<dyn Fn(&str, Value) -> Result<Value, String> + Send + Sync>;

    static CALLER: OnceLock<Caller> = OnceLock::new();

    pub fn install<R: tauri::Runtime>(handle: tauri::plugin::PluginHandle<R>) {
        let _ = CALLER.set(Box::new(move |command: &str, payload: Value| {
            handle
                .run_mobile_plugin::<Value>(command, payload)
                .map_err(|e| e.to_string())
        }));
    }

    pub fn call(command: &str, payload: Value) -> Result<Value, String> {
        let caller = CALLER
            .get()
            .ok_or_else(|| "Ses eklentisi henüz hazır değil".to_string())?;
        caller(command, payload)
    }
}

/// Bir YouTube video kimliği için ses adresini çözer. Kotlin tarafını
/// eşzamanlı (bloklayarak) çağırır; async koddan `spawn_blocking` ile kullanın.
pub fn resolve_audio_blocking(video_id: &str) -> Result<ResolvedStream, String> {
    #[cfg(target_os = "android")]
    {
        let value = mobile::call("resolveAudio", serde_json::json!({ "videoId": video_id }))
            .map_err(|e| format!("Ses adresi çözülemedi: {e}"))?;
        serde_json::from_value(value).map_err(|e| format!("Ses adresi okunamadı: {e}"))
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = video_id;
        Err("Bu çözümleyici yalnızca Android'de kullanılır".into())
    }
}

/// Çalan parçayı bildirime / kilit ekranına yansıtır (Android). `state` alanları:
/// `title`, `artist`, `artwork`, `playing`, `positionMs`, `durationMs`.
/// Bloklar; async koddan `spawn_blocking` ile çağırın. Masaüstünde hiçbir şey yapmaz.
pub fn update_now_playing_blocking(state: serde_json::Value) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        mobile::call("updateNowPlaying", state).map(|_| ())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = state;
        Ok(())
    }
}

/// Medya bildirimini kaldırır ve arka plan servisini durdurur (Android).
pub fn stop_now_playing_blocking() -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        mobile::call("stopNowPlaying", serde_json::json!({})).map(|_| ())
    }
    #[cfg(not(target_os = "android"))]
    {
        Ok(())
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("mihon-stream")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                let handle = _api.register_android_plugin("com.mihon.stream", "StreamPlugin")?;
                mobile::install(handle);
            }
            Ok(())
        })
        .build()
}
