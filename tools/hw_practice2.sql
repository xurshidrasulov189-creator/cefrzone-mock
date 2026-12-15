-- CEFRprep Uyga vazifa (2026-12-15, part 2): Practice groups with their own new materials.
-- A Practice lesson has d.px = bundle id (hw/px/<id>.enc, AES key in hw_px_keys), d.lp / d.rp = Listening / Reading parts,
-- d.wt = Writing task, d.sp, d.art, d.vocab (70 words from the Reading), d.gr. No workbook.
-- Order: Listening -> Reading -> Writing -> Speaking -> Article -> Vocabulary -> Grammar.
-- Listening / Reading / Writing are handed in as photos or files (private bucket hw-files, uploaded through group-bot).
-- Run in the CEFRprep Supabase project (SQL Editor) after hw_practice.sql. Safe to run again.
create or replace function public.hw_tasks(d jsonb) returns text[]
language sql immutable as $$
  select case when d ? 'px' then array_remove(array[
    case when jsonb_array_length(coalesce(d -> 'lp', '[]')) > 0 then 'ls' end,
    case when jsonb_array_length(coalesce(d -> 'rp', '[]')) > 0 then 'rd' end,
    case when coalesce(d ->> 'wt', '') <> '' then 'sc' end,
    case when coalesce(d -> 'sp' ->> 'topic', '') <> '' then 'sp' end,
    case when coalesce(d ->> 'art', '') <> '' then 'art' end,
    case when jsonb_array_length(coalesce(d -> 'vocab', '[]')) > 0 then 'vocab' end,
    case when coalesce(d ->> 'gr', '') <> '' then 'gr' end], null)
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
