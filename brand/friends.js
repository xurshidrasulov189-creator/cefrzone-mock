/* CEFRprep friends, sarcastic calls and squads (2026-12-24, stage 2 of the ranking plan; Islamov approved the pictures).
   Loaded on the first visit of view 'friends' / 'squad' (lazy map in index.html). Data: tools/friends_1224.sql
   (friend_list, friend_peek, friend_do, friend_call, squad_get, squad_do); unread chats: chat_list (tools/chat_1224.sql, brand/chat.js). Avatars, titles and sheets come from brand/rank.js (window.RANK).
   - Friends: personal link ?fr=CODE (the owner shared it → friends at once), group mates by request. Other students are only a handle (h).
   - Call: ready texts from the server, once a day per friend, only when the friend has not practised today; the bot sends them.
   - Squad: up to 4 friends, 5 exercises each in a week open the chest (+100 XP). No prizes for inviting. */
(function () {
  if (window.SITE !== 'prep' || !window.RANK) return;
  const { av, nm, tit, open, shut, E, nf, lv } = window.RANK;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return ME() } catch (e) { return null } };
  const A = () => document.getElementById('app');
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const call = (fn, p) => { const m = me(); return within(rpc(fn, Object.assign({ p_sid: m.sid, p_pin: m.pin }, p || {})), 10000).then(r => { if (NEED[fn] && (!r || typeof r !== 'object' || NEED[fn] !== 1 && !Array.isArray(r[NEED[fn]]))) throw new Error('server'); return r }) };
  const NEED = { friend_list: 'list', squad_get: 1, friend_peek: 1, friend_call: 1, squad_do: 1, friend_do: 1 }; /* an empty answer = the server failed: say so instead of a page that never ends */
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const ev = n => { try { if (window.prepEv) prepEv(n) } catch (e) { } };
  const first = n => String(n || '').split(' ')[0];
  const lsg = k => { try { return localStorage.getItem('mls_' + k) } catch (e) { return null } }, lsd = k => { try { localStorage.removeItem('mls_' + k) } catch (e) { } };
  const link = c => location.origin + location.pathname.replace(/[^/]*$/, '') + '?fr=' + c + '&src=dost';
  const bad = e => {
    const m = String(e && e.message || e), W = [
      [/own code/, T('This is your own code. Send it to a friend.', 'Bu sizning oʻz kodingiz. Uni doʻstingizga yuboring.')],
      [/no code/, T('No such code. Ask your friend for a new link.', 'Bunday kod topilmadi. Doʻstingizdan yangi havola soʻrang.')],
      [/squad full/, T('The squad is full: 4 people at most.', 'Squad toʻla: koʻpi bilan 4 kishi.')],
      [/in squad/, T('Already in a squad.', 'Allaqachon squadda.')],
      [/not friends/, T('You are not friends any more.', 'Siz endi doʻst emassiz.')],
      [/too many asks/, T('20 requests are waiting for an answer. Wait until somebody accepts.', '20 ta soʻrov javob kutyapti. Avval kimdir qabul qilsin.')],
      [/call: called/, T('Already called today.', 'Bugun allaqachon chaqirilgan.')],
      [/call: done/, T('Your friend has already practised today.', 'Doʻstingiz bugun mashq qilib boʻlgan.')],
      [/call: off/, T('Your friend switched calls off.', 'Doʻstingiz chaqiruvlarni oʻchirib qoʻygan.')],
      [/call: many/, T('Your friend has been called enough today.', 'Bugun uni yetarlicha chaqirishdi.')],
      [/call: night/, T('Calls work from 8:00 to 22:00.', 'Chaqiruv 8:00 dan 22:00 gacha ishlaydi.')],
      [/full/, T('100 friends is the limit.', 'Koʻpi bilan 100 ta doʻst boʻladi.')],
      [/too many/, T('Too many tries. Wait a little.', 'Juda koʻp urinish. Birozdan keyin qaytaring.')],
      [/closed/, T('The chest is still closed.', 'Sandiq hali yopiq.')],
      [/not found|no squad/, T('This has changed. The page is refreshed.', 'Bu yerda oʻzgarish boʻlgan. Sahifa yangilandi.')]];
    const w = W.find(x => x[0].test(m)); alertBox(w ? w[1] : T('It did not work. ', 'Bajarilmadi. ') + errT(e));
  };
  const soon = () => `<div class="rkw"><h1>${T('Friends', 'Doʻstlar')}</h1><div class="card rkemp">${I('users')}<p>${T('Friends are being switched on. Come back a little later.', 'Doʻstlar boʻlimi ishga tushirilmoqda. Birozdan keyin kiring.')}</p></div></div>`;
  const err = (v, e) => `<div class="rkw"><h1>${v === 'squad' ? 'Squad' : T('Friends', 'Doʻstlar')}</h1><div class="card rkemp"><p>${T('Did not load.', 'Yuklanmadi.')} ${E(errT(e))}</p><button class="pri" data-go="${/wrong pin/.test(e && e.message) ? 'account' : v}">${T('Try again', 'Qayta urinish')}</button></div></div>`;
  const gap = g => g == null ? T('Has not started yet', 'Hali boshlamagan') : g === 0 ? T('Practised today', 'Bugun mashq qildi') : g === 1 ? T('Last practised yesterday', 'Kecha mashq qilgan') : T(`No practice for ${nf(g)} days`, `${nf(g)} kundan beri mashq yoʻq`);

  let F = null, Q = null, C = null, seq = 0; /* C = chat_list {handle: last message}, null = the chat is not switched on yet */ /* F = friend_list, Q = squad_get */
  const mine = () => { const s = me() && me().sid; if (F && F.sid !== s) F = C = null; if (Q && Q.sid !== s) Q = null };

  /* ---------- friends page ---------- */
  const un = x => { const c = C && C[x.h]; return c && !c.mute ? c.n : 0 };
  function side(x) { /* the buttons on the right of a row */
    if (C) {
      const n = un(x), ch = x.on || x.gap === 0 || n, cl = x.gap !== 0 && !x.why;
      return (cl ? `<button type="button" class="sm frb v${ch ? ' frx' : ''}" data-fcall="${x.h}" data-nm="${E(x.nm)}" aria-label="${E(T('Call ', 'Chaqirish: ') + x.nm)}">${I('megaphone')}${ch ? '' : T('Call', 'Chaqirish')}</button>` : x.why === 'called' && !ch ? `<span class="rkc frt">${T('Called', 'Chaqirildi')}</span>` : '')
        + (ch || !cl && x.why !== 'called' ? `<button type="button" class="sm frx frch1" data-go="chat" data-id="${x.h}" aria-label="${E(T('Write to ', 'Yozish: ') + x.nm)}">${I('message-circle')}${n ? `<em>${n > 9 ? '9+' : n}</em>` : ''}</button>` : '');
    }
    if (x.gap === 0) return `<button type="button" class="sm frb" data-go="duel" aria-label="${E(T('Duel with ', 'Duel: ') + x.nm)}">${I('swords')}Duel</button>`;
    if (x.why === 'called') return `<span class="rkc frt">${T('Called', 'Chaqirildi')}</span>`;
    if (x.why) return '';
    return `<button type="button" class="sm frb v" data-fcall="${x.h}" data-nm="${E(x.nm)}" aria-label="${E(T('Call ', 'Chaqirish: ') + x.nm)}">${I('megaphone')}${T('Call', 'Chaqirish')}</button>`;
  }
  const lastMsg = c => c.k === 'r' ? T('sent a result', 'natijasini yubordi') : c.k === 'd' ? T('invites you to a duel', 'duelga chaqiryapti') : E(c.x);
  const note = x => un(x) && !C[x.h].me ? `<small class="frun">${lastMsg(C[x.h])}</small>` : x.came ? `<small class="g">${T('Came after your call', 'Chaqiruvingizdan keyin keldi')}</small>`
    : `<small${x.gap === 0 ? ' class="g"' : ''}>${x.nw ? T('New friend', 'Yangi doʻst') + ' · ' : ''}${gap(x.gap)}${x.why === 'off' ? ' · ' + T('calls are off', 'chaqiruv oʻchiq') : x.why === 'night' ? ' · ' + T('call from 8:00', '8:00 dan chaqirasiz') : x.why === 'many' ? ' · ' + T('called enough today', 'bugun yetarli chaqirilgan') : ''}</small>`;
  const row = (x, r, s) => `<div class="rkr"><button type="button" class="frp" data-fmenu="${x.h}">${av(x, 40)}<span class="rkm">${nm(x.nm, x.t)}${s === undefined ? note(x) : s}</span></button>${r}</div>`;
  const plain = (x, s, r) => `<div class="rkr">${av(x, 40)}<span class="rkm">${nm(x.nm, x.t)}<small>${s}</small></span>${r}</div>`;
  const yn = (k, h, l) => `<button type="button" class="pri sm" data-f="${k[0]}" data-h="${h}">${l}</button><button type="button" class="sm frx" data-f="${k[1]}" data-h="${h}" aria-label="${T('Decline', 'Rad etish')}">${I('x')}</button>`;
  const inv = x => `<div class="card frc">${plain(x, T(`Invites you to the squad “${E(x.sq)}”`, `«${E(x.sq)}» squadiga chaqiryapti`), yn(['join', 'dec'], x.q, T('Join', 'Kirish')))}</div>`;
  const arr = (d, L) => L.forEach(k => { if (!Array.isArray(d[k])) d[k] = [] });
  function page(d) {
    arr(d, ['list', 'calls', 'ask', 'squads', 'mates', 'sent']);
    const L = d.list.slice().sort((a, b) => b.wk - a.wk || a.nm.localeCompare(b.nm)), on = L.filter(x => x.on), did = L.filter(x => !x.on && x.gap === 0), zz = L.filter(x => !x.on && x.gap !== 0).sort((a, b) => (a.gap == null ? 1e4 : a.gap) - (b.gap == null ? 1e4 : b.gap));
    const sec = (t, X) => X.length ? `<h2 class="rkh2">${t}</h2><div class="card rkl frl">${X.map(x => row(x, side(x))).join('')}</div>` : '';
    return `<div class="rkw"><button type="button" class="rkbk" data-go="leaders">← ${T('Ranking', 'Reyting')}</button>
      <div class="rkh"><div><h1>${T('Friends', 'Doʻstlar')}</h1><p class="note">${L.length ? T(`${L.length} friend${L.length > 1 ? 's' : ''}, ${on.length} online`, `${L.length} ta doʻst, ${on.length} tasi onlayn`) : T('Practising together is easier', 'Birga mashq qilish osonroq')}</p></div><button type="button" class="pri sm fradd" data-fadd>${I('users')}${T('Add', 'Qoʻshish')}</button></div>
      ${d.calls.map(x => `<div class="card frcall"><div class="frcr">${av(x, 40)}<div><b>${T(`${E(first(x.nm))} is calling you`, `${E(first(x.nm))} sizni chaqiryapti`)}</b><p>${E(x.txt)}</p></div></div><div class="rk2"><button type="button" class="pri" data-go="today">${T('I am coming', 'Kelyapman')}</button><button type="button" data-f="seen" data-h="${x.id}">${T('Close', 'Yopish')}</button></div></div>`).join('')}
      ${d.ask.map(x => `<div class="card frc">${plain(x, T('Wants to be your friend', 'Doʻst boʻlmoqchi'), yn(['yes', 'no'], x.h, T('Accept', 'Qabul qilish')))}</div>`).join('')}${d.squads.map(inv).join('')}
      ${L.length ? '' : `<div class="card rkemp">${I('users')}<p>${T('No friends here yet. Send your link: whoever opens it becomes your friend.', 'Hali doʻst yoʻq. Havolangizni yuboring: uni ochgan odam doʻstingiz boʻladi.')}</p><button type="button" class="pri" data-fadd>${T('Send my link', 'Havolani yuborish')}</button></div>`}
      ${sec(T('Online', 'Onlayn'), on)}${sec(T('Practised today', 'Bugun mashq qilganlar'), did)}${sec(T('Sleeping', 'Uxlab yotganlar'), zz)}
      <button type="button" class="card rkgo" data-go="squad">${I('shield')}<span><b>Squad</b><small>${T('4 friends, one weekly goal, one chest', '4 doʻst, bitta haftalik maqsad, bitta sandiq')}</small></span>${I('chevron-right')}</button>
      ${d.mates.length ? `<h2 class="rkh2">${T('From your group', 'Guruhingizdan')}</h2><div class="card rkl frl">${d.mates.map(x => plain(x, T('Group mate', 'Guruhdosh'), `<button type="button" class="sm frb" data-f="ask" data-h="${x.h}">${T('Add', 'Qoʻshish')}</button>`)).join('')}</div>` : ''}
      ${d.sent.length ? `<h2 class="rkh2">${T('Waiting for an answer', 'Javob kutilyapti')}</h2><div class="card rkl frl">${d.sent.map(x => plain(x, T('Request sent', 'Soʻrov yuborilgan'), '')).join('')}</div>` : ''}
      ${C && (C.gone || []).length ? `<h2 class="rkh2">${T('Not friends any more', 'Endi doʻst emas')}</h2><div class="card rkl frl">${C.gone.map(x => `<div class="rkr"><span class="rkm"><span class="rkn"><b>${E(x.nm)}</b></span><small>${T('Wrote to you in the last 30 days', 'Oxirgi 30 kunda sizga yozgan')}</small></span><button type="button" class="sm frb" data-frep="${x.h}" data-nm="${E(x.nm)}">${I('flag')}${T('Report', 'Shikoyat')}</button></div>`).join('')}</div>` : ''}
      <label class="card rkhd"><span><b>${T('Friends may call me', 'Doʻstlarim meni chaqira olsin')}</b><small>${d.tg ? T('Calls come to your Telegram, 3 a day at most', 'Chaqiruv Telegramga keladi, kuniga koʻpi bilan 3 ta') : T('Connect Telegram in your profile, and calls will come there', 'Profilda Telegramni ulang, chaqiruvlar oʻsha yerga keladi')}</small></span><input type="checkbox" id="frOn"${d.nocall ? '' : ' checked'}></label></div>`;
  }
  const here = () => cv() === 'friends' || cv() === 'squad'; /* a late answer never touches another page or a running test */
  async function load(v) { /* draws the page: the last answer at once, then the fresh one */
    if (!here() || cv() !== v) return false; mine(); const my = ++seq, sq = v === 'squad', old = sq ? Q : F, draw = () => { A().innerHTML = sq ? squad(Q) : page(F); bind() };
    if (old) draw(); else A().innerHTML = `<div class="rkw"><h1>${sq ? 'Squad' : T('Friends', 'Doʻstlar')}</h1>${skel(4)}</div>`;
    let d, c = sq ? null : call('chat_list').catch(e => noFn(e) ? null : C); try { d = await call(sq ? 'squad_get' : 'friend_list'); c = await c } catch (e) { if (cv() === v && my === seq) { if (noFn(e)) A().innerHTML = soon(); else if (!old) A().innerHTML = err(v, e) } return false }
    if (cv() !== v || my !== seq) return false;
    d.sid = me().sid; if (sq) Q = d; else { F = d; C = c }
    draw(); if (sq) return true; if (window.RANK.seenFriends && !sq) RANK.seenFriends(d.calls.length + d.ask.length + d.squads.length + d.list.filter(un).length); return true;
  }
  function bind() {
    const c = document.getElementById('frOn'); if (c) c.onchange = () => { const v = c.checked; c.disabled = true; call('friend_do', { p_d: { nocall: !v } }).then(() => { if (F) F.nocall = !v }).catch(e => { c.checked = !v; if (here()) bad(e) }).finally(() => { c.disabled = false }) };
  }

  /* ---------- buttons ---------- */
  let busy = false;
  async function act(fn, d, b, ok) {
    if (busy) return; busy = true; if (b) b.disabled = true;
    try { const r = await call(fn, { p_d: d }); if (r.xp && window.prepGame) prepGame.add(r.xp, T('Squad chest', 'Squad sandigʻi'), !here()); if (here()) { shut(); if (ok) ok(r) } } catch (e) { if (b) b.disabled = false; if (here()) bad(e) }
    busy = false; load(cv());
  }
  const SQ = { join: 1, dec: 1, inv: 1, kick: 1 };
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-f],[data-fadd],[data-fcall],[data-fmenu],[data-sq],[data-frep]'); if (!t || !me()) return; e.preventDefault();
    const D = t.dataset;
    if (D.f) {
      const k = D.f, d = { [k]: D.h };
      if (k === 'join') return act('squad_do', d, t, () => { ev('sq_join'); go('squad') });
      return act(SQ[k] ? 'squad_do' : 'friend_do', d, t, () => { if (k === 'ask') alertBox(T('Request sent.', 'Soʻrov yuborildi.')); if (k === 'inv') alertBox(T('Invited. Your friend sees it on the Friends page.', 'Taklif ketdi. Doʻstingiz uni Doʻstlar sahifasida koʻradi.')); if (k === 'yes') ev('fr_yes') });
    }
    if (D.frep) return loadMod('chat').then(() => { if (here()) chatReport(D.frep, D.nm) }).catch(bad);
    if ('fadd' in D) return add(); if (D.fcall) return callSheet(D.fcall, D.nm); if (D.fmenu) return menu(D.fmenu); if (D.sq) return sqAct(D.sq, t);
  });
  const sure = (h, p, b, fn) => { const o = open(`<h2>${h}</h2><p class="note">${p}</p><button type="button" class="big frred" id="frY">${b}</button><button type="button" class="big" data-rkx>${T('Back', 'Orqaga')}</button>`, 'sh', h); o.querySelector('#frY').onclick = e => fn(e.target) };
  function menu(h) {
    const x = F && F.list.find(y => y.h === h); if (!x) return; const n = E(first(x.nm));
    const o = open(`<div class="frtop">${av(x, 64)}</div><div class="rkpn">${nm(x.nm, x.t)}</div><p class="note">Level ${lv(x)} · ${T(`${nf(x.wk)} exercises this week`, `bu hafta ${nf(x.wk)} ta mashq`)}</p>
      ${C ? `<button type="button" class="pri big" data-go="chat" data-id="${h}">${I('message-circle')}${T('Write', 'Yozish')}</button>` : ''}${x.gap !== 0 && !x.why ? `<button type="button" class="big" data-fcall="${h}" data-nm="${E(x.nm)}">${I('megaphone')}${T('Call', 'Chaqirish')}</button>` : ''}<button type="button" class="big" data-go="duel">${I('swords')}Duel</button><button type="button" class="big" id="frD">${T('Remove from friends', 'Doʻstlardan oʻchirish')}</button><button type="button" class="big frred" id="frB">${I('lock')}${T('Block', 'Bloklash')}</button><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', x.nm);
    o.querySelector('#frD').onclick = () => sure(T(`Remove ${n}?`, `${n} doʻstlardan oʻchirilsinmi?`), T('They cannot come back by your link. Only you can add them again.', 'U havolangiz bilan qaytib kira olmaydi. Faqat siz yana qoʻsha olasiz.'), T('Remove', 'Oʻchirish'), b => act('friend_do', { del: h }, b));
    o.querySelector('#frB').onclick = () => sure(T(`Block ${n}?`, `${n} bloklansinmi?`), T('They cannot add or call you or be in your squad, and are not told about it.', 'U sizni qoʻsha olmaydi, chaqira olmaydi, squadda ham birga boʻlmaysiz. Unga bu haqda aytilmaydi.'), T('Block', 'Bloklash'), b => act('friend_do', { block: h }, b));
  }
  const tgShare = (u, t) => { const s = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t); if (!(typeof tgOpen === 'function' && tgOpen(s))) window.open(s, '_blank', 'noopener') };
  function add() {
    if (!F) return; const u = link(F.code), t = T('Let’s prepare together on CEFRprep. Let’s see who gets lazy first 😏', 'CEFRprepda birga tayyorlanamiz. Koʻramiz, kim birinchi dangasalik qilarkan 😏');
    const o = open(`<h2>${T('Add a friend', 'Doʻst qoʻshish')}</h2><p class="note">${T('Whoever opens your link becomes your friend and can write to you. Send it only to people you know.', 'Havolani ochgan odam doʻstingiz boʻladi va sizga yoza oladi. Faqat tanishlaringizga yuboring.')}</p>
      <button type="button" class="pri big" id="frT">${I('send')}${T('Send in Telegram', 'Telegramda yuborish')}</button><button type="button" class="big" id="frC">${I('link')}${T('Copy the link', 'Havolani nusxalash')}</button>
      <p class="frcode">${T('Your code', 'Kodingiz')}: <b>${E(F.code)}</b></p>
      <form id="frF" class="frform"><input id="frI" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${T('Friend’s code', 'Doʻstingiz kodi')}" aria-label="${T('Friend’s code', 'Doʻstingiz kodi')}"><button type="submit">${T('Find', 'Topish')}</button></form>
      <button type="button" class="rkcl frn" id="frN">${T('Make a new link (the old one stops working)', 'Yangi havola olish (eskisi ishlamay qoladi)')}</button><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('Add a friend', 'Doʻst qoʻshish'));
    o.querySelector('#frT').onclick = () => { ev('fr_share'); tgShare(u, t) };
    o.querySelector('#frC').onclick = async () => { ev('fr_copy'); try { await navigator.clipboard.writeText(u); alertBox(T('Link copied.', 'Havola nusxalandi.')) } catch (e) { alertBox(u) } };
    o.querySelector('#frF').onsubmit = e => { e.preventDefault(); const c = o.querySelector('#frI').value.trim(); if (c) peek(c) };
    o.querySelector('#frN').onclick = async e => { const b = e.target; b.disabled = true; try { const r = await call('friend_do', { p_d: { newcode: true } }); if (F) F.code = r.code; if (!here() || !o.isConnected) return; add(); alertBox(T('New link is ready.', 'Yangi havola tayyor.')) } catch (x) { b.disabled = false; if (here()) bad(x) } };
  }
  async function peek(c) { /* the code from a link or typed by hand: show who it is, then ask */
    let x; try { x = await call('friend_peek', { p_code: c }) } catch (e) { if (/no code/.test(e.message)) lsd('frc'); if (!noFn(e) && here()) bad(e); return }
    if (cv() !== 'friends') return;   /* the code stays for the next visit */
    lsd('frc');
    if (x.me) return bad('own code'); if (x.fr) return alertBox(T(`${first(x.nm)} is already your friend.`, `${first(x.nm)} allaqachon doʻstingiz.`));
    const o = open(`<div class="frtop">${av(x, 78)}</div><div class="rkpn">${nm(x.nm, x.t)}</div><p class="rkho">${T('Be friends? You will see each other’s practice days, and can call each other.', 'Doʻst boʻlasizmi? Bir-biringizning mashq kunlaringizni koʻrasiz va mashqqa chaqira olasiz.')}</p><button type="button" class="pri big" id="frY">${T('Yes, friends', 'Ha, doʻst boʻlamiz')}</button><button type="button" class="big" data-rkx>${T('No', 'Yoʻq')}</button>`, 'sh', x.nm);
    o.querySelector('#frY').onclick = e => act('friend_do', { code: c }, e.target, r => { if (!r.fr) return alertBox(T('Request sent.', 'Soʻrov yuborildi.')); ev('fr_add'); if (window.prepTap) prepTap('xp'); alertBox(T(`${first(x.nm)} is your friend now 🎉`, `${first(x.nm)} endi doʻstingiz 🎉`)) });
  }

  /* ---------- sarcastic call ---------- */
  async function callSheet(h, name) {
    if (busy) return; busy = true; let d; try { d = await call('friend_call', { p_h: h }) } catch (e) { busy = false; if (here()) bad(e); return load(cv()) } busy = false;
    if (!here()) return;
    if (d.why) { bad('call: ' + d.why); return load(cv()) }
    const all = (F && F.list || []).concat(Q && Q.list || []), x = all.find(y => y.h === h) || { nm: name, x: 0 };
    let tone = 's', pick = 's1';
    const TN = [['y', T('Soft', 'Yumshoq')], ['s', T('Sarcasm', 'Sarkazm')], ['q', T('Strong', 'Qattiq')]];
    const o = open(`<div class="frcr">${av(x, 42)}<div><h2>${T(`Call ${E(d.nm)}`, `${E(d.nm)}ni chaqirish`)}</h2><small>${d.bot ? T('The message goes to their Telegram', 'Telegramiga xabar boradi') : T('Their Telegram is not connected: they will see it on the site', 'Telegrami ulanmagan: chaqiruvni saytga kirganda koʻradi')}</small></div></div><div id="frTx"></div>
      <p class="note">${T('Once a day per friend. Your friend can switch calls off.', 'Bitta doʻstga kuniga 1 marta. Doʻstingiz chaqiruvni oʻchirib qoʻyishi mumkin.')}</p><button type="button" class="pri big" id="frGo">${I('megaphone')}${T('Call', 'Chaqirish')}</button><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh frs', T('Call a friend', 'Doʻstni chaqirish'));
    const box = o.querySelector('#frTx');
    const draw = f => {
      box.innerHTML = `<div class="rkseg" role="tablist">${TN.map(t => `<button type="button" role="tab" aria-selected="${t[0] === tone}" class="${t[0] === tone ? 'on' : ''}" data-tn="${t[0]}">${t[1]}</button>`).join('')}</div><div class="rkops">${d.txt.filter(z => z.k[0] === tone).map(z => `<button type="button" class="rkop${z.k === pick ? ' on' : ''}" aria-pressed="${z.k === pick}" data-tp="${z.k}"><i></i><span>${E(z.x)}</span></button>`).join('')}</div>`;
      if (f) { const b = box.querySelector(f); if (b) b.focus({ preventScroll: true }) }
    };
    box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tn) { tone = b.dataset.tn; pick = tone + '1'; draw(`[data-tn=${tone}]`) } else { pick = b.dataset.tp; draw(`[data-tp=${pick}]`) } };
    draw();
    o.querySelector('#frGo').onclick = async e => {
      const b = e.currentTarget; if (busy) return; busy = true; b.disabled = true;
      try { const r = await call('friend_call', { p_h: h, p_tpl: pick }); ev('fr_call'); if (o.isConnected) shut(); if (!here()) { busy = false; return } if (window.prepTap) prepTap('xp'); alertBox(r.bot ? T(`Sent. Let’s see if ${d.nm} comes 😏`, `Ketdi. Qani, ${d.nm} kelarmikan 😏`) : T(`${d.nm} will see it on the next visit.`, `${d.nm} saytga kirganda koʻradi.`)) } catch (x) { b.disabled = false; if (here()) bad(x) }
      busy = false; load(cv());
    };
  }

  /* ---------- squad ---------- */
  const NAMES = ['Vocab Wolves', 'Grammar Sharks', 'Reading Rockets', 'Night Owls', 'Speaking Lions', 'Word Hunters', 'Exam Eagles', 'Future C1', 'Brain Storm', 'Silent Readers', 'Fast Falcons', 'Golden Pens']; /* = squad_do() in the SQL */
  const GOAL = 5, left = s => { const d = Math.floor(s / 86400), h = Math.max(1, Math.floor(s / 3600)); return d ? T(`${d} day${d > 1 ? 's' : ''} left`, `${d} kun qoldi`) : T(`${h} h left`, `${h} soat qoldi`) };
  function squad(d) {
    arr(d, ['list', 'inv', 'free']); d.wk = d.wk || {};
    const top = `<button type="button" class="rkbk" data-go="friends">← ${T('Friends', 'Doʻstlar')}</button>`;
    if (!d.squad) return `<div class="rkw">${top}<h1>Squad</h1><p class="note">${T(`Up to 4 friends. If each of you does ${GOAL} exercises in a week, the chest opens for everybody.`, `4 kishigacha doʻstlar jamoasi. Hafta ichida har biringiz ${GOAL} ta mashq qilsangiz, sandiq hammaga ochiladi.`)}</p>${d.inv.map(inv).join('')}
      <h2 class="rkh2">${T('Choose a name and start', 'Nom tanlang va boshlang')}</h2><div class="frnames">${NAMES.map(n => `<button type="button" data-sq="new:${n}">${n}</button>`).join('')}</div></div>`;
    const L = d.list, k = L.length, goal = Math.max(k, 2) * GOAL, n = L.reduce((s, x) => s + Math.min(GOAL, x.n), 0), zero = L.filter(x => !x.me && x.n === 0), op = d.wk.open;
    const r = x => {
      const lf = GOAL - Math.min(GOAL, x.n), b = !lf ? `<span class="rkc frt ok">${T('Done', 'Bajardi')}</span>` : !x.me && !x.why ? `<button type="button" class="sm frb v" data-fcall="${x.h}" data-nm="${E(x.nm)}" aria-label="${E(T('Call ', 'Chaqirish: ') + x.nm)}">${I('megaphone')}${T('Call', 'Chaqirish')}</button>` : `<span class="rkc frt">${T(`${lf} left`, `${lf} ta qoldi`)}</span>`;
      return `<div class="rkr${x.me ? ' me' : ''}">${av(x, 40)}<span class="rkm">${nm(x.nm, x.t)}<span class="frg" role="img" aria-label="${Math.min(GOAL, x.n)} / ${GOAL}">${[0, 1, 2, 3, 4].map(i => `<i${i < x.n ? ' class="on"' : ''}></i>`).join('')}</span></span>${b}${d.own && !x.me ? `<button type="button" class="sm frx" data-sq="kick:${x.h}" aria-label="${E(T('Remove ', 'Chiqarish: ') + x.nm)}">${I('x')}</button>` : ''}</div>`;
    };
    return `<div class="rkw">${top}<div class="rkh"><h1>Squad</h1><span class="rkc">${T(`${k} of 4`, `${k} / 4 kishi`)}</span></div>
      ${d.prev ? `<div class="card frcall"><div class="frcr">${I('gift')}<div><b>${T('Last week’s chest is open!', 'Oʻtgan hafta sandigʻi ochildi!')}</b><p>${T('Everybody reached the goal.', 'Hammangiz maqsadga yetdingiz.')}</p></div></div><button type="button" class="pri big" data-sq="chest:prev">${T('Take 100 XP', '100 XPni olish')}</button></div>` : ''}
      <div class="card frsq"><b>${E(d.squad)}</b><small>${T(`Weekly goal: ${GOAL} exercises each`, `Haftalik maqsad: har biringiz ${GOAL} tadan mashq`)}</small><span class="rkb"><i style="width:${Math.round(n / goal * 100)}%"></i></span><div><small>${n} / ${goal} ${T('exercises', 'mashq')}</small><small>${left(+d.left || 0)}</small></div></div>
      <div class="card rkl frl">${L.map(r).join('')}</div>
      ${k < 2 ? `<div class="card rknx"><b>${T('You are alone here. Invite at least one friend, and the chest can open.', 'Hozircha yolgʻizsiz. Kamida bitta doʻst chaqiring, shunda sandiq ochiladi.')}</b></div>` : zero.length ? `<div class="card frwarn">${T(`${zero.map(x => E(first(x.nm))).join(', ')} ${zero.length > 1 ? 'have' : 'has'} not started yet. Without ${zero.length > 1 ? 'them' : 'that'} the chest opens for nobody.`, `${zero.map(x => E(first(x.nm))).join(', ')} hali boshlamadi. ${zero.length > 1 ? 'Ular' : 'U'} ishlamasa, sandiq hech kimga ochilmaydi.`)}</div>` : ''}
      <div class="card rkgo frch${op && !d.got ? ' op' : ''}">${I('gift')}<span><b>${T('Weekly chest', 'Hafta sandigʻi')}</b><small>${d.got ? T('Taken. A new one on Monday.', 'Olindi. Yangisi dushanbada.') : T('100 XP for everybody', 'Hammaga 100 XP')}${d.chests ? ' · ' + T(`${d.chests} opened`, `${d.chests} ta ochilgan`) : ''}</small></span>${d.got ? I('circle-check') : op ? `<button type="button" class="pri sm" data-sq="chest:now">${T('Open', 'Ochish')}</button>` : I('lock')}</div>
      <button type="button" class="pri big frgo" data-go="today">${T('Practise', 'Mashq qilish')}</button>
      ${k < 4 ? `<h2 class="rkh2">${T('Invite to the squad', 'Squadga chaqiring')}</h2>${d.free.length ? `<div class="card rkl frl">${d.free.map(x => plain(x, x.inv ? T('Invitation sent', 'Taklif yuborilgan') : T('Friend', 'Doʻst'), x.inv ? '' : `<button type="button" class="sm frb" data-f="inv" data-h="${x.h}">${T('Invite', 'Taklif qilish')}</button>`)).join('')}</div>` : `<div class="card rkemp"><p>${T('Only friends can join. Add a friend first.', 'Squadga faqat doʻstlar kiradi. Avval doʻst qoʻshing.')}</p><button type="button" class="pri" data-go="friends">${T('Add a friend', 'Doʻst qoʻshish')}</button></div>`}` : ''}
      <button type="button" class="rkmore" data-sq="leave:1">${T('Leave the squad', 'Squaddan chiqish')}</button></div>`;
  }
  function sqAct(s, b) {
    const i = s.indexOf(':'), k = s.slice(0, i), v = s.slice(i + 1);
    if (k === 'new') return act('squad_do', { new: v }, b, () => ev('sq_new'));
    if (k === 'chest') return act('squad_do', { chest: v }, b, () => ev('sq_chest'));
    if (k === 'leave') return sure(T('Leave the squad?', 'Squaddan chiqasizmi?'), T('This week’s chest stays with the others.', 'Shu haftaning sandigʻi qolganlarda qoladi.'), T('Leave', 'Chiqish'), x => act('squad_do', { leave: true }, x));
    const x = Q && Q.list.find(y => y.h === v); if (k === 'kick' && x) sure(T(`Remove ${E(first(x.nm))} from the squad?`, `${E(first(x.nm))} squaddan chiqarilsinmi?`), T('You stay friends.', 'Doʻstligingiz saqlanadi.'), T('Remove', 'Chiqarish'), z => act('squad_do', { kick: v }, z));
  }

  function share() { /* "Doʻstga yuborish" under a result: choose who gets it, the chat then asks which result */
    if (!F.list.length || !C) return add(); const L = F.list.slice().sort((a, b) => (C[b.h] ? 1 : 0) - (C[a.h] ? 1 : 0) || (b.on ? 1 : 0) - (a.on ? 1 : 0) || a.nm.localeCompare(b.nm));
    open(`<h2>${T('Who gets your result?', 'Natijani kimga yuborasiz?')}</h2><div class="frsh">${L.map(x => `<button type="button" class="frp" data-go="chat" data-id="${x.h}|res">${av(x, 38)}<span class="rkm">${nm(x.nm, x.t)}</span>${I('chevron-right')}</button>`).join('')}</div><button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('Send a result', 'Natija ulashish'));
  }
  RV.friends = async id => { const ok = await load('friends'), c = lsg('frc'); if (ok && id === 'share' && cv() === 'friends') { try { history.replaceState(Object.assign({}, history.state, { id: null }), '') } catch (e) { } share() } else if (ok && c) peek(c); else if (ok && F && !F.list.length && !F.ask.length) ev('fr_empty') };
  RV.squad = () => load('squad');
})();
