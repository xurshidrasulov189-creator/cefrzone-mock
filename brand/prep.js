/* CEFRprep brand layer: logo, theme (light / dark), landing page, student dashboard, mobile tab bar,
   finish celebration and the activity streak. Loaded only when window.SITE==='prep', in <head>, after brand/icons.js.
   Uses the main script's helpers (T, esc, app, go, store, ME, hubCards …) at call time only. */
/* ONE Reading / Listening raw → 0–75 conversion for the whole site (2026-12-13). The official Multilevel table is not
   published (Rasch model) and is non-linear, so this is an estimate: 6 ≈ 20, 13 ≈ 38 (B1), 20 ≈ 51 (B2), 29 ≈ 65 (C1),
   35 = 75, straight lines between. rl75(raw, max = 35): raw correct answers out of max (scaled to 35 first).
   Defined before every section script; window.cz75 (extra.js) is an alias. Speaking teacher-mock to75 is separate. */
window.RL75_PTS = [[0, 0], [6, 20], [13, 38], [20, 51], [29, 65], [35, 75]];
window.rl75 = function (raw, max) {
  max = +max || 35; const P = window.RL75_PTS, r = Math.max(0, Math.min(35, (+raw || 0) / max * 35));
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (r <= b[0]) return Math.round(a[1] + (r - a[0]) / (b[0] - a[0]) * (b[1] - a[1])) }
  return 75;
};
/* Visit events (2026-12-24): brand/admin.js writes the device id and the source tag only after window load, so every event before that
   ("exercise finished", "Premium opened" on slow 3G) was lost. They are written here at once, by the same rules, and prepTrack(view)
   keeps an event in a short queue until rpc() exists. Used by brand/funnel.js, brand/sell.js, premium/premium.js. */
