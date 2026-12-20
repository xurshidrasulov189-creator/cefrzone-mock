/* Seasonal effects (winter 2026/27 PREVIEW, not wired into index.html yet).
   Variant picked by localStorage mls_season = 'snow' | 'frost' | 'ny' (preview: ?season=snow|frost|ny).
   snow  = light snowfall canvas on home / landing only
   frost = snow cap on the logo + frosted icicle edge under the header (static, ~0 cost)
   ny    = New Year 2027 garland under the header + countdown card on home / landing
   Rules: never during a test (prepInTest), prefers-reduced-motion → no movement, html.mlite → no canvas, light + dark. */
(function () {
  const q = new URLSearchParams(location.search).get('season');
  if (q) try { localStorage.mls_season = q } catch (e) { }
  const kind = (() => { try { return localStorage.mls_season || '' } catch (e) { return '' } })();
  const end = new Date('2027-02-28T23:59:59+05:00');
  if (!kind || kind === 'off' || Date.now() > end) return;
  const H = document.documentElement, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inTest = () => window.prepInTest && prepInTest();
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const homeish = () => ['home', ''].includes(cv()) && !inTest();
  H.classList.add('sz-' + kind);

  const css = `
html.sz-frost .brand .pw{position:relative}
html.sz-frost .brand .pw svg{overflow:visible}
.szcap{position:absolute;left:-1px;top:-5px;width:38px;height:11px;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(20,40,80,.25))}
html.sz-frost header,html.sz-ny header{position:relative}
.szice{position:absolute;left:0;right:0;bottom:-9px;height:10px;pointer-events:none;z-index:2}.szice svg{display:block;width:100%;height:10px}
html[data-pt=dark] .szice{opacity:.55}
.szgar{position:absolute;left:0;right:0;bottom:-14px;height:16px;pointer-events:none;z-index:2;overflow:hidden}
.szgar svg{width:100%;height:16px;display:block}
.szgar i{position:absolute;top:5px;width:7px;height:9px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;animation:szTw 2.4s ease-in-out infinite}
.szgar i:nth-child(4n+1){background:#ffb547;box-shadow:0 0 8px #ffb547}.szgar i:nth-child(4n+2){background:#36d39a;box-shadow:0 0 8px #36d39a;animation-delay:.6s}
.szgar i:nth-child(4n+3){background:#ff6b8b;box-shadow:0 0 8px #ff6b8b;animation-delay:1.2s}.szgar i:nth-child(4n){background:#7aa8ff;box-shadow:0 0 8px #7aa8ff;animation-delay:1.8s}
@keyframes szTw{0%,100%{opacity:1}50%{opacity:.35}}
html.mlite .szgar i{animation:none;box-shadow:none}
@media(prefers-reduced-motion:reduce){.szgar i{animation:none}}
.szcd{display:flex;align-items:center;gap:12px;margin:12px 0;padding:12px 14px;border-radius:16px;color:#fff;
 background:linear-gradient(135deg,#0d2446,#173e6e 60%,#1f5a7a);border:1px solid rgba(255,255,255,.12);position:relative;overflow:hidden}
.szcd .szt{flex:none;width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:rgba(255,255,255,.1)}
.szcd b{display:block;font-size:15px;line-height:1.25}.szcd small{display:block;font-size:13px;opacity:.8;margin-top:2px}
.szcd .szn{margin-left:auto;display:flex;gap:6px;flex:none}
.szcd .szn span{min-width:40px;text-align:center;padding:5px 4px;border-radius:10px;background:rgba(255,255,255,.1);font-size:11px;line-height:1.1}
.szcd .szn span em{display:block;font-style:normal;font-weight:800;font-size:17px;color:#ffd27a}
@media(max-width:420px){.szcd{flex-wrap:wrap;padding:12px}.szcd .szn{margin-left:52px}}
#szSnow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40}
body.rdx-on #szSnow,body.inexam #szSnow,body.rdx-on .szgar,body.inexam .szgar,body.rdx-on .szcd,body.inexam .szcd{display:none!important}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* frost: cap on logo + icicle edge */
  const CAP = '<svg class="szcap" viewBox="0 0 38 11" aria-hidden="true"><path d="M1 7C1 3 5 1 10 2c3-2 8-2 11 0 4-1 9-1 12 1 3 1 4 3 4 5 0 1-1 1.5-2 1-1 0-1.5 2-2.5 2S31 9 30 8.5c-2 .5-4 .5-6 0-1 0-1 2.5-2 2.5s-1.5-2-2.5-2.5c-3 .5-6 .5-9 0-1 0-1.5 1.5-2.5 1.5S6.5 8.5 5.5 8.5C4 9 1 9 1 7z" fill="#fff"/><path d="M6 4.5c3-1.5 7-2 10-1.5" stroke="#cfe6ff" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>';
  function decorate() {
    const hd = document.querySelector('header'); if (!hd) return;
    if (kind === 'frost') {
      const pw = document.querySelector('#brandBtn .pw');
      if (pw && !pw.querySelector('.szcap')) pw.insertAdjacentHTML('afterbegin', CAP);
      const ic = pw && pw.querySelector('svg:not(.szcap)'), cp = pw && pw.querySelector('.szcap');
      if (ic && cp) { const a = ic.getBoundingClientRect(), b = pw.getBoundingClientRect(), w = a.width;
        if (w) { cp.style.top = (a.top - b.top - w * .17) + 'px'; cp.style.left = (a.left - b.left - 1) + 'px'; cp.style.width = (w + 2) + 'px'; cp.style.height = (w * .3) + 'px' } }
      if (!hd.querySelector('.szice')) {
        let d = 'M0 0H400V1', x = 400; while (x > 0) { const w = 5 + Math.random() * 7, h = 2 + Math.random() * 8; d += `L${(x - w / 2).toFixed(1)} ${h.toFixed(1)}L${(x - w).toFixed(1)} 1`; x -= w }
        hd.insertAdjacentHTML('beforeend', `<span class="szice" aria-hidden="true"><svg viewBox="0 0 400 10" preserveAspectRatio="none"><path d="${d}L0 1Z" fill="#eaf4ff" fill-opacity=".9"/></svg></span>`);
      }
    }
    if (kind === 'ny' && !hd.querySelector('.szgar')) {
      let b = ''; for (let i = 0; i < 40; i++) b += `<i style="left:calc(${(i + .5) * 2.5}% - 3px)"></i>`;
      hd.insertAdjacentHTML('beforeend', `<span class="szgar" aria-hidden="true"><svg viewBox="0 0 400 16" preserveAspectRatio="none"><path d="M0 3 Q5 9 10 3 T20 3 T30 3 T40 3 T50 3 T60 3 T70 3 T80 3 T90 3 T100 3 T110 3 T120 3 T130 3 T140 3 T150 3 T160 3 T170 3 T180 3 T190 3 T200 3 T210 3 T220 3 T230 3 T240 3 T250 3 T260 3 T270 3 T280 3 T290 3 T300 3 T310 3 T320 3 T330 3 T340 3 T350 3 T360 3 T370 3 T380 3 T390 3 T400 3" stroke="#6b7a90" stroke-width="1" fill="none" vector-effect="non-scaling-stroke"/></svg>${b}</span>`);
    }
    if (kind === 'ny') countdown();
  }

  /* ny: countdown card on home / landing */
  const NY = new Date('2027-01-01T00:00:00+05:00');
  function countdown() {
    const app = document.getElementById('app'); if (!app || !homeish() || Date.now() > NY) return;
    if (app.querySelector('.szcd')) return tick();
    let anchor = app.querySelector('.pdh, .ph'); if (!anchor) return;
    if (anchor.classList.contains('pdh') && anchor.nextElementSibling) anchor = anchor.nextElementSibling;
    const T = window.T || ((e, u) => u);
    anchor.insertAdjacentHTML('afterend', `<div class="szcd" role="note"><span class="szt"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffd27a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18M2 12h20"/></svg></span><div><b>${T('New Year 2027 is coming', 'Yangi yil 2027 ga oz qoldi')}</b><small>${T('Meet it one level higher: 20 minutes a day.', 'Uni bir daraja yuqori kutib oling: kuniga 20 daqiqa.')}</small></div><div class="szn"></div></div>`);
    tick();
  }
  function tick() {
    const n = document.querySelector('.szcd .szn'); if (!n) return;
    let s = Math.max(0, (NY - Date.now()) / 1000) | 0;
    const d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0;
    const T = window.T || ((e, u) => u);
    n.innerHTML = `<span><em>${d}</em>${T('days', 'kun')}</span><span><em>${h}</em>${T('hrs', 'soat')}</span><span><em>${m}</em>${T('min', 'daq')}</span>`;
  }
  if (kind === 'ny') setInterval(() => { if (!document.hidden) tick() }, 30000);

  /* snow: one canvas, ~30–50 flakes, home / landing only, paused when hidden or in a test */
  let cvs, ctx, flakes = [], raf = 0, last = 0;
  function snowOn() {
    if (kind !== 'snow' || calm() || H.classList.contains('mlite')) return false;
    return homeish() && !document.hidden;
  }
  function size() { const r = Math.min(devicePixelRatio || 1, 2); cvs.width = innerWidth * r; cvs.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0) }
  function mk(y) { return { x: Math.random() * innerWidth, y: y == null ? -10 : y, r: 1.4 + Math.random() * 2.8, v: 18 + Math.random() * 32, w: Math.random() * 6.28, a: .55 + Math.random() * .4 } }
  function loop(t) {
    raf = 0; if (!snowOn()) { ctx && ctx.clearRect(0, 0, innerWidth, innerHeight); return }
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    const dark = H.getAttribute('data-pt') === 'dark';
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(90,130,190,.55)'; ctx.lineWidth = dark ? 0 : 1;
    for (const f of flakes) {
      f.y += f.v * dt; f.w += dt * .9; f.x += Math.sin(f.w) * 12 * dt;
      if (f.y > innerHeight + 6) Object.assign(f, mk());
      ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); if (!dark) ctx.stroke();
    }
    raf = requestAnimationFrame(loop);
  }
  function snow() {
    if (kind !== 'snow') return;
    if (!cvs) {
      cvs = document.createElement('canvas'); cvs.id = 'szSnow'; cvs.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cvs); ctx = cvs.getContext('2d'); size(); addEventListener('resize', size);
      const n = innerWidth < 600 ? 34 : 56; for (let i = 0; i < n; i++) flakes.push(mk(Math.random() * innerHeight));
    }
    if (!raf && snowOn()) { last = 0; raf = requestAnimationFrame(loop) }
  }

  function run() { decorate(); snow() }
  const start = () => {
    run();
    const app = document.getElementById('app');
    if (app) new MutationObserver(() => setTimeout(run, 30)).observe(app, { childList: true });
    new MutationObserver(run).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', run);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
