#!/usr/bin/env python3
"""Split Writing tests, the Speaking bank, articles and grammar lessons into a public part and an AES-GCM encrypted Premium part.

Usage: python3 tools/protect.py SECURE_DIR REPO_DIR [writing] [bank] [articles] [grammar]     (no names = all four)
SECURE_DIR holds the full (plain) sources and the keys, outside the public repo:
  writing_tests_full.json, bank_full.json, articles_full.json {"b1": [...], "b2", "c1"}, grammar_full.json [...],
  keys.json {"writing": b64, "bank": b64, "articles": b64, "grammar": b64}
Writes into REPO_DIR: writing/tests_pub.json, writing/tests.enc, bank/bank_pub.json, bank/bank.enc
and the first-20 parts for the 10-day plan (writing/tests_a.enc, bank/bank_a.enc, key = sha256 of the full key, see tools/lim20_1222.sql).
The site asks the server for the key (prem_key / t_prem_key) only for Premium students and teachers.
Articles and grammar: articles/<level>_pub.json and grammar/lessons_pub.json hold the free ones whole and only the list data of the others;
every paid one is its own small file articles/x/<id>.enc, grammar/x/<id>.enc with its own key = sha256(key || ':' || id), the same as
content_key() in tools/finish_1224.sql, so the plan limits (30 / 100 articles, 10 / 20 lessons) hold on the server too.
The old open files articles/<level>.json and grammar/lessons.json stay until the keys are in the database; the site falls back to them.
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
want = set(sys.argv[3:]) or {'writing', 'bank', 'articles', 'grammar'}
keys = json.load(open(os.path.join(sec, 'keys.json')))
AR_FREE = 5      # the first 5 articles of a level stay open (AR_FREE in articles/articles.js)
GR_FREE = {'g01', 'g02', 'g03', 'g11', 'g12', 'g13', 'g21', 'g22', 'g23'}      # GR_FREE in grammar/grammar.js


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


if 'writing' in want:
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
    print('writing: %d open, %d encrypted' % (WR_FREE, len(prem)))

if 'bank' in want:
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
    print('bank: %d topics open, %d encrypted' % (BANK_FREE, len(be['topics'])))


def key_item(k, i):   # same formula as content_key()
    return base64.b64encode(hashlib.sha256((k + ':' + i).encode()).digest()).decode()


def split(items, free, meta, k, folder):
    """public list (free ones whole, others only `meta` + locked) and one .enc per paid item"""
    d = os.path.join(repo, folder)
    os.makedirs(d, exist_ok=True)
    out = []
    for x in items:
        if free(x):
            out.append(x)
            continue
        out.append({m: x[m] for m in meta if m in x} | {'locked': 1})
        enc(x, key_item(k, x['id']), os.path.join(d, x['id'] + '.enc'))
    return out


if 'articles' in want:
    A = json.load(open(os.path.join(sec, 'articles_full.json'), encoding='utf-8'))
    for lvl, L in A.items():
        p = split(L, lambda x: int(x['id'].split('-')[1]) <= AR_FREE, ('id', 't', 'tp', 'ic', 'uz', 'n'), keys['articles'], 'articles/x')
        dump({'lvl': lvl, 'a': p}, os.path.join(repo, 'articles/%s_pub.json' % lvl))
        print('articles %s: %d open, %d encrypted' % (lvl, sum('locked' not in x for x in p), sum('locked' in x for x in p)))

if 'grammar' in want:
    G = json.load(open(os.path.join(sec, 'grammar_full.json'), encoding='utf-8'))
    p = split(G, lambda x: x['id'] in GR_FREE, ('id', 'band', 'lv', 'ic', 'plan', 't'), keys['grammar'], 'grammar/x')
    dump(p, os.path.join(repo, 'grammar/lessons_pub.json'))
    print('grammar: %d open, %d encrypted' % (sum('locked' not in x for x in p), sum('locked' in x for x in p)))
