-- =====================================================================
-- rank_1224.sql (2026-12-24): ranking page, 24 titles, levels, monthly leagues (stage 1 of "Reyting, titullar, doʻstlar").
-- Idempotent. Part of tools/pending_all.sql (run that file, not this one). Site: brand/rank.js.
--
--   rank_titles   titles a student has earned (kept for ever; king / podium: earned once, WORN only while the student holds it)
--   rank_prefs    chosen title, "hide me from online", cached strongest section
--   rank_weeks    top 3 of every finished week (King of the Week, Podium)
--   rank_seasons  league at the end of every finished month
--   rank_meta     which week / month is already closed
--
--   rank_board(sid, pin, scope)  week | all | group | friends: top 20 + the student's neighbours. First name + initial only, no ids.
--   rank_me(sid, pin)            own level, places, league, 24 titles with progress, new titles
--   rank_set(sid, pin, data)     choose a title, hide online, mark "new title" windows as seen
--   cron cp-rank (00:10 Tashkent) closes the week / month and checks active students
--
-- Points = the server's own `activity` points (capped per day), never the phone's XP. Level = the XP level the site shows
-- (level n starts at 40*(n-1)^2 XP); it comes from the phone, so it decides nothing here: no place, league or title.
-- =====================================================================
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

create table if not exists public.rank_titles (
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null check (title ~ '^[a-z]{2,16}$'),
  at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (student_id, title)
);
create table if not exists public.rank_prefs (
  student_id uuid primary key references public.students(id) on delete cascade,
  title text,                                -- null = the best title is worn by itself; '' = no title
  hide boolean not null default false,       -- do not show "online"
  strong text,                               -- r | l | w | s
  at timestamptz not null default now()
);
create table if not exists public.rank_weeks (
  week date not null,                        -- the Monday
  place int not null,
  student_id uuid not null references public.students(id) on delete cascade,
  pts int not null,
  primary key (week, place)
);
create index if not exists rank_weeks_student on public.rank_weeks (student_id);
create table if not exists public.rank_seasons (
  student_id uuid not null references public.students(id) on delete cascade,
  season date not null,                      -- the first day of the month
  pts int not null,
  league int not null check (league between 0 and 5),
  primary key (student_id, season)
);
create table if not exists public.rank_meta (k text primary key, v text not null);
alter table public.rank_titles enable row level security;
alter table public.rank_prefs enable row level security;
alter table public.rank_weeks enable row level security;
alter table public.rank_seasons enable row level security;
alter table public.rank_meta enable row level security;
revoke all on public.rank_titles, public.rank_prefs, public.rank_weeks, public.rank_seasons, public.rank_meta from public, anon, authenticated;
create index if not exists activity_created on public.activity (created_at);

-- 'carry' = old points folded by cp_cleanup into one row dated 2000-01-01. Only that job may write it: the page could log
-- its own 'carry' rows and have the old points added to every one of them.
delete from public.activity where kind = 'carry' and created_at <> '2000-01-01 00:00+00';
create or replace function public.student_log(p_sid uuid, p_pin text, p_kind text, p_ref text, p_points int) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare s students; pts int := greatest(0, least(coalesce(p_points, 0), 30)); today int;
begin
  s := st_check(p_sid, p_pin);
  if p_kind is null or length(p_kind) > 20 or lower(btrim(p_kind)) = 'carry' or length(coalesce(p_ref, '')) > 120 then raise exception 'bad input'; end if;
  perform pg_advisory_xact_lock(hashtext('pts' || s.id));   -- many calls at once cannot pass the daily cap
  -- the same task counts once per 10 minutes; homework items count once
  if exists (select 1 from activity where student_id = s.id and kind = p_kind and ref is not distinct from p_ref
             and (p_kind = 'hwitem' or created_at > now() - interval '10 minutes')) then return 0; end if;
  select coalesce(sum(points), 0) into today from activity where student_id = s.id and created_at > now() - interval '1 day';
  if today >= 300 then pts := 0; end if;   -- daily cap so the leaderboard stays fair
  insert into activity (student_id, kind, ref, points) values (s.id, p_kind, p_ref, pts);
  return pts;
end $$;

-- ---------- small helpers ----------
create or replace function public.rank_day0(p date) returns timestamptz
language sql immutable as $$ select p::timestamp at time zone 'Asia/Tashkent' $$;

