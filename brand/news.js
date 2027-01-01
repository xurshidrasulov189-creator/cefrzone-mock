/* CEFRprep — news and feature tips for every student (free or Premium).
   1) "Tabriklaymiz!" notification slides in from the top with the news/news.json items this device has not seen yet (once, on the home screen).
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
  const student = () => { try { return !!(window.ME && ME()) && !(window.panelOn ? panelOn() : window.isT && isT()) } catch (e) { return false } };
  const prem = () => !!(window.pmIsPrem && pmIsPrem());
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.nwbell{position:relative;order:4}.nwbell[hidden]{display:none!important}
.nwbell i{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:99px;background:var(--red,#d0302f);color:#fff;font:800 12px/18px system-ui,sans-serif;font-style:normal;display:none;box-shadow:0 0 0 2px var(--card,#fff)}
.nwbell.dot i{display:block}.nwbell.dot svg{animation:nwring 1.6s ease 1s 2}
@keyframes nwring{0%,100%{transform:rotate(0)}15%{transform:rotate(14deg)}30%{transform:rotate(-12deg)}45%{transform:rotate(8deg)}60%{transform:rotate(-4deg)}}
body.inexam .nwbell{display:none!important}
.nwbig{width:58px;height:58px;border-radius:18px;display:grid;place-items:center;background:linear-gradient(135deg,#3ddc97,#16a06a);color:#fff;box-shadow:0 10px 24px -10px #16a06a}.nwbig svg{width:30px;height:30px}
.nwx{width:38px;height:38px;min-height:38px!important;padding:0!important;border-radius:99px!important;background:var(--soft,#f1f4f8)!important;border:1px solid var(--line,#e3e8ef)!important;color:var(--ink,#0f2a4a)!important;display:grid;place-items:center;flex:none}.nwx svg{width:18px;height:18px}
.nwl{display:flex;flex-direction:column;gap:8px;margin:14px 0 6px}
.nwr{display:flex;gap:12px;align-items:center;width:100%;height:auto!important;max-height:none!important;flex:none;white-space:normal!important;text-align:left;padding:10px 12px!important;min-height:0!important;border:1px solid var(--line,#e3e8ef)!important;border-radius:16px!important;background:var(--card,#fff)!important;color:inherit!important;font:inherit;box-shadow:none!important;cursor:pointer}div.nwr{cursor:default}button.nwr:hover{border-color:color-mix(in srgb,var(--ink,#0f2a4a) 30%,transparent)!important}.nwa{flex:none;color:var(--mut,#5b6b80);display:grid}.nwa svg{width:20px;height:20px}
.nwr.new{border-color:color-mix(in srgb,#16a06a 45%,transparent)!important;background:color-mix(in srgb,#3ddc97 7%,var(--card,#fff))!important}
.nwi{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--c) 14%,transparent);color:var(--c)}.nwi svg{width:21px;height:21px}
.nwt{flex:1;min-width:0}.nwt b{display:block;font-size:15.5px;line-height:1.3}.nwt small{display:block;color:var(--mut,#5b6b80);font-size:13.5px;line-height:1.4;margin-top:2px}.nwt em{display:block;font-style:normal;color:var(--mut,#5b6b80);font-size:12px;margin-top:3px}
.nwn{display:inline-block;font-size:12px;font-weight:800;padding:1px 8px;border-radius:99px;background:var(--mint-s);color:var(--mint-d);vertical-align:2px}
.nwf{justify-content:flex-start!important;text-align:left!important}

.nwpage{max-width:900px;margin:0 auto}.nwpage h1{display:flex;align-items:center;gap:10px}.nwpage h1 svg{width:28px;height:28px}.nwpage h2{display:flex;align-items:center;gap:8px;margin:26px 0 10px;font-size:20px}.nwpage h2 svg{width:20px;height:20px}
.nwtry{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
@media(max-width:560px){.nwt small{font-size:13px}}
@media(max-width:440px){header .thb{width:36px!important;min-width:36px!important;margin-left:2px}header .nwbell i{top:-3px;right:-3px}}
.nwnote{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px) + var(--tgtop,0px));z-index:90;width:min(460px,calc(100vw - 20px));transform:translate(-50%,calc(-100% - 40px));transition:transform .55s cubic-bezier(.2,1.25,.35,1),opacity .4s;opacity:0;
 border-radius:22px;padding:12px 14px 14px;color:#fff;overflow:hidden;background:linear-gradient(150deg,rgba(15,42,74,.97),rgba(9,26,47,.97));border:1px solid rgba(61,220,151,.28);box-shadow:0 22px 50px -16px rgba(3,12,24,.65),0 0 0 1px rgba(255,255,255,.04) inset;backdrop-filter:blur(14px)}
.nwnote.in{transform:translate(-50%,0);opacity:1}
.nwglow{position:absolute;inset:-40% -20% auto auto;width:260px;height:260px;background:radial-gradient(circle,rgba(61,220,151,.35),transparent 65%);pointer-events:none;animation:nwglow 6s ease-in-out infinite alternate}
@keyframes nwglow{to{transform:translate(-60px,30px)}}
.nwh{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.nwapp{display:flex;align-items:center;gap:6px;font-size:12.5px;color:rgba(255,255,255,.7)}.nwapp b{color:#fff;font-size:13px}.nwapp svg{border-radius:5px}
.nwnote .nwx{width:30px;height:30px;min-height:30px!important;background:rgba(255,255,255,.1)!important;border:0!important;color:#fff!important}.nwnote .nwx svg{width:16px;height:16px}
.nwm{position:relative;display:flex;gap:12px;align-items:center;margin-bottom:10px}
.nwnote .nwbig{width:46px;height:46px;border-radius:14px;flex:none;animation:nwpop .7s cubic-bezier(.2,1.6,.4,1) .35s both}.nwnote .nwbig svg{width:24px;height:24px}
.nwnote.tip .nwbig{background:linear-gradient(135deg,#ffd45c,#f5a300);box-shadow:0 10px 24px -10px #f5a300}
@keyframes nwpop{from{transform:scale(.3) rotate(-25deg);opacity:0}}
.nwc{flex:1;min-width:0}.nwhd{display:block;font-size:17px;line-height:1.25}
.nwsl{position:relative;min-height:62px}.nws{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);animation:nwsl .45s ease both}
@keyframes nwsl{from{opacity:0;transform:translateX(18px)}}
.nwnote .nwi{width:34px;height:34px;border-radius:10px;background:color-mix(in srgb,var(--c) 30%,transparent);color:#fff}.nwnote .nwi svg{width:18px;height:18px}
.nws b{display:block;font-size:14.5px;line-height:1.3}.nws small{display:block;font-size:12.8px;line-height:1.4;color:rgba(255,255,255,.75);margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.nwbars{display:flex;gap:4px;width:120px}.nwbars i{flex:1;height:4px;border-radius:9px;background:rgba(255,255,255,.2);overflow:hidden}.nwbars i b{display:block;height:100%;transform:scaleX(0);transform-origin:0 50%;background:linear-gradient(90deg,#3ddc97,#9b8cff)}.nwbars i.f b{transform:none}.nwbars i.run b{animation:nwbar 4.2s linear forwards}@keyframes nwbar{to{transform:none}}@media(prefers-reduced-motion:reduce){.nwbars i.run b{animation:none;transform:none}}
.nwdots{position:relative;display:flex;gap:10px;align-items:center;justify-content:center;margin:8px 0 0;font-size:12.5px;font-weight:700;color:rgba(255,255,255,.7)}.nwdots button{width:28px;height:28px;min-height:28px!important;padding:0!important;border-radius:99px!important;background:rgba(255,255,255,.1)!important;border:0!important;color:#fff!important;font-size:18px;line-height:1}
.nwbtn{position:relative;display:flex;gap:8px;margin-top:10px}.nwbtn button{flex:1;min-height:40px!important;display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:12px!important;font-weight:800}
.nwbtn svg{width:17px;height:17px}.nwnote .nwgo{background:#3ddc97!important;color:#0b2540!important;border:0!important}.nwnote .nwall{background:rgba(255,255,255,.1)!important;color:#fff!important;border:1px solid rgba(255,255,255,.14)!important}
@media(prefers-reduced-motion:reduce){.nwnote,.nwglow,.nwnote .nwbig,.nws{transition:opacity .2s!important;animation:none!important}}
@media(prefers-reduced-motion:reduce){.nwbell svg{transition:none!important;animation:none!important}}`;
  document.head.appendChild(st);

  /* ---------- news list (fresh from the server, with an offline copy) ---------- */
  let NEWS = get('news_cache', []), loaded = null;
  /* an item with from / to (a sale of one day) is shown only between these moments; an item with `sale` only while the sale is on (premium/premium.js) */
  const saleOn = () => typeof pmSale === 'function' && !!pmSale();
  const live = n => !(n.sale && !saleOn()) && !(n.from && Date.now() < Date.parse(n.from)) && !(n.to && Date.now() >= Date.parse(n.to));
  NEWS = NEWS.filter(live);
  function load() {
    if (!loaded) loaded = fetch('news/news.json', { cache: 'no-cache' })
      .then(r => r.ok ? r.json() : null).then(async j => { if (j && Array.isArray(j.items) && typeof pmCfg === 'function' && j.items.some(n => n.sale && !(Date.now() >= Date.parse(n.to)))) await Promise.race([pmCfg(), new Promise(r => setTimeout(r, 4000))]); if (j && Array.isArray(j.items)) { NEWS = j.items.filter(live); set('news_cache', NEWS) } return NEWS })
      .catch(() => NEWS);
    return loaded;
  }
  window.newsLoad = load;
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
    ['mistakes', 'notebook-pen', '#d97706', 'Review · Mistakes', 'Takrorlash · Xatolar', 'Your wrong answers come back until you fix them.', 'Xatolaringiz tuzatilguncha takrorlash uchun qaytib keladi.'],
    ['today', 'zap', '#16a06a', 'Today\'s 20 minutes', 'Bugungi 20 daqiqa', 'Mistakes, weak part and word cards with one button.', 'Xatolar, zaif part va Lugʻatim kartalari: bitta tugma.'],
    ['score', 'gauge', '#e5484d', 'My level', 'Darajam', 'Predicted score, every exam part and the calculator.', 'Taxminiy ball, har bir part va kalkulyator.'],
    ['words', 'layers', '#16a06a', 'Review · Words', 'Takrorlash · Soʻzlar', 'Every word you save, as daily cards.', 'Saqlagan har bir soʻzingiz, har kungi kartalarda.'],
    ['level', 'flag', '#0f2a4a', 'Level test', 'Daraja testi', '20 minutes, estimated 0–75 score.', '20 daqiqa, taxminiy 0–75 ball.'],
    ['shadow', 'volume-2', '#14a39a', 'Shadowing and dictation', 'Shadowing va diktant', 'Repeat or write model answers sentence by sentence.', 'Namuna javoblarni gapma-gap takrorlang yoki yozing.'],
    ['grammar', 'ruler', '#5b8def', 'Grammar', 'Grammatika', '30 lessons: rule, exercises, use.', '30 ta dars: qoida, mashq, qoʻllash.'],
    ['learn', 'mic', '#9b4fc4', 'Speaking practice', 'Speaking mashqlari', 'Topics, sample answers, words and phrases.', 'Mavzular, namuna javoblar, soʻz va iboralar.'],
    ['articles', 'newspaper', '#0f8a5f', 'Articles', 'Maqolalar', '150 articles B1–C1 with exercises.', '150 ta maqola B1–C1, mashqlar bilan.'],
    ['leaders', 'trophy', '#b45309', 'Leaderboard', 'Reyting', 'Every exercise earns points this week.', 'Har bir mashq haftalik reytingga ball qoʻshadi.'],
    ['plan', 'calendar-days', '#c2410c', 'My study plan', 'Mening rejam', 'A day-by-day plan with Telegram reminders.', 'Kunma-kun reja va Telegram eslatmalar.', 1],
  ];
  window.newsFeat = () => FEAT;
  const ALIAS = { rtest: 'reading', rpart: 'reading', ltest: 'listening', lpart: 'listening', wtest: 'writing', wtask: 'writing', topic: 'learn', vocab: 'learn', cards: 'words', map: 'score', predict: 'score', calc: 'score', gram: 'grammar', article: 'articles', goal: 'plan', month: 'plan', lstrat: 'listening', chk: 'score' };
  function used() {
    const U = get('used', null); if (U) return U;
    const S = {}, has = k => { const v = get(k, null); return v && (Array.isArray(v) ? v.length : Object.keys(v).length) };
    [['mbook', 'mistakes'], ['today', 'today'], ['lvl', 'level'], ['patt', 'score'], ['rdwords', 'words'], ['grDone', 'grammar'], ['arDone', 'articles'], ['rdbest', 'reading'], ['lsbest', 'listening'], ['wrdone', 'writing']].forEach(([k, v]) => { if (has(k)) S[v] = 1 });
    set('used', S); return S;
  }
  function noteUse(v) { v = ALIAS[v] || v; if (!v || v === 'home') return; const U = used(); if (!U[v]) { U[v] = Date.now(); set('used', U) } const C = get('cnt', {}); C[v] = (C[v] || 0) + 1; C['@' + v] = Date.now(); set('cnt', C) }
  const untried = () => { const U = used(), p = prem(); return FEAT.filter(f => !U[f[0]] && (!f[7] || p) && (window.RV && RV[f[0]] || ['learn', 'leaders', 'plan'].includes(f[0]))) };
  const featCard = f => `<button class="xtool nwf" data-go="${f[0]}" style="--c:${f[2]}"><span class="ic">${I(f[1])}</span><span><b>${T(f[3], f[4])}</b><small>${T(f[5], f[6])}</small></span></button>`;

  /* ---------- notification that slides in from the top (news and daily tips) ---------- */
  function hideNote(b) { b = b || $q('#nwNote'); if (!b || b.dataset.out) return; b.dataset.out = 1; clearInterval(b._t); clearInterval(b._w); clearTimeout(b._h); b.classList.remove('in'); setTimeout(() => b.remove(), 450) }
  function note(cfg) { // {kind, head, slides:[{icon,color,t,x,go,goid,act,pm}], all, onDone}
    if ($q('#nwNote') || document.body.classList.contains('inexam')) return;
    const S = cfg.slides, many = S.length > 1, me = window.ME && ME(), first = me && me.name ? esc(String(me.name).trim().split(/\s+/)[0]) : '';
    const b = document.createElement('div'); b.id = 'nwNote'; b.className = 'nwnote ' + (cfg.kind || ''); b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite');
    b.innerHTML = `<div class="nwglow" aria-hidden="true"></div>
      <div class="nwh"><span class="nwapp">${window.prepMark ? prepMark(18) : ''}<b>CEFRprep</b><span>· ${T('now', 'hozir')}</span></span><button class="nwx" type="button" aria-label="${T('Close', 'Yopish')}">${I('x')}</button></div>
      <div class="nwm"><span class="nwbig">${I(cfg.icon || 'party-popper')}</span><div class="nwc"><b class="nwhd">${cfg.head(first)}</b></div></div><div class="nwsl"></div>
      ${many ? `<div class="nwdots"><button type="button" class="nwprev" aria-label="${T('Previous', 'Oldingi')}">‹</button><span class="nwcnt nwbars" role="img" aria-label="">${S.map(() => '<i><b></b></i>').join('')}</span><button type="button" class="nwnext" aria-label="${T('Next', 'Keyingi')}">›</button></div>` : ''}
      <div class="nwbtn"><button class="nwgo pri" type="button">${T('Open', 'Ochish')} ${I('arrow-right')}</button>${cfg.all ? `<button class="nwall" type="button" data-go="news">${I('bell')} ${cfg.all}</button>` : ''}</div>`;
    document.body.appendChild(b);
    let k = 0;
    const show = i => { k = i; const s = S[i], sl = b.querySelector('.nwsl');
      sl.innerHTML = `<div class="nws"><span class="nwi" style="--c:${esc(s.color || '#16a06a')}">${I(s.icon || 'sparkles')}</span><span><b>${esc(s.t)}${s.pm ? ' <span class="xb">Premium</span>' : ''}</b><small>${esc(s.x)}</small></span></div>`;
      const c = b.querySelector('.nwcnt'); if (c) { c.setAttribute('aria-label', (i + 1) + ' / ' + S.length); c.querySelectorAll('i').forEach((x, j) => { x.className = j < i ? 'f' : j === i ? (b._t || !b.isConnected ? 'run' : 'f') : ''; const y = x.firstChild; if (j === i && y) { y.style.animation = 'none'; void y.offsetWidth; y.style.animation = '' } }) } };
    show(0);
    const done = () => { cfg.onDone && cfg.onDone(); hideNote(b) };
    if (many) { b._t = setInterval(() => show((k + 1) % S.length), 4200); show(0) }
    b._h = setTimeout(done, Math.max(16000, Math.min(S.length, 8) * 4200 + 2000));
    // leave quietly (not marked seen) when the student opens a test or another page: the card must never cover a test's timer / Finish / ✕
    b._w = setInterval(() => { const bc = document.body.classList; if (bc.contains('rdx-on') || bc.contains('inexam') || document.querySelector('.rx') || document.querySelector('#psheet.open,#secO,.lask,#mlvl') || cv() !== 'home') hideNote(b) }, 400);
    b.addEventListener('click', e => {
      const d = e.target.closest('.nwprev,.nwnext'); if (d) { clearInterval(b._t); b._t = 0; show((k + (d.classList.contains('nwnext') ? 1 : S.length - 1)) % S.length); return }
      if (e.target.closest('.nwx') || e.target.closest('.nwall')) return done();
      if (e.target.closest('.nwgo')) { const s = S[k]; if (s.act === 'theme') { window.prepToggleTheme && prepToggleTheme() } else if (s.go) go(s.go, s.goid); done() }
    });
    // swipe up to dismiss
    let y0 = null; b.addEventListener('touchstart', e => { y0 = e.touches[0].clientY }, { passive: true });
    b.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy < 0) b.style.transform = `translate(-50%,${dy}px)` }, { passive: true });
    b.addEventListener('touchend', e => { const dy = (e.changedTouches[0].clientY - (y0 ?? 0)); y0 = null; b.style.transform = ''; if (dy < -40) done() });
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('in')));
  }
  function modal(all) {
    /* 2026-12-13: never more than the 3 newest at once (50 at a time was too much); the rest wait on the 🔔 page */
    const items = all.slice(0, 3);
    note({ kind: 'news', icon: 'party-popper', slides: items.map(n => Object.assign({}, L(n), { icon: n.icon, color: n.color, go: n.go, goid: n.goid, act: n.act, pm: n.pm })),
      head: f => items.length === 1 ? T(`Congratulations${f ? ', ' + f : ''}! You have a new feature`, `Tabriklaymiz${f ? ', ' + f : ''}! Sizda yangi imkoniyat bor`)
        : T(`Congratulations${f ? ', ' + f : ''}! ${items.length} new features`, `Tabriklaymiz${f ? ', ' + f : ''}! ${items.length} ta yangi imkoniyat`),
      all: all.length > 1 ? T('All news', 'Hammasi') : '', onDone: () => markSeen(all.map(n => n.id)) });
  }

  /* ---------- one tip a day: a section this student has never opened ---------- */
  // on every visit (once per browser session, at least 20 min apart): a section never opened, else the one this student uses least
  const avail = () => { const p = prem(); return FEAT.filter(f => (!f[7] || p) && (window.RV && RV[f[0]] || ['learn', 'leaders', 'plan'].includes(f[0]))) };
  function tip() {
    if ($q('#nwNote')) return;
    try { const f = +localStorage.getItem('mls_first_at') || 0; if (f && Date.now() - f < 864e5) return } catch (e) { } // first day: let new students follow the 3 steps
    let ss = null; try { ss = sessionStorage.getItem('mls_tip_s') } catch (e) { }
    if (ss || Date.now() - get('tip_at', 0) < 20 * 6e4) return;
    const u = untried(), fresh = u.length > 0, C = get('cnt', {});
    const pool = fresh ? u : avail().sort((a, b) => ((C[a[0]] || 0) - (C[b[0]] || 0)) || ((C['@' + a[0]] || 0) - (C['@' + b[0]] || 0))).slice(0, 4);
    if (!pool.length || (window.popGate && !popGate('tip'))) return;
    const k = get('tip_i', 0) % pool.length, f = pool[k];
    set('tip_at', Date.now()); set('tip_i', k + 1); try { sessionStorage.setItem('mls_tip_s', '1') } catch (e) { }
    const H = fresh ? [n => T(`${n ? n + ', have' : 'Have'} you tried this yet?`, `${n ? n + ', buni' : 'Buni'} sinab koʻrdingizmi?`), n => T(`${n ? n + ', this' : 'This'} could raise your score`, `${n ? n + ', bu' : 'Bu'} ballingizni oshirishi mumkin`), n => T('10 minutes is enough to try it', 'Sinab koʻrish uchun 10 daqiqa yetadi')]
      : [n => T(`${n ? n + ', you' : 'You'} rarely open this`, `${n ? n + ', siz' : 'Siz'} bu boʻlimga kam kirasiz`), n => T('Today, add 10 minutes of this', 'Bugun bunga ham 10 daqiqa ajrating'), n => T(`${n ? n + ', don’t' : 'Don’t'} forget this one`, `${n ? n + ', buni' : 'Buni'} unutmang`)];
    note({ kind: 'tip', icon: fresh ? 'lightbulb' : 'target', slides: [{ icon: f[1], color: f[2], t: T(f[3], f[4]), x: T(f[5], f[6]), go: f[0] }], head: H[get('tip_i', 0) % H.length] });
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
    app.innerHTML = `<div class="nwpage"><h1>${I('megaphone')} ${T('News', 'Yangiliklar')}</h1><p class="note">${T('Every new feature on CEFRprep appears here.', 'CEFRprepdagi har bir yangi imkoniyat shu yerda chiqadi.')}</p><div id="nwBody">${window.skel ? skel(4) : '<p class="note">…</p>'}</div></div>`;
    await load(); if (cv() !== 'news') return;
    const S = new Set(seen()), u = student() ? untried().slice(0, 6) : [];
    $q('#nwBody').innerHTML = (u.length ? `<h2>${I('lightbulb')} ${T('You have not tried these yet', 'Siz hali sinab koʻrmagansiz')}</h2><div class="xtl nwtry">${u.map(featCard).join('')}</div>` : '')
      + `<h2>${I('sparkles')} ${T('What is new', 'Yangi imkoniyatlar')}</h2><div class="nwl">${NEWS.filter(live).slice(0, 30).map(n => row(n, !S.has(n.id))).join('')}</div>`; /* newest 30: older ones describe things that have changed since */
    if (student()) markSeen(NEWS.map(n => n.id));
  };
  document.addEventListener('click', e => { const a = e.target.closest('.nwpage [data-nact="theme"]'); if (a && window.prepToggleTheme) prepToggleTheme() });

  /* (the dashboard "Try these" row was removed 2026-12-13: it repeated the cards right above it; the daily tip and the 🔔 page still suggest unopened sections) */

  /* never on top of another window (password form, finish-test question, offer sheet); wait for it to close */
  const busy = () => !!document.querySelector('#secO,.lask,.lstart,#psheet.open,#mlvl') || document.body.classList.contains('inexam') || document.body.classList.contains('rdx-on');
  function later(fn, ms, n) { setTimeout(() => { if (cv() !== 'home') return; if (busy()) { if (n < 20) later(fn, 3000, n + 1); return } fn() }, ms) }
  function newbie() {
    const has = k => { try { const v = localStorage.getItem('mls_' + k); return v && v !== '{}' && v !== '[]' && v !== 'null' } catch (e) { return false } };
    /* first: when this student signed up on this device (written at sign-up by brand/funnel.js): the first exercise runs before the
       first home visit, so "has results" alone would make him an old student after five minutes */
    try { const s = +localStorage.getItem('mls_first_at') || 0; if (s) return Date.now() - s < 864e5 } catch (e) { }
    if (['lvl', 'patt', 'rdbest', 'lsbest', 'news_seen', 'tip_at'].some(has)) return false;
    let f = 0; try { f = +localStorage.getItem('mls_first_at') || 0; if (!f) { f = Date.now(); localStorage.setItem('mls_first_at', f) } } catch (e) { }
    return Date.now() - f < 864e5;
  }
  /* due news (unseen, last 21 days, nothing shown for 3 days): the welcome screen gives way to it (brand/prep.js popGate) */
  window.newsDue = function () {
    if (!student()) return false;
    try { if (Date.now() - (+localStorage.getItem('mls_pop_news') || 0) < 3 * 864e5) return false } catch (e) { return false }
    const cut = Date.now() - 21 * 864e5; return unseen().some(n => !n.bell && Date.parse(n.date) >= cut);
  };
  /* ---------- watch every page change ---------- */
  let last = '', shown = false;
  function tick() {
    bell(); badge(); if (!loaded && student()) load().then(badge);
    const v = cv(); if (v === last) return; last = v; noteUse(v);
    if (v === 'home' && student()) {
      if (!shown) load().then(() => {
        if (cv() !== 'home' || !student() || document.body.classList.contains('inexam')) return;
        shown = true; badge();
        const cut = Date.now() - 21 * 864e5, u = unseen().filter(n => !n.bell && Date.parse(n.date) >= cut); /* bell: only on the 🔔 page, never in the pop-up */
        /* 2026-12-14: a brand-new student sees no "new features" card and no tip on the first day: for them
           everything is new, and the card only got in the way of the first steps. The news stay on the 🔔 page. */
        if (newbie()) { markSeen(NEWS.map(n => n.id)); badge(); return }
        /* one automatic pop-up per session (brand/prep.js popGate): news at most once per 3 days, else maybe a tip */
        later(() => { if (u.length && window.popGate && popGate('news')) modal(u); else if (!$q('#nwNote') && (!window.popGate || popGate('tip', 1))) tip() }, 2500, 0);
      });
    }
  }
  function boot() {
    if (student()) load().then(badge); /* guests have no bell: news.json (~18 KB gzip) waits until a student or the 🔔 page needs it */
    if (!boot.rt) { boot.rt = 1; window.onRoute(() => tick(), true) }
    /* (2026-12-14) no 1.5 s timer any more: page changes (onRoute above), a re-drawn page (login, sync) and coming back to the tab */
    tick(); let mt = 0; const a = document.getElementById('app');
    if (a) new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(() => { if (!document.hidden) tick() }, 400) }).observe(a, { childList: true });
    addEventListener('storage', e => { if (!e.key || /^mls_(student|news_seen)$/.test(e.key)) tick() });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() });
  }
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
