-- CEFRprep offer_1222 (2026-12-22, Islamov): the 3-month plan for 119 000 soʻm + 4 printed-style mock books (PDF) as a bonus,
-- for ONE real 7-hour window (5 hours until 2026-12-23) per student. After it: the normal price (129 000), no books, and the window never comes back.
-- Do not run this file alone: it is part of tools/pending_all.sql (LAST group, it re-creates pay_request_d and pay_job).
-- Safe to run any number of times.
--
-- How it works
--   * The window starts when a logged-in student first opens the Premium or payment page (prem_offer with p_start = true) and
--     is stored in offer_win, so a refresh, another device or a new browser does not restart it.
--   * It is switched on only when all 4 book files are in the bot (book_files): nothing is promised that cannot be delivered.
--   * Also for students who have Premium now (they extend it; 2026-12-22). Not for centre groups with free access.
--   * pay_request_d decides the price itself. A receipt counts as the offer: inside the window; up to 1 hour after it when the
--     sum is the offer price (the money was sent in time, the receipt came late); or as a corrected receipt within 48 hours
--     after a rejected offer receipt that was itself sent in the window or that hour (so a retry cannot renew itself).
--   * Books: pay_requests.books = true -> after the admin's ✅ the student bot sends the 4 PDFs by Telegram file_id.
-- Settings: update public.app_pay set offer = offer || '{"on": false}' where id = 1;   -- switch the offer off
--           update public.app_pay set offer = offer || '{"price": 119000, "h": 7}' where id = 1;
-- >>> OLD-FILE-GUARD (2026-12-24; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u yangi tuzatishlarni eskisiga qaytaradi.
--     Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. A later file has newer versions of its functions: on such a database it stops at once and changes nothing.
do $guard$
begin
  if to_regprocedure('public.tcheck_send(uuid, text, bigint, text)') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD

alter table public.app_pay add column if not exists offer jsonb;
update public.app_pay set offer = '{"on": true, "d": 90, "price": 119000, "h": 7}'::jsonb where id = 1 and offer is null;
alter table public.pay_requests add column if not exists books boolean not null default false;
alter table public.pay_requests add column if not exists books_sent timestamptz;

create table if not exists public.offer_win (
  student_id uuid primary key references public.students(id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null
);
alter table public.offer_win enable row level security;      -- no policies: only the functions below
revoke all on table public.offer_win from public, anon, authenticated;

create table if not exists public.book_files (
  k text primary key check (k in ('listening', 'reading', 'writing', 'speaking')),
  file_id text not null,                                     -- Telegram file_id of the student bot (useless without its token)
  at timestamptz not null default now()
);
alter table public.book_files enable row level security;
revoke all on table public.book_files from public, anon, authenticated;

-- the offer settings when it can be sold now, else null
create or replace function public.offer_cfg() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select a.offer || jsonb_build_object('was', plan_price((a.offer->>'d')::int))
    from app_pay a
   where a.id = 1 and coalesce((a.offer->>'on')::boolean, false)
     and (a.offer->>'price')::int > 0 and (a.offer->>'h')::numeric > 0
     and exists (select 1 from jsonb_array_elements(coalesce(a.plans, '[]'::jsonb)) e
                  where plan_days(e) = (a.offer->>'d')::int and (e->>'price')::int > (a.offer->>'price')::int)
     and (select count(*) from book_files) = 4;
$$;

-- what the page shows. state: none | guest | wait (not started yet, p_start = false) | on (with ends) | retry (corrected receipt) |
-- grace (up to 1 hour after the end: only for money already sent) | over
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

-- the last receipt was an offer receipt, rejected less than 48 hours ago: a corrected one keeps the price
create or replace function public.offer_retry(p_sid uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select p.books and p.amount < plan_price(p.days) and p.status = 'no' and p.decided_at > now() - interval '48 hours'
                         and p.created_at < (select w.ends_at + interval '1 hour' from offer_win w where w.student_id = p_sid)
                     from pay_requests p where p.student_id = p_sid order by p.created_at desc, p.id desc limit 1), false);
$$;

-- the 4 books come with every Max (2026-12-23, Islamov), once per student, when all 4 files are in the bot
create or replace function public.max_books(p_sid uuid, p_days int) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select p_days >= 90 and (select count(*) from book_files) = 4
     and not exists (select 1 from pay_requests where student_id = p_sid and books and status = 'ok');
$$;

create or replace function public.pay_request_d(p_sid uuid, p_pin text, p_amount int, p_img text, p_days int) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v_id bigint; c jsonb := offer_cfg(); v_offer boolean := false; e timestamptz; v_retry boolean;
begin
  if not exists (select 1 from jsonb_array_elements(coalesce((select plans from app_pay where id = 1), '[]'::jsonb)) x
                 where plan_days(x) = p_days) then raise exception 'bad plan'; end if;
  v_retry := offer_retry(p_sid);                              -- before the new receipt becomes the last one
  v_id := pay_request(p_sid, p_pin, null, p_img);             -- checks the login (st_check) and the picture
  if c is not null and p_days = (c->>'d')::int
     and not exists (select 1 from pay_requests where student_id = p_sid and books and status = 'ok') then
    select ends_at into e from offer_win where student_id = p_sid;
    v_offer := coalesce(now() < e
      or (coalesce(p_amount, 0) between 1 and (c->>'price')::int and (now() < e + interval '1 hour' or v_retry)), false);
  end if;
  update pay_requests set days = p_days, books = v_offer or max_books(p_sid, p_days),
         amount = case when v_offer then (c->>'price')::int else plan_price(p_days) end where id = v_id;
  return v_id;
end $$;

create or replace function public.pay_job(p_id bigint, p_tok text) returns jsonb
language sql security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', p.id, 'name', s.name, 'phone', s.phone, 'amount', p.amount, 'img', p.img, 'status', p.status,
         'at', p.created_at, 'days', coalesce(p.days, (select days from app_pay where id = 1)), 'admin', (select chat from app_tg where id = 1),
         'chat', s.tg_chat, 'until', s.premium_until, 'books', p.books,
         'dup', p.books and exists (select 1 from pay_requests q where q.student_id = p.student_id and q.id <> p.id and q.books and q.status in ('new', 'ok')))
  from pay_requests p join students s on s.id = p.student_id where p.id = p_id and p.tok = p_tok;
