-- CEFRprep 2026-12-13: weekly free mock + weekly mock ranking + public trust numbers.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Needs: reading_setup.sql, listening_setup.sql, groups_setup.sql (week_start), writing_setup.sql.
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

-- Which Reading / Listening test is free for everyone this week (Monday 00:00 Tashkent → next Monday).
-- Rotates through the Premium tests only; Listening is offset so the two are different topics.
create or replace function public.week_mock() returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare w int; f int; nr int; nl int;
begin
  w := floor(extract(epoch from week_start()) / 604800)::int;
  f := coalesce((select free_tests from app_pay where id = 1), 3);
  nr := coalesce((select max(test_no) from reading_keys), 0);
  nl := coalesce((select max(test_no) from listening_keys), 0);
  return jsonb_build_object(
    'w', w,
    'r', case when nr > f then f + 1 + mod(w, nr - f) end,
    'l', case when nl > f then f + 1 + mod(w + 11, nl - f) end,
    'ends', week_start() + interval '7 days');
end $$;

-- Keys: the weekly test opens for every logged-in student (same as before otherwise).
create or replace function public.reading_key(p_sid uuid, p_pin text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_test > (select free_tests from app_pay where id = 1) and not rd_premium(s)
     and p_test is distinct from (week_mock()->>'r')::int then raise exception 'premium required'; end if;
  return (select k from reading_keys where test_no = p_test);
end $$;

create or replace function public.listening_key(p_sid uuid, p_pin text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_test > (select free_tests from app_pay where id = 1) and not rd_premium(s)
     and p_test is distinct from (week_mock()->>'l')::int then raise exception 'premium required'; end if;
  return (select k from listening_keys where test_no = p_test);
end $$;

-- Weekly ranking for this week's mock: best full-mock score per student, top 20, plus my own place.
create or replace function public.week_board(p_kind text, p_sid uuid default null, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t int; ws timestamptz := week_start(); me uuid; R jsonb;
begin
  if p_kind not in ('r', 'l') then raise exception 'bad input'; end if;
  t := (week_mock()->>p_kind)::int;
  if t is null then return jsonb_build_object('test', null, 'count', 0, 'top', '[]'::jsonb); end if;
  if p_sid is not null then begin me := (st_check(p_sid, p_pin)).id; exception when others then me := null; end; end if;
  with att as (
    select student_id, correct, total, secs from reading_attempts where p_kind = 'r' and test_no = t and mode = 'mock' and created_at >= ws
    union all
    select student_id, correct, total, secs from listening_attempts where p_kind = 'l' and test_no = t and mode = 'mock' and created_at >= ws
  ), best as (
    select distinct on (student_id) student_id, correct as c, total as n, secs from att order by student_id, correct desc, secs nulls last
  ), rk as (
    select b.*, s.name, row_number() over (order by b.c desc, b.secs nulls last) as rk from best b join students s on s.id = b.student_id
  )
  select jsonb_build_object('test', t, 'count', (select count(*) from rk),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rk', rk, 'c', c, 'n', n, 'me', student_id = me,
        'name', split_part(name, ' ', 1) || coalesce(' ' || nullif(left(split_part(name, ' ', 2), 1), '') || '.', '')) order by rk)
      from rk where rk <= 20), '[]'::jsonb),
    'me', (select jsonb_build_object('rk', rk, 'c', c, 'n', n) from rk where student_id = me)) into R;
  return R;
end $$;

-- Real, rounded-down numbers for the landing page (no names, no personal data).
create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'students', (select count(*) from students),
    'tests', (select count(*) from reading_attempts) + (select count(*) from listening_attempts) + (select count(*) from writing_attempts),
    'checks', (select count(*) from writing_attempts where fb is not null),
    'week', (select count(distinct student_id) from (
        select student_id from reading_attempts where created_at > now() - interval '7 days'
        union all select student_id from listening_attempts where created_at > now() - interval '7 days'
        union all select student_id from writing_attempts where created_at > now() - interval '7 days') z));
$$;

revoke all on function public.week_mock(), public.week_board(text, uuid, text), public.public_stats() from public;
grant execute on function public.week_mock(), public.week_board(text, uuid, text), public.public_stats() to anon, authenticated;
