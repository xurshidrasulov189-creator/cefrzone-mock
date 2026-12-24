/* CEFRprep — weekly free mock + trust numbers (2026-12-13, "take the platform to the next level").
   1. Every Monday (Tashkent) one Premium Reading test and one Premium Listening test open free for every
      logged-in student for 7 days. The server picks them (week_mock() in tools/weekly_mock.sql) and also
      lets reading_key / listening_key hand out those two keys. window.WEEK = { w, r, l, ends }.
   2. "Hafta mocki" card: landing (logged out), dashboard, Reading and Listening hubs. Countdown to Monday.
   3. View 'weekly': ranking of this week's mock (the first full mock of the week per student, top 20 + my place).
   4. Landing trust block: real counts from public_stats() (shown only when the numbers are meaningful).
   If the SQL is not run yet every RPC fails quietly and nothing new is shown. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const $q = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  function ev(name) {
    try {
      if (window.prepTrack) return prepTrack('w_' + name);
      if (!on()) return; const d = localStorage.getItem('mls_dev'); if (!d) return; const me = ME();
      rpc('track', { p_dev: d, p_view: ('w_' + name).slice(0, 30), p_src: localStorage.getItem('mls_src') || 'direct', p_mob: /Mobi|Android|iPhone/i.test(navigator.userAgent), p_sid: me && me.sid || null }).catch(() => { });
    } catch (e) { }
  }

  /* ---------- 1. this week's tests ---------- */
  let pend = null, badAt = 0; /* badAt: the server did not answer (not "there is no mock"): asked again after a minute or by "Try again" */
  window.WEEK = null;
  try { const c = JSON.parse(sessionStorage.getItem('mls_week') || 'null'); if (c && c.ends && Date.parse(c.ends) > Date.now()) window.WEEK = c } catch (e) { }
  window.weekLoad = function (force) {
    if (window.WEEK && (!WEEK.ends || Date.parse(WEEK.ends) > Date.now())) return Promise.resolve(WEEK);
    if (!on()) return Promise.resolve(window.WEEK = {});
    if (!force && badAt && Date.now() - badAt < 6e4) return Promise.resolve({});
    return pend || (pend = within(rpc('week_mock', {}), 5000).then(w => {
      badAt = 0; window.WEEK = w && w.ends ? w : {};
      if (WEEK.ends) try { sessionStorage.setItem('mls_week', JSON.stringify(WEEK)) } catch (e) { }
      return WEEK;
    }).catch(() => { badAt = Date.now(); return {} }).finally(() => { pend = null }));
  };
  const has = () => !!(window.WEEK && (WEEK.r || WEEK.l) && WEEK.ends && Date.parse(WEEK.ends) > Date.now());
  function left() {
    const ms = Math.max(0, Date.parse(WEEK.ends) - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
    return d ? T(`${d} d ${h} h left`, `${d} kun ${h} soat qoldi`) : T(`${h} h left`, `${h} soat qoldi`);
  }
  const prem = () => { try { return !!(typeof RD !== 'undefined' && RD.me && RD.me.premium) } catch (e) { return false } };

  /* ---------- 2. the card ---------- */
  function card(where, mine) {
    if (!has()) return '';
    const me = ME(), R = WEEK.r, L = WEEK.l;
    const rk = k => mine && mine[k] && mine[k].me ? `<em class="wmme">${I('trophy')}${T(`#${mine[k].me.rk} · ${mine[k].me.c}/${mine[k].me.n}`, `${mine[k].me.rk}-oʻrin · ${mine[k].me.c}/${mine[k].me.n}`)}</em>` : '';
    const btn = (k, n, ic, name, view) => n ? `<button class="wmb" data-go="${me ? view : 'account'}" data-id="${me ? n + '|mock' : ''}" data-wk="${k}">${I(ic)}<span><b>${name} · Test ${n}</b><small>${k === 'r' ? T('5 parts · 60 min', '5 part · 60 daq') : T('6 parts · ~35 min', '6 part · ~35 daq')}</small>${rk(k)}</span>${I('arrow-right')}</button>` : '';
    const sub = prem() ? T('This week\'s common mock. Compare your score with everyone in the ranking.', 'Shu haftaning umumiy mocki. Natijangizni reytingda hamma bilan solishtiring.')
      : T('Every Monday one full Reading and one full Listening mock open free for everyone. Do them before they close and see your place in the ranking.', 'Har dushanba bitta toʻliq Reading va bitta toʻliq Listening mock hammaga bepul ochiladi. Yopilishidan oldin ishlang va reytingdagi oʻrningizni koʻring.');
    return `<section class="card wmc" id="wmCard" data-w="${where}"><div class="wmh"><span class="wmi">${I('calendar-days')}</span><div><span class="wmt">${T('Mock of the week', 'Hafta mocki')}${prem() ? '' : ` <span class="wmf">${T('free', 'bepul')}</span>`}</span><span class="wml">${I('hourglass')}${left()}</span></div></div>
      <p class="note">${sub}</p>
      <div class="wmbs">${btn('r', R, 'book-open', 'Reading', 'rtest')}${btn('l', L, 'headphones', 'Listening', 'ltest')}</div>
      <div class="wmft">${me ? `<button class="sm" data-go="weekly">${I('trophy')}${T('Ranking', 'Reyting')} ${I('arrow-right')}</button>` : `<span class="note">${I('log-in')}${T('Sign up free to save your score and enter the ranking.', 'Natija saqlanishi va reytingga kirish uchun bepul roʻyxatdan oʻting.')}</span>`}</div></section>`;
  }
  async function mine() {
    const me = ME(); if (!me || !on()) return null;
    const o = {};
    await Promise.all(['r', 'l'].map(k => within(rpc('week_board', { p_kind: k, p_sid: me.sid, p_pin: me.pin }), 5000).then(b => { o[k] = b }).catch(() => { })));
    return o;
  }
  function bind(c) {
    if (!c) return;
    ev('card_' + c.dataset.w);
    c.querySelectorAll('[data-wk]').forEach(b => b.addEventListener('click', () => ev('go_' + b.dataset.wk), true));
  }
  /* simplified home (2026-12-15): one compact tile (#pdWeek, brand/prep.js) → the weekly page (start buttons + ranking) */
  function tile(m) {
    const rk = m && ['r', 'l'].map(k => m[k] && m[k].me).filter(Boolean).sort((a, b) => a.rk - b.rk)[0];
    const ms = Math.max(0, Date.parse(WEEK.ends) - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
    const v = rk ? `${rk.rk}<small>-${T('place', 'oʻrin')}</small>` : d ? `${d}<small> ${T(d === 1 ? 'day' : 'days', 'kun')}</small>` : `${h}<small> ${T('h', 'soat')}</small>`;
    const sub = rk ? `${rk.c}/${rk.n} · ${T('ranking', 'reyting')}` : prem() ? T('left · ranking', 'qoldi · reyting') : T('left · free', 'qoldi · bepul');
    return `<button type="button" class="pdm pdm-wk" id="pdWeek" data-go="weekly" data-id="${WEEK.r ? 'r' : 'l'}" data-w="dash"><span class="pdi">${I('trophy')}</span><span class="pdmb"><b class="pdmv">${v}</b><small><span class="pdl">${T('Weekly mock', 'Hafta mocki')}</span><span class="pdd">${sub}</span></small></span></button>`;
  }
  async function dash() {
    await weekLoad(); if (!has() || cv() !== 'home' || !ME()) return;
    if (window.prepRedoNext) try { prepRedoNext() } catch (e) { }
    const ph = $q('#pdWeek'); if (!ph || !ph.hidden) return;
    ph.outerHTML = tile(null); ev('card_dash');
    const m = await mine(); const c = $q('#pdWeek');
    if (m && c && (m.r && m.r.me || m.l && m.l.me)) c.outerHTML = tile(m);
  }
  const pe = window.prepExtra;
  window.prepExtra = function (where) {
    if (pe) try { pe.apply(this, arguments) } catch (e) { console.warn(e) }
    if (where === 'dashboard') setTimeout(() => dash().catch(e => console.warn('week dash', e)), 0);
  };
  /* Reading / Listening hubs print weekHub() themselves (needs WEEK, which rdState already loaded) */
  window.weekHub = () => card('hub');

  /* ---------- 4. landing: trust numbers + week card ---------- */
  const fl = n => n >= 1000 ? Math.floor(n / 100) * 100 : n >= 100 ? Math.floor(n / 10) * 10 : n;
  const fmt = n => String(fl(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  let stats = null;
  async function landingAdd() {
    if (ME() || cv() !== 'home') return;
    const ph = $q('.ph'); if (!ph || $q('#wmTrust')) return;
    const C = window.COUNTS || {};
    const fixed = [['shield-check', T('Real exam format', 'Haqiqiy imtihon formati'), T('Parts, timing and question types as in the Multilevel exam', 'Part, vaqt va savol turlari Multilevel imtihonidagidek')],
      ['languages', T('Explained in Uzbek', 'Oʻzbekcha izohlar'), T('Every wrong answer explained in Uzbek', 'Har bir xato javob oʻzbekcha tushuntiriladi')],
      ['file-text', T('Open rules', 'Ochiq qoidalar'), `<a href="oferta.html">${T('Offer', 'Oferta')}</a> · <a href="maxfiylik.html">${T('Privacy', 'Maxfiylik')}</a>`],
      /* support + how paying works (2026-12-14 trust fix): the same Telegram contact as the Yordam page; no numbers */
      ['send', T('Help and payment', 'Yordam va toʻlov'), T(`Questions: <a href="https://t.me/xurshidvdv" target="_blank" rel="noopener">Telegram @xurshidvdv</a>. Premium: you transfer to a card, send the receipt, and Premium opens within 2 minutes.`, `Savol boʻlsa: <a href="https://t.me/xurshidvdv" target="_blank" rel="noopener">Telegram @xurshidvdv</a>. Premium: kartaga oʻtkazasiz, chekni yuborasiz, Premium 2 daqiqa ichida ochiladi.`)]];
    /* 2026-12-20: the live numbers sit under the big "CEFRprep" wordmark (#pwm, brand/proof.js) when the landing has it */
    const pwm = $q('#pwm');
    (pwm || ph).insertAdjacentHTML('afterend', `<section class="ls wmtr" id="wmTrust">${pwm ? '' : '<div class="wmn" id="wmNums" hidden></div>'}<div class="wmfx">${fixed.map(([ic, b, s]) => `<div>${I(ic)}<span><b>${b}</b><small>${s}</small></span></div>`).join('')}</div><div id="wmLand"></div></section>`);
    if (pwm) $q('#pwmN').innerHTML = '<div class="wmn" id="wmNums" hidden></div>';
    const nums = $q('#wmNums');
    try { stats = stats || (on() ? await within(rpc('public_stats', {}), 5000) : null) } catch (e) { stats = null }
    if (stats && stats.students >= 30 && nums && document.contains(nums)) {
      const N = [[stats.students, T('students signed up', 'oʻquvchi roʻyxatdan oʻtgan'), 'users'], [stats.tests, T('tests done', 'test ishlangan'), 'circle-check'], [stats.checks, T('Writing checks', 'Writing tekshirilgan'), 'pen-line'], [stats.week, T('practised this week', 'shu hafta mashq qildi'), 'flame']].filter(x => x[0] >= 10);
      nums.innerHTML = N.map(([n, l, ic]) => `<div>${I(ic)}<b>${fmt(n)}${n >= 100 ? '+' : ''}</b><span>${l}</span></div>`).join('') + `<small class="note">${T('Live numbers from the platform', 'Platformadagi jonli raqamlar')}</small>`;
      nums.hidden = !N.length; const pl = $q('#pwmL'); if (pl) pl.hidden = !N.length;
    }
    await weekLoad(); const w = $q('#wmLand');
    if (w && has()) { w.innerHTML = card('land'); bind($q('#wmCard')) }
  }
  window.prepLandingAfter = () => setTimeout(() => landingAdd().catch(e => console.warn('week land', e)), 0);

  /* ---------- 3. ranking view ---------- */
  window.RV = window.RV || {};
  RV.weekly = async function (arg) {
    const k = arg === 'l' ? 'l' : 'r';
    app.innerHTML = `<div class="xw wmv"><div class="xhd"><span class="xhi">${I('trophy')}</span><div><h1>${T('Mock of the week: ranking', 'Hafta mocki reytingi')}</h1><p class="note" id="wmSub"></p></div></div>
      <div class="wmtab" role="tablist"><button role="tab" aria-selected="${k === 'r'}" data-go="weekly" data-id="r">${I('book-open')}Reading</button><button role="tab" aria-selected="${k === 'l'}" data-go="weekly" data-id="l">${I('headphones')}Listening</button></div>
      <div id="wmB">${typeof skel === 'function' ? skel(3) : ''}</div></div>`;
    await weekLoad(true);
    const box = $q('#wmB'), sub = $q('#wmSub'); if (!box || cv() !== 'weekly') return;
    const bad = t => { box.innerHTML = `<div class="card" role="alert"><h2 style="margin:0 0 6px;font-size:18px">${t}</h2><p class="note" style="margin:0 0 12px">${T('Check your internet and try again.', 'Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" data-go="weekly" data-id="${k}">${T('Try again', 'Qayta urinish')}</button></div>` };
    if (!has() && badAt) return bad(T('The weekly mock did not load', 'Hafta mocki yuklanmadi'));
    if (!has()) { box.innerHTML = `<div class="card"><p class="note">${T('The weekly mock is not available right now. Try again later.', 'Hafta mocki hozircha mavjud emas. Keyinroq urinib koʻring.')}</p></div>`; return }
    sub.textContent = left();
    const me = ME(); let b;
    try { b = await within(rpc('week_board', me ? { p_kind: k, p_sid: me.sid, p_pin: me.pin } : { p_kind: k }), 8000); if (!b || typeof b !== 'object') throw new Error('empty') } catch (e) { if (cv() === 'weekly' && document.contains(box)) bad(T('The ranking did not load', 'Reyting yuklanmadi')); return }
    if (cv() !== 'weekly') return;
    sub.textContent = (b.first ? T('Your first full mock of the week counts', 'Haftadagi birinchi toʻliq mock natijasi hisoblanadi') : T('Best full-mock score this week', 'Shu haftadagi eng yaxshi toʻliq mock natijasi')) + ' · ' + left();
    const n = k === 'r' ? WEEK.r : WEEK.l, view = k === 'r' ? 'rtest' : 'ltest';
    const go1 = `<button class="pri" data-go="${me ? view : 'account'}" data-id="${me ? n + '|mock' : ''}">${I(k === 'r' ? 'book-open' : 'headphones')}${b.me ? T('Try again', 'Yana ishlash') : T('Do the mock', 'Mockni ishlash')} · Test ${n}</button>`;
    const medal = r => r <= 3 ? `<span class="wmm wmm${r}">${r}</span>` : `<span class="wmm">${r}</span>`;
    const rows = (b.top || []).map(x => `<li class="${x.me ? 'me' : ''}">${medal(x.rk)}<b>${esc(x.name)}${x.me ? ` <small>(${T('you', 'siz')})</small>` : ''}</b><span>${x.c}<small>/${x.n}</small></span></li>`).join('');
    box.innerHTML = `<div class="card wmme2">${b.me ? `<div><small>${T('Your place', 'Sizning oʻrningiz')}</small><b>${b.me.rk}<small> / ${b.count}</small></b><span class="note">${b.me.c}/${b.me.n} ${T('correct', 'toʻgʻri')}</span></div>` : `<div><b class="wmq">${T('You are not in the ranking yet', 'Siz hali reytingda yoʻqsiz')}</b><span class="note">${T('Finish the full mock (all parts) to enter.', 'Kirish uchun toʻliq mockni (hamma partlarni) yakunlang.')}</span></div>`}${go1}</div>
      ${rows ? `<ol class="card wml2">${rows}</ol>` : `<div class="card"><p class="note">${T('Nobody has finished this mock yet this week. Be the first!', 'Bu hafta hali hech kim bu mockni yakunlamagan. Birinchi boʻling!')}</p></div>`}
      <p class="note" style="margin-top:12px">${I('shield-check')} ${T('Only the first name and the first letter of the surname are shown.', 'Faqat ism va familiyaning birinchi harfi koʻrsatiladi.')} ${b.first ? T('Only the first full mock of the week counts, because the answers are open after it; a tie goes to the faster one.', 'Faqat haftadagi birinchi toʻliq mock hisoblanadi, chunki undan keyin javoblar ochiladi; teng boʻlsa tezroq ishlagan yuqorida.') : T('One best result per student; a tie goes to the faster one.', 'Har bir oʻquvchidan eng yaxshi bitta natija; teng boʻlsa tezroq ishlagan yuqorida.')}</p>`;
    ev('board_' + k);
  };

  const st = document.createElement('style');
  st.textContent = `.wmc{position:relative;margin:16px 0;padding:18px;border:1.5px solid var(--acc,#3ddc97);background:linear-gradient(135deg,var(--card,#fff) 60%,rgba(61,220,151,.10))}
.wmh{display:flex;gap:12px;align-items:center}.wmi{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(61,220,151,.16);color:#0b8a5a}.wmi svg{width:22px;height:22px}
.wmh>div{display:flex;flex-direction:column;gap:2px;min-width:0}.wmt{font-weight:800;font-size:18px;display:flex;align-items:center;gap:8px}.wmf{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;padding:2px 8px;border-radius:99px;background:#0b8a5a;color:#fff}
.wml{display:flex;align-items:center;gap:5px;font-size:14px;font-weight:700;color:var(--amb-d,#a35f00)}.wml svg{width:15px;height:15px}
.wmc>.note{margin:10px 0 12px;font-size:15px;line-height:1.5}
.wmbs{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:620px){.wmbs{grid-template-columns:1fr}}
.wmb{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:10px 14px;border-radius:14px;text-align:left;background:var(--soft);border:1px solid var(--line)}.wmb>svg:first-child{flex:none;width:22px;height:22px;color:#0b8a5a}.wmb>svg:last-child{flex:none;width:18px;height:18px;color:var(--mut)}
.wmb span{flex:1;display:flex;flex-direction:column;min-width:0}.wmb b{font-size:15px}.wmb small{font-size:13px;color:var(--mut)}
.wmme{align-self:flex-start;margin-top:5px;display:flex;align-items:center;gap:4px;font-style:normal;font-size:13px;font-weight:800;white-space:nowrap;padding:3px 8px;border-radius:99px;background:var(--amb-s,#fff4df);color:var(--amb-d,#a35f00)}.wmme svg{width:14px;height:14px}
.wmft{margin-top:12px;display:flex;justify-content:flex-end}.wmft .note{display:flex;gap:6px;align-items:center;font-size:14px;margin:0}.wmft .note svg{flex:none;width:16px;height:16px}
.pill.wmp{background:#0b8a5a;color:#fff}
.wmtr{padding-top:28px!important;padding-bottom:8px!important}.wmtr .wmc{margin:18px auto 0;max-width:880px}
.wmn{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;max-width:880px;margin:0 auto 14px}.wmn>div{display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 8px;border-radius:16px;background:var(--card,#fff);border:1px solid var(--line);text-align:center}
.wmn svg{width:20px;height:20px;color:#0b8a5a}.wmn b{font-size:26px;font-weight:800;color:var(--ink)}.wmn span{font-size:13px;color:var(--mut);line-height:1.3}.wmn>small{grid-column:1/-1;text-align:center;margin:0}
@media (max-width:620px){.wmn{grid-template-columns:1fr 1fr}}
.wmfx{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;max-width:880px;margin:0 auto}.wmfx>div{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:var(--soft)}
.wmfx svg{flex:none;width:20px;height:20px;margin-top:2px;color:#0b8a5a}.wmfx span{display:flex;flex-direction:column}.wmfx b{font-size:15px}.wmfx small{font-size:13px;color:var(--mut);line-height:1.4}.wmfx a{color:inherit;text-decoration:underline;padding:14px 4px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
@media (max-width:720px){.wmfx{grid-template-columns:1fr}}
.wmtab{display:flex;gap:8px;margin:4px 0 14px}.wmtab button{display:flex;align-items:center;gap:6px;min-height:44px;border-radius:99px;padding:0 18px}.wmtab button[aria-selected=true]{background:#0f2a4a;color:#fff;border-color:transparent}html[data-pt=dark] .wmtab button[aria-selected=true]{background:#3ddc97;color:#04140d}.wmtab svg{width:18px;height:18px}
.wmme2{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:16px 18px}.wmme2>div{display:flex;flex-direction:column;gap:2px}.wmme2 b{font-size:32px;font-weight:800}.wmme2 b small{font-size:16px;color:var(--mut)}.wmme2 .wmq{font-size:17px}
.wml2{list-style:none;margin:12px 0 0;padding:6px 10px}.wml2 li{display:flex;align-items:center;gap:12px;min-height:48px;border-top:1px solid var(--line);padding:4px 4px}.wml2 li:first-child{border-top:0}
.wml2 li b{flex:1;font-size:15px}.wml2 li b small{color:var(--mut);font-weight:600}.wml2 li>span:last-child{font-weight:800}.wml2 li>span:last-child small{color:var(--mut);font-weight:600}.wml2 li.me{background:rgba(61,220,151,.12);border-radius:10px}
.wmm{flex:none;width:30px;height:30px;border-radius:99px;display:grid;place-items:center;font-weight:800;font-size:14px;background:var(--soft);color:var(--mut)}.wmm1{background:#FFB547;color:#5a3500}.wmm2{background:#cfd8e3;color:#2d3a4a}.wmm3{background:#e7b48a;color:#5b2f0d}
html[data-pt=dark] .wmi{color:#3ddc97}html[data-pt=dark] .wmb>svg:first-child,html[data-pt=dark] .wmn svg,html[data-pt=dark] .wmfx svg{color:#3ddc97}`;
  document.head.appendChild(st);
})();
