---
name: target-ad-video
description: Use when making CEFRprep paid target ad videos (Instagram/Facebook Reels ads, 9:16) with an Uzbek voice-over and real platform screens, or when re-rendering one with a new hook, script or voice. Covers formats that work, script rules, the record → voice → render → mix pipeline, and checks.
---

# CEFRprep target ad videos

**Read skill `video-start` first**: it picks the new look and the visible techniques and settles conflicts between the sources. This file is the pipeline.

Pipeline and finished videos live in `/mnt/project-files/target-ads/` (`pipeline/`, `videos/`, `README.md`). First batch: 6 videos, 2026-12-14.

## Creative team (every new ad video, in this order)
1. `ad-creative-strategist` → `target-ads/kreativ/<YYYY-MM-DD>-<NN>-<slug>/brief.md` (audience, one pain, real proof screen, format, why it differs from `kreativ/used.md`).
2. `hook-writer` → `hooks.md` (10 hooks, top 3 for A/B/C). 3. `ad-script-writer` → `script.md` (main cut + 15 s cut + Meta ad text). Steps 2–3 may run in parallel once the brief exists; the script uses hook A.
4. Build the video with the edit team (below), rendering hook A (B/C only as swapped first 2 s).
5. `video-restraint-checker` (not overdone, readable, no strobe) → then `ad-viewer-critic` on the mp4 → `critic.md`. Below 8/10 or any rule ✗ → fix and run the critic again. Only a PASS goes to Islamov. Then `targetolog` plans the test.
`kreativ/used.md` is the one list of every concept and hook already made; the strategist and hook-writer read it, the critic marks rows `(tayyor)`.

