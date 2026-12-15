-- >>> OLD-FILE-GUARD (2026-12-16; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u login / toʻlov / admin kalit funksiyalarining
--     eski (kuchsiz) versiyasini qaytaradi. Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. On a database that already has the security fixes (function adm_blocked exists) it stops at once
--     and changes nothing (the SQL Editor runs the whole file as one transaction). Fresh database: runs normally.
do $guard$
begin
  if to_regprocedure('public.adm_blocked()') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD

-- CEFRprep 2026-12-13: "Doʻst bilan duel" — two students do the same Reading or Listening part at the same time.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Needs: reading_setup.sql, listening_setup.sql, groups_setup.sql (week_start, st_check), weekly_mock.sql (week_mock).
--
-- Flow: A calls duel_new → gets a 6-letter code and shares the link (?duel=CODE). B opens it and calls duel_join:
-- the server picks the test + part (free tests 1–3 and this week's free mock for everyone; any test when both
-- players have Premium; parts they already met in a duel are avoided) and sets start_at = now() + 8 s.
-- Both poll duel_state every ~2 s, send the number of answered questions with duel_prog and the result with
-- duel_done. Winner: more correct answers; equal → the one who finished sooner (server time). After
-- start_at + limit (+1 min grace) a player who did not finish loses.

create table if not exists public.duels (
  code text primary key,
  kind text not null check (kind in ('r', 'l')),
  part_pick int,                       -- the part A asked for (null = random)
  a uuid not null references public.students(id) on delete cascade,
  b uuid references public.students(id) on delete cascade,
  test_no int, part int,
  lim int,                             -- seconds allowed
  created_at timestamptz not null default now(),
  start_at timestamptz,
  a_prog int not null default 0, b_prog int not null default 0,
  a_c int, a_n int, a_at timestamptz,
  b_c int, b_n int, b_at timestamptz,
  next_code text,                      -- rematch
  left_by uuid                         -- the player who gave up
);
create index if not exists duels_a on public.duels (a, created_at desc);
create index if not exists duels_b on public.duels (b, created_at desc);
alter table public.duels enable row level security;   -- no policies: only the functions below touch it

create or replace function public.duel_name(p_id uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select split_part(name, ' ', 1) || coalesce(' ' || nullif(left(split_part(name, ' ', 2), 1), '') || '.', '')
  from students where id = p_id;
$$;

-- the full picture for one player (also used by every write function as its return value)
create or replace function public.duel_view(d public.duels, me uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare ia boolean := d.a = me; mc int; oc int; mat timestamptz; oat timestamptz; dl timestamptz; st text; win text;
begin
  mc := case when ia then d.a_c else d.b_c end;  oc := case when ia then d.b_c else d.a_c end;
  mat := case when ia then d.a_at else d.b_at end; oat := case when ia then d.b_at else d.a_at end;
  dl := d.start_at + make_interval(secs => coalesce(d.lim, 900) + 60);
  st := case when d.b is null then case when d.created_at < now() - interval '1 day' then 'expired' else 'wait' end
             when d.left_by is not null then 'done'
             when mat is not null and oat is not null then 'done'
             when now() > dl then 'done'
             when now() < d.start_at then 'count' else 'run' end;
  if st = 'done' then
    win := case
      when d.left_by is not null then case when d.left_by = me then 'lose' else 'win' end
      when mat is null and oat is null then 'none'
      when oat is null then 'win' when mat is null then 'lose'
      when mc > oc then 'win' when mc < oc then 'lose'
      when mat < oat then 'win' when mat > oat then 'lose' else 'draw' end;
  end if;
  return jsonb_build_object(
    'code', d.code, 'kind', d.kind, 'st', st, 'host', ia, 'test', d.test_no, 'part', d.part, 'lim', d.lim,
    'start', d.start_at, 'now', now(), 'next', d.next_code, 'win', win, 'left', d.left_by is not null,
    'me', jsonb_build_object('name', duel_name(me), 'prog', case when ia then d.a_prog else d.b_prog end, 'c', mc,
          'n', case when ia then d.a_n else d.b_n end, 'secs', round(extract(epoch from mat - d.start_at))),
    'op', case when d.b is null then null else jsonb_build_object('name', duel_name(case when ia then d.b else d.a end),
          'prog', case when ia then d.b_prog else d.a_prog end,
          'c', case when st = 'done' then oc end, 'n', case when ia then d.b_n else d.a_n end,
          'fin', oat is not null, 'secs', case when st = 'done' then round(extract(epoch from oat - d.start_at)) end) end);
end $$;

create or replace function public.duel_get(p_sid uuid, p_pin text, p_code text) returns public.duels
language plpgsql security definer set search_path = public, extensions as $$
declare s students; d duels;
begin
  s := st_check(p_sid, p_pin);
  select * into d from duels where code = upper(p_code);
  if d.code is null then raise exception 'duel not found'; end if;
  if s.id <> d.a and s.id is distinct from d.b then raise exception 'not your duel'; end if;
  return d;
end $$;

-- A creates a duel (Reading 'r' or Listening 'l', part 1–5 / 1–6 or null for a random part)
create or replace function public.duel_new(p_sid uuid, p_pin text, p_kind text, p_part int default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c text; d duels; i int;
begin
  s := st_check(p_sid, p_pin);
  if p_kind not in ('r', 'l') then raise exception 'bad input'; end if;
  if p_part is not null and (p_part < 1 or p_part > case when p_kind = 'r' then 5 else 6 end) then raise exception 'bad input'; end if;
  if (select count(*) from duels where a = s.id and created_at > now() - interval '1 day') >= 30 then raise exception 'too many duels'; end if;
  for i in 1..20 loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from duels where code = c);
  end loop;
  insert into duels (code, kind, part_pick, a) values (c, p_kind, p_part, s.id) returning * into d;
  return duel_view(d, s.id);
end $$;

-- B joins with the code: the server picks the test and part and the start time
create or replace function public.duel_join(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; h students; d duels; f int; mx int; wk int; both_p boolean; t int; p int; np int;
begin
  s := st_check(p_sid, p_pin);
  select * into d from duels where code = upper(p_code) for update;
  if d.code is null then raise exception 'duel not found'; end if;
  if d.a = s.id or d.b = s.id then return duel_view(d, s.id); end if;           -- my own / already joined
  if d.b is not null then raise exception 'duel is full'; end if;
  if d.created_at < now() - interval '1 day' then raise exception 'duel expired'; end if;
  select * into h from students where id = d.a;
  f := coalesce((select free_tests from app_pay where id = 1), 3);
  np := case when d.kind = 'r' then 5 else 6 end;
  if d.kind = 'r' then mx := coalesce((select max(test_no) from reading_keys), f); else mx := coalesce((select max(test_no) from listening_keys), f); end if;
  begin wk := (week_mock() ->> d.kind)::int; exception when others then wk := null; end;
  both_p := rd_premium(s) and rd_premium(h);
  with pool as (
    select tt, pp from generate_series(1, greatest(mx, f)) tt, generate_series(1, np) pp
    where (both_p or tt <= f or tt = wk) and (d.part_pick is null or pp = d.part_pick)
  ), used as (
    select test_no tt, part pp from duels where kind = d.kind and test_no is not null and (a in (s.id, h.id) or b in (s.id, h.id))
  )
  select tt, pp into t, p from pool
  order by (select count(*) from used u where u.tt = pool.tt and u.pp = pool.pp), random() limit 1;
  update duels set b = s.id, test_no = t, part = p, start_at = now() + interval '8 seconds',
    lim = case when kind = 'r' then case p when 1 then 600 when 2 then 720 when 3 then 720 else 900 end else 600 end
  where code = d.code returning * into d;
  return duel_view(d, s.id);
end $$;

create or replace function public.duel_state(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels;
begin
  d := duel_get(p_sid, p_pin, p_code);
  return duel_view(d, p_sid);
end $$;

-- answered-questions counter while the part runs (what the friend sees live)
create or replace function public.duel_prog(p_sid uuid, p_pin text, p_code text, p_n int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels;
begin
  d := duel_get(p_sid, p_pin, p_code);
  if d.start_at is not null and now() >= d.start_at - interval '2 seconds' then
    if d.a = p_sid then update duels set a_prog = greatest(0, least(p_n, 20)) where code = d.code and a_at is null returning * into d;
    else update duels set b_prog = greatest(0, least(p_n, 20)) where code = d.code and b_at is null returning * into d; end if;
  end if;
  return duel_view(d, p_sid);
end $$;

-- my result (first one counts)
create or replace function public.duel_done(p_sid uuid, p_pin text, p_code text, p_c int, p_n int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels;
begin
  d := duel_get(p_sid, p_pin, p_code);
  if d.start_at is null or now() < d.start_at then raise exception 'not started'; end if;
  if p_n < 1 or p_n > 20 or p_c < 0 or p_c > p_n then raise exception 'bad input'; end if;
  if now() <= d.start_at + make_interval(secs => d.lim + 60) and d.left_by is null then
    if d.a = p_sid then update duels set a_c = p_c, a_n = p_n, a_at = now(), a_prog = p_n where code = d.code and a_at is null returning * into d;
    else update duels set b_c = p_c, b_n = p_n, b_at = now(), b_prog = p_n where code = d.code and b_at is null returning * into d; end if;
  end if;
  select * into d from duels where code = d.code;
  return duel_view(d, p_sid);
end $$;

-- give up (or cancel a duel nobody joined yet)
create or replace function public.duel_leave(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels;
begin
  d := duel_get(p_sid, p_pin, p_code);
  if d.b is null then delete from duels where code = d.code; return jsonb_build_object('st', 'gone'); end if;
  update duels set left_by = p_sid where code = d.code and left_by is null
    and ((a = p_sid and a_at is null) or (b = p_sid and b_at is null)) and (a_at is null or b_at is null) returning * into d;
  select * into d from duels where code = upper(p_code);
  return duel_view(d, p_sid);
end $$;

-- rematch: a new duel with the same kind; the friend sees it as "next" and joins it with one tap
create or replace function public.duel_again(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d duels; r jsonb;
begin
  d := duel_get(p_sid, p_pin, p_code);
  if d.next_code is not null then return duel_join(p_sid, p_pin, d.next_code); end if;
  r := duel_new(p_sid, p_pin, d.kind, d.part_pick);
  update duels set next_code = r->>'code' where code = d.code and next_code is null;
  return r;
end $$;

-- my last duels and the score
create or replace function public.duel_my(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; L jsonb;
begin
  s := st_check(p_sid, p_pin);
  select coalesce(jsonb_agg(v order by (v->>'start') desc nulls last), '[]'::jsonb) into L from (
    select duel_view(d, s.id) v from duels d where (d.a = s.id or d.b = s.id) and d.b is not null
    order by d.created_at desc limit 30) z;
  return jsonb_build_object('list', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select x from jsonb_array_elements(L) x limit 10) y),
    'w', (select count(*) from jsonb_array_elements(L) x where x->>'win' = 'win'),
    'l', (select count(*) from jsonb_array_elements(L) x where x->>'win' = 'lose'),
    'd', (select count(*) from jsonb_array_elements(L) x where x->>'win' = 'draw'));
end $$;

revoke all on function public.duel_name(uuid), public.duel_view(public.duels, uuid), public.duel_get(uuid, text, text) from public, anon, authenticated;
revoke all on function public.duel_new(uuid, text, text, int), public.duel_join(uuid, text, text), public.duel_state(uuid, text, text),
  public.duel_prog(uuid, text, text, int), public.duel_done(uuid, text, text, int, int), public.duel_leave(uuid, text, text),
  public.duel_again(uuid, text, text), public.duel_my(uuid, text) from public;
grant execute on function public.duel_new(uuid, text, text, int), public.duel_join(uuid, text, text), public.duel_state(uuid, text, text),
  public.duel_prog(uuid, text, text, int), public.duel_done(uuid, text, text, int, int), public.duel_leave(uuid, text, text),
  public.duel_again(uuid, text, text), public.duel_my(uuid, text) to anon, authenticated;
