-- CEFRprep — admin dashboard, part 2 ("Chuqur tahlil"): run once in Supabase → SQL Editor → New query → paste → Run.
-- Needs admin_dashboard.sql (already run). Safe to run again. Adds read-only functions, no new tables, no data changes.
--   admin_insights(pw, days)  retention cohorts, money, sources → sign-ups → payments, section reach, levels, groups, score trend
--   admin_student(pw, q)      find a student by name or phone: full profile
--   admin_export(pw)          every student as rows (the page turns it into a CSV / Excel file)
-- >>> OLD-FILE-GUARD (2026-12-24; tools/build_pending.py removes this block inside pending_all.sql)
-- UZ: Bu eski fayl. Jonli bazada uni alohida ishga tushirmang: u yangi tuzatishlarni eskisiga qaytaradi.
--     Faqat tools/pending_all.sql ni ishga tushiring (tools/RUN_ORDER.md).
-- EN: Old file. A later file has newer versions of its functions: on such a database it stops at once and changes nothing.
do $guard$
begin
  if to_regprocedure('public.attempt_clean(text, jsonb)') is not null then
    raise exception 'Bu eski fayl. tools/RUN_ORDER.md ga qarang: faqat pending_all.sql ni ishga tushiring'
      using hint = 'Old file: on this database run only tools/pending_all.sql (see tools/RUN_ORDER.md).';
  end if;
end $guard$;
-- <<< OLD-FILE-GUARD

