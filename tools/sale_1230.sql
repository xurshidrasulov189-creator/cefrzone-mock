-- sale_1230.sql (2026-12-30, Islamov): New Year sale, only on 31 December 2026 (Tashkent day): Pro 37 000 (was 49 000), Max 99 000 (was 129 000),
-- Standard unchanged. Everyone who buys Max that day also gets a personal promo code: 15% off any plan of the online course.
-- Idempotent. Part of tools/pending_all.sql (after course_1229 and partner_1229); may also be run alone on a database that has them. No bot redeploy.
--
--   app_pay.sale  {id, on, from, to, p: {days: price}, promo: {d, pct, until}}. It starts by the button (sale_btn_1230.sql) and ends by the clock, app_pay.plans keep the usual prices.
--                 Off at once:  update public.app_pay set sale = sale || '{"on": false}' where id = 1;
--                 Code valid longer: update public.app_pay set sale = jsonb_set(sale, '{promo,until}', '"2027-06-01T00:00:00+05:00"') where id = 1;
--                                    update public.promo_codes set until = '2027-06-01T00:00:00+05:00';
--   The server sets the price of a receipt when it arrives, so a later approval changes nothing. After midnight the sale price still counts
--   for one hour (money sent in time) and for a corrected receipt within 48 hours after a refused sale receipt.
--   While the sale is cheaper, the 7-hour offer (119 000) is not shown and nobody's 7 hours start.
--   The partner's share is counted from pay_requests.amount, so from the sale price.
--   promo_codes   one per student, made when a Max receipt of the sale is approved (or Max is given by hand for money that day). It works only in the
--                 owner's account and by itself: course_plans returns it, course_buy lowers the sum. A student can buy the course once, so it is used once.
do $$ begin
  if to_regprocedure('public.offer_cfg()') is null or to_regprocedure('public.course_buy(uuid, text, text, text, int)') is null then
    raise exception 'Avval tools/pending_all.sql ni toʻliq ishga tushiring'; end if;
end $$;

alter table public.app_pay add column if not exists sale jsonb;
update public.app_pay set sale = '{"id": "ny27", "on": false, "from": "2026-12-31T00:00:00+05:00", "to": "2027-01-01T00:00:00+05:00", "p": {"30": 37000, "90": 99000},
  "promo": {"d": 90, "pct": 15, "until": "2027-04-01T00:00:00+05:00"}}'::jsonb where id = 1 and sale is null;
alter table public.pay_requests add column if not exists sale text;       -- the sale this payment belongs to
alter table public.course_pay add column if not exists promo text;        -- the code that lowered the sum

create table if not exists public.promo_codes (
  student_id uuid primary key references public.students(id) on delete cascade,
  code text not null unique,
  pct int not null check (pct between 1 and 90),
  until timestamptz not null,
  pay_id bigint,
  at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;                 -- no policies: only the functions below
revoke all on table public.promo_codes from public, anon, authenticated;

-- the sale price of a plan at a moment; null = no sale then
create or replace function public.sale_price(p_days int, p_at timestamptz default now()) returns int
language sql stable security definer set search_path = public, extensions as $$
  select (sale -> 'p' ->> p_days::text)::int from app_pay
   where id = 1 and coalesce((sale ->> 'on')::boolean, false) and p_at >= (sale ->> 'from')::timestamptz and p_at < (sale ->> 'to')::timestamptz
     and (sale -> 'p' ->> p_days::text)::int between 1 and plan_price(p_days) - 1 $$;

-- the plans with today's prices; `was` = the usual price
create or replace function public.sale_plans() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(case when sale_price(plan_days(e)) is null then e else e || jsonb_build_object('price', sale_price(plan_days(e)), 'was', (e ->> 'price')::int) end order by i), '[]'::jsonb)
    from app_pay a, jsonb_array_elements(coalesce(a.plans, '[]'::jsonb)) with ordinality q(e, i) where a.id = 1 $$;

-- tiers_1223 version; new: today's prices and the sale itself (false = switched off)
create or replace function public.prem_cfg() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'free_topics', coalesce((select free_topics from app_pay where id = 1), 5),
    'plan_bot', (select bot from app_fb where id = 1),
    'plans', sale_plans(),
    'sale', (select case when coalesce((sale ->> 'on')::boolean, false) then sale || jsonb_build_object('now', now()) else 'false'::jsonb end from app_pay where id = 1),
    'tiers', (select case when lim_n > 0 then tiers end from app_pay where id = 1),
    -- what comes free with every Max: the usual prices, shown crossed out (Islamov). books = 0 while the 4 files are not in the bot
    'max', jsonb_build_object('check', 50000, 'books', case when (select count(*) from book_files) = 4 then 316000 else 0 end));   -- 4 x 79 000 (Islamov 2026-12-30)
$$;

