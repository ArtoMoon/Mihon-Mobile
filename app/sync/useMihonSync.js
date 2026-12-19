"use client";

// ============================================================================
// Telefon ↔ PC Eşitleme (Mihon PC ve Mihon Mobil'de birebir aynı dosya)
// ----------------------------------------------------------------------------
// Her saniye arka uçtaki `sync_exchange` komutu çağrılır:
//   - PC'de komut yerel eşitleme merkezine yazar/okur (telefon ona HTTP ile bağlanır),
//   - Telefonda komut PC'nin yerel ağdaki sunucusuna HTTP isteği atar.
// İki tarafta da gönderilen ve alınan veri aynıdır:
//   gönder: { name, state, commands, library? }
//   al:     { peer_online, peer_name, peer_state, commands, library? }
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  cloudBase,
  generateCode,
  normalizeCode,
  deriveRoom,
  seal,
  open,
  roomSocketUrl,
} from "./cloud";

const POLL_MS = 1000;
const META_KEY = "mihon_sync_meta";
const HOST_KEY = "mihon_sync_host";
const ENABLED_KEY = "mihon_sync_enabled";
const CLOUD_CODE_KEY = "mihon_cloud_code";
const TOMBSTONE_TTL_MS = 120 * 24 * 60 * 60 * 1000; // silinen listeler 120 gün hatırlanır

function invoke(cmd, args) {
  if (typeof window !== "undefined" && window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke(cmd, args);
  }
  return Promise.reject(new Error("Tauri yok"));
}

/** Bir listenin eşitlemede "değişti mi" kararı için içerik anahtarı. */
export function playlistKey(pl) {
  return JSON.stringify([
    pl?.name || "",
    pl?.cover || "",
    (pl?.tracks || []).map((t) => t?.id || ""),
  ]);
}

function emptyMeta() {
  return { updated: {}, deleted: {}, keys: {} };
}

function loadMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || "null");
    if (m && typeof m === "object") {
      return {
        updated: m.updated || {},
        deleted: m.deleted || {},
        keys: m.keys || {},
      };
    }
  } catch {
    /* ignore */
  }
  return emptyMeta();
}

function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

/**
 * İki cihazın çalma listelerini birleştirir.
 * - Aynı kimlikli liste iki tarafta da varsa en son değiştirilen kazanır.
 * - Bir tarafta silinen liste, silindikten sonra diğer tarafta değiştirilmediyse silinir.
 * - Yalnız bir tarafta olan liste eklenir.
 * Sonuç iki taraf için de aynıdır (sıra hariç), böylece cihazlar tek turda eşitlenir.
 */
export function mergePlaylists(localList, localMeta, remoteList, remoteMeta) {
  const now = Date.now();
  const lMeta = localMeta || emptyMeta();
  const rMeta = remoteMeta || emptyMeta();
  const tsOf = (meta, pl) =>
    Number(meta.updated?.[pl.id] ?? pl.updatedAt ?? pl.createdAt ?? 0) || 0;

  const deleted = {};
  for (const src of [lMeta.deleted || {}, rMeta.deleted || {}]) {
    for (const [id, ts] of Object.entries(src)) {
      if (now - ts > TOMBSTONE_TTL_MS) continue;
      if (!(deleted[id] >= ts)) deleted[id] = ts;
    }
  }

  const byId = new Map();
  const updated = {};
  const order = [];
  for (const pl of localList || []) {
    if (!pl?.id || byId.has(pl.id)) continue;
    byId.set(pl.id, pl);
    updated[pl.id] = tsOf(lMeta, pl);
    order.push(pl.id);
  }
  for (const pl of remoteList || []) {
    if (!pl?.id) continue;
    const rts = tsOf(rMeta, pl);
    if (!byId.has(pl.id)) {
      byId.set(pl.id, pl);
      updated[pl.id] = rts;
      order.push(pl.id);
      continue;
    }
    const lts = updated[pl.id];
    const mine = byId.get(pl.id);
    // Eşit zamanda farklı içerik: iki tarafın da aynı seçimi yapması için içerik anahtarına göre karar ver.
    if (rts > lts || (rts === lts && playlistKey(pl) > playlistKey(mine))) {
      byId.set(pl.id, pl);
      updated[pl.id] = rts;
    }
  }

  const playlists = [];
  const keys = {};
  const finalUpdated = {};
  for (const id of order) {
    if (deleted[id] != null && deleted[id] >= updated[id]) continue;
    const pl = byId.get(id);
    playlists.push(pl);
    keys[id] = playlistKey(pl);
    finalUpdated[id] = updated[id];
    delete deleted[id];
  }
  return { playlists, meta: { updated: finalUpdated, deleted, keys } };
}

