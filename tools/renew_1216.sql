-- CEFRprep: Premium renewal reminder (2026-12-16). ~3 days before a student's Premium ends, the student bot sends ONE
-- friendly Telegram message: the end date, what the student did during this Premium period (their own numbers),
-- and a button to the Premium page. No prices in the message.
--
-- Where to run: Supabase (CEFRprep project) -> SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- Run AFTER grow_features.sql (app_grow key, grow_key_ok), growth_funnel.sql, security_fix_1214.sql, fix_1214b.sql and
-- one_nudge_1215.sql (one automatic message a day). It only ADDS things.
-- Then redeploy the Edge Function "student-bot" from CEFRprep_student-bot.txt (2026-12-16 version, route {renew}).
-- Order does not matter much: before the redeploy the old bot answers {renew} with "bad request" and nothing is sent;
-- the reminder is then simply sent on one of the next days (see "window").
--
-- Who gets it (renew_cands):
--   * premium_until is in the future and its Tashkent date is 1..3 days after today (window: the 12:00 daily tick sends on
--     day -3; if that day's one-message slot was already used, or sending failed, it tries again on day -2 and day -1),
--   * a linked Telegram chat (students.tg_chat) and reminders not switched off (/stop -> students.remind = false),
--   * not a centre-group student who keeps Premium anyway (app_pay.group_free for non-web groups),
--   * no receipt already waiting for the admin (pay_requests status 'new'),
--   * not yet sent for THIS Premium period: renew_sent(student_id, until). A renewal changes premium_until, so the next
--     period gets its own single message; the same period never gets two.
-- "Current Premium period" for the numbers = premium_until minus the days of the student's last confirmed payment
-- (30 days if there is none, e.g. Premium given by hand), never before the sign-up date.
-- One automatic message a day: the bot asks nudge_claim (kind 'renew'). If the slot is taken (or Telegram fails for a
-- reason other than "blocked"), the bot calls renew_undo and tomorrow's tick tries again while 1+ day remains.
-- Nothing here is callable from the web: renew_due / renew_undo are for the bot (service role) only.

create table if not exists public.renew_sent (
  student_id uuid not null references public.students(id) on delete cascade,
  until timestamptz not null,
  at timestamptz not null default now(),
  primary key (student_id, until)
);
alter table public.renew_sent enable row level security;   -- no policies: not readable from the web
revoke all on table public.renew_sent from public, anon, authenticated;

-- raw Reading/Listening score -> 0–75 (same curve as brand/prep.js rl75); also created by kpi_1216.sql, identical body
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

-- students to remind today
create or replace function public.renew_cands()
returns table (sid uuid, name text, chat text, until timestamptz, days_left int, created_at timestamptz)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.name, s.tg_chat, s.premium_until,
         ((s.premium_until at time zone 'Asia/Tashkent')::date - (now() at time zone 'Asia/Tashkent')::date)::int, s.created_at
    from students s left join groups g on g.id = s.group_id
   where s.premium_until > now()
     and ((s.premium_until at time zone 'Asia/Tashkent')::date - (now() at time zone 'Asia/Tashkent')::date) between 1 and 3
     and nullif(s.tg_chat, '') is not null
     and coalesce(s.remind, true)
     and not (coalesce((select group_free from app_pay where id = 1), false) and not coalesce(g.is_web, true))
     and not exists (select 1 from pay_requests p where p.student_id = s.id and p.status = 'new')
     and not exists (select 1 from renew_sent r where r.student_id = s.id and r.until = s.premium_until)
$$;

-- one student's own numbers between p_from and now
create or replace function public.renew_stats(p_sid uuid, p_from timestamptz) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with
  rm as (select kpi_rl75(correct, total) sc, created_at from reading_attempts where student_id = p_sid and mode = 'mock' and created_at >= p_from),
  lm as (select kpi_rl75(correct, total) sc, created_at from listening_attempts where student_id = p_sid and mode = 'mock' and created_at >= p_from),
  days as (
    select (created_at at time zone 'Asia/Tashkent')::date d from reading_attempts where student_id = p_sid and created_at >= p_from
    union select (created_at at time zone 'Asia/Tashkent')::date from listening_attempts where student_id = p_sid and created_at >= p_from
    union select (created_at at time zone 'Asia/Tashkent')::date from writing_attempts where student_id = p_sid and created_at >= p_from
    union select (created_at at time zone 'Asia/Tashkent')::date from practice_fb where student_id = p_sid and created_at >= p_from
    union select (created_at at time zone 'Asia/Tashkent')::date from activity where student_id = p_sid and created_at >= p_from and kind <> 'carry')
  select jsonb_build_object(
    'r', jsonb_build_object('n', (select count(*) from reading_attempts where student_id = p_sid and created_at >= p_from),
           'm', (select count(*) from rm), 'first', (select sc from rm order by created_at limit 1),
           'last', (select sc from rm order by created_at desc limit 1), 'best', (select max(sc) from rm)),
    'l', jsonb_build_object('n', (select count(*) from listening_attempts where student_id = p_sid and created_at >= p_from),
           'm', (select count(*) from lm), 'first', (select sc from lm order by created_at limit 1),
           'last', (select sc from lm order by created_at desc limit 1), 'best', (select max(sc) from lm)),
    'w', jsonb_build_object('n', (select count(*) from writing_attempts where student_id = p_sid and created_at >= p_from),
           'fb', (select count(*) from writing_attempts where student_id = p_sid and created_at >= p_from and fb is not null)),
    's', jsonb_build_object('n', (select count(*) from practice_fb where student_id = p_sid and created_at >= p_from)
           + (select count(*) from attempts a where a.created_at >= p_from and a.data ->> 'sid' = p_sid::text)),
    'days', (select count(*) from days));
$$;

-- bot side ({renew} from renew_fire): the list to send. Each row is marked in renew_sent in the same statement, so two
-- parallel calls can never send twice; the bot gives back the ones it could not send (renew_undo).
create or replace function public.renew_due(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare L jsonb;
begin
  perform grow_key_ok(p_key);
  with c as (select * from renew_cands() limit 300),
       ins as (insert into renew_sent (student_id, until) select c.sid, c.until from c
               on conflict (student_id, until) do nothing returning student_id, until),
       x as (select c.*, greatest(c.created_at, c.until - make_interval(days => coalesce(
                (select p.days from pay_requests p where p.student_id = c.sid and p.status = 'ok' and p.days > 0
                  order by p.decided_at desc nulls last, p.id desc limit 1), 30))) since
               from c join ins on ins.student_id = c.sid and ins.until = c.until)
  select coalesce(jsonb_agg(jsonb_build_object('sid', x.sid, 'name', x.name, 'chat', x.chat, 'until', x.until,
           'days_left', x.days_left, 'since', x.since, 'st', renew_stats(x.sid, x.since)) order by x.until), '[]'::jsonb)
    into L from x;
  return jsonb_build_object('site', (select site_url from app_fb where id = 1), 'list', L);
end $$;

-- bot side: these were NOT sent (one-message-a-day slot taken, or Telegram failed): allow tomorrow's tick to retry.
-- p_items: [{"sid": uuid, "until": timestamptz}, ...] exactly as renew_due returned them.
create or replace function public.renew_undo(p_key text, p_items jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  perform grow_key_ok(p_key);
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  if jsonb_array_length(p_items) > 1000 then raise exception 'too many items'; end if;
  delete from renew_sent r using jsonb_array_elements(p_items) e
   where (e.value ->> 'sid') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and (e.value ->> 'until') ~ '^\d{4}-\d\d-\d\d[T ]'
     and r.student_id = (e.value ->> 'sid')::uuid and r.until = (e.value ->> 'until')::timestamptz;
  get diagnostics n = row_count;
  return n;
end $$;

-- every day 12:00 Tashkent (07:00 UTC); calls the student bot only when someone is due (same pattern as nudge_fire)
create or replace function public.renew_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from renew_cands()) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('renew', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-renew';
select cron.schedule('cp-renew', '0 7 * * *', 'select public.renew_fire()');

-- ---------- permissions: bot (service role) only ----------
revoke all on function public.kpi_rl75(int, int), public.renew_cands(), public.renew_stats(uuid, timestamptz),
  public.renew_due(text), public.renew_undo(text, jsonb), public.renew_fire() from public, anon, authenticated;
grant execute on function public.renew_due(text), public.renew_undo(text, jsonb) to service_role;

-- ---------- checks (optional, run separately) ----------
-- who would get it today:            select sid, name, until, days_left from public.renew_cands();
-- sent so far:                       select count(*), max(at) from public.renew_sent;
-- the job:                           select jobname, schedule from cron.job where jobname = 'cp-renew';

select 'ok: Premium renewal reminder (renew_due + cp-renew 12:00)' as result;