-- 0 Bronze, 1 Silver, 2 Gold, 3 Platinum, 4 Diamond, 5 Ace
create or replace function public.rank_lg(p int) returns int
language sql immutable as $$ select case when p >= 3500 then 5 when p >= 2000 then 4 when p >= 1000 then 3 when p >= 500 then 2 when p >= 200 then 1 else 0 end $$;

-- a new season starts one league below the last one
create or replace function public.rank_floor(p_sid uuid, p_season date) returns int
language sql stable security definer set search_path = public, extensions as $$
  select greatest(0, coalesce((select league from rank_seasons where student_id = p_sid and season = (p_season - interval '1 month')::date), 0) - 1)
$$;

create or replace function public.rank_xp(p_sid uuid) returns int
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  -- XP is written by the phone: never more than the server's own points make possible
  return coalesce((select least(greatest((v ->> 'xp')::numeric, 0), 1500 + 10 * (select coalesce(sum(points), 0) from activity where student_id = p_sid), 400000)::int
    from student_state where student_id = p_sid and k = 'gx'), 0);
exception when others then return 0; end $$;

create or replace function public.rank_tier(p text) returns int
language sql immutable as $$
  select case when p in ('legend', 'kings', 'invinc', 'king') then 5
              when p in ('grandmaster', 'hoarder', 'unstop', 'podium', 'machine') then 4
              when p in ('mastermind', 'sherlock', 'ear', 'wordsmith', 'orator', 'duel', 'sniper', 'phoenix') then 3
              when p in ('pathfinder', 'iron', 'early', 'owl', 'tomorrow', 'squad') then 2
              when p = 'rookie' then 1 else 0 end
$$;

