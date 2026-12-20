-- >>> OLD-FILE-GUARD (2026-12-16; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u login / toʻlov / admin kalit funksiyalarining
--     eski (kuchsiz) versiyasini qaytaradi. Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. On a database that already has the security fixes (function adm_blocked exists) it stops at once
--     and changes nothing (the SQL Editor runs the whole file as one transaction). Fresh database: runs normally.
do $guard$
begin
  if to_regprocedure('public.adm_blocked()') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD

-- CEFRprep: "Uyga vazifa" (homework for centre groups) + group Telegram bot (2026-12-11).
-- Run once in the CEFRprep Supabase project: SQL Editor -> New query -> paste everything -> Run. Safe to run again.
--
-- What it adds:
--  * hw_groups   - centre groups: name, level, the code students type, lesson days/time, Telegram group chat.
--  * hw_members  - which student is in which group (a student enters the group code once on the site).
--  * hw_syllabus - the homework of every lesson of a level (workbook pages, vocabulary test, speaking, script, article).
--  * hw_lessons  - lessons that have taken place: the group bot posts that lesson's homework when the lesson ends.
--  * hw_wb       - each student's answers typed on the workbook pages.
--  * hw_done     - finished homework tasks (vocabulary test, speaking, script, article).
--  * private Storage buckets "workbook" (page images) and "hw-audio" (speaking recordings, deleted after 30 days).
--  * a schedule that wakes the group bot every 5 minutes (homework, 3 reports, reminders 3 h and 1 h before a lesson).

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------- tables ----------
create table if not exists public.hw_cfg (
  id int primary key default 1 check (id = 1),
  key text not null default encode(extensions.gen_random_bytes(18), 'hex'),  -- secret between this database and the bot
  fn_url text not null,
  bot text,          -- bot username, filled in by <bot URL>?setup=1
  site text not null default 'https://xurshidrasulov189-creator.github.io/cefrzone-mock/'
);
insert into public.hw_cfg (id, fn_url)
values (1, 'https://mllfxpawvuzvdiuwqqsj.supabase.co/functions/v1/group-bot')
on conflict (id) do nothing;

create table if not exists public.hw_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level text not null default 'Pre-Intermediate',
  code text not null unique,                                                       -- students type this on the site
  link text not null unique default upper(encode(extensions.gen_random_bytes(3), 'hex')),  -- /ulash <link> in the Telegram group
  days int[] not null default '{1,3,5}',            -- ISO weekdays: 1 = Monday ... 7 = Sunday
  t_start time not null default '14:00',            -- Tashkent time
  dur int not null default 90 check (dur between 15 and 600),
  start_date date not null default (now() at time zone 'Asia/Tashkent')::date,
  next_n int not null default 1,                    -- the syllabus lesson the next finished lesson gets
  chat text, chat_title text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.hw_members (
  student_id uuid primary key references public.students(id) on delete cascade,
  group_id uuid not null references public.hw_groups(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists hw_members_g on public.hw_members (group_id);
create table if not exists public.hw_syllabus (
  level text not null,
  n int not null,
  d jsonb not null default '{}'::jsonb,
  primary key (level, n)
);
create table if not exists public.hw_lessons (
  id bigserial primary key,
  group_id uuid not null references public.hw_groups(id) on delete cascade,
  n int not null,
  at timestamptz not null,              -- when the lesson ended (homework given)
  posted boolean not null default false,
  reports int not null default 0,
  created_at timestamptz not null default now(),
  unique (group_id, at)
);
create index if not exists hw_lessons_g on public.hw_lessons (group_id, at desc);
create table if not exists public.hw_wb (
  student_id uuid not null references public.students(id) on delete cascade,
  page int not null check (page between 1 and 200),
  items jsonb not null default '[]'::jsonb,
  done boolean not null default false,
  at timestamptz not null default now(),
  primary key (student_id, page)
);
create table if not exists public.hw_done (
  student_id uuid not null references public.students(id) on delete cascade,
  lesson_id bigint not null references public.hw_lessons(id) on delete cascade,
  task text not null,
  d jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  primary key (student_id, lesson_id, task)
);
create table if not exists public.hw_sent (
  group_id uuid not null references public.hw_groups(id) on delete cascade,
  at timestamptz not null,
  k text not null,
  primary key (group_id, at, k)
);
alter table public.hw_cfg enable row level security;
alter table public.hw_groups enable row level security;
alter table public.hw_members enable row level security;
alter table public.hw_syllabus enable row level security;
alter table public.hw_lessons enable row level security;
alter table public.hw_wb enable row level security;
alter table public.hw_done enable row level security;
alter table public.hw_sent enable row level security;

-- private buckets (no public access; the bot hands out short signed links)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workbook', 'workbook', false, 2000000, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = false;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hw-audio', 'hw-audio', false, 6000000, array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'])
on conflict (id) do update set public = false;

-- ---------- time helpers (Tashkent, no daylight saving) ----------
create or replace function public.hw_ts(p_day date, p_t time) returns timestamptz
language sql immutable as $$ select (p_day + p_t) at time zone 'Asia/Tashkent' $$;

-- the next lesson START after p_after
create or replace function public.hw_next(g public.hw_groups, p_after timestamptz) returns timestamptz
language sql stable as $$
  select min(hw_ts(d::date, g.t_start))
    from generate_series(greatest(g.start_date, (p_after at time zone 'Asia/Tashkent')::date),
                         greatest(g.start_date, (p_after at time zone 'Asia/Tashkent')::date) + 14, interval '1 day') d
   where extract(isodow from d)::int = any (g.days) and hw_ts(d::date, g.t_start) > p_after;
$$;

-- the END of the last lesson that has finished by p_now
create or replace function public.hw_prev_end(g public.hw_groups, p_now timestamptz) returns timestamptz
language sql stable as $$
  select max(hw_ts(d::date, g.t_start) + make_interval(mins => g.dur))
    from generate_series((p_now at time zone 'Asia/Tashkent')::date - 14, (p_now at time zone 'Asia/Tashkent')::date, interval '1 day') d
   where d::date >= g.start_date and extract(isodow from d)::int = any (g.days)
     and hw_ts(d::date, g.t_start) + make_interval(mins => g.dur) <= p_now;
$$;

-- ---------- homework status ----------
-- the tasks of a lesson: wb (workbook pages), vt (vocabulary test of the unit), vocab (teacher's words), sp (speaking), art (article), sc (script), sh (shadowing), dc (dictation)
create or replace function public.hw_tasks(d jsonb) returns text[]
language sql immutable as $$
  select array_remove(array[
    case when jsonb_array_length(coalesce(d -> 'wb', '[]')) > 0 then 'wb' end,
    case when coalesce(d ->> 'vt', '') <> '' then 'vt' end,
    case when jsonb_array_length(coalesce(d -> 'vocab', '[]')) > 0 then 'vocab' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' then 'sp' end,
    case when coalesce(d ->> 'art', '') <> '' then 'art' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' or coalesce(d ->> 'sc', '') <> '' then 'sc' end,
    case when coalesce(d ->> 'sh', '') <> '' then 'sh' end,
    case when coalesce(d ->> 'dc', '') <> '' then 'dc' end], null);
$$;

create or replace function public.hw_lesson_d(p_lesson bigint) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(s.d, '{}'::jsonb) from hw_lessons l join hw_groups g on g.id = l.group_id
    left join hw_syllabus s on s.level = g.level and s.n = l.n where l.id = p_lesson;
$$;

-- per task: true/false; wb also gives pages done / total
create or replace function public.hw_status(p_sid uuid, p_lesson bigint) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare d jsonb := hw_lesson_d(p_lesson); t text; r jsonb := '{}'::jsonb; nd int; nt int;
begin
  foreach t in array hw_tasks(d) loop
    if t = 'wb' then
      select count(*) into nd from jsonb_array_elements_text(d -> 'wb') p
       where exists (select 1 from hw_wb w where w.student_id = p_sid and w.page = p::int and w.done);
      nt := jsonb_array_length(d -> 'wb');
      r := r || jsonb_build_object('wb', nd >= nt, 'wbn', nd, 'wbt', nt);
    else
      r := r || jsonb_build_object(t, exists (select 1 from hw_done x where x.student_id = p_sid and x.lesson_id = p_lesson and x.task = t));
    end if;
  end loop;
  return r;
end $$;

create or replace function public.hw_all_done(st jsonb) returns boolean
language sql immutable as $$
  select not exists (select 1 from jsonb_each(st) e where e.key not in ('wbn', 'wbt') and e.value = 'false'::jsonb);
$$;

-- ---------- student side ----------
create or replace function public.hw_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g hw_groups;
begin
  s := st_check(p_sid, p_pin);
  select hg.* into g from hw_members m join hw_groups hg on hg.id = m.group_id where m.student_id = s.id;
  if g.id is null then return jsonb_build_object('group', null, 'name', s.name); end if;
  return jsonb_build_object(
    'name', s.name,
    'group', jsonb_build_object('name', g.name, 'level', g.level, 'days', g.days, 't', to_char(g.t_start, 'HH24:MI'), 'dur', g.dur,
                                'next', hw_next(g, now()), 'bot', (select bot from hw_cfg where id = 1)),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at,
        'due', hw_next(g, l.at), 'd', coalesce(sy.d, '{}'::jsonb), 'st', hw_status(s.id, l.id),
        'done', coalesce((select jsonb_object_agg(x.task, x.d) from hw_done x where x.student_id = s.id and x.lesson_id = l.id), '{}'::jsonb))
        order by l.at desc)
      from (select * from hw_lessons where group_id = g.id order by at desc limit 40) l
      left join hw_syllabus sy on sy.level = g.level and sy.n = l.n), '[]'::jsonb),
    'wb', coalesce((select jsonb_object_agg(w.page, jsonb_build_object('items', w.items, 'done', w.done)) from hw_wb w where w.student_id = s.id), '{}'::jsonb));
