-- CEFRprep: ONE automatic bot reminder per student per day + silent Telegram login (2026-12-15).
-- Run in the CEFRprep Supabase project: SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- Run AFTER grow_features.sql, growth_funnel.sql, bitta_bot.sql, security_fix_1214.sql and fix_1214b.sql (it only ADDS things).
-- Then redeploy the Edge Function "student-bot" from CEFRprep_student-bot.ts (2026-12-15 version).
-- Until this file is run, the new bot behaves exactly like the old one (both new calls fall back safely).
--
-- 1. nudge_day + nudge_claim(items): before every automatic reminder (19:00 "Bugungi 20 daqiqa", monthly plan tasks / plan end,
--    21:00 streak, 10:00 exam countdown, 19:00 web push, first-test nudge 1 h after sign-up) the bot asks the database.
--    The answer is true only for the FIRST reminder of the Tashkent day for that student; every later one that day is skipped.
--    Not counted (never asked, never blocked): feedback results, payment messages, admin broadcasts, password codes,
--    replies to the student's own commands (/start, /bugun, /on ...).
--    Atomic: the student rows are locked (advisory locks, always in the same order) so two ticks at the same minute
--    (the hourly plan tick and the hourly grow tick both run at :00) can never both send.
-- 2. tg_find(uid): like tg_login but it NEVER creates an account. The site calls it silently when the Telegram mini app
--    opens with nobody logged in: a linked student is logged in with no password; anyone else sees the normal sign-up.
-- Nothing here is callable from the web: both functions are for the bot (service role) only.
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

-- ---------- 1. one reminder a day ----------
create table if not exists public.nudge_day (
  student_id uuid primary key references public.students(id) on delete cascade,
  day date not null,
  kind text,
  at timestamptz not null default now()
);
alter table public.nudge_day enable row level security;   -- no policies: not readable from the web
revoke all on table public.nudge_day from public, anon, authenticated;

-- the student ids behind one item {sid} or {chat}: the account itself, or every account linked to that Telegram chat
create or replace function public.nudge_ids(it jsonb) returns setof uuid
language sql stable security definer set search_path = public, extensions as $$
  select s.id from students s
   where (it ->> 'sid') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
     and s.id = (it ->> 'sid')::uuid
  union
  select s.id from students s
   where coalesce(it ->> 'sid', '') = '' and nullif(it ->> 'chat', '') is not null and s.tg_chat = it ->> 'chat'
  union
  select g.student_id from study_goal g
   where coalesce(it ->> 'sid', '') = '' and nullif(it ->> 'chat', '') is not null and g.chat = it ->> 'chat';
$$;

-- p_items: [{"sid": uuid?, "chat": text?, "kind": text}, ...]  ->  [true/false, ...] in the same order
create or replace function public.nudge_claim(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d date := (now() at time zone 'Asia/Tashkent')::date;
  r record; ids uuid[]; ok boolean; res jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  if jsonb_array_length(p_items) > 5000 then raise exception 'too many items'; end if;
  -- lock every student of this batch first, in one fixed order (no deadlock with a parallel tick)
  perform pg_advisory_xact_lock(k) from (
    select distinct hashtextextended('nudge:' || x::text, 0) k
      from jsonb_array_elements(p_items) e, lateral nudge_ids(e.value) x
     order by 1) z;
  for r in select e.value it, e.ord from jsonb_array_elements(p_items) with ordinality e(value, ord) order by e.ord loop
    select array_agg(x) into ids from nudge_ids(r.it) x;
    if ids is null then
      ok := true;   -- unknown chat (not linked to any account): nothing to count, keep the old behaviour
    else
      ok := not exists (select 1 from nudge_day n where n.student_id = any(ids) and n.day >= d);
      if ok then
        insert into nudge_day (student_id, day, kind, at)
        select x, d, left(coalesce(r.it ->> 'kind', ''), 20), now() from unnest(ids) x
        on conflict (student_id) do update set day = excluded.day, kind = excluded.kind, at = excluded.at;
      end if;
    end if;
    res := res || to_jsonb(ok);
  end loop;
  return res;
end $$;

-- ---------- 2. silent Telegram login (find only, never create) ----------
create or replace function public.tg_find(p_uid text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then raise exception 'bad user'; end if;
  select * into s from students where tg_uid = p_uid;
  if s.id is null then
    -- linked to the bot before (the bot chat id of a private chat = the Telegram user id): remember the Telegram id
    select * into s from students where tg_chat = p_uid order by last_seen desc nulls last, created_at desc limit 1;
    if s.id is not null then update students set tg_uid = p_uid where id = s.id returning * into s; end if;
  end if;
  if s.id is null then return null; end if;
  return st_out(s, false) || jsonb_build_object('tg', true);
end $$;

-- ---------- permissions: bot (service role) only ----------
revoke all on function public.nudge_ids(jsonb), public.nudge_claim(jsonb), public.tg_find(text) from public, anon, authenticated;
grant execute on function public.nudge_claim(jsonb), public.tg_find(text) to service_role;

-- ---------- checks (optional, run separately) ----------
-- who got today's reminder and which kind:
--   select kind, count(*) from nudge_day where day = (now() at time zone 'Asia/Tashkent')::date group by 1 order by 2 desc;
-- nobody got two (must return 0 rows; one row per student by design):
--   select student_id, count(*) from nudge_day group by 1 having count(*) > 1;

select 'ok: one reminder a day + silent Telegram login' as result;
