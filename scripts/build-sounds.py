"""Składa public/audio z nagrań ElevenLabs leżących w .cache/sounds (lista: scripts/sounds.json).

Koniec pętli przenika przez pół sekundy w jej początek, który gra dalej jeszcze sekundę. Silnik zapętla wnętrze pliku,
więc opóźnienie kodera MP3 nie robi dziury.
Kroki są wycięte pojedynczo i ułożone w równych przegródkach jednego pliku. Uruchomienie: python3 scripts/build-sounds.py
"""
import json, os, subprocess
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC, OUT = f'{R}/.cache/sounds', f'{R}/public/audio'
PICKS = json.load(open(f'{R}/scripts/sounds.json'))
SLOT = 0.6

def ff(args, out=None): return subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True, capture_output=True).stdout
def level(src, chain):
    """Średnia i szczytowa głośność po filtrach."""
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', f'{chain},volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = lambda k: float(e.split(k + ': ')[1].split(' dB')[0]); return g('mean_volume'), g('max_volume')

def build(name):
    p = PICKS[name]
    if p['kind'] == 'steps': return steps(name, p)
    src = f"{SRC}/{p['file']}"; chain = p.get('filter', 'anull'); out = f'{OUT}/{name}.mp3'
    mean, peak = level(src, chain)
    if p['kind'] == 'hit': gain = -3 - peak
    else: gain = -21 - mean
    chain += f',volume={gain:.2f}dB,alimiter=limit=0.89:level=false:latency=true'
    if p['kind'] == 'loop':
        ff(['-i', src, '-filter_complex', f"[0]{chain},asplit[p][q];[p]atrim=start=0.5,asetpts=PTS-STARTPTS[a];[q]atrim=0:1.5,asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=0.5:c1=qsin:c2=qsin", '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k', out])
    elif p['kind'] == 'music': ff(['-i', src, '-af', chain, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', out])
    else: ff(['-i', src, '-af', f"{chain},afade=t=out:st={p['end'] - 0.15}:d=0.15,atrim=0:{p['end']}", '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', out])

def steps(name, p):
    parts, inputs = [], []
    cuts = [(f, t) for f, ts in p['cuts'].items() for t in ts]
    for i, (f, t) in enumerate(cuts):
        inputs += ['-ss', f'{t - 0.03:.3f}', '-t', f"{p['len']}", '-i', f'{SRC}/{f}']
        tmp = f"atrim=0:{p['len']}"; e = subprocess.run(['ffmpeg', '-hide_banner', '-ss', f'{t - 0.03:.3f}', '-t', str(p['len']), '-i', f'{SRC}/{f}', '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
        peak = float(e.split('max_volume: ')[1].split(' dB')[0])
        parts.append(f"[{i}]{tmp},aformat=channel_layouts=mono:sample_rates=44100,volume={-4 - peak:.2f}dB,afade=t=in:d=0.008,afade=t=out:st={p['len'] - 0.12}:d=0.12,apad=whole_dur={SLOT},atrim=0:{SLOT}[s{i}]")
    ff([*inputs, '-filter_complex', ';'.join(parts) + ';' + ''.join(f'[s{i}]' for i in range(len(cuts))) + f'concat=n={len(cuts)}:v=0:a=1,apad=pad_dur=0.2', '-c:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{name}.mp3'])

os.makedirs(OUT, exist_ok=True)
with ThreadPoolExecutor(4) as pool: list(pool.map(build, PICKS))
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
