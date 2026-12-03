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
parser.add_argument('--street', action='store_true', help='Build the election speech and original truck song')
args = parser.parse_args()
model = args.model_dir
repo = Path(__file__).resolve().parents[1]
script = """
import {billboardCue} from './shibuya-walk-billboard.mjs';
const cues=[billboardCue(7),billboardCue(13),billboardCue(26),billboardCue(26,true)];
console.log(JSON.stringify(Object.fromEntries(cues.map(c=>[c.voiceTrack,c.spoken]))));
"""
lines = {'election': '駅前を通る皆さん、こんばんは。架空の候補、星野あかりです。夜道に明かりを増やし、駅前にひと息つける広場を。ベビーカーでも歩きやすい街を、皆さんと一緒につくっていきます。ご通行中のところ、ありがとうございます。'} if args.street else json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', script], cwd=repo, text=True,
))
vocab = json.loads((model / 'config.json').read_text())['vocab']
voice = np.fromfile(model / 'jf_alpha.bin', dtype=np.float32).reshape(-1, 1, 256)
options = SessionOptions()
options.intra_op_num_threads = 3
options.inter_op_num_threads = 1
synth = InferenceSession(str(model / 'model.onnx'), sess_options=options, providers=['CPUExecutionProvider'])
read_japanese = JAG2P(version='pyopenjtalk')

def pronounce(text, speed=1.02):
    annotated, _ = read_japanese(text)
    # The Japanese front end appends one accent marker per phoneme.
    phonemes = annotated[:len(annotated) // 2].replace('g', 'ɡ').replace('ᶄ', 'kʲ')
    missing = set(phonemes) - set(vocab)
    if missing:
        raise ValueError(f'Unsupported pronunciation symbols for {text}: {missing}')
    tokens = [vocab[p] for p in phonemes]
    wave = synth.run(None, {
        'input_ids': np.array([[0, *tokens, 0]], dtype=np.int64),
        'style': voice[len(tokens) - 1],
        'speed': np.array([speed], dtype=np.float32),
    })[0].astype('<f4').ravel()
    # Keep a short lead-in but remove any long digital silence from the model.
    audible = np.flatnonzero(np.abs(wave) > .003)
    if not len(audible):
        raise ValueError(f'Silent speech track: {text}')
    return wave[audible[0]:audible[-1]+1]

def encode(wave, track):
    out = repo / 'shibuya-media' / f'walk-voice-{track}-ja.mp3'
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1',
        '-i', 'pipe:0', '-af', 'loudnorm=I=-18:LRA=7:TP=-2', '-ar', '24000',
        '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '48k', str(out),
    ], input=wave.tobytes(), check=True)
    print(f'{track}: {len(wave)/24000:.2f}s {out.stat().st_size:,} bytes', flush=True)

for track, text in lines.items():
    encode(np.pad(pronounce(text), (1600, 2800)), track)

if args.street:
    # Original melody in F, over a new synth arrangement. Vowels are stretched
    # to the note length and pitch-locked; the result is a sung jingle.
    sr = 24000
    beat = .42
    notes = [('ば',65,1.5),('に',69,.5),('ら',72,1),('',0,.5),
             ('ば',74,.5),('に',72,.5),('ら',69,.5),
             ('ば',67,.5),('に',70,.5),('ら',69,.5),
             ('きゅ',72,1),('う',74,.5),('じ',69,.5),('ん',65,1.5)]
    duration = sum(beats for _,_,beats in notes)*beat
    song = np.zeros(round((duration+.53)*sr), dtype=np.float32)
    mora = {part:pronounce(part, 1.1) for part in set(part for part,_,_ in notes) if part}
    pos = .12
    for part,midi,beats in notes:
        secs = beats*beat
        if part:
            wave = mora[part]
            # Estimate the syllable's steady voiced pitch from short frames.
            peaks = []
            for k in range(0, len(wave)-840, 180):
                a = wave[k:k+840]-np.mean(wave[k:k+840])
                if np.max(np.abs(a)) < .04:
                    continue
                co = np.correlate(a, a, 'full')[839:]
                co = co/co[0]
                inds = [i for i in range(48, 139) if co[i]>co[i-1] and co[i]>=co[i+1] and co[i]>.44]
                if inds:
                    peaks.append(sr/inds[0])
            f0 = float(np.median(peaks)) if peaks else 262.0
            f = 440*2**((midi-69)/12)
            dest = .93*secs
            # Rubber Band retains consonants and naturally shaped vowels.
            band = subprocess.check_output([
                'ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0',
                '-af',f'rubberband=tempo={len(wave)/sr/dest}:pitch={f/f0}:formant=preserved',
                '-f','f32le','pipe:1',
            ], input=wave.tobytes())
            n = round(dest*sr)
            lead = np.frombuffer(band, dtype='<f4')[:n].copy()
            fade = min(192, len(lead)//2)
            if fade:
                lead[:fade] *= np.linspace(0,1,fade)
                lead[-fade:] *= np.linspace(1,0,fade)
            start = round(pos*sr)
            song[start:start+len(lead)] += .93*lead
        pos += secs
    for i,midi in enumerate([41,41,46,48,41,46,48,41,41]):
        at = round((.085+i*beat)*sr)
        t = np.arange(round(.34*sr))/sr
        f = 440*2**((midi-69)/12)
        pulse = .078*(np.sin(2*np.pi*f*t)+.33*np.sin(4*np.pi*f*t))*np.exp(-11*t)*np.minimum(100*t,1)
        song[at:at+len(t)] += pulse
        j = at+round(.13*sr)
        bell = .035*np.sin(2*np.pi*f*(6 if i%2 else 8)*t)*np.exp(-22*t)*np.minimum(140*t,1)
        song[j:j+len(t)] += bell
    encode(song, 'truck')