-- offer_1222 version; new: null while the sale price of that plan is not higher
create or replace function public.offer_cfg() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select a.offer || jsonb_build_object('was', plan_price((a.offer->>'d')::int))
    from app_pay a
   where a.id = 1 and coalesce((a.offer->>'on')::boolean, false)
     and (a.offer->>'price')::int > 0 and (a.offer->>'h')::numeric > 0
     and coalesce(sale_price((a.offer->>'d')::int) > (a.offer->>'price')::int, true)
     and exists (select 1 from jsonb_array_elements(coalesce(a.plans, '[]'::jsonb)) e
                  where plan_days(e) = (a.offer->>'d')::int and (e->>'price')::int > (a.offer->>'price')::int)
     and (select count(*) from book_files) = 4;
$$;

-- offer_1222 version; new: the sale
create or replace function public.pay_request_d(p_sid uuid, p_pin text, p_amount int, p_img text, p_days int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v_id bigint; c jsonb := offer_cfg(); v_offer boolean := false; e timestamptz; v_retry boolean; a app_pay; v_norm int := plan_price(p_days); v_sale int; v_sum int;
begin
  select * into a from app_pay where id = 1;
  if not exists (select 1 from jsonb_array_elements(coalesce(a.plans, '[]'::jsonb)) x where plan_days(x) = p_days) then raise exception 'bad plan'; end if;
  v_retry := offer_retry(p_sid);                              -- before the new receipt becomes the last one
  v_sale := sale_price(p_days);
  if v_sale is not null then                                  -- during the sale; the usual (or the offer's) price only when the page or the receipt is from before it
    v_sum := case when p_amount = v_norm or (p_days = (a.offer ->> 'd')::int and p_amount = (a.offer ->> 'price')::int and exists (select 1 from offer_win where student_id = p_sid)) then p_amount else v_sale end;
  elsif p_amount = (a.sale -> 'p' ->> p_days::text)::int then -- after it: money sent in time, or a corrected receipt
    v_sale := sale_price(p_days, now() - interval '1 hour');
    if v_sale is null then
      select sale_price(p_days, least(p.created_at, (a.sale ->> 'to')::timestamptz - interval '1 second')) into v_sale from (select * from pay_requests where student_id = p_sid order by created_at desc, id desc limit 1) p
       where p.sale = a.sale ->> 'id' and p.days = p_days and p.status = 'no' and p.decided_at > now() - interval '48 hours' and p.created_at < (a.sale ->> 'to')::timestamptz + interval '1 hour';
    end if;
    v_sum := v_sale;
  end if;
  v_id := pay_request(p_sid, p_pin, null, p_img);             -- checks the login (st_check) and the picture
  if v_sum is not null then
    update pay_requests set days = p_days, books = max_books(p_sid, p_days), amount = v_sum, sale = a.sale ->> 'id' where id = v_id;
    return v_id;
  end if;
  if c is not null and p_days = (c->>'d')::int
     and not exists (select 1 from pay_requests where student_id = p_sid and books and status = 'ok') then
    select ends_at into e from offer_win where student_id = p_sid;
    v_offer := coalesce(now() < e
      or (coalesce(p_amount, 0) between 1 and (c->>'price')::int and (now() < e + interval '1 hour' or v_retry)), false);
  end if;
  update pay_requests set days = p_days, books = v_offer or max_books(p_sid, p_days),
         amount = case when v_offer then (c->>'price')::int else v_norm end where id = v_id;
  return v_id;
end $$;

-- ---------- the promo code ----------
create or replace function public.promo_new(p_sid uuid, p_pay bigint) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare j jsonb := (select sale -> 'promo' from app_pay where id = 1); i int;
begin
  if j is null or (j ->> 'until')::timestamptz <= now() then return; end if;
  for i in 1..5 loop
    exit when exists (select 1 from promo_codes where student_id = p_sid);
    insert into promo_codes (student_id, code, pct, until, pay_id)
    values (p_sid, 'YANGI27-' || upper(encode(gen_random_bytes(3), 'hex')), (j ->> 'pct')::int, (j ->> 'until')::timestamptz, p_pay) on conflict do nothing;
  end loop;
end $$;

create or replace function public.pay_sale_trg() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if tg_when = 'BEFORE' then                                  -- given by hand for money on the day of the sale
    if new.by_hand and new.status = 'ok' and coalesce(new.amount, 0) > 0 and new.sale is null and sale_price(new.days) is not null then new.sale := (select sale ->> 'id' from app_pay where id = 1); end if;
    return new;
  end if;
  if new.status = 'ok' and new.sale is not null and new.days >= (select (sale -> 'promo' ->> 'd')::int from app_pay where id = 1) then perform promo_new(new.student_id, new.id); end if;
  return null;
end $$;
drop trigger if exists pay_sale_hand on public.pay_requests;
create trigger pay_sale_hand before insert on public.pay_requests for each row when (new.by_hand) execute function public.pay_sale_trg();
drop trigger if exists pay_sale_code on public.pay_requests;
create trigger pay_sale_code after insert or update of status on public.pay_requests for each row when (new.status = 'ok' and new.sale is not null) execute function public.pay_sale_trg();

-- the student's code while it works: not over, the course not bought yet
create or replace function public.course_promo(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('code', code, 'pct', pct, 'until', until) from promo_codes
   where student_id = p_id and now() < until and not exists (select 1 from course_members where student_id = p_id) $$;

create or replace function public.promo_mine(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; begin s := st_check(p_sid, p_pin); return course_promo(s.id); end $$;

-- small changes inside functions of other files (the text of the function in the database is changed, so the newest version stays)
create or replace function pg_temp.swap(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql as $$
declare s text := pg_get_functiondef(p_fn);
begin
  if position(p_to in s) > 0 then return; end if;
  if (length(s) - length(replace(s, p_from, ''))) / length(p_from) <> 1 then raise exception 'sale_1230: % has changed, look for: %', p_fn, p_from; end if;
  execute replace(s, p_from, p_to);
end $$;
select pg_temp.swap('public.course_plans(uuid, text, boolean)', '''retry'', course_retry(s.id),', '''retry'', course_retry(s.id), ''promo'', course_promo(s.id),');
select pg_temp.swap('public.course_buy(uuid, text, text, text, int)', 'v_sum := (c.plans -> p_plan ->> case when v_sale then ''now'' else ''full'' end)::int;',
  'v_sum := round((c.plans -> p_plan ->> case when v_sale then ''now'' else ''full'' end)::int * (100 - coalesce((course_promo(s.id) ->> ''pct'')::int, 0)) / 100.0)::int;');
select pg_temp.swap('public.course_buy(uuid, text, text, text, int)', 'insert into course_pay (student_id, plan, amount, sale, img) values (s.id, p_plan, v_sum, v_sale, v_img);',
  'insert into course_pay (student_id, plan, amount, sale, img, promo) values (s.id, p_plan, v_sum, v_sale, v_img, course_promo(s.id) ->> ''code'');');
select pg_temp.swap('public.course_buy(uuid, text, text, text, int)', 'else '' (toʻliq narx)'' end', 'else '' (toʻliq narx)'' end || coalesce('', promokod '' || (course_promo(s.id) ->> ''code'') || '' −'' || (course_promo(s.id) ->> ''pct'') || ''%'', '''')');
-- the page knows which refused receipt was one of the sale (48 hours from the refusal, only that plan)
select pg_temp.swap('public.reading_me(uuid, text)', '''status'', status, ''at'', created_at)', '''status'', status, ''at'', created_at, ''dec'', decided_at, ''days'', days, ''sale'', sale)');
-- the bot's automatic answer about prices (CRM) says today's prices
do $$ declare f regprocedure := to_regprocedure('public.crm_in(text, text, text)'); begin
  if f is not null and pg_get_functiondef(f) !~ 'sale_plans' then execute replace(pg_get_functiondef(f), '(select plans from app_pay where id = 1)', 'sale_plans()'); end if;
end $$;

-- receipts of the sale that came before this file was run: the site showed the sale price, the server wrote the usual one
update public.pay_requests p set sale = a.sale ->> 'id', amount = case when p.by_hand then p.amount else sale_price(p.days, p.created_at) end
  from public.app_pay a where a.id = 1 and p.sale is null and sale_price(p.days, p.created_at) is not null and (not p.by_hand or p.amount > 0);
select promo_new(p.student_id, p.id) from public.pay_requests p, public.app_pay a
 where a.id = 1 and p.sale = a.sale ->> 'id' and p.status = 'ok' and p.days >= (a.sale -> 'promo' ->> 'd')::int;

revoke all on function public.sale_price(int, timestamptz), public.sale_plans(), public.offer_cfg(), public.promo_new(uuid, bigint), public.pay_sale_trg(), public.course_promo(uuid) from public, anon, authenticated;
revoke all on function public.promo_mine(uuid, text), public.prem_cfg(), public.pay_request_d(uuid, text, int, text, int) from public;
grant execute on function public.promo_mine(uuid, text), public.prem_cfg(), public.pay_request_d(uuid, text, int, text, int) to anon, authenticated;

select (select sale is not null from public.app_pay where id = 1) and prem_cfg() ? 'sale' and to_regprocedure('public.promo_mine(uuid, text)') is not null
  and (select prosrc ~ 'course_promo' from pg_proc where proname = 'course_buy') and (select prosrc ~ 'course_promo' from pg_proc where proname = 'course_plans') and (select prosrc ~ 'decided_at' from pg_proc where proname = 'reading_me')
  and not has_table_privilege('anon', 'public.promo_codes', 'select') and not has_function_privilege('anon', 'public.course_promo(uuid)', 'execute') as aksiya_ready;