create or replace function public.admin_insights(pw text, p_days int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  d int := case when p_days in (1, 7, 30, 90) then p_days else 7 end;
  tz text := 'Asia/Tashkent';
  t0 timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  w0 timestamptz := date_trunc('week', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';  -- this Monday 00:00
  since timestamptz; r jsonb; act_n int;
begin
  perform admin_only(pw);
  since := case when d = 1 then t0 else t0 - (d - 1) * interval '1 day' end;

  -- every real action (tests, exercises, checks, visits by a signed-in student) for the last 100 days
  create temp table if not exists _ia (sid uuid, at timestamptz, k text) on commit drop;
  truncate _ia;
  insert into _ia
    select student_id, created_at, 'reading' from reading_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'listening' from listening_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'writing' from writing_attempts where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'speaking' from practice_fb where created_at > now() - interval '100 days'
    union all select student_id, created_at, 'tutor' from tutor_log where created_at > now() - interval '100 days'
    union all select student_id, created_at, case when kind in ('srs', 'cards') then 'cards' when kind in ('topic', 'quiz', 'mfix') then 'speaking' else kind end
      from activity where created_at > now() - interval '100 days'
    union all select sid, at, 'visit' from visits where sid is not null and at > now() - interval '100 days';
  create index if not exists _ia_sid on _ia (sid, at);
  analyze _ia;
  select count(distinct sid) into act_n from _ia where at >= since and k <> 'visit';

  -- first payment per student (for new vs renewal)
  create temp table if not exists _ip (sid uuid, at timestamptz, amount int, days int, first boolean) on commit drop;
  truncate _ip;
  insert into _ip
    select student_id, coalesce(decided_at, created_at), coalesce(amount, 0), days,
           row_number() over (partition by student_id order by coalesce(decided_at, created_at)) = 1
    from pay_requests where status = 'ok';

  r := jsonb_build_object(
    'days', d,
    -- weekly sign-up cohorts: how many came back in each following week
    'cohorts', (select coalesce(jsonb_agg(jsonb_build_object('w', (c.wk at time zone tz)::date, 'n', c.n, 'r', c.r) order by c.wk desc), '[]'::jsonb) from (
        select wk,
          (select count(*) from students s where s.created_at >= wk and s.created_at < wk + interval '7 days') n,
          (select jsonb_agg(x.p order by x.i) from (
             select i, case when wk + i * interval '7 days' > now() then null else
               (select count(distinct s.id) from students s join _ia a on a.sid = s.id
                 where s.created_at >= wk and s.created_at < wk + interval '7 days'
                   and a.at >= wk + i * interval '7 days' and a.at < wk + (i + 1) * interval '7 days') end p
             from generate_series(0, 4) i) x) r
        from generate_series(w0 - interval '7 weeks', w0, interval '7 days') wk) c),

    -- money
    'months', (select coalesce(jsonb_agg(jsonb_build_object('m', to_char(m, 'YYYY-MM'),
        'sum', (select coalesce(sum(amount), 0) from _ip where (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month'),
        'new', (select count(*) from _ip where first and (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month'),
        'ren', (select count(*) from _ip where not first and (at at time zone tz) >= m and (at at time zone tz) < m + interval '1 month')) order by m), '[]'::jsonb)
        from generate_series(date_trunc('month', now() at time zone tz) - interval '5 months', date_trunc('month', now() at time zone tz), interval '1 month') m),
    'payers', (select count(distinct sid) from _ip),
    'repeat', (select count(*) from (select sid from _ip group by sid having count(*) > 1) x),
    'ltv', (select coalesce(round(sum(amount)::numeric / nullif(count(distinct sid), 0)), 0) from _ip),
    'rev_all', (select coalesce(sum(amount), 0) from _ip),
    'plan_mix', (select coalesce(jsonb_agg(jsonb_build_object('days', dd, 'n', n, 'sum', s) order by dd), '[]'::jsonb) from (
        select coalesce(days, 30) dd, count(*) n, sum(amount) s from _ip where at >= since group by 1) x),
    'to_pay_days', (select round(percentile_cont(0.5) within group (order by extract(epoch from p.at - s.created_at) / 86400)::numeric, 1)
        from _ip p join students s on s.id = p.sid where p.first),
    'declined', (select count(*) from pay_requests where status = 'no' and created_at >= since),
    -- Premium ended in the last 30 days and not renewed: people to win back
    'lapsed', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'until', s.premium_until, 'tg', s.tg_chat is not null,
        'last', (select max(at) from _ia where sid = s.id)) order by s.premium_until desc), '[]'::jsonb)
        from students s where s.premium_until between now() - interval '30 days' and now()),
    -- paying now but not using it (no action in 5+ days): risk they will not renew
    'prem_quiet', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'until', s.premium_until, 'last', x.last) order by x.last nulls first), '[]'::jsonb)
        from students s left join lateral (select max(at) last from _ia where sid = s.id and k <> 'visit') x on true
        where s.premium_until > now() and (x.last is null or x.last < now() - interval '5 days')),

    -- sources: device → student → payment
    'src_conv', (select coalesce(jsonb_agg(jsonb_build_object('s', src, 'v', v, 'st', st, 'p', p) order by v desc), '[]'::jsonb) from (
        select src,
          (select count(distinct dev) from visits v2 where v2.at >= since and coalesce(nullif(v2.src, ''), 'direct') = q.src) v,
          count(*) filter (where q.created_at >= since) st,
          count(*) filter (where exists (select 1 from _ip p where p.sid = q.sid)) p
        from (select distinct on (v.sid) v.sid, coalesce(nullif(v.src, ''), 'direct') src, s.created_at
              from visits v join students s on s.id = v.sid where v.sid is not null order by v.sid, v.at) q
        group by src order by 2 desc limit 10) x),

    -- what share of active students used each section, free vs Premium
    'act_n', act_n,
    'reach', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n, 'pr', pr) order by n desc), '[]'::jsonb) from (
        select a.k, count(distinct a.sid) n, count(distinct a.sid) filter (where s.premium_until > now()) pr
        from _ia a join students s on s.id = a.sid where a.at >= since and a.k <> 'visit' group by a.k) x),
    'prem_act', (select count(distinct a.sid) from _ia a join students s on s.id = a.sid where a.at >= since and a.k <> 'visit' and s.premium_until > now()),

    -- levels from the monthly-plan questionnaire
    'lv_cur', (select coalesce(jsonb_object_agg(l, n), '{}'::jsonb) from (select coalesce(nullif(answers->>'cur', ''), '?') l, count(*) n from study_goal group by 1) x),
    'lv_target', (select coalesce(jsonb_object_agg(l, n), '{}'::jsonb) from (select coalesce(nullif(answers->>'target', ''), '?') l, count(*) n from study_goal group by 1) x),
    'goals', (select count(*) from study_goal),
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'phone', s.phone, 'exam', g.answers->>'exam', 'cur', g.answers->>'cur', 'target', g.answers->>'target',
        'prem', coalesce(s.premium_until > now(), false)) order by g.answers->>'exam'), '[]'::jsonb)
        from study_goal g join students s on s.id = g.student_id
        where g.answers->>'exam' ~ '^\d{4}-\d{2}-\d{2}$' and (g.answers->>'exam')::date between (now() at time zone tz)::date and (now() at time zone tz)::date + 30),

    -- groups side by side
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'web', g.is_web, 'n', x.n, 'act', x.act, 'r', x.r, 'l', x.l, 'w', x.w, 'prem', x.prem) order by x.act desc, x.n desc), '[]'::jsonb)
        from groups g join lateral (select count(*) n,
            count(*) filter (where exists (select 1 from _ia a where a.sid = s.id and a.at >= since and a.k <> 'visit')) act,
            count(*) filter (where s.premium_until > now()) prem,
            (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from reading_attempts ra join students s2 on s2.id = ra.student_id where s2.group_id = g.id and ra.created_at >= since) r,
            (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from listening_attempts la join students s2 on s2.id = la.student_id where s2.group_id = g.id and la.created_at >= since) l,
            (select round(avg(score)) from writing_attempts wa join students s2 on s2.id = wa.student_id where s2.group_id = g.id and wa.score is not null and wa.created_at >= since) w
          from students s where s.group_id = g.id) x on true where x.n > 0),

    -- weekly average results (12 weeks)
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('d', (wk at time zone tz)::date,
        'r', (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from reading_attempts where created_at >= wk and created_at < wk + interval '7 days'),
        'l', (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from listening_attempts where created_at >= wk and created_at < wk + interval '7 days'),
        'w', (select round(avg(score)) from writing_attempts where score is not null and created_at >= wk and created_at < wk + interval '7 days'),
        'n', (select count(*) from reading_attempts where created_at >= wk and created_at < wk + interval '7 days') + (select count(*) from listening_attempts where created_at >= wk and created_at < wk + interval '7 days')) order by wk), '[]'::jsonb)
        from generate_series(w0 - interval '11 weeks', w0, interval '7 days') wk),

    -- tests nobody opened in 90 days, Writing test use
    'unused_r', (select coalesce(jsonb_agg(t order by t), '[]'::jsonb) from generate_series(1, 70) t where not exists (select 1 from reading_attempts where test_no = t and created_at > now() - interval '90 days')),
    'unused_l', (select coalesce(jsonb_agg(t order by t), '[]'::jsonb) from generate_series(1, 70) t where not exists (select 1 from listening_attempts where test_no = t and created_at > now() - interval '90 days')),
    'tests_w', (select coalesce(jsonb_agg(jsonb_build_object('t', test_no, 'n', n, 's', s) order by n desc), '[]'::jsonb) from (
        select test_no, count(*) n, round(avg(score)) s from writing_attempts where created_at > now() - interval '90 days' group by 1 order by 2 desc limit 10) x),
    'w_tasks', (select coalesce(jsonb_object_agg(coalesce(task, 'mock'), n), '{}'::jsonb) from (select task, count(*) n from writing_attempts where created_at >= since group by 1) x),
    'tutor_n', (select count(*) from tutor_log where created_at >= since),
    'demo_n', (select count(*) from demo_log where created_at >= since)
  );
  return r;
