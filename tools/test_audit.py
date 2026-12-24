#!/usr/bin/env python3
"""CEFRprep test audit: Reading, Listening, Writing, Speaking tests 1-70 (read-only).

Usage (from anywhere):
    python3 tools/test_audit.py                 # audit, print summary
    python3 tools/test_audit.py --out /mnt/project-files/team/test_audit_YYYY-MM-DD.md
    python3 tools/test_audit.py --json audit.json --show 40

What it checks (ERROR = must fix, WARN = look at it):
  format     part / question counts per the Multilevel format as built on CEFRprep, required fields,
             audio / image files present
  keys       every question has a key, key valid for the type, matching keys unique inside a part
  expl       explanation agrees with the key: "why" must not name the key as a wrong option, the Uzbek
             "uz" must not present another option as the answer, extraNote lists exactly the unused letters
  wordlimit  gap answers obey the instruction (ONE WORD, ONE WORD AND/OR A NUMBER, NO MORE THAN ...)
             and are found in the text / audio script
  evidence   "ev" is an exact substring of the text / script
  rp1        Reading Part 1: the answer is in the sentence just before the gap, one gap per sentence
  pattern    answer letters not degenerate (all the same, A-B-C-D order), identical answer order in the
             same part of two tests, overall letter balance
  dup-*      across ALL tests and sections: same / near-same titles, passages (word 6-gram Jaccard),
             sentences, questions, Writing / Speaking prompts
  topic      topic overlap between parts of different tests (tf-idf cosine) - warnings only
  style      Uzbek written with ' or ’ instead of ʻ (U+02BB) in oʻ/gʻ

Premium tests are decrypted IN MEMORY only, with key files that live outside the repo
(defaults below, override with --rkeys/--lkeys/--secure). Nothing is written except --out/--json.
Without keys only the free tests (1-3) and Speaking (plain in app.js) are audited.
Decryption uses the `cryptography` package if installed, otherwise `node` (both AES-256-GCM).
Python stdlib otherwise.
"""
import argparse, base64, collections, json, math, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
N_TESTS = 70
# key material lives OUTSIDE the repo (Islamov's project files); override with --rkeys/--lkeys/--secure
# or the env vars CEFR_RKEYS / CEFR_LKEYS / CEFR_SECURE.


def _first(pattern):
    import glob
    hits = sorted(glob.glob(pattern))
    return hits[0] if hits else ''


DEF_RKEYS = os.environ.get('CEFR_RKEYS') or _first('/mnt/project-files/reading-platform/scripts/keys_*.json')
DEF_LKEYS = os.environ.get('CEFR_LKEYS') or _first('/mnt/project-files/listening-platform/scripts/keys_*.json')
DEF_SECURE = os.environ.get('CEFR_SECURE') or '/mnt/project-files/cefrprep-secure/'

# ------------------------------------------------------------------------------------------
# issues
ISSUES = []


def issue(sev, check, where, msg):
    ISSUES.append({'sev': sev, 'check': check, 'where': where, 'msg': msg})


def E(check, where, msg):
    issue('ERROR', check, where, msg)


def W(check, where, msg):
    issue('WARN', check, where, msg)


