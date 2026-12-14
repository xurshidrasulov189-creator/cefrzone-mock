/* Progress sync: keeps the student's progress (mistake book, level map, streak, words, Today's 20 min,
   test results...) on the server by student ID, so it comes back on a new phone, after clearing the cache,
   or when switching between Telegram and the browser. Server: student_state + st_state_get / st_state_put
   (free-fixes/sync_and_reset.sql). Until that SQL is run, this does nothing.
   Other code can add keys: window.SYNC_KEYS.push('name') (name without the mls_ prefix). */
(function () {
  const KEYS = window.SYNC_KEYS = window.SYNC_KEYS || [];
  ['mbook', 'lvl', 'patt', 'today', 'onb', 'onbi', 'onbd', 'plv', 'pdays', 'plast', 'rdwords', 'srs', 'fbphr',
    'rdbest', 'lsbest', 'wrdone', 'wrdrill', 'wrbuild', 'grDone', 'grBand', 'grWr', 'arDone', 'arLvl', 'shdone',
    'pcdone', 'done', 'history', 'calc', 'expts', 'news_seen', 'used', 'freeze'].forEach(k => { if (!KEYS.includes(k)) KEYS.push(k) });
  const P = 'mls_', has = k => KEYS.includes(k);
  const raw = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem;
  const lg = k => { try { return raw.call(localStorage, k) } catch (e) { return null } };
  const ls = (k, v) => { try { rawSet.call(localStorage, k, v) } catch (e) { } };
  const meta = () => { try { return JSON.parse(lg(P + 'symeta') || '{}') } catch (e) { return {} } };
  const dirty = () => { try { return JSON.parse(lg(P + 'sydirty') || '{}') } catch (e) { return {} } };
  let off = false, busy = false, timer = 0, lastPull = 0;
  const me = () => { try { return typeof ME === 'function' ? ME() : null } catch (e) { return null } };
  const ready = () => { const m = me(); return !off && m && m.sid && m.pin && typeof cloudOn === 'function' && cloudOn() };

  function mark(k) {
    const d = dirty(); d[k] = 1; ls(P + 'sydirty', JSON.stringify(d));
    clearTimeout(timer); timer = setTimeout(push, 5000);
  }
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === localStorage && typeof k === 'string' && k.startsWith(P) && has(k.slice(3))) mark(k.slice(3));
  };
  Storage.prototype.removeItem = function (k) {
    rawDel.call(this, k);
    if (this === localStorage && typeof k === 'string' && k.startsWith(P) && has(k.slice(3))) mark(k.slice(3));
  };

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  function merge(srv, loc) {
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
    const m = me(), data = {};
    for (const k of ks) { const v = lg(P + k); try { data[k] = v == null ? null : JSON.parse(v) } catch (e) { data[k] = null } }
    busy = true;
    try {
      const r = await rpc('st_state_put', { p_sid: m.sid, p_pin: m.pin, p_data: data });
      const mt = meta(), d2 = dirty();
      for (const k of ks) { if (r && r[k]) mt[k] = r[k]; if (lg(P + k) === (data[k] == null ? null : JSON.stringify(data[k]))) delete d2[k] }
      ls(P + 'symeta', JSON.stringify(mt)); ls(P + 'sydirty', JSON.stringify(d2));
    } catch (e) { if (typeof stNoFn === 'function' && stNoFn(e.message)) off = true }
    finally { busy = false }
  }

  async function pull() {
    if (!ready() || busy) return; const m = me();
    lastPull = Date.now();
    if (lg(P + 'sysid') !== m.sid) { ls(P + 'symeta', '{}'); ls(P + 'sysid', m.sid) }  // another account on this device: merge once
    let srv; busy = true;
    try { srv = await rpc('st_state_get', { p_sid: m.sid, p_pin: m.pin }) }
    catch (e) { if (typeof stNoFn === 'function' && stNoFn(e.message)) off = true; busy = false; return }
    busy = false; if (!srv || typeof srv !== 'object') return;
    const mt = meta(), d = dirty(); let changed = 0;
    for (const k of KEYS) {
      const s = srv[k], lv = lg(P + k);
      if (!s) { if (lv != null && !mt[k]) d[k] = 1; continue }
      if (d[k] && mt[k]) continue;                     // changed here since the last sync: this device wins
      if (mt[k] && s.t <= mt[k]) continue;             // nothing new on the server
      let v = s.v;
      if (!mt[k] && lv != null) { try { const loc = JSON.parse(lv); v = merge(s.v, loc); if (JSON.stringify(v) !== JSON.stringify(s.v)) d[k] = 1 } catch (e) { } }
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
