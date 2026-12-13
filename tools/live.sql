-- CEFRprep "Jonli faollik" (2026-12-14): real live numbers for the dashboard card.
-- Run once in Supabase → SQL Editor. Safe to run again. Uses existing tables: visits (admin_dashboard.sql),
-- students, reading_attempts, listening_attempts, writing_attempts, duels (duel.sql, optional).
-- Returns only: people on the site in the last 5 minutes, tests done today (Tashkent), and the last 8 finished
-- tests of the last 6 hours as "first name + initial · what · when" (no scores, no phone numbers).
-- f = true when that student has played a duel with the caller (shown as "doʻstingiz").
create or replace function public.live_now(p_sid uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  fr uuid[] := '{}'; r jsonb;
begin
  if p_sid is not null and to_regclass('public.duels') is not null then
    execute 'select coalesce(array_agg(distinct x), ''{}'') from (select b as x from duels where a = $1 and b is not null union select a from duels where b = $1) z' into fr using p_sid;
  end if;
  select jsonb_build_object(
    'online', (select count(distinct dev) from visits where at > now() - interval '5 minutes'),
    'today', (select count(*) from reading_attempts where created_at >= d0) + (select count(*) from listening_attempts where created_at >= d0) + (select count(*) from writing_attempts where created_at >= d0),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('n', n, 'k', k, 'p', p, 'm', m, 's', s, 'f', f) order by at desc) from (
        select split_part(trim(st.name), ' ', 1) || coalesce(' ' || nullif(left(split_part(trim(st.name), ' ', 2), 1), '') || '.', '') as n,
               z.k, z.p, z.m, extract(epoch from now() - z.at)::int as s, z.at, (z.student_id = any(fr)) as f
        from (select student_id, 'r' k, part p, mode m, created_at at from reading_attempts where created_at > now() - interval '6 hours'
              union all select student_id, 'l', part, mode, created_at from listening_attempts where created_at > now() - interval '6 hours'
              union all select student_id, 'w', null, mode, created_at from writing_attempts where created_at > now() - interval '6 hours'
              order by at desc limit 8) z join students st on st.id = z.student_id) q), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function public.live_now(uuid) from public;
grant execute on function public.live_now(uuid) to anon, authenticated;
