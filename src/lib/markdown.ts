import type { Segment, TranscriptMeta } from "./types";
import { joinWords } from "./text";
import { shortTime } from "./timecode";

const yamlStr = (s: string) => JSON.stringify(s);

export function formatSpeed(speed: number | null): string {
  return speed && Number.isFinite(speed) ? `${speed >= 10 ? Math.round(speed) : speed.toFixed(1)}x realtime` : "n/a";
}

/** A voice note / meeting transcript as Markdown: YAML front matter, a title, paragraphs (optionally timestamped). */
export function toMarkdown(meta: TranscriptMeta, paragraphs: Segment[][], opts: { timestamps: boolean }): string {
  const fm = [
    "---",
    `title: ${yamlStr(meta.title || "Untitled voice note")}`,
    `date: ${meta.date}`,
    `language: ${yamlStr(`${meta.language} (${meta.languageCode})`)}`,
    `duration: ${yamlStr(shortTime(meta.duration))}`,
    `model: ${yamlStr(meta.model)}`,
    `speed: ${yamlStr(formatSpeed(meta.speed))}`,
    "engine: \"TinyASR WebAssembly (on-device)\"",
    "---",
  ].join("\n");
  const body = paragraphs
    .map(p => {
      const text = p.map(s => joinWords(s.words)).filter(Boolean).join(" ");
      if (!text) return null;
      return opts.timestamps ? `**[${shortTime(p[0].start)}]** ${text}` : text;
    })
    .filter((x): x is string => x !== null)
    .join("\n\n");
  return `${fm}\n\n# ${meta.title || "Untitled voice note"}\n\n${body}\n`;
}
