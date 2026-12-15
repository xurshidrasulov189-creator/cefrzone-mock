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

-- CEFRprep: payments fix (2026-12-12)
--   1. Revenue: a confirmed payment always has a sum. If the student left the amount empty (or 0),
--      the price of the chosen plan is used. Old confirmed payments without a sum are filled in too.
--   2. Payments page: the receipt picture stays available after ✅ / ❌ (also when you pressed it in Telegram).
--   3. Premium given by hand can record the sum paid, so it shows in the revenue too.
-- Run AFTER all the other files. Safe to run again.
-- Run once in Supabase (the CEFRprep project): SQL Editor -> New query -> paste everything -> Run.

alter table public.pay_requests add column if not exists days int;
alter table public.pay_requests add column if not exists by_hand boolean not null default false;

create or replace function public.plan_days(e jsonb) returns int
language sql immutable as $$ select coalesce(nullif(e->>'d', '')::int, nullif(e->>'m', '')::int * 30) $$;

-- Price of the plan with this many days (else the base price).
create or replace function public.plan_price(p_days int) returns int
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select (e->>'price')::int from jsonb_array_elements(coalesce((select plans from app_pay where id = 1), '[]'::jsonb)) e
      where plan_days(e) = p_days limit 1),
    (select price from app_pay where id = 1));
$$;

-- Receipt for a plan chosen by its length in days (the sum defaults to the plan price).
create or replace function public.pay_request_d(p_sid uuid, p_pin text, p_amount int, p_img text, p_days int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v_id bigint;
begin
  if not exists (select 1 from jsonb_array_elements(coalesce((select plans from app_pay where id = 1), '[]'::jsonb)) e
                 where plan_days(e) = p_days) then raise exception 'bad plan'; end if;
  v_id := pay_request(p_sid, p_pin, p_amount, p_img);
  update pay_requests set days = p_days, amount = coalesce(nullif(amount, 0), plan_price(p_days)) where id = v_id;
  return v_id;
end $$;

-- ✅ / ❌ (site and Telegram). ✅ gives the plan's days and makes sure the payment has a sum.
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
    update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = s.id returning * into s;
  end if;
  return jsonb_build_object('already', false, 'status', case when p_ok then 'ok' else 'no' end, 'name', s.name, 'until', s.premium_until, 'chat', s.tg_chat);
end $$;

-- Old confirmed payments that have no sum: use the plan price.
update public.pay_requests set amount = plan_price(coalesce(days, (select days from app_pay where id = 1)))
 where status = 'ok' and coalesce(amount, 0) = 0;

-- Payments page list: every receipt says if it has a picture; the picture itself is sent for waiting ones
-- and loaded on tap (a_pay_img) for the rest, so the page stays light.
create or replace function public.a_pay_list(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'cfg', (select to_jsonb(a) - 'id' from app_pay a where id = 1),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'sid', s.id, 'name', s.name, 'phone', s.phone, 'amount', p.amount,
        'status', p.status, 'at', p.created_at, 'decided', p.decided_at, 'days', coalesce(p.days, (select days from app_pay where id = 1)),
        'hand', p.by_hand, 'has_img', length(p.img) > 0,
        'img', case when p.status = 'new' then p.img end,
        'until', s.premium_until) order by p.created_at desc)
      from (select * from pay_requests order by created_at desc limit 100) p join students s on s.id = p.student_id), '[]'::jsonb),
    'premium', coalesce((select jsonb_agg(jsonb_build_object('sid', id, 'name', name, 'phone', phone, 'until', premium_until) order by premium_until desc)
      from students where premium_until > now()), '[]'::jsonb),
    'web', (select count(*) from students s join groups g on g.id = s.group_id where g.is_web),
    'revenue', jsonb_build_object(
      'today', (select coalesce(sum(amount), 0) from pay_requests where status = 'ok'
                 and decided_at >= date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'),
      'month', (select coalesce(sum(amount), 0) from pay_requests where status = 'ok'
                 and decided_at >= date_trunc('month', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'),
      'all', (select coalesce(sum(amount), 0) from pay_requests where status = 'ok'),
      'waiting', (select coalesce(sum(amount), 0) from pay_requests where status = 'new')));
end $$;

-- One receipt picture.
create or replace function public.a_pay_img(pw text, p_id bigint) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return (select nullif(img, '') from pay_requests where id = p_id);
end $$;

-- Premium by hand with the sum paid (cash, or a transfer the student did not upload).
-- The sum is saved as a confirmed payment, so it counts in the revenue. p_amount 0 = free, nothing saved.
create or replace function public.a_premium_paid(pw text, p_sid uuid, p_days int, p_amount int) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare u timestamptz;
begin
  perform admin_only(pw);
  if coalesce(p_days, 0) <= 0 then raise exception 'bad days'; end if;
  update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => p_days)
   where id = p_sid returning premium_until into u;
  if u is null then raise exception 'not found'; end if;
  if coalesce(p_amount, 0) > 0 then
    insert into pay_requests (student_id, amount, img, status, created_at, decided_at, days, by_hand)
    values (p_sid, p_amount, '', 'ok', now(), now(), p_days, true);
  end if;
  return u;
end $$;

-- The Telegram message to the admin is only for receipts with a picture (not for Premium by hand).
create or replace function public.pay_wake() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.status <> 'new' or coalesce(new.img, '') = '' then return new; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('pay', new.id, 'tok', new.tok),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return new;
exception when others then return new;
end $$;

revoke all on function public.plan_price(int), public.pay_apply(bigint, boolean), public.pay_wake(),
  public.a_pay_list(text), public.a_pay_img(text, bigint), public.a_premium_paid(text, uuid, int, int) from public, anon, authenticated;
grant execute on function public.a_pay_list(text), public.a_pay_img(text, bigint), public.a_premium_paid(text, uuid, int, int) to anon, authenticated;
grant execute on function public.pay_request_d(uuid, text, int, text, int) to anon, authenticated;
