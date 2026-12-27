-- CEFRprep hw_freeze_1227 (Islamov 2026-12-27): "Darslarni muzlatish": from day X to day Y the chosen groups have no lesson.
-- Every group has its own freezes (one row = one group), because groups are frozen on different days. The first version of this file (same day)
-- froze all groups of an owner at once: a table of that version is turned into one row per group below, so nothing that was frozen gets lost.
-- While frozen: no homework, no reports, no reminders, no morning message to the teacher. The syllabus does not move: the first class
-- after the freeze gets the lesson that was next. Homework given before the freeze stays open, its deadline is the first class after it.
-- A class that started before the button was pressed counts as held (at); after an early end (stop) the classes missed so far stay frozen.
-- Needs tch_remind_1227.sql. Safe to run again. Re-creates hw_next, hw_prev_end, hw_me, hw_due, hw_tshow: change those functions here, not in the older files.
do $$ begin
  if to_regprocedure('public.hw_tday(text, date)') is null then
    raise exception 'Avval ustoz eslatmasi SQL faylini ishga tushiring (tch_remind_1227 topilmadi)'; end if;
end $$;

create table if not exists public.hw_freeze (
  id bigserial primary key,
  gid uuid not null references public.hw_groups(id) on delete cascade,
  d1 date not null,
  d2 date not null,
  at timestamptz not null default now(),
  stop timestamptz,                                            -- ended by hand before d2
  check (d2 >= d1)
);
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hw_freeze' and column_name = 'owner') then
    alter table public.hw_freeze add column if not exists gid uuid references public.hw_groups(id) on delete cascade;
    insert into public.hw_freeze (gid, owner, d1, d2, at, stop)
      select g.id, f.owner, f.d1, f.d2, f.at, f.stop from public.hw_freeze f join public.hw_groups g on g.teacher_id is not distinct from f.owner where f.gid is null;
    delete from public.hw_freeze where gid is null;
    alter table public.hw_freeze alter column gid set not null;
    alter table public.hw_freeze drop column owner;
  end if;
end $$;
create index if not exists hw_freeze_gid on public.hw_freeze (gid, d2);
alter table public.hw_freeze enable row level security;
revoke all on table public.hw_freeze from public, anon, authenticated;
revoke all on sequence public.hw_freeze_id_seq from public, anon, authenticated;

-- is this moment (the start of a class) inside a freeze of the group? (internal)
create or replace function public.hw_frozen(g public.hw_groups, p_at timestamptz) returns boolean
language sql stable as $$
  select exists (select 1 from hw_freeze f where f.gid = g.id
     and (p_at at time zone 'Asia/Tashkent')::date between f.d1 and f.d2 and p_at > f.at and p_at < coalesce(f.stop, 'infinity'));
$$;

-- hw_control_1224 versions + frozen days. The search goes 45 days past the end of the last freeze.
create or replace function public.hw_next(g public.hw_groups, p_after timestamptz) returns timestamptz
language sql stable as $$
  select min(hw_ts(d::date, g.t_start))
    from (select greatest(g.start_date, (p_after at time zone 'Asia/Tashkent')::date) s) b
    cross join lateral generate_series(b.s, greatest(b.s, (select max(f.d2) from hw_freeze f where f.gid = g.id)) + 45, interval '1 day') d
   where extract(isodow from d)::int = any (g.days) and hw_ts(d::date, g.t_start) > p_after and not (d::date = any (g.skip))
     and not hw_frozen(g, hw_ts(d::date, g.t_start));
$$;

create or replace function public.hw_prev_end(g public.hw_groups, p_now timestamptz) returns timestamptz
language sql stable as $$
  select max(hw_ts(d::date, g.t_start) + make_interval(mins => g.dur))
    from generate_series((p_now at time zone 'Asia/Tashkent')::date - 45, (p_now at time zone 'Asia/Tashkent')::date, interval '1 day') d
   where d::date >= g.start_date and extract(isodow from d)::int = any (g.days)
     and hw_ts(d::date, g.t_start) + make_interval(mins => g.dur) <= p_now and not (d::date = any (g.skip))
     and not hw_frozen(g, hw_ts(d::date, g.t_start));
$$;

-- hw_control_1224 version + group.frz = the freeze that is on now or starts within 7 days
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
                                'next', hw_next(g, now()), 'bot', (select bot from hw_cfg where id = 1), 'on', g.active,
                                'frz', (select jsonb_build_object('a', f.d1, 'b', f.d2) from hw_freeze f where f.gid = g.id and f.stop is null
                                          and f.d2 >= tz_date() and f.d1 <= tz_date() + 7 order by f.d1 limit 1)),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'at', l.at, 'w', l.free,
        'due', hw_next(g, l.at), 'd', coalesce(sy.d, '{}'::jsonb), 'st', hw_status(s.id, l.id),
        'done', coalesce((select jsonb_object_agg(x.task, x.d) from hw_done x where x.student_id = s.id and x.lesson_id = l.id), '{}'::jsonb),
        'ck', coalesce((select jsonb_object_agg(c.task, jsonb_build_object('at', c.at, 'c', c.c)) from hw_check c where c.student_id = s.id and c.lesson_id = l.id), '{}'::jsonb))
        order by l.at desc)
      from (select * from hw_mine(s.id) order by at desc limit 40) l
      left join hw_syllabus sy on sy.level = g.level and sy.n = l.n), '[]'::jsonb),
    'wb', coalesce((select jsonb_object_agg(w.page, jsonb_build_object('items', w.items, 'done', w.done)) from hw_wb w where w.student_id = s.id), '{}'::jsonb));
end $$;

