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

-- CEFRprep Uyga vazifa (2026-12-12): Shadowing + Diktant in every lesson, new order, Speaking = one recording per question.
-- Order: Workbook -> Vocabulary test -> (Lugʻat) -> Speaking -> Maqola -> Script -> Shadowing -> Diktant. Shadowing/Diktant pass at 80 %.
-- Run in the CEFRprep Supabase project (SQL Editor -> New query -> paste -> Run). Needs hw_setup.sql (+ hw_ex.sql). Safe to run again.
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

-- one shadowing for every Pre-Intermediate lesson (question-bank audio, B2 answers); kept if already set.
-- Dictation (dc) was removed by Islamov 2026-12-15 (tools/hw_pre_1215.sql); the dc column below is ignored.
update hw_syllabus s set d = s.d || jsonb_build_object('sh', coalesce(s.d ->> 'sh', v.sh))
  from (values (1, 'languages|p11_1|b2', 'languages|p11_2|b2'),
    (2, 'friends|p11_1|b2', 'friends|p11_2|b2'),
    (3, 'travel|p11_1|b2', 'travel|p11_2|b2'),
    (4, 'transport|p11_1|b2', 'transport|p11_2|b2'),
    (5, 'shopping|p11_1|b2', 'shopping|p11_2|b2'),
    (6, 'money|p11_1|b2', 'money|p11_2|b2'),
    (7, 'fashion|p11_1|b2', 'fashion|p11_2|b2'),
    (8, 'traditions|p11_1|b2', 'traditions|p11_2|b2'),
    (9, 'city|p11_1|b2', 'city|p11_2|b2'),
    (10, 'work|p11_1|b2', 'work|p11_2|b2'),
    (11, 'media|p11_1|b2', 'media|p11_2|b2'),
    (12, 'home|p11_1|b2', 'home|p11_2|b2'),
    (13, 'environment|p11_1|b2', 'environment|p11_2|b2'),
    (14, 'hobbies|p11_1|b2', 'hobbies|p11_2|b2'),
    (15, 'success|p11_1|b2', 'success|p11_2|b2'),
    (16, 'health|p11_1|b2', 'health|p11_2|b2'),
    (17, 'science|p11_1|b2', 'science|p11_2|b2'),
    (18, 'music|p11_1|b2', 'music|p11_2|b2'),
    (19, 'sport|p11_1|b2', 'sport|p11_2|b2'),
    (20, 'films|p11_1|b2', 'films|p11_2|b2'),
    (21, 'education|p11_1|b2', 'education|p11_2|b2'),
    (22, 'books|p11_1|b2', 'books|p11_2|b2'),
    (23, 'celebrities|p11_1|b2', 'celebrities|p11_2|b2'),
    (24, 'crime|p11_1|b2', 'crime|p11_2|b2'),
    (25, 'food|p11_1|b2', 'food|p11_2|b2'),
    (26, 'weather|p11_1|b2', 'weather|p11_2|b2'),
    (27, 'technology|p11_1|b2', 'technology|p11_2|b2'),
    (28, 'animals|p11_1|b2', 'animals|p11_2|b2'),
    (29, 'childhood|p11_1|b2', 'childhood|p11_2|b2'),
    (30, 'family|p11_1|b2', 'family|p11_2|b2'),
    (31, 'success|p11_3|b2', 'media|p11_3|b2')) v(n, sh, dc)
 where s.level = 'Pre-Intermediate' and s.n = v.n;

select 'OK: Shadowing va Diktant qoʻshildi (' || count(*) || ' ta dars)' as natija from hw_syllabus where d ? 'sh';
