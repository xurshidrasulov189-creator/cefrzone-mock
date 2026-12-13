---
name: cefrprep-design-system
description: Use before building or restyling any CEFRprep page, card, button or section. The CEFRprep visual rules (tokens, type, spacing, components, Premium amber, dark mode, icons, copy) so every screen looks like one product.
---

# CEFRprep design system

CEFRprep = Multilevel (CEFR) exam prep for students in Uzbekistan. Mostly used on phones, often inside the Telegram mini app, often on slow internet. Calm, modern study app; the idea is "level up" (logo = three rising steps + dot).

## Where things live
- Tokens and shared components: `brand/prep.css` (`:root` and `html[data-pt=dark]:root`). Never add a colour that is not a token or that has no dark-mode override.
- Icons: `brand/icons.js` (Lucide line icons, `LI(name)`); emoji printed by section scripts are auto-swapped to line icons. Add new icon paths there; never mix filled/3D icon sets.
- Motion: `brand/motion.js` (see the `cefrprep-motion` skill).
- Main script in `index.html` is block-scoped: use the window exports (`store, T, esc, go, ME, __curView()`).

## Tokens (light → dark flips automatically)
- Colour: `--bg --card --card2 --ink --mut --line --soft`, brand navy `--blue/#0f2a4a`, mint accent `--acc #3ddc97` (`--mint-d --mint-s`), `--ok --red --warn`, hero `--hero`.
- Premium = amber, always and only: `--amb #FFB547 --amb-d --amb-s --amb-g`. Premium buttons use `class="pri prembtn"`.
- Radius `--r-sm 10 · --r 12 · --r-md 16 · --r-lg 20`. Shadows `--sh-1 --sh --sh-3`. Easing `--ease`.
- Type: Plus Jakarta Sans. h1 800 weight, tight letter-spacing (−.025em); body 15–16 px; notes `var(--mut)`.

## Components
- Card: `.card` (radius `--r-lg`, 1 px `--line` border, `--sh-1`). One idea per card. Max 2 lines of helper text on phones.
- Buttons: `.pri` (mint, the ONE main action per screen), default (outline), `.sm`, `.big`, `.ghost` on dark heroes. Touch targets ≥ 44 px.
- Hero: dark navy band (`section.ph` landing, `.pdh` dashboard, `.rhero` sections), white text, mint highlight word, amber key numbers.
- Bottom tab bar on phones (Bosh · Multilevel · Mashq · Men); sheets `#psheet`.
- Pills: `.pill.rfree` (free), `.pill.rprem` (Premium amber).

## Layout rules
- Phone first (390 px). No horizontal overflow, ever. Prefer one column under 560 px when text wraps to 4+ lines.
- One primary action per screen; secondary actions as outline/`.sm`.
- Empty states: never a bare "—" or "0"; show the next step (and Prepi the mascot, `prepPrepi(mood,size)`).
- Respect Telegram mini app safe area (`--tgtop`), keep test controls below Telegram's Back/⋯.

## Copy
- Uzbek first via `T(en, uz)`. Use `oʻ gʻ` with U+02BB, not apostrophes. Student-facing text says "feedback", never "AI".
- No fake testimonials, no invented numbers. No discounts, no free trial, no referral.
- Announce every visible change at the TOP of `news/news.json`.

## Checklist before you ship
1. Light + dark, phone (390) + desktop (1366), logged in + logged out, inside fake Telegram.
2. Zero JS errors, zero horizontal overflow, contrast ≥ 4.5:1 for text.
3. Run the `design-checker` and `mobile-ux-checker` agents.
4. Bump `?v=` of every changed js/css in `index.html`.
