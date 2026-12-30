import type { Word } from "../lib/types";
export const W = (text: string, start: number, end: number, join?: boolean): Word => ({ text, start, end, ...(join ? { join } : {}) });
export const SAMPLE: Word[] = [
  W("Welcome", 0.3, 0.7), W("to", 0.7, 0.8), W("TinyASR", 0.8, 1.4), W("Studio.", 1.4, 2.0),
  W("Everything", 2.4, 2.9), W("you", 2.9, 3.0), W("hear", 3.0, 3.2), W("is", 3.2, 3.3), W("transcribed", 3.3, 3.9),
  W("right", 3.9, 4.1), W("here", 4.1, 4.3), W("in", 4.3, 4.4), W("your", 4.4, 4.6), W("browser.", 4.6, 5.2),
];
