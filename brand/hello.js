/* CEFRprep welcome screen (2026-12-14, Islamov's voice idea): when a signed-in student opens the platform,
   a full-screen greeting shows the CEFRprep logo, the student's full name, their group (if any) and the line
   "Be better than yesterday", then the whole layer slides up and the dashboard is underneath.
   Once per browser session (sessionStorage mls_hello), only on the home view, never during a test.
   Tap anywhere to skip. prefers-reduced-motion: no movement, a short fade only. */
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
transition:transform .7s cubic-bezier(.7,0,.2,1),opacity .7s ease;will-change:transform}
#phello.out{transform:translateY(-100%)}
#phello .hin{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:560px}
#phello .hlogo{opacity:0;transform:scale(.6);animation:phPop .6s cubic-bezier(.2,1.4,.4,1) .1s forwards}
#phello .hlogo .pw{display:flex;align-items:center;gap:12px;text-align:left}#phello .hlogo svg{width:60px!important;height:60px!important;flex:none}#phello .hlogo .pwt{display:flex;flex-direction:column}#phello .hlogo .pwt b{font-size:32px!important;font-weight:800;letter-spacing:-.03em;line-height:1}#phello .hlogo .pwt b i{font-style:normal;color:#3ddc97}#phello .hlogo .pwt small{font-size:12px}
#phello .hhi{margin:6px 0 0;font-size:15px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#3ddc97;opacity:0;animation:phUp .5s ease .45s forwards}
#phello .hname{margin:0;font-size:clamp(28px,8vw,48px);font-weight:800;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere;opacity:0;animation:phUp .6s cubic-bezier(.2,.8,.2,1) .65s forwards}
#phello .hgrp{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:14px;font-weight:600;color:#dbe7f5;opacity:0;animation:phUp .5s ease .9s forwards}
#phello .hline{margin:10px 0 0;font-size:clamp(18px,5vw,24px);font-weight:700;color:#fff;opacity:0;animation:phUp .6s ease 1.15s forwards}
#phello .hline i{font-style:normal;color:#3ddc97}
#phello .hbar{width:120px;height:3px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;margin-top:14px}
html:not([data-pt=dark]) #phello{color:#0f2a4a;background:radial-gradient(760px 400px at 100% 0%,rgba(61,220,151,.22),transparent 62%),radial-gradient(640px 420px at 0% 100%,rgba(124,92,255,.12),transparent 62%),linear-gradient(180deg,#fff,#f7faff)}
html:not([data-pt=dark]) #phello :is(.hline,.hgrp){color:#0f2a4a}html:not([data-pt=dark]) #phello :is(.hhi,.hline i,.hlogo .pwt b i){color:#0b6b47}
html:not([data-pt=dark]) #phello .hgrp{background:#eef3f9}html:not([data-pt=dark]) #phello .hbar{background:rgba(15,42,74,.12)}html:not([data-pt=dark]) #phello .hskip{color:#5b6b80}
#phello .hbar b{display:block;height:100%;width:100%;background:#3ddc97;transform-origin:left;transform:scaleX(0);animation:phBar 2.4s linear .2s forwards}
#phello .hskip{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:0;right:0;font-size:12px;color:rgba(255,255,255,.5)}
@keyframes phPop{to{opacity:1;transform:none}}
@keyframes phUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes phBar{to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){#phello,#phello *{animation:none!important;opacity:1!important;transform:none!important}#phello{transition:opacity .4s ease}#phello.out{opacity:0!important}}`;

  let waitedNews = false;
  async function show() {
    const m = me();
    if (!m || !m.name || seen() || cv() !== 'home' || document.getElementById('phello')) return;
    if (document.querySelector('.rx') || document.body.classList.contains('inexam')) return;
    /* fresh news first: wait (max 2.5 s) for news.json so a new release's news item can take the session slot */
    if (!waitedNews && window.newsLoad) { waitedNews = true; try { await Promise.race([newsLoad(), new Promise(r => setTimeout(r, 2500))]) } catch (e) { } return show() }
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
      ${m.group ? `<span class="hgrp">${T2('Group', 'Guruh')}: ${esc(m.group)}</span>` : ''}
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
    const close = () => {
      if (done) return; done = true; clearInterval(iv); el.classList.add('out');
      setTimeout(() => el.remove(), 800);
    };
    el.addEventListener('click', close);
    /* never on top of a test: it leaves at once when a test starts or the page changes */
    iv = setInterval(() => { if ((window.prepInTest && prepInTest()) || cv() !== 'home') { el.style.transition = 'none'; close(); el.remove() } }, 150);
    setTimeout(close, 2900);
  }

  const boot = () => setTimeout(show, 60);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  /* right after sign-in the app routes to home: greet then too (still once per session) */
  if (window.onRoute) window.onRoute(v => { if (v === 'home') setTimeout(show, 60) }, true);
})();
