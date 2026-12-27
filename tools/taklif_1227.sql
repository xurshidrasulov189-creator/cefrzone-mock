-- taklif_1227.sql (2026-12-27, Islamov): "invite friends, get Premium" in the student bot. Idempotent. Runs inside tools/pending_all.sql.
--   5 counted friends = 3 days of Standard, 10 = 30 days of Standard, each gift once per person for ever.
--   inviter   anybody who has started the bot, also without an account: /taklif (t.me/<bot>?start=taklif, the card on the home page) → ref_mine: an own
--             link t.me/<bot>?startapp=d_<code>. The gift opens on the account of that Telegram; no account yet = it waits (ref_give at the next /taklif).
--   friend    the link opens the mini app at once → the bot function checks Telegram's signature → ref_open (the first link wins) → one-tap sign-up →
--             one exercise → the bot asks for the last step: the channel + the own Telegram number (ref_contact)
--   counting  cp-taklif every 2 minutes → ref_fire → bot {taklif: key} → ref_due → the bot asks for the last step or calls ref_count
--   admin     /aksiya in the bot (only the chat in app_tg) → ref_admin: numbers, on / off, the days again from today
-- A friend counts once and only when: the Telegram had no account before the link, the number is an Uzbek one (+998) that no older account and no other
-- friend has, the account was made after the link, one Reading / Listening / Writing exercise or Speaking mock was done in time, and the device was
-- not used by the inviter or by another counted friend.
-- OFF until the admin presses "Yoqish". Numbers: update public.ref_cfg set g1_n = 5, g1_d = 3, g2_n = 10, g2_d = 30, days = 14 where id = 1;
-- The phone number itself is not stored here, only its keyed fingerprint (to see that it is not used twice).

create table if not exists public.ref_cfg (
  id int primary key default 1 check (id = 1),
  is_on boolean not null default false,
  starts timestamptz, ends timestamptz,
  days int not null default 14 check (days between 1 and 90),
  g1_n int not null default 5 check (g1_n > 0), g1_d int not null default 3 check (g1_d between 1 and 31),
  g2_n int not null default 10 check (g2_n > g1_n), g2_d int not null default 30 check (g2_d between 1 and 31),
  salt text not null default encode(extensions.gen_random_bytes(16), 'hex')   -- key of the phone fingerprints, never leaves the database
);
insert into public.ref_cfg (id) values (1) on conflict (id) do nothing;
create table if not exists public.ref_codes (
  uid text primary key,                                                        -- the inviter's Telegram id
  code text not null unique,
  name text not null default '',                                               -- Telegram first name, shown to the friend when there is no account
  at timestamptz not null default now()
);
create table if not exists public.refs (
  uid text primary key,                                                        -- the friend's Telegram id
  inviter text not null references public.ref_codes(uid) on delete cascade,
  at timestamptz not null default now(),
  phone_h text unique,
  student_id uuid unique references public.students(id) on delete set null,    -- set when decided
  st text not null default 'wait' check (st in ('wait', 'ok', 'no')),
  why text,                                                                    -- st = 'no': phone | intl | dev
  asked_at timestamptz,                                                        -- the bot has written about the last step
  chk_at timestamptz,                                                          -- the last try that led to nothing
  done_at timestamptz
);
create index if not exists refs_inviter on public.refs (inviter, st);
create table if not exists public.ref_gifts (
  uid text not null, lvl int not null check (lvl in (1, 2)),
  student_id uuid references public.students(id) on delete set null,           -- the gift stays "given" after the account is deleted
  days int not null,
  until timestamptz not null,
  at timestamptz not null default now(),
  primary key (uid, lvl), unique (student_id, lvl)
);
-- every Telegram that has ever had an account: disconnecting it or deleting the account does not make it a "new friend" again
create table if not exists public.tg_seen (uid text primary key);
alter table public.tg_seen enable row level security;
revoke all on table public.tg_seen from public, anon, authenticated;
create or replace function public.tg_seen_keep() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if nullif(old.tg_uid, '') is not null and (tg_op = 'DELETE' or new.tg_uid is distinct from old.tg_uid) then insert into tg_seen values (old.tg_uid) on conflict do nothing; end if;
  if nullif(old.tg_chat, '') is not null and (tg_op = 'DELETE' or new.tg_chat is distinct from old.tg_chat) then insert into tg_seen values (old.tg_chat) on conflict do nothing; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists tg_seen_keep on public.students;
