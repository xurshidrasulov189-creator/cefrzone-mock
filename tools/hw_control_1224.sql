-- CEFRprep Uyga vazifa (Islamov 2026-12-24): the teacher controls the lessons of a group by hand.
--  * hw_lessons.free  - the lesson's homework is forgiven: no debt, not counted in ranking / reports, still open for practice.
--  * hw_lessons.off   - the lesson is cancelled ('x') or cancelled and due again ('again', exam days). Students' work is kept:
--    when the same lesson is given later, the same row comes back. 'm' = empty mark: the lesson of this day was moved to another day.
--  * hw_lessons.req   - when the admin asked the bot to post the homework (again).
--  * hw_groups.skip   - days without a lesson (no homework, no reminders).
--  * hw_members.from_day - first lesson day of a student. Empty = the day the account joined the group.
--    Lessons before that day are neither shown nor counted for the student.
-- Run in the CEFRprep Supabase project (SQL Editor). Safe to run again. Also part of pending_all.sql.
-- 2026-12-24: re-creates hw_next, hw_prev_end, hw_join, hw_pages, hw_me, hw_task, hw_px_key, hw_report_rows, hw_group_view, hw_post_now, hw_rank, rep_work, a_rep_group, hw_due:
-- change those functions here, not in the older files.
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
alter table public.hw_lessons add column if not exists free boolean not null default false;
alter table public.hw_lessons add column if not exists off text;
alter table public.hw_lessons add column if not exists req timestamptz;
alter table public.hw_groups add column if not exists skip date[] not null default '{}';
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hw_members' and column_name = 'from_day') then
    alter table public.hw_members add column from_day date;
    -- once: typing the code again used to reset joined_at. Whoever had handed in work before that keeps those lessons.
    update public.hw_members m set from_day = x.d
      from (select d.student_id sid, l.group_id gid, min((l.at at time zone 'Asia/Tashkent')::date) d
              from public.hw_done d join public.hw_lessons l on l.id = d.lesson_id join public.hw_members k on k.student_id = d.student_id and k.group_id = l.group_id
             where d.at < k.joined_at group by 1, 2) x
     where x.sid = m.student_id and x.gid = m.group_id;
  end if;
end $$;

-- the lessons that count for one student (internal)
create or replace function public.hw_mine(p_sid uuid) returns setof public.hw_lessons
language sql stable security definer set search_path = public, extensions as $$
  select l.* from hw_members m join hw_lessons l on l.group_id = m.group_id
   where m.student_id = p_sid and l.off is null
     and (l.at at time zone 'Asia/Tashkent')::date >= coalesce(m.from_day, (m.joined_at at time zone 'Asia/Tashkent')::date);
$$;

-- next / last lesson time, now without the days the admin marked as "no lesson"
create or replace function public.hw_next(g public.hw_groups, p_after timestamptz) returns timestamptz
language sql stable as $$
  select min(hw_ts(d::date, g.t_start))
    from generate_series(greatest(g.start_date, (p_after at time zone 'Asia/Tashkent')::date),
                         greatest(g.start_date, (p_after at time zone 'Asia/Tashkent')::date) + 45, interval '1 day') d
   where extract(isodow from d)::int = any (g.days) and hw_ts(d::date, g.t_start) > p_after and not (d::date = any (g.skip));
$$;

create or replace function public.hw_prev_end(g public.hw_groups, p_now timestamptz) returns timestamptz
language sql stable as $$
  select max(hw_ts(d::date, g.t_start) + make_interval(mins => g.dur))
    from generate_series((p_now at time zone 'Asia/Tashkent')::date - 45, (p_now at time zone 'Asia/Tashkent')::date, interval '1 day') d
   where d::date >= g.start_date and extract(isodow from d)::int = any (g.days)
     and hw_ts(d::date, g.t_start) + make_interval(mins => g.dur) <= p_now and not (d::date = any (g.skip));
$$;

-- give lesson p_n at p_at (internal): a cancelled lesson comes back with the students' finished tasks, otherwise a new row
create or replace function public.hw_give(p_gid uuid, p_n int, p_at timestamptz) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare rid bigint;
begin
  if not exists (select 1 from hw_lessons where group_id = p_gid and n = p_n and off is null) then
    select id into rid from hw_lessons where group_id = p_gid and n = p_n and off = 'x' order by at desc limit 1;
  end if;
  if rid is not null then
    update hw_lessons set at = p_at, off = null, free = false, posted = false, reports = 0, req = null where id = rid;
  else
    insert into hw_lessons (group_id, n, at) values (p_gid, p_n, p_at) on conflict do nothing;
  end if;
end $$;

