-- CEFRprep 2026-12-19: daily cap for the Speaking homework checker (group-bot {spx}, Gemini).
-- Safe to run more than once. Without it group-bot still works, only without the cap.
create table if not exists public.hw_spx_use (student_id uuid not null, day date not null default (now() at time zone 'Asia/Tashkent')::date, n int not null default 0, primary key (student_id, day));
alter table public.hw_spx_use enable row level security;
create or replace function public.hw_spx_tick(p_sid uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare c int;
begin
  insert into hw_spx_use (student_id, day, n) values (p_sid, (now() at time zone 'Asia/Tashkent')::date, 1)
  on conflict (student_id, day) do update set n = hw_spx_use.n + 1 returning n into c;
  delete from hw_spx_use where day < (now() at time zone 'Asia/Tashkent')::date - 7;
  if c > 150 then raise exception 'spx limit'; end if;
  return c;
end $$;
revoke all on function public.hw_spx_tick(uuid) from public, anon, authenticated;
