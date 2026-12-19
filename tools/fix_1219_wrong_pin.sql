-- CEFRprep: "Wrong PIN" / har bosishda qayta login — TUZATISH (2026-12-19).
--
-- QAYERDA: faqat CEFRprep Supabase loyihasi (https://mllfxpawvuzvdiuwqqsj.supabase.co)
--   -> SQL Editor -> New query -> shu faylni toʻliq qoʻying -> Run. Qayta ishga tushirsa ham xavfsiz.
--
-- Nima boʻlgan: CEFR ZONE uchun yozilgan cz_security_fix_1216.sql CEFRprep bazasida ishga tushirilgan.
-- U CEFRprep funksiyalarining ustiga CEFR ZONE versiyalarini yozib qoʻydi:
--   * st_check: login kalitini ("k:...") tanimaydigan eski versiya -> kirgan har bir oʻquvchi keyingi
--     bosishda "wrong pin" oladi va qayta login soʻraladi (sayt ham, Telegram ilova ham);
--   * app_fb.fn_url: bazadagi bot chaqiruvlari (feedback, chek xabari, eslatmalar) CEFR ZONE botiga ketgan;
--   * Speaking audio yuklash qoidasi va 2 MB chegara, admin/ustoz parol funksiyalari, attempts funksiyalari.
-- Bu fayl ularning hammasini CEFRprep ning oxirgi (pending_all.sql bilan bir xil) holatiga qaytaradi.
-- Oʻquvchilar, natijalar, toʻlovlar va parollar oʻchirilmaydi, oʻzgartirilmaydi.

do $$
begin
  if to_regclass('public.student_sessions') is null or to_regprocedure('public.student_login2(text,text)') is null then
    raise exception 'Bu fayl faqat CEFRprep bazasi uchun. Bu yerda ishga tushirmang.';
  end if;
end $$;

set search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.adm_blocked()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b text := adm_bucket(adm_ip());
begin
  if adm_ctr(b, 8, false) then return true; end if;
  return adm_ctr('adm_fail_all', 60, false) and adm_cnt(b) > 0;
end $function$
;
revoke all on function adm_blocked() from public, anon, authenticated;
grant execute on function adm_blocked() to service_role;


CREATE OR REPLACE FUNCTION public.adm_bucket(p_ip text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select 'adm_fail_' || lpad((((hashtext(coalesce(p_ip, '')) % 1024) + 1024) % 1024)::text, 4, '0')
$function$
;
revoke all on function adm_bucket(text) from public, anon, authenticated;
grant execute on function adm_bucket(text) to service_role;


CREATE OR REPLACE FUNCTION public.adm_cnt(p_seq text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v bigint := coalesce(pg_sequence_last_value(('public.' || p_seq)::regclass), 0);
  nm bigint := floor(extract(epoch from clock_timestamp()) / 60);
begin
  if v = 0 then return 0; end if;
  if v % 1000 = 999 then return case when nm < v / 1000 then 999 else 0 end; end if;
  return case when nm - v / 1000 < 15 then (v % 1000)::int else 0 end;
end $function$
;
revoke all on function adm_cnt(text) from public, anon, authenticated;
grant execute on function adm_cnt(text) to service_role;


CREATE OR REPLACE FUNCTION public.adm_ctr(p_seq text, p_lim integer, p_fail boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r regclass := ('public.' || p_seq)::regclass;
  v bigint; st bigint; c int; nm bigint := floor(extract(epoch from clock_timestamp()) / 60);
begin
  perform pg_advisory_xact_lock(hashtext('adm:' || p_seq));
  v := coalesce(pg_sequence_last_value(r), 0);
  st := v / 1000; c := v % 1000;
  if c = 999 and nm < st then return true; end if;            -- still locked
  if not p_fail then return false; end if;
  if c = 999 or v = 0 or nm - st >= 15 then st := nm; c := 0; end if;  -- new 15-minute window
  c := c + 1;
  if c >= p_lim then
    perform setval(r, (nm + 15) * 1000 + 999, true);
    return true;
  end if;
  perform setval(r, st * 1000 + c, true);
  return false;
end $function$
;
revoke all on function adm_ctr(text,integer,boolean) from public, anon, authenticated;
grant execute on function adm_ctr(text,integer,boolean) to service_role;


CREATE OR REPLACE FUNCTION public.adm_fail(p_what text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ip text := adm_ip();
begin
  perform adm_ctr(adm_bucket(ip), 8, true);
  perform adm_ctr('adm_fail_all', 60, true);
  insert into admin_fail_log (ip, what) values (ip, left(coalesce(p_what, ''), 40));
  if random() < 0.02 then delete from admin_fail_log where at < now() - interval '30 days'; end if;
end $function$
;
revoke all on function adm_fail(text) from public, anon, authenticated;
grant execute on function adm_fail(text) to service_role;


CREATE OR REPLACE FUNCTION public.adm_ip()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare h json; ip text; xff text[];
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then h := null;
  end;
  ip := nullif(trim(h->>'cf-connecting-ip'), '');
  if ip is null then
    xff := string_to_array(coalesce(h->>'x-forwarded-for', ''), ',');
    ip := nullif(trim(xff[coalesce(array_length(xff, 1), 0)]), '');
  end if;
  return left(coalesce(ip, 'unknown'), 64);
end $function$
;
revoke all on function adm_ip() from public, anon, authenticated;
grant execute on function adm_ip() to service_role;


CREATE OR REPLACE FUNCTION public.admin_unlock()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record;
begin
  for r in select c.oid::regclass seq from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind = 'S' and c.relname ~ '^adm_fail_([0-9]+|all)$'
  loop
    perform setval(r.seq, 0, true);
  end loop;
  return 'unlocked';
end $function$
;
revoke all on function admin_unlock() from public, anon, authenticated;
grant execute on function admin_unlock() to service_role;


CREATE OR REPLACE FUNCTION public.att_ip()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then return null;
  end;
  return left(nullif(trim(h->>'cf-connecting-ip'), ''), 64);
end $function$
;
revoke all on function att_ip() from public, anon, authenticated;
grant execute on function att_ip() to service_role;


CREATE OR REPLACE FUNCTION public.audio_cleanup(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare n_old int; n_orph int; n_big int := 0; tot bigint;
begin
  if p_days < 7 then p_days := 7; end if;
  update attempts set data = data || jsonb_build_object('audio_purged', true)
   where created_at < now() - make_interval(days => p_days)
     and exists (select 1 from attempt_audio where attempt_id = attempts.id);
  delete from attempt_audio au using attempts a
   where a.id = au.attempt_id and a.created_at < now() - make_interval(days => p_days);
  get diagnostics n_old = row_count;

  insert into audio_trash (path)
  select o.name from storage.objects o
   where o.bucket_id = 'speaking-audio' and o.created_at < now() - interval '1 day'
     and not exists (select 1 from attempt_audio au where au.path = o.name)
  on conflict do nothing;
  get diagnostics n_orph = row_count;

  select coalesce(sum((metadata->>'size')::bigint), 0) into tot from storage.objects
   where bucket_id = 'speaking-audio' and not exists (select 1 from audio_trash t where t.path = name);
  if tot > 900 * 1048576 then
    with s as (
      select o.name, sum((o.metadata->>'size')::bigint) over (order by o.created_at desc) as run
      from storage.objects o
      where o.bucket_id = 'speaking-audio' and not exists (select 1 from audio_trash t where t.path = o.name)),
    gone as (select name from s where run > 800 * 1048576),
    upd as (update attempts set data = data || jsonb_build_object('audio_purged', true)
             where id in (select attempt_id from attempt_audio where path in (select name from gone)) returning 1)
    delete from attempt_audio where path in (select name from gone);
    get diagnostics n_big = row_count;
  end if;

  -- Storage dan allaqachon oʻchgan fayllar navbatdan chiqadi.
  delete from audio_trash t
   where not exists (select 1 from storage.objects o where o.bucket_id = 'speaking-audio' and o.name = t.path);
  return jsonb_build_object('old', n_old, 'orphans', n_orph, 'over_limit', n_big);
end $function$
;
revoke all on function audio_cleanup(integer) from public, anon, authenticated;
grant execute on function audio_cleanup(integer) to service_role;


CREATE OR REPLACE FUNCTION public.auth_tid(pw text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare t uuid;
begin
  if pw like 't:%' then
    select teacher_id into t from teacher_sessions
     where token_hash = encode(extensions.digest(pw, 'sha256'), 'hex') and expires > now();
    if t is null then raise exception 'wrong password'; end if;
    return t;
  end if;
  if not teacher_ok(pw) then raise exception 'wrong password'; end if;
  return null;
end $function$
;
revoke all on function auth_tid(text) from public, anon, authenticated;
grant execute on function auth_tid(text) to service_role;


CREATE OR REPLACE FUNCTION public.change_pw(pw text, new_pw text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare t uuid := auth_tid(pw);
begin
  if length(new_pw) < 4 then raise exception 'too short'; end if;
  if t is null then
    update app_secret set pw_hash = extensions.crypt(new_pw, extensions.gen_salt('bf')) where id = 1;
  else
    if length(new_pw) < 6 then raise exception 'password: at least 6 characters'; end if;
    update teachers set pw_hash = extensions.crypt(new_pw, extensions.gen_salt('bf')) where id = t;
  end if;
  return true;
end $function$
;
revoke all on function change_pw(text,text) from public, anon, authenticated;
grant execute on function change_pw(text,text) to anon;
grant execute on function change_pw(text,text) to authenticated;
grant execute on function change_pw(text,text) to service_role;


CREATE OR REPLACE FUNCTION public.get_attempt(pw text, p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare t uuid := auth_tid(pw);
begin
  return (select data || jsonb_build_object('audio',
            coalesce((select jsonb_agg(jsonb_build_object('n', n, 'mime', mime, 'b64', b64) order by n)
                      from attempt_audio where attempt_id = p_id), '[]'::jsonb))
          from attempts where id = p_id and (t is null or teacher_id = t));
end $function$
;
revoke all on function get_attempt(text,text) from public, anon, authenticated;
grant execute on function get_attempt(text,text) to anon;
grant execute on function get_attempt(text,text) to authenticated;
grant execute on function get_attempt(text,text) to service_role;


CREATE OR REPLACE FUNCTION public.list_attempts(pw text)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare t uuid := auth_tid(pw);
begin
  return query select a.data || jsonb_build_object('teacher', tt.name, 'group', g.name)
    from attempts a left join teachers tt on tt.id = a.teacher_id left join groups g on g.id = a.group_id
    where t is null or a.teacher_id = t order by a.created_at desc;
end $function$
;
revoke all on function list_attempts(text) from public, anon, authenticated;
grant execute on function list_attempts(text) to anon;
grant execute on function list_attempts(text) to authenticated;
grant execute on function list_attempts(text) to service_role;


CREATE OR REPLACE FUNCTION public.rate_add(p_key text, p_win_secs integer, p_n bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare w bigint := floor(extract(epoch from clock_timestamp()) / p_win_secs)::bigint * p_win_secs; r bigint;
begin
  insert into rate_ctr as c (k, win, n) values (p_key, w, p_n)
  on conflict (k) do update set n = case when c.win = excluded.win then c.n + excluded.n else excluded.n end, win = excluded.win
  returning n into r;
  return r;
end $function$
;
revoke all on function rate_add(text,integer,bigint) from public, anon, authenticated;
grant execute on function rate_add(text,integer,bigint) to service_role;


CREATE OR REPLACE FUNCTION public.save_scores(pw text, p_id text, p_scores jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare t uuid := auth_tid(pw);
begin
  update attempts set data = jsonb_set(data, '{scores}', p_scores) where id = p_id and (t is null or teacher_id = t);
  return found;
end $function$
;
revoke all on function save_scores(text,text,jsonb) from public, anon, authenticated;
grant execute on function save_scores(text,text,jsonb) to anon;
grant execute on function save_scores(text,text,jsonb) to authenticated;
grant execute on function save_scores(text,text,jsonb) to service_role;


CREATE OR REPLACE FUNCTION public.st_check(p_sid uuid, p_pin text)
 RETURNS students
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare s students;
begin
  select * into s from students where id = p_sid;
  if s.id is not null and p_pin like 'k:%' then
    if exists (select 1 from student_sessions where student_id = s.id and tok_hash = encode(extensions.digest(p_pin, 'sha256'), 'hex')) then
      return s;
    end if;
    raise exception 'wrong pin';
  end if;
  if s.id is null or s.pin_hash is null or p_pin is null or s.pin_hash <> extensions.crypt(p_pin, s.pin_hash) then
    raise exception 'wrong pin';
  end if;
  return s;
end $function$
;
revoke all on function st_check(uuid,text) from public, anon, authenticated;
grant execute on function st_check(uuid,text) to service_role;


CREATE OR REPLACE FUNCTION public.st_may_claim(s students)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select s.pin_hash is null and s.pin_reset_at is not null and s.pin_reset_at > now() - interval '24 hours';
$function$
;
revoke all on function st_may_claim(students) from public, anon, authenticated;
grant execute on function st_may_claim(students) to service_role;


CREATE OR REPLACE FUNCTION public.student_join(p_code text, p_name text, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare g groups; s students; isnew boolean := false; nm text := nm_clean(p_name); k text := lower(nm_clean(p_name));
begin
  if length(k) < 3 or length(k) > 80 then raise exception 'bad name'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then raise exception 'bad pin'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'wrong group code'; end if;
  select * into s from students where group_id = g.id and name_key = k;
  if s.id is null then
    insert into students (group_id, name, name_key, pin_hash)
    values (g.id, nm, k, extensions.crypt(p_pin, extensions.gen_salt('bf')))
    returning * into s; isnew := true;
  elsif s.pin_hash is null then
    update students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')) where id = s.id returning * into s; isnew := true;
  elsif s.pin_hash is distinct from extensions.crypt(p_pin, s.pin_hash) then
    raise exception 'wrong pin';
  end if;
  return jsonb_build_object('sid', s.id, 'name', s.name, 'group', g.name, 'new', isnew);
end $function$
;
revoke all on function student_join(text,text,text) from public, anon, authenticated;
grant execute on function student_join(text,text,text) to service_role;


CREATE OR REPLACE FUNCTION public.submit_attempt(p_id text, p_data jsonb, p_audio jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare a jsonb; au jsonb := coalesce(p_audio, '[]'::jsonb); inl bigint := 0; x bigint; k text; ip text;
begin
  if p_id is null or length(p_id) > 80 then raise exception 'bad id'; end if;
  if octet_length(p_data::text) > 400000 then raise exception 'data too large'; end if;
  if jsonb_typeof(au) <> 'array' or jsonb_array_length(au) > 20 then raise exception 'bad audio'; end if;
  if exists (select 1 from attempts where id = p_id) then return true; end if;  -- already sent
  for a in select * from jsonb_array_elements(au) loop
    if coalesce(a->>'b64', '') not like 'sb:%' then
      x := octet_length(coalesce(a->>'b64', ''));
      if x > 2000000 then raise exception 'audio too large'; end if;
      inl := inl + x;
    elsif octet_length(a->>'b64') > 300 then raise exception 'bad audio';
    end if;
  end loop;
  if inl > 4000000 then raise exception 'audio too large'; end if;
  -- per student first (sid when the site sends one, else name + address), then per address, then the global ceiling.
  -- A raise rolls the whole call back, so a refused try does not use up anybody's counter.
  ip := att_ip();
  k := case when coalesce(p_data->>'sid', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then 'sid:' || lower(p_data->>'sid')
            else 'nm:' || lower(left(coalesce(nm_clean(p_data->>'student'), ''), 80)) || '|' || coalesce(ip, '') end;
  if rate_add('sa:k:' || md5(k), 3600, 1) > 6 then raise exception 'busy'; end if;
  if ip is not null and rate_add('sa:ip:' || md5(ip), 3600, 1) > 60 then raise exception 'busy'; end if;
  if rate_add('submit_attempt', 3600, 1) > 2000 then raise exception 'busy'; end if;
  if inl > 0 and rate_add('submit_attempt_b64', 3600, inl) > 60000000 then raise exception 'busy'; end if;
  insert into attempts (id, data) values (p_id, p_data);
  for a in select * from jsonb_array_elements(au) loop
    insert into attempt_audio (attempt_id, n, mime, b64)
    values (p_id, (a->>'n')::int, left(a->>'mime', 60), a->>'b64');
  end loop;
  return true;
end $function$
;
revoke all on function submit_attempt(text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function submit_attempt(text,jsonb,jsonb) to anon;
grant execute on function submit_attempt(text,jsonb,jsonb) to authenticated;
grant execute on function submit_attempt(text,jsonb,jsonb) to service_role;


CREATE OR REPLACE FUNCTION public.t_login(p_login text, p_pw text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r teachers; tok text;
begin
  if adm_blocked() then raise exception 'wrong password'; end if;
  select * into r from teachers where login = lower(trim(p_login));
  if r.id is null or r.pw_hash is null or coalesce(p_pw, '') = '' or r.pw_hash is distinct from extensions.crypt(p_pw, r.pw_hash) then
    perform adm_fail('teacher');
    raise exception 'wrong password';
  end if;
  delete from teacher_sessions where expires < now();
  tok := 't:' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into teacher_sessions values (encode(extensions.digest(tok, 'sha256'), 'hex'), r.id, now() + interval '30 days');
  return jsonb_build_object('token', tok, 'name', r.name, 'id', r.id);
end $function$
;
revoke all on function t_login(text,text) from public, anon, authenticated;
grant execute on function t_login(text,text) to anon;
grant execute on function t_login(text,text) to authenticated;
grant execute on function t_login(text,text) to service_role;


CREATE OR REPLACE FUNCTION public.t_student(pw text, p_sid uuid, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  perform own_group(pw, (select group_id from students where id = p_sid));
  if p_action = 'delete' then delete from students where id = p_sid;
  elsif p_action = 'resetpin' then
    update students set pin_hash = null, pin_reset_at = now(), pin_fails = 0, pin_lock = null where id = p_sid;
    if found then delete from student_sessions where student_id = p_sid; return true; end if;
  end if;
  return found;
end $function$
;
revoke all on function t_student(text,uuid,text) from public, anon, authenticated;
grant execute on function t_student(text,uuid,text) to anon;
grant execute on function t_student(text,uuid,text) to authenticated;
grant execute on function t_student(text,uuid,text) to service_role;


CREATE OR REPLACE FUNCTION public.teacher_ok(pw text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare h text;
begin
  if coalesce(pw, '') = '' then return false; end if;
  if adm_blocked() then return false; end if;
  select pw_hash into h from app_secret where id = 1;
  if h is not null and h = extensions.crypt(pw, h) then return true; end if;
  perform adm_fail('admin');
  return false;
end $function$
;
revoke all on function teacher_ok(text) from public, anon, authenticated;
grant execute on function teacher_ok(text) to anon;
grant execute on function teacher_ok(text) to authenticated;
grant execute on function teacher_ok(text) to service_role;


-- ---------- bazadagi bot chaqiruvlari yana CEFRprep botiga ----------
update public.app_fb set fn_url = 'https://mllfxpawvuzvdiuwqqsj.supabase.co/functions/v1/student-bot'
 where id = 1 and fn_url is distinct from 'https://mllfxpawvuzvdiuwqqsj.supabase.co/functions/v1/student-bot';

-- ---------- Speaking audio (Storage): CEFRprep qoidasi, 5 MB ----------
do $$
begin
  if to_regclass('storage.objects') is not null and to_regclass('storage.buckets') is not null then
    update storage.buckets set file_size_limit = 5242880 where id = 'speaking-audio';
    execute $p$drop policy if exists "speaking audio upload" on storage.objects$p$;
    execute $p$create policy "speaking audio upload" on storage.objects for insert to anon, authenticated
      with check (bucket_id = 'speaking-audio'
        and name ~ '^[A-Za-z0-9_-]{1,80}/[0-9]{1,2}-[A-Za-z0-9]{16,40}\.(webm|ogg|mp4|mp3|wav|aac)$')$p$;
  end if;
end $$;

-- ---------- CEFR ZONE yordamchi funksiyalari CEFRprep da kerak emas ----------
drop schema if exists cz_private cascade;
drop function if exists public.cz_att(jsonb, text, boolean);
drop function if exists public.cz_scores(jsonb, boolean);
drop function if exists public.cz_answers(jsonb);
drop function if exists public.cz_name(jsonb, int);
drop function if exists public.cz_num(jsonb, numeric, numeric);
drop function if exists public.cz_opt(jsonb, numeric, numeric);
drop function if exists public.cz_txt(jsonb, int);

-- ---------- tekshiruv: hammasi true boʻlishi kerak ----------
select
  position('k:%' in pg_get_functiondef('public.st_check(uuid,text)'::regprocedure)) > 0 as login_kaliti_ishlaydi,
  (select fn_url from public.app_fb where id = 1) like 'https://mllfxpawvuzvdiuwqqsj.%' as bot_manzili_cefrprep,
  to_regprocedure('public.cz_txt(jsonb,integer)') is null as cz_funksiyalar_olib_tashlandi,
  'OK: CEFRprep login tuzatildi' as natija;
