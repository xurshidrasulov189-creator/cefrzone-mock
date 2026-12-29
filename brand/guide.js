/* CEFRprep "never get lost" layer (2026-12-14, Islamov: first-time users must never get lost).
   1. Page hint: the first time a student opens a main page, one short card under the page title says what the page is
      for and what to tap first ("Ko'rsat" scrolls to that button and makes it glow). "Tushunarli" hides it for good.
      Stored per device in mls_gd ({view: 1}). Never inside a test, never on the landing or dashboard.
   2. "Yordam" page (#help): the 3-step path for beginners, where everything is, short answers, contact, and
      "show the page hints again". Linked from the Men sheet ("Yordam") and from every page hint.
   Text is Uzbek/English through T(); icons through LI(). No alert/confirm/prompt. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const I = n => (window.LI ? LI(n) : '');
  const $q = s => document.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const G = () => { try { return JSON.parse(localStorage.getItem('mls_gd') || '{}') || {} } catch (e) { return {} } };
  const S = v => { try { localStorage.setItem('mls_gd', JSON.stringify(v)) } catch (e) { } };
  const ME_ = () => (window.ME ? ME() : null);

  /* [icon, colour, uz, en, target selector (first match), button text uz, en] */
  const H = {
    reading: ['book-open', '#2f6fd6', 'Reading: 5 part, 35 savol, 60 daqiqa. Yangi boʻlsangiz, toʻliq testdan emas, «Siz uchun keyingisi» kartasidagi bitta partdan boshlang (~6 daqiqa). Har bir xato oʻzbekcha tushuntiriladi.',
      'Reading: 5 parts, 35 questions, 60 minutes. If you are new, start with one part from the "Next for you" card (~6 min), not a full test. Every mistake is explained in Uzbek.', '#app .rhero ~ * .pri, #app .pri'],
    listening: ['headphones', '#12a3a3', 'Listening: 6 part, 35 savol. Quloqchin taqing. Audio boshlanishidan oldin savollarni koʻzdan kechiring. Birinchi marta boʻlsa, bitta partdan boshlang.',
      'Listening: 6 parts, 35 questions. Put on headphones and read the questions before the audio starts. First time? Start with one part.', '#app .rhero ~ * .pri, #app .pri'],
    writing: ['pen-line', '#e0702e', 'Writing: 3 topshiriq (Task 1.1, 1.2 va Part 2). Javobni yozing va «Tekshirish»ni bosing: ball va oʻzbekcha feedback olasiz. Avval «Shablonlar»ni koʻrib chiqsangiz oson boʻladi.',
      'Writing: 3 tasks (Task 1.1, 1.2 and Part 2). Write your answer and tap "Check": you get a score and feedback in Uzbek. Looking at the templates first makes it easier.', '#app .rhero ~ * .pri, #app .pri'],
    learn: ['mic', '#8b5cf6', 'Speaking: mavzuni tanlang, savolga ovoz chiqarib javob bering, keyin namuna javob va iboralarni oʻqing. Toʻliq imtihon kabi mashq uchun Speaking mock bor.',
      'Speaking: pick a topic, answer the question out loud, then read the sample answer and phrases. For a full exam-like run there is the Speaking mock.', '#app .pri'],
    words: ['library', '#16a06a', 'Lugʻatim: testlarda uchragan soʻzlar shu yerga yigʻiladi. Har kuni bir necha soʻzni kartalar bilan takrorlang.',
      'My words: words from your tests collect here. Review a few every day with the cards.', '#app .pri'],
    mistakes: ['repeat', '#e5484d', 'Xato daftari: notoʻgʻri javob bergan savollaringiz shu yerda. Ular bir necha kundan keyin qayta soʻraladi, uch marta ketma-ket toʻgʻri javob bersangiz, roʻyxatdan chiqadi.',
      'Mistake book: questions you got wrong are kept here. They come back after a few days; answer right three times in a row and they leave the list.', '#app .pri'],
    score: ['gauge', '#2f6fd6', 'Darajam: taxminiy ballingiz (0–75), daraja xaritasi va kalkulyator bitta sahifada (tepadagi tugmalar). Eng koʻp ball yoʻqotayotgan partni birinchi tuzating.',
      'My level: your estimated score (0–75), level map and calculator on one page (buttons at the top). Fix the part that loses you the most points first.', '#app .sctabs, #app .pri'],
    today: ['zap', '#e0a100', 'Bugungi 20 daqiqa: 3 ta qisqa qadam ketma-ket. Har kuni shu yerga kiring, nimani ishlashni sayt oʻzi tanlaydi.',
      'Today\'s 20 minutes: 3 short steps in a row. Come here every day; the site picks what to do.', '#app .pri'],
    weekly: ['trophy', '#e0a100', 'Hafta mocki: har dushanba bitta Reading va bitta Listening mock hammaga bepul ochiladi. Toʻliq ishlasangiz, reytingda oʻrningizni koʻrasiz.',
      'Mock of the week: every Monday one Reading and one Listening mock open free for everyone. Finish it to see your place in the ranking.', '#app .pri'],
    duel: ['swords', '#e0702e', 'Duel: doʻstingizga havola yuboring, ikkalangiz bir xil partni bir vaqtda ishlaysiz. Koʻproq toʻgʻri javob bergan yutadi.',
      'Duel: send a link to a friend; you both do the same part at the same time. More correct answers wins.', '#app .pri'],
    articles: ['newspaper', '#16a06a', 'Maqolalar: darajangizni tanlang (B1, B2 yoki C1), maqolani oʻqing va oxiridagi mashqlarni bajaring. Soʻzlar roʻyxati oʻzbekcha tarjima bilan.',
      'Articles: choose your level (B1, B2 or C1), read an article and do the exercises at the end. The word list has Uzbek translations.', '#app .pri'],
    grammar: ['book-a', '#8b5cf6', 'Grammatika: har bir dars qisqa qoida va mashqdan iborat. Avval qoidani oʻqing, keyin mashqni bajaring.',
      'Grammar: every lesson is a short rule and an exercise. Read the rule first, then do the exercise.', '#app .pri'],
    shadow: ['audio-lines', '#12a3a3', 'Shadowing: gapni tinglang va darhol ovoz chiqarib takrorlang. Talaffuz va tezlikni oshiradi.',
      'Shadowing: listen to a sentence and repeat it out loud right away. It improves pronunciation and speed.', '#app .pri'],
    hw: ['notebook-pen', '#2f6fd6', 'Uyga vazifa: tepadagi kartada oxirgi dars va nechta vazifa qolgani koʻrinadi. «Davom etish» tugmasi navbatdagi vazifani ochadi. Birinchi marta ustozingiz bergan guruh kodini kiritasiz.',
      'Homework: the top card shows your last lesson and how many tasks are left. “Continue” opens the next task. The first time, type the group code from your teacher.', '#app .krgo, #app .hwgo, #app input, #app .pri']
  };
  const ALIAS = { lpart: null, rpart: null, vocab: 'learn', topic: null };

  function glow(el) {
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.classList.remove('gdglow'); void el.offsetWidth; el.classList.add('gdglow');
    setTimeout(() => el.classList.remove('gdglow'), 2600);
  }
  function target(sel) {
    for (const s of sel.split(',')) { const e = [...document.querySelectorAll(s.trim())].find(x => x.offsetParent && !x.closest('.gdh')); if (e) return e }
    return null;
  }

  let tries = 0, last = '';
  function hint() {
    const v0 = cv(), v = v0 in ALIAS ? ALIAS[v0] : v0;
    if (v0 !== last) { last = v0; tries = 0 }
    if (!v || !H[v] || $q('#gdHint') || $q('.rx') || document.body.classList.contains('inexam')) return;
    const D = G(); if (D[v] || D._off) return;
    const mini = !!D['s_' + v]; /* second visit on: the hint is one collapsed line (tap to open) until "Tushunarli" */
    const h1 = $q('#app h1'); if (!h1) { if (tries++ < 20) setTimeout(hint, 250); return }
    if (window.popGate && !popGate('hint')) return; /* one automatic pop-up per session; the hint waits for a later visit */
    const [ic, col, uz, en, sel] = H[v];
    const anchor = h1.closest('.rhero, .xhd, .dlhero') || h1.closest('.row') || h1;
    const c = document.createElement('div'); c.id = 'gdHint'; c.className = 'gdh' + (mini ? ' mini' : ''); c.style.setProperty('--gc', col); c.setAttribute('role', 'note');
    c.innerHTML = `<span class="gdi">${I(ic)}</span><div class="gdt"><button type="button" class="gdhd" aria-expanded="${!mini}"><b>${T2('What to do here', 'Bu sahifada nima qilasiz')}</b>${I('chevron-right')}</button><div class="gdbody"><p>${T2(en, uz)}</p>
      <div class="gdb"><button type="button" class="sm gdok">${I('check')}${T2('Got it', 'Tushunarli')}</button>${sel ? `<button type="button" class="sm gdshow">${I('hand')}${T2('Show me', 'Koʻrsating')}</button>` : ''}<a href="#" data-go="help" class="gdhelp">${T2('Help', 'Yordam')}</a></div></div></div>
      <button type="button" class="gdx" aria-label="${T2('Close', 'Yopish')}">${I('x')}</button>`;
    if (!mini) { D['s_' + v] = 1; S(D) }
    c.querySelector('.gdhd').onclick = () => { const o = c.classList.toggle('mini'); c.querySelector('.gdhd').setAttribute('aria-expanded', String(!o)) };
    anchor.insertAdjacentElement('afterend', c);
    const nx = c.nextElementSibling, mt = nx ? parseFloat(getComputedStyle(nx).marginTop) || 0 : 0; if (mt < 0) c.style.marginBottom = (16 - mt) + 'px'; // next card is pulled up into the hero
    const done = () => { const d = G(); d[v] = 1; S(d); c.classList.add('out'); setTimeout(() => c.remove(), 260) };
    c.querySelector('.gdok').onclick = done; c.querySelector('.gdx').onclick = done;
    const sh = c.querySelector('.gdshow'); if (sh) sh.onclick = () => { const t = target(sel); done(); if (t) setTimeout(() => glow(t), 280) };
  }

  /* ---------- Yordam page ---------- */
  window.RV = window.RV || {};
  RV.help = function () {
    const me = ME_();
    const steps = [
      ['log-in', T2('Sign up free', 'Bepul roʻyxatdan oʻting'), T2('Phone, name, password · 1 min', 'Telefon, ism, parol · 1 daqiqa'), 'account'],
      ['flag', T2('Take the level test', 'Daraja testini ishlang'), T2('3 short parts · ~20 min · free', '3 ta qisqa part · ~20 daqiqa · bepul'), 'level'],
      ['zap', T2('Do today\'s 20 minutes every day', 'Har kuni «Bugungi 20 daqiqa»'), T2('Old mistakes, your weakest part, new words', 'Eski xatolar, eng zaif part, yangi soʻzlar'), 'today']];
    const where = [
      ['house', T2('Home', 'Bosh'), T2('Your main page: what to do next and your progress.', 'Asosiy sahifangiz: keyingi qadam va natijalaringiz.')],
      ['layers', 'Multilevel', T2('Reading, Listening, Writing and Speaking: the 4 parts of the exam.', 'Reading, Listening, Writing va Speaking: imtihonning 4 qismi.')],
      ['puzzle', T2('Practice', 'Mashq'), T2('Grammar, articles, your level and review.', 'Grammatika, maqolalar, darajangiz va takrorlash.')],
      ['star', 'Premium', T2('More tests, full mocks, daily feedback and your personal plan.', 'Koʻproq test, toʻliq mocklar, har kuni feedback va shaxsiy reja.')],
      ['user', T2('Me', 'Men'), T2('Log in, your profile, plan, theme, sound and this help page.', 'Kirish, profilingiz, reja, rejim, ovoz va shu yordam sahifasi.')]];
    const faq = [
      [T2('Where do I start?', 'Nimadan boshlayman?'), T2('Sign up free, then take the free level test. It shows which parts lose you points; then "Today\'s 20 minutes" leads you every day.', 'Bepul roʻyxatdan oʻting va bepul daraja testini ishlang. U qaysi partlarda ball yoʻqotayotganingizni koʻrsatadi, keyin «Bugungi 20 daqiqa» sizni har kuni olib boradi.')],
      [T2('Do I need to sign up?', 'Roʻyxatdan oʻtish shartmi?'), T2('Yes, and it is free: 1 minute with your phone number or one tap with Telegram. Then every result, mistake and word is saved on every device.', 'Ha, va u bepul: telefon raqam bilan 1 daqiqa yoki Telegram orqali bitta tugma. Keyin har bir natija, xato va soʻz istalgan qurilmada saqlanadi.')],

      [T2('How do I leave a test?', 'Testdan qanday chiqaman?'), T2('Tap ✕ at the top. Your answers are kept for at least an hour, so you can come back and continue.', 'Yuqoridagi ✕ ni bosing. Javoblaringiz kamida 1 soat saqlanadi, qaytib kelib davom ettirishingiz mumkin.')],
      [T2('What is free?', 'Nimalar bepul?'), T2('The level test, the first tests of every part, the weekly mock and a few Writing checks. Premium opens more tests, mocks and daily feedback; Max opens everything.', 'Daraja testi, har bir boʻlimning birinchi testlari, hafta mocki va bir nechta Writing tekshiruvi. Premium koʻproq test, mock va har kunlik feedback beradi; hammasi Max tarifida ochiladi.')],
      [T2('I forgot my password', 'Parolni unutdim'), T2('On the log-in page tap "Forgot your password? Make a new one": the code comes to your Telegram.', 'Kirish sahifasida «Parolni unutdingizmi? Yangilash»ni bosing: kod Telegramingizga keladi.')]];
    app.innerHTML = `<div class="xw gdpage"><div class="xhd"><span class="xhi">${I('circle-help')}</span><div><h1>${T2('Help: how to use CEFRprep', 'Yordam: CEFRprepdan qanday foydalanish')}</h1><p class="note">${T2('Three steps, where everything is, and short answers.', 'Uchta qadam, nima qayerda va qisqa javoblar.')}</p></div></div>
      <h2>${I('list-checks')} ${T2('If you are new: 3 steps', 'Yangi boʻlsangiz: 3 qadam')}</h2>
      <ol class="gdsteps">${steps.map(([ic, b, s, go], k) => `<li><button type="button" data-go="${go}"><span class="n">${k + 1}</span><span class="gdsi">${I(ic)}</span><span><b>${b}</b><small>${s}</small></span>${I('arrow-right')}</button></li>`).join('')}</ol>
      ${window.uxSpot && window.PREP_FIX && PREP_FIX.spot ? `<p><button type="button" class="big" id="gdSpot">${I('hand')} ${T2('Show me every button', 'Hamma tugmani birma-bir koʻrsating')}</button></p>` : ''}
      ${window.uxTour && uxTour() ? `<p>${uxTour(T2('See the whole platform in 1 minute: press and look', 'Platformani 1 daqiqada koʻrish: bosing va koʻring'))}</p>` : ''}
      <h2>${I('map')} ${T2('Where is everything', 'Nima qayerda')}</h2>
      <p class="note" style="margin-top:0">${T2('The bar at the bottom of the screen (on a computer, at the top):', 'Ekranning pastidagi menyu (kompyuterda tepada):')}</p>
      <div class="gdwhere">${where.map(([ic, b, s]) => `<div><span class="gdi">${I(ic)}</span><span><b>${b}</b><small>${s}</small></span></div>`).join('')}</div>
      <h2>${I('circle-help')} ${T2('Short answers', 'Qisqa javoblar')}</h2>
      <div class="gdfaq">${faq.map(([q, a]) => `<details class="card"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
      <div class="card gdmore"><p style="margin:0 0 10px">${T2('Page hints show once on every main page. Want to see them again?', 'Har bir asosiy sahifada bir marta qisqa izoh chiqadi. Yana koʻrmoqchimisiz?')}</p>
        <div class="row"><button type="button" id="gdAgain">${I('rotate-ccw')}${T2('Show the hints again', 'Izohlarni qayta koʻrsatish')}</button><a class="btn" href="https://t.me/xurshidvdv" target="_blank" rel="noopener">${I('send')}Telegram @xurshidvdv</a><a class="btn" href="tel:+998908367977">${I('smartphone')}+998 90 836 79 77</a></div>
        <p class="note" style="margin:10px 0 0">${T2('About the exam itself (parts, scores, tips):', 'Imtihonning oʻzi haqida (partlar, ballar, maslahatlar):')} <a href="qollanma/">${T2('exam guide', 'imtihon qoʻllanmasi')}</a> · <a href="#" data-go="sanalar">${T2('2027 exam dates', '2027 imtihon sanalari')}</a></p></div>
      ${me ? '' : `<button class="pri big" data-go="level" style="margin-top:16px">${I('circle-play')}${T2('Start with step 1', '1-qadamdan boshlash')}</button>`}</div>`;
    const sp = $q('#gdSpot'); if (sp) sp.onclick = () => window.uxSpot && uxSpot();
    const a = $q('#gdAgain'); if (a) a.onclick = () => { S({}); a.innerHTML = `${I('check')}${T2('Done: hints will show again', 'Tayyor: izohlar yana chiqadi')}`; a.disabled = true };
  };

  /* Men sheet: "Yordam" item at the end */
  function sheetItem() {
    const th = $q('#psheet #shTheme'); if (!th || $q('#shHelp')) return; // the theme switch lives only in the Men sheet
    th.parentElement.insertAdjacentHTML('beforeend', `<button class="shi" id="shHelp" type="button" data-go="help" style="--c:#16a06a"><span class="dic">${I('circle-help')}</span><span><b>${T2('Help', 'Yordam')}</b><small>${T2('How to use the site, step by step', 'Saytdan qanday foydalanish, qadamma-qadam')}</small></span></button>`);
  }

  const st = document.createElement('style');
  st.textContent = `
.gdh{position:relative;display:flex;gap:12px;align-items:flex-start;margin:12px 0 16px;padding:14px 40px 14px 14px;border-radius:18px;background:color-mix(in srgb,var(--gc) 9%,var(--card));border:1px solid color-mix(in srgb,var(--gc) 35%,transparent);animation:gdin .35s cubic-bezier(.2,.8,.2,1);color:var(--ink)}
.gdh.out{opacity:0;transform:translateY(-6px);transition:opacity .25s,transform .25s}
@keyframes gdin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.gdh .gdi{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--gc);color:#fff}.gdh .gdi svg{width:21px;height:21px}
.gdh .gdt{min-width:0;flex:1}.gdh b{font-size:15px}.gdh p{margin:4px 0 10px;font-size:15px;line-height:1.5}
.gdb{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.gdh .gdb button,.gdh .gdb button.sm{min-height:44px;padding:0 14px;border-radius:99px;display:inline-flex;align-items:center;gap:6px;font-size:14px;box-shadow:none}.gdb svg{width:17px;height:17px}
.gdh .gdhd{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;min-height:44px;color:var(--ink)}.gdh .gdhd svg{width:16px;height:16px;color:var(--mut);transition:transform .2s;transform:rotate(90deg)}
.gdh.mini{padding:8px 40px 8px 10px;align-items:center;margin:10px 0 14px}.gdh.mini .gdbody{display:none}.gdh.mini .gdi{width:30px;height:30px;border-radius:9px}.gdh.mini .gdi svg{width:17px;height:17px}.gdh.mini .gdhd{min-height:44px}.gdh.mini .gdhd svg{transform:none}
.gdh .gdhd:focus-visible{outline:2px solid var(--acc);outline-offset:2px;border-radius:6px}
.gdb .gdhelp{font-size:14px;margin-left:4px;display:inline-flex;align-items:center;min-height:44px;padding:0 8px}
.gdh .gdx{position:absolute;top:4px;right:4px;width:44px;height:44px;min-height:0;padding:0;border-radius:50%;background:transparent;border:0;color:var(--mut);font-size:15px}
.gdglow{position:relative;z-index:2;animation:gdg 1.2s ease-in-out 2;border-radius:14px}
@keyframes gdg{0%,100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}50%{box-shadow:0 0 0 6px rgba(61,220,151,.55),0 0 26px 6px rgba(61,220,151,.45)}}
.gdpage h2{display:flex;align-items:center;gap:8px;margin:24px 0 10px;font-size:20px}.gdpage h2 svg{width:20px;height:20px}
.gdsteps{list-style:none;margin:0;padding:0;display:grid;gap:10px}.gdsteps button{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:16px;min-height:64px}
.gdsteps .n{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:#3ddc97;color:#04140d}
.gdsteps .gdsi svg{width:22px;height:22px}.gdsteps span:not(.n):not(.gdsi){flex:1;display:flex;flex-direction:column;min-width:0}.gdsteps small{color:var(--mut);font-size:13.5px}.gdsteps button>svg:last-child{flex:none;width:18px;height:18px;color:var(--mut)}
.gdwhere{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.gdwhere{grid-template-columns:1fr}}
.gdwhere>div{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:16px;background:var(--card);border:1px solid var(--line)}.gdwhere .gdi{flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--soft)}.gdwhere .gdi svg{width:19px;height:19px}
.gdwhere span:last-child{display:flex;flex-direction:column}.gdwhere small{color:var(--mut);font-size:13.5px;line-height:1.45}
.gdfaq{display:grid;gap:8px}.gdfaq details{padding:12px 14px}.gdfaq summary{cursor:pointer;font-weight:700}.gdfaq p{margin:8px 0 0;line-height:1.55}
.gdmore{margin-top:18px;padding:16px}.gdmore .row{gap:8px;flex-wrap:wrap}.gdmore .btn,.gdmore button{display:inline-flex;align-items:center;gap:6px;min-height:42px}.gdmore svg{width:17px;height:17px}
@media(prefers-reduced-motion:reduce){.gdh,.gdglow{animation:none}}`;
  document.head.appendChild(st);

  function boot() {
    let q = 0; const later = () => { if (!q) q = setTimeout(() => { q = 0; hint() }, 200) };
    const a = document.getElementById('app'); if (a) new MutationObserver(later).observe(a, { childList: true });
    new MutationObserver(() => { if ($q('#psheet.open') && !$q('#shHelp')) sheetItem() }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    if (/^#help$/.test(location.hash)) setTimeout(() => window.go && go('help'), 300);
    setTimeout(hint, 600);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();

/* ---------- free sign-up before using the site (2026-12-14, Islamov: guests must sign up for free before tests and sections) ----------
   2026-12-20 (Islamov): guests may also SEE the Reading / Listening / Writing / Speaking test lists; opening a part, test or topic asks for sign-up.
   Guests keep: landing (with its 15-second Speaking demo), the four test lists, sign-up/log-in, the 5 onboarding questions, Help, News, Premium prices, centre offer, certificate check.
   Any other page → the sign-up page with a short "free, 1 minute" card; after sign-up the student lands on exactly what they tapped
   (view + id kept in mls_gateNext for 1 hour; stDone() calls go(afterLogin) without the id, so go() puts the id back). */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const I = n => (window.LI ? LI(n) : '');
  const GATED = new Set(['rpart', 'rtest', 'rres', 'lpart', 'ltest', 'lres', 'wtask', 'wtest', 'wres', 'whist', 'wtpl', 'wdrill', 'wbuild',
    'sanalar', 'p10', 'topic', 'vocab', 'pmock', 'coach', 'leaders', 'friends', 'squad', 'chat', 'voice', 'plan', 'cards', 'month', 'goal', 'words', 'mistakes', 'today', 'level', 'map', 'score', 'darajam', 'calc', 'predict',
    'shadow', 'duel', 'weekly', 'articles', 'article', 'grammar', 'gram', 'hw', 'hwb', 'hwl', 'hwp', 'hws', 'hwsc', 'hwwr', 'hwsh', 'hwv', 'hwart', 'hwpx', 'hwfilm', 'hwrd', 'hwls', 'hwgr', 'certs', 'yutuqlar', 'lstrat', 'chk', 'wpath', 'kanal', 'intro', 'first', 'botul']);
  if (!window.AICHAT_SOON) GATED.add('aichat'); /* while it is only a "coming soon" page a guest may read it */
  GATED.add('coursepay'); /* the plans themselves are open to guests (view 'course') */
  const NAME = { course: 'Online course', aichat: T2('AI assistant', 'AI yordamchi'), reading: 'Reading', listening: 'Listening', writing: 'Writing', learn: 'Speaking', coach: 'Speaking coach', friends: T2('Friends', 'Doʻstlar'), squad: 'Squad', chat: 'Chat', voice: T2('Speaking together', 'Birga Speaking'), pmock: 'Speaking mock', duel: T2('Duel', 'Duel'),
    weekly: T2('Mock of the week', 'Hafta mocki'), level: T2('Level test', 'Daraja testi'), articles: T2('Articles', 'Maqolalar'), grammar: T2('Grammar', 'Grammatika'),
    words: T2('My words', 'Lugʻatim'), today: T2('Today\'s 20 minutes', 'Bugungi 20 daqiqa'), plan: T2('My plan', 'Mening rejam'), demo: 'Speaking demo', hw: T2('Homework', 'Uyga vazifa'),
    p10: T2('The last 10 days', 'Oxirgi 10 kun'), sanalar: T2('2027 exam dates', '2027 imtihon sanalari'), darajam: T2('My level', 'Darajam'), leaders: T2('Leaderboard', 'Reyting'), cards: T2('Word cards', 'Soʻz kartalari'), goal: T2('My goal', 'Maqsadim'), month: T2('Monthly plan', 'Oylik reja'), certs: T2('My certificates', 'Sertifikatlarim'), yutuqlar: T2('Achievements', 'Yutuqlar'),
    shadow: 'Shadowing', chk: T2('2-week check', '2 haftalik tekshiruv'), mistakes: T2('Mistake book', 'Xato daftari'), wpath: T2('Word path', 'Soʻz yoʻli'), lstrat: T2('Listening tips', 'Listening maslahatlari'), first: T2('First exercise', 'Birinchi mashq'), intro: T2('Intro video', 'Tanishuv videosi'), kanal: T2('Channel', 'Kanal'), botul: T2('Connect the bot', 'Botni ulash') };
  const fam = v => /^r(part|test|res)$/.test(v) ? 'reading' : /^l(part|test|res)$/.test(v) ? 'listening' : /^w(task|test|res|hist|tpl|drill|build)$/.test(v) ? 'writing' : /^(topic|vocab)$/.test(v) ? 'learn' : /^(gram)$/.test(v) ? 'grammar' : /^(article)$/.test(v) ? 'articles' : /^hw/.test(v) ? 'hw' : /^(map|score|calc|predict)$/.test(v) ? 'darajam' : v;
  const st = { get(k) { try { return JSON.parse(localStorage.getItem('mls_' + k)) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } }, del(k) { try { localStorage.removeItem('mls_' + k) } catch (e) { } } };
  window.prepGate = function (view, id) {
    const me = window.ME && ME();
    if (me || (window.isT && isT()) || (window.isU && isU() && window.hwPvOn && hwPvOn())) { /* a teacher looks at a lesson with a student's eyes */
      const g = st.get('gateNext'); // back to exactly what they tapped, once
      if (g && g.v === view && id === undefined && Date.now() - g.at < 36e5) { st.del('gateNext'); return { id: g.id } }
      return false;
    }
    if (!GATED.has(view)) { if (view !== 'account') try { sessionStorage.removeItem('mls_gate_for') } catch (e) { } return false }
    /* a guest who starts the level test signs up first and then sees the level-test intro, never a running Listening part */
    const R = st.get('route'); if (/^[rl]test$/.test(view) && R && R.k === 'level') { view = 'level'; id = undefined }
    st.set('gateNext', { v: view, id: id === undefined ? undefined : id, at: Date.now() }); st.set('afterLogin', view);
    try { sessionStorage.setItem('mls_gate_for', fam(view)) } catch (e) { }
    if (window.prepEv) try { prepEv('gate_' + fam(view)) } catch (e) { }
    go('account');
    return true;
  };
  /* the card on top of the sign-up page */
  function card() {
    let f = null; try { f = sessionStorage.getItem('mls_gate_for') } catch (e) { }
    const app = document.getElementById('app');
    if (!f || (window.ME && ME()) || (window.__curView && __curView() !== 'account') || !app || document.getElementById('gtCard')) return;
    const n = NAME[f] || T2('this section', 'bu boʻlim');
    const c = document.createElement('div'); c.id = 'gtCard'; c.className = 'gtc';
    /* this phone was signed in before (the key was refused or he logged out): "log in again", not "sign up" */
    let was = null; try { was = localStorage.getItem('mls_prevme') } catch (e) { }
    if (was) { c.innerHTML = `<span class="gti">${I('log-in')}</span><div><b>${T2(`Log in again to open ${n}`, `${n} uchun qayta kiring`)}</b><p>${T2('Use the same phone number and password: your results are safe.', 'Oʻsha telefon raqam va parol bilan kiring: natijalaringiz saqlangan.')}</p></div>`; app.prepend(c); return }
    c.innerHTML = `<span class="gti">${I('gift')}</span><div><b>${T2(`Sign up free to open ${n}`, `${n} uchun bepul roʻyxatdan oʻting`)}</b>
      <p>${T2('Takes 1 minute, no card needed. Your results, mistakes and words are saved, and you go straight back to what you tapped.', '1 daqiqa, karta kerak emas. Natijalaringiz, xatolaringiz va soʻzlaringiz saqlanadi, keyin bosgan joyingizga darhol qaytasiz.')}</p>
      <small><span>${I('check')}${T2('Every section starts free', 'Barcha boʻlimlar bepul boshlanadi')}</span><span>${I('check')}${T2('Uzbek explanations', 'Oʻzbekcha izohlar')}</span><span>${I('check')}${T2('Telegram reminders', 'Telegram eslatmalar')}</span></small></div>`;
    app.prepend(c);
  }
  const watch = () => { const a = document.getElementById('app'); if (!a) return setTimeout(watch, 300); new MutationObserver(() => card()).observe(a, { childList: true }); card() };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', watch) : watch();
  const css = document.createElement('style');
  css.textContent = `.gtc{display:flex;gap:12px;align-items:flex-start;max-width:560px;margin:0 auto 14px;padding:14px 16px;border-radius:18px;background:color-mix(in srgb,#3ddc97 10%,var(--card));border:1.5px solid color-mix(in srgb,#3ddc97 55%,transparent);color:var(--ink)}
.gtc .gti{flex:none;width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:#3ddc97;color:#04140d}.gtc .gti svg{width:22px;height:22px}
.gtc b{font-size:16.5px;line-height:1.35}.gtc p{margin:4px 0 6px;font-size:14.5px;line-height:1.5;color:var(--mut)}.gtc small{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;font-size:13px;font-weight:600}.gtc small span{display:inline-flex;gap:4px;align-items:center}.gtc small svg{width:14px;height:14px;color:var(--mint-d)}`;
  document.head.appendChild(css);
})();
