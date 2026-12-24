#!/usr/bin/env python3
"""CEFRprep pull-request check (stdlib only). Run from the repo root:
    BASE=main python3 tools/ci_check.py
Checks: node --check on section/brand JS, JSON parses, ?v= bumps in index.html for changed
JS/CSS, no added alert/confirm/prompt calls, secret patterns in added lines, .claude/check_team.py.
Exit code 1 on any failure."""
import json, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)
BASE = os.environ.get('BASE') or 'main'
BASE_REF = BASE if BASE.startswith('origin/') else f'origin/{BASE}'
JS_DIRS = ['brand', 'reading', 'listening', 'writing', 'premium', 'hub', 'hw',
           'articles', 'grammar', 'words']
SELF = 'tools/ci_check.py'

results = []  # (name, ok, details)


def git(*args, check=True):
    r = subprocess.run(['git', *args], capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f'git {" ".join(args)} failed: {r.stderr.strip()}')
    return r.stdout


def record(name, problems):
    results.append((name, not problems, problems))


# ---- diff against the base branch -------------------------------------------------------
try:
    git('rev-parse', '--verify', BASE_REF)
    changed = [f for f in git('diff', '--name-only', '--diff-filter=ACMR', f'{BASE_REF}...HEAD').split('\n') if f]
    diff_text = git('diff', '-U0', f'{BASE_REF}...HEAD')
    base_index = git('show', f'{BASE_REF}:index.html', check=False)
    diff_ok = True
except RuntimeError as e:
    record('git diff vs ' + BASE_REF, [str(e)])
    changed, diff_text, base_index, diff_ok = [], '', '', False


def added_lines():
    """Yield (file, line) for every added line in the diff."""
    cur = None
    for ln in diff_text.split('\n'):
        if ln.startswith('+++ '):
            cur = ln[6:] if ln.startswith('+++ b/') else None
        elif ln.startswith('+') and not ln.startswith('+++') and cur:
            yield cur, ln[1:]


# ---- 1. node --check --------------------------------------------------------------------
probs = []
n_js = 0
for d in JS_DIRS:
    for p in sorted(pathlib.Path(d).rglob('*.js')) if pathlib.Path(d).is_dir() else []:
        if p.name.endswith('.min.js'):
            continue
        n_js += 1
        r = subprocess.run(['node', '--check', str(p)], capture_output=True, text=True)
        if r.returncode != 0:
            err = [l for l in r.stderr.splitlines() if 'Error' in l] or ['syntax error']
            loc = next((l for l in r.stderr.splitlines() if l.startswith(str(p) + ':') or ':' in l and str(p) in l), '')
            probs.append(f'{p}: {err[0].strip()} {loc.strip()}'.strip())
record(f'node --check ({n_js} files)', probs)

# ---- 2. JSON parses ---------------------------------------------------------------------
probs = []
jfiles = ['news/news.json', 'brand/site.webmanifest'] + [f for f in changed if f.endswith('.json')]
for f in dict.fromkeys(jfiles):
    if not pathlib.Path(f).is_file():
        if f in ('news/news.json', 'brand/site.webmanifest'):
            probs.append(f'{f}: missing')
        continue
    try:
        json.loads(pathlib.Path(f).read_text(encoding='utf-8'))
    except Exception as e:
        probs.append(f'{f}: {e}')
record(f'JSON parse ({len(set(jfiles))} files)', probs)

# ---- 3. ?v= bumps -----------------------------------------------------------------------
VREF = re.compile(r'(?:\./|/)?([A-Za-z0-9_./-]+\.(?:js|css))\?v=([0-9A-Za-z._-]+)')


def versions(html):
    out = {}
    for path, v in VREF.findall(html):
        out.setdefault(path, set()).add(v)
    return out


probs = []
if diff_ok:
    head_index = pathlib.Path('index.html').read_text(encoding='utf-8') if pathlib.Path('index.html').is_file() else ''
    hv, bv = versions(head_index), versions(base_index)
    for f in changed:
        if not f.endswith(('.js', '.css')) or f not in hv:
            continue
        if f in bv and hv[f] & bv[f]:
            probs.append(f'{f} changed but index.html still has ?v={",".join(sorted(hv[f] & bv[f]))} (bump it)')
    # files that are loaded from inside another script (adstats.js, adskin.css, *.json, *.webp ...)
    LREF = re.compile(r'([A-Za-z0-9_./-]+\.(?:js|css|json|webp))\?v=([0-9A-Za-z._-]+)')
    for host in ('brand/admin.js', 'brand/wordpath.js', 'words/tap.js', 'words/uzen.js', 'hw/hw.js', 'grammar/grammar.js'):
        if not pathlib.Path(host).is_file():
            continue
        now, old = {}, {}
        for txt, out in ((pathlib.Path(host).read_text(encoding='utf-8'), now), (git('show', f'{BASE_REF}:{host}', check=False), old)):
            for path, v in LREF.findall(txt or ''):
                out.setdefault(path.lstrip('./'), set()).add(v)
        for f in changed:
            if f in now and f in old and now[f] & old[f]:
                probs.append(f'{f} changed but {host} still has ?v={",".join(sorted(now[f] & old[f]))} (bump it, and {host} itself in index.html)')
record('?v= cache bumps', probs)

# ---- 4. no added alert/confirm/prompt ---------------------------------------------------
DIALOG = re.compile(r'(?<![\w$.])(?:window\.)?(alert|confirm|prompt)\s*\(|\bwindow\.(alert|confirm|prompt)\s*\(')
probs = []
for f, ln in added_lines():
    if not f.endswith(('.js', '.html')):
        continue
    code = re.sub(r'(^|\s)//.*$', '', ln)  # drop line comments, keep URLs like http://
    m = DIALOG.search(code)
    if m:
        probs.append(f'{f}: adds {m.group(1) or m.group(2)}(  -> use the in-page dialog: {ln.strip()[:90]}')
record('no alert/confirm/prompt', probs)

# ---- 5. secrets in added lines ----------------------------------------------------------
KEY = re.compile(r'eyJ[a-zA-Z0-9_-]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}'
                 r'|[0-9]{8,10}:[A-Za-z0-9_-]{35}|BEGIN PRIVATE KEY')
WORD = re.compile(r'service_role|keys_DO_NOT_SHARE')  # fine in docs/SQL grants, not in shipped code
probs = []
for f, ln in added_lines():
    if f == SELF:
        continue
    m = KEY.search(ln)
    if not m and not f.endswith(('.md', '.sql')):
        m = WORD.search(ln)
    if m:
        s = m.group(0)
        probs.append(f'{f}: possible secret "{s[:6]}…" ({len(s)} chars)')
record('secret grep', probs)

# ---- 6. team config ---------------------------------------------------------------------
probs = []
if pathlib.Path('.claude/check_team.py').is_file():
    r = subprocess.run([sys.executable, '.claude/check_team.py'], capture_output=True, text=True)
    if r.returncode != 0:
        probs = [l for l in (r.stdout + r.stderr).strip().splitlines()][-15:] or ['check_team.py failed']
record('.claude/check_team.py', probs)

# ---- summary ----------------------------------------------------------------------------
print(f'CEFRprep CI check vs {BASE_REF}: {len(changed)} changed files')
for name, ok, details in results:
    print(f'  [{"PASS" if ok else "FAIL"}] {name}')
    for d in details:
        print(f'         - {d}')
fails = sum(1 for _, ok, _ in results if not ok)
print('RESULT: ' + ('PASS' if not fails else f'FAIL ({fails} check(s))'))
sys.exit(1 if fails else 0)
