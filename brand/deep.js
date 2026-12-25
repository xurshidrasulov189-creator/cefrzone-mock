/* Links from the bot open ONE exact task (2026-12-22): cefrprepxr.uz/?go=<code>
   (a query, not a #hash: inside the Telegram mini app Telegram puts its own data into the hash).
   Codes: first (first exercise) · r1–r5 / l1–l6 (the next unsolved test of that part) · xato (today's old mistakes) · xatolar (mistake book) ·
          soz (word cards) · davom (the unfinished test; without one: the first exercise or today) · natija (my level) · today · plan · premium. Anything else is ignored.
   Also here: inside the mini app the bot may write only if the student allowed it; ask once in a while and connect this
   Telegram to the logged-in account (student-bot {tglink} → rem2_link), so the two daily messages reach them. */
(function () {
  const lg = k => { try { return localStorage.getItem('mls_' + k) } catch (e) { return null } };
  const ls = (k, v) => { try { localStorage.setItem('mls_' + k, v) } catch (e) { } };
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return typeof ME === 'function' ? ME() : null } catch (e) { return null } };
  const inMini = () => /tgWebApp/.test(location.hash) || /tgWebApp/.test(sessionStorage.getItem('mls_tgh') || '');
  const busy = () => !!(window.prepInTest && prepInTest());
  const VIEW = { xato: ['mistakes', 'today'], xatolar: ['mistakes'], soz: ['cards'], ustoz: ['whist'], natija: ['score'], today: ['today'], plan: ['plan'], premium: ['premium'] };

  /* ---------- 1. ?go= ---------- */
  let code = '';
  try {
    const p = new URLSearchParams(location.search), g = p.get('go');
    if (g !== null) {
      if (g === 'first' || g === 'davom' || /^(r[1-5]|l[1-6])$/.test(g) || Object.prototype.hasOwnProperty.call(VIEW, g)) code = g;
      p.delete('go');   // a reload or Back must not start the task again
      history.replaceState(history.state, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
    }
  } catch (e) { }
  window.prepGoing = () => !!code; /* came for one exact task: nothing else opens on the way */
  async function goOn() {
    const v0 = cv();
    if (window.syncNow && me() && !(window.prepResume && prepResume())) await Promise.race([syncNow().catch(() => { }), new Promise(r => setTimeout(r, 4000))]); /* a new device: the unfinished test comes from the server */
    if (busy() || (cv() !== v0 && cv() !== 'home')) return;
    if (window.prepContOpen && prepContOpen()) return;
    const done = window.uxInfo && uxInfo().tried;
    return done ? go('today') : window.firstExercise ? firstExercise() : go('home');
  }
  function open(c) {
    if (c === 'davom') return goOn();
    if (c === 'first') return window.firstExercise ? firstExercise() : go('rtest', '1|part|1');
    if (VIEW[c]) return go(VIEW[c][0], VIEW[c][1]);
    return window.uxPractise ? uxPractise(c[0], +c[1]) : go(c[0] === 'r' ? 'rpart' : 'lpart', +c[1]);
  }
  async function start() {
    /* the mini app logs a linked student in by itself (brand/grow.js tgAuto): give it a moment, else the task would ask to sign up */
    const t0 = Date.now(), v0 = cv();
    if (inMini()) while (!me() && lg('tgauto') !== '"off"' && Date.now() - t0 < 6000) {
      await new Promise(r => setTimeout(r, 200));
      if (busy() || cv() !== v0) { if (!me()) { code = ''; return } break }   // the student went somewhere by hand
    }
    if (busy()) { code = ''; return }
    await new Promise(r => setTimeout(r, me() ? 60 : 0));      // after the "home" the silent login opens
    if (!busy()) try { await open(code) } catch (e) { console.warn('deep', e) }
    code = '';
  }

  /* ---------- 2. may the bot write to this student? ---------- */
  async function link() {
    const W = window.Telegram && Telegram.WebApp, m = me();
    if (!W || !W.initData || !m || !m.sid || !m.pin || !window.gwFnPost) return;
    const u = (W.initDataUnsafe || {}).user || {}, key = m.sid + '|' + (u.id || ''), send = async () => {
      const r = await gwFnPost({ tglink: { init: W.initData, sid: m.sid, pin: m.pin } });
      if (r && !r.error) ls('botlink', JSON.stringify({ k: key, at: Date.now() }));
    };
    let L = {}; try { L = JSON.parse(lg('botlink') || '{}') || {} } catch (e) { }
    if (L.k === key && Date.now() - L.at < 7 * 864e5) return;
    let linked = !!m.tg; try { linked = linked || !!(JSON.parse(lg('gwme') || '{}') || {}).tg } catch (e) { }
    if (linked && u.allows_write_to_pm) return send();
    /* not connected yet: the card on the home page asks (brand/funnel.js botCard), no window over the page (2026-12-26) */
    if (!linked && window.PREP_FIX && PREP_FIX.link) return;
    /* a question at most once in 5 days, only on the home page and never on top of another automatic pop-up */
    if (!(W.isVersionAtLeast && W.isVersionAtLeast('6.9')) || Date.now() - (+lg('botask') || 0) < 5 * 864e5) return;
    if (cv() !== 'home' || busy() || (window.prepQuiet && prepQuiet())) return;
    const first = window.popFirstDay && popFirstDay() && /\d/.test(lg('patt') || '');   // first day: only after the first result
    if (!first && window.popGate && !popGate('bot')) return;
    ls('botask', String(Date.now()));
    /* an older bot version does not know {tglink}: do not ask for nothing, try again tomorrow */
    if ((await gwFnPost({ tglink: {} })).error !== 'bad init') return ls('botask', String(Date.now() - 4 * 864e5));
    const allow = () => u.allows_write_to_pm ? send() : W.requestWriteAccess(ok => { if (ok) send() });
    if (linked) return allow();
    /* connecting also lets this Telegram open the account without a password, so the student must say yes (a friend's phone!) */
    W.showConfirm(T(`Connect this Telegram to the account “${m.name || ''}”? The bot will send short daily tasks, and the account will open here without a password.`,
      `Bu Telegram «${m.name || ''}» akkauntiga ulansinmi? Bot har kuni qisqa vazifa yuboradi va akkaunt shu yerda parolsiz ochiladi.`), ok => { if (ok) allow() });
  }

  /* the "connect the bot" card and page (brand/funnel.js botCard, RV.botul): the student's tap there is the yes.
     → 'ok' | 'no' (did not allow messages) | 'other' (this Telegram or account is connected elsewhere) | 'err' */
  window.prepTgMini = () => { const W = window.Telegram && Telegram.WebApp; return !!(W && W.initData && window.gwFnPost && W.isVersionAtLeast && W.isVersionAtLeast('6.9')) };
  window.prepTgWrites = () => { try { return !!Telegram.WebApp.initDataUnsafe.user.allows_write_to_pm } catch (e) { return false } };
  window.prepTgAsked = () => ls('botask', String(Date.now()));
  window.prepTgLink = async function () {
    const W = Telegram.WebApp, m = me(), u = (W.initDataUnsafe || {}).user || {}; if (!m) return 'err';
    window.prepTgAsked();
    const ok = prepTgWrites() || await new Promise(r => { try { W.requestWriteAccess(r) } catch (e) { r(false) } });
    if (!ok) return 'no';
    try {
      const r = await gwFnPost({ tglink: { init: W.initData, sid: m.sid, pin: m.pin } });
      if (r && r.ok) { ls('botlink', JSON.stringify({ k: m.sid + '|' + (u.id || ''), at: Date.now() })); return 'ok' }
      return r && r.ok === false ? 'other' : 'err';
    } catch (e) { return 'err' }
  };

  window.addEventListener('load', () => {
    if (code) start();
    if (!inMini()) return;
    const later = ms => setTimeout(() => link().catch(() => { }), ms);
    later(1800); later(5000);   /* 1.8 s: before the daily tip (brand/news.js, 2.5 s) takes the one pop-up of the session */
    if (window.onRoute) onRoute(v => { if (v === 'home') later(3000) });
  });
})();
