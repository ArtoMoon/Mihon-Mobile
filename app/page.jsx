"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Plus,
  Trash2,
  Search,
  Compass,
  Clock,
  ListMusic,
  Volume2,
  Volume1,
  VolumeX,
  Sparkles,
  Flame,
  Disc3,
  Radio,
  Headphones,
  Music2,
  Zap,
  Check,
  X,
  Gauge,
  FolderPlus,
  HardDrive,
  ChevronRight,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Minus,
  Square,
  ListPlus,
  Loader2,
  SlidersHorizontal,
  MicVocal,
  Maximize2,
  Minimize2,
  Home,
  Bookmark,
  MoreHorizontal,
  AudioLines,
  Download,
  Palette,
  Globe,
  ChevronDown,
  Dices,
  PanelLeft,
  PanelTop,
} from "lucide-react";
import { useMihonSync } from "./sync/useMihonSync";
import { DevicesButton, BothPlayingBanner, RemoteBar, DeviceChip } from "./sync/DevicesPanel";

/** Karşı cihaza gönderilecek sıra: çalanın çevresinden makul bir dilim. */
function packQueue(list, index, extra = {}) {
  const start = Math.max(0, index - 20);
  return { ...extra, queue: list.slice(start, index + 80), index: index - start };
}

const SYNC_THEME = {
  accentText: "text-th-accent",
  accentBg: "bg-th-accent",
  panelBg: "bg-th-surface2",
};
import { GENRE_REGIONS, ALL_GENRES } from "./genres";
import {
  THEMES,
  CUSTOM_THEME_ID,
  DEFAULT_THEME_ID,
  applyTheme,
  buildCustomTheme,
  loadSavedTheme,
  resolveTheme,
  saveTheme,
} from "./themes";

import GenresView from "./components/GenresView";
import ThemesView from "./components/ThemesView";

// ============================================================================
// Ana Sayfa Koleksiyon & AI Discovery Kartları
// ============================================================================
const COLLECTIONS = [
  {
    id: "global-hits",
    title: "COSMIC DRIFT",
    subtitle: "Global Hit & Trend 2026",
    query: "top global hits 2026",
    gradient: "from-sky-500 via-indigo-600 to-purple-800",
    badge: "SMART PLAYLIST",
    icon: Flame,
    cover: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&q=80",
  },
  {
    id: "tr-pop",
    title: "NEON PULSE",
    subtitle: "Türkçe Pop & Hit",
    query: "türkçe pop hit şarkılar 2026",
    gradient: "from-cyan-500 via-purple-600 to-indigo-900",
    badge: "POPÜLER MİKS",
    icon: Sparkles,
    cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80",
  },
  {
    id: "synthwave",
    title: "STARGAZER",
    subtitle: "Nightdrive Synthwave",
    query: "synthwave retrowave nightdrive mix",
    gradient: "from-fuchsia-600 via-purple-700 to-slate-900",
    badge: "RETROWAVE",
    icon: Zap,
    cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80",
  },
  {
    id: "lofi-focus",
    title: "ASTRAL FOCUS",
    subtitle: "Lo-Fi Derin Odak",
    query: "lofi hip hop chill beats study",
    gradient: "from-teal-500 via-cyan-700 to-slate-900",
    badge: "CHILL AI",
    icon: Headphones,
    cover: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&q=80",
  },
];

const GENRE_PILLS = [
  {
    id: "tr-pop",
    label: "Türkçe Pop",
    query: "türkçe pop hit şarkılar 2026",
    style:
      "border-sky-400/60 bg-sky-500/15 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.28)] hover:bg-sky-500/25 hover:border-sky-300",
  },
  {
    id: "alt-rock",
    label: "Alternatif Rock",
    query: "türkçe alternatif rock en iyiler",
    style:
      "border-purple-400/60 bg-purple-500/15 text-purple-100 shadow-[0_0_16px_rgba(168,85,247,0.28)] hover:bg-purple-500/25 hover:border-purple-300",
  },
  {
    id: "tr-rap",
    label: "Türkçe Rap",
    query: "türkçe rap hit şarkılar",
    style:
      "border-pink-400/60 bg-pink-500/15 text-pink-100 shadow-[0_0_16px_rgba(244,114,182,0.28)] hover:bg-pink-500/25 hover:border-pink-300",
  },
  {
    id: "synthwave",
    label: "Synthwave",
    query: "synthwave retrowave nightdrive mix",
    style:
      "border-indigo-400/60 bg-indigo-500/15 text-indigo-100 shadow-[0_0_16px_rgba(129,140,248,0.28)] hover:bg-indigo-500/25 hover:border-indigo-300",
  },
  {
    id: "anadolu-rock",
    label: "Anadolu Rock",
    query: "anadolu rock efsaneleri",
    style:
      "border-emerald-400/60 bg-emerald-500/15 text-emerald-100 shadow-[0_0_18px_rgba(52,211,153,0.32)] hover:bg-emerald-500/25 hover:border-emerald-300",
  },
  {
    id: "lofi",
    label: "Lo-Fi Chill",
    query: "lofi hip hop chill beats",
    style:
      "border-cyan-400/50 bg-cyan-500/15 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.25)] hover:bg-cyan-500/25 hover:border-cyan-300",
  },
  {
    id: "acoustic",
    label: "Akustik",
    query: "türkçe akustik şarkılar",
    style:
      "border-violet-400/50 bg-violet-500/15 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.25)] hover:bg-violet-500/25 hover:border-violet-300",
  },
];

const FEATURED_ARTISTS = [
  {
    name: "Adamlar",
    sub: "ALTERNATİF ROCK",
    avatar: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=240&q=80",
  },
  {
    name: "Semicenk",
    sub: "TÜRKÇE POP",
    avatar: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=240&q=80",
  },
  {
    name: "Funda Arar",
    sub: "POP & ARABESK",
    avatar: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=240&q=80",
  },
  {
    name: "The Weeknd",
    sub: "SYNTH POP",
    avatar: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=240&q=80",
  },
  {
    name: "Duman",
    sub: "ROCK EFSANESİ",
    avatar: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=240&q=80",
  },
  {
    name: "Sezen Aksu",
    sub: "TÜRKÇE POP",
    avatar: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=240&q=80",
  },
  {
    name: "UZI",
    sub: "TÜRKÇE RAP",
    avatar: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=240&q=80",
  },
  {
    name: "Motive",
    sub: "MELODİK RAP",
    avatar: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=240&q=80",
  },
];

const QUICK_CHIPS = [
  "UZI",
  "Lvbel C5",
  "The Weeknd",
  "Motive",
  "Sezen Aksu",
  "Tarkan",
  "Ati242",
  "Ezhel",
  "Daft Punk",
];

function splitArtists(artistStr) {
  if (!artistStr) return [];
  return artistStr
    .split(/\s*(?:,|&|\bve\b|\bfeat\.?|\bft\.?|•|\/|;)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

// ============================================================================
// Tauri Köprüsü ve Yardımcılar
// ============================================================================
const searchMemoryCache = new Map();

async function tauriInvoke(cmd, args = {}) {
  if (typeof window !== "undefined" && window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke(cmd, args);
  }
  throw new Error("Tauri arka ucu bulunamadı");
}

function toAssetUrl(filePath) {
  if (typeof window !== "undefined" && window.__TAURI__?.core?.convertFileSrc) {
    return window.__TAURI__.core.convertFileSrc(filePath);
  }
  return filePath;
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// prepare_track argümanları: YouTube'dan inmezse arka uç aynı şarkıyı Audius'ta arayabilsin diye
// şarkı adı/sanatçı/süre de gönderilir.
function prepareArgs(track) {
  return {
    id: track.id,
    title: track.title || null,
    artist: track.artist || null,
    durationSec: Number(track.duration_sec) > 0 ? Math.round(Number(track.duration_sec)) : null,
  };
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(0)} MB`;
}

function parseLrcLyrics(lrcText) {
  if (!lrcText || typeof lrcText !== "string") return [];
  const lines = lrcText.split(/\r?\n/);
  const parsed = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const timestamps = [];
    let match;
    tagRegex.lastIndex = 0;
    while ((match = tagRegex.exec(rawLine)) !== null) {
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const fracStr = match[3] || "0";
      const frac =
        parseInt(fracStr, 10) / Math.pow(10, fracStr.length);
      timestamps.push(mins * 60 + secs + frac);
    }
    const text = rawLine.replace(tagRegex, "").trim();
    if (timestamps.length > 0 && text.length > 0) {
      for (const time of timestamps) {
        parsed.push({ time, text });
      }
    }
  }
  return parsed.sort((a, b) => a.time - b.time);
}

function getTrackCover(track) {
  if (!track) return "";
  if (track.thumbnail && track.thumbnail.trim().length > 0) {
    return track.thumbnail;
  }
  if (track.id && track.id.length === 11 && !track.id.startsWith("sp:")) {
    return `https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`;
  }
  return "";
}

// ============================================================================
// Albüm Kapağı Bileşeni (Skeleton + Yedek Kapak + Fallback İkon Destekli)
// ============================================================================
// Bir parça için denenecek kapak adresleri, en iyiden en güvenliye
function getCoverSources(track) {
  const list = [];
  const push = (u) => {
    if (u && !list.includes(u)) list.push(u);
  };
  push(getTrackCover(track));
  if (track?.id && track.id.length === 11 && !track.id.startsWith("sp:")) {
    push(`https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`);
    push(`https://i.ytimg.com/vi/${track.id}/mqdefault.jpg`);
  }
  return list;
}

const ARTWORK_RETRY_DELAYS = [2500, 8000];

function TrackArtwork({ track, className = "w-11 h-11 rounded-xl", iconSize = 18 }) {
  const sources = getCoverSources(track);
  const sourcesKey = sources.join("|");

  // Durum hangi adres listesine ait olduğunu da taşır; liste değişince (başka şarkı) eski
  // durum otomatik geçersiz sayılır. Önceden sıfırlama bir useEffect'teydi: önbellekteki
  // görselin `load` olayı efektten ÖNCE gelirse efekt onu "yüklenmedi"ye geri çekiyor ve
  // görsel sonsuza dek görünmez kalıyordu (özellikle tam ekranda).
  const [state, setState] = useState({ key: sourcesKey, idx: 0, loadedSrc: "", retries: 0 });
  const current = state.key === sourcesKey ? state : { key: sourcesKey, idx: 0, loadedSrc: "", retries: 0 };
  const activeSrc = sources[current.idx] || "";
  const loaded = !!activeSrc && current.loadedSrc === activeSrc;
  const imgRef = useRef(null);

  const markLoaded = useCallback(
    (src) => setState((s) => ({ ...(s.key === sourcesKey ? s : current), key: sourcesKey, loadedSrc: src })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sourcesKey]
  );

  // Önbellekten gelen görsel, olay dinleyicisi bağlanmadan tamamlanmış olabilir
  useEffect(() => {
    const img = imgRef.current;
    if (img && activeSrc && img.complete && img.naturalWidth > 0 && !loaded) {
      markLoaded(activeSrc);
    }
  }, [activeSrc, loaded, markLoaded]);

  // Tüm adresler başarısız olduysa (ağ kesintisi / anlık sınırlama) birkaç kez yeniden dene
  const exhausted = sources.length > 0 && current.idx >= sources.length;
  useEffect(() => {
    if (!exhausted || current.retries >= ARTWORK_RETRY_DELAYS.length) return;
    const t = setTimeout(() => {
      setState((s) =>
        s.key === sourcesKey ? { ...s, idx: 0, loadedSrc: "", retries: s.retries + 1 } : s
      );
    }, ARTWORK_RETRY_DELAYS[current.retries]);
    return () => clearTimeout(t);
  }, [exhausted, current.retries, sourcesKey]);

  return (
    <div
      className={`relative overflow-hidden bg-zinc-800/80 border border-white/10 shrink-0 flex items-center justify-center ${className}`}
    >
      {!loaded && activeSrc && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-zinc-700/60 via-zinc-800/60 to-zinc-700/60" />
      )}
      {activeSrc ? (
        <img
          key={`${activeSrc}#${current.retries}`}
          ref={imgRef}
          src={activeSrc}
          alt={track?.title || "Kapak"}
          referrerPolicy="no-referrer"
          decoding="async"
          onLoad={() => markLoaded(activeSrc)}
          onError={() =>
            setState((s) => {
              const base = s.key === sourcesKey ? s : current;
              // Yalnızca hâlâ bu adresi gösteriyorsak bir sonrakine geç
              if (sources[base.idx] !== activeSrc) return base;
              return { ...base, key: sourcesKey, idx: base.idx + 1, loadedSrc: "" };
            })
          }
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <Music2 size={iconSize} className="text-orange-400/80" />
      )}
    </div>
  );
}

