# Edit craft: timing, motion, type, sound and checks

Working rules for every CEFRprep video, ads and Reels, learned from 212 free editing guides (studied 2026-12-23, written in our own words). Long version with an idea bank: `/mnt/project-files/reels/etheron-darslari/METHOD.md`. `SKILL.md` and Islamov's rules win over this file: Capuz voice with no pauses, every video looks different, real platform screen ≥ 4 s, nothing invented, no "AI" for students.

## Order of work
1. Script → finished voice → start time of every word → scene plan → motion → sound → checks. No motion is timed before the voice is final.
2. One time list (`build/events.json`) feeds both picture and sound, so a moved cut moves its sound.
3. Every frame can be drawn alone from its time. Fix one second without rendering the rest.
4. Look at one finished still per scene and the middle of every transition before the full render.
5. Learning from another video: measure its cuts, entrances and sizes, take only the rhythm. Smooth measured numbers through a few key points; raw ones stutter.
6. After a fix, compare old and new: nothing else may have changed.

## Script
- Every line names something that can be drawn. If it can't be drawn, rewrite the line.
- With the sound off, the picture alone still tells the line.
- The last line answers the first. No two lines in a row open the same way.
- Several items in a quick list share one screen; do not flash through three half-second shots.

## Voice
- Cut only inside measured silence (about 30 dB under the speech), never at transcript times: soft endings get lost. Fade each join 6–12 ms and start 0.1 s before the first sound.
- 2–3 takes per line. A word that sounds wrong is replaced in the script, not repaired. Check again after any speed change; never stretch a single word more than 12 %.
- A word appears 1–3 frames before it is heard, a cut leads its line by 0.05–0.15 s, text stays ≥ 0.6 s after it is spoken.

## Type
- One small connecting line and one big word per sentence. Entrance 4–8 frames: fade, small slide, blur clearing, 75 → 100 %. Nothing pops on in a single frame.
- A word leaves with its scene. Never let it run over the next framing.
- Behind a head only if the visible letters still read; words of 3–4 letters do not go behind heads. Read letter by letter, and check oʻ, gʻ and ʼ in every font.

## Motion
- Fast start, soft landing: titles and big cards 0.45–0.55 s, small parts 0.2–0.3 s, 30–60 ms between parts. Overshoot 1–3 % on big things, more only on small ones.
- **Nothing is ever fully still.** A slow one-way drift (0.5–1.2 % a second) runs on the scene, or on the background and layers while text is being read. The camera is already moving when a shot starts and still moving when it ends.
- Blur follows speed: 13–25 averaged sub-frames, or one directional blur, on very fast moves.
- Every transition carries something over (shape, colour, object, number), lasts 0.4–0.6 s, shows both scenes and starts in the breath between lines. No dissolves between people or screens.
- Counters slow down and land on the spoken number. A cursor comes in on a curve, presses, and only then the result appears.
- Choose 2–3 big moments; keep the rest calm.

## Pictures and screens
- Real platform screens: crop to the part the line is about, 1.15–1.45× larger, blur the rest; type → press → result.
- The same style sentence and person description, word for word, in every image prompt. Ask for the empty space where the words go. Fix the still, not the video.
- Someone in a silent shot has a closed mouth. From generated clips use only the calm middle.
- One grade over all pictures. 24 fps clips get in-between frames, not copies.

## Sound
- One sound per visible move, none on every word. One file at most 2–3 times and never twice in a row; sounds within 60 ms are merged.
- It should sound like the object (paper, calendar page, keyboard), not a generic pop. The loudest point of the sound, not the start of the file, sits on the frame.
- Under the voice: small sounds 20–29 dB, transitions about 15 dB, main hits 8–15 dB and placed in a breath or after the word. Under a word lower only 300 Hz – 4 kHz by 10–12 dB.
- Music never restarts at a cut. Half a second of music silence before the key line is stronger than another hit; the last chord ends with the last word.
- Measure loudness and true peak on the encoded file.

## Checks, in this order
1. `python3 .claude/skills/target-ad-video/video_qa.py video.mp4 --cuts 1.2,3.4 --sheet sheet.jpg`. Fix every FAIL, open every LOOK. It cannot judge words, meaning or taste.
2. Every transition frame by frame; every word on screen, including small print, old prices and dates inside screens.
3. The picture does not contradict the line (direction, meaning of an icon, number).
4. Phone size; sound off; eyes closed; two loops in a row. Frame 1 already works as a cover.
5. `video-restraint-checker`, then `ad-viewer-critic`.

First run on 13 of our own files: loudness was right everywhere; the common fault was a picture frozen for 0.7–2.2 s.
