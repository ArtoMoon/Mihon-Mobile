//! YouTube Music arama ve Akıllı Benzer Şarkı Radyo (RDAMVM) Servisi.

use serde::Serialize;
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

const SEARCH_URL: &str = "https://music.youtube.com/youtubei/v1/search?alt=json&prettyPrint=false";
const NEXT_URL: &str = "https://music.youtube.com/youtubei/v1/next?alt=json&prettyPrint=false";
const CLIENT_VERSION: &str = "1.20241023.01.00";
const SONGS_FILTER: &str = "EgWKAQIIAWoMEA4QChADEAQQCRAF";

#[derive(Debug, Clone, Serialize)]
pub struct Track {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration: String,
    pub duration_sec: u32,
    pub thumbnail: String,
    /// YouTube Music sanatçı kanal kimlikleri (`UC…`), `artist` alanındaki sırayla.
    /// İsimden bağımsız, kesin sanatçı doğrulaması için kullanılır. Bilinmiyorsa boştur.
    #[serde(default)]
    pub artist_ids: Vec<String>,
}

/// Kimliği doğrulanmış bir sanatçının sayfası.
#[derive(Debug, Clone, Serialize)]
pub struct ArtistPage {
    pub id: String,
    pub name: String,
    pub thumbnail: String,
    /// Yalnızca bu sanatçının kimliğini taşıyan parçalar (tekli ve düetler).
    pub tracks: Vec<Track>,
    /// Albümler, ardından single'lar ve EP'ler (YouTube Music sırasıyla).
    pub albums: Vec<AlbumRef>,
    pub similar: Vec<ArtistRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AlbumRef {
    pub id: String,
    pub title: String,
    /// "Albüm", "Single" veya "EP"
    pub kind: String,
    pub year: String,
    pub thumbnail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct AlbumPage {
    pub id: String,
    pub title: String,
    pub kind: String,
    pub year: String,
    pub artist: String,
    pub artist_ids: Vec<String>,
    pub thumbnail: String,
    pub tracks: Vec<Track>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ArtistRef {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecommendationResult {
    pub seed_title: String,
    pub seed_artist: String,
    pub detected_genre: String,
    pub algorithm_summary: String,
    pub tracks: Vec<Track>,
}

fn client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36")
            .build()
            .expect("HTTP istemcisi olusturulamadi")
    })
}

pub async fn search(query: &str) -> Result<Vec<Track>, String> {
    let data = search_raw(query, SONGS_FILTER).await?;
    Ok(parse_results(&data))
}

/// Arama yanıtındaki tüm raf satırları (musicResponsiveListItemRenderer).
fn shelf_items(data: &Value) -> Vec<&Value> {
    data.pointer("/contents/tabbedSearchResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|s| s.pointer("/musicShelfRenderer/contents").and_then(Value::as_array))
        .flatten()
        .filter_map(|it| it.get("musicResponsiveListItemRenderer"))
        .collect()
}

async fn search_raw(query: &str, filter: &str) -> Result<Value, String> {
    let body = json!({
        "context": { "client": { "clientName": "WEB_REMIX", "clientVersion": CLIENT_VERSION, "hl": "tr", "gl": "TR" } },
        "query": query,
        "params": filter,
    });

    let resp = client()
        .post(SEARCH_URL)
        .header("Origin", "https://music.youtube.com")
        .header("Referer", "https://music.youtube.com/")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Ağ hatası: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("YouTube Music HTTP {}", resp.status()));
    }

    resp.json().await.map_err(|e| format!("Yanıt çözümlenemedi: {e}"))
}

/// YouTube Music `RDAMVM{video_id}` Akustik & İşbirlikçi Filtreleme Radyo Grafiğini çeker.
async fn fetch_radio_candidates(video_id: &str) -> Result<Vec<Track>, String> {
    let body = json!({
        "context": {
            "client": {
                "clientName": "WEB_REMIX",
                "clientVersion": CLIENT_VERSION,
                "hl": "tr",
                "gl": "TR"
            }
        },
        "videoId": video_id,
        "playlistId": format!("RDAMVM{video_id}"),
        "isAudioOnly": true
    });

    let resp = client()
        .post(NEXT_URL)
        .header("Origin", "https://music.youtube.com")
        .header("Referer", "https://music.youtube.com/")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Radyo ağ hatası: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("YouTube Music Next HTTP {}", resp.status()));
    }

    let data: Value = resp.json().await.map_err(|e| format!("Radyo yanıtı çözümlenemedi: {e}"))?;
    Ok(parse_radio_results(&data))
}

const BROWSE_URL: &str = "https://music.youtube.com/youtubei/v1/browse?alt=json&prettyPrint=false";
const ARTISTS_FILTER: &str = "EgWKAQIgAWoMEA4QChADEAQQCRAF";

async fn browse(browse_id: &str) -> Result<Value, String> {
    let body = json!({
        "context": { "client": { "clientName": "WEB_REMIX", "clientVersion": CLIENT_VERSION, "hl": "tr", "gl": "TR" } },
        "browseId": browse_id,
    });
    let resp = client()
        .post(BROWSE_URL)
        .header("Origin", "https://music.youtube.com")
        .header("Referer", "https://music.youtube.com/")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Ağ hatası: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("YouTube Music HTTP {}", resp.status()));
    }
    resp.json().await.map_err(|e| format!("Yanıt çözümlenemedi: {e}"))
}

