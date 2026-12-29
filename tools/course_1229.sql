-- =====================================================================
-- course_1229.sql (2026-12-29): the online course (view #course, admin view #courseadm). Idempotent. Part of tools/pending_all.sql (run that file).
--
--   course_cfg      one row: on/off (OFF until the admin switches it on), days of the week a lesson opens, days for the homework
--   course_lessons  lesson 1..24: skill, part, title and d = {video, word, expl, mat, ex, hw}. The texts are NOT in this public file.
--   course_members  who may study: the admin adds a student with a start date
--   course_work     one row per student and lesson: attendance, exercise result, homework, mark
--
-- The order of a lesson is kept here: lesson watched (code word from the recording) -> exercises -> explanation video + answers -> homework.
-- Nobody but a member gets a title, a video link or an answer. Answers leave the database only after the student has sent the exercises.
-- Files go through the existing group bot (buckets hw-files, hw-audio): hw_auth lets a course member in.
-- =====================================================================

do $$ begin
  if to_regprocedure('public.tch_id(text, boolean)') is null then raise exception 'Avval tools/pending_all.sql ni ishga tushiring (CEFRprep loyihasida)'; end if;
end $$;

create table if not exists public.course_cfg (
  id int primary key default 1 check (id = 1),
  on_ boolean not null default false,
  off int[] not null default '{0,2,4}' check (cardinality(off) between 1 and 7 and 0 <= all (off) and 6 >= all (off)),   -- lesson days counted from the student's first day
  due_days int not null default 2 check (due_days between 0 and 30)
);
insert into public.course_cfg (id) values (1) on conflict (id) do nothing;

create table if not exists public.course_lessons (
  n int primary key check (n between 1 and 24),
  skill text not null check (skill in ('listening', 'reading', 'writing', 'speaking', 'mock')),
  part text not null default '', level text not null default '', title text not null default '',
  ready boolean not null default false,          -- a lesson that is not ready stays "soon" for members too
  d jsonb not null default '{}'
);
create table if not exists public.course_members (
  student_id uuid primary key references public.students(id) on delete cascade,
  start_on date not null,
  active boolean not null default true,
  at timestamptz not null default now()
);
create table if not exists public.course_work (
  student_id uuid not null references public.students(id) on delete cascade,
  n int not null references public.course_lessons(n) on delete cascade,
  seen_at timestamptz, tries int not null default 0,       -- attendance; tries = wrong code words
  ex_at timestamptz, ex jsonb, ex_ok int, ex_n int,
  hw_at timestamptz, hw_first timestamptz, hw jsonb, hw_tries int not null default 0,
  due_x timestamptz,                                       -- a longer deadline given by the admin
  mark int check (mark between 0 and 5), note text, mark_at timestamptz,
  primary key (student_id, n)
);
create index if not exists course_work_wait on public.course_work (hw_at) where hw_at is not null and mark_at is null;

alter table public.course_cfg enable row level security;
alter table public.course_lessons enable row level security;
alter table public.course_members enable row level security;
alter table public.course_work enable row level security;
revoke all on table public.course_cfg, public.course_lessons, public.course_members, public.course_work from public, anon, authenticated;

-- ---------- inside ----------
create or replace function public.course_in(p_id uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select on_ from course_cfg where id = 1), false) and exists (select 1 from course_members where student_id = p_id and active) $$;

create or replace function public.course_open(p_start date, p_n int) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select ((p_start + 7 * ((p_n - 1) / cardinality(off)) + off[(p_n - 1) % cardinality(off) + 1])::timestamp) at time zone 'Asia/Tashkent' from course_cfg where id = 1 $$;

-- the first moment that is late: 00:00 after the last day
create or replace function public.course_due(p_start date, p_n int) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select course_open(p_start, p_n) + make_interval(days => due_days + 1) from course_cfg where id = 1 $$;

create or replace function public.course_st(p_at timestamptz, p_due timestamptz) returns text
language sql stable as $$ select case when p_at < p_due then 'ok' when p_at is not null then 'late' when now() >= p_due then 'no' else 'wait' end $$;

