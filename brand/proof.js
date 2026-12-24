/* CEFRprep social proof on the landing + reviews (2026-12-20, Islamov: "add these to the home landing page as well",
   layout idea from the IELTS-prep landing he sent; our own brand, text and data).
   1. Hero certificate: a SAMPLE Multilevel certificate (brand/cert-sample.webp: "YOUR SURNAME / YOUR NAME", every
      score 75, level C1, no real student's data) floats in 3D and follows the mouse. While the student scrolls down it
      breaks into particles that fly into the big "CEFRprep" wordmark (#pwm, built in prep.js landing()). Phones get the
      same with fewer particles; reduced motion / lite mode = a plain cross-fade.
   2. Hero pill under the buttons: thumbnails of real results + the best one, and the star rating (only when real data).
   3. Real certificates from results/results.json (Islamov sends the pictures; empty = hidden): the 12 best move in a strip, the button
      "Hammasini koʻrish" opens all of them. The dates are older than the site, so the text never says CEFRprep prepared them (2026-12-24).
   4. "Oʻquvchilar fikri": real reviews (tools/reviews.sql reviews_public). Only admin-approved reviews with text are
      shown; the average and count use ALL ratings. Hidden until at least 3 approved reviews exist.
   5. Asking: on a Reading / Listening / Writing result screen (from the 2nd finished test on) a small inline card asks
      for stars + an optional comment, only after a good result (60%+). Not a pop-up: it sits at the end of the page, never during a test, never in the
      quiet onboarding. "Keyinroq" hides it for 7 days and 3 more tests; once sent it never asks again.
   6. Admin: window.prfAdmin(el) fills the "Oʻquvchilar fikri" card on the Marketing tab (approve / hide).
   If reviews.sql is not run yet every RPC fails quietly and nothing new is shown. */
