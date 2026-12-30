/* CEFR ZONE — Premium tier: Free vs Premium page, Speaking topic limits, personal 1-month plan (questionnaire + daily tasks),
   plan-bot Telegram link. Loaded after reading/reading.js; uses its RD/rdState for the Premium flag and the main script's
   helpers (exported to window) at call time. */
var PM = { cfg: null, goal: undefined, gsid: null };
const PM_SK = {
  speaking: ['🎙', 'Speaking'], reading: ['📖', 'Reading'], listening: ['🎧', 'Listening'], writing: ['✍️', 'Writing'],
  grammar: ['📐', 'Grammar'], vocabulary: ['🔤', 'Vocabulary'], mock: ['⭐', 'Mock'], review: ['🔁', 'Takrorlash'],
};
const pmFreeN = () => +(PM.cfg?.free_topics ?? 5);
const pmFreePhr = () => +(PM.cfg?.free_phrases ?? 0);
const pmIsPrem = () => !!(typeof RD !== 'undefined' && RD.me && RD.me.premium);
/* plans and limits. Without `tiers` (the SQL is not run yet, or the last try failed) it is asked again, so nobody pays by an old text */
function pmCfg(force) {
  if (!cloudOn() || (!force && PM.cfg && !PM.bad && !pmStale() && (PM.cfg.tiers || Date.now() - (PM.at || 0) < 20000))) return Promise.resolve();
  if (PM.wait) return PM.wait;
  return PM.wait = rpc('prem_cfg', {}).then(c => { PM.cfg = c || {}; PM.at = Date.now(); PM.bad = 0; if (PM.cfg.sale && PM.cfg.sale.now) PM.skew = Date.parse(PM.cfg.sale.now) - Date.now(); try { PM.cfg.tiers ? localStorage.setItem('mls_pmtiers', JSON.stringify(PM.cfg.tiers)) : localStorage.removeItem('mls_pmtiers') } catch (e) { } })
    .catch(() => { PM.at = 0; if (PM.cfg && !PM.bad) return; PM.bad = 1; PM.cfg = { free_topics: 5 }; try { const t = JSON.parse(localStorage.getItem('mls_pmtiers') || 'null'); if (t) PM.cfg.tiers = t } catch (e) { } }).finally(() => { PM.wait = null });
}
window.pmCfg = pmCfg;
async function pmState(force) {
  const t = [];
  if (typeof rdState === 'function') t.push(rdState(force).catch(() => { }));
  t.push(pmCfg(force));
  await Promise.all(t);
  return pmIsPrem();
}
/* index of a topic in the bank: the first N topics are free */
const pmTopicLocked = (B, id) => { const i = (B?.topics || []).findIndex(t => t.id === id); return pmIsPrem() ? pmLim() && i >= pmLim() : i >= pmFreeN() };
/* Standard (10 days): 20 tests / topics of every section; 0 = no limit */
const pmLim = () => typeof premLim === 'function' ? premLim() : 0;

/* Premium plans: [{m: months, price}] or [{d: days, price}] (e.g. 10 days). Discount is against paying the 30-day price for the same time. */
const pmD = p => +(p && (p.d || p.m * 30)) || 0;
const pmSom = n => String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' soʻm';
/* never show "0 soʻm": last plans seen from the server, else the standard prices */
const PM_DEF_PLANS = [{ d: 10, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
/* ---------- New Year sale (Islamov 2026-12-30; tools/sale_1230.sql + sale_btn_1230.sql) ----------
   It opens when Islamov presses the button in his admin bot (prem_cfg.sale.go = that moment) and ends by the clock when 31 December ends, Tashkent
   time. Before the press nothing is shown. While it is on, the 7-hour offer is hidden and does not start. The server sets the price of a receipt. */
const PM_SALE_END = Date.parse('2027-01-01T00:00:00+05:00');
const pmSaleCfg = () => { if (window.SITE !== 'prep') return null; const s = PM.cfg && PM.cfg.sale; return s && s.go && s.p && s.to ? s : null };
/* not started yet: the settings are asked again after 3 minutes, so an open page finds the sale too */
const pmStale = () => Date.now() < PM_SALE_END && !(PM.cfg && PM.cfg.sale && PM.cfg.sale.go) && Date.now() - (PM.at || 0) > 18e4;
const pmNow = () => Date.now() + (PM.skew || 0);
const pmSale = () => { const s = pmSaleCfg(), t = pmNow(); return s && t >= Date.parse(s.from) && t < Date.parse(s.to) ? s : null };
const pmOff = p => p.was ? Math.round((1 - p.price / p.was) * 100) : 0;
/* the last whole day before a moment, e.g. 31.03.2027 */
const pmLast = t => new Date(Date.parse(t) - 1000).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric' });
const pmPromoLine = p => { const s = pmSale(), c = s && s.promo; return c && pmD(p) >= +c.d ? T(`+ promo code: ${+c.pct}% off the online course, any plan`, `+ promokod: Online course kursining istalgan tarifiga ${+c.pct}% chegirma`) : '' };
/* after midnight: money sent in time still counts for an hour, a refused receipt of the sale can be corrected (server: pay_request_d) */
function pmSaleLate() {
  const s = pmSaleCfg(), me = ME(); if (!s || !me || pmSale()) return null; const t = pmNow(), b = Date.parse(s.to), y = (typeof RD !== 'undefined' && RD.me && RD.me.pay) || {};
  if (t < b) return null; if (t < b + 36e5) return s;
  return y.status === 'no' && y.sale === s.id && +s.p[y.days] > 0 && Date.parse(y.at) < b + 36e5 && t < Date.parse(y.dec) + 1728e5 ? { ...s, re: 1, p: { [y.days]: s.p[y.days] } } : null;
}
/* the usual prices (a price with `was` is today's sale price) */
function pmPlansRaw() {
  const ok = L => (L || []).map(p => p && p.was ? { ...p, price: p.was, was: undefined } : p).filter(p => p && pmD(p) > 0 && p.price > 0).sort((a, b) => pmD(a) - pmD(b));
  let P = ok(PM.cfg?.plans);
  if (P.length) { try { localStorage.setItem('mls_pmplans', JSON.stringify(P)) } catch (e) { } return P }
  try { P = ok(JSON.parse(localStorage.getItem('mls_pmplans') || '[]')) } catch (e) { P = [] }
  if (P.length) return P;
  const one = typeof RD !== 'undefined' && RD.cfg?.price;
  return one > 0 ? [{ m: 1, price: one }] : PM_DEF_PLANS;
}
/* ---------- the 3-month offer (2026-12-22, Islamov; tools/offer_1222.sql) ----------
   One REAL window per student (7 hours since 2026-12-23), kept on the server: it starts when the payment page is first opened, or the
   Premium page by a student who has at least one result, and never restarts. PM.of = what the server answered + `end` (the deadline on this device's clock). Before the SQL is
   run, or when the offer is off, everything shows the normal prices. The server decides the price of a receipt itself. */
async function pmOfferLoad(start) {
  if (window.SITE !== 'prep' || !cloudOn()) return;
  const me = ME(); if (pmSale()) start = false;
  try {
    const ask = s => rpc('prem_offer', { p_sid: me ? me.sid : null, p_pin: me ? me.pin : null, p_start: !!s });
    let r = await ask(start) || {};
    if (me && !start && r.state === 'none' && !r.v) r = await ask(true) || {}; /* server without the "wait" state (before sales_1223.sql): as before */
    PM.of = { ...r, sid: me ? me.sid : null, end: r.ends ? Date.now() + (Date.parse(r.ends) - Date.parse(r.now)) : 0 };
  } catch (e) { if (!PM.of || PM.of.sid !== (me ? me.sid : null)) PM.of = null }
}
function pmOffer() {
  const o = PM.of, me = ME(); if (!o || pmSale() || o.sid !== (me ? me.sid : null)) return null;
  return o.state === 'retry' || (o.state === 'on' && Date.now() < o.end) ? o : null;
}
/* logged in, no result yet: the hours have not begun, the payment page starts them */
const pmWaitOffer = () => { const o = PM.of, me = ME(); return me && o && !pmSale() && o.state === 'wait' && o.sid === me.sid ? o : null };
const pmGuestOffer = () => !ME() && !pmSale() && PM.of && PM.of.state === 'guest' ? PM.of : null;
function pmPlans() { const P = pmPlansRaw(), o = pmOffer(), s = pmSale(); if (s) return P.map(p => { const x = +s.p[pmD(p)]; return x > 0 && x < p.price ? { ...p, was: p.price, price: x, sale: 1 } : p }); return o ? P.map(p => pmD(p) === +o.d && o.price < p.price ? { ...p, was: p.price, price: o.price } : p) : P }
const pmEnd = () => { const s = pmSale(); return s ? Date.parse(s.to) - (PM.skew || 0) : (PM.of || {}).end };
const pmLeft = () => { const s = Math.max(0, Math.ceil((pmEnd() - Date.now()) / 1000)) || 0, z = n => String(n).padStart(2, '0'); return z(Math.floor(s / 3600)) + ':' + z(Math.floor(s / 60) % 60) + ':' + z(s % 60) };
const pmClock = () => `<b class="ptclk" data-pmt>${pmBoxes()}</b>`;
const pmBoxes = () => pmLeft().split(':').map(x => `<i>${x}</i>`).join(':');
let pmTk = 0;
/* ticks every [data-pmt] on the page; onEnd draws the prices again whenever the sale or the offer begins or ends */
const pmPhase = () => (pmSale() ? 's' : '') + (pmOffer() ? 'o' : '') + (pmSaleLate() ? 'l' : '');
let pmAsked = 0;
function pmTick(onEnd) {
  clearInterval(pmTk); const ph = pmPhase(), v = curViewIs();
  pmTk = setInterval(() => {
    if (curViewIs() !== v) return clearInterval(pmTk);
    if (pmStale() && Date.now() - pmAsked > 18e4 && !document.hidden) { pmAsked = Date.now(); pmCfg() }
    if (pmPhase() !== ph) { clearInterval(pmTk); if (onEnd) onEnd(); return pmTick(onEnd) }
    document.querySelectorAll('[data-pmt]').forEach(x => x.innerHTML = pmBoxes());
  }, 1000);
}
const PM_BK = ['Listening', 'Reading', 'Writing', 'Speaking'];
const pmBkImg = (n, page) => `<img src="premium/books/${n.toLowerCase()}${page ? '_p' : ''}.webp?v=1" width="${page ? 480 : 400}" height="${page ? 679 : 566}" alt="${page ? T(`A page from the ${n} book`, `${n} kitobidan bir sahifa`) : n + ' 30 Mocks'}" decoding="async" fetchpriority="low">`;
/* the moving strip of books at the bottom of the Premium page (same idea as the results strip on the landing) */
function pmBooksStrip() {
  const L = PM_BK.map(n => `<figure>${pmBkImg(n)}<figcaption><b>${n}</b>${T('30 mocks', '30 ta mock')}</figcaption></figure><figure>${pmBkImg(n, 1)}<figcaption><b>${n}</b>${T('inside', 'ichidan')}</figcaption></figure>`).join('');
  return `<section class="ptbs"><h2>${T('The 4 bonus books', 'Bonusdagi 4 ta kitob')}</h2><p class="note">${T('30 mocks in each. These tests are not on the platform. They come to your Telegram as PDF.', 'Har birida 30 ta mock. Bu testlar platformada yoʻq. PDF boʻlib Telegramingizga keladi.')}</p>
   <div class="ptm" tabindex="0" role="group" aria-label="${T('Pictures of the books', 'Kitoblar rasmlari')}"><div class="ptmt"><div class="ptms">${L}</div><div class="ptms" aria-hidden="true">${L}</div></div></div></section>`;
}
/* plan names (2026-12-22, Islamov): Standard = 10 days, Pro = 1 month, Max = 3 months */
const pmName = p => { const d = pmD(p); return d < 30 ? 'Standard' : d < 90 ? 'Pro' : 'Max' };
const PM_LIM = 20; /* tests of every section in Standard before tools/tiers_1223.sql is run; after it the numbers come from the server (pmTier) */
/* what each plan opens (2026-12-23, Islamov): app_pay.tiers through prem_cfg. null = the SQL is not run yet: the old texts and the old rules */
const pmTierN = p => { const d = pmD(p); return d < 30 ? 1 : d < 90 ? 2 : 3 };
const pmTiers = () => PM.cfg?.tiers && PM.cfg.tiers['1'] && PM.cfg.tiers['2'] ? PM.cfg.tiers : null;
const pmTier = n => pmTiers() && (n < 3 ? pmTiers()[n] : {});
/* one more line under "the daily feedback is used up" */
const pmFbMore = () => { const P = window.planNow && planNow(), t = pmTiers(); return P && t && planCap('fb') != null ? ' ' + (P.t === 1 ? T(`Pro gives ${t['2'].fb} a day, Max up to 10.`, `Pro tarifida kuniga ${t['2'].fb} ta, Maxda 10 tagacha.`) : T('Max gives up to 10 a day.', 'Max tarifida kuniga 10 tagacha.')) : '' };
window.pmFbMore = pmFbMore;
/* what comes free with every Max (2026-12-23, Islamov): one Writing text a week read by the teacher (usual price 50 000) and the 4 mock
   books (316 000 = 4 x 79 000, PM_BKP; the server only says whether all 4 files are in the bot). The rest comes from prem_cfg.max; null = the new SQL is not run yet, nothing of this is shown or promised */
const PM_TCH = { name: 'Xurshidbek Rasulov', cefr: 71, ielts: '7.5', yrs: 3.5 };
const pmMax = () => pmTiers() && PM.cfg.max && +PM.cfg.max.check ? PM.cfg.max : null;
const PM_BKP = 316000; /* 4 books, 79 000 each (Islamov 2026-12-30; it was 120 000) */
const pmMaxBk = () => { const m = pmMax(); return m && +m.books && !(PM.of && PM.of.books === 'own' && ME() && PM.of.sid === ME().sid) ? PM_BKP : 0 };
const pmZero = n => `<span class="ptvp"><s aria-label="${T('usual price', 'asl narxi')} ${pmSom(n)}">${pmSom(n)}</s><b>${T('free', 'bepul')}</b></span>`;
function pmGift(d) {
  const m = pmMax(); if (!m) return ''; const w = Math.floor(d / 7), bk = pmMaxBk(), sum = w * m.check + bk;
  return `<div class="ptus"><span class="ptuk">${pmI('gift', '🎁')} ${T('Free, only in Max', 'Faqat Maxda, bepul')}</span>
   <div class="ptvr"><span class="ptvi">${pmI('pen-line', '✍️')}</span><b>${T('The teacher checks your Writing', 'Writingingizni ustoz tekshiradi')}<small>${T('one text a week, with personal feedback', 'haftasiga 1 ta, shaxsiy feedback')}</small></b>${pmZero(m.check)}</div>
   <p class="ptuc"><b>${PM_TCH.name}</b> · CEFR ${PM_TCH.cefr} · IELTS ${PM_TCH.ielts} · ${T(`${PM_TCH.yrs} years`, `${String(PM_TCH.yrs).replace('.', ',')} yil tajriba`)}</p>
   ${bk ? `<div class="ptvr ptvl"><span class="ptvk">${pmBkImg('Writing')}</span><b>${T('4 mock books', '4 ta mock kitob')}<small>${T('120 new mocks, PDF in Telegram', '120 ta yangi mock, PDF')}</small></b>${pmZero(bk)}</div>` : ''}
   <div class="ptvt"><span>${T(`${w} checks${bk ? ' + 4 books' : ''}`, `${w} tekshiruv${bk ? ' + 4 kitob' : ''}`)}</span><s>${pmSom(sum)}</s><b>0 soʻm</b></div></div>`;
}
/* the list inside a plan card */
function pmTierList(p, N, li) {
  const n = pmTierN(p), c = pmTier(n), sm = +((window.COUNTS || {}).speakingMocks) || 70;
  if (n === 3) return li(1, T('Every test and mock open', 'Hamma test va mocklar')) + li(1, T(`${N.gr} grammar lessons, 10 special`, `${N.gr} ta grammatika darsi, 10 tasi maxsus`)) + li(1, T(`All ${N.ar} articles`, `${N.ar} ta maqola`)) + li(1, T('Up to 10 feedbacks a day', 'Kuniga 10 ta feedback')) + li(1, T('Personal plan', 'Shaxsiy reja'));
  return li(1, c.mock != null ? T(`${c.mock} full mocks`, `${c.mock} ta toʻliq mock`) : T(`${c.test} full mocks`, `${c.test} ta toʻliq mock`)) + li(1, T(`${Math.min(sm, c.smock)} Speaking mocks`, `${Math.min(sm, c.smock)} ta Speaking mock`)) + li(1, T(`Feedback: ${c.fb} a day`, `Kuniga ${c.fb} ta feedback`)) + li(1, T(`${c.art} articles, you choose`, `${c.art} ta maqola`)) + li(1, T(`${c.gr} grammar lessons`, `${c.gr} ta grammatika darsi`)) + li(1, T('Personal plan', 'Shaxsiy reja'));
}
function pmCounts() {
  const C = window.COUNTS || {}, n = (f, k, d) => { try { return +f() || +C[k] || d } catch (e) { return +C[k] || d } };
  return { rd: n(() => RD.n, 'reading', 70), ls: n(() => LS.n, 'listening', 70), wr: n(() => WR.tests.length, 'writing', 70), sp: n(() => 0, 'speakingTopics', 30), gr: n(() => 0, 'grammar', 30), ar: n(() => 0, 'articles', 150) };
}
/* three plan cards side by side, everything a plan gives is inside its card. On a phone the three names stay in one row
   (.ptsg) and the cards slide under them (pmCardsBind) */
function pmCards(prem) {
  const P = pmPlans(), o = pmOffer(), g = pmGuestOffer() || pmWaitOffer(), bk = o || g, rec = window.pmRec ? pmRec() : null, base = P.find(x => pmD(x) === 30), N = pmCounts();
  /* highlighted card: the plan that fits the exam date (brand/boost.js), else the offer / 3 months. The offer itself always stays on its own plan (offD) */
  const has = d => P.some(p => pmD(p) === d), offD = bk ? +bk.d : 0, hotD = rec && has(rec.d) ? rec.d : has(offD || 90) ? offD || 90 : pmD(P[P.length - 1]);
  const li = (ok, t) => `<li class="${ok ? '' : 'no'}">${pmI(ok ? 'check' : 'x', ok ? '✓' : '✕')}<span>${t}</span></li>`;
  const T4 = [['book-open', '📖', N.rd, 'Reading', T('tests', 'test')], ['headphones', '🎧', N.ls, 'Listening', T('tests', 'test')], ['pen-line', '✍️', N.wr, 'Writing', T('tests', 'test')], ['mic', '🎙', N.sp, 'Speaking', T('topics + 70 mocks', 'mavzu + 70 mock')]];
  return `<div class="ptsg">${P.map(p => `<button type="button" data-to="${pmD(p)}" aria-pressed="${pmD(p) === hotD}" class="${pmD(p) === hotD ? 'on' : ''}"><b>${pmName(p)}</b><small>${pmLen(p)}</small><span>${pmSom(p.price).replace(' soʻm', '')}</span></button>`).join('')}</div><div class="ptr">${P.map(p => {
    const d = pmD(p), hot = d === hotD, off = d === offD, of = off && o, gs = off && g, save = base && d > 30 ? Math.round(base.price * d / 30 - p.price) : 0, nm = pmName(p), lim = d < 30, tr = pmTier(pmTierN(p)), cap = tr && tr.test;
    return `<article class="card ptc${hot ? ' hot' : ''}" data-d="${d}"><span class="pttag${p.sale ? ' ptsl' : ''}">${p.sale ? T('New Year price', 'Yangi yil narxi') : hot && rec ? T(`Fits you: ${rec.n} days to the exam`, `Sizga mos: imtihongacha ${rec.n} kun`) : of ? T('A discount for you', 'Siz uchun chegirma') : hot || d >= 90 ? T('Best value', 'Eng foydali') : lim ? T('To start with', 'Boshlab koʻrish uchun') : tr ? T('For steady practice', 'Muntazam tayyorgarlik uchun') : T('All tests open', 'Hamma testlar ochiq')}</span>
     <div class="pthd"><h2><span class="ptic">${lim ? pmI('zap', '⚡') : d < 90 ? pmI('calendar-days', '📅') : pmI('crown', '👑')}</span><span>${nm}<small>${pmLen(p)}</small></span></h2><div class="ptpr">${p.was ? `<s>${pmSom(p.was)}</s>` : ''}<b>${pmSom(p.price)}</b>${p.sale ? `<span class="pmdisc">−${pmOff(p)}%</span>` : ''}<small>${save > 0 ? T(`${pmSom(save)} less than paying monthly`, `oyma-oy toʻlashdan ${pmSom(save)} arzon`) : T(`one payment for ${d} days`, `${d} kun uchun bitta toʻlov`)}</small></div></div>
     ${d >= 90 ? pmGift(d) : ''}
     <div class="pt4">${T4.map((t, i) => { const m = tr ? cap || 999 : lim ? PM_LIM : 999, x = Math.min(m, t[2]); return `<div style="--i:${i}"><i>${pmI(t[0], t[1])}</i><b>${x < t[2] ? `${x}<small>/${t[2]}</small>` : t[2]}</b><span>${t[3]} <em>${tr && i === 3 ? T('topics', 'mavzu') : t[4]}</em></span></div>` }).join('')}</div>
     <ul>${tr ? pmTierList(p, N, li) + (pmMax() ? (d < 90 ? li(0, T('No teacher check or books', 'Ustoz tekshiruvi va kitoblar yoʻq')) : '') : bk && !off ? li(0, T('No bonus books', 'Bonus kitoblar yoʻq')) : '') : `${d > 30 ? li(1, T(`Everything in Pro, for ${d} days`, `Prodagi hamma narsa, ${d} kun davomida`)) : ''}${d > 30 && bk ? '' : `${li(1, T('Full mocks with timing', 'Vaqt bilan toʻliq mocklar'))}${li(1, T('Feedback, up to 10 a day', 'Feedback, kuniga 10 tagacha'))}${li(1, T('Personal day-by-day plan', 'Kunma-kun shaxsiy reja'))}${li(1, T(`${N.ar} articles with word lists`, `${N.ar} ta maqola, soʻzlari bilan`))}${li(1, T(`${N.gr} grammar lessons`, `${N.gr} ta grammatika darsi`))}`}${bk && !off ? li(0, T('No bonus books', 'Bonus kitoblar yoʻq')) : ''}`}</ul>
     ${(of || gs) && !pmMax() ? `<div class="ptbk"><div class="ptbt"><span>${T('Bonus, free', 'Bonus, bepul')}</span><b>${T('4 full mock books', '4 ta toʻliq mock kitob')}</b><small>${T('120 mocks that are not on the platform', 'Platformada yoʻq 120 ta mock')}</small></div><div class="ptbi">${PM_BK.map(n => pmBkImg(n)).join('')}</div></div>` : ''}
     ${p.sale ? `${pmPromoLine(p) ? `<p class="ptpc">${pmI('gift', '🎁')}<span>${pmPromoLine(p)}</span></p>` : ''}<div class="ptt" role="timer" aria-live="off"><span>${T('Sale ends in', 'Chegirma tugashiga')}</span>${pmClock()}<small>${T(`Until the end of ${pmLast(pmSale().to)}. After that: ${pmSom(p.was)}`, `${pmLast(pmSale().to)} oxirigacha. Keyin ${pmSom(p.was)}`)}</small></div>` : ''}
     ${of ? (o.state === 'on' ? `<div class="ptt" role="timer" aria-live="off"><span>${T('Offer ends in', 'Taklif tugashiga')}</span>${pmClock()}<small>${pmMax() ? T(`After that: ${pmSom(p.was)}`, `Keyin ${pmSom(p.was)}`) : T(`After that: ${pmSom(p.was)}, without the books`, `Keyin ${pmSom(p.was)}, kitoblarsiz`)}</small></div>` : `<div class="ptt"><span>${T('Your offer is kept: send the corrected receipt within 48 hours.', 'Taklifingiz saqlangan: tuzatilgan chekni 48 soat ichida yuboring.')}</span></div>`) : ''}
     ${gs ? `<div class="ptt"><span>${ME() ? T(`From the moment you open the payment page, for ${+g.h} hours this plan is <b>${pmSom(g.price)}</b>${pmMax() ? '' : ' with the books'}.`, `Toʻlov sahifasini ochganingizdan boshlab ${+g.h} soat davomida bu tarif <b>${pmSom(g.price)}</b>${pmMax() ? '' : ', kitoblari bilan'}.`) : T(`Sign up free: for ${+g.h} hours this plan is <b>${pmSom(g.price)}</b>${pmMax() ? '' : ' with the books'}.`, `Bepul roʻyxatdan oʻting: ${+g.h} soat davomida bu tarif <b>${pmSom(g.price)}</b>${pmMax() ? '' : ', kitoblari bilan'}.`)}</span></div>` : ''}
     <button type="button" class="big ${hot ? 'pri prembtn' : 'ptb'} pmbuy" data-pm="${d}">${gs && !ME() ? T('Sign up and get the offer', 'Roʻyxatdan oʻtib, taklifni olish') : prem ? T(`Extend with ${nm}`, `${nm} bilan uzaytirish`) : T(`Get ${nm}`, `${nm} tarifini olish`)}</button></article>`;
  }).join('')}</div>`;
}
/* phone: the row of names and the sliding cards follow each other; opens on the highlighted plan */
function pmCardsBind() {
  const sg = document.querySelector('.ptsg'), r = document.querySelector('.ptr'); if (!sg || !r) return;
  const B = [...sg.children], C = [...r.children], mark = i => B.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i) }) || fit(i);
  /* phone: the row is as tall as the card on screen (the shorter plans had an empty hole under them) */
  const fit = i => { const c = C[i]; if (!c) return; if (r.scrollWidth <= r.clientWidth + 4) { r.style.height = r.style.overflowY = ''; return } const s = getComputedStyle(r); r.style.overflowY = 'hidden'; r.style.height = c.offsetHeight + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + 'px' };
  const to = (i, sm) => r.scrollTo({ left: C[i].offsetLeft - C[0].offsetLeft, behavior: sm ? 'smooth' : 'auto' });
  B.forEach((b, i) => b.onclick = () => { mark(i); to(i, !matchMedia('(prefers-reduced-motion:reduce)').matches) });
  r.onscroll = () => { const w = C[1] ? C[1].offsetLeft - C[0].offsetLeft : 1; if (r.scrollWidth > r.clientWidth + 4) mark(Math.max(0, Math.min(C.length - 1, Math.round(r.scrollLeft / w)))) };
  const h0 = Math.max(0, C.findIndex(c => c.classList.contains('hot'))), refit = () => { if (r.isConnected) fit(Math.max(0, B.findIndex(b => b.classList.contains('on')))) };
  to(h0); fit(h0); setTimeout(refit, 1200); if (pmCardsBind.fit) removeEventListener('resize', pmCardsBind.fit); addEventListener('resize', pmCardsBind.fit = refit);
}
/* the student's own books: paid (get them) or waiting for the admin */
function pmMyBooks() {
  const o = PM.of; if (!o || !o.books || !ME() || o.sid !== ME().sid) return '';
  return `<div class="card ptmy"><div><b>${o.books === 'own' ? T('Your 4 mock books', '4 ta mock kitobingiz') : T('Your 4 mock books come after the payment is confirmed', 'Toʻlov tasdiqlangach 4 ta mock kitobingiz keladi')}</b><small class="note">${o.tg ? T('The bot sends them to your Telegram as PDF.', 'Bot ularni PDF qilib Telegramingizga yuboradi.') : T('Connect Telegram: the bot sends them there as PDF.', 'Telegramni ulang: bot ularni PDF qilib oʻsha yerga yuboradi.')}</small></div>${o.books === 'own' || !o.tg ? `<button type="button" class="big" id="pmBkGo">${o.tg ? T('Get them in Telegram', 'Telegramda olish') : T('Connect Telegram', 'Telegramga ulash')}</button>` : ''}</div>`;
}
/* the promo code that came with Max on the day of the sale: it works by itself on the course page (brand/course.js) */
const pmMyPromo = c => c && c.code ? `<div class="card ptmy"><div><b>${T(`Your promo code: ${esc(c.code)}`, `Promokodingiz: ${esc(c.code)}`)}</b><small class="note">${T(`${+c.pct}% off any plan of the online course, until ${pmLast(c.until)}. It is tied to your account: the price is lowered by itself when you pay for the course.`, `Online course kursining istalgan tarifiga ${+c.pct}% chegirma, ${pmLast(c.until)} gacha. Kod akkauntingizga bogʻlangan: kursga toʻlaganda narx oʻzi tushadi.`)}</small></div><button type="button" class="big" data-go="course">${T('Open the course', 'Kursni koʻrish')}</button></div>` : '';
function pmMyBooksBind() {
  const b = $('#pmBkGo'); if (!b) return; const me = ME(); let url = '';
  /* the link is made before the tap: phones block a window opened after a wait */
  rpc('student_tg', { p_sid: me.sid, p_pin: me.pin }).then(t => { if (t && t.bot) url = 'https://t.me/' + t.bot + '?start=' + (t.linked ? 'kitob' : 's_' + t.code) }).catch(() => { });
  b.onclick = () => { if (!url) return go('account'); const W = window.Telegram && Telegram.WebApp; if (W && W.initData && W.openTelegramLink) W.openTelegramLink(url); else window.open(url, '_blank', 'noopener') };
}
function pmDisc(p, P) { const b = (P || pmPlans()).find(x => pmD(x) === 30); if (!b || pmD(p) <= 30) return 0; return Math.max(0, Math.round((1 - p.price / (b.price * pmD(p) / 30)) * 100)) }
const pmMon = m => m === 1 ? T('1 month', '1 oy') : T(m + ' months', m + ' oy');
const pmPer = p => pmD(p) === 30 ? pmSom(p.price) + ' / ' + T('month', 'oy') : pmSom(p.price) + ' / ' + pmLen(p);
const pmLen = p => { const d = pmD(p); return d % 30 ? T(d + ' days', d + ' kun') : pmMon(d / 30) };
function pmSel() { const P = pmPlans(), d = +store.get('pmPlanD', 0) || +store.get('pmPlan', 0) * 30; const r = !d && window.pmRec ? pmRec() : null; return P.find(p => pmD(p) === (r ? r.d : d)) || P.find(p => pmD(p) === 90) || P[P.length - 1] }
function pmPlansHTML(sel) { const P = pmPlans(), best = P.reduce((a, p) => pmDisc(p, P) > pmDisc(a, P) ? p : a, P[0]);
  return `<div class="pmplans">${P.map(p => { const d = pmDisc(p, P); return `<button type="button" class="pmpl ${pmD(p) === pmD(sel) ? 'on' : ''}" data-pm="${pmD(p)}"><span class="rd"></span><span class="pn"><span class="pnw">${pmName(p)} · ${pmLen(p)}</span>${d || p.sale ? `<span class="pmbdg">${p.sale ? `<span class="pmdisc">−${pmOff(p)}%</span>` : p.was ? '' : `<span class="pmdisc">−${d}%</span>`}${d && p === best ? `<span class="pmbest">${T('best value', 'eng foydali')}</span>` : ''}</span>` : ''}<small>${pmD(p) > 30 ? `<span class="pnw">${T(`${pmSom(Math.round(p.price / (pmD(p) / 30) / 1000) * 1000)} a month`, `oyiga ${pmSom(Math.round(p.price / (pmD(p) / 30) / 1000) * 1000)}`)}</span>` + (d ? ` <span class="pnw">· ${T('you save', 'tejaysiz')} ${pmSom(Math.round(P.find(x => pmD(x) === 30).price * pmD(p) / 30 - p.price))}</span>` : '') : pmD(p) < 30 ? T('Try Premium at a low price', 'Premiumni arzon narxda sinab koʻring') : pmD(p) + ' ' + T('days', 'kun')}</small>${pmMax() && pmD(p) >= 90 ? `<small class="ptpk">${pmI('gift', '🎁')} ${T(`+ weekly teacher check${pmMaxBk() ? ' and 4 mock books' : ''}, free`, `+ har hafta ustoz tekshiruvi${pmMaxBk() ? ' va 4 ta mock kitob' : ''} bepul`)}</small>` : p.was && !p.sale ? `<small class="ptpk">${pmI('gift', '🎁')} ${T('+ 4 mock books, free', '+ 4 ta mock kitob bepul')}</small>` : ''}${p.sale && pmPromoLine(p) ? `<small class="ptpk">${pmI('gift', '🎁')} ${pmPromoLine(p)}</small>` : ''}</span><span class="pp">${p.was ? `<s>${pmSom(p.was)}</s>` : ''}${pmSom(p.price)}</span></button>` }).join('')}</div>${pmSale() ? `<p class="ptln">${T('New Year sale ends in', 'Yangi yil chegirmasi tugashiga')} ${pmClock()}</p>` : pmSaleLate() ? `<div class="ptln ptgr"><span>${pmSaleLate().re ? T('Your sale receipt was not confirmed. If you paid the sale price, send the corrected receipt: the price is kept.', 'Chegirma vaqtidagi chekingiz tasdiqlanmadi. Chegirma narxini toʻlagan boʻlsangiz, tuzatilgan chekni yuboring: narx saqlanadi.') : T('The New Year sale has ended. Did you transfer the money before midnight? Send the receipt within an hour and the sale price counts.', 'Yangi yil chegirmasi tugadi. Pulni yarim tungacha oʻtkazganmidingiz? Chekni bir soat ichida yuborsangiz, chegirma narxi hisobga olinadi.')}</span>${P.filter(p => +pmSaleLate().p[pmD(p)] > 0).map(p => `<button type="button" data-late="${pmD(p)}">${T(`I have paid ${pmSom(pmSaleLate().p[pmD(p)])} for ${pmName(p)}`, `${pmName(p)} uchun ${pmSom(pmSaleLate().p[pmD(p)])} oʻtkazganman`)}</button>`).join('')}</div>` : pmOffer()?.state === 'on' ? `<p class="ptln">${T('Offer ends in', 'Chegirma tugashiga')} ${pmClock()}</p>` : pmGrace() ? `<div class="ptln ptgr"><span>${T(`The offer has ended, the price is ${pmSom(pmPlansRaw().find(p => pmD(p) === +PM.of.d)?.price)} now. Did you already transfer ${pmSom(PM.of.price)} in time? It counts, with the books, if the receipt arrives within an hour.`, `Taklif vaqti tugadi, endi narx ${pmSom(pmPlansRaw().find(p => pmD(p) === +PM.of.d)?.price)}. ${pmSom(PM.of.price)}ni vaqtida oʻtkazib boʻlganmisiz? Chekni bir soat ichida yuborsangiz, kitoblari bilan hisobga olinadi.`)}</span><button type="button" id="pmGr">${T(`I have already paid ${pmSom(PM.of.price)}`, `Ha, ${pmSom(PM.of.price)} oʻtkazganman`)}</button></div>` : ''}` }
