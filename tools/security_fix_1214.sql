-- CEFRprep: security + reliability fixes from the 2026-12-13 review (written 2026-12-14).
-- Run once in Supabase (the CEFRprep project): SQL Editor -> New query -> paste everything -> Run.
-- Run AFTER all the other files (account_security, account_reset, sync_and_reset, pay_fix ...). Safe to run again.
--
-- What it changes
--  1. Admin / teacher password guessing is limited. 8 wrong tries from one internet address in 15 minutes
--     -> that address is blocked for 15 minutes. When 60 wrong tries came from anywhere in 15 minutes, every address
--     that already has a wrong try in this window is blocked (an address with no wrong try - e.g. the admin's phone -
--     still gets in with the correct password). While an address is blocked even the correct password is refused.
--     The counters live in sequences (they are NOT undone when the calling function fails with "wrong password",
--     a table row would be). admin_fail_log keeps a readable history (wrong tries only, not blocked calls).
--     If the admin is ever locked out: SQL Editor -> run   select public.admin_unlock();
--     Changed: teacher_ok(text), auth_tid(text), t_login(text, text) (t_login: empty password now always refused).
--     New: admin_fail_log, adm_fail_00..63, adm_fail_all, adm_ip(), adm_ctr(), adm_cnt(), adm_blocked(), adm_fail(),
--     admin_unlock() (service_role / SQL Editor only).
--     Also re-created with a null-safe PIN check (same signatures; not callable from the site, as before): student_join(text,text,text),
--     student_signup(text,text,text) (old logins; an empty PIN was accepted for any account).
--  2. An account without a password (pin_hash empty) can no longer be taken over by the next person who logs in.
--     Only a reset made by the admin/teacher (t_student 'resetpin') opens a 24-hour window for the student to set a
--     new password at login. Otherwise login answers 'use telegram' (the site's existing message -> reset via bot).
--     Changed: student_login2, student_join3, t_student. New column students.pin_reset_at.
--  3. Payment sum is taken from the plan price on the server; the sum typed by the student is ignored.
--     Changed: pay_request(uuid,text,int,text), pay_request_d(uuid,text,int,text,int).
--  4. Daily caps for paid Gemini calls (TTS, live coach): new ai_use table + ai_claim(uuid,text,text,int) for the bot.
--  5. Stuck feedback jobs: fb_retries column, fb_refire() and pg_cron job 'cp-fb-retry' (every 10 minutes,
--     at most 2 re-sends per attempt, then fb_status = 'failed').
--  6. Indexes on pay_requests and visits; the audio cleanup cron job is re-scheduled with a guard.
-- Nothing is deleted. At the end a read-only summary shows how many accounts have no password.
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
-- 1. Admin / teacher password: lockout
-- =====================================================================
create table if not exists public.admin_fail_log (
  id bigserial primary key,
  ip text not null,
  what text not null,
  at timestamptz not null default now()
);
create index if not exists admin_fail_log_at on public.admin_fail_log (at);
alter table public.admin_fail_log enable row level security;
revoke all on table public.admin_fail_log from public, anon, authenticated;
revoke all on sequence public.admin_fail_log_id_seq from public, anon, authenticated;

-- 64 per-address buckets + 1 global counter. Value = minute * 1000 + count (count 999 = locked until that minute).
do $$
declare i int;
begin
  for i in 0..63 loop
    execute format('create sequence if not exists public.adm_fail_%s minvalue 0 start 0', lpad(i::text, 2, '0'));
    execute format('revoke all on sequence public.adm_fail_%s from public, anon, authenticated', lpad(i::text, 2, '0'));
  end loop;
  create sequence if not exists public.adm_fail_all minvalue 0 start 0;
  revoke all on sequence public.adm_fail_all from public, anon, authenticated;
end $$;

-- caller's internet address.
-- 1) cf-connecting-ip: set by Cloudflare in front of Supabase; a caller cannot choose it.
-- 2) otherwise the LAST x-forwarded-for entry (the one appended by the gateway; the first entries are typed by the
--    caller). UNCERTAIN: if Supabase's gateway ever appends an internal hop after the client, the last entry would
--    be the same for everybody and the per-address limit would act like a global one. Check once: type a wrong admin
--    password on the site, then in SQL Editor  select ip, at from admin_fail_log order by id desc limit 3;
--    -> it should show your own public IP, not 10.x / 172.x / 192.168.x.
create or replace function public.adm_ip() returns text
language plpgsql stable security definer set search_path = public as $$
declare h json; ip text; xff text[];
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then h := null;
  end;
  ip := nullif(trim(h->>'cf-connecting-ip'), '');
  if ip is null then
    xff := string_to_array(coalesce(h->>'x-forwarded-for', ''), ',');
    ip := nullif(trim(xff[coalesce(array_length(xff, 1), 0)]), '');
  end if;
  return left(coalesce(ip, 'unknown'), 64);
