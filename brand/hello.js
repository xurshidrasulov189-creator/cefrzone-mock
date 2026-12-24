/* CEFRprep welcome screen (2026-12-14, Islamov's voice idea): when a signed-in student opens the platform,
   a full-screen greeting shows the CEFRprep logo, the student's full name, their group (if any) and the line
   "Be better than yesterday", then the whole layer slides up and the dashboard is underneath.
   Once per browser session (sessionStorage mls_hello), only on the home view, never during a test.
   Since 2026-12-24 it is short (about 1.6 s with the exit) and never late: it starts right after the home page is drawn or not at all, not
   after the student has touched the page, and a tap in its first moment goes to the button under it. prefers-reduced-motion: not shown. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const KEY = 'mls_hello';
  const cv = () => { try { return window.__curView ? __curView() : 'home' } catch (e) { return 'home' } };
  const me = () => { try { return window.ME ? ME() : null } catch (e) { return null } };
  const seen = () => { try { return sessionStorage.getItem(KEY) === '1' } catch (e) { return true } };
  const mark = () => { try { sessionStorage.setItem(KEY, '1') } catch (e) { } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);

  const css = `#phello{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:24px;text-align:center;color:#fff;
background:radial-gradient(120% 80% at 50% 0%,#1b4a7a 0%,#0f2a4a 55%,#081322 100%);cursor:pointer;
transition:transform .3s cubic-bezier(.4,0,.2,1);will-change:transform}
#phello.out{transform:translateY(-100%)}
#phello .hin{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:560px}
#phello .hlogo{opacity:0;transform:scale(.6);animation:phPop .35s cubic-bezier(.2,1.3,.4,1) forwards}
#phello .hlogo .pw{display:flex;align-items:center;gap:12px;text-align:left}#phello .hlogo svg{width:60px!important;height:60px!important;flex:none}#phello .hlogo .pwt{display:flex;flex-direction:column}#phello .hlogo .pwt b{font-size:32px!important;font-weight:800;letter-spacing:-.03em;line-height:1}#phello .hlogo .pwt b i{font-style:normal;color:#3ddc97}#phello .hlogo .pwt small{font-size:12px}
#phello .hhi{margin:6px 0 0;font-size:15px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#3ddc97;opacity:0;animation:phUp .3s ease .08s forwards}
#phello .hname{margin:0;font-size:clamp(28px,8vw,48px);font-weight:800;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere;opacity:0;animation:phUp .35s cubic-bezier(.2,.8,.2,1) .14s forwards}
#phello .hgrp{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:14px;font-weight:600;color:#dbe7f5;opacity:0;animation:phUp .3s ease .22s forwards}
#phello .hline{margin:10px 0 0;font-size:clamp(18px,5vw,24px);font-weight:700;color:#fff;opacity:0;animation:phUp .3s ease .28s forwards}
#phello .hline i{font-style:normal;color:#3ddc97}
#phello .hbar{width:120px;height:3px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;margin-top:14px}
html:not([data-pt=dark]) #phello{color:#0f2a4a;background:radial-gradient(760px 400px at 100% 0%,rgba(61,220,151,.22),transparent 62%),radial-gradient(640px 420px at 0% 100%,rgba(124,92,255,.12),transparent 62%),linear-gradient(180deg,#fff,#f7faff)}
html:not([data-pt=dark]) #phello :is(.hline,.hgrp){color:#0f2a4a}html:not([data-pt=dark]) #phello :is(.hhi,.hline i,.hlogo .pwt b i){color:#0b6b47}
html:not([data-pt=dark]) #phello .hgrp{background:#eef3f9}html:not([data-pt=dark]) #phello .hbar{background:rgba(15,42,74,.12)}html:not([data-pt=dark]) #phello .hskip{color:#5b6b80}
#phello .hbar b{display:block;height:100%;width:100%;background:#3ddc97;transform-origin:left;transform:scaleX(0);animation:phBar 1.25s linear .05s forwards}
#phello .hskip{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:0;right:0;font-size:14px;color:rgba(255,255,255,.75)}
@keyframes phPop{to{opacity:1;transform:none}}
@keyframes phUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes phBar{to{transform:scaleX(1)}}`;

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let homeAt = 0, touched = 0;
  document.addEventListener('pointerdown', () => { touched = performance.now() }, { capture: true, passive: true });
  /* too late: the student already uses the page, or the page has been open for a while */
  const late = () => !homeAt || touched > homeAt || performance.now() - homeAt > 700;
  const newsSoon = () => { try { return !(window.popFirstDay && popFirstDay()) && Date.now() - (+localStorage.getItem('mls_pop_news') || 0) > 3 * 864e5 } catch (e) { return false } };
  let waitedNews = false;
  async function show() {
    const m = me();
    if (!m || !m.name || calm() || late() || seen() || cv() !== 'home' || document.getElementById('phello')) return;
    if (document.querySelector('.rx') || document.body.classList.contains('inexam')) return;
    /* fresh news first: only when a news window is possible at all, and at most 0.4 s (then the greeting is skipped, the page stays free) */
    if (!waitedNews && window.newsLoad && newsSoon()) { waitedNews = true; let ok = 0; try { ok = await Promise.race([newsLoad().then(() => 1), new Promise(r => setTimeout(() => r(0), 400))]) } catch (e) { } return ok ? show() : undefined }
    /* one automatic pop-up per session (brand/prep.js popGate): the welcome is the only one on a student's first day,
       at most once a day after that, and it gives way to due news */
    if (window.popGate && !popGate('hello')) return;
    mark();
    if (!document.getElementById('phelloCss')) { const s = document.createElement('style'); s.id = 'phelloCss'; s.textContent = css; document.head.appendChild(s) }
    const logo = window.prepMark ? prepMark(56, true) : '<b style="font-size:28px">CEFRprep</b>';
    const el = document.createElement('div');
    el.id = 'phello'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T2('Welcome', 'Xush kelibsiz'));
    el.innerHTML = `<div class="hin"><div class="hlogo">${logo}</div>
      <p class="hhi">${T2('Welcome back', 'Xush kelibsiz')}</p>
      <h2 class="hname">${esc(m.name.trim())}</h2>
      ${m.group && !/onlayn|online|web/i.test(m.group) ? `<span class="hgrp">${T2('Group', 'Guruh')}: ${esc(m.group)}</span>` : ''}
      <p class="hline">Be better than <i>yesterday</i></p>
      <div class="hbar"><b></b></div></div>
      <div class="hskip">${T2('Tap to continue', 'Davom etish uchun bosing')}</div>`;
    /* logo text: white on the navy layer (dark theme), navy on the white one (light theme) */
    const dk = document.documentElement.dataset.pt === 'dark';
    el.querySelectorAll('.pwt b').forEach(b => b.style.color = dk ? '#fff' : '#0f2a4a');
    el.querySelectorAll('.pwt small').forEach(s => s.style.color = dk ? 'rgba(255,255,255,.65)' : '#5b6b80');
    document.body.appendChild(el);
    let done = false;
    let iv = 0;
    const t0 = performance.now();
    const close = () => {
      if (done) return; done = true; clearInterval(iv); el.classList.add('out');
      setTimeout(() => el.remove(), 320);
    };
    el.addEventListener('click', e => {
      if (performance.now() - t0 > 600) return close();
      /* the finger was already on its way to a button of the page: that button gets the tap */
      done = true; clearInterval(iv); el.remove();
      const u = document.elementFromPoint(e.clientX, e.clientY), b = u && u.closest('button,a,[data-go]'); if (b) b.click();
    });
    /* never on top of a test: it leaves at once when a test starts or the page changes */
    iv = setInterval(() => { if ((window.prepInTest && prepInTest()) || cv() !== 'home') { el.style.transition = 'none'; close(); el.remove() } }, 150);
    setTimeout(close, 1300);
  }

  const seeHome = () => { if (cv() === 'home' && me()) { homeAt = homeAt || performance.now(); setTimeout(show, 30) } };
  const boot = () => setTimeout(seeHome, 60);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  /* right after sign-in the app routes to home: greet then too (still once per session) */
  if (window.onRoute) window.onRoute(v => { if (v === 'home') { homeAt = performance.now(); seeHome() } }, true);
})();
