"use client";

// Dünya Müzik Türleri sayfası: 15 bölgede 251 tür, denenen türler işaretlenir.
import React from "react";
import { AudioLines, Check, Dices, Globe, Loader2, Play, Search, X } from "lucide-react";
import { GENRE_REGIONS, ALL_GENRES } from "../genres";

export default function GenresView({
  currentTrack,
  genreFilter,
  setGenreFilter,
  genreNow,
  setGenreNow,
  genreRegion,
  setGenreRegion,
  playGenre,
  playRandomGenre,
  playTrackAtIndex,
  triedGenres,
}) {
  const q = genreFilter.trim().toLocaleLowerCase("tr");
  const regions = GENRE_REGIONS.filter((reg) => genreRegion === "all" || reg.id === genreRegion)
    .map((reg) => ({
      ...reg,
      genres: q ? reg.genres.filter((g) => g.name.toLocaleLowerCase("tr").includes(q)) : reg.genres,
    }))
    .filter((reg) => reg.genres.length > 0);
  const triedPct = Math.round((triedGenres.size / ALL_GENRES.length) * 100);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display tracking-tight text-xl font-bold text-white flex items-center gap-2">
            <Globe size={20} className="text-th-accent" />
            Dünya Müzik Türleri
          </h1>
          <p className="text-xs text-th-muted mt-1">
            {ALL_GENRES.length} tür, {GENRE_REGIONS.length} bölge. Bir türe tıkla, hemen çalmaya başlasın.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-44">
            <div className="flex justify-between text-[11px] text-th-muted mb-1">
              <span>Denenen</span>
              <span className="text-white font-semibold tabular-nums">
                {triedGenres.size}/{ALL_GENRES.length}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div className="h-full rounded-full bg-th-accent transition-all" style={{ width: `${triedPct}%` }} />
            </div>
          </div>
          <button
            type="button"
            onClick={playRandomGenre}
            className="h-9 px-4 rounded-full bg-th-accent text-th-bg text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            title="Henüz denemediğin rastgele bir tür çal"
          >
            <Dices size={15} />
            Rastgele Tür
          </button>
        </div>
      </div>

      {/* Şu an denenen tür */}
      {genreNow && (
        <div className="rounded-2xl border border-th-accent/30 bg-th-accent/[0.06] p-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.08em] text-th-accent-soft font-semibold">Şimdi deniyorsun</div>
              <div className="text-lg font-bold text-white truncate">{genreNow.genre.name}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={playRandomGenre}
                className="h-8 px-3 rounded-full border border-white/15 text-xs font-semibold text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5"
              >
                <Dices size={13} />
                Başka Tür
              </button>
              <button
                type="button"
                onClick={() => setGenreNow(null)}
                className="w-8 h-8 rounded-full text-th-muted hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
                title="Kapat"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          {genreNow.loading ? (
            <div className="py-4 flex items-center gap-2 text-sm text-th-muted">
              <Loader2 size={16} className="animate-spin text-th-accent" />
              Şarkılar aranıyor...
            </div>
          ) : genreNow.error ? (
            <div className="py-2 text-sm text-rose-300">{genreNow.error}</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-1">
              {genreNow.tracks.slice(0, 10).map((t, i) => {
                const isCurrent = currentTrack?.id === t.id;
                return (
                  <button
                    key={`${t.id}_${i}`}
                    type="button"
                    onClick={() => playTrackAtIndex(genreNow.tracks, i)}
                    className={`flex items-center gap-3 px-2 py-1.5 rounded-lg text-left transition-colors ${
                      isCurrent ? "bg-th-accent/15" : "hover:bg-white/[0.05]"
                    }`}
                  >
                    <span className={`w-5 text-center text-xs tabular-nums ${isCurrent ? "text-th-accent" : "text-th-muted2"}`}>
                      {isCurrent ? <AudioLines size={13} className="inline" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className={`text-[13px] font-semibold truncate ${isCurrent ? "text-th-accent" : "text-white"}`}>{t.title}</div>
                      <div className="text-[11px] text-th-muted truncate">{t.artist}</div>
                    </div>
                    <span className="text-[11px] text-th-muted2 tabular-nums">{t.duration}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Bölge filtresi + arama */}
      <div className="flex flex-wrap items-center gap-2">
        {[{ id: "all", name: "Tümü", hue: null }, ...GENRE_REGIONS].map((reg) => (
          <button
            key={reg.id}
            type="button"
            onClick={() => setGenreRegion(reg.id)}
            className={`h-8 px-3 rounded-full text-xs font-semibold border transition-colors ${
              genreRegion === reg.id
                ? "bg-th-accent/20 border-th-accent/50 text-white"
                : "border-white/10 text-th-muted hover:text-white hover:border-white/25"
            }`}
          >
            {reg.name}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 h-8 px-3 rounded-full bg-white/[0.04] border border-white/[0.065] focus-within:border-th-accent/40 w-56">
          <Search size={13} className="text-th-muted shrink-0" />
          <input
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            placeholder="Tür ara..."
            className="w-full bg-transparent text-xs text-th-fg placeholder:text-th-muted2 focus:outline-none"
          />
        </div>
      </div>

      {regions.length === 0 && (
        <div className="py-16 text-center text-sm text-th-muted">“{genreFilter}” ile eşleşen tür yok</div>
      )}

      {regions.map((reg) => {
        const tried = reg.genres.filter((g) => triedGenres.has(g.id)).length;
        return (
          <div key={reg.id} className="space-y-3">
            <div className="flex items-baseline gap-2">
              <h2 className="text-base font-semibold text-white">{reg.name}</h2>
              <span className="text-[11px] text-th-muted2 tabular-nums">
                {tried}/{reg.genres.length} denendi
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5">
              {reg.genres.map((g, gi) => {
                const isTried = triedGenres.has(g.id);
                const isNow = genreNow?.genre?.id === g.id;
                const hue = (reg.hue + gi * 9) % 360;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => playGenre(g)}
                    className={`group relative h-16 rounded-xl px-3 text-left overflow-hidden border transition-all hover:-translate-y-0.5 ${
                      isNow ? "border-white/60 ring-2 ring-white/30" : "border-white/[0.08] hover:border-white/25"
                    }`}
                    style={{
                      background: `linear-gradient(135deg, hsl(${hue} 70% 45% / 0.55), hsl(${(hue + 40) % 360} 60% 25% / 0.35))`,
                    }}
                  >
                    <span className="relative z-10 block text-[13px] font-bold text-white leading-tight pr-5">
                      {g.name}
                    </span>
                    {isTried && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white/90 text-black flex items-center justify-center" title="Denendi">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      {isNow && genreNow?.loading ? <Loader2 size={13} className="animate-spin" /> : <Play size={12} fill="currentColor" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