(function () {
  if (window.SITE !== 'prep') return;
  const $q = s => document.querySelector(s);
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const me = () => window.ME && ME();
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('mlite');
  const lg = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
  const ls = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z"/></svg>';
  const stars = (n, cls) => `<span class="prst ${cls || ''}" aria-label="${n}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(n) ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
  const QUOTE = '<svg class="prq" viewBox="0 0 48 36" aria-hidden="true"><path d="M0 36V22C0 9 6 1.6 18 0l2 5c-6 2-9 6-9.4 11H18v20zm28 0V22C28 9 34 1.6 46 0l2 5c-6 2-9 6-9.4 11H46v20z"/></svg>';

  /* ---------- data (fetched once per page load) ---------- */
  let RES = null, REV = null;
  function results() {
    if (!RES) RES = fetch('results/results.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { items: [] }).then(j => (j.items || []).filter(x => x && x.name && x.img)).catch(() => []);
    return RES;
  }
  function reviews() {
    if (!REV) REV = (on() ? within(rpc('reviews_public', {}), 6000) : Promise.reject()).then(r => r && typeof r === 'object' ? r : null).catch(() => null);
    return REV;
  }

  /* ---------- 1. certificate → particles → "CEFRprep" ---------- */
  let FX = null;
  function certFx() {
    const box = $q('#pcert'), img = $q('#pcert img'), pcf = $q('#pcert .pcf'), wm = $q('#pwmT');
    if (!box || !img || !wm) return;
    /* mouse tilt (desktop) */
    const hero = $q('section.ph');
    if (hero && !calm() && matchMedia('(hover:hover)').matches) hero.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect(); const x = (e.clientX - r.left - r.width / 2) / innerWidth, y = (e.clientY - r.top - r.height / 2) / innerHeight;
      box.style.setProperty('--mx', (x * 14).toFixed(2) + 'deg'); box.style.setProperty('--my', (-y * 10).toFixed(2) + 'deg');
    });
    if (FX) FX.stop();
    const st = { dead: false, raf: 0 };
    FX = { stop() { st.dead = true; cancelAnimationFrame(st.raf); removeEventListener('scroll', tick); removeEventListener('resize', tick); const c = $q('#pfx'); if (c) c.remove() } };
    const art = box.parentElement;
    const prog = () => { /* 0 while the whole certificate is on screen (phones: it sits low in the hero), 1 when the wordmark is ~42% from the top */
      const r = wm.getBoundingClientRect(), a = art.getBoundingClientRect(), y1 = r.top + scrollY - innerHeight * .42, y0 = Math.max(0, Math.min(y1 - 200, a.bottom + scrollY - innerHeight * .92));
      return y1 - y0 <= 1 ? 1 : Math.max(0, Math.min(1, (scrollY - y0) / (y1 - y0))) };
    if (calm() || innerWidth < 720) { /* phones: a plain cross-fade, the particles took the whole frame budget */
      const f = () => { if (st.dead) return; const p = prog(); pcf.style.opacity = String(1 - Math.min(1, p * 1.6)); wm.style.opacity = String(Math.max(.15, Math.min(1, (p - .3) / .7))) };
      addEventListener('scroll', f, { passive: true }); f(); return;
    }
    const cvs = document.createElement('canvas'); cvs.id = 'pfx'; cvs.setAttribute('aria-hidden', 'true'); document.body.appendChild(cvs);
    const ctx = cvs.getContext('2d'); let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cvs.width = W * dpr; cvs.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) };
    size();
    const N = 2600;
    let P = null;
    const build = () => {
      /* source: certificate pixels (darker = ink, chosen more often), target: wordmark glyph pixels */
      const sw = 90, sh = Math.round(90 * img.naturalHeight / img.naturalWidth) || 127;
      const a = document.createElement('canvas'); a.width = sw; a.height = sh; const ac = a.getContext('2d', { willReadFrequently: true });
      ac.drawImage(img, 0, 0, sw, sh); const D = ac.getImageData(0, 0, sw, sh).data;
      const ink = [], paper = [];
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4, l = D[i] + D[i + 1] + D[i + 2]; (l < 600 ? ink : paper).push([x / sw, y / sh, D[i], D[i + 1], D[i + 2]]) }
      const fs = 200, fam = getComputedStyle(wm).fontFamily || 'sans-serif', wt = getComputedStyle(wm).fontWeight || 800;
      const b = document.createElement('canvas'), bc = b.getContext('2d', { willReadFrequently: true });
      bc.font = `${wt} ${fs}px ${fam}`; const m = bc.measureText('CEFRprep');
      const fa = m.fontBoundingBoxAscent || fs * .95, fd = m.fontBoundingBoxDescent || fs * .25, tw = Math.ceil(m.width) + 4, th = Math.ceil(fa + fd);
      b.width = tw; b.height = th; bc.font = `${wt} ${fs}px ${fam}`; bc.textBaseline = 'alphabetic'; bc.fillStyle = '#000'; bc.fillText('CEFRprep', 2, fa);
      const B = bc.getImageData(0, 0, tw, th).data, tg = [], step = 3;
      for (let y = 0; y < th; y += step) for (let x = 0; x < tw; x += step) if (B[(y * tw + x) * 4 + 3] > 140) tg.push([x / tw, y / th]);
      if (!tg.length || !ink.length) return null;
      const R = Math.random, out = [];
      for (let k = 0; k < N; k++) {
        const s = R() < .62 ? ink[(R() * ink.length) | 0] : (paper[(R() * paper.length) | 0] || ink[0]), t = tg[(R() * tg.length) | 0];
        out.push({ su: s[0], sv: s[1], r: s[2], g: s[3], b: s[4], tu: t[0], tv: t[1], d: R() * .26, ax: (R() - .5) * 2, ay: (R() - .5) * 2, sz: .9 + R() * 1.1 });
      }
      out.ratio = th / tw; return out;
    };
    const grad = u => { /* wordmark gradient: blue → mint, same stops as .pwmt */ const a = [122, 167, 255], b = [61, 220, 151]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] };
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    let last = -1;
    function draw() {
      st.raf = 0; if (st.dead) return;
      if (!document.contains(img)) return FX.stop();
      const p = prog();
      pcf.style.opacity = String(Math.max(0, 1 - p * 4));
      wm.style.opacity = String(Math.max(0, Math.min(1, (p - .9) / .1)));
      if (Math.abs(p - last) < .0005 && cvs.dataset.on === String(p > 0 && p < 1)) return; last = p;
      ctx.clearRect(0, 0, W, H);
      const live = p > 0.001 && p < .999; cvs.dataset.on = String(live); if (!live) return;
      if (!P) { P = build(); if (!P) return }
      const cr = box.getBoundingClientRect(), wr = wm.getBoundingClientRect();
      const th = wr.width * P.ratio, ty = wr.top + (wr.height - th) / 2;
      const fade = p > .9 ? 1 - (p - .9) / .1 : 1, amp = Math.min(W, 900) * .09;
      for (const q of P) {
        let k = Math.max(0, Math.min(1, (p - q.d) / .74)); const e = ease(k);
        const sx = cr.left + q.su * cr.width, sy = cr.top + q.sv * cr.height, tx = wr.left + q.tu * wr.width, tyy = ty + q.tv * th;
        const arc = Math.sin(e * Math.PI) * amp;
        const x = sx + (tx - sx) * e + q.ax * arc, y = sy + (tyy - sy) * e + q.ay * arc * .6;
        const c = grad(q.tu);
        const r = q.r + (c[0] - q.r) * e, g = q.g + (c[1] - q.g) * e, b = q.b + (c[2] - q.b) * e;
        ctx.globalAlpha = fade * (p < .03 ? p / .03 : 1);
        ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; const s = q.sz * (1 + Math.sin(e * Math.PI) * .6); ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    }
    function tick(e) { if (e && e.type === 'resize') { size(); last = -1 } if (!st.raf) st.raf = requestAnimationFrame(draw) }
    const go = () => { addEventListener('scroll', tick, { passive: true }); addEventListener('resize', tick); tick() };
    if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
  }
  /* the canvas lives on <body>: drop it as soon as the landing is left */
  if (window.onRoute) window.onRoute(() => { if (FX) { FX.stop(); FX = null } });

  /* ---------- 2–4. landing blocks ---------- */
  const lvlOf = s => s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : 'A2';
  const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  const AV = ['#cfe6ff', '#d6f5e6', '#ffe6c7', '#eadcff', '#ffd9de', '#d9f2f7'];
  const thumb = s => String(s).replace(/^results\/(?=[^/]+$)/, 'results/thumb/'); /* 96 px copies, 1–2 KB each */
  function resCard(x, i) {
    const p = x.parts || {}, chips = ['L', 'R', 'W', 'S'].filter(k => p[k] != null).map(k => `<span><em>${k}</em>${Array.isArray(p[k]) ? `${E(p[k][0])} › <b>${E(p[k][1])}</b>` : `<b>${E(p[k])}</b>`}</span>`).join('');
    return `<figure class="prr" data-i="${i}"><div class="prri"><img src="${E(x.img)}" alt="${E(x.name)} · ${T('result', 'natija')}" width="280" height="373" loading="lazy" decoding="async"><b class="prrn">${E(x.name)}</b>
      ${chips ? `<div class="prrc">${chips}</div>` : ''}<div class="prro">${I('award')}<span>${T('OVERALL', 'UMUMIY')}</span><b>${x.from_score != null ? `<small>${E(x.from_score)} ›</small> ` : ''}${E(x.score != null ? x.score : '')}${x.level || x.score != null ? ` · ${E(x.level || lvlOf(+x.score))}` : ''}</b></div></div>
      ${x.text ? `<figcaption><p>“${E(x.text)}”</p><button type="button" class="prmore" data-i="${i}">${T('Read more', 'Batafsil')} ›</button></figcaption>` : ''}</figure>`;
  }
  function revCard(x, i) {
    return `<div class="prv"><div class="prvh">${stars(x.stars)}${QUOTE}</div><p>${E(x.body)}</p><div class="prvf"><span class="prva" style="background:${AV[i % AV.length]}">${E(ini(x.name))}</span><b>${E(x.name)}</b>${x.prem ? '<span class="prvp">Premium</span>' : ''}</div></div>`;
  }
  const marquee = (cls, html, n, rev) => `<div class="prm ${cls}${rev ? ' rev' : ''}" style="--n:${n}"><div class="prmt">${html}${html}</div></div>`;
  async function landingAdd() {
    if (me() || cv() !== 'home' || !$q('section.ph')) return;
    certFx(); countUp();
    const [R, V] = await Promise.all([results(), reviews()]);
    if (me() || cv() !== 'home' || !$q('section.ph') || $q('#prRes,#prRev,#prPill')) return;
    const okV = V && (V.list || []).length >= 3, n = V && +V.n || 0;
    /* hero pill */
    const cta = $q('#prSlot') || $q('section.ph .lsub'), slot = cta && cta.id === 'prSlot';
    if (slot && !(R.length || (V && n >= 5))) cta.remove(); else if (cta && (R.length || (V && n >= 5))) {
      const best = R.slice().sort((a, b) => (+b.score || 0) - (+a.score || 0))[0];
      cta.insertAdjacentHTML(slot ? 'beforeend' : 'afterend', `<a class="prpill" id="prPill" href="#${R.length ? 'prRes' : 'prRev'}">${best ? `<span class="prth">${R.slice(0, 3).map(x => `<img src="${E(thumb(x.img))}" width="30" height="42" alt="">`).join('')}</span><span class="prpt"><b>${T('Our students’ results: up to', 'Oʻquvchilarimiz natijasi:')} ${E(best.level || lvlOf(+best.score))}${best.score != null ? ' · ' + E(best.score) : ''}</b><small>${R.length} ${T('certificates', 'ta sertifikat')}</small></span>` : ''}
        ${V && n >= 5 ? `<span class="prpr">${stars(+V.avg)}<small><b>${E(V.avg)}</b> · ${n} ${T('ratings', 'ta baho')}</small></span>` : ''}</a>`);
      $q('#prPill').onclick = e => { e.preventDefault(); const t = document.getElementById(R.length ? 'prRes' : 'prRev'); if (t) t.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }) };
    }
    /* sections go before "How it works" */
    const how = $q('.lhow'), anchor = how && how.closest('section');
    let html = '';
    const top = R.slice().sort((a, b) => (+b.score || 0) - (+a.score || 0)).slice(0, 12);
    if (R.length) html += `<section class="ls prsec" id="prRes"><div class="lsh"><h2>${T('Our students’ results', 'Oʻquvchilarimiz natijalari')}</h2><p>${T('Real Multilevel certificates of our students. Everyone’s result is different.', 'Oʻquvchilarimizning haqiqiy Multilevel sertifikatlari. Har kimning natijasi har xil boʻladi.')}</p></div>
      ${R.length >= 4 ? marquee('prmr', top.map(x => resCard(x, R.indexOf(x))).join(''), top.length) : `<div class="prrow">${R.map(resCard).join('')}</div>`}${R.length > top.length ? `<div class="prall"><button type="button" class="big" id="prAllB" aria-expanded="false">${T(`See all ${R.length}`, `Hammasini koʻrish (${R.length} ta)`)}</button></div>` : ''}</section>`;
    if (okV) {
      const L = V.list, a = L.filter((_, i) => i % 2 === 0), b = L.filter((_, i) => i % 2 === 1);
      html += `<section class="ls prsec" id="prRev"><div class="lsh"><h2>${T('What students say', 'Oʻquvchilar fikri')}</h2>${n >= 5 ? `<p class="prsum">${stars(+V.avg)} <b>${E(V.avg)}</b> · ${n} ${T('ratings', 'ta baho')}</p>` : ''}</div>
        ${marquee('prmv', a.map(revCard).join(''), a.length)}${b.length ? marquee('prmv', b.map((x, i) => revCard(x, i + 1)).join(''), b.length, 1) : ''}</section>`;
    }
    if (!html) return;
    if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else $q('section.ph').insertAdjacentHTML('afterend', html);
    rise(document.querySelectorAll('.prsec .lsh, .prsec .prm, .prsec .prrow'));
    const rs = $q('#prRes');
    if (rs) rs.addEventListener('click', e => {
      if (e.target.closest('#prAllB')) { const s = rs.querySelector('.prm'); if (s) s.outerHTML = `<div class="prrow prgrid">${R.map(resCard).join('')}</div>`; e.target.closest('.prall').remove(); return }
      const f = e.target.closest('.prr'); if (f) openRes(R[+f.dataset.i]) });
  }
  function openRes(x) {
    if (!x) return; const d = document.createElement('div'); d.className = 'prdlg';
    d.innerHTML = `<div class="prdb"></div><div class="prdp"><button type="button" class="prdx" aria-label="${T('Close', 'Yopish')}">${I('x')}</button><img src="${E(x.img)}" alt="${E(x.name)}"><b>${E(x.name)}</b>${x.score != null ? `<span class="prds">${T('Overall', 'Umumiy ball')}: ${x.from_score != null ? E(x.from_score) + ' › ' : ''}${E(x.score)} · ${E(x.level || lvlOf(+x.score))}</span>` : ''}${x.text ? `<p>“${E(x.text)}”</p>` : ''}</div>`;
    document.body.appendChild(d);
    const close = prepBox(d.querySelector('.prdp'), T('Certificate: ', 'Sertifikat: ') + x.name, () => d.remove());
    d.querySelector('.prdb').onclick = close; d.querySelector('.prdx').onclick = close; d.querySelector('.prdx').focus();
  }
  /* soft fade-up when a block scrolls into view, and count-up for the live numbers under the wordmark */
  function rise(els) {
    if (calm() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('prin'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => { el.classList.add('prup'); io.observe(el) });
  }
  function countUp() {
    const box = $q('#pwmN'); if (!box || box.dataset.cu) return; box.dataset.cu = 1;
    const run = () => box.querySelectorAll('.wmn b').forEach(b => {
      if (b.dataset.cu) return; b.dataset.cu = 1; const m = b.textContent.match(/^([\d\s]+)(\+?)$/); if (!m || calm()) return;
      const to = +m[1].replace(/\s/g, ''), suf = m[2], fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + suf;
      const go = () => { const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - k, 4); b.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) };
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); go() } }); io.observe(b); b.textContent = fmt(0);
    });
    new MutationObserver(run).observe(box, { childList: true, subtree: true }); run();
    rise([box]);
  }
  const prev = window.prepLandingAfter;
  window.prepLandingAfter = function () { if (prev) try { prev.apply(this, arguments) } catch (e) { console.warn(e) } setTimeout(() => landingAdd().catch(e => console.warn('proof land', e)), 0) };

  /* ---------- 5. ask for a review on the result screen ---------- */
  function askOk() {
    const m = me(); if (!m || !on()) return false;
    if (window.prepQuiet && prepQuiet()) return false;
    const s = lg('rvw', {}); if (s.done) return false;
    const n = +lg('rvwn', 0); if (n < 2) return false;
    if (s.skip && (Date.now() - s.skip < 7 * 864e5 || n < (s.skipN || 0) + 3)) return false;
    return true;
  }
  function askCard(host, ctx) {
    if ($q('#prAsk')) return;
    const c = document.createElement('div'); c.className = 'card prask'; c.id = 'prAsk';
    c.innerHTML = `<div class="prah"><span class="prai">${I('message-circle')}</span><div><b>${T('How do you like CEFRprep?', 'CEFRprep sizga yoqyaptimi?')}</b><small>${T('Rate it: your opinion helps other students and helps us improve.', 'Baholang: fikringiz boshqa oʻquvchilarga va platformani yaxshilashga yordam beradi.')}</small></div></div>
      <div class="prpick" role="radiogroup" aria-label="${T('Stars', 'Yulduzlar')}">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="false" data-s="${i}" aria-label="${i}">${STAR}</button>`).join('')}</div>
      <div class="prform" hidden><textarea maxlength="500" rows="3" placeholder="${T('What do you like, what should be better? (optional)', 'Nimasi yoqdi, nimani yaxshilash kerak? (ixtiyoriy)')}"></textarea>
      <p class="note">${I('shield-check')} ${T('With your permission it may be shown on the home page with your first name and the first letter of your surname.', 'Fikringiz bosh sahifada ismingiz va familiyangizning birinchi harfi bilan koʻrsatilishi mumkin.')}</p>
      <div class="row"><button type="button" class="pri" data-a="send">${I('send')} ${T('Send', 'Yuborish')}</button></div></div>
      <div class="prfoot"><button type="button" class="ghost sm" data-a="later">${T('Later', 'Keyinroq')}</button><span class="prmsg note" aria-live="polite"></span></div>`;
    host.parentElement.appendChild(c); /* the end of the result page: nothing moves while the student reads the score and the mistakes */
    let sel = 0; const pick = c.querySelector('.prpick'), form = c.querySelector('.prform'), msg = c.querySelector('.prmsg');
    pick.onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; sel = +b.dataset.s; pick.querySelectorAll('[data-s]').forEach(x => { const o = +x.dataset.s <= sel; x.classList.toggle('on', o); x.setAttribute('aria-checked', String(+x.dataset.s === sel)) }); form.hidden = false; const ta = form.querySelector('textarea'); if (matchMedia('(hover:hover)').matches) ta.focus() };
    c.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'later') { ls('rvw', { skip: Date.now(), skipN: +lg('rvwn', 0) }); c.remove(); return }
      if (!sel) return; const m = me(); if (!m) return;
      a.disabled = true; msg.textContent = T('Sending…', 'Yuborilmoqda…');
      try {
        await within(rpc('review_save', { p_sid: m.sid, p_pin: m.pin, p_stars: sel, p_body: form.querySelector('textarea').value, p_ctx: ctx }), 8000);
        ls('rvw', { done: Date.now(), stars: sel });
        c.innerHTML = `<div class="prah"><span class="prai ok">${I('check')}</span><div><b>${T('Thank you!', 'Rahmat!')}</b><small>${T('Your rating was sent.', 'Bahongiz yuborildi.')}</small></div></div>`;
        setTimeout(() => { c.classList.add('out'); setTimeout(() => c.remove(), 400) }, 2600);
      } catch (er) { a.disabled = false; msg.textContent = T('Could not send now. Try again later.', 'Hozir yuborib boʻlmadi. Keyinroq urinib koʻring.') }
    };
  }
  let lastRes = null;
  function onPage() {
    const r = $q('#app .rres, #app .wres'); if (!r || r === lastRes) return; lastRes = r;
    const v = cv();
    ls('rvwn', +lg('rvwn', 0) + 1);
    const m = /(\d+)\s*\/\s*(\d+)/.exec((r.querySelector('.big3') || r).textContent || ''), good = !m || !+m[2] || +m[1] / +m[2] >= .6;
    if (good && askOk()) setTimeout(() => { if (document.contains(r) && !(window.prepInTest && prepInTest())) askCard(r, r.classList.contains('wres') ? 'writing' : (v[0] === 'l' ? 'listening' : 'reading')) }, 900);
  }
  const app = document.getElementById('app');
  if (app) new MutationObserver(onPage).observe(app, { childList: true });

  /* ---------- 6. admin: approve / hide ---------- */
  window.prfAdmin = async function (el) {
    if (!el) return;
    const head = `<h3>${I('message-circle')}${T('Student reviews', 'Oʻquvchilar fikri')}</h3><p class="note2" style="margin:-4px 0 10px">${T('Only reviews you mark ✓ (with text) are shown on the home page. The average leaves out the hidden ones.', 'Bosh sahifada faqat siz ✓ belgilagan (matnli) fikrlar chiqadi. Oʻrtacha bahoga yashirilganlari kirmaydi.')}</p>`;
    el.innerHTML = head + `<p class="note2">${T('Loading…', 'Yuklanmoqda…')}</p>`;
    let L; try { L = await within(rpc('admin_reviews', { pw: tpw() }), 8000); L = Array.isArray(L) ? L : [] } catch (e) { el.innerHTML = head + `<p class="note2">${T('Not available yet: run tools/reviews.sql in Supabase.', 'Hali yoqilmagan: Supabaseda tools/reviews.sql ni ishga tushiring.')}</p>`; return }
    const row = x => `<div class="pradm ${x.status}" data-id="${x.id}"><div><b>${E(x.name)}</b> ${stars(x.stars)} ${x.prem ? '<span class="prvp">Premium</span>' : ''}<small class="note2"> · ${E(String(x.at || '').slice(0, 10))}${x.ctx ? ' · ' + E(x.ctx) : ''} · ${x.status === 'ok' ? T('shown', 'koʻrsatilyapti') : x.status === 'hide' ? T('hidden', 'yashirilgan') : T('new', 'yangi')}</small>${x.body ? `<p>${E(x.body)}</p>` : `<p class="note2">${T('(stars only)', '(faqat yulduz)')}</p>`}</div>
      <div class="pradb"><button type="button" class="sm" data-st="ok" aria-label="${T('Show', 'Koʻrsatish')}">✓</button><button type="button" class="sm ghost2" data-st="hide" aria-label="${T('Hide', 'Yashirish')}">${I('x')}</button></div></div>`;
    const draw = () => { el.innerHTML = head + (L.length ? `<div class="pradl">${L.map(row).join('')}</div>` : `<p class="note2">${T('No reviews yet.', 'Hali fikr yoʻq.')}</p>`) };
    draw();
    el.onclick = async e => {
      const b = e.target.closest('[data-st]'); if (!b) return; const r = b.closest('[data-id]'), id = +r.dataset.id;
      b.disabled = true;
      try { await rpc('admin_review_set', { pw: tpw(), p_id: id, p_status: b.dataset.st }); const x = L.find(y => y.id === id); if (x) x.status = b.dataset.st; draw() } catch (er) { b.disabled = false }
    };
  };

  /* ---------- styles ---------- */
  const css = `
section.ph .hart.pcw{aspect-ratio:auto;max-width:440px;perspective:1400px}
#pcert{position:relative;transform-style:preserve-3d;transform:rotateY(calc(-16deg + var(--mx,0deg))) rotateX(calc(7deg + var(--my,0deg))) rotateZ(5deg);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
#pcert .pcf{animation:pcflt 7s ease-in-out infinite;transform-style:preserve-3d;border-radius:6px}
#pcert img{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 40px 80px -30px rgba(0,0,0,.65),0 18px 40px -20px rgba(40,90,200,.5)}#pcert .pcf{transition:opacity .15s linear}
#pcert .pcf::after{content:'';position:absolute;inset:0;border-radius:6px;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.35) 48%,transparent 60%);background-size:250% 100%;animation:pcshn 6s ease-in-out infinite;mix-blend-mode:soft-light}
@keyframes pcflt{0%,100%{transform:translate3d(0,0,0) rotateY(0) rotateX(0)}50%{transform:translate3d(0,-14px,30px) rotateY(7deg) rotateX(-4deg)}}
@keyframes pcshn{0%,20%{background-position:120% 0}60%,100%{background-position:-120% 0}}
#pfx{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6}
#pfx[data-on=false]{visibility:hidden}
.pwm{text-align:center;padding:clamp(40px,7vw,90px) 16px clamp(18px,3vw,30px);overflow:hidden}
.pwmt{margin:0;font-size:clamp(54px,13.5vw,200px);font-weight:800;letter-spacing:-.045em;line-height:1}
.pwmt span{display:inline-block;line-height:1;background:linear-gradient(90deg,#7aa7ff,#3ddc97);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 10px 30px rgba(61,140,255,.25))}
.pwml{display:inline-flex;align-items:center;gap:8px;margin-top:18px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.pwml i{width:9px;height:9px;border-radius:50%;background:#2fbf71;box-shadow:0 0 0 4px rgba(47,191,113,.22);animation:pdot 2.4s infinite}
.pwm .wmn{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));max-width:1100px;margin:22px auto 0;gap:0;background:none;border:0;box-shadow:none;padding:0}
.pwm .wmn[hidden]{display:none!important}.pwm .wmn>div{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 10px;background:none;border:0;box-shadow:none}
.pwm .wmn>div+div{border-left:1px solid var(--line)}.pwm .wmn>div svg{display:none}
.pwm .wmn b{font-size:clamp(30px,4.4vw,56px);font-weight:800;letter-spacing:-.03em;line-height:1}.pwm .wmn span{font-size:15px;color:var(--mut)}.pwm .wmn small.note{display:none}
@media(max-width:720px){.pwm .wmn{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:18px}.pwm .wmn>div:nth-child(3){border-left:0}}
@media(max-width:860px){html section.ph .hart.pcw{display:block;max-width:280px;margin:26px auto 4px}}
.prpill{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;width:fit-content;max-width:100%;margin-top:18px;padding:10px 16px 10px 12px;border-radius:18px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#fff;text-decoration:none;backdrop-filter:blur(8px)}
.prpill{animation:prpin .7s cubic-bezier(.2,.8,.2,1) both}@keyframes prpin{from{opacity:0;transform:translateY(10px)}}
.prup{opacity:0;transform:translateY(26px);transition:opacity .8s cubic-bezier(.2,.8,.2,1),transform .8s cubic-bezier(.2,.8,.2,1)}.prup.prin{opacity:1;transform:none}
.prr,.prv{transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s}.prr:hover,.prv:hover{transform:translateY(-6px);box-shadow:0 22px 40px -18px rgba(15,42,74,.35)}
.prpill:hover{background:rgba(255,255,255,.11)}.prth{display:flex}.prth img{width:30px;height:42px;border-radius:6px;object-fit:cover;object-position:top;border:2px solid rgba(255,255,255,.85);background:#fff}.prth img+img{margin-left:-10px}
.prpt{display:flex;flex-direction:column;line-height:1.25}.prpt b{font-size:15px}.prpt small,.prpr small{color:#a9bcd1;font-size:13px}.prpr small b{color:#fff}
.prpr{display:flex;flex-direction:column;gap:3px}@media(max-width:520px){.prpt+.prpr{border-left:0!important;padding-left:0!important}}.prpt+.prpr{padding-left:16px;border-left:1px solid rgba(255,255,255,.16)}
.prst{display:inline-flex;gap:2px;vertical-align:-2px}.prst i{display:inline-flex}.prst svg{width:15px;height:15px;fill:#d5dbe3}.prst i.on svg{fill:#f5b700}
.prsec .lsh .prsum{display:flex;align-items:center;justify-content:center;gap:8px}
.prm{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);padding:10px 0}
.prmt{display:flex;gap:18px;width:max-content;animation:prmq calc(var(--n) * 7s) linear infinite}.prm.rev .prmt{animation-direction:reverse}.prm:hover .prmt,.prm:focus-within .prmt{animation-play-state:paused}
@keyframes prmq{to{transform:translateX(calc(-50% - 9px))}}
.prall{text-align:center;margin-top:14px}.prgrid{margin-top:4px}.prgrid .prr{width:min(280px,calc(50% - 9px))}@media(max-width:620px){.prgrid{gap:10px!important}.prgrid .prr{width:calc(50% - 5px);padding:5px;border-radius:16px}.prgrid .prrc{display:none}.prgrid .prrn{font-size:14px}.prgrid .prro{padding:6px 8px;gap:5px}.prgrid .prro span{display:none}.prgrid .prro b{font-size:15px}}
.prsec{content-visibility:auto;contain-intrinsic-size:auto 560px}
.pcns{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-24deg);padding:4px 18px;border-radius:10px;border:3px solid rgba(208,48,47,.75);color:rgba(208,48,47,.85);background:rgba(255,255,255,.7);font-weight:800;font-size:clamp(22px,3vw,34px);letter-spacing:.08em;text-transform:uppercase;pointer-events:none}
.prrow{display:flex;gap:18px;justify-content:center;flex-wrap:wrap}
.prr{margin:0;width:280px;flex:0 0 auto;background:var(--card,#fff);border:1px solid var(--line);border-radius:22px;padding:8px;box-shadow:var(--sh);cursor:pointer}
.prri{position:relative;border-radius:16px;overflow:hidden;aspect-ratio:3/4;background:#0d1b2e}.prri img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.prri::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,20,38,.75),transparent 22%,transparent 40%,rgba(8,20,38,.85));z-index:1}
.prrn{position:absolute;z-index:2;top:12px;left:14px;right:14px;color:#fff;font-size:17px;text-shadow:0 2px 8px rgba(0,0,0,.4)}
.prrc{position:absolute;z-index:2;left:10px;right:10px;bottom:56px;display:grid;grid-template-columns:1fr 1fr;gap:6px}.prrc span{display:flex;gap:6px;align-items:center;padding:5px 9px;border-radius:9px;background:rgba(8,20,38,.78);color:#fff;font-size:13px}.prrc em{font-style:normal;color:#9fe9c6;font-weight:800}
.prro{position:absolute;z-index:2;left:10px;right:10px;bottom:10px;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:rgba(8,20,38,.78);border:1px solid rgba(245,183,0,.6);color:#ffd66b}
.prro svg{width:18px;height:18px}.prro span{font-weight:800;letter-spacing:.12em;font-size:13px}.prro b{margin-left:auto;color:#fff;font-size:18px}.prro b small{font-size:14px;color:#ffd66b;font-weight:700}
.prr figcaption{padding:10px 8px 4px}.prr figcaption p{margin:0;font-size:14.5px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.prmore{background:none;border:0;box-shadow:none;padding:4px 0 0;min-height:0;color:var(--blue,#2f6fd6);font-weight:700;font-size:14px;float:right}
.prv{width:400px;max-width:82vw;flex:0 0 auto;display:flex;flex-direction:column;background:var(--card,#fff);border:1px solid var(--line);border-radius:22px;padding:20px 22px 16px;box-shadow:var(--sh)}
.prvh{display:flex;justify-content:space-between;align-items:flex-start}.prq{width:44px;height:34px;fill:#bfe3d4;opacity:.9}
.prv p{margin:12px 0 14px;font-size:15.5px;line-height:1.5;flex:1;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;min-height:4.5em}
.prvf{display:flex;align-items:center;gap:10px;padding-top:14px;border-top:1px solid var(--line)}.prva{width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13.5px;color:#14324f}
.prvp{font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;background:rgba(245,183,0,.16);color:var(--amb-d)}
.prdlg{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:16px}.prdb{position:absolute;inset:0;background:var(--scrim)}
.prdp{position:relative;max-width:520px;width:100%;max-height:92vh;overflow:auto;background:var(--card,#fff);border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:8px}
.prdp img{width:100%;border-radius:12px}.prdp p{margin:0;line-height:1.5}.prds{color:var(--mut);font-weight:700}.prdx{position:absolute;top:10px;right:10px;min-width:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:50%;z-index:1}.prdx svg{width:20px;height:20px}
.prask{margin-top:14px;border:1px solid rgba(245,183,0,.35)!important;transition:opacity .4s,transform .4s}.prask.out{opacity:0;transform:translateY(6px)}
.prah{display:flex;gap:12px;align-items:center}.prah b{display:block;font-size:16.5px}.prah small{color:var(--mut);font-size:14px}
.prai{flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;background:rgba(245,183,0,.15);color:var(--amb-d)}.prai.ok{background:var(--mint-s);color:var(--mint-d)}
.prask .ghost{color:var(--mut)!important;background:transparent!important;border-color:var(--line)!important}
.prpick{display:flex;gap:6px;margin:12px 0 4px}.prpick button{min-width:46px;min-height:46px;padding:0;border-radius:12px;background:none!important;border:0!important;box-shadow:none!important}.prpick svg{width:34px;height:34px;fill:none;stroke:#c3ccd8;stroke-width:1.6;transition:transform .15s}
.prpick button.on svg{fill:#f5b700;stroke:#f5b700}.prpick button:active svg{transform:scale(.88)}
.prform textarea{width:100%;margin-top:8px;border-radius:12px;padding:10px 12px;font-size:15px;resize:vertical}.prform .note{display:flex;gap:6px;align-items:flex-start;font-size:13px;margin:8px 0}.prform .note svg{width:15px;height:15px;flex:0 0 auto;margin-top:2px}
.prfoot{display:flex;align-items:center;gap:10px;margin-top:6px}
.pradl{display:flex;flex-direction:column;gap:8px;max-height:520px;overflow:auto}.pradm{display:flex;gap:10px;justify-content:space-between;align-items:flex-start;padding:10px 12px;border-radius:12px;border:1px solid var(--line)}
.pradm.new{border-color:rgba(245,183,0,.6);background:rgba(245,183,0,.06)}.pradm.hide{opacity:.55}.pradm p{margin:6px 0 0;font-size:14px;line-height:1.45}.pradb{display:flex;gap:6px}
html[data-pt=dark] .prv,html[data-pt=dark] .prr{background:rgba(255,255,255,.05)}html[data-pt=dark] .prva{color:#0d1b2e}
@media(prefers-reduced-motion:reduce){#pcert .pcf,#pcert .pcf::after,.prmt,.prpill,.pwml i{animation:none!important}.prm{overflow-x:auto}}
html.mlite #pcert .pcf,html.mlite #pcert .pcf::after{animation:none}html.mlite .prm{overflow-x:auto}`;
  const st = document.createElement('style'); st.id = 'prfCss'; st.textContent = css; document.head.appendChild(st);
})();
