-- CEFRprep: students stay logged in + new domain links (2026-12-22).
-- Run ONCE in Supabase (the CEFRprep project): SQL Editor -> New query -> paste everything -> Run. Safe to run again.
-- 1. Each new login (Telegram app, website, another phone) makes a login key; only the 8 NEWEST keys were kept, so a student
--    whose Telegram app forgets its storage and logs in silently every time pushed out the key of their own browser and was
--    logged out there. Now the 40 newest are kept.
-- 2. The site link in bot / reminder / group-bot buttons -> https://cefrprepxr.uz/ (same as domain_1220.sql; no need to run that one).
do $$ begin
  if to_regclass('public.student_handoff') is null or to_regclass('public.student_sessions') is null then
    raise exception 'Bu CEFRprep bazasi emas (CEFRprep loyihasida ishga tushiring)';
  end if;
end $$;

create or replace function public.st_new_tok(p_sid uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text := 'k:' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into student_sessions (tok_hash, student_id) values (encode(extensions.digest(t, 'sha256'), 'hex'), p_sid);
  delete from student_sessions where student_id = p_sid and tok_hash in (
    select tok_hash from student_sessions where student_id = p_sid order by created_at desc offset 40);
  return t;
end $$;
revoke all on function public.st_new_tok(uuid) from public, anon, authenticated;

do $$ begin
  if to_regclass('public.app_fb') is not null then
    update public.app_fb set site_url = 'https://cefrprepxr.uz/' where id = 1;
  end if;
  if to_regclass('public.app_grow') is not null then
    update public.app_grow set vapid_sub = 'https://cefrprepxr.uz/' where id = 1;
  end if;
  if to_regclass('public.hw_cfg') is not null then
    update public.hw_cfg set site = 'https://cefrprepxr.uz/' where id = 1;
  end if;
end $$;

-- must show: true | https://cefrprepxr.uz/
select (select prosrc ~ 'offset 40' from pg_proc where proname = 'st_new_tok') as login_ok,
       (select site_url from public.app_fb where id = 1) as bot_site_url;
