-- CEFRprep scores_1224 (2026-12-24): scores and rankings that cannot be made up on the phone. Part of tools/pending_all.sql, after exam_fix_1224.sql
-- (it re-creates reading_save, listening_save, duel_done, hw_task, student_log and week_board). Safe to run any number of times. Log-in / PIN functions are not touched.
--
-- Until now the page sent "I have 35 of 35" and the server believed it. Now the server has its own list of the right answers (test_answers) and counts
-- the score from the answers the student gave: Reading, Listening, duels and the Reading / Listening homework.
-- The answers themselves are NOT in this file and not in the repo: tools/answer_keys.mjs writes them into the owner's secret file.
-- While the table is empty everything works as before.
-- Known limits: the page itself holds the answers of an open test, so a skilled person can still read them there; and a student sees the right answers after finishing a test, so the same test can be repeated with them (points: once a day per test, 100 a day).

do $$ begin
  if to_regprocedure('public.attempt_clean(text, jsonb)') is null then
    raise exception 'Avval pending_all.sql ni toʻliq ishga tushiring (exam_fix_1224 topilmadi)'; end if;
end $$;

-- ---------- 1. the right answers ----------
create table if not exists public.test_answers (
  kind text not null check (kind in ('r', 'l')),
  test_no int not null,
  ver text not null,                             -- an older version stays: a page opened before a test was changed is still marked right
  parts text not null,                           -- how many questions each part has: '6,8,6,9,6'
  a text not null,                               -- accepted answers of questions 1-35, normalised: 'robot|machine;camera;...'
  at timestamptz not null default now(),
  primary key (kind, test_no, ver)
);
alter table public.test_answers enable row level security;       -- no policies: only the functions below
revoke all on table public.test_answers from public, anon, authenticated;

-- the same rules as rdNorm (reading.js) and lsNorm (listening.js)
create or replace function public.ans_norm(p_kind text, p text) returns text
language sql immutable set search_path = public as $$
  select btrim(regexp_replace(replace(case when p_kind = 'r' then regexp_replace(lower(p), '[‘’''`".,;:!?()]', '', 'g')
    else regexp_replace(regexp_replace(translate(lower(p), '‘’`', ''''''''), '^(a|an|the) ', ''), '[".,;:!?()£$]', '', 'g') end, '-', ' '), '\s+', ' ', 'g'))
$$;

-- {right answers, questions} of a mock (p_part null) or one part; null = the test is not in test_answers
create or replace function public.test_grade(p_kind text, p_test int, p_part int, p_answers jsonb) returns int[]
language plpgsql stable security definer set search_path = public as $$
declare v record; n int[]; ks text[]; f int; t int; c int; best int[]; x text; o jsonb := case when jsonb_typeof(p_answers) = 'object' then p_answers else '{}'::jsonb end;
begin
  for v in select parts, a from test_answers where kind = p_kind and test_no = p_test loop
    n := string_to_array(v.parts, ',')::int[]; ks := string_to_array(v.a, ';');
    if p_part is null then f := 1; t := cardinality(ks);
    elsif p_part between 1 and cardinality(n) then
      f := 1 + coalesce((select sum(z) from unnest(n[1:p_part - 1]) z), 0); t := f + n[p_part] - 1;
    else continue; end if;
    c := 0;
    for q in f .. t loop
      x := ans_norm(p_kind, left(o ->> q::text, 200));
      if x <> '' and x = any (string_to_array(ks[q], '|')) then c := c + 1; end if;
    end loop;
    if best is null or c > best[1] then best := array[c, t - f + 1]; end if;
  end loop;
  return best;
end $$;

