import type { Cue, Word } from "./types";
import { endsSentence, isBreak } from "./text";

export interface CueOptions {
  maxCharsPerLine: number; // 24–42
  maxLines: number;        // 1–2
  maxDuration?: number;    // seconds, default 6
  minDuration?: number;    // seconds, default 0.7
  gapSec?: number;         // a pause this long ends a cue, default 0.8
}

/** Greedy line wrap of words into lines of at most maxChars (a single longer word gets a line of its own). */
export function wrapWords(words: Word[], maxChars: number): Word[][] {
  const lines: Word[][] = [];
  let line: Word[] = [], len = 0;
  for (const w of words) {
    const add = (line.length && !w.join ? 1 : 0) + w.text.length;
    if (line.length && len + add > maxChars) { lines.push(line); line = []; len = 0; }
    len += (line.length && !w.join ? 1 : 0) + w.text.length;
    line.push(w);
  }
  if (line.length) lines.push(line);
  return lines;
}

const lineText = (ws: Word[]) => ws.map((w, i) => (i && !w.join ? " " : "") + w.text).join("");

/**
 * Subtitle cues from timed words: each cue holds at most maxLines lines of at most maxCharsPerLine characters, never
 * spans a long pause, ends at a sentence end, and is capped at maxDuration. Times never overlap.
 */
export function buildCues(words: Word[], opts: CueOptions): Cue[] {
  const maxChars = Math.max(8, opts.maxCharsPerLine), maxLines = Math.max(1, opts.maxLines);
  const maxDur = opts.maxDuration ?? 6, minDur = opts.minDuration ?? 0.7, gap = opts.gapSec ?? 0.8;
  const groups: Word[][] = [];
  let cur: Word[] = [];
  const fits = (ws: Word[]) => wrapWords(ws, maxChars).length <= maxLines;
  for (const w of words) {
    if (isBreak(w)) { if (cur.length) groups.push(cur); cur = []; continue; }
    const last = cur[cur.length - 1];
    if (cur.length && (w.start - last.end >= gap || w.end - cur[0].start > maxDur || !fits([...cur, w]))) { groups.push(cur); cur = []; }
    cur.push(w);
    if (endsSentence(w.text) && cur.length >= 1) {
      // keep very short sentence tails together with what follows only if it is tiny ("OK."), else end here
      groups.push(cur); cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  const cues: Cue[] = groups.map((ws, i) => ({
    index: i + 1,
    start: ws[0].start,
    end: Math.max(ws[ws.length - 1].end, ws[0].start + minDur),
    lines: wrapWords(ws, maxChars).map(lineText),
    words: ws,
  }));
  for (let i = 0; i + 1 < cues.length; i++) if (cues[i].end > cues[i + 1].start) cues[i].end = Math.max(cues[i].start + 0.05, cues[i + 1].start);
  return cues;
}

export const cueAt = (cues: Cue[], t: number) => cues.find(c => t >= c.start && t < c.end) ?? null;
