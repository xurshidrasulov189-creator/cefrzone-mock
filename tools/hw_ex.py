#!/usr/bin/env python3
"""Encrypt the interactive Workbook exercises for the Homework section.

Usage: python3 tools/hw_ex.py SRC_DIR REPO_DIR [PAGE ...]
SRC_DIR (outside the public repo) holds pNNN.json (one workbook page each) and key.txt (base64 AES-256 key).
Writes REPO_DIR/hw/ex/pNNN.enc and hw/ex/index.json (the list of pages that have exercises).
Each page is encrypted with HMAC-SHA256(master, 'pNNN'). Students get only the keys of pages their group was given
(hw_ex_keys); the admin gets the master (t_hw_ex_key). SQL: hw_ex.sql, kept outside the repo.
"""
import base64, glob, hashlib, hmac, io, json, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

src, repo = sys.argv[1], sys.argv[2]
key = base64.b64decode(open(os.path.join(src, 'key.txt')).read().strip())
out = os.path.join(repo, 'hw', 'ex'); os.makedirs(out, exist_ok=True)
TYPES = {'pick', 'gap', 'text', 'seq', 'match', 'mc', 'write'}
only = set(map(int, sys.argv[3:]))  # page numbers to write again; none = all
pages = []
for f in sorted(glob.glob(os.path.join(src, 'p[0-9][0-9][0-9].json'))):
    d = json.load(open(f, encoding='utf-8'))
    p = int(re.search(r'p(\d{3})\.json$', f).group(1)); assert d['p'] == p, f
    for e in d['ex']:
        assert e['t'] in TYPES, (f, e['id'])
        for i, it in enumerate(e['items']):
            if e['t'] == 'pick': assert it['s'].count('{') == len(it['a']), (f, e['id'], i)
            if e['t'] == 'gap': assert len(re.findall(r'_{3,}', it['s'])) == len(it['a']), (f, e['id'], i)
            if e['t'] == 'seq': assert sorted(x['a'] for x in e['items']) == list(range(1, len(e['items']) + 1)), (f, e['id'])
            if e['t'] == 'match': assert 0 <= it['a'] < len(e['opts']), (f, e['id'], i)
            if e['t'] == 'mc': assert 0 <= it['a'] < len(it['o']), (f, e['id'], i)
    # Beginner / Elementary pages (83+): no page picture in the private store, so each picture an exercise needs is cut out here and travels inside the encrypted file
    if p >= 83:
        for e in d['ex']:
            if 'pic' not in e: continue
            from PIL import Image
            im = Image.open(os.path.join(src, 'pages', 'p%03d.jpg' % p)).convert('L'); W, H = im.size; x, y, w, h = e.pop('pic')
            im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H))); b = io.BytesIO(); im.save(b, 'WEBP', quality=62)
            e['img'] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); e['iw'] = min(100, max(60, round(w * 160)))
    pk = hmac.new(key, b'p%03d' % p, hashlib.sha256).digest()  # per-page key; server hands out only the given pages' keys
    while True:  # random base64 can look like a token ("eyJ…") to tools/ci_check.py: then encrypt again with a new iv
        iv = os.urandom(12)
        ct = AESGCM(pk).encrypt(iv, json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode(), None)
        s = base64.b64encode(iv).decode() + '.' + base64.b64encode(ct).decode()
        if not re.search(r'eyJ[a-zA-Z0-9_-]{20}|sk-[A-Za-z0-9]{20}|AIza[0-9A-Za-z_-]{30}', s): break
    if not only or p in only: open(os.path.join(out, 'p%03d.enc' % p), 'w').write(s)
    pages.append(p)
json.dump(pages, open(os.path.join(out, 'index.json'), 'w'))
print('pages', pages)
