-- partner_1229.sql (2026-12-29, Islamov): sales partners with their own link. First partner: "Shohruhbek sales", 50 / 50.
-- Idempotent. Part of tools/pending_all.sql; may also be run alone after it. New tables and functions only, no bot redeploy.
--   link      https://cefrprepxr.uz/?src=shohruhbek  or  t.me/<bot>?startapp=shohruhbek  (brand/admin.js keeps the code on the device)
--   partner_in  1) the device opened the link (partner_hits)  2) a logged-in student of that device belongs to the partner (partner_students).
--             Only the student's own session can do 2. The device forgets the click after 30 days. A student who had sent a receipt or paid before stays with the platform.
--             Once set it never changes: a later click on another link does not move the student.
--   a_partner   the admin page: visitors, sign-ups, buyers by plan, every confirmed payment with both shares
-- All money comes to the platform's card; nothing is paid out from here. Revenue numbers of other pages stay the full sum.
-- first_only = true: only the first payment of a student is shared, renewals belong to the platform.
create table if not exists public.partners (
  code text primary key check (code ~ '^[a-z0-9_-]{3,30}$'),
  name text not null,
  pct int not null default 50 check (pct between 0 and 100),
  first_only boolean not null default false,
  is_on boolean not null default true,                                         -- false: no new students; the old ones still count
  at timestamptz not null default now()
);
insert into public.partners (code, name) values ('shohruhbek', 'Shohruhbek sales') on conflict (code) do nothing;
create table if not exists public.partner_hits (
  code text not null references public.partners(code) on delete cascade,
  dev text not null,
  at timestamptz not null default now(),
  primary key (code, dev)
);
create table if not exists public.partner_students (
  student_id uuid primary key references public.students(id) on delete cascade,
  code text not null references public.partners(code) on delete cascade,
  at timestamptz not null default now(),                                       -- the click
  is_new boolean not null                                                      -- the account was made after the click
);
create index if not exists partner_students_code on public.partner_students (code);
alter table public.partners enable row level security;      -- no policies: only the functions below
alter table public.partner_hits enable row level security;
alter table public.partner_students enable row level security;
revoke all on table public.partners, public.partner_hits, public.partner_students from public, anon, authenticated;

-- answers: off (no such partner) | hit (written down) | ok (the student belongs to a partner) | old (had paid before the click)
create or replace function public.partner_in(p_dev text, p_code text, p_sid uuid default null, p_pin text default null) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s students; t timestamptz;
begin
  if p_dev is null or p_dev !~ '^[A-Za-z0-9-]{8,40}$' or not exists (select 1 from partners where code = p_code and is_on) then return 'off'; end if;
  if rate_add('ptn:ip:' || md5(coalesce(att_ip(), '?')), 3600, 1) > 600 or (p_sid is null and rate_add('ptn', 86400, 1) > 30000) then raise exception 'too many'; end if;
  insert into partner_hits (code, dev) values (p_code, p_dev) on conflict do nothing;
  if p_sid is null then return 'hit'; end if;
  s := st_check(p_sid, p_pin);
  if exists (select 1 from partner_students where student_id = s.id) then return 'ok'; end if;
  -- the site reports within seconds of the log-in; a payment older than an hour was made without the link (e.g. at home, and now a log-in on a shared computer)
  select at into t from partner_hits where code = p_code and dev = p_dev;
  if exists (select 1 from pay_requests where student_id = s.id and status in ('new', 'ok') and created_at < greatest(t, now() - interval '1 hour')) then return 'old'; end if;
  insert into partner_students (student_id, code, at, is_new) values (s.id, p_code, t, s.created_at >= t) on conflict do nothing;
  return 'ok';
end $$;

create or replace function public.a_partner(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '15s' as $$
declare m0 timestamptz := date_trunc('month', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'; out jsonb;
begin
  perform admin_only(pw);
  with p as materialized (
    select x.*, case when x.first_only and x.rn > 1 then 0 else round(x.amount * x.pct / 100.0)::int end as sh from (
      select r.id, r.student_id, ps.code, pt.pct, pt.first_only, coalesce(r.amount, 0) amount, coalesce(r.days, 30) days, coalesce(r.decided_at, r.created_at) at, r.by_hand,
             row_number() over (partition by r.student_id order by coalesce(r.decided_at, r.created_at), r.id) rn
        from partner_students ps join partners pt on pt.code = ps.code join pay_requests r on r.student_id = ps.student_id and r.status = 'ok') x)
  select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name, 'pct', c.pct, 'first_only', c.first_only, 'on', c.is_on,
    'bot', (select bot from app_fb where id = 1),
    'hits', (select count(*) from partner_hits h where h.code = c.code),
    'joined', (select count(*) from partner_students z where z.code = c.code),
    'joined_new', (select count(*) from partner_students z where z.code = c.code and z.is_new),
    'wait', (select count(*) from partner_students z join pay_requests r on r.student_id = z.student_id where z.code = c.code and r.status = 'new'),
    'buyers', (select count(distinct student_id) from p where p.code = c.code),
    'n', (select count(*) from p where p.code = c.code),
    'sum', (select coalesce(sum(amount), 0) from p where p.code = c.code),
    'share', (select coalesce(sum(sh), 0) from p where p.code = c.code),
    'm_sum', (select coalesce(sum(amount), 0) from p where p.code = c.code and p.at >= m0),
    'm_share', (select coalesce(sum(sh), 0) from p where p.code = c.code and p.at >= m0),
    'plans', (select coalesce(jsonb_agg(to_jsonb(y) order by y.t), '[]'::jsonb) from (
        select tier_days(days) t, count(distinct student_id) st, count(*) n, sum(amount) sum, sum(sh) share from p where p.code = c.code group by 1) y),
    'months', (select coalesce(jsonb_agg(to_jsonb(y) order by y.m desc), '[]'::jsonb) from (
        select to_char(at at time zone 'Asia/Tashkent', 'YYYY-MM') m, count(distinct student_id) st, count(*) n, sum(amount) sum, sum(sh) share from p where p.code = c.code group by 1) y),
    'pays', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'at', y.at, 't', tier_days(y.days), 'days', y.days, 'amount', y.amount,
        'share', y.sh, 'again', y.rn > 1, 'hand', y.by_hand) order by y.at desc, y.id desc), '[]'::jsonb)
        from (select * from p where p.code = c.code order by at desc, id desc limit 300) y join students s on s.id = y.student_id),
    'free', (select coalesce(jsonb_agg(jsonb_build_object('name', y.name, 'phone', y.phone, 'at', y.at) order by y.at desc), '[]'::jsonb)
        from (select s.name, s.phone, z.at from partner_students z join students s on s.id = z.student_id
               where z.code = c.code and not exists (select 1 from p where p.student_id = z.student_id) order by z.at desc limit 100) y)) order by c.at), '[]'::jsonb)
    into out from partners c;
  return out;
end $$;
revoke all on function public.partner_in(text, text, uuid, text), public.a_partner(text) from public;
grant execute on function public.partner_in(text, text, uuid, text), public.a_partner(text) to anon, authenticated;

select to_regprocedure('public.a_partner(text)') is not null and exists (select 1 from public.partners where code = 'shohruhbek')
  and not has_table_privilege('anon', 'public.partner_students', 'select') as hamkor_ready;
