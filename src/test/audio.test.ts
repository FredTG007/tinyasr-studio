import { describe, expect, it } from "vitest";
import { computePeaks, downmix, resampleLinear, speechOnly } from "../lib/audio";

const sine = (f: number, rate: number, sec: number) => Float32Array.from({ length: Math.round(rate * sec) }, (_, i) => Math.sin((2 * Math.PI * f * i) / rate));

describe("audio resampling", () => {
  it("48 kHz → 16 kHz keeps length and a 440 Hz tone", () => {
    const x = sine(440, 48000, 1), y = resampleLinear(x, 48000, 16000);
    expect(y.length).toBe(16000);
    // zero crossings ≈ 2 × 440 per second
    let zc = 0; for (let i = 1; i < y.length; i++) if ((y[i - 1] < 0) !== (y[i] < 0)) zc++;
    expect(Math.abs(zc - 880)).toBeLessThan(6);
    const peak = Math.max(...y.slice(100, 15900).map(Math.abs));
    expect(peak).toBeGreaterThan(0.9);
  });
  it("44.1 kHz → 16 kHz length", () => { expect(resampleLinear(new Float32Array(44100 * 2), 44100, 16000).length).toBe(32000); });
  it("attenuates content above the new Nyquist", () => {
    const y = resampleLinear(sine(15000, 48000, 0.5), 48000, 16000);
    const rms = Math.sqrt(y.reduce((a, v) => a + v * v, 0) / y.length);
    expect(rms).toBeLessThan(0.25);
  });
  it("identity and upsampling", () => {
    const x = Float32Array.from([0, 1, 0, -1]);
    expect([...resampleLinear(x, 16000, 16000)]).toEqual([0, 1, 0, -1]);
    expect([...resampleLinear(Float32Array.from([0, 1]), 8000, 16000)]).toEqual([0, 0.5, 1, 1]);
  });
  it("downmixes stereo", () => {
    expect([...downmix([Float32Array.from([1, 0]), Float32Array.from([0, 1])])]).toEqual([0.5, 0.5]);
  });
  it("computes min/max peaks", () => {
    const p = computePeaks(Float32Array.from([0.5, -0.25, 1, -1]), 2);
    expect([...p]).toEqual([-0.25, 0.5, -1, 1]);
  });
  it("speechOnly drops silence", () => {
    const x = new Float32Array(16000 * 3);
    x.set(sine(200, 16000, 1).map(v => v * 0.5), 16000);
    const sp = speechOnly(x);
    expect(sp.length).toBeGreaterThan(15000);
    expect(sp.length).toBeLessThan(16000 * 1.6);
  });
});