-- ---------- 2. Reading and Listening results ----------
create or replace function public.reading_save(p_sid uuid, p_pin text, p_test int, p_mode text, p_part int, p_correct int, p_total int, p_secs int, p_answers jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare s students; pts int; today int; g int[]; v_ref text;
begin
  s := st_check(p_sid, p_pin);
  if p_test is null or p_test < 1 or p_test > 200 or p_mode is null or p_mode not in ('mock', 'part') or p_total is null or p_total < 1 or p_total > 35
     or p_correct is null or p_correct < 0 or p_correct > p_total or length(coalesce(p_answers::text, '')) > 20000 then raise exception 'bad input'; end if;
  if p_mode = 'part' and (p_part is null or p_part < 1 or p_part > 5) then raise exception 'bad input'; end if;
  perform pg_advisory_xact_lock(hashtext('pts' || s.id));   -- many calls at once cannot pass the limits below
  if exists (select 1 from reading_attempts where student_id = s.id and created_at > now() - interval '5 seconds') then return 0; end if;
  g := test_grade('r', p_test, case when p_mode = 'part' then p_part end, p_answers);
  if g is not null then
    if g[1] <> p_correct or g[2] <> p_total then
      -- a changed test whose new answers are not in the database yet, or a made-up score: the admin sees it in the error list
      perform err_report('sid:' || left(s.id::text, 8), 'reading', 'ball farqi: test ' || p_test || ' ' || p_mode || coalesce(' ' || p_part, '') || ', telefon ' || p_correct || '/' || p_total || ', server ' || g[1] || '/' || g[2], 'scores', null);
    end if;
    p_correct := g[1]; p_total := g[2];
  elsif exists (select 1 from test_answers where kind = 'r') then raise exception 'bad input';   -- there is no such test
  end if;
  insert into reading_attempts (student_id, test_no, mode, part, correct, total, secs, answers)
  values (s.id, p_test, p_mode, case when p_mode = 'part' then p_part end, p_correct, p_total, p_secs, coalesce(p_answers, '{}'::jsonb));
  -- leaderboard points: one per correct answer, the same test/part counts once a day, at most 100 a day from Reading
  v_ref := p_test || ':' || p_mode || ':' || case when p_mode = 'part' then p_part else 0 end;
  pts := p_correct;
  if exists (select 1 from activity where student_id = s.id and kind = 'reading' and ref = v_ref and created_at > now() - interval '1 day') then pts := 0; end if;
  select coalesce(sum(points), 0) into today from activity where student_id = s.id and kind = 'reading' and created_at > now() - interval '1 day';
  pts := greatest(0, least(pts, 100 - today));
  insert into activity (student_id, kind, ref, points) values (s.id, 'reading', v_ref, pts);
  return pts;
end $$;

create or replace function public.listening_save(p_sid uuid, p_pin text, p_test int, p_mode text, p_part int, p_correct int, p_total int, p_secs int, p_answers jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare s students; pts int; today int; g int[]; v_ref text;
begin
  s := st_check(p_sid, p_pin);
  if p_test is null or p_test < 1 or p_test > 200 or p_mode is null or p_mode not in ('mock', 'part') or p_total is null or p_total < 1 or p_total > 35
     or p_correct is null or p_correct < 0 or p_correct > p_total or length(coalesce(p_answers::text, '')) > 20000 then raise exception 'bad input'; end if;
  if p_mode = 'part' and (p_part is null or p_part < 1 or p_part > 6) then raise exception 'bad input'; end if;
  perform pg_advisory_xact_lock(hashtext('pts' || s.id));   -- many calls at once cannot pass the limits below
  if exists (select 1 from listening_attempts where student_id = s.id and created_at > now() - interval '5 seconds') then return 0; end if;
  g := test_grade('l', p_test, case when p_mode = 'part' then p_part end, p_answers);
  if g is not null then
    if g[1] <> p_correct or g[2] <> p_total then
      -- a changed test whose new answers are not in the database yet, or a made-up score: the admin sees it in the error list
      perform err_report('sid:' || left(s.id::text, 8), 'listening', 'ball farqi: test ' || p_test || ' ' || p_mode || coalesce(' ' || p_part, '') || ', telefon ' || p_correct || '/' || p_total || ', server ' || g[1] || '/' || g[2], 'scores', null);
    end if;
    p_correct := g[1]; p_total := g[2];
  elsif exists (select 1 from test_answers where kind = 'l') then raise exception 'bad input';   -- there is no such test
  end if;
  insert into listening_attempts (student_id, test_no, mode, part, correct, total, secs, answers)
  values (s.id, p_test, p_mode, case when p_mode = 'part' then p_part end, p_correct, p_total, p_secs, coalesce(p_answers, '{}'::jsonb));
  -- leaderboard points: one per correct answer, the same test/part counts once a day, at most 100 a day from Listening
  v_ref := p_test || ':' || p_mode || ':' || case when p_mode = 'part' then p_part else 0 end;
  pts := p_correct;
  if exists (select 1 from activity where student_id = s.id and kind = 'listening' and ref = v_ref and created_at > now() - interval '1 day') then pts := 0; end if;
  select coalesce(sum(points), 0) into today from activity where student_id = s.id and kind = 'listening' and created_at > now() - interval '1 day';
  pts := greatest(0, least(pts, 100 - today));
  insert into activity (student_id, kind, ref, points) values (s.id, 'listening', v_ref, pts);
  return pts;
end $$;

-- ---------- 3. duels ----------
-- new: p_answers. The result is counted by the server; without the answers (a page opened before the update) the saved Reading / Listening
-- result of this duel is used. Until 2027-01-08 a number alone is still accepted from such old pages, after that it is not.
drop function if exists public.duel_done(uuid, text, text, int, int);
create or replace function public.duel_done(p_sid uuid, p_pin text, p_code text, p_c int, p_n int, p_answers jsonb default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels; g int[]; has boolean;
begin
  d := duel_get(p_sid, p_pin, p_code);
  if d.start_at is null or now() < d.start_at then raise exception 'not started'; end if;
  if p_n is null or p_c is null or p_n < 1 or p_n > 20 or p_c < 0 or p_c > p_n or octet_length(p_answers::text) > 20000 then raise exception 'bad input'; end if;
  has := exists (select 1 from test_answers where kind = d.kind and test_no = d.test_no);
  if has then
    if jsonb_typeof(p_answers) = 'object' then g := test_grade(d.kind, d.test_no, d.part, p_answers);
    elsif d.kind = 'r' then select array[correct, total] into g from reading_attempts where student_id = p_sid and test_no = d.test_no and mode = 'part' and part = d.part and created_at >= d.start_at order by created_at limit 1;
    else select array[correct, total] into g from listening_attempts where student_id = p_sid and test_no = d.test_no and mode = 'part' and part = d.part and created_at >= d.start_at order by created_at limit 1; end if;
    if g is not null then p_c := g[1]; p_n := g[2];
    elsif now() >= '2027-01-08' then raise exception 'bad input'; end if;
  end if;
  if now() <= d.start_at + make_interval(secs => d.lim + 60) and d.left_by is null then
    if d.a = p_sid then update duels set a_c = p_c, a_n = p_n, a_at = now(), a_prog = p_n where code = d.code and a_at is null returning * into d;
    else update duels set b_c = p_c, b_n = p_n, b_at = now(), b_prog = p_n where code = d.code and b_at is null returning * into d; end if;
  end if;
  select * into d from duels where code = upper(p_code);
  return duel_view(d, p_sid);
end $$;

-- ---------- 4. homework: a Reading / Listening part ----------
-- {s, n} counted by the server from p_d.a (the student's answers); an old page sends no answers: then the saved result of that part counts
create or replace function public.hw_graded(p_sid uuid, p_kind text, p_task jsonb, p_d jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t int; p int; g int[];
begin
  t := case when p_task ->> 't' ~ '^\d{1,3}$' then (p_task ->> 't')::int end; p := case when p_task ->> 'p' ~ '^\d$' then (p_task ->> 'p')::int end;
  if t is null or p is null or not exists (select 1 from test_answers where kind = p_kind and test_no = t) then return p_d; end if;
  if jsonb_typeof(p_d -> 'a') = 'object' then g := test_grade(p_kind, t, p, p_d -> 'a');
  elsif p_kind = 'r' then select array[correct, total] into g from reading_attempts where student_id = p_sid and test_no = t and mode = 'part' and part = p order by correct desc limit 1;
  else select array[correct, total] into g from listening_attempts where student_id = p_sid and test_no = t and mode = 'part' and part = p order by correct desc limit 1; end if;
  -- a page opened before this update sends no answers, and its saved attempt may not have arrived yet: its number is taken until 2027-01-08
  if g is null or (jsonb_typeof(p_d -> 'a') is distinct from 'object' and g[1] < 0.6 * g[2] and now() < '2027-01-08') then
    if now() >= '2027-01-08' then raise exception 'not passed'; end if;
    return p_d;
  end if;
  return jsonb_build_object('s', g[1], 'n', g[2]);
end $$;

-- exam_fix_1224 version + hw_graded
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
  -- Reading / Listening part: the server counts the right answers itself (scores_1224)
  if p_task in ('rd', 'ls') then p_d := hw_graded(s.id, case p_task when 'rd' then 'r' else 'l' end, d -> p_task, p_d); end if;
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

-- ---------- 5. points of the other exercises ----------
-- The server cannot check these (cards, quizzes, articles, grammar, Speaking practice), so: only the kinds the site really has, each with its own highest
-- number of points, and at most 150 a day together (it was 300, and any kind with 30 points). Reading, Listening and Writing points are written only
-- by the server's own functions and are not part of the 150.
create or replace function public.student_log(p_sid uuid, p_pin text, p_kind text, p_ref text, p_points int) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare s students; pts int; mx int; today int; i int;
begin
  s := st_check(p_sid, p_pin);
  mx := case p_kind when 'mock' then 30 when 'article' then 20 when 'grammar' then 20 when 'topic' then 10 when 'hwitem' then 10 when 'quiz' then 10
    when 'mbook' then 10 when 'dictation' then 10 when 'shadow' then 5 when 'cards' then 3 when 'srs' then 3 when 'mfix' then 2 end;
  if mx is null or length(coalesce(p_ref, '')) not between 1 and 120 then raise exception 'bad input'; end if;
  pts := greatest(0, least(coalesce(p_points, 0), mx));
  perform pg_advisory_xact_lock(hashtext('pts' || s.id));   -- many calls at once cannot pass the daily cap
  -- the same task counts once per 10 minutes; homework items and a Speaking mock count once
  if exists (select 1 from activity where student_id = s.id and kind = p_kind and ref is not distinct from p_ref
             and (p_kind in ('hwitem', 'mock') or created_at > now() - interval '10 minutes')) then return 0; end if;
  -- a Speaking mock must have arrived on the server, a homework item must exist in the student's group
  if p_kind = 'mock' and not exists (select 1 from attempts where id = p_ref and coalesce(data ->> 'sid', s.id::text) = s.id::text) then return 0; end if;
  if p_kind = 'hwitem' then
    if p_ref !~ '^[0-9a-f-]{36}:\d{1,3}$' then raise exception 'bad input'; end if;
    i := split_part(p_ref, ':', 2)::int;
    if not exists (select 1 from homework h where h.id::text = split_part(p_ref, ':', 1) and h.group_id = s.group_id and i < jsonb_array_length(h.items)) then return 0; end if;
  end if;
  select coalesce(sum(points), 0) into today from activity where student_id = s.id and created_at > now() - interval '1 day' and kind not in ('reading', 'listening', 'writing', 'carry');
  pts := greatest(0, least(pts, 150 - today));
  insert into activity (student_id, kind, ref, points) values (s.id, p_kind, p_ref, pts);
  return pts;
end $$;

-- ---------- 6. ranking of the weekly mock ----------
-- weekly_mock version; new (Islamov 2026-12-24): the FIRST full mock of the week counts, not the best one, because the answers are open after it
create or replace function public.week_board(p_kind text, p_sid uuid default null, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t int; ws timestamptz := week_start(); me uuid; R jsonb;
begin
  if p_kind not in ('r', 'l') then raise exception 'bad input'; end if;
  t := (week_mock()->>p_kind)::int;
  if t is null then return jsonb_build_object('test', null, 'count', 0, 'first', true, 'top', '[]'::jsonb); end if;
  if p_sid is not null then begin me := (st_check(p_sid, p_pin)).id; exception when others then me := null; end; end if;
  with att as (
    select id, created_at, student_id, correct, total, secs from reading_attempts where p_kind = 'r' and test_no = t and mode = 'mock' and created_at >= ws
    union all
    select id, created_at, student_id, correct, total, secs from listening_attempts where p_kind = 'l' and test_no = t and mode = 'mock' and created_at >= ws
  ), best as (
    select distinct on (student_id) student_id, correct as c, total as n, case when secs >= 300 then secs end as secs from att order by student_id, created_at, id
  ), rk as (
    select b.*, s.name, row_number() over (order by b.c desc, b.secs nulls last) as rk from best b join students s on s.id = b.student_id
  )
  select jsonb_build_object('test', t, 'first', true, 'count', (select count(*) from rk),  -- first: the page then says that the first attempt counts
    'top', coalesce((select jsonb_agg(jsonb_build_object('rk', rk, 'c', c, 'n', n, 'me', student_id = me,
        'name', split_part(name, ' ', 1) || coalesce(' ' || nullif(left(split_part(name, ' ', 2), 1), '') || '.', '')) order by rk)
      from rk where rk <= 20), '[]'::jsonb),
    'me', (select jsonb_build_object('rk', rk, 'c', c, 'n', n) from rk where student_id = me)) into R;
  return R;
end $$;

revoke all on function public.ans_norm(text, text), public.test_grade(text, int, int, jsonb), public.hw_graded(uuid, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.reading_save(uuid, text, int, text, int, int, int, int, jsonb), public.listening_save(uuid, text, int, text, int, int, int, int, jsonb),
  public.duel_done(uuid, text, text, int, int, jsonb), public.hw_task(uuid, text, bigint, text, jsonb), public.student_log(uuid, text, text, text, int), public.week_board(text, uuid, text) from public;
grant execute on function public.reading_save(uuid, text, int, text, int, int, int, int, jsonb), public.listening_save(uuid, text, int, text, int, int, int, int, jsonb),
  public.duel_done(uuid, text, text, int, int, jsonb), public.hw_task(uuid, text, bigint, text, jsonb), public.student_log(uuid, text, text, text, int), public.week_board(text, uuid, text) to anon, authenticated;

select 'ok: scores_1224' as result;