/* the hour after the window: the price is normal again, but money already sent at the offer price still counts (server: pay_request_d) */
const pmGrace = () => { const o = PM.of, me = ME(); return !!(o && me && !pmSale() && o.sid === me.sid && ['on', 'grace'].includes(o.state) && Date.now() >= o.end && Date.now() < o.end + 36e5) };
/* the plan chooser on the payment page: draws itself again when the offer ends, a chosen screenshot stays */
function pmPayPlans(box, upd) {
  const draw = () => {
    if (!box.isConnected) return;
    box.innerHTML = pmPlansHTML(pmSel()); upd(pmSel()); pmBindPlans(box, upd);
    const g = box.querySelector('#pmGr'); if (g) g.onclick = () => { store.set('pmPlanD', +PM.of.d); draw(); upd({ ...pmSel(), price: PM.of.price }); const x = box.querySelector('.ptgr'); if (x) x.innerHTML = `<b>${T(`Send the receipt for ${pmSom(PM.of.price)} now: 3 months and the 4 books count.`, `${pmSom(PM.of.price)}lik chekni hozir yuboring: 3 oy va 4 ta kitob hisobga olinadi.`)}</b>` };
    box.querySelectorAll('[data-late]').forEach(b => b.onclick = () => {
      const s = pmSaleLate(), d = +b.dataset.late; if (!s) return draw(); store.set('pmPlanD', d); draw(); upd({ ...pmSel(), price: +s.p[d] });
      const x = box.querySelector('.ptgr'); if (x) x.innerHTML = `<b>${T(`Send the receipt for ${pmSom(s.p[d])} now: ${pmName(pmSel())} opens at the sale price.`, `${pmSom(s.p[d])}lik chekni hozir yuboring: ${pmName(pmSel())} chegirma narxida ochiladi.`)}</b>`;
    });
  };
  draw(); pmTick(draw);
}
/* payment funnel events in the visits table (same rpc 'track' as brand/funnel.js and sell.js); never throws, no UI */
function pmEv(name) { if (window.prepTrack) prepTrack(name) }
const pmEvLen = d => d % 30 ? d + 'd' : d / 30 + 'm';
function pmBindPlans(root, onPick) { root.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { store.set('pmPlanD', +b.dataset.pm); pmEv('pm_plan_' + pmEvLen(+b.dataset.pm)); root.querySelectorAll('[data-pm]').forEach(x => x.classList.toggle('on', x === b)); onPick && onPick(pmSel()) }) }

