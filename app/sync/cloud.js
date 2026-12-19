// Mihon bulut eşitleme: eşleştirme kodu, şifreleme ve sunucu bağlantısı.
// (Mihon PC ve Mihon Mobil'de birebir aynı dosya.)
//
// - Eşleştirme kodu cihazda rastgele üretilir (ör. K7M2Q-9XAWB) ve sunucuya hiç gitmez.
// - Oda kimliği ve şifreleme anahtarı koddan PBKDF2 ile ayrı ayrı türetilir.
// - Gönderilen her şey AES-GCM ile şifrelenir; sunucu içeriği okuyamaz.

export const CLOUD_URL = "https://mihon-sync.mihon-sync-worker.workers.dev";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 karakter, I/O/0/1 yok
const CODE_LEN = 10;
const PBKDF2_ITERATIONS = 150000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  let out = "";
  for (const b of bytes) out += ALPHABET[b & 31];
  return out;
}

/** Kullanıcının yazdığı kodu sadeleştir: büyük harf, boşluk/tire yok. Geçersizse "". */
export function normalizeCode(input) {
  const clean = String(input || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/O/g, "0")
    .replace(/I/g, "1");
  if (clean.length !== CODE_LEN) return "";
  for (const ch of clean) if (!ALPHABET.includes(ch)) return "";
  return clean;
}

export function formatCode(code) {
  return code ? `${code.slice(0, 5)}-${code.slice(5)}` : "";
}

async function pbkdf2Bits(code, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, [
    "deriveBits",
  ]);
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: PBKDF2_ITERATIONS },
    base,
    256
  );
}

/** Koddan oda kimliği (64 hane) ve AES anahtarı türet. */
export async function deriveRoom(code) {
  const [roomBits, keyBits] = await Promise.all([
    pbkdf2Bits(code, "mihon-sync-room-v1"),
    pbkdf2Bits(code, "mihon-sync-key-v1"),
  ]);
  const roomId = [...new Uint8Array(roomBits)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const key = await crypto.subtle.importKey("raw", keyBits, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  return { roomId, key };
}

function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function fromB64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)))
  );
  const all = new Uint8Array(iv.length + ct.length);
  all.set(iv);
  all.set(ct, iv.length);
  return toB64(all);
}

export async function open(key, b64) {
  const all = fromB64(b64);
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: all.subarray(0, 12) },
    key,
    all.subarray(12)
  );
  return JSON.parse(dec.decode(pt));
}

/** Sunucu adresi. Geliştirirken `localStorage.mihon_cloud_url` ile yerel sunucuya yönlendirilebilir. */
export function cloudBase() {
  try {
    const o = localStorage.getItem("mihon_cloud_url");
    if (o && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o)) return o;
  } catch {
    /* ignore */
  }
  return CLOUD_URL;
}

export function roomSocketUrl(base, roomId, dev) {
  return `${base.replace(/^http/, "ws")}/v1/room/${roomId}/ws?dev=${dev}`;
}
