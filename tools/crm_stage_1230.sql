-- crm_stage_1230.sql (2026-12-30, Islamov: "write to all students by the stage they are in now + switch the automatic messages on for them too").
-- Run after crm_1227.sql and sale_1230.sql. Idempotent. Part of tools/pending_all.sql. No bot redeploy.
--   1. three new rules, so every column of the CRM board has a message: new (signed up, no exercise), tried (practises, no Premium), prem (has Premium, studies)
--   2. wider windows: did not pay 20 h - 30 days (was 4 days), ended 2 - 60 days (was 10), disappeared 10 - 120 days (was 45)
--   3. the FIRST run switches the autopilot on, raises the evening limit and sends a preview with numbers to the admin bot. Later runs do not touch his switches.
--   4. everyone who fits gets the first message at the next 17:30 (not Sunday); the bot is called at 17:30, 17:40, 17:50 so that nobody is left out
--   5. while a sale is on and ends within 12 hours, "did not pay" and "ended" carry today's prices, read from the database; otherwise no price is named
-- Brakes stay as in crm_1227: one evening message a day, not to those he wrote to in the last 3 days, not to refused, not while a receipt waits, /stop works.

do $$ begin
  if to_regprocedure('public.crm_cands(text)') is null or to_regclass('public.crm_cfg') is null then raise exception 'Avval crm_1227.sql ni ishga tushiring'; end if;
  if to_regprocedure('public.sale_plans()') is null then raise exception 'Avval sale_1230.sql ni ishga tushiring'; end if;
end $$;

alter table public.crm_cfg drop constraint if exists crm_cfg_cap_check;
alter table public.crm_cfg add constraint crm_cfg_cap_check check (cap between 1 and 500);

create or replace function public.crm_stop(p_chat text, p_at timestamptz, p_k text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from students o where o.tg_chat = p_chat and (
       exists (select 1 from crm_msg m where m.sid = o.id and m.at > p_at and (m.dir = 'in' or m.rule is null))
    or exists (select 1 from crm_log l where l.sid = o.id and l.at > p_at and l.kind in ('why', 'lost', 'back', 'call', 'tg', 'later'))
    or exists (select 1 from pay_requests p where p.student_id = o.id and coalesce(p.decided_at, p.created_at) > p_at)
    or (p_k in ('idle', 'gone', 'later', 'new', 'tried', 'prem') and (exists (select 1 from activity a where a.student_id = o.id and a.kind <> 'carry' and a.created_at > p_at) or exists (select 1 from hw_done d where d.student_id = o.id and d.at > p_at)))));
$$;