-- joining: a student starts from the day the account was added to the group
create or replace function public.hw_join(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g hw_groups;
begin
  s := st_check(p_sid, p_pin);
  select * into g from hw_groups where upper(code) = upper(trim(p_code)) and active;
  if g.id is null then raise exception 'wrong code'; end if;
  -- leaving for another group and coming back would wipe the debt: only the admin moves a student (removes them first)
  if exists (select 1 from hw_members m join hw_groups o on o.id = m.group_id where m.student_id = s.id and o.active and o.id <> g.id) then
    raise exception 'already in a group';
  end if;
  insert into hw_members (student_id, group_id) values (s.id, g.id)
  on conflict (student_id) do update set -- the same code typed again must not wipe older homework
    joined_at = case when hw_members.group_id = excluded.group_id then hw_members.joined_at else now() end,
    from_day = case when hw_members.group_id = excluded.group_id then hw_members.from_day end,
    group_id = excluded.group_id;
  return jsonb_build_object('group', g.name);
end $$;

-- Workbook pages given to this student so far
create or replace function public.hw_pages(p_sid uuid) returns int[]
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(array_agg(distinct p::int order by p::int), '{}'::int[])
    from hw_members m join hw_groups g on g.id = m.group_id and g.active
    join hw_mine(p_sid) l on l.group_id = g.id
    join hw_syllabus sy on sy.level = g.level and sy.n = l.n
    cross join lateral jsonb_array_elements_text(coalesce(sy.d -> 'wb', '[]'::jsonb)) p
   where m.student_id = p_sid;
$$;

-- hw_me + w = homework forgiven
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
                                'next', hw_next(g, now()), 'bot', (select bot from hw_cfg where id = 1), 'on', g.active),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at, 'w', l.free,
        'due', hw_next(g, l.at), 'd', coalesce(sy.d, '{}'::jsonb), 'st', hw_status(s.id, l.id),
        'done', coalesce((select jsonb_object_agg(x.task, x.d) from hw_done x where x.student_id = s.id and x.lesson_id = l.id), '{}'::jsonb),
        'ck', coalesce((select jsonb_object_agg(c.task, jsonb_build_object('at', c.at, 'c', c.c)) from hw_check c where c.student_id = s.id and c.lesson_id = l.id), '{}'::jsonb))
        order by l.at desc)
      from (select * from hw_mine(s.id) order by at desc limit 40) l
      left join hw_syllabus sy on sy.level = g.level and sy.n = l.n), '[]'::jsonb),
    'wb', coalesce((select jsonb_object_agg(w.page, jsonb_build_object('items', w.items, 'done', w.done)) from hw_wb w where w.student_id = s.id), '{}'::jsonb));
end $$;

create or replace function public.hw_task(p_sid uuid, p_pin text, p_lesson bigint, p_task text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d jsonb; st jsonb; w int; nq int; fl jsonb;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_mine(s.id) l where l.id = p_lesson) then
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

create or replace function public.hw_px_key(p_sid uuid, p_pin text, p_id text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_mine(s.id) l join hw_groups g on g.id = l.group_id
                   join hw_syllabus sy on sy.level = g.level and sy.n = l.n
                  where g.active and sy.d ->> 'px' = p_id) then
    raise exception 'not given yet';
  end if;
  return (select k from hw_px_keys where id = p_id);
end $$;

-- bot report: only students this lesson counts for
create or replace function public.hw_report_rows(p_lesson bigint) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'st', hw_status(s.id, p_lesson)) order by s.name), '[]'::jsonb)
    from hw_lessons l join hw_members m on m.group_id = l.group_id join students s on s.id = m.student_id
   where l.id = p_lesson and exists (select 1 from hw_mine(s.id) x where x.id = l.id);
$$;

create or replace function public.hw_group_view(pw text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at, 'posted', l.posted, 'reports', l.reports, 'free', l.free) order by l.at desc)
       from (select * from hw_lessons where group_id = p_id and off is null order by at desc limit 12) l), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('sid', s.id, 'name', s.name, 'phone', s.phone, 'joined', m.joined_at,
        'st', (select coalesce(jsonb_object_agg(l.id, hw_status(s.id, l.id)), '{}'::jsonb)
                 from (select id from hw_lessons where group_id = p_id and off is null order by at desc limit 12) l where l.id in (select id from hw_mine(s.id)))) order by s.name)
       from hw_members m join students s on s.id = m.student_id where m.group_id = p_id), '[]'::jsonb));
end $$;

