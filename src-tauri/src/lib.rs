mod audio;
mod audius;
mod discord;
mod music;
mod spotify;
mod sync;

use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Manager};

fn sp_id_cache() -> &'static Mutex<HashMap<String, String>> {
    static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn audio_cache_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_cache_dir()
        .map(|d| d.join("audio"))
        .map_err(|e| format!("Önbellek dizini alınamadı: {e}"))
}

#[tauri::command]
async fn search(query: String) -> Result<Vec<music::Track>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Ok(vec![]);
    }
    music::search(q).await
}

/// `sp:` önekli Spotify parçalarını YouTube video ID'sine çözümler (sonuç bellekte önbelleklenir).
async fn resolve_track_id(id: String) -> Result<String, String> {
    let Some(sp_query) = id.strip_prefix("sp:") else {
        return Ok(id);
    };
    let clean = sp_query.trim().to_string();
    if clean.is_empty() {
        return Err("Boş parça sorgusu".into());
    }
    let cached = sp_id_cache()
        .lock()
        .unwrap_or_else(|p| p.into_inner())
        .get(&clean)
        .cloned();
    if let Some(vid) = cached {
        return Ok(vid);
    }
    let vid = music::search(&clean)
        .await?
        .into_iter()
        .find(|t| audio::is_valid_video_id(&t.id))
        .map(|t| t.id)
        .ok_or_else(|| format!("Parça eşleştirilemedi: {clean}"))?;
    sp_id_cache()
        .lock()
        .unwrap_or_else(|p| p.into_inner())
        .insert(clean, vid.clone());
    Ok(vid)
}


/// YouTube'dan inemeyip Audius kopyasıyla çalınan şarkılar: YouTube kimliği → Audius kimliği.
/// Aynı şarkı tekrar çalınınca YouTube'u boşuna yeniden denemeyiz.
fn audius_fallback_cache() -> &'static Mutex<HashMap<String, String>> {
    static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Audius'ta şarkı arar (bağımsız sanatçılar, tam uzunlukta).
#[tauri::command]
async fn search_audius(query: String) -> Result<Vec<music::Track>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Ok(vec![]);
    }
    audius::search(q, 12).await
}

/// Parçayı indirir; YouTube başarısız olursa ve şarkı bilgisi verildiyse Audius'taki kopyasını dener.
async fn ensure_with_fallback(
    dir: &std::path::Path,
    id: &str,
    title: Option<&str>,
    artist: Option<&str>,
    duration_sec: Option<u32>,
) -> Result<std::path::PathBuf, String> {
    let known = audius_fallback_cache()
        .lock()
        .unwrap_or_else(|p| p.into_inner())
        .get(id)
        .cloned();
    if let Some(au) = known {
        if let Ok(p) = audio::ensure_audio(dir, &au).await {
            return Ok(p);
        }
    }
    let yt_err = match audio::ensure_audio(dir, id).await {
        Ok(p) => return Ok(p),
        Err(e) => e,
    };
    let Some(title) = title.filter(|t| !t.trim().is_empty()) else {
        return Err(yt_err);
    };
    if audius::is_audius_id(id) {
        return Err(yt_err);
    }
    let Some(found) = audius::find_match(title, artist.unwrap_or(""), duration_sec.unwrap_or(0)).await else {
        return Err(yt_err);
    };
    let path = audio::ensure_audio(dir, &found.id).await.map_err(|_| yt_err)?;
    audius_fallback_cache()
        .lock()
        .unwrap_or_else(|p| p.into_inner())
        .insert(id.to_string(), found.id);
    Ok(path)
}

/// Parçayı önbelleğe alır ve yerel dosya yolunu döndürür (frontend convertFileSrc ile çalar).
#[tauri::command]
async fn prepare_track(
    app: AppHandle,
    id: String,
    title: Option<String>,
    artist: Option<String>,
    duration_sec: Option<u32>,
) -> Result<String, String> {
    let dir = audio_cache_dir(&app)?;
    let resolved_id = resolve_track_id(id).await?;
    let path = ensure_with_fallback(
        &dir,
        &resolved_id,
        title.as_deref(),
        artist.as_deref(),
        duration_sec,
    )
    .await?;
    Ok(path.to_string_lossy().into_owned())
}

/// Eskiden yarım inmiş / bozuk kalmış bir parçayı önbellekten silip baştan %100 tam indirir.
#[tauri::command]
async fn redownload_track(app: AppHandle, id: String) -> Result<String, String> {
    let dir = audio_cache_dir(&app)?;
    let resolved_id = resolve_track_id(id).await?;
    audio::invalidate_cached(&dir, &resolved_id);
    let path = audio::ensure_audio(&dir, &resolved_id).await?;
    Ok(path.to_string_lossy().into_owned())
}

#[derive(Serialize)]
struct CacheInfo {
    bytes: u64,
    files: usize,
    path: String,
}

#[tauri::command]
fn cache_info(app: AppHandle) -> Result<CacheInfo, String> {
    let dir = audio_cache_dir(&app)?;
    let (bytes, files) = audio::cache_stats(&dir);
    Ok(CacheInfo { bytes, files, path: dir.to_string_lossy().into_owned() })
}

#[tauri::command]
fn clear_cache(app: AppHandle, keep_id: Option<String>) -> Result<(), String> {
    let dir = audio_cache_dir(&app)?;
    audio::clear_cache_except(&dir, keep_id.as_deref());
    Ok(())
}

// Pencere komutları yalnızca masaüstünde anlamlı; mobilde sessizce hiçbir şey yapmaz.
#[tauri::command]
fn minimize_window(window: tauri::Window) {
    #[cfg(desktop)]
    let _ = window.minimize();
    #[cfg(mobile)]
    let _ = window;
}

#[tauri::command]
fn toggle_maximize(window: tauri::Window) {
    #[cfg(desktop)]
    if let Ok(maximized) = window.is_maximized() {
        if maximized {
            let _ = window.unmaximize();
        } else {
            let _ = window.maximize();
        }
    }
    #[cfg(mobile)]
    let _ = window;
}

#[tauri::command]
fn toggle_fullscreen(window: tauri::Window) -> bool {
    #[cfg(desktop)]
    {
        let is_full = window.is_fullscreen().unwrap_or(false);
        let next = !is_full;
        let _ = window.set_fullscreen(next);
        next
    }
    #[cfg(mobile)]
    {
        let _ = window;
        true
    }
}

#[tauri::command]
fn close_window(window: tauri::Window) {
    #[cfg(desktop)]
    let _ = window.close();
    #[cfg(mobile)]
    let _ = window;
}

#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Geçersiz bağlantı".into());
    }
    use tauri_plugin_opener::OpenerExt;
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| format!("Bağlantı açılamadı: {e}"))
}

#[tauri::command]
async fn import_spotify(input: String) -> Result<Vec<spotify::ImportedPlaylist>, String> {
    spotify::import_from_spotify(&input).await
}

