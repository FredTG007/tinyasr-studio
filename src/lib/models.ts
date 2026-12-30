// Model catalogue, language names and the tinylid → model mapping, taken from the TinyASR web demo
// (https://dkaraush.github.io/tinyasr/web/, Apache-2.0). Model packs are fetched on demand from MODEL_BASE.

export const MODEL_BASE = "https://dkaraush.github.io/tinyasr/models/";

export interface ModelInfo {
  file: string;
  name: string;
  langs: string[];
  mb: number;
}

export const MODELS: ModelInfo[] = [
  { file: "en-ru-uk.tzf", name: "English, Russian, Ukrainian", langs: ["en", "ru", "uk"], mb: 33.4 },
  { file: "en-es-it-pt.tzf", name: "Spanish, Italian, Portuguese", langs: ["es", "it", "pt"], mb: 32.2 },
  { file: "uz.tzf", name: "Uzbek", langs: ["uz-Latn", "uz-Latin-Russian", "uz-Cyrl"], mb: 34.2 },
  { file: "fa.tzf", name: "Persian", langs: ["fa"], mb: 35.8 },
  { file: "en-km.tzf", name: "Khmer", langs: ["km"], mb: 30.1 },
  { file: "ar.tzf", name: "Arabic (standard + 11 dialects)", langs: ["ar", "ar-EG", "ar-Levantine", "ar-Gulf", "ar-IQ", "ar-MA", "ar-DZ", "ar-TN", "ar-LY", "ar-SD", "ar-YE", "ar-MR"], mb: 31.3 },
  { file: "id-ms.tzf", name: "Indonesian, Malay", langs: ["id", "ms"], mb: 31.3 },
  { file: "fr-de.tzf", name: "French, German", langs: ["fr", "de"], mb: 32.3 },
  { file: "zh.tzf", name: "Chinese (Simplified, Traditional)", langs: ["zh-Hans", "zh-Hant"], mb: 37.2 },
  { file: "tr-az.tzf", name: "Turkish, Azerbaijani", langs: ["tr", "az"], mb: 31.3 },
  { file: "hi-mr-ur.tzf", name: "Hindi, Marathi, Urdu", langs: ["hi", "hi-Deva", "mr", "mr-Deva", "ur"], mb: 31.8 },
  { file: "pl-cs-sk.tzf", name: "Polish, Czech, Slovak", langs: ["pl", "cs", "sk"], mb: 31.8 },
  { file: "bg-sr-hr-bs-sl-mk.tzf", name: "Bulgarian, Serbian, Croatian, Bosnian, Slovenian, Macedonian", langs: ["bg", "sr", "sr_latn", "hr", "bs", "sl", "mk"], mb: 35.8 },
  { file: "ko.tzf", name: "Korean", langs: ["ko"], mb: 36.0 },
  { file: "vi.tzf", name: "Vietnamese", langs: ["vi"], mb: 35.1 },
  { file: "nl-sv-no-da-is-af.tzf", name: "Dutch, Swedish, Norwegian, Danish, Icelandic, Afrikaans", langs: ["nl", "sv", "no-Bokmål", "no-Nynorsk", "da", "is", "af"], mb: 36.5 },
  { file: "ja.tzf", name: "Japanese (Standard, Hiragana, Katakana)", langs: ["ja", "ja-Hira", "ja-Kana"], mb: 37.0 },
  { file: "he.tzf", name: "Hebrew", langs: ["he"], mb: 36.1 },
  { file: "kk-ky.tzf", name: "Kazakh, Kyrgyz", langs: ["kk", "ky"], mb: 36.0 },
  { file: "th-lo.tzf", name: "Thai, Lao", langs: ["th", "lo"], mb: 35.1 },
  { file: "my.tzf", name: "Burmese", langs: ["my"], mb: 34.2 },
  { file: "gu-bn-pa-si-or-as.tzf", name: "Gujarati, Bengali, Punjabi, Sinhala, Odia, Assamese", langs: ["gu", "bn", "pa", "si", "or", "as"], mb: 36.5 },
  { file: "ta-te-kn-ml.tzf", name: "Tamil, Telugu, Kannada, Malayalam", langs: ["ta", "te", "kn", "ml"], mb: 37.0 },
  { file: "hu-fi-et.tzf", name: "Hungarian, Finnish, Estonian", langs: ["hu", "fi", "et"], mb: 36.2 },
  { file: "ro-sq.tzf", name: "Romanian, Albanian", langs: ["ro", "sq"], mb: 35.1 },
  { file: "el.tzf", name: "Greek", langs: ["el"], mb: 34.2 },
  { file: "ka-hy.tzf", name: "Georgian, Armenian", langs: ["ka", "hy"], mb: 35.1 },
  { file: "yue.tzf", name: "Cantonese", langs: ["yue"], mb: 37.9 },
  { file: "lt-lv.tzf", name: "Lithuanian, Latvian", langs: ["lt", "lv"], mb: 35.1 },
  { file: "ku.tzf", name: "Kurdish (Kurmanji, Sorani)", langs: ["ku-Kurmanji", "ku-Sorani"], mb: 35.1 },
  { file: "tt-ba.tzf", name: "Tatar, Bashkir", langs: ["tt", "ba"], mb: 36.0 },
  { file: "mn.tzf", name: "Mongolian", langs: ["mn"], mb: 35.0 },
  { file: "tg.tzf", name: "Tajik", langs: ["tg"], mb: 35.0 },
  { file: "tk.tzf", name: "Turkmen", langs: ["tk"], mb: 35.0 },
  { file: "am.tzf", name: "Amharic", langs: ["am"], mb: 35.0 },
  { file: "be.tzf", name: "Belarusian", langs: ["be"], mb: 35.1 },
  { file: "bn.tzf", name: "Bengali", langs: ["bn"], mb: 34.2 },
];

