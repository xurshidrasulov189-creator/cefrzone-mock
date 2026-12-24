#!/usr/bin/env python3
"""T23: one video, three openings. Only the first H seconds differ; after H every picture, word and beat is the same,
so a difference in the numbers comes from the opening.

python3 ilgak.py yasa 30 [B C]     run inside v/ (needs `python3 -m http.server 8834` there)
    v30/meta.json has "H" (length of the opening, on a beat) ; metaB.json, voiceB.wav … hold the other openings
    renders the body once, each opening alone, joins and mixes -> v30/final.mp4, finalB.mp4, finalC.mp4
python3 -I ilgak.py xulosa natija.tsv
    lines: variant <tab> views <tab> watched_3s <tab> clicks_or_signups   -> which opening holds people, and whether the gap is real
Test rules: same caption, cover, hour and audience; never two openings the same day to the same followers
(paid: one ad set, equal budget). Under 300 views each: no verdict.
"""
import json, math, os, subprocess, sys

def yasa(k, names):
    run = lambda c, **e: subprocess.run(c, check=True, env={**os.environ, **{a: str(b) for a, b in e.items()}})
    M = json.load(open(f'v{k}/meta.json')); H, D = M['H'], M['dur']; F = round(H * 30); assert abs(H * 30 - F) < 1e-6, 'H must be a whole frame'
    for n in names:
        m = json.load(open(f'v{k}/meta{n}.json')); same = lambda q: [(w['w'], w['t']) for w in q['words'] if w['t'] >= H]
        assert m['H'] == H and m['dur'] == D and same(m) == same(M), f'{n}: after {H}s the voice is not identical'
    run(['node', 'renz.js', k], KES=f'{H},{D}', HOOK='')
    for n in [''] + names:
        run(['node', 'renz.js', k], KES=f'0,{H}', HOOK=n); lst = f'v{k}/j{n}.txt'
        open(lst, 'w').write(f'file video{n}_0.mp4\nfile video_{F}.mp4\n')
        run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-i', lst, '-c', 'copy', f'v{k}/full{n}.mp4'])
        run([sys.executable, 'mixz.py', k], HOOK=n, VIDEO=f'full{n}.mp4')

def xulosa(f):
    R = []
    for l in open(f):
        c = l.split('\t')
        if len(c) >= 3 and c[1].strip().isdigit(): R.append((c[0], *[int(x) for x in c[1:4]]))
    R.sort(key=lambda r: -r[2] / max(1, r[1]))
    for r in R: print(f'{r[0]}: {100 * r[2] / max(1, r[1]):.1f}% 3 soniyadan oshdi ({r[2]}/{r[1]})' + (f', {r[3]} ta harakat' if len(r) > 3 else ''))
    if len(R) < 2: return print('Solishtirish uchun kamida 2 variant kerak')
    a, b = R[0], R[1]
    if min(r[1] for r in R) < 300: return print('XULOSA YOʻQ: har variantga kamida 300 koʻrish kerak')
    p = (a[2] + b[2]) / (a[1] + b[1]); se = math.sqrt(p * (1 - p) * (1 / a[1] + 1 / b[1])); z = (a[2] / a[1] - b[2] / b[1]) / se if se else 0
    lim = {2: 1.96, 3: 2.39}.get(len(R), 2.6)
    print(f'YUTDI: {a[0]}' if z >= lim else f'FARQ ISHONCHLI EMAS ({a[0]} biroz oldinda): sinovni davom ettiring', f'(z={z:.2f})')

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'yasa': yasa(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) > 2 and sys.argv[1] == 'xulosa': xulosa(sys.argv[2])
    else: print(__doc__)