#[tauri::command]
async fn recommend_similar(
    seed_id: String,
    seed_title: String,
    seed_artist: String,
    #[allow(unused_variables)] seed_duration_sec: Option<u32>,
    exclude_ids: Option<Vec<String>>,
    anchor_id: Option<String>,
    anchor_title: Option<String>,
    anchor_artist: Option<String>,
) -> Result<music::RecommendationResult, String> {
    let excluded = exclude_ids.unwrap_or_default();
    let anchor = (anchor_id.is_some() || anchor_title.is_some()).then(|| music::Anchor {
        id: anchor_id.as_deref().unwrap_or(""),
        title: anchor_title.as_deref().unwrap_or(""),
        artist: anchor_artist.as_deref().unwrap_or(""),
    });
    music::recommend_similar(&seed_id, &seed_title, &seed_artist, anchor, &excluded).await
}

/// Sanatçı sayfası: kanal kimliği varsa doğrudan onunla, yoksa addan kimlik doğrulanarak açılır.
/// Dönen şarkıların hepsi bu sanatçının kimliğini taşır (isim benzerliğiyle karışma olmaz).
#[tauri::command]
async fn artist_page(
    artist_id: Option<String>,
    artist_name: Option<String>,
) -> Result<music::ArtistPage, String> {
    let id = match artist_id.filter(|id| music::is_valid_artist_id(id)) {
        Some(id) => id,
        None => {
            let name = artist_name.unwrap_or_default();
            if name.trim().is_empty() {
                return Err("Sanatçı belirtilmedi".into());
            }
            match music::resolve_artist_id(name.trim()).await {
                Ok(id) => id,
                // Kanalı olmayan sanatçı: adı birebir eşleşen şarkılarla sayfa oluştur
                Err(e) => return music::artist_page_by_name(name.trim()).await.map_err(|_| e),
            }
        }
    };
    music::fetch_artist_page(&id).await
}

/// Telefonda çalan parçayı bildirime ve kilit ekranına yansıtır; arka planda çalmayı
/// sürdüren medya servisini başlatır. Masaüstünde hiçbir şey yapmaz.
#[tauri::command]
async fn media_session_update(state: serde_json::Value) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        tauri_plugin_mihon_stream::update_now_playing_blocking(state)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn media_session_stop() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(tauri_plugin_mihon_stream::stop_now_playing_blocking)
        .await
        .map_err(|e| e.to_string())?
}

/// Albüm sayfası (albüm, EP veya single) ve parçaları.
#[tauri::command]
async fn album_page(album_id: String) -> Result<music::AlbumPage, String> {
    music::fetch_album_page(album_id.trim()).await
}

#[cfg(target_os = "windows")]
static SMTC_GLOBAL: OnceLock<windows::Media::SystemMediaTransportControls> = OnceLock::new();

#[cfg(target_os = "windows")]
fn update_windows_smtc(title: &str, artist: &str, album: &str, is_playing: bool) {
    if let Some(smtc) = SMTC_GLOBAL.get() {
        let _ = smtc.SetIsEnabled(true);
        let _ = smtc.SetIsPlayEnabled(true);
        let _ = smtc.SetIsPauseEnabled(true);
        let _ = smtc.SetIsNextEnabled(true);
        let _ = smtc.SetIsPreviousEnabled(true);
        let _ = smtc.SetIsStopEnabled(true);
        let status = if is_playing {
            windows::Media::MediaPlaybackStatus::Playing
        } else {
            windows::Media::MediaPlaybackStatus::Paused
        };
        let _ = smtc.SetPlaybackStatus(status);
        if let Ok(updater) = smtc.DisplayUpdater() {
            let _ = updater.SetType(windows::Media::MediaPlaybackType::Music);
            if let Ok(props) = updater.MusicProperties() {
                let _ = props.SetTitle(&windows::core::HSTRING::from(title));
                let _ = props.SetArtist(&windows::core::HSTRING::from(artist));
                let _ = props.SetAlbumTitle(&windows::core::HSTRING::from(album));
            }
            let _ = updater.Update();
        }
    }
}