end $$;

-- one student's full profile (search by part of the name or the phone number)
create or replace function public.admin_student(pw text, q text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare qq text := lower(trim(coalesce(q, ''))); dg text := regexp_replace(coalesce(q, ''), '\D', '', 'g');
begin
  perform admin_only(pw);
  if length(qq) < 2 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(p order by p->>'seen' desc nulls last), '[]'::jsonb) from (
    select jsonb_build_object(
      'name', s.name, 'phone', s.phone, 'group', g.name, 'joined', s.created_at, 'seen', s.last_seen,
      'until', s.premium_until, 'prem', coalesce(s.premium_until > now(), false), 'tg', s.tg_chat is not null, 'target', s.target,
      'r', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0)), 'last', max(created_at)) from reading_attempts where student_id = s.id),
      'l', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0)), 'last', max(created_at)) from listening_attempts where student_id = s.id),
      'w', (select jsonb_build_object('n', count(*), 's', round(avg(score)), 'best', max(score), 'last', max(created_at)) from writing_attempts where student_id = s.id),
      'sp', (select count(*) from practice_fb where student_id = s.id) + (select count(*) from activity where student_id = s.id and kind in ('topic', 'quiz', 'mfix')),
      'tutor', (select count(*) from tutor_log where student_id = s.id),
      'pts', (select coalesce(sum(points), 0) from activity where student_id = s.id),
      'paid', (select coalesce(sum(amount), 0) from pay_requests where student_id = s.id and status = 'ok'),
      'pays', (select count(*) from pay_requests where student_id = s.id and status = 'ok'),
      'goal', (select jsonb_build_object('cur', answers->>'cur', 'target', answers->>'target', 'exam', answers->>'exam', 'start', start,
                 'done', (select count(*) from jsonb_object_keys(done))) from study_goal where student_id = s.id),
      'src', (select coalesce(nullif(src, ''), 'direct') from visits where sid = s.id order by at limit 1),
      'days', (select count(distinct (at at time zone 'Asia/Tashkent')::date) from visits where sid = s.id),
      'feed', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'at', at, 'x', x) order by at desc), '[]'::jsonb) from (
          select 'reading' k, created_at at, 'Test ' || test_no || ' · ' || correct || '/' || total x from reading_attempts where student_id = s.id
          union all select 'listening', created_at, 'Test ' || test_no || ' · ' || correct || '/' || total from listening_attempts where student_id = s.id
          union all select 'writing', created_at, 'Test ' || test_no || coalesce(' · ' || task, '') || coalesce(' · ' || score || '/75', '') from writing_attempts where student_id = s.id
          union all select 'pay', coalesce(decided_at, created_at), coalesce(amount, 0) || ' · ' || status from pay_requests where student_id = s.id
          union all select kind, created_at, coalesce(ref, '') from activity where student_id = s.id
          order by 2 desc limit 15) f)) p
    from students s left join groups g on g.id = s.group_id
    where lower(s.name) like '%' || qq || '%' or (length(dg) >= 4 and coalesce(s.phone, '') like '%' || dg || '%')
    order by s.last_seen desc nulls last limit 8) x);
end $$;

-- all students for the CSV file
create or replace function public.admin_export(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return (select coalesce(jsonb_agg(jsonb_build_array(s.name, s.phone, g.name, s.created_at, s.last_seen, s.premium_until, s.tg_chat is not null,
      (select count(*) from reading_attempts where student_id = s.id), (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from reading_attempts where student_id = s.id),
      (select count(*) from listening_attempts where student_id = s.id), (select round(100.0 * sum(correct) / nullif(sum(total), 0)) from listening_attempts where student_id = s.id),
      (select count(*) from writing_attempts where student_id = s.id), (select coalesce(sum(points), 0) from activity where student_id = s.id),
      (select coalesce(sum(amount), 0) from pay_requests where student_id = s.id and status = 'ok')) order by s.created_at desc), '[]'::jsonb)
    from students s left join groups g on g.id = s.group_id);
end $$;

revoke all on function public.admin_insights(text, int), public.admin_student(text, text), public.admin_export(text) from public;
grant execute on function public.admin_insights(text, int), public.admin_student(text, text), public.admin_export(text) to anon, authenticated;
