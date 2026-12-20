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
    const u = clean(q.get('utm_source') || q.get('src') || q.get('ref') || (sp ? decodeURIComponent(sp).replace(/^duel_.*/, 'duel') : ''));
    if (u) s = u;
    else if (tg && (!s || s === 'direct')) s = 'tgapp';
    else if (!s) {
      const r = (document.referrer || '').toLowerCase();
      s = !r || r.includes(location.host) ? 'direct' : /instagram|ig\.me/.test(r) ? 'instagram' : /t\.me|telegram/.test(r) ? 'telegram' : /google\./.test(r) ? 'google' : /yandex/.test(r) ? 'yandex' : /facebook|fb\./.test(r) ? 'facebook' : /youtube/.test(r) ? 'youtube' : 'other';
    }
    try { localStorage.setItem('mls_src', s) } catch (e) { }
    return s;
  }
  const mob = () => matchMedia('(max-width: 760px)').matches || /Mobi|Android|iPhone/i.test(navigator.userAgent);
  const curV = () => { try { return window.__curView ? window.__curView() : '' } catch (e) { return '' } };

  /* ---------- visits: on open, on every new page, and every 5 min while the tab is visible ---------- */
  let lastV = '', lastAt = 0, sentV = {}, SRC = null;
  function track(force) {
    if (!ok() || (typeof isT === 'function' && isT())) return;
    const v = curV() || 'home', now = Date.now();
    if (!force && v === lastV && now - lastAt < 290e3) return;
    if (!force && v !== lastV && sentV[v] && now - sentV[v] < 600e3 && now - lastAt < 290e3) { lastV = v; return }
    lastV = v; lastAt = now; sentV[v] = now;
    const me = typeof ME === 'function' ? ME() : null;
    rpc('track', { p_dev: dev(), p_view: v, p_src: SRC || (SRC = source()), p_mob: mob(), p_sid: me && me.sid || null }).catch(() => { });
  }
  window.addEventListener('load', () => {
    SRC = source();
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
  const AD_SRC = 'brand/adstats.js?v=5';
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

  /* ---------- admin header: icons, Payments badge, one scrolling row ---------- */
  const NAVI = { stats: 'chart-column', home: 'house', teacher: 'mic', rres: 'book-open', lres: 'headphones', wteach: 'pen-line', hwadm: 'notebook-pen', hwrep: 'trending-up', rpay: 'wallet', settings: 'settings' };
  function decorateNav() {
    const on = typeof isT === 'function' && isT() && PREP();
    document.body.classList.toggle('adm', !!on);
    const n = document.getElementById('hdrNav'); if (!on || !n || !window.LI) return;
    n.querySelectorAll(':scope>button[data-go]').forEach(b => { const k = b.dataset.go; if (NAVI[k] && !b.querySelector('.li')) b.insertAdjacentHTML('afterbegin', LI(NAVI[k])) });
    const lb = n.querySelector('#lockB'); if (lb && !lb.querySelector('.li')) lb.insertAdjacentHTML('afterbegin', LI('lock'));
    let p = 0; try { p = +sessionStorage.getItem('mls_admpend') || 0 } catch (e) { }
    const pb = n.querySelector('button[data-go="rpay"]'); if (pb) { let bd = pb.querySelector('.nb'); if (p && !bd) pb.insertAdjacentHTML('beforeend', `<span class="nb">${p}</span>`); else if (bd) { if (p) bd.textContent = p; else bd.remove() } }
  }
  function watchNav() {
    const n = document.getElementById('hdrNav'); if (!n) return;
    let busy = false;
    new MutationObserver(() => { if (busy) return; busy = true; decorateNav(); busy = false }).observe(n, { childList: true });
    decorateNav();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchNav); else watchNav();
  window.__adNav = decorateNav; /* adstats.js refreshes the Payments badge after loading numbers */
})();
