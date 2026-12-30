import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { Btn, Segmented } from "./ui";
import { clockTime } from "../lib/timecode";

export const RATES = [0.75, 1, 1.25, 1.5, 2];

export function Transport({ playing, time, duration, rate, onToggle, onSkip, onRate, compact }: {
  playing: boolean; time: number; duration: number; rate: number; onToggle: () => void; onSkip: (d: number) => void; onRate: (r: number) => void; compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Btn size="icon" variant="ghost" onClick={() => onSkip(-5)} aria-label="Back 5 seconds" title="-5s" data-testid="skip-back"><RotateCcw size={15} /></Btn>
      <button onClick={onToggle} data-testid="play-toggle" aria-label={playing ? "Pause" : "Play"}
        className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink-950 shadow-[0_6px_20px_-6px_rgba(255,255,255,.5)] transition hover:scale-[1.04] active:scale-95">
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="translate-x-[1px]" />}
      </button>
      <Btn size="icon" variant="ghost" onClick={() => onSkip(5)} aria-label="Forward 5 seconds" title="+5s" data-testid="skip-fwd"><RotateCw size={15} /></Btn>
      <div className="ml-1 font-mono text-[13px] tnum text-slate-300" data-testid="timecode">
        <span className="text-white">{clockTime(time)}</span><span className="text-slate-600"> / {clockTime(duration)}</span>
      </div>
      {!compact && (
        <div className="ml-auto">
          <Segmented size="sm" value={rate} onChange={onRate} options={RATES.map(r => ({ value: r, label: `${r}x` }))} />
        </div>
      )}
    </div>
  );
}
