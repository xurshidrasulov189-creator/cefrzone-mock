#!/usr/bin/env python3
"""The one SQL file the owner runs: tools/pending_all.sql + the secret keys (articles, grammar, test answers).
Usage: python3 tools/build_owner.py SECURE_DIR OUT.sql     (OUT is never inside the repo; run tools/build_pending.py first)
SECURE_DIR holds keys.json {"articles","grammar"}, the answers file (keys_*_answers.sql) and practice_plans.sql
(24 lesson plans for teachers, table hw_plans; made by practice-syllabus/v2/plans.py)."""
import glob, hashlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sec, out = sys.argv[1], os.path.abspath(sys.argv[2])
if out.startswith(os.path.dirname(HERE) + os.sep):
    sys.exit('ERROR: the output holds secret keys and must stay outside the repo')
sql = open(os.path.join(HERE, 'pending_all.sql'), encoding='utf-8').read()
K = json.load(open(os.path.join(sec, 'keys.json')))
plans = open(os.path.join(sec, 'practice_plans.sql'), encoding='utf-8').read()
answers = open(glob.glob(os.path.join(sec, 'keys_*_answers.sql'))[0], encoding='utf-8').read()
md5 = lambda k: hashlib.md5(K[k].encode()).hexdigest()
LINE = '-- ' + '=' * 69 + '\n'
keys = f"""{LINE}-- SECRET keys: paid articles and grammar lessons, answers of the tests
{LINE}insert into public.prem_keys (what, k) values ('articles', '{K['articles']}'), ('grammar', '{K['grammar']}')
on conflict (what) do update set k = excluded.k;
{answers.rstrip()}

{LINE}-- lesson plans of the Practice syllabus
{LINE}{plans.rstrip()}

"""
health = f"""       (select count(*) = 24 from hw_plans where level = 'Practice') plans_ready,
       (select count(*) = 2 from prem_keys where (what = 'articles' and md5(k) = '{md5('articles')}') or (what = 'grammar' and md5(k) = '{md5('grammar')}')) content_keys,
       (select count(*) = 140 from (select distinct kind, test_no from test_answers) x)
         and to_regprocedure('public.duel_done(uuid,text,text,int,int)') is null and to_regprocedure('public.duel_done(uuid,text,text,int,int,jsonb)') is not null
         and pg_get_functiondef('public.reading_save(uuid,text,int,text,int,int,int,int,jsonb)'::regprocedure) ~ 'test_grade'
         and pg_get_functiondef('public.listening_save(uuid,text,int,text,int,int,int,int,jsonb)'::regprocedure) ~ 'test_grade'
         and pg_get_functiondef('public.hw_task(uuid,text,bigint,text,jsonb)'::regprocedure) ~ 'hw_graded'
         and pg_get_functiondef('public.week_board(text,uuid,text)'::regprocedure) ~ 'created_at, id'
         and not has_function_privilege('anon','public.test_grade(text,int,int,jsonb)','execute') and not has_table_privilege('anon','public.test_answers','select') scores_ready,
"""
at = sql.rfind(LINE + '-- Health check')
MARK = '       pg_database_size(current_database()) < 400 * 1048576 db_under_400mb,\n'
if sql.count(MARK) != 1 or at < 0:
    sys.exit('ERROR: pending_all.sql has changed its shape, look at build_owner.py')
head = """-- CEFRprep: bitta umumiy SQL fayl (maxfiy kalitlar bilan)
-- 1. Supabase'da CEFRprep loyihasini oching (CEFR ZONE EMAS!) -> SQL Editor -> New query.
-- 2. Bu faylni BOSHIDAN OXIRIGACHA nusxalab qoʻying va Run ni bosing. Ogohlantirish chiqsa: Run this query.
-- 3. Oxirgi jadvalda HAMMA ustun true boʻlishi kerak. false yoki xato boʻlsa, skrinshot yuboring.
-- 4. Ichida maxfiy kalitlar bor: hech kimga yubormang. Qayta ishga tushirsa ham zarari yoʻq.
"""
sql = sql[:at] + '\n' + keys + sql[at:]
sql = sql.replace(MARK, health + MARK)
open(out, 'w', encoding='utf-8').write(head + '\n' + sql)
print('wrote', out, len(sql))
