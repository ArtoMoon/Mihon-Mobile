"use client";

// Telefon ↔ PC eşitleme arayüzü (Mihon PC ve Mihon Mobil'de birebir aynı dosya).
// Renkler `theme` ile dışarıdan verilir; geri kalan her şey nötr beyaz/şeffaf tonlardır.

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MonitorSmartphone,
  Monitor,
  Smartphone,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RefreshCw,
  Search,
  X,
  Loader2,
  Globe,
  Copy,
  ArrowLeftRight,
  Volume2,
} from "lucide-react";
import { formatCode } from "./cloud";

function coverOf(track) {
  if (!track) return "";
  if (track.thumbnail) return track.thumbnail;
  if (track.id && track.id.length === 11 && !track.id.startsWith("sp:")) {
    return `https://i.ytimg.com/vi/${track.id}/mqdefault.jpg`;
  }
  return "";
}

/** "PC" → "PC'de", "Telefon" → "Telefonda", "GAMING-PC" → "GAMING-PC'de". */
function loc(name) {
  if (!name) return "";
  if (/telefon$/i.test(name)) return `${name}da`;
  return `${name}'de`;
}

function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function timeAgo(ts) {
  if (!ts) return "";
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 5) return "az önce";
  if (s < 60) return `${s} sn önce`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} dk önce`;
  return `${Math.round(m / 60)} sa önce`;
}

/** Karşı cihazın tahmini çalma konumu (son durumdan bu yana geçen süre eklenir). */
function peerPosition(st) {
  if (!st) return 0;
  const base = Number(st.position) || 0;
  if (!st.playing || !st.at) return base;
  const est = base + (Date.now() - st.at) / 1000;
  return st.duration ? Math.min(est, st.duration) : est;
}

export function DevicesButton({ sync, role, theme, placement = "up", transfer }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const peerPlaying = sync.peerOnline && sync.peerState?.playing;

  useEffect(() => {
    // Alt sayfa (sheet) portal içinde; kendi arka planına dokununca kapanır.
    if (!open || placement === "sheet") return;
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
  }, [open, placement]);

  const peerLabel = role === "pc" ? "telefon" : "PC";
  const title = !sync.enabled
    ? "Cihaz eşitleme kapalı"
    : sync.peerOnline
    ? `${sync.peerName || peerLabel} bağlı`
    : `${peerLabel} bağlı değil`;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={title}
        aria-label={title}
        className={`relative ${
          placement === "sheet" ? "w-11 h-11" : "p-1.5"
        } flex items-center justify-center rounded-md transition-colors ${
          sync.peerOnline ? theme.accentText : "text-white/50 hover:text-white"
        }`}
      >
        <MonitorSmartphone size={placement === "sheet" ? 20 : 15} />
        {sync.enabled && (
          <span
            className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
              peerPlaying
                ? `${theme.accentBg} animate-pulse`
                : sync.peerOnline
                ? "bg-emerald-400"
                : "bg-white/20"
            }`}
          />
        )}
      </button>

      {open &&
        (placement === "sheet" ? (
          createPortal(
          <div className="fixed inset-0 z-[100] flex items-end" onClick={() => setOpen(false)}>
            <div className="absolute inset-0 bg-black/50" />
            <div
              className={`relative w-full rounded-t-3xl ${theme.panelBg} border-t border-white/[0.08] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
              <PanelBody sync={sync} role={role} theme={theme} transfer={transfer} onClose={() => setOpen(false)} />
            </div>
          </div>,
          document.body
          )
        ) : (
          <div
            className={`absolute right-0 ${
              placement === "up" ? "bottom-full mb-3" : "top-full mt-2"
            } z-50 w-[330px] rounded-2xl ${theme.panelBg} border border-white/[0.08] shadow-2xl shadow-black/60 p-4`}
          >
            <PanelBody sync={sync} role={role} theme={theme} transfer={transfer} onClose={() => setOpen(false)} />
          </div>
        ))}
    </div>
  );
}

function PanelBody({ sync, role, theme, transfer, onClose }) {
  const PeerIcon = role === "pc" ? Smartphone : Monitor;
  const peerLabel = role === "pc" ? "Telefon" : "PC";
  const st = sync.peerState;
  const track = st?.track;
  const [hostInput, setHostInput] = useState(sync.host || "");
  const [found, setFound] = useState([]);

  useEffect(() => setHostInput(sync.host || ""), [sync.host]);

  const pos = peerPosition(st);
  const dur = Number(st?.duration) || 0;
  const pct = dur > 0 ? Math.min(100, (pos / dur) * 100) : 0;

  return (
    <div className="text-white">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[15px] font-semibold">Cihazlar</p>
          <p className="text-[11px] text-white/45">
            {role === "pc" ? "Mihon Mobil ile eşitleme" : "Mihon PC ile eşitleme"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={sync.enabled}
            onClick={() => sync.setEnabled(!sync.enabled)}
            title={sync.enabled ? "Eşitlemeyi kapat" : "Eşitlemeyi aç"}
            className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
              sync.enabled ? theme.accentBg : "bg-white/15"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                sync.enabled ? "translate-x-4" : ""
              }`}
            />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-white/45 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {!sync.enabled ? (
        <p className="text-[13px] text-white/55 py-3">
          Eşitleme kapalı. Açınca {peerLabel.toLowerCase()} ile çalan şarkı ve çalma listeleri
          paylaşılır.
        </p>
      ) : (
        <>
          {/* Karşı cihaz */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
            <div className="flex items-center gap-2 mb-2">
              <PeerIcon size={14} className={sync.peerOnline ? theme.accentText : "text-white/40"} />
              <span className="text-[13px] font-medium truncate">
                {sync.peerName || peerLabel}
              </span>
              <span
                className={`ml-auto text-[11px] ${
                  sync.peerOnline ? "text-emerald-400" : "text-white/40"
                }`}
              >
                {sync.peerOnline
                  ? sync.via === "cloud"
                    ? "Bağlı · internet"
                    : "Bağlı · aynı ağ"
                  : "Bağlı değil"}
              </span>
            </div>

            {sync.peerOnline ? (
              track ? (
                <>
                  <div className="flex items-center gap-3">
                    {coverOf(track) ? (
                      <img
                        src={coverOf(track)}
                        alt=""
                        className="w-12 h-12 rounded-lg object-cover bg-white/5 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-white/5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold truncate">{track.title}</p>
                      <p className="text-[12px] text-white/50 truncate">{track.artist}</p>
                      <p className={`text-[11px] mt-0.5 ${st.playing ? theme.accentText : "text-white/40"}`}>
                        {st.playing ? `${loc(peerLabel)} çalıyor` : "Duraklatıldı"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 text-[10px] text-white/40 tabular-nums">
                    <span>{fmt(pos)}</span>
                    <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full ${theme.accentBg}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span>{fmt(dur)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => sync.sendCommand("prev")}
                      aria-label={`${loc(peerLabel)} önceki şarkı`}
                      className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white active:bg-white/10"
                    >
                      <SkipBack size={18} className="fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => sync.sendCommand(st.playing ? "pause" : "play")}
                      aria-label={st.playing ? `${loc(peerLabel)} durdur` : `${loc(peerLabel)} çal`}
                      className="w-11 h-11 flex items-center justify-center rounded-full bg-white text-black"
                    >
                      {st.playing ? (
                        <Pause size={18} className="fill-current" />
                      ) : (
                        <Play size={18} className="fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => sync.sendCommand("next")}
                      aria-label={`${loc(peerLabel)} sonraki şarkı`}
                      className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white active:bg-white/10"
                    >
                      <SkipForward size={18} className="fill-current" />
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-[12px] text-white/45">{loc(peerLabel)} şu an şarkı yok.</p>
              )
            ) : role === "pc" ? (
              <div className="text-[12px] text-white/50 space-y-1">
                <p>Telefonda Mihon Mobil'i bu PC ile aynı Wi-Fi ağında aç; kendiliğinden bağlanır.</p>
                {sync.selfInfo?.addresses?.length > 0 && (
                  <p>
                    Bulamazsa telefonda şu adresi gir:{" "}
                    <span className="font-mono text-white/80">{sync.selfInfo.addresses[0]}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[12px] text-white/50">
                  PC'de Mihon açık ve aynı Wi-Fi'da olmalı. Bulunamazsa PC'nin adresini gir
                  (PC'deki Cihazlar panelinde yazar).
                </p>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sync.setHost(hostInput);
                  }}
                >
                  <input
                    value={hostInput}
                    onChange={(e) => setHostInput(e.target.value)}
                    placeholder="192.168.1.100"
                    inputMode="decimal"
                    className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-white/[0.06] border border-white/[0.08] text-[14px] font-mono focus:outline-none"
                  />
                  <button
                    type="submit"
                    className={`h-10 px-3 rounded-lg text-[13px] font-semibold text-white ${theme.accentBg}`}
                  >
                    Bağlan
                  </button>
                </form>
                <button
                  type="button"
                  disabled={sync.isDiscovering}
                  onClick={async () => setFound(await sync.discover())}
                  className="w-full h-10 rounded-lg bg-white/[0.06] text-[13px] flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {sync.isDiscovering ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Search size={14} />
                  )}
                  Ağda PC ara
                </button>
                {found.length > 0 && (
                  <div className="space-y-1">
                    {found.map((f) => (
                      <button
                        key={f.host}
                        type="button"
                        onClick={() => sync.setHost(f.host)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.04] text-left text-[13px]"
                      >
                        <Monitor size={14} />
                        <span className="truncate">{f.name}</span>
                        <span className="ml-auto font-mono text-[11px] text-white/45">{f.host}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {sync.peerOnline && (
            <PlaybackTarget sync={sync} role={role} theme={theme} transfer={transfer} />
          )}

          <CloudSection sync={sync} role={role} theme={theme} />

          {/* Çalma listesi eşitleme */}
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              disabled={!sync.peerOnline}
              onClick={sync.syncPlaylistsNow}
              className="flex-1 h-10 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-[13px] font-medium flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <RefreshCw size={14} />
              Çalma listelerini eşitle
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-white/40">
            Listeler bağlanınca ve her değişiklikte kendiliğinden eşitlenir.
            {sync.lastSyncAt ? ` Son eşitleme: ${timeAgo(sync.lastSyncAt)}.` : ""}
          </p>
        </>
      )}
    </div>
  );
}

/** Çalma cihazı seçimi + çalanı cihazlar arasında aktarma. */
function PlaybackTarget({ sync, role, theme, transfer }) {
  const here = role === "pc" ? "Bu PC" : "Bu telefon";
  const peer = role === "pc" ? "Telefon" : "PC";
  const HereIcon = role === "pc" ? Monitor : Smartphone;
  const PeerIcon = role === "pc" ? Smartphone : Monitor;
  const opt = (value, label, Icon) => (
    <button
      type="button"
      onClick={() => sync.setTarget(value)}
      aria-pressed={sync.target === value}
      className={`flex-1 h-10 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 transition-colors ${
        sync.target === value ? `${theme.accentBg} text-white` : "bg-white/[0.05] text-white/65"
      }`}
    >
      <Icon size={14} />
      {label}
    </button>
  );
  return (
    <div className="mt-3">
      <p className="text-[11px] uppercase tracking-wider text-white/40 mb-1.5">Çalma cihazı</p>
      <div className="flex gap-2">
        {opt("local", here, HereIcon)}
        {opt("peer", peer, PeerIcon)}
      </div>
      <p className="mt-1.5 text-[11px] text-white/40">
        {sync.target === "peer"
          ? `Seçtiğin şarkılar ve tüm tuşlar ${peer.toLowerCase() === "pc" ? "PC'yi" : "telefonu"} yönetir; bu cihaz kumanda olur.`
          : "Şarkılar bu cihazda çalar."}
      </p>
      {transfer && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!transfer.hasLocalTrack}
            onClick={() => transfer.toPeer()}
            title={`Bu cihazda çalanı ${peer === "PC" ? "PC'ye" : "telefona"} aktar`}
            className="h-10 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-[12px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-35"
          >
            <ArrowLeftRight size={13} />
            {peer === "PC" ? "PC'ye aktar" : "Telefona aktar"}
          </button>
          <button
            type="button"
            disabled={!sync.peerState?.track}
            onClick={() => transfer.here()}
            title={`${peer === "PC" ? "PC'de" : "Telefonda"} çalanı bu cihaza al`}
            className="h-10 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-[12px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-35"
          >
            <ArrowLeftRight size={13} />
            Buraya al
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Karşı cihaz çalma cihazı seçiliyken gösterilen kumanda şeridi
 * (telefonda mini oynatıcının yerine, PC'de alt çubuğun üstünde).
 */
export function RemoteBar({ sync, role, theme, transfer, className = "" }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!sync.remoteActive || !sync.peerState?.playing) return;
    const iv = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(iv);
  }, [sync.remoteActive, sync.peerState?.playing]);
  if (!sync.remoteActive) return null;

  const peer = sync.peerName || (role === "pc" ? "Telefon" : "PC");
  const st = sync.peerState;
  const t = st?.track;
  const pos = peerPosition(st);
  const dur = Number(st?.duration) || 0;
  const pct = dur > 0 ? Math.min(100, (pos / dur) * 100) : 0;
  const PeerIcon = role === "pc" ? Smartphone : Monitor;

  // Dış kutu konumu belirler (PC'de alt çubuğun üstünde yüzer); iç kutu şeridin kendisi.
  return (
    <div className={className}>
    <div
      className={`relative flex items-center gap-2 p-2 rounded-2xl border border-white/[0.08] ${theme.panelBg} overflow-hidden text-white`}
    >
      {coverOf(t) ? (
        <img src={coverOf(t)} alt="" className="w-10 h-10 rounded-lg object-cover bg-white/5 shrink-0" />
      ) : (
        <div className="w-10 h-10 rounded-lg bg-white/5 shrink-0 flex items-center justify-center">
          <PeerIcon size={16} className="text-white/40" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate">{t?.title || `${loc(peer)} şarkı yok`}</p>
        <p className={`text-[11px] truncate flex items-center gap-1 ${theme.accentText}`}>
          <Volume2 size={11} className="shrink-0" />
          {t ? `${loc(peer)} ${st?.playing ? "çalıyor" : "duraklatıldı"} · ${t.artist || ""}` : `Kumanda: ${peer}`}
        </p>
      </div>
      <button
        type="button"
        onClick={() => sync.sendCommand("prev")}
        aria-label={`${loc(peer)} önceki`}
        className="w-9 h-11 flex items-center justify-center text-white/70 shrink-0"
      >
        <SkipBack size={17} className="fill-current" />
      </button>
      <button
        type="button"
        onClick={() => sync.sendCommand(st?.playing ? "pause" : "play")}
        aria-label={st?.playing ? `${loc(peer)} durdur` : `${loc(peer)} çal`}
        className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shrink-0"
      >
        {st?.playing ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
      </button>
      <button
        type="button"
        onClick={() => sync.sendCommand("next")}
        aria-label={`${loc(peer)} sonraki`}
        className="w-9 h-11 flex items-center justify-center text-white/70 shrink-0"
      >
        <SkipForward size={17} className="fill-current" />
      </button>
      <button
        type="button"
        onClick={() => (t && transfer ? transfer.here() : sync.setTarget("local"))}
        title={t ? "Buraya al" : "Bu cihaza dön"}
        aria-label={t ? "Çalanı bu cihaza al" : "Bu cihaza dön"}
        className="h-9 px-2.5 rounded-lg bg-white/10 text-[11px] font-semibold shrink-0"
      >
        {t ? "Buraya al" : "Buraya dön"}
      </button>
      <div className="absolute left-3 right-3 bottom-0 h-0.5 bg-white/10" aria-hidden="true">
        <div className={`h-full ${theme.accentBg}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
    </div>
  );
}

/** Karşı cihaz bağlıyken mini oynatıcının üstünde: "Bu telefonda çalıyor · PC'de çal". */
export function DeviceChip({ sync, role, theme, transfer, className = "" }) {
  if (!sync.peerOnline || sync.remoteActive) return null;
  const here = role === "pc" ? "bu PC'de" : "bu telefonda";
  const peer = role === "pc" ? "Telefon" : "PC";
  const PeerIcon = role === "pc" ? Smartphone : Monitor;
  return (
    <div className={`flex items-center gap-2 px-1 text-[12px] ${className}`}>
      <span className="text-white/45 truncate">Çalma cihazı: {here}</span>
      <button
        type="button"
        onClick={() => transfer?.toPeer({ onlyIfPlaying: true })}
        className={`ml-auto shrink-0 h-7 px-2.5 rounded-full flex items-center gap-1.5 font-semibold bg-white/[0.07] ${theme.accentText}`}
      >
        <PeerIcon size={12} />
        {peer === "PC" ? "PC'de çal" : "Telefonda çal"}
      </button>
    </div>
  );
}

/** Farklı ağlardayken eşleştirme koduyla bulut üzerinden eşitleme. */
function CloudSection({ sync, role, theme }) {
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const peerLabel = role === "pc" ? "Telefon" : "PC";

  if (!sync.cloudCode) {
    return (
      <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
        <div className="flex items-center gap-2 mb-1.5">
          <Globe size={14} className="text-white/50" />
          <span className="text-[13px] font-medium">İnternet üzerinden</span>
        </div>
        <p className="text-[12px] text-white/50 mb-2.5">
          Farklı ağlardayken de (ör. telefon mobil veride) eşitlemek için iki cihazı bir kodla
          eşleştir. Veriler şifreli gider; kodu bilmeyen kimse göremez.
        </p>
        <button
          type="button"
          onClick={() => sync.createCloudCode()}
          className={`w-full h-10 rounded-lg text-[13px] font-semibold text-white ${theme.accentBg}`}
        >
          Eşleştirme kodu oluştur
        </button>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (sync.setCloudCode(input)) {
              setInput("");
              setError("");
            } else {
              setError("Kod 10 karakter olmalı (ör. K7M2Q-9XAWB).");
            }
          }}
        >
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError("");
            }}
            placeholder="Kodu gir"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-white/[0.06] border border-white/[0.08] text-[14px] font-mono uppercase tracking-wider focus:outline-none"
          />
          <button type="submit" className="h-10 px-3 rounded-lg bg-white/[0.1] text-[13px] font-medium">
            Eşleştir
          </button>
        </form>
        {error && <p className="mt-1.5 text-[11px] text-red-300">{error}</p>}
      </div>
    );
  }

  const status =
    sync.cloudStatus !== "online"
      ? "Sunucuya bağlanıyor…"
      : sync.cloudPeerOnline
      ? `${peerLabel} internetten bağlı`
      : `Sunucuya bağlı · ${peerLabel.toLowerCase()} bekleniyor`;

  return (
    <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
      <div className="flex items-center gap-2 mb-2">
        <Globe size={14} className={sync.cloudPeerOnline ? theme.accentText : "text-white/50"} />
        <span className="text-[13px] font-medium">İnternet üzerinden</span>
        <span
          className={`ml-auto w-1.5 h-1.5 rounded-full ${
            sync.cloudStatus !== "online"
              ? "bg-amber-400 animate-pulse"
              : sync.cloudPeerOnline
              ? "bg-emerald-400"
              : "bg-white/30"
          }`}
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1 font-mono text-[18px] tracking-[0.12em] select-all">
          {formatCode(sync.cloudCode)}
        </span>
        <button
          type="button"
          title="Kodu kopyala"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(formatCode(sync.cloudCode));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* ignore */
            }
          }}
          className="p-2 rounded-lg text-white/60 hover:text-white active:bg-white/10"
        >
          {copied ? <span className="text-[11px]">Kopyalandı</span> : <Copy size={14} />}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-white/45">{status}</p>
      <p className="mt-1 text-[11px] text-white/35">
        Bu kodu {role === "pc" ? "telefondaki" : "PC'deki"} Mihon'da Cihazlar → "Kodu gir" alanına yaz.
      </p>
      <button
        type="button"
        onClick={() => {
          if (window.confirm("Bu cihazın internet eşleştirmesi kaldırılsın mı?")) sync.clearCloudCode();
        }}
        className="mt-2 text-[12px] text-white/45 hover:text-white underline underline-offset-2"
      >
        Eşleştirmeyi kaldır
      </button>
    </div>
  );
}

/** İki cihaz aynı anda çalıyorsa çıkan uyarı şeridi. */
export function BothPlayingBanner({ sync, role, theme, onPauseHere, className = "" }) {
  if (!sync.bothPlaying) return null;
  const peer = sync.peerName || (role === "pc" ? "Telefon" : "PC");
  const here = role === "pc" ? "PC" : "Telefon";
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border border-white/[0.08] ${theme.panelBg} px-3 py-2 text-[12px] text-white ${className}`}
    >
      <MonitorSmartphone size={15} className={`${theme.accentText} shrink-0`} />
      <span className="min-w-0 flex-1 truncate">
        Hem {here === "PC" ? "bu PC'de" : "telefonda"} hem <b>{peer}</b> cihazında çalıyor
      </span>
      <button
        type="button"
        onClick={() => sync.sendCommand("pause")}
        className={`shrink-0 h-8 px-2.5 rounded-lg font-semibold text-white ${theme.accentBg}`}
      >
        {loc(peer)} durdur
      </button>
      <button
        type="button"
        onClick={onPauseHere}
        className="shrink-0 h-8 px-2.5 rounded-lg bg-white/10 font-medium"
      >
        Burada durdur
      </button>
    </div>
  );
}
