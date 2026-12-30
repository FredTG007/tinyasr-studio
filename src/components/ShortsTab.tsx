import { useEffect, useMemo, useRef, useState } from "react";
import { Captions, FileCode2, Smartphone } from "lucide-react";
import type { Cue } from "../lib/types";
import { cueAt, wrapWords } from "../lib/cues";
import { toSRT, toVTT } from "../lib/subtitles";
import { Transport } from "./Transport";
import { CopyBtn, DownloadBtn, Label, Segmented, Toggle, cx } from "./ui";

export type CaptionStyle = "kinetic" | "broadcast" | "pill";
export interface CueSettings { maxChars: number; maxLines: number; style: CaptionStyle; activeWord: boolean; backdrop: string; }

export const BACKDROPS = [
  { id: "obsidian", label: "Obsidian", css: "radial-gradient(120% 80% at 50% 0%, #1b2430 0%, #0a0d12 60%, #050608 100%)" },
  { id: "aurora", label: "Aurora", css: "radial-gradient(110% 70% at 20% 10%, #134e4a 0%, transparent 60%), radial-gradient(90% 60% at 90% 90%, #312e81 0%, transparent 60%), #07090c" },
  { id: "ember", label: "Ember", css: "radial-gradient(120% 80% at 50% 110%, #7c2d12 0%, #1c0f0a 55%, #0a0605 100%)" },
  { id: "violet", label: "Violet", css: "linear-gradient(160deg, #2e1065 0%, #0f0a1f 55%, #05040a 100%)" },
];

const STYLES: { id: CaptionStyle; name: string; hint: string }[] = [
  { id: "kinetic", name: "Kinetic Bold", hint: "Heavy caps, pop-in, yellow active word" },
  { id: "broadcast", name: "Broadcast Clean", hint: "Sentence case on a soft box" },
  { id: "pill", name: "Minimal Pill", hint: "Compact rounded pill" },
];

