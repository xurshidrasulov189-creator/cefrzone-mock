---
name: cefrprep-motion
description: Use before adding or changing any animation, transition or effect on CEFRprep. Speeds, easings, which effect for which moment, and the reduced-motion / slow-phone rules.
---

# CEFRprep motion rules

Motion explains and rewards; it never decorates a test or slows a student down. All shared motion lives in `brand/motion.js`; add new effects there, not scattered in section files.

## Speeds and easing
- Micro (press, toggle, hover): 100–150 ms, `ease`.
- Small (pop, shake, chip in): 300–450 ms. Pop easing `cubic-bezier(.3,1.6,.5,1)` (a little overshoot).
- Medium (card in, page fade, ring fill): 450–700 ms, `--ease` = `cubic-bezier(.2,.8,.2,1)`. Ring/number count-up ≈ 1.1–1.2 s.
- Stagger lists by 40–60 ms, at most ~14 items.
- Ambient (hero shapes, mascot bob): 3–30 s loops, transform/opacity only.

## Which effect when
| Moment | Effect | Class / API |
|---|---|---|
| Button / tappable card press | squish to .965 | CSS `scale` on `:active` |
| Right answer | pop + small burst | element gains `.ok` / `.good` → `.mpop` + `burst()` |
| Wrong answer | gentle shake | element gains `.bad` → `.mshake` |
| Result | ring fills, score counts up, Prepi tip | `.rres` auto-decorated |
| New level | full-screen badge + confetti | `prepLevelUp(lv, v)` (fires on `store.set('lvl')` going up) |
| Finished test | toast + confetti (≥50 %) | `prepCelebrate(ratio, label)` |
| Streak alive | flame flicker | `.pd-str.mlive` |
| Page / cards | page fade, cards stagger in | `#app.vin`, `.mcin` |
| Premium | shimmer sweep | `.prembtn`, `#pmPill` |
| Locked item press | lock wiggle | `.mwig` |
| Desktop hover | 3D tilt ≤ 6° + light spot | `.mtilt` (fine pointer only) |

## Hard rules
- Animate only `transform`, `opacity`, `filter` (and SVG stroke offsets). Never animate layout (width/height/top/left/margin).
- Never animate inside a running test (`body.rdx-on`, `body.inexam`, `.rx`), and never cover a timer, Finish or ✕.
- `prefers-reduced-motion: reduce` → no motion at all (static end state).
- Slow devices (`html.mlite`: Save-Data, ≤2 GB RAM or ≤2 cores; 2G/3G counts on phones only) → no ambient shapes, bursts or tilt.
- No native `alert/confirm/prompt` (blocked in some Telegram clients); use in-page dialogs.
- No animation libraries (Lottie, GSAP) unless the person asks: CSS + Web Animations API are enough and keep the page light.
- Verify with a Playwright screen recording at 390×844 before shipping; look at the frames.
