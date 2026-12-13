/* CEFRprep motion layer (2026-12-13, Islamov: "more creative design, more animation, motion and effects").
   One file, no libraries. Everything here is decoration on top of the existing pages:
   1. Landing hero: slowly floating colour shapes; numbers count up from 0 when they come into view.
   2. Answers: an option that turns right (.ok/.good) pops + small burst; wrong (.bad) shakes. Buttons squish on press (CSS).
   3. Results (.rres): score ring fills and the number counts up; Prepi the mascot gives a tip. New level → full-screen badge.
   4. Streak flame flickers when the streak is alive; the 3-step ring fills; a finished goal ring glows.
   5. Every page: cards come in one after another (the page itself already fades in: #app.vin).
   6. Premium buttons shimmer; a locked card's lock wiggles.
   7. Prepi: small animated SVG mascot (original drawing) on the start card, results and empty rankings.
   8. Desktop: cards tilt a little in 3D under the mouse.
   prefers-reduced-motion → none of the motion. Slow phones (Save-Data, ≤2 GB RAM or ≤2 cores) → no shapes, bursts or tilt. */
(function () {
  if (window.SITE !== 'prep') return;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = navigator.connection || {};
  const lite = !!(C.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2));
  const $q = s => document.querySelector(s), $a = (s, r) => Array.from((r || document).querySelectorAll(s));
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const T2 = (e, u) => typeof T === 'function' ? T(e, u) : u;
  document.documentElement.classList.toggle('mlite', lite);

  /* ---------- 7. Prepi, the mascot (original: mint drop with a cap) ---------- */
  const prepi = (mood, size) => `<svg class="prepi ${mood || ''}" width="${size || 64}" height="${size || 64}" viewBox="0 0 120 120" aria-hidden="true">
    <defs><linearGradient id="ppg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cf0b0"/><stop offset="1" stop-color="#16a06a"/></linearGradient></defs>
    <ellipse class="pps" cx="60" cy="112" rx="28" ry="5" fill="rgba(15,42,74,.15)"/>
    <g class="ppb"><path d="M60 18c24 0 40 18 40 44 0 26-17 42-40 42S20 88 20 62c0-26 16-44 40-44z" fill="url(#ppg)"/>
      <path d="M33 50c4-14 14-22 27-23" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round" fill="none"/>
      <g class="ppe"><ellipse cx="47" cy="62" rx="6" ry="8" fill="#0f2a4a"/><ellipse cx="73" cy="62" rx="6" ry="8" fill="#0f2a4a"/><circle cx="49" cy="59" r="2" fill="#fff"/><circle cx="75" cy="59" r="2" fill="#fff"/></g>
      <path class="ppm" d="M50 80c6 6 14 6 20 0" stroke="#0f2a4a" stroke-width="4" stroke-linecap="round" fill="none"/>
      <circle cx="38" cy="76" r="5" fill="#ff8fa3" opacity=".55"/><circle cx="82" cy="76" r="5" fill="#ff8fa3" opacity=".55"/>
      <g class="ppc"><path d="M30 26l30-12 30 12-30 12z" fill="#0f2a4a"/><path d="M44 31v9c0 4 7 7 16 7s16-3 16-7v-9l-16 7z" fill="#1b3a60"/><path d="M86 28v14" stroke="#FFB547" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="44" r="4" fill="#FFB547"/></g>
      <path class="ppw" d="M98 66c8-4 12-12 10-20" stroke="#16a06a" stroke-width="9" stroke-linecap="round" fill="none"/></g></svg>`;
  window.prepPrepi = prepi;
  const bubble = (mood, txt) => `<div class="ppbox">${prepi(mood, 58)}<p class="ppsay">${txt}</p></div>`;

  /* ---------- helpers ---------- */
  function countUp(el, dur) {
    if (el.dataset.mc) return; el.dataset.mc = 1;
    const tn = Array.from(el.childNodes).find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!tn) return;
    const raw = tn.nodeValue, m = raw.match(/\d[\d\s ]*/); if (!m) return;
    const to = +m[0].replace(/\D/g, ''); if (!to || to > 1e7) return;
    const pre = raw.slice(0, m.index), post = raw.slice(m.index + m[0].length), sp = /\s/.test(m[0].trim());
    const fmt = n => sp ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(n);
    const t0 = performance.now(); dur = dur || 1100;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); tn.nodeValue = pre + fmt(Math.round(to * e)) + post; if (k < 1) requestAnimationFrame(step) };
    tn.nodeValue = pre + fmt(0) + post; requestAnimationFrame(step);
  }
  let io = null;
  const watch = (els, fn) => {
    if (!('IntersectionObserver' in window)) return els.forEach(fn);
    io = io || new IntersectionObserver(R => R.forEach(r => { if (r.isIntersecting) { io.unobserve(r.target); (r.target._mfn || (() => { }))(r.target) } }), { rootMargin: '0px 0px -30px 0px' });
    els.forEach(e => { e._mfn = fn; io.observe(e) });
  };
  function burst(el, n) {
    if (calm() || lite || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const b = document.createElement('div'); b.className = 'mburst'; b.setAttribute('aria-hidden', 'true');
    b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top + r.height / 2) + 'px';
    const COL = ['#3ddc97', '#FFB547', '#2f6fd6', '#ff7a59', '#9b4fc4'];
    for (let i = 0; i < (n || 12); i++) { const p = document.createElement('i'), a = Math.PI * 2 * i / (n || 12) + Math.random() * .4, d = 34 + Math.random() * 30; p.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;background:${COL[i % COL.length]}`; b.appendChild(p) }
    document.body.appendChild(b); setTimeout(() => b.remove(), 800);
  }
  const anim = (el, cls) => { if (calm()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener('animationend', () => el.classList.remove(cls), { once: true }) };
  function ring(svgCircle, frac) {
    const L = 2 * Math.PI * (+svgCircle.getAttribute('r') || 26);
    svgCircle.setAttribute('stroke-dasharray', L);
    const end = L * (1 - Math.max(0, Math.min(1, frac)));
    if (calm() || !svgCircle.animate) { svgCircle.setAttribute('stroke-dashoffset', end); return }
    svgCircle.setAttribute('stroke-dashoffset', end);
    svgCircle.animate([{ strokeDashoffset: L }, { strokeDashoffset: end }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  /* ---------- 9. swipe carousel with dots; the centred card is full size, the others step back ---------- */
  function carousel(box, o) {
    if (box.dataset.car) return; box.dataset.car = 1;
    const K = Array.from(box.children); if (K.length < 2) return;
    box.classList.add('acar', 'acar-' + (o.w || 'wide'));
    const dots = document.createElement('div'); dots.className = 'acdots'; dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = K.map((_, i) => `<i data-i="${i}"></i>`).join(''); box.after(dots);
    let on = 0, user = false, t = 0;
    const mark = i => { on = i; K.forEach((k, j) => k.classList.toggle('acon', j === i)); dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === i)) };
    mark(0);
    if ('IntersectionObserver' in window) { const io2 = new IntersectionObserver(R => R.forEach(r => { if (r.isIntersecting) mark(K.indexOf(r.target)) }), { root: box, threshold: .6 }); K.forEach(k => io2.observe(k)) }
    const to = i => box.scrollTo({ left: K[i].offsetLeft - box.offsetLeft - parseFloat(getComputedStyle(box).paddingLeft || 0), behavior: calm() ? 'auto' : 'smooth' });
    dots.addEventListener('click', e => { const d = e.target.closest('i'); if (d) { user = true; to(+d.dataset.i) } });
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => box.addEventListener(ev, () => { user = true }, { passive: true }));
    if (!calm() && (o.fx === 'cover' || o.fx === 'para')) {
      let raf = 0; const fx = () => { raf = 0; const bw = box.clientWidth, c0 = box.scrollLeft + bw / 2;
        K.forEach(k => { const d = Math.max(-1.6, Math.min(1.6, (k.offsetLeft - box.offsetLeft + k.offsetWidth / 2 - c0) / k.offsetWidth));
          if (o.fx === 'cover') { k.style.transform = `perspective(900px) rotateY(${(-d * 28).toFixed(1)}deg) scale(${(1 - Math.min(1, Math.abs(d)) * .14).toFixed(3)})`; k.style.opacity = (1 - Math.min(1, Math.abs(d)) * .35).toFixed(2); k.style.zIndex = 10 - Math.round(Math.abs(d) * 3) }
          else { const a = k.querySelector('.lsa') || k.firstElementChild; if (a) a.style.transform = `translateX(${(d * -46).toFixed(1)}px)` } }) };
      box.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(fx) }, { passive: true }); fx();
    }
    if (o.auto && !calm()) t = setInterval(() => { if (!document.contains(box)) return clearInterval(t); if (user || document.hidden) return; const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; to((on + 1) % K.length) }, o.auto);
  }

  /* ---------- per page (runs after every render of #app) ---------- */
  function page() {
    const app = document.getElementById('app'); if (!app) return;
    const test = document.body.classList.contains('rdx-on') || document.body.classList.contains('inexam') || !!$q('.rx');
    /* 1. landing hero */
    const ph = $q('section.ph');
    if (ph && !ph.querySelector('.mblobs') && !calm() && !lite) ph.insertAdjacentHTML('afterbegin', '<div class="mblobs" aria-hidden="true"><i></i><i></i><i></i><i></i></div>');
    if (!calm()) watch($a('section.ph .stats b, #wmNums b, .rhero .facts b, .pdv:not(.lvl3)').filter(e => !e.dataset.mc), e => countUp(e));
    /* 5. cards one after another */
    if (!test && !calm()) $a('#app .card, #app .hubc, #app .xtool, #app .rtc').filter(e => !e.dataset.ms && !e.classList.contains('rvh')).slice(0, 14).forEach((e, i) => { e.dataset.ms = 1; e.style.setProperty('--mi', i); e.classList.add('mcin'); e.addEventListener('animationend', () => e.classList.remove('mcin'), { once: true }) });
    /* 4. streak + rings */
    const sv = $q('.pd-str .pdv'); if (sv && !/^\s*0/.test(sv.textContent)) sv.closest('.pd-str').classList.add('mlive');
    $a('.pdring circle.on').forEach(c => { if (c.dataset.mr) return; c.dataset.mr = 1; const L = 2 * Math.PI * 26, off = +c.getAttribute('stroke-dashoffset') || 0, f = 1 - off / L; ring(c, f); if (f >= .999) c.closest('.pdst')?.classList.add('mdone') });
    const st = $q('.pdst .pdsh'); if (st && !st.querySelector('.prepi')) { st.insertAdjacentHTML('beforeend', prepi('wave', 56)); st.classList.add('mhasp') }
    /* 3. results */
    $a('.rres').forEach(res => {
      if (res.dataset.mr) return; res.dataset.mr = 1;
      const b = res.querySelector('.big3'); if (!b) return;
      const m = b.textContent.match(/(\d+)\s*\/\s*(\d+)/); if (!m) return;
      const c = +m[1], n = +m[2] || 1, f = c / n;
      b.insertAdjacentHTML('beforebegin', `<svg class="mring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle class="on" cx="32" cy="32" r="26"/></svg>`);
      ring(res.querySelector('.mring .on'), f);
      if (!calm()) { const tn = b.firstChild; if (tn && tn.nodeType === 3) { const t0 = performance.now(); const s = t => { const k = Math.min(1, (t - t0) / 1100); tn.nodeValue = Math.round(c * (1 - Math.pow(1 - k, 3))) + ' / ' + n; if (k < 1) requestAnimationFrame(s) }; requestAnimationFrame(s) } }
      const tip = f >= .85 ? T2('Brilliant! Try a harder test or a full mock next.', 'Zoʻr! Keyingi safar qiyinroq test yoki toʻliq mock ishlang.')
        : f >= .6 ? T2('Good work. Look at the mistakes below: each one is a point you can win back.', 'Yaxshi. Pastdagi xatolarni koʻring: har biri qaytarib olsa boʻladigan ball.')
          : T2('Every expert started here. Read the explanations, then try this part again tomorrow.', 'Har bir usta shu yerdan boshlagan. Izohlarni oʻqing va ertaga shu partni qayta ishlang.');
      res.insertAdjacentHTML('afterend', bubble(f >= .6 ? 'happy' : 'think', tip));
    });
    /* 9. carousels (phone): landing "Only on CEFRprep" auto-slides; dashboard section cards swipe */
    if (matchMedia('(max-width: 720px)').matches) {
      const sig = $q('.lsig'); if (sig) carousel(sig, { auto: 4500, w: 'wide', fx: 'para' });
      if (cv() === 'home' && window.ME && ME()) $a('#app .hgrp .hubg').forEach(g => carousel(g, { w: 'cover', fx: 'cover' }));
    }
    /* 10. landing: endless feature ribbon (2) + platform screens in a phone (6) */
    const hero = $q('section.ph');
    if (hero && !$q('#amq')) {
      const F = [['map', T2('Level map', 'Daraja xaritasi')], ['repeat', T2('Mistake book', 'Xato daftari')], ['zap', T2('Today\'s path', 'Bugungi yoʻl')], ['calendar-days', T2('Free mock every week', 'Har hafta bepul mock')], ['pen-line', T2('Writing feedback', 'Writing feedback')], ['languages', T2('Explained in Uzbek', 'Oʻzbekcha izohlar')], ['mic', T2('Speaking mocks', 'Speaking mocklar')], ['send', T2('Telegram reminders', 'Telegram eslatmalar')]];
      const row = F.map(([ic, t]) => `<span>${window.LI ? LI(ic) : ''}${t}</span>`).join('');
      hero.insertAdjacentHTML('afterend', `<div class="amq" id="amq" aria-hidden="true"><div class="amqr">${row}${row}</div></div>`);
      const sig = $q('.lsig'), sec = sig && sig.closest('section');
      const SC = [['dash', T2('Your day on one screen', 'Kuningiz bitta ekranda')], ['week', T2('Free mock every week + ranking', 'Har hafta bepul mock + reyting')], ['today', T2('20 minutes a day, step by step', 'Kuniga 20 daqiqa, qadamma-qadam')], ['reading', T2(`${CN('reading') || 70} tests in every section`, `Har boʻlimda ${CN('reading') || 70} ta test`)]];
      if (sec) sec.insertAdjacentHTML('afterend', `<section class="ls ascr" id="ascr"><div class="lsh"><h2>${T2('See the platform', 'Platformani koʻring')}</h2><p>${T2('Real screens of CEFRprep (sample data).', 'CEFRprep ning haqiqiy ekranlari (namuna maʼlumotlar).')}</p></div>
        <div class="ascw"><div class="aphn">${SC.map(([k], i) => `<img src="brand/screens/${k}.webp?v=1" alt="" loading="lazy" class="${i ? '' : 'on'}">`).join('')}</div><ol class="ascl">${SC.map(([k, t], i) => `<li class="${i ? '' : 'on'}" data-i="${i}"><b>${t}</b><i><u></u></i></li>`).join('')}</ol></div></section>`);
      const box = $q('#ascr');
      if (box) { let i = 0, tm = 0; const I2 = $a('.aphn img', box), L = $a('.ascl li', box);
        const show = n => { i = n; I2.forEach((x, j) => x.className = j === n ? 'on' : j === (n + I2.length - 1) % I2.length ? 'out' : ''); L.forEach((x, j) => x.classList.toggle('on', j === n)) };
        const run = () => { clearInterval(tm); if (!calm()) tm = setInterval(() => { if (!document.contains(box)) return clearInterval(tm); show((i + 1) % I2.length) }, 3200) };
        L.forEach(li => li.addEventListener('click', () => { show(+li.dataset.i); run() })); run() }
    }
    /* 11. Premium page: what Premium gives, as a stack of cards (3) */
    const pmw = $q('.pmw .pmhd');
    if (pmw && !$q('#astk')) {
      const B = [['book-open', '#2f6fd6', T2(`All ${CN('reading') || 70} tests in every section`, `Har boʻlimda barcha ${CN('reading') || 70} ta test`), T2('Reading, Listening, Writing, Speaking', 'Reading, Listening, Writing, Speaking')], ['flag', '#3ddc97', T2('Full timed mocks', 'Vaqtli toʻliq mocklar'), T2('Like the real exam, with a 0–75 score', 'Haqiqiy imtihondek, 0–75 ball bilan')], ['calendar-days', '#7c5cff', T2('Personal monthly plan', 'Shaxsiy oylik reja'), T2('Day by day to your exam date', 'Imtihon sanangizgacha kunma-kun')], ['pen-line', '#ff7a59', T2('More Writing feedback', 'Koʻproq Writing feedback'), T2('Every letter and essay checked', 'Har bir xat va esse tekshiriladi')], ['mic', '#FFB547', T2('All Speaking topics', 'Barcha Speaking mavzulari'), T2('Sample answers, idioms, words', 'Namuna javoblar, iboralar, soʻzlar')]];
      pmw.insertAdjacentHTML('afterend', `<div class="astk" id="astk" role="list" aria-label="Premium">${B.map(([ic, c, b, sm], i) => `<div class="astc" role="listitem" style="--c:${c};--i:${i}"><span class="asti">${window.LI ? LI(ic) : ''}</span><b>${b}</b><small>${sm}</small></div>`).join('')}<button type="button" class="astn sm" aria-label="${T2('Next', 'Keyingisi')}">${window.LI ? LI('arrow-right') : '→'}</button></div>`);
      const st = $q('#astk'), C2 = $a('.astc', st); let top = 0, tm2 = 0;
      const lay = () => C2.forEach((c, j) => { const d = (j - top + C2.length) % C2.length; c.dataset.d = d; c.style.zIndex = 10 - d });
      const nxt = () => { const c = C2[top]; if (!calm()) { c.classList.add('fly'); setTimeout(() => c.classList.remove('fly'), 520) } top = (top + 1) % C2.length; setTimeout(lay, calm() ? 0 : 180) };
      lay(); st.querySelector('.astn').onclick = () => { clearInterval(tm2); nxt() }; st.addEventListener('click', e => { if (e.target.closest('.astc')) { clearInterval(tm2); nxt() } });
      if (!calm()) tm2 = setInterval(() => { if (!document.contains(st)) return clearInterval(tm2); nxt() }, 2600);
    }
    /* 7. empty ranking */
    const emp = $q('.wmv #wmB > .card:only-child .note');
    if (emp && !emp.parentNode.querySelector('.prepi')) emp.insertAdjacentHTML('beforebegin', prepi('wave', 56));
  }

  /* ---------- 2. answers: watch class changes inside #app ---------- */
  function answers() {
    const app = document.getElementById('app'); if (!app || !('MutationObserver' in window)) return;
    const has = (s, c) => (' ' + (s || '') + ' ').indexOf(' ' + c + ' ') >= 0;
    new MutationObserver(L => {
      if (calm()) return;
      let pops = 0;
      L.forEach(m => {
        const e = m.target; if (m.type !== 'attributes' || !e.classList) return;
        const was = m.oldValue || '';
        if ((e.classList.contains('ok') && !has(was, 'ok')) || (e.classList.contains('good') && !has(was, 'good'))) { if (e.closest('.pdg,.wmc,.pdsl,nav,header')) return; anim(e, 'mpop'); if (pops++ < 2) burst(e) }
        else if (e.classList.contains('bad') && !has(was, 'bad')) anim(e, 'mshake');
      });
    }).observe(app, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    new MutationObserver(() => { clearTimeout(page._t); page._t = setTimeout(page, 30) }).observe(app, { childList: true });
  }

  /* ---------- 3. new level: full-screen badge ---------- */
  const ORD = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  function levelUp(lv, v) {
    if (document.getElementById('mlvl')) return;
    const o = document.createElement('div'); o.id = 'mlvl'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', T2('New level', 'Yangi daraja'));
    o.innerHTML = `<div class="mlb"><div class="mlrays" aria-hidden="true"></div>${prepi('happy', 92)}<div class="mlbadge"><small>${T2('Your level', 'Darajangiz')}</small><b>${lv}</b>${v != null ? `<span>${v}/75</span>` : ''}</div><h2>${T2('New level reached!', 'Yangi darajaga chiqdingiz!')}</h2><button class="pri big" type="button">${T2('Great', 'Zoʻr')} ${window.LI ? LI('arrow-right') : ''}</button></div>`;
    document.body.appendChild(o);
    const close = () => { o.classList.add('out'); setTimeout(() => o.remove(), 300) };
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('button')) close() });
    requestAnimationFrame(() => o.classList.add('in'));
    if (window.prepCelebrate && !calm()) { const b = document.createElement('div'); b.className = 'pconf'; b.setAttribute('aria-hidden', 'true'); const COL = ['#3ddc97', '#FFB547', '#2f6fd6', '#ff7a59', '#9b4fc4', '#fff']; for (let i = 0; i < (lite ? 30 : 90); i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${COL[i % COL.length]};animation-delay:${Math.random() * .6}s;animation-duration:${2 + Math.random() * 1.5}s;--x:${(Math.random() - .5) * 200}px;--r:${(Math.random() * 720 - 360) | 0}deg;width:${6 + Math.random() * 7}px;height:${8 + Math.random() * 9}px`; b.appendChild(p) } document.body.appendChild(b); setTimeout(() => b.remove(), 4200) }
    setTimeout(close, 9000);
  }
  window.prepLevelUp = levelUp;
  function hookStore() {
    if (typeof store === 'undefined' || store.__m) return; store.__m = 1;
    const os = store.set;
    store.set = function (k, v) {
      let old = null; if (k === 'lvl') try { old = store.get('lvl', null) } catch (e) { }
      const r = os.apply(store, arguments);
      try { if (k === 'lvl' && v && v.lv) { const a = old && old.lv ? ORD.indexOf(String(old.lv)) : -1, b = ORD.indexOf(String(v.lv)); if (b > a && b >= 0) setTimeout(() => levelUp(v.lv, v.v), 900) } } catch (e) { }
      return r;
    };
  }

  /* ---------- 8. desktop tilt ---------- */
  function tilt() {
    if (lite || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const SEL = '.lsig .card, .lp .card, .hubc, .xtool, .rpc, .wmb, .pdt, .wmn > div';
    let cur = null;
    document.addEventListener('pointermove', e => {
      if (calm()) return;
      const el = e.target.closest && e.target.closest(SEL);
      if (cur && cur !== el) { cur.style.transform = ''; cur.classList.remove('mtilt'); cur = null }
      if (!el) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      cur = el; el.classList.add('mtilt');
      el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-3px)`;
      el.style.setProperty('--mx', (x + .5) * 100 + '%'); el.style.setProperty('--my', (y + .5) * 100 + '%');
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (cur) { cur.style.transform = ''; cur.classList.remove('mtilt'); cur = null } });
  }

  /* ---------- 6. locked card: lock wiggles on press ---------- */
  document.addEventListener('pointerdown', e => { const l = e.target.closest && e.target.closest('.lk'); if (l) { const i = l.querySelector('.li-lock') || l; anim(i, 'mwig') } }, { passive: true });

  function boot() { hookStore(); answers(); tilt(); page() }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  addEventListener('load', () => { hookStore(); page() });

  const st = document.createElement('style');
  st.textContent = `
/* 1. hero shapes */
section.ph{position:relative;overflow:hidden;isolation:isolate}
.mblobs{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.mblobs i{position:absolute;border-radius:50%;filter:blur(40px);opacity:.6;will-change:transform;animation:mfl 22s ease-in-out infinite alternate}
.mblobs i:nth-child(1){width:46vmax;height:46vmax;left:-14vmax;top:-18vmax;background:#3ddc97;opacity:.45}
.mblobs i:nth-child(2){width:34vmax;height:34vmax;right:-10vmax;top:6vmax;background:#2f6fd6;animation-duration:26s;animation-delay:-6s}
.mblobs i:nth-child(3){width:26vmax;height:26vmax;left:30%;bottom:-16vmax;background:#9b4fc4;opacity:.55;animation-duration:30s;animation-delay:-12s}
.mblobs i:nth-child(4){width:16vmax;height:16vmax;right:22%;top:-6vmax;background:#FFB547;opacity:.4;animation-duration:19s;animation-delay:-3s}
@keyframes mfl{0%{transform:translate(0,0) scale(1)}33%{transform:translate(6vmax,4vmax) scale(1.08)}66%{transform:translate(-4vmax,6vmax) scale(.95)}100%{transform:translate(3vmax,-3vmax) scale(1.04)}}
/* 2. press + answers */
button:not(:disabled),.card[data-go]{transition:scale .12s ease}
button:not(:disabled):active,.card[data-go]:active{scale:.965}
.mpop{animation:mpop .45s cubic-bezier(.3,1.6,.5,1)}@keyframes mpop{0%{scale:1}35%{scale:1.08;box-shadow:0 0 0 6px rgba(61,220,151,.25)}100%{scale:1}}
.mshake{animation:mshake .42s ease}@keyframes mshake{20%{translate:-6px 0}40%{translate:5px 0}60%{translate:-4px 0}80%{translate:2px 0}}
.mburst{position:fixed;z-index:9999;width:0;height:0;pointer-events:none}.mburst i{position:absolute;width:7px;height:7px;border-radius:2px;left:-3px;top:-3px;animation:mbr .7s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes mbr{to{transform:translate(var(--x),var(--y)) rotate(200deg) scale(.4);opacity:0}}
/* 3. result ring + mascot tip */
.rres{position:relative}.rres .big3{display:inline-block}
.mring{width:58px;height:58px;transform:rotate(-90deg);vertical-align:middle;margin:6px 10px 0 0;float:left}.mring circle{fill:none;stroke:rgba(255,255,255,.22);stroke-width:7}.mring circle.on{stroke:#3ddc97;stroke-linecap:round}
.ppbox{display:flex;align-items:center;gap:12px;margin:12px 0 4px;animation:mup .5s .5s both}
.ppsay{position:relative;margin:0;padding:12px 14px;border-radius:16px;background:var(--card,#fff);border:1px solid var(--line);font-size:15px;line-height:1.45;box-shadow:var(--sh-s,0 2px 8px rgba(15,42,74,.06))}
.ppsay::before{content:"";position:absolute;left:-7px;top:50%;width:12px;height:12px;background:inherit;border-left:1px solid var(--line);border-bottom:1px solid var(--line);transform:translateY(-50%) rotate(45deg)}
@keyframes mup{from{opacity:0;transform:translateY(10px)}}
/* 7. Prepi moves */
.prepi{flex:none;overflow:visible}.prepi .ppb{transform-origin:60px 104px;animation:ppb 3.2s ease-in-out infinite}.prepi .pps{transform-origin:60px 112px;animation:pps 3.2s ease-in-out infinite}
.prepi .ppe{transform-origin:60px 62px;animation:ppe 4.6s infinite}.prepi .ppw{display:none}
.prepi.wave .ppw{display:block;transform-origin:98px 66px;animation:ppw 1.6s ease-in-out infinite}
.prepi.happy .ppm{d:path("M46 78c8 10 20 10 28 0")}.prepi.happy .ppb{animation:ppj 1.4s ease-in-out infinite}
.prepi.think .ppm{d:path("M52 82h16")}
@keyframes ppb{50%{transform:translateY(-4px) scaleY(1.02)}}@keyframes pps{50%{transform:scaleX(.85);opacity:.7}}
@keyframes ppe{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes ppw{50%{transform:rotate(-24deg)}}@keyframes ppj{0%,100%{transform:translateY(0)}30%{transform:translateY(-9px) scale(1.03,.97)}55%{transform:translateY(0) scale(.98,1.02)}}
.pdsh.mhasp{grid-template-columns:72px 1fr 56px}.pdsh .prepi{align-self:start}
@media(max-width:420px){.pdsh.mhasp{grid-template-columns:72px 1fr}.pdsh .prepi{display:none}}
/* 4. streak + goal */
.pd-str.mlive .pdl svg{animation:mflame 1.6s ease-in-out infinite;transform-origin:50% 90%}
@keyframes mflame{0%,100%{transform:scale(1) rotate(-2deg);filter:drop-shadow(0 0 0 rgba(245,158,11,0))}50%{transform:scale(1.16) rotate(3deg);filter:drop-shadow(0 0 6px rgba(245,158,11,.7))}}
.pdst.mdone .pdring circle.on{filter:drop-shadow(0 0 6px rgba(61,220,151,.8));animation:mglow 2s ease-in-out infinite}@keyframes mglow{50%{filter:drop-shadow(0 0 12px rgba(61,220,151,.95))}}
/* 5. cards in */
.mcin{animation:mcin .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--mi,0) * 45ms)}
@keyframes mcin{from{opacity:0;transform:translateY(14px) scale(.985)}}
/* 6. Premium shimmer + lock wiggle */
.prembtn,#pmPill,.wmf{position:relative;overflow:hidden}
.prembtn::after,#pmPill::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);transform:translateX(-120%);animation:mshim 4.2s ease-in-out infinite}
@keyframes mshim{0%,60%{transform:translateX(-120%)}85%,100%{transform:translateX(120%)}}
.mwig{animation:mwig .5s ease}@keyframes mwig{20%{rotate:-14deg}40%{rotate:12deg}60%{rotate:-8deg}80%{rotate:4deg}}
/* 8. tilt */
.mtilt{transition:transform .15s ease-out!important;will-change:transform;position:relative}
.mtilt::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at var(--mx) var(--my),rgba(255,255,255,.22),transparent 55%);z-index:1}
html[data-pt=dark] .mtilt::before{background:radial-gradient(circle at var(--mx) var(--my),rgba(255,255,255,.08),transparent 55%)}
/* level-up */
#mlvl{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;background:rgba(8,20,36,.72);backdrop-filter:blur(6px);opacity:0;transition:opacity .3s}
#mlvl.in{opacity:1}#mlvl.out{opacity:0}
.mlb{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 26px 24px;width:min(340px,88vw);border-radius:28px;background:linear-gradient(160deg,#0f2a4a,#123c5e);color:#fff;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.4);transform:scale(.8);transition:transform .45s cubic-bezier(.3,1.5,.5,1);overflow:hidden}
#mlvl.in .mlb{transform:none}.mlb h2{margin:4px 0 8px;font-size:22px;color:#fff}.mlb .pri{width:100%}
.mlrays{position:absolute;left:50%;top:34%;width:520px;height:520px;margin:-260px 0 0 -260px;background:repeating-conic-gradient(rgba(61,220,151,.14) 0 10deg,transparent 10deg 20deg);animation:pspin 18s linear infinite;pointer-events:none}
.mlb>*:not(.mlrays){position:relative}
.mlbadge{display:flex;flex-direction:column;align-items:center;padding:10px 26px;border-radius:20px;background:linear-gradient(135deg,#FFB547,#ff9f1c);color:#3d2400;animation:mpop .6s .3s cubic-bezier(.3,1.6,.5,1) both}
.mlbadge small{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}.mlbadge b{font-size:44px;line-height:1;font-weight:900}.mlbadge span{font-size:14px;font-weight:700}
/* 9. carousels */
.acar{display:flex!important;grid-template-columns:none!important;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px!important;scrollbar-width:none;padding:8px 8% 12px;scroll-padding-inline:8%;overscroll-behavior-x:contain;max-width:100%}
.acar::-webkit-scrollbar{display:none}
.acar>*{scroll-snap-align:center;flex:0 0 84%;min-width:0;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .35s}
.acar-half>*{flex-basis:46%}.acar-cover{padding-inline:22%;scroll-padding-inline:22%}.acar-cover>*{flex-basis:62%;transition:none;transform-style:preserve-3d}.acar-wide .lsa{transition:transform .1s linear}
.acar-wide>*:not(.acon){opacity:.7}
.acdots{display:flex;justify-content:center;gap:6px;margin:2px 0 6px}.acdots i{width:7px;height:7px;border-radius:99px;background:var(--line);transition:width .3s,background .3s;cursor:pointer}.acdots i.on{width:22px;background:var(--acc)}
html[data-pt=dark] .acdots i{background:rgba(255,255,255,.2)}html[data-pt=dark] .acdots i.on{background:linear-gradient(90deg,#3ddc97,#7c5cff)}
/* 10. ribbon + screens */
.amq{overflow:hidden;padding:14px 0;border-block:1px solid var(--line);-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.amqr{display:flex;gap:12px;width:max-content;animation:amq 38s linear infinite}.amq:hover .amqr,.amq:active .amqr{animation-play-state:paused}
.amqr span{display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border-radius:99px;background:var(--card);border:1px solid var(--line);font-weight:700;font-size:14.5px;white-space:nowrap}.amqr svg{width:18px;height:18px;color:var(--mint-d,#16a06a)}
html[data-pt=dark] .amqr span{background:rgba(255,255,255,.06)}html[data-pt=dark] .amqr svg{color:#3ddc97}
@keyframes amq{to{transform:translateX(-50%)}}
.ascw{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:center;max-width:820px;margin:0 auto}
.aphn{position:relative;width:236px;aspect-ratio:390/844;border-radius:34px;border:7px solid #1d2d45;background:#050c18;overflow:hidden;box-shadow:0 30px 70px -24px rgba(0,0,0,.75),0 0 0 1px rgba(255,255,255,.08),0 0 80px -20px rgba(61,220,151,.35)}
.aphn img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top;opacity:0;transform:translateX(30%) scale(.96);transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .6s}
.aphn img.on{opacity:1;transform:none}.aphn img.out{transform:translateX(-30%) scale(.96)}
.ascl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}.ascl li{cursor:pointer;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--card);opacity:.6;transition:opacity .3s,border-color .3s}
.ascl li.on{opacity:1;border-color:color-mix(in srgb,var(--acc) 60%,transparent)}.ascl b{display:block;font-size:15.5px}.ascl i{display:block;height:3px;border-radius:9px;background:var(--line);margin-top:8px;overflow:hidden}.ascl i u{display:block;height:100%;width:0;background:linear-gradient(90deg,#3ddc97,#7c5cff)}.ascl li.on u{animation:ascu 3.2s linear forwards}
@keyframes ascu{to{width:100%}}
@media(max-width:620px){.ascw{grid-template-columns:1fr;justify-items:center;gap:16px}.ascl{flex-direction:row;flex-wrap:wrap;justify-content:center}.ascl li{padding:8px 10px;flex:1 1 40%}.ascl b{font-size:13px}}
/* 11. Premium stack */
.astk{position:relative;height:200px;max-width:420px;margin:18px auto 8px}
.astc{position:absolute;inset:0 0 auto 0;height:168px;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:20px 22px;border-radius:24px;background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.03)),var(--card);border:1px solid var(--line);box-shadow:0 18px 40px -22px rgba(0,0,0,.6);transition:transform .5s cubic-bezier(.2,.8,.2,1),opacity .5s;cursor:pointer}
html[data-pt=dark] .astc{background:linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.03)),#12233d}
.astc[data-d="0"]{transform:none}.astc[data-d="1"]{transform:translateY(12px) scale(.95)}.astc[data-d="2"]{transform:translateY(24px) scale(.9);opacity:.8}.astc[data-d="3"],.astc[data-d="4"]{transform:translateY(30px) scale(.86);opacity:0}
.astc.fly{transform:translateY(-14px) scale(1.04)!important;opacity:0!important}
.asti{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 20%,transparent);color:var(--c)}.asti svg{width:22px;height:22px}.astc b{font-size:18px}.astc small{color:var(--mut);font-size:14px}
.astn{position:absolute;right:10px;bottom:0;z-index:20;width:40px;min-height:40px!important;padding:0!important;border-radius:99px!important}
/* off switches */
html.mlite .mblobs{display:none}
@media(prefers-reduced-motion:reduce){.mblobs,.mburst{display:none}.amqr{animation:none!important;flex-wrap:wrap;width:auto}.amqr span:nth-child(n+9){display:none}.aphn img,.astc{transition:none!important}.acar>*{transition:none!important;transform:none!important;opacity:1!important}.mcin,.mpop,.mshake,.mwig,.ppbox,.mlbadge,.prepi *,.pd-str.mlive .pdl svg,.pdst.mdone .pdring circle.on,.prembtn::after,#pmPill::after,.mlrays{animation:none!important}button:active,.card[data-go]:active{scale:none}.mtilt{transform:none!important}}`;
  document.head.appendChild(st);
})();
