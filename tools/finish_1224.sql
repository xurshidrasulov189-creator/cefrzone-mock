-- CEFRprep finish_1224 (2026-12-24): the last points of the 2026-12-24 examination. Part of tools/pending_all.sql (the LAST file, after
-- exam_fix_1224.sql). Safe to run any number of times. Student log-in / PIN functions are not touched.
--
-- 1. Admin session. The site used to keep the admin password in the browser and send it with every call. Now admin_login(password) gives a random
--    token ("a:" + 48 hex, 12 hours; only its hash is stored) and teacher_ok() accepts it in place of the password, so every admin function works
--    as before, also the bots (hw_auth). Tries stay limited by adm_blocked / adm_fail. Tokens end on admin_logout(), after 12 hours and at
--    every password change. The password itself still works (old open pages, SQL Editor). Teacher tokens ("t:...") are not changed.
-- 2. Keys of the paid articles and grammar lessons. Every one has its own key = sha256(master || ':' || id), so a Standard or Pro student
--    gets only the ones the plan opens (plan_use counts them as before), and a centre-group student the ones of the given lessons.
--    The two master keys are NOT in this file and not in the repo: they are in the owner's file with the keys. Until they are in prem_keys the
--    answer is null and the site reads the old open files.

do $$ begin
  if to_regprocedure('public.attempt_clean(text, jsonb)') is null or to_regprocedure('public.plan_use(uuid, text, text, text)') is null then
    raise exception 'Avval pending_all.sql ni toʻliq ishga tushiring (exam_fix_1224 topilmadi)'; end if;
end $$;

-- ---------- 1. admin session ----------
create table if not exists public.admin_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires timestamptz not null                       -- log out / new password = now(); the row stays a week, so an old open page is not counted as guessing
);
alter table public.admin_sessions enable row level security;       -- no policies: only the functions below
revoke all on table public.admin_sessions from public, anon, authenticated;

-- fix_1214b version + the token
create or replace function public.teacher_ok(pw text) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare h text; x timestamptz;
begin
  if coalesce(pw, '') = '' then return false; end if;
  if pw ~ '^a:[0-9a-f]{48}$' then
    select expires into x from admin_sessions where token_hash = encode(extensions.digest(pw, 'sha256'), 'hex');
    if x is not null then return x > now(); end if;
  end if;
  if adm_blocked() then return false; end if;
  select pw_hash into h from app_secret where id = 1;
  if h is not null and h = extensions.crypt(pw, h) then return true; end if;
  perform adm_fail('admin');
  return false;
end $$;

