#!/usr/bin/env python3
"""Build tools/pending_all.sql: every SQL change the live CEFRprep database may still need, in one file.

    python3 tools/build_pending.py

Rules (see tools/RUN_ORDER.md):
  * PENDING  = newer / not-yet-confirmed files, in dependency order. Edit this list to add a new file.
  * OPTIONAL = files other engineers may add; skipped with a note when they are not in tools/.
  * LAST     = the security fixes (scores_1224.sql is the very last). They ALWAYS come after everything else, so nothing earlier in the
               bundle can bring back a weak login / payment / admin-key function.
  * The "old file" guard block of each file (between the GUARD markers) is removed: inside the bundle
    the files must run, and the security fixes still win because they come last.
  * The last statement is the read-only health check (every column must be true).
A file in PENDING/OPTIONAL that re-creates a function which a LAST file also creates is reported as a
WARNING (its version would be replaced by the LAST one; move that change into a LAST file instead).
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'pending_all.sql')

# (file, why it is here)
PENDING = [
    ('pay_fix.sql', 'payments: sums, pay_apply (coalesce(r.days, app_pay.days)), receipts (not confirmed live)'),
    ('duel.sql', 'duel with a friend (not confirmed live)'),
    ('live.sql', 'live activity numbers (not confirmed live; uses duels when present)'),
    ('admin_insights.sql', 'admin deep stats, read-only functions (not confirmed live)'),
    ('handoff_1215.sql', 'one account in the mini app and on the website'),
    ('one_nudge_1215.sql', 'one bot reminder a day, silent Telegram login'),
    ('fb_link_fix_1215.sql', 'Telegram s_ link cannot move an account'),
    ('hw_practice.sql', 'homework Practice syllabus (hw_rl_key); its hw_task/hw_tasks are replaced by hw_practice2 right after'),
    ('hw_practice2.sql', 'homework Practice groups, own materials'),
    ('hw_pre_1215.sql', 'homework: no dictation, unit vocab test in every Pre-Intermediate lesson (data, idempotent)'),
    ('hw_pi_script_writing.sql', 'Pre-Intermediate script dictation + letter writing (data, idempotent)'),
    ('student_report.sql', 'admin student reports (read-only functions)'),
    ('hw_control_1224.sql', 'homework: forgive / swap / cancel a lesson, days off, new students start from the day they join (re-creates hw_me, hw_task, hw_px_key, rep_work, hw_due, hw_rank)'),
    ('hw_spx_limit.sql', 'homework: daily cap of the Speaking checker (table hw_spx_use, hw_spx_tick)'),
    ('reviews.sql', 'student reviews (table reviews and its functions)'),
]
OPTIONAL = [
    ('kpi_1216.sql', 'KPI functions (2026-12-16)'),
    ('renew_1216.sql', 'Premium renewal (2026-12-16)'),
    ('login_1222.sql', 'keep 40 login keys per student, new domain links (2026-12-22)'),
    ('remind2_1222.sql', 'two personal bot messages a day + Sunday weekly result (2026-12-22)'),
    ('test_keys_fix_1216.sql', 'test keys fix (2026-12-16)'),
]
LAST = [
    ('security_fix_1214.sql', 'admin lockout, no account takeover, server-side price, AI caps, feedback retry'),
    ('fix_1214b.sql', 'clean names, admin-only key RPCs, caps, nightly cleanup, 1024 lockout buckets'),
    ('security_fix_1216.sql', 'daily ceilings for receipts and inline audio, database-size brake'),
    ('offer_1222.sql', '3 months for 119 000 + 4 books, one real 7-hour window per student (re-creates pay_request_d, pay_job)'),
    ('lim20_1222.sql', '10-day plan = 20 tests in every section, server side (re-creates pay_apply, prem_offer and the key functions)'),
    ('sales_1223.sql', '7-hour offer, receipts ring again, Telegram log-in on the website, one-week sales report (re-creates pay_job)'),
    ('tiers_1223.sql', 'every plan opens only its own features (re-creates pay_apply, a_premium_paid, writing_check, fb_practice_check, prem_cfg, the keys)'),
    ('rank_1224.sql', 'ranking page, 24 titles, monthly leagues (new tables and functions only; uses duels, homework, activity)'),
    ('friends_1224.sql', 'friends, sarcastic calls through the bot, squads of 4 (new tables and functions only; uses rank_1224)'),
    ('chat_1224.sql', 'chat between friends, shared results, reports for the admin (new tables and functions only; uses friends_1224)'),
    ('voice_1224.sql', 'two friends practise Speaking by voice (new table and functions; adds a kind to chat_msgs; uses chat_1224)'),
    ('exam_fix_1224.sql', 'fixes of the 2026-12-24 examination (typed answers, fast admin pages, disk brake, receipts, recordings, limits)'),
    ('finish_1224.sql', 'admin session token, keys of the paid articles and grammar lessons, no free Premium for centre groups (re-creates teacher_ok, change_pw, prem_key, t_prem_key)'),
    ('dropoff_1225.sql', 'disconnecting Telegram also ends its log-in, admin_drop for Statistika (re-creates student_tg_off, student_acc)'),
    ('teacher_1224.sql', 'teacher panel: subscriptions, own groups only, own syllabus (swaps the caller check of the homework admin functions; re-creates auth_tid, rd_premium, plan_tier, hw_adm, hw_group_save, hw_student, hw_syl_get, hw_syl_save)'),
    ('retention_1226.sql', 'the unfinished test in the bot reminder, channel check, admin table of returning students (wraps rem2_state; new functions only)'),
    ('aichat_1226.sql', 'AI study chat: switch, limits, reports; closed until the admin switches it on (new tables and functions only)'),
    ('tch_remind_1227.sql', 'the morning message to the teacher: lessons of the day (new tables and functions; re-creates hw_fire)'),
    ('hw_freeze_1227.sql', 'homework: freeze the lessons of chosen groups from one day to another (new table and functions; re-creates hw_next, hw_prev_end, hw_me, hw_due, hw_tshow)'),
    ('crm_1227.sql', 'CRM: pipeline, student card, tasks, messages; the automatic rules are off until the admin switches them on (new tables and functions only)'),
    ('taklif_1227.sql', 'invite friends: 5 = 3 days, 10 = one month of Standard, in the student bot; off until the admin switches it on (new tables and functions only)'),
    ('taklif_stat_1227.sql', 'admin_ref for Statistika: what the announcement of the invitation promotion brought (one read-only function)'),
    ('course_1229.sql', 'online course: lessons, members, attendance, homework; off until the admin switches it on (new tables and functions; adds course members to hw_auth)'),
    ('partner_1229.sql', 'sales partners: own link, their students, payments and shares (new tables and functions only)'),
    ('sale_1230.sql', 'New Year sale of 31 December by the clock + promo codes for the course (re-creates prem_cfg, offer_cfg, pay_request_d; swaps course_plans, course_buy, crm_in)'),
    ('sale_btn_1230.sql', 'the New Year sale starts only by the button in the admin bot (new functions only; sends the button once)'),
    ('crm_stage_1230.sql', 'CRM: automatic messages for every stage (new, tried, prem added, wider windows); the first run switches the autopilot on and sends a preview to the admin bot (re-creates crm_stop, crm_cands, crm_due, crm_auto; patches crm_board, crm_week_n, crm_rules)'),
    ('scores_1224.sql', 'ALWAYS LAST: the server counts Reading/Listening/duel/homework scores (re-creates reading_save, listening_save, duel_done, hw_task, student_log, week_board)'),
]
# homework texts edited in the admin panel must survive a second run: a lesson that already has them is not written again
SUBST = {'hw_pi_script_writing.sql': (re.compile(r"(where level ilike 'pre%inter%' and n = \d+);"), r"\1 and not (d ? 'sct' and d ? 'wr');", 31)}

HEALTH = r"""
-- =====================================================================
-- Health check (read-only). Every column must be true.
-- Tekshiruv (faqat oʻqiydi): hamma ustun true boʻlishi kerak.
-- =====================================================================
select (select bool_and(prosrc ~ 'plan_price') from pg_proc where proname = 'pay_request_d') pay_price,
       (select prosrc ~ 'coalesce\(r\.days' from pg_proc where proname = 'pay_apply') pay_apply_days,
       (select prosrc ~ 'adm_blocked' from pg_proc where proname = 't_login') tlogin_lock,
       (select prosrc ~ 'adm_blocked' from pg_proc where proname = 'teacher_ok') admin_lock,
       (select prosrc ~ 'st_may_claim' from pg_proc where proname = 'student_login2') login2_fix,
       (select prosrc ~ 'nm_clean' from pg_proc where proname = 'student_join3') join3_clean,
       (select prosrc ~ 'nm_clean' from pg_proc where proname = 'duel_name') duel_name_clean,
       (select prosrc ~ 'teacher_ok' and prosrc !~ 'auth_tid' from pg_proc where proname = 't_reading_key') key_admin_only,
       (select prosrc ~ '1024' from pg_proc where proname = 'adm_bucket') lock_1024,
       (select prosrc ~ 'sa:k:' from pg_proc where proname = 'submit_attempt') attempt_cap,
       (select prosrc ~ 'tr:d:' from pg_proc where proname = 'track') track_cap,
       (select prosrc ~ 'pay_steps' from pg_proc where proname = 'admin_funnel') funnel_steps,
       exists (select 1 from pg_trigger where tgname = 'students_name_clean') name_trigger,
       exists (select 1 from pg_trigger where tgname = 'pay_requests_img_cap') receipt_cap,
       exists (select 1 from pg_trigger where tgname = 'audio_size_cap') audio_cap,
       not has_function_privilege('anon', 'public.pin_gate(public.students, text)', 'execute') pin_gate_closed,
       (select count(*) = 1 from cron.job where jobname = 'cp-cleanup') cleanup_job,
       to_regprocedure('public.prem_offer(uuid, text, boolean)') is not null
         and (select prosrc ~ 'offer_win' from pg_proc where proname = 'pay_request_d') offer_ready,
       to_regprocedure('public.web_login_take(text, text)') is not null
         and (select count(*) = 1 from cron.job where jobname = 'cp-pay-ring')
         and (select (offer ->> 'h')::numeric = 7 from app_pay where id = 1) sales_ready,
       (select prosrc ~ 'cp\.tier' from pg_proc where proname = 'pay_apply')
         and (select prosrc ~ 'plan limit' from pg_proc where proname = 'reading_key') plan_limit,
       to_regprocedure('public.plan_use(uuid, text, text, text)') is not null and (select tiers_at is not null from app_pay where id = 1)
       and to_regprocedure('public.tcheck_send(uuid, text, bigint, text)') is not null tiers_ready,
       to_regprocedure('public.rank_board(uuid, text, text)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-rank')
         and not has_function_privilege('anon', 'public.rank_eval(uuid)', 'execute') rank_ready,
       to_regprocedure('public.friend_list(uuid, text)') is not null and to_regprocedure('public.squad_get(uuid, text)') is not null
         and (select count(*) = 1 from cron.job where jobname = 'cp-fcall') and not has_function_privilege('anon', 'public.friend_call_take(uuid)', 'execute')
         and not has_function_privilege('anon', 'public.friend_ids(uuid)', 'execute') friends_ready,
       to_regprocedure('public.chat_get(uuid, text, text, jsonb)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-chat')
         and not has_function_privilege('anon', 'public.chat_new(uuid)', 'execute') and not has_table_privilege('anon', 'public.chat_msgs', 'select') chat_ready,
       to_regprocedure('public.voice_get(uuid, text, text, jsonb)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-voice')
         and not has_function_privilege('anon', 'public.voice_met(uuid)', 'execute') and not has_table_privilege('anon', 'public.voice_rooms', 'select') voice_ready,
       to_regprocedure('public.review_save(uuid, text, int, text, text)') is not null reviews_ready,
       to_regprocedure('public.hw_spx_tick(uuid)') is not null spx_limit_ready,
       (select count(*) >= 2 from hw_syllabus where d ? 'exam') exam_days_ready,
       to_regprocedure('public.hw_ex_keys(uuid, text)') is not null hw_ex_ready,
       (select bool_and(exists (select 1 from jsonb_array_elements(a.plans) e where plan_days(e) = x)) from app_pay a, unnest(array[10, 30, 90]) x where a.id = 1) plans_ok,
       to_regprocedure('public.attempt_clean(text, jsonb)') is not null and to_regprocedure('public.tcheck_job(text, bigint)') is not null
         and to_regprocedure('public.hw_undo(text, jsonb)') is not null
         and (select prosrc ~ 'attempt_clean' from pg_proc where proname = 'submit_attempt')
         and (select prosrc ~ 'kpi_rl75' from pg_proc where proname = 'cert_issue')
         and not has_function_privilege('anon', 'public.tg_mark_bad(text)', 'execute')
         and not has_function_privilege('anon', 'public.hw_undo(text, jsonb)', 'execute')
         and not has_function_privilege('anon', 'public.pay_apply(bigint, boolean)', 'execute') exam_fix_ready,
       to_regprocedure('public.admin_login(text)') is not null and to_regprocedure('public.admin_logout(text)') is not null
         and (select prosrc ~ 'admin_sessions' and prosrc ~ 'adm_blocked' from pg_proc where proname = 'teacher_ok')
         and (select prosrc ~ 'plan_use' and prosrc ~ 'content_key' from pg_proc where proname = 'prem_key')
         and (select prosrc ~ 'content_key' from pg_proc where proname = 't_prem_key')
         and exists (select 1 from pg_trigger where tgname = 'admin_pw_changed')
         and not has_table_privilege('anon', 'public.admin_sessions', 'select')
         and not has_function_privilege('anon', 'public.content_key(text)', 'execute') finish_ready,
       to_regprocedure('public.a_tch_sub(text, uuid, jsonb)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-teachers')
         and (select prosrc ~ 'admin only' from pg_proc where proname = 'auth_tid') and (select prosrc ~ 'tch_prem' from pg_proc where proname = 'rd_premium')
         and (select bool_and(prosrc ~ 'tch_(own|id|own_st)\(' and prosrc !~ 'admin_only') from pg_proc where proname in ('hw_group_view', 'hw_ctl', 'hw_post_now', 'hw_group_set', 'hw_lesson_act', 'hw_check_set', 'hw_px_key_adm', 'a_rep_student', 'a_rep_group', 'a_rep_find'))
         and not has_function_privilege('anon', 'public.tch_id(text, boolean)', 'execute') and not has_function_privilege('anon', 'public.hw_file_ok(text, text)', 'execute')
         and not has_table_privilege('anon', 'public.hw_plans', 'select')
         and to_regprocedure('public.t_link(text, uuid, text)') is not null and pg_get_functiondef('public.hw_auth(uuid, text, text)'::regprocedure) ~ 't:%' teacher_ready,
       (select prosrc ~ 'tg_uid = null' and prosrc ~ 'need password' from pg_proc where proname = 'student_tg_off')
         and to_regprocedure('public.admin_drop(text, int)') is not null drop_ready,
       to_regprocedure('public.admin_return(text, int)') is not null and to_regprocedure('public.chan_mark(text, boolean)') is not null
         and (select prosrc ~ 'rem2_cont' from pg_proc where proname = 'rem2_state')
         and not has_function_privilege('anon', 'public.chan_mark(text, boolean)', 'execute') return_ready,
       to_regprocedure('public.a_aichat_set(text, jsonb)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-aichat')
         and not has_function_privilege('anon', 'public.aichat_claim(uuid, text)', 'execute') and not has_function_privilege('anon', 'public.aichat_done(bigint, text, text)', 'execute')
         and not has_table_privilege('anon', 'public.aichat_log', 'select') and not has_table_privilege('anon', 'public.aichat_reports', 'select') aichat_ready,
       to_regprocedure('public.crm_board(text)') is not null and (select count(*) = 4 from cron.job where jobname like 'cp-crm%')
         and not has_function_privilege('anon', 'public.crm_rows(uuid)', 'execute') and not has_function_privilege('anon', 'public.crm_in(text, text, text)', 'execute')
         and not has_table_privilege('anon', 'public.crm_msg', 'select') crm_ready,
       to_regprocedure('public.crm_preview()') is not null and (select prosrc ~ '''tried''' from pg_proc where oid = to_regprocedure('public.crm_board(text)'))
         and not has_function_privilege('anon', 'public.crm_due(text, int)', 'execute') and not has_function_privilege('anon', 'public.crm_preview()', 'execute') crm_stage_ready,
       to_regprocedure('public.hw_frz_add(text, date, date, uuid[])') is not null and (select prosrc ~ 'hw_frozen' from pg_proc where oid = to_regprocedure('public.hw_due(text)'))
         and not has_table_privilege('anon', 'public.hw_freeze', 'select') freeze_ready,
       to_regprocedure('public.ref_count(text)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-taklif')
         and not has_function_privilege('anon', 'public.ref_count(text)', 'execute') and not has_function_privilege('anon', 'public.ref_mine(text, text)', 'execute')
         and not has_table_privilege('anon', 'public.refs', 'select') taklif_ready,
       to_regprocedure('public.admin_ref(text)') is not null taklif_stat_ready,
       to_regprocedure('public.a_course_set(text, jsonb)') is not null and pg_get_functiondef('public.hw_auth(uuid, text, text)'::regprocedure) ~ 'course_up'
         and not has_function_privilege('anon', 'public.course_view(int, public.course_work)', 'execute') and not has_function_privilege('anon', 'public.course_rows(uuid)', 'execute')
         and not has_table_privilege('anon', 'public.course_lessons', 'select')
         and not has_table_privilege('anon', 'public.course_pay', 'select') and not has_function_privilege('anon', 'public.course_up(uuid)', 'execute')
         and to_regprocedure('public.course_gift(uuid)') is not null and to_regprocedure('public.course_until(date)') is not null and not has_function_privilege('anon', 'public.course_books(text, boolean)', 'execute') and not has_function_privilege('anon', 'public.course_gift(uuid)', 'execute') course_ready,
       to_regprocedure('public.a_partner(text)') is not null and not has_table_privilege('anon', 'public.partner_students', 'select')
         and not has_table_privilege('anon', 'public.partners', 'select') hamkor_ready,
       to_regprocedure('public.promo_mine(uuid, text)') is not null and (select sale is not null from app_pay where id = 1)
         and (select bool_and(prosrc ~ 'course_promo') from pg_proc where proname in ('course_buy', 'course_plans')) and (select prosrc ~ 'sale_plans' from pg_proc where proname = 'prem_cfg')
         and to_regprocedure('public.sale_hook(json)') is not null and not has_function_privilege('anon', 'public.sale_go()', 'execute')
         and not has_table_privilege('anon', 'public.promo_codes', 'select') and not has_function_privilege('anon', 'public.course_promo(uuid)', 'execute') aksiya_ready,
       (select group_free is false from app_pay where id = 1) group_pays,
       pg_database_size(current_database()) < 400 * 1048576 db_under_400mb,
       not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
                    and not relrowsecurity) all_rls;