-- exam_fix_1224 version, no reports on frozen days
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
      jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'hw', 'lid', l.id, 'gid', g.id, 'chat', g.chat, 'group', g.name, 'n', l.n,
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
         where extract(hour from t at time zone 'Asia/Tashkent') between 8 and 21 and not hw_frozen(g, t); -- 2026-12-27: silent while the lessons are frozen
        if coalesce(array_length(slots, 1), 0) > 0 then
          -- the newest report that is due (after a freeze several can be: only the last one is sent), never on a frozen day or at night
          k := l.reports;
          for i in l.reports + 1 .. 3 loop
            r := slots[greatest(1, ceil(array_length(slots, 1) * i / (case when i < 3 then 4.0 else 3.0 end))::int)];
            exit when now() < r;
            k := i;
          end loop;
          if k > l.reports and not hw_frozen(g, now()) and extract(hour from now() at time zone 'Asia/Tashkent') between 8 and 21 then
            jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rep', 'lid', l.id, 'gid', g.id, 'chat', g.chat, 'group', g.name, 'n', l.n, 'i', k,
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
          jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rem', 'gid', g.id, 'chat', g.chat, 'group', g.name, 'h', 1, 'at', nx, 'site', site));
        end if;
      elsif now() >= nx - interval '3 hours' then
        insert into hw_sent (group_id, at, k) values (g.id, nx, 'r3') on conflict do nothing;
        if found then
          jobs := jobs || jsonb_build_array(jsonb_build_object('k', 'rem', 'gid', g.id, 'chat', g.chat, 'group', g.name, 'h', 3, 'at', nx, 'site', site));
        end if;
      end if;
    end if;
  end loop;
  delete from hw_sent where at < now() - interval '30 days';
  return jobs;
end $$;

-- tch_remind_1227 version
create or replace function public.hw_tshow(p_chat text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare t date := (now() at time zone 'Asia/Tashkent')::date; j jsonb; k int;
begin
  if not exists (select 1 from hw_tsub where chat = p_chat) then return null; end if;
  -- start from the first class day: after a long freeze it can be weeks away
  select greatest(0, min((hw_next(g, hw_ts(t, '00:00') - interval '1 second') at time zone 'Asia/Tashkent')::date) - t) into k from hw_groups g
   where g.active and exists (select 1 from hw_tsub u where u.chat = p_chat and g.teacher_id is not distinct from u.owner and (u.group_id is null or u.group_id = g.id));
  for i in coalesce(k, 0)..coalesce(k, 0) + 14 loop
    j := hw_tday(p_chat, t + i);
    if j <> '[]'::jsonb then return jsonb_build_object('day', t + i, 'in', i, 'list', j); end if;
  end loop;
  return jsonb_build_object('list', '[]'::jsonb);
end $$;

-- ---------- panel: the admin (centre groups) and a teacher (own groups) ----------
create or replace function public.hw_frz(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'gid', g.id, 'g', g.name, 'a', f.d1, 'b', f.d2, 'on', f.d1 <= tz_date()) order by f.d1, g.name, f.id)
    from hw_freeze f join hw_groups g on g.id = f.gid where g.teacher_id is not distinct from t and f.stop is null and f.d2 >= tz_date()), '[]'::jsonb);
end $$;

drop function if exists public.hw_frz_add(text, date, date); -- the first version: all groups at once
create or replace function public.hw_frz_add(pw text, p_from date, p_to date, p_gids uuid[]) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true); k int; bad text;
begin
  if p_from is null or p_to is null or p_to < p_from or p_from < tz_date() or p_to > tz_date() + 366 then raise exception 'bad period'; end if;
  k := (select count(distinct x) from unnest(p_gids) x);
  if k = 0 then raise exception 'no groups'; end if;
  if k <> (select count(*) from hw_groups where id = any (p_gids) and teacher_id is not distinct from t) then raise exception 'not found'; end if;
  perform pg_advisory_xact_lock(hashtext('hw_freeze'));
  -- all or nothing: name the groups that are already frozen on some of these days
  select string_agg(distinct g.name, ', ') into bad from hw_freeze f join hw_groups g on g.id = f.gid
   where f.gid = any (p_gids) and f.stop is null and f.d1 <= p_to and f.d2 >= p_from;
  if bad is not null then raise exception 'overlap: %', bad; end if;
  insert into hw_freeze (gid, d1, d2) select distinct x, p_from, p_to from unnest(p_gids) x where x is not null;
  return hw_frz(pw);
end $$;

-- take the freeze of one group off: one that has not begun disappears, a running one ends now
create or replace function public.hw_frz_del(pw text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true);
begin
  if not exists (select 1 from hw_freeze f join hw_groups g on g.id = f.gid where f.id = p_id and g.teacher_id is not distinct from t) then return hw_frz(pw); end if;
  delete from hw_freeze where id = p_id and stop is null and d1 > tz_date();
  if not found then update hw_freeze set stop = now() where id = p_id and stop is null; end if;
  return hw_frz(pw);
end $$;

revoke all on function public.hw_frozen(public.hw_groups, timestamptz), public.hw_next(public.hw_groups, timestamptz), public.hw_prev_end(public.hw_groups, timestamptz),
  public.hw_due(text), public.hw_tshow(text) from public, anon, authenticated;
grant execute on function public.hw_due(text), public.hw_tshow(text) to service_role;
revoke all on function public.hw_me(uuid, text), public.hw_frz(text), public.hw_frz_add(text, date, date, uuid[]), public.hw_frz_del(text, bigint) from public;
grant execute on function public.hw_me(uuid, text), public.hw_frz(text), public.hw_frz_add(text, date, date, uuid[]), public.hw_frz_del(text, bigint) to anon, authenticated;

select 'ok: hw_freeze_1227' as result;
