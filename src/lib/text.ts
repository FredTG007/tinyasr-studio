import type { Word } from "./types";

export const isBreak = (w: Word) => w.text === "\n" || w.text === "\n\n";
export const endsSentence = (t: string) => /[.!?。？！؟।۔…]["'”’»)\]]*$/.test(t);

/** Words joined as text: a space before each word unless it is joined to the one before. */
export function joinWords(words: Word[]): string {
  let out = "";
  for (const w of words) {
    if (isBreak(w)) continue;
    out += (out && !w.join ? " " : "") + w.text;
  }
  return out.trim();
}

/** Edited text back into timed words: times spread over [start, end] in proportion to word length. */
export function retimeWords(text: string, start: number, end: number): Word[] {
  const toks = text.trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const weights = toks.map(t => Math.max(1, t.length));
  const total = weights.reduce((a, b) => a + b, 0);
  const span = Math.max(0.01, end - start);
  let t = start;
  return toks.map((text, i) => {
    const d = (weights[i] / total) * span;
    const w = { text, start: +t.toFixed(3), end: +(t + d).toFixed(3) };
    t += d;
    return w;
  });
}
