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
    document.querySelectorAll('#app .uempty .ubi:not(.axubi)').forEach(u => { if (!u.dataset.ax) { u.dataset.ax = 1; u.outerHTML = `<span class="ubi axubi">${P('think', 72)}</span>` } });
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
html .rx-top::after{content:"";position:absolute;left:0;bottom:-1px;height:3px;width:100%;transform:scaleX(var(--axp,0));transform-origin:0 50%;background:linear-gradient(90deg,#3ddc97,#7ef3c0 50%,#9b8cff);transition:transform .5s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 12px rgba(61,220,151,.6)}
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
html .rg,html .rsel{border-radius:10px;border-color:color-mix(in srgb,#7c5cff 55%,var(--line))}html .rg:focus,html .rsel:focus{box-shadow:0 0 0 4px rgba(124,92,255,.22);border-color:#7c5cff}
html .rg.ok,html .rsel.ok{border-color:var(--ok)}html .rg.bad,html .rsel.bad{border-color:var(--red)}
html .qn{border-radius:9px;background:linear-gradient(135deg,#7c5cff,#2f6fd6);box-shadow:0 4px 10px -4px rgba(124,92,255,.7)}
html .rx-nav{background:color-mix(in srgb,var(--card) 82%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border-top:1px solid var(--line)}
html.mlite .rx-nav{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--card)}
html .rx-nav button[data-pp]{border-radius:99px;min-width:44px}
html .rx-nav button.a{background:color-mix(in srgb,#3ddc97 22%,var(--card));border-color:color-mix(in srgb,#3ddc97 60%,transparent);color:var(--ink)}
html .rx-nav button.rx-fin{border-radius:99px;background:var(--acc,#3ddc97);color:var(--acc-ink,#062a1b);border:0;box-shadow:0 8px 20px -10px rgba(18,163,107,.9)}
html[data-pt=dark] .rx .rx-nav button.rx-fin{background:var(--acc)!important;color:var(--acc-ink)!important}
html .rx-nav button[data-rp]{border-radius:99px}
html .rx-mt button{border-radius:99px}
.rx-body.axsw>.rx-pane{animation:axsw .38s cubic-bezier(.2,.8,.2,1)}
@keyframes axsw{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
.rx-body.axswL>.rx-pane{animation:axswL .38s cubic-bezier(.2,.8,.2,1)}@keyframes axswL{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
#axCoach{position:fixed;z-index:35;left:12px;bottom:calc(var(--rxnav,64px) + 16px);max-width:min(340px,calc(100vw - 24px));display:flex;align-items:flex-end;gap:8px;pointer-events:none;opacity:0;transform:translateY(14px) scale(.96);transition:opacity .25s,transform .35s cubic-bezier(.2,1.3,.4,1)}
body:not(.rdx-on) #axCoach{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
#axCoach.on{opacity:1;transform:none;pointer-events:auto}
#axCoach .prepi{flex:none;filter:drop-shadow(0 8px 14px rgba(15,42,74,.35))}
#axCoach p{position:relative;margin:0 0 18px;padding:10px 30px 10px 14px;border-radius:16px 16px 16px 4px;background:rgba(255,255,255,.94);color:#0f2a4a;font:600 14.5px/1.4 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 14px 30px -14px rgba(15,42,74,.5);border:1px solid rgba(124,92,255,.25)}
html[data-pt=dark] #axCoach p{background:rgba(20,38,66,.95);color:#e6eef8;border-color:rgba(124,92,255,.4)}
#axCoach button{position:absolute;right:6px;bottom:34px;min-height:32px;width:32px;padding:0;border:0;background:none;color:var(--mut);font-size:12px}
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
@media(max-width:420px){#rxTr .trl,.rx .rx-top>.pill .pnm{display:none}#rxTr{padding:4px 9px;min-width:40px;min-height:40px}}
@media(max-width:400px){.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp])){gap:4px;padding-left:8px;padding-right:8px}.rx .rx-nav:has(>button[data-rq]):not(:has(>[data-rp]))>button[data-rq]{min-width:36px;padding:0 4px}.rx .rx-top{column-gap:4px;padding-left:8px;padding-right:8px}.rx .rx-top>.sp{min-width:0;margin-left:-4px}.rx .rx-top .rx-fs{gap:0;padding:0}.rx .rx-top .rx-fs button{min-width:40px;min-height:40px;padding:2px 4px}.rx .rx-top>.tm{padding:4px 7px;font-size:15px}.rx .rx-top>.tm::before{display:none}.rx .rx-top>#rxClose{padding:4px 9px;min-width:40px;min-height:40px}}
.rx .finS{display:none}@media(max-width:560px){.rx .finL{display:none}.rx .finS{display:inline}}
@media(min-width:821px){.rx .rx-top .lbar{flex-wrap:nowrap;min-width:340px}.rx .rx-top .lbar>:not(.pg){flex:none}.rx .rx-top .lbar .pg{min-width:40px}}@media(min-width:821px) and (max-width:1140px){.rx.lx .rx-top>.pill .pnm{display:none}}
/* 2026-12-22: answers with their text inside the phone picker; the question the keyboard is on */
.rx select.rsel.rslong{width:auto;max-width:min(100%,330px);text-overflow:ellipsis}.rx .rpara .ph select.rsel.rslong{flex:0 1 auto;min-width:92px;max-width:calc(100% - 40px)}.rx .lqrow select.rsel.rslong{width:42%;min-width:0;max-width:42%;flex:none}.rx .lqrow:has(select.rslong){flex-wrap:nowrap}.rx .lqrow:has(select.rslong) .tx{min-width:0}
.rx .kbon{outline:2px solid var(--vio,#7c5cff);outline-offset:3px;border-radius:14px}
.rx .kbh{display:none;font-size:13px;color:var(--mut);margin-left:10px;white-space:nowrap}.rx .kbh kbd{font:700 12px 'Plus Jakarta Sans',system-ui,sans-serif;border:1px solid var(--line);border-bottom-width:2px;border-radius:6px;padding:1px 6px;background:var(--card);color:var(--ink)}
@media(min-width:1100px) and (hover:hover) and (pointer:fine){.rx .kbh{display:inline}}
.tcolh{display:none!important}
.tcolb{display:flex;width:100%;justify-content:center;align-items:center;margin:14px 0 6px;min-height:46px;font-weight:700}.tcolb+.rstat{margin-top:12px}`;

  const s = document.createElement('style'); s.id = 'axcss'; s.textContent = css + phoneCss; document.head.appendChild(s);

  /* ---------- phone + computer convenience (2026-12-22, Islamov) ----------
     1. phone picker: "A · The quickest way to…" instead of a bare "A" (on phones the list is on the other tab)
     2. Enter / the phone keyboard's "next" key goes to the next gap
     3. computer keys in Reading/Listening: A–H answers the current question, ← → changes it, Space plays/pauses the audio
     4. Enter / Esc work in the yes/no windows
     5. the phone screen does not switch off during a test (Reading, Listening, Writing, Speaking) */
  const rx = () => document.querySelector('.rx');
  const E0 = () => { const x = rx(); if (!x || x.classList.contains('wx')) return null; try { return x.classList.contains('lx') ? LS.E : RD.E } catch (e) { return null } };
  const narrow = () => matchMedia('(max-width:820px)').matches;
  let kbQ = 0, kbE = null;
  const qEl = q => { const x = rx(); return x && q ? x.querySelector(`.rx-pane [data-q="${q}"]`) : null };
  const qBox = q => { const e = qEl(q); return e && (e.closest('.rq:not(:has(.rg)), .rpara, .lqrow') || e) };
  const qList = () => [...new Set([...rx().querySelectorAll('.rx-pane [data-q]')].map(e => +e.dataset.q))].sort((a, b) => a - b);

  function comfort() {
    const x = rx(), E = E0(); if (!x || !E || E.rev) return;
    const gaps = [...x.querySelectorAll('input.rg')]; gaps.forEach((g, i) => { g.enterKeyHint = i < gaps.length - 1 ? 'next' : 'done' });
    if (narrow()) {
      const txt = {}; x.querySelectorAll('.rx-pane .rlist li').forEach(li => { const b = li.querySelector('b'), s = li.querySelector('span'); if (!b || !s) return; let t = s.textContent.trim(); if (t.length > 70) t = (/^.{8,60}?[.!?:](?=\s)/.exec(t) || [t.slice(0, 57) + '…'])[0]; txt[b.textContent.trim()] = t });
      if (Object.keys(txt).length) x.querySelectorAll('select.rsel').forEach(s => { [...s.options].forEach(o => { const k = o.value; if (k && txt[k] && o.textContent === k) { o.value = k; o.setAttribute('value', k); o.textContent = k + ' · ' + txt[k] } }); s.classList.add('rslong') });
    } else {
      const l = x.querySelector('.rx-nav .lbl');
      if (l && !x.querySelector('.kbh') && x.querySelectorAll('.rx-nav [data-rq]').length < 16 && x.querySelector('input[type=radio],select.rsel')) {
        const ks = [...x.querySelectorAll('select.rsel option, .rx-pane input[type=radio]')].map(o => o.value).filter(v => /^[A-J]$/.test(v)).sort();
        const kr = `<kbd>A</kbd>–<kbd>${ks[ks.length - 1] || 'C'}</kbd>`, h = document.createElement('span'); h.className = 'kbh';
        h.innerHTML = `${kr} ${T2('answer', 'javob')} · <kbd>←</kbd> <kbd>→</kbd> ${T2('question', 'savol')}${x.classList.contains('lx') ? ` · <kbd>${T2('Space', 'Probel')}</kbd> ▶ / ⏸` : ''}`;
        const f = x.querySelector('.rx-nav .rx-fin'); f ? f.before(h) : x.querySelector('.rx-nav').appendChild(h);
      }
    }
  }
  const wrapR = n => { const o = window[n]; if (typeof o !== 'function' || o.__cf) return; const f = function () { const r = o.apply(this, arguments); try { comfort() } catch (e) { console.warn('comfort', e) } return r }; Object.assign(f, o); f.__cf = 1; window[n] = f };
  const wrapAll = () => { wrapR('rdRender'); wrapR('lsRender') };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', wrapAll) : wrapAll();
  addEventListener('mod', wrapAll);

  const mark = q => { document.querySelectorAll('.rx .kbon').forEach(e => e.classList.remove('kbon')); kbQ = q; const b = qBox(q); if (!b) return; b.classList.add('kbon'); b.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }) };
  /* the question the student last touched is the keyboard's current one */
  ['click', 'focusin'].forEach(t => document.addEventListener(t, e => { const c = e.target.closest && e.target.closest('.rx-pane .rq, .rx-pane .rpara, .rx-pane .lqrow'), d = c && c.querySelector('[data-q]'); if (d) { kbE = E0(); kbQ = +(e.target.dataset && e.target.dataset.q || d.dataset.q); document.querySelectorAll('.rx .kbon').forEach(k => k !== qBox(kbQ) && k.classList.remove('kbon')) } }, true));

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const ask = document.querySelector('.lask, .wask');
    if (ask) { if (e.key === 'Enter' && e.repeat) { e.preventDefault(); return } if (e.key === 'Escape') { e.preventDefault(); ask.querySelector('[data-a="0"], #waN')?.click() } return }
    const x = rx(), E = E0(); if (!x || !E || document.querySelector('.rmod, .lstart')) return;
    const t = e.target, tag = t.tagName, radio = tag === 'INPUT' && t.type === 'radio';
    if (tag === 'INPUT' && t.classList.contains('rg') && e.key === 'Enter' && !E.rev) {
      e.preventDefault(); const g = [...x.querySelectorAll('input.rg')], n = g[g.indexOf(t) + 1]; if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }) } else t.blur(); return;
    }
    const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (kbE !== E) { kbE = E; if (!t.dataset || !t.dataset.q) kbQ = 0 }
    if (tag === 'TEXTAREA' || (tag === 'SELECT' && !(arrow && t.classList.contains('rsel'))) || (tag === 'INPUT' && !radio)) return;
    if (e.key === ' ' && x.classList.contains('lx') && tag !== 'BUTTON' && tag !== 'SUMMARY') { e.preventDefault(); if (!e.repeat) x.querySelector('#lsPP')?.click(); return }
    if (E.rev) return;
    const L = qList(); if (!L.length) return;
    if (arrow) {
      e.preventDefault(); const i = L.indexOf(kbQ); mark(i < 0 ? L[0] : L[Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]); if (radio || tag === 'SELECT') t.blur();
      const g = qEl(kbQ); if (g && g.classList.contains('rg')) g.focus({ preventScroll: true }); return;
    }
    if (e.repeat || !/^[a-j]$/i.test(e.key)) return;
    const k = e.key.toUpperCase(); if (!L.includes(kbQ)) kbQ = L.find(q => !E.ans[q]) || L[0];
    const el = qEl(kbQ); let hit = null;
    if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === k)) { el.value = k; hit = el } }
    else if (el.type === 'radio') { hit = x.querySelector(`.rx-pane input[type=radio][data-q="${kbQ}"][value="${k}"]`); if (hit) hit.checked = true }
    if (!hit) return;
    e.preventDefault(); hit.dispatchEvent(new Event('change', { bubbles: true })); mark(kbQ);
  });

  /* keep the screen on while a test runs (Chrome, Safari 16.4+; older phones ignore it) */
  let wl = null, wlAsk = false;
  function wake() {
    const need = !document.hidden && (document.body.classList.contains('rdx-on') || document.body.classList.contains('inexam'));
    if (need && !wl && !wlAsk && navigator.wakeLock) { wlAsk = true; navigator.wakeLock.request('screen').then(l => { wl = l; l.addEventListener('release', () => { if (wl === l) wl = null }) }).catch(() => { }).then(() => { wlAsk = false; if (wl && !(document.body.classList.contains('rdx-on') || document.body.classList.contains('inexam'))) wake() }) }
    else if (!need && wl) { const l = wl; wl = null; l.release().catch(() => { }) }
  }
  const wakeBoot = () => { new MutationObserver(wake).observe(document.body, { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', wake); wake() };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', wakeBoot) : wakeBoot();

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
