-- CEFRprep lim20_1222 (2026-12-22, Islamov): the 10-day plan opens 20 tests in every section (Reading, Listening, Writing
-- tests 1-20 and the first 20 Speaking topics). 1 month and 3 months open everything. Safe to run any number of times,
-- but only inside tools/pending_all.sql: tiers_1223.sql re-creates some of its functions after it.
--
-- How it works
--   * students.prem_full: until when ALL tests are open. null = no limit was ever set, so everybody who had Premium before
--     this file keeps everything until it ends (they bought it as "all tests").
--   * pay_requests.lim: this receipt is for a limited plan. A trigger sets it when the plan length is stored, so receipts
--     sent before this file stay full.
--   * A limited plan bought on top of a full one starts after it: full until its end, then 20 tests. A full plan (or days
--     given by the admin) on top of a limited one opens everything at once; the limited days that are left come after it.
--   * The server refuses the keys: reading_key / listening_key for tests above the limit, and prem_key('writing' | 'bank').
--     Limited students get 'writing_a' / 'bank_a' = the first 20 only (files writing/tests_a.enc, bank/bank_a.enc,
--     tools/protect.py). Those two keys are made from the full key one way (sha256), so no key is written in the repo.
-- Settings: update public.app_pay set lim_n = 20, lim_days = 10 where id = 1;   -- lim_n = 0 switches the limit off.
--           Another lim_n also needs new writing/tests_a.enc and bank/bank_a.enc (LIM in tools/protect.py).

do $$ begin
  if to_regprocedure('public.offer_cfg()') is null then raise exception 'Avval pending_all.sql ni ishga tushiring (offer_1222 topilmadi)'; end if;
end $$;

-- >>> OLD-FILE-GUARD
do $$ begin
  if to_regprocedure('public.plan_tier(public.students)') is not null then
    raise exception 'Bu eski fayl (lim20_1222): uning oʻrniga pending_all.sql ni toʻliq ishga tushiring'; end if;
end $$;
-- <<< OLD-FILE-GUARD

alter table public.app_pay add column if not exists lim_n int not null default 20;
alter table public.app_pay add column if not exists lim_days int not null default 10;   -- plans up to this many days are limited
alter table public.students add column if not exists prem_full timestamptz;
alter table public.pay_requests add column if not exists lim boolean not null default false;

-- how many tests of a section are open: null = all. Only for students who have Premium (rd_premium).
create or replace function public.rd_lim(s public.students) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when a.lim_n > 0 and s.premium_until > now() and s.prem_full <= now()
               and not (coalesce(a.group_free, false) and not coalesce((select is_web from groups where id = s.group_id), true))
              then a.lim_n end
    from app_pay a where a.id = 1;
$$;

create or replace function public.pay_lim_mark() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.status = 'new' and new.days is not null then
    new.lim := coalesce((select a.lim_n > 0 and new.days <= a.lim_days from app_pay a where a.id = 1), false);
  end if;
  return new;
end $$;
drop trigger if exists pay_lim_mark on public.pay_requests;
create trigger pay_lim_mark before insert or update of days on public.pay_requests for each row execute function public.pay_lim_mark();

-- keeps prem_full right for every way Premium changes (payment, admin gift, removal). cp.lim = '1' is set by pay_apply only.
create or replace function public.prem_full_sync() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_from timestamptz := greatest(old.premium_until, now());   -- the new days are counted from here (greatest skips nulls)
begin
  if new.premium_until is null or new.premium_until <= v_from then       -- removed or shortened
    if new.prem_full is not null then new.prem_full := least(new.prem_full, greatest(new.premium_until, now())); end if;
  elsif coalesce(current_setting('cp.lim', true), '') = '1' then
    if new.prem_full is null then new.prem_full := v_from; end if;
  elsif new.prem_full is not null then
    new.prem_full := greatest(new.prem_full, now()) + (new.premium_until - v_from);
  end if;
  return new;
end $$;
drop trigger if exists prem_full_sync on public.students;
create trigger prem_full_sync before update of premium_until on public.students for each row
  when (new.premium_until is distinct from old.premium_until) execute function public.prem_full_sync();

