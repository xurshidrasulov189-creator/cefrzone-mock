/* CEFRprep — "Doʻst bilan duel" (2026-12-13).
   Two students do the same Reading or Listening part at the same time. More correct answers wins; equal → the one
   who finished sooner. A creates the duel (view 'duel'), shares the link ?duel=CODE (Telegram share or copy) or the
   6-letter code; B opens it and joins; the server (tools/duel.sql) picks the test + part and the start time.
   Both see a 3-2-1 countdown, then the normal Reading/Listening test screen with the friend's live progress and a
   time limit on top. After both finish: winner screen, rematch, "see my mistakes".
   The test screens are reused: RD.E / LS.E get a `duel` code; rdSubmit/lsSubmit and rdRender/lsRender/…NavMark are
   wrapped. If the SQL is not run yet the page says the duel is being set up. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const $q = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  const SITE_URL = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const link = c => SITE_URL() + '?duel=' + c + '&src=duel';
  const inTg = () => /tgWebApp/.test(location.hash + (sessionStorage.getItem('mls_tgh') || ''));
  const missing = e => /could not find|schema cache|does not exist/i.test(e && e.message || '');
  function ev(name) {
    try {
      if (window.prepTrack) return prepTrack('d_' + name);
      if (!on()) return; const d = localStorage.getItem('mls_dev'); if (!d) return; const me = ME();
      rpc('track', { p_dev: d, p_view: ('d_' + name).slice(0, 30), p_src: localStorage.getItem('mls_src') || 'direct', p_mob: /Mobi|Android|iPhone/i.test(navigator.userAgent), p_sid: me && me.sid || null }).catch(() => { });
    } catch (e) { }
  }
  const PN = (k, p) => { try { return k === 'r' ? rdPN(p) : lsPN(p) } catch (e) { return '' } };
  const NP = k => k === 'r' ? 5 : 6;
  const kindName = k => k === 'r' ? 'Reading' : 'Listening';
  const kindIc = k => k === 'r' ? 'book-open' : 'headphones';
  const ini = n => esc(String(n || '?').trim().charAt(0).toUpperCase() || '?');

  /* ---------- state + polling ---------- */
  const D = { code: null, s: null, off: 0, poll: 0, busy: false, pushed: -1, pushT: 0, cdT: 0, limT: 0, celebrated: {} };
  window.DUEL = D;
  const call = (fn, args) => { const me = ME(); return within(rpc(fn, Object.assign({ p_sid: me.sid, p_pin: me.pin }, args || {})), 9000) };
  const srvNow = () => Date.now() + D.off;
  const startMs = s => s && s.start ? Date.parse(s.start) - D.off : 0; // local clock time of the start
  function took(s) { if (!s || typeof s !== 'object') throw new Error('empty duel reply'); if (s.now) D.off = Date.parse(s.now) - Date.now(); D.s = s; return s }
  const E = () => { const r = typeof RD !== 'undefined' && RD.E && RD.E.duel ? RD.E : null, l = typeof LS !== 'undefined' && LS.E && LS.E.duel ? LS.E : null; return r || l }
  const testOpen = () => { const e = E(); return !!(e && e.duel === D.code && !e.rev && $q('.rx')) };
  function stopPoll() { clearTimeout(D.poll); D.poll = 0 }
  function schedule(ms) {
    stopPoll();
    D.poll = setTimeout(async () => {
      if (!D.code || !ME()) return;
      if (cv() !== 'duel' && !testOpen()) return; // left the duel
      if (document.visibilityState !== 'visible') return schedule(3000);
      try { took(await call('duel_state', { p_code: D.code })) } catch (e) { return schedule(4000) }
      if (testOpen()) { chip(); if (D.s.st === 'done' && D.s.left && D.s.win === 'win' && !D.leftSeen) { D.leftSeen = 1; alertBox(T('Your friend gave up. Finish the part: you have already won.', 'Doʻstingiz taslim boʻldi. Partni yakunlang: siz allaqachon yutdingiz.')) } }
      else if (cv() === 'duel' && sig(D.s) !== D.sig) render();
      schedule(D.s.st === 'done' ? 5000 : 2000); // after the end: slower, only to catch a rematch offer
    }, ms);
  }

  /* ---------- the view ---------- */
  window.RV = window.RV || {};
  RV.duel = async function (arg) {
    stopPoll(); clearInterval(D.cdT);
    const code = String(arg || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const me = ME();
    if (!me) {
      if (code) try { sessionStorage.setItem('mls_duel', code) } catch (e) { }
      store.set('afterLogin', 'duel');
      app.innerHTML = shell(`<div class="card dlc dlin">${window.prepPrepi ? prepPrepi('wave', 76) : ''}<h2>${code ? T('A friend invited you to a duel!', 'Doʻstingiz sizni duelga chaqirdi!') : T('Duel with a friend', 'Doʻst bilan duel')}</h2><p class="note">${T('Sign up or log in (free) so we can show both names and save the winner.', 'Ikkala ism koʻrinishi va gʻolib saqlanishi uchun bepul roʻyxatdan oʻting yoki kiring.')}</p><button class="pri big" data-go="account">${I('log-in')}${T('Sign up / Log in', 'Roʻyxatdan oʻtish / Kirish')}</button>${code ? `<p class="note">${T('Duel code', 'Duel kodi')}: <b class="dlcode1">${code}</b></p>` : ''}</div>`, !code);
      ev('guest'); return;
    }
    let c = code; if (!c) try { c = sessionStorage.getItem('mls_duel') || ''; sessionStorage.removeItem('mls_duel') } catch (e) { }
    if (!c) return home();
    D.code = c; D.leftSeen = 0;
    const un = () => D.unsent === c ? T('Your result is kept on this device and will be sent by itself when the connection is back.', 'Natijangiz shu qurilmada saqlandi, aloqa tiklanishi bilan oʻzi yuboriladi.') : '';
    app.innerHTML = shell(`<div class="card dlc">${typeof skel === 'function' ? skel(2) : ''}</div>`);
    try { took(await call('duel_join', { p_code: c })) }
    catch (e) {
      D.code = null;
      const m = e.message || '';
      const msg = missing(e) ? T('Duels are being switched on. Try again in a little while.', 'Duel hozir ishga tushirilmoqda. Birozdan keyin qayta urinib koʻring.')
        : /not found/.test(m) ? T('No duel with this code. Check the code or ask your friend for a new link.', 'Bunday kodli duel yoʻq. Kodni tekshiring yoki doʻstingizdan yangi havola soʻrang.')
        : /full/.test(m) ? T('Two players are already in this duel. Ask your friend for a new link.', 'Bu duelda allaqachon ikki kishi bor. Doʻstingizdan yangi havola soʻrang.')
        : /expired/.test(m) ? T('This invitation is more than a day old. Ask your friend for a new one.', 'Bu taklif bir kundan eski. Doʻstingizdan yangisini soʻrang.')
        : /wrong pin/i.test(m) ? T('Please log in again.', 'Iltimos, qaytadan kiring.')
        : T('Could not open the duel. Check your internet.', 'Duelni ochib boʻlmadi. Internetni tekshiring.');
      app.innerHTML = shell(`<div class="card dlc dlin">${window.prepPrepi ? prepPrepi('sad', 64) : ''}<p>${msg}</p>${un() ? `<p class="note" role="status">${un()}</p>` : ''}${e.net || m === 'timeout' ? `<button class="pri" data-go="duel" data-id="${esc(c)}">${T('Try again', 'Qayta urinish')}</button>` : ''}<button ${e.net || m === 'timeout' ? '' : 'class="pri" '}data-go="duel">${I('swords')}${T('Start a new duel', 'Yangi duel boshlash')}</button></div>`);
      return;
    }
    if (cv() !== 'duel') return;
    ev(D.s.host ? 'open_host' : 'join');
    render(); schedule(1500);
  };

  function shell(inner, intro) {
    return `<div class="xw dlv"><div class="dlhero"><span class="dlhi">${I('swords')}</span><div><h1>${T('Duel with a friend', 'Doʻst bilan duel')}</h1>${intro !== false ? `<p>${T('The same Reading or Listening part at the same time. More correct answers wins; if equal, the faster one.', 'Bir xil Reading yoki Listening partini bir vaqtda ishlang. Koʻproq toʻgʻri javob bergan yutadi, teng boʻlsa tezroq tugatgan.')}</p>` : ''}</div></div>${inner}</div>`;
  }

  /* home: create a duel, join with a code, my score */
  async function home() {
    D.code = null;
    const k0 = store.get('duelK', 'r'), p0 = store.get('duelP', 0);
    const parts = k => `<button class="dlch ${!p0 ? 'on' : ''}" data-p="0">${I('shuffle')}${T('Random', 'Tasodifiy')}</button>` + Array.from({ length: NP(k) }, (_, i) => `<button class="dlch ${p0 === i + 1 ? 'on' : ''}" data-p="${i + 1}"><b>Part ${i + 1}</b><small>${esc(PN(k, i + 1))}</small></button>`).join('');
    app.innerHTML = shell(`<div class="card dlc dlnew">
      <h2>${T('1. Choose the section', '1. Boʻlimni tanlang')}</h2>
      <div class="dlseg" role="tablist">${['r', 'l'].map(k => `<button role="tab" data-k="${k}" aria-selected="${k === k0}">${I(kindIc(k))}${kindName(k)}</button>`).join('')}</div>
      <h2>${T('2. Choose the part', '2. Partni tanlang')}</h2>
      <div class="dlparts" id="dlParts">${parts(k0)}</div>
      <button class="pri big dlgo" id="dlNew">${I('swords')}${T('Create the duel and get a link', 'Duel yaratish va havola olish')}</button>
      <p class="note dlsm">${T('Free tests and this week\'s free mock are used. If you both have Premium, any of the tests can come up.', 'Bepul testlar va shu haftaning bepul mocki ishlatiladi. Ikkalangiz ham Premium boʻlsangiz, istalgan test chiqishi mumkin.')}</p></div>
     <div class="card dlc dljoin"><h2>${T('Have a code?', 'Kodingiz bormi?')}</h2><form id="dlJ" class="dljf"><input id="dlCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" aria-label="${T('Duel code', 'Duel kodi')}"><button class="pri" type="submit">${T('Join', 'Qoʻshilish')}</button></form></div>
     <div class="dlhow">${[['link', T('Send the link to a friend', 'Havolani doʻstingizga yuboring')], ['timer', T('3-2-1: you both start together', '3-2-1: ikkalangiz birga boshlaysiz')], ['trophy', T('See who won and the mistakes', 'Kim yutganini va xatolarni koʻring')]].map(([ic, t], i) => `<div><span>${i + 1}</span>${I(ic)}<b>${t}</b></div>`).join('')}</div>
     <div id="dlMy"></div>`);
    let K = k0, P = p0;
    const wire = () => app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { P = +b.dataset.p; store.set('duelP', P); app.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b)) });
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { K = b.dataset.k; store.set('duelK', K); if (P > NP(K)) { P = 0; store.set('duelP', 0) } app.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-selected', x === b)); $q('#dlParts').innerHTML = parts(K).replace(/dlch on/g, 'dlch').replace(`data-p="${P}"`, `data-p="${P}" data-on`); app.querySelectorAll('#dlParts [data-on]').forEach(x => x.classList.add('on')); wire() });
    wire();
    $q('#dlNew').onclick = async () => {
      const b = $q('#dlNew'); b.disabled = true;
      try { const s = took(await call('duel_new', { p_kind: K, p_part: P || null })); ev('new_' + K); history.replaceState(null, '', location.pathname); go('duel', s.code) }
      catch (e) { b.disabled = false; alertBox(missing(e) ? T('Duels are being switched on. Try again in a little while.', 'Duel hozir ishga tushirilmoqda. Birozdan keyin qayta urinib koʻring.') : /too many/.test(e.message) ? T('Too many duels today. Try tomorrow.', 'Bugun juda koʻp duel yaratildi. Ertaga urinib koʻring.') : T('Could not create the duel. Check your internet.', 'Duel yaratib boʻlmadi. Internetni tekshiring.')) }
    };
    $q('#dlJ').onsubmit = e => { e.preventDefault(); const c = $q('#dlCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { alertBox(T('The code has 6 letters and digits.', 'Kod 6 ta harf va raqamdan iborat.')); return } go('duel', c) };
    ev('home');
    try { const m = await call('duel_my', {}); const box = $q('#dlMy'); if (box && cv() === 'duel' && !D.code) box.innerHTML = myHTML(m) } catch (e) { }
  }
  function myHTML(m) {
    if (!m || !(m.list || []).length) return '';
    const row = s => { const w = s.win; const tag = w === 'win' ? `<em class="dlw">${T('Won', 'Yutdi')}</em>` : w === 'lose' ? `<em class="dll">${T('Lost', 'Yutqazdi')}</em>` : w === 'draw' ? `<em>${T('Draw', 'Durrang')}</em>` : `<em>${T('In progress', 'Davom etmoqda')}</em>`; return `<li><button data-go="duel" data-id="${s.code}">${I(kindIc(s.kind))}<span><b>${esc(s.op ? s.op.name : '')}</b><small>${kindName(s.kind)}${s.test ? ` · Test ${s.test} · Part ${s.part}` : ''}${s.me && s.me.c != null ? ` · ${s.me.c}:${s.op && s.op.c != null ? s.op.c : '–'}` : ''}</small></span>${tag}</button></li>` };
    return `<div class="card dlc dlmy"><h2>${I('trophy')}${T('My duels', 'Mening duellarim')}</h2><div class="dlsc"><div><b>${m.w}</b><span>${T('won', 'gʻalaba')}</span></div><div><b>${m.l}</b><span>${T('lost', 'magʻlubiyat')}</span></div><div><b>${m.d}</b><span>${T('draw', 'durrang')}</span></div></div><ul class="dlls">${m.list.map(row).join('')}</ul></div>`;
  }

  /* one duel: waiting room → countdown → running → result */
  const vs = s => `<div class="dlvs"><div class="dlpl me"><span class="dlav">${ini(s.me.name)}</span><b>${esc(s.me.name)}</b><small>${T('you', 'siz')}</small></div><span class="dlx">VS</span><div class="dlpl ${s.op ? '' : 'wait'}"><span class="dlav">${s.op ? ini(s.op.name) : '?'}</span><b>${s.op ? esc(s.op.name) : T('Waiting…', 'Kutilmoqda…')}</b><small>${T('friend', 'doʻst')}</small></div></div>`;
  const what = s => `<p class="dlwhat">${I(kindIc(s.kind))}<b>${kindName(s.kind)}</b>${s.test ? ` · Test ${s.test} · Part ${s.part}: ${esc(PN(s.kind, s.part))}` : ''}${s.lim ? ` · ${I('timer')}${Math.round(s.lim / 60)} ${T('min', 'daq')}` : ''}</p>`;
  const sig = s => s ? [s.code, s.st, s.op && s.op.prog, s.op && s.op.fin, s.me.c, s.win, s.next].join('|') : '';
  function render() {
    const s = D.s; if (!s || cv() !== 'duel') return;
    D.sig = sig(s);
    clearInterval(D.cdT);
    if (s.st === 'wait') {
      if (s.host) {
        const L = link(s.code);
        app.innerHTML = shell(`<div class="card dlc dlwait">${vs(s)}${what(s)}
          <p class="dlstep">${T('Send this link to your friend. The duel starts as soon as they open it.', 'Bu havolani doʻstingizga yuboring. U ochishi bilan duel boshlanadi.')}</p>
          <div class="dlcode" aria-label="${T('Duel code', 'Duel kodi')}">${String(s.code || '').split('').map(x => `<span>${esc(x)}</span>`).join('')}</div>
          <div class="dlshare"><button class="pri big" id="dlTg">${I('send')}${T('Send in Telegram', 'Telegramda yuborish')}</button><button class="big" id="dlCp">${I('link')}${T('Copy the link', 'Havolani nusxalash')}</button></div>
          <p class="dlpulse"><i></i><i></i><i></i>${T('Waiting for your friend…', 'Doʻstingiz kutilmoqda…')}</p>
          <button class="sm ghost2" id="dlCancel">${I('x')}${T('Cancel the duel', 'Duelni bekor qilish')}</button></div>`, false);
        const text = T(`${s.me.name} challenges you to a ${kindName(s.kind)} duel on CEFRprep! Code: ${s.code}`, `${s.me.name} sizni CEFRprepda ${kindName(s.kind)} duelga chaqirdi! Kod: ${s.code}`);
        $q('#dlTg').onclick = () => { ev('share_tg'); const u = 'https://t.me/share/url?url=' + encodeURIComponent(L) + '&text=' + encodeURIComponent(text); if (!(typeof tgOpen === 'function' && tgOpen(u))) window.open(u, '_blank', 'noopener') };
        $q('#dlCp').onclick = async () => { ev('share_copy'); try { if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent) && !inTg()) { await navigator.share({ title: 'CEFRprep duel', text, url: L }); return } await navigator.clipboard.writeText(text + '\n' + L); alertBox(T('Link copied. Paste it to your friend.', 'Havola nusxalandi. Uni doʻstingizga yuboring.')) } catch (e) { if (e && e.name === 'AbortError') return; prompt2(L) } };
        $q('#dlCancel').onclick = async () => { if (!await ask(T('Cancel this duel?', 'Bu duel bekor qilinsinmi?'), T('Cancel it', 'Bekor qilish'), T('Keep waiting', 'Kutishda davom etish'))) return; try { await call('duel_leave', { p_code: s.code }) } catch (e) { } D.code = null; go('duel') };
      } else app.innerHTML = shell(`<div class="card dlc dlwait">${vs(s)}<p class="dlpulse"><i></i><i></i><i></i>${T('Connecting…', 'Ulanmoqda…')}</p></div>`, false);
      return;
    }
    if (s.st === 'expired') { app.innerHTML = shell(`<div class="card dlc dlin"><p>${T('Nobody joined this duel within a day.', 'Bu duelga bir kun ichida hech kim qoʻshilmadi.')}</p><button class="pri" data-go="duel">${I('swords')}${T('Start a new duel', 'Yangi duel boshlash')}</button></div>`, false); return }
    if (s.st === 'count' || s.st === 'run') {
      const e = E();
      if (e && e.duel === s.code && e.rev) return result();          // I already finished: wait for the friend
      if (s.me.c != null) return result();
      if (s.st === 'run' && Date.now() - startMs(s) > 4000) {
        // came back to the page during the duel
        app.innerHTML = shell(`<div class="card dlc dlwait">${vs(s)}${what(s)}<p class="dlstep">${T('The duel is on!', 'Duel davom etmoqda!')} ${I('timer')} <b id="dlLeft">${fmt(s.lim - (Date.now() - startMs(s)) / 1000)}</b></p>
          <div class="dlshare"><button class="pri big" id="dlGoT">${I('arrow-right')}${e && e.duel === s.code ? T('Back to the test', 'Testga qaytish') : T('Start the part', 'Partni boshlash')}</button><button class="big" id="dlGive">${I('flag')}${T('Give up', 'Taslim boʻlish')}</button></div></div>`, false);
        $q('#dlGoT').onclick = () => launch(s);
        $q('#dlGive').onclick = async () => { if (!await ask(T('Give up? Your friend wins this duel.', 'Taslim boʻlasizmi? Bu duelda doʻstingiz yutadi.'), T('Give up', 'Taslim boʻlish'), T('Back', 'Orqaga'))) return; try { took(await call('duel_leave', { p_code: s.code })) } catch (e) { } const x = E(); if (x) x.duel = null; render() };
        return;
      }
      app.innerHTML = shell(`<div class="card dlc dlcount">${vs(s)}${what(s)}<div class="dlnum" id="dlNum" aria-live="assertive">3</div><p class="note">${s.kind === 'l' ? T('Put on headphones: the audio starts by itself.', 'Quloqchin taqing: audio oʻzi boshlanadi.') : T('Get ready: the text opens by itself.', 'Tayyorlaning: matn oʻzi ochiladi.')}</p></div>`, false);
      if (!D.loaded || D.loaded.code !== s.code) preload(s);
      const tick = () => { const left = Math.ceil((startMs(s) - Date.now()) / 1000), n = $q('#dlNum'); if (!n) return clearInterval(D.cdT); if (left <= 0) { clearInterval(D.cdT); n.textContent = T('Go!', 'Boshlang!'); setTimeout(() => cv() === 'duel' && launch(s), 350); return } const v = String(Math.min(left, 9)); if (n.textContent !== v) { n.textContent = v; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); try { window.sfx && sfx('tick') } catch (e) { } } };
      tick(); D.cdT = setInterval(tick, 200);
      return;
    }
    result();
  }

  /* ---------- running the part ---------- */
  function preload(s) {
    D.loaded = { code: s.code, p: (s.kind === 'r' ? rdState().then(() => rdLoad(s.test)) : lsState().then(() => lsLoad(s.test))) };
    D.loaded.p.catch(() => { });
    if (s.kind === 'l') D.loaded.p.then(t => { const P = t.parts[s.part - 1]; if (P && P.audio) { const a = lsAudio(); const src = new URL(P.audio, location.href).href; if (a.src !== src) { a.src = src; a.load() } } }).catch(() => { });
  }
  async function launch(s) {
    const e0 = E();
    if (e0 && e0.duel === s.code && !e0.rev) { if (s.kind === 'r') rdRender(); else { lsRender() } return }
    if (!D.loaded || D.loaded.code !== s.code) preload(s);
    let t; try { t = await D.loaded.p } catch (e) { D.loaded = null; alertBox(T('Could not open the test. Check your internet and tap again.', 'Testni ochib boʻlmadi. Internetni tekshirib, qayta bosing.')); if (cv() === 'duel') render(); return }
    const st = startMs(s) || Date.now(), base = { t, mode: 'part', part: s.part, key: 'duel:' + s.code, cur: s.part, ans: {}, start: st, rev: false, back: 'duel', backId: s.code, duel: s.code, lim: s.lim };
    D.pushed = -1;
    if (s.kind === 'r') { RD.E = base; rdRender() }
    else {
      LS.E = Object.assign(base, { ap: 0, apos: 0, endAt: 0 }); lsRender();
      const a = lsAudio(); a.currentTime = 0; a.play().catch(() => lsNeedTap());
    }
    ev('start_' + s.kind);
    clearInterval(D.limT); D.limT = setInterval(limTick, 1000);
    schedule(2000);
  }
  function limTick() {
    const e = E(); if (!e || e.rev || !$q('.rx')) { clearInterval(D.limT); return }
    const left = e.lim - (Date.now() - e.start) / 1000;
    const el = $q('#dlLim'); if (el) { el.textContent = fmt(left); el.parentNode.classList.toggle('low', left < 60) }
    if (left <= 0) { clearInterval(D.limT); alertBox(T('Time is up.', 'Vaqt tugadi.')); (D.s && D.s.kind === 'l' ? lsSubmit : rdSubmit)() }
  }
  function chip() {
    const e = E(), x = $q('.rx'); if (!e || e.rev || !x) return;
    x.classList.add('dlrx');
    const s = D.s, top = x.querySelector('.rx-top'); if (!top) return;
    let c = top.querySelector('.dlchip');
    if (!c) { c = document.createElement('span'); c.className = 'dlchip'; const tm = top.querySelector('#rxTm'); top.insertBefore(c, tm || top.querySelector('#rxClose')) }
    const n = (e.mode === 'part' ? (s && s.kind === 'l' ? lsQsOf(e) : rdQsOf(e)) : []).length;
    const op = s && s.op;
    const left = e.lim - (Date.now() - e.start) / 1000;
    c.innerHTML = `<span class="dlop" title="${T('Your friend', 'Doʻstingiz')}">${I('swords')}<b>${op ? esc(op.name.split(' ')[0]) : ''}</b> ${op ? (op.fin ? `${I('circle-check')}${T('finished', 'tugatdi')}` : `${op.prog}/${n}`) : ''}</span><span class="dltm ${left < 60 ? 'low' : ''}">${I('timer')}<b id="dlLim">${fmt(left)}</b></span>`;
  }
  function push() {
    const e = E(); if (!e || e.rev) return;
    const n = Object.values(e.ans).filter(v => v != null && v !== '').length;
    if (n === D.pushed) return; D.pushed = n;
    clearTimeout(D.pushT); D.pushT = setTimeout(() => { call('duel_prog', { p_code: e.duel, p_n: n }).then(took).then(chip).catch(() => { }) }, 600);
  }
  // wrap the test functions (classic-script globals, looked up at call time)
  function wrap(name, after, before) {
    const o = window[name]; if (typeof o !== 'function' || o.__dl) return;
    const f = function () { if (before) { const r = before.apply(this, arguments); if (r === false) return } const r = o.apply(this, arguments); try { after && after() } catch (e) { console.warn('duel', e) } return r };
    Object.assign(f, o); f.__dl = 1; window[name] = f;
  }
  function submitWrap(name) {
    const o = window[name]; if (typeof o !== 'function' || o.__dl) return;
    const f = async function () {
      const e = E(); const dc = e && !e.rev ? e.duel : null;
      if (!dc) return o.apply(this, arguments);
      clearInterval(D.limT); document.body.classList.add('dlsend');
      const v0 = cv(), me = ME();
      try { await o.apply(this, arguments) } finally { }
      /* the result is never lost: without a connection it waits in the outbox (app.js rpcKeep) and goes out by itself */
      D.unsent = dc;
      const a = { p_sid: me.sid, p_pin: me.pin, p_code: dc, p_c: e.score, p_n: e.tot };
      /* the server counts the score from the answers (tools/scores_1224.sql); a database without that update takes the number alone */
      const sent = rpcKeep('duel_done', Object.assign({ p_answers: cpAns(e, Object.keys(e.t.ans).filter(q => e.ans[q])) }, a), dc).catch(x => { if (missing(x)) return rpcKeep('duel_done', a, dc); throw x });
      sent.then(s => { if (D.unsent === dc) D.unsent = null; if (s && s.code === dc && D.code === dc) { took(s); if (cv() === 'duel' && !testOpen() && s.code === dc) render() } }, () => { });
      try { await within(sent, 9000) } catch (x) { }
      document.body.classList.remove('dlsend');
      document.querySelectorAll('.ptoast').forEach(x => x.remove());
      if (cv() !== v0) return; /* the student has already gone to another page */
      D.code = dc; go('duel', dc);
    };
    Object.assign(f, o); f.__dl = 1; window[name] = f;
  }

  /* ---------- result ---------- */
  function result() {
    const s = D.s; if (!s) return;
    const e = E(), mine = e && e.duel === s.code && e.rev ? e : null;
    const n = s.me.n || (s.op && s.op.n) || '';
    const opDone = s.st === 'done';
    let head, cls, mood;
    if (!opDone) { head = T('Waiting for your friend to finish…', 'Doʻstingiz tugatishini kutyapmiz…'); cls = 'wait'; mood = 'think' }
    else if (s.win === 'win') { head = T('You won!', 'Siz yutdingiz!'); cls = 'win'; mood = 'happy' }
    else if (s.win === 'lose') { head = T(`${esc(s.op.name.split(' ')[0])} won this time`, `Bu safar ${esc(s.op.name.split(' ')[0])} yutdi`); cls = 'lose'; mood = 'sad' }
    else if (s.win === 'draw') { head = T('A draw!', 'Durrang!'); cls = 'draw'; mood = 'happy' }
    else { head = T('Nobody finished', 'Hech kim tugatmadi'); cls = 'draw'; mood = 'think' }
    const why = opDone && s.win !== 'none' ? (s.left ? T('The other player gave up.', 'Raqib taslim boʻldi.') : s.me.c === (s.op && s.op.c) && s.me.c != null ? T('Same score: the faster one wins.', 'Ball teng: tezroq tugatgan yutadi.') : (s.op && !s.op.fin) || s.me.c == null ? T('One player did not finish in time.', 'Bir oʻyinchi vaqtida tugatmadi.') : '') : '';
    const col = (p, me) => `<div class="dlr ${me ? 'me' : ''}"><span class="dlav">${ini(p.name)}</span><b>${esc(p.name)}${me ? ` <small>(${T('you', 'siz')})</small>` : ''}</b><div class="dlrs">${p.c != null ? `${p.c}<small>/${p.n || n}</small>` : opDone ? '—' : `<small>${p.prog}/${n || '?'}</small>`}</div><span class="note">${p.secs != null ? `${I('timer')}${fmt(p.secs)}` : opDone ? T('did not finish', 'tugatmadi') : T('still working', 'hali ishlayapti')}</span></div>`;
    const incoming = s.next && opDone;
    app.innerHTML = shell(`<div class="card dlc dlres ${cls}">${window.prepPrepi ? prepPrepi(mood, 70) : ''}<h2>${head}</h2>${why ? `<p class="note">${why}</p>` : ''}${what(s)}
      <div class="dlrow">${col(s.me, true)}<span class="dlx">VS</span>${s.op ? col(s.op) : ''}</div>
      ${D.unsent === s.code && s.me.c == null ? `<p class="note" role="status">${T('Your result is kept on this device and will be sent by itself when the connection is back.', 'Natijangiz shu qurilmada saqlandi, aloqa tiklanishi bilan oʻzi yuboriladi.')}</p>` : ''}
      ${!opDone ? `<p class="dlpulse"><i></i><i></i><i></i>${T('The result appears here by itself.', 'Natija shu yerda oʻzi chiqadi.')}</p>` : ''}
      <div class="dlshare">${opDone ? `<button class="pri big" id="dlAgain">${I('repeat')}${incoming ? T('Accept the rematch', 'Revanshni qabul qilish') : T('Rematch', 'Revansh')}</button>` : ''}${mine ? `<button class="big" id="dlMist">${I('search')}${T('See my mistakes', 'Xatolarimni koʻrish')}</button>` : ''}</div>
      ${incoming ? `<p class="note dlinc">${I('swords')}${T(`${esc(s.op.name.split(' ')[0])} offers a rematch.`, `${esc(s.op.name.split(' ')[0])} revansh taklif qilmoqda.`)}</p>` : ''}
      <div class="dlft"><button class="sm" data-go="duel">${I('swords')}${T('New duel with someone else', 'Boshqa doʻst bilan yangi duel')}</button></div></div>`, false);
    const a = $q('#dlAgain'); if (a) a.onclick = async () => { a.disabled = true; try { const r = took(await call('duel_again', { p_code: s.code })); ev('again'); go('duel', r.code) } catch (x) { a.disabled = false; alertBox(T('Could not start a rematch. Check your internet.', 'Revansh boshlab boʻlmadi. Internetni tekshiring.')) } };
    const m = $q('#dlMist'); if (m) m.onclick = () => { ev('mist'); if (s.kind === 'r') { RD.E = mine; RD.E.back = 'duel'; RD.E.backId = s.code; rdResult() } else { LS.E = mine; LS.E.back = 'duel'; LS.E.backId = s.code; lsResult() } };
    if (opDone && s.win === 'win' && !D.celebrated[s.code] && window.prepCelebrate) { D.celebrated[s.code] = 1; prepCelebrate(1, T('Duel won', 'Duelda gʻalaba')) }
    if (opDone) ev('res_' + (s.win || 'none'));
  }

  /* ---------- small helpers ---------- */
  function ask(msg, y, n) { return typeof lsAsk === 'function' ? lsAsk(msg, y, n) : Promise.resolve(true) }
  function prompt2(L) { const d = document.createElement('div'); d.className = 'lstart'; d.innerHTML = `<div class="card"><p>${T('Copy this link:', 'Bu havolani nusxalang:')}</p><input value="${esc(L)}" readonly style="width:100%"><p><button class="pri">${T('Done', 'Tayyor')}</button></p></div>`; document.body.appendChild(d); const i = d.querySelector('input'); i.focus(); i.select(); d.querySelector('button').onclick = () => d.remove() }

  /* entry points: Reading / Listening hubs and the Mashq group */
  window.duelHub = k => `<button class="card dlhub" data-go="duel" onclick="try{localStorage.setItem('mls_duelK',JSON.stringify('${k}'))}catch(e){}"><span class="dlhi">${I('swords')}</span><span><b>${T('Duel with a friend', 'Doʻst bilan duel')}</b><small>${T(`Do the same ${kindName(k)} part at the same time. Who is faster and more correct?`, `Bir xil ${kindName(k)} partini bir vaqtda ishlang. Kim tezroq va toʻgʻriroq?`)}</small></span>${I('arrow-right')}</button>`;

  /* compact home (2026-12-13): the Duel band moved into the home "section links" row (#pdLinks, brand/prep.js).
     Here we only add the student's duel record under that link when there is one. */
  async function dashSec() {
    if (cv() !== 'home' || !ME()) return;
    const b = $q('#pdLinks [data-go="duel"]'); if (!b || b.querySelector('small')) return;
    try { const m = await call('duel_my', {}); if (m && (m.w + m.l + m.d) && cv() === 'home' && !b.querySelector('small')) b.insertAdjacentHTML('beforeend', `<small>${m.w}–${m.l}–${m.d}</small>`) } catch (e) { }
  }
  const pe = window.prepExtra;
  window.prepExtra = function (where) {
    if (pe) try { pe.apply(this, arguments) } catch (e) { console.warn(e) }
    if (where === 'dashboard') setTimeout(() => dashSec().catch(e => console.warn('duel dash', e)), 0);
  };

  const hooks = () => {
    wrap('rdRender', chip); wrap('lsRender', chip);
    wrap('rdNavMark', push); wrap('lsNavMark', push);
    submitWrap('rdSubmit'); submitWrap('lsSubmit');
  };
  function boot() {
    hooks(); addEventListener('mod', hooks); /* listening.js may arrive later */
    // reading inputs call rdNavMark; listening inputs call lsNavMark via save(); typing in gaps also counts
    document.addEventListener('input', ev2 => { if (ev2.target.closest && ev2.target.closest('.rx.dlrx')) push() }, true);
    let c = new URLSearchParams(location.search).get('duel');
    if (!c) { let th = location.hash; try { th += '&' + (sessionStorage.getItem('mls_tgh') || '') } catch (e) { } const sp = (th.match(/tgWebAppStartParam=duel_([A-Za-z0-9]{6})/) || [])[1]; if (sp) c = sp }
    if (c) setTimeout(() => go('duel', c), 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  const st = document.createElement('style');
  st.textContent = `
.dlv{max-width:720px}
.dlhero{position:relative;overflow:hidden;display:flex;gap:14px;align-items:center;margin:0 0 16px;padding:20px 20px;border-radius:var(--r-lg,20px);background:radial-gradient(120% 140% at 100% 0,rgba(61,220,151,.28),transparent 55%),radial-gradient(90% 120% at 0 100%,rgba(255,181,71,.22),transparent 60%),#0f2a4a;color:#fff}
.dlhero h1{margin:0;color:#fff;font-size:clamp(24px,5vw,32px);letter-spacing:-.025em}.dlhero p{margin:6px 0 0;color:#d6e3f2;font-size:15px;line-height:1.5}
.dlhi{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:rgba(61,220,151,.18);color:#3ddc97}.dlhi svg{width:28px;height:28px}
html:not([data-pt=dark]) .dlhero{background:radial-gradient(420px 220px at 100% 0%,rgba(61,220,151,.22),transparent 62%),radial-gradient(360px 220px at 0% 100%,rgba(255,181,71,.16),transparent 62%),linear-gradient(180deg,#fff,#f7faff);color:var(--ink);border:1px solid var(--line)}
html:not([data-pt=dark]) .dlhero h1{color:var(--ink)}html:not([data-pt=dark]) .dlhero p{color:#43536a}html:not([data-pt=dark]) .dlhero .dlhi{color:#0b7a4f}
.dlc{margin:0 0 14px;padding:18px}.dlc h2{margin:0 0 10px;font-size:17px;display:flex;align-items:center;gap:8px}.dlc h2 svg{width:20px;height:20px;color:var(--acc)}
.dlnew h2:not(:first-child){margin-top:18px}
.dlseg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dlseg button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border-radius:14px;font-weight:800;font-size:16px}
.dlseg button svg{width:20px;height:20px}.dlseg button[aria-selected=true]{background:var(--ink,#0f2742);color:var(--bg,#fff);border-color:transparent}
html[data-pt=dark] .dlseg button[aria-selected=true]{background:#3ddc97;color:#062a1b}
.dlparts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.dlch{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;min-height:56px;padding:8px 12px;border-radius:12px;text-align:left}
.dlch small{font-size:12.5px;color:var(--mut);line-height:1.25}.dlch b{font-size:15px}.dlch[data-p="0"]{flex-direction:row;align-items:center;gap:8px;font-weight:800}.dlch svg{width:18px;height:18px}
.dlch.on{border:2px solid var(--acc,#3ddc97);background:color-mix(in srgb,var(--acc,#3ddc97) 14%,var(--card))}html[data-pt=dark] .dlch.on{background:color-mix(in srgb,var(--acc,#3ddc97) 20%,var(--card))!important;border-color:var(--acc,#3ddc97)!important}
.dlgo{width:100%;margin-top:18px;justify-content:center}.dlsm{margin:10px 0 0;font-size:13.5px}
.dljf{display:flex;gap:8px}.dljf input{flex:1;min-width:0;min-height:48px;font:800 20px/1 ui-monospace,Menlo,monospace;letter-spacing:.25em;text-transform:uppercase;text-align:center}
.dlhow{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 14px}.dlhow>div{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:14px 10px;border-radius:16px;background:var(--soft);font-size:13.5px;line-height:1.35}
.dlhow span{position:absolute;top:8px;left:10px;font-weight:800;font-size:12px;color:var(--mut)}.dlhow svg{width:22px;height:22px;color:var(--acc)}
@media (max-width:520px){.dlhow{grid-template-columns:1fr}.dlhow>div{flex-direction:row;text-align:left;padding:12px 14px 12px 34px}.dlhow span{top:50%;transform:translateY(-50%)}}
.dlin{text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}.dlin p{font-size:16px;max-width:30em}.dlcode1{letter-spacing:.2em;font-size:18px}
.dlvs{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;margin:0 0 10px}
.dlpl{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;min-width:0}.dlpl b{font-size:16px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dlpl small{color:var(--mut);font-size:12.5px}
.dlav{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:22px;background:linear-gradient(135deg,#3ddc97,#14a39a);color:#062a1b}
.dlpl:not(.me) .dlav,.dlr:not(.me) .dlav{background:linear-gradient(135deg,#FFB547,#ff7a59);color:#3b1d00}.dlpl.wait .dlav{background:var(--soft);color:var(--mut);animation:dlbreath 1.6s ease-in-out infinite}
.dlx{font-weight:900;font-size:18px;color:var(--mut);letter-spacing:.06em}
.dlwhat{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px;margin:6px 0 12px;font-size:14.5px;color:var(--mut);text-align:center}.dlwhat svg{width:16px;height:16px}.dlwhat b{color:var(--ink)}
.dlstep{text-align:center;font-size:15.5px;margin:4px 0 12px}
.dlcode{display:flex;justify-content:center;gap:6px;margin:0 0 14px}.dlcode span{width:44px;height:54px;border-radius:12px;display:grid;place-items:center;font:800 26px ui-monospace,Menlo,monospace;background:var(--soft);border:1px solid var(--line)}
@media (max-width:380px){.dlcode span{width:38px;height:48px;font-size:22px}}
.dlshare{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.dlshare button{flex:1 1 200px;justify-content:center}
.dlpulse{display:flex;justify-content:center;align-items:center;gap:5px;margin:14px 0 6px;color:var(--mut);font-size:14.5px}.dlpulse i{width:7px;height:7px;border-radius:50%;background:var(--acc,#3ddc97);animation:dlbreath 1.2s ease-in-out infinite}.dlpulse i:nth-child(2){animation-delay:.2s}.dlpulse i:nth-child(3){animation-delay:.4s;margin-right:6px}
@keyframes dlbreath{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1)}}
.dlwait #dlCancel{display:flex;margin:6px auto 0;align-items:center;gap:6px;background:none;border:0;color:var(--mut);min-height:44px}
.dlcount{text-align:center}.dlnum{font:900 96px/1 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--acc,#3ddc97);margin:8px 0}.dlnum.pop{animation:dlpop .45s var(--ease,ease-out)}
@keyframes dlpop{0%{transform:scale(1.5);opacity:0}100%{transform:scale(1);opacity:1}}
.dlres{text-align:center}.dlres h2{justify-content:center;font-size:24px;margin:6px 0 4px}.dlres.win h2{color:var(--ok,#16a06a)}html[data-pt=dark] .dlres.win h2{color:#3ddc97}
.dlrow{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;margin:10px 0 16px}
.dlr{display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 8px;border-radius:16px;background:var(--soft);min-width:0}.dlr.me{outline:2px solid var(--acc,#3ddc97)}
.dlr b{font-size:15px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dlr b small{color:var(--mut);font-weight:600}.dlrs{font-size:34px;font-weight:800;line-height:1.1}.dlrs small{font-size:16px;color:var(--mut)}.dlr .note{display:flex;align-items:center;gap:4px;font-size:13.5px;margin:0}.dlr .note svg{width:14px;height:14px}
.dlinc{display:flex;justify-content:center;align-items:center;gap:6px;margin:10px 0 0;font-weight:700}
.dlft{margin-top:14px;display:flex;justify-content:center}.dlft button{display:flex;align-items:center;gap:6px}
.dlmy .dlsc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}.dlsc>div{display:flex;flex-direction:column;align-items:center;padding:10px;border-radius:14px;background:var(--soft)}.dlsc b{font-size:24px}.dlsc span{font-size:13px;color:var(--mut)}
.dlls{list-style:none;margin:0;padding:0}.dlls li+li{border-top:1px solid var(--line)}.dlls button{width:100%;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 4px;border:0;background:none;text-align:left;border-radius:10px}
.dlls button>svg{flex:none;width:20px;height:20px;color:var(--mut)}.dlls span{flex:1;display:flex;flex-direction:column;min-width:0}.dlls small{color:var(--mut);font-size:13px}
.dlls em{font-style:normal;font-weight:800;font-size:12.5px;padding:3px 9px;border-radius:99px;background:var(--soft);color:var(--mut)}.dlls em.dlw{background:color-mix(in srgb,var(--acc,#3ddc97) 22%,transparent);color:var(--ok,#0b8a5a)}.dlls em.dll{background:color-mix(in srgb,var(--red,#e5484d) 15%,transparent);color:var(--red,#c0392b)}
html[data-pt=dark] .dlls em.dlw{color:#3ddc97}
.dlhub{display:flex;align-items:center;gap:12px;width:100%;margin:14px 0 0;padding:14px 16px;text-align:left;border:1.5px dashed color-mix(in srgb,var(--acc,#3ddc97) 60%,var(--line))}
.dlhub>span:nth-child(2){flex:1;display:flex;flex-direction:column;min-width:0}.dlhub b{font-size:16px}.dlhub small{font-size:13.5px;color:var(--mut);line-height:1.35}.dlhub>svg{flex:none;width:18px;height:18px;color:var(--mut)}
.dlhub .dlhi{width:44px;height:44px;border-radius:14px;background:color-mix(in srgb,var(--acc,#3ddc97) 18%,transparent);color:var(--ok,#0b8a5a)}html[data-pt=dark] .dlhub .dlhi{color:#3ddc97}
.rx.dlrx #rxTm{display:none}
.dlchip{display:flex;gap:6px;align-items:center;flex-wrap:nowrap}.dlchip>span{display:flex;align-items:center;gap:4px;padding:4px 10px;border-radius:10px;background:rgba(255,255,255,.14);color:#fff;font-size:14px;white-space:nowrap}
.dlchip svg{width:15px;height:15px}.dlchip .dltm b{font:800 17px ui-monospace,Menlo,monospace}.dlchip .dltm.low{background:var(--red,#e5484d)}.dlchip .dlop b{max-width:7em;overflow:hidden;text-overflow:ellipsis}
body.dlsend #app{visibility:hidden}
#hdrNav .ndl{display:inline-flex;align-items:center;gap:6px}#hdrNav .ndl svg{width:17px;height:17px;color:#e0702e}
.dlband{display:flex;align-items:center;gap:16px;padding:16px 18px;background:radial-gradient(120% 160% at 100% 0,rgba(255,181,71,.16),transparent 60%),radial-gradient(100% 140% at 0 100%,rgba(61,220,151,.14),transparent 60%),var(--card)}
.dlvs2{margin:0;gap:6px;flex:none;display:flex}.dlvs2 .dlav{width:44px;height:44px;font-size:18px}.dlvs2 .dlx{font-size:14px}
.dlbt{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}.dlbt b{font-size:16.5px}.dlbt small{color:var(--mut);font-size:13.5px}
.dlband .pri{flex:none;display:inline-flex;align-items:center;gap:6px}
@media (max-width:560px){.dlband{flex-wrap:wrap}.dlband .pri{width:100%;justify-content:center}}
@media (prefers-reduced-motion:reduce){.dlpulse i,.dlpl.wait .dlav,.dlnum.pop{animation:none}}`;
  document.head.appendChild(st);
})();
