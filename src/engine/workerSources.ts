// Worker sources for the TinyASR WebAssembly engine. Adapted from the official TinyASR web demo
// (https://github.com/dkaraush/tinyasr, web/index.html, Apache-2.0): the same WASM ABI (tinyasr_* / tinylid_* exports,
// env.now / env.parallel_for / env.memory imports) and the same shared-memory helper-thread protocol.
// Each worker is started from a Blob of THREADS + its own source.

export const THREADS_SRC = String.raw`
let MEM, H = 0, ctl, runTask;
const mem = () => new Uint8Array(MEM.buffer);
function str(p) { if (!p) return null; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); }
const SPIN = 2000;
function parallel_for(n, task, ctx) {
  ctl[1] = n; ctl[4] = task; ctl[5] = ctx; Atomics.store(ctl, 2, 0); Atomics.store(ctl, 3, 0);
  Atomics.add(ctl, 0, 1); Atomics.notify(ctl, 0);
  for (;;) { const i = Atomics.add(ctl, 2, 1); if (i >= n) break; runTask(task, ctx, i); }
  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < H; k++) if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
}
async function instantiate(m, name) {
  const now = () => performance.now() / 1000;
  if (m.mt && m.threads > 1 && self.crossOriginIsolated && typeof SharedArrayBuffer === "function") {
    const helpers = [];
    let src, timeout;
    try {
      MEM = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });
      ctl = new Int32Array(new SharedArrayBuffer(64));
      const mod = new WebAssembly.Module(m.mt);
      const ex = new WebAssembly.Instance(mod, { env: { memory: MEM, now, parallel_for } }).exports;
      runTask = ex[name + "_web_task"];
      if (!runTask) throw new Error("not a threaded build");
      const STACK = 1 << 20, alloc = ex[name + "_alloc"];
      src = URL.createObjectURL(new Blob([m.helper], { type: "text/javascript" }));
      await new Promise((resolve, reject) => {
        let up = 0;
        timeout = setTimeout(() => reject(new Error("helper startup timed out")), 10000);
        for (let k = 1; k < m.threads; k++) {
          const w = new Worker(src);
          helpers.push(w);
          w.onerror = w.onmessageerror = e => { e.preventDefault(); reject(e); };
          w.onmessage = () => { if (++up === m.threads - 1) resolve(); };
          w.postMessage({ mod, name, memory: MEM, ctl, top: alloc(STACK) + STACK, tls: alloc(ex.__tls_size.value), spin: SPIN });
        }
      });
      H = helpers.length;
      for (const w of helpers) w.onerror = w.onmessageerror = w.onmessage = null;
      return ex;
    } catch (err) {
      helpers.forEach(w => w.terminate());
      runTask = null; H = 0;
      postMessage({ type: "log", text: name + ": using one thread (" + (err && err.message || err) + ")" });
    } finally {
      clearTimeout(timeout);
      if (src) URL.revokeObjectURL(src);
    }
  }
  const ex = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now } }).exports;
  MEM = ex.memory;
  return ex;
}
`;

export const HELPER_SRC = String.raw`
onmessage = ev => {
  const w = ev.data;
  const e = new WebAssembly.Instance(w.mod, { env: { memory: w.memory, now: () => performance.now() / 1000, parallel_for: () => { throw new Error("nested parallel step"); } } }).exports;
  e.__stack_pointer.value = w.top; e.__wasm_init_tls(w.tls);
  postMessage("up");
  const ctl = w.ctl, runTask = e[w.name + "_web_task"]; let seen = 0;
  for (;;) {
    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) if (k > w.spin) Atomics.wait(ctl, 0, seen);
    seen = Atomics.load(ctl, 0);
    const n = ctl[1], task = ctl[4], ctx = ctl[5];
    for (;;) { const i = Atomics.add(ctl, 2, 1); if (i >= n) break; runTask(task, ctx, i); }
    Atomics.add(ctl, 3, 1); Atomics.notify(ctl, 3);
  }
};
`;

