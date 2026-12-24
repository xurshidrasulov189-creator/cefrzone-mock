-- =====================================================================
-- friends_1224.sql (2026-12-24): friends, sarcastic calls through the bot, squads of 4 (stage 2 of "Reyting, titullar, doʻstlar").
-- Idempotent. Part of tools/pending_all.sql (run that file, not this one). Site: brand/friends.js. Bot: student-bot {fcall}.
--
--   friend_me      the student's own invite code and "nobody may call me" switch
--   friends        one row per pair: wait (request) | ok | no (declined) | del (removed). After no / del person a cannot come back by
--                  a request or an old link (and is not told); only b can open the friendship again
--   friend_blocks  who blocked whom
--   friend_calls   one call per pair and day; the text is made HERE from fixed templates, students never type it
--   squads, squad_members (one squad per student, 4 at most), squad_inv, squad_chests (weekly chest, once per student and week)
--
-- Rules: a call only between friends, 08:00–22:00, once a day per friend, only when the friend has not practised today,
-- at most 3 calls a day to one student; texts tease laziness, never a score or a person. No prizes for inviting.
-- Other students are shown by first name + initial and a per-viewer handle; ids and phones never leave the database.
-- Uses rank_1224.sql (rank_worn, rank_xp, rank_group) and duel_name.
-- =====================================================================

