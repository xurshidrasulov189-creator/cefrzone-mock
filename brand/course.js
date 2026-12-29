/* CEFRprep online course (2026-12-29, Islamov): the plans are open to everybody (payment stays locked until the admin opens it), the lessons are for students with a plan.
   Views: 'course' (nothing = the plans, or the student's lessons; 1-24 = one lesson), 'coursepay' (plan name = card number and receipt). Loaded on the first visit (lazy map in index.html).
   The server (tools/course_1229.sql) keeps prices, the student's one 24-hour window, plans and the order: video to the end -> exercises -> practice video -> homework -> next lesson.
   The lessons themselves are switched on in the admin page (view 'courseadm', brand/courseadm.js); until then a student who paid sees "being prepared".
   window.courseLessonHTML(d, preview) draws a lesson; the admin page uses it. window.courseLen(url) finds the length of a video. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = n => window.LI ? LI(n) : '', A = () => document.getElementById('app'), $ = i => document.getElementById(i);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const TZ = { timeZone: 'Asia/Tashkent' };
  const day = d => new Date(d).toLocaleDateString('ru-RU', Object.assign({ day: '2-digit', month: '2-digit' }, TZ));
  const dueT = d => day(new Date(d) - 6e4) + ', 23:59';                      /* the server keeps the first late moment: 00:00 of the next day */
  const link = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '';
  /* colours and icons of the skills are the ones of the Multilevel menu */
  const SK = { listening: ['Listening', 'headphones', '#14a39a'], reading: ['Reading', 'book-open', '#2f6fd6'], writing: ['Writing', 'pen-line', '#e0702e'], speaking: ['Speaking', 'mic', '#9b4fc4'], mock: ['Mock', 'clipboard-check', '#1b3a60'] };
  window.COURSE_SKILLS = Object.keys(SK).map(k => [k, SK[k][0]]);
  const back = (v, id, t) => `<button type="button" data-go="${v}"${id ? ` data-id="${id}"` : ''}>← ${t}</button>`;
  const tile = k => `<span class="coic" style="--c:${SK[k][2]}">${I(SK[k][1])}</span>`;


  /* ---------- plans ---------- */
  const PN = { standard: 'Standard', pro: 'Pro', gold: 'Gold' }, som = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + T('soum', 'soʻm');
  const DEF = { plans: { standard: { now: 299000, full: 427000 }, pro: { now: 369000, full: 527000 }, gold: { now: 429000, full: 613000 } }, h: 24, pay: false, ready: 0, on: false, off: true };
  /* what a plan has: [name, detail]. The gift, the mentor and the books of Pro and Gold are drawn as their own blocks (extras) */
  const HAS = () => ({
    standard: [[T('24 recorded lessons', '24 ta yozib olingan dars'), T('10 to 15 minutes each', 'har biri 10–15 daqiqa')], [T('All four skills', 'Toʻrtta boʻlimning hammasi'), 'Listening, Reading, Writing, Speaking'], [T('Lesson materials', 'Dars materiallari'), T('they open together with the lesson', 'dars bilan birga ochiladi')], [T('Your place is saved', 'Toʻxtagan joyingiz saqlanadi'), T('go on from any device', 'istalgan qurilmadan davom etasiz')]],
    pro: [[T('Everything in Standard', 'Standarddagi hamma narsa')], [T('Exercises after every lesson', 'Har darsdan keyin mashqlar'), T('the result is shown at once', 'natija darrov chiqadi')], [T('Practice video', 'Practice video'), T('why each answer is right', 'har bir javob nega toʻgʻriligi tushuntiriladi')], [T('Homework with a deadline', 'Muddatli uyga vazifa'), T('text, picture or voice', 'matn, rasm yoki ovoz bilan topshirasiz')], [T('Attendance and homework record', 'Davomat va vazifa hisobi'), T('you see what is done and what is left', 'nima bajarilgani va nima qolgani koʻrinadi')]],
    gold: [[T('Everything in Pro', 'Prodagi hamma narsa')], [T('Writing face to face', 'Yuzma-yuz Writing'), T('once a week with the mentor', 'haftada bir marta, mentor bilan')]]
  });
  const all = k => k === 'standard' ? HAS().standard : k === 'pro' ? HAS().standard.concat(HAS().pro.slice(1)) : HAS().standard.concat(HAS().pro.slice(1), HAS().gold.slice(1));
  const NOT = () => ({ standard: [T('No exercises or practice video', 'Mashq va practice video yoʻq'), T('No homework', 'Uyga vazifa yoʻq'), T('No mentor, books or gift', 'Mentor, kitob va sovgʻa yoʻq')], pro: [T('No mentor or books', 'Mentor va kitoblar yoʻq')], gold: [] });
  const li = (x, i, k) => `<li${!x[1] && k !== 'standard' && !i ? ' class="up"' : ''}>${I(!x[1] && k !== 'standard' && !i ? 'layers' : 'check')}<span>${x[0]}${x[1] ? `<small>${x[1]}</small>` : ''}</span></li>`;
  /* the gift (Islamov 2026-12-29): site Premium, opened by the server when the course payment is confirmed (course_gift). The crossed-out sum is today's own price of that Premium plan */
  const GIFT = { pro: [30, 'Pro'], gold: [90, 'Max'] };
  const gift = k => {
    const g = GIFT[k]; if (!g) return ''; let p = 0; try { p = +(pmPlansRaw().find(x => pmD(x) === g[0]) || {}).price || 0 } catch (e) { }
    return `<div class="cogf"><span class="cogi">${I('gift')}</span><p><small>${T('Gift', 'Sovgʻa')}</small><b>${g[0] === 30 ? T('1 month of Premium', '1 oylik Premium') : T('3 months of Premium', '3 oylik Premium')}</b><span>${g[1] === 'Max' ? T('The site\'s Max plan: every test and mock', 'Saytning Max tarifi: hamma test va mocklar') : T('The site\'s Pro plan', 'Saytning Pro tarifi')}</span></p>${p ? `<em><s>${som(p)}</s><b>${T('free', 'bepul')}</b></em>` : ''}</div>`;
  };
  const MEN = 'Xurshidbek Rasulov';
  const BK = () => [['listening', 'Listening', T('30 mocks. Audio by QR code, answers and tapescripts.', '30 ta mock. Audiosi QR kod bilan, javoblar va audio matnlari bor.')], ['reading', 'Reading', T('30 mocks. An explanation in Uzbek for every question.', '30 ta mock. Har bir savolning oʻzbekcha izohi bor.')], ['writing', 'Writing', T('30 mocks. A plan and a model answer for every task.', '30 ta mock. Har topshiriqqa reja va namuna javob bor.')], ['speaking', 'Speaking', T('30 mocks. A model answer for every question.', '30 ta mock. Har bir savolga namuna javob bor.')], ['vocabulary', T('Vocabulary and Grammar', 'Vocabulary va Grammar'), T('600 words on 30 topics and 30 grammar rules with exercises.', '30 mavzuda 600 ta soʻz va 30 ta grammatika qoidasi, mashqlari bilan.')]];
  const cover = b => `<img src="premium/books/${b[0]}.webp?v=1" width="400" height="566" alt="${b[1]}" decoding="async" loading="lazy">`;
  const face = `<img class="coface" src="premium/books/mentor.webp?v=1" width="360" height="360" alt="${MEN}" decoding="async" loading="lazy">`;
  const goldBox = () => `<div class="comn">${face}<p><small>${T('Your mentor', 'Shaxsiy mentoringiz')}</small><b>${MEN}</b></p><i>CEFR <b>71</b></i></div><div class="cobx"><p><small>${T('In the plan', 'Tarif ichida')}</small><b>${T('5 books', '5 ta kitob')}</b><span>${T('4 mock books, Vocabulary and Grammar', '4 ta mock kitobi, Vocabulary va Grammar')}</span></p><div class="cofan" aria-hidden="true">${BK().map(cover).join('')}</div></div>`;
  /* the mentor and the five books, one after another */
  const goldShow = () => `<section class="cogs" aria-label="${T('Mentor and books of Gold', 'Gold: mentor va kitoblar')}"><div class="cogm">${face}<div><span class="cotag gold">${I('award')} Gold</span><h2>${MEN}</h2><p class="cocf"><b>CEFR 71</b><span>${T('Mentor of the course and author of the 5 books', 'Kurs mentori va 5 ta kitob muallifi')}</span></p><p>${T('Once a week you work on your Writing with him face to face.', 'Haftada bir marta Writing ustida u bilan yuzma-yuz ishlaysiz.')}</p></div></div>
      <div class="cobk"><div class="cost3" id="coBk">${BK().map((b, i) => `<button type="button" data-i="${i}" aria-label="${b[1]}">${cover(b)}</button>`).join('')}</div><div class="cobc" aria-live="off"><b id="coBt"></b><p id="coBx"></p><div class="cobd">${BK().map((b, i) => `<button type="button" data-i="${i}" aria-label="${b[1]}"><i></i></button>`).join('')}</div></div></div></section>`;
  let bkT = 0;
  function books() {
    clearInterval(bkT); const box = $('coBk'); if (!box) return; const B = BK(), n = B.length, im = [...box.children], dots = [...A().querySelectorAll('.cobd button')]; let c = 0, seen = false, hold = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('mlite');
    const show = i => { c = (i + n) % n; im.forEach((e, k) => { let d = (k - c + n) % n; if (d > n / 2) d -= n; e.dataset.d = d; e.tabIndex = d ? -1 : 0 }); dots.forEach((e, k) => e.classList.toggle('on', k === c)); $('coBt').textContent = B[c][1] + (c < 4 ? ' · 30 Mocks' : ''); $('coBx').textContent = B[c][2] };
    const pick = i => { hold = Date.now() + 9000; show(i) };
    im.concat(dots).forEach(e => e.onclick = () => { const i = +e.dataset.i; pick(i === c && im.includes(e) ? c + 1 : i) });
    let x0 = null; box.onpointerdown = e => { x0 = e.clientX }; box.onpointerup = e => { const d = x0 == null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 30) { pick(c + (d < 0 ? 1 : -1)); box.addEventListener('click', v => v.stopPropagation(), { capture: true, once: true }); setTimeout(() => box.dispatchEvent(new Event('click')), 0) } };
    show(0); if (calm) return;
    if (window.IntersectionObserver) new IntersectionObserver(r => { seen = r[r.length - 1].isIntersecting }, { threshold: .3 }).observe(box); else seen = true;
    bkT = setInterval(() => { if (!document.contains(box)) return clearInterval(bkT); if (seen && !document.hidden && Date.now() > hold && !box.matches(':hover')) show(c + 1) }, 2600);
  }
  let C = null, skew = 0, tick = 0; /* the last answer of course_plans; server clock minus this device's clock */
  const left = () => C && C.ends ? new Date(C.ends) - Date.now() - skew : 0;
  const guest = () => !ME() || !C || C.off;
  const sale = () => !C.pay || guest() || left() > 0 || C.retry; /* payment locked: the 24 hours have not started for anybody */
  const preparing = () => !C || !C.on || !C.ready;
  const clock = () => { const s = Math.max(0, Math.floor(left() / 1000)), z = n => String(n).padStart(2, '0'); return `${z(Math.floor(s / 3600))}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}` };
  const firstD = () => C && C.first ? new Date(C.first + 'T12:00:00+05:00').toLocaleDateString('ru-RU', Object.assign({ day: '2-digit', month: '2-digit', year: 'numeric' }, TZ)) : '';
  async function plans(start) {
    const me = ME(); let r;
    try { r = await rpc('course_plans', { p_sid: me ? me.sid : null, p_pin: me ? me.pin : null, p_start: !!start }) } catch (e) { if (!noFn(e)) throw e; r = DEF }
    if (r.pay && !r.gift) r.pay = false; /* the server does not open the gift yet: nothing is sold */
    C = r; skew = r.now ? new Date(r.now) - Date.now() : 0; return r;
  }
  const prepNote = () => `<div class="cownote">${I('clapperboard')}<p><b>${T('The lessons are being prepared.', 'Darslar tayyorlanmoqda.')}</b> ${!C.pay ? T('You can see the plans now. Payment is not open yet.', 'Tariflarni hozir koʻrishingiz mumkin. Toʻlov hali ochilmagan.') : firstD() ? T(`The first lesson opens on ${firstD()}.`, `Birinchi dars ${firstD()} kuni ochiladi.`) : T('You can pay now; the lessons open for you when they are ready.', 'Hozir toʻlov qilsangiz, darslar tayyor boʻlishi bilan sizga ochiladi.')}</p></div>`;
  function planCard(k) {
    const p = C.plans[k], on = sale(), act = C.pay && !(C.pend && C.pend.status === 'new'), mine = C.plan;
    return `<article class="cp ${k}"><div class="cph"><span class="cpi">${I({ standard: 'circle-play', pro: 'list-checks', gold: 'award' }[k])}</span><h3>${PN[k]}</h3>${k === 'pro' ? `<em>${T('We recommend', 'Tavsiya qilamiz')}</em>` : ''}</div>
      <div class="cpp">${on ? `<s>${som(p.full)}</s><i>−30%</i>` : ''}<b>${som(on ? p.now : p.full)}</b><small>${T('one payment for the whole course', 'butun kurs uchun bir marta')}</small></div>
      ${k === 'gold' ? goldBox() : ''}${gift(k)}
      <ul>${HAS()[k].map((x, i) => li(x, i, k)).join('')}${NOT()[k].map(x => `<li class="no">${I('x')}<span>${x}</span></li>`).join('')}</ul>
      ${mine ? '' : `<button type="button" class="big${k === 'pro' ? ' pri' : ''}" data-cbuy="${k}"${act ? '' : ' disabled'}>${C.pay ? T(`Choose ${PN[k]}`, `${PN[k]} tarifini olish`) : I('lock') + ' ' + T('Opens soon', 'Tez orada ochiladi')}</button>`}</article>`;
  }
  /* the picture of the hero: the lesson player and the way to the next lesson, drawn in code */
  const heroArt = () => `<div class="coart" aria-hidden="true"><div class="coscr"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="cog1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d4a78"/><stop offset="1" stop-color="#0b2038"/></linearGradient></defs><rect width="320" height="180" fill="url(#cog1)"/>
      <g fill="none" stroke="#fff" stroke-opacity=".1"><circle cx="246" cy="44" r="34"/><circle cx="246" cy="44" r="62"/><circle cx="246" cy="44" r="92"/></g>
      <g fill="#fff"><rect x="24" y="30" width="86" height="8" rx="4" opacity=".9"/><rect x="24" y="48" width="124" height="6" rx="3" opacity=".35"/><rect x="24" y="61" width="104" height="6" rx="3" opacity=".35"/></g>
      <g stroke="#3ddc97" stroke-width="4" stroke-linecap="round">${[10, 22, 14, 34, 20, 42, 26, 16, 10].map((h, i) => `<path d="M${28 + i * 9} ${118 - h / 2}v${h}"/>`).join('')}</g></svg><span class="cobig">${I('play')}</span><span class="cobar"><i></i></span></div>
      <div class="coway">${[['circle-play', 1], ['list-checks', 1], ['clapperboard', 0], ['notebook-pen', 0]].map(([ic, d], i) => `${i ? `<u class="${d ? 'd' : ''}"></u>` : ''}<span class="${d ? 'd' : ''}">${I(ic)}</span>`).join('')}</div></div>`;
  function plansView() {
    const P = C.pend, on = sale();
    const stat = C.paused ? `<div class="cownote r">${I('circle-alert')}<p><b>${T('Your course is paused.', 'Kursingiz toʻxtatib qoʻyilgan.')}</b> ${T('Write to @xurshidvdv to go on.', 'Davom etish uchun @xurshidvdv ga yozing.')}</p></div>` : P && P.status === 'new' ? `<div class="cownote g">${I('hourglass')}<p><b>${T('Your receipt is being checked.', 'Chekingiz tekshirilmoqda.')}</b> ${PN[P.plan]}, ${som(P.amount)}. ${T('The plan opens here after the admin confirms it.', 'Admin tasdiqlagach, tarif shu yerda ochiladi.')}</p></div>`
      : P && P.status === 'no' ? `<div class="cownote r">${I('circle-alert')}<p><b>${T('Your last receipt was not confirmed.', 'Oxirgi chekingiz tasdiqlanmadi.')}</b> ${T('Check the sum and the date on it and send it again, or write to @xurshidvdv.', 'Undagi summa va sanani tekshirib, qayta yuboring yoki @xurshidvdv ga yozing.')}</p></div>` : '';
    const offer = C.plan ? '' : !C.pay ? `<div class="cosale">${I('timer')}<p><b>${T('30% off for 24 hours', '24 soat davomida 30% chegirma')}</b><span>${T('Your 24 hours start only after payment opens. After them the price is full.', 'Bu vaqt faqat toʻlov ochilgandan keyin boshlanadi. Keyin narx toʻliq boʻladi.')}</span></p></div>` : guest() ? `<div class="cosale">${I('timer')}<p><b>${T('30% off for 24 hours', '24 soat davomida 30% chegirma')}</b><span>${T('The 24 hours start when you sign up and open this page. After them the price is full.', 'Bu vaqt roʻyxatdan oʻtib, shu sahifani ochganingizda boshlanadi. Keyin narx toʻliq boʻladi.')}</span></p></div>`
      : left() > 0 ? `<div class="cosale">${I('timer')}<p><b>${T('30% off for you', 'Siz uchun 30% chegirma')}</b><span>${T('When the time ends, the price is full.', 'Vaqt tugagach, narx toʻliq boʻladi.')}</span></p><time id="coClk" role="timer" aria-live="off">${clock()}</time></div>` : '';
    const ST = [['circle-play', T('Lesson video', 'Dars videosi'), T('10 to 15 minutes, watched to the end', '10–15 daqiqa, oxirigacha koʻriladi')], ['list-checks', T('Exercises', 'Mashqlar'), T('On what you have just learned', 'Hozirgina oʻrgangan mavzu boʻyicha')], ['clapperboard', T('Practice video', 'Practice video'), T('Why each answer is right', 'Har bir javob nega toʻgʻriligi')], ['notebook-pen', T('Homework', 'Uyga vazifa'), T('With a deadline, then the next lesson opens', 'Muddati bor, keyin navbatdagi dars ochiladi')]];
    const FAQ = [[T('When do the lessons open?', 'Darslar qachon ochiladi?'), preparing() ? T('They are being prepared. ', 'Ular tayyorlanmoqda. ') + (firstD() ? T(`The first one opens on ${firstD()}.`, `Birinchisi ${firstD()} kuni ochiladi.`) : T('The date will be written on this page.', 'Sanasi shu sahifada yoziladi.')) : T('After your payment is confirmed. The next lesson opens when you finish the one before it.', 'Toʻlovingiz tasdiqlangach. Keyingi dars oldingisini tugatganingizda ochiladi.')],
      [T('Is this the same as Premium?', 'Bu Premium bilan bir xilmi?'), T('No. Premium opens tests and mocks on the site, the course is separate. Pro comes with 1 month of Premium and Gold with 3 months as a gift: it opens when your course payment is confirmed. If you already have Premium, the days are added to it.', 'Yoʻq. Premium saytdagi test va mocklarni ochadi, kurs esa alohida. Pro tarifida 1 oylik, Goldda 3 oylik Premium sovgʻa qilinadi: u kurs toʻlovi tasdiqlanganda ochiladi. Premiumingiz boʻlsa, kunlar unga qoʻshiladi.')],
      [T('Can I skip through a video?', 'Videoni oʻtkazib yuborsa boʻladimi?'), T('Not the first time. After you have watched it once, you can go to any place in it.', 'Birinchi marta yoʻq. Bir marta toʻliq koʻrgach, istalgan joyiga oʻtasiz.')],
      [T('How do I pay?', 'Qanday toʻlayman?'), T('Send the sum to the card with Click, Payme or your bank app and upload a photo of the receipt here.', 'Summani kartaga Click, Payme yoki bank ilovasidan oʻtkazasiz va chek rasmini shu yerga yuklaysiz.')]];
    A().innerHTML = `<div class="cow1 cowide"><section class="cohero"><div><span class="coey">${I('graduation-cap')} Online course</span><h1>${T('24 lessons, one clear way', '24 ta dars, bitta aniq yoʻl')}</h1><p>${T('Recorded lessons for Listening, Reading, Writing and Speaking. From the basics to C1 tasks.', 'Listening, Reading, Writing va Speaking boʻyicha yozib olingan darslar. Boshlangʻich bilimdan C1 topshiriqlarigacha.')}</p>
      <div class="coskl">${['listening', 'reading', 'writing', 'speaking'].map(k => `<span style="--c:${SK[k][2]}">${I(SK[k][1])}${SK[k][0]}</span>`).join('')}</div></div>${heroArt()}</section>
      ${stat}${preparing() ? prepNote() : ''}
      <section id="coPl"><div class="coh2"><h2>${T('Choose your plan', 'Tarifni tanlang')}</h2></div>${offer}<div class="cps">${['standard', 'pro', 'gold'].map(planCard).join('')}</div></section>
      ${goldShow()}
      <section><div class="coh2"><h2>${T('How one lesson goes', 'Bitta dars qanday oʻtadi')}</h2><p>${T('Each step opens after the one before it. Steps 2 to 4 are in Pro and Gold.', 'Har qadam oldingisidan keyin ochiladi. 2–4-qadamlar Pro va Goldda bor.')}</p></div><ol class="corail">${ST.map((s, i) => `<li><span>${I(s[0])}<i>${i + 1}</i></span><b>${s[1]}</b><small>${s[2]}</small></li>`).join('')}</ol></section>
      <section><div class="coh2"><h2>${T('Questions', 'Savollar')}</h2></div><div class="cofaq">${FAQ.map(q => `<details><summary>${q[0]}${I('chevron-right')}</summary><p>${q[1]}</p></details>`).join('')}</div></section></div>`;
    bindBuy(); books(); runClock(() => plansView());
  }
  function bindBuy() { A().querySelectorAll('[data-cbuy]').forEach(b => b.onclick = () => { ev('course_plan_' + b.dataset.cbuy); if (!ME()) { store.set('afterLogin', 'course'); return go('account') } go('coursepay', b.dataset.cbuy) }) }
  const ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
  /* the countdown; when it ends the page is drawn again with the full prices */
  function runClock(end) { clearInterval(tick); if (!$('coClk')) return; const el = $('coClk'); tick = setInterval(() => { if (!A().contains(el)) return clearInterval(tick); if (left() <= 0) { clearInterval(tick); return end() } el.textContent = clock() }, 1000) }

  RV.coursepay = async function (id) {
    const me = ME(); if (!me) { store.set('afterLogin', 'course'); return go('account') }
    const k = PN[id] ? id : 'pro'; A().innerHTML = `<div class="cow1">${skel(3)}</div>`; const box = A().firstElementChild, here = () => cv() === 'coursepay' && A().contains(box);
    try { await plans(true) } catch (e) { if (here()) A().innerHTML = errBox(e, 'coursepay', k); return }
    if (!here()) return; if (C.plan || !C.pay || (C.pend && C.pend.status === 'new')) return go('course');
    let img = null, sent = false, okd = false;
    const draw = () => {
      const p = C.plans[k], on = sale(), cd = C.card || {};
      A().innerHTML = `<div class="cow1 copay">${back('course', '', T('Plans', 'Tariflar'))}<h1>${PN[k]}</h1>
        <div class="card copsum ${k}"><div><small>${T('To pay', 'Toʻlanadigan summa')}</small><b>${som(on ? p.now : p.full)}</b>${on ? `<s>${som(p.full)}</s>` : ''}</div>${left() > 0 ? `<div class="copt"><small>${T('30% off ends in', 'Chegirma tugashiga')}</small><time id="coClk" role="timer" aria-live="off">${clock()}</time></div>` : ''}${k === 'gold' ? goldBox() : ''}${gift(k)}<ul>${all(k).map((x, i) => li(x, i, 'standard')).join('')}</ul></div>
        ${preparing() ? prepNote() : ''}
        <div class="card"><h2>1. ${T('Send the money', 'Pulni oʻtkazing')}</h2><p class="note">${T('To this card, with Click, Payme or any bank app.', 'Shu kartaga, Click, Payme yoki istalgan bank ilovasi orqali.')}</p>${cd.card ? `<div class="cocard"><div>${esc(cd.card)}<small>${esc(cd.holder || '')}</small></div><button type="button" id="coCp">${T('Copy', 'Nusxa olish')}</button></div>` : `<p class="note">${T('The card number did not load. Write to @xurshidvdv.', 'Karta raqami yuklanmadi. @xurshidvdv ga yozing.')}</p>`}</div>
        <form class="card" id="coPay"><h2>2. ${T('Send the receipt', 'Chekni yuboring')}</h2><label class="btn copick">${I('paperclip')} <span>${img ? T('Choose another picture', 'Boshqa rasm tanlash') : T('Choose a screenshot', 'Skrinshotni tanlash')}</span><input type="file" id="coImg" accept="image/*" hidden></label>${img ? `<img class="coprev" src="${img}" alt="${T('Receipt picture', 'Chek rasmi')}">` : ''}
        ${preparing() ? `<label class="cochk"><input type="checkbox" id="coOk"${okd ? ' checked' : ''}><span>${T('I understand that the lessons are still being prepared and open later.', 'Darslar hali tayyorlanayotganini va keyinroq ochilishini tushundim.')}</span></label>` : ''}
        <button class="pri big">${T('Send to the admin', 'Adminga yuborish')}</button><p class="note">${T('By paying you accept the <a href="oferta.html" target="_blank">public offer</a>.', 'Toʻlov qilish bilan <a href="oferta.html" target="_blank">ommaviy oferta</a> shartlariga rozilik bildirasiz.')}</p></form></div>`;
      runClock(draw);
      const c = $('coCp'); if (c) c.onclick = () => { const ok = () => { c.textContent = T('Copied', 'Nusxalandi') }, t = String(cd.card).replace(/\s/g, ''); window.pmCopy ? pmCopy(t, ok) : navigator.clipboard.writeText(t).then(ok) };
      if ($('coOk')) $('coOk').onchange = e => { okd = e.target.checked };
      $('coImg').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { img = await rdShrink(f); draw(); $('coPay').scrollIntoView({ block: 'center' }) } catch (x) { alertBox(T('Choose a screenshot (picture), not a PDF.', 'PDF emas, chekning skrinshotini (rasm) tanlang.')) } };
      $('coPay').onsubmit = async e => {
        e.preventDefault(); if (sent) return; if (!img) return alertBox(T('Choose the screenshot first.', 'Avval skrinshotni tanlang.'));
        if ($('coOk') && !okd) return alertBox(T('Tick the box about the lessons first.', 'Avval darslar haqidagi belgini qoʻying.'));
        const b = $('coPay').querySelector('.pri'); sent = b.disabled = true; b.textContent = T('Sending…', 'Yuborilmoqda…');
        try { await rpc('course_buy', { p_sid: me.sid, p_pin: me.pin, p_plan: k, p_img: img, p_sum: C.plans[k][sale() ? 'now' : 'full'] }); ev('course_receipt'); go('course') }
        catch (x) { const m = String(x.message || ''); if (/waiting|already a member/.test(m)) return go('course'); sent = false; if ($('coPay')) { b.disabled = false; b.textContent = T('Send to the admin', 'Adminga yuborish') } alertBox(/too many/.test(m) ? T('Too many receipts today. Write to @xurshidvdv.', 'Bugun juda koʻp chek yuborildi. @xurshidvdv ga yozing.') : /bad image/.test(m) ? T('This picture cannot be sent. Take a screenshot and choose it.', 'Bu rasm yuborilmadi. Skrinshot olib, oʻshani tanlang.') : /pay closed/.test(m) ? T('Payment is closed now.', 'Toʻlov hozir yopiq.') : errT(x)) }
      };
    };
    draw();
  };

  /* ---------- a member: the 24 lessons ---------- */
  const ATT = () => ({ ok: [T('Attended', 'Keldi'), 'g'], late: [T('Late', 'Kechikdi'), 'a'], no: [T('Missed', 'Kelmadi'), 'r'], wait: ['', ''] });
  const HWT = () => ({ ok: [T('Handed in', 'Topshirdi'), 'g'], late: [T('Handed in late', 'Kech topshirdi'), 'a'], no: [T('Not handed in', 'Topshirmadi'), 'r'], wait: ['', ''] });
  const chip = (x, pre) => x[0] ? `<span class="coch ${x[1]}">${pre}: ${x[0]}</span>` : '';
  window.courseChips = l => chip(ATT()[l.seen], T('Lesson', 'Dars')) + chip(HWT()[l.hw], T('Homework', 'Vazifa')) + (l.checked && l.mark != null ? `<span class="coch g">${T('Mark', 'Baho')}: ${+l.mark}/5</span>` : '');
  const name = l => esc(l.title) || T(`Lesson ${+l.n}`, `${+l.n}-dars`);
  const planTag = p => `<span class="cotag ${esc(p)}">${PN[p] || ''}</span>`;
  function waiting(r) {
    C = Object.assign({}, DEF, { first: r.first });
    A().innerHTML = `<div class="cow1"><section class="cohero one"><div>${planTag(r.plan)}<h1>${T('You are in the course', 'Siz kursdasiz')}</h1><p>${T('The lessons are being recorded. They open on this page.', 'Darslar yozib olinmoqda. Ular shu sahifada ochiladi.')}${firstD() ? ' ' + T(`First lesson: ${firstD()}.`, `Birinchi dars: ${firstD()}.`) : ''}</p></div>${heroArt()}</section>
      <div class="card"><h2>${T('Your plan has', 'Tarifingizda bor')}</h2>${r.plan === 'gold' ? goldBox() : ''}${gift(r.plan)}${+r.gift ? `<p class="note">${T('Your gift Premium is open.', 'Sovgʻa Premiumingiz ochilgan.')}</p>` : ''}<ul class="cohas">${all(r.plan).map((x, i) => li(x, i, 'standard')).join('')}</ul></div>
      <div class="card"><h2>${T('Until then', 'Ungacha')}</h2><p>${T('Practise with the tests on the site.', 'Saytdagi testlar bilan mashq qilib turing.')}</p><button type="button" class="pri big" data-go="reading">${T('Open Reading', 'Reading boʻlimini ochish')}</button></div></div>`;
  }
  function list(r) {
    const L = r.lessons || [], std = r.plan === 'standard', past = L.filter(l => l.seen !== 'wait'), hp = L.filter(l => l.hw !== 'wait'), pc = a => a.length ? Math.round(a.filter(x => x).length / a.length * 100) + '%' : '—';
    const done = L.filter(l => l.done).length, next = L.find(l => l.open && !l.done), q = L.length ? done / L.length : 0;
    A().innerHTML = `<div class="cow1"><section class="cohero one"><div>${planTag(r.plan)}<h1>Online course</h1><p>${next ? T(`Next: ${name(next)}`, `Navbatdagi: ${name(next)}`) : T('The next lesson opens on its day.', 'Keyingi dars oʻz kunida ochiladi.')}</p>${next ? `<button type="button" class="pri big" data-go="course" data-id="${+next.n}">${I('play')} ${T('Go on', 'Davom etish')}</button>` : ''}</div>
      <div class="coring" role="img" aria-label="${done} / ${L.length}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" class="v" style="stroke-dasharray:${(326.7 * q).toFixed(1)} 326.7"/></svg><b>${done}<small>/${L.length}</small></b></div></section>
      <div class="cokpi"><div class="card"><small>${T('Lesson attendance', 'Darsga davomat')}</small><b>${pc(past.map(l => l.seen !== 'no'))}</b></div>${std ? '' : `<div class="card"><small>${T('Homework handed in', 'Topshirilgan vazifa')}</small><b>${pc(hp.map(l => l.hw !== 'no'))}</b></div>`}</div>
      <div class="colist">${L.map(l => `<button type="button" class="cols${l.open ? '' : ' off'}${l.done ? ' done' : ''}${next === l ? ' now' : ''}" ${l.open ? `data-go="course" data-id="${+l.n}"` : 'disabled'}><span class="cono">${l.done ? I('check') : +l.n}</span><span class="m"><b>${name(l)}</b>${l.ready ? `<small>${esc([(SK[l.skill] || [''])[0], l.part, l.level].filter(Boolean).join(' · '))}</small>` : ''}<span class="chs">${courseChips(l)}</span></span><span class="r">${!l.ready ? T('Being prepared', 'Tayyorlanmoqda') : l.open ? (l.done || std ? '' : T('until', 'muddat') + '<br>' + dueT(l.due)) : new Date(l.open_at) - Date.now() > 0 ? I('lock') + ' ' + day(l.open_at) : I('lock')}</span></button>`).join('')}</div></div>`;
  }

  /* ---------- one lesson ---------- */
  const ytId = u => (String(u).match(/^https:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/) || [])[1];
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const video = (u, k) => link(u) ? `<div class="copl" data-pl="${k}"><div class="covid"></div><div class="coctl"><button type="button" data-a="play" aria-label="${T('Play', 'Boshlash')}">${I('play')}</button><button type="button" data-a="back" aria-label="${T('10 seconds back', '10 soniya orqaga')}">−10</button><div class="coseek"><i></i><u></u></div><span class="cotm">0:00</span><button type="button" data-a="full" aria-label="${T('Full screen', 'Toʻliq ekran')}">${I('maximize')}</button></div></div>` : `<p class="note">${T('The video will be added soon.', 'Video tez orada qoʻshiladi.')}</p>`;
  let ytP = null;
  const ytApi = () => ytP || (ytP = new Promise((res, rej) => { if (window.YT && YT.Player) return res(); window.onYouTubeIframeAPIReady = res; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytP = null; rej(new Error('yt')) }; document.head.appendChild(s) }));
  /* one small interface over a video file and a YouTube video: {play, pause, seek, t, d, paused}; on(name) = play | pause | end | fail */
  async function source(u, host, on) {
    const y = ytId(u);
    if (!y) {
      const v = document.createElement('video'); Object.assign(v, { playsInline: true, preload: 'metadata', disablePictureInPicture: true, disableRemotePlayback: true }); v.setAttribute('controlslist', 'nodownload noplaybackrate'); v.src = u; host.appendChild(v);
      v.onplay = () => on('play'); v.onpause = () => { if (!v.ended) on('pause') }; v.onended = () => on('end'); v.onerror = () => on('fail');
      return { play: () => v.play().catch(() => { }), pause: () => v.pause(), seek: s => { v.currentTime = s }, t: () => v.currentTime, d: () => v.duration || 0, paused: () => v.paused, file: true };
    }
    await ytApi(); const el = document.createElement('div'); host.appendChild(el);
    return new Promise((res, rej) => { const p = new YT.Player(el, { videoId: y, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1, fs: 0, iv_load_policy: 3 }, events: { onReady: () => res({ play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: s => p.seekTo(s, true), t: () => p.getCurrentTime() || 0, d: () => p.getDuration() || 0, paused: () => p.getPlayerState() !== 1 }), onError: () => { on('fail'); rej(new Error('yt')) }, onStateChange: e => on(e.data === 1 ? 'play' : e.data === 2 ? 'pause' : e.data === 0 ? 'end' : '') } }) });
  }
  window.courseLen = u => new Promise(res => {
    if (!link(u)) return res(0); const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-999px;width:200px;height:120px'; document.body.appendChild(h); let n = 0;
    source(u, h, () => { }).then(p => { const t = setInterval(() => { const d = p.d(); if (d > 0 || ++n > 40) { clearInterval(t); h.remove(); res(Math.round(d) || 0) } }, 250) }, () => { h.remove(); res(0) });
  });
  /* the first time a video goes only forward at normal speed; ping(pos, dur, play) tells the server, which counts by its own clock. o = {u, pos, free, who, ping, done} */
  async function player(box, o) {
    const q = s => box.querySelector(s), host = q('.covid'), bP = q('[data-a=play]'), alive = () => document.contains(box);
    let max = +o.pos || 0, p, dirty = false, view = null, last = 0, went = false, over = false, playing = false;
    const say = t => { q('.cotm').textContent = t };
    const show = () => { const t = p.t(), d = p.d() || 0; if (!d) return; q('.coseek i').style.width = Math.min(100, max / d * 100) + '%'; q('.coseek u').style.width = Math.min(100, t / d * 100) + '%'; say(`${mmss(t)} / ${mmss(d)}`) };
    const ping = async play => { if (o.free || !p.d()) return; last = Date.now(); try { const r = await o.ping(play ? max : Math.max(max, p.t()), p.d(), !!play); dirty = false; if (r && r.n) view = r; return r } catch (e) { if (!play) dirty = true; if (/not in|closed|wrong pin/.test(e.message || '')) { p.pause(); msg(e) } return null } };
    const on = async k => {
      if (!alive() || !k) return;
      if (k === 'fail') { host.insertAdjacentHTML('beforeend', `<p class="coerr">${T('The video did not open. Refresh the page.', 'Video ochilmadi. Sahifani yangilang.')}</p>`); return }
      const was = playing; playing = k === 'play'; bP.innerHTML = I(k === 'play' ? 'pause' : 'play'); bP.setAttribute('aria-label', k === 'play' ? T('Pause', 'Toʻxtatish') : T('Play', 'Boshlash')); box.classList.toggle('on', k === 'play');
      if (k === 'play') { if (!was && !dirty) await ping(true); went = true }
      if (k === 'pause' && went) { await ping(); }
      if (k === 'end') {
        if (o.free) return; const r = await ping(); if (!alive()) return;
        if (view) return o.done(view);
        max = r && r.pos != null ? +r.pos : Math.min(max, last ? max : 0); if (r) { p.seek(Math.max(0, max - 1)); alertBox(T('A part of the video was not counted. Watch on from here.', 'Videoning bir qismi hisobga olinmadi. Shu joydan davom eting.')) }
        else { over = true; alertBox(T('No connection. Press play when it is back.', 'Aloqa yoʻq. Internet qaytgach, davom etish tugmasini bosing.')) }
      }
    };
    try { p = await source(o.u, host, on) } catch (e) { return on('fail') }
    if (!alive()) return; if (max > 3 && !o.free) p.seek(max);
    if (p.file && o.who) { const w = document.createElement('span'); w.className = 'cowho'; w.textContent = o.who; host.appendChild(w); let i = 0; const mv = () => { w.style.cssText = ['left:6%;top:8%', 'right:6%;bottom:12%', 'right:8%;top:10%', 'left:8%;bottom:14%', 'left:34%;top:46%'][i++ % 5] }; mv(); const t = setInterval(() => alive() ? mv() : clearInterval(t), 11000) }
    const iv = setInterval(() => {
      if (!alive()) { clearInterval(iv); try { p.pause() } catch (e) { } return }
      const t = p.t(); if (!o.free) { if (t > max + 2.5) p.seek(max); else if (t > max) max = t } else max = Math.max(max, t);
      show(); if (!p.paused() && Date.now() - last > 15000) ping();
    }, 400);
    host.oncontextmenu = e => e.preventDefault();
    bP.onclick = async () => { if (over) { const r = await ping(); if (view) return o.done(view); if (r) { over = false; max = +r.pos; p.seek(max) } else return } p.paused() ? p.play() : p.pause() };
    if (p.file) host.onclick = () => bP.click();
    q('[data-a=back]').onclick = () => p.seek(Math.max(0, p.t() - 10));
    q('.coseek').onclick = e => { const r = q('.coseek').getBoundingClientRect(), t = (e.clientX - r.left) / r.width * p.d(); p.seek(o.free ? t : Math.min(t, max)) };
    q('[data-a=full]').onclick = () => { const el = document.fullscreenElement || document.webkitFullscreenElement, f = box.requestFullscreen || box.webkitRequestFullscreen; if (el) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else if (box.classList.contains('cofull')) box.classList.remove('cofull'); else if (f) { const x = f.call(box); if (x && x.catch) x.catch(() => box.classList.add('cofull')) } else box.classList.add('cofull') };
    const hid = () => { if (!alive()) return document.removeEventListener('visibilitychange', hid); if (document.hidden && !p.paused()) p.pause() }; document.addEventListener('visibilitychange', hid);
  }
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[’ʻʼ`]/g, "'").replace(/[\s.,!?;:"]+/g, ' ').trim();
  function exHTML(d, dr) {
    return (d.ex || []).map((e, i) => {
      const mine = d.exdone ? (d.mine || [])[i] : (dr || [])[i], keys = [].concat(e.a == null ? [] : e.a), good = d.exdone && keys.some(k => norm(k) === norm(mine) && norm(k));
      const body = Array.isArray(e.o) ? e.o.map((o, j) => { const c = String.fromCharCode(65 + j), on = norm(mine) === norm(c); return `<label class="coop${d.exdone && keys.some(k => norm(k) === norm(c)) ? ' ok' : d.exdone && on ? ' bad' : ''}"><input type="radio" name="coq${i}" value="${c}"${on ? ' checked' : ''}${d.exdone ? ' disabled' : ''}><b>${c}</b><span>${esc(o)}</span></label>` }).join('') : `<input type="text" class="coin" name="coq${i}" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(mine || '')}"${d.exdone ? ' disabled' : ''} aria-label="${T('Answer', 'Javob')} ${i + 1}">`;
      return `<fieldset class="coex"><legend>${i + 1}. ${esc(e.q)}</legend>${body}${d.exdone ? `<p class="coans ${good ? 'ok' : 'bad'}">${good ? T('Correct', 'Toʻgʻri') : T('Correct answer', 'Toʻgʻri javob') + ': ' + esc(keys.join(' / '))}${e.w ? '. ' + esc(e.w) : ''}</p>` : ''}</fieldset>`;
    }).join('');
  }
  window.courseLessonHTML = function (d, pv, dr) {
    dr = dr || {}; const st = (n, t, on, done, h) => `<section class="card cost${on ? '' : ' off'}"><h2><i>${done ? '✓' : n}</i>${t}</h2>${on ? h : `<p class="note">${I('lock')} ${T('Opens after the step above.', 'Yuqoridagi qadamdan keyin ochiladi.')}</p>`}</section>`;
    const mat = (d.mat || []).filter(m => m && link(m.u)), sent = d.sent, fl = dr.f || [];
    const hw = `<p class="cotx">${esc(d.hw || T('The homework will be added soon.', 'Vazifa tez orada qoʻshiladi.'))}</p>${d.due ? `<p class="note">${T('Deadline', 'Muddat')}: <b>${dueT(d.due)}</b></p>` : ''}
      ${sent ? `<div class="cosent"><b>${T('Handed in', 'Topshirildi')}${d.sent_at ? ' · ' + day(d.sent_at) : ''}</b>${sent.t ? `<p class="cotx">${esc(sent.t)}</p>` : ''}${(sent.f || []).length ? `<p class="note">${(sent.f || []).length} ${T('file(s)', 'ta fayl')}</p>` : ''}</div>` : ''}
      ${d.checked ? `<div class="cosent g"><b>${T('Mark', 'Baho')}: ${+d.mark}/5</b>${d.note ? `<p class="cotx">${esc(d.note)}</p>` : ''}</div>` : `<textarea id="coT" rows="6" maxlength="6000" placeholder="${T('Write your homework here', 'Vazifangizni shu yerga yozing')}" aria-label="${T('Homework', 'Uyga vazifa')}">${esc(dr.t || '')}</textarea>
      <div class="row cofl"><label class="btn">${I('paperclip')} ${T('Photo or PDF', 'Rasm yoki PDF')}<input type="file" id="coF" accept="image/*,application/pdf" multiple hidden></label><button type="button" id="coR">${I('mic')} <span>${T('Record voice', 'Ovoz yozish')}</span></button><span class="note" id="coN" role="status">${fl.length ? T(`${fl.length} file(s) ready`, `${fl.length} ta fayl tayyor`) : ''}</span>${fl.length ? `<button type="button" class="sm" id="coX">${T('Remove files', 'Fayllarni olib tashlash')}</button>` : ''}</div>
      <button type="button" class="pri big" id="coH">${sent ? T('Hand in again', 'Qayta topshirish') : T('Hand in', 'Topshirish')}</button>`}`;
    const std = d.plan === 'standard', step = [[T('Video', 'Video'), 'circle-play', d.seen]].concat(std ? [] : [d.exn ? [T('Exercises', 'Mashq'), 'list-checks', d.exdone] : 0, d.hasexpl ? [T('Practice video', 'Practice video'), 'clapperboard', d.expldone] : 0, [T('Homework', 'Vazifa'), 'notebook-pen', !!sent]].filter(Boolean)), cur = step.findIndex(x => !x[2]);
    const seen = (ok, t) => ok ? `<p class="coans ok">${t}</p>` : `<p class="note">${T('Watch it to the end and the next step opens. The first time you cannot skip ahead.', 'Oxirigacha koʻring, shunda keyingi qadam ochiladi. Birinchi marta oldinga oʻtkazib boʻlmaydi.')}</p>`;
    let n = 1, h = std ? '' : `<ol class="cosn">${step.map((x, i) => `<li class="${x[2] ? 'd' : i === cur ? 'c' : ''}"><span>${x[2] ? I('check') : I(x[1])}</span>${x[0]}</li>`).join('')}</ol>`;
    h += st(n++, T('Lesson', 'Dars'), true, d.seen, video(d.video, 'v') + (link(d.video) ? seen(d.seen, T('Watched. Your attendance is marked.', 'Koʻrildi. Davomatingiz belgilandi.')) : ''));
    if (mat.length) h += `<section class="card"><h2>${I('folder-open')} ${T('Materials', 'Materiallar')}</h2><div class="row cofl">${mat.map(m => `<a class="btn" href="${esc(link(m.u))}" target="_blank" rel="noopener">${I('file-text')} ${esc(m.t || 'PDF')}</a>`).join('')}</div></section>`;
    if (std) h += `<section class="card cotease"><h2>${I('lock')} ${T('In Pro and Gold', 'Pro va Goldda bor')}</h2><p>${T('Exercises, a practice video and homework for this lesson. To move to another plan write to', 'Shu darsning mashqlari, practice videosi va uyga vazifasi. Tarifni almashtirish uchun yozing:')} <a href="https://t.me/xurshidvdv" target="_blank" rel="noopener">@xurshidvdv</a></p></section>`;
    else {
      if (d.exn) h += st(n++, T('Exercises', 'Mashqlar') + (d.exdone ? ` · ${+d.ok}/${+d.exn}` : ''), d.seen, d.exdone, exHTML(d, dr.a) + (d.exdone ? '' : `<p class="note">${T('You can send the answers once. Check them first.', 'Javoblar bir marta yuboriladi. Avval tekshirib oling.')}</p><button type="button" class="pri big" id="coE">${T('Check my answers', 'Javoblarni tekshirish')}</button>`));
      if (d.hasexpl) h += st(n++, T('Practice video', 'Practice video'), d.explopen, d.expldone, video(d.expl, 'e') + seen(d.expldone, T('Watched.', 'Koʻrildi.')));
      h += st(n++, T('Homework', 'Uyga vazifa'), d.hwopen, !!sent, hw);
    }
    if (d.end && !pv && d.n < 24) h += `<button type="button" class="pri big conext" data-go="course" data-id="${+d.n + 1}">${T('Next lesson', 'Keyingi dars')} ${I('arrow-right')}</button>`;
    const s = SK[d.skill];
    return `<div class="card cohead">${s ? tile(d.skill) : ''}<div><h1>${+d.n}. ${name(d)}</h1><p>${esc([s ? s[0] : '', d.part, d.level].filter(Boolean).join(' · '))}</p></div></div>${h}`;
  };

  const FN = async body => {
    const c = CLOUD(); let r; try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/group-bot', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }) } catch (e) { throw new Error(T('No connection. Try again.', 'Aloqa yoʻq. Qayta urinib koʻring.')) }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.path) throw new Error(j.error && !/^(server|size)$/.test(j.error) ? j.error : T('The file was not uploaded. Try again.', 'Fayl yuklanmadi. Qayta urinib koʻring.')); return j.path;
  };
  const b64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b) });
  async function shrink(f) { if (!/^image\//.test(f.type)) return f; try { const m = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * s); c.height = Math.round(m.height * s); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || f), 'image/jpeg', .82)) } catch (e) { return f } }
  const msg = e => { const m = String(e && e.message || e); alertBox(/already checked/.test(m) ? T('The teacher has already checked this homework.', 'Ustoz bu vazifani tekshirib boʻlgan.') : /too many/.test(m) ? T('You have sent this homework too many times.', 'Bu vazifa juda koʻp marta yuborildi.') : /not in (the course|a group)/.test(m) ? T('The course is not open for this account.', 'Kurs bu akkaunt uchun ochilmagan.') : /finish the lesson before/.test(m) ? T('Finish the lesson before this one first.', 'Avval oldingi darsni tugating.') : /lesson closed/.test(m) ? T('This lesson is not open yet.', 'Bu dars hali ochilmagan.') : errT(e)) };

  let rec = null; /* {mr, off} the recording in progress */
  const stopRec = drop => { if (!rec) return; rec.off = drop; try { rec.mr.stop() } catch (e) { } };
  if (window.onRoute) onRoute(() => stopRec(true));

  function draw(d, me) {
    const K = 'course_' + me.sid + '_' + d.n, dr = store.get(K, {}) || {}, save = () => store.set(K, dr), P = { p_sid: me.sid, p_pin: me.pin, p_n: d.n };
    if (d.sent && !d.checked && dr.t == null && !dr.f) { dr.t = d.sent.t || ''; dr.f = (d.sent.f || []).slice() } /* sending again replaces the old version, so start from it */
    A().innerHTML = `<div class="cow1">${back('course', '', T('All lessons', 'Hamma darslar'))}${courseLessonHTML(d, false, dr)}</div>`;
    const here = () => cv() === 'course' && A().contains(root), root = A().firstElementChild;
    const run = async (b, fn, a, ok) => { b.disabled = true; try { const r = await rpc(fn, Object.assign({}, P, a)); if (ok) ok(r); if (here() && !(r && r.e)) draw(r, me); return r } catch (e) { b.disabled = false; msg(e) } };
    root.querySelectorAll('[data-pl]').forEach(b => { const v = b.dataset.pl === 'v'; player(b, { u: link(v ? d.video : d.expl), pos: v ? d.pos : d.epos, free: v ? d.seen : d.expldone, who: d.who, ping: (t, dur, play) => rpc('course_watch', Object.assign({}, P, { p_k: b.dataset.pl, p_pos: Math.round(t * 10) / 10, p_dur: Math.round(dur), p_play: play })), done: r => { if (!here()) return; const f = document.fullscreenElement || document.webkitFullscreenElement; if (f) (document.exitFullscreen || document.webkitExitFullscreen).call(document); draw(r, me); const s = A().querySelectorAll('.cost')[v ? 1 : r.exn ? 3 : 2]; if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }) });
    const read = () => (d.ex || []).map((e, i) => { const x = root.querySelector(`[name="coq${i}"]${Array.isArray(e.o) ? ':checked' : ''}`); return x ? x.value.trim() : '' });
    if ($('coE')) { root.addEventListener('input', e => { if (/^coq/.test(e.target.name || '')) { dr.a = read(); save() } }); $('coE').onclick = e => { const a = read(), k = a.findIndex(x => !x); if (k >= 0) { const f = root.querySelectorAll('.coex')[k]; f.scrollIntoView({ block: 'center' }); f.querySelector('input').focus(); return alertBox(T(`Answer question ${k + 1} first.`, `Avval ${k + 1}-savolga javob bering.`)) } run(e.currentTarget, 'course_ex', { p_a: a }) } }
    if (!$('coH')) return;
    dr.f = dr.f || []; $('coT').oninput = e => { dr.t = e.target.value; save() };
    const note = t => { const n = $('coN'); if (n && here()) n.textContent = t }, ready = () => note(dr.f.length ? T(`${dr.f.length} file(s) ready`, `${dr.f.length} ta fayl tayyor`) : '');
    const put = async (key, blob) => { if (dr.f.length >= 8) throw new Error(T('8 files at most.', 'Koʻpi bilan 8 ta fayl.')); note(T('Uploading…', 'Yuklanmoqda…')); dr.f.push(await FN({ [key]: { sid: me.sid, pin: me.pin, lesson: 0, mime: (blob.type || '').split(';')[0], b64: await b64(blob) } })); save() };
    const busy = on => { ['coH', 'coR', 'coF'].forEach(i => { if ($(i)) $(i).disabled = on }) };
    $('coF').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; busy(true); try { for (const f of fs) { const b = await shrink(f); if (b.size > 8e6) throw new Error(T('The file is bigger than 8 MB.', 'Fayl 8 MB dan katta.')); await put('upf', b) } } catch (x) { msg(x) } busy(false); if (here()) draw(d, me) };
    if ($('coX')) $('coX').onclick = () => { dr.f = []; save(); draw(d, me) };
    $('coR').onclick = async () => {
      const b = $('coR'); if (rec) return stopRec(false); let s, mr;
      try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); const mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m)); mr = new MediaRecorder(s, Object.assign({ audioBitsPerSecond: 24000 }, mt ? { mimeType: mt } : {})) } catch (e) { if (s) s.getTracks().forEach(t => t.stop()); return alertBox(T('The microphone did not open. Allow it, or open the site in Chrome or Safari.', 'Mikrofon ochilmadi. Ruxsat bering yoki saytni Chrome yoki Safari brauzerida oching.')) }
      if (!here()) return s.getTracks().forEach(t => t.stop());
      const me2 = rec = { mr, off: false }, ch = [], t0 = Date.now(), lb = b.querySelector('span'), tm = setInterval(() => { const q = Math.floor((Date.now() - t0) / 1000); lb.textContent = T('Stop', 'Toʻxtatish') + ` ${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; if (q >= 300) stopRec(false) }, 250);
      b.classList.add('rec'); $('coH').disabled = $('coF').disabled = true;
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = async () => { clearInterval(tm); s.getTracks().forEach(t => t.stop()); rec = null; if (me2.off) return; b.classList.remove('rec'); busy(true); try { if (Date.now() - t0 < 2000) throw new Error(T('Too short. Record again.', 'Juda qisqa. Qayta yozing.')); await put('up', new Blob(ch, { type: (mr.mimeType || 'audio/webm').split(';')[0] })) } catch (x) { msg(x) } busy(false); if (here()) draw(d, me) };
      mr.start(1000);
    };
    $('coH').onclick = e => { const t = $('coT').value.trim(); if (!t && !dr.f.length) return alertBox(T('Write the homework or add a file first.', 'Avval vazifani yozing yoki fayl qoʻshing.')); run(e.currentTarget, 'course_hw', { p_text: t, p_files: dr.f }, () => { store.del ? store.del(K) : store.set(K, {}) }) };
  }

  const errBox = (e, v, id) => `<div class="cow1"><div class="card"><p>${esc(errT(e))}</p><button type="button" class="pri" data-go="${v}"${id ? ` data-id="${esc(id)}"` : ''}>${T('Try again', 'Qayta urinish')}</button></div></div>`;
  RV.course = async function (id) {
    const me = ME(), n = me && /^\d{1,2}$/.test(String(id || '')) ? +id : 0; clearInterval(tick); ev('course_open');
    if (!me) { C = C && C.off ? C : DEF; plansView() } else A().innerHTML = `<div class="cow1">${skel(4)}</div>`;
    const box = A().firstElementChild, here = () => cv() === 'course' && A().contains(box);
    try {
      if (!me) { await plans(); if (here()) plansView(); return }
      if (n) { const r = await rpc('course_lesson', { p_sid: me.sid, p_pin: me.pin, p_n: n }); if (here()) draw(r, me); return }
      const r = await rpc('course_me', { p_sid: me.sid, p_pin: me.pin }).catch(e => { if (noFn(e)) return null; throw e }); if (!here()) return;
      if (r && r.in) return r.soon ? waiting(r) : list(r);
      await plans(true); if (here()) plansView();
    } catch (e) { if (!here() || !me) return; if (n && /not in the course|lesson closed|finish the lesson/.test(e.message || '')) { msg(e); return go('course') } A().innerHTML = errBox(e, 'course', n) }
  };

  const css = document.createElement('style'); css.textContent = `
.cow1{max-width:860px;margin:0 auto}.cow1>.card,.cow1>.cogrid,.cow1>.coparts,.cow1>.cokpi,.cow1>.colist{margin-top:14px}.cow1 h2{font-size:19px;margin:0 0 12px;display:flex;align-items:center;gap:10px}.cow1 h1{overflow-wrap:anywhere}
.cohead{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.cohead>div{flex:1 1 220px;min-width:0}.cohead h1{margin:0;font-size:clamp(23px,4vw,32px)}.cohead p{margin:4px 0 0;color:var(--mut);font-size:16px;line-height:1.45}
.coic{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:var(--c);color:#fff;font-size:26px}.cotag{padding:7px 14px;border-radius:99px;background:#0f2a4a;color:#fff;font-size:14.5px;font-weight:700}html[data-pt=dark] .cotag{background:#3ddc97;color:#0f2a4a}
.cokpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.cokpi .card{margin:0;padding:14px}.cokpi small{color:var(--mut);font-size:13.5px}.cokpi b{display:block;font-size:25px}.conext{margin-top:14px!important}.cow1>h1{margin:14px 0 0}
.colist{display:grid;gap:8px}html body .cols{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-align:left;white-space:normal;margin:0;height:auto;font-weight:500}.cols.off{opacity:.72}.cols .coic{width:42px;height:42px;font-size:21px;border-radius:13px}.cols .m{flex:1;min-width:0}.cols .m b{display:block;font-size:16px;overflow-wrap:anywhere}.cols small{color:var(--mut);font-size:13.5px}.cols .r{flex:none;text-align:right;font-size:13px;color:var(--mut);line-height:1.35}.chs{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}.chs:empty{display:none}
.coch{font-size:12.5px;font-weight:700;padding:3px 9px;border-radius:99px;background:var(--soft);color:var(--ink)}.coch.g{background:color-mix(in srgb,var(--ok) 20%,var(--card))}.coch.a{background:color-mix(in srgb,#e0702e 22%,var(--card))}.coch.r{background:color-mix(in srgb,var(--red) 18%,var(--card))}
.cost h2 i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--soft);font-style:normal;font-size:15px}.cost.off{opacity:.75}.covid{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#000;margin-bottom:12px}.covid>*{position:absolute;inset:0;width:100%;height:100%;border:0}
.cofl{flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0}.cofl input:not([type=file]){flex:1 1 200px;min-width:0;margin:0}.cofl>*{margin:0}#coR.rec{border-color:var(--red);color:var(--red)}
.coex{border:0;border-top:1px solid var(--line);margin:0;padding:14px 0;min-width:0}.coex legend{float:left;width:100%;padding:0;margin-bottom:8px;font-weight:700;font-size:16px;line-height:1.45}.coex legend+*{clear:both}.coop{display:flex;gap:10px;align-items:center;min-height:44px;padding:8px 12px;margin:0 0 6px;border:1px solid var(--line);border-radius:12px;font-weight:500;cursor:pointer}.coop input{flex:none;width:18px;height:18px;margin:0}.coop.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,var(--card))}.coop.bad{border-color:var(--red)}.coin{max-width:340px;width:100%;box-sizing:border-box}
.coans{font-size:15px;line-height:1.45;margin:8px 0 0;font-weight:600}.coans.ok{color:var(--ok)}.coans.bad{color:var(--red)}.cotx{white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.55;margin:0 0 8px}.cosent{background:var(--soft);border-radius:14px;padding:12px 14px;margin:10px 0}.cosent.g{background:color-mix(in srgb,var(--ok) 14%,var(--card))}#coT{width:100%;box-sizing:border-box;font-size:16px}
/* plans, payment, player (2026-12-29, second version) */
.cowide{max-width:1080px}.cow1>section{margin-top:26px}.cow1>.cohero{margin-top:0}.cow1 button.big .li{vertical-align:-3px}
.cohero{position:relative;overflow:hidden;display:grid;grid-template-columns:1.05fr .95fr;gap:28px;align-items:center;padding:38px 36px;border-radius:28px;color:#fff;background:radial-gradient(120% 130% at 100% 0,#245b8f 0,transparent 55%),linear-gradient(150deg,#123358,#081a30)}.cohero.one{grid-template-columns:1fr auto;margin-top:14px}.cohero.one .coart{width:min(330px,38vw)}
html body .cohero h1{color:#fff;margin:12px 0 10px;font-size:clamp(29px,4.4vw,46px);line-height:1.08}.cohero p{margin:0;color:#c8d8ea;font-size:17px;line-height:1.5;max-width:46ch}.cohero .pri{margin:18px 0 0}
.coey{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:15px;color:#3ddc97}.coskl{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}.coskl span{display:inline-flex;align-items:center;gap:7px;padding:7px 12px 7px 8px;border-radius:12px;background:rgba(255,255,255,.1);font-weight:650;font-size:14.5px}.coskl .li{padding:4px;border-radius:8px;background:var(--c);width:25px;height:25px}
.coart{min-width:0}.coscr{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.2);box-shadow:0 30px 50px -24px #000}.coscr>svg{display:block;width:100%;height:100%}.cobig{position:absolute;inset:0;margin:auto;display:grid;place-items:center;width:62px;height:62px;border-radius:50%;background:#3ddc97;color:#062a1b;font-size:26px;box-shadow:0 0 0 10px rgba(61,220,151,.2)}.cobig .li{width:26px;height:26px}.cobar{position:absolute;left:14px;right:14px;bottom:12px;height:5px;border-radius:9px;background:rgba(255,255,255,.25)}.cobar i{display:block;width:46%;height:100%;border-radius:9px;background:#3ddc97}
.coway{display:flex;align-items:center;margin:16px 8px 0}.coway span{flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2)}.coway span.d{background:#3ddc97;color:#062a1b;border-color:#3ddc97}.coway u{flex:1;height:3px;background:rgba(255,255,255,.2)}.coway u.d{background:#3ddc97}.coway .li{width:20px;height:20px}
.cownote{display:flex;gap:12px;align-items:flex-start;margin-top:16px;padding:15px 18px;border-radius:18px;background:var(--card);border:1px solid var(--line);font-size:16px;line-height:1.5}.cownote p{margin:0}.cownote .li{flex:none;width:23px;height:23px;margin-top:1px;color:var(--mint-d)}.cownote.g{border-color:var(--ok)}.cownote.r{border-color:var(--red)}.cownote.r .li{color:var(--red)}
.coh2{margin:0 0 14px}.cow1 .coh2 h2{font-size:clamp(23px,3vw,30px);margin:0}.coh2 p{margin:5px 0 0;color:var(--mut);font-size:16px}
.cosale{display:flex;gap:14px;align-items:center;margin:0 0 14px;padding:14px 18px;border-radius:18px;background:var(--mint-s);color:var(--ink)}.cosale .li{flex:none;width:26px;height:26px;color:var(--mint-d)}.cosale p{flex:1;margin:0;line-height:1.4}.cosale b{display:block;font-size:17px}.cosale span{font-size:15px;color:var(--ink);opacity:.8}.cosale time,.copt time{font-weight:800;font-size:25px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.cps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:stretch}.cp{position:relative;display:flex;flex-direction:column;padding:24px 22px 22px;border-radius:26px;background:var(--card);box-shadow:inset 0 0 0 1px var(--line),var(--sh-1)}.cph{display:flex;align-items:center;gap:12px}.cp h3{margin:0;font-size:23px}.cpi{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:var(--soft);color:var(--ink)}.cpi .li{width:23px;height:23px}.cph em{white-space:nowrap;margin-left:auto;font-style:normal;font-size:12.5px;font-weight:700;padding:5px 10px;border-radius:9px;background:#3ddc97;color:#062a1b}
.cp.pro{background:linear-gradient(165deg,#17406c,#0a2340);color:#fff;box-shadow:var(--sh-3)}.cp.pro h3{color:#fff}.cp.pro .cpi{background:rgba(255,255,255,.12);color:#3ddc97}.cp.gold{background:linear-gradient(170deg,color-mix(in srgb,#ffb547 22%,var(--card)),var(--card) 46%);box-shadow:inset 0 0 0 1.5px #ffb547,0 26px 50px -30px #b87400}.cp.gold .cpi{background:var(--amb,#FFB547);color:#3a2500}
.cpp{margin:20px 0 16px}.cpp s{font-size:16px;color:var(--mut)}.cp.pro s,.cp.pro small{color:#b7cbe0}.cpp i{font-style:normal;font-weight:800;font-size:13px;margin-left:8px;padding:3px 7px;border-radius:7px;background:var(--mint-s);color:var(--mint-d)}.cp.pro .cpp i{background:rgba(61,220,151,.2);color:#3ddc97}.cpp b{display:block;font-size:clamp(28px,3vw,34px);font-weight:800;letter-spacing:-.03em;line-height:1.2;white-space:nowrap}.cpp small{color:var(--mut);font-size:14px}
.cp ul,.cohas,.copsum ul{list-style:none;margin:0 0 20px;padding:0;display:grid;gap:11px;align-content:start}.cp ul{flex:1}.cp li,.cohas li,.copsum li{display:flex;gap:10px;font-size:15.5px;line-height:1.4}.cp li .li,.cohas .li,.copsum li .li{flex:none;width:19px;height:19px;margin-top:1px;color:var(--mint-d)}.cp.pro li .li{color:#3ddc97}.cp li.up{font-weight:700}.cp li.no{color:var(--mut)}.cp li.no .li{color:var(--mut)}.cp button{width:100%}.cohas{margin:0}.cp li small,.cohas li small,.copsum li small{display:block;color:var(--mut);font-size:14px;font-weight:500}.cp.pro li small{color:#b7cbe0}.cp.pro li.no,.cp.pro li.no .li{color:#9db4cc}
/* the gift ticket, the mentor and the books stand out from the list */
.cogf{position:relative;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:start;margin:0 0 14px;padding:13px 14px;border-radius:16px;background:linear-gradient(120deg,#ffcf73,#ffb547 60%,#ffc764);color:#3a2500}.cogf p,.comn p,.cobx p{margin:0;min-width:0;line-height:1.25}.cogf small,.comn small,.cobx small,.cp .cogf small{display:block;font-size:13px;font-weight:700;color:inherit;opacity:.85}.cogf p>b{display:block;font-size:18px;letter-spacing:-.01em}.cogf p span{font-size:13.5px;line-height:1.3;display:block;margin-top:2px}.cogi{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#3a2500;color:#ffcf73}.cogi .li{width:23px;height:23px}.cogf em{grid-column:2;display:flex;align-items:baseline;gap:9px;font-style:normal;line-height:1.2;white-space:nowrap}.cogf s,.cp.pro .cogf s{font-size:14px;color:#6b4700}.cogf em b{font-size:18px}
.comn{display:flex;align-items:center;gap:12px;margin:0 0 10px;padding:10px 14px 10px 10px;border-radius:16px;background:linear-gradient(120deg,#17406c,#0a2340);color:#fff}.coface{display:block;object-fit:cover;border-radius:50%}.comn .coface{flex:none;width:54px;height:54px;border:2px solid #ffb547}.comn p{flex:1}.comn p b{font-size:16.5px}.comn i{flex:none;font-style:normal;font-size:12px;font-weight:700;text-align:center;line-height:1.05;color:#ffcf73}.comn i b{display:block;font-size:24px;letter-spacing:-.02em}
.cobx{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;margin:0 0 10px;padding:13px 14px;border-radius:16px;background:var(--soft);color:var(--ink);overflow:hidden}.cobx p b{display:block;font-size:18px}.cobx p span{display:block;font-size:13.5px;line-height:1.3;color:var(--mut);margin-top:2px}.cofan{display:flex;padding:0 2px 0 28px}.cofan img{display:block;width:46px;height:auto;margin-left:-26px;border-radius:4px;box-shadow:0 6px 12px -4px rgba(0,0,0,.55);transform:rotate(calc((var(--k) - 2)*4deg))}.cofan img:nth-child(1){--k:0}.cofan img:nth-child(2){--k:1}.cofan img:nth-child(3){--k:2}.cofan img:nth-child(4){--k:3}.cofan img:nth-child(5){--k:4}
.copsum>.cogf,.copsum>.comn,.copsum>.cobx{grid-column:1/-1;margin:0}
/* mentor + the five books one after another */
.cogs{display:grid;grid-template-columns:.92fr 1.08fr;gap:20px;align-items:center;padding:34px 32px;border-radius:28px;color:#fff;background:radial-gradient(90% 120% at 78% 40%,#24588a 0,transparent 62%),linear-gradient(150deg,#123358,#081a30);overflow:hidden}.cogm .coface{width:148px;height:148px;border:4px solid #ffb547;margin-bottom:18px}.cogm .cotag{display:inline-flex;gap:6px;align-items:center}html body .cogs h2{display:block;color:#fff;margin:12px 0 8px;font-size:clamp(27px,3.4vw,38px);line-height:1.1}.cogs p{margin:0;color:#d3e0ee;font-size:16.5px;line-height:1.5;max-width:40ch}.cogs .cocf{display:flex;align-items:center;gap:14px;margin:0 0 12px}.cocf b{flex:none;font-size:25px;letter-spacing:-.02em;color:#ffcf73;white-space:nowrap}.cocf span{font-size:15px;line-height:1.35}
.cobk{min-width:0;text-align:center}.cost3{position:relative;height:330px;perspective:1100px;touch-action:pan-y}html body .cost3 button{position:absolute;left:50%;top:14px;width:208px;height:auto;min-height:0;margin:0 0 0 -104px;padding:0;border:0;background:none;box-shadow:none;border-radius:7px;transition:transform .7s var(--ease,ease),opacity .7s,filter .7s;scale:none}.cost3 img{display:block;width:100%;height:auto;border-radius:7px;box-shadow:0 26px 40px -16px #000,0 0 0 1px rgba(255,255,255,.12);pointer-events:none}
.cost3 [data-d="0"]{z-index:3}.cost3 [data-d="1"]{z-index:2;transform:translateX(56%) scale(.8) rotateY(-34deg);filter:brightness(.72)}.cost3 [data-d="-1"]{z-index:2;transform:translateX(-56%) scale(.8) rotateY(34deg);filter:brightness(.72)}.cost3 [data-d="2"]{z-index:1;transform:translateX(94%) scale(.62) rotateY(-44deg);filter:brightness(.45)}.cost3 [data-d="-2"]{z-index:1;transform:translateX(-94%) scale(.62) rotateY(44deg);filter:brightness(.45)}
.cobc b{display:block;font-size:20px}.cobc p{margin:4px auto 0;font-size:15.5px;min-height:47px}.cobd{display:flex;justify-content:center;margin-top:4px}html body .cobd button{width:44px;height:44px;min-height:0;min-width:0;margin:0;padding:0;background:none;border:0;box-shadow:none;display:grid;place-items:center}.cobd i{display:block;width:9px;height:9px;border-radius:9px;background:rgba(255,255,255,.35);transition:transform .3s}.cobd .on i{background:#ffb547;transform:scale(1.5)}
.corail{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:16px;position:relative}.corail::before{content:"";position:absolute;left:12%;right:12%;top:33px;height:3px;background:linear-gradient(90deg,#3ddc97,var(--line))}.corail li{position:relative;text-align:center}.corail li>span{position:relative;display:grid;place-items:center;width:68px;height:68px;margin:0 auto 12px;border-radius:21px;background:#0f2a4a;color:#fff;border:4px solid var(--bg)}.corail li>span .li{width:28px;height:28px}.corail i{position:absolute;right:-9px;bottom:-9px;width:26px;height:26px;display:grid;place-items:center;border-radius:9px;background:#3ddc97;color:#062a1b;font-style:normal;font-weight:800;font-size:14px}.corail b{display:block;font-size:16.5px}.corail small{color:var(--mut);font-size:14.5px;line-height:1.4}
.cofaq{border-top:1px solid var(--line)}.cofaq details{border-bottom:1px solid var(--line)}.cofaq summary{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;font-weight:700;font-size:17px;cursor:pointer;list-style:none}.cofaq summary::-webkit-details-marker{display:none}.cofaq .li{flex:none;width:20px;height:20px;transition:transform .2s}.cofaq [open] .li{transform:rotate(90deg)}.cofaq p{margin:0 0 18px;color:var(--mut);font-size:16px;line-height:1.55;max-width:68ch}
.copay{max-width:640px}.copsum>div:not(.comn,.cogf,.cobx) small{display:block;color:var(--mut)}.copsum>div:not(.comn,.cogf,.cobx) b{font-size:clamp(25px,7vw,32px);white-space:nowrap;letter-spacing:-.03em}.copsum>div:not(.comn,.cogf,.cobx) s{display:block;color:var(--mut)}.copsum{display:grid;grid-template-columns:1fr auto;gap:16px}.copsum ul{grid-column:1/-1;margin:0;border-top:1px solid var(--line);padding-top:16px}.copt{text-align:right}.cocard{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:20px;border-radius:20px;color:#fff;background:linear-gradient(135deg,#1d4a78,#0b2038);font-size:clamp(20px,5vw,25px);font-weight:800;letter-spacing:.05em;margin-top:12px}.cocard small{display:block;font-size:14px;font-weight:600;letter-spacing:0;color:#c8d8ea;margin-top:5px}html body .cocard button{background:#3ddc97;color:#062a1b;border-color:#3ddc97;margin:0;letter-spacing:0}.copay form .pri{width:100%;margin-top:14px}.copick{width:100%}.coprev{display:block;max-width:100%;max-height:300px;margin:14px auto 0;border-radius:14px}.cochk{display:flex;gap:12px;align-items:flex-start;margin:16px 0 0;font-size:16px;font-weight:500;line-height:1.45;cursor:pointer}.cochk input{flex:none;width:22px;height:22px;margin:1px 0 0}
.cotag.pro,.cotag.standard{background:#3ddc97;color:#062a1b}.cotag.gold{background:var(--amb,#FFB547);color:#3a2500}
.coring{position:relative;width:132px;height:132px}.coring svg{transform:rotate(-90deg);width:100%;height:100%}.coring circle{fill:none;stroke:rgba(255,255,255,.15);stroke-width:11}.coring .v{stroke:#3ddc97;stroke-linecap:round}.coring b{position:absolute;inset:0;display:grid;place-content:center;grid-auto-flow:column;align-items:baseline;font-size:35px}.coring small{font-size:17px;color:#c8d8ea}
.cono{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:var(--soft);font-weight:800;font-size:17px}.cols.now{border-color:var(--ok)!important;box-shadow:0 0 0 3px var(--mint-s)}.cols.now .cono{background:#0f2a4a;color:#fff}.cols.done .cono{background:#3ddc97;color:#062a1b}
.cosn{list-style:none;display:flex;margin:18px 0 0;padding:0}.cosn li{flex:1;position:relative;text-align:center;font-size:13.5px;font-weight:650;color:var(--mut)}.cosn li+li::before{content:"";position:absolute;right:50%;left:-50%;top:21px;height:3px;background:var(--line)}.cosn li.d+li::before{background:#3ddc97}.cosn span{position:relative;display:grid;place-items:center;width:44px;height:44px;margin:0 auto 7px;border-radius:14px;background:var(--card);border:1.5px solid var(--line)}.cosn .d span{background:#3ddc97;border-color:#3ddc97;color:#062a1b}.cosn .c{color:var(--ink)}.cosn .c span{background:#0f2a4a;border-color:#0f2a4a;color:#fff}.cosn .li{width:21px;height:21px}
.copl{border-radius:18px;overflow:hidden;background:#07131f;margin-bottom:12px;-webkit-user-select:none;user-select:none}.copl .covid{margin:0;border-radius:0}.copl video{object-fit:contain}.coctl{display:flex;align-items:center;gap:6px;padding:8px 10px;color:#fff}html body .coctl button{flex:none;min-width:44px;min-height:44px;margin:0;padding:0 8px;background:none;border:0;color:#fff;font-size:14px;font-weight:700;box-shadow:none}.coctl .li{width:21px;height:21px}.coseek{position:relative;flex:1;height:26px;cursor:pointer}.coseek::before,.coseek i,.coseek u{content:"";position:absolute;left:0;top:10px;height:6px;border-radius:9px;background:rgba(255,255,255,.18)}.coseek::before{right:0}.coseek i{background:rgba(255,255,255,.35)}.coseek u{background:#3ddc97}.cotm{font-size:13.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.copl .cowho{inset:auto;width:auto;height:auto;color:#fff;opacity:.38;font-size:clamp(11px,2.2vw,16px);font-weight:700;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap}.copl .coerr{inset:auto 0 45%;height:auto;color:#fff;text-align:center;margin:0}.copl:fullscreen,.cofull{display:flex;flex-direction:column;border-radius:0;margin:0}.copl:fullscreen .covid,.cofull .covid{flex:1;aspect-ratio:auto}.cofull{position:fixed!important;inset:0;z-index:9999;padding-top:var(--tgtop,0)}@media print{.copl{display:none}}
@media(max-width:820px){.cps{grid-template-columns:1fr}.cp.pro{order:-2}.cp.gold{order:-1}.cogs{grid-template-columns:1fr;padding:26px 18px;gap:26px;border-radius:24px}.cogm .coface{width:104px;height:104px;margin-bottom:14px}.cohero{grid-template-columns:1fr;padding:26px 20px;border-radius:24px;gap:22px}.cohero.one{grid-template-columns:1fr auto}.cohero.one .coart{display:none}.coring{width:98px;height:98px}.coring b{font-size:27px}.cpp b{font-size:32px}}
@media(max-width:620px){.corail{grid-template-columns:1fr;gap:18px}.corail::before{left:32px;right:auto;top:20px;bottom:40px;width:3px;height:auto;background:linear-gradient(#3ddc97,var(--line))}.corail li{display:grid;grid-template-columns:68px 1fr;column-gap:16px;text-align:left}.corail li>span{grid-row:1/3;margin:0}.corail b{align-self:end}.cosale{flex-wrap:wrap}.cosale time{width:100%;padding-left:40px}.cosn li{font-size:12.5px}}
`; document.head.appendChild(css);
})();
