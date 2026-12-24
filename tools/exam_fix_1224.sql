-- =====================================================================
-- exam_fix_1224.sql (2026-12-24): fixes after the strict exam of the platform (database, security, bot).
-- Purpose: one file, LAST in tools/pending_all.sql (run that file, not this one). Safe to run any number of times.
-- Works with the OLD and the NEW site and bots, in any deploy order: no RPC changed its name, arguments or result shape
-- (only extra keys were added). No student data is deleted by running it.
--
--  1. submit_attempt   an attempt is rebuilt from a whitelist (typed fields), so no page can print foreign HTML from it
--  2. hw_wb_save, hw_task   homework answers are saved as typed fields
--  3. indexes for the student hub, live feed, admin statistics, foreign keys
--  4. admin_stats, admin_insights, admin_grow   one pass over the data instead of one per day / week / student (same result)
--  5. visits brake: daily ceiling, no new visits over 440 MB, old visits folded into visits_day when the database grows
--  6. homework bot: hw_due gives ids; hw_undo (a refused message is sent again), hw_chat_move (group became a supergroup)
--  7. payments: one offer receipt per student is approved, 3 receipts a day even in parallel, a payment is never refused
--     because the database is full, double tap on "give Premium" adds nothing
--  8. Writing: the free limit and the daily limit are reserved before the feedback call; ai_unclaim, ai_fb_claim for the bot
--  9. recordings: the delete list is closed to visitors, files are deleted at night by the database, foreign uploads cannot
--     push out students' recordings, upload ceiling (over it the site saves the recording inside the attempt, as before)
-- 10. password reset without the name, limits on group codes, codes are compared without dashes and spaces
-- 11. certificates only for a saved result, streak freeze limit for every 7 days, streaks longer than 180 days survive the clean-up
-- 12. teacher's answer: one Telegram message (tcheck_job / tcheck_undo); nudge_undo, tg_mark_bad for the bot
-- 13. homework exam days, workbook keys (functions only, the master key is not here), 10-day plan on a fresh database
-- 14. RPCs of removed features are closed; st_state_get can return only what is newer
-- =====================================================================

-- ---------- helpers (internal) ----------
create or replace function public.jnum(v jsonb) returns numeric
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(v) in ('number', 'string') and (v #>> '{}') ~ '^-?[0-9]{1,15}([.][0-9]{1,20})?$' then (v #>> '{}')::numeric end;
$$;
create or replace function public.jtxt(v jsonb, p_max int) returns text
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(v) in ('string', 'number') then left(v #>> '{}', p_max) end;
$$;

-- ---------- 1. Speaking attempts ----------
create or replace function public.attempt_clean(p_id text, d jsonb) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
      'id', p_id,
      'sid', case when d ->> 'sid' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then d ->> 'sid' end,
      'fbtok', case when d ->> 'fbtok' ~ '^[A-Za-z0-9]{8,40}$' then d ->> 'fbtok' end,
      'student', coalesce(nullif(btrim(jtxt(d -> 'student', 120)), ''), 'Ismsiz'),
      'code', jtxt(d -> 'code', 60), 'label', jtxt(d -> 'label', 120), 'testId', jtxt(d -> 'testId', 60),
      't', jsonb_build_object('title', coalesce(jtxt(d -> 't' -> 'title', 200), 'Test'),
                              'p3', jsonb_build_object('topic', coalesce(jtxt(d -> 't' -> 'p3' -> 'topic', 500), ''))),
      'date', coalesce(case when jnum(d -> 'date') between 1e12 and 4e12 then jnum(d -> 'date') end, floor(extract(epoch from now()) * 1000)),
      'complete', case when jsonb_typeof(d -> 'complete') = 'boolean' then d -> 'complete' end))
    || jsonb_build_object('answers', coalesce((
        select jsonb_agg(jsonb_build_object('part', coalesce(jtxt(a -> 'part', 8), ''), 'n', coalesce(jnum(a -> 'n'), i), 'q', coalesce(jtxt(a -> 'q', 3000), ''),
                 'limit', coalesce(jnum(a -> 'limit'), 0), 'used', coalesce(jnum(a -> 'used'), 0), 'voiced', jnum(a -> 'voiced'),
                 'text', coalesce(jtxt(a -> 'text', 12000), ''),
                 'mime', regexp_replace(coalesce(jtxt(a -> 'mime', 80), ''), '[^A-Za-z0-9/;=., +-]', '', 'g'), 'blob', null)
               || case when a ->> 'url' ~ ('^https://[a-z0-9-]+[.]supabase[.]co/storage/v1/object/public/speaking-audio/'
                                           || '[A-Za-z0-9_-]{1,80}/[0-9]{1,2}-[A-Za-z0-9]{16,40}[.](webm|ogg|mp4|mp3|wav|aac)$')
                       then jsonb_build_object('url', a ->> 'url') else '{}'::jsonb end order by i)
          from jsonb_array_elements(case when jsonb_typeof(d -> 'answers') = 'array' then d -> 'answers' else '[]'::jsonb end) with ordinality x(a, i)
         where i <= 40 and jsonb_typeof(a) = 'object'), '[]'::jsonb))
    -- the phone only sends its automatic estimate; marks of the teacher and of the feedback are written later (save_scores)
    || case when jsonb_typeof(d -> 'scores') = 'object' then jsonb_build_object('scores', jsonb_build_object('teacher', '{}'::jsonb, 'ai', null,
         'auto', coalesce((
           select jsonb_object_agg(e.k, case when jsonb_typeof(e.v) <> 'object' or jnum(e.v -> 'mark') is null then null else
                jsonb_strip_nulls(jsonb_build_object('mark', jnum(e.v -> 'mark'), 'words', jnum(e.v -> 'words'), 'wpm', jnum(e.v -> 'wpm'),
                  'voicedPct', jnum(e.v -> 'voicedPct'), 'time', case when jsonb_typeof(e.v -> 'time') = 'boolean' then e.v -> 'time' end,
                  'bands', case when jsonb_typeof(e.v -> 'bands') = 'object' then
                      (select jsonb_object_agg(b.k, coalesce(jnum(b.v), 0)) from jsonb_each(e.v -> 'bands') b(k, v) where b.k in ('fc', 'lr', 'gra', 'p')) end,
                  'crit', case when jsonb_typeof(e.v -> 'crit') = 'object' then
                      (select jsonb_object_agg(b.k, coalesce(jnum(b.v), 0)) from jsonb_each(e.v -> 'crit') b(k, v)
                        where b.k in ('fluency', 'vocabulary', 'grammar', 'coherence')) end)) end)
             from jsonb_each(case when jsonb_typeof(d -> 'scores' -> 'auto') = 'object' then d -> 'scores' -> 'auto' else '{}'::jsonb end) e(k, v)
            where e.k in ('1.1', '1.2', '2', '3')), '{}'::jsonb))) else '{}'::jsonb end;
$$;

