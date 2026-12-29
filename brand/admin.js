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
@media(max-width:860px){body.adm header{flex-wrap:wrap}body.adm #hdrNav{order:9;flex:1 1 100%;width:100%}}
body.adm #hdrNav .nb{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;display:inline-grid;place-items:center;line-height:1;font-weight:800}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- Statistika: load brand/adstats.js on first use; it replaces RV.stats with the real view ---------- */
  const AD_SRC = 'brand/adstats.js?v=17';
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
    if (!crP) crP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'brand/adcrm.js?v=3'; s.onload = res; s.onerror = () => { crP = null; s.remove(); rej(new Error('load')) }; document.head.appendChild(s) });
    try { await crP } catch (e) { if (curV() === 'crm') app.innerHTML = `<div class="card"><p>${T('Could not load this page. Check the internet and try again.', 'Sahifa yuklanmadi. Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" data-go="crm">${T('Try again', 'Qayta urinish')}</button></div>`; return }
    if (curV() === 'crm' && RV.crm !== crmStub) return RV.crm(id);
  };
  RV.crm = crmStub;
  /* the number on "CRM" in the menu; asked at most once in 3 minutes. Without tools/crm_1227.sql there is simply no number */
  let crAt = 0;
  function crmCount() {
    if (Date.now() - crAt < 180e3 || !isT() || !isAdm() || !ok()) return; crAt = Date.now();
    rpc('crm_count', { pw: tpw() }).then(n => { try { sessionStorage.setItem('mls_crmn', String(+n || 0)) } catch (e) { } decorateNav() }).catch(() => { });
  }

  /* ---------- admin header: icons, Payments badge, one scrolling row ---------- */
  const NAVI = { stats: 'chart-column', home: 'globe', teacher: 'mic', rres: 'book-open', lres: 'headphones', wteach: 'pen-line', hwadm: 'notebook-pen', hwrep: 'trending-up', rpay: 'wallet', settings: 'settings', ustadm: 'users', ustoz: 'user', crm: 'briefcase' };
  const AD_NAME = window.__adName = 'Xurshidbek'; /* the panel greets the head admin by this name (Islamov, 2026-12-22) */
  const ADV = ['stats', 'teacher', 'settings', 'review', 'history', 'rpay', 'rres', 'lres', 'wteach', 'hwadm', 'hwst', 'hwrep', 'hwrs', 'ustadm', 'crm', 'courseadm'];
  const UON = () => !!(window.uOn && uOn()); /* a teacher with a subscription is in their panel: the same look, own name, no search */
  const STABS = () => [['home', 'house', T('Overview', 'Umumiy')], ['people', 'users', T('Students', 'Oʻquvchilar')], ['money', 'crown', T('Money', 'Pul')], ['content', 'layers', T('Content', 'Kontent')], ['mkt', 'megaphone', 'Marketing'], ['tech', 'gauge', T('Technical', 'Texnik')]];
  const num = k => { try { return +sessionStorage.getItem(k) || 0 } catch (e) { return 0 } };
  const put = (el, h) => { if (el && el.innerHTML !== h) el.innerHTML = h };
  /* the panel look (brand/adskin.css) is fetched once, only for a logged-in admin; body.admx switches it on for admin views.
     "Sayt" opens the site exactly as students see it, in the site's own theme. */
  let skP = null;
  function skin(on) {
    const b = document.body;
    if (!on) { if (b.classList.contains('admx')) { b.classList.remove('admx'); if (window.prepApplyTheme) prepApplyTheme() } return }
    if (b.classList.contains('admx')) return;
    if (!skP) skP = new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'brand/adskin.css?v=2'; l.onload = () => res(true); l.onerror = () => { skP = null; l.remove(); res(false) }; document.head.appendChild(l) });
    skP.then(ok2 => { if (!ok2 || b.classList.contains('admx') || !(UON() || isT() && isAdm() && ADV.includes(curV()))) return; b.classList.add('admx'); if (window.prepApplyTheme) prepApplyTheme(); decorateNav() });
  }
  function badge(b, n) { let bd = b.querySelector('.nb'); if (n && !bd) b.insertAdjacentHTML('beforeend', `<span class="nb">${n}</span>`); else if (bd) { if (!n) bd.remove(); else if (bd.textContent !== String(n)) bd.textContent = n } }
  /* sidebar extras: search, Statistika parts, group titles, who is logged in. Runs after every navUpdate(); only changes what differs. */
  let blobY = null;
  function sidebar(n) {
    const h = n.parentElement;
    let f = h.querySelector('.axs');
    if (!f) {
      f = document.createElement('form'); f.className = 'axs'; f.setAttribute('role', 'search');
      f.innerHTML = `${LI('search')}<input type="search" autocomplete="off"><kbd>${/Mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>`;
      f.onsubmit = e => { e.preventDefault(); const q = f.querySelector('input').value.trim(); if (q.length < 2) return; window.__adQ = q; store.set('adTab', 'people'); go('stats') };
      h.insertBefore(f, n);
      h.insertAdjacentHTML('beforeend', '<div class="axme"><i></i><span><b></b><small></small></span><u></u></div>');
    }
    const q = f.querySelector('input'), ph = T('Find a student', 'Oʻquvchini topish'); if (q.placeholder !== ph) { q.placeholder = ph; q.setAttribute('aria-label', ph) }
    let un = ''; if (UON()) try { un = localStorage.getItem('mls_utn') || T('Teacher', 'Ustoz') } catch (e) { un = T('Teacher', 'Ustoz') }
    f.hidden = !!un; f.style.display = un ? 'none' : '';
    const nm = un || AD_NAME;
    const me = h.querySelector('.axme'); put(me.querySelector('i'), esc(nm.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase())); put(me.querySelector('b'), esc(nm)); put(me.querySelector('small'), un ? T('Teacher', 'Ustoz') : T('Head admin', 'Bosh admin'));
    const st = n.querySelector('button[data-go="stats"]:not(.axt)'); if (!st) return;
    if (!n.querySelector('.axt')) {
      const grp = t => `<div class="axg">${t}</div>`;
      st.classList.add('axhide');
      st.insertAdjacentHTML('beforebegin', '<span class="axblob" aria-hidden="true"></span>' + grp(T('Statistics', 'Statistika')) + STABS().map(([k, ic, l]) => `<button class="axt" data-go="stats" data-adtab="${k}">${LI(ic)}${l}</button>`).join('') + grp(T('Work', 'Ish')));
    }
    const cur = curV() === 'stats' ? store.get('adTab', 'home') : '';
    n.querySelectorAll('.axt').forEach(b => { const on = b.dataset.adtab === cur; if (b.classList.contains('on') !== on) b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); badge(b, b.dataset.adtab === 'home' ? num('mls_admjobs') : b.dataset.adtab === 'tech' ? num('mls_admerr') : 0) });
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
  function decorateNav() {
    const u = UON(), on = (u || typeof isT === 'function' && isT()) && PREP();
    document.body.classList.toggle('adm', !!on);
    skin(!!on && (u || isAdm() && ADV.includes(curV())) && !document.body.classList.contains('inexam'));
    const n = document.getElementById('hdrNav'); if (!on || !n || !window.LI) return;
    if (document.body.classList.contains('admx')) sidebar(n);
    n.querySelectorAll(':scope>button[data-go]').forEach(b => { const k = b.dataset.go; if (NAVI[k] && !b.querySelector('.li')) b.insertAdjacentHTML('afterbegin', LI(NAVI[k])) });
    const lb = n.querySelector('#lockB'); if (lb && !lb.querySelector('.li')) lb.insertAdjacentHTML('afterbegin', LI('lock'));
    const pb = n.querySelector('button[data-go="rpay"]'); if (pb) badge(pb, num('mls_admpend'));
    const cb = n.querySelector('button[data-go="crm"]'); if (cb) { badge(cb, num('mls_crmn')); crmCount() }
  }
  function watchNav() {
    const n = document.getElementById('hdrNav'); if (!n) return;
    let busy = false;
    new MutationObserver(() => { if (busy) return; busy = true; decorateNav(); busy = false }).observe(n, { childList: true });
    decorateNav();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchNav); else watchNav();
  window.__adNav = decorateNav; /* adstats.js refreshes the badges and the open part after loading numbers */
})();
