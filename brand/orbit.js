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
      <div class="hocore" aria-live="polite"><span class="hoglow" aria-hidden="true"></span><b class="holv">${lv}</b><small>${saved ? T2('your estimate', 'taxminiy darajangiz') : T2('your target?', 'maqsadingiz?')}</small></div>
      ${P().map(([g, ic, c, n], i) => `<button type="button" class="hopl" data-go="${g}" style="--c:${c}" data-i="${i}"><span class="hopi">${I(ic)}</span><span class="hopn">${n}</span></button>`).join('')}
    </div>`;
  }
  function miniHTML() {
    return `<div class="hmini"><div class="hmh2"><span>${I('zap')}${T2('Your level in 60 seconds', '60 soniyada darajangiz')}</span><em>${T2('3 questions', '3 ta savol')}</em></div><div class="hmbody">${saved ? doneHTML(saved.n) : startHTML()}</div></div>`;
  }
  const startHTML = () => `<p class="hmp">${T2('Three quick grammar questions, from B1 to C1. No sign-up.', 'B1 dan C1 gacha 3 ta tezkor grammatika savoli. Roʻyxatdan oʻtmasdan.')}</p><button type="button" class="hmgo" data-mini="start">${T2('Start', 'Boshlash')} ${I('arrow-right')}</button>`;
  const lvOf = n => n >= 3 ? 'C1' : n === 2 ? 'B2' : n === 1 ? 'B1' : T2('below B1', 'B1 dan past');
  const doneHTML = n => `<div class="hmres"><b>${lvOf(n)}</b><span>${T2(`${n}/3 right · a rough estimate`, `${n}/3 toʻgʻri · taxminiy natija`)}</span></div><button type="button" class="hmgo pri" data-go="welcome">${T2('Exact score: 20-minute test', 'Aniq ball: 20 daqiqalik test')} ${I('arrow-right')}</button><button type="button" class="hmagain" data-mini="start">${I('rotate-ccw')}${T2('Again', 'Qayta')}</button>`;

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
      document.querySelectorAll('.horb').forEach(o => { const c = o.querySelector('.hocore'); c.querySelector('.holv').textContent = saved.lv; c.querySelector('small').textContent = T2('your estimate', 'taxminiy darajangiz'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); burst(o) });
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

  /* orbit motion: one rAF for all rings on the page */
  const rings = new Set(); let raf = 0, t0 = performance.now();
  function frame(now) {
    raf = 0; let any = false;
    rings.forEach(o => {
      if (!o.isConnected) { rings.delete(o); return } any = true;
      if (o.dataset.hold !== '1' && document.visibilityState === 'visible') o._a = (o._a || 0) + (now - (o._t || now)) * .00022;
      o._t = now; place(o);
    });
    if (any && !calm()) raf = requestAnimationFrame(frame);
  }
  function place(o) {
    const w = o.clientWidth, h = o.clientHeight, rx = w * .4, ry = h * .2, cy = h * .53;
    o.querySelectorAll('.hopl').forEach(p => {
      const a = (o._a || 0) + (+p.dataset.i) * Math.PI / 2 + .4, x = Math.cos(a) * rx, y = Math.sin(a) * ry, d = (Math.sin(a) + 1) / 2; // d: 0 back … 1 front
      p.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${(y + cy - h / 2).toFixed(1)}px) scale(${(.72 + d * .38).toFixed(3)})`;
      p.style.zIndex = d > .5 ? 4 : 1; p.style.opacity = (.55 + d * .45).toFixed(2); p.style.filter = d < .35 ? `blur(${((.35 - d) * 2.4).toFixed(2)}px)` : '';
    });
  }
  function start(o) {
    rings.add(o); place(o);
    o.addEventListener('pointerenter', () => o.dataset.hold = '1'); o.addEventListener('pointerleave', () => o.dataset.hold = '');
    o.addEventListener('pointerdown', () => { o.dataset.hold = '1'; clearTimeout(o._h); o._h = setTimeout(() => o.dataset.hold = '', 2500) });
    if (!raf && !calm()) raf = requestAnimationFrame(frame);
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
  addEventListener('resize', () => rings.forEach(place));
  function boot() { const app = document.getElementById('app'); if (!app) return; new MutationObserver(swap).observe(app, { childList: true }); swap() }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
