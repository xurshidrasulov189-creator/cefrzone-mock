/* CEFRprep — admin core: visit tracking and error reporting (every visitor), admin header nav decoration, and a
   small stub for the admin Statistika view: the dashboard itself lives in brand/adstats.js (~85 KB) and is loaded only
   when an admin opens 'stats' (2026-12-13, first-load performance). Uses main-script globals at call time: app, T, esc, rpc,
   store, go, isT, isAdm, tpw, cloudOn, skel. */
(function () {
  const PREP = () => (window.SITE || 'prep') === 'prep';
  const ok = () => PREP() && typeof cloudOn === 'function' && cloudOn();

  /* ---------- device id + where the visitor came from ---------- */
  function dev() {
    let d = null; try { d = localStorage.getItem('mls_dev') } catch (e) { }
    if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 24); try { localStorage.setItem('mls_dev', d) } catch (e) { } }
    return d;
  }
  function source() {
    let s = null; try { s = localStorage.getItem('mls_src') } catch (e) { }
    const q = new URLSearchParams(location.search), clean = x => String(x || '').toLowerCase().replace(/^src_/, '').replace(/[^a-z0-9_-]/g, '').slice(0, 30);
    /* Telegram Mini App: t.me/<bot>?startapp=kanal arrives as tgWebAppStartParam in the hash (kept in sessionStorage mls_tgh) */
    let th = location.hash + '&' + location.search; try { th += '&' + (sessionStorage.getItem('mls_tgh') || '') } catch (e) { }
    const tg = /tgWebApp/.test(th), sp = (th.match(/tgWebAppStartParam=([^&#]+)/) || [])[1];
    const u = clean(q.get('utm_source') || q.get('src') || q.get('ref') || (sp ? decodeURIComponent(sp).replace(/^duel_.*/, 'duel').replace(/^d_[a-f0-9]{10}$/, 'taklif') : ''));
    if (u) s = u;
    else if (tg && (!s || s === 'direct')) s = 'tgapp';
    else if (!s) {
      const r = (document.referrer || '').toLowerCase();
      s = !r || r.includes(location.host) ? 'direct' : /instagram|ig\.me/.test(r) ? 'instagram' : /t\.me|telegram/.test(r) ? 'telegram' : /google\./.test(r) ? 'google' : /yandex/.test(r) ? 'yandex' : /facebook|fb\./.test(r) ? 'facebook' : /youtube/.test(r) ? 'youtube' : 'other';
    }
    try { localStorage.setItem('mls_src', s); if (!localStorage.getItem('mls_src0')) localStorage.setItem('mls_src0', s) } catch (e) { } /* src0 = where this device came from the very first time, never changed */
    return s;
  }
  const mob = () => matchMedia('(max-width: 760px)').matches || /Mobi|Android|iPhone/i.test(navigator.userAgent);
  const curV = () => { try { return window.__curView ? window.__curView() : '' } catch (e) { return '' } };

  /* ---------- visits: on open, on every new page, and every 5 min while the tab is visible ---------- */
  let lastV = '', lastAt = 0, sentV = {}, SRC = null;
  function track(force) {
    if (!ok() || (typeof isT === 'function' && isT()) || (window.isU && isU())) return;
    const v = curV() || 'home', now = Date.now();
    if (!force && v === lastV && now - lastAt < 290e3) return;
    if (!force && v !== lastV && sentV[v] && now - sentV[v] < 600e3 && now - lastAt < 290e3) { lastV = v; return }
    lastV = v; lastAt = now; sentV[v] = now;
    const me = typeof ME === 'function' ? ME() : null;
    rpc('track', { p_dev: dev(), p_view: v, p_src: SRC || (SRC = source()), p_mob: mob(), p_sid: me && me.sid || null }).catch(() => { });
  }
  /* at once, not after the whole page has loaded (2026-12-24): funnel.js, premium.js, sell.js send nothing while mls_dev is missing,
     so on slow internet the first steps of a new visitor were not counted */
  if (PREP()) try { dev(); SRC = source() } catch (e) { }
  window.addEventListener('load', () => {
    if (!SRC) SRC = source();
    setTimeout(() => track(true), 700);
    setInterval(() => { if (document.visibilityState === 'visible') track(false) }, 15e3);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') track(false) });

  /* ---------- sales partners (2026-12-29, tools/partner_1229.sql): ?src=<code> or startapp=<code> ----------
     The code stays on the device although mls_src changes with the next link; the server is told about the click at once and about the
     student as soon as somebody is logged in (before a payment is possible). The server decides, the site only reports. */
  const PTN = ['shohruhbek'];
  if (PREP()) try {
    /* read from the address itself: Instagram adds its own utm_source, and SRC then says "ig". A click counts for 30 days, a new click starts them again */
    let th = location.hash + '&' + location.search; try { th += '&' + (sessionStorage.getItem('mls_tgh') || '') } catch (e) { }
    const Q = new URLSearchParams(location.search), hit = [Q.get('src'), Q.get('utm_source'), Q.get('ref'), (th.match(/tgWebAppStartParam=([a-z0-9_-]+)/i) || [])[1]].map(x => String(x || '').toLowerCase()).find(x => PTN.includes(x));
    if (hit) localStorage.setItem('mls_ptn', hit + '|' + Date.now());
    const [c0, at] = (localStorage.getItem('mls_ptn') || '').split('|'), code = Date.now() - +at < 30 * 864e5 ? c0 : ''; let busy = false, tries = 0;
    const tell = async () => {
      if (busy || tries > 5 || !ok() || (typeof isT === 'function' && isT())) return;
      const me = typeof ME === 'function' ? ME() : null, k = me && me.sid || 'hit'; if (localStorage.getItem('mls_ptn_ok') === code + ':' + k || !me && localStorage.getItem('mls_ptn_ok')) return;
      busy = true;
      try { await rpc('partner_in', me && me.sid ? { p_dev: dev(), p_code: code, p_sid: me.sid, p_pin: me.pin } : { p_dev: dev(), p_code: code }); localStorage.setItem('mls_ptn_ok', code + ':' + k); tries = 0 } catch (e) { tries++ }
      busy = false;
    };
    if (PTN.includes(code)) window.addEventListener('load', () => { tell(); setInterval(tell, 3e3) });
  } catch (e) { }

  /* ---------- errors seen on students' devices ---------- */
  let errN = 0; const errSeen = new Set();
  function report(msg, src) {
    msg = String(msg || '').slice(0, 300);
    if (!ok() || errN >= 5 || !msg || errSeen.has(msg)) return;
    /* "Script error." = an error inside a script from another site (Telegram, CDN): the browser hides the details, nothing to fix here */
    if (/^Script error\.?$/i.test(msg.trim())) return;
    if (/ResizeObserver|extension:\/\/|AbortError|play\(\) (request|failed)|NotAllowedError|Load failed|Failed to fetch|NetworkError|The user aborted/i.test(msg + ' ' + (src || ''))) return;
    errSeen.add(msg); errN++;
    rpc('err_report', { p_dev: dev(), p_view: curV(), p_msg: msg, p_src: String(src || '').slice(0, 200), p_ua: navigator.userAgent.slice(0, 200) }).catch(() => { });
  }
  window.errReport = report; /* lets sections log handled problems (e.g. a Premium test whose key is missing on the server) */
  window.addEventListener('error', e => { if (e && e.message) report(e.message, (e.filename || '').replace(location.origin, '') + ':' + (e.lineno || 0)) });
  window.addEventListener('unhandledrejection', e => { const r = e && e.reason; report(r && (r.message || String(r)), r && r.stack ? String(r.stack).split('\n')[1] : '') });
  /* ---------- admin header nav CSS (needed before the dashboard is loaded) ---------- */
  const css = `
/* admin header nav: icons, one scrolling row, payment badge */
body.adm #hdrNav{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;min-width:0}body.adm #hdrNav::-webkit-scrollbar{display:none}
body.adm #hdrNav>button{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:none;position:relative}body.adm #hdrNav>button .li{font-size:16px;opacity:.85}
.di{width:20px;height:20px;flex:none;display:inline-block;vertical-align:-.2em;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.di .df{fill:currentColor;stroke:none;opacity:.2}body.adm:not(.admx) #hdrNav>button .di{width:17px;height:17px}
@media(max-width:860px){body.adm header{flex-wrap:wrap}body.adm #hdrNav{order:9;flex:1 1 100%;width:100%}}
body.adm #hdrNav .nb{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;display:inline-grid;place-items:center;line-height:1;font-weight:800}
.axtt{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:4px;margin:0 0 18px;border-radius:15px;background:var(--card);border:1px solid var(--line);width:max-content;max-width:100%}.axtt::-webkit-scrollbar{display:none}
html body.admx main>.axtt{margin-left:0;margin-right:0}
html body .axtt button{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 15px;border:0;border-radius:11px;background:transparent!important;box-shadow:none;color:var(--mut);font-weight:700;font-size:14.5px}
html body .axtt button:hover{color:var(--ink)}html body .axtt button.on{background:var(--acc)!important;color:var(--acc-ink)}html body .axtt button.on .di{color:inherit}
@media(max-width:480px){html body .axtt{width:100%}html body .axtt button{flex:1;padding:0 6px;justify-content:center;font-size:13px}.axtt .di{display:none}}
.axtc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}@media(max-width:1300px){.axtc{grid-template-columns:repeat(2,minmax(0,1fr))}}
html body .axtc .card{--c:var(--s1);margin:0;display:grid;grid-template-columns:auto 1fr;gap:2px 14px;align-items:center;text-align:left;padding:20px;white-space:normal;height:auto;color:var(--ink);background:var(--card);transition:transform .18s,box-shadow .18s}
.axtc .t-rres{--c:var(--s2)!important}.axtc .t-lres{--c:var(--s4)!important}.axtc .t-wteach{--c:var(--s3)!important}
.axti{grid-row:1/3;width:34px;height:34px;display:grid;place-items:center;color:var(--ink)}.axti .di{width:28px;height:28px;display:block}
.axtc b{font-size:18px;align-self:end}.axtc small{font-size:13.5px;color:var(--mut);font-weight:500;align-self:start}
@media(hover:hover){html body .axtc .card:hover{transform:translateY(-2px);box-shadow:var(--sh)}}
@media(max-width:560px){.axtc{grid-template-columns:minmax(0,1fr);gap:10px}html body .axtc .card{padding:15px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- Statistika: load brand/adstats.js on first use; it replaces RV.stats with the real view ---------- */
  const AD_SRC = 'brand/adstats.js?v=22';
  let adP = null;
  function loadStats() {
    if (!adP) adP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = AD_SRC; s.onload = res; s.onerror = () => { adP = null; s.remove(); rej(new Error(T('Could not load the statistics page. Check the connection and try again.', 'Statistika sahifasi yuklanmadi. Internetni tekshirib, qayta urinib koʻring.'))) }; document.head.appendChild(s) });
    return adP;
  }
  const stub = async function (arg) {
    if (!isT() || !isAdm()) return go('teacher');
    app.innerHTML = `<div style="max-width:1180px;margin:0 auto">${skel(4)}</div>`;
    try { await loadStats() } catch (e) { if (window.__curView && window.__curView() === 'stats') app.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto"><p class="note">${esc(e.message)}</p></div>`; return }
    if (RV.stats === stub) return;
    if (window.__curView && window.__curView() !== 'stats') return;
    return RV.stats(arg);
  };
  RV.stats = stub;

  /* ---------- CRM: brand/adcrm.js is loaded the first time the admin opens it; it replaces RV.crm ---------- */
  let crP = null;
  const crmStub = async function (id) {
    if (!isT() || !isAdm()) return go('teacher');
    app.innerHTML = skel(4);
    if (!crP) crP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'brand/adcrm.js?v=5'; s.onload = res; s.onerror = () => { crP = null; s.remove(); rej(new Error('load')) }; document.head.appendChild(s) });
    try { await crP } catch (e) { if (curV() === 'crm') app.innerHTML = `<div class="card"><p>${T('Could not load this page. Check the internet and try again.', 'Sahifa yuklanmadi. Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" data-go="crm">${T('Try again', 'Qayta urinish')}</button></div>`; return }
    if (curV() === 'crm' && RV.crm !== crmStub) return RV.crm(id);
  };
  RV.crm = crmStub;
  /* the sales partner's page: brand/partner.js, loaded the same way */
  let ptP = null;
  const ptnStub = async function () {
    if (!isT() || !isAdm()) return go('teacher');
    app.innerHTML = skel(4);
    if (!ptP) ptP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'brand/partner.js?v=1'; s.onload = res; s.onerror = () => { ptP = null; s.remove(); rej(new Error('load')) }; document.head.appendChild(s) });
    try { await ptP } catch (e) { if (curV() === 'partner') app.innerHTML = `<div class="card"><p>${T('Could not load this page. Check the internet and try again.', 'Sahifa yuklanmadi. Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" data-go="partner">${T('Try again', 'Qayta urinish')}</button></div>`; return }
    if (curV() === 'partner' && RV.partner !== ptnStub) return RV.partner();
  };
  RV.partner = ptnStub;
  /* the number on "CRM" in the menu; asked at most once in 3 minutes. Without tools/crm_1227.sql there is simply no number */
  let crAt = 0;
  function crmCount() {
    if (Date.now() - crAt < 180e3 || !isT() || !isAdm() || !ok()) return; crAt = Date.now();
    rpc('crm_count', { pw: tpw() }).then(n => { try { sessionStorage.setItem('mls_crmn', String(+n || 0)) } catch (e) { } decorateNav() }).catch(() => { });
  }

  /* ---------- admin menu (2026-12-29): one list for the sidebar, the phone drawer and the page icons ----------
     key: a view name, or 's:<part>' = a part of Statistika. To move, rename or add a menu line, change only MENU, ICO and app.js navUpdate(). */
  const SPARTS = window.__adParts = () => ({
    home: [T('Overview', 'Umumiy'), T('The day at a glance: numbers and jobs', 'Bugungi holat: asosiy raqamlar va ishlar')],
    people: [T('Students', 'Oʻquvchilar'), T('Find a student, see who is active and who went quiet', 'Oʻquvchini topish, kim faol va kim toʻxtab qolgan')],
    money: [T('Revenue', 'Daromad'), T('How much came in, which plan sells, who can pay again', 'Qancha tushdi, qaysi tarif sotilyapti, kim yana toʻlashi mumkin')],
    content: [T('Content', 'Kontent'), T('Which sections and tests are used, which are too hard', 'Qaysi boʻlim va testlar ishlatilyapti, qaysilari juda qiyin')],
    mkt: ['Marketing', T('Where students come from, messages to everyone', 'Oʻquvchilar qayerdan kelyapti, hammaga xabar yuborish')],
    tech: [T('Technical', 'Texnik'), T('Errors on students’ devices and the state of the data', 'Oʻquvchilar qurilmasidagi xatolar va maʼlumotlar holati')]
  });
  const MENU = () => [
    [T('Main', 'Asosiy'), ['s:home', 'crm', 'courseadm', 'rpay', 'partner']],
    [T('Teaching', 'Oʻqitish'), ['adtests', 'hwadm', 'hwrep', 'ustadm']],
    [T('Analytics', 'Tahlil'), ['s:people', 's:money', 's:content', 's:mkt']],
    [T('System', 'Tizim'), ['settings', 's:tech']]
  ];
  /* two-tone icons, 24 grid: [soft fill, line] */
  const ICO = {
    's:home': ['<rect x="3" y="3" width="8" height="10" rx="2.2"/><rect x="13" y="11" width="8" height="10" rx="2.2"/>', '<rect x="3" y="3" width="8" height="10" rx="2.2"/><rect x="13" y="3" width="8" height="5" rx="1.8"/><rect x="13" y="11" width="8" height="10" rx="2.2"/><rect x="3" y="16" width="8" height="5" rx="1.8"/>'],
    crm: ['<path d="M3 5h18l-6.6 7.8v5.4L9.6 21v-8.2Z"/>', '<path d="M3.6 4h16.8a.8.8 0 0 1 .6 1.3l-6.6 7.5v4.9a1 1 0 0 1-.5.9l-3 1.8a.9.9 0 0 1-1.3-.8v-6.8L3 5.3A.8.8 0 0 1 3.6 4Z"/>'],
    courseadm: ['<rect x="2.5" y="4" width="19" height="13" rx="2.6"/>', '<rect x="2.5" y="4" width="19" height="13" rx="2.6"/><path d="M10.2 8v5l4.2-2.5Z"/><path d="M8 20.5h8"/>'],
    rpay: ['<rect x="2.5" y="5" width="19" height="14" rx="2.8"/>', '<rect x="2.5" y="5" width="19" height="14" rx="2.8"/><path d="M2.5 9.8h19"/><path d="M6.5 15h3.5"/>'],
    partner: ['<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>', '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M18.5 5.5 5.5 18.5"/>'],
    adtests: ['<rect x="4.5" y="4" width="15" height="17.5" rx="2.6"/>', '<path d="M9 4H7.1a2.6 2.6 0 0 0-2.6 2.6v12.3a2.6 2.6 0 0 0 2.6 2.6h9.8a2.6 2.6 0 0 0 2.6-2.6V6.6A2.6 2.6 0 0 0 16.9 4H15"/><rect x="9" y="2.5" width="6" height="3.6" rx="1.3"/><path d="m8.8 13.6 2.2 2.2 4.4-4.6"/>'],
    hwadm: ['<path d="M5 3.5h12.5v17H5Z"/>', '<path d="M19 10.5V5.6a2.1 2.1 0 0 0-2.1-2.1H7.1A2.1 2.1 0 0 0 5 5.6v12.8a2.1 2.1 0 0 0 2.1 2.1h3.4"/><path d="M8.7 8h6.6M8.7 12h3.3"/><path d="m13.6 20.5.7-2.9 4.6-4.6a1.55 1.55 0 0 1 2.2 2.2l-4.6 4.6Z"/>'],
    hwrep: ['<path d="M4 20V13h4v7Zm6 0V8h4v12Zm6 0V4h4v16Z"/>', '<rect x="3.5" y="12.5" width="4.4" height="8" rx="1.2"/><rect x="9.8" y="8" width="4.4" height="12.5" rx="1.2"/><rect x="16.1" y="3.5" width="4.4" height="17" rx="1.2"/>'],
    ustadm: ['<path d="M12 4 1.8 9 12 14l10.2-5Z"/>', '<path d="M11.3 4.2 2.4 8.4a.7.7 0 0 0 0 1.2l8.9 4.2a1.7 1.7 0 0 0 1.4 0l8.9-4.2a.7.7 0 0 0 0-1.2l-8.9-4.2a1.7 1.7 0 0 0-1.4 0Z"/><path d="M6 11.6v4.6c0 1.6 2.7 3.3 6 3.3s6-1.7 6-3.3v-4.6"/><path d="M21.9 9.2v5.6"/>'],
    's:people': ['<circle cx="9" cy="8" r="3.8"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0Z"/>', '<circle cx="9" cy="8" r="3.8"/><path d="M2.5 20.2a6.5 6.5 0 0 1 13 0"/><path d="M15.6 4.5a3.8 3.8 0 0 1 0 7"/><path d="M18.2 14.6a6.5 6.5 0 0 1 3.4 5.6"/>'],
    's:money': ['<circle cx="12" cy="12" r="9"/>', '<circle cx="12" cy="12" r="9"/><path d="M15 9.3c-.5-1-1.6-1.6-3-1.6-1.700 0-3 .8-3 2.100 0 3 6.200 1.400 6.200 4.400 0 1.300-1.400 2.100-3.200 2.100-1.500 0-2.700-.6-3.200-1.700M12 6v1.700M12 16.300V18"/>'],
    's:content': ['<path d="M12 3 2.500 8 12 13l9.500-5Z"/>', '<path d="M11.200 3.300 2.900 7.400a.7.7 0 0 0 0 1.200l8.300 4.100a1.800 1.800 0 0 0 1.600 0l8.300-4.100a.7.7 0 0 0 0-1.200l-8.300-4.100a1.800 1.800 0 0 0-1.600 0Z"/><path d="m2.600 12.400 8.600 4.300a1.800 1.800 0 0 0 1.600 0l8.600-4.300"/><path d="m2.600 16.500 8.600 4.300a1.800 1.800 0 0 0 1.600 0l8.600-4.300"/>'],
    's:mkt': ['<path d="M4 9.500h5L19 4.500v14l-10-4H4Z"/>', '<path d="M18.400 4.300 9 8.500H4.800A2.300 2.300 0 0 0 2.500 10.800v1.400a2.300 2.300 0 0 0 2.300 2.300H9l9.400 4.200a.8.8 0 0 0 1.100-.7V5a.8.8 0 0 0-1.100-.7Z"/><path d="m6.500 14.600 1.200 5a1.200 1.200 0 0 0 1.200.9h1a1.100 1.100 0 0 0 1.100-1.400l-.9-3.800"/>'],
    settings: ['<circle cx="8" cy="7" r="2.700"/><circle cx="16" cy="17" r="2.700"/>', '<circle cx="8" cy="7" r="2.700"/><circle cx="16" cy="17" r="2.700"/><path d="M10.700 7H21M3 7h2.300M13.300 17H3M21 17h-2.300"/>'],
    's:tech': ['<rect x="2.500" y="4" width="19" height="16" rx="2.800"/>', '<rect x="2.500" y="4" width="19" height="16" rx="2.800"/><path d="M6 12.500h2.700l1.800-4 3 7 1.800-3H18"/>'],
    home: ['<circle cx="12" cy="12" r="9"/>', '<path d="M14.500 4H20v5.500M20 4l-8.500 8.500"/><path d="M19 14v3.700a2.300 2.300 0 0 1-2.300 2.300H6.300A2.300 2.300 0 0 1 4 17.700V7.300A2.300 2.300 0 0 1 6.300 5H10"/>'],
    lock: ['', '<path d="M9.500 20.500H6.300A2.300 2.300 0 0 1 4 18.200V5.800a2.300 2.300 0 0 1 2.300-2.300h3.200"/><path d="m15.500 16.500 4.500-4.500-4.500-4.500M20 12H9.500"/>'],
    teacher: ['<rect x="8.500" y="2.500" width="7" height="12" rx="3.500"/>', '<rect x="8.500" y="2.500" width="7" height="12" rx="3.500"/><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500v3"/>'],
    rres: ['<path d="M12 6v14c-2-1.500-5-2-9-2V4c4 0 7 .5 9 2Z"/>', '<path d="M12 6.300v14.200c-1.800-1.400-4.500-2-8.200-2a.8.8 0 0 1-.8-.8V4.800a.8.8 0 0 1 .8-.8c3.700 0 6.400.7 8.200 2.300ZM12 6.300C13.800 4.700 16.500 4 20.200 4a.8.8 0 0 1 .8.8v12.900a.8.8 0 0 1-.8.8c-3.700 0-6.400.6-8.200 2"/>'],
    lres: ['<path d="M3 14h4.500v6.500H5a2 2 0 0 1-2-2ZM21 14h-4.500v6.500H19a2 2 0 0 0 2-2Z"/>', '<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="14" width="4.500" height="6.500" rx="1.800"/><rect x="16.500" y="14" width="4.500" height="6.500" rx="1.800"/>'],
    wteach: ['<path d="m4 20 1-4.500L16.500 4l3.500 3.500L8.500 19Z"/>', '<path d="m4 20 .9-4.300a2 2 0 0 1 .5-1L15.900 4.200a2 2 0 0 1 2.800 0l1.100 1.100a2 2 0 0 1 0 2.800L9.300 18.600a2 2 0 0 1-1 .5ZM14 6.200l3.800 3.800"/>'],
    ustoz: ['<circle cx="12" cy="8" r="4"/>', '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500a7.500 7.500 0 0 1 15 0"/>'],
    menu: ['', '<path d="M4 6.500h16M4 12h16M4 17.500h10"/>'], close: ['', '<path d="m6 6 12 12M18 6 6 18"/>']
  };
  const DI = k => { const c = ICO[k]; return c ? `<svg class="di" viewBox="0 0 24 24" aria-hidden="true"><g class="df">${c[0]}</g><g class="dl2">${c[1]}</g></svg>` : '' };
  const AD_NAME = window.__adName = 'Xurshidbek'; /* the panel greets the head admin by this name (Islamov, 2026-12-22) */
  const ADV = ['stats', 'teacher', 'settings', 'review', 'history', 'rpay', 'rres', 'lres', 'wteach', 'hwadm', 'hwst', 'hwrep', 'hwrs', 'ustadm', 'crm', 'courseadm', 'adtests', 'partner'];
  const UON = () => !!(window.uOn && uOn()); /* a teacher with a subscription is in their panel: the same look, own name, no search */
  const num = k => { try { return +sessionStorage.getItem(k) || 0 } catch (e) { return 0 } };
  const put = (el, h) => { if (el && el.innerHTML !== h) el.innerHTML = h };
  /* the panel look (brand/adskin.css) is fetched once, only for a logged-in admin; body.admx switches it on for admin views.
     "Sayt" opens the site exactly as students see it, in the site's own theme. */
  let skP = null;
  function skin(on) {
    const b = document.body;
    if (!on) { if (b.classList.contains('admx')) { b.classList.remove('admx'); if (window.prepApplyTheme) prepApplyTheme() } return }
    if (b.classList.contains('admx')) return;
    if (!skP) skP = new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'brand/adskin.css?v=5'; l.onload = () => res(true); l.onerror = () => { skP = null; l.remove(); res(false) }; document.head.appendChild(l) });
    skP.then(ok2 => { if (!ok2 || b.classList.contains('admx') || !(UON() || isT() && isAdm() && ADV.includes(curV()))) return; b.classList.add('admx'); if (window.prepApplyTheme) prepApplyTheme(); decorateNav() });
  }
  function badge(b, n) { let bd = b.querySelector('.nb'); if (n && !bd) b.insertAdjacentHTML('beforeend', `<span class="nb">${n}</span>`); else if (bd) { if (!n) bd.remove(); else if (bd.textContent !== String(n)) bd.textContent = n } }
  /* sidebar extras: search, Statistika parts, group titles, who is logged in. Runs after every navUpdate(); only changes what differs. */
  let blobY = null;
  /* the flat buttons of navUpdate() → groups with titles; a button MENU does not know goes to the last group, so nothing is lost */
  function layout(n) {
    const flat = [...n.querySelectorAll(':scope>button[data-go]')], by = Object.fromEntries(flat.map(b => [b.dataset.go, b])), P = SPARTS();
    const stats = by.stats, take = k => { const b = by[k]; delete by[k]; return b }, out = [];
    const foot = document.createElement('div'); foot.className = 'axf';
    [take('home'), n.querySelector('#lockB')].forEach(b => b && foot.appendChild(b));
    const lg = n.querySelector('#langB'); if (lg) foot.insertBefore(lg, foot.children[1] || null);
    n.insertAdjacentHTML('afterbegin', `<span class="axblob" aria-hidden="true"></span><div class="axtop"><b>${T('Menu', 'Menyu')}</b><button type="button" class="axx" aria-label="${T('Close', 'Yopish')}">${DI('close')}</button></div>`);
    n.querySelector('.axx').onclick = () => drawer(false);
    if (stats) {
      delete by.stats; stats.remove();
      MENU().forEach(([t, ks]) => { const g = document.createElement('div'); g.className = 'axg'; g.textContent = t; out.push(g);
        ks.forEach(k => { let b; if (k.startsWith('s:')) { b = document.createElement('button'); b.className = 'axt'; b.dataset.go = 'stats'; b.dataset.adtab = k.slice(2); b.textContent = P[k.slice(2)][0]; b.title = P[k.slice(2)][1] } else b = take(k); if (b) out.push(b) }) });
    }
    flat.forEach(b => { if (by[b.dataset.go]) out.push(b) });
    n.append(...out, foot);
    n.querySelectorAll('button[data-go]').forEach(b => { const k = b.dataset.adtab ? 's:' + b.dataset.adtab : b.dataset.go; b.querySelectorAll('.li').forEach(x => x.remove()); if (!b.querySelector('.di')) b.insertAdjacentHTML('afterbegin', DI(k)) });
    const lb = n.querySelector('#lockB'); if (lb && !lb.querySelector('.di')) { lb.querySelectorAll('.li').forEach(x => x.remove()); lb.insertAdjacentHTML('afterbegin', DI('lock')) }
  }
  /* phone and tablet: the same menu slides in from the left */
  const wide = () => matchMedia('(min-width:1100px)').matches;
  function drawer(on) {
    const b = document.body, m = document.querySelector('header .axm'); if (on === b.classList.contains('axopen')) return;
    b.classList.toggle('axopen', on); if (m) m.setAttribute('aria-expanded', String(on));
    if (on) { const n = document.getElementById('hdrNav'), x = n && (n.querySelector('button.on') || n.querySelector('.axx')); if (x) setTimeout(() => { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest' }) }, 60) }
    else if (m && !wide() && document.activeElement && document.activeElement.closest('#hdrNav')) m.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#hdrNav button[data-go],#lockB')) drawer(false) });
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('axopen')) return;
    if (e.key === 'Escape') return drawer(false);
    if (e.key === 'Tab') { const L = [...document.querySelectorAll('#hdrNav button')].filter(x => x.offsetParent), a = L[0], z = L[L.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
  });
  /* every admin page starts the same way: the page's menu icon in a tile before its title */
  const PG_I = { review: 'teacher', history: 'teacher', hwst: 'hwadm', hwrs: 'hwrep' };
  function titleIcon() {
    if (!document.body.classList.contains('admx')) return;
    const h = app.querySelector('h1'); if (!h || h.querySelector('.axhi')) return;
    const v = curV(), k = v === 'stats' ? 's:' + store.get('adTab', 'home') : PG_I[v] || v; if (!ICO[k]) return;
    h.querySelectorAll('.li,.lic').forEach(x => x.remove()); const tn = [...h.childNodes].find(x => x.nodeType === 3 && x.data.trim()); if (tn && tn === h.firstChild) tn.data = tn.data.trimStart(); h.classList.add('axh1'); h.insertAdjacentHTML('afterbegin', `<span class="axhi">${DI(k)}</span>`);
  }
  let tiQ = 0; const tiGo = () => { if (tiQ || !document.body.classList.contains('admx')) return; tiQ = requestAnimationFrame(() => { tiQ = 0; titleIcon() }) };

  /* ---------- "Testlar": Speaking, Reading, Listening and Writing results behind one menu line ---------- */
  const TESTS = () => [['teacher', 'Speaking', T('Recorded mock exams, scores and marking', 'Yozib olingan mocklar, ballar va baholash')], ['rres', 'Reading', T('Results of Reading tests', 'Reading testlari natijalari')], ['lres', 'Listening', T('Results of Listening tests', 'Listening testlari natijalari')], ['wteach', 'Writing', T('Students’ texts and their scores', 'Oʻquvchilar matnlari va ballari')]];
  window.adTestTabs = k => PREP() && isT() ? `<nav class="axtt" aria-label="${T('Tests', 'Testlar')}">${TESTS().map(([v, l]) => `<button type="button" data-go="${v}"${v === k ? ' class="on" aria-current="page"' : ''}>${DI(v)}${l}</button>`).join('')}</nav>` : '';
  RV.adtests = function () {
    if (!isT()) return go('teacher');
    app.innerHTML = `<h1>${T('Tests', 'Testlar')}</h1><p class="note axsub">${T('Choose a skill to see its results.', 'Natijalarni koʻrish uchun boʻlimni tanlang.')}</p><div class="axtc">${TESTS().map(([v, l, d]) => `<button type="button" class="card t-${v}" data-go="${v}"><span class="axti">${DI(v)}</span><b>${l}</b><small>${d}</small></button>`).join('')}</div>${isAdm() ? `<p class="note">${T('Which tests are too hard, too easy or never opened:', 'Qaysi testlar juda qiyin, juda oson yoki ochilmagan:')} <a href="#" id="axCt">${T('Content', 'Kontent')}</a></p>` : ''}`;
    const c = app.querySelector('#axCt'); if (c) c.onclick = e => { e.preventDefault(); e.stopPropagation(); store.set('adTab', 'content'); go('stats') };
  };
  function sidebar(n) {
    const h = n.parentElement;
    let f = h.querySelector('.axs');
    if (!f) {
      f = document.createElement('form'); f.className = 'axs'; f.setAttribute('role', 'search');
      f.innerHTML = `${LI('search')}<input type="search" autocomplete="off"><kbd>${/Mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>`;
      f.onsubmit = e => { e.preventDefault(); const q = f.querySelector('input').value.trim(); if (q.length < 2) return; window.__adQ = q; store.set('adTab', 'people'); go('stats') };
      h.insertBefore(f, n);
      h.insertAdjacentHTML('beforeend', `<button type="button" class="axm" aria-expanded="false" aria-controls="hdrNav">${DI('menu')}<span></span></button><i class="axsc"></i><div class="axme"><i></i><span><b></b><small></small></span></div>`);
      h.querySelector('.axm').onclick = () => drawer(!document.body.classList.contains('axopen')); h.querySelector('.axsc').onclick = () => drawer(false);
    }
    const q = f.querySelector('input'), ph = T('Find a student', 'Oʻquvchini topish'); if (q.placeholder !== ph) { q.placeholder = ph; q.setAttribute('aria-label', ph) }
    let un = ''; if (UON()) try { un = localStorage.getItem('mls_utn') || T('Teacher', 'Ustoz') } catch (e) { un = T('Teacher', 'Ustoz') }
    f.hidden = !!un; f.style.display = un ? 'none' : '';
    const nm = un || AD_NAME;
    const me = h.querySelector('.axme'); put(me.querySelector('i'), esc(nm.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase())); put(me.querySelector('b'), esc(nm)); put(me.querySelector('small'), un ? T('Teacher', 'Ustoz') : T('Head admin', 'Bosh admin'));
    if (!n.querySelector('.axf')) layout(n);
    const mb = h.querySelector('.axm'), ml = T('Menu', 'Menyu'); mb.querySelector('span').textContent = ml; mb.setAttribute('aria-label', ml);
    const jobs = un ? 0 : num('mls_admjobs') + num('mls_admpend') + num('mls_crmn'); mb.classList.toggle('axn', !!jobs);
    const cur = curV() === 'stats' ? store.get('adTab', 'home') : '';
    n.querySelectorAll('.axt').forEach(b => { const on = b.dataset.adtab === cur; if (b.classList.contains('on') !== on) b.classList.toggle('on', on); badge(b, b.dataset.adtab === 'home' ? num('mls_admjobs') : b.dataset.adtab === 'tech' ? num('mls_admerr') : 0) });
    n.querySelectorAll('button[data-go]').forEach(b => { if (b.classList.contains('on')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') });
    const bl = n.querySelector('.axblob'), on = [...n.querySelectorAll(':scope>button.on')].find(b => b.offsetParent);
    if (!bl) return;
    if (!on) { bl.style.opacity = 0; return }
    const y = on.offsetTop, from = blobY; blobY = y; bl.style.opacity = 1; bl.style.height = on.offsetHeight + 'px';
    if (from != null && from !== y && !bl.style.transform) { bl.style.transform = `translateY(${from}px)`; void bl.offsetWidth }
    bl.style.transform = `translateY(${y}px)`;
  }
  /* a Statistika part in the sidebar: remember it before the site's own [data-go] click opens the view */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#hdrNav [data-adtab]'); if (b) store.set('adTab', b.dataset.adtab) }, true);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k' && document.body.classList.contains('admx')) { const i = document.querySelector('header .axs input'); if (i && i.offsetParent) { e.preventDefault(); i.focus(); i.select() } } });
  let navV = '';
  matchMedia('(min-width:1100px)').addEventListener?.('change', () => drawer(false));
  function decorateNav() {
    if (navV !== curV()) { navV = curV(); drawer(false) } /* also the browser's Back */
    const u = UON(), on = (u || typeof isT === 'function' && isT()) && PREP();
    document.body.classList.toggle('adm', !!on);
    skin(!!on && (u || isAdm() && ADV.includes(curV())) && !document.body.classList.contains('inexam'));
    const n = document.getElementById('hdrNav'); if (!on || !n || !window.LI) return;
    if (document.body.classList.contains('admx')) { sidebar(n); titleIcon() } else drawer(false);
    n.querySelectorAll('button[data-go]').forEach(b => { const k = b.dataset.go; if (!b.querySelector('.di')) b.insertAdjacentHTML('afterbegin', DI(k === 'stats' ? 's:home' : k)) });
    const lb = n.querySelector('#lockB'); if (lb && !lb.querySelector('.di')) lb.insertAdjacentHTML('afterbegin', DI('lock'));
    const pb = n.querySelector('button[data-go="rpay"]'); if (pb) badge(pb, num('mls_admpend'));
    const cb = n.querySelector('button[data-go="crm"]'); if (cb) { badge(cb, num('mls_crmn')); crmCount() }
  }
  function watchNav() {
    const n = document.getElementById('hdrNav'); if (!n) return;
    let busy = false;
    new MutationObserver(() => { if (busy) return; busy = true; decorateNav(); busy = false }).observe(n, { childList: true });
    new MutationObserver(tiGo).observe(document.getElementById('app'), { childList: true, subtree: true });
    decorateNav();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchNav); else watchNav();
  window.__adNav = decorateNav; /* adstats.js refreshes the badges and the open part after loading numbers */
})();
