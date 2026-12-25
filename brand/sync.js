/* Progress sync: keeps the student's progress (mistake book, level map, streak, words, Today's 20 min,
   test results...) on the server by student ID, so it comes back on a new phone, after clearing the cache,
   or when switching between Telegram and the browser. Server: student_state + st_state_get / st_state_put
   (free-fixes/sync_and_reset.sql). Until that SQL is run, this does nothing.
   Other code can add keys: window.SYNC_KEYS.push('name') (name without the mls_ prefix). */
(function () {
  const KEYS = window.SYNC_KEYS = window.SYNC_KEYS || [];
  ['mbook', 'lvl', 'patt', 'today', 'onb', 'onbi', 'onbd', 'plv', 'pdays', 'plast', 'rdwords', 'srs', 'fbphr',
    'rdbest', 'lsbest', 'wrdone', 'wrdrill', 'wrbuild', 'grDone', 'grBand', 'grWr', 'arDone', 'arLvl', 'shdone',
    'pcdone', 'done', 'history', 'calc', 'expts', 'news_seen', 'used', 'freeze',
    /* 2026-12-15 audit: progress keys that were only on this device. gx = XP, levels, badges, quests, chests (game.js);
       lstrat = Listening strategy lessons done; hwvbest = homework word-game best; minilv = mini level check result (orbit.js);
       unl_ex = full home unlocked (prep.js); wplv = Soʻz yoʻli level (wordpath.js). Others (chk, chksn, frz, exam, certs) are
       added by check.js / grow.js. Server rules (fix_1214b.sql st_state_put): names letters/_ only (no digits), max 48 keys,
       300 KB per key, 1.5 MB per student; the site now uses 45 keys (avatar added 2026-12-20 by ux.js, cont = the unfinished test 2026-12-26 by prep.js). Not synced on purpose: login/session (student, cloud,
       meCache, lastName, lastPhone, authMode, loginMode), admin (pinhash, settings, apikey, admdev, ad*), device ids and
       analytics (dev, demodev, src, cnt, first_at), caches (news_cache, tests, week), UI prefs (theme, lang, sfx, tdeck, duelK,
       duelP, shmode, arfs, rdfs, auOff, auGC, appHide, secLater, sfree_x, tip_*), tests in progress (rdcur, lscur, wrcur, wrpre, route). */
    'gx', 'lstrat', 'hwvbest', 'minilv', 'unl_ex', 'wplv', 'cont'].forEach(k => { if (!KEYS.includes(k)) KEYS.push(k) });
  const P = 'mls_', has = k => KEYS.includes(k);
  const raw = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem;
  const lg = k => { try { return raw.call(localStorage, k) } catch (e) { return null } };
  const ls = (k, v) => { try { rawSet.call(localStorage, k, v) } catch (e) { } };
  const meta = () => { try { return JSON.parse(lg(P + 'symeta') || '{}') } catch (e) { return {} } };
  const dirty = () => { try { return JSON.parse(lg(P + 'sydirty') || '{}') } catch (e) { return {} } };
  let off = false, busy = false, timer = 0, lastPull = 0, got = '', ep = 0; /* ep grows when an account leaves this device: a request that started before it must not write after it */
  const me = () => { try { return typeof ME === 'function' ? ME() : null } catch (e) { return null } };
  const ready = () => { const m = me(); return !off && m && m.sid && m.pin && typeof cloudOn === 'function' && cloudOn() };

  function mark(k) {
    const d = dirty(); d[k] = 1; ls(P + 'sydirty', JSON.stringify(d));
    clearTimeout(timer); timer = setTimeout(push, 5000);
  }
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && k === P + 'student') { try { enter((JSON.parse(v) || {}).sid) } catch (e) { } }
    if (this === localStorage && typeof k === 'string' && k.startsWith(P) && FLOOR[k.slice(P.length)] !== undefined) {
      try { v = JSON.stringify(MERGE[k.slice(P.length)](FLOOR[k.slice(P.length)], JSON.parse(v))) } catch (e) { }
    }
    rawSet.call(this, k, v);
    if (this === localStorage && typeof k === 'string' && k.startsWith(P) && has(k.slice(P.length))) mark(k.slice(P.length));
  };
  Storage.prototype.removeItem = function (k) {
    rawDel.call(this, k);
    if (this === localStorage && typeof k === 'string' && k.startsWith(P) && has(k.slice(P.length))) mark(k.slice(P.length));
  };

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  /* game XP (gx): game.js keeps its copy in memory and writes the whole object back, so a plain "newest wins" could drop
     XP or badges earned on the other phone. Both copies are merged field by field and nothing ever goes down. */
  const mx = (a, b) => Math.max(+a || 0, +b || 0);
  function mergeGx(s, l) {
    if (!isObj(s)) return l; if (!isObj(l)) return s;
    const o = Object.assign({}, s, l), num = (a, b) => { const r = {}; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) r[k] = mx((a || {})[k], (b || {})[k]); return r };
    o.xp = mx(s.xp, l.xp); o.qd = mx(s.qd, l.qd); o.c = num(s.c, l.c); o.log = num(s.log, l.log);
    o.b = Object.assign({}, s.b, l.b); for (const k in (s.b || {})) if (l.b && l.b[k]) o.b[k] = Math.min(s.b[k], l.b[k]);
    o.ms = Object.assign({}, s.ms, l.ms);
    o.seen = [...new Set([...(Array.isArray(s.seen) ? s.seen : []), ...(Array.isArray(l.seen) ? l.seen : [])])];
    const newer = (a, b) => (a && b ? ((+b.day || 0) > (+a.day || 0) ? b : a) : a || b);
    o.q = newer(l.q, s.q); o.d = newer(l.d, s.d);
    return o;
  }
  const atOf = v => { const a = +v.at || 0; return a > Date.now() + 864e5 ? 0 : a }; /* a phone with a wrong clock must not win for ever */
  const newest = (a, b) => (!isObj(a) ? b : !isObj(b) ? a : atOf(b) >= atOf(a) ? b : a);
  const MERGE = { gx: mergeGx, cont: newest };

  /* ---------- values from the server are checked before they are stored (2026-12-24) ----------
     student_state keeps any JSON the account sent, and pages print parts of it. A value of the wrong type is ignored,
     numbers must be numbers, and "<" that could open a tag is replaced in every text. */
  const ARR = ' patt pdays rdwords fbphr news_seen frz certs chk history ', NUM = ' onbi unl_ex chksn ', STR = ' grBand arLvl wplv plv exam ',
    NLEAF = ' wrdrill pdays frz ', OBJ = ' mbook lvl today onb onbd plast srs rdbest lsbest wrdone wrdrill wrbuild grDone grWr arDone shdone pcdone done calc expts used freeze gx lstrat hwvbest minilv cont ';
  const inL = (L, k) => L.indexOf(' ' + k + ' ') >= 0, tx = s => s.replace(/<(?=[a-z!/?])/gi, '‹');
  function deep(v, num, lv) {
    if (typeof v === 'string') return num ? (v !== '' && isFinite(+v) ? +v : 0) : tx(v);
    if (!v || typeof v !== 'object') return v; if (lv > 12) return null;
    if (Array.isArray(v)) return v.map(x => deep(x, num, lv + 1));
    const o = {}; for (const k of Object.keys(v)) if (k !== '__proto__') o[tx(k)] = deep(v[k], num, lv + 1); return o;
  }
  function clean(k, v) { /* undefined = not usable */
    if (v === null) return null;
    if (k === 'avatar') return typeof v === 'string' && /^[\w-]+\|(data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]*)?$/.test(v) ? v : undefined;
    if (inL(NUM, k)) return v === true ? 1 : isFinite(+v) ? +v : undefined;
    if (inL(STR, k)) return typeof v === 'number' ? v : typeof v === 'string' && /^[\w .+-]{0,20}$/.test(v) ? v : undefined;
    if (inL(ARR, k)) { if (!Array.isArray(v)) return undefined; if (k === 'certs') return v.filter(x => typeof x !== 'string' || /^[A-Za-z0-9-]+$/.test(x)).map(x => deep(x, false, 0)) }
    else if (inL(OBJ, k) && !isObj(v)) return undefined;
    if (k === 'mbook' && !isObj(v.items)) return undefined;
    return deep(v, inL(NLEAF, k), 0);
  }

  /* ---------- an account leaves this device: log out, or another student logs in on the same phone (2026-12-24) ----------
     Before, the first student's words, mistakes and level stayed on the phone: the next one saw them and they were merged into
     the second account. Now everything of that student is put aside in mls_sya_<sid>, removed from the pages, sent to the server
     once more (what was not sent yet), and it comes back when the same student logs in here again. */
  const LOCAL = ['rdme', 'meCache', 'rdcur', 'lscur', 'wrcur', 'wrpre', 'wrheld', 'route', 'pmPlanD', 'hwg', 'hwck', 'gwme', 'gwday', 'frzmax', 'smCur', 'tgok', 'examPend', 'mineDay', 'lastTest', 'lastres', 'contd', 'botn', 'botNext', 'payAgain', 'pmNew', 'pmExt', 'qk', 'yol', 'spoth'];
  const BOX = P + 'sya_', DRAFT = /^mls_hw(wr|sc|dt|cel|px|pxt|pxf)_/;
  const lk = () => { const o = []; try { for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)) } catch (e) { } return o };
  const rm = k => { try { rawDel.call(localStorage, k) } catch (e) { } };
  function pack(sid) { /* put aside + clear; returns the box */
    const b = { at: Date.now(), d: {}, x: {}, dirty: dirty(), meta: meta() };
    for (const k of KEYS) { const v = lg(P + k); if (v != null) { b.d[k] = v; rm(P + k) } }
    for (const k of LOCAL) { const v = lg(P + k); if (v != null) { b.x[P + k] = v; rm(P + k) } }
    lk().filter(k => DRAFT.test(k)).forEach(k => { b.x[k] = lg(k); rm(k) });
    delete b.x[P + 'meCache']; delete b.x[P + 'rdme']; delete b.x[P + 'lastres'];
    rm(P + 'symeta'); rm(P + 'sydirty'); rm(P + 'sysid'); for (const k in FLOOR) delete FLOOR[k];
    ep++; busy = false; clearTimeout(timer);
    try { const g = window.prepGame && prepGame.get(); if (g) { for (const k in g) delete g[k]; Object.assign(g, { xp: 0, log: {}, b: {}, c: {}, d: { day: Math.floor((Date.now() + 5 * 36e5) / 864e5) }, q: null, qd: 0, ms: {}, seen: [], v: 1 }) } } catch (e) { } /* game.js keeps XP in memory */
    const old = lk().filter(k => k.indexOf(BOX) === 0 && k !== BOX + sid); /* at most 4 put-aside students */
    if (old.length > 3) old.map(k => { let a = 0; try { a = JSON.parse(lg(k)).at } catch (e) { } return [a, k] }).sort((a, c) => a[0] - c[0]).slice(0, old.length - 3).forEach(z => rm(z[1]));
    ls(BOX + sid, JSON.stringify(b)); return b;
  }
  /* send what the server does not have yet with the old key, then keep only the things that live on this device */
  async function sendBox(sid, pin, b) {
    const data = {}, keep = {}; let n = 0; const ks = Object.keys(b.d).filter(k => b.dirty[k] || !b.meta[k]);
    for (const k of ks) { if (k === 'avatar' && b.d[k].indexOf('"' + sid + '|') !== 0) continue; if (!b.meta[k] && got !== sid) { keep[k] = b.d[k]; continue } /* the server copy was never read here: merge at the next login, never overwrite */ try { data[k] = JSON.parse(b.d[k]); n++ } catch (e) { } }
    if (n) { if (off || !pin || typeof rpcOnce_ !== 'function') return false; await rpcOnce_('st_state_put', { p_sid: sid, p_pin: pin, p_data: data }) }
    if (lg(BOX + sid) == null) return true; /* the same student is already back */
    if (Object.keys(b.x).length || Object.keys(keep).length) { const dk = {}; for (const k in keep) dk[k] = 1; ls(BOX + sid, JSON.stringify({ at: b.at, d: keep, x: b.x, dirty: dk, meta: {} })) } else rm(BOX + sid);
    return true;
  }
  const rpcOnce_ = (fn, a) => (window.rpcOnce || rpc)(fn, a, 15000);
  window.syncLeave = function (m) {
    const sid = lg(P + 'sysid') || (m && m.sid) || ''; if (!sid) return Promise.resolve(false);
    const b = pack(sid), own = m && m.sid === sid && typeof cloudOn === 'function' && cloudOn();
    return (own ? sendBox(sid, m.pin, b) : Promise.resolve(false)).catch(() => false);
  };
  function enter(sid) { /* called just before mls_student is written */
    if (!sid) return; const old = lg(P + 'sysid');
    if (old && old !== sid) { let m = null; try { m = JSON.parse(lg(P + 'student') || 'null') } catch (e) { } window.syncLeave(m && m.sid === old ? m : null) }
    const j = lg(BOX + sid); if (!j) return; let b; try { b = JSON.parse(j) } catch (e) { return rm(BOX + sid) }
    const d = Object.assign({}, dirty()), mt = {};
    for (const k in b.d) {
      const now = lg(P + k); if (now == null) { ls(P + k, b.d[k]); if (b.dirty[k]) d[k] = 1; if (b.meta[k]) mt[k] = b.meta[k]; continue }
      try { ls(P + k, JSON.stringify(merge(JSON.parse(b.d[k]), JSON.parse(now), k))); d[k] = 1 } catch (e) { } /* something was done here as a guest: both are kept */
    }
    for (const k in b.x) if (lg(k) == null) ls(k, b.x[k]);
    ls(P + 'sydirty', JSON.stringify(d)); ls(P + 'symeta', JSON.stringify(mt)); ls(P + 'sysid', sid); rm(BOX + sid); ep++; busy = false;
    live(b.d.gx);
  }
  const live = j => { try { const g = window.prepGame && prepGame.get(), v = typeof j === 'string' ? JSON.parse(lg(P + 'gx')) : j; if (g && isObj(v)) Object.assign(g, mergeGx(JSON.parse(JSON.stringify(v)), g)) } catch (e) { } };
  const FLOOR = {};   // the last server copy of a MERGE key this session: a later write on this device is merged with it
  function merge(srv, loc, k) {
    if (MERGE[k]) return MERGE[k](srv, loc);
    if (isObj(srv) && isObj(loc)) return Object.assign({}, srv, loc);
    if (Array.isArray(srv) && Array.isArray(loc)) {
      const seen = new Set(srv.map(x => JSON.stringify(x))), out = srv.slice();
      for (const x of loc) { const j = JSON.stringify(x); if (!seen.has(j)) { seen.add(j); out.push(x) } }
      return out.slice(-800);
    }
    return srv;
  }

  async function push() {
    if (!ready() || busy) return; const d = dirty(), ks = Object.keys(d).filter(has); if (!ks.length) return;
    const m = me(), data = {}, e0 = ep;
    for (const k of ks) { const v = lg(P + k); try { data[k] = v == null ? null : JSON.parse(v) } catch (e) { data[k] = null } }
    /* profile photo (ux.js): "<sid>|data:…" goes only to the account it was made for, never to another account on a shared phone */
    if (typeof data.avatar === 'string' && !data.avatar.startsWith(m.sid + '|')) { delete data.avatar; const d0 = dirty(); delete d0.avatar; ls(P + 'sydirty', JSON.stringify(d0)); ks.splice(ks.indexOf('avatar'), 1); if (!ks.length) return }
    busy = true;
    try {
      const r = await rpc('st_state_put', { p_sid: m.sid, p_pin: m.pin, p_data: data });
      if (ep !== e0) return;
      const mt = meta(), d2 = dirty();
      for (const k of ks) { if (r && r[k]) mt[k] = r[k]; if (lg(P + k) === (data[k] == null ? null : JSON.stringify(data[k]))) delete d2[k] }
      ls(P + 'symeta', JSON.stringify(mt)); ls(P + 'sydirty', JSON.stringify(d2));
    } catch (e) { if (typeof stNoFn === 'function' && stNoFn(e.message)) off = true }
    finally { if (ep === e0) busy = false }
  }

  async function pull() {
    if (!ready() || busy) return; const m = me();
    lastPull = Date.now();
    if (lg(P + 'sysid') !== m.sid) { ls(P + 'symeta', '{}'); ls(P + 'sysid', m.sid) }  // another account on this device: merge once
    let srv; busy = true; const e0 = ep;
    try { srv = await rpc('st_state_get', { p_sid: m.sid, p_pin: m.pin }) }
    catch (e) { if (typeof stNoFn === 'function' && stNoFn(e.message)) off = true; if (ep === e0) busy = false; return }
    if (ep !== e0) return; /* another account opened meanwhile */
    got = m.sid;
    busy = false; if (!srv || typeof srv !== 'object') return;
    const mt = meta(), d = dirty(); let changed = 0;
    for (const k of KEYS) {
      const s = srv[k], lv = lg(P + k);
      if (!s) { if (lv != null && !mt[k]) d[k] = 1; continue }
      if (d[k] && mt[k]) continue;                     // changed here since the last sync: this device wins
      if (mt[k] && s.t <= mt[k]) continue;             // nothing new on the server
      const sv = clean(k, s.v); if (sv === undefined) { if (lv != null) d[k] = 1; mt[k] = s.t; continue } /* broken value on the server: the one here stays */
      let v = sv;
      if ((!mt[k] || MERGE[k]) && lv != null) { try { const loc = JSON.parse(lv); v = merge(sv, loc, k); if (JSON.stringify(v) !== JSON.stringify(s.v)) d[k] = 1 } catch (e) { } }
      if (MERGE[k]) { FLOOR[k] = v; if (k === 'gx') live(v) }
      const j = JSON.stringify(v); if (j !== lv) { ls(P + k, j); changed++ }
      mt[k] = s.t;
    }
    ls(P + 'symeta', JSON.stringify(mt)); ls(P + 'sydirty', JSON.stringify(d));
    if (Object.keys(d).length) { clearTimeout(timer); timer = setTimeout(push, 1500) }
    const cv = window.__curView ? __curView() : '';
    if (changed && !document.querySelector('.rx') && typeof go === 'function' && ['home', 'plan', 'mistakes', 'map', 'score', 'words', 'today', 'level', 'reading', 'listening', 'writing', 'grammar', 'articles'].includes(cv)) {
      try { go(cv) } catch (e) { }
    }
  }
  window.syncNow = () => pull().then(push);

  setTimeout(() => window.syncNow().catch(() => { }), 2500);
  let sidSeen = (me() || {}).sid || '';
  /* a new login: checked on every page change (login always ends with go()), on tab return and when another tab logs in
     (2026-12-14, was a 3 s timer that ran forever) */
  const sidCheck = () => { if (document.hidden) return; const s = (me() || {}).sid || ''; if (s && s !== sidSeen) { sidSeen = s; window.syncNow().catch(() => { }); return true } sidSeen = s };
  if (window.onRoute) window.onRoute(sidCheck, true);
  addEventListener('storage', e => { if (!e.key || e.key === 'mls_student') sidCheck() });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') push().catch(() => { });
    else if (!sidCheck() && Date.now() - lastPull > 60000) window.syncNow().catch(() => { });
  });
})();