#[tauri::command]
async fn update_discord_presence(
    id: String,
    title: String,
    artist: String,
    album: String,
    thumbnail: String,
    current_sec: u64,
    duration_sec: u64,
    is_playing: bool,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    update_windows_smtc(&title, &artist, &album, is_playing);

    tokio::task::spawn_blocking(move || {
        discord::set_presence(
            &id,
            &title,
            &artist,
            &album,
            &thumbnail,
            current_sec,
            duration_sec,
            is_playing,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn clear_discord_presence() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    if let Some(smtc) = SMTC_GLOBAL.get() {
        let _ = smtc.SetPlaybackStatus(windows::Media::MediaPlaybackStatus::Paused);
    }

    tokio::task::spawn_blocking(discord::clear_presence)
        .await
        .map_err(|e| e.to_string())?
}

fn library_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Kütüphane dizini alınamadı: {e}"))?;
    let _ = std::fs::create_dir_all(&dir);
    Ok(dir.join("library.json"))
}

/// Chromium LevelDB (`EBWebView/Default/Local Storage/leveldb`) içerisindeki önceki localhost:4789
/// kayıtlarından UTF-8 veya UTF-16LE JSON dizisini kurtarır.
fn extract_json_array_after_key(bytes: &[u8], key: &[u8]) -> Option<serde_json::Value> {
    let mut pos = bytes.len();
    while pos > key.len() {
        let Some(found) = bytes[..pos].windows(key.len()).rposition(|w| w == key) else {
            break;
        };
        let after = &bytes[found + key.len()..];
        pos = found;

        // 1) UTF-8 JSON dizisi kontrolü (`[{"id":...}]`)
        for offset in 0..after.len().min(40) {
            if after[offset] == b'[' {
                let slice = &after[offset..];
                let mut depth = 0i32;
                let mut in_str = false;
                let mut esc = false;
                for (i, &b) in slice.iter().enumerate() {
                    if in_str {
                        if esc {
                            esc = false;
                        } else if b == b'\\' {
                            esc = true;
                        } else if b == b'"' {
                            in_str = false;
                        }
                    } else if b == b'"' {
                        in_str = true;
                    } else if b == b'[' {
                        depth += 1;
                    } else if b == b']' {
                        depth -= 1;
                        if depth == 0 {
                            if let Ok(val) =
                                serde_json::from_slice::<serde_json::Value>(&slice[..=i])
                            {
                                if val.as_array().is_some_and(|a| !a.is_empty()) {
                                    return Some(val);
                                }
                            }
                            break;
                        }
                    }
                }
            }
        }

        // 2) UTF-16LE JSON dizisi kontrolü (`[\x00{\x00"...`)
        for offset in 0..after.len().min(40) {
            if offset + 3 < after.len() && after[offset] == b'[' && after[offset + 1] == 0 {
                let slice = &after[offset..];
                let mut u16s = Vec::new();
                let mut depth = 0i32;
                let mut in_str = false;
                let mut esc = false;
                for chunk in slice.chunks_exact(2) {
                    let ch = u16::from_le_bytes([chunk[0], chunk[1]]);
                    u16s.push(ch);
                    if in_str {
                        if esc {
                            esc = false;
                        } else if ch == b'\\' as u16 {
                            esc = true;
                        } else if ch == b'"' as u16 {
                            in_str = false;
                        }
                    } else if ch == b'"' as u16 {
                        in_str = true;
                    } else if ch == b'[' as u16 {
                        depth += 1;
                    } else if ch == b']' as u16 {
                        depth -= 1;
                        if depth == 0 {
                            if let Ok(s) = String::from_utf16(&u16s) {
                                if let Ok(val) = serde_json::from_str::<serde_json::Value>(&s) {
                                    if val.as_array().is_some_and(|a| !a.is_empty()) {
                                        return Some(val);
                                    }
                                }
                            }
                            break;
                        }
                    }
                }
            }
        }
    }
    None
}

fn recover_from_webview_leveldb(app: &AppHandle) -> serde_json::Value {
    let mut custom_playlists = serde_json::json!([]);
    let mut liked = serde_json::json!([]);
    let mut recent = serde_json::json!([]);

    if let Ok(local_data) = app.path().app_local_data_dir() {
        let leveldb_dir = local_data
            .join("EBWebView")
            .join("Default")
            .join("Local Storage")
            .join("leveldb");
        if let Ok(entries) = std::fs::read_dir(&leveldb_dir) {
            let mut files: Vec<PathBuf> = entries
                .filter_map(|e| e.ok().map(|d| d.path()))
                .filter(|p| {
                    p.extension()
                        .and_then(|x| x.to_str())
                        .is_some_and(|ext| ext.eq_ignore_ascii_case("log") || ext.eq_ignore_ascii_case("ldb"))
                })
                .collect();
            files.sort();
            files.reverse();

            for file_path in files {
                if let Ok(bytes) = std::fs::read(&file_path) {
                    if custom_playlists.as_array().is_some_and(|a| a.is_empty()) {
                        if let Some(v) = extract_json_array_after_key(&bytes, b"custom_playlists") {
                            custom_playlists = v;
                        }
                    }
                    if liked.as_array().is_some_and(|a| a.is_empty()) {
                        if let Some(v) = extract_json_array_after_key(&bytes, b"liked") {
                            liked = v;
                        }
                    }
                    if recent.as_array().is_some_and(|a| a.is_empty()) {
                        if let Some(v) = extract_json_array_after_key(&bytes, b"recent") {
                            recent = v;
                        }
                    }
                }
            }
        }
    }

    serde_json::json!({
        "custom_playlists": custom_playlists,
        "liked": liked,
        "recent": recent
    })
}

#[tauri::command]
fn load_library(app: AppHandle) -> Result<serde_json::Value, String> {
    let path = library_file_path(&app)?;
    if path.exists() {
        match std::fs::read_to_string(&path)
            .ok()
            .and_then(|c| serde_json::from_str::<serde_json::Value>(&c).ok())
        {
            Some(val) => return Ok(val),
            None => {
                // Bozuk dosyayı yedekle: aksi halde frontend boş kütüphaneyi kaydedip
                // kullanıcının tüm listelerini kalıcı olarak ezerdi.
                let ts = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_secs())
                    .unwrap_or(0);
                let _ = std::fs::rename(&path, path.with_file_name(format!("library.corrupt-{ts}.json")));
            }
        }
    }
    Ok(serde_json::json!({
        "custom_playlists": [],
        "liked": [],
        "recent": [],
        "playback_state": null
    }))
}

#[tauri::command]
fn save_library(app: AppHandle, data: serde_json::Value) -> Result<(), String> {
    let path = library_file_path(&app)?;
    let serialized = serde_json::to_string(&data).map_err(|e| e.to_string())?;
    // Atomik yazım: önce geçici dosyaya yaz, sonra üzerine taşı. Yazım sırasında uygulama
    // kapanırsa/çökerse library.json yarım kalıp bozulmaz.
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, serialized).map_err(|e| format!("Kütüphane kaydedilemedi: {e}"))?;
    std::fs::rename(&tmp, &path).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Kütüphane kaydedilemedi: {e}")
    })?;
    Ok(())
}

#[cfg(not(target_os = "android"))]
const DEFAULT_GITHUB_REPO: &str = "ArtoMoon/Mihon";
#[cfg(not(target_os = "android"))]
const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
/// Telefon sürümü kendi deposundan ve kendi sürüm numarasıyla yayınlanır.
#[cfg(target_os = "android")]
const DEFAULT_GITHUB_REPO: &str = "ArtoMoon/Mihon-Mobile";
#[cfg(target_os = "android")]
const APP_VERSION: &str = "0.4.0";
/// Sürümle birlikte yayınlanan kurulum dosyasının uzantısı.
#[cfg(not(target_os = "android"))]
const INSTALLER_EXT: &str = ".exe";
#[cfg(target_os = "android")]
const INSTALLER_EXT: &str = ".apk";
#[cfg(not(target_os = "android"))]
const FALLBACK_ASSET: &str = "Mihon_Setup.exe";
#[cfg(target_os = "android")]
const FALLBACK_ASSET: &str = "Mihon.apk";

#[derive(Serialize)]
struct UpdateInfo {
    current_version: String,
    latest_version: String,
    has_update: bool,
    download_url: String,
    release_url: String,
    notes: String,
    repo: String,
}

