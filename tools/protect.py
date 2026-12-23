#!/usr/bin/env python3
"""Split Writing tests and the Speaking bank into a public part and an AES-GCM encrypted Premium part.

Usage: python3 tools/protect.py SECURE_DIR REPO_DIR
SECURE_DIR holds the full (plain) sources and the keys, outside the public repo:
  writing_tests_full.json, bank_full.json, keys.json {"writing": b64, "bank": b64}
Writes into REPO_DIR: writing/tests_pub.json, writing/tests.enc, bank/bank_pub.json, bank/bank.enc
and the first-20 parts for the 10-day plan (writing/tests_a.enc, bank/bank_a.enc, key = sha256 of the full key, see tools/lim20_1222.sql).
The site asks the server for the key (prem_key / t_prem_key) only for Premium students and teachers.
Edit the FULL files in SECURE_DIR (never the public ones), then run this again.
"""
import base64, hashlib, json, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

WR_FREE = 3      # Writing tests 1-3 stay open (WR_FREE_T in writing.js)
BANK_FREE = 5    # first 5 Speaking topics stay open (app_pay.free_topics default)
LIM = 20         # the 10-day plan: Writing tests 1-20, first 20 Speaking topics (app_pay.lim_n)
LIM_B = 50       # the 1-month plan: Writing tests 1-50 (tools/tiers_1223.sql); it gets the whole Speaking bank (30 topics)
PHR_FREE = 4     # general phrases shown per part in free topics (partPhr: G.slice(0,4))

sec, repo = sys.argv[1], sys.argv[2]
keys = json.load(open(os.path.join(sec, 'keys.json')))


def key_a(k):   # same formula as prem_key('writing_a' | 'bank_a')
    return base64.b64encode(hashlib.sha256((k + ':a20').encode()).digest()).decode()


def key_b(k):   # same formula as prem_key('writing_b')
    return base64.b64encode(hashlib.sha256((k + ':b50').encode()).digest()).decode()


# same patterns as the secret grep in tools/ci_check.py: random base64 can look like a JWT ("eyJ...") or a key
BAD = re.compile(r'eyJ[a-zA-Z0-9_-]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|[0-9]{8,10}:[A-Za-z0-9_-]{35}')


def enc(obj, key, path):
    data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
    while True:  # new IV until the ciphertext cannot trip the CI secret grep
        iv = os.urandom(12)
        ct = AESGCM(base64.b64decode(key)).encrypt(iv, data, None)
        out = base64.b64encode(iv).decode() + '.' + base64.b64encode(ct).decode()
        if not BAD.search(out):
            break
    open(path, 'w').write(out)


def dump(obj, path):
    json.dump(obj, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


# Writing: tests 1-3 whole; the rest only id/title/q for the list (the rest is encrypted)
W = json.load(open(os.path.join(sec, 'writing_tests_full.json'), encoding='utf-8'))
pub, prem = [], []
for t in W['tests']:
    if t['id'] <= WR_FREE:
        pub.append(t)
    else:
        pub.append({k: t[k] for k in ('id', 'title', 'q', 't2type') if k in t} | {'locked': 1})
        prem.append(t)
dump({'tests': pub}, os.path.join(repo, 'writing/tests_pub.json'))
enc({'tests': prem}, keys['writing'], os.path.join(repo, 'writing/tests.enc'))
enc({'tests': [t for t in prem if t['id'] <= LIM]}, key_a(keys['writing']), os.path.join(repo, 'writing/tests_a.enc'))
enc({'tests': [t for t in prem if t['id'] <= LIM_B]}, key_b(keys['writing']), os.path.join(repo, 'writing/tests_b.enc'))

# Speaking bank: topic words/collocations/phrases of locked topics and the 4 phrase decks are Premium
B = json.load(open(os.path.join(sec, 'bank_full.json'), encoding='utf-8'))
bp = {'v': B['v'], 'topics': [], 'linkers': [], 'idioms': [], 'phrasal': [], 'phrases': [], 'locked': 1}
be = {'topics': {}, 'linkers': B['linkers'], 'idioms': B['idioms'], 'phrasal': B['phrasal'], 'phrases': B['phrases']}
for i, t in enumerate(B['topics']):
    if i < BANK_FREE:
        bp['topics'].append(t)
    else:
        bp['topics'].append({k: v for k, v in t.items() if k not in ('vocab', 'colloc', 'phr')} | {'vocab': [], 'colloc': [], 'phr': []})
        be['topics'][t['id']] = {k: t[k] for k in ('vocab', 'colloc', 'phr') if k in t}
# locked decks keep their length (counts and lock cards on the site) with empty placeholders
for k in ('linkers', 'idioms', 'phrasal'):
    bp[k] = [{'w': '', 'uz': '', 'ex': ''} for _ in B[k]]
seen = {}
for p in B['phrases']:
    u = p.get('use')
    if seen.get(u, 0) < PHR_FREE:
        bp['phrases'].append(p); seen[u] = seen.get(u, 0) + 1
    else:
        bp['phrases'].append({'w': '', 'uz': '', 'ex': '', 'use': ''})
dump(bp, os.path.join(repo, 'bank/bank_pub.json'))
enc(be, keys['bank'], os.path.join(repo, 'bank/bank.enc'))
first = {t['id'] for t in B['topics'][:LIM]}
enc(be | {'topics': {i: x for i, x in be['topics'].items() if i in first}}, key_a(keys['bank']), os.path.join(repo, 'bank/bank_a.enc'))
print('writing: %d open, %d encrypted; bank: %d topics open, %d encrypted' % (WR_FREE, len(prem), BANK_FREE, len(be['topics'])))
