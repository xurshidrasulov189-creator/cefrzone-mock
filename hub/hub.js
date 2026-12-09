/* CEFR ZONE — section hub + mobile bottom tab bar.
   - hubCards(): the "Bo'limlar" grid (2 columns on phones, 3 on desktop) with a wide Premium banner.
     Shown under the home hero and as its own 'tests' view (Testlar tab).
   - hubTabs(view): fixed bottom tab bar on phones (Bosh · Testlar · Mashq · Premium · Profil).
     Hidden in teacher mode and during an exam; respects iPhone / Telegram safe areas.
   Loaded after the section scripts; uses the main script's helpers (T, esc, go, ME, isT) at call time. */
(function () {
  const css = `
.hub{margin-top:clamp(22px,4vw,44px)}
.hub .hh{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:0 0 14px}
.hub .hh h2{margin:0}.hub .hh p{margin:2px 0 0;color:var(--mut);font-size:15px}
.hubg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.hubc{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto auto;column-gap:14px;align-items:center;text-align:left;padding:18px;border-radius:22px;background:var(--card);border:1px solid var(--line);box-shadow:var(--sh);font-weight:400;min-height:96px;overflow:hidden}
.hubc:hover{transform:translateY(-2px);box-shadow:0 16px 32px -18px rgba(46,8,54,.4)}
.hubc .hi{grid-row:1/3;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:var(--c);color:#fff;box-shadow:0 8px 18px -10px var(--c)}
.hubc .hi svg{width:28px;height:28px}
.hubc b{font-size:18px;line-height:1.2;color:var(--ink);align-self:end}
.hubc span.hs{grid-column:2;font-size:14px;line-height:1.35;color:var(--mut);align-self:start;margin-top:3px}
.hubc .ha{grid-row:1/3;grid-column:3;color:var(--mut);font-size:20px;transition:transform .15s}.hubc:hover .ha{transform:translateX(3px);color:var(--ink)}
.hubc .hb{position:absolute;top:10px;right:12px;font-size:11px;font-weight:800;letter-spacing:.04em;padding:2px 8px;border-radius:99px;background:var(--acc);color:var(--acc-ink)}
.hubp{grid-column:1/-1;display:flex;align-items:center;gap:16px;text-align:left;padding:18px 22px;border-radius:22px;border:0;font-weight:400;color:var(--acc-ink);background:radial-gradient(circle at 92% -20%,rgba(255,255,255,.55) 0 18%,transparent 18.5%),linear-gradient(120deg,#f6ff5c 0%,var(--acc) 45%,#d4dc00 100%);box-shadow:0 14px 30px -16px rgba(120,130,0,.8);min-height:84px}
.hubp:hover{transform:translateY(-2px)}
.hubp .pi{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:var(--plum);color:var(--acc)}.hubp .pi svg{width:28px;height:28px}
.hubp b{display:block;font-size:19px;line-height:1.2}.hubp span{display:block;font-size:14px;line-height:1.35;opacity:.85;margin-top:2px}
.hubp .pg{margin-left:auto;flex:none;background:var(--plum);color:#fff;border-radius:12px;padding:9px 14px;font-weight:700;font-size:14px;white-space:nowrap}
.hmock{display:none}
.hubt{display:none}
@media(max-width:860px){
 .hubg{grid-template-columns:1fr 1fr;gap:10px}
 .hubc{grid-template-columns:1fr;grid-template-rows:auto;padding:14px;gap:0;min-height:0;border-radius:20px;align-content:start}
 .hubc .hi{grid-row:auto;width:44px;height:44px;border-radius:14px;margin-bottom:10px}.hubc .hi svg{width:24px;height:24px}
 .hubc b{font-size:16px}.hubc span.hs{grid-column:1;font-size:13px}.hubc .ha{display:none}
 .hubp{padding:14px 16px;gap:12px;min-height:0}.hubp .pi{width:44px;height:44px;border-radius:14px}.hubp b{font-size:17px}.hubp span{font-size:13px}.hubp .pg{display:none}
 .hmock{display:flex;width:100%;max-width:420px;margin:22px auto 0}
 .hero2 .regc.fold{display:none}
 body.tabon .hubt{display:inline-flex;margin:18px auto 0;width:max-content;background:none;border:1px dashed var(--line);color:var(--mut);font-size:14px;min-height:40px}.hubt svg{width:18px;height:18px}
 .hub{display:flex;flex-direction:column}
}
/* bottom tab bar (phones) */
.tabbar{display:none}
@media(max-width:860px){
 body.tabon .tabbar{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:0;right:0;bottom:0;z-index:20;background:color-mix(in srgb,var(--card) 94%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--line);box-shadow:0 -8px 24px -18px rgba(46,8,54,.35);padding:6px 4px calc(6px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)))}
 body.tabon.inexam .tabbar{display:none}
 .tabbar button{display:flex;flex-direction:column;align-items:center;gap:3px;min-height:52px;padding:2px 0;border:0;background:none;border-radius:14px;color:var(--mut);font-size:11.5px;font-weight:600;line-height:1.1}
 .tabbar button:active{transform:none}
 .tabbar .ic{display:grid;place-items:center;width:52px;height:30px;border-radius:99px;transition:background .2s}
 .tabbar svg{width:23px;height:23px}
 .tabbar button>span:last-child{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 2px}
 .tabbar button.on{color:var(--ink);font-weight:800}.tabbar button.on .ic{background:var(--plum);color:var(--acc)}
 .tabbar button.pm .ic{color:#9a8f00}.tabbar button.pm.on .ic{background:var(--acc);color:var(--plum)}
 body.tabon:not(.inexam) main{padding-bottom:calc(92px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)))}
 body.tabon:not(.inexam) footer{padding-bottom:calc(86px + env(safe-area-inset-bottom,0px))}
 body.tabon #hdrNav button[data-go]:not([data-go=teacher]){display:none}
 body.tabon #hdrNav{order:0;width:auto;margin:0;flex:none}
 body.tabon header{flex-wrap:nowrap;gap:6px}body.tabon .brand{flex:0 1 auto;overflow:hidden}body.tabon .hdrsub{display:none}body.tabon #hdrNav button[data-go=teacher]{display:none}body.tabon .fsb{display:none}body.tabon #hdrNav .lang{margin-left:2px}
}
@media(prefers-reduced-motion:reduce){.hubc,.hubp,.tabbar .ic{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    home: I('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>'),
    tests: I('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'),
    gram: I('<path d="M3 19 8 5l5 14M5 14h6"/><circle cx="17.5" cy="15.5" r="3"/><path d="M20.5 12.5V19"/>'),
    learn: I('<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    star: I('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z"/>'),
    user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    book: I('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 12h5"/>'),
    head: I('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="5" height="7" rx="2"/><rect x="16.5" y="14" width="5" height="7" rx="2"/>'),
    pen: I('<path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>'),
    mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>'),
    pod: I('<circle cx="12" cy="11" r="2.5"/><path d="M8.5 14.5a5 5 0 1 1 7 0M5.6 17.4a9 9 0 1 1 12.8 0"/><path d="M12 14v7"/>'),
    news: I('<rect x="3" y="4" width="15" height="16" rx="2"/><path d="M18 8h3v10a2 2 0 0 1-2 2H5M7 8h7M7 12h7M7 16h4"/>'),
    chat: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.8A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14h4"/>'),
    loop: I('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'),
  };

  /* the section cards; `more` = extra cards (practice mode), Articles appears once its script is on the site */
  function hubCards(o) {
    o = o || {};
    const prem = !!(window.pmIsPrem && window.pmIsPrem());
    const C = [
      ['home', 'mock', IC.mic, 'var(--blue)', T('Speaking mock', 'Speaking mock'), T('30 mocks · real exam format', '30 ta mock · haqiqiy format')],
      ['reading', '', IC.book, '#2f6fd6', 'Reading', T('30 tests · parts and full mocks', '30 ta test · partlar va mock')],
      ['listening', '', IC.head, '#14a39a', 'Listening', T('30 tests with audio', '30 ta test · audio bilan')],
      ['writing', '', IC.pen, '#e0702e', 'Writing', T('30 tests · tasks and feedback', '30 ta test · topshiriq va feedback')],
      ['learn', '', IC.chat, '#9b4fc4', T('Speaking practice', 'Speaking mashqlari'), T('Topics, sample answers, words', 'Mavzular, namuna javoblar, soʻzlar')],
      ['podcasts', '', IC.pod, '#d6336c', T('Podcasts', 'Podcastlar'), T('BBC episodes · B1–C1', 'BBC epizodlari · B1–C1')],
    ];
    if (window.RV && RV.grammar) C.push(['grammar', '', IC.gram, '#5b8def', T('Grammar', 'Grammatika'), T('30 lessons · rule, exercises, use', '30 ta dars · qoida, mashq, qoʻllash')]);
    if (window.RV && RV.articles) C.push(['articles', '', IC.news, '#0f8a5f', T('Articles', 'Maqolalar'), T('150 articles · B1–C1', '150 ta maqola · B1–C1')]);
    if (o.practice) C.push(['practice', '', IC.loop, '#5b5bd6', T('Practice mode', 'Mashq rejimi'), T('Mock parts one by one', 'Mock qismlari alohida')]);
    const card = ([g, id, ic, c, name, sub]) => `<button class="hubc" data-go="${g}"${id ? ` data-id="${id}"` : ''} style="--c:${c}"><span class="hi">${ic}</span><b>${esc(name)}</b><span class="hs">${esc(sub)}</span><span class="ha" aria-hidden="true">→</span></button>`;
    const banner = `<button class="hubp" data-go="premium"><span class="pi">${IC.star}</span><span><b>${prem ? T('Premium is on', 'Premium faol') : 'Premium'}</b><span>${prem ? T('All tests, full mocks and your personal plan are open.', 'Barcha testlar, toʻliq mocklar va shaxsiy reja ochiq.') : T('All tests, full mocks, personal study plan', 'Barcha testlar, toʻliq mocklar, shaxsiy reja')}</span></span><span class="pg">${prem ? T('Open', 'Ochish') : T('Learn more', 'Batafsil')} →</span></button>`;
    const title = o.title === undefined ? T('Sections', 'Boʻlimlar') : o.title;
    return `<section class="hub"${o.id ? ` id="${o.id}"` : ''}>${title ? `<div class="hh"><div><h2>${title}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div></div>` : ''}<div class="hubg">${banner}${C.map(card).join('')}</div><button class="hubt" data-go="teacher">${IC.user}${T('Teacher login', 'Oʻqituvchi kirishi')}</button></section>`;
  }

  RV.tests = async function () {
    app.innerHTML = `<div style="max-width:1100px;margin:0 auto"><h1 style="margin-bottom:4px">${T('Tests', 'Testlar')}</h1><p class="note" style="margin:0;font-size:16px;color:var(--mut)">${T('Pick a section and start.', 'Boʻlimni tanlang va boshlang.')}</p>${hubCards({ title: '', practice: window.__czPractice !== false })}</div>`;
    const h = app.querySelector('.hub'); if (h) h.style.marginTop = '18px';
  };

  const TAB = {
    home: 'home', check: 'home', tests: 'tests',
    reading: 'tests', rpart: 'tests', rtest: 'tests', rprem: 'tests', listening: 'tests', lpart: 'tests', ltest: 'tests',
    writing: 'tests', wtask: 'tests', wtest: 'tests', wres: 'tests', whist: 'tests', wtpl: 'tests', wdrill: 'tests', wbuild: 'tests',
    podcasts: 'tests', pod: 'tests', articles: 'tests', article: 'tests', grammar: 'learn', gram: 'learn',
    learn: 'learn', topic: 'learn', vocab: 'learn', practice: 'learn', leaders: 'learn', plan: 'learn', cards: 'learn', pmock: 'learn', goal: 'learn', month: 'learn',
    premium: 'premium', account: 'account',
  };
  function hubTabs(view) {
    let bar = document.getElementById('tabbar');
    const on = !(window.isT && isT());
    document.body.classList.toggle('tabon', on);
    if (!on) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar'; bar.setAttribute('aria-label', T('Main menu', 'Asosiy menyu')); document.body.appendChild(bar); }
    const cur = TAB[view] || 'home', me = window.ME && ME();
    const t = [['home', IC.home, T('Home', 'Bosh')], ['tests', IC.tests, T('Tests', 'Testlar')], ['learn', IC.learn, T('Practice', 'Mashq')], ['premium', IC.star, 'Premium'], ['account', IC.user, me ? esc(me.name.split(' ')[0]) : T('Profile', 'Profil')]];
    bar.innerHTML = t.map(([k, ic, l]) => `<button data-go="${k}" class="${k === cur ? 'on' : ''}${k === 'premium' ? ' pm' : ''}"${k === cur ? ' aria-current="page"' : ''}><span class="ic">${ic}</span><span>${l}</span></button>`).join('');
  }
  window.hubCards = hubCards; window.hubTabs = hubTabs;
})();
