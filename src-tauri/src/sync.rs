//! Telefon ↔ PC eşitleme istemcisi.
//!
//! Mihon PC yerel ağda `TCP 47800` üzerinde küçük bir HTTP sunucusu ve `UDP 47801`
//! üzerinde keşif yanıtlayıcısı çalıştırır. Telefon PC'yi yayın (broadcast) paketiyle
//! bulur, sonra her saniye `POST /mihon/sync` ile durumunu ve komutlarını gönderip
//! PC'ninkileri alır. Arayüze dönen veri biçimi PC'deki `sync_exchange` ile aynıdır.

use serde::Serialize;
use serde_json::{json, Value};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
use std::sync::LazyLock;
use std::time::{Duration, Instant};

const HTTP_PORT: u16 = 47800;
const DISCOVERY_PORT: u16 = 47801;
const DISCOVERY_MAGIC: &[u8] = b"MIHON_DISCOVER";

static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .connect_timeout(Duration::from_millis(1500))
        .no_proxy()
        .build()
        .unwrap_or_default()
});

#[derive(Serialize, Clone, PartialEq)]
pub struct FoundPc {
    host: String,
    name: String,
}

fn local_ipv4() -> Option<Ipv4Addr> {
    // UDP "connect" paket göndermez; yalnızca varsayılan rotanın yerel adresini seçer.
    let sock = UdpSocket::bind("0.0.0.0:0").ok()?;
    sock.connect("8.8.8.8:80").ok()?;
    match sock.local_addr().ok()?.ip() {
        IpAddr::V4(v4) if !v4.is_unspecified() => Some(v4),
        _ => None,
    }
}

fn discover_blocking() -> Vec<FoundPc> {
    let mut found: Vec<FoundPc> = Vec::new();
    let Ok(sock) = UdpSocket::bind("0.0.0.0:0") else { return found };
    let _ = sock.set_broadcast(true);
    let _ = sock.set_read_timeout(Some(Duration::from_millis(200)));

    let mut targets = vec![Ipv4Addr::BROADCAST];
    if let Some(ip) = local_ipv4() {
        let o = ip.octets();
        targets.push(Ipv4Addr::new(o[0], o[1], o[2], 255)); // ev ağlarının çoğu /24
    }

    let deadline = Instant::now() + Duration::from_millis(1600);
    let mut next_send = Instant::now();
    let mut buf = [0u8; 512];
    while Instant::now() < deadline {
        if Instant::now() >= next_send {
            for t in &targets {
                let _ = sock.send_to(DISCOVERY_MAGIC, SocketAddr::from((*t, DISCOVERY_PORT)));
            }
            next_send = Instant::now() + Duration::from_millis(500);
        }
        if let Ok((n, src)) = sock.recv_from(&mut buf) {
            let Ok(v) = serde_json::from_slice::<Value>(&buf[..n]) else { continue };
            if v.get("app").and_then(Value::as_str) != Some("mihon") {
                continue;
            }
            let pc = FoundPc {
                host: src.ip().to_string(),
                name: v.get("name").and_then(Value::as_str).unwrap_or("PC").to_string(),
            };
            if !found.iter().any(|f| f.host == pc.host) {
                found.push(pc);
            }
        }
    }
    found
}

/// Yerel ağda açık Mihon PC'leri bulur.
#[tauri::command]
pub async fn sync_discover() -> Vec<FoundPc> {
    tauri::async_runtime::spawn_blocking(discover_blocking)
        .await
        .unwrap_or_default()
}

/// "192.168.1.5" veya "192.168.1.5:47800" → istek adresi. Yalnızca IP kabul edilir.
fn sync_url(host: &str) -> Option<String> {
    let h = host.trim();
    if let Ok(addr) = h.parse::<SocketAddr>() {
        return Some(format!("http://{addr}/mihon/sync"));
    }
    let ip: IpAddr = h.parse().ok()?;
    Some(format!("http://{}/mihon/sync", SocketAddr::new(ip, HTTP_PORT)))
}

/// PC ile bir eşitleme turu: telefonun durumunu/komutlarını/listelerini gönder, PC'ninkileri al.
#[tauri::command]
pub async fn sync_exchange(host: String, payload: Value) -> Value {
    let Some(url) = sync_url(&host) else {
        return json!({ "peer_online": false, "error": "Geçersiz adres" });
    };
    let res = match CLIENT.post(&url).json(&payload).send().await {
        Ok(r) if r.status().is_success() => r,
        Ok(r) => return json!({ "peer_online": false, "error": format!("HTTP {}", r.status()) }),
        Err(e) => return json!({ "peer_online": false, "error": e.to_string() }),
    };
    match res.json::<Value>().await {
        Ok(v) if v.get("app").and_then(Value::as_str) == Some("mihon") => json!({
            "peer_online": true,
            "peer_name": v.get("name").cloned().unwrap_or(Value::Null),
            "peer_state": v.get("state").cloned().unwrap_or(Value::Null),
            "commands": v.get("commands").cloned().unwrap_or_else(|| json!([])),
            "library": v.get("library").cloned().unwrap_or(Value::Null),
        }),
        Ok(_) => json!({ "peer_online": false, "error": "Mihon PC değil" }),
        Err(e) => json!({ "peer_online": false, "error": e.to_string() }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_urls_from_ip_only() {
        assert_eq!(sync_url("192.168.1.100").unwrap(), "http://192.168.1.100:47800/mihon/sync");
        assert_eq!(sync_url(" 10.0.0.2:5000 ").unwrap(), "http://10.0.0.2:5000/mihon/sync");
        assert!(sync_url("evil.com/x").is_none());
        assert!(sync_url("").is_none());
    }
}
