-- CEFRprep student reviews (2026-12-20, Islamov: "reviews should be added, ask students when they finish a test").
-- Run once in Supabase → SQL Editor. Safe to run again. Needs st_check (account_security.sql) and admin_only (teachers_setup.sql).
-- How it works:
--   * After a finished test (Reading / Listening / Writing result screen, from the 2nd test on) the student sees a small
--     "Rate CEFRprep" card. One review per student (stars 1–5 + optional text up to 500 letters); they can change it later.
--   * New or edited text waits for the admin: only reviews the admin marks "ok" are shown on the landing page.
--     The average and the number of ratings count ALL ratings (also the ones not shown), so the stars are honest.
--   * The landing shows first name + first letter of the surname only (no phone, no full surname), and a Premium tag.
create table if not exists public.reviews (
  id bigserial primary key,
  student_id uuid not null unique references public.students(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  body text not null default '' check (length(body) <= 500),
  ctx text,
  status text not null default 'new' check (status in ('new', 'ok', 'hide')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reviews_status on public.reviews (status, updated_at desc);
alter table public.reviews enable row level security;   -- no policies: only the functions below touch it

-- the student's own review (null = not written yet)
create or replace function public.review_mine(p_sid uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r reviews;
begin
  s := st_check(p_sid, p_pin);
  select * into r from reviews where student_id = s.id;
  if not found then return null; end if;
  return jsonb_build_object('stars', r.stars, 'body', r.body, 'status', r.status, 'at', r.updated_at);
end $$;

-- write or change the review; new / changed text goes back to the admin ("new")
create or replace function public.review_save(p_sid uuid, p_pin text, p_stars int, p_body text, p_ctx text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s students; r reviews; b text := left(btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g')), 500);
begin
  s := st_check(p_sid, p_pin);
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'stars 1-5'; end if;
  select * into r from reviews where student_id = s.id;
  if found and r.updated_at > now() - interval '20 seconds' then raise exception 'too fast'; end if;
  insert into reviews (student_id, stars, body, ctx) values (s.id, p_stars, b, left(p_ctx, 40))
  on conflict (student_id) do update set stars = excluded.stars, body = excluded.body, ctx = coalesce(excluded.ctx, reviews.ctx),
    status = case when reviews.body = excluded.body and reviews.status <> 'hide' then reviews.status
                  when excluded.body = '' and reviews.status <> 'hide' then 'ok' else 'new' end,
    updated_at = now();
  return review_mine(p_sid, p_pin);
end $$;

-- landing page: honest average over all ratings + the shown (approved) reviews with text
create or replace function public.reviews_public() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'n', (select count(*) from reviews where status <> 'hide'),
    'avg', (select round(avg(stars)::numeric, 1) from reviews where status <> 'hide'),
    'list', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]'::jsonb) from (
      select jsonb_build_object('name', split_part(btrim(s.name), ' ', 1) || coalesce(' ' || nullif(left(split_part(btrim(s.name), ' ', 2), 1), '') || '.', ''),
        'stars', r.stars, 'body', r.body, 'prem', coalesce(s.premium_until > now(), false), 'at', r.updated_at) x
      from reviews r join students s on s.id = r.student_id
      where r.status = 'ok' and r.body <> '' order by r.updated_at desc limit 40) z));
$$;

-- admin: list (new first) and approve / hide
create or replace function public.admin_reviews(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  return (select coalesce(jsonb_agg(x order by (x->>'status') = 'new' desc, x->>'at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', r.id, 'name', s.name, 'stars', r.stars, 'body', r.body, 'status', r.status, 'ctx', r.ctx,
      'prem', coalesce(s.premium_until > now(), false), 'at', r.updated_at) x
    from reviews r join students s on s.id = r.student_id order by r.updated_at desc limit 200) z);
end $$;

create or replace function public.admin_review_set(pw text, p_id bigint, p_status text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_only(pw);
  if p_status not in ('new', 'ok', 'hide') then raise exception 'status'; end if;
  update reviews set status = p_status where id = p_id;
  return found;
end $$;

revoke all on function public.review_mine(uuid, text), public.review_save(uuid, text, int, text, text), public.reviews_public(),
  public.admin_reviews(text), public.admin_review_set(text, bigint, text) from public;
grant execute on function public.review_mine(uuid, text), public.review_save(uuid, text, int, text, text), public.reviews_public(),
  public.admin_reviews(text), public.admin_review_set(text, bigint, text) to anon, authenticated;
