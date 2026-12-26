-- CEFRprep tch_remind_1227 (Islamov 2026-12-27): the group bot writes to the TEACHER every morning: which lessons today, from what time to
-- what time, which group, which syllabus, lesson number, unit and topic. The unit comes from the group's own syllabus (hw_syllabus, hw_groups.next_n).
-- A person is linked with a one-time link from Admin -> Uyga vazifa -> Bot: t.me/<bot>?start=u_<code>. A link covers all groups of its owner
-- (the admin's groups = teacher_id null, or one teacher's groups) or one group only.
-- Needs teacher_1224.sql. Safe to run again. Re-creates hw_fire only; everything else is new. Then redeploy group-bot.
do $$ begin
  if to_regprocedure('public.tch_own(text, uuid, boolean)') is null then
    raise exception 'Avval ustozlar paneli SQL faylini ishga tushiring (teacher_1224 topilmadi)'; end if;
end $$;

create table if not exists public.hw_tcode (       -- one-time links
  code text primary key,
  owner uuid references public.teachers(id) on delete cascade,     -- null = the admin's (centre) groups
  group_id uuid references public.hw_groups(id) on delete cascade, -- null = all groups of the owner
  until timestamptz not null default now() + interval '7 days',
  chat text                                                        -- who used it; the same person may press it again
);
create table if not exists public.hw_tsub (        -- who gets the morning message
  id bigserial primary key,
  chat text not null,
  name text not null default '',
  owner uuid references public.teachers(id) on delete cascade,
  group_id uuid references public.hw_groups(id) on delete cascade,
  sent date,                                       -- the last day this person got the message
  at timestamptz not null default now()
);
create index if not exists hw_tsub_c on public.hw_tsub (chat);
alter table public.hw_tcode enable row level security;
alter table public.hw_tsub enable row level security;
revoke all on table public.hw_tcode, public.hw_tsub from public, anon, authenticated;
revoke all on sequence public.hw_tsub_id_seq from public, anon, authenticated;

-- the lessons of one person on one day, by time (internal)
create or replace function public.hw_tday(p_chat text, p_day date) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare g hw_groups; s timestamptz; l hw_lessons; k int; d jsonb; out jsonb := '[]'::jsonb;
begin
  for g in select x.* from hw_groups x where x.active and exists (select 1 from hw_tsub u where u.chat = p_chat
             and x.teacher_id is not distinct from u.owner and (u.group_id is null or u.group_id = x.id)) order by x.t_start, x.name loop
    s := hw_next(g, hw_ts(p_day, '00:00') - interval '1 second');
    continue when s is null or (s at time zone 'Asia/Tashkent')::date <> p_day;
    l := null;
    -- the lesson is over and its homework is given: that row says what it was
    select * into l from hw_lessons where group_id = g.id and at >= s and at < hw_ts(p_day + 1, '00:00') and off is distinct from 'm' order by (off is null) desc, at desc limit 1;
    continue when l.off is not null;               -- cancelled
    if l.id is not null then k := l.n;
    else -- the same choice as hw_due: an exam day first, otherwise the next lesson
      k := coalesce((select y.n from hw_syllabus y where y.level = g.level and y.d ? 'exam' and (y.d ->> 'after') ~ '^\d+$' and (y.d ->> 'after')::int = g.next_n - 1
             and not exists (select 1 from hw_lessons x where x.group_id = g.id and x.n = y.n and x.off is distinct from 'again') order by y.n limit 1), g.next_n);
    end if;
    d := (select y.d from hw_syllabus y where y.level = g.level and y.n = k);
    out := out || jsonb_build_array(jsonb_build_object('group', g.name, 'at', s, 'from', to_char(g.t_start, 'HH24:MI'), 'to', to_char(g.t_start + make_interval(mins => g.dur), 'HH24:MI'),
      'level', case when g.teacher_id is null then g.level else (select case when right(g.level, length(t.login) + 3) = ' · ' || t.login then left(g.level, -length(t.login) - 3) else g.level end from teachers t where t.id = g.teacher_id) end,
      'n', k, 'exam', d ->> 'exam', 'end', d is null, 'u', left(d ->> 'u', 60), 't', left(d ->> 't', 300), 'g', left(d ->> 'g', 200), 'v', left(d ->> 'v', 200),
      'hw', left(d ->> 'hw', 200), 'linked', g.chat is not null));
  end loop;
  return out;
end $$;