"""

GUARD_RE = re.compile(r'^-- >>> OLD-FILE-GUARD.*?^-- <<< OLD-FILE-GUARD[^\n]*\n', re.S | re.M)
FN_RE = re.compile(r'create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)\s*\(', re.I)


def fns(sql):
    return {m.lower() for m in FN_RE.findall(sql)}


def main():
    parts, used, missing = [], [], []
    last_fns = {}
    for name, _ in LAST:
        p = os.path.join(HERE, name)
        if os.path.exists(p):
            for f in fns(open(p, encoding='utf-8').read()):
                last_fns.setdefault(f, name)
    for group, items in (('pending', PENDING), ('optional', OPTIONAL), ('last', LAST)):
        for name, why in items:
            p = os.path.join(HERE, name)
            if not os.path.exists(p):
                if group == 'pending' or name in ('security_fix_1214.sql', 'fix_1214b.sql'):
                    sys.exit('ERROR: required file missing: tools/' + name)
                missing.append(name)
                print('note: tools/%s not found, skipped' % name)
                continue
            sql = open(p, encoding='utf-8').read()
            sql, n = GUARD_RE.subn('', sql)
            if name in SUBST:
                rx, to, want = SUBST[name]
                sql, k = rx.subn(to, sql)
                if k != want:
                    sys.exit('ERROR: %s: %d places changed, expected %d (see SUBST)' % (name, k, want))
            if re.search(r'^\s*(begin|commit|rollback)\s*;', sql, re.I | re.M):
                sys.exit('ERROR: %s has its own begin/commit; the bundle must be one transaction' % name)
            if group != 'last':
                clash = sorted(f for f in fns(sql) if f in last_fns)
                if clash:
                    print('WARNING: %s re-creates %s; the version in %s wins (it runs later)'
                          % (name, ', '.join(clash), last_fns[clash[0]]))
            used.append(name)
            parts.append('\n-- ' + '=' * 69 + '\n-- FILE %d: tools/%s  (%s)%s\n-- ' % (len(used), name, why,
                         ', guard removed' if n else '') + '=' * 69 + '\n' + sql.rstrip() + '\n')
    head = """-- CEFRprep: pending_all.sql  (GENERATED by tools/build_pending.py - do not edit by hand; edit the files and rebuild)
