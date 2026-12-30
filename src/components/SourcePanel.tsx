import { useRef, useState } from "react";
import { AudioLines, FileAudio, Film, Loader2, Mic, Play, Square, Upload } from "lucide-react";
import { LanguageSelect, type LangChoice } from "./LanguageSelect";
import { Btn, Chip, Label, cx } from "./ui";
import type { DownloadState } from "../engine/engine";
import { clockTime } from "../lib/timecode";
import { useRecorder } from "./useRecorder";

export interface Job { stage: string; progress: number | null; }

export function SourcePanel(props: {
  lang: LangChoice; setLang: (v: LangChoice) => void;
  busy: boolean; engineReady: boolean;
  job: Job | null; download: DownloadState | null; error: string | null;
  sourceName: string | null; sourceKind: string | null;
  onSample: () => void; onFile: (f: File) => void; onMic: (pcm: Float32Array) => void;
}) {
  const { busy, job, download } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const rec = useRecorder();

  return (
    <aside className="flex flex-col gap-3">
      <section className="panel p-4">
        <Label>Quick start</Label>
        <Btn variant="primary" className="h-11 w-full text-[14px]" data-testid="try-sample" disabled={busy || rec.recording} onClick={props.onSample}>
          {busy && props.sourceKind === "sample" ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
          Try Sample Audio
        </Btn>
        <p className="mt-2 text-[11.5px] leading-snug text-slate-500">A 12.6 s English voice note, bundled with the app, transcribed by TinyASR WebAssembly right here.</p>
      </section>

      <section className="panel p-4">
        <Label>Language</Label>
        <LanguageSelect value={props.lang} onChange={props.setLang} disabled={busy} />
        <p className="mt-2 text-[11.5px] leading-snug text-slate-500">
          {props.lang === "auto" ? "tinylid listens to the speech and picks the right model pack." : "Fixed language: tinylid is skipped."}
        </p>
      </section>

      <section className="panel p-4">
        <Label>Your audio</Label>
        <div
          data-testid="dropzone"
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f && !busy) props.onFile(f); }}
          onClick={() => !busy && fileRef.current?.click()}
          className={cx("group cursor-pointer rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
            drag ? "border-signal bg-signal/5" : "border-slate-600/40 hover:border-slate-400/50 hover:bg-ink-800/60", busy && "pointer-events-none opacity-50")}>
          <Upload size={20} className="mx-auto mb-2 text-slate-500 group-hover:text-signal" />
          <div className="text-[13px] font-medium text-slate-200">Drop audio or video</div>
          <div className="mt-1 text-[11.5px] text-slate-500">MP3 · WAV · M4A · MP4 · WebM · OGG</div>
          <input ref={fileRef} type="file" hidden data-testid="file-input" accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.ogg"
            onChange={e => { const f = e.target.files?.[0]; if (f) props.onFile(f); e.target.value = ""; }} />
        </div>

        <div className="mt-3 rounded-xl border hairline bg-ink-850 p-3">
          <div className="flex items-center gap-3">
            {rec.recording ? (
              <Btn variant="danger" data-testid="mic-stop" onClick={() => { const pcm = rec.stop(); if (pcm && pcm.length > 8000) props.onMic(pcm); }}>
                <Square size={13} fill="currentColor" />Stop · Transcribe
              </Btn>
            ) : (
              <Btn variant="solid" data-testid="mic-start" disabled={busy || !props.engineReady} onClick={rec.start}>
                <Mic size={14} className="text-rec" />Record
              </Btn>
            )}
            <LevelMeter level={rec.level} active={rec.recording} />
            <span className={cx("font-mono text-[12px] tnum", rec.recording ? "text-rose-300" : "text-slate-600")}>{clockTime(rec.elapsed).slice(0, 5)}</span>
          </div>
          {rec.error && <div className="mt-2 text-[11.5px] text-rose-300">Microphone: {rec.error}</div>}
        </div>
      </section>

      {(job || download || props.error || props.sourceName) && (
        <section className="panel p-4" data-testid="job-panel">
          <Label>Session</Label>
          {props.sourceName && (
            <div className="mb-2 flex items-center gap-2 text-[12.5px] text-slate-300">
              {props.sourceKind === "video" ? <Film size={14} className="text-slate-500" /> : props.sourceKind === "mic" ? <Mic size={14} className="text-slate-500" /> : props.sourceKind === "sample" ? <AudioLines size={14} className="text-slate-500" /> : <FileAudio size={14} className="text-slate-500" />}
              <span className="truncate">{props.sourceName}</span>
            </div>
          )}
          {download && (
            <div className="mb-2" data-testid="download-progress">
              <div className="mb-1 flex justify-between text-[11.5px] text-slate-400 tnum">
                <span className="truncate">↓ {download.label}</span>
                <span className="font-mono">{download.total > 1 ? `${(download.loaded / 1e6).toFixed(1)} / ${(download.total / 1e6).toFixed(1)} MB · ${Math.round((100 * download.loaded) / download.total)}%` : ""}</span>
              </div>
              <Bar v={download.total ? download.loaded / download.total : 0} />
            </div>
          )}
          {job && (
            <div data-testid="job-status">
              <div className="mb-1 flex items-center justify-between text-[12px] text-slate-300">
                <span className="flex items-center gap-2"><Loader2 size={13} className="animate-spin text-signal" />{job.stage}</span>
                {job.progress !== null && <span className="font-mono text-slate-500 tnum">{Math.round(job.progress * 100)}%</span>}
              </div>
              {job.progress !== null && <Bar v={job.progress} />}
            </div>
          )}
          {props.error && <div className="text-[12px] text-rose-300" data-testid="job-error">{props.error}</div>}
          {!job && !download && !props.error && <Chip tone="signal">Transcribed on this device</Chip>}
        </section>
      )}
    </aside>
  );
}

function Bar({ v }: { v: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-ink-700">
      <div className="h-full rounded-full bg-gradient-to-r from-signal-dim to-signal transition-[width] duration-150" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} />
    </div>
  );
}

function LevelMeter({ level, active }: { level: number; active: boolean }) {
  const n = 18;
  return (
    <div className="flex h-6 flex-1 items-center gap-[3px]" aria-label="Input level">
      {Array.from({ length: n }, (_, i) => {
        const on = active && level * n > i;
        return <span key={i} className={cx("h-full flex-1 rounded-[2px] transition-colors duration-75",
          on ? (i > n * 0.8 ? "bg-rec" : i > n * 0.6 ? "bg-amber" : "bg-signal") : "bg-ink-700")} style={{ height: `${30 + (i / n) * 70}%` }} />;
      })}
    </div>
  );
}
