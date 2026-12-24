-- CEFRprep 2026-12-20 (Islamov): exam days in the Pre-Intermediate course.
-- After Unit 6 (lesson 14 = 6C) the next class is the Mid-course exam, after Unit 12 (lesson 31 = 12C) the End-course exam.
-- That class has no lesson and no homework: the bot posts nothing and sends no reports for it, the site shows "Imtihon kuni".
-- Syllabus rows n 100 / 101 hold the exams (d.exam, d.after = the lesson before). Lesson numbers 1-31 do not change.
-- Groups already past lesson 14 do not get the Mid-course exam. Safe to run more than once.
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
insert into public.hw_syllabus (level, n, d) values
  ('Pre-Intermediate', 100, '{"exam": "mid", "after": 14, "u": "Exam", "t": "Mid-course exam (Units 1-6)"}'::jsonb),
  ('Pre-Intermediate', 101, '{"exam": "end", "after": 31, "u": "Exam", "t": "End-course exam (Units 1-12)"}'::jsonb)
on conflict (level, n) do update set d = excluded.d;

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

select 'ok: exam days' as result, count(*) from public.hw_syllabus where d ? 'exam';
