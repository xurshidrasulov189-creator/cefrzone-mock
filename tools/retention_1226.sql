-- retention_1226.sql (2026-12-26): bring students back every day. Idempotent. Runs inside tools/pending_all.sql.
-- 1) rem2_state gets "cont" = the test the student left unfinished (student_state key 'cont', written by brand/prep.js contSave), so the bot's
--    morning and evening message can name it and open it (?go=davom). Everything else in rem2_state is as before (remind2_1222.sql).
-- 2) students.tg_at (when Telegram was connected) and students.tg_chan (is this Telegram in the channel; written by the bot, chan_mark).
-- 3) admin_return: daily visits, how many students come back, the way from sign-up to payment, what the bot's messages give. Read-only, no names.
-- The password / PIN check (st_check) and the payments are not touched.

alter table public.students add column if not exists tg_at timestamptz;       -- null for those connected before this file
alter table public.students add column if not exists tg_chan boolean;         -- null = never checked
alter table public.students add column if not exists tg_chan_at timestamptz;

create or replace function public.students_tg_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if nullif(new.tg_chat, '') is distinct from nullif(old.tg_chat, '') then
    new.tg_at := case when nullif(new.tg_chat, '') is null then null else now() end;
    new.tg_chan := null; new.tg_chan_at := null;                              -- another Telegram: check again
  end if;
  return new;
end $$;
drop trigger if exists students_tg_at on public.students;
create trigger students_tg_at before update of tg_chat on public.students for each row execute function public.students_tg_at();
create or replace function public.students_tg_new() returns trigger
language plpgsql set search_path = public as $$
begin if nullif(new.tg_chat, '') is not null and new.tg_at is null then new.tg_at := now(); end if; return new; end $$;
drop trigger if exists students_tg_new on public.students;
create trigger students_tg_new before insert on public.students for each row execute function public.students_tg_new();

-- bot side: what getChatMember answered for this chat
create or replace function public.chan_mark(p_chat text, p_in boolean) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if coalesce(p_chat, '') = '' or p_in is null then return 0; end if;
  update students set tg_chan = p_in, tg_chan_at = now() where tg_chat = p_chat;
  get diagnostics n = row_count; return n;
end $$;