create or replace function public.course_rows(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', l.n, 'skill', l.skill, 'part', l.part, 'level', l.level, 'title', l.title,
      'open_at', x.o, 'due', x.u, 'open', l.ready and now() >= x.o, 'ready', l.ready,
      'seen', case when l.ready or w.seen_at is not null then course_st(w.seen_at, x.u) else 'wait' end, 'ex', case when w.ex_at is not null then jsonb_build_array(w.ex_ok, w.ex_n) end, 'locked', w.seen_at is null and w.tries >= 30,
      'hw', case when l.ready or w.hw_first is not null then course_st(w.hw_first, x.u) else 'wait' end, 'mark', w.mark, 'note', w.note, 'checked', w.mark_at is not null) order by l.n), '[]'::jsonb)
    from course_members m cross join course_lessons l left join course_work w on w.student_id = m.student_id and w.n = l.n
    cross join lateral (select course_open(m.start_on, l.n) o, coalesce(w.due_x, course_due(m.start_on, l.n)) u) x
   where m.student_id = p_id $$;

-- log-in + membership + the lesson is open; makes the student's row of this lesson and locks it
create or replace function public.course_take(p_sid uuid, p_pin text, p_n int) returns public.course_work
language plpgsql security definer set search_path = public, extensions as $$
declare s students; m course_members; w course_work;
begin
  s := st_check(p_sid, p_pin);
  if not course_in(s.id) then raise exception 'not in the course'; end if;
  select * into m from course_members where student_id = s.id;
  if not exists (select 1 from course_lessons where n = p_n and ready) or now() < course_open(m.start_on, p_n) then raise exception 'lesson closed'; end if;
  insert into course_work (student_id, n) values (s.id, p_n) on conflict do nothing;
  select * into w from course_work where student_id = s.id and n = p_n for update;
  return w;
end $$;