(function () {
  const s = document.createElement('style');
  s.textContent = `
.pmlock{position:absolute;top:10px;right:10px;font-size:12px;font-weight:800;border-radius:99px;padding:3px 9px}
.tcard{position:relative}.tcard.lk{opacity:1}.tcard.lk .ti{filter:grayscale(.6)}

.pmq{max-width:760px;margin:0 auto}.pmq .qb{margin-top:14px}.pmq h3{margin:0 0 4px;font-size:19px}.pmq .note{margin:0 0 10px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips button{border-radius:99px;padding:9px 16px;font-weight:700;min-height:0}.chips button.on{background:var(--plum);color:#fff;border-color:var(--plum)}
.pmtk{display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:#fff}
.pmtk.ok{background:#f0fbf5;border-color:#bfe8d2}.pmtk.ok .tt{text-decoration:line-through;color:#6c8f7c}
.pmtk .cb{width:30px;height:30px;min-height:0;padding:0;border-radius:9px;font-size:16px;flex:none}.pmtk .tt{flex:1;font-size:16px}.pmtk .tm{font-size:13px;color:var(--mut);white-space:nowrap}

.pmplans{display:flex;flex-direction:column;gap:8px;margin-top:10px}.pmpl{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:2px solid var(--line);border-radius:14px;padding:10px 14px;background:#fff;min-height:0;font-weight:600}
.pmpl.on{border-color:var(--plum);background:#fbf6ff;box-shadow:0 0 0 3px rgba(52,0,64,.08)}.pmpl .rd{width:18px;height:18px;border-radius:50%;border:2px solid var(--plum);flex:none;display:grid;place-items:center}.pmpl.on .rd:after{content:'';width:9px;height:9px;border-radius:50%;background:var(--plum)}
.pmpl .pn{flex:1}.pnw{white-space:nowrap}.pmpl .pn small{display:block;color:var(--mut);font-weight:500;font-size:13px}.pmpl .pp{font-size:18px;font-weight:800;white-space:nowrap}.pmdisc{background:#e8fff1;color:#0b7a4f;border-radius:99px;padding:2px 8px;font-size:12px;font-weight:800;margin-left:6px}.pmbest{background:var(--acc);color:var(--acc-ink);border-radius:99px;padding:2px 8px;font-size:12px;font-weight:800;margin-left:6px}
.pmbdg{display:inline-flex;flex-wrap:nowrap;align-items:center;gap:6px;margin-left:6px;white-space:nowrap;vertical-align:middle}.pmbdg .pmdisc,.pmbdg .pmbest{margin-left:0;white-space:nowrap;line-height:1.35}
.pmpl .pn{min-width:0}@media(max-width:480px){.pmpl small .pnw{white-space:normal}}@media(max-width:560px){.pmpl{position:relative}html .pmplans{gap:14px;margin-top:14px}.pmbdg{position:absolute;top:-11px;right:12px;margin:0}}

.pmx{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;line-height:1.3;background:#fff;border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.pmx th{position:sticky;top:0;background:#fbf6ff;font-size:12.5px;padding:8px 4px;text-align:center;border-bottom:2px solid var(--line);z-index:1}.pmx th small{display:block;font-weight:600;color:var(--mut);font-size:12px}.pmx th.pp{color:var(--plum)}
.pmx td{padding:7px 6px;border-top:1px solid var(--line);vertical-align:top}.pmx td:nth-child(n+2){text-align:center;font-weight:700;font-size:12px;width:24%}.pmx td:nth-child(3){background:#fbf6ff}
.pmx td.ok{color:#0b7a4f}.pmx td.no{color:#b3a6ba}

.pmw{max-width:1040px;margin:0 auto}.pmhd h1{margin:0 0 2px}.pmhd .note{margin:0;font-size:17px}
.pmok{margin-top:14px!important;text-align:center;border:2px solid var(--acc)!important}

/* ---- AURORA Premium (2026-12-14): navy hero with moving amber/violet/mint light, glass cards, motion ---- */

@keyframes paoM{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(-30px,20px,0) scale(1.15)}100%{transform:translate3d(25px,-10px,0) scale(.95)}}

@keyframes paStar{50%{transform:translateY(-5px) rotate(-4deg)}}@keyframes paSpin{to{transform:rotate(360deg)}}

.pmw .prembtn.big{position:relative;overflow:hidden}.pmw .prembtn.big:after{content:'';position:absolute;top:0;bottom:0;left:0;width:30%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.65),transparent);transform:translateX(-140%) skewX(-20deg);animation:paShine 4.2s ease-in-out infinite}
@keyframes paShine{0%,55%{transform:translateX(-140%) skewX(-20deg)}100%{transform:translateX(440%) skewX(-20deg)}}

.pmpl{background:var(--card,#fff)!important;color:var(--ink)}.pmpl.on{border-color:var(--amb)!important;background:var(--amb-s)!important;box-shadow:0 0 0 3px rgba(255,181,71,.2)!important}.pmpl .rd{border-color:var(--amb-d)!important}.pmpl.on .rd:after{background:var(--amb-d)!important}
.pmx{background:var(--card,#fff)}html[data-pt=dark] .pmx th{background:var(--card2)}html[data-pt=dark] .pmx td:nth-child(3){background:rgba(255,181,71,.08)}

@media(prefers-reduced-motion:reduce){.pmw .prembtn.big:after{animation:none!important}}

.pmc{max-width:980px}
/* the Premium page wears the white admin-panel look (2026-12-22, Islamov): light grey page, white cards, hairlines, soft shadows, icon tiles; amber stays the Premium accent */
html:not([data-pt=dark]) :is(.pmw,.rpay){--card:#fff;--card2:#fafafb;--ink:#1d1d1f;--mut:#66666c;--line:rgba(29,29,31,.1);--soft:#f0f0f3;--pw1:#0071e3;--pw2:#1b7f35;--pwsh:0 1px 2px rgba(29,29,31,.04),0 14px 30px -22px rgba(29,29,31,.22);color:var(--ink)}
html[data-pt=dark] :is(.pmw,.rpay){--card:#1a1b1f;--card2:#1e1f24;--ink:#f2f2f4;--mut:#a3a3ab;--line:rgba(255,255,255,.12);--soft:#26272d;--pw1:#4b9ff7;--pw2:#56d27a;--pwsh:none;color:var(--ink)}
html:not([data-pt=dark]) body:has(.pmw,.rpay){background:#f5f5f7}html[data-pt=dark] body:has(.pmw,.rpay){background:#101114}html body:has(.pmw,.rpay)::before{display:none}
html :is(.pmw,.rpay) .card{background:var(--card);border:1px solid var(--line);border-radius:22px;box-shadow:var(--pwsh);-webkit-backdrop-filter:none;backdrop-filter:none}
.pthero{padding:6px 2px 0}html .pthero h1{margin:0;font-size:32px;line-height:1.15;letter-spacing:-.03em;color:var(--ink)}.pthero .note{margin:6px 0 0!important;color:var(--mut)}
.ptic{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:11px;font-size:19px;flex:none;color:var(--pw1);background:color-mix(in srgb,var(--pw1) 14%,var(--card))}.ptc[data-d="30"] .ptic{color:var(--pw2);background:color-mix(in srgb,var(--pw2) 14%,var(--card))}.ptc.hot .ptic{color:var(--amb-ink,#3d2400);background:var(--amb)}
.ptr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:18px}.pmc:has(.ptr){max-width:1120px}.ptsg{display:none}
.ptc.card{position:relative;margin:0!important;padding:20px 18px 18px;display:flex;flex-direction:column;gap:14px;border:1.5px solid var(--line)}html .pmw .ptc.hot.card{border:2px solid var(--amb);box-shadow:0 26px 50px -30px color-mix(in srgb,var(--amb) 80%,#000)}
.pttag{align-self:flex-start;background:var(--amb);color:var(--amb-ink,#3d2400);border-radius:99px;padding:4px 12px;font-size:13px;font-weight:800;margin-bottom:-4px}.ptc:not(.hot) .pttag{background:var(--soft);color:var(--mut)}
.pthd h2{margin:0;font-size:20px;line-height:1.2;display:flex;align-items:center;gap:10px}.pthd h2 small{display:block;font-size:14px;font-weight:600;letter-spacing:0;color:var(--mut)}.ptpr{margin-top:12px;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}.ptpr b{font-size:27px;font-weight:800;letter-spacing:-.02em;white-space:nowrap}.ptpr s{color:var(--mut);font-size:17px;white-space:nowrap}.ptpr small{flex-basis:100%;color:var(--mut);font-size:13px}
.ptc ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:15px;line-height:1.35}.ptc li{display:flex;gap:8px;align-items:flex-start}.ptc li svg{width:17px;height:17px;flex:none;margin-top:2px;color:var(--mint-d,#0b7a4f)}.ptc li.no{color:var(--mut)}.ptc li.no svg{color:var(--mut)}
.ptc .pmbuy{width:100%;margin-top:auto;min-height:48px;justify-content:center}html .pmw .ptc .ptb{background:var(--soft);border:1px solid var(--line);color:var(--ink);box-shadow:none;font-weight:700}
.ptbk{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:14px;border-radius:16px;background:linear-gradient(135deg,#173f6b,#0f2a4a);color:#fff}
.ptbt span{display:block;color:#FFB547;font-size:13px;font-weight:800}.ptbt b{display:block;font-size:19px;line-height:1.2;margin:2px 0 4px}.ptbt small{display:block;font-size:13px;color:#d5e3f3;line-height:1.35}
.ptbi{display:flex;padding-left:22px}.ptbi img{width:58px;height:auto;margin-left:-22px;border-radius:4px;box-shadow:0 6px 14px -4px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.18)}
.ptt{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;font-size:15px;line-height:1.4}.ptt small{flex-basis:100%;color:var(--mut);font-size:13px}.ptclk{font-variant-numeric:tabular-nums;font-size:22px;font-weight:800;color:var(--amb-d);white-space:nowrap}.ptclk i{font-style:normal;display:inline-block;min-width:1.9em;text-align:center;padding:5px 6px;margin:0 3px;border-radius:9px;background:var(--amb-s,#fff4df);line-height:1.1}
.ptln{margin:12px 2px 0;font-size:15px}.ptln .ptclk{font-size:19px}.ptgr{display:grid;gap:10px;line-height:1.45}.ptgr button{min-height:46px;justify-content:center}
body.tgfs .pmshc{padding-bottom:calc(20px + var(--tg-safe-area-inset-bottom,0px))!important}html .pmshi{display:grid;place-items:center}html .pmshx{width:44px;height:44px;min-height:44px}.pmpl .ptpk{color:var(--amb-d)!important;font-weight:700!important;margin-top:2px}.pmpl .ptpk svg{width:14px;height:14px;vertical-align:-2px}.pmpl .pp s{display:block;font-size:13px;font-weight:600;color:var(--mut);text-align:right}
.ptpc{display:flex;gap:8px;align-items:flex-start;margin:0;font-size:14.5px;font-weight:700;line-height:1.35}.ptpc svg{width:18px;height:18px;flex:none;color:var(--amb-d)}.ptc .pttag.ptsl{background:var(--amb);color:var(--amb-ink,#3d2400)}.ptpr .pmdisc{margin:0;align-self:center}.ptmy{display:flex;align-items:center;gap:14px;margin-top:14px!important;padding:14px 16px;border:1.5px solid var(--amb)}.ptmy>div{flex:1;min-width:0}.ptmy b,.ptmy small{display:block}.ptmy button{flex:none}
.ptbs{margin-top:26px}.ptbs h2{margin:0;font-size:22px}.ptbs>.note{margin:4px 0 6px;font-size:15px}
.ptm{overflow:hidden;padding:12px 0;-webkit-mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent)}
.ptmt{display:flex;width:max-content;animation:ptmq 44s linear infinite}.ptms{display:flex;gap:16px;padding-right:16px}.ptm:hover .ptmt,.ptm:focus .ptmt{animation-play-state:paused}@keyframes ptmq{to{transform:translateX(-50%)}}
.ptm figure{margin:0;width:190px;flex:none}.ptm img{display:block;width:100%;height:auto;border-radius:8px;box-shadow:0 10px 24px -12px rgba(8,26,46,.6),0 0 0 1px var(--line);background:#fff}.ptm figcaption{margin-top:8px;font-size:13.5px;color:var(--mut)}.ptm figcaption b{color:var(--ink);margin-right:6px}
/* four numbers of a plan */
.ptc{--pa:var(--pw1)}.ptc[data-d="30"]{--pa:var(--pw2)}.ptc.hot{--pa:var(--amb-d)}
.pt4{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pt4>div{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:0 8px;padding:9px 10px;border-radius:14px;background:color-mix(in srgb,var(--pa) 7%,var(--card));border:1px solid color-mix(in srgb,var(--pa) 18%,var(--card));animation:ptin .5s cubic-bezier(.2,.8,.2,1) backwards;animation-delay:calc(var(--i)*70ms + .15s)}
.pt4 i{font-style:normal;display:grid;place-items:center;width:28px;height:28px;color:var(--pa)}.pt4 i svg{width:20px;height:20px}
.pt4 b{font-size:25px;line-height:1.1;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:transparent;background:linear-gradient(105deg,var(--ink) 42%,color-mix(in srgb,var(--pa) 70%,#fff) 50%,var(--ink) 58%) 100% 0/300% 100%;-webkit-background-clip:text;background-clip:text;animation:ptgl 5.5s ease-in-out 1;animation-delay:calc(var(--i)*.18s + 1s)}
.pt4 b small{font-size:14px;font-weight:700;letter-spacing:0;opacity:.62}.pt4 span{grid-column:1/-1;font-size:13px;line-height:1.3;color:var(--ink);font-weight:600}.pt4 em{font-style:normal;font-weight:500;color:var(--mut)}
@keyframes ptgl{0%,45%{background-position:100% 0}80%,100%{background-position:0 0}}@keyframes ptin{from{opacity:0;transform:translateY(10px) scale(.96)}}
/* the teacher block of Max: gold, a sheen runs over it, a light runs round it */
.ptus{position:relative;overflow:hidden;isolation:isolate;display:grid;gap:7px;padding:13px;border-radius:16px;color:#3d2400;background:linear-gradient(135deg,#ffe3a6 0%,#ffc45e 45%,#ffab33 100%);box-shadow:0 0 0 1px rgba(255,255,255,.55) inset,0 16px 34px -16px rgba(255,150,20,.85)}
.ptus::before{content:'';position:absolute;z-index:-1;top:-20%;bottom:-20%;left:0;width:42%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);transform:translateX(-160%) skewX(-18deg);animation:ptuss 3.4s ease-in-out 2}
@keyframes ptuss{0%,25%{transform:translateX(-160%) skewX(-18deg)}75%,100%{transform:translateX(330%) skewX(-18deg)}}
.ptuk{justify-self:start;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:#fff;background:#3d2400;border-radius:99px;padding:4px 11px}.ptuk svg{width:15px;height:15px;color:#ffc45e}
.ptuc{margin:0;font-size:13px;font-weight:600;line-height:1.35}.ptvr small{display:block;font-size:13px;line-height:1.3;font-weight:500;margin-top:2px}.ptvk{width:34px;text-align:center}.ptvk img{display:block;width:34px;height:auto;border-radius:4px;box-shadow:0 5px 10px -4px rgba(0,0,0,.6)}
.ptc:has(~.ptc .ptus){align-self:start}.ptvr{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center}.ptvr>b{font-size:16px;line-height:1.2}.ptvi{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#3d2400;color:#ffc45e;font-size:18px}.ptvi svg{width:18px;height:18px}.ptvl{border-top:2px dashed rgba(61,36,0,.28);padding-top:9px;margin-top:2px}
.ptvp{display:grid;justify-items:end;line-height:1.15}.ptvp s,.ptvt s{position:relative;text-decoration:none;font-weight:700;white-space:nowrap;font-size:14px;opacity:.85}.ptvp s::after,.ptvt s::after{content:'';position:absolute;left:-3px;right:-3px;top:50%;height:2.5px;border-radius:2px;background:#c5221f;transform:rotate(-5deg);transform-origin:left;animation:ptvx .7s .5s cubic-bezier(.2,.8,.2,1) both}@keyframes ptvx{from{transform:rotate(-5deg) scaleX(0)}}
.ptvp b{font-size:19px;font-weight:800;color:#0b5c3b}
.ptvt{display:flex;align-items:center;gap:10px;background:#3d2400;color:#ffe9c2;border-radius:11px;padding:7px 12px;margin-top:2px;font-size:13.5px;line-height:1.25}.ptvt span{flex:1}.ptvt s{font-size:14.5px;color:#fff}.ptvt s::after{background:#ff6b5e}.ptvt b{font-size:19px;color:#ffc45e;white-space:nowrap}
/* phone: a whole plan fits one screen (2026-12-23, Islamov: "compact"). Name and price in one row, four numbers in one row, the list in two columns */
@media(max-width:760px){.pmw .ptc.card{padding:16px 12px 13px;gap:10px;overflow:visible}.ptc .pttag{position:absolute;top:-12px;left:14px;margin:0;font-size:12.5px;line-height:1.4;padding:2px 10px;border:1px solid var(--line)}.ptc.hot .pttag{border-color:var(--amb)}.pthd{display:flex;justify-content:space-between;align-items:center;gap:10px}.pthd h2{font-size:19px;gap:8px;flex:none}.pthd h2 small{font-size:13px}.ptc .ptic{width:32px;height:32px}.ptpr{margin:0;justify-content:flex-end;text-align:right;gap:0 7px}.ptpr b{font-size:21px}.ptpr s{font-size:13px}.ptpr small{font-size:12.5px;line-height:1.3}
.pt4{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.pt4>div{display:block;text-align:center;padding:7px 2px;border-radius:11px}.pt4 i,.pt4 em{display:none}.pt4 b{font-size:20px}.pt4 b small{font-size:12px}.pt4 span{display:block;font-size:12.5px}
.ptc ul{grid-template-columns:1fr 1fr;gap:6px 10px;font-size:13.5px;line-height:1.3}.ptc li{gap:5px}.ptc li svg{width:15px;height:15px;margin-top:1px}.ptc .ptt{font-size:13.5px}.ptc .ptclk{font-size:18px}.ptc li.no{grid-column:1/-1}.ptus{padding:11px}.ptuc{font-size:12.5px;letter-spacing:-.01em}.ptvr{gap:4px 8px}.ptvr>b{font-size:15.5px}.ptvr small{font-size:12.5px}.ptvt{padding:6px 10px;gap:8px;font-size:12.5px}.ptvt b{font-size:17px}}@media(max-width:374px){.pmw .ptc .ptic{display:none}}
.tchp{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;margin:0}.pmtk1 h3{margin:14px 0 4px;font-size:17px}.pmtk1>button{margin-top:10px;justify-self:start}.tcr{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:11px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}.tcr:first-child{border:0}.tcr button{flex:none}.tcf{margin-top:14px;display:grid;gap:4px}.tcf button{justify-self:start;margin-top:6px}
.tchn{position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:30;width:min(560px,94vw);display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:2px solid var(--amb)}
.pmlf{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:6px}.pmlf span{font-size:14px;background:var(--soft);border-radius:10px;padding:6px 11px}.pmlf b{font-variant-numeric:tabular-nums}
.pmtk1{margin-top:14px!important;border:2px solid var(--amb)!important;display:grid;gap:4px}.pmtk1 h2{margin:6px 0 0;font-size:21px}.pmtk1>.note{margin:0}.pmtk1 form{display:grid;gap:4px;margin-top:6px}.pmtk1 form button{margin-top:10px;justify-content:center}
.pmx4 td:nth-child(n+2){width:16%}.pmx4 td:nth-child(3){background:none!important}.pmx4 td:nth-child(5){background:var(--amb-s,#fff4df)}@media(max-width:560px){.pmdet:has(.pmx4){padding:4px 8px 10px}.pmx4 td{padding:7px 3px;font-size:12px;overflow-wrap:anywhere}.pmx4 td:nth-child(n+2){font-size:12px}.pmx4 th{font-size:12px;padding:8px 1px}}
@media(prefers-reduced-motion:reduce){.ptus,.ptus::before,.ptvp s::after,.ptvt s::after{animation:none}}html.mlite :is(.ptus,.ptus::before,.ptvp s::after,.ptvt s::after){animation:none}
/* Max: a light runs round the edge, the books float */
@property --pta{syntax:'<angle>';inherits:false;initial-value:0deg}
.ptc.hot::before{content:'';position:absolute;inset:-3px;border-radius:24px;padding:3px;pointer-events:none;background:conic-gradient(from var(--pta),transparent 0 62%,#ffd98a 74%,#fff 80%,#ffb547 86%,transparent 96%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:ptrun 4.5s linear infinite}
html:not([data-pt=dark]) .ptc.hot::before{background:conic-gradient(from var(--pta),transparent 0 62%,#ffcf73 72%,#ff8a00 82%,#ffcf73 90%,transparent 96%)}
@keyframes ptrun{to{--pta:360deg}}.ptc.hot .ptic{animation:ptpul 2.8s ease-in-out infinite}@keyframes ptpul{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--amb) 24%,transparent)}}
.ptbi img{animation:ptfl 3.6s ease-in-out infinite}.ptbi img:nth-child(2){animation-delay:.25s}.ptbi img:nth-child(3){animation-delay:.5s}.ptbi img:nth-child(4){animation-delay:.75s}@keyframes ptfl{50%{transform:translateY(-5px)}}
@media(hover:hover){.ptc.card{transition:transform .25s,box-shadow .25s}.ptc.card:hover{transform:translateY(-4px)}}
@media(min-width:861px){.ptbk{padding:12px;gap:8px}.ptbt b{font-size:17px}.ptbi{padding-left:32px}.ptbi img{width:50px;margin-left:-32px}}@media(min-width:861px) and (max-width:1100px){.ptbk{grid-template-columns:1fr}.pt4>div{padding:8px;gap:0 5px}.pt4 b{font-size:20px}.pt4 b small{font-size:12px}.pt4 i{width:22px}.pt4 i svg{width:17px;height:17px}}
@media(max-width:860px){.ptsg{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:14px}html .pmw .ptsg button{display:grid;gap:1px;justify-items:center;min-height:72px;padding:8px 4px;border-radius:16px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);box-shadow:none;line-height:1.2}.ptsg b{font-size:16px}.ptsg small{font-size:12.5px;color:var(--mut)}.ptsg span{font-size:14px;font-weight:700}html .pmw .ptsg .on{border-color:var(--amb);background:var(--amb-s,#fff4df);box-shadow:0 0 0 2px color-mix(in srgb,var(--amb) 35%,transparent)}
body .ptr{display:flex;gap:14px;margin:0 -12px;padding:14px 12px 26px;scroll-padding:0 12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}.ptr::-webkit-scrollbar{display:none}.ptc.card{flex:0 0 100%;scroll-snap-align:start;padding:18px 16px 16px;gap:12px}}
@media(max-width:560px){.ptm figure{width:150px}.ptmy{flex-wrap:wrap}.ptmy button{width:100%}.ptbi img{width:50px}}
html.mlite :is(.ptc.hot::before,.pt4 b,.ptbi img,.ptc.hot .ptic){animation:none}@media(prefers-reduced-motion:reduce){.pt4>div,.pt4 b,.ptc.hot::before,.ptbi img,.ptc.hot .ptic{animation:none}.ptmt{animation:none}.ptm{overflow-x:auto}.ptms[aria-hidden]{display:none}}
.pmc .pmdet{margin-top:12px}.pmc .sfaq{margin-top:12px!important}
}
.pmdet{margin-top:20px;border:1px solid var(--line);border-radius:18px;background:var(--card,#fff);padding:4px 14px 14px}
.pmdet summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:800;font-size:16px;padding:12px 2px 8px}.pmdet summary::-webkit-details-marker{display:none}
.pmdet .ar{transition:transform .2s;color:var(--mut)}.pmdet .ar svg{width:18px;height:18px;display:block}.pmdet[open] .ar{transform:rotate(90deg)}
.pmsh{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center}
.pmshbg{position:absolute;inset:0;background:var(--scrim);opacity:0;transition:opacity .2s}.pmsh.on .pmshbg{opacity:1}
.pmshc{position:relative;width:min(460px,100%);background:var(--card,#fff);color:var(--ink);border-radius:24px 24px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));text-align:center;transform:translateY(100%);transition:transform .28s cubic-bezier(.2,.8,.2,1);box-shadow:0 -20px 50px -20px rgba(0,0,0,.4)}
.pmsh.on .pmshc{transform:none}
@media(min-width:761px){.pmsh{align-items:center}.pmshc{border-radius:24px;transform:translateY(30px);opacity:0;transition:transform .25s,opacity .2s}.pmsh.on .pmshc{opacity:1}}
.pmshc .pmshi{margin:0 auto;width:60px;height:60px;border-radius:18px;font-size:30px}.pmshc h2{margin:8px 0 6px;font-size:22px}.pmshc p{margin:0 0 16px;color:var(--mut);font-size:16px;line-height:1.45}.pmshc .prembtn{width:100%}
.pmshc .pmshme{display:flex;gap:8px;align-items:flex-start;text-align:left;margin:-4px 0 16px;padding:10px 12px;border-radius:12px;background:var(--amb-s,#fff4df);color:var(--ink);font-size:14.5px}.pmshme svg{flex:none;width:18px;height:18px;margin-top:2px;color:var(--amb-d)}
.pmshtag{display:inline-block;margin-top:10px;font-size:12px;font-weight:800;border-radius:99px;padding:3px 10px;background:var(--acc);color:var(--acc-ink)}
.pmshall{background:transparent!important;border:0!important;box-shadow:none!important;color:var(--blue-d,var(--plum))!important;font-weight:700;margin-top:8px;min-height:0;padding:8px}
.pmshx{position:absolute;top:10px;right:10px;width:36px;height:36px;min-height:0;padding:0;border-radius:50%}
.pmlk{max-width:620px;margin:4vh auto 0!important;text-align:center}
@media(max-width:560px){.pmtk{flex-wrap:wrap;row-gap:6px}.pmtk .tt{flex:1 1 calc(100% - 90px)}.pmtk .tm{margin-left:auto}}
@media(max-width:760px){.pmgrid{grid-template-columns:1fr;grid-template-areas:"ben" "mine" "tour" "scl" "buy";gap:12px}.pmtw{position:static;width:100%;margin:0}}
`;
  document.head.appendChild(s);
})();

/* ---------- small lock card used by gated places ---------- */
function pmLockHTML(title, text, h) { /* h = 'h1' when the lock is the whole page */
  return `<div class="card pmlk"><div style="font-size:46px">${pmI('star', '⭐')}</div><span class="pmshtag">${pmI('star', '⭐')} Premium</span><${h || 'h2'} style="font-size:28px">${title}</${h || 'h2'}><p class="note" style="font-size:16px">${text}</p>
  <div class="row" style="justify-content:center"><button class="pri big prembtn" data-go="premium" data-pmall>⭐ ${T('See the plans', 'Tariflarni koʻrish')}</button></div>
  <div class="row" style="justify-content:center;margin-top:6px"><button class="pmshall" data-go="learn">← ${T('Practice', 'Mashqlar')}</button></div></div>`;
}
/* feedback button on practice answers: Premium only. Returns true when it showed the lock. */
async function pmFbLock(w) {
  if (!ME()) return false;
  if (await pmState()) return false;
  if (!w.isConnected) return true;
  w.innerHTML = `<button class="pfbgo" data-go="premium">📝 ${T('Get feedback', 'Feedback olish')} · ⭐ Premium</button>`;
  return true;
}

/* ---------- Free vs Premium ----------
   Short page first (students do not read long lists): a 20-second screen tour, 4 big benefits, "what opens for you" with
   the student's own numbers, plans + Buy. The full Free vs Premium table stays behind "Batafsil". */
