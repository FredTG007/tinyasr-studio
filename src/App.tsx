import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioWaveform, Captions, FileText, Lock, Sparkles, Zap } from "lucide-react";
import { Header } from "./components/Header";
import { SourcePanel, type Job } from "./components/SourcePanel";
import type { LangChoice } from "./components/LanguageSelect";
import { Waveform } from "./components/Waveform";
import { Transport } from "./components/Transport";
import { EditorTab, type Telemetry, wordsOf } from "./components/EditorTab";
import { ShortsTab, type CueSettings } from "./components/ShortsTab";
import { MarkdownTab } from "./components/MarkdownTab";
import { cx } from "./components/ui";
import { TinyAsrEngine, type DownloadState, type EngineInfo, type TranscribeResult } from "./engine/engine";
import { computePeaks, decodeTo16kMono, encodeWav } from "./lib/audio";
import { allLanguageOptions, langName, MODELS } from "./lib/models";
import { buildSegments, groupParagraphs, hasTinyparBreaks } from "./lib/segments";
import { buildCues } from "./lib/cues";
import { retimeWords } from "./lib/text";
import type { Segment, TranscriptMeta } from "./lib/types";

type Tab = "editor" | "shorts" | "markdown";
interface Source { name: string; kind: "sample" | "file" | "video" | "mic"; url: string; isVideo: boolean; pcm: Float32Array; peaks: Float32Array; duration: number; }

const engine = new TinyAsrEngine();
declare global { interface Window { __tinyasr?: Record<string, unknown> } }