-- ranking: forgiven lessons and lessons before joining do not count
create or replace function public.hw_rank(p_sid uuid, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare s students; gid uuid;
begin
  s := st_check(p_sid, p_pin);
  select m.group_id into gid from hw_members m where m.student_id = s.id;
  if gid is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('n', x.nm, 'me', x.sid = s.id, 'd', x.d, 't', x.t, 'l', x.l) order by (x.d::numeric / greatest(x.t, 1)) desc, x.l desc, x.nm)
      from (
        select st.id sid,
               (regexp_split_to_array(trim(st.name), '\s+'))[1] || coalesce(' ' || upper(nullif(left((regexp_split_to_array(trim(st.name), '\s+'))[2], 1), '')) || '.', '') nm,
               sum((select count(*) from jsonb_each(hw_status(st.id, l.id)) e where e.key not in ('wbn', 'wbt') and e.value = 'true'::jsonb))::int d,
               sum((select count(*) from jsonb_each(hw_status(st.id, l.id)) e where e.key not in ('wbn', 'wbt')))::int t,
               count(*) filter (where hw_all_done(hw_status(st.id, l.id)))::int l
          from hw_members m join students st on st.id = m.student_id
          cross join (select id from hw_lessons where group_id = gid and off is null and not free order by at desc limit 10) l
         where m.group_id = gid and l.id in (select id from hw_mine(st.id))
         group by st.id, st.name) x), '[]'::jsonb);
end $$;

-- reports
create or replace function public.rep_work(p_sid uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare r jsonb; g uuid; h jsonb;
begin
  r := jsonb_build_object(
    'r', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0)), 'sec', coalesce(sum(secs), 0))
            from reading_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to),
    'l', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0)), 'sec', coalesce(sum(secs), 0))
            from listening_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to),
    'w', (select jsonb_build_object('n', count(*), 's', round(avg(score)), 'sec', coalesce(sum(secs), 0))
            from writing_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to),
    'act', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from activity
              where student_id = p_sid and created_at >= p_from and created_at < p_to group by kind) a),
    'tests', (select coalesce(jsonb_agg(t order by t->>'at' desc), '[]'::jsonb) from (
        select jsonb_build_object('k', k, 'at', at, 'no', no, 'pt', pt, 'c', c, 't', tt, 's', sc) t from (
          select 'r' k, created_at at, test_no no, part pt, correct c, total tt, null::int sc from reading_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to
          union all select 'l', created_at, test_no, part, correct, total, null from listening_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to
          union all select 'w', created_at, test_no, null, null, null, score from writing_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to
          order by 2 desc limit 40) q) q2));
  select group_id into g from hw_members where student_id = p_sid;
  if g is not null then
    with st as materialized (select l.id, l.n, l.at, hw_status(p_sid, l.id) s from hw_mine(p_sid) l where not l.free and l.at >= p_from and l.at < p_to),
    kv as (select e.key k, (e.value = 'true'::jsonb) ok from st, jsonb_each(st.s) e where e.key not in ('wbn', 'wbt'))
    select jsonb_build_object(
      'given', (select count(*) from st), 'done', (select count(*) from st where hw_all_done(s)),
      'tasks', (select count(*) from hw_done x where x.student_id = p_sid and x.at >= p_from and x.at < p_to),
      'tt', (select count(*) from kv), 'td', (select count(*) from kv where ok),
      'tk', (select coalesce(jsonb_object_agg(k, jsonb_build_array(n, d)), '{}'::jsonb) from (select k, count(*) n, count(*) filter (where ok) d from kv group by k) z),
      'ls', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'at', at, 's', s) order by at desc), '[]'::jsonb) from st))
    into h;
    r := r || jsonb_build_object('hw', h);
  end if;
  return r;
end $$;

create or replace function public.a_rep_group(pw text, p_gid uuid, p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f timestamptz; t timestamptz;
begin
  perform admin_only(pw);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'bad period'; end if;
  if p_gid is null and p_to - p_from > 120 then raise exception 'period too long for students in no group (max 120 days)'; end if;
  f := p_from::timestamp at time zone 'Asia/Tashkent'; t := (p_to + 1)::timestamp at time zone 'Asia/Tashkent';
  return jsonb_build_object(
    'group', (select jsonb_build_object('id', g.id, 'name', g.name, 'level', g.level, 'next_n', g.next_n) from hw_groups g where g.id = p_gid),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by created_at) from hw_groups), '[]'::jsonb),
    'lessons', (select count(*) from hw_lessons l where l.group_id = p_gid and l.off is null and l.at >= f and l.at < t),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'phone', s.phone, 'seen', s.last_seen,
        'prem', coalesce(s.premium_until > now(), false), 'act', a.a - 'day' - 'hour', 'work', jsonb_set(rep_work(s.id, f, t) - 'tests', '{hw,ls}', '[]'::jsonb, false)) order by (a.a->>'mins')::numeric desc, s.name)
      from students s cross join lateral (select rep_act(s.id, f, t) a) a
      where (p_gid is not null and s.id in (select student_id from hw_members where group_id = p_gid))
         or (p_gid is null and s.id not in (select student_id from hw_members)
             and s.id in (select sid from visits where sid is not null and at >= f and at < t group by sid order by count(*) desc limit 150))), '[]'::jsonb));