const pmI = (n, e) => window.SITE === 'prep' && window.LI ? LI(n) : e;
function pmRows() {
  const F = pmFreeN(), prep = window.SITE === 'prep';
  return [
    ...(prep ? [] : [[T('Speaking Mock exam (with the teacher\'s code)', 'Speaking Mock imtihon (ustoz kodi bilan)'), '✅', '✅']]),
    ...(prep ? [] : [[T('Mock recordings and feedback in Telegram', 'Mock yozuvlari va feedback Telegramda'), '✅', '✅']]),
    [T('Speaking practice topics', 'Speaking mashq mavzulari'), T(`${F} topics`, `${F} ta mavzu`), T('all topics', 'hamma mavzular')],
    [T('B2 / C1 sample answers and vocabulary', 'B2 / C1 namuna javoblar va lugʻat'), T(`${F} topics`, `${F} ta mavzuda`), T('all topics', 'hamma mavzuda')],
    [T('Idioms and linking phrases', 'Idiomalar va bogʻlovchilar'), (pmFreePhr() ? T(`${pmFreePhr()} of each`, `${pmFreePhr()} tadan`) : '–'), T('100 of each', '100 tadan')],
    ...(prep ? [] : [[T('Mock parts practice', 'Mock qismlari mashqi'), '✅', '✅']]),
    [T('Feedback on every practice answer', 'Har bir mashq javobiga feedback'), '–', T('10 a day', 'kuniga 10 ta')],
    [T(`Full Speaking mock on your own, any time (${CN('speakingMocks')} mocks)`, `Istalgan vaqtda mustaqil toʻliq Speaking mock (${CN('speakingMocks')} ta mock)`), '–', '✅'],
    [T('Reading tests', 'Reading testlari'), T('3 tests', '3 ta test'), T('all tests + explanations + PDF', 'hammasi + izohlar + PDF')],
    [T('Listening tests (real exam audio flow)', 'Listening testlari (haqiqiy imtihon audiosi tartibida)'), T('3 tests', '3 ta test'), T(`all ${CN('listening')} tests + transcripts + explanations + PDF`, `hamma ${CN('listening')} ta test + transkript + izohlar + PDF`)],
    [T('Writing tests (Task 1.1, 1.2, Part 2, full mocks)', 'Writing testlari (Task 1.1, 1.2, Part 2, toʻliq mock)'), T('Tests 1–3', '1–3-testlar'), T(`all ${CN('writing')} tests`, `hamma ${CN('writing')} ta test`)],
    [T('Feedback on your Writing (marks, mistakes, better version)', 'Writing yozuvlaringizga feedback (ball, xatolar, yaxshilangan variant)'), T(`${typeof wrFreeN === 'function' ? wrFreeN() : 3} texts`, `${typeof wrFreeN === 'function' ? wrFreeN() : 3} ta matn`), T('every day', 'har kuni')],
    [T('Writing templates and useful phrases', 'Writing shablonlari va foydali iboralar'), T('structure + Task 1.1', 'tuzilish + Task 1.1'), T('all tasks + model answers', 'hammasi + namuna javoblar')],
    [T('Template exercises and "build your answer"', 'Shablon mashqlari va «javob qurish»'), T('2 exercises', '2 ta mashq'), T('all exercises', 'hamma mashqlar')],
    [T('Articles B1 / B2 / C1 with word lists and exercises', 'B1 / B2 / C1 maqolalar, soʻzlar roʻyxati va mashqlar'), T('5 per level', 'har darajada 5 ta'), T(`all ${CN('articles')} + PDF`, `hamma ${CN('articles')} ta + PDF`)],
    [T('Personal 1-month study plan', 'Shaxsiy 1 oylik reja'), '–', '✅'],
    [T('Daily Telegram reminders of your tasks', 'Har kungi vazifalar Telegramda eslatiladi'), '–', '✅'],
    [T('Progress chart and frequent mistakes', 'Progress grafigi va takroriy xatolar'), '–', '✅'],
    [T('Daily word cards', 'Har kungi soʻz kartalari'), '–', '✅'],
    [T('Leaderboard and homework', 'Reyting va uyga vazifa'), '✅', '✅'],
  ];
}
/* Free / Standard / Pro / Max, only the lines where the plans differ, then what all three have */
function pmTable() {
  const t = pmTiers(), a = t['1'], b = t['2'], N = pmCounts(), F = pmFreeN(), sm = +((window.COUNTS || {}).speakingMocks) || 70, R = [
    [T('Reading, Listening, Writing: tests in each', 'Reading, Listening, Writing: har biridan test'), 3, a.test, b.test, N.rd],
    [T('Speaking topics', 'Speaking mavzulari'), F, Math.min(a.test, N.sp), Math.min(b.test, N.sp), N.sp],
    [T('Full mocks (R / L / W)', 'Toʻliq mocklar (R / L / W)'), T('tests 1–3', '1–3-testlar'), a.mock ?? '✅', b.mock ?? T(`of its ${b.test} tests`, `${b.test} ta testda`), '✅'],
    [T('Speaking mocks', 'Speaking mocklar'), '–', a.smock, Math.min(b.smock, sm), sm],
    [T('Feedback on Writing and Speaking', 'Writing va Speaking uchun feedback'), T('3 texts in total', 'jami 3 ta matn'), T(`${a.fb} a day`, `kuniga ${a.fb}`), T(`${b.fb} a day`, `kuniga ${b.fb}`), T('10 a day', 'kuniga 10')],
    ...(pmMax() ? [[T('Writing checked by the teacher', 'Writing: ustoz tekshiruvi'), '–', '–', '–', T('1 a week', 'haftada 1')], ...(+pmMax().books ? [[T('4 mock books (PDF)', '4 ta mock kitob (PDF)'), '–', '–', '–', '✅']] : [])] : []),
    [T('Articles', 'Maqolalar'), 15, a.art, b.art, N.ar],
    [T('Grammar lessons', 'Grammatika darslari'), 9, a.gr, b.gr, N.gr],
    [T('Day-by-day plan, Telegram reminders', 'Kunma-kun reja, Telegram eslatma'), '–', '✅', '✅', '✅'],
    [T('Idioms, linkers, templates, model answers', 'Idiomalar, bogʻlovchilar, shablonlar, namunalar'), T('a part', 'bir qismi'), '✅', '✅', '✅'],
  ], cell = v => v === '–' ? '<td class="no">✕</td>' : v === '✅' ? '<td class="ok">✓</td>' : `<td class="ok">${v}</td>`;
  return `<table class="pmx pmx4"><thead><tr><th></th><th>${T('Free', 'Bepul')}</th><th>Standard</th><th>Pro</th><th class="pp">Max</th></tr></thead><tbody>${R.map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(cell).join('')}</tr>`).join('')}</tbody></table>`;
}
/* a Premium student: what is left in the running plan */
function pmMine() {
  const P = window.planNow && planNow();
  if (!P) return pmLim() ? `<p class="note" style="margin:6px 0 0">${T(`Standard: tests 1–${pmLim()} of every section are open. Take Pro or Max and all of them open at once.`, `Standard: har boʻlimda 1–${pmLim()}-testlar ochiq. Pro yoki Max olsangiz, hammasi darhol ochiladi.`)}</p>` : '';
  if (!P.t) return '';
  if (P.old && P.cap.fb == null) return pmLim() ? `<p class="note" style="margin:6px 0 0">${T(`Tests 1–${pmLim()} of every section are open.`, `Har boʻlimda 1–${pmLim()}-testlar ochiq.`)}</p>` : '';
  const q = (k, l) => P.cap[k] == null ? '' : `<span>${l} <b>${planLeft(k)}</b>/${P.cap[k]}</span>`;
  const L = [q('mock', T('mocks', 'mock')), q('smock', 'Speaking mock'), q('art', T('articles', 'maqola')), q('gr', T('grammar', 'grammatika')), q('fb', T('feedback today', 'bugungi feedback'))].join('');
  return `<p style="margin:8px 0 0"><b>${planNm()}</b>${P.cap.test != null ? ` · ${T(`tests 1–${P.cap.test} of every section`, `har boʻlimda 1–${P.cap.test}-testlar`)}` : ` · ${T('everything is open', 'hammasi ochiq')}`}</p>${L ? `<p class="note" style="margin:8px 0 0">${T('Left in your plan:', 'Tarifingizda qoldi:')}</p><div class="pmlf">${L}</div>` : ''}`;
}
/* ---------- Max: the teacher reads one Writing text a week (rpc tcheck_send / tcheck_get, tools/tiers_1223.sql) ---------- */
const pmTch = () => RD.me?.plan?.tch || null;
/* Premium page: where this week's check stands */
function pmTchCard() {
  const c = pmTch(), last = c?.list?.[0], nw = c?.list?.find(x => x.done && !x.seen); if (!c || (!c.until && !nw)) return '';
  const wait = last && !last.done;
  return `<div class="card pmtk1"><span class="ptuk">${pmI('pen-line', '✍️')} Max</span><h2>${nw ? T('The teacher has answered', 'Ustoz javob yozdi') : wait ? T('The teacher is reading your text', 'Matningiz ustozda') : c.sent ? T('This week’s check is done', 'Bu haftalik tekshiruv olindi') : T('Your free teacher check this week', 'Bu haftalik bepul ustoz tekshiruvi')}</h2><p class="note">${nw ? T('Open it: what is good, what to fix and what to do next.', 'Ochib koʻring: nima yaxshi, nimani tuzatish va keyin nima qilish kerak.') : wait ? T('The answer appears here and under your text.', 'Javob shu yerda va matningiz ostida chiqadi.') : c.sent ? T('The next one opens on Monday.', 'Keyingisi dushanba kuni ochiladi.') : T('Write a text, get the feedback, then press “Send to the teacher” under it.', 'Matn yozing, feedback oling, keyin uning ostidagi «Ustozga yuborish» tugmasini bosing.')}</p>${nw || wait || !c.sent ? `<button type="button" class="pri big prembtn" ${nw ? `data-pmtch="${nw.a}"` : wait ? `data-pmtch="${last.a}"` : 'data-go="whist"'}>${nw ? T('Read the answer', 'Javobni oʻqish') : wait ? T('Open my text', 'Matnimni ochish') : T('Choose a text', 'Matn tanlash')}</button>` : ''}</div>`;
}
async function pmTchOpen(a) {
  const me = ME(); if (!me) return;
  try { const r = await rpc('writing_one', { p_sid: me.sid, p_pin: me.pin, p_id: +a }); if (!r) throw new Error('not found'); await loadMod('writing'); WR.R = Object.assign(r, { back: 'whist' }); go('wres') } catch (e) { alertBox(errT(e)) }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pmtch]'); if (b) pmTchOpen(b.dataset.pmtch) });
/* the box under a checked text (view wres). R.id is missing only when the server could not save the text: then nothing can be sent */
const pmTchFb = f => `${f.score != null ? `<p style="margin:10px 0 0"><b style="font-size:26px">${+f.score}</b>/75 <span class="note">${T('teacher’s score', 'ustoz bahosi')}</span></p>` : ''}${[['good', T('What is good', 'Yaxshi tomonlari')], ['fix', T('What to fix', 'Nimani tuzatish kerak')], ['next', T('What to do next', 'Keyingi qadam')]].map(([k, l]) => f[k] ? `<h3>${l}</h3><p class="tchp">${esc(f[k])}</p>` : '').join('')}`;
async function pmTchBox(el, R) {
  const c = pmTch(), me = ME(); if (!el || !R?.id || !c || !me) return;
  const mine = c.list.find(x => +x.a === +R.id), K = h => `<div class="card pmtk1"><span class="ptuk">${pmI('pen-line', '✍️')} ${T('Teacher check', 'Ustoz tekshiruvi')}</span>${h}</div>`;
  const wait = `<h2>${T('Sent to the teacher', 'Ustozga yuborildi')}</h2><p class="note">${T('The answer appears here. You will see a message on the site when it is ready.', 'Javob shu yerda chiqadi. Tayyor boʻlganda saytda xabar koʻrasiz.')}</p>`;
  if (mine) {
    el.innerHTML = K(wait);
    try { const r = await rpc('tcheck_get', { p_sid: me.sid, p_pin: me.pin, p_attempt: +R.id }); if (r && r.done && el.isConnected) { mine.done = r.done; mine.seen = true; document.querySelector('.tchn')?.remove(); el.innerHTML = K(`<h2>${T('The teacher’s answer', 'Ustoz javobi')}</h2><p class="note">${PM_TCH.name} · ${new Date(r.done).toLocaleDateString('ru-RU')}</p>${pmTchFb(r.fb || {})}`) } } catch (e) { }
    return;
  }
  if (!c.until) return;
  if (c.sent) { el.innerHTML = `<p class="note" style="margin:12px 0 0">${T('This week’s teacher check is used. The next one opens on Monday.', 'Bu haftalik ustoz tekshiruvi ishlatilgan. Keyingisi dushanba kuni ochiladi.')}</p>`; return }
  el.innerHTML = K(`<h2>${T('Send this text to the teacher', 'Bu matnni ustozga yuboring')}</h2><p class="note">${T('Free in Max, one text a week. He reads it and answers you personally.', 'Maxda bepul, haftada bitta matn. Oʻqib chiqib, shaxsan sizga javob yozadi.')}</p><form><label for="tchN">${T('What should he look at first? (optional)', 'Birinchi navbatda nimaga qarasin? (ixtiyoriy)')}</label><input id="tchN" maxlength="300" autocomplete="off" placeholder="${T('e.g. my grammar, the essay structure', 'masalan: grammatikam, esse tuzilishi')}"><p class="note" role="alert" style="color:var(--red);margin:6px 0 0"></p><button class="pri big prembtn" type="submit">${T('Send to the teacher', 'Ustozga yuborish')}</button></form>`);
  el.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = el.querySelector('button'), er = el.querySelector('[role=alert]'); b.disabled = true; er.textContent = '';
    try { const r = await rpc('tcheck_send', { p_sid: me.sid, p_pin: me.pin, p_attempt: +R.id, p_note: el.querySelector('#tchN').value }); c.list.unshift(r); c.sent = true; el.innerHTML = K(wait) }
    catch (x) { b.disabled = false; er.textContent = errT(x); if (/check used/.test(x.message)) rdState(true).then(() => { if (el.isConnected) pmTchBox(el, R) }).catch(() => { }) }
  };
}
window.pmTchBox = pmTchBox;
/* a small message on the next visit when the teacher has answered; never inside a test */
let tchShown = '';
window.pmTchNote = () => {
  const n = pmTch()?.list?.find(x => x.done && !x.seen); if (!n || tchShown === n.done || document.querySelector('.rx,.wx,.rpbn,.tchn') || document.body.classList.contains('inexam')) return; tchShown = n.done;
  const d = document.createElement('div'); d.className = 'card tchn'; d.setAttribute('role', 'status');
  d.innerHTML = `<span class="ptvi">${pmI('pen-line', '✍️')}</span><span style="flex:1;min-width:150px"><b>${T('The teacher has checked your Writing', 'Ustoz Writingingizni tekshirdi')}</b></span><button type="button" class="pri" data-pmtch="${+n.a}">${T('Read', 'Oʻqish')}</button><button type="button" aria-label="${T('Close', 'Yopish')}">✕</button>`;
  document.body.appendChild(d); d.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setTimeout(() => d.remove(), 0)));
};
const pmNum = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
RV.premium = async function () {
  app.innerHTML = skel(3);
  const prem = await pmState(true), M = RD.me || {};
  if (curViewIs() !== 'premium') return;
  if (RD.dead && ME() && !M.premium && window.rdDeadCard) return rdDeadCard('home', 'premium'); /* refused log-in key: never sell Premium to a student who may already have it */
  let tried = true; try { tried = !window.uxInfo || uxInfo().tried } catch (e) { }
  const [, code] = await Promise.all([pmOfferLoad(tried), prem && ME() ? rpc('promo_mine', { p_sid: ME().sid, p_pin: ME().pin }).catch(() => null) : null]);
  if (curViewIs() !== 'premium') return;
  const rows = pmRows();
  pmEv('pm_view');
  const cell = v => v === '–' ? '<td class="no">✕</td>' : v === '✅' ? '<td class="ok">✓</td>' : `<td class="ok">${v}</td>`;
  const wait = M.pay?.status === 'new' ? `<div class="card pmok"><b>${pmI('circle-check', '✅')} ${T('Your receipt was sent!', 'Chekingiz yuborildi!')}</b><p class="note" style="margin:6px 0 0">${T('The admin checks your receipt and Premium opens within 2 minutes.', 'Admin chekingizni koʻrib chiqadi va Premium 2 daqiqa ichida ochiladi.')}</p></div>` : '';
  const cta = prem
    ? wait + `<div class="card pmok"><b style="font-size:18px">${pmI('star', '⭐')} ${T('You have Premium', 'Sizda Premium bor')}</b>${M.until ? ` · ${T('until', 'gacha')} <b>${new Date(M.until).toLocaleDateString('ru-RU')}</b>` : ''}${pmMine()}<div class="row" style="justify-content:center;margin-top:10px"><button class="pri" data-go="plan">📅 ${T('My plan', 'Mening rejam')}</button><button data-go="pmock">🎙 ${T('Full Speaking mock', 'Toʻliq Speaking mock')}</button></div></div>${pmTchCard()}`
    : wait;
  /* 2026-12-22 (Islamov): three separate plan blocks right under the title; the "how much practice" calculator is gone;
     the books strip at the bottom only while this student can get (or has) the books */
  /* the receipt is being checked: the status only, no plans and no selling (2026-12-24) */
  if (!prem && wait) {
    app.innerHTML = `<div class="pmw pmc" data-wait="1"><div class="pmhd pthero"><div><h1>Premium</h1></div></div>${wait}<div class="row" style="justify-content:center;gap:8px;margin-top:14px"><button type="button" class="pri big" data-go="home">${T('Continue practising', 'Mashqni davom ettirish')}</button><button type="button" class="big" id="pmAg">${T('Send another receipt', 'Boshqa chek yuborish')}</button></div>${window.payAsk ? payAsk() : ''}</div>`;
    $('#pmAg').onclick = pmPayAgain; return;
  }
  /* a parent who opened the student's link (brand/boost.js) */
  const ota = /[?&]src=ota\b/.test(location.search) && !ME() ? `<div class="lota">${pmI('graduation-cap', '')}<span><b>${T('Your child asked for a plan on CEFRprep', 'Farzandingiz CEFRprepda tarif soʻradi')}</b><small>${T('Below: what each plan opens and its price. You pay to a card once, nothing is charged by itself. Questions: @xurshidvdv.', 'Quyida har bir tarif nimani ochishi va narxi. Toʻlov kartaga bir marta qilinadi, pul oʻzi yechilmaydi. Savollar uchun: @xurshidvdv.')}</small></span></div>` : '';
  const strip = pmOffer() || pmGuestOffer() || pmWaitOffer() || PM.of?.books || pmMaxBk() ? pmBooksStrip() : '';
  app.innerHTML = `<div class="pmw pmc">${ota}<div class="pmhd pthero">
  <div><h1>${prem ? 'Premium' : T('Choose your Premium', 'Premium tarifini tanlang')}</h1><p class="note">${prem ? T('Extend your plan: the new days are added to the end.', 'Muddatni uzaytiring: yangi kunlar oxiriga qoʻshiladi.') : T('Tap your exam date and we show the plan that lasts until it.', 'Imtihon sanangizni bosing, sizga yetadigan tarifni koʻrsatamiz.')}</p></div></div>${cta}${pmMyBooks()}${pmMyPromo(code)}
  <div id="pmEx">${!prem && window.pmExamBox ? pmExamBox() : ''}</div><div id="pmPl">${pmCards(prem)}</div>
  ${window.parBtn && !prem ? `<div id="pmUn">${parBtn()}${payAsk()}</div>` : ''}
  <details class="pmdet"><summary><span>${T('Free vs Premium: full table', 'Bepul va Premium: toʻliq jadval')}</span><span class="ar">${pmI('chevron-right', '▾')}</span></summary>
   ${pmTiers() ? pmTable() : `<p class="note" style="margin:10px 0 0">${T(`Premium here means Pro and Max. In Standard ${PM_LIM} tests (Speaking: ${PM_LIM} topics) of every section open, the rest is the same.`, `Jadvaldagi Premium: Pro va Max. Standard tarifida har boʻlimdan ${PM_LIM} ta test (Speakingda ${PM_LIM} ta mavzu) ochiladi, qolgani bir xil.`)}</p><table class="pmx"><thead><tr><th></th><th>🆓 ${T('Free', 'Bepul')}<small>0 soʻm</small></th><th class="pp">⭐ Premium</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td>${cell(r[1])}${cell(r[2])}</tr>`).join('')}</tbody></table>`}</details>${strip}</div>`;
  const bind = () => { pmCardsBind(); app.querySelectorAll('.pmbuy').forEach(b => b.onclick = () => { store.set('pmPlanD', +b.dataset.pm); pmEv('pm_plan_' + pmEvLen(+b.dataset.pm)); pmBuyGo() }) };
  bind(); pmMyBooksBind();
  const exam = () => { if (window.pmExamBind) pmExamBind(() => { const x = $('#pmEx'), w = $('#pmPl'); if (!x || !w) return; x.innerHTML = pmExamBox(); w.innerHTML = pmCards(prem); bind(); exam() }) };
  exam();
  if (window.parBind) parBind(() => { const d = +document.querySelector('.ptsg .on')?.dataset.to, P = pmPlans(); return P.find(p => pmD(p) === d) || pmSel() });
  if (window.pmProof && !prem) pmProof($('#pmUn'));
  pmTick(() => { const w = $('#pmPl'); if (!w || curViewIs() !== 'premium') return; w.innerHTML = pmCards(prem); bind(); if (!PM.of?.books && !pmMaxBk()) app.querySelector('.ptbs')?.remove() });
};