function sameKeySet(a, b) {
  const ka = (a || []).map(playlistKey).sort();
  const kb = (b || []).map(playlistKey).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i]);
}

/** Bu cihazın çalma durumunu karşı tarafa gönderilecek biçime getir. */
function buildState(L) {
  const t = L.currentTrack;
  const prog = L.getProgress?.() || {};
  return t
    ? {
        track: {
          id: t.id,
          title: t.title || "",
          artist: t.artist || "",
          thumbnail: t.thumbnail || "",
        },
        playing: Boolean(L.isPlaying),
        position: Number(prog.position) || 0,
        duration: Number(prog.duration) || Number(t.duration_sec) || 0,
        at: Date.now(),
      }
    : { track: null, playing: false, position: 0, duration: 0, at: Date.now() };
}

/**
 * @param {object} o
 * @param {"pc"|"phone"} o.role
 * @param {string} o.deviceName           Karşı tarafta görünecek ad
 * @param {object|null} o.currentTrack
 * @param {boolean} o.isPlaying
 * @param {() => {position:number, duration:number}} o.getProgress
 * @param {(action:string) => void} o.onCommand  Karşı taraftan gelen komutu uygula
 * @param {Array} o.playlists             customPlaylists
 * @param {(list:Array) => void} o.setPlaylists  Kalıcı kaydeden setter
 * @param {boolean} o.libraryReady        Kütüphane diskten yüklendi mi
 * @param {(msg:string, isError?:boolean) => void} [o.notify]
 */
