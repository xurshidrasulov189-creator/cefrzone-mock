-- CEFRprep teacher_1224 (2026-12-25): the teacher panel. Part of tools/pending_all.sql (after finish_1224.sql, before scores_1224.sql).
-- Safe to run any number of times. Student log-in / PIN functions are not touched.
--
-- A teacher buys a subscription, the admin opens a login + password for them (a_teacher_save, needs the admin password itself). The teacher
-- then runs their OWN groups in "Uyga vazifa" with the same controls as the admin. Every function below checks on the server that the group,
-- lesson or student belongs to the caller. Everything else of the admin panel stays closed to a teacher token ("t:..."): auth_tid() now
-- refuses it, so the old teacher functions of teachers_setup.sql (t_groups, list_attempts, t_goal ...) are admin only too.
--
-- 1. teachers: until / kind / seats / price, their history (tch_log) and the settings (tch_cfg)
-- 2. who is calling: tch_id, tch_own, tch_own_st
-- 3. subscription: the clock (tch_sync), the number of students (trigger), Premium of the students (rd_premium, plan_tier)
-- 4. admin functions: a_tch_list, a_tch_sub, a_tch_cfg
-- 5. homework functions for both the admin and the teacher
-- 6. the teacher's own copy of a syllabus, lesson plans, own password, files for the group bot

do $$ begin
  if to_regprocedure('public.admin_login(text)') is null or to_regprocedure('public.hw_ctl(text, uuid)') is null or to_regprocedure('public.hw_check_set(text, uuid, bigint, text, text, boolean)') is null then
    raise exception 'Avval pending_all.sql ni toʻliq ishga tushiring (finish_1224 topilmadi)'; end if;
end $$;

-- ---------- 1. tables ----------
alter table public.teachers add column if not exists phone text;
alter table public.teachers add column if not exists student_id uuid references public.students(id) on delete set null;   -- their own student account (t_link)
alter table public.teachers add column if not exists linked_at timestamptz;
alter table public.teachers add column if not exists note text not null default '';
alter table public.teachers add column if not exists kind text;                      -- trial / paid; null = never opened
alter table public.teachers add column if not exists until timestamptz;
alter table public.teachers add column if not exists seats int not null default 0;
alter table public.teachers add column if not exists price int;                      -- soʻm for one student a month (paid)
alter table public.teachers add column if not exists trial_at timestamptz;

create table if not exists public.tch_cfg (
  id int primary key default 1 check (id = 1),
  p1 int default 69000,          -- soʻm a month for one student, 1-20 students   (Islamov 2026-12-24)
  p2 int,                        -- 21-50 students: null = not decided yet, the admin types it
  p3 int default 49000,          -- 51+ students                                  (Islamov 2026-12-24)
  trial_days int not null default 10,
  trial_seats int not null default 20,
  prem boolean not null default true,              -- students of a paying / trial teacher get everything that Premium opens
  levels text[] not null default '{Practice}'      -- syllabuses every teacher may use. Never Pre-Intermediate: that workbook is licensed for the centre only
);
insert into public.tch_cfg (id) values (1) on conflict (id) do nothing;

create table if not exists public.tch_log (
  id bigserial primary key,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,            -- trial / paid / seats / stop
  days int, seats int, price int, sum bigint,
  until timestamptz
);
create index if not exists tch_log_t on public.tch_log (teacher_id, at desc);
create table if not exists public.hw_levels (      -- syllabuses made by teachers
  level text primary key,
  teacher_id uuid references public.teachers(id) on delete set null,
  base text                      -- copied from
);
create table if not exists public.hw_plans (       -- the 120-minute plan of a lesson (what to do in class)
  level text not null, n int not null, d jsonb not null, primary key (level, n)
);
create table if not exists public.tch_used (       -- who took a place, so that places are not passed around
  teacher_id uuid not null references public.teachers(id) on delete cascade, student_id uuid not null references public.students(id) on delete cascade,
  at timestamptz not null default now(), primary key (teacher_id, student_id)
);
alter table public.hw_groups add column if not exists teacher_id uuid references public.teachers(id) on delete set null;
alter table public.hw_groups add column if not exists sub_off boolean not null default false;    -- paused because the subscription is over
create index if not exists hw_groups_t on public.hw_groups (teacher_id) where teacher_id is not null;
alter table public.tch_cfg enable row level security;
alter table public.tch_log enable row level security;
alter table public.hw_levels enable row level security;
alter table public.hw_plans enable row level security;
alter table public.tch_used enable row level security;
revoke all on table public.tch_cfg, public.tch_log, public.hw_levels, public.hw_plans, public.tch_used from public, anon, authenticated;

-- ---------- 2. who is calling ----------
create or replace function public.tch_on(t public.teachers) returns boolean
language sql stable as $$ select coalesce(t.until > now(), false) $$;