-- bot: the answer to /start u_... and /bugun: today's lessons, or the nearest day with lessons. null = not linked
create or replace function public.hw_tshow(p_chat text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare t date := (now() at time zone 'Asia/Tashkent')::date; j jsonb;
begin
  if not exists (select 1 from hw_tsub where chat = p_chat) then return null; end if;
  for i in 0..14 loop
    j := hw_tday(p_chat, t + i);
    if j <> '[]'::jsonb then return jsonb_build_object('day', t + i, 'in', i, 'list', j); end if;
  end loop;
  return jsonb_build_object('list', '[]'::jsonb);
end $$;

create or replace function public.hw_tlink(p_code text, p_chat text, p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c hw_tcode; t timestamp := now() at time zone 'Asia/Tashkent';
begin
  if coalesce(p_chat, '') !~ '^\d{3,20}$' then return null; end if; -- private chats only
  select * into c from hw_tcode where code = p_code and until > now() for update;
  if c.code is null or (c.chat is not null and c.chat <> p_chat) then return null; end if;
  update hw_tcode set chat = p_chat where code = c.code;
  delete from hw_tsub where chat = p_chat and owner is not distinct from c.owner and group_id is not distinct from c.group_id;
  -- linked after 07:00: the bot shows today's lessons at once, so the morning message is not sent a second time
  insert into hw_tsub (chat, name, owner, group_id, sent) values (p_chat, left(coalesce(p_name, ''), 80), c.owner, c.group_id, case when t::time >= '07:00' then t::date end);
  return jsonb_build_object('group', (select name from hw_groups where id = c.group_id));
end $$;

create or replace function public.hw_tstop(p_chat text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int; begin delete from hw_tsub where chat = p_chat; get diagnostics n = row_count; return n; end $$;

-- bot, every 5 minutes: whose morning message is due? 07:00 Tashkent, earlier when the first lesson is before 08:00. Marks them as sent.
create or replace function public.hw_tdue(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c text; j jsonb; out jsonb := '[]'::jsonb; t date := (now() at time zone 'Asia/Tashkent')::date;
begin
  perform hw_key_ok(p_key);
  perform pg_advisory_xact_lock(hashtext('hw_tdue'));
  for c in select chat from hw_tsub group by chat having bool_and(sent is distinct from t) loop
    j := hw_tday(c, t);
    continue when j = '[]'::jsonb or now() < least(hw_ts(t, '07:00'), (j -> 0 ->> 'at')::timestamptz - interval '1 hour')
      or now() >= (j -> -1 ->> 'at')::timestamptz; -- all lessons have started: too late for today
    update hw_tsub set sent = t where chat = c;
    out := out || jsonb_build_array(jsonb_build_object('chat', c, 'day', t, 'in', 0, 'list', j));
  end loop;
  return out;
end $$;

-- bot: Telegram refused the message -> the next tick sends it again; the person blocked the bot -> unlinked
create or replace function public.hw_tundo(p_key text, p_chat text, p_gone boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform hw_key_ok(p_key);
  if p_gone then delete from hw_tsub where chat = p_chat; else update hw_tsub set sent = null where chat = p_chat; end if;
end $$;

-- ---------- panel: the admin and a teacher (own groups only) ----------
create or replace function public.hw_tcode_new(pw text, p_gid uuid default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw, true); c text := encode(extensions.gen_random_bytes(12), 'hex'); b text := (select bot from hw_cfg where id = 1);
begin
  if b is null then raise exception 'no bot'; end if;
  if p_gid is not null then
    perform tch_own(pw, p_gid, true);
    select teacher_id into t from hw_groups where id = p_gid;
    if not found then raise exception 'no group'; end if;
  end if;
  delete from hw_tcode where until < now();
  if (select count(*) from hw_tcode where owner is not distinct from t) >= 100 then
    delete from hw_tcode where code in (select code from hw_tcode where owner is not distinct from t order by until limit 20); end if;
  insert into hw_tcode (code, owner, group_id) values (c, t, p_gid);
  return jsonb_build_object('url', 'https://t.me/' || b || '?start=u_' || c);
end $$;

create or replace function public.hw_tsubs(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name, 'group', g.name, 'teacher', case when t is null then (select name from teachers where id = u.owner) end) order by u.at)
    from hw_tsub u left join hw_groups g on g.id = u.group_id where t is null or u.owner = t), '[]'::jsonb);
end $$;

create or replace function public.hw_tsub_del(pw text, p_id bigint) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid := tch_id(pw); u hw_tsub;
begin
  delete from hw_tsub where id = p_id and (t is null or owner = t) returning * into u;
  if u.id is null then return false; end if;
  -- the used link must not bring a removed person back
  delete from hw_tcode where chat = u.chat and owner is not distinct from u.owner and group_id is not distinct from u.group_id;
  return true;
end $$;

-- hw_setup version + a wake-up also for a teacher whose groups have no Telegram group
create or replace function public.hw_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if (select bot from hw_cfg where id = 1) is null then return; end if;
  if not exists (select 1 from hw_groups where active and (chat is not null or exists (select 1 from hw_tsub))) then return; end if;
  perform net.http_post(url := (select fn_url from hw_cfg where id = 1),
    body := jsonb_build_object('tick', (select key from hw_cfg where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

revoke all on function public.hw_tday(text, date), public.hw_tshow(text), public.hw_tlink(text, text, text), public.hw_tstop(text), public.hw_tdue(text),
  public.hw_tundo(text, text, boolean), public.hw_fire() from public, anon, authenticated;
grant execute on function public.hw_tshow(text), public.hw_tlink(text, text, text), public.hw_tstop(text), public.hw_tdue(text), public.hw_tundo(text, text, boolean) to service_role;
revoke all on function public.hw_tcode_new(text, uuid), public.hw_tsubs(text), public.hw_tsub_del(text, bigint) from public;
grant execute on function public.hw_tcode_new(text, uuid), public.hw_tsubs(text), public.hw_tsub_del(text, bigint) to anon, authenticated;

select 'ok: tch_remind_1227' as result;