end $$;

-- bot: cancelled and forgiven lessons are skipped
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
         and not exists (select 1 from hw_lessons x where x.group_id = g.id and x.n = s.n and x.off is distinct from 'again') order by s.n limit 1;
      if k is not null then
        insert into hw_lessons (group_id, n, at, posted, reports) values (g.id, k, e, true, 3) on conflict do nothing;
      elsif exists (select 1 from hw_syllabus where level = g.level and n = g.next_n) then
        perform hw_give(g.id, g.next_n, e);
        update hw_groups set next_n = next_n + 1 where id = g.id;
      end if;
    end if;
    -- 2. homework not posted yet
    for l in select * from hw_lessons where group_id = g.id and off is null and not posted and coalesce(req, at) > now() - interval '12 hours' order by at loop
      jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'hw', 'chat', g.chat, 'group', g.name, 'n', l.n,
        'd', (select d from hw_syllabus where level = g.level and n = l.n), 'due', hw_next(g, l.at), 'site', site));
      update hw_lessons set posted = true where id = l.id;
    end loop;
    update hw_lessons set posted = true where group_id = g.id and not posted and coalesce(req, at) <= now() - interval '12 hours';
    -- 3. three reports between the lesson and the next one (only 08:00-21:59 Tashkent, the last one before the next lesson)
    select * into l from hw_lessons where group_id = g.id and off is null and posted order by at desc limit 1;
    if l.id is not null and not l.free and l.reports < 3 then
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

create or replace function public.hw_post_now(pw text, p_id uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups;
begin
  perform admin_only(pw);
  select * into g from hw_groups where id = p_id for update;
  if not exists (select 1 from hw_syllabus where level = g.level and n = g.next_n) then raise exception 'no lesson % in the syllabus', g.next_n; end if;
  perform hw_give(g.id, g.next_n, now());
  update hw_groups set next_n = next_n + 1 where id = g.id;
  return g.next_n;
end $$;

-- ---------- admin: lessons of a group ----------
create or replace function public.hw_ctl(pw text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g hw_groups;
begin
  perform admin_only(pw);
  select * into g from hw_groups where id = p_id;
  if g.id is null then raise exception 'no group'; end if;
  return jsonb_build_object(
    'next_n', g.next_n, 'next', hw_next(g, now()),
    'skip', coalesce((select jsonb_agg(d order by d) from unnest(g.skip) d where d >= tz_date()), '[]'::jsonb),
    'syl', coalesce((select jsonb_agg(jsonb_build_object('n', n, 'u', d ->> 'u', 't', d ->> 't', 'ex', d ? 'exam') order by n)
                       from hw_syllabus where level = g.level), '[]'::jsonb),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at, 'free', l.free, 'off', l.off, 'posted', l.posted,
        'all', c.a, 'done', c.d) order by l.at desc)
      from (select * from hw_lessons where group_id = g.id and off is distinct from 'm' order by at desc limit 24) l
      cross join lateral (select count(*) a, count(*) filter (where hw_all_done(hw_status(m.student_id, l.id))) d
                            from hw_members m where m.group_id = g.id and l.id in (select id from hw_mine(m.student_id))) c), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('sid', s.id, 'name', s.name, 'joined', m.joined_at, 'from', m.from_day) order by s.name)
      from hw_members m join students s on s.id = m.student_id where m.group_id = g.id), '[]'::jsonb));
end $$;

