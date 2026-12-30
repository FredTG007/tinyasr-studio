# Build Brief: TinyASR Studio (/workspace/tinyasr-studio)

Read `/workspace/CLAUDE.md` first for box mechanics (use `python3`, `/usr/bin/google-chrome` or Playwright chromium in `~/.cache/ms-playwright`, `preflight_guard.py post`, git identity rules, etc.).

## Objective
Build **TinyASR Studio** in `/workspace/tinyasr-studio/` — a flagship, share-worthy, 100% client-side, zero-server **In-Browser Subtitle & Voice-Note Studio** powered by Telegram's Apache 2.0 TinyASR WebAssembly runtime (`https://github.com/dkaraush/tinyasr`).

Reference live demo HTML has already been saved locally at `/workspace/tinyasr-studio/_ref/tinyasr-demo.html` (from `https://dkaraush.github.io/tinyasr/web/`). Inspect it carefully before designing the WASM worker!

## Technical Requirements

### 1. Real TinyASR WebAssembly Integration
- Inspect `/workspace/tinyasr-studio/_ref/tinyasr-demo.html` to extract the exact WASM ABI, worker protocol, `MODELS` list, `MODEL_OF` mapping, `tinylid` language detection, and `tinypar` paragraphing (if present in the WASM/demo; if `tinypar` is not in the browser WASM exports, inspect `https://dkaraush.github.io/tinyasr/web/` and `https://dkaraush.github.io/tinyasr/models/` to see what files exist, and implement clean pause + punctuation paragraphing as fallback while documenting clearly what ran in WASM).
- Download the small WASM runtime files (e.g., `tinyasr.wasm`, `tinyasr-relaxed.wasm`, `sw.js`, etc. referenced by the demo) into `public/wasm/` so the app self-hosts its WASM engine cleanly.
- Fetch the ~30–38 MB `.tzf.gz` language model packs and `tinylid.bin.gz` on demand from `https://dkaraush.github.io/tinyasr/models/` (verify CORS works from localhost). Stream downloads with a real progress bar (MB downloaded / total MB / %) and persist decompressed/raw files in browser Cache API (or IndexedDB) so repeat runs are instant. Include a Cache Manager popover showing cached models, total size, and a "Clear cache" button.
- Configure COOP/COEP headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless` or `require-corp` — test which works cleanly with cross-origin GitHub Pages model fetches!) in `vite.config.ts` for dev and preview servers, and include `public/sw.js` for static hosting fallback. Also ensure graceful single-threaded fallback when `crossOriginIsolated` is false.
- Support language selection across all 75 TinyASR languages:
  - **Auto-detect (tinylid)** as default
  - **English** and **German** pinned prominently at the top of the selector
  - Searchable dropdown for all remaining languages/models.

### 2. Zero-Upload Privacy & Input Sources
- Prominent header privacy badge: **"Audio never leaves your device · $0 API cost"** plus live WASM runtime indicator (Threads / Cache status).
- **Drag-and-drop & File Picker:** MP3, WAV, M4A, MP4, WebM, OGG — decoded 100% in-browser via Web Audio API (`AudioContext.decodeAudioData`), resampled to 16 kHz mono `Float32Array`. If an MP4/WebM video is dropped, retain its object URL so the 9:16 Shorts Preview can render the actual video behind the captions.
- **Live Microphone Recording:** Browser mic capture with live audio level visualizer and Stop → Transcribe workflow.
- **1-Click Bundled Sample Audio:** Generate a realistic, crisp 10–14 second spoken English sample clip (use `/workspace/kokoro-venv/bin/python` if Kokoro TTS is available, otherwise check available TTS on the box; verify with `ffprobe`) and save it to `public/sample-voice-note.wav` (16 kHz mono WAV or MP3, clean speech about TinyASR Studio and local private transcription). Clicking **"Try Sample Audio"** loads it and runs real TinyASR WASM transcription end-to-end.

### 3. Three Flagship Dark-Mode Studio Workflows
Design a sleek, pro-audio / broadcast dark-mode UI (Vite + React + TypeScript + Tailwind CSS + Lucide icons). Deep obsidian/slate surfaces, hairline borders, monospace timecodes, refined typography, zero clutter, responsive on desktop (1440x900) and mobile (390x844).

1. **Synced Waveform & Transcript Editor**
   - Custom HTML5 Canvas interactive waveform rendered from decoded audio peaks, with click/drag playhead scrubbing, play/pause, -5s/+5s skip, playback speed (0.75x, 1x, 1.25x, 1.5x, 2x), and active segment highlight.
   - Word/segment-level clickable timestamps that jump playback to that exact time and highlight the active word/segment as audio plays.
   - Inline text editing for segments/paragraphs, plus instant transcript search with match count and highlighting.
   - Show post-transcription telemetry: detected language (with confidence if from `tinylid`), audio duration, processing time, and speed multiplier (e.g., `42x realtime`).

2. **Subtitles & Shorts Caption Preview**
   - Cue builder controls: max characters per line (e.g. 24–42), max lines per cue (1–2), caption style presets (**Kinetic Bold**, **Broadcast Clean**, **Minimal Pill**), active-word highlight toggle.
   - Live **9:16 Vertical Shorts Preview** inside a crisp phone frame, showing synced captions over either the dropped video or a customizable dark studio backdrop with subtle animated audio bars — playable in real time!
   - Clean `.srt` and `.vtt` export (Copy + Download buttons) plus live syntax-clean preview.

3. **Voice-Note / Meeting Markdown Mode**
   - Clean paragraphed Markdown view with editable document title, YAML/header metadata (Date, Language, Duration, Model, Speed), and toggleable paragraph timestamps.
   - One-click Copy Markdown and Download `.md` buttons.

### 4. Testing & Mandatory Proof
1. **Unit tests (Vitest):** Test SRT formatting, VTT formatting, Markdown generation, cue splitting/wrapping, timecode formatting, audio resampling, and language/model mapping.
2. **Typecheck & Production Build:** `npx tsc --noEmit` and `npm run build` must pass with zero errors.
3. **Real End-to-End Headless Browser Verification (Playwright):**
   - Start `npm run preview` locally.
   - Verify zero console errors and zero uncaught page errors.
   - Capture verification screenshots into `/workspace/tinyasr-studio/proof/`:
     - `desktop-studio.png` (1440x900 initial state)
     - `transcript-loaded.png` (1440x900 AFTER clicking "Try Sample Audio" and completing **real TinyASR WASM transcription**, visibly showing waveform, real transcribed text with timestamps, language, and realtime speed)
     - `shorts-preview.png` (1440x900 on Subtitles & Shorts Caption Preview tab showing 9:16 vertical caption preview)
     - `markdown-mode.png` (1440x900 on Voice-Note / Meeting Markdown tab showing formatted Markdown)
     - `mobile-studio.png` (390x844 mobile viewport)
   - Verify SRT and Markdown export outputs programmatically and save the generated sample outputs to `/workspace/tinyasr-studio/proof/sample-output.srt` and `/workspace/tinyasr-studio/proof/sample-output.md`.
   - Run `python3 /workspace/tools/preflight_guard.py post --file <path> --kind image` on every screenshot in `proof/`.
4. **Clean Git Repo & Report:**
   - Do NOT deploy to Vercel or Grok Build.
   - Add `_ref/` and `node_modules/` to `.gitignore`.
   - Initialize git in `/workspace/tinyasr-studio` and commit with bot identity:
     `git -c user.name="dr-eggbot-v2" -c user.email="dr-eggbot-v2@users.noreply.github.com" commit -m "..."`
   - Write `/workspace/tinyasr-studio/BUILD_REPORT.md` summarizing: architecture, exact WASM/model details (including whether `tinylid` and `tinypar` ran), actual transcribed text from the sample audio, RTF speed, build & test results, preflight post-check outputs, and exact paths to all proof files.