create or replace function public.submit_attempt(p_id text, p_data jsonb, p_audio jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare a jsonb; au jsonb := coalesce(p_audio, '[]'::jsonb); inl bigint := 0; x bigint; k text; ip text;
begin
  if p_id is null or length(p_id) > 80 then raise exception 'bad id'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad data'; end if;
  if octet_length(p_data::text) > 400000 then raise exception 'data too large'; end if;
  if jsonb_typeof(au) <> 'array' or jsonb_array_length(au) > 20 then raise exception 'bad audio'; end if;
  if exists (select 1 from attempts where id = p_id) then return true; end if;  -- already sent
  if p_id !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'bad id'; end if;
  for a in select * from jsonb_array_elements(au) loop
    if coalesce(a->>'b64', '') not like 'sb:%' then
      x := octet_length(coalesce(a->>'b64', ''));
      if x > 2000000 then raise exception 'audio too large'; end if;
      inl := inl + x;
    elsif octet_length(a->>'b64') > 300 then raise exception 'bad audio';
    end if;
  end loop;
  if inl > 4000000 then raise exception 'audio too large'; end if;
  -- per student first (sid when the site sends one, else name + address), then per address, then the global ceiling.
  -- A raise rolls the whole call back, so a refused try does not use up anybody's counter.
  ip := att_ip();
  k := case when coalesce(p_data->>'sid', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then 'sid:' || lower(p_data->>'sid')
            else 'nm:' || lower(left(coalesce(nm_clean(p_data->>'student'), ''), 80)) || '|' || coalesce(ip, '') end;
  if rate_add('sa:k:' || md5(k), 3600, 1) > 6 then raise exception 'busy'; end if;
  if ip is not null and rate_add('sa:ip:' || md5(ip), 3600, 1) > 60 then raise exception 'busy'; end if;
  if rate_add('submit_attempt', 3600, 1) > 2000 then raise exception 'busy'; end if;
  if inl > 0 and rate_add('submit_attempt_b64', 3600, inl) > 60000000 then raise exception 'busy'; end if;
  insert into attempts (id, data) values (p_id, attempt_clean(p_id, p_data));
  for a in select * from jsonb_array_elements(au) loop
    insert into attempt_audio (attempt_id, n, mime, b64)
    values (p_id, (a->>'n')::int, regexp_replace(left(a->>'mime', 60), '[^A-Za-z0-9/;=., +-]', '', 'g'), a->>'b64');
  end loop;
  return true;
end $$;

-- ---------- 2. homework answers ----------
create or replace function public.hw_wb_save(p_sid uuid, p_pin text, p_page int, p_items jsonb, p_done boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s students; it jsonb;
begin
  s := st_check(p_sid, p_pin);
  if not exists (select 1 from hw_members where student_id = s.id) then raise exception 'not in a group'; end if;
  if not (p_page = any (hw_pages(s.id))) then raise exception 'page not given'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or octet_length(p_items::text) > 30000 then raise exception 'too large'; end if;
  -- two kinds of items: {k: 'ex', a: answers, s, n} (exercises) and {x, y, t} (text typed on the page)
  select coalesce(jsonb_agg(case when v ->> 'k' = 'ex'
           then jsonb_build_object('k', 'ex', 'a', case when jsonb_typeof(v -> 'a') = 'object' then v -> 'a' else '{}'::jsonb end, 's', jnum(v -> 's'), 'n', jnum(v -> 'n'))
           else jsonb_build_object('x', coalesce(jnum(v -> 'x'), 0), 'y', coalesce(jnum(v -> 'y'), 0), 't', coalesce(jtxt(v -> 't', 200), '')) end order by i), '[]'::jsonb)
    into it from jsonb_array_elements(p_items) with ordinality e(v, i) where jsonb_typeof(v) = 'object';
  insert into hw_wb (student_id, page, items, done, at) values (s.id, p_page, it, p_done and jsonb_array_length(it) > 0, now())
  on conflict (student_id, page) do update set items = excluded.items, done = excluded.done, at = now();
  return true;
end $$;

-- hw_control_1224 version; new: everything that is saved is typed
create or replace function public.hw_task(p_sid uuid, p_pin text, p_lesson bigint, p_task text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d jsonb; st jsonb; w int; nq int; fl jsonb; pre text;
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
  if jsonb_typeof(coalesce(p_d, '{}')) <> 'object' then raise exception 'bad input'; end if;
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
  elsif p_task = 'art' then
    p_d := jsonb_build_object('s', (p_d ->> 's')::numeric, 'n', (p_d ->> 'n')::numeric, 'id', left(regexp_replace(coalesce(p_d ->> 'id', ''), '[^A-Za-z0-9_-]', '', 'g'), 40));
  elsif p_task in ('sh', 'dc') then
    p_d := jsonb_build_object('s', least((p_d ->> 's')::numeric, 100), 'key', left(regexp_replace(coalesce(p_d ->> 'key', ''), '[<>"''&]', '', 'g'), 80));
  end if;
  if p_task = 'sc' and coalesce(d ->> 'sct', '') <> '' then -- dictation: listen (~2 min) and type, 80 %+ (2026-12-15)
    if coalesce((p_d ->> 's')::numeric, 0) < 80 then raise exception 'not passed'; end if;
    p_d := jsonb_build_object('s', least((p_d ->> 's')::numeric, 100), 'text', left(coalesce(p_d ->> 'text', ''), 6000));
  elsif p_task = 'sc' then
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < (case when d ->> 'scw' ~ '^\s*\d+\s*$' then trim(d ->> 'scw')::int else 220 end) then raise exception 'too short'; end if;
    p_d := jsonb_build_object('text', left(coalesce(p_d ->> 'text', ''), 6000));
  end if;
  if p_task = 'wr' then -- informal letter (2026-12-15)
    w := coalesce(array_length(regexp_split_to_array(trim(coalesce(p_d ->> 'text', '')), '\s+'), 1), 0);
    if w < (case when d -> 'wr' ->> 'min' ~ '^\d{1,3}$' then (d -> 'wr' ->> 'min')::int else 60 end) then raise exception 'too short'; end if;
    p_d := jsonb_build_object('text', left(coalesce(p_d ->> 'text', ''), 6000));
  end if;
  if p_task = 'sp' then
    pre := '^' || s.id::text || '/[A-Za-z0-9_.-]{1,80}$';
    if jsonb_typeof(p_d -> 'paths') = 'array' then -- one recording per question (+ the cue card)
      if exists (select 1 from jsonb_array_elements_text(p_d -> 'paths') x where x is null or x !~ pre) then raise exception 'no recording'; end if;
      nq := greatest(jsonb_array_length(coalesce(d -> 'sp' -> 'qs', '[]')) + case when coalesce(d -> 'sp' ->> 'cue', '') <> '' then 1 else 0 end, 1);
      if jsonb_array_length(p_d -> 'paths') < nq then raise exception 'answer every question'; end if;
      p_d := jsonb_build_object('path', p_d -> 'paths' ->> 0, 'cue', coalesce(p_d ->> 'cue', '') = 'true', 'sec', coalesce(jnum(p_d -> 'sec'), 0),
        'paths', (select jsonb_agg(x order by i) from jsonb_array_elements_text(p_d -> 'paths') with ordinality e(x, i) where i <= 20))
        || case when p_d -> 'v' = '2'::jsonb then jsonb_build_object('v', 2,
             'p1', (select coalesce(jsonb_agg(case when x ~ pre then x end order by i), '[]'::jsonb) from jsonb_array_elements_text(case when jsonb_typeof(p_d -> 'p1') = 'array' then p_d -> 'p1' else '[]' end) with ordinality e(x, i) where i <= 20),
             'b', (select coalesce(jsonb_agg(jnum(x) order by i), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p_d -> 'b') = 'array' then p_d -> 'b' else '[]' end) with ordinality e(x, i) where i <= 20),
             'nw', (select coalesce(jsonb_agg(jnum(x) order by i), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p_d -> 'nw') = 'array' then p_d -> 'nw' else '[]' end) with ordinality e(x, i) where i <= 20))
           else '{}'::jsonb end
        || case when p_d ->> 'nc' = 'true' then '{"nc": true}'::jsonb else '{}'::jsonb end;
    elsif coalesce(p_d ->> 'path', '') !~ pre then raise exception 'no recording';
    else p_d := jsonb_build_object('path', p_d ->> 'path', 'sec', coalesce(jnum(p_d -> 'sec'), 0)); end if;
  end if;
  insert into hw_done (student_id, lesson_id, task, d) values (s.id, p_lesson, p_task, coalesce(p_d, '{}'))
  on conflict (student_id, lesson_id, task) do update set d = excluded.d, at = now();
  return hw_status(s.id, p_lesson);
end $$;

-- ---------- 3. indexes ----------
create index if not exists attempts_sid on public.attempts ((data ->> 'sid'), created_at desc);
create index if not exists attempts_fbtok on public.attempts ((data ->> 'fbtok'));
create index if not exists attempts_created on public.attempts (created_at);
create index if not exists reading_attempts_at on public.reading_attempts (created_at);
create index if not exists listening_attempts_at on public.listening_attempts (created_at);
create index if not exists writing_attempts_at on public.writing_attempts (created_at);
create index if not exists practice_fb_at on public.practice_fb (created_at);
create index if not exists students_last_seen on public.students (last_seen);
create index if not exists students_created on public.students (created_at);
create index if not exists hw_check_lesson on public.hw_check (lesson_id);
create index if not exists chat_reports_a on public.chat_reports (a);
create index if not exists chat_reports_b on public.chat_reports (b);
create index if not exists friend_blocks_whom on public.friend_blocks (whom);
create index if not exists squad_inv_student on public.squad_inv (student_id);
create index if not exists squad_inv_by on public.squad_inv (by_id);
create index if not exists squads_owner on public.squads (owner);
create index if not exists chat_state_whom on public.chat_state (whom);

-- study_plan version; new: two index look-ups instead of reading the whole table (a website account's key has " #1234ab": a typed name never matches it)
create or replace function public.hub_json(s public.students) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'id', s.id, 'name', s.name, 'target', s.target, 'remind', s.remind, 'tg', s.tg_chat is not null,
    'plan', (select jsonb_build_object('items', p.items, 'why', p.why, 'at', p.created_at)
             from study_plan p where p.student_id = s.id and p.week = week_key()),
    'done', plan_done(s.id),
    'today', exists (select 1 from activity where student_id = s.id and created_at >= tz_today()),
    'last', (select max(created_at) from activity where student_id = s.id),
    'attempts', coalesce((select jsonb_agg(x order by x->>'at') from (
        select jsonb_build_object('id', a.id, 'at', a.created_at,
          'tcrit', a.data->'scores'->'tcrit', 'teacher', a.data->'scores'->'teacher',
          'auto', (select jsonb_object_agg(e.k, jsonb_build_object('mark', e.v->'mark', 'bands', e.v->'bands'))
                   from jsonb_each(case when jsonb_typeof(a.data->'scores'->'auto') = 'object' then a.data->'scores'->'auto' else '{}'::jsonb end) e(k, v)
                   where jsonb_typeof(e.v) = 'object'),
          'fb', case when a.fb is null then null else jsonb_build_object('bands', a.fb->'bands', 'weak', a.fb->'weak_part',
                 's75', a.fb->'score75', 'level', a.fb->'level', 'mistakes', a.fb->'mistakes', 'better', a.fb->'better') end) as x
        from attempts a
        where a.id in (
           (select a1.id from attempts a1 where a1.data->>'sid' = s.id::text order by a1.created_at desc limit 12)
           union
           (select a2.id from attempts a2 where s.name_key !~ ' #' and a2.group_id = s.group_id
               and lower(regexp_replace(trim(coalesce(a2.data->>'student', '')), '\s+', ' ', 'g')) = s.name_key order by a2.created_at desc limit 12))
        order by a.created_at desc limit 12) t), '[]'::jsonb),
    'practice', coalesce((select jsonb_agg(jsonb_build_object('at', q.created_at, 'mistakes', q.fb->'mistakes', 'better', q.fb->'better') order by q.created_at desc)
        from (select * from practice_fb where student_id = s.id and fb is not null order by created_at desc limit 60) q), '[]'::jsonb));
$$;

-- a wrong clock on the phone: a negative or absurd time must not win the weekly ranking
create or replace function public.att_secs() returns trigger language plpgsql set search_path = public as $$
begin if new.secs < 0 or new.secs > 86400 then new.secs := null; end if; return new; end $$;
drop trigger if exists att_secs on public.reading_attempts;
create trigger att_secs before insert on public.reading_attempts for each row execute function public.att_secs();
drop trigger if exists att_secs on public.listening_attempts;
create trigger att_secs before insert on public.listening_attempts for each row execute function public.att_secs();

-- rank_1224 version; new: the slow part (rank_facts) runs once, not twice
create or replace function public.rank_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; fn int; sn date := date_trunc('month', now() at time zone 'Asia/Tashkent')::date; sp int; wp int; wn int; fl int; r jsonb; fc jsonb;
begin
  s := st_check(p_sid, p_pin);
  perform rank_roll();
  select jsonb_agg(to_jsonb(z)) into fc from rank_facts(s.id) z;
  insert into rank_titles (student_id, title) select s.id, e ->> 'id' from jsonb_array_elements(fc) e where (e ->> 'ok')::boolean on conflict do nothing;
  insert into rank_prefs (student_id, strong) values (s.id, rank_strong(s.id))
    on conflict (student_id) do update set strong = excluded.strong, at = now() where rank_prefs.strong is distinct from excluded.strong;
  select coalesce(sum(points), 0) into sp from activity where student_id = s.id and created_at >= rank_day0(sn) and kind <> 'carry';
  select pts, n into wp, wn from (
    select student_id, sum(points)::int pts, row_number() over (order by sum(points) desc, max(created_at) filter (where points > 0), student_id)::int n
      from activity where created_at >= week_start() and kind <> 'carry' group by 1 having sum(points) > 0) x where student_id = s.id;
  fl := rank_floor(s.id, sn);
  if to_regprocedure('public.friend_new(uuid)') is not null then fn := friend_new(s.id); end if;   -- null = friends are not open yet
  select jsonb_build_object('nm', duel_name(s.id), 'fn', fn, 'ch', to_regclass('public.chat_msgs') is not null, 'x', rank_xp(s.id), 't', rank_worn(s.id), 'pick', f.title, 'hide', f.hide, 's', f.strong,
    'wn', wn, 'wp', coalesce(wp, 0), 'total', (select coalesce(sum(points), 0) from activity where student_id = s.id),
    'tests', (select count(*) from reading_attempts where student_id = s.id) + (select count(*) from listening_attempts where student_id = s.id)
           + (select count(*) from writing_attempts where student_id = s.id),
    'group', (select g.nm from rank_group(s.id) g),
    'season', jsonb_build_object('m', to_char(sn, 'YYYY-MM'), 'p', sp, 'l', greatest(fl, rank_lg(sp)), 'days', (sn + interval '1 month')::date - tz_date()),
    'old', coalesce((select jsonb_agg(jsonb_build_object('m', to_char(season, 'YYYY-MM'), 'l', league) order by season desc) from rank_seasons where student_id = s.id), '[]'::jsonb),
    'titles', (select jsonb_object_agg(z ->> 'id', jsonb_build_object('c', z -> 'c', 'n', z -> 'n', 'a', z -> 'a', 'ok', z -> 'ok', 'w', (z ->> 'ok')::boolean and rank_holds(s.id, z ->> 'id')))
                 from jsonb_array_elements(fc) z),
    'new', coalesce((select jsonb_agg(t.title order by rank_tier(t.title) desc, t.at desc, t.title) from rank_titles t where t.student_id = s.id and not t.seen), '[]'::jsonb))
    into r from rank_prefs f where f.student_id = s.id;
  return r;
end $$;

-- ---------- 4. admin statistics: the same answers, one pass over each table ----------
-- "set statement_timeout": PostgREST applies a function's own setting to the call, so the admin page gets more than the 3 s of the anon role
create or replace function public.admin_stats(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '25s' set work_mem = '32MB' set jit = off as $$
declare
  d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  tz text := 'Asia/Tashkent';
  t0 timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';  -- today 00:00 Tashkent
  since timestamptz; prev timestamptz; hs timestamptz; d0 date; d1 date; r jsonb;
begin
  perform admin_only(pw);
  since := case when d = 1 then t0 else t0 - (d - 1) * interval '1 day' end;
  prev := since - (now() - since);
  hs := greatest(since, now() - interval '30 days') - case when d < 7 then interval '6 days' else interval '0' end;
  d1 := (t0 at time zone tz)::date; d0 := d1 - (greatest(d, 14) - 1);

  -- visits of the period once, the device as a number (counting different numbers is much faster than texts)
  create temp table if not exists _vis (dv bigint, sid uuid, view text, src text, mob boolean, at timestamptz, day date) on commit drop;
  truncate _vis;
  insert into _vis select hashtextextended(dev, 0), sid, view, coalesce(nullif(src, ''), 'direct'), mob, at, (at at time zone tz)::date
    from visits where at >= least(prev, hs, d0::timestamp at time zone tz);
  analyze _vis;
  create temp table if not exists _act (sid uuid, at timestamptz, k text, day date) on commit drop;
  truncate _act;
  insert into _act select x.sid, x.at, x.k, (x.at at time zone tz)::date from (
    select student_id sid, created_at at, 'reading' k from reading_attempts where created_at > prev - interval '31 days'
    union all select student_id, created_at, 'listening' from listening_attempts where created_at > prev - interval '31 days'
    union all select student_id, created_at, 'writing' from writing_attempts where created_at > prev - interval '31 days'
    union all select student_id, created_at, 'speaking' from practice_fb where created_at > prev - interval '31 days'
    union all select student_id, created_at, 'tutor' from tutor_log where created_at > prev - interval '31 days'
    union all select student_id, created_at, kind from activity where created_at > prev - interval '31 days'
    union all select id, last_seen, 'visit' from students where last_seen > prev - interval '31 days') x;
  analyze _act;
  -- one row per student: what the numbers below need
  create temp table if not exists _st (sid uuid primary key, last timestamptz, last_do timestamptz, n int, inprev boolean) on commit drop;
  truncate _st;
  insert into _st select sid, max(at), max(at) filter (where k <> 'visit'), count(*) filter (where at >= since and k <> 'visit'),
      coalesce(bool_or(at >= prev and at < since), false) from _act where sid is not null group by sid;
  analyze _st;

  r := jsonb_build_object(
    'days', d, 'since', since, 'now', now(),
    'online', (select count(distinct dev) from visits where at > now() - interval '5 minutes'),
    'online_names', (select coalesce(jsonb_agg(distinct s.name), '[]'::jsonb) from visits v join students s on s.id = v.sid where v.at > now() - interval '5 minutes'),
    'track_from', (select min(at) from visits),
    'active', (select count(*) from _st where last >= since),
    'active_prev', (select count(*) from _st where inprev),
    'dau', (select count(*) from _st where last >= t0),
    'wau', (select count(*) from _st where last >= now() - interval '7 days'),
    'mau', (select count(*) from _st where last >= now() - interval '30 days'),
    'new', (select count(*) from students where created_at >= since),
    'new_prev', (select count(*) from students where created_at >= prev and created_at < since),
    'total', (select count(*) from students),
    'premium', (select count(*) from students where premium_until > now()),
    'tg', (select count(*) from students where tg_chat is not null),
    'revenue', (select coalesce(sum(amount), 0) from pay_requests where status = 'ok' and coalesce(decided_at, created_at) >= since),
    'revenue_prev', (select coalesce(sum(amount), 0) from pay_requests where status = 'ok' and coalesce(decided_at, created_at) >= prev and coalesce(decided_at, created_at) < since),
    'paid', (select count(*) from pay_requests where status = 'ok' and coalesce(decided_at, created_at) >= since),
    'pending', (select count(*) from pay_requests where status = 'new'),
    'mocks_new', (select count(*) from attempts where created_at >= since),
    -- one row per day (Tashkent dates) for the chart: at least 14 days
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', g::date, 'v', coalesce(v.n, 0), 'a', coalesce(a.n, 0), 'n', coalesce(s.n, 0)) order by g), '[]'::jsonb)
        from generate_series(d0::timestamp, d1::timestamp, interval '1 day') g
        left join (select day, count(*) n from (select distinct day, dv from _vis where day >= d0) x group by 1) v on v.day = g::date
        left join (select day, count(*) n from (select distinct day, sid from _act where day >= d0 and sid is not null) x group by 1) a on a.day = g::date
        left join (select (created_at at time zone tz)::date as day, count(*) n from students where created_at >= d0::timestamp at time zone tz group by 1) s on s.day = g::date),
    'sections', jsonb_build_object(
        'reading', (select count(*) from reading_attempts where created_at >= since),
        'listening', (select count(*) from listening_attempts where created_at >= since),
        'writing', (select count(*) from writing_attempts where created_at >= since),
        'speaking', (select count(*) from practice_fb where created_at >= since) + (select count(*) from activity where kind in ('topic', 'quiz', 'mfix') and created_at >= since),
        'mock', (select count(*) from attempts where created_at >= since),
        'tutor', (select count(*) from tutor_log where created_at >= since),
        'cards', (select count(*) from activity where kind in ('srs', 'cards') and created_at >= since)),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('v', view, 'n', n) order by n desc), '[]'::jsonb) from (
        select view, count(*) n from (select distinct view, dv from _vis where at >= since and view is not null) y group by view order by 2 desc limit 15) x),
    'heat', (select coalesce(jsonb_agg(jsonb_build_array(dw, hr, n)), '[]'::jsonb) from (
        select extract(isodow from h)::int dw, extract(hour from h)::int hr, sum(n) n
          from (select date_trunc('hour', at at time zone tz) h, count(*) n from _vis where at >= hs group by 1) y group by 1, 2) x),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('s', s, 'n', n) order by n desc), '[]'::jsonb) from (
        select src s, count(*) n from (select distinct src, dv from _vis where at >= since) y group by 1 order by 2 desc limit 8) x),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'group', g.name, 'seen', s.last_seen,
        'prem', coalesce(s.premium_until > now(), false), 'tg', s.tg_chat is not null) order by s.last_seen desc), '[]'::jsonb)
        from (select * from students where last_seen is not null order by last_seen desc limit 25) s left join groups g on g.id = s.group_id),
    'newest', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'at', s.created_at) order by s.created_at desc), '[]'::jsonb)
        from (select * from students order by created_at desc limit 10) s),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'n', x.n, 'pts', x.pts) order by x.n desc), '[]'::jsonb) from (
        select a.sid, a.n, (select coalesce(sum(points), 0) from activity where student_id = a.sid and created_at >= since) pts
        from _st a where a.n > 0 order by a.n desc limit 10) x join students s on s.id = x.sid),
    'idle', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'last', x.last, 'tg', s.tg_chat is not null) order by x.last desc), '[]'::jsonb) from (
        select sid, last from _st where last < now() - interval '7 days' and last > now() - interval '30 days' order by last desc limit 30) x join students s on s.id = x.sid),
    'expiring', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'phone', phone, 'until', premium_until) order by premium_until), '[]'::jsonb)
        from students where premium_until between now() and now() + interval '3 days'),
    'never_n', (select count(*) from students s where s.created_at < now() - interval '2 days' and not exists (select 1 from _st a where a.sid = s.id and a.last_do is not null)),
    'tests_r', (select coalesce(jsonb_agg(jsonb_build_object('t', test_no, 'p', p, 'n', n) order by p), '[]'::jsonb) from (
        select test_no, round(100.0 * sum(correct) / nullif(sum(total), 0)) p, count(*) n from reading_attempts where created_at > now() - interval '90 days'
        group by test_no having count(*) >= 3) x),
    'tests_l', (select coalesce(jsonb_agg(jsonb_build_object('t', test_no, 'p', p, 'n', n) order by p), '[]'::jsonb) from (
        select test_no, round(100.0 * sum(correct) / nullif(sum(total), 0)) p, count(*) n from listening_attempts where created_at > now() - interval '90 days'
        group by test_no having count(*) >= 3) x),
    'errors', (select coalesce(jsonb_agg(jsonb_build_object('msg', msg, 'view', view, 'n', n, 'devs', devs, 'last', last, 'ua', ua) order by last desc), '[]'::jsonb) from (
        select msg, max(view) view, count(*) n, count(distinct dev) devs, max(at) last, max(ua) ua from err_log where at > now() - interval '7 days'
        group by msg order by max(at) desc limit 30) x)
  );
  -- devices of the period: one row per device
  return r || (select jsonb_build_object('visitors', v, 'visitors_prev', vp, 'views', n, 'mobile', m, 'desktop', dk,
        'funnel', jsonb_build_object('visitors', v,
          'signed', (select count(*) from students where created_at >= since),
          'tried', (select count(*) from students s join _st a on a.sid = s.id where s.created_at >= since and a.last_do is not null),
          'paid', (select count(distinct p.student_id) from pay_requests p join students s on s.id = p.student_id where s.created_at >= since and p.status = 'ok')))
      from (select count(*) filter (where a > 0) v, count(*) filter (where b > 0) vp, coalesce(sum(a), 0) n, count(*) filter (where c > 0) m, count(*) filter (where e > 0) dk
              from (select dv, count(*) filter (where at >= since) a, count(*) filter (where at >= prev and at < since) b,
                           count(*) filter (where at >= since and mob) c, count(*) filter (where at >= since and not mob) e from _vis group by dv) x) y);
