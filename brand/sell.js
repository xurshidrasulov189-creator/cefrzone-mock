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
  function ev(name) {
    try {
      if (typeof cloudOn !== 'function' || !cloudOn()) return;
      const d = localStorage.getItem('mls_dev'); if (!d) return;
      const me = typeof ME === 'function' ? ME() : null;
      rpc('track', { p_dev: d, p_view: ('s_' + name).slice(0, 30), p_src: localStorage.getItem('mls_src') || 'direct', p_mob: /Mobi|Android|iPhone/i.test(navigator.userAgent), p_sid: me && me.sid || null }).catch(() => { });
    } catch (e) { }
  }
  const som = n => (typeof pmSom === 'function' ? pmSom(n) : String(n) + ' soʻm');
  const days = p => (typeof pmD === 'function' ? pmD(p) : 30);
  /* the cheapest price per day among plans of a month or longer (rounded to 10 soʻm) */
  function perDay(p) {
    const P = typeof pmPlans === 'function' ? pmPlans() : [];
    if (!p) { const L = P.filter(x => days(x) >= 30); if (!L.length) return 0; p = L.reduce((a, b) => b.price / days(b) < a.price / days(a) ? b : a) }
    return days(p) ? Math.round(p.price / days(p) / 10) * 10 : 0;
  }
  const examLeft = () => { const ex = store.get('exam', null); if (!ex || !/^\d{4}-\d\d-\d\d$/.test(ex)) return null; const n = s2d(ex) - DAY(); return n >= 0 ? n : null };

  /* ================= 1. Premium page ================= */
  const FAQ = () => [
    [T('How do I pay?', 'Qanday toʻlayman?'), T('Choose a plan, transfer the sum to the card shown on the payment page with Click, Payme or any bank app, and send a screenshot of the receipt.', 'Tarifni tanlang, summani toʻlov sahifasidagi kartaga Click, Payme yoki istalgan bank ilovasi orqali oʻtkazing va chek skrinshotini yuboring.')],
    [T('When does it open?', 'Qachon ochiladi?'), T('As soon as the admin checks your receipt, every section opens. If your Telegram is linked, the bot tells you.', 'Admin chekingizni tekshirib tasdiqlashi bilan hamma boʻlim ochiladi. Telegram ulangan boʻlsa, bot sizga xabar beradi.')],
    [T('Is money taken automatically every month?', 'Har oy pul avtomatik yechiladimi?'), T('No. Your card is never linked to the site. You pay yourself, only when you want to extend.', 'Yoʻq. Kartangiz saytga ulanmaydi. Uzaytirmoqchi boʻlsangizgina oʻzingiz toʻlaysiz.')],
    [T('What happens when it ends?', 'Muddat tugasa nima boʻladi?'), T('Your results, mistake book and words stay, and the free part stays open. If you extend early, the new days are added after the days you still have.', 'Natijalaringiz, xato daftari va soʻzlaringiz saqlanib qoladi, bepul qism ochiq qoladi. Erta uzaytirsangiz, yangi kunlar qolgan kunlaringiz ustiga qoʻshiladi.')],
    [T('Does it work on my phone?', 'Telefonda ishlaydimi?'), T('Yes: on the phone, on a computer and in Telegram (CEFRprep APP). One account, Premium everywhere.', 'Ha: telefonda, kompyuterda va Telegramdagi CEFRprep APP’da. Bitta akkaunt, Premium hammasida.')],
  ];
  function steps() {
    const S = [['clipboard-list', T('Choose a plan', 'Tarifni tanlang')], ['credit-card', T('Transfer to the card', 'Kartaga oʻtkazing')], ['image', T('Send the receipt', 'Chekni yuboring')], ['circle-check', T('Everything opens', 'Hammasi ochiladi')]];
    return `<div class="card slst"><h3>${I('sparkles')}${T('How to get Premium', 'Premium qanday olinadi')}</h3><ol>${S.map((s, i) => `<li><span class="sln">${i + 1}</span><span class="sli">${I(s[0])}</span><b>${s[1]}</b></li>`).join('')}</ol></div>`;
  }
  function faq() {
    return `<div class="card sfaq"><h3>${I('circle-help')}${T('Questions', 'Savollar')}</h3>${FAQ().map((f, i) => `<details data-i="${i}"><summary>${f[0]}<span class="ar">▾</span></summary><p>${f[1]}</p></details>`).join('')}</div>`;
  }
  function decoratePremium() {
    const w = $q('.pmw'); if (!w || w.dataset.sell) return; w.dataset.sell = 1;
    const isP = prem();
    if (!isP) {
      const pd = perDay();
      const hd = w.querySelector('.pmhd');
      const n = examLeft();
      if (hd && n != null && !w.classList.contains('pmc')) hd.insertAdjacentHTML('beforeend', `<p class="sexam">${I('hourglass')}<span>${n === 0 ? T('Your exam is today. Good luck!', 'Imtihoningiz bugun. Omad!') : T(`<b>${n} days</b> to your exam. The personal plan spreads them day by day.`, `Imtihoningizgacha <b>${n} kun</b> qoldi. Shaxsiy reja shu kunlarni kunma-kun taqsimlaydi.`)}</span></p>`);
      const pl = $q('#pmPl');
      if (pl && pd) {
        pl.insertAdjacentHTML('afterend', `<p class="spd" id="sPd"></p>`);
        const upd = () => { const p = typeof pmSel === 'function' ? pmSel() : null, e = $q('#sPd'); if (e && p) e.innerHTML = `${I('coffee')}${T(`That is about <b>${som(perDay(p))}</b> a day`, `Bu kuniga taxminan <b>${som(perDay(p))}</b>`)}` };
        upd(); pl.addEventListener('click', () => setTimeout(upd, 0));
      }
    }
    const det = w.querySelector('.pmdet');
    const html = (isP || w.classList.contains('pmc') ? '' : steps()) + faq(); /* compact page (2026-12-14): no steps card */
    if (det) det.insertAdjacentHTML('beforebegin', html); else w.insertAdjacentHTML('beforeend', html);
    w.querySelectorAll('.sfaq details').forEach(d => d.addEventListener('toggle', () => { if (d.open) ev('faq' + d.dataset.i) }));
  }
  const oP = RV.premium;
  if (oP) RV.premium = async function () { const r = await oP.apply(this, arguments); try { if (cv() === 'premium') decoratePremium() } catch (e) { console.warn('sell', e) } return r };

  /* ================= 2 + 3. dashboard ================= */
  async function usage() {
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
    return `<div class="card sfree" id="sFree"><button class="sx" aria-label="${T('Hide', 'Yashirish')}">✕</button><div class="pdl">${I('gift')}${head}</div>
     <div class="sfm">${U.map(u => `<div class="sfr"><span class="sfi">${I(u[0])}</span><span class="sfn">${u[1]}</span><i><b style="width:${u[3] ? Math.min(100, u[2] / u[3] * 100) : 0}%"></b></i><span class="sfc">${u[2]}/${u[3]} <small>${u[4]}</small></span></div>`).join('')}</div>
     <p class="note">${T('Premium: 70 tests in every section, feedback on every answer and your own day-by-day plan.', 'Premium: har boʻlimda 70 tadan test, har javobga feedback va kunma-kun shaxsiy reja.')}</p>
     <button class="big sgo spout">${I('star')}${T('What is in Premium', 'Premiumda nimalar bor')}${pd ? ` · ${T('from', 'kuniga')} ${som(pd)}${T('/day', '')}` : ''} ${I('arrow-right')}</button></div>`;
  }
  function endCard(M) {
    const now = Date.now(), u = M && M.until ? Date.parse(M.until) : NaN; if (!isFinite(u)) return '';
    const dt = new Date(u).toLocaleDateString('ru-RU'), left = Math.ceil((u - now) / 864e5);
    if (prem() && left <= 5 && left >= 0) return `<div class="card send" id="sEnd" data-k="exp"><span class="pdi" style="--c:#d97706">${I('hourglass')}</span><div><b>${left <= 1 ? T('Premium ends tomorrow', 'Premium ertaga tugaydi') : T(`Premium ends in ${left} days`, `Premium ${left} kundan keyin tugaydi`)}</b><small class="note">${T(`Active until ${dt}. Extend now so your plan and reminders do not stop; the new days are added on top.`, `${dt} gacha. Rejangiz va eslatmalar toʻxtab qolmasligi uchun hozir uzaytiring, yangi kunlar ustiga qoʻshiladi.`)}</small></div><button class="pri prembtn sgo">${T('Extend', 'Uzaytirish')}</button></div>`;
    if (!prem() && u < now && now - u < 60 * 864e5) return `<div class="card send" id="sEnd" data-k="lapsed"><span class="pdi" style="--c:#d97706">${I('lock')}</span><div><b>${T('Your Premium has ended', 'Premiumingiz tugadi')}</b><small class="note">${T(`It ended on ${dt}. Your results and mistake book are saved: continue where you stopped.`, `${dt} kuni tugadi. Natijalaringiz va xato daftaringiz saqlangan: toʻxtagan joyingizdan davom eting.`)}</small></div><button class="pri prembtn sgo">${T('Continue', 'Davom ettirish')}</button></div>`;
    return '';
  }
  async function dash() {
    const me = typeof ME === 'function' ? ME() : null; if (!me || cv() !== 'home') return;
    try { if (typeof isT === 'function' && isT()) return } catch (e) { }
    if (typeof pmState === 'function') await Promise.race([pmState().catch(() => { }), new Promise(r => setTimeout(r, 6000))]);
    if (cv() !== 'home' || !$q('.pdg')) return;
    const anchor = () => $q('#pdToday') || $q('.pdg');
    const M = typeof RD !== 'undefined' ? RD.me : null;
    const e = endCard(M);
    if (e && !$q('#sEnd')) {
      ($q('.pdg') ? $q('.pdg').insertAdjacentHTML('afterend', e) : anchor().insertAdjacentHTML('beforebegin', e)); /* ending / ended Premium is urgent: show it right under the first cards */
      const c = $q('#sEnd'), k = c.dataset.k; ev(k);
      c.querySelector('.sgo').onclick = () => { ev(k + '_go'); if (typeof pmBuyGo === 'function') pmBuyGo(); else go('premium') };
    }
    if (e || prem() || (M && M.pay && M.pay.status === 'new')) return;
    if (Date.now() - (store.get('sfree_x', 0) || 0) < 3 * 864e5) return;
    const U = await usage(); if (!U.length || cv() !== 'home' || $q('#sFree') || !$q('.pdg')) return;
    /* home diet (2026-12-14): the meter shows before the first test ("Bepul boshlang") and again when the free part is used up; not in between */
    const used = U.reduce((a, u) => a + u[2], 0), all = U.reduce((a, u) => a + u[3], 0);
    if (used > 0 && used < all) return;
    anchor().insertAdjacentHTML('beforebegin', freeCard(U));
    const c = $q('#sFree'); ev('free');
    c.querySelector('.sgo').onclick = () => { ev('free_go'); go('premium') };
    c.querySelector('.sx').onclick = () => { store.set('sfree_x', Date.now()); ev('free_x'); c.remove() };
  }
  const pe = window.prepExtra;
  window.prepExtra = function (where) {
    if (pe) try { pe.apply(this, arguments) } catch (e) { console.warn(e) }
    if (where === 'dashboard') setTimeout(() => dash().catch(e => console.warn('sell dash', e)), 0);
  };

  const st = document.createElement('style');
  st.textContent = `.spd{display:flex;align-items:center;gap:6px;margin:8px 2px 0;font-size:14px;color:var(--mut)}.spd svg{width:16px;height:16px;color:var(--amb-d,#a35f00)}.spd b{color:var(--ink)}
.sexam{display:flex;gap:8px;align-items:center;margin:10px 0 0;padding:8px 12px;border-radius:12px;background:var(--soft);font-size:15px}.sexam svg{width:18px;height:18px;flex:none;color:var(--amb-d,#a35f00)}
.slst,.sfaq{margin-top:16px;padding:16px 18px}.slst h3,.sfaq h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:17px}.slst h3 svg,.sfaq h3 svg{width:20px;height:20px;color:var(--amb-d,#a35f00)}
.slst ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.slst li{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:12px 8px;border-radius:14px;background:var(--soft);font-size:14px;line-height:1.3}
.slst .sln{position:absolute;top:6px;left:8px;font-size:12px;font-weight:800;color:var(--mut)}.slst .sli{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--amb-s,#fff4df);color:var(--amb-d,#a35f00)}.slst .sli svg{width:20px;height:20px}
@media (max-width:560px){.slst ol{grid-template-columns:1fr 1fr}}
.sfaq details{border-top:1px solid var(--line)}.sfaq details:first-of-type{border-top:0}
.sfaq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700;font-size:15px;padding:12px 2px;min-height:44px}.sfaq summary::-webkit-details-marker{display:none}
.sfaq .ar{color:var(--mut);transition:transform .2s}.sfaq details[open] .ar{transform:rotate(180deg)}.sfaq p{margin:0 2px 12px;color:var(--mut);font-size:15px;line-height:1.55}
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
