-- CEFRprep Uyga vazifa (2026-12-15, part 2): Practice groups with their own new materials.
-- A Practice lesson has d.px = bundle id (hw/px/<id>.enc, AES key in hw_px_keys), d.lp / d.rp = Listening / Reading parts,
-- d.wt = Writing task, d.sp, d.art, d.vocab (70 words from the Reading), d.gr. No workbook.
-- Order: Listening -> Reading -> Writing -> Speaking -> Vocabulary -> Grammar -> Article.
-- Listening / Reading / Writing are handed in as photos or files (private bucket hw-files, uploaded through group-bot).
-- Run in the CEFRprep Supabase project (SQL Editor) after hw_practice.sql. Safe to run again.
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
create or replace function public.hw_tasks(d jsonb) returns text[]
language sql immutable as $$
  select case when d ? 'px' then array_remove(array[
    case when jsonb_array_length(coalesce(d -> 'lp', '[]')) > 0 then 'ls' end,
    case when jsonb_array_length(coalesce(d -> 'rp', '[]')) > 0 then 'rd' end,
    case when coalesce(d ->> 'wt', '') <> '' then 'sc' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' then 'sp' end,
    case when jsonb_array_length(coalesce(d -> 'vocab', '[]')) > 0 then 'vocab' end,
    case when coalesce(d ->> 'gr', '') <> '' then 'gr' end,
    case when coalesce(d ->> 'art', '') <> '' then 'art' end], null)
  else array_remove(array[
    case when jsonb_array_length(coalesce(d -> 'wb', '[]')) > 0 then 'wb' end,
    case when coalesce(d -> 'rd' ->> 't', '') <> '' then 'rd' end,
    case when coalesce(d -> 'ls' ->> 't', '') <> '' then 'ls' end,
    case when coalesce(d ->> 'vt', '') <> '' then 'vt' end,
    case when jsonb_array_length(coalesce(d -> 'vocab', '[]')) > 0 then 'vocab' end,
    case when coalesce(d ->> 'gr', '') <> '' then 'gr' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' then 'sp' end,
    case when coalesce(d ->> 'art', '') <> '' then 'art' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' or coalesce(d ->> 'sc', '') <> '' then 'sc' end,
    case when coalesce(d -> 'wr' ->> 'q', '') <> '' then 'wr' end,
    case when coalesce(d ->> 'sh', '') <> '' then 'sh' end,
    case when coalesce(d ->> 'dc', '') <> '' then 'dc' end], null) end;
$$;

-- keys of the Practice lesson bundles (filled by practice-homework/px_keys.sql, never in the repo)
create table if not exists public.hw_px_keys (id text primary key, k text not null);
alter table public.hw_px_keys enable row level security;
revoke all on table public.hw_px_keys from public, anon, authenticated;

-- a group member gets the key of a bundle only when a lesson with it was already given to their active group
create or replace function public.hw_px_key(p_sid uuid, p_pin text, p_id text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_members m join hw_lessons l on l.group_id = m.group_id join hw_groups g on g.id = l.group_id
                   join hw_syllabus sy on sy.level = g.level and sy.n = l.n
                  where m.student_id = s.id and g.active and sy.d ->> 'px' = p_id) then
    raise exception 'not given yet';
  end if;
  return (select k from hw_px_keys where id = p_id);
end $$;
revoke all on function public.hw_px_key(uuid, text, text) from public;
grant execute on function public.hw_px_key(uuid, text, text) to anon, authenticated;

-- admin "student's view" preview: the admin gets any bundle key
create or replace function public.hw_px_key_adm(pw text, p_id text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); return (select k from hw_px_keys where id = p_id); end $$;
revoke all on function public.hw_px_key_adm(text, text) from public;
grant execute on function public.hw_px_key_adm(text, text) to anon, authenticated;

-- photos / files of homework (private; the bot hands out 15-minute links to the admin)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hw-files', 'hw-files', false, 8000000, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 8000000, allowed_mime_types = excluded.allowed_mime_types;

