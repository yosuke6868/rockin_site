"""Build the fictional Japanese radio clips with Kokoro v1.0 + Misaki.

Run from the repository with a directory containing model.onnx, config.json and
jf_alpha.bin. Python requires numpy, onnxruntime, misaki and pyopenjtalk-plus.
ffmpeg writes the final mono MP3s. The site itself does not need these tools.
"""
import argparse
import json
from pathlib import Path
import subprocess
import numpy as np
from misaki.ja import JAG2P
from onnxruntime import InferenceSession, SessionOptions

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('model_dir', type=Path)
model = parser.parse_args().model_dir
repo = Path(__file__).resolve().parents[1]
script = """
import {billboardCue} from './shibuya-walk-billboard.mjs';
const cues=[billboardCue(7),billboardCue(13),billboardCue(26),billboardCue(26,true)];
console.log(JSON.stringify(Object.fromEntries(cues.map(c=>[c.voiceTrack,c.spoken]))));
"""
lines = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', script], cwd=repo, text=True,
))
vocab = json.loads((model / 'config.json').read_text())['vocab']
voice = np.fromfile(model / 'jf_alpha.bin', dtype=np.float32).reshape(-1, 1, 256)
options = SessionOptions()
options.intra_op_num_threads = 3
options.inter_op_num_threads = 1
synth = InferenceSession(str(model / 'model.onnx'), sess_options=options, providers=['CPUExecutionProvider'])
read_japanese = JAG2P(version='pyopenjtalk')

for track, text in lines.items():
    annotated, _ = read_japanese(text)
    # The Japanese front end appends one accent marker per phoneme.
    phonemes = annotated[:len(annotated) // 2].replace('g', 'ɡ')
    missing = set(phonemes) - set(vocab)
    if missing:
        raise ValueError(f'Unsupported pronunciation symbols for {track}: {missing}')
    tokens = [vocab[p] for p in phonemes]
    wave = synth.run(None, {
        'input_ids': np.array([[0, *tokens, 0]], dtype=np.int64),
        'style': voice[len(tokens) - 1],
        'speed': np.array([1.02], dtype=np.float32),
    })[0].astype('<f4').ravel()
    # Keep a short lead-in but remove any long digital silence from the model.
    audible = np.flatnonzero(np.abs(wave) > .003)
    if not len(audible):
        raise ValueError(f'Silent speech track: {track}')
    wave = wave[max(0, audible[0] - 1600):min(len(wave), audible[-1] + 2800)]
    out = repo / 'shibuya-media' / f'walk-voice-{track}-ja.mp3'
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1',
        '-i', 'pipe:0', '-af', 'loudnorm=I=-18:LRA=7:TP=-2', '-ar', '24000',
        '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '48k', str(out),
    ], input=wave.tobytes(), check=True)
    print(f'{track}: {len(wave)/24000:.2f}s {out.stat().st_size:,} bytes — {text}', flush=True)