export function ShortsTab(props: {
  cues: Cue[]; settings: CueSettings; setSettings: (s: CueSettings) => void;
  time: number; duration: number; playing: boolean; rate: number; peaks: Float32Array;
  videoUrl: string | null; baseName: string;
  onToggle: () => void; onSkip: (d: number) => void; onRate: (r: number) => void; onSeek: (t: number) => void;
}) {
  const { cues, settings: s, setSettings } = props;
  const [fmt, setFmt] = useState<"srt" | "vtt">("srt");
  const srt = useMemo(() => toSRT(cues), [cues]);
  const vtt = useMemo(() => toVTT(cues), [cues]);
  const text = fmt === "srt" ? srt : vtt;
  const set = (p: Partial<CueSettings>) => setSettings({ ...s, ...p });

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_minmax(0,380px)]">
      <section className="panel space-y-5 p-4" data-testid="cue-builder">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white"><Captions size={15} className="text-signal" />Cue builder</div>
        <div>
          <div className="mb-2 flex justify-between text-[12.5px] text-slate-300"><span>Max characters / line</span><span className="font-mono text-signal tnum">{s.maxChars}</span></div>
          <input type="range" min={24} max={42} value={s.maxChars} onChange={e => set({ maxChars: +e.target.value })} data-testid="max-chars"
            className="w-full accent-[#5eead4]" />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-600"><span>24</span><span>42</span></div>
        </div>
        <div className="flex items-center justify-between text-[12.5px] text-slate-300">
          <span>Max lines / cue</span>
          <Segmented size="sm" value={s.maxLines} onChange={v => set({ maxLines: v })} options={[{ value: 1, label: "1 line" }, { value: 2, label: "2 lines" }]} />
        </div>
        <div>
          <Label>Caption style</Label>
          <div className="space-y-1.5">
            {STYLES.map(st => (
              <button key={st.id} onClick={() => set({ style: st.id })} data-testid={`style-${st.id}`}
                className={cx("w-full rounded-lg border px-3 py-2 text-left transition-colors", s.style === st.id ? "border-signal/50 bg-signal/[0.07]" : "hairline hover:bg-ink-800")}>
                <div className={cx("text-[13px]", st.id === "kinetic" ? "font-black uppercase tracking-tight" : "font-medium", s.style === st.id ? "text-white" : "text-slate-300")}>{st.name}</div>
                <div className="text-[11px] text-slate-500">{st.hint}</div>
              </button>
            ))}
          </div>
        </div>
        <Toggle checked={s.activeWord} onChange={v => set({ activeWord: v })} label="Active-word highlight" testId="active-word-toggle" />
        <div>
          <Label>Backdrop {props.videoUrl && <span className="normal-case tracking-normal text-slate-600">(video loaded)</span>}</Label>
          <div className="flex gap-2">
            {BACKDROPS.map(b => (
              <button key={b.id} title={b.label} onClick={() => set({ backdrop: b.id })}
                className={cx("h-8 w-8 rounded-lg border-2 transition", s.backdrop === b.id ? "border-signal" : "border-transparent hover:border-slate-500")}
                style={{ background: b.css }} aria-label={`Backdrop ${b.label}`} />
            ))}
          </div>
        </div>
        <div className="rounded-lg bg-ink-850 px-3 py-2 text-[11.5px] text-slate-500 tnum">{cues.length} cues · avg {(cues.reduce((a, c) => a + (c.end - c.start), 0) / Math.max(1, cues.length)).toFixed(1)} s</div>
      </section>

      <section className="panel flex flex-col items-center gap-4 p-4">
        <div className="flex w-full items-center gap-2 text-[13px] font-semibold text-white"><Smartphone size={15} className="text-signal" />9:16 Shorts preview<span className="ml-auto font-mono text-[11px] font-normal text-slate-500">1080 × 1920</span></div>
        <Phone {...props} />
        <div className="w-full max-w-[420px]"><Transport playing={props.playing} time={props.time} duration={props.duration} rate={props.rate} onToggle={props.onToggle} onSkip={props.onSkip} onRate={props.onRate} compact /></div>
      </section>

      <section className="panel flex min-w-0 flex-col lg:col-span-2 xl:col-span-1" data-testid="subtitle-export">
        <div className="flex flex-wrap items-center gap-2 border-b hairline px-4 py-3">
          <FileCode2 size={15} className="text-signal" />
          <Segmented size="sm" value={fmt} onChange={setFmt} options={[{ value: "srt", label: ".srt" }, { value: "vtt", label: ".vtt" }]} />
          <div className="ml-auto flex gap-2">
            <CopyBtn text={text} testId={`copy-${fmt}`} />
            <DownloadBtn name={`${props.baseName}.${fmt}`} text={text} type={fmt === "srt" ? "application/x-subrip" : "text/vtt"} testId={`download-${fmt}`} />
          </div>
        </div>
        <pre data-testid="subtitle-preview" className="max-h-[620px] min-h-[200px] flex-1 overflow-auto scroll-thin p-4 font-mono text-[12px] leading-[1.65]">
          {text.split("\n").map((l, i) => (
            <div key={i} className={/-->/.test(l) ? "text-signal/90" : /^\d+$/.test(l) ? "text-slate-600" : /^(WEBVTT|Kind:)/.test(l) ? "text-violet-300" : "text-slate-200"}>{l || "\u00a0"}</div>
          ))}
        </pre>
      </section>
    </div>
  );
}