export function useMihonSync({
  role,
  deviceName,
  currentTrack,
  isPlaying,
  getProgress,
  onCommand,
  playlists,
  setPlaylists,
  libraryReady,
  notify,
}) {
  const [enabled, setEnabledState] = useState(true);
  const [host, setHostState] = useState("");
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerName, setPeerName] = useState("");
  const [peerState, setPeerState] = useState(null);
  const [selfInfo, setSelfInfo] = useState({ name: "", addresses: [] });
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(0);
  // Bulut (farklı ağlar)
  const [cloudCode, setCloudCodeState] = useState("");
  const [cloudStatus, setCloudStatus] = useState("off"); // off | connecting | online
  const [cloudPeerOnline, setCloudPeerOnline] = useState(false);
  const [cloudPeerState, setCloudPeerState] = useState(null);
  // Çalma cihazı: "local" = bu cihaz, "peer" = karşı cihaz (bu cihaz kumanda olur)
  const [target, setTargetState] = useState("local");

  const metaRef = useRef(null);
  const dirtyRef = useRef(true);
  const outboxRef = useRef([]);
  const peerOnlineRef = useRef(false);
  const hostRef = useRef("");
  const lastDiscoverRef = useRef(0);
  const cloudDirtyRef = useRef(true);
  const wsRef = useRef(null);
  const roomKeyRef = useRef(null);
  const lastCloudStateRef = useRef(null);

  // En güncel değerler (zamanlayıcı kapanışı eskimesin)
  const live = useRef({});
  live.current = {
    currentTrack,
    isPlaying,
    getProgress,
    onCommand,
    playlists,
    setPlaylists,
    libraryReady,
    notify,
    deviceName,
  };

  // Ayarları yükle
  useEffect(() => {
    try {
      const en = localStorage.getItem(ENABLED_KEY);
      if (en !== null) setEnabledState(en !== "false");
      const h = localStorage.getItem(HOST_KEY) || "";
      hostRef.current = h;
      setHostState(h);
      const c = normalizeCode(localStorage.getItem(CLOUD_CODE_KEY) || "");
      if (c) setCloudCodeState(c);
    } catch {
      /* ignore */
    }
  }, []);

  const setEnabled = useCallback((v) => {
    setEnabledState(v);
    try {
      localStorage.setItem(ENABLED_KEY, String(v));
    } catch {
      /* ignore */
    }
  }, []);

  const setHost = useCallback((h) => {
    const clean = (h || "").trim();
    hostRef.current = clean;
    setHostState(clean);
    dirtyRef.current = true;
    try {
      if (clean) localStorage.setItem(HOST_KEY, clean);
      else localStorage.removeItem(HOST_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // Yerel liste değişikliklerini izle: değişen listeye zaman damgası, silinene mezar taşı.
  useEffect(() => {
    if (!libraryReady) return;
    if (!metaRef.current) metaRef.current = loadMeta();
    const meta = metaRef.current;
    const firstRun = Object.keys(meta.keys).length === 0 && Object.keys(meta.deleted).length === 0;
    const now = Date.now();
    let changed = false;
    const present = new Set();
    for (const pl of playlists || []) {
      if (!pl?.id) continue;
      present.add(pl.id);
      const key = playlistKey(pl);
      if (meta.keys[pl.id] !== key) {
        meta.keys[pl.id] = key;
        meta.updated[pl.id] = firstRun ? Number(pl.createdAt) || 0 : now;
        delete meta.deleted[pl.id];
        changed = true;
      }
    }
    for (const id of Object.keys(meta.keys)) {
      if (!present.has(id)) {
        delete meta.keys[id];
        delete meta.updated[id];
        meta.deleted[id] = now;
        changed = true;
      }
    }
    if (changed) {
      saveMeta(meta);
      dirtyRef.current = true;
      cloudDirtyRef.current = true;
    }
  }, [playlists, libraryReady]);

  const applyRemoteLibrary = useCallback((lib) => {
    const L = live.current;
    if (!L.libraryReady || !lib || !Array.isArray(lib.playlists)) return;
    if (!metaRef.current) metaRef.current = loadMeta();
    const before = L.playlists || [];
    const merged = mergePlaylists(before, metaRef.current, lib.playlists, lib.meta);
    // Meta'yı önce yaz: liste effect'i bu değişikliği "yerel düzenleme" sanmasın.
    metaRef.current = merged.meta;
    saveMeta(merged.meta);
    if (!sameKeySet(before, merged.playlists) || before.length !== merged.playlists.length) {
      L.setPlaylists(merged.playlists);
      const added = merged.playlists.length - before.length;
      L.notify?.(
        added > 0
          ? `${added} çalma listesi eşitlendi`
          : "Çalma listeleri eşitlendi"
      );
    }
    // Karşı tarafta olmayan bir şey bizde varsa onlara da gönder.
    if (!sameKeySet(lib.playlists, merged.playlists)) {
      dirtyRef.current = true;
      cloudDirtyRef.current = true;
    }
    setLastSyncAt(Date.now());
  }, []);

  const discover = useCallback(async () => {
    if (role !== "phone") return [];
    setIsDiscovering(true);
    lastDiscoverRef.current = Date.now();
    try {
      const found = await invoke("sync_discover");
      if (Array.isArray(found) && found.length > 0) {
        // Kayıtlı adres artık yanıt vermiyorsa (PC'nin IP'si değişmiş olabilir) bulunanla değiştir.
        const stillThere = found.some((f) => f.host === hostRef.current);
        if (!hostRef.current || (!peerOnlineRef.current && !stillThere)) {
          setHost(found[0].host);
        }
      }
      return Array.isArray(found) ? found : [];
    } catch {
      return [];
    } finally {
      setIsDiscovering(false);
    }
  }, [role, setHost]);

  // Ana eşitleme döngüsü
  useEffect(() => {
    if (!enabled) {
      setPeerOnline(false);
      setPeerState(null);
      peerOnlineRef.current = false;
      return;
    }
    let stopped = false;
    let timer = null;

    const tick = async () => {
      if (stopped) return;
      const L = live.current;
      try {
        if (role === "phone" && !hostRef.current) {
          if (Date.now() - lastDiscoverRef.current > 10000) await discover();
          if (!hostRef.current) return;
        }
        const state = buildState(L);

        const commands = outboxRef.current.splice(0);
        let library = null;
        if (dirtyRef.current && L.libraryReady) {
          if (!metaRef.current) metaRef.current = loadMeta();
          library = { playlists: L.playlists || [], meta: metaRef.current };
        }

        const payload = { name: L.deviceName, state, commands, library };
        const res =
          role === "phone"
            ? await invoke("sync_exchange", { host: hostRef.current, payload })
            : await invoke("sync_exchange", { payload });
        if (stopped || !res) return;

        const online = Boolean(res.peer_online);
        if (online && !peerOnlineRef.current) {
          // Yeni bağlantı: listeleri bir kez karşılıklı gönder.
          dirtyRef.current = true;
          if (role === "phone") L.notify?.(`${res.peer_name || "PC"} ile bağlandı`);
        }
        if (library && (online || role === "pc")) dirtyRef.current = false;
        if (!online && role === "phone") {
          // Telefonun gönderdiği komutlar ulaşmadı; yeniden denemek yerine düşür.
          outboxRef.current = [];
          // Uzun süre bağlanamıyorsa PC'yi ağda yeniden ara.
          if (Date.now() - lastDiscoverRef.current > 15000) discover();
        }
        peerOnlineRef.current = online;
        setPeerOnline(online);
        setPeerName(res.peer_name || "");
        setPeerState(online ? res.peer_state || null : null);
        if (res.self_name || res.addresses) {
          setSelfInfo({ name: res.self_name || "", addresses: res.addresses || [] });
        }
        for (const cmd of res.commands || []) {
          if (cmd && typeof cmd.action === "string") L.onCommand?.(cmd.action, cmd);
        }
        if (res.library) applyRemoteLibrary(res.library);
      } catch {
        peerOnlineRef.current = false;
        setPeerOnline(false);
      } finally {
        if (!stopped) timer = setTimeout(tick, POLL_MS);
      }
    };

    tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, role, discover, applyRemoteLibrary]);

  // ---------------------------------------------------------------------
  // Bulut eşitleme: eşleştirme koduyla Cloudflare üzerinden, şifreli
  // ---------------------------------------------------------------------
  const setCloudCode = useCallback((input) => {
    const c = normalizeCode(input);
    if (!c) return false;
    setCloudCodeState(c);
    try {
      localStorage.setItem(CLOUD_CODE_KEY, c);
    } catch {
      /* ignore */
    }
    return true;
  }, []);

  const createCloudCode = useCallback(() => {
    const c = generateCode();
    setCloudCode(c);
    return c;
  }, [setCloudCode]);

  const clearCloudCode = useCallback(() => {
    setCloudCodeState("");
    try {
      localStorage.removeItem(CLOUD_CODE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // Sunucuya bağlan, gelenleri işle, koparsa artan aralıklarla yeniden dene.
  useEffect(() => {
    if (!enabled || !cloudCode) {
      setCloudStatus("off");
      setCloudPeerOnline(false);
      setCloudPeerState(null);
      return;
    }
    const other = role === "pc" ? "phone" : "pc";
    let stopped = false;
    let ws = null;
    let retry = 0;
    let retryTimer = null;
    let pingTimer = null;

    const connect = async () => {
      if (stopped) return;
      setCloudStatus("connecting");
      let room;
      try {
        room = await deriveRoom(cloudCode);
      } catch {
        return;
      }
      if (stopped) return;
      roomKeyRef.current = room.key;
      ws = new WebSocket(roomSocketUrl(cloudBase(), room.roomId, role));
      wsRef.current = ws;

      ws.onopen = () => {
        retry = 0;
        setCloudStatus("online");
        cloudDirtyRef.current = true;
        lastCloudStateRef.current = null;
        pingTimer = setInterval(() => {
          try {
            ws.send("ping");
          } catch {
            /* ignore */
          }
        }, 30000);
      };

      ws.onmessage = async (e) => {
        if (e.data === "pong") return;
        let m;
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        if (m.t === "presence") {
          setCloudPeerOnline(Array.isArray(m.devs) && m.devs.includes(other));
          return;
        }
        if (m.from === role && m.t !== "lib") return;
        let data;
        try {
          data = await open(room.key, m.data);
        } catch {
          return; // başka koddan / bozuk veri
        }
        if (m.t === "state") setCloudPeerState(data);
        else if (m.t === "cmd") {
          if (typeof data?.action === "string") live.current.onCommand?.(data.action, data);
        } else if (m.t === "lib") applyRemoteLibrary(data);
      };

      ws.onclose = (ev) => {
        clearInterval(pingTimer);
        if (wsRef.current === ws) wsRef.current = null;
        setCloudPeerOnline(false);
        if (stopped) return;
        setCloudStatus("connecting");
        retry += 1;
        // 4000: aynı cihaz başka yerden bağlandı; birbirini düşürmesinler diye uzun bekle.
        const wait = ev.code === 4000 ? 60000 : Math.min(30000, 1000 * 2 ** Math.min(retry, 5));
        retryTimer = setTimeout(connect, wait);
      };
      ws.onerror = () => {};
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      try {
        ws?.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
      roomKeyRef.current = null;
    };
  }, [enabled, cloudCode, role, applyRemoteLibrary]);

  // Buluta yalnızca değişiklik olunca gönder (ücretsiz kota için):
  // şarkı değişti, çal/durdur, ileri-geri sarma veya çalma listesi değişikliği.
  useEffect(() => {
    if (!enabled || !cloudCode) return;
    const iv = setInterval(async () => {
      const ws = wsRef.current;
      const key = roomKeyRef.current;
      if (!ws || ws.readyState !== 1 || !key) return;
      const L = live.current;
      const state = buildState(L);
      const sig = state.track ? `${state.track.id}|${state.playing}` : "none";
      const last = lastCloudStateRef.current;
      let jumped = false;
      if (last && last.sig === sig && state.track) {
        const expected = last.position + (state.playing ? (Date.now() - last.at) / 1000 : 0);
        jumped = Math.abs(expected - state.position) > 4;
      }
      try {
        if (!last || last.sig !== sig || jumped) {
          lastCloudStateRef.current = { sig, position: state.position, at: Date.now() };
          ws.send(JSON.stringify({ t: "state", data: await seal(key, state) }));
        }
        if (cloudDirtyRef.current && L.libraryReady) {
          cloudDirtyRef.current = false;
          if (!metaRef.current) metaRef.current = loadMeta();
          const lib = { playlists: L.playlists || [], meta: metaRef.current };
          ws.send(JSON.stringify({ t: "lib", data: await seal(key, lib) }));
        }
      } catch {
        /* bağlantı koptu; yeniden bağlanınca tekrar gönderilir */
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [enabled, cloudCode]);

  const sendCommand = useCallback(async (action, extra = {}) => {
    const cmd = { ...extra, action, at: Date.now() };
    // Aynı ağdaysak doğrudan, değilsek bulut üzerinden.
    if (peerOnlineRef.current) {
      outboxRef.current.push(cmd);
      return;
    }
    const ws = wsRef.current;
    const key = roomKeyRef.current;
    if (ws && ws.readyState === 1 && key) {
      try {
        ws.send(JSON.stringify({ t: "cmd", data: await seal(key, cmd) }));
      } catch {
        /* ignore */
      }
    }
  }, []);

  const syncPlaylistsNow = useCallback(() => {
    dirtyRef.current = true;
    cloudDirtyRef.current = true;
    live.current.notify?.("Çalma listeleri gönderiliyor…");
  }, []);

  const cloudPeerLive = cloudStatus === "online" && cloudPeerOnline;
  const anyOnline = peerOnline || cloudPeerLive;
  const shownState = peerOnline ? peerState : cloudPeerLive ? cloudPeerState : null;
  const shownName = peerOnline ? peerName : cloudPeerLive ? (role === "pc" ? "Telefon" : "PC") : peerName;
  const via = peerOnline ? "lan" : cloudPeerLive ? "cloud" : null;
  const remoteActive = target === "peer" && anyOnline;
  const bothPlaying = Boolean(!remoteActive && anyOnline && isPlaying && shownState?.playing);

  const setTarget = useCallback((t) => setTargetState(t === "peer" ? "peer" : "local"), []);

  // Karşı cihaz seçiliyken bağlantı koparsa (kısa kopmalara 6 sn tolerans) bu cihaza dön.
  useEffect(() => {
    if (target !== "peer" || anyOnline) return;
    const t = setTimeout(() => {
      setTargetState("local");
      live.current.notify?.(
        `${role === "pc" ? "Telefon" : "PC"} bağlantısı koptu; çalma bu cihaza döndü`,
        true
      );
    }, 6000);
    return () => clearTimeout(t);
  }, [target, anyOnline, role]);

  return {
    enabled,
    setEnabled,
    host,
    setHost,
    discover,
    isDiscovering,
    peerOnline: anyOnline,
    peerName: shownName,
    peerState: shownState,
    via,
    selfInfo,
    cloudCode,
    cloudStatus,
    cloudPeerOnline: cloudPeerLive,
    setCloudCode,
    createCloudCode,
    clearCloudCode,
    bothPlaying,
    target,
    setTarget,
    remoteActive,
    sendCommand,
    syncPlaylistsNow,
    lastSyncAt,
  };
}