-- admin -> null, teacher -> their id, anybody else -> error. p_write: also needs a running subscription.
create or replace function public.tch_id(pw text, p_write boolean default false) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers;
begin
  if pw like 't:%' then
    select x.* into t from teacher_sessions s join teachers x on x.id = s.teacher_id
     where s.token_hash = encode(extensions.digest(pw, 'sha256'), 'hex') and s.expires > now();
    if t.id is null then raise exception 'wrong password'; end if;
    if p_write and not tch_on(t) then raise exception 'subscription over'; end if;
    return t.id;
  end if;
  if not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return null;
end $$;

create or replace function public.tch_own(pw text, p_gid uuid, p_write boolean default false) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, p_write);
begin
  if t is not null and not exists (select 1 from hw_groups where id = p_gid and teacher_id = t) then raise exception 'not your group'; end if;
  return t;
end $$;

create or replace function public.tch_own_st(pw text, p_sid uuid, p_write boolean default false) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, p_write);
begin
  if t is not null and not exists (select 1 from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = p_sid and g.teacher_id = t) then
    raise exception 'not your student'; end if;
  return t;
end $$;

-- teachers_setup version, now for the admin only: a teacher token opens nothing but the functions of this file
create or replace function public.auth_tid(pw text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
begin
  if pw like 't:%' then raise exception 'admin only'; end if;
  if not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return null;
end $$;

-- ---------- 3. subscription ----------
-- the groups of a teacher whose time is over are paused (no homework, no bot, no paid keys) and come back by themselves after a payment
create or replace function public.tch_sync() returns void
language sql security definer set search_path = public, extensions as $$
  update hw_groups g set active = false, sub_off = true from teachers t where t.id = g.teacher_id and g.active and not tch_on(t);
  update hw_groups g set active = true, sub_off = false from teachers t where t.id = g.teacher_id and g.sub_off and tch_on(t);
$$;
do $$ begin
  if exists (select 1 from cron.job where jobname = 'cp-teachers') then perform cron.unschedule('cp-teachers'); end if;
  perform cron.schedule('cp-teachers', '*/5 * * * *', 'select public.tch_sync()');
end $$;

-- a deleted teacher: the groups go to the admin, paused
create or replace function public.tch_gone() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin update hw_groups set active = false, sub_off = false where teacher_id = old.id; return old; end $$;
drop trigger if exists tch_gone on public.teachers;
create trigger tch_gone before delete on public.teachers for each row execute function public.tch_gone();

-- not more students than paid for
create or replace function public.tch_seats() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers;
begin
  select x.* into t from hw_groups g join teachers x on x.id = g.teacher_id where g.id = new.group_id;
  if t.id is null then return new; end if;
  if exists (select 1 from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = new.student_id and g.teacher_id = t.id) then return new; end if;
  perform pg_advisory_xact_lock(hashtext('tch:' || t.id::text));
  if (select count(*) from hw_members m join hw_groups g on g.id = m.group_id where g.teacher_id = t.id) >= t.seats then raise exception 'group full'; end if;
  -- a place can be given to a new student, but not to many in turn: 30 days, twice the places (at least 10 more)
  if not exists (select 1 from tch_used where teacher_id = t.id and student_id = new.student_id and at > now() - interval '30 days')
     and (select count(*) from tch_used where teacher_id = t.id and at > now() - interval '30 days') >= greatest(t.seats * 2, t.seats + 10) then raise exception 'group full'; end if;
  insert into tch_used (teacher_id, student_id) values (t.id, new.student_id) on conflict (teacher_id, student_id) do update set at = now();
  return new;
end $$;
drop trigger if exists tch_seats on public.hw_members;
create trigger tch_seats before insert or update of group_id on public.hw_members for each row execute function public.tch_seats();

-- everything is open: for the students of a running teacher and for the teacher's own student account (linked with t_link)
drop function if exists public.tch_prem(uuid, text);
create or replace function public.tch_prem(p_sid uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select prem from tch_cfg where id = 1), false)
     and (exists (select 1 from hw_members m join hw_groups g on g.id = m.group_id join teachers t on t.id = g.teacher_id where m.student_id = p_sid and tch_on(t))
       or exists (select 1 from teachers t where t.student_id = p_sid and tch_on(t)));
$$;

create or replace function public.rd_premium(s public.students) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(s.premium_until > now(), false)
      or ((select group_free from app_pay where id = 1) and not coalesce((select is_web from groups where id = s.group_id), true))
      or tch_prem(s.id);
$$;

-- tiers_1223 version + tch_prem: 0 = no plan limits (an own Standard plan does not make it smaller)
create or replace function public.plan_tier(s public.students) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when tch_prem(s.id) then 0
              when s.premium_until is null or s.premium_until <= now() then 0
              when coalesce(a.group_free, false) and not coalesce((select is_web from groups where id = s.group_id), true) then 0
              when s.prem_full is null or s.prem_full > now() then 3
              when s.prem_pro > now() then 2 else 1 end
    from app_pay a where a.id = 1;
$$;

-- ---------- 4. admin: subscriptions ----------
create or replace function public.tch_price(p_n int) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when p_n <= 20 then p1 when p_n <= 50 then p2 else p3 end from tch_cfg where id = 1 $$;

