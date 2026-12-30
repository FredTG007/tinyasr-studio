import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Pin, Search, Sparkles } from "lucide-react";
import { MODELS, distinctLanguages, filterLanguages, selectorOptions, type LanguageOption } from "../lib/models";
import { cx } from "./ui";

export type LangChoice = "auto" | string;

export function LanguageSelect({ value, onChange, disabled }: { value: LangChoice; onChange: (v: LangChoice) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { pinned, rest } = useMemo(selectorOptions, []);
  const all = useMemo(() => [...pinned, ...rest], [pinned, rest]);
  const nLang = useMemo(() => distinctLanguages().length, []);
  const filtered = useMemo(() => filterLanguages(rest, q), [rest, q]);
  const pinnedF = useMemo(() => filterLanguages(pinned, q), [pinned, q]);
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const cur = all.find(o => o.code === value);
  const pick = (v: LangChoice) => { onChange(v); setOpen(false); setQ(""); };

  const Row = ({ o }: { o: LanguageOption }) => (
    <button onClick={() => pick(o.code)} data-lang={o.code}
      className={cx("flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-ink-700", value === o.code && "bg-ink-700")}>
      <span className="flex-1 truncate text-slate-200">{o.label}{o.native && o.native !== o.label && <span className="ml-1.5 text-slate-500">{o.native}</span>}</span>
      <span className="shrink-0 font-mono text-[10.5px] text-slate-500">{o.code}</span>
      {value === o.code && <Check size={13} className="text-signal" />}
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <button data-testid="language-select" disabled={disabled} onClick={() => setOpen(o => !o)}
        className="flex h-10 w-full items-center gap-2 rounded-lg border hairline bg-ink-850 px-3 text-left text-[13px] hover:border-slate-500/40 disabled:opacity-50">
        {value === "auto" ? <Sparkles size={14} className="text-signal" /> : <span className="font-mono text-[11px] text-signal">{value}</span>}
        <span className="flex-1 truncate text-slate-100">{value === "auto" ? "Auto-detect (tinylid)" : cur?.label ?? value}</span>
        <span className="hidden truncate text-[11px] text-slate-500 xl:inline">{value === "auto" ? `${nLang} languages` : cur ? MODELS[cur.model].file : ""}</span>
        <ChevronDown size={14} className="text-slate-500" />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border hairline bg-ink-850 p-1.5 shadow-2xl shadow-black/60">
          <div className="mb-1 flex items-center gap-2 rounded-lg border hairline bg-ink-900 px-2.5">
            <Search size={13} className="text-slate-500" />
            <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${all.length} language codes…`} data-testid="language-search"
              className="h-8 w-full bg-transparent text-[13px] text-slate-100 outline-none placeholder:text-slate-600" />
          </div>
          <div className="max-h-[320px] overflow-auto scroll-thin">
            {!q && (
              <button onClick={() => pick("auto")}
                className={cx("flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-ink-700", value === "auto" && "bg-ink-700")}>
                <Sparkles size={14} className="text-signal" />
                <span className="flex-1"><span className="text-slate-100">Auto-detect</span> <span className="text-slate-500">tinylid spoken-language ID</span></span>
                {value === "auto" && <Check size={13} className="text-signal" />}
              </button>
            )}
            {pinnedF.length > 0 && <div className="flex items-center gap-1 px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500"><Pin size={10} />Pinned</div>}
            {pinnedF.map(o => <Row key={o.code} o={o} />)}
            <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">All languages · {filtered.length}</div>
            {filtered.map(o => <Row key={o.code} o={o} />)}
            {filtered.length === 0 && pinnedF.length === 0 && <div className="px-3 py-4 text-center text-[12px] text-slate-500">No language matches “{q}”</div>}
          </div>
        </div>
      )}
    </div>
  );
}