// Recognition worker. Protocol:
//  {type:"init", wasm, mt, threads, helper, vad, para} -> {type:"ready", threads, version, para}
//  {type:"model", file, buf} -> {type:"loaded", file, ms, langs}
//  {type:"file", id, file, lang, x} -> {type:"words", id, words}* {type:"progress", id, done} {type:"filedone", id, ms, rtf, lang}
export const ASR_SRC = String.raw`
let x = null;
const models = {};
const BEAM = 1;
let vad = null, para = null, paraOk = false;
function put(b) { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; }
function cstr(s) { return put(new TextEncoder().encode(s + "\0")); }
function free([p, n]) { x.tinyasr_dealloc(p, n); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}
function load(file, buf) {
  if (models[file]) return models[file];
  const a = put(new Uint8Array(buf)), v = put(vad), err = x.tinyasr_alloc(256);
  const m = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a); free(v);
  const e = str(err); x.tinyasr_dealloc(err, 256);
  if (!m) throw new Error(e || "could not load " + file);
  if (para) {
    const pb = put(para), pe = x.tinyasr_alloc(256);
    paraOk = x.tinyasr_set_para(m, pb[0], pb[1], pe, 256) === 1;
    free(pb); x.tinyasr_dealloc(pe, 256);
  }
  if (H) x.tinyasr_set_parallel_for(m, x.tinyasr_web_parallel_for(), 0, H + 1);
  models[file] = m;
  return m;
}
function create(make, lang) {
  const l = cstr(lang || ""), err = x.tinyasr_alloc(512);
  mem()[err] = 0;
  const p = make(l[0], err, 512), e = str(err);
  free(l); x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(e || "could not start recognition");
  return p;
}
onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad);
      para = m.para ? new Uint8Array(m.para) : null;
      x = await instantiate(m, "tinyasr");
      postMessage({ type: "ready", threads: H + 1, version: x.tinyasr_version ? x.tinyasr_version() : null, exports: Object.keys(x).length });
    } else if (m.type === "model") {
      const t = performance.now();
      const h = load(m.file, m.buf);
      const langs = [];
      if (x.tinyasr_lang_count) for (let i = 0, n = x.tinyasr_lang_count(h); i < n; i++) langs.push(str(x.tinyasr_lang(h, i)));
      postMessage({ type: "loaded", file: m.file, ms: performance.now() - t, langs, para: paraOk });
    } else if (m.type === "file") {
      const t = performance.now();
      const totalSec = m.x.length / 16000;
      const f = create((l, err, n) => x.tinyasr_file_new(models[m.file], l, BEAM, err, n), m.lang);
      const drain = () => {
        for (let r; (r = x.tinyasr_file_next(f));) {
          postMessage({ type: "words", id: m.id, words: JSON.parse(str(r)) });
          postMessage({ type: "progress", id: m.id, done: totalSec > 0 ? Math.min(1, x.tinyasr_file_position(f) / totalSec) : 1 });
        }
      };
      for (let off = 0; off < m.x.length; off += 80000) {
        const ch = m.x.subarray(off, Math.min(off + 80000, m.x.length));
        withPcm(ch, p => x.tinyasr_file_push(f, p, ch.length));
        drain();
        postMessage({ type: "progress", id: m.id, done: Math.min(1, (off + ch.length) / m.x.length) * 0.9 });
      }
      x.tinyasr_file_finish(f);
      drain();
      const lang = str(x.tinyasr_file_lang(f));
      x.tinyasr_file_free(f);
      const ms = performance.now() - t;
      postMessage({ type: "filedone", id: m.id, ms, rtf: ms / 1000 / totalSec, lang });
    }
  } catch (err) { postMessage({ type: "error", id: m.id, text: String(err && err.stack || err) }); }
};
`;

// tinylid worker: {type:"init", wasm, mt, threads, helper, model} -> {type:"ready", langs, threads};
// {type:"predict", id, x} -> {type:"probs", id, probs}
export const LID_SRC = String.raw`
let ex, h, n;
onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      ex = await instantiate(m, "tinyasr");
      const b = new Uint8Array(m.model), p = ex.tinylid_alloc(b.length);
      mem().set(b, p);
      h = ex.tinylid_load(p, b.length); ex.tinylid_dealloc(p, b.length);
      if (H) ex.tinylid_set_parallel_for(h, ex.tinyasr_web_parallel_for(), 0, H + 1);
      n = ex.tinylid_num_languages(h);
      const langs = [];
      for (let i = 0; i < n; i++) langs.push(str(ex.tinylid_language(h, i)));
      postMessage({ type: "ready", langs, threads: H + 1 });
    } else if (m.type === "predict") {
      const a = ex.tinylid_alloc(m.x.length * 4), o = ex.tinylid_alloc(n * 4);
      new Float32Array(MEM.buffer, a, m.x.length).set(m.x);
      const predict = H ? ex.tinylid_predict_parallel : ex.tinylid_predict;
      const rc = predict(h, a, m.x.length, 16000, 0, o);
      const probs = new Float32Array(MEM.buffer, o, n).slice();
      ex.tinylid_dealloc(a, m.x.length * 4); ex.tinylid_dealloc(o, n * 4);
      postMessage({ type: "probs", id: m.id, probs: rc === 0 ? probs : null });
    }
  } catch (err) { postMessage({ type: "error", id: m.id, text: String(err && err.stack || err) }); }
};
`;
