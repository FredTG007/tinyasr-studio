// Real end-to-end check of the production build (vite preview): real TinyASR WASM transcription of the bundled sample.
// Usage: node e2e/verify.mjs [baseUrl] [--quick]   (--quick: isolation + engine boot only, for the COEP comparison)
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "http://localhost:4173";
const QUICK = process.argv.includes("--quick");
const PROOF = path.resolve(import.meta.dirname, "..", "proof");
fs.mkdirSync(PROOF, { recursive: true });
const out = { base: BASE, consoleErrors: [], pageErrors: [], checks: {} };
const check = (name, ok, detail) => { out.checks[name] = { ok: !!ok, detail }; console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail !== undefined ? " — " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : ""}`); };

const exe = process.env.CHROME || undefined;
const browser = await chromium.launch({ executablePath: exe, args: ["--enable-features=SharedArrayBuffer", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await ctx.newPage();
page.on("console", m => { if (m.type() === "error") out.consoleErrors.push(m.text()); });
page.on("pageerror", e => out.pageErrors.push(String(e)));

await page.goto(BASE, { waitUntil: "networkidle" });
const iso = await page.evaluate(() => ({ crossOriginIsolated: self.crossOriginIsolated, sab: typeof SharedArrayBuffer, cores: navigator.hardwareConcurrency }));
check("cross-origin isolated", iso.crossOriginIsolated, iso);
await page.waitForFunction(() => /thread/.test(document.querySelector('[data-testid="runtime-indicator"]')?.textContent || ""), null, { timeout: 120000 });
const runtime = await page.textContent('[data-testid="runtime-indicator"]');
check("engine booted (WASM + VAD + tinypar from GitHub Pages)", /thread/.test(runtime), runtime);
check("privacy badge", (await page.textContent('[data-testid="privacy-badge"]')).includes("Audio never leaves your device · $0 API cost"));
if (QUICK) {
  out.quick = true;
  await page.waitForTimeout(1500);
  check("no console errors", out.consoleErrors.length === 0, out.consoleErrors);
  check("no page errors", out.pageErrors.length === 0, out.pageErrors);
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(Object.values(out.checks).every(c => c.ok) ? 0 : 1);
}
await page.waitForFunction(() => /tinylid \d+ classes/.test(document.body.textContent || ""), null, { timeout: 120000 });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(PROOF, "desktop-studio.png") });

// language selector: auto default, en/de pinned, searchable
await page.click('[data-testid="language-select"]');
const pinned = await page.$$eval("[data-lang]", els => els.slice(0, 2).map(e => e.getAttribute("data-lang")));
check("English + German pinned first", pinned.join(",") === "en,de", pinned);
const nAll = await page.$$eval("[data-lang]", els => els.length);
check("all language codes offered", nAll === 94, nAll);
await page.fill('[data-testid="language-search"]', "deutsch");
const found = await page.$$eval("[data-lang]", els => els.map(e => e.getAttribute("data-lang")));
check("language search", found.length === 1 && found[0] === "de", found);
await page.keyboard.press("Escape");
await page.mouse.click(1300, 860);
check("auto-detect is default", (await page.textContent('[data-testid="language-select"]')).includes("Auto-detect"));

// real transcription
const t0 = Date.now();
await page.click('[data-testid="try-sample"]');
let sawProgress = null;
const progressPoll = setInterval(async () => { try { const t = await page.textContent('[data-testid="download-progress"]', { timeout: 200 }); if (t && /MB/.test(t)) sawProgress = t; } catch {} }, 250);
await page.waitForSelector('[data-testid="telemetry"]', { timeout: 300000 });
clearInterval(progressPoll);
const firstRunMs = Date.now() - t0;
check("model download progress shown (MB / MB / %)", !!sawProgress, sawProgress);
const r = await page.evaluate(() => window.__tinyasr);
out.transcript = r.text; out.result = { lang: r.result.lang, file: r.result.file, lid: r.result.lid, lidMode: r.result.lidMode, ms: r.result.ms, rtf: r.result.rtf, speed: 1 / r.result.rtf, duration: r.result.duration, words: r.result.words.length, firstWords: r.result.words.slice(0, 6) };
out.engineInfo = r.info; out.firstRunWallMs = firstRunMs;
check("real transcript produced", r.result.words.length > 10 && /tiny/i.test(r.text) && /browser|device/i.test(r.text), r.text);
check("tinylid detected English", r.result.lid && r.result.lid.lang === "en", r.result.lid && { lang: r.result.lid.lang, p: r.result.lid.p, sure: r.result.lid.sure });
check("word timestamps", r.result.words.every(w => typeof w.start === "number" && typeof w.end === "number" && w.end >= w.start));
const segCount = await page.$$eval('[data-testid="segment"]', e => e.length);
check("transcript segments rendered", segCount >= 2, segCount);
// click second segment timestamp → playback jumps and highlights
const stamps = await page.$$('[data-testid="segment-time"]');
await stamps[1].click();
await page.waitForTimeout(200);
const tc = await page.textContent('[data-testid="timecode"]');
check("timestamp click seeks", !tc.startsWith("00:00.00"), tc);
check("active segment highlighted", (await page.$$('[data-testid="segment"][data-active]')).length === 1);
// play a moment to prove playback advances
await page.click('[data-testid="play-toggle"]');
await page.waitForTimeout(900);
await page.click('[data-testid="play-toggle"]');
const tc2 = await page.textContent('[data-testid="timecode"]');
check("playback advances", tc2 !== tc, { before: tc, after: tc2 });
// search
await page.fill('[data-testid="transcript-search"]', "browser");
const sc = await page.textContent('[data-testid="search-count"]');
check("search match count", /^[1-9]\d* match/.test(sc), sc);
check("search highlighting", (await page.$$("mark.hit")).length >= 1);
await page.fill('[data-testid="transcript-search"]', "");
await page.screenshot({ path: path.join(PROOF, "transcript-loaded.png") });

// Shorts tab
await page.click('[data-testid="tab-shorts"]');
await stampsSeek(page, 3.2);
await page.waitForTimeout(400);
const cap = await page.textContent('[data-testid="shorts-caption"]');
check("9:16 caption overlay shows a cue", cap.trim().length > 0, cap);
const box = await page.$eval('[data-testid="shorts-screen"]', e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
check("phone screen is 9:16", Math.abs(box.h / box.w - 16 / 9) < 0.02, box);
await page.screenshot({ path: path.join(PROOF, "shorts-preview.png") });
const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="download-srt"]')]);
const srtPath = path.join(PROOF, "sample-output.srt");
await dl.saveAs(srtPath);
const srt = fs.readFileSync(srtPath, "utf8");
const blocks = srt.trim().split(/\n\n/);
const srtOk = blocks.length > 1 && blocks.every((b, i) => { const l = b.split("\n"); return l[0] === String(i + 1) && /^\d\d:\d\d:\d\d,\d{3} --> \d\d:\d\d:\d\d,\d{3}$/.test(l[1]) && l.slice(2).join(" ").trim().length > 0; });
check("SRT export valid", srtOk, `${blocks.length} cues`);
await page.click("text=.vtt");
const vttText = await page.textContent('[data-testid="subtitle-preview"]');
check("VTT preview", vttText.startsWith("WEBVTT") && /\d\d:\d\d:\d\d\.\d{3} --> /.test(vttText));
const [dlv] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="download-vtt"]')]);
await dlv.saveAs(path.join(PROOF, "sample-output.vtt"));
await page.click("text=.srt");

// Markdown tab
await page.click('[data-testid="tab-markdown"]');
await page.waitForSelector('[data-testid="md-preview"]');
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(PROOF, "markdown-mode.png") });
const [dlm] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="download-md"]')]);
const mdPath = path.join(PROOF, "sample-output.md");
await dlm.saveAs(mdPath);
const md = fs.readFileSync(mdPath, "utf8");
check("Markdown export valid", /^---\ntitle: ".+"\ndate: \d{4}-\d\d-\d\d\nlanguage: "English \(en\)"\nduration: "00:1\d"\nmodel: ".+"\nspeed: "\d+(\.\d)?x realtime"\n/.test(md) && /\n# .+\n/.test(md) && /\*\*\[00:00\]\*\* /.test(md), md.slice(0, 400));

// cache: the model pack is in the Cache API; a second run uses it
const cached = await page.evaluate(async () => { const c = await caches.open("tinyasr-studio-models-v1"); return (await c.keys()).map(k => k.url.split("/").pop()); });
check("model packs cached", cached.includes("en-ru-uk.tzf.gz") && cached.includes("tinylid.bin.gz"), cached);
await page.click('[data-testid="cache-button"]');
await page.waitForSelector('[data-testid="cache-popover"]');
check("cache manager lists entries", /en-ru-uk\.tzf\.gz/.test(await page.textContent('[data-testid="cache-popover"]')));
await page.click('[data-testid="cache-button"]');

// mobile viewport, same browser profile (cache warm) → second run from cache
await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: "networkidle" });
await page.waitForFunction(() => /thread/.test(document.querySelector('[data-testid="runtime-indicator"]')?.textContent || ""), null, { timeout: 120000 });
const t1 = Date.now();
await page.click('[data-testid="try-sample"]');
await page.waitForSelector('[data-testid="telemetry"]', { timeout: 120000 });
out.secondRunWallMs = Date.now() - t1;
check("second run served from cache (fast)", out.secondRunWallMs < firstRunMs, { first: firstRunMs, second: out.secondRunWallMs });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("mobile: no horizontal overflow", overflow <= 0, overflow);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: path.join(PROOF, "mobile-studio.png") });
await page.screenshot({ path: path.join(PROOF, "mobile-studio-full.png"), fullPage: true });

// dropped video: decoded in-browser, transcribed, and shown behind the captions in the 9:16 preview
await page.setViewportSize({ width: 1440, height: 900 });
await page.setInputFiles('[data-testid="file-input"]', path.resolve(import.meta.dirname, "fixtures", "sample-video.webm"));
await page.waitForFunction(() => /sample-video\.webm/.test(document.querySelector('[data-testid="player-panel"]')?.textContent || "") && document.querySelector('[data-testid="telemetry"]'), null, { timeout: 120000 });
const vres = await page.evaluate(() => window.__tinyasr);
check("video file (WebM) transcribed", vres.result.words.length > 10, vres.text);
await page.click('[data-testid="tab-shorts"]');
await page.waitForSelector('[data-testid="shorts-screen"] video');
await stampsSeek(page, 6.2);
await page.waitForTimeout(600);
const vstate = await page.$eval('[data-testid="shorts-screen"] video', v => ({ src: v.src.slice(0, 5), readyState: v.readyState, w: v.videoWidth, h: v.videoHeight }));
check("dropped video renders behind captions", vstate.src === "blob:" && vstate.w > 0, vstate);
await page.click('[data-testid="style-broadcast"]');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(PROOF, "shorts-video.png") });

// microphone (Chromium fake capture device): record → stop → transcribe pipeline, language fixed to English
await ctx.grantPermissions(["microphone"], { origin: BASE });
await page.click('[data-testid="tab-editor"]');
await page.click('[data-testid="language-select"]');
await page.click('[data-lang="en"]');
await page.click('[data-testid="mic-start"]');
await page.waitForSelector('[data-testid="mic-stop"]', { timeout: 10000 });
await page.waitForTimeout(2500);
const micClock = await page.$eval('[data-testid="mic-stop"]', b => b.parentElement.textContent);
check("mic recording captures audio", /00:0[1-9]/.test(micClock), micClock);
await page.click('[data-testid="mic-stop"]');
await page.waitForFunction(() => /Recording/.test(document.querySelector('[data-testid="job-panel"]')?.textContent || "") && !document.querySelector('[data-testid="job-status"]'), null, { timeout: 60000 });
const micErr = await page.$('[data-testid="job-error"]');
check("mic stop → transcribe pipeline completes", !micErr, micErr ? await micErr.textContent() : "ok (fake device emits a tone, so the transcript may be empty)");

await page.waitForTimeout(500);
check("no console errors", out.consoleErrors.length === 0, out.consoleErrors);
check("no page errors", out.pageErrors.length === 0, out.pageErrors);
fs.writeFileSync(path.join(PROOF, "e2e-results.json"), JSON.stringify(out, null, 2));
await browser.close();
const failed = Object.entries(out.checks).filter(([, c]) => !c.ok).map(([k]) => k);
console.log(failed.length ? `FAILED: ${failed.join(", ")}` : `ALL ${Object.keys(out.checks).length} CHECKS PASSED`);
process.exit(failed.length ? 1 : 0);

async function stampsSeek(page, t) {
  // seek via the waveform-independent path: the phone progress bar
  const bar = await page.$('[data-testid="shorts-screen"] > div:last-child');
  const b = await bar.boundingBox();
  const dur = r.result.duration;
  await page.mouse.click(b.x + (t / dur) * b.width, b.y + b.height / 2);
}
