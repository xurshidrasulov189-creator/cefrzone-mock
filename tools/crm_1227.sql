-- crm_1227.sql (2026-12-27): CRM for the admin panel, part 1. Idempotent. Runs alone in Supabase -> SQL Editor, and inside tools/pending_all.sql.
--   1) sales pipeline: the stage of every student is COUNTED from their real actions (new, tried, hot, ended, paid);
--      only "talk" (the admin wrote or called) and "lost" (said no, with a reason) come from the admin's own marks.
--   2) student card: one timeline of tests, payments, Premium page, bot messages, notes, calls, tasks.
--   3) tasks with a date; at 08:20 Tashkent the admin bot lists today's ones (only when there is something).
--   4) messages: the admin writes from the card through the student bot, the student's answer comes back to the card;
--      four automatic rules, ALL OFF until the admin switches them on.
-- Safety: every admin function asks admin_only(pw) (a teacher with a subscription is refused); bot functions are for service_role only;
--   an automatic message takes the student's evening slot of bot_slot, so nobody gets more than two automatic messages a day.
-- Payments, prices, log-in and PIN functions are not touched.

do $$ begin
  if to_regclass('public.bot_slot') is null or to_regprocedure('public.grow_key_ok(text)') is null or to_regprocedure('public.tch_prem(uuid)') is null then
    raise exception 'Avval tools/pending_all.sql ni ishga tushiring (CEFRprep loyihasida)';
  end if;
end $$;

