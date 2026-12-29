/* CEFRprep growth funnel (2026-12-12), prep site only.
   1. Right after sign-up (2026-12-22, Islamov: "first a result, then the rest"): a plain sign-up opens the FIRST PRACTICE at once
      (#first = Reading Test 1 Part 1, 6 gaps, ~5 min, an ordinary free part, not a level test) and shows the score. A student who
      tapped something before signing up goes to that instead. The intro video and the channel page (mls_obv) come later: the
      first time the student goes to the home page (window.prepHome is wrapped below).
   2. Level test result as a shareable picture (1080×1350 PNG with level, score, QR code to the site ?src=share).
   3. "Premiumda nimalar bor?" card when a free student has finished / used up the free part of a skill
      (Reading, Listening: every free test done; Writing: free checks used up; Speaking: every part of the free topics).
   4. Names for the ?src= tags in the admin Statistika (window.SRC_TAGS).
   Loaded after grow.js. Uses main-script globals at call time only (store, go, T, esc, app, ME, RV, RD, LS, WR …). */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const G = (k, d) => store.get(k, d), S = (k, v) => store.set(k, v);
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5); // Tashkent day number
  const SITE_URL = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const prem = () => { try { return !!(typeof pmIsPrem === 'function' && pmIsPrem()) } catch (e) { return false } };

  /* ---------- 0. switches (2026-12-25) ----------
     Three changes for the places where students were lost. 0 = that one is off and the old behaviour is back
     (then bump funnel.js?v= in index.html).
     bot   = after the first practice: one page "connect the bot" instead of the intro video + channel (those come on the next day)
     split = the first practice in two halves: 3 gaps + score, then 3 more
     mist  = after a result: a free exercise on these mistakes instead of the Premium offer
     grow  = after a second full mock: "before and now" (brand/ux.js growCard)
     plan  = Premium page: the button of the plan that fits the exam date, before the three plans (brand/boost.js pmExamBox)
     tg    = Telegram log-in in the browser: the number is shown first, then Telegram opens (brand/boost.js)
     hero  = a guest's first screen carries question 1 of the 1-minute exercise (brand/ux.js uxHero, brand/prep.js landing); the copy
             drawn before the scripts is in index.html (var HQ there: set it to 0 too)
     acc   = sign-up page: the student's own goal and result on top, Telegram named as the quickest way, links for old accounts only
             under "Kirish" (reading/reading.js rdLogin, brand/boost.js, brand/grow.js mvLink)
     tour  = the tap-through demo #tur for guests; path = 7 first steps for a new student (home card + page bar) (brand/tour.js)
     focus = a guest's first screen has one thing to do: no Premium button in the hero, no bottom menu until they scroll
     spot  = the spotlight tour: one lit button at a time on the first visit and on a new student's first home page (brand/spot.js)
     auto1 = 1 opens the first practice (Reading Test 1, 3 gaps) by itself right after sign-up; 0 since 2026-12-26 (Islamov)
     link  = the closable "connect the bot" card on the home page of a student whose Telegram is not
             connected (botCard); 0 = the old bot page (#botul) at the next visit to the home page
     cont  = the unfinished test travels with the account (brand/prep.js contSave) */
  window.PREP_FIX = { bot: 1, split: 1, mist: 1, grow: 1, plan: 1, tg: 1, hero: 1, acc: 1, link: 1, cont: 1, tour: 1, path: 1, focus: 1, spot: 1, auto1: 0 };
  const FX = k => !!(window.PREP_FIX && PREP_FIX[k]);

  /* ---------- 4. source tag names for the Statistika page ---------- */
  window.SRC_TAGS = () => ({
    mini_test: T('Mini test on a guide page', 'Qoʻllanmadagi mini test'),
    kanal: T('Telegram channel', 'Telegram kanal'), tgapp: T('Telegram Mini App', 'Telegram Mini App'), crm: T('CRM message in the bot', 'CRM xabari (bot)'), botmenu: T('Bot menu button (Mini App)', 'Bot menyusi (Mini App)'),
    bot: T('Bot reminders', 'Bot eslatmalari'), nudge: T('Bot: first-test reminder', 'Bot: birinchi test eslatmasi'), renew: T('Bot: Premium renewal reminder', 'Bot: Premium uzaytirish eslatmasi'), guruh: T('Group bot (homework)', 'Guruh boti (uyga vazifa)'),
    ertalab: T('Bot: morning message', 'Bot: ertalabki eslatma'), kech: T('Bot: evening message', 'Bot: kechki eslatma'), hafta: T('Bot: weekly result', 'Bot: haftalik natija'),
    push: T('Push notification', 'Push xabar'), share: T('Shared level result', 'Ulashilgan natija rasmi'), insta: 'Instagram', instagram: 'Instagram', taklif: T('Invited by a friend', 'Doʻst taklifi'), shohruhbek: 'Shohruhbek sales', ota: T('Message for parents', 'Ota-onaga xabar'), duel: T('Duel link', 'Duel havolasi'), reels: 'Reels', seo: T('SEO pages', 'SEO sahifalar'),
    target_01: 'Target reklama 1', target_02: 'Target reklama 2', target_03: 'Target reklama 3', target_04: 'Target reklama 4', target_05: 'Target reklama 5', target_06: 'Target reklama 6',
    qollanma: T('Guide pages', 'Qoʻllanma sahifalari'), tgpay: T('Telegram → payment', 'Telegram → toʻlov'), '?': T('Unknown (before tracking)', 'Nomaʼlum (kuzatuvdan oldin)')
  });

  /* tiny event log in the same visits table (view names start with "f_"), so the admin can count them */
  const ev = name => { if (window.prepTrack) prepTrack('f_' + name) };

  window.prepEv = ev; /* ux.js, guide.js and grow.js call prepEv(); it was never defined before 2026-12-23, so those events were lost */

  /* ---------- 1. after sign-up → first practice ---------- */
  const oDone = window.stDone;
  if (typeof oDone === 'function') {
    window.stDone = function (r, pw, isNew) {
      try {
        const nx = G('afterLogin', null);
        /* first day = the day of sign-up: the news window and other automatic things wait until tomorrow (brand/prep.js firstDay) */
        if (isNew) try { localStorage.setItem('mls_first_at', Date.now()) } catch (e) { }
        if (isNew) S('yolnew', Date.now()); /* the first steps and the spotlight (brand/tour.js, brand/spot.js) are only for accounts opened here */
        /* the XP promised on the result of the 1-minute exercise (brand/ux.js quick) */
        const qk = isNew && window.uxQk ? uxQk() : null;
        if (qk && window.prepGame && prepGame.get()) { uxQkPaid(); prepGame.add(qk.xp, '', true) }
        /* since 2026-12-21 only when the student asked for the level test (e.g. a "Daraja testi" button); a plain sign-up goes home */
        if (isNew && !G('lvl', null) && nx === 'level') { S('lvlFirst', Date.now()); ev('signup_lvl') }
        if (isNew && nx !== 'rprem') { /* a student on the way to payment goes straight to payment, with no extra pages (2026-12-22) */
          /* quiet onboarding (2026-12-16): no automatic pop-ups between sign-up and the first result (brand/prep.js prepQuiet) */
          if (window.prepObStart) prepObStart();
          if (!nx || nx === 'home') S('afterLogin', FX('auto1') ? 'first' : 'home'); /* 2026-12-26, Islamov: no test opens by itself; home + the guided tour (brand/spot.js) */
          for (const k of ['botul', 'botc', 'obvN', 'obv2']) try { localStorage.removeItem('mls_' + k) } catch (e) { } /* another student signed up on this phone before */
          S('obv', Date.now());
        }
      } catch (e) { }
      return oDone.apply(this, arguments);
    };
  }

  /* ---------- 1b. the first practice (#first) ---------- */
  const F1 = '1:part:1';
  RV.first = function () {
    if (!ME() || (G('rdbest', {}) || {})[F1]) return go('home');
    S('first1', Date.now()); if (window.prepObStart) prepObStart();
    ev('first_start'); return go('rtest', '1|part|1');
  };
  window.firstExercise = () => go('first'); /* for links from the bot */
  /* reading.js asks: is this test the first practice? (it was opened through #first and has no result yet) */
  window.prepFirstOn = (n, mode, part) => !!(n === 1 && mode === 'part' && part === 1 && G('first1', 0) && !(G('rdbest', {}) || {})[F1]);
  window.prepFirstHint = E => E && E.half === 2 ? midCard(E) : E && E.half === 1 ? `<div class="fnf1">${I('sparkles')}<span><b>${T('Your first practice: 3 gaps, about 2 minutes', 'Birinchi mashqingiz: 3 ta boʻshliq, taxminan 2 daqiqa')}</b><small>${T('Write one word from the text in each gap. The answer is usually in the sentence before it. Then tap "Check".', 'Har bir boʻshliqqa matndan bitta soʻz yozing. Javob odatda undan oldingi gapda. Keyin «Tekshirish»ni bosing.')}</small></span></div>` : `<div class="fnf1">${I('sparkles')}<span><b>${T('Your first practice: 6 gaps, about 5 minutes', 'Birinchi mashqingiz: 6 ta boʻshliq, taxminan 5 daqiqa')}</b><small>${T('Write one word from the text in each gap. The answer is usually in the sentence before it. Then tap "Finish" to see your score.', 'Har bir boʻshliqqa matndan bitta soʻz yozing. Javob odatda undan oldingi gapda. Keyin «Yakunlash»ni bosing, ballingiz chiqadi.')}</small></span></div>`;
  /* two halves (PREP_FIX.split): reading.js keeps E.half (1 = the first 3 gaps, 2 = these are checked, 3 more are open).
     The attempt is still sent once, as the whole part of 6 questions. Leaving after the first half keeps the answers on the
     device: the home page and the bot's "first practice" link open the second half. */
  window.prepFirstHalf = (cur, qs) => {
    if (!FX('split')) return 0;
    if (cur && cur.half === 2) return 2;
    return cur && qs.slice(3).some(q => String(cur.ans[q] || '').trim()) ? 0 : 1; /* started before this change: all 6 at once */
  };
  window.prepFirstMid = () => ev('mid_seen');
  function midCard(E) {
    const n = [1, 2, 3].filter(q => rdOk(E.t, q, E.ans[q])).length;
    return `<div class="fnf1 fnmid" role="status">${I(n ? 'circle-check' : 'flag')}<span><b>${T(`${n} of 3 right`, `3 tadan ${n} tasi toʻgʻri`)}${n === 3 ? T(', great!', ', zoʻr!') : ''}</b><small>${n === 3 ? '' : T('Tap the lamp next to an answer to see why. ', 'Javob yonidagi chiroqchani bossangiz, sababi chiqadi. ')}${T('Three more gaps are left, about 2 minutes. Shall we go on?', 'Yana 3 ta boʻshliq qoldi, taxminan 2 daqiqa. Davom etamizmi?')}</small>
      <span class="fnmb"><button type="button" class="pri" id="fnMidGo">${T('Yes, 3 more', 'Ha, yana 3 tasi')} ${I('arrow-right')}</button><button type="button" id="fnMidNo">${T('Later', 'Keyinroq')}</button></span></span></div>`;
  }
  window.prepFirstMidBind = x => {
    const a = x.querySelector('#fnMidGo'), b = x.querySelector('#fnMidNo'); if (!a) return;
    a.onclick = () => { ev('mid_go'); rdFocus(4) };
    b.onclick = () => { ev('mid_later'); rdClose(); go('home') };
  };
  /* the line on top of the first result (brand/ux.js afterResult): one main button, to the home page (video and channel on the way) */
  window.prepFirstBanner = E => {
    if (G('first1', 0)) { try { localStorage.removeItem('mls_first1') } catch (e) { } ev('first_done') }
    const r = E.tot ? E.score / E.tot : 0;
    const b = r >= .8 ? T('A great start:', 'Zoʻr boshladingiz:') : r >= .5 ? T('A good start:', 'Yaxshi boshladingiz:') : T('Your first result:', 'Birinchi natijangiz:');
    const x = r === 1 ? T('Every answer is right. The next parts are a little harder.', 'Hamma javob toʻgʻri. Keyingi partlar biroz qiyinroq.') : T('Tap a mistake below to see why, in simple words.', 'Pastdagi xatoni bosing, sababi oʻzbekcha tushuntiriladi.');
    const go1 = `<button class="pri" data-go="home">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>`;
    const rv = q$('#rdRev'); if (rv) { rv.classList.remove('pri'); rv.closest('.row').insertAdjacentHTML('beforeend', go1.replace('"pri"', '"pri big"')) }
    return `<div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${b} ${E.score}/${E.tot}</b><small>${x}</small></span>${go1}</div>`;
  };
  /* the intro video, then the channel page: once, the first time a new student goes home (after the first practice, or after
     leaving it). mls_obv = time of the sign-up; dropped after 3 days. */
  const oHome = window.prepHome;
  if (typeof oHome === 'function') window.prepHome = function () {
    const o2 = G('obv2', null);
    if (o2 && ME() && DAY() > o2.d) { try { localStorage.removeItem('mls_obv2'); } catch (e) { } S('obvN', 9); S('obv', o2.at) }
    const at = G('obv', 0);
    if (at && ME()) {
      /* the bot page: again at the next visit to the home page if it was left without a choice (reload, menu), at most 2 times;
         mls_obvN 9 = the next day has come: the intro video and the channel page */
      const k = G('obvN', 0);
      if (FX('bot') && !FX('link') && !G('botul', null) && k < 2 && Date.now() - at < 3 * 864e5) { S('obvN', k + 1); return go('botul') }
      try { localStorage.removeItem('mls_obv') } catch (e) { }
      if (FX('bot') && (k || FX('link')) && k < 9) { S('obv2', { at, d: DAY() }); return oHome.apply(this, arguments) } /* the intro video and the channel page wait until the next day */
      const ch = !G('chan', null) && !(FX('link') && G('tgok', '') === ME().sid) /* the bot itself asks for the channel */, vi = !G('intro', null);
      if (Date.now() - at < 3 * 864e5 && (ch || vi)) {
        if (ch) S('chanNext', 'home');
        if (vi) S('introNext', ch ? 'kanal' : 'home');
        return go(vi ? 'intro' : 'kanal');
      }
    }
    return oHome.apply(this, arguments);
  };

  /* ---------- 4b. connect the bot (PREP_FIX.bot / link) ----------
     2026-12-26, Islamov: no page after sign-up any more (it sent the student to Telegram and back). Instead a plain card on the
     home page, which can be closed: hidden 3 days, then 7, then 14. It never blocks anything.
     Telegram's rule: a bot may write only after the student agrees inside Telegram. In the mini app that is one tap
     (requestWriteAccess, brand/deep.js prepTgLink); from a browser it is t.me/<bot>?start=s_<code> and "Start", no other way.
     #botul = the help page behind the card's small link: QR for a computer, copy the link, browser reminders. */
  const tgAsk = () => { const m = ME(); return m && m.sid && m.pin ? Promise.race([rpc('student_tg', { p_sid: m.sid, p_pin: m.pin }), new Promise(r => setTimeout(() => r(null), 7000))]).catch(() => null) : Promise.resolve(null) };
  RV.botul = async function () {
    if (!ME()) return go('home');
    const mini = !!(window.prepTgMini && prepTgMini()), here = () => cv() === 'botul' && !done;
    let done = false, busyB = false, away = false;
    const end = s => { if (done) return; done = true; off(); S('botul', { s, at: Date.now() }); ev('bot_' + s);
      if (cv() !== 'botul') return;
      try { const h = history.state; if (h && h.cpv === 'botul') history.replaceState({ cpv: 'home', id: null }, '', location.pathname + location.search) } catch (e) { } /* the Back button must not return here */
      go('home') };
    const onVis = () => { if (document.visibilityState === 'visible' && away && here()) setTimeout(check, 700) };
    const off = () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); window.removeEventListener('pageshow', onVis) };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('focus', onVis); window.addEventListener('pageshow', onVis);
    if (window.onRoute) window.onRoute(v => { if (v !== 'botul') off() });
    app.innerHTML = skel(2);
    const t = await tgAsk(); if (!here()) return;
    if (!t || !t.bot || (!t.linked && !t.code)) return end('skip');
    if (t.linked && (!mini || prepTgWrites())) { store.set('tgok', ME().sid); return end('had') }
    const url = 'https://t.me/' + encodeURIComponent(t.bot) + '?start=s_' + encodeURIComponent(t.code || ''), n = window.uxTodayWrong ? uxTodayWrong() : 0;
    ev('bot_seen');
    const desk = !mini && matchMedia('(min-width:760px) and (pointer:fine)').matches, push = !mini && window.gwPushCan && gwPushCan();
    app.innerHTML = `<div class="uob fnch"><div class="card" style="padding:22px 20px;text-align:center">
      <span class="fnchi">${I('send')}</span>
      <h1 style="margin:12px 0 6px;font-size:clamp(23px,5.8vw,29px)">${T('The bot reminds you where you stopped', 'Bot toʻxtagan joyingizni eslatadi')}</h1>
      <p class="sub" style="margin:0 0 14px">${n ? T(`You have ${n} mistakes to fix. `, `Tuzatadigan ${n} ta xatongiz bor. `) : ''}${T('One short task in the morning and one in the evening, with a button that opens it.', 'Ertalab va kechqurun bittadan qisqa vazifa keladi, tugmasi mashqni oʻzi ochadi.')}</p>
      ${mini ? `<button type="button" class="pri big ugo" id="btGo">${I('send')}${T('Connect the bot', 'Botni ulash')}</button>` : `<a class="btn pri big ugo" id="btGo" href="${esc(url)}" target="_blank" rel="noopener">${I('send')}${T('Connect the bot', 'Botni ulash')}</a>`}
      <p class="note" id="btMsg" role="status" style="margin:12px 0 0">${mini ? T(`Your Telegram is connected to the account “${esc(ME().name || '')}”, and the account opens here without a password.`, `Telegramingiz «${esc(ME().name || '')}» akkauntiga ulanadi va akkaunt shu yerda parolsiz ochiladi.`) : T(`1. Tap "Start" in the bot.<br>2. Join the channel.<br>3. Come back here.<br>Use only your own Telegram: it opens the account “${esc(ME().name || '')}” without a password.`, `1. Botda «Start»ni bosing.<br>2. Kanalga obuna boʻling.<br>3. Shu yerga qayting.<br>Faqat oʻz Telegramingizdan kiring: u «${esc(ME().name || '')}» akkauntini parolsiz ochadi.`)}</p>
      <p class="note" style="margin:10px 0 0"><a href="#" id="btNo" class="fnlt" aria-expanded="false"${FX('link') ? ' hidden style="display:none"' : ''}>${T('No Telegram, or it does not open', 'Telegramim yoʻq yoki ochilmayapti')}</a><a href="#" id="btLater" class="fnlt">${T('Later', 'Keyinroq')}</a></p>
      <div id="btHelp" class="fnhp"${FX('link') ? '' : ' hidden'}>
        ${desk ? `<div id="btQr" class="fnqr"></div><p class="note" style="margin:8px 0 12px">${T('Point your phone camera at the code: the bot opens in Telegram on the phone.', 'Telefon kamerasini shu kodga tuting: bot telefoningizdagi Telegramda ochiladi.')}</p>` : ''}
        ${mini ? '' : `<p class="note" style="margin:0 0 6px"><b>${T('Do not give this link to anyone: it opens your account.', 'Bu havolani hech kimga bermang: u akkauntingizni ochadi.')}</b> ${T('Send it to yourself in Telegram and tap it there.', 'Telegramda oʻzingizga yuborib, oʻsha yerda bosing.')}</p><button type="button" class="ugo" id="btCopy" style="margin-bottom:12px">${I('copy')}${T('Copy the bot link', 'Bot havolasini nusxalash')}</button>`}
        ${push ? `<button type="button" class="ugo" id="btPush">${I('bell')}${T('No Telegram: remind me in the browser', 'Telegram yoʻq: brauzer eslatsin')}</button>` : ''}
        <button type="button" class="ugo" id="btSkip">${T('Go on without Telegram', 'Telegramsiz davom etish')}</button>
        <p class="note" style="margin:8px 0 0">${T('Your account stays yours. You can connect any time on the Account page.', 'Akkauntingiz oʻzingizda qoladi. Istalgan vaqtda Akkaunt sahifasida ulaysiz.')}</p></div></div></div>`;
    const msg = x => { const m = q$('#btMsg'); if (m) { m.textContent = x; m.classList.add('fnbm') } };
    async function check() {
      if (!here() || busyB) return; busyB = true;
      const r = await tgAsk(); busyB = false; if (!here()) return;
      if (r && r.linked) { store.set('tgok', ME().sid); return end('ok') }
      msg(T('Not connected yet. Tap the button again and press "Start" in Telegram.', 'Hali ulanmadi. Tugmani yana bosing va Telegramda «Start»ni bosing.'));
    }
    q$('#btGo').onclick = async () => {
      ev('bot_tap');
      if (!mini) { away = true; return } /* the link opens Telegram; onVis checks on return */
      if (busyB) return; busyB = true; const r = await prepTgLink(); busyB = false; if (!here()) return;
      if (r === 'ok') { store.set('tgok', ME().sid); return end('ok') }
      msg(r === 'no' ? T('Messages are not allowed, so the bot cannot write. You can try again.', 'Xabarga ruxsat berilmadi, shuning uchun bot yoza olmaydi. Yana urinib koʻrishingiz mumkin.')
        : r === 'other' ? T('Could not connect. This Telegram may already be connected to another account: check the Account page.', 'Ulanmadi. Bu Telegram boshqa akkauntga ulangan boʻlishi mumkin: Akkaunt sahifasida tekshiring.')
          : T('Could not connect. Check your internet and try again.', 'Ulanmadi. Internetni tekshirib, yana urinib koʻring.'));
    };
    const drawQr = () => { const Q = q$('#btQr'); if (Q && !Q.firstChild && window.loadQR) loadQR().then(() => { if (Q.isConnected && typeof qrSvg === 'function') { Q.innerHTML = qrSvg(url, 190); away = true } }).catch(() => { }); };
    if (FX('link')) drawQr();
    q$('#btNo').onclick = e => {
      e.preventDefault(); const h = q$('#btHelp'), on = h.hidden; h.hidden = !on; e.currentTarget.setAttribute('aria-expanded', String(on)); if (!on) return; ev('bot_help');
      drawQr();
      h.scrollIntoView({ block: 'nearest' });
    };
    const cp = q$('#btCopy'); if (cp) cp.onclick = async () => { away = true; try { await navigator.clipboard.writeText(url); msg(T('Copied. Paste it in Telegram and tap it.', 'Nusxalandi. Telegramga joylab, ustiga bosing.')) } catch (e) { window.rdCopyDlg && rdCopyDlg(url, T('Copy the link:', 'Havolani nusxalang:')) } };
    const ps = q$('#btPush'); if (ps) ps.onclick = async () => { await gwPushOn(ps); if (G('push', 0) && here()) { ev('bot_push'); end('later') } };
    q$('#btSkip').onclick = () => { if (window.prepTgAsked) prepTgAsked(); end('later') };
    q$('#btLater').onclick = e => { e.preventDefault(); if (window.prepTgAsked) prepTgAsked(); end('later') };
  };

  /* the card on the home page */
  let bcT = null, bcAway = false, bcBusy = false; /* bcT = {sid, at, r}: the last answer of student_tg */
  const bcHide = () => { const c = G('botc', null); return !!c && Date.now() - (+c.at || 0) < [3, 7, 14][Math.min(2, Math.max(0, (+c.n || 1) - 1))] * 864e5 };
  async function botCard(fresh) {
    if (!FX('link') || !ME() || !ME().sid || cv() !== 'home' || G('tgok', '') === ME().sid || bcHide()) return;
    const sid = ME().sid;
    /* the mini app: Telegram's script comes last, and only with it the button connects in one tap */
    const inM = /tgWebApp/.test(location.hash) || /tgWebApp/.test(sessionStorage.getItem('mls_tgh') || '');
    for (let i = 0; i < 20 && inM && !(window.Telegram && Telegram.WebApp && Telegram.WebApp.initData); i++) await new Promise(r => setTimeout(r, 300));
    if (!ME() || ME().sid !== sid) return;
    if (fresh || !bcT || bcT.sid !== sid || Date.now() - bcT.at > 10 * 6e4) { const r = await tgAsk(); if (r) bcT = { sid, at: Date.now(), r } }
    if (!bcT || !ME() || ME().sid !== sid || bcT.sid !== sid || cv() !== 'home') return;
    const t = bcT.r, old = q$('#pdBot'), slot = q$('#pdSlot');
    if (t.linked) { bcT = null; bcAway = false; store.set('tgok', sid); if (old) bcOk(old); return }
    if (old || !slot || !t.bot || !t.code) return;
    const mini = !!(window.prepTgMini && prepTgMini()), url = 'https://t.me/' + encodeURIComponent(t.bot) + '?start=s_' + encodeURIComponent(t.code), nm = esc(ME().name || '');
    const c = document.createElement('div'); c.className = 'card bcard'; c.id = 'pdBot';
    c.innerHTML = `<button type="button" class="bcx" id="bcX" aria-label="${T('Close', 'Yopish')}">${I('x')}</button><span class="fnchi">${I('send')}</span>
      <div class="bct"><b>${T('Connect the bot to use the platform fully', 'Platformadan toʻliq foydalanish uchun botga ulaning')}</b>
      <p>${T('One short practice in the morning and one in the evening, and a reminder where you stopped.', 'Ertalab va kechqurun bittadan qisqa mashq keladi, toʻxtagan joyingizni eslatadi.')}</p></div>
      ${mini ? `<button type="button" id="bcGo">${I('check')}${T('I agree, connect', 'Roziman, ulash')}</button>` : `<a class="btn" id="bcGo" href="${esc(url)}" target="_blank" rel="noopener">${I('send')}${T('Connect', 'Botga ulash')}</a>`}
      <small id="bcMsg" role="status">${mini ? T(`This Telegram will open the account “${nm}” without a password.`, `Shu Telegram «${nm}» akkauntini parolsiz ochadi.`) : T(`Telegram opens: tap "Start". Use only your own Telegram: it opens the account “${nm}” without a password.`, `Telegram ochiladi, «Start»ni bosing. Faqat oʻz Telegramingizdan: u «${nm}» akkauntini parolsiz ochadi.`) + ` <a href="#" data-go="botul">${T('Does it not open?', 'Ochilmayaptimi?')}</a>`}</small>`;
    slot.before(c);
    try { if (!sessionStorage.getItem('mls_bcs')) { sessionStorage.setItem('mls_bcs', '1'); ev('bot_seen') } } catch (e) { }
    c.querySelector('#bcX').onclick = () => { S('botc', { n: (+(G('botc', null) || {}).n || 0) + 1, at: Date.now() }); if (window.prepTgAsked) prepTgAsked(); ev('bot_later'); c.remove() };
    c.querySelector('#bcGo').onclick = async () => {
      ev('bot_tap'); if (!mini) { bcAway = true; return }
      if (bcBusy) return; bcBusy = true; const m0 = c.querySelector('#bcMsg'); m0.textContent = T('Connecting…', 'Ulanmoqda…');
      const r = await Promise.race([prepTgLink(), new Promise(x => setTimeout(() => x('slow'), 30000))]); bcBusy = false;
      if (!ME() || ME().sid !== sid) return;
      if (r === 'ok') { bcT = null; store.set('tgok', sid); const now = q$('#pdBot'); return now && bcOk(now) } /* the page may have been drawn again meanwhile */
      const m = q$('#bcMsg'); if (m) m.textContent = r === 'no' ? T('Messages are not allowed, so the bot cannot write. You can try again.', 'Xabarga ruxsat berilmadi, shuning uchun bot yoza olmaydi. Yana urinib koʻrishingiz mumkin.')
        : r === 'other' ? T('This Telegram may already be connected to another account: check the Account page.', 'Bu Telegram boshqa akkauntga ulangan boʻlishi mumkin: Akkaunt sahifasida tekshiring.')
          : T('Could not connect. Check your internet and try again.', 'Ulanmadi. Internetni tekshirib, yana urinib koʻring.');
    };
  }
  function bcOk(c) { ev('bot_ok'); c.classList.add('ok'); c.innerHTML = `<span class="fnchi">${I('check')}</span><div class="bct"><b>${T('The bot is connected', 'Bot ulandi')}</b><p>${T('The first practice comes to your Telegram.', 'Birinchi mashq Telegramingizga keladi.')}</p></div>` }
  let bcAt = 0; /* asked at every return until it is connected, not more than once in 2 s */
  const bcBack = () => { if (bcAway && document.visibilityState === 'visible' && cv() === 'home' && Date.now() - bcAt > 2000) { bcAt = Date.now(); setTimeout(() => botCard(true).catch(() => { }), 700) } };
  document.addEventListener('visibilitychange', bcBack); window.addEventListener('focus', bcBack);
  const oExtra = window.prepExtra;
  window.prepExtra = function (where) { if (oExtra) oExtra.apply(this, arguments); if (where === 'dashboard') setTimeout(() => botCard().catch(() => { }), 0) };
  { const st = document.createElement('style'); st.textContent = `.bcard{position:relative;display:grid;grid-template-columns:auto 1fr auto;gap:6px 14px;align-items:center;padding:16px 48px 16px 18px;margin:14px 0 16px}
.bcard .fnchi{margin:0;width:44px;height:44px;border-radius:13px}.bcard .fnchi svg{width:22px;height:22px}.bcard b{font-size:16px;line-height:1.3}.bcard p{margin:3px 0 0;font-size:14px;color:var(--mut)}
.bcard small{grid-column:2/-1;font-size:12.5px;color:var(--mut);line-height:1.45}.bcard small a{white-space:nowrap}.bcard #bcGo{min-height:44px;white-space:nowrap}
.bcx{position:absolute;top:4px;right:4px;width:44px;height:44px;padding:0;border:0;background:none;color:var(--mut);display:grid;place-items:center;box-shadow:none}
@media(max-width:640px){.bcard{grid-template-columns:auto 1fr;padding:16px}.bcard .bct{padding-right:30px}.bcard #bcGo{grid-column:1/-1;margin-top:6px;justify-content:center}.bcard small{grid-column:1/-1}}`; document.head.appendChild(st) }

  /* ---------- 5. after sign-up: join the Telegram channel (one page, not a pop-up) ----------
     One tap opens the channel (inside the Telegram mini app with openTelegramLink, so the app stays open). When the student
     comes back to the page (visibilitychange / focus) the platform goes on by itself to where they were going (mls_chanNext,
     default home). "Keyinroq" skips; the step is shown once (mls_chan = joined | later | member).
     Check: only inside the mini app (Telegram's signed initData) the student bot answers {chan} with getChatMember;
     the bot must be an admin of the channel. Phone + password students in a browser cannot be checked: their tap counts.
     If the bot is not redeployed yet or cannot see the channel, the tap counts too (never blocks a student). */
  const q$ = x => app.querySelector(x);
  const CH_URL = 'https://t.me/+pITbZC_aIQ0zOTQy'; /* private channel since 2026-12-29: only the invite link opens it */
  const tgw = () => window.Telegram && Telegram.WebApp;
  const initData = () => { try { return (tgw() && tgw().initData) || '' } catch (e) { return '' } };
  async function chMember() { /* true / false / null (unknown) */
    const d = initData(); if (!d || !window.gwFnPost) return null;
    try { const r = await gwFnPost({ chan: d }); return typeof r.member === 'boolean' ? r.member : null } catch (e) { return null }
  }
  function chGo(state) {
    try { sessionStorage.removeItem('mls_chanAway') } catch (e) { }
    S('chan', { s: state, at: Date.now() }); ev('chan_' + state);
    const nx = G('chanNext', 'home') || 'home'; try { localStorage.removeItem('mls_chanNext') } catch (e) { }
    go(nx === 'kanal' ? 'home' : nx);
  }
  RV.kanal = async function () {
    if (!ME()) return go('home');
    const me = ME(), first = String(me.name || '').trim().split(/\s+/)[0] || '';
    let away = false, done = false;
    const draw = (miss) => {
      if (cv() !== 'kanal') return;
      app.innerHTML = `<div class="uob fnch"><div class="card" style="padding:22px 20px;text-align:center">
        <span class="fnchi">${I('send')}</span>
        <h1 style="margin:12px 0 6px;font-size:clamp(24px,6vw,30px)">${miss ? T('We could not see you in the channel yet', 'Hali kanalda koʻrinmayapsiz') : T('Last step: join our Telegram channel', 'Oxirgi qadam: Telegram kanalimizga qoʻshiling')}</h1>
        <p class="sub" style="margin:0 0 6px">${first ? esc(first) + ', ' : ''}${T('every day: useful words, exam tips, short tests and news about the platform.', 'kanalda har kuni foydali soʻzlar, imtihon maslahatlari, qisqa testlar va platforma yangiliklari.')}</p>
        <p class="note" style="margin:0 0 16px">${T('Tap "Join", then come back here: we continue automatically.', '«Qoʻshilish»ni bosing, keyin shu yerga qayting: davom etish oʻzi boshlanadi.')}</p>
        <button type="button" class="pri big ugo" id="chJoin">${I('send')}${T('Join the channel', 'Kanalga qoʻshilish')}</button>
        <button class="big ugo" id="chDone" style="margin-top:10px${away || miss ? '' : ';display:none'}">${I('check')}${T('I joined, continue', 'Qoʻshildim, davom etish')}</button>
        <p class="note" style="margin:14px 0 0"><a href="#" id="chLater">${T('Later', 'Keyinroq')}</a></p></div></div>`;
      q$('#chJoin').onclick = () => {
        away = true; ev('chan_tap'); try { sessionStorage.setItem('mls_chanAway', String(Date.now())) } catch (x) { }
        const w = tgw(); let ok = false;
        if (w && initData() && w.openTelegramLink) try { w.openTelegramLink(CH_URL); ok = true } catch (x) { }
        if (!ok && !window.open(CH_URL, '_blank')) location.href = CH_URL; /* a blocked pop-up: same tab (the student comes back with Back) */
        setTimeout(() => { const b = q$('#chDone'); if (b) b.style.display = '' }, 1200);
      };
      q$('#chDone').onclick = () => back(true);
      q$('#chLater').onclick = e => { e.preventDefault(); done = true; chGo('later') };
    };
    /* back from Telegram: check once (mini app only), then go on */
    const back = async (force) => {
      if (done || cv() !== 'kanal' || (!away && !force)) return;
      const m = await chMember();
      if (m === false && !force) return draw(true);
      done = true; chGo(m === true ? 'member' : 'joined');
    };
    const onVis = () => { if (document.visibilityState === 'visible' && away) setTimeout(() => back(false), 500) };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('focus', onVis); window.addEventListener('pageshow', onVis);
    const off = () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); window.removeEventListener('pageshow', onVis) };
    if (window.onRoute) window.onRoute(v => { if (v !== 'kanal') off() });
    /* the page was reloaded after the student left for Telegram (Instagram's browser, a blocked pop-up): go on */
    let wasAway = false; try { wasAway = Date.now() - (+sessionStorage.getItem('mls_chanAway') || 0) < 30 * 6e4 } catch (e) { }
    if (wasAway) { away = true; draw(false); return back(true) }
    draw(false);
    /* already in the channel (mini app check): skip the step */
    const m0 = await chMember(); if (m0 === true && !done && cv() === 'kanal') { done = true; off(); chGo('member') }
  };
  /* ---------- 6. after sign-up: the intro video (media/intro.mp4, 540×960, 1.8 MB) ----------
     Starts muted on its own (browsers block sound without a tap) with a big "Ovozni yoqish" button; one tap = from the start
     with sound. From 23 s (the "Hurmatli oʻquvchi" part) the student's own name shows on top; at the end a card with the
     name and "Davom etish" (auto after 4 s). "Oʻtkazib yuborish" any time. Shown once (mls_intro); then mls_introNext. */
  function inGo(state) {
    S('intro', { s: state, at: Date.now() }); ev('intro_' + state);
    const nx = G('introNext', 'home') || 'home'; try { localStorage.removeItem('mls_introNext') } catch (e) { }
    go(nx === 'intro' ? 'home' : nx);
  }
  RV.intro = async function () {
    if (!ME()) return go('home');
    const nm = String(ME().name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    let left = false;
    /* slow or metered internet: the 1.8 MB video loads only when the student taps it (the poster is shown) */
    const cn = navigator.connection || {}, slow = !!cn.saveData || /2g|3g/.test(cn.effectiveType || '');
    app.innerHTML = `<div class="fnin"><div class="fninv"><video id="inV" src="media/intro.mp4" poster="media/intro.jpg" playsinline webkit-playsinline preload="${slow ? 'none' : 'auto'}" muted></video>
      ${nm ? `<div class="fninn" id="inN" hidden>${esc(nm)}</div>` : ''}
      <button type="button" class="fninsnd" id="inSnd">${I(slow ? 'circle-play' : 'volume-x')}${slow ? T('Watch the video', 'Videoni koʻrish') : T('Turn on sound', 'Ovozni yoqish')}</button>
      <div class="fninend" id="inEnd" hidden><b>${nm ? esc(nm) + ',' : T('Dear student,', 'Hurmatli oʻquvchi,')}</b><span>${T('good luck with your Multilevel preparation! We believe in you.', 'Multilevelga tayyorlanishda omad! Biz sizga ishonamiz.')}</span><button type="button" class="pri big" id="inGo">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button></div></div>
      <p class="fninsk"><a href="#" id="inSkip">${T('Skip', 'Oʻtkazib yuborish')}</a></p></div>`;
    const v = q$('#inV'), snd = q$('#inSnd'), N = q$('#inN'), E = q$('#inEnd');
    const stop = () => { left = true; try { v.pause() } catch (e) { } };
    if (window.onRoute) window.onRoute(x => { if (x !== 'intro') stop() });
    const soundOn = () => { v.muted = false; v.currentTime = 0; v.play().catch(() => { }); snd.hidden = true; ev('intro_sound') };
    snd.onclick = soundOn;
    v.onclick = () => { if (v.muted) soundOn(); else if (v.paused) v.play().catch(() => { }); else v.pause() };
    v.ontimeupdate = () => { if (N) N.hidden = v.currentTime < 23.3 };
    v.onended = () => { if (left) return; E.hidden = false; snd.hidden = true; setTimeout(() => { if (!left && cv() === 'intro') { left = true; inGo('done') } }, 4000) };
    q$('#inGo').onclick = () => { left = true; inGo('done') };
    q$('#inSkip').onclick = e => { e.preventDefault(); stop(); inGo('skip') };
    if (!slow) v.play().catch(() => { }); /* muted autoplay; if even that is blocked the poster + sound button stay */
  };
  const chSt = document.createElement('style');
  chSt.textContent = `.fnhp{margin-top:6px;padding-top:14px;border-top:1px solid var(--line)}.fnhp .ugo{min-height:48px;margin-top:8px}.fnqr{width:190px;height:190px;margin:0 auto;padding:10px;background:#fff;border-radius:14px;box-sizing:content-box}.fnmb{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.fnmb button{min-height:44px}.fnmb .pri svg{color:inherit;width:18px;height:18px;margin:0}.rgoff{display:inline-block;width:92px;margin:0 3px;border-bottom:2px dashed var(--mut);vertical-align:baseline}.rx .rx-nav button.rx-fin.rxlt,html[data-pt=dark] .rx .rx-nav button.rx-fin.rxlt{background:var(--card)!important;color:var(--ink)!important;border:1.5px solid var(--line)!important;box-shadow:none!important}.fnlt{display:inline-block;min-height:44px;padding:10px 14px;margin:0 4px}.fnch .note.fnbm{color:var(--ink);font-weight:600}a.btn.ugo{display:flex;justify-content:center;align-items:center;gap:8px;box-sizing:border-box;text-decoration:none}.fnf1{display:flex;gap:10px;align-items:flex-start;margin:0 0 14px;padding:12px 14px;border-radius:14px;border:1.5px solid var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--card));line-height:1.4}.fnf1 svg{flex:none;width:22px;height:22px;margin-top:1px;color:var(--mint-d,#0b7a4f)}.fnf1 b{display:block;font-size:16px}.fnf1 small{display:block;margin-top:2px;font-size:14px;color:var(--mut)}.fnin{max-width:420px;margin:0 auto}.fninv{position:relative;border-radius:22px;overflow:hidden;background:#0b1626;aspect-ratio:9/16;width:min(100%,calc((100vh - 222px - var(--tgtop,0px) - var(--tg-safe-area-inset-bottom,0px))*.5625));margin:0 auto}.fninv video{width:100%;height:100%;object-fit:cover;display:block}.fninsnd{position:absolute;right:12px;top:12px;z-index:2;opacity:1!important;display:flex;gap:8px;align-items:center;min-height:44px;padding:10px 16px;border-radius:99px;border:0;background:rgba(255,255,255,.94)!important;color:#0f2a4a!important;font-weight:800;font-size:16px;box-shadow:0 8px 24px rgba(0,0,0,.3)}.fninsnd svg{width:20px;height:20px}.fninn{position:absolute;z-index:2;left:50%;top:11%;transform:translateX(-50%);max-width:90%;padding:8px 16px;border-radius:99px;background:#3ddc97;color:#0f2a4a;font-weight:800;font-size:clamp(16px,4.6vw,20px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 6px 18px rgba(0,0,0,.3);animation:fninp .5s ease}@keyframes fninp{from{opacity:0;transform:translate(-50%,-8px)}}.fninend{position:absolute;inset:auto 0 0 0;padding:22px 18px 20px;display:grid;gap:8px;text-align:center;color:#fff;background:linear-gradient(transparent,rgba(8,18,32,.92) 30%)}.fninend b{font-size:22px}.fninend span{font-size:16px;line-height:1.4}.fninend .pri{margin-top:6px;width:100%}.fninsk{text-align:center;margin:12px 0 0}.fninsk a{display:inline-block;min-height:44px;padding:10px 14px}[hidden].fninsnd,.fninn[hidden],.fninend[hidden]{display:none}@media(prefers-reduced-motion:reduce){.fninn{animation:none}}.fnch .fnchi{width:64px;height:64px;border-radius:20px;display:inline-grid;place-items:center;background:#2aabee;color:#fff;font-size:30px}.fnch .fnchi svg{width:32px;height:32px}`;
  document.head.appendChild(chSt);

  /* ---------- 2. level page: welcome card for new students + share the result ---------- */
  /* RV.level ("Daraja testi") is owned by brand/ux.js; this file loads later and wraps it once, on purpose. */
  const oLevel = RV.level;
  if (typeof oLevel === 'function' && !oLevel.__fn) {
    RV.level = async function () {
      const r = await oLevel.apply(this, arguments);
      try { levelExtras() } catch (e) { console.warn('funnel', e) }
      return r;
    };
    RV.level.__fn = 1;
  }
  function levelExtras() {
    if (cv() !== 'level') return;
    const lv = G('lvl', null), R = G('route', null), on = R && R.k === 'level';
    const w = app.querySelector('.uw'); if (!w) return;
    const fresh = Date.now() - (G('lvlFirst', 0) || 0) < 864e5;
    if (lv && lv.at && G('lvlEv', 0) !== lv.at) { S('lvlEv', lv.at); ev('lvl_done') } /* Statistika → payment funnel: "level test finished" */
    /* the "account ready" line and the "later" link are part of the level-test intro itself (brand/ux.js, 2026-12-16: no 🎉 card) */
    if (!lv && !on && fresh && ME()) ev('lvl_welcome');
    if (lv && !on && !app.querySelector('#fnShare')) {
      /* below the main "Rejamni koʻrish" button, as a secondary (outline) action: the result screen has ONE main button */
      const c = document.createElement('div'); c.className = 'card fnsh';
      c.innerHTML = `<div><b>${T('Share your result', 'Natijangizni ulashing')}</b><p class="note" style="margin:4px 0 0">${T('A picture with your level and score: send it to friends or post it in your story.', 'Darajangiz va ballingiz yozilgan rasm: doʻstlaringizga yuboring yoki storyga qoʻying.')}</p></div>
        <button id="fnShare">${I('image')}${T('Make the picture', 'Rasmni olish')}</button>`;
      const d = w.querySelector('.ulvd') || w.querySelector('#lvPlan'), card = w.querySelector('.card'); w.insertBefore(c, d ? d.nextSibling : card ? card.nextSibling : null);
      c.querySelector('#fnShare').onclick = () => shareLevel(lv);
    }
  }

  function wrapText(x, s, X, Y, maxW, lh) { const words = String(s).split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { x.fillText(line, X, Y); line = wd; Y += lh } else line = t } x.fillText(line, X, Y); return Y }
  async function levelPNG(lv) {
    if (window.loadQR) await window.loadQR().catch(() => { }); /* qr.js loads on demand (index.html, 2026-12-16) */
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const F = (w, s) => `${w} ${s}px Inter, "Segoe UI", Roboto, Arial, sans-serif`;
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0f2a4a'); g.addColorStop(1, '#0b4a5a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = .08; x.fillStyle = '#3ddc97'; x.beginPath(); x.arc(W - 80, 140, 330, 0, 7); x.fill(); x.beginPath(); x.arc(60, H - 120, 260, 0, 7); x.fill(); x.globalAlpha = 1;
    try { const im = new Image(); im.src = 'brand/icon-192.png'; await im.decode(); x.drawImage(im, 80, 76, 84, 84) } catch (e) { }
    x.fillStyle = '#fff'; x.font = F(800, 46); x.fillText('CEFRprep', 184, 132);
    x.fillStyle = '#9fb3c8'; x.font = F(600, 34); x.fillText(T('Multilevel level test', 'Multilevel daraja testi'), 80, 270);
    const me = ME(), nm = me && me.name ? String(me.name).split(' ')[0] : '';
    x.fillStyle = '#fff'; x.font = F(800, 58); wrapText(x, nm ? T(`${nm}'s level`, `${nm}ning darajasi`) : T('My level', 'Mening darajam'), 80, 350, W - 160, 66);
    const col = { C1: '#a78bfa', B2: '#60a5fa', B1: '#3ddc97' }[lv.lv] || '#f5b700';
    x.fillStyle = col; x.font = F(900, 260); x.fillText(String(lv.lv).replace(/^below B1$|^B1 dan past$/, 'A2'), 72, 640);
    x.fillStyle = '#fff'; x.font = F(800, 96); x.fillText(`${lv.v}`, 80, 790); const sw = x.measureText(`${lv.v}`).width;
    x.fillStyle = '#9fb3c8'; x.font = F(700, 48); x.fillText(T(' / 75 points', ' / 75 ball'), 80 + sw, 790);
    /* bar with B1 / B2 / C1 marks */
    const bx = 80, by = 850, bw = W - 160, bh = 26; x.fillStyle = 'rgba(255,255,255,.15)'; x.beginPath(); x.roundRect(bx, by, bw, bh, 13); x.fill();
    x.fillStyle = col; x.beginPath(); x.roundRect(bx, by, Math.max(26, bw * lv.v / 75), bh, 13); x.fill();
    x.font = F(700, 28); x.fillStyle = '#cfe0f0'; for (const [v, l] of [[38, 'B1'], [51, 'B2'], [65, 'C1']]) { const px = bx + bw * v / 75; x.fillRect(px - 1, by - 8, 3, bh + 16); x.fillText(l, px - 18, by + bh + 46) }
    x.fillStyle = '#cfe0f0'; x.font = F(500, 30); x.fillText(T(`${lv.c} of ${lv.n} correct · Listening + Reading · estimate`, `${lv.n} tadan ${lv.c} tasi toʻgʻri · Listening + Reading · taxmin`), 80, 990);
    /* QR + call to action */
    const url = SITE_URL() + '?src=share';
    try { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), cs = Math.floor(210 / n), qs = cs * n, qx = W - 80 - qs - 24, qy = H - 80 - qs - 24;
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(qx, qy, qs + 48, qs + 48, 18); x.fill(); x.fillStyle = '#0f2a4a'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(qx + 24 + k * cs, qy + 24 + r * cs, cs, cs) } catch (e) { }
    x.fillStyle = '#3ddc97'; x.font = F(800, 44); wrapText(x, T('What is your level? Find out free in 20 minutes', 'Sizning darajangiz qanday? 20 daqiqada bepul bilib oling'), 80, H - 230, 640, 54);
    x.fillStyle = '#9fb3c8'; x.font = F(600, 28); x.fillText(location.host + location.pathname.replace(/\/$/, ''), 80, H - 90);
    return new Promise(res => c.toBlob(b => res({ blob: b, url: c.toDataURL('image/png') }), 'image/png'));
  }
  async function shareLevel(lv) {
    const btn = app.querySelector('#fnShare'); if (btn) btn.disabled = true;
    let P; try { P = await levelPNG(lv) } catch (e) { if (btn) btn.disabled = false; return alertBox(window.errMsg ? errMsg(e) : e.message) }
    if (btn) btn.disabled = false;
    ev('share_img');
    const text = T(`My Multilevel level: ${lv.lv}, ${lv.v}/75 (estimate). Check yours free: `, `Mening Multilevel darajam: ${lv.lv}, ${lv.v}/75 (taxminiy). Siz ham bepul tekshirib koʻring: `) + SITE_URL() + '?src=share';
    const file = new File([P.blob], 'cefrprep-daraja.png', { type: 'image/png' });
    const tgw = window.Telegram && window.Telegram.WebApp;
    if (!tgw && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); ev('share_ok'); return } catch (e) { if (e && e.name === 'AbortError') return } }
    /* fallback (and Telegram Mini App): show the picture, save it, or share the link in Telegram */
    const o = document.createElement('div'); o.className = 'fnov';
    const tgLink = 'https://t.me/share/url?url=' + encodeURIComponent(SITE_URL() + '?src=share') + '&text=' + encodeURIComponent(text.replace(/\s*https?:\S+$/, ''));
    o.innerHTML = `<div class="card fnbox"><button class="fnx" aria-label="${T('Close', 'Yopish')}">${I('x')}</button>
      <img src="${P.url}" alt="${esc(T('Level result picture', 'Daraja natijasi rasmi'))}">
      <p class="note" style="margin:8px 0 10px">${tgw ? T('Press and hold the picture to save it, then send it to friends.', 'Rasmni bosib turing va saqlang, keyin doʻstlaringizga yuboring.') : T('Save the picture, then send it or post it in your story.', 'Rasmni saqlang, keyin yuboring yoki storyga qoʻying.')}</p>
      <div class="row" style="gap:8px;justify-content:center"><a class="btn pri" href="${P.url}" download="cefrprep-daraja.png">${I('download')}${T('Save the picture', 'Rasmni saqlash')}</a><button id="fnTg">${I('send')}${T('Share in Telegram', 'Telegramda ulashish')}</button></div></div>`;
    document.body.appendChild(o);
    const close = prepBox(o.querySelector('.fnbox'), T('Level result picture', 'Daraja natijasi rasmi'), () => o.remove());
    o.onclick = e => { if (e.target === o) close() }; o.querySelector('.fnx').onclick = close;
    o.querySelector('#fnTg').onclick = () => { ev('share_tg'); try { if (tgw && tgw.openTelegramLink) return tgw.openTelegramLink(tgLink) } catch (e) { } window.open(tgLink, '_blank') };
  }

  /* ---------- 3. "Premiumda nimalar bor?" when the free part of a skill is finished ---------- */
  const SK = { r: 'Reading', l: 'Listening', w: 'Writing', s: 'Speaking' };
  const VIEW = { reading: 'r', rtest: 'r', rpart: 'r', listening: 'l', ltest: 'l', lpart: 'l', lres: 'l', writing: 'w', wtask: 'w', wres: 'w', whist: 'w', wtest: 'w', learn: 's', topic: 's' };
  function testDone(s, n) {
    const best = s === 'r' ? rdBest : lsBest, parts = s === 'r' ? 5 : 6;
    if (best(n, 'mock')) return true;
    for (let p = 1; p <= parts; p++) if (!best(n, 'part', p)) return false;
    return true;
  }
  async function finished(s) {
    if (prem()) return null;
    try {
      if (s === 'r' || s === 'l') {
        if (typeof RD === 'undefined' || !RD.cfg) return null;
        const free = s === 'r' ? rdFree() : lsFree(), all = s === 'r' ? RD.n : (typeof LS !== 'undefined' && LS.n);
        if (!free || !all) return null;
        for (let n = 1; n <= free; n++) if (!testDone(s, n)) return null;
        return { free, more: all - free };
      }
      if (s === 'w') {
        if (typeof WR === 'undefined' || !WR.me || WR.me.left > 0) return null;
        return { free: wrFreeN(), more: (WR.tests && WR.tests.length || 70) - 3 };
      }
      if (s === 's') {
        const BANK = await bank().catch(() => null);
        if (!BANK || !BANK.topics || typeof partDone !== 'function') return null;
        const F = typeof pmFreeN === 'function' ? pmFreeN() : 5, T5 = BANK.topics.slice(0, F); if (!T5.length) return null;
        for (const t of T5) for (const p of ['p11', 'p2', 'p3']) if (!partDone(t.id, p)) return null;
        return { free: F, more: Math.max(0, BANK.topics.length - F) };
      }
    } catch (e) { }
    return null;
  }
  function busy(s) {
    /* never on top of a running test or task screen (Writing task, Reading/Listening test, exam) */
    if (document.body.classList.contains('inexam') || document.body.classList.contains('rdx-on') || [...document.querySelectorAll('.rx, #app textarea')].some(x => x.getClientRects().length)) return true;
    try {
      if (s === 'r') return RD.E && !RD.E.rev;
      if (s === 'l') return typeof LS !== 'undefined' && LS.E && !LS.E.rev;
      if (s === 'w') return WR.E && !WR.R;
    } catch (e) { }
    return false;
  }
  function body(s, f) {
    const more = f.more > 0 ? f.more : '';
    if (s === 'w') return T(`You have used your ${f.free} free Writing checks. With Premium you get marks, mistakes in Uzbek and a better version every day, and more Writing tests open.`, `${f.free} ta bepul Writing tekshiruvingizni ishlatdingiz. Premium bilan har kuni ball, oʻzbekcha xatolar va yaxshilangan variant olasiz, koʻproq Writing testi ochiladi.`);
    if (s === 's') return T(`You have practised every part of the ${f.free} free Speaking topics. Premium opens more topics, feedback on your answers and full Speaking mocks.`, `${f.free} ta bepul Speaking mavzusining hamma partini ishladingiz. Premium bilan koʻproq mavzu, javoblaringizga feedback va toʻliq Speaking mocklar ochiladi.`);
    return T(`You have finished all ${f.free} free ${SK[s]} tests. Premium opens more ${SK[s]} tests with Uzbek explanations for every mistake.`, `${f.free} ta bepul ${SK[s]} testining hammasini ishladingiz. Premium bilan koʻproq ${SK[s]} testi, har bir xatoga oʻzbekcha izoh bilan ochiladi.`);
  }
  const waiting = () => { try { return !!(RD.me && RD.me.pay && RD.me.pay.status === 'new') } catch (e) { return false } };
  function offer(s, f) {
    if (document.querySelector('.fnpm') || waiting()) return; /* the receipt is already sent: nothing to sell */
    const o = document.createElement('div'); o.className = 'fnpm'; o.setAttribute('role', 'region'); o.setAttribute('aria-label', 'Premium');
    o.innerHTML = `<button class="fnx" aria-label="${T('Close', 'Yopish')}">${I('x')}</button><div class="fnpmi">${I('flag')}</div>
      <b>${T(`Free ${SK[s]} done!`, `Bepul ${SK[s]} tugadi!`)}</b><p>${body(s, f)}</p>
      <a href="#premium" class="fnpmgo" data-pmall="1">${I('crown')} ${T('What is in Premium?', 'Premiumda nimalar bor?')} ${I('arrow-right')}</a>`;
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    const close = () => { o.classList.remove('on'); setTimeout(() => o.remove(), 250) };
    o.querySelector('.fnx').onclick = () => { ev('pm_' + s + '_x'); close() };
    o.querySelector('.fnpmgo').onclick = e => { e.preventDefault(); e.stopPropagation(); ev('pm_' + s + '_go'); close(); go('premium') };
    ev('pm_' + s);
  }
  /* the offer belongs to the page it was shown on: drop it when the student moves on (e.g. starts the test) */
  if (window.onRoute) window.onRoute(() => { const o = document.querySelector('.fnpm'); if (o) o.remove() });
  let tmr = 0;
  async function check() {
    const v = cv(), s = VIEW[v]; if (!s || busy(s)) return;
    if (typeof ME === 'function' && !ME()) return;
    const k0 = 'pmx_' + s; if (Date.now() - (G(k0, 0) || 0) < 3 * 864e5) return;
    const f = await finished(s); if (!f || cv() !== v || busy(s)) return;
    const k = 'pmx_' + s, last = G(k, 0) || 0;
    if (Date.now() - last < 3 * 864e5) return;   /* first time it happens, then at most every 3 days */
    S(k, Date.now()); setTimeout(() => { if (cv() === v && !busy(s) && (!window.popGate || popGate('sell'))) offer(s, f); else S(k, last) }, 900);
  }
  function watch() { const a = document.getElementById('app'); if (!a) return; new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(check, 700) }).observe(a, { childList: true, subtree: true }) }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();

  const st = document.createElement('style');
  st.textContent = `.fnsh{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:16px 18px;margin-top:14px}.fnsh>div{flex:1;min-width:220px}
.fnov{position:fixed;inset:0;z-index:80;background:var(--scrim);display:grid;place-items:center;padding:16px;overflow:auto}
.fnbox{position:relative;max-width:420px;width:100%;text-align:center;padding:16px}.fnbox img{width:100%;border-radius:12px;display:block;-webkit-touch-callout:default}
.fnx{position:absolute;top:6px;right:6px;min-height:44px;width:44px;padding:0;border-radius:99px;z-index:1;display:grid;place-items:center}.fnx svg{width:20px;height:20px}
.fnpm{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translate(-50%,30px);opacity:0;transition:.25s;z-index:70;width:min(440px,calc(100vw - 24px));background:#0f2a4a;color:#fff;border-radius:18px;padding:18px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.3)}
.fnpm.on{transform:translate(-50%,0);opacity:1}.fnpm b{font-size:18px;display:block;margin:2px 44px 6px 0}.fnpm p{margin:0 0 12px;color:#cfe0f0;font-size:15px;line-height:1.5}
.fnpm .fnx{background:rgba(255,255,255,.12);color:#fff;border:0}.fnpmi svg{width:28px;height:28px;color:#3ddc97}
.fnpmgo{display:flex;align-items:center;justify-content:center;gap:6px;background:var(--acc,#3ddc97);color:#0f2a4a;font-weight:800;border-radius:12px;padding:12px;text-decoration:none;font-size:16px}
html[data-pt=dark] .fnpm{background:#13243d;border:1px solid rgba(255,255,255,.12)}
@media (min-width:900px){.fnpm{bottom:24px}}`;
  document.head.appendChild(st);
})();
