/* Seasonal effects, winter 2026/27 (Islamov picked A + B on 2026-12-20: snow + frosted logo).
   Default kinds: snow + frost. localStorage mls_season overrides with a list ('snow frost', 'ny', 'off'; preview: ?season=…).
   snow  = snowfall canvas (3 depth layers, wind gusts, scroll parallax) on home / landing only; switch "Qor" in the Men sheet (mls_snow='0')
   frost = snow cap on the logo + icicle edge under the header (static, ~0 cost)
   ny    = New Year 2027 garland under the header + countdown card on home / landing (kept for a later pick)
   Rules: never during a test (prepInTest), prefers-reduced-motion → no movement, html.mlite → no canvas, light + dark.
   Everything switches itself off after 2027-02-28. */
(function () {
  const q = new URLSearchParams(location.search).get('season');
  if (q) try { localStorage.mls_season = q } catch (e) { }
  const raw = (() => { try { return localStorage.mls_season || 'snow frost' } catch (e) { return 'snow frost' } })();
  const end = new Date('2027-02-28T23:59:59+05:00');
  if (raw === 'off' || Date.now() > end) return;
  const K = new Set(raw.split(/[\s,+]+/)), has = k => K.has(k);
  const H = document.documentElement, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inTest = () => window.prepInTest && prepInTest();
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const homeish = () => ['home', ''].includes(cv()) && !inTest();
  K.forEach(k => H.classList.add('sz-' + k));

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
#szSnow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
body.rdx-on #szSnow,body.inexam #szSnow,body.rdx-on .szgar,body.inexam .szgar,body.rdx-on .szcd,body.inexam .szcd{display:none!important}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* frost: cap on logo + icicle edge */
  const CAP = '<svg class="szcap" viewBox="0 0 38 11" aria-hidden="true"><path d="M1 7C1 3 5 1 10 2c3-2 8-2 11 0 4-1 9-1 12 1 3 1 4 3 4 5 0 1-1 1.5-2 1-1 0-1.5 2-2.5 2S31 9 30 8.5c-2 .5-4 .5-6 0-1 0-1 2.5-2 2.5s-1.5-2-2.5-2.5c-3 .5-6 .5-9 0-1 0-1.5 1.5-2.5 1.5S6.5 8.5 5.5 8.5C4 9 1 9 1 7z" fill="#fff"/><path d="M6 4.5c3-1.5 7-2 10-1.5" stroke="#cfe6ff" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>';
  function decorate() {
    const hd = document.querySelector('header'); if (!hd) return;
    if (has('frost')) {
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
    if (has('ny') && !hd.querySelector('.szgar')) {
      let b = ''; for (let i = 0; i < 40; i++) b += `<i style="left:calc(${(i + .5) * 2.5}% - 3px)"></i>`;
      hd.insertAdjacentHTML('beforeend', `<span class="szgar" aria-hidden="true"><svg viewBox="0 0 400 16" preserveAspectRatio="none"><path d="M0 3 Q5 9 10 3 T20 3 T30 3 T40 3 T50 3 T60 3 T70 3 T80 3 T90 3 T100 3 T110 3 T120 3 T130 3 T140 3 T150 3 T160 3 T170 3 T180 3 T190 3 T200 3 T210 3 T220 3 T230 3 T240 3 T250 3 T260 3 T270 3 T280 3 T290 3 T300 3 T310 3 T320 3 T330 3 T340 3 T350 3 T360 3 T370 3 T380 3 T390 3 T400 3" stroke="#6b7a90" stroke-width="1" fill="none" vector-effect="non-scaling-stroke"/></svg>${b}</span>`);
    }
    if (has('ny')) countdown();
  }

  /* ny: countdown card on home / landing */
  const NY = new Date('2027-01-01T00:00:00+05:00');
  function countdown() {
    const app = document.getElementById('app'); if (!app || !homeish() || Date.now() > NY) return;
    if (app.querySelector('.szcd')) return tick();
    let anchor = app.querySelector('.pdh, .ph'); if (!anchor) return;
    if (anchor.classList.contains('pdh') && anchor.nextElementSibling) anchor = anchor.nextElementSibling;
    const T = window.T || ((e, u) => u);
    anchor.insertAdjacentHTML('afterend', `<div class="szcd" role="note"><span class="szt"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffd27a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18M2 12h20"/></svg></span><div><b>${T('New Year 2027 is coming', '2027-yilga oz qoldi')}</b><small>${T('Meet it one level higher: 20 minutes a day.', 'Uni bir daraja yuqori kutib oling: kuniga 20 daqiqa.')}</small></div><div class="szn"></div></div>`);
    tick();
  }
  function tick() {
    const n = document.querySelector('.szcd .szn'); if (!n) return;
    let s = Math.max(0, (NY - Date.now()) / 1000) | 0;
    const d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0;
    const T = window.T || ((e, u) => u);
    n.innerHTML = `<span><em>${d}</em>${T('days', 'kun')}</span><span><em>${h}</em>${T('hrs', 'soat')}</span><span><em>${m}</em>${T('min', 'daq')}</span>`;
  }
  if (has('ny')) setInterval(() => { if (!document.hidden) tick() }, 30000);

  /* snow: one canvas, 3 depth layers (far / mid / near), soft pre-rendered flakes, wind gusts, scroll parallax.
     ~70 flakes on a phone, ~120 on a computer; home / landing only, paused when hidden, in a test or while a sheet / pop-up is open.
     2026-12-24: drawn ~20 times a second (it moves slowly) and it rests after 20 s without a touch or scroll; it goes on with the next one. */
  const snowOff = () => { try { return localStorage.mls_snow === '0' } catch (e) { return false } };
  let act = Date.now(), chk = 0, onNow = false;
  const wake = () => { act = Date.now(); if (!raf) snow() };
  let cvs, ctx, flakes = [], raf = 0, last = 0, sy = scrollY, born = 0, spr = {};
  const LAY = [ // r: radius px, v: fall px/s, a: alpha, d: depth (wind + parallax)
    { n: [40, 70], r: [.7, 1.5], v: [14, 24], a: [.35, .6], d: .35 },
    { n: [22, 38], r: [1.6, 2.8], v: [28, 44], a: [.6, .85], d: .7 },
    { n: [7, 12], r: [3, 5.2], v: [52, 78], a: [.7, .95], d: 1.15 }];
  function snowOn() {
    if (!has('snow') || snowOff() || calm() || H.classList.contains('mlite')) return false;
    return homeish() && !document.hidden && Date.now() - act < 20e3 && !document.querySelector('#psheet.open,.lask,.rkov,.rdDlg,#phello,#nwNote:not([hidden]),.pmsh,.fnov,.prmod');
  }
  function sprite(dark) { // white soft flake; on light pages a small soft blue-grey dot
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    if (dark) { r.addColorStop(0, '#fff'); r.addColorStop(.45, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)') }
    else { r.addColorStop(0, 'rgba(176,199,232,.75)'); r.addColorStop(.45, 'rgba(186,206,236,.5)'); r.addColorStop(1, 'rgba(186,206,236,0)') } /* 2026-12-23: soft blue-grey dots; the old white flake with a rim looked like bubbles over the text */
    g.fillStyle = r; g.beginPath(); g.arc(32, 32, 32, 0, 6.283); g.fill(); return c;
  }
  const rnd = (a) => a[0] + Math.random() * (a[1] - a[0]);
  function size() { const r = Math.min(devicePixelRatio || 1, innerWidth < 600 ? 1 : 1.5); cvs.width = innerWidth * r; cvs.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0) }
  function mk(L, y) {
    return { L, x: Math.random() * (innerWidth + 80) - 40, y: y == null ? -12 - Math.random() * 40 : y, r: rnd(L.r), v: rnd(L.v), a: rnd(L.a),
      p: Math.random() * 6.28, f: .6 + Math.random() * 1.1, s: 8 + Math.random() * 22, t: Math.random() * 6.28 };
  }
  function wind(t) { // slow gusts: sum of sines, −1…1 → px/s
    return (Math.sin(t * .13) * .6 + Math.sin(t * .37 + 1.3) * .3 + Math.sin(t * .071 + 4) * .4) * 26;
  }
  function loop(ts) {
    raf = 0;
    if (last && ts - last < 48) { raf = requestAnimationFrame(loop); return } /* ~20 frames a second */
    if (!chk-- || !onNow) { chk = 6; onNow = snowOn() }
    if (!onNow) { if (ctx) ctx.clearRect(0, 0, innerWidth, innerHeight); return }
    const dt = Math.min(.1, (ts - (last || ts)) / 1000); last = ts; const t = ts / 1000;
    const dark = H.getAttribute('data-pt') === 'dark', S = spr[dark ? 'd' : 'l'] || (spr[dark ? 'd' : 'l'] = sprite(dark));
    const dy = scrollY - sy; sy = scrollY; const w = wind(t), W = innerWidth, Hh = innerHeight;
    const fade = Math.min(1, (ts - born) / 1500);
    ctx.clearRect(0, 0, W, Hh);
    for (const f of flakes) {
      const d = f.L.d;
      f.p += dt * f.f; f.t += dt * (1.5 + d);
      f.y += f.v * dt - dy * d * .35;
      f.x += (w * d + Math.sin(f.p) * f.s) * dt;
      if (f.y > Hh + 12) Object.assign(f, mk(f.L));
      else if (f.y < -60) f.y = Hh + 10;
      if (f.x > W + 40) f.x = -30; else if (f.x < -40) f.x = W + 30;
      const z = f.r * 2.6 * (1 + Math.sin(f.t) * .08); // slight tumble
      if (!dark && d > 1) continue; /* light theme: no big near flakes over the text */
      ctx.globalAlpha = f.a * fade; ctx.drawImage(S, f.x - z, f.y - z, z * 2, z * 2);
    }
    raf = requestAnimationFrame(loop);
  }
  function snow() {
    if (!has('snow')) return;
    if (!cvs) {
      if (!snowOn()) return;
      cvs = document.createElement('canvas'); cvs.id = 'szSnow'; cvs.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cvs); ctx = cvs.getContext('2d'); size(); addEventListener('resize', size);
      const big = innerWidth >= 600 ? 1 : 0;
      for (const L of LAY) for (let i = 0; i < L.n[big]; i++) flakes.push(mk(L, Math.random() * innerHeight));
    }
    if (!raf && (onNow = snowOn())) { last = 0; chk = 0; sy = scrollY; if (!born) born = performance.now(); raf = requestAnimationFrame(loop) }
  }
  /* switch "Qor" in the Men sheet, under "Ovoz va titrash" */
  function addSwitch() {
    if (!has('snow')) return;
    const after = document.querySelector('#psheet #shSfx') || document.querySelector('#psheet #shTheme');
    if (!after || document.getElementById('shSnow')) return;
    const T2 = (e, u) => (window.T ? T(e, u) : u), on = !snowOff();
    after.insertAdjacentHTML('afterend', `<button class="shi" id="shSnow" type="button" style="--c:#5aa9ff"><span class="dic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 2 3-2M9 20l3-2 3 2"/></svg></span><span><b>${T2('Snow', 'Qor')}</b><small>${on ? T2('On · tap to turn off', 'Yoqilgan · oʻchirish uchun bosing') : T2('Off · tap to turn on', 'Oʻchirilgan · yoqish uchun bosing')}</small></span></button>`);
    document.getElementById('shSnow').onclick = e => { e.stopPropagation(); try { localStorage.mls_snow = snowOff() ? '1' : '0' } catch (x) { } document.getElementById('shSnow').remove(); addSwitch(); snow() };
  }

  let runT = 0;
  const run = () => { if (!runT) runT = setTimeout(() => { runT = 0; decorate(); snow(); addSwitch() }, 60) };
  const start = () => {
    run();
    const app = document.getElementById('app');
    if (app) new MutationObserver(() => setTimeout(run, 30)).observe(app, { childList: true });
    new MutationObserver(run).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(addSwitch).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', run);
    ['pointerdown', 'scroll', 'keydown'].forEach(e => addEventListener(e, wake, { passive: true, capture: true }));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
