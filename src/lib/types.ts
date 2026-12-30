export interface Word {
  text: string;
  start: number;
  end: number;
  /** joined to the previous word without a space (tinyasr: Khmer syllables, tinypar "\n" / "\n\n" breaks) */
  join?: boolean;
}

export interface Segment {
  id: number;
  start: number;
  end: number;
  words: Word[];
  /** a paragraph break (tinypar "\n\n", or a long pause) comes before this segment */
  paraBreak: boolean;
}

export interface Cue {
  index: number;
  start: number;
  end: number;
  lines: string[];
  words: Word[];
}

export interface TranscriptMeta {
  title: string;
  date: string;
  language: string;
  languageCode: string;
  duration: number;
  model: string;
  speed: number | null;
}