end $$;

create or replace function public.hw_join(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g hw_groups;
begin
  s := st_check(p_sid, p_pin);
  select * into g from hw_groups where upper(code) = upper(trim(p_code)) and active;
  if g.id is null then raise exception 'wrong code'; end if;
  insert into hw_members (student_id, group_id) values (s.id, g.id)
  on conflict (student_id) do update set group_id = excluded.group_id, joined_at = now();
  return jsonb_build_object('group', g.name);
end $$;

-- workbook pages given to this student's group so far
create or replace function public.hw_pages(p_sid uuid) returns int[]
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(array_agg(distinct p::int order by p::int), '{}'::int[])
    from hw_members m join hw_groups g on g.id = m.group_id and g.active
    join hw_lessons l on l.group_id = g.id
    join hw_syllabus sy on sy.level = g.level and sy.n = l.n
    cross join lateral jsonb_array_elements_text(coalesce(sy.d -> 'wb', '[]'::jsonb)) p
   where m.student_id = p_sid;
$$;
revoke all on function public.hw_pages(uuid) from public, anon, authenticated;

create or replace function public.hw_wb_save(p_sid uuid, p_pin text, p_page int, p_items jsonb, p_done boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_members where student_id = s.id) then raise exception 'not in a group'; end if;
  if not (p_page = any (hw_pages(s.id))) then raise exception 'page not given'; end if;
  if jsonb_typeof(p_items) <> 'array' or octet_length(p_items::text) > 30000 then raise exception 'too large'; end if;
  insert into hw_wb (student_id, page, items, done, at) values (s.id, p_page, p_items, p_done and jsonb_array_length(p_items) > 0, now())
  on conflict (student_id, page) do update set items = excluded.items, done = excluded.done, at = now();
  return true;
end $$;

-- finish a task. Tasks open strictly one by one (hw_tasks order), the workbook first.
create or replace function public.hw_task(p_sid uuid, p_pin text, p_lesson bigint, p_task text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d jsonb; st jsonb; w int; nq int;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_lessons l join hw_members m on m.group_id = l.group_id where l.id = p_lesson and m.student_id = s.id) then
    raise exception 'not your lesson';
  end if;
  d := hw_lesson_d(p_lesson);
  if not (p_task = any (hw_tasks(d))) or p_task = 'wb' then raise exception 'bad task'; end if;
  st := hw_status(s.id, p_lesson);
  if st ? 'wb' and not (st ->> 'wb')::boolean then raise exception 'workbook first'; end if;
  -- strict chain: every task before this one must be done
  if exists (select 1 from unnest(hw_tasks(d)) with ordinality t(k, i)
             where i < array_position(hw_tasks(d), p_task) and not coalesce((st ->> k)::boolean, false)) then
    raise exception 'previous task first';
  end if;
  if octet_length(coalesce(p_d, '{}')::text) > 20000 then raise exception 'too large'; end if;
  if p_task in ('vt', 'vocab') and not coalesce((p_d ->> 'ok')::boolean, false) then raise exception 'not passed'; end if;
  if p_task = 'art' and coalesce((p_d ->> 's')::numeric, 0) < 0.6 * greatest(coalesce((p_d ->> 'n')::numeric, 1), 1) then raise exception 'not passed'; end if;
  if p_task in ('sh', 'dc') and coalesce((p_d ->> 's')::numeric, 0) < 80 then raise exception 'not passed'; end if;
  if p_task = 'sc' then
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < 220 then raise exception 'too short'; end if;
  end if;
  if p_task = 'sp' then
    if jsonb_typeof(p_d -> 'paths') = 'array' then -- one recording per question (+ the cue card)
      if exists (select 1 from jsonb_array_elements_text(p_d -> 'paths') x where x not like s.id::text || '/%') then raise exception 'no recording'; end if;
      nq := greatest(jsonb_array_length(coalesce(d -> 'sp' -> 'qs', '[]')) + case when coalesce(d -> 'sp' ->> 'cue', '') <> '' then 1 else 0 end, 1);
      if jsonb_array_length(p_d -> 'paths') < nq then raise exception 'answer every question'; end if;
      p_d := p_d || jsonb_build_object('path', p_d -> 'paths' ->> 0);
    elsif coalesce(p_d ->> 'path', '') not like s.id::text || '/%' then raise exception 'no recording'; end if;
  end if;
  insert into hw_done (student_id, lesson_id, task, d) values (s.id, p_lesson, p_task, coalesce(p_d, '{}'))
  on conflict (student_id, lesson_id, task) do update set d = excluded.d, at = now();
  return hw_status(s.id, p_lesson);
end $$;

-- for the bot (service role only): may this caller see workbook pages / upload a recording?
create or replace function public.hw_auth(p_sid uuid, p_pin text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  if coalesce(p_pw, '') <> '' then
    if teacher_ok(p_pw) then return jsonb_build_object('admin', true, 'name', 'Admin'); end if;
    raise exception 'wrong password';
  end if;
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = s.id and g.active) then
    raise exception 'not in a group';
  end if;
  return jsonb_build_object('sid', s.id, 'name', s.name, 'pages', to_jsonb(hw_pages(s.id)));
end $$;

-- ---------- admin ----------
create or replace function public.hw_adm(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'groups', coalesce((select jsonb_agg(to_jsonb(g) || jsonb_build_object('t_start', to_char(g.t_start, 'HH24:MI'),
        'members', (select count(*) from hw_members m where m.group_id = g.id), 'next', hw_next(g, now()),
        'lessons', (select count(*) from hw_lessons l where l.group_id = g.id)) order by g.created_at) from hw_groups g), '[]'::jsonb),
    'levels', coalesce((select jsonb_object_agg(level, c) from (select level, count(*) c from hw_syllabus group by level) x), '{}'::jsonb),
    'cfg', (select jsonb_build_object('bot', bot, 'fn', fn_url, 'site', site) from hw_cfg where id = 1));
end $$;

create or replace function public.hw_group_save(pw text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups; c text := upper(trim(coalesce(p ->> 'code', '')));
begin
  perform admin_only(pw);
  if length(c) < 4 or c !~ '^[A-Z0-9-]+$' then raise exception 'code: 4+ letters or digits'; end if;
  if coalesce(trim(p ->> 'name'), '') = '' then raise exception 'name required'; end if;
  if (p ->> 'id') is null then
    insert into hw_groups (name, level, code, days, t_start, dur, start_date, next_n, active)
    values (trim(p ->> 'name'), coalesce(nullif(p ->> 'level', ''), 'Pre-Intermediate'), c,
            coalesce((select array_agg(x::int) from jsonb_array_elements_text(p -> 'days') x), '{1,3,5}'),
            coalesce((p ->> 't_start')::time, '14:00'), coalesce((p ->> 'dur')::int, 90),
            coalesce((p ->> 'start_date')::date, tz_date()), coalesce((p ->> 'next_n')::int, 1), coalesce((p ->> 'active')::boolean, true))
    returning * into g;
  else
    update hw_groups set name = trim(p ->> 'name'), level = coalesce(nullif(p ->> 'level', ''), level), code = c,
      days = coalesce((select array_agg(x::int) from jsonb_array_elements_text(p -> 'days') x), days),
      t_start = coalesce((p ->> 't_start')::time, t_start), dur = coalesce((p ->> 'dur')::int, dur),
      start_date = coalesce((p ->> 'start_date')::date, start_date), next_n = coalesce((p ->> 'next_n')::int, next_n),
      active = coalesce((p ->> 'active')::boolean, active)
    where id = (p ->> 'id')::uuid returning * into g;
  end if;
  return to_jsonb(g);
end $$;

create or replace function public.hw_group_del(pw text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); delete from hw_groups where id = p_id; return true; end $$;

create or replace function public.hw_unlink(pw text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); update hw_groups set chat = null, chat_title = null where id = p_id; return true; end $$;

-- one group: members and their status for the last lessons
create or replace function public.hw_group_view(pw text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at, 'posted', l.posted, 'reports', l.reports) order by l.at desc)
       from (select * from hw_lessons where group_id = p_id order by at desc limit 12) l), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('sid', s.id, 'name', s.name, 'phone', s.phone, 'joined', m.joined_at,
        'st', (select coalesce(jsonb_object_agg(l.id, hw_status(s.id, l.id)), '{}'::jsonb)
                 from (select id from hw_lessons where group_id = p_id order by at desc limit 12) l)) order by s.name)
       from hw_members m join students s on s.id = m.student_id where m.group_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.hw_member_del(pw text, p_sid uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); delete from hw_members where student_id = p_sid; return true; end $$;