/* ---------- contextual offer: tapping a 🔒 shows one line about that feature, not the whole page ---------- */
function pmCtx(view, el) {
  const id = el?.dataset?.id || '', B = window.__pmBankN || 0;
  const C = {
    speaking: ['mic', '🎙', T('More Speaking topics', 'Koʻproq Speaking mavzusi'), T(`Standard opens 20 topics, Pro and Max all${B ? ' ' + B : ''}: B2/C1 sample answers, vocabulary and feedback on your answers.`, `Standard tarifida 20 ta, Pro va Maxda${B ? ' ' + B + ' ta mavzuning hammasi' : ' hamma mavzu'} ochiladi: B2/C1 namuna javoblar, lugʻat va javoblaringizga feedback.`)],
    phrases: ['message-circle', '💬', T('100 idioms, 100 linkers, 81 phrases by part, 60 phrasal verbs', '100 idioma, 100 bogʻlovchi, 81 ta qismlar boʻyicha ibora, 60 frazali feʼl'), T('With examples, word cards and quizzes. They lift your Speaking and Writing score.', 'Misollar, soʻz kartalari va testlar bilan. Speaking va Writing ballingizni oshiradi.')],
    feedback: ['message-square-quote', '📝', T('Feedback on every answer', 'Har javobingizga feedback'), T('Send your answer and get a score, your mistakes and a better version. Every day.', 'Javobingizni yuborasiz: ball, xatolar va yaxshilangan variantni olasiz. Har kuni.')],
    reading: ['book-open', '📖', T('More Reading tests', 'Koʻproq Reading testi'), T('Every test with explanations for each answer and a PDF.', 'Har bir test, har bir javobga izoh va PDF bilan.')],
    listening: ['headphones', '🎧', T('More Listening tests', 'Koʻproq Listening testi'), T('Real exam audio flow, with transcripts and explanations.', 'Haqiqiy imtihon tartibidagi audio, transkript va izohlar bilan.')],
    writing: ['pen-line', '✍️', T('More Writing tests', 'Koʻproq Writing testi'), T('Feedback on your Writing every day, all templates, model answers and exercises.', 'Har kuni Writing feedback, barcha shablonlar, namuna javoblar va mashqlar.')],
    grammar: ['ruler', '📐', T('More grammar lessons', 'Koʻproq grammatika darsi'), T('Every topic from your plan: the rule, exercises and using it in Speaking and Writing.', 'Rejangizdagi har bir mavzu: qoida, mashqlar, Speaking va Writingda qoʻllash.')],
    articles: ['newspaper', '📰', T('More articles', 'Koʻproq maqola'), T('B1, B2 and C1, with Uzbek word lists, exercises and PDF.', 'B1, B2 va C1, oʻzbekcha soʻzlar roʻyxati, mashqlar va PDF bilan.')],
    plan: ['calendar-days', '📅', T('Your personal 1-month plan', 'Shaxsiy 1 oylik reja'), T('Tasks for every day up to your exam, reminders in Telegram, progress chart and word cards.', 'Imtihoningizgacha har kunlik vazifalar, Telegramda eslatma, progress grafigi va soʻz kartalari.')],
    mock: ['mic', '🎙', T('Full Speaking mock', 'Toʻliq Speaking mock'), T('Take a full Speaking mock on your own, any time. Results come to your Telegram.', 'Istalgan vaqtda mustaqil toʻliq Speaking mock. Natija Telegramingizga keladi.')],
    all: ['star', '⭐', 'Premium', T('More tests, feedback and your personal plan for one payment.', 'Koʻproq test, feedback va shaxsiy reja bitta toʻlovda.')],
  };
  let k = 'all';
  if (el && el.classList.contains('pfbgo')) k = 'feedback';
  else if (id === 'linkers' || id === 'idioms' || id === 'phrases' || id === 'phrasal') k = 'phrases';
  else k = ({ learn: 'speaking', topic: 'speaking', practice: 'speaking', vocab: 'phrases', reading: 'reading', rtest: 'reading', rpart: 'reading', rres: 'reading', listening: 'listening', ltest: 'listening', lpart: 'listening', lres: 'listening', writing: 'writing', wtask: 'writing', wtpl: 'writing', wdrill: 'writing', wbuild: 'writing', wtest: 'writing', wres: 'writing', whist: 'writing', grammar: 'grammar', gram: 'grammar', articles: 'articles', article: 'articles', podcasts: 'podcasts', pod: 'podcasts', plan: 'plan', month: 'plan', goal: 'plan', cards: 'plan', pmock: 'mock', tutor: 'tutor' })[view] || 'all';
  return Object.assign(C[k] || C.all, { k: C[k] ? k : 'all' });
}
/* the same sheet for a student who has Standard or Pro: what the running plan opened and which plan opens this */
function pmPlanCtx(k) {
  const P = window.planNow && planNow(); if (!P || P.t === 3 || !P.t) return pmLim() && !P ? ['book-open', '📖', T('Opens with a bigger plan', 'Kattaroq tarifda ochiladi'), T(`Your plan opens tests 1–${pmLim()} of every section.`, `Tarifingizda har boʻlimda 1–${pmLim()}-testlar ochiq.`)] : null;
  const c = P.cap || {}, b = pmTiers()?.['2'], nm = planNm(), up = P.t === 1, keep = T(' It opens at once and the days you have left are kept.', ' Darhol ochiladi, qolgan kunlaringiz ham saqlanadi.');
  const one = { articles: 'art', grammar: 'gr' }[k] || k, title = up && one !== 'grmax' ? T('Opens with Pro and Max', 'Pro va Max tariflarida ochiladi') : T('Opens with Max', 'Max tarifida ochiladi');
  const X = {
    art: ['newspaper', '📰', T(`You have opened all ${c.art} articles of ${nm}.`, `${nm} tarifidagi ${c.art} ta maqolaning hammasini ochdingiz.`), T(up && b ? `Pro opens ${b.art} articles, Max all 150.` : 'Max opens all 150.', up && b ? `Pro ${b.art} ta maqola ochadi, Max 150 tasini ham.` : 'Max 150 tasini ham ochadi.')],
    gr: ['ruler', '📐', T(`You have opened all ${c.gr} grammar lessons of ${nm}.`, `${nm} tarifidagi ${c.gr} ta grammatika darsining hammasini ochdingiz.`), T(up && b ? `Pro opens ${b.gr} lessons, Max all 30.` : 'Max opens all 30.', up && b ? `Pro ${b.gr} ta dars ochadi, Max 30 tasini ham.` : 'Max 30 tasini ham ochadi.')],
    grmax: ['ruler', '📐', T('This is one of the special B2–C1 lessons.', 'Bu maxsus B2–C1 darslaridan biri.'), T('They come with Max.', 'Ular Max tarifida ochiladi.') + (pmMax() ? T(' Max also gives a weekly Writing check by the teacher.', ' Maxda har hafta ustoz Writingingizni ham tekshiradi.') : '')],
    mock: ['timer', '⏱', T(`You have used all ${c.mock} full mocks of ${nm}. The single parts of your tests stay open.`, `${nm} tarifidagi ${c.mock} ta toʻliq mockni ishlatdingiz. Testlaringizning alohida partlari ochiq qoladi.`), T(up ? 'Pro opens full mocks of 50 tests in every section, Max all of them.' : 'Max opens all of them.', up ? 'Pro har boʻlimda 50 ta testning toʻliq mockini ochadi, Max hammasini.' : 'Max hammasini ochadi.')],
    smock: ['mic', '🎙', T(`You have used all ${c.smock} Speaking mocks of ${nm}.`, `${nm} tarifidagi ${c.smock} ta Speaking mockni ishlatdingiz.`), T(up && b ? `Pro gives ${b.smock} Speaking mocks, Max all of them.` : 'Max opens all of them.', up && b ? `Pro ${b.smock} ta Speaking mock beradi, Max hammasini.` : 'Max hammasini ochadi.')],
  }[one] || (c.test != null ? ['book-open', '📖', T(`Your ${nm} plan opens tests 1–${c.test} of every section.`, `${nm} tarifingizda har boʻlimda 1–${c.test}-testlar ochiq.`), T(up && b ? `Pro opens ${b.test} tests of every section, Max all of them.` : 'Max opens all of them.', up && b ? `Pro har boʻlimda ${b.test} ta test ochadi, Max hammasini.` : 'Max hammasini ochadi.')] : null);
  return X && [X[0], X[1], title, X[2] + ' ' + X[3] + keep];
}
window.pmPlanSheet = async k => { await pmCfg(); if (pmPlanCtx(k)) pmSheet(['star', '⭐', '', ''], k); else go('premium') };
function pmSheet(c, k) {
  pmSheetClose();
  pmEv('pm_lock_' + String(k || 'all').slice(0, 20)); /* which lock was tapped (Statistika: payment funnel) */
  const lp = pmPlanCtx(k); if (lp) c = lp;
  let mi = null; try { mi = window.prepMine ? prepMine() : null } catch (e) { } /* one line from the student's own results (brand/sell.js) */
  const w = document.createElement('div'); w.className = 'pmsh'; 
  w.innerHTML = `<div class="pmshbg" data-x></div><div class="pmshc"><button type="button" class="pmshx" data-x aria-label="${T('Close', 'Yopish')}">${pmI('x', '✕')}</button>
   <span class="pmshi">${pmI(c[0], c[1])}</span><span class="pmshtag">${pmI('star', '⭐')} Premium</span><h2 id="pmShT">${c[2]}</h2><p>${c[3]}</p>${mi ? `<p class="pmshme">${pmI('target', '🎯')}<span><b>${mi.head}</b>${mi.days != null ? ' ' + T(`${mi.days} days to your exam.`, `Imtihongacha ${mi.days} kun.`) : ''}</span></p>` : ''}
   <button type="button" class="pri big prembtn" id="pmShBuy">${pmI('star', '⭐')} ${T('See the plans', 'Tariflarni koʻrish')}</button></div>`;
  document.body.appendChild(w);
  const prevFocus = document.activeElement;
  w.querySelectorAll('[data-x]').forEach(x => x.onclick = () => pmSheetClose());
  $('#pmShBuy').onclick = () => { pmEv('pm_lock_buy'); pmSheetClose(); go('premium') };
  if (window.prepBox) w._bx = prepBox(w.querySelector('.pmshc'), c[2], () => { });
  w._k = e => { if (e.key === 'Escape') pmSheetClose() }; document.addEventListener('keydown', w._k);
  const v0 = window.__curView ? __curView() : ''; w._iv = setInterval(() => { if (!w.isConnected || (window.__curView && __curView() !== v0)) pmSheetClose() }, 300);
  w._pf = prevFocus; requestAnimationFrame(() => { w.classList.add('on'); $('#pmShBuy')?.focus({ preventScroll: true }) });
}
function pmSheetClose() { const w = document.querySelector('.pmsh'); if (!w) return; document.removeEventListener('keydown', w._k); clearInterval(w._iv); if (w._bx) w._bx(); w.remove(); try { w._pf && w._pf.focus({ preventScroll: true }) } catch (e) { } }
window.pmSheet = pmSheet;
(function () {
  if (window.SITE !== 'prep') return;
  const SKIP = ['premium', 'rprem', 'rpay', 'home', 'account'];
  const LIST = ['learn', 'reading', 'listening', 'writing', 'grammar', 'articles'];
  let last = null;
  /* a tap on a locked item (data-go="premium"/"rprem") opens the short offer instead of the Premium page */
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (!g) return;
    const v = window.__curView ? __curView() : '';
    last = { go: g.dataset.go, view: v, t: Date.now(), el: g };
    if (!['premium', 'rprem'].includes(g.dataset.go) || SKIP.includes(v)) return;
    if (g.closest('nav,header,.tabbar,#tabbar,#psheet,.hubp,.npm,.pprem,.pmsh,[data-pmall]')) return;
    if (g.dataset.go === 'rprem' && g.classList.contains('big')) { e.preventDefault(); e.stopImmediatePropagation(); last = null; return go('premium') } /* the big "Get Premium" buttons on lock pages open the three plans */
    e.preventDefault(); e.stopImmediatePropagation(); last = null;
    { const c = pmCtx(v, g); pmSheet(c, g.dataset.pk || (g.dataset.id && /^g(2[1-9]|30)$/.test(g.dataset.id) ? 'grmax' : c.k)) } pmState().catch(() => { });
  }, true);
  /* a locked item that first opens its own page and then redirects (e.g. a locked Speaking topic): go back and show the offer */
  for (const k of ['premium', 'rprem']) {
    const orig = RV[k]; if (!orig) continue;
    RV[k] = function () {
      const L = last; last = null;
      if (L && Date.now() - L.t < 4000 && LIST.includes(L.view) && !['premium', 'rprem'].includes(L.go) && L.view !== L.go) {
        go(L.view); const c = pmCtx(L.go, L.el); pmSheet(c, c.k); return;
      }
      return orig.apply(this, arguments);
    };
  }
  /* topic count for the Speaking offer */
  /* from brand/counts.js, so no page downloads the Speaking bank (bank_pub.json) just for this number (2026-12-20) */
  window.__pmBankN = +((window.COUNTS || {}).speakingTopics) || 0;
})();
/* go to payment with the chosen plan; logs in / signs up first */
function pmBuyGo() { pmEv('pm_buy'); store.set('pmExt', pmIsPrem() ? 1 : 0); if (!ME()) { store.set('afterLogin', 'rprem'); return go('account') } go('rprem') }
function pmPayBind(F, onDone) {
  const me = ME(); let img = null;
  $('#payI').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { img = await rdShrink(f); const p = $('#payP'); p.src = img; p.classList.remove('hide'); $('#payE').textContent = ''; pmEv('pm_receipt') } catch (er) { ($('#payE') || {}).textContent = T('Could not read this file. Choose a screenshot (picture), not a PDF.', 'Bu fayl oʻqilmadi. PDF emas, chekning skrinshotini (rasm) tanlang.') } };
  F.onsubmit = async e => {
    e.preventDefault(); const er = $('#payE'), b = e.submitter || F.querySelector('button[type=submit]');
    if (!img) return er.textContent = T('Choose the screenshot first.', 'Avval skrinshotni tanlang.');
    b.disabled = true; b.textContent = T('Sending…', 'Yuborilmoqda…');
    const amt = +String($('#payA').value).replace(/\D/g, '') || null, p = pmSel();
    try {
      try { await rpc('pay_request_d', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img, p_days: pmD(p) }) }
      catch (x) {
        /* the prices changed after this page was opened: take the current plan with the same price, so the days match the money paid */
        if (/bad plan/i.test(x.message)) {
          const C = await rpc('prem_cfg', {}).catch(() => null), q = C && (C.plans || []).find(y => +(y.was || y.price) === +(p.was || p.price));
          if (q) { PM.cfg = C; await rpc('pay_request_d', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img, p_days: pmD(q) }); pmEv('pm_sent'); store.set('pmExt', 0); RD.me = null; return onDone() }
        }
        if (!/function|schema|bad plan/i.test(x.message)) throw x;
        if (p.m && pmD(p) % 30 === 0) { try { await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img, p_months: pmD(p) / 30 }) } catch (y) { if (/function|schema|bad plan/i.test(y.message)) await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img }); else throw y } }
        else await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img })
      }
      pmEv('pm_sent'); store.set('pmExt', 0); RD.me = null; onDone()
    } catch (x) {
      if (/wrong pin/i.test(x.message)) { setMe(null); store.set('afterLogin', 'rprem'); go('account'); return alertBox(T('Your login has ended. Log in again and send the receipt.', 'Akkauntga kirish muddati tugagan. Qayta kiring va chekni yuboring.')) }
      /* the answer was lost on the way but the receipt may have arrived: check before asking to send it again */
      if (x.net) { const was = RD.me?.pay?.id; RD.off = 0; await rdState(true); if (!RD.off && RD.me?.pay?.status === 'new' && RD.me.pay.id !== was) { pmEv('pm_sent'); store.set('pmExt', 0); return onDone() } }
      b.disabled = false; b.textContent = T('Send to the admin', 'Adminga yuborish'); er.textContent = /bad image/i.test(x.message) ? T('This picture cannot be sent. Take a screenshot of the receipt and choose it.', 'Bu rasm yuborilmadi. Chekni skrinshot qilib, oʻshani tanlang.') : /too many/i.test(x.message) ? T('Too many receipts today. Wait for the admin.', 'Bugun juda koʻp chek yuborildi. Admin javobini kuting.') : errT(x) }
  };
}
/* the waiting page → "send another receipt": the form opens again for this one receipt */
function pmPayAgain() { store.set('payAgain', RD.me?.pay?.id || 0); store.set('pmExt', pmIsPrem() ? 1 : 0); go('rprem') }
/* contact and "send to my parents" by the card, how long it takes under the send button */
function pmPayHelp(step1, F) {
  if (!window.payAsk || !step1 || !F) return;
  step1.insertAdjacentHTML('beforeend', parBtn()); F.insertAdjacentHTML('afterend', payAsk());
  F.querySelector('button[type=submit]').insertAdjacentHTML('afterend', `<p class="note" style="margin:10px 0 0;text-align:center">${T('The admin checks the receipt and Premium opens within 2 minutes.', 'Admin chekni koʻrib chiqadi, Premium 2 daqiqa ichida ochiladi.')}</p>`);
  const L = F.parentElement.querySelector(':scope > p.note:last-child'); if (L && /^3\./.test(L.textContent.trim())) L.remove();
  parBind(() => pmSel());
}
/* copy a text, also in old WebViews without navigator.clipboard */
function pmCopy(s, done) {
  const old = () => { const i = document.createElement('textarea'); i.value = s; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); try { if (document.execCommand('copy')) done() } catch (e) { } i.remove() };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(done, old); else old();
}
/* the copy button on the first payment page (reading.js #cpC): count it too */
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#cpC')) pmEv('pm_card_copy') });
/* Premium students can extend: their own payment form (the Reading page only shows "You have Premium") */
function pmExtendView() {
  if (window.payWait && RD.me?.pay?.status === 'new' && store.get('payAgain', 0) !== RD.me.pay.id) return payWait(pmPayAgain);
  const c = RD.cfg || {}, M = RD.me || {}, sel = pmSel();
  app.innerHTML = `<div class="rpay"><button data-go="premium">← Premium</button><h1 style="margin:14px 0 4px">${pmI('star', '⭐')} ${T('Extend Premium', 'Premium muddatini uzaytirish')}</h1><p class="note" style="font-size:16px;margin:0">${M.until ? T('Active until ', 'Hozir amal qiladi: ') + '<b>' + new Date(M.until).toLocaleDateString('ru-RU') + '</b>. ' : ''}${T('The new days are added to the end.', 'Yangi kunlar oxiriga qoʻshiladi.')}</p>
  ${M.pay?.status === 'new' ? `<div class="card" style="margin-top:16px;border:2px solid var(--acc);background:var(--mint-s,#fdffe0)"><b>${pmI('hourglass', '⏳')} ${T('Your receipt is being checked.', 'Chekingiz tekshirilmoqda.')}</b></div>` : ''}
  <div class="card" style="margin-top:16px" id="pmXp"><h3 style="margin-top:0">${T('Choose a plan', 'Tarifni tanlang')}</h3><div></div></div>
  <div class="card" style="margin-top:16px"><h3>1. ${T('Pay', 'Toʻlang')} <span class="pill rfree" id="pmXpr" style="font-size:16px">${pmSom(sel.price)}</span></h3><p class="note" style="margin-top:0">${T('Transfer the amount to this card with Click, Payme or any bank app.', 'Summani Click, Payme yoki istalgan bank ilovasi orqali shu kartaga oʻtkazing.')}</p>
   ${c.card ? `<div class="rcard"><div>${esc(c.card)}<small>${esc(c.holder || '')}</small></div><button type="button" id="cpX" style="background:var(--acc);color:var(--acc-ink);border-color:var(--acc)">${T('Copy', 'Nusxa olish')}</button></div>` : rdNoCard()}${c.note ? `<p class="note" style="margin:10px 0 0">${esc(c.note)}</p>` : ''}</div>
  <form class="card" id="payF" style="margin-top:14px"><h3>2. ${T('Send the receipt', 'Chekni yuboring')}</h3>
   <label class="btn" style="margin:0;width:100%">📎 ${T('Choose a screenshot', 'Skrinshotni tanlash')}<input type="file" id="payI" accept="image/*" class="hide"></label><img id="payP" class="rprev hide" alt="${T('Receipt picture', 'Chek rasmi')}">
   <label for="payA">${T('Amount paid', 'Toʻlangan summa')}</label><input id="payA" inputmode="numeric" value="${sel.price}">
   <p class="note" id="payE" role="alert" style="color:var(--red);min-height:22px"></p><button class="pri big" style="width:100%" type="submit">${T('Send to the admin', 'Adminga yuborish')}</button></form></div>`;
  pmPayHelp($('#pmXp').nextElementSibling, $('#payF'));
  const cp = $('#cpX'); if (cp) cp.onclick = () => pmCopy(String(c.card).replace(/\s/g, ''), () => { cp.textContent = T('Copied', 'Nusxalandi'); pmEv('pm_card_copy') });
  pmPayPlans($('#pmXp').lastElementChild, p => { $('#pmXpr').textContent = pmSom(p.price); $('#payA').value = p.price });
  pmPayBind($('#payF'), async () => { await rdState(true); pmExtendView() });
}
const curViewIs = () => (window.__curView ? window.__curView() : 'premium');

/* what the chosen plan opens, the same promise as on the plan cards: Standard opens PM_LIM tests of every section, Pro and Max all */
const pmPayNote = p => pmTiers() ? pmPayNew(p) : PM.bad ? `${pmName(p)}, ${pmLen(p)}.` : `${pmName(p)}, ${pmLen(p)}: ` + (pmD(p) < 30
  ? T(`${PM_LIM} tests each in Reading, Listening and Writing and ${PM_LIM} Speaking topics.`, `Reading, Listening va Writing boʻlimlarining har biridan ${PM_LIM} ta test, Speaking boʻlimidan ${PM_LIM} ta mavzu.`)
  : T('all Reading, Listening and Writing tests and all Speaking topics.', 'barcha Reading, Listening va Writing testlari, barcha Speaking mavzulari.'))
  + ' ' + T('With explanations, feedback, full mocks and your personal plan.', 'Izohlar, feedback, toʻliq mocklar va shaxsiy reja ham kiradi.');
function pmPayNew(p) {
  const n = pmTierN(p), c = pmTier(n), h = `${pmName(p)}, ${pmLen(p)}: `;
  if (n === 3) return h + T('everything is open', 'hamma narsa ochiq') + (pmMax() ? T(`, one Writing text a week is checked by the teacher ${PM_TCH.name}${pmMaxBk() ? ', and 4 mock books come as a gift' : ''}.`, `, har hafta bitta Writing matningizni ustoz ${PM_TCH.name} tekshiradi${pmMaxBk() ? ', 4 ta mock kitob sovgʻa' : ''}.`) : '.');
  return h + T(`${c.test} tests in every section, ${c.mock != null ? c.mock + ' full mocks' : 'their full mocks'}, ${c.smock} Speaking mocks, ${c.art} articles, ${c.gr} grammar lessons, feedback ${c.fb} a day and your personal plan.`, `har boʻlimda ${c.test} tagacha test, ${c.mock != null ? c.mock + ' ta toʻliq mock' : 'ularning toʻliq mocklari'}, ${c.smock} ta Speaking mock, ${c.art} ta maqola, ${c.gr} ta grammatika darsi, kuniga ${c.fb} ta feedback va shaxsiy reja.`);
}
/* make the payment page talk about Premium as a whole, not only Reading */
(function () {
  const orig = RV.rprem; if (!orig) return;
  RV.rprem = async function () {
    await orig.apply(this, arguments);
    if (window.payWait && document.querySelector('.rpay') && RD.me?.pay?.status === 'new' && store.get('payAgain', 0) !== RD.me.pay.id) { await pmOfferLoad(false); if (curViewIs() === 'rprem' && RD.me?.pay?.status === 'new') payWait(pmPayAgain); return }
    const note = document.querySelector('.rpay > p.note'), say = p => { if (note) note.textContent = pmPayNote(p) }; say(pmSel());
    const back = document.querySelector('.rpay > button[data-go="reading"]:not(.pri)'); if (back) { back.dataset.go = 'premium'; back.textContent = '← Premium' }
    const g = document.querySelector('.rpay button[data-go="reading"].pri'); if (g) { g.dataset.go = 'plan'; g.textContent = '📅 ' + T('Go to my plan', 'Rejamga oʻtish') }
    let F = $('#payF');
    if (!F) {
      if (!document.querySelector('.rpay') || !RD.me?.premium) return;
      await Promise.all([pmState(), pmOfferLoad(true)]); if (curViewIs() !== 'rprem') return;
      if (store.get('pmExt', 0)) return pmExtendView();
      const card = document.querySelector('.rpay'); if (card && !card.querySelector('.pmext')) card.insertAdjacentHTML('beforeend', `<p style="margin-top:12px"><button class="big pmext">🛒 ${T('Extend Premium', 'Premium muddatini uzaytirish')}</button></p>`);
      const x = document.querySelector('.pmext'); if (x) x.onclick = () => pmExtendView();
      return;
    }
    await Promise.all([pmState(), pmOfferLoad(true)]); F = $('#payF'); if (!F) return;
    const step1 = F.previousElementSibling, pill = step1?.querySelector('h3 .pill');
    const box = document.createElement('div'); box.className = 'card'; box.style.marginTop = '16px';
    box.innerHTML = `<h3 style="margin-top:0">${T('Choose a plan', 'Tarifni tanlang')}</h3><div></div>`;
    step1?.parentNode.insertBefore(box, step1);
    const upd = p => { say(p); if (pill) pill.textContent = pmSom(p.price); const a = $('#payA'); if (a) a.value = p.price };
    pmPayPlans(box.lastElementChild, upd);
    pmPayHelp(step1, F);
    pmPayBind(F, () => RV.rprem());
  };
})();

