-- =====================================================================
-- course_1229.sql (2026-12-29, second version: plans, payment, watch to the end): the online course (view #course, admin view #courseadm).
-- Idempotent. Part of tools/pending_all.sql; it may also be run alone after it.
--
--   course_cfg      one row: lessons on/off (OFF until the admin switches them on), payment on/off (OFF until the admin opens it: Islamov 2026-12-29 "prices visible, locked"), prices, days for the homework, months of access, link of the private Telegram channel
--   course_lessons  lesson 1..24: skill, part, title and d = {video, len, expl, elen, mat, ex, hw}. The texts are NOT in this public file.
--   course_members  who has a plan (standard / pro / gold) and from which day
--   course_work     one row per student and lesson: how far the videos were watched, exercise result, homework, mark
--   course_win      the student's one 24-hour window with the lower price. It never starts again.
--   course_pay      receipts of the course. Kept apart from pay_requests (not in the Premium sales numbers)
--
-- Gift (Islamov 2026-12-29): the Pro plan opens 1 month of the site's Pro Premium, Gold 3 months of Max. Days are given once per student (course_members.gift).
--
-- No calendar (Islamov 2026-12-29): the student starts on the day of the payment and the next lesson opens as soon as the one before it is finished.
-- The homework deadline counts from the moment the homework opens for that student. The lessons and the channel link stay for 6 months (access_m), counted from the first day.
--
-- A video is watched once on the site (Islamov 2026-12-29): after the end its link is not sent any more, to watch again the student opens the private channel. A viewing that was cut off goes on from the same place.
-- Gold books: the student bot sends the 4 mock books (book_files) and the Vocabulary & Grammar book (course_cfg.vg_file) once, and again with /kitob.
--
-- The order of a lesson is kept here: video watched to the end -> exercises (sent once) -> practice video -> homework -> the next lesson.
-- Standard has the lesson videos and materials only, so its next lesson opens after the video.
-- Nobody but a member gets a title, a video link or an answer. Answers leave the database only after the student has sent the exercises.
-- Files go through the existing group bot (buckets hw-files, hw-audio): hw_auth lets a Pro or Gold member in.
-- =====================================================================

do $$ begin
  if to_regprocedure('public.tch_id(text, boolean)') is null then raise exception 'Avval tools/pending_all.sql ni ishga tushiring (CEFRprep loyihasida)'; end if;
end $$;

create table if not exists public.course_cfg (
  id int primary key default 1 check (id = 1),
  on_ boolean not null default false,
  off int[] not null default '{0,2,4}' check (cardinality(off) between 1 and 7 and 0 <= all (off) and 6 >= all (off)),   -- not used any more (lesson days of the first version)
  due_days int not null default 2 check (due_days between 0 and 30)
);
insert into public.course_cfg (id) values (1) on conflict (id) do nothing;

create table if not exists public.course_lessons (
  n int primary key check (n between 1 and 24),
  skill text not null check (skill in ('listening', 'reading', 'writing', 'speaking', 'mock')),
  part text not null default '', level text not null default '', title text not null default '',
  ready boolean not null default false,          -- a lesson that is not ready stays "soon" for members too
  d jsonb not null default '{}'
);
create table if not exists public.course_members (
  student_id uuid primary key references public.students(id) on delete cascade,
  start_on date not null,
  active boolean not null default true,
  at timestamptz not null default now()
);
create table if not exists public.course_work (
  student_id uuid not null references public.students(id) on delete cascade,
  n int not null references public.course_lessons(n) on delete cascade,
  seen_at timestamptz, tries int not null default 0,       -- attendance; tries = wrong code words
  ex_at timestamptz, ex jsonb, ex_ok int, ex_n int,
  hw_at timestamptz, hw_first timestamptz, hw jsonb, hw_tries int not null default 0,
  due_x timestamptz,                                       -- a longer deadline given by the admin
  mark int check (mark between 0 and 5), note text, mark_at timestamptz,
  primary key (student_id, n)
);
alter table public.course_work add column if not exists pos numeric not null default 0, add column if not exists pos_at timestamptz,
  add column if not exists epos numeric not null default 0, add column if not exists epos_at timestamptz, add column if not exists expl_at timestamptz;
alter table public.course_members add column if not exists plan text not null default 'pro' check (plan in ('standard', 'pro', 'gold'));
alter table public.course_members add column if not exists gift int not null default 0;   -- Premium days already given with the course
alter table public.course_members add column if not exists books_at timestamptz,             -- the bot has sent the Gold books
  add column if not exists books_try timestamptz, add column if not exists plan_at timestamptz;      -- last automatic try; when the student left Standard (homework days count from then)
-- prices in soum: now = inside the student's first 24 hours (30% off, Islamov 2026-12-29), full = after them
alter table public.course_cfg add column if not exists pay_on boolean not null default false, add column if not exists sale_h int not null default 24 check (sale_h between 1 and 240),
  add column if not exists access_m int not null default 6 check (access_m between 1 and 60), add column if not exists tg_link text not null default '', add column if not exists vg_file text,   -- vg_file: Telegram file_id of the fifth book
  add column if not exists pay_off_at timestamptz, add column if not exists first_on date, add column if not exists v int not null default 1,
  add column if not exists plans jsonb not null default '{"standard": {"now": 299000, "full": 427000}, "pro": {"now": 369000, "full": 527000}, "gold": {"now": 429000, "full": 613000}}';
create table if not exists public.course_win (
  student_id uuid primary key references public.students(id) on delete cascade,
  ends_at timestamptz not null
);
create table if not exists public.course_pay (
  id bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  plan text not null check (plan in ('standard', 'pro', 'gold')),
  amount int not null, sale boolean not null, img text not null,
  status text not null default 'new' check (status in ('new', 'ok', 'no')),
  created_at timestamptz not null default now(), decided_at timestamptz
);
create index if not exists course_pay_student on public.course_pay (student_id, created_at desc);
create index if not exists course_pay_new on public.course_pay (created_at) where status = 'new';

-- the first lesson list is taken back (Islamov writes his own syllabus): 24 empty lessons, once; lessons already filled in stay
do $$ begin
  if (select v from course_cfg where id = 1) < 2 then
    insert into course_lessons (n, skill) select g, (array['listening', 'reading', 'writing', 'speaking'])[(g - 1) % 4 + 1] from generate_series(1, 24) g on conflict (n) do nothing;
    update course_lessons set title = '', part = '', level = '' where not ready and d = '{}';
    update course_lessons set ready = false where coalesce(d ->> 'len', '') = '';   -- a lesson needs the length of its video now
    update course_cfg set v = 2 where id = 1;
  end if;
end $$;
create index if not exists course_work_wait on public.course_work (hw_at) where hw_at is not null and mark_at is null;

-- where the videos are: a private Cloudflare R2 bucket (Islamov 2026-12-29). The key can only read; it is written on the admin page, stays in this closed table and never goes back to a browser.
create table if not exists public.course_r2 (
  id int primary key default 1 check (id = 1),
  host text not null, bucket text not null, key text not null, secret text not null, at timestamptz not null default now()
);
alter table public.course_r2 enable row level security;
revoke all on table public.course_r2 from public, anon, authenticated, service_role;
alter table public.course_cfg enable row level security;
alter table public.course_lessons enable row level security;
alter table public.course_members enable row level security;
alter table public.course_work enable row level security;
alter table public.course_win enable row level security;
alter table public.course_pay enable row level security;
revoke all on table public.course_cfg, public.course_lessons, public.course_members, public.course_work, public.course_win, public.course_pay from public, anon, authenticated;

-- ---------- inside ----------
-- the first moment without access
create or replace function public.course_until(p_start date) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select ((p_start + make_interval(months => access_m))::date::timestamp) at time zone 'Asia/Tashkent' from course_cfg where id = 1 $$;

create or replace function public.course_in(p_id uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select on_ from course_cfg where id = 1), false) and exists (select 1 from course_members where student_id = p_id and active and now() < course_until(start_on)) $$;