-- crm_1227 version + new, tried, prem. tried and prem are ONE message, the others three. A stronger reason (pay, ended, idle, gone) may start 3 days after a soft one
create or replace function public.crm_cands(p_k text) returns table (sid uuid, chat text, name text, until timestamptz, gap int, step int)
language sql stable security definer set search_path = public, extensions as $$
  with r as materialized (select * from crm_rows()),
  a as (select student_id, max(at) at from (select student_id, created_at at from activity where kind <> 'carry' union all select student_id, at from hw_done) y group by 1),   -- homework is practice too
  z as (
    select distinct on (s.tg_chat) s.id, s.tg_chat, s.name, r.until, r.stage, r.seg, r.prem, r.pend, r.pm_at, r.talk_at, r.exam, r.unread, r.born, s.remind_slot,
           (r.tests > 0 or a.at is not null) act,
           tz_date() - (greatest(a.at, case when not r.prem then s.last_seen end) at time zone 'Asia/Tashkent')::date gap
      from students s join r on r.id = s.id left join a on a.student_id = s.id
     where nullif(s.tg_chat, '') is not null and s.remind and s.tg_bad is null
     order by s.tg_chat, s.last_seen desc nulls last, s.created_at desc),
  lm as (   -- the last automatic message of this Telegram
    select distinct on (o.tg_chat) o.tg_chat, m.sid, m.rule, coalesce(m.step, 1) step, m.at, m.st from crm_msg m join students o on o.id = m.sid
     where m.rule in ('pay', 'ended', 'idle', 'gone', 'later', 'new', 'tried', 'prem') and m.st <> 'fail' and nullif(o.tg_chat, '') is not null order by o.tg_chat, m.at desc, m.id desc),
  q as (   -- and the day its sequence started
    select lm.*, coalesce((select max(m.at) from crm_msg m where m.sid = lm.sid and m.rule = lm.rule and coalesce(m.step, 1) = 1), lm.at) from1 from lm)
  select w.id, w.tg_chat, w.name, w.until, w.gap, w.stp from (
    select z.*, case
        when p_k = 'later' then 1
        when q.tg_chat is null then 1
        when q.rule = p_k and q.sid = z.id and p_k not in ('tried', 'prem') and q.step < 3 and q.st = 'sent' and q.from1 > now() - interval '16 days' and not crm_stop(z.tg_chat, q.from1, q.rule)
             and tz_date() >= (q.from1 at time zone 'Asia/Tashkent')::date + case q.step when 1 then 2 else 6 end
             and tz_date() >= (q.at at time zone 'Asia/Tashkent')::date + 2 then q.step + 1
        when q.at < now() - interval '30 days' then 1
        when q.at < now() - interval '3 days' and p_k in ('pay', 'ended', 'idle', 'gone') and q.rule in ('new', 'tried', 'prem') then 1
        when q.at < now() - interval '7 days' and q.step < 3 and crm_stop(z.tg_chat, q.from1, q.rule) then 1 end stp
      from z left join q on q.tg_chat = z.tg_chat
     where not exists (select 1 from students o join r on r.id = o.id where o.tg_chat = z.tg_chat and o.id <> z.id
                         and (r.stage = 'lost' or r.unread > 0 or r.pend or r.talk_at > now() - interval '3 days'   -- another account on the same Telegram
                           or r.seg = 'teacher' or (r.prem and p_k in ('new', 'tried', 'pay', 'ended', 'gone'))
                           or (p_k = 'new' and (r.tests > 0 or exists (select 1 from a a2 where a2.student_id = o.id)))))
       and not exists (select 1 from teachers t join students o on o.id = t.student_id where o.tg_chat = z.tg_chat)   -- a teacher's own account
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
     and (w.stp > 1 or p_k = 'later' or not exists (select 1 from crm_msg m where m.sid = w.id and m.rule = p_k and m.st <> 'fail'
            and m.at > case p_k when 'ended' then w.until when 'gone' then now() - interval '45 days' when 'idle' then now() - interval '14 days' when 'new' then now() - interval '90 days' else now() - interval '30 days' end))
     and case p_k
       when 'later' then true
       when 'pay' then not w.prem and (w.stp > 1 or (w.pm_at between now() - interval '30 days' and now() - interval '20 hours' and (w.until is null or w.until < now() - interval '10 days')))
       when 'ended' then not w.prem and (w.stp > 1 or w.until between now() - interval '60 days' and now() - interval '2 days')
       when 'idle' then w.prem and w.gap between 5 and 60
       when 'prem' then w.prem and (w.gap is null or w.gap < 5) and w.until > now() + interval '3 days'    -- the last 3 days belong to the renewal reminder
       when 'gone' then not w.prem and w.seg = 'site' and w.act and w.gap >= 10 and (w.stp > 1 or w.gap <= 120)
       -- the Premium page was opened today: tomorrow "pay" writes; Premium ended lately: "ended" writes; not these two
       when 'tried' then not w.prem and (w.until is null or w.until < now() - interval '60 days') and w.act and w.gap between 0 and case when w.seg = 'site' then 9 else 60 end and (w.pm_at is null or w.pm_at < now() - interval '20 hours')
       when 'new' then not w.prem and (w.until is null or w.until < now() - interval '60 days') and not w.act and (w.stp > 1 or w.born between now() - interval '120 days' and now() - interval '20 hours') and (w.pm_at is null or w.pm_at < now() - interval '20 hours')
       else false end;
$$;

-- today's prices for "did not pay" and "ended"; null = no sale, or it does not end within 12 hours. p_any = the text for the preview, also before the sale is opened
drop function if exists public.crm_sale_txt();
create or replace function public.crm_sale_txt(p_any boolean default false) returns text
language sql stable security definer set search_path = public, extensions as $$
  with s as (select sale, plans from app_pay where id = 1 and now() < (sale ->> 'to')::timestamptz
               and (p_any or (coalesce((sale ->> 'on')::boolean, false) and now() >= (sale ->> 'from')::timestamptz and (sale ->> 'to')::timestamptz <= now() + interval '12 hours'))),
  p as (select case when plan_days(e) < 90 then 'Pro' else 'Max' end n, (s.sale -> 'p' ->> plan_days(e)::text)::int c, (e ->> 'price')::int w from s, jsonb_array_elements(s.plans) e)
  select '{ism}, Premium bugun arzonroq, faqat yarim tungacha:' || E'\n\n' || string_agg('▫️ ' || n || ': ' || regexp_replace(c::text, '(\d)(?=(\d{3})+$)', '\1 ', 'g') || ' soʻm (odatda ' || regexp_replace(w::text, '(\d)(?=(\d{3})+$)', '\1 ', 'g') || ')', E'\n' order by c)
    || E'\n\nSavolingiz boʻlsa, shu yerga yozing.' from p where c between 1 and w - 1 having count(*) > 0;
$$;

-- crm_1227 version + the new rules and the sale text. The bot chooses the buttons by k and s: ('later', 1) = today's exercise, (any, 2) = short exercise (+ prices for pay, ended)
create or replace function public.crm_due(p_key text, p_limit int default 60) returns jsonb
language plpgsql security definer set search_path = public, extensions set statement_timeout = '60s' as $$
declare h int := extract(hour from now() at time zone 'Asia/Tashkent'); c record; v bigint; out jsonb := '[]'; n int := 0; n1 int; cap int; x text; sl text; bs int;
begin
  perform grow_key_ok(p_key);
  if h not between 15 and 19 or extract(isodow from tz_date()) = 7 then return jsonb_build_object('list', out); end if;   -- Sunday evening = the weekly result
  if not exists (select 1 from crm_rule where is_on and k <> 'later') then return jsonb_build_object('list', out); end if;
  perform pg_advisory_xact_lock(hashtextextended('crm_due', 0));
  select f.cap into cap from crm_cfg f where id = 1;
  sl := crm_sale_txt();
  select count(*) into n1 from crm_msg where rule in ('pay', 'ended', 'idle', 'gone', 'new', 'tried', 'prem') and coalesce(step, 1) = 1 and (at at time zone 'Asia/Tashkent')::date = tz_date();
  for c in select d.*, r.k, case d.step when 2 then coalesce(r.txt2, r.txt) when 3 then coalesce(r.txt3, r.txt) else r.txt end tx from crm_rule r cross join lateral crm_cands(r.k) d
            where r.is_on or r.k = 'later' order by (r.k = 'later') desc, (d.step > 1) desc, array_position(array['pay', 'ended', 'idle', 'prem', 'gone', 'tried', 'new'], r.k), d.sid loop
    exit when n >= least(greatest(coalesce(p_limit, 60), 1), 200);
    if c.k <> 'later' and c.step = 1 and n1 >= coalesce(cap, 30) then continue; end if;
    insert into bot_slot (student_id, day, slot, kind) values (c.sid, tz_date(), 'e', 'crm') on conflict do nothing;
    if not found then continue; end if;
    bs := c.step;
    if sl is not null and c.k in ('pay', 'ended') and c.step < 3 then c.tx := sl; bs := 2; elsif c.k = 'new' and c.step = 1 then bs := 2; end if;
    x := crm_fill(c.tx, c.sid, c.name, c.until, c.gap);
    insert into crm_msg (sid, dir, rule, step, txt, st) values (c.sid, 'out', c.k, c.step, x, 'going') returning id into v;
    if c.k = 'later' then update crm_later set sent_at = now() where sent_at is null and sid in (select id from students where tg_chat = c.chat); elsif c.step = 1 then n1 := n1 + 1; end if;
    out := out || jsonb_build_object('id', v, 'chat', c.chat, 'k', case when c.k in ('tried', 'prem') then 'later' else c.k end, 's', bs, 'x', x); n := n + 1;
  end loop;
  return jsonb_build_object('list', out, 'site', (select site_url from app_fb where id = 1));
end $$;

create or replace function public.crm_auto(pw text, p_on boolean default null, p_cap int default null) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if p_on is not null then update crm_rule set is_on = p_on, at = now() where k <> 'later'; end if;
  if p_cap is not null then update crm_cfg set cap = least(greatest(p_cap, 1), 500) where id = 1; end if;
end $$;

-- the same lists of rules inside three functions of crm_1227 that otherwise stay as they are
do $$
declare f text; d text; o text;
begin
  foreach f in array array['public.crm_board(text)', 'public.crm_week_n(timestamptz, timestamptz)', 'public.crm_rules(text)'] loop
    d := pg_get_functiondef(to_regprocedure(f)); o := d;
    d := replace(d, $q$('pay', 'ended', 'idle', 'gone', 'later')$q$, $q$('pay', 'ended', 'idle', 'gone', 'later', 'new', 'tried', 'prem')$q$);
    d := replace(d, $q$array['pay', 'ended', 'idle', 'gone']$q$, $q$array['new', 'tried', 'pay', 'prem', 'idle', 'ended', 'gone']$q$);
    if d = o and d !~ $q$'tried'$q$ then raise exception '%: matni kutilgandek emas', f; end if;
    if d <> o then execute d; end if;
  end loop;
end $$;

-- the preview: how many students get which message, to the admin bot chat. By hand: select public.crm_preview();
create or replace function public.crm_preview() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; ch text; e text := ''; r record; n int; tot int := 0; reach int; al int; sl text := crm_sale_txt(true);
begin
  for r in select c.k, c.t, u.txt, u.is_on from (values (1, 'new', '🆕 Yangi, hali mashq qilmagan'), (2, 'tried', '📖 Sinab koʻrgan'), (3, 'pay', '👀 Premiumga qiziqqan'), (4, 'prem', '⭐ Premium, mashq qilyapti'),
      (5, 'idle', '😴 Premium, 5+ kun mashq yoʻq'), (6, 'ended', '⌛ Premium tugagan'), (7, 'gone', '👻 10+ kundan beri yoʻq')) c(i, k, t) join crm_rule u on u.k = c.k order by c.i loop
    select count(*) into n from crm_cands(r.k) q where q.step = 1; tot := tot + case when r.is_on then n else 0 end;
    e := e || E'\n\n<b>' || r.t || ': ' || n || ' ta</b>' || E'\n<i>' || replace(replace(replace(replace(crm_fill(replace(r.txt, '{natija}', 'Reading 4/6'), null, 'Madina', now(), 12), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), E'\n\n', E'\n') || '</i>';
  end loop;
  if sl is not null then e := e || E'\n\n<b>🎁 Yuborish paytida aksiya ochiq boʻlsa, Premiumga qiziqqan va Premium tugaganlarga shu matn ketadi:</b>\n<i>' || replace(crm_fill(sl, null, 'Madina', now(), 12), E'\n\n', E'\n') || '</i>'; end if;
  select count(*) filter (where nullif(tg_chat, '') is not null and tg_bad is null and remind), count(*) into reach, al from students;
  e := '🤖 <b>CRM: avto-xabarlar</b>' || E'\nEng yaqin 17:30 da (yakshanbadan tashqari) taxminan <b>' || tot || '</b> oʻquvchiga ketadi. Bot yoza oladigan oʻquvchi: ' || reach || ' / ' || al || E'.' || e
    || E'\n\nToʻxtatish yoki matnni oʻzgartirish: Admin panel → CRM → Avtomatik xabarlar\n\n#vazifa';
  select v into tok from private_cfg where k = 'kpi_bot_token'; select v into ch from private_cfg where k = 'kpi_chat_id';
  if coalesce(tok, '') ~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' and coalesce(ch, '') ~ '^-?[0-9]{3,20}$' then
    perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage', body := jsonb_build_object('chat_id', ch, 'text', left(e, 4090), 'parse_mode', 'HTML', 'disable_web_page_preview', true),
      headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  end if;
  return tot || ' ta oʻquvchiga ketadi, bot yoza oladigani ' || reach || ' / ' || al;
end $$;

revoke all on function public.crm_stop(text, timestamptz, text), public.crm_cands(text), public.crm_sale_txt(boolean), public.crm_due(text, int), public.crm_preview() from public, anon, authenticated;
grant execute on function public.crm_due(text, int) to service_role;
revoke all on function public.crm_auto(text, boolean, int) from public;
grant execute on function public.crm_auto(text, boolean, int) to anon, authenticated;

select cron.schedule('cp-crm', '30,40,50 12 * * 1-6', 'select public.crm_fire()');

-- the first run only: texts, autopilot on, limit, preview
do $$
declare v int;
begin
  insert into crm_rule (k, txt, txt2, txt3) values
  ('new', '{ism}, roʻyxatdan oʻtibsiz, lekin hali birorta mashq ishlamabsiz. Eng osonidan boshlaymiz: 6 ta savol, 5 daqiqa, bepul.

Tugatishingiz bilan natijangiz chiqadi. Savolingiz boʻlsa, shu yerga yozing.', '{ism}, «avval tayyorlanib olay, keyin boshlayman» degan fikr koʻp vaqt oladi. Teskarisi osonroq: bitta qisqa mashq qayerda qiynalayotganingizni darrov koʻrsatadi.

5 daqiqangiz bormi?', '{ism}, boshlash haqida oxirgi marta yozyapman.

Bitta savol: nima toʻxtatib turibdi? Tugma bosing yoki shu yerga yozing:'),
  ('tried', '{ism}, boshlaganingiz yaxshi boʻldi, endi toʻxtab qolmang 🙂

Oxirgi natijangiz: {natija}

Bugungi mashq tayyor, 5–6 daqiqa oladi. Tushunmagan savolingiz boʻlsa, shu yerga yozing, javob beramiz.', null, null),
  ('prem', '{ism}, Premium {sana} gacha ochiq, shu kunlardan toʻliq foydalaning.

Oxirgi natijangiz: {natija}

Qaysi boʻlimdan boshlashni bilmasangiz yoki biror joyi tushunarsiz boʻlsa, shu yerga yozing.', null, null)
  on conflict (k) do nothing;
  get diagnostics v = row_count;
  if v > 0 then
    update crm_rule set is_on = true, at = now() where k <> 'later';
    update crm_cfg set cap = 400 where id = 1;
    perform crm_preview();
  end if;
end $$;

select (select count(*) from crm_rule where is_on and k <> 'later') as yoqilgan_qoidalar, (select count(*) from crm_cands('new') where step = 1) as yangi, (select count(*) from crm_cands('tried') where step = 1) as sinab_kordi,
  (select count(*) from crm_cands('pay') where step = 1) as qiziqdi, (select count(*) from crm_cands('prem') where step = 1) as premium, (select count(*) from crm_cands('idle') where step = 1) as premium_mashqsiz,
  (select count(*) from crm_cands('ended') where step = 1) as premium_tugagan, (select count(*) from crm_cands('gone') where step = 1) as yoqolgan,
  (select count(*) from students where nullif(tg_chat, '') is not null and tg_bad is null and remind) as bot_yoza_oladi, (select count(*) from students) as jami;