-- {token, until}; null = wrong password (or too many tries). Never raises for a wrong one, so the failed try stays written.
create or replace function public.admin_login(p_pw text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare tok text; u timestamptz := now() + interval '12 hours';
begin
  if coalesce(p_pw, '') ~ '^[at]:[0-9a-f]{48}$' or not teacher_ok(p_pw) then return null; end if;   -- a token cannot make a new token
  delete from admin_sessions where expires < now() - interval '7 days';
  tok := 'a:' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into admin_sessions (token_hash, expires) values (encode(extensions.digest(tok, 'sha256'), 'hex'), u);
  update admin_sessions set expires = now() where expires > now() and token_hash not in (select token_hash from admin_sessions order by created_at desc, expires desc limit 20);
  return jsonb_build_object('token', tok, 'until', u);
end $$;

create or replace function public.admin_logout(pw text) returns boolean
language sql volatile security definer set search_path = public, extensions as $$
  update admin_sessions set expires = now() where token_hash = encode(extensions.digest(pw, 'sha256'), 'hex') and expires > now();
  select true;
$$;

-- a new password ends every admin session, whatever changed it (the site or the SQL Editor)
create or replace function public.admin_pw_changed() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  update admin_sessions set expires = now() where expires > now();
  return new;
end $$;
drop trigger if exists admin_pw_changed on public.app_secret;
create trigger admin_pw_changed after update of pw_hash on public.app_secret for each row
  when (new.pw_hash is distinct from old.pw_hash) execute function public.admin_pw_changed();

-- teachers_setup version + the admin types the current password (a token is not enough: a borrowed session cannot take the panel over)
create or replace function public.change_pw(pw text, new_pw text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid;
begin
  if pw ~ '^a:[0-9a-f]{48}$' then raise exception 'current password needed'; end if;     -- admin_sessions
  t := auth_tid(pw);
  if new_pw is null or length(new_pw) < 4 then raise exception 'too short'; end if;
  if t is null then
    if new_pw ~ '^[at]:' then raise exception 'bad input'; end if;                       -- looks like a token
    update app_secret set pw_hash = extensions.crypt(new_pw, extensions.gen_salt('bf')) where id = 1;
  else
    if length(new_pw) < 6 then raise exception 'password: at least 6 characters'; end if;
    update teachers set pw_hash = extensions.crypt(new_pw, extensions.gen_salt('bf')) where id = t;
  end if;
  return true;
end $$;

-- ---------- 2. keys of the paid articles and grammar lessons ----------
-- p_what = 'art:b1-07' | 'gr:g04'. null = the master key is not in the database yet
create or replace function public.content_key(p_what text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select encode(sha256(convert_to(k || ':' || split_part(p_what, ':', 2), 'utf8')), 'base64')
    from prem_keys where what = case split_part(p_what, ':', 1) when 'art' then 'articles' when 'gr' then 'grammar' end;
$$;

-- tiers_1223 version + 'art:...' and 'gr:...'
create or replace function public.prem_key(p_sid uuid, p_pin text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students; l int; v_item text;
begin
  s := st_check(p_sid, p_pin);
  if p_what ~ '^(art:(b1|b2|c1)-[0-9]{2}|gr:g[0-9]{2})$' then
    v_item := split_part(p_what, ':', 2);
    -- the article or lesson of a homework lesson that was given to this student: no Premium needed, not counted
    if not exists (select 1 from hw_mine(s.id) m join hw_groups g on g.id = m.group_id join hw_syllabus sy on sy.level = g.level and sy.n = m.n
                    where g.active and sy.d ->> split_part(p_what, ':', 1) = v_item) then
      perform plan_use(p_sid, p_pin, split_part(p_what, ':', 1), v_item);                -- 'premium required' or 'plan limit'
    end if;
    return content_key(p_what);
  end if;
  if p_what in ('articles', 'grammar') then raise exception 'bad input'; end if;         -- the master keys never leave the server
  if not rd_premium(s) and not (p_what = 'bank' and coalesce((select free_topics from app_pay where id = 1), 5) > 5) then
    raise exception 'premium required';
  end if;
  l := rd_lim(s);
  if p_what in ('writing_a', 'bank_a') then
    return (select encode(sha256(convert_to(k || ':a20', 'utf8')), 'base64') from prem_keys where what = left(p_what, -2));
  end if;
  if p_what = 'writing_b' then                                                -- tests 4-50 for Pro
    if l < 50 then raise exception 'plan limit'; end if;
    return (select encode(sha256(convert_to(k || ':b50', 'utf8')), 'base64') from prem_keys where what = 'writing');
  end if;
  if p_what = 'writing' and l is not null then raise exception 'plan limit'; end if;
  if p_what = 'bank' and l < 30 and coalesce((select free_topics from app_pay where id = 1), 5) <= 5 then raise exception 'plan limit'; end if;   -- 30 topics
  return (select k from prem_keys where what = p_what);
end $$;

-- fix_1214b version + 'art:...' and 'gr:...' (admin only, not teachers)
create or replace function public.t_prem_key(pw text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if coalesce(pw, '') like 't:%' or not teacher_ok(pw) then raise exception 'wrong password'; end if;
  if p_what ~ '^(art:(b1|b2|c1)-[0-9]{2}|gr:g[0-9]{2})$' then return content_key(p_what); end if;
  if p_what in ('articles', 'grammar') then raise exception 'bad input'; end if;
  return (select k from prem_keys where what = p_what);
end $$;

-- a 12-hour admin token cannot make a teacher account with its own longer login: that needs the password itself
create or replace function public.a_teacher_save(pw text, p_id uuid, p_name text, p_login text, p_pw text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare i uuid; l text := lower(trim(p_login));
begin
  perform admin_only(pw);
  if pw like 'a:%' then raise exception 'password required'; end if;
  if length(trim(p_name)) < 2 then raise exception 'bad name'; end if;
  if l !~ '^[a-z0-9._-]{3,30}$' then raise exception 'login: 3-30 letters or digits, no spaces'; end if;
  if exists (select 1 from teachers where login = l and id is distinct from p_id) then raise exception 'this login is taken'; end if;
  if p_id is null then
    if length(coalesce(p_pw, '')) < 6 then raise exception 'password: at least 6 characters'; end if;
    insert into teachers (name, login, pw_hash) values (trim(p_name), l, extensions.crypt(p_pw, extensions.gen_salt('bf'))) returning id into i;
  else
    update teachers set name = trim(p_name), login = l where id = p_id returning id into i;
    if i is null then raise exception 'no such teacher'; end if;
    if coalesce(p_pw, '') <> '' then
      if length(p_pw) < 6 then raise exception 'password: at least 6 characters'; end if;
      update teachers set pw_hash = extensions.crypt(p_pw, extensions.gen_salt('bf')) where id = i;
      delete from teacher_sessions where teacher_id = i;   -- old logins stop working
    end if;
  end if;
  return i;
end $$;

-- hw_practice version + only lessons given to this student (not cancelled ones, not those before the day of joining)
create or replace function public.hw_rl_key(p_sid uuid, p_pin text, p_sec text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_sec not in ('r', 'l') then raise exception 'bad section'; end if;
  if not exists (select 1 from hw_mine(s.id) m
                   join hw_groups g on g.id = m.group_id
                   join hw_syllabus sy on sy.level = g.level and sy.n = m.n
                  where g.active
                    and case when trim(sy.d -> (case when p_sec = 'r' then 'rd' else 'ls' end) ->> 't') ~ '^\d{1,4}$'
                             then trim(sy.d -> (case when p_sec = 'r' then 'rd' else 'ls' end) ->> 't')::int = p_test else false end) then
    raise exception 'premium required';
  end if;
  if p_sec = 'r' then return (select k from reading_keys where test_no = p_test); end if;
  return (select k from listening_keys where test_no = p_test);
end $$;

revoke all on function public.admin_pw_changed(), public.content_key(text) from public, anon, authenticated;
revoke all on function public.teacher_ok(text), public.admin_login(text), public.admin_logout(text), public.change_pw(text, text),
  public.prem_key(uuid, text, text), public.t_prem_key(text, text) from public;
grant execute on function public.teacher_ok(text), public.admin_login(text), public.admin_logout(text), public.change_pw(text, text),
  public.prem_key(uuid, text, text), public.t_prem_key(text, text) to anon, authenticated;

-- ---------- 3. centre groups buy Premium like everybody (Islamov 2026-12-24) ----------
-- A group code no longer opens Premium. Premium that was paid for or given by days stays; homework stays open (hw_rl_key, hw_mine).
alter table public.app_pay alter column group_free set default false;
update public.app_pay set group_free = false where id = 1 and group_free is distinct from false;

select 'ok: finish_1224' as result;
