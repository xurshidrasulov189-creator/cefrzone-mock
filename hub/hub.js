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
 body.tabon #hdrNav{order:0;width:auto;margin:0;flex:none}
 body.tabon header{flex-wrap:nowrap;gap:6px}body.tabon .brand{flex:0 1 auto;overflow:hidden}body.tabon .hdrsub{display:none}body.tabon .fsb{display:none}body.tabon #hdrNav .lang{margin-left:2px}
}
@media(prefers-reduced-motion:reduce){.hubc,.hubp,.tabbar .ic{transition:none}}
/* grouped top nav */
#hdrNav .nt{display:inline-flex;align-items:center;gap:6px}
#hdrNav .npm svg{width:17px;height:17px;color:#a29600}#hdrNav .npm.on svg{color:var(--plum)}
.dd{position:relative}
.dd .ddb{background:none;border:0;color:var(--mut);padding:10px 12px;gap:4px}.dd .ddb:hover,.dd.open .ddb{color:var(--ink)}.dd .ddb.on{color:var(--ink);box-shadow:inset 0 -3px 0 var(--acc)}
.dd .chev{transition:transform .18s}.dd.open .chev{transform:rotate(180deg)}
.ddm{position:absolute;top:calc(100% + 8px);left:50%;transform:translate(-50%,-6px);min-width:300px;background:var(--card);border:1px solid var(--line);border-radius:20px;box-shadow:0 24px 50px -20px rgba(46,8,54,.45);padding:8px;display:grid;gap:2px;opacity:0;visibility:hidden;transition:opacity .16s,transform .16s,visibility .16s;z-index:30}
.ddm::before{content:"";position:absolute;left:0;right:0;top:-10px;height:10px}
.dd.open .ddm{opacity:1;visibility:visible;transform:translate(-50%,0)}
@media(hover:hover) and (min-width:861px){.dd:hover .ddm{opacity:1;visibility:visible;transform:translate(-50%,0)}.dd:hover .chev{transform:rotate(180deg)}.dd:hover .ddb{color:var(--ink)}}
.ddi{display:flex;align-items:center;gap:12px;width:100%;justify-content:flex-start;text-align:left;border:0;background:none;border-radius:14px;padding:8px 10px;min-height:0;font-weight:400}
.ddi:hover,.ddi:focus-visible{background:var(--soft)}.ddi.on{background:var(--soft)}
.ddi .dic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--c);color:#fff}.ddi .dic svg{width:21px;height:21px}
.ddi>span:last-child{flex:1;min-width:0}.ddi b{display:block;font-size:15px;color:var(--ink);line-height:1.2}.ddi small{display:block;white-space:normal;font-size:13px;color:var(--mut);line-height:1.3;margin-top:1px}
.ddm .ddall{margin-top:4px;border:0;background:var(--plum);color:var(--acc);border-radius:12px;min-height:40px;font-size:14px}
.ddp .ddm{left:auto;right:0;transform:translateY(-6px)}.ddp.open .ddm{transform:none}
@media(hover:hover) and (min-width:861px){.ddp:hover .ddm{transform:none}}
.ddh{display:flex;align-items:center;gap:12px;padding:10px 10px 12px;margin-bottom:4px;border-bottom:1px solid var(--line)}.ddh b{display:block;font-size:16px}.ddh small{color:var(--mut);font-size:13px}
.av{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--plum);color:var(--acc);font-weight:800;font-size:15px}.av svg{width:20px;height:20px}
.av.sm{width:30px;height:30px;font-size:12px}.av.sm svg{width:16px;height:16px}
.dd .pbtn{gap:8px;padding:5px 10px 5px 5px;border:1px solid var(--line);border-radius:99px;background:var(--soft);color:var(--ink);min-height:40px;margin-left:6px}.dd .pbtn.on{box-shadow:none;border-color:var(--plum)}
.ddl{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;margin:4px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.ddl>span{display:flex;align-items:center;gap:12px;color:var(--ink);font-weight:600;font-size:15px}.ddl>span svg{width:22px;height:22px;margin:0 8px;color:var(--mut)}
.ddl .lang{margin:0}
@media(max-width:1100px) and (min-width:861px){.dd .pbtn .pn{display:none}}
@media(max-width:860px){
 body.tabon #hdrNav>*:not(.ddp){display:none!important}
 body.tabon #hdrNav .pbtn .pn{display:none}body.tabon #hdrNav .pbtn{padding:4px 8px 4px 4px}
 .ddp .ddm{position:fixed;top:calc(60px + var(--tg-safe-area-inset-top,0px) + var(--tg-content-safe-area-inset-top,0px));right:12px;left:12px;min-width:0}
}
.hgrp .hh h2{display:flex;align-items:center;gap:10px}.hgi{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:11px;background:var(--soft);color:var(--ink);flex:none}.hgi svg{width:19px;height:19px}
.hgrp+.hgrp{margin-top:clamp(26px,4vw,40px)}.hgrp{scroll-margin-top:84px}
.hubg.hg4{grid-template-columns:repeat(4,minmax(0,1fr))}
.hubc .xb{display:inline-block;vertical-align:2px;margin-left:4px;font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:99px;background:#ffe86b;color:#5a4a00}
.hjump{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0}.hjump button{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:600;font-size:14px;min-height:0}.hjump button:hover{border-color:var(--ink)}.hjump svg{width:17px;height:17px}
.ddsec{padding:8px 10px 4px;font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
.ddi .xb{display:inline-block;vertical-align:1px;margin-left:5px;font-size:10px;font-weight:800;padding:1px 6px;border-radius:99px;background:#ffe86b;color:#5a4a00}
@media(max-width:1300px) and (min-width:861px){#hdrNav .nx{display:none}}
@media(max-width:1000px) and (min-width:861px){#hdrNav .npm{display:none}}
@media(max-width:1240px) and (min-width:861px){#hdrNav .nt,#hdrNav .dd .ddb:not(.pbtn){padding-left:7px;padding-right:7px;font-size:14.5px}#hdrNav .npm svg{display:none}}
.ddm{min-width:320px}
@media(max-width:1100px){.hubg.hg4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:860px){.hubg.hg3{grid-template-columns:1fr 1fr}.hubg.hg3>.hubc:nth-child(odd):last-child{grid-column:1/-1}.hgi{width:30px;height:30px}.hjump{gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:12px}.hjump button{padding:7px 11px;font-size:13px;flex:none}}
@media(prefers-reduced-motion:reduce){.ddm,.dd .chev{transition:none}}`;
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

  /* ---------- CEFRprep categories: Multilevel (the 4 exam skills) · Exercises · Tools · My plan, Leaderboard, Premium ---------- */
  const LIc = n => window.LI ? LI(n) : '';
  /* 1 = the AI chat is shown as "coming soon" and does nothing (Islamov 2026-12-26). What must be ready before 0: brand/aichat.js */
  window.AICHAT_SOON = 1;
  function prepCats() {
    const has = k => !!(window.RV && RV[k]);
    return {
      ml: [
        ['reading', 'book-open', '#2f6fd6', 'Reading', T(`${CN('reading')} tests · 5 parts and full tests`, `${CN('reading')} ta test · 5 part va toʻliq test`)],
        ['listening', 'headphones', '#14a39a', 'Listening', T(`${CN('listening')} tests with audio`, `${CN('listening')} ta test · audio bilan`)],
        ['writing', 'pen-line', '#e0702e', 'Writing', T(`${CN('writing')} tests · tasks and feedback`, `${CN('writing')} ta test · topshiriq va feedback`)],
        ['learn', 'mic', '#9b4fc4', 'Speaking', T('Topics, sample answers, words', 'Mavzular, namuna javoblar, soʻzlar')],
        has('course') && ['course', 'graduation-cap', '#2a4f86', 'Online course', T('24 recorded lessons, 3 plans', '24 ta yozib olingan dars, 3 ta tarif')],
      ].filter(Boolean),
      live: [], /* 2026-12-14 simplify: live coach removed (8 opens in 30 days); duel moved to Mashq */
      mlx: [], /* Speaking mock now sits at the top of the Speaking page (2026-12-12 merge) */
      ex: [
        has('grammar') && ['grammar', 'ruler', '#5b8def', T('Grammar', 'Grammatika'), T(`${CN('grammar')} lessons · rule, exercises, use`, `${CN('grammar')} ta dars · qoida, mashq, qoʻllash`)],
        has('articles') && ['articles', 'newspaper', '#0f8a5f', T('Articles', 'Maqolalar'), T(`${CN('articles')} articles · B1–C1`, `${CN('articles')} ta maqola · B1–C1`)],
        has('aichat') && ['aichat', 'sparkles', '#1b3a60', T('AI assistant', 'AI yordamchi'), window.AICHAT_SOON ? T('Coming soon', 'Tez orada') : T('Ask anything about your preparation', 'Tayyorgarlik boʻyicha istalgan savol')],
        has('duel') && ['duel', 'swords', '#e0702e', T('Duel with a friend', 'Doʻst bilan duel'), T('Same Reading / Listening part at the same time', 'Bir xil Reading / Listening part, bir vaqtda')],
      ].filter(Boolean),
      me: [
        ['leaders', 'trophy', '#7c5cff', T('Ranking', 'Reyting'), T('Your place, leagues and titles', 'Oʻrningiz, ligalar va titullar')],
        /* group members: "Uyga vazifa"; everyone else: the same name (the group bot and teachers say "Uyga vazifa"), the line below says the code goes here */
        (() => { try { return !!(typeof store !== 'undefined' && store.get('hwg')) } catch (e) { return false } })() ? ['hw', 'notebook-pen', '#7c3aed', T('Homework', 'Uyga vazifa'), T('Your group\'s homework', 'Guruhingiz vazifalari')] : null,
        ['plan', 'calendar-days', '#c2410c', T('My study plan', 'Mening rejam'), T('Today\'s 20 minutes and your monthly plan', 'Bugungi 20 daqiqa va oylik reja')],
        ['premium', 'star', '#b38f00', 'Premium', T('More tests, full mocks, plan', 'Koʻproq test, mocklar, reja')],
        (() => { try { return !(typeof store !== 'undefined' && store.get('hwg')) } catch (e) { return true } })() ? ['hw', 'notebook-pen', '#7c3aed', T('Homework', 'Uyga vazifa'), T('Enter your teacher\'s group code', 'Ustoz bergan guruh kodini kiriting')] : null,
      ].filter(Boolean),
      head: {
        ml: ['layers', 'Multilevel', T('The four parts of the exam: tests, parts and full mocks', 'Imtihonning 4 qismi: testlar, partlar va mocklar')],
        live: ['zap', T('Live', 'Jonli'), T('Compete with a friend in real time', 'Doʻst bilan jonli bellashing')],
        ex: ['puzzle', T('Practice', 'Mashq'), T('Grammar, articles, your level and review', 'Grammatika, maqolalar, darajangiz va takrorlash')],
        me: ['user', T('My plan and progress', 'Reja va natijalar'), T('Your study plan and Premium', 'Shaxsiy reja va Premium')],
      },
    };
  }
  window.prepCats = prepCats;
  function prepGroups(o) {
    const C = prepCats(), prem = !!(window.pmIsPrem && window.pmIsPrem());
    const card = ([g, ic, c, name, sub, pm]) => `<button class="hubc" data-go="${g}" style="--c:${c}"><span class="hi">${LIc(ic)}</span><b>${esc(name)}${pm && !prem ? ' <span class="xb">Premium</span>' : ''}</b><span class="hs">${esc(sub)}</span><span class="ha" aria-hidden="true">→</span></button>`;
    const grp = (k, items, n) => { const [ic, h, p] = C.head[k]; return `<section class="hub hgrp" id="cat-${k}"><div class="hh"><div><h2><span class="hgi">${LIc(ic)}</span>${esc(h)}</h2><p>${esc(p)}</p></div></div><div class="hubg hg${n}">${items.map(card).join('')}</div></section>` };
    let h = grp('ml', C.ml, 4) + (C.live.length ? grp('live', C.live, 4) : '') + grp('ex', C.ex.concat(window.prepTools ? prepTools() : []), 4);
    if (o.all) h += grp('me', C.me, 3);
    return h;
  }
  window.prepBanner = () => { const prem = !!(window.pmIsPrem && window.pmIsPrem()); return `<div class="hubg" style="margin-top:clamp(26px,4vw,40px)"><button class="hubp" data-go="premium"><span class="pi">${IC.star}</span><span><b>${prem ? T('Premium is on', 'Premium faol') : 'Premium'}</b><span>${prem ? T('See what your plan opens and what is left.', 'Tarifingizda nima ochiqligi va nima qolgani shu yerda.') : T('More tests, full mocks, personal study plan', 'Koʻproq test, toʻliq mocklar, shaxsiy reja')}</span></span><span class="pg">${prem ? T('Open', 'Ochish') : T('Learn more', 'Batafsil')} →</span></button></div>` };

  /* the section cards (2026-12-13: the old CEFR ZONE list with Podcasts and Practice mode was removed; this repo only serves CEFRprep) */
  function hubCards(o) { return prepGroups(o || {}) }

  RV.tests = async function () { return go('home') }; /* "All sections" page removed 2026-12-11: the menus already list everything */

  const TAB = {
    home: 'home', check: 'home', tests: 'tests',
    reading: 'tests', rpart: 'tests', rtest: 'tests', rprem: 'premium', listening: 'tests', lpart: 'tests', ltest: 'tests',
    writing: 'tests', wtask: 'tests', wtest: 'tests', wres: 'tests', whist: 'tests', wtpl: 'tests', wdrill: 'tests', wbuild: 'tests',
    articles: 'tests', article: 'tests', grammar: 'learn', gram: 'learn',
    learn: 'learn', topic: 'learn', vocab: 'learn', leaders: 'learn', plan: 'learn', cards: 'learn', pmock: 'learn', goal: 'learn', month: 'learn',
    premium: 'premium', account: 'account', friends: 'account', squad: 'account', chat: 'account', voice: 'account',
  };
  function hubTabs(view) {
    let bar = document.getElementById('tabbar');
    const on = window.SITE === 'prep' && !(window.panelOn ? panelOn() : window.isT && isT());
    document.body.classList.toggle('tabon', on);
    if (!on) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar'; bar.setAttribute('aria-label', T('Main menu', 'Asosiy menyu')); document.body.appendChild(bar); }
    const cur = TAB[view] || 'home', me = window.ME && ME();
    const t = [['home', IC.home, T('Home', 'Bosh')], ['tests', IC.tests, T('Tests', 'Testlar')], ['learn', IC.learn, T('Practice', 'Mashq')], ['premium', IC.star, 'Premium'], ['account', IC.user, me ? esc(me.name.split(' ')[0]) : T('Profile', 'Profil')]];
    bar.innerHTML = t.map(([k, ic, l]) => `<button data-go="${k}" class="${k === cur ? 'on' : ''}${k === 'premium' ? ' pm' : ''}"${k === cur ? ' aria-current="page"' : ''}><span class="ic">${ic}</span><span>${l}</span></button>`).join('');
  }

  /* ---------- grouped top nav for students: Mock · Testlar ▾ · O'rganish ▾ · Premium · Reyting · profile ▾ ---------- */
  IC.cal = I('<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>');
  IC.trophy = I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M17 5h3v2a4 4 0 0 1-3.5 4M7 5H4v2a4 4 0 0 0 3.5 4"/>');
  IC.teach = I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 9h6"/>');
  IC.globe = I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>');
  const NG = {
    home: 'mock', check: 'mock', start: 'mock', premium: 'premium', leaders: 'leaders', account: 'me',
    tests: 'tests', reading: 'tests', rpart: 'tests', rtest: 'tests', rprem: 'premium', listening: 'tests', lpart: 'tests', ltest: 'tests',
    writing: 'tests', wtask: 'tests', wtest: 'tests', wres: 'tests', whist: 'tests', wtpl: 'tests', wdrill: 'tests', wbuild: 'tests',
    learn: 'learn', topic: 'learn', vocab: 'learn', plan: 'learn', cards: 'learn', pmock: 'learn', goal: 'learn', month: 'learn',
    grammar: 'learn', gram: 'learn', articles: 'learn', article: 'learn', wpath: 'learn', lstrat: 'tests',
    demo: 'tools', calc: 'tools', shadow: 'tools', predict: 'tools',
    today: 'tools', map: 'tools', mistakes: 'tools', level: 'tests', welcome: 'mock',
  };
  if (window.SITE === 'prep') Object.assign(NG, { learn: 'tests', topic: 'tests', vocab: 'tests' });
  const NV = { reading: 'reading', rpart: 'reading', rtest: 'reading', rprem: 'premium', lstrat: 'listening', wpath: 'words', listening: 'listening', lpart: 'listening', ltest: 'listening', writing: 'writing', wtask: 'writing', wtest: 'writing', wres: 'writing', whist: 'writing', wtpl: 'writing', wdrill: 'writing', wbuild: 'writing', topic: 'learn', vocab: 'learn', cards: 'plan', goal: 'plan', month: 'plan', gram: 'grammar', article: 'articles' };
  /* CEFRprep top nav: Bosh sahifa · Multilevel ▾ · Mashq ▾ · Mening rejam · Premium · profile ▾ · Reyting next to Mening rejam (2026-12-24) */
  const PG = {
    tests: 'ml', reading: 'ml', rpart: 'ml', rtest: 'ml', rprem: 'premium', lstrat: 'ml', weekly: 'ml', listening: 'ml', lpart: 'ml', ltest: 'ml',
    writing: 'ml', wtask: 'ml', wtest: 'ml', wres: 'ml', whist: 'ml', wtpl: 'ml', wdrill: 'ml', wbuild: 'ml', learn: 'ml', topic: 'ml', vocab: 'ml', pmock: 'ml',
    grammar: 'ex', gram: 'ex', articles: 'ex', article: 'ex', wpath: 'ex', duel: 'ex', aichat: 'ex', course: 'ml', coursepay: 'ml',
    demo: 'ex', score: 'ex', words: 'ex', cards: 'ex', map: 'ex', mistakes: 'ex', level: 'ex', darajam: 'ex', shadow: 'ml',
    hw: 'me', hwl: 'me', hwp: 'me', hwb: 'me', hwv: 'me', hws: 'me', hwsc: 'me', plan: 'plan', today: 'plan', goal: 'plan', month: 'plan', leaders: 'me', friends: 'me', squad: 'me', chat: 'me', voice: 'me', premium: 'premium', account: 'me', certs: 'me', cert: 'me',
  };
  window.prepGroupOf = v => PG[v] || '';
  function prepNav(view, it, dd) {
    const C = prepCats(), g = PG[view] || '', prem = !!(window.pmIsPrem && window.pmIsPrem());
    const li = ([go, ic, c, name, sub, pm]) => it(go, LIc(ic), c, name, sub, '', pm && !prem);
    const all = (id, l) => `<button class="ddall" data-go="tests" data-id="${id}">${l} →</button>`;
    return { g, html: `<button data-go="home" class="nt${view === 'home' ? ' on' : ''}">${T('Home', 'Bosh sahifa')}</button>`
      + dd('ml', 'Multilevel', C.ml.concat(window.RV && RV.weekly ? [['weekly', 'trophy', '#0b8a5a', T('Mock of the week', 'Hafta mocki'), T('Free full mock + ranking', 'Bepul toʻliq mock + reyting')]] : []).map(li).join(''))
      + (C.live.length ? dd('live', T('Live', 'Jonli'), C.live.map(li).join('')) : '')
      + (window.prepSimple && prepSimple() ? '' : dd('ex', T('Practice', 'Mashq'), C.ex.concat(window.prepTools ? prepTools() : []).map(li).join('')))
      + `<button data-go="plan" class="nt nx${g === 'plan' ? ' on' : ''}">${T('My plan', 'Mening rejam')}</button>`
      + `<button data-go="leaders" class="nt nx${view === 'leaders' ? ' on' : ''}">${T('Ranking', 'Reyting')}</button>`
      + `<button data-go="premium" class="nt npm${g === 'premium' ? ' on' : ''}">${IC.star}Premium</button>` };
  }
  function hubNav(view) {
    const g = (window.SITE === 'prep' ? PG[view] : NG[view]) || '', cv = NV[view] || view, me = window.ME && ME();
    const it = (go, ic, c, name, sub, id, pm) => `<button class="ddi${cv === go && !id ? ' on' : ''}" data-go="${go}"${id ? ` data-id="${id}"` : ''} role="menuitem"><span class="dic" style="--c:${c}">${ic}</span><span><b>${esc(name)}${pm ? '<span class="xb">Premium</span>' : ''}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
    const dd = (key, label, items, cls) => `<div class="dd${cls ? ' ' + cls : ''}"><button type="button" class="ddb${g === key ? ' on' : ''}" aria-haspopup="true" aria-expanded="false">${label}<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="ddm" role="menu">${items}</div></div>`;
    const P = window.SITE === 'prep';
    const tests = (P ? it('level', window.LI ? LI('flag') : '', '#0f2a4a', T('Level test', 'Daraja testi'), T('20 min · where you lose points', '20 daq · qayerda ball yoʻqotyapsiz')) : '') + it('reading', IC.book, '#2f6fd6', 'Reading', T(`${CN('reading')} tests · 5 parts`, `${CN('reading')} ta test · 5 part`))
      + it('listening', IC.head, '#14a39a', 'Listening', T(`${CN('listening')} tests with audio`, `${CN('listening')} ta test · audio bilan`))
      + it('writing', IC.pen, '#e0702e', 'Writing', T(`${CN('writing')} tests · feedback`, `${CN('writing')} ta test · feedback`))
      + (P ? it('learn', IC.chat, '#9b4fc4', T('Speaking practice', 'Speaking mashqlari'), T('Topics, sample answers, words', 'Mavzular, namuna javoblar, soʻzlar')) : it('home', IC.mic, 'var(--blue)', 'Speaking mock', T('70 mocks · real format', '70 ta mock · haqiqiy format'), 'mock'))
      + `<button class="ddall" data-go="tests">${T('All sections', 'Barcha boʻlimlar')} →</button>`;
    const learn = (P ? '' : it('learn', IC.chat, '#9b4fc4', T('Speaking practice', 'Speaking mashqlari'), T('Topics, sample answers', 'Mavzular, namuna javoblar')))
      + it('plan', IC.cal, '#c2410c', T('My study plan', 'Mening rejam'), T('Daily tasks and word cards', 'Kunlik vazifa va soʻz kartalari'))
      + (window.RV && RV.grammar ? it('grammar', IC.gram, '#5b8def', T('Grammar', 'Grammatika'), T(`${CN('grammar')} lessons`, `${CN('grammar')} ta dars`)) : '')
      + (window.RV && RV.articles ? it('articles', IC.news, '#0f8a5f', T('Articles', 'Maqolalar'), '150 · B1–C1') : '')
      + '';
    const avu = me && window.prepAvaUrl ? prepAvaUrl(me) : '', ini = avu ? `<img src="${avu}" alt="">` : me ? esc(me.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()) : ''; /* profile photo: brand/ux.js */
    const hwg = P && (() => { try { return !!store.get('hwg') } catch (e) { return false } })(), meIt = k => prepCats().me.filter(x => x[0] === k).map(h => it(h[0], window.LI ? LI(h[1]) : '', h[2], h[3], h[4])).join('');
    const prof = `<div class="ddh">${me ? `<span class="av">${ini}</span><span><b>${esc(me.name)}</b><small>${T('Student', 'Oʻquvchi')}</small></span>` : `<span class="av">${IC.user}</span><span><b>${T('Guest', 'Mehmon')}</b><small>${T('Log in to save progress', 'Natijalar saqlanishi uchun kiring')}</small></span>`}</div>`
      + it('account', IC.user, 'var(--plum)', me ? T('My profile', 'Mening profilim') : T('Log in', 'Kirish'), me ? T('Points, homework, Telegram', 'Ballar, vazifalar, Telegram') : P ? T('With your phone number', 'Telefon raqam bilan') : T('With your group code', 'Guruh kodi bilan'))
      + (hwg ? meIt('hw') : '')
      + (P && me && window.RV && RV.yutuqlar ? it('yutuqlar', window.LI ? LI('medal') : '', '#7c5cff', T('XP, streak and badges', 'XP, ketma-ket kunlar, nishonlar'), T('Daily quests too', 'Kunlik vazifalar ham shu yerda')) : '')
      + (P ? it('plan', IC.cal, '#c2410c', T('My study plan', 'Mening rejam'), T('Daily tasks and word cards', 'Kunlik vazifa va soʻz kartalari')) : '')
      + (P ? it('premium', IC.star, '#b38f00', 'Premium', T('More tests, full mocks, plan', 'Koʻproq test, mocklar, reja')) : '')
      + (P ? meIt('leaders') + (hwg ? '' : meIt('hw')) : '')
      + (P ? '' : it('leaders', IC.trophy, '#b45309', T('Leaderboard', 'Reyting'), T('Most active this week', 'Haftaning eng faollari')))
      + `<div class="ddl"><span>${IC.globe}${T('Language', 'Til')}</span><button class="lang" id="langB" aria-label="Til / Language">${['uz', 'en'].map(l => `<span data-l="${l}" class="${LANG() === l ? 'on' : ''}">${l.toUpperCase()}</span>`).join('')}</button></div>`
      + (window.admDev && admDev() ? it('teacher', IC.teach, '#6f5f78', T('Admin panel', 'Admin panel'), T('Statistics, payments, results', 'Statistika, toʻlovlar, natijalar')) : '')
      + (window.isU && isU() ? it('hwadm', IC.teach, '#0f7a55', T('Teacher panel', 'Ustoz paneli'), T('My groups and homework', 'Guruhlarim va uyga vazifa')) : '');
    const pbtn = me ? `<span class="av sm">${ini}</span><span class="pn">${esc(me.name.split(' ')[0])}</span>` : `<span class="av sm">${IC.user}</span><span class="pn">${T('Log in', 'Kirish')}</span>`;
    if (P) { const N = prepNav(view, it, dd); return N.html + `<div class="dd ddp"><button type="button" class="ddb pbtn${N.g === 'me' ? ' on' : ''}" aria-haspopup="true" aria-expanded="false" aria-label="${T('Profile', 'Profil')}">${pbtn}<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="ddm" role="menu">${prof}</div></div>` }
    return (window.SITE === 'prep' ? `<button data-go="home" class="nt${view === 'home' ? ' on' : ''}">${T('Home', 'Bosh sahifa')}</button>` : `<button data-go="home" class="nt${g === 'mock' ? ' on' : ''}">Mock</button>`)
      + dd('tests', P ? T('Practice', 'Mashq') : T('Tests', 'Testlar'), tests)
      + dd('learn', T('Learn', 'Oʻrganish'), learn)
      + (window.prepTools ? dd('tools', T('Tools', 'Vositalar'), prepTools().map(([go, ic, c, name, sub]) => it(go, window.LI ? LI(ic) : '', c, name, sub)).join('')) : '')
      + `<button data-go="premium" class="nt npm${g === 'premium' ? ' on' : ''}">${IC.star}Premium</button>`
      + `<button data-go="leaders" class="nt${g === 'leaders' ? ' on' : ''}">${T('Top', 'Reyting')}</button>`
      + `<div class="dd ddp"><button type="button" class="ddb pbtn${g === 'me' ? ' on' : ''}" aria-haspopup="true" aria-expanded="false" aria-label="${T('Profile', 'Profil')}">${pbtn}<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="ddm" role="menu">${prof}</div></div>`;
  }
  /* open/close dropdowns: click to toggle, hover on desktop, Esc / outside click closes */
  const ddClose = ex => document.querySelectorAll('#hdrNav .dd.open').forEach(d => { if (d !== ex) { d.classList.remove('open'); d.querySelector('.ddb').setAttribute('aria-expanded', 'false') } });
  document.addEventListener('click', e => {
    const b = e.target.closest('#hdrNav .ddb');
    if (b) { const d = b.parentElement, o = !d.classList.contains('open'); ddClose(d); d.classList.toggle('open', o); b.setAttribute('aria-expanded', o); return }
    if (!e.target.closest('#hdrNav .ddm .ddl')) ddClose();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ddClose() });
  window.hubNav = hubNav;
  window.hubCards = hubCards; window.hubTabs = hubTabs;

  /* moved from brand/extra.js (2026-12-24), which now loads on demand: icons, .x* styles used on many pages, menu items */
  Object.assign(window.LIP || {}, {
    calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    'audio-lines': '<path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'square-stop': '<rect width="14" height="14" x="5" y="5" rx="2"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  });
  /* ---------- styles ---------- */
  const xst = document.createElement('style');
  xst.textContent = `
.xw{max-width:860px;margin:0 auto}.xw.xwide{max-width:1100px}
.xhd{display:flex;gap:14px;align-items:center;margin-bottom:16px}.xhd h1{margin:0}.xhd .note{margin:4px 0 0;font-size:16px}
.xhi{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;font-size:26px;background:color-mix(in srgb,var(--pt-acc,#3ddc97) 22%,transparent);color:var(--pt-ink,#0f2a4a)}
html[data-pt=dark] .xhi{color:#3ddc97}
.xlv{display:inline-block;padding:3px 12px;border-radius:99px;font-weight:800;color:#fff;background:var(--c);background:color-mix(in srgb,var(--c) 75%,#0f2a4a)}
.xq{font-size:22px;font-weight:700;line-height:1.35;margin:8px 0 6px}
.xtag{display:inline-flex;gap:6px;align-items:center;font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--mut)}
.xrec{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:16px}
.xring{--p:0;width:86px;height:86px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#3ddc97 calc(var(--p)*1%),color-mix(in srgb,var(--mut) 18%,transparent) 0);flex:none}
.xring b{width:70px;height:70px;border-radius:50%;display:grid;place-items:center;background:var(--card,#fff);font-size:24px}
html[data-pt=dark] .xring b{background:#13233a}
.xbig{font-size:54px;font-weight:800;line-height:1}.xbig small{font-size:20px;color:var(--mut);font-weight:700}
.xbar{position:relative;height:12px;border-radius:99px;background:color-mix(in srgb,var(--mut) 16%,transparent);margin:14px 0 22px}
.xbar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#14a39a,#3ddc97)}
.xbar span{position:absolute;top:16px;transform:translateX(-50%);font-size:12px;font-weight:700;color:var(--mut)}
.xbar em{position:absolute;top:-3px;bottom:-3px;width:2px;background:color-mix(in srgb,var(--mut) 55%,transparent)}
.xgrid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}
.xsk{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center}
.xsk .ic{grid-row:span 2;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;color:#fff;background:var(--c);font-size:20px}
.xsk b{font-size:17px}.xin{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}
.xin input[type=number]{width:90px;font-size:20px;font-weight:800;text-align:center}.xin input[type=range]{flex:1;min-width:140px;accent-color:#14a39a}
.xseg{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:3px;gap:2px}.xseg button{min-height:44px;padding:4px 12px;border:0;border-radius:99px;background:none;font-size:13px;font-weight:700}
.xseg button.on{background:var(--pt-ink,#0f2a4a);color:#fff}
html[data-pt=dark] .xseg button.on{background:#3ddc97;color:#0b1625}
.xtl{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));margin-top:14px}
.xtool{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:16px;border:1px solid var(--line);border-radius:18px;background:var(--card,#fff);min-height:0;font-weight:500;width:100%}
html[data-pt=dark] .xtool{background:#13233a}
.xtool .ic{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;color:#fff;background:var(--c);font-size:20px}
.xtool b{display:block;font-size:16px}.xtool small{display:block;color:var(--mut);margin-top:2px;font-size:13px;line-height:1.35}
.xtool .xb{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;font-size:12px;font-weight:800;background:#ffe94d;color:#3a2a00;vertical-align:2px}
.xdemo{display:grid;grid-template-columns:1.2fr 1fr;gap:22px;align-items:center}
.xdemo .qbox{border-radius:18px;padding:18px;background:color-mix(in srgb,#3ddc97 14%,transparent);border:1px dashed color-mix(in srgb,#14a39a 50%,transparent)}
@media (max-width:760px){.xdemo{grid-template-columns:1fr}.xbig{font-size:44px}}

.xsent{font-size:22px;line-height:1.5;font-weight:600;margin:10px 0}
.xtext span{cursor:pointer;border-radius:6px;padding:1px 2px}.xtext span.on{background:color-mix(in srgb,#3ddc97 35%,transparent)}.xtext span.dn{color:#0b7a4f}
.xdiff .ok{color:#0b7a4f;font-weight:700}.xdiff .miss{color:#b45309;text-decoration:underline wavy;font-weight:700}.xdiff .bad{color:#c0392b;text-decoration:line-through}
.xchat{display:flex;flex-direction:column;gap:10px;min-height:240px;max-height:62vh;overflow:auto;padding:6px 2px}
.xmsg{max-width:86%;padding:12px 14px;border-radius:16px;line-height:1.5;font-size:16px;white-space:normal;overflow-wrap:anywhere}
.xmsg.u{align-self:flex-end;background:var(--pt-ink,#0f2a4a);color:#fff;border-bottom-right-radius:4px}
.xmsg.a{align-self:flex-start;background:color-mix(in srgb,var(--mut) 12%,transparent);border-bottom-left-radius:4px}
.xmsg ul{margin:6px 0;padding-left:20px}.xmsg code{background:rgba(0,0,0,.08);padding:1px 5px;border-radius:5px}
.xsend{display:flex;gap:8px;margin-top:10px}.xsend textarea{flex:1;min-height:52px;max-height:160px;resize:vertical}

@media print{header,#tabbar,#psheet,footer,#foot,.ptoast{display:none!important}body{background:#fff!important}.xw{max-width:none}.card{box-shadow:none!important;break-inside:avoid}}
`;
  document.head.appendChild(xst);
  /* 2026-12-12 merge: Level test + My score = "Darajam"; Mistake book + My words = "Takrorlash"; shadowing lives in Speaking */
  const TOOLS = () => [
    ['darajam', 'gauge', '#e5484d', T('My level', 'Darajam'), T('Level test, predicted score, every part, calculator', 'Daraja testi, taxminiy ball, har bir part, kalkulyator')],
    ['mistakes', 'repeat', '#d97706', T('Review', 'Takrorlash'), T('Your mistakes and your words, as cards', 'Xatolaringiz va soʻzlaringiz, kartochkada')],
  ];
  window.prepTools = () => TOOLS();
  /* "Darajam" has ONE owner: RV.score (brand/extra.js). Old routes are aliases; #darajam is not in app.js's start-up list, so it is handled here. */
  ['map', 'predict', 'calc', 'darajam'].forEach(k => { RV[k] = () => go('score') });
  addEventListener('load', () => setTimeout(() => { try { if (/^#(darajam|mylevel)$/.test(location.hash) && __curView() === 'home') go('score') } catch (e) { } }, 0));
})();
