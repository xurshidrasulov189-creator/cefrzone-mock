-- CEFRprep sales_1223 (2026-12-23, Islamov): 7-hour offer, receipts that keep ringing until the admin answers, Telegram
-- log-in on the website, and the one-week sales report. Part of tools/pending_all.sql (LAST group: it re-creates pay_job).
-- Safe to run any number of times.
--
--   1. Offer window 5 h -> 7 h. Windows that are still running get the 2 extra hours; a finished window never starts again.
--   2. Receipts: the admin gets every receipt at once (as before). If nobody pressed a button, it is sent again after
--      ~2, 5 and 15 minutes (cron cp-pay-ring, every minute, at most 3 times); if the first message was lost, after ~1 minute.
--   3. web_login_*: "log in with Telegram" in a normal browser. The page gets a code (goes into the bot link) and a secret
--      (stays in that browser) and shows a 2-digit number. In the bot the student picks the same number out of three: one try.
--      Only then the browser that holds the secret can take the session, once, within 10 minutes.
--      The bot message keeps a "not me, log out" button for a day (web_login_undo).
--      The button appears on the site only after the new bot said it can do this (bot_can).
--   4. sales_week_*: on 2026-12-30 09:10 Tashkent the admin bot sends "7 days before / 7 days after 23 December".

do $$ begin
  if to_regprocedure('public.offer_cfg()') is null then raise exception 'Avval pending_all.sql ni toʻliq ishga tushiring (offer_1222 topilmadi)'; end if;
end $$;

-- ---------- 1. seven hours ----------
update public.app_pay set offer = offer || '{"h": 7}'::jsonb where id = 1 and (offer ->> 'h')::numeric = 5;
update public.offer_win set ends_at = started_at + interval '7 hours'
 where ends_at > now() and ends_at < started_at + interval '7 hours'
   and (select (offer ->> 'h')::numeric from public.app_pay where id = 1) = 7;

-- ---------- 2. receipts ----------
alter table public.pay_requests add column if not exists job_at timestamptz;             -- when the bot first asked for this receipt
alter table public.pay_requests add column if not exists told_at timestamptz;            -- the student was told "receipt received"
alter table public.pay_requests add column if not exists rang int not null default 0;    -- how many times it was sent again
alter table public.pay_requests add column if not exists rang_at timestamptz;

