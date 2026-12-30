import type { Cue } from "./types";
import { srtTime, vttTime } from "./timecode";

const clean = (s: string) => s.replace(/-->/g, "→").replace(/\r?\n/g, " ").trim();

export function toSRT(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.lines.map(clean).join("\n")}\n`).join("\n");
}

export function toVTT(cues: Cue[]): string {
  const body = cues.map((c, i) => `${i + 1}\n${vttTime(c.start)} --> ${vttTime(c.end)}\n${c.lines.map(clean).join("\n")}\n`).join("\n");
  return `WEBVTT\nKind: captions\n\n${body}`;
}
