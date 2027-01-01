"""Speaks the words of the guided ride (src/words.json) into public/voice, and writes how long each takes to src/voice.json.
Needs: pip install kokoro-onnx soundfile, ffmpeg, and next to each other in DIR kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases (the Kokoro-82M model, Apache 2.0). Run: python scripts/voice.py DIR [name ...]"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile
from kokoro_onnx import Kokoro
root, home, only = pathlib.Path(__file__).parent.parent, pathlib.Path(sys.argv[1]), sys.argv[2:]
words, file = json.loads((root / 'src/words.json').read_text()), root / 'src/voice.json'
long = json.loads(file.read_text()) if file.exists() else {}
speak = Kokoro(str(home / 'kokoro-v1.0.onnx'), str(home / 'voices-v1.0.bin'))
for name, text in words.items():
    if only and name not in only: continue
    s, rate = speak.create(text, voice='af_heart', speed=0.92, lang='en-us')
    loud = np.flatnonzero(np.abs(s) > 0.01); s = s[max(0, loud[0] - 600):loud[-1] + 2400]
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        soundfile.write(f.name, s, rate)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f.name, '-af', 'loudnorm=I=-18:TP=-2', '-ar', '24000', '-ac', '1', '-b:a', '48k', str(root / f'public/voice/{name}.mp3')], check=True)
    long[name] = round(len(s) / rate, 2); print(name, long[name], flush=True)
file.write_text(json.dumps({k: long[k] for k in words}, indent=2) + '\n')