end $$;

-- one counter: returns true when it is (now) blocked; p_fail = count one more wrong try.
-- The advisory lock makes read + setval atomic between parallel calls (held until the call's transaction ends).
create or replace function public.adm_ctr(p_seq text, p_lim int, p_fail boolean) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare r regclass := ('public.' || p_seq)::regclass;
  v bigint; st bigint; c int; nm bigint := floor(extract(epoch from clock_timestamp()) / 60);
begin
  perform pg_advisory_xact_lock(hashtext('adm:' || p_seq));
  v := coalesce(pg_sequence_last_value(r), 0);
  st := v / 1000; c := v % 1000;
  if c = 999 and nm < st then return true; end if;            -- still locked
  if not p_fail then return false; end if;
  if c = 999 or v = 0 or nm - st >= 15 then st := nm; c := 0; end if;  -- new 15-minute window
  c := c + 1;
  if c >= p_lim then
    perform setval(r, (nm + 15) * 1000 + 999, true);
    return true;
  end if;
  perform setval(r, st * 1000 + c, true);
  return false;
end $$;

-- wrong tries counted in the current 15-minute window (999 = locked), 0 when clean / expired
create or replace function public.adm_cnt(p_seq text) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v bigint := coalesce(pg_sequence_last_value(('public.' || p_seq)::regclass), 0);
  nm bigint := floor(extract(epoch from clock_timestamp()) / 60);
begin
  if v = 0 then return 0; end if;
  if v % 1000 = 999 then return case when nm < v / 1000 then 999 else 0 end; end if;
  return case when nm - v / 1000 < 15 then (v % 1000)::int else 0 end;
end $$;

create or replace function public.adm_bucket(p_ip text) returns text
language sql immutable as $$ select 'adm_fail_' || lpad((((hashtext(p_ip) % 64) + 64) % 64)::text, 2, '0') $$;

-- blocked = this address is locked, or the global counter tripped AND this address already has a wrong try.
-- A clean address is never blocked by the global counter (so an attacker cannot lock the admin out).
create or replace function public.adm_blocked() returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare b text := adm_bucket(adm_ip());
begin
  if adm_ctr(b, 8, false) then return true; end if;
  return adm_ctr('adm_fail_all', 60, false) and adm_cnt(b) > 0;
end $$;

create or replace function public.adm_fail(p_what text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare ip text := adm_ip();
begin
  perform adm_ctr(adm_bucket(ip), 8, true);
  perform adm_ctr('adm_fail_all', 60, true);
  insert into admin_fail_log (ip, what) values (ip, left(coalesce(p_what, ''), 40));
  if random() < 0.02 then delete from admin_fail_log where at < now() - interval '30 days'; end if;
end $$;

-- emergency: clear every lockout counter. Only from SQL Editor / service_role:  select public.admin_unlock();
create or replace function public.admin_unlock() returns text
language plpgsql volatile security definer set search_path = public as $$
declare i int;
begin
  for i in 0..63 loop
    perform setval(('public.adm_fail_' || lpad(i::text, 2, '0'))::regclass, 0, true);
  end loop;
  perform setval('public.adm_fail_all'::regclass, 0, true);
  return 'unlocked';
end $$;

-- The one place the admin password is compared (auth_tid, admin_only, own_group, change_pw, hw_auth,
-- list_attempts ... all come here).
create or replace function public.teacher_ok(pw text) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare h text;
begin
  if coalesce(pw, '') = '' then return false; end if;
  if adm_blocked() then return false; end if;   -- no log row here (would grow the table on every blocked call)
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

-- teacher login (login + password): same lockout
create or replace function public.t_login(p_login text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r teachers; tok text;
begin
  if adm_blocked() then raise exception 'wrong password'; end if;
  select * into r from teachers where login = lower(trim(p_login));
  -- null-safe: crypt() is STRICT, so a null password / hash must never reach a plain <> (null <> x is not true)
  if r.id is null or r.pw_hash is null or coalesce(p_pw, '') = '' or r.pw_hash is distinct from extensions.crypt(p_pw, r.pw_hash) then
    perform adm_fail('teacher');
    raise exception 'wrong password';
  end if;
  delete from teacher_sessions where expires < now();
  tok := 't:' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into teacher_sessions values (encode(extensions.digest(tok, 'sha256'), 'hex'), r.id, now() + interval '30 days');
  return jsonb_build_object('token', tok, 'name', r.name, 'id', r.id);
end $$;

-- Old student logins (groups_setup / groups_patch_1 / reading_setup), still defined in the database: an empty PIN
-- slipped past both checks (null !~ ... and null <> ... are not true). Same body, null-safe checks. Grants unchanged.
create or replace function public.student_join(p_code text, p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare g groups; s students; isnew boolean := false; k text := lower(regexp_replace(trim(p_name), '\s+', ' ', 'g'));
begin
  if length(k) < 3 or length(k) > 80 then raise exception 'bad name'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then raise exception 'bad pin'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'wrong group code'; end if;
  select * into s from students where group_id = g.id and name_key = k;
  if s.id is null then
    insert into students (group_id, name, name_key, pin_hash)
    values (g.id, regexp_replace(trim(p_name), '\s+', ' ', 'g'), k, extensions.crypt(p_pin, extensions.gen_salt('bf')))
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
  nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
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

-- =====================================================================
-- 2. Accounts without a password: no takeover at the next login
-- =====================================================================
alter table public.students add column if not exists pin_reset_at timestamptz;

-- Admin/teacher "reset PIN" opens a 24-hour window for the student to choose a new password; old devices log out.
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

-- may the password typed now become the password of this account that has none?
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
    -- no password: only right after an admin/teacher reset; otherwise reset through Telegram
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

create or replace function public.student_join3(p_code text, p_name text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare gr groups; s students; g jsonb; w text;
  nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); k text := lower(nm);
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

-- =====================================================================
-- 3. Payment sum = plan price (server side)
-- =====================================================================
-- Old 4-argument call: default plan length (app_pay.days). p_amount is kept for the signature only.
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

-- =====================================================================
-- 4. Daily caps for paid Gemini calls (bot only)
-- =====================================================================
create table if not exists public.ai_use (
  id bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists ai_use_student on public.ai_use (student_id, kind, at);
create index if not exists ai_use_at on public.ai_use (at);
alter table public.ai_use enable row level security;
revoke all on table public.ai_use from public, anon, authenticated;
revoke all on sequence public.ai_use_id_seq from public, anon, authenticated;

-- Checks the login like fb_practice_check (st_check), then takes one use of p_kind for today (Tashkent day).
-- {"ok":true,"left":n} = allowed, n uses left after this one; {"ok":false,"left":0} = cap reached.
create or replace function public.ai_claim(p_sid uuid, p_pin text, p_kind text, p_cap int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; used int;
begin
  s := st_check(p_sid, p_pin);
  if p_kind is null or p_kind !~ '^[a-z_]{2,20}$' then raise exception 'bad kind'; end if;
  perform pg_advisory_xact_lock(hashtext('ai_claim:' || s.id::text || ':' || p_kind));
  select count(*) into used from ai_use where student_id = s.id and kind = p_kind
     and at >= (date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent');
  if used >= greatest(coalesce(p_cap, 0), 0) then return jsonb_build_object('ok', false, 'left', 0); end if;
  insert into ai_use (student_id, kind) values (s.id, p_kind);
  if random() < 0.01 then delete from ai_use where at < now() - interval '30 days'; end if;
  return jsonb_build_object('ok', true, 'left', greatest(coalesce(p_cap, 0), 0) - used - 1);
end $$;

-- =====================================================================
-- 5. Stuck feedback jobs
-- =====================================================================
alter table public.attempts add column if not exists fb_claimed timestamptz;
alter table public.attempts add column if not exists fb_retries int not null default 0;
create index if not exists attempts_fb_pending on public.attempts (created_at) where fb_sent is null;

-- unchanged rule: a claim older than 5 minutes (worker died) can be taken again
create or replace function public.fb_claim(p_id text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  update attempts set fb_status = 'working', fb_claimed = now()
   where id = p_id and fb_sent is null
     and (fb_status is null or fb_status in ('error', 'failed') or fb_claimed < now() - interval '5 minutes');
  return found;
end $$;

-- every 10 minutes (pg_cron): wake the Edge Function again for jobs that died, like the attempts_fb trigger does
create or replace function public.fb_refire() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a record; u text := (select fn_url from app_fb where id = 1); n_fire int := 0; n_fail int;
begin
  -- gave up after 2 re-sends
  update attempts set fb_status = 'failed'
   where fb_sent is null and fb_retries >= 2
     and (fb_status = 'error' or (fb_status = 'working' and fb_claimed < now() - interval '5 minutes'));
  get diagnostics n_fail = row_count;
  if u is null then return jsonb_build_object('fired', 0, 'failed', n_fail); end if;
  for a in
    select t.id, t.data->>'fbtok' as tok from attempts t
     where t.fb_sent is null and t.fb_retries < 2 and coalesce(t.data->>'fbtok', '') <> ''
       and t.created_at > now() - interval '3 hours' and t.created_at < now() - interval '5 minutes'
       and (t.fb_status = 'error'
            or (t.fb_status = 'working' and t.fb_claimed < now() - interval '5 minutes')
            -- the trigger's call never arrived; only worth it when the student has Telegram linked
            or (t.fb_status is null and (t.tg_chat is not null or exists (select 1 from students s
                 where (t.data->>'sid') ~* '^[0-9a-f-]{36}$' and s.id = (t.data->>'sid')::uuid and s.tg_chat is not null))))
     order by t.created_at limit 20
     for update of t skip locked
  loop
    update attempts set fb_retries = fb_retries + 1 where id = a.id;
    begin
      perform net.http_post(url := u, body := jsonb_build_object('attempt', a.id, 'tok', a.tok),
        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
      n_fire := n_fire + 1;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('fired', n_fire, 'failed', n_fail);
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'cp-fb-retry';
select cron.schedule('cp-fb-retry', '*/10 * * * *', 'select public.fb_refire()');

-- =====================================================================
-- 6. Indexes + guarded audio cleanup job
-- =====================================================================
create index if not exists pay_requests_student_status on public.pay_requests (student_id, status);
create index if not exists pay_requests_status_decided on public.pay_requests (status, decided_at);
create index if not exists visits_sid_at on public.visits (sid, at) where sid is not null;

select cron.unschedule(jobid) from cron.job where jobname = 'speaking-audio-cleanup';
select cron.schedule('speaking-audio-cleanup', '30 22 * * *', $$select public.audio_cleanup(30)$$);

-- =====================================================================
-- permissions
-- =====================================================================
revoke all on function public.adm_ip(), public.adm_ctr(text, int, boolean), public.adm_cnt(text), public.adm_bucket(text), public.adm_blocked(),
  public.admin_unlock(), public.student_join(text, text, text), public.student_signup(text, text, text),
  public.adm_fail(text), public.auth_tid(text), public.st_may_claim(public.students), public.fb_refire(), public.fb_claim(text),
  public.ai_claim(uuid, text, text, int)
  from public, anon, authenticated;
grant execute on function public.fb_claim(text), public.ai_claim(uuid, text, text, int), public.admin_unlock() to service_role;
revoke all on function public.teacher_ok(text), public.t_login(text, text), public.t_student(text, uuid, text),
  public.student_login2(text, text), public.student_join3(text, text, text),
  public.pay_request(uuid, text, int, text), public.pay_request_d(uuid, text, int, text, int) from public;
grant execute on function public.teacher_ok(text), public.t_login(text, text), public.t_student(text, uuid, text),
  public.student_login2(text, text), public.student_join3(text, text, text),
  public.pay_request(uuid, text, int, text), public.pay_request_d(uuid, text, int, text, int) to anon, authenticated;

-- read-only: accounts without a password (Telegram-only accounts are normal; the others must reset via Telegram
-- or get a new "reset PIN" from the admin, which gives them 24 hours to choose a password)
select count(*) filter (where tg_uid is not null) as tg_only_accounts,
       count(*) filter (where tg_uid is null and phone is not null) as no_password_with_phone,
       count(*) filter (where tg_uid is null and phone is null) as no_password_group_only
  from public.students where pin_hash is null;
