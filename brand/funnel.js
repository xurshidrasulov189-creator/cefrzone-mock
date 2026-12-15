/* CEFRprep growth funnel (2026-12-12), prep site only.
   1. Right after sign-up: straight into the 20-minute level test (unless the student was on the way somewhere else).
   2. Level test result as a shareable picture (1080×1350 PNG with level, score, QR code to the site ?src=share).
   3. "Premiumda nimalar bor?" card when a free student has finished / used up the free part of a skill
      (Reading, Listening: every free test done; Writing: free checks used up; Speaking: every part of the free topics).
   4. Names for the ?src= tags in the admin Statistika (window.SRC_TAGS).
   Loaded after grow.js. Uses main-script globals at call time only (store, go, T, esc, app, ME, RV, RD, LS, WR …). */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const G = (k, d) => store.get(k, d), S = (k, v) => store.set(k, v);
  const SITE_URL = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const prem = () => { try { return !!(typeof pmIsPrem === 'function' && pmIsPrem()) } catch (e) { return false } };

  /* ---------- 4. source tag names for the Statistika page ---------- */
  window.SRC_TAGS = () => ({
    kanal: T('Telegram channel', 'Telegram kanal'), tgapp: T('Telegram Mini App', 'Telegram Mini App'), botmenu: T('Bot menu button (Mini App)', 'Bot menyusi (Mini App)'),
    bot: T('Bot reminders', 'Bot eslatmalari'), nudge: T('Bot: first-test reminder', 'Bot: birinchi test eslatmasi'), renew: T('Bot: Premium renewal reminder', 'Bot: Premium uzaytirish eslatmasi'), guruh: T('Group bot (homework)', 'Guruh boti (uyga vazifa)'),
    push: T('Push notification', 'Push xabar'), share: T('Shared level result', 'Ulashilgan natija rasmi'), insta: 'Instagram', reels: 'Reels', seo: T('SEO pages', 'SEO sahifalar'),
    target_01: 'Target reklama 1', target_02: 'Target reklama 2', target_03: 'Target reklama 3', target_04: 'Target reklama 4', target_05: 'Target reklama 5', target_06: 'Target reklama 6',
    qollanma: T('Guide pages', 'Qoʻllanma sahifalari'), tgpay: T('Telegram → payment', 'Telegram → toʻlov'), '?': T('Unknown (before tracking)', 'Nomaʼlum (kuzatuvdan oldin)')
  });

  /* tiny event log in the same visits table (view names start with "f_"), so the admin can count them */
  function ev(name) {
    try {
      if (typeof cloudOn !== 'function' || !cloudOn()) return;
      let d = localStorage.getItem('mls_dev'); if (!d) return;
      const me = typeof ME === 'function' ? ME() : null;
      rpc('track', { p_dev: d, p_view: ('f_' + name).slice(0, 30), p_src: localStorage.getItem('mls_src') || 'direct', p_mob: /Mobi|Android|iPhone/i.test(navigator.userAgent), p_sid: me && me.sid || null }).catch(() => { });
    } catch (e) { }
  }

  /* ---------- 1. after sign-up → level test ---------- */
  const oDone = window.stDone;
  if (typeof oDone === 'function') {
    window.stDone = function (r, pw, isNew) {
      try { if (isNew && !G('lvl', null) && !G('afterLogin', null)) { S('afterLogin', 'level'); S('lvlFirst', Date.now()); ev('signup_lvl') } } catch (e) { }
      return oDone.apply(this, arguments);
    };
  }

  /* ---------- 2. level page: welcome card for new students + share the result ---------- */
  /* RV.level ("Daraja testi") is owned by brand/ux.js; this file loads later and wraps it once, on purpose. */
  const oLevel = RV.level;
  if (typeof oLevel === 'function' && !oLevel.__fn) {
    RV.level = async function () {
      const r = await oLevel.apply(this, arguments);
      try { levelExtras() } catch (e) { console.warn('funnel', e) }
      return r;
    };
    RV.level.__fn = 1;
  }
  function levelExtras() {
    if (cv() !== 'level') return;
    const lv = G('lvl', null), R = G('route', null), on = R && R.k === 'level';
    const w = app.querySelector('.uw'); if (!w) return;
    const fresh = Date.now() - (G('lvlFirst', 0) || 0) < 864e5;
    if (lv && lv.at && G('lvlEv', 0) !== lv.at) { S('lvlEv', lv.at); ev('lvl_done') } /* Statistika → payment funnel: "level test finished" */
    if (!lv && !on && fresh && ME()) {
      const c = document.createElement('div'); c.className = 'card fnw';
      c.innerHTML = `<b style="font-size:18px">🎉 ${T('Your account is ready! First step: the level test', 'Akkauntingiz tayyor! Birinchi qadam: daraja testi')}</b>
        <p style="margin:6px 0 0">${T('18 questions in 3 short parts: Listening Part 2, Listening Part 5 and Reading Part 3. About 20 minutes. At the end: an estimated score out of 75, your level (B1 / B2 / C1) and the part where you lose the most points.', '3 ta qisqa partda 18 ta savol: Listening Part 2, Listening Part 5 va Reading Part 3. Taxminan 20 daqiqa. Oxirida: 75 dan taxminiy ball, darajangiz (B1 / B2 / C1) va eng koʻp ball yoʻqotayotgan partingiz.')}</p>
        <p class="note" style="margin:8px 0 0"><a href="#" data-go="home">${T('Later, take me to the home page', 'Keyinroq, bosh sahifaga oʻtish')}</a></p>`;
      w.insertBefore(c, w.children[1] || null);
      ev('lvl_welcome');
    }
    if (lv && !on && !app.querySelector('#fnShare')) {
      const c = document.createElement('div'); c.className = 'card fnsh';
      c.innerHTML = `<div><b>${T('Share your result', 'Natijangizni ulashing')}</b><p class="note" style="margin:4px 0 0">${T('A picture with your level and score: send it to friends or post it in your story.', 'Darajangiz va balingiz yozilgan rasm: doʻstlaringizga yuboring yoki storyga qoʻying.')}</p></div>
        <button class="pri" id="fnShare">${I('image')}${T('Make the picture', 'Rasmni olish')}</button>`;
      const card = w.querySelector('.card'); w.insertBefore(c, card ? card.nextSibling : null);
      c.querySelector('#fnShare').onclick = () => shareLevel(lv);
    }
  }

  function wrapText(x, s, X, Y, maxW, lh) { const words = String(s).split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { x.fillText(line, X, Y); line = wd; Y += lh } else line = t } x.fillText(line, X, Y); return Y }
  async function levelPNG(lv) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const F = (w, s) => `${w} ${s}px Inter, "Segoe UI", Roboto, Arial, sans-serif`;
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0f2a4a'); g.addColorStop(1, '#0b4a5a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = .08; x.fillStyle = '#3ddc97'; x.beginPath(); x.arc(W - 80, 140, 330, 0, 7); x.fill(); x.beginPath(); x.arc(60, H - 120, 260, 0, 7); x.fill(); x.globalAlpha = 1;
    try { const im = new Image(); im.src = 'brand/icon-192.png'; await im.decode(); x.drawImage(im, 80, 76, 84, 84) } catch (e) { }
    x.fillStyle = '#fff'; x.font = F(800, 46); x.fillText('CEFRprep', 184, 132);
    x.fillStyle = '#9fb3c8'; x.font = F(600, 34); x.fillText(T('Multilevel level test', 'Multilevel daraja testi'), 80, 270);
    const me = ME(), nm = me && me.name ? String(me.name).split(' ')[0] : '';
    x.fillStyle = '#fff'; x.font = F(800, 58); wrapText(x, nm ? T(`${nm}'s level`, `${nm}ning darajasi`) : T('My level', 'Mening darajam'), 80, 350, W - 160, 66);
    const col = { C1: '#a78bfa', B2: '#60a5fa', B1: '#3ddc97' }[lv.lv] || '#f5b700';
    x.fillStyle = col; x.font = F(900, 260); x.fillText(String(lv.lv).replace(/^below B1$|^B1 dan past$/, 'A2'), 72, 640);
    x.fillStyle = '#fff'; x.font = F(800, 96); x.fillText(`${lv.v}`, 80, 790); const sw = x.measureText(`${lv.v}`).width;
    x.fillStyle = '#9fb3c8'; x.font = F(700, 48); x.fillText(T(' / 75 points', ' / 75 ball'), 80 + sw, 790);
    /* bar with B1 / B2 / C1 marks */
    const bx = 80, by = 850, bw = W - 160, bh = 26; x.fillStyle = 'rgba(255,255,255,.15)'; x.beginPath(); x.roundRect(bx, by, bw, bh, 13); x.fill();
    x.fillStyle = col; x.beginPath(); x.roundRect(bx, by, Math.max(26, bw * lv.v / 75), bh, 13); x.fill();
    x.font = F(700, 28); x.fillStyle = '#cfe0f0'; for (const [v, l] of [[38, 'B1'], [51, 'B2'], [65, 'C1']]) { const px = bx + bw * v / 75; x.fillRect(px - 1, by - 8, 3, bh + 16); x.fillText(l, px - 18, by + bh + 46) }
    x.fillStyle = '#cfe0f0'; x.font = F(500, 30); x.fillText(T(`${lv.c} of ${lv.n} correct · Listening + Reading · estimate`, `${lv.n} tadan ${lv.c} tasi toʻgʻri · Listening + Reading · taxmin`), 80, 990);
    /* QR + call to action */
    const url = SITE_URL() + '?src=share';
    try { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), cs = Math.floor(210 / n), qs = cs * n, qx = W - 80 - qs - 24, qy = H - 80 - qs - 24;
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(qx, qy, qs + 48, qs + 48, 18); x.fill(); x.fillStyle = '#0f2a4a'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(qx + 24 + k * cs, qy + 24 + r * cs, cs, cs) } catch (e) { }
    x.fillStyle = '#3ddc97'; x.font = F(800, 44); wrapText(x, T('What is your level? Find out free in 20 minutes', 'Sizning darajangiz qanday? 20 daqiqada bepul bilib oling'), 80, H - 230, 640, 54);
    x.fillStyle = '#9fb3c8'; x.font = F(600, 28); x.fillText(location.host + location.pathname.replace(/\/$/, ''), 80, H - 90);
    return new Promise(res => c.toBlob(b => res({ blob: b, url: c.toDataURL('image/png') }), 'image/png'));
  }
  async function shareLevel(lv) {
    const btn = app.querySelector('#fnShare'); if (btn) btn.disabled = true;
    let P; try { P = await levelPNG(lv) } catch (e) { if (btn) btn.disabled = false; return alertBox(e.message) }
    if (btn) btn.disabled = false;
    ev('share_img');
    const text = T(`My Multilevel level: ${lv.lv}, ${lv.v}/75 (estimate). Check yours free: `, `Mening Multilevel darajam: ${lv.lv}, ${lv.v}/75 (taxminiy). Siz ham bepul tekshirib koʻring: `) + SITE_URL() + '?src=share';
    const file = new File([P.blob], 'cefrprep-daraja.png', { type: 'image/png' });
    const tgw = window.Telegram && window.Telegram.WebApp;
    if (!tgw && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); ev('share_ok'); return } catch (e) { if (e && e.name === 'AbortError') return } }
    /* fallback (and Telegram Mini App): show the picture, save it, or share the link in Telegram */
    const o = document.createElement('div'); o.className = 'fnov';
    const tgLink = 'https://t.me/share/url?url=' + encodeURIComponent(SITE_URL() + '?src=share') + '&text=' + encodeURIComponent(text.replace(/\s*https?:\S+$/, ''));
    o.innerHTML = `<div class="card fnbox" role="dialog" aria-modal="true"><button class="fnx" aria-label="${T('Close', 'Yopish')}">✕</button>
      <img src="${P.url}" alt="${esc(T('Level result picture', 'Daraja natijasi rasmi'))}">
      <p class="note" style="margin:8px 0 10px">${tgw ? T('Press and hold the picture to save it, then send it to friends.', 'Rasmni bosib turing va saqlang, keyin doʻstlaringizga yuboring.') : T('Save the picture, then send it or post it in your story.', 'Rasmni saqlang, keyin yuboring yoki storyga qoʻying.')}</p>
      <div class="row" style="gap:8px;justify-content:center"><a class="btn pri" href="${P.url}" download="cefrprep-daraja.png">${I('download')}${T('Save the picture', 'Rasmni saqlash')}</a><button id="fnTg">${I('send')}${T('Share in Telegram', 'Telegramda ulashish')}</button></div></div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.onclick = e => { if (e.target === o) close() }; o.querySelector('.fnx').onclick = close;
    o.querySelector('#fnTg').onclick = () => { ev('share_tg'); try { if (tgw && tgw.openTelegramLink) return tgw.openTelegramLink(tgLink) } catch (e) { } window.open(tgLink, '_blank') };
  }

  /* ---------- 3. "Premiumda nimalar bor?" when the free part of a skill is finished ---------- */
  const SK = { r: 'Reading', l: 'Listening', w: 'Writing', s: 'Speaking' };
  const VIEW = { reading: 'r', rtest: 'r', rpart: 'r', listening: 'l', ltest: 'l', lpart: 'l', lres: 'l', writing: 'w', wtask: 'w', wres: 'w', whist: 'w', wtest: 'w', learn: 's', topic: 's' };
  function testDone(s, n) {
    const best = s === 'r' ? rdBest : lsBest, parts = s === 'r' ? 5 : 6;
    if (best(n, 'mock')) return true;
    for (let p = 1; p <= parts; p++) if (!best(n, 'part', p)) return false;
    return true;
  }
  async function finished(s) {
    if (prem()) return null;
    try {
      if (s === 'r' || s === 'l') {
        if (typeof RD === 'undefined' || !RD.cfg) return null;
        const free = s === 'r' ? rdFree() : lsFree(), all = s === 'r' ? RD.n : (typeof LS !== 'undefined' && LS.n);
        if (!free || !all) return null;
        for (let n = 1; n <= free; n++) if (!testDone(s, n)) return null;
        return { free, more: all - free };
      }
      if (s === 'w') {
        if (typeof WR === 'undefined' || !WR.me || WR.me.left > 0) return null;
        return { free: wrFreeN(), more: (WR.tests && WR.tests.length || 70) - 3 };
      }
      if (s === 's') {
        const BANK = await bank().catch(() => null);
        if (!BANK || !BANK.topics || typeof partDone !== 'function') return null;
        const F = typeof pmFreeN === 'function' ? pmFreeN() : 5, T5 = BANK.topics.slice(0, F); if (!T5.length) return null;
        for (const t of T5) for (const p of ['p11', 'p2', 'p3']) if (!partDone(t.id, p)) return null;
        return { free: F, more: Math.max(0, BANK.topics.length - F) };
      }
    } catch (e) { }
    return null;
  }
  function busy(s) {
    /* never on top of a running test or task screen (Writing task, Reading/Listening test, exam) */
    if (document.body.classList.contains('inexam') || document.body.classList.contains('rdx-on') || [...document.querySelectorAll('.rx, #app textarea')].some(x => x.getClientRects().length)) return true;
    try {
      if (s === 'r') return RD.E && !RD.E.rev;
      if (s === 'l') return typeof LS !== 'undefined' && LS.E && !LS.E.rev;
      if (s === 'w') return WR.E && !WR.R;
    } catch (e) { }
    return false;
  }
  function body(s, f) {
    const more = f.more > 0 ? f.more : '';
    if (s === 'w') return T(`You have used your ${f.free} free Writing checks. With Premium every text gets marks, mistakes in Uzbek and a better version${more ? `, and all ${more + 3} Writing tests open` : ''}.`, `${f.free} ta bepul Writing tekshiruvingizni ishlatdingiz. Premium bilan har bir yozuvga ball, oʻzbekcha xatolar va yaxshilangan variant${more ? `, hamda barcha ${more + 3} ta Writing testi ochiladi` : ''}.`);
    if (s === 's') return T(`You have practised every part of the ${f.free} free Speaking topics. Premium opens ${more || 'all the other'} topics, feedback on your answers and full Speaking mocks.`, `${f.free} ta bepul Speaking mavzusining hamma partini ishladingiz. Premium bilan yana ${more || 'barcha'} ta mavzu, javoblaringizga feedback va toʻliq Speaking mocklar ochiladi.`);
    return T(`You have finished all ${f.free} free ${SK[s]} tests. Premium opens ${more ? more + ' more' : 'all'} ${SK[s]} tests with Uzbek explanations for every mistake.`, `${f.free} ta bepul ${SK[s]} testining hammasini ishladingiz. Premium bilan yana ${more ? more + ' ta' : 'barcha'} ${SK[s]} testi, har bir xatoga oʻzbekcha izoh bilan ochiladi.`);
  }
  function offer(s, f) {
    if (document.querySelector('.fnpm')) return;
    const o = document.createElement('div'); o.className = 'fnpm'; o.setAttribute('role', 'dialog');
    o.innerHTML = `<button class="fnx" aria-label="${T('Close', 'Yopish')}">✕</button><div class="fnpmi">🎉</div>
      <b>${T(`Free ${SK[s]} done!`, `Bepul ${SK[s]} tugadi!`)}</b><p>${body(s, f)}</p>
      <a href="#premium" class="fnpmgo" data-pmall="1">⭐ ${T('What is in Premium?', 'Premiumda nimalar bor?')} ${I('arrow-right')}</a>`;
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    const close = () => { o.classList.remove('on'); setTimeout(() => o.remove(), 250) };
    o.querySelector('.fnx').onclick = () => { ev('pm_' + s + '_x'); close() };
    o.querySelector('.fnpmgo').onclick = e => { e.preventDefault(); e.stopPropagation(); ev('pm_' + s + '_go'); close(); go('premium') };
    ev('pm_' + s);
  }
  /* the offer belongs to the page it was shown on: drop it when the student moves on (e.g. starts the test) */
  if (window.onRoute) window.onRoute(() => { const o = document.querySelector('.fnpm'); if (o) o.remove() });
  let tmr = 0;
  async function check() {
    const v = cv(), s = VIEW[v]; if (!s || busy(s)) return;
    if (typeof ME === 'function' && !ME()) return;
    const k0 = 'pmx_' + s; if (Date.now() - (G(k0, 0) || 0) < 3 * 864e5) return;
    const f = await finished(s); if (!f || cv() !== v || busy(s)) return;
    const k = 'pmx_' + s, last = G(k, 0) || 0;
    if (Date.now() - last < 3 * 864e5) return;   /* first time it happens, then at most every 3 days */
    S(k, Date.now()); setTimeout(() => { if (cv() === v && !busy(s) && (!window.popGate || popGate('sell'))) offer(s, f); else S(k, last) }, 900);
  }
  function watch() { const a = document.getElementById('app'); if (!a) return; new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(check, 700) }).observe(a, { childList: true, subtree: true }) }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();

  const st = document.createElement('style');
  st.textContent = `.fnw{border:2px solid var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--card));padding:16px 18px;margin:0 0 14px}
