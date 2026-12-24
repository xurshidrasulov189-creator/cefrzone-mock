/* Landing blocks borrowed as ideas from a mock-exam site Islamov liked (2026-12-21), redrawn in CEFRprep's own style:
   1. lskHTML(): "Imtihon ekrani xuddi haqiqiydek" = a real-numbers row, the Reading exam screen with floating chips
      (timer, highlight, result), then 4 big L/R/W/S cards (huge word, a drawn object, a small "live" strip).
      The card art is drawn on a fixed 440×300 stage and scaled to the card, so a phone shows the SAME card as a
      computer, one under another (Islamov: "telefonda ham kompdagidek").
   2. lskCalcHTML(): "Oʻzingiz sinab koʻring" sliders (L/R correct of 35 → rl75, W/S /75) → overall /75 + level.
   lskInit() starts the small animations only while the blocks are on screen and stops them when the page changes.
   Strip texts come from our own free tests (Listening 2, Reading 2). No assets from other sites. */
(function () {
  if (window.SITE !== 'prep') return;
  const T = (e, u) => window.T ? window.T(e, u) : u;
  const C = () => window.COUNTS || {};
  const css = `
.lsk{max-width:1120px;margin-left:auto;margin-right:auto}
.lsk-num{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 34px;margin:0 0 26px}
.lsk-num div{text-align:center}.lsk-num b{display:block;font-size:clamp(26px,3.4vw,38px);font-weight:800;letter-spacing:-.03em;line-height:1}.lsk-num span{font-size:13px;color:var(--mut);font-weight:600}
.lsk-ex{display:grid;grid-template-columns:1fr 1.25fr;gap:28px;align-items:center;margin:0 0 26px}
.lsk-ex ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.lsk-ex li{display:flex;gap:12px;align-items:flex-start;font-size:15.5px;color:var(--mut)}.lsk-ex li b{color:var(--ink);display:block;font-size:16px}
.lsk-ex li>i{flex:none;width:34px;height:34px;border-radius:10px;background:var(--mint-s);color:var(--mint-d);display:grid;place-items:center}.lsk-ex li>i svg{width:18px;height:18px}
.lsk-mon{position:relative;padding:40px 18px 46px}
.lsk-scr{background:#fff;color:#0f2a4a;border-radius:14px;border:8px solid #1b2c44;box-shadow:0 34px 60px -28px rgba(8,19,34,.8);padding:12px 14px;display:grid;grid-template-columns:1.45fr 1fr;gap:14px;font-size:11.5px;line-height:1.55;min-height:230px}
.lsk-scr .lk-tb{grid-column:1/3;display:flex;justify-content:space-between;font-weight:700;color:#5b6b80;font-size:11px;border-bottom:1px solid #e1e8f0;padding-bottom:6px}
.lsk mark{background:#c9f5e1!important;color:#0f2a4a!important}html[data-pt=dark] .lsk-chip.h mark{background:#1f5a44!important;color:#e6fff3!important}
.lsk-scr h4{margin:0 0 4px;font-size:13px}.lsk-scr mark{background:#c9f5e1;color:#0f2a4a;border-radius:3px;padding:0 2px}
.lsk-scr .lk-gp{display:inline-block;min-width:44px;text-align:center;border:1.5px solid #16a06a;border-radius:5px;color:#16a06a;font-weight:700;padding:0 4px;transition:background .3s}
.lsk-scr .lk-qs div{border:1px solid #e1e8f0;border-radius:7px;padding:5px 8px;margin-bottom:6px;font-weight:600}.lsk-scr .lk-qs .lk-on{border-color:#3ddc97;background:#e2f8ee}
html[data-pt=dark] .lsk-scr{background:var(--card);color:var(--ink);border-color:#22344d}html[data-pt=dark] .lsk-scr .lk-tb{color:var(--mut);border-color:var(--line)}
html[data-pt=dark] .lsk-scr .lk-qs div{border-color:var(--line)}html[data-pt=dark] .lsk-scr .lk-qs .lk-on{background:var(--mint-s);border-color:var(--mint-d)}html[data-pt=dark] .lsk-scr .lk-gp{border-color:var(--mint-d);color:var(--mint-d)}
html[data-pt=dark] .lsk-scr mark{background:#1f5a44!important;color:#e6fff3!important}
.lsk-chip{position:absolute;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:8px 12px;box-shadow:var(--sh);font-size:12px;font-weight:700;line-height:1.25}
.lsk-chip b{display:block;font-size:20px;font-weight:800;letter-spacing:-.02em}
.lsk-chip.t{right:2%;top:0;left:auto}.lsk-chip.h{left:6%;bottom:8px;max-width:250px;font-weight:600;font-size:13px}.lsk-chip.h mark{background:#c9f5e1;color:#0f2a4a}
.lsk-chip.h em{display:inline-flex;gap:5px;align-items:center;margin-top:6px;font-style:normal;font-size:11.5px;font-weight:700;color:#fff;background:#0f2a4a;border-radius:8px;padding:4px 8px}
html[data-pt=dark] .lsk-chip.h em{background:var(--acc);color:var(--acc-ink)}
.lsk-chip.r{right:0;bottom:0;background:#0f2a4a;color:#fff;border-color:#0f2a4a}html[data-pt=dark] .lsk-chip.r{background:var(--acc);color:var(--acc-ink);border-color:var(--acc)}
.lsk-g{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.lsk-c{background:var(--card);border:1px solid var(--line);border-radius:var(--r-lg);padding:18px 18px 8px;cursor:pointer;text-align:left;font:inherit;color:inherit;box-shadow:var(--sh-1);transition:transform .2s var(--ease),box-shadow .2s;min-width:0;display:block;width:100%}
.lsk-c:hover{transform:translateY(-3px);box-shadow:var(--sh)}
.lsk-c .lk-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.lsk-c h3{margin:0;font-size:21px;font-weight:800}
.lsk-c .lk-mt{font-size:12.5px;font-weight:700;color:var(--mut);white-space:nowrap;padding:4px 10px;border:1px solid var(--line);border-radius:99px}
.lsk-c .lk-ds{color:var(--mut);font-size:14.5px;line-height:1.45;margin:6px 0 14px;font-weight:500}
.lsk-a{position:relative;aspect-ratio:440/300;border-radius:var(--r-md);overflow:hidden;background:radial-gradient(120% 90% at 70% 10%,#143a66,#081322);isolation:isolate}
.lsk-a::after{content:"";position:absolute;inset:auto -20% -40% 30%;height:70%;background:radial-gradient(closest-side,rgba(61,220,151,.26),transparent);z-index:-1}
.lsk-s{position:absolute;left:0;top:0;width:440px;height:300px;transform-origin:0 0;transform:scale(var(--k,1))}
.lsk-s .lk-w{position:absolute;left:0;right:0;top:14px;text-align:center;font-weight:800;font-size:72px;letter-spacing:-.04em;color:#eef3f9;line-height:1}
.lsk-s .lk-o{position:absolute;left:50%;transform:translateX(-50%)}
.lsk-st{position:absolute;left:10px;bottom:10px;right:auto;max-width:calc(100% - 20px);width:300px;background:rgba(255,255,255,.95);color:#0f2a4a;border-radius:12px;padding:9px 12px;box-shadow:0 10px 24px -10px rgba(0,0,0,.55)}
html[data-pt=dark] .lsk-st{background:rgba(17,31,51,.93);color:#e6eef8}
.lsk-st small{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;opacity:.7}.lsk-st small b{opacity:1}
.lsk-st p{margin:3px 0 0;font-size:13.5px;font-weight:600;line-height:1.35;min-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lsk-c .lk-ft svg{width:16px;height:16px;vertical-align:-3px}.lcalc .pri svg{width:18px;height:18px;vertical-align:-3px}.lsk-c .lk-ft{display:flex;justify-content:space-between;align-items:center;padding:11px 2px 4px;font-weight:700;font-size:14px;color:var(--mint-d)}.lsk-c .lk-ft span:first-child{color:var(--mut);font-size:12.5px}
.lsk-bars{display:inline-flex;gap:2px;align-items:center;height:11px}.lsk-bars i{width:3px;height:10px;border-radius:2px;background:var(--mint-d);animation:lskEq 1s ease-in-out infinite}
.lsk-bars i:nth-child(2){animation-delay:.2s}.lsk-bars i:nth-child(3){animation-delay:.4s}.lsk-bars i:nth-child(4){animation-delay:.1s}
@keyframes lskEq{50%{transform:scaleY(.35)}}
.lsk-kb{top:100px;width:290px;padding:8px;border-radius:12px;background:linear-gradient(#d9e2ee,#b7c5d8);box-shadow:0 26px 40px -18px rgba(0,0,0,.75);transform:translateX(-50%) perspective(600px) rotateX(24deg)!important}
.lsk-kb div{display:flex;gap:4px;margin-bottom:4px}.lsk-kb div:last-child{margin:0}
.lsk-kb span{flex:1;height:22px;border-radius:5px;background:#f7f9fc;box-shadow:0 2px 0 #9fb0c6;font-size:7px;font-weight:700;color:#5b6b80;display:flex;align-items:center;justify-content:center}
.lsk-kb .w2{flex:1.8}.lsk-kb .sp{flex:6}.lsk-kb .m{background:#3ddc97;color:#062a1b;box-shadow:0 2px 0 #16a06a}
.lsk-kb .p1,.lsk-kb .p2,.lsk-kb .p3{animation:lskP 1.4s infinite}.lsk-kb .p2{animation-delay:.45s}.lsk-kb .p3{animation-delay:.9s}
@keyframes lskP{0%,20%,100%{transform:none}8%{transform:translateY(2px);box-shadow:0 0 0 #9fb0c6;background:#e2f8ee}}
.lsk-scr2{top:62px;width:270px;height:176px;background:#fff;border-radius:10px;border:6px solid #1d2f48;box-shadow:0 30px 50px -20px rgba(0,0,0,.7);padding:8px 10px;color:#0f2a4a;font-size:7.6px;line-height:1.5;overflow:hidden;display:grid;grid-template-columns:1.5fr 1fr;gap:8px}
.lsk-scr2 .lk-tb{display:flex;justify-content:space-between;grid-column:1/3;font-weight:700;color:#5b6b80;border-bottom:1px solid #e1e8f0;padding-bottom:3px}
.lsk-scr2 mark{background:#c9f5e1;color:#0f2a4a}.lsk-scr2 .lk-gp{display:inline-block;min-width:30px;border:1px solid #16a06a;border-radius:3px;text-align:center;font-weight:700;color:#16a06a}
.lsk-scr2 .lk-qs div{border:1px solid #e1e8f0;border-radius:4px;padding:2px 4px;margin-bottom:3px}.lsk-scr2 .lk-qs .lk-on{border-color:#3ddc97;background:#e2f8ee}
.lsk-ring{position:absolute;left:50%;top:136px;width:170px;height:170px;margin:-85px 0 0 -85px;border-radius:50%;border:2px solid rgba(61,220,151,.45);animation:lskR 2.4s ease-out infinite}.lsk-ring.b{animation-delay:1.2s}
@keyframes lskR{from{transform:scale(.55);opacity:.9}to{transform:scale(1.35);opacity:0}}
.lsk-dot{width:8px;height:8px;border-radius:50%;background:var(--red);animation:lskB 1.2s steps(1) infinite}.lsk-cur{display:inline-block;width:2px;height:14px;background:currentColor;vertical-align:-2px;animation:lskB 1s steps(1) infinite}
@keyframes lskB{50%{opacity:0}}
.lsk.off *{animation-play-state:paused!important}
@media (max-width:760px){
 .lsk-ex{grid-template-columns:1fr;gap:6px}.lsk-ex ul{order:2}.lsk-mon{padding:50px 6px 54px}.lsk-chip.t{top:-4px}.lcalc .pri{white-space:nowrap}.lsk-scr{font-size:10px;min-height:0;gap:10px;padding:10px}
 .lsk-g{grid-template-columns:1fr;gap:14px}.lsk-c{padding:16px 14px 6px;border-radius:20px}.lsk-c h3{font-size:19px}.lsk-c .lk-ds{font-size:14px;margin:5px 0 12px}
 .lsk-st{left:8px;bottom:8px;max-width:calc(100% - 16px);padding:7px 10px}.lsk-st p{font-size:13px}}
.lcalc{display:grid;grid-template-columns:1fr 1fr;gap:22px;max-width:980px;margin:0 auto;align-items:stretch}
html .lcalc .card{padding:22px}.lcalc label{display:grid;grid-template-columns:96px 1fr 62px;align-items:center;gap:12px;font-weight:700;font-size:14.5px;margin:0 0 16px}
.lcalc label output{text-align:right;font-variant-numeric:tabular-nums;color:var(--mut);font-size:13.5px}.lcalc label output b{color:var(--ink);font-size:15px}
.lcalc input[type=range]{width:100%;accent-color:var(--acc);height:28px;margin:0}
html .lcalc .lk-res{background:#0f2a4a;color:#fff;border:0}html[data-pt=dark] .lcalc .lk-res{background:linear-gradient(160deg,#173a63,#0e2340);border:1px solid var(--line)}.lcalc .lk-res small{opacity:.7;font-weight:600}.lcalc .lk-big{display:flex;align-items:flex-end;justify-content:space-between;margin:4px 0 14px}
.lcalc .lk-big b{font-size:64px;font-weight:800;letter-spacing:-.04em;line-height:1}.lcalc .lk-big span{font-size:15px;font-weight:700;opacity:.8}
.lcalc .lk-lv{display:inline-block;background:var(--acc);color:var(--acc-ink);border-radius:10px;padding:6px 12px;font-weight:800;font-size:18px}
.lcalc .lk-rw{display:grid;grid-template-columns:90px 1fr 34px;gap:10px;align-items:center;font-size:13.5px;margin:9px 0}.lcalc .lk-rw i{height:6px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden}.lcalc .lk-rw i b{display:block;height:100%;background:var(--acc);border-radius:9px;transition:width .25s}
.lcalc .lk-rw em{font-style:normal;font-weight:800;text-align:right}.lcalc .lk-nt{font-size:12.5px;opacity:.7;margin:12px 0 0}
@media (max-width:760px){.lcalc{grid-template-columns:1fr;gap:12px}.lcalc label{grid-template-columns:82px 1fr 56px;gap:8px}.lcalc .lk-big b{font-size:52px}}
.lq2{display:grid;grid-template-columns:.8fr 1.6fr;gap:28px;max-width:1020px;margin:0 auto;align-items:start}.lq2 .lsh{text-align:left;margin:0}.lq2 .lsh .btn{margin-top:16px;display:inline-flex;gap:8px;align-items:center}.lq2 .lq{max-width:none;margin:0}
@media (max-width:760px){.lq2{grid-template-columns:1fr;gap:16px}.lq2 .lsh{text-align:center}}
@media (prefers-reduced-motion:reduce){.lsk *,.lsk-c *{animation:none!important}}`;
  let added = false;
  const addCss = () => { if (added) return; added = true; const s = document.createElement('style'); s.id = 'lskCss'; s.textContent = css; document.head.appendChild(s) };

  /* the drawn objects, all on the 440×300 stage */
  const head = `<svg class="lk-o" style="top:58px" width="200" height="182" viewBox="0 0 210 190" fill="none" aria-hidden="true"><path d="M30 120V95a75 75 0 0 1 150 0v25" stroke="#e6eef8" stroke-width="13" stroke-linecap="round"/><rect x="12" y="104" width="46" height="74" rx="20" fill="#f4f7fb"/><rect x="22" y="114" width="26" height="54" rx="13" fill="#0f2a4a"/><rect x="152" y="104" width="46" height="74" rx="20" fill="#f4f7fb"/><rect x="162" y="114" width="26" height="54" rx="13" fill="#0f2a4a"/><rect x="186" y="112" width="5" height="58" rx="2.5" fill="#3ddc97"/></svg>`;
  const scr = `<div class="lk-o lsk-scr2" aria-hidden="true"><div class="lk-tb"><span>Part 1 · ROBOT</span><span>57:12</span></div><div><b style="font-size:9px">ROBOT</b><br>A team of engineers in the Netherlands has built a machine that cleans plastic from beaches. The <span class="lk-gp" data-lskg>1</span> looks like a small car and moves slowly along the sand on its own. It uses a <mark>camera</mark> to find pieces of rubbish…</div><div class="lk-qs"><div class="lk-on">1 · robot</div><div>2 · ……</div><div>3 · ……</div><div>4 · ……</div></div></div>`;
  const keys = (a) => a.map(r => `<div>${r.map(k => { const [t, c] = k.split('|'); return `<span class="${c || ''}">${t}</span>` }).join('')}</div>`).join('');
  const kb = `<div class="lk-o lsk-kb" aria-hidden="true">${keys([['Q', 'W|p1', 'E', 'R', 'T', 'Y', 'U|p3', 'I', 'O', 'P'], ['A', 'S|p2', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'enter|m w2'], ['shift|w2', 'Z', 'X', 'C', 'V|p1', 'B', 'N', 'M', '⌫|w2'], ['123|w2', '|sp p2', '.|w2']])}</div>`;
  const mic = `<i class="lsk-ring"></i><i class="lsk-ring b"></i><svg class="lk-o" style="top:56px" width="116" height="194" viewBox="0 0 120 200" fill="none" aria-hidden="true"><rect x="34" y="6" width="52" height="96" rx="26" fill="#e6eef8"/><path d="M40 30h40M40 44h40M40 58h40" stroke="#93a4ba" stroke-width="2"/><rect x="34" y="76" width="52" height="6" fill="#3ddc97"/><path d="M20 70v8a40 40 0 0 0 80 0v-8" stroke="#0f2a4a" stroke-width="7" stroke-linecap="round"/><path d="M60 118v36M38 160h44" stroke="#0f2a4a" stroke-width="7" stroke-linecap="round"/></svg>`;

  const card = (go, name, meta, ds, obj, strip, free) => `<button type="button" class="lsk-c" data-go="${go}" aria-label="${name}">
    <div class="lk-hd"><h3>${name}</h3><span class="lk-mt">${meta}</span></div><p class="lk-ds">${ds}</p>
    <div class="lsk-a" aria-hidden="true"><div class="lsk-s"><div class="lk-w" aria-hidden="true">${name.toUpperCase()}</div>${obj}</div>${strip}</div>
    <div class="lk-ft"><span>${free}</span><span>${T('Start', 'Boshlash')} ${(window.LI || (() => ''))('arrow-right')}</span></div></button>`;

  window.lskHTML = function () {
    addCss();
    const c = C(), I = window.LI || (() => '');
    const tests = (c.reading || 0) + (c.listening || 0) + (c.writing || 0) + (c.speakingMocks || 0);
    const nums = [[tests, T('tests in 4 skills', 'ta test, 4 koʻnikmada')], [c.articles, T('graded articles', 'ta maqola')], [c.grammar, T('grammar lessons', 'ta grammatika darsi')], [c.phrases, T('Speaking phrases', 'ta Speaking iborasi')]].filter(x => x[0]);
    const f3 = T('Tests 1–3 free', '1–3-testlar bepul');
    return `<section class="ls lsk" id="lsk"><div class="lsh"><h2>${T('All four skills with the question types of the exam', 'Toʻrt boʻlim, imtihondagi savol turlari bilan')}</h2><p>${T('The parts, the number of questions and the time are the same as in the exam. The exam is on paper; here you practise on the screen, and the timer and the word counter help you.', 'Partlar, savollar soni va vaqt imtihondagidek. Imtihon qogʻozda oʻtadi, bu yerda esa ekranda mashq qilasiz: taymer va soʻz hisoblagich yordam beradi.')}</p></div>
     <div class="lsk-num">${nums.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
     <div class="lsk-ex"><ul>
       <li><i>${I('timer')}</i><div><b>${T('Real timing', 'Haqiqiy vaqt')}</b>${T('Reading and Writing 60 minutes each; the part closes when time is up.', 'Reading va Writing 60 daqiqadan, vaqt tugasa part yopiladi.')}</div></li>
       <li><i>${I('highlighter')}</i><div><b>${T('Highlight and tap a word', 'Belgilang va soʻzni bosing')}</b>${T('Select text to highlight it; tap any word for its Uzbek meaning.', 'Matnni belgilang, istalgan soʻzni bossangiz oʻzbekcha maʼnosi chiqadi.')}</div></li>
       <li><i>${I('chart-column')}</i><div><b>${T('Score out of 75 at once', 'Darhol 75 lik ball')}</b>${T('Every answer is explained in Uzbek after the test.', 'Testdan keyin har bir javob oʻzbekcha izohlanadi.')}</div></li></ul>
      <div class="lsk-mon" aria-hidden="true"><div class="lsk-scr"><div class="lk-tb"><span>Reading · Part 1</span><span>Test 2</span></div>
        <div><h4>ROBOT</h4>A team of engineers in the Netherlands has built a machine that cleans plastic from beaches. The <span class="lk-gp" data-lskg>1</span> looks like a small car and moves slowly along the sand on its own. <mark>It uses a camera to find pieces of rubbish.</mark> The <span class="lk-gp">2</span> takes a photo every second…</div>
        <div class="lk-qs"><div class="lk-on">1 · robot</div><div>2 · ……</div><div>3 · ……</div><div>4 · ……</div><div>5 · ……</div></div></div>
       <div class="lsk-chip t">Reading<b data-lskt>59:56</b></div>
       <div class="lsk-chip h"><mark>It uses a camera to find pieces of rubbish.</mark><br><em>${I('highlighter')} ${T('Highlight', 'Belgilash')}</em></div>
       <div class="lsk-chip r">${T('Your result', 'Natijangiz')}<b>62 / 75 · B2</b></div></div></div>
     <div class="lsk-g">
      ${card('listening', 'Listening', T('35 questions · 6 parts', '35 savol · 6 qism'), T('Listen with headphones, like in the exam. Answers come with explanations.', 'Quloqchinda tinglang, imtihondagidek. Javoblar izohi bilan.'), head, `<div class="lsk-st"><small><span class="lsk-bars"><i></i><i></i><i></i><i></i></span>Part 1 · Audio</small><p data-lskl>&nbsp;</p></div>`, f3)}
      ${card('reading', 'Reading', T('60 min · 35 questions', '60 daqiqa · 35 savol'), T('Text and questions side by side. Highlight, tap a word for its meaning.', 'Matn va savollar yonma-yon. Belgilang, soʻzni bosib maʼnosini koʻring.'), scr, `<div class="lsk-st"><small>Part 1 · ${T('6 gaps', '6 ta boʻshliq')}</small><p>${T('The answer is in the sentence before the gap.', 'Javob boʻshliqdan oldingi gapda.')}</p></div>`, f3)}
      ${card('writing', 'Writing', T('60 min · 3 tasks', '60 daqiqa · 3 topshiriq'), T('You write letters and an essay and always see the word count. Then feedback.', 'Xat va esse yozasiz, soʻzlar soni koʻrinib turadi. Keyin feedback.'), kb, `<div class="lsk-st"><p style="margin:0">…cities should invest<span class="lsk-cur"></span></p><small>${T('Words', 'Soʻzlar')} <b data-lskw>147</b> / 180–200</small></div>`, f3)}
      ${card('learn', 'Speaking', T('~15 min · 4 parts', '~15 daqiqa · 4 qism'), T('Hear the question, your answer is recorded, then feedback.', 'Savolni eshitasiz, javobingiz yozib olinadi, keyin feedback.'), mic, `<div class="lsk-st"><small><span class="lsk-dot"></span>Part 2 · <b data-lsks>01:30</b></small><p>Describe a place in your town where young people meet.</p></div>`, T('5 topics free', '5 ta mavzu bepul'))}
     </div></section>`;
  };

  window.lskCalcHTML = function () {
    const S = [['l', 'Listening', 35, 24], ['r', 'Reading', 35, 22], ['w', 'Writing', 75, 50], ['s', 'Speaking', 75, 55]];
    return `<section class="ls" id="lcalc"><div class="lsh"><h2>${T('Try it yourself', 'Oʻzingiz sinab koʻring')}</h2><p>${T('Move the sliders: correct answers (of 35) in Listening and Reading, points (of 75) in Writing and Speaking.', 'Slayderlarni suring: Listening va Readingda toʻgʻri javoblar (35 tadan), Writing va Speakingda ball (75 tadan).')}</p></div>
     <div class="lcalc"><div class="card">${S.map(([k, n, mx, v]) => `<label>${n}<input type="range" min="0" max="${mx}" value="${v}" data-lc="${k}" data-mx="${mx}" aria-label="${n}"><output data-lo="${k}"></output></label>`).join('')}
      <button class="pri big" data-go="level" style="width:100%">${T('Find my level free', 'Darajamni bepul aniqlash')} ${(window.LI || (() => ''))('arrow-right')}</button></div>
      <div class="card lk-res"><small>${T('Estimated overall', 'Taxminiy umumiy ball')}</small><div class="lk-big"><div><b data-lc-o>0</b> <span>/ 75</span></div><span class="lk-lv" data-lc-l>B1</span></div>
       ${S.map(([k, n]) => `<div class="lk-rw"><span>${n}</span><i><b data-lb="${k}"></b></i><em data-lv="${k}"></em></div>`).join('')}
       <p class="lk-nt">${T('Estimate: Listening and Reading use the CEFRprep 0–75 curve; the official table is not published.', 'Taxminiy: Listening va Reading CEFRprep 0–75 shkalasida; rasmiy jadval eʼlon qilinmagan.')}</p></div></div></section>`;
  };

  const lvOf = s => s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : T('below B1', 'B1 dan past');
  function calc(root) {
    const R = root.querySelector('#lcalc'); if (!R) return;
    const run = () => {
      const v = {}; R.querySelectorAll('[data-lc]').forEach(i => { const k = i.dataset.lc, raw = +i.value, mx = +i.dataset.mx; v[k] = mx === 35 ? (window.rl75 ? rl75(raw, 35) : Math.round(raw / 35 * 75)) : raw;
        R.querySelector(`[data-lo="${k}"]`).innerHTML = mx === 35 ? `<b>${raw}</b>/35` : `<b>${raw}</b>/75`;
        R.querySelector(`[data-lb="${k}"]`).style.width = (v[k] / 75 * 100) + '%'; R.querySelector(`[data-lv="${k}"]`).textContent = v[k] });
      const o = Math.round((v.l + v.r + v.w + v.s) / 4);
      R.querySelector('[data-lc-o]').textContent = o; R.querySelector('[data-lc-l]').textContent = lvOf(o);
    };
    R.addEventListener('input', run); run();
  }

  /* one ticker for all the little "live" strips; paused off screen, stopped when the landing is gone */
  const LINES = ['Hang on, I\'ll just check with Anna.', 'Yes, how about Tuesday?', 'Just a moment, I\'ll ask Tom.'];
  window.lskInit = function (root) {
    root = root || document; calc(root);
    const S = root.querySelector('#lsk'); if (!S) return;
    /* scale each card's 440×300 stage to the card's width */
    const fit = () => S.querySelectorAll('.lsk-a').forEach(a => a.firstElementChild.style.setProperty('--k', (a.clientWidth / 440).toFixed(4)));
    fit(); if ('ResizeObserver' in window) { const ro = new ResizeObserver(fit); S.querySelectorAll('.lsk-a').forEach(a => ro.observe(a)) } else addEventListener('resize', fit);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const l = S.querySelector('[data-lskl]'); if (l) l.textContent = LINES[0]; return }
    let on = true, n = 0, li = 0, ci = 0, w = 147, t = 90, tt = 3596, g = 0;
    if ('IntersectionObserver' in window) new IntersectionObserver(E => { on = E[0].isIntersecting; S.classList.toggle('off', !on) }).observe(S);
    const q = s => S.querySelectorAll(s);
    const id = setInterval(() => {
      if (!document.body.contains(S)) return clearInterval(id);
      if (!on || document.hidden) return;
      n++;
      const L = LINES[li]; ci++; q('[data-lskl]').forEach(e => e.textContent = L.slice(0, ci) || '\u00a0'); if (ci > L.length + 25) { ci = 0; li = (li + 1) % LINES.length }
      if (n % 15 === 0) { w = w >= 196 ? 147 : w + 1; q('[data-lskw]').forEach(e => e.textContent = w) }
      if (n % 22 === 0) { t = t <= 0 ? 120 : t - 1; tt = tt <= 0 ? 3600 : tt - 1; q('[data-lsks]').forEach(e => e.textContent = '0' + (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0')); q('[data-lskt]').forEach(e => e.textContent = (tt / 60 | 0) + ':' + String(tt % 60).padStart(2, '0')) }
      if (n % 36 === 0) { g ^= 1; q('[data-lskg]').forEach(e => e.textContent = g ? 'robot' : '1') }
    }, 45);
  };
})();
