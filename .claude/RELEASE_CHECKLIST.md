# CEFRprep release checklist

Run through this before merging any change to the site (repo `cefrzone-mock` = CEFRprep).

1. **Announce it**: add one item at the TOP of `news/news.json` (unique `id`, `date` YYYY-MM-DD, `icon` from `brand/icons.js`, `color`, `go` view [+ `goid`], `pm:1` if Premium-only, `uz`/`en`/`ru` `{t,x}`). No cache bump needed. Skip admin-only changes and removed features.
2. **New or changed tests**: run the `test-checker` agent. Every test must be completely different from every other (topics, texts, questions, answers, answer order). Reading Part 1: answer in the sentence just before the gap. Keep tests 1–3 open, encrypt the rest (`tools/protect.py` for Writing/Speaking bank, `enc` scripts + key SQL for Reading/Listening). Update counts shown on the site.
3. **UI changes**: run `mobile-ux-checker` (phone, desktop, Telegram full screen) and `design-checker` (tokens, amber Premium, dark mode, line icons, `wmHTML` on prints).
4. **Speaking Mock (CEFR ZONE)**: `tools/build_cz.sh` is retired (2026-12-11). Mock changes are made directly in the `cefrzone` repo; if the same fix is needed on both sites, apply it to both repos.
5. **Bot / SQL changes**: put the new files in `/mnt/project-files/` and tell Islamov exactly what to run or redeploy; they are not live until he does.
6. Islamov's standing rule: platform changes may be merged without asking. Open a PR, merge it, and report in Uzbek.
