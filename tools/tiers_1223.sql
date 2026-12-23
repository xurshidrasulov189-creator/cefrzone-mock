-- CEFRprep tiers_1223 (2026-12-23, Islamov): every plan opens only its own features. Part of tools/pending_all.sql (the LAST file: it
-- re-creates pay_apply, a_premium_paid and the key functions of lim20_1222). Safe to run any number of times.
--
--                       Standard (10 days)   Pro (1 month)        Max (3 months)
--   tests per section   1-20                 1-50                 all
--   full mocks (R/L/W)  5                    of the open tests    all
--   Speaking mocks      3                    50                   all
--   articles            30 of your choice    100 of your choice   all 150
--   grammar lessons     10 of your choice    20 (A2-B2)           all 30 (the 10 B2-C1 lessons are only in Max)
--   feedback a day      1                    3                    as before (the bot's own limit, 10)
--   teacher             -                    -                    one individual talk a week (talk_book)
--
-- How it works
--   * students.prem_full = until when Max is open, prem_pro = until when at least Pro is open, premium_until = the end of everything.
--     The higher plan always runs first and the days of the lower one come after it. No bought day is lost.
--   * Everybody who has Premium (or an unanswered receipt) at the first run keeps the rules they paid for until that Premium ends (prem_old).
--   * Counted things are written to plan_use: the same article, lesson or mock again is not a new one. The count starts again with every new
--     payment and when a lower plan begins. Free things (tests 1-3, this week's mock, the free articles and lessons) are never closed.
--   * The numbers are in app_pay.tiers. The page shows the new plan texts only after this file is run (prem_cfg.tiers), so nobody buys the
--     new promise under the old rules or the other way round.
-- Settings: update public.app_pay set tiers = jsonb_set(tiers, '{1,mock}', '7') where id = 1;       -- a number; null = no limit
--           lim_n = 0 switches every plan limit off. Other test numbers also need new files in writing/ and bank/ (tools/protect.py).

do $$ begin
  if to_regprocedure('public.rd_lim(public.students)') is null then raise exception 'Avval pending_all.sql ni toʻliq ishga tushiring (lim20_1222 topilmadi)'; end if;
end $$;

alter table public.app_pay add column if not exists tiers jsonb;
alter table public.app_pay add column if not exists tiers_at timestamptz;
alter table public.students add column if not exists prem_pro timestamptz;
alter table public.students add column if not exists prem_old timestamptz;
alter table public.students add column if not exists prem_from timestamptz;     -- the last time days were added: counters start here
alter table public.students add column if not exists talk_until timestamptz;    -- weekly talk with the teacher (paid Max only)

-- the first run only: what was bought before keeps its rules
update public.students set prem_old = premium_until, prem_full = coalesce(prem_full, premium_until)
 where premium_until > now() and (select tiers_at is null from public.app_pay where id = 1);
update public.app_pay set tiers_at = now() where id = 1 and tiers_at is null;
update public.app_pay set tiers = '{"1": {"test": 20, "mock": 5, "smock": 3, "art": 30, "gr": 10, "fb": 1},
  "2": {"test": 50, "mock": null, "smock": 50, "art": 100, "gr": 20, "fb": 3}}'::jsonb where id = 1 and tiers is null;

create table if not exists public.plan_use (
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('art', 'gr', 'mock', 'smock')),
  item text not null,
  at timestamptz not null default now(),          -- the last time it was counted
  primary key (student_id, kind, item)
);
alter table public.plan_use enable row level security;       -- no policies: only the functions below
revoke all on table public.plan_use from public, anon, authenticated;

create table if not exists public.talks (
  id bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  week date not null,                             -- Monday of the week (Tashkent)
  topic text not null,
  slot text not null,
  created_at timestamptz not null default now(),
  unique (student_id, week)
);
alter table public.talks enable row level security;
revoke all on table public.talks from public, anon, authenticated;

-- ---------- which plan is running ----------
create or replace function public.tier_days(d int) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when d <= (select lim_days from app_pay where id = 1) then 1 when d < 90 then 2 else 3 end;
$$;

