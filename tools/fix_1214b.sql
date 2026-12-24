-- CEFRprep fix_1214b (2026-12-14, evening): second round after the security review.
-- Run in Supabase (the CEFRprep project): SQL Editor -> New query -> paste everything -> Run.
-- Run it LAST: after security_fix_1214.sql (see tools/RUN_ORDER.md). Safe to run again (idempotent).
-- If any older file (account_security, reading_setup, pay_fix, new_features, teachers_setup, admin_dashboard, ...)
-- is ever run again, run security_fix_1214.sql and then this file again.
--
-- What it changes
--  1. Names: < > " and control / invisible characters are removed from student names; a typed ' or ` becomes
--     the Uzbek letter sign (oʻ gʻ -> ʻ, otherwise ʼ). Done by a trigger on students (name, name_key) and certs
--     (name, test), so every sign-up path is covered (student_signup2, student_join3, tg_login, old logins).
--     student_join3 / student_signup2 / tg_login clean the name BEFORE checking/looking it up; duel_name returns clean
--     text. Existing rows are cleaned; the old values are kept in name_clean_bak (nothing is lost).
--  2. t_prem_key, t_reading_key, t_listening_key: admin password only (teacher "t:" tokens refused). Same signatures.
--  3. Re-applies the hardened functions from security_fix_1214 that older files would overwrite: teacher_ok, auth_tid,
--     t_login, t_student, student_join, student_signup, student_login2, student_join3, student_signup2, student_reset,
--     pay_request (4 and 5 args), pay_request_d, fb_claim.
--  4. One nightly pg_cron job 'cp-cleanup' (21:50 UTC = 02:50 Tashkent) -> cp_cleanup(): deletes visits > 120 days,
--     err_log / ai_use / admin_fail_log > 30 days, cron.job_run_details > 7 days, all tutor_log rows (tutor removed),
--     practice_fb > 90 days, activity > 180 days (points are kept: they are added to one 'carry' row per student,
--     homework 'hwitem' rows are kept), blanks pay_requests.img (receipt photo) of payments decided more than 90 days ago
--     (to keep them for a shorter time, change '90 days' in cp_cleanup, e.g. to '30 days').
--  5. Caps: submit_attempt (inline base64 audio max 2 MB per recording / 4 MB per attempt, max 20 recordings;
--     per hour: 6 new attempts per student (sid, or name + internet address when there is no sid), 60 per internet
--     address (cf-connecting-ip; a whole classroom behind one address still fits), 2000 in total and 60 MB inline
--     audio in total as a last-resort ceiling; a retry of an attempt that is already stored still returns true),
--     track (per hour: 120 visits per device p_dev, 1200 per internet address, 50000 in total; extra ones are
--     silently not stored), st_state_put (a student's synced progress max 48 keys / 1.5 MB in total;
--     the site uses 32 keys). New helper table rate_ctr + rate_add().
--  6. Indexes for foreign keys / lookups: attempt_audio(path), pw_reset(student_id), attempts(group_id),
--     hw_done(lesson_id), teacher_sessions(teacher_id), homework(group_id), groups(teacher_id) (only if the table exists).
--  7. admin_funnel(pw, days) gets a new key "pay_steps" (ordered payment funnel). Old keys unchanged.
--  8. Admin lockout: 1024 per-address buckets instead of 64 (adm_fail_0000 .. adm_fail_1023); the old 64 are dropped.
--  9. At the end: read-only health-check queries (as comments) to paste and run separately.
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

-- =====================================================================
-- 0. small helpers
-- =====================================================================
-- name cleaner: no HTML / quote characters, no control or invisible characters, Uzbek apostrophes
create or replace function public.nm_clean(p text) returns text
language sql immutable set search_path = public as $$
  select trim(regexp_replace(
           regexp_replace(
             regexp_replace(
               regexp_replace(
                 regexp_replace(coalesce(p, ''), '[\t\n\r\v\f]', ' ', 'g'),
                 '[[:cntrl:]­​-‏‪-‮⁠-⁩﻿<>"]', '', 'g'),
               '([oOgG])[''`‘’]', '\1ʻ', 'g'),
             '[''`‘’]', 'ʼ', 'g'),
           '\s+', ' ', 'g'));
$$;

-- hourly / daily counters that do not need a big count(*): returns the new total of this window
create table if not exists public.rate_ctr (
  k text primary key,
  win bigint not null,
  n bigint not null
);
alter table public.rate_ctr enable row level security;
revoke all on table public.rate_ctr from public, anon, authenticated;

create or replace function public.rate_add(p_key text, p_win_secs int, p_n bigint) returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare w bigint := floor(extract(epoch from clock_timestamp()) / p_win_secs)::bigint * p_win_secs; r bigint;
begin
  insert into rate_ctr as c (k, win, n) values (p_key, w, p_n)
  on conflict (k) do update set n = case when c.win = excluded.win then c.n + excluded.n else excluded.n end, win = excluded.win
  returning n into r;
  return r;