-- ---------- tables ----------
create table if not exists public.crm_log (             -- what the admin did or learned about a student
  id bigserial primary key,
  sid uuid not null references public.students(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null check (kind in ('note', 'call', 'tg', 'lost', 'back', 'why')),   -- why = the student chose a reason in the bot
  code text, txt text
);
create index if not exists crm_log_sid on public.crm_log (sid, at desc);
create table if not exists public.crm_task (
  id bigserial primary key,
  sid uuid references public.students(id) on delete cascade,    -- null = a task without a student
  txt text not null, due date not null,
  at timestamptz not null default now(), done_at timestamptz
);
create index if not exists crm_task_open on public.crm_task (due) where done_at is null;
create index if not exists crm_task_sid on public.crm_task (sid);
create table if not exists public.crm_msg (
  id bigserial primary key,
  sid uuid not null references public.students(id) on delete cascade,
  at timestamptz not null default now(),
  dir text not null check (dir in ('in', 'out')),
  rule text,                                            -- null = written by the admin, else the key of the automatic rule
  txt text not null,
  st text not null default 'wait' check (st in ('wait', 'going', 'sent', 'fail', 'new', 'read')),   -- in: new / read
  st_at timestamptz not null default now(),
  adm_chat text,
  adm_mid bigint                                        -- the admin's Telegram message about this answer (a reply to it goes to the student)
);
create index if not exists crm_msg_sid on public.crm_msg (sid, at desc);
create index if not exists crm_msg_wait on public.crm_msg (st) where st in ('wait', 'going', 'new');
create table if not exists public.crm_rule (
  k text primary key, is_on boolean not null default false, txt text not null, at timestamptz not null default now()
);
insert into public.crm_rule (k, txt) values
  ('pay', '{ism}, Premium sahifasini ochgan edingiz, lekin toʻxtab qoldingiz. Savolingiz boʻlsa, shu yerga yozing, oʻzimiz javob beramiz.

Yoki bitta tugma bosing: nima toʻxtatib turibdi?'),
  ('ended', '{ism}, Premium obunangiz {sana} da tugadi. Natijalaringiz va rejangiz joyida turibdi, xohlagan kuningiz shu yerdan davom ettirasiz.

Davom ettirmasangiz ham sababini ayting, biz uchun muhim:'),
  ('idle', '{ism}, Premium ochiq, lekin {kun} kundan beri mashq qilmadingiz. Kunlar bekor ketmasin 🙂

Qayerda toʻxtab qoldingiz? Shu yerga yozing yoki bitta tugma bosing:'),
  ('gone', '{ism}, {kun} kundan beri koʻrinmayapsiz. Bu safar mashq soʻramayman, bitta savolim bor: nima xalaqit berdi?

Bitta tugma bosing yoki shu yerga yozing:')
on conflict (k) do nothing;

-- ---------- autopilot (2026-12-27): 3 messages (day 1, 3, 7), then 30 days of silence; "later" and "not needed" buttons ----------
alter table public.crm_log drop constraint if exists crm_log_kind_check;
alter table public.crm_log add constraint crm_log_kind_check check (kind in ('note', 'call', 'tg', 'lost', 'back', 'why', 'later'));   -- later = the student asked to write in N days
alter table public.crm_msg add column if not exists step int;                         -- 1, 2, 3 of an automatic sequence
alter table public.crm_rule add column if not exists txt2 text, add column if not exists txt3 text;
create table if not exists public.crm_cfg (id int primary key default 1 check (id = 1), cap int not null default 30 check (cap between 1 and 100));   -- cap = new sequences started in one evening
insert into public.crm_cfg (id) values (1) on conflict do nothing;
create table if not exists public.crm_later (sid uuid primary key references public.students(id) on delete cascade, due date not null, at timestamptz not null default now(), sent_at timestamptz);
insert into public.crm_rule (k, txt) values ('later', '{ism}, kelishganimizdek yozyapman 🙂

Davom etamizmi? Bugungi mashq tayyor, 5–6 daqiqa oladi:') on conflict (k) do nothing;
update public.crm_rule r set txt2 = coalesce(r.txt2, v.t2), txt3 = coalesce(r.txt3, v.t3) from (values
  ('pay', '{ism}, bitta maslahat: hamma testni ketma-ket emas, avval eng kuchsiz qismingizni ishlang. Shunda vaqtingiz bekor ketmaydi.

Oxirgi natijangiz: {natija}

5 daqiqangiz boʻlsa, hozir boshlang:', '{ism}, Premium haqida oxirgi marta yozyapman, keyin bir oy bu haqda yozmayman.

Bitta savol: nima toʻgʻri kelmadi?'),
  ('ended', '{ism}, Premium tugagan boʻlsa ham, bepul testlar va natijalaringiz ochiq turibdi.

Oxirgi natijangiz: {natija}

Bitta qisqa mashq bilan davom eting:', '{ism}, obuna haqida oxirgi marta yozyapman, keyin bir oy bu haqda yozmayman.

Bitta savol: davom ettirmaslikka nima sabab boʻldi?'),
  ('idle', '{ism}, bugun faqat bitta part ishlang: 5–6 daqiqa, xolos. Boshlash eng qiyini, qolgani oson ketadi.

Oxirgi natijangiz: {natija}', '{ism}, Premium {sana} gacha ochiq. Shu kunlardan foydalanib qoling.

Mashq qilishga nima xalaqit beryapti? Bitta tugma bosing:'),
  ('gone', '{ism}, qaytish uchun katta reja kerak emas: 6 ta savol, 5 daqiqa.

Oxirgi natijangiz: {natija}

Shu yerdan boshlang:', '{ism}, bu haqda oxirgi marta yozyapman, keyin bir oy yozmayman.

Imtihonga tayyorgarlikni toʻxtatdingizmi? Sababini ayting, biz uchun muhim:')) v(k, t2, t3)
  where r.k = v.k and (r.txt2 is null or r.txt3 is null);

alter table public.crm_cfg enable row level security; alter table public.crm_later enable row level security;
revoke all on table public.crm_cfg, public.crm_later from public, anon, authenticated;
alter table public.crm_log enable row level security; alter table public.crm_task enable row level security;
alter table public.crm_msg enable row level security; alter table public.crm_rule enable row level security;
revoke all on table public.crm_log, public.crm_task, public.crm_msg, public.crm_rule from public, anon, authenticated;
revoke all on sequence public.crm_log_id_seq, public.crm_task_id_seq, public.crm_msg_id_seq from public, anon, authenticated;

-- ---------- the pipeline: one row per student ----------
create or replace function public.crm_rows(p_sid uuid default null)
returns table (id uuid, name text, phone text, born timestamptz, seen timestamptz, until timestamptz, prem boolean, tg boolean, seg text, stage text,
  tests int, paid int, pays int, pend boolean, pm_at timestamptz, talk_at timestamptz, lost_code text, why text, unread int, task date, src text, exam date)
language sql stable security definer set search_path = public, extensions as $$
  with s as (select * from students x where p_sid is null or x.id = p_sid),
  t as (select a.student_id, sum(a.n)::int n from (
      select student_id, count(*) n from reading_attempts where p_sid is null or student_id = p_sid group by 1
      union all select student_id, count(*) from listening_attempts where p_sid is null or student_id = p_sid group by 1
      union all select student_id, count(*) from writing_attempts where p_sid is null or student_id = p_sid group by 1
      union all select student_id, count(*) from practice_fb where p_sid is null or student_id = p_sid group by 1) a group by 1),
  ac as (select distinct student_id from activity where kind <> 'carry' and (p_sid is null or student_id = p_sid)),
  p as (select student_id, coalesce(sum(amount) filter (where status = 'ok'), 0)::int sum, count(*) filter (where status = 'ok')::int n,
          bool_or(status = 'new') pend, max(coalesce(decided_at, created_at)) filter (where status = 'ok') last
          from pay_requests where p_sid is null or student_id = p_sid group by 1),
  v as (select sid, max(at) filter (where view in ('pm_view', 'premium', 'rprem') or view like 'pm\_plan\_%') pm from visits
         where sid is not null and at > now() - interval '30 days' and (p_sid is null or sid = p_sid) group by 1),
  sr as (select distinct on (sid) sid, coalesce(nullif(src, ''), 'direct') src from visits where sid is not null and (p_sid is null or sid = p_sid) order by sid, at),
  l as (select sid, max(at) filter (where kind in ('call', 'tg')) talk, max(at) filter (where kind = 'lost') lost, max(at) filter (where kind = 'back') back,
          (array_agg(code order by at desc) filter (where kind = 'lost'))[1] code, (array_agg(code order by at desc) filter (where kind = 'why'))[1] why
          from crm_log where p_sid is null or sid = p_sid group by 1),
  m as (select sid, max(at) filter (where dir = 'out' and rule is null and st <> 'fail') talk, count(*) filter (where dir = 'in' and st = 'new')::int unread
          from crm_msg where p_sid is null or sid = p_sid group by 1),
  k as (select sid, min(due) due from crm_task where done_at is null and sid is not null and (p_sid is null or sid = p_sid) group by 1),
  h as (select hm.student_id, bool_or(g.teacher_id is not null) own from hw_members hm join hw_groups g on g.id = hm.group_id group by 1)
  select s.id, s.name, s.phone, s.created_at, s.last_seen, s.premium_until, coalesce(s.premium_until > now(), false),
    nullif(s.tg_chat, '') is not null and s.tg_bad is null,
    case when coalesce(h.own, false) or g.teacher_id is not null then 'teacher' when h.student_id is not null or not coalesce(g.is_web, true) then 'centre' else 'site' end,
    case when s.premium_until > now() then 'paid'
         when l.lost is not null and l.lost > coalesce(l.back, '-infinity') and l.lost > coalesce(p.last, '-infinity') then 'lost'
         when greatest(l.talk, m.talk) > greatest(now() - interval '30 days', coalesce(p.last, '-infinity')) then 'talk'
         when p.n > 0 or s.premium_until is not null then 'ended'
         when v.pm is not null or p.pend then 'hot'
         when t.n > 0 or ac.student_id is not null then 'tried' else 'new' end,
    coalesce(t.n, 0), coalesce(p.sum, 0), coalesce(p.n, 0), coalesce(p.pend, false), v.pm, greatest(l.talk, m.talk),
    case when l.lost > coalesce(l.back, '-infinity') then l.code end, l.why, coalesce(m.unread, 0), k.due, sr.src, s.exam_date
  from s left join groups g on g.id = s.group_id left join t on t.student_id = s.id left join ac on ac.student_id = s.id left join p on p.student_id = s.id
    left join v on v.sid = s.id left join sr on sr.sid = s.id left join l on l.sid = s.id left join m on m.sid = s.id left join k on k.sid = s.id left join h on h.student_id = s.id;
$$;

create or replace function public.crm_board(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '25s' as $$
begin
  perform admin_only(pw);
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.id, 'n', r.name, 'ph', r.phone, 'c', r.born, 's', r.seen, 'u', r.until, 'tg', r.tg, 'g', r.seg, 'st', r.stage,
        't', r.tests, 'paid', r.paid, 'pend', nullif(r.pend, false), 'pm', r.pm_at, 'tk', r.talk_at, 'lc', r.lost_code, 'why', r.why, 'un', nullif(r.unread, 0), 'due', r.task, 'src', r.src)) order by coalesce(r.seen, r.born) desc), '[]'::jsonb)
        from (select * from crm_rows() order by coalesce(seen, born) desc limit 3000) r),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'sid', t.sid, 'n', s.name, 'ph', s.phone, 'x', t.txt, 'due', t.due, 'done', t.done_at) order by t.done_at desc nulls first, t.due, t.id), '[]'::jsonb)
        from (select * from crm_task where done_at is null or done_at > now() - interval '7 days' order by done_at desc nulls first, due limit 400) t left join students s on s.id = t.sid),
    'chats', (select coalesce(jsonb_agg(jsonb_build_object('sid', c.sid, 'n', s.name, 'x', left(c.txt, 160), 'dir', c.dir, 'at', c.at, 'un', c.un) order by (c.un > 0) desc, c.at desc), '[]'::jsonb) from (
        select distinct on (m.sid) m.sid, m.txt, m.dir, m.at, (select count(*) from crm_msg q where q.sid = m.sid and q.dir = 'in' and q.st = 'new') un
          from crm_msg m where m.rule is null or m.rule = 'faq' order by m.sid, m.at desc) c join students s on s.id = c.sid),
    'auto', jsonb_build_object('on', (select count(*) from crm_rule where is_on and k <> 'later'),
        'sent', (select count(*) from crm_msg where rule in ('pay', 'ended', 'idle', 'gone', 'later') and st = 'sent' and at > now() - interval '7 days'),
        'later', (select count(*) from crm_later where sent_at is null)),
    'why', (select coalesce(jsonb_object_agg(code, n), '{}'::jsonb) from (select code, count(distinct sid) n from crm_log where kind in ('lost', 'why') and code is not null and at > now() - interval '90 days' group by 1) w),
    'today', tz_date());
end $$;

-- the number on the menu: tasks for today and students waiting for an answer
create or replace function public.crm_count(pw text) returns int
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return (select count(*) from crm_task where done_at is null and due <= tz_date()) + (select count(distinct sid) from crm_msg where dir = 'in' and st = 'new');
end $$;

-- ---------- one student: everything in one place ----------
create or replace function public.crm_card(pw text, p_sid uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '20s' as $$
declare s students; r record;
begin
  perform admin_only(pw);
  select * into s from students where id = p_sid; if s.id is null then raise exception 'not found'; end if;
  select * into r from crm_rows(p_sid);
  update crm_msg set st = 'read', st_at = now() where sid = p_sid and dir = 'in' and st = 'new';
  return jsonb_build_object('id', s.id, 'n', s.name, 'ph', s.phone, 'c', s.created_at, 's', s.last_seen, 'u', s.premium_until, 'prem', r.prem, 'tg', r.tg,
    'tgl', nullif(s.tg_chat, '') is not null, 'rem', s.remind, 'g', r.seg, 'st', r.stage, 'paid', r.paid, 'pays', r.pays, 'pend', r.pend, 'pm', r.pm_at, 'lc', r.lost_code, 'why', r.why, 'src', r.src,
    'gn', coalesce((select g.name from hw_members m join hw_groups g on g.id = m.group_id where m.student_id = p_sid limit 1), (select name from groups where id = s.group_id and not is_web)),
    'exam', coalesce(s.exam_date::text, (select answers ->> 'exam' from study_goal where student_id = p_sid)), 'target', s.target,
    'days', (select count(distinct (at at time zone 'Asia/Tashkent')::date) from visits where sid = p_sid),
    'r', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0))) from reading_attempts where student_id = p_sid),
    'l', (select jsonb_build_object('n', count(*), 'p', round(100.0 * sum(correct) / nullif(sum(total), 0))) from listening_attempts where student_id = p_sid),
    'w', (select jsonb_build_object('n', count(*), 's', round(avg(score))) from writing_attempts where student_id = p_sid),
    'sp', (select count(*) from practice_fb where student_id = p_sid),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'x', txt, 'due', due, 'done', done_at) order by done_at desc nulls first, due), '[]'::jsonb) from crm_task where sid = p_sid),
    'msgs', (select coalesce(jsonb_agg(to_jsonb(q) order by q.at, q.id), '[]'::jsonb) from (select id, at, dir, rule, txt x, st from crm_msg where sid = p_sid order by at desc, id desc limit 60) q),
    'feed', (select coalesce(jsonb_agg(to_jsonb(f) order by f.at desc), '[]'::jsonb) from (
        select 'join' k, s.created_at at, null x, null c, null::bigint id
        union all select 'reading', created_at, 'Test ' || test_no || ' · ' || correct || '/' || total, null, null from reading_attempts where student_id = p_sid
        union all select 'listening', created_at, 'Test ' || test_no || ' · ' || correct || '/' || total, null, null from listening_attempts where student_id = p_sid
        union all select 'writing', created_at, 'Test ' || test_no || coalesce(' · ' || score || '/75', ''), null, null from writing_attempts where student_id = p_sid
        union all select 'speaking', created_at, null, null, null from practice_fb where student_id = p_sid
        union all select 'pay', coalesce(decided_at, created_at), coalesce(amount, 0)::text || ' · ' || coalesce(days, 30), status, null from pay_requests where student_id = p_sid
        union all select 'prem', max(at), count(*)::text, null, null from visits where sid = p_sid and view in ('pm_view', 'premium', 'rprem') group by (at at time zone 'Asia/Tashkent')::date
        union all select kind, at, txt, code, id from crm_log where sid = p_sid
        union all select 'task', done_at, txt, null, null from crm_task where sid = p_sid and done_at is not null
        order by 2 desc limit 80) f));
