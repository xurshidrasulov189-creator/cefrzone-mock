-- dropoff_1225.sql (2026-12-25): two things from the "where students are lost" analysis. Idempotent.
-- 1) "Uzish" (disconnect Telegram) really ends that Telegram's access. Before, only tg_chat was cleared: tg_find / tg_login still
--    found the account by tg_uid, so a wrong or somebody else's Telegram could open it again after the disconnect.
-- 2) admin_drop: at which step new devices stop (old student / new account / never signed up), for Statistika. Read-only, no names.
-- The password / PIN check (st_check) is not changed.

create or replace function public.student_tg_off(p_sid uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  -- Telegram is the only way into this account: a password must be set first, or the student is locked out
  if s.pin_hash is null or (s.phone is null and exists (select 1 from groups g where g.id = s.group_id and g.is_web)) then
    raise exception 'need password';
  end if;
  update students set tg_chat = null, tg_uid = null, tg_code = null where id = s.id;
  update study_goal set chat = null where student_id = s.id;      -- the plan reminders went to the same chat
  delete from pw_reset where student_id = s.id;                   -- a reset code asked for from that Telegram dies too
  -- a session does not say how it was opened, so every other device is signed out; this one stays
  delete from student_sessions where student_id = s.id and tok_hash <> encode(extensions.digest(coalesce(p_pin, ''), 'sha256'), 'hex');
  return true;
end $$;
revoke all on function public.student_tg_off(uuid, text) from public;
grant execute on function public.student_tg_off(uuid, text) to anon, authenticated;

-- same as before, but after a PIN reset by the teacher (pin_hash empty) the account has no password: the site then asks for one
create or replace function public.student_acc(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  s := st_check(p_sid, p_pin);
  return jsonb_build_object('pw', coalesce(s.pw_set, false) and s.pin_hash is not null, 'phone', s.phone, 'name', s.name, 'tg', s.tg_uid is not null);
end $$;
revoke all on function public.student_acc(uuid, text) from public;
grant execute on function public.student_acc(uuid, text) to anon, authenticated;

create or replace function public.admin_drop(pw text, p_days int) returns jsonb
language plpgsql stable security definer set search_path = public, extensions set statement_timeout = '25s' as $$
declare d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  since timestamptz := tz_today() - (d - 1) * interval '1 day';
begin
  perform admin_only(pw);
  return (
    with v as (
      select x.dev, min(x.at) first_at, count(*) opens, array_agg(distinct x.view) vs, bool_or(x.sid is not null) acc, min(s.created_at) born
      from visits x left join students s on s.id = x.sid
      where x.dev in (select dev from visits where at >= since)
      group by x.dev having min(x.at) >= since
    ), t as (
      select case when acc and born < first_at then 'old' when acc then 'new' else 'none' end k, opens, vs from v
    )
    select jsonb_build_object('days', d, 'rows', coalesce(jsonb_object_agg(k, r), '{}'::jsonb)) from (
      select k, jsonb_build_object('dev', count(*), 'gone', count(*) filter (where opens <= 2),
        'welcome', count(*) filter (where 'welcome' = any (vs)), 'qk', count(*) filter (where 'f_qk_done' = any (vs)),
        'onb', count(*) filter (where 'f_onb_done' = any (vs)), 'account', count(*) filter (where 'account' = any (vs)),
        'tg', count(*) filter (where 'tgweb_start' = any (vs)), 'tgok', count(*) filter (where 'tgweb_ok' = any (vs)),
        'first', count(*) filter (where 'f_first_done' = any (vs)), 'pm', count(*) filter (where 'pm_view' = any (vs)),
        'pay', count(*) filter (where 'rprem' = any (vs))) r
      from t group by k) z);
end $$;
revoke all on function public.admin_drop(text, int) from public;
grant execute on function public.admin_drop(text, int) to anon, authenticated;

select 'ok: dropoff_1225' as result;