// Tam ekran gibi yerlerde bulanık arka plan: CSS background-image hata verdiğinde yedeğe
// geçemiyordu; bu bileşen kapakla aynı yedek zincirini kullanır, hiçbiri yüklenmezse gizlenir.
function BlurredCoverBackdrop({ track, className = "" }) {
  const sources = getCoverSources(track);
  const sourcesKey = sources.join("|");
  const [failed, setFailed] = useState({ key: sourcesKey, idx: 0 });
  const idx = failed.key === sourcesKey ? failed.idx : 0;
  const src = sources[idx];
  if (!src) return null;
  return (
    <img
      key={src}
      src={src}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => setFailed({ key: sourcesKey, idx: idx + 1 })}
      className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${className}`}
    />
  );
}

// ============================================================================
// Skeleton Yükleme Satırları
// ============================================================================
function TrackSkeletonList({ count = 8 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-white/[0.02] border border-white/[0.04] animate-pulse"
        >
          <div className="w-6 h-4 rounded bg-white/10" />
          <div className="w-12 h-12 rounded-xl bg-white/10 shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="h-3.5 w-48 max-w-[60%] rounded-full bg-white/15" />
            <div className="h-2.5 w-32 max-w-[40%] rounded-full bg-white/10" />
          </div>
          <div className="hidden md:block h-3 w-28 rounded-full bg-white/10" />
          <div className="h-3 w-12 rounded-full bg-white/10" />
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// Ana Helios Uygulaması
// ============================================================================
export default function HeliosApp() {
  // Gezinme & Görünüm
  const [searchSource, setSearchSource] = useState("youtube"); // "youtube" | "audius"
  const [activeView, setActiveView] = useState("home"); // "home" | "artist" | "recommendations" | "liked" | "recent" | "playlists" | "playlist-detail" | "themes"

  // ---- Renk teması ----
  const [themeId, setThemeId] = useState(DEFAULT_THEME_ID);
  const [customAccent, setCustomAccent] = useState("#a78bfa");
  useEffect(() => {
    const saved = loadSavedTheme();
    if (!saved) return;
    const theme = resolveTheme(saved);
    setThemeId(theme.id);
    if (saved.accent) setCustomAccent(saved.accent);
    applyTheme(theme);
  }, []);
  const selectTheme = useCallback((id, accent) => {
    const theme = id === CUSTOM_THEME_ID ? buildCustomTheme(accent) : resolveTheme({ id });
    setThemeId(theme.id);
    if (id === CUSTOM_THEME_ID) setCustomAccent(accent);
    applyTheme(theme);
    saveTheme(theme, id === CUSTOM_THEME_ID ? accent : null);
  }, []);

  // ---- Düzen: sol menü ("sidebar") veya üst çubuk ("navbar") ----
  // Üst çubuk (navbar) düzeni yalnızca masaüstünde var; telefonda alt sekmeler, tablette kenar çubuğu.
  const layoutMode = "sidebar";
  const [navMenu, setNavMenu] = useState(null);
  const selectLayout = useCallback(() => {}, []);

  // ---- Dünya müzik türleri ----
  const [triedGenres, setTriedGenres] = useState(() => new Set());
  const [genreRegion, setGenreRegion] = useState("all");
  const [genreFilter, setGenreFilter] = useState("");
  const [genreNow, setGenreNow] = useState(null); // { genre, tracks, loading, error }
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("mihon_tried_genres") || "[]");
      if (Array.isArray(saved)) setTriedGenres(new Set(saved));
    } catch {
      /* yok say */
    }
  }, []);
  const [isFullscreenStage, setIsFullscreenStage] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [selectedArtistName, setSelectedArtistName] = useState("");
  const [artistTracks, setArtistTracks] = useState([]);
  const [isLoadingArtist, setIsLoadingArtist] = useState(false);
  const [artistThumbnail, setArtistThumbnail] = useState("");
  const [artistAlbums, setArtistAlbums] = useState([]);
  const [albumPage, setAlbumPage] = useState(null);
  const [isLoadingAlbum, setIsLoadingAlbum] = useState(false);
  const [recommendedTracks, setRecommendedTracks] = useState([]);
  const [recommendationMeta, setRecommendationMeta] = useState(null);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [activeCollection, setActiveCollection] = useState(COLLECTIONS[0]);
  const mainScrollRef = useRef(null);

  // Arama & Parça Listesi
  const [searchQuery, setSearchQuery] = useState("");
  const [sectionTitle, setSectionTitle] = useState("Bugünün Popüler Şarkıları");
  const [sectionSub, setSectionSub] = useState("Anında kayıpsız çalmaya hazır parçalar");
  const [tracks, setTracks] = useState([]);
  const [isLoadingTracks, setIsLoadingTracks] = useState(true);

  // Kalıcı Kütüphane (Beğenilenler, Son Çalınanlar, Özel Listeler)
  const [likedTracks, setLikedTracks] = useState([]);
  const [recentTracks, setRecentTracks] = useState([]);
  const [customPlaylists, setCustomPlaylists] = useState([]);
  const [cacheStats, setCacheStats] = useState({ bytes: 0, files: 0 });

  // Oynatıcı Durumu
  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const volumeRef = useRef(1);
  const mutedRef = useRef(false);
  const loadTokenRef = useRef(0);
  const consecutiveFailRef = useRef(0);
  const autoExtendLockRef = useRef(false);
  const isRadioModeRef = useRef(false);
  // Radyonun çapası: radyonun başlatıldığı şarkı. Her yeni öneri partisi buna bağlı kalır,
  // böylece akış çalan şarkıdan şarkıya zincirleme başka tarzlara kaymaz.
  const radioAnchorRef = useRef(null);
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTrackLoading, setIsTrackLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPreview, setSeekPreview] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState("off"); // "off" | "all" | "one"
  const [playbackRate, setPlaybackRate] = useState(1);
  // Sıradaki şarkının önceden indirilebilmesi için güncel mod değerleri ve karıştırmada
  // önceden seçilmiş bir sonraki indeks (aksi halde rastgele şarkı ancak geçişte seçilip
  // o an indirilmeye başlanıyordu ve beklemek gerekiyordu).
  const shuffleRef = useRef(false);
  const repeatModeRef = useRef("off");
  shuffleRef.current = shuffle;
  repeatModeRef.current = repeatMode;
  const plannedNextRef = useRef(null); // { from, list: [kuyruk indeksleri] }
  // Arka planda önceden indirilecek sonraki şarkı sayısı (0–9, kullanıcı ayarı)
  const [prefetchCount, setPrefetchCount] = useState(() => {
    try {
      const v = Number(JSON.parse(localStorage.getItem("prefetch_count") ?? "2"));
      return Number.isFinite(v) ? Math.max(0, Math.min(9, Math.round(v))) : 2;
    } catch {
      return 2;
    }
  });
  const prefetchCountRef = useRef(prefetchCount);
  prefetchCountRef.current = prefetchCount;
  const changePrefetchCount = useCallback((delta) => {
    setPrefetchCount((prev) => {
      const next = Math.min(9, Math.max(0, prev + delta)); // 0..9
      try {
        localStorage.setItem("prefetch_count", JSON.stringify(next));
      } catch {
        /* yok say */
      }
      return next;
    });
  }, []);

  /** Çalan parçadan sonra sırayla çalınacak kuyruk indekslerini planlar (karıştırma dahil). */
  const planUpcoming = useCallback((list, index, count) => {
    const n = list.length;
    if (n <= 1 || count <= 0) return [];
    if (shuffleRef.current) {
      // Önceki planın kalanını koru ki önceden indirilenler gerçekten sıradaki olsun
      const prev = plannedNextRef.current;
      const carried =
        prev && prev.len === n ? prev.list.filter((i) => i !== index && i < n) : [];
      const out = [];
      for (const i of carried) if (!out.includes(i) && out.length < count) out.push(i);
      const want = Math.min(count, n - 1);
      let guard = 0;
      while (out.length < want && guard++ < 500) {
        const r = Math.floor(Math.random() * n);
        if (r !== index && !out.includes(r)) out.push(r);
      }
      return out;
    }
    const out = [];
    for (let k = 1; k <= count; k++) {
      let i = index + k;
      if (i >= n) {
        if (repeatModeRef.current !== "all") break;
        i %= n;
      }
      if (i === index || out.includes(i)) break;
      out.push(i);
    }
    return out;
  }, []);

  // Modallar & Menü Durumu
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [trackForPlaylistModal, setTrackForPlaylistModal] = useState(null);
  const [isSpotifyModalOpen, setIsSpotifyModalOpen] = useState(false);
  const [spotifyInput, setSpotifyInput] = useState("");
  const [isImportingSpotify, setIsImportingSpotify] = useState(false);
  const [discordEnabled, setDiscordEnabled] = useState(true);
  const [discordConnected, setDiscordConnected] = useState(false);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isInstallingUpdate, setIsInstallingUpdate] = useState(false);
  // Uygulama içi güncelleme penceresi: indirme ilerlemesi ve hata durumu
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(null);
  const [updateError, setUpdateError] = useState("");
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
  const [rightPanelTab, setRightPanelTab] = useState("queue"); // "queue" | "lyrics"
  const [lyricsData, setLyricsData] = useState({
    synced: [],
    plain: "",
    loading: false,
    error: null,
    trackId: null,
  });
  const lyricsCacheRef = useRef(new Map());
  const rightLyricsContainerRef = useRef(null);
  const mainLyricsContainerRef = useRef(null);
  const [toastMessage, setToastMessage] = useState(null);
  const searchInputRef = useRef(null);

  const showToast = useCallback((text, isError = false) => {
    setToastMessage({ text, isError, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const libraryLoadedRef = useRef(false);
  const [libraryReady, setLibraryReady] = useState(false);
  // Çalma cihazı karşı cihazsa çalma işlemleri oraya yönlendirilir (bu cihaz kumanda olur).
  const remoteCtlRef = useRef(null);
  const syncRef = useRef(null);
  const execRemoteRef = useRef(false);
  const redirectToPeer = (action, extra) => {
    const r = remoteCtlRef.current;
    if (!r || execRemoteRef.current) return false;
    r.sendCommand(action, extra);
    return true;
  };
  const lastSavedPosRef = useRef(0);
  const lastDiskSaveRef = useRef(0);
  const searchTokenRef = useRef(0);
  const lastSearchQueryRef = useRef("");
  const resumePendingRef = useRef(null);

  // localStorage + Kalıcı Disk Kütüphanesi (library.json) yükleme & kurtarma + Son Şarkıdan Devam Etme
  useEffect(() => {
    let localLiked = [];
    let localRecent = [];
    let localPlaylists = [];
    let localPlayback = null;
    try {
      localLiked = JSON.parse(localStorage.getItem("liked") || "[]");
      localRecent = JSON.parse(localStorage.getItem("recent") || "[]");
      localPlaylists = JSON.parse(localStorage.getItem("custom_playlists") || "[]");
      localPlayback = JSON.parse(localStorage.getItem("mihon_playback_state") || "null");
      const savedVol = JSON.parse(localStorage.getItem("volume") || "1");
      const savedRate = JSON.parse(localStorage.getItem("playback_rate") || "1");
      if (!Array.isArray(localLiked)) localLiked = [];
      if (!Array.isArray(localRecent)) localRecent = [];
      if (!Array.isArray(localPlaylists)) localPlaylists = [];
      setLikedTracks(localLiked);
      setRecentTracks(localRecent);
      setCustomPlaylists(localPlaylists);
      if (typeof savedVol === "number") setVolume(Math.max(0, Math.min(1, savedVol)));
      if (PLAYBACK_SPEEDS.includes(savedRate)) setPlaybackRate(savedRate);
    } catch {
      /* ignore */
    }

    (async () => {
      try {
        const disk = await tauriInvoke("load_library");
        const diskPlaylists = Array.isArray(disk?.custom_playlists) ? disk.custom_playlists : [];
        const diskLiked = Array.isArray(disk?.liked) ? disk.liked : [];
        const diskRecent = Array.isArray(disk?.recent) ? disk.recent : [];
        const diskPlayback = disk?.playback_state || null;

        let finalPlaylists = localPlaylists.length > 0 ? localPlaylists : diskPlaylists;
        const finalLiked = localLiked.length > 0 ? localLiked : diskLiked;
        const finalRecent = localRecent.length > 0 ? localRecent : diskRecent;
        const savedState =
          localPlayback?.currentTrack?.id ? localPlayback : diskPlayback;

        if (finalLiked.length > 0 && localLiked.length === 0) {
          setLikedTracks(finalLiked);
          localStorage.setItem("liked", JSON.stringify(finalLiked));
        }
        if (finalRecent.length > 0 && localRecent.length === 0) {
          setRecentTracks(finalRecent);
          localStorage.setItem("recent", JSON.stringify(finalRecent));
        }
        if (finalPlaylists.length > 0 && localPlaylists.length === 0) {
          setCustomPlaylists(finalPlaylists);
          localStorage.setItem("custom_playlists", JSON.stringify(finalPlaylists));
        }

        // Son çalan şarkıyı, kuyruğu ve kaldığı saniyeyi geri yükle (otomatik çalmadan duraklatılmış hazır beklet)
        const fallbackTrack = savedState?.currentTrack || finalRecent[0] || null;
        if (fallbackTrack && fallbackTrack.id) {
          const restoredQueue =
            Array.isArray(savedState?.queue) && savedState.queue.length > 0
              ? savedState.queue
              : [fallbackTrack, ...finalRecent.filter((t) => t.id !== fallbackTrack.id)];
          const restoredIdx = Math.max(
            0,
            restoredQueue.findIndex((t) => t.id === fallbackTrack.id)
          );
          const restoredTime = Number(savedState?.currentTime) || 0;
          const restoredDur =
            Number(savedState?.duration) || Number(fallbackTrack.duration_sec) || 0;
          isRadioModeRef.current = Boolean(savedState?.isRadioMode);
          radioAnchorRef.current = savedState?.radioAnchor || null;

          setQueue(restoredQueue);
          setQueueIndex(restoredIdx);
          setCurrentTrack(fallbackTrack);
          setCurrentTime(restoredTime);
          setDuration(restoredDur);
          lastSavedPosRef.current = restoredTime;
          resumePendingRef.current = {
            trackId: fallbackTrack.id,
            time: restoredTime,
          };

          // Arka planda ses dosyasını hazırla ve <audio> etiketine bağla ki Play'e basınca kaldığı saniyeden anında devam etsin
          tauriInvoke("prepare_track", prepareArgs(fallbackTrack))
            .then((localPath) => {
              const audio = audioRef.current;
              if (
                audio &&
                !audio.src &&
                resumePendingRef.current?.trackId === fallbackTrack.id
              ) {
                audio.src = toAssetUrl(localPath);
                audio.currentTime = restoredTime;
              }
            })
            .catch(() => {});
        }
      } catch {
        /* ignore */
      } finally {
        libraryLoadedRef.current = true;
        setLibraryReady(true);
      }
    })();
  }, []);

  // Kütüphane ve son şarkı durumu değiştiğinde diske (`library.json`) ve localStorage'a kalıcı olarak kaydet
  // toDisk=false: yalnızca localStorage (ucuz). Diske (`library.json`, tüm kütüphane) yazmak
  // pahalı olduğu için çalarken en fazla 30 sn'de bir, duraklatınca ve şarkı değişince yazılır.
  const persistPlaybackState = useCallback(
    (overrideTime, toDisk = true) => {
      if (!libraryLoadedRef.current || !currentTrack) return;
      const pos =
        typeof overrideTime === "number"
          ? overrideTime
          : audioRef.current?.currentTime || currentTime || 0;
      const playbackState = {
        currentTrack,
        queue: queue.slice(Math.max(0, queueIndex - 5), queueIndex + 35),
        queueIndex,
        currentTime: pos,
        duration: duration || currentTrack.duration_sec || 0,
        isRadioMode: isRadioModeRef.current,
        radioAnchor: radioAnchorRef.current,
        updatedAt: Date.now(),
      };
      try {
        localStorage.setItem("mihon_playback_state", JSON.stringify(playbackState));
      } catch {
        /* ignore */
      }
      if (!toDisk) return;
      lastDiskSaveRef.current = Date.now();
      tauriInvoke("save_library", {
        data: {
          custom_playlists: customPlaylists,
          liked: likedTracks,
          recent: recentTracks,
          playback_state: playbackState,
        },
      }).catch(() => {});
    },
    [currentTrack, queue, queueIndex, currentTime, duration, customPlaylists, likedTracks, recentTracks]
  );

  useEffect(() => {
    if (!libraryLoadedRef.current) return;
    let savedPlayback = null;
    try {
      savedPlayback = JSON.parse(localStorage.getItem("mihon_playback_state") || "null");
    } catch {
      /* ignore */
    }
    if (currentTrack) {
      savedPlayback = {
        currentTrack,
        queue: queue.slice(Math.max(0, queueIndex - 5), queueIndex + 35),
        queueIndex,
        currentTime: audioRef.current?.currentTime || currentTime || 0,
        duration: duration || currentTrack.duration_sec || 0,
        isRadioMode: isRadioModeRef.current,
        radioAnchor: radioAnchorRef.current,
        updatedAt: Date.now(),
      };
      try {
        localStorage.setItem("mihon_playback_state", JSON.stringify(savedPlayback));
      } catch {
        /* ignore */
      }
    }
    tauriInvoke("save_library", {
      data: {
        custom_playlists: customPlaylists,
        liked: likedTracks,
        recent: recentTracks,
        playback_state: savedPlayback,
      },
    }).catch(() => {});
  }, [customPlaylists, likedTracks, recentTracks, currentTrack, queue, queueIndex]);

  // Önbellek bilgisini güncelle
  const refreshCacheInfo = useCallback(async () => {
    try {
      const info = await tauriInvoke("cache_info");
      if (info) setCacheStats(info);
    } catch {
      /* ignore */
    }
  }, []);

  // Arama Fonksiyonu (Skeleton + Önbellek + İlk 2 Şarkıyı Otomatik Prefetch)
  // source: "youtube" (varsayılan) ya da "audius" (bağımsız sanatçılar, tam uzunlukta)
  const performSearch = useCallback(
    async (query, title, sub, source = "youtube") => {
      const clean = query.trim();
      if (!clean) return;
      if (title) setSectionTitle(title);
      if (sub) setSectionSub(sub);
      const searchToken = ++searchTokenRef.current;

      const cacheKey = `${source === "audius" ? "audius:" : ""}${clean.toLowerCase()}`;
      if (searchMemoryCache.has(cacheKey)) {
        const cached = searchMemoryCache.get(cacheKey);
        setTracks(cached);
        setIsLoadingTracks(false);
        return;
      }

      setIsLoadingTracks(true);
      try {
        const results = await tauriInvoke(source === "audius" ? "search_audius" : "search", {
          query: clean,
        });
        const list = Array.isArray(results) ? results : [];
        searchMemoryCache.set(cacheKey, list);
        if (searchToken !== searchTokenRef.current) return; // daha yeni bir arama başladı
        setTracks(list);
      } catch (err) {
        if (searchToken !== searchTokenRef.current) return;
        showToast(`Arama hatası: ${err?.message || err}`, true);
        setTracks([]);
      } finally {
        if (searchToken === searchTokenRef.current) setIsLoadingTracks(false);
      }
    },
    [showToast]
  );

  // Sanatçı Sayfasını Aç (Örn: UZI, Lvbel C5, Motive vb. tıklandığında özel sayfasına gider)
  // Sanatçı sayfası, YouTube Music kanal kimliğiyle (UC…) doğrulanır: aynı/benzer adlı başka
  // sanatçıların şarkıları karışmaz. Kimlik bilinmiyorsa backend addan birebir eşleşmeyle çözer.
  const openArtistPage = useCallback(
    async (artistName, e, track) => {
      if (e) e.stopPropagation();
      const clean = (artistName || "").trim();
      if (!clean) return;

      // Parçanın sanatçı adları ile kimlikleri aynı sırada gelir; sayıları tutarsa eşleştir
      let artistId = "";
      const ids = Array.isArray(track?.artist_ids) ? track.artist_ids : [];
      if (ids.length > 0) {
        const names = splitArtists(track.artist || "");
        const idx = names.findIndex((n) => n.trim() === clean);
        if (names.length === ids.length && idx >= 0) artistId = ids[idx];
        else if (ids.length === 1 && names.length === 1) artistId = ids[0];
      }

      setSelectedArtistName(clean);
      setActiveView("artist");
      mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });

      const cacheKey = `artist_${artistId || clean.toLowerCase()}`;
      if (searchMemoryCache.has(cacheKey)) {
        const cached = searchMemoryCache.get(cacheKey);
        setArtistTracks(cached.tracks || []);
        setArtistAlbums(cached.albums || []);
        setArtistThumbnail(cached.thumbnail || "");
        if (cached.name) setSelectedArtistName(cached.name);
        setIsLoadingArtist(false);
        return;
      }

      setArtistTracks([]);
      setArtistAlbums([]);
      setArtistThumbnail("");
      setIsLoadingArtist(true);
      try {
        const page = await tauriInvoke("artist_page", {
          artistId: artistId || null,
          artistName: clean,
        });
        const finalTracks = Array.isArray(page?.tracks) ? page.tracks : [];
        const albums = Array.isArray(page?.albums) ? page.albums : [];
        const thumbnail = page?.thumbnail || "";
        if (page?.name) setSelectedArtistName(page.name);

        searchMemoryCache.set(cacheKey, {
          name: page?.name || "",
          tracks: finalTracks,
          albums,
          thumbnail,
        });
        setArtistTracks(finalTracks);
        setArtistAlbums(albums);
        setArtistThumbnail(thumbnail);
      } catch (err) {
        showToast(`Sanatçı sayfası yüklenemedi: ${err?.message || err}`, true);
        setArtistTracks([]);
        setArtistAlbums([]);
        setArtistThumbnail("");
      } finally {
        setIsLoadingArtist(false);
      }
    },
    [showToast]
  );

  // Albüm / single sayfası: parçaları albüm kapağıyla birlikte getirir
  const openAlbumPage = useCallback(
    async (album) => {
      if (!album?.id) return;
      setActiveView("album");
      mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      const cacheKey = `album_${album.id}`;
      if (searchMemoryCache.has(cacheKey)) {
        setAlbumPage(searchMemoryCache.get(cacheKey));
        setIsLoadingAlbum(false);
        return;
      }
      // Yüklenirken kartın bilgileriyle başlığı hemen göster
      setAlbumPage({ ...album, artist: selectedArtistName, tracks: [] });
      setIsLoadingAlbum(true);
      try {
        const page = await tauriInvoke("album_page", { albumId: album.id });
        const full = {
          ...album,
          ...page,
          tracks: Array.isArray(page?.tracks) ? page.tracks : [],
        };
        searchMemoryCache.set(cacheKey, full);
        setAlbumPage(full);
      } catch (err) {
        showToast(`Albüm yüklenemedi: ${err?.message || err}`, true);
        setAlbumPage((prev) => (prev ? { ...prev, tracks: [] } : prev));
      } finally {
        setIsLoadingAlbum(false);
      }
    },
    [showToast, selectedArtistName]
  );

  // İlk açılışta Global Hit listesini yükle ve GitHub güncellemesini kontrol et
  useEffect(() => {
    performSearch(
      COLLECTIONS[0].query,
      COLLECTIONS[0].title,
      COLLECTIONS[0].subtitle
    );
    refreshCacheInfo();
    // Açılışta ve 6 saatte bir sessizce güncelleme kontrolü. Yeni sürüm varsa (ve kullanıcı bu
    // sürümü "Sonra" diyerek ertelemediyse) güncelleme penceresi açılır.
    const runUpdateCheck = () =>
      tauriInvoke("check_for_updates")
        .then((info) => {
          if (!info) return;
          setUpdateInfo(info);
          let dismissed = "";
          try {
            dismissed = localStorage.getItem("update_dismissed_version") || "";
          } catch {
            /* yok say */
          }
          if (info.has_update && dismissed !== info.latest_version) {
            setUpdateError("");
            setIsUpdateModalOpen(true);
          }
        })
        .catch(() => {});
    runUpdateCheck();
    const updateTimer = setInterval(runUpdateCheck, 6 * 60 * 60 * 1000);
    const interval = setInterval(refreshCacheInfo, 12000);
    return () => {
      clearInterval(interval);
      clearInterval(updateTimer);
    };
  }, [performSearch, refreshCacheInfo]);

  // Kurulum dosyasını uygulama içinde indirip kurulumu başlatır (uygulama ardından kapanır)
  const startUpdateInstall = useCallback(async () => {
    if (isInstallingUpdate || !updateInfo?.download_url) return;
    setIsInstallingUpdate(true);
    setUpdateError("");
    setUpdateProgress({ downloaded: 0, total: 0 });
    let unlisten = null;
    try {
      if (window.__TAURI__?.event?.listen) {
        unlisten = await window.__TAURI__.event.listen("update-progress", (ev) => {
          if (ev?.payload) setUpdateProgress(ev.payload);
        });
      }
      await tauriInvoke("download_and_install_update", {
        downloadUrl: updateInfo.download_url,
      });
      if (String(updateInfo.download_url).toLowerCase().endsWith(".apk")) {
        // Telefonda APK tarayıcıda iner; kurulumu kullanıcı bildirimden başlatır
        showToast("İndirme başladı. Bitince dosyaya dokunup kur.");
        setIsInstallingUpdate(false);
        setUpdateProgress(null);
        setIsUpdateModalOpen(false);
      } else {
        showToast("Kurulum başlatıldı, Mihon kapanıyor...");
      }
    } catch (err) {
      setUpdateError(String(err?.message || err));
      setUpdateProgress(null);
      setIsInstallingUpdate(false);
    } finally {
      if (typeof unlisten === "function") unlisten();
    }
  }, [isInstallingUpdate, updateInfo, showToast]);

  const dismissUpdate = useCallback(() => {
    if (isInstallingUpdate) return;
    try {
      if (updateInfo?.latest_version) {
        localStorage.setItem("update_dismissed_version", updateInfo.latest_version);
      }
    } catch {
      /* yok say */
    }
    setIsUpdateModalOpen(false);
  }, [isInstallingUpdate, updateInfo]);

  const handleCheckOrInstallUpdate = useCallback(async () => {
    if (isCheckingUpdate || isInstallingUpdate) return;
    if (updateInfo?.has_update && updateInfo?.download_url) {
      setUpdateError("");
      setIsUpdateModalOpen(true);
      return;
    }

    setIsCheckingUpdate(true);
    try {
      const info = await tauriInvoke("check_for_updates");
      setUpdateInfo(info);
      if (info?.has_update) {
        setUpdateError("");
        setIsUpdateModalOpen(true);
      } else {
        showToast(`Mihon güncel (v${info?.current_version || ""})`);
      }
    } catch (err) {
      showToast(`Güncelleme kontrolü başarısız: ${err?.message || err}`, true);
    } finally {
      setIsCheckingUpdate(false);
    }
  }, [isCheckingUpdate, isInstallingUpdate, updateInfo, showToast]);

  // Ses Seviyesi, Ses Dengeleyici (Loudness Normalizer) ve Oynatma Hızı Senkronizasyonu
  const applyAudioSettings = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const rawVol = mutedRef.current ? 0 : Math.max(0, Math.min(1, volumeRef.current));
    // Telefonda asıl ses seviyesini telefonun ses tuşları belirler. Masaüstündeki gibi %38'lik tavan
    // olsaydı en yüksek ayarda bile ses kısık kalırdı; burada %100 = telefonun tam sesi.
    // Kare eğri: düşük seviyelerde ince ayar, kulağa doğal gelen artış.
    const curvedVol = rawVol === 0 ? 0 : Math.min(1, rawVol * rawVol);
    audio.muted = mutedRef.current;
    audio.volume = curvedVol;
  }, []);

  useEffect(() => {
    volumeRef.current = volume;
    mutedRef.current = isMuted;
    applyAudioSettings();
  }, [volume, isMuted, currentTrack, applyAudioSettings]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
    audio.defaultPlaybackRate = playbackRate;
  }, [playbackRate, currentTrack]);

  // recommend_similar için ortak istek: çalan şarkı + radyonun çapası + son çalınanları dışla
  const buildRecommendArgs = (seed, queueList, anchor) => {
    const a = anchor || radioAnchorRef.current || seed;
    return {
      seedId: seed.id || "",
      seedTitle: seed.title || "",
      seedArtist: seed.artist || "",
      seedDurationSec: seed.duration_sec || 180,
      excludeIds: (queueList || [])
        .slice(-200)
        .flatMap((t) => [t.id, t.title])
        .filter(Boolean),
      anchorId: a?.id || "",
      anchorTitle: a?.title || "",
      anchorArtist: a?.artist || "",
    };
  };

  // Arka planda sıranın sonuna yaklaşıldığında sürekli yeni benzer türde şarkılar ekler (Sonsuz Radyo)
  const extendQueueWithSimilar = useCallback(async (seed, currentQueueList) => {
    if (!seed || autoExtendLockRef.current) return null;
    autoExtendLockRef.current = true;
    try {
      const res = await tauriInvoke(
        "recommend_similar",
        buildRecommendArgs(seed, currentQueueList)
      );

      const raw = Array.isArray(res?.tracks) ? res.tracks : [];
      if (raw.length === 0) return null;

      let appendedList = null;
      setQueue((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const existingTitles = new Set(
          prev.map((t) => (t.title || "").toLowerCase().trim())
        );
        const fresh = raw.filter(
          (t) =>
            !existingIds.has(t.id) &&
            !existingTitles.has((t.title || "").toLowerCase().trim())
        );
        if (fresh.length === 0) return prev;
        appendedList = [...prev, ...fresh];
        if (fresh[0]?.id) {
          tauriInvoke("prepare_track", prepareArgs(fresh[0])).catch(() => {});
        }
        return appendedList;
      });

      setRecommendedTracks((prev) => {
        if (!prev.length) return prev;
        const existingIds = new Set(prev.map((t) => t.id));
        const existingTitles = new Set(
          prev.map((t) => (t.title || "").toLowerCase().trim())
        );
        const fresh = raw.filter(
          (t) =>
            !existingIds.has(t.id) &&
            !existingTitles.has((t.title || "").toLowerCase().trim())
        );
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });

      return raw;
    } catch {
      return null;
    } finally {
      autoExtendLockRef.current = false;
    }
  }, []);

  // Şarkıyı Oynat (Sıranın sonuna yaklaşıldığında otomatik olarak benzer şarkılarla sırayı uzatır)
  const playTrackAtIndex = useCallback(
    async (targetQueue, index, startAt = 0) => {
      const track = targetQueue[index];
      if (!track) return;
      if (redirectToPeer("play_queue", packQueue(targetQueue, index))) return;
      if (!audioRef.current) return;

      const token = ++loadTokenRef.current;
      const audio = audioRef.current;

      setQueue(targetQueue);
      setQueueIndex(index);
      setCurrentTrack(track);
      setIsTrackLoading(true);
      setCurrentTime(0);
      setDuration(track.duration_sec || 0);
      audio.pause();

      // Son çalınanlara ekle
      setRecentTracks((prev) => {
        const next = [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 50);
        localStorage.setItem("recent", JSON.stringify(next));
        return next;
      });

      // Yalnızca "Aynı Türde Öneriler" radyo modundaysa sıranın sonuna yaklaşıldığında otomatik uzat
      const remaining = targetQueue.length - 1 - index;
      if (isRadioModeRef.current && remaining <= 4) {
        extendQueueWithSimilar(track, targetQueue);
      }

      try {
        const localPath = await tauriInvoke("prepare_track", prepareArgs(track));
        if (token !== loadTokenRef.current) return;

        audio.src = toAssetUrl(localPath);
        audio.playbackRate = playbackRate;
        applyAudioSettings();
        if (startAt > 0) audio.currentTime = startAt;
        await audio.play();
        consecutiveFailRef.current = 0;
        setIsPlaying(true);
        refreshCacheInfo();

        // Sıradaki N parçayı (ayar) arka planda SIRAYLA indir: şarkı biter bitmez sonraki
        // beklemeden çalar. Sırayla indirmek bağlantıyı ve çalan şarkıyı yormaz.
        const upcoming = planUpcoming(targetQueue, index, prefetchCountRef.current);
        plannedNextRef.current = { from: index, len: targetQueue.length, list: upcoming };
        (async () => {
          for (const i of upcoming) {
            if (token !== loadTokenRef.current) return; // başka şarkıya geçildi
            const next = targetQueue[i];
            if (!next?.id || next.id === track.id) continue;
            await tauriInvoke("prepare_track", prepareArgs(next)).catch(() => {});
          }
        })();
      } catch (err) {
        if (token !== loadTokenRef.current) return;
        consecutiveFailRef.current += 1;
        const msg = String(err?.message || err || "Parça yüklenemedi");
        if (consecutiveFailRef.current <= 2 && index + 1 < targetQueue.length) {
          showToast(`Parça atlandı (${msg.slice(0, 60)})`, true);
          setTimeout(() => playTrackAtIndex(targetQueue, index + 1), 450);
        } else {
          consecutiveFailRef.current = 0;
          setIsPlaying(false);
          showToast(`Oynatma hatası: ${msg.slice(0, 90)}`, true);
        }
      } finally {
        if (token === loadTokenRef.current) {
          setIsTrackLoading(false);
        }
      }
    },
    [playbackRate, refreshCacheInfo, showToast, applyAudioSettings, extendQueueWithSimilar, planUpcoming]
  );

  // Aynı Türde Şarkı Önerme Algoritmasını Çalıştır (Akustik Radyo + Süre/Tempo + MMR Çeşitlilik)
  const openSimilarRecommendations = useCallback(
    async (seedTrack, e) => {
      if (e) e.stopPropagation();
      const seed =
        seedTrack ||
        currentTrack ||
        recentTracks[0] ||
        likedTracks[0] ||
        tracks[0];
      if (!seed) {
        showToast("Öneri oluşturmak için önce bir şarkı seçin.", true);
        return;
      }

      isRadioModeRef.current = true;
      // Yeni radyo: bu şarkı çapa olur
      radioAnchorRef.current = {
        id: seed.id,
        title: seed.title,
        artist: seed.artist,
      };
      setActiveView("recommendations");
      mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      setRecommendationMeta({
        seedTrack: seed,
        seed_title: seed.title,
        seed_artist: seed.artist,
        detected_genre: `${seed.artist || seed.title} Radyosu`,
        algorithm_summary: `“${seed.title}” baz alınarak kesintisiz benzer şarkılar yükleniyor...`,
      });

      setIsLoadingRecs(true);
      try {
        const res = await tauriInvoke(
          "recommend_similar",
          buildRecommendArgs(seed, queue, radioAnchorRef.current)
        );
        const recList = Array.isArray(res?.tracks) ? res.tracks : [];
        const meta = {
          seedTrack: seed,
          seed_title: res?.seed_title || seed.title,
          seed_artist: res?.seed_artist || seed.artist,
          detected_genre: res?.detected_genre || "Benzer Şarkı Radyosu",
          algorithm_summary: `“${seed.title}” ile aynı atmosferde kesintisiz radyo akışı`,
        };
        setRecommendationMeta(meta);
        setRecommendedTracks(recList);

        if (recList.length > 0) {
          // Eğer şu an bu tohum şarkı çalıyorsa, sıranın devamını doğrudan bu benzer şarkılar yap (kesintisiz devam etsin!)
          if (currentTrack && currentTrack.id === seed.id) {
            const newQueue = [currentTrack, ...recList];
            setQueue(newQueue);
            setQueueIndex(0);
            if (recList[0]?.id) {
              tauriInvoke("prepare_track", prepareArgs(recList[0])).catch(() => {});
            }
          } else {
            // Farklı bir şarkı için öneriye basıldıysa hemen ilk öneriden sonsuz radyoyu başlat!
            playTrackAtIndex(recList, 0);
          }
          showToast(
            `“${seed.title}” için ${recList.length} benzer şarkı yüklendi — kesintisiz çalmaya devam edecek!`
          );
        }
      } catch (err) {
        showToast(`Öneri algoritması hatası: ${err?.message || err}`, true);
        setRecommendedTracks([]);
      } finally {
        setIsLoadingRecs(false);
      }
    },
    [currentTrack, recentTracks, likedTracks, tracks, queue, showToast, playTrackAtIndex]
  );

  // Gösterilecek aktif parça listesi
  const activePlaylistObj = useMemo(
    () => customPlaylists.find((p) => p.id === selectedPlaylistId) || null,
    [customPlaylists, selectedPlaylistId]
  );

  const displayedTracks = useMemo(() => {
    if (activeView === "artist") return artistTracks;
    if (activeView === "album") return albumPage?.tracks || [];
    if (activeView === "recommendations") return recommendedTracks;
    if (activeView === "liked") return likedTracks;
    if (activeView === "recent") return recentTracks;
    if (activeView === "playlist-detail") return activePlaylistObj?.tracks || [];
    return tracks;
  }, [
    activeView,
    artistTracks,
    albumPage,
    recommendedTracks,
    likedTracks,
    recentTracks,
    activePlaylistObj,
    tracks,
  ]);

  // Sonraki / Önceki Şarkı (Liste bittiğinde veya İleri tuşuna basıldığında Sonsuz Benzer Tür Radyosu devreye girer)
  const handleNext = useCallback(
    async (userInitiated = true) => {
      if (userInitiated && redirectToPeer("next")) return;
      if (!queue.length) return;
      if (shuffle && queue.length > 1) {
        // Önceden planlanıp arka planda indirilmiş rastgele şarkıyı kullan (beklemeden çalar)
        const plan = plannedNextRef.current;
        const planned = plan?.from === queueIndex && plan.len === queue.length ? plan.list[0] : undefined;
        if (planned != null && planned !== queueIndex && planned < queue.length) {
          playTrackAtIndex(queue, planned);
          return;
        }
        let rand;
        do {
          rand = Math.floor(Math.random() * queue.length);
        } while (rand === queueIndex);
        playTrackAtIndex(queue, rand);
        return;
      }
      if (queueIndex + 1 < queue.length) {
        playTrackAtIndex(queue, queueIndex + 1);
      } else if (repeatMode === "all" && queue.length > 1) {
        playTrackAtIndex(queue, 0);
      } else if ((isRadioModeRef.current || userInitiated) && currentTrack) {
        try {
          if (userInitiated && displayedTracks.length > 1) {
            const dispIdx = displayedTracks.findIndex(
              (t) => t.id === currentTrack.id
            );
            if (dispIdx >= 0 && dispIdx + 1 < displayedTracks.length) {
              playTrackAtIndex(displayedTracks, dispIdx + 1);
              return;
            }
          }
          showToast(`“${currentTrack.title}” türünde sıradaki şarkıya geçiliyor...`);
          // Radyo modunda değilken liste bittiyse, son çalınan şarkı yeni radyonun çapası olur
          if (!isRadioModeRef.current || !radioAnchorRef.current) {
            radioAnchorRef.current = {
              id: currentTrack.id,
              title: currentTrack.title,
              artist: currentTrack.artist,
            };
          }
          const res = await tauriInvoke(
            "recommend_similar",
            buildRecommendArgs(currentTrack, queue)
          );
          if (Array.isArray(res?.tracks) && res.tracks.length > 0) {
            const extendedQueue = [...queue, ...res.tracks];
            setRecommendedTracks((prev) =>
              prev.length > 0 ? [...prev, ...res.tracks] : prev
            );
            playTrackAtIndex(extendedQueue, queueIndex + 1);
            return;
          }
        } catch {
          /* ignore */
        }
        if (userInitiated && queue.length > 0) {
          playTrackAtIndex(queue, 0);
        } else {
          setIsPlaying(false);
        }
      } else if (userInitiated && queue.length > 0) {
        playTrackAtIndex(queue, 0);
      } else {
        setIsPlaying(false);
      }
    },
    [
      queue,
      queueIndex,
      shuffle,
      repeatMode,
      currentTrack,
      displayedTracks,
      playTrackAtIndex,
      showToast,
    ]
  );

  const handlePrev = useCallback(() => {
    if (redirectToPeer("prev")) return;
    const audio = audioRef.current;
    // Şarkının 3. saniyesinden sonra "önceki" her zaman önce şarkıyı baştan başlatır
    // (kuyrukta birden çok şarkı olsa bile); ikinci basış önceki şarkıya geçer.
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queue.length > 1) {
      const prevIdx = (queueIndex - 1 + queue.length) % queue.length;
      playTrackAtIndex(queue, prevIdx);
      return;
    }
    if (currentTrack && displayedTracks.length > 1) {
      const dispIdx = displayedTracks.findIndex((t) => t.id === currentTrack.id);
      if (dispIdx > 0) {
        playTrackAtIndex(displayedTracks, dispIdx - 1);
        return;
      }
    }
    if (recentTracks.length > 1) {
      const prevTrack = recentTracks.find((t) => t.id !== currentTrack?.id);
      if (prevTrack) {
        playTrackAtIndex([prevTrack, ...queue], 0);
        return;
      }
    }
    if (audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
  }, [queue, queueIndex, currentTrack, displayedTracks, recentTracks, playTrackAtIndex]);

  const togglePlayPause = useCallback(async () => {
    if (redirectToPeer(remoteCtlRef.current?.peerState?.playing ? "pause" : "play")) return;
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack) {
      if (tracks.length > 0) playTrackAtIndex(tracks, 0);
      return;
    }
    if (!audio.src) {
      setIsTrackLoading(true);
      try {
        const localPath = await tauriInvoke("prepare_track", prepareArgs(currentTrack));
        audio.src = toAssetUrl(localPath);
        audio.playbackRate = playbackRate;
        applyAudioSettings();
        const resumeSec =
          resumePendingRef.current?.trackId === currentTrack.id
            ? resumePendingRef.current.time
            : currentTime || 0;
        if (resumeSec > 0) {
          audio.currentTime = resumeSec;
        }
        resumePendingRef.current = null;
        await audio.play();
        setIsPlaying(true);
      } catch {
        /* ignore */
      } finally {
        setIsTrackLoading(false);
      }
      return;
    }
    if (audio.paused) {
      if (resumePendingRef.current?.trackId === currentTrack.id) {
        const resumeSec = resumePendingRef.current.time || 0;
        if (resumeSec > 0 && Math.abs(audio.currentTime - resumeSec) > 1) {
          audio.currentTime = resumeSec;
        }
        resumePendingRef.current = null;
      }
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [
    currentTrack,
    tracks,
    playTrackAtIndex,
    playbackRate,
    applyAudioSettings,
    currentTime,
  ]);

  // Discord Rich Presence Senkronizasyonu
  const syncDiscordPresence = useCallback(
    async (track, playing, posSec, durSec) => {
      if (!discordEnabled || !track || !playing) {
        tauriInvoke("clear_discord_presence").catch(() => {});
        setDiscordConnected(false);
        return;
      }
      try {
        await tauriInvoke("update_discord_presence", {
          id: track.id || "",
          title: track.title || "",
          artist: track.artist || "",
          album: track.album || "",
          thumbnail: getTrackCover(track),
          currentSec: Math.max(0, Math.floor(posSec || 0)),
          durationSec: Math.max(
            0,
            Math.floor(durSec || track.duration_sec || 0)
          ),
          isPlaying: true,
        });
        setDiscordConnected(true);
      } catch {
        setDiscordConnected(false);
      }
    },
    [discordEnabled]
  );

  useEffect(() => {
    if (!currentTrack) return;
    const pos = audioRef.current?.currentTime || 0;
    const dur = duration || audioRef.current?.duration || currentTrack.duration_sec || 0;
    syncDiscordPresence(currentTrack, isPlaying, pos, dur);
  }, [currentTrack, isPlaying, duration, discordEnabled, syncDiscordPresence]);

  // İleri / Geri Sarma (Bar'dan anlık veya +-10sn)
  const seekToSeconds = useCallback(
    (targetSec) => {
      if (redirectToPeer("seek", { position: targetSec })) return;
      const audio = audioRef.current;
      if (!audio || !audio.src) return;
      const maxDur = duration || audio.duration || currentTrack?.duration_sec || 0;
      const clamped = Math.max(0, Math.min(targetSec, maxDur || targetSec));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
      if (currentTrack) {
        syncDiscordPresence(currentTrack, !audio.paused, clamped, maxDur);
      }
    },
    [duration, currentTrack, syncDiscordPresence]
  );

  // Oynatma Hızı Değiştirme (0.75x -> 1x -> 1.25x -> 1.5x -> 2x)
  const cyclePlaybackSpeed = useCallback(() => {
    setPlaybackRate((prev) => {
      const idx = PLAYBACK_SPEEDS.indexOf(prev);
      const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
      localStorage.setItem("playback_rate", JSON.stringify(next));
      showToast(`Oynatma hızı: ${next}x`);
      return next;
    });
  }, [showToast]);

  // Beğeni Ekle / Çıkar
  const isTrackLiked = useCallback(
    (id) => likedTracks.some((t) => t.id === id),
    [likedTracks]
  );

  const toggleLikeTrack = useCallback(
    (track, e) => {
      if (e) e.stopPropagation();
      if (!track) return;
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
        localStorage.setItem("liked", JSON.stringify(next));
        showToast(exists ? "Beğenilenlerden çıkarıldı" : "Beğenilenlere eklendi");
        return next;
      });
    },
    [showToast]
  );

  // Özel Çalma Listesi İşlemleri (Oluşturma, Şarkı Atma, Silme)
  const saveCustomPlaylists = useCallback((nextList) => {
    setCustomPlaylists(nextList);
    localStorage.setItem("custom_playlists", JSON.stringify(nextList));
  }, []);

  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;

    const created = {
      id: `pl_${Date.now()}`,
      name,
      tracks: trackForPlaylistModal ? [trackForPlaylistModal] : [],
      createdAt: Date.now(),
    };
    const next = [created, ...customPlaylists];
    saveCustomPlaylists(next);
    setNewPlaylistName("");
    setIsCreateModalOpen(false);

    if (trackForPlaylistModal) {
      showToast(`“${trackForPlaylistModal.title}” → “${name}” listesine eklendi`);
      setTrackForPlaylistModal(null);
    } else {
      showToast(`“${name}” listesi oluşturuldu`);
      setSelectedPlaylistId(created.id);
      setActiveView("playlist-detail");
    }
  };

  const handleAddTrackToPlaylist = (playlistId, track) => {
    const next = customPlaylists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      if (pl.tracks.some((t) => t.id === track.id)) {
        showToast(`Zaten “${pl.name}” listesinde var`);
        return pl;
      }
      showToast(`“${track.title}” → “${pl.name}” listesine eklendi`);
      return { ...pl, tracks: [...pl.tracks, track] };
    });
    saveCustomPlaylists(next);
    setTrackForPlaylistModal(null);
  };

  const handleRemoveTrackFromPlaylist = (playlistId, trackId, e) => {
    if (e) e.stopPropagation();
    const next = customPlaylists.map((pl) =>
      pl.id === playlistId
        ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) }
        : pl
    );
    saveCustomPlaylists(next);
    showToast("Şarkı listeden çıkarıldı");
  };

  const handleDeletePlaylist = (playlistId, e) => {
    if (e) e.stopPropagation();
    const target = customPlaylists.find((p) => p.id === playlistId);
    const next = customPlaylists.filter((p) => p.id !== playlistId);
    saveCustomPlaylists(next);
    if (selectedPlaylistId === playlistId) {
      setActiveView("playlists");
      setSelectedPlaylistId(null);
    }
    showToast(`“${target?.name || "Liste"}” silindi`);
  };

  // Spotify'dan Çalma Listesi veya Kullanıcı Profili İçe Aktar
  const handleSpotifyImport = async (e) => {
    e.preventDefault();
    const val = spotifyInput.trim();
    if (!val || isImportingSpotify) return;

    setIsImportingSpotify(true);
    try {
      const importedList = await tauriInvoke("import_spotify", { input: val });
      if (!Array.isArray(importedList) || importedList.length === 0) {
        showToast("Spotify listesi bulunamadı veya boş.", true);
        return;
      }

      const now = Date.now();
      const newEntries = importedList.map((pl, idx) => ({
        id: `sp_${now}_${idx}`,
        name: pl.name || "Spotify Listem",
        cover: pl.cover || "",
        tracks: Array.isArray(pl.tracks) ? pl.tracks : [],
        createdAt: now + idx,
        source: "spotify",
      }));

      const importedNames = new Set(
        newEntries.map((e) => (e.name || "").toLowerCase())
      );
      const existingFiltered = customPlaylists.filter(
        (p) =>
          !(
            p.source === "spotify" &&
            importedNames.has((p.name || "").toLowerCase())
          )
      );
      const updated = [...newEntries, ...existingFiltered];
      saveCustomPlaylists(updated);
      setIsSpotifyModalOpen(false);
      setSpotifyInput("");

      if (newEntries.length === 1) {
        setSelectedPlaylistId(newEntries[0].id);
        setActiveView("playlist-detail");
        showToast(
          `“${newEntries[0].name}” (${newEntries[0].tracks.length} şarkı) Spotify'dan aktarıldı!`
        );
      } else {
        setActiveView("playlists");
        showToast(
          `${newEntries.length} Spotify çalma listesi başarıyla aktarıldı!`
        );
      }
    } catch (err) {
      showToast(`Spotify aktarım hatası: ${err?.message || err}`, true);
    } finally {
      setIsImportingSpotify(false);
    }
  };

  // Bir türü dene: o türden şarkıları bulup ilkini hemen çalar ve "denendi" olarak işaretler
  const genreTokenRef = useRef(0);
  const playGenre = useCallback(
    async (genre) => {
      if (!genre) return;
      const token = ++genreTokenRef.current;
      setGenreNow({ genre, tracks: [], loading: true, error: "" });
      // "Şimdi deniyorsun" paneli sayfanın başında: aşağıdan tıklanınca da görünsün
      mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      setTriedGenres((prev) => {
        if (prev.has(genre.id)) return prev;
        const next = new Set(prev);
        next.add(genre.id);
        try {
          localStorage.setItem("mihon_tried_genres", JSON.stringify([...next]));
        } catch {
          /* yok say */
        }
        return next;
      });
      try {
        const key = `genre_${genre.query.toLowerCase()}`;
        let list = searchMemoryCache.get(key);
        if (!list) {
          const res = await tauriInvoke("search", { query: genre.query });
          list = Array.isArray(res) ? res : [];
          searchMemoryCache.set(key, list);
        }
        if (token !== genreTokenRef.current) return;
        setGenreNow({ genre, tracks: list, loading: false, error: list.length ? "" : "Bu tür için şarkı bulunamadı" });
        if (list.length > 0) {
          isRadioModeRef.current = false;
          playTrackAtIndex(list, 0);
        }
      } catch (err) {
        if (token !== genreTokenRef.current) return;
        setGenreNow({ genre, tracks: [], loading: false, error: String(err?.message || err) });
      }
    },
    [playTrackAtIndex]
  );

  const playRandomGenre = useCallback(() => {
    // Önce denenmemiş türlerden seç; hepsi denendiyse herhangi birinden
    const pool = ALL_GENRES.filter((g) => !triedGenres.has(g.id));
    const from = pool.length ? pool : ALL_GENRES;
    playGenre(from[Math.floor(Math.random() * from.length)]);
  }, [playGenre, triedGenres]);

  const mediaKeyDebounceRef = useRef(0);

  const triggerMediaAction = useCallback(
    (action) => {
      const now = Date.now();
      if (now - mediaKeyDebounceRef.current < 250) return;
      mediaKeyDebounceRef.current = now;
      if (action === "next") {
        handleNext(true);
      } else if (action === "prev") {
        handlePrev();
      } else if (action === "playpause") {
        togglePlayPause();
      } else if (action === "play") {
        // Açık "çal" komutu: zaten çalıyorsa hiçbir şey yapma (asla duraklatma)
        const a = audioRef.current;
        if (!a || !a.src || a.paused) togglePlayPause();
      } else if (action === "pause") {
        audioRef.current?.pause();
      } else if (action === "stop") {
        audioRef.current?.pause();
      }
    },
    [handleNext, handlePrev, togglePlayPause]
  );

  // PC'den gelen uzaktan komutlar (çal / durdur / sonraki / önceki)
  const handleRemoteCommand = useCallback(
    (action, cmd = {}) => {
      execRemoteRef.current = true;
      try {
        const audio = audioRef.current;
        const playingNow = Boolean(audio && audio.src && !audio.paused);
        if (action === "pause") {
          if (playingNow) audio.pause();
        } else if (action === "play") {
          if (!playingNow) togglePlayPause();
        } else if (action === "toggle") {
          togglePlayPause();
        } else if (action === "next") {
          handleNext(true);
        } else if (action === "prev") {
          handlePrev();
        } else if (action === "seek") {
          const p = Number(cmd.position);
          if (Number.isFinite(p)) seekToSeconds(p);
        } else if (action === "play_queue") {
          // Karşı cihaz bu cihazda bir şarkı/sıra başlatıyor (veya çalanı buraya aktarıyor).
          if (Array.isArray(cmd.queue) && cmd.queue[cmd.index]) {
            syncRef.current?.setTarget("local");
            playTrackAtIndex(cmd.queue, cmd.index, Number(cmd.position) || 0);
          }
        } else if (action === "handoff") {
          // Karşı cihaz çalanı kendine istiyor: sırayı ve konumu gönder, burada durdur.
          if (currentTrack && queue.length) {
            const pos = audio?.currentTime || currentTime || 0;
            syncRef.current?.sendCommand(
              "play_queue",
              packQueue(queue, Math.max(0, queueIndex), { position: pos })
            );
          }
          if (playingNow) audio.pause();
        }
      } finally {
        execRemoteRef.current = false;
      }
    },
    [togglePlayPause, handleNext, handlePrev, seekToSeconds, playTrackAtIndex, currentTrack, queue, queueIndex, currentTime]
  );

  const deviceSync = useMihonSync({
    role: "phone",
    deviceName: "Telefon",
    currentTrack,
    isPlaying,
    getProgress: () => ({
      position: audioRef.current?.currentTime || currentTime || 0,
      duration: duration || audioRef.current?.duration || 0,
    }),
    onCommand: handleRemoteCommand,
    playlists: customPlaylists,
    setPlaylists: saveCustomPlaylists,
    libraryReady,
    notify: showToast,
  });

  syncRef.current = deviceSync;
  remoteCtlRef.current = deviceSync.remoteActive ? deviceSync : null;

  // Karşı cihaz çalma cihazı olunca burada çalanı durdur.
  useEffect(() => {
    if (deviceSync.remoteActive && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
  }, [deviceSync.remoteActive]);

  const transferToPeer = useCallback(
    ({ onlyIfPlaying = false } = {}) => {
      const s = syncRef.current;
      if (!s?.peerOnline) return;
      const audio = audioRef.current;
      const playingNow = Boolean(audio && audio.src && !audio.paused);
      if (currentTrack && queue.length && (playingNow || !onlyIfPlaying)) {
        s.sendCommand(
          "play_queue",
          packQueue(queue, Math.max(0, queueIndex), { position: audio?.currentTime || currentTime || 0 })
        );
      }
      if (playingNow) audio.pause();
      s.setTarget("peer");
    },
    [currentTrack, queue, queueIndex, currentTime]
  );

  const transferHere = useCallback(() => {
    const s = syncRef.current;
    if (!s) return;
    s.setTarget("local");
    if (s.peerOnline && s.peerState?.track) s.sendCommand("handoff");
  }, []);

  const syncTransfer = { toPeer: transferToPeer, here: transferHere, hasLocalTrack: Boolean(currentTrack) };

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__mihonMediaKey = triggerMediaAction;
    }
    return () => {
      if (typeof window !== "undefined" && window.__mihonMediaKey === triggerMediaAction) {
        delete window.__mihonMediaKey;
      }
    };
  }, [triggerMediaAction]);

  // Klavye Kısayolları + Windows Medya Tuşları (Fn+F5 / Fn+F6 / Fn+F7 - MediaSession API)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "MediaTrackNext") {
        e.preventDefault();
        triggerMediaAction("next");
        return;
      }
      if (e.key === "MediaTrackPrevious") {
        e.preventDefault();
        triggerMediaAction("prev");
        return;
      }
      if (e.key === "MediaPlayPause") {
        e.preventDefault();
        triggerMediaAction("playpause");
        return;
      }
      if (e.key === "MediaStop") {
        e.preventDefault();
        triggerMediaAction("stop");
        return;
      }

      const isInput = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === "Escape") {
        setTrackForPlaylistModal(null);
        setIsCreateModalOpen(false);
        return;
      }
      if (isInput) return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seekToSeconds(currentTime + 5);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seekToSeconds(currentTime - 5);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlayPause, seekToSeconds, currentTime, triggerMediaAction]);

  // Windows SMTC / MediaSession Entegrasyonu (Fn+F6 vb. sistem medya tuşlarıyla arka planda da şarkı değiştirme)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;

    if (currentTrack) {
      const coverUrl = getTrackCover(currentTrack);
      try {
        ms.metadata = new MediaMetadata({
          title: currentTrack.title || "Mihon",
          artist: currentTrack.artist || "Mihon",
          album: currentTrack.album || "Mihon",
          artwork: coverUrl
            ? [
                { src: coverUrl, sizes: "512x512", type: "image/jpeg" },
                { src: coverUrl, sizes: "256x256", type: "image/jpeg" },
              ]
            : [],
        });
      } catch {
        /* ignore */
      }
    }

    ms.playbackState = isPlaying ? "playing" : "paused";

    const safeSetHandler = (action, fn) => {
      try {
        ms.setActionHandler(action, fn);
      } catch {
        /* ignore */
      }
    };

    safeSetHandler("play", () => {
      triggerMediaAction("play");
    });
    safeSetHandler("pause", () => {
      triggerMediaAction("pause");
    });
    safeSetHandler("previoustrack", () => {
      triggerMediaAction("prev");
    });
    safeSetHandler("nexttrack", () => {
      triggerMediaAction("next");
    });
    safeSetHandler("seekto", (details) => {
      if (typeof details?.seekTime === "number") {
        seekToSeconds(details.seekTime);
      }
    });
    safeSetHandler("seekbackward", (details) => {
      const offset = details?.seekOffset || 10;
      seekToSeconds((audioRef.current?.currentTime || currentTime) - offset);
    });
    safeSetHandler("seekforward", (details) => {
      const offset = details?.seekOffset || 10;
      seekToSeconds((audioRef.current?.currentTime || currentTime) + offset);
    });
  }, [
    currentTrack,
    isPlaying,
    togglePlayPause,
    handlePrev,
    handleNext,
    seekToSeconds,
    currentTime,
  ]);

  const effectiveDuration = duration || currentTrack?.duration_sec || 0;
  const displayedTime = isSeeking ? seekPreview : currentTime;

  // ===== Telefon: arka planda çalma, bildirim ve kilit ekranı kontrolleri =====
  // Bildirimdeki / kulaklıktaki tuşlar MainActivity → window.__mihonMedia ile buraya gelir.
  const mediaActionsRef = useRef({});
  mediaActionsRef.current = { togglePlayPause, handlePrev, handleNext, seekToSeconds };
  useEffect(() => {
    window.__mihonMedia = (action) => {
      const a = mediaActionsRef.current;
      const audio = audioRef.current;
      if (action === "play") {
        if (audio && audio.src && audio.paused) audio.play().catch(() => {});
        else if (!audio?.src) a.togglePlayPause?.();
      } else if (action === "pause") {
        audio?.pause();
      } else if (action === "next") {
        a.handleNext?.(true);
      } else if (action === "prev") {
        a.handlePrev?.();
      } else if (typeof action === "string" && action.startsWith("seek:")) {
        const ms = Number(action.slice(5));
        if (Number.isFinite(ms)) a.seekToSeconds?.(ms / 1000);
      }
    };
    return () => {
      delete window.__mihonMedia;
    };
  }, []);

  const isAndroidApp =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent || "");
  // Konumu 15 saniyede bir ve her ileri/geri sarmada tazele (bildirim çubuğu kaymasın)
  const mediaPosBucket = Math.floor((currentTime || 0) / 15);
  useEffect(() => {
    if (!isAndroidApp || !currentTrack) return;
    tauriInvoke("media_session_update", {
      state: {
        title: currentTrack.title || "",
        artist: currentTrack.artist || "",
        artwork: currentTrack.thumbnail || null,
        playing: !!isPlaying,
        positionMs: Math.round((audioRef.current?.currentTime || currentTime || 0) * 1000),
        durationMs: Math.round((effectiveDuration || 0) * 1000),
      },
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAndroidApp, currentTrack?.id, isPlaying, effectiveDuration, mediaPosBucket]);
  const seekPercent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (displayedTime / effectiveDuration) * 100))
      : 0;

  // Şarkı değiştiğinde LRCLIB üzerinden senkronize veya düz sözleri getir
  useEffect(() => {
    if (!currentTrack) {
      setLyricsData({
        synced: [],
        plain: "",
        loading: false,
        error: null,
        trackId: null,
      });
      return;
    }

    const trackId = currentTrack.id;
    const cached = lyricsCacheRef.current.get(trackId);
    if (cached) {
      setLyricsData({ ...cached, loading: false, trackId });
      return;
    }

    let cancelled = false;
    setLyricsData({
      synced: [],
      plain: "",
      loading: true,
      error: null,
      trackId,
    });

    (async () => {
      try {
        const res = await tauriInvoke("fetch_lyrics", {
          title: currentTrack.title || "",
          artist: currentTrack.artist || "",
          durationSec: Number(currentTrack.duration_sec) || 0,
        });
        if (cancelled) return;
        const syncedArr = parseLrcLyrics(res?.synced_lyrics || "");
        const plainText = (res?.plain_lyrics || "").trim();
        const entry = {
          synced: syncedArr,
          plain: plainText,
          error:
            syncedArr.length === 0 && !plainText
              ? "Bu şarkı için söz bulunamadı."
              : null,
        };
        lyricsCacheRef.current.set(trackId, entry);
        setLyricsData({ ...entry, loading: false, trackId });
      } catch (err) {
        if (cancelled) return;
        const entry = {
          synced: [],
          plain: "",
          error: typeof err === "string" ? err : "Bu şarkı için söz bulunamadı.",
        };
        lyricsCacheRef.current.set(trackId, entry);
        setLyricsData({ ...entry, loading: false, trackId });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  // O an çalan senkronize şarkı sözü satırı indeksi
  const activeLyricIndex = useMemo(() => {
    if (!lyricsData.synced || lyricsData.synced.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyricsData.synced.length; i++) {
      if (currentTime + 0.25 >= lyricsData.synced[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyricsData.synced, currentTime]);

  // Aktif şarkı sözü satırı değiştikçe yumuşakça ortala
  useEffect(() => {
    if (activeLyricIndex < 0) return;
    const scrollContainer = (container) => {
      if (!container) return;
      const activeEl = container.querySelector(
        `[data-lyric-idx="${activeLyricIndex}"]`
      );
      if (activeEl) {
        const targetTop =
          activeEl.offsetTop -
          container.clientHeight / 2 +
          activeEl.clientHeight / 2;
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth",
        });
      }
    };
    if (activeView === "lyrics") {
      scrollContainer(mainLyricsContainerRef.current);
    }
    if (isFullscreenStage) {
      scrollContainer(fullscreenLyricsRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLyricIndex, activeView, isFullscreenStage, lyricsData.synced]);

  const [discoveryIdx, setDiscoveryIdx] = useState(0);
  const [artistPageIdx, setArtistPageIdx] = useState(0);
  const [isUpNextCardOpen, setIsUpNextCardOpen] = useState(true);
  // Telefon düzeni: masaüstü penceresi en az 960px olduğu için yalnızca mobilde devreye girer
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileLayout(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [isWindowFullscreen, setIsWindowFullscreen] = useState(false);
  const fullscreenLyricsRef = useRef(null);

  const healedTrackIdsRef = useRef(new Set());

  const healTruncatedTrack = useCallback(
    async (track, resumeSec = 0) => {
      if (!track?.id || healedTrackIdsRef.current.has(track.id)) return false;
      healedTrackIdsRef.current.add(track.id);
      const token = loadTokenRef.current;
      showToast("Yarım inmiş parça tespit edildi, tam sürümü indiriliyor...");
      try {
        const localPath = await tauriInvoke("redownload_track", { id: track.id });
        if (token !== loadTokenRef.current || !audioRef.current) return true;
        const audio = audioRef.current;
        const wasPlaying = !audio.paused || isPlaying;
        const freshUrl = `${toAssetUrl(localPath)}?v=${Date.now()}`;
        audio.src = freshUrl;
        audio.playbackRate = playbackRate;
        applyAudioSettings();
        if (resumeSec > 1) {
          audio.currentTime = resumeSec;
        }
        if (wasPlaying) {
          await audio.play().catch(() => {});
        }
        refreshCacheInfo();
        return true;
      } catch {
        return false;
      }
    },
    [applyAudioSettings, isPlaying, playbackRate, refreshCacheInfo, showToast]
  );

  const handleToggleFullscreenMode = useCallback(async (stageOnly = false) => {
    try {
      if (!stageOnly) {
        const nextWinFull = await tauriInvoke("toggle_fullscreen");
        setIsWindowFullscreen(Boolean(nextWinFull));
        setIsFullscreenStage(Boolean(nextWinFull));
      } else {
        setIsFullscreenStage((prev) => !prev);
      }
    } catch {
      setIsFullscreenStage((prev) => !prev);
    }
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "F11") {
        e.preventDefault();
        handleToggleFullscreenMode(false);
      } else if (e.key === "Escape" && (isFullscreenStage || isWindowFullscreen)) {
        setIsFullscreenStage(false);
        if (isWindowFullscreen) {
          tauriInvoke("toggle_fullscreen")
            .then((v) => setIsWindowFullscreen(Boolean(v)))
            .catch(() => setIsWindowFullscreen(false));
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleToggleFullscreenMode, isFullscreenStage, isWindowFullscreen]);

  const recentArtistPair = useMemo(() => {
    const names = [];
    for (const t of [...recentTracks, ...likedTracks]) {
      for (const a of splitArtists(t?.artist)) {
        if (a && !names.includes(a)) names.push(a);
        if (names.length >= 2) break;
      }
      if (names.length >= 2) break;
    }
    if (names.length === 0) return ["ADAMLAR", "SEMİCENK"];
    if (names.length === 1) return [names[0], "FUNDA ARAR"];
    return [names[0], names[1]];
  }, [recentTracks, likedTracks]);

  const activeSlide = COLLECTIONS[discoveryIdx % COLLECTIONS.length] || COLLECTIONS[0];
  const visibleFeaturedArtists = useMemo(() => {
    const start = (artistPageIdx * 4) % FEATURED_ARTISTS.length;
    return FEATURED_ARTISTS.slice(start, start + 4);
  }, [artistPageIdx]);

  const [activeGenreId, setActiveGenreId] = useState("all");
  const [playlistFilter, setPlaylistFilter] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  // "Tüm verileri sıfırla" iki dokunuş ister: listeler yanlışlıkla silinmesin
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  useEffect(() => {
    if (!isResetModalOpen) setConfirmResetAll(false);
  }, [isResetModalOpen]);

  // Geri gezinme: açılan sayfaları (sanatçı, albüm, liste...) sırayla hatırlar.
  // Ekrandaki geri tuşu ve Android'in geri tuşu (MainActivity → window.__mihonBack) bunu kullanır.
  const viewStackRef = useRef([]);
  const prevViewRef = useRef(activeView);
  const goingBackRef = useRef(false);
  const [viewStackSize, setViewStackSize] = useState(0);
  useEffect(() => {
    const prev = prevViewRef.current;
    if (prev === activeView) return;
    prevViewRef.current = activeView;
    if (goingBackRef.current) {
      goingBackRef.current = false;
      return;
    }
    viewStackRef.current = [...viewStackRef.current, prev].slice(-30);
    setViewStackSize(viewStackRef.current.length);
  }, [activeView]);

  const goBack = useCallback(() => {
    if (isResetModalOpen) {
      setIsResetModalOpen(false);
      return true;
    }
    if (isFullscreenStage) {
      setIsFullscreenStage(false);
      return true;
    }
    const stack = viewStackRef.current;
    if (stack.length > 0) {
      const target = stack[stack.length - 1];
      viewStackRef.current = stack.slice(0, -1);
      setViewStackSize(viewStackRef.current.length);
      goingBackRef.current = true;
      setActiveView(target);
      mainScrollRef.current?.scrollTo({ top: 0 });
      return true;
    }
    if (activeView === "home" && hasSearched) {
      setHasSearched(false);
      setSearchQuery("");
      return true;
    }
    if (activeView !== "home") {
      goingBackRef.current = true;
      setActiveView("home");
      return true;
    }
    return false;
  }, [isResetModalOpen, isFullscreenStage, activeView, hasSearched]);

  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;
  useEffect(() => {
    window.__mihonBack = () => goBackRef.current();
    return () => {
      delete window.__mihonBack;
    };
  }, []);
  const canGoBack = viewStackSize > 0 || activeView !== "home" || hasSearched;

  const handleResetAllData = useCallback(async () => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }
      localStorage.removeItem("liked");
      localStorage.removeItem("recent");
      localStorage.removeItem("custom_playlists");
      localStorage.removeItem("mihon_playback_state");
      localStorage.removeItem("mihon_sp_auto_restored");
      localStorage.removeItem("volume");
      localStorage.removeItem("playback_rate");

      setCustomPlaylists([]);
      setLikedTracks([]);
      setRecentTracks([]);
      setQueue([]);
      setQueueIndex(-1);
      setCurrentTrack(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setSearchQuery("");
      setHasSearched(false);
      setPlaylistFilter("");
      setSelectedPlaylistId(null);
      setActiveView("home");
      setIsResetModalOpen(false);

      await tauriInvoke("save_library", {
        data: {
          custom_playlists: [],
          liked: [],
          recent: [],
          playback_state: null,
        },
      }).catch(() => {});
      await tauriInvoke("clear_cache", { keepId: currentTrack?.id || null }).catch(() => {});
      await tauriInvoke("clear_discord_presence").catch(() => {});
      refreshCacheInfo();
      showToast("Tüm veriler ve önbellek temizlendi");
    } catch (e) {
      showToast(`Temizleme hatası: ${e}`, true);
    }
  }, [refreshCacheInfo, showToast, currentTrack?.id]);

  const nonEmptyPlaylists = useMemo(
    () => customPlaylists.filter((pl) => Array.isArray(pl.tracks) && pl.tracks.length > 0),
    [customPlaylists]
  );

  const playlistTotalDurationLabel = useMemo(() => {
    if (!activePlaylistObj?.tracks?.length) return "0 dk";
    const totalSec = activePlaylistObj.tracks.reduce(
      (acc, t) => acc + (Number(t.duration_sec) || 210),
      0
    );
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    return hrs > 0 ? `${hrs} sa ${mins} dk` : `${mins} dk`;
  }, [activePlaylistObj]);

  const visibleTrackList = useMemo(() => {
    if (activeView === "playlist-detail" && playlistFilter.trim()) {
      const q = playlistFilter.trim().toLowerCase();
      return displayedTracks.filter(
        (t) =>
          (t.title || "").toLowerCase().includes(q) ||
          (t.artist || "").toLowerCase().includes(q) ||
          (t.album || "").toLowerCase().includes(q)
      );
    }
    if (activeView === "home" && !hasSearched) {
      return recentTracks.slice(0, 15);
    }
    return displayedTracks;
  }, [activeView, playlistFilter, displayedTracks, hasSearched, recentTracks]);

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-th-bg text-th-fg select-none">
      {/* ===== ANA ALAN: SOL SADE MENÜ + FERAH ORTA SAHNE (SAĞ PANEL YOK) ===== */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {/* 1. SOL SADE KENAR ÇUBUĞU (telefonda gizli; alt sekmeler kullanılır) */}
        {layoutMode !== "sidebar" ? null : isLeftSidebarOpen ? (
          <aside className="w-60 shrink-0 bg-th-bg border-r border-white/[0.07] hidden md:flex flex-col justify-between px-4 pt-6 pb-4">
            <div className="flex flex-col flex-1 min-h-0">
              {/* Marka & Sürüm */}
              <div
                data-tauri-drag-region
                className="flex items-center justify-between px-2 pb-6"
              >
                <div data-tauri-drag-region className="flex items-center gap-2.5">
                  <div className="w-[30px] h-[30px] rounded-[9px] bg-th-accent flex items-center justify-center text-th-surface">
                    <AudioLines size={16} strokeWidth={2.6} />
                  </div>
                  <span
                    data-tauri-drag-region
                    className="font-display text-xl font-bold tracking-tight text-th-fg"
                  >
                    Mihon
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleCheckOrInstallUpdate}
                    disabled={isCheckingUpdate || isInstallingUpdate}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full transition-colors ${
                      updateInfo?.has_update
                        ? "bg-th-accent/30 text-th-accent-pale animate-pulse"
                        : "bg-th-accent/15 text-th-accent-soft hover:bg-th-accent/25"
                    }`}
                    title="Güncelleme Kontrolü"
                  >
                    {isInstallingUpdate
                      ? "..."
                      : updateInfo?.has_update
                      ? `v${updateInfo.latest_version}`
                      : `v${updateInfo?.current_version || "0.4.0"}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLeftSidebarOpen(false)}
                    className="p-1 rounded-md text-th-muted hover:text-white hover:bg-white/[0.05] transition-colors"
                    title="Menüyü Gizle"
                  >
                    <PanelLeftClose size={14} />
                  </button>
                </div>
              </div>

              {/* Ana Menü */}
              <nav className="space-y-0.5">
                <button
                  onClick={() => {
                    setHasSearched(false);
                    setSearchQuery("");
                    setPlaylistFilter("");
                    setActiveView("home");
                  }}
                  className={`w-full flex items-center gap-3 px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "home"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <Home
                    size={16}
                    className={activeView === "home" ? "text-th-accent" : ""}
                  />
                  <span>Ana Sayfa</span>
                </button>

                <button
                  onClick={(e) => openSimilarRecommendations(currentTrack, e)}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "recommendations"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Sparkles
                      size={16}
                      className={
                        activeView === "recommendations" ? "text-th-accent" : ""
                      }
                    />
                    <span>AI Keşif</span>
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-th-accent/15 text-th-accent-soft">
                    AI
                  </span>
                </button>

                <button
                  onClick={() => setActiveView("liked")}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "liked"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Heart
                      size={16}
                      className={activeView === "liked" ? "text-th-accent" : ""}
                    />
                    <span>Beğenilenler</span>
                  </span>
                  {likedTracks.length > 0 && (
                    <span className="text-[11px] text-th-muted2">
                      {likedTracks.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveView("recent")}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "recent"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Clock
                      size={16}
                      className={activeView === "recent" ? "text-th-accent" : ""}
                    />
                    <span>Geçmiş</span>
                  </span>
                  {recentTracks.length > 0 && (
                    <span className="text-[11px] text-th-muted2">
                      {recentTracks.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveView("genres")}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "genres"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Globe
                      size={16}
                      className={activeView === "genres" ? "text-th-accent" : ""}
                    />
                    <span>Türler</span>
                  </span>
                  <span className="text-[11px] text-th-muted2">
                    {triedGenres.size}/{ALL_GENRES.length}
                  </span>
                </button>

                <button
                  onClick={() => setActiveView("playlists")}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "playlists"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <ListMusic
                      size={16}
                      className={
                        activeView === "playlists" ? "text-th-accent" : ""
                      }
                    />
                    <span>Çalma Listeleri</span>
                  </span>
                  <span className="text-[11px] text-th-muted2">
                    {customPlaylists.length}
                  </span>
                </button>

                <button
                  onClick={() => setActiveView("themes")}
                  className={`w-full flex items-center justify-between px-3 h-11 rounded-[10px] text-sm transition-all ${
                    activeView === "themes"
                      ? "bg-th-accent/15 text-white font-semibold"
                      : "text-th-muted hover:text-white hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Palette
                      size={16}
                      className={activeView === "themes" ? "text-th-accent" : ""}
                    />
                    <span>Temalar</span>
                  </span>
                </button>
              </nav>

              <div className="h-px bg-white/[0.065] my-4 mx-2" />

              {/* Listelerim */}
              <div className="flex items-center justify-between px-2.5 pb-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-th-muted2">
                  Listelerim
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsSpotifyModalOpen(true)}
                    className="w-6 h-6 rounded-md text-th-muted hover:text-emerald-400 hover:bg-white/[0.05] flex items-center justify-center transition-colors"
                    title="Spotify Listelerimi Aktar"
                  >
                    <Disc3 size={13} />
                  </button>
                  <button
                    onClick={() => {
                      setTrackForPlaylistModal(null);
                      setNewPlaylistName("");
                      setIsCreateModalOpen(true);
                    }}
                    className="w-6 h-6 rounded-md text-th-muted hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors"
                    title="Yeni Liste Oluştur"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
                {customPlaylists.length === 0 ? (
                  <button
                    onClick={() => {
                      setTrackForPlaylistModal(null);
                      setNewPlaylistName("");
                      setIsCreateModalOpen(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-dashed border-white/10 hover:border-th-accent/40 text-left text-xs text-th-muted hover:text-white transition-colors"
                  >
                    + İlk Listeni Oluştur
                  </button>
                ) : (
                  customPlaylists.map((pl) => {
                    const isSelected =
                      activeView === "playlist-detail" &&
                      selectedPlaylistId === pl.id;
                    return (
                      <div
                        key={pl.id}
                        onClick={() => {
                          setPlaylistFilter("");
                          setSelectedPlaylistId(pl.id);
                          setActiveView("playlist-detail");
                        }}
                        className={`group flex items-center justify-between px-2.5 py-2 rounded-[9px] cursor-pointer text-[13px] transition-colors ${
                          isSelected
                            ? "bg-th-accent/15 text-white font-medium"
                            : "text-th-muted hover:bg-white/[0.04] hover:text-white"
                        }`}
                      >
                        <span className="truncate pr-2">{pl.name}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] text-th-muted2 group-hover:hidden">
                            {pl.tracks.length}
                          </span>
                          <button
                            onClick={(e) => handleDeletePlaylist(pl.id, e)}
                            className="hidden group-hover:flex p-1 rounded text-th-muted hover:text-rose-400"
                            title="Listeyi Sil"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Alt Sade Durum Satırı: GitHub + Discord (Öneri) + RPC + Önbellek */}
            <div className="mt-3 pt-3 border-t border-white/[0.065] space-y-2.5 px-1">
              {/* Sosyal & Öneri Bağlantıları (GitHub + Discord) */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    tauriInvoke("open_external_url", {
                      url: "https://github.com/ArtoMoon/Mihon",
                    }).catch(() =>
                      window.open("https://github.com/ArtoMoon/Mihon", "_blank")
                    )
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.065] hover:border-white/15 text-th-muted hover:text-white inline-flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all"
                  title="GitHub Sayfasına Git (ArtoMoon/Mihon)"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.04 11.04 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.26 5.69.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                  </svg>
                  <span>GitHub</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    tauriInvoke("open_external_url", {
                      url: "https://discord.gg/PXZg8KueSu",
                    }).catch(() =>
                      window.open("https://discord.gg/PXZg8KueSu", "_blank")
                    )
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#5865F2]/10 hover:bg-[#5865F2]/25 border border-[#5865F2]/25 hover:border-[#5865F2]/50 text-th-accent-soft hover:text-white inline-flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all"
                  title="Öneri & Destek İçin Discord Sunucumuza Katıl"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
                  </svg>
                  <span>Öneri</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const next = !discordEnabled;
                    setDiscordEnabled(next);
                    showToast(
                      next
                        ? "Discord Rich Presence aktif"
                        : "Discord Rich Presence kapatıldı"
                    );
                  }}
                  className="h-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] inline-flex items-center justify-center gap-1.5 text-th-muted hover:text-white transition-colors"
                  title={`Discord Rich Presence: ${
                    discordEnabled
                      ? discordConnected
                        ? "açık, bağlı"
                        : "açık, Discord bekleniyor"
                      : "kapalı"
                  } (tıkla: aç/kapat)`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      discordEnabled && discordConnected
                        ? "bg-th-accent"
                        : discordEnabled
                        ? "bg-th-accent/50"
                        : "bg-white/20"
                    }`}
                  />
                  <span>RPC</span>
                </button>

                <div
                  className="h-8 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between px-1 text-th-muted tabular-nums"
                  title={`Arka planda önden indirilecek şarkı sayısı: ${prefetchCount} (0 = kapalı)`}
                >
                  <button
                    type="button"
                    onClick={() => changePrefetchCount(-1)}
                    className="w-5 h-5 rounded flex items-center justify-center hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Önden indirmeyi azalt"
                  >
                    <Minus size={11} />
                  </button>
                  <span className="inline-flex items-center gap-1">
                    <Download size={11} className="opacity-70" />
                    <span className="text-white font-semibold">{prefetchCount}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => changePrefetchCount(1)}
                    className="w-5 h-5 rounded flex items-center justify-center hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Önden indirmeyi artır"
                  >
                    <Plus size={11} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(true)}
                  className="group h-8 rounded-lg bg-white/[0.03] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-400/30 inline-flex items-center justify-center gap-1.5 text-th-muted hover:text-rose-300 transition-colors tabular-nums"
                  title={`${cacheStats.files} şarkı önbellekte (${formatBytes(
                    cacheStats.bytes
                  )}). Tıkla: verileri ve önbelleği temizle`}
                >
                  <HardDrive size={11} className="opacity-70 group-hover:hidden" />
                  <Trash2 size={11} className="hidden group-hover:block" />
                  <span>{formatBytes(cacheStats.bytes)}</span>
                </button>
              </div>
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setIsLeftSidebarOpen(true)}
            className="w-9 shrink-0 bg-th-surface/75 hover:bg-th-surface2 border-r border-white/[0.065] hidden md:flex items-center justify-center text-th-muted hover:text-white transition-colors"
            title="Menüyü Aç"
          >
            <PanelLeftOpen size={15} />
          </button>
        )}

        {/* 2. FERAH ORTA SAHNE */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Açık bir üst çubuk menüsü varsa dışına tıklayınca kapat */}
          {navMenu && (
            <div className="fixed inset-0 z-30" onClick={() => setNavMenu(null)} />
          )}
          {/* Üst Sade Çubuk */}
          <header
            data-tauri-drag-region
            className="h-16 px-4 md:px-8 pt-[env(safe-area-inset-top)] box-content md:box-border md:pt-0 flex items-center justify-between gap-2 md:gap-4 shrink-0"
          >
            {canGoBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Geri"
                className="md:hidden -ml-1.5 w-10 h-11 shrink-0 flex items-center justify-center rounded-full text-th-fg2 active:bg-white/[0.08]"
              >
                <ChevronLeft size={24} />
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!searchQuery.trim()) return;
                setHasSearched(true);
                setActiveView("home");
                lastSearchQueryRef.current = searchQuery.trim();
                performSearch(
                  searchQuery,
                  `“${searchQuery.trim()}”`,
                  "Anlık arama sonuçları",
                  searchSource
                );
              }}
              className="flex items-center gap-2.5 w-full md:max-w-sm h-11 md:h-9 px-3.5 rounded-[11px] bg-white/[0.04] focus-within:bg-th-surface2 border border-white/[0.065] focus-within:border-th-accent/40 transition-all"
            >
              <Search size={14} className="text-th-muted shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) setHasSearched(false);
                }}
                placeholder="Şarkı, sanatçı veya albüm ara..."
                className="w-full bg-transparent text-[15px] md:text-[13px] text-th-fg placeholder:text-th-muted2 focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setHasSearched(false);
                  }}
                  className="text-th-muted hover:text-white"
                >
                  <X size={13} />
                </button>
              ) : (
                <span className="hidden md:inline text-[10px] text-th-muted2 px-1.5 py-0.5 rounded border border-white/[0.065] shrink-0">
                  Ctrl K
                </span>
              )}
            </form>

            <div className="md:hidden shrink-0 -mr-1.5">
              <DevicesButton sync={deviceSync} role="phone" theme={SYNC_THEME} placement="sheet" transfer={syncTransfer} />
            </div>

            <div className="hidden md:flex items-center gap-2">
              <DevicesButton sync={deviceSync} role="phone" theme={SYNC_THEME} placement="down" transfer={syncTransfer} />
              <button
                type="button"
                onClick={() =>
                  setActiveView(activeView === "lyrics" ? "home" : "lyrics")
                }
                className={`h-8 px-3 rounded-[9px] border text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                  activeView === "lyrics"
                    ? "bg-th-accent/15 text-white border-th-accent/40"
                    : "bg-transparent text-th-muted border-white/[0.065] hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <MicVocal size={13} />
                <span className={layoutMode === "navbar" ? "hidden min-[1480px]:inline" : ""}>Sözler</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleFullscreenMode(false)}
                className="h-8 px-3 rounded-[9px] border border-white/[0.065] bg-transparent text-th-muted hover:text-white hover:bg-white/[0.04] hover:border-th-accent/35 text-xs font-medium inline-flex items-center gap-1.5 transition-all"
                title="Tam Ekran Modu (F11)"
              >
                <Maximize2 size={13} />
                <span className={layoutMode === "navbar" ? "hidden min-[1480px]:inline" : ""}>Tam Ekran</span>
              </button>

              {layoutMode === "navbar" && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNavMenu(navMenu === "more" ? null : "more")}
                    className={`w-8 h-8 rounded-[9px] flex items-center justify-center transition-colors ${
                      navMenu === "more" ? "bg-white/[0.06] text-white" : "text-th-muted hover:text-white hover:bg-white/[0.06]"
                    }`}
                    title="Diğer"
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  {navMenu === "more" && (
                    <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-72 p-1.5 rounded-[14px] bg-th-surface/95 backdrop-blur-xl border border-white/10 shadow-2xl text-[13px]">
                      <div className="px-2 pt-1.5 pb-2 text-[10px] font-bold uppercase tracking-[0.08em] text-th-muted2">Hızlı Tema</div>
                      <div className="grid grid-cols-9 gap-1.5 px-2 pb-2">
                        {THEMES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            title={t.name}
                            onClick={() => selectTheme(t.id)}
                            className={`aspect-square rounded-full border-2 ${themeId === t.id ? "border-white" : "border-transparent"}`}
                            style={{
                              background: `linear-gradient(135deg, ${t.colors.accent} 50%, ${t.colors.surface} 50%)`,
                              outline: "1px solid rgba(255,255,255,0.12)",
                            }}
                          />
                        ))}
                      </div>
                      <div className="h-px bg-white/[0.065] my-1.5 mx-1" />
                      <button
                        type="button"
                        onClick={() => {
                          const next = !discordEnabled;
                          setDiscordEnabled(next);
                          showToast(next ? "Discord Rich Presence aktif" : "Discord Rich Presence kapatıldı");
                        }}
                        className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2 hover:text-white hover:bg-white/[0.05]"
                      >
                        <span className={`w-2 h-2 rounded-full ${discordEnabled ? "bg-th-accent" : "bg-white/20"}`} />
                        Discord RPC
                        <span className="ml-auto text-[11px] text-th-muted2">{discordEnabled ? "Açık" : "Kapalı"}</span>
                      </button>
                      <div className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2" title="Arka planda önceden indirilecek sonraki şarkı sayısı (0 = kapalı)">
                        <Download size={14} />
                        Önden indir
                        <div className="ml-auto flex items-center gap-1">
                          <button type="button" onClick={() => prefetchCount > 0 && changePrefetchCount(-1)} className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-th-accent/25 font-bold">−</button>
                          <span className="w-5 text-center font-bold text-white tabular-nums">{prefetchCount}</span>
                          <button type="button" onClick={() => prefetchCount < 9 && changePrefetchCount(1)} className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-th-accent/25 font-bold">+</button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNavMenu(null);
                          setIsResetModalOpen(true);
                        }}
                        className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2 hover:text-white hover:bg-white/[0.05]"
                      >
                        <Trash2 size={14} />
                        Önbelleği Temizle
                        <span className="ml-auto text-[11px] text-th-muted2">{formatBytes(cacheStats.bytes)}</span>
                      </button>
                      <div className="h-px bg-white/[0.065] my-1.5 mx-1" />
                      <button
                        type="button"
                        onClick={() =>
                          tauriInvoke("open_external_url", { url: "https://github.com/ArtoMoon/Mihon" }).catch(() =>
                            window.open("https://github.com/ArtoMoon/Mihon", "_blank")
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2 hover:text-white hover:bg-white/[0.05]"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.04 11.04 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.26 5.69.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                        </svg>
                        GitHub
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          tauriInvoke("open_external_url", { url: "https://discord.gg/PXZg8KueSu" }).catch(() =>
                            window.open("https://discord.gg/PXZg8KueSu", "_blank")
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2 hover:text-white hover:bg-white/[0.05]"
                      >
                        <Sparkles size={14} />
                        Öneri &amp; Destek (Discord)
                      </button>
                      <div className="h-px bg-white/[0.065] my-1.5 mx-1" />
                      <button
                        type="button"
                        onClick={() => selectLayout("sidebar")}
                        className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-th-fg2 hover:text-white hover:bg-white/[0.05]"
                      >
                        <PanelLeft size={14} />
                        Kenar çubuğu düzenine dön
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-0.5 pl-2 ml-1 border-l border-white/[0.065]">
                <button
                  onClick={() => tauriInvoke("minimize_window").catch(() => {})}
                  className="w-7 h-7 rounded-md hover:bg-white/[0.06] flex items-center justify-center text-th-muted hover:text-white transition-colors"
                  title="Küçült"
                >
                  <Minus size={13} />
                </button>
                <button
                  onClick={() => tauriInvoke("toggle_maximize").catch(() => {})}
                  className="w-7 h-7 rounded-md hover:bg-white/[0.06] flex items-center justify-center text-th-muted hover:text-white transition-colors"
                  title="Büyüt"
                >
                  <Square size={11} />
                </button>
                <button
                  onClick={() => {
                    persistPlaybackState();
                    tauriInvoke("close_window").catch(() => {});
                  }}
                  className="w-7 h-7 rounded-md hover:bg-rose-600/80 flex items-center justify-center text-th-muted hover:text-white transition-colors"
                  title="Kapat"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </header>

          {/* Kaydırılabilir İçerik */}
          <div
            ref={mainScrollRef}
            className="flex-1 overflow-y-auto px-4 md:px-8 lg:px-12 pt-2 md:pt-4 pb-6 md:pb-10 space-y-8 md:space-y-10"
          >
            {/* SANATÇI SAYFASI */}
            {activeView === "artist" && (
              <section className="rounded-[20px] p-6 bg-th-surface border border-white/[0.065] flex items-center justify-between gap-5">
                <div className="flex items-center gap-5">
                  <TrackArtwork
                    track={
                      artistThumbnail
                        ? { id: "", thumbnail: artistThumbnail }
                        : isLoadingArtist
                        ? null
                        : artistTracks[0]
                    }
                    className="w-24 h-24 rounded-full shadow-lg shadow-black/40"
                    iconSize={32}
                  />
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-th-accent">
                        Sanatçı
                      </span>
                      <button
                        onClick={goBack}
                        className="hidden md:inline text-xs text-th-muted hover:text-white"
                      >
                        ← Geri
                      </button>
                    </div>
                    <h1 className="font-display tracking-tight text-2xl font-bold tracking-tight text-white mt-0.5">
                      {selectedArtistName}
                    </h1>
                    <p className="text-xs text-th-muted mt-0.5">
                      {isLoadingArtist
                        ? "Parçalar yükleniyor..."
                        : `${artistTracks.length} popüler parça${
                            artistAlbums.length ? ` • ${artistAlbums.length} albüm/single` : ""
                          }`}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* SANATÇININ ALBÜMLERİ VE SINGLE'LARI */}
            {activeView === "artist" && !isLoadingArtist && artistAlbums.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-semibold tracking-tight text-white">
                  Albümler ve Single'lar
                </h2>
                <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
                  {artistAlbums.map((album) => (
                    <button
                      key={album.id}
                      onClick={() => openAlbumPage(album)}
                      className="group shrink-0 w-36 text-left"
                      title={album.title}
                    >
                      <TrackArtwork
                        track={{ id: "", thumbnail: album.thumbnail }}
                        className="w-36 h-36 rounded-xl transition-transform group-hover:scale-[1.03]"
                        iconSize={30}
                      />
                      <div className="mt-2 text-sm font-medium text-white truncate group-hover:text-th-accent">
                        {album.title}
                      </div>
                      <div className="text-xs text-th-muted truncate">
                        {[album.kind, album.year].filter(Boolean).join(" • ")}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* ALBÜM SAYFASI */}
            {activeView === "album" && albumPage && (
              <section className="rounded-[20px] p-6 bg-th-surface border border-white/[0.065] flex items-center gap-5">
                <TrackArtwork
                  track={{ id: "", thumbnail: albumPage.thumbnail }}
                  className="w-28 h-28 rounded-xl shadow-lg shadow-black/40"
                  iconSize={34}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-th-accent">
                      {albumPage.kind || "Albüm"}
                    </span>
                    <button
                      onClick={goBack}
                      className="hidden md:inline text-xs text-th-muted hover:text-white"
                    >
                      ← Geri
                    </button>
                  </div>
                  <h1 className="font-display tracking-tight text-2xl font-bold text-white mt-0.5 truncate">
                    {albumPage.title}
                  </h1>
                  <p className="text-xs text-th-muted mt-0.5">
                    {[
                      albumPage.artist,
                      albumPage.year,
                      isLoadingAlbum ? "Parçalar yükleniyor..." : `${albumPage.tracks?.length || 0} parça`,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                </div>
              </section>
            )}

            {/* AI KEŞİF SAYFASI */}
            {activeView === "recommendations" && (
              <section className="rounded-[20px] p-6 bg-gradient-to-br from-th-surface2 via-th-surface to-th-surface2 border border-white/[0.065] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <TrackArtwork
                    track={recommendationMeta?.seedTrack || recommendedTracks[0]}
                    className="w-14 h-14 rounded-xl shrink-0"
                    iconSize={22}
                  />
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-th-accent">
                      Akıllı AI Radyo • {recommendationMeta?.detected_genre || "Benzer Akış"}
                    </span>
                    <h1 className="font-display tracking-tight text-xl font-bold text-white truncate mt-0.5">
                      “{recommendationMeta?.seed_title || "Seçili Parça"}” Benzerleri
                    </h1>
                  </div>
                </div>

                {recommendedTracks.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        const seed =
                          currentTrack ||
                          recommendedTracks[recommendedTracks.length - 1] ||
                          recommendationMeta?.seedTrack;
                        if (!seed) return;
                        showToast("Yeni benzer parçalar ekleniyor...");
                        await extendQueueWithSimilar(seed, recommendedTracks);
                      }}
                      className="h-9 px-4 rounded-full bg-th-fg hover:bg-th-accent-pale text-th-bg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Sparkles size={13} />
                      <span>+ Daha Fazla</span>
                    </button>
                    <button
                      onClick={() => {
                        const plName = `${
                          recommendationMeta?.seed_title || "Benzerler"
                        } Radyo`;
                        const created = {
                          id: `rec_pl_${Date.now()}`,
                          name: plName,
                          cover: getTrackCover(recommendedTracks[0]),
                          tracks: recommendedTracks,
                          createdAt: Date.now(),
                        };
                        saveCustomPlaylists([created, ...customPlaylists]);
                        showToast(`“${plName}” kaydedildi`);
                      }}
                      className="h-9 px-4 rounded-full border border-white/[0.08] bg-white/[0.04] hover:bg-th-accent/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                    >
                      <FolderPlus size={13} />
                      <span>Kaydet</span>
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* DETAYLI ÇALMA LİSTESİ BAŞLIĞI (Playlist Detail) */}
            {activeView === "playlist-detail" && activePlaylistObj && (
              <section className="rounded-[20px] p-6 bg-gradient-to-br from-th-surface2 via-th-surface to-th-surface2 border border-white/[0.065] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                  <div className="flex items-center gap-5 min-w-0">
                    <TrackArtwork
                      track={
                        activePlaylistObj.cover
                          ? {
                              thumbnail: activePlaylistObj.cover,
                              title: activePlaylistObj.name,
                            }
                          : activePlaylistObj.tracks[0]
                      }
                      className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl shadow-2xl shrink-0"
                      iconSize={44}
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-th-accent">
                          {activePlaylistObj.source === "spotify"
                            ? "Spotify Listesi"
                            : "Çalma Listesi"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPlaylistFilter("");
                            setHasSearched(false);
                            setActiveView("home");
                          }}
                          className="text-xs text-th-muted hover:text-white transition-colors"
                        >
                          ← Listelerime Dön
                        </button>
                      </div>
                      <h1 className="font-display tracking-tight text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
                        {activePlaylistObj.name}
                      </h1>
                      <p className="text-xs text-th-muted">
                        {activePlaylistObj.tracks.length} şarkı •{" "}
                        {playlistTotalDurationLabel}
                      </p>

                      <div className="flex items-center flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          disabled={activePlaylistObj.tracks.length === 0}
                          onClick={() =>
                            activePlaylistObj.tracks.length > 0 &&
                            playTrackAtIndex(activePlaylistObj.tracks, 0)
                          }
                          className="h-9 px-5 rounded-full bg-th-fg hover:bg-th-accent-pale disabled:opacity-40 text-th-bg text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                        >
                          <Play size={14} className="fill-current" />
                          <span>Tümünü Çal</span>
                        </button>

                        <button
                          type="button"
                          disabled={activePlaylistObj.tracks.length === 0}
                          onClick={() => {
                            if (!activePlaylistObj.tracks.length) return;
                            setShuffle(true);
                            const rand = Math.floor(
                              Math.random() * activePlaylistObj.tracks.length
                            );
                            playTrackAtIndex(activePlaylistObj.tracks, rand);
                          }}
                          className="h-9 px-4 rounded-full border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Shuffle size={13} />
                          <span>Karıştır</span>
                        </button>

                        {activePlaylistObj.tracks[0] && (
                          <button
                            type="button"
                            onClick={(e) =>
                              openSimilarRecommendations(
                                activePlaylistObj.tracks[0],
                                e
                              )
                            }
                            className="h-9 px-4 rounded-full border border-white/[0.08] bg-white/[0.04] hover:bg-th-accent/15 hover:border-th-accent/35 text-xs font-medium text-th-accent-pale inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Sparkles size={13} />
                            <span>AI Benzerleri</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) =>
                            handleDeletePlaylist(activePlaylistObj.id, e)
                          }
                          className="h-9 px-3.5 rounded-full border border-white/[0.065] hover:border-rose-500/40 hover:bg-rose-500/10 text-xs font-medium text-th-muted hover:text-rose-300 inline-flex items-center gap-1.5 transition-colors"
                          title="Listeyi Sil"
                        >
                          <Trash2 size={13} />
                          <span>Sil</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Liste İçi Hızlı Arama */}
                  <div className="flex items-center gap-2 w-full sm:w-60 h-9 px-3 rounded-[10px] bg-white/[0.04] border border-white/[0.07] focus-within:border-th-accent/40">
                    <Search size={13} className="text-th-muted shrink-0" />
                    <input
                      type="text"
                      value={playlistFilter}
                      onChange={(e) => setPlaylistFilter(e.target.value)}
                      placeholder="Bu listede ara..."
                      className="w-full bg-transparent text-xs text-white placeholder:text-th-muted2 focus:outline-none"
                    />
                    {playlistFilter && (
                      <button
                        type="button"
                        onClick={() => setPlaylistFilter("")}
                        className="text-th-muted hover:text-white"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* ANA SAYFA: DOĞRUDAN KULLANICININ KENDİ LİSTELERİ (Boş listeler gizli) */}
            {activeView === "home" && !hasSearched && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-2">
                    <p
                      suppressHydrationWarning
                      className="text-sm text-th-muted"
                    >
                      {new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}
                    </p>
                    <h1
                      suppressHydrationWarning
                      className="font-display text-[38px] md:text-[44px] lg:text-[56px] leading-none font-semibold tracking-[-0.035em] text-white"
                    >
                      {(() => {
                        const h = new Date().getHours();
                        if (h < 6) return "İyi geceler.";
                        if (h < 12) return "Günaydın.";
                        if (h < 18) return "İyi günler.";
                        return "İyi akşamlar.";
                      })()}
                    </h1>
                    <p className="text-sm text-th-muted mt-2">
                      {nonEmptyPlaylists.length} çalma listesi
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsSpotifyModalOpen(true)}
                      className="h-8 px-3.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-medium hidden md:inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Disc3 size={13} />
                      <span>Spotify Aktar</span>
                    </button>
                    <button
                      onClick={() => {
                        setTrackForPlaylistModal(null);
                        setNewPlaylistName("");
                        setIsCreateModalOpen(true);
                      }}
                      className="h-8 px-3.5 rounded-full bg-th-fg hover:bg-th-accent-pale text-th-bg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus size={13} />
                      <span>Yeni Liste</span>
                    </button>
                  </div>
                </div>

                {/* Mobil kısayollar */}
                <div className="md:hidden grid grid-cols-2 gap-2.5">
                  {[
                    { label: "Beğenilenler", icon: Heart, onClick: () => setActiveView("liked") },
                    { label: "Geçmiş", icon: Clock, onClick: () => setActiveView("recent") },
                    { label: "AI Keşif", icon: Sparkles, onClick: (e) => openSimilarRecommendations(currentTrack, e) },
                    { label: "Spotify Aktar", icon: Disc3, onClick: () => setIsSpotifyModalOpen(true) },
                  ].map(({ label, icon: Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      className="flex items-center gap-2.5 min-h-[52px] px-3 rounded-xl bg-th-surface active:bg-th-surface2 text-sm font-semibold text-th-fg text-left"
                    >
                      <Icon size={18} className="text-th-accent shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>

                {nonEmptyPlaylists.length === 0 ? (
                  <div className="py-12 text-center rounded-2xl border border-dashed border-white/10">
                    <ListMusic size={30} className="mx-auto text-th-muted2 mb-2" />
                    <p className="text-sm text-th-muted">
                      Henüz dolu bir çalma listen yok. Spotify&apos;dan aktarabilir veya yeni liste oluşturabilirsin.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {nonEmptyPlaylists.map((pl) => (
                      <div
                        key={pl.id}
                        onClick={() => {
                          setPlaylistFilter("");
                          setSelectedPlaylistId(pl.id);
                          setActiveView("playlist-detail");
                        }}
                        className="group cursor-pointer"
                      >
                        <div className="relative aspect-square mb-3 rounded-2xl overflow-hidden ring-1 ring-white/[0.06] group-hover:ring-th-accent/40 transition-all">
                          <TrackArtwork
                            track={
                              pl.cover
                                ? { thumbnail: pl.cover, title: pl.name }
                                : pl.tracks[0]
                            }
                            className="w-full h-full rounded-2xl"
                            iconSize={32}
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (pl.tracks.length > 0)
                                playTrackAtIndex(pl.tracks, 0);
                            }}
                            className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full bg-th-fg text-th-bg flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all"
                            title="Listeyi Çal"
                          >
                            <Play size={15} className="fill-current ml-0.5" />
                          </button>
                        </div>
                        <p className="text-sm font-semibold text-white truncate">
                          {pl.name}
                        </p>
                        <p className="text-xs text-th-muted2 mt-0.5">
                          {pl.tracks.length} şarkı
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ÇALMA LİSTELERİM */}
            {activeView === "playlists" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="font-display tracking-tight text-xl font-bold text-white">Çalma Listelerim</h1>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsSpotifyModalOpen(true)}
                      className="h-9 px-4 rounded-full border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Disc3 size={14} />
                      <span>Spotify&apos;dan Aktar</span>
                    </button>
                    <button
                      onClick={() => {
                        setTrackForPlaylistModal(null);
                        setNewPlaylistName("");
                        setIsCreateModalOpen(true);
                      }}
                      className="h-9 px-4 rounded-full bg-th-fg hover:bg-th-accent-pale text-th-bg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus size={14} />
                      <span>Yeni Liste</span>
                    </button>
                  </div>
                </div>

                {/* Mobil kitaplık: beğenilenler ve geçmiş */}
                <div className="md:hidden flex flex-col">
                  {[
                    { label: "Beğenilenler", meta: `${likedTracks.length} şarkı`, icon: Heart, view: "liked" },
                    { label: "Geçmiş", meta: `${recentTracks.length} şarkı`, icon: Clock, view: "recent" },
                    {
                      label: "Temalar",
                      meta: THEMES.find((t) => t.id === themeId)?.name || "Özel renk",
                      icon: Palette,
                      view: "themes",
                    },
                  ].map(({ label, meta, icon: Icon, view }) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setActiveView(view)}
                      className="flex items-center gap-3.5 min-h-[68px] text-left"
                    >
                      <span className="w-14 h-14 rounded-xl bg-th-accent/15 flex items-center justify-center shrink-0">
                        <Icon size={22} className="text-th-accent" />
                      </span>
                      <span className="flex-1 min-w-0 flex flex-col">
                        <span className="text-[15px] font-semibold text-th-fg">{label}</span>
                        <span className="text-[13px] text-th-muted">{meta}</span>
                      </span>
                      <ChevronRight size={18} className="text-th-muted" />
                    </button>
                  ))}
                  <div className="flex items-center gap-3.5 min-h-[68px]">
                    <span className="w-14 h-14 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0">
                      <Download size={22} className="text-th-fg2" />
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-[15px] font-semibold text-th-fg">Önden indir</span>
                      <span className="text-[13px] text-th-muted">
                        {prefetchCount === 0
                          ? "Kapalı"
                          : `Sıradaki ${prefetchCount} şarkı arka planda iner`}
                      </span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => changePrefetchCount(-1)}
                        aria-label="Önden indirmeyi azalt"
                        className="w-10 h-10 rounded-full bg-white/[0.06] active:bg-white/[0.12] flex items-center justify-center text-th-fg2"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-6 text-center text-[15px] font-semibold text-white tabular-nums">
                        {prefetchCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => changePrefetchCount(1)}
                        aria-label="Önden indirmeyi artır"
                        className="w-10 h-10 rounded-full bg-white/[0.06] active:bg-white/[0.12] flex items-center justify-center text-th-fg2"
                      >
                        <Plus size={16} />
                      </button>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckOrInstallUpdate}
                    disabled={isCheckingUpdate}
                    className="flex items-center gap-3.5 min-h-[68px] text-left disabled:opacity-60"
                  >
                    <span className="w-14 h-14 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0">
                      {isCheckingUpdate ? (
                        <Loader2 size={22} className="animate-spin text-th-accent" />
                      ) : (
                        <Download size={22} className={updateInfo?.has_update ? "text-emerald-300" : "text-th-fg2"} />
                      )}
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-[15px] font-semibold text-th-fg">
                        {updateInfo?.has_update ? "Güncelleme var" : "Güncellemeleri kontrol et"}
                      </span>
                      <span className="text-[13px] text-th-muted">
                        {updateInfo?.has_update
                          ? `v${updateInfo.current_version} → v${updateInfo.latest_version}`
                          : updateInfo?.current_version
                          ? `Sürüm v${updateInfo.current_version}`
                          : "Yeni sürüm var mı bak"}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-th-muted" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      refreshCacheInfo();
                      setIsResetModalOpen(true);
                    }}
                    className="flex items-center gap-3.5 min-h-[68px] text-left"
                  >
                    <span className="w-14 h-14 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0">
                      <Trash2 size={22} className="text-rose-300" />
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-[15px] font-semibold text-th-fg">Önbelleği temizle</span>
                      <span className="text-[13px] text-th-muted">
                        {cacheStats.files > 0
                          ? `${cacheStats.files} şarkı • ${formatBytes(cacheStats.bytes)}`
                          : "Önbellek boş"}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-th-muted" />
                  </button>
                </div>

                {customPlaylists.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl border border-dashed border-white/10">
                    <ListMusic size={34} className="mx-auto text-th-muted2 mb-3" />
                    <p className="text-sm font-medium text-th-muted">
                      Henüz çalma listen yok
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {customPlaylists.map((pl) => (
                      <div
                        key={pl.id}
                        onClick={() => {
                          setPlaylistFilter("");
                          setSelectedPlaylistId(pl.id);
                          setActiveView("playlist-detail");
                        }}
                        className="group cursor-pointer"
                      >
                        <div className="relative aspect-square mb-3 rounded-2xl overflow-hidden ring-1 ring-white/[0.06] group-hover:ring-th-accent/40 transition-all">
                          <TrackArtwork
                            track={
                              pl.cover
                                ? { thumbnail: pl.cover, title: pl.name }
                                : pl.tracks[0]
                            }
                            className="w-full h-full rounded-2xl"
                            iconSize={32}
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (pl.tracks.length > 0)
                                playTrackAtIndex(pl.tracks, 0);
                            }}
                            className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full bg-th-fg text-th-bg flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all"
                          >
                            <Play size={15} className="fill-current ml-0.5" />
                          </button>
                        </div>
                        <p className="text-sm font-semibold text-white truncate">
                          {pl.name}
                        </p>
                        <p className="text-xs text-th-muted2 mt-0.5">
                          {pl.tracks.length} parça
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* DÜNYA MÜZİK TÜRLERİ */}
            {activeView === "genres" && (
              <GenresView
                currentTrack={currentTrack}
                genreFilter={genreFilter}
                setGenreFilter={setGenreFilter}
                genreNow={genreNow}
                setGenreNow={setGenreNow}
                genreRegion={genreRegion}
                setGenreRegion={setGenreRegion}
                playGenre={playGenre}
                playRandomGenre={playRandomGenre}
                playTrackAtIndex={playTrackAtIndex}
                triedGenres={triedGenres}
              />
            )}

            {/* TEMALAR */}
            {activeView === "themes" && (
              <ThemesView
                showLayout={false}
                themeId={themeId}
                customAccent={customAccent}
                selectTheme={selectTheme}
                layoutMode={layoutMode}
                selectLayout={selectLayout}
              />
            )}

            {/* SADE SENKRONİZE ŞARKI SÖZLERİ (Çerçevesiz, Scrollbar'sız, Ortalanmış) */}
            {activeView === "lyrics" && (
              <section className="relative h-full min-h-[460px] flex flex-col">
                <div
                  ref={mainLyricsContainerRef}
                  className="relative flex-1 overflow-y-auto no-scrollbar py-16 px-4 md:px-10"
                >
                  <div className="max-w-3xl mx-auto space-y-6">
                    {!currentTrack ? (
                      <div className="py-24 text-center text-th-muted2">
                        <MicVocal size={34} className="mx-auto mb-3 opacity-50" />
                        <p className="text-sm font-medium">Şarkı seçilmedi</p>
                      </div>
                    ) : lyricsData.loading ? (
                      <div className="py-24 flex justify-center">
                        <Loader2 size={26} className="animate-spin text-th-accent" />
                      </div>
                    ) : lyricsData.synced.length > 0 ? (
                      lyricsData.synced.map((line, i) => {
                        const isActive = i === activeLyricIndex;
                        return (
                          <p
                            key={`${line.time}_${i}`}
                            data-lyric-idx={i}
                            onClick={() => seekToSeconds(line.time)}
                            className={`cursor-pointer leading-snug tracking-tight transition-colors duration-200 ${
                              isActive
                                ? "text-white text-2xl md:text-3xl font-bold"
                                : "text-white/25 hover:text-white/60 text-xl md:text-2xl font-semibold"
                            }`}
                          >
                            {line.text}
                          </p>
                        );
                      })
                    ) : lyricsData.plain ? (
                      <div className="whitespace-pre-line text-lg leading-relaxed font-medium text-th-fg2">
                        {lyricsData.plain}
                      </div>
                    ) : (
                      <div className="py-24 text-center text-th-muted2">
                        <p className="text-sm font-medium">
                          {lyricsData.error || "Söz bulunamadı"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* SADE ŞARKI LİSTESİ TABLOSU */}
            {activeView !== "playlists" &&
              activeView !== "lyrics" &&
              activeView !== "themes" &&
              activeView !== "genres" &&
              !(activeView === "home" && !hasSearched && visibleTrackList.length === 0) && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <h2 className="text-base font-semibold tracking-tight text-white">
                      {activeView === "artist"
                        ? `${selectedArtistName} — Popüler`
                        : activeView === "album"
                        ? albumPage?.title || "Albüm"
                        : activeView === "recommendations"
                        ? `${recommendationMeta?.detected_genre || "Benzer"} Parçalar`
                        : activeView === "liked"
                        ? "Beğenilen Şarkılar"
                        : activeView === "recent"
                        ? "Son Çalınanlar"
                        : activeView === "playlist-detail"
                        ? playlistFilter.trim()
                          ? `Arama Sonuçları (${visibleTrackList.length})`
                          : "Liste İçeriği"
                        : hasSearched
                        ? sectionTitle
                        : "Son Çalınanlar"}
                    </h2>
                    {activeView === "home" && hasSearched && lastSearchQueryRef.current && (
                      <div
                        className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-[11px] font-medium"
                        title="Arama kaynağı: Audius'ta bağımsız sanatçıların tam uzunlukta, ücretsiz şarkıları var"
                      >
                        {[
                          ["youtube", "YouTube"],
                          ["audius", "Audius"],
                        ].map(([src, label]) => (
                          <button
                            key={src}
                            type="button"
                            onClick={() => {
                              if (src === searchSource) return;
                              setSearchSource(src);
                              performSearch(lastSearchQueryRef.current, null, null, src);
                            }}
                            className={`px-2.5 h-6 rounded-md transition-colors ${
                              searchSource === src
                                ? "bg-th-accent/25 text-white"
                                : "text-th-muted hover:text-white"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    {activeView === "home" && hasSearched && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setHasSearched(false);
                          lastSearchQueryRef.current = "";
                        }}
                        className="hidden md:inline text-xs text-th-muted hover:text-white"
                      >
                        ← Listelerime Dön
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-th-muted2">
                      {visibleTrackList.length} parça
                    </span>
                    <button
                      disabled={visibleTrackList.length === 0}
                      onClick={() => {
                        if (!visibleTrackList.length) return;
                        setShuffle(true);
                        const rand = Math.floor(
                          Math.random() * visibleTrackList.length
                        );
                        playTrackAtIndex(visibleTrackList, rand);
                      }}
                      className="text-xs font-medium text-th-muted hover:text-white disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Shuffle size={12} />
                      <span>Karıştır</span>
                    </button>
                  </div>
                </div>

                {(activeView === "home" && hasSearched && isLoadingTracks) ||
                (activeView === "artist" && isLoadingArtist) ||
                (activeView === "album" && isLoadingAlbum) ||
                (activeView === "recommendations" && isLoadingRecs) ? (
                  <TrackSkeletonList count={8} />
                ) : visibleTrackList.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl border border-white/[0.05]">
                    <Music2 size={32} className="mx-auto text-th-muted2 mb-2" />
                    <p className="text-sm text-th-muted">
                      {playlistFilter.trim()
                        ? "Bu aramayla eşleşen şarkı yok"
                        : "Burada henüz şarkı yok"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {visibleTrackList.map((track, idx) => {
                      const isCurrent = currentTrack?.id === track.id;
                      const liked = isTrackLiked(track.id);
                      return (
                        <div
                          key={`${track.id}_${idx}`}
                          onClick={() => {
                            if (
                              (activeView === "home" && hasSearched) ||
                              activeView === "recent"
                            ) {
                              isRadioModeRef.current = false;
                              radioAnchorRef.current = null;
                              playTrackAtIndex([track], 0);
                            } else {
                              isRadioModeRef.current =
                                activeView === "recommendations";
                              playTrackAtIndex(visibleTrackList, idx);
                            }
                          }}
                          className={`group flex items-center gap-3.5 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                            isCurrent
                              ? "bg-th-accent/10"
                              : "hover:bg-white/[0.04]"
                          }`}
                        >
                          {/* Sıra / Ekolayzır */}
                          <div className="w-6 flex items-center justify-center shrink-0">
                            {isCurrent && isTrackLoading ? (
                              <Loader2
                                size={15}
                                className="text-th-accent animate-spin"
                              />
                            ) : isCurrent && isPlaying ? (
                              <div className="flex items-end gap-0.5 h-3">
                                <span className="w-0.5 h-full bg-th-accent eq-bar eq-bar-1" />
                                <span className="w-0.5 h-full bg-th-accent eq-bar eq-bar-2" />
                                <span className="w-0.5 h-full bg-th-accent eq-bar eq-bar-3" />
                              </div>
                            ) : (
                              <>
                                <span
                                  className={`text-xs tabular-nums group-hover:hidden ${
                                    isCurrent ? "text-th-accent font-semibold" : "text-th-muted2"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <Play
                                  size={13}
                                  className="hidden group-hover:block text-white fill-current"
                                />
                              </>
                            )}
                          </div>

                          <TrackArtwork
                            track={track}
                            className="w-10 h-10 rounded-[9px]"
                          />

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-[13.5px] font-semibold truncate ${
                                isCurrent ? "text-th-accent-soft" : "text-th-fg"
                              }`}
                            >
                              {track.title}
                            </p>
                            <div className="flex items-center flex-wrap gap-x-1.5 text-xs text-th-muted truncate mt-0.5">
                              {splitArtists(track.artist).map(
                                (art, aIdx, arr) => (
                                  <React.Fragment key={`${art}_${aIdx}`}>
                                    <button
                                      type="button"
                                      onClick={(e) => openArtistPage(art, e, track)}
                                      className="hover:text-white transition-colors truncate"
                                    >
                                      {art}
                                    </button>
                                    {aIdx < arr.length - 1 && (
                                      <span className="text-th-muted2">•</span>
                                    )}
                                  </React.Fragment>
                                )
                              )}
                            </div>
                          </div>

                          <div className="hidden md:block w-44 text-xs text-th-muted2 truncate">
                            {track.album}
                          </div>

                          <div
                            className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={(e) =>
                                openSimilarRecommendations(track, e)
                              }
                              className="hidden md:inline-flex p-1.5 rounded-md text-th-muted hover:text-th-accent-soft hover:bg-white/[0.05]"
                              title="Benzerlerini Öner (AI)"
                            >
                              <Sparkles size={14} />
                            </button>
                            <button
                              onClick={() => setTrackForPlaylistModal(track)}
                              className="p-1.5 rounded-md text-th-muted hover:text-white hover:bg-white/[0.05]"
                              title="Listeye Ekle"
                            >
                              <ListPlus size={14} />
                            </button>
                            <button
                              onClick={(e) => toggleLikeTrack(track, e)}
                              className={`p-1.5 rounded-md transition-colors ${
                                liked
                                  ? "text-th-accent"
                                  : "text-th-muted hover:text-white"
                              }`}
                              title={liked ? "Beğeniden Çıkar" : "Beğen"}
                            >
                              <Heart
                                size={14}
                                className={liked ? "fill-current" : ""}
                              />
                            </button>
                            {activeView === "playlist-detail" &&
                              activePlaylistObj && (
                                <button
                                  onClick={(e) =>
                                    handleRemoveTrackFromPlaylist(
                                      activePlaylistObj.id,
                                      track.id,
                                      e
                                    )
                                  }
                                  className="p-1.5 rounded-md text-th-muted hover:text-rose-400"
                                  title="Listeden Kaldır"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                          </div>

                          <div className="hidden sm:block w-11 text-right text-xs text-th-muted2 tabular-nums">
                            {track.duration || "0:00"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>

      {/* ===== MİNİMAL ALT OYNATICI ÇUBUĞU ===== */}
      <footer className="relative z-20 h-[92px] px-7 bg-th-bg/95 border-t border-white/[0.07] backdrop-blur-2xl hidden md:grid grid-cols-3 items-center gap-6 shrink-0">
        {/* Sol: Çalan Parça */}
        <div className="flex items-center gap-3.5 min-w-0">
          <TrackArtwork
            track={currentTrack}
            className="w-12 h-12 rounded-[10px]"
            iconSize={20}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-th-fg truncate">
              {currentTrack ? currentTrack.title : "Mihon"}
            </p>
            {currentTrack ? (
              <div className="flex items-center gap-x-1.5 text-xs text-th-muted truncate mt-0.5">
                {splitArtists(currentTrack.artist).map((art, aIdx, arr) => (
                  <React.Fragment key={`${art}_${aIdx}`}>
                    <button
                      type="button"
                      onClick={(e) => openArtistPage(art, e, currentTrack)}
                      className="hover:text-white transition-colors truncate"
                    >
                      {art}
                    </button>
                    {aIdx < arr.length - 1 && <span>•</span>}
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <p className="text-xs text-th-muted2 truncate mt-0.5">
                Bir parça seçin
              </p>
            )}
          </div>
          {currentTrack && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={(e) => toggleLikeTrack(currentTrack, e)}
                className={`p-1.5 rounded-lg transition-colors ${
                  isTrackLiked(currentTrack.id)
                    ? "text-th-accent"
                    : "text-th-muted hover:text-white"
                }`}
                title="Beğen"
              >
                <Heart
                  size={16}
                  className={isTrackLiked(currentTrack.id) ? "fill-current" : ""}
                />
              </button>
              <button
                onClick={() => setTrackForPlaylistModal(currentTrack)}
                className="p-1.5 rounded-lg text-th-muted hover:text-white transition-colors"
                title="Listeye Ekle"
              >
                <ListPlus size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Orta: Kontroller & İnce Seekbar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-5">
            <button
              onClick={() => {
                setShuffle((s) => !s);
                showToast(!shuffle ? "Karıştırma açıldı" : "Karıştırma kapatıldı");
              }}
              className={`p-1 rounded-md transition-colors ${
                shuffle ? "text-th-accent" : "text-th-muted hover:text-white"
              }`}
              title="Karıştır"
            >
              <Shuffle size={15} />
            </button>

            <button
              onClick={handlePrev}
              className="p-1 text-th-fg2 hover:text-white transition-colors"
              title="Önceki"
            >
              <SkipBack size={18} className="fill-current" />
            </button>

            <button
              onClick={togglePlayPause}
              className="w-12 h-12 rounded-full bg-th-fg hover:bg-th-accent-pale text-th-surface flex items-center justify-center hover:scale-105 active:scale-95 transition-all"
              title="Oynat / Duraklat"
            >
              {isTrackLoading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={18} className="fill-current" />
              ) : (
                <Play size={18} className="fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => handleNext(true)}
              className="p-1 text-th-fg2 hover:text-white transition-colors"
              title="Sonraki"
            >
              <SkipForward size={18} className="fill-current" />
            </button>

            <button
              onClick={() => {
                const next =
                  repeatMode === "off"
                    ? "all"
                    : repeatMode === "all"
                    ? "one"
                    : "off";
                setRepeatMode(next);
              }}
              className={`p-1 rounded-md transition-colors ${
                repeatMode !== "off"
                  ? "text-th-accent"
                  : "text-th-muted hover:text-white"
              }`}
              title="Tekrarla"
            >
              {repeatMode === "one" ? <Repeat1 size={15} /> : <Repeat size={15} />}
            </button>
          </div>

          <div className="w-full max-w-lg flex items-center gap-2.5">
            <span className="text-[11px] text-th-muted2 tabular-nums w-8 text-right">
              {formatTime(displayedTime)}
            </span>
            <input
              type="range"
              min={0}
              max={effectiveDuration || 100}
              step={0.1}
              value={displayedTime}
              disabled={!currentTrack}
              onMouseDown={() => setIsSeeking(true)}
              onTouchStart={() => setIsSeeking(true)}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setSeekPreview(val);
                if (!isSeeking) seekToSeconds(val);
              }}
              onMouseUp={(e) => {
                const val = parseFloat(e.currentTarget.value);
                setIsSeeking(false);
                seekToSeconds(val);
              }}
              onTouchEnd={(e) => {
                const val = parseFloat(e.currentTarget.value);
                setIsSeeking(false);
                seekToSeconds(val);
              }}
              style={{ "--progress": `${seekPercent}%` }}
              className="helios-slider flex-1"
            />
            <span className="text-[11px] text-th-muted2 tabular-nums w-8">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Sağ: Hız, Sözler, Ses, Tam Ekran */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            onClick={cyclePlaybackSpeed}
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border transition-colors ${
              playbackRate !== 1
                ? "border-th-accent/40 bg-th-accent/15 text-th-accent-pale"
                : "border-white/[0.065] text-th-muted hover:text-white"
            }`}
            title="Oynatma Hızı"
          >
            {playbackRate}x
          </button>

          <button
            onClick={() =>
              setActiveView(activeView === "lyrics" ? "home" : "lyrics")
            }
            className={`p-1.5 rounded-md transition-colors ${
              activeView === "lyrics"
                ? "text-th-accent"
                : "text-th-muted hover:text-white"
            }`}
            title="Şarkı Sözleri"
          >
            <MicVocal size={15} />
          </button>

          <button
            onClick={() => setIsMuted((m) => !m)}
            className="p-1 text-th-muted hover:text-white transition-colors"
            title="Ses"
          >
            {isMuted || volume === 0 ? (
              <VolumeX size={16} />
            ) : volume < 0.5 ? (
              <Volume1 size={16} />
            ) : (
              <Volume2 size={16} />
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              volumeRef.current = v;
              mutedRef.current = false;
              applyAudioSettings();
              setVolume(v);
              setIsMuted(false);
              localStorage.setItem("volume", JSON.stringify(v));
            }}
            style={{ "--progress": `${(isMuted ? 0 : volume) * 100}%` }}
            className="helios-slider w-20"
          />

          <button
            onClick={() => handleToggleFullscreenMode(false)}
            className="p-1.5 rounded-md text-th-muted hover:text-white transition-colors"
            title="Tam Ekran Modu (F11)"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </footer>

      {/* ===== MOBİL: MİNİ OYNATICI + ALT SEKMELER ===== */}
      <div className="md:hidden relative z-20 shrink-0 bg-th-bg border-t border-white/[0.06] pb-[env(safe-area-inset-bottom)]">
        {deviceSync.bothPlaying && (
          <div className="px-2.5 pt-2">
            <BothPlayingBanner
              sync={deviceSync}
              role="phone"
              theme={SYNC_THEME}
              onPauseHere={() => audioRef.current?.pause()}
            />
          </div>
        )}
        {deviceSync.peerOnline && !deviceSync.remoteActive && (
          <div className="px-3 pt-1.5">
            <DeviceChip sync={deviceSync} role="phone" theme={SYNC_THEME} transfer={syncTransfer} />
          </div>
        )}
        {deviceSync.remoteActive ? (
          <div className="px-2.5 pt-2">
            <RemoteBar sync={deviceSync} role="phone" theme={SYNC_THEME} transfer={syncTransfer} />
          </div>
        ) : currentTrack && (
          <div className="px-2.5 pt-2">
            <div className="relative flex items-center gap-2 p-2 rounded-2xl bg-th-surface2 overflow-hidden">
              <button
                type="button"
                onClick={() => setIsFullscreenStage(true)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
                aria-label="Şu an çalanı aç"
              >
                <TrackArtwork track={currentTrack} className="w-10 h-10 rounded-lg" iconSize={16} />
                <span className="min-w-0 flex flex-col">
                  <span className="text-sm font-semibold text-th-fg truncate">{currentTrack.title}</span>
                  <span className="text-xs text-th-muted truncate">{currentTrack.artist}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => toggleLikeTrack(currentTrack, e)}
                aria-label={isTrackLiked(currentTrack.id) ? "Beğeniden çıkar" : "Beğen"}
                className={`w-11 h-11 flex items-center justify-center shrink-0 ${
                  isTrackLiked(currentTrack.id) ? "text-th-accent" : "text-th-muted"
                }`}
              >
                <Heart size={20} className={isTrackLiked(currentTrack.id) ? "fill-current" : ""} />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? "Duraklat" : "Çal"}
                className="w-11 h-11 rounded-full bg-th-fg text-th-surface flex items-center justify-center shrink-0"
              >
                {isTrackLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={18} className="fill-current" />
                ) : (
                  <Play size={18} className="fill-current ml-0.5" />
                )}
              </button>
              <div className="absolute left-3 right-3 bottom-0 h-0.5 bg-white/10" aria-hidden="true">
                <div className="h-full bg-th-accent" style={{ width: `${seekPercent}%` }} />
              </div>
            </div>
          </div>
        )}

        <nav aria-label="Sekmeler" className="grid grid-cols-4 px-2 pt-1 pb-1.5">
          {(() => {
            const libraryViews = ["playlists", "playlist-detail", "liked", "recent", "themes"];
            const activeTab = libraryViews.includes(activeView)
              ? "library"
              : activeView === "genres"
              ? "genres"
              : activeView === "home" && hasSearched
              ? "search"
              : activeView === "home"
              ? "home"
              : null;
            const tabs = [
              {
                id: "home",
                label: "Ana Sayfa",
                icon: Home,
                onClick: () => {
                  setHasSearched(false);
                  setSearchQuery("");
                  setPlaylistFilter("");
                  setActiveView("home");
                  mainScrollRef.current?.scrollTo({ top: 0 });
                },
              },
              {
                id: "search",
                label: "Ara",
                icon: Search,
                onClick: () => {
                  setActiveView("home");
                  mainScrollRef.current?.scrollTo({ top: 0 });
                  searchInputRef.current?.focus();
                },
              },
              {
                id: "genres",
                label: "Türler",
                icon: Globe,
                onClick: () => {
                  setActiveView("genres");
                  mainScrollRef.current?.scrollTo({ top: 0 });
                },
              },
              {
                id: "library",
                label: "Kitaplık",
                icon: ListMusic,
                onClick: () => setActiveView("playlists"),
              },
            ];
            return tabs.map(({ id, label, icon: Icon, onClick }) => {
              const on = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={onClick}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[52px] text-[11px] ${
                    on ? "text-th-fg font-semibold" : "text-th-muted font-medium"
                  }`}
                >
                  <Icon size={22} strokeWidth={on ? 2.4 : 2} />
                  {label}
                </button>
              );
            });
          })()}
        </nav>
      </div>

      {/* ===== SADE TAM EKRAN SAHNE MODU (F11 / Tam Ekran) ===== */}
      {isFullscreenStage && (
        <div className="fixed inset-0 z-40 bg-th-bg flex flex-col justify-between px-5 md:px-14 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2.75rem,calc(env(safe-area-inset-bottom)+1.5rem))] md:py-9 overflow-hidden select-none">
          {currentTrack && (
            <BlurredCoverBackdrop
              track={currentTrack}
              className="opacity-20 blur-[90px] scale-125"
            />
          )}

          <div
            data-tauri-drag-region
            className="relative z-10 flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-[30px] h-[30px] rounded-[9px] bg-th-accent flex items-center justify-center text-th-surface">
                <AudioLines size={16} strokeWidth={2.6} />
              </div>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                Mihon
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleToggleFullscreenMode(isMobileLayout)}
              aria-label="Tam ekrandan çık"
              className="h-11 md:h-8 px-3.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-th-fg2 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <ChevronDown size={18} className="md:hidden" />
              <Minimize2 size={13} className="hidden md:block" />
              <span className="hidden md:inline">Tam Ekrandan Çık (ESC)</span>
            </button>
          </div>

          <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-12 content-center lg:items-center max-w-6xl w-full mx-auto min-h-0 my-4 md:my-6">
            <div className="lg:col-span-5 flex flex-col items-center lg:items-start">
              <div className="w-[min(78vw,20rem)] h-[min(78vw,20rem)] sm:w-80 sm:h-80 rounded-[22px] overflow-hidden border border-white/10 shadow-2xl bg-th-surface">
                <TrackArtwork
                  track={currentTrack}
                  className="w-full h-full rounded-none border-0"
                  iconSize={64}
                />
              </div>
              <div className="mt-5 w-[min(78vw,20rem)] sm:w-80 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
                    {currentTrack ? currentTrack.title : "Mihon"}
                  </h1>
                  <p className="text-sm text-th-muted mt-1 truncate">
                    {currentTrack ? currentTrack.artist : "Bir parça seçin"}
                  </p>
                </div>
                {currentTrack && (
                  <button
                    type="button"
                    onClick={(e) => toggleLikeTrack(currentTrack, e)}
                    aria-label="Beğen"
                    className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                      isTrackLiked(currentTrack.id)
                        ? "text-th-accent"
                        : "text-th-muted hover:text-white"
                    }`}
                  >
                    <Heart
                      size={22}
                      className={isTrackLiked(currentTrack.id) ? "fill-current" : ""}
                    />
                  </button>
                )}
              </div>
            </div>

            <div
              ref={fullscreenLyricsRef}
              className="relative lg:col-span-7 max-h-[24vh] md:max-h-[55vh] overflow-y-auto no-scrollbar space-y-4 md:space-y-5 pr-3 py-[8vh] md:py-0 [mask-image:linear-gradient(to_bottom,transparent,black_22%,black_78%,transparent)] md:[mask-image:none]"
            >
              {!currentTrack ? (
                <p className="text-base text-th-muted2">Şarkı seçilmedi</p>
              ) : lyricsData.loading ? (
                <Loader2 size={28} className="animate-spin text-th-accent" />
              ) : lyricsData.synced.length > 0 ? (
                lyricsData.synced.map((line, i) => {
                  const isActive = i === activeLyricIndex;
                  return (
                    <p
                      key={`fs_${line.time}_${i}`}
                      data-lyric-idx={i}
                      onClick={() => seekToSeconds(line.time)}
                      className={`cursor-pointer text-xl sm:text-3xl font-bold leading-snug transition-all duration-300 origin-left ${
                        isActive
                          ? "text-white scale-[1.03]"
                          : i < activeLyricIndex
                          ? "text-white/40 hover:text-white/70"
                          : "text-white/25 hover:text-white/60"
                      }`}
                    >
                      {line.text}
                    </p>
                  );
                })
              ) : lyricsData.plain ? (
                <div className="whitespace-pre-line text-xl leading-relaxed font-semibold text-white/80">
                  {lyricsData.plain}
                </div>
              ) : (
                <p className="text-base text-th-muted2">
                  {lyricsData.error || "Söz bulunamadı"}
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 max-w-2xl w-full mx-auto space-y-4 md:space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-th-muted tabular-nums w-9 text-right">
                {formatTime(displayedTime)}
              </span>
              <input
                type="range"
                min={0}
                max={effectiveDuration || 100}
                step={0.1}
                value={displayedTime}
                disabled={!currentTrack}
                onChange={(e) => seekToSeconds(parseFloat(e.target.value))}
                style={{ "--progress": `${seekPercent}%` }}
                className="helios-slider flex-1"
              />
              <span className="text-xs text-th-muted tabular-nums w-9">
                {formatTime(effectiveDuration)}
              </span>
            </div>

            <div className="flex items-center justify-between md:justify-center md:gap-6 px-1">
              <button
                onClick={() => {
                  setShuffle((s) => !s);
                  showToast(!shuffle ? "Karıştırma açıldı" : "Karıştırma kapatıldı");
                }}
                aria-label="Karıştır"
                className={`w-11 h-11 flex items-center justify-center rounded-full transition-colors ${
                  shuffle ? "text-th-accent" : "text-th-muted hover:text-white"
                }`}
              >
                <Shuffle size={20} />
              </button>
              <button
                onClick={handlePrev}
                aria-label="Önceki"
                className="w-12 h-12 flex items-center justify-center text-th-fg2 hover:text-white transition-colors"
              >
                <SkipBack size={24} className="fill-current" />
              </button>
              <button
                onClick={togglePlayPause}
                className="w-16 h-16 md:w-12 md:h-12 rounded-full bg-th-fg hover:bg-th-accent-pale text-th-bg flex items-center justify-center transition-transform hover:scale-105"
              >
                {isTrackLoading ? (
                  <Loader2 size={22} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={22} className="fill-current" />
                ) : (
                  <Play size={22} className="fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={() => handleNext(true)}
                aria-label="Sonraki"
                className="w-12 h-12 flex items-center justify-center text-th-fg2 hover:text-white transition-colors"
              >
                <SkipForward size={24} className="fill-current" />
              </button>
              <button
                onClick={() =>
                  setRepeatMode(
                    repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off"
                  )
                }
                aria-label="Tekrarla"
                className={`w-11 h-11 flex items-center justify-center rounded-full transition-colors ${
                  repeatMode !== "off" ? "text-th-accent" : "text-th-muted hover:text-white"
                }`}
              >
                {repeatMode === "one" ? <Repeat1 size={20} /> : <Repeat size={20} />}
              </button>
            </div>

            {/* Ses: alt çubuk telefonda gizli olduğu için ses ayarı burada */}
            <div className="flex items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? "Sesi aç" : "Sesi kapat"}
                className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-th-muted hover:text-white transition-colors"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX size={18} />
                ) : volume < 0.5 ? (
                  <Volume1 size={18} />
                ) : (
                  <Volume2 size={18} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                aria-label="Ses seviyesi"
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  volumeRef.current = v;
                  mutedRef.current = false;
                  applyAudioSettings();
                  setVolume(v);
                  setIsMuted(false);
                  localStorage.setItem("volume", JSON.stringify(v));
                }}
                style={{ "--progress": `${(isMuted ? 0 : volume) * 100}%` }}
                className="helios-slider flex-1"
              />
              <span className="w-9 text-xs text-th-muted tabular-nums text-right">
                {Math.round((isMuted ? 0 : volume) * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ===== GÜNCELLEME PENCERESİ ===== */}
      {isUpdateModalOpen && updateInfo?.has_update && (
        <div
          onClick={dismissUpdate}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-th-surface border border-white/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Download size={18} className="text-th-accent" />
                <span>Yeni sürüm: v{updateInfo.latest_version}</span>
              </h3>
              {!isInstallingUpdate && (
                <button
                  onClick={dismissUpdate}
                  className="p-1 rounded-lg text-th-muted hover:text-white"
                  title="Kapat"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            <p className="text-xs text-th-muted">
              Şu an kullandığın sürüm: v{updateInfo.current_version}
            </p>

            {updateInfo.notes && (
              <div className="max-h-48 overflow-y-auto rounded-xl bg-white/[0.04] border border-white/10 p-3 text-xs text-th-fg2 leading-relaxed whitespace-pre-wrap select-text">
                {updateInfo.notes}
              </div>
            )}

            {updateProgress && (
              <div className="space-y-1.5">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-th-accent transition-[width] duration-200"
                    style={{
                      width: updateProgress.total
                        ? `${Math.min(100, (updateProgress.downloaded / updateProgress.total) * 100)}%`
                        : "15%",
                    }}
                  />
                </div>
                <p className="text-[11px] text-th-muted">
                  {formatBytes(updateProgress.downloaded)}
                  {updateProgress.total ? ` / ${formatBytes(updateProgress.total)}` : ""} indirildi
                </p>
              </div>
            )}

            {updateError && (
              <p className="text-xs text-rose-300 leading-relaxed">{updateError}</p>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={startUpdateInstall}
                disabled={isInstallingUpdate}
                className="w-full py-2.5 px-4 rounded-xl bg-th-accent hover:bg-th-accent-soft disabled:opacity-70 text-xs font-bold text-th-surface transition-colors inline-flex items-center justify-center gap-2"
              >
                {isInstallingUpdate ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>İndiriliyor, ardından kurulum açılacak…</span>
                  </>
                ) : (
                  <span>{updateError ? "Tekrar Dene" : "Şimdi Güncelle"}</span>
                )}
              </button>

              {updateError && updateInfo.release_url && (
                <button
                  type="button"
                  onClick={() =>
                    tauriInvoke("install_update", { downloadUrl: updateInfo.release_url }).catch(
                      () => {}
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition-colors"
                >
                  Sürüm Sayfasını Tarayıcıda Aç
                </button>
              )}

              {!isInstallingUpdate && (
                <button
                  type="button"
                  onClick={dismissUpdate}
                  className="w-full py-2 rounded-xl text-xs font-medium text-th-muted hover:text-white"
                >
                  Sonra
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL 0: VERİLERİ VE ÖNBELLEĞİ TEMİZLE ===== */}
      {isResetModalOpen && (
        <div
          onClick={() => setIsResetModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-th-surface border border-white/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Trash2 size={18} className="text-rose-400" />
                <span>Verileri Temizle</span>
              </h3>
              <button
                onClick={() => setIsResetModalOpen(false)}
                className="p-1 rounded-lg text-th-muted hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-th-muted leading-relaxed">
              Sadece indirilen şarkı önbelleğini (
              <strong className="text-white">{formatBytes(cacheStats.bytes)}</strong>)
              temizleyebilir veya tüm çalma listelerini, beğenilenleri ve geçmişi
              tamamen sıfırlayabilirsin.
            </p>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await tauriInvoke("clear_cache", { keepId: currentTrack?.id || null });
                    refreshCacheInfo();
                    setIsResetModalOpen(false);
                    showToast("Ses önbelleği temizlendi");
                  } catch (e) {
                    showToast(String(e), true);
                  }
                }}
                className="w-full py-3.5 md:py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm md:text-xs font-semibold text-white transition-colors"
              >
                Sadece Ses Önbelleğini Temizle ({formatBytes(cacheStats.bytes)})
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!confirmResetAll) {
                    setConfirmResetAll(true);
                    return;
                  }
                  handleResetAllData();
                }}
                className="w-full py-3.5 md:py-2.5 px-4 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-sm md:text-xs font-bold text-white transition-colors"
              >
                {confirmResetAll
                  ? "Emin misin? Silmek için tekrar dokun"
                  : "Tüm Verileri Sıfırla (Listeler, Geçmiş & Önbellek)"}
              </button>

              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="w-full py-3 md:py-2 rounded-xl text-sm md:text-xs font-medium text-th-muted hover:text-white"
              >
                Vazgeç
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL 1: YENİ ÇALMA LİSTESİ OLUŞTUR ===== */}
      {isCreateModalOpen && (
        <div
          onClick={() => setIsCreateModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-th-surface border border-white/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                <FolderPlus size={20} className="text-th-accent" />
                <span>Yeni Çalma Listesi</span>
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {trackForPlaylistModal && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                <TrackArtwork
                  track={trackForPlaylistModal}
                  className="w-10 h-10 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {trackForPlaylistModal.title}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    Oluşturulduğunda bu listeye eklenecek
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleCreatePlaylist} className="space-y-4">
              <input
                type="text"
                autoFocus
                required
                maxLength={45}
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Örn: Gece Sürüşü, Spor, Kodlama..."
                className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-th-accent"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-th-accent hover:bg-th-accent-soft text-white shadow-lg shadow-orange-500/25"
                >
                  Oluştur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL 2: ŞARKIYI ÇALMA LİSTESİNE EKLE ===== */}
      {trackForPlaylistModal && !isCreateModalOpen && (
        <div
          onClick={() => setTrackForPlaylistModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-th-surface border border-white/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <ListPlus size={19} className="text-th-accent" />
                <span>Çalma Listesine Ekle</span>
              </h3>
              <button
                onClick={() => setTrackForPlaylistModal(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
              <TrackArtwork
                track={trackForPlaylistModal}
                className="w-10 h-10 rounded-lg"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {trackForPlaylistModal.title}
                </p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {trackForPlaylistModal.artist}
                </p>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {customPlaylists.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  Henüz oluşturulmuş bir çalma listen yok.
                </p>
              ) : (
                customPlaylists.map((pl) => {
                  const alreadyIn = pl.tracks.some(
                    (t) => t.id === trackForPlaylistModal.id
                  );
                  return (
                    <button
                      key={pl.id}
                      onClick={() =>
                        handleAddTrackToPlaylist(pl.id, trackForPlaylistModal)
                      }
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] text-left transition-colors"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{pl.name}</p>
                        <p className="text-[11px] text-zinc-500">
                          {pl.tracks.length} şarkı
                        </p>
                      </div>
                      {alreadyIn ? (
                        <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                          <Check size={14} /> Eklendi
                        </span>
                      ) : (
                        <Plus size={16} className="text-th-accent" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setNewPlaylistName("");
                setIsCreateModalOpen(true);
              }}
              className="w-full py-2.5 rounded-xl bg-th-accent hover:bg-th-accent-soft text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
            >
              <Plus size={15} />
              <span>Yeni Liste Oluştur ve Ekle</span>
            </button>
          </div>
        </div>
      )}

      {/* ===== MODAL 3: SPOTIFY'DAKİ LİSTELERİMİ AKTAR ===== */}
      {isSpotifyModalOpen && (
        <div
          onClick={() => !isImportingSpotify && setIsSpotifyModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-th-surface border border-[#1DB954]/30 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Disc3 size={20} className="text-[#1DB954]" />
                <span>Spotify Listelerimi Aktar</span>
              </h3>
              <button
                disabled={isImportingSpotify}
                onClick={() => setIsSpotifyModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Spotify <strong className="text-zinc-200">çalma listesi linkini</strong>{" "}
              (<code className="text-[#1DB954]">open.spotify.com/playlist/...</code>) veya{" "}
              <strong className="text-zinc-200">Spotify profil linkini / kullanıcı adını</strong>{" "}
              yapıştır. Tüm şarkıların kapaklarıyla birlikte Mihon&apos;a aktarılır!
            </p>

            <form onSubmit={handleSpotifyImport} className="space-y-4">
              <input
                type="text"
                autoFocus
                required
                disabled={isImportingSpotify}
                value={spotifyInput}
                onChange={(e) => setSpotifyInput(e.target.value)}
                placeholder="https://open.spotify.com/playlist/... veya kullanıcı adı"
                className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#1DB954]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isImportingSpotify}
                  onClick={() => setIsSpotifyModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isImportingSpotify}
                  className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-[#1DB954] hover:bg-[#1ED760] disabled:opacity-50 text-black flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  {isImportingSpotify ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Şarkılar Eşleştiriliyor...</span>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <span>Listeyi Aktar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bildirim Toast */}
      {toastMessage && (
        <div
          className={`fixed bottom-28 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-bold shadow-2xl flex items-center gap-2 border ${
            toastMessage.isError
              ? "bg-rose-600 text-white border-rose-400"
              : "bg-th-surface/95 text-white border-white/15 backdrop-blur-xl"
          }`}
        >
          <Sparkles size={14} className="text-th-accent" />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* HTML5 Audio Motoru */}
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={() => {
          applyAudioSettings();
          setIsPlaying(true);
          tauriInvoke("set_media_playback_status", { isPlaying: true }).catch(() => {});
        }}
        onPause={() => {
          setIsPlaying(false);
          tauriInvoke("set_media_playback_status", { isPlaying: false }).catch(() => {});
          persistPlaybackState(audioRef.current?.currentTime || currentTime);
          tauriInvoke("clear_discord_presence").catch(() => {});
        }}
        onLoadedData={() => applyAudioSettings()}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setDuration(dur);
            const expected = Number(currentTrack?.duration_sec) || 0;
            if (
              currentTrack?.id &&
              expected >= 45 &&
              dur < expected * 0.72 &&
              !healedTrackIdsRef.current.has(currentTrack.id)
            ) {
              healTruncatedTrack(currentTrack, e.currentTarget.currentTime || 0);
            }
          }
          e.currentTarget.playbackRate = playbackRate;
          applyAudioSettings();
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (!isSeeking) setCurrentTime(t);
          if (Math.abs(t - lastSavedPosRef.current) >= 4) {
            lastSavedPosRef.current = t;
            persistPlaybackState(t, Date.now() - lastDiskSaveRef.current >= 30000);
          }
        }}
        onEnded={async () => {
          const expected = Number(currentTrack?.duration_sec) || 0;
          const played = audioRef.current?.currentTime || currentTime || 0;
          if (
            currentTrack?.id &&
            expected >= 45 &&
            played < expected * 0.72 &&
            !healedTrackIdsRef.current.has(currentTrack.id)
          ) {
            const healed = await healTruncatedTrack(currentTrack, played);
            if (healed) return;
          }
          if (repeatMode === "one" && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext(false);
          }
        }}
        onError={() => {
          if (queue.length > 1) {
            setTimeout(() => handleNext(false), 350);
          }
        }}
      />
    </div>
  );
}

