import { useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { Check, Copy, Download } from "lucide-react";

export function cx(...c: (string | false | null | undefined)[]) { return c.filter(Boolean).join(" "); }

export function Btn({ variant = "ghost", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "solid" | "danger"; size?: "sm" | "md" | "icon" }) {
  return (
    <button
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors outline-none select-none",
        "focus-visible:ring-2 focus-visible:ring-signal/60 disabled:opacity-40 disabled:pointer-events-none",
        size === "sm" && "h-8 px-2.5 text-[12.5px]",
        size === "md" && "h-9 px-3.5 text-[13px]",
        size === "icon" && "h-9 w-9",
        variant === "primary" && "bg-signal text-ink-950 hover:bg-[#7ff0dd] shadow-[0_0_0_1px_rgba(94,234,212,.4),0_8px_24px_-8px_rgba(94,234,212,.45)]",
        variant === "solid" && "bg-ink-700 text-slate-100 hover:bg-ink-600 border hairline",
        variant === "ghost" && "text-slate-300 hover:bg-ink-700/70 hover:text-white border hairline",
        variant === "danger" && "bg-rec text-white hover:bg-rose-400",
        className,
      )}
    />
  );
}

export function Chip({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "signal" | "amber" | "rec"; className?: string }) {
  return (
    <span className={cx(
      "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11.5px] font-medium tnum whitespace-nowrap",
      tone === "slate" && "border-slate-500/20 bg-slate-500/10 text-slate-300",
      tone === "signal" && "border-signal/25 bg-signal/10 text-signal",
      tone === "amber" && "border-amber/25 bg-amber/10 text-amber",
      tone === "rec" && "border-rec/30 bg-rec/10 text-rose-300",
      className,
    )}>{children}</span>
  );
}

export function downloadText(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function CopyBtn({ text, label = "Copy", testId }: { text: string; label?: string; testId?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Btn size="sm" data-testid={testId} onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
      }
      setOk(true); setTimeout(() => setOk(false), 1400);
    }}>
      {ok ? <Check size={14} className="text-signal" /> : <Copy size={14} />}{ok ? "Copied" : label}
    </Btn>
  );
}

export function DownloadBtn({ name, text, type, label = "Download", testId }: { name: string; text: string; type: string; label?: string; testId?: string }) {
  return <Btn size="sm" data-testid={testId} onClick={() => downloadText(name, text, type)}><Download size={14} />{label}</Btn>;
}

export function Segmented<T extends string | number>({ value, options, onChange, size = "md" }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; size?: "sm" | "md" }) {
  return (
    <div className="inline-flex rounded-lg border hairline bg-ink-850 p-0.5">
      {options.map(o => (
        <button key={String(o.value)} onClick={() => onChange(o.value)}
          className={cx("rounded-md px-2.5 font-medium transition-colors tnum", size === "sm" ? "h-7 text-[12px]" : "h-8 text-[12.5px]",
            o.value === value ? "bg-ink-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, testId }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; testId?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-slate-300">
      <span>{label}</span>
      <button role="switch" aria-checked={checked} data-testid={testId} onClick={() => onChange(!checked)}
        className={cx("relative h-5 w-9 rounded-full border transition-colors", checked ? "border-signal/50 bg-signal/30" : "hairline bg-ink-700")}>
        <span className={cx("absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all", checked ? "left-[18px] bg-signal" : "left-0.5 bg-slate-400")} />
      </button>
    </label>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">{children}</div>;
}

export const fmtMB = (b: number) => `${(b / 1e6).toFixed(1)} MB`;