fn parse_semver_tuple(v: &str) -> (u32, u32, u32) {
    let clean = v.trim().trim_start_matches(['v', 'V']);
    let mut parts = clean
        .split(['.', '-', '+'])
        .filter_map(|p| p.parse::<u32>().ok());
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

fn is_newer_version(current: &str, latest: &str) -> bool {
    parse_semver_tuple(latest) > parse_semver_tuple(current)
}

#[tauri::command]
async fn check_for_updates(repo: Option<String>) -> Result<UpdateInfo, String> {
    let target_repo = repo
        .map(|r| r.trim().to_string())
        .filter(|r| !r.is_empty())
        .unwrap_or_else(|| DEFAULT_GITHUB_REPO.to_string());

    let client = reqwest::Client::builder()
        .user_agent("Mihon-Updater/2.0")
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    // 1. Önce GitHub Releases API (`releases/latest`) kontrol et
    let releases_api = format!("https://api.github.com/repos/{target_repo}/releases/latest");
    if let Ok(resp) = client.get(&releases_api).send().await {
        if resp.status().is_success() {
            if let Ok(json) = resp.json::<serde_json::Value>().await {
                let tag = json
                    .get("tag_name")
                    .or_else(|| json.get("name"))
                    .and_then(|v| v.as_str())
                    .unwrap_or(APP_VERSION)
                    .trim_start_matches(['v', 'V'])
                    .to_string();

                let notes = json
                    .get("body")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();

                let release_url = json
                    .get("html_url")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();

                // Kurulum dosyası (setup) taşınabilir exe'ye tercih edilir: uygulama yüklü sürümü
                // güncellediği için kurulum gerekir. Önceden ilk .exe (Mihon.exe) seçiliyordu.
                let exe_assets: Vec<(String, String)> = json
                    .get("assets")
                    .and_then(|v| v.as_array())
                    .into_iter()
                    .flatten()
                    .filter_map(|asset| {
                        let name = asset.get("name")?.as_str()?.to_lowercase();
                        let url = asset.get("browser_download_url")?.as_str()?.to_string();
                        name.ends_with(INSTALLER_EXT).then_some((name, url))
                    })
                    .collect();
                let download_url = exe_assets
                    .iter()
                    .find(|(n, _)| n.contains("setup"))
                    .or_else(|| exe_assets.first())
                    .map(|(_, u)| u.clone())
                    .unwrap_or_else(|| {
                        format!("https://github.com/{target_repo}/releases/latest/download/{FALLBACK_ASSET}")
                    });

                let has_update = is_newer_version(APP_VERSION, &tag);
                return Ok(UpdateInfo {
                    current_version: APP_VERSION.to_string(),
                    latest_version: tag,
                    has_update,
                    download_url,
                    release_url,
                    notes,
                    repo: target_repo,
                });
            }
        }
    }

    // 2. Yedek olarak repo kökündeki `version.json` dosyasını kontrol et (main veya master dalı)
    for branch in ["main", "master"] {
        let raw_url =
            format!("https://raw.githubusercontent.com/{target_repo}/{branch}/version.json");
        if let Ok(resp) = client.get(&raw_url).send().await {
            if resp.status().is_success() {
                if let Ok(json) = resp.json::<serde_json::Value>().await {
                    let latest = json
                        .get("version")
                        .and_then(|v| v.as_str())
                        .unwrap_or(APP_VERSION)
                        .trim_start_matches(['v', 'V'])
                        .to_string();
                    let download_url = json
                        .get("download_url")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    let release_url = json
                        .get("release_url")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    let notes = json
                        .get("notes")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();

                    let has_update = is_newer_version(APP_VERSION, &latest);
                    return Ok(UpdateInfo {
                        current_version: APP_VERSION.to_string(),
                        latest_version: latest,
                        has_update,
                        download_url,
                        release_url,
                        notes,
                        repo: target_repo,
                    });
                }
            }
        }
    }

    Ok(UpdateInfo {
        current_version: APP_VERSION.to_string(),
        latest_version: APP_VERSION.to_string(),
        has_update: false,
        download_url: format!(
            "https://github.com/{target_repo}/releases/latest/download/{FALLBACK_ASSET}"
        ),
        release_url: format!("https://github.com/{target_repo}"),
        notes: String::new(),
        repo: target_repo,
    })
}

#[derive(Serialize, Clone)]
struct LyricsResult {
    synced_lyrics: String,
    plain_lyrics: String,
    track_name: String,
    artist_name: String,
    source: String,
}

fn clean_lyrics_term(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut depth = 0usize;
    for ch in s.chars() {
        match ch {
            '(' | '[' | '{' => depth += 1,
            ')' | ']' | '}' => depth = depth.saturating_sub(1),
            _ if depth == 0 => out.push(ch),
            _ => {}
        }
    }
    // Küçük harfe çevrilmiş metindeki her baytın orijinal metindeki bayt konumunu tut.
    // (Önceden `find` bayt indeksi `chars().take()` ile karakter sayısı gibi kullanılıyordu;
    // Türkçe karakterli başlıklarda kesim yanlış yerden yapılıyordu.)
    let mut lower = String::with_capacity(out.len());
    let mut orig_at: Vec<usize> = Vec::with_capacity(out.len());
    for (bi, ch) in out.char_indices() {
        for lc in ch.to_lowercase() {
            let before = lower.len();
            lower.push(lc);
            orig_at.extend(std::iter::repeat_n(bi, lower.len() - before));
        }
    }
    // Listedeki ilk değil, metinde en önce geçen gürültü ifadesinden kes
    let cut = [
        "official video",
        "official audio",
        "official music video",
        "lyric video",
        "lyrics",
        "visualizer",
        "resmi video",
        "klip",
        "prod.",
        "feat.",
        "ft.",
    ]
    .iter()
    .filter_map(|noise| lower.find(noise))
    .min()
    .map(|pos| orig_at[pos]);
    let cleaned = match cut {
        Some(bi) => &out[..bi],
        None => out.as_str(),
    };
    cleaned
        .replace('"', " ")
        .replace('|', " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

#[tauri::command]
async fn fetch_lyrics(
    title: String,
    artist: String,
    duration_sec: Option<u32>,
) -> Result<LyricsResult, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("Mihon-Desktop/", env!("CARGO_PKG_VERSION"), " (https://github.com/ArtoMoon/Mihon)"))
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let raw_title = title.trim();
    let raw_artist = artist
        .split([',', '&', '×', ';', '/'])
        .next()
        .unwrap_or(&artist)
        .trim();

    let clean_title = clean_lyrics_term(raw_title);
    let clean_artist = clean_lyrics_term(raw_artist);

    // Eğer başlıkta "Sanatçı - Şarkı" formatı varsa parçala
    let (parsed_artist, parsed_title) = if let Some((a, t)) = clean_title.split_once(" - ") {
        (a.trim().to_string(), t.trim().to_string())
    } else if let Some((a, t)) = clean_title.split_once(" – ") {
        (a.trim().to_string(), t.trim().to_string())
    } else {
        (clean_artist.clone(), clean_title.clone())
    };

    let queries = vec![
        format!("{parsed_artist} {parsed_title}"),
        format!("{clean_artist} {clean_title}"),
        parsed_title.clone(),
        raw_title.to_string(),
    ];

    let target_dur = duration_sec.unwrap_or(0) as i64;
    // Tüm sorgular boyunca en iyi aday. Önceden ilk sonuç veren sorgunun en iyisi (alakasız
    // bir şarkı olsa bile) hemen döndürülüyor, daha isabetli sonraki sorgular hiç denenmiyordu.
    let mut overall_best: Option<(i64, LyricsResult)> = None;
    const GOOD_MATCH: i64 = 90; // en az sanatçı + başlık eşleşmesi

    for q in queries {
        let q_trim = q.trim();
        if q_trim.is_empty() {
            continue;
        }
        let resp = client
            .get("https://lrclib.net/api/search")
            .query(&[("q", q_trim)])
            .send()
            .await;

        if let Ok(r) = resp {
            if r.status().is_success() {
                if let Ok(items) = r.json::<Vec<serde_json::Value>>().await {
                    let mut best: Option<(i64, LyricsResult)> = None;

                    for item in items {
                        let synced = item
                            .get("syncedLyrics")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim()
                            .to_string();
                        let plain = item
                            .get("plainLyrics")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim()
                            .to_string();

                        if synced.is_empty() && plain.is_empty() {
                            continue;
                        }

                        let t_name = item
                            .get("trackName")
                            .and_then(|v| v.as_str())
                            .unwrap_or(raw_title)
                            .to_string();
                        let a_name = item
                            .get("artistName")
                            .and_then(|v| v.as_str())
                            .unwrap_or(raw_artist)
                            .to_string();
                        let item_dur = item
                            .get("duration")
                            .and_then(|v| v.as_f64())
                            .unwrap_or(0.0) as i64;

                        let mut score: i64 = 0;
                        if !synced.is_empty() {
                            score += 100;
                        }
                        let a_low = a_name.to_lowercase();
                        // Boş adlar `contains("")` ile her zaman eşleşip puanı şişiriyordu
                        if !parsed_artist.is_empty()
                            && !a_low.is_empty()
                            && (a_low.contains(&parsed_artist.to_lowercase())
                                || parsed_artist.to_lowercase().contains(&a_low))
                        {
                            score += 50;
                        }
                        let t_low = t_name.to_lowercase();
                        if !parsed_title.is_empty()
                            && !t_low.is_empty()
                            && (t_low.contains(&parsed_title.to_lowercase())
                                || parsed_title.to_lowercase().contains(&t_low))
                        {
                            score += 40;
                        }
                        if target_dur > 0 && item_dur > 0 {
                            let diff = (target_dur - item_dur).abs();
                            if diff <= 4 {
                                score += 35;
                            } else if diff <= 12 {
                                score += 15;
                            } else if diff > 45 {
                                score -= 25;
                            }
                        }

                        let candidate = LyricsResult {
                            synced_lyrics: synced,
                            plain_lyrics: plain,
                            track_name: t_name,
                            artist_name: a_name,
                            source: "LRCLIB".to_string(),
                        };

                        if best.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
                            best = Some((score, candidate));
                        }
                    }

                    if let Some((score, winner)) = best {
                        if score >= GOOD_MATCH {
                            return Ok(winner);
                        }
                        if overall_best.as_ref().is_none_or(|(s, _)| score > *s) {
                            overall_best = Some((score, winner));
                        }
                    }
                }
            }
        }
    }

    overall_best
        .map(|(_, w)| w)
        .ok_or_else(|| "Bu parça için şarkı sözü bulunamadı.".to_string())
}