# ------------------------------------------------------------------------------------------
# decryption (in memory)
def _aes_gcm_dec(key_b64, blob):
    iv_b64, ct_b64 = blob.strip().split('.')
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        return AESGCM(base64.b64decode(key_b64)).decrypt(base64.b64decode(iv_b64), base64.b64decode(ct_b64), None).decode('utf-8')
    except ImportError:
        js = ("const c=require('crypto');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const [k,iv,b]=s.split('\\n');"
              "const buf=Buffer.from(b,'base64');const d=c.createDecipheriv('aes-256-gcm',Buffer.from(k,'base64'),Buffer.from(iv,'base64'));"
              "d.setAuthTag(buf.subarray(buf.length-16));process.stdout.write(Buffer.concat([d.update(buf.subarray(0,buf.length-16)),d.final()]))})")
        r = subprocess.run(['node', '-e', js], input=f'{key_b64}\n{iv_b64}\n{ct_b64}', capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(r.stderr.strip()[:200])
        return r.stdout


def _load_json(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def load_numbered(section, keyfile):
    """Reading / Listening: t1-3.json plain, t4+.enc. Returns {n: dict}, skipped list."""
    keys = {}
    if keyfile and os.path.isfile(keyfile):
        keys = _load_json(keyfile)
    out, skipped = {}, []
    for n in range(1, N_TESTS + 1):
        pj, pe = ROOT / section / f't{n}.json', ROOT / section / f't{n}.enc'
        try:
            if pj.is_file():
                out[n] = _load_json(pj)
            elif pe.is_file():
                if str(n) not in keys:
                    skipped.append(n)
                    continue
                out[n] = json.loads(_aes_gcm_dec(keys[str(n)], pe.read_text()))
            else:
                E('format', f'{section[0].upper()}{n}', f'{section}/t{n}.json|.enc missing')
        except Exception as e:  # wrong key / broken file
            E('format', f'{section[0].upper()}{n}', f'cannot read/decrypt: {e}')
    return out, skipped


def load_writing(secure):
    pub = _load_json(ROOT / 'writing/tests_pub.json')['tests']
    kp = os.path.join(secure, 'keys.json') if secure else ''
    if kp and os.path.isfile(kp):
        try:
            prem = json.loads(_aes_gcm_dec(_load_json(kp)['writing'], (ROOT / 'writing/tests.enc').read_text()))['tests']
            full = [t for t in pub if not t.get('locked')] + prem
            return {t['id']: t for t in full}, []
        except Exception as e:
            E('format', 'W', f'writing/tests.enc cannot be decrypted: {e}')
    return {t['id']: t for t in pub if not t.get('locked')}, [t['id'] for t in pub if t.get('locked')]


def load_speaking():
    src = (ROOT / 'app.js').read_text(encoding='utf-8')
    m = re.search(r'const MOCKS=\[\n(.*?)\n\];', src, re.S)
    if not m:
        E('format', 'S', 'const MOCKS=[ ... ]; not found in app.js')
        return {}
    out = {}
    for line in m.group(1).split('\n'):
        line = line.strip().rstrip(',')
        if not line.startswith('{'):
            continue
        try:
            o = json.loads(line)
        except Exception as e:
            E('format', 'S', f'MOCKS line does not parse: {e}: {line[:60]}')
            continue
        mm = re.match(r'm(\d+)$', o.get('id', ''))
        if mm:
            out[int(mm.group(1))] = o
    return out


# ------------------------------------------------------------------------------------------
# text helpers
APOS = str.maketrans({'’': "'", '‘': "'", 'ʼ': "'", '`': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...'})


def norm(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', (s or '').translate(APOS))
    s = ''.join(c for c in s if not unicodedata.combining(c))  # déjà -> deja, crèche -> creche
    return re.sub(r'[^a-z0-9]+', ' ', s.lower().replace("'", '')).strip()


STOP = set('''a an the and or but if of to in on at by for with from as is are was were be been being it its this that these
those there their they them he she his her him we our you your i me my mine not no so than then too very can could will would
shall should may might must do does did done have has had having about into over after before also just only more most
some any all each other such what which who whom whose when where why how up out off again further once here both few own
same s t don now one two three four five six seven eight nine ten many much well even ever every because while during
until against between through above below under very really like get got make made say said see seen lot lots thing things
way ways people person time year years day days new old good bad first last next us dont im ive youre its thats lets'''.split())


def words(s):
    return [w for w in norm(s).split() if w]


def content(s):
    return [w for w in words(s) if w not in STOP and len(w) > 2 and not w.isdigit()]


def shingles(s, k=6):
    w = words(s)
    return {' '.join(w[i:i + k]) for i in range(max(0, len(w) - k + 1))}


def jacc(a, b):
    return len(a & b) / len(a | b) if a and b else 0.0


SENT_ABBR = re.compile(r'\b(Mr|Mrs|Ms|Dr|St|Prof|Mt|No|vs|etc|e\.g|i\.e|U\.S|a\.m|p\.m)\.$', re.I)


def sentences(text):
    parts, cur = [], ''
    for chunk in re.split(r'(?<=[.!?])(?=["”’»)]?\s+)', text):
        cur += chunk
        if SENT_ABBR.search(cur.strip().rstrip('"”’»)')):
            continue
        if cur.strip():
            parts.append(cur.strip())
        cur = ''
    if cur.strip():
        parts.append(cur.strip())
    return parts


def ev_segments(ev):
    ev = re.sub(r'^\s*(?:Previous sentence|Speaker \d+)\s*:\s*', '', ev or '')
    segs = re.split(r'…|\.\.\.|\s/\s', ev)
    out = []
    for s in segs:
        s = s.strip().strip('"“”«»\'‘’ ').strip()
        s = re.sub(r'\((?:verb|noun|adj\.?|adjective|adverb|plural|singular)[^)]*\)\s*$', '', s).strip().strip('"“”«» ')
        if len(norm(s)) >= 3:
            out.append(s)
    return out


def ev_check(where, ev, haystack, check='evidence', quoted=False):
    """quoted=True (Reading): the site highlights only the "quoted" fragments of ev (rdEvFrags in reading.js),
    so every quoted fragment must be in the text (ERROR when none is); an ev without quotes is a summary
    (WARN once per test, see summary_ev). Listening: the whole ev (split at ...) must be in the script."""
    if not str(ev or '').strip():
        return
    if quoted:
        frags = []
        for m in re.finditer(r'["“]([^"”]{6,})["”]', ev):
            for f in re.split(r'…|\.\.\.', m.group(1)):
                f = f.strip().rstrip('.,;:')
                if len(f) >= 12:
                    frags.append(f)
        if not frags:
            body = re.sub(r'^\s*(?:Para(?:graph)?\s*\d+|Previous sentence)\s*:\s*', '', ev).strip()
            if ' ' + norm(body) + ' ' not in ' ' + norm(haystack) + ' ':
                SUMMARY_EV[where.split()[0]] += 1
            return
        segs = frags
    else:
        segs = ev_segments(ev)
        if not segs:
            return
    nh = ' ' + norm(haystack) + ' '
    miss = [s for s in segs if ' ' + norm(s) + ' ' not in nh]
    if len(miss) == len(segs):
        E(check, where, f'ev not found in text/script: "{segs[0][:80]}"')
    elif miss:
        W(check, where, f'part of ev not found: "{miss[0][:80]}"')


SUMMARY_EV = collections.Counter()
EMPTY_F = collections.Counter()


# option letters named in an explanation ("A: ...", "A, B – ...", "B va C ...")
LBL = re.compile(r'(?:^|[\s,;.«"/])([A-J])(?=\s*[:–—]|\s+-\s|\s*,\s*[A-J]\b|\s+(?:va|and|&|ham)\s+[A-J]\b|\s*/\s*[A-J]\b)')
NEG = re.compile(r'notoʻgʻri|noto\'g\'ri|notoʼgʼri|emas|tuzoq|yoʻq|yo\'q|xato|rad et|aytilmagan|tilga olinmagan|mos kelmaydi|'
                 r'boshqa|faqat|aksi|ammo|lekin|biroq|[a-zʻ]+m[ae]gan\b|[a-zʻ]+maydi\b|[a-zʻ]+mas\b|'
                 r'wrong|not |no |incorrect|trap|distractor|isn|doesn|didn|never|only|but ', re.I)
CORRECT_UZ = re.compile(r'(?:toʻgʻri javob|to\'g\'ri javob|javob(?:i)?)\s*[:\-–—]?\s*([A-J])\b|\b([A-J])\s*(?:–|-|—)?\s*toʻgʻri\b', re.I)


def labelled(s):
    return set(LBL.findall(s or ''))


def gap_word_count(ans, allow_number):
    """(non-number words, number tokens)"""
    numwords = set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen '
                   'eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million half past quarter '
                   'oclock am pm and a'.split())
    toks = [t for t in re.split(r'\s+', ans.lower().replace('-', '').replace('.', '').replace(':', '')) if t] if allow_number else ans.split()
    if not allow_number:
        return len([t for t in toks if t]), 0
    nums = [t for t in toks if re.fullmatch(r'[0-9]+(?:st|nd|rd|th|s|am|pm|km|kg|m)?', t) or t in numwords]
    return len(toks) - len(nums), len(nums)


def word_limit(instr):
    s = (instr or '').upper()
    if 'WORD OR SHORT PHRASE' in s or 'A WORD OR SHORT PHRASE' in s:
        return 3, False
    m = re.search(r'NO MORE THAN (ONE|TWO|THREE) WORDS?( AND/OR A NUMBER)?', s) or re.search(r'\b(ONE|TWO|THREE) WORDS?( AND/OR A NUMBER)?', s)
    if not m:
        return None, False
    return {'ONE': 1, 'TWO': 2, 'THREE': 3}[m.group(1)], bool(m.group(2))


def gap_ids(s):
    return [int(x) for x in re.findall(r'\{\{(\d+)\}\}', s or '')]


def uz_style(where, s):
    # oʻ/gʻ written with ' ’ ` ‘ (English possessives like "dog's" are fine)
    return 1 if re.search(r"[oOgG]['’`‘](?!s\b)[a-z]", s or '') else 0


# ------------------------------------------------------------------------------------------
# shared key checks
def check_answer_record(where, a, letter_set=None):
    if not a or not isinstance(a.get('a'), list) or not a['a'] or not str(a['a'][0]).strip():
        E('keys', where, 'no key')
        return None
    for f in ('ev', 'uz'):
        if not str(a.get(f, '')).strip():
            EMPTY_F[(where.split()[0], f)] += 1
    k = str(a['a'][0]).strip()
    if letter_set is not None:
        if k not in letter_set:
            E('keys', where, f'key {k!r} not one of {"".join(sorted(letter_set))}')
        if not str(a.get('why', '')).strip():
            EMPTY_F[(where.split()[0], 'why')] += 1
    return k


def check_letter_expl(where, a, key, letters, opt_text=None):
    """why must not name the key as wrong; uz must not present another letter as the answer."""
    why, uz = a.get('why', '') or '', a.get('uz', '') or ''
    wl = labelled(why) & set(letters)
    if key in wl:
        # allowed only if the why clearly calls the key correct
        seg = why[why.find(key):why.find(key) + 40]
        if not re.search(r'correct|toʻgʻri|right|javob', seg, re.I):
            E('expl', where, f'"why" names the key {key} among wrong options: {why[:110]}')
    for m in CORRECT_UZ.finditer(uz):
        L = m.group(1) or m.group(2)
        if L and L in letters and L != key:
            E('expl', where, f'"uz" calls {L} the answer, key is {key}: {uz[:110]}')
    key_named = re.search(r'(?<![A-Za-z\'ʻʼ’])' + key + r'(?![A-Za-zʻʼ’\'])', uz)
    if not key_named:
        bad, named = set(), set()
        for m in LBL.finditer(uz):
            L = m.group(1)
            if L in letters and L != key:
                named.add(L)
                if not NEG.search(uz[m.start(1):m.start(1) + 90]):
                    bad.add(L)
        # one other letter explained as if it were the answer (several letters = distractors discussed)
        if len(named) == 1 and bad and not (bad <= wl):
            E('expl', where, f'"uz" explains option {"/".join(sorted(bad))} without negation and never names the key {key}: {uz[:110]}')
    # quoted option text in uz/why that belongs to another option
    if opt_text:
        quotes = re.findall(r'[«"“]([^»"”]{8,})[»"”]', uz + ' ' + why)
        kt = set(content(opt_text.get(key, '')))
        for q in quotes:
            qs = set(content(q))
            if len(qs) < 3:
                continue
            for L, t in opt_text.items():
                ts = set(content(t))
                if L != key and ts and jacc(qs, ts) >= 0.75 and jacc(qs, kt) < 0.3 and L not in wl and not NEG.search(uz[uz.find(q) - 30:uz.find(q)] if q in uz else ''):
                    if q in uz:  # only the Uzbek explanation is meant to quote the right option
                        W('expl', where, f'"uz" quotes the text of option {L} (key {key}): «{q[:70]}»')


# ------------------------------------------------------------------------------------------
# Reading
def audit_reading(R, units, patt):
    for n, d in sorted(R.items()):
        T = f'R{n}'
        P = {p.get('n'): p for p in d.get('parts', [])}
        A = d.get('ans', {})
        if sorted(P) != [1, 2, 3, 4, 5]:
            E('format', T, f'parts {sorted(P)} (need 1-5)')
            continue
        want = {1: 'gap', 2: 'match', 3: 'head', 4: 'text', 5: 'text'}
        for i, t in want.items():
            if P[i].get('type') != t:
                E('format', T, f'P{i} type {P[i].get("type")} (need {t})')
        if sorted(int(q) for q in A) != list(range(1, 36)):
            E('format', T, f'answer keys for {len(A)} questions (need Q1-35)')
        if not d.get('title'):
            W('fields', T, 'no title')
        uzbad = sum(uz_style(T, x.get('uz', '')) for x in A.values())
        if uzbad:
            W('style', T, f'{uzbad} Uzbek explanations use \' or ’ instead of ʻ in oʻ/gʻ')

        # ---- Part 1 gap fill
        p1 = P[1]
        paras = p1.get('paras', [])
        txt = ' '.join(paras)
        ids = gap_ids(txt)
        if ids != list(range(1, 7)):
            E('format', T, f'P1 gaps {ids} (need 1-6 in order)')
        lim, _ = word_limit(p1.get('instr'))
        if lim != 1:
            W('format', T + ' P1', f'instruction word limit {lim}: {p1.get("instr", "")[:80]}')
        rest = re.sub(r'\{\{\d+\}\}', ' ', txt)
        units.append(('R', n, 'P1', p1.get('title', ''), rest))
        sents = []
        for para in paras:
            sents += sentences(para)
        for q in range(1, 7):
            w = f'{T} Q{q}'
            a = A.get(str(q))
            k = check_answer_record(w, a)
            if not k:
                continue
            for alt in a['a']:
                if len(alt.split()) > 1:
                    E('wordlimit', w, f'P1 answer "{alt}" is more than ONE WORD')
            si = next((i for i, s in enumerate(sents) if '{{%d}}' % q in s), None)
            if si is None:
                continue
            if len(gap_ids(sents[si])) > 1:
                E('rp1', w, f'more than one gap in the sentence: {sents[si][:90]}')
            if si == 0:
                E('rp1', w, 'gap is in the first sentence (no sentence before it)')
                continue
            prev = re.sub(r'\{\{\d+\}\}', ' ', sents[si - 1])
            if not re.search(r'(?<![A-Za-z])' + re.escape(k.lower()) + r'(?![A-Za-z])', prev.lower().translate(APOS)):
                anywhere = re.search(r'(?<![A-Za-z])' + re.escape(k.lower()) + r'(?![A-Za-z])', rest.lower())
                E('rp1', w, f'answer "{k}" not in the sentence before the gap'
                  + ('' if anywhere else ' (nor anywhere in the text)') + f' | before: {prev[:90]}')
            ev = a.get('ev', '')
            ev_check(w, ev, rest, quoted=True)

        # ---- Part 2 matching
        p2 = P[2]
        qs, opts = p2.get('qs', []), p2.get('opts', [])
        letters = [o.get('k') for o in opts]
        if [q.get('n') for q in qs] != list(range(7, 15)):
            E('format', T, f'P2 people {[q.get("n") for q in qs]} (need 7-14)')
        if letters != list('ABCDEFGHIJ'):
            E('format', T, f'P2 options {"".join(map(str, letters))} (need A-J)')
        otext = {o.get('k'): o.get('text', '') for o in opts}
        hay2 = ' '.join(otext.values()) + ' ' + ' '.join(q.get('text', '') for q in qs)
        units.append(('R', n, 'P2', p2.get('optTitle', ''), hay2))
        keys = []
        for q in range(7, 15):
            w = f'{T} Q{q}'
            a = A.get(str(q))
            k = check_answer_record(w, a, set(letters))
            if k:
                keys.append(k)
                check_letter_expl(w, a, k, letters)
                ev_check(w, a.get('ev', ''), hay2, quoted=True)
        extra_note(T + ' P2', p2, letters, keys)
        part_keys(T + ' P2', keys, unique=True)
        patt[('R', 'P2')].append((n, ''.join(keys)))

        # ---- Part 3 headings
        p3 = P[3]
        heads = [h.get('k') for h in p3.get('heads', [])]
        pn = [x.get('n') for x in p3.get('paras', [])]
        if heads != list('ABCDEFGH'):
            E('format', T, f'P3 headings {"".join(map(str, heads))} (need A-H)')
        if pn != list(range(15, 21)):
            E('format', T, f'P3 paragraphs {pn} (need 15-20)')
        hay3 = ' '.join(x.get('text', '') for x in p3.get('paras', []))
        units.append(('R', n, 'P3', p3.get('title', ''), hay3))
        keys = []
        for q in range(15, 21):
            w = f'{T} Q{q}'
            a = A.get(str(q))
            k = check_answer_record(w, a, set(heads))
            if k:
                keys.append(k)
                check_letter_expl(w, a, k, heads)
                ev_check(w, a.get('ev', ''), hay3, quoted=True)
        extra_note(T + ' P3', p3, heads, keys)
        part_keys(T + ' P3', keys, unique=True)
        patt[('R', 'P3')].append((n, ''.join(keys)))

        # ---- Parts 4 and 5
        for pi, spec in ((4, [('mcq', range(21, 25)), ('tf', range(25, 30))]),
                         (5, [('sum', range(30, 34)), ('mcq', range(34, 36))])):
            p = P[pi]
            hay = ' '.join(p.get('paras', []))
            units.append(('R', n, f'P{pi}', p.get('title', ''), hay))
            groups = p.get('groups', [])
            if [g.get('kind') for g in groups] != [s[0] for s in spec]:
                E('format', T, f'P{pi} groups {[g.get("kind") for g in groups]} (need {[s[0] for s in spec]})')
                continue
            for g, (kind, rng) in zip(groups, spec):
                if kind == 'sum':
                    got = gap_ids(g.get('text', ''))
                    if got != list(rng):
                        E('format', T, f'P{pi} summary gaps {got} (need {list(rng)})')
                    lim, num = word_limit(g.get('instr'))
                    for q in rng:
                        w = f'{T} Q{q}'
                        a = A.get(str(q))
                        k = check_answer_record(w, a)
                        if not k:
                            continue
                        for i, alt in enumerate(a['a']):
                            nw, _ = gap_word_count(alt, num)
                            if lim and nw > lim:
                                (E if i == 0 else W)('wordlimit', w, f'answer "{alt}" exceeds {lim} word(s) ({g.get("instr", "")[:60]})')
                        if not any(re.search(r'(?<![a-z])' + re.escape(norm(x)) + r'(?![a-z])', norm(hay)) for x in a['a']):
                            E('wordlimit', w, f'summary answer {a["a"]} not found in the text')
                        ev_check(w, a.get('ev', ''), hay, quoted=True)
                    continue
                qn = [x.get('n') for x in g.get('qs', [])]
                if qn != list(rng):
                    E('format', T, f'P{pi} {kind} questions {qn} (need {list(rng)})')
                keys = []
                for x in g.get('qs', []):
                    q = x.get('n')
                    w = f'{T} Q{q}'
                    a = A.get(str(q))
                    if kind == 'mcq':
                        ol = [o.get('k') for o in x.get('opts', [])]
                        if ol != list('ABCD'):
                            E('format', w, f'options {"".join(map(str, ol))} (need A-D)')
                        k = check_answer_record(w, a, set(ol))
                        if k:
                            check_letter_expl(w, a, k, ol, {o.get('k'): o.get('text', '') for o in x.get('opts', [])})
                    else:
                        k = check_answer_record(w, a, {'A', 'B', 'C'})
                        if k:
                            check_tf_expl(w, a, k)
                    if k:
                        keys.append(k)
                        ev_check(w, a.get('ev', ''), hay, quoted=True)
                part_keys(f'{T} P{pi} {kind}', keys, unique=False, min_len=4)
                patt[('R', f'P{pi}{kind}')].append((n, ''.join(keys)))


TF_WORDS = {'A': ('TRUE', 'toʻgʻri'), 'B': ('FALSE', 'notoʻgʻri'), 'C': ('NOT GIVEN', 'NO INFORMATION', 'berilmagan', 'maʼlumot yoʻq')}


def check_tf_expl(where, a, k):
    uz = (a.get('uz', '') or '') + ' ' + (a.get('why', '') or '')
    m = re.search(r'\b(TRUE|FALSE|NOT GIVEN|NO INFORMATION)\b', uz)
    if m:
        said = {'TRUE': 'A', 'FALSE': 'B', 'NOT GIVEN': 'C', 'NO INFORMATION': 'C'}[m.group(1)]
        # the first upper-case verdict in the explanation should be the key
        if said != k and not re.search(r'\b' + {'A': 'TRUE', 'B': 'FALSE', 'C': '(?:NOT GIVEN|NO INFORMATION)'}[k] + r'\b', uz):
            E('expl', where, f'T/F/NG explanation says {m.group(1)}, key is {k} ({TF_WORDS[k][0]}): {uz[:100]}')


def extra_note(where, p, letters, keys):
    note = p.get('extraNote')
    if not note:
        return
    named = set(re.findall(r'(?<![A-Za-z])([A-J])(?=\s*[(\s,]|$)', note.split(':', 1)[-1]))
    named &= set(letters)
    unused = set(letters) - set(keys)
    if named and named != unused:
        E('expl', where, f'extraNote names {"".join(sorted(named))} as unused, but unused letters are {"".join(sorted(unused))}')


def part_keys(where, keys, unique, min_len=3):
    if unique and len(set(keys)) != len(keys):
        E('keys', where, f'matching keys repeat: {"".join(keys)}')
    if len(keys) >= min_len:
        if len(set(keys)) == 1:
            E('pattern', where, f'all answers the same letter: {"".join(keys)}')
        elif ''.join(keys) in 'ABCDEFGHIJ' or ''.join(keys) in 'JIHGFEDCBA':
            E('pattern', where, f'answers in alphabetical order: {"".join(keys)}')


# ------------------------------------------------------------------------------------------
# Listening
def audit_listening(L, units, patt):
    for n, d in sorted(L.items()):
        T = f'L{n}'
        P = {p.get('n'): p for p in d.get('parts', [])}
        A = d.get('ans', {})
        if sorted(P) != [1, 2, 3, 4, 5, 6]:
            E('format', T, f'parts {sorted(P)} (need 1-6)')
            continue
        want = {1: ('reply', 1, 8), 2: ('gap', 9, 14), 3: ('match', 15, 18), 4: ('map', 19, 23), 5: ('mcq', 24, 29), 6: ('gap', 30, 35)}
        for i, (t, a0, a1) in want.items():
            p = P[i]
            if p.get('type') != t or list(p.get('q', [])) != [a0, a1]:
                E('format', T, f'P{i} type {p.get("type")} q {p.get("q")} (need {t} {a0}-{a1})')
            au = (p.get('audio') or '').split('?')[0]
            if not au or not (ROOT / au).is_file():
                E('format', f'{T} P{i}', f'audio file missing: {au or "(none)"}')
            if not p.get('script'):
                E('format', f'{T} P{i}', 'no script')
            elif i > 1 and n > 2 and not all(isinstance(s.get('t'), (int, float)) for s in p['script']):
                W('format', f'{T} P{i}', 'script lines without timings')
        if sorted(int(q) for q in A) != list(range(1, 36)):
            E('format', T, f'answer keys for {len(A)} questions (need Q1-35)')
        uzbad = sum(uz_style(T, x.get('uz', '')) for x in A.values())
        if uzbad:
            W('style', T, f'{uzbad} Uzbek explanations use \' or ’ instead of ʻ in oʻ/gʻ')
        scr = {i: ' '.join(s.get('text', '') for s in P[i].get('script', [])) for i in P}

        # P1 replies
        keys = []
        prompts = []
        for x in P[1].get('qs', []):
            q = x.get('n')
            w = f'{T} Q{q}'
            ol = [o.get('k') for o in x.get('opts', [])]
            if ol != list('ABC'):
                E('format', w, f'options {"".join(map(str, ol))} (need A-C)')
            a = A.get(str(q))
            k = check_answer_record(w, a, set(ol))
            if k:
                keys.append(k)
                check_letter_expl(w, a, k, ol, {o.get('k'): o.get('text', '') for o in x.get('opts', [])})
                prompts.append(a.get('ev', ''))
                ev_check(w, a.get('ev', ''), scr[1])
        if len(P[1].get('qs', [])) != 8:
            E('format', T, f'P1 has {len(P[1].get("qs", []))} questions (need 8)')
        part_keys(T + ' P1', keys, unique=False, min_len=4)
        patt[('L', 'P1')].append((n, ''.join(keys)))
        units.append(('L', n, 'P1', '', ' '.join(prompts)))

        # P2 / P6 gaps
        for i in (2, 6):
            p = P[i]
            lim, num = word_limit(p.get('instr'))
            if i == 2 and (lim, num) != (1, True):
                E('format', f'{T} P2', f'instruction is not ONE WORD AND/OR A NUMBER: {p.get("instr", "")[-70:]}')
            if i == 6 and n > 1 and (lim, num) != (1, False):
                E('format', f'{T} P6', f'instruction is not NO MORE THAN ONE WORD: {p.get("instr", "")[-70:]}')
            got = []
            for ln in p.get('lines', []):
                got += gap_ids(ln.get('t', ''))
            if got != list(range(*{2: (9, 15), 6: (30, 36)}[i])):
                E('format', f'{T} P{i}', f'gaps {got}')
            units.append(('L', n, f'P{i}', p.get('title', ''), scr[i]))
            for q in range(*{2: (9, 15), 6: (30, 36)}[i]):
                w = f'{T} Q{q}'
                a = A.get(str(q))
                k = check_answer_record(w, a)
                if not k:
                    continue
                for j, alt in enumerate(a['a']):
                    nw, nn = gap_word_count(alt, num)
                    if lim and (nw > lim or (num and nn > 0 and nw > 1)):
                        (E if j == 0 else W)('wordlimit', w, f'answer "{alt}" breaks the word limit ({p.get("instr", "")[-45:]})')
                ns = ' ' + norm(scr[i]) + ' '
                if not any(' ' + norm(x) + ' ' in ns for x in a['a'] if norm(x)):
                    E('wordlimit', w, f'gap answer {a["a"][:3]} not heard in the script')
                ev_check(w, a.get('ev', ''), scr[i])

        # P3 speakers
        p = P[3]
        ol = [o.get('k') for o in p.get('opts', [])]
        if ol != list('ABCDEF') or len(p.get('qs', [])) != 4:
            E('format', f'{T} P3', f'options {"".join(map(str, ol))}, speakers {len(p.get("qs", []))} (need A-F, 4)')
        units.append(('L', n, 'P3', ' '.join(o.get('text', '') for o in p.get('opts', [])), scr[3]))
        keys = []
        for q in range(15, 19):
            w = f'{T} Q{q}'
            a = A.get(str(q))
            k = check_answer_record(w, a, set(ol))
            if k:
                keys.append(k)
                check_letter_expl(w, a, k, ol)
                ev_check(w, a.get('ev', ''), scr[3])
        part_keys(f'{T} P3', keys, unique=True, min_len=4)
        patt[('L', 'P3')].append((n, ''.join(keys)))

        # P4 map
        p = P[4]
        if 'map' in p:
            ml = [s.get('k') for s in p['map'].get('s', []) if s.get('k')]
        else:
            ml = list(p.get('keys', []))
        if p.get('keys') and sorted(p['keys']) != sorted(ml):
            E('format', f'{T} P4', f'keys list {p["keys"]} differs from map letters {ml}')
        nums = {'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5, 'SIX': 6}
        m = re.search(r'\b(ONE|TWO|THREE|FOUR|FIVE|SIX)\s+EXTRA', p.get('instr', '').upper())
        if not m or nums[m.group(1)] != len(ml) - 5:
            E('format', f'{T} P4', f'instruction extra count does not match {len(ml)} letters: {p.get("instr", "")[-70:]}')
        if not 8 <= len(ml) <= 10:
            E('format', f'{T} P4', f'{len(ml)} map letters (need 8-10)')
        if len(p.get('qs', [])) != 5:
            E('format', f'{T} P4', f'{len(p.get("qs", []))} labels (need 5)')
        units.append(('L', n, 'P4', p.get('title', ''), scr[4]))
        keys = []
        for q in range(19, 24):
            w = f'{T} Q{q}'
            a = A.get(str(q))
            k = check_answer_record(w, a, set(ml))
            if k:
                keys.append(k)
                check_letter_expl(w, a, k, ml)
                ev_check(w, a.get('ev', ''), scr[4])
        part_keys(f'{T} P4', keys, unique=True, min_len=5)
        patt[('L', 'P4')].append((n, ''.join(keys)))
        # map maps: answers should follow recording order (ev positions ascending)
        pos = [norm(scr[4]).find(norm((ev_segments(A.get(str(q), {}).get('ev', '')) or [''])[0])) for q in range(19, 24)]
        if all(x >= 0 for x in pos) and pos != sorted(pos):
            W('format', f'{T} P4', 'evidence of Q19-23 not in recording order')

        # P5 extracts
        p = P[5]
        gs = p.get('groups', [])
        if len(gs) != 3 or [len(g.get('qs', [])) for g in gs] != [2, 2, 2]:
            E('format', f'{T} P5', f'{len(gs)} extracts, questions {[len(g.get("qs", [])) for g in gs]} (need 3 x 2)')
        keys = []
        for g in gs:
            units.append(('L', n, 'P5', g.get('ctx', ''), g.get('ctx', '') + ' ' + ' '.join(x.get('text', '') for x in g.get('qs', []))))
            for x in g.get('qs', []):
                q = x.get('n')
                w = f'{T} Q{q}'
                ol = [o.get('k') for o in x.get('opts', [])]
                if ol != list('ABC'):
                    E('format', w, f'options {"".join(map(str, ol))} (need A-C)')
                a = A.get(str(q))
                k = check_answer_record(w, a, set(ol))
                if k:
                    keys.append(k)
                    check_letter_expl(w, a, k, ol, {o.get('k'): o.get('text', '') for o in x.get('opts', [])})
                    ev_check(w, a.get('ev', ''), scr[5])
        part_keys(f'{T} P5', keys, unique=False, min_len=6)
        patt[('L', 'P5')].append((n, ''.join(keys)))
        units.append(('L', n, 'P5s', '', scr[5]))


# ------------------------------------------------------------------------------------------
# Writing
def wc(s):
    return len(re.findall(r"[A-Za-z0-9’']+", s or ''))


def audit_writing(Wt, units):
    if sorted(Wt) != list(range(1, len(Wt) + 1)):
        E('format', 'W', f'test ids not 1..{len(Wt)}')
    for n, t in sorted(Wt.items()):
        T = f'W{n}'
        for f in ('title', 'intro', 'msg', 't11', 't12', 't2', 'q', 't2type', 'words', 'm', 'ideas', 'uz'):
            if not t.get(f):
                E('format', T, f'field "{f}" missing/empty')
        m = t.get('m') or {}
        for f, lo, hi in (('t11', 35, 90), ('t12', 100, 200), ('t2', 150, 290)):
            if not m.get(f):
                E('format', T, f'model answer m.{f} missing')
            elif not lo <= wc(m[f]) <= hi:
                W('format', T, f'model answer m.{f} has {wc(m[f])} words (expected {lo}-{hi})')
        if t.get('q') and t.get('t2') and norm(t['q']) not in norm(t['t2']):
            W('format', T, 'Part 2 question "q" is not inside the t2 task text')
        body = ' '.join((t.get('msg') or {}).get('body', []))
        units.append(('W', n, 'T1', t.get('title', ''), t.get('intro', '') + ' ' + body))
        units.append(('W', n, 'P2', t.get('q', ''), t.get('q', '')))
        if uz_style(T, json.dumps(t.get('uz', ''), ensure_ascii=False) + json.dumps(t.get('ideas', ''), ensure_ascii=False)):
            W('style', T, 'Uzbek text uses \' or ’ instead of ʻ in oʻ/gʻ')


# ------------------------------------------------------------------------------------------
# Speaking
GENERIC_Q = re.compile(r'^(what do you see in (these|the) (pictures|photos)|what can you see in (these|the) (pictures|photos)|'
                       r'compare (these|the) (pictures|photos))', re.I)


def load_articles(units):
    """Articles are not tests, but a test must not reuse an article's topic (topic registry rule)."""
    n = 0
    for lvl in ('b1', 'b2', 'c1'):
        f = ROOT / 'articles' / f'{lvl}.json'
        if not f.is_file():  # the open files are removed after the keys are live: titles only
            f = ROOT / 'articles' / f'{lvl}_pub.json'
        if not f.is_file():
            continue
        for a in _load_json(f).get('a', []):
            n += 1
            units.append(('A', a.get('id', '?'), '', a.get('t', ''), a.get('t', '') + ' ' + ' '.join(a.get('p', []))))
    return n


def audit_speaking(S, units):
    if sorted(S) != list(range(1, N_TESTS + 1)):
        E('format', 'S', f'mocks {len(S)} (need m1-m{N_TESTS})')
    for n, m in sorted(S.items()):
        T = f'S{n}'
        p11, p12, p2, p3 = m.get('p11') or [], m.get('p12') or {}, m.get('p2') or {}, m.get('p3') or {}
        if len(p11) != 3:
            E('format', T, f'Part 1.1 has {len(p11)} questions (need 3)')
        if len(p12.get('qs', [])) != 3:
            E('format', T, f'Part 1.2 has {len(p12.get("qs", []))} questions (need 3)')
        if len(p2.get('qs', [])) != 3:
            E('format', T, f'Part 2 has {len(p2.get("qs", []))} questions (need 3)')
        if not p3.get('topic') or len(p3.get('for', [])) != 3 or len(p3.get('against', [])) != 3:
            E('format', T, 'Part 3 needs a topic with 3 FOR and 3 AGAINST points')
        files = [p12.get('img1'), p12.get('img2'), p2.get('img')] + list((m.get('audio') or {}).values())
        for f in files:
            if not f or not (ROOT / f.split('?')[0]).is_file():
                E('format', T, f'file missing: {f}')
        for k in ('q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'p2'):
            if k not in (m.get('audio') or {}):
                E('format', T, f'audio {k} missing')
        units.append(('S', n, 'P1.1', '', ' '.join(p11)))
        units.append(('S', n, 'P1.2', '', ' '.join(p12.get('qs', [])[1:])))
        units.append(('S', n, 'P2', (p2.get('qs') or [''])[0], ' '.join(p2.get('qs', []))))
        units.append(('S', n, 'P3', p3.get('topic', ''), p3.get('topic', '') + ' ' + ' '.join(p3.get('for', []) + p3.get('against', []))))


# ------------------------------------------------------------------------------------------
# questions for duplicate check
def collect_questions(R, L, Wt, S):
    Q = []  # (where, test-id, text)
    for n, d in R.items():
        for p in d['parts']:
            for g in p.get('groups', []):
                for x in g.get('qs', []):
                    Q.append((f'R{n} Q{x["n"]}', f'R{n}', x.get('text', '')))
            if p.get('type') == 'match':
                for x in p.get('qs', []):
                    Q.append((f'R{n} Q{x["n"]}', f'R{n}', x.get('text', '')))
    for n, d in L.items():
        for x in d['parts'][0].get('qs', []):
            Q.append((f'L{n} Q{x["n"]}', f'L{n}', d['ans'].get(str(x['n']), {}).get('ev', '')))
        for g in d['parts'][4].get('groups', []):
            for x in g.get('qs', []):
                Q.append((f'L{n} Q{x["n"]}', f'L{n}', x.get('text', '')))
        for o in d['parts'][2].get('opts', []):
            Q.append((f'L{n} P3{o["k"]}', f'L{n}', o.get('text', '')))
        for i in (1, 5):
            for ln in d['parts'][i].get('lines', []):
                if ln.get('t'):
                    Q.append((f'L{n} P{i + 1} note', f'L{n}', ln['t']))
    for n, t in Wt.items():
        Q.append((f'W{n} Part2', f'W{n}', t.get('q', '')))
        Q.append((f'W{n} T1.1', f'W{n}', t.get('t11', '')))
        Q.append((f'W{n} T1.2', f'W{n}', t.get('t12', '')))
    for n, m in S.items():
        for i, q in enumerate(m.get('p11', [])):
            Q.append((f'S{n} 1.1-Q{i + 1}', f'S{n}', q))
        for i, q in enumerate(m.get('p12', {}).get('qs', [])):
            Q.append((f'S{n} 1.2-Q{i + 1}', f'S{n}', q))
        for i, q in enumerate(m.get('p2', {}).get('qs', [])):
            Q.append((f'S{n} 2-Q{i + 1}', f'S{n}', q))
        Q.append((f'S{n} 3-topic', f'S{n}', m.get('p3', {}).get('topic', '')))
    return Q


GENERIC_STEM = re.compile(r'^(what is the (writer|author|speaker)s? main (purpose|point|aim)|what is the main (purpose|idea|aim)|'
                          r'what is the (writer|author)s (main )?(purpose|attitude|opinion)|which (title|heading) best|'
                          r'what does the (writer|author) (mean|suggest|imply)|speaker [1-4]|what is the purpose of (the|this) (text|article)|'
                          r'what do you see in|what can you see in|describe a time when)', re.I)


GENERIC_W = set('''writer writers author authors paragraph paragraphs first second third fourth fifth sixth seventh last final main
point points conclusion conclude suggest suggests suggested say says mean means meant imply implies text article passage purpose
woman womans man mans speaker speakers decide decided decides concern concerned think thinks thought feel feels felt opinion
attitude agree agreed study studies research show shows showed according describe describes describing describe mainly
example examples problem problems why purpose reason reasons idea ideas view views plan plans planning want wants wanted
friend friends friends boy girl both they them their tell told talk talking discuss discussing'''.split())


def is_generic(text):
    """exam stems that every test may use ("What does the woman recommend?", "What did you learn from it?")"""
    k = norm(text)
    return bool(GENERIC_STEM.match(k)) or len([w for w in content(k) if w not in GENERIC_W and not w.isdigit()]) < 2


def audit_duplicates(units, Q):
    # ---- titles
    seen = collections.defaultdict(list)
    for sec, n, part, title, _ in units:
        if sec == 'L' and part in ('P3', 'P5') or not norm(title):
            continue
        seen[norm(title)].append(f'{sec}{n} {part}')
    for t, where in seen.items():
        tests = {w.split()[0] for w in where}
        if len(tests) > 1 and len(t) > 3 and len({w for w in tests if not w.startswith('A')}) >= 1 and not all(w.startswith('A') for w in tests):
            (W if any(w.startswith('A') for w in tests) else E)('dup-title', ' = '.join(where), f'same title "{t}"')
    titled = [(f'{s}{n} {p}', f'{s}{n}', set(content(t)), t) for s, n, p, t, _ in units if len(content(t)) >= 2 and not (s == 'L' and p in ('P3', 'P5'))]
    for i in range(len(titled)):
        for j in range(i + 1, len(titled)):
            a, b = titled[i], titled[j]
            if a[1] == b[1] or norm(a[3]) == norm(b[3]) or (a[1][0] == 'A' and b[1][0] == 'A'):
                continue
            jj = jacc(a[2], b[2])
            if jj >= 0.6 and len(a[2] & b[2]) >= 2:
                W('dup-title', f'{a[0]} ~ {b[0]}', f'near-same titles "{a[3][:50]}" / "{b[3][:50]}" ({jj:.2f})')

    # ---- passages: 6-gram Jaccard and shared long sentences
    long = [(f'{s}{n} {p}', f'{s}{n}', shingles(x), x) for s, n, p, _, x in units if len(words(x)) >= 60]
    sdf = collections.defaultdict(set)  # 6-gram -> tests; a 6-gram in 3+ tests is a set phrase ("at the far end of the")
    for _, tid, sh, _ in long:
        for g in sh:
            sdf[g].add(tid)
    long = [(a, t, {g for g in sh if len(sdf[g]) < 3}, x) for a, t, sh, x in long]
    for i in range(len(long)):
        for j in range(i + 1, len(long)):
            a, b = long[i], long[j]
            if a[1] == b[1] or (a[1][0] == 'A' and b[1][0] == 'A'):
                continue
            inter = len(a[2] & b[2])
            if inter < 4:
                continue
            jj = inter / max(1, min(len(a[2]), len(b[2])))
            if jj >= 0.25:
                (W if 'A' in (a[1][0], b[1][0]) else E)('dup-passage', f'{a[0]} = {b[0]}', f'{jj:.0%} of the shorter text repeats (6-word sequences), e.g. "{sorted(a[2] & b[2])[0]}"')
            elif jj >= 0.08:
                W('dup-passage', f'{a[0]} ~ {b[0]}', f'{jj:.0%} shared 6-word sequences, e.g. "{sorted(a[2] & b[2])[0]}"')
    sent_seen = collections.defaultdict(set)
    for s, n, p, _, x in units:
        for snt in sentences(x):
            if len(words(snt)) >= 9:
                sent_seen[norm(snt)].add(f'{s}{n} {p}')
    for snt, where in sent_seen.items():
        if len({w.split()[0] for w in where}) > 1 and not all(w.startswith('A') for w in where):
            W('dup-passage', ' = '.join(sorted(where)), f'same sentence: "{snt[:90]}"')

    # ---- questions / prompts
    qmap = collections.defaultdict(list)
    for where, tid, text in Q:
        k = norm(text)
        if k and not is_generic(k) and len(k.split()) >= 3:
            qmap[k].append((where, tid))
    for k, lst in qmap.items():
        tests = {t for _, t in lst}
        if len(tests) > 1:
            E('dup-question', ' = '.join(w for w, _ in lst), f'same question/prompt: "{k[:90]}"')
    qs = [(w, t, set(content(x)), x) for w, t, x in Q if len(content(x)) >= 4 and not is_generic(x) and ' T1.' not in w]
    byword = collections.defaultdict(set)
    for i, x in enumerate(qs):
        for wd in x[2]:
            byword[wd].add(i)
    done = set()
    for i, x in enumerate(qs):
        cand = collections.Counter()
        for wd in x[2]:
            if len(byword[wd]) < 60:
                for j in byword[wd]:
                    if j > i:
                        cand[j] += 1
        for j, c in cand.items():
            y = qs[j]
            if c < 3 or x[1] == y[1] or norm(x[3]) == norm(y[3]):
                continue
            jj = jacc(x[2], y[2])
            if jj >= 0.7 and (i, j) not in done:
                done.add((i, j))
                sec = x[0][0] + y[0][0]
                W('dup-question', f'{x[0]} ~ {y[0]}', f'near-same: "{x[3][:60]}" / "{y[3][:60]}" ({jj:.2f})')


TOPIC_STOP = set('''discuss discussion opinion views view agree disagree examples example response extent both give essay write
words reasons reason advantages disadvantages outweigh people think believe some others nowadays colleagues colleague friends
friend neighbours neighbour flatmates flatmate students student woman man hear talking conversation interviewed interviewing
interview decide decided offer suggest'''.split())


def audit_topics(units, top):
    docs = [(f'{s}{n} {p}', f'{s}{n}', [w for w in content(t + ' ' + t + ' ' + x) if w not in TOPIC_STOP])
            for s, n, p, t, x in units if len(content(x)) >= 8 and not (s == 'L' and p in ('P5', 'P1')) and not (s == 'S' and p == 'P1.1')]
    df = collections.Counter()
    for _, _, ws in docs:
        df.update(set(ws))
    N = len(docs)
    vecs = []
    for name, tid, ws in docs:
        tf = collections.Counter(ws)
        v = {w: (1 + math.log(c)) * math.log(N / df[w]) for w, c in tf.items() if df[w] <= N * 0.05 and df[w] >= 2}
        norm_ = math.sqrt(sum(x * x for x in v.values())) or 1
        vecs.append((name, tid, {w: x / norm_ for w, x in v.items()}))
    inv = collections.defaultdict(list)
    for i, (_, _, v) in enumerate(vecs):
        for w in v:
            inv[w].append(i)
    pairs = []
    for i, (a, ta, va) in enumerate(vecs):
        acc = collections.Counter()
        for w, x in va.items():
            for j in inv[w]:
                if j > i:
                    acc[j] += x * vecs[j][2][w]
        for j, s in acc.items():
            if s >= 0.30 and vecs[j][1] != ta and not (ta[0] == 'A' and vecs[j][1][0] == 'A') and len(set(va) & set(vecs[j][2])) >= 3:
                shared = sorted(set(va) & set(vecs[j][2]), key=lambda w: -(va[w] * vecs[j][2][w]))[:5]
                pairs.append((s, a, vecs[j][0], shared))
    pairs.sort(reverse=True)
    for s, a, b, shared in pairs[:top]:
        W('topic', f'{a} ~ {b}', f'topic overlap {s:.2f}: {", ".join(shared)}')
    return len(pairs)


def compress(ns, sec):
    out, i = [], 0
    while i < len(ns):
        j = i
        while j + 1 < len(ns) and ns[j + 1] == ns[j] + 1:
            j += 1
        out.append(f'{sec}{ns[i]}' + (f'-{ns[j]}' if j > i else ''))
        i = j + 1
    return ', '.join(out)


def audit_patterns(patt):
    for (sec, part), lst in patt.items():
        by = collections.defaultdict(list)
        for n, p in lst:
            by[p].append(n)
        for p, ns in by.items():
            if len(ns) > 1:
                long_ = len(p) >= 6 or (sec, part) in (('L', 'P4'),)
                (E if long_ else W)('pattern', f'{sec} {part}: ' + ', '.join(f'{sec}{x}' for x in ns), f'same answer order {p} in {len(ns)} tests')
        cnt = collections.Counter(''.join(p for _, p in lst))
        tot = sum(cnt.values())
        if tot >= 60 and part in ('P1', 'P5', 'P4mcq', 'P5mcq', 'P4tf'):
            k = len(cnt)
            for L, c in sorted(cnt.items()):
                share = c / tot
                if share > 1.5 / k or share < 0.5 / k:
                    W('pattern', f'{sec} {part}', f'letter {L} is the key in {share:.0%} of questions ({dict(sorted(cnt.items()))})')


# ------------------------------------------------------------------------------------------
UZ_NAMES = {'format': 'format (qism/savol soni, fayllar)', 'fields': 'majburiy maydonlar', 'keys': 'kalitlar',
            'expl': 'izoh ↔ kalit mosligi', 'wordlimit': 'soʻz limiti / javob matnda', 'evidence': 'dalil (ev) matnda',
            'rp1': 'Reading 1-qism qoidasi', 'pattern': 'javob tartibi', 'dup-title': 'takror sarlavha',
            'dup-passage': 'takror matn', 'dup-question': 'takror savol', 'topic': 'mavzu oʻxshashligi', 'style': 'oʻzbekcha ʻ belgisi'}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--rkeys', default=DEF_RKEYS)
    ap.add_argument('--lkeys', default=DEF_LKEYS)
    ap.add_argument('--secure', default=DEF_SECURE)
    ap.add_argument('--out', help='write a Markdown report here')
    ap.add_argument('--json', help='write all issues as JSON here')
    ap.add_argument('--show', type=int, default=25, help='issues printed per check')
    ap.add_argument('--topics', type=int, default=40, help='topic-overlap warnings kept (top N)')
    ap.add_argument('--sections', default='RLWSA', help='R L W S, A = articles (topic/duplicate checks only)')
    args = ap.parse_args()

    R, rs = load_numbered('reading', args.rkeys) if 'R' in args.sections else ({}, [])
    L, ls = load_numbered('listening', args.lkeys) if 'L' in args.sections else ({}, [])
    Wt, ws = load_writing(args.secure) if 'W' in args.sections else ({}, [])
    S = load_speaking() if 'S' in args.sections else {}
    units, patt = [], collections.defaultdict(list)
    audit_reading(R, units, patt)
    audit_listening(L, units, patt)
    audit_writing(Wt, units)
    audit_speaking(S, units)
    n_art = load_articles(units) if 'A' in args.sections else 0
    audit_patterns(patt)
    agg = collections.defaultdict(list)
    for (t, f), c in EMPTY_F.items():
        agg[(t[0], f)].append((int(t[1:]), c))
    for (sec, f), lst in sorted(agg.items()):
        lst.sort()
        W('fields', f'{sec} ({len(lst)} tests)', f'"{f}" empty in {sum(c for _, c in lst)} questions'
          + (' (distractors explained only in "uz")' if f == 'why' else '') + ': ' + compress([n for n, _ in lst], sec))
    for t, c in sorted(SUMMARY_EV.items(), key=lambda x: (x[0][0], int(re.sub(r'\D', '', x[0]) or 0))):
        W('evidence', t, f'{c} Reading answers have a summary "ev" without an exact quote (no highlight in the text)')
    audit_duplicates(units, collect_questions(R, L, Wt, S))
    n_topic = audit_topics(units, args.topics)

    cnt = collections.Counter((i['check'], i['sev']) for i in ISSUES)
    checks = list(UZ_NAMES)
    ne = sum(1 for i in ISSUES if i['sev'] == 'ERROR')
    nw = len(ISSUES) - ne
    head = [f'Audited: Reading {len(R)}, Listening {len(L)}, Writing {len(Wt)}, Speaking {len(S)} tests (+{n_art} articles for topic overlap)'
            + (f' (no key: R{rs} L{ls} W{ws})' if rs or ls or ws else ''),
            f'Tekshirildi: Reading {len(R)}, Listening {len(L)}, Writing {len(Wt)}, Speaking {len(S)} ta test.',
            f'RESULT / NATIJA: {ne} ERROR (xato), {nw} WARN (ogohlantirish); topic pairs >=0.30: {n_topic} (top {args.topics} listed)']
    table = ['| check | tekshiruv | ERROR | WARN |', '|---|---|---:|---:|']
    for c in checks:
        table.append(f'| {c} | {UZ_NAMES[c]} | {cnt[(c, "ERROR")]} | {cnt[(c, "WARN")]} |')
    print('\n'.join(head))
    for c in checks:
        e, w = cnt[(c, 'ERROR')], cnt[(c, 'WARN')]
        if e or w:
            print(f'  {c:13s} ERROR {e:4d}  WARN {w:4d}')
    for sev in ('ERROR', 'WARN'):
        for c in checks:
            lst = [i for i in ISSUES if i['sev'] == sev and i['check'] == c]
            if not lst:
                continue
            print(f'\n== {sev} {c} ({len(lst)})')
            for i in lst[:args.show]:
                print(f'  {i["where"]}: {i["msg"]}')
            if len(lst) > args.show:
                print(f'  ... +{len(lst) - args.show} more')
    if args.out:
        md = ['# CEFRprep test audit', '', *[f'- {h}' for h in head], '', '`python3 tools/test_audit.py --out <this file>`', '',
              *table, '']
        for sev in ('ERROR', 'WARN'):
            for c in checks:
                lst = [i for i in ISSUES if i['sev'] == sev and i['check'] == c]
                if lst:
                    md += [f'## {sev}: {c} ({len(lst)})', ''] + [f'- **{i["where"]}**: {i["msg"]}' for i in lst] + ['']
        pathlib.Path(args.out).write_text('\n'.join(md), encoding='utf-8')
    if args.json:
        pathlib.Path(args.json).write_text(json.dumps(ISSUES, ensure_ascii=False, indent=1), encoding='utf-8')
    return 1 if ne else 0


if __name__ == '__main__':
    sys.exit(main())
