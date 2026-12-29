---
name: growth-analytics
description: Use for CEFRprep SEO, tracking, funnel numbers, landing/Premium copy and channel/ads planning. Lists the ?src tags, event naming, funnel SQL, SEO files, content channels and the marketing rules Islamov set.
---

# CEFRprep growth and analytics

## Tracking
- Every page view and key action → `visits` (view name). Event prefixes: `f_*` funnel (brand/funnel.js), `s_*` sales cards (brand/sell.js), others per module. Add the event list to the feature spec.
- `?src=` tags (window.SRC_TAGS): kanal, tgapp, botmenu, bot, nudge, guruh, push, share, insta, reels, target_01..06. Telegram `startapp=<tag>` maps to src.
- Funnel: `admin_funnel(pw, days)` (tools/growth_funnel.sql) → visitors, sign-ups, tried (`st_tried`), paid; by src. Admin statistics page (brand/admin.js) shows it.
- Cloud sessions can't query Supabase: write read-only SQL for Islamov or read numbers he sends.

## SEO
- `tools/seo_pages.py` builds static landing pages; `sitemap.xml`, `robots.txt`; OG image `brand/og.png`.
- Target Uzbek queries: multilevel test online, CEFR mock bepul, multilevel reading/listening test, writing namunalar, speaking savollar.
- Domain: https://cefrprepxr.uz (own server since 2026-12-20; old github.io link JS-redirects there).

## Channels
- Telegram channel (private since 2026-12-29, join link https://t.me/+pITbZC_aIQ0zOTQy) (11 posts/day via its scheduled task, banks in its build folder), student bot @cefrzonemockstudentbot (mini app "CEFRprep APP").
- Instagram Reels and Meta ads: script-writer, targetolog, performance-analyst, trend-watcher agents; files in `/mnt/project-files/reels/`, `/mnt/project-files/target-ads/`.

## Paid ads and sales rules (Islamov 2026-12-23, permanent)
Full method: `/mnt/project-files/reels/sotuv-darslari/METHOD.md`.
- The campaign objective equals the real goal (sign-up). Without a Meta Pixel event only clicks can be optimised, so say that before planning spend.
- Small budget: 1 campaign, 1 broad ad set, 3–6 ads in really different formats, statics included. Separate ad sets only for a clean A/B test. No Boost button.
- Leave it alone for 3 days, decide on day 5–7, switch off ads before ad sets before campaigns, raise budgets by 15–30 %. New creative when average frequency passes about 2.5–3.
- Before spending, work out the most one sign-up may cost: revenue of the last 30 days ÷ sign-ups. Write the stop rule down first.
- Track every step's percentage (visit → sign-up → test → Premium page → receipt → approved → renewed) and fix the easiest step first.
- Objections (time, money, parents, doubt, later): one honest answer, one question, then stop. Never cut the price, shame, scare, pose as someone else or promise a result.

## Rules
No referral, discount, trial or refund guarantee. No invented numbers, fake reviews or fake urgency. Real counts only (`brand/counts.js`). Students read "feedback", not "AI". Copy in Uzbek with ʻ: problem → fix → one action.