create or replace function public.tch_me(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', t.id, 'name', t.name, 'login', t.login, 'phone', t.phone, 'on', tch_on(t), 'kind', t.kind, 'until', t.until, 'seats', t.seats, 'price', t.price, 'linked', t.student_id is not null,
    'used', (select count(*) from hw_members m join hw_groups g on g.id = m.group_id where g.teacher_id = t.id),
    'groups', (select count(*) from hw_groups g where g.teacher_id = t.id))
    from teachers t where t.id = p_id $$;

create or replace function public.a_tch_list(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'cfg', (select to_jsonb(c) - 'id' from tch_cfg c where id = 1),
    'list', coalesce((select jsonb_agg(tch_me(t.id) || jsonb_build_object('note', t.note, 'created', t.created_at, 'trial_at', t.trial_at,
        'seen', (select max(l.at) from hw_groups g join hw_lessons l on l.group_id = g.id where g.teacher_id = t.id),
        'gl', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'n', (select count(*) from hw_members m where m.group_id = g.id)) order by g.created_at) from hw_groups g where g.teacher_id = t.id), '[]'::jsonb),
        'log', coalesce((select jsonb_agg(to_jsonb(x) - 'teacher_id' order by x.at desc) from (select * from tch_log where teacher_id = t.id order by at desc limit 12) x), '[]'::jsonb))
        order by t.created_at desc) from teachers t), '[]'::jsonb));
end $$;