/* ---------- questionnaire ---------- */
const PM_Q = () => [
  { k: 'exam', ic: '📅', q: T('When do you want to take the CEFR exam?', 'CEFR imtihonini qachon topshirmoqchisiz?'), type: 'date', note: T('Choose a date, or press "Not sure yet".', 'Sanani tanlang yoki «Hali aniq emas»ni bosing.') },
  { k: 'cur', ic: '📊', q: T('What is your level now?', 'Hozirgi darajangiz qanday?'), opts: [['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['?', T("I don't know", 'Bilmayman')]] },
  { k: 'target', ic: '🎯', q: T('Which level do you want?', 'Qaysi darajani olmoqchisiz?'), opts: [['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1']] },
  { k: 'weak', ic: '😓', q: T('Which parts are the hardest for you?', 'Qaysi qismlar sizga eng qiyin?'), note: T('Choose 1 to 3.', '1 tadan 3 tagacha tanlang.'), multi: 3, opts: Object.keys(PM_SK).filter(k => !['mock', 'review'].includes(k)).map(k => [k, PM_SK[k][0] + ' ' + PM_SK[k][1]]) },
  { k: 'min', ic: '⏱', q: T('How much time can you study a day?', 'Kuniga dars qilishga qancha vaqt ajrata olasiz?'), opts: [['20', '20 ' + T('min', 'daq')], ['30', '30 ' + T('min', 'daq')], ['45', '45 ' + T('min', 'daq')], ['60', '1 ' + T('hour', 'soat')], ['90', '1.5 ' + T('hours', 'soat')], ['120', '2+ ' + T('hours', 'soat')]] },
  { k: 'days', ic: '🗓', q: T('How many days a week?', 'Haftada necha kun?'), opts: [['5', '5'], ['6', '6'], ['7', '7']] },
  { k: 'hour', ic: '🔔', q: T('When should the bot remind you?', 'Bot sizga soat nechada eslatsin?'), opts: ['7', '8', '9', '12', '15', '18', '19', '20', '21'].map(h => [h, String(h).padStart(2, '0') + ':00']) },
  { k: 'why', ic: '💡', q: T('Why do you need CEFR?', 'CEFR sizga nima uchun kerak?'), opt: 1, opts: [['uni', T('University / grant', 'Universitet / grant')], ['job', T('Job', 'Ish')], ['abroad', T('Study abroad', 'Chet elda oʻqish')], ['teacher', T('Teacher bonus', 'Oʻqituvchi ustamasi')], ['other', T('Other', 'Boshqa')]] },
  { k: 'prev', ic: '📝', q: T('Have you taken CEFR before? Your score (optional)', 'Avval CEFR topshirganmisiz? Natijangiz (ixtiyoriy)'), type: 'num', opt: 1 },
];
/* what the student already told us or showed (first-visit questions, exam date, weakest part): the first plan form opens filled in */
function pmKnown() {
  const o = store.get('onb', null) || {}, ex = store.get('exam', null), r = {};
  if (typeof ex === 'string' && ex >= pmToday()) r.exam = ex;
  if (['A2', 'B1', 'B2', '?'].includes(o.cur)) r.cur = o.cur;
  if (['B1', 'B2', 'C1'].includes(o.target)) r.target = o.target;
  if (o.mins) r.min = { 15: '20', 30: '30', 60: '60' }[o.mins] || '30';
  try { const w = window.prepMine && uxInfo().w; if (w && w.lost) r.weak = [w.s === 'r' ? 'reading' : 'listening'] } catch (e) { }
  return r;
}
RV.goal = async function () {
  const me = ME(); if (!me) { store.set('afterLogin', 'goal'); return go('account') }
  app.innerHTML = skel(3);
  if (!(await live(pmState()))) { app.innerHTML = pmLockHTML(T('Personal 1-month plan', 'Shaxsiy 1 oylik reja'), T('Answer a few questions and get a day-by-day plan for a month, with reminders in Telegram every day. This is a Premium feature.', 'Bir nechta savolga javob bering va bir oylik kunma-kun reja oling, har kuni Telegramda eslatib turiladi. Bu Premium imkoniyati.'), 'h1'); return }
  const g = await live(pmGoal(true)), A = Object.assign({ min: '30', days: '6', hour: '19', weak: [] }, g ? {} : pmKnown(), g?.answers || {});
  if (g?.hour != null) A.hour = String(g.hour);
  const today = pmToday();
  app.innerHTML = `<form class="pmq" id="pmF"><button type="button" data-go="plan">← ${T('My plan', 'Mening rejam')}</button><h1 style="margin:14px 0 4px">🎯 ${T('Your personal plan', 'Shaxsiy rejangiz')}</h1><p class="note" style="font-size:16px;margin:0">${T('Answer 9 short questions (2 minutes). We build a day-by-day plan for one month.', '9 ta qisqa savolga javob bering (2 daqiqa). Shunga qarab bir oylik kunma-kun reja tuzamiz.')}</p>
  ${PM_Q().map((q, i) => `<div class="card qb" data-k="${q.k}"><h3>${i + 1}. ${q.ic} ${q.q}${q.opt ? ` <span class="note" style="font-weight:400;font-size:14px">(${T('optional', 'ixtiyoriy')})</span>` : ''}</h3>${q.note ? `<p class="note">${q.note}</p>` : ''}
   ${q.type === 'date' ? `<div class="row"><input type="date" id="pmExam" min="${today}" value="${esc(A.exam || '')}" style="max-width:220px"><div class="chips"><button type="button" id="pmNoDate" class="${A.exam === '' || A.exam == null && g ? 'on' : ''}">${T('Not sure yet', 'Hali aniq emas')}</button></div></div>`
      : q.type === 'num' ? `<input id="pmPrev" inputmode="numeric" maxlength="3" placeholder="${T('e.g. 48', 'masalan: 48')}" value="${esc(A.prev || '')}" style="max-width:160px">`
        : `<div class="chips">${q.opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${(q.multi ? (A[q.k] || []).includes(v) : A[q.k] === v) ? 'on' : ''}">${l}</button>`).join('')}</div>`}</div>`).join('')}
  <p class="note" id="pmE" role="alert" style="color:var(--red);min-height:22px;margin-top:10px"></p><button class="pri big" style="width:100%" type="submit">✨ ${T('Build my plan', 'Rejamni tuzish')}</button>${g ? `<p class="note" style="text-align:center">${T('A new plan starts today and replaces the old one.', 'Yangi reja bugundan boshlanadi va eskisining oʻrnini oladi.')}</p>` : ''}</form>`;
  const Q = PM_Q();
  app.querySelectorAll('.qb').forEach(box => {
    const q = Q.find(x => x.k === box.dataset.k);
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      if (q.multi) { const L = A[q.k] = A[q.k] || [], v = b.dataset.v, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); else { if (L.length >= q.multi) L.shift(); L.push(v) } box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', L.includes(x.dataset.v))) }
      else { A[q.k] = A[q.k] === b.dataset.v && q.opt ? '' : b.dataset.v; box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === A[q.k])) }
    });
  });
  const nd = $('#pmNoDate'), ex = $('#pmExam');
  nd.onclick = () => { ex.value = ''; A.exam = ''; nd.classList.add('on') };
  ex.oninput = () => { A.exam = ex.value; nd.classList.toggle('on', !ex.value) };
  $('#pmF').onsubmit = async e => {
    e.preventDefault(); const er = $('#pmE'); A.exam = ex.value || (nd.classList.contains('on') ? '' : null); A.prev = $('#pmPrev').value.replace(/\D/g, '');
    const miss = [A.exam === null && 1, !A.cur && 2, !A.target && 3, !(A.weak || []).length && 4, !A.min && 5, !A.days && 6, !A.hour && 7].filter(Boolean);
    if (miss.length) { er.textContent = T('Please answer question ', 'Iltimos, quyidagi savolga javob bering: ') + miss.join(', '); app.querySelector(`.qb:nth-of-type(${miss[0]})`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
    if (A.exam && A.exam < today) return er.textContent = T('The exam date is in the past.', 'Imtihon sanasi oʻtib ketgan.');
    const btn = e.submitter || $('#pmF button[type=submit]'); btn.disabled = true; btn.textContent = T('Building…', 'Tuzilmoqda…');
    try {
      await loadMods(['listening', 'writing']).catch(() => { }); await Promise.all([typeof lsState === 'function' && lsState(), typeof wrState === 'function' && wrState()].map(x => Promise.resolve(x).catch(() => { })));
      const [B, AR] = await Promise.all([bank().catch(() => null), pmArts()]), plan = pmGen(A, B, AR);
      PM.goal = await rpc('goal_save', { p_sid: me.sid, p_pin: me.pin, p_answers: A, p_plan: plan, p_hour: +A.hour }); PM.gsid = me.sid;
      store.set('pmNew', 1); go('plan');
    } catch (x) { btn.disabled = false; btn.textContent = T('Build my plan', 'Rejamni tuzish'); er.textContent = /premium/i.test(x.message) ? T('Premium is needed.', 'Premium kerak.') : /function|schema/i.test(x.message) ? T('The plan is not ready yet. Please try again later.', 'Reja hali tayyor emas. Keyinroq qayta urinib koʻring.') : x.message }
  };
};

/* ---------- plan generator ---------- */
const pmToday = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
const pmAddDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const PM_LV = ['A1', 'A2', 'B1', 'B2', 'C1'];
/* plan task text → Grammar lesson id (same strings as PM_GR below), so old and new plans get an Open button.
   Lives here, not in grammar/grammar.js, since 2026-12-16: grammar.js is loaded on demand (index.html window.loadMod). */
const GR_PLAN = {
  'Present Simple va Present Continuous': 'g01', 'Past Simple (toʻgʻri va notoʻgʻri feʼllar)': 'g02', 'Present Perfect va Past Simple farqi': 'g03',
  'Future: will / going to / Present Continuous': 'g04', 'Comparatives va superlatives': 'g05', 'Modal verbs: can, must, have to, should': 'g06',
  'Countable / uncountable: much, many, a lot of': 'g07', 'Articles: a / an / the': 'g08', 'Prepositions of time and place': 'g09', 'Zero va First Conditional': 'g10',
  'Second Conditional': 'g11', 'Third Conditional': 'g12', 'Passive Voice (barcha zamonlarda)': 'g13', 'Relative clauses: who, which, that, whose': 'g14',
  'Reported speech': 'g15', 'Gerund va infinitive (enjoy doing / want to do)': 'g16', 'Past Perfect va Past Continuous': 'g17',
  "Modals of deduction: must / might / can't have": 'g18', 'Used to / be used to / get used to': 'g19', 'Linking words: although, however, despite, whereas': 'g20',
  'Mixed conditionals': 'g21', 'Inversion: Not only…, Rarely…, Had I known…': 'g22', 'Cleft sentences: What I like is…, It was… that…': 'g23',
  'Participle clauses': 'g24', 'Advanced passive: It is said that…, He is believed to…': 'g25', "Wish / If only / I'd rather": 'g26',
  'Hedging: tend to, it could be argued that…': 'g27', 'Future Perfect va Future Continuous': 'g28', 'Noun phrases va nominalisation': 'g29', 'Emphasis: do / does / did, such / so': 'g30',
};
/* longest match first, so "Third Conditional" is not taken for "Mixed conditionals" etc. */
function grFind(text) { const t = String(text || ''); let best = null; for (const k in GR_PLAN) if (t.includes(k) && (!best || k.length > best.length)) best = k; return best ? GR_PLAN[best] : null }
window.grFind = grFind;
const PM_GR = {
  low: ['Present Simple va Present Continuous', 'Past Simple (toʻgʻri va notoʻgʻri feʼllar)', 'Present Perfect va Past Simple farqi', 'Future: will / going to / Present Continuous', 'Comparatives va superlatives', 'Modal verbs: can, must, have to, should', 'Countable / uncountable: much, many, a lot of', 'Articles: a / an / the', 'Prepositions of time and place', 'Zero va First Conditional'],
  mid: ['Second Conditional', 'Third Conditional', 'Passive Voice (barcha zamonlarda)', 'Relative clauses: who, which, that, whose', 'Reported speech', 'Gerund va infinitive (enjoy doing / want to do)', 'Past Perfect va Past Continuous', 'Modals of deduction: must / might / can\'t have', 'Used to / be used to / get used to', 'Linking words: although, however, despite, whereas'],
  high: ['Mixed conditionals', 'Inversion: Not only…, Rarely…, Had I known…', 'Cleft sentences: What I like is…, It was… that…', 'Participle clauses', 'Advanced passive: It is said that…, He is believed to…', 'Wish / If only / I\'d rather', 'Hedging: tend to, it could be argued that…', 'Future Perfect va Future Continuous', 'Noun phrases va nominalisation', 'Emphasis: do / does / did, such / so'],
};
const PM_LI = [
  ['Listening: BBC Learning English «6 Minute English» — 1 epizod tinglang, 5 ta yangi soʻz yozing', 'low'],
  ['Listening: Multilevel Listening testidan 1 ta part ishlang, xatolarni transkript bilan tekshiring', 'all'],
  ['Listening: TED-Ed videosi (5 daq) — avval subtitrsiz, keyin inglizcha subtitr bilan tinglang', 'all'],
  ['Listening: shadowing — 2 daqiqalik audioni gapma-gap takrorlang', 'all'],
  ['Listening: inglizcha podcast 10 daq — asosiy 3 fikrni yozib oling', 'mid'],
  ['Listening: yangiliklar (BBC / VOA Learning English) — 1 ta xabar, raqam va ismlarni yozing', 'all'],
  ['Listening: Multilevel Listening toʻliq test (vaqt bilan), keyin xatolar tahlili', 'mid'],
];
const PM_WR = [
  ['Writing Task 1.1: doʻstingizga xat (50 soʻz) — yaqinda borgan joyingiz haqida', 'Writing 1.1'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — doʻkonga xizmat sifatidan shikoyat', 'Writing 1.2'],
  ['Writing Part 2: esse (180–200 soʻz) — «Onlayn taʼlim anʼanaviy darslardan yaxshimi?»', 'Writing 2'],
  ['Writing Task 1.1: doʻstingizga xat (50 soʻz) — yangi hobbingiz haqida', 'Writing 1.1'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — kursga yozilish haqida soʻrov', 'Writing 1.2'],
  ['Writing Part 2: esse (180–200 soʻz) — «Yoshlar telefonga juda koʻp vaqt sarflaydimi?»', 'Writing 2'],
  ['Writing: oldingi yozganingizni qayta oʻqing — grammatika, bogʻlovchilar va soʻz sonini tekshiring', 'Writing'],
  ['Writing Part 2: esse (180–200 soʻz) — «Shaharda yashash qishloqdan afzalmi?»', 'Writing 2'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — mahalla kutubxonasiga taklif', 'Writing 1.2'],
];
/* 2026-12-13 plan rotation: every Reading/Listening/Writing test (brand/counts.js), tests the student already did are skipped,
   1–2 graded articles a week, Writing tasks open the real task, vocabulary goes through every topic.
   Plan data shape is unchanged ({v,len,made,days:[{date,focus,rest?,tasks:[{s,t,m,go?,id?}]}]}), so saved plans render as before. */
const PM_WK = { t11: ['Task 1.1', 'norasmiy email, ~50 soʻz'], t12: ['Task 1.2', 'rasmiy email, 120–150 soʻz'], t2: ['Part 2', 'esse, 180–200 soʻz'] };
const pmCnt = (k, d) => Math.max(1, +((window.COUNTS || {})[k]) || d);
/* next test number from a rotating cursor: not used in this plan yet and not done before (falls back to "not used", then any) */
function pmNext(cur, total, used, done) {
  for (const strict of [true, false]) for (let i = 0; i < total; i++) {
    const n = (cur.i + i) % total + 1;
    if (used.has(n) || (strict && done(n))) continue;
    cur.i = n % total; used.add(n); return n;
  }
  const n = cur.i % total + 1; cur.i = n % total; return n;
}
/* article titles for the plan (articles/b1|b2|c1_pub.json); missing lists just give a task without the title */
async function pmArts() {
  const R = {};
  await Promise.all(['b1', 'b2', 'c1'].map(async l => {
    try { R[l] = typeof arLoad === 'function' ? await arLoad(l) : (await (await fetch('articles/' + l + '_pub.json?v=1')).json()).a } catch (e) { }
  }));
  return R;
}
function pmGen(A, B, AR) {
  const today = pmToday(), M = Math.max(20, +A.min || 30), per = +A.days || 6;
  let len = 30, toExam = null;
  if (A.exam) { toExam = Math.round((Date.parse(A.exam) - Date.parse(today)) / 864e5); if (toExam >= 3 && toExam < 30) len = toExam }
  const cur = Math.max(0, PM_LV.indexOf(A.cur)), lv = A.cur === '?' ? 2 : cur, weak = A.weak || [];
  const W = { speaking: 2, reading: 1.5, listening: 1.5, writing: 1.5, grammar: 1, vocabulary: .8 };
  weak.forEach(k => { if (W[k] != null) W[k] += 3 });
  const sumW = Object.values(W).reduce((a, b) => a + b, 0), cred = Object.fromEntries(Object.keys(W).map(k => [k, Math.random() * .1]));
  const topics = (B?.topics || []).slice(0, pmLim() || 999).map(t => ({ id: t.id, name: t.uz || t.en })), gl0 = lv <= 1 ? PM_GR.low : lv === 2 ? PM_GR.low.slice(4).concat(PM_GR.mid) : lv === 3 ? PM_GR.mid.slice(2).concat(PM_GR.high) : PM_GR.high;
  /* Standard and Pro: only lessons the plan can open (the B2–C1 lessons are in Max, three of them are free) */
  const gOk = g => { const id = grFind(g); return !window.planCap || planCap('gr') == null || !id || id <= 'g20' || ['g21', 'g22', 'g23'].includes(id) }, gl1 = gl0.filter(gOk), gl = gl1.length >= 6 ? gl1 : gl1.concat(PM_GR.mid.filter(g => !gl1.includes(g)));
  const lis = PM_LI.filter(x => x[1] === 'all' || (lv <= 2 ? x[1] === 'low' : x[1] === 'mid'));
  const C = { sp: 0, rd: 0, gr: 0, li: 0, wr: 0, vo: 0, ar: 0 }, rdParts = lv <= 1 ? [1, 2, 1, 2, 3] : lv === 2 ? [1, 2, 3, 4, 2, 3] : [3, 4, 5, 4, 5, 2];
  const restDow = per >= 7 ? [] : per === 6 ? [6] : [3, 6];
  const nMain = M <= 20 ? 1 : M <= 45 ? 2 : M <= 75 ? 3 : 4, cardsM = M <= 30 ? 5 : 10, slot = Math.max(10, Math.round((M - cardsM) / nMain / 5) * 5);
  const safe = f => { try { return !!f() } catch (e) { return false } };
  const lm = pmLim() || 999, nRd = Math.min(lm, pmCnt('reading', 70)), nLs = Math.min(lm, pmCnt('listening', 70)), nWr = Math.min(lm, pmCnt('writing', 70));
  const rdC = { i: 0 }, lsC = { i: 0 }, wrC = { i: 0 }, mkC = { i: Math.floor(nRd / 2) }, rdU = new Set(), lsU = new Set(), wrU = new Set(), mkU = new Set();
  const rdDone = (n, p) => safe(() => typeof rdBest === 'function' && (rdBest(n, 'part', p) || rdBest(n, 'mock', 0)));
  const lsDone = (n, p) => safe(() => typeof lsBest === 'function' && (lsBest(n, 'part', p) || lsBest(n, 'mock', 0)));
  const wrIsDone = (n, k) => safe(() => typeof wrDone === 'function' && (wrDone(n, 'task', k) || wrDone(n, 'mock')));
  const wrKs = lv <= 1 ? ['t11', 't12', 't11', 't2'] : lv === 2 ? ['t11', 't12', 't2', 't12', 't2'] : ['t12', 't2', 't2', 't11', 't2'];
  /* articles: one at the student's level and one a level above (A1/A2: only B1) */
  const arAt = lv <= 2 ? 'b1' : lv === 3 ? 'b2' : 'c1', arUp = lv <= 1 ? '' : lv === 2 ? 'b2' : 'c1';
  let arSeen = {}; try { arSeen = store.get('arDone', {}) || {} } catch (e) { }
  const arC = { b1: { i: 0 }, b2: { i: 0 }, c1: { i: 0 } }, arU = { b1: new Set(), b2: new Set(), c1: new Set() };
  const art = l => {
    const L = (AR && AR[l]) || [], N = L.length || 50, n = pmNext(arC[l], N, arU[l], i => !!arSeen[l + '-' + String(i).padStart(2, '0')]);
    const id = l + '-' + String(n).padStart(2, '0'), a = L.find(x => x.id === id);
    return { s: 'reading', t: `Maqola (${l.toUpperCase()})${a ? ': «' + a.t + '»' : ' №' + n} — oʻqing, yangi soʻzlarni yozing va mashqlarni bajaring`, m: 15, go: 'article', id };
  };
  const task = (s, m) => {
    if (s === 'speaking') { const L = Math.max(1, topics.length), t = topics[C.sp % L], p = ['p11', 'p2', 'p3'][(C.sp + Math.floor(C.sp / L)) % 3]; C.sp++; if (!t) return { s, t: 'Speaking: mock qismlari mashqi', m, go: 'practice' }; return { s, t: `Speaking: «${t.name}» — ${{ p11: 'Part 1.1 (3 savol)', p2: 'Part 2 (rasm, 3 savol)', p3: 'Part 3 (for / against)' }[p]}, keyin B2/C1 namuna bilan solishtiring`, m, go: 'topic', id: t.id + '|' + p } }
    if (s === 'reading') { const p = rdParts[C.rd % rdParts.length], n = pmNext(rdC, nRd, rdU, x => rdDone(x, p)); C.rd++; return { s, t: `Reading Test ${n} — Part ${p}, xatolaringizning izohini oʻqing`, m, go: 'rtest', id: `${n}|part|${p}` } }
    if (s === 'grammar') { const g = gl[C.gr++ % gl.length], gid = window.grFind && grFind(g); return gid ? { s, t: `Grammar: ${g} — Grammatika boʻlimida dars: qoida, mashqlar, Speaking va Writingda qoʻllash`, m, go: 'gram', id: gid } : { s, t: `Grammar: ${g} — qoidani oʻrganing, 10 ta gap yozing va 3 tasini gapirib ayting`, m } }
    if (s === 'listening') { if (typeof LS === 'undefined') return { s, t: lis[C.li++ % lis.length][0], m }; const lp = lv <= 1 ? [1, 2, 3, 1, 2, 4] : lv === 2 ? [2, 3, 4, 5, 1, 6] : [4, 5, 6, 3, 5, 6], p = lp[C.li % lp.length], n = pmNext(lsC, nLs, lsU, x => lsDone(x, p)); C.li++; return { s, t: `Listening Test ${n} — Part ${p}, xatolaringizni transkript bilan tekshiring`, m, go: 'ltest', id: `${n}|part|${p}` } }
    if (s === 'writing') {
      const i = C.wr++, k = wrKs[i % wrKs.length], K = PM_WK[k];
      /* every 4th Writing slot: the template and phrases for that task type, the rest: a real task with feedback */
      if (i % 4 === 3) return { s, t: `Writing ${K[0]}: shablon va foydali iboralarni oʻrganing, keyin shablon mashqini bajaring`, m, go: 'wtpl', id: k };
      const n = pmNext(wrC, nWr, wrU, x => wrIsDone(x, k));
      return { s, t: `Writing Test ${n} — ${K[0]} (${K[1]}), yozing va feedback oling`, m, go: 'wtest', id: `${n}|task|${k}` };
    }
    const VL = Math.max(1, topics.length), t = topics[(C.vo++ + Math.floor(VL / 2)) % VL]; return t ? { s: 'vocabulary', t: `Lugʻat: «${t.name}» mavzusidagi 12 ta soʻz — kartochka va test (7/10 dan yuqori)`, m, go: 'topic', id: t.id + '|vocab' } : { s: 'vocabulary', t: 'Lugʻat: 15 ta yangi soʻz va misollar', m };
  };
  const days = [];
  for (let d = 1; d <= len; d++) {
    const date = pmAddDays(today, d - 1), dow = (d - 1) % 7, wk = Math.floor((d - 1) / 7);
    const last = toExam != null && toExam < 30 && d >= len - 1;
    if (last) { days.push({ date, focus: d === len ? T('Day before the exam', 'Imtihon oldidan') : T('Light review', 'Yengil takrorlash'), tasks: d === len ? [{ s: 'review', t: 'Soʻz kartalarini takrorlang va 2 ta Speaking javobini ovoz chiqarib ayting. Erta uxlang!', m: 15, go: 'cards' }] : [{ s: 'review', t: 'Takroriy xatolaringizni koʻrib chiqing va har biridan 1 ta toʻgʻri gap ayting', m: 15, go: 'plan' }, { s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' }] }); continue }
    if (restDow.includes(dow)) { days.push({ date, rest: true, focus: T('Rest day', 'Dam olish'), tasks: [] }); continue }
    const tasks = [];
    const mockDay = dow === (restDow.includes(6) ? 5 : 6) && M >= 30;
    if (mockDay) {
      if (wk % 2 === 0 || M >= 60) tasks.push({ s: 'mock', t: 'Toʻliq Speaking mock (15 daq) — natija va feedback Telegramga keladi', m: 20, go: 'pmock' });
      if (wk % 2 === 1 || M >= 60) { const n = pmNext(mkC, nRd, mkU, x => rdU.has(x) || safe(() => typeof rdBest === 'function' && rdBest(x, 'mock', 0))); rdU.add(n); tasks.push({ s: 'mock', t: `Reading Test ${n} — toʻliq mock (60 daq)${M < 60 ? ', vaqtingiz kam boʻlsa 2 kunga boʻling' : ''}`, m: 60, go: 'rtest', id: `${n}|mock` }) }
      tasks.push({ s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' });
      days.push({ date, focus: T('Mock day', 'Mock kuni'), tasks }); continue;
    }
    const used = new Set();
    for (let i = 0; i < nMain; i++) {
      for (const k in cred) cred[k] += W[k];
      const s = Object.keys(cred).filter(k => !used.has(k)).sort((a, b) => cred[b] - cred[a])[0];
      cred[s] -= sumW; used.add(s); tasks.push(task(s, s === 'reading' || s === 'writing' ? Math.max(slot, 20) : slot));
    }
    /* articles: day 2 of the week at level, day 5 one level above (only when there is time for it) */
    if (dow === 1) tasks.push(art(arAt));
    if (dow === 4 && arUp && M >= 30) tasks.push(art(arUp));
    tasks.push({ s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' });
    days.push({ date, focus: [...used].map(k => PM_SK[k][1]).join(' + '), tasks });
  }
  return { v: 1, len, made: Date.now(), days };
}

/* ---------- level-up hook for the 2-week level check (brand/check.js, 2026-12-14) ----------
   If the check shows a level above the plan's level (answers.cur), the remaining days are rebuilt from today at the
   new level with the same pmGen (same data shape, same goal_save RPC; goal_save restarts the plan today). */
async function pmLvUpInfo(lv) {
  const to = ['B1', 'B2', 'C1'].includes(lv) ? lv : null; if (!to || !ME() || !cloudOn()) return null;
  if (!(await pmState())) return null;
  const g = await pmGoal(true); if (!g || !g.plan || !g.answers) return null;
  const A = g.answers, cur = A.cur === '?' || !A.cur ? 2 : PM_LV.indexOf(A.cur);
  if (PM_LV.indexOf(to) <= cur) return null;
  const left = (g.plan.days || []).length - Math.max(1, pmDayNo(g)) + 1; if (left < 3) return null;
  return { from: A.cur || '?', to, left };
}
async function pmLvUp(lv) {
  const me = ME(), info = await pmLvUpInfo(lv); if (!info) return null;
  const g = PM.goal, A = Object.assign({}, g.answers, { cur: info.to });
  await loadMods(['listening', 'writing']).catch(() => { }); await Promise.all([typeof lsState === 'function' && lsState(), typeof wrState === 'function' && wrState()].map(x => Promise.resolve(x).catch(() => { })));
  const [B, AR] = await Promise.all([bank().catch(() => null), pmArts()]), plan = pmGen(A, B, AR);
  if (plan.days.length > info.left) { plan.days = plan.days.slice(0, info.left); plan.len = plan.days.length }
  PM.goal = await rpc('goal_save', { p_sid: me.sid, p_pin: me.pin, p_answers: A, p_plan: plan, p_hour: +(g.hour != null ? g.hour : A.hour) || 9 }); PM.gsid = me.sid;
  return PM.goal;
}
window.pmLvUpInfo = pmLvUpInfo; window.pmLvUp = pmLvUp;

/* ---------- goal data ---------- */
async function pmGoal(force) {
  const me = ME(); if (!me || !cloudOn()) return null;
  if (!force && PM.goal !== undefined && PM.gsid === me.sid) return PM.goal;
  try { const r = await rpc('goal_me', { p_sid: me.sid, p_pin: me.pin }); PM.goal = r?.goal || null; PM.bot = r?.bot || null; PM.gsid = me.sid }
  catch (e) { PM.goal = null }
  return PM.goal;
}
const pmDayNo = g => Math.round((Date.parse(g.today) - Date.parse(g.start)) / 864e5) + 1;
const pmDayDone = (g, n) => { const x = g.plan?.days?.[n - 1]; return !!x && x.tasks.length > 0 && x.tasks.every((_, j) => g.done?.[n + ':' + j]) };
const pmDaysDone = g => (g.plan?.days || []).filter((x, i) => x.tasks.length && pmDayDone(g, i + 1)).length;
const pmDateLbl = iso => { const d = new Date(iso + 'T00:00:00Z'); return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') };
const pmStats = g => { let n = 0, d = 0; (g.plan?.days || []).forEach((x, i) => (x.tasks || []).forEach((_, j) => { n++; if (g.done?.[(i + 1) + ':' + j]) d++ })); return { n, d } };
/* The saved plan keeps its task texts as they were written (the bot sends them, grFind() reads the lesson from them). Only what is SHOWN is translated:
   pmTxt(text) in the language of the page. A text that is not known (an old plan) is shown as it is. */
const PM_GRT = { /* lesson id: [Uzbek, English] */
  g01: ['Hozirgi oddiy va davomli zamon (Present Simple, Present Continuous)', 'Present Simple and Present Continuous'], g02: ['Oʻtgan oddiy zamon: toʻgʻri va notoʻgʻri feʼllar (Past Simple)', 'Past Simple: regular and irregular verbs'],
  g03: ['Present Perfect va Past Simple farqi', 'Present Perfect or Past Simple'], g04: ['Kelasi zamon shakllari (will, going to, Present Continuous)', 'Future forms: will, going to, Present Continuous'],
  g05: ['Sifat darajalari: qiyosiy va orttirma (bigger, the biggest)', 'Comparatives and superlatives'], g06: ['Modal feʼllar (can, must, have to, should)', 'Modal verbs: can, must, have to, should'],
  g07: ['Sanaladigan va sanalmaydigan otlar (much, many, a lot of)', 'Countable and uncountable nouns: much, many, a lot of'], g08: ['Artikllar (a, an, the)', 'Articles: a, an, the'],
  g09: ['Vaqt va joy predloglari (in, on, at)', 'Prepositions of time and place'], g10: ['Shart gaplar: 0 va 1-tur (Zero, First Conditional)', 'Zero and First Conditional'],
  g11: ['Shart gaplar: 2-tur (Second Conditional)', 'Second Conditional'], g12: ['Shart gaplar: 3-tur (Third Conditional)', 'Third Conditional'],
  g13: ['Majhul nisbat, barcha zamonlarda (Passive Voice)', 'Passive voice in all tenses'], g14: ['Aniqlovchi ergash gaplar (who, which, that, whose)', 'Relative clauses: who, which, that, whose'],
  g15: ['Oʻzlashtirma gap (Reported speech)', 'Reported speech'], g16: ['Gerund va infinitiv (enjoy doing, want to do)', 'Gerund or infinitive: enjoy doing, want to do'],
  g17: ['Past Perfect va Past Continuous zamonlari', 'Past Perfect and Past Continuous'], g18: ['Taxmin bildiruvchi modal feʼllar (must, might, can\'t have)', 'Modals of deduction: must, might, can\'t have'],
  g19: ['Odat bildirish (used to, be used to, get used to)', 'used to, be used to, get used to'], g20: ['Bogʻlovchilar (although, however, despite, whereas)', 'Linking words: although, however, despite, whereas'],
  g21: ['Aralash shart gaplar (Mixed conditionals)', 'Mixed conditionals'], g22: ['Inversiya: soʻz tartibini oʻzgartirish (Not only…, Rarely…, Had I known…)', 'Inversion: Not only…, Rarely…, Had I known…'],
  g23: ['Urgʻu beruvchi gaplar (What I like is…, It was… that…)', 'Cleft sentences: What I like is…, It was… that…'], g24: ['Sifatdosh oborotlari (Participle clauses)', 'Participle clauses'],
  g25: ['Murakkab majhul nisbat (It is said that…, He is believed to…)', 'Advanced passive: It is said that…, He is believed to…'], g26: ['Istak va afsus bildirish (wish, if only, I\'d rather)', 'wish, if only, I\'d rather'],
  g27: ['Fikrni yumshatib aytish (tend to, it could be argued that…)', 'Hedging: tend to, it could be argued that…'], g28: ['Future Perfect va Future Continuous zamonlari', 'Future Perfect and Future Continuous'],
  g29: ['Ot birikmalari va otlashtirish (Noun phrases)', 'Noun phrases and nominalisation'], g30: ['Maʼnoni kuchaytirish (do, does, did, such, so)', 'Emphasis: do, does, did, such, so'],
};
const PM_TXE = [ /* [saved text, English, Uzbek when it differs from the saved one] */
  [/^Speaking: mock qismlari mashqi$/, 'Speaking: practise the parts of the mock', 'Speaking: mock qismlari boʻyicha mashq'],
  [/^Speaking: «(.+)» — Part (1\.1|2|3) \((.+)\), keyin B2\/C1 namuna bilan solishtiring$/, (m, n, p) => `Speaking: “${pmTopic(n)}”, Part ${p} (${p === '1.1' ? '3 questions' : p === '2' ? 'picture, 3 questions' : 'for and against'}), then compare with the B2/C1 sample`, (m, n, p, w) => `Speaking: «${n}», Part ${p} (${w === 'for / against' ? 'yoqlash va qarshi fikr' : w}), keyin B2/C1 namuna bilan solishtiring`],
  [/^(Reading|Listening) Test (\d+) — Part (\d), (?:xatolaringizning izohini oʻqing|xatolaringizni transkript bilan tekshiring)$/, (m, s, n, p) => `${s} Test ${n}, Part ${p}: ${s === 'Reading' ? 'then read why your mistakes are wrong' : 'then check your mistakes with the transcript'}`],
  [/^Reading Test (\d+) — toʻliq mock \(60 daq\)(.*)$/, (m, n, x) => `Reading Test ${n}: full mock (60 min)${x ? ', split it into 2 days if you are short of time' : ''}`],
  [/^Toʻliq Speaking mock \(15 daq\) — .*$/, 'Full Speaking mock (15 min): the result and feedback come to your Telegram'],
  [/^Writing Test (\d+) — (Task 1\.1|Task 1\.2|Part 2) \(.+\), yozing va feedback oling$/, (m, n, k) => `Writing Test ${n}, ${k} (${pmWkE(k)}): write it and get feedback`],
  [/^Writing (Task 1\.1|Task 1\.2|Part 2): shablon va foydali iboralarni oʻrganing, keyin shablon mashqini bajaring$/, (m, k) => `Writing ${k}: learn the template and useful phrases, then do the template exercise`],
  [/^Lugʻat: «(.+)» mavzusidagi 12 ta soʻz — .*$/, (m, n) => `Vocabulary: 12 words on “${pmTopic(n)}”, cards and a test (over 7/10)`],
  [/^Lugʻat: 15 ta yangi soʻz va misollar$/, 'Vocabulary: 15 new words with examples'],
  [/^Bugungi soʻz kartalari$/, 'Today\'s word cards'],
  [/^Soʻz kartalarini takrorlang va 2 ta Speaking.*$/, 'Review your word cards and say 2 Speaking answers out loud. Go to bed early!'],
  [/^Takroriy xatolaringizni koʻrib chiqing.*$/, 'Look at the mistakes you repeat and say 1 correct sentence for each'],
  [/^Maqola \((B1|B2|C1)\)(?:: «(.+)»| №(\d+)) — .*$/, (m, l, t, n) => `Article (${l})${t ? ': “' + t + '”' : ' no. ' + n}: read it, write down the new words and do the exercises`],
  [/^Listening: BBC Learning English .*$/, 'Listening: BBC Learning English “6 Minute English”: listen to 1 episode, write down 5 new words'],
  [/^Listening: Multilevel Listening testidan 1 ta part.*$/, 'Listening: do 1 part of a Multilevel Listening test, check your mistakes with the transcript'],
  [/^Listening: TED-Ed .*$/, 'Listening: a TED-Ed video (5 min): first without subtitles, then with English subtitles'],
  [/^Listening: shadowing .*$/, 'Listening: shadowing: repeat 2 minutes of audio sentence by sentence', 'Listening: 2 daqiqalik audioni gapma-gap ortidan takrorlang (shadowing)'],
  [/^Listening: inglizcha podcast .*$/, 'Listening: an English podcast, 10 min: write down the 3 main ideas'],
  [/^Listening: yangiliklar .*$/, 'Listening: the news (BBC / VOA Learning English): 1 story, write down the numbers and names'],
  [/^Listening: Multilevel Listening toʻliq test.*$/, 'Listening: a full timed Multilevel Listening test, then look at your mistakes'],
];
const pmWkE = k => ({ 'Task 1.1': 'informal email, ~50 words', 'Task 1.2': 'formal email, 120–150 words', 'Part 2': 'essay, 180–200 words' })[k];
const PM_TPE = { 'Oila': 'Family', 'Texnologiya': 'Technology', 'Atrof-muhit': 'Environment', 'Taʼlim': 'Education', 'Ish va kasb': 'Work and careers', 'Salomatlik va sport': 'Health and sport', 'Sayohat va turizm': 'Travel and tourism', 'OAV va ijtimoiy tarmoqlar': 'Media and social media', 'Shahar va qishloq hayoti': 'City and village life', 'Taom va pazandalik': 'Food and cooking', 'Sport va musobaqalar': 'Sport and competitions', 'Qiziqishlar va boʻsh vaqt': 'Hobbies and free time', 'Doʻstlar va munosabatlar': 'Friends and relationships', 'Xarid qilish': 'Shopping', 'Pul va moliya': 'Money and finance', 'Kitob va kitobxonlik': 'Books and reading', 'Musiqa va sanʼat': 'Music and arts', 'Kino va televideniye': 'Films and TV', 'Uy-joy': 'Home and housing', 'Ob-havo va fasllar': 'Weather and seasons', 'Transport': 'Transport', 'Anʼanalar va bayramlar': 'Traditions and celebrations', 'Til oʻrganish': 'Learning languages', 'Kiyim va moda': 'Clothes and fashion', 'Hayvonlar va tabiat': 'Animals and nature', 'Bolalik va xotiralar': 'Childhood and memories', 'Fan va koinot': 'Science and space', 'Qonun va jinoyat': 'Law and crime', 'Muvaffaqiyat va maqsadlar': 'Success and ambitions', 'Mashhur insonlar': 'Famous people' };
const pmTopic = n => PM_TPE[n] || n;
function pmTxt(t) {
  t = String(t || ''); const uz = LANG() === 'uz';
  const g = /^Grammar: (.+) — (Grammatika boʻlimida dars|qoidani oʻrganing)/.exec(t);
  if (g) { const id = grFind(g[1]), n = id && PM_GRT[id]; if (!n) return t; const les = g[2][0] === 'G';
    return uz ? `Grammatika: ${n[0]}. ${les ? 'Dars: qoida, mashqlar, Speaking va Writingda qoʻllash' : 'Qoidani oʻrganing, 10 ta gap yozing va 3 tasini gapirib ayting'}` : `Grammar: ${n[1]}. ${les ? 'Lesson: the rule, exercises, using it in Speaking and Writing' : 'Learn the rule, write 10 sentences and say 3 of them out loud'}` }
  for (const [rx, en, u] of PM_TXE) if (rx.test(t)) { const to = uz ? u : en; return to ? t.replace(rx, to) : t }
  return t;
}
/* the short title of a day ("Speaking + Grammar", "Mock kuni"): it was saved in the language the plan was made in */
const pmSkN = n => ({ Grammar: T('Grammar', 'Grammatika'), Vocabulary: T('Vocabulary', 'Lugʻat'), Takrorlash: T('Review', 'Takrorlash') })[n] || n;
const PM_FOC = [['Speaking'], ['Reading'], ['Listening'], ['Writing'], ['Grammar', 'Grammatika'], ['Vocabulary', 'Lugʻat'], ['Mock day', 'Mock kuni'], ['Rest day', 'Dam olish'], ['Light review', 'Yengil takrorlash'], ['Day before the exam', 'Imtihon oldidan']];
const pmFoc = f => String(f || '').split(' + ').map(x => { const p = PM_FOC.find(y => y.includes(x)); return p ? T(p[0], p[1] || p[0]) : x }).join(' + ');
window.pmTxt = pmTxt;
function pmTaskRow(g, day, i, x, ro) {
  /* plans made before the Grammar section have no link: find the lesson from the task text */
  if (x.s === 'grammar' && !x.go && window.grFind) { const gid = grFind(x.t); if (gid) x = Object.assign({}, x, { go: 'gram', id: gid }) }
  const ok = !!g.done?.[day + ':' + i], sk = PM_SK[x.s] || ['•', ''];
  return `<div class="pmtk rjk ${ok ? 'ok' : ''}">${ro ? `<span class="cb rjc" aria-hidden="true">${ok ? '✓' : ''}</span>` : `<button class="cb rjc" data-tk="${day}:${i}" aria-pressed="${ok}" aria-label="${T('Done', 'Bajarildi')}">${ok ? '✓' : ''}</button>`}<span class="rji">${sk[0]}</span><span class="rjx"><span class="tt">${esc(pmTxt(x.t))}</span>${x.m ? `<small class="tm">${sk[1] ? esc(pmSkN(sk[1])) + ' · ' : ''}${x.m} ${T('min', 'daq')}</small>` : ''}</span>${!ro && x.go ? `<button class="sm rjo" data-pgo2="${esc(x.go)}" data-pid="${esc(x.id || '')}">${T('Open', 'Ochish')}</button>` : ''}</div>`;
}
function pmBindTicks(root, g, redraw) {
  const me = ME();
  root.querySelectorAll('[data-tk]').forEach(b => b.onclick = async () => {
    const k = b.dataset.tk, on = !g.done?.[k], [d, i] = k.split(':').map(Number);
    g.done = Object.assign({}, g.done); if (on) g.done[k] = true; else delete g.done[k]; redraw();
    try { g.done = await rpc('goal_tick', { p_sid: me.sid, p_pin: me.pin, p_day: d, p_i: i, p_on: on }) } catch (e) { alertBox(errT(e)) }
    if (on) { const day = g.plan.days[d - 1]; if (day && day.tasks.every((_, j) => g.done[d + ':' + j])) alertBox('🎉 ' + T("Today's plan is done. Great work!", 'Bugungi reja bajarildi. Barakalla!')) }
  });
  root.querySelectorAll('[data-pgo2]').forEach(b => b.onclick = () => { try { sessionStorage.setItem('grFrom', b.dataset.pgo2 === 'gram' ? 'plan' : '') } catch (e) { } go(b.dataset.pgo2, b.dataset.pid || undefined) });
}

/* block shown at the top of "My plan" (Premium). Returns html + bind().
   2026-12-21 redesign (Islamov: "Rejam" colours were confusing): one card, navy top band with today's focus and a
   progress ring, plain task rows (ring check · icon · title · minutes · small "Ochish"), ONE mint main button,
   then small outline links and a one-line Telegram reminder row. Colours only from prep.css tokens. */
const pmRing = (d, n) => { const p = n ? Math.round(d / n * 100) : 0; return `<span class="rjring" style="--p:${p}" role="img" aria-label="${d}/${n}"><b>${d}<small>/${n}</small></b></span>` };
async function pmPlanBlock() {
  const g = await pmGoal(true);
  if (!g) return { has: false, html: `<div class="card rjp rjnew"><div class="rjh"><span class="rjhi">🎯</span><div class="rjht"><small>${T('Personal plan', 'Shaxsiy reja')}</small><b>${T('Build your 1-month plan', 'Oylik rejangizni tuzing')}</b><span>${T('9 short questions, 2 minutes. Then a day-by-day plan and Telegram reminders every morning and evening.', '9 ta qisqa savol, 2 daqiqa. Keyin kunma-kun reja, ertalab va kechqurun Telegram eslatma.')}</span></div></div><div class="rjb"><button class="pri big rjmain" data-go="goal">${T('Build my plan', 'Rejamni tuzish')} →</button></div></div>`, bind() { } };
  const box = { has: true, html: '<div id="pmBlk"></div>' };
  box.bind = () => {
    const el = $('#pmBlk'); if (!el) return;
    const draw = () => {
      const dn = pmDayNo(g), D = g.plan?.days || [], len = D.length, day = D[dn - 1], st = pmStats(g), A = g.answers || {};
      const exD = A.exam ? Math.round((Date.parse(A.exam) - Date.parse(g.today)) / 864e5) : null;
      const bot = g.bot || PM.bot, link = bot ? `https://t.me/${bot}?start=g_${g.code}` : '';
      const dd = day ? day.tasks.filter((_, i) => g.done?.[dn + ':' + i]).length : 0, nT = day ? day.tasks.length : 0, all = !!day && nT > 0 && dd === nT, nx = D[dn];
      const mins = day ? day.tasks.reduce((s, x) => s + (+x.m || 0), 0) : 0;
      let top, body = '';
      if (dn > len) {
        top = `<span class="rjhi">🏁</span><div class="rjht"><small>${T('Monthly plan', 'Oylik reja')}</small><b>${T('Your plan is finished', 'Rejangiz tugadi')}</b><span>${T('Build the plan for the next month.', 'Keyingi oy uchun yangi reja tuzing.')}</span></div>`;
        body = `<button class="pri big rjmain" data-go="goal">${T('New plan', 'Yangi reja')} →</button>`;
      } else if (!day || (day.rest && !nT)) {
        top = `<span class="rjhi">😌</span><div class="rjht"><small>${T('Monthly plan', 'Oylik reja')} · ${Math.min(dn, len)}-${T('day', 'kun')} / ${len}</small><b>${T('Rest day', 'Dam olish kuni')}</b><span>${T('If you want, review your word cards for 10 minutes.', 'Xohlasangiz, 10 daqiqa soʻz kartalarini takrorlang.')}</span></div>`;
        body = `<button class="rjmain big" data-go="cards">${T('Word cards', 'Soʻz kartalari')} →</button>`;
      } else {
        top = `<div class="rjht"><small>${T('Monthly plan', 'Oylik reja')} · ${dn}-${T('day', 'kun')} / ${len} · ${pmDateLbl(day.date || g.today)}</small><b>${all ? T('Today is done!', 'Bugun bajarildi!') : esc(pmFoc(day.focus) || T('Today', 'Bugun'))}</b><span>${all ? (nx ? (nx.rest && !nx.tasks.length ? T('Tomorrow is a rest day.', 'Ertaga dam olish kuni.') : T('Tomorrow: ', 'Ertaga: ') + esc(pmFoc(nx.focus))) : T('This was the last day of the plan.', 'Bu rejaning oxirgi kuni edi.')) : `~${mins} ${T('min', 'daq')} · ${nT} ${T('tasks', 'ta vazifa')}`}</span></div>${pmRing(dd, nT)}`;
        body = `<div class="rjl">${day.tasks.map((x, i) => pmTaskRow(g, dn, i, x)).join('')}</div>`
          + (all ? '' : `<button class="pri big rjmain pmdone">${T(`Finish day ${dn}`, `${dn}-kunni yakunlash`)}</button>`);
      }
      const meta = [A.cur && A.cur !== '?' ? `${esc(A.cur)} → <b>${esc(A.target || '')}</b>` : A.target ? `${T('Target', 'Maqsad')} <b>${esc(A.target)}</b>` : '', exD != null && exD >= 0 ? `${T('exam in', 'imtihongacha')} <b>${exD} ${T('days', 'kun')}</b>` : ''].filter(Boolean).join(' · ');
      const rem = g.linked ? `<span class="rjti">🔔</span><span class="rjtx">${T('Telegram reminder', 'Telegram eslatma')}${g.remind ? '' : ' · <b>' + T('off', 'oʻchiq') + '</b>'}</span><select id="pmHr" aria-label="${T('Reminder time', 'Eslatma vaqti')}">${[6, 7, 8, 9, 10, 12, 14, 15, 17, 18, 19, 20, 21].map(h => `<option value="${h}" ${h === g.hour ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select><button class="sm" id="pmRm">${g.remind ? T('Turn off', 'Oʻchirish') : T('Turn on', 'Yoqish')}</button>`
        : link ? `<span class="rjti">🔔</span><span class="rjtx">${T('Daily reminder at', 'Har kuni eslatma, soat')} <b>${String(g.hour).padStart(2, '0')}:00</b></span><a class="btn sm" id="pmTg" href="${link}" target="_blank" rel="noopener">✈️ ${T('Connect', 'Ulash')}</a><button class="sm ghostl" id="pmChk">${T('I pressed Start', 'Start bosdim')}</button>`
          : `<span class="rjti">🔔</span><span class="rjtx">${T('Telegram reminders will be available soon.', 'Telegram eslatmalari tez orada ishga tushadi.')}</span>`;
      el.innerHTML = `<div class="card rjp"><div class="rjh">${top}</div>
      <div class="rjb">${meta || st.n ? `<div class="rjmeta"><span>${meta}</span><span>${T('month', 'oy')}: <b>${st.d}/${st.n}</b></span></div><div class="rjbar" aria-hidden="true"><i style="width:${st.n ? st.d / st.n * 100 : 0}%"></i></div>` : ''}
      ${body}
      <div class="rjlinks"><button class="sm" data-go="month">📅 ${T('Whole month', 'Butun oy')}</button><button class="sm" data-go="goal">✏️ ${T('Change answers', 'Javoblarni oʻzgartirish')}</button></div></div>
      <div class="rjtg">${rem}</div></div>`;
      pmBindTicks(el, g, draw);
      const fb = el.querySelector('.pmdone'); if (fb) fb.onclick = async () => { fb.disabled = true; const me = ME(), n = pmDayNo(g), x = g.plan.days[n - 1], todo = x.tasks.map((_, j) => j).filter(j => !g.done?.[n + ':' + j]);
        try { for (const j of todo) g.done = await rpc('goal_tick', { p_sid: me.sid, p_pin: me.pin, p_day: n, p_i: j, p_on: true }); draw(); alertBox('🎉 ' + T(`Day ${n} completed. Well done!`, `${n}-kun bajarildi. Barakalla!`)) } catch (e) { fb.disabled = false; alertBox(errT(e)) } };
      const tgb = $('#pmTg'); if (tgb) tgb.onclick = e => { if (tgOpen(link)) e.preventDefault() };
      const ck = $('#pmChk'); if (ck) ck.onclick = async () => { await pmGoal(true); Object.assign(g, PM.goal || {}); if (!g.linked) alertBox(T('Not connected yet. Press Start in the bot, then try again.', 'Hali ulanmagan. Botda «Start»ni bosing va qayta urining.')); draw() };
      const me = ME(), hr = $('#pmHr'); if (hr) hr.onchange = async () => { try { Object.assign(g, await rpc('goal_set', { p_sid: me.sid, p_pin: me.pin, p_remind: null, p_hour: +hr.value })); alertBox(T('Saved.', 'Saqlandi.')) } catch (e) { alertBox(errT(e)) } };
      const rm = $('#pmRm'); if (rm) rm.onclick = async () => { try { Object.assign(g, await rpc('goal_set', { p_sid: me.sid, p_pin: me.pin, p_remind: !g.remind, p_hour: null })); draw() } catch (e) { alertBox(errT(e)) } };
    };
    draw();
    if (store.get('pmNew', 0)) { try { localStorage.removeItem('mls_pmNew') } catch (e) { } const c = document.createElement('div'); c.className = 'rjnote'; c.innerHTML = '<b>🎉 ' + T('Your plan is ready!', 'Rejangiz tayyor!') + '</b> ' + T('Connect Telegram below so the bot reminds you every day.', 'Bot har kuni eslatib turishi uchun pastda Telegramni ulang.'); el.prepend(c) }
  };
  return box;
}

/* ---------- whole month ---------- */
RV.month = async function () {
  const me = ME(); if (!me) return go('account');
  app.innerHTML = skel(4);
  if (!(await live(pmState()))) return go('plan');
  const g = await live(pmGoal(true)); if (!g) return go('goal');
  const draw = () => {
    /* 2026-12-21: one compact row per day (tap to open), grouped by week; today is open and marked mint */
    const dn = pmDayNo(g), D = g.plan?.days || [], st = pmStats(g);
    const row = (x, i) => { const n = i + 1, cur = n === dn, past = n < dn, dOk = pmDayDone(g, n), k = x.tasks.filter((_, j) => g.done?.[n + ':' + j]).length;
      const stt = dOk ? `<span class="rjst ok">✓</span>` : cur ? `<span class="rjst cur">${T('today', 'bugun')}</span>` : x.tasks.length ? (past ? `<span class="rjst">${k}/${x.tasks.length}</span>` : '') : `<span class="rjst">${T('rest', 'dam')}</span>`;
      return `<details class="rjmd${cur ? ' cur' : ''}${past ? ' past' : ''}"${cur ? ' open' : ''}><summary><span class="rjmn"><b>${n}</b><small>${pmDateLbl(x.date)}</small></span><span class="rjmf">${esc(pmFoc(x.focus) || T('Rest day', 'Dam olish kuni'))}</span>${stt}</summary>${x.tasks.length ? `<ul>${x.tasks.map((t, j) => `<li class="${g.done?.[n + ':' + j] ? 'ok' : ''}"><span class="rjmi">${g.done?.[n + ':' + j] ? '✓' : (PM_SK[t.s] || ['•'])[0]}</span>${esc(pmTxt(t.t))}</li>`).join('')}</ul>` : `<p class="note">${T('Rest. If you want, review word cards for 10 minutes.', 'Dam oling. Xohlasangiz, 10 daqiqa soʻz kartalari.')}</p>`}</details>` };
    const W = []; D.forEach((x, i) => { (W[Math.floor(i / 7)] = W[Math.floor(i / 7)] || []).push(row(x, i)) });
    app.innerHTML = `<div class="rjw"><div class="row" style="justify-content:space-between"><button class="sm" data-go="plan">← ${T('My plan', 'Mening rejam')}</button><span class="pill">${T('done', 'bajarildi')} ${st.d}/${st.n}</span></div><div class="rjtop"><h1>📅 ${T('My month', 'Oylik reja')}</h1><p class="note">${T('Tap a day to see its tasks.', 'Vazifalarni koʻrish uchun kunni bosing.')}</p></div><div class="rjbar" aria-hidden="true" style="margin:0"><i style="width:${st.n ? st.d / st.n * 100 : 0}%"></i></div>
    ${W.map((w, i) => `<section class="rjwk"><h3>${i + 1}-${T('week', 'hafta')}</h3><div class="card rjml">${w.join('')}</div></section>`).join('')}</div>`;
  };
  draw();
};

/* admin 💳 page: plans editor + the plan of each waiting receipt */
(function () {
  const orig = RV.rpay; if (!orig) return;
  RV.rpay = async function () {
    await orig.apply(this, arguments);
    const F = $('#pcF'); if (!F) return;
    await pmState(true); if (!$('#pcF')) return;
    let P = pmPlansRaw().map(p => ({ d: pmD(p), price: p.price }));
    const h = document.createElement('h2'); h.textContent = '📦 ' + T('Premium plans', 'Premium tariflari');
    const box = document.createElement('div'); box.className = 'card';
    F.parentNode.insertBefore(box, F.previousElementSibling); F.parentNode.insertBefore(h, box);
    const draw = () => {
      box.innerHTML = `<p class="note" style="margin-top:0">${T('Students choose one of these. Length is in days: 10 = 10 days, 30 = 1 month, 90 = 3 months. The discount is counted against paying the 30-day price for the same time. ✅ gives the plan\'s days.', 'Oʻquvchi shulardan birini tanlaydi. Muddat kunlarda: 10 = 10 kun, 30 = 1 oy, 90 = 3 oy. Chegirma shu muddatga 30 kunlik narxda toʻlashga nisbatan hisoblanadi. ✅ tarifdagi kunlarni beradi.')}</p>
      <table class="tbl"><tr><th>${T('Days', 'Kun')}</th><th>${T('Price (soʻm)', 'Narx (soʻm)')}</th><th>${T('Discount', 'Chegirma')}</th><th></th></tr>${P.map((p, i) => `<tr><td><input data-k="d" data-i="${i}" inputmode="numeric" value="${p.d}" style="max-width:90px"> <small class="note">${pmLen(p)}</small></td><td><input data-k="price" data-i="${i}" inputmode="numeric" value="${p.price}" style="max-width:160px"></td><td><b style="color:#0b7a4f">${pmDisc(p, P) ? '−' + pmDisc(p, P) + '%' : '–'}</b></td><td>${P.length > 1 ? `<button data-rm="${i}">✕</button>` : ''}</td></tr>`).join('')}</table>
      <div class="row" style="margin-top:10px"><button id="plAdd">+ ${T('Add a plan', 'Tarif qoʻshish')}</button><button class="pri" id="plSave">${T('Save plans', 'Tariflarni saqlash')}</button></div><p class="note" id="plM" style="min-height:22px"></p>`;
      box.querySelectorAll('input[data-k]').forEach(x => x.oninput = () => { P[+x.dataset.i][x.dataset.k] = +x.value.replace(/\D/g, '') || 0; const tr = x.closest('tr'); const p = P[+x.dataset.i]; tr.querySelector('b').textContent = pmDisc(p, P) ? '−' + pmDisc(p, P) + '%' : '–' });
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.splice(+b.dataset.rm, 1); draw() });
      box.querySelector('#plAdd').onclick = () => { P.push({ d: (P[P.length - 1]?.d || 0) + 90, price: 0 }); draw() };
      box.querySelector('#plSave').onclick = async () => { const m = box.querySelector('#plM'); try { const r = await rpc('a_plans_set', { pw: tpw(), p_plans: P }); P = r.map(p => ({ d: pmD(p), price: p.price })); PM.cfg = null; RD.cfg = null; draw(); const mm = box.querySelector('#plM'); mm.style.color = 'var(--ok)'; mm.textContent = '✅ ' + T('Saved.', 'Saqlandi.'); const pp = $('#pc_p'), one = r.find(p => pmD(p) === 30); if (pp && one) pp.value = one.price } catch (x) { m.style.color = 'var(--red)'; m.textContent = /function|schema|no plans/i.test(x.message) ? T('Run new_features.sql in Supabase first.', 'Avval Supabaseda new_features.sql ni ishga tushiring.') : x.message } };
    };
    draw();
    /* Max: Writing texts waiting for the teacher (a_tchecks); silent while the new tools/pending_all.sql is not run */
    rpc('a_tchecks', { pw: tpw() }).then(async L => {
      if (!$('#pcF') || !h.isConnected) return; await loadMod('writing').then(() => wrLoad()).catch(() => { });
      const w = document.createElement('div'); w.id = 'pmTc'; L = L || [];
      const kn = x => `Writing Test ${x.t} · ${x.m === 'mock' ? T('Full mock', 'Toʻliq mock') : ({ t11: 'Task 1.1', t12: 'Task 1.2' })[x.k] || 'Part 2'}`, F3 = [['good', T('What is good', 'Yaxshi tomonlari')], ['fix', T('What to fix', 'Nimani tuzatish kerak')], ['next', T('What to do next', 'Keyingi qadam')]];
      const show = () => {
        const n = L.filter(x => !x.done).length;
        w.innerHTML = `<h2>✍️ ${T('Teacher check (Max)', 'Ustoz tekshiruvi (Max)')}${n ? ` · ${n}` : ''}</h2><div class="card">${L.length ? L.map((x, i) => `<div class="tcr"><div><b>${esc(x.name || '')}</b> <span class="note">+${esc(x.phone || '–')}</span><br>${kn(x)} · ${new Date(x.at).toLocaleDateString('ru-RU')}${x.note ? `<br>💬 ${esc(x.note)}` : ''}</div><button type="button" class="${x.done ? '' : 'pri'}" data-tc="${i}">${x.done ? '✓ ' + T('Answered', 'Javob berilgan') : T('Check', 'Tekshirish')}</button></div>`).join('') : `<p class="note" style="margin:0">${T('No texts yet.', 'Hozircha matn yoʻq.')}</p>`}</div><div id="tcOne"></div>`;
        w.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => {
          const x = L[+b.dataset.tc], o = w.querySelector('#tcOne'), f = x.tfb || {}, t = WR.tests && wrTest(x.t);
          o.innerHTML = `<form class="card tcf"><h3 style="margin-top:0">${esc(x.name || '')} · ${kn(x)}</h3>${x.note ? `<p>💬 ${esc(x.note)}</p>` : ''}${t && !t.locked ? `<details class="tcq"><summary>${T('The task', 'Topshiriq')}</summary>${(x.m === 'mock' ? ['t11', 't2'] : [x.k]).map(k => wrPromptHTML({ t, cur: k, mode: x.m }).replace(/<p class="note">💡[\s\S]*?<\/p>/, '').replace(/<button class="wuzb"[\s\S]*?<\/button>/, '')).join('')}</details>` : ''}${F3.map(([k, l]) => `<label for="tc_${k}">${l}</label><textarea id="tc_${k}" rows="${k === 'fix' ? 6 : 3}" maxlength="4000">${esc(f[k] || '')}</textarea>`).join('')}<label for="tc_s">${T('Score out of 75 (optional)', 'Ball, 75 dan (ixtiyoriy)')}</label><input id="tc_s" inputmode="numeric" maxlength="2" value="${f.score ?? ''}" style="max-width:120px"><p class="note" role="alert" style="color:var(--red)"></p><button class="pri big" type="submit">${T('Send to the student', 'Oʻquvchiga yuborish')}</button></form>${wrResultHTML(x, x.name)}`;
          wrBindResult(x); o.scrollIntoView({ behavior: 'smooth' });
          o.querySelector('form').onsubmit = async e => {
            e.preventDefault(); const er = o.querySelector('[role=alert]'), bt = o.querySelector('[type=submit]'), v = k => o.querySelector('#tc_' + k).value.trim(), fb = { good: v('good'), fix: v('fix'), next: v('next'), score: v('s') };
            if ((fb.good + fb.fix + fb.next).length < 10) return er.textContent = T('Write the answer first.', 'Avval javob yozing.');
            if (fb.score && !(+fb.score >= 0 && +fb.score <= 75)) return er.textContent = T('The score is from 0 to 75.', 'Ball 0 dan 75 gacha boʻladi.');
            bt.disabled = true; try { x.done = await rpc('a_tcheck_save', { pw: tpw(), p_id: x.id, p_fb: fb }); x.tfb = { ...fb, score: fb.score === '' ? null : +fb.score }; show(); alertBox(T('Sent. The student sees it on the site.', 'Yuborildi. Oʻquvchi saytda koʻradi.')) } catch (z) { er.textContent = errT(z); bt.disabled = false }
          };
        });
      };
      show(); const top = app.querySelector('.stats'); top ? top.before(w) : h.parentNode.insertBefore(w, h);
    }).catch(() => { });
    try {
      const D = await rpc('a_pay_days', { pw: tpw() });
      document.querySelectorAll('[data-pd$="|1"]').forEach(b => { const id = b.dataset.pd.split('|')[0], d = D[id]; if (!d) return; b.textContent = '✅ ' + T('Confirm', 'Tasdiqlash') + ` (+${d} ${T('days', 'kun')})`; const n = b.closest('.rreq')?.querySelector('p.note'); if (n && !n.querySelector('.pmdisc')) n.insertAdjacentHTML('beforeend', ` · <span class="pmdisc" style="margin:0">📦 ${pmLen({ d })}</span>`) });
    } catch (e) { }
  };
})();

window.pmState = pmState; window.pmTopicLocked = pmTopicLocked; window.pmFbLock = pmFbLock; window.pmPlanBlock = pmPlanBlock; window.pmLockHTML = pmLockHTML; window.pmFreeN = pmFreeN; window.pmFreePhr = pmFreePhr; window.pmIsPrem = pmIsPrem;

/* Telegram mini app: Telegram allows digital goods to be sold inside a mini app only for Stars, so there is no
   card + receipt payment here. The payment steps are replaced by one button that opens the site in the browser. */
(function () {
  const W = () => window.Telegram && Telegram.WebApp, inTg = () => document.body.classList.contains('tg') || !!(W() && W().initData);
  function swap() {
    if (!inTg()) return; const F = document.getElementById('payF'); if (!F || F.dataset.tgout) return; F.dataset.tgout = 1;
    const host = F.closest('.rpay') || F.parentNode;
    host.querySelectorAll('.rcard').forEach(c => { const k = c.closest('.card'); if (k) k.style.display = 'none' });
    F.style.display = 'none';
    const url = location.href.split('#')[0].split('?')[0] + '?src=tgpay#rprem';
    const box = document.createElement('div'); box.className = 'card'; box.style.cssText = 'margin-top:16px;border:2px solid var(--plum);text-align:center';
    box.innerHTML = `<div style="font-size:40px">🌐</div><h3 style="margin:6px 0">${T('Buy Premium on the website', 'Premium saytda olinadi')}</h3>
     <p class="note" style="margin:0 0 12px">${T('Payments are not taken inside the Telegram app. Tap the button: CEFRprep opens in your browser, already logged in to this same account. Get Premium there; after payment Premium opens here too.', 'Telegram ilovasi ichida toʻlov qabul qilinmaydi. Tugmani bosing: CEFRprep brauzerda shu akkauntingiz bilan ochiladi, qayta roʻyxatdan oʻtish shart emas. Premiumni oʻsha yerda oling, toʻlovdan keyin Premium bu yerda ham ochiladi.')}</p>
     <button class="pri big" style="width:100%" type="button" id="pmTgOut">🌐 ${T('Open the website', 'Saytni ochish')}</button>`;
    F.parentNode.insertBefore(box, F);
    if (window.prepHoPrefetch) prepHoPrefetch();
    box.querySelector('#pmTgOut').onclick = () => { pmEv('pm_tgout'); if (window.prepOpenSite) return prepOpenSite('rprem', 'tgpay'); try { W().openLink(url) } catch (e) { window.open(url, '_blank') } };
  }
  function offer() {
    const F = document.getElementById('payF'); if (!F || F.dataset.of || F.style.display === 'none') return; F.dataset.of = 1;
    F.insertAdjacentHTML('beforeend', `<p class="note" style="font-size:13.5px;margin:10px 0 0">${T('By paying you accept the <a href="oferta.html" target="_blank">public offer</a>.', 'Toʻlov qilib, <a href="oferta.html" target="_blank">ommaviy oferta</a> shartlariga rozilik bildirasiz.')}</p>`);
  }
  new MutationObserver(() => { swap(); if (window.SITE === 'prep') offer() }).observe(document.documentElement, { childList: true, subtree: true });
})();