$$;

-- ---------- bot only ----------
-- the admin sends the 4 PDFs to the student bot once
create or replace function public.book_save(p_from text, p_k text, p_file_id text) returns int
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_from is null or p_from <> coalesce((select chat from app_tg where id = 1), '-') then raise exception 'not admin'; end if;
  insert into book_files (k, file_id) values (p_k, p_file_id)
    on conflict (k) do update set file_id = excluded.file_id, at = now();
  return (select count(*) from book_files);
end $$;

-- books for this Telegram chat. p_auto: only when they were not sent yet (claims them, so two calls never send twice);
-- otherwise (/kitob) every time the owner asks.
create or replace function public.books_take(p_chat text, p_auto boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_ids bigint[]; v_own boolean;
begin
  select count(*) > 0 into v_own from pay_requests p join students s on s.id = p.student_id
   where s.tg_chat = p_chat and p.books and p.status = 'ok';
  if not v_own then return jsonb_build_object('own', false); end if;
  if (select count(*) from book_files) < 4 then return jsonb_build_object('own', true, 'files', '[]'::jsonb); end if;
  with u as (update pay_requests p set books_sent = now() from students s
              where s.id = p.student_id and s.tg_chat = p_chat and p.books and p.status = 'ok' and p.books_sent is null returning p.id)
  select array_agg(id) into v_ids from u;
  if p_auto and v_ids is null then return jsonb_build_object('own', true, 'sent', true); end if;
  return jsonb_build_object('own', true, 'ids', coalesce(to_jsonb(v_ids), '[]'::jsonb), 'files',
    (select jsonb_agg(jsonb_build_object('k', k, 'f', file_id) order by k) from book_files));
end $$;

-- sending failed: allow the next try
create or replace function public.books_undo(p_ids bigint[]) returns void
language sql security definer set search_path = public, extensions as $$
  update pay_requests set books_sent = null where id = any(p_ids) and books;
$$;

revoke all on function public.max_books(uuid, int), public.offer_cfg(), public.offer_retry(uuid), public.pay_job(bigint, text), public.book_save(text, text, text),
  public.books_take(text, boolean), public.books_undo(bigint[]) from public, anon, authenticated;
grant execute on function public.pay_job(bigint, text), public.book_save(text, text, text), public.books_take(text, boolean),
  public.books_undo(bigint[]) to service_role;
revoke all on function public.prem_offer(uuid, text, boolean) from public;
grant execute on function public.prem_offer(uuid, text, boolean), public.pay_request_d(uuid, text, int, text, int) to anon, authenticated;

select 'ok: offer_1222' as result, (select count(*) from public.book_files) || '/4 kitob' as books;
