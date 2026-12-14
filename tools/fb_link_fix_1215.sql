-- fb_link_fix_1215.sql (2026-12-15, security review): the "s_<code>" Telegram link can no longer move an
-- account to another person's Telegram. Before: anyone who got a student's link could press it, take over
-- students.tg_chat and then log in silently from the mini app. Now:
--   * a student already linked to another chat is NOT relinked (bot says: unlink on the site first);
--   * the code is used once: after a successful link tg_code is cleared (student_tg makes a new one when needed).
-- Idempotent. Run in Supabase SQL Editor after one_nudge_1215.sql.
create or replace function public.fb_link(p_param text, p_chat text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a attempts; s students;
begin
  if p_param ~ '^a_[A-Za-z0-9]{8,40}$' then
    select * into a from attempts where data->>'fbtok' = substr(p_param, 3) order by created_at desc limit 1;
    if a.id is null then return jsonb_build_object('kind', 'none'); end if;
    update attempts set tg_chat = p_chat where id = a.id;
    return jsonb_build_object('kind', 'a', 'id', a.id, 'tok', a.data->>'fbtok', 'student', a.data->>'student', 'sent', a.fb_sent is not null);
  elsif p_param ~ '^s_[0-9a-f]{24}$' then
    select * into s from students where tg_code = substr(p_param, 3) for update;
    if s.id is null then return jsonb_build_object('kind', 'none'); end if;
    if s.tg_chat is not null and s.tg_chat <> p_chat then return jsonb_build_object('kind', 'taken'); end if;
    update students set tg_chat = p_chat, tg_code = null where id = s.id;
    return jsonb_build_object('kind', 's', 'name', s.name, 'recent',
      coalesce((select jsonb_agg(jsonb_build_object('id', id, 'tok', data->>'fbtok')) from attempts
                 where data->>'sid' = s.id::text and fb_sent is null and coalesce(data->>'fbtok', '') <> ''
                   and created_at > now() - interval '3 hours'), '[]'::jsonb));
  end if;
  return jsonb_build_object('kind', 'none');
end $$;
revoke all on function public.fb_link(text, text) from public, anon, authenticated;
grant execute on function public.fb_link(text, text) to service_role;
select 'ok: fb_link one-time code, no relink' as result;
