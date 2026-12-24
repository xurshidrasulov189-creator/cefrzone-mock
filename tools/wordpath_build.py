#!/usr/bin/env python3
"""Build words/path.json for "Soʻz yoʻli" (brand/wordpath.js).
LEVEL (B1/B2/C1) -> TOPICS (10 themes) -> real sources:
  bank  : Speaking bank topic ids (bank/bank_pub.json; words loaded at runtime, locked topics come from bank.enc)
  art   : article ids at that level (articles/<lvl>.json), matched by the article's 'tp' tag (+ a few title overrides)
  hw    : homework vocabulary units (hw/vocab.json, Pre-Intermediate course -> B1 only)
Word lists are copied for articles and hw units (short Uzbek meaning = text before ';'),
and for the free bank topics; nothing is invented.  Run from the repo root:
  python3 tools/wordpath_build.py
Levels: every Speaking-bank item has a level (BANK_LV, by index, so no locked word is named here; the
readable list lives in cefrprep-secure/bank_levels.json). Each level gets its own source key
'b:<topic>~<LV>' with only that level's items: 'w' = words (free topics), 'ix' = indices into the
topic's vocab+colloc list (brand/wordpath.js filters the decrypted Premium topic with them).
A2 items are left out of every path; A2 items of the hw units are dropped from B1 (HW_A2).
"""
import json, os, re, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
J = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))

THEMES = [  # id, icon (brand/icons.js), en, uz, bank topic ids, B1 hw units
  ('education', 'graduation-cap', 'Education', 'Taʼlim', ['education', 'languages', 'books'], ['9', '6']),
  ('technology', 'laptop', 'Technology', 'Texnologiya', ['technology'], ['11']),
  ('environment', 'trees', 'Environment and nature', 'Atrof-muhit va tabiat', ['environment', 'animals', 'weather'], ['12']),
  ('health', 'heart', 'Health, sport and food', 'Sogʻliq, sport va ovqat', ['health', 'sport', 'food'], ['7']),
  ('work', 'briefcase', 'Work and money', 'Ish va pul', ['work', 'money', 'success', 'shopping'], ['5', '3', '10']),
  ('travel', 'plane', 'Travel and cities', 'Sayohat va shahar', ['travel', 'transport', 'city'], ['2']),
  ('media', 'newspaper', 'Media', 'Media', ['media', 'films', 'celebrities'], []),
  ('society', 'users', 'People and society', 'Odamlar va jamiyat', ['family', 'friends', 'home', 'crime'], ['1']),
  ('science', 'microscope', 'Science and space', 'Fan va koinot', ['science'], ['11']),
  ('culture', 'palette', 'Culture and history', 'Madaniyat va tarix', ['traditions', 'music', 'fashion', 'hobbies', 'childhood'], ['4', '8']),
]
TP = {  # article 'tp' tag -> theme
  'Learning & languages': 'education', 'Language': 'education',
  'Technology & society': 'technology', 'Technology': 'technology', 'Science & tech': 'technology',
  'Environment': 'environment', 'Animals & nature': 'environment', 'Nature': 'environment', 'Animals': 'environment', 'Energy': 'environment',
  'Sport & health': 'health', 'Body & mind': 'health', 'Health': 'health', 'Food & cooking': 'health', 'Psychology': 'health', 'Biology': 'health',
  'Work & money': 'work', 'Economy': 'work', 'Consumers': 'work',
  'Travel & adventure': 'travel', 'Travel': 'travel', 'Cities': 'travel',
  'Media': 'media',
  'People & society': 'society', 'Society': 'society', 'Politics': 'society', 'Ethics': 'society', 'Philosophy': 'society', 'Lifestyle': 'society',
  'Science & space': 'science', 'Space': 'science', 'Science & society': 'science', 'History of science': 'science',
  'History & culture': 'culture', 'Arts & music': 'culture', 'Culture': 'culture', 'History & society': 'culture',
}
OVR = {  # by title: articles whose tag hides the theme
  'b1-18': 'media', 'b2-15': 'media', 'b2-25': 'media', 'b2-32': 'media', 'c1-01': 'media', 'c1-35': 'media',
  'b1-06': 'culture', 'b1-25': 'health', 'b1-34': 'work', 'b2-30': 'education',
}

BANK_LV = {  # level of each bank item in vocab+colloc order: 0 = A2 (left out), 1 = B1, 2 = B2, 3 = C1
  'family': '3212213311223123213213222113',
  'technology': '1112312232222013332112311303',
  'environment': '1121222332221333223311111312',
  'education': '1232112330131322311212012132',
  'work': '1111123223121232322132231321',
  'health': '2123113212123222311321130210',
  'travel': '1121233113231112212303322312',
  'media': '1122312212111333231222231312',
  'city': '1122212211231322220113133132',
  'food': '2111133033121312221331122222',
  'sport': '1313312123321111122200221222',
  'hobbies': '3311333223331222111112021012',
  'friends': '3121222312231120313201133112',
  'shopping': '1231133223131121222101212320',
  'money': '1131122133321112213300122323',
  'books': '2131133123231112112223102222',
  'music': '2231212331321001110100103112',
  'films': '2213233113230011121100231112',
  'home': '1231231123220310302111111022',
  'weather': '2212132113120012122213301102',
  'transport': '1122322322131111211100012203',
  'traditions': '1132332122330110221321111132',
  'languages': '1121323231331012211301012131',
  'fashion': '1111211313212121021023302022',
  'animals': '2122132133112110120210121233',
  'childhood': '1133233221230011212110022221',
  'science': '3211310211231121231032222311',
  'crime': '2111112333331210222111021202',
  'success': '2121323321331211113310132120',
  'celebrities': '1113302332220001112111212122',
}

