#!/usr/bin/env python3
"""T24: cut pauses, "eee" and repeated words out of a filmed video.

python3 -I kes.py RAW.mp4 WORK/ [--transcript WORK/transcript.json] [--pauza 0.32] [--qur]
  WORK/kes.txt       every cut with its time and reason: read it, listen to the "eee" and "takror" lines before the final render
  WORK/spec.kes.json same format as spec.auto.json, goes straight into reels/pipeline/render.py
  --qur              also writes WORK/kesilgan.mp4 (quick look, picture zoom changes at each cut so the jump is not seen)
Pauses are measured in the sound, never taken from transcript times, so soft word endings stay.
Repeats need word times (transcribe.py). Whisper hears Uzbek badly: a repeat is cut only when both copies were heard the same.
"""
import json, os, re, subprocess, sys
import numpy as np
SR = 16000; HOP = 160

def ovoz(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=90', '-f', 's16le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<i2').astype(np.float32) / 32768

def daraja(x):
    n = len(x) // HOP; return 10 * np.log10((x[:n * HOP].reshape(n, HOP) ** 2).mean(1) + 1e-10)

def runs(m):
    d = np.diff(np.concatenate([[0], m.astype(int), [0]])); return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))

def gap_mask(db):
    """speech = clearly above the room noise; short holes inside a word are closed"""
    lo, hi = np.percentile(db, 8), np.percentile(db, 96); th = min(hi - 24, max(lo + 8, hi - 34)) if hi - lo > 20 else lo + (hi - lo) * .45
    m = db > th
    for a, b in runs(~m):
        if b - a < 9: m[a:b] = True
    for a, b in runs(m):
        if b - a < 5: m[a:b] = False
    return m

def eee(x, m, minlen=.28):
    """a hesitation is one held vowel: loud, voiced, spectrum hardly moves, and it stands apart from the next word"""
    n = len(m); w = np.hanning(640); pad = np.pad(x, (240, 640)); S = np.abs(np.fft.rfft(np.stack([pad[i * HOP:i * HOP + 640] * w for i in range(n)]), axis=1))[:, 4:130]
    S = np.maximum(S, 1e-6); env = np.stack([S[:, a:a + 9].mean(1) for a in range(0, 117, 9)], 1); L = np.log(env / env.mean(1, keepdims=True))
    mv = np.zeros(n); mv[5:-5] = np.abs(L[10:] - L[:-10]).mean(1)        # change over 100 ms
    out = []
    for a, b in runs(m & (mv < .33)):
        if (b - a) * .01 < minlen - .1: continue
        A, B = max(0, a - 6), min(n, b + 6)
        left = not m[max(0, A - 12):A + 5].all(); right = not m[B - 5:B + 12].all()
        if (left and right) or ((left or right) and (b - a) * .01 >= .45): out.append((A * .01, B * .01))
    return out

norm = lambda w: re.sub(r"[^\w]", '', w.lower().replace('ʻ', '').replace('ʼ', ''))
def takror(words):
    """'men men', 'bu test bu test', and a broken start: 'plat- platforma'. The first copy goes."""
    W = [norm(w['w']) for w in words]; out = []; i = 0
    while i < len(W):
        for n in (5, 4, 3, 2, 1):
            if i + 2 * n <= len(W) and W[i:i + n] == W[i + n:i + 2 * n] and all(W[i:i + n]) and words[i + n]['s'] - words[i + n - 1]['e'] < 1.2:
                out.append((words[i]['s'], words[i + n]['s'], ' '.join(x['w'] for x in words[i:i + n]))); i += n; break
        else:
            if i + 1 < len(W) and words[i]['w'].rstrip().endswith('-') and W[i] and W[i + 1].startswith(W[i]): out.append((words[i]['s'], words[i + 1]['s'], words[i]['w']))
            i += 1
    return out
KEEP_DOUBLE = {'juda', 'har', 'ha', 'yoq', 'katta', 'tez', 'sekin', 'asta', 'alohida', 'bir', 'xil'}   # said twice on purpose in Uzbek

def kes(x, words=None, pauza=.32, old=.07, keyin=.11):
    db = daraja(x); m = gap_mask(db); T = len(x) / SR; cuts = []
    for a, b in runs(~m):
        a, b = a * .01, b * .01
        if a <= .02: cuts.append((0, max(0, b - old), 'boshidagi jimlik'))
        elif b >= T - .03: cuts.append((min(T, a + .18), T, 'oxiridagi jimlik'))
        elif b - a > pauza: cuts.append((a + keyin, b - old, 'pauza %.2f s' % (b - a)))
    for a, b in eee(x, m): cuts.append((a, b, 'eee'))
    for a, b, w in takror(words or []):
        if norm(w) not in KEEP_DOUBLE: cuts.append((max(0, a - .03), b - .03, 'takror: ' + w))
    cuts = sorted(c for c in cuts if c[1] - c[0] > .06); keep = []; p = 0
    for a, b, _ in cuts:
        if a - p > .12: keep.append([round(p, 3), round(a, 3)])
        p = max(p, b)
    if T - p > .12: keep.append([round(p, 3), round(T, 3)])
    return keep, cuts, T

def main():
    a = sys.argv[1:]; opt = lambda n, d=None: a[a.index(n) + 1] if n in a else d
    src, wk = a[0], a[1]; os.makedirs(wk, exist_ok=True); tr = opt('--transcript'); words = None
    if tr: words = [w for s in json.load(open(tr))['segments'] for w in s['words']]
    keep, cuts, T = kes(ovoz(src), words, float(opt('--pauza', .32))); left = sum(e - s for s, e in keep)
    with open(f'{wk}/kes.txt', 'w') as f:
        f.write(f'{T:.1f} s -> {left:.1f} s, {len(cuts)} ta kesish\n' + ''.join('%7.2f – %7.2f  %s\n' % c for c in cuts))
    base = f'{wk}/spec.auto.json'; sp = json.load(open(base)) if os.path.exists(base) else dict(input=os.path.abspath(src), out=os.path.abspath(f'{wk}/reel.mp4'), captions=[], zooms='auto', brand='none')
    sp['keep'] = keep; sp['zooms'] = 'auto'; json.dump(sp, open(f'{wk}/spec.kes.json', 'w'), ensure_ascii=False, indent=1)
    print(open(f'{wk}/kes.txt').read().splitlines()[0])
    if '--qur' in a:
        fc = ''
        for i, (s, e) in enumerate(keep):
            z = 1 if i % 2 == 0 else 1.1
            fc += f"[0:v]trim={s}:{e},setpts=PTS-STARTPTS,scale=720:-2,crop=iw/{z}:ih/{z},scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=30[v{i}];[0:a]atrim={s}:{e},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={max(0, e - s - .012):.3f}:d=0.012[a{i}];"
        fc += ''.join(f'[v{i}][a{i}]' for i in range(len(keep))) + f'concat=n={len(keep)}:v=1:a=1[v][a]'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f'{wk}/kesilgan.mp4'], check=True)

if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    main()
