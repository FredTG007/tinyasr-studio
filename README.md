# TinyASR Studio

A private subtitle and voice-note studio that runs entirely in your browser. Speech recognition is
[TinyASR](https://github.com/dkaraush/tinyasr) (Telegram, Apache-2.0) compiled to WebAssembly. The audio never leaves the
device, and there is no server or API cost.

- **Waveform & Transcript editor**: canvas waveform with click and drag scrubbing, ±5 s skip, 0.75–2x speed, clickable
  word and segment timestamps, inline edits, search with a match count, and realtime-factor telemetry.
- **Subtitles & Shorts**: a cue builder (24–42 chars per line, 1–2 lines), Kinetic Bold, Broadcast Clean and Minimal Pill
  styles, active-word highlighting, a live 9:16 phone preview over your video or an animated backdrop, and .srt / .vtt copy
  and download.
- **Voice-Note Markdown**: an editable title, YAML front matter, optional paragraph timestamps, and copy or download as `.md`.
- Inputs: drag and drop or the file picker (MP3/WAV/M4A/MP4/WebM/OGG, decoded with the Web Audio API), the microphone, or
  the bundled sample.
- Languages: auto-detect with **tinylid**, English and German pinned first, and a searchable list of every code across
  the 37 model packs.

```bash
npm install
npm run dev        # http://localhost:5173 (COOP/COEP headers set, so WASM runs multi-threaded)
npm test           # Vitest unit tests
npm run build && npm run preview   # http://localhost:4173
CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome node e2e/verify.mjs   # end-to-end proof
```

The WASM runtime is self-hosted in `public/wasm/`. Model packs (~30–38 MB gzip) download on first use from
`https://dkaraush.github.io/tinyasr/models/` and are kept in the Cache API, which you can view and clear from the
header's Cache popover. `public/sw.js` adds COOP/COEP on static hosts that can't set those headers. Without isolation,
the engine falls back to a single thread.

See `BUILD_REPORT.md` for architecture, verification, and proof.