-- offer_1222 version + first (the bot tells the student once) and rang (the admin sees "still waiting")
create or replace function public.pay_job(p_id bigint, p_tok text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare p pay_requests; s students; v_first boolean;
begin
  select * into p from pay_requests where id = p_id and tok = p_tok;
  if p.id is null then return null; end if;
  v_first := p.told_at is null;
  update pay_requests set job_at = now() where id = p.id and job_at is null;
  select * into s from students where id = p.student_id;
  return jsonb_build_object('id', p.id, 'name', s.name, 'phone', s.phone, 'amount', p.amount, 'img', p.img, 'status', p.status,
    'at', p.created_at, 'days', coalesce(p.days, (select days from app_pay where id = 1)), 'admin', (select chat from app_tg where id = 1),
    'chat', s.tg_chat, 'until', s.premium_until, 
    -- a waiting receipt: only a real offer receipt is marked for the admin (books now come with every Max)
    'books', p.books and (p.status <> 'new' or p.amount < plan_price(p.days)), 'first', v_first, 'rang', p.rang,
    'dup', p.books and p.amount < plan_price(p.days) and exists (select 1 from pay_requests q where q.student_id = p.student_id and q.id <> p.id
      and q.books and q.amount < plan_price(q.days) and q.status in ('new', 'ok')));
end $$;

-- the bot, after the admin really got the photo: true only once, then the student is told
create or replace function public.pay_told(p_id bigint, p_tok text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  update pay_requests set told_at = now() where id = p_id and tok = p_tok and told_at is null;
  return found;
end $$;

create or replace function public.pay_ring() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r record; n int := 0; u text := (select fn_url from app_fb where id = 1);
begin
  if coalesce(u, '') = '' then return 0; end if;
  for r in
    update pay_requests p set rang = p.rang + 1, rang_at = now()
     where p.status = 'new' and coalesce(p.img, '') <> '' and p.created_at > now() - interval '6 hours' and p.rang < 3
       and case when p.job_at is null then coalesce(p.rang_at, p.created_at) < now() - interval '45 seconds'
                else p.created_at < now() - (case p.rang when 0 then interval '100 seconds' when 1 then interval '5 minutes' else interval '15 minutes' end)
                     and coalesce(p.rang_at, p.job_at) < now() - interval '90 seconds' end
    returning p.id, p.tok
  loop
    perform net.http_post(url := u, body := jsonb_build_object('pay', r.id, 'tok', r.tok),
      headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
    n := n + 1;
  end loop;
  return n;
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-pay-ring';
select cron.schedule('cp-pay-ring', '* * * * *', 'select public.pay_ring()');

-- ---------- 3. Telegram log-in on the website ----------
create table if not exists public.bot_can (k text primary key, at timestamptz not null default now());   -- what the live bot can do
alter table public.bot_can enable row level security;
revoke all on table public.bot_can from public, anon, authenticated;

create table if not exists public.web_login (
  code_hash text primary key,                 -- sha256 of the code in the bot link
  secret_hash text not null,                  -- sha256 of the secret that stays in the browser
  num int not null,
  opts int[] not null,
  uid text,                                   -- Telegram id, set by the bot when Start is pressed
  uname text,
  status text not null default 'new' check (status in ('new', 'shown', 'ok', 'no', 'done')),
  sess text,                                  -- hash of the session that was given, so the owner of the Telegram can end it from the bot
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index if not exists web_login_at on public.web_login (created_at);
alter table public.web_login enable row level security;     -- no policies: only the functions below
revoke all on table public.web_login from public, anon, authenticated;

create or replace function public.wl_hash(t text) returns text
language sql immutable set search_path = public, extensions as $$ select encode(extensions.digest(coalesce(t, ''), 'sha256'), 'hex') $$;

create or replace function public.bot_mark(p_k text) returns void
language sql security definer set search_path = public, extensions as $$
  insert into bot_can (k) values (left(p_k, 20)) on conflict (k) do update set at = now();
$$;

create or replace function public.web_login_ready() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from bot_can where k = 'wl') and coalesce((select bot from app_fb where id = 1), '') <> '';
$$;

create or replace function public.web_login_new() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c text := encode(extensions.gen_random_bytes(20), 'hex'); s text := encode(extensions.gen_random_bytes(32), 'hex'); o int[];
  b bytea := extensions.gen_random_bytes(1);
begin
  if not web_login_ready() then raise exception 'off'; end if;
  if rate_add('wl:ip:' || md5(coalesce(att_ip(), '?')), 600, 1) > 20 then raise exception 'busy'; end if;   -- phone networks share one address, so not lower
  delete from web_login where created_at < now() - interval '1 day' or (expires_at < now() and status <> 'done');
  if (select count(*) from web_login where created_at > now() - interval '1 minute') >= 300 then raise exception 'busy'; end if;
  select array_agg(n) into o from (select n from generate_series(10, 99) n order by extensions.gen_random_bytes(8) limit 3) x;
  insert into web_login (code_hash, secret_hash, num, opts) values (wl_hash(c), wl_hash(s), o[1 + get_byte(b, 0) % 3], o);
  return jsonb_build_object('code', c, 'secret', s, 'num', o[1 + get_byte(b, 0) % 3], 'bot', (select bot from app_fb where id = 1), 'sec', 600);
end $$;

-- bot: Start was pressed with this code. The first Telegram that opens the link keeps it.
create or replace function public.web_login_open(p_code text, p_uid text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w web_login;
begin
  if p_uid is null or p_uid !~ '^[0-9]{3,20}$' then return null; end if;
  if rate_add('wl:u:' || p_uid, 3600, 1) > 10 then return null; end if;
  update web_login set uid = p_uid, status = 'shown'
   where code_hash = wl_hash(p_code) and expires_at > now() and (status = 'new' or (status = 'shown' and uid = p_uid)) returning * into w;
  if w.code_hash is null then return null; end if;
  return jsonb_build_object('opts', to_jsonb(w.opts), 'name', (select name from students where tg_uid = p_uid or tg_chat = p_uid order by (tg_uid = p_uid) desc nulls last, last_seen desc nulls last limit 1));
end $$;

-- bot: a number was picked (one try) or "not me" (p_n = 0)
create or replace function public.web_login_pick(p_code text, p_uid text, p_name text, p_n int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare st text;
begin
  update web_login set status = case when p_n = num then 'ok' else 'no' end, uname = left(p_name, 80)
   where code_hash = wl_hash(p_code) and uid = p_uid and status = 'shown' and expires_at > now() returning status into st;
  if st is null and p_n > 0 then                 -- a double tap on the right number is still "ok"
    select 'ok' into st from web_login where code_hash = wl_hash(p_code) and uid = p_uid and num = p_n and status in ('ok', 'done');
  end if;
  return coalesce(st, 'gone');
end $$;

-- browser: waiting -> {"state": "wait"}; refused or too old -> {"state": "gone"}; picked right -> the session, once.
-- The same browser may ask again for 60 seconds (the answer was lost on a slow network): the first session is replaced.
create or replace function public.web_login_take(p_code text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w web_login; r jsonb;
begin
  select * into w from web_login where code_hash = wl_hash(p_code) and secret_hash = wl_hash(p_secret) for update;
  if w.code_hash is null then return '{"state": "gone"}'::jsonb; end if;
  if (w.status = 'ok' and w.expires_at > now()) or (w.status = 'done' and w.sess is not null and w.taken_at > now() - interval '60 seconds') then
    if w.sess is not null then delete from student_sessions where tok_hash = w.sess; end if;
    r := tg_login(w.uid, w.uname);
    update web_login set status = 'done', taken_at = coalesce(taken_at, now()),
           sess = (select x.tok_hash from student_sessions x where x.tok_hash = encode(extensions.digest(r ->> 'tok', 'sha256'), 'hex'))
     where code_hash = w.code_hash;
    return r || '{"state": "ok"}'::jsonb;
  end if;
  return jsonb_build_object('state', case when w.status in ('new', 'shown') and w.expires_at > now() then 'wait' else 'gone' end);
end $$;

-- bot: "that was not me" after the number was picked: the waiting log-in is cancelled, a session already given is ended
create or replace function public.web_login_undo(p_code text, p_uid text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare w web_login;
begin
  select * into w from web_login where code_hash = wl_hash(p_code) and uid = p_uid for update;
  if w.code_hash is null then return false; end if;
  if w.sess is not null then delete from student_sessions where tok_hash = w.sess; end if;
  update web_login set status = 'no', sess = null where code_hash = w.code_hash;
  return true;
end $$;

-- handoff_1215 version + a password change / log-out also cancels a Telegram log-in that was picked but not collected yet
create or replace function public.st_handoff_kill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from student_handoff where student_id = old.student_id;
  delete from web_login w using students s where s.id = old.student_id and w.status = 'ok' and w.uid in (s.tg_uid, s.tg_chat);
  return null;
end $$;

-- ---------- 4. one week after 23 December ----------
create or replace function public.sales_calc(p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with v as (select dev, sid, view, src from visits where at >= p_from and at < p_to),
  st as (select id, st_tried(id) tried from students where created_at >= p_from and created_at < p_to),
  ok as (select p.student_id, p.amount, coalesce(p.days, 30) d, p.books from pay_requests p
          where p.status = 'ok' and coalesce(p.decided_at, p.created_at) >= p_from and coalesce(p.decided_at, p.created_at) < p_to)
  select jsonb_build_object(
    'visit', (select count(distinct dev) from v),
    'new', (select count(*) from st), 'tried', (select count(*) from st where tried),
    'prem', (select count(distinct dev) from v where view in ('pm_view', 'f_pm_view', 'premium')),
    'pay', (select count(distinct dev) from v where view in ('f_rprem', 'rprem')),
    'sent', (select count(distinct student_id) from pay_requests where created_at >= p_from and created_at < p_to),
    'paid', (select count(distinct student_id) from ok), 'sum', (select coalesce(sum(amount), 0) from ok),
    'd10', (select count(*) from ok where d < 30), 'd30', (select count(*) from ok where d between 30 and 89), 'd90', (select count(*) from ok where d >= 90),
    'books', (select count(*) from ok where books and amount < plan_price(d)),
    'src', (select coalesce(jsonb_agg(jsonb_build_object('s', src, 'n', n) order by n desc), '[]'::jsonb)
              from (select coalesce(nullif(src, ''), '?') src, count(distinct dev) n from v group by 1 order by 2 desc limit 6) x));
$$;

create or replace function public.sales_week_text() returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare t0 timestamptz := '2026-12-23 00:00+05'; t1 timestamptz := least(now(), timestamptz '2026-12-30 00:00+05'); a jsonb; b jsonb; t text; e jsonb;
  k text[][] := array[['visit', 'Saytga kirganlar'], ['new', 'Roʻyxatdan oʻtganlar'], ['tried', 'Birinchi mashqni qilganlar'], ['prem', 'Premium sahifasini ochganlar'],
    ['pay', 'Toʻlov sahifasini ochganlar'], ['sent', 'Chek yuborganlar'], ['paid', 'Toʻlaganlar']]; i int;
begin
  a := sales_calc(t0, t1); b := sales_calc(t0 - (t1 - t0), t0);
  t := '📈 <b>Bir haftalik sotuv hisoboti</b>' || chr(10) || to_char(t0 at time zone 'Asia/Tashkent', 'DD.MM') || ' – ' || to_char((t1 - interval '1 second') at time zone 'Asia/Tashkent', 'DD.MM')
    || ' (qavsda: undan oldingi xuddi shuncha kun)' || chr(10) || chr(10);
  for i in 1 .. array_length(k, 1) loop
    t := t || k[i][2] || ': <b>' || kpi_num((a ->> k[i][1])::numeric) || '</b>' || kpi_cmp('oldin', (a ->> k[i][1])::numeric, (b ->> k[i][1])::numeric) || chr(10);
  end loop;
  t := t || 'Tushum: <b>' || kpi_num((a ->> 'sum')::numeric) || ' soʻm</b>' || kpi_cmp('oldin', (a ->> 'sum')::numeric, (b ->> 'sum')::numeric, true) || chr(10) || chr(10)
    || 'Tariflar: Standard ' || (a ->> 'd10') || ' ta, Pro ' || (a ->> 'd30') || ' ta, Max ' || (a ->> 'd90') || ' ta (kitobli taklif bilan ' || (a ->> 'books') || ' ta)' || chr(10);
  if (a ->> 'visit')::int > 0 then
    t := t || 'Kirganlardan toʻlaganlar: <b>' || round((a ->> 'paid')::numeric * 100 / (a ->> 'visit')::numeric, 1) || '%</b>'
      || case when (b ->> 'visit')::int > 0 then ' (oldin ' || round((b ->> 'paid')::numeric * 100 / (b ->> 'visit')::numeric, 1) || '%)' else '' end || chr(10);
  end if;
  t := t || chr(10) || '<b>Qayerdan kelishdi:</b>' || chr(10);
  for e in select value from jsonb_array_elements(a -> 'src') loop
    t := t || '• ' || replace(replace(replace(e ->> 's', '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || ': ' || (e ->> 'n') || chr(10);
  end loop;
  return t || chr(10) || '#hisobot';
end $$;

create or replace function public.sales_week_send() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text;
begin
  if now() < '2026-12-30 00:00+05' then return 'too early'; end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'cp-sales-week';     -- once
  select v into tok from private_cfg where k = 'kpi_bot_token';
  select v into chat from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' or coalesce(chat, '') !~ '^-?[0-9]{3,20}$' then return 'skip: no kpi keys'; end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body := jsonb_build_object('chat_id', chat, 'text', sales_week_text(), 'parse_mode', 'HTML', 'disable_web_page_preview', true),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return 'queued';
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-sales-week';
select cron.schedule('cp-sales-week', '10 4 30 12 *', 'select public.sales_week_send()') where now() < '2026-12-30 09:09+05';

-- ---------- permissions ----------
revoke all on function public.pay_job(bigint, text), public.pay_ring(), public.wl_hash(text), public.bot_mark(text), public.web_login_open(text, text),
  public.web_login_pick(text, text, text, int), public.web_login_undo(text, text), public.pay_told(bigint, text), public.st_handoff_kill(), public.sales_calc(timestamptz, timestamptz), public.sales_week_text(), public.sales_week_send()
  from public, anon, authenticated;
grant execute on function public.pay_job(bigint, text), public.bot_mark(text), public.web_login_open(text, text), public.web_login_pick(text, text, text, int),
  public.web_login_undo(text, text), public.pay_told(bigint, text) to service_role;
revoke all on function public.web_login_ready(), public.web_login_new(), public.web_login_take(text, text) from public;
grant execute on function public.web_login_ready(), public.web_login_new(), public.web_login_take(text, text) to anon, authenticated;

-- see the weekly numbers at any time:   select public.sales_week_text();
select 'ok: sales_1223' as result, (select offer ->> 'h' from public.app_pay where id = 1) as offer_hours;