end $$;

-- =====================================================================
-- 1. clean names (trigger + existing rows)
-- =====================================================================
create or replace function public.students_name_clean() returns trigger
language plpgsql set search_path = public as $$
begin
  new.name := coalesce(nullif(nm_clean(new.name), ''), 'Student');
  if tg_op = 'INSERT' or new.name_key is distinct from old.name_key then
    new.name_key := coalesce(nullif(nm_clean(new.name_key), ''), lower(new.name));
  end if;
  return new;
end $$;
drop trigger if exists students_name_clean on public.students;
create trigger students_name_clean before insert or update of name, name_key on public.students
  for each row execute function public.students_name_clean();

do $$
begin
  if to_regclass('public.certs') is not null then
    execute $f$
      create or replace function public.certs_name_clean() returns trigger
      language plpgsql set search_path = public as $b$
      begin
        new.name := coalesce(nullif(nm_clean(new.name), ''), 'Student');
        new.test := nullif(nm_clean(new.test), '');
        return new;
      end $b$;
      drop trigger if exists certs_name_clean on public.certs;
      create trigger certs_name_clean before insert or update of name, test on public.certs
        for each row execute function public.certs_name_clean();
    $f$;
  end if;
end $$;

-- backup of every value changed by the cleaning below (restore: update students s set name = b.old_name ... from name_clean_bak b)
create table if not exists public.name_clean_bak (
  id bigserial primary key,
  tbl text not null,
  row_id text not null,
  old_name text,
  old_key text,
  at timestamptz not null default now()
);
alter table public.name_clean_bak enable row level security;
revoke all on table public.name_clean_bak from public, anon, authenticated;
revoke all on sequence public.name_clean_bak_id_seq from public, anon, authenticated;

do $$
declare r record;
begin
  for r in select s.id, s.name, s.name_key from students s
            where s.name is distinct from coalesce(nullif(nm_clean(s.name), ''), 'Student')
               or (s.name_key is distinct from coalesce(nullif(nm_clean(s.name_key), ''), lower(nm_clean(s.name)))
                   and not exists (select 1 from students o where o.group_id = s.group_id and o.id <> s.id
                                    and o.name_key = coalesce(nullif(nm_clean(s.name_key), ''), lower(nm_clean(s.name)))))
  loop
    insert into name_clean_bak (tbl, row_id, old_name, old_key) values ('students', r.id::text, r.name, r.name_key);
    begin
      -- the trigger cleans both columns (name_key changes because it is in the SET list with a new value)
      update students set name = nm_clean(r.name), name_key = coalesce(nullif(nm_clean(r.name_key), ''), lower(nm_clean(r.name)))
       where id = r.id;
    exception when unique_violation then
      -- the cleaned login key is already taken in this group: clean the shown name only
      update students set name = nm_clean(r.name) where id = r.id;
    end;
  end loop;
  if to_regclass('public.certs') is not null then
    insert into name_clean_bak (tbl, row_id, old_name, old_key)
      select 'certs', code, name, test from certs
       where name is distinct from coalesce(nullif(nm_clean(name), ''), 'Student') or test is distinct from nullif(nm_clean(test), '');
    update certs set name = name, test = test
     where name is distinct from coalesce(nullif(nm_clean(name), ''), 'Student') or test is distinct from nullif(nm_clean(test), '');
  end if;
end $$;

