/* CEFRprep brand layer: logo, theme (light / dark), landing page, student dashboard, mobile tab bar,
   finish celebration and the activity streak. Loaded only when window.SITE==='prep', in <head>, after brand/icons.js.
   Uses the main script's helpers (T, esc, app, go, store, ME, hubCards …) at call time only. */
(function () {
  const $q = s => document.querySelector(s);
  const cv = () => window.__curView ? __curView() : 'home';
  const I = (n, c) => window.LI ? LI(n, c) : '';

  /* ---------- theme: light / dark / follows the phone ---------- */
  const TK = 'mls_theme', sys = matchMedia('(prefers-color-scheme: dark)');
  const pref = () => { try { return localStorage.getItem(TK) } catch (e) { return null } };
  const isDark = () => document.documentElement.dataset.pt === 'dark';
  function applyTheme() {
    const p = pref(), d = p ? p === 'dark' : sys.matches;
    document.documentElement.dataset.pt = d ? 'dark' : 'light';
    const m = $q('meta[name=theme-color]'); if (m) m.content = d ? '#0b1625' : '#0f2a4a';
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
  const bars = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="9" y="22" width="5.5" height="9" rx="1.6" fill="#3ddc97" opacity=".55"/><rect x="17.25" y="16" width="5.5" height="15" rx="1.6" fill="#3ddc97" opacity=".8"/><rect x="25.5" y="9" width="5.5" height="22" rx="1.6" fill="#3ddc97"/></g>`;
  const icon = sz => `<svg viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true" style="flex:none"><rect width="40" height="40" rx="11" fill="#0f2a4a"/>${bars(0, 0, 1)}</svg>`;
  window.prepMark = function (sz, full) {
    if (!full) return icon(sz);
    return `<span class="pw" role="img" aria-label="CEFRprep by Xurshidbek Rasulov">${icon(sz)}<span class="pwt"><b style="font-size:${Math.round(sz * .58)}px">CEFR<i>prep</i></b><small>by Xurshidbek Rasulov</small></span></span>`;
  };

  /* ---------- activity days (streak) and last result ---------- */
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5); // Tashkent day number
  const sget = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const sset = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  function touch() { const S = sget('pdays', []), d = DAY(); if (!S.includes(d)) { S.push(d); sset('pdays', S.slice(-200)) } }
  function streak() { const S = new Set(sget('pdays', [])); let d = DAY(); const today = S.has(d); if (!today) d--; let n = 0; while (S.has(d)) { n++; d-- } return { n, today } }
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

  /* ---------- small celebration when a test is finished ---------- */
  function celebrate(r, label) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
    const msg = r >= .8 ? T('Excellent result!', 'Ajoyib natija!') : r >= .5 ? T('Well done!', 'Barakalla!') : T('Test finished. Check your mistakes below.', 'Test tugadi. Xatolaringizni koʻrib chiqing.');
    t.innerHTML = `<span class="pti">${I(r >= .5 ? 'party-popper' : 'target')}</span><span><b>${msg}</b><small>${esc(label || '')}</small></span>`;
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 3600); setTimeout(() => t.remove(), 4200);
    if (calm || r < .5) return;
    const box = document.createElement('div'); box.className = 'pconf'; box.setAttribute('aria-hidden', 'true');
    const C = ['#3ddc97', '#0f2a4a', '#2f6fd6', '#f5b700', '#14a39a', '#ff7a59'];
    for (let i = 0; i < 70; i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${C[i % C.length]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random() * 1.4}s;--x:${(Math.random() - .5) * 160}px;--r:${(Math.random() * 720 - 360) | 0}deg;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px`; box.appendChild(p) }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3800);
  }
  window.prepCelebrate = celebrate;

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
    const st = [['30', 'Reading'], ['30', 'Listening'], ['30', 'Writing'], ['30', T('Speaking topics', 'Speaking mavzu')]];
    const F = [
      ['target', T('Real exam format', 'Haqiqiy imtihon formati'), T('Every test follows the Multilevel parts, timing and question types.', 'Har bir test Multilevel qismlari, vaqti va savol turlariga mos.')],
      ['languages', T('Explained in Uzbek', 'Oʻzbekcha izohlar'), T('See why each answer is right, with new words and translations.', 'Har bir javob nega toʻgʻri ekanini, yangi soʻzlar va tarjimalarni koʻring.')],
      ['message-square-quote', T('Feedback on your writing', 'Writing uchun feedback'), T('Score, mistakes and an improved version of your text.', 'Ball, xatolar va matningizning yaxshilangan varianti.')],
      ['calendar-days', T('A personal plan', 'Shaxsiy reja'), T('A month plan built for your exam date, with daily tasks.', 'Imtihon sanangizga moslab tuzilgan oylik reja va kunlik vazifalar.')],
      ['send', T('Telegram reminders', 'Telegram eslatmalar'), T('The bot sends today\'s tasks so you never skip a day.', 'Bot bugungi vazifalarni yuboradi, bir kun ham qolib ketmaysiz.')],
      ['layers', T('Words that stay', 'Esda qoladigan soʻzlar'), T('Word cards that come back just before you forget them.', 'Unuta boshlaganingizda qaytib keladigan soʻz kartalari.')],
    ];
    const H = [
      ['log-in', T('Log in with your phone', 'Telefon raqam bilan kiring'), T('It takes one minute; your results are saved.', 'Bir daqiqa vaqt oladi, natijalaringiz saqlanadi.')],
      ['circle-play', T('Take a test', 'Test ishlang'), T('Reading, Listening, Writing or Speaking: a part or a full mock.', 'Reading, Listening, Writing yoki Speaking: bitta part yoki toʻliq mock.')],
      ['trending-up', T('See what to fix', 'Nimani tuzatishni biling'), T('Explanations, your level and the next step in your plan.', 'Izohlar, darajangiz va rejadagi keyingi qadam.')],
    ];
    const dd = p => +(p && (p.d || p.m * 30)) || 0, len = p => { const d = dd(p); return d % 30 ? d + ' ' + T('days', 'kun') : d / 30 + ' ' + T(d === 30 ? 'month' : 'months', 'oy') };
    const P = (window.PM && PM.cfg && PM.cfg.plans || []).filter(p => p && dd(p) > 0 && p.price > 0).sort((a, b) => dd(a) - dd(b));
    const plans = P.length ? P : [{ d: 15, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
    const free = [T('3 Reading and 3 Listening tests', '3 ta Reading va 3 ta Listening test'), T('3 Writing checks with feedback', '3 ta Writing tekshiruvi, feedback bilan'), T('5 Speaking practice topics', '5 ta Speaking mashq mavzusi'), T('First grammar lessons and articles of each level', 'Har darajaning birinchi grammatika darslari va maqolalari'), T('BBC podcast episodes', 'BBC podcast epizodlari')];
    const prem = [T('All 30 tests in every section', 'Har boʻlimda barcha 30 ta test'), T('Full mocks with timing', 'Vaqtli toʻliq mocklar'), T('All Speaking topics, sample answers, idioms', 'Barcha Speaking mavzulari, namuna javoblar, iboralar'), T('Personal monthly plan + Telegram bot', 'Shaxsiy oylik reja + Telegram bot'), T('Word cards, progress chart, frequent mistakes', 'Soʻz kartalari, progress grafigi, takroriy xatolar')];
    const li = (a, ok) => a.map(x => `<li>${I(ok ? 'circle-check' : 'check')}<span>${x}</span></li>`).join('');
    const one = plans.find(p => dd(p) === 30);
    const Q = [
      [T('Is it free?', 'Bepulmi?'), T('Yes, part of every section is free forever. Premium opens all tests, full mocks and the personal plan.', 'Ha, har bir boʻlimning bir qismi doim bepul. Premium barcha testlar, toʻliq mocklar va shaxsiy rejani ochadi.')],
      [T('Does it work on a phone?', 'Telefonda ishlaydimi?'), T('Yes. It opens in any browser and inside Telegram; there is a menu at the bottom on phones.', 'Ha. Istalgan brauzerda va Telegram ichida ochiladi, telefonda pastki menyu bor.')],
      [T('Which exam is it for?', 'Qaysi imtihon uchun?'), T('The Multilevel (CEFR) exam in Uzbekistan: Reading, Listening, Writing and Speaking, levels B1 to C1.', 'Oʻzbekistondagi Multilevel (CEFR) imtihoni uchun: Reading, Listening, Writing va Speaking, B1 dan C1 gacha.')],
      [T('How do I buy Premium?', 'Premiumni qanday olaman?'), T('Log in, open Premium, choose a plan and follow the steps on that page.', 'Kiring, Premium sahifasini oching, tarifni tanlang va oʻsha sahifadagi koʻrsatmaga amal qiling.')],
    ];
    app.innerHTML = `<section class="ph"><div class="in"><div>
      <span class="eyb"><i></i>${T('Multilevel / CEFR preparation', 'Multilevel / CEFR tayyorgarlik')}</span>
      <h1>${T('Prepare for every part.<br><span>Level up</span> every day.', 'Har bir qismga tayyorlaning.<br>Har kuni <span>darajangizni</span> oshiring.')}</h1>
      <p class="lead">${T('Reading, Listening, Writing and Speaking practice in one place: real exam format, explanations in Uzbek, feedback and a personal study plan.', 'Reading, Listening, Writing va Speaking mashqlari bir joyda: haqiqiy imtihon formati, oʻzbekcha izohlar, feedback va shaxsiy oʻquv reja.')}</p>
      <div class="cta"><button class="pri big" data-go="tests">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button><button class="big ghost" data-go="account">${I('log-in')}${T('Log in', 'Kirish')}</button></div>
      <div class="stats">${st.map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join('')}</div>
     </div><div class="art">${art()}</div></div></section>
     ${sec(T('Why CEFRprep', 'Nega CEFRprep'), T('Everything you need for the exam, in one app.', 'Imtihon uchun kerak boʻlgan hamma narsa bitta ilovada.'), `<div class="lf">${F.map(([n, b, s]) => `<div class="card rv"><span class="fi">${I(n)}</span><b>${b}</b><span>${s}</span></div>`).join('')}</div>`)}
     ${sec(T('How it works', 'Qanday ishlaydi'), '', `<ol class="lhow">${H.map(([n, b, s], i) => `<li class="rv"><span class="hn">${i + 1}</span><span class="fi">${I(n)}</span><b>${b}</b><span>${s}</span></li>`).join('')}</ol>`)}
     ${window.hubCards ? hubCards({ title: T('Sections', 'Boʻlimlar'), sub: T('Pick one and start in a minute.', 'Birini tanlang va bir daqiqada boshlang.') }) : ''}
     ${sec(T('Prices', 'Narxlar'), T('Start free. Go Premium when you are ready.', 'Bepul boshlang. Tayyor boʻlganingizda Premiumga oʻting.'), `<div class="lp">
       <div class="card rv"><span class="ptag">${T('Free', 'Bepul')}</span><div class="ppr">0 <small>soʻm</small></div><p class="note">${T('Always free, no card needed.', 'Doim bepul, karta kerak emas.')}</p><ul>${li(free)}</ul><button class="big" data-go="tests">${T('Start free', 'Bepul boshlash')}</button></div>
       <div class="card rv pprem"><span class="ptag">${I('star')} Premium</span><div class="ppr">${som(one ? one.price : plans[0].price)} <small>/ ${T('month', 'oy')}</small></div><p class="note">${plans.filter(p => p !== one).map(p => `${len(p)}: <b>${som(p.price)}</b>`).join(' · ')}</p><ul>${li(prem, 1)}</ul><button class="pri big" data-go="premium">${T('See Premium', 'Premiumni koʻrish')} ${I('arrow-right')}</button></div>
     </div>`)}
     ${sec(T('Questions', 'Savollar'), '', `<div class="lq">${Q.map(([q, a]) => `<details class="card"><summary>${q}${I('chevron-right')}</summary><p>${a}</p></details>`).join('')}</div>`)}
     <section class="lcta"><div><h2>${T('Your next level starts today.', 'Keyingi darajangiz bugundan boshlanadi.')}</h2><p>${T('Take your first test in a minute.', 'Birinchi testni bir daqiqada boshlang.')}</p></div><button class="pri big" data-go="tests">${T('Start for free', 'Bepul boshlash')} ${I('arrow-right')}</button></section>`;
    if (window.prepExtra) prepExtra('landing');
    reveal();
    if (!P.length && typeof pmState === 'function' && typeof cloudOn === 'function' && cloudOn()) within(pmState(), 5000).then(() => { if (cv() === 'home' && !ME() && PM.cfg && (PM.cfg.plans || []).length) landing() });
  }

  const dateLbl = () => { const d = new Date(Date.now() + 5 * 36e5), wd = d.getUTCDay(), m = d.getUTCMonth(), n = d.getUTCDate();
    if (LANG() === 'ru') return ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'][wd] + ', ' + n + ' ' + ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][m];
    if (LANG() !== 'uz') return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd] + ', ' + n + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
    return ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'][wd] + ', ' + n + '-' + ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][m] };
  /* ---------- dashboard (logged in) ---------- */
  function dashboard(me) {
    const first = esc(me.name.trim().split(/\s+/)[0]);
    const s = streak(), L = lastResult(), wk = (DAY() + 3) % 7; // 0 = Monday (day 0 was a Thursday)
    const dots = [...Array(7)].map((_, i) => { const d = DAY() - wk + i, S = sget('pdays', []); return `<i class="${S.includes(d) ? 'on' : ''}${d === DAY() ? ' td' : ''}"></i>` }).join('');
    const WD = LANG() === 'ru' ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] : LANG() !== 'uz' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
    const lastT = L ? (L.c != null ? `<div class="pdv">${L.c}<small>/${L.tot}</small></div><div class="pbar2"><i style="width:${L.tot ? Math.round(L.c / L.tot * 100) : 0}%"></i></div><p class="note">${L.s} · ${L.m === 'part' ? 'Part ' + (L.p || '') : 'Test ' + esc(String(L.t))} · ${ago(L.at)}</p>`
      : `<div class="pdv">${L.lv ? esc(L.lv) : L.sc != null ? esc(String(L.sc)) : '✓'}</div><p class="note">${L.s} · Test ${esc(String(L.t))} · ${ago(L.at)}</p>`) : `<p class="note" style="margin:6px 0 10px">${T('No results yet. Take your first test!', 'Hali natija yoʻq. Birinchi testni ishlang!')}</p>`;
    const rot = ['reading', 'listening', 'writing'][DAY() % 3];
    app.innerHTML = `<section class="pdh"><div class="in">
      <div><span class="eyb"><i></i>${dateLbl()}</span>
      <h1>${T('Hello', 'Salom')}, <span>${first}</span>!</h1>
      <p class="lead">${s.today ? T('You already practised today. Keep the streak going!', 'Bugun mashq qildingiz. Shu ruhda davom eting!') : T('What shall we practise today?', 'Bugun nimani mashq qilamiz?')}</p></div>
      <div class="cta"><button class="pri big" data-go="tests">${I('circle-play')}${T('Take a test', 'Test ishlash')}</button><button class="big ghost" data-go="plan">${I('calendar-days')}${T('My plan', 'Mening rejam')}</button></div>
     </div></section>
     <div class="pdg">
      <div class="card pdt pd-today" id="pdToday"><div class="pdl">${I('target')}${T('Today\'s task', 'Bugungi vazifa')}</div><span class="sk" style="height:24px;width:70%;margin:10px 0"></span><span class="sk" style="height:16px;width:45%"></span><span class="sk" style="height:44px;width:160px;margin-top:16px"></span></div>
      <div class="card pdt" id="pdLvl"><div class="pdl">${I('graduation-cap')}${T('My level', 'Darajam')}</div><span class="sk" style="height:40px;width:50%;margin:10px 0"></span><span class="sk" style="height:14px;width:80%"></span></div>
      <div class="card pdt pd-str"><div class="pdl">${I('flame')}${T('Streak', 'Ketma-ket kunlar')}</div><div class="pdv">${s.n}<small> ${T(s.n === 1 ? 'day' : 'days', 'kun')}</small></div><div class="wkd">${dots}</div><div class="wkl">${WD.map(x => `<span>${x}</span>`).join('')}</div></div>
      <div class="card pdt"><div class="pdl">${I('chart-column')}${T('Last result', 'Oxirgi natija')}</div>${lastT}<button class="sm" data-go="${L ? L.view : rot}">${L ? T('Practise again', 'Yana ishlash') : T('Start', 'Boshlash')} ${I('arrow-right')}</button></div>
     </div>
     ${window.hubCards ? hubCards({ title: T('Sections', 'Boʻlimlar') }) : ''}`;
    if (window.prepExtra) prepExtra('dashboard');
    reveal();
    fillDash(me, rot);
  }
  async function fillDash(me, rot) {
    let prem = false, g = null;
    try { prem = !!(await within(typeof pmState === 'function' ? pmState() : Promise.resolve(false), 6000)) } catch (e) { }
    try { g = prem && typeof pmGoal === 'function' ? await within(pmGoal(), 6000) : null } catch (e) { }
    const t = $q('#pdToday'), l = $q('#pdLvl'); if (!t || !l || cv() !== 'home') return;
    const head = (n, x) => `<div class="pdl">${I(n)}${x}</div>`;
    let tb = '';
    if (g && g.plan && typeof pmDayNo === 'function') {
      const dn = pmDayNo(g), D = g.plan.days || [], day = D[dn - 1];
      if (!day) tb = `<b class="pdb">${T('Your plan is finished.', 'Rejangiz tugadi.')}</b><p class="note">${T('Build next month\'s plan.', 'Keyingi oy uchun reja tuzing.')}</p><button class="pri" data-go="goal">${I('sparkles')}${T('New plan', 'Yangi reja')}</button>`;
      else if (day.rest && !day.tasks.length) tb = `<b class="pdb">${T('Rest day', 'Dam olish kuni')}</b><p class="note">${T('If you like, review word cards for 10 minutes.', 'Xohlasangiz, 10 daqiqa soʻz kartalarini takrorlang.')}</p><button data-go="cards">${I('layers')}${T('Word cards', 'Soʻz kartalari')}</button>`;
      else {
        const left = day.tasks.map((x, i) => [x, i]).filter(([, i]) => !g.done?.[dn + ':' + i]), dd = day.tasks.length - left.length;
        const nx = left[0] && left[0][0], k = nx && (SK[nx.s] || SK.review);
        tb = nx ? `<div class="pdtask"><span class="pdi" style="--c:${k[1]}">${I(k[0])}</span><span><b class="pdb">${esc(nx.t)}</b><small class="note">${dn}-${T('day', 'kun')} · ${esc(day.focus || '')}${nx.m ? ' · ~' + nx.m + ' ' + T('min', 'daq') : ''}</small></span></div><div class="pbar2"><i style="width:${Math.round(dd / day.tasks.length * 100)}%"></i></div><p class="note">${T('Done', 'Bajarildi')}: ${dd}/${day.tasks.length}</p><div class="row"><button class="pri" ${nx.go ? `data-go="${esc(nx.go)}"${nx.id ? ` data-id="${esc(nx.id)}"` : ''}` : 'data-go="plan"'}>${T('Start', 'Boshlash')} ${I('arrow-right')}</button><button data-go="plan">${T('Whole plan', 'Butun reja')}</button></div>`
          : `<b class="pdb">${I('circle-check', 't-ok')} ${T('Today\'s plan is done. Great work!', 'Bugungi reja bajarildi. Barakalla!')}</b><p class="note">${T('Come back tomorrow for new tasks.', 'Ertaga yangi vazifalar uchun qayting.')}</p><button data-go="plan">${T('Open my plan', 'Rejani ochish')}</button>`;
      }
    } else if (prem) tb = `<b class="pdb">${T('Build your 1-month plan', '1 oylik rejangizni tuzing')}</b><p class="note">${T('9 short questions, then a day-by-day plan and Telegram reminders.', '9 ta qisqa savol, keyin kunma-kun reja va Telegram eslatmalar.')}</p><button class="pri" data-go="goal">${I('sparkles')}${T('Build my plan', 'Reja tuzish')}</button>`;
    else { const k = SK[rot], nm = { reading: 'Reading', listening: 'Listening', writing: 'Writing' }[rot];
      tb = `<div class="pdtask"><span class="pdi" style="--c:${k[1]}">${I(k[0])}</span><span><b class="pdb">${T('Today\'s pick', 'Bugungi tavsiya')}: ${nm}</b><small class="note">${T('One part takes about 10–15 minutes.', 'Bitta part taxminan 10–15 daqiqa oladi.')}</small></span></div><div class="row" style="margin-top:12px"><button class="pri" data-go="${rot}">${T('Start', 'Boshlash')} ${I('arrow-right')}</button><button data-go="premium">${I('star', 't-gold')}${T('Personal plan', 'Shaxsiy reja')}</button></div>`; }
    t.innerHTML = head('target', T('Today\'s task', 'Bugungi vazifa')) + tb;
    const A = g && g.answers || {}, wl = sget('plv', null);
    const cur = A.cur && A.cur !== '?' ? A.cur : wl;
    l.innerHTML = head('graduation-cap', T('My level', 'Darajam')) + (cur ? `<div class="pdv lvl3">${esc(cur)}${A.target ? `<small> ${I('arrow-right')} ${esc(A.target)}</small>` : ''}</div><p class="note">${A.cur && A.cur !== '?' ? T('From your plan answers', 'Reja savollaridagi javobingizdan') : T('From your last Writing feedback', 'Oxirgi Writing feedbackingizdan')}${A.target ? ' · ' + T('target', 'maqsad') + ' ' + esc(A.target) : ''}</p>`
      : `<div class="pdv lvl3">—</div><p class="note">${T('Get a Writing check or build a plan to see your level.', 'Darajangizni bilish uchun Writing tekshiruvidan oʻting yoki reja tuzing.')}</p><button class="sm" data-go="writing">Writing ${I('arrow-right')}</button>`);
  }

  window.prepHome = function () { hooks(); const me = window.ME && ME(); document.body.classList.toggle('plnd', !me); return me ? dashboard(me) : landing() };

  /* reveal on scroll (landing and dashboard) */
  function reveal() {
    const E = app.querySelectorAll('.rv,.hubc,.hubp');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(R => R.forEach(r => { if (r.isIntersecting) { r.target.classList.add('in'); io.unobserve(r.target) } }), { rootMargin: '0px 0px -40px 0px' });
    E.forEach((e, i) => { e.classList.add('rvh'); e.style.setProperty('--d', (i % 6) * 60 + 'ms'); io.observe(e) });
  }

  /* ---------- mobile bottom menu: Bosh · Testlar ▴ · Oʻrganish ▴ · Premium · Profil ---------- */
  const TAB = { home: 'home', check: 'home', tests: 'tests', reading: 'tests', rpart: 'tests', rtest: 'tests', rprem: 'tests', listening: 'tests', lpart: 'tests', ltest: 'tests', writing: 'tests', wtask: 'tests', wtest: 'tests', wres: 'tests', whist: 'tests', wtpl: 'tests', wdrill: 'tests', wbuild: 'tests',
    learn: 'learn', topic: 'learn', vocab: 'learn', leaders: 'learn', plan: 'learn', cards: 'learn', pmock: 'learn', goal: 'learn', month: 'learn', grammar: 'learn', gram: 'learn', podcasts: 'learn', pod: 'learn', articles: 'learn', article: 'learn', premium: 'premium', account: 'account',
    demo: 'learn', calc: 'learn', shadow: 'learn', predict: 'learn', family: 'learn', parent: 'home', tutor: 'learn' };
  function sheetItems(k) {
    const it = (go, n, c, name, sub) => `<button class="shi" data-go="${go}" style="--c:${c}"><span class="dic">${I(n)}</span><span><b>${name}</b><small>${sub}</small></span></button>`;
    if (k === 'tests') return it('reading', 'book-open', '#2f6fd6', 'Reading', T('30 tests · 5 parts', '30 ta test · 5 part')) + it('listening', 'headphones', '#14a39a', 'Listening', T('30 tests with audio', '30 ta test · audio')) + it('writing', 'pen-line', '#e0702e', 'Writing', T('30 tests · feedback', '30 ta test · feedback')) + it('tests', 'layout-grid', '#0f2a4a', T('All sections', 'Barcha boʻlimlar'), T('Everything in one list', 'Hammasi bir roʻyxatda'));
    return it('learn', 'mic', '#9b4fc4', T('Speaking practice', 'Speaking mashqlari'), T('Topics, sample answers', 'Mavzular, namuna javoblar')) + it('plan', 'calendar-days', '#c2410c', T('My study plan', 'Mening rejam'), T('Daily tasks, word cards', 'Kunlik vazifa, soʻz kartalari'))
      + (window.RV && RV.grammar ? it('grammar', 'ruler', '#5b8def', T('Grammar', 'Grammatika'), T('30 lessons', '30 ta dars')) : '') + (window.RV && RV.articles ? it('articles', 'newspaper', '#0f8a5f', T('Articles', 'Maqolalar'), '150 · B1–C1') : '')
      + it('podcasts', 'podcast', '#d6336c', T('Podcasts', 'Podcastlar'), 'BBC · B1–C1') + it('leaders', 'trophy', '#b45309', T('Leaderboard', 'Reyting'), T('Most active this week', 'Haftaning eng faollari'))
      + (window.prepTools ? prepTools().map(([go, n, c, name, sub]) => it(go, n, c, name, sub)).join('') : '');
  }
  function closeSheet() { const s = $q('#psheet'); if (!s) return; s.classList.remove('open'); document.querySelectorAll('#tabbar [aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false')); setTimeout(() => { if (!s.classList.contains('open')) s.hidden = true }, 260) }
  function openSheet(k) {
    let s = $q('#psheet');
    if (!s) { s = document.createElement('div'); s.id = 'psheet'; s.hidden = true; s.innerHTML = '<div class="shb"></div><div class="shp" role="dialog" aria-modal="true"><span class="shg"></span><h3></h3><div class="shl"></div></div>'; document.body.appendChild(s);
      s.querySelector('.shb').onclick = closeSheet; s.addEventListener('click', e => { if (e.target.closest('[data-go]')) closeSheet() }) }
    if (s.classList.contains('open') && s.dataset.k === k) return closeSheet();
    s.dataset.k = k; s.querySelector('h3').textContent = k === 'tests' ? T('Tests', 'Testlar') : T('Learn', 'Oʻrganish'); s.querySelector('.shl').innerHTML = sheetItems(k);
    s.hidden = false; requestAnimationFrame(() => s.classList.add('open'));
    document.querySelectorAll('#tabbar [data-sheet]').forEach(b => b.setAttribute('aria-expanded', b.dataset.sheet === k));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet() });
  function tabs(view) {
    let bar = document.getElementById('tabbar');
    const on = !(window.isT && isT());
    document.body.classList.toggle('tabon', on);
    closeSheet();
    if (!on) { if (bar) bar.remove(); return }
    if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar ptab'; document.body.appendChild(bar);
      bar.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) openSheet(b.dataset.sheet) }) }
    bar.setAttribute('aria-label', T('Main menu', 'Asosiy menyu'));
    const cur = TAB[view] || 'home', me = window.ME && ME();
    const t = [['home', 'house', T('Home', 'Bosh')], ['tests', 'layout-grid', T('Tests', 'Testlar'), 1], ['learn', 'graduation-cap', T('Learn', 'Oʻrganish'), 1], ['premium', 'star', 'Premium'], ['account', 'user', me ? esc(me.name.split(' ')[0]) : T('Profile', 'Profil')]];
    bar.innerHTML = t.map(([k, n, l, sh]) => `<button ${sh ? `type="button" data-sheet="${k}" aria-haspopup="dialog" aria-expanded="false"` : `data-go="${k}"`} class="${k === cur ? 'on' : ''}${k === 'premium' ? ' pm' : ''}"${k === cur ? ' aria-current="page"' : ''}><span class="ic">${I(n)}</span><span>${l}</span></button>`).join('');
  }
  let origTabs = null;
  try { Object.defineProperty(window, 'hubTabs', { configurable: true, get: () => tabs, set: v => { origTabs = v } }) } catch (e) { }

  /* ---------- header theme button, start-up ---------- */
  function boot() {
    hooks();
    const h = $q('header'); if (h && !$q('#thBtn')) { const b = document.createElement('button'); b.id = 'thBtn'; b.className = 'thb'; b.type = 'button'; b.onclick = window.prepToggleTheme; h.appendChild(b); applyTheme() }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  addEventListener('load', boot);
})();
