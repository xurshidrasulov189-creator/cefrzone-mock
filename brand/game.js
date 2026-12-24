/* CEFRprep — XP, game levels, daily quests, badges and tap sounds (2026-12-13, Islamov: "design, colours, sound for
   most icons, gamification").
   - XP for real study only: finished Reading/Listening part or test (10 + up to 20 for the score, +25 for a full test),
     Writing task 25, grammar lesson / article 10, word cards 2 (max 20 a day), fixed mistake 3, first visit of the day 5,
     daily quest 20, all 3 quests = a chest (40–60), streak 3/7/14/30 days = 20/50/100/200.
   - Game level from XP (level n starts at 40·(n−1)² XP) with ranks; separate from the CEFR level.
   - 3 daily quests (same for the whole day, picked from what the student can do), badges page view 'yutuqlar'.
   - Existing students are seeded once from their history (tests, Writing, study days) without pop-ups.
   - Sounds: soft Web Audio taps on buttons, tabs, sheets, answer choices; quiet while audio/video plays, while the
     microphone is on and during the Speaking exam; same "Ovoz va titrash" switch as brand/sfx.js (mls_sfx).
   - All data in localStorage mls_gx (per device, like streak days). Loaded after sfx.js. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const I = (n, c) => (window.LI ? LI(n, c) : '');
  const E = s => (typeof window.esc === 'function' ? esc(s) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const $q = s => document.querySelector(s);
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const HOUR = () => new Date(Date.now() + 5 * 36e5).getUTCHours();
  const sget = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const sset = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return window.ME && ME() } catch (e) { return null } };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;


  /* ---------- sound ---------- */
  const sOn = () => { try { return localStorage.getItem('mls_sfx') !== '0' } catch (e) { return true } };
  let mic = [];
  try { const md = navigator.mediaDevices; if (md && md.getUserMedia) { const g = md.getUserMedia.bind(md); md.getUserMedia = function (c) { return g(c).then(s => { if (c && c.audio) mic.push(s); return s }) } } } catch (e) { }
  const micOn = () => { mic = mic.filter(s => s.getTracks().some(t => t.readyState === 'live')); return mic.length > 0 };
  const quiet = () => !sOn() || micOn() || document.body.classList.contains('inexam') || [...document.querySelectorAll('audio,video')].some(m => !m.paused && !m.ended && !m.muted);
  let ac = null;
  const ctx = () => { try { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C() } if (ac.state === 'suspended') Promise.resolve(ac.resume()).catch(() => { }); return ac } catch (e) { return null } };
  function tone(f, t0, d, type, vol, f2) {
    const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t0;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d * .8);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol || .06, s + .006); g.gain.exponentialRampToValueAtTime(.0005, s + d);
    o.connect(g); g.connect(a.destination); o.start(s); o.stop(s + d + .02);
  }
  const SND = {
    tap: () => tone(520, 0, .07, 'sine', .05, 760),
    press: () => { tone(440, 0, .08, 'triangle', .06, 660); tone(880, .035, .08, 'sine', .035) },
    tab: () => { tone(700, 0, .05, 'sine', .045); tone(1050, .04, .07, 'sine', .04) },
    open: () => tone(300, 0, .14, 'sine', .05, 620),
    back: () => tone(640, 0, .09, 'sine', .045, 400),
    tick: () => tone(1500, 0, .035, 'sine', .03),
    toggle: () => { tone(560, 0, .05, 'square', .02); tone(840, .05, .06, 'square', .018) },
    xp: () => { tone(1318.5, 0, .09, 'sine', .07); tone(1760, .07, .16, 'sine', .06) },
    quest: () => { [784, 987.8, 1318.5].forEach((f, i) => tone(f, i * .08, .16, 'sine', .07)) },
    badge: () => { [659.3, 830.6, 987.8, 1318.5, 1661.2].forEach((f, i) => tone(f, i * .06, .22, i % 2 ? 'triangle' : 'sine', .06)) },
    chest: () => { tone(196, 0, .18, 'triangle', .08, 392); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, .16 + i * .07, .25, 'sine', .06)) },
    glv: () => { [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(f, i * .09, i === 4 ? .5 : .2, 'sine', .08)) },
  };
  function snd(k) { if (quiet() || !SND[k]) return; try { SND[k]() } catch (e) { } }
  window.prepTap = snd;
  const hap = k => { try { const h = window.Telegram && Telegram.WebApp && Telegram.WebApp.HapticFeedback; if (h && Telegram.WebApp.initData) { k === 'sel' ? h.selectionChanged() : h.impactOccurred(k || 'light'); return } } catch (e) { } if (k !== 'sel' && navigator.vibrate && sOn()) try { navigator.vibrate(10) } catch (e) { } };

  /* one tap sound per click, picked by what was tapped */
  let lastTap = 0;
  const ANS = '.ropt,.qopts button,.mcq button,.gopt,.gx,.lqrow,.xq button,.tf button,.rsel,.rg';
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button,a[href],[data-go],[role=button],summary,label,select,.ropt');
    if (!t || t.disabled || t.closest('[data-nosnd]') || t.matches('input[type=text],textarea')) return;
    const now = Date.now(); if (now - lastTap < 45) return; lastTap = now;
    let k = 'tap';
    if (t.closest('#tabbar')) { k = t.dataset.sheet ? 'open' : 'tab'; hap('sel') }
    else if (t.id === 'shSfx') return; // sfx.js plays its own sound when turned on
    else if (t.matches('#thBtn,#shTheme') || t.closest('#shTheme')) k = 'toggle';
    else if (t.matches(ANS) || t.closest(ANS)) k = 'tick';
    else if (t.matches('.pri,.big')) k = 'press';
    else if (t.matches('.back,.rback,[data-back]') || /^(←|‹)/.test((t.textContent || '').trim()) || t.matches('.shb,.x,.close,[aria-label=Close],[aria-label=Yopish]')) k = 'back';
    else if (t.closest('.dd') && t.matches('[aria-haspopup]')) k = 'open';
    snd(k);
  }, true);

  /* ---------- state ---------- */
  const G0 = () => ({ xp: 0, log: {}, b: {}, c: {}, d: { day: DAY() }, q: null, qd: 0, ms: {}, v: 1 });
  let G = sget('gx', null);
  /* synced from the server (brand/sync.js): numbers only, before anything reaches innerHTML */
  const fixG = g => { if (!g || typeof g !== 'object') return null; g.xp = +g.xp || 0; g.qd = +g.qd || 0; if (!g.log || typeof g.log !== 'object') g.log = {}; return g };
  G = fixG(G);
  const save = () => { if (G) { const L = G.log, k = Object.keys(L).map(Number).sort((a, b) => a - b); while (k.length > 60) delete L[k.shift()]; sset('gx', G) } };
  const LV = x => Math.floor(Math.sqrt(Math.max(0, x) / 40)) + 1;      // level n starts at 40·(n−1)²
  const LXP = n => 40 * (n - 1) * (n - 1);
  const RANKS = [[1, 'Beginner', 'Yangi boshlovchi', '#5b8def'], [3, 'Explorer', 'Izlanuvchi', '#14a39a'], [5, 'Go-getter', 'Harakatchan', '#16a06a'], [7, 'Scholar', 'Bilimdon', '#7c5cff'], [10, 'Master', 'Usta', '#e0702e'], [14, 'Champion', 'Chempion', '#e5484d'], [19, 'Legend', 'Afsona', '#b7791f']];
  const rank = n => { let r = RANKS[0]; for (const x of RANKS) if (n >= x[0]) r = x; return r };
  const rankName = n => { const r = rank(n); return T2(r[1], r[2]) };
  const nextRank = n => RANKS.find(x => x[0] > n);
  const dd = () => { if (!G.d || G.d.day !== DAY()) G.d = { day: DAY() }; return G.d };
  const inc = (k, n) => { G.c[k] = (G.c[k] || 0) + (n || 1); const d = dd(); d[k] = (d[k] || 0) + (n || 1) };

  function bestStreak() {
    const S = [...new Set([...sget('pdays', []), ...sget('frz', [])])].sort((a, b) => a - b); let b = 0, n = 0, p = null;
    for (const d of S) { n = p != null && d === p + 1 ? n + 1 : 1; b = Math.max(b, n); p = d } return b;
  }
  function seed() {
    G = G0();
    const R = sget('rdbest', {}), L = sget('lsbest', {}), W = sget('wrdone', {});
    const cnt = o => Object.values(o || {}).filter(x => x && x.at).length, perf = o => Object.values(o || {}).filter(x => x && x.n && x.c === x.n).length;
    G.c.read = cnt(R); G.c.listen = cnt(L); G.c.tests = G.c.read + G.c.listen; G.c.write = Object.keys(W || {}).length; G.c.perfect = perf(R) + perf(L);
    G.xp = G.c.read * 20 + G.c.listen * 20 + G.c.write * 25 + sget('pdays', []).length * 5;
    for (const b of BADGES) if (b.ok(stats())) G.b[b.id] = Date.now();
    G.seen = Object.keys(G.b); save();
  }

  /* ---------- badges ---------- */
  const lvlV = () => { try { const U = window.uxInfo ? uxInfo() : {}; return U.lv ? U.lv.v : null } catch (e) { return null } };
  const fixedN = () => { try { return (window.uxInfo && uxInfo().fixed) || 0 } catch (e) { return 0 } };
  function stats() { const c = G.c; return { tests: c.tests || 0, read: c.read || 0, listen: c.listen || 0, write: c.write || 0, perfect: c.perfect || 0, fixed: Math.max(c.fixed || 0, fixedN()), streak: bestStreak(), lv: lvlV() || 0, owl: c.owl || 0, early: c.early || 0, qd: G.qd || 0, xp: G.xp, duel: c.duel || 0, gram: c.gram || 0, art: c.art || 0 } }
  const B = (id, ic, col, en, uz, enx, uzx, key, need) => ({ id, ic, col, n: () => T2(en, uz), x: () => T2(enx, uzx), key, need, ok: s => (s[key] || 0) >= need });
  const BADGES = [
    B('first', 'flag', '#16a06a', 'First step', 'Birinchi qadam', 'Finish your first part or test', 'Birinchi part yoki testni tugating', 'tests', 1),
    B('t10', 'rocket', '#2f6fd6', 'Warmed up', 'Qizib oldim', 'Finish 10 parts or tests', '10 ta part yoki test', 'tests', 10),
    B('t50', 'trophy', '#e0702e', 'Marathoner', 'Marafonchi', 'Finish 50 parts or tests', '50 ta part yoki test', 'tests', 50),
    B('s3', 'flame', '#ff7a45', '3-day fire', '3 kunlik olov', 'Study 3 days in a row', '3 kun ketma-ket oʻqing', 'streak', 3),
    B('s7', 'zap', '#c27c0e', 'One week strong', 'Bir hafta', 'Study 7 days in a row', '7 kun ketma-ket oʻqing', 'streak', 7),
    B('s30', 'shield', '#7c5cff', 'Iron will', 'Temir iroda', 'Study 30 days in a row', '30 kun ketma-ket oʻqing', 'streak', 30),
    B('perfect', 'star', '#b7791f', 'Perfect', 'Mukammal', 'Get every answer right in a part', 'Bitta partda hamma javob toʻgʻri', 'perfect', 1),
    B('read10', 'book-open', '#2f6fd6', 'Reader', 'Kitobxon', '10 Reading parts or tests', '10 ta Reading part yoki test', 'read', 10),
    B('listen10', 'headphones', '#14a39a', 'Sharp ears', 'Ziyrak quloq', '10 Listening parts or tests', '10 ta Listening part yoki test', 'listen', 10),
    B('write5', 'pen-line', '#e0702e', 'Pen master', 'Qalam sohibi', 'Send 5 Writing tasks', '5 ta Writing topshiriq', 'write', 5),
    B('fix25', 'target', '#e5484d', 'Mistake hunter', 'Xato ovchisi', 'Fix 25 old mistakes', '25 ta eski xatoni tuzating', 'fixed', 25),
    B('b2', 'graduation-cap', '#0f8a5f', 'B2 reached', 'B2 ga chiqdim', 'Score 51+ in the level test', 'Daraja testida 51+ ball', 'lv', 51),
    B('c1', 'crown', '#9a6b00', 'C1 reached', 'C1 ga chiqdim', 'Score 65+ in the level test', 'Daraja testida 65+ ball', 'lv', 65),
    B('quest7', 'list-checks', '#9b4fc4', 'Quest keeper', 'Vazifachi', 'Finish all daily quests on 7 days', '7 kun barcha kunlik vazifalarni bajaring', 'qd', 7),
    B('duel', 'swords', '#e0702e', 'Duelist', 'Duelchi', 'Finish a duel with a friend', 'Doʻst bilan duelni yakunlang', 'duel', 1),
    B('owl', 'moon', '#5b6b80', 'Night owl', 'Tungi boyoʻgʻli', 'Finish a test after 22:00', 'Soat 22:00 dan keyin test ishlang', 'owl', 1),
    B('early', 'sunrise', '#d9480f', 'Early bird', 'Erta turgan', 'Finish a test before 8:00', 'Soat 8:00 dan oldin test ishlang', 'early', 1),
    B('xp1k', 'gem', '#0c8599', '1000 XP', '1000 XP', 'Collect 1000 XP', '1000 XP yigʻing', 'xp', 1000),
  ];
  const BN = { tests: 1, read: 1, listen: 1, write: 1, perfect: 1, fixed: 1, streak: 1, lv: 1, owl: 1, early: 1, qd: 1, xp: 1, duel: 1 };

  /* ---------- daily quests ---------- */
  const has = v => !!(window.RV && RV[v]);
  const Q = {
    level: { ic: 'flag', go: 'level', t: () => T2('Start the 20-minute level test', '20 daqiqalik daraja testini ishlang'), n: 1, p: () => sget('lvl', null) ? 1 : 0, ok: () => !sget('lvl', null) },
    part1: { ic: 'layers', go: 'reading', t: () => T2('Finish any part or test', 'Istalgan 1 ta part yoki testni ishlang'), n: 1, p: d => d.tests || 0 },
    part2: { ic: 'layers', go: 'listening', t: () => T2('Finish 2 parts or tests', '2 ta part yoki test ishlang'), n: 2, p: d => d.tests || 0, ok: () => (G.c.tests || 0) >= 2 },
    good: { ic: 'target', go: 'reading', t: () => T2('Score 70%+ in a part', 'Bitta partda 70% dan yuqori natija'), n: 1, p: d => d.good || 0, ok: () => (G.c.tests || 0) >= 1 },
    read: { ic: 'book-open', go: 'reading', t: () => T2('Do a Reading part', '1 ta Reading part ishlang'), n: 1, p: d => d.read || 0 },
    listen: { ic: 'headphones', go: 'listening', t: () => T2('Do a Listening part', '1 ta Listening part ishlang'), n: 1, p: d => d.listen || 0 },
    write: { ic: 'pen-line', go: 'writing', t: () => T2('Send a Writing task', '1 ta Writing topshiriq yozing'), n: 1, p: d => d.write || 0, ok: () => has('writing') || true },
    fix: { ic: 'repeat', go: 'mistakes', id: 'quiz', t: () => T2('Fix 2 old mistakes', '2 ta eski xatoni tuzating'), n: 2, p: d => d.fixed || 0, ok: () => { try { return (uxInfo().mb || 0) >= 2 } catch (e) { return false } } },
    today: { ic: 'zap', go: 'today', t: () => T2('Finish Today\'s 20 minutes', 'Bugungi 20 daqiqani tugating'), n: 3, p: () => { try { return (uxInfo().today.s || []).filter(Boolean).length } catch (e) { return 0 } }, ok: () => has('today') && !!sget('lvl', null) },
    gram: { ic: 'ruler', go: 'grammar', t: () => T2('Finish a grammar lesson', '1 ta grammatika darsini tugating'), n: 1, p: d => d.gram || 0, ok: () => has('grammar') },
    art: { ic: 'newspaper', go: 'articles', t: () => T2('Read an article', '1 ta maqola oʻqing'), n: 1, p: d => d.art || 0, ok: () => has('articles') },
    words: { ic: 'layers', go: 'words', t: () => T2('Review your word cards', 'Soʻz kartalarini takrorlang'), n: 1, p: d => d.srs || 0, ok: () => has('words') && Object.keys(sget('srs', {}) || {}).length > 0 },
  };
  function rnd(seedN) { let s = seedN * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280 }
  function quests() {
    const day = DAY(); if (G.q && G.q.day === day) return G.q;
    const r = rnd(day * 7 + 3); let pool = Object.keys(Q).filter(k => k !== 'level' && k !== 'part1' && (!Q[k].ok || Q[k].ok()));
    pool.sort(() => r() - .5);
    const first = Q.level.ok() ? 'level' : 'part1';
    const pick = [first]; for (const k of pool) { if (pick.length >= 3) break; if (k === 'part2' && pick.includes('part1')) continue; pick.push(k) }
    while (pick.length < 3) { for (const k of ['read', 'listen', 'write']) if (!pick.includes(k) && pick.length < 3) pick.push(k) }
    G.q = { day, k: pick, done: [], chest: 0 }; dd(); G.d.fixed0 = fixedN(); save(); return G.q;
  }
  const qProg = k => Math.min(Q[k].n, Q[k].p(dd()) || 0);

  /* ---------- XP + pop-ups (queued so they never overlap) ---------- */
  const queue = []; let showing = false;
  function enqueue(f) { queue.push(f); if (!showing) next() }
  let waited = 0;
  const busyTop = () => { const n = $q('#nwNote'); return (n && n.offsetParent !== null && !n.hidden) || !!$q('.ptoast:not(.out)') || !!$q('#psheet.open') || inTest() };
  function next() {
    if (!queue.length) { showing = false; return } showing = true;
    if (inTest()) { waited = 0; return setTimeout(next, 1000) } // inside a running test nothing pops up: held until the test ends (body.inexam rule)
    if (busyTop() && waited < 25) { waited++; return setTimeout(next, 500) } // news card or result toast first
    waited = 0; const f = queue.shift(); f(() => setTimeout(next, 180));
  }
  const inTest = () => window.prepInTest ? prepInTest() : document.body.classList.contains('rdx-on') || document.body.classList.contains('inexam');
  /* the score page of a finished test gets a quiet "+18 XP" line (2026-12-24: one celebration per result, no pop-up over the score) */
  function onPage(n) {
    const h = $q('#app .rres'); if (!h || h.querySelector('.gmxpl')) return false;
    h.insertAdjacentHTML('beforeend', `<p class="gmxpl">${I('zap')}+${n} XP</p>`); return true;
  }
  function add(n, why, silent) {
    if (!G || !n) return; const l0 = LV(G.xp); G.xp += n; const d = DAY(); G.log[d] = (G.log[d] || 0) + n; save();
    if (!silent && !onPage(n)) enqueue(done => pop(n, why, done));
    const l1 = LV(G.xp); if (l1 > l0 && !silent) enqueue(done => levelUp(l1, done));
    check(silent); refresh();
  }
  function pop(n, why, done) {
    if (window.prepQuiet && prepQuiet()) { setTimeout(done, 0); return } /* onboarding / level test: XP is counted, no toast (brand/prep.js) */
    let p = $q('#gmPop'); if (!p) { p = document.createElement('div'); p.id = 'gmPop'; p.setAttribute('role', 'status'); p.setAttribute('aria-live', 'polite'); document.body.appendChild(p) }
    p.innerHTML = `<span class="gmc">${I('zap')}</span><b>+${n} XP</b>${why ? `<small>${E(why)}</small>` : ''}`;
    p.classList.remove('out'); p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); snd('xp');
    setTimeout(() => p.classList.add('out'), 1500); setTimeout(() => { p.classList.remove('in', 'out'); done() }, 1850);
  }
  function burst(host, cols) {
    if (!host || calm() || document.documentElement.classList.contains('mlite')) return;
    const b = document.createElement('div'); b.className = 'gmburst'; b.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) { const s = document.createElement('i'), a = (i / 26) * Math.PI * 2, r = 70 + Math.random() * 70; s.style.cssText = `--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px;background:${cols[i % cols.length]};animation-delay:${Math.random() * .12}s`; b.appendChild(s) }
    host.appendChild(b); setTimeout(() => b.remove(), 1400);
  }
  function card(html, cls, sound, ms, done) {
    /* level-up / badge / quest cards are automatic pop-ups: one per session (brand/prep.js popGate); the XP stays counted */
    if (window.popGate && !popGate('game')) { setTimeout(done, 0); return null }
    const c = document.createElement('div'); c.className = 'gmcard ' + (cls || ''); c.setAttribute('role', 'status'); c.innerHTML = html; document.body.appendChild(c);
    requestAnimationFrame(() => c.classList.add('in')); snd(sound); hap('medium');
    const go = c.querySelector('[data-go]'); let t = 0;
    const close = () => { clearTimeout(t); c.classList.remove('in'); c.classList.add('out'); setTimeout(() => { c.remove(); done() }, 320) };
    c.onclick = e => { if (!e.target.closest('[data-go]')) close(); else setTimeout(close, 50) };
    t = setTimeout(close, ms); return c;
  }
  function levelUp(n, done) {
    const r = rank(n), newRank = r[0] === n;
    const c = card(`<div class="gmlvx" style="--c:${r[3]}"><span class="gmhex"><b>${n}</b></span></div><div><small>${T2('Level up!', 'Yangi level!')}</small><b>${`Level ${n}`}${newRank ? ' · ' + E(rankName(n)) : ''}</b><p>${newRank ? T2('New rank unlocked', 'Yangi unvon ochildi') : T2(`${LXP(n + 1) - G.xp} XP to Level ${n + 1}`, `Level ${n + 1} gacha ${LXP(n + 1) - G.xp} XP`)}</p></div>`, 'gmlv', 'glv', 3200, done);
    burst(c, ['#3ddc97', '#7c5cff', '#2f6fd6', '#22b8cf']);
  }
  function badgeCard(b, done) {
    const c = card(`<span class="gmbi" style="--c:${b.col}">${I(b.ic)}</span><div><small>${T2('New badge', 'Yangi nishon')}</small><b>${E(b.n())}</b><p>${E(b.x())}</p></div><button class="sm" data-go="yutuqlar">${T2('Badges', 'Nishonlar')}</button>`, 'gmbadge', 'badge', 3600, done);
    burst(c, [b.col, '#3ddc97', '#ffffff']);
  }
  function check(silent) {
    if (!G) return; const s = stats(); let changed = 0;
    for (const b of BADGES) if (!G.b[b.id] && b.ok(s)) { G.b[b.id] = Date.now(); changed = 1; if (!silent) enqueue(done => badgeCard(b, done)) }
    /* quests */
    const q = quests(); const d = dd(); d.fixed = Math.max(0, fixedN() - (d.fixed0 || 0));
    for (const k of q.k) if (!q.done.includes(k) && qProg(k) >= Q[k].n) { q.done.push(k); changed = 1; const t = Q[k].t(); G.xp += 20; G.log[DAY()] = (G.log[DAY()] || 0) + 20; if (!silent) enqueue(done => questCard(t, done)) }
    /* streak milestones */
    const st = window.prepStreak ? prepStreak().n : 0;
    for (const [n, x] of [[3, 20], [7, 50], [14, 100], [30, 200]]) if (st >= n && G.ms[n] !== DAY() - st + 1) { G.ms[n] = DAY() - st + 1; changed = 1; G.xp += x; G.log[DAY()] = (G.log[DAY()] || 0) + x; if (!silent) { const w = T2(`${n}-day streak`, `${n} kun ketma-ket`); enqueue(done => pop(x, w, done)) } }
    if (changed) save();
  }
  function questCard(t, done) {
    card(`<span class="gmbi gmq">${I('circle-check')}</span><div><small>${T2('Quest complete · +20 XP', 'Vazifa bajarildi · +20 XP')}</small><b>${E(t)}</b><p>${(G.q.done.length === 3 ? T2('All 3 done: open your chest on the XP and badges page!', 'Hammasi bajarildi: sandiqni «XP va nishonlar» sahifasida oching!') : T2(`${G.q.done.length}/3 quests today`, `Bugun ${G.q.done.length}/3 vazifa`))}</p></div>`, 'gmquest', 'quest', 2600, done);
  }
  function openChest(btn) {
    const q = quests(); if (q.done.length < 3 || q.chest) return;
    const n = 40 + Math.floor(rnd(DAY())() * 21); q.chest = n; G.qd = (G.qd || 0) + 1; save();
    btn.classList.add('open'); burst(btn, ['#3ddc97', '#7c5cff', '#2f6fd6', '#fff']); snd('chest'); hap('heavy');
    setTimeout(() => add(n, T2('Daily chest', 'Kunlik sandiq')), 500);
  }

  /* ---------- hooks into study events ---------- */
  const seenEv = {};
  const once = k => { if (seenEv[k] && Date.now() - seenEv[k] < 4000) return false; seenEv[k] = Date.now(); return true };
  function timeBadges() { const h = HOUR(); if (h >= 22 || h < 4) inc('owl'); if (h >= 4 && h < 8) inc('early') }
  const inDuel = () => { try { return (typeof RD !== 'undefined' && RD.E && RD.E.duel) || (typeof LS !== 'undefined' && LS.E && LS.E.duel) } catch (e) { return false } };
  function finished(kind, n, m, p, c, tot) {
    if (!G || !once(kind + n + m + p)) return;
    const r = tot ? c / tot : 0; inc('tests'); inc(kind); if (tot && c === tot) inc('perfect'); if (r >= .7) inc('good'); if (inDuel()) inc('duel'); timeBadges();
    const full = tot >= 30, x = 10 + Math.round(20 * r) + (full ? 25 : 0);
    setTimeout(() => add(x, `${kind === 'read' ? 'Reading' : 'Listening'} · ${c}/${tot}`), 1400);
  }
  function wrap(name, after) { const o = window[name]; if (typeof o !== 'function' || o.__gm) return; const w = function () { const r = o.apply(this, arguments); try { after.apply(null, arguments) } catch (e) { } return r }; Object.assign(w, o); w.__gm = 1; window[name] = w }
  function hook() {
    if (!G) G = fixG(sget('gx', null)); if (!G) seed();
    wrap('rdSaveLocal', (n, m, p, c, tot) => finished('read', n, m, p, c, tot));
    wrap('lsSaveLocal', (n, m, p, c, tot) => finished('listen', n, m, p, c, tot));
    wrap('wrMarkDone', (n, m, k) => { if (!once('w' + n + m + k)) return; inc('write'); timeBadges(); setTimeout(() => add(25, 'Writing'), 1400) });
    if (typeof store !== 'undefined' && !store.__gm) {
      const os = store.set; const cnt = v => v && typeof v === 'object' ? Object.keys(v).length : 0;
      store.set = function (k, v) {
        const before = (k === 'grDone' || k === 'arDone') ? cnt(store.get(k, {})) : 0; const r = os.apply(store, arguments);
        try {
          if (k === 'grDone' && cnt(v) > before) { inc('gram'); add(10, T2('Grammar lesson', 'Grammatika darsi')) }
          else if (k === 'arDone' && cnt(v) > before) { inc('art'); add(10, T2('Article', 'Maqola')) }
          else if (k === 'srs') { const d = dd(); inc('srs'); if ((d.srsx || 0) < 20 && once('srs')) { d.srsx = (d.srsx || 0) + 2; add(2, null, true) } }
        } catch (e) { }
        return r;
      }; store.__gm = 1;
    }
    const pg = window.prepGroupOf; if (pg && !pg.__gm) { const w = v => v === 'yutuqlar' ? 'me' : pg(v); w.__gm = 1; window.prepGroupOf = w }
  }

  /* ---------- daily visit + fixed mistakes, checked when pages change ---------- */
  function daily() {
    if (!G || !me()) return; const d = dd();
    if (!d.visit) { d.visit = 1; save(); setTimeout(() => add(5, T2('Daily visit', 'Kunlik kirish')), 900) }
    const f = fixedN(), last = G.c.fixedSeen == null ? f : G.c.fixedSeen;
    if (f > last) { G.c.fixed = (G.c.fixed || 0) + (f - last); G.c.fixedSeen = f; add(3 * (f - last), T2('Mistakes fixed', 'Xatolar tuzatildi')) } else if (G.c.fixedSeen == null) { G.c.fixedSeen = f; save() }
    check();
  }

  /* ---------- dashboard card ---------- */
  function ring(p, r) { const C = 2 * Math.PI * r; return `<svg class="gmring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}"/><circle class="on" cx="32" cy="32" r="${r}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/></svg>` }
  function lvBlock(big) {
    const n = LV(G.xp), a = LXP(n), b = LXP(n + 1), p = (G.xp - a) / (b - a), r = rank(n);
    return `<div class="gmlvb${big ? ' big' : ''}" style="--c:${r[3]}"><span class="gmhexw">${ring(p, 28)}<span class="gmhex"><b>${n}</b></span></span><span class="gmlvt"><small>Level ${n}</small><${big ? 'h1' : 'b'}>${E(rankName(n))}</${big ? 'h1' : 'b'}><span class="gmxb"><i style="width:${Math.round(p * 100)}%"></i></span><em>${G.xp - a}/${b - a} XP</em></span></div>`;
  }
  function questList() {
    const q = quests();
    return `<ul class="gmql">${q.k.map(k => { const x = Q[k], v = qProg(k), ok = q.done.includes(k) || v >= x.n; return `<li class="${ok ? 'ok' : ''}"><button type="button" data-go="${x.go}"${x.id ? ` data-id="${x.id}"` : ''}><span class="gmqi">${I(ok ? 'check' : x.ic)}</span><span class="gmqt"><b>${E(x.t())}</b><span class="gmqb"><i style="width:${Math.round(v / x.n * 100)}%"></i></span></span><span class="gmqx">${x.n > 1 ? `<small>${v}/${x.n}</small>` : ''}+20</span></button></li>` }).join('')}</ul>`;
  }
  function chestBtn() {
    const q = quests(), n = q.done.length, st = q.chest ? 'open' : n >= 3 ? 'ready' : '';
    return `<button type="button" class="gmchest ${st}" id="gmChest" ${st === 'ready' ? '' : 'aria-disabled="true"'} aria-label="${T2('Daily chest', 'Kunlik sandiq')}"><span class="gmci">${I('gift')}</span><span><b>${q.chest ? '+' + q.chest + ' XP' : n >= 3 ? T2('Open!', 'Oching!') : n + '/3'}</b><small>${q.chest ? T2('Opened', 'Ochildi') : T2('Chest', 'Sandiq')}</small></span></button>`;
  }
  function dashCard() {
    const nb = Object.keys(G.b).length, today = G.log[DAY()] || 0;
    /* compact home card (2026-12-13): stage + XP live in the hero chip (.gmchip → Yutuqlar); badges are a small link here;
       Prepi (live.js) sits inside this card as one row */
    return `<div class="card gmdash gmdc" id="gmCard">
      <div class="gmqh"><h3>${I('list-checks')}${T2('Daily quests', 'Kunlik vazifalar')}</h3><span class="gmtd">${I('zap')}${T2(`${today} XP today`, `Bugun ${today} XP`)}</span><button type="button" class="gmbl" data-go="yutuqlar" aria-label="${T2('Badges', 'Nishonlar')}">${I('medal')}${nb}/${BADGES.length}</button></div>
      <div class="gmqw">${questList()}${chestBtn()}</div></div>`;
  }
  function bindChest(root) { const c = root.querySelector('#gmChest'); if (c) c.onclick = e => { e.stopPropagation(); if (c.classList.contains('ready')) openChest(c); else snd('tap') } }
  function refresh() {
    const c = $q('#gmCard'); if (c) { const w = document.createElement('div'); w.innerHTML = dashCard(); const n = w.firstElementChild, pet = c.querySelector('#gmPet'); n.classList.add('nomo'); if (pet) n.insertBefore(pet, n.firstChild); c.replaceWith(n); bindChest(n) }
    xpLine();
    if (cv() === 'yutuqlar' && $q('#gmPage')) RV.yutuqlar(1);
  }
  const chip = () => { const n = LV(G.xp); return `<button type="button" class="gmchip" data-go="yutuqlar" style="--c:${rank(n)[3]}">${I('gem')}${`Level ${n}`} · ${G.xp} XP</button>` };
  /* simplified home (2026-12-15): no quests card and no stage chip on home; the streak tile gets one line
     "stage · XP · quests n/3" (#pdXp, brand/prep.js). Quests, chest and badges live on the Yutuqlar page. */
  function xpLine() {
    const x = $q('#pdXp'); if (!x || !G) return;
    const n = LV(G.xp), q = quests(), ready = q.done.length >= 3 && !q.chest;
    x.innerHTML = `${`Level ${n}`} · ${G.xp} XP · ${ready ? `<b class="gmrdy">${I('gift')}${T2('chest!', 'sandiq!')}</b>` : T2(`quests ${q.done.length}/3`, `vazifa ${q.done.length}/3`)}`;
  }
  function inject() {
    if (!G || cv() !== 'home' || !me()) return;
    xpLine();
  }

  /* ---------- badges page ---------- */
  window.RV = window.RV || {};
  RV.yutuqlar = function (keep) {
    if (!G) hook(); const app = document.getElementById('app'); if (!app) return;
    const s = stats(), n = LV(G.xp), nr = nextRank(n), wk = [...Array(7)].map((_, i) => { const d = DAY() - 6 + i; return [d, G.log[d] || 0] }), mx = Math.max(30, ...wk.map(x => x[1]));
    const WD = (typeof LANG === 'function' && LANG() !== 'uz') ? ['Th', 'Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We'] : ['Pa', 'Ju', 'Sh', 'Ya', 'Du', 'Se', 'Ch'];
    const got = BADGES.filter(b => G.b[b.id]).length;
    const tile = b => { const ok = !!G.b[b.id], v = Math.min(b.need, s[b.key] || 0); return `<div class="gmbt${ok ? ' ok' : ''}" style="--c:${b.col}"><span class="gmbi">${I(ok ? b.ic : 'lock')}</span><b>${E(b.n())}</b><small>${E(b.x())}</small>${ok ? `<em>${I('check')}${T2('Earned', 'Olindi')}</em>` : b.need > 1 && BN[b.key] ? `<span class="gmqb"><i style="width:${Math.round(v / b.need * 100)}%"></i></span><em class="gmpr">${v}/${b.need}</em>` : ''}</div>` };
    const HOW = [['layers', T2('Part or test finished', 'Part yoki test tugadi'), '10–30'], ['trophy', T2('Full test bonus', 'Toʻliq test bonusi'), '+25'], ['pen-line', 'Writing', '25'], ['ruler', T2('Grammar lesson · article', 'Grammatika darsi · maqola'), '10'], ['repeat', T2('Old mistake fixed', 'Eski xato tuzatildi'), '3'], ['list-checks', T2('Daily quest', 'Kunlik vazifa'), '20'], ['gift', T2('Daily chest (all 3 quests)', 'Kunlik sandiq (3 vazifa)'), '40–60'], ['flame', T2('Streak 3 · 7 · 14 · 30 days', 'Ketma-ket 3 · 7 · 14 · 30 kun'), '20–200'], ['house', T2('Daily visit', 'Kunlik kirish'), '5']];
    app.innerHTML = `<div id="gmPage">
      <section class="gmhero"><div class="gmhin">${lvBlock(1)}
        <p class="gmnx">${nr ? T2(`Next rank <b>${E(T2(nr[1], nr[2]))}</b> at Level ${nr[0]} · ${LXP(nr[0]) - G.xp} XP left`, `Keyingi unvon <b>${E(T2(nr[1], nr[2]))}</b>: Level ${nr[0]} · yana ${LXP(nr[0]) - G.xp} XP`) : T2('Top rank reached!', 'Eng yuqori unvon!')}</p>
        <div class="gmst"><div><b>${G.xp}</b><small>XP</small></div><div><b>${got}/${BADGES.length}</b><small>${T2('badges', 'nishon')}</small></div><div><b>${s.streak}</b><small>${T2('best streak', 'rekord kun')}</small></div><div><b>${G.qd || 0}</b><small>${T2('chests', 'sandiq')}</small></div></div>
      </div></section>
      <div class="gmgrid">
        <div class="card gmdash"><div class="gmqh"><h3>${I('list-checks')}${T2('Daily quests', 'Kunlik vazifalar')}</h3><span class="gmtd">${T2('new every day', 'har kuni yangi')}</span></div><div class="gmqw">${questList()}${chestBtn()}</div></div>
        <div class="card gmwk"><div class="gmqh"><h3>${I('chart-column')}${T2('XP this week', 'Bu hafta XP')}</h3><span class="gmtd">${wk.reduce((a, x) => a + x[1], 0)} XP</span></div>
          <div class="gmbars">${wk.map(([d, v], i) => `<div class="${d === DAY() ? 'td' : ''}"><em>${v || ''}</em><i style="--h:${Math.max(4, Math.round(v / mx * 100))}%"></i><span>${WD[(d % 7 + 7) % 7]}</span></div>`).join('')}</div></div>
      </div>
      <h2 class="gmh2">${I('medal')}${T2('Badges', 'Nishonlar')} <small>${got}/${BADGES.length}</small></h2>
      <div class="gmbg">${BADGES.filter(b => G.b[b.id]).map(tile).join('')}${BADGES.filter(b => !G.b[b.id]).map(tile).join('')}</div>
      <details class="card gmhow"><summary>${I('circle-help')}${T2('How to earn XP', 'XP qanday yigʻiladi')}</summary><ul>${HOW.map(([ic, t, x]) => `<li>${I(ic)}<span>${t}</span><b>${x} XP</b></li>`).join('')}</ul><p class="note">${T2('XP is only for real study, so it shows how much you really practise.', 'XP faqat haqiqiy oʻqish uchun beriladi, shuning uchun u qancha mashq qilganingizni koʻrsatadi.')}</p></details>
      <div class="gmback"><button class="pri" data-go="home">${I('house')}${T2('Back to today', 'Bugungi rejaga qaytish')}</button></div></div>`;
    bindChest(app);
    if (keep !== 1 && window.scrollTo) scrollTo(0, 0);
  };
  /* Pa = Thursday: DAY() 0 was a Thursday, so (d % 7) 0 → Thursday */

  /* Men sheet + profile entry */
  function sheetItem() {
    const th = document.querySelector('#psheet .shl'); const s = document.getElementById('psheet');
    if (!th || !s || s.dataset.k !== 'me' || document.getElementById('shGm') || !me() || !G) return;
    const n = LV(G.xp);
    th.insertAdjacentHTML('afterbegin', `<button class="shi shgm" id="shGm" data-go="yutuqlar" style="--c:#7c5cff"><span class="dic">${I('medal')}</span><span><b>${T2('XP and badges', 'XP va nishonlar')}</b><small>${T2(`${G.xp} XP · ${Object.keys(G.b).length} badges`, `${G.xp} XP · ${Object.keys(G.b).length} nishon`)}</small></span></button>`);
  }

  /* ---------- start ---------- */
  let started = false;
  function start() {
    if (started || typeof store === 'undefined') return; started = true; hook();
    const app = document.getElementById('app');
    let t = 0; const onPage = () => { clearTimeout(t); t = setTimeout(() => { hook(); inject(); if (cv() === 'home') daily() }, 60) };
    if (app) new MutationObserver(onPage).observe(app, { childList: true });
    new MutationObserver(sheetItem).observe(document.body, { childList: true, subtree: true });
    onPage();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else setTimeout(start, 0);
  addEventListener('load', () => { start(); hook() }); addEventListener('mod', () => { if (started) hook() });
  window.prepGame = { get: () => G, add, LV, stats };
})();
