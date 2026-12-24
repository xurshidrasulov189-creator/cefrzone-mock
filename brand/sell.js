/* CEFRprep — help students decide on Premium (2026-12-12, Islamov: "we must sell more premiums").
   Honest only: no discounts, no free trial, no referral, no invented numbers.
   1. Premium page: price per day, "how to get it" in 4 steps, exam-date line, short FAQ.
   2. Dashboard (free students): "Your free part" meter per skill + one Premium button (can be hidden for 3 days).
   3. Dashboard: Premium ends in ≤5 days → extend card; Premium ended in the last 60 days → come back card.
   Clicks are logged as visits views s_* (Statistika counts f_/s_ events like the funnel ones). */
(function () {
  if (window.SITE !== 'prep') return;
  const $q = s => document.querySelector(s);
  const I = (n, c) => window.LI ? LI(n, c) : (c || '');
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const prem = () => { try { return !!(typeof pmIsPrem === 'function' && pmIsPrem()) } catch (e) { return false } };
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const s2d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5);
  const ev = name => { if (window.prepTrack) prepTrack('s_' + name) };
  const som = n => (typeof pmSom === 'function' ? pmSom(n) : String(n) + ' soʻm');
  const days = p => (typeof pmD === 'function' ? pmD(p) : 30);
  /* the cheapest price per day among plans of a month or longer (rounded to 10 soʻm) */
  function perDay(p) {
    const P = typeof pmPlans === 'function' ? pmPlans() : [];
    if (!p) { const L = P.filter(x => days(x) >= 30); if (!L.length) return 0; p = L.reduce((a, b) => b.price / days(b) < a.price / days(a) ? b : a) }
    return days(p) ? Math.round(p.price / days(p) / 10) * 10 : 0;
  }
  const examLeft = () => { const ex = store.get('exam', null); if (!ex || !/^\d{4}-\d\d-\d\d$/.test(ex)) return null; const n = s2d(ex) - DAY(); return n >= 0 ? n : null };

  /* ================= 0. the offer from the student's OWN results (2026-12-22, Islamov) =================
     prepMine() → null (Premium, guest, or no mistakes yet) or { head, short, days, plan }. Facts only: the part with the most lost
     points (brand/ux.js uxInfo().w), wrong answers counted from the saved attempts (mls_patt), Writing mistakes in the mistake
     book, days to the exam date the student gave. The plan is arithmetic on days, never a promised score.
     Shown on: Premium page (top), result pages (inline, once a day, from the 2nd attempt), home Premium card, 🔒 sheet. */
  window.prepMine = function () {
    if (!(typeof ME === 'function' && ME()) || prem() || !window.uxInfo) return null;
    const w = uxInfo().w; if (!w || !w.lost) return null;
    const nm = (w.s === 'r' ? 'Reading' : 'Listening') + ' Part ' + w.p;
    const L = (store.get('patt', []) || []).filter(a => a && a.s === w.s && a.P && a.P[w.p]).slice(-3).map(a => a.P[w.p]);
    const tot = L.reduce((x, y) => x + y[1], 0), bad = tot - L.reduce((x, y) => x + y[0], 0), rep = L.length && L[L.length - 1][0] < L[L.length - 1][1] ? L.filter(y => y[0] < y[1]).length : 0; /* "keeps coming back" only if the latest attempt had mistakes too */
    if (!bad) return null;
    const head = rep >= 2 ? T(`Mistakes keep coming back in ${nm}`, `${nm} da xatolar takrorlanyapti`) : T(`Your weakest part so far: ${nm}`, `Hozircha eng zaif joyingiz: ${nm}`);
    const fact = rep >= 2 ? T(`${bad} of ${tot} answers not correct in your last ${L.length} attempts`, `oxirgi ${L.length} urinishda ${tot} ta javobdan ${bad} tasi toʻgʻri emas`) : T(`${bad} of ${tot} answers not correct`, `${tot} ta javobdan ${bad} tasi toʻgʻri emas`);
    const B = (store.get('mbook', null) || {}).items || {}, wr = Object.values(B).filter(x => x && x.s === 'w').length;
    const days = examLeft(), D = days == null ? 30 : Math.min(days, 90);
    const all = w.s === 'r' ? (typeof RD !== 'undefined' && RD.n) || 70 : (typeof LS !== 'undefined' && LS.n) || 70;
    const plan = D < 3 ? null : { D, n: Math.min(all, Math.ceil(D / 2)), nm, wr: Math.ceil(D * 2 / 7), mk: Math.max(1, Math.floor(D / 7)) };
    return { head, fact, short: T(`${tot - bad} of ${tot} correct`, `${tot} tadan ${tot - bad} toʻgʻri`) + (days != null ? ' · ' + T(`${days} days to the exam`, `imtihongacha ${days} kun`) : ''), days, wr, plan };
  };
  function mineCard(where) {
    const m = prepMine(); if (!m || !m.plan) return '';
    const p = m.plan, row = (ic, n, t) => `<li>${I(ic)}<b>${n}</b><span>${t}</span></li>`;
    return `<div class="card smine" id="sMine"><div class="pdl">${I('target')}${T('From your own results', 'Oʻz natijangiz boʻyicha')}</div>
      <h3>${m.head}</h3><p class="note">${m.fact.charAt(0).toUpperCase() + m.fact.slice(1)}.${m.wr > 1 ? ' ' + T(`Writing: ${m.wr} mistakes in your mistake book.`, `Writing: xato daftaringizda ${m.wr} ta xato.`) : ''}${m.days != null ? ' ' + T(`<b>${m.days} days</b> to your exam.`, `Imtihongacha <b>${m.days} kun</b>.`) : ''}</p>
      <p class="smh">${p.D > 10 ? p.D > 30 ? T(`What Max lets you do in ${p.D} days:`, `Max bilan ${p.D} kunda ulgurishingiz mumkin:`) : T(`What Pro or Max lets you do in ${p.D} days:`, `Pro yoki Max bilan ${p.D} kunda ulgurishingiz mumkin:`) : T(`What Premium lets you do in ${p.D} days:`, `Premium bilan ${p.D} kunda ulgurishingiz mumkin:`)}</p>
      <ul>${row('repeat', p.n, T(`${p.nm} tests`, `ta ${p.nm} testi`))}${row('pen-line', p.wr, T('Writing texts with feedback', 'ta Writing, feedback bilan'))}${row('clipboard-check', p.mk, T(p.mk > 1 ? 'full mocks' : 'full mock', 'ta toʻliq mock'))}</ul>
      ${where === 'res' ? `<button class="big spout" id="sMineGo">${I('star')}${T('See Premium', 'Premiumni koʻrish')} ${I('arrow-right')}</button>` : ''}
      <p class="smn">${T('A practice plan, not a promised score.', 'Bu mashq rejasi, ball kafolati emas.')}</p></div>`;
  }
  /* result pages: inline under the mistakes, never a pop-up; not on the first practice, homework, duel or level test */
  let mineFor = 0;
  window.sellResult = function (s) {
    if (window.PREP_FIX && PREP_FIX.mist) return; /* 2026-12-25: a free exercise on the mistakes stands here instead (brand/ux.js fixNow) */
    const E = s === 'r' ? RD.E : LS.E; if (!E || !E.rev || E.first || !/^(reading|rpart|listening|lpart)$/.test(E.back) || (typeof rdGuided === 'function' && rdGuided(E, s === 'r' ? 'rtest' : 'ltest'))) return;
    if ((store.get('patt', []) || []).length < 2) return;
    if (mineFor !== E.when) { if (store.get('mineDay', 0) === DAY()) return }
    const at = $q(s === 'r' ? '#rdRev' : '#lsRev'); if (!at || $q('#sMine')) return;
    const put = () => {
      if (prem() || !at.isConnected || $q('#sMine')) return;
      const h = mineCard('res'); if (!h) return;
      at.closest('.row').insertAdjacentHTML('afterend', h);
      if (mineFor !== E.when) { mineFor = E.when; store.set('mineDay', DAY()); ev('mine') }
      $q('#sMineGo').onclick = () => { ev('mine_go'); go('premium') };
    };
    /* rdSubmit clears RD.me after saving: ask the server again before calling a paying student "free" */
    if (typeof pmState === 'function') pmState().then(() => { if (typeof RD !== 'undefined' && RD.me) put() }).catch(() => { });
  };

  /* ================= 1. Premium page ================= */
  const FAQ = () => [
    [T('How do I pay?', 'Qanday toʻlayman?'), T('Choose a plan, transfer the sum to the card shown on the payment page with Click, Payme or any bank app, and send a screenshot of the receipt.', 'Tarifni tanlang, summani toʻlov sahifasidagi kartaga Click, Payme yoki istalgan bank ilovasi orqali oʻtkazing va chek skrinshotini yuboring.')],
    [T('When does it open?', 'Qachon ochiladi?'), T('The admin checks your receipt and your plan opens within 2 minutes. If your Telegram is linked, the bot tells you.', 'Admin chekingizni koʻrib chiqadi va tarifingiz 2 daqiqa ichida ochiladi. Telegram ulangan boʻlsa, bot sizga xabar beradi.')],
    typeof pmTiers === 'function' && pmTiers() ? [T('How do the plans differ?', 'Tariflar nimasi bilan farq qiladi?'), T('By time and by how much they open: the numbers are inside each card. Tests open in order, you choose the articles and grammar lessons yourself. Max opens everything'+(pmMax() ? ' and adds a weekly Writing check by the teacher' + (+pmMax().books ? ' and 4 mock books' : '') + ', free' : '')+'. If you take a bigger plan later, it opens at once and your remaining days are kept.', 'Muddati va nechta narsa ochilishi bilan: sonlari har bir kartaning ichida yozilgan. Testlar tartib bilan ochiladi, maqola va grammatika darslarini oʻzingiz tanlaysiz. Max hammasini ochadi'+(pmMax() ? ', har hafta ustoz Writing matningizni bepul tekshiradi' + (+pmMax().books ? ', 4 ta mock kitob ham sovgʻa' : '') : '')+'. Keyin kattaroq tarif olsangiz, u darhol ochiladi, qolgan kunlaringiz saqlanadi.')]
    : [T('How do the plans differ?', 'Tariflar nimasi bilan farq qiladi?'), T('Standard (10 days) opens 20 tests of every section. Pro (1 month) opens 50 and Max (3 months) opens all of them. Feedback: 1, 3 or up to 10 a day. If you take a bigger plan later, it opens at once and your remaining days are kept.', 'Standard (10 kun) har boʻlimdan 20 ta test ochadi, Pro (1 oy) 50 ta, Max (3 oy) hammasini. Feedback kuniga 1, 3 yoki 10 tagacha. Keyin kattaroq tarif olsangiz, u darhol ochiladi, qolgan kunlaringiz saqlanadi.')],
    ...(typeof pmOffer === 'function' && (pmOffer() || pmGuestOffer() || pmMaxBk()) ? [[T('How do I get the 4 books?', '4 ta kitobni qanday olaman?'), T('They come only with the Max (3-month) plan' + (pmMax() ? '' : ' bought during the offer') + '. When the admin confirms your payment, the CEFRprep bot sends the 4 PDFs to your Telegram. You can print them.', 'Kitoblar faqat ' + (pmMax() ? '' : 'taklif vaqtida olingan ') + 'Max (3 oylik) tarif bilan beriladi. Admin toʻlovni tasdiqlashi bilan CEFRprep boti 4 ta PDFni Telegramingizga yuboradi. Ularni chop etsangiz ham boʻladi.')]] : []),
    [T('Is money taken automatically every month?', 'Har oy pul avtomatik yechiladimi?'), T('No. Your card is never linked to the site. You pay yourself, only when you want to extend.', 'Yoʻq. Kartangiz saytga ulanmaydi. Uzaytirmoqchi boʻlsangizgina oʻzingiz toʻlaysiz.')],
    [T('What happens when it ends?', 'Muddat tugasa nima boʻladi?'), T('Your results, mistake book and words stay, and the free part stays open. If you extend early, the new days are added after the days you still have.', 'Natijalaringiz, xato daftari va soʻzlaringiz saqlanib qoladi, bepul qism ochiq qoladi. Erta uzaytirsangiz, yangi kunlar qolgan kunlaringiz ustiga qoʻshiladi.')],
    [T('Does it work on my phone?', 'Telefonda ishlaydimi?'), T('Yes: on the phone, on a computer and in Telegram (CEFRprep APP). One account, Premium everywhere.', 'Ha: telefonda, kompyuterda va Telegramdagi CEFRprep APPda. Bitta akkaunt, Premium hammasida.')],
  ];
  function steps() {
    const S = [['clipboard-list', T('Choose a plan', 'Tarifni tanlang')], ['credit-card', T('Transfer to the card', 'Kartaga oʻtkazing')], ['image', T('Send the receipt', 'Chekni yuboring')], ['circle-check', T('Everything opens', 'Hammasi ochiladi')]];
    return `<div class="card slst"><h3>${I('sparkles')}${T('How to get Premium', 'Premium qanday olinadi')}</h3><ol>${S.map((s, i) => `<li><span class="sln">${i + 1}</span><span class="sli">${I(s[0])}</span><b>${s[1]}</b></li>`).join('')}</ol></div>`;
  }
  function faq() {
    return `<div class="card sfaq"><h3>${I('circle-help')}${T('Questions', 'Savollar')}</h3>${FAQ().map((f, i) => `<details data-i="${i}"><summary>${f[0]}<span class="ar">${I('chevron-right')}</span></summary><p>${f[1]}</p></details>`).join('')}</div>`;
  }
  function decoratePremium() {
    const w = $q('.pmw'); if (!w || w.dataset.sell) return; w.dataset.sell = 1;
    const isP = prem();
    if (w.dataset.wait) return; /* the receipt is being checked: nothing to sell */
    if (!isP) {
      const mc = mineCard('pm'), g2 = w.querySelector('#pmPl'); if (mc && g2) { g2.insertAdjacentHTML('afterend', mc); ev('mine_pm') }
      const hd = w.querySelector('.pmhd');
      const n = examLeft();
      if (hd && n != null && !w.classList.contains('pmc')) hd.insertAdjacentHTML('beforeend', `<p class="sexam">${I('hourglass')}<span>${n === 0 ? T('Your exam is today. Good luck!', 'Imtihoningiz bugun. Omad!') : T(`<b>${n} days</b> to your exam. The personal plan spreads them day by day.`, `Imtihoningizgacha <b>${n} kun</b> qoldi. Shaxsiy reja shu kunlarni kunma-kun taqsimlaydi.`)}</span></p>`);
    }
    const det = w.querySelector('.pmdet');
    if (!isP) usage().then(U => { /* "your free part" meter (was a home card until 2026-12-15) */
      if (!U.length || cv() !== 'premium' || !w.isConnected || w.querySelector('#sFree')) return;
      const h = freeCard(U).replace(/<button class="sx"[^]*?<\/button>/, '').replace(/<p class="note">[^]*$/, '</div>');
      const at = w.querySelector('.slst') || w.querySelector('.sfaq'); if (at) at.insertAdjacentHTML('beforebegin', h); else w.insertAdjacentHTML('beforeend', h);
      ev('free');
    }).catch(() => { });
    const html = (isP || w.classList.contains('pmc') ? '' : steps()) + faq(); /* compact page (2026-12-14): no steps card */
    if (det) det.insertAdjacentHTML('beforebegin', html); else w.insertAdjacentHTML('beforeend', html);
    w.querySelectorAll('.sfaq details').forEach(d => d.addEventListener('toggle', () => { if (d.open) ev('faq' + d.dataset.i) }));
  }
  const oP = RV.premium;
  if (oP) RV.premium = async function () { const r = await oP.apply(this, arguments); try { if (cv() === 'premium') decoratePremium() } catch (e) { console.warn('sell', e) } return r };

  /* ================= 2 + 3. dashboard ================= */
  async function usage() {
    await Promise.race([loadMods(['listening', 'writing']), new Promise(r => setTimeout(r, 8000))]).catch(() => { }); /* the meter counts these two sections too */
    const U = [], wait = (f) => typeof f === 'function' ? Promise.race([f().catch(() => { }), new Promise(r => setTimeout(r, 5000))]) : null;
    try {
      await Promise.all([wait(window.lsState), wait(window.wrState)]);
      const done = (best, n, parts) => { if (best(n, 'mock')) return true; for (let p = 1; p <= parts; p++) if (best(n, 'part', p)) return true; return false };
      if (typeof rdBest === 'function' && typeof rdFree === 'function') { const f = rdFree(); let c = 0; for (let n = 1; n <= f; n++) if (done(rdBest, n, 5)) c++; U.push(['book-open', 'Reading', c, f, T('tests', 'test')]) }
      if (typeof lsBest === 'function' && typeof lsFree === 'function') { const f = lsFree(); let c = 0; for (let n = 1; n <= f; n++) if (done(lsBest, n, 6)) c++; U.push(['headphones', 'Listening', c, f, T('tests', 'test')]) }
      if (typeof wrState === 'function' && typeof wrFreeN === 'function') { const f = wrFreeN(); if (typeof WR !== 'undefined' && WR.me && WR.me.left != null) U.push(['pen-line', 'Writing', Math.max(0, f - WR.me.left), f, T('checks', 'tekshiruv')]) }
      if (typeof bank === 'function' && typeof partDone === 'function') { const F = typeof pmFreeN === 'function' ? pmFreeN() : 5, ids = (window.COUNTS || {}).topicIds, B = ids && ids.length >= F ? { topics: ids.slice(0, F).map(id => ({ id })) } : await bank().catch(() => null); /* COUNTS.topicIds avoids a 250 KB download on the dashboard */ if (B && B.topics) { const L = B.topics.slice(0, F); U.push(['mic', 'Speaking', L.filter(t => ['p11', 'p2', 'p3'].some(p => partDone(t.id, p))).length, L.length, T('topics', 'mavzu')]) } }
    } catch (e) { }
    return U;
  }
  function freeCard(U) {
    const used = U.reduce((a, u) => a + u[2], 0), all = U.reduce((a, u) => a + u[3], 0), pd = perDay();
    const head = used >= all ? T('Your free part is used up', 'Bepul qismingiz tugadi') : used ? T('Your free part', 'Bepul qismingiz') : T('Free to start', 'Bepul boshlang');
    return `<div class="card sfree" id="sFree"><button class="sx" aria-label="${T('Hide', 'Yashirish')}">${I('x')}</button><div class="pdl">${I('gift')}${head}</div>
     <div class="sfm">${U.map(u => `<div class="sfr"><span class="sfi">${I(u[0])}</span><span class="sfn">${u[1]}</span><i><b style="width:${u[3] ? Math.min(100, u[2] / u[3] * 100) : 0}%"></b></i><span class="sfc">${u[2]}/${u[3]} <small>${u[4]}</small></span></div>`).join('')}</div>
     <p class="note">${T('Premium: many more tests in every section, daily feedback and your own day-by-day plan.', 'Premium: har boʻlimda koʻproq test, har kuni feedback va kunma-kun shaxsiy reja.')}</p>
     <button class="big sgo spout">${I('star')}${T('What is in Premium', 'Premiumda nimalar bor')}${pd ? ` · ${T('from', 'kuniga')} ${som(pd)}${T('/day', '')}` : ''} ${I('arrow-right')}</button></div>`;
  }
  function endCard(M) {
    const now = Date.now(), u = M && M.until ? Date.parse(M.until) : NaN; if (!isFinite(u)) return '';
    const dt = new Date(u).toLocaleDateString('ru-RU'), left = Math.ceil((u - now) / 864e5), dl = Math.floor((u + 5 * 36e5) / 864e5) - DAY() /* calendar days in Tashkent */, hm = new Date(u + 5 * 36e5).toISOString().slice(11, 16);
    if (M.pay && M.pay.status === 'new') return ''; /* the new receipt is being checked */
    if (prem() && left <= 5 && left >= 0) return `<div class="card send" id="sEnd" data-k="exp"><span class="pdi" style="--c:#d97706">${I('hourglass')}</span><div><b>${dl <= 0 ? T(`Premium ends today at ${hm}`, `Premium bugun soat ${hm} da tugaydi`) : dl === 1 ? T('Premium ends tomorrow', 'Premium ertaga tugaydi') : T(`Premium ends in ${dl} days`, `Premium ${dl} kundan keyin tugaydi`)}</b><small class="note">${T(`Active until ${dt}. Extend now so your plan and reminders do not stop; the new days are added on top.`, `${dt} gacha. Rejangiz va eslatmalar toʻxtab qolmasligi uchun hozir uzaytiring, yangi kunlar ustiga qoʻshiladi.`)}</small></div><button class="pri prembtn sgo">${T('Extend', 'Uzaytirish')}</button></div>`;
    if (!prem() && u < now && now - u < 60 * 864e5) return `<div class="card send" id="sEnd" data-k="lapsed"><span class="pdi" style="--c:#d97706">${I('lock')}</span><div><b>${T('Your Premium has ended', 'Premiumingiz tugadi')}</b><small class="note">${T(`It ended on ${dt}. Your results and mistake book are saved: continue where you stopped.`, `${dt} kuni tugadi. Natijalaringiz va xato daftaringiz saqlangan: toʻxtagan joyingizdan davom eting.`)}</small></div><button class="pri prembtn sgo">${T('Continue', 'Davom ettirish')}</button></div>`;
    return '';
  }
  async function dash() {
    const me = typeof ME === 'function' ? ME() : null; if (!me || cv() !== 'home') return;
    try { if (typeof isT === 'function' && isT()) return } catch (e) { }
    if (typeof pmState === 'function') await Promise.race([pmState().catch(() => { }), new Promise(r => setTimeout(r, 6000))]);
    const slot = $q('#pdSlot'); if (cv() !== 'home' || !slot) return;
    const M = typeof RD !== 'undefined' ? RD.me : null;
    /* simplified home (2026-12-15): the ONLY Premium card on home, and only when Premium ends in ≤5 days or just ended.
       The free-part meter moved to the Premium page (decoratePremium). */
    const e = endCard(M);
    if (e && !$q('#sEnd')) {
      slot.insertAdjacentHTML('beforebegin', e);
      const c = $q('#sEnd'), k = c.dataset.k; ev(k);
      c.querySelector('.sgo').onclick = () => { ev(k + '_go'); go('premium') };
    }
  }
  const pe = window.prepExtra;
  window.prepExtra = function (where) {
    if (pe) try { pe.apply(this, arguments) } catch (e) { console.warn(e) }
    if (where === 'dashboard') setTimeout(() => dash().catch(e => console.warn('sell dash', e)), 0);
  };

  const st = document.createElement('style');
  st.textContent = `.smine{margin-top:14px;padding:16px 18px;border:1.5px solid var(--amb,#FFB547)}.smine .pdl{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:700;color:var(--amb-d,#a35f00)}.smine .pdl svg{width:16px;height:16px}.smine h3{margin:6px 0 4px;font-size:19px;line-height:1.25}.smine p{margin:0}.smine .smh{margin:12px 0 6px;font-weight:700;font-size:15px}
.smine ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}.smine li{display:grid;grid-template-columns:20px 34px 1fr;gap:8px;align-items:center;font-size:15px;line-height:1.35}.smine li svg{width:18px;height:18px;color:var(--amb-d,#a35f00)}.smine li b{font-size:18px;text-align:right}.smine .smn{margin-top:8px;font-size:13px;color:var(--mut)}
html .smine .spout{width:100%;margin-top:14px;justify-content:center;gap:6px;background:transparent!important;border:1.5px solid var(--amb)!important;color:var(--amb-d)!important;box-shadow:none!important;font-weight:800}.smine .spout svg{width:17px;height:17px}
.sexam{display:flex;gap:8px;align-items:center;margin:10px 0 0;padding:8px 12px;border-radius:12px;background:var(--soft);font-size:15px}.sexam svg{width:18px;height:18px;flex:none;color:var(--amb-d,#a35f00)}
.slst,.sfaq{margin-top:16px;padding:16px 18px}.slst h3,.sfaq h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:17px}.slst h3 svg,.sfaq h3 svg{width:20px;height:20px;color:var(--amb-d,#a35f00)}
.slst ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.slst li{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:12px 8px;border-radius:14px;background:var(--soft);font-size:14px;line-height:1.3}
.slst .sln{position:absolute;top:6px;left:8px;font-size:12px;font-weight:800;color:var(--mut)}.slst .sli{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--amb-s,#fff4df);color:var(--amb-d,#a35f00)}.slst .sli svg{width:20px;height:20px}
@media (max-width:560px){.slst ol{grid-template-columns:1fr 1fr}}
.sfaq details{border-top:1px solid var(--line)}.sfaq details:first-of-type{border-top:0}
.sfaq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700;font-size:15px;padding:12px 2px;min-height:44px}.sfaq summary::-webkit-details-marker{display:none}
.sfaq .ar{color:var(--mut);transition:transform .2s}.sfaq .ar svg{width:18px;height:18px;display:block}.sfaq details[open] .ar{transform:rotate(90deg)}.sfaq p{margin:0 2px 12px;color:var(--mut);font-size:15px;line-height:1.55}
.sfree{position:relative;margin-top:14px;padding:16px 18px;border:1.5px solid var(--amb,#FFB547)}.sfree .sx{position:absolute;top:3px;right:3px;width:44px;min-height:44px;padding:0;border-radius:99px;background:transparent;border:0;color:var(--mut)}
.sfm{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin:12px 0 8px}@media (max-width:560px){.sfm{grid-template-columns:1fr}}
.sfr{display:grid;grid-template-columns:24px 82px 1fr 104px;align-items:center;gap:8px;font-size:14px}.sfi svg{width:18px;height:18px;color:var(--mut)}.sfn{font-weight:700}
.sfr i{height:8px;border-radius:99px;background:var(--soft);overflow:hidden}.sfr i b{display:block;height:100%;border-radius:99px;background:var(--amb-g,#ffb547)}.sfc{font-weight:800;white-space:nowrap;text-align:right}.sfc small{font-weight:600;color:var(--mut)}
.sfree .note{margin:6px 0 12px}.sfree .sgo{width:100%}
html .sfree .spout{justify-content:center;gap:6px;background:transparent!important;border:1.5px solid var(--amb)!important;color:var(--amb-d)!important;box-shadow:none!important;font-weight:800}.sfree .spout svg{width:17px;height:17px;flex:none}
.send{display:flex;align-items:center;gap:14px;margin-top:14px;margin-bottom:14px;padding:14px 16px;border:1.5px solid var(--amb,#FFB547);background:var(--amb-s,#fff4df)}.send>div{flex:1;min-width:0}.send b{display:block;font-size:16px}.send small{display:block;margin-top:2px;font-size:14px;line-height:1.45}.send .sgo{flex:none}
@media (max-width:560px){.send{flex-wrap:wrap}.send .sgo{width:100%}}`;
  document.head.appendChild(st);
})();
