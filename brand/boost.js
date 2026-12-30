/* CEFRprep: help a student decide and pay (2026-12-23, Islamov: "fix every gap from the 100-customer report").
   1. Exam sessions + one recommended plan by the real exam date (Premium page, onboarding question 4).
   2. "Ota-onamga yuborish": a ready Telegram message for the parent (own result, plan, price, card, contact).
   3. Payment page: contact by the card, and one clear page after the receipt is sent.
   4. Proof row on the Premium page: 2 real results, a feedback sample, how the plan starts.
   5. "Telegram bilan kirish" in a normal browser (tools/sales_1223.sql web_login_*; hidden until the bot can do it).
   Facts only: no promised score, no invented numbers. premium/premium.js calls these through window.*  */
(function () {
  if (window.SITE !== 'prep') return;
  const $q = s => document.querySelector(s);
  const I = (n, c) => window.LI ? LI(n, c) : (c || '');
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return typeof ME === 'function' ? ME() : null } catch (e) { return null } };
  const on = () => typeof cloudOn === 'function' && cloudOn();
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const s2d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5);
  const ev = n => { try { typeof pmEv === 'function' && pmEv(n) } catch (e) { } };
  const mini = () => { const W = window.Telegram && Telegram.WebApp; return W && W.initData ? W : null };
  const tgOpen = u => { const W = mini(); if (W && W.openTelegramLink) W.openTelegramLink(u); else window.open(u, '_blank', 'noopener') };
  const ADMIN = 'https://t.me/xurshidvdv';
  window.ADMIN_TG = ADMIN;

  /* ================= 1. exam sessions =================
     English Multilevel, paper based, 2027. Checked 2026-12-25 against the agency's own schedule picture (t.me/BaholashUz/12555); the agency may move them, so the page always says "my.gov.uz da tekshiring". Past sessions disappear by themselves. pay = the last day to pay the exam fee.
     The list ends with April 2027: add the next sessions by 1 March 2027, here, in tools/seo_pages.py (EXAMS) and in the bot (EXAM_SES). */
  const MON = () => [['January', 'Yanvar'], ['February', 'Fevral'], ['April', 'Aprel']];
  const SES = [
    { i: 0, open: '2026-12-16', from: '2027-01-09', to: '2027-01-22', reg: '2026-12-28', pay: '2026-12-29' },
    { i: 1, open: '2026-12-22', from: '2027-02-06', to: '2027-02-19', reg: '2027-01-09', pay: '2027-01-10' },
    { i: 2, open: '2026-12-22', from: '2027-04-10', to: '2027-04-30', reg: '2027-03-24', pay: '2027-03-25' }];
  const UM = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], EM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dm = s => { const m = +s.slice(5, 7) - 1, d = +s.slice(8); return T(`${d} ${EM[m]}`, `${d}-${UM[m]}`) };
  const name = x => T(...MON()[x.i]), rng = x => +x.from.slice(8) + '–' + +x.to.slice(8);
  const list = () => SES.filter(x => s2d(x.to) >= DAY());
  /* the button saves the first day of a session: until its last day the exam is still ahead */
  const runs = e => SES.find(x => x.from === e && s2d(x.to) >= DAY());
  const examOf = () => { const e = store.get('exam', null); return typeof e === 'string' && /^\d{4}-\d\d-\d\d$/.test(e) && (s2d(e) >= DAY() || runs(e)) ? (s2d(e) >= DAY() ? e : runs(e).to) : null };
  const sesOf = e => e ? SES.find(x => e >= x.from && e <= x.to) : null;
  /* onboarding question 4 (brand/ux.js): the same sessions as quick buttons under the date field */
  window.examChips = cur => { const L = list(); return L.length ? `<div class="bxc" role="group" aria-label="${T('Exam sessions', 'Imtihon sessiyalari')}">${L.map(x => `<button type="button" data-ses="${x.from}" class="${sesOf(cur) === x ? 'on' : ''}" aria-pressed="${sesOf(cur) === x}"><b>${name(x)}</b><small>${rng(x)}</small>${s2d(x.reg) < DAY() ? `<small class="bxcl">${T('registration closed', 'roʻyxat yopilgan')}</small>` : ''}</button>`).join('')}</div>` : '' };
  function saveExam(v) { if (me() && window.gwSaveExam) return gwSaveExam(v); store.set('exam', v); store.set('examPend', v) }

  /* the plan that covers the days left: {n, d, exam} or null when there is no date */
  window.pmRec = () => { const e = examOf(); if (!e) return null; const n = s2d(e) - DAY(); return { n, exam: e, d: n <= 10 ? 10 : n <= 30 ? 30 : 90 } };
  const planOf = d => { const P = typeof pmPlans === 'function' ? pmPlans() : []; return P.find(p => pmD(p) === d) };
  window.pmExamBox = () => {
    const L = list(), r = pmRec(); if (!L.length && !r) return '';
    const p = r && planOf(r.d), s = r && sesOf(r.exam), left = s ? s2d(s.reg) - DAY() : null;
    const why = !p ? '' : r.n === 0 ? T('Your exam is today. Good luck!', 'Imtihoningiz bugun. Omad!')
      : r.d === 10 ? T(`${r.n} days left: 10 days of Standard are enough.`, `${r.n} kun qoldi: 10 kunlik Standard yetadi.`)
        : r.d === 30 ? T(`${r.n} days left: Pro works for 30 days, long enough until the exam.`, `${r.n} kun qoldi: Pro 30 kun ishlaydi, imtihongacha yetadi.`)
          : r.n <= 90 ? T(`${r.n} days left: Pro would end before the exam, Max covers all of them.`, `${r.n} kun qoldi: Pro imtihondan oldin tugaydi, Max oxirigacha yetadi.`)
            : T(`${r.n} days to the exam. Max works for 90 days, so it ends ${r.n - 90} days before it. If you start now, extend with Standard for the last weeks.`, `Imtihongacha ${r.n} kun. Max 90 kun ishlaydi, demak imtihondan ${r.n - 90} kun oldin tugaydi. Hozir boshlasangiz, oxirgi haftalar uchun Standard bilan uzaytirasiz.`);
    /* before a session is chosen: the nearest registration that closes within two weeks */
    const soon = L.find(x => s2d(x.reg) >= DAY() && s2d(x.reg) - DAY() <= 14);
    const reg = left == null ? (soon ? T(`Registration for the ${name(soon)} exam closes on ${dm(soon.reg)}, payment until ${dm(soon.pay)}.`, `${name(soon)} imtihoniga roʻyxat ${dm(soon.reg)}da yopiladi, toʻlov ${dm(soon.pay)}gacha.`) : '') : left >= 0 ? T(`Registration for ${name(s)} closes on ${dm(s.reg)}, payment until ${dm(s.pay)}.`, `${name(s)} imtihoniga roʻyxat ${dm(s.reg)}da yopiladi, toʻlov ${dm(s.pay)}gacha.`) : T(`Registration for ${name(s)} is closed.`, `${name(s)} imtihoniga roʻyxat yopilgan.`);
    return `<div class="card bxe" id="bxE"><h3>${I('calendar-days', '📅')}<span>${p && r.n ? T(`Best for you: ${pmName(p)}`, `Sizga shu mos: ${pmName(p)}`) : T('When is your exam?', 'Imtihoningiz qachon?')}</span></h3>
      <p>${why || T('Tap your session: we show the plan that is enough for you.', 'Sessiyangizni bosing: sizga qaysi tarif yetishini koʻrsatamiz.')}</p>${examChips(r && r.exam)}
      ${p && r.n && window.PREP_FIX && PREP_FIX.plan ? `<button type="button" class="pri big prembtn pmbuy" id="bxPl" data-pm="${r.d}">${T(`Get ${pmName(p)}`, `${pmName(p)} tarifini olish`)}</button><small>${T('The other two plans are below.', 'Qolgan ikki tarif pastda.')}</small>` : ''}
      ${L.length || reg ? `<small>${reg ? reg + ' ' : ''}${T('Check the dates on my.gov.uz.', 'Sanalarni my.gov.uz da tekshiring.')}</small>` : ''}</div>`;
  };
  window.pmExamBind = redraw => document.querySelectorAll('#bxE [data-ses]').forEach(b => b.onclick = () => { ev('pm_exam'); saveExam(b.dataset.ses); store.set('pmPlanD', 0); redraw() });

  /* ================= 1b. the page "2027 imtihon sanalari" (#sanalar, 2026-12-24) =================
     Same list as above. The public copy for search engines is qollanma/imtihon-sanalari-2027.html (tools/seo_pages.py). */
  const span = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? T(`${+a.slice(8)}–${dm(b)}`, `${+a.slice(8)}–${dm(b)}`) : `${dm(a)} – ${dm(b)}`;
  window.RV = window.RV || {};
  RV.sanalar = function () {
    const app = $q('#app'), L = list(), t = DAY(), mine = sesOf(examOf()), g = (() => { try { return store.get('gwme', {}) || {} } catch (e) { return {} } })();
    const linked = g.tg !== false || !!(me() || {}).tg; /* unknown until the first sync: no "connect" link then */
    const st = x => { const l = s2d(x.reg) - t, p = s2d(x.pay) - t;
      return s2d(x.from) <= t ? ['off', T('The exam is on', 'Imtihon ketyapti')] : l < 0 ? ['off', p === 0 ? T('Registration closed, last day to pay', 'Roʻyxat yopilgan, toʻlovning oxirgi kuni') : T('Registration closed', 'Roʻyxat yopilgan')]
        : l === 0 ? ['hot', T('Registration closes today', 'Roʻyxat bugun yopiladi')] : [l <= 7 ? 'hot' : 'ok', T(`${l} ${l === 1 ? 'day' : 'days'} left to register`, `Roʻyxatga ${l} kun qoldi`)] };
    const card = x => { const s = st(x), on1 = mine === x;
      return `<section class="card bxs${s[0] === 'off' ? ' off' : ''}"><div class="bxsh"><h2>${T(`${name(x)} exam`, `${name(x)} imtihoni`)}</h2><span class="bxst ${s[0]}">${s[1]}</span></div>
        <dl><div><dt>${T('Exam', 'Imtihon')}</dt><dd>${span(x.from, x.to)}</dd></div><div><dt>${T('Registration', 'Roʻyxatdan oʻtish')}</dt><dd>${span(x.open, x.reg)}</dd></div><div><dt>${T('Pay until', 'Toʻlov')}</dt><dd>${T(dm(x.pay), dm(x.pay) + 'gacha')}</dd></div></dl>
        <button type="button" class="bxsb${on1 ? ' on' : ''}" data-ses="${x.from}" aria-pressed="${on1}">${I(on1 ? 'check' : 'calendar-days')}<span>${on1 ? T('This is my exam', 'Shu imtihonga tayyorlanyapman') : T('I will take this one', 'Shu imtihonni topshiraman')}</span></button></section>` };
    app.innerHTML = `<div class="xw bxsp"><div class="xhd"><span class="xhi">${I('calendar-days', '📅')}</span><div><h1>${T('2027 exam dates', '2027 imtihon sanalari')}</h1><p class="note">${T('English Multilevel, paper based, first half of 2027.', 'Ingliz tili, Multilevel, qogʻoz shaklida, 2027-yilning birinchi yarmi.')}</p></div></div>
      ${L.length ? L.map(card).join('') : `<div class="card"><p style="margin:0">${T('These sessions are over. New dates will appear here when they are announced.', 'Bu imtihonlar oʻtib boʻldi. Yangi sanalar eʼlon qilingach, shu yerda chiqadi.')}</p></div>`}
      ${L.length ? `<p class="note">${I('bell')} ${linked ? T('With Telegram connected, our bot reminds you in the morning 5, 3 and 1 day before registration closes, and on the last day.', 'Telegram ulangan boʻlsa, roʻyxat yopilishiga 5, 3 va 1 kun qolganda hamda oxirgi kuni ertalab bot eslatadi.') : T('Connect Telegram: the bot reminds you 5, 3 and 1 day before registration closes, and on the last day.', 'Telegramni ulang: roʻyxat yopilishiga 5, 3 va 1 kun qolganda hamda oxirgi kuni bot eslatadi.') + ` <a href="#" data-go="account">${T('Connect', 'Ulash')}</a>`}</p>` : ''}
      <button class="rjrow" data-go="p10" style="margin:0 0 14px"><span class="rjdt"><b>${T('Plan for the last 10 days', 'Oxirgi 10 kun rejasi')}</b><span>${T('What to do each day before the exam', 'Imtihondan oldin har kuni nima qilish kerak')}</span></span><span class="rjgo" aria-hidden="true">›</span></button>
      <div class="card bxsi"><h2>${T('How to register', 'Qanday roʻyxatdan oʻtiladi')}</h2><ol><li>${T('Open my.gov.uz and apply for the foreign language exam.', 'my.gov.uz saytida chet tili imtihoniga ariza bering.')}</li><li>${T('Choose your region.', 'Imtihon topshiradigan hududni tanlang.')}</li><li>${T('Pay the fee (594 000 soʻm) before the payment deadline.', 'Imtihon toʻlovini (594 000 soʻm) belgilangan kungacha toʻlang.')}</li><li>${T('Your exact day is set after registration closes and is announced at least 3 days before the exam.', 'Aniq kuningiz roʻyxat yopilgach belgilanadi va imtihondan kamida 3 kun oldin eʼlon qilinadi.')}</li></ol>
        <a class="btn" href="https://my.gov.uz/" target="_blank" rel="noopener">${T('Open my.gov.uz', 'my.gov.uz ni ochish')} ${I('arrow-right')}</a>
        <p class="note">${T('The agency may change the dates. Check them on my.gov.uz before you apply.', 'Agentlik sanalarni oʻzgartirishi mumkin. Ariza berishdan oldin my.gov.uz da tekshiring.')} <a href="https://t.me/BaholashUz/12555" target="_blank" rel="noopener">${T('Official schedule', 'Rasmiy jadval')}</a></p></div></div>`;
    app.querySelectorAll('.bxsb').forEach(b => b.onclick = async () => { ev('ses_pick'); const r = saveExam(b.dataset.ses); if (cv() === 'sanalar') { const y = scrollY; RV.sanalar(); scrollTo(0, y); const n = $q(`.bxsb[data-ses="${b.dataset.ses}"]`); if (n) n.focus({ preventScroll: true }) } await r });
  };
  addEventListener('growsync', () => { if (cv() === 'sanalar') { const y = scrollY; RV.sanalar(); scrollTo(0, y) } }); /* the account's own date and Telegram state arrived */
  if (/^#sanalar$/.test(location.hash)) addEventListener('load', () => setTimeout(() => { try { if (cv() === 'home') go('sanalar') } catch (e) { } }, 0)); /* not in app.js's start-up list */

  /* ================= 2. message for the parent ================= */
  const hhmm = t => new Date(t + 5 * 36e5).toISOString().slice(11, 16);
  const day2 = t => dm(new Date(t + 5 * 36e5).toISOString().slice(0, 10));
  function parText(p) {
    const U = window.uxInfo ? uxInfo() : {}, r = pmRec(), c = (typeof RD !== 'undefined' && RD.cfg) || {}, L = [];
    const v = U.lv ? U.lv.v : U.eR && U.eL ? Math.round((U.eR.v + U.eL.v) / 2) : null, w = U.w && U.w.lost ? (U.w.s === 'r' ? 'Reading' : 'Listening') + ' Part ' + U.w.p : '';
    if (v) L.push(T(`📊 My result now: about ${v} out of 75`, `📊 Hozirgi natijam: taxminan 75 dan ${v} ball`));
    if (w) L.push(T(`🎯 Hardest part so far: ${w}`, `🎯 Hozircha eng qiyin joyim: ${w}`));
    if (r) L.push(T(`📅 Days to the exam: ${r.n}`, `📅 Imtihongacha: ${r.n} kun`));
    const o = typeof pmOffer === 'function' && pmOffer(), of = o && p.was, lim = pmD(p) < 30;
    const pay = c.card && !mini() ? T(`💳 Card: ${c.card}${c.holder ? ' (' + c.holder + ')' : ''}. You can pay with Click, Payme or any bank app, then send me the receipt picture.`, `💳 Karta: ${c.card}${c.holder ? ' (' + c.holder + ')' : ''}. Click, Payme yoki istalgan bank ilovasidan oʻtkazib, chek rasmini menga yuboring.`) : '';
    return [T('Hello! I am preparing for the English exam (Multilevel certificate) on the CEFRprep platform.', 'Assalomu alaykum! Men ingliz tili imtihoniga (Multilevel sertifikati) CEFRprep platformasida tayyorlanyapman.'), L.join('\n'),
      T(`I need the ${pmName(p)} plan: ${pmLen(p)}, ${pmSom(p.price)}, one payment. It opens ${lim ? PM_LIM + ' tests of every section' : pmTiers() && pmD(p) < 90 ? pmTier(2).test + ' tests of every section' : 'all tests'}, checks my Writing and Speaking and gives a day-by-day plan.${pmMax() && pmD(p) >= 90 ? ' A teacher (Xurshid Rasulov, CEFR 71, IELTS 7.5) also checks one of my Writing texts every week.' : ''}`, `Menga ${pmName(p)} tarifi kerak: ${pmLen(p)}, ${pmSom(p.price)}, bir marta toʻlanadi. ${lim ? 'Har boʻlimdan ' + PM_LIM + ' ta test' : pmTiers() && pmD(p) < 90 ? 'Har boʻlimdan ' + pmTier(2).test + ' ta test' : 'Hamma testlar'} ochiladi, Writing va Speaking javoblarim tekshiriladi, kunma-kun reja beriladi.${pmMax() && pmD(p) >= 90 ? ' Har hafta bitta Writing matnimni ustoz (Xurshid Rasulov, CEFR 71, IELTS 7.5) ham tekshiradi.' : ''}`)
      + (of && o.state === 'on' ? ' ' + (pmMax() ? T(`The price ${pmSom(p.price)} is valid until ${day2(o.end)}, ${hhmm(o.end)}, then ${pmSom(p.was)}.`, `${pmSom(p.price)} narx ${day2(o.end)}, soat ${hhmm(o.end)} gacha amal qiladi, keyin ${pmSom(p.was)}.`) + (pmMaxBk() ? T(' The 4 mock books come in both cases.', ' 4 ta mock kitob har ikki holatda ham beriladi.') : '') : T(`This price and 4 mock books are available until ${day2(o.end)}, ${hhmm(o.end)}, then ${pmSom(p.was)}.`, `Bu narx va 4 ta mock kitob ${day2(o.end)}, soat ${hhmm(o.end)} gacha, keyin ${pmSom(p.was)}.`)) : ''),
      p.sale && pmSale() ? T(`This New Year price is valid until the end of ${pmLast(pmSale().to)}, then ${pmSom(p.was)}.`, `Bu Yangi yil narxi ${pmLast(pmSale().to)} oxirigacha, keyin ${pmSom(p.was)}.`) : '', pay, T('Questions: t.me/xurshidvdv', 'Savollar uchun: t.me/xurshidvdv')].filter(Boolean).join('\n\n');
  }
  window.parBtn = () => `<button type="button" class="big bxp" data-par>${I('send', '📨')}<span>${T('Send to my parents', 'Ota-onamga yuborish')}</span></button>`;
  window.parBind = get => document.querySelectorAll('[data-par]').forEach(b => b.onclick = () => parSheet(get()));
  function parSheet(p) {
    ev('par_open'); const tx = parText(p), url = 'https://cefrprepxr.uz/?src=ota#premium';
    if (typeof pmSheetClose === 'function') pmSheetClose();
    const w = document.createElement('div'); w.className = 'pmsh';
    w.innerHTML = `<div class="pmshbg" data-x></div><div class="pmshc bxps"><button type="button" class="pmshx" data-x aria-label="${T('Close', 'Yopish')}">${I('x', '✕')}</button><h2 id="bxPT">${T('Message for your parents', 'Ota-onangizga xabar')}</h2><p class="note">${T('You can change the text before sending.', 'Yuborishdan oldin matnni oʻzgartirsangiz boʻladi.')}</p>
      <textarea id="bxPX" rows="11" aria-label="${T('Text of the message', 'Xabar matni')}"></textarea><button type="button" class="pri big prembtn" id="bxPG">${I('send', '📨')} ${T('Send in Telegram', 'Telegramda yuborish')}</button><button type="button" class="big" id="bxPC">${I('clipboard-list', '📋')} ${T('Copy the text', 'Matnni nusxalash')}</button></div>`;
    document.body.appendChild(w); const x = w.querySelector('#bxPX'); x.value = tx; const pf = document.activeElement;
    w.querySelectorAll('[data-x]').forEach(b => b.onclick = () => pmSheetClose());
    w._bx = prepBox(w.querySelector('.pmshc'), T('Message for your parents', 'Ota-onangizga xabar'), () => { }); document.addEventListener('keydown', w._k = e => { if (e.key === 'Escape') pmSheetClose() }); w._pf = pf;
    const v0 = cv(); w._iv = setInterval(() => { if (!w.isConnected || cv() !== v0) pmSheetClose() }, 300);
    w.querySelector('#bxPG').onclick = () => { ev('par_send'); tgOpen('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(x.value)) };
    const cp = w.querySelector('#bxPC'); cp.onclick = () => { const done = () => { ev('par_copy'); cp.innerHTML = I('check', '✓') + ' ' + T('Copied', 'Nusxalandi') }, old = () => { x.focus(); x.select(); try { document.execCommand('copy') && done() } catch (e) { } }; const full = x.value + '\n' + url; if (navigator.clipboard) navigator.clipboard.writeText(full).then(done, old); else old() };
    requestAnimationFrame(() => { w.classList.add('on'); w.querySelector('#bxPG').focus({ preventScroll: true }) });
  }

  /* ================= 3. payment page ================= */
  window.payAsk = () => `<a class="bxa" href="${ADMIN}" target="_blank" rel="noopener" data-ask>${I('message-circle', '💬')}<span><b>${T('A question about payment?', 'Toʻlov boʻyicha savolingiz bormi?')}</b><small>${T('Write to the admin: @xurshidvdv', 'Adminga yozing: @xurshidvdv')}</small></span>${I('arrow-right', '→')}</a>`;
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-ask]'); if (!a) return; ev('pay_ask'); const W = mini(); if (W && W.openTelegramLink) { e.preventDefault(); W.openTelegramLink(ADMIN) } });
  window.payWait = again => {
    window.scrollTo(0, 0); /* the form was further down: the student must see "sent" first */
    app.innerHTML = `<div class="rpay bxw"><button data-go="premium">← Premium</button><div class="card" role="status"><span class="bxok">${I('circle-check', '✓')}</span><h1>${T('Your receipt was sent!', 'Chekingiz yuborildi!')}</h1>
      <p>${T('The admin checks your receipt and Premium opens <b>within 2 minutes</b>.', 'Admin chekingizni koʻrib chiqadi va Premium <b>2 daqiqa ichida</b> ochiladi.')}</p>
      <ol><li class="ok">${I('check', '✓')}<span>${T('Receipt sent', 'Chek yuborildi')}</span></li><li class="now"><i class="spin"></i><span>${T('The admin is checking it', 'Admin tekshiryapti')}</span></li><li>${I('star', '⭐')}<span>${T('Premium opens and you see a message here', 'Premium ochiladi va shu yerda xabar chiqadi')}</span></li></ol>
      <p class="note">${T('You may close this page: Premium opens by itself.', 'Sahifani yopsangiz ham boʻladi: Premium oʻzi ochiladi.')}${PM.of && PM.of.tg === false ? ' ' + T('Connect Telegram and the message comes there too.', 'Telegramni ulasangiz, xabar u yerga ham keladi.') : ''}</p>
      ${PM.of && PM.of.tg === false ? `<button type="button" class="big" data-go="account">${I('send', '📨')} ${T('Connect Telegram', 'Telegramga ulash')}</button>` : ''}<button type="button" class="big" data-go="home">${T('Continue practising', 'Mashqni davom ettirish')}</button></div>${payAsk()}
      <button type="button" class="bxl" id="bxAg">${T('Wrong picture? Send another receipt', 'Rasm xatomi? Boshqa chek yuborish')}</button></div>`;
    $q('#bxAg').onclick = again;
  };

  /* ================= 4. proof row ================= */
  let RES = null;
  const results = () => RES || (RES = fetch('results/results.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { items: [] }).then(j => (j.items || []).filter(x => x && x.name && x.score)).catch(() => { RES = null; return [] }));
  window.pmProof = async at => {
    if (!at || $q('#bxR')) return; const L = await results(); if (!at.isConnected || $q('#bxR') || cv() !== 'premium') return;
    const two = [...L.filter(x => x.from_score), ...L.filter(x => !x.from_score)].slice(0, 2);
    let w = ''; try { const u = uxInfo().w; if (u && u.lost) w = (u.s === 'r' ? 'Reading' : 'Listening') + ' Part ' + u.p } catch (e) { }
    const first = w || 'Reading Part 1';
    at.insertAdjacentHTML('afterend', `<section class="bxr" id="bxR"><h2>${T('What you get, in examples', 'Nima olasiz: misollarda')}</h2><div class="bxrr">
      ${two.length ? `<article class="card"><span class="bxt">${I('trophy', '🏆')}${T('Our students', 'Oʻquvchilarimiz')}</span>${two.map(x => `<p class="bxs"><b>${x.from_score ? `${+x.from_score} → ` : ''}${+x.score}<small>/75 · ${esc(x.level || '')}</small></b><span>${esc(x.name)}</span></p>`).join('')}<small>${T('From their real Multilevel certificates. Everyone’s result is different.', 'Haqiqiy Multilevel sertifikatlaridan. Har kimning natijasi har xil boʻladi.')}</small></article>` : ''}
      <article class="card"><span class="bxt">${I('pen-line', '✍️')}${T('Feedback (sample)', 'Feedback (namuna)')}</span><p class="bxq"><s>I am agree with this idea.</s><br><b>I agree with this idea.</b></p><p>${T('“agree” is a verb, so “am” is not needed.', '«agree» feʼl, shuning uchun «am» kerak emas.')}</p><small>${T('This is how every text is checked: score, mistakes, a better version.', 'Har bir yozuvingiz shunday tekshiriladi: ball, xatolar, yaxshilangan variant.')}</small><p style="margin:8px 0 0"><a href="#" data-go="wsample">${T('See a full sample', 'Toʻliq namunani koʻrish')}</a></p></article>
      <article class="card"><span class="bxt">${I('calendar-days', '📅')}${T('Your plan (sample)', 'Reja (namuna)')}</span><p><b>${T('Day 1', '1-kun')}:</b> ${first}, ${T('10 words', '10 ta soʻz')}</p><p><b>${T('Day 2', '2-kun')}:</b> ${T('Writing Task 1.1 with feedback, your mistakes again', 'Writing Task 1.1 feedback bilan, eski xatolar')}</p><small>${T('The full plan is made from 9 short questions.', 'Toʻliq reja 9 ta qisqa savoldan keyin tuziladi.')}</small></article></div></section>`);
  };

  /* ================= 5. Telegram log-in in the browser ================= */
  const K = 'mls_wl';
  const get = () => { try { const x = JSON.parse(sessionStorage.getItem(K) || 'null'); return x && x.exp > Date.now() ? x : null } catch (e) { return null } };
  const put = x => { try { x ? sessionStorage.setItem(K, JSON.stringify(x)) : sessionStorage.removeItem(K) } catch (e) { } };
  let ready = null, tm = 0, busy = 0;
  const isReady = () => ready || (ready = on() ? rpc('web_login_ready', {}).then(r => r === true, () => { ready = null; return false }) : Promise.resolve(false));
  const newU = () => !!(window.PREP_FIX && PREP_FIX.acc && $q('#ph_name')); /* the sign-up form is open, not the log-in one */
  function draw(box, err) {
    const x = get();
    box.innerHTML = x ? `<div class="bxl2"><p>${T('Remember this number, you choose it in the bot:', 'Shu raqamni eslab qoling, botda uni tanlaysiz:')}</p><b class="bxn">${+x.num}</b><a class="btn big pri" id="bxTo" href="https://t.me/${encodeURIComponent(x.bot)}?start=w_${encodeURIComponent(x.code)}" target="_blank" rel="noopener">${I('send', '📨')} ${T('Open Telegram', 'Telegramni ochish')}</a><small>${T('Press Start, choose the number, then come back here. The site opens by itself.', '«Start»ni bosing, raqamni tanlang va shu yerga qayting. Sayt oʻzi ochiladi.')}</small><button type="button" class="bxl" id="bxNo">${T('Cancel', 'Bekor qilish')}</button></div>`
      : `<button type="button" class="big" id="bxTg">${I('send', '📨')} ${T('Continue with Telegram', newU() ? 'Telegram bilan davom etish' : 'Telegram bilan kirish')}</button><small>${newU() ? T('The quickest way: no phone number or password to type.', 'Eng tez yoʻl: telefon raqam va parol yozilmaydi.') : T('For new and old accounts. No password needed.', 'Yangi va eski akkaunt uchun. Parol kerak emas.')}</small>`;
    box.insertAdjacentHTML('beforeend', `<p class="note" role="alert" style="color:var(--red);margin:0;text-align:center">${err || ''}</p>`);
    const a = box.querySelector('#bxTg'); if (a) a.onclick = async () => {
      a.disabled = true; let win = null;
      /* 2026-12-25 (PREP_FIX.tg): no empty window any more. It covered the number the student has to choose in the bot, and the browser
         inside Instagram does not open it. Now: the number first, then a plain link to Telegram. */
      if (!(window.PREP_FIX && PREP_FIX.tg)) try { win = window.open('', '_blank') } catch (e) { }
      try {
        const r = await rpc('web_login_new', {}); put({ code: r.code, secret: r.secret, num: r.num, bot: r.bot, exp: Date.now() + (r.sec || 600) * 1000 - 5000 }); ev('tgweb_start');
        const u = 'https://t.me/' + r.bot + '?start=w_' + r.code; draw(box); poll(box); if (win) win.location = u;
      } catch (e) { if (win) try { win.close() } catch (y) { } draw(box, e.net ? T('No internet connection.', 'Internet aloqasi yoʻq.') : T('Telegram log-in is busy now. Use your phone number.', 'Telegram orqali kirish hozir band. Telefon raqam bilan kiring.')) }
    };
    const t = box.querySelector('#bxTo'); if (t) t.onclick = () => ev('tgweb_open'); /* a plain link */
    const n = box.querySelector('#bxNo'); if (n) n.onclick = () => { put(null); clearTimeout(tm); draw(box) };
  }
  function poll(box) {
    clearTimeout(tm); if (me() || !box.isConnected) return;
    const x = get(); if (!x) return draw(box, T('Time is over. Try again.', 'Vaqt tugadi. Qayta urinib koʻring.'));
    tm = setTimeout(() => check(box), 2000);
  }
  async function check(box) {
    const x = get(); if (busy || !x || me() || !box.isConnected) return; if (document.visibilityState !== 'visible') return poll(box);
    busy = 1; let r = null; try { r = await rpc('web_login_take', { p_code: x.code, p_secret: x.secret }) } catch (e) { } busy = 0;
    if (!r || r.state === 'wait') return poll(box);
    put(null);
    if (r.state !== 'ok' || !r.sid || !r.tok) return draw(box, T('Log-in was cancelled. Try again.', 'Kirish bekor qilindi. Qayta urinib koʻring.'));
    if (me()) return; ev('tgweb_ok');
    try { stDone(r, '', !!r.new) } catch (e) { setMe({ sid: r.sid, pin: r.tok, name: r.name, group: r.group, phone: r.phone }); go('home') }
    const m = me(); if (m) setMe(Object.assign({}, m, { tg: true }));
  }
  document.addEventListener('visibilitychange', () => { const b = $q('#bxTL'); if (b && document.visibilityState === 'visible' && get()) { clearTimeout(tm); check(b) } });
  const old = window.rdLogin;
  if (typeof old === 'function') window.rdLogin = function (mode) {
    const r = old.apply(this, arguments);
    if (!mini() && !/tgWebApp/.test(location.hash) && mode !== 'reset') isReady().then(ok => {
      const F = $q('#phF'); if (!ok || !F || F.querySelector('#bxTL') || F.querySelector('.gw-tg') || F.querySelector('#ph_code')) return;
      const b = document.createElement('div'); b.className = 'gw-tg'; b.id = 'bxTL'; const or = document.createElement('div'); or.className = 'gw-or'; or.textContent = T('or with a phone number', 'yoki telefon raqam bilan');
      const top = F.querySelector('.uacc'); if (top) top.after(b); else F.insertBefore(b, F.firstChild); b.after(or); draw(b); if (get()) poll(b);
    });
    return r;
  };
  if (!me() && !/tgWebApp/.test(location.hash)) { const rdy = () => setTimeout(() => { if (!me() && on()) isReady() }, 1500); document.readyState === 'complete' ? rdy() : window.addEventListener('load', rdy) } /* so the button is there at once on the sign-up page */

  const st = document.createElement('style');
  st.textContent = `.bxe #bxPl{width:100%;margin-top:14px;justify-content:center}.bxsp{max-width:720px}.bxs{margin:14px 0 0;padding:16px}.bxsh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px}.bxsh h2,.bxsi h2{margin:0;font-size:20px}.bxst{font-size:14px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--soft,rgba(127,140,160,.14));color:var(--ink)}.bxst.ok{background:color-mix(in srgb,var(--acc) 16%,var(--card))}.bxst.hot{background:color-mix(in srgb,var(--bad,#d93a3a) 14%,var(--card))}.bxst.off{color:var(--mut)}
.bxs dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0;width:100%;max-width:none}.bxs dl div{min-width:0}.bxs dt{font-size:13.5px;color:var(--mut)}.bxs dd{margin:2px 0 0;font-size:16px;font-weight:700;line-height:1.35}@media(max-width:560px){.bxs dl{grid-template-columns:1fr;gap:8px}.bxs dl div{display:flex;justify-content:space-between;gap:12px}.bxs dd{margin:0;text-align:right}}
.bxsb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px}.bxsb svg{width:18px;height:18px;flex:none}html .bxsb.on{border-color:var(--acc)!important;background:color-mix(in srgb,var(--acc) 16%,var(--card))!important}.bxsi{margin-top:14px;padding:16px}.bxsi ol{margin:10px 0 14px;padding-left:22px;line-height:1.5}.bxsi li{margin:4px 0}.bxsi .note{margin:12px 0 0}.bxsp>.note svg{width:16px;height:16px;vertical-align:-2px}
#uEasy{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}.bxc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 0}.bxc button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:54px;padding:6px 4px;border-radius:14px;border:1.5px solid var(--line);background:var(--card);color:var(--ink)}.bxc b{font-size:15px}.bxc small{font-size:13px;color:var(--mut)}.bxc .bxcl{font-size:12px;line-height:1.2;text-align:center}
html .bxc button.on{border-color:var(--acc)!important;background:color-mix(in srgb,var(--acc) 16%,var(--card))!important}html .bxe .bxc button.on{border-color:var(--amb)!important;background:var(--amb-s)!important}html[data-pt=dark] .bxe .bxc button.on{background:rgba(255,181,71,.18)!important}
.bxe{margin:14px 0 0!important;padding:14px 16px}.bxe h3{display:flex;align-items:center;gap:8px;margin:0;font-size:18px;line-height:1.25}.bxe h3 svg{width:20px;height:20px;flex:none;color:var(--amb-d)}.bxe p{margin:4px 0 0;font-size:15px;line-height:1.45;color:var(--ink)}.bxe>small{display:block;margin-top:9px;font-size:13px;line-height:1.4;color:var(--mut)}
.bxp{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:14px;font-weight:700}.bxp svg{width:18px;height:18px}
.bxps h2{padding:0 44px}.bxps textarea{width:100%;box-sizing:border-box;margin:10px 0 0;font:inherit;font-size:15px;line-height:1.45;text-align:left;resize:vertical;min-height:180px;max-height:42vh}.bxps .big{width:100%;margin-top:10px;display:flex;align-items:center;justify-content:center;gap:8px}.bxps .big svg{width:18px;height:18px}
.bxa{display:flex;align-items:center;gap:12px;margin-top:14px;padding:12px 16px;min-height:52px;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);text-decoration:none}.bxa>svg{width:20px;height:20px;flex:none;color:var(--mut)}.bxa span{flex:1;min-width:0}.bxa b{display:block;font-size:15px;line-height:1.3}.bxa small{display:block;font-size:14px;color:var(--mut)}
.bxw .card{margin-top:14px;text-align:center;padding:24px 18px 18px}.bxw h1{margin:10px 0 6px;font-size:26px;line-height:1.2}.bxw .card>p{margin:0;font-size:17px;line-height:1.45}.bxw .card>p.note{font-size:14.5px;margin-top:12px}.bxok{display:inline-grid;place-items:center;width:64px;height:64px;border-radius:50%;background:color-mix(in srgb,var(--ok,#12a36b) 16%,var(--card));color:var(--ok,#12a36b);font-size:32px}.bxok svg{width:36px;height:36px}
.bxw ol{list-style:none;margin:18px 0 0;padding:0;display:grid;gap:10px;text-align:left}.bxw li{display:grid;grid-template-columns:24px 1fr;gap:10px;align-items:center;font-size:16px;color:var(--mut)}.bxw li svg{width:20px;height:20px}.bxw li.ok,.bxw li.now{color:var(--ink);font-weight:600}.bxw li.ok svg{color:var(--ok,#12a36b)}.bxw li .spin{width:18px;height:18px;margin:0;border-width:2px}.bxw .card .big{width:100%;margin-top:12px}
html .bxl,html .gw-tg .bxl{display:block;width:100%;margin:10px 0 0;min-height:44px;border:0;background:none;box-shadow:none;color:var(--mut);font-weight:600;font-size:14.5px;text-decoration:underline;text-underline-offset:3px}
.bxr{margin-top:18px}.bxr h2{margin:0 0 10px;font-size:20px}.bxrr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.bxrr .card{margin:0;padding:14px 16px;display:flex;flex-direction:column;gap:6px}.bxrr p{margin:0;font-size:15px;line-height:1.45}.bxt{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--mut)}.bxt svg{width:16px;height:16px}.bxs{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.bxs b{font-size:22px;white-space:nowrap}.bxs b small{font-size:13px;font-weight:600;color:var(--mut)}.bxs span{font-size:14px}.bxq s{color:var(--red)}.bxrr .card>small{margin-top:auto;font-size:13px;line-height:1.4;color:var(--mut)}
@media(max-width:760px){.bxrr{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -4px;padding:0 4px 6px;scrollbar-width:none}.bxrr::-webkit-scrollbar{display:none}.bxrr .card{flex:0 0 82%;scroll-snap-align:start}}
.bxl2{display:grid;gap:8px;text-align:center}.bxl2 p{margin:0;font-size:16px}.bxn{font-size:52px;line-height:1;letter-spacing:.06em;font-variant-numeric:tabular-nums;color:var(--ink)}#bxTL .big{display:flex;align-items:center;justify-content:center;gap:8px;width:100%}#bxTL .big svg{width:18px;height:18px}`;
  document.head.appendChild(st);
})();
