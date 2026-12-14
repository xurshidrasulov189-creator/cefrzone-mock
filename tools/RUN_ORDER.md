Diqqat: SQL fayllarni shu tartibda ishga tushiring; eski fayllardan birini qayta ishga tushirsangiz, oxirida `security_fix_1214.sql` va `fix_1214b.sql` ni yana ishga tushiring.

# CEFRprep SQL run order (tested 2026-12-14 on local Postgres 16, fresh database, one pass, no errors)

Where: Supabase (CEFRprep project) -> SQL Editor -> New query -> paste the whole file -> Run.
Files live in `/mnt/project-files/speaking-platform/online-results/` (hw_setup, hw_shadow: `tools/` in this repo;
security_fix_1214 and fix_1214b: both places). A fresh database needs every line; the live database already has
1-36 and only needs the last two.

Rule: if you ever run an older file again (any of 1-36), run **security_fix_1214.sql** and then **fix_1214b.sql**
again afterwards. Older files re-create the weak versions of login / payment / admin-key functions.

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
| 38 | fix_1214b.sql | Clean names, admin-only key RPCs, caps, nightly cp-cleanup, indexes, pay_steps, 1024 lockout buckets. Always last |

Check after 37-38: the read-only queries at the end of `fix_1214b.sql` (section 9b must be all `true`).