export const modelIndex = (file: string) => MODELS.findIndex(m => m.file === file);

export const NATIVE_NAMES: Record<string, string> = { en: "English", ru: "Русский", uk: "Українська", es: "Español", it: "Italiano", pt: "Português", uz: "Oʻzbekcha", fa: "فارسی", km: "ខ្មែរ", ar: "العربية", id: "Bahasa Indonesia", ms: "Bahasa Melayu", fr: "Français", de: "Deutsch", zh: "中文", tr: "Türkçe", az: "Azərbaycan dili", hi: "हिन्दी", mr: "मराठी", ur: "اردو", pl: "Polski", cs: "Čeština", sk: "Slovenčina", bg: "Български", sr: "Српски", sr_latn: "Srpski (Latinica)", hr: "Hrvatski", bs: "Bosanski", sl: "Slovenščina", mk: "Македонски", gu: "ગુજરાતી", bn: "বাংলা", pa: "ਪੰਜਾਬੀ", si: "සිංහල", or: "ଓଡ଼ିଆ", as: "অসমীয়া", ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ", ml: "മലയാളം", hu: "Magyar", fi: "Suomi", et: "Eesti", ro: "Română", sq: "Shqip", el: "Ελληνικά", ka: "ქართული", hy: "Հայերեն", yue: "廣東話", lt: "Lietuvių", lv: "Latviešu", ku: "Kurdî", kmr: "Kurmancî", ckb: "کوردیی ناوەندی", tt: "Татарча", ba: "Башҡортса", mn: "Монгол", tg: "Тоҷикӣ", tk: "Türkmençe", am: "አማርኛ", be: "Беларуская" };

// English names (Intl-independent so tests and every browser agree)
export const ENGLISH_NAMES: Record<string, string> = { en: "English", ru: "Russian", uk: "Ukrainian", es: "Spanish", it: "Italian", pt: "Portuguese", uz: "Uzbek", fa: "Persian", km: "Khmer", ar: "Arabic", id: "Indonesian", ms: "Malay", fr: "French", de: "German", zh: "Chinese", tr: "Turkish", az: "Azerbaijani", hi: "Hindi", mr: "Marathi", ur: "Urdu", pl: "Polish", cs: "Czech", sk: "Slovak", bg: "Bulgarian", sr: "Serbian", sr_latn: "Serbian (Latin)", hr: "Croatian", bs: "Bosnian", sl: "Slovenian", mk: "Macedonian", ko: "Korean", vi: "Vietnamese", nl: "Dutch", sv: "Swedish", no: "Norwegian", da: "Danish", is: "Icelandic", af: "Afrikaans", ja: "Japanese", he: "Hebrew", kk: "Kazakh", ky: "Kyrgyz", th: "Thai", lo: "Lao", my: "Burmese", gu: "Gujarati", bn: "Bengali", pa: "Punjabi", si: "Sinhala", or: "Odia", as: "Assamese", ta: "Tamil", te: "Telugu", kn: "Kannada", ml: "Malayalam", hu: "Hungarian", fi: "Finnish", et: "Estonian", ro: "Romanian", sq: "Albanian", el: "Greek", ka: "Georgian", hy: "Armenian", yue: "Cantonese", lt: "Lithuanian", lv: "Latvian", ku: "Kurdish", kmr: "Kurmanji", ckb: "Sorani", tt: "Tatar", ba: "Bashkir", mn: "Mongolian", tg: "Tajik", tk: "Turkmen", am: "Amharic", be: "Belarusian", nn: "Norwegian Nynorsk" };

const VARIANT_LABELS: Record<string, string> = {
  Latn: "Latin", Cyrl: "Cyrillic", Deva: "Devanagari", Hans: "Simplified", Hant: "Traditional", Hira: "Hiragana", Kana: "Katakana",
  "Latin-Russian": "Latin, Russian", EG: "Egypt", Levantine: "Levantine", Gulf: "Gulf", IQ: "Iraq", MA: "Morocco", DZ: "Algeria",
  TN: "Tunisia", LY: "Libya", SD: "Sudan", YE: "Yemen", MR: "Mauritania", Bokmål: "Bokmål", Nynorsk: "Nynorsk", Kurmanji: "Kurmanji", Sorani: "Sorani",
};

/** "uz-Cyrl" → "uz"; "sr_latn" stays as its own base (it is its own code in the model). */
export const baseLang = (tag: string) => tag.split("-")[0];

export function variantLabel(tag: string): string | null {
  const rest = tag.split("-").slice(1).join("-");
  if (!rest) return null;
  return VARIANT_LABELS[rest] ?? rest.split("-").map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(", ");
}

/** English display name of a model code, e.g. "zh-Hant" → "Chinese (Traditional)". */
export function langName(tag: string): string {
  const b = baseLang(tag);
  const name = ENGLISH_NAMES[b] ?? NATIVE_NAMES[b] ?? tag;
  const v = variantLabel(tag);
  return v ? `${name} (${v})` : name;
}

export const nativeName = (tag: string) => NATIVE_NAMES[baseLang(tag)] ?? null;

// tinylid → model (the demo's MODEL_OF): which pack recognizes each language tinylid can output
const BY_FILE: Record<string, string[]> = {
  "en-ru-uk.tzf": ["en", "ru", "uk"], "en-es-it-pt.tzf": ["es", "it", "pt"], "uz.tzf": ["uz"], "fa.tzf": ["fa"], "en-km.tzf": ["km"],
  "id-ms.tzf": ["id", "ms"], "fr-de.tzf": ["fr", "de"], "zh.tzf": ["zh"], "tr-az.tzf": ["tr", "az"], "hi-mr-ur.tzf": ["hi", "mr", "ur"],
  "pl-cs-sk.tzf": ["pl", "cs", "sk"], "bg-sr-hr-bs-sl-mk.tzf": ["bg", "sr", "hr", "bs", "sl", "mk"], "ko.tzf": ["ko"], "vi.tzf": ["vi"],
  "nl-sv-no-da-is-af.tzf": ["nl", "sv", "no", "nn", "da", "is", "af"], "ja.tzf": ["ja"], "he.tzf": ["he"], "kk-ky.tzf": ["kk", "ky"],
  "gu-bn-pa-si-or-as.tzf": ["gu", "bn", "pa", "si", "or", "as"], "ta-te-kn-ml.tzf": ["ta", "te", "kn", "ml"], "hu-fi-et.tzf": ["hu", "fi", "et"],
  "ro-sq.tzf": ["ro", "sq"], "el.tzf": ["el"], "ka-hy.tzf": ["ka", "hy"], "lt-lv.tzf": ["lt", "lv"], "ku.tzf": ["kmr", "ckb", "ku"],
  "tt-ba.tzf": ["tt", "ba"], "mn.tzf": ["mn"], "tg.tzf": ["tg"], "tk.tzf": ["tk"],
};
export const MODEL_OF: Record<string, number> = Object.fromEntries(
  Object.entries(BY_FILE).flatMap(([file, ls]) => ls.map(l => [l, modelIndex(file)])),
);

// tinylid code → the model's own code
const CODES: Record<string, string> = { nn: "no-Nynorsk", kmr: "ku-Kurmanji", ckb: "ku-Sorani" };

/** The model's own language code for a tinylid / base code ("uz" → "uz-Latn", "nn" → "no-Nynorsk"). */
export function modelCode(file: string, lang: string): string {
  const M = MODELS.find(m => m.file === file);
  if (!M) throw new Error(`unknown model ${file}`);
  const l = CODES[lang] ?? lang;
  if (M.langs.includes(l)) return l;
  return M.langs.find(t => baseLang(t) === l) ?? l;
}

export interface LanguageOption {
  code: string;      // the model's code (exact, passed to tinyasr)
  model: number;     // index into MODELS
  label: string;     // English display name
  native: string | null;
}

/** Every recognizable language code once (a code shared by two packs goes to its dedicated one, e.g. bn → bn.tzf). */
export function allLanguageOptions(): LanguageOption[] {
  const seen = new Map<string, LanguageOption>();
  MODELS.forEach((M, model) => {
    for (const code of M.langs) {
      const prev = seen.get(code);
      if (prev && MODELS[prev.model].langs.length <= M.langs.length) continue;
      seen.set(code, { code, model, label: langName(code), native: nativeName(code) });
    }
  });
  return [...seen.values()];
}

export const PINNED = ["en", "de"];

/** Selector order: English and German pinned, then everything else alphabetically. */
export function selectorOptions(): { pinned: LanguageOption[]; rest: LanguageOption[] } {
  const all = allLanguageOptions();
  const pinned = PINNED.map(c => all.find(o => o.code === c)!).filter(Boolean);
  const rest = all.filter(o => !PINNED.includes(o.code)).sort((a, b) => a.label.localeCompare(b.label));
  return { pinned, rest };
}

/** Distinct spoken languages (variants / scripts of one language counted once). */
export function distinctLanguages(): string[] {
  const set = new Set(allLanguageOptions().map(o => (o.code === "sr_latn" ? "sr" : baseLang(o.code))));
  return [...set];
}

export function filterLanguages(opts: LanguageOption[], q: string): LanguageOption[] {
  const s = q.trim().toLowerCase();
  if (!s) return opts;
  return opts.filter(o => o.label.toLowerCase().includes(s) || o.code.toLowerCase().includes(s) || (o.native ?? "").toLowerCase().includes(s)
    || MODELS[o.model].file.toLowerCase().includes(s));
}
