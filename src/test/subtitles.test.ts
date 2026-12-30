import { describe, expect, it } from "vitest";
import { buildCues, wrapWords } from "../lib/cues";
import { toSRT, toVTT } from "../lib/subtitles";
import { SAMPLE, W } from "./fixtures";

describe("cue splitting & wrapping", () => {
  it("wraps words greedily within the limit", () => {
    const lines = wrapWords(SAMPLE.slice(4), 24).map(l => l.map(w => w.text).join(" "));
    expect(lines).toEqual(["Everything you hear is", "transcribed right here", "in your browser."]);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(24);
  });
  it("keeps a single over-long word on its own line", () => {
    expect(wrapWords([W("supercalifragilisticexpialidocious", 0, 1), W("ok", 1, 2)], 10).length).toBe(2);
  });
  it("respects max lines, sentence ends and never overlaps", () => {
    const cues = buildCues(SAMPLE, { maxCharsPerLine: 24, maxLines: 1 });
    expect(cues[0].lines).toEqual(["Welcome to TinyASR"]);
    expect(cues[1].lines).toEqual(["Studio."]);
    for (const c of cues) {
      expect(c.lines.length).toBe(1);
      for (const l of c.lines) expect(l.length).toBeLessThanOrEqual(24);
    }
    for (let i = 1; i < cues.length; i++) expect(cues[i - 1].end).toBeLessThanOrEqual(cues[i].start);
    expect(cues.flatMap(c => c.words).length).toBe(SAMPLE.length);
  });
  it("two-line cues hold more words", () => {
    const one = buildCues(SAMPLE, { maxCharsPerLine: 32, maxLines: 1 }), two = buildCues(SAMPLE, { maxCharsPerLine: 32, maxLines: 2 });
    expect(two.length).toBeLessThan(one.length);
    expect(two[0].lines.join(" ")).toBe("Welcome to TinyASR Studio.");
  });
  it("splits on long pauses and tinypar breaks", () => {
    const ws = [W("one", 0, 0.3), W("two", 2.0, 2.3), W("\n\n", 2.3, 2.3, true), W("three", 2.4, 2.8)];
    expect(buildCues(ws, { maxCharsPerLine: 40, maxLines: 2 }).map(c => c.lines.join(" "))).toEqual(["one", "two", "three"]);
  });
  it("enforces a minimum duration", () => {
    const c = buildCues([W("Hi.", 1, 1.1)], { maxCharsPerLine: 40, maxLines: 2 });
    expect(c[0].end - c[0].start).toBeCloseTo(0.7);
  });
});

describe("SRT / VTT", () => {
  const cues = buildCues(SAMPLE, { maxCharsPerLine: 32, maxLines: 2 });
  it("formats SRT", () => {
    const srt = toSRT(cues);
    expect(srt.startsWith("1\n00:00:00,300 --> 00:00:02,000\nWelcome to TinyASR Studio.\n\n2\n")).toBe(true);
    const blocks = srt.trim().split(/\n\n/);
    expect(blocks.length).toBe(cues.length);
    for (const [i, b] of blocks.entries()) {
      const [n, t] = b.split("\n");
      expect(n).toBe(String(i + 1));
      expect(t).toMatch(/^\d\d:\d\d:\d\d,\d{3} --> \d\d:\d\d:\d\d,\d{3}$/);
    }
  });
  it("formats VTT", () => {
    const vtt = toVTT(cues);
    expect(vtt.startsWith("WEBVTT\n")).toBe(true);
    expect(vtt).toContain("00:00:00.300 --> 00:00:02.000\nWelcome to TinyASR Studio.");
    expect(vtt).not.toMatch(/\d,\d{3} -->/);
  });
  it("escapes arrows inside text", () => {
    expect(toSRT([{ index: 1, start: 0, end: 1, lines: ["a --> b"], words: [] }])).toContain("a → b");
  });
});