end $$;

create or replace function public.admin_insights(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '25s' set work_mem = '32MB' set jit = off as $$
declare
  d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  tz text := 'Asia/Tashkent';
  t0 timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  w0 timestamptz := date_trunc('week', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';  -- this Monday 00:00
  since timestamptz; r jsonb; act_n int;
begin
  perform admin_only(pw);
  since := case when d = 1 then t0 else t0 - (d - 1) * interval '1 day' end;

  -- every real action (tests, exercises, checks, visits by a signed-in student) for the last 100 days, one row per student, kind and week
  create temp table if not exists _ia (sid uuid, k text, wk int, last timestamptz, inp boolean) on commit drop;
  truncate _ia;
  insert into _ia
    select x.sid, x.k, floor(extract(epoch from x.at - w0) / 604800)::int, max(x.at), bool_or(x.at >= since) from (
    select student_id sid, created_at at, 'reading' k from reading_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'listening' from listening_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'writing' from writing_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'speaking' from practice_fb where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'tutor' from tutor_log where created_at > now() - interval '100 days'
    union all select student_id, created_at, case when kind in ('srs', 'cards') then 'cards' when kind in ('topic', 'quiz', 'mfix') then 'speaking' else kind end
      from activity where created_at > now() - interval '100 days'
    union all select sid, at, 'visit' from visits where sid is not null and at > now() - interval '100 days') x group by 1, 2, 3;
  create index if not exists _ia_sid on _ia (sid);
  analyze _ia;
  select count(distinct sid) into act_n from _ia where inp and k <> 'visit';

  -- first payment per student (for new vs renewal)
  create temp table if not exists _ip (sid uuid, at timestamptz, amount int, days int, first boolean) on commit drop;
  truncate _ip;
  insert into _ip
    select student_id, coalesce(decided_at, created_at), coalesce(amount, 0), days,
           row_number() over (partition by student_id order by coalesce(decided_at, created_at)) = 1
    from pay_requests where status = 'ok';

  r := jsonb_build_object(
    'days', d,
    -- weekly sign-up cohorts: how many came back in each following week
    'cohorts', (with s as (select id, floor(extract(epoch from created_at - w0) / 604800)::int sw from students where created_at >= w0 - interval '7 weeks'),
        n as (select sw, count(*) n from s group by 1),
        p as (select s.sw, a.wk - s.sw i, count(distinct s.id) p from s join _ia a on a.sid = s.id where a.wk - s.sw between 0 and 4 group by 1, 2)
        select coalesce(jsonb_agg(jsonb_build_object('w', ((w0 + w * interval '7 days') at time zone tz)::date, 'n', coalesce(n.n, 0),
            'r', (select jsonb_agg(case when w + g > 0 then null else coalesce(p.p, 0) end order by g) from generate_series(0, 4) g left join p on p.sw = w and p.i = g)) order by w desc), '[]'::jsonb)
          from generate_series(-7, 0) w left join n on n.sw = w),

    -- money
    'months', (select coalesce(jsonb_agg(jsonb_build_object('m', to_char(m, 'YYYY-MM'),
        'sum', (select coalesce(sum(amount), 0) from _ip where (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month'),
        'new', (select count(*) from _ip where first and (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month'),
        'ren', (select count(*) from _ip where not first and (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month')) order by m), '[]'::jsonb)
        from generate_series(date_trunc('month', now() at time zone tz) - interval '5 months', date_trunc('month', now() at time zone tz), interval '1 month') m),
    'payers', (select count(distinct sid) from _ip),
    'repeat', (select count(*) from (select sid from _ip group by sid having count(*) > 1) x),
    'ltv', (select coalesce(round(sum(amount)::numeric / nullif(count(distinct sid), 0)), 0) from _ip),
    'rev_all', (select coalesce(sum(amount), 0) from _ip),
    'plan_mix', (select coalesce(jsonb_agg(jsonb_build_object('days', dd, 'n', n, 'sum', s) order by dd), '[]'::jsonb) from (
        select coalesce(days, 30) dd, count(*) n, sum(amount) s from _ip where at >= since group by 1) x),
    'to_pay_days', (select round(percentile_cont(0.5) within group (order by extract(epoch from p.at - s.created_at) / 86400)::numeric, 1)
        from _ip p join students s on s.id = p.sid where p.first),
    'declined', (select count(*) from pay_requests where status = 'no' and created_at >= since),
    -- Premium ended in the last 30 days and not renewed: people to win back
    'lapsed', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'until', s.premium_until, 'tg', s.tg_chat is not null,
        'last', (select max(last) from _ia where sid = s.id)) order by s.premium_until desc), '[]'::jsonb)
        from students s where s.premium_until between now() - interval '30 days' and now()),
    -- paying now but not using it (no action in 5+ days): risk they will not renew
    'prem_quiet', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'until', s.premium_until, 'last', x.last) order by x.last nulls first), '[]'::jsonb)
        from students s left join lateral (select max(last) last from _ia where sid = s.id and k <> 'visit') x on true
        where s.premium_until > now() and (x.last is null or x.last < now() - interval '5 days')),

    -- sources: device → student → payment
    'src_conv', (with q as (select distinct on (v.sid) v.sid, coalesce(nullif(v.src, ''), 'direct') src, s.created_at
              from visits v join students s on s.id = v.sid where v.sid is not null order by v.sid, v.at),
        vv as (select src, count(*) n from (select distinct coalesce(nullif(src, ''), 'direct') src, dev from visits where at >= since) y group by 1)
        select coalesce(jsonb_agg(jsonb_build_object('s', src, 'v', v, 'st', st, 'p', p) order by v desc), '[]'::jsonb) from (
        select q.src, coalesce(max(vv.n), 0) v,
          count(*) filter (where q.created_at >= since) st,
          count(*) filter (where exists (select 1 from _ip p where p.sid = q.sid)) p
        from q left join vv on vv.src = q.src
        group by q.src order by 2 desc limit 10) x),

    -- what share of active students used each section, free vs Premium
    'act_n', act_n,
    'reach', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n, 'pr', pr) order by n desc), '[]'::jsonb) from (
        select a.k, count(distinct a.sid) n, count(distinct a.sid) filter (where s.premium_until > now()) pr
        from _ia a join students s on s.id = a.sid where a.inp and a.k <> 'visit' group by a.k) x),
    'prem_act', (select count(distinct a.sid) from _ia a join students s on s.id = a.sid where a.inp and a.k <> 'visit' and s.premium_until > now()),

    -- levels from the monthly-plan questionnaire
    'lv_cur', (select coalesce(jsonb_object_agg(l, n), '{}'::jsonb) from (select coalesce(nullif(answers->>'cur', ''), '?') l, count(*) n from study_goal group by 1) x),
    'lv_target', (select coalesce(jsonb_object_agg(l, n), '{}'::jsonb) from (select coalesce(nullif(answers->>'target', ''), '?') l, count(*) n from study_goal group by 1) x),
    'goals', (select count(*) from study_goal),
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'exam', g.answers->>'exam', 'cur', g.answers->>'cur', 'target', g.answers->>'target',
        'prem', coalesce(s.premium_until > now(), false)) order by g.answers->>'exam'), '[]'::jsonb)
        from study_goal g join students s on s.id = g.student_id
        where rem2_date(g.answers->>'exam') between (now() at time zone tz)::date and (now() at time zone tz)::date + 30),

    -- groups side by side
    'groups', (with a as (select distinct sid from _ia where inp and k <> 'visit'),
        n as (select s.group_id gid, count(*) n, count(a.sid) act, count(*) filter (where s.premium_until > now()) prem from students s left join a on a.sid = s.id group by 1),
        r1 as (select s.group_id gid, round(100.0 * sum(correct) / nullif(sum(total), 0)) v from reading_attempts x join students s on s.id = x.student_id where x.created_at >= since group by 1),
        l1 as (select s.group_id gid, round(100.0 * sum(correct) / nullif(sum(total), 0)) v from listening_attempts x join students s on s.id = x.student_id where x.created_at >= since group by 1),
        w1 as (select s.group_id gid, round(avg(score)) v from writing_attempts x join students s on s.id = x.student_id where x.score is not null and x.created_at >= since group by 1)
        select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'web', g.is_web, 'n', n.n, 'act', n.act, 'r', r1.v, 'l', l1.v, 'w', w1.v, 'prem', n.prem) order by n.act desc, n.n desc), '[]'::jsonb)
          from groups g join n on n.gid = g.id left join r1 on r1.gid = g.id left join l1 on l1.gid = g.id left join w1 on w1.gid = g.id),

    -- weekly average results (12 weeks)
    'trend', (with r1 as (select floor(extract(epoch from created_at - w0) / 604800)::int w, round(100.0 * sum(correct) / nullif(sum(total), 0)) v, count(*) n from reading_attempts where created_at >= w0 - interval '11 weeks' group by 1),
        l1 as (select floor(extract(epoch from created_at - w0) / 604800)::int w, round(100.0 * sum(correct) / nullif(sum(total), 0)) v, count(*) n from listening_attempts where created_at >= w0 - interval '11 weeks' group by 1),
        w1 as (select floor(extract(epoch from created_at - w0) / 604800)::int w, round(avg(score)) v from writing_attempts where score is not null and created_at >= w0 - interval '11 weeks' group by 1)
        select coalesce(jsonb_agg(jsonb_build_object('d', ((w0 + w * interval '7 days') at time zone tz)::date, 'r', r1.v, 'l', l1.v, 'w', w1.v,
            'n', coalesce(r1.n, 0) + coalesce(l1.n, 0)) order by w), '[]'::jsonb)
          from generate_series(-11, 0) w left join r1 using (w) left join l1 using (w) left join w1 using (w)),

    -- tests nobody opened in 90 days, Writing test use
    'unused_r', (select coalesce(jsonb_agg(t order by t), '[]'::jsonb) from generate_series(1, 70) t left join (select distinct test_no from reading_attempts where created_at > now() - interval '90 days') x on x.test_no = t where x.test_no is null),
    'unused_l', (select coalesce(jsonb_agg(t order by t), '[]'::jsonb) from generate_series(1, 70) t left join (select distinct test_no from listening_attempts where created_at > now() - interval '90 days') x on x.test_no = t where x.test_no is null),
    'tests_w', (select coalesce(jsonb_agg(jsonb_build_object('t', test_no, 'n', n, 's', s) order by n desc), '[]'::jsonb) from (
        select test_no, count(*) n, round(avg(score)) s from writing_attempts where created_at > now() - interval '90 days' group by 1 order by 2 desc limit 10) x),
    'w_tasks', (select coalesce(jsonb_object_agg(coalesce(task, 'mock'), n), '{}'::jsonb) from (select task, count(*) n from writing_attempts where created_at >= since group by 1) x),
    'tutor_n', (select count(*) from tutor_log where created_at >= since),
    'demo_n', (select count(*) from demo_log where created_at >= since)
  );
  return r;
