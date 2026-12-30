import sys, numpy as np, soundfile as sf
from kokoro import KPipeline
text = ("Welcome to TinyASR Studio. Everything you hear is transcribed right here in your browser, "
        "using WebAssembly. Your audio never leaves your device, and it costs nothing to run.")
pipe = KPipeline(lang_code='a')
chunks = [a for _, _, a in pipe(text, voice='af_heart', speed=1.0)]
audio = np.concatenate([np.asarray(c) for c in chunks])
sf.write(sys.argv[1], audio, 24000)
print(len(audio)/24000)
