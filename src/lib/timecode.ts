const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, "0");

function split(sec: number) {
  const ms = Math.max(0, Math.round((Number.isFinite(sec) ? sec : 0) * 1000));
  return { h: Math.floor(ms / 3600000), m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60, ms: ms % 1000 };
}

/** SRT timecode: 00:01:02,345 */
export function srtTime(sec: number): string {
  const t = split(sec);
  return `${pad(t.h)}:${pad(t.m)}:${pad(t.s)},${pad(t.ms, 3)}`;
}

/** WebVTT timecode: 00:01:02.345 */
export function vttTime(sec: number): string {
  const t = split(sec);
  return `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}.${pad(t.ms, 3)}`;
}

/** Studio display: mm:ss.cc (h:mm:ss.cc past an hour) */
export function clockTime(sec: number): string {
  const t = split(sec);
  const cs = pad(Math.floor(t.ms / 10));
  return t.h ? `${t.h}:${pad(t.m)}:${pad(t.s)}.${cs}` : `${pad(t.m)}:${pad(t.s)}.${cs}`;
}

/** Short stamp for paragraphs / chips: mm:ss (h:mm:ss past an hour) */
export function shortTime(sec: number): string {
  const t = split(sec);
  return t.h ? `${t.h}:${pad(t.m)}:${pad(t.s)}` : `${pad(t.m)}:${pad(t.s)}`;
}
