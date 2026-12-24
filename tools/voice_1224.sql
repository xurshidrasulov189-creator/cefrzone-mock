-- =====================================================================
-- voice_1224.sql (2026-12-24): two friends practise Speaking together by voice (second half of stage 3 of "Reyting, titullar, doʻstlar").
-- Idempotent. Part of tools/pending_all.sql (run that file, not this one). Site: brand/voice.js.
--
--   voice_rooms   one talk of two friends. The server is the clock: phase, whose turn, how long is left. Both phones ask every 1-3 s.
--   phases        wait (invited) → conn (the phones look for each other) → prep 60 s → talk 120 s → [play] → the same for the second student → rate → end
--   mode live     the voice goes straight from phone to phone (WebRTC), nothing of it reaches the server
--   mode rec      no direct way between the two networks (there is no paid relay server): the speaker's answer is recorded, sent as one clip and
--                 deleted as soon as the friend has listened (or by the hourly job)
--
-- Rules: friends only (removing or blocking ends the talk at the next question), no voice for a student whose chat is closed, 20 invitations a day.
-- 5 points for a student who spoke at least 30 seconds, for 3 talks a day. A complaint about a talk goes through chat_do (chat_1224.sql) for 30 days.
-- Uses friends_1224 (friend_is, friend_find, friend_card, friend_h), chat_1224 (chat_msgs, chat_bans), rank_1224 (student_log), rate_add, st_check.
-- =====================================================================

create table if not exists public.voice_rooms (
  code text primary key,
  a uuid not null references public.students(id) on delete cascade,   -- who invited; speaks first
  b uuid not null references public.students(id) on delete cascade,
  phase text not null default 'wait' check (phase in ('wait', 'conn', 'prep', 'talk', 'play', 'rate', 'end')),
  mode text not null default 'live' check (mode in ('live', 'rec')),
  turn int not null default 0 check (turn in (0, 1)),                  -- 0 = a speaks, 1 = b
  gen int not null default 0,                                          -- number of the connection attempt
  tries int not null default 0,
  until timestamptz,
  q int not null default 0, qn int not null default 0,                 -- question number (the page takes it modulo its list), changed how often
  in_a boolean not null default false, in_b boolean not null default false,
  seen_a timestamptz, seen_b timestamptz,
  sdp_a text, sdp_b text,
  clip text, mime text,
  talk_at timestamptz, sec_a int not null default 0, sec_b int not null default 0,
  rate_a jsonb, rate_b jsonb,                                          -- the mark GIVEN by a / by b
  at timestamptz not null default now(), start_at timestamptz,
  check (a <> b)
);
create index if not exists voice_rooms_a on public.voice_rooms (a, at);
create index if not exists voice_rooms_b on public.voice_rooms (b, at);
alter table public.voice_rooms enable row level security;
revoke all on public.voice_rooms from public, anon, authenticated;

-- the invitation is a chat message of its own kind
alter table public.chat_msgs drop constraint if exists chat_msgs_kind_check;
alter table public.chat_msgs add constraint chat_msgs_kind_check check (kind in ('t', 'r', 'd', 's'));

-- ---------- helpers (not callable from the web) ----------
-- with whom p_sid really talked in the last 30 days (for a complaint)
create or replace function public.voice_met(p_sid uuid) returns table (x uuid, at timestamptz)
language sql stable security definer set search_path = public, extensions as $$
  select case when a = p_sid then b else a end, max(at) from voice_rooms where (a = p_sid or b = p_sid) and in_a and in_b and at > now() - interval '30 days' group by 1
$$;

-- the speaker's turn is over: count the seconds, then the second student, then the marks
create or replace function public.voice_next(r public.voice_rooms) returns public.voice_rooms
language plpgsql volatile set search_path = public, extensions as $$
declare n int;
begin
  if r.phase = 'talk' then
    n := least(120, greatest(0, extract(epoch from now() - r.talk_at)))::int;
    if r.turn = 0 then r.sec_a := n; else r.sec_b := n; end if;
  end if;
  r.clip := null; r.mime := null; r.talk_at := null;
  if r.turn = 0 then r.turn := 1; r.phase := 'prep'; r.until := now() + interval '60 seconds'; r.q := floor(random() * 10000)::int; r.qn := 0;
  else r.phase := 'rate'; r.until := now() + interval '30 minutes'; end if;
  return r;
