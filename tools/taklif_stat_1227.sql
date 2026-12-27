-- "Invite friends, get Premium": what the channel announcement brought, for Admin -> Statistika (2026-12-27).
-- Needs taklif_1227.sql. New column, one index and one function that only reads; safe to run again. No bot redeploy.
-- The announcement's button opens the bot with ?start=taklif. The card on the site opens the same address, but the site writes down that click
-- (visits.view = 'f_ref_go'), so it can be told apart. "post" = everybody else who took a link after the announcement: also those who typed /taklif
-- or pressed the button in the bot's menu.

alter table public.ref_cfg add column if not exists post_at timestamptz;       -- when the announcement went out
update public.ref_cfg set post_at = '2026-12-27 13:14:56+00' where id = 1 and post_at is null;    -- t.me/cefrpre_p/312

create index if not exists students_tg_chat on public.students (tg_chat) where tg_chat is not null;

create or replace function public.admin_ref(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '15s' set jit = off as $$
declare c ref_cfg; adm text; out jsonb;
begin
  perform admin_only(pw);
  select * into c from ref_cfg where id = 1;
  if c.post_at is null then return jsonb_build_object('on', ref_on()); end if;
  select nullif(chat, '') into adm from app_tg where id = 1;
  with k as materialized (                                                      -- who took an own link
    select r.uid, r.at, (r.at at time zone 'Asia/Tashkent')::date as day,
      exists (select 1 from students s where (s.tg_uid = r.uid or s.tg_chat = r.uid) and s.created_at < r.at) or exists (select 1 from tg_seen t where t.uid = r.uid) as old,
      exists (select 1 from students s where (s.tg_uid = r.uid or s.tg_chat = r.uid) and s.created_at >= r.at) as joined,
      case when exists (select 1 from refs f where f.uid = r.uid and f.at <= r.at) then 'friend'
           when exists (select 1 from students s join visits v on v.sid = s.id where (s.tg_uid = r.uid or s.tg_chat = r.uid)
                          and v.view = 'f_ref_go' and v.at between r.at - interval '1 day' and r.at) then 'site' else 'post' end as src
      from ref_codes r where r.at >= c.post_at and r.uid is distinct from adm),
  f as materialized (                                                           -- the friends who came by those links
    select r.inviter, r.st, (r.at at time zone 'Asia/Tashkent')::date as day, s.id is not null as joined,
      r.st = 'ok' or exists (select 1 from activity a where a.student_id = s.id and a.kind in ('reading', 'listening', 'writing', 'mock') and a.created_at >= r.at) as ex
      from refs r left join lateral (select x.id from students x where x.id = r.student_id or ((x.tg_uid = r.uid or x.tg_chat = r.uid) and x.created_at >= r.at)
                                      order by x.id = r.student_id desc nulls last limit 1) s on true
     where r.at >= c.post_at)
  select jsonb_build_object('on', ref_on(), 'ends', c.ends, 'post_at', c.post_at, 'g1n', c.g1_n, 'g2n', c.g2_n,
    'post', (select count(*) from k where src = 'post'), 'post_new', (select count(*) from k where src = 'post' and not old),
    'post_join', (select count(*) from k where src = 'post' and not old and joined),
    'site', (select count(*) from k where src = 'site'), 'friend', (select count(*) from k where src = 'friend'),
    'open', (select count(*) from f), 'join', (select count(*) from f where joined), 'ex', (select count(*) from f where ex),
    'ok', (select count(*) from f where st = 'ok'), 'no', (select count(*) from f where st = 'no'),
    'g1', (select count(*) from ref_gifts where lvl = 1), 'g2', (select count(*) from ref_gifts where lvl = 2),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('d', d::date, 'post', (select count(*) from k where src = 'post' and day = d::date), 'open', (select count(*) from f where day = d::date),
               'join', (select count(*) from f where joined and day = d::date)) order by d), '[]'::jsonb)
             from generate_series(greatest((c.post_at at time zone 'Asia/Tashkent')::date, tz_date() - 13)::timestamp, tz_date()::timestamp, interval '1 day') d),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', coalesce((ref_student(z.inviter)).name, (select name from ref_codes where uid = z.inviter)), 'n', z.n, 'ok', z.ok) order by z.ok desc, z.n desc), '[]'::jsonb)
             from (select inviter, count(*) n, count(*) filter (where st = 'ok') ok from f group by 1 order by 3 desc, 2 desc limit 5) z)) into out;
  return out;
end $$;
revoke all on function public.admin_ref(text) from public;
grant execute on function public.admin_ref(text) to anon, authenticated;

select to_regprocedure('public.admin_ref(text)') is not null as taklif_stat_ready;
