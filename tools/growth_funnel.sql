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

-- CEFRprep: honest visitor funnel + "do your first test" Telegram nudge ~1 hour after sign-up (2026-12-12).
-- Run once in Supabase (the CEFRprep project): SQL Editor -> New query -> paste -> Run. Safe to run again.
-- Needs the earlier files: admin_dashboard.sql, grow_features.sql (app_grow key, push_subs, grow_key_ok).

alter table public.students add column if not exists nudge1 timestamptz;

-- did this student do any test or exercise?
create or replace function public.st_tried(p_sid uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from reading_attempts where student_id = p_sid)
      or exists (select 1 from listening_attempts where student_id = p_sid)
      or exists (select 1 from writing_attempts where student_id = p_sid)
      or exists (select 1 from practice_fb where student_id = p_sid)
      or exists (select 1 from activity where student_id = p_sid)
$$;

-- ---------- 1. funnel for the Statistika page ----------
-- Visits were only counted from 2026-12-10, so 30/90-day "visited" was smaller than "signed up".
-- Now: a visitor = a device seen in the period, plus every student who signed up in the period
-- but has no counted visit (signed up before tracking began). "by_src" = where each new student first came from.
create or replace function public.admin_funnel(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  since timestamptz := tz_today() - (case when p_days in (1, 7, 30, 90) then p_days else 7 end - 1) * interval '1 day';
begin
  perform admin_only(pw);
  return (
    with st as (
      select s.id, st_tried(s.id) tried,
        exists (select 1 from pay_requests p where p.student_id = s.id and p.status = 'ok') paid,
        coalesce((select nullif(v.src, '') from visits v where v.sid = s.id order by v.at limit 1),
                 (select nullif(v2.src, '') from visits v1 join visits v2 on v2.dev = v1.dev where v1.sid = s.id order by v2.at limit 1), '?') src
      from students s where s.created_at >= since)
    select jsonb_build_object(
      'visitors', (select count(*) from (select dev from visits where at >= since
                    union select s.id::text from students s where s.created_at >= since and not exists (select 1 from visits v where v.sid = s.id and v.at >= since)) x),
      'devices', (select count(distinct dev) from visits where at >= since),
      'signed', (select count(*) from st),
      'tried', (select count(*) from st where tried),
      'paid', (select count(*) from st where paid),
      'by_src', (select coalesce(jsonb_agg(jsonb_build_object('s', src, 'n', n, 't', t, 'p', p) order by n desc), '[]'::jsonb) from (
                  select src, count(*) n, count(*) filter (where tried) t, count(*) filter (where paid) p from st group by src order by 2 desc limit 12) z),
      'nudged', (select count(*) from students where nudge1 >= since),
      'nudged_ok', (select count(*) from students s where s.nudge1 >= since and st_tried(s.id))));
end $$;

-- ---------- 2. "do your first test" nudge, ~1 hour after sign-up ----------
-- New students (55 min – 6 h old) with no test yet, who can be reached (bot chat or web push), once each.
create or replace function public.nudge_cands() returns setof public.students
language sql stable security definer set search_path = public, extensions as $$
  select s.* from students s
   where s.nudge1 is null and s.created_at between now() - interval '6 hours' and now() - interval '55 minutes'
     and coalesce(s.remind, true)
     and (s.tg_chat is not null or exists (select 1 from push_subs p where p.student_id = s.id))
     and not st_tried(s.id)
$$;

-- bot side: the list to send, each marked as sent so nobody gets it twice
create or replace function public.nudge_due(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare L jsonb;
begin
  perform grow_key_ok(p_key);
  with c as (select id, name, tg_chat from nudge_cands() limit 200),
       u as (update students s set nudge1 = now() from c where s.id = c.id returning s.id)
  select coalesce(jsonb_agg(jsonb_build_object('sid', c.id, 'name', c.name, 'chat', c.tg_chat)), '[]'::jsonb) into L from c;
  return jsonb_build_object('site', (select site_url from app_fb where id = 1), 'list', L);
end $$;

-- every 15 minutes; calls the student bot only when someone is waiting
create or replace function public.nudge_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from nudge_cands()) then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1),
    body := jsonb_build_object('nudge', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
select cron.unschedule(jobid) from cron.job where jobname = 'cp-nudge';
select cron.schedule('cp-nudge', '*/15 * * * *', 'select public.nudge_fire()');

-- ---------- permissions ----------
revoke all on function public.st_tried(uuid), public.nudge_cands(), public.nudge_due(text), public.nudge_fire(), public.admin_funnel(text, int) from public, anon, authenticated;
grant execute on function public.nudge_due(text) to service_role;
grant execute on function public.admin_funnel(text, int) to anon, authenticated;

select 'ok: growth funnel + first-test nudge' as result;