-- 0 = no own Premium, or a centre group with free access (no plan limits); 1 Standard, 2 Pro, 3 Max
create or replace function public.plan_tier(s public.students) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when s.premium_until is null or s.premium_until <= now() then 0
              when coalesce(a.group_free, false) and not coalesce((select is_web from groups where id = s.group_id), true) then 0
              when s.prem_full is null or s.prem_full > now() then 3
              when s.prem_pro > now() then 2 else 1 end
    from app_pay a where a.id = 1;
$$;

-- a number of the running plan; null = no limit
create or replace function public.plan_cap(s public.students, k text) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when a.lim_n > 0 and t.n in (1, 2) and (k = 'test' or s.prem_old is null or s.prem_old <= now())
              then (a.tiers -> t.n::text ->> k)::int end
    from app_pay a, plan_tier(s) t(n) where a.id = 1;
$$;

create or replace function public.rd_lim(s public.students) returns int
language sql stable security definer set search_path = public, extensions as $$ select plan_cap(s, 'test') $$;

-- counters of the running plan start here (greatest skips nulls)
create or replace function public.plan_start(s public.students) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select greatest('2000-01-01'::timestamptz, s.prem_from, case when s.prem_old <= now() then s.prem_old end,
    case plan_tier(s) when 1 then case when s.prem_pro <= now() then s.prem_pro end when 2 then case when s.prem_full <= now() then s.prem_full end end);
$$;

create or replace function public.fb_today(p_sid uuid) returns int
language sql stable security definer set search_path = public, extensions as $$
  select ((select count(*) from writing_attempts where student_id = p_sid and created_at >= d.t)
        + (select count(*) from practice_fb where student_id = p_sid and created_at >= d.t))::int
    from (select greatest(date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent',
      (select prem_from from students where id = p_sid)) as t) d;      -- free checks used before the payment are not counted
$$;

-- what the page needs to know
create or replace function public.plan_json(s public.students) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('t', plan_tier(s), 'old', coalesce(s.prem_old > now(), false),
    'cap', (select jsonb_object_agg(k, plan_cap(s, k)) from unnest(array['test', 'mock', 'smock', 'art', 'gr', 'fb']) k),
    'use', coalesce((select jsonb_object_agg(kind, l) from (select kind, jsonb_agg(item) l from plan_use
              where student_id = s.id and at >= plan_start(s) group by kind) x), '{}'::jsonb),
    'fb', fb_today(s.id),
    'talk', case when s.talk_until > now() and s.premium_until > now() then jsonb_build_object('until', s.talk_until,
      'week', (select jsonb_build_object('topic', topic, 'slot', slot) from talks
                where student_id = s.id and week = date_trunc('week', now() at time zone 'Asia/Tashkent')::date)) end);
$$;