/// Geçerli bir YouTube Music sanatçı kanal kimliği mi?
pub fn is_valid_artist_id(id: &str) -> bool {
    id.len() == 24 && id.starts_with("UC") && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// Sanatçı adından kanal kimliğini bulur. Önce şarkı aramasında adı birebir (Türkçe harf
/// farkları katlanarak) eşleşen sanatçı bağlantılarını sayar ve en sık geçeni seçer; bulamazsa
/// sanatçı filtresiyle arar. Ad benzerliğine (alt dize) asla güvenmez.
pub async fn resolve_artist_id(name: &str) -> Result<String, String> {
    let wanted = fold_name(primary_artist_name(name));
    if wanted.is_empty() {
        return Err("Sanatçı adı boş".into());
    }

    let data = search_raw(name, SONGS_FILTER).await?;
    let mut counts: HashMap<String, usize> = HashMap::new();
    for item in shelf_items(&data) {
        let n = item.get("flexColumns").and_then(Value::as_array).map_or(0, Vec::len);
        for i in 0..n {
            for run in flex_runs(item, i) {
                let text = run.get("text").and_then(Value::as_str).unwrap_or("");
                if fold_name(text) != wanted {
                    continue;
                }
                if let Some(id) = artist_ids_from_runs(std::slice::from_ref(&run)).into_iter().next() {
                    *counts.entry(id).or_insert(0) += 1;
                }
            }
        }
    }
    if let Some((id, _)) = counts.into_iter().max_by_key(|(_, c)| *c) {
        return Ok(id);
    }

    // Yedek: sanatçı filtresiyle ara, adı birebir eşleşen ilk sanatçı
    let data = search_raw(name, ARTISTS_FILTER).await?;
    for item in shelf_items(&data) {
        let title = column_runs(item, 0).concat();
        let id = item
            .pointer("/navigationEndpoint/browseEndpoint/browseId")
            .and_then(Value::as_str)
            .unwrap_or("");
        if fold_name(&title) == wanted && is_valid_artist_id(id) {
            return Ok(id.to_string());
        }
    }
    Err(format!("“{name}” adlı sanatçı doğrulanamadı"))
}

/// Sanatçı sayfasını kimlikle çeker: ad, görsel, şarkılar ve benzer sanatçılar.
/// Şarkı listesine yalnızca bu kimliği taşıyan parçalar alınır (kesin doğrulama).
pub async fn fetch_artist_page(artist_id: &str) -> Result<ArtistPage, String> {
    if !is_valid_artist_id(artist_id) {
        return Err("Geçersiz sanatçı kimliği".into());
    }
    let data = browse(artist_id).await?;

    let header = data
        .get("header")
        .and_then(|h| h.as_object())
        .and_then(|o| o.values().next())
        .cloned()
        .unwrap_or(Value::Null);
    let name = header
        .pointer("/title/runs")
        .and_then(Value::as_array)
        .map(|runs| runs.iter().filter_map(|r| r.get("text").and_then(Value::as_str)).collect::<String>())
        .unwrap_or_default();
    let thumbnail = header
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .and_then(Value::as_array)
        .and_then(|a| a.last())
        .and_then(|t| t.get("url"))
        .and_then(Value::as_str)
        .map(upscale_thumbnail)
        .unwrap_or_default();

    let sections = data
        .pointer("/contents/singleColumnBrowseResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    // Şarkılar rafı: üstte 5 parça + tüm şarkıların bulunduğu oynatma listesine bağlantı
    let songs_shelf = sections.iter().find_map(|s| s.get("musicShelfRenderer"));
    let mut tracks: Vec<Track> = Vec::new();
    if let Some(shelf) = songs_shelf {
        let all_songs_id = shelf
            .pointer("/bottomEndpoint/browseEndpoint/browseId")
            .or_else(|| shelf.pointer("/title/runs/0/navigationEndpoint/browseEndpoint/browseId"))
            .and_then(Value::as_str);
        if let Some(pl) = all_songs_id {
            if let Ok(pl_data) = browse(pl).await {
                tracks = pl_data
                    .pointer("/contents/twoColumnBrowseResultsRenderer/secondaryContents/sectionListRenderer/contents/0/musicPlaylistShelfRenderer/contents")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .filter_map(|it| it.get("musicResponsiveListItemRenderer"))
                    .filter_map(parse_playlist_item)
                    .collect();
            }
        }
        if tracks.is_empty() {
            tracks = shelf
                .get("contents")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
                .filter_map(|it| it.get("musicResponsiveListItemRenderer"))
                .filter_map(parse_playlist_item)
                .collect();
        }
    }
    tracks.retain(|t| t.artist_ids.iter().any(|a| a == artist_id));

    // Bazı kanalların sayfasında "tüm şarkılar" listesi yoktur (yalnızca 5 parça gelir).
    // Bu durumda adla aranır ama yalnızca BU kimliği taşıyan sonuçlar alınır.
    if tracks.len() < 20 && !name.trim().is_empty() {
        for q in [name.clone(), format!("{name} şarkılar")] {
            if let Ok(found) = search(&q).await {
                tracks.extend(
                    found
                        .into_iter()
                        .filter(|t| t.artist_ids.iter().any(|a| a == artist_id)),
                );
            }
        }
    }
    let mut seen = HashSet::new();
    tracks.retain(|t| seen.insert(t.id.clone()));

    // Benzer sanatçılar: kanal kimliğine bağlanan iki satırlı öğe karuseli
    let similar = sections
        .iter()
        .filter_map(|s| s.pointer("/musicCarouselShelfRenderer/contents").and_then(Value::as_array))
        .flatten()
        .filter_map(|it| it.get("musicTwoRowItemRenderer"))
        .filter_map(|r| {
            let id = r.pointer("/navigationEndpoint/browseEndpoint/browseId").and_then(Value::as_str)?;
            let page_type = r
                .pointer("/navigationEndpoint/browseEndpoint/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType")
                .and_then(Value::as_str)
                .unwrap_or("");
            if !is_valid_artist_id(id) || id == artist_id || page_type != "MUSIC_PAGE_TYPE_ARTIST" {
                return None;
            }
            let name = r.pointer("/title/runs/0/text").and_then(Value::as_str)?.to_string();
            Some(ArtistRef { id: id.to_string(), name })
        })
        .collect();

    let mut albums: Vec<AlbumRef> = sections
        .iter()
        .filter_map(|s| s.pointer("/musicCarouselShelfRenderer/contents").and_then(Value::as_array))
        .flatten()
        .filter_map(|it| it.get("musicTwoRowItemRenderer"))
        .filter_map(parse_album_card)
        .collect();
    // Albümler önce, sonra EP'ler ve single'lar; her grupta YouTube'un (yeniden eskiye) sırası korunur
    albums.sort_by_key(|a| match a.kind.as_str() {
        "Albüm" => 0,
        "EP" => 1,
        _ => 2,
    });
    let mut seen_albums = HashSet::new();
    albums.retain(|a| seen_albums.insert(a.id.clone()));

    Ok(ArtistPage { id: artist_id.to_string(), name, thumbnail, tracks, albums, similar })
}

/// Albüm kimliği (`MPREb_…`) güvenli mi?
pub fn is_valid_album_id(id: &str) -> bool {
    id.starts_with("MPRE")
        && (8..=40).contains(&id.len())
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// "Single • 2026", "EP • 2025", "2024" (albüm) gibi alt başlıktan tür ve yıl çıkarır.
fn album_kind_and_year(subtitle: &str) -> (String, String) {
    let lower = subtitle.to_lowercase();
    let kind = if lower.contains("single") || lower.contains("tekli") {
        "Single"
    } else if contains_marker(&lower, "ep") {
        "EP"
    } else {
        "Albüm"
    };
    let year = subtitle
        .split(|c: char| !c.is_ascii_digit())
        .filter(|p| p.len() == 4)
        .last()
        .unwrap_or("")
        .to_string();
    (kind.to_string(), year)
}

fn parse_album_card(r: &Value) -> Option<AlbumRef> {
    let be = r.pointer("/navigationEndpoint/browseEndpoint")?;
    let id = be.get("browseId").and_then(Value::as_str)?;
    let page_type = be
        .pointer("/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType")
        .and_then(Value::as_str)
        .unwrap_or("");
    if page_type != "MUSIC_PAGE_TYPE_ALBUM" || !is_valid_album_id(id) {
        return None;
    }
    let title = r
        .pointer("/title/runs")
        .and_then(Value::as_array)?
        .iter()
        .filter_map(|x| x.get("text").and_then(Value::as_str))
        .collect::<String>();
    let subtitle = r
        .pointer("/subtitle/runs")
        .and_then(Value::as_array)
        .map(|runs| runs.iter().filter_map(|x| x.get("text").and_then(Value::as_str)).collect::<String>())
        .unwrap_or_default();
    let (kind, year) = album_kind_and_year(&subtitle);
    let thumbnail = r
        .pointer("/thumbnailRenderer/musicThumbnailRenderer/thumbnail/thumbnails")
        .and_then(Value::as_array)
        .and_then(|a| a.last())
        .and_then(|t| t.get("url"))
        .and_then(Value::as_str)
        .map(upscale_thumbnail)
        .unwrap_or_default();
    Some(AlbumRef { id: id.to_string(), title, kind, year, thumbnail })
}

/// Albüm sayfası: başlık, tür, yıl, sanatçı ve parça listesi.
/// Albüm parçaları ayrı kapak taşımadığı için albüm kapağı kullanılır.
pub async fn fetch_album_page(album_id: &str) -> Result<AlbumPage, String> {
    if !is_valid_album_id(album_id) {
        return Err("Geçersiz albüm kimliği".into());
    }
    let data = browse(album_id).await?;

    let header = data
        .pointer("/contents/twoColumnBrowseResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents/0")
        .and_then(|h| h.as_object())
        .and_then(|o| o.values().next())
        .or_else(|| data.get("header").and_then(|h| h.as_object()).and_then(|o| o.values().next()))
        .cloned()
        .unwrap_or(Value::Null);
    let runs_text = |p: &str| {
        header
            .pointer(p)
            .and_then(Value::as_array)
            .map(|runs| runs.iter().filter_map(|x| x.get("text").and_then(Value::as_str)).collect::<String>())
            .unwrap_or_default()
    };
    let title = runs_text("/title/runs");
    let (kind, year) = album_kind_and_year(&runs_text("/subtitle/runs"));
    let artist_runs = header
        .pointer("/straplineTextOne/runs")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let artist = artist_runs
        .iter()
        .filter_map(|x| x.get("text").and_then(Value::as_str))
        .collect::<String>()
        .trim()
        .to_string();
    let artist_ids = artist_ids_from_runs(&artist_runs);
    let thumbnail = header
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .and_then(Value::as_array)
        .and_then(|a| a.last())
        .and_then(|t| t.get("url"))
        .and_then(Value::as_str)
        .map(upscale_thumbnail)
        .unwrap_or_default();

    let items = data
        .pointer("/contents/twoColumnBrowseResultsRenderer/secondaryContents/sectionListRenderer/contents/0")
        .and_then(|s| s.as_object())
        .and_then(|o| o.values().next())
        .and_then(|shelf| shelf.get("contents"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let tracks = items
        .iter()
        .filter_map(|it| it.get("musicResponsiveListItemRenderer"))
        .filter_map(|r| {
            let has_own_thumb = r.pointer("/thumbnail/musicThumbnailRenderer").is_some();
            let mut t = parse_playlist_item(r)?;
            if !has_own_thumb && !thumbnail.is_empty() {
                t.thumbnail = thumbnail.clone();
            }
            if t.album.is_empty() {
                t.album = title.clone();
            }
            if t.artist.is_empty() {
                t.artist = artist.clone();
                t.artist_ids = artist_ids.clone();
            }
            Some(t)
        })
        .collect();

    Ok(AlbumPage { id: album_id.to_string(), title, kind, year, artist, artist_ids, thumbnail, tracks })
}

fn parse_radio_results(data: &Value) -> Vec<Track> {
    let contents = data
        .pointer("/contents/singleColumnMusicWatchNextResultsRenderer/tabbedRenderer/watchNextTabbedResultsRenderer/tabs/0/tabRenderer/content/musicQueueRenderer/content/playlistPanelRenderer/contents")
        .and_then(Value::as_array);

    let mut tracks = Vec::new();
    for item in contents.into_iter().flatten() {
        let Some(r) = item.get("playlistPanelVideoRenderer") else {
            continue;
        };
        let Some(id) = r.get("videoId").and_then(Value::as_str).map(String::from) else {
            continue;
        };
        let title = r
            .pointer("/title/runs")
            .and_then(Value::as_array)
            .map(|runs| {
                runs.iter()
                    .filter_map(|x| x.get("text").and_then(Value::as_str))
                    .collect::<Vec<_>>()
                    .concat()
            })
            .unwrap_or_default();
        if title.is_empty() {
            continue;
        }

        let byline = r
            .pointer("/longBylineText/runs")
            .or_else(|| r.pointer("/shortBylineText/runs"))
            .and_then(Value::as_array)
            .map(|runs| {
                runs.iter()
                    .filter_map(|x| x.get("text").and_then(Value::as_str))
                    .collect::<Vec<_>>()
                    .concat()
            })
            .unwrap_or_default();

        let artist_ids = r
            .pointer("/longBylineText/runs")
            .or_else(|| r.pointer("/shortBylineText/runs"))
            .and_then(Value::as_array)
            .map(|runs| artist_ids_from_runs(runs))
            .unwrap_or_default();

        let parts: Vec<String> = byline.split(" • ").map(|s| s.trim().to_string()).collect();
        let artist = parts.first().cloned().unwrap_or_default();
        let album = if parts.len() >= 2 {
            parts[1].clone()
        } else {
            String::new()
        };

        let duration = r
            .pointer("/lengthText/runs/0/text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .to_string();
        let duration_sec = parse_duration(&duration).unwrap_or(180);

        let thumbnail = r
            .pointer("/thumbnail/thumbnails")
            .and_then(Value::as_array)
            .and_then(|a| a.last())
            .and_then(|t| t.get("url"))
            .and_then(Value::as_str)
            .map(upscale_thumbnail)
            .filter(|u| !u.is_empty())
            .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"));

        tracks.push(Track {
            id,
            title,
            artist,
            album,
            duration,
            duration_sec,
            thumbnail,
            artist_ids,
        });
    }
    tracks
}

/// Metin parçalarından (runs) sanatçı sayfasına bağlanan kanal kimliklerini çıkarır.
fn artist_ids_from_runs(runs: &[Value]) -> Vec<String> {
    let mut ids = Vec::new();
    for run in runs {
        let Some(be) = run.pointer("/navigationEndpoint/browseEndpoint") else {
            continue;
        };
        let Some(id) = be.get("browseId").and_then(Value::as_str) else {
            continue;
        };
        let page_type = be
            .pointer("/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType")
            .and_then(Value::as_str)
            .unwrap_or("");
        let is_artist = page_type == "MUSIC_PAGE_TYPE_ARTIST"
            || page_type == "MUSIC_PAGE_TYPE_USER_CHANNEL"
            || (page_type.is_empty() && id.starts_with("UC"));
        if is_artist && !ids.iter().any(|x| x == id) {
            ids.push(id.to_string());
        }
    }
    ids
}

fn normalize_title_key(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

fn primary_artist_key(artist: &str) -> String {
    artist
        .split([',', '&', '•', '/'])
        .next()
        .unwrap_or(artist)
        .trim()
        .to_lowercase()
}

/// Sanatçı adlarını Türkçe büyük/küçük harf ve aksan farklarından bağımsız karşılaştırmak için
/// katlar: "ILKE", "İlke", "ilke" → "ilke"; "Karcılıoğlu" → "karcilioglu".
fn fold_name(s: &str) -> String {
    s.chars()
        .flat_map(char::to_lowercase)
        .filter_map(|c| match c {
            '\u{0307}' => None, // "İ".to_lowercase() ile gelen birleşik nokta
            'ı' => Some('i'),
            'ş' => Some('s'),
            'ğ' => Some('g'),
            'ü' => Some('u'),
            'ö' => Some('o'),
            'ç' => Some('c'),
            'â' => Some('a'),
            'î' => Some('i'),
            'û' => Some('u'),
            c => Some(c),
        })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// `text` içinde `marker` bir kelime başlangıcında geçiyor mu? Kısa işaretçiler (≤4 harf)
/// için kelime sonu da zorunludur. Böylece "rhythm" → "thm", "muzik" → "uzi", "trap" → "rap"
/// gibi yanlış alt-dize eşleşmeleri tür tespitini bozmaz.
fn contains_marker(text: &str, marker: &str) -> bool {
    let need_end = marker.chars().count() <= 4;
    let mut from = 0;
    while let Some(rel) = text[from..].find(marker) {
        let start = from + rel;
        let end = start + marker.len();
        let start_ok = text[..start]
            .chars()
            .next_back()
            .is_none_or(|c| !c.is_alphanumeric());
        let end_ok = !need_end
            || text[end..].chars().next().is_none_or(|c| !c.is_alphanumeric());
        if start_ok && end_ok {
            return true;
        }
        from = start + text[start..].chars().next().map_or(1, char::len_utf8);
    }
    false
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum GenreFamily {
    /// Çocuk şarkıları ve müzik eğitimi/egzersiz kayıtları: tohum bunlardan değilse radyoya hiç girmez.
    KidsEdu,
    FolkThm,
    RapHipHop,
    RockAlt,
    Pop,
    Other,
}

fn detect_genre_family(title: &str, artist: &str, album: &str) -> GenreFamily {
    let text = format!("{title} {artist} {album}").to_lowercase();

    const KIDS_EDU_MARKERS: &[&str] = &[
        "çocuk şarkı", "cocuk sarki", "çocuk şarkıları", "cocuk sarkilari", "çocuklar için",
        "cocuklar icin", "bebek şarkı", "bebek sarki", "okul öncesi", "okul oncesi",
        "minotv", "mino tv", "cocomelon", "pepee", "kukuli", "sevimli dostlar", "bebebom",
        "kids", "nursery", "baby shark",
        "egzersiz", "solfej", "müzikal formasyon", "muzikal formasyon", "ritim çalışması",
        "ritim calismasi", "dikte",
    ];
    if KIDS_EDU_MARKERS.iter().any(|m| contains_marker(&text, m)) {
        return GenreFamily::KidsEdu;
    }

    const FOLK_MARKERS: &[&str] = &[
        "türkü", "turku", "türküsü", "turkusu", "bağlama", "baglama", "bozlak",
        "uzun hava", "deyiş", "deyis", "ağıt", "agit", "halay", "horon", "zeybek",
        "oyun havası", "oyun havasi", "yöresi", "yoresi", "halk müziği", "halk muzigi",
        "thm", "trt müzik", "trt arşiv", "neşet ertaş", "neset ertas", "aşık veysel",
        "asik veysel", "musa eroğlu", "musa eroglu", "arif sağ", "arif sag",
        "güler duman", "guler duman", "kıvırcık ali", "kivircik ali", "sabahat akkiraz",
        "belkıs akkale", "belkis akkale", "izzet altınmeşe", "izzet altinmese",
        "erdal erzincan", "cengiz özkan", "cengiz ozkan", "ender balkır", "ender balkir",
        "tolga sağ", "tolga sag", "mahzuni şerif", "mahzuni serif", "hasret gültekin",
        "selda bağcan", "selda bagcan", "sevcan orhan", "kubat", "yavuz bingöl",
        "yavuz bingol", "bedia akartürk", "bülent serttaş", "ibrahim tatlıses",
        "grup abdal", "abdal", "cem adrian &", "ahmet kaya",
    ];
    // Not: Ahmet Kaya / Selda Bağcan / Cem Adrian gibi sanatçılar pop/rock listelerinde sıkça
    // karışıp ardından THM zincirini tetiklediği için yalnızca net THM/Türkü işaretçilerini kullanıyoruz.
    let _ = FOLK_MARKERS;

    const STRICT_FOLK_MARKERS: &[&str] = &[
        "türkü", "turku", "türküsü", "turkusu", "bağlama", "baglama", "bozlak",
        "uzun hava", "deyiş", "deyis", "ağıt", "agit", "halay", "horon", "zeybek",
        "oyun havası", "oyun havasi", "yöresi", "yoresi", "halk müziği", "halk muzigi",
        "thm", "trt müzik", "trt arşiv", "neşet ertaş", "neset ertas", "aşık veysel",
        "asik veysel", "musa eroğlu", "musa eroglu", "arif sağ", "arif sag",
        "güler duman", "guler duman", "kıvırcık ali", "kivircik ali", "sabahat akkiraz",
        "belkıs akkale", "belkis akkale", "izzet altınmeşe", "izzet altinmese",
        "erdal erzincan", "cengiz özkan", "cengiz ozkan", "ender balkır", "ender balkir",
        "tolga sağ", "tolga sag", "mahzuni şerif", "mahzuni serif", "hasret gültekin",
        "sevcan orhan", "bedia akartürk", "bedia akarturk", "orhan hakalmaz",
        "sümer ezgü", "sumer ezgu", "celal güzelses", "hüseyin kağıt", "ankara oyun",
        "ilahi", "mehter", "potpori",
    ];
    if STRICT_FOLK_MARKERS.iter().any(|m| contains_marker(&text, m)) {
        return GenreFamily::FolkThm;
    }

    const RAP_MARKERS: &[&str] = &[
        "uzi", "lvbel", "motive", "ezhel", "ati242", "çakal", "cakal", "reckol",
        "batuflex", "era7capone", "blok3", "semicenk &", "ceza", "sagopa", "şehinşah",
        "sehinsah", "hidra", "allame", "gazapizm", "ben fero", "khontkar", "stabil",
        "rap", "drill", "trap", "hip hop", "hip-hop", "freestyle",
    ];
    if RAP_MARKERS.iter().any(|m| contains_marker(&text, m)) {
        return GenreFamily::RapHipHop;
    }

    const ROCK_MARKERS: &[&str] = &[
        "duman", "mor ve ötesi", "teoman", "adamlar", "yüzyüzeyken", "madrigal",
        "dktt", "pilli bebek", "athena", "manga", "şebnem ferah", "sebnem ferah",
        "hayko", "pentagram", "rock", "metal", "punk", "grunge", "alternatif",
    ];
    if ROCK_MARKERS.iter().any(|m| contains_marker(&text, m)) {
        return GenreFamily::RockAlt;
    }

    if !text.trim().is_empty() {
        return GenreFamily::Pop;
    }
    GenreFamily::Other
}

fn is_compatible_genre(seed_family: GenreFamily, candidate: &Track) -> bool {
    let cand_family = detect_genre_family(&candidate.title, &candidate.artist, &candidate.album);
    if cand_family == GenreFamily::KidsEdu {
        return seed_family == GenreFamily::KidsEdu;
    }
    match seed_family {
        GenreFamily::KidsEdu => true,
        GenreFamily::FolkThm => cand_family == GenreFamily::FolkThm,
        GenreFamily::RapHipHop => cand_family != GenreFamily::FolkThm,
        GenreFamily::RockAlt => cand_family != GenreFamily::FolkThm,
        GenreFamily::Pop | GenreFamily::Other => cand_family != GenreFamily::FolkThm,
    }
}

// ============================================================================
// ÇAPALI RADYO
//
// Eski akış her yeni partiyi o an çalan şarkıdan tohumluyordu. Çalan şarkı da bir önceki
// öneriden geldiği için radyo zincirleme kayıyordu (A → B'nin benzerleri → C'nin benzerleri …)
// ve birkaç parti sonra bambaşka bir tarza varıyordu.
//
// Yeni akışta radyonun bir ÇAPASI (kullanıcının radyoyu başlattığı şarkı) vardır:
//   * Adaylar ağırlıklı olarak çapanın RDAMVM radyosundan gelir.
//   * Taze parça için çapa radyosunun ilk sıralarındaki şarkılardan dönüşümlü "yakın komşu"
//     radyoları kullanılır; komşu hep çapanın yanından seçildiği için akış yıldız biçiminde
//     kalır, zincirleme uzaklaşmaz.
//   * O an çalan şarkının radyosu yalnızca düşük ağırlıklı bir tazelik kaynağıdır; buradan
//     gelen ve çapanın stil çevresinde olmayan parçalar sert biçimde cezalandırılır.
//   * Birden fazla radyoda birlikte görünen parçalar (ortak komşular) öne çıkar.
// ============================================================================

const BATCH_SIZE: usize = 25;
/// RDAMVM listesinin sonlarına doğru YouTube genel popülerliğe kayar; daha ötesi alınmaz.
const RADIO_DEPTH: usize = 35;

struct CandidateList {
    tracks: Vec<Track>,
    weight: f32,
    /// Bu listeden gelip sanatçısı çapanın stil çevresinde OLMAYAN adayın puan çarpanı.
    off_style_factor: f32,
}

fn split_artists(artist: &str) -> impl Iterator<Item = String> + '_ {
    artist
        .split([',', '&', '•', '/'])
        .map(fold_name)
        .filter(|a| !a.is_empty())
}

/// Radyonun stil çevresi: çapa radyosunun ilk sıralarındaki sanatçılar, çapanın sanatçısı ve
/// YouTube Music'in o sanatçı için verdiği "benzer sanatçılar". Mümkünse kanal kimliğiyle
/// (kesin), kimliği olmayan parçalar için katlanmış adla (yedek) eşleşir.
#[derive(Default)]
struct StyleCircle {
    ids: HashSet<String>,
    names: HashSet<String>,
}

fn style_artists(anchor_radio: &[Track], anchor_artist: &str) -> StyleCircle {
    let mut style = StyleCircle::default();
    for t in anchor_radio.iter().take(30) {
        style.ids.extend(t.artist_ids.iter().cloned());
        style.names.extend(split_artists(&t.artist));
    }
    style.names.extend(split_artists(anchor_artist));
    style
}

fn artist_in_style(track: &Track, style: &StyleCircle) -> bool {
    if !track.artist_ids.is_empty() && !style.ids.is_empty() {
        return track.artist_ids.iter().any(|id| style.ids.contains(id));
    }
    split_artists(&track.artist).any(|a| style.names.contains(&a))
}

/// Aday listelerini tek bir sıralamaya indirger.
/// Puan = Σ(liste ağırlığı × konum yakınlığı) + ortak komşu bonusu + stil çevresi bonusu.
/// RDAMVM sırası akustik yakınlık olduğu için listenin başı sonundan daha değerlidir.
fn rank_candidates(lists: Vec<CandidateList>, style: &StyleCircle) -> Vec<Track> {
    // id → (parça, ham puan, kaç listede görüldü, en iyi stil-dışı çarpanı, ilk görülme sırası)
    let mut by_id: HashMap<String, (Track, f32, usize, f32, usize)> = HashMap::new();
    let mut seq = 0usize;
    for list in lists {
        let len = list.tracks.len().min(RADIO_DEPTH).max(1) as f32;
        for (pos, t) in list.tracks.into_iter().take(RADIO_DEPTH).enumerate() {
            if t.id.is_empty() {
                continue;
            }
            let closeness = 1.0 - (pos as f32 / len) * 0.8; // 1.0 → 0.2
            let contrib = list.weight * closeness;
            match by_id.get_mut(&t.id) {
                Some(e) => {
                    e.1 += contrib;
                    e.2 += 1;
                    e.3 = e.3.max(list.off_style_factor);
                }
                None => {
                    by_id.insert(t.id.clone(), (t, contrib, 1, list.off_style_factor, seq));
                    seq += 1;
                }
            }
        }
    }

    let mut scored: Vec<(usize, f32, Track)> = by_id
        .into_values()
        .map(|(t, raw, hits, off, first)| {
            let mut score = raw + 0.5 * (hits.saturating_sub(1)) as f32;
            if artist_in_style(&t, style) {
                score += 0.35;
            } else {
                score *= off;
            }
            (first, score, t)
        })
        .collect();
    scored.sort_by(|a, b| {
        b.1.partial_cmp(&a.1)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then(a.0.cmp(&b.0))
    });
    scored.into_iter().map(|(_, _, t)| t).collect()
}

/// Sıralanmış adayları tekrar, süre ve tür uyumuna göre süzer; sonra sanatçı çeşitliliği uygular
/// (bir sanatçı en fazla 3 kez, mümkünse art arda değil).
fn diversify(
    seed_ids: &[&str],
    seed_titles: &[&str],
    family: GenreFamily,
    exclude_ids: &[String],
    ranked: Vec<Track>,
) -> Vec<Track> {
    let mut seen_ids: HashSet<String> = HashSet::new();
    let mut seen_titles: HashSet<String> = HashSet::new();
    for id in seed_ids.iter().filter(|s| !s.is_empty()) {
        seen_ids.insert(id.to_string());
    }
    for title in seed_titles {
        let n = normalize_title_key(title);
        if !n.is_empty() {
            seen_titles.insert(n);
        }
    }
    for ex in exclude_ids.iter().filter(|s| !s.is_empty()) {
        seen_ids.insert(ex.clone());
        let n = normalize_title_key(ex);
        if !n.is_empty() {
            seen_titles.insert(n);
        }
    }

    let pool = ranked.into_iter().filter(|t| {
        let t_norm = normalize_title_key(&t.title);
        !t.id.is_empty()
            && seen_ids.insert(t.id.clone())
            && seen_titles.insert(t_norm)
            && !(t.duration_sec > 0 && (t.duration_sec < 45 || t.duration_sec > 540))
            && is_compatible_genre(family, t)
    });

    // `artist_counts` hem sonuca alınanları hem ertelenenleri sayar (toplam en fazla 3).
    let mut artist_counts: HashMap<String, usize> = HashMap::new();
    let mut accepted_counts: HashMap<String, usize> = HashMap::new();
    let mut result: Vec<Track> = Vec::with_capacity(BATCH_SIZE);
    let mut deferred: Vec<Track> = Vec::new();

    for t in pool {
        let a_key = primary_artist_key(&t.artist);
        let total = *artist_counts.get(&a_key).unwrap_or(&0);
        let accepted = *accepted_counts.get(&a_key).unwrap_or(&0);
        let same_as_last = result
            .last()
            .is_some_and(|last| primary_artist_key(&last.artist) == a_key);

        if accepted < 2 && !same_as_last {
            *artist_counts.entry(a_key.clone()).or_insert(0) += 1;
            *accepted_counts.entry(a_key).or_insert(0) += 1;
            result.push(t);
            if result.len() >= BATCH_SIZE {
                break;
            }
        } else if total < 3 {
            *artist_counts.entry(a_key).or_insert(0) += 1;
            deferred.push(t);
        }
    }

    while result.len() < BATCH_SIZE && !deferred.is_empty() {
        let last_key = result.last().map(|l| primary_artist_key(&l.artist));
        let idx = deferred
            .iter()
            .position(|t| Some(primary_artist_key(&t.artist)) != last_key)
            .unwrap_or(0);
        result.push(deferred.remove(idx));
    }
    result
}

/// Parça kimliğini gerçek YouTube video ID'sine çözümler (`sp:` veya eksik ID için arama yapar).
async fn resolve_video_id(id: &str, title: &str, artist: &str) -> Result<String, String> {
    if id.len() == 11 && !id.starts_with("sp:") {
        return Ok(id.to_string());
    }
    let q = if !artist.is_empty() && !title.is_empty() {
        format!("{artist} - {title}")
    } else if let Some(stripped) = id.strip_prefix("sp:") {
        stripped.to_string()
    } else {
        format!("{title} {artist}")
    };
    search(q.trim())
        .await?
        .into_iter()
        .next()
        .map(|t| t.id)
        .ok_or_else(|| "Öneri için kaynak şarkı çözümlenemedi.".to_string())
}

fn primary_artist_name(artist: &str) -> &str {
    artist.split([',', '&', '•']).next().unwrap_or(artist).trim()
}

/// Radyonun çapası (başlatıldığı şarkı). Verilmezse çalan şarkı çapa sayılır.
pub struct Anchor<'a> {
    pub id: &'a str,
    pub title: &'a str,
    pub artist: &'a str,
}

/// Çalan şarkıyı ve radyonun çapasını kullanarak aynı tarzda kesintisiz şarkılar önerir.
pub async fn recommend_similar(
    seed_id: &str,
    seed_title: &str,
    seed_artist: &str,
    anchor: Option<Anchor<'_>>,
    exclude_ids: &[String],
) -> Result<RecommendationResult, String> {
    let anchor = anchor
        .filter(|a| !a.id.is_empty() || !a.title.is_empty())
        .unwrap_or(Anchor { id: seed_id, title: seed_title, artist: seed_artist });

    // 1. Çapa ve çalan şarkının video ID'leri
    let anchor_vid = resolve_video_id(anchor.id, anchor.title, anchor.artist).await?;
    let current_vid = if seed_id == anchor.id {
        anchor_vid.clone()
    } else {
        resolve_video_id(seed_id, seed_title, seed_artist)
            .await
            .unwrap_or_else(|_| anchor_vid.clone())
    };

    // 2. Çapa radyosu (+ farklıysa çalan şarkının radyosu) paralel
    let current_differs = current_vid != anchor_vid;
    let (anchor_radio, current_radio) = tokio::join!(fetch_radio_candidates(&anchor_vid), async {
        if current_differs {
            fetch_radio_candidates(&current_vid).await
        } else {
            Ok(Vec::new())
        }
    });
    let anchor_radio = anchor_radio.unwrap_or_default();
    let current_radio = current_radio.unwrap_or_default();

    // 3. Yakın komşu: çapa radyosunun ilk 10 parçası arasından, akış ilerledikçe dönüşümlü seçilir.
    //    Komşu hep çapanın yanından geldiği için radyo yıldız biçiminde kalır ve uzaklaşmaz.
    let neighbours: Vec<&Track> = anchor_radio
        .iter()
        .skip(1)
        .take(10)
        .filter(|t| t.id != anchor_vid && t.id != current_vid)
        .collect();
    // İki komşu çekilir: çapa radyosu tükendikçe taze ama hâlâ çapaya yakın aday sağlarlar.
    let played = exclude_ids.len() / 2; // frontend her parça için id + başlık gönderir
    let hop_vids: Vec<String> = if neighbours.is_empty() {
        Vec::new()
    } else {
        let start = (played / 12) * 2;
        let mut v: Vec<String> = (0..2)
            .map(|k| neighbours[(start + k) % neighbours.len()].id.clone())
            .collect();
        v.dedup();
        v
    };

    // 4. Çapanın sanatçısını KİMLİKLE doğrula. RDAMVM'nin ilk satırı genelde çapanın kendisidir ve
    //    sanatçı kimliklerini taşır; değilse ad birebir eşleşmesiyle kimlik çözülür. Sanatçı sayfası
    //    yalnızca o kimliği taşıyan şarkıları ve YouTube'un "benzer sanatçılar" listesini verir.
    let anchor_artist = primary_artist_name(anchor.artist);
    let anchor_artist_id = match anchor_radio
        .iter()
        .find(|t| t.id == anchor_vid)
        .and_then(|t| t.artist_ids.first().cloned())
    {
        Some(id) => Some(id),
        None if !anchor_artist.is_empty() => resolve_artist_id(anchor_artist).await.ok(),
        None => None,
    };
    let hop_a = hop_vids.first().cloned();
    let hop_b = hop_vids.get(1).cloned();
    let (hop_radio, hop_radio_b, artist_page) = tokio::join!(
        async {
            match &hop_a {
                Some(v) => fetch_radio_candidates(v).await.unwrap_or_default(),
                None => Vec::new(),
            }
        },
        async {
            match &hop_b {
                Some(v) => fetch_radio_candidates(v).await.unwrap_or_default(),
                None => Vec::new(),
            }
        },
        async {
            match &anchor_artist_id {
                Some(id) => fetch_artist_page(id).await.ok(),
                None => None,
            }
        }
    );

    // 5. Puanla, süz, çeşitlendir. Tür uyumu çalan şarkıya değil ÇAPAYA göre kontrol edilir.
    let mut style = style_artists(&anchor_radio, anchor.artist);
    if let Some(id) = &anchor_artist_id {
        style.ids.insert(id.clone());
    }
    let artist_pool = match artist_page {
        Some(page) => {
            style.ids.extend(page.similar.iter().map(|a| a.id.clone()));
            style.names.extend(page.similar.iter().map(|a| fold_name(&a.name)));
            // Sanatçının popüler şarkıları; akış ilerledikçe listenin farklı bölümünden alınır
            let n = page.tracks.len();
            let offset = if n > 0 { (played / 12 * 8) % n } else { 0 };
            page.tracks.into_iter().cycle().skip(offset).take(n.min(20)).collect()
        }
        None => Vec::new(),
    };
    let family = detect_genre_family(anchor.title, anchor.artist, "");
    let ranked = rank_candidates(
        vec![
            CandidateList { tracks: anchor_radio, weight: 1.0, off_style_factor: 1.0 },
            CandidateList { tracks: hop_radio, weight: 0.7, off_style_factor: 0.6 },
            CandidateList { tracks: hop_radio_b, weight: 0.7, off_style_factor: 0.6 },
            CandidateList { tracks: current_radio, weight: 0.4, off_style_factor: 0.3 },
            CandidateList { tracks: artist_pool, weight: 0.5, off_style_factor: 1.0 },
        ],
        &style,
    );
    let tracks = diversify(
        &[anchor_vid.as_str(), current_vid.as_str()],
        &[anchor.title, seed_title],
        family,
        exclude_ids,
        ranked,
    );

    if tracks.is_empty() {
        return Err("Bu parça için benzer şarkı bulunamadı.".into());
    }
    let detected_genre = if !anchor_artist.is_empty() {
        format!("{anchor_artist} Radyosu")
    } else {
        "Benzer Frekans Radyosu".to_string()
    };

    Ok(RecommendationResult {
        seed_title: anchor.title.to_string(),
        seed_artist: anchor.artist.to_string(),
        detected_genre,
        algorithm_summary: format!("“{}” baz alınarak aynı atmosferdeki parçalar", anchor.title),
        tracks,
    })
}

fn parse_results(data: &Value) -> Vec<Track> {
    let sections = data
        .pointer("/contents/tabbedSearchResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
        .and_then(Value::as_array);

    let mut tracks = Vec::new();
    for section in sections.into_iter().flatten() {
        let Some(items) = section.pointer("/musicShelfRenderer/contents").and_then(Value::as_array) else {
            continue;
        };
        for item in items {
            if let Some(t) = item.get("musicResponsiveListItemRenderer").and_then(parse_item) {
                tracks.push(t);
            }
        }
    }
    tracks
}

fn column_runs(item: &Value, idx: usize) -> Vec<&str> {
    item.pointer(&format!("/flexColumns/{idx}/musicResponsiveListItemFlexColumnRenderer/text/runs"))
        .and_then(Value::as_array)
        .map(|runs| runs.iter().filter_map(|r| r.get("text").and_then(Value::as_str)).collect())
        .unwrap_or_default()
}

fn parse_duration(s: &str) -> Option<u32> {
    let mut total = 0u32;
    let mut parts = 0;
    for p in s.trim().split(':') {
        total = total * 60 + p.parse::<u32>().ok()?;
        parts += 1;
    }
    (parts >= 2).then_some(total)
}

fn parse_item(item: &Value) -> Option<Track> {
    let id = item.pointer("/playlistItemData/videoId").and_then(Value::as_str)?.to_string();
    let title = column_runs(item, 0).concat();
    if title.is_empty() {
        return None;
    }

    let meta = column_runs(item, 1).concat();
    let mut groups: Vec<String> = meta.split(" • ").map(|s| s.trim().to_string()).collect();

    let (duration, duration_sec) = match groups.last().and_then(|g| parse_duration(g)) {
        Some(sec) => (groups.pop().unwrap_or_default(), sec),
        None => (String::new(), 0),
    };
    let artist = groups.first().cloned().unwrap_or_default();
    let album = if groups.len() >= 2 { groups[1].clone() } else { String::new() };

    let thumbnail = item_thumbnail(item, &id);
    let artist_ids = all_flex_artist_ids(item);

    Some(Track { id, title, artist, album, duration, duration_sec, thumbnail, artist_ids })
}

fn item_thumbnail(item: &Value, id: &str) -> String {
    item.pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .and_then(Value::as_array)
        .and_then(|a| a.last())
        .and_then(|t| t.get("url"))
        .and_then(Value::as_str)
        .map(upscale_thumbnail)
        .filter(|u| !u.is_empty())
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"))
}

fn flex_runs(item: &Value, idx: usize) -> Vec<Value> {
    item.pointer(&format!("/flexColumns/{idx}/musicResponsiveListItemFlexColumnRenderer/text/runs"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}

fn all_flex_artist_ids(item: &Value) -> Vec<String> {
    let n = item
        .get("flexColumns")
        .and_then(Value::as_array)
        .map_or(0, Vec::len);
    let mut ids: Vec<String> = Vec::new();
    for i in 0..n {
        for id in artist_ids_from_runs(&flex_runs(item, i)) {
            if !ids.contains(&id) {
                ids.push(id);
            }
        }
    }
    ids
}

/// Sanatçı şarkı listesi (musicPlaylistShelfRenderer) satırı:
/// 0: başlık, 1: sanatçılar, 2: dinlenme sayısı, 3: albüm; süre fixedColumns'ta.
fn parse_playlist_item(item: &Value) -> Option<Track> {
    let id = item
        .pointer("/playlistItemData/videoId")
        .and_then(Value::as_str)?
        .to_string();
    let title = column_runs(item, 0).concat();
    if title.is_empty() {
        return None;
    }
    let artist_runs = flex_runs(item, 1);
    let artist = artist_runs
        .iter()
        .filter_map(|r| r.get("text").and_then(Value::as_str))
        .collect::<String>()
        .trim()
        .to_string();
    let album = (2..5)
        .flat_map(|i| flex_runs(item, i))
        .find(|r| {
            r.pointer("/navigationEndpoint/browseEndpoint/browseId")
                .and_then(Value::as_str)
                .is_some_and(|b| b.starts_with("MPRE"))
        })
        .and_then(|r| r.get("text").and_then(Value::as_str).map(String::from))
        .unwrap_or_default();
    let duration = item
        .pointer("/fixedColumns/0/musicResponsiveListItemFixedColumnRenderer/text/runs/0/text")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    let duration_sec = parse_duration(&duration).unwrap_or(0);
    let thumbnail = item_thumbnail(item, &id);
    let artist_ids = artist_ids_from_runs(&artist_runs);
    Some(Track { id, title, artist, album, duration, duration_sec, thumbnail, artist_ids })
}

fn upscale_thumbnail(url: &str) -> String {
    match url.rfind("=w") {
        Some(pos) if url.contains("googleusercontent") || url.contains("ggpht") => {
            format!("{}=w544-h544-l90-rj", &url[..pos])
        }
        _ => url.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn genre_markers_respect_word_boundaries() {
        assert_eq!(detect_genre_family("Rhythm Of The Night", "Corona", ""), GenreFamily::Pop);
        assert_eq!(detect_genre_family("Muzik", "Biri", ""), GenreFamily::Pop);
        assert_eq!(detect_genre_family("Neşet Ertaş Türküleri", "", ""), GenreFamily::FolkThm);
        assert_eq!(detect_genre_family("Rap Sözler", "X", ""), GenreFamily::RapHipHop);
        assert_eq!(detect_genre_family("Song", "Uzi", ""), GenreFamily::RapHipHop);
    }

    #[test]
    fn artist_pool_rejects_lookalike_names() {
        let seed = fold_name("ILKE");
        assert_eq!(fold_name("ilke"), seed);
        assert_eq!(fold_name("İlke"), seed);
        assert_eq!(fold_name(primary_artist_name("ILKE & APO")), seed);
        assert_ne!(fold_name("İlke Karcılıoğlu"), seed);
    }

    #[test]
    fn kids_and_exercise_tracks_do_not_leak_into_pop_radio() {
        let kid = Track {
            id: "x".into(),
            title: "Ali Babanın Bir Çiftliği Var".into(),
            artist: "MinoTV".into(),
            album: String::new(),
            duration: String::new(),
            duration_sec: 130,
            thumbnail: String::new(),
            artist_ids: Vec::new(),
        };
        let mut drill = kid.clone();
        drill.title = "Egzersiz 24".into();
        drill.artist = "İlke Karcılıoğlu".into();
        drill.album = "Müzikal Formasyon ilk 50 Egzersiz".into();
        let seed = detect_genre_family("New Love", "ILKE", "");
        assert!(!is_compatible_genre(seed, &kid));
        assert!(!is_compatible_genre(seed, &drill));
        assert!(is_compatible_genre(GenreFamily::KidsEdu, &kid));
    }

    fn t(id: &str, artist: &str) -> Track {
        Track {
            id: id.into(),
            title: format!("title {id}"),
            artist: artist.into(),
            album: String::new(),
            duration: String::new(),
            duration_sec: 200,
            thumbnail: String::new(),
            artist_ids: Vec::new(),
        }
    }

    #[test]
    fn diversify_caps_artist_at_three() {
        let pool: Vec<Track> = (0..10).map(|i| t(&format!("a{i}"), "Same")).collect();
        let out = diversify(&[], &[], GenreFamily::Pop, &[], pool);
        assert_eq!(out.len(), 3);
    }

    #[test]
    fn anchor_radio_outranks_drifting_current_radio() {
        // Çapa radyosu: rap. Çalan şarkının radyosu başka tarza kaymış.
        let anchor_radio = vec![t("a1", "Ezhel"), t("a2", "Motive"), t("a3", "Uzi")];
        let current_radio = vec![t("x1", "Arabesk Sanatçı"), t("a3", "Uzi"), t("x2", "Pop Grubu")];
        let style = style_artists(&anchor_radio, "Ezhel");
        let ranked = rank_candidates(
            vec![
                CandidateList { tracks: anchor_radio, weight: 1.0, off_style_factor: 1.0 },
                CandidateList { tracks: current_radio, weight: 0.45, off_style_factor: 0.35 },
            ],
            &style,
        );
        let ids: Vec<&str> = ranked.iter().map(|t| t.id.as_str()).collect();
        // Ortak komşu (a3) en üste çıkar; kaymış adaylar (x1, x2) en sona düşer.
        assert_eq!(ids[0], "a3");
        assert_eq!(&ids[3..], &["x1", "x2"]);
    }
}

#[cfg(test)]
mod live_radio_sim {
    use super::*;

    /// Ağ gerektirir: `cargo test --lib live_radio_sim -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn artist_page_is_verified_by_id() {
        for name in ["motive", "ILKE", "Ezhel"] {
            let id = resolve_artist_id(name).await.unwrap();
            let page = fetch_artist_page(&id).await.unwrap();
            println!(
                "\n{name} → {} ({id}) | {} şarkı | benzer: {}",
                page.name,
                page.tracks.len(),
                page.similar.iter().map(|a| a.name.as_str()).collect::<Vec<_>>().join(", ")
            );
            for t in page.tracks.iter().take(8) {
                println!("   {} — {}", t.title, t.artist);
            }
            assert!(!page.tracks.is_empty());
            assert!(page.tracks.iter().all(|t| t.artist_ids.contains(&id)));
        }
    }

    /// Ağ gerektirir: `cargo test --lib live_radio_sim -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn simulate_radio_batches() {
        let q = std::env::var("RADIO_SEED").unwrap_or_else(|_| "ILKE New Love".into());
        let seed = search(&q).await.unwrap().into_iter().next().unwrap();
        println!("ÇAPA: {} — {}", seed.title, seed.artist);
        let mut played: Vec<Track> = vec![seed.clone()];
        let mut current = seed.clone();
        for batch in 1..=4 {
            let excl: Vec<String> = played.iter().flat_map(|t| [t.id.clone(), t.title.clone()]).collect();
            let anchor = Anchor { id: &seed.id, title: &seed.title, artist: &seed.artist };
            let res = recommend_similar(&current.id, &current.title, &current.artist, Some(anchor), &excl).await.unwrap();
            let names: Vec<String> = res.tracks.iter().take(25).map(|t| format!("{} ({})", t.title, t.artist)).collect();
            println!("\n--- Parti {batch} (çalan: {}) ---\n{}", current.title, names.join("\n"));
            current = res.tracks.last().unwrap().clone();
            played.extend(res.tracks);
        }
    }
}

#[cfg(test)]
mod live_thumb_check {
    use super::*;

    /// Ağ gerektirir: `cargo test --lib live_thumb_check -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn thumbnails_resolve() {
        let mut all: Vec<(String, Track)> = Vec::new();
        for q in ["Motive", "Ezhel Geceler", "Sezen Aksu", "Duman"] {
            for t in search(q).await.unwrap() {
                all.push(("search".into(), t));
            }
        }
        let seed = search("ILKE New Love").await.unwrap().remove(0);
        for t in fetch_radio_candidates(&seed.id).await.unwrap() {
            all.push(("radio".into(), t));
        }
        for t in fetch_artist_page("UCkQ6jNdLeiwqUdMIY7QiXUg").await.unwrap().tracks.into_iter().take(40) {
            all.push(("artist".into(), t));
        }
        let c = reqwest::Client::new();
        let mut bad = 0;
        for (src, t) in &all {
            let st = c.get(&t.thumbnail).send().await.map(|r| r.status().as_u16()).unwrap_or(0);
            if st != 200 {
                bad += 1;
                println!("BAD {st} [{src}] {} — {}", t.title, t.thumbnail);
            }
        }
        println!("toplam {} / bozuk {bad}", all.len());
    }
}

#[cfg(test)]
mod live_album_check {
    use super::*;

    /// Ağ gerektirir: `cargo test --lib live_album_check -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn artist_albums_and_album_page() {
        let page = fetch_artist_page("UCkQ6jNdLeiwqUdMIY7QiXUg").await.unwrap();
        println!("ARTIST THUMB: {}", page.thumbnail);
        assert!(page.thumbnail.starts_with("https://"));
        assert!(page.albums.iter().all(|a| !a.thumbnail.is_empty()));
        for a in &page.albums {
            println!("{} | {} | {} | {}", a.kind, a.year, a.title, a.id);
        }
        assert!(page.albums.iter().any(|a| a.kind == "Albüm"));
        let first = &page.albums[0];
        let album = fetch_album_page(&first.id).await.unwrap();
        println!("\nALBÜM: {} — {} ({} {}) {} parça", album.title, album.artist, album.kind, album.year, album.tracks.len());
        for t in album.tracks.iter().take(5) {
            println!("   {} — {} [{}] {}", t.title, t.artist, t.duration, &t.thumbnail[..40.min(t.thumbnail.len())]);
        }
        assert!(!album.tracks.is_empty());
        assert!(album.tracks.iter().all(|t| !t.thumbnail.is_empty() && !t.artist.is_empty()));
    }

    #[test]
    fn kind_and_year_parse() {
        assert_eq!(album_kind_and_year("Single • 2026"), ("Single".into(), "2026".into()));
        assert_eq!(album_kind_and_year("EP • 2025"), ("EP".into(), "2025".into()));
        assert_eq!(album_kind_and_year("2024"), ("Albüm".into(), "2024".into()));
        assert_eq!(album_kind_and_year("Albüm • 2026"), ("Albüm".into(), "2026".into()));
    }
}


/// YouTube Music'te sanatçı kanalı olmayan (kendi yüklediği şarkılar gibi) sanatçılar için
/// yedek sayfa: şarkı aramasında sanatçı adı birebir eşleşen parçalar. Benzerliğe güvenmez.
pub async fn artist_page_by_name(name: &str) -> Result<ArtistPage, String> {
    let wanted = fold_name(primary_artist_name(name));
    if wanted.is_empty() {
        return Err("Sanatçı adı boş".into());
    }
    let mut tracks: Vec<Track> = Vec::new();
    for query in [name.to_string(), format!("{name} şarkıları")] {
        for t in search(&query).await.unwrap_or_default() {
            let matches = split_artists(&t.artist).any(|a| fold_name(&a) == wanted);
            if matches && !tracks.iter().any(|x| x.id == t.id) {
                tracks.push(t);
            }
        }
        if tracks.len() >= 5 {
            break;
        }
    }
    if tracks.is_empty() {
        return Err(format!("“{name}” adlı sanatçının şarkısı bulunamadı"));
    }
    Ok(ArtistPage {
        id: String::new(),
        name: primary_artist_name(name).to_string(),
        thumbnail: tracks[0].thumbnail.clone(),
        tracks,
        albums: Vec::new(),
        similar: Vec::new(),
    })
}

#[cfg(test)]
mod name_fallback_tests {
    use super::*;
    /// Ağ gerektirir: `cargo test --lib artist_without_channel -- --ignored --nocapture`
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn artist_without_channel() {
        let page = artist_page_by_name("morsteo").await.unwrap();
        for t in &page.tracks {
            println!("{} — {}", t.title, t.artist);
        }
        assert!(!page.tracks.is_empty());
    }
}
