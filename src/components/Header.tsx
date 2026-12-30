import { useEffect, useRef, useState } from "react";
import { Cpu, Database, HardDrive, ShieldCheck, Trash2, X } from "lucide-react";
import { clearCache, listCached, type CachedEntry } from "../engine/modelCache";
import type { EngineInfo } from "../engine/engine";
import { Btn, cx, fmtMB } from "./ui";

export function Header({ info, engineState, cacheTick, onCleared }: { info: EngineInfo; engineState: "booting" | "ready" | "error"; cacheTick: number; onCleared: () => void }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<CachedEntry[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { listCached().then(setEntries); }, [cacheTick, open]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const total = entries.reduce((a, e) => a + e.bytes, 0);
  const packs = entries.filter(e => e.name.includes(".tzf")).length;

  return (
    <header className="sticky top-0 z-30 border-b hairline bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 lg:px-6">
        <div className="flex items-center gap-2.5">
          <Logo />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight text-white">TinyASR <span className="text-signal">Studio</span></div>
            <div className="hidden text-[11px] text-slate-500 sm:block">In-browser subtitles & voice notes</div>
          </div>
        </div>

        <div data-testid="privacy-badge" className="order-3 flex w-full items-center gap-2 rounded-full border border-signal/25 bg-signal/[0.07] px-3 py-1 text-[12px] font-medium text-signal sm:order-none sm:w-auto">
          <ShieldCheck size={14} className="shrink-0" />
          <span>Audio never leaves your device · $0 API cost</span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div data-testid="runtime-indicator" className="flex items-center gap-2 rounded-lg border hairline bg-ink-900 px-2.5 py-1 text-[11.5px] tnum text-slate-400">
            <span className={cx("h-1.5 w-1.5 rounded-full", engineState === "ready" ? "bg-signal shadow-[0_0_8px_#5eead4]" : engineState === "error" ? "bg-rec" : "animate-pulse bg-amber")} />
            <Cpu size={13} className="text-slate-500" />
            <span className="text-slate-300">WASM</span>
            <span>{engineState === "ready" ? `${info.threads} thread${info.threads > 1 ? "s" : ""}` : engineState === "error" ? "error" : "booting"}</span>
            <span className="hidden text-slate-600 md:inline">·</span>
            <span className="hidden md:inline">{info.isolated ? "isolated" : "single-thread fallback"}</span>
            <span className="hidden text-slate-600 lg:inline">·</span>
            <span className="hidden lg:inline">SIMD {info.simd}</span>
          </div>
          <div className="relative" ref={ref}>
            <Btn size="sm" data-testid="cache-button" onClick={() => setOpen(o => !o)} aria-expanded={open}>
              <Database size={14} />
              <span className="tnum">{packs ? `${packs} cached` : "Cache"}</span>
              <span className="hidden text-slate-500 sm:inline tnum">{fmtMB(total)}</span>
            </Btn>
            {open && (
              <div data-testid="cache-popover" className="absolute right-0 top-10 w-[320px] rounded-xl border hairline bg-ink-850 p-3 shadow-2xl shadow-black/60">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-white"><HardDrive size={14} className="text-signal" />Model cache</div>
                  <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-white" aria-label="Close"><X size={14} /></button>
                </div>
                <p className="mb-2 text-[11.5px] leading-snug text-slate-500">Model packs are stored in your browser's Cache API (gzip), so repeat runs start instantly and offline.</p>
                <div className="max-h-56 space-y-1 overflow-auto scroll-thin">
                  {entries.length === 0 && <div className="rounded-lg border hairline px-3 py-4 text-center text-[12px] text-slate-500">Nothing cached yet</div>}
                  {entries.map(e => (
                    <div key={e.url} className="flex items-center justify-between rounded-md bg-ink-800 px-2.5 py-1.5 text-[12px]">
                      <span className="truncate font-mono text-slate-300">{e.name}</span>
                      <span className="ml-3 shrink-0 font-mono text-slate-500 tnum">{fmtMB(e.bytes)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between border-t hairline pt-3">
                  <span className="text-[12px] text-slate-400 tnum">Total <span className="font-mono text-white">{fmtMB(total)}</span></span>
                  <Btn size="sm" variant="ghost" disabled={!entries.length} onClick={async () => { await clearCache(); setEntries([]); onCleared(); }}>
                    <Trash2 size={13} />Clear cache
                  </Btn>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <div className="grid h-8 w-8 place-items-center rounded-lg border border-signal/25 bg-gradient-to-b from-ink-700 to-ink-900">
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-signal" fill="currentColor">
        <rect x="2" y="9" width="2.4" height="6" rx="1.2" /><rect x="6.5" y="5" width="2.4" height="14" rx="1.2" /><rect x="11" y="2" width="2.4" height="20" rx="1.2" />
        <rect x="15.5" y="6" width="2.4" height="12" rx="1.2" /><rect x="20" y="10" width="2" height="4" rx="1" />
      </svg>
    </div>
  );
}