-- duel: first name + initial, clean
create or replace function public.duel_name(p_id uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select left(split_part(n, ' ', 1), 40) || coalesce(' ' || nullif(left(split_part(n, ' ', 2), 1), '') || '.', '')
  from (select nm_clean(name) n from students where id = p_id) x;
$$;

-- Telegram one-tap login (bot only): same as grow_features.sql, name cleaned first
create or replace function public.tg_login(p_uid text, p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g groups; isnew boolean := false;
  nm text := left(nm_clean(p_name), 80);
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then raise exception 'bad user'; end if;
  select * into s from students where tg_uid = p_uid;
  if s.id is null then
    select * into s from students where tg_chat = p_uid order by last_seen desc nulls last, created_at desc limit 1;
    if s.id is not null then update students set tg_uid = p_uid where id = s.id returning * into s; end if;
  end if;
  if s.id is null then
    if (select count(*) from students where tg_uid is not null and created_at > now() - interval '1 minute') >= 30 then raise exception 'busy'; end if;
    if length(nm) < 2 then nm := 'Telegram user'; end if;
    select * into g from groups where is_web limit 1;
    insert into students (group_id, name, name_key, pin_hash, phone, pw_set, tg_uid, tg_chat)
    values (g.id, nm, lower(nm) || ' #tg' || p_uid, null, null, false, p_uid, p_uid)
    returning * into s;
    isnew := true;
  elsif s.tg_chat is null then
    update students set tg_chat = p_uid where id = s.id returning * into s;
  end if;
  return st_out(s, isnew) || jsonb_build_object('tg', true);
end $$;

-- Sign-up (phone + full name + strong password): sync_and_reset.sql version, name cleaned first
create or replace function public.student_signup2(p_phone text, p_name text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g groups; w text;
  ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  nm text := nm_clean(p_name);
begin
  if length(ph) = 9 then ph := '998' || ph; end if;
  if ph !~ '^998[0-9]{9}$' then raise exception 'bad phone'; end if;
  if length(nm) < 5 or length(nm) > 80 or nm !~ '\S+ \S+' then raise exception 'bad name'; end if;
  w := pw_weak(p_pw, ph); if w is not null then raise exception '%', w; end if;
  if exists (select 1 from students where phone = ph) then raise exception 'phone exists'; end if;
  if (select count(*) from students where phone is not null and created_at > now() - interval '1 minute') >= 30 then raise exception 'busy'; end if;
  select * into g from groups where is_web limit 1;
  insert into students (group_id, name, name_key, pin_hash, phone, pw_set)
  values (g.id, nm, lower(nm) || ' #' || right(ph, 4) || substr(md5(random()::text), 1, 4), extensions.crypt(p_pw, extensions.gen_salt('bf')), ph, true)
  returning * into s;
  return st_out(s, true);
end $$;

-- Forgot password by name + phone stays switched off (reset only through the Telegram bot code)
create or replace function public.student_reset(p_phone text, p_name text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  raise exception 'use telegram';
end $$;

-- =====================================================================
-- 8. admin lockout: 1024 per-address buckets (replaces the 64 of security_fix_1214)
-- =====================================================================
do $$
declare i int;
begin
  for i in 0..1023 loop
    execute format('create sequence if not exists public.adm_fail_%s minvalue 0 start 0', lpad(i::text, 4, '0'));
    execute format('revoke all on sequence public.adm_fail_%s from public, anon, authenticated', lpad(i::text, 4, '0'));
  end loop;
  create sequence if not exists public.adm_fail_all minvalue 0 start 0;
  revoke all on sequence public.adm_fail_all from public, anon, authenticated;
end $$;

create or replace function public.adm_bucket(p_ip text) returns text
language sql immutable set search_path = public as $$
  select 'adm_fail_' || lpad((((hashtext(coalesce(p_ip, '')) % 1024) + 1024) % 1024)::text, 4, '0')
$$;

-- the old 64 buckets (adm_fail_00 .. adm_fail_63) are no longer used
do $$
declare i int;
begin
  for i in 0..63 loop
    execute format('drop sequence if exists public.adm_fail_%s', lpad(i::text, 2, '0'));
  end loop;
end $$;

-- emergency: clear every lockout counter. Only from SQL Editor / service_role:  select public.admin_unlock();
create or replace function public.admin_unlock() returns text
language plpgsql volatile security definer set search_path = public as $$
declare r record;
begin
  for r in select c.oid::regclass seq from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind = 'S' and c.relname ~ '^adm_fail_([0-9]+|all)$'
  loop
    perform setval(r.seq, 0, true);
  end loop;
  return 'unlocked';
end $$;

-- =====================================================================
-- 3. hardened functions from security_fix_1214 (same text; older files would bring back the weak versions)
-- =====================================================================
create or replace function public.teacher_ok(pw text) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare h text;
begin
  if coalesce(pw, '') = '' then return false; end if;
  if adm_blocked() then return false; end if;
  select pw_hash into h from app_secret where id = 1;
  if h is not null and h = extensions.crypt(pw, h) then return true; end if;
  perform adm_fail('admin');
  return false;
end $$;

create or replace function public.auth_tid(pw text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid;
begin
  if pw like 't:%' then
    select teacher_id into t from teacher_sessions
     where token_hash = encode(extensions.digest(pw, 'sha256'), 'hex') and expires > now();
    if t is null then raise exception 'wrong password'; end if;
    return t;
  end if;
  if not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return null;
end $$;

create or replace function public.t_login(p_login text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r teachers; tok text;
begin
  if adm_blocked() then raise exception 'wrong password'; end if;
  select * into r from teachers where login = lower(trim(p_login));
  if r.id is null or r.pw_hash is null or coalesce(p_pw, '') = '' or r.pw_hash is distinct from extensions.crypt(p_pw, r.pw_hash) then
    perform adm_fail('teacher');
    raise exception 'wrong password';
  end if;
  delete from teacher_sessions where expires < now();
  tok := 't:' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into teacher_sessions values (encode(extensions.digest(tok, 'sha256'), 'hex'), r.id, now() + interval '30 days');
  return jsonb_build_object('token', tok, 'name', r.name, 'id', r.id);
end $$;

create or replace function public.student_join(p_code text, p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g groups; s students; isnew boolean := false; nm text := nm_clean(p_name); k text := lower(nm_clean(p_name));
begin
  if length(k) < 3 or length(k) > 80 then raise exception 'bad name'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then raise exception 'bad pin'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'wrong group code'; end if;
  select * into s from students where group_id = g.id and name_key = k;
  if s.id is null then
    insert into students (group_id, name, name_key, pin_hash)
    values (g.id, nm, k, extensions.crypt(p_pin, extensions.gen_salt('bf')))
    returning * into s; isnew := true;
  elsif s.pin_hash is null then
    update students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')) where id = s.id returning * into s; isnew := true;
  elsif s.pin_hash is distinct from extensions.crypt(p_pin, s.pin_hash) then
    raise exception 'wrong pin';
  end if;
  return jsonb_build_object('sid', s.id, 'name', s.name, 'group', g.name, 'new', isnew);
end $$;

create or replace function public.student_signup(p_phone text, p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g groups; isnew boolean := false; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  nm text := nm_clean(p_name);
begin
  if length(ph) = 9 then ph := '998' || ph; end if;
  if ph !~ '^998[0-9]{9}$' then raise exception 'bad phone'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then raise exception 'bad pin'; end if;
  select * into s from students where phone = ph;
  if s.id is null then
    if length(nm) < 3 or length(nm) > 80 then raise exception 'bad name'; end if;
    select * into g from groups where is_web limit 1;
    insert into students (group_id, name, name_key, pin_hash, phone)
    values (g.id, nm, lower(nm) || ' #' || right(ph, 4) || substr(md5(random()::text), 1, 4), extensions.crypt(p_pin, extensions.gen_salt('bf')), ph)
    returning * into s; isnew := true;
  elsif s.pin_hash is null then
    update students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')) where id = s.id returning * into s;
  elsif s.pin_hash is distinct from extensions.crypt(p_pin, s.pin_hash) then
    raise exception 'wrong pin';
  end if;
  return jsonb_build_object('sid', s.id, 'name', s.name, 'group', (select name from groups where id = s.group_id), 'new', isnew, 'phone', ph);
end $$;

alter table public.students add column if not exists pin_reset_at timestamptz;

create or replace function public.t_student(pw text, p_sid uuid, p_action text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform own_group(pw, (select group_id from students where id = p_sid));
  if p_action = 'delete' then delete from students where id = p_sid;
  elsif p_action = 'resetpin' then
    update students set pin_hash = null, pin_reset_at = now(), pin_fails = 0, pin_lock = null where id = p_sid;
    if found then delete from student_sessions where student_id = p_sid; return true; end if;
  end if;
  return found;
end $$;

create or replace function public.st_may_claim(s public.students) returns boolean
language sql stable security definer set search_path = public as $$
  select s.pin_hash is null and s.pin_reset_at is not null and s.pin_reset_at > now() - interval '24 hours';
$$;

create or replace function public.student_login2(p_phone text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; g jsonb; w text; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if length(ph) = 9 then ph := '998' || ph; end if;
  if ph !~ '^998[0-9]{9}$' then raise exception 'bad phone'; end if;
  select * into s from students where phone = ph;
  if s.id is null then raise exception 'no account'; end if;
  if s.pin_hash is null then
    if not st_may_claim(s) then raise exception 'use telegram'; end if;
    w := pw_weak(p_pw, ph); if w is not null then raise exception '%', w; end if;
    update students set pin_hash = extensions.crypt(p_pw, extensions.gen_salt('bf')), pw_set = true, pin_fails = 0, pin_lock = null,
           pin_reset_at = null
    where id = s.id returning * into s;
    return st_out(s, false);
  end if;
  g := pin_gate(s, p_pw);
  if g is not null then return g; end if;
  return st_out(s, false);
end $$;

-- group code + full name + password; the name is cleaned before the lookup (same key as the trigger stores)
create or replace function public.student_join3(p_code text, p_name text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare gr groups; s students; g jsonb; w text;
  nm text := nm_clean(p_name); k text := lower(nm_clean(p_name));
begin
  select * into gr from groups where code = upper(trim(coalesce(p_code, '')));
  if gr.id is null then raise exception 'wrong group code'; end if;
  select * into s from students where group_id = gr.id and name_key = k;
  if s.id is null then
    if length(nm) < 5 or length(nm) > 80 or nm !~ '\S+ \S+' then raise exception 'bad name'; end if;
    w := pw_weak(p_pw, null); if w is not null then raise exception '%', w; end if;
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

-- payment sum = plan price (server side); p_amount is kept for the signature only
create or replace function public.pay_request(p_sid uuid, p_pin text, p_amount int, p_img text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r pay_requests;
begin
  s := st_check(p_sid, p_pin);
  if p_img !~ '^data:image/(jpeg|png|webp);base64,' or length(p_img) > 1500000 then raise exception 'bad image'; end if;
  if (select count(*) from pay_requests where student_id = s.id and created_at > now() - interval '1 day') >= 3 then raise exception 'too many'; end if;
  insert into pay_requests (student_id, amount, img)
  values (s.id, plan_price((select days from app_pay where id = 1)), p_img) returning * into r;
  return r.id;
end $$;

create or replace function public.pay_request_d(p_sid uuid, p_pin text, p_amount int, p_img text, p_days int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v_id bigint;
begin
  if not exists (select 1 from jsonb_array_elements(coalesce((select plans from app_pay where id = 1), '[]'::jsonb)) e
                 where plan_days(e) = p_days) then raise exception 'bad plan'; end if;
  v_id := pay_request(p_sid, p_pin, null, p_img);
  update pay_requests set days = p_days, amount = plan_price(p_days) where id = v_id;
  return v_id;
end $$;

-- old 5-argument call (months): the new_features.sql wrapper; premium_plans.sql would bring back a client-set sum
create or replace function public.pay_request(p_sid uuid, p_pin text, p_amount int, p_img text, p_months int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
begin
  return pay_request_d(p_sid, p_pin, p_amount, p_img, p_months * 30);
end $$;

create or replace function public.fb_claim(p_id text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  update attempts set fb_status = 'working', fb_claimed = now()
   where id = p_id and fb_sent is null
     and (fb_status is null or fb_status in ('error', 'failed') or fb_claimed < now() - interval '5 minutes');
  return found;
end $$;

-- =====================================================================
-- 2. Premium file keys for the admin: admin password only (no teacher tokens)
-- =====================================================================
create or replace function public.t_prem_key(pw text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if coalesce(pw, '') like 't:%' or not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return (select k from prem_keys where what = p_what);
end $$;

create or replace function public.t_reading_key(pw text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if coalesce(pw, '') like 't:%' or not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return (select k from reading_keys where test_no = p_test);
end $$;

do $$
begin
  if to_regclass('public.listening_keys') is not null then
    execute $f$
      create or replace function public.t_listening_key(pw text, p_test int) returns text
      language plpgsql security definer set search_path = public, extensions as $b$
      begin
        if coalesce(pw, '') like 't:%' or not teacher_ok(pw) then raise exception 'wrong password'; end if;
        return (select k from listening_keys where test_no = p_test);
      end $b$;
      revoke all on function public.t_listening_key(text, int) from public;
      grant execute on function public.t_listening_key(text, int) to anon, authenticated;
    $f$;
  end if;
end $$;

-- =====================================================================
-- 5. caps
-- =====================================================================
-- caller's address for the per-address caps: only cf-connecting-ip (set by Cloudflare, the caller cannot choose it).
-- No x-forwarded-for fallback here on purpose: if that ever held a shared gateway hop, a per-address cap would act
-- like a global one. Without the header (local tests, SQL Editor) only the per-student / per-device / global caps apply.
create or replace function public.att_ip() returns text
language plpgsql stable security definer set search_path = public as $$
declare h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then return null;
  end;
  return left(nullif(trim(h->>'cf-connecting-ip'), ''), 64);
end $$;

-- Speaking attempts. The site uploads recordings to Storage and sends "sb:<path>"; base64 is only the fallback
-- when Storage fails (32 kbit/s -> a whole mock is about 2.5 MB of base64).
create or replace function public.submit_attempt(p_id text, p_data jsonb, p_audio jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare a jsonb; au jsonb := coalesce(p_audio, '[]'::jsonb); inl bigint := 0; x bigint; k text; ip text;
begin
  if p_id is null or length(p_id) > 80 then raise exception 'bad id'; end if;
  if octet_length(p_data::text) > 400000 then raise exception 'data too large'; end if;
  if jsonb_typeof(au) <> 'array' or jsonb_array_length(au) > 20 then raise exception 'bad audio'; end if;
  if exists (select 1 from attempts where id = p_id) then return true; end if;  -- already sent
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
  insert into attempts (id, data) values (p_id, p_data);
  for a in select * from jsonb_array_elements(au) loop
    insert into attempt_audio (attempt_id, n, mime, b64)
    values (p_id, (a->>'n')::int, left(a->>'mime', 60), a->>'b64');
  end loop;
  return true;
end $$;

-- page visits: same as admin_dashboard.sql + hourly caps per device, per address and in total
-- (extra visits are just not stored)
create or replace function public.track(p_dev text, p_view text, p_src text, p_mob boolean, p_sid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare ip text;
begin
  if p_dev is null or length(p_dev) < 8 or length(p_dev) > 40 then return; end if;
  ip := att_ip();
  if ip is not null and rate_add('tr:ip:' || md5(ip), 3600, 1) > 1200 then return; end if;
  if rate_add('tr:d:' || md5(p_dev), 3600, 1) > 120 then return; end if;
  if rate_add('track', 3600, 1) > 50000 then return; end if;
  if (select count(*) from visits where dev = p_dev and at > now() - interval '1 day') >= 300 then return; end if;
  insert into visits (dev, sid, view, src, mob)
  values (p_dev, case when exists (select 1 from students where id = p_sid) then p_sid end, left(p_view, 30), left(p_src, 30), p_mob);
  if p_sid is not null then
    update students set last_seen = now() where id = p_sid and (last_seen is null or last_seen < now() - interval '2 minutes');
  end if;
end $$;

-- progress sync: same as sync_and_reset.sql + per-student total (48 keys / 1.5 MB). A student already above the cap
-- can still save as long as the total does not grow (so nobody gets stuck).
create or replace function public.st_state_put(p_sid uuid, p_pin text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; e record; out jsonb := '{}'::jsonb; n0 int; b0 bigint; n int; b bigint;
begin
  s := st_check(p_sid, p_pin);
  if jsonb_typeof(p_data) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_data::text) > 700000 then raise exception 'data too large'; end if;
  select count(*), coalesce(sum(octet_length(v::text)), 0) into n0, b0 from student_state where student_id = s.id;
  for e in select key, value from jsonb_each(p_data) loop
    continue when e.key !~ '^[A-Za-z_]{1,24}$' or octet_length(e.value::text) > 300000;
    if e.value = 'null'::jsonb then
      delete from student_state where student_id = s.id and k = e.key;
    else
      insert into student_state (student_id, k, v, t) values (s.id, e.key, e.value, now())
      on conflict (student_id, k) do update set v = excluded.v, t = now();
    end if;
    out := out || jsonb_build_object(e.key, (extract(epoch from now()) * 1000)::bigint);
  end loop;
  select count(*), coalesce(sum(octet_length(v::text)), 0) into n, b from student_state where student_id = s.id;
  if n > 48 and n > n0 then raise exception 'too many keys'; end if;
  if b > 1500000 and b > b0 then raise exception 'data too large'; end if;
  return out;
end $$;

-- =====================================================================
-- 6. indexes (only where the table exists)
-- =====================================================================
do $$
begin
  if to_regclass('public.attempt_audio') is not null and exists (select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'attempt_audio' and column_name = 'path') then
    create index if not exists attempt_audio_path on public.attempt_audio (path) where path is not null;
  end if;
  if to_regclass('public.pw_reset') is not null then create index if not exists pw_reset_student on public.pw_reset (student_id); end if;
  if to_regclass('public.attempts') is not null then create index if not exists attempts_group on public.attempts (group_id) where group_id is not null; end if;
  if to_regclass('public.hw_done') is not null then create index if not exists hw_done_lesson on public.hw_done (lesson_id); end if;
  if to_regclass('public.teacher_sessions') is not null then create index if not exists teacher_sessions_teacher on public.teacher_sessions (teacher_id); end if;
  if to_regclass('public.homework') is not null then create index if not exists homework_group on public.homework (group_id); end if;
  if to_regclass('public.groups') is not null then create index if not exists groups_teacher on public.groups (teacher_id) where teacher_id is not null; end if;
end $$;

-- =====================================================================
-- 7. admin_funnel: + "pay_steps" (growth_funnel.sql body unchanged, one new key)
-- pay_steps = [{"k": step, "n": devices}, ...] in this order:
--   pm_view  (event f_pm_view, or the 'premium' page)      pm_plan (event f_pm_plan)
--   rprem    (event f_rprem, or the 'rprem' page)          receipt (event f_receipt)
--   pm_sent  (event f_pm_sent; "srv" = students who really sent a receipt in the period)
--   paid     ("n" = "srv" = students with a confirmed payment decided in the period)
--   lt_done  (event f_lt_done / f_level-test-done / f_level_test_done)
-- "n" = distinct devices that sent the event in the period (visits table, events from brand/funnel.js ev()).
-- =====================================================================
create or replace function public.admin_funnel(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  since timestamptz := tz_today() - (case when p_days in (1, 7, 30, 90) then p_days else 7 end - 1) * interval '1 day';
  steps jsonb;
begin
  perform admin_only(pw);
  with ev as (
    select view, count(distinct dev) n from visits
     where at >= since and view in ('f_pm_view', 'premium', 'f_pm_plan', 'f_rprem', 'rprem', 'f_receipt', 'f_pm_sent',
                                    'f_lt_done', 'f_level-test-done', 'f_level_test_done')
     group by view),
  e2 as (
    select 'pm_view' k, (select count(distinct dev) from visits where at >= since and view in ('f_pm_view', 'premium')) n
    union all select 'rprem', (select count(distinct dev) from visits where at >= since and view in ('f_rprem', 'rprem'))
    union all select 'lt_done', (select count(distinct dev) from visits where at >= since and view in ('f_lt_done', 'f_level-test-done', 'f_level_test_done')))
  select jsonb_build_array(
    jsonb_build_object('k', 'pm_view', 'n', (select n from e2 where k = 'pm_view')),
    jsonb_build_object('k', 'pm_plan', 'n', coalesce((select n from ev where view = 'f_pm_plan'), 0)),
    jsonb_build_object('k', 'rprem', 'n', (select n from e2 where k = 'rprem')),
    jsonb_build_object('k', 'receipt', 'n', coalesce((select n from ev where view = 'f_receipt'), 0)),
    jsonb_build_object('k', 'pm_sent', 'n', coalesce((select n from ev where view = 'f_pm_sent'), 0),
                       'srv', (select count(distinct student_id) from pay_requests where created_at >= since)),
    jsonb_build_object('k', 'paid', 'n', (select count(distinct student_id) from pay_requests where status = 'ok' and decided_at >= since),
                       'srv', (select count(distinct student_id) from pay_requests where status = 'ok' and decided_at >= since)),
    jsonb_build_object('k', 'lt_done', 'n', (select n from e2 where k = 'lt_done')))
  into steps;
  return (
    with st as (
      select s.id, st_tried(s.id) tried,
        exists (select 1 from pay_requests p where p.student_id = s.id and p.status = 'ok') paid,
        coalesce((select nullif(v.src, '') from visits v where v.sid = s.id order by v.at limit 1),
                 (select nullif(v2.src, '') from visits v1 join visits v2 on v2.dev = v1.dev where v1.sid = s.id order by v2.at limit 1), '?') src
      from students s where s.created_at >= since)
    select jsonb_build_object(
      'visitors', (select count(*) from (select dev from visits where at >= since
                    union select s.id::text from students s where s.created_at >= since and not exists (select 1 from visits v where v.sid = s.id and v.at >= since)) x),
      'devices', (select count(distinct dev) from visits where at >= since),
      'signed', (select count(*) from st),
      'tried', (select count(*) from st where tried),
      'paid', (select count(*) from st where paid),
      'by_src', (select coalesce(jsonb_agg(jsonb_build_object('s', src, 'n', n, 't', t, 'p', p) order by n desc), '[]'::jsonb) from (
                  select src, count(*) n, count(*) filter (where tried) t, count(*) filter (where paid) p from st group by src order by 2 desc limit 12) z),
      'nudged', (select count(*) from students where nudge1 >= since),
      'nudged_ok', (select count(*) from students s where s.nudge1 >= since and st_tried(s.id)),
      'pay_steps', steps));
end $$;

-- =====================================================================
-- 4. nightly cleanup (free plan: 500 MB database)
-- =====================================================================
create or replace function public.cp_cleanup() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare out jsonb := '{}'::jsonb; n bigint;
begin
  if to_regclass('public.visits') is not null then
    delete from visits where at < now() - interval '120 days'; get diagnostics n = row_count; out := out || jsonb_build_object('visits', n);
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
    -- points stay: old rows are summed into one 'carry' row per student (dated 2000-01-01, so it counts in the
    -- all-time total but not in week / streak / "today"); homework rows ('hwitem') are kept.
    with del as (
      delete from activity where created_at < now() - interval '180 days' and kind not in ('hwitem', 'carry')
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
  end if;
  delete from rate_ctr where win < extract(epoch from now()) - 2 * 86400;
  if to_regclass('cron.job_run_details') is not null then
    begin
      execute 'delete from cron.job_run_details where end_time < now() - interval ''7 days''';
      get diagnostics n = row_count; out := out || jsonb_build_object('cron_runs', n);
    exception when others then out := out || jsonb_build_object('cron_runs', 'no access');
    end;
  end if;
  return out;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'cp-cleanup';
select cron.schedule('cp-cleanup', '50 21 * * *', 'select public.cp_cleanup()');

-- =====================================================================
-- permissions
-- =====================================================================
revoke all on function public.nm_clean(text), public.rate_add(text, int, bigint), public.att_ip(), public.students_name_clean(),
  public.adm_bucket(text), public.admin_unlock(), public.cp_cleanup(), public.duel_name(uuid), public.st_may_claim(public.students),
  public.auth_tid(text), public.fb_claim(text), public.student_join(text, text, text), public.student_signup(text, text, text),
  public.tg_login(text, text)
  from public, anon, authenticated;
do $$
begin
  if to_regprocedure('public.certs_name_clean()') is not null then
    revoke all on function public.certs_name_clean() from public, anon, authenticated;
  end if;
end $$;
grant execute on function public.fb_claim(text), public.admin_unlock(), public.tg_login(text, text) to service_role;
revoke all on function public.teacher_ok(text), public.t_login(text, text), public.t_student(text, uuid, text),
  public.student_login2(text, text), public.student_join3(text, text, text), public.student_signup2(text, text, text),
  public.student_reset(text, text, text),
  public.pay_request(uuid, text, int, text), public.pay_request(uuid, text, int, text, int), public.pay_request_d(uuid, text, int, text, int),
  public.t_prem_key(text, text), public.t_reading_key(text, int), public.submit_attempt(text, jsonb, jsonb),
  public.track(text, text, text, boolean, uuid), public.st_state_put(uuid, text, jsonb), public.admin_funnel(text, int)
  from public;
grant execute on function public.teacher_ok(text), public.t_login(text, text), public.t_student(text, uuid, text),
  public.student_login2(text, text), public.student_join3(text, text, text), public.student_signup2(text, text, text),
  public.student_reset(text, text, text),
  public.pay_request(uuid, text, int, text), public.pay_request(uuid, text, int, text, int), public.pay_request_d(uuid, text, int, text, int),
  public.t_prem_key(text, text), public.t_reading_key(text, int), public.submit_attempt(text, jsonb, jsonb),
  public.track(text, text, text, boolean, uuid), public.st_state_put(uuid, text, jsonb), public.admin_funnel(text, int)
  to anon, authenticated;

select 'ok: fix_1214b' as result,
       (select count(*) from public.name_clean_bak where at > now() - interval '5 minutes') as names_cleaned_now,
       (select count(*) from cron.job where jobname = 'cp-cleanup') as cleanup_job;

-- =====================================================================
-- 9. read-only health checks: copy the lines you need (without "-- ") into a NEW query and run them
-- =====================================================================
-- -- a) database size + biggest tables
-- select pg_size_pretty(pg_database_size(current_database())) db;
-- select relname, n_live_tup rows, pg_size_pretty(pg_total_relation_size(relid)) size
--   from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 12;
-- -- b) every fix is live (all true; false = an older file was run again -> run security_fix_1214.sql, then fix_1214b.sql)
-- select (select bool_and(prosrc ~ 'plan_price') from pg_proc where proname = 'pay_request_d') pay_price,
--        (select prosrc ~ 'adm_blocked' from pg_proc where proname = 't_login') tlogin_lock,
--        (select prosrc ~ 'st_may_claim' from pg_proc where proname = 'student_login2') login2_fix,
--        (select prosrc ~ 'nm_clean' from pg_proc where proname = 'student_join3') join3_clean,
--        (select prosrc ~ 'teacher_ok' and prosrc !~ 'auth_tid' from pg_proc where proname = 't_reading_key') key_admin_only,
--        (select prosrc ~ '1024' from pg_proc where proname = 'adm_bucket') lock_1024,
--        (select prosrc ~ 'sa:k:' from pg_proc where proname = 'submit_attempt') attempt_cap,
--        (select prosrc ~ 'tr:d:' from pg_proc where proname = 'track') track_cap,
--        (select prosrc ~ 'pay_steps' from pg_proc where proname = 'admin_funnel') funnel_steps,
--        exists (select 1 from pg_trigger where tgname = 'students_name_clean') name_trigger;
-- -- c) names still containing < > " ' ` or control characters (should be 0)
-- select count(*) from students where name ~ '[<>"''`[:cntrl:]]';
-- -- d) cron jobs and the last cleanup result
-- select jobname, schedule, active from cron.job order by 1;
-- select status, return_message, start_time from cron.job_run_details
--  where jobid = (select jobid from cron.job where jobname = 'cp-cleanup') order by start_time desc limit 3;
-- -- e) caps: busiest hours of the last 7 days (total ceilings: track 50000/h, attempts 2000/h)
-- select date_trunc('hour', at) h, count(*) from visits where at > now() - interval '7 days' group by 1 order by 2 desc limit 5;
-- select date_trunc('hour', created_at) h, count(*) from attempts where created_at > now() - interval '7 days' group by 1 order by 2 desc limit 5;
-- -- f) synced progress per student (cap 1.5 MB / 48 keys)
-- select student_id, count(*) keys, pg_size_pretty(sum(octet_length(v::text))) size from student_state
--  group by 1 order by sum(octet_length(v::text)) desc limit 5;
-- -- g) receipts and inline audio still in the database
-- select count(*) n, pg_size_pretty(coalesce(sum(length(img)), 0)) img from pay_requests where img <> '';
-- select count(*) filter (where b64 is not null) inline_b64, pg_size_pretty(coalesce(sum(length(b64)), 0)) b64 from attempt_audio;
-- -- h) tables without RLS (should be none) / security definer functions without search_path (should be none)
-- select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;
-- select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
--    and array_to_string(proconfig, ',') !~ 'search_path';
