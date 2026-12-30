import { ASR_SRC, HELPER_SRC, LID_SRC, THREADS_SRC } from "./workerSources";
import { fetchCached, type Progress } from "./modelCache";
import { MODEL_BASE, MODELS, MODEL_OF, modelCode } from "../lib/models";
import { speechOnly } from "../lib/audio";
import type { Word } from "../lib/types";

export interface LidResult { lang: string; p: number; top: { lang: string; p: number }[]; sure: boolean; sec: number; }
export interface DownloadState { label: string; file: string; loaded: number; total: number; cached: boolean; }
export interface TranscribeResult {
  words: Word[];
  lang: string;          // the model's code used (e.g. "en")
  file: string;          // model pack
  lid: LidResult | null; // tinylid verdict when auto-detect ran
  lidMode: "sure" | "likeliest" | "fallback" | "manual";
  ms: number;            // wasm decode time
  rtf: number;
  duration: number;
}
export interface EngineInfo {
  threads: number;
  isolated: boolean;
  simd: "relaxed" | "baseline";
  version: number | null;
  tinypar: boolean;      // tinypar.tpar loaded into the WASM recognizer
  lidLangs: number;
}

const BASE = (import.meta.env?.BASE_URL ?? "/") + "wasm/";
const LID_AT: [number, number][] = [[1, 0.85], [2, 0.75], [5, 0.6], [10, 0.6], [20, 0.6]];
const LID_MOVE = 0.4;

type Msg = { type: string; [k: string]: unknown };

function engineWorker(src: string): Worker {
  const url = URL.createObjectURL(new Blob([THREADS_SRC, src], { type: "text/javascript" }));
  const w = new Worker(url);
  const release = () => URL.revokeObjectURL(url);
  w.addEventListener("message", release, { once: true });
  w.addEventListener("error", release, { once: true });
  return w;
}

const get = (f: string) => fetch(f).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); });

export class TinyAsrEngine {
  readonly threads: number;
  info: EngineInfo;
  private asr: Worker | null = null;
  private lid: Worker | null = null;
  private lidLangs: string[] | null = null;
  private ready: Promise<void> | null = null;
  private lidReady: Promise<void> | null = null;
  private loaded = new Map<string, Promise<void>>();
  private loadedFiles = new Set<string>();
  private seq = 0;
  private waiters = new Map<number, (m: Msg) => void>();
  private onDownload: (d: DownloadState | null) => void = () => {};
  onLog: (s: string) => void = () => {};
  onInfo: (i: EngineInfo) => void = () => {};

  constructor() {
    const isolated = typeof self !== "undefined" && self.crossOriginIsolated === true && typeof SharedArrayBuffer === "function";
    this.threads = isolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    this.info = { threads: 1, isolated, simd: "baseline", version: null, tinypar: false, lidLangs: 0 };
  }

  setDownloadListener(f: (d: DownloadState | null) => void) { this.onDownload = f; }
  isLoaded(file: string) { return this.loadedFiles.has(file); }

  private async pick(name: string): Promise<{ buf: ArrayBuffer; relaxed: boolean }> {
    const r = await get(BASE + name + "-relaxed.wasm").catch(() => null);
    if (r && WebAssembly.validate(r)) return { buf: r, relaxed: true };
    return { buf: await get(BASE + name + ".wasm"), relaxed: false };
  }

  private small(name: string, label: string) {
    const url = MODEL_BASE + name + ".gz";
    return fetchCached(url, p => this.onDownload({ label, file: name, loaded: p.loaded, total: p.total, cached: false })).then(r => r.buf);
  }

