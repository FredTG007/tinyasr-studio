import { useMemo, useState } from "react";
import { CalendarDays, Clock3, Cpu, FileText, Gauge, Globe2 } from "lucide-react";
import type { Segment, TranscriptMeta } from "../lib/types";
import { formatSpeed, toMarkdown } from "../lib/markdown";
import { joinWords } from "../lib/text";
import { shortTime } from "../lib/timecode";
import { CopyBtn, DownloadBtn, Segmented, Toggle } from "./ui";

export function MarkdownTab({ meta, setTitle, paragraphs, onSeek, baseName }: {
  meta: TranscriptMeta; setTitle: (t: string) => void; paragraphs: Segment[][]; onSeek: (t: number) => void; baseName: string;
}) {
  const [stamps, setStamps] = useState(true);
  const [view, setView] = useState<"split" | "preview" | "source">(() => (typeof window !== "undefined" && window.innerWidth >= 1280 ? "split" : "preview"));
  const md = useMemo(() => toMarkdown(meta, paragraphs, { timestamps: stamps }), [meta, paragraphs, stamps]);

  const source = (
        <pre className="panel max-h-[64vh] overflow-auto scroll-thin p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words" data-testid="md-source">
          {md.split("\n").map((l, i) => (
            <div key={i} className={l === "---" ? "text-slate-600" : /^\w+:/.test(l) && i < 12 ? "text-violet-300" : l.startsWith("#") ? "font-semibold text-signal" : "text-slate-200"}>{l || "\u00a0"}</div>
          ))}
        </pre>
  );
  const preview = (
        <article className="panel overflow-hidden" data-testid="md-preview">
          <div className="grid grid-cols-2 gap-px border-b hairline bg-slate-500/10 sm:grid-cols-3">
            {([
              [<CalendarDays size={13} />, "Date", meta.date],
              [<Globe2 size={13} />, "Language", `${meta.language} · ${meta.languageCode}`],
              [<Clock3 size={13} />, "Duration", shortTime(meta.duration)],
              [<Cpu size={13} />, "Model", meta.model],
              [<Gauge size={13} />, "Speed", formatSpeed(meta.speed)],
            ] as const).map(([icon, k, v]) => (
              <div key={k} className={k === "Model" ? "bg-ink-900 px-4 py-3 sm:col-span-2" : "bg-ink-900 px-4 py-3"}>
                <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">{icon}{k}</div>
                <div className="mt-1 truncate font-mono text-[12.5px] text-slate-200">{v}</div>
              </div>
            ))}
          </div>
          <div className="max-h-[56vh] overflow-auto scroll-thin px-6 py-6 sm:px-10">
            <h1 className="mb-5 text-[26px] font-semibold tracking-tight text-white">{meta.title || "Untitled voice note"}</h1>
            <div className="space-y-4">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-[15.5px] leading-[1.75] text-slate-300" dir="auto">
                  {stamps && (
                    <button onClick={() => onSeek(p[0].start)}
                      className="mr-2 rounded-md bg-ink-700 px-1.5 py-0.5 align-[1px] font-mono text-[11px] text-signal hover:bg-ink-600">[{shortTime(p[0].start)}]</button>
                  )}
                  {p.map(s => joinWords(s.words)).join(" ")}
                </p>
              ))}
            </div>
          </div>
        </article>
  );

  return (
    <div className={view === "split" ? "space-y-4" : "mx-auto max-w-[980px] space-y-4"}>
      <section className="panel flex flex-wrap items-center gap-3 p-3">
        <FileText size={16} className="ml-1 text-signal" />
        <input value={meta.title} onChange={e => setTitle(e.target.value)} data-testid="md-title" aria-label="Document title"
          className="h-9 min-w-[200px] flex-1 rounded-lg border hairline bg-ink-850 px-3 text-[14px] font-medium text-white outline-none focus:border-signal/50" />
        <div className="w-44"><Toggle checked={stamps} onChange={setStamps} label="Timestamps" testId="md-timestamps" /></div>
        <Segmented size="sm" value={view} onChange={setView} options={[{ value: "split", label: "Split" }, { value: "preview", label: "Preview" }, { value: "source", label: "Markdown" }]} />
        <CopyBtn text={md} label="Copy Markdown" testId="copy-md" />
        <DownloadBtn name={`${baseName}.md`} text={md} type="text/markdown" label=".md" testId="download-md" />
      </section>

      {view === "split" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">{preview}{source}</div>
      ) : view === "source" ? source : preview}
    </div>
  );
}