#[tauri::command]
async fn install_update(app: AppHandle, download_url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let url = if download_url.trim().is_empty() {
        format!("https://github.com/{DEFAULT_GITHUB_REPO}/releases/latest")
    } else {
        download_url.trim().to_string()
    };
    if !url.starts_with("https://") {
        return Err("Geçersiz güncelleme bağlantısı".into());
    }
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| format!("Güncelleme sayfası açılamadı: {e}"))?;
    Ok(())
}

#[derive(Serialize, Clone)]
struct UpdateProgress {
    downloaded: u64,
    total: u64,
}

/// Yeni sürümün kurulum dosyasını uygulama içinde indirir (`update-progress` olaylarıyla
/// ilerleme bildirir), dosyayı doğrular, kurulumu başlatır ve uygulamayı kapatır ki kurulum
/// dosyaları güncelleyebilsin. Yalnızca bu uygulamanın kendi GitHub release'lerinden indirir.
#[tauri::command]
async fn download_and_install_update(app: AppHandle, download_url: String) -> Result<(), String> {
    // Telefonda: yeni APK tarayıcıda iner, kullanıcı dokunup kurar (eski sürümün üzerine).
    #[cfg(target_os = "android")]
    {
        use tauri_plugin_opener::OpenerExt;
        let url = download_url.trim().to_string();
        let allowed_prefix = format!("https://github.com/{DEFAULT_GITHUB_REPO}/releases/");
        if !url.starts_with(&allowed_prefix) || !url.to_lowercase().ends_with(".apk") {
            return Err("Güncelleme yalnızca Mihon Mobil'in GitHub sürümlerinden indirilebilir".into());
        }
        return app
            .opener()
            .open_url(&url, None::<&str>)
            .map_err(|e| format!("İndirme açılamadı: {e}"));
    }
    #[cfg(not(target_os = "android"))]
    {
    use std::sync::atomic::{AtomicBool, Ordering};
    use tauri::Emitter;
    static IN_PROGRESS: AtomicBool = AtomicBool::new(false);

    let url = download_url.trim().to_string();
    let allowed_prefix = format!("https://github.com/{DEFAULT_GITHUB_REPO}/releases/");
    if !url.starts_with(&allowed_prefix) || !url.to_lowercase().ends_with(".exe") {
        return Err("Güncelleme yalnızca Mihon'un GitHub sürümlerinden indirilebilir".into());
    }
    if IN_PROGRESS.swap(true, Ordering::AcqRel) {
        return Err("Güncelleme zaten indiriliyor".into());
    }
    struct Reset;
    impl Drop for Reset {
        fn drop(&mut self) {
            IN_PROGRESS.store(false, Ordering::Release);
        }
    }
    let _reset = Reset;

    let client = reqwest::Client::builder()
        .user_agent(format!("Mihon-Updater/{APP_VERSION}"))
        .connect_timeout(std::time::Duration::from_secs(15))
        .timeout(std::time::Duration::from_secs(600))
        .build()
        .map_err(|e| e.to_string())?;
    let mut resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Güncelleme indirilemedi: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Güncelleme indirilemedi: HTTP {}", resp.status()));
    }
    let total = resp.content_length().unwrap_or(0);

    let file_name = url
        .rsplit('/')
        .next()
        .filter(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c)))
        .unwrap_or("Mihon_Setup.exe")
        .to_string();
    let dir = std::env::temp_dir().join("Mihon-update");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Geçici klasör oluşturulamadı: {e}"))?;
    let target = dir.join(&file_name);
    let partial = dir.join(format!("{file_name}.part"));

    let mut bytes: Vec<u8> = Vec::with_capacity(total as usize);
    let mut last_emit = 0u64;
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("İndirme yarıda kesildi: {e}"))?
    {
        bytes.extend_from_slice(&chunk);
        let done = bytes.len() as u64;
        if done - last_emit >= 256 * 1024 || done == total {
            last_emit = done;
            let _ = app.emit("update-progress", UpdateProgress { downloaded: done, total });
        }
    }

    // Doğrulama: tam boyut ve geçerli Windows çalıştırılabilir dosyası (MZ başlığı)
    if total > 0 && bytes.len() as u64 != total {
        return Err("İndirilen dosya eksik, lütfen tekrar deneyin".into());
    }
    if bytes.len() < 1_000_000 || !bytes.starts_with(b"MZ") {
        return Err("İndirilen dosya geçerli bir kurulum dosyası değil".into());
    }
    std::fs::write(&partial, &bytes).map_err(|e| format!("Kurulum dosyası yazılamadı: {e}"))?;
    std::fs::rename(&partial, &target).map_err(|e| format!("Kurulum dosyası taşınamadı: {e}"))?;

    std::process::Command::new(&target)
        .spawn()
        .map_err(|e| format!("Kurulum başlatılamadı: {e}"))?;

    // Kurulum çalışan exe'nin üzerine yazabilsin diye uygulamayı kapat
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(600)).await;
        handle.exit(0);
    });
    Ok(())
    }
}

