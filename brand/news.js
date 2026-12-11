/* CEFRprep — news and feature tips for every student (free or Premium).
   1) "Tabriklaymiz!" window: shows news/news.json items this device has not seen yet (once, on the home screen).
   2) 🔔 bell in the header with an unread count → view 'news' (all news + features you have not tried yet).
   3) Feature tips: the site remembers which sections this device has opened; once a day it suggests
      one useful section the student has never opened, and the dashboard shows a "Try these" row.
   To announce a new change: add an item at the TOP of news/news.json (no cache bump needed).
   Uses main-script globals at call time: app, T, esc, go, ME, isT, LANG, RV. */
(function () {
  if ((window.SITE || 'prep') !== 'prep') return;
  const I = n => window.LI ? LI(n) : '';
  const $q = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : 'home' } catch (e) { return 'home' } };
  const get = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const set = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  const L = o => { const l = window.LANG ? LANG() : 'uz'; return (o && (o[l] || o.uz || o.en)) || { t: '', x: '' } };
  const student = () => { try { return !!(window.ME && ME()) && !(window.isT && isT()) } catch (e) { return false } };
  const prem = () => !!(window.pmIsPrem && pmIsPrem());
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);


  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.nwbell{position:relative;order:4}.nwbell[hidden]{display:none!important}
