//! Audius (https://audius.co): bağımsız sanatçıların tam uzunlukta, ücretsiz ve yasal olarak
//! çalınabilen şarkıları. Anahtar gerektirmez; isteklere yalnızca `app_name` eklenir.
//!
//! İki iş görür:
//! 1. Aramada YouTube sonuçlarının yanında "Audius" sonuçları.
//! 2. YouTube'dan inmeyen bir şarkı Audius'ta da varsa onun yerine Audius kopyası çalınır.
//!
//! Audius parçalarının kimliği `audius-<id>` biçimindedir: dosya adında geçerli, YouTube
//! kimlikleriyle (tam 11 karakter, bu önek yok) karışmaz.

use crate::music::Track;
use serde::Deserialize;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

const API: &str = "https://api.audius.co/v1";
const APP_NAME: &str = "Mihon";
pub const ID_PREFIX: &str = "audius-";

fn client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("Mihon")
            .connect_timeout(std::time::Duration::from_secs(10))
            .build()
            .unwrap_or_default()
    })
}

#[derive(Deserialize)]
struct Resp<T> {
    data: T,
}

#[derive(Deserialize)]
struct ApiUser {
    #[serde(default)]
    name: String,
    #[serde(default)]
    handle: String,
}

#[derive(Deserialize, Default)]
struct ApiArtwork {
    #[serde(rename = "480x480", default)]
    medium: Option<String>,
    #[serde(rename = "150x150", default)]
    small: Option<String>,
}

#[derive(Deserialize)]
struct ApiTrack {
    id: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    duration: u32,
    #[serde(default)]
    genre: Option<String>,
    #[serde(default = "yes")]
    is_streamable: bool,
    #[serde(default)]
    artwork: Option<ApiArtwork>,
    user: ApiUser,
}

fn yes() -> bool {
    true
}

pub fn is_audius_id(id: &str) -> bool {
    id.starts_with(ID_PREFIX)
}

fn fmt_duration(sec: u32) -> String {
    format!("{}:{:02}", sec / 60, sec % 60)
}

fn to_track(t: ApiTrack) -> Track {
    let art = t.artwork.unwrap_or_default();
    let artist = if t.user.name.trim().is_empty() {
        t.user.handle.clone()
    } else {
        t.user.name.clone()
    };
    Track {
        id: format!("{ID_PREFIX}{}", t.id),
        title: t.title,
        artist,
        album: t.genre.filter(|g| !g.is_empty()).map_or_else(|| "Audius".into(), |g| format!("Audius · {g}")),
        duration: fmt_duration(t.duration),
        duration_sec: t.duration,
        thumbnail: art.medium.or(art.small).unwrap_or_default(),
        artist_ids: vec![],
    }
}

async fn search_raw(query: &str, limit: u32) -> Result<Vec<ApiTrack>, String> {
    let resp = client()
        .get(format!("{API}/tracks/search"))
        .query(&[
            ("query", query),
            ("app_name", APP_NAME),
            ("limit", &limit.to_string()),
        ])
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await
        .map_err(|e| format!("Audius'a ulaşılamadı: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Audius arama hatası: HTTP {}", resp.status()));
    }
    let body: Resp<Vec<ApiTrack>> = resp
        .json()
        .await
        .map_err(|e| format!("Audius yanıtı okunamadı: {e}"))?;
    Ok(body
        .data
        .into_iter()
        .filter(|t| t.is_streamable && t.duration > 0 && !t.id.is_empty())
        .collect())
}

/// Audius'ta şarkı arar.
pub async fn search(query: &str, limit: u32) -> Result<Vec<Track>, String> {
    Ok(search_raw(query, limit).await?.into_iter().map(to_track).collect())
}

/// Karşılaştırma için: küçük harf, yalnızca harf/rakam, tek boşluk.
fn norm(s: &str) -> String {
    let lower = s.to_lowercase();
    let mut out = String::with_capacity(lower.len());
    let mut space = true;
    for c in lower.chars() {
        if c.is_alphanumeric() {
            out.push(c);
            space = false;
        } else if !space {
            out.push(' ');
            space = true;
        }
    }
    out.trim_end().to_string()
}

/// YouTube başlığından şarkı adını ayıklar: "(Official Video)", "[Lyrics]", "| ..." gibi ekleri atar.
fn core_title(title: &str) -> String {
    let mut s = String::new();
    let mut depth = 0i32;
    for c in title.chars() {
        match c {
            '(' | '[' | '{' => depth += 1,
            ')' | ']' | '}' => depth = (depth - 1).max(0),
            _ if depth == 0 => s.push(c),
            _ => {}
        }
    }
    let cut = s.split(['|', '/']).next().unwrap_or(&s).to_string();
    let lower = cut.to_lowercase();
    let cut = match lower.find(" ft.").or_else(|| lower.find(" feat")) {
        Some(i) => cut[..i].to_string(),
        None => cut,
    };
    norm(&cut)
}

