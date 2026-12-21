-- CEFRprep: new domain https://cefrprepxr.uz (2026-12-20). Run ONCE in Supabase SQL Editor AFTER the site opens on the new domain.
-- Changes only the site link used in bot/reminder/group-bot buttons and the web-push contact. Safe to run again.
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
select (select site_url from public.app_fb where id = 1) as bot_site_url;
