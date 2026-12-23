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
  const OBV = /^(account|level|first|[rl](test|res|part))$/;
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

  /* ---------- activity days (streak) and last result ---------- */
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5); // Tashkent day number
  const sget = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const sset = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  function touch() { const S = sget('pdays', []), d = DAY(); if (!S.includes(d)) { S.push(d); sset('pdays', S.slice(-200)) } if (window.growTouch) growTouch() }
  function streak() { const S = new Set([...sget('pdays', []), ...sget('frz', [])]); let d = DAY(); const today = S.has(d); if (!today) d--; let n = 0; while (S.has(d)) { n++; d-- } return { n, today } }
  window.prepStreak = streak;
  function lastResult() {
    let best = sget('plast', null);
    const scan = (key, s, view) => { const L = sget(key, {}); for (const k in L) { const x = L[k]; if (x && x.at && (!best || x.at > best.at)) { const [n, m, pp] = k.split(':'); best = x.c != null ? { s, t: n, m, p: pp, c: x.c, tot: x.n, at: x.at, view } : { s, t: n, m, sc: x.s, lv: x.lv, at: x.at, view } } } };
    if (!best) { scan('rdbest', 'Reading', 'reading'); scan('lsbest', 'Listening', 'listening'); scan('wrdone', 'Writing', 'writing') }
    return best;
  }
  function hooks() {
    if (hooks.done || typeof store === 'undefined') return; hooks.done = 1;
    const ACT = ['rdbest', 'lsbest', 'wrdone', 'done', 'grDone', 'arDone', 'pcdone', 'srs', 'wrdrill', 'wrbuild'];
    const os = store.set; store.set = function (k, v) { const r = os.apply(store, arguments); if (ACT.includes(k)) touch(); return r };
    const wrap = (name, after) => { const o = window[name]; if (typeof o !== 'function') return; window[name] = function () { const r = o.apply(this, arguments); try { after.apply(null, arguments) } catch (e) { } return r } };
    const fin = (s, view) => (n, m, p, c, tot) => { sset('plast', { s, t: n, m, p, c, tot, at: Date.now(), view }); setTimeout(() => celebrate(tot ? c / tot : 0, `${s} · ${c}/${tot}`), 450) };
    wrap('rdSaveLocal', fin('Reading', 'reading'));
    wrap('lsSaveLocal', fin('Listening', 'listening'));
    wrap('wrMarkDone', (n, m, k, s, lv) => { sset('plast', { s: 'Writing', t: n, m, sc: s, lv, at: Date.now(), view: 'writing' }); if (lv) sset('plv', lv); setTimeout(() => celebrate(1, 'Writing' + (lv ? ' · ' + lv : '')), 450) });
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
  function celebrate(r, label) {
    if (window.prepQuiet && window.prepQuiet()) return; /* onboarding / level test: the result screen is the only celebration */
    if (window.prepInTest()) { if (lvlMid() && /^[rl](test|res)$/.test(cv())) return; return window.prepLater(() => celebrate(r, label)) } /* between level-test parts: the progress banner is enough */
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
    const hi = /Welcome|Account created|Xush kelibsiz|Akkaunt yaratildi/.test(String(label || ''));
    const msg = hi ? T('Welcome!', 'Xush kelibsiz!') : r >= .8 ? T('Excellent result!', 'Ajoyib natija!') : r >= .5 ? T('Well done!', 'Barakalla!') : T('Test finished. Check your mistakes below.', 'Test tugadi. Xatolaringizni koʻrib chiqing.');
    t.innerHTML = `<span class="pti">${I(r >= .5 ? 'party-popper' : 'target')}</span><span><b>${msg}</b><small>${esc(label || '')}</small></span>`;
    document.querySelectorAll('.ptoast').forEach(x => x.remove());
    t.onclick = () => t.remove();
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
    if (calm || r < .5) return;
    const box = document.createElement('div'); box.className = 'pconf'; box.setAttribute('aria-hidden', 'true');
    const C = ['#3ddc97', '#0f2a4a', '#2f6fd6', '#f5b700', '#14a39a', '#ff7a59'];
    for (let i = 0; i < 70; i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${C[i % C.length]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random() * 1.4}s;--x:${(Math.random() - .5) * 160}px;--r:${(Math.random() * 720 - 360) | 0}deg;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px`; box.appendChild(p) }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3800);
  }
  window.prepCelebrate = celebrate;
  /* a toast never follows the student to another page or test */
  window.onRoute(function () { document.querySelectorAll('.ptoast,.pconf').forEach(x => x.remove()); if (later.length) setTimeout(flushLater, 400) });

  /* ---------- hero art ---------- */
  const ic = (n, x, y, s, c) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${(window.LIP || {})[n] || ''}</svg>`;
  const pill = (x, y, w, n, label, solid) => `<g class="pa"><rect x="${x}" y="${y}" width="${w}" height="40" rx="20" fill="${solid ? '#fff' : 'rgba(255,255,255,.12)'}"/>${ic(n, x + 14, y + 11, 18, solid ? '#16a06a' : '#3ddc97')}<text x="${x + 40}" y="${y + 25}" fill="${solid ? '#0f2a4a' : '#fff'}">${label}</text></g>`;
  const art = () => `<svg viewBox="0 0 440 440" aria-hidden="true">
   <defs><linearGradient id="pg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ddc97"/><stop offset="1" stop-color="#1fa873"/></linearGradient></defs>
   <circle cx="220" cy="220" r="200" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.08)"/>
   <circle class="spin" cx="220" cy="220" r="140" fill="none" stroke="rgba(255,255,255,.09)" stroke-dasharray="4 8"/>
   <g>
    <rect class="b b1" x="110" y="250" width="56" height="90" rx="14" fill="url(#pg1)" opacity=".5"/><text x="138" y="372" text-anchor="middle" fill="#a9bcd1" font-size="18" font-weight="700" font-family="Plus Jakarta Sans,sans-serif">B1</text>
    <rect class="b b2" x="192" y="190" width="56" height="150" rx="14" fill="url(#pg1)" opacity=".78"/><text x="220" y="372" text-anchor="middle" fill="#a9bcd1" font-size="18" font-weight="700" font-family="Plus Jakarta Sans,sans-serif">B2</text>
    <rect class="b b3" x="274" y="110" width="56" height="230" rx="14" fill="url(#pg1)"/><text x="302" y="372" text-anchor="middle" fill="#fff" font-size="18" font-weight="800" font-family="Plus Jakarta Sans,sans-serif">C1</text>
    <path class="ln" d="M120 230 L205 168 L290 92" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10"/>
    <circle cx="290" cy="92" r="11" fill="#fff"/><circle cx="290" cy="92" r="5" fill="#0f2a4a"/>
   </g>
   <g font-family="Plus Jakarta Sans,sans-serif" font-weight="700" font-size="15">
    ${pill(22, 96, 134, 'book-open', 'Reading', 1)}${pill(292, 196, 140, 'headphones', 'Listening', 1)}
    ${pill(34, 168, 124, 'pen-line', 'Writing', 0)}${pill(292, 262, 140, 'mic', 'Speaking', 0)}
   </g></svg>`;

  /* ---------- small helpers ---------- */
  const som = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' soʻm';
  const ago = at => { const d = DAY() - Math.floor((at + 5 * 36e5) / 864e5); return d <= 0 ? T('today', 'bugun') : d === 1 ? T('yesterday', 'kecha') : T(d + ' days ago', d + ' kun oldin') };
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]);
  const sec = (head, sub, body, cls) => `<section class="ls ${cls || ''}"><div class="lsh"><h2>${head}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${body}</section>`;
  const SK = { reading: ['book-open', '#2f6fd6'], listening: ['headphones', '#14a39a'], writing: ['pen-line', '#e0702e'], speaking: ['mic', '#9b4fc4'], grammar: ['ruler', '#5b8def'], vocabulary: ['a-large-small', '#0f8a5f'], mock: ['star', '#f5b700'], review: ['repeat', '#5b6b80'] };

  /* ---------- landing page (not logged in) ---------- */
  function landing() {
    const C = window.COUNTS || {};
    const st = [[C.reading, 'Reading', 'reading', 'book-open'], [C.listening, 'Listening', 'listening', 'headphones'], [C.writing, 'Writing', 'writing', 'pen-line'], [C.speakingMocks, 'Speaking mock', 'pmock', 'mic']];
    /* the three things only CEFRprep does, each with a tiny picture of the screen */
    const mapArt = `<div class="lsa lsa-map">${[['P1', 88, '#12a36b'], ['P2', 72, '#f5b700'], ['P3', 34, '#e5484d'], ['P4', 61, '#f5b700'], ['P5', 80, '#12a36b']].map(([p, v, c]) => `<div><span>${p}</span><i><b style="width:${v}%;background:${c}"></b></i><em>${v}%</em></div>`).join('')}<small>${I('target')} ${T('Part 3 costs you ~8 points', 'Part 3 sizga ~8 ball yoʻqotmoqda')}</small></div>`;
    const bookArt = `<div class="lsa lsa-book"><span class="tg">Reading · Part 3</span><p>${T('Paragraph C: which heading fits?', 'C paragraf: qaysi sarlavha mos?')}</p><div><s>F</s>${I('arrow-right')}<b>D</b></div><small>${T('Comes back in 3 days', '3 kundan keyin qaytadi')}</small></div>`;
    const dayArt = `<div class="lsa lsa-day">${[[1, T('5 old mistakes', '5 ta eski xato'), 1], [2, 'Listening · Part 5', 1], [3, T('5 words', '5 ta soʻz'), 0]].map(([n, t, ok]) => `<div class="${ok ? 'ok' : ''}"><i>${ok ? I('check') : n}</i>${t}</div>`).join('')}</div>`;
    const SIG = [
      [mapArt, T('Level map', 'Daraja xaritasi'), T('Every part of Reading and Listening on one screen: how you do and how many points each part costs you. You know exactly what to fix first.', 'Reading va Listening ning har bir parti bitta ekranda: qanday ishlayapsiz va har bir part sizga necha ball yoʻqotmoqda. Avval nimani tuzatishni aniq bilasiz.')],
      [bookArt, T('Mistake book', 'Xato daftari'), T('Every wrong answer is saved with its explanation in Uzbek and asked again 1, 3 and 7 days later, until you get it right.', 'Har bir xato oʻzbekcha izohi bilan saqlanadi va 1, 3, 7 kundan keyin qayta soʻraladi, toʻgʻri javob bermaguningizcha.')],
      [dayArt, T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), T('One button a day: your old mistakes, your weakest part and new words. The Telegram bot sends you one short task in the morning and one in the evening.', 'Kuniga bitta tugma: eski xatolar, eng zaif part va yangi soʻzlar. Telegram bot ertalab va kechqurun bittadan qisqa vazifa yuboradi.')],
    ];
    const H = [
      ['log-in', T('Sign up free', 'Bepul roʻyxatdan oʻting'), T('Phone number, your name and a password. One minute, no card.', 'Telefon raqam, ism va parol. Bir daqiqa, karta kerak emas.')],
      ['flag', T('Take the 20-minute level test', '20 daqiqalik daraja testini ishlang'), T('3 short parts give your estimated 0–75 score and your level map.', '3 ta qisqa part taxminiy 0–75 balingizni va daraja xaritangizni beradi.')],
      ['zap', T('Practise 20 minutes a day', 'Har kuni 20 daqiqa mashq qiling'), T('Today\'s 20 minutes fixes the parts that cost you the most.', '"Bugungi 20 daqiqa" eng koʻp ball yoʻqotayotgan joylarni tuzatadi.')],
    ];
    const dd = p => +(p && (p.d || p.m * 30)) || 0, len = p => { const d = dd(p); return d % 30 ? d + ' ' + T('days', 'kun') : d / 30 + ' ' + T(d === 30 ? 'month' : 'months', 'oy') };
    const P = (window.PM && PM.cfg && PM.cfg.plans || []).filter(p => p && dd(p) > 0 && p.price > 0).sort((a, b) => dd(a) - dd(b));
    const plans = P.length ? P : [{ d: 10, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
    const free = [T('Level test, My level, Review (mistakes and words), Today\'s 20 minutes', 'Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa'), T('3 Reading and 3 Listening tests', '3 ta Reading va 3 ta Listening test'), T('3 Writing checks with feedback', '3 ta Writing tekshiruvi, feedback bilan'), T('5 Speaking practice topics', '5 ta Speaking mashq mavzusi'), T('First grammar lessons and graded articles', 'Birinchi grammatika darslari va darajali maqolalar')];
    const prem = [T('All tests in every section (Standard: 20 each)', 'Har boʻlimda barcha testlar (Standard’da 20 tadan)'), T('Full mocks with timing', 'Vaqtli toʻliq mocklar'), T('All Speaking topics, sample answers, idioms', 'Barcha Speaking mavzulari, namuna javoblar, iboralar'), T('Personal monthly plan + Telegram bot', 'Shaxsiy oylik reja + Telegram bot'), T('Full My words queue, progress chart, questions about feedback', 'Toʻliq Lugʻatim, progress grafigi, feedback boʻyicha savollar')];
    const li = (a, ok) => a.map(x => `<li>${I(ok ? 'circle-check' : 'check')}<span>${x}</span></li>`).join('');
    const one = plans.find(p => dd(p) === 30);
    const Q = [
      [T('Is it free?', 'Bepulmi?'), T('Yes. The level test, My level, Review (mistakes and words), Today\'s 20 minutes and part of every section are free forever. Premium opens the tests (Standard: 20 of every section, Pro and Max: all), full mocks and the personal monthly plan.', 'Ha. Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa va har bir boʻlimning bir qismi doim bepul. Premium testlar (Standard: har boʻlimdan 20 ta, Pro va Max: hammasi), toʻliq mocklar va shaxsiy oylik rejani ochadi.')],
      [T('Does it work on a phone?', 'Telefonda ishlaydimi?'), T('Yes. It opens in any browser and inside Telegram; there is a menu at the bottom on phones.', 'Ha. Istalgan brauzerda va Telegram ichida ochiladi, telefonda pastki menyu bor.')],
      [T('Which exam is it for?', 'Qaysi imtihon uchun?'), T('The Multilevel (CEFR) exam in Uzbekistan: Reading, Listening, Writing and Speaking, levels B1 to C1.', 'Oʻzbekistondagi Multilevel (CEFR) imtihoni uchun: Reading, Listening, Writing va Speaking, B1 dan C1 gacha.')],
      [T('Is this the official exam?', 'Bu rasmiy imtihonmi?'), T('No. CEFRprep is preparation for the Multilevel exam: the format and timing are the same, and the scores are estimates. The official certificate is given only by the state exam.', 'Yoʻq. CEFRprep Multilevel imtihoniga tayyorlov: format va vaqt bir xil, ballar taxminiy. Rasmiy sertifikatni faqat davlat imtihoni beradi.')],
      [T('How do I buy Premium?', 'Premiumni qanday olaman?'), T('Log in, open Premium, choose a plan and follow the steps on that page.', 'Kiring, Premium sahifasini oching, tarifni tanlang va oʻsha sahifadagi koʻrsatmaga amal qiling.')],
    ];
    const chips = [T('Real exam format', 'Haqiqiy imtihon formati'), T('Explanations in Uzbek', 'Oʻzbekcha izohlar'), T('Writing feedback', 'Writing feedback'), T('Telegram reminders', 'Telegram eslatmalar'), T('Works in Telegram', 'Telegram ichida ishlaydi')];
    app.innerHTML = `<section class="ph"><div class="in"><div>
      <span class="eyb"><i></i>${T('Multilevel / CEFR preparation', 'Multilevel / CEFR tayyorgarlik')}</span>
      <h1>${T('Prepare for Multilevel <span>anywhere</span>. At home, on the way, on your phone.', 'Multilevelʼga <span>istalgan joyda</span> tayyorlaning. Uyda, yoʻlda, telefoningizda.')}</h1>
      <p class="lead">${T('A free level test, a map of every exam part and a daily plan that fixes the weakest one. Explained in Uzbek.', 'Bepul daraja testi, har bir part boʻyicha xarita va eng zaif joyni tuzatadigan kunlik reja. Hammasi oʻzbekcha izohlar bilan.')}</p>
      <div class="cta"><button class="pri big" data-go="welcome">${T('Start free · 1 minute', 'Bepul boshlash · 1 daqiqa')} ${I('arrow-right')}</button><button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button></div>
      <p class="lsub">${I('shield-check')} ${T('No card needed · or try the', 'Karta kerak emas · yoki')} <a href="#" data-go="demo">${T('15-second Speaking demo', '15 soniyalik Speaking demo')} →</a></p>
      ${window.SITE === 'prep' && typeof cloudOn === 'function' && cloudOn() ? '<div class="prslot" id="prSlot"></div>' : ''}
      <div class="stats">${st.map(([n, l, g, ic]) => `<button type="button" data-go="${g}">${I(ic)}<b>${n}</b><span>${l}</span></button>`).join('')}</div>
     </div><div class="art hart pcw"><div id="pcert"><div class="pcf"><img src="brand/cert-sample.webp?v=1" width="720" height="1015" alt="${T('Sample Multilevel certificate: 75 in every skill, level C1', 'Multilevel sertifikat namunasi: har bir koʻnikmada 75, C1 daraja')}" decoding="async"></div></div></div></div></section>
     <section class="pwm" id="pwm"><h2 class="pwmt"><span id="pwmT">CEFRprep</span></h2><div class="pwml" id="pwmL" hidden><i></i>${T('Live on CEFRprep', 'CEFRprep da jonli')}</div><div id="pwmN"></div></section>
     ${window.lskHTML ? lskHTML() : ''}
     ${sec(T('Only on CEFRprep', 'Faqat CEFRprep da'), T('Not another pile of tests: a clear route from your first test to your target.', 'Yana bir test toʻplami emas: birinchi testdan maqsadingizgacha aniq yoʻl.'), `<div class="lsig">${SIG.map(([art, b, sx]) => `<div class="card rv">${art}<b>${b}</b><span>${sx}</span></div>`).join('')}</div><div class="lchips">${chips.map(c => `<span>${I('check')}${c}</span>`).join('')}</div>`)}
     ${sec(T('How it works', 'Qanday ishlaydi'), '', `<ol class="lhow">${H.map(([n, b, sx], i) => `<li class="rv"><span class="hn">${i + 1}</span><span class="fi">${I(n)}</span><b>${b}</b><span>${sx}</span></li>`).join('')}</ol><div style="text-align:center;margin-top:22px"><button class="pri big" data-go="welcome">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></div>`)}
     ${window.lskCalcHTML ? lskCalcHTML() : ''}
     ${sec(T('Prices', 'Narxlar'), T('Start free. Go Premium when you are ready.', 'Bepul boshlang. Tayyor boʻlganingizda Premiumga oʻting.'), `<div class="lp">
       <div class="card rv"><span class="ptag">${T('Free', 'Bepul')}</span><div class="ppr">0 <small>soʻm</small></div><p class="note">${T('Always free, no card needed.', 'Doim bepul, karta kerak emas.')}</p><ul>${li(free)}</ul><button class="big" data-go="welcome">${T('Start free', 'Bepul boshlash')}</button></div>
       <div class="card rv pprem"><span class="ptag">${I('star')} Premium</span><div class="ppr">${som(one ? one.price : plans[0].price)} <small>/ ${T('month', 'oy')}</small></div><p class="note">${plans.filter(p => p !== one).map(p => `${len(p)}: <b>${som(p.price)}</b>`).join(' · ')}</p><ul>${li(prem, 1)}</ul><button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button></div>
     </div>`)}
     <section class="ls"><div class="lq2"><div class="lsh"><h2>${T('Questions', 'Savollar')}</h2><p>${T('Your question is not here? Write to us in Telegram.', 'Savolingiz bu yerda yoʻqmi? Telegramda yozing.')}</p><a class="btn" href="https://t.me/xurshidvdv" target="_blank" rel="noopener">${I('send')} @xurshidvdv</a></div><div class="lq">${Q.map(([q, a]) => `<details class="card"><summary>${q}${I('chevron-right')}</summary><p>${a}</p></details>`).join('')}</div></div></section>
     <section class="lcta"><div><h2>${T('Your next level starts today.', 'Keyingi darajangiz bugundan boshlanadi.')}</h2><p>${T('A 1-minute exercise first, then a free sign-up.', 'Avval 1 daqiqalik mashq, keyin bepul roʻyxatdan oʻtish.')}</p></div><button class="pri big" data-go="welcome">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></section>`;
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
     "Bugungi 20 daqiqani boshlash" (no level yet → level test; a level check half done → continue it; Today done →
     the next useful step: unfinished test → Hafta mocki → next quest); then at most 3 compact tiles: Darajam (+ the
     2-week check when due), streak + XP/stage/quests (game.js fills #pdXp), Hafta mocki (week.js fills #pdWeek);
     centre-group students keep the "Uyga vazifa" banner from hw/hw.js (placed before #pdSlot); a Premium card only when it ends in ≤5 days / just ended
     (sell.js, at #pdSlot); then the section groups Multilevel and Mashq (#pdLinks).
     Moved off home: daily quests + chest + Prepi pet → Yutuqlar page; free-part meter → Premium page; live counts,
     Premium plan card and the Premium banner removed (plan: Men → Mening rejam; Premium: header pill + Men sheet). */
  const DAYMS = 864e5;
  function resumeTest() {
    let best = null;
    [['rdcur', 'rtest', 'Reading', 'book-open'], ['lscur', 'ltest', 'Listening', 'headphones']].forEach(([k, view, name, ic]) => {
      const c = sget(k, null); if (!c || !c.k || !c.start) return;
      const [n, m, p] = String(c.k).split(':'); if (!+n) return;
      const age = Date.now() - c.start; if (age > (m === 'mock' ? 36e5 : 2 * DAYMS)) return;
      if (!best || c.start > best.at) best = { at: c.start, go: view, id: m === 'part' ? `${n}|part|${p}` : `${n}|mock`, t: `${name} · Test ${n}${m === 'part' ? ' · Part ' + p : ''}`, ic };
    });
    return best;
  }
  const LVK = { l: ['3:part:2', '3:part:5'], r: ['3:part:3'] }; /* the level test's own parts (brand/ux.js LEVEL) */
  function didOwnTest() {
    const own = (k, s) => Object.keys(sget(k, {}) || {}).some(x => !LVK[s].includes(x));
    if (own('rdbest', 'r') || own('lsbest', 'l') || Object.keys(sget('wrdone', {}) || {}).length) return true;
    return (sget('patt', []) || []).some(a => !(a && String(a.t) === '3' && a.m === 'part' && LVK[a.s] && Object.keys(a.P || {}).every(p => LVK[a.s].includes('3:part:' + p))));
  }
  function weekOpen() { const W = window.WEEK; return W && (W.r || W.l) && W.ends && Date.parse(W.ends) > Date.now() ? W : null }
  function nextTarget(U, tn) {
    const R = !U.lv && lvlMid() ? sget('route', null) : null;
    if (R && R.i > 0) { const st = R.steps[R.i]; return { k: 'level', ic: 'flag', go: 'level', t: T('Finish the level test', 'Daraja testini yakunlang'), s: T(`${R.i}/${R.steps.length} parts done · next: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`, `${R.i}/${R.steps.length} part tayyor · keyingisi: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`), b: T('Continue', 'Davom etish') + ` (${R.i + 1}/${R.steps.length})` } }
    /* a student with no practice yet starts with the 5-minute part, not the 20-minute level test (2026-12-22: 42% never reached a first test) */
    if (!didOwnTest() && !U.lv && !(sget('rdbest', {}) || {})['1:part:1']) return { k: 'first', ic: 'book-open', go: 'first', t: T('Your first practice', 'Birinchi mashqingiz'), s: T('6 gaps · about 5 min · you see your score at once', '6 ta boʻshliq · taxminan 5 daq · ball darhol chiqadi'), b: T('Start', 'Boshlash') };
    if (!U.lv) return { k: 'level', ic: 'flag', go: 'level', t: T('Take the level test', 'Daraja testini ishlang'), s: T('20 min · 3 short parts · estimated 0–75 score and your level map', '20 daq · 3 ta qisqa part · taxminiy 0–75 ball va daraja xaritangiz'), b: T('Start the level test', 'Daraja testini boshlash') };
    if (!didOwnTest()) return { k: 'first', ic: 'book-open', go: 'rtest', id: '1|part|1', t: T('Your first Reading part', 'Birinchi Reading partingiz'), s: T('Test 1 · Part 1 · free · about 6 min', 'Test 1 · Part 1 · bepul · taxminan 6 daq'), b: T('Start Part 1', 'Part 1 ni boshlash') };
    /* 2-week level checkpoint (brand/check.js): only with a level AND an own test, never inside a test; "Keyinroq" = 2 days */
    const ck = window.chkDue ? chkDue() : null;
    if (ck && ck.cont) return { k: 'chk', ic: 'clipboard-check', go: 'chk', t: T('Finish your level check', 'Daraja tekshiruvini yakunlang'), s: T(`${ck.i}/${ck.n} parts done`, `${ck.i}/${ck.n} part tayyor`), b: T('Continue the level check', 'Tekshiruvni davom ettirish') };
    if (tn < 3) return { k: 'today', ic: 'zap', go: 'today', t: T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), s: T('Old mistakes, your weakest part, new words', 'Eski xatolar, eng zaif part, yangi soʻzlar') + (tn ? ` · ${tn}/3` : ''), b: tn ? T('Continue today\'s 20 minutes', 'Bugungi 20 daqiqani davom ettirish') : T('Start today\'s 20 minutes', 'Bugungi 20 daqiqani boshlash') };
    const done = T('Today is done!', 'Bugun bajarildi!');
    const r = resumeTest(); if (r) return { k: 'resume', ic: r.ic, go: r.go, id: r.id, t: done, s: T('Unfinished: ', 'Tugallanmagan: ') + esc(r.t), b: T('Continue the test', 'Testni davom ettirish') };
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
  /* one compact strip instead of four cards (2026-12-14 review: "home diet"); an empty value shows the next step, never a bare "—" */
  function statTiles(U, lvV, s) {
    const ck = U.lv && window.chkDue ? chkDue() : null, due = ck && ck.due && !ck.cont;
    /* home v4 (2026-12-20, Islamov picked layout 4): one strip of 3 cells, icon box + value + "label · detail" (week.js builds #pdWeek the same way) */
    const t = (cls, attr, ic, l, v, sub) => `<button type="button" class="pdm ${cls}" ${attr}><span class="pdi">${I(ic)}</span><span class="pdmb"><b class="pdmv">${v}</b><small><span class="pdl">${l}</span><span class="pdd"${cls === 'pdm-str' ? ' id="pdXp"' : ''}>${sub}</span></small></span></button>`;
    return `<div class="card pd4s">`
      + t('pdm-lv' + (due ? ' pdm-due' : ''), `data-go="${due ? 'chk' : lvV != null ? 'score' : 'level'}"`, 'graduation-cap', T('My level', 'Darajam'), lvV != null ? `${lvV}<small>/75</small>` : '—', due ? T('Time for a level check', 'Tekshiruv vaqti keldi') : lvV != null ? `${esc(lvLbl(lvV))} · ${T('estimate', 'taxminiy')}` : T('take the level test', 'daraja testini ishlang'))
      + t('pdm-str', 'data-go="yutuqlar"', 'flame', T('Streak', 'Ketma-ket'), `${s.n}<small> ${T(s.n === 1 ? 'day' : 'days', 'kun')}</small>`, 'XP')
      + `<span id="pdWeek" hidden></span></div>`;
  }
  /* the section groups (same items as the Multilevel and Mashq menus) */
  function linkRow() {
    const C = window.prepCats ? prepCats() : { ml: [], ex: [] };
    /* home v4: big section cards (icon, name, what is inside, "Ochish →") */
    const grp = (ic, h, items) => items.length ? `<h2 class="pdsh">${I(ic)}${h}</h2><div class="pd4k">${items.map(([go, ic2, c, name, sub]) => `<button type="button" data-go="${go}" style="--c:${c}"><span class="pd4ki">${I(ic2)}</span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}<span class="pd4go">${T('Open', 'Ochish')} ${I('arrow-right')}</span></button>`).join('')}</div>` : '';
    /* 2026-12-15 Islamov: home shows Premium instead of the Mashq group (Mashq stays in the tab bar / menu); Premium students see their status + Uzaytirish */
    return `<section class="pdsec" id="pdLinks" aria-label="${T('Sections', 'Boʻlimlar')}">${grp('layers', 'Multilevel', C.ml || [])}${premRow()}</section>`;
  }
  function premRow() { return `<h2 class="pdsh">${I('star')}Premium</h2>${premCard()}` }
  function premCard() {
    if (pmOn()) {
      let u = null; try { u = typeof RD !== 'undefined' && RD.me && RD.me.until ? new Date(RD.me.until) : null } catch (e) { }
      const left = u && !isNaN(u) ? Math.max(0, Math.ceil((u - Date.now()) / 864e5)) : null;
      return `<div class="card pdpm on" id="pdPrem"><div><b>${I('circle-check')} ${T('You have Premium', 'Sizda Premium bor')}</b><small>${u && !isNaN(u) ? `${T('until ' + u.toLocaleDateString('ru-RU'), u.toLocaleDateString('ru-RU') + ' gacha')} · ${T(left + ' days left', left + ' kun qoldi')}` : T('All tests and mocks are open', 'Barcha testlar va mocklar ochiq')}</small></div><button class="big prembtn" data-go="premium">${I('star')} ${T('Extend', 'Uzaytirish')}</button></div>`;
    }
    const P = (window.PM && PM.cfg && PM.cfg.plans || []).filter(p => p && p.price > 0), dd = p => +(p.d || p.m * 30), rec = window.pmRec ? pmRec() : null, fit = rec && P.find(p => dd(p) === rec.d), low = P.length ? Math.min(...P.map(p => p.price)) : 20000;
    let mi = null; try { mi = window.prepMine ? prepMine() : null } catch (e) { } /* the student's own result (brand/sell.js) */
    return `<div class="card pdpm" id="pdPrem"><div><b>${mi ? mi.head : T('All tests, full mocks and your personal plan', 'Barcha testlar, toʻliq mocklar va shaxsiy reja')}</b><small>${mi ? mi.short + ' · ' : ''}<span style="white-space:nowrap">${fit ? `${T('Best for you', 'Sizga mos')}: ${pmName(fit)} · ${som(fit.price)}` : T(`3 plans from ${som(low)}`, `3 ta tarif, ${som(low)}dan`)}</span></small></div><button class="big prembtn" data-go="premium">${I('star')} ${T('Get Premium', 'Premium olish')}</button></div>`;
  }
  function dashboard(me) {
    const first = esc(me.name.trim().split(/\s+/)[0]);
    const s = streak();
    const U = window.uxInfo ? uxInfo() : { tried: true, today: { s: [0, 0, 0] } };
    const tn = (U.today.s || []).filter(Boolean).length;
    /* no estimate from 1–2 level-test parts ("0/75 · B1 dan past" after one part scared students): only a finished level test or own tests */
    const lvV = U.lv ? U.lv.v : (U.eR || U.eL) && !lvlMid() && didOwnTest() ? Math.round(((U.eR ? U.eR.v : 0) + (U.eL ? U.eL.v : 0)) / ((U.eR ? 1 : 0) + (U.eL ? 1 : 0))) : null;
    /* home v4 (2026-12-20): the main button card sits in the hero (right on desktop, under the greeting on phones) */
    app.innerHTML = `<section class="pdh pdhc pd4h"><div class="in"><div>
      <span class="eyb"><i></i>${dateLbl()}</span>
      <h1>${T('Hello', 'Salom')}, <span>${first}</span>!</h1>
      <div class="achips"><span id="pdExamChip" hidden></span></div>
     </div>${nextCard(U, tn)}</div></section>
     <div class="pdg pd4g">${statTiles(U, lvV, s)}</div>
     <span id="pdSlot"></span>
     ${linkRow()}<span id="pdEnd"></span>`;
    const bindNx = () => { const ng = $q('#pdNxGo'); if (ng) { const x = nextTarget(U, tn); if (x.fn) ng.onclick = () => { ng.disabled = true; x.fn() } } };
    bindNx();
    /* week.js calls this when the weekly mock data arrives: the main button may now point to Hafta mocki */
    window.prepRedoNext = () => { const el = $q('#pdNext'); if (!el || cv() !== 'home') return; const h = nextCard(U, tn); if (el.outerHTML !== h) { el.outerHTML = h; bindNx() } };
    if (window.prepExtra) prepExtra('dashboard');
    premTab();
    reveal();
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
  const tabOf = v => { const g = v === 'teacher' ? '' : ['home', 'check', 'welcome'].includes(v) ? 'home' : TABG[window.prepGroupOf ? prepGroupOf(v) : ''] || 'home'; return g === 'live' && !pmOn() ? 'ml' : g };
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
  function closeSheet() { const s = $q('#psheet'); if (!s) return; s.classList.remove('open'); document.querySelectorAll('#tabbar [aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false')); setTimeout(() => { if (!s.classList.contains('open')) s.hidden = true }, 260) }
  function openSheet(k) {
    let s = $q('#psheet');
    if (!s) { s = document.createElement('div'); s.id = 'psheet'; s.hidden = true; s.innerHTML = '<div class="shb"></div><div class="shp" role="dialog" aria-modal="true"><span class="shg"></span><h3></h3><div class="shl"></div></div>'; document.body.appendChild(s);
      s.querySelector('.shb').onclick = closeSheet; s.addEventListener('click', e => { if (e.target.closest('[data-go]')) closeSheet(); if (e.target.closest('#shTheme')) { window.prepToggleTheme && prepToggleTheme(); closeSheet() } }) }
    if (s.classList.contains('open') && s.dataset.k === k) return closeSheet();
    s.dataset.k = k; s.querySelector('h3').textContent = SHT()[k]; s.querySelector('.shl').innerHTML = sheetItems(k);
    s.hidden = false; requestAnimationFrame(() => s.classList.add('open'));
    document.querySelectorAll('#tabbar [data-sheet]').forEach(b => b.setAttribute('aria-expanded', b.dataset.sheet === k));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet() });
  /* new students see a shorter menu (Bugun · Testlar · Premium · Men) until they take the level test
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
    const on = !(window.isT && isT());
    document.body.classList.toggle('tabon', on);
    closeSheet();
    if (!on) { if (bar) bar.remove(); return }
    if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar ptab'; document.body.appendChild(bar);
      bar.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) openSheet(b.dataset.sheet) }) }
    bar.setAttribute('aria-label', T('Main menu', 'Asosiy menyu'));
    /* max 5 tabs (fits 360 px): non-Premium students keep a Premium tab; their "Jonli" items move into the Multilevel sheet */
    const me = window.ME && ME(), simple = prepSimple(), cur = view === 'premium' && (simple || !pmOn()) ? 'premium' : tabOf(view);
    document.body.classList.toggle('psimple', simple);
    const t = simple
      ? [['home', 'house', T('Today', 'Bugun')], ['ml', 'layers', T('Tests', 'Testlar'), 1], ['premium', 'star', 'Premium'], ['me', 'user', me ? esc(me.name.split(' ')[0]) : T('Me', 'Men'), 1]]
      : [['home', 'house', T('Home', 'Bosh')], ['ml', 'layers', 'Multilevel', 1]].concat(window.prepCats && (prepCats().live || []).length && pmOn() ? [['live', 'zap', T('Live', 'Jonli'), 1]] : [], [['ex', 'puzzle', T('Practice', 'Mashq'), 1]], pmOn() ? [] : [['premium', 'star', 'Premium']], [['me', 'user', me ? esc(me.name.split(' ')[0]) : T('Me', 'Men'), 1]]);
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
