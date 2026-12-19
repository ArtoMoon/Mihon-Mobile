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

const POLL_MS = 1000;
const META_KEY = "mihon_sync_meta";
const HOST_KEY = "mihon_sync_host";
const ENABLED_KEY = "mihon_sync_enabled";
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

  const metaRef = useRef(null);
  const dirtyRef = useRef(true);
  const outboxRef = useRef([]);
  const peerOnlineRef = useRef(false);
  const hostRef = useRef("");
  const lastDiscoverRef = useRef(0);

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
    if (!sameKeySet(lib.playlists, merged.playlists)) dirtyRef.current = true;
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
        const t = L.currentTrack;
        const prog = L.getProgress?.() || {};
        const state = t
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

  const sendCommand = useCallback((action) => {
    outboxRef.current.push({ action, at: Date.now() });
  }, []);

  const syncPlaylistsNow = useCallback(() => {
    dirtyRef.current = true;
    live.current.notify?.("Çalma listeleri gönderiliyor…");
  }, []);

  const bothPlaying = Boolean(peerOnline && isPlaying && peerState?.playing);

  return {
    enabled,
    setEnabled,
    host,
    setHost,
    discover,
    isDiscovering,
    peerOnline,
    peerName,
    peerState,
    selfInfo,
    bothPlaying,
    sendCommand,
    syncPlaylistsNow,
    lastSyncAt,
  };
}
