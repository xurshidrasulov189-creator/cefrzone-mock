-- CEFRprep security_fix_1216 (2026-12-16, database engineer): the SQL-side items still open after fix_1214b.
-- Do not run this file alone: it is part of tools/pending_all.sql (always near the end, after fix_1214b.sql).
-- Safe to run any number of times (idempotent). No function signature changes, no data is deleted.
--
-- What it changes
--  1. Internal helpers were callable from the web (Postgres gives EXECUTE to PUBLIC by default). The worst one:
--     pin_gate(students, text) takes a whole student row from the CALLER, so anybody who knows a student id could
--     lock that account for 15 minutes or reset its wrong-password counter (= unlimited password guessing).
--     Tested on local Postgres 16: both worked as role anon before this file, both fail after it.
--     Now: EXECUTE is removed from public / anon / authenticated for every public function that takes a table row
--     as an argument or is a trigger function. The site never calls these (PostgREST calls use plain arguments);
--     the database functions that use them run as the owner and keep working.
--  2. Receipts are still base64 in pay_requests.img (max 1.5 MB, 3 per student a day; fix_1214b blanks decided
--     ones after 90 days). Missing: a ceiling for ALL students together, so many fresh accounts could fill the
--     500 MB free database. New trigger pay_requests_img_cap (before insert): new receipts over 40 MB in total in
--     one day are still saved but WITHOUT the picture (the admin asks for it in Telegram), so nobody can block real
--     payments by filling the pool; 20 receipts a day per internet address; a database over 470 MB refuses with
--     'too many' (the site shows "Bugun juda koʻp chek yuborildi. Admin javobini kuting."). Premium given by hand is never refused.
--  3. Speaking audio sent inline as base64 (only the fallback when Storage upload fails; fix_1214b caps it at
--     4 MB per attempt and 60 MB an hour). Missing: a daily ceiling. New trigger audio_size_cap on attempt_audio
--     (before insert, runs after audio_path_in): inline audio over 150 MB in total in one day, or a database over
--     400 MB, is skipped (that recording only; the attempt and its scores are still saved). Recordings that went
--     to Storage ("sb:..." paths) are never touched.
-- Checked and already closed by fix_1214b (nothing to do here): t_prem_key / t_reading_key / t_listening_key need
-- the admin password with lockout (teacher tokens refused); submit_attempt max 4 MB inline, 6 attempts/hour/student.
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

-- =====================================================================
-- 1. internal helpers: no EXECUTE for the web roles
-- =====================================================================
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure f
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
       and (p.prorettype = 'trigger'::regtype
            or exists (select 1 from unnest(p.proargtypes::oid[]) t join pg_type ty on ty.oid = t
                        where ty.typtype = 'c' and ty.typrelid <> 0
                          and (select relnamespace from pg_class where oid = ty.typrelid) = 'public'::regnamespace))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.f);
  end loop;
end $$;

-- =====================================================================
-- 2. receipts: daily ceiling for everybody + database-size brake
-- =====================================================================
create or replace function public.pay_img_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.img, '') = '' or coalesce(new.status, 'new') <> 'new' then return new; end if;
  if pg_database_size(current_database()) > 470 * 1048576 then raise exception 'too many'; end if;
  -- per internet address: 20 receipt pictures a day (mobile networks share addresses, so not lower)
  if rate_add('pay:ip:' || md5(coalesce(att_ip(), '?')), 86400, 1) > 20 then raise exception 'too many'; end if;
  -- shared daily pool (2026-12-16 review): never refuse a real payment because others used the pool up.
  -- Over 40 MB a day the request is still saved, only without the picture; the admin asks for it in Telegram.
  if rate_add('pay_img_day', 86400, octet_length(new.img)) > 40000000 then new.img := ''; end if;
  return new;
end $$;
drop trigger if exists pay_requests_img_cap on public.pay_requests;
create trigger pay_requests_img_cap before insert on public.pay_requests
  for each row execute function public.pay_img_cap();

-- =====================================================================
-- 3. inline Speaking audio: daily ceiling + database-size brake
-- =====================================================================
create or replace function public.audio_size_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.b64 is null or new.b64 like 'sb:%' then return new; end if;
  -- over the brake or the shared daily pool: skip only this inline recording (returning null drops the row);
  -- the attempt itself and its scores are still saved (2026-12-16 review: never roll back a whole submission)
  if pg_database_size(current_database()) > 400 * 1048576 then return null; end if;
  if rate_add('audio_b64_day', 86400, octet_length(new.b64)) > 150000000 then return null; end if;
  return new;
end $$;
-- trigger name sorts after audio_path_in, so a Storage path ("sb:...") is already moved out of b64 here
drop trigger if exists audio_size_cap on public.attempt_audio;
create trigger audio_size_cap before insert on public.attempt_audio
  for each row execute function public.audio_size_cap();

revoke all on function public.pay_img_cap(), public.audio_size_cap() from public, anon, authenticated;

select 'ok: security_fix_1216' as result,
       not has_function_privilege('anon', 'public.pin_gate(public.students, text)', 'execute') as pin_gate_closed,
       pg_size_pretty(pg_database_size(current_database())) as db_size;
