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
(function () {
  const $q = s => document.querySelector(s);
  const cv = () => window.__curView ? __curView() : 'home';
  const I = (n, c) => window.LI ? LI(n, c) : '';

  /* ---------- theme: light / dark / follows the phone ---------- */
  const TK = 'mls_theme', sys = matchMedia('(prefers-color-scheme: dark)');
  const pref = () => { try { return localStorage.getItem(TK) } catch (e) { return null } };
  const isDark = () => document.documentElement.dataset.pt === 'dark';
  function applyTheme() {
    const p = pref(), d = p ? p === 'dark' : true; // 2026-12-13 Aurora: night theme is the default; a saved 'light' choice is kept
    document.documentElement.dataset.pt = d ? 'dark' : 'light';
    const m = $q('meta[name=theme-color]'); if (m) m.content = d ? '#081426' : '#0f2a4a';
    const b = document.getElementById('thBtn');
    if (b) { b.innerHTML = I(d ? 'sun' : 'moon'); const l = window.T ? T(d ? 'Light mode' : 'Dark mode', d ? 'Yorugʻ rejim' : 'Qorongʻi rejim') : 'Theme'; b.title = l; b.setAttribute('aria-label', l) }
  }
  applyTheme();
  sys.addEventListener && sys.addEventListener('change', applyTheme);
  window.prepToggleTheme = function () {
    const d = !isDark(); try { localStorage.setItem(TK, d ? 'dark' : 'light') } catch (e) { }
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
    /* hero proof: what the student gets after the 20-minute test (sample numbers, labelled as an example) */
    const RP = [['P1', 88], ['P2', 74], ['P3', 38], ['P4', 63], ['P5', 81]], LP = [['P1', 83], ['P2', 69], ['P3', 77], ['P4', 56], ['P5', 72], ['P6', 64]];
    const col = v => v >= 70 ? '#3ddc97' : v >= 55 ? '#FFB547' : '#ff6b70';
    const bars = a => a.map(([p, v], i) => `<div><span>${p}</span><i><b style="--w:${v}%;background:${col(v)};animation-delay:${.05 * i}s"></b></i></div>`).join('');
    const proof = `<div class="hmap" aria-label="${T('Example level map', 'Daraja xaritasi namunasi')}"><div class="hmh"><span>${I('map')} ${T('Level map', 'Daraja xaritasi')}</span><em>${T('example', 'namuna')}</em></div>
      <div class="hms"><div><small>${T('Estimated score', 'Taxminiy ball')}</small><b>47<i>/75</i></b></div><span class="lv">B2</span></div>
      <div class="hmc"><div><small>Reading</small>${bars(RP)}</div><div><small>Listening</small>${bars(LP)}</div></div>
      <div class="hmw">${I('target')}<span><b>${T('Weakest: Reading Part 3', 'Eng zaif: Reading Part 3')}</b>${T('costs you ~8 points', 'sizga ~8 ball yoʻqotmoqda')}</span></div>
      <div class="hmf">${I('zap')} ${T('Today\'s 20 minutes start there', 'Bugungi 20 daqiqa shu yerdan boshlanadi')}</div></div>`;
    /* the three things only CEFRprep does, each with a tiny picture of the screen */
    const mapArt = `<div class="lsa lsa-map">${[['P1', 88, '#12a36b'], ['P2', 72, '#f5b700'], ['P3', 34, '#e5484d'], ['P4', 61, '#f5b700'], ['P5', 80, '#12a36b']].map(([p, v, c]) => `<div><span>${p}</span><i><b style="width:${v}%;background:${c}"></b></i><em>${v}%</em></div>`).join('')}<small>${I('target')} ${T('Part 3 costs you ~8 points', 'Part 3 sizga ~8 ball yoʻqotmoqda')}</small></div>`;
    const bookArt = `<div class="lsa lsa-book"><span class="tg">Reading · Part 3</span><p>${T('Paragraph C: which heading fits?', 'C paragraf: qaysi sarlavha mos?')}</p><div><s>F</s>${I('arrow-right')}<b>D</b></div><small>${T('Comes back in 3 days', '3 kundan keyin qaytadi')}</small></div>`;
    const dayArt = `<div class="lsa lsa-day">${[[1, T('5 old mistakes', '5 ta eski xato'), 1], [2, 'Listening · Part 5', 1], [3, T('5 words', '5 ta soʻz'), 0]].map(([n, t, ok]) => `<div class="${ok ? 'ok' : ''}"><i>${ok ? I('check') : n}</i>${t}</div>`).join('')}</div>`;
    const SIG = [
      [mapArt, T('Level map', 'Daraja xaritasi'), T('Every part of Reading and Listening on one screen: how you do and how many points each part costs you. You know exactly what to fix first.', 'Reading va Listening ning har bir parti bitta ekranda: qanday ishlayapsiz va har bir part sizga necha ball yoʻqotmoqda. Avval nimani tuzatishni aniq bilasiz.')],
      [bookArt, T('Mistake book', 'Xato daftari'), T('Every wrong answer is saved with its explanation in Uzbek and asked again 1, 3 and 7 days later, until you get it right.', 'Har bir xato oʻzbekcha izohi bilan saqlanadi va 1, 3, 7 kundan keyin qayta soʻraladi, toʻgʻri javob bermaguningizcha.')],
      [dayArt, T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), T('One button a day: your old mistakes, your weakest part and new words. The Telegram bot reminds you at 19:00.', 'Kuniga bitta tugma: eski xatolar, eng zaif part va yangi soʻzlar. Telegram bot soat 19:00 da eslatadi.')],
    ];
    const H = [
      ['clipboard-list', T('Answer 5 questions', '5 ta savolga javob bering'), T('Your target, exam date and what is hard. One minute, no sign-up.', 'Maqsad, imtihon sanasi va nima qiyinligi. Bir daqiqa, roʻyxatdan oʻtmasdan.')],
      ['flag', T('Take the 20-minute level test', '20 daqiqalik daraja testini ishlang'), T('3 short parts give your estimated 0–75 score and your level map.', '3 ta qisqa part taxminiy 0–75 balingizni va daraja xaritangizni beradi.')],
      ['zap', T('Practise 20 minutes a day', 'Har kuni 20 daqiqa mashq qiling'), T('Today\'s 20 minutes fixes the parts that cost you the most.', '"Bugungi 20 daqiqa" eng koʻp ball yoʻqotayotgan joylarni tuzatadi.')],
    ];
    const dd = p => +(p && (p.d || p.m * 30)) || 0, len = p => { const d = dd(p); return d % 30 ? d + ' ' + T('days', 'kun') : d / 30 + ' ' + T(d === 30 ? 'month' : 'months', 'oy') };
    const P = (window.PM && PM.cfg && PM.cfg.plans || []).filter(p => p && dd(p) > 0 && p.price > 0).sort((a, b) => dd(a) - dd(b));
    const plans = P.length ? P : [{ d: 15, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
    const free = [T('Level test, My level, Review (mistakes and words), Today\'s 20 minutes', 'Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa'), T('3 Reading and 3 Listening tests', '3 ta Reading va 3 ta Listening test'), T('3 Writing checks with feedback', '3 ta Writing tekshiruvi, feedback bilan'), T('5 Speaking practice topics', '5 ta Speaking mashq mavzusi'), T('First grammar lessons and graded articles', 'Birinchi grammatika darslari va darajali maqolalar')];
    const prem = [T('All tests in every section', 'Har boʻlimda barcha testlar'), T('Full mocks with timing', 'Vaqtli toʻliq mocklar'), T('All Speaking topics, sample answers, idioms', 'Barcha Speaking mavzulari, namuna javoblar, iboralar'), T('Personal monthly plan + Telegram bot', 'Shaxsiy oylik reja + Telegram bot'), T('Full My words queue, progress chart, questions about feedback', 'Toʻliq Lugʻatim, progress grafigi, feedback boʻyicha savollar')];
    const li = (a, ok) => a.map(x => `<li>${I(ok ? 'circle-check' : 'check')}<span>${x}</span></li>`).join('');
    const one = plans.find(p => dd(p) === 30);
    const Q = [
      [T('Is it free?', 'Bepulmi?'), T('Yes. The level test, My level, Review (mistakes and words), Today\'s 20 minutes and part of every section are free forever. Premium opens all tests, full mocks and the personal monthly plan.', 'Ha. Daraja testi, Darajam, Takrorlash (xatolar va soʻzlar), Bugungi 20 daqiqa va har bir boʻlimning bir qismi doim bepul. Premium barcha testlar, toʻliq mocklar va shaxsiy oylik rejani ochadi.')],
      [T('Does it work on a phone?', 'Telefonda ishlaydimi?'), T('Yes. It opens in any browser and inside Telegram; there is a menu at the bottom on phones.', 'Ha. Istalgan brauzerda va Telegram ichida ochiladi, telefonda pastki menyu bor.')],
      [T('Which exam is it for?', 'Qaysi imtihon uchun?'), T('The Multilevel (CEFR) exam in Uzbekistan: Reading, Listening, Writing and Speaking, levels B1 to C1.', 'Oʻzbekistondagi Multilevel (CEFR) imtihoni uchun: Reading, Listening, Writing va Speaking, B1 dan C1 gacha.')],
      [T('How do I buy Premium?', 'Premiumni qanday olaman?'), T('Log in, open Premium, choose a plan and follow the steps on that page.', 'Kiring, Premium sahifasini oching, tarifni tanlang va oʻsha sahifadagi koʻrsatmaga amal qiling.')],
    ];
    const chips = [T('Real exam format', 'Haqiqiy imtihon formati'), T('Explanations in Uzbek', 'Oʻzbekcha izohlar'), T('Writing feedback', 'Writing feedback'), T('Telegram reminders', 'Telegram eslatmalar'), T('Works in Telegram', 'Telegram ichida ishlaydi')];
    app.innerHTML = `<section class="ph"><div class="in"><div>
      <span class="eyb"><i></i>${T('Multilevel / CEFR preparation', 'Multilevel / CEFR tayyorgarlik')}</span>
      <h1>${T('Which part costs you points? Find out in <span>20 minutes</span>.', 'Qaysi partda ball yoʻqotyapsiz? <span>20 daqiqada</span> bilib oling.')}</h1>
      <p class="lead">${T('A free level test, a map of every exam part and a daily plan that fixes the weakest one. Explained in Uzbek.', 'Bepul daraja testi, har bir part boʻyicha xarita va eng zaif joyni tuzatadigan kunlik reja. Hammasi oʻzbekcha izohlar bilan.')}</p>
      <div class="cta"><button class="pri big" data-go="welcome">${T('Free level test · 20 min', 'Bepul daraja testi · 20 daqiqa')} ${I('arrow-right')}</button></div>
      <p class="lsub">${I('shield-check')} ${T('No card needed · or try the', 'Karta kerak emas · yoki')} <a href="#" data-go="demo">${T('15-second Speaking demo', '15 soniyalik Speaking demo')} →</a></p>
      <div class="hproof-m">${proof}</div>
      <div class="stats">${st.map(([n, l, g, ic]) => `<button type="button" data-go="${g}">${I(ic)}<b>${n}</b><span>${l}</span></button>`).join('')}</div>
     </div><div class="art hart"><div class="hphone">${proof}</div></div></div></section>
     ${sec(T('Only on CEFRprep', 'Faqat CEFRprep da'), T('Not another pile of tests: a clear route from your first test to your target.', 'Yana bir test toʻplami emas: birinchi testdan maqsadingizgacha aniq yoʻl.'), `<div class="lsig">${SIG.map(([art, b, sx]) => `<div class="card rv">${art}<b>${b}</b><span>${sx}</span></div>`).join('')}</div><div class="lchips">${chips.map(c => `<span>${I('check')}${c}</span>`).join('')}</div>`)}
     ${sec(T('How it works', 'Qanday ishlaydi'), '', `<ol class="lhow">${H.map(([n, b, sx], i) => `<li class="rv"><span class="hn">${i + 1}</span><span class="fi">${I(n)}</span><b>${b}</b><span>${sx}</span></li>`).join('')}</ol><div style="text-align:center;margin-top:22px"><button class="pri big" data-go="welcome">${T('Start with 5 questions', '5 ta savoldan boshlash')} ${I('arrow-right')}</button></div>`)}
     ${sec(T('Prices', 'Narxlar'), T('Start free. Go Premium when you are ready.', 'Bepul boshlang. Tayyor boʻlganingizda Premiumga oʻting.'), `<div class="lp">
       <div class="card rv"><span class="ptag">${T('Free', 'Bepul')}</span><div class="ppr">0 <small>soʻm</small></div><p class="note">${T('Always free, no card needed.', 'Doim bepul, karta kerak emas.')}</p><ul>${li(free)}</ul><button class="big" data-go="welcome">${T('Start free', 'Bepul boshlash')}</button></div>
       <div class="card rv pprem"><span class="ptag">${I('star')} Premium</span><div class="ppr">${som(one ? one.price : plans[0].price)} <small>/ ${T('month', 'oy')}</small></div><p class="note">${plans.filter(p => p !== one).map(p => `${len(p)}: <b>${som(p.price)}</b>`).join(' · ')}</p><ul>${li(prem, 1)}</ul><button class="pri big" data-go="premium">${T('See Premium', 'Premiumni koʻrish')} ${I('arrow-right')}</button></div>
     </div>`)}
     ${sec(T('Questions', 'Savollar'), '', `<div class="lq">${Q.map(([q, a]) => `<details class="card"><summary>${q}${I('chevron-right')}</summary><p>${a}</p></details>`).join('')}</div>`)}
     <section class="lcta"><div><h2>${T('Your next level starts today.', 'Keyingi darajangiz bugundan boshlanadi.')}</h2><p>${T('Five questions, then the level test.', 'Beshta savol, keyin daraja testi.')}</p></div><button class="pri big" data-go="welcome">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></section>`;
    reveal();
    if (window.prepLandingAfter) try { prepLandingAfter() } catch (e) { console.warn(e) }
    if (!P.length && typeof pmState === 'function' && typeof cloudOn === 'function' && cloudOn()) within(pmState(), 5000).then(() => { if (cv() === 'home' && !ME() && PM.cfg && (PM.cfg.plans || []).length) landing() });
  }

  const dateLbl = () => { const d = new Date(Date.now() + 5 * 36e5), wd = d.getUTCDay(), m = d.getUTCMonth(), n = d.getUTCDate();
    if (LANG() !== 'uz') return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd] + ', ' + n + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
    return ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'][wd] + ', ' + n + '-' + ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][m] };
  /* ---------- dashboard (logged in), compact since 2026-12-13 (Islamov: "too packed on the phone") ----------
     Above the fold on a phone: hero (greeting + chips) and ONE "Keyingi qadam" card with the only .pri button.
     Its target is computed: no level → level test; level but no test of their own yet → first free Reading part;
     else Today's 20 minutes (when Today is done → the next daily quest). Daily quests (+ Prepi) come next (game.js /
     live.js), then four small stat tiles, Premium cards (sell.js), and one row of section links (Multilevel, Duel,
     Jonli, Mashq, app install). The exam date is a chip in the hero (grow.js). Nothing was removed, only moved. */
  const LVK = { l: ['3:part:2', '3:part:5'], r: ['3:part:3'] }; /* the level test's own parts (brand/ux.js LEVEL) */
  function didOwnTest() {
    const own = (k, s) => Object.keys(sget(k, {}) || {}).some(x => !LVK[s].includes(x));
    if (own('rdbest', 'r') || own('lsbest', 'l') || Object.keys(sget('wrdone', {}) || {}).length) return true;
    return (sget('patt', []) || []).some(a => !(a && String(a.t) === '3' && a.m === 'part' && LVK[a.s] && Object.keys(a.P || {}).every(p => LVK[a.s].includes('3:part:' + p))));
  }
  function nextTarget(U, tn) {
    const R = !U.lv && lvlMid() ? sget('route', null) : null;
    if (R && R.i > 0) { const st = R.steps[R.i]; return { k: 'level', ic: 'flag', go: 'level', t: T('Finish the level test', 'Daraja testini yakunlang'), s: T(`${R.i}/${R.steps.length} parts done · next: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`, `${R.i}/${R.steps.length} part tayyor · keyingisi: ${st.s === 'r' ? 'Reading' : 'Listening'} Part ${st.p}`), b: T('Continue', 'Davom etish') + ` (${R.i + 1}/${R.steps.length})` } }
    if (!U.lv) return { k: 'level', ic: 'flag', go: 'level', t: T('Take the level test', 'Daraja testini ishlang'), s: T('20 min · 3 short parts · estimated 0–75 score and your level map', '20 daq · 3 ta qisqa part · taxminiy 0–75 ball va daraja xaritangiz'), b: T('Start the level test', 'Daraja testini boshlash') };
    if (!didOwnTest()) return { k: 'first', ic: 'book-open', go: 'rtest', id: '1|part|1', t: T('Your first Reading part', 'Birinchi Reading partingiz'), s: T('Test 1 · Part 1 · free · about 6 min', 'Test 1 · Part 1 · bepul · taxminan 6 daq'), b: T('Start Part 1', 'Part 1 ni boshlash') };
    /* 2-week level checkpoint (brand/check.js): only with a level AND an own test, never inside a test; "Keyinroq" = 2 days */
    const ck = window.chkDue ? chkDue() : null;
    if (ck && ck.cont) return { k: 'chk', ic: 'clipboard-check', go: 'chk', t: T('Finish your level check', 'Daraja tekshiruvini yakunlang'), s: T(`${ck.i}/${ck.n} parts done · about 5–10 min left`, `${ck.i}/${ck.n} part tayyor · taxminan 5–10 daq qoldi`), b: T('Continue', 'Davom etish') };
    if (ck && ck.due) return { k: 'chk', later: 1, ic: 'clipboard-check', go: 'chk', t: T('Time for your level check', 'Daraja tekshiruvi vaqti keldi'), s: T('2 weeks have passed · 2 short parts · about 10–15 min · see how your score moved', '2 hafta oʻtdi · 2 ta qisqa part · taxminan 10–15 daq · balingiz qanday oʻzgarganini koʻring'), b: T('Start the check', 'Tekshiruvni boshlash') };
    if (tn < 3) return { k: 'today', ic: 'zap', go: 'today', t: T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), s: T('Old mistakes, your weakest part, new words', 'Eski xatolar, eng zaif part, yangi soʻzlar'), b: tn ? T('Continue', 'Davom etish') + ` · ${tn}/3` : T('Start', 'Boshlash') };
    const q = window.prepNextStep ? prepNextStep() : null;
    return q ? { k: 'more', ic: q.ic || 'sparkles', go: q.go, id: q.id, fn: q.fn, t: T('Today is done! One more?', 'Bugun bajarildi! Yana bittami?'), s: esc(q.t) + (q.sub ? ' · ' + esc(q.sub) : ''), b: T('Start', 'Boshlash') }
      : { k: 'done', ic: 'party-popper', go: 'reading', t: T('Today is done. Great work!', 'Bugun bajarildi. Barakalla!'), s: T('Come back tomorrow, or do one more part.', 'Ertaga qayting yoki yana bitta part ishlang.'), b: T('One more part', 'Yana bitta part') };
  }
  function nextCard(U, tn) {
    const x = nextTarget(U, tn), TS = (U.today && U.today.s) || [0, 0, 0];
    const S = x.k === 'level' ? [[!!U.onb, 'clipboard-list', T('Target', 'Maqsad'), 'welcome'], [false, 'flag', T('Level test', 'Daraja testi')], [false, 'zap', T('Today\'s 20 min', 'Bugungi 20 daq')]]
      : x.k === 'today' ? [[TS[0], 'repeat', T('Mistakes', 'Xatolar')], [TS[1], 'target', T('Weak part', 'Zaif part')], [TS[2], 'layers', T('Words', 'Soʻzlar')]] : null;
    const cur = S ? S.findIndex(s => !s[0]) : -1;
    const steps = S ? `<ol class="pdnxs">${S.map(([ok, ic, l, g], i) => `<li class="${ok ? 'ok' : i === cur ? 'cur' : ''}">${g && !ok ? `<button type="button" data-go="${g}">` : '<span>'}${I(ok ? 'check' : ic)}${l}${g && !ok ? '</button>' : '</span>'}</li>`).join('')}</ol>` : '';
    return `<div class="card pdnx" id="pdNext"><div class="pdl">${I('sparkles')}${T('Next step', 'Keyingi qadam')}</div>
      <div class="pdnxr"><span class="pdnxi">${I(x.ic)}</span><span><b>${x.t}</b><small>${x.s}</small></span></div>${steps}
      <div class="pdnxa"><button class="pri big" ${x.fn ? 'id="pdNxGo"' : `data-go="${x.go}"${x.id ? ` data-id="${esc(x.id)}"` : ''}`}>${x.b} ${I('arrow-right')}</button>${x.later ? `<button type="button" class="sm" id="pdNxLater">${T('Later', 'Keyinroq')}</button>` : ''}</div></div>`;
  }
  /* one compact strip instead of four cards (2026-12-14 review: "home diet"); an empty value shows the next step, never a bare "—" */
  function statTiles(U, lvV, s) {
    const dots = [...Array(7)].map((_, i) => { const d = DAY() - (DAY() + 3) % 7 + i, P = sget('pdays', []); return `<i class="${P.includes(d) ? 'on' : ''}${d === DAY() ? ' td' : ''}"></i>` }).join('');
    const t = (cls, attr, ic, l, v, sub) => `<button type="button" class="pdm ${cls}" ${attr}><span class="pdl">${I(ic)}${l}</span>${v == null ? `<span class="pdme">${T('Start a test', 'Testni boshlash')} ${I('arrow-right')}</span>` : `<b class="pdmv">${v}</b>`}<small>${sub}</small></button>`;
    const weak = U.w && U.w.lost && !lvlMid(); /* not from a half-done level test */
    return `<div class="card pdms" role="group" aria-label="${T('My progress', 'Natijalarim')}">`
      + t('pdm-lv', `data-go="${lvV != null ? 'score' : 'level'}"`, 'graduation-cap', T('My level', 'Darajam'), lvV != null ? `${lvV}<small>/75</small>` : null, lvV != null ? `${esc(lvLbl(lvV))} · ${T('estimate', 'taxminiy')}` : T('level test', 'daraja testi'))
      + t('pdm-wk', weak ? 'id="pdWeak"' : `data-go="rtest" data-id="1|part|1"`, 'target', T('Weakest', 'Eng zaif'), weak ? `−${U.w.lost}<small> ${T('pts', 'ball')}</small>` : null, weak ? esc(`${U.wname.split(' · ')[0]} · ${Math.round(U.w.acc * 100)}%`) : T('after a part', 'partdan keyin'))
      + t('pdm-mb', `data-go="mistakes"${U.due ? ' data-id="quiz"' : ''}`, 'repeat', T('Mistakes', 'Xatolar'), U.mb || 0, U.due ? T(`${U.due} to review`, `${U.due} ta takrorlash`) : T('none due', 'bugun yoʻq'))
      + t('pdm-str', 'data-go="yutuqlar"', 'flame', T('Streak', 'Ketma-ket'), `${s.n}<small> ${T(s.n === 1 ? 'day' : 'days', 'kun')}</small>`, `<span class="wkd">${dots}</span>`)
      + `</div>`;
  }
  function linkRow() {
    const C = window.prepCats ? prepCats() : { live: [] }, live = (C.live || []).length;
    const L = [['ml', 'layers', 'Multilevel', 1], ['duel', 'swords', T('Duel', 'Duel')], live ? ['live', 'zap', T('Live', 'Jonli'), 1] : null, ['ex', 'puzzle', T('Practice', 'Mashq'), 1], ['plan', 'calendar-days', T('My plan', 'Rejam')]].filter(Boolean);
    return `<nav class="pdlk" id="pdLinks" aria-label="${T('Sections', 'Boʻlimlar')}">${L.map(([k, ic, l, sh]) => `<button type="button" ${sh ? `data-sheet="${k}" aria-haspopup="dialog"` : `data-go="${k}"`}><span class="pdlki">${I(ic)}</span><span>${l}</span></button>`).join('')}</nav>`;
  }
  function dashboard(me) {
    const first = esc(me.name.trim().split(/\s+/)[0]);
    const s = streak();
    const U = window.uxInfo ? uxInfo() : { tried: true, today: { s: [0, 0, 0] } };
    const tn = (U.today.s || []).filter(Boolean).length;
    /* no estimate from 1–2 level-test parts ("0/75 · B1 dan past" after one part scared students): only a finished level test or own tests */
    const lvV = U.lv ? U.lv.v : (U.eR || U.eL) && !lvlMid() && didOwnTest() ? Math.round(((U.eR ? U.eR.v : 0) + (U.eL ? U.eL.v : 0)) / ((U.eR ? 1 : 0) + (U.eL ? 1 : 0))) : null;
    app.innerHTML = `<section class="pdh pdhc"><div class="in"><div>
      <span class="eyb"><i></i>${dateLbl()}</span>
      <h1>${T('Hello', 'Salom')}, <span>${first}</span>!</h1>
      <div class="achips"><span class="fl">${I('flame')}${s.n} ${T(s.n === 1 ? 'day' : 'days', 'kun')}</span>${lvV != null ? `<button type="button" class="lv" data-go="score">${I('gauge')}${lvV}/75 · ${esc(lvLbl(lvV))} (${T('estimate', 'taxminiy')})</button>` : ''}<span id="pdExamChip" hidden></span></div>
     </div></div></section>
     <div class="pdg pdgc">${nextCard(U, tn)}</div>
     ${statTiles(U, lvV, s)}
     <div class="card pdt pd-today" id="pdToday" hidden></div>
     ${linkRow()}<span id="pdEnd"></span>${window.prepBanner ? prepBanner() : ''}`;
    const pw = $q('#pdWeak'); if (pw && U.w) pw.onclick = () => { pw.disabled = true; uxPractise(U.w.s, U.w.p) };
    const ng = $q('#pdNxGo'); if (ng) { const x = nextTarget(U, tn); if (x.fn) ng.onclick = () => { ng.disabled = true; x.fn() } }
    const lk = $q('#pdLinks'); if (lk) lk.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) openSheet(b.dataset.sheet) });
    if (window.prepExtra) prepExtra('dashboard');
    reveal();
    fillDash(me);
  }
  const lvLbl = v => v >= 65 ? 'C1' : v >= 51 ? 'B2' : v >= 38 ? 'B1' : T('below B1', 'B1 dan past');
  /* Premium personal plan: today's task from the plan (only shown to Premium students) */
  async function fillDash(me) {
    let prem = false, g = null;
    try { prem = !!(await within(typeof pmState === 'function' ? pmState() : Promise.resolve(false), 6000)) } catch (e) { }
    if (prem && !prepSimple() && $q('#tabbar .tpm')) try { tabs(cv()) } catch (e) { } /* Premium state arrived after the first paint: drop the Premium tab */
    try { g = prem && typeof pmGoal === 'function' ? await within(pmGoal(), 6000) : null } catch (e) { }
    const t = $q('#pdToday'); if (!t || cv() !== 'home' || !prem) return;
    const head = (n, x) => `<div class="pdl">${I(n)}${x}</div>`;
    let tb = '';
    if (g && g.plan && typeof pmDayNo === 'function') {
      const dn = pmDayNo(g), D = g.plan.days || [], day = D[dn - 1];
      if (!day) tb = `<b class="pdb">${T('Your plan is finished.', 'Rejangiz tugadi.')}</b><p class="note">${T('Build next month\'s plan.', 'Keyingi oy uchun reja tuzing.')}</p><button data-go="goal">${I('sparkles')}${T('New plan', 'Yangi reja')}</button>`;
      else if (day.rest && !day.tasks.length) tb = `<b class="pdb">${T('Rest day', 'Dam olish kuni')}</b><p class="note">${T('If you like, review word cards for 10 minutes.', 'Xohlasangiz, 10 daqiqa soʻz kartalarini takrorlang.')}</p><button data-go="words">${I('layers')}${T('My words', 'Lugʻatim')}</button>`;
      else {
        const left = day.tasks.map((x, i) => [x, i]).filter(([, i]) => !g.done?.[dn + ':' + i]), dd = day.tasks.length - left.length;
        const nx = left[0] && left[0][0], k = nx && (SK[nx.s] || SK.review);
        tb = nx ? `<div class="pdtask"><span class="pdi" style="--c:${k[1]}">${I(k[0])}</span><span><b class="pdb">${esc(nx.t)}</b><small class="note">${dn}-${T('day', 'kun')} · ${esc(day.focus || '')}${nx.m ? ' · ~' + nx.m + ' ' + T('min', 'daq') : ''}</small></span></div><div class="pbar2"><i style="width:${Math.round(dd / day.tasks.length * 100)}%"></i></div><p class="note">${T('Done', 'Bajarildi')}: ${dd}/${day.tasks.length}</p><div class="row"><button ${nx.go ? `data-go="${esc(nx.go)}"${nx.id ? ` data-id="${esc(nx.id)}"` : ''}` : 'data-go="plan"'}>${T('Start', 'Boshlash')} ${I('arrow-right')}</button><button data-go="plan">${T('Whole plan', 'Butun reja')}</button></div>`
          : `<b class="pdb">${I('circle-check', 't-ok')} ${T('Today\'s plan is done. Great work!', 'Bugungi reja bajarildi. Barakalla!')}</b><p class="note">${T('Come back tomorrow for new tasks.', 'Ertaga yangi vazifalar uchun qayting.')}</p><button data-go="plan">${T('Open my plan', 'Rejani ochish')}</button>`;
      }
    } else tb = `<b class="pdb">${T('Build your 1-month plan', '1 oylik rejangizni tuzing')}</b><p class="note">${T('9 short questions, then a day-by-day plan and Telegram reminders.', '9 ta qisqa savol, keyin kunma-kun reja va Telegram eslatmalar.')}</p><button data-go="goal">${I('sparkles')}${T('Build my plan', 'Reja tuzish')}</button>`;
    t.innerHTML = head('star', T('My Premium plan', 'Premium rejam')) + tb; t.hidden = false;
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
    bar.innerHTML = t.map(([k, n, l, sh]) => `<button ${sh ? `type="button" data-sheet="${k}" aria-haspopup="dialog" aria-expanded="false"` : `data-go="${k}"`} class="${k === cur ? 'on' : ''}${k === 'premium' ? ' tpm' : ''}"${k === cur ? ' aria-current="page"' : ''}><span class="ic">${I(n)}</span><span>${l}</span></button>`).join('');
    if (!simple && sget('simpled', 0) && !sget('unl_ex', 0)) { sset('unl_ex', 1); setTimeout(() => unlockToast(), 600) }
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
