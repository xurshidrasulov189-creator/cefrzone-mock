/* CEFRprep — growth features (2026-12-11, from the audit report ideas 1, 2, 5–10). Needs online-results/grow_features.sql.
   1  Telegram one-tap login inside the mini app (button on the log-in page; the student bot checks Telegram's signature).
      2026-12-15: plus SILENT login when the mini app opens with nobody logged in (tgAuto; only an already linked Telegram).
   2  Streak freeze: 1 a week (Premium 2) used automatically for a missed day; server day log for the 21:00 bot nudge.
   5  Mock certificate with a QR code that anyone can check (?cert=CODE), after a full Reading / Listening mock.
   6  Speaking practice feedback: 4 criteria, the weakest one, 3 phrases for it and a C1 sample answer (window.pfbCrit).
   7  Learning-centre (B2B) page #centers with a request form → the admin's Telegram.
   8  Install as an app (PWA, sw.js) and web push reminders. 8b: apps installed from the old github.io address → how to reinstall.
   9  Admin Statistika: how often each section is opened, new-feature numbers, centre requests, exam broadcast.
   10 Exam-day countdown on the dashboard + bot messages 60/30/14/7/3/1/0 days before.
   Loaded after news.js. Uses main-script globals at call time only. */
(function () {
  if ((window.SITE || 'prep') !== 'prep') return;
  (window.SYNC_KEYS = window.SYNC_KEYS || []).push('frz', 'exam', 'certs'); // brand/sync.js keeps them on the account
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const q$ = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5); // Tashkent day number
  const d2s = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const s2d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5);
  const G = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const S = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const me = () => (typeof ME === 'function' ? ME() : null);
  const prem = () => !!(typeof RD !== 'undefined' && RD.me && RD.me.premium);
  const tgWA = () => window.Telegram && Telegram.WebApp;
  const inMini = () => document.body.classList.contains('tg') || /tgWebApp/.test(location.hash) || /tgWebApp/.test(sessionStorage.getItem('mls_tgh') || '');
  const fnPost = async body => {
    const c = CLOUD(); let r, d;
    try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/student-bot', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }); d = await r.json().catch(() => ({})) }
    catch (e) { d = { error: 'net' } }
    if (!r || !r.ok) d.error = d.error || 'server';
    return d;
  };
  window.gwFnPost = fnPost; /* brand/funnel.js: channel check after sign-up */
  const noFn = m => /could not find|schema|does not exist|function/i.test(m || '');
  const fmtDate = s => { const [y, m, d] = String(s).split('-'); return `${+d}-${['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][+m - 1]} ${y}` };
  const fmtDateEn = s => { const [y, m, d] = String(s).split('-'); return `${+d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1]} ${y}` };
  const fD = s => LANG() === 'uz' ? fmtDate(s) : fmtDateEn(s);
  const speak = t => { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = .95; speechSynthesis.cancel(); speechSynthesis.speak(u) } catch (e) { } };

  const css = `
.gw-row{display:flex;gap:14px;align-items:center;flex-wrap:wrap}#gwExam [hidden],#gwApp [hidden],.gw-row[hidden]{display:none!important}
.gw-ex{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.gw-ex .n{font-size:44px;font-weight:800;line-height:1;color:var(--ink);font-variant-numeric:tabular-nums}.gw-ex .n small{font-size:16px;font-weight:600;color:var(--mut);margin-left:4px}
.gw-ex input[type=date]{max-width:200px}
.pd-str .gfz{margin-top:8px;font-size:13px;color:var(--mut);display:flex;gap:6px;align-items:center;flex-wrap:wrap}.pd-str .gfz b{color:#2f8fd6}
.wkd i.fz{background:#9fd3ff!important;outline:2px solid #2f8fd6;outline-offset:-2px}
.gw-tg{display:flex;flex-direction:column;gap:10px;margin:0 0 16px;padding:14px;border-radius:14px;background:linear-gradient(135deg,#2aabee22,#229ed90d);border:1px solid #2aabee55}
.gw-tg button{background:#2aabee;border-color:#2aabee;color:#fff;font-weight:700;width:100%}.gw-tg small{color:var(--mut);text-align:center}
.gw-or{display:flex;align-items:center;gap:10px;color:var(--mut);font-size:13px;margin:4px 0 12px}.gw-or:before,.gw-or:after{content:'';flex:1;height:1px;background:var(--line)}
.pfb .gcr{display:grid;gap:8px;margin:12px 0}.pfb .gcr>div{display:grid;grid-template-columns:minmax(120px,190px) 1fr 44px;gap:10px;align-items:center;font-size:14.5px}
.pfb .gcr i{display:block;height:10px;border-radius:99px;background:var(--soft,#eef2f7);overflow:hidden}.pfb .gcr i b{display:block;height:100%;border-radius:99px;background:var(--ok,#16a06a)}
.pfb .gcr .w i b{background:#e5484d}.pfb .gcr .w span:first-child{font-weight:700;color:#e5484d}.pfb .gcr span:last-child{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}
.pfb .gwk{border:1px solid #e5484d55;background:#e5484d0d;border-radius:12px;padding:12px 14px;margin:10px 0}.pfb .gwk h4{margin:0 0 6px}
.pfb .gph{display:flex;gap:8px;align-items:flex-start;margin:6px 0}.pfb .gph button{padding:2px 8px;min-height:0;font-size:13px}
.pfb .gc1{border-left:4px solid var(--c1,#7b4dff);padding:8px 12px;background:var(--soft,#f6f3ff);border-radius:0 10px 10px 0;font-size:15.5px;line-height:1.6}
.gcert{max-width:820px;margin:0 auto;background:#fff;color:#0f2a4a;border-radius:18px;padding:34px 38px;position:relative;box-shadow:0 10px 40px rgba(15,42,74,.12);border:10px solid #0f2a4a;outline:2px solid #3ddc97;outline-offset:-18px}
.gcert h1{font-size:30px;margin:14px 0 2px;color:#0f2a4a;letter-spacing:.5px}.gcert .nm{font-size:34px;font-weight:800;margin:18px 0 4px;color:#0f2a4a}.gcert .mut{color:#5b6b80}
.gcert .sc{display:flex;gap:26px;align-items:center;flex-wrap:wrap;margin:18px 0}.gcert .sc .v{font-size:56px;font-weight:800;line-height:1}.gcert .sc .v small{font-size:20px;color:#5b6b80}
.gcert .lv{display:inline-block;font-size:24px;font-weight:800;padding:6px 16px;border-radius:12px;background:#3ddc97;color:#0f2a4a}
.gcert .ft{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-top:22px}.gcert .qr svg{width:130px;height:130px;display:block}.gcert .qr{text-align:center;font-size:12px;color:#5b6b80}
.gok{max-width:820px;margin:0 auto 14px;padding:12px 16px;border-radius:12px;background:#16a06a1a;border:1px solid #16a06a66;color:var(--ink);font-weight:600}
.gbad{max-width:820px;margin:0 auto 14px;padding:12px 16px;border-radius:12px;background:#e5484d1a;border:1px solid #e5484d66}
@media(max-width:600px){.gcert{padding:22px 18px;border-width:6px;outline-offset:-12px}.gcert .nm{font-size:26px}.gcert .sc .v{font-size:44px}.pfb .gcr>div{grid-template-columns:110px 1fr 40px;font-size:13.5px}}
@media print{body *{visibility:hidden!important}.gcert,.gcert *{visibility:visible!important}.gcert{position:absolute;left:0;top:0;width:100%;box-shadow:none;margin:0}header,nav,footer,.ptab{display:none!important}}
.gb2{max-width:1000px;margin:0 auto}.gb2 .hero{padding:26px;border-radius:18px;background:linear-gradient(135deg,#0f2a4a,#17406e);color:#fff}.gb2 .hero h1{color:#fff;margin:6px 0 8px}.gb2 .hero p{color:#d8e6f5;margin:0}
.gb2 .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:14px}.gb2 .grid .card{margin:0}.gb2 .grid b{display:block;margin:6px 0 4px}
.gb2 .steps{counter-reset:s;display:grid;gap:10px;margin:0;padding:0;list-style:none}.gb2 .steps li{counter-increment:s;display:flex;gap:12px;align-items:flex-start}.gb2 .steps li:before{content:counter(s);flex:none;width:30px;height:30px;border-radius:50%;background:#3ddc97;color:#0f2a4a;font-weight:800;display:grid;place-items:center}
.gb2 .price{font-size:30px;font-weight:800;color:var(--ink)}.gb2 form{display:grid;gap:8px}
.ginst{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.ginst .t{flex:1;min-width:220px}
#gwIh{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,20,35,.55)}#gwIh .bx{background:var(--card,#fff);color:var(--ink);width:min(520px,100%);max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom))}
@media(min-width:700px){#gwIh{align-items:center}#gwIh .bx{border-radius:18px}}#gwIh h3{margin:0 0 4px}#gwIh ol{margin:12px 0;padding-left:22px;display:grid;gap:8px;line-height:1.5}#gwIh .ib{display:inline-block;padding:0 6px;border-radius:6px;background:var(--soft,#eef2f7);font-weight:700}#gwIh .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}#gwIh .row button{flex:1}
#gwOld{max-width:1360px;margin:0 auto;padding:14px max(4vw,16px) 12px;width:100%}#gwOld .card{display:flex;align-items:center;gap:12px;margin:0;padding:12px 14px}#gwOld .oi{flex:none;width:40px;height:40px;border-radius:var(--r-sm);display:grid;place-items:center;background:var(--mint-s);color:var(--mint-d);font-size:22px}#gwOld .t{flex:1;min-width:0}#gwOld .t b{display:block}#gwOld .t small{display:block;color:var(--mut);font-size:13.5px;line-height:1.4}#gwOld button{flex:none;min-height:44px}#gwOldX{width:44px;padding:0;display:grid;place-items:center}
@media(max-width:600px){#gwOld{padding:10px 12px 12px}#gwOld .card{flex-wrap:wrap}#gwOldX{order:2}#gwOldGo{order:3;flex:1 1 100%!important}}
#gwOld[hidden],body.rdx-on #gwOld,body.inexam #gwOld{display:none}#gwIh a.pri{flex:1 1 100%;display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;text-decoration:none}
body.gwtgw #app{visibility:hidden}body.gwtgw:after{content:'';position:fixed;left:50%;top:42%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid var(--line,#dde3ea);border-top-color:#2aabee;animation:gwsp .8s linear infinite}@keyframes gwsp{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){body.gwtgw:after{animation:none}}
.ad .gsec td,.ad .gsec th{font-variant-numeric:tabular-nums}.ad .gsec td:not(:first-child),.ad .gsec th:not(:first-child){text-align:right}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* =====================================================================
     1. Telegram one-tap login (mini app)
     ===================================================================== */
  async function waitTG(ms) { const t0 = Date.now(); while (!(tgWA() && tgWA().initData) && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 150)); return tgWA() && tgWA().initData }
  async function tgLogin(btn, errBox) {
    const init = await waitTG(3000);
    if (!init) { errBox.textContent = T('Open the platform from the Telegram bot menu and try again.', 'Platformani Telegram botidagi menyu tugmasidan oching va qayta urinib koʻring.'); return }
    btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = '<span class="spin" style="width:18px;height:18px;margin:0 auto"></span>';
    const r = await fnPost({ tglogin: init });
    if (r.error || !r.sid) {
      btn.disabled = false; btn.innerHTML = old;
      errBox.textContent = r.error === 'net' ? T('No internet connection.', 'Internet aloqasi yoʻq.') : r.error === 'bad init' ? T('Telegram could not confirm you. Close the app and open it again from the bot.', 'Telegram sizni tasdiqlay olmadi. Ilovani yopib, botdan qayta oching.') : T('Telegram login is being set up. Use your phone number for now.', 'Telegram orqali kirish sozlanmoqda. Hozircha telefon raqam bilan kiring.');
      return;
    }
    try { stDone(r, '', !!r.new) } catch (e) { setMe({ sid: r.sid, pin: r.tok, name: r.name, group: r.group, phone: r.phone }); go('home') }
    const m = me(); if (m) setMe(Object.assign({}, m, { tg: true }));
    if (r.new && window.prepCelebrate) prepCelebrate(1, T('Welcome! You are logged in with Telegram.', 'Xush kelibsiz! Telegram orqali kirdingiz.'));
  }
  function wrapLogin() {
    const o = window.rdLogin; if (typeof o !== 'function' || o.__gw) return;
    const f = function (mode) {
      const r = o.apply(this, arguments);
      try { mvLink() } catch (e) { }
      try {
        if (!inMini() || !on()) return r;
        const F = q$('#phF'); if (!F || F.querySelector('.gw-tg') || mode === 'reset') return r;
        const box = document.createElement('div'); box.className = 'gw-tg';
        box.innerHTML = `<button type="button" class="big" id="gwTg">${T('Log in with Telegram · one tap', 'Telegram orqali kirish · bir tugma')}</button><small>${T('No phone number or password needed. Your account opens with your Telegram.', 'Telefon raqam va parol kerak emas. Akkauntingiz Telegramingiz bilan ochiladi.')}</small><p class="note" id="gwTgE" role="alert" style="color:var(--red);margin:0;text-align:center"></p>`;
        const or = document.createElement('div'); or.className = 'gw-or'; or.textContent = T('or with a phone number', 'yoki telefon raqam bilan');
        const top = F.querySelector('.uacc'); if (top) top.after(box); else F.insertBefore(box, F.firstChild); box.after(or);
        box.querySelector('#gwTg').onclick = e => tgLogin(e.currentTarget, box.querySelector('#gwTgE'));
      } catch (e) { console.warn('gw tg', e) }
      return r;
    };
    f.__gw = 1; window.rdLogin = f;
  }
  /* 1b. silent Telegram login (2026-12-15): the mini app opens with nobody logged in → ask the bot ONCE per app session
     ({tglogin, silent:1} → tg_find). A Telegram already linked to an account logs in with no password and no screen;
     anything else (not linked, offline, slow, SQL not run) leaves the normal sign-up / log-in exactly as before.
     The page is hidden at most 1.5 s while waiting; after "Chiqish" (log out) it stays off until the next log-in. */
  async function tgAuto(only) { /* only = log in again to this same account, never to another one linked to this Telegram */
    if (me()) { if (G('tgauto', '') === 'off') try { localStorage.removeItem('mls_tgauto') } catch (e) { } return }
    if (!inMini() || !on() || G('tgauto', '') === 'off') return;
    let ss; try { ss = window.sessionStorage; if (ss.getItem('mls_tgauto')) return } catch (e) { return }
    if (navigator.onLine === false) { window.addEventListener('online', () => tgAuto(), { once: true }); return }
    try { ss.setItem('mls_tgauto', '1') } catch (e) { return }   // set BEFORE the call: never a loop, even on reload
    const B = document.body, unhold = () => B.classList.remove('gwtgw');
    B.classList.add('gwtgw'); setTimeout(unhold, 1500);
    try {
      const init = await waitTG(6000); if (!init || me()) return;
      const c = CLOUD(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000); let r = null;
      try {
        const res = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/student-bot', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify({ tglogin: init, silent: 1 }) });
        r = res.ok ? await res.json().catch(() => null) : null;
      } catch (e) { } finally { clearTimeout(tm) }
      if (!r || !r.sid || !r.tok || me() || (typeof only === 'string' && r.sid !== only)) return;
      setMe({ sid: r.sid, pin: r.tok, name: r.name, group: r.group, phone: r.phone, tg: true });
      try { store.set('lastName', r.name); store.set('authMode', 'in') } catch (e) { }
      try { if (typeof RD !== 'undefined') RD.me = null } catch (e) { }
      try { navUpdate() } catch (e) { }
      if (window.prepEv) try { prepEv('tg_auto') } catch (e) { }
      const v = cv();
      if (!q$('.rx') && ['', 'home', 'account', 'welcome', 'learn'].includes(v)) {
        const nx = v === 'account' ? G('afterLogin', null) : null;
        try { localStorage.removeItem('mls_afterLogin') } catch (e) { }
        go(nx || 'home');
      }
      const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
      t.innerHTML = `<span class="pti">${I('send')}</span><span><b>${T('Logged in with Telegram', 'Telegram orqali kirdingiz')}</b><small>${esc(r.name || '')}</small></span>`;
      document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
    } catch (e) { console.warn('gw tgauto', e) } finally { unhold() }
  }
  // "Chiqish" (log out) on purpose: do not log back in silently on the next open
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#logout')) S('tgauto', 'off') }, true);
  // Telegram accounts are not asked for a phone + password ("Protect your account")
  function wrapSecure() {
    const o = window.stSecure; if (typeof o !== 'function' || o.__gw) return;
    const f = async function (force) {
      const m = me(); if (m && m.tg && force !== 'need') return; /* 'need': before disconnecting Telegram (app.js) */
      if (m && !force) { try { const a = await rpc('student_acc', { p_sid: m.sid, p_pin: m.pin }); if (a && a.tg && !(a.pw && a.phone)) { setMe(Object.assign({}, m, { tg: true })); return } } catch (e) { } }
      return o.apply(this, arguments);
    };
    f.__gw = 1; window.stSecure = f;
  }

  /* =====================================================================
     2. streak freeze + server day log, 10. exam date (shared server call)
     ===================================================================== */
  const frzMax = () => G('frzmax', 0) || (prem() ? 2 : 1);
  const frzUsed = () => G('frz', []).filter(d => d > DAY() - 7).length;
  // a missed day (or two) right before today is covered by freezes, if there are enough left this week
  function autoFreeze() {
    const P = G('pdays', []), F = G('frz', []), all = new Set([...P, ...F]), t = DAY();
    if (!P.length || all.has(t - 1)) return [];
    let k = 0, d = t - 1; while (!all.has(d) && k < 3) { k++; d-- }
    if (!all.has(d) || k > frzMax() - frzUsed()) return [];
    const add = []; for (let i = 1; i <= k; i++) add.push(t - i);
    S('frz', [...F, ...add].slice(-60));
    return add;
  }
  let synced = false;
  async function serverSync(newFrz) {
    const m = me(); if (!m || !on()) return null;
    const today = G('pdays', []).includes(DAY()) && G('gwday', 0) !== DAY();
    if (!today && !(newFrz && newFrz.length) && synced) return null;
    let r = null;
    try {
      if (today || (newFrz && newFrz.length)) { r = await rpc('st_day', { p_sid: m.sid, p_pin: m.pin, p_frz: (newFrz || []).map(d2s), p_today: today }); if (today) S('gwday', DAY()) }
      const g = await rpc('st_grow_me', { p_sid: m.sid, p_pin: m.pin }); synced = true;
      // merge the days from other devices
      if (g) {
        const P = new Set(G('pdays', [])); (g.days || []).forEach(s => P.add(s2d(s))); S('pdays', [...P].sort((a, b) => a - b).slice(-200));
        const F = new Set(G('frz', [])); (g.frz || []).forEach(s => F.add(s2d(s))); S('frz', [...F].sort((a, b) => a - b).slice(-60));
        if (g.max) S('frzmax', g.max);
        if (g.exam !== undefined) {
          /* a date chosen in the onboarding before sign-up (brand/ux.js, mls_examPend) goes to the account once, so the bot reminders know it */
          const p = G('examPend', null); try { localStorage.removeItem('mls_examPend') } catch (e) { }
          /* a date the server did not take (no internet, server error) is sent again instead of being overwritten */
          const q = G('examRetry', null), again = q && q.sid === m.sid && (q.v === null || s2d(q.v) >= DAY());
          if (again) { S('exam', q.v); rpc('st_exam_set', { p_sid: m.sid, p_pin: m.pin, p_date: q.v }).then(() => { const n = G('examRetry', null); if (n && n.v === q.v) S('examRetry', null) }).catch(() => { }) }
          else if (!g.exam && p && s2d(p) >= DAY()) { S('exam', p); rpc('st_exam_set', { p_sid: m.sid, p_pin: m.pin, p_date: p }).catch(() => { }) }
          else S('exam', g.exam || null);
        }
        S('gwme', { tg: g.tg, push: g.push, at: Date.now() }); try { dispatchEvent(new Event('growsync')) } catch (e) { }
      }
      return g || r;
    } catch (e) { if (noFn(e.message)) synced = true; return null }
  }
  window.growTouch = () => { const m = me(); if (m && on() && G('gwday', 0) !== DAY()) setTimeout(() => serverSync(null), 1500) };
  function freezeToast(days) {
    const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
    const n = window.prepStreak ? prepStreak().n : 0; if (!n || cv() !== 'home') return;
    t.innerHTML = `<span class="pti">🧊</span><span><b>${T('A streak freeze was used', 'Muzlatish ishlatildi')}</b><small>${T(`You missed ${days.length === 1 ? 'a day' : days.length + ' days'}; your ${n}-day streak is safe.`, `${days.length === 1 ? 'Bir kun' : days.length + ' kun'} oʻtkazib yubordingiz, ${n} kunlik seriyangiz saqlandi.`)}</small></span>`;
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
  }

  function examCard() {
    const ex = G('exam', null), t = DAY(), n = ex ? s2d(ex) - t : null, live = ex && n >= 0;
    const gm = G('gwme', {}), m = me();
    const min = d2s(t), max = d2s(t + 400);
    const tip = n == null ? '' : n === 0 ? T('Today is the day. Good luck!', 'Bugun imtihon kuni. Omad!') : n <= 7 ? T('Last week: a mock every second day and your mistake book.', 'Oxirgi hafta: kun ora bitta mock va Xato daftari.') : n <= 30 ? T('Keep doing Today\'s 20 minutes every day.', 'Har kuni «Bugungi 20 daqiqa»ni bajaring.') : T('Plenty of time: build the habit now, 20 minutes a day.', 'Vaqt yetarli: hozirdan kuniga 20 daqiqa odat qiling.');
    const bot = m && on() && gm && gm.tg === false ? `<p class="note" style="margin:8px 0 0">${I('send')} ${T('Connect Telegram to get a message 30, 14, 7, 3 and 1 day before.', 'Telegramni ulang: 30, 14, 7, 3 va 1 kun qolganda xabar yuboramiz.')} <a href="#" data-go="account">${T('Connect', 'Ulash')}</a></p>` : m ? `<p class="note" style="margin:8px 0 0">${I('bell')} ${T('The bot reminds you 30, 14, 7, 3 and 1 day before.', 'Bot 30, 14, 7, 3 va 1 kun qolganda eslatadi.')}</p>` : '';
    return `<div class="card pdt" id="gwExam"><div class="pdl">${I('hourglass')}${T('Exam countdown', 'Imtihongacha')}</div>
      ${live ? `<div class="gw-ex"><div class="n">${n}<small>${T(n === 1 ? 'day' : 'days', 'kun')}</small></div><div style="flex:1;min-width:180px"><b>${fD(ex)}</b><p class="note" style="margin:2px 0 0">${tip}</p></div><button class="sm" id="gwExC">${T('Change', 'Oʻzgartirish')}</button></div>`
        : `<p class="note" style="margin:4px 0 10px">${ex ? T('Your exam date has passed. Set the next one.', 'Imtihon sanangiz oʻtib ketdi. Keyingisini kiriting.') : T('Write your exam date: we count the days and remind you.', 'Imtihon sanangizni kiriting: kunlarni sanaymiz va eslatib turamiz.')}</p>`}
      <form class="gw-row" id="gwExF" ${live ? 'hidden' : ''} style="margin-top:6px"><input type="date" id="gwExD" aria-label="${T('Exam date', 'Imtihon sanasi')}" min="${min}" max="${max}" value="${live ? ex : ''}" required><button class="pri" type="submit">${T('Save', 'Saqlash')}</button>${live ? `<button type="button" id="gwExX">${T('Remove', 'Olib tashlash')}</button>` : ''}</form>${bot}${window.RV && RV.sanalar ? `<p class="note" style="margin:8px 0 0">${I('calendar-days')} <a href="#" data-go="sanalar">${T('2027 exam dates and registration', '2027 imtihon sanalari va roʻyxat muddati')}</a></p>` : ''}${window.lzHas && lzHas('p10') ? `<p class="note" style="margin:8px 0 0">${I('calendar-days')} <a href="#" data-go="p10">${T('Plan for the last 10 days', 'Oxirgi 10 kun rejasi')}</a></p>` : ''}</div>`;
  }
  function bindExam() {
    const c = q$('#gwExC'), F = q$('#gwExF'); if (c && F) c.onclick = () => { F.hidden = false; c.hidden = true };
    const x = q$('#gwExX'); if (x) x.onclick = () => saveExam(null);
    if (F) F.onsubmit = e => { e.preventDefault(); const v = q$('#gwExD').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || s2d(v) < DAY()) return alertBox(T('Choose a future date.', 'Kelajakdagi sanani tanlang.')); saveExam(v) };
  }
  async function saveExam(v) {
    S('exam', v); const m = me();
    if (m && on()) { try { await rpc('st_exam_set', { p_sid: m.sid, p_pin: m.pin, p_date: v }); S('examRetry', null) } catch (e) { if (!noFn(e.message)) { S('examRetry', { sid: m.sid, v }); alertBox(errMsg(e)) } } }
    const box = q$('#gwExam'); if (box) { box.outerHTML = examCard(); bindExam() }
    examChip(); if (v && q$('#pdExamChip')) { const b = q$('#gwExam'); if (b) b.remove() } /* saved: the hero chip shows the countdown */
  }
  window.gwSaveExam = v => saveExam(v); /* the onboarding's exam date (brand/ux.js) for a signed-in student */
  /* compact home (2026-12-13): the exam countdown is a chip in the hero; tapping it opens the full card under the hero */
  function examChip() {
    const c = q$('#pdExamChip'); if (!c) return;
    const ex = G('exam', null), n = ex ? s2d(ex) - DAY() : null, live = ex && n >= 0;
    c.outerHTML = `<button type="button" id="pdExamChip" class="ex${live ? '' : ' exs'}" aria-expanded="${q$('#gwExam') ? 'true' : 'false'}">${I('hourglass')}${live ? (n === 0 ? T('Exam today', 'Imtihon bugun') : T(`Exam in ${n} ${n === 1 ? 'day' : 'days'}`, `Imtihongacha ${n} kun`)) : T('Exam date', 'Imtihon sanasi')}</button>`;
    q$('#pdExamChip').onclick = () => {
      const open = q$('#gwExam');
      if (open) { open.remove(); q$('#pdExamChip').setAttribute('aria-expanded', 'false'); return }
      const h = q$('section.pdh'); if (!h) return;
      h.insertAdjacentHTML('afterend', examCard()); bindExam(); const e = q$('#gwExam'); e.classList.add('gwexo'); e.querySelectorAll('.pri').forEach(x => x.classList.remove('pri')); /* the home keeps one main button */
      q$('#pdExamChip').setAttribute('aria-expanded', 'true'); const d = q$('#gwExD'); if (d && !d.closest('[hidden]')) d.focus();
    };
  }
  /* compact home: install / reminders are one small item in the section links row, not a card */
  function appLink() {
    const row = q$('#pdLinks'); if (!row || q$('#pdAppL') || inMini()) return;
    const inst = !standalone(), push = pushOK() && !(G('push', 0) && Notification.permission === 'granted');
    if ((!inst && !push) || G('appHide', 0) > Date.now()) return;
    row.insertAdjacentHTML('beforeend', `<button type="button" id="pdAppL"><span class="pdlki">${I(inst ? 'download' : 'bell')}</span><span>${inst ? T('App', 'Ilova') : T('Reminders', 'Eslatma')}</span></button>`);
    const b = q$('#pdAppL'); b.onclick = () => inst ? window.gwInstall() : pushOn(b);
  }

  function streakExtra() {
    const m = q$('.pdm-str'); if (m && !m.querySelector('.gfz')) { const F = new Set(G('frz', [])), wk = (DAY() + 3) % 7; m.querySelectorAll('.wkd i').forEach((el, i) => { if (F.has(DAY() - wk + i)) el.classList.add('fz') }); m.title = T(`Freezes left: ${Math.max(0, frzMax() - frzUsed())}/${frzMax()}. A missed day is covered automatically.`, `Muzlatish: ${Math.max(0, frzMax() - frzUsed())}/${frzMax()}. Oʻtkazib yuborilgan kun avtomatik saqlanadi.`); m.insertAdjacentHTML('beforeend', '<i class="gfz" hidden></i>') }
    const c = q$('.pd-str'); if (!c || c.querySelector('.gfz')) return;
    const F = new Set(G('frz', [])), wk = (DAY() + 3) % 7;
    c.querySelectorAll('.wkd i').forEach((el, i) => { const d = DAY() - wk + i; if (F.has(d)) { el.classList.add('fz'); el.title = T('Freeze', 'Muzlatish') } });
    const left = Math.max(0, frzMax() - frzUsed());
    const x = document.createElement('div'); x.className = 'gfz';
    x.innerHTML = `🧊 ${T('Freezes', 'Muzlatish')}: <b>${left}/${frzMax()}</b> <span style="flex-basis:100%">${T('A missed day is covered automatically.', 'Oʻtkazib yuborilgan kun avtomatik saqlanadi.')}</span>`;
    x.title = T(`One freeze a week (Premium: two). If you miss a day, the freeze keeps your streak.`, `Haftasiga bitta muzlatish (Premium: ikkita). Bir kun kira olmasangiz, seriyangiz saqlanib qoladi.`);
    c.appendChild(x);
  }

  /* =====================================================================
     8. PWA install + web push
     ===================================================================== */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e });
  window.addEventListener('appinstalled', () => { deferred = null; q$('#gwApp')?.remove() });
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const iOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /* Install: Chrome/Edge give a one-tap prompt (beforeinstallprompt). Every other browser (Safari, Samsung Internet,
     Yandex, Opera, Telegram/Instagram in-app browsers, or Chrome before it decides to offer the prompt) gets step-by-step help. */
  const UA = () => navigator.userAgent || '';
  const inApp = () => /Instagram|FBAN|FBAV|FB_IAB|Telegram|TgWebView|Line\/|Snapchat|TikTok|musical_ly|; wv\)/i.test(UA());
  const mobile = () => /Android|iPhone|iPad|iPod/i.test(UA()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.gwCanInstall = () => !inMini() && !standalone();
  function instHelp() {
    const u = UA(), url = location.origin + location.pathname;
    const k = (t, i) => `<span class="ib">${t}</span>`;
    let h, steps;
    if (inApp()) {
      h = T('Open the site in your browser', 'Saytni brauzerda oching');
      steps = [T('This page is open inside another app, which cannot install apps.', 'Sahifa boshqa ilova ichida ochilgan, u yerdan oʻrnatib boʻlmaydi.'),
        T(`Tap ${k('⋯')} or ${k('⋮')} at the top and choose ${k('Open in browser')}.`, `Tepadagi ${k('⋯')} yoki ${k('⋮')} ni bosing va ${k('Brauzerda ochish')} (Open in browser) ni tanlang.`),
        iOS() ? T('In Safari press Install again.', 'Safarida yana «Oʻrnatish»ni bosing.') : T('In Chrome press Install again.', 'Chromeda yana «Oʻrnatish»ni bosing.')];
    } else if (iOS()) {
      const saf = !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/i.test(u);
      h = T('Add CEFRprep to the Home Screen', 'CEFRprepni bosh ekranga qoʻshing');
      steps = [saf ? T(`Tap the Share button ${k('⬆️')} at the bottom of Safari.`, `Safari pastidagi Ulashish ${k('⬆️')} tugmasini bosing.`) : T(`Tap the Share button ${k('⬆️')} (in the address bar or the ${k('⋯')} menu).`, `Ulashish ${k('⬆️')} tugmasini bosing (manzil qatorida yoki ${k('⋯')} menyusida).`),
        T(`Scroll down and tap ${k('Add to Home Screen')}.`, `Pastga suring va ${k('Add to Home Screen')} (Bosh ekranga qoʻshish) ni bosing.`),
        T(`Tap ${k('Add')}. Open CEFRprep from the new icon.`, `${k('Add')} (Qoʻshish) ni bosing. Endi CEFRprepni yangi ikonkadan oching.`)];
      if (!saf) steps.unshift(T('If you do not see it, open this page in Safari.', 'Agar topilmasa, sahifani Safarida oching.'));
    } else if (/SamsungBrowser/i.test(u)) {
      h = T('Install in Samsung Internet', 'Samsung Internetda oʻrnatish');
      steps = [T(`Tap ${k('≡')} at the bottom right.`, `Pastki oʻngdagi ${k('≡')} ni bosing.`), T(`Tap ${k('+ Add page to')} → ${k('Home screen')}.`, `${k('+ Sahifani qoʻshish')} → ${k('Bosh ekran')} ni tanlang.`), T(`Tap ${k('Add')}.`, `${k('Qoʻshish')} ni bosing.`)];
    } else if (/YaBrowser|YaSearch/i.test(u)) {
      h = T('Install in Yandex Browser', 'Yandex Brauzerda oʻrnatish');
      steps = [T(`Tap ${k('⋮')} (menu).`, `${k('⋮')} (menyu) ni bosing.`), T(`Choose ${k('Add to Home screen')}.`, `${k('Bosh ekranga qoʻshish')} (Add to Home screen) ni tanlang.`), T(`Or open the site in Chrome for one-tap install.`, `Yoki saytni Chromeda oching: u yerda bir tugma bilan oʻrnatiladi.`)];
    } else if (/Firefox|FxAndroid/i.test(u)) {
      h = T('Install in Firefox', 'Firefoxda oʻrnatish');
      steps = [T(`Tap ${k('⋮')} (menu).`, `${k('⋮')} (menyu) ni bosing.`), T(`Choose ${k('Install')} or ${k('Add to Home screen')}.`, `${k('Install')} yoki ${k('Add to Home screen')} ni tanlang.`)];
    } else if (mobile()) {
      h = T('Install from the browser menu', 'Brauzer menyusidan oʻrnating');
      steps = [T(`Tap ${k('⋮')} at the top right of Chrome.`, `Chromening yuqori oʻng burchagidagi ${k('⋮')} ni bosing.`), T(`Choose ${k('Install app')} or ${k('Add to Home screen')}.`, `${k('Ilovani oʻrnatish')} (Install app) yoki ${k('Bosh ekranga qoʻshish')} ni tanlang.`), T(`Tap ${k('Install')}. The CEFRprep icon appears on your home screen.`, `${k('Oʻrnatish')} ni bosing. Bosh ekranda CEFRprep ikonkasi paydo boʻladi.`)];
    } else {
      h = T('Install on the computer', 'Kompyuterga oʻrnatish');
      steps = [T(`In Chrome or Edge click the install icon ${k('⊕')} at the right end of the address bar.`, `Chrome yoki Edgeda manzil qatorining oʻng chetidagi ${k('⊕')} belgisini bosing.`), T(`Or open the menu ${k('⋮')} → ${k('Cast, save and share')} → ${k('Install page as app')}.`, `Yoki ${k('⋮')} menyu → ${k('Saqlash va ulashish')} → ${k('Ilova sifatida oʻrnatish')}.`)];
    }
    const d = document.createElement('div'); d.id = 'gwIh'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div class="bx"><h3>${I('smartphone')} ${h}</h3><p class="note" style="margin:0">${T('The app opens full screen from an icon, with no app store.', 'Ilova ikonkadan toʻliq ekranda ochiladi, Play Market kerak emas.')}</p><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol><div class="row">${inApp() ? `<button class="pri" id="gwIhCp">${I('link')}${T('Copy link', 'Havolani nusxalash')}</button>` : ''}<button id="gwIhX">${T('Close', 'Yopish')}</button></div></div>`;
    q$('#gwIh')?.remove(); document.body.appendChild(d); if (window.prepModal) prepModal(d, { label: T('Install the app', 'Ilovani oʻrnatish'), close: () => d.remove() });
    d.onclick = e => { if (e.target === d || e.target.closest('#gwIhX')) d.remove() };
    const cp = q$('#gwIhCp'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(url); cp.textContent = '✅ ' + T('Copied', 'Nusxalandi') } catch (e) { window.rdCopyDlg && rdCopyDlg(url, T('Copy the link:', 'Havolani nusxalang:')) } };
  }
  window.gwInstall = async () => {
    if (deferred) {
      const ev = deferred; deferred = null;
      try { await ev.prompt(); const c = await ev.userChoice.catch(() => null); if (c && c.outcome === 'accepted') { q$('#gwApp')?.remove(); alertBox('✅ ' + T('Installed. Open CEFRprep from your home screen.', 'Oʻrnatildi. CEFRprepni bosh ekrandan oching.')) } return } catch (e) { }
    }
    instHelp();
  };
  document.addEventListener('click', e => { if (e.target.closest('#shInst')) { e.preventDefault(); q$('#psheet .shb')?.click(); window.gwInstall() } });
  /* 8b. an app installed while the site lived on github.io (2026-12-22). It opens the old address, is sent here, and the browser shows
     its https bar on top because this is another site for that app; nothing on the page can remove the bar, only a reinstall can.
     The old address marks such a window with ?oa=1 (index.html head). A card on the home and log-in pages opens the steps. The old
     window closes when the app is deleted, so the steps go on in the normal browser: ?reinst=1 opens them there. */
  const SITE_HOME = 'https://cefrprepxr.uz/';
  const oldApp = () => { try { return sessionStorage.getItem('mls_oldapp') === '1' } catch (e) { return false } };
  let reinst = false;
  (function () {
    let p; try { p = new URLSearchParams(location.search) } catch (e) { return }
    if (!p.has('oa') && !p.has('reinst')) return;
    try { if (p.get('oa') === '1' && document.referrer.indexOf('https://xurshidrasulov189-creator.github.io/') === 0) sessionStorage.setItem('mls_oldapp', '1') } catch (e) { }
    reinst = p.has('reinst'); p.delete('oa'); p.delete('reinst');
    try { history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash) } catch (e) { }
  })();
  function reinstSheet() {
    const inOld = oldApp(), tgAcc = !!(me() || {}).tg /* Telegram-only account: no password */, k = t => `<span class="ib">${t}</span>`;
    const del = iOS() ? T(`Delete the old app: press and hold its icon → ${k('Remove App')} or ${k('Delete Bookmark')}.`, `Eski ilovani oʻchiring: ikonkasini bosib turing → ${k('Remove App')} yoki ${k('Delete Bookmark')}.`)
      : mobile() ? T(`Delete the old app: press and hold its icon → ${k('Uninstall')}.`, `Eski ilovani oʻchiring: ikonkasini bosib turing → ${k('Oʻchirish')} (Uninstall).`)
        : T(`Delete the old app: at the top of ${inOld ? 'this' : 'the old app'} window press ${k('⋮')} → ${k('Uninstall CEFRprep')}.`, `Eski ilovani oʻchiring: ${inOld ? 'shu oynaning' : 'eski ilova oynasining'} tepasidagi ${k('⋮')} → ${k('Uninstall CEFRprep')} (Oʻchirish) ni bosing.`);
    const steps = inOld ? [T('Open the site in your browser with the button below.', 'Pastdagi tugma bilan saytni brauzerda oching.'), del, T(`On the page in the browser press ${k('Install')}.`, `Brauzerda ochilgan sahifada ${k('Oʻrnatish')} ni bosing.`)]
      : [del, T(`Press ${k('Install')} below.`, `Pastdagi ${k('Oʻrnatish')} tugmasini bosing.`)];
    const d = document.createElement('div'); d.id = 'gwIh'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'gwIhT');
    d.innerHTML = `<div class="bx"><h3 id="gwIhT">${I('smartphone')} ${T('Reinstall the app', 'Ilovani qayta oʻrnating')}</h3><p class="note" style="margin:0">${T('CEFRprep has moved to cefrprepxr.uz. Your account is safe.', 'CEFRprep cefrprepxr.uz manziliga koʻchdi. Akkauntingiz joyida.')} ${tgAcc ? T('If you are asked to log in, open CEFRprep from our Telegram bot @cefrzonemockstudentbot.', 'Kirish soʻralsa, CEFRprepni Telegramdagi @cefrzonemockstudentbot botimizdan oching.') : T('If you are asked to log in, use your phone number and password.', 'Kirish soʻralsa, telefon raqam va parolingizni yozing.')}</p><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol><div class="row">${inOld ? `<a class="btn pri" id="gwRiGo" href="${SITE_HOME}?reinst=1" target="_blank" rel="noopener">${I('globe')}${T('Open in the browser', 'Brauzerda ochish')}</a><button type="button" id="gwRiCp">${I('link')}${T('Copy link', 'Havolani nusxalash')}</button>` : `<button type="button" class="pri" id="gwRiIn">${I('download')}${T('Install', 'Oʻrnatish')}</button>`}<button type="button" id="gwIhX">${T('Close', 'Yopish')}</button></div></div>`;
    q$('#gwIh')?.remove(); document.body.appendChild(d); if (window.prepModal) prepModal(d, { label: T('Install the app', 'Ilovani oʻrnatish'), close: () => d.remove() });
    d.onclick = e => { if (e.target === d || e.target.closest('#gwIhX')) d.remove() };
    const cp = q$('#gwRiCp'), inb = q$('#gwRiIn');
    if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(SITE_HOME + '?reinst=1'); cp.textContent = T('Copied', 'Nusxalandi') } catch (e) { window.rdCopyDlg && rdCopyDlg(SITE_HOME + '?reinst=1', T('Copy the link:', 'Havolani nusxalang:')) } };
    if (inb) inb.onclick = () => { d.remove(); window.gwInstall() };
    (q$('#gwRiGo') || inb).focus({ preventScroll: true });
  }
  function oldAppCard() {
    let b = q$('#gwOld'); const v = cv(), show = oldApp() && (v === 'home' || v === 'account') && G('reinstHide', 0) < Date.now();
    if (!show) { if (b) b.hidden = true; return }
    if (!b) { b = document.createElement('div'); b.id = 'gwOld'; q$('#app').before(b) }
    b.hidden = false;
    b.innerHTML = `<div class="card"><span class="oi">${I('smartphone')}</span><div class="t"><b>${T('Reinstall the app', 'Ilovani qayta oʻrnating')}</b><small>${T('Then the address bar at the top goes away.', 'Shunda tepadagi manzil qatori chiqmaydi.')}</small></div><button type="button" id="gwOldGo">${T('How?', 'Qanday?')}</button><button type="button" id="gwOldX" aria-label="${T('Hide for 3 days', '3 kunga yashirish')}" title="${T('Hide for 3 days', '3 kunga yashirish')}">${I('x')}</button></div>`;
    q$('#gwOldGo').onclick = reinstSheet;
    q$('#gwOldX').onclick = () => { S('reinstHide', Date.now() + 3 * 864e5); b.hidden = true };
  }
  if (window.onRoute) window.onRoute(oldAppCard, true);
  const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let swReg = null;
  /* also inside the Telegram mini app (2026-12-14): the cached ?v= files make the second open much faster there too */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { scope: './' }).then(r => { swReg = r }).catch(() => { }) });
    navigator.serviceWorker.addEventListener && navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) go(String(e.data.go).replace(/^#/, '') || 'home') });
  }
  const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)) };
  async function pushOn(btn) {
    if (!pushOK()) return alertBox(iOS() && !standalone() ? T('On iPhone, first add CEFRprep to the Home Screen, open it from there and turn reminders on.', 'iPhone’da avval CEFRprepni «Bosh ekranga qoʻshing», oʻsha yerdan oching va eslatmalarni yoqing.') : T('This browser does not support notifications.', 'Bu brauzer bildirishnomalarni qoʻllamaydi.'));
    btn.disabled = true;
    try {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { btn.disabled = false; return alertBox(T('Notifications are blocked. Allow them in the browser settings.', 'Bildirishnomalar bloklangan. Brauzer sozlamalarida ruxsat bering.')) }
      const cfg = await rpc('grow_cfg', {});
      if (!cfg || !cfg.push) throw new Error('no key');
      const reg = swReg || await navigator.serviceWorker.register('sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(cfg.push) });
      const m = me();
      await rpc('push_save', { p_sid: m ? m.sid : null, p_pin: m ? m.pin : null, p_dev: (localStorage.getItem('mls_dev') || '').slice(0, 40), p_sub: sub.toJSON() });
      S('push', 1); const gm = G('gwme', {}); gm.push = true; S('gwme', gm);
      alertBox('🔔 ' + T('Reminders are on. You will get a notification when it is time to practise.', 'Eslatmalar yoqildi. Mashq vaqti kelganda bildirishnoma keladi.'));
      const c = q$('#gwApp'); if (c) c.outerHTML = appCard();
      bindApp();
    } catch (e) { btn.disabled = false; alertBox(noFn(e.message) || /no key/.test(e.message) ? T('Notifications are being set up. Try again later.', 'Bildirishnomalar sozlanmoqda. Keyinroq urinib koʻring.') : T('Could not turn on notifications. Try again later.', 'Bildirishnomani yoqib boʻlmadi. Keyinroq urinib koʻring.')) }
  }
  /* brand/funnel.js, the bot page: the way for a student without Telegram */
  window.gwPushCan = () => !inMini() && pushOK() && Notification.permission !== 'denied' && !(G('push', 0) && Notification.permission === 'granted') && !(iOS() && !standalone());
  window.gwPushOn = pushOn;
  function appCard() {
    if (inMini()) return '';
    const inst = !standalone(), push = pushOK() && !(G('push', 0) && Notification.permission === 'granted');
    if (!inst && !push) return '';
    if (G('appHide', 0) > Date.now()) return '';
    const ios = iOS();
    return `<div class="card ginst" id="gwApp" style="margin-top:14px"><span class="pdi" style="--c:#2f6fd6">${I('smartphone')}</span><div class="t"><b>${inst ? T('Install CEFRprep as an app', 'CEFRprepni ilova qilib oʻrnating') : T('Turn on practice reminders', 'Mashq eslatmalarini yoqing')}</b><p class="note" style="margin:2px 0 0">${inst ? (ios ? T('In Safari tap Share ⬆️ → "Add to Home Screen". Then open it from the icon: it works like an app and can send reminders.', 'Safarida Ulashish ⬆️ → «Add to Home Screen» (Bosh ekranga qoʻshish) ni bosing. Keyin ikonkadan oching: ilova kabi ishlaydi va eslatma yubora oladi.') : T('One tap: an icon on your home screen, full screen, no app store.', 'Bir tugma: bosh ekraningizda ikonka, toʻliq ekran, Play Market kerak emas.')) : T('A short notification when your streak is at risk or your exam is near.', 'Seriyangiz yoʻqolay deganda yoki imtihon yaqinlashganda qisqa bildirishnoma.')}</p></div>
      <div class="row" style="gap:8px">${inst ? `<button class="pri" id="gwInst">${I('download')}${T('Install', 'Oʻrnatish')}</button>` : ''}${push && !(ios && inst) ? `<button id="gwPush">${I('bell')}${T('Reminders', 'Eslatmalar')}</button>` : ''}<button id="gwAppX" title="${T('Hide', 'Yashirish')}" aria-label="${T('Hide', 'Yashirish')}">✕</button></div></div>`;
  }
  function bindApp() {
    const i = q$('#gwInst'); if (i) i.onclick = () => window.gwInstall();
    const p = q$('#gwPush'); if (p) p.onclick = () => pushOn(p);
    const x = q$('#gwAppX'); if (x) x.onclick = () => { S('appHide', Date.now() + 14 * 864e5); q$('#gwApp')?.remove() };
  }

  /* =====================================================================
     dashboard: exam card, freeze line, app card
     ===================================================================== */
  function strDraw() {
    const ms = q$('.pdm-str .pdmv'); if (ms && window.prepStreak) { const n = prepStreak().n; ms.innerHTML = `${n}<small> ${T(n === 1 ? 'day' : 'days', 'kun')}</small>`; const fl = q$('.pdh .achips .fl'); if (fl) fl.innerHTML = `${I('flame')}${n} ${T(n === 1 ? 'day' : 'days', 'kun')}` }
  }
  async function dash() {
    if (cv() !== 'home' || !q$('.pdg')) return;
    const fz = autoFreeze();
    const g = q$('.pdg');
    if (q$('#pdExamChip')) examChip(); else if (!q$('#gwExam')) { g.insertAdjacentHTML('afterend', examCard()); bindExam() }
    streakExtra();
    if (q$('#pdLinks')) appLink(); else if (!q$('#gwApp')) { const h = appCard(); if (h) { (q$('#gwExam') || g).insertAdjacentHTML('afterend', h); bindApp() } }
    if (fz.length) { strDraw(); let k = 0; const f = () => q$('#phello') && ++k < 40 ? setTimeout(f, 500) : freezeToast(fz); setTimeout(f, 900) } /* not under the opening greeting */
    const r = await serverSync(fz);
    if (r && cv() === 'home' && q$('.pdg')) {
      const e = q$('#gwExam'); if (e) { e.outerHTML = examCard(); bindExam(); q$('#gwExam').classList.add('gwexo') } examChip();
      strDraw();
      const sc = q$('.pd-str'); if (sc && window.prepStreak) { const v = sc.querySelector('.pdv'); const n = prepStreak().n; if (v) v.innerHTML = `${n}<small> ${T(n === 1 ? 'day' : 'days', 'kun')}</small>`; const old = sc.querySelector('.gfz'); if (old) old.remove(); sc.querySelectorAll('.wkd i').forEach((el, i) => { const d = DAY() - (DAY() + 3) % 7 + i; el.classList.toggle('on', G('pdays', []).includes(d)) }); streakExtra() }
    }
  }
  const pe = window.prepExtra;
  window.prepExtra = function (where) {
    if (pe) try { pe.apply(this, arguments) } catch (e) { console.warn(e) }
    if (where === 'dashboard') setTimeout(() => dash().catch(e => console.warn('gw dash', e)), 0);
  };

  /* =====================================================================
     6. Speaking practice feedback: 4 criteria, weakest one, 3 phrases, C1 sample
     ===================================================================== */
  const CRN = () => ({ fc: T('Fluency & coherence', 'Ravonlik va izchillik'), lr: T('Vocabulary', 'Soʻz boyligi'), gra: T('Grammar', 'Grammatika'), p: T('Pronunciation', 'Talaffuz') });
  window.pfbCrit = function (f) {
    if (!f || !f.crit || typeof f.crit !== 'object') return '';
    const N = CRN(), K = ['fc', 'lr', 'gra', 'p'].filter(k => f.crit[k] != null);
    if (!K.length) return '';
    const weak = f.weak && f.crit[f.weak] != null ? f.weak : K.reduce((a, b) => (+f.crit[b] < +f.crit[a] ? b : a));
    let h = `<h4>📊 ${T('Your answer by the 4 criteria', '4 ta mezon boʻyicha javobingiz')}</h4><div class="gcr">` + K.map(k => { const v = Math.max(0, Math.min(9, +f.crit[k] || 0)); return `<div class="${k === weak ? 'w' : ''}"><span>${N[k]}${k === weak ? ' ⚠️' : ''}</span><i><b style="width:${v / 9 * 100}%"></b></i><span>${v}</span></div>` }).join('') + `</div>`;
    const ph = (f.weak_phr || []).slice(0, 3).map(x => typeof x === 'string' ? { en: x } : x).filter(x => x && x.en);
    h += `<div class="gwk"><h4>🎯 ${T('Weakest criterion', 'Eng zaif mezon')}: ${N[weak]}</h4>${f.weak_uz ? `<p style="margin:0 0 6px">${esc(f.weak_uz)}</p>` : ''}${ph.length ? `<b style="font-size:14px">${T('3 phrases that fix it', 'Uni yaxshilaydigan 3 ta ibora')}:</b>` + ph.map(x => `<div class="gph"><button type="button" class="gsay" data-t="${esc(x.en)}" title="${T('Listen', 'Tinglash')}">🔊</button><span><b>${esc(x.en)}</b>${x.uz ? `<br><span class="note">${esc(x.uz)}</span>` : ''}</span></div>`).join('') : ''}</div>`;
    if (f.c1_answer) h += `<h4>⭐ ${T('C1-level sample answer', 'C1 darajadagi javob namunasi')} <button type="button" class="gsay" data-t="${esc(f.c1_answer)}" title="${T('Listen', 'Tinglash')}">🔊</button></h4><p class="gc1">${esc(f.c1_answer)}</p>`;
    // the 3 phrases also go to "My words"
    try { if (ph.length && typeof store !== 'undefined') { const L = store.get('fbphr', []), seen = new Set(L.map(x => x.id)); ph.forEach(x => { const id = 'f:' + x.en.toLowerCase().slice(0, 60); if (!seen.has(id) && x.en.length <= 90) { seen.add(id); L.unshift({ id, w: x.en, uz: x.uz || '', ex: '' }) } }); store.set('fbphr', L.slice(0, 60)) } } catch (e) { }
    return h;
  };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.gsay'); if (b) { e.preventDefault(); speak(b.dataset.t || '') } });

  /* =====================================================================
     5. certificates with a QR code
     ===================================================================== */
  const site = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const certUrl = c => site() + '?cert=' + encodeURIComponent(c);
  function qrSvg(text) {
    if (typeof qrcode !== 'function') return '';
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let p = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#0f2a4a"/></svg>`;
  }
  const SKN = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' };
  function certHTML(c, verify) {
    const dt = String(c.created_at || '').slice(0, 10);
    return `${verify ? `<div class="gok">✅ ${T('Genuine certificate: it is in the CEFRprep database.', 'Haqiqiy sertifikat: CEFRprep bazasida mavjud.')} ${T('Code', 'Kod')}: ${esc(c.code)}</div>` : ''}
    <div class="gcert" id="gwCert"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">${window.prepMark ? prepMark(40, true) : '<b>CEFRprep</b>'}<span class="mut" style="font-size:13px">${T('Certificate no.', 'Sertifikat raqami')} <b style="color:#0f2a4a">${esc(c.code)}</b></span></div>
      <h1>${T('Mock exam certificate', 'Mock imtihon sertifikati')}</h1><div class="mut">Multilevel (CEFR) · ${SKN[c.skill] || esc(c.skill)} · ${T('full mock', 'toʻliq mock')}${c.test ? ' · Test ' + esc(c.test) : ''}</div>
      <div class="nm">${esc(c.name)}</div><div class="mut">${T('completed the full mock test on CEFRprep', 'CEFRprep platformasida toʻliq mock testni topshirdi')}</div>
      <div class="sc"><div><div class="mut" style="font-size:13px">${T('Score (estimate)', 'Ball (taxminiy)')}</div><div class="v">${+c.score}<small>/75</small></div></div><div><div class="mut" style="font-size:13px">${T('Level', 'Daraja')}</div><span class="lv">${esc(c.lvl === 'below B1' ? T('below B1', 'B1 dan past') : c.lvl)}</span></div>${c.tot ? `<div><div class="mut" style="font-size:13px">${T('Correct answers', 'Toʻgʻri javoblar')}</div><div style="font-size:28px;font-weight:800">${+c.c}/${+c.tot}</div></div>` : ''}</div>
      <div class="ft"><div><div class="mut" style="font-size:13px">${T('Date', 'Sana')}</div><b>${dt ? fD(dt) : ''}</b><p class="mut" style="font-size:12px;max-width:430px;margin:10px 0 0">${T('This is a CEFRprep practice (mock) result, not the official Multilevel certificate. Scan the QR code to check it.', 'Bu CEFRprep mashq (mock) natijasi, rasmiy Multilevel sertifikati emas. Tekshirish uchun QR kodni skanerlang.')}</p></div>
      <div class="qr">${qrSvg(certUrl(c.code))}<div>${T('Scan to verify', 'Tekshirish uchun skanerlang')}</div></div></div></div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:14px">${!verify ? `<button class="pri" id="gwPrint">${I('download')}${T('Save as PDF / print', 'PDF qilib saqlash / chop etish')}</button><button id="gwShare">${I('send')}${T('Share the link', 'Havolani ulashish')}</button><button data-go="certs">${T('All my certificates', 'Barcha sertifikatlarim')}</button>` : `<button class="pri" data-go="home">${T('Open CEFRprep', 'CEFRprepni ochish')}</button>`}</div>`;
  }
  function bindCert(c) {
    const p = q$('#gwPrint'); if (p) p.onclick = () => window.print();
    const s = q$('#gwShare'); if (s) s.onclick = async () => {
      const u = certUrl(c.code), txt = T(`My CEFRprep mock result: ${+c.score || 0}/75 (${c.lvl})`, `CEFRprep mock natijam: ${+c.score || 0}/75 (${c.lvl})`);
      try { if (navigator.share) return await navigator.share({ title: 'CEFRprep', text: txt, url: u }) } catch (e) { return }
      if (window.rdCopy) rdCopy(u)
    };
  }
  RV.cert = async function (code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    app.innerHTML = skel(3);
    const qr = window.loadQR ? window.loadQR().catch(() => { }) : null; /* qr.js loads on demand (index.html, 2026-12-16) */
    let c = null, err = '';
    try { c = await rpc('cert_get', { p_code: code }) } catch (e) { err = e.message || 'error' }
    await qr;
    if (cv() !== 'cert') return;
    const mine = c && me() && c.name === me().name && G('certs', []).includes(c.code);
    if (!c && err && !noFn(err)) { /* the server did not answer: that says nothing about the certificate */
      app.innerHTML = `<div class="card" style="max-width:640px;margin:0 auto;text-align:center"><h1 style="font-size:24px">${T('Could not check right now', 'Hozir tekshirib boʻlmadi')}</h1><p>${T('The certificate was not checked: there is no answer from the server. Try again in a minute.', 'Sertifikat tekshirilmadi: serverdan javob kelmadi. Bir daqiqadan keyin qayta urinib koʻring.')}</p><div class="row" style="justify-content:center"><button class="pri" type="button" id="gwCertR">${T('Try again', 'Qayta urinish')}</button></div></div>`;
      q$('#gwCertR').onclick = () => RV.cert(code); return }
    if (!c) { app.innerHTML = `<div class="gbad">❌ ${noFn(err) ? T('Certificates are being set up.', 'Sertifikatlar sozlanmoqda.') : T(`No certificate with the code ${esc(code)} was found. It may be fake or mistyped.`, `${esc(code)} kodli sertifikat topilmadi. U soxta yoki kod notoʻgʻri yozilgan boʻlishi mumkin.`)}</div><div class="row" style="justify-content:center"><button class="pri" data-go="home">${T('Open CEFRprep', 'CEFRprepni ochish')}</button></div>`; return }
    app.innerHTML = certHTML(c, !mine); bindCert(c);
  };
  RV.certs = async function () {
    const m = me(); if (!m) { store.set('afterLogin', 'certs'); return go('account') }
    app.innerHTML = skel(2);
    let L = [], bad = null; try { L = await live(rpc('cert_mine', { p_sid: m.sid, p_pin: m.pin })) || [] } catch (e) { bad = e }
    if (cv() !== 'certs') return;
    if (bad && !noFn(bad.message)) { app.innerHTML = `<div class="card" style="max-width:640px;margin:0 auto"><h1 style="font-size:24px">${T('My certificates', 'Sertifikatlarim')}</h1><p>${esc(errMsg(bad))}</p><p class="note">${T('Your certificates are safe, they just could not be loaded.', 'Sertifikatlaringiz joyida, faqat hozir yuklanmadi.')}</p><button class="pri" data-go="certs">${T('Try again', 'Qayta urinish')}</button></div>`; return }
    app.innerHTML = `<div style="max-width:820px;margin:0 auto"><div class="xhd"><span class="xhi">${I('award')}</span><div><h1>${T('My certificates', 'Sertifikatlarim')}</h1><p class="note">${T('Finish a full Reading or Listening mock to get a certificate with a QR code that anyone can check.', 'Toʻliq Reading yoki Listening mockni yakunlang: istalgan odam tekshira oladigan QR kodli sertifikat olasiz.')}</p></div></div>
      ${L.length ? L.map(c => `<button class="card" style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;margin-bottom:10px" data-go="cert" data-id="${esc(c.code)}"><span class="pdi" style="--c:#16a06a">${I('award')}</span><span style="flex:1"><b>${SKN[c.skill] || esc(c.skill)} · ${+c.score}/75 · ${esc(c.lvl)}</b><small class="note" style="display:block">${fD(String(c.created_at).slice(0, 10))} · ${esc(c.code)}</small></span>${I('arrow-right')}</button>`).join('')
        : `<div class="card"><p style="margin:0 0 12px">${T('No certificates yet.', 'Hali sertifikat yoʻq.')}</p><div class="row"><button class="pri" data-go="reading">Reading mock</button><button data-go="listening">Listening mock</button></div></div>`}</div>`;
  };
  async function issueCert(btn, d) {
    const m = me(); if (!m) { store.set('afterLogin', d.skill); return go('account') }
    btn.disabled = true;
    try {
      const c = await rpc('cert_issue', { p_sid: m.sid, p_pin: m.pin, p_skill: d.skill, p_test: String(d.t), p_c: d.c, p_tot: d.tot, p_score: d.s75, p_lvl: d.lvl });
      const L = G('certs', []); if (!L.includes(c.code)) { L.push(c.code); S('certs', L.slice(-50)) }
      go('cert', c.code);
    } catch (e) { btn.disabled = false; alertBox(noFn(e.message) ? T('Certificates are being set up. Try again later.', 'Sertifikatlar sozlanmoqda. Keyinroq urinib koʻring.') : errMsg(e)) }
  }
  const lvl75 = s => s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : 'below B1';
  function certBanner(skill) {
    const E = skill === 'reading' ? (typeof RD !== 'undefined' && RD.E) : (typeof LS !== 'undefined' && LS.E);
    if (!E || !E.rev || E.mode !== 'mock' || !E.tot || q$('#gwCertB')) return;
    /* no certificate offer for a mostly blank mock (0/75 certificates are useless and look broken) */
    const answered = Object.keys(E.ans || {}).filter(k => E.ans[k]).length; if (answered < Math.ceil(E.tot / 2) || !E.score) return;
    const s75 = window.rl75 ? rl75(E.score, 35) : Math.round(E.score / 35 * 75), d = { skill, t: E.t.id, c: E.score, tot: E.tot, s75, lvl: lvl75(s75) };
    const b = document.createElement('div'); b.className = 'card ubn'; b.id = 'gwCertB';
    b.innerHTML = `<div class="ubr"><span class="ubi">${I('award')}</span><span><b>${T('Get your mock certificate', 'Mock sertifikatingizni oling')}: ${s75}/75 · ${d.lvl === 'below B1' ? T('below B1', 'B1 dan past') : d.lvl} (${T('estimate', 'taxminiy')})</b><small>${T('With a QR code: parents and teachers can check it.', 'QR kod bilan: ota-ona va oʻqituvchilar tekshira oladi.')}</small></span><button class="pri" id="gwCertGo">${I('award')}${T('Get certificate', 'Sertifikat olish')}</button></div>`;
    const w = app.firstElementChild; (w || app).insertBefore(b, w ? w.firstChild : null);
    b.querySelector('#gwCertGo').onclick = e => issueCert(e.currentTarget, d);
  }
  function wrapRes(name, skill) { const o = window[name]; if (typeof o !== 'function' || o.__gw) return; const f = function () { const r = o.apply(this, arguments); try { certBanner(skill) } catch (e) { console.warn('gw cert', e) } return r }; f.__gw = 1; Object.keys(o).forEach(k => { f[k] = o[k] }); window[name] = f }

  /* =====================================================================
     7. learning-centre (B2B) page
     ===================================================================== */
  RV.centers = function () {
    app.innerHTML = `<div class="gb2">
     <div class="hero"><span class="xtag" style="background:#3ddc9733;color:#3ddc97">${I('building-2')} ${T('For learning centres', 'Oʻquv markazlari uchun')}</span><h1>${T('CEFRprep Premium for your whole group', 'Butun guruhingiz uchun CEFRprep Premium')}</h1><p>${T('Your students practise Reading, Listening, Writing and Speaking every day at home; you see who practises and how their scores grow.', 'Oʻquvchilaringiz uyda har kuni Reading, Listening, Writing va Speaking mashq qiladi; siz kim mashq qilayotganini va balli qanday oʻsayotganini koʻrasiz.')}</p></div>
     <div class="grid">
      <div class="card">${I('book-open')}<b>${T('70 tests in every skill', 'Har bir koʻnikmada 70 ta test')}</b><span class="note">${T('Reading, Listening, Writing, Speaking in the real exam format, with explanations.', 'Haqiqiy imtihon formatidagi Reading, Listening, Writing, Speaking, izohlari bilan.')}</span></div>
      <div class="card">${I('mic')}<b>${T('Instant Speaking and Writing feedback', 'Speaking va Writing boʻyicha darhol feedback')}</b><span class="note">${T('4 criteria, the weakest one, phrases to fix it and a C1 sample answer.', '4 ta mezon, eng zaif mezon, uni tuzatadigan iboralar va C1 javob namunasi.')}</span></div>
      <div class="card">${I('calendar-days')}<b>${T('A plan and reminders', 'Reja va eslatmalar')}</b><span class="note">${T('Today\'s 20 minutes, streaks, exam countdown and Telegram reminders keep students practising.', '«Bugungi 20 daqiqa», seriya, imtihon hisobi va Telegram eslatmalar oʻquvchini mashqda ushlab turadi.')}</span></div>
      <div class="card">${I('chart-column')}<b>${T('A monthly report for the centre', 'Markaz uchun oylik hisobot')}</b><span class="note">${T('Excel: every student\'s activity, test scores and level.', 'Excel: har bir oʻquvchining faolligi, test ballari va darajasi.')}</span></div>
      <div class="card">${I('award')}<b>${T('Mock certificates with QR', 'QR kodli mock sertifikatlar')}</b><span class="note">${T('Parents can check each result themselves.', 'Ota-onalar natijani oʻzlari tekshira oladi.')}</span></div>
      <div class="card">${I('wallet')}<b>${T('One contract, one payment', 'Bitta shartnoma, bitta toʻlov')}</b><span class="note">${T('Pay once for 10 to 50+ students instead of each student paying.', 'Har bir oʻquvchi alohida toʻlamaydi: 10 tadan 50 tagacha va undan koʻp oʻquvchi uchun bir marta toʻlov.')}</span></div>
     </div>
     <div class="grid">
      <div class="card"><h3 style="margin-top:0">${T('How it works', 'Qanday ishlaydi')}</h3><ol class="steps">
        <li><span>${T('You send the list: students\' names and phone numbers.', 'Siz roʻyxat yuborasiz: oʻquvchilarning ism-familiyasi va telefon raqami.')}</span></li>
        <li><span>${T('We turn on Premium for all of them on the same day.', 'Biz hammasiga bir kunda Premium yoqib beramiz.')}</span></li>
        <li><span>${T('Students log in with their phone or Telegram and start.', 'Oʻquvchilar telefon raqami yoki Telegram orqali kirib boshlaydi.')}</span></li>
        <li><span>${T('Every month you get the progress report.', 'Har oy natijalar hisobotini olasiz.')}</span></li></ol></div>
      <div class="card"><h3 style="margin-top:0">${T('Price', 'Narx')}</h3><div class="price" id="gwB2bP">35 000 ${T('soʻm', 'soʻm')}</div><p class="note" style="margin:2px 0 10px">${T('per student per month, from 80 students', '1 oʻquvchi uchun oyiga, 80 ta va undan koʻp oʻquvchi boʻlsa')}</p><div class="price" style="font-size:24px">49 000 ${T('soʻm', 'soʻm')}</div><p class="note" style="margin:2px 0 0">${T('per student per month, fewer than 80 students', '1 oʻquvchi uchun oyiga, 80 tadan kam oʻquvchi boʻlsa')}</p></div>
     </div>
     <div class="card" style="margin-top:14px"><h3 style="margin-top:0">${I('handshake')} ${T('Send a request', 'Soʻrov qoldiring')}</h3><p class="note" style="margin-top:0">${T('We will call you within a day.', 'Bir kun ichida qoʻngʻiroq qilamiz.')}</p>
      <form id="gwB2b"><label for="gbC">${T('Centre name', 'Markaz nomi')}</label><input id="gbC" maxlength="120" required placeholder="${T('e.g. Smart English, Fergana', 'masalan: Smart English, Fargʻona')}">
       <label for="gbN">${T('Your name', 'Ismingiz')}</label><input id="gbN" maxlength="80" autocomplete="name">
       <label for="gbP">${T('Phone number', 'Telefon raqam')}</label><div style="display:flex;gap:8px;align-items:center"><span class="pill" style="font-size:16px;padding:10px 12px">+998</span><input id="gbP" inputmode="tel" maxlength="14" placeholder="90 123 45 67" autocomplete="tel-national" required></div>
       <label for="gbS">${T('How many students?', 'Nechta oʻquvchi?')}</label><input id="gbS" type="number" min="1" max="5000" inputmode="numeric" placeholder="30">
       <label for="gbX">${T('Comment (optional)', 'Izoh (ixtiyoriy)')}</label><input id="gbX" maxlength="500">
       <p class="note" id="gbE" role="alert" style="color:var(--red);min-height:20px;margin:4px 0"></p><button class="pri big" type="submit">${I('send')}${T('Send the request', 'Soʻrovni yuborish')}</button></form></div></div>`;
    const F = q$('#gwB2b');
    F.onsubmit = async e => {
      e.preventDefault(); const er = q$('#gbE'), ph = q$('#gbP').value.replace(/\D/g, '').replace(/^998(?=\d{9}$)/, '');
      if (q$('#gbC').value.trim().length < 2) return er.textContent = T('Write the centre name.', 'Markaz nomini yozing.');
      if (!/^\d{9}$/.test(ph)) return er.textContent = T('Write 9 digits, e.g. 90 123 45 67.', '9 ta raqam yozing, masalan: 90 123 45 67.');
      const b = F.querySelector('button[type=submit]'); b.disabled = true; er.textContent = '';
      try {
        await rpc('b2b_lead', { p_center: q$('#gbC').value.trim(), p_person: q$('#gbN').value.trim(), p_phone: ph, p_n: +q$('#gbS').value || null, p_note: q$('#gbX').value.trim() });
        F.outerHTML = `<div class="gok">✅ ${T('Thank you! We received your request and will call you soon.', 'Rahmat! Soʻrovingiz qabul qilindi, tez orada qoʻngʻiroq qilamiz.')}</div>`;
      } catch (x) { b.disabled = false; er.textContent = noFn(x.message) ? T('Requests are being set up. Please try again later.', 'Soʻrovlar sozlanmoqda. Keyinroq urinib koʻring.') : errMsg(x) }
    };
  };
  // a small link to the centres page under the Premium page
  function wrapPremium() {
    const o = RV.premium; if (typeof o !== 'function' || o.__gw) return;
    const f = async function () { const r = await o.apply(this, arguments); try { if (cv() === 'premium' && !q$('#gwB2bL')) app.insertAdjacentHTML('beforeend', `<button class="card" id="gwB2bL" data-go="centers" style="display:flex;gap:14px;align-items:center;width:100%;max-width:1000px;margin:16px auto 0;text-align:left"><span class="pdi" style="--c:#0f2a4a">${I('building-2')}</span><span style="flex:1"><b>${T('Are you a learning centre?', 'Oʻquv markazimisiz?')}</b><small class="note" style="display:block">${T('Premium for the whole group in one payment.', 'Butun guruh uchun bitta toʻlovda Premium.')}</small></span>${I('arrow-right')}</button>`) } catch (e) { } return r };
    f.__gw = 1; RV.premium = f;
  }

  /* 1c. one account in the mini app AND on the website (2026-12-15, tools/handoff_1215.sql).
     The mini app sends students to the website (payment, microphone …). That is another browser, so the website did
     not know them and asked to sign up again (Telegram accounts have no password at all). Now the mini app gets a
     one-time code (st_handoff, 10 min, single use) and opens the site with ?h=CODE; the site swaps it for its own
     session key (st_handoff_use) and removes the code from the address bar at once.
     The code is fetched in advance, so the tap itself opens the link right away (Telegram wants openLink in the tap). */
  let hoCode = null, hoAt = 0, hoBusy = null;
  const HO_HASH = location.hash;                    // read before the router changes it (this file loads before app.js)
  function hoPrefetch() {
    const m = me(); if (!m || !m.pin || !on() || !inMini()) return Promise.resolve(null);
    if (hoCode && Date.now() - hoAt < 8 * 6e4) return Promise.resolve(hoCode);
    if (hoBusy) return hoBusy;
    hoBusy = rpc('st_handoff', { p_sid: m.sid, p_pin: m.pin }).then(c => { hoCode = typeof c === 'string' ? c : null; hoAt = Date.now(); return hoCode }).catch(() => null).finally(() => { hoBusy = null });
    return hoBusy;
  }
  function siteUrl(hash, src, code) {
    const u = new URL(location.href.split('#')[0]); u.search = '';
    if (src) u.searchParams.set('src', src);
    if (code) u.searchParams.set('h', code);
    return u.toString() + (hash ? '#' + String(hash).replace(/^#/, '') : '');
  }
  function openUrl(u) { try { const W = tgWA(); if (W && W.openLink) W.openLink(u); else window.open(u, '_blank') } catch (e) { window.open(u, '_blank') } }
  // open the website logged in as the same student (falls back to a plain link when the code is not ready)
  window.prepOpenSite = function (hash, src) {
    const fresh = hoCode && Date.now() - hoAt < 9 * 6e4 ? hoCode : null;
    hoCode = null;                                    // single use
    if (hash === undefined) hash = cv();             // never copy location.hash: in the mini app it carries tgWebAppData
    if (/tgWebApp/.test(String(hash || ''))) hash = '';
    openUrl(siteUrl(hash, src || 'tgout', fresh));
    setTimeout(hoPrefetch, 1500);                     // ready for the next tap
  };
  window.prepHoPrefetch = hoPrefetch;
  function hoAsk(cur, nw) {
    return new Promise(res => {
      const o = document.createElement('div'); o.id = 'gwIh'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
      o.innerHTML = !cur ? `<div class="bx"><h3>${T('Open this account?', 'Shu akkaunt ochilsinmi?')}</h3>
       <p class="note" style="margin:8px 0">${nw ? T('This link opens the account of', 'Bu havola shu akkauntni ochadi:') + ` <b>${esc(nw)}</b>. ` : ''}${T('Open it only if it is yours.', 'Faqat oʻzingizniki boʻlsa oching.')}</p>
       <div class="row"><button class="pri" type="button" data-y>${T('Yes, it is mine', 'Ha, bu meniki')}</button><button type="button" data-n>${T('No', 'Yoʻq')}</button></div></div>` : `<div class="bx"><h3>${T('Switch account?', 'Akkauntni almashtirasizmi?')}</h3>
       <p class="note" style="margin:8px 0">${T('This browser is logged in as', 'Bu brauzerda ochiq akkaunt:')} <b>${esc(cur || '')}</b>.<br>${T('Your Telegram app account:', 'Telegram ilovangizdagi akkaunt:')} <b>${esc(nw || '')}</b>.</p>
       <div class="row"><button class="pri" type="button" data-y>${T('Switch', 'Almashtirish')}</button><button type="button" data-n>${T('Stay', 'Qolish')}</button></div></div>`;
      const done = v => { o.remove(); res(v) };
      o.querySelector('[data-y]').onclick = () => done(true); o.querySelector('[data-n]').onclick = () => done(false);
      o.onclick = e => { if (e.target === o) done(false) };
      document.body.appendChild(o); if (window.prepModal) prepModal(o, { label: cur ? T('Switch account?', 'Akkauntni almashtirasizmi?') : T('Open this account?', 'Shu akkaunt ochilsinmi?'), close: () => done(false) }); else o.querySelector('[data-y]').focus();
    });
  }
  /* mv: the student comes from the old github.io address (index.html head, 2026-12-22).
     1 = with a login code, 0 = nobody was logged in there, 2 = the code could not be made (slow internet).
     The old address never replaces an account that is open here, and does nothing after "Chiqish" (log out) in this browser. */
  const mvNote = (t, s) => { const d = document.createElement('div'); d.className = 'ptoast'; d.setAttribute('role', 'status'); d.innerHTML = `<span class="pti">${I('user')}</span><span><b>${t}</b><small>${s}</small></span>`; document.body.appendChild(d); setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 5800) };
  async function hoConsume() {
    let p; try { p = new URLSearchParams(location.search) } catch (e) { return }
    const c = p.get('h'), mv = p.get('mv'); if (!c && mv === null) return;
    p.delete('h'); p.delete('mv');
    try { history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash) } catch (e) { }
    if (mv !== null && (me() || G('mvoff', 0))) return;
    if (!c) {
      if (mv === '0') { S('mvno', 1); go('account'); mvNote(T('No account found on this device', 'Bu qurilmada akkaunt topilmadi'), T('Log in with your phone number and password.', 'Telefon raqam va parolingiz bilan kiring.')) }
      else { go('account'); mvNote(T('The internet is slow', 'Internet sekin'), T('Try again, or log in with your phone number.', 'Qayta urinib koʻring yoki telefon raqam bilan kiring.')) }
      return;
    }
    if (!/^[0-9a-f]{64}$/.test(c) || !on()) return;
    const B = document.body, unhold = () => B.classList.remove('gwtgw');
    B.classList.add('gwtgw'); setTimeout(unhold, 2500);   // no sign-up page flash while the code is checked
    const m = me(); let r = null, sw = null;
    try {
      if (m) {
        // another account (or the same one) is already open in this browser: never swap it silently
        const pk = await rpc('st_handoff_peek', { p_code: c }).catch(() => null);
        if (!pk || !pk.sid) return;
        if (pk.sid === m.sid) { unhold(); rpc('st_handoff_use', { p_code: c, p_sid: m.sid }).catch(() => { }); return }
        unhold();
        if (!(await hoAsk(m.name, pk.name))) return;
        sw = m;
      }
      /* a guest is asked too (2026-12-24): a link made by somebody else must not quietly put this phone into his account.
         Only the real move from the old address, which the browser itself confirms, goes on without a question. */
      else if (!(mv === '1' && document.referrer.indexOf('https://xurshidrasulov189-creator.github.io/') === 0)) {
        let pk = null, ans = false; try { pk = await rpc('st_handoff_peek', { p_code: c }); ans = true } catch (e) { }
        if (ans && (!pk || !pk.sid)) return; // used or old code
        unhold(); if (!(await hoAsk('', pk ? pk.name : ''))) return; if (me()) return;
      }
      r = await rpc('st_handoff_use', { p_code: c });
    } catch (e) { console.warn('gw handoff', e.message) } finally { unhold() }
    if (!r || !r.sid || !r.tok) return sw ? alertBox(T('The account was not switched. Open the link again.', 'Akkaunt almashmadi. Havolani qaytadan oching.')) : undefined;
    if (sw) { /* the first account's progress leaves with it (brand/sync.js), then its key is ended */
      if (window.syncLeave) await Promise.race([syncLeave(sw), new Promise(z => setTimeout(z, 4000))]);
      if (/^k:/.test(sw.pin || '')) rpc('student_logout', { p_sid: sw.sid, p_pin: sw.pin }).catch(() => { });
    }
    setMe({ sid: r.sid, pin: r.tok, name: r.name, group: r.group, phone: r.phone, tg: !(r.pw && r.phone) });
    try { store.set('lastName', r.name); store.set('authMode', 'in'); localStorage.removeItem('mls_tgauto'); localStorage.removeItem('mls_meCache'); localStorage.removeItem('mls_afterLogin') } catch (e) { }
    try { if (typeof RD !== 'undefined') RD.me = null } catch (e) { }
    try { navUpdate() } catch (e) { }
    if (window.prepEv) try { prepEv(mv ? 'mv_in' : 'tg_handoff') } catch (e) { }
    if (mv) S('mvd', 1);   // this browser also has a login on the old address: app.js ends it on log out
    // open the page the mini app asked for, only from the router's own list
    const h = /tgWebApp/.test(HO_HASH) ? '' : HO_HASH.replace(/^#/, ''), [view] = h.split('/');
    const ok = /^(rprem|premium|pmock|plan|hw|reading|listening|writing|speaking|learn|tests|home|account|coach|duel|weekly)$/.test(view || '');
    if (!q$('.rx')) try { go(ok ? view : 'home') } catch (e) { }
    const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="pti">${I('send')}</span><span><b>${mv ? T('Your account is here, on the new address', 'Akkauntingiz yangi manzilda ochildi') : T('Logged in with your Telegram account', 'Telegramdagi akkauntingiz bilan kirdingiz')}</b><small>${esc(r.name || '')}</small></span>`;
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  }

  /* 1d. a login the server refused (setMe(null) keeps it in mls_prevme): tried once more on every open, so a mistake on the
     server never costs students their account. A key that is really dead (password changed, logged out) is simply refused again. */
  async function stRestore() {
    const o = G('prevme', null); if (!o || !o.sid || !o.pin || me() || !on()) return;
    try { await rpc('student_acc', { p_sid: o.sid, p_pin: o.pin }) } catch (e) { return }
    if (me()) return;
    setMe(o); try { navUpdate() } catch (e) { }
    if (!q$('.rx') && ['', 'home', 'account', 'welcome'].includes(cv())) go('home');
  }
  /* the login key was refused by the server (app.js authLost): inside Telegram log in again silently */
  window.tgRelogin = sid => { if (!inMini()) return; try { sessionStorage.removeItem('mls_tgauto') } catch (e) { } tgAuto(sid).catch(() => { }) };
  /* 1e. log-in page: old students whose login is still in this browser under the old github.io address */
  function mvLink() {
    if (window.PREP_FIX && PREP_FIX.acc && q$('#ph_name')) return; /* a new student signing up: only under "Kirish" */
    const F = q$('#phF'); if (!F || q$('#gwMv') || me() || G('mvoff', 0) || G('mvno', 0) || F.querySelector('#ph_code')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'gwMv'; b.style.cssText = 'width:100%;margin-top:10px';
    b.innerHTML = `${I('user')} ${T('Used CEFRprep on this device before? Open my account', 'Shu qurilmada avval kirganmisiz? Akkauntimni ochish')}`;
    b.onclick = () => { b.disabled = true; location.href = 'https://xurshidrasulov189-creator.github.io/cefrzone-mock/?back=1' };
    q$('#ph_go').after(b);
  }

  /* 9. admin Statistika (sections, growth numbers, centre requests, broadcast) moved into brand/admin.js (2026-12-14 redesign). */

  /* =====================================================================
     boot
     ===================================================================== */
  function boot() {
    wrapLogin(); wrapSecure();
    setTimeout(oldAppCard, 0);
    if (reinst) { try { sessionStorage.setItem('mls_pop', 'reinst') } catch (e) { } reinstSheet() } /* the student asked for it: no automatic pop-up on top */
    /* opened straight on #account: app.js drew the form before this file wrapped it, so draw it once more with the Telegram / old-account buttons */
    if (cv() === 'account' && !me() && q$('#phF')) window.rdLogin();
    hoConsume().catch(() => { }).then(stRestore).catch(() => { }).then(tgAuto).then(() => setTimeout(hoPrefetch, 2500)).catch(() => { }); wrapRes('rdResult', 'reading'); wrapRes('lsResult', 'listening'); wrapPremium();
    const c = new URLSearchParams(location.search).get('cert');
    if (c) setTimeout(() => go('cert', c), 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  addEventListener('mod', () => { wrapRes('lsResult', 'listening') });
})();
