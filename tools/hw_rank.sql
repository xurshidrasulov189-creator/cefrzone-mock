-- CEFRprep 2026-12-19 (Islamov): group homework ranking shown to every student on the Uyga vazifa page.
-- Score = share of tasks done over the group's last 10 lessons. Only first name + initial of the other students.
-- Safe to run more than once. The site hides the ranking card until this is run.
create or replace function public.hw_rank(p_sid uuid, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare s students; gid uuid;
begin
  s := st_check(p_sid, p_pin);
  select m.group_id into gid from hw_members m where m.student_id = s.id;
  if gid is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('n', x.nm, 'me', x.sid = s.id, 'd', x.d, 't', x.t, 'l', x.l) order by (x.d::numeric / greatest(x.t, 1)) desc, x.l desc, x.nm)
      from (
        select st.id sid,
               (regexp_split_to_array(trim(st.name), '\s+'))[1] || coalesce(' ' || upper(nullif(left((regexp_split_to_array(trim(st.name), '\s+'))[2], 1), '')) || '.', '') nm,
               sum((select count(*) from jsonb_each(hw_status(st.id, l.id)) e where e.key not in ('wbn', 'wbt') and e.value = 'true'::jsonb))::int d,
               sum((select count(*) from jsonb_each(hw_status(st.id, l.id)) e where e.key not in ('wbn', 'wbt')))::int t,
               count(*) filter (where hw_all_done(hw_status(st.id, l.id)))::int l
          from hw_members m join students st on st.id = m.student_id
          cross join (select id from hw_lessons where group_id = gid order by at desc limit 10) l
         where m.group_id = gid
         group by st.id, st.name) x), '[]'::jsonb);
end $$;
revoke all on function public.hw_rank(uuid, text) from public;
grant execute on function public.hw_rank(uuid, text) to anon, authenticated;