-- everything one student has handed in
create or replace function public.hw_student(pw text, p_sid uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'name', (select name from students where id = p_sid),
    'wb', coalesce((select jsonb_object_agg(page, jsonb_build_object('items', items, 'done', done, 'at', at)) from hw_wb where student_id = p_sid), '{}'::jsonb),
    'done', coalesce((select jsonb_agg(jsonb_build_object('lesson', x.lesson_id, 'n', l.n, 'task', x.task, 'd', x.d, 'at', x.at) order by x.at desc)
       from hw_done x join hw_lessons l on l.id = x.lesson_id where x.student_id = p_sid), '[]'::jsonb));
end $$;

create or replace function public.hw_syl_get(pw text, p_level text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return coalesce((select jsonb_agg(jsonb_build_object('n', n, 'd', d) order by n) from hw_syllabus where level = p_level), '[]'::jsonb);
end $$;

create or replace function public.hw_syl_save(pw text, p_level text, p_n int, p_d jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if coalesce(trim(p_level), '') = '' or p_n < 1 or p_n > 500 then raise exception 'bad lesson'; end if;
  if p_d is null then delete from hw_syllabus where level = p_level and n = p_n; return true; end if;
  if octet_length(p_d::text) > 60000 then raise exception 'too large'; end if;
  insert into hw_syllabus (level, n, d) values (trim(p_level), p_n, p_d)
  on conflict (level, n) do update set d = excluded.d;
  return true;
end $$;

-- "post now": give the next lesson's homework immediately (the bot sends it within 5 minutes)
create or replace function public.hw_post_now(pw text, p_id uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups;
begin
  perform admin_only(pw);
  select * into g from hw_groups where id = p_id for update;
  if not exists (select 1 from hw_syllabus where level = g.level and n = g.next_n) then raise exception 'no lesson % in the syllabus', g.next_n; end if;
  insert into hw_lessons (group_id, n, at) values (g.id, g.next_n, now());
  update hw_groups set next_n = next_n + 1 where id = g.id;
  return g.next_n;
end $$;

-- ---------- bot side (service role only) ----------
create or replace function public.hw_key_ok(p_key text) returns void
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if p_key is null or p_key <> (select key from hw_cfg where id = 1) then raise exception 'bad key'; end if;
end $$;

create or replace function public.hw_set_bot(p_bot text, p_url text) returns boolean
language sql security definer set search_path = public, extensions as $$
  update hw_cfg set bot = p_bot, fn_url = coalesce(nullif(p_url, ''), fn_url) where id = 1 returning true;
$$;

create or replace function public.hw_cfg_key() returns text
language sql stable security definer set search_path = public, extensions as $$ select key from hw_cfg where id = 1 $$;

-- "/ulash ABC123" typed in a Telegram group
create or replace function public.hw_link_chat(p_link text, p_chat text, p_title text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups;
begin
  update hw_groups set chat = p_chat, chat_title = left(p_title, 120) where upper(link) = upper(trim(p_link)) returning * into g;
  if g.id is null then return null; end if;
  return jsonb_build_object('name', g.name, 'level', g.level, 'days', g.days, 't', to_char(g.t_start, 'HH24:MI'));
end $$;

-- the report rows of a lesson: every member with their status
create or replace function public.hw_report_rows(p_lesson bigint) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'st', hw_status(s.id, p_lesson)) order by s.name), '[]'::jsonb)
    from hw_lessons l join hw_members m on m.group_id = l.group_id join students s on s.id = m.student_id
   where l.id = p_lesson and m.joined_at <= now();
$$;

-- every 5 minutes: what should the bot send now? Marks everything it returns as sent.
create or replace function public.hw_due(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups; e timestamptz; nx timestamptz; l hw_lessons; jobs jsonb := '[]'::jsonb; slots timestamptz[]; k int; r timestamptz;
  site text := (select site from hw_cfg where id = 1);
begin
  perform hw_key_ok(p_key);
  for g in select * from hw_groups where active and chat is not null for update skip locked loop
    -- 1. a lesson has just ended: its homework is given (only lessons that ended within the last 6 hours)
    e := hw_prev_end(g, now());
    -- 2026-12-20 (Islamov): exam days. A syllabus row with d.exam and d.after = N (e.g. n 100 "Mid-course exam" after
    -- lesson 14 = 6C) takes the first class after lesson N: no lesson, no homework, no reports (posted, reports = 3).
    if e is not null and e > now() - interval '6 hours' and e > g.created_at
       and not exists (select 1 from hw_lessons where group_id = g.id and at >= e - make_interval(mins => g.dur)) then
      select s.n into k from hw_syllabus s
       where s.level = g.level and s.d ? 'exam' and (s.d ->> 'after') ~ '^\d+$' and (s.d ->> 'after')::int = g.next_n - 1
         and not exists (select 1 from hw_lessons x where x.group_id = g.id and x.n = s.n) order by s.n limit 1;
      if k is not null then
        insert into hw_lessons (group_id, n, at, posted, reports) values (g.id, k, e, true, 3) on conflict do nothing;
      elsif exists (select 1 from hw_syllabus where level = g.level and n = g.next_n) then
        insert into hw_lessons (group_id, n, at) values (g.id, g.next_n, e) on conflict do nothing;
        update hw_groups set next_n = next_n + 1 where id = g.id;
      end if;
    end if;
    -- 2. homework not posted yet
    for l in select * from hw_lessons where group_id = g.id and not posted and at > now() - interval '12 hours' order by at loop
      jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'hw', 'chat', g.chat, 'group', g.name, 'n', l.n,
        'd', (select d from hw_syllabus where level = g.level and n = l.n), 'due', hw_next(g, l.at), 'site', site));
      update hw_lessons set posted = true where id = l.id;
    end loop;
    update hw_lessons set posted = true where group_id = g.id and not posted and at <= now() - interval '12 hours';
    -- 3. three reports between the lesson and the next one (only 08:00-21:59 Tashkent, the last one before the next lesson)
    select * into l from hw_lessons where group_id = g.id and posted order by at desc limit 1;
    if l.id is not null and l.reports < 3 then
      nx := hw_next(g, l.at);
      if nx is not null and now() < nx then
        select array_agg(t order by t) into slots
          from generate_series(l.at + interval '30 min', nx - interval '75 min', interval '15 min') t
         where extract(hour from t at time zone 'Asia/Tashkent') between 8 and 21;
        if coalesce(array_length(slots, 1), 0) > 0 then
          k := l.reports + 1;
          r := slots[greatest(1, ceil(array_length(slots, 1) * k / 3.0)::int)];
          if k < 3 then r := slots[greatest(1, ceil(array_length(slots, 1) * k / 4.0)::int)]; end if;
          if now() >= r then
            jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rep', 'chat', g.chat, 'group', g.name, 'n', l.n, 'i', k,
              'rows', hw_report_rows(l.id), 'due', nx, 'site', site));
            update hw_lessons set reports = k where id = l.id;
          end if;
        end if;
      end if;
    end if;
    -- 4. reminders 3 hours and 1 hour before the next lesson
    nx := hw_next(g, now());
    if nx is not null then
      if now() >= nx - interval '1 hour' then
        insert into hw_sent (group_id, at, k) values (g.id, nx, 'r1') on conflict do nothing;
        if found then
          insert into hw_sent (group_id, at, k) values (g.id, nx, 'r3') on conflict do nothing;
          jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rem', 'chat', g.chat, 'group', g.name, 'h', 1, 'at', nx, 'site', site));
        end if;
      elsif now() >= nx - interval '3 hours' then
        insert into hw_sent (group_id, at, k) values (g.id, nx, 'r3') on conflict do nothing;
        if found then
          jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rem', 'chat', g.chat, 'group', g.name, 'h', 3, 'at', nx, 'site', site));
        end if;
      end if;
    end if;
  end loop;
  delete from hw_sent where at < now() - interval '30 days';
  return jobs;
