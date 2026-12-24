/* CEFRprep ranking, titles, levels and leagues (2026-12-24, Islamov approved the pictures; stage 1 of 3).
   - View 'leaders' (app.js calls rankView): week / all time / my group, top 3 podium, my neighbours; go('leaders','league') = leagues.
   - Profile (account): own card with title, level, league, title collection and picker.
   - Home: "Reyting" tile and "Level N · title" under the greeting. Data: rank_board / rank_me / rank_set (tools/rank_1224.sql).
   - The SQL is not run yet, no internet or an error: the old leaderboard and the old profile stay as they were.
   Rules from Islamov: name first, then the title, same size; easy titles plain, colour and shine grow with the tier.
   Pictures (stickers, frames, emblems) are in rank-art.js and load only when a page needs them. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const E = s => esc(String(s == null ? '' : s));
  const $q = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return window.ME && ME() } catch (e) { return null } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const nf = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const LV = x => Math.floor(Math.sqrt(Math.max(0, +x || 0) / 40)) + 1, LXP = n => 40 * (n - 1) * (n - 1); /* same formula as brand/game.js */
  const SEC = { r: ['#2f6fd6', 'Reading'], l: ['#14a39a', 'Listening'], w: ['#e0702e', 'Writing'], s: ['#9b4fc4', 'Speaking'] };
  const sec = k => SEC[k] ? `<i class="rkd" style="background:${SEC[k][0]}"></i>${T('Strong in ' + SEC[k][1], SEC[k][1] + ' kuchli')}` : '';
  const LG = [['Bronze', 0], ['Silver', 200], ['Gold', 500], ['Platinum', 1000], ['Diamond', 2000], ['Ace', 3500]]; /* = rank_lg() in the SQL */

  /* id: [name (always English), tier 1–5, icon, meaning uz, how en, how uz] */
  const TT = {
    rookie: ['Rookie', 1, '', 'Yangi jangchi', 'Finish your first test', 'Birinchi testni tugating'],
    pathfinder: ['Pathfinder', 2, '', 'Izquvar', 'Collect 500 points', '500 ball yigʻing'],
    mastermind: ['Mastermind', 3, 'brain', 'Bilimdon', 'Collect 2,000 points', '2 000 ball yigʻing'],
    grandmaster: ['Grandmaster', 4, 'award', 'Grossmeyster', 'Collect 7,000 points', '7 000 ball yigʻing'],
    legend: ['Legend', 5, 'sparkles', 'Afsona', 'Collect 20,000 points', '20 000 ball yigʻing'],
    sherlock: ['Sherlock', 3, 'search', 'Detektiv', '30 different Reading parts or tests, 80% on average', '30 ta turli Reading part yoki test, oʻrtacha 80%'],
    ear: ['Sharp Ear', 3, 'headphones', 'Radar quloq', '30 different Listening parts or tests, 80% on average', '30 ta turli Listening part yoki test, oʻrtacha 80%'],
    wordsmith: ['Wordsmith', 3, 'pen-line', 'Qalam sohibi', '20 Writing texts with feedback', 'Feedback olingan 20 ta Writing'],
    orator: ['Orator', 3, 'mic', 'Notiq', '20 different Speaking exercises', '20 ta turli Speaking mashqi'],
    hoarder: ['Word Hoarder', 4, 'gem', 'Soʻz xazinachisi', 'Learn 1,000 words in My words (3 right answers each)', 'Lugʻatimda 1 000 ta soʻzni yodlang (har birini 3 marta biling)'],
    kings: ['Four Kings', 5, 'crown', 'Toʻrt qirol', 'Win the titles of all 4 sections', '4 ta boʻlim titulini oling'],
    iron: ['Iron Will', 2, '', 'Temir intizom', 'Study 7 days in a row', '7 kun ketma-ket oʻqing'],
    unstop: ['Unstoppable', 4, 'zap', 'Toʻxtatib boʻlmas', 'Study 30 days in a row', '30 kun ketma-ket oʻqing'],
    invinc: ['Invincible', 5, 'shield', 'Yengilmas', 'Study 100 days in a row', '100 kun ketma-ket oʻqing'],
    early: ['Early Bird', 2, '', 'Tong burguti', 'Practise before 7:00 on 10 days', '10 kun soat 7:00 gacha mashq qiling'],
    owl: ['Night Owl', 2, '', 'Tungi boyqush', 'Practise after 23:00 on 10 days', '10 kun soat 23:00 dan keyin mashq qiling'],
    king: ['King of the Week', 5, 'trophy', 'Hafta qiroli', 'Finish the week in 1st place. You wear it for one week', 'Haftani 1-oʻrinda tugating. Titul bir hafta sizda turadi'],
    podium: ['Podium', 4, 'medal', 'Shohsupa', 'Finish the week in 2nd or 3rd place. You wear it for one week', 'Haftani 2 yoki 3-oʻrinda tugating. Titul bir hafta sizda turadi'],
    duel: ['Duel Slayer', 3, 'swords', 'Duel qotili', 'Win 10 duels', '10 ta duelda gʻalaba qozoning'],
    tomorrow: ['I’ll Start Tomorrow', 2, '', 'Ertaga boshlayman', 'Disappear for 7 days, then come back', '7 kun yoʻqolib, keyin qaytib keling'],
    sniper: ['Sniper', 3, 'target', 'Snayper', 'Get 100% in a part or test', 'Part yoki testda 100% natija oling'],
    phoenix: ['Phoenix', 3, 'flame', 'Feniks', 'Do a test again and score 30% higher', 'Testni qayta ishlab, natijani 30% ga oshiring'],
    machine: ['Homework Machine', 4, 'list-checks', 'Vazifa mashinasi', 'Hand in 20 group homework sets on time', 'Guruhdagi 20 ta uyga vazifani oʻz vaqtida topshiring'],
    squad: ['Squad Leader', 2, '', 'Doʻstlar sardori', 'Have 5 friends', '5 ta doʻst orttiring'],
  };
  const SECRET = { tomorrow: 1, sniper: 1, phoenix: 1, machine: 1 }, soon = id => id === 'squad' && !(D && D.fn != null); /* friends_1224.sql is not run yet */
  const AVC = ['#2f6fd6', '#0f857d', '#c2571a', '#9b4fc4', '#13855a', '#d1437a', '#5b6b80'], RC = ['#cfd8e4', '#c3cedb', '#4fc592', '#4d8ff0', '#8b5cff', '#e0ac1c'];
  const ini = n => E(String(n || '').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase());
  const ci = n => [...String(n || '')].reduce((a, x) => a + x.charCodeAt(0), 0) % 7;
  window.RANK = { AVC, ini, ci };   /* more is added below for brand/friends.js */
  const tit = id => { const t = TT[id]; return t ? `<span class="rkt rkt${t[1]}">${t[2] ? I(t[2]) : ''}${E(t[0])}</span>` : '' };
  const nm = (n, id) => `<span class="rkn"><b>${E(n)}</b>${tit(id)}</span>`;
  const av = (x, z) => { const tr = TT[x.t] ? TT[x.t][1] : 0; return `<span class="rka" style="width:${z}px;height:${z}px;background:${AVC[ci(x.nm)]};--r:${RC[tr]};font-size:${Math.round(z * .34)}px">${ini(x.nm)}${x.on ? `<i class="rko" title="${T('Online', 'Onlayn')}"></i>` : ''}<em>Lv ${lvOf(x)}</em></span>` };
  const myXp = () => { try { const g = window.prepGame && prepGame.get(); return g ? +g.xp || 0 : 0 } catch (e) { return 0 } };
  const lvOf = x => LV(x.me ? Math.max(+x.x || 0, myXp()) : x.x);
  const bar = v => `<span class="rkb"><i style="width:${Math.max(0, Math.min(100, Math.round(v)))}%"></i></span>`;
  const place = n => T('#' + nf(n), nf(n) + '-oʻrin');

  /* ---------- data ---------- */
  let D = null, off = false, busy = null, at = 0; /* D = rank_me answer; off = the server has no ranking yet */
  const KEY = 'mls_rkme';
  const load = () => { const m = me(); if (!m || D && D.sid !== m.sid) D = null; if (m && !D) try { const c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && c.sid === m.sid) D = c } catch (e) { } return D };
  const noFn = e => /function|schema|PGRST202/i.test(String(e && e.message || e));
  function call(fn, p) { const m = me(); return within(rpc(fn, Object.assign({ p_sid: m.sid, p_pin: m.pin }, p || {})), 9000).catch(e => { if (noFn(e)) off = true; throw e }) }
  function getMe(max) { /* max = ms the last answer may be old */
    const m = me(); if (!m || !on() || off) return Promise.resolve(null); load();
    if (D && at && Date.now() - at < (max || 0)) return Promise.resolve(D);
    return busy || (busy = call('rank_me').then(r => {
      const c = me(); if (!r || !r.titles || !c || c.sid !== m.sid) return null;
      r.sid = m.sid; D = r; at = Date.now(); try { sessionStorage.setItem(KEY, JSON.stringify(r)) } catch (e) { } return r;
    }).catch(() => null).finally(() => { busy = null }));
  }
  const save = d => call('rank_set', { p_d: d }).then(r => { if (D && r) { if ('title' in d) { D.pick = d.title; D.t = r.t } D.hide = r.hide; try { sessionStorage.setItem(KEY, JSON.stringify(D)) } catch (e) { } } return r });
  const art = () => window.RANKART ? Promise.resolve() : window.loadMod ? loadMod('rankart') : Promise.reject(new Error('art'));

  /* ---------- the ranking page ---------- */
  const row = x => `<div class="rkr${x.me ? ' me' : ''}"><span class="rkp">${nf(x.n)}</span>${av(x, 38)}<div class="rkm">${nm(x.nm, x.t)}<small>${sec(x.s)}</small></div><div class="rkv">${nf(x.p)}<small>${T('points', 'ball')}</small></div></div>`;
  const step = (x, k) => x ? `<div class="rks rks${k}">${av(x, k === 1 ? 78 : 62)}<b>${E(x.nm)}</b>${tit(x.t)}<div class="rkst1">${k}<small>${nf(x.p)} ${T('points', 'ball')}</small></div></div>` : '<div></div>';
  function when(s) { const d = Math.floor(s / 86400), h = Math.max(1, Math.floor(s / 3600)); return d ? T(`${d} day${d > 1 ? 's' : ''} until the week ends`, `Hafta tugashiga ${d} kun qoldi`) : T(`${h} h until the week ends`, `Hafta tugashiga ${h} soat qoldi`) }
  function nudge(B, sc) {
    const m = B.me; let t, go = 'today', b = T('Practise', 'Ishlash');
    if (sc === 'friends' && B.n < 2) { t = T('Nobody to compete with yet. Add a friend', 'Hali bellashadigan odam yoʻq. Doʻst qoʻshing'); go = 'friends'; b = T('Add', 'Qoʻshish') }
    else if (!m) t = sc === 'all' ? T('Finish one part and enter the ranking', 'Bitta part ishlang va reytingga kiring') : T('No points yet this week. Finish one part and enter the ranking', 'Bu hafta hali ballingiz yoʻq. Bitta part ishlang va reytingga kiring');
    else if (m.n === 1) t = T('You are first! Keep going so nobody passes you', 'Siz birinchisiz! Oʻrningizni bermang');
    else t = T(`${nf(m.up - m.p + 1)} more points and you are #${nf(m.n - 1)}`, `Yana ${nf(m.up - m.p + 1)} ball, va siz ${nf(m.n - 1)}-oʻrindasiz`);
    return `<div class="card rknx"><b>${t}</b><button class="pri sm" data-go="${go}">${b}</button></div>`;
  }
  const seg = (sc, B) => `<div class="rkseg${B && B.fr && B.group ? ' s4' : ''}" role="tablist">${[['week', T('Week', 'Hafta')], ['all', T('All time', 'Umumiy')]].concat(B && B.fr ? [['friends', T('Friends', 'Doʻstlar')]] : [], B && B.group ? [['group', T('My group', 'Guruhim')]] : []).map(x => `<button type="button" role="tab" aria-selected="${x[0] === sc}" class="${x[0] === sc ? 'on' : ''}" data-rks="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  function board(B, sc) {
    const L = B.list || [], top = L.filter(x => x.n <= 3), rest = L.filter(x => x.n > 3); let last = 3, h = '';
    for (const x of rest) { if (x.n > last + 1) h += '<div class="rkgap" aria-hidden="true">···</div>'; h += row(x); last = x.n }
    return `<div class="rkw"><div class="rkh"><div><h1>${T('Ranking', 'Reyting')}</h1><p class="note">${sc === 'all' ? T('Points from the first day', 'Birinchi kundan beri yigʻilgan ballar') : when(+B.left || 0)}</p></div>${+B.online ? `<span class="rkon1"><i></i>${T(`${nf(B.online)} online`, `${nf(B.online)} onlayn`)}</span>` : ''}</div>
      ${seg(sc, B)}${sc === 'group' && B.group ? `<p class="note rkgn">${I('users')} ${E(B.group)} · ${T('this week', 'shu hafta')}</p>` : ''}
      ${top.length ? `<div class="rkpod">${step(top[1], 2)}${step(top[0], 1)}${step(top[2], 3)}</div>` : `<div class="card rkemp">${I('trophy')}<p>${T('Nobody has points yet this week. The first place is free!', 'Bu hafta hali hech kimda ball yoʻq. Birinchi oʻrin boʻsh turibdi!')}</p></div>`}
      ${h ? `<div class="card rkl">${h}</div>` : ''}${nudge(B, sc)}
      ${B.fr ? `<button type="button" class="card rkgo" data-go="friends">${I('users')}<span><b>${T('Friends and squad', 'Doʻstlar va squad')}</b><small>${T('Call the lazy one, open the chest together', 'Dangasasini chaqiring, sandiqni birga oching')}</small></span>${I('chevron-right')}</button>` : ''}
      <button type="button" class="card rkgo" data-go="leaders" data-id="league">${I('shield')}<span><b>${T('Leagues', 'Ligalar')}</b><small>${T('From Bronze to Ace, a new season every month', 'Bronze dan Ace gacha, har oy yangi mavsum')}</small></span>${I('chevron-right')}</button>
      <button type="button" class="card rkgo" data-go="account">${I('award')}<span><b>${T('My titles', 'Titullarim')}</b><small>${T('24 titles: choose the one next to your name', '24 ta titul: ismingiz yonidagisini tanlang')}</small></span>${I('chevron-right')}</button>
      <details class="rkhow"><summary>${T('How points work', 'Ballar qanday beriladi')}</summary><ul class="note"><li>${T('Reading and Listening: 1 point for every right answer', 'Reading va Listening: har bir toʻgʻri javob 1 ball')}</li><li>${T('Writing: 10 points for a task, 30 for a full test', 'Writing: bitta topshiriq 10 ball, toʻliq test 30 ball')}</li><li>${T('Speaking exercise: 5–10 points', 'Speaking mashqi: 5–10 ball')}</li><li>${T('The same test counts once a day, and there is a daily limit', 'Bir test kuniga bir marta hisoblanadi, kunlik chegara ham bor')}</li><li>${T('Points and places are never sold', 'Ball ham, oʻrin ham sotilmaydi')}</li></ul></details></div>`;
  }
  let scope = 'week', seq = 0; const cache = {};
  window.rankView = async function (id) {
    if (!me() || !on() || off) return false;
    if (id === 'league') return leagueView();
    if (['week', 'all', 'group', 'friends'].includes(id)) scope = id;
    const sc = scope, k = me().sid + sc, my = ++seq, c = cache[k], A = document.getElementById('app');
    A.innerHTML = c ? board(c, sc) : `<div class="rkw"><div class="rkh"><div><h1>${T('Ranking', 'Reyting')}</h1></div></div>${seg(sc, cache[me().sid + 'week'])}${skel(4)}</div>`;
    let B; try { B = await call('rank_board', { p_scope: sc }); if (!B || typeof B !== 'object' || Array.isArray(B)) throw new Error('server') } catch (e) {
      if (cv() !== 'leaders' || my !== seq) return true;
      if (off) return false;
      if (!c) A.innerHTML = `<div class="rkw"><h1>${T('Ranking', 'Reyting')}</h1><div class="card rkemp"><p>${T('The ranking did not load.', 'Reyting yuklanmadi.')} ${E(errT(e))}</p><button class="pri" data-go="leaders">${T('Try again', 'Qayta urinish')}</button></div></div>`;
      return true;
    }
    if (cv() !== 'leaders' || my !== seq) return true;
    if (sc === 'group' && !B.group || sc === 'friends' && !B.fr) { scope = 'week'; return rankView('week') }
    cache[k] = B; A.innerHTML = board(B, sc); getMe(6e4).then(() => { if (cv() === 'leaders') news(true) }); return true;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-rks]'); if (b) { e.preventDefault(); rankView(b.dataset.rks) }
  });

  /* ---------- leagues ---------- */
  const MON = () => T('January,February,March,April,May,June,July,August,September,October,November,December', 'yanvar,fevral,mart,aprel,may,iyun,iyul,avgust,sentabr,oktabr,noyabr,dekabr').split(',');
  const mon = m => MON()[+String(m).slice(5, 7) - 1] || '';
  async function leagueView() {
    const A = document.getElementById('app'), my = ++seq; A.innerHTML = skel(3);
    const [d] = await Promise.all([getMe(6e4), art().catch(() => { })]);
    if (cv() !== 'leaders' || my !== seq) return true;
    if (!d) { if (off) return false; A.innerHTML = `<div class="rkw"><h1>${T('Leagues', 'Ligalar')}</h1><div class="card rkemp"><p>${T('Did not load. Check the internet.', 'Yuklanmadi. Internetni tekshiring.')}</p><button class="pri" data-go="leaders" data-id="league">${T('Try again', 'Qayta urinish')}</button></div></div>`; return true }
    const s = d.season, l = Math.max(0, Math.min(5, +s.l || 0)), nx = LG[l + 1], P = +s.p || 0, em = (n, z) => window.RANKART ? RANKART.league(n, z) : I('shield');
    const base = P >= LG[l][1] ? LG[l][1] : 0;
    A.innerHTML = `<div class="rkw"><button type="button" class="rkbk" data-go="leaders">← ${T('Ranking', 'Reyting')}</button><h1>${T('Leagues', 'Ligalar')}</h1>
      <div class="card rklg l${l}"><span class="rkc">${T(`${mon(s.m)} season · ${+s.days || 0} day${s.days > 1 ? 's' : ''} left`, `${mon(s.m)[0].toUpperCase() + mon(s.m).slice(1)} mavsumi · ${+s.days || 0} kun qoldi`)}</span><div class="rkem">${em(l, 122)}</div><b class="rkln">${LG[l][0]} ${T('league', 'liga')}</b>
        ${nx ? `<p class="note">${T(`${nf(nx[1] - P)} points to ${nx[0]}`, `${nx[0]} ligasigacha ${nf(nx[1] - P)} ball`)}</p>${bar((P - base) / (nx[1] - base) * 100)}<div class="rkbt"><small>${nf(P)}</small><small>${nf(nx[1])} ${T('points', 'ball')}</small></div>` : `<p class="note">${T('The highest league. Bravo!', 'Eng yuqori liga. Barakalla!')} ${nf(P)} ${T('points', 'ball')}</p>`}</div>
      <h2>${T('Your road', 'Yoʻlingiz')}</h2><div class="card rkroad">${LG.map((x, i) => `<div class="${i === l ? 'on' : i > l ? 'no' : ''}">${em(i, 60)}<b>${x[0]}</b><small>${i < l ? T('Passed', 'Oʻtildi') : i === l ? T('You are here', 'Siz shu yerda') : nf(x[1]) + ' ' + T('points', 'ball')}</small></div>`).join('')}</div>
      <div class="card rkend"><b>${T('When the season ends', 'Mavsum tugaganda')}</b>${[['award', T(`The ${LG[l][0]} emblem stays in your profile for ever`, `${LG[l][0]} belgisi profilingizda abadiy qoladi`)], ['trending-up', T('The new season starts one league lower', 'Yangi mavsum bir pogʻona pastdan boshlanadi')], ['calendar-days', T('A season is one calendar month. Only the points of that month count', 'Mavsum bir oy davom etadi. Faqat shu oydagi ballar hisoblanadi')]].map(x => `<p>${I(x[0])}<span>${x[1]}</span></p>`).join('')}</div>
      ${(d.old || []).length ? `<h2>${T('Past seasons', 'Oʻtgan mavsumlar')}</h2><div class="card rkold">${d.old.slice(0, 12).map(o => `<div>${em(Math.max(0, Math.min(5, +o.l || 0)), 44)}<small>${mon(o.m)}</small></div>`).join('')}</div>` : ''}</div>`;
    return true;
  }

  /* ---------- profile ---------- */
  const prog = t => t.a != null && t.c >= t.n ? T(`average ${+t.a || 0}%`, `oʻrtacha ${+t.a || 0}%`) : `${nf(Math.min(t.c, t.n))} / ${nf(t.n)}`;
  const pc = t => t.a != null && t.c >= t.n ? t.a / 80 * 100 : t.c / t.n * 100;
  function order(d) {
    const X = d.titles, r = id => { const t = X[id] || { c: 0, n: 1 }; return id === d.t ? 1e6 : t.ok ? 1e5 + TT[id][1] * 10 : soon(id) ? -2 : SECRET[id] ? -1 : Math.min(99, pc(t)) };
    return Object.keys(TT).sort((a, b) => r(b) - r(a));
  }
  function tile(id, d) {
    const t = d.titles[id] || { c: 0, n: 1 }, st = z => window.RANKART ? RANKART.st(id, z) : `<span class="rkst">${I('award')}</span>`;
    if (!t.ok && (SECRET[id] || soon(id))) return `<div class="rktl off q"><span class="rkq">?</span><b>${soon(id) ? T('Coming soon', 'Tez kunda') : T('Secret title', 'Maxfiy titul')}</b><small>${soon(id) ? T('With friends', 'Doʻstlar bilan') : T('Find it yourself', 'Topib koʻring')}</small></div>`;
    return `<button type="button" class="rktl${t.ok ? '' : ' off'}${id === d.t ? ' sel' : ''}" data-rkt="${id}">${st(54)}<b>${E(TT[id][0])}</b>${id === d.t ? `<small class="g">${T('Worn now', 'Tanlangan')}</small>` : t.ok ? `<small class="g">${T('Earned', 'Olindi')}</small>` : `<small>${prog(t)}</small>${bar(pc(t))}`}</button>`;
  }
  let all = false;
  function card(d) {
    const m = me(), x = Math.max(+d.x || 0, myXp()), n = LV(x), a = LXP(n), b = LXP(n + 1), tr = TT[d.t] ? TT[d.t][1] : 0, l = Math.max(0, Math.min(5, +d.season.l || 0)), O = order(d), got = Object.values(d.titles).filter(t => t.ok).length;
    const img = window.prepAvaUrl ? prepAvaUrl(m) : '', streak = window.prepStreak ? prepStreak().n : 0;
    return `<div class="card rkpr"><button type="button" class="rkph" data-ava aria-label="${img ? T('Change profile photo', 'Profil rasmini almashtirish') : T('Add a profile photo', 'Profil rasmini qoʻyish')}">${window.RANKART ? RANKART.ava(d.nm, tr, 92, 0, img) : av({ nm: d.nm, t: d.t, x }, 84)}<i>${I('pencil')}</i></button>
        <div class="rkpn">${nm(d.nm, d.t)}</div>
        <div class="rkplv"><span><b>Level ${n}</b><small>${T(`${nf(b - x)} XP to ${n + 1}`, `${n + 1} gacha ${nf(b - x)} XP`)}</small></span>${bar((x - a) / (b - a) * 100)}</div>
        <div class="rkcs"><button type="button" class="rkc" data-go="leaders" data-id="league">${window.RANKART ? RANKART.league(l, 19) : I('shield')}${LG[l][0]}</button><button type="button" class="rkc" data-go="leaders">${d.wn ? place(d.wn) : T('Ranking', 'Reyting')}</button>${d.s ? `<span class="rkc">${sec(d.s)}</span>` : ''}</div>
        <div class="rk2"><button type="button" class="sm" id="rkPick">${I('repeat')}${T('Change title', 'Titul tanlash')}</button><button type="button" class="sm" id="rkShare">${I('send')}${T('Share', 'Ulashish')}</button></div></div>
      <div class="rk3">${[[streak, T('days in a row', 'kun ketma-ket')], [nf(d.total), T('points in total', 'jami ball')], [nf(d.tests), T('tests', 'ta test')]].map(y => `<div class="rktl"><b>${y[0]}</b><small>${y[1]}</small></div>`).join('')}</div>
      ${(d.old || []).length ? `<div class="card rkold">${d.old.slice(0, 6).map(o => `<div>${window.RANKART ? RANKART.league(Math.max(0, Math.min(5, +o.l || 0)), 38) : ''}<small>${mon(o.m)}</small></div>`).join('')}</div>` : ''}
      <h2 class="rkh2">${T('My titles', 'Titullarim')} <small>${T(`${got} of 24`, `24 tadan ${got} tasi`)}</small></h2>
      <div class="rk3" id="rkTs">${(all ? O : O.slice(0, 9)).map(id => tile(id, d)).join('')}</div>
      ${all ? '' : `<button type="button" class="rkmore" id="rkAll">${T('Show all 24', '24 tasini ham koʻrish')}</button>`}
      <label class="card rkhd"><span><b>${T('Show that I am online', 'Onlayn ekanim koʻrinsin')}</b><small>${T('The green dot next to your name', 'Ismingiz yonidagi yashil nuqta')}</small></span><input type="checkbox" id="rkOn"${d.hide ? '' : ' checked'}></label>`;
  }
  function paint() {
    const h = $q('#rkProf'); if (!h || cv() !== 'account' || !D) return;
    h.innerHTML = card(D); h.classList.add('on');
    const w = h.parentElement; w.classList.add('rkin'); /* hides the old header; its log-out button moves to the end of the page */
    const lo = w.querySelector('#logout'), pl = w.querySelector('.pavl'); if (lo && !w.querySelector('.rkft')) { const f = document.createElement('div'); f.className = 'rkft'; const ph = me().phone; if (ph) f.innerHTML = `<span class="note">+${E(ph)}</span>`; if (pl) f.appendChild(pl); f.appendChild(lo); w.appendChild(f) }
    const a = h.querySelector('#rkAll'); if (a) a.onclick = () => { all = true; paint() };
    h.querySelector('#rkPick').onclick = picker; h.querySelector('#rkShare').onclick = () => share(D.t);
    h.querySelectorAll('[data-rkt]').forEach(b => b.onclick = () => info(b.dataset.rkt));
    h.querySelector('#rkOn').onchange = e => { const c = e.target, v = c.checked; c.disabled = true; save({ hide: !v }).catch(e => { c.checked = !v; alertBox(T('Not saved. ', 'Saqlanmadi. ') + errT(e)) }).finally(() => { c.disabled = false }) };
  }
  window.rankProfile = async function () { /* called by accountView after it has drawn the old profile */
    if (!me() || !on() || off) return; all = false;
    if (load()) { await art().catch(() => { }); paint() }
    const d = await Promise.all([getMe(0), art().catch(() => { })]).then(x => x[0]);
    if (d && cv() === 'account') { paint(); news(true) }
  };

  /* ---------- sheets ---------- */
  let back = null;
  function shut() { const o = $q('.rkov'); if (!o) return; o.remove(); document.removeEventListener('keydown', key); if (back && back.isConnected) back.focus(); back = null }
  function key(e) {
    if (e.key === 'Escape') return shut(); if (e.key !== 'Tab') return;
    const F = [...document.querySelectorAll('.rkov button,.rkov input')]; if (!F.length) return; const i = F.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); F[F.length - 1].focus() } else if (!e.shiftKey && (i < 0 || i === F.length - 1)) { e.preventDefault(); F[0].focus() }
  }
  function open(html, cls, label) {
    const a = document.activeElement, f = a && a.closest && a.closest('.rkov') ? back : a; shut(); back = f; /* a second sheet gives the focus back to the page */
    const o = document.createElement('div'); o.className = 'rkov ' + (cls || ''); o.innerHTML = `<div class="rkbx" role="dialog" aria-modal="true" aria-label="${E(label)}">${html}</div>`;
    document.body.appendChild(o); o.onclick = e => { if (e.target === o || e.target.closest('[data-rkx]')) shut() }; document.addEventListener('keydown', key);
    const b = o.querySelector('.pri,button'); if (b) b.focus({ preventScroll: true }); return o;
  }
  if (window.onRoute) onRoute(shut);
  async function wear(id, btn) {
    if (btn) btn.disabled = true;
    try { await save({ title: id }); shut(); if (window.prepTap) prepTap('xp'); paint(); hero(); for (const k in cache) delete cache[k] }
    catch (e) { if (btn) btn.disabled = false; alertBox(/not earned/.test(e.message) ? T('This title is not yours yet.', 'Bu titul hali sizniki emas.') : T('Not saved. ', 'Saqlanmadi. ') + errT(e)) }
  }
  function info(id) {
    const t = D.titles[id], X = TT[id], held = t.w; if (!X) return;
    const o = open(`<div class="rkbig">${window.RANKART ? RANKART.st(id, 120) : ''}</div><div class="rkpn">${tit(id)}</div><p class="rkmn">${LANG() === 'uz' ? E(X[3]) : ''}</p><p class="rkho">${T(X[4], X[5])}</p>
      ${t.ok ? '' : `<div class="rkbt"><small>${prog(t)}</small></div>${bar(pc(t))}`}
      ${id === D.t ? `<p class="note">${T('This title is next to your name now.', 'Bu titul hozir ismingiz yonida turibdi.')}</p>` : held ? `<button type="button" class="pri big" id="rkW">${T('Wear this title', 'Shu titulni taqish')}</button>` : t.ok ? `<p class="note">${T('Win it again to wear it.', 'Taqish uchun uni qayta yutib oling.')}</p>` : ''}
      <button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', X[0]);
    const w = o.querySelector('#rkW'); if (w) w.onclick = () => wear(id, w);
  }
  function picker() {
    const L = Object.keys(TT).filter(id => D.titles[id] && D.titles[id].w).sort((a, b) => TT[b][1] - TT[a][1]), cur = D.pick;
    const r = (v, h, on) => `<button type="button" class="rkop${on ? ' on' : ''}" data-v="${v}" aria-pressed="${on}"><i></i>${h}</button>`;
    const o = open(`<h2>${T('Choose a title', 'Titul tanlang')}</h2><p class="note">${T('It stands next to your name in the ranking.', 'U reytingda ismingiz yonida turadi.')}</p><div class="rkops">
      ${r('*', `<span>${T('Always my best title', 'Doim eng kuchli titulim')}</span>`, cur == null)}${L.map(id => r(id, tit(id), cur === id)).join('')}${r('', `<span>${T('No title', 'Titulsiz')}</span>`, cur === '')}</div>
      ${L.length ? '' : `<p class="note">${T('Finish your first test and get the first title.', 'Birinchi testni tugating va birinchi titulni oling.')}</p>`}<button type="button" class="big" data-rkx>${T('Close', 'Yopish')}</button>`, 'sh', T('Choose a title', 'Titul tanlang'));
    o.querySelectorAll('.rkop').forEach(b => b.onclick = () => wear(b.dataset.v === '*' ? null : b.dataset.v, b));
  }
  function share(id) {
    const u = location.origin + location.pathname.replace(/[^/]*$/, '') + '?src=share', X = TT[id], lv = LV(Math.max(+D.x || 0, myXp()));
    const t = X ? T(`I am "${X[0]}" on CEFRprep: Level ${lv}, ${LG[+D.season.l || 0][0]} league. Can you beat me?`, `CEFRprepda mening titulim «${X[0]}»: Level ${lv}, ${LG[+D.season.l || 0][0]} liga. Meni quvib oʻta olasizmi?`)
      : T(`I am Level ${lv} on CEFRprep. Can you beat me?`, `CEFRprepda Level ${lv} ga chiqdim. Meni quvib oʻta olasizmi?`);
    if (window.prepEv) prepEv('rk_share');
    const w = window.Telegram && Telegram.WebApp, tl = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t);
    try { if (w && w.initData && w.openTelegramLink) return w.openTelegramLink(tl) } catch (e) { }
    if (navigator.share) return navigator.share({ title: 'CEFRprep', text: t, url: u }).catch(() => { });
    window.open(tl, '_blank', 'noopener');
  }

  /* ---------- "Yangi titul" window ---------- */
  let shown = false;
  const busyNow = () => !!(window.prepInTest && prepInTest() || window.prepQuiet && prepQuiet() || window.popFirstDay && popFirstDay()); /* a test, sign-up steps, the first day */
  async function news(asked) { /* asked = the student opened the ranking / profile; on home it is an automatic pop-up (popGate) */
    if (shown || !D || !(D.new || []).length || busyNow() || $q('.rkov')) return;
    const N = D.new.filter(x => TT[x]); if (!N.length) return;
    if (!asked && window.popGate && !popGate('game')) return;
    const v = cv(); shown = true; await art().catch(() => { });
    if (cv() !== v || !me() || busyNow()) { shown = false; return }
    const id = N[0], X = TT[id], held = D.titles[id] && D.titles[id].w, more = N.slice(1);
    const rays = Array.from({ length: 14 }, (_, i) => { const p = a => `${(195 + 420 * Math.cos(a)).toFixed(0)} ${(235 + 420 * Math.sin(a)).toFixed(0)}`, a = i * Math.PI / 7; return `<path d="M195 235L${p(a)}L${p(a + .2)}Z"/>` }).join('');
    const o = open(`<svg class="rkray" viewBox="0 0 390 470" aria-hidden="true">${rays}</svg><p class="rkey">${T('NEW TITLE', 'YANGI TITUL')}</p><div class="rkbig">${window.RANKART ? RANKART.st(id, 180) : ''}</div><div class="rkpn">${nm(D.nm, id)}</div>${LANG() === 'uz' ? `<p class="rkmn">${E(X[3])}</p>` : ''}<p class="rkho">${T(X[4], X[5])}</p>
      ${more.length ? `<p class="rkmo">${T(`And ${more.length} more:`, `Yana ${more.length} ta:`)} ${more.slice(0, 6).map(x => E(TT[x][0])).join(', ')}${more.length > 6 ? '…' : ''}</p>` : ''}
      ${held && D.t !== id ? `<button type="button" class="pri big" id="rkW">${T('Put it next to my name', 'Ismim yoniga qoʻyish')}</button>` : `<button type="button" class="pri big" data-rkx>${T('Great', 'Zoʻr')}</button>`}<button type="button" class="big gh" id="rkS">${I('send')}${T('Share', 'Ulashish')}</button>${held && D.t !== id ? `<button type="button" class="rkcl" data-rkx>${T('Later', 'Keyinroq')}</button>` : ''}`, 'win', T('New title', 'Yangi titul'));
    if (window.prepTap) prepTap('badge');
    save({ seen: N }).then(() => { if (D) D.new = [] }).catch(() => { });
    const w = o.querySelector('#rkW'); if (w) w.onclick = () => wear(id, w);
    o.querySelector('#rkS').onclick = () => share(id);
  }

  /* for brand/friends.js (loaded later) */
  Object.assign(window.RANK, { av, nm, tit, open, shut, E, nf, lv: lvOf, chat: () => { const d = me() && load(); return !!(d && d.ch) }, seenFriends: n => { if (D && D.fn != null) { D.fn = n; try { sessionStorage.setItem(KEY, JSON.stringify(D)) } catch (e) { } } } });

  /* ---------- home ---------- */
  function hero() {
    if (cv() !== 'home' || !me() || !D) return;
    const h = $q('.pdh h1'); if (h) { let e = $q('#rkHero'); if (!e) { e = document.createElement('button'); e.id = 'rkHero'; e.type = 'button'; e.dataset.go = 'account'; h.insertAdjacentElement('afterend', e) } e.innerHTML = `<span>Level ${LV(Math.max(+D.x || 0, myXp()))}</span>${tit(D.t)}`;
      /* a friend's request, call or squad invitation, or the friend link the student came with */
      let f = $q('#frHint'), c = null; try { c = localStorage.getItem('mls_frc') } catch (x) { }
      if (D.fn > 0 || c && D.fn != null) { if (!f) { f = document.createElement('button'); f.id = 'frHint'; f.type = 'button'; f.dataset.go = 'friends'; e.insertAdjacentElement('afterend', f) } f.innerHTML = I('users') + (D.fn > 0 ? T(`Friends: ${nf(D.fn)} new`, `Doʻstlar: ${nf(D.fn)} ta yangilik`) : T('A friend is waiting for you', 'Doʻstingiz sizni kutyapti')) } else if (f) f.remove();
    }
    const s = $q('.pd4s'); if (s) {
      let b = $q('#rkTile'); if (!b) { b = document.createElement('button'); b.id = 'rkTile'; b.type = 'button'; b.className = 'pdm pdm-rk'; b.dataset.go = 'leaders'; s.appendChild(b) }
      const n = +D.wn; b.innerHTML = `<span class="pdi">${I('medal')}</span><span class="pdmb"><b class="pdmv">${n ? T('#' + nf(n), `${nf(n)}<small>-oʻrin</small>`) : '—'}</b><small><span class="pdl">${T('Ranking', 'Reyting')}</span><span class="pdd">${n ? nf(D.wp) + ' ' + T('points', 'ball') : T('finish one part', 'bitta part ishlang')}</span></small></span>`;
    }
  }
  const home = () => { if (cv() !== 'home' || !me()) return; if (load()) hero(); getMe(6e4).then(d => { if (d) { hero(); news(false) } }) };
  if (window.onRoute) onRoute(() => setTimeout(home, 60), true);
  addEventListener('load', () => setTimeout(home, 1200));
})();
