export const TARGET_RATE = 16000;

/** Average all channels into one. */
export function downmix(channels: Float32Array[]): Float32Array {
  if (!channels.length) return new Float32Array(0);
  if (channels.length === 1) return channels[0].slice();
  const n = channels[0].length, out = new Float32Array(n), k = 1 / channels.length;
  for (const c of channels) for (let i = 0; i < n; i++) out[i] += c[i] * k;
  return out;
}

/**
 * Resample with a moving-average anti-alias pre-filter (width ≈ the decimation ratio) and linear interpolation.
 * Output length = round(input.length * to / from).
 */
export function resampleLinear(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input.slice();
  if (!input.length) return new Float32Array(0);
  const ratio = from / to;
  let src = input;
  if (ratio > 1.5) {
    const w = Math.max(1, Math.round(ratio)), half = Math.floor(w / 2), n = input.length;
    src = new Float32Array(n);
    let acc = 0, cnt = 0;
    // centered box filter via running sum
    for (let i = 0; i < Math.min(n, half + 1); i++) { acc += input[i]; cnt++; }
    for (let i = 0; i < n; i++) {
      src[i] = acc / cnt;
      const add = i + half + 1, sub = i - half;
      if (add < n) { acc += input[add]; cnt++; }
      if (sub >= 0) { acc -= input[sub]; cnt--; }
    }
  }
  const outLen = Math.round(input.length / ratio), out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio, k = Math.floor(pos), f = pos - k;
    const a = src[Math.min(k, src.length - 1)], b = src[Math.min(k + 1, src.length - 1)];
    out[i] = a + (b - a) * f;
  }
  return out;
}

/** Decode any browser-playable audio/video file to 16 kHz mono (Web Audio API, all in the page). */
export async function decodeTo16kMono(buf: ArrayBuffer): Promise<{ pcm: Float32Array; sourceRate: number; channels: number }> {
  const AC: typeof AudioContext = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
  const ctx = new AC();
  try {
    const dec = await ctx.decodeAudioData(buf);
    const chans = Array.from({ length: dec.numberOfChannels }, (_, i) => dec.getChannelData(i));
    let pcm: Float32Array;
    try {
      const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(dec.duration * TARGET_RATE)), TARGET_RATE);
      const s = off.createBufferSource(); s.buffer = dec; s.connect(off.destination); s.start();
      pcm = (await off.startRendering()).getChannelData(0).slice();
    } catch {
      pcm = resampleLinear(downmix(chans), dec.sampleRate, TARGET_RATE);
    }
    return { pcm, sourceRate: dec.sampleRate, channels: dec.numberOfChannels };
  } finally {
    ctx.close().catch(() => {});
  }
}

/** Min/max peaks per bucket for the waveform. */
export function computePeaks(pcm: Float32Array, buckets: number): Float32Array {
  const out = new Float32Array(buckets * 2);
  if (!pcm.length || buckets <= 0) return out;
  const step = pcm.length / buckets;
  for (let b = 0; b < buckets; b++) {
    let lo = 0, hi = 0;
    const s = Math.floor(b * step), e = Math.min(pcm.length, Math.max(s + 1, Math.floor((b + 1) * step)));
    for (let i = s; i < e; i++) { const v = pcm[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    out[2 * b] = lo; out[2 * b + 1] = hi;
  }
  return out;
}

/** 16-bit PCM mono WAV from float samples. */
export function encodeWav(pcm: Float32Array, rate = TARGET_RATE): Blob {
  const n = pcm.length, b = new DataView(new ArrayBuffer(44 + 2 * n));
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); b.setUint32(4, 36 + 2 * n, true); str(8, "WAVEfmt "); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true);
  b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, "data"); b.setUint32(40, 2 * n, true);
  for (let i = 0, o = 44; i < n; i++, o += 2) b.setInt16(o, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Blob([b.buffer], { type: "audio/wav" });
}

/**
 * Only the speech (as in the tinyasr demo): 30 ms frames louder than the clip's noise floor + 12 dB (at least -55 dBFS),
 * plus 200 ms around them. Pauses and room noise never reach tinylid.
 */
export function speechOnly(a: Float32Array): Float32Array {
  const hop = 480, nf = Math.floor(a.length / hop);
  if (!nf) return a.subarray(0, 0);
  const db = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    let e = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) e += a[i] * a[i];
    db[f] = 10 * Math.log10(e / hop + 1e-12);
  }
  const floor = [...db].sort((x, y) => x - y)[Math.floor(nf * 0.1)];
  const thr = Math.max(floor + 12, -55), pad = Math.round(0.2 / 0.03);
  const keep = new Uint8Array(nf);
  for (let f = 0; f < nf; f++) if (db[f] > thr) for (let g = Math.max(0, f - pad); g <= Math.min(nf - 1, f + pad); g++) keep[g] = 1;
  const out = new Float32Array(keep.reduce((s, k) => s + k, 0) * hop);
  let o = 0;
  for (let f = 0; f < nf; f++) if (keep[f]) { out.set(a.subarray(f * hop, (f + 1) * hop), o); o += hop; }
  return out;
}