function Phone({ cues, settings: s, time, playing, peaks, duration, videoUrl, onSeek, onToggle }: Parameters<typeof ShortsTab>[0]) {
  const cue = cueAt(cues, time);
  const vid = useRef<HTMLVideoElement>(null);
  // the preview video follows the master clock (muted; the studio's player makes the sound)
  useEffect(() => {
    const v = vid.current; if (!v) return;
    if (Math.abs(v.currentTime - time) > 0.25) v.currentTime = time;
    if (playing && v.paused) v.play().catch(() => {});
    if (!playing && !v.paused) v.pause();
  }, [time, playing]);
  const bars = useMemo(() => {
    const n = 28, out: number[] = [], P = peaks.length / 2;
    for (let i = 0; i < n; i++) {
      const t = time + (i - n / 2) * 0.06;
      const k = Math.floor((t / Math.max(0.001, duration)) * P);
      const v = k >= 0 && k < P ? Math.max(-peaks[2 * k], peaks[2 * k + 1]) : 0;
      out.push(Math.min(1, 0.08 + Math.sqrt(v) * 1.1));
    }
    return out;
  }, [peaks, time, duration]);
  const bd = BACKDROPS.find(b => b.id === s.backdrop) ?? BACKDROPS[0];

  return (
    <div className="relative rounded-[44px] border border-slate-700/60 bg-gradient-to-b from-[#1a1f27] to-[#0b0d11] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.06)]" data-testid="phone-frame">
      <div className="relative aspect-[9/16] w-[min(300px,70vw)] overflow-hidden rounded-[36px] bg-black" onClick={onToggle} style={{ background: bd.css, containerType: "inline-size" }} data-testid="shorts-screen">
        {videoUrl ? (
          <video ref={vid} src={videoUrl} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <>
            <div className="absolute inset-x-0 top-[24%] flex h-[22%] items-center justify-center gap-[3px] px-8">
              {bars.map((b, i) => <span key={i} className="w-[5px] rounded-full bg-white/80 transition-[height] duration-100" style={{ height: `${b * 100}%`, opacity: 0.25 + b * 0.6 }} />)}
            </div>
            <div className="absolute inset-x-0 top-[52%] text-center">
              <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">TinyASR Studio</div>
            </div>
          </>
        )}
        <div className="absolute left-1/2 top-2.5 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
        <div className="absolute inset-x-0 top-10 flex items-center justify-between px-4 text-[10px] font-semibold text-white/80">
          <span className="rounded bg-black/40 px-1.5 py-0.5 backdrop-blur">Shorts</span>
          <span className="font-mono tnum">{Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")}</span>
        </div>
        <div className="absolute inset-x-3 bottom-[22%] flex justify-center" data-testid="shorts-caption">
          {cue && <Caption key={cue.index} cue={cue} time={time} s={s} />}
        </div>
        <div className="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-white/20" onClick={e => {
          e.stopPropagation(); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * duration);
        }}>
          <div className="h-full bg-white" style={{ width: `${(time / Math.max(0.001, duration)) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

function Caption({ cue, time, s }: { cue: Cue; time: number; s: CueSettings }) {
  const activeIdx = cue.words.findIndex((w, i) => time >= w.start && (i + 1 >= cue.words.length || time < cue.words[i + 1].start));
  let n = 0;
  const lines = wrapWords(cue.words, s.maxChars).map(ws => ws.map(w => ({ text: w.text, idx: n++ })));
  const kinetic = s.style === "kinetic", pill = s.style === "pill";
  return (
    <div className={cx("text-center", kinetic && "cue-pop",
      s.style === "broadcast" && "rounded-md bg-black/70 px-3 py-1.5",
      pill && "rounded-full border border-white/10 bg-white/90 px-4 py-1.5 shadow-lg")}>
      {lines.map((ws, li) => (
        <div key={li} className={cx(
          !kinetic && "whitespace-nowrap",
          kinetic && "font-black uppercase leading-[1.08] tracking-tight text-white [text-shadow:0_2px_0_#000,0_0_12px_rgba(0,0,0,.8)]",
          s.style === "broadcast" && "font-semibold leading-snug text-white",
          pill && "font-semibold leading-snug text-ink-950",
        )} style={{ fontSize: kinetic ? "min(22px, 7.4cqw)" : `min(16px, ${(s.style === "broadcast" ? 160 : 150) / s.maxChars}cqw)` }}>
          {ws.map(({ text, idx }, k) => {
            const on = s.activeWord && idx === activeIdx;
            return (
              <span key={idx}>{k ? " " : ""}
                <span className={cx("inline-block transition-all duration-100",
                  on && kinetic && "text-[#facc15] [text-shadow:0_2px_0_#000,0_0_18px_rgba(250,204,21,.55)]",
                  on && s.style === "broadcast" && "text-[#5eead4]",
                  on && pill && "rounded-full bg-ink-950 px-1.5 text-white",
                  s.activeWord && kinetic && idx > activeIdx && "opacity-90")}>{text}</span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
