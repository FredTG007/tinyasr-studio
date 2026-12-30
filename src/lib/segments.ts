import type { Segment, Word } from "./types";
import { endsSentence, isBreak } from "./text";

export interface SegmentOptions {
  /** a pause at least this long ends a segment */
  pauseSec?: number;
  /** a pause at least this long also starts a new paragraph (fallback when tinypar gave none) */
  paraPauseSec?: number;
  /** soft cap on segment length in characters (split at the next word past it) */
  maxChars?: number;
}

/**
 * Transcript segments (the editor's rows) from tinyasr's timed words: a segment ends at a sentence end, a tinypar
 * break ("\n" / "\n\n"), a pause, or past maxChars. Paragraph breaks come from tinypar's "\n\n" when present, else
 * from long pauses.
 */
export function buildSegments(words: Word[], opts: SegmentOptions = {}): Segment[] {
  const pauseSec = opts.pauseSec ?? 0.9, paraPauseSec = opts.paraPauseSec ?? 1.6, maxChars = opts.maxChars ?? 160;
  const segs: Segment[] = [];
  let cur: Word[] = [], chars = 0, pendingPara = false, nextPara = false;
  const flush = () => {
    if (!cur.length) return;
    segs.push({ id: segs.length, start: cur[0].start, end: cur[cur.length - 1].end, words: cur, paraBreak: segs.length > 0 && nextPara });
    cur = []; chars = 0; nextPara = false;
  };
  let prev: Word | null = null;
  for (const w of words) {
    if (isBreak(w)) {
      flush();
      if (w.text === "\n\n") { pendingPara = true; nextPara = true; }
      continue;
    }
    if (prev && cur.length && w.start - prev.end >= pauseSec) {
      const gap = w.start - prev.end;
      flush();
      if (gap >= paraPauseSec) nextPara = true;
    }
    cur.push(w); chars += w.text.length + 1;
    if (endsSentence(w.text) || chars >= maxChars) flush();
    prev = w;
  }
  flush();
  void pendingPara;
  return segs;
}

/** Paragraphs (Markdown mode): segments grouped by their paraBreak flags; very long paragraphs split at sentence ends. */
export function groupParagraphs(segs: Segment[], maxChars = 600): Segment[][] {
  const paras: Segment[][] = [];
  let cur: Segment[] = [], chars = 0;
  for (const s of segs) {
    const len = s.words.reduce((a, w) => a + w.text.length + 1, 0);
    if (cur.length && (s.paraBreak || chars + len > maxChars)) { paras.push(cur); cur = []; chars = 0; }
    cur.push(s); chars += len;
  }
  if (cur.length) paras.push(cur);
  return paras;
}

/** True when tinypar inserted any paragraph / line break into the word stream. */
export const hasTinyparBreaks = (words: Word[]) => words.some(isBreak);
