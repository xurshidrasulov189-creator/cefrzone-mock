/* CEFRprep chat between friends + sending a result (2026-12-24, stage 3 of the ranking plan; Islamov approved the pictures).
   Loaded on the first visit of view 'chat' (lazy map in index.html); go('chat', handle), go('chat', handle + '|res') opens the result list.
   Data: tools/chat_1224.sql (chat_get, chat_send, chat_results, chat_do). Avatars, titles and sheets come from brand/rank.js (window.RANK).
   - New messages are asked for every 3 s while the chat is being used, slower when nothing happens, never in a hidden tab.
   - Results and duel invitations are made by the server from real records, so a card always shows a saved result.
   - Text is always escaped, links are not clickable. Block, mute and report are in the "…" menu.
   - window.chatAdmin(el): the list of complaints on the admin Marketing tab. */
(function () {
  if (window.SITE !== 'prep' || !window.RANK) return;
  const { av, nm, open, shut, E } = window.RANK;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return ME() } catch (e) { return null } };
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const call = (fn, p) => { const m = me(); return within(rpc(fn, Object.assign({ p_sid: m.sid, p_pin: m.pin }, p || {})), 10000).then(r => { if (/^chat_(get|results|send)$/.test(fn) && (!r || typeof r !== 'object')) throw new Error('server'); if (fn === 'chat_get' && !Array.isArray(r.list)) r.list = []; return r }) };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const ev = n => { try { if (window.prepEv) prepEv(n) } catch (e) { } };
  const first = n => String(n || '').split(' ')[0];
  const SK = { r: 'Reading', l: 'Listening' }, IC = { r: 'book-open', l: 'headphones' };
  const what = d => `${SK[d.s] || ''} · Test ${+d.t}${d.m === 'mock' ? ' · ' + T('Full mock', 'Toʻliq mock') : ' · Part ' + +d.p}`;
  const err = e => {
    const m = String(e && e.message || e), W = [
      [/chat ban/, T('Writing in the chat is closed for you after a complaint.', 'Shikoyatdan keyin siz uchun chatda yozish yopilgan.')],
      [/too long/, T('500 characters at most.', 'Koʻpi bilan 500 ta belgi.')],
      [/too many duels/, T('Too many duels today. Try tomorrow.', 'Bugun juda koʻp duel yaratildi. Ertaga urinib koʻring.')],
      [/too many/, T('Too fast. Wait a minute.', 'Juda tez yozyapsiz. Bir daqiqa kuting.')],
      [/empty/, T('There is no message from this friend to complain about.', 'Bu doʻstingizdan shikoyat qilinadigan xabar yoʻq.')],
      [/not found/, T('This result was not found. Open the list again.', 'Bu natija topilmadi. Roʻyxatni qayta oching.')]];
    const w = W.find(x => x[0].test(m)); alertBox(w ? w[1] : T('It did not work. ', 'Bajarilmadi. ') + errT(e));
  };

  /* S = the open chat: h handle, p person, L messages, last = newest id the server LISTED (never the id of my own send), tmp = being sent */
  let S = null, tmr = 0; const draft = {}, pend = {}; /* unsent text and messages on their way, per chat */
  const alive = s => S === s && cv() === 'chat' && document.getElementById('chB');
  const $ = i => document.getElementById(i);
  const two = n => String(n).padStart(2, '0');
  const hm = d => two(d.getHours()) + ':' + two(d.getMinutes());
  const MON = () => T('January,February,March,April,May,June,July,August,September,October,November,December', 'yanvar,fevral,mart,aprel,may,iyun,iyul,avgust,sentabr,oktabr,noyabr,dekabr').split(',');
  function day(d) {
    const k = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), g = Math.round((k(new Date()) - k(d)) / 864e5);
    return g <= 0 ? T('Today', 'Bugun') : g === 1 ? T('Yesterday', 'Kecha') : T(`${d.getDate()} ${MON()[d.getMonth()]}`, `${d.getDate()}-${MON()[d.getMonth()]}`);
  }
  function card(m) {
    const d = m.d || {};
    if (m.k === 'r') return `<div class="chc ${d.s === 'l' ? 'l' : 'r'}"><div class="cht1"><span><small>${E(what(d))}</small><b>${+d.c} / ${+d.n}</b></span>${I(IC[d.s] || 'book-open')}</div><div class="cht2"><b>${m.me ? T('Beat my result!', 'Natijamni oʻtib koʻr!') : T('Can you beat this?', 'Shundan oʻta olasizmi?')}</b>${m.me ? '' : `<button type="button" class="pri sm" data-go="${d.s === 'l' ? 'ltest' : 'rtest'}" data-id="${+d.t}|${d.m === 'mock' ? 'mock' : 'part|' + +d.p}">${T('Do this test', 'Shu testni ishlash')}</button>`}</div></div>`;
    if (m.k === 's') { const o = Date.now() - new Date(m.at) > 9e5; return `<div class="chc d"><div class="cht1"><span><small>${T('Voice', 'Ovozli')}</small><b>Speaking</b></span>${I('mic')}</div><div class="cht2"><b>${o ? T('This invitation is over.', 'Bu taklif muddati oʻtgan.') : m.me ? T('Your friend is invited. Wait inside.', 'Doʻstingiz taklif qilindi. Ichkarida kuting.') : T('Shall we practise Speaking together?', 'Birga Speaking qilamizmi?')}</b>${o ? '' : `<button type="button" class="pri sm" data-go="voice" data-id="${E(d.code)}">${T('Enter', 'Kirish')}</button>`}</div></div>` }
    const old = Date.now() - new Date(m.at) > 864e5;
    return `<div class="chc d"><div class="cht1"><span><small>${E(SK[d.s] || '')}${d.p ? ' · Part ' + +d.p : ''}</small><b>Duel</b></span>${I('swords')}</div><div class="cht2"><b>${old ? T('This duel is over.', 'Bu duel muddati oʻtgan.') : T('It starts when you are both in.', 'Ikkalangiz ham kirganda boshlanadi.')}</b>${old ? '' : `<button type="button" class="pri sm" data-go="duel" data-id="${E(d.code)}">${T('Enter the duel', 'Duelga kirish')}</button>`}</div></div>`;
  }
  const msg = m => {
    const t = `<time>${m.st === 'wait' ? '…' : hm(new Date(m.at))}</time>`, c = m.k !== 't';
    return `<div class="chm${m.me ? ' i' : ''}${c ? ' c' : ''}">${c ? card(m) + t : `<span>${E(m.x)}</span>${t}`}</div>${m.st === 'bad' ? `<button type="button" class="chre" data-ch="again:${m.id}">${I('triangle-alert')}${T('Not sent. Tap to try again', 'Yuborilmadi. Qayta yuborish')}</button>` : ''}`;
  };
  function draw(stay) {
    const b = $('chB'); if (!b) return; const s = S, bottom = b.scrollHeight - b.scrollTop - b.clientHeight < 90, h0 = b.scrollHeight, y0 = b.scrollTop;
    let last = '', h = s.more ? `<button type="button" class="chmore" data-ch="more:1">${T('Earlier messages', 'Oldingi xabarlar')}</button>` : '';
    for (const m of s.L) { const d = day(new Date(m.at)); if (d !== last) { h += `<div class="chday">${d}</div>`; last = d } h += msg(m) }
    h += s.tmp.map(msg).join('');
    const mineLast = !s.tmp.length && s.L.length && s.L[s.L.length - 1]; if (mineLast && mineLast.me && s.seen >= mineLast.id) h += `<div class="chseen">${T('Read', 'Oʻqildi')}</div>`;
    if (!s.L.length && !s.tmp.length) h = `<div class="chemp">${I('message-circle')}<b>${T(`Write to ${E(first(s.p.nm))} first`, `${E(first(s.p.nm))}ga birinchi boʻlib yozing`)}</b><p>${T('Only you two see this chat. If you send a complaint, the admin sees the last messages.', 'Bu chatni faqat ikkalangiz koʻrasiz. Shikoyat qilinsa, oxirgi xabarlarni admin koʻradi.')}</p></div>`;
    b.innerHTML = h + `<div class="chm chty" id="chT"${s.ty ? '' : ' hidden'}>${T(`${E(first(s.p.nm))} is writing…`, `${E(first(s.p.nm))} yozyapti…`)}</div>`;
    if (stay === 'top') b.scrollTop = b.scrollHeight - h0 + y0; else if (stay !== 'keep' || bottom) b.scrollTop = b.scrollHeight; else b.scrollTop = y0;
  }
  function head() {
    const s = S, e = $('chS'); if (!e) return; const t = s.off ? T('No connection, trying again…', 'Aloqa yoʻq, qayta ulanyapti…') : s.on ? T('Online', 'Onlayn') : s.mute ? T('Muted', 'Ovozsiz') : T('Offline', 'Oflayn');
    e.textContent = t; e.className = s.on && !s.off ? 'g' : '';
  }
  function page() {
    const s = S, A = document.getElementById('app');
    A.innerHTML = `<div class="cht" id="chW"><header class="chh"><button type="button" class="chib" data-go="friends" aria-label="${T('Back', 'Orqaga')}">←</button>${av(Object.assign({}, s.p, { on: s.on }), 42)}<div class="chn">${nm(s.p.nm, s.p.t)}<small id="chS"></small></div>${s.vo && !s.ban ? `<button type="button" class="chib" data-go="voice" data-id="h:${s.h}" aria-label="${T('Speaking together', 'Birga Speaking')}">${I('mic')}</button>` : ''}<button type="button" class="chib" data-ch="menu:1" aria-label="${T('More', 'Yana')}">${I('ellipsis')}</button></header>
      <div class="chb" id="chB" role="log" aria-live="polite" tabindex="0" aria-label="${T('Messages', 'Xabarlar')}"></div>
      ${s.ban ? `<div class="chf chban">${T('Writing in the chat is closed for you after a complaint.', 'Shikoyatdan keyin siz uchun chatda yozish yopilgan.')}</div>` : `<div class="chf"><div class="chq"><button type="button" data-ch="res:1">${I('trophy')}${T('Send a result', 'Natija ulashish')}</button><button type="button" data-ch="duel:1">${I('swords')}Duel</button>${s.vo ? `<button type="button" data-go="voice" data-id="h:${s.h}">${I('mic')}${T('Speaking together', 'Birga Speaking')}</button>` : ''}</div>
      <form id="chF"><textarea id="chI" rows="1" maxlength="500" placeholder="${T('Write a message', 'Xabar yozing')}" aria-label="${T('Message', 'Xabar')}"></textarea><button type="submit" class="pri" aria-label="${T('Send', 'Yuborish')}">${I('send')}</button></form></div>`}</div>`;
    head(); draw(); fit();
    const i = $('chI'); if (!i) return; i.value = draft[s.h] || ''; grow(i);
    i.oninput = () => { draft[s.h] = i.value; if (i.value.trim()) s.tyAt = s.act = Date.now(); grow(i) };
    i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('chF').requestSubmit() } };
    $('chF').onsubmit = e => { e.preventDefault(); const x = i.value.trim(); if (!x) return; i.value = draft[s.h] = ''; s.tyAt = 0; grow(i); i.focus(); send(s, { x }, { k: 't', x }) };
  }
  const grow = i => { i.style.height = 'auto'; i.style.height = Math.min(120, i.scrollHeight) + 'px' };
  /* the page stays above the phone keyboard */
  function fit() { const w = $('chW'), v = window.visualViewport; if (!w || !v) return; const b = $('chB'), end = b && b.scrollHeight - b.scrollTop - b.clientHeight < 90; w.style.height = v.height + 'px'; w.style.top = v.offsetTop + 'px'; w.classList.toggle('kb', innerHeight - v.height > 120); if (end) b.scrollTop = b.scrollHeight }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit) }

  /* ---------- sending ---------- */
  let nid = 0;
  async function send(s, d, m, retry) {
    const x = retry || Object.assign({ id: 'w' + ++nid + Date.now().toString(36), me: true, at: new Date().toISOString(), d: null, x: '' }, m, { pay: Object.assign({}, d) }); x.st = 'wait'; if (!retry) s.tmp.push(x); const cur = () => S && S.h === s.h && S.sid === s.sid ? S : s; /* the student may have left and come back */ s.act = Date.now();
    if (alive(s)) draw();
    try {
      const r = await call('chat_send', { p_h: s.h, p_d: Object.assign({ cid: x.id }, d) }); ev('chat_' + m.k); const c = cur(); add(c, [r]); drop(c, x); if (alive(c)) { draw(); if (window.prepTap) prepTap('tap') }
      return true;
    } catch (e) {
      s = cur(); if (/not friends/.test(e.message)) return gone(s);
      if (e.net || /timeout|fetch|network|load failed/i.test(e.message)) x.st = 'bad'; else { drop(s, x); if (alive(s)) { const i = $('chI'); if (m.k === 't' && i && !i.value) { i.value = draft[s.h] = m.x; grow(i) } err(e) } }
      if (alive(s)) draw(); return false;
    }
  }
  const drop = (s, x) => { const i = s.tmp.indexOf(x); if (i >= 0) s.tmp.splice(i, 1); return i >= 0 };
  function add(s, L) { const mine = s.tmp.filter(t => L.some(m => m && m.c === t.id)).map(t => drop(s, t)).length; const have = new Set(s.L.map(m => m.id)); let n = 0; for (const m of L) if (m && !have.has(m.id)) { s.L.push(m); n++ } if (n) s.L.sort((a, b) => a.id - b.id); return n + mine }
  function gone(s) { if (S !== s) return false; S = null; clearTimeout(tmr); if (cv() === 'chat') { shut(); go('friends');
    if (!s.L.some(m => !m.me)) alertBox(T('You are not friends any more.', 'Siz endi doʻst emassiz.'));
    else { const o = open(`<h2>${T('You are not friends any more', 'Siz endi doʻst emassiz')}</h2><p class="note">${T(`The chat with ${E(first(s.p.nm))} is closed. If they wrote something bad, you can still complain.`, `${E(first(s.p.nm))} bilan chat yopildi. Yomon gap yozgan boʻlsa, hali ham shikoyat qilishingiz mumkin.`)}</p><button type="button" class="big frred" id="chRe">${I('flag')}${T('Report', 'Shikoyat qilish')}</button><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('The chat is closed', 'Chat yopildi')); o.querySelector('#chRe').onclick = () => report(s) }
  } return false }

  /* ---------- asking for new messages ---------- */
  const wait = s => { const q = Date.now() - s.act; return q < 12e4 ? 3000 : q < 6e5 ? 8000 : 20000 };
  function plan(s) { clearTimeout(tmr); if (alive(s) && !document.hidden) tmr = setTimeout(() => poll(s), wait(s)) }
  async function poll(s) {
    if (!alive(s) || document.hidden || s.busy) return; s.busy = true; let full = false;
    try {
      const ty = s.tyAt && Date.now() - s.tyAt < 4000, r = await call('chat_get', { p_h: s.h, p_d: Object.assign({ after: s.last }, ty ? { ty: true } : {}) });
      if (S === s) {
        full = r.list.length === 60;
        for (const m of r.list) s.last = Math.max(s.last, m.id);
        const n = add(s, r.list), inc = n && r.list.some(m => !m.me), ch = n || r.seen !== s.seen || r.ty !== s.ty;
        if (inc) s.act = Date.now(); s.seen = r.seen; s.ty = r.ty; const o = s.on; s.on = r.on; s.off = false;
        if (alive(s)) { if (ch) draw('keep'); head(); if (o !== s.on) { const a = $('chW').querySelector('.rka'); if (a) a.outerHTML = av(Object.assign({}, s.p, { on: s.on }), 42) } if (inc && !s.mute && window.prepTap) prepTap('tap') }
      }
    } catch (e) { s.busy = false; if (/not friends/.test(e.message)) return gone(s); s.off = true; if (alive(s)) head() }
    s.busy = false; if (full && alive(s)) return poll(s); plan(s);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S && cv() === 'chat') poll(S) });
  if (window.onRoute) onRoute(() => { clearTimeout(tmr) });

  /* ---------- buttons ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-ch]'); if (!t || !S || cv() !== 'chat') return; e.preventDefault();
    const [k, v] = t.dataset.ch.split(':'), s = S;
    if (k === 'more') return more(s, t); if (k === 'again') { const m = s.tmp.find(x => x.id === v); if (m) send(s, m.pay, m, m); return }
    if (k === 'menu') return menu(s); if (k === 'res') return results(s); if (k === 'duel') return duel(s);
  });
  async function more(s, b) {
    b.disabled = true; try { const r = await call('chat_get', { p_h: s.h, p_d: { before: s.L[0].id } }); s.more = r.list.length === 50; add(s, r.list); if (alive(s)) draw('top') } catch (e) { b.disabled = false; if (alive(s)) err(e) }
  }
  async function results(s) {
    const o = open(`<h2>${T('Which result?', 'Qaysi natijani yuborasiz?')}</h2><div id="chR">${skel(2)}</div><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('Send a result', 'Natija ulashish'));
    let L; try { L = await call('chat_results') } catch (e) { if (o.isConnected) { shut(); err(e) } return }
    if (!o.isConnected) return; const b = o.querySelector('#chR');
    b.innerHTML = L.length ? `<div class="chrl">${L.map((r, i) => `<button type="button" data-i="${i}">${I(IC[r.s])}<span>${E(what(r))}</span><b>${+r.c} / ${+r.n}</b></button>`).join('')}</div>` : `<p class="note">${T('No results yet. Finish one Reading or Listening part first.', 'Hali natija yoʻq. Avval bitta Reading yoki Listening part ishlang.')}</p><button type="button" class="pri big" data-go="reading">${T('Go to Reading', 'Reading ishlash')}</button>`;
    b.onclick = e => { const x = e.target.closest('[data-i]'); if (!x) return; const r = L[+x.dataset.i]; shut(); send(s, { res: r.r }, { k: 'r', d: r }) };
  }
  function duel(s) {
    const o = open(`<h2>${T(`Duel with ${E(first(s.p.nm))}`, `${E(first(s.p.nm))} bilan duel`)}</h2><p class="note">${T('One random part at the same time. The invitation goes to the chat; it starts when you are both in.', 'Bitta tasodifiy part, bir vaqtda. Taklif chatga boradi, ikkalangiz ham kirganda boshlanadi.')}</p>${['r', 'l'].map(k => `<button type="button" class="big" data-k="${k}">${I(IC[k])}${SK[k]}</button>`).join('')}<button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', 'Duel');
    o.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      o.querySelectorAll('button').forEach(x => x.disabled = true);
      try { const d = await call('duel_new', { p_kind: b.dataset.k, p_part: null }); if (!o.isConnected || !alive(s)) return; shut(); if (await send(s, { duel: d.code }, { k: 'd', d: { code: d.code, s: b.dataset.k } }) && alive(s)) go('duel', d.code) } catch (e) { if (o.isConnected) { shut(); err(e) } }
    });
  }
  function menu(s) {
    const n = E(first(s.p.nm)), o = open(`<h2>${n}</h2><button type="button" class="big" id="chMu">${I(s.mute ? 'volume-2' : 'volume-x')}${s.mute ? T('Unmute', 'Ovozini yoqish') : T('Mute', 'Ovozsiz qilish')}</button><button type="button" class="big frred" id="chBl">${I('lock')}${T('Block', 'Bloklash')}</button><button type="button" class="big frred" id="chRe">${I('flag')}${T('Report', 'Shikoyat qilish')}</button><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('More', 'Yana'));
    o.querySelector('#chMu').onclick = async e => { e.currentTarget.disabled = true; try { await call('chat_do', { p_h: s.h, p_d: { mute: !s.mute } }); s.mute = !s.mute; if (alive(s)) { if (o.isConnected) shut(); head(); alertBox(s.mute ? T('Muted: new messages here are not counted on your home page.', 'Ovozsiz: bu yerdagi yangi xabarlar bosh sahifada sanalmaydi.') : T('Sound is on again.', 'Ovozi yoqildi.')) } } catch (x) { if (o.isConnected) { shut(); err(x) } } };
    o.querySelector('#chBl').onclick = () => block(s); o.querySelector('#chRe').onclick = () => report(s);
  }
  function block(s, after) {
    const n = E(first(s.p.nm)), o = open(`<h2>${T(`Block ${n}?`, `${n} bloklansinmi?`)}</h2><p class="note">${after ? T('The complaint is sent. The admin will look at it. ', 'Shikoyat yuborildi, admin koʻrib chiqadi. ') : ''}${T('You will not be friends, and they cannot write to you or call you. They are not told about it.', 'Doʻstlikdan chiqadi, sizga yoza olmaydi va chaqira olmaydi. Unga bu haqda aytilmaydi.')}</p><button type="button" class="big frred" id="chY">${T('Block', 'Bloklash')}</button><button type="button" class="big" data-rkx>${after ? T('Do not block', 'Bloklamaslik') : T('Back', 'Orqaga')}</button>`, 'sh', T('Block', 'Bloklash'));
    o.querySelector('#chY').onclick = async e => { e.currentTarget.disabled = true; try { await call('friend_do', { p_d: { block: s.h } }); if (S === s) S = null; if (o.isConnected) shut(); if (cv() === 'chat') go('friends') } catch (x) { if (o.isConnected) { shut(); err(x) } } };
  }
  function report(s, pre) {
    const R = [['insult', T('Insults or threats', 'Haqorat yoki qoʻrqitish')], ['spam', T('Ads or spam', 'Reklama yoki spam')], ['voice', T('Bad words in a voice talk', 'Ovozli suhbatda yomon gap')], ['other', T('Something else', 'Boshqa sabab')]]; let w = pre || 'insult';
    const o = open(`<h2>${T('What happened?', 'Nima boʻldi?')}</h2><p class="note">${T('The admin gets the last messages of this chat (a voice talk is not recorded). Your friend is not told who complained.', 'Adminga shu chatdagi oxirgi xabarlar boradi (ovozli suhbat yozib olinmaydi). Kim shikoyat qilgani doʻstingizga aytilmaydi.')}</p><div class="rkops">${R.map(r => `<button type="button" class="rkop${r[0] === w ? ' on' : ''}" aria-pressed="${r[0] === w}" data-w="${r[0]}"><i></i><span>${r[1]}</span></button>`).join('')}</div><button type="button" class="big frred" id="chY">${T('Send the complaint', 'Shikoyatni yuborish')}</button><button type="button" class="big" data-rkx>${T('Back', 'Orqaga')}</button>`, 'sh', T('Report', 'Shikoyat qilish'));
    o.querySelector('.rkops').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; w = b.dataset.w; o.querySelectorAll('[data-w]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b) }) };
    o.querySelector('#chY').onclick = async e => { e.currentTarget.disabled = true; try { await call('chat_do', { p_h: s.h, p_d: { report: w } }); if (!o.isConnected) return; if (alive(s)) return block(s, true); shut(); alertBox(T('The complaint is sent. The admin will look at it.', 'Shikoyat yuborildi, admin koʻrib chiqadi.')); if (cv() === 'friends') go('friends') } catch (x) { if (o.isConnected) { shut(); err(x) } } };
  }

  window.chatReport = (h, name, why) => report({ h, p: { nm: name }, L: [] }, why); /* Friends page: somebody who has left */

  RV.chat = async function (id) {
    const [h, act] = String(id || '').split('|'); if (!/^[0-9a-f]{20}$/.test(h)) return go('friends');
    clearTimeout(tmr); const A = document.getElementById('app'), sid = me().sid;
    const s = S = { h, L: [], tmp: pend[sid + h] || (pend[sid + h] = []), sid, last: 0, seen: 0, act: Date.now() };
    A.innerHTML = `<div class="cht"><header class="chh"><button type="button" class="chib" data-go="friends" aria-label="${T('Back', 'Orqaga')}">←</button></header><div class="chb">${skel(3)}</div></div>`;
    let r; try { r = await call('chat_get', { p_h: h, p_d: {} }) } catch (e) {
      if (S !== s || cv() !== 'chat') return; if (/not friends/.test(e.message)) return gone(s);
      S = null; A.innerHTML = `<div class="rkw"><button type="button" class="rkbk" data-go="friends">← ${T('Friends', 'Doʻstlar')}</button><div class="card rkemp">${I('message-circle')}<p>${noFn(e) ? T('The chat is being switched on. Come back a little later.', 'Chat ishga tushirilmoqda. Birozdan keyin kiring.') : /wrong pin/.test(e.message) ? errT(e) : T('Did not load. ', 'Yuklanmadi. ') + E(errT(e))}</p><button type="button" class="pri" data-go="${noFn(e) ? 'friends' : 'chat'}"${noFn(e) ? '' : ` data-id="${h}"`}>${noFn(e) ? T('Friends', 'Doʻstlar') : T('Try again', 'Qayta urinish')}</button></div></div>`; return;
    }
    if (S !== s || cv() !== 'chat') return;
    Object.assign(s, { p: r.p || {}, L: r.list, seen: r.seen, ty: r.ty, on: r.on, mute: r.mute, vo: r.vo, ban: r.ban, more: r.list.length === 50, last: r.list.reduce((m, x) => Math.max(m, x.id), 0) });
    add(s, r.list); page(); plan(s); if (act === 'res' && !s.ban) results(s);
  };

  /* ---------- admin: complaints ---------- */
  window.chatAdmin = async function (el) {
    if (!el) return; const H = `<h3>${I('flag')}${T('Chat complaints', 'Chat shikoyatlari')}</h3>`; let L;
    try { L = await within(rpc('a_chat_reports', { pw: tpw() }), 9000) } catch (e) { el.innerHTML = H + `<p class="note2">${noFn(e) ? T('Not available yet: run tools/pending_all.sql in Supabase.', 'Hali yoqilmagan: Supabaseda tools/pending_all.sql ni ishga tushiring.') : T('Did not load.', 'Yuklanmadi.')}</p>`; return }
    L = (Array.isArray(L) ? L : []).filter(Boolean); L.forEach(r => { r.id = +r.id || 0; if (!Array.isArray(r.msgs)) r.msgs = [] });
    const dt = x => String(x || '').slice(0, 16).replace('T', ' '), m1 = m => m.k === 't' ? E(m.x) : m.k === 'r' ? T('(a result)', '(natija)') : m.k === 's' ? '(Speaking)' : '(duel)';
    const row = r => `<div class="chad" data-id="${r.id}"><div><b>${E(r.b)}</b> ${r.phone ? `<span class="note2">+${E(r.phone)}</span>` : ''} ${r.st === 'new' ? `<span class="chip" style="--c:#c0303a;color:#fff">${T('new', 'yangi')}</span>` : ''}</div><small class="note2">${E(r.why)} · ${T('from', 'kimdan')}: ${E(r.a)} · ${dt(r.at)} · ${T(`complaints about this student: ${r.n}`, `ustidan jami shikoyat: ${r.n}`)}${r.ban ? ' · ' + T('chat is closed', 'chati yopiq') : ''}</small>
      <details><summary>${T('Messages', 'Xabarlar')} (${r.msgs.length})</summary><div class="chlog">${r.msgs.length ? '' : `<p>${T('A voice talk is not recorded, there is nothing to show.', 'Ovozli suhbat yozib olinmaydi, koʻrsatadigan narsa yoʻq.')}</p>`}${r.msgs.map(m => `<p class="${m.b ? 'b' : ''}"><b>${E(first(m.b ? r.b : r.a))}:</b> ${m1(m)}</p>`).join('')}</div></details>
      <div class="row"><button type="button" class="sm" data-ac="ok">${r.ban ? T('Open the chat again', 'Chatini ochish') : T('Nothing wrong', 'Muammo yoʻq')}</button><button type="button" class="sm" data-ac="ban7">${T('Close chat for 7 days', 'Chatini 7 kunga yopish')}</button><button type="button" class="sm" data-ac="ban">${T('Close for good', 'Butunlay yopish')}</button></div></div>`;
    el.innerHTML = H + (L.length ? L.map(row).join('') : `<p class="note2">${T('No complaints.', 'Shikoyat yoʻq.')}</p>`);
    el.onclick = async e => { const b = e.target.closest('[data-ac]'); if (!b) return; b.disabled = true; try { await rpc('a_chat_report_do', { pw: tpw(), p_id: +b.closest('[data-id]').dataset.id, p_act: b.dataset.ac }); chatAdmin(el) } catch (x) { b.disabled = false; alertBox(T('Did not work.', 'Bajarilmadi.')) } };
  };

  const css = document.createElement('style'); css.textContent = `
.cht{position:fixed;left:0;right:0;top:0;height:100dvh;z-index:8000;display:flex;flex-direction:column;background:var(--bg);color:var(--ink)}
body:has(.cht) .albox{z-index:9600!important}body:has(.cht){overflow:hidden}
.chh{display:flex;align-items:center;gap:10px;padding:calc(10px + max(var(--tgtop,0px),env(safe-area-inset-top,0px))) max(12px,calc(50vw - 380px)) 14px;background:var(--card);border-bottom:1px solid var(--line)}
.chn{flex:1;min-width:0}.chn small{display:block;color:var(--mut);font-size:13.5px;font-weight:600}.chn small.g{color:#0b6440}html[data-pt=dark] .chn small.g{color:#7ef3c0}
html .chib{flex:none;width:44px;min-height:44px;margin:0;padding:0;justify-content:center;font-size:20px;border-radius:13px}
.chb{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px max(14px,calc(50vw - 380px));display:flex;flex-direction:column;gap:7px;outline-offset:-3px}.chb>:first-child{margin-top:auto}
.chb>*{flex:none}.chm{align-self:flex-start;max-width:82%;padding:10px 13px;border-radius:17px 17px 17px 5px;background:var(--card);border:1px solid var(--line);font-size:16px;line-height:1.4;box-sizing:border-box}.chm>span{white-space:pre-wrap;overflow-wrap:anywhere}
.chm.i{align-self:flex-end;border-radius:17px 17px 5px 17px;background:#dbf7e8;border-color:#b9ebd0;color:#0f2a4a}html[data-pt=dark] .chm.i{background:#12493a;border-color:#1c6a52;color:#eafff5}
.chm time{float:right;margin:7px 0 -3px 10px;font-size:12px;font-weight:600;color:var(--mut)}.chm.i time{color:#3c6b57}html[data-pt=dark] .chm.i time{color:#a9dcc6}
.chm.chty{color:var(--mut)}.chm[hidden]{display:none}.chday{align-self:center;margin:8px 0 2px;font-size:12.5px;font-weight:700;color:var(--mut)}.chseen{align-self:flex-end;font-size:12.5px;font-weight:600;color:var(--mut)}
html .chre{align-self:flex-end;margin:0;min-height:44px;padding:4px 6px;border:0;background:none!important;box-shadow:none;color:#b4232c;font-size:13.5px;gap:6px}html[data-pt=dark] .chre{color:#ff9aa2}
html .chmore{align-self:center;min-height:44px;margin:0 0 6px;font-size:14px}
.chm.c{padding:0;overflow:hidden;width:270px;background:var(--card);color:var(--ink)}html[data-pt=dark] .chm.c{background:var(--card);color:var(--ink)}.chm.c time{margin:-4px 13px 8px 0}html .chm.c.i time{color:var(--mut)}
.cht1{display:flex;align-items:center;justify-content:space-between;padding:13px 15px;color:#fff;background:linear-gradient(120deg,#2f6fd6,#1c4fae)}.chc.l .cht1{background:linear-gradient(120deg,#0f857d,#0a5f66)}.chc.d .cht1{background:linear-gradient(120deg,#2a1b66,#5a27d6)}.cht1 small{display:block;font-size:13.5px;font-weight:600;color:#e6f0ff}.cht1 b{font-size:29px;font-weight:800;line-height:1.15}.cht1 svg.li{width:38px;height:38px;opacity:.85}
.cht2{padding:11px 14px 12px;font-size:14.5px;line-height:1.35}html .cht2 .pri{width:100%;margin:9px 0 0;min-height:44px;justify-content:center}
.chemp{margin:auto;text-align:center;max-width:300px;color:var(--mut);font-size:14.5px;line-height:1.45}.chemp svg.li{width:44px;height:44px}.chemp b{display:block;margin:8px 0 4px;color:var(--ink);font-size:17px}.chemp p{margin:0}
.chf{padding:10px max(14px,calc(50vw - 380px)) calc(12px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)));background:var(--card);border-top:1px solid var(--line)}.chban{font-size:14.5px;font-weight:600;text-align:center}
.chq{display:flex;gap:8px;margin-bottom:9px;overflow-x:auto}html .chq button{flex:none;margin:0;min-height:44px;padding:6px 14px;border-radius:99px;font-size:14px;gap:7px}.cht.kb .chq,body.kbopen .chq,body.kbopen .chh .rkt{display:none}
#chF{display:flex;gap:8px;align-items:flex-end}html #chI{flex:1;min-width:0;min-height:48px;max-height:120px;margin:0;padding:12px 14px;border-radius:15px;font-size:16px;line-height:1.4;resize:none;box-sizing:border-box}html #chF .pri{flex:none;width:52px;min-height:48px;margin:0;padding:0;justify-content:center;font-size:21px}
.chrl{display:grid;gap:8px;max-height:46vh;overflow:auto;margin-top:12px}html .chrl button{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;margin:0;text-align:left;white-space:normal}.chrl span{flex:1;font-weight:600}.chrl b{flex:none}
.chad{padding:12px 0;border-top:1px solid var(--line)}.chad .row{gap:8px;margin-top:8px;flex-wrap:wrap}.chlog{max-height:320px;overflow:auto;padding:4px 10px;border-radius:12px;background:var(--soft)}.chlog p{margin:6px 0;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}.chlog .b b{color:#b4232c}`;
  document.head.appendChild(css);
})();