.fnsh{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:16px 18px;margin-top:14px}.fnsh>div{flex:1;min-width:220px}
.fnov{position:fixed;inset:0;z-index:80;background:rgba(10,20,35,.6);display:grid;place-items:center;padding:16px;overflow:auto}
.fnbox{position:relative;max-width:420px;width:100%;text-align:center;padding:16px}.fnbox img{width:100%;border-radius:12px;display:block;-webkit-touch-callout:default}
.fnx{position:absolute;top:8px;right:8px;min-height:34px;width:34px;padding:0;border-radius:99px;z-index:1}
.fnpm{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translate(-50%,30px);opacity:0;transition:.25s;z-index:70;width:min(440px,calc(100vw - 24px));background:#0f2a4a;color:#fff;border-radius:18px;padding:18px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.3)}
.fnpm.on{transform:translate(-50%,0);opacity:1}.fnpm b{font-size:18px;display:block;margin:2px 40px 6px 0}.fnpm p{margin:0 0 12px;color:#cfe0f0;font-size:15px;line-height:1.5}
.fnpm .fnx{background:rgba(255,255,255,.12);color:#fff;border:0}.fnpmi{font-size:28px}
.fnpmgo{display:flex;align-items:center;justify-content:center;gap:6px;background:var(--acc,#3ddc97);color:#0f2a4a;font-weight:800;border-radius:12px;padding:12px;text-decoration:none;font-size:16px}
html[data-pt=dark] .fnpm{background:#13243d;border:1px solid rgba(255,255,255,.12)}
@media (min-width:900px){.fnpm{bottom:24px}}`;
  document.head.appendChild(st);
})();