end $$;

create or replace function public.admin_grow(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '25s' set work_mem = '32MB' set jit = off as $$
declare d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  since timestamptz := tz_today() - (case when p_days in (1, 7, 30, 90) then p_days else 7 end - 1) * interval '1 day';
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'days', d,
    'sections', (select coalesce(jsonb_agg(jsonb_build_object('v', view, 'n', n, 'dev', dv, 'st', st) order by n desc), '[]'::jsonb) from (
        select a.view, a.n, a.dv, coalesce(b.st, 0) st from
          (select view, sum(n) n, count(*) dv from (select view, dev, count(*) n from visits where at >= since and view is not null group by 1, 2) x group by 1) a
          left join (select view, count(*) st from (select distinct view, sid from visits where at >= since and view is not null and sid is not null) x group by 1) b using (view)) x),
    -- same rule as st_streak(), for everybody at once
    'streaks', (with s as (select id from students where last_seen > now() - interval '3 days'),
        dd as (select a.student_id sid, (a.created_at at time zone 'Asia/Tashkent')::date x from activity a join s on s.id = a.student_id where a.created_at > now() - interval '400 days'
               union select f.student_id, f.day from streak_freeze f join s on s.id = f.student_id),
        s0 as (select s.id sid, case when exists (select 1 from dd where dd.sid = s.id and dd.x = tz_date()) then tz_date() else tz_date() - 1 end x0 from s),
        q as (select dd.sid, s0.x0, dd.x, row_number() over (partition by dd.sid order by dd.x desc)::int rn from dd join s0 on s0.sid = dd.sid where dd.x <= s0.x0),
        z as (select s.id, count(q.x) n from s left join q on q.sid = s.id and q.x = q.x0 - (q.rn - 1) group by s.id)
        select jsonb_build_object('s3', count(*) filter (where n >= 3), 's7', count(*) filter (where n >= 7), 's30', count(*) filter (where n >= 30), 'best', coalesce(max(n), 0)) from z),
    'freezes', (select count(*) from streak_freeze where day >= since::date),
    'tg_login', (select count(*) from students where tg_uid is not null),
    'tg_new', (select count(*) from students where tg_uid is not null and phone is null and created_at >= since),
    'push', (select count(*) from push_subs),
    'push_st', (select count(distinct student_id) from push_subs),
    'certs', (select count(*) from certs where created_at >= since),
    'exam_set', (select count(*) from students where exam_date >= tz_date()),
    'leads', (select coalesce(jsonb_agg(to_jsonb(l) order by l.created_at desc), '[]'::jsonb) from (select * from b2b_leads order by created_at desc limit 30) l),
    'bcasts', (select coalesce(jsonb_agg(jsonb_build_object('text', left(text, 120), 'sent', sent, 'at', created_at) order by created_at desc), '[]'::jsonb)
                 from (select * from grow_bcast order by created_at desc limit 5) b));
end $$;

-- ---------- 5. visits brake, nightly clean-up ----------
-- database size, measured at most once in 10 minutes (a page view must stay cheap)
create table if not exists public.db_meter (id int primary key check (id = 1), at timestamptz not null, mb int not null);
create table if not exists public.visits_day (
  day date not null, view text not null, src text not null, n int not null, devs int not null, primary key (day, view, src));
alter table public.db_meter enable row level security;      -- no policies: only the functions below
alter table public.visits_day enable row level security;
revoke all on table public.db_meter, public.visits_day from public, anon, authenticated;

create or replace function public.db_mb() returns int
language plpgsql security definer set search_path = public as $$
declare r db_meter;
begin
  select * into r from db_meter where id = 1;
  if r.id is null or r.at < now() - interval '10 minutes' then
    r.mb := pg_database_size(current_database()) / 1048576;
    if pg_try_advisory_xact_lock(hashtext('db_meter')) then
      insert into db_meter values (1, now(), r.mb) on conflict (id) do update set at = excluded.at, mb = excluded.mb;
    end if;
  end if;
  return r.mb;
end $$;