-- finish a task. Tasks open strictly one by one (hw_tasks order), the workbook first.
create or replace function public.hw_task(p_sid uuid, p_pin text, p_lesson bigint, p_task text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d jsonb; st jsonb; w int; nq int; fl jsonb;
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
  -- Practice groups (d.px): Listening / Reading / Writing are handed in as photos or files of the student's work
  if d ? 'px' and p_task in ('ls', 'rd', 'sc') then
    if jsonb_typeof(p_d -> 'files') = 'array' and exists (select 1 from jsonb_array_elements_text(p_d -> 'files') x where x !~ ('^' || s.id::text || '/\d{1,12}-[0-9a-f]{8}\.(jpg|png|webp|heic|heif|pdf)$')) then raise exception 'bad file'; end if;
    fl := case when jsonb_typeof(p_d -> 'files') = 'array' then (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select x from jsonb_array_elements_text(p_d -> 'files') x limit 10) y) else '[]'::jsonb end;
    if p_task in ('ls', 'rd') then
      if jsonb_array_length(fl) < 1 then raise exception 'upload a photo'; end if;
      p_d := jsonb_build_object('files', fl, 'parts', (select coalesce(jsonb_object_agg(k, jsonb_build_object('s', (v ->> 's')::numeric, 'n', (v ->> 'n')::numeric)), '{}'::jsonb)
                                                      from jsonb_each(case when jsonb_typeof(p_d -> 'parts') = 'object' then p_d -> 'parts' else '{}'::jsonb end) e(k, v) where k ~ '^[1-6]$'));
    else
      w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
      if jsonb_array_length(fl) < 1 and w < (case when d ->> 'scw' ~ '^\s*\d+\s*$' then trim(d ->> 'scw')::int else 45 end) then raise exception 'upload a photo'; end if;
      p_d := jsonb_build_object('files', fl, 'text', left(coalesce(p_d ->> 'text', ''), 6000));
    end if;
    insert into hw_done (student_id, lesson_id, task, d) values (s.id, p_lesson, p_task, p_d)
    on conflict (student_id, lesson_id, task) do update set d = excluded.d, at = now();
    return hw_status(s.id, p_lesson);
  end if;
  -- Practice syllabus: Reading / Listening part 60 %+, Grammar lesson exercises 70 %+
  if p_task in ('rd', 'ls') and coalesce((p_d ->> 's')::numeric, 0) < 0.6 * greatest(coalesce((p_d ->> 'n')::numeric, 1), 1) then raise exception 'not passed'; end if;
  if p_task = 'gr' and coalesce((p_d ->> 's')::numeric, 0) < 70 then raise exception 'not passed'; end if;
  -- keep only typed fields (the admin page shows them)
  if p_task in ('rd', 'ls') then
    p_d := jsonb_build_object('s', (p_d ->> 's')::numeric, 'n', (p_d ->> 'n')::numeric, 't', (d -> p_task ->> 't'), 'p', (d -> p_task ->> 'p'));
  elsif p_task = 'gr' then
    p_d := jsonb_build_object('id', d ->> 'gr', 's', (p_d ->> 's')::numeric);
  elsif p_task in ('vt', 'vocab') then
    p_d := jsonb_build_object('ok', true, 'n', case when p_d ->> 'n' ~ '^\d{1,4}$' then (p_d ->> 'n')::int end);
  end if;
  if p_task = 'sc' and coalesce(d ->> 'sct', '') <> '' then -- dictation: listen (~2 min) and type, 80 %+ (2026-12-15)
    if coalesce((p_d ->> 's')::numeric, 0) < 80 then raise exception 'not passed'; end if;
    p_d := jsonb_build_object('s', least((p_d ->> 's')::numeric, 100), 'text', left(coalesce(p_d ->> 'text', ''), 6000));
  elsif p_task = 'sc' then
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < (case when d ->> 'scw' ~ '^\s*\d+\s*$' then trim(d ->> 'scw')::int else 220 end) then raise exception 'too short'; end if;
  end if;
  if p_task = 'wr' then -- informal letter (2026-12-15)
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < (case when d -> 'wr' ->> 'min' ~ '^\d{1,3}$' then (d -> 'wr' ->> 'min')::int else 60 end) then raise exception 'too short'; end if;
    p_d := jsonb_build_object('text', left(coalesce(p_d ->> 'text', ''), 6000));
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

select 'OK: Practice guruhlar (yangi materiallar) tayyor' as status;