-- ---------- an article, a lesson or a mock is opened ----------
create or replace function public.plan_use(p_sid uuid, p_pin text, p_kind text, p_item text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c int; n int; st timestamptz; w jsonb; v_no int;
begin
  s := st_check(p_sid, p_pin);
  if p_kind is null or p_kind not in ('art', 'gr', 'mock', 'smock') or p_item is null
     or p_item !~ (case p_kind when 'art' then '^(b1|b2|c1)-[0-9]{2}$' when 'gr' then '^g[0-9]{2}$' when 'mock' then '^[rlw][0-9]{1,3}$' else '^[A-Za-z0-9_-]{1,40}$' end)
    then raise exception 'bad input'; end if;
  if not rd_premium(s) then raise exception 'premium required'; end if;
  if p_kind = 'mock' then
    v_no := substr(p_item, 2)::int; w := week_mock();
    if v_no <= (select free_tests from app_pay where id = 1) or v_no = (w ->> left(p_item, 1))::int then return '{"ok": true, "free": true}'::jsonb; end if;
  elsif p_kind = 'gr' and p_item in ('g21', 'g22', 'g23') then return '{"ok": true, "free": true}'::jsonb;   -- free for everybody
  end if;
  c := plan_cap(s, p_kind);
  if c is null then return '{"ok": true}'::jsonb; end if;
  if p_kind = 'gr' and p_item > 'g20' then raise exception 'plan limit'; end if;                              -- the special lessons: only in Max
  perform pg_advisory_xact_lock(hashtext('plan_use:' || s.id::text));
  st := plan_start(s);
  if exists (select 1 from plan_use where student_id = s.id and kind = p_kind and item = p_item and at >= st) then return '{"ok": true}'::jsonb; end if;
  select count(*) into n from plan_use where student_id = s.id and kind = p_kind and at >= st;
  if n >= c then
    if (p_kind = 'art' and right(p_item, 2)::int <= 5) or (p_kind = 'gr' and p_item in ('g01', 'g02', 'g03', 'g11', 'g12', 'g13')) then
      return '{"ok": true, "free": true}'::jsonb; end if;
    raise exception 'plan limit';
  end if;
  insert into plan_use (student_id, kind, item) values (s.id, p_kind, p_item)
    on conflict (student_id, kind, item) do update set at = now();
  return jsonb_build_object('ok', true, 'left', c - n - 1);
end $$;

-- ---------- feedback a day: Writing and Speaking answers together ----------
create or replace function public.writing_check(p_sid uuid, p_pin text, p_cap int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; used int; today int; fr int; v_left int;
begin
  s := st_check(p_sid, p_pin);
  if rd_premium(s) then
    select count(*) into today from writing_attempts where student_id = s.id and created_at >= tz_today();
    v_left := least(p_cap - today, plan_cap(s, 'fb') - fb_today(s.id));      -- least() skips null = no plan limit
    if v_left <= 0 then raise exception 'limit'; end if;
    return jsonb_build_object('premium', true, 'left', v_left);
  end if;
  select count(*) into used from writing_attempts where student_id = s.id;
  select writing_free into fr from app_pay where id = 1;
  if used >= coalesce(fr, 3) then raise exception 'premium required'; end if;
  return jsonb_build_object('premium', false, 'left', coalesce(fr, 3) - used);
end $$;

create or replace function public.fb_practice_check(p_sid uuid, p_pin text, p_cap int) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not rd_premium(s) then raise exception 'premium required'; end if;
  return least(plan_cap(s, 'fb') - fb_today(s.id), p_cap - (select count(*) from practice_fb where student_id = s.id
                  and created_at >= (date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'))::int);
end $$;

-- ---------- payments ----------
-- cp.tier: '1' | '2' | '3' is set by pay_apply / a_premium_paid for the new plans; empty = days given by the admin (or an old receipt): everything opens.
create or replace function public.prem_full_sync() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_from timestamptz := greatest(old.premium_until, now());   -- the new days are counted from here (greatest skips nulls)
  t text := coalesce(current_setting('cp.tier', true), ''); n interval; f timestamptz; p timestamptz;
begin
  if new.premium_until is null or new.premium_until <= v_from then       -- removed or shortened
    f := greatest(new.premium_until, now());
    if new.prem_full is not null then new.prem_full := least(new.prem_full, f); end if;
    if new.prem_pro is not null then new.prem_pro := least(new.prem_pro, f); end if;
    if new.prem_old is not null then new.prem_old := least(new.prem_old, f); end if;
    if new.talk_until is not null then new.talk_until := least(new.talk_until, f); end if;
    return new;
  end if;
  n := new.premium_until - v_from;
  f := coalesce(new.prem_full, v_from);                                  -- null = everything was open until now
  p := greatest(new.prem_pro, f);
  if t in ('', '3') then f := greatest(f, now()) + n; end if;
  if t in ('', '2', '3') then p := greatest(p, now()) + n; end if;
  new.prem_full := f; new.prem_pro := p; new.prem_from := now();
  if t = '3' then new.talk_until := greatest(new.talk_until, now()) + n; end if;
  return new;
end $$;

-- lim20 version + the three plans
create or replace function public.pay_apply(p_id bigint, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r pay_requests; s students; d int; v_old boolean;
begin
  select * into r from pay_requests where id = p_id for update;
  if r.id is null then raise exception 'not found'; end if;
  d := coalesce(r.days, (select days from app_pay where id = 1));
  select * into s from students where id = r.student_id;
  if r.status <> 'new' then return jsonb_build_object('already', true, 'status', r.status, 'name', s.name, 'until', s.premium_until); end if;
  update pay_requests set status = case when p_ok then 'ok' else 'no' end, decided_at = now(),
         amount = case when p_ok then coalesce(nullif(amount, 0), plan_price(d)) else amount end
   where id = r.id;
  if p_ok then
    -- sent before the new plans: the old rules. The middle plan gets 6 more hours: a page that was already open still said "all tests"
    v_old := r.created_at < (select tiers_at from app_pay where id = 1) + case when tier_days(d) = 2 then interval '6 hours' else interval '0' end;
    perform set_config('cp.tier', case when not v_old then tier_days(d)::text when r.lim then '1' else '' end, true);
    update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = s.id returning * into s;
    perform set_config('cp.tier', '', true);
    if v_old then update students set prem_old = premium_until where id = s.id; end if;
  end if;
  return jsonb_build_object('already', false, 'status', case when p_ok then 'ok' else 'no' end, 'name', s.name, 'until', s.premium_until, 'chat', s.tg_chat);
end $$;

-- pay_fix version: money taken by hand opens the plan of that length; days without money stay a gift with everything open
create or replace function public.a_premium_paid(pw text, p_sid uuid, p_days int, p_amount int) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare u timestamptz;
begin
  perform admin_only(pw);
  if coalesce(p_days, 0) <= 0 then raise exception 'bad days'; end if;
  perform set_config('cp.tier', case when coalesce(p_amount, 0) > 0 then tier_days(p_days)::text else '' end, true);
  update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => p_days)
   where id = p_sid returning premium_until into u;
  perform set_config('cp.tier', '', true);
  if u is null then raise exception 'not found'; end if;
  if coalesce(p_amount, 0) > 0 then
    insert into pay_requests (student_id, amount, img, status, created_at, decided_at, days, by_hand)
    values (p_sid, p_amount, '', 'ok', now(), now(), p_days, true);
  end if;
  return u;
end $$;

-- ---------- keys and settings ----------
create or replace function public.reading_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return jsonb_build_object(
    'premium', rd_premium(s),
    'until', s.premium_until,
    'lim', rd_lim(s),
    'plan', plan_json(s),
    'web', coalesce((select is_web from groups where id = s.group_id), false),
    'pay', (select jsonb_build_object('id', id, 'status', status, 'at', created_at) from pay_requests where student_id = s.id order by created_at desc limit 1),
    'done', coalesce((select jsonb_agg(jsonb_build_object('t', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total, 'at', created_at) order by created_at)
                      from reading_attempts where student_id = s.id), '[]'::jsonb));
end $$;

create or replace function public.prem_key(p_sid uuid, p_pin text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students; l int;
begin
  s := st_check(p_sid, p_pin);
  if not rd_premium(s) and not (p_what = 'bank' and coalesce((select free_topics from app_pay where id = 1), 5) > 5) then
    raise exception 'premium required';
  end if;
  l := rd_lim(s);
  if p_what in ('writing_a', 'bank_a') then
    return (select encode(sha256(convert_to(k || ':a20', 'utf8')), 'base64') from prem_keys where what = left(p_what, -2));
  end if;
  if p_what = 'writing_b' then                                                -- tests 4-50 for Pro
    if l < 50 then raise exception 'plan limit'; end if;
    return (select encode(sha256(convert_to(k || ':b50', 'utf8')), 'base64') from prem_keys where what = 'writing');
  end if;
  if p_what = 'writing' and l is not null then raise exception 'plan limit'; end if;
  if p_what = 'bank' and l < 30 and coalesce((select free_topics from app_pay where id = 1), 5) <= 5 then raise exception 'plan limit'; end if;   -- 30 topics
  return (select k from prem_keys where what = p_what);
end $$;

create or replace function public.prem_cfg() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'free_topics', coalesce((select free_topics from app_pay where id = 1), 5),
    'plan_bot', (select bot from app_fb where id = 1),
    'plans', coalesce((select plans from app_pay where id = 1), '[]'::jsonb),
    'tiers', (select case when lim_n > 0 then tiers end from app_pay where id = 1));
$$;

-- ---------- Max: one individual talk with the teacher a week ----------
create or replace function public.talk_book(p_sid uuid, p_pin text, p_topic text, p_slot text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; w date := date_trunc('week', now() at time zone 'Asia/Tashkent')::date; tok text; chat text; t text; v_n int;
  h text[] := array['&', '&amp;', '<', '&lt;', '>', '&gt;'];
begin
  s := st_check(p_sid, p_pin);
  if s.talk_until is null or s.talk_until <= now() or coalesce(s.premium_until <= now(), true) then raise exception 'plan limit'; end if;
  p_topic := left(btrim(regexp_replace(coalesce(p_topic, ''), '\s+', ' ', 'g')), 200);
  p_slot := left(btrim(regexp_replace(coalesce(p_slot, ''), '\s+', ' ', 'g')), 120);
  if length(p_topic) < 2 or length(p_slot) < 2 then raise exception 'bad input'; end if;
  insert into talks (student_id, week, topic, slot) values (s.id, w, p_topic, p_slot) on conflict (student_id, week) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'talk booked'; end if;
  select v into tok from private_cfg where k = 'kpi_bot_token';
  select v into chat from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') ~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' and coalesce(chat, '') ~ '^-?[0-9]{3,20}$' then
    t := '👑 <b>Max: ustoz bilan suhbat</b>' || chr(10) || chr(10) || '👤 ' || replace(replace(replace(s.name, h[1], h[2]), h[3], h[4]), h[5], h[6])
      || chr(10) || '📱 +' || coalesce(s.phone, '—') || chr(10) || '💬 ' || replace(replace(replace(p_topic, h[1], h[2]), h[3], h[4]), h[5], h[6])
      || chr(10) || '🕒 ' || replace(replace(replace(p_slot, h[1], h[2]), h[3], h[4]), h[5], h[6]) || chr(10) || chr(10) || '#suhbat';
    perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
      body := jsonb_build_object('chat_id', chat, 'text', t, 'parse_mode', 'HTML', 'disable_web_page_preview', true),
      headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  end if;
  return jsonb_build_object('topic', p_topic, 'slot', p_slot);
end $$;

-- the admin panel: talks asked for in the last 30 days
create or replace function public.a_talks(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', s.name, 'phone', s.phone, 'topic', t.topic, 'slot', t.slot, 'at', t.created_at) order by t.created_at desc)
    from talks t join students s on s.id = t.student_id where t.created_at > now() - interval '30 days'), '[]'::jsonb);
end $$;

revoke all on function public.tier_days(int), public.plan_tier(public.students), public.plan_cap(public.students, text), public.rd_lim(public.students),
  public.plan_start(public.students), public.fb_today(uuid), public.plan_json(public.students), public.prem_full_sync(), public.pay_apply(bigint, boolean)
  from public, anon, authenticated;
revoke all on function public.plan_use(uuid, text, text, text), public.talk_book(uuid, text, text, text), public.a_talks(text) from public;
grant execute on function public.plan_use(uuid, text, text, text), public.talk_book(uuid, text, text, text), public.a_talks(text),
  public.reading_me(uuid, text), public.prem_key(uuid, text, text), public.prem_cfg(), public.writing_check(uuid, text, int),
  public.fb_practice_check(uuid, text, int), public.a_premium_paid(text, uuid, int, int) to anon, authenticated, service_role;

select 'ok: tiers_1223' as result, (select tiers from public.app_pay where id = 1) as tiers;