end $$;

-- somebody pressed "finish" or is gone: marks if anyone has spoken
create or replace function public.voice_stop(r public.voice_rooms) returns public.voice_rooms
language plpgsql volatile set search_path = public, extensions as $$
begin
  if r.phase = 'talk' then
    if r.turn = 0 then r.sec_a := least(120, extract(epoch from now() - r.talk_at))::int; else r.sec_b := least(120, extract(epoch from now() - r.talk_at))::int; end if;
  end if;
  r.clip := null; r.mime := null; r.sdp_a := null; r.sdp_b := null; r.talk_at := null;
  if greatest(r.sec_a, r.sec_b) >= 15 then r.phase := 'rate'; r.until := now() + interval '30 minutes'; else r.phase := 'end'; r.until := null; end if;
  return r;
end $$;

-- what has to happen by itself because time is up
create or replace function public.voice_tick(r public.voice_rooms) returns public.voice_rooms
language plpgsql volatile set search_path = public, extensions as $$
begin
  if r.phase in ('conn', 'prep', 'talk', 'play') and r.start_at < now() - interval '20 minutes' then return voice_stop(r); end if;   -- nobody can keep a microphone open for ever
  if r.phase = 'wait' then
    if r.at < now() - interval '15 minutes' then r := voice_stop(r); end if;
  elsif r.phase in ('conn', 'prep', 'talk', 'play') and least(r.seen_a, r.seen_b) < now() - interval '60 seconds' then r := voice_stop(r);
  elsif r.phase = 'conn' and now() > r.until and least(r.seen_a, r.seen_b) < now() - interval '12 seconds' then r.until := now() + interval '5 seconds';   -- one of them is away: wait
  elsif r.phase = 'conn' and now() > r.until then r.mode := 'rec'; r.phase := 'prep'; r.until := now() + interval '60 seconds';
  elsif r.phase = 'prep' and now() > r.until + interval '1 second' then r.phase := 'talk'; r.talk_at := now(); r.until := now() + interval '120 seconds';
  elsif r.phase = 'talk' and now() > r.until + (case when r.mode = 'live' then interval '1 second' else interval '45 seconds' end) then r := voice_next(r);   -- rec: the clip is still on its way
  elsif r.phase = 'play' and now() > r.until then r := voice_next(r);
  elsif r.phase = 'rate' and now() > r.until then r.phase := 'end'; r.until := null; end if;
  return r;
end $$;

create or replace function public.voice_save(r public.voice_rooms) returns void
language sql security definer set search_path = public, extensions as $$
  -- the clip is written by voice_do alone; here it is only deleted, so that nothing rewrites megabytes
  update voice_rooms set clip = null, mime = null where code = r.code and clip is not null and r.clip is null;
  update voice_rooms set phase = r.phase, mode = r.mode, turn = r.turn, gen = r.gen, tries = r.tries, until = r.until, q = r.q, qn = r.qn, in_a = r.in_a, in_b = r.in_b, seen_a = r.seen_a, seen_b = r.seen_b,
    sdp_a = r.sdp_a, sdp_b = r.sdp_b, talk_at = r.talk_at, sec_a = r.sec_a, sec_b = r.sec_b, rate_a = r.rate_a, rate_b = r.rate_b, start_at = r.start_at where code = r.code
$$;

create or replace function public.voice_nightly() returns void
language sql security definer set search_path = public, extensions as $$
  update voice_rooms set clip = null, sdp_a = null, sdp_b = null, phase = 'end' where at < now() - interval '1 hour' and (phase <> 'end' or clip is not null or sdp_a is not null);
  delete from voice_rooms where at < now() - interval '30 days';
$$;
do $$ begin
  perform cron.unschedule('cp-voice') from cron.job where jobname = 'cp-voice';
  perform cron.schedule('cp-voice', '50 * * * *', 'select public.voice_nightly()');   -- every hour
end $$;

-- a friendship ends (removed or blocked): the talk of these two ends at once and a clip on its way is deleted
create or replace function public.voice_unfriend() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if old.st = 'ok' and (tg_op = 'DELETE' or new.st <> 'ok') then
    update voice_rooms set phase = 'end', until = null, clip = null, mime = null, sdp_a = null, sdp_b = null where a in (old.a, old.b) and b in (old.a, old.b) and phase <> 'end';
  end if;
  return null;