#[cfg(target_os = "windows")]
fn start_windows_media_key_poller(app: AppHandle) {
    #[link(name = "user32")]
    unsafe extern "system" {
        fn GetAsyncKeyState(vkey: i32) -> i16;
        fn SetWindowsHookExW(
            id_hook: i32,
            lpfn: unsafe extern "system" fn(i32, usize, isize) -> isize,
            hmod: isize,
            dw_thread_id: u32,
        ) -> isize;
        fn CallNextHookEx(hhk: isize, n_code: i32, w_param: usize, l_param: isize) -> isize;
        fn GetMessageW(lp_msg: *mut [u8; 48], hwnd: isize, min: u32, max: u32) -> i32;
        fn TranslateMessage(lp_msg: *const [u8; 48]) -> i32;
        fn DispatchMessageW(lp_msg: *const [u8; 48]) -> isize;
        fn DefWindowProcW(hwnd: isize, msg: u32, w_param: usize, l_param: isize) -> isize;
        fn RegisterClassW(lp_wnd_class: *const WndClassW) -> u16;
        fn CreateWindowExW(
            dw_ex_style: u32,
            lp_class_name: *const u16,
            lp_window_name: *const u16,
            dw_style: u32,
            x: i32,
            y: i32,
            n_width: i32,
            n_height: i32,
            h_wnd_parent: isize,
            h_menu: isize,
            h_instance: isize,
            lp_param: isize,
        ) -> isize;
        fn RegisterRawInputDevices(
            p_raw_input_devices: *const RawInputDevice,
            ui_num_devices: u32,
            cb_size: u32,
        ) -> i32;
        fn GetRawInputData(
            h_raw_input: isize,
            ui_command: u32,
            p_data: *mut u8,
            pcb_size: *mut u32,
            cb_size_header: u32,
        ) -> u32;
        fn SetWindowLongPtrW(hwnd: isize, n_index: i32, dw_new_long: isize) -> isize;
        fn CallWindowProcW(
            lp_prev_wnd_func: isize,
            hwnd: isize,
            msg: u32,
            w_param: usize,
            l_param: isize,
        ) -> isize;
        fn RegisterHotKey(hwnd: isize, id: i32, fs_modifiers: u32, vk: u32) -> i32;
        fn RegisterShellHookWindow(hwnd: isize) -> i32;
        fn RegisterWindowMessageW(lp_string: *const u16) -> u32;
    }

    #[repr(C)]
    struct WndClassW {
        style: u32,
        lpfn_wnd_proc: unsafe extern "system" fn(isize, u32, usize, isize) -> isize,
        cb_cls_extra: i32,
        cb_wnd_extra: i32,
        h_instance: isize,
        h_icon: isize,
        h_cursor: isize,
        hbr_background: isize,
        lpsz_menu_name: *const u16,
        lpsz_class_name: *const u16,
    }

    #[repr(C)]
    struct RawInputDevice {
        us_usage_page: u16,
        us_usage: u16,
        dw_flags: u32,
        hwnd_target: isize,
    }

    #[repr(C)]
    struct RawInputHeader {
        dw_type: u32,
        dw_size: u32,
        h_device: isize,
        w_param: usize,
    }

    #[repr(C)]
    struct KbdLlHookStruct {
        vk_code: u32,
        scan_code: u32,
        flags: u32,
        time: u32,
        dw_extra_info: usize,
    }

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN: usize = 0x0100;
    const WM_SYSKEYDOWN: usize = 0x0104;
    const WM_KEYUP: usize = 0x0101;
    const WM_SYSKEYUP: usize = 0x0105;
    const MOD_NOREPEAT: u32 = 0x4000;
    const WM_HOTKEY: u32 = 0x0312;
    const WM_INPUT: u32 = 0x00FF;
    const WM_APPCOMMAND: u32 = 0x0319;
    const HSHELL_APPCOMMAND: usize = 12;
    const RIDEV_INPUTSINK: u32 = 0x00000100;
    const RID_INPUT: u32 = 0x10000003;
    const RIM_TYPEKEYBOARD: u32 = 1;
    const RIM_TYPEHID: u32 = 2;
    const GWLP_WNDPROC: i32 = -4;

    const VK_MEDIA_NEXT_TRACK: i32 = 0xB0;
    const VK_MEDIA_PREV_TRACK: i32 = 0xB1;
    const VK_MEDIA_STOP: i32 = 0xB2;
    const VK_MEDIA_PLAY_PAUSE: i32 = 0xB3;

    const APPCOMMAND_MEDIA_NEXTTRACK: i32 = 11;
    const APPCOMMAND_MEDIA_PREVIOUSTRACK: i32 = 12;
    const APPCOMMAND_MEDIA_STOP: i32 = 13;
    const APPCOMMAND_MEDIA_PLAY_PAUSE: i32 = 14;
    const APPCOMMAND_MEDIA_PLAY: i32 = 46;
    const APPCOMMAND_MEDIA_PAUSE: i32 = 47;

    static HOOK_APP: OnceLock<AppHandle> = OnceLock::new();
    static SHELLHOOK_MSG: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    static ORIG_MAIN_WNDPROC: std::sync::atomic::AtomicIsize =
        std::sync::atomic::AtomicIsize::new(0);
    static LAST_EMIT_MS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    // Basılı tutulan medya tuşlarının bit maskesi: tuş basılıyken gelen otomatik tekrar
    // (auto-repeat) KEYDOWN'ları yok sayılır, aksi halde basılı tutmak sürekli parça atlatır.
    static HELD_KEYS: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    let _ = HOOK_APP.set(app.clone());

    /// Sanal tuş kodu için basma/bırakma olayını işler; yalnızca ilk basışta eylem yayınlar.
    fn handle_media_vk(vk: i32, down: bool) {
        let (bit, action) = match vk {
            VK_MEDIA_NEXT_TRACK => (1u32, "next"),
            VK_MEDIA_PREV_TRACK => (2, "prev"),
            VK_MEDIA_STOP => (4, "stop"),
            VK_MEDIA_PLAY_PAUSE => (8, "playpause"),
            _ => return,
        };
        if down {
            let was = HELD_KEYS.fetch_or(bit, std::sync::atomic::Ordering::AcqRel);
            if was & bit == 0 {
                emit_media_action(action);
            }
        } else {
            HELD_KEYS.fetch_and(!bit, std::sync::atomic::Ordering::AcqRel);
        }
    }

    fn emit_media_action(action: &str) {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        // Birden çok kaynak (LL hook, RawInput, hotkey, poller, SMTC) farklı thread'lerden aynı
        // tuşa tepki verir. load+store yarışı iki thread'in birden geçmesine (çift atlama) izin
        // veriyordu; compare_exchange ile yalnızca bir tanesi kazanır.
        let mut prev = LAST_EMIT_MS.load(std::sync::atomic::Ordering::Relaxed);
        loop {
            if now.saturating_sub(prev) < 220 {
                return;
            }
            match LAST_EMIT_MS.compare_exchange_weak(
                prev,
                now,
                std::sync::atomic::Ordering::AcqRel,
                std::sync::atomic::Ordering::Relaxed,
            ) {
                Ok(_) => break,
                Err(actual) => prev = actual,
            }
        }

        if let Some(app_handle) = HOOK_APP.get() {
            if let Some(w) = app_handle.get_webview_window("main") {
                let js = format!("window.__mihonMediaKey && window.__mihonMediaKey('{action}')");
                let _ = w.eval(&js);
            }
        }
    }

    // Windows Native SMTC (`SystemMediaTransportControls`) Bağlantısı:
    // Logitech G HUB fare tuşları doğrudan Windows SMTC oturumuna NextTrack / PreviousTrack / PlayPause gönderir.
    if let Some(main_win) = app.get_webview_window("main") {
        if let Ok(hwnd) = main_win.hwnd() {
            unsafe {
                if let Ok(interop) = windows::core::factory::<
                    windows::Media::SystemMediaTransportControls,
                    windows::Win32::System::WinRT::ISystemMediaTransportControlsInterop,
                >() {
                    if let Ok(smtc) = interop
                        .GetForWindow::<windows::Media::SystemMediaTransportControls>(
                            windows::Win32::Foundation::HWND(hwnd.0),
                        )
                    {
                        let _ = smtc.SetIsEnabled(true);
                        let _ = smtc.SetIsPlayEnabled(true);
                        let _ = smtc.SetIsPauseEnabled(true);
                        let _ = smtc.SetIsNextEnabled(true);
                        let _ = smtc.SetIsPreviousEnabled(true);
                        let _ = smtc.SetIsStopEnabled(true);
                        let _ = smtc.SetPlaybackStatus(windows::Media::MediaPlaybackStatus::Playing);

                        if let Ok(updater) = smtc.DisplayUpdater() {
                            let _ = updater.SetType(windows::Media::MediaPlaybackType::Music);
                            if let Ok(props) = updater.MusicProperties() {
                                let _ = props.SetTitle(&windows::core::HSTRING::from("Mihon"));
                                let _ = props.SetArtist(&windows::core::HSTRING::from("Mihon Music"));
                            }
                            let _ = updater.Update();
                        }

                        let handler = windows::Foundation::TypedEventHandler::<
                            windows::Media::SystemMediaTransportControls,
                            windows::Media::SystemMediaTransportControlsButtonPressedEventArgs,
                        >::new(|_sender, args| {
                            if let Some(args) = args.as_ref() {
                                if let Ok(btn) = args.Button() {
                                    match btn {
                                        windows::Media::SystemMediaTransportControlsButton::Next => {
                                            emit_media_action("next");
                                        }
                                        windows::Media::SystemMediaTransportControlsButton::Previous => {
                                            emit_media_action("prev");
                                        }
                                        windows::Media::SystemMediaTransportControlsButton::Play
                                        | windows::Media::SystemMediaTransportControlsButton::Pause => {
                                            emit_media_action("playpause");
                                        }
                                        windows::Media::SystemMediaTransportControlsButton::Stop => {
                                            emit_media_action("stop");
                                        }
                                        _ => {}
                                    }
                                }
                            }
                            Ok(())
                        });
                        let _ = smtc.ButtonPressed(&handler);
                        let _ = SMTC_GLOBAL.set(smtc);
                    }
                }
            }
        }
    }

    fn handle_appcommand(l_param: isize) -> bool {
        let cmd = ((l_param >> 16) & 0x0FFF) as i32;
        match cmd {
            APPCOMMAND_MEDIA_NEXTTRACK => {
                emit_media_action("next");
                true
            }
            APPCOMMAND_MEDIA_PREVIOUSTRACK => {
                emit_media_action("prev");
                true
            }
            APPCOMMAND_MEDIA_STOP => {
                emit_media_action("stop");
                true
            }
            APPCOMMAND_MEDIA_PLAY_PAUSE | APPCOMMAND_MEDIA_PLAY | APPCOMMAND_MEDIA_PAUSE => {
                emit_media_action("playpause");
                true
            }
            _ => false,
        }
    }

    // Ana Tauri penceresinde WM_APPCOMMAND alt sınıflaması (pencere odaklıyken G HUB APPCOMMAND gönderirse yakalar)
    if let Some(main_win) = app.get_webview_window("main") {
        if let Ok(hwnd) = main_win.hwnd() {
            unsafe extern "system" fn subclass_wnd_proc(
                hwnd: isize,
                msg: u32,
                w_param: usize,
                l_param: isize,
            ) -> isize {
                if msg == WM_APPCOMMAND && handle_appcommand(l_param) {
                    return 1;
                }
                let orig = ORIG_MAIN_WNDPROC.load(std::sync::atomic::Ordering::Relaxed);
                if orig != 0 {
                    unsafe { CallWindowProcW(orig, hwnd, msg, w_param, l_param) }
                } else {
                    unsafe { DefWindowProcW(hwnd, msg, w_param, l_param) }
                }
            }
            unsafe {
                let old = SetWindowLongPtrW(
                    hwnd.0 as isize,
                    GWLP_WNDPROC,
                    subclass_wnd_proc as *const () as isize,
                );
                if old != 0 {
                    ORIG_MAIN_WNDPROC.store(old, std::sync::atomic::Ordering::Relaxed);
                }
            }
        }
    }

    unsafe extern "system" fn ll_keyboard_proc(
        n_code: i32,
        w_param: usize,
        l_param: isize,
    ) -> isize {
        if n_code >= 0 && l_param != 0 {
            let kb = unsafe { &*(l_param as *const KbdLlHookStruct) };
            if w_param == WM_KEYDOWN || w_param == WM_SYSKEYDOWN {
                handle_media_vk(kb.vk_code as i32, true);
            } else if w_param == WM_KEYUP || w_param == WM_SYSKEYUP {
                handle_media_vk(kb.vk_code as i32, false);
            }
        }
        unsafe { CallNextHookEx(0, n_code, w_param, l_param) }
    }

    unsafe extern "system" fn raw_input_wnd_proc(
        hwnd: isize,
        msg: u32,
        w_param: usize,
        l_param: isize,
    ) -> isize {
        if msg == WM_APPCOMMAND && handle_appcommand(l_param) {
            return 1;
        }
        let sh_msg = SHELLHOOK_MSG.load(std::sync::atomic::Ordering::Relaxed);
        if sh_msg != 0 && msg == sh_msg && w_param == HSHELL_APPCOMMAND {
            if handle_appcommand(l_param) {
                return 1;
            }
        }
        if msg == WM_HOTKEY {
            match w_param as i32 {
                1001 => emit_media_action("next"),
                1002 => emit_media_action("prev"),
                1003 => emit_media_action("playpause"),
                1004 => emit_media_action("stop"),
                _ => {}
            }
            return 1;
        }
        if msg == WM_INPUT && l_param != 0 {
            let mut size: u32 = 0;
            let header_size = std::mem::size_of::<RawInputHeader>() as u32;
            unsafe {
                GetRawInputData(
                    l_param,
                    RID_INPUT,
                    std::ptr::null_mut(),
                    &mut size,
                    header_size,
                );
                if size > 0 && size <= 512 {
                    let mut buf = vec![0u8; size as usize];
                    if GetRawInputData(
                        l_param,
                        RID_INPUT,
                        buf.as_mut_ptr(),
                        &mut size,
                        header_size,
                    ) == size
                    {
                        let header = &*(buf.as_ptr() as *const RawInputHeader);
                        let payload = &buf[header_size as usize..];
                        if header.dw_type == RIM_TYPEKEYBOARD && payload.len() >= 10 {
                            let flags = u16::from_le_bytes([payload[2], payload[3]]);
                            let vkey = u16::from_le_bytes([payload[6], payload[7]]) as i32;
                            // RI_KEY_BREAK (0x01) bırakma, aksi halde basma
                            handle_media_vk(vkey, (flags & 0x01) == 0);
                        } else if header.dw_type == RIM_TYPEHID && payload.len() >= 9 {
                            // Logitech G HUB sanal HID Consumer Control (Usage Page 0x0C) raporlarını çözümle
                            // 0xB5 = Scan Next Track, 0xB6 = Scan Previous Track, 0xCD = Play/Pause, 0xB7 = Stop
                            let raw_data = &payload[8..];
                            for &byte in raw_data {
                                match byte {
                                    0xB5 => {
                                        emit_media_action("next");
                                        break;
                                    }
                                    0xB6 => {
                                        emit_media_action("prev");
                                        break;
                                    }
                                    0xCD => {
                                        emit_media_action("playpause");
                                        break;
                                    }
                                    0xB7 => {
                                        emit_media_action("stop");
                                        break;
                                    }
                                    _ => {}
                                }
                            }
                        }
                    }
                }
            }
        }
        unsafe { DefWindowProcW(hwnd, msg, w_param, l_param) }
    }

    // 1. Düşük Seviyeli Kanca + RawInput HID Consumer Control (0x0C / 0x01) + Klavye Dinleyicisi
    // (Logitech G HUB sanal HID sürücüsünün gönderdiği 0xB5/0xB6 Next/Prev sinyallerini doğrudan donanım katmanında yakalar)
    std::thread::spawn(move || unsafe {
        let class_name: Vec<u16> = "MihonMediaRawInputSink\0".encode_utf16().collect();
        let wc = WndClassW {
            style: 0,
            lpfn_wnd_proc: raw_input_wnd_proc,
            cb_cls_extra: 0,
            cb_wnd_extra: 0,
            h_instance: 0,
            h_icon: 0,
            h_cursor: 0,
            hbr_background: 0,
            lpsz_menu_name: std::ptr::null(),
            lpsz_class_name: class_name.as_ptr(),
        };
        RegisterClassW(&wc);
        let hwnd = CreateWindowExW(
            0,
            class_name.as_ptr(),
            class_name.as_ptr(),
            0,
            0,
            0,
            0,
            0,
            0, // Top-level görünmez pencere (RegisterShellHookWindow için zorunlu)
            0,
            0,
            0,
        );
        if hwnd != 0 {
            let sh_str: Vec<u16> = "SHELLHOOK\0".encode_utf16().collect();
            let sh_id = RegisterWindowMessageW(sh_str.as_ptr());
            if sh_id != 0 {
                SHELLHOOK_MSG.store(sh_id, std::sync::atomic::Ordering::Relaxed);
                RegisterShellHookWindow(hwnd);
            }

            // Global Hotkey kaydı (UIPI engeline takılmadan Logitech G HUB medya tuşlarını yakalar)
            let _ = RegisterHotKey(hwnd, 1001, MOD_NOREPEAT, VK_MEDIA_NEXT_TRACK as u32);
            let _ = RegisterHotKey(hwnd, 1002, MOD_NOREPEAT, VK_MEDIA_PREV_TRACK as u32);
            let _ = RegisterHotKey(hwnd, 1003, MOD_NOREPEAT, VK_MEDIA_PLAY_PAUSE as u32);
            let _ = RegisterHotKey(hwnd, 1004, MOD_NOREPEAT, VK_MEDIA_STOP as u32);

            let devices = [
                // HID Consumer Control (0x0C, 0x01) — Logitech G HUB medya makrolarının gönderdiği paketler
                RawInputDevice {
                    us_usage_page: 0x000C,
                    us_usage: 0x0001,
                    dw_flags: RIDEV_INPUTSINK,
                    hwnd_target: hwnd,
                },
                // HID Keyboard (0x01, 0x06)
                RawInputDevice {
                    us_usage_page: 0x0001,
                    us_usage: 0x0006,
                    dw_flags: RIDEV_INPUTSINK,
                    hwnd_target: hwnd,
                },
            ];
            RegisterRawInputDevices(
                devices.as_ptr(),
                devices.len() as u32,
                std::mem::size_of::<RawInputDevice>() as u32,
            );
        }

        let _hook = SetWindowsHookExW(WH_KEYBOARD_LL, ll_keyboard_proc, 0, 0);
        let mut msg = [0u8; 48];
        while GetMessageW(&mut msg, 0, 0, 0) > 0 {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    });

    // 2. Yedek GetAsyncKeyState yoklayıcısı (Standart medya tuşları için)
    std::thread::spawn(move || {
        let mut prev_next = false;
        let mut prev_prev = false;
        let mut prev_stop = false;
        let mut prev_play = false;

        loop {
            std::thread::sleep(std::time::Duration::from_millis(25));
            unsafe {
                let is_next = (GetAsyncKeyState(VK_MEDIA_NEXT_TRACK) as u16 & 0x8000) != 0;
                let is_prev = (GetAsyncKeyState(VK_MEDIA_PREV_TRACK) as u16 & 0x8000) != 0;
                let is_stop = (GetAsyncKeyState(VK_MEDIA_STOP) as u16 & 0x8000) != 0;
                let is_play = (GetAsyncKeyState(VK_MEDIA_PLAY_PAUSE) as u16 & 0x8000) != 0;

                if is_next && !prev_next {
                    emit_media_action("next");
                }
                if is_prev && !prev_prev {
                    emit_media_action("prev");
                }
                if is_stop && !prev_stop {
                    emit_media_action("stop");
                }
                if is_play && !prev_play {
                    emit_media_action("playpause");
                }

                prev_next = is_next;
                prev_prev = is_prev;
                prev_stop = is_stop;
                prev_play = is_play;
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    eprintln!("[Helios] Starting...");
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        eprintln!("[Helios] Single-instance: another instance tried to start");
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.show();
            let _ = w.unminimize();
            let _ = w.set_focus();
        }
    }));

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_mihon_stream::init())
        .setup(|app| {
            eprintln!("[Mihon] Setup started");
            #[cfg(target_os = "windows")]
            start_windows_media_key_poller(app.handle().clone());

            if let Ok(cache_dir) = audio_cache_dir(&app.handle()) {
                tauri::async_runtime::spawn(async move {
                    audio::warmup_launcher(&cache_dir).await;
                });
            }

            #[cfg(desktop)]
            {
                if let Ok(exe) = std::env::current_exe() {
                    if let Some(dir) = exe.parent() {
                        let _ = std::fs::remove_file(dir.join("Mihon.old.exe"));
                    }
                }
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            search,
            search_audius,
            prepare_track,
            redownload_track,
            cache_info,
            clear_cache,
            minimize_window,
            toggle_maximize,
            toggle_fullscreen,
            close_window,
            open_external_url,
            import_spotify,
            recommend_similar,
            artist_page,
            album_page,
            update_discord_presence,
            clear_discord_presence,
            load_library,
            save_library,
            check_for_updates,
            install_update,
            download_and_install_update,
            media_session_update,
            media_session_stop,
            fetch_lyrics,
            sync::sync_discover,
            sync::sync_exchange
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
    eprintln!("[Helios] App exited normally");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lyrics_term_cuts_at_earliest_noise_with_unicode() {
        assert_eq!(clean_lyrics_term("Gülüm şu dünya feat. X (Official Video)"), "Gülüm şu dünya");
        assert_eq!(clean_lyrics_term("Şarkı ft. Ali official video"), "Şarkı");
        assert_eq!(clean_lyrics_term("İstanbul Lyrics"), "İstanbul");
    }
}

#[cfg(test)]
mod live_update_check {
    /// Ağ gerektirir: `cargo test --lib live_update_check -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn picks_setup_installer_from_latest_release() {
        let info = super::check_for_updates(None).await.unwrap();
        println!(
            "current={} latest={} has_update={} url={}",
            info.current_version, info.latest_version, info.has_update, info.download_url
        );
        assert!(info.download_url.to_lowercase().contains("setup"));
        assert!(info.download_url.starts_with("https://github.com/ArtoMoon/Mihon/releases/"));
    }
}
