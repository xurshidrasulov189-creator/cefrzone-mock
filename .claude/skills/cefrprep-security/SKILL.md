---
name: cefrprep-security
description: Use when reviewing or writing CEFRprep code that touches auth, RPCs, RLS, bots, payments, encryption or user input. Threat model, secret patterns to grep, safe RPC template and the rules for Premium content protection.
---

# CEFRprep security rules

## Threat model
Public repo and Pages site (including `.claude/`), anon key in the client, students with DevTools, Premium sharing, fake receipts, scraping of tests, Telegram bot spam, prompt injection in student answers.

## Grep before every merge
```bash
git diff origin/main...HEAD | grep -nE "eyJ[a-zA-Z0-9_-]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|[0-9]{8,10}:[A-Za-z0-9_-]{35}|service_role|keys_DO_NOT_SHARE|BEGIN PRIVATE KEY"
```
Allowed in client: Supabase URL + publishable/anon key only.

## Safe RPC template
```sql
create or replace function public.x_do(p_sid bigint, p_key text, p_arg text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s students;
begin
  select * into s from students where id = p_sid;
  if s.id is null or not st_key_ok(s, p_key) then raise exception 'auth'; end if;  -- use the project's existing check helper
  if length(p_arg) > 2000 then raise exception 'too long'; end if;
  -- work, only on rows of s.id
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.x_do(bigint,text,text) from public;
grant execute on function public.x_do(bigint,text,text) to anon, authenticated;
```
(Check the real helper names in the latest account/session SQL before copying.)

## Rules
- RLS on every table; no direct table grants to anon.
- Admin RPCs take the admin password and compare to a hash; lockout after repeated failures.
- Premium: tests 4+ encrypted (AES-GCM), key only from an RPC that checks `premium_until`; client locks are UX.
- Payments: only admin ✅ via Telegram callback (signed) or verified Payme/Click webhook; amount and plan checked on the server; idempotent by transaction id.
- Client: `esc()` everything into innerHTML; no `eval`; validate URLs; no secrets in localStorage beyond the student's own session key.
- Edge: verify Telegram secret header, size-limit bodies, rate-limit per sid/day, generic error messages.
- Logs and reports never contain PINs, passwords, phones of others, keys.
