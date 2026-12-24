-- CEFRprep: student history and monthly reports for the ADMIN only (2026-12-15).
-- What it gives the admin page "Oʻquvchilar hisoboti" (hw/report.js):
--   * how many times a student opened the platform (sessions), on how many days, how many hours,
--   * which sections they spent the time on, at what time of day,
--   * tests / homework done in the period, compared with the period before,
--   * the same for every student of a centre group (one table per group).
-- Time on the platform is estimated from the visits log the site already writes (a ping on every page
-- and every ~5 minutes while the tab is open): pings closer than 6 minutes are added up, the last ping
-- of a sitting counts 1 minute, a pause of 30+ minutes starts a new sitting ("kirish").
-- Students never see any of this: every function checks the admin password (admin_only).
-- Run once in Supabase → SQL editor. Safe to run again.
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

create index if not exists visits_sid_at on public.visits (sid, at) where sid is not null;

-- activity of one student between two moments (internal, not callable from the site)
create or replace function public.rep_act(p_sid uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with v as (
    select at, coalesce(nullif(view, ''), 'home') vw, lead(at) over (order by at) nx, lag(at) over (order by at) pv
      from visits where sid = p_sid and at >= p_from and at < p_to),
  s as (
    select at, vw, (at at time zone 'Asia/Tashkent')::date d,
           case when nx is not null and nx - at <= interval '6 minutes' then extract(epoch from nx - at) else 60 end sec,
           (pv is null or at - pv > interval '30 minutes') ns
      from v)
  select jsonb_build_object(
    'sessions', (select count(*) from s where ns),
    'days', (select count(distinct d) from s),
    'mins', (select coalesce(round(sum(sec) / 60), 0) from s),
    'view', (select coalesce(jsonb_object_agg(vw, m), '{}'::jsonb) from (select vw, round(sum(sec) / 60.0, 1) m from s group by vw) x),
    'day', (select coalesce(jsonb_object_agg(d, jsonb_build_array(m, n)), '{}'::jsonb)
              from (select d, round(sum(sec) / 60.0) m, count(*) filter (where ns) n from s group by d) y),
    'hour', (select coalesce(jsonb_object_agg(h, n), '{}'::jsonb)
               from (select extract(hour from at at time zone 'Asia/Tashkent')::int h, round(sum(sec) / 60.0) n from s group by 1) z),
    'first', (select min(at) from s), 'last', (select max(at) from s));
$$;

-- work done by one student between two moments (internal)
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
    with st as materialized (select l.id, l.n, l.at, hw_status(p_sid, l.id) s from hw_lessons l where l.group_id = g and l.at >= p_from and l.at < p_to),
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

-- one student's full report for the admin. p_from / p_to are Tashkent dates, both included.
create or replace function public.a_rep_student(pw text, p_sid uuid, p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f timestamptz; t timestamptz; len interval;
begin
  perform admin_only(pw);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'bad period'; end if;
  f := p_from::timestamp at time zone 'Asia/Tashkent'; t := (p_to + 1)::timestamp at time zone 'Asia/Tashkent'; len := t - f;
  return (select jsonb_build_object(
      'id', s.id, 'name', s.name, 'phone', s.phone, 'joined', s.created_at, 'seen', s.last_seen,
      'prem', coalesce(s.premium_until > now(), false), 'until', s.premium_until,
      'group', (select jsonb_build_object('id', g.id, 'name', g.name, 'level', g.level) from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = s.id),
      'act', rep_act(s.id, f, t), 'work', rep_work(s.id, f, t),
      'prev', (select jsonb_build_object('sessions', a->'sessions', 'days', a->'days', 'mins', a->'mins') from (select rep_act(s.id, f - len, f) a) z))
    from students s where s.id = p_sid);
end $$;

-- every student of one centre group (p_gid null = students who are in no group and were active in the period)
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
    'lessons', (select count(*) from hw_lessons l where l.group_id = p_gid and l.at >= f and l.at < t),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'phone', s.phone, 'seen', s.last_seen,
        'prem', coalesce(s.premium_until > now(), false), 'act', a.a - 'day' - 'hour', 'work', jsonb_set(rep_work(s.id, f, t) - 'tests', '{hw,ls}', '[]'::jsonb, false)) order by (a.a->>'mins')::numeric desc, s.name)
      from students s cross join lateral (select rep_act(s.id, f, t) a) a
      where (p_gid is not null and s.id in (select student_id from hw_members where group_id = p_gid))
         or (p_gid is null and s.id not in (select student_id from hw_members)
             and s.id in (select sid from visits where sid is not null and at >= f and at < t group by sid order by count(*) desc limit 150))), '[]'::jsonb));
end $$;

-- find any student by name or phone (for the report page search box)
create or replace function public.a_rep_find(pw text, q text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare qq text := left(lower(trim(coalesce(q, ''))), 60); dg text := left(regexp_replace(coalesce(q, ''), '\D', '', 'g'), 20);
begin
  perform admin_only(pw);
  if length(qq) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('id', s.id, 'name', s.name, 'phone', s.phone, 'seen', s.last_seen,
             'group', (select g.name from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = s.id)) x
      from students s
     where strpos(lower(s.name), qq) > 0 or (length(dg) >= 4 and strpos(coalesce(s.phone, ''), dg) > 0)
     order by s.last_seen desc nulls last limit 12) y), '[]'::jsonb);
end $$;

revoke all on function public.rep_act(uuid, timestamptz, timestamptz), public.rep_work(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.a_rep_student(text, uuid, date, date), public.a_rep_group(text, uuid, date, date), public.a_rep_find(text, text) from public;
grant execute on function public.a_rep_student(text, uuid, date, date), public.a_rep_group(text, uuid, date, date), public.a_rep_find(text, text) to anon, authenticated;

-- ---------- student side: course road on the Uyga vazifa page (2026-12-15) ----------
-- Only the syllabus outline of the student's own group level (lesson number, unit, title): no tasks, no answers.
create or replace function public.hw_course(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g hw_groups;
begin
  s := st_check(p_sid, p_pin);
  select hg.* into g from hw_members m join hw_groups hg on hg.id = m.group_id where m.student_id = s.id;
  if g.id is null then return null; end if;
  return jsonb_build_object('level', g.level, 'next_n', g.next_n,
    'items', coalesce((select jsonb_agg(jsonb_build_object('n', n, 'u', left(d->>'u', 20), 't', left(d->>'t', 80)) order by n)
                         from hw_syllabus where level = g.level), '[]'::jsonb));
end $$;
revoke all on function public.hw_course(uuid, text) from public;
grant execute on function public.hw_course(uuid, text) to anon, authenticated;

select 'ok: student_report' as result;
