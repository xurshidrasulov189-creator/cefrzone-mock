#!/usr/bin/env python3
"""T17: cuts that land exactly on the beat.

As a module (voice builder):   from zarb import Setka;  g=Setka(120); start=g.keyin(t, bol=2)
As a check (after the render): python3 -I zarb.py check --bpm 120 --cuts 2.5,8.0,9.5 [--music mus.wav]
  every cut must sit within one frame (33 ms) of a half beat; --music also measures where the music really hits.
python3 -I zarb.py bpm mus.wav     -> tempo and first beat of a finished track (needs numpy only)
"""
import sys

class Setka:
    """Beat grid. bol = parts of a beat: 1 whole beat, 2 half beat, 4 quarter."""
    def __init__(s, bpm, off=0.0): s.bpm, s.off, s.bt = bpm, off, 60 / bpm
    def yaqin(s, t, bol=2): q = s.bt / bol; return s.off + round((t - s.off) / q) * q
    def keyin(s, t, bol=2):
        import math
        q = s.bt / bol; return s.off + math.ceil((t - s.off) / q - 1e-6) * q
    def xato(s, t, bol=2): return t - s.yaqin(t, bol)

def yukla(f, sr=11025):
    import subprocess, numpy as np
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<i2').astype(np.float32) / 32768, sr

def zarblar(f):
    """onset strength, 100 values a second"""
    import numpy as np
    x, sr = yukla(f); h = sr // 100; w = 512
    n = (len(x) - w) // h; win = np.hanning(w)
    S = np.log1p(30 * np.abs(np.fft.rfft(np.stack([x[i * h:i * h + w] * win for i in range(n)]), axis=1)))
    # frame i covers i*h .. i*h+w, a hit is seen first when it enters the window's middle
    o = np.maximum(0, np.diff(S, axis=0)).sum(1); return np.concatenate([[0], o]), w / 2 / sr

def temp(f, lo=70, hi=170):
    import numpy as np
    o, lag = zarblar(f); o = o - o.mean(); best = None
    for bpm in np.arange(lo, hi, .5):
        bt = 6000 / bpm; k = np.arange(int(len(o) / bt) - 1)
        for ph in np.arange(0, bt, 2):
            v = o[np.minimum((k * bt + ph).astype(int), len(o) - 1)].mean()
            if best is None or v > best[0]: best = (v, bpm, ph / 100 + lag)
    return best[1], best[2]

if __name__ == '__main__':
    a = sys.argv[1:]
    def opt(n, d=None): return a[a.index(n) + 1] if n in a else d
    if a and a[0] == 'bpm': print('bpm %.1f, first beat %.2f s' % temp(a[1]))
    elif a and a[0] == 'check':
        g = Setka(float(opt('--bpm')), float(opt('--off', 0))); bad = 0; on = None
        if opt('--music'): on = zarblar(opt('--music'))
        for c in map(float, opt('--cuts').split(',')):
            e = g.xato(c); ok = abs(e) <= .034; bad += not ok; s = ''
            if on:
                o, lag = on; i = int((c - lag) * 100); z = o[max(0, i - 8):i + 9]
                s = '  music hit %+.0f ms' % ((z.argmax() - min(8, i)) * 10) if len(z) else ''
            print(('OK  ' if ok else 'FAIL'), '%.3f s, %+.0f ms from the grid%s' % (c, e * 1000, s))
        sys.exit(1 if bad else 0)
    else: print(__doc__)
