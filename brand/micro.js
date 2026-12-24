/* CEFRprep micro-interactions (2026-12-13, Islamov: "same design, same layout, only motion changes", all 13):
   01 button press      spring release on every button (press already in motion.js)
   02 tab indicator     a pill / line slides to the chosen tab (bottom tab bar, Xatolar/Soʻzlar, Matn/Savollar, test parts, Writing tabs)
   03 number counter    count-up already in motion.js; here also the "Javob berilgan" number ticks
   04 expanding cards   <details> (FAQ, samples) open and close with height animation
   05 magnetic buttons  big main buttons lean toward the mouse (desktop)
   06 mouse spotlight   soft light follows the mouse on cards (desktop)
   07 icon morphing     when a button swaps its icon (theme sun/moon, play/pause...) the new one spins in
   08 expanding button  "back to top" circle that grows into a labelled pill
   09 slide direction   pages slide left/right by tab order; test parts by part number (testui.js)
   10 animated sorting  ranking rows glide to their new place (FLIP) when the list changes
   11 drag and drop     Reading heading/option letters: drag onto a question (desktop) or tap letter, then tap question (phone)
   12 interruptible     the menu sheet follows your finger and can be flicked down at any moment
   13 animated undo     removing a word collapses the row and offers "Bekor qilish" for 5 s
   Off: prefers-reduced-motion (no movement), html.mlite (no spotlight/magnet), never inside a running test for 05/06. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lite = () => document.documentElement.classList.contains('mlite');
  const inTest = () => !!document.querySelector('.rx') || document.body.classList.contains('inexam');
  const $a = (s, r) => [...(r || document).querySelectorAll(s)];

  /* ---------- 02 tab indicator ---------- */
  const TABS = '#tabbar, .revt, .rx-mt, .rx-tabs, .wtabs, main .tabs';
  const last = new Map();
  function tabs() {
    $a(TABS).forEach(c => {
      const on = c.querySelector(':scope > button.on, :scope > button[aria-selected="true"]'); if (!on) return;
      const tgt = c.id === 'tabbar' ? (on.querySelector('.ic') || on) : on;
      const key = c.id || c.className.split(' ')[0];
      let ind = c.querySelector(':scope > .axind');
      const fresh = !ind;
      if (fresh) { ind = document.createElement('i'); ind.className = 'axind' + (c.id === 'tabbar' ? ' pill' : ' line'); ind.setAttribute('aria-hidden', 'true'); c.prepend(ind); c.classList.add('axhasind'); if (getComputedStyle(c).position === 'static') c.style.position = 'relative' }
      const cr = c.getBoundingClientRect(), r = tgt.getBoundingClientRect(); if (!r.width) return;
      const pos = { x: r.left - cr.left + c.scrollLeft, y: r.top - cr.top + c.scrollTop, w: r.width, h: r.height };
      const set = p => { ind.style.transform = `translate(${p.x}px,${p.y}px)`; ind.style.width = p.w + 'px'; ind.style.height = p.h + 'px' };
      const prev = last.get(key);
      if (fresh && prev && !calm() && (prev.x !== pos.x || prev.w !== pos.w)) { ind.style.transition = 'none'; set(prev); void ind.offsetWidth; ind.style.transition = '' }
      const sig = pos.x + ',' + pos.y + ',' + pos.w + ',' + pos.h;
      if (ind.dataset.sig !== sig) { ind.dataset.sig = sig; set(pos) }
      last.set(key, pos);
    });
  }

  /* ---------- 09 slide direction (bottom tabs) ---------- */
  let tabIdx = -1;
  function slide() {
    const bar = document.getElementById('tabbar'); if (!bar) return;
    const bs = $a(':scope > button', bar), i = bs.findIndex(b => b.classList.contains('on'));
    if (i < 0) return;
    if (tabIdx >= 0 && i !== tabIdx && !calm() && !inTest()) { const app = document.getElementById('app'); if (app) { app.classList.remove('axR', 'axL', 'vin'); void app.offsetWidth; app.classList.add(i > tabIdx ? 'axR' : 'axL'); app.addEventListener('animationend', () => app.classList.remove('axR', 'axL'), { once: true }) } }
    tabIdx = i;
  }

  /* ---------- 03 answered counter tick ---------- */
  function counter() {
    const l = document.querySelector('.rx-nav .lbl'); if (!l) return;
    const m = /(\d+)\s*\/\s*(\d+)/.exec(l.textContent); if (!m) return;
    if (l.dataset.axn && l.dataset.axn !== m[1] && !calm()) { l.classList.remove('axtick'); void l.offsetWidth; l.classList.add('axtick') }
    l.dataset.axn = m[1];
  }

  /* ---------- 04 expanding cards (details) ---------- */
  document.addEventListener('click', e => {
    const s = e.target.closest('details > summary'); if (!s || calm()) return;
    const d = s.parentElement; if (d.dataset.axb) { e.preventDefault(); return }
    e.preventDefault(); d.dataset.axb = 1;
    const h0 = d.offsetHeight, opening = !d.open;
    if (opening) d.open = true;
    const h1 = opening ? d.scrollHeight : s.offsetHeight + (parseFloat(getComputedStyle(d).paddingTop) + parseFloat(getComputedStyle(d).paddingBottom) + parseFloat(getComputedStyle(d).borderTopWidth) * 2);
    d.style.overflow = 'hidden';
    const a = d.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    a.onfinish = a.oncancel = () => { if (!opening) d.open = false; d.style.overflow = ''; delete d.dataset.axb };
    const c = d.querySelector(':scope > :not(summary)'); if (c && opening) c.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }, true);

  /* ---------- 05 magnetic buttons + 06 spotlight (desktop) ---------- */
  const MAG = 'button.pri.big, .prembtn, .lsig .pri, #pmPill';
  let magEl = null;
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !fine() || calm() || lite() || inTest()) return;
    const b = e.target.closest && e.target.closest(MAG);
    if (magEl && magEl !== b) { magEl.style.translate = ''; magEl = null }
    if (b) { const r = b.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const lim = x => Math.max(-6, Math.min(6, x)); b.style.translate = `${lim(dx * .18).toFixed(1)}px ${lim(dy * .28).toFixed(1)}px`; magEl = b }
    const c = e.target.closest && e.target.closest('#app .card, #app .hubc, #app .xtool');
    if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--sx', (e.clientX - r.left) + 'px'); c.style.setProperty('--sy', (e.clientY - r.top) + 'px'); c.classList.add('axspot') }
  }, { passive: true });
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.axspot'); if (c && !c.contains(e.relatedTarget)) c.classList.remove('axspot') }, { passive: true });

  /* ---------- 07 icon morphing ---------- */
  function morph(muts) {
    if (calm()) return;
    for (const m of muts) {
      if (m.type !== 'childList' || !m.addedNodes.length || !m.removedNodes.length) continue;
      const host = m.target.closest ? m.target.closest('button') : null; if (!host || host.closest('#tabbar')) continue;
      const had = [...m.removedNodes].some(n => n.nodeName === 'svg' || (n.querySelector && n.querySelector('svg')));
      if (!had) continue;
      const nv = [...m.addedNodes].map(n => n.nodeName === 'svg' ? n : n.querySelector && n.querySelector('svg')).find(Boolean);
      if (nv && nv.animate) nv.animate([{ transform: 'rotate(-120deg) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    }
  }

  /* ---------- 08 expanding "back to top" ---------- */
  let topB = null;
  function topBtn() {
    if (!topB) {
      topB = document.createElement('button'); topB.type = 'button'; topB.id = 'axTop'; topB.setAttribute('aria-label', T2('Back to top', 'Yuqoriga'));
      topB.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>${T2('Back to top', 'Yuqoriga')}</span>`;
      topB.onclick = () => scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); document.body.appendChild(topB);
    }
    const show = scrollY > 1400 && !inTest() && !(document.getElementById('psheet') || {}).classList?.contains('open');
    if (show && !topB.classList.contains('on')) { topB.classList.add('on', 'wide'); clearTimeout(topB._t); topB._t = setTimeout(() => topB.classList.remove('wide'), 1600) }
    if (!show) topB.classList.remove('on', 'wide');
  }
  let topR = 0; addEventListener('scroll', () => { if (!topR) topR = requestAnimationFrame(() => { topR = 0; topBtn() }) }, { passive: true });

  /* ---------- 10 animated sorting (FLIP) ---------- */
  const SORT = [['.wml2', 'li', 'b'], ['.lb', 'li', 'b'], ['#app table.tbl', 'tr[data-wid]', 'td b']];
  const fpos = new Map(); let fat = 0;
  function flip() {
    const now = Date.now(), fresh = now - fat < 2500; fat = now;
    SORT.forEach(([cs, is, ks]) => $a(cs + ' ' + is).forEach(it => {
      const k = cs + '|' + ((it.querySelector(ks) || it).textContent || '').trim(); if (!k) return;
      const r = it.getBoundingClientRect(), y = r.top + scrollY, old = fpos.get(k);
      if (fresh && old != null && !it.dataset.axf && Math.abs(old - y) > 4 && !calm() && it.animate) it.animate([{ transform: `translateY(${old - y}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      it.dataset.axf = 1; fpos.set(k, y);
    }));
  }

  /* ---------- 11 drag and drop letters onto questions ---------- */
  let pick = null, ghost = null, drag = null;
  const letterOf = li => (li.querySelector('b') || {}).textContent;
  function setSel(sel, v) { if (!sel || sel.disabled) return; if (![...sel.options].some(o => o.value === v)) return; sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.classList.remove('axdrop'); void sel.offsetWidth; sel.classList.add('axdrop'); clearPick() }
  function clearPick() { if (pick) pick.classList.remove('axpick'); pick = null; document.body.classList.remove('axpicking') }
  document.addEventListener('pointerdown', e => {
    const sel = e.target.closest && e.target.closest('.rx select.rsel');
    if (sel && pick) { e.preventDefault(); return }
    const li = e.target.closest && e.target.closest('.rx .rlist li');
    if (!li || !document.querySelector('.rx select.rsel:not(:disabled)')) return;
    drag = { li, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, badge: !!e.target.closest('li > b') };
  }, true);
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8 && e.pointerType === 'mouse') {
      drag.on = true; ghost = document.createElement('div'); ghost.className = 'axghost'; ghost.textContent = letterOf(drag.li); document.body.appendChild(ghost); drag.li.classList.add('axpick'); document.body.classList.add('axdragging');
    }
    if (drag.on) { ghost.style.transform = `translate(${e.clientX - 22}px,${e.clientY - 22}px)`; $a('.rx select.rsel').forEach(s => { const r = s.getBoundingClientRect(); s.classList.toggle('axover', e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10) }) }
  }, { passive: true });
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (d.on) { const over = document.querySelector('.rx select.rsel.axover'); $a('.rx .axover').forEach(s => s.classList.remove('axover')); if (ghost) ghost.remove(); ghost = null; document.body.classList.remove('axdragging'); d.li.classList.remove('axpick'); if (over) setSel(over, letterOf(d.li)); return }
    /* tap on the letter badge: pick it, then tap a question (tapping the text still translates words) */
    if (!d.badge) return;
    e.preventDefault(); e.stopPropagation();
    if (pick === d.li) return clearPick();
    clearPick(); pick = d.li; pick.classList.add('axpick'); document.body.classList.add('axpicking');
    hint(T2(`Now tap a question to put "${letterOf(pick)}" there`, `Endi «${letterOf(pick)}»ni qoʻyish uchun savol raqamini bosing`));
  }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.rx .rlist li > b') && document.querySelector('.rx select.rsel:not(:disabled)')) { e.stopImmediatePropagation(); e.preventDefault() } }, true);
  const stopSel = e => { if (pick && e.target.closest && e.target.closest('.rx select.rsel')) { e.preventDefault(); if (e.type === 'click' || e.type === 'touchstart') setSel(e.target.closest('select'), letterOf(pick)) } };
  ['mousedown', 'click'].forEach(t => document.addEventListener(t, stopSel, true)); document.addEventListener('touchstart', stopSel, { capture: true, passive: false });
  function hint(t) { let h = document.getElementById('axHint'); if (!h) { h = document.createElement('div'); h.id = 'axHint'; document.body.appendChild(h) } h.textContent = t; h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 2600) }

  /* ---------- 12 interruptible sheet: follow the finger, flick to close ---------- */
  let sd = null;
  document.addEventListener('pointerdown', e => {
    const shp = e.target.closest && e.target.closest('#psheet.open .shp'); if (!shp) return;
    if (shp.scrollTop > 0 && !e.target.closest('.shg, h3')) return;
    sd = { shp, y: e.clientY, t: performance.now(), dy: 0, id: e.pointerId, on: false };
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!sd || e.pointerId !== sd.id) return;
    const dy = Math.max(0, e.clientY - sd.y); sd.dy = dy;
    if (!sd.on && dy > 6) { sd.on = true; sd.shp.style.transition = 'none' }
    if (sd.on) { sd.shp.style.transform = `translateY(${dy}px)`; const b = document.querySelector('#psheet .shb'); if (b) b.style.opacity = Math.max(0, 1 - dy / 400) }
  }, { passive: true });
  const sheetEnd = e => {
    if (!sd || e.pointerId !== sd.id) return;
    const s = sd; sd = null; if (!s.on) return;
    const v = s.dy / Math.max(1, performance.now() - s.t);
    s.shp.style.transition = ''; s.shp.style.transform = ''; const b = document.querySelector('#psheet .shb'); if (b) b.style.opacity = '';
    if (s.dy > 110 || v > .6) { const cl = document.querySelector('#psheet .shb'); cl && cl.click() }
    noClickUntil = performance.now() + 350;
  };
  let noClickUntil = 0;
  document.addEventListener('click', e => { if (performance.now() < noClickUntil && e.target.closest && e.target.closest('#psheet')) { e.preventDefault(); e.stopImmediatePropagation() } }, true);
  document.addEventListener('pointerup', sheetEnd, { passive: true }); document.addEventListener('pointercancel', sheetEnd, { passive: true });

  /* ---------- 13 animated undo (remove a word) ---------- */
  let pend = null;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-wdel]'); if (!b || b.dataset.axgo) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (pend) pend.commit();
    const row = b.closest('tr'); const word = (row && row.querySelector('b') || {}).textContent || '';
    if (row) { row.classList.add('axgone') }
    const toast = document.getElementById('axUndo') || Object.assign(document.createElement('div'), { id: 'axUndo' }); document.body.appendChild(toast);
    toast.innerHTML = `<span>${T2('Removed', 'Oʻchirildi')}: <b></b></span><button type="button">${T2('Undo', 'Bekor qilish')}</button><i></i>`; toast.querySelector('b').textContent = word;
    toast.classList.remove('on'); void toast.offsetWidth; toast.classList.add('on');
    const p = pend = { commit() { clearTimeout(p.t); if (pend === p) pend = null; toast.classList.remove('on'); b.dataset.axgo = 1; b.click() }, undo() { clearTimeout(p.t); if (pend === p) pend = null; toast.classList.remove('on'); if (row) { row.classList.remove('axgone'); row.classList.add('axback'); setTimeout(() => row.classList.remove('axback'), 500) } } };
    p.t = setTimeout(() => p.commit(), 5000);
    toast.querySelector('button').onclick = () => p.undo();
  }, true);

  /* ---------- run ---------- */
  let raf = 0;
  const run = () => { raf = 0; tabs(); slide(); counter(); flip(); topBtn() };
  const later = () => { if (!raf) raf = requestAnimationFrame(run) };
  const boot = () => {
    new MutationObserver(m => { morph(m); later() }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
    addEventListener('resize', later, { passive: true }); later();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();

  const css = `
html button{transition:transform .15s,background-color .15s,border-color .15s,color .15s,box-shadow .2s,opacity .2s,scale .36s cubic-bezier(.3,1.6,.5,1),translate .4s cubic-bezier(.2,.8,.2,1)}
html button:not(:disabled):active{transition-duration:.15s,.15s,.15s,.15s,.2s,.2s,.07s,.4s}
.axind{position:absolute;left:0;top:0;pointer-events:none;z-index:0;transition:transform .42s cubic-bezier(.3,1.25,.5,1),width .42s cubic-bezier(.3,1.25,.5,1),height .3s}
.axhasind>button{position:relative;z-index:1}
.axind.pill{border-radius:14px;background:#0f2a4a;box-shadow:0 6px 16px -8px rgba(15,42,74,.7)}
html[data-pt=dark] .axind.pill{background:var(--acc);box-shadow:0 6px 18px -8px rgba(61,220,151,.9)}
html .tabbar.ptab.axhasind button.on .ic{background:transparent!important;box-shadow:none!important}
.axind.line{background:none}.axind.line::after{content:"";position:absolute;left:14%;right:14%;bottom:-3px;height:3px;border-radius:3px;background:linear-gradient(90deg,#3ddc97,#7c5cff)}
.rx-top .axind.line::after{bottom:-5px}
#app.axR{animation:axR .34s cubic-bezier(.2,.8,.2,1)}#app.axL{animation:axL .34s cubic-bezier(.2,.8,.2,1)}
@keyframes axR{from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:none}}@keyframes axL{from{opacity:0;transform:translateX(-28px)}to{opacity:1;transform:none}}
.rx-nav .lbl.axtick{animation:axtick .35s cubic-bezier(.3,1.6,.5,1)}@keyframes axtick{40%{transform:translateY(-3px) scale(1.08);color:var(--mint-d)}}
#app .card.axspot,#app .hubc.axspot,#app .xtool.axspot{background-image:radial-gradient(260px circle at var(--sx) var(--sy),rgba(124,92,255,.10),transparent 60%)}
html[data-pt=dark] #app .card.axspot,html[data-pt=dark] #app .hubc.axspot{background-image:radial-gradient(260px circle at var(--sx) var(--sy),rgba(126,243,192,.10),transparent 60%),linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.035))}
#axTop{position:fixed;right:16px;bottom:calc(98px + env(safe-area-inset-bottom,0px));z-index:18;display:flex;align-items:center;gap:0;height:46px;min-height:46px;width:46px;padding:0 13px;border-radius:99px;overflow:hidden;white-space:nowrap;background:#0f2a4a;color:#fff;border:0;box-shadow:0 12px 26px -10px rgba(15,42,74,.7);opacity:0;pointer-events:none;translate:0 20px;transition:opacity .25s,translate .35s cubic-bezier(.3,1.4,.5,1),width .38s cubic-bezier(.3,1.2,.5,1),gap .3s}
html[data-pt=dark] #axTop{background:var(--acc);color:#062a1b}
#axTop.on{opacity:1;pointer-events:auto;translate:0 0}#axTop svg{flex:none}#axTop span{font-weight:800;font-size:14px;opacity:0;transition:opacity .2s}
#axTop.wide,#axTop:hover{width:142px;gap:8px}#axTop.wide span,#axTop:hover span{opacity:1;transition-delay:.12s}
@media(min-width:821px){#axTop{bottom:24px}}
.rx .rlist li>b{cursor:grab;transition:transform .2s,box-shadow .2s}.rx .rlist li>b:hover{transform:scale(1.12);box-shadow:0 0 0 3px rgba(124,92,255,.25)}
.rx .rlist li{cursor:grab;border-radius:12px;transition:background .15s,box-shadow .2s,transform .2s}.rx .rlist li:hover{background:var(--soft)}
.rx .rlist li.axpick{background:color-mix(in srgb,#7c5cff 14%,var(--card));box-shadow:0 0 0 2px #7c5cff;transform:scale(1.02)}
body.axpicking .rx select.rsel:not(:disabled){animation:axwait 1.2s ease-in-out infinite;border-color:#7c5cff}@keyframes axwait{50%{box-shadow:0 0 0 5px rgba(124,92,255,.22)}}
.rx select.rsel.axover{box-shadow:0 0 0 5px rgba(61,220,151,.35);border-color:#3ddc97;transform:scale(1.06)}
.rx select.rsel.axdrop{animation:axdrop .45s cubic-bezier(.3,1.6,.5,1)}@keyframes axdrop{40%{transform:scale(1.12);box-shadow:0 0 0 6px rgba(61,220,151,.3)}}
body.axdragging,body.axdragging *{cursor:grabbing!important;user-select:none}
.axghost{position:fixed;left:0;top:0;z-index:60;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font:800 20px 'Plus Jakarta Sans',system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#7c5cff,#2f6fd6);box-shadow:0 14px 28px -10px rgba(76,60,190,.8);pointer-events:none;rotate:-6deg}
#axHint,#axUndo{position:fixed;left:50%;bottom:calc(var(--rxnav,70px) + 20px);z-index:45;translate:-50% 20px;opacity:0;pointer-events:none;transition:opacity .25s,translate .35s cubic-bezier(.3,1.4,.5,1);background:#0f2a4a;color:#fff;border-radius:16px;padding:10px 16px;font:600 14.5px 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 16px 34px -12px rgba(8,19,34,.6);max-width:calc(100vw - 32px)}
#axHint.on,#axUndo.on{opacity:1;translate:-50% 0;pointer-events:auto}
#axHint{bottom:auto;top:calc(110px + var(--tgtop,0px));translate:-50% -16px}#axHint.on{translate:-50% 0}
#axUndo{bottom:calc(104px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:12px;overflow:hidden}#axUndo button{min-height:44px;padding:4px 12px;border-radius:99px;background:var(--acc);color:#062a1b;border:0;font-weight:800}
#axUndo i{position:absolute;left:0;bottom:0;height:3px;background:var(--acc);width:100%;transform-origin:left}#axUndo.on i{animation:axund 5s linear forwards}@keyframes axund{to{transform:scaleX(0)}}
tr.axgone{opacity:0;transform:translateX(40px);transition:opacity .3s,transform .35s}tr.axgone td{padding-top:0!important;padding-bottom:0!important;line-height:0;transition:padding .35s .1s,line-height .35s .1s}
tr.axback{animation:axback .45s cubic-bezier(.3,1.4,.5,1)}@keyframes axback{from{opacity:0;transform:translateX(40px)}}
#psheet .shg{width:52px;height:6px;cursor:grab}
@media(prefers-reduced-motion:reduce){.axind,#axTop,#axHint,#axUndo{transition:none!important}#app.axR,#app.axL,.rx-nav .lbl.axtick,body.axpicking .rx select.rsel,#axUndo.on i{animation:none!important}}
`;
  const st = document.createElement('style'); st.id = 'axmicro'; st.textContent = css; document.head.appendChild(st);
})();