-- may upload homework files
create or replace function public.course_up(p_id uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select course_in(p_id) and exists (select 1 from course_members where student_id = p_id and plan <> 'standard') $$;

-- how many exercises a lesson has
create or replace function public.course_exn(d jsonb) returns int
language sql immutable as $$ select case when jsonb_typeof(d -> 'ex') = 'array' then jsonb_array_length(d -> 'ex') else 0 end $$;

-- days of site Premium that come with a plan
create or replace function public.course_gift_days(p_plan text) returns int
language sql immutable as $$ select case p_plan when 'pro' then 30 when 'gold' then 90 else 0 end $$;

-- opens the gift: the days of the plan minus the days this student already got, so confirming again or changing the plan back and forth never adds twice.
-- cp.tier: 2 = the site's Pro, 3 = Max (prem_full_sync puts a higher plan that runs now first). No pay_requests row: no sale is counted and no books are sent by the bot
create or replace function public.course_gift(p_id uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare m course_members; d int;
begin
  select * into m from course_members where student_id = p_id for update;
  d := course_gift_days(m.plan) - m.gift;
  if d is null or d <= 0 then return 0; end if;
  perform set_config('cp.tier', case when m.plan = 'gold' then '3' else '2' end, true);
  update students set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => d) where id = p_id;
  perform set_config('cp.tier', '', true);
  update course_members set gift = gift + d where student_id = p_id;
  return d;
end $$;

-- all 5 books are in the bot
create or replace function public.course_books_ready() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select (select count(*) from book_files) >= 4 and coalesce((select vg_file <> '' from course_cfg where id = 1), false) $$;

-- tells the student bot to send the books of a Gold student now; nothing happens if they were sent, are not all in the bot, or the student has no Telegram (then they go when it is linked)
create or replace function public.course_books_call(p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_chat text;
begin
  select s.tg_chat into v_chat from course_members m join students s on s.id = m.student_id where m.student_id = p_id and m.plan = 'gold' and m.active and m.books_at is null;
  if v_chat is null or not course_books_ready() then return; end if;
  perform net.http_post(url := (select fn_url from app_fb where id = 1), body := jsonb_build_object('cbooks', v_chat), headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
exception when others then null;       -- a payment is never held up by the bot
end $$;

-- the bot (service role): the Gold books of this chat. p_auto = only what was not sent yet, claimed here so two calls never send twice; else (/kitob) all five
create or replace function public.course_books(p_chat text, p_auto boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare m course_members; v_had boolean; f jsonb;
begin
  select c.* into m from course_members c join students s on s.id = c.student_id where s.tg_chat = p_chat and c.plan = 'gold' and c.active order by c.books_at nulls first limit 1 for update of c;
  if m.student_id is null then return '{"own": false}'; end if;
  if not course_books_ready() then return '{"own": true, "files": []}'; end if;
  if p_auto and m.books_at is not null then return '{"own": true, "sent": true}'; end if;
  if p_auto and m.books_try > now() - interval '10 minutes' then return '{"own": true, "sent": true}'; end if;      -- a failing file is not tried again and again
  -- the four mock books may have come with Max before
  v_had := p_auto and exists (select 1 from pay_requests where student_id = m.student_id and books and status = 'ok' and books_sent is not null);
  select coalesce(jsonb_agg(jsonb_build_object('k', k, 'f', file_id) order by k), '[]') into f from book_files where not v_had;
  update course_members set books_at = coalesce(books_at, now()), books_try = now() where student_id = m.student_id;
  update pay_requests set books_sent = now() where student_id = m.student_id and books and status = 'ok' and books_sent is null;
  return jsonb_build_object('own', true, 'id', case when m.books_at is null then m.student_id end, 'files', f || jsonb_build_object('k', 'vocabulary', 'f', (select vg_file from course_cfg where id = 1)));
end $$;

create or replace function public.course_books_undo(p_id uuid) returns void
language sql security definer set search_path = public, extensions as $$
  update pay_requests p set books_sent = null from course_members m where m.student_id = p_id and p.student_id = p_id and p.books and p.books_sent = m.books_at;
  update course_members set books_at = null where student_id = p_id $$;

-- a book reached the bot: when it was the last one missing, those who paid before are sent theirs
create or replace function public.course_books_wait() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if course_books_ready() then perform course_books_call(student_id) from course_members where plan = 'gold' and active and books_at is null; end if;
  return null;
exception when others then return null;
end $$;
do $$ begin if to_regclass('public.book_files') is not null then
  drop trigger if exists course_books_wait on public.book_files;
  create trigger course_books_wait after insert or update on public.book_files for each statement execute function public.course_books_wait();
end if; end $$;

create or replace function public.course_book_save(p_from text, p_file_id text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_from is null or p_from <> coalesce((select chat from app_tg where id = 1), '-') then raise exception 'not admin'; end if;
  update course_cfg set vg_file = p_file_id where id = 1;
  perform course_books_call(student_id) from course_members where plan = 'gold' and active and books_at is null;      -- those who paid before the books were in the bot
  return course_books_ready();
end $$;

-- the steps after the video that this lesson has and this plan includes: x exercises, e practice video, h homework; true = the homework step is open / the lesson is finished
create or replace function public.course_step(p_plan text, l public.course_lessons, w public.course_work, p_end boolean) returns boolean
language sql stable as $$
  select w.seen_at is not null and (p_plan = 'standard' or (
    (course_exn(l.d) = 0 or w.ex_at is not null) and (coalesce(l.d ->> 'expl', '') = '' or w.expl_at is not null)
    and (not p_end or btrim(coalesce(l.d ->> 'hw', '')) = '' or w.hw_at is not null))) $$;

-- the lesson before this one is finished (lessons that are not ready are skipped; a lesson once started stays open)
create or replace function public.course_next(p_id uuid, p_n int) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from course_work where student_id = p_id and n = p_n and seen_at is not null)
    or coalesce((select coalesce(course_step(m.plan, l, w, true), false) from course_members m join course_lessons l on l.n < p_n and l.ready left join course_work w on w.student_id = m.student_id and w.n = l.n
                  where m.student_id = p_id order by l.n desc limit 1), true) $$;

drop function if exists public.course_open(date, int);
drop function if exists public.course_due(date, int);

-- the homework deadline = the first moment that is late: 00:00 (Tashkent) after due_days whole days from the day the homework opened. null = not open yet
create or replace function public.course_due(p_plan text, l public.course_lessons, w public.course_work) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(w.due_x, case when w.hw_first is not null or course_step(p_plan, l, w, false) then
    (((greatest(w.seen_at, w.ex_at, w.expl_at, (select plan_at from course_members where student_id = w.student_id)) at time zone 'Asia/Tashkent')::date + due_days + 1)::timestamp) at time zone 'Asia/Tashkent' end) from course_cfg where id = 1 $$;

create or replace function public.course_st(p_at timestamptz, p_due timestamptz) returns text
language sql stable as $$ select case when p_at < p_due then 'ok' when p_at is not null then 'late' when now() >= p_due then 'no' else 'wait' end $$;

create or replace function public.course_rows(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', l.n, 'skill', l.skill, 'part', l.part, 'level', l.level, 'title', l.title,
      'open_at', x.o, 'due', x.u, 'open', l.ready and now() >= x.o and course_next(p_id, l.n), 'ready', l.ready, 'done', coalesce(course_step(m.plan, l, w, true), false),
      'seen', case when w.seen_at is not null then 'ok' else 'wait' end, 'ex', case when w.ex_at is not null then jsonb_build_array(w.ex_ok, w.ex_n) end,
      'hw', case when m.plan <> 'standard' and btrim(coalesce(l.d ->> 'hw', '')) <> '' and l.ready or w.hw_first is not null then course_st(w.hw_first, x.u) else 'wait' end, 'mark', w.mark, 'note', w.note, 'checked', w.mark_at is not null) order by l.n), '[]'::jsonb)
    from course_members m cross join course_lessons l left join course_work w on w.student_id = m.student_id and w.n = l.n
    cross join lateral (select m.start_on::timestamp at time zone 'Asia/Tashkent' o, course_due(m.plan, l, w) u) x
   where m.student_id = p_id $$;

-- log-in + membership + the lesson is open; makes the student's row of this lesson and locks it
create or replace function public.course_take(p_sid uuid, p_pin text, p_n int) returns public.course_work
language plpgsql security definer set search_path = public, extensions as $$
declare s students; m course_members; w course_work;
begin
  s := st_check(p_sid, p_pin);
  if not course_in(s.id) then raise exception 'not in the course'; end if;
  select * into m from course_members where student_id = s.id;
  if not exists (select 1 from course_lessons where n = p_n and ready) or now() < m.start_on::timestamp at time zone 'Asia/Tashkent' then raise exception 'lesson closed'; end if;
  if not course_next(s.id, p_n) then raise exception 'finish the lesson before'; end if;
  insert into course_work (student_id, n) values (s.id, p_n) on conflict do nothing;
  select * into w from course_work where student_id = s.id and n = p_n for update;
  return w;
end $$;

create or replace function public.course_norm(p text) returns text
language sql immutable as $$ select btrim(regexp_replace(lower(translate(coalesce(p, ''), '’ʻʼ`', '''''''''')), '[\s.,!?;:"]+', ' ', 'g')) $$;

-- a video, recording, picture or PDF written as a file name (lesson-01.mp4) is in the R2 bucket; one written as https://... is used as it is
create or replace function public.course_file(p text) returns boolean
language sql immutable as $$ select coalesce(p, '') ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,150}\.(mp4|m4v|webm|mp3|pdf|jpg|png)$' and p !~ '\.\.|//|/\.' $$;

-- the link of a file in the bucket: signed (AWS Signature 4, which R2 uses), for this one file, only for reading, dead after p_sec seconds
create or replace function public.course_url(p text, p_sec int default 10800) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare r course_r2; d text := to_char(now() at time zone 'UTC', 'YYYYMMDD'); t text := to_char(now() at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"'); q text; k bytea; x text;
begin
  if not course_file(p) then return p; end if;
  select * into r from course_r2 where id = 1;
  if r.id is null then return null; end if;
  q := 'X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=' || r.key || '%2F' || d || '%2Fauto%2Fs3%2Faws4_request&X-Amz-Date=' || t || '&X-Amz-Expires=' || p_sec || '&X-Amz-SignedHeaders=host';
  k := convert_to('AWS4' || r.secret, 'UTF8');
  foreach x in array array[d, 'auto', 's3', 'aws4_request'] loop k := hmac(convert_to(x, 'UTF8'), k, 'sha256'); end loop;
  x := 'GET' || E'\n/' || r.bucket || '/' || p || E'\n' || q || E'\nhost:' || r.host || E'\n\nhost\nUNSIGNED-PAYLOAD';
  x := 'AWS4-HMAC-SHA256' || E'\n' || t || E'\n' || d || '/auto/s3/aws4_request' || E'\n' || encode(digest(convert_to(x, 'UTF8'), 'sha256'), 'hex');
  return 'https://' || r.host || '/' || r.bucket || '/' || p || '?' || q || '&X-Amz-Signature=' || encode(hmac(convert_to(x, 'UTF8'), k, 'sha256'), 'hex');
end $$;

-- what stands over the exercises: x = {i instruction, p text, au recording, im [pictures], s script}; the script only after the answers are sent
create or replace function public.course_x(x jsonb, p_done boolean) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_strip_nulls((case when p_done then x else x - 's' end) || jsonb_build_object('au', course_url(nullif(x ->> 'au', '')),
    'im', (select jsonb_agg(course_url(v) order by i) from jsonb_array_elements_text(case when jsonb_typeof(x -> 'im') = 'array' then x -> 'im' else '[]' end) with ordinality q(v, i)))) $$;

-- one lesson for the student: the steps that are not open yet are left out
create or replace function public.course_view(p_n int, w public.course_work) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_strip_nulls(jsonb_build_object('n', l.n, 'skill', l.skill, 'part', l.part, 'level', l.level, 'title', l.title, 'plan', m.plan,
      'tg', (select nullif(tg_link, '') from course_cfg where id = 1), 'who', (select s.name || coalesce(' · +' || s.phone, '') from students s where s.id = w.student_id),   -- shown over the video, so a copied recording shows whose account it came from
      'video', case when w.seen_at is null then course_url(l.d ->> 'video') end, 'len', l.d -> 'len', 'pos', w.pos, 'mat', (select coalesce(jsonb_agg(m || jsonb_build_object('u', course_url(m ->> 'u')) order by i), '[]') from jsonb_array_elements(case when jsonb_typeof(l.d -> 'mat') = 'array' then l.d -> 'mat' else '[]' end) with ordinality q(m, i)), 'seen', w.seen_at is not null,
      'exn', case when c.p then course_exn(l.d) else 0 end, 'exdone', w.ex_at is not null, 'ok', w.ex_ok,
      'ex', case when c.p and w.seen_at is not null then (select jsonb_agg(case when w.ex_at is null then e - 'a' - 'w' else e end order by i) from jsonb_array_elements(case when course_exn(l.d) > 0 then l.d -> 'ex' else '[]' end) with ordinality q(e, i)) end,
      'x', case when c.p and w.seen_at is not null and course_exn(l.d) > 0 and jsonb_typeof(l.d -> 'x') = 'object' then course_x(l.d -> 'x', w.ex_at is not null) end,
      'mine', w.ex, 'hasexpl', c.p and coalesce(l.d ->> 'expl', '') <> '', 'explopen', c.x, 'expl', case when c.x and w.expl_at is null then course_url(l.d ->> 'expl') end, 'elen', l.d -> 'elen', 'epos', w.epos, 'expldone', w.expl_at is not null,
      'hwopen', c.h, 'hw', case when c.h then l.d -> 'hw' end, 'end', course_step(m.plan, l, w, true),
      'sent', w.hw, 'sent_at', w.hw_at, 'mark', w.mark, 'note', w.note, 'checked', w.mark_at is not null, 'due', course_due(m.plan, l, w)))
    from course_lessons l join course_members m on m.student_id = w.student_id
    cross join lateral (select m.plan <> 'standard' p, m.plan <> 'standard' and w.seen_at is not null and (course_exn(l.d) = 0 or w.ex_at is not null) x, m.plan <> 'standard' and course_step(m.plan, l, w, false) h) c
   where l.n = p_n $$;

-- ---------- the student ----------
-- a receipt with the lower price, sent in the window, was refused less than 48 hours ago: a corrected one keeps the price
create or replace function public.course_retry(p_id uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select p.sale and p.status = 'no' and p.decided_at > now() - interval '48 hours'
      and p.created_at < (select ends_at + interval '1 hour' from course_win where student_id = p_id) from course_pay p where p.student_id = p_id order by p.id desc limit 1), false) $$;

-- the plans page. A guest gets the prices; a student also their window, their receipt and their plan. p_start: the plans are on the screen, so the 24 hours start (once)
create or replace function public.course_plans(p_sid uuid, p_pin text, p_start boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; c course_cfg; m course_members; e timestamptz; r jsonb;
begin
  select * into c from course_cfg where id = 1;
  r := jsonb_build_object('plans', c.plans, 'h', c.sale_h, 'pay', c.pay_on, 'first', c.first_on, 'ready', (select count(*) from course_lessons where ready), 'on', c.on_,
    'access', c.access_m, 'gift', jsonb_build_object('pro', course_gift_days('pro'), 'gold', course_gift_days('gold')));
  if p_sid is null then return r; end if;
  s := st_check(p_sid, p_pin);
  select * into m from course_members where student_id = s.id;
  if m.student_id is null and c.pay_on and p_start then insert into course_win values (s.id, now() + make_interval(hours => c.sale_h)) on conflict do nothing; end if;
  select ends_at into e from course_win where student_id = s.id;
  return r || jsonb_build_object('now', now(), 'ends', e, 'plan', m.plan, 'paused', not m.active, 'retry', course_retry(s.id),
    'pend', (select jsonb_build_object('id', id, 'plan', plan, 'status', status, 'amount', amount) from course_pay where student_id = s.id order by id desc limit 1),
    'card', case when c.pay_on then (select jsonb_build_object('card', card, 'holder', holder, 'note', note) from app_pay where id = 1) end);
end $$;

-- a receipt. The server sets the price: the lower one inside the window, when a refused receipt is sent again, or up to one hour
-- after the window if the page still showed the lower price (p_sum = the price on the page; it only chooses between the two prices)
create or replace function public.course_buy(p_sid uuid, p_pin text, p_plan text, p_img text, p_sum int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students := st_check(p_sid, p_pin); c course_cfg; v_sale boolean; v_sum int; v_img text := p_img;
begin
  select * into c from course_cfg where id = 1;
  if not c.pay_on and not coalesce(now() < c.pay_off_at + interval '1 hour', false) then raise exception 'pay closed'; end if;
  if p_plan is null or p_plan not in ('standard', 'pro', 'gold') then raise exception 'bad plan'; end if;
  if p_img is null or length(p_img) > 1200000 then raise exception 'bad image'; end if;
  if p_img !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then raise exception 'bad image'; end if;
  perform pg_advisory_xact_lock(hashtext('cpay:' || s.id::text));
  if exists (select 1 from course_members where student_id = s.id) then raise exception 'already a member'; end if;
  if exists (select 1 from course_pay where student_id = s.id and status = 'new') then raise exception 'waiting'; end if;
  if (select count(*) from course_pay where student_id = s.id and created_at > now() - interval '1 day') >= 3 then raise exception 'too many'; end if;
  v_sale := coalesce((select now() < ends_at or (p_sum = (c.plans -> p_plan ->> 'now')::int and now() < ends_at + interval '1 hour') from course_win where student_id = s.id), false)
    or course_retry(s.id);
  v_sum := (c.plans -> p_plan ->> case when v_sale then 'now' else 'full' end)::int;
  update course_pay set img = '' where img <> '' and status <> 'new' and decided_at < now() - interval '90 days';
  if pg_database_size(current_database()) > 470 * 1048576 or rate_add('course_img_day', 86400, octet_length(v_img)) > 40000000 then v_img := ''; end if;
  insert into course_pay (student_id, plan, amount, sale, img) values (s.id, p_plan, v_sum, v_sale, v_img);
  perform tg_send('🎓 Online course: yangi chek' || chr(10) || s.name || ', +' || coalesce(s.phone, '-') || chr(10) || initcap(p_plan) || ', ' || v_sum || ' soʻm' || case when v_sale then ' (24 soatlik narx)' else ' (toʻliq narx)' end
    || case when v_img = '' then chr(10) || 'Chek rasmi saqlanmadi (bazada joy kam), oʻquvchidan soʻrang.' else '' end || chr(10) || 'Chekni koʻrish va tasdiqlash: cefrprepxr.uz/#courseadm');
  return course_plans(p_sid, p_pin, false);
end $$;

create or replace function public.course_me(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; m course_members; c course_cfg;
begin
  s := st_check(p_sid, p_pin);
  select * into m from course_members where student_id = s.id and active;
  if m.student_id is null then return jsonb_build_object('in', false); end if;
  select * into c from course_cfg where id = 1;
  if c.on_ and now() >= course_until(m.start_on) then return jsonb_build_object('in', true, 'plan', m.plan, 'ended', course_until(m.start_on)); end if;
  -- the channel opens with the payment, also while the lessons are being prepared
  if not c.on_ then return jsonb_build_object('in', true, 'plan', m.plan, 'soon', true, 'gift', m.gift, 'first', c.first_on, 'tg', case when now() < course_until(m.start_on) then c.tg_link end, 'bot', m.plan = 'gold' and course_books_ready()); end if;
  return jsonb_build_object('in', true, 'plan', m.plan, 'until', course_until(m.start_on), 'tg', c.tg_link, 'bot', m.plan = 'gold' and course_books_ready(), 'start', m.start_on, 'lessons', course_rows(s.id));
end $$;

create or replace function public.course_lesson(p_sid uuid, p_pin text, p_n int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin return course_view(p_n, course_take(p_sid, p_pin, p_n)); end $$;

-- how far a video was watched (p_k: 'v' the lesson, 'e' the practice video). The clock starts at p_play; a new place counts only as fast as real time goes,
-- so a jump forward is not accepted. At the end the step is closed: attendance for the lesson, the homework for the practice video.
create or replace function public.course_watch(p_sid uuid, p_pin text, p_n int, p_k text, p_pos numeric, p_dur numeric, p_play boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); l course_lessons; v boolean := p_k = 'v'; o numeric; t timestamptz; q numeric; k numeric; v_end boolean;
begin
  if p_k is null or p_k not in ('v', 'e') or p_pos is null or p_pos < 0 or p_pos > 36000 then raise exception 'bad input'; end if;
  if (case when v then w.seen_at else w.expl_at end) is not null then return course_view(p_n, w); end if;      -- already watched to the end
  select * into l from course_lessons where n = p_n;
  if coalesce(l.d ->> case when v then 'video' else 'expl' end, '') = '' then raise exception 'no video'; end if;
  if not v and not coalesce((course_view(p_n, w) ->> 'explopen')::boolean, false) then raise exception 'exercises first'; end if;
  o := case when v then w.pos else w.epos end; t := case when v then w.pos_at else w.epos_at end;
  k := (l.d ->> case when v then 'len' else 'elen' end)::numeric;     -- the admin page finds it from the link; without it a lesson cannot be ready
  q := case when p_play or t is null then o else greatest(o, least(p_pos, o + extract(epoch from clock_timestamp() - t) * 1.1 + 3)) end;
  v_end := coalesce(k, 0) > 0 and q >= k - least(10, greatest(4, k * 0.03));
  if v then update course_work set pos = q, pos_at = clock_timestamp(), seen_at = coalesce(seen_at, case when v_end then now() end) where student_id = w.student_id and n = p_n returning * into w;
  else update course_work set epos = q, epos_at = clock_timestamp(), expl_at = coalesce(expl_at, case when v_end then now() end) where student_id = w.student_id and n = p_n returning * into w; end if;
  if v_end then return course_view(p_n, w); end if;
  return jsonb_build_object('pos', q);
end $$;

-- exercises are sent once: the server counts them, then the answers and the explanation video open
create or replace function public.course_ex(p_sid uuid, p_pin text, p_n int, p_a jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); x jsonb; k int; c int;
begin
  if exists (select 1 from course_members where student_id = w.student_id and plan = 'standard') then raise exception 'not in the plan'; end if;
  if w.seen_at is null then raise exception 'watch first'; end if;
  if w.ex_at is null then
    select d -> 'ex' into x from course_lessons where n = p_n;
    if jsonb_typeof(x) is distinct from 'array' or jsonb_array_length(x) = 0 then raise exception 'no exercises'; end if;
    k := jsonb_array_length(x);
    if jsonb_typeof(p_a) is distinct from 'array' or jsonb_array_length(p_a) <> k or length(p_a::text) > 20000 then raise exception 'bad input'; end if;
    select count(*) into c from jsonb_array_elements(x) with ordinality q(e, i)
     where exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(e -> 'a') = 'array' then e -> 'a' else jsonb_build_array(e -> 'a') end) v
                    where course_norm(v) = course_norm(p_a ->> (i::int - 1)) and course_norm(v) <> '');
    update course_work set ex_at = now(), ex = p_a, ex_ok = c, ex_n = k where student_id = w.student_id and n = p_n returning * into w;
  end if;
  return course_view(p_n, w);
end $$;

-- homework: text and / or files of the student's own folder. It can be sent again until the teacher has marked it.
create or replace function public.course_hw(p_sid uuid, p_pin text, p_n int, p_text text, p_files jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare w course_work := course_take(p_sid, p_pin, p_n); t text := left(btrim(coalesce(p_text, '')), 6000); f jsonb := coalesce(p_files, '[]'::jsonb);
begin
  if not (course_view(p_n, w) ->> 'hwopen')::boolean then raise exception 'steps first'; end if;
  if w.mark_at is not null then raise exception 'already checked'; end if;
  if w.hw_tries >= 20 then raise exception 'too many'; end if;
  if jsonb_typeof(f) <> 'array' or jsonb_array_length(f) > 8 then raise exception 'bad input'; end if;
  if exists (select 1 from jsonb_array_elements(f) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ ('^' || w.student_id || '/[A-Za-z0-9-]{1,60}\.(jpg|png|webp|heic|heif|pdf|webm|ogg|m4a|mp3|wav)$')) then raise exception 'bad file'; end if;
  if t = '' and jsonb_array_length(f) = 0 then raise exception 'empty'; end if;
  update course_work set hw = jsonb_build_object('t', t, 'f', f), hw_at = now(), hw_first = coalesce(hw_first, now()), hw_tries = hw_tries + 1
   where student_id = w.student_id and n = p_n returning * into w;
  return course_view(p_n, w);
end $$;

-- ---------- the admin ----------
create or replace function public.a_course(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return jsonb_build_object('cfg', (select jsonb_build_object('on', on_, 'due_days', due_days, 'access', access_m, 'tg', tg_link, 'r2', coalesce((select jsonb_build_object('ok', true, 'host', host, 'bucket', bucket, 'key', '…' || right(key, 4)) from course_r2 where id = 1), '{"ok": false}'), 'books', course_books_ready(), 'books_n', (select count(*) from book_files) + case when coalesce(vg_file, '') <> '' then 1 else 0 end, 'pay', pay_on, 'first', first_on, 'plans', plans, 'h', sale_h, 'gift', true) from course_cfg where id = 1),
    'lessons', (select coalesce(jsonb_agg(to_jsonb(l) order by n), '[]') from course_lessons l),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('sid', s.id, 'name', s.name, 'start', m.start_on, 'until', course_until(m.start_on), 'ended', on_ and now() >= course_until(m.start_on), 'active', m.active, 'plan', m.plan, 'gift', m.gift, 'rows', course_rows(s.id)) order by s.name), '[]')
                  from course_members m join students s on s.id = m.student_id cross join course_cfg),
    'work', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select s.id sid, s.name, w.n, w.hw, w.hw_at, w.ex_ok, w.ex_n, w.hw_at >= course_due(m.plan, l, w) late
               from course_work w join course_lessons l on l.n = w.n join students s on s.id = w.student_id join course_members m on m.student_id = w.student_id
               where w.hw_at is not null and w.mark_at is null order by w.hw_at limit 100) q),
    'pays', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select p.id, s.name, s.phone, p.plan, p.amount, p.sale, p.status, p.created_at, p.decided_at, p.img <> '' img from course_pay p join students s on s.id = p.student_id
               order by p.status = 'new' desc, p.id desc limit 60) q),
    'sum', (select jsonb_build_object('n', count(*), 'sum', coalesce(sum(amount), 0)) from course_pay where status = 'ok'));
end $$;

-- the admin page opens a video of the bucket: its length, a test, the preview
create or replace function public.a_course_url(pw text, p_f text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if not course_file(p_f) then raise exception 'bad link'; end if;
  return course_url(p_f, 3600);
end $$;

create or replace function public.a_course_img(pw text, p_id bigint) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); return (select img from course_pay where id = p_id); end $$;

-- one change at a time: p_d = {on} | {due_days} | {tg} | {r2: {host, bucket, key, secret}} | {lesson: {n, skill, part, level, title, ready, d}} | {add: {sid, start, plan, move}} | {plan: {sid, plan}} | {pay: {id, ok}} | {pay_on} | {first} | {pause: {sid, active}} | {due: {sid, n, until}} | {mark: {sid, n, at, mark, note}}
create or replace function public.a_course_set(pw text, p_d jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare x jsonb; r course_pay; v_day date := greatest((now() at time zone 'Asia/Tashkent')::date, (select first_on from course_cfg where id = 1));
begin
  perform admin_only(pw);
  if p_d ? 'on' then
    -- the students who paid before the lessons were open start on the day they open
    if (p_d ->> 'on')::boolean and not (select on_ from course_cfg where id = 1) then
      update course_members m set start_on = v_day where (start_on < v_day or exists (select 1 from course_pay y where y.student_id = m.student_id and y.status = 'ok')) and not exists (select 1 from course_work w where w.student_id = m.student_id);
    end if;
    update course_cfg set on_ = (p_d ->> 'on')::boolean where id = 1;
  end if;
  if p_d ? 'pay_on' then
    -- while payment is locked the students' 24 hours stand still
    if (p_d ->> 'pay_on')::boolean then update course_win set ends_at = ends_at + (now() - c.pay_off_at) from course_cfg c where c.id = 1 and not c.pay_on and ends_at > c.pay_off_at; end if;
    update course_cfg set pay_off_at = case when (p_d ->> 'pay_on')::boolean then null when pay_on then now() else pay_off_at end, pay_on = (p_d ->> 'pay_on')::boolean where id = 1;
  end if;
  if p_d ? 'first' then update course_cfg set first_on = nullif(p_d ->> 'first', '')::date where id = 1; end if;
  if p_d ? 'pay' then x := p_d -> 'pay';
    select * into r from course_pay where id = (x ->> 'id')::bigint for update;
    if r.id is null or r.status <> 'new' then raise exception 'changed'; end if;
    update course_pay set status = case when (x ->> 'ok')::boolean then 'ok' else 'no' end, decided_at = now() where id = r.id;
    if (x ->> 'ok')::boolean then
      insert into course_members (student_id, start_on, plan) values (r.student_id, v_day, r.plan) on conflict (student_id) do update set plan = excluded.plan, active = true, plan_at = case when course_members.plan = 'standard' then now() else course_members.plan_at end;
      perform course_gift(r.student_id); perform course_books_call(r.student_id);
    end if;
  end if;
  if p_d ? 'plan' then x := p_d -> 'plan'; update course_members set plan = x ->> 'plan', plan_at = case when plan = 'standard' then now() else plan_at end where student_id = (x ->> 'sid')::uuid; perform course_gift((x ->> 'sid')::uuid); perform course_books_call((x ->> 'sid')::uuid); end if;
  if p_d ? 'tg' then
    if coalesce(p_d ->> 'tg', '') !~ '^(https://t\.me/[A-Za-z0-9_+/-]{3,100})?$' then raise exception 'bad link'; end if;
    update course_cfg set tg_link = coalesce(p_d ->> 'tg', '') where id = 1;
  end if;
  if p_d ? 'r2' then x := p_d -> 'r2';
    if coalesce(x ->> 'host', '') !~ '^[0-9a-f]{32}(\.(eu|us))?\.r2\.cloudflarestorage\.com$' or coalesce(x ->> 'bucket', '') !~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$'
      or coalesce(x ->> 'key', '') !~ '^[A-Za-z0-9]{16,128}$' or coalesce(x ->> 'secret', '') !~ '^[A-Za-z0-9/+=]{32,128}$' then raise exception 'bad r2'; end if;
    insert into course_r2 (id, host, bucket, key, secret) values (1, x ->> 'host', x ->> 'bucket', x ->> 'key', x ->> 'secret')
      on conflict (id) do update set host = excluded.host, bucket = excluded.bucket, key = excluded.key, secret = excluded.secret, at = now();
  end if;
  if p_d ? 'due_days' then update course_cfg set due_days = (p_d ->> 'due_days')::int where id = 1; end if;
  if p_d ? 'lesson' then x := p_d -> 'lesson';
    if length(x::text) > 200000 or jsonb_typeof(coalesce(x -> 'd', '{}')) <> 'object' then raise exception 'bad input'; end if;
    if jsonb_typeof(coalesce(x #> '{d,ex}', '[]')) <> 'array' or jsonb_typeof(coalesce(x #> '{d,mat}', '[]')) <> 'array' or jsonb_typeof(coalesce(x #> '{d,x}', '{}')) <> 'object' or jsonb_typeof(coalesce(x #> '{d,x,im}', '[]')) <> 'array' then raise exception 'bad input'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(x #> '{d,ex}', '[]')) e where jsonb_typeof(e) <> 'object') then raise exception 'bad input'; end if;
    if exists (select 1 from (select x #>> '{d,x,au}' u union all select jsonb_array_elements_text(coalesce(x #> '{d,x,im}', '[]')) union all select coalesce(m ->> 'u', '-') from jsonb_array_elements(coalesce(x #> '{d,mat}', '[]')) m) v
      where coalesce(u, '') <> '' and u !~ '^https://[^\s"''<>]+$' and not course_file(u)) then raise exception 'bad link'; end if;
    if exists (select 1 from course_lessons l join course_work w on w.n = l.n and (w.ex_at is not null or w.hw_at is not null) where l.n = (x ->> 'n')::int
        and jsonb_array_length(coalesce(l.d -> 'ex', '[]')) <> jsonb_array_length(coalesce(x #> '{d,ex}', '[]'))) then raise exception 'already used'; end if;
    if exists (select 1 from (values (x #>> '{d,video}'), (x #>> '{d,expl}')) v(u) where coalesce(u, '') <> '' and u !~ '^https://' and not course_file(u)) then raise exception 'bad link'; end if;
    if coalesce((x ->> 'ready')::boolean, false) and (coalesce(x #>> '{d,video}', '') = '' or coalesce((x #>> '{d,len}')::numeric, 0) <= 0 or (coalesce(x #>> '{d,expl}', '') <> '' and coalesce((x #>> '{d,elen}')::numeric, 0) <= 0)) then raise exception 'no length'; end if;
    insert into course_lessons (n, skill, part, level, title, ready, d)
      values ((x ->> 'n')::int, x ->> 'skill', coalesce(x ->> 'part', ''), coalesce(x ->> 'level', ''), coalesce(x ->> 'title', ''), coalesce((x ->> 'ready')::boolean, false), coalesce(x -> 'd', '{}'))
      on conflict (n) do update set skill = excluded.skill, part = excluded.part, level = excluded.level, title = excluded.title, ready = excluded.ready, d = excluded.d;
  end if;
  if p_d ? 'add' then x := p_d -> 'add';
    if not coalesce((x ->> 'move')::boolean, false) and exists (select 1 from course_members where student_id = (x ->> 'sid')::uuid) then raise exception 'already a member'; end if;
    insert into course_members (student_id, start_on, plan) values ((x ->> 'sid')::uuid, (x ->> 'start')::date, coalesce(x ->> 'plan', 'pro'))
      on conflict (student_id) do update set start_on = excluded.start_on;
    if not coalesce((x ->> 'move')::boolean, false) then perform course_gift((x ->> 'sid')::uuid); perform course_books_call((x ->> 'sid')::uuid); end if;
  end if;
  if p_d ? 'pause' then x := p_d -> 'pause'; update course_members set active = (x ->> 'active')::boolean where student_id = (x ->> 'sid')::uuid; end if;
  if p_d ? 'due' then x := p_d -> 'due';
    insert into course_work (student_id, n, due_x) select student_id, (x ->> 'n')::int, ((x ->> 'until')::date + 1)::timestamp at time zone 'Asia/Tashkent' from course_members where student_id = (x ->> 'sid')::uuid
      on conflict (student_id, n) do update set due_x = excluded.due_x;
  end if;
  if p_d ? 'mark' then x := p_d -> 'mark';
    update course_work set mark = (x ->> 'mark')::int, note = left(btrim(coalesce(x ->> 'note', '')), 2000), mark_at = now()
     where student_id = (x ->> 'sid')::uuid and n = (x ->> 'n')::int and hw_at = (x ->> 'at')::timestamptz;  -- the version the teacher has seen
    if not found then raise exception 'changed'; end if;
  end if;
  return true;
end $$;

-- files: the group bot asks hw_auth who is uploading; a member of the course may upload too (Workbook pages stay closed: hw_pages gives none)
do $$
declare s text := pg_get_functiondef('public.hw_auth(uuid, text, text)'::regprocedure); a text := 'if not exists (select 1 from hw_members m';
begin
  if s ~ 'course_in\(' then execute replace(s, 'course_in(', 'course_up('); s := 'course_up'; end if;     -- the first version let every member in
  if s !~ 'course_up' then
    if position(a in s) = 0 then raise exception 'course_1229: hw_auth has changed'; end if;
    execute replace(s, a, 'if not course_up(s.id) and not exists (select 1 from hw_members m');
  end if;
end $$;

-- ---------- who may call what ----------
revoke all on function public.course_in(uuid), public.course_until(date), public.course_due(text, public.course_lessons, public.course_work), public.course_st(timestamptz, timestamptz), public.course_rows(uuid),
  public.course_take(uuid, text, int), public.course_view(int, public.course_work), public.course_norm(text), public.course_up(uuid), public.course_exn(jsonb), public.course_step(text, public.course_lessons, public.course_work, boolean), public.course_next(uuid, int), public.course_retry(uuid), public.course_gift_days(text), public.course_gift(uuid),
  public.course_file(text), public.course_url(text, int), public.course_x(jsonb, boolean), public.course_books_ready(), public.course_books_call(uuid), public.course_books(text, boolean), public.course_books_undo(uuid), public.course_books_wait(), public.course_book_save(text, text) from public, anon, authenticated;
grant execute on function public.course_books(text, boolean), public.course_books_undo(uuid), public.course_book_save(text, text) to service_role;
drop function if exists public.course_seen(uuid, text, int, text);
revoke all on function public.course_me(uuid, text), public.course_lesson(uuid, text, int), public.course_watch(uuid, text, int, text, numeric, numeric, boolean), public.course_plans(uuid, text, boolean), public.course_buy(uuid, text, text, text, int), public.a_course_img(text, bigint), public.course_ex(uuid, text, int, jsonb),
  public.course_hw(uuid, text, int, text, jsonb), public.a_course(text), public.a_course_url(text, text), public.a_course_set(text, jsonb) from public;
grant execute on function public.course_me(uuid, text), public.course_lesson(uuid, text, int), public.course_watch(uuid, text, int, text, numeric, numeric, boolean), public.course_plans(uuid, text, boolean), public.course_buy(uuid, text, text, text, int), public.a_course_img(text, bigint), public.course_ex(uuid, text, int, jsonb),
  public.course_hw(uuid, text, int, text, jsonb), public.a_course(text), public.a_course_url(text, text), public.a_course_set(text, jsonb) to anon, authenticated;

select 'ok: course_1229' as result;