-- p_act: free / unfree / cancel {again} / restore / swap {n, next, post}
create or replace function public.hw_lesson_act(pw text, p_lesson bigint, p_act text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare l hw_lessons; r hw_lessons; g hw_groups; ex boolean; nn int; t timestamptz;
begin
  perform admin_only(pw);
  select x.* into g from hw_groups x join hw_lessons y on y.group_id = x.id where y.id = p_lesson for update of x;
  if g.id is null then raise exception 'no lesson'; end if;
  select * into l from hw_lessons where id = p_lesson;
  ex := coalesce((select d ? 'exam' from hw_syllabus where level = g.level and n = l.n), false);
  if p_act in ('free', 'unfree') then
    update hw_lessons set free = (p_act = 'free') where id = l.id;
  elsif p_act = 'cancel' then
    update hw_lessons set off = case when ex and coalesce((p ->> 'again')::boolean, false) then 'again' else 'x' end where id = l.id;
    -- the topic goes back to the queue: the next class gets it
    if not ex and coalesce((p ->> 'again')::boolean, false) and g.next_n = l.n + 1 then
      update hw_groups set next_n = l.n where id = g.id;
    end if;
  elsif p_act = 'restore' then
    if exists (select 1 from hw_lessons where group_id = g.id and n = l.n and off is null and id <> l.id) then raise exception 'already given'; end if;
    update hw_lessons set off = null where id = l.id;
    if not ex and g.next_n = l.n then update hw_groups set next_n = l.n + 1 where id = g.id; end if;
  elsif p_act = 'swap' then
    nn := (p ->> 'n')::int;
    if l.off is not null then raise exception 'lesson is cancelled'; end if;
    if nn is null or nn = l.n or not exists (select 1 from hw_syllabus where level = g.level and n = nn and not d ? 'exam') then raise exception 'bad lesson'; end if;
    if (p ->> 'next') is not null and (p ->> 'next')::int not between 1 and 500 then raise exception 'bad lesson'; end if;
    t := l.at;
    loop t := t + interval '1 second'; exit when not exists (select 1 from hw_lessons where group_id = g.id and at = t); end loop;
    update hw_lessons set off = 'x' where id = l.id;
    select * into r from hw_lessons where group_id = g.id and n = nn and off is distinct from 'm' order by (off is null) desc, at desc limit 1;
    if r.id is null then
      insert into hw_lessons (group_id, n, at, posted, req) values (g.id, nn, t, not coalesce((p ->> 'post')::boolean, true), now());
    else -- this lesson was given before: it moves to this day, the students' finished tasks stay
      update hw_lessons set at = t, off = null, free = false, reports = 0, req = now(), posted = not coalesce((p ->> 'post')::boolean, true) where id = r.id;
      insert into hw_lessons (group_id, n, at, posted, reports, off) values (g.id, nn, r.at, true, 3, 'm'); -- that day stays taken
    end if;
    if (p ->> 'next') is not null then update hw_groups set next_n = (p ->> 'next')::int where id = g.id;
    else update hw_groups set next_n = nn + 1 where id = g.id and next_n = nn; end if;
  else raise exception 'bad action';
  end if;
  return hw_ctl(pw, g.id);
end $$;

-- p: {next_n} which lesson the next class gets · {skip: day} / {unskip: day} a day without a lesson · {sid, from: day or null} a student's first lesson day
create or replace function public.hw_group_set(pw text, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare dy date;
begin
  perform admin_only(pw);
  perform 1 from hw_groups where id = p_id for update;
  if not found then raise exception 'no group'; end if;
  if p ? 'next_n' then
    if not exists (select 1 from hw_syllabus s join hw_groups g on g.level = s.level where g.id = p_id and s.n = (p ->> 'next_n')::int and not s.d ? 'exam') then raise exception 'bad lesson'; end if;
    update hw_groups set next_n = (p ->> 'next_n')::int where id = p_id;
  end if;
  if p ? 'skip' then
    dy := (p ->> 'skip')::date;
    if dy < tz_date() or dy > tz_date() + 120 then raise exception 'bad day'; end if;
    update hw_groups set skip = array(select distinct x from unnest(skip || dy) x where x >= tz_date() - 60 order by x) where id = p_id;
  end if;
  if p ? 'unskip' then update hw_groups set skip = array_remove(skip, (p ->> 'unskip')::date) where id = p_id; end if;
  if p ? 'sid' then
    update hw_members set from_day = (p ->> 'from')::date where student_id = (p ->> 'sid')::uuid and group_id = p_id;
    if not found then raise exception 'no student'; end if;
  end if;
  return hw_ctl(pw, p_id);
end $$;

revoke all on function public.hw_give(uuid, int, timestamptz), public.hw_mine(uuid), public.hw_pages(uuid), public.hw_report_rows(bigint), public.hw_due(text),
  public.rep_work(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.hw_due(text) to service_role;
revoke all on function public.hw_ctl(text, uuid), public.hw_lesson_act(text, bigint, text, jsonb), public.hw_group_set(text, uuid, jsonb),
  public.hw_rank(uuid, text) from public;
grant execute on function public.hw_ctl(text, uuid), public.hw_lesson_act(text, bigint, text, jsonb), public.hw_group_set(text, uuid, jsonb),
  public.hw_rank(uuid, text) to anon, authenticated;

select 'ok: hw_control' as result;