create or replace function public.course_norm(p text) returns text
language sql immutable as $$ select btrim(regexp_replace(lower(translate(coalesce(p, ''), '’ʻʼ`', '''''''''')), '[\s.,!?;:"]+', ' ', 'g')) $$;

-- one lesson for the student: the steps that are not open yet are left out
create or replace function public.course_view(p_n int, w public.course_work) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_strip_nulls(jsonb_build_object('n', l.n, 'skill', l.skill, 'part', l.part, 'level', l.level, 'title', l.title,
      'video', l.d -> 'video', 'code', course_norm(l.d ->> 'word') <> '', 'mat', coalesce(l.d -> 'mat', '[]'), 'seen', w.seen_at is not null,
      'exn', c.k, 'exdone', w.ex_at is not null, 'ok', w.ex_ok,
      'ex', case when w.seen_at is not null then (select jsonb_agg(case when w.ex_at is null then e - 'a' - 'w' else e end order by i) from jsonb_array_elements(l.d -> 'ex') with ordinality q(e, i)) end,
      'mine', w.ex, 'expl', case when c.d then l.d -> 'expl' end, 'hwopen', c.d, 'hw', case when c.d then l.d -> 'hw' end,
      'sent', w.hw, 'sent_at', w.hw_at, 'mark', w.mark, 'note', w.note, 'checked', w.mark_at is not null,
      'due', (select coalesce(w.due_x, course_due(m.start_on, l.n)) from course_members m where m.student_id = w.student_id)))
    from course_lessons l cross join lateral (select k, w.seen_at is not null and (k = 0 or w.ex_at is not null) d
      from (select case when jsonb_typeof(l.d -> 'ex') = 'array' then jsonb_array_length(l.d -> 'ex') else 0 end k) z) c
   where l.n = p_n $$;

-- ---------- the student ----------
create or replace function public.course_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not course_in(s.id) then return jsonb_build_object('in', false); end if;
  return jsonb_build_object('in', true, 'start', (select start_on from course_members where student_id = s.id), 'lessons', course_rows(s.id));
end $$;

create or replace function public.course_lesson(p_sid uuid, p_pin text, p_n int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin return course_view(p_n, course_take(p_sid, p_pin, p_n)); end $$;

-- attendance: the code word said in the recording (30 tries; without a word in the lesson one tap is enough)
create or replace function public.course_seen(p_sid uuid, p_pin text, p_n int, p_word text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); k text;
begin
  if w.seen_at is null then
    select course_norm(d ->> 'word') into k from course_lessons where n = p_n;
    if k <> '' and w.tries >= 30 then return jsonb_build_object('e', 'tries'); end if;
    if k <> '' and course_norm(left(p_word, 60)) <> k then
      update course_work set tries = tries + 1 where student_id = w.student_id and n = p_n;
      return jsonb_build_object('e', 'word');
    end if;
    update course_work set seen_at = now() where student_id = w.student_id and n = p_n returning * into w;
  end if;
  return course_view(p_n, w);
end $$;

-- exercises are sent once: the server counts them, then the answers and the explanation video open
create or replace function public.course_ex(p_sid uuid, p_pin text, p_n int, p_a jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); x jsonb; k int; c int;
begin
  if w.seen_at is null then raise exception 'watch first'; end if;
  if w.ex_at is null then
    select d -> 'ex' into x from course_lessons where n = p_n;
    if jsonb_typeof(x) is distinct from 'array' or jsonb_array_length(x) = 0 then raise exception 'no exercises'; end if;
    k := jsonb_array_length(x);
    if jsonb_typeof(p_a) is distinct from 'array' or jsonb_array_length(p_a) <> k or length(p_a::text) > 20000 then raise exception 'bad input'; end if;
    select count(*) into c from jsonb_array_elements(x) with ordinality q(e, i)
     where exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(e -> 'a') = 'array' then e -> 'a' else jsonb_build_array(e -> 'a') end) v
                    where course_norm(v) = course_norm(p_a ->> (i::int - 1)) and course_norm(v) <> '');
    update course_work set ex_at = now(), ex = p_a, ex_ok = c, ex_n = k where student_id = w.student_id and n = p_n returning * into w;
  end if;
  return course_view(p_n, w);
end $$;

-- homework: text and / or files of the student's own folder. It can be sent again until the teacher has marked it.
create or replace function public.course_hw(p_sid uuid, p_pin text, p_n int, p_text text, p_files jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); t text := left(btrim(coalesce(p_text, '')), 6000); f jsonb := coalesce(p_files, '[]'::jsonb);
begin
  if not (course_view(p_n, w) ->> 'hwopen')::boolean then raise exception 'exercises first'; end if;
  if w.mark_at is not null then raise exception 'already checked'; end if;
  if w.hw_tries >= 20 then raise exception 'too many'; end if;
  if jsonb_typeof(f) <> 'array' or jsonb_array_length(f) > 8 then raise exception 'bad input'; end if;
  if exists (select 1 from jsonb_array_elements(f) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ ('^' || w.student_id || '/[A-Za-z0-9-]{1,60}\.(jpg|png|webp|heic|heif|pdf|webm|ogg|m4a|mp3|wav)$')) then raise exception 'bad file'; end if;
  if t = '' and jsonb_array_length(f) = 0 then raise exception 'empty'; end if;
  update course_work set hw = jsonb_build_object('t', t, 'f', f), hw_at = now(), hw_first = coalesce(hw_first, now()), hw_tries = hw_tries + 1
   where student_id = w.student_id and n = p_n returning * into w;
  return course_view(p_n, w);
end $$;

-- ---------- the admin ----------
create or replace function public.a_course(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object('cfg', (select jsonb_build_object('on', on_, 'off', to_jsonb(off), 'due_days', due_days) from course_cfg where id = 1),
    'lessons', (select coalesce(jsonb_agg(to_jsonb(l) order by n), '[]') from course_lessons l),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('sid', s.id, 'name', s.name, 'start', m.start_on, 'active', m.active, 'rows', course_rows(s.id)) order by s.name), '[]')
                  from course_members m join students s on s.id = m.student_id),
    'work', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select s.id sid, s.name, w.n, w.hw, w.hw_at, w.ex_ok, w.ex_n, w.hw_at >= coalesce(w.due_x, course_due(m.start_on, w.n)) late
               from course_work w join students s on s.id = w.student_id join course_members m on m.student_id = w.student_id
               where w.hw_at is not null and w.mark_at is null order by w.hw_at limit 100) q));
end $$;

-- one change at a time: p_d = {on} | {off, due_days} | {lesson: {n, skill, part, level, title, ready, d}} | {add: {sid, start, move}} | {reset: {sid, n}} | {pause: {sid, active}} | {due: {sid, n, until}} | {mark: {sid, n, at, mark, note}}
create or replace function public.a_course_set(pw text, p_d jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare x jsonb;
begin
  perform admin_only(pw);
  if p_d ? 'on' then update course_cfg set on_ = (p_d ->> 'on')::boolean where id = 1; end if;
  if p_d ? 'off' then update course_cfg set off = (select array_agg(distinct v::int order by v::int) from jsonb_array_elements_text(p_d -> 'off') v) where id = 1; end if;
  if p_d ? 'due_days' then update course_cfg set due_days = (p_d ->> 'due_days')::int where id = 1; end if;
  if p_d ? 'lesson' then x := p_d -> 'lesson';
    if length(x::text) > 200000 or jsonb_typeof(coalesce(x -> 'd', '{}')) <> 'object' then raise exception 'bad input'; end if;
    if exists (select 1 from course_lessons l join course_work w on w.n = l.n and (w.ex_at is not null or w.hw_at is not null) where l.n = (x ->> 'n')::int
        and jsonb_array_length(coalesce(l.d -> 'ex', '[]')) <> jsonb_array_length(coalesce(x #> '{d,ex}', '[]'))) then raise exception 'already used'; end if;
    if exists (select 1 from (values (x #>> '{d,video}'), (x #>> '{d,expl}')) v(u) where coalesce(u, '') <> '' and u !~ '^https://') then raise exception 'bad link'; end if;
    insert into course_lessons (n, skill, part, level, title, ready, d)
      values ((x ->> 'n')::int, x ->> 'skill', coalesce(x ->> 'part', ''), coalesce(x ->> 'level', ''), coalesce(x ->> 'title', ''), coalesce((x ->> 'ready')::boolean, false), coalesce(x -> 'd', '{}'))
      on conflict (n) do update set skill = excluded.skill, part = excluded.part, level = excluded.level, title = excluded.title, ready = excluded.ready, d = excluded.d;
  end if;
  if p_d ? 'add' then x := p_d -> 'add';
    if not coalesce((x ->> 'move')::boolean, false) and exists (select 1 from course_members where student_id = (x ->> 'sid')::uuid) then raise exception 'already a member'; end if;
    insert into course_members (student_id, start_on) values ((x ->> 'sid')::uuid, (x ->> 'start')::date)
      on conflict (student_id) do update set start_on = excluded.start_on;
  end if;
  if p_d ? 'pause' then x := p_d -> 'pause'; update course_members set active = (x ->> 'active')::boolean where student_id = (x ->> 'sid')::uuid; end if;
  if p_d ? 'due' then x := p_d -> 'due';
    insert into course_work (student_id, n, due_x) select student_id, (x ->> 'n')::int, ((x ->> 'until')::date + 1)::timestamp at time zone 'Asia/Tashkent' from course_members where student_id = (x ->> 'sid')::uuid
      on conflict (student_id, n) do update set due_x = excluded.due_x;
  end if;
  -- the code word was refused 30 times: the student may try again
  if p_d ? 'reset' then x := p_d -> 'reset'; update course_work set tries = 0 where student_id = (x ->> 'sid')::uuid and n = (x ->> 'n')::int; end if;
  if p_d ? 'mark' then x := p_d -> 'mark';
    update course_work set mark = (x ->> 'mark')::int, note = left(btrim(coalesce(x ->> 'note', '')), 2000), mark_at = now()
     where student_id = (x ->> 'sid')::uuid and n = (x ->> 'n')::int and hw_at = (x ->> 'at')::timestamptz;  -- the version the teacher has seen
    if not found then raise exception 'changed'; end if;
  end if;
  return true;
end $$;

-- files: the group bot asks hw_auth who is uploading; a member of the course may upload too (Workbook pages stay closed: hw_pages gives none)
do $$
declare s text := pg_get_functiondef('public.hw_auth(uuid, text, text)'::regprocedure); a text := 'if not exists (select 1 from hw_members m';
begin
  if s !~ 'course_in' then
    if position(a in s) = 0 then raise exception 'course_1229: hw_auth has changed'; end if;
    execute replace(s, a, 'if not course_in(s.id) and not exists (select 1 from hw_members m');
  end if;
end $$;

-- ---------- who may call what ----------
revoke all on function public.course_in(uuid), public.course_open(date, int), public.course_due(date, int), public.course_st(timestamptz, timestamptz), public.course_rows(uuid),
  public.course_take(uuid, text, int), public.course_view(int, public.course_work), public.course_norm(text) from public, anon, authenticated;
revoke all on function public.course_me(uuid, text), public.course_lesson(uuid, text, int), public.course_seen(uuid, text, int, text), public.course_ex(uuid, text, int, jsonb),
  public.course_hw(uuid, text, int, text, jsonb), public.a_course(text), public.a_course_set(text, jsonb) from public;
grant execute on function public.course_me(uuid, text), public.course_lesson(uuid, text, int), public.course_seen(uuid, text, int, text), public.course_ex(uuid, text, int, jsonb),
  public.course_hw(uuid, text, int, text, jsonb), public.a_course(text), public.a_course_set(text, jsonb) to anon, authenticated;

select 'ok: course_1229' as result;
