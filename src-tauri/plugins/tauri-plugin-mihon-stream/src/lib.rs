//! Android'de `yt-dlp.exe` çalıştırılamadığı için, YouTube ses akışının doğrudan
//! indirme adresini Kotlin tarafındaki NewPipe Extractor ile çözer.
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
    use super::ResolvedStream;
    use serde::Serialize;
    use std::sync::OnceLock;

    type Resolver = Box<dyn Fn(&str) -> Result<ResolvedStream, String> + Send + Sync>;

    static RESOLVER: OnceLock<Resolver> = OnceLock::new();

    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct ResolveArgs<'a> {
        video_id: &'a str,
    }

    pub fn install<R: tauri::Runtime>(handle: tauri::plugin::PluginHandle<R>) {
        let _ = RESOLVER.set(Box::new(move |video_id: &str| {
            handle
                .run_mobile_plugin::<ResolvedStream>("resolveAudio", ResolveArgs { video_id })
                .map_err(|e| format!("Ses adresi çözülemedi: {e}"))
        }));
    }

    pub fn resolve(video_id: &str) -> Result<ResolvedStream, String> {
        let resolver = RESOLVER
            .get()
            .ok_or_else(|| "Ses eklentisi henüz hazır değil".to_string())?;
        resolver(video_id)
    }
}

/// Bir YouTube video kimliği için ses adresini çözer. Kotlin tarafını
/// eşzamanlı (bloklayarak) çağırır; async koddan `spawn_blocking` ile kullanın.
pub fn resolve_audio_blocking(video_id: &str) -> Result<ResolvedStream, String> {
    #[cfg(target_os = "android")]
    {
        mobile::resolve(video_id)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = video_id;
        Err("Bu çözümleyici yalnızca Android'de kullanılır".into())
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
