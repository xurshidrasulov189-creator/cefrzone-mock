#!/usr/bin/env python3
"""Checks the CEFRprep AI team config: every agent/skill has valid frontmatter, names match files,
every agent named in CLAUDE.md exists, skills referenced by agents exist, and no secrets are present.
Run: python3 .claude/check_team.py   (exit code 1 on problems)"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cl = root / '.claude'
bad = []
agents = {}
for p in sorted((cl / 'agents').glob('*.md')):
    t = p.read_text()
    m = re.match(r'^---\nname: ([a-z0-9-]+)\ndescription: (.+)\ntools: (.+)\n---\n', t)
    if not m: bad.append(f'{p.name}: bad frontmatter'); continue
    if m.group(1) != p.stem: bad.append(f'{p.name}: name {m.group(1)} != file')
    if len(m.group(2)) < 60: bad.append(f'{p.name}: description too short')
    agents[p.stem] = t
skills = set()
for p in sorted((cl / 'skills').glob('*/SKILL.md')):
    t = p.read_text()
    m = re.match(r'^---\nname: ([a-z0-9-]+)\ndescription: (.+)\n---\n', t)
    if not m or m.group(1) != p.parent.name: bad.append(f'skills/{p.parent.name}: bad frontmatter'); continue
    skills.add(p.parent.name)
claude = (root / 'CLAUDE.md').read_text()
for name in set(re.findall(r'`([a-z]+(?:-[a-z]+)+)`', claude)):
    if name.startswith('cefrprep-') or name in ('student-bot', 'group-bot', 'pay-gw'): continue
    if name not in agents and name not in skills: bad.append(f'CLAUDE.md names unknown agent/skill `{name}`')
for a, t in agents.items():
    for s in re.findall(r'\.claude/skills/([a-z0-9-]+)/SKILL\.md', t):
        if s not in skills: bad.append(f'{a}: references missing skill {s}')
    for s in re.findall(r'skill `([a-z0-9-]+)`', t):
        if s not in skills: bad.append(f'{a}: references missing skill {s}')
sec = re.compile(r'eyJ[a-zA-Z0-9_-]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|\b[0-9]{8,10}:[A-Za-z0-9_-]{35}\b')
for p in list(cl.rglob('*.md')) + [root / 'CLAUDE.md']:
    if sec.search(p.read_text()): bad.append(f'{p.relative_to(root)}: looks like a secret')
print(f'{len(agents)} agents, {len(skills)} skills')
print('\n'.join(bad) if bad else 'OK')
sys.exit(1 if bad else 0)
