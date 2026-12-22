---
name: payments-uz
description: Use for any CEFRprep payment or Premium work - the current manual receipt flow, Premium plans and expiry, and the plan for Payme and Click (merchant requirements, webhook protocol, idempotency) and Telegram mini app payment caveats.
---

# Payments in Uzbekistan for CEFRprep

## Today (live)
- Plans in `app_pay.plans`: 1 month 49 000 soʻm, 3 months 129 000 soʻm (119 000 + 4 books in the student's one 5-hour window: `prem_offer`, `offer_win`, `pay_requests.books`, `tools/offer_1222.sql`). Student picks a plan, pays by card transfer, uploads the receipt (`pay_request`, 5-arg with months) → `pay_wake` trigger → student-bot sends it to admin with ✅/❌ → `pay_apply` extends `students.premium_until` by `pay_requests.days`.
- Admin pages: 💳 Toʻlovlar in admin; `payments-checker` agent audits mistakes read-only.
- Rules: no discounts, no trial, no referral, no refund guarantee.

## Payme / Click (not built: needs Islamov's merchant account)
- Requirements: registered business (YaTT/MChJ or self-employed where accepted), application + contract with Payme Business / Click, website/oferta (`oferta.html` exists), then credentials: Payme Merchant ID + key (test and prod); Click SERVICE_ID, MERCHANT_ID, SECRET_KEY, MERCHANT_USER_ID.
- Build when credentials exist: new Edge Function `pay-gw` (separate from student-bot), keys in secrets.
  - **Payme** (JSON-RPC, Basic auth with key): CheckPerformTransaction, CreateTransaction, PerformTransaction, CancelTransaction, CheckTransaction, GetStatement; amounts in tiyin; account = order id.
  - **Click** (Prepare + Complete, `sign_string` MD5 check, `action` 0/1, error codes).
  - Table `pay_orders(id, sid, plan_m, amount, provider, provider_tx, state, created, performed)`; unique (provider, provider_tx); Perform/Complete idempotent; extend Premium in the same transaction as state change.
  - Client: "Payme orqali" / "Click orqali" buttons open the checkout URL with order id; result page polls the order state.
- Telegram mini app: Telegram rules require Telegram Stars for digital goods sold inside mini apps; card/receipt flows inside the mini app risk removal. Prefer opening payment in the external browser and confirm with Islamov.
