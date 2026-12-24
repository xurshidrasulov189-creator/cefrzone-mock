/* CEFRprep — Prepi pet, live activity and "next 2-minute step" (2026-12-14, Islamov picked ideas 6, 7, 8).
   6. Prepi pet (#gmPet): grows with total XP (5 stages: Chaqaloq → Ustoz, cap/glasses/star), eats today's XP
      (daily goal 30 XP = full), and its mood follows the study days: happy / hungry / sad / asleep after 3+ missed
      days. Tap Prepi: it jumps and says something. "Feed" opens the next step.
   7. Live activity (#gmLive): real numbers only from live_now() (tools/live.sql): people on the site in the last
      5 minutes, tests done today, last finished tests (first name + initial, friends = duel partners). Numbers are
      shown only when the SQL exists and they are meaningful; otherwise the card is just the quick duel button.
   8. Next step (#gmNext): after every finished part, test, Writing task, grammar lesson or article, one card offers
      the next ~2-minute task (open quest → due mistakes → weakest part → word cards → a Reading part).
   Needs brand/game.js (window.prepGame). Loaded after it. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const I = n => (window.LI ? LI(n) : '');
  const E = s => (typeof window.esc === 'function' ? esc(s) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const $q = s => document.querySelector(s);
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const sget = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return window.ME && ME() } catch (e) { return null } };
  const G = () => window.prepGame && prepGame.get();
  const tap = k => window.prepTap && prepTap(k);
  const U = () => { try { return window.uxInfo ? uxInfo() : {} } catch (e) { return {} } };

  /* ---------- 8. next step ---------- */
  const QGO = { level: ['flag', 'level'], part1: ['layers', 'reading'], part2: ['layers', 'listening'], good: ['target', 'reading'], read: ['book-open', 'reading'], listen: ['headphones', 'listening'], write: ['pen-line', 'writing'], fix: ['repeat', 'mistakes', 'quiz'], today: ['zap', 'today'], gram: ['ruler', 'grammar'], art: ['newspaper', 'articles'], words: ['layers', 'words'] };
  const QT = { level: ['Level test', 'Daraja testi'], part1: ['One more part', 'Yana bitta part'], part2: ['One more part', 'Yana bitta part'], good: ['A part with 70%+', '70%+ natijali part'], read: ['A Reading part', 'Bitta Reading part'], listen: ['A Listening part', 'Bitta Listening part'], write: ['A Writing task', 'Bitta Writing topshiriq'], fix: ['Fix 2 old mistakes', '2 ta eski xatoni tuzatish'], today: ['Today\'s 20 minutes', 'Bugungi 20 daqiqa'], gram: ['A grammar lesson', 'Bitta grammatika darsi'], art: ['A short article', 'Bitta qisqa maqola'], words: ['Word cards', 'Soʻz kartalari'] };
  function nextStep(skip) {
    const g = G(), u = U();
    if (g && g.q && g.q.day === DAY()) {
      const k = g.q.k.find(k => !g.q.done.includes(k) && k !== skip && QGO[k]);
      if (k) return { ic: QGO[k][0], go: QGO[k][1], id: QGO[k][2], t: T2(QT[k][0], QT[k][1]), sub: T2('Daily quest · +20 XP', 'Kunlik vazifa · +20 XP') };
    }
    if (u.due) return { ic: 'repeat', go: 'mistakes', id: 'quiz', t: T2(`Review ${Math.min(u.due, 5)} old mistakes`, `${Math.min(u.due, 5)} ta eski xatoni takrorlash`), sub: T2('~2 min · +3 XP each', '~2 daq · har biri +3 XP') };
    if (u.w && u.w.lost && window.uxPractise) return { ic: 'target', fn: () => uxPractise(u.w.s, u.w.p), t: T2(`Weakest: ${u.wname}`, `Eng zaif joy: ${u.wname}`), sub: T2(`about −${u.w.lost} points now`, `hozir taxminan −${u.w.lost} ball`) };
    if (window.RV && RV.words && Object.keys(sget('srs', {}) || {}).length) return { ic: 'layers', go: 'words', t: T2('Word cards', 'Soʻz kartalari'), sub: T2('~2 min', '~2 daq') };
    return { ic: 'book-open', go: 'reading', t: T2('A Reading part', 'Bitta Reading part'), sub: T2('~6 min', '~6 daq') };
  }
  window.prepNextStep = nextStep;
  const stepBtn = (s, cls, label) => `<button type="button" class="${cls}" ${s.go ? `data-go="${s.go}"${s.id ? ` data-id="${s.id}"` : ''}` : 'data-nx="1"'}>${label || T2('Start', 'Boshlash')} ${I('arrow-right')}</button>`;
  function bindFn(root, s) { const b = root.querySelector('[data-nx]'); if (b && s.fn) b.onclick = () => { closeNext(); s.fn() } }
  let nxT = 0;
  function closeNext() { const c = $q('#gmNext'); if (c) { c.classList.remove('in'); setTimeout(() => c.remove(), 300) } }
  function showNext(why) {
    clearTimeout(nxT);
    nxT = setTimeout(() => {
      const busy = $q('#gmPop.in, .gmcard, #mlvl, #psheet.open') || document.body.classList.contains('rdx-on') || document.body.classList.contains('inexam') || (window.prepInTest && prepInTest());
      if (busy) return showNext(why);
      if (window.popGate && !popGate('next')) return; /* one automatic pop-up per session (brand/prep.js) */
      const s = nextStep(why); closeNext();
      const c = document.createElement('div'); c.id = 'gmNext'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', T2('Next step', 'Keyingi qadam'));
      c.innerHTML = `<span class="gmnxi">${I(s.ic)}</span><span class="gmnxt"><small>${I('zap')}${T2('Next step', 'Keyingi qadam')}</small><b>${E(s.t)}</b><em>${E(s.sub)}</em></span>${stepBtn(s, 'pri sm')}<button type="button" class="gmnxx" aria-label="${T2('Close', 'Yopish')}">${I('x')}</button>`;
      document.body.appendChild(c); bindFn(c, s);
      c.querySelector('.gmnxx').onclick = closeNext; c.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => setTimeout(closeNext, 30)));
      requestAnimationFrame(() => c.classList.add('in')); tap('open');
    }, 2600);
  }
  /* the card never follows the student to another page */
  window.onRoute(() => closeNext());

  /* ---------- 6. Prepi pet ---------- */
  const STG = [[0, 'Baby', 'Chaqaloq', .82], [100, 'Kid', 'Kichkintoy', .9], [400, 'Student', 'Talaba', .97], [1000, 'Scholar', 'Bilimdon', 1.03], [2500, 'Teacher', 'Ustoz', 1.08]];
  const pstage = xp => { let i = 0; STG.forEach((s, j) => { if (xp >= s[0]) i = j }); return i };
  function lastStudy() { const S = [...new Set([...sget('pdays', []), ...sget('frz', [])])]; return S.length ? Math.max(...S) : null }
  function petState() {
    const g = G() || { xp: 0, log: {} }, food = g.log[DAY()] || 0, ls = lastStudy(), gap = ls == null ? 99 : DAY() - ls;
    let mood, say;
    if (gap === 0 && food >= 30) { mood = 'happy'; say = T2('I\'m full! Thank you. See you tomorrow?', 'Toʻydim! Rahmat. Ertaga ham kelasizmi?') }
    else if (gap === 0) { mood = 'wave'; say = T2(`Yum! ${30 - food} more XP and I\'m full.`, `Mazali! Yana ${30 - food} XP va toʻyaman.`) }
    else if (gap === 1) { mood = 'think'; say = T2('I\'m hungry… one part today?', 'Qornim och… bugun bitta part ishlaymizmi?') }
    else if (gap <= 3) { mood = 'sad'; say = T2('I missed you. Feed me with one short exercise.', 'Sizni sogʻindim. Bitta qisqa mashq bilan meni boqing.') }
    else { mood = 'sleep'; say = T2('Prepi fell asleep from sadness. Wake him with one exercise.', 'Prepi xafa boʻlib uxlab qoldi. Bitta mashq bilan uygʻoting.') }
    if (ls == null) { mood = 'wave'; say = T2('Hi! I\'m Prepi. I grow when you practise.', 'Salom! Men Prepiman. Siz mashq qilsangiz, men oʻsaman.') }
    return { g, food, gap, mood, say, st: pstage(g.xp) };
  }
  const extras = st => `
     ${st >= 3 ? '<g class="gl"><circle cx="47" cy="62" r="11" fill="rgba(255,255,255,.18)" stroke="#0f2a4a" stroke-width="3"/><circle cx="73" cy="62" r="11" fill="rgba(255,255,255,.18)" stroke="#0f2a4a" stroke-width="3"/><path d="M58 62h4" stroke="#0f2a4a" stroke-width="3"/></g>' : ''}
     ${st >= 4 ? '<path class="stx" d="M96 10l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#FFB547"/>' : ''}
     <g class="tear"><path d="M36 70c0 0-5 7-5 10a5 5 0 0 0 10 0c0-3-5-10-5-10z" fill="#7cc4ff"/></g>
     <g class="zz"><text x="88" y="30" font-size="16" font-weight="800" fill="#9db2cc">z</text><text x="98" y="18" font-size="12" font-weight="800" fill="#9db2cc">z</text></g>
     <g class="shut"><path d="M40 63q7 5 14 0M66 63q7 5 14 0" stroke="#0f2a4a" stroke-width="4" stroke-linecap="round" fill="none"/></g>`;
  function petCard() {
    const p = petState(), s = STG[p.st], nx = STG[p.st + 1], pct = Math.min(100, Math.round(p.food / 30 * 100));
    let svg = window.prepPrepi ? prepPrepi(p.mood === 'sleep' || p.mood === 'sad' ? 'sad' : p.mood, 112) : '';
    const at = svg.lastIndexOf('</g></svg>'); if (at > 0) svg = svg.slice(0, at) + extras(p.st) + svg.slice(at); // inside the body group, so it moves with Prepi
    const grow = nx ? T2(`${nx[0] - p.g.xp} XP to “${nx[1]}”`, `«${nx[2]}»gacha ${nx[0] - p.g.xp} XP`) : T2('Fully grown!', 'Toʻliq oʻsdi!');
    return `<div class="card gmpet m-${p.mood}" id="gmPet">
      <button type="button" class="gmpa" aria-label="Prepi" style="--ps:${s[3]}" data-nosnd>${svg}</button>
      <div class="gmpb"><div class="gmph"><b>Prepi</b><span class="gmps">${E(T2(s[1], s[2]))}</span></div>
        <p class="gmpsay">${E(p.say)}</p>
        <div class="gmpf"><span>${I('heart')}${T2('Food today', 'Bugungi ovqat')}</span><em>${Math.min(p.food, 30)}/30 XP</em></div>
        <span class="gmxb gmfood"><i style="width:${pct}%"></i></span>
        <div class="gmpg"><small>${I('trending-up')}${E(grow)}</small>${p.food >= 30 && p.gap === 0 ? '' : stepBtn(nextStep(), 'pri sm', T2('Feed', 'Boqish'))}</div></div></div>`;
  }
  /* compact Prepi row inside the daily quests card on the home page (2026-12-13 compact home) */
  function petMini() {
    const p = petState(), s = STG[p.st], pct = Math.min(100, Math.round(p.food / 30 * 100));
    let svg = window.prepPrepi ? prepPrepi(p.mood === 'sleep' || p.mood === 'sad' ? 'sad' : p.mood, 56) : '';
    const at = svg.lastIndexOf('</g></svg>'); if (at > 0) svg = svg.slice(0, at) + extras(p.st) + svg.slice(at);
    return `<div class="gmpet gmpetm m-${p.mood}" id="gmPet">
      <button type="button" class="gmpa" aria-label="Prepi" style="--ps:${s[3]}" data-nosnd>${svg}</button>
      <div class="gmpb"><div class="gmph"><b>Prepi</b><span class="gmps">${E(T2(s[1], s[2]))}</span><em>${I('heart')}${Math.min(p.food, 30)}/30 XP</em></div>
        <p class="gmpsay">${E(p.say)}</p><span class="gmxb gmfood"><i style="width:${pct}%"></i></span></div>
      ${p.food >= 30 && p.gap === 0 ? '' : stepBtn(nextStep(), 'sm gmfeed', T2('Feed', 'Boqish'))}</div>`;
  }
  const PHR = () => [T2('Every part makes me bigger!', 'Har bir part meni kattalashtiradi!'), T2('Mistakes are food too: fix them!', 'Xatolar ham ovqat: ularni tuzating!'), T2('Let\'s reach B2 together.', 'Birga B2 ga chiqamiz.'), T2('Tickles!', 'Qitiq boʻldi!'), T2('20 minutes a day is enough.', 'Kuniga 20 daqiqa yetadi.')];
  function bindPet(root) {
    const a = root.querySelector('.gmpa'), say = root.querySelector('.gmpsay'); if (a) a.onclick = () => {
      a.classList.remove('jump'); void a.offsetWidth; a.classList.add('jump'); tap('xp');
      const p = petState(); if (p.gap >= 1 && p.gap < 99) { say.textContent = p.say; return } const L = PHR(); say.textContent = L[Math.floor(Math.random() * L.length)];
    };
    const s = nextStep(); bindFn(root, s);
  }

  /* ---------- 7. live activity ---------- */
  let live = null, liveAt = 0, liveMissing = false, liveT = 0;
  const on = () => { try { return typeof cloudOn === 'function' && cloudOn() } catch (e) { return false } };
  const ago = s => s < 90 ? T2('just now', 'hozirgina') : s < 3600 ? T2(`${Math.round(s / 60)} min ago`, `${Math.round(s / 60)} daq oldin`) : T2(`${Math.round(s / 3600)} h ago`, `${Math.round(s / 3600)} soat oldin`);
  const what = x => x.k === 'w' ? (x.m === 'mock' ? 'Writing mock' : 'Writing') : `${x.k === 'r' ? 'Reading' : 'Listening'} ${x.m === 'mock' ? T2('full test', 'toʻliq test') : 'Part ' + (x.p || '')}`;
  async function loadLive() {
    if (liveMissing || !on() || Date.now() - liveAt < 55000 || typeof rpc !== 'function') return;
    liveAt = Date.now();
    try { const m = me(); live = await Promise.race([rpc('live_now', { p_sid: m && m.sid || null }), new Promise((_, j) => setTimeout(() => j(new Error('t')), 6000))]) }
    catch (e) { if (/could not find|schema cache|does not exist|404/i.test(e && (e.message + ' ' + e.status) || '')) liveMissing = true }
    const c = $q('#gmLive'); if (c) { if (!liveUseful()) { c.remove(); return } const w = document.createElement('div'); w.innerHTML = liveCard(); c.replaceWith(w.firstElementChild) }
    else placeLive();
  }
  function liveCard() {
    const L = live || {}, feed = (L.feed || []).slice(0, 4), online = +L.online || 0, today = +L.today || 0;
    const nums = (online >= 2 ? `<div class="gmln"><i class="gmdot"></i><b>${online}</b><span>${T2('people on CEFRprep now', 'kishi hozir CEFRprepda')}</span></div>` : '')
      + (today >= 3 ? `<div class="gmln"><span class="gmlt">${I('circle-check')}</span><b>${today}</b><span>${T2('tests done today', 'ta test bugun ishlandi')}</span></div>` : '');
    const fd = feed.length ? `<ul class="gmfeed">${feed.map(x => `<li${x.f ? ' class="fr"' : ''}><span class="gmav">${E((x.n || '?').charAt(0))}</span><span><b>${E(x.n || '')}</b>${x.f ? ` <em>${T2('friend', 'doʻstingiz')}</em>` : ''} · ${E(what(x))}</span><small>${ago(+x.s || 0)}</small></li>`).join('')}</ul>` : '';
    return `<div class="card gmlive" id="gmLive"><div class="gmqh"><h3>${I('users')}${T2('Live', 'Jonli')}</h3>${nums ? `<span class="gmtd"><i class="gmdot"></i>${T2('live', 'jonli')}</span>` : ''}</div>
      ${nums ? `<div class="gmlnw">${nums}</div>` : ''}${fd}
      <button type="button" class="gmduel" data-go="duel"><span class="gmbi" style="--c:#e0702e">${I('swords')}</span><span><b>${T2('Quick duel', 'Tez duel')}</b><small>${T2('Same part as a friend, at the same time', 'Doʻstingiz bilan bir xil part, bir vaqtda')}</small></span>${I('arrow-right')}</button></div>`;
  }

  /* ---------- dashboard (compact home 2026-12-13) ----------
     Prepi: one row at the top of the daily quests card. Live activity: only when it has real numbers, as a small card
     under the section links (the quick duel button already lives in that row). */
  const liveUseful = () => { const L = live || {}; return (+L.online || 0) >= 2 || (+L.today || 0) >= 3 || (L.feed || []).length > 0 };
  function placeLive() {
    if (cv() !== 'home' || $q('#gmLive') || !liveUseful()) return;
    const a = $q('#pdLinks'); if (a) a.insertAdjacentHTML('afterend', liveCard());
  }
  /* simplified home (2026-12-15): Prepi lives on the Yutuqlar (XP and badges) page, under its hero; the live
     activity card is no longer on home (the quick duel is in the Mashq group). */
  function inject() {
    if (cv() !== 'yutuqlar' || !me() || !G()) return;
    const h = $q('#gmPage .gmhero'); if (!h || $q('#gmPet')) return;
    h.insertAdjacentHTML('afterend', petCard()); bindPet($q('#gmPet'));
  }
  function refreshPet() { const c = $q('#gmPet'); if (!c) return; const w = document.createElement('div'); w.innerHTML = c.classList.contains('gmpetm') ? petMini() : petCard(); const n = w.firstElementChild; c.replaceWith(n); bindPet(n) }

  /* finished work → next step (+ pet refresh) */
  function wrap(name, after) { const o = window[name]; if (typeof o !== 'function' || o.__lv) return; const w = function () { const r = o.apply(this, arguments); try { after.apply(null, arguments) } catch (e) { } return r }; Object.assign(w, o); w.__lv = 1; window[name] = w }
  function hook() {
    wrap('rdSaveLocal', () => showNext()); wrap('lsSaveLocal', () => showNext()); wrap('wrMarkDone', () => showNext('write'));
    if (typeof store !== 'undefined' && !store.__lv) {
      const os = store.set, cnt = v => v && typeof v === 'object' ? Object.keys(v).length : 0;
      store.set = function (k, v) { const b = (k === 'grDone' || k === 'arDone') ? cnt(store.get(k, {})) : -1; const r = os.apply(store, arguments); try { if (b >= 0 && cnt(v) > b) showNext(k === 'grDone' ? 'gram' : 'art') } catch (e) { } return r };
      store.__lv = 1;
    }
  }
  let started = false;
  function start() {
    if (started || typeof store === 'undefined') return; started = true; hook();
    const app = document.getElementById('app'); let t = 0;
    if (app) new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { hook(); inject() }, 120) }).observe(app, { childList: true });
    /* keep the numbers fresh while the home page is open; the pet follows new XP */
    /* (2026-12-14) both timers run only while the home page is open and visible (they used to run forever) */
    let lastXp = -1, xpT = 0;
    const xpTick = () => { if (document.hidden) return; const g = G(); if (g && g.xp !== lastXp) { if (lastXp >= 0) refreshPet(); lastXp = g.xp } };
    const timers = () => {
      const on = cv() === 'home' && document.visibilityState === 'visible';
      if (on && !liveT) { xpTick(); liveT = setInterval(() => { if (cv() === 'home' && document.visibilityState === 'visible' && $q('#gmLive')) loadLive() }, 60000); xpT = setInterval(xpTick, 2000) }
      else if (!on && liveT) { clearInterval(liveT); clearInterval(xpT); liveT = xpT = 0 }
    };
    if (window.onRoute) window.onRoute(timers, true);
    document.addEventListener('visibilitychange', timers); timers();
    setTimeout(inject, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 20)); else setTimeout(start, 20);
  addEventListener('load', () => { start(); hook() }); addEventListener('mod', () => { if (started) hook() });
})();
