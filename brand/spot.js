/* CEFRprep spotlight tour (2026-12-26, Islamov: "light one button, dim the rest, show every button once, then the student goes on alone").
   Prep site only. Switch in brand/funnel.js: PREP_FIX.spot (0 = off).
   land  a guest's first visit: the exercise card, the start button, the demo. Starts by itself 1.8 s after the page is ready, and only
         when the visitor has not touched or scrolled anything. A tap outside, or scrolling on, closes it.
   home  a new student's first home page (the same students who get #tyCard, brand/tour.js): the four skills (Reading really opens),
         the menu, Premium, "Men", and last the button of the first step (it opens only when the student presses the button itself).
   The lit element is the real one; everything else is covered. "Keyingisi" and "Oʻtkazib yuborish" are always there. Once per device and
   student: mls_spot {l: 1} (this device), mls_spoth (this student). Yordam has a link that starts it again (window.uxSpot). It never runs over a test, a payment
   page or another window: it lives on the landing, the home page and one stop on the Reading page, and any other route ends it.
   Events: f_spot_l1..3, f_spot_lhit, f_spot_lskip, f_spot_lend, f_spot_h1..9, f_spot_hskip, f_spot_hend. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = n => window.LI ? LI(n) : '', FX = () => !!(window.PREP_FIX && PREP_FIX.spot);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const mem = {}; /* a browser without storage: at least once per page load */
  const once = k => mem[k] || (k === 'l' ? !!(store.get('spot', null) || {}).l : store.get('spoth', '') === (ME() || {}).sid);
  const mark = k => { mem[k] = 1; k === 'l' ? store.set('spot', { l: 1 }) : store.set('spoth', (ME() || {}).sid || 1) };
  const ev = n => { if (window.prepEv) try { prepEv('spot_' + n) } catch (e) { } };
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 8 && r.height > 8 && getComputedStyle(e).visibility !== 'hidden' };
  const find = s => { for (const q of s.split('|')) { const e = [...document.querySelectorAll(q)].find(seen); if (e) return e } return null };

  /* real: a press on the lit element goes through to the page (and ends or moves the tour); otherwise it only means "next" */
  const LAND = () => [
    { q: '.uhq', real: 1, t: T('Start right here', 'Shu yerdan boshlang'), x: T('Press the right answer. You see the result at once, no account needed.', 'Toʻgʻri javobni bosing. Natija darhol chiqadi, akkaunt kerak emas.') },
    { q: '.ph .cta .pri', real: 1, t: T('Or press this button', 'Yoki shu tugmani bosing'), x: T('3 easy tasks, 1 minute. Then 4 short questions and a free account.', '3 ta oson mashq, 1 daqiqa. Keyin 4 ta qisqa savol va bepul akkaunt.') },
    { q: '.lfo [data-go="tur"]', real: 1, t: T('Want to look first?', 'Avval koʻrib chiqmoqchimisiz?'), x: T('Six taps show what the platform does.', 'Platforma nima qilishini olti marta bosib koʻrasiz.') },
  ];
  const HOME = () => [
    { q: '#app [data-go="reading"]', v: 'reading', t: 'Reading', x: T('Press it and see what opens.', 'Bosing, ichida nima borligini koʻrasiz.') },
    { q: '#app [data-go="rpart"]', on: 'reading', t: T('Choose one part', 'Bitta partni tanlaysiz'), x: T('No need to do a whole test. One part takes a few minutes and is scored at once.', 'Butun testni ishlash shart emas. Bitta part bir necha daqiqa, ball darhol chiqadi.') },
    { q: '#app [data-go="listening"]', t: 'Listening', x: T('The same parts, with sound. After the test you can read the recording.', 'Xuddi shunday partlar, faqat audio bilan. Testdan keyin yozuv matnini oʻqiysiz.') },
    { q: '#app [data-go="writing"]', t: 'Writing', x: T('You write an email or an essay and get a score, your mistakes and the reasons.', 'Xat yoki esse yozasiz: ball, xatolaringiz va sababi chiqadi.') },
    { q: '#app [data-go="learn"]', t: 'Speaking', x: T('Exam topics with questions, sample answers and phrases.', 'Imtihon mavzulari: savollar, namuna javoblar va iboralar.') },
    { q: '.tabbar.ptab [data-sheet="ml"]|#hdrNav .dd:not(.ddp) .ddb', t: T('The sections are always here', 'Boʻlimlar doim shu yerda'), x: T('On any page this button opens Reading, Listening, Writing and Speaking.', 'Qaysi sahifada boʻlsangiz ham shu tugma Reading, Listening, Writing va Speakingni ochadi.') },
    { q: '.tabbar.ptab [data-go="premium"]|#hdrNav .npm', t: 'Premium', x: T('More tests and feedback. You do not need it now: start with the free part.', 'Koʻproq test va feedback. Hozir kerak emas, bepul qismdan boshlang.') },
    { q: '.tabbar.ptab [data-sheet="me"]|#hdrNav .pbtn', t: T('Your own page', 'Oʻzingizning sahifangiz'), x: T('Results, settings and help are here.', 'Natijalar, sozlamalar va yordam shu yerda.') },
    { q: '#tyCard .pri|#pdNext .pri', real: 1, t: T('That is all. Now you', 'Tamom. Endi oʻzingiz'), x: T('Press this button every time you come: it always shows the next step.', 'Har safar kirganda shu tugmani bosing: u doim keyingi qadamni koʻrsatadi.') },
  ];

  /* another window is open: the tour never lies over it */
  const other = () => [...document.querySelectorAll('[role="dialog"]:not(.spx),#secO,.rx')].some(seen);
  let R = null; /* the running tour {k, L, i, el, box} */
  const lock = () => { try { sessionStorage.setItem('mls_pop', 'spot') } catch (e) { } }; /* no other automatic window in this session */
  /* the second tap of a double tap on "Oʻtkazib yuborish" must not open what lies under it */
  let shutAt = 0; document.addEventListener('click', e => { if (e.isTrusted && Date.now() - shutAt < 400) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation() } }, true);
  function stop(why) {
    const r = R; if (!r) return; R = null; shutAt = Date.now(); if (r.k === 'l' && r.y9 !== undefined && Math.abs(scrollY - r.y9) < 4) scrollTo(0, 0); clearInterval(r.iv); clearTimeout(r.wt); r.box.remove(); document.body.classList.remove('spoton');
    document.removeEventListener('click', r.clk, true); document.removeEventListener('keydown', r.key, true); removeEventListener('scroll', place); removeEventListener('resize', place);
    if (why) ev(r.k + why);
  }
  function place() {
    if (!R || !R.el) return; const r = R, b = r.el.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight, p = 6;
    if (r.k === 'l' && scrollY > r.y0 + H * .5) return stop('skip'); /* the visitor scrolls on: he is reading, do not hold him */
    const x = Math.max(2, b.left - p), y = b.top - p, w = Math.min(W - 2, b.right + p) - x, h = b.height + p * 2;
    const k = [x, y, w, h, W, H].map(Math.round).join(); if (k === r.pk) return; r.pk = k;
    const set = (e, o) => { for (const n in o) e.style[n] = Math.max(0, o[n]) + 'px' };
    const Q = r.box.querySelectorAll('.spd');
    set(Q[0], { left: 0, top: 0, width: W, height: y }); set(Q[1], { left: 0, top: y + h, width: W, height: H - y - h });
    set(Q[2], { left: 0, top: Math.max(0, y), width: x, height: y < 0 ? h + y : h }); set(Q[3], { left: x + w, top: Math.max(0, y), width: W - x - w, height: y < 0 ? h + y : h });
    const g = r.box.querySelector('.spr'); g.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${Math.min(28, (parseFloat(getComputedStyle(r.el).borderTopLeftRadius) || 8) + p)}px`;
    g.classList.toggle('sm', h < 90 && y > 30);
    const c = r.box.querySelector('.spb'), ch = c.offsetHeight, cw = c.offsetWidth, low = H - (y + h), top = low >= ch + 26 || low >= y ? Math.min(y + h + 16, H - ch - 10) : Math.max(10, y - ch - 16);
    let tp = Math.max(10, top), lf = Math.max(12, Math.min(W - cw - 12, x + w / 2 - cw / 2));
    if (tp < y + h && tp + ch > y) { /* a low screen: beside the lit element when there is room */
      if (W - x - w >= cw + 24) { lf = x + w + 12; tp = Math.max(10, Math.min(H - ch - 10, y)) } else if (x >= cw + 24) { lf = x - cw - 12; tp = Math.max(10, Math.min(H - ch - 10, y)) } else tp = H - ch - 10;
    }
    c.style.top = tp + 'px'; c.style.left = lf + 'px';
  }
  function next() {
    const r = R; if (!r || Date.now() - r.t0 < 350) return; const s = r.L[r.i];
    if (s.v) { r.i++; r.go = s.v; r.el = null; go(s.v); return wait() }
    if (r.i >= r.L.length - 1) { return stop('end') } /* nothing opens by itself: the lit button is pressed by the student */
    r.i++; if (s.on) { r.go = 'home'; r.el = null; go('home') } wait();
  }
  /* wait for the element of the current step (the page may still be loading); a step without its element is passed over */
  function wait(n) {
    const r = R; if (!r) return; n = n || 0; clearTimeout(r.wt); const s = r.L[r.i], e = find(s.q);
    if (e && (!s.on || cv() === s.on)) return show(e);
    r.box.classList.add('w'); if (n === 4) load();
    if (n < (s.on ? 30 : 12)) return void (r.wt = setTimeout(() => wait(n + 1), 130));
    if (r.i >= r.L.length - 1) return stop('end');
    r.i++; if (s.on && cv() !== 'home') { r.go = 'home'; go('home') } wait();
  }
  /* bring the lit element into view (not the fixed menu) */
  function aim(e) {
    let fx = 0; for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') fx = 1;
    if (!fx) { const b = e.getBoundingClientRect(), want = (innerHeight - b.height) * .32; if (b.top < 70 || b.bottom > innerHeight - (innerWidth < 861 ? 96 : 8) || /* the phone menu lies there */ (b.bottom > innerHeight - 200 && b.top < 200)) scrollTo({ top: Math.max(0, scrollY + b.top - want), behavior: 'auto' }) }
  }
  /* a slow page: say so, and leave a way out */
  function load() {
    const r = R, c = r.box.querySelector('.spb'); c.innerHTML = `<p role="status">${T('Opening…', 'Ochilyapti…')}</p><div class="spf"><button type="button" class="sps">${T('Skip', 'Oʻtkazib yuborish')}</button></div>`;
    r.box.classList.add('ld'); c.style.left = Math.max(12, (innerWidth - c.offsetWidth) / 2) + 'px'; c.style.top = innerHeight * .4 + 'px'; c.querySelector('.sps').onclick = () => stop('skip');
  }
  function show(e) {
    const r = R, s = r.L[r.i], last = r.i === r.L.length - 1; r.el = e; r.pk = ''; r.t0 = Date.now(); r.box.classList.remove('w', 'ld'); ev(r.k + (s.n));
    aim(e);
    r.y0 = scrollY; if (r.k === 'l' && scrollY) r.y9 = scrollY; const c = r.box.querySelector('.spb');
    c.innerHTML = `<div class="sph"><span>${r.i + 1} / ${r.L.length}</span></div><div id="spTx"><b>${s.t}</b><p>${s.x}</p></div>
      <div class="spf"><button type="button" class="sps">${T('Skip', 'Oʻtkazib yuborish')}</button><button type="button" class="${s.real && r.k === 'l' ? 'sps' : 'pri'} spn" aria-describedby="spTx">${last ? T('Got it', 'Tushunarli') : T('Next', 'Keyingisi')} ${I('arrow-right')}</button></div>`;
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    c.querySelector('.sps:not(.spn)').onclick = () => stop('skip'); c.querySelector('.spn').onclick = next; c.querySelector('.spn').focus({ preventScroll: true });
    place();
  }
  function start(k, L) {
    if (R || document.querySelector('.spx')) return; L = L.filter((s, i) => { s.n = i + 1; return s.on || find(s.q) }); if (!L.length) return;
    lock(); mark(k);
    const box = document.createElement('div'); box.className = 'spx w'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T('Tour of the platform', 'Platforma bilan tanishuv'));
    box.innerHTML = '<div class="spd"></div><div class="spd"></div><div class="spd"></div><div class="spd"></div><div class="spr"><i>' + I('hand') + '</i></div><div class="spb"></div>';
    document.body.appendChild(box); document.body.classList.add('spoton');
    R = { k, L, i: 0, box, t0: 0, go: '',
      clk: e => { /* a press on the page itself: only the lit element can be hit */
        const r = R; if (!r || !e.isTrusted || box.contains(e.target)) return;
        const s = r.L[r.i]; if (s.real && r.el && r.el.contains(e.target)) { if (s.q === '.uhq' && !e.target.closest('button,a')) return; stop('hit'); shutAt = 0; return }
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (r.el && r.el.contains(e.target)) next();
      },
      key: e => {
        if (e.key === 'Escape') { e.preventDefault(); return stop('skip') }
        if (e.key === 'Tab') { const b = [...box.querySelectorAll('.spb button')]; e.preventDefault(); if (b.length) b[(b.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus() }
      } };
    document.addEventListener('click', R.clk, true); document.addEventListener('keydown', R.key, true); addEventListener('scroll', place, { passive: true }); addEventListener('resize', place);
    let moved = 0; for (const n of ['wheel', 'touchmove']) box.addEventListener(n, () => { moved = 1 }, { passive: true });
    box.querySelectorAll('.spd').forEach(d => d.onclick = () => { if (!R) return; if (R.k === 'l') return stop('skip'); const g = box.querySelector('.spr'); g.classList.remove('hey'); void g.offsetWidth; g.classList.add('hey') });
    R.iv = setInterval(() => { if (!R) return; if (other() || (R.k === 'h' && cv() === 'home' && !document.querySelector('#tyCard,#pdNext'))) return stop('skip'); if (R.el && (!R.el.isConnected || !seen(R.el))) { R.el = null; return wait() }
      if (R.el && R.k === 'h' && Date.now() - R.t0 < 2500 && !moved) aim(R.el); /* the home page still grows after it opens (cards from the server) */
      place() }, 250);
    wait();
  }

  /* ---------- when ---------- */
  let tm = 0, touched = 0; const used = () => { touched = 1 };
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(n => addEventListener(n, used, { capture: true, passive: true }));
  const busy = () => document.hidden || document.querySelector('.rx,#phello,#tgDlg,dialog[open],#hdrNav [aria-expanded="true"]') || other() || (window.prepInTest && prepInTest()) || scrollY > 60;
  const fresh = () => ['qk', 'onb', 'rdbest', 'lsbest', 'lvl', 'yol'].every(k => { const o = store.get(k, null); return !o || !Object.keys(o).length });
  function due() {
    if (R || !FX() || cv() !== 'home' || busy() || (window.isT && isT())) return '';
    if (once(ME() ? 'h' : 'l')) return '';
    if (!ME()) return !touched && performance.now() < 12000 && find('.uhq') && fresh() ? 'l' : ''; /* a slow phone: do not cover a page he already reads */
    return document.querySelector('#tyCard') && !document.querySelector('#tyCard [data-ty="end"]') ? 'h' : '';
  }
  function plan() {
    clearTimeout(tm); let n = 0;
    const t = () => { const k = due(); if (k) return start(k, k === 'l' ? LAND() : HOME()); if (n++ < 6 && cv() === 'home') tm = setTimeout(t, 900) };
    tm = setTimeout(t, ME() ? 900 : 1800);
  }
  window.uxSpot = () => { if (!ME()) { if (cv() !== 'home') go('home'); return setTimeout(() => { if (!R && cv() === 'home') { scrollTo(0, 0); start('l', LAND()) } }, 500) } if (cv() !== 'home') go('home'); setTimeout(() => { if (!R && cv() === 'home') { scrollTo(0, 0); start('h', HOME()) } }, 700) };
  function boot() {
    if (window.onRoute) window.onRoute(() => { const v = cv(); if (R) { if (R.go && v === R.go) R.go = ''; else if (v !== (R.L[R.i].on || 'home')) stop('skip') } if (v === 'home') { touched = 0; plan() } else clearTimeout(tm) }, true);
    plan();
  }
  const st = document.createElement('style');
  st.textContent = `.spx.w.ld .spb{visibility:visible}.spx{position:fixed;inset:0;z-index:9700;pointer-events:none}.spx .spd{position:absolute;pointer-events:auto;touch-action:pan-y}
.spx.w .spr,.spx.w .spb{visibility:hidden}.spx.w .spd:first-child{left:0!important;top:0!important;width:100%!important;height:100%!important;background:rgba(6,16,32,.5)}
.spr{position:absolute;box-shadow:0 0 0 3px var(--acc),0 0 0 200vmax rgba(6,16,32,.72);transition:left .22s ease-out,top .22s ease-out,width .22s ease-out,height .22s ease-out}
.spr:after{content:"";position:absolute;inset:-3px;border-radius:inherit;border:3px solid var(--acc);animation:sppu 1.5s ease-out infinite}
.spr i{position:absolute;right:10px;bottom:-14px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--acc);color:var(--acc-ink,#04140d);animation:sptap 1.5s ease-in-out infinite}.spr i svg{width:20px;height:20px}
.spr.sm i{right:-4px;bottom:auto;top:-22px}
@keyframes sppu{from{transform:scale(1);opacity:.9}to{transform:scale(1.04,1.14);opacity:0}}@keyframes sptap{0%,100%{transform:none}50%{transform:translateY(-6px)}}
.spr.hey{animation:sphey .4s}@keyframes sphey{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.spb{position:absolute;pointer-events:auto;width:min(380px,calc(100vw - 24px));padding:14px 16px 12px;border-radius:20px;background:var(--card);color:var(--ink);box-shadow:0 22px 50px -14px rgba(0,0,0,.6);animation:spin .24s ease-out}
@keyframes spin{from{opacity:0;transform:translateY(8px)}}
.spb .sph{font-size:13px;font-weight:700;color:var(--mut)}.spb b{display:block;font-size:19px;line-height:1.3;margin:2px 0 4px}.spb p{margin:0;font-size:16px;line-height:1.45}
.spf{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px}.spf button{min-height:46px;font-size:16px}.spf .sps{background:none;border:0;box-shadow:none;padding:0 4px;color:var(--mut);text-decoration:underline;text-underline-offset:3px;font-weight:500}
body.spoton #tyBar,body.spoton #gdHint{display:none!important}
@media(prefers-reduced-motion:reduce){.spr,.spr:after,.spr i,.spb,.spr.hey{animation:none;transition:none}}`;
  document.head.appendChild(st);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
