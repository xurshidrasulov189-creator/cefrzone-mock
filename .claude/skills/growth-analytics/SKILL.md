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
- Domain: https://cefrprepxr.uz (custom domain since 2026-12-20, CNAME file in repo root; old github.io link 301-redirects).

## Channels
- Telegram channel @cefrpre_p (11 posts/day via its scheduled task, banks in its build folder), student bot @cefrzonemockstudentbot (mini app "CEFRprep APP").
- Instagram Reels and Meta ads: script-writer, targetolog, performance-analyst, trend-watcher agents; files in `/mnt/project-files/reels/`, `/mnt/project-files/target-ads/`.

## Rules
No referral, discount, trial or refund guarantee. No invented numbers, fake reviews or fake urgency. Real counts only (`brand/counts.js`). Students read "feedback", not "AI". Copy in Uzbek with ʻ: problem → fix → one action.