create table if not exists public.friend_me (
  student_id uuid primary key references public.students(id) on delete cascade,
  code text not null unique,
  nocall boolean not null default false
);
create table if not exists public.friends (
  a uuid not null references public.students(id) on delete cascade,   -- who asked
  b uuid not null references public.students(id) on delete cascade,
  st text not null check (st in ('wait', 'ok', 'no', 'del')),
  at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create unique index if not exists friends_pair on public.friends (least(a, b), greatest(a, b));
create index if not exists friends_b on public.friends (b);
create table if not exists public.friend_blocks (
  who uuid not null references public.students(id) on delete cascade,
  whom uuid not null references public.students(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (who, whom)
);
create table if not exists public.friend_calls (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.students(id) on delete cascade,   -- who calls
  b uuid not null references public.students(id) on delete cascade,
  day date not null,
  tpl text not null,
  txt text not null,
  st text not null default 'new' check (st in ('new', 'sent', 'later', 'done', 'fail')),   -- the Telegram message
  later_at timestamptz,
  closed boolean not null default false,                               -- the friend closed it on the site
  at timestamptz not null default now(),
  unique (a, b, day)
);
create index if not exists friend_calls_b on public.friend_calls (b, day);
create table if not exists public.squads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner uuid references public.students(id) on delete set null,   -- account deleted: the oldest member becomes the owner
  at timestamptz not null default now()
);
create table if not exists public.squad_members (
  student_id uuid primary key references public.students(id) on delete cascade,
  squad_id uuid not null references public.squads(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists squad_members_s on public.squad_members (squad_id);
create table if not exists public.squad_inv (
  squad_id uuid not null references public.squads(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  by_id uuid not null references public.students(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (squad_id, student_id)
);
create table if not exists public.squad_chests (
  student_id uuid not null references public.students(id) on delete cascade,
  week date not null,
  squad_id uuid,
  at timestamptz not null default now(),
  primary key (student_id, week)
);
do $$ declare t text; begin
  foreach t in array array['friend_me', 'friends', 'friend_blocks', 'friend_calls', 'squads', 'squad_members', 'squad_inv', 'squad_chests'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------- helpers (not callable from the web) ----------
create or replace function public.friend_ids(p_sid uuid) returns setof uuid
language sql stable security definer set search_path = public, extensions as $$
  select case when a = p_sid then b else a end from friends where st = 'ok' and (a = p_sid or b = p_sid)
$$;

create or replace function public.friend_is(p uuid, q uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from friends where st = 'ok' and (a = p and b = q or a = q and b = p))
$$;

-- the handle under which p_me sees another student (different for every viewer, says nothing about the id)
create or replace function public.friend_h(p_me uuid, p_x uuid) returns text
language sql immutable as $$ select left(md5(p_me::text || '/fr/' || p_x::text), 20) $$;

-- handle -> student, only among people p_me may see: friends, requests, group mates, the own squad and the squad that invited
create or replace function public.friend_find(p_me uuid, p_h text) returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select x from (
    select case when a = p_me then b else a end x from friends where a = p_me or b = p_me
    union select unnest(sids) from rank_group(p_me)
    union select m2.student_id from squad_members m join squad_members m2 on m2.squad_id = m.squad_id where m.student_id = p_me
  ) z where x <> p_me and friend_h(p_me, x) = p_h limit 1
$$;

create or replace function public.friend_code(p_sid uuid, p_new boolean default false) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c text; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if not p_new then select code into c from friend_me where student_id = p_sid; if c is not null then return c; end if; end if;
  for i in 1 .. 8 loop
    b := gen_random_bytes(8);
    select string_agg(substr(abc, get_byte(b, k) % 31 + 1, 1), '') into c from generate_series(0, 7) k;
    begin
      insert into friend_me (student_id, code) values (p_sid, c) on conflict (student_id) do update set code = case when p_new then excluded.code else friend_me.code end returning code into c;
      return c;
    exception when unique_violation then null; end;
  end loop;
  raise exception 'try again';
end $$;

-- exercises of one student between two moments: different Reading / Listening parts or tests, Writing texts, Speaking topics
create or replace function public.squad_did(p_sid uuid, p_from timestamptz, p_to timestamptz) returns int
language sql stable security definer set search_path = public, extensions as $$
  select ((select count(distinct (test_no, mode, part)) from reading_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to and total >= 5)
        + (select count(distinct (test_no, mode, part)) from listening_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to and total >= 5)
        + (select count(*) from writing_attempts where student_id = p_sid and created_at >= p_from and created_at < p_to)
        + (select count(distinct ref) from activity where student_id = p_sid and created_at >= p_from and created_at < p_to and kind in ('topic', 'mock')))::int
$$;

-- days since the last exercise (0 = today, null = never)
create or replace function public.friend_gap(p_sid uuid) returns int
language sql stable security definer set search_path = public, extensions as $$
  select (tz_date() - max((created_at at time zone 'Asia/Tashkent')::date))::int from activity where student_id = p_sid and kind <> 'carry'
$$;

-- one person as another student sees them
create or replace function public.friend_card(p_me uuid, p_x uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('h', friend_h(p_me, s.id), 'nm', duel_name(s.id), 'x', rank_xp(s.id), 't', rank_worn(s.id), 's', f.strong,
    'on', coalesce(s.last_seen > now() - interval '5 minutes', false) and not coalesce(f.hide, false))
  from students s left join rank_prefs f on f.student_id = s.id where s.id = p_x
$$;

create or replace function public.friend_first(p_sid uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(nullif(left(regexp_replace(split_part(btrim(name), ' ', 1), '[^[:alpha:]''ʻʼ’`-]', '', 'g'), 20), ''), 'Doʻstingiz') from students where id = p_sid
$$;

-- the nine texts of one call. y = soft, s = sarcasm, q = strong sarcasm. Only true facts are used.
create or replace function public.friend_texts(p_a uuid, p_b uuid) returns table (tpl text, txt text)
language plpgsql stable security definer set search_path = public, extensions as $$
declare an text := friend_first(p_a); n int := squad_did(p_a, tz_today(), now()); g int := friend_gap(p_b);
begin
  return query values
    ('y1', an || ' seni mashqqa chaqiryapti. Bitta part, 10 daqiqa. Birga boshlaymizmi? 🙂'),
    ('y2', an || ' seni sogʻinibdi. Reading ham sogʻinibdi, lekin u aytishga uyalyapti 🙂'),
    ('y3', case when n > 0 then an || ' bugun ' || n || ' ta mashq ishladi. Yonidagi joy hali boʻsh, seni kutyapti 🙌'
                else an || ' sherik qidiryapti. Roʻyxatda bitta nomzod bor: sen 🙌' end),
    ('s1', case when n > 0 then an || ' bugun ' || n || ' ta mashq ishlab boʻldi. Sen esa hali ham “ertaga boshlayman”damisan? 😏'
                else '“Ertaga boshlayman” degan eding. Taqvimga qaradik: oʻsha ertaga allaqachon kecha boʻlibdi 😏' end),
    ('s2', 'Divan seni faxriy aʼzolikka qabul qildi. Bitta Reading ishlab, arizangni qaytarib ol 😴'),
    ('s3', 'Telefon qoʻlingda, internet bor, bahona ham tayyor. Faqat test yetishmayapti 👏'),
    ('q1', case when g >= 2 then g || ' kundan beri mashqda yoʻqsan. Qidiruv eʼlon qildik: oxirgi marta lentani aylantirib turganingda koʻrishgan 🔎'
                else 'Bugun mashqda koʻrinmading. Qidiruv eʼlon qildik: oxirgi marta lentani aylantirib turganingda koʻrishgan 🔎' end),
    ('q2', 'Imtihon kayfiyating kelishini kutmaydi. Rostini aytsak, u seni umuman kutmaydi 💀'),
    ('q3', 'Bahona topish boʻyicha darajang C1. Endi ingliz tilini ham oʻsha yerga olib chiqamizmi? 🎓');
end $$;

-- may a call b now? null = yes, else the reason
create or replace function public.friend_why(p_a uuid, p_b uuid) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare h int := extract(hour from now() at time zone 'Asia/Tashkent');
begin
  if not friend_is(p_a, p_b) then return 'not friends'; end if;
  if exists (select 1 from friend_calls where a = p_a and b = p_b and day = tz_date()) then return 'called'; end if;
  if friend_gap(p_b) = 0 then return 'done'; end if;
  if exists (select 1 from friend_me where student_id = p_b and nocall) then return 'off'; end if;
  if (select count(*) from friend_calls where b = p_b and day = tz_date()) >= 3 then return 'many'; end if;
  if h < 8 or h >= 22 then return 'night'; end if;
  return null;
end $$;

create or replace function public.friend_send(p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(url := (select fn_url from app_fb where id = 1), body := jsonb_build_object('fcall', p_id),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
exception when others then null;   -- the call still waits for the friend on the site
end $$;

-- takes one member out; the oldest one left becomes the owner, an empty squad disappears
create or replace function public.squad_out(p_q uuid, p_x uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from squad_members where student_id = p_x and squad_id = p_q;
  delete from squad_inv where squad_id = p_q and by_id = p_x;
  if not exists (select 1 from squad_members where squad_id = p_q) then delete from squads where id = p_q;
  else update squads set owner = (select student_id from squad_members where squad_id = p_q order by at, student_id limit 1) where id = p_q and owner = p_x; end if;
end $$;

-- a member of the squad and p_x have blocked one another (either way)
create or replace function public.squad_bad(p_q uuid, p_x uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from squad_members m join friend_blocks b on b.who = m.student_id and b.whom = p_x or b.who = p_x and b.whom = m.student_id where m.squad_id = p_q)
$$;

-- ---------- friends ----------
create or replace function public.friend_list(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return jsonb_build_object('code', friend_code(s.id), 'nocall', coalesce((select nocall from friend_me where student_id = s.id), false),
    'tg', nullif(s.tg_chat, '') is not null,
    'list', coalesce((select jsonb_agg(friend_card(s.id, x) || jsonb_build_object('nw', exists (select 1 from friends f where f.a = s.id and f.b = x and f.at > now() - interval '2 days'), 'gap', friend_gap(x), 'n', squad_did(x, tz_today(), now()), 'wk', squad_did(x, week_start(), now()),
        'why', friend_why(s.id, x),
        'came', exists (select 1 from friend_calls c join activity v on v.student_id = c.b and v.created_at > c.at and v.kind <> 'carry' where c.a = s.id and c.b = x and c.day = tz_date())))
      from friend_ids(s.id) x), '[]'::jsonb),
    'ask', coalesce((select jsonb_agg(friend_card(s.id, f.a) order by f.at desc) from friends f where f.b = s.id and f.st = 'wait'), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(friend_card(s.id, f.b) order by f.at desc) from friends f where f.a = s.id and f.st in ('wait', 'no')), '[]'::jsonb),
    'mates', coalesce((select jsonb_agg(friend_card(s.id, m.x)) from (select distinct x from rank_group(s.id) g, unnest(g.sids) x
        where x <> s.id and exists (select 1 from students t where t.id = x)
          and not exists (select 1 from friends f where f.a = s.id and f.b = x and f.st <> 'del' or f.a = x and f.b = s.id and f.st in ('wait', 'ok'))
          and not exists (select 1 from friend_blocks k where k.who = x and k.whom = s.id or k.who = s.id and k.whom = x) limit 40) m), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(friend_card(s.id, c.a) || jsonb_build_object('id', c.id, 'txt', c.txt) order by c.at desc) from friend_calls c
        where c.b = s.id and not c.closed and c.at > now() - interval '24 hours' and friend_is(c.a, c.b)
          and not exists (select 1 from activity v where v.student_id = s.id and v.created_at > c.at and v.kind <> 'carry')), '[]'::jsonb),
    'squads', coalesce((select jsonb_agg(friend_card(s.id, i.by_id) || jsonb_build_object('q', q.id, 'sq', q.name) order by i.at desc) from squad_inv i join squads q on q.id = i.squad_id
        where i.student_id = s.id and friend_is(i.by_id, s.id)), '[]'::jsonb));
end $$;

-- new requests, calls, squad invitations and unread chats (the number on the home page)
create or replace function public.friend_new(p_sid uuid) returns int
language plpgsql stable security definer set search_path = public, extensions as $$
declare n int;
begin
  select (select count(*) from friends where b = p_sid and st = 'wait')
       + (select count(*) from squad_inv i where i.student_id = p_sid and friend_is(i.by_id, p_sid))
       + (select count(*) from friend_calls c where c.b = p_sid and not c.closed and c.at > now() - interval '24 hours' and friend_is(c.a, c.b)
            and not exists (select 1 from activity v where v.student_id = p_sid and v.created_at > c.at and v.kind <> 'carry')) into n;
  if to_regprocedure('public.chat_new(uuid)') is not null then n := n + chat_new(p_sid); end if;   -- chat_1224.sql
  return n;
end $$;

-- who is behind an invitation code
create or replace function public.friend_peek(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid;
begin
  s := st_check(p_sid, p_pin);
  if rate_add('frp:' || s.id, 3600, 1) > 60 then raise exception 'too many'; end if;
  select student_id into x from friend_me where code = upper(btrim(coalesce(p_code, '')));
  if x is null or exists (select 1 from friend_blocks where who = x and whom = s.id) then raise exception 'no code'; end if;
  if x = s.id then return jsonb_build_object('me', true); end if;
  return friend_card(s.id, x) || jsonb_build_object('fr', friend_is(s.id, x)) || case when friend_is(s.id, x) then '{}' else '{"on": false}' end::jsonb;
end $$;

-- p_d: {"code": "ABCD2345"}  the owner of the code shared it, so they are friends at once
--      {"ask": h}  request to a group mate · {"yes": h} · {"no": h} · {"del": h} · {"block": h}
--      {"nocall": bool} · {"newcode": true} · {"seen": call id}
create or replace function public.friend_do(p_sid uuid, p_pin text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; k text; f friends; sq uuid; own boolean;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 300 then raise exception 'bad input'; end if;
  if rate_add('frd:' || s.id, 3600, 1) > 200 then raise exception 'too many'; end if;
  if jsonb_typeof(p_d -> 'nocall') = 'boolean' then
    perform friend_code(s.id);
    update friend_me set nocall = (p_d ->> 'nocall')::boolean where student_id = s.id;
    return jsonb_build_object('ok', true);
  end if;
  if p_d ? 'newcode' then return jsonb_build_object('ok', true, 'code', friend_code(s.id, true)); end if;
  if p_d ? 'seen' then
    update friend_calls set closed = true where b = s.id and id::text = p_d ->> 'seen';
    return jsonb_build_object('ok', true);
  end if;
  select e into k from jsonb_object_keys(p_d) e where e in ('code', 'ask', 'yes', 'no', 'del', 'block') limit 1;
  if k is null then raise exception 'bad input'; end if;
  if k = 'code' then
    if rate_add('frp:' || s.id, 3600, 1) > 60 then raise exception 'too many'; end if;
    select student_id into x from friend_me where code = upper(btrim(p_d ->> 'code'));
    if x is null or exists (select 1 from friend_blocks where who = x and whom = s.id) then raise exception 'no code'; end if;
  else
    x := friend_find(s.id, p_d ->> k);
    if x is null then raise exception 'not found'; end if;
  end if;
  if x = s.id then raise exception 'own code'; end if;
  perform pg_advisory_xact_lock(hashtext('fr' || least(s.id, x)::text)), pg_advisory_xact_lock(hashtext('fr' || greatest(s.id, x)::text));
  if k = 'code' and exists (select 1 from friend_blocks where who = x and whom = s.id) then raise exception 'no code'; end if;   -- blocked while waiting for the lock
  select * into f from friends where a = s.id and b = x or a = x and b = s.id;
  if k in ('code', 'ask', 'yes') then
    if f.st = 'ok' then return jsonb_build_object('ok', true, 'fr', true); end if;
    if k = 'yes' and (f.a is distinct from x or f.st <> 'wait') then raise exception 'not found'; end if;
    if k = 'ask' then
      if exists (select 1 from friend_blocks where who = x and whom = s.id) then return jsonb_build_object('ok', true); end if;   -- not told
      if f.a is null and (select count(*) from friends where a = s.id and st = 'wait') >= 20 then raise exception 'too many asks'; end if;
    end if;
    delete from friend_blocks where who = s.id and whom = x;
    if f.a = s.id and (k = 'ask' or f.st in ('no', 'del')) then   -- already asked, declined or removed: looks like a sent request
      update friends set st = 'no' where a = f.a and b = f.b and st = 'del';
      return jsonb_build_object('ok', true);
    end if;
    if k = 'ask' and f.st = 'del' then   -- I removed them; now I ask
      update friends set a = s.id, b = x, st = 'wait', at = now() where a = f.a and b = f.b;
      return jsonb_build_object('ok', true);
    end if;
    if k = 'ask' and f.a is null then
      insert into friends (a, b, st) values (s.id, x, 'wait');
      return jsonb_build_object('ok', true);
    end if;
    if (select count(*) from friend_ids(s.id)) >= 100 or (select count(*) from friend_ids(x)) >= 100 then raise exception 'full'; end if;
    if f.a is null then insert into friends (a, b, st) values (x, s.id, 'ok');
    else update friends set st = 'ok', at = now() where a = f.a and b = f.b; end if;
    return jsonb_build_object('ok', true, 'fr', true, 'nm', duel_name(x));
  end if;
  if k = 'no' then
    update friends set st = 'no', at = now() where a = x and b = s.id and st = 'wait';
  elsif k = 'del' then
    if f.st = 'ok' then update friends set a = x, b = s.id, st = 'del', at = now() where a = f.a and b = f.b;
    else delete from friends where a = s.id and b = x and st = 'wait'; end if;
  else
    if f.a = s.id and f.st in ('no', 'del') then null;   -- blocking and unblocking does not give a new chance to ask
    else delete from friends where a = f.a and b = f.b; end if;
    insert into friend_blocks (who, whom) values (s.id, x) on conflict do nothing;
    -- a shared squad: the one who blocks leaves it, or the blocked one when the blocker owns it
    perform pg_advisory_xact_lock(hashtext('squad'));
    select m.squad_id, q.owner = s.id into sq, own from squad_members m join squads q on q.id = m.squad_id
     where m.student_id = s.id and exists (select 1 from squad_members m2 where m2.squad_id = m.squad_id and m2.student_id = x);
    if sq is not null then perform squad_out(sq, case when own then x else s.id end); end if;
  end if;
  if k in ('del', 'block') then
    delete from squad_inv where by_id = s.id and student_id = x or by_id = x and student_id = s.id;
    delete from friend_calls where st in ('new', 'later') and (a = s.id and b = x or a = x and b = s.id) and day < tz_date();
    update friend_calls set st = 'done' where st in ('new', 'later') and (a = s.id and b = x or a = x and b = s.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- the texts to choose from (p_tpl null) or the call itself
create or replace function public.friend_call(p_sid uuid, p_pin text, p_h text, p_tpl text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; w text; t text; i uuid; bot boolean;
begin
  s := st_check(p_sid, p_pin);
  x := friend_find(s.id, p_h);
  if x is null then raise exception 'not found'; end if;
  if p_tpl is not null then perform pg_advisory_xact_lock(hashtext('fcall' || x)); end if;   -- two callers at once cannot pass "3 a day"
  w := friend_why(s.id, x);
  if w = 'not friends' then raise exception 'call: not friends'; end if;   -- nothing about a stranger
  select nullif(tg_chat, '') is not null and remind and tg_bad is null into bot from students where id = x;
  if p_tpl is null then
    return jsonb_build_object('why', w, 'bot', bot, 'nm', friend_first(x),
      'txt', (select jsonb_agg(jsonb_build_object('k', z.tpl, 'x', z.txt) order by z.o) from (select *, row_number() over () o from friend_texts(s.id, x)) z));
  end if;
  if w is not null then raise exception 'call: %', w; end if;
  select z.txt into t from friend_texts(s.id, x) z where z.tpl = p_tpl;
  if t is null then raise exception 'bad input'; end if;
  insert into friend_calls (a, b, day, tpl, txt, st) values (s.id, x, tz_date(), p_tpl, t, case when bot then 'new' else 'done' end)
    on conflict do nothing returning id into i;
  if i is null then raise exception 'call: called'; end if;
  if bot then perform friend_send(i); end if;
  return jsonb_build_object('ok', true, 'bot', bot);
end $$;

-- ---------- bot side (service role only) ----------
-- takes one call to send: every call is given out once, so a repeated request sends nothing twice
create or replace function public.friend_call_take(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c friend_calls; b0 students; again boolean; pa int; pb int;
begin
  select * into c from friend_calls where id = p_id for update;
  if c.id is null then return null; end if;
  again := c.st = 'later' and c.later_at <= now();
  if not (c.st = 'new' and c.at > now() - interval '1 hour' or again) then return null; end if;
  select * into b0 from students where id = c.b;
  if nullif(b0.tg_chat, '') is null or not b0.remind or not friend_is(c.a, c.b) or coalesce((select nocall from friend_me where student_id = c.b), false)
     or exists (select 1 from activity v where v.student_id = c.b and v.created_at > c.at and v.kind <> 'carry') then
    update friend_calls set st = 'done' where id = c.id; return null;
  end if;
  update friend_calls set st = case when again then 'done' else 'sent' end where id = c.id;
  select coalesce(sum(points) filter (where student_id = c.a), 0), coalesce(sum(points) filter (where student_id = c.b), 0) into pa, pb
    from activity where student_id in (c.a, c.b) and created_at >= week_start() and kind <> 'carry';
  return jsonb_build_object('id', c.id, 'chat', b0.tg_chat, 'txt', c.txt, 'from', friend_first(c.a), 'again', again, 'tom', c.day < tz_date(), 'pa', pa, 'pb', pb,
    'tried', st_tried(c.b), 'st', jsonb_build_object('weak', rem2_state(c.b) -> 'weak'), 'site', (select site_url from app_fb where id = 1));
end $$;

-- a button under the message (p_chat = who pressed it) or a failed send
create or replace function public.friend_call_act(p_id uuid, p_chat text, p_act text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c friend_calls; t timestamptz; tom boolean; h int := extract(hour from now() at time zone 'Asia/Tashkent');
begin
  select x.* into c from friend_calls x join students s on s.id = x.b where x.id = p_id and s.tg_chat = p_chat and coalesce(p_chat, '') <> '';
  if c.id is null then return null; end if;
  if p_act = 'later' then
    if c.st <> 'sent' or c.day <> tz_date() then return jsonb_build_object('ok', false); end if;
    tom := h >= 21 or h = 20 and extract(minute from now()) >= 40;   -- nothing goes out after 22:00
    t := case when tom then (tz_date() + 1 + time '09:00') at time zone 'Asia/Tashkent' else now() + interval '1 hour' end;
    update friend_calls set st = 'later', later_at = t where id = c.id;
    return jsonb_build_object('ok', true, 'tom', tom);
  elsif p_act = 'off' then
    perform friend_code(c.b);
    update friend_me set nocall = true where student_id = c.b;
    return jsonb_build_object('ok', true);
  elsif p_act = 'bad' then
    update students set tg_bad = now() where id = c.b;
    update friend_calls set st = 'fail' where id = c.id;
  elsif p_act = 'fail' then
    update friend_calls set st = 'fail' where id = c.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- "in an hour": every 10 minutes
create or replace function public.friend_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if extract(hour from now() at time zone 'Asia/Tashkent') not between 8 and 21 then return; end if;
  perform friend_send(id) from (select id from friend_calls where st = 'later' and later_at <= now() and later_at > now() - interval '3 hours' order by later_at limit 50) z;
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-fcall';
select cron.schedule('cp-fcall', '*/10 3-16 * * *', 'select public.friend_fire()');
delete from public.friend_calls where day < current_date - 60;

-- ---------- squad ----------
-- one week of a squad: only members who were in it before the week ended. Open = 2 or more members and everybody did 5.
create or replace function public.squad_week(p_q uuid, p_w date) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with m as (select student_id, at, squad_did(student_id, rank_day0(p_w), rank_day0(p_w + 7)) n from squad_members where squad_id = p_q and at < rank_day0(p_w + 7))
  select jsonb_build_object('k', count(*), 'n', coalesce(sum(least(n, 5)), 0), 'open', count(*) >= 2 and bool_and(n >= 5)) from m
$$;

create or replace function public.squad_get(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; q squads; w date := date_trunc('week', now() at time zone 'Asia/Tashkent')::date; me timestamptz;
begin
  s := st_check(p_sid, p_pin);
  select x.* into q from squads x join squad_members m on m.squad_id = x.id where m.student_id = s.id;
  if q.id is not null and q.owner is null then
    update squads set owner = (select student_id from squad_members where squad_id = q.id order by at, student_id limit 1) where id = q.id returning * into q;
  end if;
  if q.id is null then
    return jsonb_build_object('squad', null, 'inv', coalesce((select jsonb_agg(friend_card(s.id, i.by_id) || jsonb_build_object('q', y.id, 'sq', y.name) order by i.at desc)
      from squad_inv i join squads y on y.id = i.squad_id where i.student_id = s.id and friend_is(i.by_id, s.id)), '[]'::jsonb));
  end if;
  select at into me from squad_members where student_id = s.id;
  return jsonb_build_object('squad', q.name, 'own', q.owner = s.id, 'left', greatest(0, extract(epoch from week_start() + interval '7 days' - now()))::int,
    'wk', squad_week(q.id, w), 'got', exists (select 1 from squad_chests where student_id = s.id and week = w),
    'prev', me < rank_day0(w) and (squad_week(q.id, w - 7) ->> 'open')::boolean and not exists (select 1 from squad_chests where student_id = s.id and week = w - 7),
    'chests', (select count(*) from squad_chests where student_id = s.id),
    'list', (select jsonb_agg(friend_card(s.id, m.student_id) || jsonb_build_object('me', m.student_id = s.id, 'own', m.student_id = q.owner, 'fr', friend_is(s.id, m.student_id),
        'n', squad_did(m.student_id, week_start(), now()), 'why', friend_why(s.id, m.student_id)) order by m.at, m.student_id) from squad_members m where m.squad_id = q.id),
    'free', coalesce((select jsonb_agg(friend_card(s.id, x) || jsonb_build_object('inv', exists (select 1 from squad_inv i where i.squad_id = q.id and i.student_id = x)))
      from friend_ids(s.id) x where not exists (select 1 from squad_members m where m.student_id = x)), '[]'::jsonb));
end $$;

-- p_d: {"new": "Vocab Wolves"} · {"inv": h} · {"join": squad id} · {"dec": squad id} · {"leave": true} · {"kick": h} · {"chest": "now" | "prev"}
create or replace function public.squad_do(p_sid uuid, p_pin text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; q squads; x uuid; i squad_inv; w date := date_trunc('week', now() at time zone 'Asia/Tashkent')::date; n int;
  names text[] := array['Vocab Wolves', 'Grammar Sharks', 'Reading Rockets', 'Night Owls', 'Speaking Lions', 'Word Hunters', 'Exam Eagles', 'Future C1', 'Brain Storm', 'Silent Readers', 'Fast Falcons', 'Golden Pens'];
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 300 then raise exception 'bad input'; end if;
  if rate_add('sqd:' || s.id, 3600, 1) > 100 then raise exception 'too many'; end if;
  perform pg_advisory_xact_lock(hashtext('squad'));
  select y.* into q from squads y join squad_members m on m.squad_id = y.id where m.student_id = s.id;
  if q.id is not null and q.owner is null then
    update squads set owner = (select student_id from squad_members where squad_id = q.id order by at, student_id limit 1) where id = q.id returning * into q;
  end if;
  if p_d ? 'new' then
    if q.id is not null then raise exception 'in squad'; end if;
    if (p_d ->> 'new') is null or not (p_d ->> 'new') = any(names) then raise exception 'bad input'; end if;
    insert into squads (name, owner) values (p_d ->> 'new', s.id) returning * into q;
    insert into squad_members (student_id, squad_id) values (s.id, q.id);
  elsif p_d ? 'join' then
    if q.id is not null then raise exception 'in squad'; end if;
    select * into i from squad_inv where student_id = s.id and squad_id::text = p_d ->> 'join';
    if i.squad_id is null or not friend_is(i.by_id, s.id) or squad_bad(i.squad_id, s.id) then raise exception 'not found'; end if;
    if (select count(*) from squad_members where squad_id = i.squad_id) >= 4 then raise exception 'squad full'; end if;
    insert into squad_members (student_id, squad_id) values (s.id, i.squad_id);
    delete from squad_inv where student_id = s.id;
  elsif p_d ? 'dec' then
    delete from squad_inv where student_id = s.id and squad_id::text = p_d ->> 'dec';
  else
    if q.id is null then raise exception 'no squad'; end if;
    if p_d ? 'inv' then
      x := friend_find(s.id, p_d ->> 'inv');
      if x is null or not friend_is(s.id, x) or squad_bad(q.id, x) then raise exception 'not found'; end if;
      if exists (select 1 from squad_members where student_id = x) then raise exception 'in squad'; end if;
      if (select count(*) from squad_members where squad_id = q.id) >= 4 then raise exception 'squad full'; end if;
      if (select count(*) from squad_inv where squad_id = q.id) >= 10 then raise exception 'too many'; end if;
      insert into squad_inv (squad_id, student_id, by_id) values (q.id, x, s.id) on conflict do nothing;
    elsif p_d ? 'kick' or p_d ? 'leave' then
      x := s.id;
      if p_d ? 'kick' then
        x := friend_find(s.id, p_d ->> 'kick');
        if q.owner <> s.id or x is null or not exists (select 1 from squad_members where squad_id = q.id and student_id = x) then raise exception 'not found'; end if;
      end if;
      perform squad_out(q.id, x);
    elsif p_d ? 'chest' then
      if p_d ->> 'chest' = 'prev' then
        w := w - 7;
        if (select at from squad_members where student_id = s.id) >= rank_day0(w + 7) then raise exception 'closed'; end if;
      end if;
      if not (squad_week(q.id, w) ->> 'open')::boolean then raise exception 'closed'; end if;
      insert into squad_chests (student_id, week, squad_id) values (s.id, w, q.id) on conflict do nothing;
      get diagnostics n = row_count;
      return jsonb_build_object('ok', true, 'xp', case when n = 1 then 100 else 0 end);
    else raise exception 'bad input'; end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- permissions ----------
revoke all on function public.friend_ids(uuid), public.friend_is(uuid, uuid), public.friend_h(uuid, uuid), public.friend_find(uuid, text), public.friend_code(uuid, boolean),
  public.squad_did(uuid, timestamptz, timestamptz), public.friend_gap(uuid), public.friend_card(uuid, uuid), public.friend_first(uuid), public.friend_texts(uuid, uuid),
  public.friend_why(uuid, uuid), public.friend_send(uuid), public.friend_new(uuid), public.friend_call_take(uuid), public.friend_call_act(uuid, text, text),
  public.friend_fire(), public.squad_week(uuid, date), public.squad_out(uuid, uuid), public.squad_bad(uuid, uuid) from public, anon, authenticated;
grant execute on function public.friend_call_take(uuid), public.friend_call_act(uuid, text, text) to service_role;
revoke all on function public.friend_list(uuid, text), public.friend_peek(uuid, text, text), public.friend_do(uuid, text, jsonb), public.friend_call(uuid, text, text, text),
  public.squad_get(uuid, text), public.squad_do(uuid, text, jsonb) from public;
grant execute on function public.friend_list(uuid, text), public.friend_peek(uuid, text, text), public.friend_do(uuid, text, jsonb), public.friend_call(uuid, text, text, text),
  public.squad_get(uuid, text), public.squad_do(uuid, text, jsonb) to anon, authenticated;

select 'ok: friends_1224' as result, (select count(*) from public.friends where st = 'ok') as friendships, (select count(*) from public.squads) as squads;
