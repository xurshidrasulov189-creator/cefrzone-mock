-- CEFRprep: "5 ta raqam" (2026-12-16). Five honest numbers for the admin: new students, active students, tests taken,
-- payments, score growth. Shown at the top of the admin Statistika page and sent every evening at 21:55 (Tashkent)
-- to the admin's Telegram by the database itself (the cloud report script cannot reach Supabase).
--
-- Where to run: Supabase (CEFRprep project) -> SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- Run AFTER security_fix_1214.sql and fix_1214b.sql (uses admin_only, tz_today). It only ADDS things.
-- Then run the private key file keys_DO_NOT_SHARE_kpi_1216.sql (from /mnt/project-files/cefrprep-secure/, never in the repo):
-- it puts the admin bot token and the admin chat id into private_cfg. Until then the 21:55 job does nothing (no error).
--
-- What is counted (for a period and the same-length period just before it):
--   new      students who signed up (students.created_at)
--   active   distinct students who DID something: a Reading/Listening/Writing attempt, Speaking feedback, a Speaking mock,
--            or any activity row (word cards, homework, daily practice ...). Only opening the site does not count.
--   tests    attempts: Reading (r), Listening (l), Writing (w), Speaking (s = practice feedbacks + Speaking mocks)
--   pay      confirmed payments (status ok) by the time the admin confirmed them: count and sum in soʻm
--   growth   students with 2+ full Reading or Listening MOCK results inside the period: last − first on the 0–75 scale
--            (the site's own curve, brand/prep.js rl75), averaged per student over the sections they have; n = such students.
--            Parts are not used (different lengths and difficulty). Small n = treat with care.
-- Periods are "like for like": the previous period is the current one moved back by the same number of days
-- (e.g. today until 21:55 vs yesterday until 21:55), so a half-finished day is never compared with a full one.
-- >>> OLD-FILE-GUARD (2026-12-24; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u yangi tuzatishlarni eskisiga qaytaradi.
--     Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. A later file has newer versions of its functions: on such a database it stops at once and changes nothing.
do $guard$
begin
  if to_regprocedure('public.tcheck_send(uuid, text, bigint, text)') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD

-- ---------- private settings (admin bot token, admin chat id): never readable from the web ----------
create table if not exists public.private_cfg (
  k text primary key,
  v text not null,
  at timestamptz not null default now()
);
alter table public.private_cfg enable row level security;   -- no policies on purpose
revoke all on table public.private_cfg from public, anon, authenticated, service_role;

-- ---------- helpers (internal) ----------
-- raw Reading/Listening score -> 0–75, the same curve as window.rl75 in brand/prep.js
create or replace function public.kpi_rl75(p_c int, p_t int) returns int
language sql immutable set search_path = public as $$
  with r as (select greatest(0, least(35, coalesce(p_c, 0)::numeric / nullif(case when coalesce(p_t, 0) > 0 then p_t else 35 end, 0) * 35)) x)
  select round(case
    when x <= 6  then x / 6 * 20
    when x <= 13 then 20 + (x - 6) / 7 * 18
    when x <= 20 then 38 + (x - 13) / 7 * 13
    when x <= 29 then 51 + (x - 20) / 9 * 14
    else 65 + (x - 29) / 6 * 10 end)::int from r;
$$;

-- the five numbers for one period [p_from, p_to)
create or replace function public.kpi_calc(p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with
  sp as (select count(*) n from attempts a where a.created_at >= p_from and a.created_at < p_to),
  act as (
    select student_id sid from reading_attempts where created_at >= p_from and created_at < p_to
    union select student_id from listening_attempts where created_at >= p_from and created_at < p_to
    union select student_id from writing_attempts where created_at >= p_from and created_at < p_to
    union select student_id from practice_fb where created_at >= p_from and created_at < p_to
    union select student_id from activity where created_at >= p_from and created_at < p_to and kind <> 'carry'
    union select (a.data ->> 'sid')::uuid from attempts a
           where a.created_at >= p_from and a.created_at < p_to
             and (a.data ->> 'sid') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  m as (
    select student_id sid, 'r' k, created_at, kpi_rl75(correct, total) sc from reading_attempts
     where mode = 'mock' and created_at >= p_from and created_at < p_to
    union all
    select student_id, 'l', created_at, kpi_rl75(correct, total) from listening_attempts
     where mode = 'mock' and created_at >= p_from and created_at < p_to),
  sec as (
    select sid, k, (array_agg(sc order by created_at desc))[1] - (array_agg(sc order by created_at))[1] d
      from m group by sid, k having count(*) >= 2),
  per as (select sid, avg(d) d from sec group by sid),
  c as (
    select
      (select count(*) from reading_attempts where created_at >= p_from and created_at < p_to) r,
      (select count(*) from listening_attempts where created_at >= p_from and created_at < p_to) l,
      (select count(*) from writing_attempts where created_at >= p_from and created_at < p_to) w,
      (select count(*) from practice_fb where created_at >= p_from and created_at < p_to) + (select n from sp) s)
  select jsonb_build_object(
    'new', (select count(*) from students where created_at >= p_from and created_at < p_to),
    'active', (select count(*) from act where sid is not null),
    'tests', (select jsonb_build_object('all', r + l + w + s, 'r', r, 'l', l, 'w', w, 's', s) from c),
    'pay', (select jsonb_build_object('n', count(*), 'sum', coalesce(sum(amount), 0)) from pay_requests
             where status = 'ok' and coalesce(decided_at, created_at) >= p_from and coalesce(decided_at, created_at) < p_to),
    'growth', (select jsonb_build_object('avg', round(avg(d), 1), 'n', count(*),
                 'up', count(*) filter (where d > 0), 'down', count(*) filter (where d < 0)) from per));
$$;

-- ---------- 1. admin page: admin_kpi(pw, p_days) ----------
-- p_days 1..90 (default 7): the last p_days Tashkent days (today included, until now) and the same span before it.
create or replace function public.admin_kpi(pw text, p_days int default 7) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d int := least(90, greatest(1, coalesce(p_days, 7)));
  t1 timestamptz := now();
  t0 timestamptz := tz_today() - (least(90, greatest(1, coalesce(p_days, 7))) - 1) * interval '1 day';
begin
  perform admin_only(pw);   -- admin password check with the lockout from security_fix_1214.sql / fix_1214b.sql
  return jsonb_build_object(
    'days', d, 'from', t0, 'to', t1, 'prev_from', t0 - d * interval '1 day', 'prev_to', t1 - d * interval '1 day',
    'cur', kpi_calc(t0, t1),
    'prev', kpi_calc(t0 - d * interval '1 day', t1 - d * interval '1 day'));
end $$;

-- ---------- 2. 21:55 Telegram message to the admin ----------
create or replace function public.kpi_num(n numeric) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(round(coalesce(n, 0))::text, '(\d)(?=(\d{3})+$)', '\1 ', 'g');
$$;
-- "(kecha 9, +3)"
create or replace function public.kpi_cmp(p_label text, a numeric, b numeric, p_money boolean default false) returns text
language sql immutable set search_path = public as $$
  select ' (' || p_label || ' ' || kpi_num(b) || case when p_money then ' soʻm' else '' end
      || case when coalesce(a, 0) = coalesce(b, 0) then ''
              when coalesce(a, 0) > coalesce(b, 0) then ', +' || kpi_num(coalesce(a, 0) - coalesce(b, 0))
              else ', −' || kpi_num(coalesce(b, 0) - coalesce(a, 0)) end || ')';
$$;
create or replace function public.kpi_block(p_title text, p_label text, c jsonb, p jsonb) returns text
language plpgsql immutable set search_path = public as $$
declare g jsonb := c -> 'growth'; gp jsonb := p -> 'growth'; t text;
begin
  t := '<b>' || p_title || '</b>' || chr(10)
    || '1. Yangi oʻquvchilar: <b>' || kpi_num((c ->> 'new')::numeric) || '</b>' || kpi_cmp(p_label, (c ->> 'new')::numeric, (p ->> 'new')::numeric) || chr(10)
    || '2. Faol oʻquvchilar: <b>' || kpi_num((c ->> 'active')::numeric) || '</b>' || kpi_cmp(p_label, (c ->> 'active')::numeric, (p ->> 'active')::numeric) || chr(10)
    || '3. Testlar: <b>' || kpi_num((c #>> '{tests,all}')::numeric) || '</b>' || kpi_cmp(p_label, (c #>> '{tests,all}')::numeric, (p #>> '{tests,all}')::numeric)
    || chr(10) || '    R ' || kpi_num((c #>> '{tests,r}')::numeric) || ' · L ' || kpi_num((c #>> '{tests,l}')::numeric)
    || ' · W ' || kpi_num((c #>> '{tests,w}')::numeric) || ' · S ' || kpi_num((c #>> '{tests,s}')::numeric) || chr(10)
    || '4. Toʻlovlar: <b>' || kpi_num((c #>> '{pay,n}')::numeric) || ' ta · ' || kpi_num((c #>> '{pay,sum}')::numeric) || ' soʻm</b>'
    || kpi_cmp(p_label, (c #>> '{pay,sum}')::numeric, (p #>> '{pay,sum}')::numeric, true) || chr(10)
    || '5. Ball oʻsishi: ';
  if coalesce((g ->> 'n')::int, 0) = 0 then
    t := t || 'maʼlumot yetarli emas (2+ toʻliq R/L mock ishlagan oʻquvchi yoʻq)';
  else
    t := t || '<b>' || case when (g ->> 'avg')::numeric > 0 then '+' else '' end || (g ->> 'avg') || ' /75</b>'
      || ' (' || (g ->> 'n') || ' oʻquvchi, ' || (g ->> 'up') || ' tasi oʻsdi)'
      || case when coalesce((gp ->> 'n')::int, 0) > 0
              then chr(10) || '    ' || p_label || ': ' || case when (gp ->> 'avg')::numeric > 0 then '+' else '' end || (gp ->> 'avg') || ' (' || (gp ->> 'n') || ' oʻquvchi)'
              else '' end;
  end if;
  return t;
end $$;

-- the message text (also handy to preview: select public.kpi_text();)
create or replace function public.kpi_text() returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  t1 timestamptz := now(); t0 timestamptz := tz_today(); w0 timestamptz := tz_today() - interval '6 days';
begin
  return '📊 <b>5 ta raqam</b> · ' || to_char(t1 at time zone 'Asia/Tashkent', 'DD.MM.YYYY HH24:MI') || chr(10) || chr(10)
    || kpi_block('Bugun', 'kecha', kpi_calc(t0, t1), kpi_calc(t0 - interval '1 day', t1 - interval '1 day')) || chr(10) || chr(10)
    || kpi_block('Oxirgi 7 kun', 'oldingi 7 kun', kpi_calc(w0, t1), kpi_calc(w0 - interval '7 days', t1 - interval '7 days')) || chr(10) || chr(10)
    || '<i>Kecha va oldingi 7 kun shu soatgacha olingan. Toʻlov = tasdiqlangan cheklar. Batafsil: admin → Statistika.</i>';
end $$;

-- sends the message through the admin bot (token + chat in private_cfg). No settings yet -> does nothing.
create or replace function public.kpi_send() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text;
begin
  select v into tok from private_cfg where k = 'kpi_bot_token';
  select v into chat from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' or coalesce(chat, '') !~ '^-?[0-9]{3,20}$' then
    return 'skip: run keys_DO_NOT_SHARE_kpi_1216.sql first';
  end if;
  perform net.http_post(
    url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body := jsonb_build_object('chat_id', chat, 'text', kpi_text(), 'parse_mode', 'HTML', 'disable_web_page_preview', true),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return 'queued';
end $$;

-- every day 21:55 Tashkent = 16:55 UTC (pg_cron runs in UTC)
select cron.unschedule(jobid) from cron.job where jobname = 'cp-kpi';
select cron.schedule('cp-kpi', '55 16 * * *', 'select public.kpi_send()');

-- ---------- permissions ----------
revoke all on function public.kpi_rl75(int, int), public.kpi_calc(timestamptz, timestamptz), public.kpi_num(numeric),
  public.kpi_cmp(text, numeric, numeric, boolean), public.kpi_block(text, text, jsonb, jsonb), public.kpi_text(), public.kpi_send(),
  public.admin_kpi(text, int) from public, anon, authenticated;
grant execute on function public.admin_kpi(text, int) to anon, authenticated;   -- the admin page; the password is checked inside

-- ---------- checks (optional, run separately) ----------
-- preview tonight's message without sending:   select public.kpi_text();
-- send it now (test):                           select public.kpi_send();
-- did Telegram accept it? (a few seconds later): select status_code, left(content, 200) from net._http_response order by id desc limit 3;
-- the job:                                      select jobname, schedule from cron.job where jobname = 'cp-kpi';

select 'ok: 5 ta raqam (admin_kpi + 21:55 kpi_send)' as result;
