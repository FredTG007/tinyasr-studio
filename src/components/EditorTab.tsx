import { memo, useMemo, useState } from "react";
import { Check, Clock3, Cpu, Gauge, Globe2, Pencil, Search, Timer, X } from "lucide-react";
import type { Segment, Word } from "../lib/types";
import { clockTime, shortTime } from "../lib/timecode";
import { isBreak, joinWords } from "../lib/text";
import { Chip, Label, cx } from "./ui";

export interface Telemetry {
  language: string; languageCode: string; lidConfidence: number | null; lidMode: string; lidTop: { lang: string; p: number }[];
  duration: number; processingMs: number; speed: number; model: string; threads: number; tinypar: boolean; paragraphs: number; words: number;
}

/** Character ranges of every case-insensitive match of q in text. */
export function findMatches(text: string, q: string): [number, number][] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const out: [number, number][] = [];
  const t = text.toLowerCase();
  for (let i = t.indexOf(s); i >= 0; i = t.indexOf(s, i + s.length)) out.push([i, i + s.length]);
  return out;
}

export function EditorTab({ segments, time, activeSeg, onSeek, onEdit, telemetry }: {
  segments: Segment[]; time: number; activeSeg: number | null; onSeek: (t: number) => void; onEdit: (id: number, text: string) => void; telemetry: Telemetry | null;
}) {
  const [q, setQ] = useState("");
  const total = useMemo(() => segments.reduce((a, s) => a + findMatches(joinWords(s.words), q).length, 0), [segments, q]);

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
      <section className="panel min-w-0">
        <div className="flex flex-wrap items-center gap-3 border-b hairline px-4 py-3">
          <div className="text-[13px] font-semibold text-white">Transcript</div>
          <Chip>{segments.length} segments</Chip>
          <div className="ml-auto flex h-8 w-full items-center gap-2 rounded-lg border hairline bg-ink-850 px-2.5 sm:w-72">
            <Search size={13} className="text-slate-500" />
            <input data-testid="transcript-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search transcript…"
              className="w-full bg-transparent text-[12.5px] text-slate-100 outline-none placeholder:text-slate-600" />
            {q && <span data-testid="search-count" className="shrink-0 font-mono text-[11px] text-amber tnum">{total} match{total === 1 ? "" : "es"}</span>}
            {q && <button onClick={() => setQ("")} className="text-slate-500 hover:text-white" aria-label="Clear search"><X size={12} /></button>}
          </div>
        </div>
        <div className="max-h-[52vh] overflow-auto scroll-thin px-2 py-2" data-testid="transcript">
          {segments.map(s => (
            <SegmentRow key={s.id} seg={s} active={s.id === activeSeg} time={s.id === activeSeg ? time : -1} q={q} onSeek={onSeek} onEdit={onEdit} />
          ))}
        </div>
      </section>
      <TelemetryPanel t={telemetry} />
    </div>
  );
}

const SegmentRow = memo(function SegmentRow({ seg, active, time, q, onSeek, onEdit }: {
  seg: Segment; active: boolean; time: number; q: string; onSeek: (t: number) => void; onEdit: (id: number, text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const words = seg.words.filter(w => !isBreak(w));
  // char offsets of each word within joinWords(words)
  const layout = useMemo(() => {
    let off = 0;
    return words.map((w, i) => { const sp = i > 0 && !w.join ? 1 : 0; const s = off + sp; off = s + w.text.length; return { w, s, e: off, sp }; });
  }, [words]);
  const matches = useMemo(() => findMatches(joinWords(words), q), [words, q]);
  const activeWord = active ? words.findIndex((w, i) => time >= w.start && (i + 1 >= words.length || time < words[i + 1].start)) : -1;

  return (
    <div data-testid="segment" data-active={active || undefined}
      className={cx("group relative flex gap-3 rounded-lg px-3 py-2.5 transition-colors", active ? "bg-signal/[0.06]" : "hover:bg-ink-800/60", seg.paraBreak && "mt-3")}>
      {active && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded bg-signal" />}
      <button onClick={() => onSeek(seg.start)} data-testid="segment-time"
        className={cx("h-6 shrink-0 rounded-md px-1.5 font-mono text-[11.5px] tnum transition-colors", active ? "bg-signal/15 text-signal" : "bg-ink-800 text-slate-400 hover:text-white")}>
        {clockTime(seg.start)}
      </button>
      <div className="min-w-0 flex-1">
        {editing ? (
          <div>
            <textarea autoFocus value={draft} onChange={e => setDraft(e.target.value)} data-testid="segment-editor"
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onEdit(seg.id, draft); setEditing(false); } if (e.key === "Escape") setEditing(false); }}
              className="w-full resize-none rounded-md border border-signal/40 bg-ink-850 px-2 py-1.5 text-[15px] leading-relaxed text-slate-100 outline-none" rows={2} />
            <div className="mt-1 flex gap-2 text-[11px] text-slate-500">
              <button className="flex items-center gap-1 text-signal" onClick={() => { onEdit(seg.id, draft); setEditing(false); }}><Check size={12} />Save</button>
              <button className="flex items-center gap-1" onClick={() => setEditing(false)}><X size={12} />Cancel</button>
              <span className="ml-auto">Enter saves · timings re-spread over {shortTime(seg.start)}–{shortTime(seg.end)}</span>
            </div>
          </div>
        ) : (
          <p className="text-[15px] leading-relaxed text-slate-300" dir="auto">
            {layout.map(({ w, s, e, sp }, i) => (
              <span key={i}>
                {sp ? " " : ""}
                <span onClick={() => onSeek(w.start)} data-t={w.start.toFixed(2)}
                  className={cx("cursor-pointer rounded-[3px] transition-colors hover:text-white", i === activeWord && "bg-signal/25 text-white", active && i < activeWord && "text-slate-100")}>
                  <Highlighted text={w.text} start={s} end={e} matches={matches} />
                </span>
              </span>
            ))}
          </p>
        )}
      </div>
      {!editing && (
        <button onClick={() => { setDraft(joinWords(words)); setEditing(true); }} data-testid="segment-edit" aria-label="Edit segment"
          className="h-6 shrink-0 rounded-md px-1.5 text-slate-600 opacity-0 transition hover:bg-ink-700 hover:text-white group-hover:opacity-100 focus:opacity-100">
          <Pencil size={13} />
        </button>
      )}
    </div>
  );
});

