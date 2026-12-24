-- =====================================================================
-- chat_1224.sql (2026-12-24): chat between friends, sharing a result, reports for the admin (stage 3 of "Reyting, titullar, doʻstlar").
-- Idempotent. Part of tools/pending_all.sql (run that file, not this one). Site: brand/chat.js, admin list in brand/chat.js (chatAdmin).
--
--   chat_msgs     one message. kind t = text, r = result card, d = duel invitation (d holds the facts, made HERE from the real tables)
--   chat_state    what "who" has read of "whom", muted or not, when "who" last typed
--   chat_reports  a complaint with a copy of the last messages; only the admin reads it. Possible for 30 days after the friendship ended too
--   chat_bans     a student who may not write (admin decides)
--
-- Rules: only friends write to one another; removing or blocking closes the chat at once. Text only, 500 characters, 15 messages a minute, 300 a day.
-- Messages are deleted after 90 days (at most 1000 are kept per pair), answered reports after 180, unanswered after 365. Nobody can read a chat except the two friends;
-- the admin sees only what was copied into a report. The admin hears about a report in Telegram (kpi bot, tag #shikoyat), without the texts.
-- Uses friends_1224.sql (friend_is, friend_find, friend_card), fix_1219 (st_check), duel.sql, admin_only.
-- =====================================================================

create table if not exists public.chat_msgs (
  id bigserial primary key,
  a uuid not null references public.students(id) on delete cascade,   -- who wrote
  b uuid not null references public.students(id) on delete cascade,
  kind text not null default 't' check (kind in ('t', 'r', 'd')),
  txt text not null default '' check (length(txt) <= 500),
  d jsonb,
  cid text,                                                            -- made by the phone: a repeated send is stored once
  at timestamptz not null default now(),
  check (a <> b)
);
create index if not exists chat_msgs_pair on public.chat_msgs (least(a, b), greatest(a, b), id desc);
create index if not exists chat_msgs_b on public.chat_msgs (b, a, id);
create unique index if not exists chat_msgs_cid on public.chat_msgs (a, b, cid);
create index if not exists chat_msgs_a on public.chat_msgs (a, at);
create table if not exists public.chat_state (
  who uuid not null references public.students(id) on delete cascade,
  whom uuid not null references public.students(id) on delete cascade,
  seen bigint not null default 0,
  mute boolean not null default false,
  typing timestamptz,
  primary key (who, whom)
);
create table if not exists public.chat_reports (
  id bigserial primary key,
  a uuid references public.students(id) on delete set null,   -- who complains
  b uuid references public.students(id) on delete cascade,    -- about whom
  why text not null,
  msgs jsonb not null,
  st text not null default 'new' check (st in ('new', 'ok', 'ban')),
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists chat_reports_st on public.chat_reports (st, at desc);
create table if not exists public.chat_bans (
  student_id uuid primary key references public.students(id) on delete cascade,
  until timestamptz not null
);
do $$ declare t text; begin
  foreach t in array array['chat_msgs', 'chat_state', 'chat_reports', 'chat_bans'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
  revoke all on sequence public.chat_msgs_id_seq, public.chat_reports_id_seq from public, anon, authenticated;
end $$;

-- ---------- helpers (not callable from the web) ----------
-- how many friends have written something p_sid has not read yet (muted ones do not count)
create or replace function public.chat_new(p_sid uuid) returns int
language sql stable security definer set search_path = public, extensions as $$
  select count(*)::int from friend_ids(p_sid) x left join chat_state c on c.who = p_sid and c.whom = x
   where not coalesce(c.mute, false) and exists (select 1 from chat_msgs m where m.b = p_sid and m.a = x and m.id > coalesce(c.seen, 0))
$$;

create or replace function public.chat_msg(p_me uuid, m public.chat_msgs) returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', m.id, 'me', m.a = p_me, 'k', m.kind, 'x', m.txt, 'd', m.d, 'at', m.at) || case when m.a = p_me and m.cid is not null then jsonb_build_object('c', m.cid) else '{}' end
$$;

create or replace function public.chat_nightly() returns void
language sql security definer set search_path = public, extensions as $$
  delete from chat_msgs where at < now() - interval '90 days';
  delete from chat_msgs m using (select id, row_number() over (partition by least(a, b), greatest(a, b) order by id desc) n from chat_msgs) z where z.id = m.id and z.n > 1000;
  delete from chat_reports where at < now() - interval '365 days' or st <> 'new' and at < now() - interval '180 days';
  delete from chat_bans where until < now();
$$;
do $$ begin
  perform cron.unschedule('cp-chat') from cron.job where jobname = 'cp-chat';
  perform cron.schedule('cp-chat', '40 21 * * *', 'select public.chat_nightly()');   -- 02:40 Tashkent
end $$;

-- ---------- public ----------
-- the Friends page: per friend the last message, unread ones, muted or not. "gone" = people who wrote to me in the last 30 days
-- and are not friends any more (they removed or blocked me, or I them): a complaint is still possible
create or replace function public.chat_list(p_sid uuid, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return coalesce((select jsonb_object_agg(friend_h(s.id, x), jsonb_build_object('k', l.kind, 'x', left(l.txt, 80), 'me', l.a = s.id, 'at', l.at, 'mute', coalesce(c.mute, false),
      'n', (select count(*) from (select 1 from chat_msgs m where m.b = s.id and m.a = x and m.id > coalesce(c.seen, 0) limit 99) u)))
    from friend_ids(s.id) x left join chat_state c on c.who = s.id and c.whom = x
    join lateral (select * from chat_msgs m where least(m.a, m.b) = least(s.id, x) and greatest(m.a, m.b) = greatest(s.id, x) order by m.id desc limit 1) l on true), '{}'::jsonb)
    || jsonb_build_object('gone', coalesce((select jsonb_agg(jsonb_build_object('h', friend_h(s.id, z.a), 'nm', duel_name(z.a)) order by z.at desc) from
      (select a, max(at) at from (select a, at from chat_msgs where b = s.id and at > now() - interval '30 days' union all select x, at from voice_met(s.id) v(x, at)) q group by a) z   -- voice_met: voice_1224.sql
      where not friend_is(s.id, z.a) and not exists (select 1 from chat_reports r where r.a = s.id and r.b = z.a and r.at > z.at)), '[]'::jsonb));
end $$;

-- one chat. p_d: {"after": id} only newer messages (the page asks every few seconds) · {"before": id} older ones · {"ty": true} I am typing
create or replace function public.chat_get(p_sid uuid, p_pin text, p_h text, p_d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; me chat_state; ot chat_state; af bigint; bf bigint; L jsonb; mx bigint; hid boolean;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 200 then raise exception 'bad input'; end if;
  if rate_add('chg:' || s.id, 3600, 1) > 2400 then raise exception 'too many'; end if;
  x := friend_find(s.id, p_h);
  if x is null or not friend_is(s.id, x) then raise exception 'not friends'; end if;
  af := case when p_d ->> 'after' ~ '^[0-9]{1,18}$' then (p_d ->> 'after')::bigint end;
  bf := case when p_d ->> 'before' ~ '^[0-9]{1,18}$' then (p_d ->> 'before')::bigint end;
  select coalesce(jsonb_agg(chat_msg(s.id, z) order by z.id), '[]'), max(z.id) filter (where z.b = s.id) into L, mx
    from (select m.* from chat_msgs m where least(m.a, m.b) = least(s.id, x) and greatest(m.a, m.b) = greatest(s.id, x)
           and (af is null or m.id > af) and (bf is null or m.id < bf) order by case when af is null then -m.id else m.id end limit case when af is null then 50 else 60 end) z;   -- newer ones: the oldest first, the page asks again while it gets 60
  if rate_add('chf:' || s.id, 3600, octet_length(L::text)) > 6000000 then raise exception 'too many'; end if;
  select * into me from chat_state where who = s.id and whom = x;
  if bf is null and mx > coalesce(me.seen, 0) or p_d ->> 'ty' = 'true' then
    insert into chat_state as c (who, whom, seen, typing) values (s.id, x, coalesce(mx, 0), case when p_d ->> 'ty' = 'true' then now() end)
    on conflict (who, whom) do update set seen = greatest(c.seen, excluded.seen), typing = coalesce(excluded.typing, c.typing);
  end if;
  update students set last_seen = now() where id = s.id and (last_seen is null or last_seen < now() - interval '2 minutes');
  select * into ot from chat_state where who = x and whom = s.id;
  hid := coalesce((select hide from rank_prefs where student_id = x), false);   -- "do not show me online": no typing and no read marks either
  return jsonb_build_object('list', L, 'seen', case when hid then 0 else coalesce(ot.seen, 0) end, 'ty', not hid and coalesce(ot.typing > now() - interval '7 seconds', false),
      'on', coalesce((friend_card(s.id, x) ->> 'on')::boolean, false))
    || case when af is null then jsonb_build_object('p', friend_card(s.id, x), 'mute', coalesce(me.mute, false), 'vo', to_regprocedure('public.voice_new(uuid, text, text)') is not null,
         'ban', (select until from chat_bans where student_id = s.id and until > now())) else '{}'::jsonb end;
end $$;

-- p_d: {"x": text} · {"res": "r:123"} my own Reading / Listening result · {"duel": code} a duel I have just made · + {"cid": "…"} the same message sent again is not stored twice
create or replace function public.chat_send(p_sid uuid, p_pin text, p_h text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; m chat_msgs; c text; t text; i bigint; k text := 't'; j jsonb;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 4000 then raise exception 'bad input'; end if;
  x := friend_find(s.id, p_h);
  if x is null then raise exception 'not friends'; end if;
  -- the same locks as friend_do: a block or removal at the same moment wins
  perform pg_advisory_xact_lock_shared(hashtext('fr' || least(s.id, x)::text)), pg_advisory_xact_lock_shared(hashtext('fr' || greatest(s.id, x)::text));
  if not friend_is(s.id, x) then raise exception 'not friends'; end if;
  if exists (select 1 from chat_bans where student_id = s.id and until > now()) then raise exception 'chat ban'; end if;
  c := nullif(left(p_d ->> 'cid', 40), '');
  select * into m from chat_msgs where a = s.id and cid = c and b = x;
  if m.id is not null then return chat_msg(s.id, m); end if;
  if rate_add('chs:' || s.id, 60, 1) > 15 or rate_add('chd:' || s.id, 86400, 1) > 300 then raise exception 'too many'; end if;
  if p_d ? 'x' then
    -- no control characters and no direction tricks, at most two line breaks in a row
    t := regexp_replace(replace(coalesce(p_d ->> 'x', ''), chr(13), ''), '[\u0001-\u0009\u000B-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]', '', 'g');
    t := btrim(regexp_replace(t, '\n{3,}', E'\n\n', 'g'), E' \n');
    if t = '' then raise exception 'empty'; end if;
    if length(t) > 500 then raise exception 'too long'; end if;
    if rate_add('chb:' || s.id, 86400, octet_length(t)) > 100000 then raise exception 'too many'; end if;
  elsif p_d ->> 'res' ~ '^[rl]:[0-9]{1,18}$' then
    k := 'r'; i := split_part(p_d ->> 'res', ':', 2)::bigint;
    if left(p_d ->> 'res', 1) = 'r' then
      select jsonb_build_object('s', 'r', 't', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total) into j from reading_attempts where id = i and student_id = s.id;
    else
      select jsonb_build_object('s', 'l', 't', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total) into j from listening_attempts where id = i and student_id = s.id;
    end if;
    if j is null then raise exception 'not found'; end if;
  elsif p_d ? 'duel' then
    k := 'd';
    select jsonb_build_object('code', code, 's', kind, 'p', part_pick) into j from duels where code = upper(p_d ->> 'duel') and a = s.id and b is null and created_at > now() - interval '1 day';
    if j is null then raise exception 'not found'; end if;
  else raise exception 'bad input'; end if;
  insert into chat_msgs (a, b, kind, txt, d, cid) values (s.id, x, k, coalesce(t, ''), j, c) on conflict (a, b, cid) do nothing returning * into m;
  if m.id is null then select * into m from chat_msgs where a = s.id and b = x and cid = c; end if;
  update chat_state set typing = null where who = s.id and whom = x and typing is not null;
  return chat_msg(s.id, m);
end $$;

-- my last results to choose from (one line per test and part, the newest try)
create or replace function public.chat_results(p_sid uuid, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return coalesce((select jsonb_agg(z.j order by z.at desc) from (select * from (
      (select distinct on (test_no, mode, part) jsonb_build_object('r', 'r:' || id, 's', 'r', 't', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total) j, created_at at
         from (select * from reading_attempts where student_id = s.id order by created_at desc limit 40) q order by test_no, mode, part, created_at desc)
      union all
      (select distinct on (test_no, mode, part) jsonb_build_object('r', 'l:' || id, 's', 'l', 't', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total), created_at
         from (select * from listening_attempts where student_id = s.id order by created_at desc limit 40) q order by test_no, mode, part, created_at desc)) y order by at desc limit 12) z), '[]'::jsonb);
end $$;

-- p_d: {"mute": bool} · {"report": "insult|spam|voice|other"}
create or replace function public.chat_do(p_sid uuid, p_pin text, p_h text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; o students; w text; L jsonb; tok text; chat text; r bigint;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 200 then raise exception 'bad input'; end if;
  x := friend_find(s.id, p_h);
  if p_d ? 'report' then   -- also about somebody who has left: whoever wrote to me can be reported
    if x is null then select m.a into x from (select a from chat_msgs where b = s.id union select x from voice_met(s.id) v(x, at)) m where friend_h(s.id, m.a) = p_h limit 1; end if;
  elsif x is null or not friend_is(s.id, x) then raise exception 'not friends'; end if;
  if x is null then raise exception 'empty'; end if;
  if jsonb_typeof(p_d -> 'mute') = 'boolean' then
    insert into chat_state (who, whom, mute) values (s.id, x, (p_d ->> 'mute')::boolean) on conflict (who, whom) do update set mute = excluded.mute;
    return jsonb_build_object('ok', true);
  end if;
  w := case p_d ->> 'report' when 'insult' then 'Haqorat yoki qoʻrqitish' when 'spam' then 'Reklama yoki spam' when 'voice' then 'Ovozli suhbatda yomon gap' when 'other' then 'Boshqa sabab' end;
  if w is null then raise exception 'bad input'; end if;
  if rate_add('chr:' || s.id, 86400, 1) > 5 then raise exception 'too many'; end if;
  if not exists (select 1 from chat_msgs where a = x and b = s.id) and not exists (select 1 from voice_met(s.id) v(y, at) where y = x) then raise exception 'empty'; end if;
  -- the last 30 of the chat and everything the other one wrote in 3 days (at least the last 150), so that nobody can push an insult out of the copy
  perform pg_advisory_xact_lock(hashtext('chr' || s.id));
  select id, msgs into r, L from chat_reports where a = s.id and b = x and st = 'new' order by id desc limit 1 for update;
  select jsonb_agg(q.j order by q.id) into L from (
    select distinct on (u.id) u.id, u.j from (
      select (e ->> 'id')::bigint id, e j from jsonb_array_elements(coalesce(L, '[]'::jsonb)) e
      union all select z.id, jsonb_build_object('id', z.id, 'b', z.a = x, 'k', z.kind, 'x', z.txt, 'at', z.at) from (
        (select m.* from chat_msgs m where least(m.a, m.b) = least(s.id, x) and greatest(m.a, m.b) = greatest(s.id, x) order by m.id desc limit 30)
        union (select m.* from chat_msgs m where m.a = x and m.b = s.id
          and (m.at > now() - interval '3 days' or m.id in (select id from chat_msgs where a = x and b = s.id order by id desc limit 150)))) z) u order by u.id) q;
  L := coalesce(L, '[]'::jsonb);   -- a voice talk leaves no record
  if jsonb_array_length(L) > 1200 then   -- a very long one: the beginning and the newest
    select jsonb_agg(e order by n) into L from jsonb_array_elements(L) with ordinality z(e, n) where n <= 300 or n > jsonb_array_length(L) - 900;
  end if;
  if r is not null then   -- the open complaint gets the new messages
    update chat_reports set msgs = L, why = w, at = now() where id = r;
    return jsonb_build_object('ok', true);
  end if;
  insert into chat_reports (a, b, why, msgs) values (s.id, x, w, L) returning id into r;
  begin   -- the admin's Telegram; the report itself is already saved
    select v into tok from private_cfg where k = 'kpi_bot_token';
    select v into chat from private_cfg where k = 'kpi_chat_id';
    select * into o from students where id = x;
    if coalesce(tok, '') ~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' and coalesce(chat, '') ~ '^-?[0-9]{3,20}$' then
      perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
        body := jsonb_build_object('chat_id', chat, 'text', '🚩 Chatdan shikoyat keldi' || chr(10) || chr(10) || 'Kimdan: ' || s.name || chr(10) || 'Kim ustidan: ' || o.name || chr(10)
          || 'Sabab: ' || w || chr(10) || chr(10) || 'Xabarlar va qaror: saytda admin → Marketing → «Chat shikoyatlari».' || chr(10) || chr(10) || '#shikoyat', 'disable_web_page_preview', true),
        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
    end if;
  exception when others then null; end;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- admin ----------
create or replace function public.a_chat_reports(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return coalesce((select jsonb_agg(z.j order by z.o, z.at desc) from (
    select jsonb_build_object('id', r.id, 'why', r.why, 'msgs', r.msgs, 'st', r.st, 'at', r.at, 'a', coalesce(s.name, '—'), 'b', o.name, 'phone', o.phone,
             'n', (select count(*) from chat_reports q where q.b = r.b), 'ban', (select until from chat_bans k where k.student_id = r.b and k.until > now())) j, r.st <> 'new' o, r.at
      from chat_reports r join students o on o.id = r.b left join students s on s.id = r.a order by r.st <> 'new', r.at desc limit 60) z), '[]'::jsonb);
end $$;

-- p_act: ok (nothing wrong; also lifts a ban) | ban7 | ban (for good)
create or replace function public.a_chat_report_do(pw text, p_id bigint, p_act text) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare r chat_reports; u timestamptz;
begin
  perform admin_only(pw);
  if p_act is null or p_act not in ('ok', 'ban7', 'ban') then raise exception 'bad input'; end if;
  update chat_reports set st = case when p_act = 'ok' then 'ok' else 'ban' end, done_at = now() where id = p_id returning * into r;
  if r.id is null then raise exception 'not found'; end if;
  if p_act = 'ok' then delete from chat_bans where student_id = r.b;
  else
    u := now() + case when p_act = 'ban7' then interval '7 days' else interval '50 years' end;
    insert into chat_bans (student_id, until) values (r.b, u) on conflict (student_id) do update set until = excluded.until;
  end if;
  return u;
end $$;

-- ---------- permissions ----------
revoke all on function public.chat_new(uuid), public.chat_msg(uuid, public.chat_msgs), public.chat_nightly() from public, anon, authenticated;
revoke all on function public.chat_list(uuid, text), public.chat_get(uuid, text, text, jsonb), public.chat_send(uuid, text, text, jsonb), public.chat_results(uuid, text),
  public.chat_do(uuid, text, text, jsonb), public.a_chat_reports(text), public.a_chat_report_do(text, bigint, text) from public;
grant execute on function public.chat_list(uuid, text), public.chat_get(uuid, text, text, jsonb), public.chat_send(uuid, text, text, jsonb), public.chat_results(uuid, text),
  public.chat_do(uuid, text, text, jsonb), public.a_chat_reports(text), public.a_chat_report_do(text, bigint, text) to anon, authenticated;

select 'ok: chat_1224' as result, (select count(*) from public.chat_msgs) as messages;
