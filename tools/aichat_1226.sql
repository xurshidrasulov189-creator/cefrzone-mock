-- =====================================================================
-- aichat_1226.sql (2026-12-26): the AI study chat (view #aichat, Edge Function "study-chat").
-- Idempotent. Part of tools/pending_all.sql (run that file, not this one). Site: brand/aichat.js, admin card on the Marketing tab.
--
--   aichat_cfg      one row: on/off and the limits. OFF until the admin switches it on, so nobody meets a chat without a server
--   aichat_ok       who has read the note and confirmed being 13 or older
--   aichat_log      one row per question: time, result, reason of a refusal. NEVER the text
--   aichat_reports  an answer the student sent to the admin as wrong or bad (the only place where a text is stored, 180 days)
--
-- Limits are counted here under one lock, so many quick requests cannot pass them:
--   a student: free_day / prem_day questions a day (a failed one is given back) and 6 a minute;
--   everybody together: day_all a day and month_all a month (failed ones count too, because they may have cost money).
-- The key of the AI service is only a secret of the Edge Function. The Writing/Speaking feedback uses another service and other limits.
-- =====================================================================

create table if not exists public.aichat_cfg (
  id int primary key default 1 check (id = 1),
  on_ boolean not null default false,
  free_day int not null default 10 check (free_day between 0 and 100),
  prem_day int not null default 40 check (prem_day between 0 and 200),
  day_all int not null default 500 check (day_all between 0 and 5000),
  month_all int not null default 5000 check (month_all between 0 and 50000)
);
insert into public.aichat_cfg (id) values (1) on conflict (id) do nothing;

create table if not exists public.aichat_ok (
  student_id uuid primary key references public.students(id) on delete cascade,
  at timestamptz not null default now()
);

create table if not exists public.aichat_log (
  id bigserial primary key,
  student_id uuid references public.students(id) on delete set null,   -- a deleted account must not lower the common counters
  at timestamptz not null default now(),
  st text not null default 'wait' check (st in ('wait', 'ok', 'fail', 'stop')),   -- stop = refused by the safety check
  why text
);
create index if not exists aichat_log_st on public.aichat_log (student_id, at);
create index if not exists aichat_log_at on public.aichat_log (at);

create table if not exists public.aichat_reports (
  id bigserial primary key,
  student_id uuid references public.students(id) on delete cascade,
  q text not null default '', a text not null default '',
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists aichat_reports_at on public.aichat_reports (at);

alter table public.aichat_cfg enable row level security;
alter table public.aichat_ok enable row level security;
alter table public.aichat_log enable row level security;
alter table public.aichat_reports enable row level security;
revoke all on table public.aichat_cfg, public.aichat_ok, public.aichat_log, public.aichat_reports from public, anon, authenticated;
revoke all on sequence public.aichat_log_id_seq, public.aichat_reports_id_seq from public, anon, authenticated;

-- start of the Tashkent day / month
create or replace function public.aichat_t0(p_unit text) returns timestamptz
language sql stable set search_path = public as $$
  select date_trunc(case when p_unit = 'month' then 'month' else 'day' end, now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent' $$;

create or replace function public.aichat_used(p_id uuid) returns int
language sql stable security definer set search_path = public, extensions as $$
  select count(*)::int from aichat_log where student_id = p_id and at >= aichat_t0('day')
     and (st in ('ok', 'stop') or (st = 'wait' and at > now() - interval '3 minutes')) and why is distinct from 'care' $$;   -- care = a sad message answered with help: not counted

-- the page asks this first: is the chat on, has the student confirmed the note, how many questions are left
create or replace function public.aichat_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c aichat_cfg; pr boolean; cap int;
begin
  select * into c from aichat_cfg where id = 1;
  if not coalesce(c.on_, false) then return jsonb_build_object('on', false); end if;
  s := st_check(p_sid, p_pin); pr := rd_premium(s); cap := case when pr then c.prem_day else c.free_day end;
  return jsonb_build_object('on', true, 'ok', exists (select 1 from aichat_ok where student_id = s.id), 'premium', pr,
    'cap', cap, 'left', greatest(0, cap - aichat_used(s.id)), 'prem_day', c.prem_day);
end $$;

create or replace function public.aichat_agree(p_sid uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not coalesce((select on_ from aichat_cfg where id = 1), false) then raise exception 'chat off'; end if;
  insert into aichat_ok (student_id) values (s.id) on conflict (student_id) do nothing;
  return true;
end $$;

-- Edge Function only: takes one question. {"ok":true,"id":n,"left":n} or {"ok":false,"e":"off|agree|limit|fast|busy","left":n}
create or replace function public.aichat_claim(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c aichat_cfg; cap int; used int; n bigint;
begin
  s := st_check(p_sid, p_pin);
  perform pg_advisory_xact_lock(hashtext('aichat_claim'));   -- one lock for all: the common counters must be exact
  select * into c from aichat_cfg where id = 1;
  if not coalesce(c.on_, false) then return jsonb_build_object('ok', false, 'e', 'off'); end if;
  if not exists (select 1 from aichat_ok where student_id = s.id) then return jsonb_build_object('ok', false, 'e', 'agree'); end if;
  cap := case when rd_premium(s) then c.prem_day else c.free_day end; used := aichat_used(s.id);
  if used >= cap then return jsonb_build_object('ok', false, 'e', 'limit', 'left', 0); end if;
  if (select count(*) from aichat_log where student_id = s.id and at > now() - interval '1 minute') >= 6
     or (select count(*) from aichat_log where student_id = s.id and at >= aichat_t0('day')) >= cap + 5 then   -- failed ones are given back, but not without end
    return jsonb_build_object('ok', false, 'e', 'fast', 'left', cap - used);
  end if;
  if (select count(*) from aichat_log where at >= aichat_t0('day')) >= c.day_all
     or (select count(*) from aichat_log where at >= aichat_t0('month')) >= c.month_all then
    return jsonb_build_object('ok', false, 'e', 'busy', 'left', cap - used);
  end if;
  insert into aichat_log (student_id) values (s.id) returning id into n;
  return jsonb_build_object('ok', true, 'id', n, 'left', cap - used - 1);
end $$;

create or replace function public.aichat_done(p_id bigint, p_st text, p_why text default null) returns void
language sql security definer set search_path = public, extensions as $$
  update aichat_log set st = p_st, why = left(p_why, 60) where id = p_id and st = 'wait' and p_st in ('ok', 'fail', 'stop') $$;

-- the student sends one bad answer to the admin (5 a day); the Telegram notice has no text of the chat
create or replace function public.aichat_report(p_sid uuid, p_pin text, p_q text, p_a text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s students; tok text; chat text;
begin
  s := st_check(p_sid, p_pin);
  if btrim(coalesce(p_a, '')) = '' then raise exception 'bad input'; end if;
  if not coalesce((select on_ from aichat_cfg where id = 1), false) or not exists (select 1 from aichat_log where student_id = s.id and st = 'ok') then raise exception 'chat off'; end if;
  perform pg_advisory_xact_lock(hashtext('aichat_report:' || s.id::text));
  if (select count(*) from aichat_reports where student_id = s.id and at >= aichat_t0('day')) >= 5 then raise exception 'too many'; end if;
  insert into aichat_reports (student_id, q, a) values (s.id, left(coalesce(p_q, ''), 1000), left(p_a, 3000));
  if (select count(*) from aichat_reports where at >= aichat_t0('day')) > 20 then return true; end if;   -- saved, but no more Telegram notices today
  begin
    select v into tok from private_cfg where k = 'kpi_bot_token';
    select v into chat from private_cfg where k = 'kpi_chat_id';
    if coalesce(tok, '') ~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' and coalesce(chat, '') ~ '^-?[0-9]{3,20}$' then
      perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
        body := jsonb_build_object('chat_id', chat, 'text', '🚩 AI suhbatdagi javobdan shikoyat keldi' || chr(10) || chr(10) || 'Kimdan: ' || s.name || chr(10) || chr(10)
          || 'Javob matni: saytda admin → Marketing → «AI suhbat».' || chr(10) || chr(10) || '#shikoyat', 'disable_web_page_preview', true),
        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
    end if;
  exception when others then null; end;
  return true;
end $$;

-- ---------- admin ----------
create or replace function public.a_aichat(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c aichat_cfg;
begin
  perform admin_only(pw);
  select * into c from aichat_cfg where id = 1;
  return jsonb_build_object('on', c.on_, 'free_day', c.free_day, 'prem_day', c.prem_day, 'day_all', c.day_all, 'month_all', c.month_all,
    'today', (select count(*) from aichat_log where at >= aichat_t0('day')), 'month', (select count(*) from aichat_log where at >= aichat_t0('month')),
    'students7', (select count(distinct student_id) from aichat_log where at > now() - interval '7 days'),
    'fail7', (select count(*) from aichat_log where at > now() - interval '7 days' and st = 'fail'),
    'stop7', (select count(*) from aichat_log where at > now() - interval '7 days' and st = 'stop'),
    'care7', (select count(*) from aichat_log where at > now() - interval '7 days' and why = 'care'),
    'reports', coalesce((select jsonb_agg(z.j order by z.at desc) from (
      select jsonb_build_object('id', r.id, 'q', r.q, 'a', r.a, 'at', r.at, 'name', coalesce(s.name, '—')) j, r.at
        from aichat_reports r left join students s on s.id = r.student_id where r.done_at is null order by r.at desc limit 30) z), '[]'::jsonb));
end $$;

-- p_d: {on, free_day, prem_day, day_all, month_all} (any of them) or {done: report id}
create or replace function public.a_aichat_set(pw text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if p_d ? 'done' then update aichat_reports set done_at = now() where id = (p_d ->> 'done')::bigint; return a_aichat(pw); end if;
  update aichat_cfg set on_ = coalesce((p_d ->> 'on')::boolean, on_), free_day = coalesce((p_d ->> 'free_day')::int, free_day), prem_day = coalesce((p_d ->> 'prem_day')::int, prem_day),
    day_all = coalesce((p_d ->> 'day_all')::int, day_all), month_all = coalesce((p_d ->> 'month_all')::int, month_all) where id = 1;
  return a_aichat(pw);
end $$;

create or replace function public.aichat_nightly() returns void
language sql security definer set search_path = public, extensions as $$
  delete from aichat_log where at < now() - interval '70 days';
  delete from aichat_reports where at < now() - interval '180 days' $$;
do $$ begin perform cron.unschedule('cp-aichat'); exception when others then null; end $$;
select cron.schedule('cp-aichat', '40 21 * * *', 'select public.aichat_nightly()');

-- ---------- permissions ----------
revoke all on function public.aichat_t0(text), public.aichat_used(uuid), public.aichat_claim(uuid, text), public.aichat_done(bigint, text, text), public.aichat_nightly() from public, anon, authenticated;
grant execute on function public.aichat_claim(uuid, text), public.aichat_done(bigint, text, text) to service_role;
revoke all on function public.aichat_me(uuid, text), public.aichat_agree(uuid, text), public.aichat_report(uuid, text, text, text), public.a_aichat(text), public.a_aichat_set(text, jsonb) from public;
grant execute on function public.aichat_me(uuid, text), public.aichat_agree(uuid, text), public.aichat_report(uuid, text, text, text), public.a_aichat(text), public.a_aichat_set(text, jsonb) to anon, authenticated, service_role;

select 'ok: aichat_1226' as result, (select on_ from public.aichat_cfg where id = 1) as chat_on;