  init(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const [wasm, vad, para, mt] = await Promise.all([
        this.pick("tinyasr"),
        this.small("silero_vad.onnx", "Silero VAD"),
        this.small("tinypar.tpar", "tinypar paragraphing").catch(() => null),
        this.threads > 1 ? this.pick("tinyasr-mt").catch(() => null) : Promise.resolve(null),
      ]);
      this.info.simd = wasm.relaxed ? "relaxed" : "baseline";
      this.lidReady = this.bootLid().catch(err => { this.onLog("tinylid: " + err); });
      const w = engineWorker(ASR_SRC);
      this.asr = w;
      w.onmessage = ev => this.route(ev.data as Msg);
      const readyMsg = await new Promise<Msg>((resolve, reject) => {
        this.waiters.set(-1, resolve);
        w.onerror = e => reject(new Error(e.message || "worker failed"));
        const transfer: Transferable[] = [wasm.buf, vad];
        if (para) transfer.push(para);
        if (mt) transfer.push(mt.buf);
        w.postMessage({ type: "init", wasm: wasm.buf, vad, para, mt: mt?.buf ?? null, threads: this.threads, helper: HELPER_SRC }, transfer);
      });
      this.info.threads = readyMsg.threads as number;
      this.info.version = (readyMsg.version as number) ?? null;
      this.onDownload(null);
    })();
    return this.ready;
  }

  private route(m: Msg) {
    if (m.type === "log") { this.onLog(String(m.text)); return; }
    if (m.type === "ready") { this.waiters.get(-1)?.(m); this.waiters.delete(-1); return; }
    if (m.type === "loaded") { this.waiters.get(-2)?.(m); return; }
    const id = m.id as number;
    if (m.type === "error" && id === undefined) { this.waiters.get(-2)?.(m); return; }
    this.waiters.get(id)?.(m);
  }

  private async bootLid() {
    const [wasm, model, mt] = await Promise.all([
      this.pick("tinyasr"),
      this.small("tinylid.bin", "tinylid language ID"),
      this.threads > 1 ? this.pick("tinyasr-mt").catch(() => null) : Promise.resolve(null),
    ]);
    const w = engineWorker(LID_SRC);
    this.lid = w;
    await new Promise<void>((resolve, reject) => {
      w.onmessage = ev => {
        const m = ev.data as Msg;
        if (m.type === "ready") { this.lidLangs = m.langs as string[]; this.info.lidLangs = this.lidLangs.length; this.onInfo({ ...this.info }); this.onDownload(null); resolve(); }
        else if (m.type === "probs") { this.waiters.get(m.id as number)?.(m); }
        else if (m.type === "error") { if (m.id !== undefined) this.waiters.get(m.id as number)?.(m); else reject(new Error(String(m.text))); }
        else if (m.type === "log") this.onLog(String(m.text));
      };
      const transfer: Transferable[] = [wasm.buf, model];
      if (mt) transfer.push(mt.buf);
      w.postMessage({ type: "init", wasm: wasm.buf, model, mt: mt?.buf ?? null, threads: this.threads, helper: HELPER_SRC }, transfer);
    });
  }

  /** Download (or read from cache) a model pack and load it into the WASM recognizer. */
  ensureModel(i: number): Promise<void> {
    const M = MODELS[i];
    const have = this.loaded.get(M.file);
    if (have) return have;
    const p = (async () => {
      await this.init();
      const { buf, cached } = await fetchCached(MODEL_BASE + M.file + ".gz",
        (pr: Progress) => this.onDownload({ label: M.name, file: M.file, loaded: pr.loaded, total: pr.total, cached: false }), M.mb * 1e6);
      this.onDownload({ label: M.name + (cached ? " (from cache)" : ""), file: M.file, loaded: 1, total: 1, cached });
      const res = await new Promise<Msg>(resolve => {
        this.waiters.set(-2, resolve);
        this.asr!.postMessage({ type: "model", file: M.file, buf }, [buf]);
      });
      this.waiters.delete(-2);
      if (res.type === "error") throw new Error(String(res.text));
      this.info.tinypar = !!res.para;
      this.loadedFiles.add(M.file);
      this.onDownload(null);
    })();
    this.loaded.set(M.file, p);
    p.catch(() => this.loaded.delete(M.file));
    return p;
  }

  /** tinylid on 16 kHz audio: top languages, or null when tinylid is not available. */
  async detect(x: Float32Array): Promise<{ lang: string; p: number; top: { lang: string; p: number }[] } | null> {
    if (this.lidReady) await Promise.race([this.lidReady, new Promise(r => setTimeout(r, 20000))]);
    if (!this.lid || !this.lidLangs) return null;
    const id = ++this.seq, langs = this.lidLangs;
    const m = await new Promise<Msg>(resolve => {
      this.waiters.set(id, resolve);
      const copy = x.slice();
      this.lid!.postMessage({ type: "predict", id, x: copy }, [copy.buffer]);
    });
    this.waiters.delete(id);
    const probs = m.probs as Float32Array | null;
    if (!probs) return null;
    const top = [...probs].map((p, i) => ({ lang: langs[i], p })).sort((a, b) => b.p - a.p).slice(0, 5);
    return { lang: top[0].lang, p: top[0].p, top };
  }

  /** The demo's file flow: all the speech tinylid can take (≤ 30 s), else shorter windows; sure → that language. */
  async autoLanguage(x: Float32Array): Promise<{ lang: string; lid: LidResult | null; mode: TranscribeResult["lidMode"] }> {
    const sp = speechOnly(x);
    const spSec = sp.length / 16000;
    let first: LidResult | null = null, r: LidResult | null = null;
    for (const [sec, minP] of [[Math.min(30, spSec), 0.6] as [number, number], ...[...LID_AT].reverse()]) {
      if (sec < 0.5 || sp.length < sec * 16000) continue;
      const d = await this.detect(sp.slice(0, Math.floor(sec * 16000)));
      if (!d) break;
      r = { ...d, sure: d.p >= minP && d.lang !== "other", sec };
      first = first || r;
      if (r.sure) break;
    }
    if (r?.sure && r.lang in MODEL_OF) return { lang: r.lang, lid: r, mode: "sure" };
    const t = first && !first.sure ? first.top.find(t => t.lang in MODEL_OF && t.p >= 0.1) : null;
    if (t && t.p >= LID_MOVE) return { lang: t.lang, lid: first, mode: "likeliest" };
    return { lang: "en", lid: first, mode: "fallback" };
  }

  async transcribe(
    x: Float32Array,
    choice: { auto: true } | { auto: false; model: number; code: string },
    cb: { onStage?: (s: string) => void; onProgress?: (p: number) => void; onWords?: (w: Word[]) => void } = {},
  ): Promise<TranscribeResult> {
    await this.init();
    let mi: number, code: string, lid: LidResult | null = null, lidMode: TranscribeResult["lidMode"] = "manual";
    if (choice.auto) {
      cb.onStage?.("Detecting language with tinylid…");
      const a = await this.autoLanguage(x);
      lid = a.lid; lidMode = a.mode;
      mi = MODEL_OF[a.lang];
      code = modelCode(MODELS[mi].file, a.lang);
    } else { mi = choice.model; code = choice.code; }
    const file = MODELS[mi].file;
    cb.onStage?.(this.isLoaded(file) ? "Loading model…" : `Fetching ${MODELS[mi].name} model…`);
    await this.ensureModel(mi);
    cb.onStage?.("Transcribing in WebAssembly…");
    const id = ++this.seq, words: Word[] = [];
    const pcm = x.slice();
    const done = await new Promise<Msg>((resolve, reject) => {
      this.waiters.set(id, m => {
        if (m.type === "words") { const ws = m.words as Word[]; words.push(...ws); cb.onWords?.(words.slice()); }
        else if (m.type === "progress") cb.onProgress?.(m.done as number);
        else if (m.type === "filedone") resolve(m);
        else if (m.type === "error") reject(new Error(String(m.text)));
      });
      this.asr!.postMessage({ type: "file", id, file, lang: code, x: pcm }, [pcm.buffer]);
    });
    this.waiters.delete(id);
    cb.onProgress?.(1);
    return { words, lang: (done.lang as string) || code, file, lid, lidMode, ms: done.ms as number, rtf: done.rtf as number, duration: x.length / 16000 };
  }
}
