/* CEFRprep landing hero (2026-12-14, Islamov: "3 ni qoʻsh, ostiga kichik qilib 1 ni"):
   - replaces the sample "Daraja xaritasi" card with a rotating 3D level ring: a glowing level badge in the middle,
     Reading / Listening / Writing / Speaking orbiting on a tilted ring (depth = size + blur + z-order). Tap a planet →
     that section. Orbit pauses while the pointer is on it, so a planet is easy to tap.
   - under it a small 60-second mini test: 3 grammar questions (B1 → B2 → C1). The estimated level lands in the middle
     of the ring with a burst; then one button to the real 20-minute level test. Result kept in mls_minilv.
   Landing only (not logged in). prep.js is not touched: .hmap cards are swapped as soon as the landing renders. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const I = n => (window.LI ? LI(n) : '');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tap = k => window.prepTap && prepTap(k);
  const sfx = k => window.prepSfx && prepSfx(k);
  const P = () => [
    ['reading', 'book-open', '#2f6fd6', 'Reading'], ['listening', 'headphones', '#14a39a', 'Listening'],
    ['writing', 'pen-line', '#e0702e', 'Writing'], ['learn', 'mic', '#9b4fc4', 'Speaking']];
  const Q = () => [
    { lv: 'B1', q: T2('If it rains tomorrow, we ___ at home.', 'Ertaga yomgʻir yogʻsa, biz uyda ___.'), en: 'If it rains tomorrow, we ___ at home.', o: ['stay', 'will stay', 'stayed', 'would stay'], a: 1 },
    { lv: 'B2', q: 'By the time we arrived, the film ___.', en: 'By the time we arrived, the film ___.', o: ['already started', 'has already started', 'had already started', 'was already start'], a: 2 },
    { lv: 'C1', q: 'Hardly ___ the room when the phone rang.', en: 'Hardly ___ the room when the phone rang.', o: ['I had entered', 'had I entered', 'I entered', 'did I entered'], a: 1 },
  ];
  let saved = null; try { saved = JSON.parse(localStorage.getItem('mls_minilv') || 'null') } catch (e) { }

  function orbitHTML() {
    const lv = saved ? saved.lv : 'B2';
    return `<div class="horb" aria-label="${T2('Exam sections', 'Imtihon boʻlimlari')}">
      <div class="hostars" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--d:${(i % 6) * .5}s"></i>`).join('')}</div>
      <div class="horing r1" aria-hidden="true"></div><div class="horing r2" aria-hidden="true"></div>
      <div class="hocore" aria-live="polite"><span class="hoglow" aria-hidden="true"></span><b class="holv">${lv}</b><small>${saved ? T2('warm-up result', 'mashq natijasi') : T2('your target?', 'maqsadingiz?')}</small></div>
      ${P().map(([g, ic, c, n], i) => `<button type="button" class="hopl" data-go="${g}" style="--c:${c}" data-i="${i}"><span class="hopi">${I(ic)}</span><span class="hopn">${n}</span></button>`).join('')}
    </div>`;
  }
  function miniHTML() {
    return `<div class="hmini"><div class="hmh2"><span>${I('zap')}${T2('Grammar warm-up · 1 minute', 'Grammatika mashqi · 1 daqiqa')}</span><em>${T2('3 questions', '3 ta savol')}</em></div><div class="hmbody">${saved ? doneHTML(saved.n) : startHTML()}</div></div>`;
  }
  const startHTML = () => `<p class="hmp">${T2('Three grammar questions, B1 to C1. Just for fun: it is not the level test.', 'B1 dan C1 gacha 3 ta grammatika savoli. Shunchaki mashq: bu daraja testi emas.')}</p><button type="button" class="hmgo" data-mini="start">${T2('Start', 'Boshlash')} ${I('arrow-right')}</button>`;
  const lvOf = n => n >= 3 ? 'C1' : n === 2 ? 'B2' : n === 1 ? 'B1' : T2('below B1', 'B1 dan past');
  const doneHTML = n => `<div class="hmres"><b>${lvOf(n)}</b><span>${T2(`${n}/3 right · not a level test`, `${n}/3 toʻgʻri · daraja testi emas`)}</span></div><button type="button" class="hmgo pri" data-go="level">${T2('Your real level: the level test', 'Haqiqiy darajangiz: daraja testi')} ${I('arrow-right')}</button><button type="button" class="hmagain" data-mini="start">${I('rotate-ccw')}${T2('Again', 'Qayta')}</button>`;

  function runMini(box) {
    const qs = Q(); let k = 0, n = 0; const body = box.querySelector('.hmbody');
    const show = () => {
      const x = qs[k];
      body.innerHTML = `<div class="hmdots">${qs.map((_, i) => `<i class="${i < k ? 'on' : i === k ? 'cur' : ''}"></i>`).join('')}<span>${x.lv}</span></div><p class="hmq">${x.en}</p><div class="hmo">${x.o.map((o, i) => `<button type="button" data-o="${i}">${o}</button>`).join('')}</div>`;
      body.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        if (body.dataset.lock) return; body.dataset.lock = 1;
        const ok = +b.dataset.o === x.a; if (ok) n++;
        b.classList.add(ok ? 'ok' : 'bad'); if (!ok) body.querySelector(`[data-o="${x.a}"]`).classList.add('ok'); sfx(ok ? 'good' : 'bad');
        setTimeout(() => { delete body.dataset.lock; k++; if (k < qs.length) show(); else finish() }, 750);
      });
    };
    const finish = () => {
      saved = { n, lv: lvOf(n), at: Date.now() }; try { localStorage.setItem('mls_minilv', JSON.stringify(saved)) } catch (e) { }
      body.innerHTML = doneHTML(n); sfx('done');
      document.querySelectorAll('.horb').forEach(o => { const c = o.querySelector('.hocore'); c.querySelector('.holv').textContent = saved.lv; c.querySelector('small').textContent = T2('warm-up result', 'mashq natijasi'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); burst(o) });
      const o = box.parentNode.querySelector('.horb'); if (o && o.getBoundingClientRect().top < 60) o.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' });
    };
    show();
  }
  function burst(o) {
    if (calm() || document.documentElement.classList.contains('mlite')) return;
    const b = document.createElement('div'); b.className = 'hoburst'; b.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 22; i++) { const s = document.createElement('i'), a = i / 22 * Math.PI * 2, r = 80 + Math.random() * 50; s.style.cssText = `--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px;background:${['#3ddc97', '#7c5cff', '#2f6fd6', '#fff'][i % 4]}`; b.appendChild(s) }
    o.appendChild(b); setTimeout(() => b.remove(), 1300);
  }

  /* orbit motion: one rAF for all rings on the page. Sizes come from a ResizeObserver (no layout read per frame), no per-frame
     blur filter (depth = size + opacity + z-order), and the loop stops while the tab is hidden or the ring is off screen. */
  const rings = new Set(); let raf = 0;
  const RO = window.ResizeObserver ? new ResizeObserver(L => L.forEach(e => { const o = e.target; o._W = o.clientWidth; o._H = o.clientHeight; place(o) })) : null;
  const IO = window.IntersectionObserver ? new IntersectionObserver(L => { L.forEach(e => { e.target._off = !e.isIntersecting }); kick() }) : null;
  function size(o) { if (!o._W || !RO) { o._W = o.clientWidth; o._H = o.clientHeight } }
  function frame(now) {
    raf = 0; let run = false;
    rings.forEach(o => {
      if (!o.isConnected) { rings.delete(o); if (RO) RO.unobserve(o); if (IO) IO.unobserve(o); return }
      if (o._off) { o._t = 0; return }
      run = true;
      if (o.dataset.hold !== '1') o._a = (o._a || 0) + (now - (o._t || now)) * .00022;
      o._t = now; place(o);
    });
    if (run && !calm() && document.visibilityState === 'visible') raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && rings.size && !calm() && document.visibilityState === 'visible') { rings.forEach(o => { o._t = 0 }); raf = requestAnimationFrame(frame) } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0 } });
  function place(o) {
    size(o); const w = o._W, h = o._H, rx = w * .4, ry = h * .2, cy = h * .53;
    (o._pl || (o._pl = [...o.querySelectorAll('.hopl')])).forEach(p => {
      const a = (o._a || 0) + (+p.dataset.i) * Math.PI / 2 + .4, x = Math.cos(a) * rx, y = Math.sin(a) * ry, d = (Math.sin(a) + 1) / 2; // d: 0 back … 1 front
      p.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${(y + cy - h / 2).toFixed(1)}px) scale(${(.72 + d * .38).toFixed(3)})`;
      p.style.zIndex = d > .5 ? 4 : 1; p.style.opacity = (.5 + d * .5).toFixed(2);
    });
  }
  function start(o) {
    rings.add(o); if (RO) RO.observe(o); if (IO) IO.observe(o); place(o);
    o.addEventListener('pointerenter', () => o.dataset.hold = '1'); o.addEventListener('pointerleave', () => o.dataset.hold = '');
    o.addEventListener('pointerdown', () => { o.dataset.hold = '1'; clearTimeout(o._h); o._h = setTimeout(() => o.dataset.hold = '', 2500) });
    kick();
  }

  function swap() {
    const maps = document.querySelectorAll('#app .hmap:not(.hox)'); if (!maps.length) return;
    maps.forEach(m => {
      const host = m.parentNode; host.classList.add('horbhost');
      const wrap = document.createElement('div'); wrap.className = 'horbw'; wrap.innerHTML = orbitHTML() + miniHTML();
      m.classList.add('hox'); m.replaceWith(wrap);
      start(wrap.querySelector('.horb'));
      wrap.addEventListener('click', e => { const s = e.target.closest('[data-mini="start"]'); if (s) { e.preventDefault(); runMini(wrap.querySelector('.hmini')) } });
    });
  }
  if (!RO) { let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => rings.forEach(o => { o._W = 0; place(o) }), 150) }) }
  function boot() { const app = document.getElementById('app'); if (!app) return; new MutationObserver(swap).observe(app, { childList: true }); swap() }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