-- the unfinished test of one student, checked: a wrong shape, an old one (14 days) or one already done is simply nothing
create or replace function public.rem2_cont(p_sid uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare c jsonb; k text; t0 timestamptz; tt text; m text[];
begin
  select v into c from student_state where student_id = p_sid and student_state.k = 'cont';
  if c is null or jsonb_typeof(c) <> 'object' then return null; end if;
  k := c ->> 'v'; tt := c ->> 't';
  if k is null or k !~ '^\d{1,2}:(part:[1-6]|mock:0|task:[\w.]{1,4})$' or tt is null or tt !~ '^(Reading|Listening|Writing) · Test \d{1,2}( · Part \d)?$' then return null; end if;
  t0 := to_timestamp((c ->> 'at')::numeric / 1000);
  -- 3 days: a hard test left behind must not be repeated for weeks; after that the bot offers the weakest part (the site keeps it)
  if t0 < now() - interval '3 days' or t0 > now() + interval '1 day' then return null; end if;
  m := string_to_array(k, ':');
  if c ->> 'st' = 'rdcur' and exists (select 1 from reading_attempts a where a.student_id = p_sid and a.created_at >= t0 and a.test_no::text = m[1] and a.mode = m[2] and (m[2] <> 'part' or a.part::text = m[3])) then return null; end if;
  if c ->> 'st' = 'lscur' and exists (select 1 from listening_attempts a where a.student_id = p_sid and a.created_at >= t0 and a.test_no::text = m[1] and a.mode = m[2] and (m[2] <> 'part' or a.part::text = m[3])) then return null; end if;
  if c ->> 'st' = 'wrcur' and exists (select 1 from writing_attempts a where a.student_id = p_sid and a.created_at >= t0 and a.test_no::text = m[1] and a.mode = m[2] and (m[2] <> 'task' or a.task = m[3])) then return null; end if;
  return jsonb_build_object('t', tt, 'left', least(60, greatest(0, coalesce((c ->> 'left')::numeric, 0)))::int);
exception when others then return null;
end $$;

-- rem2_state keeps its body under a new name once, and answers with "cont" added
do $$ begin
  if to_regprocedure('public.rem2_state0(uuid)') is null or (select prosrc !~ 'rem2_cont' from pg_proc where oid = 'public.rem2_state(uuid)'::regprocedure) then
    drop function if exists public.rem2_state0(uuid);
    alter function public.rem2_state(uuid) rename to rem2_state0;
  end if;
end $$;
create or replace function public.rem2_state(p_sid uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select rem2_state0(p_sid) || jsonb_build_object('cont', rem2_cont(p_sid));
$$;

-- ---------- admin: do students come back ----------
-- "came" on a day = a signed-in page view or any exercise that day (Tashkent). "practised" = an exercise (activity, kind <> carry).
create or replace function public.admin_return(pw text, p_days int) returns jsonb
language plpgsql stable security definer set search_path = public, extensions set statement_timeout = '25s' set work_mem = '32MB' set jit = off as $$
declare d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end; today date := tz_date(); d0 date := tz_date() - (d - 1); p0 date := tz_date() - (2 * d - 1); out jsonb;
begin
  perform admin_only(pw);
  -- rd: one row per student and day, two periods back (and 7 days more for the first week of the oldest new students)
  with rd as materialized (
    select sid, day, bool_or(prac) prac from (
      select sid, (at at time zone 'Asia/Tashkent')::date as day, false as prac from visits where sid is not null and at >= (p0 - 8)::timestamp at time zone 'Asia/Tashkent'
      union all
      select student_id, (created_at at time zone 'Asia/Tashkent')::date, true from activity where kind <> 'carry' and created_at >= (p0 - 8)::timestamp at time zone 'Asia/Tashkent') x
    group by 1, 2),
  s as materialized (
    select id, (created_at at time zone 'Asia/Tashkent')::date born, nullif(tg_chat, '') is not null tg, tg_bad, remind, tg_chan from students),
  r as materialized (select q.sid, q.day, q.prac, s.born from rd q join s on s.id = q.sid where q.day >= s.born),
  daily as (
    select g::date as day, count(r.sid) filter (where r.born = g::date) nw, count(r.sid) filter (where r.born < g::date) ol, count(r.sid) filter (where r.prac) pr
      from generate_series(d0, today, interval '1 day') g left join r on r.day = g::date group by 1),
  -- new students: the next day, and any of the 7 days after sign-up; only those whose days are already over
  co as (
    select case when s.born >= d0 then 'cur' else 'prev' end k, s.id, s.born,
           coalesce(bool_or(r.day = s.born + 1), false) r1, coalesce(bool_or(r.day between s.born + 1 and s.born + 7), false) r7
      from s left join r on r.sid = s.id where s.born >= p0 group by s.id, s.born),
  nw as (
    select k, count(*) n, count(*) filter (where born < today) n1, count(*) filter (where born < today and r1) d1,
           count(*) filter (where born < today - 6) n7, count(*) filter (where born < today - 6 and r7) d7 from co group by k),
  -- students who already had an account before the period
  ob as (
    select z.k, (select count(*) from s where s.born < z.a) n, count(distinct r.sid) back, count(distinct r.sid) filter (where r.prac) prac, count(r.sid) days
      from (values ('cur', d0, today), ('prev', p0, d0 - 1)) z(k, a, b) left join r on r.born < z.a and r.day between z.a and z.b group by z.k, z.a),
  ch as (
    select case when s.born >= d0 then 'new' else 'old' end k, s.id, s.tg,
           coalesce(bool_or(r.prac), false) prac,
           case when s.born >= d0 then coalesce(bool_or(r.day > s.born), false) else count(distinct r.day) > 1 end again,
           s.id in (select v.sid from visits v where v.sid is not null and v.view in ('pm_view', 'premium') and v.at >= d0::timestamp at time zone 'Asia/Tashkent') pm,
           s.id in (select p.student_id from pay_requests p where p.status = 'ok' and coalesce(p.decided_at, p.created_at) >= d0::timestamp at time zone 'Asia/Tashkent') pay
      from s left join r on r.sid = s.id and r.day >= d0 where s.born >= d0 or s.id in (select sid from r where day >= d0) group by s.id, s.born, s.tg),
  ms as (
    select b.slot, count(*) n, count(*) filter (where exists (select 1 from activity a where a.student_id = b.student_id and a.kind <> 'carry' and a.created_at between b.at and b.at + interval '4 hours')) ok
      from bot_slot b where b.tpl is not null and b.day >= d0 group by 1)
  select jsonb_build_object('days', d,
    'daily', (select jsonb_agg(jsonb_build_object('d', day, 'new', nw, 'old', ol, 'prac', pr) order by day) from daily),
    'new', (select coalesce(jsonb_object_agg(k, jsonb_build_object('n', n, 'n1', n1, 'd1', d1, 'n7', n7, 'd7', d7)), '{}') from nw),
    'old', (select jsonb_object_agg(k, jsonb_build_object('n', n, 'back', back, 'prac', prac, 'days', days)) from ob),
    'chain', (select coalesce(jsonb_object_agg(k, c), '{}') from (select k, jsonb_build_object('n', count(*), 'tg', count(*) filter (where tg), 'prac', count(*) filter (where prac),
        'again', count(*) filter (where again), 'pm', count(*) filter (where pm), 'pay', count(*) filter (where pay)) c from ch group by k) z),
    'bot', (select jsonb_build_object('all', count(*), 'tg', count(*) filter (where tg), 'on', count(*) filter (where tg and remind and tg_bad is null),
        'bad', count(*) filter (where tg and tg_bad is not null), 'chan', count(*) filter (where tg and tg_chan), 'nochan', count(*) filter (where tg and tg_chan = false)) from s),
    'msg', (select coalesce(jsonb_object_agg(slot, jsonb_build_object('n', n, 'ok', ok)), '{}') from ms)) into out;
  return out;
end $$;

revoke all on function public.students_tg_at(), public.students_tg_new(), public.chan_mark(text, boolean), public.rem2_cont(uuid), public.rem2_state0(uuid), public.rem2_state(uuid) from public, anon, authenticated;
grant execute on function public.chan_mark(text, boolean) to service_role;
revoke all on function public.admin_return(text, int) from public;
grant execute on function public.admin_return(text, int) to anon, authenticated;

select 'ok: retention_1226' as result;