-- pay_fix version + the limited plan
create or replace function public.pay_apply(p_id bigint, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r pay_requests; s students; d int;
begin
  select * into r from pay_requests where id = p_id for update;
  if r.id is null then raise exception 'not found'; end if;
  d := coalesce(r.days, (select days from app_pay where id = 1));
  select * into s from students where id = r.student_id;
  if r.status <> 'new' then return jsonb_build_object('already', true, 'status', r.status, 'name', s.name, 'until', s.premium_until); end if;
  update pay_requests set status = case when p_ok then 'ok' else 'no' end, decided_at = now(),
         amount = case when p_ok then coalesce(nullif(amount, 0), plan_price(d)) else amount end
   where id = r.id;
  if p_ok then
    perform set_config('cp.lim', case when r.lim then '1' else '' end, true);
    update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = s.id returning * into s;
    perform set_config('cp.lim', '', true);
  end if;
  return jsonb_build_object('already', false, 'status', case when p_ok then 'ok' else 'no' end, 'name', s.name, 'until', s.premium_until, 'chat', s.tg_chat);
end $$;

create or replace function public.reading_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return jsonb_build_object(
    'premium', rd_premium(s),
    'until', s.premium_until,
    'lim', rd_lim(s),
    'web', coalesce((select is_web from groups where id = s.group_id), false),
    'pay', (select jsonb_build_object('id', id, 'status', status, 'at', created_at) from pay_requests where student_id = s.id order by created_at desc limit 1),
    'done', coalesce((select jsonb_agg(jsonb_build_object('t', test_no, 'm', mode, 'p', part, 'c', correct, 'n', total, 'at', created_at) order by created_at)
                      from reading_attempts where student_id = s.id), '[]'::jsonb));
end $$;

create or replace function public.reading_key(p_sid uuid, p_pin text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_test > (select free_tests from app_pay where id = 1) and p_test is distinct from (week_mock()->>'r')::int then
    if not rd_premium(s) then raise exception 'premium required'; end if;
    if p_test > rd_lim(s) then raise exception 'plan limit'; end if;
  end if;
  return (select k from reading_keys where test_no = p_test);
end $$;

create or replace function public.listening_key(p_sid uuid, p_pin text, p_test int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if p_test > (select free_tests from app_pay where id = 1) and p_test is distinct from (week_mock()->>'l')::int then
    if not rd_premium(s) then raise exception 'premium required'; end if;
    if p_test > rd_lim(s) then raise exception 'plan limit'; end if;
  end if;
  return (select k from listening_keys where test_no = p_test);
end $$;

create or replace function public.prem_key(p_sid uuid, p_pin text, p_what text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  if not rd_premium(s) and not (p_what = 'bank' and coalesce((select free_topics from app_pay where id = 1), 5) > 5) then
    raise exception 'premium required';
  end if;
  if p_what in ('writing_a', 'bank_a') then
    return (select encode(sha256(convert_to(k || ':a20', 'utf8')), 'base64') from prem_keys where what = left(p_what, -2));
  end if;
  if p_what in ('writing', 'bank') and rd_lim(s) is not null
     and not (p_what = 'bank' and coalesce((select free_topics from app_pay where id = 1), 5) > 5) then raise exception 'plan limit'; end if;
  return (select k from prem_keys where what = p_what);
end $$;

-- duel.sql version + the limit (least() skips nulls = no limit)
create or replace function public.duel_join(p_sid uuid, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; h students; d duels; f int; mx int; wk int; both_p boolean; lm int; t int; p int; np int;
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
  lm := coalesce(least(rd_lim(s), rd_lim(h)), mx);      -- a 10-day plan plays with the first 20 tests
  with pool as (
    select tt, pp from generate_series(1, greatest(mx, f)) tt, generate_series(1, np) pp
    where ((both_p and tt <= lm) or tt <= f or tt = wk) and (d.part_pick is null or pp = d.part_pick)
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

-- same as in offer_1222.sql: the offer is also shown to students who have Premium now
create or replace function public.prem_offer(p_sid uuid, p_pin text, p_start boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c jsonb := offer_cfg(); w offer_win; st text := 'none'; own boolean;
begin
  if p_sid is null then
    return case when c is null then jsonb_build_object('state', 'none')
                else jsonb_build_object('state', 'guest', 'd', c->'d', 'price', c->'price', 'h', c->'h') end;
  end if;
  s := st_check(p_sid, p_pin);
  own := exists (select 1 from pay_requests where student_id = s.id and books and status = 'ok');
  if c is not null and not own then
    select * into w from offer_win where student_id = s.id;
    if w.student_id is null and p_start
       and (not rd_premium(s) or s.premium_until > now())
       and not exists (select 1 from pay_requests where student_id = s.id and status = 'new') then
      insert into offer_win (student_id, ends_at) values (s.id, now() + make_interval(secs => ((c->>'h')::numeric * 3600)::float8))
        on conflict (student_id) do nothing;
      select * into w from offer_win where student_id = s.id;
    end if;
    st := case when w.student_id is null then case when (not rd_premium(s) or s.premium_until > now())
                      and not exists (select 1 from pay_requests where student_id = s.id and status = 'new') then 'wait' else 'none' end
               when now() < w.ends_at then 'on'
               when offer_retry(s.id) then 'retry'
               when now() < w.ends_at + interval '1 hour' then 'grace'
               else 'over' end;
  end if;
  return jsonb_build_object('state', st, 'now', now(), 'v', 2) ||
    case when st = 'wait' then jsonb_build_object('d', c->'d', 'price', c->'price', 'h', c->'h') else '{}'::jsonb end ||
    case when st in ('on', 'retry', 'grace') then jsonb_build_object('d', c->'d', 'price', c->'price', 'h', c->'h', 'ends', w.ends_at) else '{}'::jsonb end ||
    jsonb_build_object('tg', s.tg_chat is not null) ||
    case when own then '{"books": "own"}'::jsonb
         when exists (select 1 from pay_requests where student_id = s.id and books and status = 'new') then '{"books": "wait"}'::jsonb
         else '{}'::jsonb end;
end $$;

revoke all on function public.rd_lim(public.students), public.pay_lim_mark(), public.prem_full_sync(), public.pay_apply(bigint, boolean)
  from public, anon, authenticated;
revoke all on function public.reading_me(uuid, text), public.reading_key(uuid, text, int), public.listening_key(uuid, text, int),
  public.prem_key(uuid, text, text), public.duel_join(uuid, text, text), public.prem_offer(uuid, text, boolean) from public;
grant execute on function public.reading_me(uuid, text), public.reading_key(uuid, text, int), public.listening_key(uuid, text, int),
  public.prem_key(uuid, text, text), public.duel_join(uuid, text, text), public.prem_offer(uuid, text, boolean) to anon, authenticated;

select 'ok: lim20_1222' as result, (select lim_n from public.app_pay where id = 1) as lim, (select count(*) from public.book_files) || '/4 kitob' as books;