(function () {
  let L; try { L = localStorage } catch (e) { return }
  try {
    if (!L.getItem('mls_dev')) L.setItem('mls_dev', (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 24));
    const q = new URLSearchParams(location.search), clean = x => String(x || '').toLowerCase().replace(/^src_/, '').replace(/[^a-z0-9_-]/g, '').slice(0, 30);
    let th = location.hash + '&' + location.search; try { th += '&' + (sessionStorage.getItem('mls_tgh') || '') } catch (e) { }
    let sp = (th.match(/tgWebAppStartParam=([^&#]+)/) || [])[1] || ''; try { sp = decodeURIComponent(sp) } catch (e) { }
    const u = clean(q.get('utm_source') || q.get('src') || q.get('ref') || sp.replace(/^duel_.*/, 'duel').replace(/^d_[a-f0-9]{10}$/, 'taklif')), tg = /tgWebApp/.test(th);
    let s = L.getItem('mls_src');
    if (u) s = u;
    else if (tg && (!s || s === 'direct')) s = 'tgapp';
    else if (!s) {
      const r = (document.referrer || '').toLowerCase();
      s = !r || r.includes(location.host) ? 'direct' : /instagram|ig\.me/.test(r) ? 'instagram' : /t\.me|telegram/.test(r) ? 'telegram' : /google\./.test(r) ? 'google' : /yandex/.test(r) ? 'yandex' : /facebook|fb\./.test(r) ? 'facebook' : /youtube/.test(r) ? 'youtube' : 'other';
    }
    L.setItem('mls_src', s); if (!L.getItem('mls_src0')) L.setItem('mls_src0', s);
  } catch (e) { }
  const Q = [];
  const ready = () => typeof window.rpc === 'function' && typeof window.cloudOn === 'function';
  function flush() {
    if (!Q.length || !ready()) return; if (!cloudOn()) { Q.length = 0; return }
    Q.splice(0).forEach(a => { try { rpc('track', a).catch(() => { }) } catch (e) { } });
  }
  window.prepTrack = function (view) {
    try {
      const d = L.getItem('mls_dev'); if (!d) return;
      let sid = null; try { sid = (JSON.parse(L.getItem('mls_student') || 'null') || {}).sid || null } catch (e) { }
      if (Q.length < 30) Q.push({ p_dev: d, p_view: String(view).slice(0, 30), p_src: L.getItem('mls_src') || 'direct', p_mob: /Mobi|Android|iPhone/i.test(navigator.userAgent), p_sid: sid });
      flush();
    } catch (e) { }
  };
  document.addEventListener('DOMContentLoaded', () => setTimeout(flush, 0)); addEventListener('load', flush);
})();
/* prepBox(el, label, close): one way to make an overlay a real dialog. Uses prepModal (app.js) when it is there; otherwise the same
   basics: role, name, focus inside, Tab stays inside, Esc closes, focus goes back. Returns the close function to call. */
window.prepBox = function (el, label, close) {
  let off = null, dead = false; const from = document.activeElement;
  const done = () => { if (dead) return; dead = true; try { if (off) off() } catch (e) { } try { close() } catch (e) { } };
  try { if (typeof window.prepModal === 'function') { off = window.prepModal(el, { label, close: done }); return done } } catch (e) { }
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  const F = () => [...el.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter(x => !x.disabled && x.getClientRects().length);
  const key = e => {
    if (!el.isConnected) return off();
    if (e.key === 'Escape') { e.preventDefault(); done(); return }
    if (e.key !== 'Tab') return; const L = F(); if (!L.length) return;
    const i = L.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); L[L.length - 1].focus() } else if (!e.shiftKey && (i < 0 || i === L.length - 1)) { e.preventDefault(); L[0].focus() }
  };
  off = () => { document.removeEventListener('keydown', key); if (from && from.isConnected && from.focus && !(document.activeElement && document.activeElement !== document.body && !el.contains(document.activeElement))) try { from.focus({ preventScroll: true }) } catch (e) { } };
  document.addEventListener('keydown', key);
  setTimeout(() => { const x = F()[0]; if (x && el.isConnected && !el.contains(document.activeElement)) x.focus({ preventScroll: true }) }, 60);
  return done;
};
/* ONE "a test is running" check for the whole site (2026-12-15 simplify): Reading / Listening / Writing overlays
   (level test, check, weekly mock, duel, Writing task all use them) set body.rdx-on; the Speaking exam sets body.inexam. */
window.prepInTest = function () { const c = document.body && document.body.classList; return !!c && (c.contains('rdx-on') || c.contains('inexam')) };
/* ONE automatic pop-up per browser session (2026-12-15, Islamov: "simplify"). Every automatic overlay asks first:
   popGate(kind[, peek]) → true = you may show it now (and the session slot is taken unless peek).
   kinds: hello (welcome), news (slide-in), tip (daily tip), hint (page hint), sell (Premium offer), game (level-up /
   badge / quest card), next (next-step card), unlock (new menu toast). Rules: never during a test; at most one per
   session; on a student's first day only 'hello'; 'news' at most once per 3 days; 'hello' at most once a day and it
   gives way to due news. Taps (user-opened sheets) never ask. */
(function () {
  const SS = 'mls_pop', D1 = 864e5;
  const lg = k => { try { return localStorage.getItem(k) } catch (e) { return null } };
  const ls = (k, v) => { try { localStorage.setItem(k, v) } catch (e) { } };
  const day = () => Math.floor((Date.now() + 5 * 36e5) / D1);
  function firstDay() {
    let f = +lg('mls_first_at') || 0;
    if (!f) {
      const has = k => { const v = lg('mls_' + k); return !!v && v !== '{}' && v !== '[]' && v !== 'null' };
      if (['lvl', 'patt', 'rdbest', 'lsbest', 'wrdone'].some(has)) return false;
      f = Date.now(); ls('mls_first_at', f);
    }
    return Date.now() - f < D1;
  }
  window.popFirstDay = firstDay;
  /* quiet onboarding (2026-12-16): a new student's path is sign-up → level test → result → plan, with NOTHING automatic on top
     (no welcome screen, news, tips, Premium offer, page hints, Prepi cards, "Tabriklaymiz", XP toasts, confetti).
     mls_obflow {at} is set at sign-up (brand/funnel.js) and removed when the student opens any page outside that path
     (the plan page included) or after 2 days. Also quiet for everyone: while the level test runs (its pages only) and for
     10 minutes after it ends, so the result screen is the only "celebration". */
  const OBV = /^(account|level|first|botul|[rl](test|res|part))$/;
  const cvq = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const jg = k => { try { return JSON.parse(lg(k) || 'null') } catch (e) { return null } };
  window.prepQuiet = function () {
    const o = jg('mls_obflow'); if (o && Date.now() - (+o.at || 0) < 2 * D1) return true;
    const R = jg('mls_route'); if (R && R.k === 'level' && R.steps && R.i < R.steps.length && Date.now() - (+R.at || 0) < 7 * D1 && OBV.test(cvq())) return true;
    const L = jg('mls_lvl'); return !!(L && L.at && Date.now() - L.at < 10 * 6e4);
  };
  window.prepObStart = () => ls('mls_obflow', JSON.stringify({ at: Date.now() }));
  window.prepObEnd = () => { try { localStorage.removeItem('mls_obflow') } catch (e) { } };
  if (window.onRoute) window.onRoute(v => { if (lg('mls_obflow') && !OBV.test(String(v || ''))) window.prepObEnd() });
  window.popGate = function (kind, peek) {
    if (window.prepInTest() || window.prepQuiet()) return false;
    let used; try { used = sessionStorage.getItem(SS) } catch (e) { return false }
    if (used) return false;
    const fd = firstDay();
    if (fd && kind !== 'hello') return false;
    if (kind === 'news' && Date.now() - (+lg('mls_pop_news') || 0) < 3 * D1) return false;
    if (kind === 'hello' && !fd) { if (+lg('mls_pop_hello') === day()) return false; try { if (window.newsDue && newsDue()) return false } catch (e) { } }
    if (peek) return true;
    try { sessionStorage.setItem(SS, kind) } catch (e) { return false }
    if (kind === 'news') ls('mls_pop_news', Date.now());
    if (kind === 'hello') ls('mls_pop_hello', day());
    return true;
  };
})();
(function () {
  const $q = s => document.querySelector(s);
  const cv = () => window.__curView ? __curView() : 'home';
  const I = (n, c) => window.LI ? LI(n, c) : '';

  /* ---------- theme: light (default) / dark ---------- */
  /* the admin panel (body.admx, brand/admin.js) keeps its own choice and opens light */
  const adm = () => !!(document.body && document.body.classList.contains('admx')), TK = () => adm() ? 'mls_admtheme' : 'mls_theme';
  const pref = () => { try { return localStorage.getItem(TK()) } catch (e) { return null } };
  const isDark = () => document.documentElement.dataset.pt === 'dark';
  function applyTheme() {
    const d = pref() === 'dark'; // 2026-12-23: light is the default everywhere; dark only when the student chose it (index.html resets old choices once)
    document.documentElement.dataset.pt = d ? 'dark' : 'light';
    const m = $q('meta[name=theme-color]'); if (m) m.content = adm() ? (d ? '#101114' : '#f5f5f7') : d ? '#081426' : '#ffffff';
    if (window.tgPaint) tgPaint();
    const b = document.getElementById('thBtn');
    if (b) { b.innerHTML = I(d ? 'sun' : 'moon'); const l = window.T ? T(d ? 'Light mode' : 'Dark mode', d ? 'Yorugʻ rejim' : 'Qorongʻi rejim') : 'Theme'; b.title = l; b.setAttribute('aria-label', l) }
  }
  applyTheme(); window.prepApplyTheme = applyTheme;
  window.prepToggleTheme = function () {
    const d = !isDark(); try { localStorage.setItem(TK(), d ? 'dark' : 'light') } catch (e) { }
    document.documentElement.classList.add('pt-swap'); applyTheme(); setTimeout(() => document.documentElement.classList.remove('pt-swap'), 400);
  };

  /* ---------- logo ---------- */
  const icon = sz => `<svg viewBox="0 0 120 120" width="${sz}" height="${sz}" aria-hidden="true" style="flex:none"><rect width="120" height="120" rx="30" fill="#0f2a4a"/><path d="M22 92 H44 V70 H66 V48 H80" fill="none" stroke="#3ddc97" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><circle cx="92" cy="31" r="10.5" fill="#fff"/></svg>`;
  window.prepMark = function (sz, full) {
    if (!full) return icon(sz);
    return `<span class="pw" role="img" aria-label="CEFRprep by Xurshidbek Rasulov">${icon(sz)}<span class="pwt"><b style="font-size:${Math.round(sz * .58)}px">CEFR<i>prep</i></b><small>by Xurshidbek Rasulov</small></span></span>`;
  };

  /* ---------- activity days (streak) ---------- */
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5); // Tashkent day number
  const sget = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const sset = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  function touch() { const S = sget('pdays', []), d = DAY(); if (!S.includes(d)) { S.push(d); sset('pdays', S.slice(-200)) } if (window.growTouch) growTouch() }
  function streak() { const S = new Set([...sget('pdays', []), ...sget('frz', [])]); let d = DAY(); const today = S.has(d); if (!today) d--; let n = 0; while (S.has(d)) { n++; d-- } return { n, today } }
  window.prepStreak = streak;
  function hooks() {
    if (hooks.done || typeof store === 'undefined') return; hooks.done = 1;
    const ACT = ['rdbest', 'lsbest', 'wrdone', 'done', 'grDone', 'arDone', 'pcdone', 'srs', 'wrdrill', 'wrbuild'];
    const os = store.set; store.set = function (k, v) { const r = os.apply(store, arguments); if (ACT.includes(k)) touch(); return r };
    const done = {}, wrap = (name, after) => { const o = window[name]; if (typeof o !== 'function' || done[name]) return; done[name] = 1; window[name] = function () { const r = o.apply(this, arguments); try { after.apply(null, arguments) } catch (e) { } return r } };
    const fin = (s, view) => (n, m, p, c, tot) => { sset('plast', { s, t: n, m, p, c, tot, at: Date.now(), view }); setTimeout(() => celebrate(tot ? c / tot : 0, `${s} · ${c}/${tot}`, 1), 450) };
    const all = () => {
    wrap('rdSaveLocal', fin('Reading', 'reading'));
    wrap('lsSaveLocal', fin('Listening', 'listening'));
    wrap('wrMarkDone', (n, m, k, s, lv) => { sset('plast', { s: 'Writing', t: n, m, sc: s, lv, at: Date.now(), view: 'writing' }); if (lv) sset('plv', lv); setTimeout(() => celebrate(1, 'Writing' + (lv ? ' · ' + lv : '')), 450) });
    };
    all(); addEventListener('mod', all); /* listening.js / writing.js load on demand */
    if (typeof window.logAct === 'function') { const o = window.logAct; window.logAct = function () { touch(); return o.apply(this, arguments) } }
  }

  /* ---------- "a test is running": no toasts, confetti or popups then (2026-12-14 review) ----------
     prepInTest(): a Reading / Listening test screen (.rx, body.rdx-on) or an exam (body.inexam).
     prepLvlMid(): the 3-part level test is started but not finished (route in brand/ux.js); on its test / result
     pages the student is still "inside" the level test. prepLater(fn): run fn now, or once the test has ended. */
  const lvlMid = () => { const R = sget('route', null); return !!(R && R.k === 'level' && R.steps && R.i < R.steps.length && Date.now() - (R.at || 0) < 7 * 864e5) };
  window.prepLvlMid = lvlMid;
  window.prepInTest = () => { const b = document.body.classList; return b.contains('inexam') || b.contains('rdx-on') || !!document.querySelector('#app .rx') || (lvlMid() && /^[rl](test|res)$/.test(cv())) };
  const later = []; let laterT = 0;
  function flushLater() { if (window.prepInTest()) { if (!laterT) laterT = setTimeout(() => { laterT = 0; flushLater() }, 1000); return } const L = later.splice(0); L.forEach(f => { try { f() } catch (e) { } }) }
  window.prepLater = function (f) { if (!window.prepInTest()) return f(); if (later.length < 6) later.push(f); flushLater() };

  /* ---------- small celebration when a test is finished ---------- */
  /* onPage = the result page itself is open: it already shows the score and the words, so only a short confetti (2026-12-24: one celebration per result) */
  function celebrate(r, label, onPage) {
    if (window.prepQuiet && window.prepQuiet()) return; /* onboarding / level test: the result screen is the only celebration */
    if (window.prepInTest()) { if (lvlMid() && /^[rl](test|res)$/.test(cv())) return; return window.prepLater(() => celebrate(r, label, onPage)) } /* between level-test parts: the progress banner is enough */
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!onPage) {
    const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
    const hi = /Welcome|Account created|Xush kelibsiz|Akkaunt yaratildi/.test(String(label || ''));
    const msg = hi ? T('Welcome!', 'Xush kelibsiz!') : r >= .8 ? T('Excellent result!', 'Ajoyib natija!') : r >= .5 ? T('Well done!', 'Barakalla!') : T('Test finished. Check your mistakes below.', 'Test tugadi. Xatolaringizni koʻrib chiqing.');
    t.innerHTML = `<span class="pti">${I(r >= .5 ? 'party-popper' : 'target')}</span><span><b>${msg}</b><small>${esc(label || '')}</small></span>`;
    document.querySelectorAll('.ptoast').forEach(x => x.remove());
    t.onclick = () => t.remove();
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
    }
    if (calm || r < .6 || document.documentElement.classList.contains('mlite')) return;
    const box = document.createElement('div'); box.className = 'pconf'; box.setAttribute('aria-hidden', 'true');
    const C = ['#3ddc97', '#0f2a4a', '#2f6fd6', '#f5b700', '#14a39a', '#ff7a59'];
    for (let i = 0; i < 28; i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${C[i % C.length]};animation-delay:${Math.random() * .25}s;animation-duration:${1 + Math.random() * .35}s;--x:${(Math.random() - .5) * 160}px;--r:${(Math.random() * 720 - 360) | 0}deg;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px`; box.appendChild(p) }
    document.body.appendChild(box); setTimeout(() => box.remove(), 1700);
  }
  window.prepCelebrate = celebrate;
  /* a toast never follows the student to another page or test */
  window.onRoute(function () { document.querySelectorAll('.ptoast,.pconf').forEach(x => x.remove()); if (later.length) setTimeout(flushLater, 400) });

  /* ---------- small helpers ---------- */
  const som = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' soʻm';
  const ago = at => { const d = DAY() - Math.floor((at + 5 * 36e5) / 864e5); return d <= 0 ? T('today', 'bugun') : d === 1 ? T('yesterday', 'kecha') : T(d + ' days ago', d + ' kun oldin') };
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]);
  const sec = (head, sub, body, cls) => `<section class="ls ${cls || ''}"><div class="lsh"><h2>${head}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${body}</section>`;
  const SK = { reading: ['book-open', '#2f6fd6'], listening: ['headphones', '#14a39a'], writing: ['pen-line', '#e0702e'], speaking: ['mic', '#9b4fc4'], grammar: ['ruler', '#5b8def'], vocabulary: ['a-large-small', '#0f8a5f'], mock: ['star', '#f5b700'], review: ['repeat', '#5b6b80'] };

  /* the online course on the landing page (Islamov 2026-12-29); its own page is brand/course.js, the prices come from there */
  const courseBand = () => `<section class="ls lcrs"><div class="lcb rv"><div><span class="lce">${I('graduation-cap')} Online course</span><h2>${T('24 lessons, one clear way', '24 ta dars, bitta aniq yoʻl')}</h2><p>${T('Recorded lessons for Listening, Reading, Writing and Speaking. After each one: exercises, a practice video and homework.', 'Listening, Reading, Writing va Speaking boʻyicha yozib olingan darslar. Har biridan keyin mashq, practice video va uyga vazifa.')}</p><button type="button" class="pri big" data-go="course">${T('See the plans', 'Tariflarni koʻrish')} ${I('arrow-right')}</button></div>
    <ol>${[['circle-play', T('Lesson video', 'Dars videosi')], ['list-checks', T('Exercises', 'Mashqlar')], ['clapperboard', 'Practice video'], ['notebook-pen', T('Homework', 'Uyga vazifa')]].map(([ic, t]) => `<li><span>${I(ic)}</span><b>${t}</b></li>`).join('')}<li class="nx"><span>${I('lock')}</span><b>${T('The next lesson opens', 'Keyingi dars ochiladi')}</b></li></ol></div></section>`;
  /* "Online courses" apart from the menu, at the right edge of the landing page (Islamov picked variant B, 2026-12-29) */
  const courseTab = () => `<button type="button" class="octab" id="ocTab" data-go="course" aria-label="Online courses: ${T('24 recorded lessons, coming soon', '24 ta yozib olingan dars, tez orada')}"><span class="oci">${I('graduation-cap')}</span><span class="oct"><b>Online courses</b><small>${T('24 recorded lessons', '24 ta yozib olingan dars')}</small></span><span class="ocn">${T('Coming soon', 'Tez orada')}</span></button>`;
  addEventListener('scroll', () => { const e = document.getElementById('ocTab'); if (e) e.classList.toggle('ocsm', scrollY > 420) }, { passive: true });
  /* ---------- landing page (not logged in) ---------- */
  function landing() {
    const C = window.COUNTS || {};
    const st = [[C.reading, 'Reading', 'reading', 'book-open'], [C.listening, 'Listening', 'listening', 'headphones'], [C.writing, 'Writing', 'writing', 'pen-line'], [C.speakingMocks, 'Speaking mock', 'pmock', 'mic']];
    /* the three things only CEFRprep does, each with a tiny picture of the screen */
    const mapArt = `<div class="lsa lsa-map">${[['P1', 88, '#12a36b'], ['P2', 72, '#f5b700'], ['P3', 34, '#e5484d'], ['P4', 61, '#f5b700'], ['P5', 80, '#12a36b']].map(([p, v, c]) => `<div><span>${p}</span><i><b style="width:${v}%;background:${c}"></b></i><em>${v}%</em></div>`).join('')}<small>${I('target')} ${T('Part 3 costs you ~8 points', 'Part 3 sizdan taxminan 8 ball olyapti')}</small></div>`;
    const bookArt = `<div class="lsa lsa-book"><span class="tg">Reading · Part 3</span><p>${T('Paragraph C: which heading fits?', 'C paragraf: qaysi sarlavha mos?')}</p><div><s>F</s>${I('arrow-right')}<b>D</b></div><small>${T('Comes back in 3 days', '3 kundan keyin qaytadi')}</small></div>`;
    const dayArt = `<div class="lsa lsa-day">${[[1, T('5 old mistakes', '5 ta eski xato'), 1], [2, 'Listening · Part 5', 1], [3, T('5 words', '5 ta soʻz'), 0]].map(([n, t, ok]) => `<div class="${ok ? 'ok' : ''}"><i>${ok ? I('check') : n}</i>${t}</div>`).join('')}</div>`;
    const SIG = [
      [mapArt, T('Level map', 'Daraja xaritasi'), T('Every part of Reading and Listening on one screen: how you do and how many points each part costs you. You know exactly what to fix first.', 'Reading va Listeningning har bir parti bitta ekranda: qanday ishlayapsiz va har bir part sizdan necha ball olyapti. Avval nimani tuzatishni aniq bilasiz.')],
      [bookArt, T('Mistake book', 'Xato daftari'), T('Every wrong answer is saved with its explanation in Uzbek and asked again 1, 3 and 7 days later, until you get it right.', 'Har bir xato oʻzbekcha izohi bilan saqlanadi va 1, 3, 7 kundan keyin qayta soʻraladi, toʻgʻri javob bermaguningizcha.')],
      [dayArt, T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), T('One button a day: your old mistakes, your weakest part and new words. The Telegram bot sends you one short task in the morning and one in the evening.', 'Kuniga bitta tugma: eski xatolar, eng zaif part va yangi soʻzlar. Telegram bot ertalab va kechqurun bittadan qisqa vazifa yuboradi.')],
    ];
    const H = [
      ['zap', T('Do a 1-minute exercise', '1 daqiqalik mashqni ishlang'), T('3 short questions right here, no sign-up needed.', 'Shu yerning oʻzida 3 ta qisqa savol, roʻyxatdan oʻtish shart emas.')],
      ['log-in', T('Sign up free', 'Bepul roʻyxatdan oʻting'), T('Phone number, your name and a password. No card needed.', 'Telefon raqam, ism va parol. Karta kerak emas.')],
      ['flag', T('Find your level, then 20 minutes a day', 'Darajangizni aniqlang, keyin har kuni 20 daqiqa'), T('The level test shows your estimated 0–75 score; Today\'s 20 minutes fixes the weakest parts.', 'Daraja testi taxminiy 0–75 ballingizni koʻrsatadi, «Bugungi 20 daqiqa» esa eng zaif partlarni tuzatadi.')],
    ];
    const dd = p => +(p && (p.d || p.m * 30)) || 0, len = p => { const d = dd(p); return d % 30 ? d + ' ' + T('days', 'kun') : d / 30 + ' ' + T(d === 30 ? 'month' : 'months', 'oy') };
    const P = (window.PM && PM.cfg && PM.cfg.plans || []).filter(p => p && dd(p) > 0 && p.price > 0).sort((a, b) => dd(a) - dd(b));
    const plans = typeof pmPlans === 'function' ? pmPlans() : P.length ? P : [{ d: 10, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
    const free = [T('A full Reading and a full Listening mock every week', 'Har hafta 1 ta toʻliq Reading va 1 ta toʻliq Listening mock'), T('Level test, My level, Review (mistakes and words), Today\'s 20 minutes', 'Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa'), T('3 Reading and 3 Listening tests', '3 ta Reading va 3 ta Listening test'), T('3 Writing checks with feedback', '3 ta Writing tekshiruvi, feedback bilan'), T('5 Speaking practice topics', '5 ta Speaking mashq mavzusi'), T('9 grammar lessons and 15 articles', '9 ta grammatika darsi va 15 ta maqola')];
    const prem = [T('20 tests in every section, up to all 70 (by plan)', 'Har boʻlimda 20 tadan 70 tagacha test (tarifga qarab)'), T('Full mocks with timing', 'Vaqtli toʻliq mocklar'), T('Speaking topics (20 or 30, by plan), sample answers, idioms', 'Speaking mavzulari (20 yoki 30 ta, tarifga qarab), namuna javoblar, iboralar'), T('Personal monthly plan + Telegram bot', 'Shaxsiy oylik reja + Telegram bot'), T('Review of your words, chart of your results, questions about your feedback', 'Soʻzlaringizni takrorlash, natijalar grafigi va feedback ustidan savol berish')];
    const li = (a, ok) => a.map(x => `<li>${I(ok ? 'circle-check' : 'check')}<span>${x}</span></li>`).join('');
    const one = plans.find(p => dd(p) === 30);
    /* what each price opens, one line per plan (2026-12-24); the numbers come from the server tiers when they are loaded */
    const tr = typeof pmTiers === 'function' && pmTiers() || { 1: { test: 20, fb: 1 }, 2: { test: 50, fb: 3 } }, all = (window.COUNTS || {}).reading || 70;
    const pl3 = plans.map(p => { const d = dd(p), n = d < 30 ? 1 : d < 90 ? 2 : 3, c = tr[n] || {}, cut = c.test && c.test < all; return `<div><b>${['Standard', 'Pro', 'Max'][n - 1]} · ${len(p)} · ${p.sale ? `<s>${som(p.was)}</s> ${som(p.price)} <span class="pmdisc">−${pmOff(p)}%</span>` : som(p.price)}</b><small>${n < 3 && cut ? T(`${c.test} tests in every section, feedback ${c.fb || 1} a day`, `har boʻlimdan ${c.test} ta test, kuniga ${c.fb || 1} ta feedback`) : T(`all ${all} tests in every section, up to 10 feedbacks a day`, `har boʻlimda ${all} ta testning hammasi, kuniga 10 tagacha feedback`)}</small></div>` }).join('');
    const Q = [
      [T('Is it free?', 'Bepulmi?'), T('Yes. The level test, My level, Review (mistakes and words), Today\'s 20 minutes and part of every section are free forever. Premium opens more tests, full mocks and a personal day-by-day plan; how many depends on the plan.', 'Ha. Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa va har bir boʻlimning bir qismi doim bepul. Premium koʻproq test, toʻliq mocklar va kunma-kun shaxsiy rejani ochadi, soni tarifga bogʻliq.')],
      [T('Does it work on a phone?', 'Telefonda ishlaydimi?'), T('Yes. It opens in any browser and inside Telegram; there is a menu at the bottom on phones.', 'Ha. Istalgan brauzerda va Telegram ichida ochiladi, telefonda pastki menyu bor.')],
      [T('Which exam is it for?', 'Qaysi imtihon uchun?'), T('The Multilevel (CEFR) exam in Uzbekistan: Reading, Listening, Writing and Speaking, levels B1 to C1.', 'Oʻzbekistondagi Multilevel (CEFR) imtihoni uchun: Reading, Listening, Writing va Speaking, B1 dan C1 gacha.')],
      [T('Is this the official exam?', 'Bu rasmiy imtihonmi?'), T('No. The parts, the number of questions and the timing are the same, the scores are estimates. The official exam is on paper and only the state gives the certificate.', 'Yoʻq. Partlar, savollar soni va vaqt bir xil, ballar taxminiy. Rasmiy imtihon qogʻozda oʻtadi va sertifikatni faqat davlat beradi.')],
      [T('How do I buy Premium?', 'Premiumni qanday olaman?'), T('Choose a plan, send the sum to the card with Click, Payme or your bank app and send a photo of the receipt. Your card is not linked to the site and nothing is charged by itself. When the time ends, your results are kept and the free part stays open.', 'Tarifni tanlaysiz, summani kartaga Click, Payme yoki bank ilovasidan oʻtkazasiz va chek rasmini yuborasiz. Kartangiz saytga ulanmaydi, pul oʻzi yechilmaydi. Muddat tugasa, natijalaringiz saqlanadi va bepul qism ochiq qoladi.')],
    ];
    const chips = [T('Real exam format', 'Haqiqiy imtihon formati'), T('Explanations in Uzbek', 'Oʻzbekcha izohlar'), T('Writing feedback', 'Writing feedback'), T('Telegram reminders', 'Telegram eslatmalar'), T('Works in Telegram', 'Telegram ichida ishlaydi')];
    /* a parent who opened the link the student sent (?src=ota, brand/boost.js) */
    const ota = /[?&]src=ota\b/.test(location.search) ? `<div class="lota">${I('graduation-cap')}<span><b>${T('Your child is preparing for Multilevel here', 'Farzandingiz shu yerda Multilevelga tayyorlanmoqda')}</b><small>${T('Tests, checked Writing and a daily plan. See the plans and what each one opens.', 'Testlar, tekshirilgan Writing va kunlik reja. Tariflarni va har biri nimani ochishini koʻring.')}</small></span><button type="button" data-go="premium">${T('See the prices', 'Narxlarni koʻrish')}</button></div>` : '';
    const hq = !ota && window.uxHero ? uxHero() : '', fo = hq && window.PREP_FIX && PREP_FIX.focus;
    app.innerHTML = `${ota}<section class="ph${hq ? ' hq' : ''}"><div class="in"><div>
      <span class="eyb"><i></i>${T('Multilevel / CEFR preparation', 'Multilevel / CEFR tayyorgarlik')}</span>
      <h1>${T('Prepare for Multilevel <span>anywhere</span>. At home, on the way, on your phone.', 'Multilevelga <span>istalgan joyda</span> tayyorlaning. Uyda, yoʻlda, telefoningizda.')}</h1>
      ${hq}<p class="lead">${T('A free level test, a map of every exam part and a daily plan that fixes the weakest one. Explained in Uzbek.', 'Bepul daraja testi, har bir part boʻyicha xarita va eng zaif joyni tuzatadigan kunlik reja. Hammasi oʻzbekcha izohlar bilan.')}</p>
      <div class="cta"><button class="pri big" data-go="welcome">${T('Start free · 1 minute', 'Bepul boshlash · 1 daqiqa')} ${I('arrow-right')}</button>${fo ? '' : `<button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button>`}</div><div class="oca">${courseTab()}</div>
      ${fo ? `<p class="lsub lfo">${window.uxTour ? uxTour() : ''}<a href="#" id="hLog">${T('I have an account', 'Akkauntim bor')}</a></p>` : ''}<p class="lsub"><span>${I('shield-check')} ${T('No card needed', 'Karta kerak emas')}</span> <a href="#" data-go="demo">${T('15-second Speaking demo', '15 soniyalik Speaking demo')} →</a></p>
      ${window.SITE === 'prep' && typeof cloudOn === 'function' && cloudOn() ? '<div class="prslot" id="prSlot"></div>' : ''}
      <div class="stats">${st.map(([n, l, g, ic]) => `<button type="button" data-go="${g}">${I(ic)}<b>${n}</b><span>${l}</span></button>`).join('')}</div>
     </div><div class="art hart pcw"><div id="pcert"><div class="pcf"><img src="brand/cert-hero.webp?v=1" width="527" height="738" alt="${T('A real Multilevel certificate: level C1, overall score 67', 'Haqiqiy Multilevel sertifikati: C1 daraja, umumiy ball 67')}" decoding="async"></div></div></div></div></section>
     <section class="pwm" id="pwm"><h2 class="pwmt"><span id="pwmT">CEFRprep</span></h2><div class="pwml" id="pwmL" hidden><i></i>${T('Live on CEFRprep', 'CEFRprepda jonli')}</div><div id="pwmN"></div></section>
     ${window.lskHTML ? lskHTML() : ''}
     ${courseBand()}
     ${sec(T('How CEFRprep helps you', 'CEFRprep nimasi bilan yordam beradi'), T('Not another pile of tests: a clear route from your first test to your target.', 'Yana bir test toʻplami emas: birinchi testdan maqsadingizgacha aniq yoʻl.'), `<div class="lsig">${SIG.map(([art, b, sx]) => `<div class="card rv">${art}<b>${b}</b><span>${sx}</span></div>`).join('')}</div><div class="lchips">${chips.map(c => `<span>${I('check')}${c}</span>`).join('')}</div><p style="text-align:center;margin:18px 0 0"><button class="big" data-go="wsample">${I('pen-line')} ${T('See a full Writing feedback sample', 'Toʻliq Writing feedback namunasini koʻrish')}</button></p>`)}
     ${sec(T('How it works', 'Qanday ishlaydi'), '', `<ol class="lhow">${H.map(([n, b, sx], i) => `<li class="rv"><span class="hn">${i + 1}</span><span class="fi">${I(n)}</span><b>${b}</b><span>${sx}</span></li>`).join('')}</ol><div style="text-align:center;margin-top:22px"><button class="pri big" data-go="welcome">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></div>`)}
     ${window.lskCalcHTML ? lskCalcHTML() : ''}
     ${sec(T('Prices', 'Narxlar'), T('Start free. Go Premium when you are ready.', 'Bepul boshlang. Tayyor boʻlganingizda Premiumga oʻting.'), `<div class="lp">
       <div class="card rv"><span class="ptag">${T('Free', 'Bepul')}</span><div class="ppr">0 <small>soʻm</small></div><p class="note">${T('Always free, no card needed.', 'Doim bepul, karta kerak emas.')}</p><ul>${li(free)}</ul><button class="big" data-go="welcome">${T('Start free', 'Bepul boshlash')}</button></div>
       <div class="card rv pprem"><span class="ptag">${I('star')} Premium</span><div class="ppr">${som(one ? one.price : plans[0].price)} <small>/ ${T('month', 'oy')}</small></div>${one && one.sale ? `<p class="note"><b>${T(`New Year sale: only ${pmLast(pmSale().to)}`, `Yangi yil chegirmasi: faqat ${pmLast(pmSale().to)} kuni`)}</b></p>` : ''}<div class="lpl">${pl3}</div><ul>${li(prem, 1)}</ul><button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button></div>
     </div>`)}
     <section class="ls"><div class="lq2"><div class="lsh"><h2>${T('Questions', 'Savollar')}</h2><p>${T('Your question is not here? Write to us in Telegram.', 'Savolingiz bu yerda yoʻqmi? Telegramda yozing.')}</p><a class="btn" href="https://t.me/xurshidvdv" target="_blank" rel="noopener">${I('send')} @xurshidvdv</a></div><div class="lq">${Q.map(([q, a]) => `<details class="card"><summary>${q}${I('chevron-right')}</summary><p>${a}</p></details>`).join('')}</div></div></section>
     <section class="lcta"><div><h2>${T('Your next level starts today.', 'Keyingi darajangiz bugundan boshlanadi.')}</h2><p>${T('A 1-minute exercise first, then a free sign-up.', 'Avval 1 daqiqalik mashq, keyin bepul roʻyxatdan oʻtish.')}</p></div><button class="pri big" data-go="welcome">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></section>`;
    { const h = $q('#hLog'); if (h) h.onclick = e => { e.preventDefault(); store.set('authMode', 'in'); go('account') } }
    reveal();
    if (window.lskInit) try { lskInit(app) } catch (e) { console.warn(e) }
    if (window.prepLandingAfter) try { prepLandingAfter() } catch (e) { console.warn(e) }
    if (!P.length && typeof pmState === 'function' && typeof cloudOn === 'function' && cloudOn()) within(pmState(), 5000).then(() => { if (cv() === 'home' && !ME() && PM.cfg && (PM.cfg.plans || []).length) landing() });
  }

  const dateLbl = () => { const d = new Date(Date.now() + 5 * 36e5), wd = d.getUTCDay(), m = d.getUTCMonth(), n = d.getUTCDate();
    if (LANG() !== 'uz') return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd] + ', ' + n + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
    return ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'][wd] + ', ' + n + '-' + ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][m] };
  /* ---------- dashboard (logged in) = "Bugun", simplified 2026-12-15 (Islamov: 2-week "simplify" period) ----------
     Phone, top to bottom: greeting line (date, name, exam-date chip from grow.js); ONE card with the only .pri button
     (home v5, Islamov 2026-12-29: the tiles and the homework banner are gone; level, streak, weekly mock and ranking are in the menus,
     homework is a small button beside the greeting; the course has its own card)
     "Bugungi 20 daqiqani boshlash" (no level yet → level test; a level check half done → continue it; Today done →
     the next useful step: unfinished test → Hafta mocki → next quest); then at most 3 compact tiles: Darajam (+ the
     2-week check when due), streak + XP/stage/quests (game.js fills #pdXp), Hafta mocki (week.js fills #pdWeek);
     centre-group students keep the "Uyga vazifa" banner from hw/hw.js (placed before #pdSlot); a Premium card only when it ends in ≤5 days / just ended
     (sell.js, at #pdSlot); then the section groups Multilevel and Mashq (#pdLinks).
     Moved off home: daily quests + chest + Prepi pet → Yutuqlar page; free-part meter → Premium page; live counts,
     Premium plan card and the Premium banner removed (plan: Men → Mening rejam; Premium: header pill + Men sheet). */
  const DAYMS = 864e5;
  /* the same test was finished after its answers were last touched (here or on another device): it no longer waits.
     rdbest/lsbest keep the date of the BEST try only, so the list of all tries (patt) is read too */
  const DONE_K = { rdcur: 'rdbest', lscur: 'lsbest', wrcur: 'wrdone' };
  function doneAfter(st, key, at) {
    const b = (sget(DONE_K[st], {}) || {})[key]; if (b && +b.at > at) return true; if (st === 'wrcur') return false;
    const [n, m, p] = String(key).split(':'), s = st === 'rdcur' ? 'r' : 'l', L = sget('patt', []);
    return Array.isArray(L) && L.some(a => a && a.s === s && String(a.t) === n && a.m === m && +a.at > at && (m !== 'part' || (a.P && a.P[p])));
  }
  function resumeTest() {
    let best = null;
    const add = (x, st, c) => { x.st = st; x.c = c; if (!best || x.at > best.at) best = x }, sid = (window.ME && ME() || {}).sid || '';
    /* the unfinished tests kept by reading.js (cpCurSet): the last one, older ones in .o; .s = whose, .at = last change */
    const all = k => { const c = sget(k, null); return c && typeof c === 'object' ? [c].concat(Array.isArray(c.o) ? c.o : []).filter(y => y && y.start && (!y.s || y.s === sid) && y.ans && Object.values(y.ans).some(v => String(v == null ? '' : v).trim())) : [] };
    const old = y => Date.now() - (y.at || y.start) > 3 * DAYMS; /* a mock past its time opens too: reading.js / writing.js keep the answers */
    [['rdcur', 'rtest', 'Reading', 'book-open'], ['lscur', 'ltest', 'Listening', 'headphones']].forEach(([k, view, name, ic]) => all(k).forEach(c => {
      const [n, m, p] = String(c.k).split(':'); if (!+n || old(c) || doneAfter(k, c.k, c.at || c.start)) return;
      add({ at: c.at || c.start, key: k[0] + c.k, go: view, id: m === 'part' ? `${n}|part|${p}` : `${n}|mock`, t: `${name} · Test ${n}${m === 'part' ? ' · Part ' + p : ''}`, ic }, k, c);
    }));
    all('wrcur').forEach(c => {
      const [n, m, k] = String(c.key).split(':'); if (!+n || old(c) || doneAfter('wrcur', c.key, c.at || c.start) || !Object.values(c.ans).some(x => String(x || '').trim().length > 30)) return;
      add({ at: c.at || c.start, key: 'w' + c.key, go: 'wtest', id: m === 'task' ? `${n}|task|${k}` : `${n}|mock`, t: `Writing · Test ${n}`, ic: 'pen-line' }, 'wrcur', c);
    });
    return best;
  }
  /* ---------- the unfinished test travels with the account (2026-12-26, sync key "cont") ----------
     So the bot's reminder can name it and open it (?go=davom), and it goes on with the same answers on another device or in Telegram.
     cont = {st: rdcur|lscur|wrcur, v: test key, t, left, ans, x: {el, ap, apos, half}, at}; v '' = nothing is waiting. Only the newest one.
     Reading and Writing mocks are left out: their hour is over by the time a reminder comes. */
  const CONT_N = { rdcur: [6, 8, 6, 9, 6], lscur: [8, 6, 4, 5, 6, 6] }, CONT_K = /^\d{1,2}:(part:[1-6]|mock:0|task:[\w.]{1,4})$/;
  const contOn = () => !(window.PREP_FIX && window.PREP_FIX.cont === 0) && !!(window.ME && ME());
  const contKey = c => String((c && (c.st === 'wrcur' ? c.key : c.k)) || '');
  const contAt = c => { const a = +(c && c.at) || 0; return a > Date.now() + DAYMS ? 0 : a }; /* a phone with a wrong clock must not win for ever */
  function contSave() {
    if (!contOn()) return;
    const old = sget('cont', null) || {}, r = resumeTest(), sid = ME().sid || '';
    const put = o => { try { localStorage.setItem('mls_cont', JSON.stringify(o)) } catch (e) { } };
    const v = r ? String(r.st === 'wrcur' ? r.c.key : r.c.k) : '';
    if (r && CONT_K.test(v) && !(r.st !== 'lscur' && /:mock:/.test(v))) {
      /* the stored one is finished: the other waiting test takes its place, with a new date so that it also wins on the server */
      const over = !!old.v && (gone(old, sid) || doneAfter(old.st, old.v, contAt(old))), at = over ? Date.now() : r.at;
      if (!over && r.at <= contAt(old)) return;
      const n = Object.values(r.c.ans).filter(x => String(x == null ? '' : x).trim()).length, L = CONT_N[r.st], p = /part:(\d)/.exec(v), all = !L ? 0 : p ? L[p[1] - 1] : 35;
      put({ st: r.st, v, t: r.t, left: Math.max(0, all - n), ans: r.c.ans, x: { el: r.c.el || 0, ap: r.c.ap || 0, apos: r.c.apos || 0, half: r.c.half || 0 }, at });
      try { localStorage.setItem('mls_contd', JSON.stringify(sid + '|' + v)) } catch (e) { }
      return;
    }
    /* finished here: nothing waits any more. A test left on another device is not touched */
    if (old.v && (gone(old, sid) || doneAfter(old.st, old.v, contAt(old)))) put({ st: '', v: '', t: '', left: 0, ans: {}, x: {}, at: Date.now() });
  }
  /* it was saved from this device and its answers are no longer here */
  function gone(c, sid) {
    if (sget('contd', '') !== sid + '|' + c.v) return false;
    const cur = sget(c.st, null);
    return !(cur && typeof cur === 'object' && [cur].concat(Array.isArray(cur.o) ? cur.o : []).some(y => y && contKey({ st: c.st, key: y.key, k: y.k }) === c.v));
  }
  /* what waits: this device's own unfinished test, or the one that came with the account */
  function contGet() {
    if (!contOn()) return null; const c = sget('cont', null);
    if (!c || !CONT_K.test(String(c.v || '')) || !['rdcur', 'lscur', 'wrcur'].includes(c.st) || !c.ans || typeof c.ans !== 'object' || Date.now() - contAt(c) > 14 * DAYMS) return null;
    if (doneAfter(c.st, c.v, contAt(c))) return null; /* done elsewhere meanwhile */
    return c;
  }
  window.prepCont = contGet; window.prepResume = resumeTest;
  window.prepContOpen = function () { /* true = opened */
    const r = resumeTest(); if (r) { go(r.go, r.id); return true }
    const c = contGet(); if (!c || typeof cpCurGet !== 'function') return false;
    const [n, m, p] = c.v.split(':'), x = c.x || {};
    if (!cpCurGet(c.st, c.v)) { const d = { ans: c.ans, start: Date.now() - (+x.el || 0) * 1000, el: +x.el || 0 }; if (c.st === 'lscur') Object.assign(d, { ap: +x.ap || 0, apos: +x.apos || 0, endAt: 0 }); if (+x.half === 2) d.half = 2; cpCurSet(c.st, c.v, d) }
    go({ rdcur: 'rtest', lscur: 'ltest', wrcur: 'wtest' }[c.st], m === 'mock' ? `${n}|mock` : `${n}|${m}|${p}`); return true;
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') try { contSave() } catch (e) { } }); /* before sync.js sends (loaded later) */
  addEventListener('pagehide', () => { try { contSave() } catch (e) { } });
  if (window.onRoute) window.onRoute(() => { try { contSave() } catch (e) { } }, true);
  const LVK = { l: ['3:part:2', '3:part:5'], r: ['3:part:3'] }; /* the level test's own parts (brand/ux.js LEVEL) */
  function didOwnTest() {
    const own = (k, s) => Object.keys(sget(k, {}) || {}).some(x => !LVK[s].includes(x));
    if (own('rdbest', 'r') || own('lsbest', 'l') || Object.keys(sget('wrdone', {}) || {}).length) return true;
    return (sget('patt', []) || []).some(a => !(a && String(a.t) === '3' && a.m === 'part' && LVK[a.s] && Object.keys(a.P || {}).every(p => LVK[a.s].includes('3:part:' + p))));
  }
  /* how many different parts the student has finished (a full mock = all of them) */
  function partsKnown() {
    const S = new Set();
    [['rdbest', 'r'], ['lsbest', 'l']].forEach(([k, s]) => Object.keys(sget(k, {}) || {}).forEach(x => { const [, m, p] = x.split(':'); if (m === 'part') S.add(s + p); else for (let i = 1; i < 6; i++) S.add(s + i) }));
    return S.size;
  }
  function weekOpen() { const W = window.WEEK; return W && (W.r || W.l) && W.ends && Date.parse(W.ends) > Date.now() ? W : null }
  function nextTarget(U, tn) {
    const R = !U.lv && lvlMid() ? sget('route', null) : null;
    if (R && R.i > 0) { const st = R.steps[R.i]; return { k: 'level', ic: 'flag', go: 'level', t: T('Finish the level test', 'Daraja testini yakunlang'), s: T(`${R.i}/${R.steps.length} parts done · next: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`, `${R.i}/${R.steps.length} part tayyor · keyingisi: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`), b: T('Continue', 'Davom etish') + ` (${R.i + 1}/${R.steps.length})` } }
    /* an unfinished test comes first (2026-12-24: it was offered only after Today was done, so a refresh "lost" the test) */
    const r = resumeTest();
    if (r && !(R && LVK[r.key[0]] && LVK[r.key[0]].includes(r.key.slice(1)))) return { k: 'resume', ic: r.ic, go: r.go, id: r.id, t: T('Your unfinished test', 'Tugallanmagan testingiz'), s: esc(r.t) + ' · ' + T('your answers are kept', 'javoblaringiz saqlangan'), b: T('Continue the test', 'Testni davom ettirish') };
    /* …or the one left on another device or in Telegram */
    const c0 = !r && !R && contGet();
    if (c0) return { k: 'resume', ic: { rdcur: 'book-open', lscur: 'headphones', wrcur: 'pen-line' }[c0.st], fn: () => prepContOpen(), t: T('Your unfinished test', 'Tugallanmagan testingiz'), s: esc(c0.t) + ' · ' + T('your answers are kept', 'javoblaringiz saqlangan'), b: T('Continue the test', 'Testni davom ettirish') };
    /* a student with no practice yet starts with the 5-minute part, not the 20-minute level test (2026-12-22: 42% never reached a first test) */
    if (!didOwnTest() && !U.lv && !(sget('rdbest', {}) || {})['1:part:1']) return { k: 'first', ic: 'book-open', go: 'first', t: T('Your first practice', 'Birinchi mashqingiz'), s: window.PREP_FIX && PREP_FIX.split ? T('3 gaps · about 2 min · you see your score at once', '3 ta boʻshliq · taxminan 2 daq · ball darhol chiqadi') : T('6 gaps · about 5 min · you see your score at once', '6 ta boʻshliq · taxminan 5 daq · ball darhol chiqadi'), b: T('Start', 'Boshlash') };
    /* no level yet (2026-12-26): one short part a day; the 20-minute level test takes the main card only after 3 days with practice
       (it is always one tap away: lvChip). Today's part done = the page says so. */
    if (!U.lv && window.uxOne && !(window.PREP_FIX && window.PREP_FIX.one === 0)) {
      const o = uxOne();
      if (o.now) return { k: 'done1', ic: 'party-popper', fn: o.go, t: T('Today\'s practice is done!', 'Bugungi mashq bajarildi!'), s: T('Another one waits tomorrow. Or go on now', 'Ertaga yana bittasi kutadi. Istasangiz, hozir') + `: ${o.name} · ~${o.min} ${T('min', 'daq')}`, b: T('One more practice', 'Yana bitta mashq') };
      if (o.days < 3) return { k: 'one', ic: o.ic, fn: o.go, t: T('Today\'s practice', 'Bugungi mashqingiz'), s: `${o.name} · ~${o.min} ${T('min', 'daq')}`, b: T('Start', 'Boshlash') };
    }
    if (!U.lv) return { k: 'level', ic: 'flag', go: 'level', t: T('Take the level test', 'Daraja testini ishlang'), s: T('20 min · 3 short parts · estimated 0–75 score and your level map', '20 daq · 3 ta qisqa part · taxminiy 0–75 ball va daraja xaritangiz'), b: T('Start the level test', 'Daraja testini boshlash') };
    if (!didOwnTest()) return { k: 'first', ic: 'book-open', go: 'rtest', id: '1|part|1', t: T('Your first Reading part', 'Birinchi Reading partingiz'), s: T('Test 1 · Part 1 · free · about 6 min', 'Test 1 · Part 1 · bepul · taxminan 6 daq'), b: T('Start Part 1', 'Part 1 ni boshlash') };
    /* 2-week level checkpoint (brand/check.js): only with a level AND an own test, never inside a test; "Keyinroq" = 2 days */
    const ck = window.chkDue ? chkDue() : null;
    if (ck && ck.cont) return { k: 'chk', ic: 'clipboard-check', go: 'chk', t: T('Finish your level check', 'Daraja tekshiruvini yakunlang'), s: T(`${ck.i}/${ck.n} parts done`, `${ck.i}/${ck.n} part tayyor`), b: T('Continue the level check', 'Tekshiruvni davom ettirish') };
    /* the check is due: it had its own tile until 2026-12-29 */
    if (ck && ck.due && tn >= 3) return { k: 'chk', ic: 'clipboard-check', go: 'chk', t: T('Time for a level check', 'Daraja tekshiruvi vaqti keldi'), s: T('See how much you have grown in 2 weeks', '2 haftada qancha oʻsganingizni koʻring'), b: T('Start the check', 'Tekshiruvni boshlash') };
    if (tn < 3) return { k: 'today', ic: 'zap', go: 'today', t: T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), s: T('Old mistakes, your weakest part, new words', 'Eski xatolar, eng zaif part, yangi soʻzlar') + (tn ? ` · ${tn}/3` : ''), b: tn ? T('Continue today\'s 20 minutes', 'Bugungi 20 daqiqani davom ettirish') : T('Start today\'s 20 minutes', 'Bugungi 20 daqiqani boshlash') };
    const done = T('Today is done!', 'Bugun bajarildi!');
    const W = weekOpen(), wk0 = W ? Date.parse(W.ends) - 7 * DAYMS : 0, wdone = (k, n) => { const x = (sget(k, {}) || {})[n + ':mock:0']; return !n || !!(x && x.at >= wk0) };
    if (W && !(wdone('rdbest', W.r) && wdone('lsbest', W.l))) return { k: 'week', ic: 'trophy', go: 'weekly', id: W.r && !wdone('rdbest', W.r) ? 'r' : 'l', t: done, s: T('Mock of the week is open for free', 'Hafta mocki bepul ochiq'), b: T('Do the mock of the week', 'Hafta mockini ishlash') };
    const q = window.prepNextStep ? prepNextStep() : null;
    return q ? { k: 'more', ic: q.ic || 'sparkles', go: q.go, id: q.id, fn: q.fn, t: done, s: esc(q.t) + (q.sub ? ' · ' + esc(q.sub) : ''), b: T('One more step', 'Yana bitta qadam') }
      : { k: 'done', ic: 'party-popper', go: 'reading', t: done, s: T('Come back tomorrow, or do one more part.', 'Ertaga qayting yoki yana bitta part ishlang.'), b: T('One more part', 'Yana bitta part') };
  }
  function nextCard(U, tn) {
    const x = nextTarget(U, tn);
    return `<div class="card pdnx" id="pdNext"><div class="pdnxr"><span class="pdnxi">${I(x.ic)}</span><span><b>${x.t}</b><small>${x.s}</small></span></div>
      <button class="pri big" ${x.fn ? 'id="pdNxGo"' : `data-go="${x.go}"${x.id ? ` data-id="${esc(x.id)}"` : ''}`}>${x.b} ${I('arrow-right')}</button></div>`;
  }
  /* the section groups (same items as the Multilevel and Mashq menus) */
  function linkRow() {
    const C = window.prepCats ? prepCats() : { ml: [], ex: [] };
    /* home v4: big section cards (icon, name, what is inside, "Ochish →") */
    const grp = (ic, h, items) => items.length ? `<h2 class="pdsh">${I(ic)}${h}</h2><div class="pd4k">${items.map(([go, ic2, c, name, sub]) => `<button type="button" data-go="${go}" style="--c:${c}"><span class="pd4ki">${I(ic2)}</span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}<span class="pd4go">${T('Open', 'Ochish')} ${I('arrow-right')}</span></button>`).join('')}</div>` : '';
    /* 2026-12-15 Islamov: home shows Premium instead of the Mashq group (Mashq stays in the tab bar / menu); Premium students see their status + Uzaytirish */
    return `<section class="pdsec" id="pdLinks" aria-label="${T('Sections', 'Boʻlimlar')}">${grp('layers', 'Multilevel', (C.ml || []).filter(x => x[0] !== 'course'))}${window.RV && RV.course ? courseCard() : ''}${premRow()}</section>`;
  }
  /* the course on the home page (Islamov 2026-12-29): mentor, the 5 books, a light round the edge. All motion is transform / opacity and runs only while the card is on the screen (.go) */
  const PDBK = ['listening', 'reading', 'writing', 'speaking', 'vocabulary'];
  function courseCard() {
    return `<h2 class="pdsh">${I('graduation-cap')}Online course</h2><button type="button" class="pdco" data-go="course"><span class="pdcl" aria-hidden="true"></span>
      <span class="pdcm"><span class="pdcf"><img src="premium/books/mentor.webp?v=1" width="360" height="360" alt="" decoding="async" loading="lazy"></span><span><small>${T('Mentor', 'Mentor')}</small><b>Xurshidbek Rasulov</b><em>CEFR 71</em></span></span>
      <span class="pdct"><b>${T('24 lessons, one clear way', '24 ta dars, bitta aniq yoʻl')}</b><small>${T('2-month course · 3 plans · 5 books and a mentor in Gold', '2 oylik kurs · 3 ta tarif · Goldda 5 ta kitob va mentor')}</small><span class="pdcg">${T('See the course', 'Kursni koʻrish')} ${I('arrow-right')}</span></span>
      <span class="pdcb" aria-hidden="true">${PDBK.map((k, i) => `<img src="premium/books/${k}.webp?v=1" width="400" height="566" alt="" decoding="async" loading="lazy" style="--i:${i}">`).join('')}</span></button>`;
  }
  function homeMotion() {
    const E = [...app.querySelectorAll('.pd4k>button,.pdco,#pdLinks>.pdpm')]; if (!('IntersectionObserver' in window)) return E.forEach(e => e.classList.add('in', 'go'));
    const io = new IntersectionObserver(R => R.forEach(r => { r.target.classList.toggle('go', r.isIntersecting); if (r.isIntersecting) r.target.classList.add('in') }), { threshold: .15 });
    E.forEach((e, i) => { e.classList.add('pdin'); e.style.setProperty('--n', i % 4); io.observe(e) });
  }
  function premRow() { return `<h2 class="pdsh">${I('star')}Premium</h2>${premCard()}` }
  function premCard() {
    if (pmOn()) {
      let u = null; try { u = typeof RD !== 'undefined' && RD.me && RD.me.until ? new Date(RD.me.until) : null } catch (e) { }
      const left = u && !isNaN(u) ? Math.max(0, Math.ceil((u - Date.now()) / 864e5)) : null;
      return `<div class="card pdpm on" id="pdPrem"><div><b>${I('circle-check')} ${T('You have Premium', 'Sizda Premium bor')}</b><small>${u && !isNaN(u) ? `${T('until ' + u.toLocaleDateString('ru-RU'), u.toLocaleDateString('ru-RU') + ' gacha')} · ${T(left + ' days left', left + ' kun qoldi')}` : T('All tests and mocks are open', 'Barcha testlar va mocklar ochiq')}</small></div><button class="big prembtn" data-go="premium">${I('star')} ${T('Extend', 'Uzaytirish')}</button></div>`;
    }
    /* the receipt is sent: nothing to sell, only the status (2026-12-24) */
    let wait = false; try { wait = !!(RD.me && RD.me.pay && RD.me.pay.status === 'new') } catch (e) { }
    if (wait) return `<div class="card pdpm" id="pdPrem"><div><b>${I('hourglass')} ${T('Your receipt is being checked', 'Chekingiz tekshirilmoqda')}</b><small>${T('Premium opens by itself after the check. You can keep practising.', 'Tasdiqlangach Premium oʻzi ochiladi. Hozircha mashq qilib turing.')}</small></div><button class="big" data-go="premium">${T('See the status', 'Holatini koʻrish')}</button></div>`;
    const P = typeof pmPlans === 'function' ? pmPlans() : [], dd = p => +(p.d || p.m * 30), ny = P.filter(p => p.sale), rec = window.pmRec ? pmRec() : null, fit = rec && P.find(p => dd(p) === rec.d), low = P.length ? Math.min(...P.map(p => p.price)) : 20000;
    let mi = null; try { mi = window.prepMine ? prepMine() : null } catch (e) { } /* the student's own result (brand/sell.js) */
    return `<div class="card pdpm" id="pdPrem"><div><b>${mi ? mi.head : T('More tests, full mocks and your personal plan', 'Koʻproq test, toʻliq mocklar va shaxsiy reja')}</b><small>${mi ? mi.short + ' · ' : ''}<span${ny.length ? '' : ' style="white-space:nowrap"'}>${ny.length ? T('New Year sale, only today: ', 'Yangi yil chegirmasi, faqat bugun: ') + ny.map(p => `${pmName(p)} ${som(p.price)}`).join(', ') : fit ? `${T('Best for you', 'Sizga mos')}: ${pmName(fit)} · ${som(fit.price)}` : T(`3 plans from ${som(low)}`, `3 ta tarif, ${som(low)}dan`)}</span></small></div><button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button></div>`;
  }
  /* new students have no Mashq menu, and a due check waits for nobody: both get a small button beside the greeting (not when the main card already says it) */
  function lvChip(U) {
    const k = nextTarget(U, (U.today.s || []).filter(Boolean).length).k, c = U.lv && window.chkDue ? chkDue() : null, b = (v, ic, t) => `<button type="button" class="lvchip" data-go="${v}">${I(ic)}${t}</button>`;
    if (!U.lv) return k === 'level' ? '' : b('level', 'flag', T('Level test', 'Daraja testi'));
    return c && c.due && !c.cont && k !== 'chk' ? b('chk', 'clipboard-check', T('Level check is due', 'Daraja tekshiruvi vaqti')) : '';
  }
  function dashboard(me) {
    const first = esc(me.name.trim().split(/\s+/)[0]);
    const U = window.uxInfo ? uxInfo() : { tried: true, today: { s: [0, 0, 0] } };
    const tn = (U.today.s || []).filter(Boolean).length;
    /* empty rows for brand/rank.js: it fills them later, so the main button does not jump under the finger */
    let frc = null; try { frc = localStorage.getItem('mls_frc') } catch (e) { }
    /* home v4 (2026-12-20): the main button card sits in the hero (right on desktop, under the greeting on phones) */
    app.innerHTML = `<section class="pdh pdhc pd4h"><div class="in"><div>
      <span class="eyb"><i></i>${dateLbl()}</span>
      <h1>${T('Hello', 'Salom')}, <span>${first}</span>!</h1>${window.RANK ? '<button type="button" id="rkHero" data-go="account"></button>' + (frc ? '<button type="button" id="frHint" data-go="friends"></button>' : '') : ''}
      <div class="achips">${lvChip(U)}<span id="pdExamChip" hidden></span></div>
     </div>${nextCard(U, tn)}</div></section>
     <div class="pdg pd4g" hidden></div><span id="pdSlot"></span>
     ${linkRow()}<span id="pdEnd"></span>`;
    const bindNx = () => { const ng = $q('#pdNxGo'); if (ng) { const x = nextTarget(U, tn); if (x.fn) ng.onclick = () => { ng.disabled = true; x.fn() } } };
    bindNx();
    /* week.js calls this when the weekly mock data arrives: the main button may now point to Hafta mocki */
    window.prepRedoNext = () => { const el = $q('#pdNext'); if (!el || cv() !== 'home') return; const h = nextCard(U, tn); if (el.outerHTML !== h) { el.outerHTML = h; bindNx() } };
    if (window.prepExtra) prepExtra('dashboard');
    premTab();
    reveal(); homeMotion();
  }
  const lvLbl = v => v >= 65 ? 'C1' : v >= 51 ? 'B2' : v >= 38 ? 'B1' : T('below B1', 'B1 dan past');

  /* Premium state arrived after the first paint: drop the bottom-nav Premium tab (kept from main's fillDash, 2026-12-15) */
  async function premTab() {
    let prem = false;
    try { prem = !!(await within(typeof pmState === 'function' ? pmState() : Promise.resolve(false), 6000)) } catch (e) { }
    if (prem && !prepSimple() && $q('#tabbar .tpm')) try { tabs(cv()) } catch (e) { }
    { const r = $q('#pdPrem'); if (r && cv() === 'home') { const h = premCard(); if (r.outerHTML !== h) r.outerHTML = h } }
  }
  window.prepHome = function () { hooks(); const me = window.ME && ME(); document.body.classList.toggle('plnd', !me); return me ? dashboard(me) : landing() };

  /* reveal on scroll (landing and dashboard) */
  function reveal() {
    const E = app.querySelectorAll('.rv,.hubc,.hubp');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(R => R.forEach(r => { if (r.isIntersecting) { r.target.classList.add('in'); io.unobserve(r.target) } }), { rootMargin: '0px 0px -40px 0px' });
    E.forEach((e, i) => { e.classList.add('rvh'); e.style.setProperty('--d', (i % 6) * 60 + 'ms'); io.observe(e) });
  }

  /* ---------- mobile bottom menu: Bosh · Multilevel ▴ · Mashq ▴ · Men ▴ (profile, plan, Premium) ---------- */
  const pmOn = () => { try { return !!(window.pmIsPrem && window.pmIsPrem()) } catch (e) { return false } };
  const TABG = { ml: 'ml', live: 'live', ex: 'ex', tools: 'ex', plan: 'me', leaders: 'me', premium: 'me', me: 'me' };
  const TABV = { rprem: 'premium', wpath: 'ex', lstrat: 'ml', weekly: 'ml', certs: 'me', kanal: 'home', intro: 'home', first: 'home', botul: 'home' }; /* views without a group of their own */
  const tabOf = v => { if (TABV[v]) return TABV[v] === 'premium' && pmOn() ? 'me' : TABV[v]; const g = v === 'teacher' ? '' : ['home', 'check', 'welcome'].includes(v) ? 'home' : TABG[window.prepGroupOf ? prepGroupOf(v) : ''] || 'home'; return g === 'live' && !pmOn() ? 'ml' : g };
  const SHT = () => ({ ml: 'Multilevel', live: T('Live', 'Jonli'), ex: T('Practice', 'Mashq'), me: T('Me', 'Men') });
  function sheetItems(k) {
    const prem = pmOn();
    const it = ([go, n, c, name, sub, pm]) => `<button class="shi" data-go="${go}" style="--c:${c}"><span class="dic">${I(n)}</span><span><b>${name}${pm && !prem ? ' <span class="xb">Premium</span>' : ''}</b><small>${sub}</small></span></button>`;
    const C = window.prepCats ? prepCats() : { ml: [], mlx: [], ex: [], me: [] };
    if (k === 'ml') return C.ml.map(it).join('') + (prem ? '' : (C.live || []).map(it).join('')) + (window.WEEK && (WEEK.r || WEEK.l) ? it(['weekly', 'trophy', '#0b8a5a', T('Mock of the week', 'Hafta mocki'), T('Free full mock + ranking', 'Bepul toʻliq mock + reyting')]) : '');
    if (k === 'live') return (C.live || []).map(it).join('');
    if (k === 'ex') return C.ex.concat(window.prepTools ? prepTools() : []).map(it).join('');
    if (k === 'me') { const me = window.ME && ME(); return it(['account', 'user', '#0f2a4a', me ? T('My profile', 'Mening profilim') : T('Log in', 'Kirish'), me ? T('Points, homework, Telegram', 'Ballar, vazifalar, Telegram') : T('With your phone number', 'Telefon raqam bilan')]) + C.me.map(it).join('') + (window.gwCanInstall && gwCanInstall() ? `<button class="shi" id="shInst" type="button" style="--c:#2f6fd6"><span class="dic">${I('download')}</span><span><b>${T('Install as an app', 'Ilova qilib oʻrnatish')}</b><small>${T('Icon on your home screen', 'Bosh ekranda ikonka')}</small></span></button>` : '') + (window.admDev && admDev() ? it(['teacher', 'lock', '#6f5f78', T('Admin panel', 'Admin panel'), T('Statistics, payments, results', 'Statistika, toʻlovlar, natijalar')]) : '') + (() => { const d = document.documentElement.dataset.pt === 'dark'; return `<button class="shi shtheme" id="shTheme" type="button" style="--c:#5b6b80"><span class="dic">${I(d ? 'sun' : 'moon')}</span><span><b>${d ? T('Light mode', 'Yorugʻ rejim') : T('Dark mode', 'Qorongʻi rejim')}</b><small>${T('Easier on the eyes at night', 'Kechasi koʻzga yengil')}</small></span></button>` })() }
    return window.prepTools ? prepTools().map(it).join('') : '';
  }
  let shOff = null;
  function closeSheet() { if (shOff) return shOff(); shut() }
  function shut() { shOff = null; const s = $q('#psheet'); if (!s) return; s.classList.remove('open'); document.querySelectorAll('#tabbar [aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false')); setTimeout(() => { if (!s.classList.contains('open')) s.hidden = true }, 260) }
  function openSheet(k) {
    let s = $q('#psheet');
    if (!s) { s = document.createElement('div'); s.id = 'psheet'; s.hidden = true; s.innerHTML = '<div class="shb"></div><div class="shp" role="dialog" aria-modal="true"><span class="shg" aria-hidden="true"></span><h3></h3><div class="shl"></div></div>'; document.body.appendChild(s);
      s.querySelector('.shb').onclick = closeSheet; s.addEventListener('click', e => { if (e.target.closest('[data-go]')) closeSheet(); if (e.target.closest('#shTheme')) { window.prepToggleTheme && prepToggleTheme(); closeSheet() } }) }
    if (s.classList.contains('open') && s.dataset.k === k) return closeSheet();
    s.dataset.k = k; s.querySelector('h3').textContent = SHT()[k]; s.querySelector('.shl').innerHTML = sheetItems(k);
    s.hidden = false; requestAnimationFrame(() => s.classList.add('open')); void s.offsetWidth;
    if (!shOff) shOff = prepBox(s.querySelector('.shp'), SHT()[k], shut); else s.querySelector('.shp').setAttribute('aria-label', SHT()[k]);
    document.querySelectorAll('#tabbar [data-sheet]').forEach(b => b.setAttribute('aria-expanded', b.dataset.sheet === k));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet() });
  /* new students see a shorter menu (Bosh · Multilevel · Premium · Men; the names never change, 2026-12-24) until they take the level test
     or study on 3 different days; then "Mashq" opens with a small "new section" toast */
  function prepSimple() { if (sget('unl_ex', 0)) return false; const me = window.ME && ME(); if (!me) return true; return !sget('lvl', null) && sget('pdays', []).length < 3 }
  window.prepSimple = prepSimple;
  function unlockToast() {
    if (window.prepInTest()) return window.prepLater(unlockToast);
    const t = document.createElement('div'); t.className = 'ptoast punl'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="pti">${I('puzzle')}</span><span><b>${T('New section unlocked: Practice', 'Yangi boʻlim ochildi: Mashq')}</b><small>${T('Grammar, articles, words and review are in the bottom menu.', 'Grammatika, maqolalar, soʻzlar va takrorlash pastki menyuda.')}</small></span>`;
    document.querySelectorAll('.ptoast').forEach(x => x.remove()); t.onclick = () => t.remove();
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
    const b = document.querySelector('#tabbar [data-sheet="ex"]'); if (b) { b.classList.add('pnew'); setTimeout(() => b.classList.remove('pnew'), 6000) }
  }
  function tabs(view) {
    let bar = document.getElementById('tabbar');
    const on = !(window.panelOn ? panelOn() : window.isT && isT());
    document.body.classList.toggle('tabon', on);
    closeSheet();
    if (!on) { if (bar) bar.remove(); return }
    if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar ptab'; document.body.appendChild(bar);
      bar.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) openSheet(b.dataset.sheet) }) }
    bar.setAttribute('aria-label', T('Main menu', 'Asosiy menyu'));
    /* max 5 tabs (fits 360 px): non-Premium students keep a Premium tab; their "Jonli" items move into the Multilevel sheet */
    const me = window.ME && ME(), simple = prepSimple(), cur = (view === 'premium' || view === 'rprem') && (simple || !pmOn()) ? 'premium' : tabOf(view);
    document.body.classList.toggle('psimple', simple);
    const t = simple
      ? [['home', 'house', T('Home', 'Bosh')], ['ml', 'layers', 'Multilevel', 1], ['premium', 'star', 'Premium'], ['me', 'user', T('Me', 'Men'), 1]]
      : [['home', 'house', T('Home', 'Bosh')], ['ml', 'layers', 'Multilevel', 1]].concat(window.prepCats && (prepCats().live || []).length && pmOn() ? [['live', 'zap', T('Live', 'Jonli'), 1]] : [], [['ex', 'puzzle', T('Practice', 'Mashq'), 1]], pmOn() ? [] : [['premium', 'star', 'Premium']], [['me', 'user', T('Me', 'Men'), 1]]);
    bar.style.setProperty('--tabn', t.length);
    bar.innerHTML = t.map(([k, n, l, sh]) => `<button ${sh ? `type="button" data-sheet="${k}" aria-haspopup="dialog" aria-expanded="false"` : `data-go="${k}"`} class="${k === cur ? 'on' : ''}${k === 'premium' ? ' tpm' : ''}"${k === cur ? ' aria-current="page"' : ''}><span class="ic">${k === 'me' && me && window.prepAvaUrl && prepAvaUrl(me) ? `<img class="tav" src="${prepAvaUrl(me)}" alt="">` : I(n)}</span><span>${l}</span></button>`).join('');
    if (!simple && sget('simpled', 0) && !sget('unl_ex', 0)) { sset('unl_ex', 1); setTimeout(() => { if (!window.popGate || popGate('unlock')) unlockToast() }, 600) }
    if (simple) sset('simpled', 1);
  }
  let origTabs = null;
  try { Object.defineProperty(window, 'hubTabs', { configurable: true, get: () => tabs, set: v => { origTabs = v } }) } catch (e) { }

  /* ---------- header theme button, start-up ---------- */
  function boot() {
    hooks();
    const h = $q('header'); if (h && !$q('#pmPill')) { const p = document.createElement('button'); p.id = 'pmPill'; p.type = 'button'; p.className = 'pmpill'; p.dataset.go = 'premium'; p.setAttribute('aria-label', 'Premium'); p.innerHTML = I('star') + '<span>Premium</span>'; h.appendChild(p) }
    if (h && !$q('#thBtn')) { const b = document.createElement('button'); b.id = 'thBtn'; b.className = 'thb'; b.type = 'button'; b.onclick = window.prepToggleTheme; h.appendChild(b); applyTheme() }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  addEventListener('load', boot);
})();