create or replace function public.track(p_dev text, p_view text, p_src text, p_mob boolean, p_sid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare ip text; sid0 uuid;
begin
  if p_dev is null or length(p_dev) < 8 or length(p_dev) > 40 then return; end if;
  ip := att_ip();
  if ip is not null and rate_add('tr:ip:' || md5(ip), 3600, 1) > 1200 then return; end if;
  if rate_add('tr:d:' || md5(p_dev), 3600, 1) > 120 then return; end if;
  if rate_add('track', 3600, 1) > 50000 then return; end if;
  if p_sid is not null then
    select id into sid0 from students where id = p_sid;
    update students set last_seen = now() where id = p_sid and (last_seen is null or last_seen < now() - interval '2 minutes');
  end if;
  -- payments and results need the room more than statistics do
  if db_mb() > 440 or rate_add('track_day', 86400, 1) > 80000 then return; end if;
  if (select count(*) from visits where dev = p_dev and at > now() - interval '1 day') >= 300 then return; end if;
  insert into visits (dev, sid, view, src, mob) values (p_dev, sid0, left(p_view, 30), left(p_src, 30), p_mob);
end $$;

-- old visits become one small row per day, page and source; the statistics page keeps 120 days as before while there is room
create or replace function public.visits_fold(p_days int) returns bigint
language plpgsql security definer set search_path = public as $$
declare cut timestamptz := (date_trunc('day', now() at time zone 'Asia/Tashkent') - make_interval(days => greatest(p_days, 14))) at time zone 'Asia/Tashkent'; n bigint;
begin
  insert into visits_day (day, view, src, n, devs)
    select (at at time zone 'Asia/Tashkent')::date, coalesce(view, ''), coalesce(nullif(src, ''), 'direct'), count(*), count(distinct dev) from visits where at < cut group by 1, 2, 3
    on conflict (day, view, src) do update set n = visits_day.n + excluded.n, devs = visits_day.devs + excluded.devs;
  delete from visits where at < cut;
  get diagnostics n = row_count;
  return n;
end $$;

-- fix_1214b version; new: visits by size, study days older than 180 days stay as 0-point rows (streaks), pictures of undecided receipts,
-- old bot slots and calls, one Telegram warning for the admin when the database is nearly full
create or replace function public.cp_cleanup() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare out jsonb := '{}'::jsonb; n bigint; mb int := pg_database_size(current_database()) / 1048576;
begin
  if to_regclass('public.visits') is not null then
    out := out || jsonb_build_object('visits', visits_fold(case when mb > 420 then 14 when mb > 350 then 35 else 120 end));
  end if;
  if to_regclass('public.err_log') is not null then
    delete from err_log where at < now() - interval '30 days'; get diagnostics n = row_count; out := out || jsonb_build_object('err_log', n);
  end if;
  if to_regclass('public.ai_use') is not null then
    delete from ai_use where at < now() - interval '30 days'; get diagnostics n = row_count; out := out || jsonb_build_object('ai_use', n);
  end if;
  if to_regclass('public.admin_fail_log') is not null then
    delete from admin_fail_log where at < now() - interval '30 days'; get diagnostics n = row_count; out := out || jsonb_build_object('admin_fail_log', n);
  end if;
  if to_regclass('public.tutor_log') is not null then
    delete from tutor_log; get diagnostics n = row_count; out := out || jsonb_build_object('tutor_log', n);
  end if;
  if to_regclass('public.practice_fb') is not null then
    delete from practice_fb where created_at < now() - interval '90 days'; get diagnostics n = row_count; out := out || jsonb_build_object('practice_fb', n);
  end if;
  if to_regclass('public.activity') is not null then
    -- the days themselves stay (one 0-point row per day), so a streak longer than 180 days is not cut
    insert into activity (student_id, kind, ref, points, created_at)
      select student_id, 'day', x::text, 0, (x + time '12:00') at time zone 'Asia/Tashkent' from (
        select distinct student_id, (created_at at time zone 'Asia/Tashkent')::date x from activity
         where created_at < now() - interval '180 days' and kind not in ('hwitem', 'carry') and not (kind = 'day' and points = 0)) z
       where not exists (select 1 from activity a where a.student_id = z.student_id and a.kind = 'day' and a.points = 0
                           and (a.created_at at time zone 'Asia/Tashkent')::date = z.x);
    -- points stay: old rows are summed into one 'carry' row per student (dated 2000-01-01, so it counts in the
    -- all-time total but not in week / streak / "today"); homework rows ('hwitem') are kept.
    with del as (
      delete from activity where created_at < now() - interval '180 days' and kind not in ('hwitem', 'carry') and not (kind = 'day' and points = 0)
      returning student_id, points),
    agg as (select student_id, sum(points)::int p from del group by student_id),
    upd as (
      update activity a set points = a.points + agg.p from agg
       where a.kind = 'carry' and a.created_at = '2000-01-01 00:00+00' and a.student_id = agg.student_id returning a.student_id),
    ins as (
      insert into activity (student_id, kind, ref, points, created_at)
      select agg.student_id, 'carry', null, agg.p, '2000-01-01 00:00+00' from agg
       where agg.student_id not in (select student_id from upd) returning 1)
    select (select count(*) from del) into n;
    out := out || jsonb_build_object('activity', n);
  end if;
  if to_regclass('public.pay_requests') is not null then
    update pay_requests set img = '' where status <> 'new' and img <> '' and decided_at < now() - interval '90 days';
    get diagnostics n = row_count; out := out || jsonb_build_object('pay_img', n);
    update pay_requests set img = '' where status = 'new' and img <> '' and created_at < now() - interval '90 days';
  end if;
  if to_regclass('public.bot_slot') is not null then delete from bot_slot where day < current_date - 60; end if;
  if to_regclass('public.friend_calls') is not null then delete from friend_calls where day < current_date - 60; end if;
  delete from rate_ctr where win < extract(epoch from now()) - 2 * 86400;
  if to_regclass('cron.job_run_details') is not null then
    begin
      execute 'delete from cron.job_run_details where end_time < now() - interval ''7 days''';
      get diagnostics n = row_count; out := out || jsonb_build_object('cron_runs', n);
    exception when others then out := out || jsonb_build_object('cron_runs', 'no access');
    end;
  end if;
  out := out || jsonb_build_object('mb', mb);
  if mb > 380 and rate_add('db_warn', 172800, 1) = 1 then
    perform tg_send('⚠️ CEFRprep bazasi ' || mb || ' MB (chegara 500 MB). Eski statistika qisqartirildi. Yana oʻssa, Claude ga yozing.');
  end if;
  return out;
end $$;

-- ---------- 6. homework bot: nothing is lost when Telegram refuses a message ----------
-- hw_control_1224 version; new: 'lid' (lesson) and 'gid' (group) in every job, so that hw_undo can take it back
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
         where extract(hour from t at time zone 'Asia/Tashkent') between 8 and 21;
        if coalesce(array_length(slots, 1), 0) > 0 then
          k := l.reports + 1;
          r := slots[greatest(1, ceil(array_length(slots, 1) * k / 3.0)::int)];
          if k < 3 then r := slots[greatest(1, ceil(array_length(slots, 1) * k / 4.0)::int)]; end if;
          if now() >= r then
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

-- group-bot: Telegram refused this job of hw_due -> it is given out again at the next tick (at most 5 times, then the admin is told)
create or replace function public.hw_undo(p_key text, p_job jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare gid uuid; lid bigint; k text := p_job ->> 'k'; n int := 0; c bigint;
begin
  perform hw_key_ok(p_key);
  if k is null or k not in ('hw', 'rep', 'rem') then return false; end if;
  if p_job ->> 'gid' ~* '^[0-9a-f-]{36}$' then gid := (p_job ->> 'gid')::uuid;
  else select id into gid from hw_groups where chat = p_job ->> 'chat' order by active desc, created_at desc limit 1; end if;
  if k in ('hw', 'rep') then
    if p_job ->> 'lid' ~ '^\d{1,18}$' then lid := (p_job ->> 'lid')::bigint;
    else select id into lid from hw_lessons where group_id = gid and hw_lessons.n = jnum(p_job -> 'n') and off is null order by at desc limit 1; end if;
  end if;
  c := rate_add('hwundo:' || md5(concat_ws('|', k, gid, lid, p_job ->> 'i', p_job ->> 'h', p_job ->> 'at')), 86400, 1);
  if c > 5 then
    if c = 6 then perform tg_send('⚠️ Guruh boti xabarni yubora olmadi (5 marta urindi). Guruh: ' || coalesce((select name from hw_groups where id = gid), '?') || ', ' || coalesce(p_job ->> 'n', '') || '-dars. Bot guruhda adminmi, tekshiring.'); end if;
    return false;
  end if;
  if k = 'hw' then update hw_lessons set posted = false where id = lid and posted and off is null;
  elsif k = 'rep' and p_job ->> 'i' ~ '^[1-3]$' then update hw_lessons set reports = (p_job ->> 'i')::int - 1 where id = lid and reports = (p_job ->> 'i')::int;
  elsif k = 'rem' and p_job ->> 'h' ~ '^[13]$' and p_job ->> 'at' ~ '^\d{4}-\d\d-\d\d[T ]' then
    delete from hw_sent s where s.group_id = gid and s.at = (p_job ->> 'at')::timestamptz and s.k = 'r' || (p_job ->> 'h');
  else return false; end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- group-bot: a group became a supergroup and got a new chat id
create or replace function public.hw_chat_move(p_old text, p_new text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if p_new !~ '^-?\d{5,20}$' or coalesce(p_old, '') = '' then raise exception 'bad input'; end if;
  update hw_groups set chat = p_new where chat = p_old; get diagnostics n = row_count; return n;
end $$;
revoke all on function public.hw_undo(text, jsonb), public.hw_chat_move(text, text) from public, anon, authenticated;
grant execute on function public.hw_undo(text, jsonb), public.hw_chat_move(text, text) to service_role;

-- ---------- 7. payments ----------
create or replace function public.pay_img_cap() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_no boolean := false;
begin
  if coalesce(new.img, '') = '' or coalesce(new.status, 'new') <> 'new' then return new; end if;
  -- per internet address: 20 receipt pictures a day (mobile networks share addresses, so not lower)
  if rate_add('pay:ip:' || md5(coalesce(att_ip(), '?')), 86400, 1) > 20 then v_no := true; end if;
  -- never refuse a real payment: when the database is nearly full or the daily pool (40 MB) is used up, only the picture is left out
  if pg_database_size(current_database()) > 470 * 1048576 then v_no := true;
  elsif not v_no and rate_add('pay_img_day', 86400, octet_length(new.img)) > 40000000 then v_no := true; end if;
  if v_no then
    new.img := '';
    perform tg_send('💳 Yangi toʻlov soʻrovi keldi, lekin chek rasmi saqlanmadi (bazada joy kam). Oʻquvchi: '
      || coalesce((select name || ', +' || coalesce(phone, '-') from students where id = new.student_id), '?')
      || '. Saytda Admin -> Toʻlovlar sahifasini oching.');
  end if;
  return new;
end $$;

create or replace function public.pay_request(p_sid uuid, p_pin text, p_amount int, p_img text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r pay_requests;
begin
  s := st_check(p_sid, p_pin);
  if p_img is null or p_img !~ '^data:image/(jpeg|png|webp);base64,' or length(p_img) > 1500000 then raise exception 'bad image'; end if;
  perform pg_advisory_xact_lock(hashtext('pay:' || s.id::text));   -- receipts sent at the same moment are counted one by one
  if (select count(*) from pay_requests where student_id = s.id and created_at > now() - interval '1 day') >= 3 then raise exception 'too many'; end if;
  insert into pay_requests (student_id, amount, img)
  values (s.id, plan_price((select days from app_pay where id = 1)), p_img) returning * into r;
  return r.id;
end $$;

-- tiers_1223 version; new: the offer (119 000) is approved once per student. The second offer receipt (usually the same payment sent
-- again) is closed as "no" and the admin gets a message that says what to do if the money really came twice.
create or replace function public.pay_apply(p_id bigint, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r pay_requests; s students; d int; v_old boolean;
begin
  select * into r from pay_requests where id = p_id for update;
  if r.id is null then raise exception 'not found'; end if;
  d := coalesce(r.days, (select days from app_pay where id = 1));
  select * into s from students where id = r.student_id for update;
  if r.status <> 'new' then return jsonb_build_object('already', true, 'status', r.status, 'name', s.name, 'until', s.premium_until); end if;
  if p_ok and r.books and r.amount < plan_price(r.days)
     and exists (select 1 from pay_requests q where q.student_id = r.student_id and q.id <> r.id and q.status = 'ok' and q.books and q.amount < plan_price(q.days)) then
    update pay_requests set status = 'no', decided_at = now() where id = r.id;
    perform tg_send('⚠️ ' || s.name || ', +' || coalesce(s.phone, '-') || ': taklif boʻyicha ' || r.amount || ' soʻmlik chek avval tasdiqlangan, shuning uchun ikkinchisi yopildi (Premium qoʻshilmadi). '
      || 'Pul haqiqatan ikki marta tushgan boʻlsa: Admin -> Toʻlovlar -> «Premiumni qoʻlda berish».');
    return jsonb_build_object('already', true, 'status', 'no', 'dup', true, 'name', s.name, 'until', s.premium_until);
  end if;
  update pay_requests set status = case when p_ok then 'ok' else 'no' end, decided_at = now(),
         books = books and not (p_ok and exists (select 1 from pay_requests q where q.student_id = r.student_id and q.id <> r.id and q.books and q.status = 'ok')),
         amount = case when p_ok then coalesce(nullif(amount, 0), plan_price(d)) else amount end
   where id = r.id;
  if p_ok then
    -- sent before the new plans: the old rules. The middle plan gets 6 more hours: a page that was already open still said "all tests"
    v_old := r.created_at < (select tiers_at from app_pay where id = 1) + case when tier_days(d) = 2 then interval '6 hours' else interval '0' end;
    perform set_config('cp.tier', case when not v_old then tier_days(d)::text when r.lim then '1' else '' end, true);
    update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = s.id returning * into s;
    perform set_config('cp.tier', '', true);
    if v_old then update students set prem_old = premium_until where id = s.id; end if;
  end if;
  return jsonb_build_object('already', false, 'status', case when p_ok then 'ok' else 'no' end, 'name', s.name, 'until', s.premium_until, 'chat', s.tg_chat);
end $$;

-- tiers_1223 version; new: a double tap (same student, days and sum within 60 seconds) adds nothing
create or replace function public.a_premium_paid(pw text, p_sid uuid, p_days int, p_amount int) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare u timestamptz; v_id bigint; v_books boolean;
begin
  perform admin_only(pw);
  if coalesce(p_days, 0) <= 0 then raise exception 'bad days'; end if;
  select premium_until into u from students where id = p_sid for update;
  if not found then raise exception 'not found'; end if;
  if coalesce(p_amount, 0) > 0 and exists (select 1 from pay_requests where student_id = p_sid and by_hand and status = 'ok' and days = p_days
                                              and amount = p_amount and decided_at > now() - interval '60 seconds') then return u; end if;
  perform set_config('cp.tier', case when coalesce(p_amount, 0) > 0 then tier_days(p_days)::text else '' end, true);
  update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => p_days)
   where id = p_sid returning premium_until into u;
  perform set_config('cp.tier', '', true);
  if coalesce(p_amount, 0) > 0 then
    insert into pay_requests (student_id, amount, img, status, created_at, decided_at, days, by_hand, books)
    values (p_sid, p_amount, '', 'ok', now(), now(), p_days, true, max_books(p_sid, p_days)) returning id, books into v_id, v_books;
    if v_books then                                           -- the student bot tells the student and sends the 4 books, as after a receipt
      begin
        perform net.http_post(url := (select fn_url from app_fb where id = 1),
          body := jsonb_build_object('paynote', v_id, 'tok', (select tok from pay_requests where id = v_id)),
          headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
      exception when others then null; end;
    end if;
  end if;
  return u;
end $$;

-- ---------- 8. feedback limits hold when several requests come at once ----------
-- tiers_1223 version; new: a passed check holds one place for 125 seconds (the longest a feedback request takes) or until writing_save.
-- The place counts like a saved text, so parallel requests cannot pass the limit together. The bot in use now needs no change:
-- 'busy' is shown on the site as "try again in a minute".
create or replace function public.writing_check(p_sid uuid, p_pin text, p_cap int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; used int; today int; fr int; v_left int; hold int; pr boolean;
begin
  s := st_check(p_sid, p_pin);
  perform pg_advisory_xact_lock(hashtext('writing:' || s.id::text));
  select count(*) into hold from ai_use where student_id = s.id and kind = 'wres' and at > clock_timestamp() - interval '125 seconds';
  pr := rd_premium(s);
  if pr then
    select count(*) into today from writing_attempts where student_id = s.id and created_at >= tz_today();
    v_left := least(p_cap - today, plan_cap(s, 'fb') - fb_today(s.id));      -- least() skips null = no plan limit
    if v_left <= 0 then raise exception 'limit'; end if;
  else
    select count(*) into used from writing_attempts where student_id = s.id;
    select writing_free into fr from app_pay where id = 1;
    v_left := coalesce(fr, 3) - used;
    if v_left <= 0 then raise exception 'premium required'; end if;
  end if;
  if v_left - hold <= 0 then raise exception 'busy'; end if;
  insert into ai_use (student_id, kind, at) values (s.id, 'wres', clock_timestamp());
  return jsonb_build_object('premium', pr, 'left', v_left - hold);
end $$;

create or replace function public.writing_save(p_sid uuid, p_test int, p_mode text, p_task text, p_answers jsonb, p_fb jsonb, p_score int, p_secs int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare s students; nid bigint; pts int; v_ref text;
begin
  select * into s from students where id = p_sid;
  if s.id is null then raise exception 'no student'; end if;
  if p_test < 1 or p_test > 500 or p_mode not in ('mock', 'task') or (p_mode = 'task' and p_task not in ('t11', 't12', 't2'))
     or length(coalesce(p_answers::text, '')) > 30000 then raise exception 'bad input'; end if;
  insert into writing_attempts (student_id, test_no, mode, task, answers, fb, score, secs, premium)
  values (s.id, p_test, p_mode, case when p_mode = 'task' then p_task end, coalesce(p_answers, '{}'::jsonb), p_fb,
          case when p_mode = 'mock' then p_score end, p_secs, rd_premium(s))
  returning id into nid;
  delete from ai_use where id = (select id from ai_use where student_id = s.id and kind = 'wres' order by at <= clock_timestamp() - interval '125 seconds', at limit 1);   -- the held place is used now
  v_ref := p_test || ':' || p_mode || ':' || coalesce(p_task, '');
  pts := case when p_mode = 'mock' then 30 else 10 end;
  if exists (select 1 from activity a where a.student_id = s.id and a.kind = 'writing' and a.ref = v_ref
             and a.created_at > now() - interval '1 day') then pts := 0; end if;
  insert into activity (student_id, kind, ref, points) values (s.id, 'writing', v_ref, pts);
  return nid;
end $$;

-- student-bot: the feedback failed, the place goes back
create or replace function public.ai_unclaim(p_sid uuid, p_kind text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from ai_use where id = (select id from ai_use where student_id = p_sid and kind = p_kind and at >= tz_today() order by at desc, id desc limit 1);
  if p_kind in ('fb', 'writing') then
    delete from ai_use where id = (select id from ai_use where student_id = p_sid and kind = 'wres' order by at <= clock_timestamp() - interval '125 seconds', at limit 1);
  end if;
end $$;
-- student-bot: one lock for the plan's daily feedback number (Writing + Speaking) and the free Writing checks
create or replace function public.ai_fb_claim(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c int; n int;
begin
  s := st_check(p_sid, p_pin);
  perform pg_advisory_xact_lock(hashtext('ai_fb:' || s.id::text));
  select count(*) into n from ai_use where student_id = s.id and kind = 'fb' and at > clock_timestamp() - interval '150 seconds';
  if rd_premium(s) then c := plan_cap(s, 'fb'); n := n + fb_today(s.id);
  else c := coalesce((select writing_free from app_pay where id = 1), 3); n := n + (select count(*) from writing_attempts where student_id = s.id); end if;
  if c is not null and n >= c then return '{"ok": false}'::jsonb; end if;
  insert into ai_use (student_id, kind, at) values (s.id, 'fb', clock_timestamp());
  return '{"ok": true}'::jsonb;
end $$;
revoke all on function public.ai_unclaim(uuid, text), public.ai_fb_claim(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_unclaim(uuid, text), public.ai_fb_claim(uuid, text) to service_role;

-- feedback_setup version; new: two more keys for the bot
create or replace function public.fb_job(p_id text, p_tok text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a attempts; ch text;
begin
  select * into a from attempts where id = p_id;
  if a.id is null or coalesce(a.data->>'fbtok', '') = '' or a.data->>'fbtok' <> p_tok then return null; end if;
  ch := coalesce(a.tg_chat, (select tg_chat from students where (a.data->>'sid') ~* '^[0-9a-f-]{36}$' and id = (a.data->>'sid')::uuid));
  return jsonb_build_object('id', a.id, 'data', a.data - 'scores', 'chat', ch, 'fb', a.fb, 'sent', a.fb_sent is not null,
    'fb_retries', a.fb_retries, 'created_at', a.created_at,
    'today', (select count(*) from attempts where fb_chat = ch and fb_sent > now() - interval '24 hours' and fb_status = 'sent'));
end $$;
create index if not exists attempts_fb_chat on public.attempts (fb_chat, fb_sent) where fb_chat is not null;

-- ---------- 9. recordings (bucket speaking-audio) ----------
-- Files can be deleted only through the Storage API. Until now every visitor's browser asked for the list of files to delete, so anybody
-- could read that list and listen to the recordings on it. Now: the list is empty for visitors; the database itself deletes the files at
-- night (pg_net, the site's own publishable key), and the "delete" permission is open only during those minutes.
create table if not exists public.audio_gc (id int primary key check (id = 1), until timestamptz not null default '2000-01-01');
insert into public.audio_gc (id) values (1) on conflict do nothing;
alter table public.audio_gc enable row level security;     -- no policies
revoke all on table public.audio_gc from public, anon, authenticated;

do $do$
begin
  if to_regclass('public.audio_trash') is null or to_regclass('storage.objects') is null then raise notice 'audio_storage.sql is not set up: skipped'; return; end if;
  execute $x$ create or replace function public.audio_trash_list() returns jsonb
    language sql stable security definer set search_path = public, extensions as $f$ select '[]'::jsonb $f$ $x$;
  execute $x$ create or replace function public.audio_can_del(p_name text) returns boolean
    language sql stable security definer set search_path = public, extensions as $f$
    select exists (select 1 from audio_gc where id = 1 and until > now()) and exists (select 1 from audio_trash where path = p_name) $f$ $x$;

  -- asks Storage to delete the files on the list; what is really gone leaves the list at the next clean-up
  execute $x$ create or replace function public.audio_gc_run() returns int
    language plpgsql security definer set search_path = public, extensions as $f$
    declare host text := (select substring(fn_url from '^https://[a-z0-9-]+[.]supabase[.]co') from app_fb where id = 1); p text; n int := 0;
    begin
      if host is null then return 0; end if;
      update audio_gc set until = now() + interval '10 minutes' where id = 1;
      for p in select t.path from audio_trash t where exists (select 1 from storage.objects o where o.bucket_id = 'speaking-audio' and o.name = t.path) order by t.added limit 1500 loop
        perform net.http_delete(url := host || '/storage/v1/object/speaking-audio/' || p,
          headers := '{"apikey": "sb_publishable_xln7VN0HZNuTGXXGTGK_1A_fsNyhF-q"}'::jsonb, timeout_milliseconds := 20000);
        n := n + 1;
      end loop;
      return n;
    end $f$ $x$;

  -- audio_storage version; new: only students' own recordings count towards the 900 MB, and one younger than 7 days is never removed for space;
  -- files that belong to no attempt go after 1 day (after 2 hours when there are more than 200 MB of them)
  execute $x$ create or replace function public.audio_cleanup(p_days int default 30) returns jsonb
    language plpgsql security definer set search_path = public, extensions as $f$
    declare n_old int; n_orph int; n_big int := 0; tot bigint; orph bigint; n_gc int := 0; late int;
    begin
      if p_days < 7 then p_days := 7; end if;
      update attempts set data = data || jsonb_build_object('audio_purged', true)
       where created_at < now() - make_interval(days => p_days)
         and exists (select 1 from attempt_audio where attempt_id = attempts.id);
      delete from attempt_audio au using attempts a
       where a.id = au.attempt_id and a.created_at < now() - make_interval(days => p_days);
      get diagnostics n_old = row_count;

      select coalesce(sum((o.metadata->>'size')::bigint), 0) into orph from storage.objects o
       where o.bucket_id = 'speaking-audio' and not exists (select 1 from attempt_audio au where au.path = o.name);
      insert into audio_trash (path)
      select o.name from storage.objects o
       where o.bucket_id = 'speaking-audio' and o.created_at < now() - case when orph > 200 * 1048576 then interval '2 hours' else interval '1 day' end
         and not exists (select 1 from attempt_audio au where au.path = o.name)
      on conflict do nothing;
      get diagnostics n_orph = row_count;

      select coalesce(sum((o.metadata->>'size')::bigint), 0) into tot from storage.objects o
       where o.bucket_id = 'speaking-audio' and exists (select 1 from attempt_audio au where au.path = o.name);
      if tot > 900 * 1048576 then
        with s as (
          select o.name, a.created_at, sum((o.metadata->>'size')::bigint) over (order by o.created_at desc, o.name) as run
          from storage.objects o join attempt_audio au on au.path = o.name join attempts a on a.id = au.attempt_id
          where o.bucket_id = 'speaking-audio'),
        gone as (select name from s where run > 800 * 1048576 and created_at < now() - interval '7 days'),
        upd as (update attempts set data = data || jsonb_build_object('audio_purged', true)
                 where id in (select attempt_id from attempt_audio where path in (select name from gone)) returning 1)
        delete from attempt_audio where path in (select name from gone);
        get diagnostics n_big = row_count;
      end if;

      delete from audio_trash t
       where not exists (select 1 from storage.objects o where o.bucket_id = 'speaking-audio' and o.name = t.path);
      select count(*) into late from audio_trash where added < now() - interval '3 days';
      if late > 200 and rate_add('audio_gc_warn', 604800, 1) = 1 then
        perform tg_send('⚠️ CEFRprep: ' || late || ' ta eski ovozli yozuv xotiradan oʻchmayapti. Claude ga yozing.');
      end if;
      begin n_gc := audio_gc_run(); exception when others then n_gc := -1; end;     -- -1: pg_net cannot delete here
      return jsonb_build_object('old', n_old, 'orphans', n_orph, 'over_limit', n_big, 'deleting', n_gc);
    end $f$ $x$;

  -- upload ceiling: 60 files in one attempt, 1500 files or 400 MB an hour, 950 MB in all. A refused upload loses nothing: the page
  -- then sends the recording inside the attempt (app.js auUp / cloudSend, also in tabs opened long ago).
  execute $x$ create or replace function public.audio_up_ok(p_name text) returns boolean
    language sql stable security definer set search_path = public, extensions as $f$
    select count(*) filter (where o.name like replace(split_part(p_name, '/', 1), '_', '\_') || '/%') < 60
       and count(*) filter (where o.created_at > now() - interval '1 hour') < 1500
       and coalesce(sum((o.metadata->>'size')::bigint) filter (where o.created_at > now() - interval '1 hour'), 0) < 400 * 1048576
       and coalesce(sum((o.metadata->>'size')::bigint), 0) < 950 * 1048576
      from storage.objects o where o.bucket_id = 'speaking-audio' $f$ $x$;
  revoke all on function public.audio_gc_run(), public.audio_cleanup(int) from public, anon, authenticated;
  revoke all on function public.audio_trash_list(), public.audio_can_del(text), public.audio_up_ok(text) from public;
  grant execute on function public.audio_trash_list(), public.audio_can_del(text), public.audio_up_ok(text) to anon, authenticated;   -- the storage policies call the last two
  begin
    drop policy if exists "speaking audio upload" on storage.objects;
    create policy "speaking audio upload" on storage.objects for insert to anon, authenticated
      with check (bucket_id = 'speaking-audio'
        and name ~ '^[A-Za-z0-9_-]{1,80}/[0-9]{1,2}-[A-Za-z0-9]{16,40}\.(webm|ogg|mp4|mp3|wav|aac)$' and public.audio_up_ok(name));
  exception when others then raise notice 'upload policy not changed: %', sqlerrm;   -- the old policy stays, uploads work as before
  end;
end $do$;

-- ---------- 10. password reset, group codes ----------
create or replace function public.pw_reset_tg(p_nonce text, p_chat text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r pw_reset; s students;
begin
  select * into r from pw_reset where nonce = p_nonce and not used and created > now() - interval '15 minutes';
  if r.nonce is null then return jsonb_build_object('error', 'expired'); end if;
  select * into s from students where id = r.student_id;
  update pw_reset set chat = p_chat where nonce = r.nonce;
  if s.tg_chat is not null and s.tg_chat = p_chat then
    return jsonb_build_object('code', pw_new_code(r.nonce), 'name', s.name);
  end if;
  return jsonb_build_object('need', 'contact', 'name', 'CEFRprep');   -- whose account it is: only after the phone number matches (the old bot prints this word)
end $$;

create or replace function public.pw_reset_start(p_phone text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; ph text := pw_norm(p_phone); nn text; ip text := att_ip();
begin
  if ph !~ '^998[0-9]{9}$' then raise exception 'bad phone'; end if;
  select * into s from students where phone = ph;
  if s.id is null then raise exception 'no account'; end if;
  if ip is not null and rate_add('pwr:ip:' || md5(ip), 3600, 1) > 40 then raise exception 'too many resets'; end if;
  if (select count(*) from pw_reset where student_id = s.id and created > now() - interval '1 hour') >= 6 then
    raise exception 'too many resets';
  end if;
  delete from pw_reset where created < now() - interval '1 day';
  nn := encode(extensions.gen_random_bytes(12), 'hex');
  insert into pw_reset (nonce, student_id) values (nn, s.id);
  return jsonb_build_object('nonce', nn, 'bot', (select bot from app_fb where id = 1), 'tg', s.tg_chat is not null);
end $$;

-- wrong codes are counted in sequences (like the admin lock-out): a refused call is rolled back, a sequence is not
do $$ begin
  for i in 0..63 loop execute format('create sequence if not exists public.code_fail_%s', lpad(i::text, 2, '0')); execute format('revoke all on sequence public.code_fail_%s from public, anon, authenticated', lpad(i::text, 2, '0')); end loop;
end $$;
create or replace function public.code_seq(p_k text) returns text language sql immutable set search_path = public as $$
  select 'code_fail_' || lpad((((hashtext(coalesce(p_k, '')) % 64) + 64) % 64)::text, 2, '0');
$$;
create or replace function public.code_norm(p text) returns text language sql immutable set search_path = public as $$
  select upper(regexp_replace(coalesce(p, ''), '[^[:alnum:]]', '', 'g'));
$$;

create or replace function public.hw_join(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g hw_groups; q text;
begin
  s := st_check(p_sid, p_pin);
  q := code_seq('hw:' || s.id::text);
  if adm_ctr(q, 20, false) then raise exception 'too many'; end if;              -- 20 wrong codes in 15 minutes
  select * into g from hw_groups where active and (upper(code) = upper(trim(p_code)) or length(code_norm(p_code)) >= 3 and code_norm(code) = code_norm(p_code))
    order by (upper(code) = upper(trim(p_code))) desc limit 1;
  if g.id is null then perform adm_ctr(q, 20, true); raise exception 'wrong code'; end if;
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

-- fix_1214b version; new: limit on wrong codes, code without dashes / spaces, at most 60 new accounts an hour with one code
create or replace function public.student_join3(p_code text, p_name text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare gr groups; s students; g jsonb; w text; q text := code_seq('gr:' || att_ip());
  nm text := nm_clean(p_name); k text := lower(nm_clean(p_name));
begin
  select * into gr from groups where code = upper(trim(coalesce(p_code, ''))) or length(code_norm(p_code)) >= 3 and code_norm(code) = code_norm(p_code)
    order by (code = upper(trim(coalesce(p_code, '')))) desc limit 1;
  if gr.id is null then
    if att_ip() is not null and adm_ctr(q, 40, false) then raise exception 'busy'; end if;   -- 40 wrong codes in 15 minutes; never checked for an existing member: the counters are shared
    if att_ip() is not null then perform adm_ctr(q, 40, true); end if;
    raise exception 'wrong group code';
  end if;
  select * into s from students where group_id = gr.id and name_key = k;
  if s.id is null then
    if att_ip() is not null and adm_ctr(q, 40, false) then raise exception 'busy'; end if;
    if length(nm) < 5 or length(nm) > 80 or nm !~ '\S+ \S+' then raise exception 'bad name'; end if;
    w := pw_weak(p_pw, null); if w is not null then raise exception '%', w; end if;
    if rate_add('join:' || gr.id::text, 3600, 1) > 60 then raise exception 'busy'; end if;
    insert into students (group_id, name, name_key, pin_hash, pw_set)
    values (gr.id, nm, k, extensions.crypt(p_pw, extensions.gen_salt('bf')), true) returning * into s;
    return st_out(s, true);
  end if;
  if s.pin_hash is null then
    if not st_may_claim(s) then raise exception 'use telegram'; end if;
    w := pw_weak(p_pw, s.phone); if w is not null then raise exception '%', w; end if;
    update students set pin_hash = extensions.crypt(p_pw, extensions.gen_salt('bf')), pw_set = true, pin_fails = 0, pin_lock = null,
           pin_reset_at = null
    where id = s.id returning * into s;
    return st_out(s, false);
  end if;
  g := pin_gate(s, p_pw);
  if g is not null then return g; end if;
  return st_out(s, false);
end $$;

-- ---------- 11. certificates, streak ----------
-- the score and the level come from the saved result, never from the page (p_score and p_lvl are not used any more)
create or replace function public.cert_issue(p_sid uuid, p_pin text, p_skill text, p_test text, p_c int, p_tot int, p_score int, p_lvl text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; k text; r certs; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int; sc int; lv text; t int; ok boolean := false;
begin
  s := st_check(p_sid, p_pin);
  if p_skill not in ('reading', 'listening', 'writing', 'speaking') then raise exception 'bad skill'; end if;
  t := case when p_test ~ '^[0-9]{1,4}$' then p_test::int end;
  if p_skill = 'reading' then
    ok := exists (select 1 from reading_attempts where student_id = s.id and test_no = t and mode = 'mock' and correct = p_c and total = p_tot);
  elsif p_skill = 'listening' then
    ok := exists (select 1 from listening_attempts where student_id = s.id and test_no = t and mode = 'mock' and correct = p_c and total = p_tot);
  elsif p_skill = 'writing' then
    select w.score into sc from writing_attempts w where w.student_id = s.id and w.test_no = t and w.mode = 'mock' and w.score between 0 and 75 order by w.created_at desc limit 1;
    ok := sc is not null; p_c := null; p_tot := null;
  end if;
  if not ok then raise exception 'Bu natija hali akkauntingizga saqlanmagan. Internetni tekshirib, bir daqiqadan keyin qayta urinib koʻring.'; end if;
  if sc is null then sc := kpi_rl75(p_c, 35); end if;                             -- the same curve as the result page (brand/prep.js rl75)
  lv := case when sc >= 65 then 'C1' when sc >= 51 then 'B2' when sc >= 38 then 'B1' else 'below B1' end;
  select * into r from certs where student_id = s.id and skill = p_skill and coalesce(test, '') = coalesce(p_test, '')
     and score = sc and created_at > now() - interval '1 day';
  if r.code is not null then return to_jsonb(r) - 'student_id'; end if;
  if (select count(*) from certs where student_id = s.id and created_at > now() - interval '1 day') >= 20 then raise exception 'limit'; end if;
  loop
    k := 'CP-';
    for i in 1..8 loop k := k || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from certs where code = k);
  end loop;
  insert into certs (code, student_id, name, skill, test, c, tot, score, lvl)
  values (k, s.id, s.name, p_skill, left(p_test, 20), p_c, p_tot, sc, lv) returning * into r;
  return to_jsonb(r) - 'student_id';
end $$;

-- grow_features version; new: the weekly number of freezes holds for ANY 7 days in a row, not only for the last ones
create or replace function public.st_day(p_sid uuid, p_pin text, p_frz date[], p_today boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d date; mx int; d0 date; most int;
begin
  s := st_check(p_sid, p_pin);
  mx := st_frz_max(s);
  if coalesce(array_length(p_frz, 1), 0) > 0 then perform pg_advisory_xact_lock(hashtext('frz:' || s.id::text)); end if;
  foreach d in array coalesce(p_frz, '{}'::date[]) loop
    if d < tz_date() and d >= tz_date() - 14 then
      -- the fullest 7-day window that would contain this day
      select max((select count(*) from streak_freeze f where f.student_id = s.id and f.day between w and w + 6)) into most
        from (select d - g as w from generate_series(0, 6) g) z;
      if most < mx and not exists (select 1 from activity a where a.student_id = s.id
            and (a.created_at at time zone 'Asia/Tashkent')::date = d) then
        insert into streak_freeze (student_id, day) values (s.id, d) on conflict do nothing;
      end if;
    end if;
  end loop;
  if p_today and not exists (select 1 from activity where student_id = s.id and created_at >= tz_today()) then
    insert into activity (student_id, kind, ref, points) values (s.id, 'day', tz_date()::text, 0);
  end if;
  return jsonb_build_object('streak', st_streak(s.id), 'max', mx,
    'used', (select count(*) from streak_freeze where student_id = s.id and day > tz_date() - 7),
    'frz', (select coalesce(jsonb_agg(day order by day), '[]'::jsonb) from streak_freeze where student_id = s.id and day > tz_date() - 60));
end $$;

-- ---------- 12. messages of the student bot ----------
alter table public.tchecks add column if not exists told_at timestamptz;

-- the teacher's answer to a Max student's text: the bot takes the job once
create or replace function public.tcheck_job(p_key text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare j jsonb;
begin
  perform grow_key_ok(p_key);
  with u as (update tchecks c set told_at = now() from students s
              where c.id = p_id and s.id = c.student_id and c.done_at is not null and c.told_at is null and c.seen_at is null
                and nullif(s.tg_chat, '') is not null returning s.tg_chat, c.attempt_id, c.fb)
  select jsonb_build_object('chat', u.tg_chat, 't', w.test_no, 'k', w.task, 's', u.fb -> 'score') into j
    from u join writing_attempts w on w.id = u.attempt_id;
  return j;
end $$;
create or replace function public.tcheck_undo(p_key text, p_id bigint) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin perform grow_key_ok(p_key); update tchecks set told_at = null where id = p_id; end $$;

create or replace function public.a_tcheck_save(pw text, p_id bigint, p_fb jsonb) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare v jsonb; sc int; d timestamptz;
begin
  perform admin_only(pw);
  sc := case when p_fb ->> 'score' ~ '^[0-9]{1,2}$' then (p_fb ->> 'score')::int end;
  if sc > 75 then raise exception 'bad input'; end if;
  v := jsonb_build_object('good', left(btrim(coalesce(p_fb ->> 'good', '')), 4000), 'fix', left(btrim(coalesce(p_fb ->> 'fix', '')), 6000),
                          'next', left(btrim(coalesce(p_fb ->> 'next', '')), 4000), 'score', sc);
  if length(v ->> 'good') + length(v ->> 'fix') + length(v ->> 'next') < 10 then raise exception 'bad input'; end if;
  update tchecks set fb = v, done_at = now(), seen_at = null where id = p_id returning done_at into d;
  if d is null then raise exception 'not found'; end if;
  begin                                                       -- a bot that does not know {tcheck} yet just ignores it
    perform net.http_post(url := (select fn_url from app_fb where id = 1),
      body := jsonb_build_object('tcheck', p_id, 'key', (select key from app_grow where id = 1)),
      headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  exception when others then null; end;
  return d;
end $$;

-- a message Telegram refused: the student's slot of this half-day is free again (same rule as nudge_claim)
create or replace function public.nudge_undo(p_items jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare d date := (now() at time zone 'Asia/Tashkent')::date; m int; n int := 0; r record;
  sl text := case when extract(hour from now() at time zone 'Asia/Tashkent') < 15 then 'm' else 'e' end;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  if jsonb_array_length(p_items) > 5000 then raise exception 'too many items'; end if;
  for r in select value it from jsonb_array_elements(p_items) loop
    delete from bot_slot b where b.student_id in (select nudge_ids(r.it)) and b.day = d and b.slot = sl and b.kind = left(coalesce(r.it ->> 'kind', ''), 20);
    get diagnostics m = row_count; n := n + m;
    if r.it ->> 'kind' = 'first_test' and m > 0 then update students set nudge1 = null where id in (select nudge_ids(r.it)); end if;
  end loop;
  return n;
end $$;
create or replace function public.tg_mark_bad(p_chat text) returns void
language sql security definer set search_path = public, extensions as $$
  update students set tg_bad = now() where tg_chat = p_chat and coalesce(p_chat, '') <> '';
$$;
-- a chat that blocked the bot is left alone for 7 days (as in rem2_cands)
create or replace function public.nudge_cands() returns setof public.students
language sql stable security definer set search_path = public, extensions as $$
  select s.* from students s
   where s.nudge1 is null and s.created_at between now() - interval '6 hours' and now() - interval '55 minutes'
     and coalesce(s.remind, true)
     and (s.tg_chat is not null and (s.tg_bad is null or s.tg_bad < now() - interval '7 days') or exists (select 1 from push_subs p where p.student_id = s.id))
     and not st_tried(s.id)
$$;
create or replace function public.grow_bcast_get(p_key text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform grow_key_ok(p_key);
  return jsonb_build_object('text', (select text from grow_bcast where id = p_id and sent is null),
    'site', (select site_url from app_fb where id = 1),
    'chats', (select coalesce(jsonb_agg(tg_chat), '[]'::jsonb) from students where tg_chat is not null and remind and (tg_bad is null or tg_bad < now() - interval '7 days')));
end $$;
-- the first-test reminder: 08:00-21:59 (it could go out until 22:59)
create or replace function public.nudge_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if extract(hour from now() at time zone 'Asia/Tashkent') not between 8 and 21 then return; end if;
  if not exists (select 1 from nudge_cands()) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('nudge', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
revoke all on function public.tcheck_job(text, bigint), public.tcheck_undo(text, bigint), public.nudge_undo(jsonb), public.tg_mark_bad(text) from public, anon, authenticated;
grant execute on function public.tcheck_job(text, bigint), public.tcheck_undo(text, bigint), public.nudge_undo(jsonb), public.tg_mark_bad(text) to service_role;

-- ---------- 13. what the run list was missing ----------
-- exam days of the Pre-Intermediate course (hw_exam_days.sql); an edited row is not touched
insert into public.hw_syllabus (level, n, d) values
  ('Pre-Intermediate', 100, '{"exam": "mid", "after": 14, "u": "Exam", "t": "Mid-course exam (Units 1-6)"}'::jsonb),
  ('Pre-Intermediate', 101, '{"exam": "end", "after": 31, "u": "Exam", "t": "End-course exam (Units 1-12)"}'::jsonb)
on conflict (level, n) do nothing;

-- workbook keys (hw_ex.sql without its secret): hw_ex_master() with the master key stays only in the live database
create or replace function public.hw_ex_keys(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return coalesce((select jsonb_object_agg(p, encode(hmac(convert_to('p' || lpad(p::text, 3, '0'), 'UTF8'), decode(hw_ex_master(), 'base64'), 'sha256'), 'base64'))
                     from unnest(hw_pages(s.id)) p), '{}'::jsonb);
end $$;
create or replace function public.t_hw_ex_key(pw text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return hw_ex_master();
end $$;
revoke all on function public.hw_ex_keys(uuid, text), public.t_hw_ex_key(text) from public;
grant execute on function public.hw_ex_keys(uuid, text), public.t_hw_ex_key(text) to anon, authenticated;

-- a fresh database got "15 days for 20 000" from new_features.sql; the plan is 10 days (nothing happens when a 10-day plan exists)
update public.app_pay a set plans = (select jsonb_agg(case when plan_days(e) = 15 and (e ->> 'price')::int = 20000 then e || '{"d": 10}'::jsonb else e end order by i)
                                       from jsonb_array_elements(a.plans) with ordinality x(e, i))
 where a.id = 1 and jsonb_typeof(a.plans) = 'array'
   and exists (select 1 from jsonb_array_elements(a.plans) e where plan_days(e) = 15 and (e ->> 'price')::int = 20000)
   and not exists (select 1 from jsonb_array_elements(a.plans) e where plan_days(e) = 10);

-- ---------- 14. small ones ----------
-- removed features (parent report, tutor): no page and no bot calls these any more
do $$ declare f text; begin
  foreach f in array array['public.parent_link(uuid, text, boolean)', 'public.parent_report(text)', 'public.tutor_left(uuid, text)'] loop
    if to_regprocedure(f) is not null then execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end if;
  end loop;
end $$;

-- the page sends the time of every key it has ({"srs": 1760000000000, ...}) and gets only the newer ones
create or replace function public.st_state_get(p_sid uuid, p_pin text, p_have jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return coalesce((select jsonb_object_agg(k, jsonb_build_object('v', v, 't', (extract(epoch from t) * 1000)::bigint))
                   from student_state where student_id = s.id and (extract(epoch from t) * 1000)::bigint > coalesce(jnum(p_have -> k), 0)), '{}'::jsonb);
end $$;
revoke all on function public.st_state_get(uuid, text, jsonb) from public;
grant execute on function public.st_state_get(uuid, text, jsonb) to anon, authenticated;

create or replace function public.err_report(p_dev text, p_view text, p_msg text, p_src text, p_ua text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_msg is null or length(p_msg) < 2 then return; end if;
  if att_ip() is not null and rate_add('er:ip:' || md5(att_ip()), 3600, 1) > 60 then return; end if;     -- one address cannot fill the list
  if (select count(*) from err_log where dev = p_dev and at > now() - interval '1 day') >= 20 then return; end if;
  if (select count(*) from err_log where at > now() - interval '1 hour') >= 500 then return; end if;
  insert into err_log (dev, view, msg, src, ua) values (left(p_dev, 40), left(p_view, 30), left(p_msg, 300), left(p_src, 200), left(p_ua, 200));
  if random() < 0.02 then delete from err_log where at < now() - interval '30 days'; end if;
end $$;

-- the group list of the old leaders page: website accounts are all in one group, so only its best 50 and the student
create or replace function public.group_board(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return jsonb_build_object('group', (select name from groups where id = s.group_id), 'list',
    coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'points', x.points, 'me', x.me) order by x.points desc) from (
      select split_part(st.name, ' ', 1) || coalesce(' ' || nullif(left(split_part(st.name, ' ', 2), 1), '') || '.', '') as name,
             coalesce(p.points, 0)::int as points, st.id = s.id as me, row_number() over (order by coalesce(p.points, 0) desc, st.id) rn
      from students st left join (select student_id, sum(points) points from activity where created_at >= week_start() group by 1) p on p.student_id = st.id
      where st.group_id = s.group_id) x where x.rn <= 50 or x.me), '[]'::jsonb));
end $$;

revoke all on function public.jnum(jsonb), public.jtxt(jsonb, int), public.attempt_clean(text, jsonb), public.att_secs(), public.db_mb(), public.visits_fold(int),
  public.code_seq(text), public.code_norm(text), public.cp_cleanup(), public.hub_json(public.students), public.pay_img_cap(), public.pay_apply(bigint, boolean),
  public.writing_save(uuid, int, text, text, jsonb, jsonb, int, int), public.fb_job(text, text), public.hw_due(text), public.pw_reset_tg(text, text),
  public.nudge_cands(), public.nudge_fire(), public.grow_bcast_get(text, bigint) from public, anon, authenticated;
grant execute on function public.writing_save(uuid, int, text, text, jsonb, jsonb, int, int), public.fb_job(text, text), public.hw_due(text), public.pw_reset_tg(text, text),
  public.grow_bcast_get(text, bigint) to service_role;

select 'ok: exam_fix_1224' as result;
