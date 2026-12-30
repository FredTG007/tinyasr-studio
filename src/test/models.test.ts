import { describe, expect, it } from "vitest";
import { MODELS, MODEL_OF, allLanguageOptions, distinctLanguages, filterLanguages, langName, modelCode, selectorOptions } from "../lib/models";

describe("language / model mapping", () => {
  it("has the demo's 37 model packs", () => { expect(MODELS.length).toBe(37); expect(new Set(MODELS.map(m => m.file)).size).toBe(37); });
  it("maps tinylid codes to packs", () => {
    expect(MODELS[MODEL_OF.en].file).toBe("en-ru-uk.tzf");
    expect(MODELS[MODEL_OF.de].file).toBe("fr-de.tzf");
    expect(MODELS[MODEL_OF.es].file).toBe("en-es-it-pt.tzf");
    expect(MODELS[MODEL_OF.nn].file).toBe("nl-sv-no-da-is-af.tzf");
    expect(MODELS[MODEL_OF.ckb].file).toBe("ku.tzf");
    for (const i of Object.values(MODEL_OF)) expect(i).toBeGreaterThanOrEqual(0);
  });
  it("resolves the model's own code", () => {
    expect(modelCode("uz.tzf", "uz")).toBe("uz-Latn");
    expect(modelCode("zh.tzf", "zh")).toBe("zh-Hans");
    expect(modelCode("nl-sv-no-da-is-af.tzf", "nn")).toBe("no-Nynorsk");
    expect(modelCode("ku.tzf", "kmr")).toBe("ku-Kurmanji");
    expect(modelCode("en-ru-uk.tzf", "en")).toBe("en");
  });
  it("offers every code once, pinning English and German", () => {
    const all = allLanguageOptions();
    expect(all.length).toBe(94);
    expect(new Set(all.map(o => o.code)).size).toBe(all.length);
    expect(MODELS[all.find(o => o.code === "bn")!.model].file).toBe("bn.tzf");
    const { pinned, rest } = selectorOptions();
    expect(pinned.map(o => o.code)).toEqual(["en", "de"]);
    expect(rest.some(o => o.code === "en" || o.code === "de")).toBe(false);
    expect(distinctLanguages().length).toBeGreaterThanOrEqual(73);
  });
  it("names and searches languages", () => {
    expect(langName("zh-Hant")).toBe("Chinese (Traditional)");
    expect(langName("ar-EG")).toBe("Arabic (Egypt)");
    expect(langName("de")).toBe("German");
    const opts = allLanguageOptions();
    expect(filterLanguages(opts, "deutsch").map(o => o.code)).toEqual(["de"]);
    expect(filterLanguages(opts, "arabic").length).toBe(12);
  });
});