end $$;

-- speaking recordings older than 30 days (the bot deletes the files, then calls hw_audio_gone)
create or replace function public.hw_old_audio(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform hw_key_ok(p_key);
  return coalesce((select jsonb_agg(distinct p) from (select d from hw_done where task = 'sp' and at < now() - interval '30 days'
    and coalesce(d ->> 'path', '') <> '' and not coalesce((d ->> 'gone')::boolean, false) limit 100) x
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(x.d -> 'paths') = 'array' then x.d -> 'paths' else jsonb_build_array(x.d ->> 'path') end) p), '[]'::jsonb);
end $$;
create or replace function public.hw_audio_gone(p_key text, p_paths jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  perform hw_key_ok(p_key);
  update hw_done set d = d || '{"gone": true}'::jsonb where task = 'sp' and d ->> 'path' in (select jsonb_array_elements_text(p_paths));
  get diagnostics n = row_count; return n;
end $$;
create or replace function public.hw_audio_gone(p_key text, p_paths jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  perform hw_key_ok(p_key);
  update hw_done set d = d || '{"gone": true}'::jsonb where task = 'sp' and d ->> 'path' in (select jsonb_array_elements_text(p_paths));
  get diagnostics n = row_count; return n;
end $$;

-- the 5-minute wake-up
create or replace function public.hw_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if (select bot from hw_cfg where id = 1) is null then return; end if;
  if not exists (select 1 from hw_groups where active and chat is not null) then return; end if;
  perform net.http_post(url := (select fn_url from hw_cfg where id = 1),
    body := jsonb_build_object('tick', (select key from hw_cfg where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
select cron.unschedule('cp-homework') where exists (select 1 from cron.job where jobname = 'cp-homework');
select cron.schedule('cp-homework', '*/5 * * * *', 'select public.hw_fire()');

-- ---------- permissions ----------
revoke all on function public.hw_ts(date, time), public.hw_next(public.hw_groups, timestamptz), public.hw_prev_end(public.hw_groups, timestamptz),
  public.hw_tasks(jsonb), public.hw_lesson_d(bigint), public.hw_status(uuid, bigint), public.hw_all_done(jsonb),
  public.hw_me(uuid, text), public.hw_join(uuid, text, text), public.hw_wb_save(uuid, text, int, jsonb, boolean),
  public.hw_task(uuid, text, bigint, text, jsonb), public.hw_auth(uuid, text, text), public.hw_adm(text), public.hw_group_save(text, jsonb),
  public.hw_group_del(text, uuid), public.hw_unlink(text, uuid), public.hw_group_view(text, uuid), public.hw_member_del(text, uuid),
  public.hw_student(text, uuid), public.hw_syl_get(text, text), public.hw_syl_save(text, text, int, jsonb), public.hw_post_now(text, uuid),
  public.hw_key_ok(text), public.hw_set_bot(text, text), public.hw_cfg_key(), public.hw_link_chat(text, text, text),
  public.hw_report_rows(bigint), public.hw_due(text), public.hw_old_audio(text), public.hw_audio_gone(text, jsonb), public.hw_fire()
  from public, anon, authenticated;
grant execute on function public.hw_me(uuid, text), public.hw_join(uuid, text, text), public.hw_wb_save(uuid, text, int, jsonb, boolean),
  public.hw_task(uuid, text, bigint, text, jsonb), public.hw_adm(text), public.hw_group_save(text, jsonb), public.hw_group_del(text, uuid),
  public.hw_unlink(text, uuid), public.hw_group_view(text, uuid), public.hw_member_del(text, uuid), public.hw_student(text, uuid),
  public.hw_syl_get(text, text), public.hw_syl_save(text, text, int, jsonb), public.hw_post_now(text, uuid) to anon, authenticated;
grant execute on function public.hw_auth(uuid, text, text), public.hw_set_bot(text, text), public.hw_cfg_key(), public.hw_link_chat(text, text, text),
  public.hw_due(text), public.hw_old_audio(text), public.hw_audio_gone(text, jsonb) to service_role;

-- ---------- Pre-Intermediate syllabus (31 lessons, from Islamov's 'Pre intermediate syllabus 1.xlsx') ----------
-- Existing lessons are NOT overwritten, so edits made in the admin panel stay.
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 1, '{"u": "1A", "t": "Ask and answer personal questions", "c": "Three conversations at a party; Article: Small Talk; Getting to know each other", "g": "Question forms", "v": "Common adjectives; Personal questions", "hw": "Workbook 1A", "wb": [3], "wbl": ["1A"], "art": "b1-49"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 2, '{"u": "1B/C", "t": "Talk about how you communicate + Greet people and end conversations", "c": "Four monologues about technology and communication | Meeting an old friend", "g": "Present simple & present continuous | Sentence stress; intonation patterns", "v": "Adverbs of frequency; Ways of communicating | Greeting phrases; Ending conversations; Showing interest expressions", "hw": "Workbook 1B & Workbook 1C", "wb": [4, 5], "wbl": ["1B", "1C"], "vt": "1", "art": "b1-12"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 3, '{"u": "2A", "t": "Talk about past holidays", "c": "Audio diary: Yes Man Changed My Life; Diary article: Yes Man Changed My Life; Types of holiday", "g": "Past simple (regular & irregular verbs)", "v": "Tourism vocabulary; Adjectives for holidays", "hw": "Workbook 2A", "wb": [9], "wbl": ["2A"], "art": "b1-45"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 4, '{"u": "2B/C", "t": "Describe travel problems + Ask for information in a public place", "c": "Monologue: a bad flight | At the train station", "g": "Past continuous; past simple vs past continuous | Connected speech; sentence stress; vowel sounds", "v": "Travel collocations; Problem vocabulary | Public-place phrases; Polite requests", "hw": "Workbook 2B & Workbook 2C", "wb": [10, 11], "wbl": ["2B", "2C"], "vt": "2", "art": "b1-23"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 5, '{"u": "3A", "t": "Talk about money and shopping experiences", "c": "Radio report: stories from a sales day; Questionnaire: Sales Season — Can You Say No?; Money and shopping experiences", "g": "Present perfect or past simple", "v": "Money & shopping vocabulary; Spending collocations", "hw": "Workbook 3A", "wb": [15], "wbl": ["3A"], "art": "b1-34"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 6, '{"u": "3B", "t": "Talk about living with less", "c": "Radio programme: Ways of Life; Article: Get Happy – Give Your Money Away!; Living with less", "g": "Present perfect with already and yet", "v": "make / do / give collocations; Charity vocabulary", "hw": "Workbook 3B", "wb": [16], "wbl": ["3B"], "art": "b1-14"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 7, '{"u": "3C", "t": "Talk to people in shops", "c": "Shopping for a present; Four monologues: supporting charity; Talking to people in shops; Changing your mind", "g": "Sound and spelling: /dʒ/ and /j/; sentence stress", "v": "Shop phrases; Paying at the till; Changing your mind expressions", "hw": "Workbook 3C", "wb": [17], "wbl": ["3C"], "vt": "3", "art": "b1-16"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 8, '{"u": "4A", "t": "Talk about plans for celebrations", "c": "Interview: May Ball; Audio blog: Indian wedding; Future plans; Preparations for special occasions", "g": "Present continuous and be going to for future plans", "v": "Clothes and appearance; Celebration vocabulary", "hw": "Workbook 4A", "wb": [21], "wbl": ["4A"], "art": "b1-06"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 9, '{"u": "4B/C", "t": "Plan a day out in a city + Make social arrangements", "c": "Conversation: Mike and Harry in Tokyo | Planning to meet: birthday dinner", "g": "will / won''t / would / shall; Adjectives for places | Sentence stress; stress on key words", "v": "City attractions vocabulary; Adjectives: places | Social arrangement phrases; Making time to think expressions", "hw": "Workbook 4B & Workbook 4C", "wb": [22, 23], "wbl": ["4B", "4C"], "vt": "4", "art": "b1-20"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 10, '{"u": "5A", "t": "Talk about what people do at work", "c": "Three monologues: cool jobs; Infographic: The Coolest Jobs; Job qualities and requirements", "g": "must / have to / can (obligation, necessity, ability)", "v": "Work vocabulary; Workplace rules", "hw": "Workbook 5A", "wb": [27], "wbl": ["5A"], "art": "b1-05"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 11, '{"u": "5B/C", "t": "Talk about the future of work + Make offers and suggestions", "c": "Three interviews at a career fair | Leaving work early", "g": "will and might for predictions | Stressed/unstressed modals: vowel sounds", "v": "Jobs vocabulary; Career collocations | Offer and suggestion phrases; Part-time job vocabulary", "hw": "Workbook 5B & Workbook 5C", "wb": [28, 29], "wbl": ["5B", "5C"], "vt": "5", "art": "b1-39"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 12, '{"u": "6A", "t": "Give advice for common problems", "c": "Two interviews: Sharks Saved My Life; Article: How to Deal with Life''s Little Problems; Common problems and solutions", "g": "Imperative; should / shouldn''t", "v": "Verbs with dependent prepositions; Problem vocabulary", "hw": "Workbook 6A", "wb": [33], "wbl": ["6A"], "art": "b1-18"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 13, '{"u": "6B", "t": "Describe extreme experiences", "c": "Advising a friend; Article: Sharks Saved My Life (Part 1); Emotional experiences; Dramatic events", "g": "Uses of to + infinitive; -ed/-ing adjectives", "v": "-ed / -ing adjectives; Emotive language", "hw": "Workbook 6B", "wb": [34], "wbl": ["6B"], "art": "b1-44"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 14, '{"u": "6C", "t": "Ask for and give advice", "c": "Three monologues: problems; Wiki: advice for learners of English; Showing sympathy; Giving advice", "g": "Word stress; main stress patterns", "v": "Advice phrases; Showing sympathy expressions", "hw": "Workbook 6C", "wb": [35], "wbl": ["6C"], "vt": "6", "art": "b1-07"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 15, '{"u": "7A", "t": "Talk about life-changing events", "c": "Two radio monologues: Steven Adams; Selena Gomez; Quotes: life changes; Comparing yourself in past and now", "g": "Comparatives and superlatives", "v": "get collocations; Life-change vocabulary", "hw": "Workbook 7A", "wb": [39], "wbl": ["7A"], "art": "b1-26"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 16, '{"u": "7B", "t": "Describe health and lifestyle changes", "c": "Article: Health: 1970s and Today; Three monologues: making a change; Changes in lifestyle and health", "g": "used to / didn''t use to", "v": "Health collocations; Lifestyle vocabulary", "hw": "Workbook 7B", "wb": [40], "wbl": ["7B"], "art": "b1-43"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 17, '{"u": "7C", "t": "Talk to the doctor", "c": "At the doctor''s office; Describing symptoms; Showing concern and relief; Doctors'' questions", "g": "Intonation for asking questions", "v": "Health problems & treatments; Medical vocabulary", "hw": "Workbook 7C", "wb": [41], "wbl": ["7C"], "vt": "7", "art": "b1-32"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 18, '{"u": "8A", "t": "Talk about art, music and literature", "c": "Radio programme: Superfans; Article: Six of the Best, Biggest, and Most Popular; Art, music and literature", "g": "The passive: present simple and past simple", "v": "Art, music and literature vocabulary; Word stress", "hw": "Workbook 8A", "wb": [45], "wbl": ["8A"], "art": "b1-40"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 19, '{"u": "8B", "t": "Talk about sports and leisure activities", "c": "Three monologues: book reviews; Sports and activities; A famous person you admire", "g": "Present perfect with for and since", "v": "Sports and leisure activities vocabulary", "hw": "Workbook 8B", "wb": [46], "wbl": ["8B"], "art": "b1-27"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 20, '{"u": "8C", "t": "Apologise; make and accept excuses", "c": "Radio programme: Superfans; Accepting an apology; Four book reviews; Apologising; Making & accepting excuses", "g": "Intonation for continuing or finishing a turn", "v": "Apology phrases; Excuse language", "hw": "Workbook 8C", "wb": [47], "wbl": ["8C"], "vt": "8", "art": "b1-28"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 21, '{"u": "9A", "t": "Talk about future possibilities", "c": "Five monologues: study habits; Article: Unusual Degrees; University degrees; Future possibilities", "g": "First conditional (if + present simple, will/won''t)", "v": "Degree subjects; Education collocations", "hw": "Workbook 9A", "wb": [51], "wbl": ["9A"], "art": "b1-11"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 22, '{"u": "9B", "t": "Describe actions and feelings", "c": "Radio interview: shyness; Article: The Not-So-Easy Lives of Celebrities; Shyness; Celebrity problems", "g": "Verb patterns: to + infinitive or verb + -ing", "v": "Verbs followed by to + inf / -ing; Feelings vocabulary", "hw": "Workbook 9B", "wb": [52], "wbl": ["9B"], "art": "b1-15"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 23, '{"u": "9C", "t": "Make telephone calls", "c": "Calling people on the phone; Conversation: online courses; Dealing with problems on the phone", "g": "Main stress: contrastive stress", "v": "Telephone phrases; Formal and informal phone language", "hw": "Workbook 9C", "wb": [53], "wbl": ["9C"], "vt": "9", "art": "b1-33"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 24, '{"u": "10A", "t": "Talk about moral dilemmas", "c": "Radio news: illegal downloading; Three monologues: rudeness; Dishonest behaviour; Honesty quiz", "g": "Second conditional (if + past simple, would/wouldn''t)", "v": "Multi-word verbs; Moral and ethical vocabulary", "hw": "Workbook 10A", "wb": [57], "wbl": ["10A"], "art": "b1-47"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 25, '{"u": "10B", "t": "Describe problems with goods and services", "c": "Radio news: Complaints around the World; Article: The Biggest Complainers in Europe; Consumer problems", "g": "Quantifiers: too / not enough; Noun formation", "v": "Noun formation suffixes; Consumer vocabulary", "hw": "Workbook 10B", "wb": [58], "wbl": ["10B"], "art": "b1-19"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 26, '{"u": "10C", "t": "Return goods and make complaints", "c": "Returning goods to a shop; Three monologues: rudeness; Sounding polite; Rude behaviour", "g": "Sentence stress; sound and spelling: verbs and nouns", "v": "Complaint phrases; Polite language; Return vocabulary", "hw": "Workbook 10C", "wb": [59], "wbl": ["10C"], "vt": "10", "art": "b1-25"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 27, '{"u": "11A", "t": "Explain what technology does", "c": "Podcast: From Fiction to Fact; Article: Science Fiction through the Years; Describing inventions", "g": "Defining relative clauses (who, which, that, where)", "v": "Compound nouns; Technology vocabulary", "hw": "Workbook 11A", "wb": [63], "wbl": ["11A"], "art": "b1-30"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 28, '{"u": "11B/C", "t": "Talk about discoveries + Ask for and give directions in a building", "c": "Radio call-in: inventions of the future | Lost in a building", "g": "Articles (a, an, the, zero article) | Sound and spelling: /ɔː/ and /ɜː/", "v": "Adverbials: luck and chance; Discovery vocabulary | Direction phrases; Building/floor vocabulary", "hw": "Workbook 11B & Workbook 11C", "wb": [64, 65], "wbl": ["11B", "11C"], "vt": "11", "art": "b1-03"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 29, '{"u": "12A", "t": "Tell a story", "c": "Radio news: Willie the Parrot; Article: Jambo''s Story; Experiences with animals; Animal life-savers", "g": "Past perfect (had + past participle)", "v": "Animals vocabulary; Narrative linkers", "hw": "Workbook 12A", "wb": [69], "wbl": ["12A"], "art": "b1-17"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 30, '{"u": "12B", "t": "Talk about family relationships", "c": "Three monologues: sibling rivalry; Article: Brothers and Sisters: The Facts; Family personalities", "g": "Reported speech (statements and questions)", "v": "Personality adjectives; Family relationship vocabulary", "hw": "Workbook 12B", "wb": [70], "wbl": ["12B"], "art": "b1-04"}'::jsonb) on conflict (level, n) do nothing;
insert into public.hw_syllabus (level, n, d) values ('Pre-Intermediate', 31, '{"u": "12C", "t": "Agree and disagree in discussions", "c": "A difference of opinion; Article: Houston''s Storm Bakers; Agreeing and disagreeing in discussions", "g": "Main stress: contrastive stress; sentence stress", "v": "Agreement/disagreement phrases; Discussion language", "hw": "Workbook 12C", "wb": [71], "wbl": ["12C"], "vt": "12", "art": "b1-22"}'::jsonb) on conflict (level, n) do nothing;

select 'OK: Uyga vazifa tayyor' as natija;
