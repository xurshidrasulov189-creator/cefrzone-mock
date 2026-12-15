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

-- CEFRprep Uyga vazifa (2026-12-15): Reading, Listening and Grammar homework for the "Practice" syllabus.
-- New tasks: rd = Reading test part (d.rd = {t, p}), ls = Listening test part (d.ls = {t, p}), gr = Grammar lesson (d.gr = 'gNN').
-- Writing: a lesson with d.scw uses the script task as a Multilevel Writing task with that word minimum (default stays 220).
-- Order: Workbook -> Reading -> Listening -> Vocabulary test -> Lugʻat -> Grammatika -> Speaking -> Maqola -> Script/Writing -> Shadowing -> Diktant.
-- Lessons without rd/ls/gr/scw (Pre-Intermediate) work exactly as before.
-- hw_rl_key: a group member gets the key of a Reading/Listening test only when that test is in a lesson already given to the group.
-- Run in the CEFRprep Supabase project (SQL Editor -> New query -> paste -> Run) after hw_setup.sql + hw_shadow.sql. Safe to run again.
create or replace function public.hw_tasks(d jsonb) returns text[]
language sql immutable as $$
  select array_remove(array[
    case when jsonb_array_length(coalesce(d -> 'wb', '[]')) > 0 then 'wb' end,
    case when coalesce(d -> 'rd' ->> 't', '') <> '' then 'rd' end,
    case when coalesce(d -> 'ls' ->> 't', '') <> '' then 'ls' end,
    case when coalesce(d ->> 'vt', '') <> '' then 'vt' end,
    case when jsonb_array_length(coalesce(d -> 'vocab', '[]')) > 0 then 'vocab' end,
    case when coalesce(d ->> 'gr', '') <> '' then 'gr' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' then 'sp' end,
    case when coalesce(d ->> 'art', '') <> '' then 'art' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' or coalesce(d ->> 'sc', '') <> '' then 'sc' end,
    case when coalesce(d ->> 'sh', '') <> '' then 'sh' end,
    case when coalesce(d ->> 'dc', '') <> '' then 'dc' end], null);
$$;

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
  if p_task = 'sc' then
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < (case when d ->> 'scw' ~ '^\s*\d+\s*$' then trim(d ->> 'scw')::int else 220 end) then raise exception 'too short'; end if;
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

-- the key of a Reading ('r') / Listening ('l') test that is homework of the student's group (no Premium needed for it)
create or replace function public.hw_rl_key(p_sid uuid, p_pin text, p_sec text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_sec not in ('r', 'l') then raise exception 'bad section'; end if;
  if not exists (select 1 from hw_members m
                   join hw_lessons l on l.group_id = m.group_id
                   join hw_groups g on g.id = l.group_id
                   join hw_syllabus sy on sy.level = g.level and sy.n = l.n
                  where m.student_id = s.id and g.active
                    and trim(sy.d -> (case when p_sec = 'r' then 'rd' else 'ls' end) ->> 't') ~ '^\d+$'
                    and trim(sy.d -> (case when p_sec = 'r' then 'rd' else 'ls' end) ->> 't')::int = p_test) then
    raise exception 'premium required';
  end if;
  if p_sec = 'r' then return (select k from reading_keys where test_no = p_test); end if;
  return (select k from listening_keys where test_no = p_test);
end $$;
revoke all on function public.hw_rl_key(uuid, text, text, int) from public;
grant execute on function public.hw_rl_key(uuid, text, text, int) to anon, authenticated;
