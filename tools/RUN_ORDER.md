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
  **last** (`finish_1224` is the very last file), so nothing in it can bring back a weak login / payment / admin-key function.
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
(and `hw_practice.sql`, `lim20_1222.sql`). Since 2026-12-24 also: admin_insights, handoff_1215, one_nudge_1215,
hw_practice2, student_report, hw_control_1224, hw_exam_days, hw_rank, kpi_1216, remind2_1222, security_fix_1214,
fix_1214b, security_fix_1216, offer_1222, tiers_1223, rank_1224, weekly_mock (repo copies). A guarded file stops on a
database that already has a newer version of its functions; inside `pending_all.sql` the guard is removed.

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

**finish_1224.sql (2026-12-24, always the last file):** admin session token (`admin_login`, 12 hours, `teacher_ok` takes it in place of the
password), own keys for every paid article and grammar lesson. The two master keys are not in the repo: the owner's file with the keys
(`pending_all.sql` + keys) puts them into `prem_keys`. Until then the site reads the open files `articles/b1|b2|c1.json` and
`grammar/lessons.json`; delete those four only after the keys are confirmed live.

**exam_fix_1224.sql (2026-12-24, right before it):** typed Speaking / homework answers, fast admin statistics, visits
brake, homework bot undo, one offer receipt per student, receipts never refused when the database is full, reserved
Writing checks, recordings deleted at night by the database, limits on group codes, certificates only for saved
results, streak freeze limit, teacher's answer message, homework exam days and workbook key functions, 10-day plan on a
fresh database. A new change to a function that is in this file goes into this file (or into a newer file placed after it).

Not in `pending_all.sql`:
- `hw_exam_days.sql`, `hw_rank.sql`: their functions are in hw_control_1224 / exam_fix_1224, their data in exam_fix_1224.
- `domain_1220.sql`: once, only on a fresh database (site link of the bots).
- `fix_1219_wrong_pin.sql`: emergency repair of the login functions after a CEFR ZONE file was run here by mistake.
  Has no guard on purpose; run `pending_all.sql` right after it.
- `hw_ex.sql` (private, project files): creates `hw_ex_master()` with the workbook master key. Never put it in the repo.

In `pending_all.sql` since 2026-12-24: hw_spx_limit (daily cap of the Speaking homework checker), reviews (student reviews).

**teacher_1224.sql (2026-12-25, just before scores_1224.sql):** teachers with a subscription (`hw/ustoz.js`): own groups only (`tch_id`, `tch_own`, `tch_own_st`),
   seats, trial, payments, pause at the end (`tch_sync`, cron `cp-teachers`), Premium for their students (`tch_prem`), own syllabus copies, lesson plans (`hw_plans`).
   It changes the caller check of `hw_group_view`, `hw_ctl`, `a_rep_*`, `hw_auth`, `teacher_ok` … by text (`pg_temp.swap`): if one of them changes earlier in the bundle, the file stops and names it.
   The plans themselves are not in the repo: `practice-syllabus/v2/plans.py` -> `cefrprep-secure/practice_plans.sql`, added by `tools/build_owner.py` (health column `plans_ready`).
   A teacher opens photos and recordings only after `group-bot` is redeployed (`mayOpen` -> `hw_file_ok`).

**hw_freeze_1227.sql (2026-12-27, after tch_remind_1227):** "Darslarni muzlatish": no lessons from day X to day Y in the chosen groups, each group with its own dates.
   Can be run over the first version of the same file (all groups at once): its rows become one row per group.
   Newest versions of `hw_next`, `hw_prev_end`, `hw_me`, `hw_due`, `hw_tshow`: change them there. Health column `freeze_ready`.

**taklif_1227.sql (2026-12-27, before scores_1224):** "Invite friends, get Premium" in the student bot (needs student-bot 2026-12-27c). New tables `ref_*` and functions only.
   Off until the admin sends /aksiya to the bot and presses "Yoqish". Numbers are in `ref_cfg`. Health column `taklif_ready`.
**taklif_stat_1227.sql (2026-12-27, after taklif_1227):** `admin_ref` for Admin → Statistika: what the channel announcement brought. Health column `taklif_stat_ready`.

**course_1229.sql (2026-12-29, before scores_1224; may be run alone after pending_all):** "Online course": plans Standard / Pro / Gold, receipts (`course_pay`, separate from Premium), one 24-hour lower-price window per student, video to the end -> exercises -> practice video -> homework -> next lesson. `hw_auth` also lets Pro and Gold members upload files. Health column `course_ready`. Videos (2026-12-29 evening): a lesson keeps only a file name; `course_url` signs a 3-hour read link for the private Cloudflare R2 bucket; the key is written in the admin page and kept in the closed table `course_r2`.
No fixed lesson days: the next lesson opens when the one before it is finished; access 6 months from the start (`course_until`); a video is sent only until it is watched. Gold books: student-bot (2026-12-29a) route `cbooks`, `/kitob`; the fifth book is `course_cfg.vg_file`, `book_files` stays at 4.
Payment (`course_cfg.pay_on`) and lessons (`on_`) are locked until the admin opens them in `#courseadm`. Before opening the lessons: old course recordings are not yet cleaned by `hw_old_audio`.

**partner_1229.sql (2026-12-29, before scores_1224; may be run alone after pending_all):** sales partners. `partners` (code, share in percent, `first_only`), `partner_in` (called by brand/admin.js on a device that opened `?src=<code>`), `a_partner` for Admin → "Shohruhbek sales". Health column `hamkor_ready`. A second partner = a row in `partners` + the code in `PTN` (brand/admin.js).

**sale_1230.sql (2026-12-30, after partner_1229; may be run alone after pending_all):** New Year sale of 31 December (Pro 37 000, Max 99 000) and the promo code of Max
   for the online course (15%). Starts and ends by the clock (`app_pay.sale`), `app_pay.plans` keep the usual prices. The site shows the sale also without this file
   (`PM_SALE` in `premium/premium.js`), but then the server writes the usual sum on a receipt; running the file later corrects those sums and makes the codes.
   Newest versions of `prem_cfg`, `offer_cfg`, `pay_request_d`: change them there. It also changes `course_plans`, `course_buy`, `crm_in` by text: after running
   `course_1229.sql` alone, run this file again. Health column `aksiya_ready`.

**sale_btn_1230.sql (2026-12-30, right after sale_1230):** the sale no longer starts by itself: Islamov presses the button in the admin bot chat (webhook of that bot → `sale_hook`), or `select public.sale_go();`. The end stays 1 January 00:00. The button is sent once.
