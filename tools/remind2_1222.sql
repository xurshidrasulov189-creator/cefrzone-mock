-- CEFRprep: TWO personal bot messages a day (08:00 and 20:00 Tashkent) + the Sunday evening weekly result (2026-12-22).
-- Where to run: Supabase (CEFRprep project) -> SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- Then redeploy the Edge Function "student-bot" from CEFRprep_student-bot.txt (2026-12-22b version). The order does not matter:
--   * SQL first, old bot: the old bot answers {remind2} with "bad request" and keeps its own 19:00 reminder.
--   * new bot first, no SQL: the new bot keeps the old 19:00 reminder until this file is run.
--
-- Replaces the rule "one automatic message a day" (one_nudge_1215.sql) by "at most two": one before 15:00 (slot m), one after (slot e).
--   bot_slot       one row per student, day and slot: every automatic sender (monthly plan, renewal, first-test nudge, the two new
--                  messages) must take the slot first, so nobody can ever get three.
--   nudge_claim    same name and answer as before, now claims the slot of the current half of the day.
--   rem2_due       the list for this slot with every student's own numbers (streak, XP, weakest part, exam date ...), already claimed.
--   rem2_done      which text went out (so texts do not repeat), who blocked the bot, which sends must be tried again.
--   rem2_fire      cron 'cp-rem2' every 10 minutes from 08:00 to 08:50 and from 20:00 to 20:50; calls the bot only when somebody waits.
-- Who gets what:
--   * everyone with a linked Telegram chat and reminders on (/stop turns them off, /ertalab and /kechqurun keep only one);
--   * students with an active monthly plan get the plan's tasks at their own hour IN PLACE of the message of that half of the day;
--   * on a day when the Premium renewal reminder (12:00, else 18:00) is due it takes the place of one of the two;
--   * Sunday 20:00 = the weekly result; for students whose plan hour is in the evening the Sunday morning message is dropped instead.
-- Nothing here is callable from the web: the functions are for the bot (service role) only.
-- >>> OLD-FILE-GUARD (2026-12-24; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u yangi tuzatishlarni eskisiga qaytaradi.
--     Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. A later file has newer versions of its functions: on such a database it stops at once and changes nothing.
do $guard$
begin
  if to_regprocedure('public.attempt_clean(text, jsonb)') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD
do $$ begin
  if to_regprocedure('public.nudge_claim(jsonb)') is null or to_regprocedure('public.st_streak(uuid)') is null
     or to_regprocedure('public.grow_key_ok(text)') is null or to_regclass('public.student_state') is null then
    raise exception 'Avval tools/pending_all.sql ni ishga tushiring (CEFRprep loyihasida)';
  end if;
end $$;

alter table public.students add column if not exists remind_slot text;       -- null = both, 'm' = only morning, 'e' = only evening
alter table public.students add column if not exists tg_bad timestamptz;     -- the bot could not write to this chat (blocked / never started)

create table if not exists public.bot_slot (
  student_id uuid not null references public.students(id) on delete cascade,
  day date not null,
  slot text not null check (slot in ('m', 'e')),
  kind text,
  tpl text,
  at timestamptz not null default now(),
  primary key (student_id, day, slot)
);
alter table public.bot_slot enable row level security;   -- no policies: not readable from the web
revoke all on table public.bot_slot from public, anon, authenticated;

-- ---------- 1. at most one automatic message per half of the day ----------
create or replace function public.nudge_claim(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d date := (now() at time zone 'Asia/Tashkent')::date;
  sl text := case when extract(hour from now() at time zone 'Asia/Tashkent') < 15 then 'm' else 'e' end;
  r record; ids uuid[]; ok boolean; n int; res jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  if jsonb_array_length(p_items) > 5000 then raise exception 'too many items'; end if;
  perform pg_advisory_xact_lock(k) from (
    select distinct hashtextextended('nudge:' || x::text, 0) k
      from jsonb_array_elements(p_items) e, lateral nudge_ids(e.value) x
     order by 1) z;
  for r in select e.value it, e.ord from jsonb_array_elements(p_items) with ordinality e(value, ord) order by e.ord loop
    select array_agg(x) into ids from nudge_ids(r.it) x;
    if ids is null then ok := true;
    else
      ok := not exists (select 1 from bot_slot n where n.student_id = any(ids) and n.day = d and n.slot = sl);
      if ok then
        insert into bot_slot (student_id, day, slot, kind)
        select x, d, sl, left(coalesce(r.it ->> 'kind', ''), 20) from unnest(ids) x on conflict do nothing;
        get diagnostics n = row_count; ok := n = cardinality(ids);   -- rem2_due may have taken the slot in the same second
      end if;
    end if;
    res := res || to_jsonb(ok);
  end loop;
  return res;
end $$;

-- ---------- 2. who has an active monthly plan, and in which half of the day it writes ----------
create or replace function public.rem2_plan_slot(p_sid uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case when g.hour < 15 then 'm' else 'e' end
    from study_goal g join students s on s.id = g.student_id
   where g.student_id = p_sid and g.remind and rd_premium(s) and g.start <= tz_date()
     and tz_date() - g.start + 1 <= case when jsonb_typeof(g.plan -> 'days') = 'array' then jsonb_array_length(g.plan -> 'days') + 1 else 0 end;   -- + 1: the day of the "plan finished" message
$$;

-- ---------- 3. one student's own numbers ----------
-- student_state is written by the student's phone, so its shape is never trusted: a strange value gives empty numbers for
-- this one student and never stops the others.
create or replace function public.rem2_state(p_sid uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare dn int := tz_date() - date '1970-01-01'; wk int := extract(isodow from tz_date())::int - 1;
  xp int; xpw int; mist int; wrd int; weak jsonb;
begin
  begin
    select least(greatest((v ->> 'xp')::numeric, 0), 9999999)::int,
           (select coalesce(sum(least(greatest(e.value::text::numeric, 0), 5000)), 0)::int
              from jsonb_each(case when jsonb_typeof(v -> 'log') = 'object' then v -> 'log' else '{}' end) e
             where e.key ~ '^\d{4,6}$' and e.key::int between dn - wk and dn)
      into xp, xpw from student_state where student_id = p_sid and k = 'gx';
  exception when others then xp := null; xpw := null; end;
  begin
    select count(*)::int into mist from student_state, jsonb_each(case when jsonb_typeof(v -> 'items') = 'object' then v -> 'items' else '{}' end) e
     where student_id = p_sid and k = 'mbook' and (e.value ->> 'due')::numeric <= dn;
  exception when others then mist := 0; end;
  begin
    select count(*)::int into wrd
      from student_state w cross join lateral (select e x from jsonb_array_elements(case when jsonb_typeof(w.v) = 'array' then w.v else '[]' end) e limit 300) y  -- the cap keeps a huge list from slowing the whole batch
      left join student_state r on r.student_id = p_sid and r.k = 'srs'
     where w.student_id = p_sid and w.k = 'rdwords' and x ->> 'id' is not null
       and coalesce((r.v -> (x ->> 'id') ->> 1)::numeric, dn) <= dn;
  exception when others then wrd := 0; end;
  -- weakest part = most questions lost over the last 3 tries of each part (same idea as the site, brand/ux.js weakest())
  begin
    with a as (
      select x.e ->> 's' s, p.key::int p, (p.value ->> 0)::numeric c, (p.value ->> 1)::numeric n,
             row_number() over (partition by x.e ->> 's', p.key order by x.o desc) rn
        from student_state st cross join lateral jsonb_array_elements(case when jsonb_typeof(st.v) = 'array' then st.v else '[]' end) with ordinality x(e, o)
        cross join lateral jsonb_each(case when jsonb_typeof(x.e -> 'P') = 'object' then x.e -> 'P' else '{}' end) p
       where st.student_id = p_sid and st.k = 'patt' and x.e ->> 's' in ('r', 'l') and p.key ~ '^[1-6]$'),
    b as (select s, p, sum(c) c, sum(n) n, count(*) k from a where rn <= 3 and n > 0 and c between 0 and n group by s, p)
    select jsonb_build_object('s', s, 'p', p, 'c', c, 'n', n) into weak from b where c < n order by (n - c) / k desc, s desc, p limit 1;
  exception when others then weak := null; end;
  if weak is null then
    with a as (
      select 'r' s, part p, correct c, total n, row_number() over (partition by part order by created_at desc) rn
        from reading_attempts where student_id = p_sid and mode = 'part' and part between 1 and 5 and total > 0
      union all
      select 'l', part, correct, total, row_number() over (partition by part order by created_at desc)
        from listening_attempts where student_id = p_sid and mode = 'part' and part between 1 and 6 and total > 0),
    b as (select s, p, sum(c) c, sum(n) n, count(*) k from a where rn <= 3 group by s, p)
    select jsonb_build_object('s', s, 'p', p, 'c', c, 'n', n) into weak from b where c < n order by (n - c)::numeric / k desc, s desc, p limit 1;
  end if;
  return jsonb_build_object('xp', xp, 'xpw', xpw, 'mist', coalesce(mist, 0), 'words', coalesce(wrd, 0), 'weak', weak);
end $$;

-- a date typed on the student's side: a wrong one (30 February) is simply no date
create or replace function public.rem2_date(p text) returns date
language plpgsql stable set search_path = public, extensions as $$
begin
  if p !~ '^\d{4}-\d\d-\d\d$' then return null; end if; return p::date;
exception when others then return null; end $$;

-- the week Monday 00:00 .. now against the week before it
create or replace function public.rem2_week(p_sid uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with w as (select tz_today() - (extract(isodow from tz_date())::int - 1) * interval '1 day' t0),
  q as (
    select created_at, correct c, total n from reading_attempts where student_id = p_sid
    union all select created_at, correct, total from listening_attempts where student_id = p_sid),
  z as (select case when created_at >= t0 then 1 else 0 end cur, count(*) k, sum(c) c, sum(n) n
          from q, w where created_at >= t0 - interval '7 days' group by 1)
  select jsonb_build_object(
    'days', (select count(distinct (a.created_at at time zone 'Asia/Tashkent')::date) from activity a, w where a.student_id = p_sid and a.created_at >= t0),
    'days0', (select count(distinct (a.created_at at time zone 'Asia/Tashkent')::date) from activity a, w
               where a.student_id = p_sid and a.created_at >= t0 - interval '7 days' and a.created_at < t0),
    'rl', coalesce((select k from z where cur = 1), 0), 'c', (select c from z where cur = 1), 'n', (select n from z where cur = 1),
    'c0', (select c from z where cur = 0), 'n0', (select n from z where cur = 0),
    'w', (select count(*) from writing_attempts x, w where x.student_id = p_sid and x.created_at >= t0),
    's', (select count(*) from practice_fb x, w where x.student_id = p_sid and x.created_at >= t0));
$$;

-- ---------- 4. who waits for a message in this slot ----------
create or replace function public.rem2_cands(p_slot text) returns table (sid uuid, chat text, claim text)
language plpgsql stable security definer set search_path = public, extensions as $$
declare sun boolean := extract(isodow from tz_date()) = 7;
begin
  return query
  with s0 as (
    -- several accounts can share one Telegram chat (tg_chat): only the one used last gets the message
    select distinct on (s.tg_chat) s.id, s.tg_chat, s.remind_slot, rem2_plan_slot(s.id) ps
      from students s
     where nullif(s.tg_chat, '') is not null and s.remind
       and (s.tg_bad is null or s.tg_bad < now() - interval '7 days')
       and s.created_at < now() - interval '1 hour'
     order by s.tg_chat, s.last_seen desc nulls last, s.created_at desc),
  c as (
    select s0.id, s0.tg_chat,
           case when p_slot = 'e' and sun and s0.ps = 'e' then 'm' else p_slot end cl
      from s0
     where (s0.ps is null or s0.remind_slot is null)   -- "only one a day" + a monthly plan = only the plan's own message
       and case
       when p_slot = 'm' then coalesce(s0.remind_slot, 'm') = 'm' and s0.ps is distinct from 'm' and not (sun and s0.ps is not distinct from 'e')
       else coalesce(s0.remind_slot, 'e') = 'e' and (s0.ps is distinct from 'e' or sun) end)
  select c.id, c.tg_chat, c.cl from c
   where not exists (select 1 from bot_slot b join students o on o.id = b.student_id
                      where o.tg_chat = c.tg_chat and b.day = tz_date() and b.slot = c.cl)
     and not (p_slot = 'm' and exists (select 1 from renew_cands() r where r.sid = c.id));
end $$;

-- bot side: up to p_limit students of this slot, each already claimed (two parallel calls can never send twice)
create or replace function public.rem2_due(p_key text, p_limit int default 60) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h int := extract(hour from now() at time zone 'Asia/Tashkent'); sl text; sun boolean := extract(isodow from tz_date()) = 7; L jsonb;
begin
  perform grow_key_ok(p_key);
  sl := case when h between 7 and 11 then 'm' when h between 19 and 22 then 'e' end;
  if sl is null then return jsonb_build_object('slot', null, 'list', '[]'::jsonb); end if;
  with c as materialized (select * from rem2_cands(sl) limit least(greatest(coalesce(p_limit, 60), 1), 200)),
  ins as (insert into bot_slot (student_id, day, slot, kind)
          select c.sid, tz_date(), c.claim, case when sl = 'e' and sun then 'week' else 'daily' end from c
          on conflict do nothing returning student_id, slot),
  x as (select s.id, s.name, s.tg_chat, s.exam_date, rd_premium(s) prem, c.claim from c join ins on ins.student_id = c.sid join students s on s.id = c.sid)
  select coalesce(jsonb_agg(jsonb_build_object(
      'sid', x.id, 'chat', x.tg_chat, 'claim', x.claim, 'name', split_part(x.name, ' ', 1),
      'prem', x.prem, 'tried', st_tried(x.id), 'streak', st_streak(x.id),
      'today', exists (select 1 from activity a where a.student_id = x.id and a.created_at >= tz_today()),
      'gap', (select tz_date() - max((a.created_at at time zone 'Asia/Tashkent')::date) from activity a where a.student_id = x.id and a.kind <> 'carry'),
      'plan', rem2_plan_slot(x.id) is not null,
      'exam', coalesce(x.exam_date, (select rem2_date(g.answers ->> 'exam') from study_goal g where g.student_id = x.id)) - tz_date(),
      'st', rem2_state(x.id),
      'wk', case when sl = 'e' and sun then rem2_week(x.id) end,
      'used', (select coalesce(jsonb_agg(b.tpl order by b.at desc), '[]'::jsonb) from bot_slot b
                where b.student_id = x.id and b.tpl is not null and b.at > now() - interval '40 days')))
    , '[]'::jsonb) into L from x;
  return jsonb_build_object('slot', sl, 'sun', sun, 'day', tz_date() - date '1970-01-01',
    'site', (select site_url from app_fb where id = 1), 'list', L);
end $$;

-- bot side: p_items [{"sid", "slot", "tpl"}] sent · {"bad": true} the bot cannot write to this chat · {"retry": true} try again
create or replace function public.rem2_done(p_key text, p_items jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare e jsonb; id0 uuid; n int := 0;
begin
  perform grow_key_ok(p_key);
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  for e in select value from jsonb_array_elements(p_items) loop
    id0 := (e ->> 'sid')::uuid;
    if (e ->> 'retry')::boolean then
      delete from bot_slot where student_id = id0 and day = tz_date() and slot = e ->> 'slot' and tpl is null;
    elsif (e ->> 'bad')::boolean then
      update students set tg_bad = now() where id = id0;
    else
      update bot_slot set tpl = left(e ->> 'tpl', 12) where student_id = id0 and day = tz_date() and slot = e ->> 'slot'; n := n + 1;
      update students set tg_bad = null where id = id0 and tg_bad is not null;
    end if;
  end loop;
  return n;
end $$;

-- the new bot asks: is this file run? (then its old 19:00 reminder, 21:00 streak and 10:00 exam messages stay silent)
create or replace function public.rem2_on() returns boolean
language sql stable security definer set search_path = public, extensions as $$ select true $$;

-- the student wrote to the bot, so it can write to them again; p_slot: 'm' / 'e' one message a day, 'both', null = leave as it is
create or replace function public.rem2_chat(p_chat text, p_slot text default null) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  update students set tg_bad = null,
         remind_slot = case when p_slot in ('m', 'e') then p_slot when p_slot = 'both' then null else remind_slot end,
         remind = case when p_slot in ('m', 'e', 'both') then true else remind end
   where tg_chat = p_chat and coalesce(p_chat, '') <> '';
  get diagnostics n = row_count; return n;
end $$;

-- the mini app is open and the student allowed messages: connect this Telegram to the logged-in account.
-- p_uid comes from Telegram's signed initData (checked by the bot), p_sid + p_pin from the login on the page.
-- Never moves an account from one Telegram to another and never takes a Telegram that already has an account.
create or replace function public.rem2_link(p_sid uuid, p_pin text, p_uid text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then raise exception 'bad user'; end if;
  s := st_check(p_sid, p_pin);
  if s.tg_chat = p_uid then
    update students set tg_bad = null where id = s.id and tg_bad is not null;
    return jsonb_build_object('ok', true);
  end if;
  if nullif(s.tg_chat, '') is not null or (s.tg_uid is not null and s.tg_uid <> p_uid) or exists (select 1 from students where (tg_chat = p_uid or tg_uid = p_uid) and id <> s.id) then
    return jsonb_build_object('ok', false);
  end if;
  update students set tg_chat = p_uid, tg_bad = null where id = s.id;
  return jsonb_build_object('ok', true, 'new', true, 'name', s.name);
end $$;

-- ---------- 5. schedule (UTC): 03:00 = 08:00 Tashkent, 15:00 = 20:00 Tashkent ----------
create or replace function public.rem2_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from rem2_cands(case when extract(hour from now() at time zone 'Asia/Tashkent') < 15 then 'm' else 'e' end)) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('remind2', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-rem2';
select cron.schedule('cp-rem2', '*/10 3,15 * * *', 'select public.rem2_fire()');

-- the "first test" nudge ~1 h after sign-up: not at night any more (it would also use up the next morning's message)
create or replace function public.nudge_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if extract(hour from now() at time zone 'Asia/Tashkent') not between 8 and 22 then return; end if;
  if not exists (select 1 from nudge_cands()) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('nudge', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

delete from public.bot_slot where day < current_date - 60;

-- the Premium renewal reminder tries at 12:00 and again at 18:00: a student whose monthly plan writes in the morning had no free
-- slot at 12:00 and never got it (renew_sent still allows only one per Premium period)
select cron.unschedule(jobid) from cron.job where jobname = 'cp-renew';
select cron.schedule('cp-renew', '0 7,13 * * *', 'select public.renew_fire()');

-- the monthly plan's hourly list: same as bitta_bot.sql, but one plan with a broken shape cannot stop everybody's messages
create or replace function public.goal_due(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h int := extract(hour from now() at time zone 'Asia/Tashkent');
begin
  if p_key is null or p_key is distinct from (select key from app_plan where id = 1) then raise exception 'bad key'; end if;
  return jsonb_build_object('site', (select site_url from app_fb where id = 1), 'list', coalesce((
    select jsonb_agg(goal_day(g, x.n) || jsonb_build_object('kind', case when x.n > x.len then 'end' else 'day' end))
      from (select student_id, tz_date() - start + 1 n, jsonb_array_length(case when jsonb_typeof(plan -> 'days') = 'array' then plan -> 'days' else '[]' end) len
              from study_goal where remind and hour = h and start <= tz_date()) x
      join study_goal g on g.student_id = x.student_id join students s on s.id = g.student_id
     where x.len > 0 and x.n <= x.len + 1 and goal_chat(g) is not null and rd_premium(s)), '[]'::jsonb));
end $$;

-- ---------- permissions: bot (service role) only ----------
revoke all on function public.nudge_claim(jsonb), public.rem2_plan_slot(uuid), public.rem2_state(uuid), public.rem2_date(text), public.rem2_week(uuid),
  public.rem2_cands(text), public.rem2_due(text, int), public.rem2_done(text, jsonb), public.rem2_on(), public.rem2_chat(text, text),
  public.rem2_link(uuid, text, text), public.rem2_fire(), public.nudge_fire(), public.goal_due(text) from public, anon, authenticated;
grant execute on function public.nudge_claim(jsonb), public.rem2_due(text, int), public.rem2_done(text, jsonb), public.rem2_on(),
  public.rem2_chat(text, text), public.rem2_link(uuid, text, text), public.goal_due(text) to service_role;

-- ---------- how it goes (optional, run separately) ----------
-- sent per day and slot, and how many of those students practised within 4 hours after the message:
--   select b.day, b.slot, count(*) sent, count(*) filter (where exists (select 1 from activity a where a.student_id = b.student_id
--     and a.created_at between b.at and b.at + interval '4 hours')) practised
--   from bot_slot b where b.tpl is not null group by 1, 2 order by 1 desc, 2;

select 'ok: ikki mahal shaxsiy eslatma (08:00 va 20:00)' as result,
       (select count(*) from public.students where nullif(tg_chat, '') is not null and remind) as bot_yozadigan_oquvchilar,
       (select count(*) from public.students where nullif(tg_chat, '') is null) as telegram_ulanmagan;