--
-- UZ: Bu fayl jonli bazaga kerak boʻlishi mumkin boʻlgan BARCHA SQL oʻzgarishlarni bitta faylda jamlaydi.
--     Supabase (CEFRprep) -> SQL Editor -> New query -> BUTUN faylni qoʻying -> Run.
--     Istalgan vaqtda, istalgancha marta ishga tushirish mumkin: xavfsizlik tuzatishlari doim OXIRIDA keladi,
--     shuning uchun hech narsa ularni bekor qila olmaydi. Oxirgi natija jadvalida hamma ustun true boʻlishi kerak.
--     Eski fayllarni (tools/RUN_ORDER.md 1-38) jonli bazada alohida ishga tushirmang.
-- EN: Every SQL change the live database may still need, in one file. Run the WHOLE file in the Supabase
--     SQL Editor (one transaction: if anything fails, nothing is changed). Safe to run any number of times.
--     The security fixes always run LAST. The final result row is the health check: every column must be true.
--     Fresh database: files 1-38 of tools/RUN_ORDER.md first, then this file.
--
-- Files inside, in this order:
""" + ''.join('--   %2d. %s\n' % (i + 1, n) for i, n in enumerate(used)) + (
        ''.join('--   (not present when built: %s)\n' % n for n in missing))
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write(head + ''.join(parts) + HEALTH)
    print('wrote %s (%d files, %d bytes)' % (os.path.relpath(OUT), len(used), os.path.getsize(OUT)))
    for i, n in enumerate(used):
        print('  %2d. %s' % (i + 1, n))


if __name__ == '__main__':
    main()