HW_A2 = {  # A1-A2 items (Cambridge A2 Key level) dropped from the B1 path: the textbook is Pre-Intermediate
  '1': ['Strange', 'Education', 'Delicious', 'Match (n)', 'Cancel', 'Through', 'Quick', 'Shy', 'Prefer', 'Instead of', 'Nice to meet you', 'By the way', 'Decide', 'Introduce', "I've got a laptop like yours", 'Perfect', 'Horrible', 'All right'],
  '2': ['Push', 'Pull', 'Passengers', 'Magazine', 'Adult', 'Fresh food', 'Go straight', 'Storm', 'Suitcase', 'Turn off', 'Get off (a bus)', 'Miss (the bus)', 'Get out (of a car)', 'Sign', 'Talk loudly'],
  '3': ['Borrow money', 'Lend money', 'Present', 'Cash', 'Several', 'Scientist'],
  '4': ['Sweatshirt', 'Envelope', 'Day off', 'Modern', 'Noisy', 'Wide', 'Low', 'Present', 'Look around'],
  '5': ['Scary', 'Several', 'Lawyer', 'Scientist', 'Explain', 'To cancel', 'Part-time job', 'Summer camp'],
  '6': ['Get lost', 'Foreign language', 'To describe', 'To explain'],
  '7': ['Get better', 'Carefully'],
  '8': ['Band', 'Several', 'By the way'],
  '9': ['Bakery', 'Spicy food', 'Elementary school', 'Put on'],
  '10': ['Wallet', 'Look after', 'Return', 'Bottom'],
  '11': ['Robot', 'Battery', 'Password', 'Washing machine', 'Microwave', 'Headphones', 'Useful', 'Lift', 'Stairs', 'Ground floor', 'Turn left', 'Opposite', 'Next to', 'Luckily', 'Unfortunately', 'Reception'],
  '12': ['Zoo', 'Pet', 'Wild animal', 'Snake', 'Suddenly', 'Look like'],
}

def short(uz):
    s = re.split(r';', str(uz or ''))[0].strip()
    return s[:80]

def hw_word(w):
    w = str(w).strip()
    if len(w) > 1 and w[0].isupper() and not w[1].isupper() and not w.startswith("I ") and not w.startswith("I'"):
        w = w[0].lower() + w[1:]
    return w

bank = J('bank/bank_pub.json'); hw = J('hw/vocab.json')
bidx = {t['id']: i for i, t in enumerate(bank['topics'])}
src = {}
LVC = {'B1': '1', 'B2': '2', 'C1': '3'}
for t in bank['topics']:
    L = [[x['w'], x.get('uz', ''), x.get('ex', '')] for x in (t.get('vocab') or []) + (t.get('colloc') or []) if x.get('w')]
    code = BANK_LV.get(t['id']); assert code, 'no BANK_LV for ' + t['id']
    assert not L or len(L) == len(code), 'BANK_LV length differs for %s: %d words, %d codes' % (t['id'], len(L), len(code))
    for lv, ch in LVC.items():
        ix = [j for j, c in enumerate(code) if c == ch]
        src['b:%s~%s' % (t['id'], lv)] = {'k': 'bank', 'id': t['id'], 'lv': lv, 'en': t['en'], 'uz': t['uz'], 'i': bidx[t['id']], 'n': len(ix), 'ix': ix, 'w': [L[j] for j in ix] if L else []}
for u, L in hw.items():
    drop = {x.lower() for x in HW_A2.get(u, [])}
    miss = drop - {w.strip().lower() for w, _ in L}; assert not miss, 'HW_A2 unit %s: not in unit %s' % (u, miss)
    K = [[hw_word(w), uz] for w, uz in L if w.strip().lower() not in drop]
    src['h:' + u] = {'k': 'hw', 'id': u, 'n': len(K), 'w': K}
levels = {}
def articles(lv):
    # full texts: the open file while it exists, then articles_full.json of the secure folder:  CEFR_SECURE=<dir> python3 tools/wordpath_build.py
    if os.path.isfile(os.path.join(ROOT, 'articles/%s.json' % lv)): return J('articles/%s.json' % lv)['a']
    return json.load(open(os.path.join(os.environ['CEFR_SECURE'], 'articles_full.json'), encoding='utf-8'))[lv]
for lv in ('b1', 'b2', 'c1'):
    A = articles(lv); th = {t[0]: [] for t in THEMES}
    for a in A:
        k = OVR.get(a['id']) or TP.get(a['tp'])
        if not k: sys.exit('unmapped article %s %s' % (a['id'], a['tp']))
        th[k].append(a['id'])
        src['a:' + a['id']] = {'k': 'art', 'id': a['id'], 't': a['t'], 'n': len(a['w']), 'w': [[w[0], short(w[2] if len(w) > 2 else '')] for w in a['w']]}
    tops = []
    for tid, ic, en, uz, bk, hu in THEMES:
        for b in bk: assert b in bidx, b
        for h in hu: assert h in hw, h
        tops.append({'id': tid, 'ic': ic, 'en': en, 'uz': uz, 'bank': ['%s~%s' % (b, lv.upper()) for b in bk], 'art': th[tid], 'hw': hu if lv == 'b1' else []})
    levels[lv.upper()] = tops
out = {'v': 2, '_how': 'Generated by tools/wordpath_build.py from bank/bank_pub.json, articles/*.json, hw/vocab.json. Do not edit by hand.',
       'levels': levels, 'src': src}
p = os.path.join(ROOT, 'words/path.json')
json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for lv, T in levels.items():
    print(lv, ' '.join('%s:%d/%d/%d' % (t['id'], len(t['bank']), len(t['art']), len(t['hw'])) for t in T))
print('bytes', os.path.getsize(p))