-- p: {act: info, phone, note} · {act: trial, days, seats} · {act: paid, seats, price, months} · {act: seats, seats} · {act: stop}
create or replace function public.a_tch_sub(pw text, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers; c tch_cfg; a text := p ->> 'act'; n int; d int; pr int; m int; ph text;
begin
  perform admin_only(pw);
  select * into t from teachers where id = p_id for update;
  if t.id is null then raise exception 'no such teacher'; end if;
  select * into c from tch_cfg where id = 1;
  n := (p ->> 'seats')::int;
  if n is not null and (n < 1 or n > 2000) then raise exception 'bad input'; end if;
  if a in ('trial', 'paid', 'seats') and coalesce(n, case when a = 'trial' then c.trial_seats end) < (select count(*) from hw_members m join hw_groups g on g.id = m.group_id where g.teacher_id = t.id) then
    raise exception 'seats below used'; end if;
  if a = 'info' then
    ph := regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g');
    if length(ph) = 9 then ph := '998' || ph; end if;
    if ph <> '' and ph !~ '^998[0-9]{9}$' then raise exception 'bad phone'; end if;
    update teachers set phone = nullif(ph, ''), note = left(coalesce(p ->> 'note', ''), 500) where id = t.id;
  elsif a = 'trial' then
    if t.until > now() and t.kind = 'paid' then raise exception 'already paid'; end if;
    d := coalesce((p ->> 'days')::int, c.trial_days);
    if d < 1 or d > 60 then raise exception 'bad input'; end if;
    update teachers set kind = 'trial', until = now() + make_interval(days => d), seats = coalesce(n, c.trial_seats), price = null, trial_at = now() where id = t.id returning * into t;
    insert into tch_log (teacher_id, kind, days, seats, until) values (t.id, 'trial', d, t.seats, t.until);
  elsif a = 'paid' then
    m := coalesce((p ->> 'months')::int, 1);
    if n is null or m < 1 or m > 12 then raise exception 'bad input'; end if;
    pr := coalesce((p ->> 'price')::int, tch_price(n));
    if pr is null or pr < 0 or pr > 1000000 then raise exception 'price needed'; end if;
    update teachers set kind = 'paid', until = greatest(until, now()) + make_interval(days => 30 * m), seats = n, price = pr where id = t.id returning * into t;
    insert into tch_log (teacher_id, kind, days, seats, price, sum, until) values (t.id, 'paid', 30 * m, n, pr, n::bigint * pr * m, t.until);
  elsif a = 'seats' then
    if n is null then raise exception 'bad input'; end if;
    update teachers set seats = n where id = t.id;
    insert into tch_log (teacher_id, kind, seats, until) values (t.id, 'seats', n, t.until);
  elsif a = 'stop' then
    update teachers set until = now() where id = t.id and until > now();
    insert into tch_log (teacher_id, kind, until) values (t.id, 'stop', now());
  elsif a = 'unlink' then
    update teachers set student_id = null, linked_at = null where id = t.id;
  else raise exception 'bad action';
  end if;
  perform tch_sync();
  return tch_me(t.id);
end $$;

create or replace function public.a_tch_cfg(pw text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if exists (select 1 from jsonb_each_text(p) e where e.key in ('p1', 'p2', 'p3') and e.value is not null and e.value::int not between 0 and 1000000)
     or coalesce((p ->> 'trial_days')::int, 10) not between 1 and 60 or coalesce((p ->> 'trial_seats')::int, 20) not between 1 and 2000 then raise exception 'bad input'; end if;
  update tch_cfg set
    p1 = case when p ? 'p1' then (p ->> 'p1')::int else p1 end, p2 = case when p ? 'p2' then (p ->> 'p2')::int else p2 end, p3 = case when p ? 'p3' then (p ->> 'p3')::int else p3 end,
    trial_days = coalesce((p ->> 'trial_days')::int, trial_days), trial_seats = coalesce((p ->> 'trial_seats')::int, trial_seats), prem = coalesce((p ->> 'prem')::boolean, prem)
   where id = 1;
  return (select to_jsonb(c) - 'id' from tch_cfg c where id = 1);
end $$;

-- ---------- 5. homework: the admin and the teacher ----------
-- which syllabuses may a teacher use? the shared ones and their own
create or replace function public.tch_level(p_t uuid, p_level text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select p_t is null or p_level = any (select unnest(levels) from tch_cfg where id = 1) or exists (select 1 from hw_levels where level = p_level and teacher_id = p_t) $$;

create or replace function public.hw_adm(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw);
begin
  perform tch_sync();
  return jsonb_build_object(
    'groups', coalesce((select jsonb_agg(to_jsonb(g) || jsonb_build_object('t_start', to_char(g.t_start, 'HH24:MI'),
        'members', (select count(*) from hw_members m where m.group_id = g.id), 'next', hw_next(g, now()),
        'teacher', (select name from teachers where id = g.teacher_id),
        'lessons', (select count(*) from hw_lessons l where l.group_id = g.id)) order by g.created_at) from hw_groups g where t is null or g.teacher_id = t), '[]'::jsonb),
    'levels', coalesce((select jsonb_object_agg(level, c) from (select level, count(*) c from hw_syllabus where tch_level(t, level) group by level) x), '{}'::jsonb),
    'own', coalesce((select jsonb_agg(level order by level) from hw_levels where t is not null and teacher_id = t), '[]'::jsonb),
    'me', case when t is not null then tch_me(t) end,
    'cfg', (select jsonb_build_object('bot', bot, 'fn', case when t is null then fn_url end, 'site', site) from hw_cfg where id = 1));
end $$;

create or replace function public.hw_group_save(pw text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups; c text := upper(trim(coalesce(p ->> 'code', ''))); t uuid := tch_id(pw, true); lv text := coalesce(nullif(trim(p ->> 'level'), ''), case when (p ->> 'id') is null then case when tch_id(pw) is null then 'Pre-Intermediate' else 'Practice' end end);
begin
  if length(c) < 4 or length(c) > 20 or c !~ '^[A-Z0-9-]+$' then raise exception 'code: 4+ letters or digits'; end if;
  if coalesce(trim(p ->> 'name'), '') = '' then raise exception 'name required'; end if;
  if lv is not null and not tch_level(t, lv) then raise exception 'not your level'; end if;
  -- one bad date or a look-alike code would break the bot and the panel for everybody
  if coalesce((p ->> 'start_date')::date, tz_date()) not between tz_date() - 730 and tz_date() + 400 or coalesce((p ->> 'next_n')::int, 1) not between 1 and 500
     or coalesce((p ->> 'dur')::int, 90) not between 15 and 600
     or (p ? 'days' and (jsonb_typeof(p -> 'days') is distinct from 'array' or jsonb_array_length(p -> 'days') not between 1 and 7 or exists (select 1 from jsonb_array_elements_text(p -> 'days') x where x is null or x !~ '^[1-7]$'))) then raise exception 'bad input'; end if;
  perform pg_advisory_xact_lock(hashtext('hw_code'));
  if exists (select 1 from hw_groups where code_norm(code) = code_norm(c) and id is distinct from (p ->> 'id')::uuid) then raise exception 'duplicate code'; end if;
  if t is not null and (length(code_norm(c)) < 8 or c !~ '[0-9]' or c !~ '[[:alpha:]]' or (select count(distinct x) from regexp_split_to_table(code_norm(c), '') x) < 5) and not exists (select 1 from hw_groups where id = (p ->> 'id')::uuid and code = c) then raise exception 'code too easy'; end if;
  if (p ->> 'id') is null then
    if t is not null and (select count(*) from hw_groups where teacher_id = t) >= 60 then raise exception 'too many groups'; end if;
    insert into hw_groups (name, level, code, days, t_start, dur, start_date, next_n, active, teacher_id)
    values (left(trim(p ->> 'name'), 80), lv, c,
            coalesce((select array_agg(x::int) from jsonb_array_elements_text(p -> 'days') x), '{1,3,5}'),
            coalesce((p ->> 't_start')::time, '14:00'), coalesce((p ->> 'dur')::int, 90),
            coalesce((p ->> 'start_date')::date, tz_date()), coalesce((p ->> 'next_n')::int, 1), coalesce((p ->> 'active')::boolean, true), t)
    returning * into g;
  else
    perform tch_own(pw, (p ->> 'id')::uuid, true);
    update hw_groups set name = left(trim(p ->> 'name'), 80), level = coalesce(lv, level), code = c,
      days = coalesce((select array_agg(x::int) from jsonb_array_elements_text(p -> 'days') x), days),
      t_start = coalesce((p ->> 't_start')::time, t_start), dur = coalesce((p ->> 'dur')::int, dur),
      start_date = coalesce((p ->> 'start_date')::date, start_date), next_n = coalesce((p ->> 'next_n')::int, next_n),
      active = coalesce((p ->> 'active')::boolean, active), sub_off = sub_off and not coalesce((p ->> 'active')::boolean, active)
    where id = (p ->> 'id')::uuid returning * into g;
  end if;
  return to_jsonb(g);
end $$;

create or replace function public.hw_group_del(pw text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform tch_own(pw, p_id, true); delete from hw_groups where id = p_id; return true; end $$;

create or replace function public.hw_unlink(pw text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform tch_own(pw, p_id, true); update hw_groups set chat = null, chat_title = null where id = p_id; return true; end $$;

create or replace function public.hw_member_del(pw text, p_sid uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform tch_own_st(pw, p_sid, true); delete from hw_members where student_id = p_sid; return true; end $$;

-- hw_practice2 version + a teacher sees only the work done in their own groups, and no workbook
create or replace function public.hw_student(pw text, p_sid uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_own_st(pw, p_sid);
begin
  return jsonb_build_object(
    'name', (select name from students where id = p_sid),
    'wb', coalesce((select jsonb_object_agg(page, jsonb_build_object('items', items, 'done', done, 'at', at)) from hw_wb where student_id = p_sid and t is null), '{}'::jsonb),
    'done', coalesce((select jsonb_agg(jsonb_build_object('lesson', x.lesson_id, 'n', l.n, 'task', x.task, 'd', x.d, 'at', x.at,
        'ck', (select jsonb_build_object('at', c.at, 'c', c.c) from hw_check c where c.student_id = x.student_id and c.lesson_id = x.lesson_id and c.task = x.task)) order by x.at desc)
       from hw_done x join hw_lessons l on l.id = x.lesson_id join hw_groups g on g.id = l.group_id where x.student_id = p_sid and (t is null or g.teacher_id = t)), '[]'::jsonb));
end $$;

-- The other admin functions of the homework keep their text (hw_control_1224, hw_practice2, student_report run before this file in
-- pending_all.sql); only the line that checks the caller changes. A function that no longer has the expected line stops the whole file.
create or replace function pg_temp.swap(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql as $$
declare s text := pg_get_functiondef(p_fn);
begin
  if position(p_to in s) > 0 then return; end if;                                    -- this file alone, a second time
  if (length(s) - length(replace(s, p_from, ''))) / length(p_from) <> 1 then raise exception 'teacher_1224: % has changed, look for: %', p_fn, p_from; end if;
  execute replace(s, p_from, p_to);
end $$;
select pg_temp.swap(f::regprocedure, 'perform admin_only(pw);', x) from (values
  ('public.hw_group_view(text, uuid)', 'perform tch_own(pw, p_id);'),
  ('public.hw_ctl(text, uuid)', 'perform tch_own(pw, p_id);'),
  ('public.hw_post_now(text, uuid)', 'perform tch_own(pw, p_id, true);'),
  ('public.hw_group_set(text, uuid, jsonb)', 'perform tch_own(pw, p_id, true);'),
  ('public.hw_lesson_act(text, bigint, text, jsonb)', 'perform tch_own(pw, (select group_id from hw_lessons where id = p_lesson), true);'),
  ('public.hw_check_set(text, uuid, bigint, text, text, boolean)', 'perform tch_own(pw, (select group_id from hw_lessons where id = p_lesson), true);'),
  ('public.hw_px_key_adm(text, text)', 'perform tch_id(pw, true);'),
  ('public.a_rep_student(text, uuid, date, date)', 'perform tch_own_st(pw, p_sid);'),
  ('public.a_rep_group(text, uuid, date, date)', 'if tch_id(pw) is not null and not exists (select 1 from hw_groups where id = p_gid and teacher_id = tch_id(pw)) then p_gid := ''00000000-0000-0000-0000-000000000000''; end if;'),
  ('public.a_rep_find(text, text)', 'perform tch_id(pw);')) v(f, x);
select pg_temp.swap('public.a_rep_group(text, uuid, date, date)', '''name'', name) order by created_at) from hw_groups)', '''name'', name) order by created_at) from hw_groups where (select tch_id(pw)) is null or teacher_id = (select tch_id(pw)))');
select pg_temp.swap('public.a_rep_find(text, text)', 'where strpos(lower(s.name), qq) > 0 or (length(dg) >= 4 and strpos(coalesce(s.phone, ''''), dg) > 0)',
  'where (strpos(lower(s.name), qq) > 0 or (length(dg) >= 4 and strpos(coalesce(s.phone, ''''), dg) > 0)) and ((select tch_id(pw)) is null or exists (select 1 from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = s.id and g.teacher_id = (select tch_id(pw))))');

-- ---------- 6. syllabus ----------
create or replace function public.hw_syl_get(pw text, p_level text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not tch_level(tch_id(pw), p_level) then raise exception 'not your level'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('n', n, 'd', d) order by n) from hw_syllabus where level = p_level), '[]'::jsonb);
end $$;

create or replace function public.jtx(p jsonb, k text, n int) returns text
language sql immutable as $$ select nullif(btrim(left(case when jsonb_typeof(p -> k) in ('string', 'number') then p ->> k end, n)), '') $$;
create or replace function public.jli(p jsonb, k text, n int, m int) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(left(x #>> '{}', m) order by i), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p -> k) = 'array' then p -> k else '[]' end) with ordinality e(x, i)
   where i <= n and jsonb_typeof(x) = 'string' $$;

-- a lesson typed by a teacher goes to other people's phones: only known fields, only plain text, no workbook tasks
create or replace function public.hw_syl_clean(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare b jsonb; r jsonb := '{}'; k text; v jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'bad input'; end if;
  select coalesce(jsonb_agg(jsonb_build_array(btrim(left(x ->> 0, 80)), btrim(left(x ->> 1, 160))) order by i), '[]'::jsonb) into v
    from jsonb_array_elements(case when jsonb_typeof(p -> 'vocab') = 'array' then p -> 'vocab' else '[]' end) with ordinality e(x, i)
   where i <= 120 and jsonb_typeof(x) = 'array' and btrim(coalesce(x ->> 0, '')) <> '' and btrim(coalesce(x ->> 1, '')) <> '';
  if jsonb_array_length(v) between 1 and 3 then raise exception 'at least 4 words'; end if;
  if p ? 'px' then       -- a ready Practice lesson: its materials come from the shared syllabus, the teacher only takes tasks out, renames, changes the words
    select d into b from hw_syllabus s join tch_cfg c on c.id = 1 and s.level = any (c.levels) where s.d ->> 'px' = p ->> 'px' limit 1;
    if b is null then raise exception 'bad lesson'; end if;
    foreach k in array array['lp', 'rp', 'wt', 'sp', 'vocab', 'gr', 'art'] loop if not p ? k then b := b - k; end if; end loop;
    if p ? 'vocab' and jsonb_array_length(v) > 0 then b := b || jsonb_build_object('vocab', v); end if;
    return b || jsonb_build_object('t', coalesce(jtx(p, 't', 120), ''), 'u', coalesce(jtx(p, 'u', 20), ''));
  end if;
  r := jsonb_build_object('u', jtx(p, 'u', 20), 't', jtx(p, 't', 120), 'sc', jtx(p, 'sc', 1500), 'scm', jtx(p, 'scm', 4000),
    'scw', case when jtx(p, 'scw', 4) ~ '^[1-9][0-9]{0,2}$' then jtx(p, 'scw', 4)::int end,
    'art', case when p ->> 'art' ~ '^(b1|b2|c1)-[0-9]{2}$' then p ->> 'art' end, 'gr', case when p ->> 'gr' ~ '^g[0-9]{2}$' then p ->> 'gr' end,
    'vocab', case when jsonb_array_length(v) > 0 then v end,
    'sp', case when jtx(p -> 'sp', 'topic', 200) is not null then jsonb_strip_nulls(jsonb_build_object('topic', jtx(p -> 'sp', 'topic', 200), 'qs', jli(p -> 'sp', 'qs', 15, 600),
          'cue', jtx(p -> 'sp', 'cue', 2000), 'cm', jtx(p -> 'sp', 'cm', 4000))) end);
  foreach k in array array['rd', 'ls'] loop
    if p -> k ->> 't' ~ '^[1-9][0-9]?$' and p -> k ->> 'p' ~ '^[1-6]$' and (p -> k ->> 't')::int <= 70 and not (k = 'rd' and p -> k ->> 'p' = '6') then
      r := r || jsonb_build_object(k, jsonb_build_object('t', (p -> k ->> 't')::int, 'p', (p -> k ->> 'p')::int)); end if;
  end loop;
  return jsonb_strip_nulls(r);
end $$;

create or replace function public.hw_syl_save(pw text, p_level text, p_n int, p_d jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true); lv text := trim(coalesce(p_level, ''));
begin
  if lv = '' or p_n is null or p_n < 1 or p_n > 500 then raise exception 'bad lesson'; end if;
  if t is not null then
    if not exists (select 1 from hw_levels where level = lv and teacher_id = t) then raise exception 'not your level'; end if;
    if p_n > 200 then raise exception 'bad lesson'; end if;
    if p_d is not null then p_d := hw_syl_clean(p_d); end if;
  end if;
  if p_d is null then delete from hw_syllabus where level = lv and n = p_n; return true; end if;
  if octet_length(p_d::text) > (case when t is null then 60000 else 20000 end) then raise exception 'too large'; end if;
  insert into hw_syllabus (level, n, d) values (lv, p_n, p_d)
  on conflict (level, n) do update set d = excluded.d;
  return true;
end $$;

-- the teacher's own syllabus: a copy of a shared one (p_from) or an empty one. The name ends with the login, so names never meet
create or replace function public.hw_syl_copy(pw text, p_from text, p_title text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true); lv text := btrim(left(regexp_replace(coalesce(p_title, ''), '[<>"''&|·\s]+', ' ', 'g'), 40));
begin
  if t is null then raise exception 'teachers only'; end if;
  if length(lv) < 2 then raise exception 'name required'; end if;
  if (select count(*) from hw_levels where teacher_id = t) >= 10 then raise exception 'too many levels'; end if;
  lv := lv || ' · ' || (select login from teachers where id = t);
  if exists (select 1 from hw_levels where level = lv) or exists (select 1 from hw_syllabus where level = lv) then raise exception 'name taken'; end if;
  if coalesce(p_from, '') <> '' and not tch_level(t, p_from) then raise exception 'not your level'; end if;
  insert into hw_levels (level, teacher_id, base) values (lv, t, coalesce((select base from hw_levels where level = p_from), nullif(p_from, '')));
  insert into hw_syllabus (level, n, d) select lv, n, d from hw_syllabus where level = p_from;
  return lv;
end $$;

create or replace function public.hw_syl_drop(pw text, p_level text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true);
begin
  if t is null or not exists (select 1 from hw_levels where level = p_level and teacher_id = t) then raise exception 'not your level'; end if;
  if exists (select 1 from hw_groups where level = p_level) then raise exception 'level in use'; end if;
  delete from hw_syllabus where level = p_level; delete from hw_levels where level = p_level; return true;
end $$;

create or replace function public.hw_plan_get(pw text, p_level text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not tch_level(tch_id(pw, true), p_level) then raise exception 'not your level'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('n', n, 'd', d) order by n) from hw_plans where level = coalesce((select base from hw_levels where level = p_level), p_level)), '[]'::jsonb);
end $$;

-- the teacher changes their own password; other devices are logged out
create or replace function public.t_pw(pw text, p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw);
begin
  if t is null then raise exception 'teachers only'; end if;
  if adm_blocked() then raise exception 'too many tries'; end if;
  if length(coalesce(p_new, '')) < 8 or length(p_new) > 72 then raise exception 'password: at least 8 characters'; end if;
  if not exists (select 1 from teachers where id = t and pw_hash = extensions.crypt(coalesce(p_old, ''), pw_hash)) then
    perform adm_fail('teacher'); return false; end if;                               -- false, not an error: the failed try stays written
  update teachers set pw_hash = extensions.crypt(p_new, extensions.gen_salt('bf')) where id = t;
  delete from teacher_sessions where teacher_id = t and token_hash <> encode(extensions.digest(pw, 'sha256'), 'hex');
  return true;
end $$;

-- group bot (service role): may this teacher open this photo / recording? Only work handed in to one of their own groups
create or replace function public.hw_file_ok(p_pw text, p_path text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(p_pw);
begin
  if t is null then return true; end if;
  if coalesce(p_path, '') !~ '^[0-9a-f-]{36}/[A-Za-z0-9_.-]{1,80}$' then raise exception 'bad file'; end if;
  if not exists (select 1 from hw_done x join hw_lessons l on l.id = x.lesson_id join hw_groups g on g.id = l.group_id
                  where x.student_id = split_part(p_path, '/', 1)::uuid and g.teacher_id = t and strpos(x.d::text, '"' || p_path || '"') > 0) then raise exception 'not your student'; end if;
  return true;
end $$;

-- the old group bot sends every password to hw_auth: a teacher token stops there at once and is not counted as a wrong admin password
select pg_temp.swap('public.hw_auth(uuid, text, text)', 'if coalesce(p_pw, '''') <> '''' then', 'if p_pw like ''t:%'' then raise exception ''admin only''; end if; if coalesce(p_pw, '''') <> '''' then');

-- a teacher opens a lesson of their syllabus with a student's eyes: the key of one Reading / Listening test (r:12, l:12), article or grammar lesson.
-- Nothing new is given away: their own student account (t_link) and their students have Premium. Off together with it (tch_cfg.prem)
create or replace function public.t_item_key(pw text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true);
begin
  if t is not null then
    if not coalesce((select prem from tch_cfg where id = 1), false) then raise exception 'premium required'; end if;
    -- only what stands in a syllabus open to this teacher, and not hundreds a day
    if not exists (select 1 from hw_syllabus y where tch_level(t, y.level) and p_what in ('art:' || (y.d ->> 'art'), 'gr:' || (y.d ->> 'gr'), 'r:' || (y.d -> 'rd' ->> 't'), 'l:' || (y.d -> 'ls' ->> 't'))) then raise exception 'not your level'; end if;
    if rate_add('tkey:' || t::text, 86400, 1) > 60 then raise exception 'limit'; end if;
  end if;
  if p_what ~ '^(art:(b1|b2|c1)-[0-9]{2}|gr:g[0-9]{2})$' then return content_key(p_what); end if;
  if p_what ~ '^r:[0-9]{1,2}$' then return (select k from reading_keys where test_no = split_part(p_what, ':', 2)::int); end if;
  if p_what ~ '^l:[0-9]{1,2}$' then return (select k from listening_keys where test_no = split_part(p_what, ':', 2)::int); end if;
  raise exception 'bad input';
end $$;

-- the teacher's own student account gets Premium too: proven by being logged in to both at once (a phone number proves nothing, sign-up does not check it)
create or replace function public.t_link(pw text, p_sid uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true); s students;
begin
  if t is null then raise exception 'teachers only'; end if;
  s := st_check(p_sid, p_pin);
  -- one account a month, so that Premium is not passed around; the admin can free it (a_tch_sub 'unlink')
  if exists (select 1 from teachers where id = t and student_id is distinct from s.id and linked_at > now() - interval '30 days') then raise exception 'linked recently'; end if;
  update teachers set student_id = s.id, linked_at = case when student_id = s.id then linked_at else now() end where id = t;
  return true;
end $$;

-- a teacher token never reaches the admin's failed-password counter
select pg_temp.swap('public.teacher_ok(text)', 'if coalesce(pw, '''') = '''' then return false; end if;', 'if coalesce(pw, '''') = '''' or pw like ''t:%'' then return false; end if;');

-- reports for a teacher: homework only, not the student's other practice, not their Premium
create or replace function public.tch_rep(pw text, j jsonb) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select case when pw like 't:%' then jsonb_build_object('work', jsonb_build_object('hw', j -> 'work' -> 'hw')) else j end $$;
select pg_temp.swap('public.a_rep_student(text, uuid, date, date)', '''work'', rep_work(s.id, f, t)', '''work'', tch_rep(pw, jsonb_build_object(''work'', rep_work(s.id, f, t))) -> ''work''');
select pg_temp.swap('public.a_rep_student(text, uuid, date, date)', '''prem'', coalesce(s.premium_until > now(), false), ''until'', s.premium_until', '''prem'', pw not like ''t:%'' and coalesce(s.premium_until > now(), false), ''until'', case when pw not like ''t:%'' then s.premium_until end');
select pg_temp.swap('public.a_rep_group(text, uuid, date, date)', '''prem'', coalesce(s.premium_until > now(), false), ''act''', '''prem'', pw not like ''t:%'' and coalesce(s.premium_until > now(), false), ''act''');
select pg_temp.swap('public.a_rep_group(text, uuid, date, date)', '''work'', jsonb_set(rep_work(s.id, f, t) - ''tests'', ''{hw,ls}'', ''[]''::jsonb, false)', '''work'', tch_rep(pw, jsonb_build_object(''work'', jsonb_set(rep_work(s.id, f, t) - ''tests'', ''{hw,ls}'', ''[]''::jsonb, false))) -> ''work''');

-- ---------- rights ----------
revoke all on function public.tch_on(public.teachers), public.tch_id(text, boolean), public.tch_own(text, uuid, boolean), public.tch_own_st(text, uuid, boolean), public.auth_tid(text),
  public.tch_sync(), public.tch_gone(), public.tch_seats(), public.tch_prem(uuid), public.rd_premium(public.students), public.plan_tier(public.students), public.tch_price(int), public.tch_me(uuid),
  public.tch_level(uuid, text), public.hw_syl_clean(jsonb), public.jtx(jsonb, text, int), public.jli(jsonb, text, int, int), public.hw_file_ok(text, text), public.tch_rep(text, jsonb) from public, anon, authenticated;
grant execute on function public.hw_file_ok(text, text) to service_role;
revoke all on function public.a_tch_list(text), public.a_tch_sub(text, uuid, jsonb), public.a_tch_cfg(text, jsonb), public.hw_adm(text), public.hw_group_save(text, jsonb), public.hw_group_del(text, uuid),
  public.hw_unlink(text, uuid), public.hw_member_del(text, uuid), public.hw_student(text, uuid), public.hw_syl_get(text, text), public.hw_syl_save(text, text, int, jsonb),
  public.hw_syl_copy(text, text, text), public.hw_syl_drop(text, text), public.hw_plan_get(text, text), public.t_pw(text, text, text), public.t_item_key(text, text), public.t_link(text, uuid, text) from public;
grant execute on function public.a_tch_list(text), public.a_tch_sub(text, uuid, jsonb), public.a_tch_cfg(text, jsonb), public.hw_adm(text), public.hw_group_save(text, jsonb), public.hw_group_del(text, uuid),
  public.hw_unlink(text, uuid), public.hw_member_del(text, uuid), public.hw_student(text, uuid), public.hw_syl_get(text, text), public.hw_syl_save(text, text, int, jsonb),
  public.hw_syl_copy(text, text, text), public.hw_syl_drop(text, text), public.hw_plan_get(text, text), public.t_pw(text, text, text), public.t_item_key(text, text), public.t_link(text, uuid, text) to anon, authenticated;

select 'ok: teacher_1224' as result;
