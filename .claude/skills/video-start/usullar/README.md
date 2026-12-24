# Techniques T17–T26

`usul.js` + `usul.css` work on the stage engine (`/mnt/project-files/reels/video-start/dvigatel.tgz`, load after `q.js` and `h.js`). The comment above each function lists its options. The Python files run alone.

| Code | Call | Use it when | Limits |
|---|---|---|---|
| T17 | `zarb(bpm)`, `zarb.py` | any video with drums: place voice lines with `Setka.keyin`, then `zarb.py check --cuts … --music …` | the voice is never stretched to the beat; move the line instead |
| T18 | `subtitr({uslub})` | always; pick a style the last video did not use: karaoke, marker, tablo, yirik, qator, pufak | not over the platform screen or a face |
| T19 | `yonma(par,{axis,share})` | one sentence, wrong and right | short text; at most 4 s |
| T20 | `suhbat(par,{msgs})` | a story between two people | invented names, "namuna" in the header, or consent |
| T21 | `tahlil(par,{words})` | a Speaking or Writing answer checked word by word | 2–4 mistakes, each real and explained |
| T22 | `kursor`, `yaqin` | showing how one exercise is done | real screen recording; the result may change only after the press |
| T23 | `ilgak.py yasa 30 B C`, `ilgak.py xulosa natija.tsv` | one video, three openings | the opening ends on a whole frame and a beat; no verdict under 300 views each |
| T24 | `kes.py RAW.mp4 WORK/ --transcript …` | his raw footage | read `kes.txt` and listen to every "eee" and "takror" line before the final render |
| T25 | `gapiruvchi`, `yoncha` | he speaks, the word, picture or screen comes beside him | film with free space on one side |
| T26 | `fikr(par,{rozilik})` | a real student's words or result | refuses to draw without a consent record |

## What he films (T24, T25)
Phone upright, 1080p 30 fps, window in front of him, phone 1–1.5 m away at eye level. One thought per take, half a second of silence before and after. For T25 stand at one third of the frame, plain wall on the other side. A mistake: stop, breathe, say the whole sentence again.

## Consent for T26
Text to send the student (nothing is made before a clear "ha"):
> Assalomu alaykum! Natijangiz va fikringizni CEFRprep videosida koʻrsatmoqchimiz. Ismingiz: toʻliq / faqat ism / yashirin, qaysi biri maʼqul? Video Instagram va Telegramda chiqadi. Istagan payt aytsangiz, olib tashlaymiz. Rozimisiz?

Under 18: a parent's "ha" as well. Keep who, when and where it was said in the video's folder, not in this repo.
Questions: 1) Oldin nima qiyin edi? 2) Nimani har kuni qildingiz? 3) Qaysi mashq koʻproq yordam berdi? 4) Natijangiz qanday oʻzgardi? 5) Boshlayotganga bitta maslahat?
