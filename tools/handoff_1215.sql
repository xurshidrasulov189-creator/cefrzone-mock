-- CEFRprep: one account in the Telegram mini app AND on the website (2026-12-15).
-- Run once in Supabase (the CEFRprep project): SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- Needs account_security.sql (student_sessions, st_check, st_out) - already run.
--
-- Problem: the mini app sends the student to the website to pay (Telegram does not allow card payments
-- inside a mini app). The website is another browser, so it did not know the student and asked to sign up again.
-- Telegram-login accounts have no password, so they could not log in on the website at all.
--
-- Fix: the mini app (already logged in) asks for a ONE-TIME code (st_handoff) and opens the website with ?h=CODE.
-- The website swaps the code for its own session key (st_handoff_use). The code:
--   * is 32 random bytes, only its sha256 is stored;
--   * works once and only for 10 minutes;
--   * at most 5 open codes per student (older ones are dropped).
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

create table if not exists public.student_handoff (
  code_hash text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists student_handoff_sid on public.student_handoff (student_id);
alter table public.student_handoff enable row level security;   -- no policies: only the functions below touch it
revoke all on table public.student_handoff from anon, authenticated;

create or replace function public.st_handoff(p_sid uuid, p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  s := st_check(p_sid, p_pin);                       -- raises 'wrong pin' for a bad login
  delete from student_handoff where expires_at < now();
  insert into student_handoff (code_hash, student_id, expires_at)
    values (encode(extensions.digest(c, 'sha256'), 'hex'), s.id, now() + interval '10 minutes');
  delete from student_handoff where student_id = s.id and code_hash in (
    select code_hash from student_handoff where student_id = s.id order by expires_at desc offset 5);
  return c;
end $$;

-- What is behind a code, without using it (the website shows "switch to account X?" when another account is open there)
create or replace function public.st_handoff_peek(p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{64}$' then raise exception 'bad code'; end if;
  select st.* into s from student_handoff h join students st on st.id = h.student_id
    where h.code_hash = encode(extensions.digest(p_code, 'sha256'), 'hex') and h.expires_at >= now();
  if s.id is null then raise exception 'bad code'; end if;
  return jsonb_build_object('sid', s.id, 'name', s.name);
end $$;

-- Use a code (once). p_sid = the account already open on the website: if it is the same student,
-- the code is only burnt and no new session key is made ({"same": true}).
drop function if exists public.st_handoff_use(text);
create or replace function public.st_handoff_use(p_code text, p_sid uuid default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare sid uuid; s students;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{64}$' then raise exception 'bad code'; end if;
  delete from student_handoff
    where code_hash = encode(extensions.digest(p_code, 'sha256'), 'hex') and expires_at >= now()
    returning student_id into sid;
  if sid is null then raise exception 'bad code'; end if;
  if p_sid is not null and p_sid = sid then return jsonb_build_object('same', true); end if;
  select * into s from students where id = sid;
  if s.id is null then raise exception 'bad code'; end if;
  return st_out(s, false);                           -- {sid, tok (new session key), name, phone, pw, group, new}
end $$;

-- Password change / reset / log out deletes session keys: open codes of that student go with them.
create or replace function public.st_handoff_kill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from student_handoff where student_id = old.student_id;
  return null;
end $$;
drop trigger if exists student_sessions_handoff_kill on public.student_sessions;
create trigger student_sessions_handoff_kill after delete on public.student_sessions
  for each row execute function public.st_handoff_kill();

revoke all on function public.st_handoff(uuid, text), public.st_handoff_peek(text), public.st_handoff_use(text, uuid), public.st_handoff_kill() from public;
revoke all on function public.st_handoff_kill() from anon, authenticated;
grant execute on function public.st_handoff(uuid, text), public.st_handoff_peek(text), public.st_handoff_use(text, uuid) to anon, authenticated;

select 'handoff ok' as result;
