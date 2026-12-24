# CEFRprep SQL: qaysi faylni ishga tushirish kerak

## Qoida (2026-12-16 dan)
- **Jonli baza:** faqat `tools/pending_all.sql` ni ishga tushiring. Istalgan vaqtda, istalgancha marta.
  Supabase (CEFRprep) -> SQL Editor -> New query -> **butun** faylni qoʻying -> Run.
  Oxirgi natija qatorida **hamma ustun `true`** boʻlishi kerak. `false` boʻlsa, skrinshotni yuboring.
- **Yangi (boʻsh) baza:** pastdagi jadvaldagi 1-38 fayllar tartib bilan, keyin `pending_all.sql`.
- Eski fayllarni (jadvaldagi 1-36) jonli bazada alohida ishga tushirmang. Ularning boshida himoya bor:
  xavfsizlik tuzatishlari bor bazada darhol "Bu eski fayl..." xatosi bilan toʻxtaydi va hech narsani oʻzgartirmaydi.
- **2026-12-19 tuzatish:** `tools/fix_1219_wrong_pin.sql` (bir marta, CEFRprep bazasida). CEFR ZONE fayli
  `cz_security_fix_1216.sql` CEFRprep bazasida ishga tushirilgani uchun login kaliti ishlamay qolgan edi ("wrong pin").
  CEFR ZONE fayllarini (`cz_*.sql`, cefrzone reposi) faqat CEFR ZONE loyihasida (epsgyumoleqjxtngqhbl) ishga tushiring.
- `pending_all.sql` qoʻlda tahrir qilinmaydi: `python3 tools/build_pending.py` yasaydi.

## Rule (English)
- **Live database:** run only `tools/pending_all.sql`, any time, any number of times (whole file, one Run).
  The last result row is the health check: every column must be `true`.
- **Fresh database:** files 1-38 below in order, then `pending_all.sql`.
- Inside `pending_all.sql` the security fixes (`security_fix_1214`, `fix_1214b`, `security_fix_1216`) always run
  **last**, so nothing in it can bring back a weak login / payment / admin-key function.
- Old files that would re-create weak or outdated functions start with an `OLD-FILE-GUARD` block: on a database
  that has the fixes (function `adm_blocked` exists) they raise an exception at once. The SQL Editor sends the
  script as one implicit transaction, so the whole file stops and nothing changes (tested on local Postgres 16
  with the simple query protocol). With `psql -f` use `-1 -v ON_ERROR_STOP=1`, otherwise psql keeps going.
- New SQL change: write `tools/<name>.sql` (idempotent), add it to `PENDING` (or `OPTIONAL`) in
  `tools/build_pending.py`, rebuild, test with `/mnt/project-files/team/sql-test/sql_test.sh` (run from the repo root; kept out of the repo because it is a test harness), copy both to
  `/mnt/project-files/speaking-platform/online-results/`. A change to a function that a security file also
  creates goes into a security file (the build prints a WARNING otherwise).
- Local test: `/mnt/project-files/team/sql-test/sql_test.sh` (run from the repo root; kept out of the repo because it is a test harness) (fresh DB -> 1-38 -> pending_all twice -> health check -> old files must abort).

## History: files 1-38 (fresh database only)
Files live in `/mnt/project-files/speaking-platform/online-results/` (hw_setup, hw_shadow: repo `tools/`).
Guarded (stop on a fixed database): 1-10, 12, 13, 16, 20, 22, 23, 25, 26, 27, 29, 30, 31, 33, 35, 36
(and `hw_practice.sql`).

| # | File | What it is |
|---|---|---|
| 1 | supabase_setup.sql | Speaking results store (attempts, attempt_audio), admin password check |
| 2 | groups_setup.sql | Students, groups, activity points, weekly leaderboard |
| 3 | groups_patch_1.sql | Group login tells the page when an account is new |
| 4 | storage_patch.sql | Storage meter, delete old recordings |
| 5 | telegram_setup.sql | Telegram message to the teacher (bot token in the database) |
| 6 | teachers_setup.sql | Teacher accounts, sessions, admin_only / own_group |
| 7 | practice_feedback.sql | practice_fb table: daily feedback counter |
| 8 | feedback_setup.sql | Speaking feedback queue for the student bot |
| 9 | study_plan.sql | Weekly plan, targets, evening reminders |
| 10 | reading_setup.sql | Reading: phone sign-up, Premium, payments, results |
| 11 | writing_setup.sql | Writing attempts and feedback |
| 12 | premium_setup.sql | Premium for Speaking, personal plan, reminder bot |
| 13 | premium_plans.sql | Plans (1 / 3 months) |
| 14 | reading_tests_11_30.sql | Reading keys 11-30 (data only) |
| 15 | diagnose_feedback.sql | Read-only CEFR ZONE check: skip on CEFRprep |
| 16 | listening_setup.sql | Listening section, results, keys |
| 17 | listening_tests_31_50.sql | Listening keys 31-50 (data only) |
| 18 | reading_tests_31_50.sql | Reading keys 31-50 (data only) |
| 19 | reading_tests_51_70.sql | Reading keys 51-70 (data only) |
| 20 | new_features.sql | Plans in days, free Speaking demo limits, tutor limit |
| 21 | listening_tests_51_70.sql | Listening keys 51-70 (data only) |
| 22 | admin_dashboard.sql | Visits, error log, PIN lockout, Premium file keys, admin_stats |
| 23 | account_security.sql | Phone + strong password sign-up, session keys |
| 24 | admin_insights.sql | Admin deep stats (read-only functions) |
| 25 | account_reset.sql | Forgot password (later switched to Telegram by 27) |
| 26 | bitta_bot.sql | One bot, one daily reminder |
| 27 | sync_and_reset.sql | Progress sync (student_state), password reset via Telegram code |
| 28 | audio_storage.sql | Recordings to Storage + nightly audio cleanup |
| 29 | grow_features.sql | Telegram one-tap login, streak freeze, certificates, push |
| 30 | growth_funnel.sql | admin_funnel, first-test nudge |
| 31 | pay_fix.sql | Payment sums, pay_apply / pay_job, receipts |
| 32 | weekly_mock.sql | Weekly free mock + ranking |
| 33 | duel.sql | Duel with a friend |
| 34 | live.sql | Live activity numbers |
| 35 | hw_setup.sql (repo `tools/`) | Centre groups homework |
| 36 | hw_shadow.sql (repo `tools/`) | Homework shadowing |
| 37 | security_fix_1214.sql | Admin lockout, no account takeover, server-side price, AI caps, feedback retry |
| 38 | fix_1214b.sql | Clean names, admin-only key RPCs, caps, nightly cp-cleanup, indexes, pay_steps, 1024 lockout buckets |

Later files (in `pending_all.sql`, not to be run alone): handoff_1215, one_nudge_1215, fb_link_fix_1215, hw_practice,
hw_practice2, hw_pre_1215, hw_pi_script_writing, student_report, hw_control_1224 (homework: forgive / swap / cancel a lesson, days off, new students start from the day they join), security_fix_1216 (+ kpi_1216, renew_1216, login_1222, remind2_1222, offer_1222, lim20_1222, sales_1223, tiers_1223, rank_1224 (ranking, titles, leagues; re-creates student_log), friends_1224 (friends, calls, squads), chat_1224 (chat, shared results, reports), voice_1224 (last: Speaking by voice),
test_keys_fix_1216 when present).
