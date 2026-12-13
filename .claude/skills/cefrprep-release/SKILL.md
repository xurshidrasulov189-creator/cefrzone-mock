---
name: cefrprep-release
description: Use when shipping a CEFRprep change - pre-merge checks, cache bumps, news item, PR and merge through gh api, GitHub Pages deploy verification, rollback, and the Uzbek setup guide for SQL or bot steps Islamov must do.
---

# Ship a CEFRprep change

1. `git fetch origin main && git merge --no-edit origin/main` on the session branch.
2. Checks: `for f in $(git diff --name-only origin/main...HEAD | grep '\.js$'); do node --check $f; done`; `python3 -c "import json;json.load(open('news/news.json'))"`; secret grep (cefrprep-security); every changed js/css has a new `?v=` in `index.html`.
3. Verdicts collected: qa-engineer PASS; security-engineer PASS when auth/RPC/bot/payments touched; design-checker + mobile-ux-checker PASS for UI; test-checker for content.
4. News item at the top of `news/news.json` (skip admin-only or internal changes).
5. Commit (attribution lines from the session), `git push -u origin <branch>`.
6. PR: `gh api repos/xurshidrasulov189-creator/cefrzone-mock/pulls -f title=… -f head=<branch> -f base=main -f body=…` (body starts with the session's attribution lines). Assign + request review as the session says (best effort).
7. Merge (Islamov's standing rule): `gh api -X PUT repos/…/pulls/N/merge -f merge_method=merge`.
8. Deploy: `gh api "repos/…/actions/runs?branch=main&per_page=3" --jq '.workflow_runs[]|[.head_sha[:7],.status,.conclusion]'` until success. Failed → `rerun-failed-jobs` once.
9. Report: PR link, merge sha, deploy status, manual steps.

## Manual steps guide (Uzbek template)
```
1. supabase.com → loyiha → SQL Editor → New query
2. <fayl> ichini toʻliq joylang → Run → "Success" chiqishi kerak
3. Edge Functions → student-bot → Code → <fayl> bilan almashtiring → Deploy
```

## Rollback
`git revert -m 1 <merge-sha>` on a new branch → PR → merge → tell Islamov what was undone.