create trigger tg_seen_keep before update of tg_uid, tg_chat or delete on public.students for each row execute function public.tg_seen_keep();
alter table public.ref_cfg enable row level security;      -- no policies: only the functions below
alter table public.ref_codes enable row level security;
alter table public.refs enable row level security;
alter table public.ref_gifts enable row level security;
revoke all on table public.ref_cfg, public.ref_codes, public.refs, public.ref_gifts from public, anon, authenticated;

create or replace function public.ref_on() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select is_on and now() < ends from ref_cfg where id = 1), false);
$$;
create or replace function public.ref_hash(p_phone text) returns text
language sql stable security definer set search_path = public, extensions as $$ select encode(extensions.hmac(p_phone, salt, 'sha256'), 'hex') from ref_cfg where id = 1 $$;
-- the account of this Telegram (the one used last)
create or replace function public.ref_student(p_uid text) returns public.students
language sql stable security definer set search_path = public, extensions as $$
  select s.* from students s where p_uid <> '' and (s.tg_uid = p_uid or s.tg_chat = p_uid) order by s.last_seen desc nulls last, s.created_at desc limit 1;
$$;
create or replace function public.ref_first(p_name text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case when n = '' or n ~ '[./@:\\]' then 'Doʻstingiz' else n end from (select left(coalesce(split_part(nm_clean(p_name), ' ', 1), ''), 24) n) x;   -- no links in the bot's messages
$$;
-- the home page: is the promotion on (nothing personal)
create or replace function public.ref_site() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select case when ref_on() then (select jsonb_build_object('on', true, 'ends', ends, 'g1n', g1_n, 'g1d', g1_d, 'g2n', g2_n, 'g2d', g2_d, 'bot', (select bot from app_fb where id = 1))
    from ref_cfg where id = 1) else '{"on": false}'::jsonb end;
$$;

-- ---------- the gifts ----------
-- opens what this inviter has earned and not got yet. Answers {gift: days, until} | {need: true} (earned, but no account) | {}
create or replace function public.ref_give(p_uid text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c ref_cfg; s students; n int; l int; d int; g int; was boolean; earned boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext('taklif'));                           -- one at a time: counts, devices and gifts cannot race
  select * into c from ref_cfg where id = 1;
  select count(*) into n from refs where inviter = p_uid and st = 'ok';
  s := ref_student(p_uid);
  if s.id is not null then select * into s from students where id = s.id for update; end if;
  for l in 1..2 loop
    d := case l when 1 then c.g1_d else c.g2_d end;
    if n >= (case l when 1 then c.g1_n else c.g2_n end) and not exists (select 1 from ref_gifts where lvl = l and (uid = p_uid or student_id = s.id)) then
      if s.id is null then earned := true; continue; end if;
      was := coalesce(s.premium_until > now(), false);
      perform set_config('cp.tier', '1', true);                                -- Standard days: a higher plan that runs now goes first (prem_full_sync)
      update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = s.id returning * into s;
      perform set_config('cp.tier', '', true);
      insert into ref_gifts (uid, lvl, student_id, days, until) values (p_uid, l, s.id, d, s.premium_until);
      -- the "Premium ends in 3 days" message must not come the day after a 3-day gift
      if not was and d <= 3 then insert into renew_sent (student_id, until) values (s.id, s.premium_until) on conflict do nothing; end if;
      g := d;
    end if;
  end loop;
  if g is not null then return jsonb_build_object('gift', g, 'until', s.premium_until); end if;
  return case when earned then '{"need": true}'::jsonb else '{}'::jsonb end;
end $$;

-- ---------- the inviter: link and count ----------
create or replace function public.ref_mine(p_uid text, p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c ref_cfg; g jsonb;
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then raise exception 'bad user'; end if;
  g := ref_give(p_uid);                                                        -- also after the end: earned in time, the account came later
  if not ref_on() then return g || '{"off": true}'::jsonb; end if;
  select * into c from ref_cfg where id = 1;
  insert into ref_codes (uid, code, name) values (p_uid, encode(extensions.gen_random_bytes(5), 'hex'), left(nm_clean(p_name), 40))
    on conflict (uid) do update set name = excluded.name where ref_codes.name <> excluded.name;
  return g || jsonb_build_object('code', (select code from ref_codes where uid = p_uid), 'bot', (select bot from app_fb where id = 1), 'ends', c.ends,
    'acc', (ref_student(p_uid)).id is not null, 'g1n', c.g1_n, 'g1d', c.g1_d, 'g2n', c.g2_n, 'g2d', c.g2_d,
    'n', (select count(*) from refs where inviter = p_uid and st = 'ok'), 'wait', (select count(*) from refs where inviter = p_uid and st = 'wait'),
    'no', (select count(*) from refs where inviter = p_uid and st = 'no'));
end $$;

-- ---------- the friend ----------
-- the account the friend made after the link, once it has one exercise done in time
create or replace function public.ref_acc(r public.refs) returns uuid
language sql stable security definer set search_path = public, extensions as $$
  with i as materialized (select (ref_student(r.inviter)).id)                 -- once, not for every student
  select s.id from students s, ref_cfg c
   where c.id = 1 and s.created_at >= r.at and s.id is distinct from (select id from i)
     and (s.tg_uid = r.uid or s.tg_chat = r.uid or (r.phone_h is not null and encode(extensions.hmac(s.phone, c.salt, 'sha256'), 'hex') = r.phone_h))
     and not exists (select 1 from refs o where o.student_id = s.id)
     and exists (select 1 from activity a where a.student_id = s.id and a.kind in ('reading', 'listening', 'writing', 'mock') and a.created_at between r.at and c.ends)
   order by s.created_at limit 1;
$$;
-- st: off | old (already a student, or already decided) | wait: ph = the number is still needed, ex = the exercise is done, by = who invited
create or replace function public.ref_me(p_uid text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select case when not ref_on() then '{"st": "off"}'::jsonb when r.st <> 'wait' then '{"st": "old"}'::jsonb
    else jsonb_build_object('st', 'wait', 'ph', r.phone_h is null, 'ex', ref_acc(r) is not null,
      'by', ref_first(coalesce((ref_student(r.inviter)).name, (select name from ref_codes where uid = r.inviter)))) end from refs r where r.uid = p_uid), '{"st": "off"}'::jsonb);
$$;
-- also: bad (unknown link) | self
create or replace function public.ref_open(p_uid text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v text;
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then raise exception 'bad user'; end if;
  if not ref_on() then return '{"st": "off"}'::jsonb; end if;
  select uid into v from ref_codes where code = p_code;
  if v is null then return '{"st": "bad"}'::jsonb; end if;
  if v = p_uid then return '{"st": "self"}'::jsonb; end if;
  if not exists (select 1 from refs where uid = p_uid) then
    if (ref_student(p_uid)).id is not null or exists (select 1 from tg_seen where uid = p_uid) then return '{"st": "old"}'::jsonb; end if;
    insert into refs (uid, inviter) values (p_uid, v) on conflict (uid) do nothing;
  end if;
  return ref_me(p_uid);
end $$;
-- the friend's own Telegram number (the bot has checked that it is their own). null = no invitation waits for a number
create or replace function public.ref_contact(p_uid text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r refs; ph text := pw_norm(p_phone); w text;
begin
  if not ref_on() then return null; end if;
  select * into r from refs where uid = p_uid and st = 'wait' for update;
  if r.uid is null then return null; end if;
  if r.phone_h is not null then return '{"ok": true}'::jsonb; end if;
  if ph !~ '^998[0-9]{9}$' then w := 'intl';
  elsif exists (select 1 from students where phone = ph and created_at < r.at) or exists (select 1 from refs where phone_h = ref_hash(ph)) then w := 'phone'; end if;
  if w is null then
    begin update refs set phone_h = ref_hash(ph) where uid = r.uid; return '{"ok": true}'::jsonb;
    exception when unique_violation then w := 'phone'; end;
  end if;
  update refs set st = 'no', why = w, done_at = now() where uid = r.uid;
  return jsonb_build_object('ok', false, 'why', w);
end $$;

-- ---------- counting ----------
-- the exercise is done. Never asked for the last step: now (a message that did not go out: again after 6 hours). Asked and the number has come: every
-- 15 minutes (the friend is not in the channel yet). Asked and no number: the friend's own button goes on, nothing to do here.
create or replace function public.ref_cands() returns setof public.refs
language sql stable security definer set search_path = public, extensions as $$
  select r.* from refs r, ref_cfg c where c.id = 1 and c.is_on and now() < c.ends + interval '1 hour'      -- the last exercises of the last minutes
     and r.st = 'wait' and (r.asked_at is null or r.phone_h is not null)
     and (r.chk_at is null or r.chk_at < now() - case when r.phone_h is null then interval '6 hours' else interval '15 minutes' end)
     and ref_acc(r) is not null
   order by r.at limit 40;
$$;
create or replace function public.ref_due(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform grow_key_ok(p_key);
  return (select coalesce(jsonb_agg(jsonb_build_object('uid', uid, 'ph', phone_h is null, 'asked', asked_at is not null)), '[]'::jsonb) from ref_cands());
end $$;
create or replace function public.ref_asked(p_uid text, p_ok boolean) returns void
language sql security definer set search_path = public, extensions as $$
  update refs set asked_at = case when p_ok then now() else asked_at end, chk_at = now() where uid = p_uid and st = 'wait';
$$;
-- the bot has just seen this friend in the channel. Answers what to write to the inviter, or null (not counted)
create or replace function public.ref_count(p_uid text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r refs; c ref_cfg; v uuid; i uuid;
begin
  select * into c from ref_cfg where id = 1;
  if not c.is_on or now() >= c.ends + interval '1 hour' then return null; end if;
  perform pg_advisory_xact_lock(hashtext('taklif'));
  select * into r from refs where uid = p_uid and st = 'wait' and phone_h is not null for update;
  if r.uid is null then return null; end if;
  v := ref_acc(r);
  if v is null then return null; end if;
  i := (ref_student(r.inviter)).id;
  if exists (select 1 from visits a join visits b on b.dev = a.dev
              where a.sid = v and b.sid <> v and (b.sid = i or b.sid in (select o.student_id from refs o where o.st = 'ok'))) then
    update refs set st = 'no', why = 'dev', student_id = v, done_at = now() where uid = r.uid;
    return null;
  end if;
  update refs set st = 'ok', student_id = v, done_at = now() where uid = r.uid;
  return ref_give(r.inviter) || jsonb_build_object('chat', r.inviter, 'name', ref_first((select name from students where id = v)),
    'n', (select count(*) from refs where inviter = r.inviter and st = 'ok'), 'g1n', c.g1_n, 'g1d', c.g1_d, 'g2n', c.g2_n, 'g2d', c.g2_d);
end $$;
create or replace function public.ref_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from ref_cands()) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('taklif', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-taklif';
select cron.schedule('cp-taklif', '*/2 * * * *', 'select public.ref_fire()');

-- ---------- the admin, in the bot: null = not the admin ----------
-- p_act: '' only look | on | off | again (the days start again from today). The last day ends at midnight in Tashkent.
create or replace function public.ref_admin(p_chat text, p_act text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c ref_cfg;
begin
  if p_chat is null or p_chat <> coalesce((select nullif(chat, '') from app_tg where id = 1), '-') then return null; end if;
  if (p_act = 'on' and not ref_on()) or (p_act = 'again' and ref_on()) then
    update ref_cfg set is_on = true, starts = now(), ends = (tz_date() + days)::timestamp at time zone 'Asia/Tashkent' where id = 1;
  elsif p_act = 'off' then update ref_cfg set is_on = false where id = 1; end if;
  select * into c from ref_cfg where id = 1;
  return jsonb_build_object('on', ref_on(), 'ends', c.ends, 'days', c.days,
    'inv', (select count(*) from ref_codes), 'open', (select count(*) from refs), 'ok', (select count(*) from refs where st = 'ok'),
    'wait', (select count(*) from refs where st = 'wait'), 'no', (select count(*) from refs where st = 'no'),
    'g1', (select count(*) from ref_gifts where lvl = 1), 'g2', (select count(*) from ref_gifts where lvl = 2), 'g1n', c.g1_n, 'g2n', c.g2_n,
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', ref_first(coalesce((ref_student(z.inviter)).name, (select name from ref_codes where uid = z.inviter))), 'n', z.n) order by z.n desc), '[]'::jsonb)
              from (select inviter, count(*) n from refs where st = 'ok' group by 1 order by 2 desc limit 5) z));
end $$;

revoke all on function public.ref_on(), public.ref_hash(text), public.ref_student(text), public.ref_first(text), public.ref_acc(public.refs), public.ref_cands(), public.ref_fire(),
  public.ref_give(text), public.ref_mine(text, text), public.ref_open(text, text), public.ref_me(text), public.ref_contact(text, text), public.ref_due(text), public.ref_asked(text, boolean),
  public.ref_count(text), public.ref_admin(text, text), public.ref_site(), public.tg_seen_keep() from public, anon, authenticated;
grant execute on function public.ref_mine(text, text), public.ref_open(text, text), public.ref_me(text), public.ref_contact(text, text), public.ref_due(text), public.ref_asked(text, boolean),
  public.ref_count(text), public.ref_admin(text, text) to service_role;
grant execute on function public.ref_site() to anon, authenticated, service_role;

select to_regprocedure('public.ref_count(text)') is not null and (select count(*) = 1 from cron.job where jobname = 'cp-taklif')
  and not has_function_privilege('anon', 'public.ref_count(text)', 'execute') and not has_table_privilege('anon', 'public.refs', 'select') as taklif_ready;
