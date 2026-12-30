import { useEffect, useRef, useState } from "react";
import type { Segment } from "../lib/types";
import { clockTime } from "../lib/timecode";

export function Waveform({ peaks, duration, time, segments, activeSeg, onSeek, height = 132 }: {
  peaks: Float32Array; duration: number; time: number; segments: Segment[]; activeSeg: number | null; onSeek: (t: number) => void; height?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(100, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = cv.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr); c.height = Math.round(height * dpr);
    const g = c.getContext("2d")!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, height);
    const mid = height / 2 + 6, amp = height / 2 - 18;
    const x = (t: number) => (duration > 0 ? (t / duration) * w : 0);
    // ruler
    g.fillStyle = "rgba(148,163,184,0.45)"; g.font = "10px ui-monospace, monospace";
    const step = duration > 120 ? 30 : duration > 40 ? 10 : duration > 12 ? 2 : 1;
    for (let t = 0; t <= duration; t += step) {
      const px = Math.round(x(t)) + 0.5;
      g.fillStyle = "rgba(148,163,184,0.10)"; g.fillRect(px, 14, 1, height - 14);
      g.fillStyle = "rgba(148,163,184,0.45)";
      if (px < w - 24) g.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, px + 3, 10);
    }
    // segment bands
    for (const s of segments) {
      const a = x(s.start), b = x(s.end), on = s.id === activeSeg;
      g.fillStyle = on ? "rgba(94,234,212,0.10)" : "rgba(148,163,184,0.035)";
      g.fillRect(a, 16, Math.max(1, b - a), height - 16);
      if (on) { g.fillStyle = "rgba(94,234,212,0.6)"; g.fillRect(a, 16, Math.max(1, b - a), 2); }
    }
    // bars
    const n = peaks.length / 2, bw = 2, gap = 1, cols = Math.floor(w / (bw + gap));
    const playX = x(time);
    for (let i = 0; i < cols; i++) {
      const p0 = Math.floor((i / cols) * n), p1 = Math.max(p0 + 1, Math.floor(((i + 1) / cols) * n));
      let lo = 0, hi = 0;
      for (let k = p0; k < p1 && k < n; k++) { lo = Math.min(lo, peaks[2 * k]); hi = Math.max(hi, peaks[2 * k + 1]); }
      const px = i * (bw + gap);
      const top = Math.max(1, Math.sqrt(hi) * amp), bot = Math.max(1, Math.sqrt(-lo) * amp);
      g.fillStyle = px < playX ? "#5eead4" : hover !== null && px < hover ? "rgba(94,234,212,0.45)" : "rgba(148,163,184,0.42)";
      g.fillRect(px, mid - top, bw, top + bot);
    }
    // playhead
    g.fillStyle = "#f8fafc"; g.fillRect(Math.round(playX), 14, 1.5, height - 14);
    g.beginPath(); g.moveTo(playX - 5, 14); g.lineTo(playX + 6.5, 14); g.lineTo(playX + 0.75, 21); g.closePath(); g.fill();
  }, [peaks, duration, time, segments, activeSeg, w, height, hover]);

  const tAt = (clientX: number) => {
    const r = cv.current!.getBoundingClientRect();
    return Math.max(0, Math.min(duration, ((clientX - r.left) / r.width) * duration));
  };

  return (
    <div ref={wrap} className="relative select-none" data-testid="waveform">
      <canvas
        ref={cv}
        style={{ width: "100%", height }}
        className="block cursor-pointer touch-none"
        onPointerDown={e => { dragging.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); onSeek(tAt(e.clientX)); }}
        onPointerMove={e => {
          const r = cv.current!.getBoundingClientRect(); setHover(e.clientX - r.left);
          if (dragging.current) onSeek(tAt(e.clientX));
        }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerLeave={() => setHover(null)}
      />
      {hover !== null && duration > 0 && (
        <div className="pointer-events-none absolute top-0 rounded bg-ink-600 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 tnum"
          style={{ left: Math.min(w - 64, Math.max(0, hover - 28)) }}>{clockTime((hover / w) * duration)}</div>
      )}
    </div>
  );
}
