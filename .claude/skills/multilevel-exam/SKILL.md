---
name: multilevel-exam
description: Use when writing, checking or scoring CEFRprep content for any skill. The Uzbek national Multilevel (CEFR) exam format for Reading, Listening, Writing and Speaking as built on CEFRprep, level bands, CEFR descriptors in short, and the content rules Islamov made mandatory.
---

# Multilevel (CEFR) exam as CEFRprep models it

Levels reported: Below B1, B1, B2, C1. Each skill is scored 0–75. Bands used on the site: **Below B1 0–37 · B1 38–50 · B2 51–64 · C1 65–75**. Site conversions from raw scores are estimates: always label "taxminiy".

## Reading (60 min, 35 questions, 5 parts)
- Part 1: short text with 6 gaps (Q1–6); one word per gap. **Rule:** the answer word appears, same form, in the sentence just before the gap.
- Parts 2–5 (Q7–35): matching people/texts to options, headings to paragraphs, multiple choice, T/F/Not given, and a gap/summary task, rising from B1 to C1 in length and abstraction. Options never in the same order as the items; heading order never equals paragraph order; T/F/NG answers mixed.
- Raw/35 → /75 with the site curve `window.rl75` (see *Raw → /75* below), never a straight line.

## Listening (35 questions, 6 parts; audio may be paused in practice/mock on CEFRprep)
- P1 Q1–8 short exchanges (choose the reply/answer) · P2 Q9–14 note completion · P3 Q15–18 speakers matched to statements A–F · P4 Q19–23 map/plan labelling A–H (questions follow the order of the recording) · P5 Q24–29 three extracts, MCQ · P6 Q30–35 lecture gap fill.
- Real timings from the audio; accents mostly British/American; each map layout unique.
- Part 3 is always 4 speakers (Q15–18) and 6 statements A–F (2 extra); Part 4 is always 5 labels (Q19–23); maps use 8–10 letters (A–H usual, Test 2 A–I, Test 1 A–J) and the instruction states how many are extra. Part 2 keys must obey ONE WORD AND/OR A NUMBER; Part 6 follows its own instruction (tests 2–70: NO MORE THAN ONE WORD; Test 1: a word or short phrase).
- Listening raw/35 → /75 uses the same `rl75` curve as Reading.

## Raw → /75 (Reading and Listening, `window.rl75` in `brand/prep.js`; `window.cz75` is an alias)
- Points `RL75_PTS = [[0,0],[6,20],[13,38],[20,51],[29,65],[35,75]]`, straight lines between them; raw is scaled to /35 first (`rl75(raw, max)`), result rounded.
- So 13/35 ≈ 38 (B1 starts), 20/35 ≈ 51 (B2 starts), 29/35 ≈ 65 (C1 starts), 6/35 ≈ 20.
- Level cut-offs on /75 (`lvOf` in `brand/extra.js`): **C1 ≥ 65 · B2 ≥ 51 · B1 ≥ 38 · below B1 < 38**. The official table (Rasch) is not published: always show "taxminiy". Writing/Speaking teacher-mock conversion (`to75`) is separate.

## Writing (Task 1.1, Task 1.2, Part 2)
- Task 1.1: informal letter/message (~50 words) reacting to a situation. Task 1.2: formal/semi-formal letter (~120–150 words) on the same situation. Part 2: essay / opinion / discussion (~180–200 words).
- Site marks 4 criteria × 0–5 per task (task achievement, organisation, vocabulary, grammar); mock /75 estimate weights 15/25/35.

## Speaking (about 15 min, recorded)
- Part 1.1: 3 personal questions, 30 s each. Part 1.2: 2 photos, compare + 2 questions (45/30/30 s). Part 2: 1 photo, 3 numbered questions, 1 min prep, 2 min talk. Part 3: topic with a FOR/AGAINST table, 1 min prep, 2 min argument.
- Examiner reads the question, pause, chime, then speaking. Criteria: fluency & coherence, vocabulary, grammar, pronunciation, task fulfilment.

## CEFR in one line each
- B1: familiar topics, main points, simple connected text, everyday vocabulary, some errors that don't block meaning.
- B2: abstract and concrete topics, detailed text, argues a viewpoint with pros/cons, good control, wider vocabulary, few errors.
- C1: long demanding texts, implicit meaning, fluent and flexible, well-structured complex text, precise vocabulary, rare errors.

## Mandatory content rules (Islamov)
1. Every test completely different from every other: topics, texts, questions, answers, answer order, across all sections.
2. Reading Part 1 answer in the sentence before the gap.
3. Tests 1–3 free, the rest Premium and encrypted.
4. Every answer has evidence, a reason and an Uzbek explanation.