/// YouTube'daki bir şarkının Audius'taki kopyasını bulur. Yanlış şarkı çalmamak için temkinli:
/// şarkı adı eşleşmeli, sanatçı da eşleşmeli ya da süre çok yakın olmalı.
pub async fn find_match(title: &str, artist: &str, duration_sec: u32) -> Option<Track> {
    let want_title = core_title(title);
    if want_title.len() < 2 {
        return None;
    }
    // "Sanatçı - Şarkı" biçimli YouTube başlıklarında sanatçı başlığın içindedir
    let (want_title, want_artist) = match title.split_once(" - ") {
        Some((a, t)) if core_title(t).len() >= 2 => (core_title(t), norm(a)),
        _ => (want_title, norm(artist)),
    };
    let query = format!("{want_artist} {want_title}");
    let candidates = search_raw(query.trim(), 10).await.ok()?;

    candidates
        .into_iter()
        .filter_map(|t| {
            let got_title = core_title(&t.title);
            let title_ok = got_title == want_title
                || (want_title.len() >= 4 && got_title.contains(&want_title))
                || (got_title.len() >= 4 && want_title.contains(&got_title));
            if !title_ok {
                return None;
            }
            let artist_ok = !want_artist.is_empty()
                && [norm(&t.user.name), norm(&t.user.handle)]
                    .iter()
                    .any(|a| !a.is_empty() && (a.contains(&want_artist) || want_artist.contains(a.as_str())));
            let dur_diff = (t.duration as i64 - duration_sec as i64).unsigned_abs();
            let dur_known = duration_sec > 0;
            // Süre biliniyorsa çok farklı sürüm (mix, uzun versiyon) kabul edilmez
            if dur_known && dur_diff > (duration_sec as u64 / 6).max(12) {
                return None;
            }
            let dur_close = dur_known && dur_diff <= 4;
            if !(artist_ok || dur_close) {
                return None;
            }
            let score = (got_title == want_title) as u32 * 4 + artist_ok as u32 * 3 + dur_close as u32 * 2;
            Some((score, t))
        })
        .max_by_key(|(score, _)| *score)
        .map(|(_, t)| to_track(t))
}

/// Audius parçasını indirir ve önbellekteki yolunu döndürür (`<önbellek>/audius-<id>.mp3`).
pub async fn download(cache_dir: &Path, id: &str) -> Result<PathBuf, String> {
    let raw_id = id.strip_prefix(ID_PREFIX).unwrap_or(id);
    if raw_id.is_empty() || !raw_id.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err("Geçersiz Audius kimliği".into());
    }
    let resp = client()
        .get(format!("{API}/tracks/{raw_id}/stream"))
        .query(&[("app_name", APP_NAME)])
        .timeout(std::time::Duration::from_secs(150))
        .send()
        .await
        .map_err(|e| format!("Audius indirme hatası: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Audius indirme hatası: HTTP {}", resp.status()));
    }
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Audius indirme hatası: {e}"))?;
    if bytes.len() < 20_000 {
        return Err("Audius'tan gelen dosya eksik".into());
    }

    let tmp_dir = cache_dir.join(".tmp");
    tokio::fs::create_dir_all(&tmp_dir)
        .await
        .map_err(|e| format!("Geçici klasör oluşturulamadı: {e}"))?;
    let tmp = tmp_dir.join(format!("{id}.mp3.part"));
    tokio::fs::write(&tmp, &bytes)
        .await
        .map_err(|e| format!("Dosya yazılamadı: {e}"))?;
    let final_path = cache_dir.join(format!("{id}.mp3"));
    if tokio::fs::rename(&tmp, &final_path).await.is_err() {
        tokio::fs::copy(&tmp, &final_path)
            .await
            .map_err(|e| format!("Dosya önbelleğe taşınamadı: {e}"))?;
        let _ = tokio::fs::remove_file(&tmp).await;
    }
    Ok(final_path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn core_title_strips_youtube_noise() {
        assert_eq!(core_title("Blinding Lights (Official Video)"), "blinding lights");
        assert_eq!(core_title("Let Me Go | Reggae Neo-Soul Soulful"), "let me go");
        assert_eq!(core_title("Song Name ft. Someone [Lyrics]"), "song name");
    }

    #[test]
    fn audius_ids_never_look_like_youtube_ids() {
        assert!(is_audius_id("audius-YmJWK"));
        assert!(!is_audius_id("dQw4w9WgXcQ"));
    }

    /// Canlı Audius testi: `cargo test -- --ignored audius_live`
    #[tokio::test]
    #[ignore]
    async fn audius_live_search_and_download() {
        let res = search("lofi", 3).await.expect("search");
        assert!(!res.is_empty());
        let dir = std::env::temp_dir().join("mihon-audius-test");
        let _ = std::fs::create_dir_all(&dir);
        let p = download(&dir, &res[0].id).await.expect("download");
        assert!(std::fs::metadata(&p).unwrap().len() > 20_000);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Canlı: Audius'taki bir şarkı kendi adı/sanatçısıyla aranınca kendisi bulunmalı,
    /// alakasız bir isim hiçbir şey bulmamalı.
    #[tokio::test]
    #[ignore]
    async fn audius_live_find_match() {
        let res = search("chill", 5).await.expect("search");
        let t = &res[0];
        let found = find_match(&t.title, &t.artist, t.duration_sec).await.expect("match");
        assert_eq!(core_title(&found.title), core_title(&t.title));
        assert!(find_match("zzqx nonexistent qqzz song", "nobody", 200).await.is_none());
    }
}
