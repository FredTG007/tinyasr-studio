import { describe, expect, it } from "vitest";
import { buildSegments, groupParagraphs, hasTinyparBreaks } from "../lib/segments";
import { formatSpeed, toMarkdown } from "../lib/markdown";
import { joinWords, retimeWords } from "../lib/text";
import { SAMPLE, W } from "./fixtures";

const meta = { title: "Team sync", date: "2026-12-30", language: "English", languageCode: "en", duration: 75.2, model: "en-ru-uk.tzf · TinyASR WASM", speed: 42.4 };

describe("segments & paragraphs", () => {
  it("splits segments at sentence ends", () => {
    const segs = buildSegments(SAMPLE);
    expect(segs.map(s => joinWords(s.words))).toEqual(["Welcome to TinyASR Studio.", "Everything you hear is transcribed right here in your browser."]);
    expect(segs[1].start).toBe(2.4);
  });
  it("uses tinypar \\n\\n as paragraph breaks", () => {
    const ws = [W("Hello", 0, 0.4), W("there.", 0.4, 0.8), W("\n\n", 0.8, 0.8, true), W("New", 1.0, 1.3), W("topic.", 1.3, 1.8)];
    expect(hasTinyparBreaks(ws)).toBe(true);
    const paras = groupParagraphs(buildSegments(ws));
    expect(paras.length).toBe(2);
  });
  it("falls back to long pauses for paragraphs", () => {
    const ws = [W("First", 0, 0.4), W("thought", 0.4, 0.9), W("Second", 3.0, 3.4), W("thought", 3.4, 3.9)];
    expect(hasTinyparBreaks(ws)).toBe(false);
    expect(groupParagraphs(buildSegments(ws)).length).toBe(2);
  });
  it("retimes edited text across the segment span", () => {
    const ws = retimeWords("Hello brave new world", 1, 3);
    expect(ws.map(w => w.text)).toEqual(["Hello", "brave", "new", "world"]);
    expect(ws[0].start).toBe(1);
    expect(ws[3].end).toBeCloseTo(3, 2);
    for (let i = 1; i < ws.length; i++) expect(ws[i].start).toBeCloseTo(ws[i - 1].end, 3);
  });
  it("joins without spaces for joined words", () => {
    expect(joinWords([W("ab", 0, 1), W("cd", 1, 2, true), W("ef", 2, 3)])).toBe("abcd ef");
  });
});

describe("markdown", () => {
  const paras = groupParagraphs(buildSegments(SAMPLE));
  it("writes YAML front matter, title and timestamped paragraphs", () => {
    const md = toMarkdown(meta, paras, { timestamps: true });
    expect(md.startsWith("---\ntitle: \"Team sync\"\ndate: 2026-12-30\nlanguage: \"English (en)\"\nduration: \"01:15\"\n")).toBe(true);
    expect(md).toContain("speed: \"42x realtime\"");
    expect(md).toContain("\n# Team sync\n");
    expect(md).toContain("**[00:00]** Welcome to TinyASR Studio.");
  });
  it("omits timestamps when toggled off", () => {
    const md = toMarkdown(meta, paras, { timestamps: false });
    expect(md).not.toContain("**[");
    expect(md).toContain("\nWelcome to TinyASR Studio. Everything you hear");
  });
  it("quotes YAML values safely", () => {
    expect(toMarkdown({ ...meta, title: 'He said: "hi"' }, paras, { timestamps: false })).toContain('title: "He said: \\"hi\\""');
  });
  it("formats speed", () => { expect(formatSpeed(7.25)).toBe("7.3x realtime"); expect(formatSpeed(null)).toBe("n/a"); });
});