function Highlighted({ text, start, end, matches }: { text: string; start: number; end: number; matches: [number, number][] }) {
  const hits = matches.filter(([a, b]) => a < end && b > start);
  if (!hits.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let cur = 0;
  hits.forEach(([a, b], k) => {
    const s = Math.max(0, a - start), e = Math.min(text.length, b - start);
    if (s > cur) parts.push(text.slice(cur, s));
    parts.push(<mark key={k} className="hit">{text.slice(s, e)}</mark>);
    cur = e;
  });
  if (cur < text.length) parts.push(text.slice(cur));
  return <>{parts}</>;
}

function TelemetryPanel({ t }: { t: Telemetry | null }) {
  if (!t) return null;
  const rows: [React.ReactNode, string, React.ReactNode][] = [
    [<Globe2 size={14} />, "Language", <span data-testid="telemetry-language">{t.language} <span className="font-mono text-slate-500">{t.languageCode}</span></span>],
    [<Clock3 size={14} />, "Audio duration", <span className="font-mono">{clockTime(t.duration)}</span>],
    [<Timer size={14} />, "Processing time", <span className="font-mono">{(t.processingMs / 1000).toFixed(2)} s</span>],
    [<Cpu size={14} />, "Model pack", <span className="font-mono text-[11.5px]">{t.model}</span>],
  ];
  return (
    <aside className="panel flex flex-col gap-4 p-4" data-testid="telemetry">
      <div>
        <Label>Realtime factor</Label>
        <div className="flex items-end gap-2">
          <Gauge size={20} className="mb-1.5 text-signal" />
          <div className="font-mono text-[34px] font-semibold leading-none text-white tnum" data-testid="telemetry-speed">{t.speed >= 10 ? Math.round(t.speed) : t.speed.toFixed(1)}x</div>
          <div className="mb-1 text-[12px] text-slate-500">realtime</div>
        </div>
        <div className="mt-1 text-[11.5px] text-slate-500">{t.threads} WASM thread{t.threads > 1 ? "s" : ""} · {t.words} words</div>
      </div>
      <div className="space-y-2.5 border-t hairline pt-3">
        {rows.map(([icon, k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="flex items-center gap-2 text-slate-500">{icon}{k}</span><span className="text-right text-slate-200">{v}</span>
          </div>
        ))}
      </div>
      <div className="border-t hairline pt-3">
        <Label>tinylid detection</Label>
        {t.lidTop.length ? (
          <div className="space-y-1.5" data-testid="lid-bars">
            {t.lidTop.slice(0, 4).map(r => (
              <div key={r.lang} className="flex items-center gap-2 text-[11.5px]">
                <span className="w-10 font-mono text-slate-400">{r.lang}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-signal/80" style={{ width: `${r.p * 100}%` }} /></div>
                <span className="w-10 text-right font-mono text-slate-300 tnum">{Math.round(r.p * 100)}%</span>
              </div>
            ))}
            <div className="pt-1 text-[11px] text-slate-500">{t.lidMode === "sure" ? "Confident verdict" : t.lidMode === "likeliest" ? "Not sure: likeliest language used" : "Fallback language"}</div>
          </div>
        ) : <div className="text-[12px] text-slate-500">{t.lidMode === "manual" ? "Skipped: language picked by hand" : "Not available"}</div>}
      </div>
      <div className="flex flex-wrap gap-1.5 border-t hairline pt-3">
        <Chip tone={t.tinypar ? "signal" : "slate"}>tinypar {t.tinypar ? "loaded" : "off"}</Chip>
        <Chip>{t.paragraphs} paragraph{t.paragraphs === 1 ? "" : "s"}</Chip>
      </div>
    </aside>
  );
}

export const wordsOf = (segs: Segment[]): Word[] => segs.flatMap(s => s.words);