.nwbell i{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:99px;background:#e5484d;color:#fff;font:800 11px/18px system-ui,sans-serif;font-style:normal;display:none;box-shadow:0 0 0 2px var(--card,#fff)}
.nwbell.dot i{display:block}.nwbell.dot svg{animation:nwring 1.6s ease 1s 2}
@keyframes nwring{0%,100%{transform:rotate(0)}15%{transform:rotate(14deg)}30%{transform:rotate(-12deg)}45%{transform:rotate(8deg)}60%{transform:rotate(-4deg)}}
body.inexam .nwbell{display:none!important}
#nwModal{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:16px}
#nwModal .nwb{position:absolute;inset:0;background:rgba(8,19,34,.5);backdrop-filter:blur(3px);opacity:0;transition:opacity .25s}
#nwModal .nwp{position:relative;width:min(560px,100%);max-height:min(86vh,760px);overflow:auto;background:var(--card,#fff);color:var(--ink,#0f2a4a);border-radius:24px;padding:22px clamp(16px,4vw,28px) 18px;box-shadow:0 30px 80px -20px rgba(0,0,0,.5);transform:translateY(18px) scale(.97);opacity:0;transition:.3s cubic-bezier(.2,1.2,.4,1)}
#nwModal.open .nwb{opacity:1}#nwModal.open .nwp{transform:none;opacity:1}
.nwtop{display:flex;justify-content:space-between;align-items:flex-start}
.nwbig{width:58px;height:58px;border-radius:18px;display:grid;place-items:center;background:linear-gradient(135deg,#3ddc97,#16a06a);color:#fff;box-shadow:0 10px 24px -10px #16a06a}.nwbig svg{width:30px;height:30px}
.nwx{width:38px;height:38px;min-height:38px!important;padding:0!important;border-radius:99px!important;background:var(--soft,#f1f4f8)!important;border:1px solid var(--line,#e3e8ef)!important;color:var(--ink,#0f2a4a)!important;display:grid;place-items:center;flex:none}.nwx svg{width:18px;height:18px}
#nwModal h2{margin:14px 0 6px;font-size:clamp(20px,4.6vw,25px);line-height:1.25}
.nwl{display:flex;flex-direction:column;gap:8px;margin:14px 0 6px}
.nwr{display:flex;gap:12px;align-items:center;width:100%;height:auto!important;max-height:none!important;flex:none;white-space:normal!important;text-align:left;padding:10px 12px!important;min-height:0!important;border:1px solid var(--line,#e3e8ef)!important;border-radius:16px!important;background:var(--card,#fff)!important;color:inherit!important;font:inherit;box-shadow:none!important;cursor:pointer}div.nwr{cursor:default}button.nwr:hover{border-color:color-mix(in srgb,var(--ink,#0f2a4a) 30%,transparent)!important}.nwa{flex:none;color:var(--mut,#5b6b80);display:grid}.nwa svg{width:20px;height:20px}
.nwr.new{border-color:color-mix(in srgb,#16a06a 45%,transparent)!important;background:color-mix(in srgb,#3ddc97 7%,var(--card,#fff))!important}
.nwi{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--c) 14%,transparent);color:var(--c)}.nwi svg{width:21px;height:21px}
.nwt{flex:1;min-width:0}.nwt b{display:block;font-size:15.5px;line-height:1.3}.nwt small{display:block;color:var(--mut,#5b6b80);font-size:13.5px;line-height:1.4;margin-top:2px}.nwt em{display:block;font-style:normal;color:var(--mut,#5b6b80);font-size:12px;margin-top:3px;opacity:.8}
.nwn{display:inline-block;font-size:11px;font-weight:800;padding:1px 7px;border-radius:99px;background:#16a06a;color:#fff;vertical-align:2px}
#nwModal .nwp{display:flex;flex-direction:column}#nwModal .nwl{overflow:auto;min-height:0;flex:1 1 auto;margin-right:-6px;padding-right:6px}#nwModal .nwt em{display:none}
.nwf{justify-content:flex-start!important;text-align:left!important}#nwTry .xtl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}@media(max-width:760px){#nwTry .xtl{grid-template-columns:1fr}}
.nwft{justify-content:flex-end;margin-top:14px;gap:8px}
.nwtip{gap:10px;max-width:min(560px,calc(100vw - 20px));padding-right:10px}.nwtip .nwx{width:32px;height:32px;min-height:32px!important}.nwtip .sm{flex:none}
.nwpage{max-width:900px;margin:0 auto}.nwpage h1{display:flex;align-items:center;gap:10px}.nwpage h1 svg{width:28px;height:28px}.nwpage h2{display:flex;align-items:center;gap:8px;margin:26px 0 10px;font-size:20px}.nwpage h2 svg{width:20px;height:20px}
.nwtry{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
@media(max-width:560px){.nwtip small{display:none}.nwt small{font-size:13px}}
@media(max-width:440px){header .thb{width:36px!important;min-width:36px!important;margin-left:2px}header .nwbell i{top:-3px;right:-3px}}
@media(prefers-reduced-motion:reduce){#nwModal .nwp,#nwModal .nwb,.nwbell svg{transition:none!important;animation:none!important}}`;
  document.head.appendChild(st);

  /* ---------- news list (fresh from the server, with an offline copy) ---------- */
  let NEWS = get('news_cache', []), loaded = null;
  function load() {
    if (!loaded) loaded = fetch('news/news.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' })
      .then(r => r.ok ? r.json() : null).then(j => { if (j && Array.isArray(j.items)) { NEWS = j.items; set('news_cache', NEWS) } return NEWS })
      .catch(() => NEWS);
    return loaded;
  }
  const seen = () => get('news_seen', []);
  const unseen = () => { const S = new Set(seen()); return NEWS.filter(n => !S.has(n.id)) };
  const markSeen = ids => { const S = new Set(seen()); ids.forEach(i => S.add(i)); set('news_seen', [...S].slice(-500)); badge() };
  const dt = d => { const [y, m, dd] = String(d || '').split('-').map(Number); if (!y) return ''; const l = window.LANG ? LANG() : 'uz';
    const M = l === 'ru' ? ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'] : l === 'uz' ? ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return l === 'uz' ? `${dd}-${M[m - 1]}` : `${dd} ${M[m - 1]}` };
  const openBtn = (n, cls) => n.act === 'theme' ? `<button class="${cls || ''}" data-nact="theme">${T('Try it', 'Sinab koʻrish')}</button>`
    : n.go ? `<button class="${cls || ''}" data-go="${esc(n.go)}"${n.goid ? ` data-id="${esc(n.goid)}"` : ''} data-nclose="1">${T('Open', 'Ochish')} →</button>` : '';
  const row = (n, isNew) => { const o = L(n), tag = n.act || n.go ? 'button' : 'div', at = n.act ? ` data-nact="${esc(n.act)}"` : n.go ? ` data-go="${esc(n.go)}"${n.goid ? ` data-id="${esc(n.goid)}"` : ''} data-nclose="1"` : '';
    return `<${tag} class="nwr${isNew ? ' new' : ''}"${tag === 'button' ? ' type="button"' : ''}${at}><span class="nwi" style="--c:${esc(n.color || '#16a06a')}">${I(n.icon || 'sparkles')}</span><span class="nwt"><b>${esc(o.t)}${n.pm ? ' <span class="xb">Premium</span>' : ''}${isNew ? ` <span class="nwn">${T('New', 'Yangi')}</span>` : ''}</b><small>${esc(o.x)}</small><em>${dt(n.date)}</em></span>${tag === 'button' ? `<span class="nwa">${I('chevron-right')}</span>` : ''}</${tag}>` };

  /* ---------- features: which sections this device has opened ---------- */
  const FEAT = [ // most useful first; [view, icon, colour, en, uz, en text, uz text, premium]
    ['mistakes', 'notebook-pen', '#d97706', 'Mistake book', 'Xato daftari', 'Your wrong answers come back until you fix them.', 'Xatolaringiz tuzatilguncha takrorlash uchun qaytib keladi.'],
    ['today', 'zap', '#16a06a', 'Today\'s 20 minutes', 'Bugungi 20 daqiqa', 'Mistakes, weak part and words with one button.', 'Xatolar, zaif part va soʻzlar: bitta tugma.'],
    ['map', 'map', '#e5484d', 'Level map', 'Daraja xaritasi', 'See where you lose the most points.', 'Eng koʻp ball qayerda ketayotganini koʻring.'],
    ['level', 'flag', '#0f2a4a', 'Level test', 'Daraja testi', '20 minutes, estimated 0–75 score.', '20 daqiqa, taxminiy 0–75 ball.'],
    ['predict', 'trending-up', '#0f8a5f', 'Score prediction', 'Ball prognozi', 'Your likely exam score from your results.', 'Natijalaringizdan taxminiy imtihon bali.'],
    ['shadow', 'volume-2', '#14a39a', 'Shadowing and dictation', 'Shadowing va diktant', 'Repeat or write model answers sentence by sentence.', 'Namuna javoblarni gapma-gap takrorlang yoki yozing.'],
    ['grammar', 'ruler', '#5b8def', 'Grammar', 'Grammatika', '30 lessons: rule, exercises, use.', '30 ta dars: qoida, mashq, qoʻllash.'],
    ['learn', 'mic', '#9b4fc4', 'Speaking practice', 'Speaking mashqlari', 'Topics, sample answers, words and phrases.', 'Mavzular, namuna javoblar, soʻz va iboralar.'],
    ['podcasts', 'podcast', '#d6336c', 'Podcasts', 'Podcastlar', 'BBC episodes with Uzbek word lists.', 'BBC epizodlari, oʻzbekcha soʻzlar bilan.'],
    ['articles', 'newspaper', '#0f8a5f', 'Articles', 'Maqolalar', '150 articles B1–C1 with exercises.', '150 ta maqola B1–C1, mashqlar bilan.'],
    ['leaders', 'trophy', '#b45309', 'Leaderboard', 'Reyting', 'Every exercise earns points this week.', 'Har bir mashq haftalik reytingga ball qoʻshadi.'],
    ['calc', 'target', '#2f6fd6', 'Score calculator', 'Ball kalkulyatori', '0–75 points to B1, B2, C1.', '0–75 ball → B1, B2, C1.'],
    ['tutor', 'message-circle', '#7c3aed', 'AI tutor', 'AI tutor', 'Ask anything about English and the exam.', 'Ingliz tili va imtihon haqida istalgan savol.', 1],
    ['plan', 'calendar-days', '#c2410c', 'My study plan', 'Mening rejam', 'A day-by-day plan with Telegram reminders.', 'Kunma-kun reja va Telegram eslatmalar.', 1],
  ];
  window.newsFeat = () => FEAT;
  const ALIAS = { rtest: 'reading', rpart: 'reading', ltest: 'listening', lpart: 'listening', wtest: 'writing', wtask: 'writing', topic: 'learn', vocab: 'learn', cards: 'learn', gram: 'grammar', article: 'articles', pod: 'podcasts', goal: 'plan', month: 'plan' };
  function used() {
    const U = get('used', null); if (U) return U;
    const S = {}, has = k => { const v = get(k, null); return v && (Array.isArray(v) ? v.length : Object.keys(v).length) };
    [['mbook', 'mistakes'], ['today', 'today'], ['lvl', 'level'], ['patt', 'map'], ['grDone', 'grammar'], ['arDone', 'articles'], ['pcdone', 'podcasts'], ['rdbest', 'reading'], ['lsbest', 'listening'], ['wrdone', 'writing']].forEach(([k, v]) => { if (has(k)) S[v] = 1 });
    set('used', S); return S;
  }
  function note(v) { v = ALIAS[v] || v; if (!v || v === 'home') return; const U = used(); if (!U[v]) { U[v] = Date.now(); set('used', U) } }
  const untried = () => { const U = used(), p = prem(); return FEAT.filter(f => !U[f[0]] && (!f[7] || p) && (window.RV && RV[f[0]] || ['learn', 'leaders', 'plan'].includes(f[0]))) };
  const featCard = f => `<button class="xtool nwf" data-go="${f[0]}" style="--c:${f[2]}"><span class="ic">${I(f[1])}</span><span><b>${T(f[3], f[4])}</b><small>${T(f[5], f[6])}</small></span></button>`;

  /* ---------- the "Congratulations" window ---------- */
  function closeModal(m) { m = m || $q('#nwModal'); if (!m) return; m.classList.remove('open'); setTimeout(() => m.remove(), 250); document.removeEventListener('keydown', esc_) }
  function esc_(e) { if (e.key === 'Escape') closeModal() }
  function modal(items) {
    if (!items.length || $q('#nwModal')) return;
    const one = items.length === 1, o = one ? L(items[0]) : null;
    const head = one ? T(`Congratulations! You now have ${o.t}.`, `Tabriklaymiz! Sizda endi «${o.t}» imkoniyati bor.`)
      : T(`Congratulations! You have ${items.length} new features.`, `Tabriklaymiz! Sizda ${items.length} ta yangi imkoniyat bor.`);
    const m = document.createElement('div'); m.id = 'nwModal';
    m.innerHTML = `<div class="nwb" data-nclose="1"></div><div class="nwp" role="dialog" aria-modal="true" aria-labelledby="nwH">
      <div class="nwtop"><span class="nwbig">${I('party-popper')}</span><button class="nwx" data-nclose="1" aria-label="${T('Close', 'Yopish')}">${I('x')}</button></div>
      <h2 id="nwH">${esc(head)}</h2><p class="note">${one ? esc(o.x) : T('Here is what is new on CEFRprep. Free and Premium students both get these.', 'CEFRprep’da yangi narsalar. Ular bepul va Premium oʻquvchilar uchun.')}</p>
      ${one ? '' : `<div class="nwl">${items.map(n => row(n)).join('')}</div>`}
      <div class="row nwft">${one ? openBtn(items[0], 'pri') : `<button data-go="news" data-nclose="1">${I('bell')} ${T('All news', 'Barcha yangiliklar')}</button>`}<button class="${one ? '' : 'pri'}" data-nclose="1">${T('Got it', 'Tushunarli')}</button></div></div>`;
    document.body.appendChild(m);
    markSeen(items.map(n => n.id));
    m.addEventListener('click', e => {
      const a = e.target.closest('[data-nact]'); if (a && a.dataset.nact === 'theme' && window.prepToggleTheme) { prepToggleTheme(); return }
      if (e.target.closest('[data-nclose]')) closeModal(m);
    });
    document.addEventListener('keydown', esc_);
    requestAnimationFrame(() => m.classList.add('open'));
    const f = m.querySelector('.nwft .pri'); f && f.focus({ preventScroll: true });
  }

  /* ---------- one tip a day: a section this student has never opened ---------- */
  function tip() {
    if (get('tip_day', 0) === DAY() || $q('#nwModal') || $q('.nwtip')) return;
    const u = untried(); if (!u.length) return;
    const k = get('tip_i', 0) % u.length, f = u[k];
    set('tip_day', DAY()); set('tip_i', k + 1);
    const t = document.createElement('div'); t.className = 'ptoast nwtip'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="pti" style="background:color-mix(in srgb,${f[2]} 14%,transparent);color:${f[2]}">${I(f[1])}</span><span><b>${T('Have you tried it?', 'Sinab koʻrdingizmi?')} ${T(f[3], f[4])}</b><small>${T(f[5], f[6])}</small></span><button class="sm pri" data-go="${f[0]}">${T('Open', 'Ochish')}</button><button class="nwx" aria-label="${T('Close', 'Yopish')}">${I('x')}</button>`;
    document.body.appendChild(t);
    const bye = () => { t.classList.add('out'); setTimeout(() => t.remove(), 500) };
    t.addEventListener('click', e => { if (e.target.closest('button')) bye() });
    setTimeout(bye, 12000);
  }

  /* ---------- header bell ---------- */
  function badge() {
    const b = $q('#nwBell'); if (!b) return;
    const n = student() ? unseen().length : 0;
    b.hidden = !student();
    b.querySelector('i').textContent = n > 9 ? '9+' : n || '';
    b.classList.toggle('dot', n > 0);
  }
  function bell() {
    const h = $q('header'); if (!h || $q('#nwBell')) return;
    const b = document.createElement('button'); b.id = 'nwBell'; b.type = 'button'; b.className = 'thb nwbell'; b.dataset.go = 'news';
    b.title = T('News', 'Yangiliklar'); b.setAttribute('aria-label', b.title); b.innerHTML = I('bell') + '<i></i>'; b.hidden = true;
    h.appendChild(b); badge();
  }

  /* ---------- the News page ---------- */
  window.RV = window.RV || {};
  RV.news = async function () {
    app.innerHTML = `<div class="nwpage"><h1>${I('megaphone')} ${T('News', 'Yangiliklar')}</h1><p class="note">${T('Every new feature on CEFRprep appears here.', 'CEFRprep’dagi har bir yangi imkoniyat shu yerda chiqadi.')}</p><div id="nwBody"><p class="note">…</p></div></div>`;
    await load(); if (cv() !== 'news') return;
    const S = new Set(seen()), u = student() ? untried().slice(0, 6) : [];
    $q('#nwBody').innerHTML = (u.length ? `<h2>${I('lightbulb')} ${T('You have not tried these yet', 'Siz hali sinab koʻrmagansiz')}</h2><div class="xtl nwtry">${u.map(featCard).join('')}</div>` : '')
      + `<h2>${I('sparkles')} ${T('What is new', 'Yangi imkoniyatlar')}</h2><div class="nwl">${NEWS.map(n => row(n, !S.has(n.id))).join('')}</div>`;
    if (student()) markSeen(NEWS.map(n => n.id));
  };
  document.addEventListener('click', e => { const a = e.target.closest('.nwpage [data-nact="theme"]'); if (a && window.prepToggleTheme) prepToggleTheme() });

  /* ---------- dashboard row: three sections you have not opened ---------- */
  function dashRow() {
    if (cv() !== 'home' || !student() || $q('#nwTry')) return;
    const u = untried().slice(0, 3), g = $q('.pdg'); if (!u.length || !g) return;
    g.insertAdjacentHTML('afterend', `<section class="hub hgrp" id="nwTry"><div class="hh"><div><h2><span class="hgi">${I('lightbulb')}</span>${T('Try these', 'Buni sinab koʻring')}</h2><p>${T('Useful sections you have not opened yet.', 'Siz hali ochmagan foydali boʻlimlar.')}</p></div></div><div class="xtl">${u.map(featCard).join('')}</div></section>`);
  }

  /* ---------- watch every page change ---------- */
  let last = '', shown = false;
  function tick() {
    bell(); badge(); dashRow();
    const v = cv(); if (v === last) return; last = v; note(v);
    if (v === 'home' && student()) {
      if (!shown) load().then(() => {
        if (cv() !== 'home' || !student() || document.body.classList.contains('inexam')) return;
        shown = true; badge();
        const cut = Date.now() - 21 * 864e5, u = unseen().filter(n => Date.parse(n.date) >= cut);
        if (u.length) setTimeout(() => modal(u), 900); else setTimeout(tip, 1500);
      });
    }
  }
  function boot() {
    load().then(badge);
    if (typeof window.go === 'function' && !window.go.__nw) { const o = window.go; window.go = function () { const r = o.apply(this, arguments); setTimeout(tick, 0); return r }; window.go.__nw = 1 }
    tick(); setInterval(tick, 1500);
  }
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