end $$;

-- ---------- admin: marks, tasks, messages, rules ----------
create or replace function public.crm_add(pw text, p_sid uuid, p_kind text, p_code text default null, p_txt text default null) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v bigint;
begin
  perform admin_only(pw);
  if p_kind not in ('note', 'call', 'tg', 'lost', 'back') or p_kind is null then raise exception 'bad kind'; end if;
  if p_kind = 'note' and coalesce(trim(p_txt), '') = '' then raise exception 'empty'; end if;
  if p_kind = 'lost' and coalesce(p_code, '') !~ '^[a-z]{2,12}$' then raise exception 'reason needed'; end if;
  -- two taps on "Write" or "Call" within ten minutes are one contact
  if p_kind in ('call', 'tg') then select id into v from crm_log where sid = p_sid and kind = p_kind and at > now() - interval '10 minutes' limit 1; if v is not null then return v; end if; end if;
  insert into crm_log (sid, kind, code, txt) values (p_sid, p_kind, case when p_kind = 'lost' then p_code end, nullif(left(trim(coalesce(p_txt, '')), 2000), '')) returning id into v;
  return v;
end $$;

create or replace function public.crm_log_del(pw text, p_id bigint) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin perform admin_only(pw); delete from crm_log where id = p_id and kind <> 'why'; end $$;