-- upload limit: at most 30 Practice files per student per day (group-bot calls this before every upload)
create table if not exists public.hw_upf_log (sid uuid not null, at timestamptz not null default now());
create index if not exists hw_upf_log_sid_at on public.hw_upf_log (sid, at);
alter table public.hw_upf_log enable row level security;
revoke all on public.hw_upf_log from anon, authenticated;
create or replace function public.hw_upf_tick(p_sid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from hw_upf_log where at < now() - interval '2 days';
  if (select count(*) from hw_upf_log where sid = p_sid and at > now() - interval '1 day') >= 30 then raise exception 'limit'; end if;
  insert into hw_upf_log (sid) values (p_sid);
end $$;
revoke all on function public.hw_upf_tick(uuid) from public, anon, authenticated;
grant execute on function public.hw_upf_tick(uuid) to service_role;

-- teacher check: one tap marks a handed-in task "checked", with an optional comment the student sees
create table if not exists public.hw_check (
  student_id uuid not null references public.students(id) on delete cascade,
  lesson_id bigint not null references public.hw_lessons(id) on delete cascade,
  task text not null,
  c text not null default '',
  at timestamptz not null default now(),
  primary key (student_id, lesson_id, task));
alter table public.hw_check enable row level security;
revoke all on public.hw_check from public, anon, authenticated;

create or replace function public.hw_check_set(pw text, p_sid uuid, p_lesson bigint, p_task text, p_c text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if not exists (select 1 from hw_done where student_id = p_sid and lesson_id = p_lesson and task = p_task) then raise exception 'not handed in'; end if;
  if coalesce(p_on, true) then
    insert into hw_check (student_id, lesson_id, task, c) values (p_sid, p_lesson, p_task, left(coalesce(p_c, ''), 500))
    on conflict (student_id, lesson_id, task) do update set c = excluded.c, at = now();
  else
    delete from hw_check where student_id = p_sid and lesson_id = p_lesson and task = p_task;
  end if;
  return coalesce((select jsonb_build_object('at', at, 'c', c) from hw_check where student_id = p_sid and lesson_id = p_lesson and task = p_task), 'null'::jsonb);
end $$;
revoke all on function public.hw_check_set(text, uuid, bigint, text, text, boolean) from public;
grant execute on function public.hw_check_set(text, uuid, bigint, text, text, boolean) to anon, authenticated;

-- hw_me (from hw_setup.sql) + 'ck' per lesson: the teacher's checks and comments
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
        'done', coalesce((select jsonb_object_agg(x.task, x.d) from hw_done x where x.student_id = s.id and x.lesson_id = l.id), '{}'::jsonb),
        'ck', coalesce((select jsonb_object_agg(c.task, jsonb_build_object('at', c.at, 'c', c.c)) from hw_check c where c.student_id = s.id and c.lesson_id = l.id), '{}'::jsonb))
        order by l.at desc)
      from (select * from hw_lessons where group_id = g.id order by at desc limit 40) l
      left join hw_syllabus sy on sy.level = g.level and sy.n = l.n), '[]'::jsonb),
    'wb', coalesce((select jsonb_object_agg(w.page, jsonb_build_object('items', w.items, 'done', w.done)) from hw_wb w where w.student_id = s.id), '{}'::jsonb));
end $$;

-- hw_student (from hw_setup.sql) + the check of every handed-in task
create or replace function public.hw_student(pw text, p_sid uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'name', (select name from students where id = p_sid),
    'wb', coalesce((select jsonb_object_agg(page, jsonb_build_object('items', items, 'done', done, 'at', at)) from hw_wb where student_id = p_sid), '{}'::jsonb),
    'done', coalesce((select jsonb_agg(jsonb_build_object('lesson', x.lesson_id, 'n', l.n, 'task', x.task, 'd', x.d, 'at', x.at,
        'ck', (select jsonb_build_object('at', c.at, 'c', c.c) from hw_check c where c.student_id = x.student_id and c.lesson_id = x.lesson_id and c.task = x.task)) order by x.at desc)
       from hw_done x join hw_lessons l on l.id = x.lesson_id where x.student_id = p_sid), '[]'::jsonb));
end $$;

-- a re-submitted task needs a new check: the old "checked" badge and comment go away
create or replace function public.hw_done_unck() returns trigger
language plpgsql security definer set search_path = public as $$
begin delete from hw_check where student_id = new.student_id and lesson_id = new.lesson_id and task = new.task; return new; end $$;
drop trigger if exists hw_done_unck on public.hw_done;
create trigger hw_done_unck after update on public.hw_done for each row when (new.at is distinct from old.at) execute function public.hw_done_unck();

select 'OK: ustoz tekshiruvi (hw_check) tayyor' as status;

-- Movies and series: the admin pastes a video link per film / season / episode on the Movies page
create table if not exists public.hw_movies (k text primary key, url text not null, at timestamptz not null default now());
alter table public.hw_movies enable row level security;
revoke all on public.hw_movies from public, anon, authenticated;
create or replace function public.hw_movies() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(k, url), '{}'::jsonb) from hw_movies;
$$;
grant execute on function public.hw_movies() to anon, authenticated;
create or replace function public.hw_movie_set(pw text, p_k text, p_url text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if p_k !~ '^(f\d{1,2}|[mt]_\d{1,2}(_\d{1,3})?)$' then raise exception 'bad key'; end if;
  if coalesce(trim(p_url), '') = '' then delete from hw_movies where k = p_k; return true; end if;
  if length(p_url) > 500 or p_url !~ '^https://[^\s<>"'']{4,}$' then raise exception 'bad link'; end if;
  insert into hw_movies (k, url) values (p_k, trim(p_url)) on conflict (k) do update set url = excluded.url, at = now();
  return true;
end $$;
revoke all on function public.hw_movie_set(text, text, text) from public;
grant execute on function public.hw_movie_set(text, text, text) to anon, authenticated;

select 'OK: Movies and series havolalari tayyor' as status;
