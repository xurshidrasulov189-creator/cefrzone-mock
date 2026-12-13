---
name: cefrprep-qa
description: Use when testing CEFRprep changes. Playwright recipes for serving the static site offline, faking login/Premium/Telegram/dark mode, mocking Supabase RPCs, and the standard regression and acceptance checks.
---

# CEFRprep QA recipes

## Serve and open
```bash
cd <repo> && python3 -m http.server 8811 >/tmp/srv.log 2>&1 &
```
```js
const { chromium } = require('playwright');           // pre-installed, no install step
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
p.on('dialog', d => { errs.push('NATIVE DIALOG ' + d.message()); d.dismiss() });
```

## Fake states (set before load with `addInitScript`)
- Logged in: `localStorage.mls_student = JSON.stringify({sid:1,pin:'1234',name:'Test',group:'web'})`
- Level known (skips onboarding): `mls_lvl = {v:1,lv:'B1',c:40,n:3,at:Date.now(),parts:{}}`
- Dark mode: `localStorage.mls_theme = 'dark'` (raw string, not JSON)
- Language: store `lang` = 'uz' | 'en'
- Telegram mini app: route `**/telegram-web-app.js` to a stub defining `window.Telegram.WebApp` (initData, BackButton, MainButton, expand, safeAreaInset), open with `#tgWebAppData=...`.

## Mock Supabase
```js
await p.route('**/*.supabase.co/**', r => {
  const fn = r.request().url().split('/rpc/')[1] || '';
  const fake = { reading_me: { until: new Date(Date.now()+20*864e5).toISOString() }, pay_cfg: { plans: [{m:1,price:49000},{m:3,price:129000}] } };
  r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fake[fn] ?? null) });
});
```
Return `null`/error variants too, to test offline and "SQL not run yet" states.

## Standard checks per view
- `errs.length === 0`
- No horizontal overflow: `document.documentElement.scrollWidth <= innerWidth + 1`
- Tap targets ≥ 40 px for `.pri, button, a.btn` visible in viewport
- Guest opening a GATED view lands on sign-up
- Inside a test: no toasts/news/sounds (`body.inexam`), leaving stops audio and timers
- Click with real `mouse.down/up` and 80 ms delay (instant clicks hid the Listening pause bug)

## Regression smoke list
home (guest + logged in), level test start, reading → part 1 → finish → result, listening part 1 audio play/pause, writing task open + word counter, speaking topic open, premium page (free + Premium + server down), news, help, yutuqlar, duel landing, admin login screen.

Screenshots to `/tmp/qa/<view>_<state>.png` (scale 1 for checks; 2 only for images Islamov will see).