end $$;
drop trigger if exists voice_unfriend on public.friends;
create trigger voice_unfriend after update of st or delete on public.friends for each row execute function public.voice_unfriend();

-- the room as one of the two sees it
create or replace function public.voice_view(r public.voice_rooms, p_me uuid, p_d jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare a boolean := r.a = p_me; o uuid := case when r.a = p_me then r.b else r.a end; mine jsonb; his jsonb; sp int; osp int; res jsonb;
begin
  mine := case when a then r.rate_a else r.rate_b end; his := case when a then r.rate_b else r.rate_a end;
  sp := case when a then r.sec_a else r.sec_b end; osp := case when a then r.sec_b else r.sec_a end;
  res := jsonb_build_object('ph', r.phase, 'mode', r.mode, 'my', (r.turn = 0) = a, 'turn', r.turn, 'gen', r.gen, 'q', r.q, 'qn', r.qn, 'a', a,
    'left', greatest(0, round(extract(epoch from r.until - now())))::int, 'for', coalesce(extract(epoch from now() - r.start_at), 0)::int,
    'in', case when a then r.in_a else r.in_b end, 'oin', case when a then r.in_b else r.in_a end,
    'on', coalesce(case when a then r.seen_b else r.seen_a end > now() - interval '12 seconds', false),
    'sec', sp, 'osec', osp, 'mine', mine, 'his', case when mine is not null or osp < 15 then his end, 'h', friend_h(p_me, o),
    'n', (select count(*) from (select 1 from chat_msgs m where m.b = p_me and m.a = o and m.kind = 't' and m.at > r.at and m.id > coalesce((select seen from chat_state where who = p_me and whom = o), 0) limit 9) z));
  if p_d ->> 'sdp' = r.gen::text and r.phase = 'conn' then res := res || jsonb_build_object('sdp', case when a then r.sdp_b else r.sdp_a end); end if;
  if p_d ->> 'clip' = r.turn::text and r.phase = 'play' and (r.turn = 0) <> a then res := res || jsonb_build_object('clip', r.clip, 'mime', r.mime); end if;
  if p_d ? 'p' then res := res || jsonb_build_object('p', friend_card(p_me, o), 'me', friend_card(p_me, p_me)); end if;
  return res;
end $$;

-- ---------- public ----------
-- invite a friend: a room and a message in the chat. A room of these two that still waits is used again
create or replace function public.voice_new(p_sid uuid, p_pin text, p_h text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; x uuid; r voice_rooms; c text;
begin
  s := st_check(p_sid, p_pin);
  x := friend_find(s.id, p_h);
  if x is null then raise exception 'not friends'; end if;
  perform pg_advisory_xact_lock_shared(hashtext('fr' || least(s.id, x)::text)), pg_advisory_xact_lock_shared(hashtext('fr' || greatest(s.id, x)::text));
  if not friend_is(s.id, x) then raise exception 'not friends'; end if;
  if exists (select 1 from chat_bans where student_id = s.id and until > now()) then raise exception 'chat ban'; end if;
  perform pg_advisory_xact_lock(hashtext('vo' || least(s.id, x) || greatest(s.id, x)));
  select * into r from voice_rooms where a in (s.id, x) and b in (s.id, x) and phase = 'wait' and at > now() - interval '12 minutes' order by at desc limit 1;
  if r.code is not null then return jsonb_build_object('code', r.code); end if;
  if rate_add('vnd:' || s.id, 86400, 1) > 20 then raise exception 'too many'; end if;
  update voice_rooms set phase = 'end', clip = null, sdp_a = null, sdp_b = null where a in (s.id, x) and b in (s.id, x) and phase = 'wait';
  c := encode(gen_random_bytes(10), 'hex');
  insert into voice_rooms (code, a, b, q) values (c, s.id, x, floor(random() * 10000)::int);
  insert into chat_msgs (a, b, kind, d) values (s.id, x, 's', jsonb_build_object('code', c));
  return jsonb_build_object('code', c);
end $$;

-- what is going on now. p_d: {"p": 1} with names and titles · {"sdp": gen} the friend's connection data · {"clip": turn} the friend's recorded answer
create or replace function public.voice_get(p_sid uuid, p_pin text, p_code text, p_d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r voice_rooms; ph text;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 200 then raise exception 'bad input'; end if;
  if rate_add('vog:' || s.id, 3600, 1) > 4500 then raise exception 'too many'; end if;
  select * into r from voice_rooms where code = p_code and s.id in (a, b) for update;
  if r.code is null then raise exception 'not found'; end if;
  if not friend_is(r.a, r.b) then raise exception 'not friends'; end if;   -- the room was ended by the trigger voice_unfriend
  if p_d ? 'clip' and rate_add('voc:' || s.id, 86400, 1) > 60 then raise exception 'too many'; end if;
  if r.a = s.id then r.seen_a := now(); else r.seen_b := now(); end if;
  ph := r.phase;
  if ph <> 'end' then r := voice_tick(r); end if;
  if r.phase <> ph or r.phase = 'conn' then perform voice_save(r);
  else update voice_rooms set seen_a = r.seen_a, seen_b = r.seen_b where code = r.code; end if;   -- the usual case: the clip is not written again
  update students set last_seen = now() where id = s.id and (last_seen is null or last_seen < now() - interval '2 minutes');
  return voice_view(r, s.id, p_d);
end $$;

-- p_d.a: in (my microphone is on) · sdp {gen, s} · live {gen} connected · re {gen} the connection is lost · rec {gen} no direct connection on this phone
--        start (I begin to speak) · q (another question) · clip {s, mime} my recorded answer · done · end · rate {r: [4 marks 1-5]}
create or replace function public.voice_do(p_sid uuid, p_pin text, p_code text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r voice_rooms; k text; me boolean; my boolean; g boolean; pts int := 0;
begin
  s := st_check(p_sid, p_pin);
  k := p_d ->> 'a';
  if p_d is null or jsonb_typeof(p_d) <> 'object' or k is null or octet_length(p_d::text) > (case when k = 'clip' then 3000000 else 16000 end) then raise exception 'bad input'; end if;
  if k not in ('in', 'sdp', 'live', 're', 'rec', 'start', 'q', 'clip', 'done', 'end', 'rate') then raise exception 'bad input'; end if;
  if rate_add('vod:' || s.id, 3600, 1) > 600 then raise exception 'too many'; end if;
  select * into r from voice_rooms where code = p_code and s.id in (a, b) for update;
  if r.code is null then raise exception 'not found'; end if;
  if k <> 'end' and not friend_is(r.a, r.b) then raise exception 'not friends'; end if;
  if k = 'in' and exists (select 1 from chat_bans where student_id = s.id and until > now()) then raise exception 'chat ban'; end if;
  if r.phase = 'end' then return voice_view(r, s.id, '{}'); end if;
  me := r.a = s.id; if me then r.seen_a := now(); else r.seen_b := now(); end if;
  r := voice_tick(r);
  my := (r.turn = 0) = me; g := p_d ->> 'gen' = r.gen::text;   -- an old phone message about an earlier attempt changes nothing
  if k = 'in' then
    if me then r.in_a := true; else r.in_b := true; end if;
    if r.phase = 'wait' and r.in_a and r.in_b and least(r.seen_a, r.seen_b) > now() - interval '60 seconds' then r.phase := 'conn'; r.start_at := now(); k := 'new';
    elsif r.phase in ('conn', 'prep', 'talk', 'play') and r.mode = 'live' then   -- came back after a reload
      r.tries := r.tries + 1; g := true; k := case when r.tries > 5 then 'rec' else 'new' end;
    end if;
  elsif k = 're' and g and r.mode = 'live' and r.phase in ('conn', 'prep', 'talk') then
    r.tries := r.tries + 1; k := case when r.tries >= 3 then 'rec' else 'new' end;
  elsif k = 'sdp' and g and r.phase = 'conn' then
    if coalesce(length(p_d ->> 's'), 0) not between 20 and 14000 then raise exception 'bad input'; end if;
    if me then r.sdp_a := p_d ->> 's'; else r.sdp_b := p_d ->> 's'; end if;
  elsif k = 'live' and g and r.phase = 'conn' then r.mode := 'live'; r.phase := 'prep'; r.until := now() + interval '60 seconds'; r.sdp_a := null; r.sdp_b := null;
  elsif k = 'q' and my and r.phase = 'prep' and r.qn < 5 then r.q := r.q + 1 + floor(random() * 5)::int; r.qn := r.qn + 1; r.until := now() + interval '60 seconds';
  elsif k = 'start' and my and r.phase = 'prep' then r.phase := 'talk'; r.talk_at := now(); r.until := now() + interval '120 seconds';
  elsif k = 'clip' and my and r.phase = 'talk' and r.mode = 'rec' then
    if rate_add('vcl:' || s.id, 86400, 1) > 40 then raise exception 'too many'; end if;
    if coalesce(p_d ->> 'mime', '') !~ '^audio/(webm|mp4|ogg|aac|mpeg)$' or coalesce(p_d ->> 's', '') !~ '^[A-Za-z0-9+/]{100,}={0,2}$' or length(p_d ->> 's') % 4 <> 0 then raise exception 'bad input'; end if;
    if me then r.sec_a := least(120, extract(epoch from now() - r.talk_at))::int; else r.sec_b := least(120, extract(epoch from now() - r.talk_at))::int; end if;
    r.clip := 'x'; r.phase := 'play'; update voice_rooms set clip = p_d ->> 's', mime = p_d ->> 'mime' where code = r.code; r.until := now() + interval '5 minutes';
  elsif k = 'done' and (r.phase = 'talk' and my and r.talk_at < now() - interval '1 second' or r.phase = 'play' and not my) then r := voice_next(r);
  elsif k = 'end' and r.phase <> 'rate' then r := voice_stop(r);
  elsif k = 'rate' and r.phase = 'rate' then
    if jsonb_typeof(p_d -> 'r') is distinct from 'array' or (p_d -> 'r')::text !~ '^\[[1-5], [1-5], [1-5], [1-5]\]$' then raise exception 'bad input'; end if;
    if (case when me then r.sec_b else r.sec_a end) < 15 then raise exception 'bad input'; end if;   -- the friend has not spoken
    if me then r.rate_a := coalesce(r.rate_a, p_d -> 'r'); else r.rate_b := coalesce(r.rate_b, p_d -> 'r'); end if;
  end if;
  if (k = 'new' or k = 'rec' and g and r.mode = 'live') and r.phase = 'talk' and r.talk_at < now() - interval '60 seconds' then   -- most of the answer is given: it counts, go on with the next one
    r := voice_next(r); if r.phase = 'rate' then k := ''; end if;
  end if;
  if k = 'new' then r.phase := 'conn'; r.mode := 'live'; r.gen := r.gen + 1; r.sdp_a := null; r.sdp_b := null; r.clip := null; r.talk_at := null; r.until := now() + interval '25 seconds';
  elsif k = 'rec' and r.mode = 'live' and r.phase in ('conn', 'prep', 'talk') and g then r.mode := 'rec'; r.phase := 'prep'; r.talk_at := null; r.until := now() + interval '60 seconds'; r.sdp_a := null; r.sdp_b := null; end if;
  perform voice_save(r);
  if k = 'rate' and r.phase = 'rate' and (case when me then r.sec_a else r.sec_b end) >= 30
     and (select count(*) from activity where student_id = s.id and kind = 'voice' and created_at > now() - interval '1 day') < 3
     and not exists (select 1 from activity where student_id = s.id and kind = 'voice' and ref = r.code) then
    pts := student_log(p_sid, p_pin, 'voice', r.code, 5);
  end if;
  return voice_view(r, s.id, '{}') || case when pts > 0 then jsonb_build_object('pts', pts) else '{}'::jsonb end;
end $$;

-- ---------- permissions ----------
revoke all on function public.voice_met(uuid), public.voice_next(public.voice_rooms), public.voice_stop(public.voice_rooms), public.voice_tick(public.voice_rooms), public.voice_save(public.voice_rooms),
  public.voice_nightly(), public.voice_unfriend(), public.voice_view(public.voice_rooms, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.voice_new(uuid, text, text), public.voice_get(uuid, text, text, jsonb), public.voice_do(uuid, text, text, jsonb) from public;
grant execute on function public.voice_new(uuid, text, text), public.voice_get(uuid, text, text, jsonb), public.voice_do(uuid, text, text, jsonb) to anon, authenticated;

select 'ok: voice_1224' as result, (select count(*) from public.voice_rooms) as talks;