export default function App() {
  const [info, setInfo] = useState<EngineInfo>(engine.info);
  const [engineState, setEngineState] = useState<"booting" | "ready" | "error">("booting");
  const [download, setDownload] = useState<DownloadState | null>(null);
  const [lang, setLang] = useState<LangChoice>("auto");
  const [source, setSource] = useState<Source | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranscribeResult | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [tab, setTab] = useState<Tab>("editor");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [cacheTick, setCacheTick] = useState(0);
  const [title, setTitle] = useState("Voice note");
  const [cueSettings, setCueSettings] = useState<CueSettings>({ maxChars: 32, maxLines: 2, style: "kinetic", activeWord: true, backdrop: "obsidian" });
  const media = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    engine.setDownloadListener(setDownload);
    engine.onLog = s => console.info("[tinyasr]", s);
    engine.onInfo = i => { setInfo(i); setCacheTick(t => t + 1); };
    engine.init().then(() => { setInfo({ ...engine.info }); setEngineState("ready"); setCacheTick(t => t + 1); })
      .catch(e => { setEngineState("error"); setError("Engine failed to start: " + (e instanceof Error ? e.message : String(e))); });
  }, []);

  // playback clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => { if (media.current) setTime(media.current.currentTime); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  useEffect(() => { if (media.current) media.current.playbackRate = rate; }, [rate, source]);

  const busy = !!job;

  const run = useCallback(async (src: Source) => {
    setError(null); setResult(null); setSegments([]); setTime(0); setPlaying(false);
    media.current?.pause();
    setSource(src);
    setJob({ stage: "Starting engine…", progress: null });
    try {
      const choice = lang === "auto" ? { auto: true as const } : (() => { const o = allLanguageOptions().find(o => o.code === lang)!; return { auto: false as const, model: o.model, code: o.code }; })();
      const r = await engine.transcribe(src.pcm, choice, {
        onStage: stage => setJob(j => ({ stage, progress: stage.startsWith("Transcribing") ? 0 : j?.progress ?? null })),
        onProgress: p => setJob(j => (j ? { ...j, progress: p } : j)),
        onWords: ws => setSegments(buildSegments(ws)),
      });
      setInfo({ ...engine.info });
      setResult(r);
      setSegments(buildSegments(r.words));
      setTitle(src.kind === "sample" ? "TinyASR Studio sample voice note" : src.name.replace(/\.[^.]+$/, "") || "Voice note");
      setCacheTick(t => t + 1);
      window.__tinyasr = { result: r, text: r.words.map(w => w.text).join(" "), info: engine.info };
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setJob(null); setDownload(null);
    }
  }, [lang]);

  const fromBuffer = useCallback(async (buf: ArrayBuffer, name: string, kind: Source["kind"], url: string, isVideo: boolean) => {
    setJob({ stage: `Decoding ${name} in the browser…`, progress: null });
    try {
      const { pcm } = await decodeTo16kMono(buf);
      await run({ name, kind, url, isVideo, pcm, peaks: computePeaks(pcm, 2400), duration: pcm.length / 16000 });
    } catch (e) {
      setJob(null);
      setError(`Could not decode ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [run]);

  const onSample = useCallback(async () => {
    setSource(s => s && { ...s, kind: "sample" });
    const url = "/sample-voice-note.wav";
    setJob({ stage: "Loading sample…", progress: null });
    try {
      const buf = await fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); });
      await fromBuffer(buf, "sample-voice-note.wav", "sample", url, false);
    } catch (e) { setJob(null); setError("Sample: " + (e instanceof Error ? e.message : String(e))); }
  }, [fromBuffer]);

  const onFile = useCallback(async (f: File) => {
    const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(f.name);
    if (source?.url.startsWith("blob:")) URL.revokeObjectURL(source.url);
    const url = URL.createObjectURL(f);
    await fromBuffer(await f.arrayBuffer(), f.name, isVideo ? "video" : "file", url, isVideo);
  }, [fromBuffer, source]);

  const onMic = useCallback((pcm: Float32Array) => {
    const url = URL.createObjectURL(encodeWav(pcm));
    const d = new Date();
    run({ name: `Recording ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`, kind: "mic", url, isVideo: false, pcm, peaks: computePeaks(pcm, 2400), duration: pcm.length / 16000 });
  }, [run]);

  const seek = useCallback((t: number) => {
    const m = media.current; if (!m || !source) return;
    const c = Math.max(0, Math.min(source.duration, t));
    m.currentTime = c; setTime(c);
  }, [source]);
  const toggle = useCallback(() => {
    const m = media.current; if (!m) return;
    if (m.paused) { m.playbackRate = rate; m.play().catch(() => {}); } else m.pause();
  }, [rate]);
  const skip = useCallback((d: number) => seek((media.current?.currentTime ?? 0) + d), [seek]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea")) return;
      if (e.code === "Space" && source) { e.preventDefault(); toggle(); }
      if (e.key === "ArrowLeft" && source) skip(-5);
      if (e.key === "ArrowRight" && source) skip(5);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [toggle, skip, source]);

  const onEdit = useCallback((id: number, text: string) => {
    setSegments(segs => segs.map(s => (s.id === id ? { ...s, words: retimeWords(text, s.start, s.end) } : s)));
  }, []);

  const words = useMemo(() => wordsOf(segments), [segments]);
  const cues = useMemo(() => buildCues(words, { maxCharsPerLine: cueSettings.maxChars, maxLines: cueSettings.maxLines }), [words, cueSettings.maxChars, cueSettings.maxLines]);
  const paragraphs = useMemo(() => groupParagraphs(segments), [segments]);
  const activeSeg = useMemo(() => segments.find(s => time >= s.start && time < s.end + 0.15)?.id ?? null, [segments, time]);
  const speed = result ? 1 / result.rtf : null;
  const langLabel = result ? langName(result.lang) : "";

  const telemetry: Telemetry | null = result && {
    language: langLabel, languageCode: result.lang, lidConfidence: result.lid?.p ?? null, lidMode: result.lidMode, lidTop: result.lid?.top ?? [],
    duration: result.duration, processingMs: result.ms, speed: speed ?? 0, model: result.file, threads: info.threads, tinypar: info.tinypar,
    paragraphs: paragraphs.length, words: words.length,
  };
  const meta: TranscriptMeta = {
    title, date: new Date().toISOString().slice(0, 10), language: langLabel, languageCode: result?.lang ?? "", duration: result?.duration ?? 0,
    model: result ? `${result.file} · TinyASR WASM` : "", speed,
  };
  const baseName = (title || "transcript").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "transcript";
  const ready = !!result && segments.length > 0;

  return (
    <div className="min-h-full">
      <Header info={info} engineState={engineState} cacheTick={cacheTick} onCleared={() => setCacheTick(t => t + 1)} />
      <video ref={media} src={source?.url} preload="auto" className="hidden" playsInline
        onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); setTime(media.current?.currentTime ?? 0); }}
        onEnded={() => setPlaying(false)} onSeeked={() => setTime(media.current?.currentTime ?? 0)} />
      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:px-6">
        <SourcePanel lang={lang} setLang={setLang} busy={busy} engineReady={engineState === "ready"} job={job} download={download} error={error}
          sourceName={source?.name ?? null} sourceKind={source?.kind ?? null} onSample={onSample} onFile={onFile} onMic={onMic} />

        <div className={cx("min-w-0 space-y-4", ready && "order-first lg:order-none")}>
          <nav className="flex gap-1 overflow-x-auto rounded-xl border hairline bg-ink-900/80 p-1" role="tablist">
            {([
              ["editor", "Waveform & Transcript", "Editor", AudioWaveform],
              ["shorts", "Subtitles & Shorts", "Shorts", Captions],
              ["markdown", "Voice-Note Markdown", "Markdown", FileText],
            ] as const).map(([id, label, short, Icon]) => (
              <button key={id} role="tab" aria-selected={tab === id} data-testid={`tab-${id}`} onClick={() => setTab(id)}
                className={cx("flex h-9 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors",
                  tab === id ? "bg-ink-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.05)]" : "text-slate-400 hover:text-slate-200")}>
                <Icon size={15} className={tab === id ? "text-signal" : ""} />
                <span className="hidden sm:inline">{label}</span><span className="sm:hidden">{short}</span>
              </button>
            ))}
          </nav>

          {source && (tab === "editor") && (
            <section className="panel p-4" data-testid="player-panel">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-slate-400">
                <span className="truncate font-medium text-slate-200">{source.name}</span>
                {result && <span className="rounded bg-signal/10 px-1.5 py-0.5 font-mono text-[11px] text-signal" data-testid="speed-chip">{speed && speed >= 10 ? Math.round(speed) : speed?.toFixed(1)}x realtime</span>}
                {result && <span className="rounded bg-ink-700 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">{langLabel}{result.lid ? ` · ${Math.round(result.lid.p * 100)}%` : ""}</span>}
              </div>
              <Waveform peaks={source.peaks} duration={source.duration} time={time} segments={segments} activeSeg={activeSeg} onSeek={seek} />
              <div className="mt-3"><Transport playing={playing} time={time} duration={source.duration} rate={rate} onToggle={toggle} onSkip={skip} onRate={setRate} /></div>
            </section>
          )}

          {!ready ? (
            <EmptyState busy={busy} hasSource={!!source} tab={tab} />
          ) : tab === "editor" ? (
            <EditorTab segments={segments} time={time} activeSeg={activeSeg} onSeek={seek} onEdit={onEdit} telemetry={telemetry} />
          ) : tab === "shorts" ? (
            <ShortsTab cues={cues} settings={cueSettings} setSettings={setCueSettings} time={time} duration={source!.duration} playing={playing} rate={rate}
              peaks={source!.peaks} videoUrl={source!.isVideo ? source!.url : null} baseName={baseName} onToggle={toggle} onSkip={skip} onRate={setRate} onSeek={seek} />
          ) : (
            <MarkdownTab meta={meta} setTitle={setTitle} paragraphs={paragraphs} onSeek={seek} baseName={baseName} />
          )}
          <Footer info={info} tinyparBreaks={hasTinyparBreaks(result?.words ?? [])} />
        </div>
      </main>
    </div>
  );
}

function EmptyState({ busy, hasSource, tab }: { busy: boolean; hasSource: boolean; tab: Tab }) {
  const cards = [
    { icon: AudioWaveform, title: "Waveform & Transcript", text: "Canvas waveform, word-level timestamps, click-to-seek, inline edits and search." },
    { icon: Captions, title: "Subtitles & Shorts", text: "Cue builder, three caption styles and a live 9:16 phone preview. Exports .srt and .vtt." },
    { icon: FileText, title: "Voice-Note Markdown", text: "Paragraphed notes with YAML metadata, ready to paste into Obsidian or Notion." },
  ];
  return (
    <section className="panel relative overflow-hidden p-6 sm:p-10" data-testid="empty-state">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(94,234,212,.10),transparent)]" />
      <div className="relative">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-signal/25 bg-signal/[0.06] px-3 py-1 text-[11.5px] font-medium text-signal">
          <Sparkles size={13} />{busy ? "Working on your audio…" : hasSource ? "No speech recognized yet" : "Ready when you are"}
        </div>
        <h2 className="max-w-2xl text-[28px] font-semibold leading-tight tracking-tight text-white sm:text-[34px]">
          Studio-grade transcripts and captions, <span className="text-signal">computed in your browser tab.</span>
        </h2>
        <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-slate-400">
          TinyASR Studio runs Telegram's open-source TinyASR speech engine as WebAssembly on your CPU. Drop a file, record a voice note, or try the bundled sample.
          Nothing is uploaded, and you need no account or API key.
        </p>
        <div className="mt-6 flex flex-wrap gap-2 text-[12px]">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-ink-800 px-2.5 py-1 text-slate-300"><Lock size={12} className="text-signal" />Zero upload</span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-ink-800 px-2.5 py-1 text-slate-300"><Zap size={12} className="text-amber" />Faster than realtime</span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-ink-800 px-2.5 py-1 text-slate-300"><Sparkles size={12} className="text-violet-300" />94 language codes, 37 model packs</span>
        </div>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {cards.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className={cx("rounded-xl border p-4 transition-colors", (["editor", "shorts", "markdown"] as Tab[])[i] === tab ? "border-signal/30 bg-signal/[0.04]" : "hairline bg-ink-850/60")}>
              <Icon size={18} className="mb-3 text-signal" />
              <div className="text-[13.5px] font-semibold text-white">{title}</div>
              <div className="mt-1 text-[12.5px] leading-relaxed text-slate-400">{text}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer({ info, tinyparBreaks }: { info: EngineInfo; tinyparBreaks: boolean }) {
  return (
    <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pb-6 text-[11.5px] text-slate-600">
      <span>Engine: <a className="text-slate-400 hover:text-signal" href="https://github.com/dkaraush/tinyasr" target="_blank" rel="noreferrer">TinyASR</a> (Apache-2.0) · WebAssembly{info.version ? ` v${info.version}` : ""}</span>
      <span>{MODELS.length} model packs · tinylid {info.lidLangs ? `${info.lidLangs} classes` : "loading"}</span>
      <span>Paragraphs: {info.tinypar ? (tinyparBreaks ? "tinypar (WASM)" : "tinypar loaded, plus pause & punctuation") : "pause & punctuation"}</span>
    </footer>
  );
}
