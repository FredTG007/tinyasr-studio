import { useCallback, useRef, useState } from "react";

// Microphone at the device's own rate, resampled to 16 kHz in an AudioWorklet (the tinyasr demo's resampler:
// 3-tap average + linear interpolation), raw (no echo cancellation / noise suppression / AGC).
const PROC = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);let pk=0;
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b;const v=Math.abs(b);if(v>pk)pk=v}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p16k",P)`;

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const st = useRef<{ stream: MediaStream; ctx: AudioContext; chunks: Float32Array[]; n: number } | null>(null);

  const start = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ctx = new AudioContext();
      const url = URL.createObjectURL(new Blob([PROC], { type: "text/javascript" }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, "p16k");
      const s = { stream, ctx, chunks: [] as Float32Array[], n: 0 };
      node.port.onmessage = ev => {
        const x = ev.data as Float32Array;
        s.chunks.push(x); s.n += x.length;
        let e = 0; for (let i = 0; i < x.length; i++) e += x[i] * x[i];
        const rms = Math.sqrt(e / x.length), db = 20 * Math.log10(rms + 1e-9);
        setLevel(Math.max(0, Math.min(1, (db + 60) / 60)));
        setElapsed(s.n / 16000);
      };
      src.connect(node);
      if (ctx.state === "suspended") await ctx.resume();
      st.current = s;
      setElapsed(0); setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const stop = useCallback((): Float32Array | null => {
    const s = st.current;
    st.current = null;
    setRecording(false); setLevel(0);
    if (!s) return null;
    s.stream.getTracks().forEach(t => t.stop());
    s.ctx.close().catch(() => {});
    const out = new Float32Array(s.n);
    let k = 0; for (const c of s.chunks) { out.set(c, k); k += c.length; }
    return out;
  }, []);

  return { recording, level, elapsed, error, start, stop };
}
