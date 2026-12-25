/* CEFRprep "press this, this happens" (2026-12-26, Islamov: a new visitor must see the whole platform from zero, one tap at a time,
   invited, never forced). Prep site only. Switches in brand/funnel.js: PREP_FIX.tour, PREP_FIX.path, PREP_FIX.focus.
   1. #tur   the tap-through demo, open to guests: 6 small sample screens, one thing to press on each. No server call; every sample is
             marked "Namuna". Opened from the landing, from the result of the 1-minute exercise and from Yordam.
   2. path   a new student's card on the home page (#tyCard, in front of #pdNext, which it hides) and a bar on the pages (#tyBar):
             7 stops on the real pages, each can be skipped, the whole path can be closed. State: mls_yol {sid, at, d:{stop: 1 done | 2 skipped}, end}.
   3. focus  a guest's first screen and the 1-minute exercise without the bottom menu (it comes back on scrolling).
   Events: f_tur_open, f_tur_1..6, f_tur_end, f_tur_skip, f_yol_1..7, f_yol_end, f_yol_skip, f_yol_close. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = n => window.LI ? LI(n) : '', FX = k => !!(window.PREP_FIX && PREP_FIX[k]);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const G = (k, d) => store.get(k, d), S = (k, v) => store.set(k, v), ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
  const $ = s => document.querySelector(s);

  /* ================= 1. the demo ================= */
  const P = (cls, x) => `<button type="button" class="typ ${cls}" data-hit>${x}</button>`;
  const STOPS = () => [
    { sk: 'Reading', h: T('Press the word you do not know', 'Bilmagan soʻzingizni bosing'),
      a: `<p lang="en">The flight was ${P('w', 'delayed')} because of heavy snow.</p>`,
      b: `<p lang="en">The flight was <mark>delayed</mark> because of heavy snow.</p><p class="tyr">${I('languages')}<span><b lang="en">delayed</b> ${T('= put off to a later time', '= kechiktirilgan')}</span></p>`,
      r: T('Its meaning opens in the text. No dictionary needed.', 'Maʼnosi matnning oʻzida chiqadi. Lugʻat qidirmaysiz.') },
    { sk: T('Mistakes', 'Xatolar'), h: T('Press the lamp to see why', 'Nega xatoligini bilish uchun chiroqni bosing'),
      a: `<p lang="en">She is interested <s>on</s> <b class="tyk">in</b> music.</p>${P('l', I('lightbulb') + T('Why?', 'Nega?'))}`,
      b: `<p lang="en">She is interested <s>on</s> <b class="tyk">in</b> music.</p><p class="tyr">${I('lightbulb')}<span>${T('After “interested” we always use “in”: interested in music.', '«Interested» dan keyin doim «in» keladi: interested in music, yaʼni musiqaga qiziqadi.')}</span></p>`,
      r: T('Every wrong answer is explained this simply. It is asked again a few days later.', 'Har bir xato shunday oddiy tushuntiriladi va bir necha kundan keyin qayta soʻraladi.') },
    { sk: 'Listening', h: T('Press play and listen', 'Bosing va tinglang'), au: 1,
      a: `${P('p', I('circle-play') + T('Listen · 2 seconds', 'Tinglash · 2 soniya'))}<p class="note">${T('Real test 1, question 1', '1-test, 1-savol')}</p>`,
      b: `<p>${T('Which answer fits?', 'Qaysi javob mos?')}</p><ul class="tyo"><li class="ok">${I('check')}<span lang="en">Two or three times a year.</span></li><li><span lang="en">I moved here last month.</span></li></ul><p class="tyr">${I('headphones')}<span><i lang="en">“How often do you go to the movies?”</i> ${T('asks how often.', 'savoli qanchalik tez-tez ekanini soʻrayapti.')}</span></p>`,
      r: T('After the test you see the text of the recording and the exact place of the answer.', 'Testdan keyin yozuv matni va javob aytilgan aniq joy koʻrsatiladi.') },
    { sk: 'Writing', h: T('Press "Check"', '«Tekshirish»ni bosing'),
      a: `<p lang="en" class="tyw">I am agree that people should to read more.</p>${P('g', T('Check', 'Tekshirish'))}`,
      b: `<p lang="en" class="tyw">I <s>am agree</s> <b class="tyk">agree</b> that people should <s>to read</s> <b class="tyk">read</b> more.</p><p class="tyr">${I('pen-line')}<span>${T('2 mistakes, each with a reason, a score and a better version.', '2 ta xato: har birining sababi, ball va yaxshilangan variant bilan.')}</span></p>`,
      r: T('Your own email or essay is checked the same way.', 'Oʻzingiz yozgan xat yoki esse ham shunday tekshiriladi.') },
    { sk: 'Speaking', h: T('Press to see a strong answer', 'Kuchli javobni koʻrish uchun bosing'),
      a: `<p lang="en">Do you like your hometown?</p><p class="note">${T('Most students say: “Yes, I like it.”', 'Koʻpchilik shunday deydi: “Yes, I like it.”')}</p>${P('l', I('mic') + T('Stronger answer', 'Kuchliroq javob'))}`,
      b: `<p lang="en">Do you like your hometown?</p><p class="tyr">${I('mic')}<span lang="en">“Yes, <mark>mainly because</mark> it is quiet. <mark>For example</mark>, I can walk everywhere.”</span></p>`,
      r: T('Every topic has questions, sample answers and phrases like these.', 'Har bir mavzuda savollar, namuna javoblar va shunday iboralar bor.') },
    { sk: T('My level', 'Darajam'), h: T('Press the weakest part', 'Eng zaif partni bosing'),
      a: `<div class="tyb"><span>Part 1</span><i><b style="width:88%"></b></i><em>88%</em></div><div class="tyb"><span>Part 2</span><i><b style="width:72%"></b></i><em>72%</em></div>${P('m', '<span class="tyb lo"><span>Part 3</span><i><b style="width:34%"></b></i><em>34%</em></span>')}`,
      b: `<p class="tyr">${I('zap')}<span><b>${T('Today: Part 3, about 9 minutes', 'Bugun: Part 3, taxminan 9 daqiqa')}</b><br>${T('Then your old mistakes and 5 words.', 'Keyin eski xatolaringiz va 5 ta soʻz.')}</span></p>`,
      r: T('Every day the site itself tells you what to do. You only press "Start".', 'Har kuni nima qilishni sayt oʻzi aytadi. Siz faqat «Boshlash»ni bosasiz.') },
  ];
  let au = null; let auT = 0; const hush = () => { clearTimeout(auT); if (au) { au.onended = au.onerror = null; try { au.pause() } catch (e) { } } };
  RV.tur = function () {
    const Q = STOPS(), N = Q.length; let i = 0, on = false, at = 0;
    const fast = () => Date.now() - at < 300;
    const out = k => { hush(); ev('tur_' + k); if (ME()) return go('home'); go(G('onb', null) ? 'account' : 'welcome') };
    ev('tur_open');
    const draw = () => {
      if (cv() !== 'tur') return; at = Date.now();
      if (i >= N) {
        app.innerHTML = `<div class="uob ty"><div class="card tyc tyend"><span class="tyi">${I('flag')}</span><h1>${T('That is the whole platform', 'Platforma shu, xolos')}</h1>
          <p class="sub">${T('Reading, Listening, Writing and Speaking, your mistakes and one clear step a day.', 'Reading, Listening, Writing, Speaking, xatolaringiz va har kuni bitta aniq qadam.')}</p>
          <button type="button" class="pri big ugo" id="tyGo">${ME() ? T('Continue', 'Davom etish') : T('Now try it yourself', 'Endi oʻzim sinayman')} ${I('arrow-right')}</button>${ME() ? '' : `<p class="note">${T('Free, no card needed.', 'Bepul, karta kerak emas.')}</p>`}</div></div>`;
        $('#tyGo').onclick = () => { if (!fast()) out('end') }; return scrollTo(0, 0);
      }
      const s = Q[i];
      app.innerHTML = `<div class="uob ty"><div class="uobh"><b>${T('How it works', 'Qanday ishlaydi')}</b><span class="note">${i + 1} / ${N}</span></div><div class="uprog">${Q.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
        <h1 class="tyh">${on ? I('circle-check') : I('hand')}<span>${on ? s.r : s.h}</span></h1>
        <div class="card tyc${on ? ' on' : ''}"><div class="tys"><b>${s.sk}</b><span>${T('Sample', 'Namuna')}</span></div><div class="tyx"${on ? ' role="status"' : ''}>${on ? s.b : s.a}</div></div>
        ${on ? `<button type="button" class="pri big ugo" id="tyN">${i === N - 1 ? T('Finish', 'Tugatish') : T('Next', 'Keyingisi')} ${I('arrow-right')}</button>` : ''}
        <p class="note tyskip">${i && !on ? `<a href="#" id="tyB">${T('Back', 'Orqaga')}</a>` : ''}${on ? '' : `<a href="#" id="tyJ">${T('Next without pressing', 'Bosmasdan keyingisi')}</a>`}<a href="#" id="tyS">${T('Leave the tour', 'Chiqish')}</a></p></div>`;
      const next = () => { hush(); i++; on = false; draw(); scrollTo(0, 0) };
      const hit = app.querySelector('[data-hit]'); if (hit) hit.onclick = () => {
        if (fast()) return;
        const show = () => { if (cv() !== 'tur' || on) return; on = true; ev('tur_' + (i + 1)); draw(); const n = $('#tyN'); if (n) n.focus({ preventScroll: true }) };
        if (!s.au) return show();
        const k = i, ok = () => { if (i === k) show() }; hit.disabled = true;
        au = new Audio('media/tur1.mp3?v=1'); au.onended = ok; au.onerror = ok; const p = au.play(); if (p && p.catch) p.catch(ok); auT = setTimeout(ok, 6000);
      };
      const n = $('#tyN'), b = $('#tyB'), j = $('#tyJ'), x = $('#tyS');
      if (n) n.onclick = () => { if (!fast()) next() };
      if (j) j.onclick = e => { e.preventDefault(); if (!fast()) next() };
      if (b) b.onclick = e => { e.preventDefault(); if (fast()) return; hush(); i--; on = false; draw() };
      x.onclick = e => { e.preventDefault(); out('skip') };
    };
    draw(); scrollTo(0, 0);
  };
  window.uxTour = t => FX('tour') ? `<a href="#" data-go="tur">${t || T('See how it works · 1 minute', 'Qanday ishlashini koʻrish · 1 daqiqa')}</a>` : '';

  /* ================= 2. the path ================= */
  const has = k => { const o = G(k, null); return !!(o && typeof o === 'object' && Object.keys(o).length) };
  const seen = {}; /* views really opened since the page was loaded */
  /* the first 3 gaps of the first practice are checked and the student chose "Keyinroq": that is a first exercise done */
  const waits = () => window.prepResume && prepResume() || window.prepCont && prepCont() || null;
  const half = () => { const r = waits(); return !!r && +((r.c || r.x || {}).half) === 2 };
  const PATH = () => [
    { k: 'read', ic: 'book-open', t: T('Your first exercise', 'Birinchi mashq'), x: T('3 gaps, 2 minutes. You see your score at once.', '3 ta boʻshliq, 2 daqiqa. Ball darhol chiqadi.'), go: 'first', ok: () => has('rdbest') || has('patt') || half() },
    { k: 'why', ic: 'repeat', t: T('Mistake book', 'Xato daftari'), x: T('Your wrong answers are here, each with a reason in Uzbek. 1 minute.', 'Notoʻgʻri javoblaringiz shu yerda, sababi oʻzbekcha yozilgan. 1 daqiqa.'), go: 'mistakes', see: 'mistakes', tip: T('Your wrong answers collect here and come back until you get them right.', 'Xatolaringiz shu yerga yigʻiladi va toʻgʻri topguningizcha qayta soʻraladi.') },
    { k: 'wr', ic: 'pen-line', t: T('How Writing is checked', 'Writing qanday tekshiriladi'), x: T('A ready sample: score, mistakes and a better version. 1 minute.', 'Tayyor namuna: ball, xatolar va yaxshilangan variant. 1 daqiqa.'), go: 'wsample', see: 'wsample', tip: T('Scroll down: the score, every mistake with a reason, then a better version.', 'Pastga tushing: ball, har bir xato sababi bilan, keyin yaxshilangan variant.') },
    { k: 'li', ic: 'headphones', t: T('One Listening part', 'Bitta Listening mashqi'), x: T('8 short sentences, about 5 minutes. Headphones help.', '8 ta qisqa gap, taxminan 5 daqiqa. Quloqchin boʻlsa yaxshi.'), go: 'ltest', id: '1|part|1', ok: () => has('lsbest') },
    { k: 'sp', ic: 'mic', t: T('A Speaking topic', 'Speaking mavzusi'), x: T('Choose a topic: questions, sample answers and phrases open.', 'Mavzu tanlaysiz: savollar, namuna javoblar va iboralar ochiladi.'), go: 'learn', see: 'topic', tip: T('Press any topic you like. Start with "Family".', 'Yoqqan mavzuni bosing. Masalan, «Oila»dan boshlang.'), hit: '#app [data-go="topic"]' },
    { k: 'td', ic: 'zap', t: T('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), x: T('Your place for every day: 3 short steps are ready.', 'Har kuni kiradigan joyingiz: 3 ta qisqa qadam tayyor turadi.'), go: 'today', see: 'today', tip: T('Do the steps in order. You can stop and come back.', 'Qadamlarni tartib bilan bajaring. Toʻxtab, keyin qaytsangiz ham boʻladi.') },
    { k: 'lv', ic: 'gauge', t: T('Find your level', 'Darajangizni biling'), x: T('20 minutes. You get an estimated score out of 75.', '20 daqiqa. 75 dan taxminiy ballingiz chiqadi.'), go: 'level', ok: () => !!G('lvl', null) },
  ];
  function state() {
    const m = ME(); if (!m || !FX('path') || (window.isT && isT())) return null;
    if (G('hwg', null)) return null; /* centre-group students: homework leads them */
    let y = G('yol', null); if (y && y.sid !== m.sid) y = null;
    if (!y) { /* who gets it: an account opened on this device (brand/funnel.js stDone). An old student on a new phone has his results
                 only on the server, so an empty phone alone says nothing. */
      const f = +G('yolnew', 0) || 0; if (!f || Date.now() - f > 7 * 864e5 || G('lvl', null)) return null; S('yolnew', 0);
      y = { sid: m.sid, at: Date.now(), d: {} }; S('yol', y);
    }
    if (y.end || Date.now() - y.at > 21 * 864e5) return null;
    const L = PATH(); let ch = 0;
    L.forEach((s, i) => { if (y.d[s.k] === 1) return; if (s.ok ? s.ok() : seen[s.see]) { y.d[s.k] = 1; ch = 1; ev('yol_' + (i + 1)) } });
    /* no mistakes yet: an empty mistake book is not worth a stop */
    if (y.d.read && !y.d.why && !has('mbook')) { y.d.why = 2; ch = 1 }
    if (ch) S('yol', y);
    const i = L.findIndex(s => !y.d[s.k]);
    return { y, L, i, n: L.length };
  }
  const attr = s => `data-go="${s.go}"${s.id ? ` data-id="${s.id}"` : ''}`;
  const shut = k => { const y = G('yol', null); if (y) { y.end = Date.now(); S('yol', y) } ev('yol_' + k) };
  function card() {
    const nx = $('#pdNext'), old = $('#tyCard'); if (cv() !== 'home' || !nx) return;
    const z = state(); if (!z) { if (old) old.remove(); return }
    /* an unfinished test of the student comes first */
    if (waits() && !half()) { if (old) old.remove(); return }
    const s = z.L[z.i], done = z.L.filter(x => z.y.d[x.k]).length;
    const h = s ? `<div class="tydots" aria-hidden="true">${z.L.map((x, k) => `<i class="${z.y.d[x.k] ? 'on' : k === z.i ? 'now' : ''}"></i>`).join('')}</div>
      <p class="tyk0">${T(`Your first steps · ${z.i + 1} of ${z.n}`, `Birinchi qadamlaringiz · ${z.i + 1}/${z.n}`)}</p>
      <div class="pdnxr"><span class="pdnxi">${I(s.ic)}</span><span><b>${s.t}</b><small>${s.x}</small></span></div>
      <button type="button" class="pri big" ${attr(s)}>${done ? T('Continue', 'Davom etish') : T('Start', 'Boshlash')} ${I('arrow-right')}</button>
      <p class="note tyskip"><a href="#" data-ty="skip">${T('Skip this one', 'Buni oʻtkazish')}</a><a href="#" data-ty="all" aria-expanded="false">${T('All steps', 'Hamma qadamlar')}</a></p>
      <ol class="tyl" hidden>${z.L.map((x, k) => `<li><button type="button" ${attr(x)}><span class="tyn${z.y.d[x.k] === 1 ? ' ok' : ''}">${z.y.d[x.k] === 1 ? I('check') : k + 1}</span>${x.t}</button></li>`).join('')}<li><a href="#" data-ty="close" class="note">${T('Close the steps, I know the platform', 'Qadamlarni yopish, platformani bilaman')}</a></li></ol>`
      : `<div class="pdnxr"><span class="pdnxi">${I('party-popper')}</span><span><b>${z.L.every(x => z.y.d[x.k] === 1) ? T('You have seen the whole platform', 'Platformani toʻliq koʻrib chiqdingiz') : T('Your first steps are over', 'Birinchi qadamlar tugadi')}</b><small>${T('From now on one button a day is enough.', 'Endi kuniga bitta tugma yetadi.')}</small></span></div><button type="button" class="pri big" data-ty="end">${T('Today\'s 20 minutes', 'Bugungi 20 daqiqa')} ${I('arrow-right')}</button>`;
    if (old && old._h === h && old.nextElementSibling === nx) return;
    if (old) old.remove();
    const c = document.createElement('div'); c.className = 'card pdnx tyw'; c.id = 'tyCard'; c.innerHTML = h; c._h = h; nx.before(c);
    c.onclick = e => {
      const a = e.target.closest('[data-ty]'); if (!a) return; e.preventDefault(); const t = a.dataset.ty;
      if (t === 'skip') { z.y.d[s.k] = 2; S('yol', z.y); ev('yol_skip'); return card() }
      if (t === 'all') { const l = c.querySelector('.tyl'); l.hidden = !l.hidden; return a.setAttribute('aria-expanded', String(!l.hidden)) }
      if (t === 'close') { shut('close'); return card() }
      if (t === 'end') { shut('end'); go('today') }
    };
  }
  /* the bar on the pages: what to press here, then the next step, so the student never has to go back and search */
  let hid = '', vt = 0;
  function bar() {
    const v = cv(), b0 = $('#tyBar'), off = () => { if (b0) b0.remove() };
    if (v === 'home' || v === hid || $('.rx') || document.body.classList.contains('inexam')) return off();
    const y0 = G('yol', null); if (!y0 || y0.end) return off();
    const z = state(); if (!z) return off();
    const at = z.L.find(s => s.see === v || s.go === v || (s.ok && ((s.k === 'read' && v === 'rtest') || (s.k === 'li' && v === 'ltest')))); if (!at) return off();
    const dn = z.y.d[at.k] === 1, nx = z.L[z.i];
    if (!dn && !at.tip) return off(); /* the test and level pages have their own instructions */
    if (dn && $('#app .ubr [data-go="home"]')) return off(); /* the first result has its own "Davom etish" */
    const h = dn ? `<span>${I('circle-check')}<span>${nx ? `<small>${T('Next step', 'Keyingi qadam')}</small><b>${nx.t}</b>` : T('All steps are done!', 'Hamma qadamlar tayyor!')}</span></span><button type="button" class="pri" ${nx ? attr(nx) : 'data-go="home"'}>${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>`
      : `<span>${I('hand')}<span>${at.tip}</span></span>${at.hit ? `<button type="button" data-tyhit>${T('Show', 'Koʻrsating')}</button>` : ''}`;
    if (b0 && b0._h === h) return; off();
    const b = document.createElement('div'); b.id = 'tyBar'; b.setAttribute('role', 'status'); b._h = h; b.innerHTML = h + `<button type="button" class="tyx0" aria-label="${T('Close', 'Yopish')}">${I('x')}</button>`; document.body.appendChild(b);
    b.querySelector('.tyx0').onclick = () => { hid = v; b.remove() };
    const w = b.querySelector('[data-tyhit]'); if (w) w.onclick = () => { const t = $(at.hit); if (!t) return; t.scrollIntoView({ block: 'center' }); t.classList.remove('gdglow'); void t.offsetWidth; t.classList.add('gdglow') };
  }

  /* the Listening stop: two lines in Uzbek on top of the first part */
  function lisHint() {
    const a = cv() === 'ltest' && $('.rx #rxA'); if (!a || $('#tyLis')) return;
    const y = G('yol', null), E = typeof LS !== 'undefined' && LS.E; if (!y || y.end || y.d.li || !E || E.rev || E.mode !== 'part' || E.part !== 1 || !state()) return;
    a.insertAdjacentHTML('afterbegin', `<div class="fnf1" id="tyLis">${I('headphones')}<span><b>${T('Your first Listening part', 'Birinchi Listening mashqingiz')}</b><small>${T('Press play. You hear a short sentence: choose the best reply to it, A, B or C. When you have answered all, press "Finish test".', 'Play tugmasini bosing. Qisqa gap eshitasiz: unga mos javobni tanlang, A, B yoki C. Hammasiga javob bergach, «Testni yakunlash»ni bosing.')}</small></span></div>`);
  }

  /* ================= 3. focus: a guest's first screen without the menu ================= */
  function focus() {
    const v = cv(), g = !ME() && FX('focus');
    document.body.classList.toggle('tyfocus', !!(g && (v === 'welcome' || v === 'tur' || (v === 'home' && $('.uhq') && scrollY < innerHeight * .45))));
  }

  let last = '', q = 0;
  function tick() {
    const v = cv();
    if (v !== last) {
      last = v; hid = ''; hush(); clearTimeout(vt); const b = $('#tyBar'); if (b) b.remove();
      vt = setTimeout(() => { if (cv() === v) { seen[v] = 1; try { bar() } catch (e) { } } }, 5000); /* a stop counts after 5 s on its page */
    }
    focus(); try { card(); bar(); lisHint() } catch (e) { console.warn('tour', e) }
  }
  const later = () => { if (!q) q = setTimeout(() => { q = 0; tick() }, 60) };
  function boot() {
    const a = document.getElementById('app'); if (a) new MutationObserver(later).observe(a, { childList: true, subtree: true });
    if (window.onRoute) window.onRoute(() => { focus(); later() }, true);
    addEventListener('scroll', focus, { passive: true }); tick();
  }
  const st = document.createElement('style');
  st.textContent = `body.tyfocus .tabbar.ptab{display:none!important}
.ty .tyh{display:flex;gap:10px;align-items:flex-start;font-size:clamp(20px,5.4vw,26px);line-height:1.25;margin:14px 0;min-height:2.5em}.ty .tyh svg{flex:none;width:26px;height:26px;margin-top:2px;color:var(--ok)}
.tyc{padding:16px 18px 20px}.tys{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:12px}.tys span{color:var(--mut)}
.tyx{min-height:128px;font-size:18px;line-height:1.5}.tyx p{margin:0 0 12px}.tyx s{color:var(--red)}.tyx .tyk{color:var(--ok)}.tyx mark{background:color-mix(in srgb,var(--acc) 30%,transparent);color:inherit;border-radius:5px;padding:0 3px}.tyx .tyw{padding:12px 14px;border-radius:12px;background:var(--soft)}
.tyr{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--ok) 12%,var(--card));animation:tyin .3s ease-out}.tyr svg{flex:none;width:20px;height:20px;margin-top:3px;color:var(--ok)}
@keyframes tyin{from{opacity:0;transform:translateY(8px)}}
.typ{min-height:48px;border-radius:14px;border:2px solid var(--acc);background:color-mix(in srgb,var(--acc) 14%,var(--card));color:var(--ink);font-weight:700;font-size:17px;animation:typu 1.5s ease-in-out infinite}
.typ.w{display:inline-flex;min-height:40px;padding:2px 12px;font-size:18px}.typ.g{background:var(--acc);color:var(--acc-ink,#04140d)}.typ.m{display:block;width:100%;padding:4px 10px;margin:0 -12px;width:calc(100% + 24px)}
@keyframes typu{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--acc) 60%,transparent)}60%{box-shadow:0 0 0 11px transparent}}
.tyo{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px}.tyo li{display:flex;gap:8px;align-items:center;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;font-size:16px}.tyo .ok{border-color:var(--ok);font-weight:700}.tyo svg{width:18px;height:18px;color:var(--ok)}
.tyb{display:grid;grid-template-columns:58px 1fr 46px;gap:10px;align-items:center;font-size:16px;padding:8px 0;font-weight:500;text-align:left}.tyb i{height:10px;border-radius:9px;background:color-mix(in srgb,var(--mut) 20%,transparent);overflow:hidden}.tyb i b{display:block;height:100%;border-radius:9px;background:var(--ok)}.tyb.lo i b{background:var(--red)}.tyb em{font-style:normal;text-align:right;font-weight:700}
.tyskip{display:flex;gap:6px 18px;justify-content:center;flex-wrap:wrap;margin:10px 0 0}.tyskip a{display:inline-flex;align-items:center;min-height:44px}
.tyend{text-align:center;padding:26px 20px}.tyend h1{margin:10px 0 6px;font-size:27px}.tyi{display:inline-grid;place-items:center;width:58px;height:58px;border-radius:18px;background:color-mix(in srgb,var(--acc) 18%,var(--card));color:var(--ok)}.tyi svg{width:28px;height:28px}
#tyCard+#pdNext{display:none!important}.tyw .tyskip{margin:4px 0 -8px;justify-content:space-between}.tydots{display:flex;gap:5px}.tydots i{flex:1;height:6px;border-radius:9px;background:color-mix(in srgb,var(--mut) 24%,transparent)}.tydots .on{background:var(--acc)}.tydots .now{background:color-mix(in srgb,var(--acc) 45%,var(--card))}
.tyw .tyk0{margin:10px 0 8px;font-size:14px;font-weight:700;color:var(--mut)}
.tyl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}.tyl button{width:100%;justify-content:flex-start;gap:12px;min-height:46px;font-size:16px;font-weight:500;background:none;border:0;box-shadow:none;padding:4px 2px;color:var(--ink);display:flex;align-items:center;text-align:left}.tyl[hidden]{display:none}.tyl li>a{display:inline-flex;min-height:44px;align-items:center}
.tyn{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:14px;font-weight:700;background:var(--soft)}.tyn.ok{background:var(--acc);color:var(--acc-ink,#04140d)}.tyn svg{width:16px;height:16px}
#tyBar{position:fixed;z-index:56;left:10px;right:10px;bottom:calc(92px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)));max-width:560px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:10px 6px 10px 14px;border-radius:18px;background:var(--card);color:var(--ink);border:1.5px solid color-mix(in srgb,var(--acc) 60%,var(--line));box-shadow:0 18px 44px -16px rgba(15,42,74,.55);font-size:15px;line-height:1.35;animation:tyin .3s ease-out}
#tyBar>span{flex:1;min-width:0;display:flex;gap:9px;align-items:center}#tyBar>span>svg{flex:none;width:22px;height:22px;color:var(--ok)}#tyBar button{min-height:44px;flex:none}#tyBar small{display:block;color:var(--mut);font-size:13px}#tyBar b{display:block}#tyBar .tyx0{width:40px;padding:0;border:0;background:none;box-shadow:none;color:var(--mut)}
@media(min-width:861px){#tyBar{bottom:22px}}body.kbopen #tyBar{display:none}
@media(prefers-reduced-motion:reduce){.typ,.tyr,#tyBar{animation:none}}`;
  document.head.appendChild(st);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
