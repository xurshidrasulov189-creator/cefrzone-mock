/* CEFRprep test screens in Aurora + Prepi the coach (2026-12-13, Islamov picked "3 and 4").
   Works on the shared test overlay .rx (Reading, Listening, Writing):
   - top bar: deep navy glass with an aurora glow, a progress line (answered / all) and a ring timer
   - questions as cards, options as tappable rows (chosen = violet), round number buttons
   - a short slide when the part changes (not on every answer)
   Prepi: one short tip when a test opens, "halfway", "5 minutes left", "all answered", review tip;
   streak card and empty pages get Prepi too. Never alert/confirm/prompt. Off: reduced motion = no slide/bob. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const P = (m, s) => (window.prepPrepi ? window.prepPrepi(m, s) : '');
  const ss = { get: k => { try { return sessionStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { sessionStorage.setItem(k, v) } catch (e) { } } };

  /* ---------- Prepi bubble ---------- */
  let bt = 0;
  /* clean test screen (2026-12-15): no Prepi bubble while a test runs (body.rdx-on / body.inexam, brand/prep.js
     prepInTest); only the review tip after the test is finished */
  function say(text, mood, ms, rev) {
    if (!rev && window.prepInTest && prepInTest()) return;
    if (window.prepQuiet && prepQuiet()) return; /* onboarding / level test: no Prepi bubble (brand/prep.js) */
    let b = document.getElementById('axCoach');
    if (!b) { b = document.createElement('div'); b.id = 'axCoach'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); b.addEventListener('click', () => hide()) }
    b.innerHTML = `${P(mood || 'happy', 52)}<p>${text}</p><button type="button" aria-label="${T2('Close', 'Yopish')}">✕</button>`;
    const nv = document.querySelector('.rx .rx-nav'); b.style.bottom = nv ? (nv.offsetHeight + 14) + 'px' : ''; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(bt); bt = setTimeout(hide, ms || 5200);
  }
  function hide() { const b = document.getElementById('axCoach'); if (b) b.classList.remove('on') }

  /* ---------- per test overlay ---------- */
  const kindOf = rx => { const t = (rx.querySelector('.rx-top') || rx).textContent; return /Listening/i.test(t) || rx.querySelector('audio,.lqrow') ? 'l' : /Writing|Task\s?1/i.test(t) || rx.querySelector('.wtask,textarea') ? 'w' : 'r' };
  const secs = s => { const m = /(\d+):(\d\d)/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null };

  function tick(rx) {
    const S = rx._ax || (rx._ax = { max: 0, half: 0, five: 0, all: 0, key: '', open: 0 });
    const top = rx.querySelector('.rx-top'); if (!top) return;
    const rev = !!rx.querySelector('#rxRes');
    /* progress */
    const nb = [...rx.querySelectorAll('.rx-nav button[data-rq]')];
    const done = nb.filter(b => b.classList.contains('a') || b.classList.contains('ok') || b.classList.contains('bad')).length;
    let f = nb.length ? done / nb.length : 0;
    const wc = !nb.length && rx.querySelector('#wxWC'); if (wc) { const m = /(\d+)\s*\/\s*(\d+)/.exec(wc.textContent); if (m && +m[2]) f = Math.min(1, m[1] / m[2]) }
    top.style.setProperty('--axp', (rev ? 1 : f).toFixed(3));
    /* ring timer */
    const tm = top.querySelector('.tm');
    if (tm) { const v = secs(tm.textContent); if (v != null) { if (v > S.max) S.max = v; tm.style.setProperty('--axt', S.max ? (v / S.max).toFixed(3) : 1); if (!rev && S.max >= 600 && v > 0 && v <= 300 && !S.five) { S.five = 1; say(T2('5 minutes left. Don\'t leave any answer empty!', '5 daqiqa qoldi. Hech bir javobni boʻsh qoldirmang!'), 'think') } } }
    /* part change → slide */
    const key = (rx.querySelector('.rx-tabs .on') || {}).textContent + '|' + ((rx.querySelector('.rx-nav') || {}).dataset || {}).cur + '|' + ((top.querySelector('.pill') || {}).textContent || '');
    /* (part-change slide removed 2026-12-15: no decorative motion inside a running test) */
    S.key = key;
    if (rev) { if (!S.rev) { S.rev = 1; say(T2('Tap the red numbers: every mistake has an explanation in Uzbek.', 'Qizil raqamlarni bosing: har bir xatoning oʻzbekcha izohi bor.'), 'think', 6000, 1) } return }
    if (!S.open) {
      S.open = 1; const k = kindOf(rx);
      if (!ss.get('ax_hi_' + k)) {
        ss.set('ax_hi_' + k, 1);
        const M = { r: T2('Hi, I\'m Prepi! Read the question first, then look for the answer in the text.', 'Salom, men Prepi! Avval savolni oʻqing, keyin javobni matndan qidiring.'), l: T2('Hi, I\'m Prepi! Put on headphones and skim the questions before the audio starts.', 'Salom, men Prepi! Quloqchinni taqing va audio boshlanguncha savollarni koʻzdan kechiring.'), w: T2('Hi, I\'m Prepi! Plan for 2 minutes, then write. Watch the word count.', 'Salom, men Prepi! 2 daqiqa reja tuzing, keyin yozing. Soʻz sonini kuzating.') };
        setTimeout(() => say(M[k], 'wave'), 900);
      }
    }
    if (nb.length >= 6 && f >= .5 && !S.half && f < 1) { S.half = 1; say(T2('Great job! You are past halfway.', 'Zoʻr ketyapsiz! Yarmidan oʻtdingiz.'), 'happy', 3800) }
    if (nb.length && f >= 1 && !S.all) { S.all = 1; say(T2('All answered! Check once more, then tap "Finish test".', 'Hammasiga javob berildi! Bir koʻz yugurtirib, «Testni yakunlash»ni bosing.'), 'happy') }
  }

  /* ---------- outside tests: streak + empty pages ---------- */
  function page() {
    const st = document.querySelector('#app .pd-str');
    if (st && !st.querySelector('.prepi') && /[1-9]/.test((st.querySelector('.pdv') || {}).textContent || '')) st.insertAdjacentHTML('beforeend', `<span class="axstp">${P('happy', 46)}</span>`);
    document.querySelectorAll('#app .uempty .ubi').forEach(u => { if (!u.dataset.ax) { u.dataset.ax = 1; u.outerHTML = `<span class="ubi axubi">${P('think', 72)}</span>` } });
  }

  let raf = 0;
  function run() {
    raf = 0; const rx = document.querySelector('.rx');
    if (document.querySelector('.lask')) { hide(); page(); return }
    if (rx) tick(rx);
    else if (window.prepInTest && prepInTest()) hide();
    else if (document.querySelector('.exam .stp')) { if (!ss.get('ax_hi_s')) { ss.set('ax_hi_s', 1); say(T2('Hi, I\'m Prepi! Take a breath, speak clearly and use the whole time.', 'Salom, men Prepi! Chuqur nafas oling, aniq gapiring va butun vaqtdan foydalaning.'), 'wave') } }
    else hide();
    page()
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(run) };
  const boot = () => {
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true });
    document.addEventListener('input', later, true); document.addEventListener('change', later, true);
    later();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();

  /* ---------- styles ---------- */
  const css = `
html .rx{background:radial-gradient(70vmax 40vmax at 100% 0%,rgba(61,220,151,.10),transparent 60%),radial-gradient(60vmax 40vmax at 0% 100%,rgba(124,92,255,.10),transparent 60%),var(--bg)}
html .rx-top{position:relative;background:radial-gradient(420px 120px at 85% -20%,rgba(61,220,151,.28),transparent 70%),radial-gradient(380px 140px at 0% 140%,rgba(124,92,255,.38),transparent 70%),linear-gradient(120deg,#0b1f3a,#14284d);box-shadow:0 10px 30px -18px rgba(8,20,38,.9);border-bottom:1px solid rgba(255,255,255,.08)}
html .rx-top::after{content:"";position:absolute;left:0;bottom:-1px;height:3px;width:calc(var(--axp,0)*100%);background:linear-gradient(90deg,#3ddc97,#7ef3c0 50%,#9b8cff);border-radius:0 3px 3px 0;transition:width .5s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 12px rgba(61,220,151,.6)}
html .rx-top .tm{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:4px 12px 4px 6px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14)}
html .rx-top .tm::before{content:"";width:22px;height:22px;border-radius:50%;flex:none;background:radial-gradient(closest-side,#13284a 62%,transparent 64%),conic-gradient(#3ddc97 calc(var(--axt,1)*1turn),rgba(255,255,255,.16) 0)}
html .rx-top .tm.low{background:rgba(229,72,77,.9);border-color:transparent}html .rx-top .tm.low::before{background:radial-gradient(closest-side,#c23a3f 62%,transparent 64%),conic-gradient(#fff calc(var(--axt,1)*1turn),rgba(255,255,255,.25) 0)}
html .rx-tabs button{border-radius:99px}html .rx-tabs button.on{background:linear-gradient(135deg,#3ddc97,#7ef3c0);border-color:transparent;box-shadow:0 6px 16px -8px rgba(61,220,151,.9)}
html .rx-top button#rxClose,html .rx-top button#rxRes{border-radius:99px;background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.18)}
html .rx-pane+.rx-pane{background:transparent}
html .rx-pane .ins{border-radius:16px;background:color-mix(in srgb,var(--vio,#6d4cff) 8%,var(--card));border:1px solid color-mix(in srgb,var(--vio,#6d4cff) 18%,transparent)}
html .rq{background:var(--card);border-radius:18px;border:1px solid var(--line);box-shadow:0 12px 28px -22px rgba(15,42,74,.45);padding:14px 16px}
html[data-pt=dark] .rq{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1);box-shadow:none}
html .ropt{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:6px 0;transition:border-color .15s,background .15s,transform .12s;background:var(--card)}
html[data-pt=dark] .ropt{background:rgba(255,255,255,.03)}
html .ropt:active{transform:scale(.99)}
html .ropt:has(input:checked){border-color:color-mix(in srgb,#7c5cff 70%,transparent);background:color-mix(in srgb,#7c5cff 11%,var(--card));box-shadow:0 0 0 1px color-mix(in srgb,#7c5cff 35%,transparent)}
html .ropt input{accent-color:#7c5cff}
html .rtf .ropt{border-radius:99px;padding:7px 14px}
html .rg,html .rsel{border-radius:10px;border-color:color-mix(in srgb,#7c5cff 55%,var(--line))}html .rg:focus,html .rsel:focus{outline:none;box-shadow:0 0 0 4px rgba(124,92,255,.22);border-color:#7c5cff}
html .rg.ok,html .rsel.ok{border-color:var(--ok)}html .rg.bad,html .rsel.bad{border-color:var(--red)}
html .qn{border-radius:9px;background:linear-gradient(135deg,#7c5cff,#2f6fd6);box-shadow:0 4px 10px -4px rgba(124,92,255,.7)}
html .rx-nav{background:color-mix(in srgb,var(--card) 82%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border-top:1px solid var(--line)}
html.mlite .rx-nav{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--card)}
html .rx-nav button[data-pp]{border-radius:99px;min-width:44px}
html .rx-nav button.a{background:color-mix(in srgb,#3ddc97 22%,var(--card));border-color:color-mix(in srgb,#3ddc97 60%,transparent);color:var(--ink)}
html .rx-nav button.rx-fin{border-radius:99px;background:linear-gradient(135deg,#12a36b,#3ddc97);border:0;box-shadow:0 8px 20px -10px rgba(18,163,107,.9)}
html .rx-nav button[data-rp]{border-radius:99px}
html .rx-mt button{border-radius:99px}
.rx-body.axsw>.rx-pane{animation:axsw .38s cubic-bezier(.2,.8,.2,1)}
@keyframes axsw{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
.rx-body.axswL>.rx-pane{animation:axswL .38s cubic-bezier(.2,.8,.2,1)}@keyframes axswL{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
#axCoach{position:fixed;z-index:35;left:12px;bottom:calc(var(--rxnav,64px) + 16px);max-width:min(340px,calc(100vw - 24px));display:flex;align-items:flex-end;gap:8px;pointer-events:none;opacity:0;transform:translateY(14px) scale(.96);transition:opacity .25s,transform .35s cubic-bezier(.2,1.3,.4,1)}
body:not(.rdx-on) #axCoach{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
#axCoach.on{opacity:1;transform:none;pointer-events:auto}
#axCoach .prepi{flex:none;filter:drop-shadow(0 8px 14px rgba(15,42,74,.35))}
#axCoach p{position:relative;margin:0 0 18px;padding:10px 30px 10px 14px;border-radius:16px 16px 16px 4px;background:rgba(255,255,255,.94);color:#0f2a4a;font:600 14.5px/1.4 Onest,system-ui,sans-serif;box-shadow:0 14px 30px -14px rgba(15,42,74,.5);border:1px solid rgba(124,92,255,.25)}
html[data-pt=dark] #axCoach p{background:rgba(20,38,66,.95);color:#e6eef8;border-color:rgba(124,92,255,.4)}
#axCoach button{position:absolute;right:6px;bottom:42px;min-height:24px;width:24px;padding:0;border:0;background:none;color:var(--mut);font-size:12px}
#axCoach.on .prepi{animation:axbob 1.6s ease-in-out 2}
@keyframes axbob{50%{transform:translateY(-4px) rotate(-4deg)}}
@media(min-width:821px){#axCoach{left:auto;right:18px}}
.exam .panel{background:radial-gradient(260px 160px at 100% 0%,rgba(61,220,151,.16),transparent 70%),radial-gradient(240px 160px at 0% 100%,rgba(124,92,255,.16),transparent 70%),var(--card);border:1px solid var(--line);box-shadow:0 16px 36px -24px rgba(15,42,74,.5)}
.exam .stp .c.cur{background:linear-gradient(135deg,#3ddc97,#7ef3c0);box-shadow:0 0 0 6px rgba(61,220,151,.18),0 10px 22px -10px rgba(61,220,151,.9)}
.exam .stp .ln.done,.exam .stp .c.done{background:linear-gradient(90deg,#3ddc97,#7c5cff)}
.pd-str{position:relative}.axstp{position:absolute;right:8px;top:6px;pointer-events:none}.axstp .prepi{display:block}
.axubi{background:none!important;border:0!important;box-shadow:none!important;width:auto!important;height:auto!important}
@media(prefers-reduced-motion:reduce){.rx-body.axsw>.rx-pane,.rx-body.axswL>.rx-pane,#axCoach.on .prepi{animation:none}#axCoach{transition:opacity .2s}html .rx-top::after{transition:none}}
`;
  /* ---------- phone fit (2026-12-20, Islamov "tuzat" after the phone usability check) ----------
     1. test top bar on phones: one row (part name · Tarjima icon · timer · ✕) + the Listening player on its own full row
        (was 3 rows / ~170 px on a 360×640 phone; the speed menu wrapped onto its own line)
     2. question numbers + "Finish" in one sideways-scrolling row, Finish always visible (was 2–3 rows); the "Answered: n/N"
        label is hidden there (answered numbers are coloured and the top bar has the progress line)
        - only for Reading/Listening question navs (button[data-rq]); Writing word counts and the mock "Part N →" bar stay as before
        - browsers without :has() simply keep the old layout
     3. Reading gap inputs and A−/A+ get finger-size targets; on ≤420 px the part pill shows only "Part N" and Tarjima only its icon */
  const phoneCss = `
@media(max-width:560px){
.rx .rx-top{row-gap:6px}
.rx .rx-top>.pill{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rx .rx-top .lbar{order:6;flex:1 1 100%;max-width:none;min-width:0;flex-wrap:nowrap;gap:6px;padding:3px 6px}
.rx .rx-top .lbar .pg{min-width:36px}.rx .rx-top .lbar .tt{font-size:13px}
.rx .rx-top .rx-fs button{min-width:40px;min-height:36px}
.rx .rg{min-height:34px;padding:4px 8px;width:132px}
.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp])){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp]))::-webkit-scrollbar{display:none}
.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp]))>*{flex:none}
.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp]))>.lbl{display:none}
.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp]))>.rx-fin{position:sticky;right:0;margin-left:auto;padding:0 12px;font-size:13px;box-shadow:-16px 0 12px -2px var(--card)}
}
@media(max-width:420px){#rxTr .trl,.rx .rx-top>.pill .pnm{display:none}#rxTr{padding:4px 9px}}
.tcolh{display:none!important}
.tcolb{display:flex;width:100%;justify-content:center;align-items:center;margin:14px 0 6px;min-height:46px;font-weight:700}.tcolb+.rstat{margin-top:12px}`;

  const s = document.createElement('style'); s.id = 'axcss'; s.textContent = css + phoneCss; document.head.appendChild(s);

  /* ---------- long test lists on phones (2026-12-20) ----------
     Reading / Listening pages listed all 69 test cards (+ 69 PDF rows): 24–28 screens of scrolling on a phone.
     On phones we show the first 6 (or up to 3 past the last test the student has touched, and this week's free test)
     and one "Show all N tests" button; the choice is kept for the session. Desktop unchanged. Nothing is removed. */
  const phone = () => matchMedia('(max-width:820px)').matches;
  const touched = c => !!c.querySelector('.ok') || /\b\d+\/\d+\b/.test(c.textContent);
  function fold() {
    const app = document.getElementById('app'); if (!app || !phone()) return;
    app.querySelectorAll('.rtests, .rdl').forEach(L => {
      if (L.dataset.fold) return; const kids = [...L.children]; if (kids.length <= 9) return;
      L.dataset.fold = '1';
      const key = 'tcol_' + ((window.__curView && __curView()) || '') + '_' + (L.classList.contains('rdl') ? 'dl' : 't');
      if (ss.get(key)) return;
      let last = -1; kids.forEach((c, i) => { if (touched(c)) last = i });
      const keep = Math.max(6, last + 4);
      let hid = 0; kids.forEach((c, i) => { if (i >= keep && !c.querySelector('.wmp')) { c.classList.add('tcolh'); hid++ } });
      if (!hid) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tcolb';
      b.textContent = T2('Show all ' + kids.length + ' tests', 'Barcha ' + kids.length + ' ta testni koʻrsatish');
      b.onclick = () => { L.querySelectorAll('.tcolh').forEach(c => c.classList.remove('tcolh')); b.remove(); ss.set(key, '1') };
      L.after(b);
    });
  }
  const watch = () => { const app = document.getElementById('app'); if (!app) return; new MutationObserver(fold).observe(app, { childList: true }); fold() };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', watch) : watch();
})();
