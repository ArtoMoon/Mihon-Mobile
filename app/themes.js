// ==========================================================
// Mihon — renk temaları
// Renkler CSS değişkenleri (RGB kanalları) olarak uygulanır; Tailwind'deki `th-*`
// renkleri bunları okur (ör. `bg-th-accent/20`).
// ==========================================================

export const THEME_TOKENS = [
  "accent",
  "accent-soft",
  "accent-pale",
  "fg",
  "fg2",
  "muted",
  "muted2",
  "bg",
  "surface",
  "surface2",
];

export const THEMES = [
  {
    id: "midnight",
    name: "Gece Moru",
    colors: {
      accent: "#a78bfa", "accent-soft": "#c4b5fd", "accent-pale": "#e9d5ff",
      fg: "#f6f4fb", fg2: "#d4cfe3", muted: "#9890ad", muted2: "#8f88a6",
      bg: "#09070f", surface: "#110d1b", surface2: "#18112b",
    },
  },
  {
    id: "ocean",
    name: "Okyanus",
    colors: {
      accent: "#60a5fa", "accent-soft": "#93c5fd", "accent-pale": "#dbeafe",
      fg: "#f3f6fb", fg2: "#cfd8e6", muted: "#8c9ab0", muted2: "#8391a8",
      bg: "#060a12", surface: "#0c1320", surface2: "#111b2e",
    },
  },
  {
    id: "turquoise",
    name: "Turkuaz",
    colors: {
      accent: "#22d3ee", "accent-soft": "#67e8f9", "accent-pale": "#cffafe",
      fg: "#f2fafb", fg2: "#cbe2e6", muted: "#89a5aa", muted2: "#809ca1",
      bg: "#050b0d", surface: "#0a171a", surface2: "#0f2125",
    },
  },
  {
    id: "emerald",
    name: "Zümrüt",
    colors: {
      accent: "#34d399", "accent-soft": "#6ee7b7", "accent-pale": "#d1fae5",
      fg: "#f2faf6", fg2: "#cde3d8", muted: "#8aa89a", muted2: "#819f91",
      bg: "#050b09", surface: "#0b1612", surface2: "#10211a",
    },
  },
  {
    id: "gold",
    name: "Altın",
    colors: {
      accent: "#facc15", "accent-soft": "#fde047", "accent-pale": "#fef9c3",
      fg: "#fbf9f1", fg2: "#e6e0c9", muted: "#aaa38a", muted2: "#a09981",
      bg: "#0c0a05", surface: "#17140a", surface2: "#211c0e",
    },
  },
  {
    id: "sunset",
    name: "Gün Batımı",
    colors: {
      accent: "#fb923c", "accent-soft": "#fdba74", "accent-pale": "#ffedd5",
      fg: "#fbf6f2", fg2: "#e6d6cb", muted: "#ad9a8c", muted2: "#a39183",
      bg: "#0e0806", surface: "#1a100b", surface2: "#24160f",
    },
  },
  {
    id: "crimson",
    name: "Kızıl",
    colors: {
      accent: "#f87171", "accent-soft": "#fca5a5", "accent-pale": "#fee2e2",
      fg: "#fbf3f3", fg2: "#e6cfcf", muted: "#ad8f8f", muted2: "#a38686",
      bg: "#0e0606", surface: "#1a0b0b", surface2: "#251010",
    },
  },
  {
    id: "rose",
    name: "Gül",
    colors: {
      accent: "#f472b6", "accent-soft": "#f9a8d4", "accent-pale": "#fce7f3",
      fg: "#fbf3f7", fg2: "#e6cfdb", muted: "#ad8d9e", muted2: "#a38595",
      bg: "#0f060b", surface: "#1b0c14", surface2: "#26111c",
    },
  },
  {
    id: "amoled",
    name: "Simsiyah",
    colors: {
      accent: "#e5e5e5", "accent-soft": "#f5f5f5", "accent-pale": "#fafafa",
      fg: "#f5f5f5", fg2: "#d4d4d4", muted: "#a3a3a3", muted2: "#8f8f8f",
      bg: "#000000", surface: "#0d0d0d", surface2: "#171717",
    },
  },
];

export const DEFAULT_THEME_ID = "midnight";
export const CUSTOM_THEME_ID = "custom";
const STORAGE_KEY = "mihon_theme";

function hexToRgb(hex) {
  const h = String(hex || "").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  if (!/^[0-9a-fA-F]{6}$/.test(full) || Number.isNaN(n)) return [167, 139, 250];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

function toHex(rgb) {
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Tek bir vurgu renginden tam bir koyu tema üretir (özel tema). */
export function buildCustomTheme(accentHex) {
  const a = hexToRgb(accentHex);
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  const grey = [150, 150, 160];
  return {
    id: CUSTOM_THEME_ID,
    name: "Özel",
    colors: {
      accent: toHex(a),
      "accent-soft": toHex(mix(a, white, 0.35)),
      "accent-pale": toHex(mix(a, white, 0.8)),
      fg: toHex(mix(white, a, 0.04)),
      fg2: toHex(mix([212, 210, 220], a, 0.1)),
      muted: toHex(mix(grey, a, 0.12)),
      muted2: toHex(mix([140, 140, 150], a, 0.12)),
      bg: toHex(mix(black, a, 0.04)),
      surface: toHex(mix(black, a, 0.09)),
      surface2: toHex(mix(black, a, 0.14)),
    },
  };
}

export function resolveTheme(saved) {
  if (saved?.id === CUSTOM_THEME_ID && saved.accent) return buildCustomTheme(saved.accent);
  return THEMES.find((t) => t.id === saved?.id) || THEMES[0];
}

export function loadSavedTheme() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

/** Seçimi ve (açılışta hemen uygulanabilmesi için) hesaplanmış renkleri saklar. */
export function saveTheme(theme, accent) {
  const saved = { id: theme.id, accent: accent || null, colors: theme.colors };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* yok say */
  }
}

/** Temanın renklerini kök elemana CSS değişkeni olarak uygular. */
export function applyTheme(theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const token of THEME_TOKENS) {
    const [r, g, b] = hexToRgb(theme.colors[token]);
    root.style.setProperty(`--th-${token}`, `${r} ${g} ${b}`);
  }
}

/**
 * Sayfa çizilmeden önce kayıtlı temayı uygulayan küçük betik (renk sıçramasını önler).
 * layout.jsx içinde satır içi çalıştırılır; kayıtta temanın hesaplanmış renkleri de tutulur.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{
var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"null");
var c=s&&s.colors;if(!c)return;var r=document.documentElement;
for(var k in c){var h=String(c[k]).replace("#","");if(!/^[0-9a-fA-F]{6}$/.test(h))continue;
var n=parseInt(h,16);r.style.setProperty("--th-"+k,((n>>16)&255)+" "+((n>>8)&255)+" "+(n&255));}
}catch(e){}})();`;
