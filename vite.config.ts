/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Cross-origin isolation (SharedArrayBuffer → TinyASR's multi-threaded WASM build). Both COEP values were tested
// against the GitHub Pages model host (it answers fetches with Access-Control-Allow-Origin: *); see BUILD_REPORT.md.
const COEP = process.env.TINYASR_COEP || "require-corp";
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": COEP,
  "Cross-Origin-Resource-Policy": "same-origin",
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
  test: { environment: "node", include: ["src/test/**/*.test.ts"] },
});