-- King of the Week and Podium are worn only by last week's top 3
create or replace function public.rank_holds(p_sid uuid, p_title text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select case when p_title in ('king', 'podium') then
      exists (select 1 from rank_weeks where student_id = p_sid and week = date_trunc('week', now() at time zone 'Asia/Tashkent')::date - 7
               and place between case p_title when 'king' then 1 else 2 end and case p_title when 'king' then 1 else 3 end)
    else exists (select 1 from rank_titles where student_id = p_sid and title = p_title) end
$$;

-- the title next to the name
create or replace function public.rank_worn(p_sid uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case when p.title = '' then null
              when p.title is not null and rank_holds(p_sid, p.title) then p.title
              else (select t.title from rank_titles t where t.student_id = p_sid and rank_holds(p_sid, t.title)
                     order by rank_tier(t.title) desc, t.at desc, t.title limit 1) end
    from (select (select title from rank_prefs where student_id = p_sid) as title) p
$$;

-- ---------- what a student has done ----------
-- (scores of finished parts are counted on the phone, as in the whole site; titles and leagues give nothing of value, so that is enough)
-- c = progress, n = goal, ok = earned now
create or replace function public.rank_facts(p_sid uuid) returns table (id text, c int, n int, a int, ok boolean)
language plpgsql stable security definer set search_path = public, extensions as $$
declare tot int; tests int; r_k int; r_a int; l_k int; l_a int; wr int; sp int; wrd int := 0; run int; ea int; ow int; kg int; pd int; du int := 0;
  gap int; sn int; ph int; hw int := 0; fr int := 0; have text[];
begin
  select coalesce(array_agg(title), '{}') into have from rank_titles where student_id = p_sid;
  select coalesce(sum(points), 0) into tot from activity where student_id = p_sid;
  select (select count(*) from reading_attempts where student_id = p_sid) + (select count(*) from listening_attempts where student_id = p_sid)
       + (select count(*) from writing_attempts where student_id = p_sid) into tests;
  -- different tests / parts (the last result of each), average of the latest 30
  select count(*), round(100 * avg(q) filter (where rn <= 30)) into r_k, r_a from (
    select q, row_number() over (order by created_at desc) rn from (
      select distinct on (test_no, mode, part) correct::numeric / total q, created_at from reading_attempts
       where student_id = p_sid and total > 0 and correct between 0 and total order by test_no, mode, part, created_at desc) x) y;
  select count(*), round(100 * avg(q) filter (where rn <= 30)) into l_k, l_a from (
    select q, row_number() over (order by created_at desc) rn from (
      select distinct on (test_no, mode, part) correct::numeric / total q, created_at from listening_attempts
       where student_id = p_sid and total > 0 and correct between 0 and total order by test_no, mode, part, created_at desc) x) y;
  select count(*) into wr from writing_attempts where student_id = p_sid and fb is not null and fb <> 'null'::jsonb;
  select count(distinct ref) into sp from activity where student_id = p_sid and kind in ('topic', 'mock');
  begin -- word cards in box 3 or higher
    select count(*) into wrd from student_state st, jsonb_each(case when jsonb_typeof(st.v) = 'object' then st.v else '{}' end) e
     where st.student_id = p_sid and st.k = 'srs' and jsonb_typeof(e.value) = 'array' and (e.value ->> 0) ~ '^[3-9]$';
  exception when others then wrd := 0; end;
  -- longest run of study days (a frozen day keeps the run alive but is not counted) and the longest break before a comeback
  with r as (select distinct (created_at at time zone 'Asia/Tashkent')::date x from activity where student_id = p_sid and kind <> 'carry'),
    d as (select x, 1 isreal from r union all select day, 0 from streak_freeze where student_id = p_sid and day not in (select x from r)),
    g as (select d.isreal, x - (row_number() over (order by x))::int gr from d)
  select coalesce(max(k), 0) into run from (select sum(g.isreal) k from g group by gr) z;
  with d as (select distinct (created_at at time zone 'Asia/Tashkent')::date x from activity where student_id = p_sid and kind <> 'carry')
  select coalesce(max(gp), 0) into gap from (select x - lag(x) over (order by x) - 1 gp from d) z;
  select count(distinct dd) filter (where h between 4 and 6), count(distinct dd) filter (where h >= 23 or h < 3) into ea, ow from (
    select extract(hour from t)::int h, (t - interval '4 hours')::date dd
      from (select created_at at time zone 'Asia/Tashkent' t from activity where student_id = p_sid and kind <> 'carry') q) z;
  select count(*) filter (where place = 1), count(*) filter (where place in (2, 3)) into kg, pd from rank_weeks where student_id = p_sid;
  if to_regclass('public.duels') is not null then
    select count(*) into du from (select duel_view(d, p_sid) ->> 'win' w from duels d where (d.a = p_sid or d.b = p_sid) and d.a_at is not null and d.b_at is not null
      order by d.created_at desc limit 200) z where w = 'win';
  end if;
  select count(*) into sn from (select 1 from reading_attempts where student_id = p_sid and total >= 5 and correct = total
    union all select 1 from listening_attempts where student_id = p_sid and total >= 5 and correct = total) z;
  -- the same test or part, later result at least 30 points (of 100) better than an earlier one
  select coalesce(max(up), 0) into ph from (
    select round(100 * (q - min(q) over (partition by s, test_no, mode, part order by created_at rows between unbounded preceding and 1 preceding))) up from (
      select 'r' s, test_no, mode, part, created_at, correct::numeric / total q from reading_attempts where student_id = p_sid and total >= 5 and correct between 0 and total
      union all select 'l', test_no, mode, part, created_at, correct::numeric / total from listening_attempts where student_id = p_sid and total >= 5 and correct between 0 and total) x) y;
  if to_regclass('public.hw_members') is not null then
    begin
      select count(*) into hw from hw_members m join hw_groups g on g.id = m.group_id join hw_lessons l on l.group_id = m.group_id
       where m.student_id = p_sid and l.at >= m.joined_at - interval '1 day'
         and exists (select 1 from hw_done x where x.student_id = p_sid and x.lesson_id = l.id)
         and hw_all_done(hw_status(p_sid, l.id))
         and (select max(x.at) from hw_done x where x.student_id = p_sid and x.lesson_id = l.id) <= coalesce(hw_next(g, l.at), now());
    exception when others then hw := 0; end;
  end if;
  if to_regclass('public.friends') is not null then
    select count(*) into fr from friends x where x.st = 'ok' and (x.a = p_sid or x.b = p_sid);
  end if;
  return query
  with f(id, c, n, a, ok) as (values
    ('rookie', tests, 1, null::int, tests >= 1),
    ('pathfinder', tot, 500, null, tot >= 500), ('mastermind', tot, 2000, null, tot >= 2000),
    ('grandmaster', tot, 7000, null, tot >= 7000), ('legend', tot, 20000, null, tot >= 20000),
    ('sherlock', r_k, 30, r_a, r_k >= 30 and r_a >= 80), ('ear', l_k, 30, l_a, l_k >= 30 and l_a >= 80),
    ('wordsmith', wr, 20, null, wr >= 20), ('orator', sp, 20, null, sp >= 20), ('hoarder', wrd, 1000, null, wrd >= 1000),
    ('iron', run, 7, null, run >= 7), ('unstop', run, 30, null, run >= 30), ('invinc', run, 100, null, run >= 100),
    ('early', ea, 10, null, ea >= 10), ('owl', ow, 10, null, ow >= 10),
    ('king', kg, 1, null, kg >= 1), ('podium', pd, 1, null, pd >= 1), ('duel', du, 10, null, du >= 10),
    ('tomorrow', gap, 7, null, gap >= 7), ('sniper', sn, 1, null, sn >= 1), ('phoenix', ph, 30, null, ph >= 30),
    ('machine', hw, 20, null, hw >= 20), ('squad', fr, 5, null, fr >= 5)),   -- 5 friends (friends_1224.sql)
  k as (select count(*)::int c from f where f.id in ('sherlock', 'ear', 'wordsmith', 'orator') and (f.ok or f.id = any(have)))
  select f.id, f.c, f.n, f.a, f.ok or f.id = any(have) from f
  union all select 'kings', k.c, 4, null, k.c = 4 or 'kings' = any(have) from k;
end $$;

-- the section with the best average (last 10 results, at least 3 of them); Speaking has no server score: practice count
create or replace function public.rank_strong(p_sid uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  with x as (
    select 'r' s, correct::numeric / total q, row_number() over (order by created_at desc) rn from reading_attempts where student_id = p_sid and total > 0
    union all select 'l', correct::numeric / total, row_number() over (order by created_at desc) from listening_attempts where student_id = p_sid and total > 0
    union all select 'w', score::numeric / 75, row_number() over (order by created_at desc) from writing_attempts where student_id = p_sid and score between 1 and 75),
  y as (select s, avg(q) q from x where rn <= 10 group by s having count(*) >= 3)
  select coalesce((select s from y order by q desc, s limit 1),
    case when (select count(distinct ref) from activity where student_id = p_sid and kind in ('topic', 'mock')) >= 5 then 's' end)
$$;

create or replace function public.rank_eval(p_sid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into rank_titles (student_id, title) select p_sid, f.id from rank_facts(p_sid) f where f.ok on conflict do nothing;
  insert into rank_prefs (student_id, strong) values (p_sid, rank_strong(p_sid))
    on conflict (student_id) do update set strong = excluded.strong, at = now() where rank_prefs.strong is distinct from excluded.strong;
end $$;

-- closes the finished week and month once (cron, or the first student after midnight)
create or replace function public.rank_roll() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare w date := date_trunc('week', now() at time zone 'Asia/Tashkent')::date - 7;
  s date := (date_trunc('month', now() at time zone 'Asia/Tashkent') - interval '1 month')::date;
  wd boolean; sd boolean;
begin
  select coalesce(max(v) filter (where k = 'week'), '') = w::text, coalesce(max(v) filter (where k = 'season'), '') = s::text into wd, sd from rank_meta;
  if wd and sd then return; end if;
  perform pg_advisory_xact_lock(hashtext('rank_roll'));
  if not exists (select 1 from rank_meta where k = 'week' and v = w::text) then
    delete from rank_weeks where week = w;
    insert into rank_weeks (week, place, student_id, pts)
      select w, row_number() over (order by p desc, t, student_id), student_id, p from (
        select student_id, sum(points)::int p, max(created_at) filter (where points > 0) t from activity
         where created_at >= rank_day0(w) and created_at < rank_day0(w + 7) and kind <> 'carry' group by 1 having sum(points) > 0) x
       order by p desc, t, student_id limit 3;
    insert into rank_titles (student_id, title) select student_id, case when place = 1 then 'king' else 'podium' end from rank_weeks where week = w on conflict do nothing;
    insert into rank_meta (k, v) values ('week', w::text) on conflict (k) do update set v = excluded.v;
  end if;
  if not exists (select 1 from rank_meta where k = 'season' and v = s::text) then
    -- the very first run only starts the count: seasons begin with the month in which the ranking opened
    if exists (select 1 from rank_meta where k = 'season') then
      insert into rank_seasons (student_id, season, pts, league)
        select x.student_id, s, x.p, greatest(rank_lg(x.p), rank_floor(x.student_id, s)) from (
          select student_id, sum(points)::int p from activity
           where created_at >= rank_day0(s) and created_at < rank_day0((s + interval '1 month')::date) and kind <> 'carry' group by 1 having sum(points) > 0) x
      on conflict (student_id, season) do nothing;
    end if;
    insert into rank_meta (k, v) values ('season', s::text) on conflict (k) do update set v = excluded.v;
  end if;
end $$;

-- a procedure: it saves after every 50 students, so nobody waits for the whole night job
create or replace procedure public.rank_night() language plpgsql as $$
declare ids uuid[]; i int;
begin
  perform public.rank_roll(); commit;
  select coalesce(array_agg(distinct student_id), '{}') into ids from public.activity where created_at > now() - interval '2 days';
  for i in 1 .. cardinality(ids) loop
    begin perform public.rank_eval(ids[i]); exception when others then null; end;
    if i % 50 = 0 then commit; end if;
  end loop;
end $$;

-- the centre group (homework) or the old teacher group; the website's own "Onlayn (sayt)" group is not a group
create or replace function public.rank_group(p_sid uuid) returns table (nm text, sids uuid[])
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if to_regclass('public.hw_members') is not null then
    return query select g.name, (select array_agg(m2.student_id) from hw_members m2 where m2.group_id = g.id)
      from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = p_sid;
    if found then return; end if;
  end if;
  return query select g.name, (select array_agg(s2.id) from students s2 where s2.group_id = g.id)
    from students s join groups g on g.id = s.group_id where s.id = p_sid and g.name <> 'Onlayn (sayt)';
end $$;

create or replace function public.rank_board(p_sid uuid, p_pin text, p_scope text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; grp text; ids uuid[]; r jsonb; t0 timestamptz := week_start();
begin
  s := st_check(p_sid, p_pin);
  if p_scope is null or p_scope not in ('week', 'all', 'group', 'friends') then raise exception 'bad input'; end if;
  perform rank_roll();
  select nm, sids into grp, ids from rank_group(s.id);
  if p_scope = 'group' and ids is null then ids := array[s.id]; end if;
  if p_scope = 'friends' then   -- friends_1224.sql
    ids := array[s.id];
    if to_regclass('public.friends') is not null then
      select ids || coalesce(array_agg(case when x.a = s.id then x.b else x.a end), '{}') into ids from friends x where x.st = 'ok' and (x.a = s.id or x.b = s.id);
    end if;
  end if;
  with p as (
    select a.student_id sid, sum(a.points)::int pts, max(a.created_at) filter (where a.points > 0) t from activity a
     where (p_scope = 'all' or a.created_at >= t0 and a.kind <> 'carry') and (p_scope not in ('group', 'friends') or a.student_id = any(ids))
     group by 1 having sum(a.points) > 0),
  o as (select sid, pts, row_number() over (order by pts desc, t, sid)::int n, lag(pts) over (order by pts desc, t, sid) up from p),
  m as (select n, pts, up from o where sid = s.id),
  v as (select o.* from o where n <= 20 or n between (select n from m) - 2 and (select n from m) + 1)
  select jsonb_build_object('scope', p_scope, 'group', grp, 'fr', to_regclass('public.friends') is not null, 'n', (select count(*) from o),
    'left', greatest(0, extract(epoch from t0 + interval '7 days' - now()))::int,
    'online', (select count(*) from students x left join rank_prefs f on f.student_id = x.id where x.last_seen > now() - interval '5 minutes' and not coalesce(f.hide, false)),
    'me', (select jsonb_build_object('n', n, 'p', pts, 'up', up) from m),
    'list', coalesce((select jsonb_agg(jsonb_build_object('n', v.n, 'nm', duel_name(v.sid), 'p', v.pts, 'x', rank_xp(v.sid), 't', rank_worn(v.sid),
        's', f.strong, 'on', coalesce(st.last_seen > now() - interval '5 minutes', false) and not coalesce(f.hide, false), 'me', v.sid = s.id) order by v.n)
      from v join students st on st.id = v.sid left join rank_prefs f on f.student_id = v.sid), '[]'::jsonb)) into r;
  return r;
end $$;

create or replace function public.rank_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; fn int; sn date := date_trunc('month', now() at time zone 'Asia/Tashkent')::date; sp int; wp int; wn int; fl int; r jsonb;
begin
  s := st_check(p_sid, p_pin);
  perform rank_roll();
  perform rank_eval(s.id);
  select coalesce(sum(points), 0) into sp from activity where student_id = s.id and created_at >= rank_day0(sn) and kind <> 'carry';
  select pts, n into wp, wn from (
    select student_id, sum(points)::int pts, row_number() over (order by sum(points) desc, max(created_at) filter (where points > 0), student_id)::int n
      from activity where created_at >= week_start() and kind <> 'carry' group by 1 having sum(points) > 0) x where student_id = s.id;
  fl := rank_floor(s.id, sn);
  if to_regprocedure('public.friend_new(uuid)') is not null then fn := friend_new(s.id); end if;   -- null = friends are not open yet
  select jsonb_build_object('nm', duel_name(s.id), 'fn', fn, 'ch', to_regclass('public.chat_msgs') is not null, 'x', rank_xp(s.id), 't', rank_worn(s.id), 'pick', f.title, 'hide', f.hide, 's', f.strong,
    'wn', wn, 'wp', coalesce(wp, 0), 'total', (select coalesce(sum(points), 0) from activity where student_id = s.id),
    'tests', (select count(*) from reading_attempts where student_id = s.id) + (select count(*) from listening_attempts where student_id = s.id)
           + (select count(*) from writing_attempts where student_id = s.id),
    'group', (select g.nm from rank_group(s.id) g),
    'season', jsonb_build_object('m', to_char(sn, 'YYYY-MM'), 'p', sp, 'l', greatest(fl, rank_lg(sp)), 'days', (sn + interval '1 month')::date - tz_date()),
    'old', coalesce((select jsonb_agg(jsonb_build_object('m', to_char(season, 'YYYY-MM'), 'l', league) order by season desc) from rank_seasons where student_id = s.id), '[]'::jsonb),
    'titles', (select jsonb_object_agg(z.id, jsonb_build_object('c', z.c, 'n', z.n, 'a', z.a, 'ok', z.ok, 'w', z.ok and rank_holds(s.id, z.id))) from rank_facts(s.id) z),
    'new', coalesce((select jsonb_agg(t.title order by rank_tier(t.title) desc, t.at desc, t.title) from rank_titles t where t.student_id = s.id and not t.seen), '[]'::jsonb))
    into r from rank_prefs f where f.student_id = s.id;
  return r;
end $$;

-- p_d: {"title": "sherlock" | "" (no title) | null (the best one)}, {"hide": true|false}, {"seen": ["rookie", ...]}
create or replace function public.rank_set(p_sid uuid, p_pin text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; t text;
begin
  s := st_check(p_sid, p_pin);
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 2000 then raise exception 'bad input'; end if;
  insert into rank_prefs (student_id) values (s.id) on conflict do nothing;
  if p_d ? 'title' then
    t := p_d ->> 'title';
    if t is not null and t <> '' and not rank_holds(s.id, t) then raise exception 'title not earned'; end if;
    update rank_prefs set title = t where student_id = s.id;
  end if;
  if jsonb_typeof(p_d -> 'hide') = 'boolean' then update rank_prefs set hide = (p_d ->> 'hide')::boolean where student_id = s.id; end if;
  if jsonb_typeof(p_d -> 'seen') = 'array' then
    update rank_titles set seen = true where student_id = s.id and title in (select jsonb_array_elements_text(p_d -> 'seen'));
  end if;
  return jsonb_build_object('t', rank_worn(s.id), 'hide', (select hide from rank_prefs where student_id = s.id));
end $$;

revoke all on procedure public.rank_night() from public, anon, authenticated;
revoke all on function public.rank_day0(date), public.rank_lg(int), public.rank_floor(uuid, date), public.rank_xp(uuid), public.rank_tier(text),
  public.rank_holds(uuid, text), public.rank_worn(uuid), public.rank_facts(uuid), public.rank_strong(uuid), public.rank_eval(uuid), public.rank_roll(), public.rank_group(uuid) from public, anon, authenticated;
revoke all on function public.rank_board(uuid, text, text), public.rank_me(uuid, text), public.rank_set(uuid, text, jsonb) from public;
grant execute on function public.rank_board(uuid, text, text), public.rank_me(uuid, text), public.rank_set(uuid, text, jsonb) to anon, authenticated;

select cron.schedule('cp-rank', '10 19 * * *', 'call public.rank_night()');

-- first fill: everybody who has studied gets the titles already deserved (only while the table is empty; a bad row never stops the file)
do $$ declare r record; begin
  perform rank_roll();
  if (select count(*) from rank_prefs) = 0 then
    for r in select distinct student_id from activity loop
      begin perform rank_eval(r.student_id); exception when others then null; end;
    end loop;
  end if;
end $$;

select 'ok: rank_1224' as result, (select count(*) from public.rank_titles) as titles, (select count(distinct student_id) from public.rank_titles) as students;
