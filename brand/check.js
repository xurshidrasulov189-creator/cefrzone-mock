/* CEFRprep "Daraja tekshiruvi": the 2-week level checkpoint (2026-12-14, Islamov approved). Prep site only.
   - Due 14 days after the last level result: max(mls_lvl.at from the level test in brand/ux.js, last checkpoint).
   - A short mixed check (~10–15 min): 1 Reading part + 1 Listening part from open (unlocked) tests, never the
     level test's own parts and never the parts of the previous checkpoint. It runs on the SAME route engine as the
     level test (mls_route, k:'chk'; brand/ux.js routeAfter advances it), so there is no second test engine.
   - Scored with window.rl75 (one curve site-wide) → new estimate. History: mls_chk [{at,s75,lv,c,n,u,p,from}],
     synced (SYNC_KEYS 'chk', 'chksn'). Snooze ("Keyinroq", 2 days): mls_chksn = time until which it is hidden.
   - Exports: chkDue() for the home "Keyingi qadam" card (brand/prep.js), chkLater(), chkStart(), chkHTML()
     for Darajam (brand/extra.js RV.score). View: #chk (intro / progress), #chk/res (last result).
   - The newest estimate wins on the dashboard: uxInfo().lv gets the checkpoint score when it is newer than the
     level test (the level test record itself is never changed).
   - Premium plan: if the checkpoint level is above the plan's level, the result offers pmLvUp (premium/premium.js). */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const G = (k, d) => store.get(k, d), S = (k, v) => store.set(k, v);
  const cv = () => window.__curView ? __curView() : 'home';
  const q$ = s => document.querySelector('#app ' + s);
  const D1 = 864e5, D14 = 14 * D1, D2 = 2 * D1;
  const lvOf = s => s == null ? '—' : s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : T('below B1', 'B1 dan past');
  const LVC = { C1: '#7c3aed', B2: '#2f6fd6', B1: '#14a39a' };
  const chip = l => `<span class="xlv" style="--c:${LVC[l] || '#9a6b00'}">${esc(l)}</span>`;
  const to75 = (c, n) => window.rl75 ? rl75(c, n) : Math.round(c / (n || 1) * 75);
  const SKN = { r: 'Reading', l: 'Listening' }, SKI = { r: 'book-open', l: 'headphones' };
  const NQ = { r: { 1: 6, 2: 8, 3: 6, 4: 9, 5: 6 }, l: { 1: 8, 2: 6, 3: 4, 4: 5, 5: 6, 6: 6 } };
  const MIN = { r: { 1: 6, 2: 10, 3: 9, 4: 14, 5: 10 }, l: { 1: 5, 2: 5, 3: 5, 4: 5, 5: 7, 6: 6 } };
  /* parts rotate from one checkpoint to the next; the level test's parts (Test 3: L2, L5, R3) are never used */
  const RP = [3, 1, 2, 5], LP = [2, 5, 6, 3], LVK = ['l3:2', 'l3:5', 'r3:3'];
  const sid = st => st.s + st.t + ':' + st.p;
  const stepGo = st => [st.s === 'r' ? 'rtest' : 'ltest', `${st.t}|part|${st.p}`];
  const PN = (s, p) => { try { return s === 'r' ? rdPN(p) : lsPN(p) } catch (e) { return 'Part ' + p } };
  const fmtD = at => { const d = new Date(at); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') };

  const K = window.SYNC_KEYS = window.SYNC_KEYS || [];
  ['chk', 'chksn'].forEach(k => { if (!K.includes(k)) K.push(k) });

  /* ---------- data ---------- */
  const hist = () => { const H = G('chk', []); return (Array.isArray(H) ? H : []).filter(x => x && x.at && x.s75 != null).map(x => { const y = Object.assign({}, x); ['at', 's75', 'c', 'n', 'from'].forEach(k => { if (y[k] != null) y[k] = +y[k] || 0 }); y.lv = lvOf(y.s75); y.u = Array.isArray(y.u) ? y.u.map(String) : []; y.p = (Array.isArray(y.p) ? y.p : []).map(a => Array.isArray(a) ? [+a[0] || 0, +a[1] || 0] : null); return y }).sort((a, b) => a.at - b.at) }; /* only numbers: this list also comes from the synced account state */
  const last = () => { const H = hist(); return H[H.length - 1] || null };
  const lvl = () => { const v = G('lvl', null); return v && v.at && v.v != null ? Object.assign({}, v, { at: +v.at || 0, v: +v.v || 0 }) : null };
  const base = () => { const v = lvl(), L = last(); return Math.max(v ? v.at : 0, L ? L.at : 0) };
  /* the score the student has now: the newest of the level test and the last checkpoint */
  const nowScore = () => { const v = lvl(), L = last(); return L && (!v || L.at > v.at) ? L.s75 : v ? v.v : null };
  const live = R => R && R.steps && R.i < R.steps.length && Date.now() - R.at < 7 * D1;
  const route = () => { const R = G('route', null); return R && R.k === 'chk' && live(R) ? R : null };
  const nextAt = () => base() + D14;

  /* home "Keyingi qadam": null = not now; {cont} = a checkpoint is half done; {due} = time for one */
  window.chkDue = function () {
    if (!(window.ME && ME()) || !lvl()) return null;
    if (document.body.classList.contains('inexam')) return null;
    const rc = route(); if (rc) return { cont: 1, i: rc.i, n: rc.steps.length };
    const R = G('route', null); /* another route (level test retake, Today's 20 min started today) is in progress */
    if (live(R) && (R.k !== 'today' || Math.floor((R.at + 5 * 36e5) / D1) === Math.floor((Date.now() + 5 * 36e5) / D1))) return null;
    if (Date.now() < nextAt()) return null;
    if ((+G('chksn', 0) || 0) > Date.now()) return null;
    return { due: 1, days: Math.floor((Date.now() - base()) / D1) };
  };
  window.chkLater = function () { S('chksn', Date.now() + D2) };

  /* ---------- picking the parts ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function pick() {
    try { await Promise.race([Promise.all([typeof rdState === 'function' ? rdState() : 0, loadMod('listening').then(() => lsState())]), wait(6000)]) } catch (e) { }
    const H = hist(), k = H.length, prev = new Set((H[k - 1] || {}).u || []);
    const one = (s, p) => {
      let N = 70; try { N = (s === 'r' ? RD.n : LS.n) || 70 } catch (e) { }
      const lk = n => { try { return s === 'r' ? rdLocked(n) : lsLocked(n) } catch (e) { return n > 3 } };
      const B = G(s === 'r' ? 'rdbest' : 'lsbest', {}) || {}, id = n => s + n + ':' + p;
      const pass = [n => !lk(n) && !prev.has(id(n)) && !LVK.includes(id(n)) && !B[`${n}:part:${p}`], n => !lk(n) && !prev.has(id(n)) && !LVK.includes(id(n)), n => !lk(n) && !prev.has(id(n))];
      for (const ok of pass) for (let i = 0; i < N; i++) { const n = (k + i) % N + 1; if (ok(n)) return { s, t: n, p } }
      return { s, t: 1, p };
    };
    return [one('r', RP[k % RP.length]), one('l', LP[k % LP.length])];
  }
  let starting = false;
  window.chkStart = async function (btn) {
    if (starting) return; starting = true; if (btn) btn.disabled = true;
    try {
      const steps = await pick();
      S('route', { k: 'chk', steps, i: 0, res: [], at: Date.now(), from: nowScore() });
      try { localStorage.removeItem('mls_chksn') } catch (e) { }
      const [v, id] = stepGo(steps[0]); go(v, id);
    } finally { starting = false; if (btn) btn.disabled = false }
  };

  /* ---------- after each result page: progress banner, finish ---------- */
  let doneKey = '';
  function banner(html) { const app = document.getElementById('app'), b = document.createElement('div'); b.className = 'card ubn chkbn'; b.innerHTML = `<div class="ubr">${html}</div>`; const w = app.firstElementChild; (w || app).insertBefore(b, w ? w.firstChild : null) }
  function finish(R, key) {
    const c = R.res.reduce((x, y) => x + (y ? y[0] : 0), 0), n = R.res.reduce((x, y) => x + (y ? y[1] : 0), 0), s75 = to75(c, n || 1);
    const H = G('chk', []), L = Array.isArray(H) ? H : [];
    L.push({ at: Date.now(), s75, lv: lvOf(s75), c, n, u: R.steps.map(sid), p: R.res, from: R.from == null ? null : R.from });
    S('chk', L.slice(-40));
    try { localStorage.removeItem('mls_route') } catch (e) { }
    doneKey = key;
  }
  function after(s) {
    const E = s === 'r' ? (typeof RD !== 'undefined' && RD.E) : (typeof LS !== 'undefined' && LS.E);
    if (!E || !E.rev || !E.when || E.mode !== 'part' || !document.getElementById('app') || document.querySelector('#app .chkbn')) return;
    const key = s + E.t.id + ':' + E.when, R = G('route', null);
    const res = () => banner(`<span class="ubi">${I('party-popper')}</span><span><b>${T('Level check finished!', 'Daraja tekshiruvi tugadi!')}</b><small>${T('See your new estimate', 'Yangi taxminiy ballingizni koʻring')}</small></span><button class="pri" data-go="chk" data-id="res">${T('See my result', 'Natijani koʻrish')} ${I('arrow-right')}</button>`);
    if (doneKey === key) return res();
    if (!R || R.k !== 'chk' || !R.steps || !R.i) return;
    const st = R.steps[R.i - 1]; if (!st || st.s !== s || +st.t !== +E.t.id || +st.p !== +E.part || R.res.length !== R.i) return;
    if (R.i < R.steps.length) {
      const nx = R.steps[R.i], [v, id] = stepGo(nx);
      return banner(`<span class="ubi">${I('clipboard-check')}</span><span><b>${T('Level check', 'Daraja tekshiruvi')}: ${R.i}/${R.steps.length} ${T('done', 'tayyor')}</b><small>${T('Next', 'Keyingisi')}: ${SKN[nx.s]} · Part ${nx.p} · ~${MIN[nx.s][nx.p]} ${T('min', 'daq')}</small></span><button class="pri" data-go="${v}" data-id="${id}">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>`);
    }
    finish(R, key); res();
  }
  /* runs after every other wrapper (ux.js advances the route synchronously inside its own wrapper) */
  function wrap(name, s) { const o = window[name]; if (typeof o !== 'function' || o.__chk) return; const f = function () { const r = o.apply(this, arguments); setTimeout(() => { try { after(s) } catch (e) { console.warn('chk', e) } }, 0); return r }; f.__chk = 1; Object.keys(o).forEach(k => { f[k] = o[k] }); window[name] = f } /* keep the other wrappers' flags (__ux, __gw) so nobody wraps twice */
  function wrapInfo() {
    const o = window.uxInfo; if (typeof o !== 'function' || o.__chk) return;
    const f = function () { const U = o.apply(this, arguments); try { const L = last(); if (U && U.lv && L && L.at > (U.lv.at || 0)) U.lv = Object.assign({}, U.lv, { v: L.s75, lv: L.lv, chk: 1 }) } catch (e) { } return U };
    Object.keys(o).forEach(k => { f[k] = o[k] }); f.__chk = 1; window.uxInfo = f;
  }

  /* ---------- small history chart (level test + checkpoints) ---------- */
  function points() {
    const P = [], v = lvl(); if (v) P.push({ at: v.at, s: v.v, k: 'lvl' });
    hist().forEach(x => P.push({ at: x.at, s: x.s75, k: 'chk' }));
    return P.sort((a, b) => a.at - b.at).slice(-8);
  }
  function spark(P) {
    if (P.length < 2) return '';
    const W = 300, H = 76, pad = 14, lo = Math.max(0, Math.min.apply(null, P.map(p => p.s)) - 6), hi = Math.min(75, Math.max.apply(null, P.map(p => p.s)) + 6), sp = Math.max(1, hi - lo);
    const X = i => pad + i * (W - 2 * pad) / (P.length - 1), Y = s => H - pad - (s - lo) / sp * (H - 2 * pad);
    const line = P.map((p, i) => `${X(i).toFixed(1)},${Y(p.s).toFixed(1)}`).join(' ');
    const bands = [38, 51, 65].filter(b => b > lo && b < hi).map(b => `<line x1="0" x2="${W}" y1="${Y(b).toFixed(1)}" y2="${Y(b).toFixed(1)}" class="chkb"/>`).join('');
    return `<div class="chksp"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${T('Score history', 'Ball tarixi')}: ${P.map(p => p.s).join(', ')}">${bands}<polyline points="${line}" class="chkl"/>${P.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.s).toFixed(1)}" r="4" class="chkd${p.k === 'lvl' ? ' lv' : ''}"/>`).join('')}</svg>
      <div class="chkx">${P.map(p => `<span><b>${p.s}</b><small>${fmtD(p.at)}</small></span>`).join('')}</div></div>`;
  }
  const delta = (a, b) => { if (a == null) return ''; const d = b - a; return `<span class="chkdl ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} ${T('pts', 'ball')}</span>` };

  /* Darajam (RV.score in brand/extra.js) */
  window.chkHTML = function () {
    const v = lvl(); if (!v) return '';
    const L = last(), due = Date.now() >= nextAt(), rc = route(), P = points();
    const head = L ? `${T('Last check', 'Oxirgi tekshiruv')}: <b>${L.s75}/75</b> ${chip(L.lv)} <span class="note">${fmtD(L.at)}</span>` : T('Every 2 weeks: a 10-minute check shows how your level moves.', 'Har 2 haftada: 10 daqiqalik tekshiruv darajangiz qanday oʻzgarayotganini koʻrsatadi.');
    const sub = rc ? T(`Started: ${rc.i}/${rc.steps.length} parts done.`, `Boshlangan: ${rc.i}/${rc.steps.length} part tayyor.`) : due ? T('A check is due now.', 'Tekshiruv vaqti keldi.') : T(`Next check: ${fmtD(nextAt())}`, `Keyingi tekshiruv: ${fmtD(nextAt())}`);
    return `<section class="card chkcard" id="scChk"><div class="chkh"><span class="xtag">${I('clipboard-check')} ${T('Level checks', 'Daraja tekshiruvlari')}</span></div>
      <p class="chkhl">${head}</p>${spark(P)}
      <div class="chkrow"><span class="note">${sub}</span><button class="sm${due || rc ? ' pri' : ''}" data-go="chk">${rc ? T('Continue', 'Davom etish') : due ? T('Check now', 'Hozir tekshirish') : L ? T('Details', 'Batafsil') : T('About the check', 'Tekshiruv haqida')} ${I('arrow-right')}</button></div></section>`;
  };

  /* ---------- #chk view ---------- */
  const intro = () => `<div class="xhd"><span class="xhi">${I('clipboard-check')}</span><div><h1>${T('Level check', 'Daraja tekshiruvi')}</h1><p class="note">${T('About 10–15 minutes · 2 short parts · every 2 weeks', 'Taxminan 10–15 daqiqa · 2 ta qisqa part · har 2 haftada')}</p></div></div>`;
  function stepsHTML(steps, R) {
    return `<ol class="usteps">${steps.map((st, k) => { const ok = R && k < R.i, cur = R ? k === R.i : k === 0, r = R && R.res[k];
      return `<li class="${ok ? 'ok' : ''}${cur ? ' cur' : ''}"><span class="n">${ok ? I('check') : k + 1}</span><span><b>${SKN[st.s]} · Part ${st.p} · ${esc(PN(st.s, st.p))}</b><small>${ok && r ? `${r[0]}/${r[1]} ${T('correct', 'toʻgʻri')}` : `Test ${st.t} · ${NQ[st.s][st.p]} ${T('questions', 'savol')} · ~${MIN[st.s][st.p]} ${T('min', 'daq')}`}</small></span></li>` }).join('')}</ol>`;
  }
  function result(x) {
    const H = hist(), from = x.from, pct = Math.round(x.s75 / 75 * 100), next = x.at + D14;
    const fromLv = from == null ? '' : lvOf(from);
    return `<div class="uw">${intro()}
      <div class="card" style="padding:20px"><span class="xtag">${I('trending-up')} ${T('Your new estimate', 'Yangi taxminiy ballingiz')}</span>
        <div class="chkbig">${from != null ? `<span class="chkold">${from}</span><span class="chkar">${I('arrow-right')}</span>` : ''}<span class="xbig">${x.s75}<small> / 75</small></span></div>
        <div class="row" style="gap:8px;align-items:center;margin-top:8px">${from != null && fromLv !== x.lv ? chip(fromLv) + I('arrow-right') : ''}${chip(x.lv)}${delta(from, x.s75)}<span class="note">(${T('estimate', 'taxminiy')}) · ${x.c}/${x.n} ${T('correct', 'toʻgʻri')}</span></div>
        <div class="xbar"><i style="width:${pct}%"></i><em style="left:${38 / 75 * 100}%"></em><em style="left:${51 / 75 * 100}%"></em><em style="left:${65 / 75 * 100}%"></em><span style="left:${38 / 75 * 100}%">B1</span><span style="left:${51 / 75 * 100}%">B2</span><span style="left:${65 / 75 * 100}%">C1</span></div>
        ${(x.u || []).length ? `<ol class="usteps">${x.u.map((u, k) => { const m = /^([rl])(\d+):(\d+)$/.exec(u) || [], r = (x.p || [])[k] || [0, 0]; return m[1] ? `<li class="ok"><span class="n">${I('check')}</span><span><b>${SKN[m[1]]} · Part ${m[3]} · ${esc(PN(m[1], +m[3]))}</b><small>Test ${m[2]} · ${r[0]}/${r[1]} ${T('correct', 'toʻgʻri')}</small></span></li>` : '' }).join('')}</ol>` : ''}
        <p class="note" style="margin:12px 0 0">${T(`An estimate from ${x.n} questions, not an official result. Full mocks give a more exact score.`, `${x.n} ta savoldan olingan taxmin, rasmiy natija emas. Toʻliq mocklar aniqroq ball beradi.`)}</p></div>
      ${points().length >= 2 ? `<div class="card chkcard" style="margin-top:14px"><span class="xtag">${I('gauge')} ${T('How your score moves', 'Ballingiz qanday oʻzgarmoqda')}</span>${spark(points())}<p class="note" style="margin:6px 0 0">${T('First dot: level test, then every check.', 'Birinchi nuqta: daraja testi, keyin har bir tekshiruv.')}</p></div>` : ''}
      <div id="chkPlan"></div>
      <div class="row" style="margin-top:16px"><button class="pri big" data-go="today">${I('zap')}${T('Start today\'s 20 minutes', 'Bugungi 20 daqiqani boshlash')}</button><button class="big" data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button></div>
      <p class="note" style="margin-top:14px">${I('calendar-days')} ${T(`Next check: ${fmtD(next)}.`, `Keyingi tekshiruv: ${fmtD(next)}.`)} ${H.length > 1 ? T(`Checks so far: ${H.length}.`, `Hozirgacha tekshiruvlar: ${H.length}.`) : ''}</p></div>`;
  }
  /* Premium personal plan below the new level → offer to rebuild the remaining days (premium/premium.js pmLvUp) */
  async function planOffer(x) {
    const box = q$('#chkPlan'); if (!box || typeof window.pmLvUpInfo !== 'function') return;
    let info = null; try { info = await Promise.race([pmLvUpInfo(x.lv), wait(7000).then(() => null)]) } catch (e) { }
    if (!info || !box.isConnected || cv() !== 'chk') return;
    box.innerHTML = `<div class="card chkpl"><span class="xtag">${I('calendar-days')} ${T('My Premium plan', 'Premium rejam')}</span>
      <p style="margin:8px 0 4px"><b>${T(`Your plan is for ${esc(info.from === '?' ? 'B1' : info.from)}; the check shows ${esc(info.to)}.`, `Rejangiz ${esc(info.from === '?' ? 'B1' : info.from)} darajasi uchun; tekshiruv ${esc(info.to)}ni koʻrsatdi.`)}</b></p>
      <p class="note" style="margin:0 0 12px">${T(`The remaining ${info.left} days are rebuilt at ${esc(info.to)} from today. Today's ticks start again.`, `Qolgan ${info.left} kun bugundan ${esc(info.to)} darajasida qayta tuziladi. Bugungi belgilar yangidan boshlanadi.`)}</p>
      <button class="pri prembtn" id="chkUp">${I('sparkles')}${T('Fit the plan to my new level', 'Rejani yangi darajaga moslash')}</button><p class="note" id="chkUpE" role="status" style="margin:8px 0 0"></p></div>`;
    const b = q$('#chkUp'), er = q$('#chkUpE');
    b.onclick = async () => {
      b.disabled = true; er.textContent = T('Building…', 'Tuzilmoqda…');
      try { const g = await pmLvUp(x.lv); if (!g) throw new Error(T('The plan could not be changed.', 'Rejani oʻzgartirib boʻlmadi.'));
        box.innerHTML = `<div class="card chkpl"><b>${I('circle-check')} ${T(`Your plan is now at ${esc(info.to)}.`, `Rejangiz endi ${esc(info.to)} darajasida.`)}</b><div class="row" style="margin-top:10px"><button class="sm" data-go="plan">${T('Open my plan', 'Rejani ochish')} ${I('arrow-right')}</button></div></div>` }
      catch (e) { b.disabled = false; er.textContent = /premium/i.test(e.message) ? T('Premium is needed.', 'Premium kerak.') : T('Could not save. Check the internet and try again.', 'Saqlab boʻlmadi. Internetni tekshirib, qayta urinib koʻring.') }
    };
  }
  RV.chk = async function (arg) {
    const app = document.getElementById('app'), v = lvl(), R = route(), L = last();
    if (arg === 'res' && L) { app.innerHTML = result(L); planOffer(L); window.scrollTo(0, 0); return }
    if (!v) {
      app.innerHTML = `<div class="uw">${intro()}<div class="card uempty"><span class="ubi">${I('flag')}</span><h2 style="margin:0 0 6px">${T('Start with the level test', 'Avval daraja testini ishlang')}</h2><p class="note" style="margin:0 0 14px">${T('The level check compares your score with your last result, so it needs a first result.', 'Daraja tekshiruvi ballingizni oxirgi natija bilan solishtiradi, shuning uchun birinchi natija kerak.')}</p><button class="pri big" data-go="level">${I('circle-play')}${T('Start the level test', 'Daraja testini boshlash')}</button></div></div>`;
      return;
    }
    const due = Date.now() >= nextAt(), sc = nowScore();
    const steps = R ? R.steps : null;
    app.innerHTML = `<div class="uw">${intro()}<div class="card" style="padding:18px">
        <p style="margin:0 0 14px;font-size:16px">${T(`Two short parts from tests you have not used for a check. At the end you see your old and new estimate (now ${sc}/75).`, `Tekshiruvda ishlatilmagan testlardan 2 ta qisqa part. Oxirida eski va yangi taxminiy ballingizni koʻrasiz (hozir ${sc}/75).`)}</p>
        ${steps ? stepsHTML(steps, R) : `<ol class="usteps"><li class="cur"><span class="n">1</span><span><b>Reading · ${T('1 part', '1 ta part')}</b><small>${T('6–8 questions', '6–8 savol')} · ~6–10 ${T('min', 'daq')}</small></span></li><li><span class="n">2</span><span><b>Listening · ${T('1 part', '1 ta part')}</b><small>${T('4–6 questions · headphones', '4–6 savol · quloqchin')} · ~5–7 ${T('min', 'daq')}</small></span></li></ol>`}
        <button class="pri big ugo" id="chkGo">${I('circle-play')}${R ? T('Continue', 'Davom etish') + ` (${R.i + 1}/${R.steps.length})` : T('Start the check', 'Tekshiruvni boshlash')}</button>
        ${R ? `<p class="note" style="text-align:center;margin:12px 0 0"><a href="#" id="chkRe">${T('Start again with new parts', 'Yangi partlar bilan qayta boshlash')}</a></p>` : !due ? `<p class="note" style="text-align:center;margin:12px 0 0">${T(`The next check is due on ${fmtD(nextAt())}; you can take it earlier.`, `Keyingi tekshiruv ${fmtD(nextAt())} da; xohlasangiz oldinroq ham ishlashingiz mumkin.`)}</p>` : `<p class="note" style="text-align:center;margin:12px 0 0"><a href="#" id="chkLater">${T('Later (in 2 days)', 'Keyinroq (2 kundan keyin)')}</a></p>`}</div>
      ${L ? `<p class="note">${T('Last check', 'Oxirgi tekshiruv')}: ${L.s75}/75 · ${esc(L.lv)} · ${fmtD(L.at)} · <a href="#" data-go="chk" data-id="res">${T('see', 'koʻrish')}</a></p>` : ''}</div>`;
    q$('#chkGo').onclick = e => { if (R) { const [v2, id] = stepGo(R.steps[R.i]); go(v2, id) } else chkStart(e.currentTarget) };
    const re = q$('#chkRe'); if (re) re.onclick = e => { e.preventDefault(); try { localStorage.removeItem('mls_route') } catch (x) { } chkStart() };
    const lt = q$('#chkLater'); if (lt) lt.onclick = e => { e.preventDefault(); chkLater(); go('home') };
  };

  /* "Keyinroq" on the home card (brand/prep.js renders #pdNxLater) */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#pdNxLater'); if (!b) return;
    e.preventDefault(); chkLater(); if (window.prepHome && cv() === 'home') prepHome();
  });

  const st = document.createElement('style');
  st.textContent = `
.chkcard{padding:16px 18px;margin:0 0 18px}.chkh{display:flex;align-items:center;gap:8px}
.chkhl{margin:8px 0 4px;display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}
.chkrow{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:8px}.chkrow .sm{min-height:44px}
.chksp{margin:6px 0 0}.chksp svg{display:block;width:100%;height:76px;overflow:visible}
.chkl{fill:none;stroke:var(--acc);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.chkd{fill:var(--card);stroke:var(--acc);stroke-width:2.5;vector-effect:non-scaling-stroke}.chkd.lv{fill:var(--acc)}
.chkb{stroke:var(--line);stroke-width:1;stroke-dasharray:4 4;vector-effect:non-scaling-stroke}
.chkx{display:flex;justify-content:space-between;gap:4px;margin-top:4px;padding:0 4px}.chkx span{text-align:center;min-width:0;line-height:1.15}.chkx b{display:block;font-size:14px}.chkx small{color:var(--mut);font-size:11.5px}
.chkbig{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px}
.chkold{font-size:34px;font-weight:800;color:var(--mut);line-height:1.1}.chkar{font-size:24px;color:var(--mut);line-height:1.6}
.chkdl{font-weight:800;font-size:14px;padding:2px 10px;border-radius:99px;background:var(--soft);color:var(--mut)}
.chkdl.up{color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent)}html:not([data-pt=dark]) .chkdl.up{color:color-mix(in srgb,var(--ok) 55%,var(--ink))}#chkLater{display:inline-flex;align-items:center;min-height:44px;padding:0 8px}#pdNxLater{min-height:44px}.chkdl.dn{color:var(--red);background:color-mix(in srgb,var(--red) 12%,transparent)}
.chkpl{margin-top:14px;padding:16px 18px;border:1.5px solid var(--amb);background:color-mix(in srgb,var(--amb) 8%,var(--card))}
@media (max-width:420px){.chkold{font-size:28px}.chkx small{font-size:10.5px}}
`;
  document.head.appendChild(st);

  RV.chk.__chk = 1;
  function boot() { wrap('rdResult', 'r'); wrap('lsResult', 'l'); wrapInfo() }
  boot(); addEventListener('load', boot); addEventListener('mod', boot);
})();
