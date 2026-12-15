"use client";

// Temalar sayfası: düzen (kenar çubuğu / üst çubuk) ve renk teması seçimi.
import React from "react";
import { Check, PanelLeft, PanelTop, Play } from "lucide-react";
import { THEMES, CUSTOM_THEME_ID } from "../themes";

export default function ThemesView({
  themeId,
  customAccent,
  selectTheme,
  layoutMode,
  selectLayout,
  showLayout = true,
}) {
  return (
<section className="space-y-6">
  <div>
    <h1 className="font-display tracking-tight text-xl font-bold text-white">Temalar</h1>
    <p className="text-xs text-th-muted mt-1">
      {showLayout ? "Uygulamanın düzenini ve renklerini seç." : "Uygulamanın renklerini seç."} Seçimin kaydedilir ve hemen uygulanır.
    </p>
  </div>

  {/* Düzen seçimi (telefonda yok: orada alt sekmeler kullanılır) */}
  {showLayout && (<div className="space-y-3">
    <h2 className="text-sm font-semibold text-white">Düzen</h2>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
      {[
        { id: "sidebar", name: "Kenar Çubuğu", desc: "Menü solda, dikey liste", icon: PanelLeft },
        { id: "navbar", name: "Üst Çubuk", desc: "Menü üstte sekmeler halinde, içerik tam genişlik", icon: PanelTop },
      ].map((opt) => {
        const active = layoutMode === opt.id;
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => selectLayout(opt.id)}
            className={`text-left rounded-2xl overflow-hidden border transition-all ${
              active ? "border-th-accent ring-2 ring-th-accent/40" : "border-white/10 hover:border-white/25"
            }`}
          >
            {/* Düzen önizlemesi */}
            <div className="h-28 bg-th-bg p-2.5">
              {opt.id === "sidebar" ? (
                <div className="h-full flex gap-2">
                  <div className="w-1/4 rounded-md bg-th-surface p-1.5 space-y-1.5">
                    <div className="h-1.5 rounded-full w-3/4 bg-th-accent" />
                    <div className="h-1.5 rounded-full w-2/3 bg-th-muted/50" />
                    <div className="h-1.5 rounded-full w-2/3 bg-th-muted/50" />
                    <div className="h-1.5 rounded-full w-1/2 bg-th-muted/50" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="h-3 rounded bg-white/[0.04]" />
                    <div className="flex-1 grid grid-cols-3 gap-1.5">
                      <div className="rounded bg-th-surface2" />
                      <div className="rounded bg-th-surface2" />
                      <div className="rounded bg-th-surface2" />
                    </div>
                    <div className="h-3 rounded bg-th-surface" />
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col gap-1.5">
                  <div className="h-4 rounded-md bg-th-surface flex items-center gap-1 px-1.5">
                    <div className="w-2 h-2 rounded-sm bg-th-accent" />
                    <div className="h-1.5 w-6 rounded-full bg-th-accent/60" />
                    <div className="h-1.5 w-4 rounded-full bg-th-muted/50" />
                    <div className="h-1.5 w-4 rounded-full bg-th-muted/50" />
                    <div className="h-1.5 w-4 rounded-full bg-th-muted/50" />
                    <div className="ml-auto h-1.5 w-8 rounded-full bg-white/10" />
                  </div>
                  <div className="flex-1 grid grid-cols-4 gap-1.5">
                    <div className="rounded bg-th-surface2" />
                    <div className="rounded bg-th-surface2" />
                    <div className="rounded bg-th-surface2" />
                    <div className="rounded bg-th-surface2" />
                  </div>
                  <div className="h-3 rounded bg-th-surface" />
                </div>
              )}
            </div>
            <div className="px-3 py-2.5 flex items-center gap-2.5 bg-white/[0.03]">
              <Icon size={15} className={active ? "text-th-accent" : "text-th-muted"} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white">{opt.name}</div>
                <div className="text-[11px] text-th-muted truncate">{opt.desc}</div>
              </div>
              {active && <Check size={15} className="text-th-accent" />}
            </div>
          </button>
        );
      })}
    </div>
  </div>)}

  <h2 className="text-sm font-semibold text-white -mb-2">Renk</h2>

  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
    {THEMES.map((t) => {
      const active = themeId === t.id;
      const c = t.colors;
      return (
        <button
          key={t.id}
          type="button"
          onClick={() => selectTheme(t.id)}
          className={`group text-left rounded-2xl overflow-hidden border transition-all ${
            active
              ? "border-th-accent ring-2 ring-th-accent/40"
              : "border-white/10 hover:border-white/25"
          }`}
        >
          {/* Küçük önizleme: kenar çubuğu + içerik + oynat düğmesi */}
          <div className="h-28 flex" style={{ background: c.bg }}>
            <div className="w-1/3 p-2 space-y-1.5" style={{ background: c.surface }}>
              <div className="h-1.5 rounded-full w-3/4" style={{ background: c.accent }} />
              <div className="h-1.5 rounded-full w-2/3" style={{ background: c.muted, opacity: 0.6 }} />
              <div className="h-1.5 rounded-full w-1/2" style={{ background: c.muted, opacity: 0.6 }} />
            </div>
            <div className="flex-1 p-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="h-2 rounded-full w-2/3" style={{ background: c.fg }} />
                <div className="h-1.5 rounded-full w-1/2" style={{ background: c.fg2, opacity: 0.7 }} />
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ background: c.accent }}
                >
                  <Play size={12} fill={c.bg} color={c.bg} />
                </div>
                <div className="flex-1 h-1 rounded-full" style={{ background: c.surface2 }}>
                  <div className="h-1 rounded-full w-2/5" style={{ background: c.accent }} />
                </div>
              </div>
            </div>
          </div>
          <div className="px-3 py-2.5 flex items-center justify-between bg-white/[0.03]">
            <span className="text-sm font-semibold text-white">{t.name}</span>
            {active && <Check size={15} className="text-th-accent" />}
          </div>
        </button>
      );
    })}
  </div>

  <div
    className={`rounded-2xl border p-4 flex flex-wrap items-center gap-4 transition-all ${
      themeId === CUSTOM_THEME_ID
        ? "border-th-accent ring-2 ring-th-accent/40"
        : "border-white/10"
    }`}
  >
    <label className="relative w-12 h-12 rounded-xl overflow-hidden cursor-pointer border border-white/15 shrink-0">
      <input
        type="color"
        value={customAccent}
        onChange={(e) => selectTheme(CUSTOM_THEME_ID, e.target.value)}
        className="absolute inset-0 w-[200%] h-[200%] -translate-x-1/4 -translate-y-1/4 cursor-pointer"
        aria-label="Özel tema rengi"
      />
    </label>
    <div className="flex-1 min-w-[180px]">
      <div className="text-sm font-semibold text-white flex items-center gap-2">
        Özel Renk
        {themeId === CUSTOM_THEME_ID && <Check size={15} className="text-th-accent" />}
      </div>
      <p className="text-xs text-th-muted mt-0.5">
        Kendi rengini seç; arka plan ve yazılar bu renge göre otomatik ayarlanır.
      </p>
    </div>
    <button
      type="button"
      onClick={() => selectTheme(CUSTOM_THEME_ID, customAccent)}
      className="h-9 px-4 rounded-full bg-th-accent text-th-bg text-xs font-bold hover:opacity-90 transition-opacity"
    >
      Uygula
    </button>
  </div>
</section>
  );
}