## Edit team (step 4)
`video-art-director` → `style.md` (the video's own look, unlike `used.md`) · `video-edit-director` → `edit.md` (cut sheet, BPM, 15 s cut) · `video-motion-designer` → `build/` (stage, `events.json`, silent render; reuses `reels/reklama4/eng` and `reels/desk-ad/eng`) · `video-sound-designer` → mixed mp4 (self-made SFX/music on `events.json`, voice gaps ≤ 0.35 s, −14 LUFS) · `video-edit-director` re-cuts after the first render. Builders work only inside `target-ads/kreativ/<id>/build/`; originals and the site repo stay untouched. Site animations are a different agent (`motion-designer`).

**Craft rules for timing, type, motion, sound and checks: [edit-craft.md](edit-craft.md).** Read it before building or judging any video.

## Creative rules (Islamov's, mandatory for every voiced ad)
- Voice-over must sound **maximally natural**: one TTS call per sentence with its own emotion (Capuz `emotion`: serious/thoughtful/sad for the problem, excited for the solution, calm for facts and prices), speed ≈1.05, then `atempo` to fit 35–40 s (pipeline: eng/vbuild.py + tempo.py in reels/reklama4/eng).
- Voice-over has **no pauses** (gaps cut to ~0.12 s) and **no English words** except the four skill names **Reading, Listening, Writing, Speaking**, which are spoken in English (Islamov 2026-12-21; write them in English in the TTS text, Capuz voices read them right). Other words stay Uzbek (mock → sinov imtihoni, vocabulary → soʻz boyligi, part → qism). Brand is shown, not spoken ("bizning platformada").
- Real CEFRprep screens and the logo/name clearly visible in every video; a fantasy story with no platform in it is rejected.
- No talking real person except Islamov himself; no cloned voices; no invented student results, reviews or numbers (`brand/counts.js` only).
- Prices unchanged: 20 000 soʻm / 10 kun, 49 000 / 1 oy, 129 000 / 3 oy; no discount, free trial, guarantee or referral. Speaking mock is Premium, never "bepul". No "AI" in student-facing text.
- CTA is the one Islamov set last (now the Telegram channel); no site URL inside the video.
- No two videos alike (audience + pain + format + hook style + setting).

## Hook, retention and testing rules (Islamov 2026-12-23, permanent)
Full method with the Uzbek hook bank: `/mnt/project-files/reels/sotuv-darslari/METHOD.md`. Read it before any video, and apply it without being asked.
- Every video always gets: Capuz voice, own cover in the uniform template, an edit and palette unlike the earlier ones, the kaye code-motion methods, own music, critic ≥ 8.
- Hook = first frame + on-screen text + first sentence + sound, all at 0.0 s, with the action already running. Open with a question, trick, character or story; never with the platform, logo or price. Platform appears at second 4–8 as the answer, real screen ≥ 4 s.
- Write 3 hooks per video and change only the hook when testing.
- One video = one person, one pain, one action at the end. The first line of the landing page repeats the promise of the ad.
- Reading the retention graph: drop at the start = hook; slow slide in the middle = information; cliff at one spot = that shot; cliff at the end = CTA.
- Judge by sign-ups and started tests per `?src=` tag, not by views.
- Lists worth saving are the strongest organic format. A "comment one word" CTA only with Islamov's OK and a working automatic reply.
- Never: fake secrets, invented stories presented as real students, invented numbers.

## Formats that work for language-learning apps (researched 2026-12)
Pick one per video; borrow the format, never another brand's content, voice, logo or characters.
- **Rate your level → test** (daraja testi), **correction** (wrong sentence → fixed, the app catches it), **"Stop saying X, say Y"** (phrase lesson), **problem → fix** (no time → 20 min/day), **listicle / wall of text** ("5 ta qoida", last one = the product), **challenge / social** (duel with a friend), **POV result**.
- Hook in the first 2–3 s, motion on frame 1, product on screen by second 4–8, CTA in the last 5–10 s. 25–45 s.
- Safe zones (9:16): keep key text out of the top ~14 % and bottom ~35 %; captions sit at y≈300–500 of 1920.
- Value-first ("saqlab qoʻying", "doʻstingizga yuboring") grows followers; soft CTA ("Pastdagi tugmani bosing", "bepul") sells without pressure. No site URL inside the video; the ad's link carries `?src=target_NN`.
- Facts: only real features and real numbers (`brand/counts.js`), prices 49 000 / 129 000, no discount, no trial, no guarantee.

## Script rules (`pipeline/specs.py`)
- Each scene: `vo=[(lang,text),…]` + `v=dict(t=type,…)`. Types: `hook` (icon, kicker, big 2-line text), `chips`, `stat`, `strike`, `phrase`, `compare`, `vs`, `vs2`, `tip`, `clip` (phone with a real screen recording: `clip`, `at` seconds, `rate`, `label`, optional `zoom=[cx,cy,scale]`), `end` (logo, CTA button, sub).
- Short spoken Uzbek sentences (Latin, ʻ ʼ). English phrases as separate `('en', …)` items (read by en-GB-RyanNeural).
- `tts_all.py` respells for the Uzbek voice: CEFRprep→Sefrprep, Multilevel→Maltilevel, B1/B2/C1→bi van/bi tu/si van, mock→mok. Add new English words there.

## Voice
- Default: **Capuz** (Islamov's rule), one call per sentence with its own emotion; word timings drive the captions. Edge-tts `uz-UZ-SardorNeural` (rate +10 %, pitch +6 Hz) is only for a free test he asked for.
- Cloning a real person's voice: only with that person's consent (Islamov's own voice or someone who agreed). Never clone a voice from someone else's ad.

## Pipeline (paths are hard-coded to the container; copy back first)
```
mkdir -p /home/user/cap /home/user/ad/build /home/user/ad/eng /home/user/adtools
cp pipeline/cap/* /home/user/cap/; cp pipeline/build/* /home/user/ad/build/; cp pipeline/eng/* /home/user/ad/eng/; cp pipeline/adtools/* /home/user/adtools/
pip install edge-tts faster-whisper librosa scipy; fonts: /mnt/project-files/reels/pipeline/fonts/*.ttf → ~/.fonts + fc-cache
```
1. **Record real screens**: serve the repo `python3 -m http.server 8811` (in the repo), then `cd /home/user/cap && node rec.js <scenario>` → `clips/<name>.mp4` (CDP screencast, phone 390×844 @2x, Supabase mocked by `mock.js` + per-scenario mocks in `scen.js`, green tap rings). Check with `./sheet.sh clips/x.mp4 out.jpg 1 8`.
2. Frames: `ffmpeg -i clips/x.mp4 -vf fps=30,scale=576:-2 -q:v 3 /home/user/ad/eng/frames/x/%05d.jpg`.
3. **Voice** (old edge-tts route; for Capuz use `eng/vbuild.py` + `tempo.py` in `reels/reklama4/eng`): `cd /home/user/ad/build && python3 tts_all.py [VID]` (edge-tts needs the proxy CA: `adtools/tts.py` patches certifi). Delete `tts/VID_*` to regenerate.
4. **Timeline**: `cd /home/user/ad/eng && python3 build.py VID` → `out/VID/timeline.json` + `vo.wav`.
5. **Check stills**: `node render.js VID 1.5,6,12` → `out/VID/pv_*.jpg`. Look at them.
6. **Render + mix**: `node render.js VID && python3 mix.py VID C` (≈3 min per 40 s; music key C/D/E/F/G; self-made bed ducked under the voice, SFX, loudnorm −14 LUFS).
7. Machine check first: `python3 .claude/skills/target-ad-video/video_qa.py video.mp4 --cuts <planned times> --sheet sheet.jpg`; fix every FAIL, open every LOOK.
8. QA: `ffmpeg -i out/VID/VID.mp4 -af ebur128 -f null -` (≈ −14 LUFS), contact sheet, transcribe the voice with `adtools/tr.py` to catch mispronounced words.