-- p: {id?, sid?, x, due} saves · {id, done: true/false} · {id, del: true}
create or replace function public.crm_task_save(pw text, p jsonb) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v bigint := (p ->> 'id')::bigint; x text := nullif(left(trim(coalesce(p ->> 'x', '')), 500), ''); d date := (p ->> 'due')::date;
begin
  perform admin_only(pw);
  if v is not null then
    if (p ->> 'del')::boolean then delete from crm_task where id = v; return v; end if;
    update crm_task set done_at = case when p ? 'done' then case when (p ->> 'done')::boolean then coalesce(done_at, now()) end else done_at end, txt = coalesce(x, txt), due = coalesce(d, due) where id = v;
    return v;
  end if;
  if x is null or d is null then raise exception 'empty'; end if;
  if d < tz_date() - 1 or d > tz_date() + 730 then raise exception 'bad date'; end if;
  insert into crm_task (sid, txt, due) values ((p ->> 'sid')::uuid, x, d) returning id into v;
  return v;
end $$;

create or replace function public.crm_post(p jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(url := (select fn_url from app_fb where id = 1), body := p || jsonb_build_object('key', (select key from app_grow where id = 1)),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

create or replace function public.crm_send(pw text, p_sid uuid, p_txt text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v bigint; s students; x text := trim(coalesce(p_txt, ''));
begin
  perform admin_only(pw);
  if length(x) < 2 then raise exception 'empty'; end if;
  if length(x) > 3000 then raise exception 'too long'; end if;
  select * into s from students where id = p_sid;
  if s.id is null then raise exception 'not found'; end if;
  if nullif(s.tg_chat, '') is null then raise exception 'no telegram'; end if;
  perform pg_advisory_xact_lock(hashtextextended('crm:' || p_sid::text, 0));
  if exists (select 1 from crm_msg where sid = p_sid and dir = 'out' and rule is null and txt = x and at > now() - interval '1 minute') then raise exception 'already sent'; end if;
  insert into crm_msg (sid, dir, txt) values (p_sid, 'out', x) returning id into v;
  perform crm_post(jsonb_build_object('crmout', v));
  return v;
end $$;

-- did the student answer a sequence that started at p_at? A message, a button, a receipt or the admin's own contact ends it; an exercise ends "come back" sequences only
create or replace function public.crm_stop(p_chat text, p_at timestamptz, p_k text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from students o where o.tg_chat = p_chat and (
       exists (select 1 from crm_msg m where m.sid = o.id and m.at > p_at and (m.dir = 'in' or m.rule is null))
    or exists (select 1 from crm_log l where l.sid = o.id and l.at > p_at and l.kind in ('why', 'lost', 'back', 'call', 'tg', 'later'))
    or exists (select 1 from pay_requests p where p.student_id = o.id and coalesce(p.decided_at, p.created_at) > p_at)
    or (p_k in ('idle', 'gone', 'later') and exists (select 1 from activity a where a.student_id = o.id and a.kind <> 'carry' and a.created_at > p_at))));
$$;

-- who gets the message of a rule today, and which one of the three (step). Common brakes: bot can write, reminders on, not a teacher's student,
-- no receipt waiting, not refused, nobody wrote to them in 3 days, no exam today or tomorrow, the evening slot is free.
-- step 1: the reason fits, and the last automatic message was 30 days ago (7 days if the student had answered the first or the second one).
-- steps 2 and 3: 2 and 6 days after step 1, while there is no answer and the reason still fits. 'later': the day the student chose.
drop function if exists public.crm_cands(text);
create or replace function public.crm_cands(p_k text) returns table (sid uuid, chat text, name text, until timestamptz, gap int, step int)
language sql stable security definer set search_path = public, extensions as $$
  with r as materialized (select * from crm_rows()),
  a as (select student_id, max(created_at) at from activity where kind <> 'carry' group by 1),
  z as (
    select distinct on (s.tg_chat) s.id, s.tg_chat, s.name, r.until, r.stage, r.seg, r.prem, r.pend, r.pm_at, r.talk_at, r.tests, r.exam, r.unread, s.remind_slot,
           tz_date() - (greatest(a.at, case when not r.prem then s.last_seen end) at time zone 'Asia/Tashkent')::date gap
      from students s join r on r.id = s.id left join a on a.student_id = s.id
     where nullif(s.tg_chat, '') is not null and s.remind and s.tg_bad is null
     order by s.tg_chat, s.last_seen desc nulls last, s.created_at desc),
  lm as (   -- the last automatic message of this Telegram
    select distinct on (o.tg_chat) o.tg_chat, m.sid, m.rule, coalesce(m.step, 1) step, m.at, m.st from crm_msg m join students o on o.id = m.sid
     where m.rule in ('pay', 'ended', 'idle', 'gone', 'later') and m.st <> 'fail' and nullif(o.tg_chat, '') is not null order by o.tg_chat, m.at desc, m.id desc),
  q as (   -- and the day its sequence started
    select lm.*, coalesce((select max(m.at) from crm_msg m where m.sid = lm.sid and m.rule = lm.rule and coalesce(m.step, 1) = 1), lm.at) from1 from lm)
  select w.id, w.tg_chat, w.name, w.until, w.gap, w.stp from (
    select z.*, case
        when p_k = 'later' then 1
        when q.tg_chat is null then 1
        when q.rule = p_k and q.sid = z.id and q.step < 3 and q.st = 'sent' and q.from1 > now() - interval '16 days' and not crm_stop(z.tg_chat, q.from1, q.rule)
             and tz_date() >= (q.from1 at time zone 'Asia/Tashkent')::date + case q.step when 1 then 2 else 6 end
             and tz_date() >= (q.at at time zone 'Asia/Tashkent')::date + 2 then q.step + 1
        when q.at < now() - interval '30 days' then 1
        when q.at < now() - interval '7 days' and q.step < 3 and crm_stop(z.tg_chat, q.from1, q.rule) then 1 end stp
      from z left join q on q.tg_chat = z.tg_chat
     where not exists (select 1 from students o join r on r.id = o.id where o.tg_chat = z.tg_chat and o.id <> z.id
                         and (r.stage = 'lost' or r.unread > 0 or r.pend or r.talk_at > now() - interval '3 days'))   -- another account on the same Telegram
       and z.seg <> 'teacher' and not z.pend and z.stage <> 'lost' and z.unread = 0
       and z.remind_slot is distinct from 'm'
       and (z.talk_at is null or z.talk_at < now() - interval '3 days' or p_k = 'later')
       and (z.exam is null or z.exam not between tz_date() and tz_date() + 1)
       and rem2_plan_slot(z.id) is distinct from 'e'
       and not exists (select 1 from bot_slot b join students o on o.id = b.student_id where o.tg_chat = z.tg_chat and b.day = tz_date() and b.slot = 'e')
       and not exists (select 1 from crm_log l join students o on o.id = l.sid where o.tg_chat = z.tg_chat and l.kind = 'lost' and l.at > now() - interval '90 days'
                         and not exists (select 1 from crm_log b where b.sid = l.sid and b.kind = 'back' and b.at > l.at)
                         and not exists (select 1 from pay_requests p where p.student_id = l.sid and p.status = 'ok' and coalesce(p.decided_at, p.created_at) > l.at))
       and case when p_k = 'later' then exists (select 1 from crm_later t join students o on o.id = t.sid where o.tg_chat = z.tg_chat and t.sent_at is null and t.due between tz_date() - 14 and tz_date())
                else not exists (select 1 from crm_later t join students o on o.id = t.sid where o.tg_chat = z.tg_chat and t.sent_at is null and t.due >= tz_date() - 14) end) w
   where w.stp is not null
     and (w.stp > 1 or p_k = 'later' or not exists (select 1 from crm_msg m where m.sid = w.id and m.rule = p_k and m.at > case p_k when 'ended' then w.until when 'gone' then now() - interval '45 days' when 'idle' then now() - interval '14 days' else now() - interval '30 days' end))
     and case p_k
       when 'later' then true
       when 'pay' then not w.prem and (w.stp > 1 or (w.pm_at between now() - interval '4 days' and now() - interval '20 hours' and (w.until is null or w.until < now() - interval '10 days')))
       when 'ended' then not w.prem and (w.stp > 1 or w.until between now() - interval '10 days' and now() - interval '2 days')
       when 'idle' then w.prem and w.gap between 5 and 60
       when 'gone' then not w.prem and w.seg = 'site' and w.tests > 0 and w.gap >= 10 and (w.stp > 1 or w.gap <= 45)
       else false end;
$$;

-- {ism} {sana} {kun} {natija} in a text. A line with {natija} disappears when the student has no result yet
create or replace function public.crm_fill(p_txt text, p_sid uuid, p_name text, p_until timestamptz, p_gap int) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare nm text := split_part(trim(p_name), ' ', 1); res text; x text := p_txt;
begin
  if nm !~ '[[:alpha:]]' or nm ~* '^telegram$' then nm := 'Doʻstim'; end if;
  select z.l || ' ' || z.correct || '/' || z.total into res from (
    select 'Reading' l, correct, total, created_at from reading_attempts where student_id = p_sid and total > 0
    union all select 'Listening', correct, total, created_at from listening_attempts where student_id = p_sid and total > 0) z order by z.created_at desc limit 1;
  if res is null then x := trim(regexp_replace(regexp_replace(x, '[^\n]*\{natija\}[^\n]*', '', 'g'), '\n{3,}', E'\n\n', 'g')); end if;
  return replace(replace(replace(replace(x, '{natija}', coalesce(res, '')), '{sana}', coalesce(to_char(p_until at time zone 'Asia/Tashkent', 'DD.MM.YYYY'), '')), '{kun}', coalesce(p_gap, 0)::text), '{ism}', nm);
end $$;

create or replace function public.crm_rules(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '25s' as $$
begin
  perform admin_only(pw);
  return jsonb_build_object('rules', (select jsonb_agg(jsonb_build_object('k', r.k, 'on', r.is_on, 'x', r.txt, 'x2', r.txt2, 'x3', r.txt3, 'now', (select count(*) from crm_cands(r.k) c where c.step = 1), 'next', (select count(*) from crm_cands(r.k) c where c.step > 1),
      'sent', (select count(*) from crm_msg m where m.rule = r.k and m.st = 'sent'),
      -- answered = wrote or chose a reason within 3 days · came = did an exercise · paid = a confirmed payment within 14 days
      'ans', (select count(*) from crm_msg m where m.rule = r.k and m.st = 'sent' and (exists (select 1 from crm_msg i where i.sid = m.sid and i.dir = 'in' and i.at between m.at and m.at + interval '3 days')
              or exists (select 1 from crm_log l where l.sid = m.sid and l.kind in ('why', 'later', 'lost') and l.at between m.at and m.at + interval '3 days'))),
      'came', (select count(*) from crm_msg m where m.rule = r.k and m.st = 'sent' and exists (select 1 from activity a where a.student_id = m.sid and a.kind <> 'carry' and a.created_at between m.at and m.at + interval '3 days')),
      'paid', (select count(*) from crm_msg m where m.rule = r.k and m.st = 'sent' and exists (select 1 from pay_requests p where p.student_id = m.sid and p.status = 'ok' and coalesce(p.decided_at, p.created_at) between m.at and m.at + interval '14 days'))
    ) order by array_position(array['pay', 'ended', 'idle', 'gone'], r.k)) from crm_rule r where r.k <> 'later'),
    'later', (select jsonb_build_object('x', txt, 'n', (select count(*) from crm_later where sent_at is null)) from crm_rule where k = 'later'), 'cap', (select cap from crm_cfg where id = 1),
    'renew', (select count(*) from renew_sent where until > now() - interval '30 days'),
    'reach', (select count(*) from students where nullif(tg_chat, '') is not null and tg_bad is null and remind), 'all', (select count(*) from students));
end $$;

drop function if exists public.crm_rule_save(text, text, boolean, text);
create or replace function public.crm_rule_save(pw text, p_k text, p_on boolean, p_txt text, p_txt2 text default null, p_txt3 text default null) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare x text;
begin
  perform admin_only(pw);
  foreach x in array array[p_txt, p_txt2, p_txt3] loop if x is not null and length(trim(x)) not between 10 and 1500 then raise exception 'text too short'; end if; end loop;
  update crm_rule set is_on = case when k = 'later' then false else coalesce(p_on, is_on) end, txt = coalesce(trim(p_txt), txt), txt2 = coalesce(trim(p_txt2), txt2), txt3 = coalesce(trim(p_txt3), txt3), at = now() where k = p_k;
  if not found then raise exception 'not found'; end if;
end $$;
-- the one switch: all four sequences on or off, and how many students may start a sequence in one evening
create or replace function public.crm_auto(pw text, p_on boolean default null, p_cap int default null) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if p_on is not null then update crm_rule set is_on = p_on, at = now() where k <> 'later'; end if;
  if p_cap is not null then update crm_cfg set cap = least(greatest(p_cap, 1), 100) where id = 1; end if;
end $$;

-- ---------- bot side (service role only) ----------
-- today's automatic messages, each already claimed: evening slot taken and written to crm_msg as "going"
create or replace function public.crm_due(p_key text, p_limit int default 60) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h int := extract(hour from now() at time zone 'Asia/Tashkent'); c record; v bigint; out jsonb := '[]'; n int := 0; n1 int; cap int; x text;
begin
  perform grow_key_ok(p_key);
  if h not between 15 and 19 or extract(isodow from tz_date()) = 7 then return jsonb_build_object('list', out); end if;   -- Sunday evening = the weekly result
  if not exists (select 1 from crm_rule where is_on and k <> 'later') then return jsonb_build_object('list', out); end if;
  perform pg_advisory_xact_lock(hashtextextended('crm_due', 0));
  select f.cap into cap from crm_cfg f where id = 1;
  select count(*) into n1 from crm_msg where rule in ('pay', 'ended', 'idle', 'gone') and coalesce(step, 1) = 1 and (at at time zone 'Asia/Tashkent')::date = tz_date();
  -- first the students who asked for this day, then the ones in the middle of a sequence, then new ones: did not pay, ended, idle, gone
  for c in select d.*, r.k, case d.step when 2 then coalesce(r.txt2, r.txt) when 3 then coalesce(r.txt3, r.txt) else r.txt end tx from crm_rule r cross join lateral crm_cands(r.k) d
            where r.is_on or r.k = 'later' order by (r.k = 'later') desc, (d.step > 1) desc, array_position(array['pay', 'ended', 'idle', 'gone'], r.k), d.sid loop
    exit when n >= least(greatest(coalesce(p_limit, 60), 1), 200);
    if c.k <> 'later' and c.step = 1 and n1 >= coalesce(cap, 30) then continue; end if;
    insert into bot_slot (student_id, day, slot, kind) values (c.sid, tz_date(), 'e', 'crm') on conflict do nothing;
    if not found then continue; end if;
    x := crm_fill(c.tx, c.sid, c.name, c.until, c.gap);
    insert into crm_msg (sid, dir, rule, step, txt, st) values (c.sid, 'out', c.k, c.step, x, 'going') returning id into v;
    if c.k = 'later' then update crm_later set sent_at = now() where sent_at is null and sid in (select id from students where tg_chat = c.chat); elsif c.step = 1 then n1 := n1 + 1; end if;
    out := out || jsonb_build_object('id', v, 'chat', c.chat, 'k', c.k, 's', c.step, 'x', x); n := n + 1;
  end loop;
  return jsonb_build_object('list', out, 'site', (select site_url from app_fb where id = 1));
end $$;

-- one message written by the admin: handed out once
create or replace function public.crm_out(p_key text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare m crm_msg;
begin
  perform grow_key_ok(p_key);
  update crm_msg set st = 'going', st_at = now() where id = p_id and st = 'wait' and dir = 'out' returning * into m;
  if m.id is null then return null; end if;
  return (select jsonb_build_object('id', m.id, 'chat', nullif(tg_chat, ''), 'x', m.txt) from students where id = m.sid);
end $$;

-- p_items [{id, ok}] sent · {id, bad} the bot is blocked · {id, retry} Telegram refused: an automatic one is forgotten (tomorrow again), the admin's own waits
create or replace function public.crm_done(p_key text, p_items jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare e jsonb; m crm_msg; n int := 0;
begin
  perform grow_key_ok(p_key);
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad items'; end if;
  for e in select value from jsonb_array_elements(p_items) loop
    select * into m from crm_msg where id = (e ->> 'id')::bigint and st = 'going'; if m.id is null then continue; end if;
    n := n + 1;
    if (e ->> 'ok')::boolean then update crm_msg set st = 'sent', st_at = now() where id = m.id;
    elsif (e ->> 'retry')::boolean and m.rule is not null then
      delete from bot_slot where student_id = m.sid and day = tz_date() and slot = 'e' and kind = 'crm'; delete from crm_msg where id = m.id;
      if m.rule = 'later' then update crm_later set sent_at = null where sid in (select o.id from students o join students z on z.tg_chat = o.tg_chat where z.id = m.sid) and sent_at > now() - interval '1 hour'; end if;
    elsif (e ->> 'retry')::boolean then update crm_msg set st = 'wait', st_at = now() where id = m.id;
    else update crm_msg set st = 'fail', st_at = now() where id = m.id;
      if (e ->> 'bad')::boolean then update students set tg_bad = now() where id = m.sid; end if;
    end if;
  end loop;
  return n;
end $$;

-- a student wrote to the bot: kept in the card. ring = tell the admin now. null = this Telegram has no account
create or replace function public.crm_in(p_chat text, p_txt text, p_code text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; v bigint; n int;
begin
  if coalesce(p_chat, '') = '' or p_chat = (select chat from app_tg where id = 1) then return null; end if;   -- the admin's own chat is not a student
  select * into s from students where tg_chat = p_chat order by last_seen desc nulls last, created_at desc limit 1;
  if s.id is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('crmin:' || p_chat, 0));
  if p_code is not null then
    if p_code !~ '^(qimmat|vaqt|qiyin|imtihon|boshqa|kerakmas)$' then return null; end if;
    if p_code = 'kerakmas' then   -- "not needed": the sequence stops, the reason is kept
      if not exists (select 1 from crm_log where sid = s.id and kind = 'lost' and at > now() - interval '1 day' and at > coalesce((select max(b.at) from crm_log b where b.sid = s.id and b.kind = 'back'), '-infinity')) then insert into crm_log (sid, kind, code, txt) values (s.id, 'lost', 'kerakmas', 'Botdagi tugma'); end if;
      delete from crm_later where sid = s.id; return jsonb_build_object('ok', true);
    end if;
    if exists (select 1 from crm_log where sid = s.id and kind = 'why' and code = p_code and at > now() - interval '1 day') then return jsonb_build_object('ok', true); end if;
    if (select count(*) from crm_log where sid = s.id and kind = 'why' and at > now() - interval '1 day') >= 5 then return jsonb_build_object('ok', true); end if;
    insert into crm_log (sid, kind, code) values (s.id, 'why', p_code); return jsonb_build_object('ok', true);
  end if;
  if coalesce(trim(p_txt), '') = '' then return null; end if;
  select count(*) into n from crm_msg where sid in (select id from students where tg_chat = p_chat) and dir = 'in' and at > now() - interval '1 day';   -- one Telegram may hold several accounts
  if n >= 30 then return jsonb_build_object('ok', false, 'full', true); end if;
  insert into crm_msg (sid, dir, txt, st) values (s.id, 'in', left(trim(p_txt), 2000), 'new') returning id into v;
  return jsonb_build_object('ok', true, 'id', v, 'name', s.name, 'phone', s.phone, 'sid', s.id, 'prem', coalesce(s.premium_until > now(), false), 'admin', (select chat from app_tg where id = 1),
    'auto', exists (select 1 from crm_rule where is_on and k <> 'later'), 'plans', (select plans from app_pay where id = 1),
    'first', not exists (select 1 from crm_msg where sid = s.id and dir = 'in' and id <> v and at > now() - interval '30 minutes'));
end $$;
-- "write to me later": 3, 7 or 30 days
create or replace function public.crm_later_set(p_chat text, p_days int) returns date
language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; d date;
begin
  if coalesce(p_chat, '') = '' or p_days not in (3, 7, 30) or p_days is null then return null; end if;
  select id into v from students where tg_chat = p_chat order by last_seen desc nulls last, created_at desc limit 1;
  if v is null then return null; end if;
  d := tz_date() + p_days; if extract(isodow from d) = 7 then d := d + 1; end if;   -- not on Sunday
  if not exists (select 1 from crm_later where sid = v and due = d and sent_at is null) then
    if (select count(*) from crm_log where sid = v and kind = 'later' and at > now() - interval '1 day') < 5 then insert into crm_log (sid, kind, txt) values (v, 'later', to_char(d, 'DD.MM.YYYY')); end if;
    insert into crm_later (sid, due) values (v, d) on conflict (sid) do update set due = excluded.due, at = now(), sent_at = null;
  end if;
  return d;
end $$;
-- the bot answered a common question by itself: kept in the chat, the question no longer waits for the admin
create or replace function public.crm_faq(p_id bigint, p_txt text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  update crm_msg set st = 'read', st_at = now() where id = p_id and dir = 'in' returning sid into v;
  if v is not null then insert into crm_msg (sid, dir, rule, txt, st) values (v, 'out', 'faq', left(p_txt, 2000), 'sent'); end if;
end $$;
create or replace function public.crm_in_note(p_id bigint, p_mid bigint) returns void
language sql security definer set search_path = public, extensions as $$ update crm_msg set adm_mid = p_mid, adm_chat = (select chat from app_tg where id = 1) where id = p_id and dir = 'in' $$;

-- the admin answered in Telegram with "Reply": the text goes to that student. Only the admin's own chat may do it
create or replace function public.crm_reply(p_chat text, p_mid bigint, p_txt text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare m crm_msg; v bigint; x text := left(trim(coalesce(p_txt, '')), 3000);
begin
  if p_chat is null or p_mid is null or p_chat is distinct from (select chat from app_tg where id = 1) then return null; end if;
  select * into m from crm_msg where adm_mid = p_mid and adm_chat = p_chat and dir = 'in' order by id desc limit 1;
  if m.id is null or x = '' then return null; end if;
  insert into crm_msg (sid, dir, txt, st) values (m.sid, 'out', x, 'going') returning id into v;
  update crm_msg set st = 'read', st_at = now() where sid = m.sid and dir = 'in' and st = 'new';
  return (select jsonb_build_object('id', v, 'chat', nullif(tg_chat, ''), 'x', x, 'name', name) from students where id = m.sid);
end $$;
create or replace function public.crm_reply_done(p_id bigint, p_ok boolean) returns void
language sql security definer set search_path = public, extensions as $$ update crm_msg set st = case when p_ok then 'sent' else 'fail' end, st_at = now() where id = p_id and st = 'going' and rule is null $$;

-- ---------- schedule ----------
-- every 5 minutes: the admin's messages the bot did not take (max 1 hour), then they are marked as not sent
create or replace function public.crm_tick() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  -- an automatic message whose result never came back was most likely delivered: it counts, so nobody gets it twice
  update crm_msg set st = 'sent', st_at = now() where dir = 'out' and rule is not null and st = 'going' and st_at < now() - interval '15 minutes';
  update crm_msg set st = 'fail', st_at = now() where dir = 'out' and rule is null and ((st = 'wait' and at < now() - interval '1 hour') or (st = 'going' and st_at < now() - interval '15 minutes'));
  for r in select id from crm_msg where dir = 'out' and st = 'wait' and at < now() - interval '1 minute' order by id limit 20 loop perform crm_post(jsonb_build_object('crmout', r.id)); end loop;
end $$;
-- 17:30 Tashkent, not on Sunday
create or replace function public.crm_fire() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from crm_rule where is_on and k <> 'later') then return; end if;
  if not exists (select 1 from crm_rule r where (r.is_on or r.k = 'later') and exists (select 1 from crm_cands(r.k))) then return; end if;
  perform crm_post(jsonb_build_object('crm', 1));
end $$;
-- 08:20 Tashkent: today's tasks and unread answers to the admin bot (the bot and chat of the 21:55 numbers); nothing to do = no message
create or replace function public.crm_morning() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; ch text; x text; n int; u int; e text;
begin
  select count(*) into n from crm_task where done_at is null and due <= tz_date();
  select count(distinct sid) into u from crm_msg where dir = 'in' and st = 'new';
  if n + u = 0 then return 'nothing'; end if;
  select v into tok from private_cfg where k = 'kpi_bot_token'; select v into ch from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' or coalesce(ch, '') !~ '^-?[0-9]{3,20}$' then return 'skip: no token'; end if;
  select string_agg('▫️ ' || case when z.due < tz_date() then '(' || to_char(z.due, 'DD.MM') || ' dan qolgan) ' else '' end || z.x, E'\n' order by z.due, z.id) into x from (
    select t.id, t.due, left(replace(replace(replace(coalesce(s.name || ': ', '') || t.txt, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), 200) x
      from crm_task t left join students s on s.id = t.sid where t.done_at is null and t.due <= tz_date() order by t.due, t.id limit 15) z;
  e := '🗂 <b>CRM: bugungi ishlar</b>' || case when n > 0 then E'\n\n' || x || case when n > 15 then E'\n… yana ' || (n - 15) || ' ta' else '' end else '' end
    || case when u > 0 then E'\n\n💬 Javob kutayotgan oʻquvchilar: <b>' || u || '</b>' else '' end || E'\n\nAdmin panel → CRM\n\n#vazifa';
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body := jsonb_build_object('chat_id', ch, 'text', e, 'parse_mode', 'HTML', 'disable_web_page_preview', true),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return 'queued';
end $$;
-- students, not messages: written to in the period, and what they did after the first message of it
create or replace function public.crm_week_n(p_a timestamptz, p_b timestamptz) returns table (sent int, ans int, came int, paid int, ref int, wrote int)
language sql stable security definer set search_path = public, extensions as $$
  with m as (select sid, min(at) at from crm_msg where rule in ('pay', 'ended', 'idle', 'gone', 'later') and st = 'sent' and at >= p_a and at < p_b group by 1)
  select (select count(*) from m)::int,
    (select count(*) from m where exists (select 1 from crm_msg i where i.sid = m.sid and i.dir = 'in' and i.at > m.at and i.at < p_b) or exists (select 1 from crm_log l where l.sid = m.sid and (l.kind in ('why', 'later') or l.code = 'kerakmas') and l.at > m.at and l.at < p_b))::int,
    (select count(*) from m where exists (select 1 from activity a where a.student_id = m.sid and a.kind <> 'carry' and a.created_at > m.at and a.created_at < p_b))::int,
    (select count(*) from m where exists (select 1 from pay_requests p where p.student_id = m.sid and p.status = 'ok' and coalesce(p.decided_at, p.created_at) > m.at and coalesce(p.decided_at, p.created_at) < p_b))::int,
    (select count(distinct sid) from crm_log where kind = 'lost' and at >= p_a and at < p_b)::int, (select count(distinct sid) from crm_msg where dir = 'in' and at >= p_a and at < p_b)::int;
$$;
-- Sunday 20:00 Tashkent: what the week of messages gave, next to the week before
create or replace function public.crm_week() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; ch text; e text; a record; b record; w text; u int; l int; nm jsonb := '{"qimmat":"narxi qimmat","vaqt":"vaqti yoʻq","qiyin":"qiyin boʻldi","imtihon":"imtihonni topshirgan","raqobat":"boshqa joyni tanladi","ishonch":"onlayn toʻlovga ishonmaydi","javobsiz":"javob bermayapti","kerakmas":"kerak emas degan","boshqa":"boshqa sabab"}';
begin
  select * into a from crm_week_n(now() - interval '7 days', now()); select * into b from crm_week_n(now() - interval '14 days', now() - interval '7 days');
  if a.sent + a.wrote + a.ref = 0 then return 'nothing'; end if;
  select v into tok from private_cfg where k = 'kpi_bot_token'; select v into ch from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' or coalesce(ch, '') !~ '^-?[0-9]{3,20}$' then return 'skip: no token'; end if;
  select string_agg('▫️ ' || coalesce(nm ->> z.code, z.code) || ': ' || z.n, E'\n' order by z.n desc) into w from (
    select code, count(distinct sid) n from crm_log where kind in ('lost', 'why') and code ~ '^[a-z]{2,12}$' and at > now() - interval '7 days' group by 1 order by 2 desc limit 4) z;
  select count(distinct sid) into u from crm_msg where dir = 'in' and st = 'new'; select count(*) into l from crm_later where sent_at is null;
  e := '📊 <b>CRM: hafta yakuni</b>' || E'\n(qavsda oldingi hafta)\n\n🤖 Bot yozgan oʻquvchi: <b>' || a.sent || '</b> (' || b.sent || E')\n💬 Javob bergan: <b>' || a.ans || '</b> (' || b.ans || E')\n📖 Mashqqa qaytgan: <b>' || a.came || '</b> (' || b.came
    || E')\n⭐ Toʻlagan: <b>' || a.paid || '</b> (' || b.paid || E')\n🚫 Rad etgan: <b>' || a.ref || '</b> (' || b.ref || ')'
    || case when w is not null then E'\n\n<b>Nega toʻxtashyapti</b>\n' || w else '' end
    || case when u + l > 0 then E'\n\nJavobingizni kutyapti: <b>' || u || E'</b>\n«Keyinroq» degan, bot oʻzi yozadi: <b>' || l || '</b>' else '' end || E'\n\n#hisobot';
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body := jsonb_build_object('chat_id', ch, 'text', e, 'parse_mode', 'HTML', 'disable_web_page_preview', true),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return 'queued';
end $$;
select cron.schedule('cp-crm-week', '0 15 * * 0', 'select public.crm_week()');
select cron.schedule('cp-crm', '30 12 * * 1-6', 'select public.crm_fire()');
select cron.schedule('cp-crm-tick', '*/5 * * * *', 'select public.crm_tick()');
select cron.schedule('cp-crm-morning', '20 3 * * *', 'select public.crm_morning()');

-- ---------- who may call what ----------
revoke all on function public.crm_rows(uuid), public.crm_cands(text), public.crm_post(jsonb), public.crm_due(text, int), public.crm_out(text, bigint), public.crm_done(text, jsonb), public.crm_in(text, text, text),
  public.crm_in_note(bigint, bigint), public.crm_reply(text, bigint, text), public.crm_reply_done(bigint, boolean), public.crm_tick(), public.crm_fire(), public.crm_morning(),
  public.crm_stop(text, timestamptz, text), public.crm_fill(text, uuid, text, timestamptz, int), public.crm_week(), public.crm_week_n(timestamptz, timestamptz), public.crm_later_set(text, int), public.crm_faq(bigint, text) from public, anon, authenticated;
grant execute on function public.crm_due(text, int), public.crm_out(text, bigint), public.crm_done(text, jsonb), public.crm_in(text, text, text), public.crm_in_note(bigint, bigint),
  public.crm_reply(text, bigint, text), public.crm_reply_done(bigint, boolean), public.crm_later_set(text, int), public.crm_faq(bigint, text) to service_role;
revoke all on function public.crm_board(text), public.crm_count(text), public.crm_card(text, uuid), public.crm_add(text, uuid, text, text, text), public.crm_log_del(text, bigint), public.crm_task_save(text, jsonb),
  public.crm_send(text, uuid, text), public.crm_rules(text), public.crm_rule_save(text, text, boolean, text, text, text), public.crm_auto(text, boolean, int) from public;
grant execute on function public.crm_board(text), public.crm_count(text), public.crm_card(text, uuid), public.crm_add(text, uuid, text, text, text), public.crm_log_del(text, bigint), public.crm_task_save(text, jsonb),
  public.crm_send(text, uuid, text), public.crm_rules(text), public.crm_rule_save(text, text, boolean, text, text, text), public.crm_auto(text, boolean, int) to anon, authenticated;

select to_regprocedure('public.crm_board(text)') is not null and (select count(*) = 4 from cron.job where jobname like 'cp-crm%') and (select count(*) >= 5 from crm_rule)
  and not has_function_privilege('anon', 'public.crm_rows(uuid)', 'execute') and not has_function_privilege('anon', 'public.crm_in(text, text, text)', 'execute')
  and not has_table_privilege('anon', 'public.crm_msg', 'select') as crm_ready;
