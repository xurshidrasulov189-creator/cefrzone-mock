/* CEFR ZONE — Listening section: practice by part, full mocks with the real exam audio flow, explanations with the
   transcript and "listen to this moment", word lists, downloads, Premium tests, teacher results.
   Loaded after reading/reading.js (uses its CSS, RD and rdState for the Premium flag) and before the main script;
   uses the main script's helpers (exported to window) at call time: app, $, T, esc, rpc, ME, setMe, store, go, alertBox,
   skel, anim, cloudOn, isT, tpw, cefr, LANG. */
const LS = { n: 70, cache: {}, me: null, E: null, timer: 0, au: null };
const LS_P = {
  1: { en: 'Short replies', uz: 'Qisqa javoblar', d: ['Choose the best reply', 'Eng mos javobni tanlang'], lv: 'A2–B1', ic: '💬' },
  2: { en: 'Note completion', uz: 'Eslatmani toʻldirish', d: ['A talk: write a word or number', 'Nutq: soʻz yoki son yozing'], lv: 'B1', ic: '📝' },
  3: { en: 'Matching speakers', uz: 'Soʻzlovchilarni moslash', d: ['Four people, six options', 'Toʻrt kishi, olti variant'], lv: 'B1–B2', ic: '👥' },
  4: { en: 'Map labelling', uz: 'Xaritani belgilash', d: ['Find the places on the map', 'Joylarni xaritada toping'], lv: 'B2', ic: '🗺️' },
  5: { en: 'Three conversations', uz: 'Uchta suhbat', d: ['Multiple choice A, B or C', 'A, B yoki C ni tanlang'], lv: 'B2–C1', ic: '🎙️' },
  6: { en: 'Lecture: sentence completion', uz: 'Maʼruza: gapni toʻldirish', d: ['One word for each gap', 'Har bir boʻshliqqa bitta soʻz'], lv: 'C1', ic: '🎓' },
};
const LS_C = { 1: 'var(--a2)', 2: 'var(--b1)', 3: 'var(--b2)', 4: '#d97706', 5: 'var(--c1)', 6: 'var(--plum)' };
const lsPN = p => (LANG() !== 'uz' ? LS_P[p].en : LS_P[p].uz);
const lsFree = () => (RD.cfg?.free ?? 3);
const lsLocked = n => ((n > lsFree() && !RD.me?.premium) || premOver(n)) && n !== window.WEEK?.l && !(window.hwRlOpen && hwRlOpen('l', n)); // WEEK: this week's free mock (brand/week.js)
const lsFmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
const lsAfter = 180; /* seconds to check answers after the last recording in a mock */
function lsStop() { try { window.speechSynthesis?.cancel() } catch (e) { } clearTimeout(LS.wT); LS.req = null; document.querySelector('.laerr')?.remove(); clearInterval(LS.timer); LS.timer = 0; LS.stopAt = 0; if (LS.au) { LS.au.pause(); LS.au.onended = LS.au.ontimeupdate = null } document.body.classList.remove('rdx-on') }

/* ---------- data ---------- */
async function lsState(force) {
  await rdState(force).catch(() => { });
  const me = ME();
  if (!me || !cloudOn()) { LS.me = null; return }
  if (!force && LS.offAt && Date.now() - LS.offAt < 6e4) return; /* no answer a moment ago: do not wait again on every page */
  if (force || !LS.me || LS.me._sid !== me.sid) {
    try { LS.me = Object.assign(await rpc('listening_me', { p_sid: me.sid, p_pin: me.pin }) || {}, { _sid: me.sid }); LS.offAt = 0 } catch (e) { LS.me = null; LS.offAt = e.net ? Date.now() : 0 }
  }
}
async function lsLoad(n) {
  if (LS.cache[n]) return LS.cache[n];
  let t;
  if (n <= 3) { const r = await getFile('listening/t' + n + '.json'); t = await r.json() }
  else {
    let key;
    if (isT() && tpw()) key = await rpc('t_listening_key', { pw: tpw(), p_test: n });
    else { const me = ME(); if (!me) { const e = new Error('login'); e.code = 'login'; throw e } key = window.hwRlOpen && hwRlOpen('l', n) && (!RD.me?.premium || premOver(n)) ? await rpc('hw_rl_key', { p_sid: me.sid, p_pin: me.pin, p_sec: 'l', p_test: n }) : await rpc('listening_key', { p_sid: me.sid, p_pin: me.pin, p_test: n }) }
    if (!key) throw new Error('no key');
    const r = await getFile('listening/t' + n + '.enc');
    const [iv, ct] = (await r.text()).trim().split('.');
    const k = await crypto.subtle.importKey('raw', b64u8(key), 'AES-GCM', false, ['decrypt']);
    t = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(iv) }, k, b64u8(ct))));
  }
  LS.cache[n] = t; return t;
}
const lsKey = (n, m, p) => n + ':' + m + ':' + (m === 'part' ? p : 0);
function lsBest(n, m, p) {
  const L = store.get('lsbest', {}), k = lsKey(n, m, p); let b = L[k] || null;
  for (const d of LS.me?.done || []) if (d.t === n && d.m === m && (m !== 'part' || d.p === p) && (!b || d.c > b.c)) b = { c: d.c, n: d.n };
  return b && { c: +b.c || 0, n: +b.n || 0 };
}
function lsSaveLocal(n, m, p, c, tot) { const L = store.get('lsbest', {}), k = lsKey(n, m, p); if (!L[k] || L[k].c < c) L[k] = { c, n: tot, at: Date.now() }; store.set('lsbest', L) }
const lsQs = P => { const r = []; for (let i = P.q[0]; i <= P.q[1]; i++) r.push(i); return r };
const lsPartOf = (t, q) => t.parts.find(P => q >= P.q[0] && q <= P.q[1]);

/* ---------- answers ---------- */
const lsNorm = s => String(s || '').toLowerCase().replace(/[‘’`]/g, "'").replace(/^(a|an|the) /, '').replace(/[".,;:!?()£$]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
function lsOk(t, q, v) { const A = t.ans[q]; if (!A || v == null || v === '') return false; const nv = lsNorm(v); return A.a.some(a => lsNorm(a) === nv) || lsClockOk(t, q, v) }
/* clock times: "7", "7:00", "7.00", "7 am", "seven o'clock" are the same answer when the gap is a time.
   It is a time when the key or the words around the gap say so, or it is one of the gaps checked by hand on 2026-12-24 (test: question). */
const LS_CLK = { 13: 9, 16: 12, 17: 10, 19: 14, 20: 10, 23: 10, 26: 10, 27: 10, 31: 9, 33: 14, 54: 10, 56: 10, 62: 12, 63: 13 };
const LS_HR = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
function lsClock(s) { /* → { h, m, ap: 'a' | 'p' | '', c: written like a clock } or null */
  const x = /^(?:at )?(\d{1,2}|[a-z]+)(?:\s*[:.]\s*(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|o['’‘`ʼ]?\s?clock)?\.?$/.exec(String(s || '').toLowerCase().trim()); if (!x) return null;
  const h = /^\d/.test(x[1]) ? +x[1] : LS_HR.indexOf(x[1]) + 1, m = +(x[2] || 0); if (h < 1 || h > 24 || m > 59) return null;
  return { h, m, ap: /^[ap]\.?\s?m/.test(x[3] || '') ? x[3][0] : '', c: !!(x[2] || x[3]) };
}
function lsClockOk(t, q, v) {
  const mine = lsClock(v); if (!mine) return false;
  const K = t.ans[q].a.map(lsClock).filter(Boolean); if (!K.length) return false;
  const P = lsPartOf(t, +q), L = ((P && P.lines) || []).map(l => l.t || '').find(l => l.includes('{{' + q + '}}')) || '', near = L.split('{{' + q + '}}')[1] || '';
  const ap = (/^\s*([ap])\.?\s?m\b/i.exec(near) || [])[1] || (K.find(k => k.ap) || {}).ap || '';
  if (!(LS_CLK[t.id] === +q || K.some(k => k.c) || ap || /^\s*o['’]?\s?clock/i.test(near))) return false;
  return !(ap && mine.ap && ap.toLowerCase() !== mine.ap) && K.some(k => k.h === mine.h && k.m === mine.m);
}
const lsAns = (t, q) => (t.ans[q]?.a || []).slice(0, 3).join(' / ');
function lsOptText(t, q, k) { const P = lsPartOf(t, q); if (!P || !k) return ''; const qq = (P.qs || []).concat(...(P.groups || []).map(g => g.qs)).find(x => x.n === +q); const o = (qq?.opts || P.opts || []).find(o => o.k === k); return o ? k + ' — ' + o.text : k }
const lsShow = (t, q, v) => /^[A-J]$/.test(v || '') ? lsOptText(t, q, v) : v;

/* ---------- map: drawn from data as a real-looking plan (ground, roads, trees, water, roofs, doors, compass, legend), or a picture from the real paper ---------- */
const LS_MAPTH = {
  park: { g: '#e4efd3', gp: 'grass', tree: .55, roofs: ['#c98b6b', '#b9795c', '#d6a07c', '#a87a62'], kind: 'o' },
  garden: { g: '#e6f0d6', gp: 'grass', tree: .5, roofs: ['#d49a72', '#c4856a', '#e0b08a'], kind: 'o', flowers: 1 },
  zoo: { g: '#e2ecc9', gp: 'grass', tree: .65, roofs: ['#b98a5a', '#a6764b', '#c99b68'], kind: 'o' },
  farm: { g: '#eaeccd', gp: 'field', tree: .3, roofs: ['#b5553f', '#a34a36', '#c26a4f'], kind: 'o' },
  vine: { g: '#efe8cc', gp: 'field', tree: .05, rows: 1, roofs: ['#c47a55', '#b5553f', '#d39a6e'], kind: 'o' },
  town: { g: '#eeeae3', gp: 'pave', tree: .22, roofs: ['#9aa3b5', '#b6a08f', '#a8927f', '#8f9aab'], kind: 'o' },
  coast: { g: '#f3ead2', gp: 'sand', tree: .18, roofs: ['#5f9fb8', '#e0a96d', '#7fb6c9', '#d98f6a'], kind: 'o', palm: 1 },
  snow: { g: '#f2f6fa', gp: 'snow', tree: .3, roofs: ['#8a5a44', '#6f4a3a', '#9b6a50'], kind: 'o', pine: 1 },
  mount: { g: '#e3ead6', gp: 'grass', tree: .45, roofs: ['#8a5a44', '#7a5a4a', '#a06c50'], kind: 'o', pine: 1 },
  campus: { g: '#e8eedf', gp: 'grass', tree: .35, roofs: ['#b9a48c', '#a99a8c', '#c7ad8f', '#9fa6b4'], kind: 'o' },
  indoor: { g: '#f6f1e8', gp: 'tile', kind: 'i', rooms: ['#fffdf8', '#fbf6ee', '#f8f3ff', '#f3f8fb'] },
  ship: { g: '#eef3f7', gp: 'plank', kind: 'i', rooms: ['#ffffff', '#f6fafc', '#fbf7f1'] }
};
const LS_ICON = [[/toilet|wc\b/i, '🚻'], [/caf|coffee|restaurant|canteen|food|snack|kitchen/i, '☕'], [/supermarket|shop|store/i, '🛍️'], [/info|tourist office|reception/i, 'ℹ️'], [/lift|elevator/i, '🛗'], [/car park|parking/i, '🅿️'], [/library|book/i, '📚'], [/sports? hall|gym/i, '🏀'], [/hotel/i, '🏨'], [/school/i, '🏫'], [/platform|station/i, '🚆'], [/pier|harbour|quay|marina/i, '⚓'], [/fountain/i, '⛲'], [/playground/i, '🛝'], [/picnic/i, '🧺'], [/stage|theatre|seats/i, '🎭'], [/chairlift|ski/i, '🚡'], [/beach/i, '🏖️'], [/cloak/i, '🧥'], [/pharmacy/i, '💊'], [/sundial/i, '🕰️'], [/court|pitch/i, '🎾'], [/office/i, '💼'], [/lake|pond|sea|river/i, ''], [/visitor centre|ticket/i, '🎟️'], [/church|abbey/i, '⛪'], [/meadow|field|lawn|woodland/i, '']];
let lsMapN = 0;
function lsRng(s) { let h = 1779033703; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19; return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
function lsBlob(x, y, w, h, rnd, k = 14) { // organic outline for lakes and woods
  const cx = x + w / 2, cy = y + h / 2, pts = [];
  for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2, f = .86 + rnd() * .14; pts.push([cx + Math.cos(a) * w / 2 * f, cy + Math.sin(a) * h / 2 * f]) }
  let d = ''; for (let i = 0; i < k; i++) { const p = pts[i], q = pts[(i + 1) % k], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += (i ? '' : `M${((pts[k - 1][0] + p[0]) / 2).toFixed(2)} ${((pts[k - 1][1] + p[1]) / 2).toFixed(2)}`) + `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}` }
  return d + 'Z';
}
function lsMapSVG(M, title) {
  const id = 'lm' + (++lsMapN), th = Object.assign({}, LS_MAPTH[M.th] || LS_MAPTH[/floor|hall|museum|hospital|terminal|centre:|cinema|books|deck|airport|station|theatre|office|house/i.test(title || '') ? 'indoor' : 'park']), IN = th.kind === 'i'; if (M.fl) th.g = M.fl;
  const rnd = lsRng((title || '') + M.w + JSON.stringify(M.s.map(s => s.r)));
  const W = M.w, H = M.h, TOP = title ? 8 : 0, arrowLow = (M.a || []).some(a => a[1] + 7 > H), BOT = H + (arrowLow ? 8 : 1), FOOT = 9;
  const isR = c => c === 'road' || c === 'path', used = new Set();
  /* occupancy grid (1 unit cells) so trees and flowers only grow on free ground */
  const occ = new Uint8Array(W * H), mark = (x, y, w, h, v = 1) => { for (let j = Math.max(0, Math.floor(y)); j < Math.min(H, Math.ceil(y + h)); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(W, Math.ceil(x + w)); i++) occ[j * W + i] = v };
  const free = (x, y, r) => { for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1 || occ[j * W + i]) return false; return true };
  const ss = M.s || [];
  for (const s of ss) { const [x, y, w, h] = s.r; mark(x - 1, y - 1, w + 2, h + 2, s.c === 'green' && !s.k ? 2 : 1) }
  const LW = { road: 5, path: 2.6, river: 5, rail: 2, hedge: 1.6, wall: 1, fence: .8 };
  for (const L of (M.L || [])) { const p = L.p, r = (L.w || LW[L.c] || 2) / 2 + 1; for (let i = 0; i < p.length - 1; i++) for (let u = 0; u <= 1; u += .05) { const x = p[i][0] + (p[i + 1][0] - p[i][0]) * u, y = p[i][1] + (p[i + 1][1] - p[i][1]) * u; mark(x - r, y - r, 2 * r, 2 * r) } }
  for (const [x, y, s, f] of (M.t || [])) { const tw = String(s).length * (f || 2.6) * .58; mark(x - tw / 2 - 1, y - (f || 2.6) - 1, tw + 2, (f || 2.6) + 2.5) }
  for (const [x, y, , s] of (M.a || [])) { mark(x - 4, y - 4, 8, 8); if (s) { const tw = s.length * 1.6 + 4; mark(x - tw / 2, y + 3, tw, 6) } }
  const tree = (x, y, r) => th.pine ? `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx=".5" cy="${(r * .95).toFixed(2)}" rx="${(r * .8).toFixed(2)}" ry="${(r * .3).toFixed(2)}" fill="#000" opacity=".12"/><path d="M0 ${(-r * 1.3).toFixed(2)}L${(r * .85).toFixed(2)} ${(r * .8).toFixed(2)}H${(-r * .85).toFixed(2)}Z" fill="#3f7a4e"/><path d="M0 ${(-r * 1.3).toFixed(2)}L${(r * .85).toFixed(2)} ${(r * .8).toFixed(2)}H0Z" fill="#2f6340"/></g>`
    : th.palm ? `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx=".6" cy=".7" rx="${(r * .9).toFixed(2)}" ry="${(r * .35).toFixed(2)}" fill="#000" opacity=".12"/>${[0, 72, 144, 216, 288].map(d => `<ellipse rx="${(r * .95).toFixed(2)}" ry="${(r * .3).toFixed(2)}" cx="${(r * .6).toFixed(2)}" transform="rotate(${d + 20})" fill="#5d9a4a"/>`).join('')}<circle r="${(r * .25).toFixed(2)}" fill="#7a5a3a"/></g>`
      : `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx=".7" cy=".8" rx="${r.toFixed(2)}" ry="${(r * .8).toFixed(2)}" fill="#000" opacity=".13"/><circle r="${r.toFixed(2)}" fill="${['#6fa35a', '#5f964d', '#7bb065', '#5a8d4a'][Math.floor(rnd() * 4)]}"/><circle cx="${(-r * .3).toFixed(2)}" cy="${(-r * .3).toFixed(2)}" r="${(r * .45).toFixed(2)}" fill="#fff" opacity=".18"/></g>`;
  const grow = (x0, y0, w, h, p, rmin, rmax, inside) => { let o = ''; for (let y = y0 + 1.5; y < y0 + h - 1; y += 2.6) for (let x = x0 + 1.5 + (Math.round(y) % 2 ? 1.3 : 0); x < x0 + w - 1; x += 2.6) { if (rnd() > p) continue; const r = rmin + rnd() * (rmax - rmin), jx = x + (rnd() - .5) * 1.2, jy = y + (rnd() - .5) * 1.2; if (inside ? inside(jx, jy, r) : free(jx, jy, r)) { o += tree(jx, jy, r); if (!inside) mark(jx - r, jy - r, 2 * r, 2 * r) } } if (o) used.add('tree'); return o };
  /* patterns */
  const pat = `<defs>
<pattern id="${id}g" width="4" height="4" patternUnits="userSpaceOnUse">${th.gp === 'grass' ? '<path d="M1 3.2l.3-1M2.8 1.4l.3-1" stroke="#9bbf7f" stroke-width=".25" opacity=".7"/>' : th.gp === 'field' ? '<path d="M0 3.5H4" stroke="#d7dbb0" stroke-width=".5"/>' : th.gp === 'pave' ? '<path d="M0 0H4V4" fill="none" stroke="#e2ddd3" stroke-width=".25"/>' : th.gp === 'sand' ? '<circle cx="1" cy="1" r=".18" fill="#d9c79c"/><circle cx="3" cy="2.6" r=".15" fill="#d9c79c"/>' : th.gp === 'snow' ? '<circle cx="1.2" cy="1.4" r=".2" fill="#dbe6f0"/>' : th.gp === 'plank' ? '<path d="M0 3.9H4M2 0V2" stroke="#dde6ee" stroke-width=".25"/>' : '<path d="M0 0H4V4" fill="none" stroke="#ebe3d6" stroke-width=".3"/>'}</pattern>
<pattern id="${id}w" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M.5 2Q2 .8 3.5 2" fill="none" stroke="#fff" stroke-width=".3" opacity=".55"/></pattern>
<pattern id="${id}d" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2" stroke="#b9aec6" stroke-width=".5"/></pattern>
<pattern id="${id}s" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".22" fill="#cdb98a"/><circle cx="2.4" cy="2.2" r=".18" fill="#cdb98a"/></pattern>
<pattern id="${id}l" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 1.5H3" stroke="#000" stroke-width=".5" opacity=".08"/></pattern>
<filter id="${id}f" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx=".6" dy=".8" stdDeviation=".5" flood-opacity=".25"/></filter></defs>`;
  const halo = 'paint-order="stroke" stroke="#fff" stroke-width=".9" stroke-linejoin="round"';
  /* ground */
  let g = IN ? `<rect width="${W}" height="${H}" fill="#e4dfe8"/><rect width="${W}" height="${H}" fill="url(#${id}d)" opacity=".55"/>` : `<rect width="${W}" height="${H}" fill="${th.g}"/><rect width="${W}" height="${H}" fill="url(#${id}g)"/>`;

  /* areas first (water, green, sand, roads, paths), then buildings */
  const order = s => s.k ? 3 : s.c === 'water' ? 0 : s.c === 'green' || s.c === 'sand' || (s.c && s.c[0] === '#') ? 1 : isR(s.c) || s.c === 'dark' ? 2 : 3;
  let areas = '', roads = '', marks = '', bl = '', labels = '';
  const smooth = (p, sm) => { if (!sm || p.length < 3) return 'M' + p.map(q => q.join(' ')).join('L'); let d = `M${p[0][0]} ${p[0][1]}`; for (let i = 0; i < p.length - 1; i++) { const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2; d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0]} ${p2[1]}` } return d };
  let rk = '', rf = '', rm = '', pk = '', pf = '';
  for (const L of (M.L || [])) {
    const d = smooth(L.p, L.sm), w = L.w || LW[L.c] || 2, lc = 'stroke-linecap="round" stroke-linejoin="round" fill="none"';
    if (L.c === 'river') { used.add('water'); areas += `<path d="${d}" stroke="#6fa9d1" stroke-width="${w + .8}" ${lc}/><path d="${d}" stroke="#9fcbe8" stroke-width="${w}" ${lc}/><path d="${d}" stroke="#fff" stroke-opacity=".45" stroke-width=".3" stroke-dasharray="1.2 2.2" ${lc}/>` }
    else if (L.c === 'road') { used.add(IN ? 'corr' : 'road'); rk += `<path d="${d}" stroke="#f4f4f4" stroke-width="${w + .7}" ${lc}/>`; rf += `<path d="${d}" stroke="#9ea3ad" stroke-width="${w}" ${lc}/>`; if (w >= 4.5) rm += `<path d="${d}" stroke="#fff" stroke-width=".35" stroke-dasharray="2 1.6" ${lc}/>` }
    else if (L.c === 'path') { used.add('path'); pk += `<path d="${d}" stroke="#c9ad7c" stroke-width="${w + .5}" ${lc}/>`; pf += `<path d="${d}" stroke="#ecd9b3" stroke-width="${w}" ${lc}/>` }
    else if (L.c === 'rail') { used.add('rail'); roads += `<path d="${d}" stroke="#6b6470" stroke-width="${w}" stroke-dasharray=".35 1" ${lc.replace('round', 'butt')}/><path d="${d}" stroke="#4a4450" stroke-width=".45" ${lc}/>` }
    else if (L.c === 'hedge') { used.add('hedge'); areas += `<path d="${d}" stroke="#5e8f4a" stroke-width="${w}" ${lc}/><path d="${d}" stroke="#7bb065" stroke-width="${w * .5}" stroke-dasharray=".6 .9" ${lc}/>` }
    else { used.add('wall'); roads += `<path d="${d}" stroke="#7d6a5a" stroke-width="${L.c === 'wall' ? 1 : .45}" ${L.c === 'fence' ? 'stroke-dasharray="1.4 .6"' : ''} ${lc}/>` }
    if (L.t) { const [tx, ty, td] = L.tp || L.p[Math.floor(L.p.length / 2)]; labels += `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="${L.fs || 2.3}" font-weight="700" ${L.c === 'road' ? 'fill="#fff" paint-order="stroke" stroke="#9ea3ad" stroke-width="1.6"' : L.c === 'river' ? 'fill="#1f5f8a" font-style="italic"' : `fill="#3b2245" ${halo}`} transform="rotate(${td || 0} ${tx} ${ty})">${esc(L.t)}</text>` }
  }
  const roadRects = ss.filter(s => isR(s.c)).map(s => s.r);
  roads += pk + pf + rk + rf + rm;
  ss.forEach((s, i) => s._i = i);
  for (const s of [...ss].sort((a, b) => order(a) - order(b) || a._i - b._i)) {
    const [x, y, w, h] = s.r, cx = x + w / 2, cy = y + h / 2, c = s.c || (s.k ? (IN ? 'room' : 'bldg') : (IN ? 'room' : 'bldg'));
    if (c === 'water') {
      used.add('water');
      const d = s.o ? lsBlob(x, y, w, h, rnd) : null;
      areas += d ? `<path d="${d}" fill="#9fcbe8" stroke="#6fa9d1" stroke-width=".6"/><path d="${d}" fill="url(#${id}w)"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#9fcbe8"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}w)"/>`;
      if (!s.o) { const hz = w >= h; areas += hz ? `<path d="M${x} ${y}H${x + w}M${x} ${y + h}H${x + w}" stroke="#6fa9d1" stroke-width=".5"/>` : `<path d="M${x} ${y}V${y + h}M${x + w} ${y}V${y + h}" stroke="#6fa9d1" stroke-width=".5"/>` }
    } else if (c === 'green' && !s.k) {
      used.add('green');
      const d = s.o ? lsBlob(x, y, w, h, rnd) : null, wood = /wood|forest/i.test(s.t || '');
      areas += d ? `<path d="${d}" fill="#c3dea6" stroke="#93bd73" stroke-width=".4"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#c3dea6" stroke="#93bd73" stroke-width=".4"/>`;
      const tl = (s.t || '').length * (s.fs || 2.7) * .3 + 1.5;
      const inside = (px, py, r) => px - r > x + .5 && px + r < x + w - .5 && py - r > y + .5 && py + r < y + h - .5 && !(s.t && Math.abs(px - cx) < tl + r && Math.abs(py - cy) < 2.5 + r) && (!s.o || ((px - cx) / (w / 2)) ** 2 + ((py - cy) / (h / 2)) ** 2 < .62);
      if (wood) areas += grow(x, y, w, h, .9, 1.4, 2.1, inside);
      else if (/picnic|garden|park/i.test(s.t || '') || (!s.t && w * h > 60)) areas += grow(x, y, w, h, .16, 1.1, 1.6, inside);
      else if (th.flowers || /lawn|meadow/i.test(s.t || '')) areas += grow(x, y, w, h, .05, 1, 1.4, inside);
    } else if (c === 'sand' && !s.k) {
      areas += s.o ? `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="#f1dfae" stroke="#d8bf82" stroke-width=".35"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#f1dfae" stroke="#d8bf82" stroke-width=".35"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}s)"/>`;
    } else if (c === 'road') {
      const street = IN && /road|street|avenue|lane/i.test(s.t || '');
      used.add(IN && !street ? 'corr' : 'road'); const hz = w >= h;
      if (IN && !street) roads += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${th.g}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}g)"/>`;
      else roads += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#9ea3ad"/>` + (hz ? `<path d="M${x} ${y + .25}H${x + w}M${x} ${y + h - .25}H${x + w}" stroke="#f4f4f4" stroke-width=".35"/>` : `<path d="M${x + .25} ${y}V${y + h}M${x + w - .25} ${y}V${y + h}" stroke="#f4f4f4" stroke-width=".35"/>`) + (Math.min(w, h) >= 4.5 ? (hz ? `<path d="M${x} ${cy}H${x + w}" stroke="#fff" stroke-width=".35" stroke-dasharray="2 1.6"/>` : `<path d="M${cx} ${y}V${y + h}" stroke="#fff" stroke-width=".35" stroke-dasharray="2 1.6"/>`) : '');
    } else if (c === 'path') {
      used.add(IN ? 'corr' : 'path'); const hz = w >= h;
      roads += IN ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${th.g}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}g)"/>`
        : /chairlift|cable/i.test(s.t || '') ? (hz ? `<path d="M${x} ${cy}H${x + w}" stroke="#3b2245" stroke-width=".4"/>` : `<path d="M${cx} ${y}V${y + h}" stroke="#3b2245" stroke-width=".4"/>`) + Array.from({ length: 4 }, (_, k) => hz ? `<rect x="${x + (k + .5) * w / 4 - .5}" y="${cy - .5}" width="1" height="1" fill="#3b2245"/>` : `<rect x="${cx - .5}" y="${y + (k + .5) * h / 4 - .5}" width="1" height="1" fill="#3b2245"/>`).join('')
        : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ecd9b3"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}s)"/>` + (hz ? `<path d="M${x} ${y + .2}H${x + w}M${x} ${y + h - .2}H${x + w}" stroke="#c9ad7c" stroke-width=".3" stroke-dasharray="1 .8"/>` : `<path d="M${x + .2} ${y}V${y + h}M${x + w - .2} ${y}V${y + h}" stroke="#c9ad7c" stroke-width=".3" stroke-dasharray="1 .8"/>`);
    } else if (c === 'dark' && !s.k) {
      roads += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ddd5e4"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}${IN ? 'l' : 'd'})"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7d6c8c" stroke-width=".4"/>`;
    } else if (!s.k && /car park|parking/i.test(s.t || '') && !IN) {
      used.add('road'); const hz = w >= h, n = Math.max(3, Math.floor((hz ? w : h) / 2.6));
      areas += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".8" fill="#b4b8c0" stroke="#8c919a" stroke-width=".4"/>` + Array.from({ length: n + 1 }, (_, k) => hz ? `<path d="M${x + k * w / n} ${y}v${Math.min(3.4, h / 3)}M${x + k * w / n} ${y + h}v${-Math.min(3.4, h / 3)}" stroke="#fff" stroke-width=".3"/>` : `<path d="M${x} ${y + k * h / n}h${Math.min(3.4, w / 3)}M${x + w} ${y + k * h / n}h${-Math.min(3.4, w / 3)}" stroke="#fff" stroke-width=".3"/>`).join('');
    } else if (!s.k && /pitch|court/i.test(s.t || '') && !IN) {
      areas += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".5" fill="${/court/i.test(s.t) ? '#7fae8a' : '#7cbf6a'}"/><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" fill="none" stroke="#fff" stroke-width=".35"/>` + (w >= h ? `<path d="M${cx} ${y + 1}V${y + h - 1}" stroke="#fff" stroke-width=".35"/>` : `<path d="M${x + 1} ${cy}H${x + w - 1}" stroke="#fff" stroke-width=".35"/>`) + `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) / 6}" fill="none" stroke="#fff" stroke-width=".35"/>`;
    } else if (c[0] === '#' && !s.k) {
      areas += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
      if (/ski|slope|snow/i.test(s.t || '')) { areas += `<path d="${Array.from({ length: 6 }, (_, k) => `M${x + 6 + k * w / 6} ${y + h - 2}l${3 + rnd() * 3} -${h * .55 + rnd() * h * .25}`).join('')}" stroke="#c9dbe8" stroke-width=".5" fill="none"/>`; th.pine = 1; areas += grow(x, y, w, h, .12, 1.1, 1.6, (px, py, r) => px > x + 1 && px < x + w - 1 && py > y + 1 && py < y + h - 1 && !(Math.abs(px - cx) < 9 && Math.abs(py - cy) < 3)) }
    } else {
      /* a building or room (lettered or named) */
      const room = IN, tint = room ? th.rooms[s._i % th.rooms.length] : s.c === 'green' ? '#b9d99a' : s.c === 'water' ? '#9fcbe8' : s.c === 'sand' ? '#f1dfae' : th.roofs[Math.floor(rnd() * th.roofs.length)];
      if (room) {
        bl += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tint}" stroke="#3b2a45" stroke-width=".7"/>`;
        // a door on the side that touches a corridor
        let door = '';
        for (const [rx, ry, rw, rh] of roadRects) {
          const ox = Math.min(x + w, rx + rw) - Math.max(x, rx), oy = Math.min(y + h, ry + rh) - Math.max(y, ry);
          if (ox > 3 && Math.abs(y + h - ry) < 3) { const dx = Math.max(x, rx) + ox / 2; door = `M${dx - 1.6} ${y + h}H${dx + 1.6}`; break }
          if (ox > 3 && Math.abs(ry + rh - y) < 3) { const dx = Math.max(x, rx) + ox / 2; door = `M${dx - 1.6} ${y}H${dx + 1.6}`; break }
          if (oy > 3 && Math.abs(x + w - rx) < 3) { const dy = Math.max(y, ry) + oy / 2; door = `M${x + w} ${dy - 1.6}V${dy + 1.6}`; break }
          if (oy > 3 && Math.abs(rx + rw - x) < 3) { const dy = Math.max(y, ry) + oy / 2; door = `M${x} ${dy - 1.6}V${dy + 1.6}`; break }
        }
        if (w >= 11 && h >= 9) { // furniture, kept clear of the letter / name in the middle
          const kind = Math.floor(rnd() * 3), fc = 'fill="#ece3d3" stroke="#c9bba5" stroke-width=".25"'; let f = '';
          const ok = (px, py) => Math.abs(px - cx) > 5.5 || Math.abs(py - cy) > (s.t ? 4.5 : 5);
          if (kind === 0) for (let py = y + 3; py < y + h - 2.5; py += 4.5) for (let px = x + 3; px < x + w - 2.5; px += 5) { if (ok(px, py)) f += `<rect x="${(px - 1.1).toFixed(1)}" y="${(py - 1.1).toFixed(1)}" width="2.2" height="2.2" rx=".3" ${fc}/><circle cx="${(px - 1.8).toFixed(1)}" cy="${py.toFixed(1)}" r=".45" ${fc}/><circle cx="${(px + 1.8).toFixed(1)}" cy="${py.toFixed(1)}" r=".45" ${fc}/>` }
          else if (kind === 1) for (let py = y + 2.5; py < y + h - 2; py += 3.2) { const ax = x + 2.2, bx = x + w - 2.2; if (ok(cx, py)) f += `<rect x="${ax}" y="${py.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="1" rx=".3" ${fc}/>`; else f += `<rect x="${ax}" y="${py.toFixed(1)}" width="${(cx - 6 - ax).toFixed(1)}" height="1" rx=".3" ${fc}/><rect x="${(cx + 6).toFixed(1)}" y="${py.toFixed(1)}" width="${(bx - cx - 6).toFixed(1)}" height="1" rx=".3" ${fc}/>` }
          else { f += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${Math.min(8, w / 3).toFixed(1)}" height="2.2" rx=".5" ${fc}/><rect x="${(x + w - 4).toFixed(1)}" y="${(y + h - 4).toFixed(1)}" width="2.5" height="2.5" rx="1.2" ${fc}/><circle cx="${(x + w - 2.6).toFixed(1)}" cy="${y + 2.6}" r="1.2" fill="#9cc27f" opacity=".8"/>` }
          bl += f;
        }
        if (door) { bl += `<path d="${door}" stroke="${tint}" stroke-width="1"/><path d="${door}" stroke="#a7865a" stroke-width=".3" stroke-dasharray=".5 .4"/>`; used.add('door') }
      } else if (s.c === 'green' || s.c === 'water' || s.c === 'sand') {
        bl += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${tint}" stroke="#4f7a3a" stroke-width=".5" stroke-dasharray="1.4 .7"/>`;
        if (s.c === 'green') bl += grow(x, y, w, h, .2, 1, 1.5, (px, py, r) => px - r > x + .5 && px + r < x + w - .5 && py - r > y + .5 && py + r < y + h - .5 && (Math.abs(px - cx) > 5 || Math.abs(py - cy) > 5));
        used.add('encl');
      } else {
        const hz = w >= h, ins = 1.2;
        bl += `<g filter="url(#${id}f)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".6" fill="${tint}" stroke="#4a3a40" stroke-width=".45"/></g>`
          + (hz ? `<path d="M${x + ins} ${cy}H${x + w - ins}M${x} ${y}L${x + ins} ${cy}L${x} ${y + h}M${x + w} ${y}L${x + w - ins} ${cy}L${x + w} ${y + h}" stroke="#000" stroke-opacity=".18" stroke-width=".35" fill="none"/>` : `<path d="M${cx} ${y + ins}V${y + h - ins}M${x} ${y}L${cx} ${y + ins}L${x + w} ${y}M${x} ${y + h}L${cx} ${y + h - ins}L${x + w} ${y + h}" stroke="#000" stroke-opacity=".18" stroke-width=".35" fill="none"/>`)

          + (hz ? `<rect x="${x}" y="${y}" width="${w}" height="${h / 2}" rx=".6" fill="#fff" opacity=".13"/>` : `<rect x="${x}" y="${y}" width="${w / 2}" height="${h}" rx=".6" fill="#fff" opacity=".13"/>`);
        used.add('bldg');
      }
    }
    /* labels */
    if (s.k) {
      labels += `<circle cx="${cx}" cy="${cy}" r="3.6" fill="#0f2a4a" stroke="#fff" stroke-width=".7"/><text x="${cx}" y="${cy + 1.55}" text-anchor="middle" font-size="4.3" font-weight="800" fill="#eaf205">${s.k}</text>`;
    } else if (s.t) {
      const ic = (LS_ICON.find(([re]) => re.test(s.t)) || [, ''])[1], fs = s.fs || 2.7, onRoad = c === 'road' && !IN;
      const onSt = onRoad || (c === 'road' && /road|street|avenue|lane/i.test(s.t)), v = s.v || (isR(c) && h > w * 1.6), tx = `<text x="${cx}" y="${cy + fs * .36}" text-anchor="middle" font-size="${fs}" font-weight="${onSt ? 700 : 650}" fill="${onSt ? '#fff' : c === 'water' ? '#1f5f8a' : '#3b2245'}" ${onSt ? 'paint-order="stroke" stroke="#9ea3ad" stroke-width="1.6"' : halo}${v ? ` transform="rotate(-90 ${cx} ${cy})"` : ''}${c === 'water' ? ' font-style="italic"' : ''}>${esc(s.t)}</text>`;
      if (ic && !isR(c) && c !== 'water' && h >= 7 && w >= 7) labels += `<text x="${cx}" y="${cy - fs * .55}" text-anchor="middle" font-size="${Math.min(4.2, h * .32)}">${ic}</text>` + tx.replace(`y="${cy + fs * .36}"`, `y="${cy + fs * 1.15}"`);
      else labels += tx;
    }
  }
  /* free text marks (fountain, bridge, street names...) */
  for (const [x, y, s, f] of (M.t || [])) { const ic = (LS_ICON.find(([re]) => re.test(s)) || [, ''])[1]; marks += (ic && /fountain|sundial/i.test(s) ? `<circle cx="${x}" cy="${y - 3.6}" r="1.6" fill="#9fcbe8" stroke="#6fa9d1" stroke-width=".4"/>` : '') + `<text x="${x}" y="${y}" text-anchor="middle" font-size="${f || 2.6}" font-weight="700" fill="#3b2245" ${halo}>${esc(s)}</text>` }
  /* trees and flowers on free outdoor ground */
  let flora = '';
  if (!IN) {
    flora += grow(0, 0, W, H, th.tree, 1.1, 1.9);
    if (th.rows) for (let y = 3; y < H - 2; y += 2.4) { let x = 2, d = ''; while (x < W - 2) { if (free(x, y, .8) && free(x + 2, y, .8)) { d += `M${x.toFixed(1)} ${y.toFixed(1)}h2.2`; x += 2.2 } else x += 1 } if (d) { flora += `<path d="${d}" stroke="#6f9a4e" stroke-width=".9" stroke-linecap="round"/><path d="${d}" stroke="#4f7a36" stroke-width=".35" stroke-dasharray=".4 .7"/>`; used.add('vines') } }
    if (th.flowers) for (let k = 0; k < 40; k++) { const x = 2 + rnd() * (W - 4), y = 2 + rnd() * (H - 4); if (free(x, y, .6)) flora += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".45" fill="${['#e86a8a', '#f2c94c', '#b07ad6', '#ff9f5a'][k % 4]}"/>` }
  }
  for (const [x, y, d] of (M.b || [])) marks += `<g transform="translate(${x} ${y}) rotate(${d || 0})"><path d="M-2.2 -.8H1.4L2.4 0L1.4 .8H-2.2Z" fill="#fff" stroke="#4a6a85" stroke-width=".25"/><rect x="-1.2" y="-.4" width="1.6" height=".8" fill="#d6e4ee"/></g>`;
  /* entrances / you are here */
  const ar = (M.a || []).map(([x, y, d, s]) => { used.add('ent'); const gap = IN && (x < 3 || x > W - 3 || y < 3 || y > H - 3) ? `<rect x="${x < 3 || x > W - 3 ? (x < 3 ? 0 : W - 2.5) : x - 3}" y="${x < 3 || x > W - 3 ? y - 3 : y < 3 ? 0 : H - 2.5}" width="${x < 3 || x > W - 3 ? 2.5 : 6}" height="${x < 3 || x > W - 3 ? 6 : 2.5}" fill="${th.g}"/>` : ''; const tw = (s || '').length * 1.55 + 3; return gap + `<g transform="translate(${x} ${y}) rotate(${d || 0})"><path d="M0 -3.4 L2.7 1 L0.9 1 L0.9 3.4 L-0.9 3.4 L-0.9 1 L-2.7 1 Z" fill="#d6336c" stroke="#fff" stroke-width=".5"/></g>${s ? `<rect x="${Math.min(W - tw - .5, Math.max(.5, x - tw / 2))}" y="${y + 3.6}" width="${tw}" height="4.2" rx="2.1" fill="#fff" stroke="#d6336c" stroke-width=".4"/><text x="${Math.min(W - tw / 2 - .5, Math.max(.5 + tw / 2, x))}" y="${y + 6.6}" text-anchor="middle" font-size="2.6" font-weight="800" fill="#9b1d4c">${esc(s)}</text>` : ''}` }).join('');
  /* frame, title, legend, compass, scale */
  const win = IN ? `<rect x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" fill="none" stroke="#3b2a45" stroke-width="1.6"/><rect x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" fill="none" stroke="#cfe7f7" stroke-width=".5" stroke-dasharray="5 4"/>` : '';
  const frame = `<rect width="${W}" height="${H}" rx="1.5" fill="none" stroke="#4a2a57" stroke-width=".7"/>`;
  const head = title ? `<g transform="translate(0 ${-TOP})"><rect width="${W}" height="${TOP - 1.2}" rx="1.5" fill="#0f2a4a"/><text x="3" y="${TOP - 3.7}" font-size="3.3" font-weight="800" fill="#fff">${esc(title)}</text><text x="${W - 3}" y="${TOP - 3.7}" text-anchor="end" font-size="2.4" font-weight="700" fill="#eaf205">${IN ? 'FLOOR PLAN' : 'MAP'}</text></g>` : '';
  const LG = [['bldg', 'Building', `<rect x="0" y="-1.6" width="4.4" height="3.2" rx=".4" fill="${(th.roofs || ['#c98b6b'])[0]}" stroke="#4a3a40" stroke-width=".35"/>`], ['road', 'Road', '<rect x="0" y="-1.2" width="4.4" height="2.4" fill="#9ea3ad"/><path d="M0 0H4.4" stroke="#fff" stroke-width=".3" stroke-dasharray="1 .7"/>'], ['path', 'Footpath', '<rect x="0" y="-1" width="4.4" height="2" fill="#ecd9b3" stroke="#c9ad7c" stroke-width=".25" stroke-dasharray=".8 .6"/>'], ['corr', 'Corridor', '<rect x="0" y="-1.2" width="4.4" height="2.4" fill="#efe6d6" stroke="#cbbca3" stroke-width=".25"/>'], ['door', 'Door', '<path d="M0 0H1.4M3 0H4.4" stroke="#3b2a45" stroke-width=".7"/><path d="M1.4 0H3" stroke="#a7865a" stroke-width=".3" stroke-dasharray=".5 .4"/>'], ['water', 'Water', '<rect x="0" y="-1.4" width="4.4" height="2.8" rx="1" fill="#9fcbe8" stroke="#6fa9d1" stroke-width=".3"/>'], ['green', 'Grass', '<rect x="0" y="-1.4" width="4.4" height="2.8" rx="1" fill="#c3dea6" stroke="#93bd73" stroke-width=".3"/>'], ['encl', 'Enclosure', '<rect x="0" y="-1.4" width="4.4" height="2.8" rx="1" fill="#b9d99a" stroke="#4f7a3a" stroke-width=".35" stroke-dasharray="1 .5"/>'], ['rail', 'Railway', '<path d="M0 0H4.4" stroke="#6b6470" stroke-width="1.6" stroke-dasharray=".35 1"/><path d="M0 0H4.4" stroke="#4a4450" stroke-width=".4"/>'], ['hedge', 'Hedge', '<path d="M.4 0H4" stroke="#5e8f4a" stroke-width="1.4" stroke-linecap="round"/>'], ['wall', 'Wall / fence', '<path d="M0 0H4.4" stroke="#7d6a5a" stroke-width=".6" stroke-dasharray="1.2 .5"/>'], ['vines', 'Vines', '<path d="M.4 0H4" stroke="#6f9a4e" stroke-width=".9" stroke-linecap="round"/>'], ['tree', 'Trees', th.pine ? '<path d="M2.2 -1.8L3.6 1.4H.8Z" fill="#3f7a4e"/>' : '<circle cx="2.2" r="1.5" fill="#6fa35a"/>'], ['ent', 'Entrance', '<path d="M2.2 -1.7 L3.6 .5 L2.7 .5 L2.7 1.7 L1.7 1.7 L1.7 .5 L.8 .5 Z" fill="#d6336c"/>']].filter(l => used.has(l[0]));
  let lx = 2; const leg = LG.map(([, n, sw]) => { const o = `<g transform="translate(${lx} 0)">${sw}<text x="5.6" y=".9" font-size="2.4" font-weight="600" fill="#3b2245">${n}</text></g>`; lx += 7 + n.length * 1.35; return o }).join('');
  const comp = M.n ? `<g transform="translate(${W - 5} 0)"><circle r="3.9" fill="#fff" stroke="#4a2a57" stroke-width=".35"/><path d="M0 -3.4L.9 0L0 3.4L-.9 0Z" fill="#c9bfd1"/><path d="M0 -3.4L.9 0H-.9Z" fill="#d6336c"/><path d="M-3.4 0L0 -.7L3.4 0L0 .7Z" fill="#c9bfd1" opacity=".7"/><text y="-4.5" text-anchor="middle" font-size="2.3" font-weight="800" fill="#0f2a4a">N</text></g>` : '';
  const scale = IN ? '' : `<g transform="translate(${W - (M.n ? 26 : 18)} 0)"><path d="M0 0H12" stroke="#3b2245" stroke-width=".5"/><path d="M0 -.9V.9M6 -.6V.6M12 -.9V.9" stroke="#3b2245" stroke-width=".4"/><text x="6" y="2.9" text-anchor="middle" font-size="1.9" fill="#3b2245">${IN ? '10 m' : '100 m'}</text></g>`;
  const room = W - (IN ? 12 : M.n ? 30 : 22), k = Math.min(1, room / lx);
  const foot = `<g transform="translate(0 ${BOT + FOOT / 2})"><g transform="scale(${k.toFixed(3)})">${leg}</g>${scale}${comp}</g>`;
  return `<svg viewBox="0 ${-TOP} ${W} ${TOP + BOT + FOOT}" class="lmap" role="img" aria-label="${esc(title || T('Map', 'Xarita'))}" font-family="Onest,Arial,sans-serif">${pat}<g><clipPath id="${id}c"><rect width="${W}" height="${H}" rx="1.5"/></clipPath><g clip-path="url(#${id}c)">${g}${areas}${roads}${flora}${bl}${win}${marks}${labels}</g>${frame}${ar}</g>${head}${foot}</svg>`;
}
const lsMap = P => P.img ? `<img class="lmap" src="${P.img}" alt="${T('Map', 'Xarita')}">` : lsMapSVG(P.map, P.title);

/* ---------- styles ---------- */
(function () {
  const css = `
.lhero{background:linear-gradient(160deg,color-mix(in srgb,#0e7490 70%,var(--plum)) 0%,var(--plum) 62%,#081a30 100%)}
.lbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:rgba(255,255,255,.1);border-radius:12px;padding:4px 8px;min-width:min(100%,300px);flex:1;max-width:520px}
.lbar button *,#rmPlay *{pointer-events:none}
.lbar button{min-height:44px;min-width:44px;padding:2px 10px;background:var(--acc);color:var(--acc-ink);border-color:var(--acc);font-size:15px}
.lbar #lsPP{min-width:48px}.lbar select{min-height:44px;font-size:16px;width:auto;padding:2px 6px}
.lbar button.g{background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)}
.lbar .pg{flex:1;min-width:90px;height:8px;border-radius:9px;background:rgba(255,255,255,.22);overflow:hidden;cursor:pointer;position:relative}
.lbar .pg i{display:block;height:100%;width:0;background:var(--acc)}
.lbar .tt{font:700 14px 'Plus Jakarta Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
.lbar .lv{font-size:13px;white-space:nowrap}
.lx .rx-pane{max-width:1000px;margin:0 auto;width:100%}
.lnotes{border:2px solid var(--line);border-radius:16px;padding:14px 18px;background:var(--card)}.lnotes h3{margin:8px 0 6px;color:var(--blue)}.lnotes p{margin:0 0 10px}
.lnotes .ttl{text-align:center;font-weight:800;font-size:20px;margin:0 0 6px}
.lmapw{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start}
@media(max-width:820px){.lmapw{grid-template-columns:1fr}}
.lmap{width:100%;height:auto;border-radius:12px;display:block;background:#fff}
.lqrow{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap}.lqrow .tx{flex:1;min-width:140px;font-weight:600}
.lgrp h3{margin:16px 0 4px}.lgrp .ctx{font-style:italic;color:var(--mut);margin:0 0 10px}
.ltr{margin-top:16px}.ltr p{margin:0 0 8px;padding:6px 10px;border-radius:10px;cursor:default}.ltr p[data-t]{cursor:pointer}.ltr p[data-t]:hover{background:var(--soft)}
.ltr .sp{font-weight:800;color:var(--blue);margin-right:6px}.ltr .uz{display:block;color:var(--mut);font-size:15px}
.ltr p.on{background:color-mix(in srgb,var(--acc) 45%,transparent)}
.lstart{position:fixed;inset:0;z-index:25;background:var(--scrim,rgba(8,19,34,.55));display:grid;place-items:center;padding:16px}
.lstart .card{max-width:560px;text-align:center}
.lpl{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 14px}
.lst-entry{display:flex;align-items:center;gap:14px;width:100%;text-align:left;margin:16px 0 0;padding:14px 16px;border-left:5px solid var(--acc)}
.lst-eic{font-size:26px;flex:none}.lst-etx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.lst-etx b{font-size:17px}.lst-ego{font-size:20px;font-weight:800;color:var(--mut)}
.lst-wrap{max-width:760px;margin:0 auto}
.lst-h1{margin:12px 0 6px;font-size:clamp(22px,5.4vw,30px);letter-spacing:-.025em;line-height:1.2}.lst-sub{margin:0 0 4px;font-size:16px}
.lst-kick{margin:16px 0 0;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--c)}
html:not([data-pt=dark]) .lst-kick{color:color-mix(in srgb,var(--c) 65%,var(--ink))}
html[data-pt=dark] .lst-kick{color:color-mix(in srgb,var(--c) 45%,#ffffff)}
.lst-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))}.lst-grid .rpc{min-height:0}
.lst-c{margin-top:14px}.lst-c h3{margin:0 0 8px}.lst-c>p{margin:0;line-height:1.6}
.lst-tips{margin:0;padding-left:20px;line-height:1.6}.lst-tips li{margin:0 0 6px}
.lst-ctx{font-style:italic;color:var(--mut);margin:0 0 10px}
.lst-scr{background:var(--soft);border-radius:var(--r);padding:10px 12px;margin:8px 0 10px}.lst-scr p{margin:0 0 6px;line-height:1.55}.lst-scr p:last-child{margin:0}
.lst-scr .sp{font-weight:800;color:var(--blue);margin-right:6px}html[data-pt=dark] .lst-scr .sp{color:var(--acc)}
.lst-say{display:flex;gap:8px;margin:6px 0 0}.lst-say:empty{display:none}[data-lsay].on{border-color:var(--acc);color:var(--ink)}[data-lsay],.lst-show{min-height:44px}
.lst-det{margin:8px 0}.lst-det summary{cursor:pointer;font-weight:700;color:var(--mut);min-height:44px;display:flex;align-items:center}
.lst-q{font-weight:700;margin:8px 0;line-height:1.7}
.lst-os{display:flex;flex-direction:column;gap:8px;margin:6px 0}.lst-os.keys{flex-direction:row;flex-wrap:wrap}
.lst-o{display:block;text-align:left;padding:10px 12px;border:1.5px solid var(--line);border-radius:var(--r);background:var(--card);color:var(--ink);font:inherit;min-height:44px;line-height:1.4}
.lst-os.keys .lst-o{min-width:48px;text-align:center;font-weight:800}
.lst-o b{margin-right:6px}.lst-o.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,var(--card))}.lst-o.bad{border-color:var(--red);background:color-mix(in srgb,var(--red) 12%,var(--card))}
button.lst-o:disabled{opacity:1;cursor:default}
.lst-fill{display:inline-block;padding:0 8px;border-radius:8px;background:color-mix(in srgb,var(--ok) 16%,var(--card));border:1.5px solid var(--ok);font-weight:800}
.lst-in{width:min(170px,60vw);display:inline-block;margin:0 4px}
.lst-steps{border-left:4px solid var(--acc);padding:4px 0 4px 12px;margin-top:12px}.lst-steps p{margin:0 0 6px;line-height:1.55}
.lst-list{margin:0 0 6px;padding-left:4px;list-style:none;line-height:1.5}.lst-list li{margin:0 0 4px}.lst-list b{display:inline-block;min-width:20px}
.lst-map{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;max-width:360px;margin:6px 0 10px}
.lst-map span{display:grid;place-items:center;min-height:52px;border-radius:var(--r-sm);font-weight:800;text-align:center;font-size:14px;padding:4px}
.lst-map .lk{background:var(--card2);border:1.5px solid var(--line);font-size:18px}.lst-map .lw{background:var(--mint-s);color:var(--ink);border:1.5px dashed var(--acc)}.lst-map .le{background:var(--soft);color:var(--ink);border:1.5px solid var(--line)}
.lst-h2{margin:22px 0 4px}.lst-it{margin-top:12px}
.lst-it .ghost2{background:transparent;border-color:var(--line);color:var(--mut)}
.lst-why{margin-top:10px;padding:10px 12px;border-radius:var(--r);background:var(--soft)}.lst-why p{margin:6px 0 0;line-height:1.55}.lst-why .y{color:var(--ok)}.lst-why .n{color:var(--red)}
.lst-cta{margin-top:18px;display:flex;flex-direction:column;gap:8px;border-top:5px solid var(--acc)}.lst-cta .row{gap:8px;flex-wrap:wrap}
.lst-next{display:block;width:100%;margin:12px 0 8px;text-align:center}
`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();

/* ---------- hub ---------- */
RV.listening = async function () {
  lsStop();
  app.innerHTML = skel(2) + skel(3);
  await live(lsState());
  const me = ME(), M = RD.me, prem = !!M?.premium, free = lsFree();
  const partDone = p => { let k = 0; for (let n = 1; n <= LS.n; n++)if (lsBest(n, 'part', p)) k++; return k };
  const mocksDone = (() => { let k = 0; for (let n = 1; n <= LS.n; n++)if (lsBest(n, 'mock')) k++; return k })();
  const status = !me ? `<div class="card" style="flex:1;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 18px"><span style="flex:1;min-width:220px">👋 ${T(`Tests 1–${free} are free. Sign up with your phone number to save your results.`, `${free} ta test bepul. Natijalaringiz saqlanishi uchun telefon raqamingiz bilan roʻyxatdan oʻting.`)}</span><button class="pri" data-go="account">${T('Sign up / Log in', 'Roʻyxatdan oʻtish / Kirish')}</button></div>`
    : prem ? `<div class="card" style="flex:1;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 18px"><span class="pill rprem">⭐ Premium</span><span style="flex:1;min-width:220px">${M.until ? T('Active until ', 'Amal qiladi: ') + '<b>' + new Date(M.until).toLocaleDateString('ru-RU') + '</b>' : T('All tests are open for you.', 'Barcha testlar siz uchun ochiq.')}${premLimNote()}</span><span class="note">👤 ${esc(me.name)}</span></div>`
      : `<div class="card" style="flex:1;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 18px"><span class="pill">${T('Free plan', 'Bepul tarif')}</span><span style="flex:1;min-width:220px">${T(`Tests 1–${free} are free. Premium opens more tests (20, 50 or all ${LS.n}, by plan), explanations and downloads.`, `1–${free}-testlar bepul. Premium koʻproq test (tarifga qarab 20, 50 yoki hammasi), izohlar va yuklab olishni ochadi.`)}</span><button class="pri prembtn" data-go="premium">⭐ ${T('Get Premium', 'Premium olish')}</button></div>`;
  const testCard = n => {
    const lk = lsLocked(n), ms = lk || mockShut('l', n), bm = lsBest(n, 'mock');
    return `<div class="card rtc ${lk ? 'lk' : ''}"><div class="hd"><b>Listening Test ${n}</b>${n <= free ? `<span class="pill rfree">${T('Free', 'Bepul')}</span>` : n === window.WEEK?.l ? `<span class="pill rfree wmp">${T('Free this week', 'Shu hafta bepul')}</span>` : `<span class="pill rprem">Premium</span>`}</div>
    <button class="${ms ? '' : 'pri'}" data-go="${ms ? 'premium' : 'ltest'}" ${ms && !lk ? 'data-pk="mock" ' : ''}data-id="${n}|mock">${ms && !lk ? '🔒' : '🎧'} ${T('Full mock · ~35 min', 'Toʻliq mock · ~35 daq')}${bm ? ` · ${bm.c}/35` : ''}</button>
    <div class="pp">${[1, 2, 3, 4, 5, 6].map(p => { const b = lsBest(n, 'part', p); return `<button class="${b ? 'ok' : ''}" data-go="${lk ? 'premium' : 'ltest'}" data-id="${n}|part|${p}" title="${esc(lsPN(p))}">P${p}${b ? ' ✓' : ''}</button>` }).join('')}</div></div>`;
  };
  app.innerHTML = `<section class="rhero lhero"><div class="in"><h1>Multilevel <span>Listening</span></h1>
   <p>${T('Real exam format: 6 parts, 35 questions, every recording played twice. After each test you see your mistakes with the transcript, an explanation in Uzbek and the exact moment in the audio.', 'Haqiqiy imtihon formati: 6 ta part, 35 ta savol, har bir yozuv ikki marta eshittiriladi. Testdan keyin xatolaringiz transkript, oʻzbekcha izoh va audiodagi aynan oʻsha joy bilan chiqadi.')}</p>
   <div class="facts"><div><b>${LS.n}</b>${T('full tests', 'toʻliq test')}</div><div><b>${LS.n * 35}</b>${T('questions', 'savol')}</div><div><b>${free}</b>${T('free tests', 'bepul test')}</div><div><b>${mocksDone}</b>${T('mocks done', 'ishlangan mock')}</div></div></div></section>
  <div class="rstat">${status}</div>${window.weekHub ? weekHub() : ''}${window.duelHub ? duelHub('l') : ''}
  <p class="note" style="margin:14px 0 0">🎧 ${T('Use headphones. Tests 1 and 2 are recordings of real mock exams; the other tests are new, written for CEFRprep in the same format.', 'Quloqchin taqing. 1 va 2-testlar haqiqiy mock imtihon yozuvlari; qolganlari xuddi shu formatda CEFRprep uchun yozilgan yangi testlar.')}</p>
  <button class="card lst-entry" data-go="lstrat"><span class="lst-eic">📘</span><span class="lst-etx"><b>${T('Strategy lessons', 'Strategiya darslari')}</b><span class="note">${T('6 short lessons: how to do each part, a worked example and practice', '6 ta qisqa dars: har bir part uchun usullar, namuna va mashq')}</span></span><span class="lst-ego" aria-hidden="true">→</span></button>
  <h2>🧩 ${T('Practise by part', 'Partlar boʻyicha mashq')}</h2>
  <div class="rparts" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr))">${[1, 2, 3, 4, 5, 6].map(p => `<button class="card rpc" style="--c:${LS_C[p]}" data-go="lpart" data-id="${p}"><span class="n">Part ${p}</span><b>${LS_P[p].ic} ${esc(lsPN(p))}</b><span class="note">${esc(T(...LS_P[p].d))} · ${LS_P[p].lv}</span><span class="note">${partDone(p)}/${LS.n} ${T('done', 'ishlandi')}</span><span class="tp"><i style="width:${partDone(p) / LS.n * 100}%"></i></span></button>`).join('')}</div>
  <h2>🎧 ${T('Full mock tests', 'Toʻliq mock testlar')}</h2><p class="note" style="margin-top:-6px">${T('Like the real exam: the audio plays by itself, part after part, and you can pause it with ⏸. P1–P6 open one part with a full player.', 'Haqiqiy imtihondek: audio oʻzi partma-part ijro etiladi, ⏸ bilan toʻxtatib turish mumkin. P1–P6 tugmalari bitta partni toʻliq pleer bilan ochadi.')}</p>
  <div class="rtests">${Array.from({ length: LS.n }, (_, i) => testCard(i + 1)).join('')}</div>
  <h2>📥 ${T('Materials to download', 'Yuklab olish uchun materiallar')}</h2><p class="note" style="margin-top:-6px">${T('Each file has the question paper, the answer key with explanations, the full transcript and the word list. Open it and choose "Save as PDF".', 'Har bir faylda savollar, izohli javoblar, toʻliq transkript va soʻzlar roʻyxati bor. Faylni oching va «PDF sifatida saqlash»ni tanlang.')}</p>
  <div class="rdl">${Array.from({ length: LS.n }, (_, i) => { const n = i + 1, lk = lsLocked(n); return `<div class="card"><span style="font-size:24px">🎧</span><b>Listening Test ${n}</b>${lk ? `<button data-go="premium">🔒 Premium</button>` : `<button class="pri" data-lspdf="${n}">⬇ PDF</button>`}</div>` }).join('')}</div>`;
  /* guests see the list (2026-12-20) but sign up before a PDF, like before a test */
  app.querySelectorAll('[data-lspdf]').forEach(b => b.onclick = () => (window.prepGate && !ME() && prepGate('ltest', +b.dataset.lspdf)) || lsPrint(+b.dataset.lspdf, b));
};

const LS_TIPS = {
  1: [['Read the three replies before you hear the sentence and guess what kind of sentence comes before them.', 'Gapni eshitishdan oldin uchta javobni oʻqing va ulardan oldin qanday gap kelishini taxmin qiling.'], ['Listen for the question word (who, where, how often…) and the tense.', 'Soʻroq soʻzi (who, where, how often…) va zamonni eshiting.'], ['A reply that repeats a word from the sentence is often a trap.', 'Gapdagi soʻzni takrorlaydigan javob koʻpincha tuzoq.']],
  2: [['Before the audio, decide what each gap needs: a number, a name, a noun.', 'Audiodan oldin har bir boʻshliqqa nima kerakligini aniqlang: son, nom, ot.'], ['The notes follow the order of the talk.', 'Eslatmalar nutq tartibida boradi.'], ['The speaker often corrects himself: write the second, final information.', 'Soʻzlovchi koʻpincha oʻzini tuzatadi: ikkinchi, oxirgi maʼlumotni yozing.'], ['Spelling counts. Check plurals.', 'Imlo muhim. Koʻplik qoʻshimchasini tekshiring.']],
  3: [['Underline the key idea in each option A–F.', 'Har bir A–F variantdagi asosiy fikrni belgilang.'], ['Every speaker mentions two or three options; only one is what they really mean.', 'Har bir soʻzlovchi ikki-uchta variantni tilga oladi; faqat bittasi asl fikri.'], ['Use the second listening to check the other speakers.', 'Ikkinchi tinglashda qolgan soʻzlovchilarni tekshiring.']],
  4: [['Find the starting point (you are here, the entrance) before the audio starts.', 'Audio boshlanishidan oldin boshlangʻich nuqtani (entrance, you are here) toping.'], ['Follow the directions with your finger: left, right, opposite, next to, at the end of.', 'Yoʻnalishlarni barmogʻingiz bilan kuzating: left, right, opposite, next to, at the end of.'], ['The places come in the order of the questions.', 'Joylar savollar tartibida aytiladi.']],
  5: [['Check whose opinion the question asks for: the man or the woman.', 'Savol kimning fikrini soʻrayotganini tekshiring: erkakmi, ayolmi.'], ['All three options are usually mentioned; the wrong ones are rejected or belong to the other speaker.', 'Uchala variant ham odatda tilga olinadi; notoʻgʻrilari rad etiladi yoki boshqa soʻzlovchiniki.'], ['The right answer is a paraphrase, not the same words.', 'Toʻgʻri javob — parafraza, ayni soʻzlar emas.']],
  6: [['Read the sentences first and predict the word type for each gap.', 'Avval gaplarni oʻqing va har bir boʻshliq uchun soʻz turkumini taxmin qiling.'], ['Write the exact word you hear, usually one word.', 'Eshitgan soʻzingizni aynan yozing, odatda bitta soʻz.'], ['Distractors are near the answer: listen to the end of the idea.', 'Chalgʻituvchilar javob yonida boʻladi: fikrni oxirigacha tinglang.']],
};
RV.lpart = async function (p) {
  lsStop(); p = +p || 1; if (!LS_P[p]) return go('listening');
  app.innerHTML = skel(3); await live(lsState());
  app.innerHTML = `<div style="max-width:980px;margin:0 auto"><button data-go="listening">← Listening</button>
  <h1 style="margin:14px 0 4px">${LS_P[p].ic} Part ${p}: ${esc(lsPN(p))}</h1><p class="note" style="margin:0;font-size:16px">${LS_P[p].lv} · ${esc(T(...LS_P[p].d))}</p>
  <div class="card" style="margin-top:16px"><h3 role="heading" aria-level="2">💡 ${T('How to do this part', 'Qanday ishlash kerak?')}</h3><ol style="margin:6px 0 0;padding-left:20px;line-height:1.6">${LS_TIPS[p].map(x => `<li>${esc(T(...x))}</li>`).join('')}</ol><button class="sm" style="margin-top:10px" data-go="lstrat" data-id="${p}">📘 ${T('Strategy lesson for this part', 'Shu part uchun strategiya darsi')}</button></div>
  <h2>${T('Choose a test', 'Testni tanlang')}</h2><div class="rtests">${Array.from({ length: LS.n }, (_, i) => { const n = i + 1, lk = lsLocked(n), b = lsBest(n, 'part', p); return `<button class="card rtc ${lk ? 'lk' : ''}" style="text-align:left" data-go="${lk ? 'premium' : 'ltest'}" data-id="${n}|part|${p}"><span class="hd"><b>Test ${n}</b>${n <= lsFree() ? `<span class="pill rfree">${T('Free', 'Bepul')}</span>` : n === window.WEEK?.l ? `<span class="pill rfree wmp">${T('Free this week', 'Shu hafta bepul')}</span>` : `<span class="pill rprem">Premium</span>`}</span><span class="note">${b ? `✅ ${T('Best', 'Eng yaxshi')}: <b>${b.c}/${b.n}</b>` : T('Not done yet', 'Hali ishlanmagan')}</span></button>` }).join('')}</div></div>`;
};

/* ---------- strategy lessons: one short lesson per part (listening/strategy.json, loaded when the view opens) ---------- */
const LS_ST_V = 3; /* bump with listening/strategy.json */
async function lsStratLoad() {
  if (LS.strat) return LS.strat;
  const r = await getFile('listening/strategy.json?v=' + LS_ST_V, {});
  return (LS.strat = await r.json());
}
const lsTx = o => esc(o == null ? '' : typeof o === 'string' ? o : (LANG() !== 'uz' && o.en ? o.en : o.uz));
const lsCanSay = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
function lsSay(lines, btn) {
  const ss = window.speechSynthesis, idle = T('Listen', 'Tinglash');
  const reset = () => { document.querySelectorAll('[data-lsay].on').forEach(b => { b.classList.remove('on'); b.textContent = '🔊 ' + idle }) };
  if (btn.classList.contains('on')) { ss.cancel(); reset(); return }
  ss.cancel(); reset();
  const all = ss.getVoices().filter(v => /^en/i.test(v.lang)), gb = all.filter(v => /GB/i.test(v.lang)), pool = gb.length > 1 ? gb : all;
  const who = []; let last = null;
  lines.forEach(l => { if (l.sp && !who.includes(l.sp)) who.push(l.sp) });
  lines.forEach((l, i) => {
    const u = new SpeechSynthesisUtterance(l.text), k = Math.max(0, who.indexOf(l.sp));
    u.lang = 'en-GB'; u.rate = .92; if (pool.length) u.voice = pool[k % pool.length]; if (pool.length < 2 && k % 2) u.pitch = .75;
    if (i === lines.length - 1) { u.onend = u.onerror = () => { if (btn.isConnected) reset() } }
    ss.speak(u); last = u;
  });
  if (last) { btn.classList.add('on'); btn.textContent = '⏹ ' + T('Stop', 'Toʻxtatish') }
}
function lsStScript(lines, open) {
  const say = lsCanSay() ? `<button class="sm" data-lsay>🔊 ${T('Listen', 'Tinglash')}</button>` : '';
  const body = `<div class="lst-scr">${lines.map(l => `<p>${l.sp ? `<span class="sp">${esc(l.sp)}</span>` : ''}${esc(l.text)}</p>`).join('')}</div>`;
  if (open) return `<div class="lst-say">${say}</div>${body}`;
  return `<div class="lst-say">${say}</div><details class="lst-det" ${lsCanSay() ? '' : 'open'}><summary>📜 ${T('Show the transcript', 'Matnni koʻrsatish')}</summary>${body}</details>`;
}
function lsStMap(m) {
  return `<div class="lst-map" role="img" aria-label="${T('Plan', 'Reja')}">${m.flat().map(c => c[0] === '~' ? `<span class="lw">${esc(c.slice(1))}</span>` : c[0] === '^' ? `<span class="le">▲ ${esc(c.slice(1))}</span>` : `<span class="lk">${esc(c)}</span>`).join('')}</div>`;
}
const lsStGap = (q, inner) => esc(q).replace('{{}}', inner);
function lsStLesson(S, L) {
  const ex = L.ex, P = LS_P[L.p], tn = L.go.split('|')[0];
  const mapKeys = ex.map ? ex.map.flat().filter(c => /^[A-Z]$/.test(c)).sort() : [];
  const optsOf = it => it.opts === 'list' ? ex.list : it.opts === 'map' ? mapKeys.map(k => ({ k, text: '' })) : it.opts;
  const exQ = ex.opts ? `<p class="lst-q">${esc(ex.q || '')}</p><div class="lst-os">${ex.opts.map(o => `<span class="lst-o ${o.k === ex.a ? 'ok' : ''}"><b>${o.k}</b> ${esc(o.text)}</span>`).join('')}</div>`
    : /\{\{\}\}/.test(ex.q) ? `<p class="lst-q">${lsStGap(ex.q, `<span class="lst-fill">${esc(ex.a)}</span>`)}</p>`
      : `<p class="lst-q">${esc(ex.q)} → <span class="lst-fill">${esc(ex.a)}</span></p>`;
  const item = (it, i) => {
    const os = optsOf(it), name = `<span class="pill">${T('Practice', 'Mashq')} ${i + 1}</span>`;
    const src = it.useEx ? `<p class="note">${T('Use the recording from the example above.', 'Yuqoridagi namuna matnidan foydalaning.')}</p>` : (it.ctx ? `<p class="lst-ctx">${lsTx(it.ctx)}</p>` : '') + lsStScript(it.script, false);
    const ask = os ? `<p class="lst-q">${esc(it.q || '')}</p><div class="lst-os ${it.opts === 'map' ? 'keys' : ''}">${os.map(o => `<button class="lst-o" data-k="${o.k}"><b>${o.k}</b>${o.text ? ' ' + esc(o.text) : ''}</button>`).join('')}</div>`
      : `<p class="lst-q">${lsStGap(it.q, `<input class="rg lst-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${T('Your answer', 'Javobingiz')}">`)}</p><button class="sm lst-chk">${T('Check', 'Tekshirish')}</button>`;
    return `<div class="card lst-it" data-i="${i}"><div class="row" style="justify-content:space-between;gap:8px">${name}<button class="sm ghost2 lst-show">${T('Show answer', 'Javobni koʻrsatish')}</button></div>${src}${ask}<div class="lst-why" hidden></div></div>`;
  };
  const nx = S.lessons.find(x => x.p === L.p + 1);
  return `<div class="lst-wrap"><button data-go="lstrat">← ${T('Strategy lessons', 'Strategiya darslari')}</button>
  <p class="lst-kick" style="--c:${LS_C[L.p]}">Part ${L.p} · ${P.ic} ${esc(lsPN(L.p))} · ${P.lv}</p>
  <h1 class="lst-h1">${lsTx(L.title)}</h1>
  <div class="card lst-c"><h3 role="heading" aria-level="2">🎯 ${T('What this part tests', 'Bu part nimani tekshiradi')}</h3><p>${lsTx(L.tests)}</p></div>
  <div class="card lst-c"><h3 role="heading" aria-level="2">💡 ${T('Strategies', 'Strategiyalar')}</h3><ol class="lst-tips">${L.tips.map(x => `<li>${lsTx(x)}</li>`).join('')}</ol></div>
  <div class="card lst-c"><h3 role="heading" aria-level="2">📖 ${T('Worked example', 'Namuna tahlili')}</h3><p class="lst-ctx">${lsTx(ex.task)}</p>${ex.map ? lsStMap(ex.map) : ''}${ex.list ? `<ul class="lst-list">${ex.list.map(o => `<li><b>${o.k}</b> ${esc(o.text)}</li>`).join('')}</ul>` : ''}${lsStScript(ex.script, true)}${exQ}<div class="lst-steps">${ex.steps.map(s => `<p>${esc(s)}</p>`).join('')}</div></div>
  <h2 class="lst-h2">✍️ ${T('Your turn', 'Endi siz')}</h2>${L.practice.map(item).join('')}
  <div class="card lst-cta"><b>${T('Ready? Try a real part now.', 'Tayyormisiz? Endi haqiqiy partni ishlang.')}</b><span class="note">Listening Test ${tn} · Part ${L.p} · ${T('free', 'bepul')}</span>
   <div class="row"><button class="pri big" data-go="ltest" data-id="${esc(L.go)}">🎧 ${T('Practise now', 'Endi mashq qiling')}</button><button data-go="lpart" data-id="${L.p}">${T('All tests for this part', 'Shu partning barcha testlari')}</button></div></div>
  ${nx ? `<button class="lst-next" data-go="lstrat" data-id="${nx.p}">${T('Next lesson', 'Keyingi dars')}: Part ${nx.p} · ${esc(lsPN(nx.p))} →</button>` : `<button class="lst-next" data-go="lstrat">${T('All lessons', 'Barcha darslar')} →</button>`}</div>`;
}
function lsStWire(L) {
  const ex = L.ex;
  app.querySelectorAll('[data-lsay]').forEach(b => b.onclick = () => { const it = b.closest('.lst-it'), P = it ? L.practice[+it.dataset.i] : null; lsSay(P && !P.useEx ? P.script : ex.script, b) });
  const done = () => { const all = [...app.querySelectorAll('.lst-it')]; if (all.length && all.every(x => x.dataset.done)) { const D = store.get('lstrat', {}); if (!D[L.p]) { D[L.p] = Date.now(); store.set('lstrat', D) } } };
  app.querySelectorAll('.lst-it').forEach(box => {
    const it = L.practice[+box.dataset.i], A = it.a, why = box.querySelector('.lst-why');
    const reveal = (ok, mine) => {
      box.dataset.done = 1;
      box.querySelectorAll('.lst-o').forEach(o => { o.disabled = true; o.classList.toggle('ok', A.includes(o.dataset.k)); if (o.dataset.k === mine && !ok) o.classList.add('bad') });
      const inp = box.querySelector('.lst-in'); if (inp) { inp.readOnly = true; inp.classList.add(ok ? 'ok' : 'bad') }
      const c = box.querySelector('.lst-chk'); if (c) c.remove(); box.querySelector('.lst-show')?.remove();
      why.hidden = false;
      why.innerHTML = `<b class="${ok ? 'y' : mine == null ? '' : 'n'}">${ok ? '✅ ' + T('Correct!', 'Toʻgʻri!') : (mine == null ? '' : '❌ ' + T('Not quite.', 'Unchalik emas.') + ' ') + T('Answer', 'Javob') + ': ' + esc(A[0])}</b><p>${esc(it.uz)}</p>`;
      box.querySelector('details.lst-det')?.setAttribute('open', '');
      done();
    };
    box.querySelectorAll('.lst-o').forEach(o => o.onclick = () => reveal(A.includes(o.dataset.k), o.dataset.k));
    const inp = box.querySelector('.lst-in'), chk = box.querySelector('.lst-chk');
    if (inp) { const go2 = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return } reveal(A.some(a => lsNorm(a) === lsNorm(v)), v) }; chk.onclick = go2; inp.onkeydown = e => { if (e.key === 'Enter') go2() } }
    box.querySelector('.lst-show').onclick = () => reveal(false, null);
  });
}
RV.lstrat = async function (id) {
  lsStop(); const p = +id || 0, tok = LS.stTok = (LS.stTok || 0) + 1;
  app.innerHTML = skel(2) + skel(3);
  let S; try { S = await live(lsStratLoad()) } catch (e) { if (tok !== LS.stTok) return; app.innerHTML = `<div class="card" style="max-width:560px;margin:4vh auto;text-align:center"><p>${T('Could not load the lessons. Check the internet and try again.', 'Darslarni yuklab boʻlmadi. Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" data-go="lstrat" data-id="${p || ''}">🔁 ${T('Try again', 'Qayta urinish')}</button></div>`; return }
  if (tok !== LS.stTok) return;
  const L = p && S.lessons.find(x => x.p === p);
  if (L) { app.innerHTML = lsStLesson(S, L); lsStWire(L); anim(); return }
  const D = store.get('lstrat', {}), nd = S.lessons.filter(x => D[x.p]).length;
  app.innerHTML = `<div class="lst-wrap"><button data-go="listening">← Listening</button>
  <h1 class="lst-h1">📘 ${T('Listening strategy lessons', 'Listening strategiya darslari')}</h1>
  <p class="note lst-sub">${T('One short lesson for each part: what it tests, how to do it, a worked example and two practice items. About 3 minutes each.', 'Har bir part uchun bitta qisqa dars: nimani tekshiradi, qanday ishlash kerak, namuna tahlili va ikkita mashq. Har biri taxminan 3 daqiqa.')}</p>
  <p class="note">${nd}/${S.lessons.length} ${T('lessons done', 'dars tugatildi')}</p>
  <div class="rparts lst-grid">${S.lessons.map(x => `<button class="card rpc" style="--c:${LS_C[x.p]}" data-go="lstrat" data-id="${x.p}"><span class="n">Part ${x.p} · Q${{ 1: '1–8', 2: '9–14', 3: '15–18', 4: '19–23', 5: '24–29', 6: '30–35' }[x.p]}</span><b>${LS_P[x.p].ic} ${esc(lsPN(x.p))}</b><span class="note">${lsTx(x.title).replace(/^[^:]*:\s*/, '')}</span><span class="note">${D[x.p] ? '✅ ' + T('Done', 'Tugatildi') : '⏱ ~' + (x.min || 3) + ' ' + T('min', 'daq')}</span></button>`).join('')}</div></div>`;
  anim();
};

/* ---------- exam ---------- */
function lsGap(text, E) {
  return esc(text).replace(/\{\{(\d+)\}\}/g, (_, q) => { const v = E.ans[q] || ''; const ok = lsOk(E.t, q, v), cl = E.rev ? (ok ? 'ok' : 'bad') : ''; return `<span class="qn">${q}</span><input class="rg ${cl}" data-q="${q}" value="${esc(v)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${E.rev ? 'readonly' : ''} aria-label="${T('Gap', 'Boʻshliq')} ${q}">${E.rev && !ok ? `<b style="color:var(--ok)">${esc(lsAns(E.t, q))}</b>` : ''}${E.rev ? `<button class="rexb" data-rx="${q}">💡</button>` : ''}` });
}
function lsOpts(E, q, opts) {
  const v = E.ans[q] || '', A = E.t.ans[q]?.a[0];
  return `<div role="radiogroup">${opts.map(o => { const cl = E.rev ? (o.k === A ? 'ok' : o.k === v ? 'bad' : '') : ''; return `<label class="ropt ${cl}"><input type="radio" name="lq${q}" value="${o.k}" ${v === o.k ? 'checked' : ''} ${E.rev ? 'disabled' : ''} data-q="${q}"><span><b>${o.k}</b>&nbsp; ${esc(o.text)}</span></label>` }).join('')}</div>`;
}
function lsSel(E, q, keys) {
  const v = E.ans[q] || '', ok = lsOk(E.t, q, v);
  return `<select class="rsel ${E.rev ? (ok ? 'ok' : 'bad') : ''}" data-q="${q}" ${E.rev ? 'disabled' : ''} aria-label="${T('Question', 'Savol')} ${q}"><option value="">–</option>${keys.map(k => `<option ${v === k ? 'selected' : ''}>${k}</option>`).join('')}</select>${E.rev && !ok ? ` <b style="color:var(--ok)">→ ${esc(lsAns(E.t, q))}</b>` : ''}${E.rev ? `<button class="rexb" data-rx="${q}">💡 ${T('Why', 'Izoh')}</button>` : ''}`;
}
const lsExB = (E, q) => E.rev ? `<button class="rexb" data-rx="${q}">💡 ${T('Why', 'Izoh')}</button>` : '';
function lsPartHTML(E, P) {
  let h = `<p class="ins"><b>Part ${P.n}.</b> ${esc(P.instr)}</p>`;
  if (P.type === 'reply') h += P.qs.map(q => `<div class="rq" id="rq${q.n}"><div class="qt"><span class="qn">${q.n}</span> ${E.rev ? `<i class="note">«${esc(P.script[q.n - P.q[0]]?.text || '')}»</i>` : ''}${lsExB(E, q.n)}</div>${lsOpts(E, q.n, q.opts)}</div>`).join('');
  else if (P.type === 'gap') h += `<div class="lnotes">${P.title ? `<p class="ttl">${esc(P.title)}</p>` : ''}${P.lines.map(l => l.h ? `<h3>${esc(l.h)}</h3>` : `<p>${lsGap(l.t, E)}</p>`).join('')}</div>`;
  else if (P.type === 'match') { const keys = P.opts.map(o => o.k); h += `<div class="lmapw"><div>${P.qs.map(q => `<div class="lqrow" id="rq${q.n}"><span class="qn">${q.n}</span><span class="tx">${esc(q.text)}</span>${lsSel(E, q.n, keys)}</div>`).join('')}</div><ul class="rlist card" style="padding:8px 14px">${P.opts.map(o => `<li><b>${o.k}</b><span>${esc(o.text)}</span></li>`).join('')}</ul></div>` }
  else if (P.type === 'map') h += `<div class="lmapw"><div>${lsMap(P)}</div><div>${P.qs.map(q => `<div class="lqrow" id="rq${q.n}"><span class="qn">${q.n}</span><span class="tx">${esc(q.text)}</span>${lsSel(E, q.n, P.keys)}</div>`).join('')}</div></div>`;
  else if (P.type === 'mcq') h += P.groups.map(g => `<div class="lgrp"><h3>${esc(g.title)}</h3><p class="ctx">${esc(g.ctx)}</p>${g.qs.map(q => `<div class="rq" id="rq${q.n}"><div class="qt"><span class="qn">${q.n}</span> ${esc(q.text)}${lsExB(E, q.n)}</div>${lsOpts(E, q.n, q.opts)}</div>`).join('')}</div>`).join('');
  if (E.rev || (E.mode === 'part' && E.done)) h += lsTrHTML(P, E.trOpen?.[P.n]);
  return h;
}
function lsTrHTML(P, open) {
  return `<details class="ltr card" ${open ? 'open' : ''} data-trp="${P.n}"><summary style="cursor:pointer;font-weight:800">📜 ${T('Transcript', 'Transkript')}${P.script.some(s => s.uz) ? ' + ' + T('Uzbek translation', 'oʻzbekcha tarjima') : ''}</summary>${P.script.map(s => `<p ${s.t != null ? `data-t="${s.t}"` : ''}>${s.sp ? `<span class="sp">${esc(s.sp)}</span>` : ''}${esc(s.text)}${s.uz ? `<span class="uz">${esc(s.uz)}</span>` : ''}</p>`).join('')}</details>`;
}
function lsQsOf(E) { return E.mode === 'mock' ? Array.from({ length: 35 }, (_, i) => i + 1) : lsQs(E.t.parts[E.part - 1]) }

/* audio: one <audio>, one part at a time. A file that does not load (or stops loading for 12 s) shows a card with "Try again" at the same second */
function lsAudio() {
  if (!LS.au) {
    const a = LS.au = new Audio(); a.preload = 'auto';
    const calmDown = () => { clearTimeout(LS.wT); document.querySelector('.laerr.slow')?.remove() };
    const watch = () => { clearTimeout(LS.wT); LS.wT = setTimeout(() => { if (a.readyState < 3 && (!a.paused || (LS.req && LS.req.play && a.readyState < 1))) lsErrCard(true) }, 12000) };
    a.addEventListener('error', () => { clearTimeout(LS.wT); if (LS.req && a.error) lsErrCard() });
    ['waiting', 'stalled', 'play'].forEach(n => a.addEventListener(n, watch));
    ['playing', 'timeupdate', 'canplay', 'pause'].forEach(n => a.addEventListener(n, calmDown));
    a.addEventListener('timeupdate', () => { if (a.currentTime) LS.pos = a.currentTime });
    LS.watch = watch;
  }
  return LS.au;
}
function lsPlayPart(P, at, autoplay, fresh) {
  const a = lsAudio(), src = new URL(P.audio, location.href).href, my = LS.req = { P, at: at || 0, play: !!autoplay };
  if (a.src !== src || a.error || fresh) { a.src = src; a.load() }
  LS.stopAt = 0; LS.pos = at || 0; document.querySelector('.laerr')?.remove(); if (autoplay && a.readyState < 3) LS.watch();
  const go2 = () => { if (LS.req !== my) return; try { a.currentTime = at || 0 } catch (e) { } if (autoplay) a.play().catch(lsPlayErr) };
  if (a.readyState >= 1) go2(); else a.addEventListener('loadedmetadata', go2, { once: true });
}
/* play() was refused: a broken file → the error card; a browser that wants a tap first → "tap to continue" */
function lsPlayErr(e) { if (LS.au && LS.au.error) lsErrCard(); else if (!e || e.name !== 'AbortError') lsNeedTap() }
function lsErrCard(slow) {
  const E = LS.E, r = LS.req, old = document.querySelector('.laerr'); if (!E || !r || !document.querySelector('.rx.lx') || (old && (slow || !old.classList.contains('slow')))) return;
  if (old) old.remove(); document.querySelector('.ltap')?.remove();
  const at = LS.pos || r.at, play = r.play || !LS.au.paused || (E.mode === 'mock' && !E.rev), stop = LS.stopAt, d = document.createElement('div'); d.className = 'lstart laerr' + (slow ? ' slow' : '');
  d.innerHTML = `<div class="card"><div style="font-size:40px">${window.LI ? LI('wifi-off') : '🔇'}</div><h2 style="margin:6px 0">${slow ? T('The audio is loading slowly', 'Audio sekin yuklanyapti') : T('The audio did not load', 'Audio yuklanmadi')}</h2><p style="margin:0 0 14px">${T('Your answers are saved. Check the internet and try again.', 'Javoblaringiz saqlangan. Internetni tekshirib, qayta urinib koʻring.')}</p><div class="row" style="justify-content:center;gap:8px"><button class="pri big" data-ar="1">${T('Try again', 'Qayta urinish')}</button><button class="big" data-ar="0">${slow ? T('Wait', 'Kutish') : T('Close', 'Yopish')}</button></div></div>`;
  document.body.appendChild(d); const shut = cpModal(d, slow ? T('The audio is loading slowly', 'Audio sekin yuklanyapti') : T('The audio did not load', 'Audio yuklanmadi'), () => d.remove());
  d.querySelector('[data-ar="1"]').onclick = () => { shut(); if (LS.E === E) { lsPlayPart(r.P, at, play, true); LS.stopAt = stop } };
  d.querySelector('[data-ar="0"]').onclick = shut;
}
function lsNeedTap() {
  if (document.querySelector('.lstart')) return;
  const d = document.createElement('div'); d.className = 'lstart ltap';
  d.innerHTML = `<div class="card"><div style="font-size:46px">🔊</div><p style="font-size:18px">${T('Tap to continue the audio.', 'Audioni davom ettirish uchun bosing.')}</p><button class="pri big" id="lsTap">▶ ${T('Continue', 'Davom etish')}</button></div>`;
  document.body.appendChild(d); d.querySelector('#lsTap').onclick = () => { d.remove(); LS.au.play().catch(e => { if (LS.au.error) lsPlayErr(e) }) };
}
function lsBarHTML(E) {
  if (E.mode === 'mock' && !E.rev) return `<div class="lbar" id="lsBar"><button id="lsPP" aria-label="${T('Pause / play', 'Toʻxtatish / davom ettirish')}" title="${T('Pause / play', 'Toʻxtatish / davom ettirish')}">${LS.au && !LS.au.paused ? '⏸' : '▶'}</button><span class="lv">🔊 <span id="lsNow">${E.ap ? 'Part ' + E.ap : ''}</span></span><span class="pg"><i id="lsPg"></i></span><span class="tt" id="lsTt">0:00</span></div>`;
  return `<div class="lbar" id="lsBar"><button id="lsPP" aria-label="${T('Play', 'Tinglash')}">▶</button><button class="g" id="lsBk" title="${T('Back 5 s', '5 soniya orqaga')}">↺ 5</button><span class="pg" id="lsPgW" title="${T('Jump', 'Oʻtish')}"><i id="lsPg"></i></span><span class="tt" id="lsTt">0:00</span><select id="lsSp" aria-label="${T('Speed', 'Tezlik')}"><option value="1">1×</option><option value="0.9">0.9×</option><option value="0.8">0.8×</option></select></div>`;
}
function lsPPSet(b, paused) { const k = paused ? 'p' : 'g'; if (b.dataset.st === k) return; b.dataset.st = k; b.textContent = paused ? '▶' : '⏸'; b.setAttribute('aria-label', paused ? T('Play', 'Tinglash') : T('Pause', 'Pauza')) }
const lsKeep = E => { if (!E.rev && !E.duel) cpCurSet('lscur', E.key, { ans: E.ans, start: E.start, el: Math.round((Date.now() - E.start) / 1000), ap: E.ap, apos: E.apos, endAt: E.endAt }) };
function lsWireBar(E) {
  const a = lsAudio(), pg = $('#lsPg'), tt = $('#lsTt');
  const upd = () => { if (LS.stopAt && a.currentTime > LS.stopAt) { LS.stopAt = 0; a.pause() } const p0 = $('#lsPP'); if (p0) { lsPPSet(p0, a.paused); p0.disabled = E.mode === 'mock' && !E.rev && !E.ap } if (!pg || !a.duration) return; pg.style.width = (a.currentTime / a.duration * 100) + '%'; tt.textContent = lsFmt(a.currentTime) + ' / ' + lsFmt(a.duration); lsHiTr(E, a.currentTime) };
  a.ontimeupdate = upd; a.onplay = a.onpause = upd;
  const pp = $('#lsPP'); if (pp) pp.onclick = e => { e.preventDefault(); e.stopPropagation(); if (E.mode === 'mock' && !E.rev && !E.ap) return; if (a.paused) a.play().catch(lsPlayErr); else { a.pause(); if (E.mode === 'mock' && !E.rev && E.ap) { E.apos = a.currentTime; lsKeep(E) } } upd() };
  const bk = $('#lsBk'); if (bk) bk.onclick = () => { a.currentTime = Math.max(0, a.currentTime - 5) };
  const w = $('#lsPgW'); if (w) w.onclick = e => { const r = w.getBoundingClientRect(); if (a.duration) a.currentTime = (e.clientX - r.left) / r.width * a.duration };
  const sp = $('#lsSp'); if (sp) { sp.value = String(a.playbackRate || 1); sp.onchange = () => { a.playbackRate = +sp.value } }
  upd();
}
function lsHiTr(E, t) {
  const box = document.querySelector('.rx .ltr[open]'); if (!box || E.mode === 'mock' && !E.rev) return;
  let cur = null; box.querySelectorAll('p[data-t]').forEach(p => { if (+p.dataset.t <= t + .3) cur = p });
  box.querySelectorAll('p.on').forEach(p => p !== cur && p.classList.remove('on')); if (cur) cur.classList.add('on');
}

function lsRender() {
  const E = LS.E, t = E.t, P = t.parts[E.cur - 1], qs = lsQsOf(E);
  const tabs = E.mode === 'mock' ? `<div class="rx-tabs">${t.parts.map(p => { const q = lsQs(p), d = q.filter(x => E.ans[x]).length; return `<button data-rp="${p.n}" class="${p.n === E.cur ? 'on' : ''}">${E.ap === p.n && !E.rev ? '🔊 ' : ''}<span class="pl">Part ${p.n}</span><span class="ps">P${p.n}</span> <small>${d}/${q.length}</small></button>` }).join('')}</div>` : `<span class="pill" style="background:rgba(255,255,255,.14);color:#fff">Part ${E.part}<span class="pnm">: ${esc(lsPN(E.part))}</span></span>`;
  const navBtn = q => { const cl = E.rev ? (lsOk(t, q, E.ans[q]) ? 'ok' : 'bad') : E.ans[q] ? 'a' : ''; return `<button class="${cl}" data-rq="${q}" data-pp="${lsPartOf(t, q).n}">${q}</button>` };
  const x = document.querySelector('.rx') || (() => { const d = document.createElement('div'); d.className = 'rx lx'; document.body.appendChild(d); return d })();
  document.body.classList.add('rdx-on');
  const sc = x.querySelector('#rxA')?.scrollTop || 0, same = x.dataset.cur === String(E.cur);
  if (!E.rev) rdHlSave(E);
  x.dataset.cur = E.cur;
  x.innerHTML = `<div class="rx-top"><b role="heading" aria-level="1">Listening Test ${t.id}</b>${tabs}${lsBarHTML(E)}<span class="sp"></span>${E.rev ? `<span class="pill" style="background:var(--acc);color:var(--acc-ink)">${E.score}/${E.tot}</span><button id="rxRes">📊 ${T('Result', 'Natija')}</button><button id="rxClose" aria-label="${T('Close', 'Yopish')}">✕</button>` : `${E.mode === 'mock' ? `<span class="tm" id="rxTm" title="${T('Time to check after the audio', 'Audiodan keyin tekshirish vaqti')}">${E.endAt ? '--:--' : '🎧'}</span>` : `<span class="tm" id="rxTm">--:--</span>`}<button id="rxClose" title="${T('Leave', 'Chiqish')}" aria-label="${T('Leave', 'Chiqish')}">✕</button>`}</div>
   <div class="rx-body one"><div class="rx-pane" id="rxA">${lsPartHTML(E, P)}</div></div>
   <div class="rx-nav" data-cur="${E.cur}"><span class="lbl">${E.rev ? T('Tap a number to see why', 'Izoh uchun raqamni bosing') : T('Answered', 'Javob berilgan') + ': ' + qs.filter(q => E.ans[q]).length + '/' + qs.length}</span>${qs.map(navBtn).join('')}${E.rev ? '' : `<button class="rx-fin" id="rxSub">✅ <span class="finL">${T('Finish test', 'Testni yakunlash')}</span><span class="finS">${T('Finish', 'Yakunlash')}</span></button>`}</div><button id="rxHl" type="button">🖍 ${T('Highlight', 'Belgilash')}</button>`;
  if (!E.rev) rdHlRestore(x, E);
  if (same) x.querySelector('#rxA').scrollTop = sc;
  x.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { E.cur = +b.dataset.rp; lsRender() });
  x.querySelectorAll('[data-rq]').forEach(b => b.onclick = () => { const q = +b.dataset.rq, p = lsPartOf(t, q).n; if (E.mode === 'part' && p !== E.part) return; if (p !== E.cur) { E.cur = p; lsRender() } if (E.rev) lsExplain(q); else lsFocus(q) });
  x.querySelectorAll('[data-rx]').forEach(b => b.onclick = e => { e.preventDefault(); lsExplain(+b.dataset.rx) });
  x.querySelectorAll('details.ltr').forEach(d => d.ontoggle = () => { E.trOpen = E.trOpen || {}; E.trOpen[d.dataset.trp] = d.open });
  x.querySelectorAll('.ltr p[data-t]').forEach(p => p.onclick = () => { if (E.mode === 'mock' && !E.rev) return; lsPlayPart(P, +p.dataset.t, true) });
  if (!E.rev) {
    const save = () => { lsKeep(E); lsNavMark() };
    x.querySelectorAll('input.rg').forEach(i => i.oninput = () => { const v = i.value.trim(); if (v) E.ans[i.dataset.q] = v; else delete E.ans[i.dataset.q]; save() });
    x.querySelectorAll('input[type=radio]').forEach(i => i.onchange = () => { E.ans[i.dataset.q] = i.value; save() });
    x.querySelectorAll('select.rsel').forEach(s => s.onchange = () => { if (s.value) E.ans[s.dataset.q] = s.value; else delete E.ans[s.dataset.q]; save() });
    $('#rxSub').onclick = async () => { const left = qs.filter(q => !E.ans[q]).length; if (left && !await lsAsk(T(`${left} questions have no answer. Finish anyway?`, `${left} ta savolga javob berilmagan. Baribir yakunlaysizmi?`), T('Finish', 'Yakunlash'), T('Back to the test', 'Testga qaytish'))) return; lsSubmit() };
    $('#rxClose').onclick = async () => { if (await lsAsk(T('Leave the test? The audio stops. Your answers are kept on this device.', 'Testdan chiqasizmi? Audio toʻxtaydi. Javoblaringiz shu qurilmada saqlanadi.'), T('Leave', 'Chiqish'), T('Stay', 'Qolish'))) { lsClose(); go(E.back, E.backId) } };
  } else {
    $('#rxClose').onclick = () => { lsClose(); go(E.back, E.backId) };
    const r = $('#rxRes'); if (r) r.onclick = () => { lsClose(); lsResult() };
  }
  if (E.mode === 'part' || E.rev) { if (!E.rev || E.mode === 'part' || E.cur) { const a = lsAudio(), want = new URL(P.audio, location.href).href; if (a.src !== want) { a.pause(); lsPlayPart(P, 0, false) } } }
  rdHlBind(x, E);
  lsWireBar(E);
  lsTick();
}
function lsNavMark() { const E = LS.E, x = document.querySelector('.rx'); if (!x || E.rev) return; const qs = lsQsOf(E); x.querySelectorAll('[data-rq]').forEach(b => b.classList.toggle('a', !!E.ans[b.dataset.rq])); const l = x.querySelector('.rx-nav .lbl'); if (l) l.textContent = T('Answered', 'Javob berilgan') + ': ' + qs.filter(q => E.ans[q]).length + '/' + qs.length; x.querySelectorAll('.rx-tabs [data-rp]').forEach(b => { const q = lsQs(E.t.parts[+b.dataset.rp - 1]); b.querySelector('small').textContent = q.filter(z => E.ans[z]).length + '/' + q.length }) }
function lsFocus(q) { const x = document.querySelector('.rx'), el = x.querySelector(`[data-q="${q}"]`), box = x.querySelector('#rq' + q) || el; box?.scrollIntoView({ behavior: cpSmooth(), block: 'center' }); setTimeout(() => el?.focus({ preventScroll: true }), 250) }
function lsTick() {
  const E = LS.E; clearInterval(LS.timer); if (E.rev) return;
  const f = () => {
    const el = document.getElementById('rxTm'); if (!el) return;
    if (E.mode === 'mock') { if (!E.endAt) return; const left = lsAfter - (Date.now() - E.endAt) / 1000; el.textContent = lsFmt(left); el.classList.toggle('low', left < 60); if (left <= 0) { clearInterval(LS.timer); alertBox(T('Time is up.', 'Vaqt tugadi.')); lsSubmit() } }
    else el.textContent = lsFmt((Date.now() - E.start) / 1000);
  };
  f(); LS.timer = setInterval(f, 1000);
}
/* the mock: parts play one after another, once, like the real exam */
function lsMockPlay(from, at) {
  const E = LS.E, t = E.t, a = lsAudio();
  E.ap = from; E.cur = from; lsRender();
  a.onended = () => { if (LS.E !== E || E.rev) return; if (E.ap < t.parts.length) lsMockPlay(E.ap + 1, 0); else { E.ap = 0; E.endAt = Date.now(); E.apos = 0; lsKeep(E); lsRender(); alertBox(T(`The recording has finished. You have ${lsAfter / 60} minutes to check your answers.`, `Yozuv tugadi. Javoblarni tekshirish uchun ${lsAfter / 60} daqiqa bor.`)) } };
  lsPlayPart(t.parts[from - 1], at || 0, true);
  lsWireBar(E);
  if (LS.keepF) a.removeEventListener('timeupdate', LS.keepF); /* one listener, not one per part */
  let last = -1; const keep = LS.keepF = () => { if (LS.E !== E || E.rev || !E.ap || !a.currentTime) return; E.apos = a.currentTime; const s = Math.floor(a.currentTime / 3); if (s !== last) { last = s; lsKeep(E) } };
  a.addEventListener('timeupdate', keep);
}
function lsAsk(msg, yes, no) {
  return new Promise(res => {
    document.querySelector('.lask [data-a="0"]')?.click(); document.querySelector('.lask')?.remove();
    const d = document.createElement('div'); d.className = 'lstart lask'; let ans = false;
    d.innerHTML = `<div class="card"><p style="font-size:17px;line-height:1.5;margin:4px 0 14px">${esc(msg)}</p><div class="row" style="justify-content:center"><button class="pri big" data-a="1">${esc(yes)}</button><button class="big" data-a="0">${esc(no)}</button></div></div>`;
    document.body.appendChild(d); const shut = cpModal(d, msg, () => { d.remove(); res(ans) });
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b && e.target !== d) return; ans = !!b && b.dataset.a === '1'; shut() };
    d.querySelector('[data-a="1"]').focus({ preventScroll: true }); /* Enter = yes, Esc = no (brand/testui.js) */
  });
}
function lsClose() { lsStop(); document.querySelector('.lask [data-a="0"]')?.click(); document.querySelector('.rx')?.remove(); document.querySelector('.rmod')?.remove(); document.querySelector('.lstart')?.remove() }

RV.ltest = async function (id) {
  lsStop(); const [n0, mode, p0] = String(id || '').split('|'), n = +n0, part = +p0 || 0;
  const again = window.lastRes && lastRes.take('l', id);
  if (!n || (n > LS.n && !(window.hwRlOpen && hwRlOpen('l', n))) || !['mock', 'part'].includes(mode)) return go('listening');
  app.innerHTML = skel(3); await live(lsState());
  if (again) { let t; try { t = await live(lsLoad(n)) } catch (e) { return cpLastCard('l', again) } LS.E = Object.assign(cpLastE(again, t, mode, part), { ap: 0, apos: 0, endAt: 0 }); lsResult(); return cpLastKeep('l', LS.E) }
  if (lsLocked(n)) return RD.dead ? rdDeadCard('listening') : go('premium');
  let t; try { t = await live(lsLoad(n)) } catch (e) { if (/wrong pin/i.test(e.message)) return rdDeadCard('listening'); if (e.code === 'login') { store.set('afterLogin', 'listening'); return go('account') } if (/premium/i.test(e.message)) return planNow() ? planStop('test', 'listening') : go('premium'); if (e.net && typeof rdNetCard === 'function') return rdNetCard('listening', 'ltest', id, e); window.errReport && errReport('listening t' + n + ': ' + e.message, 'ltest'); app.innerHTML = `<div class="card"><p>${/no key/.test(e.message) ? T('This test is being set up and will open soon. Please choose another test for now.', 'Bu test hozir sozlanmoqda va tez orada ochiladi. Hozircha boshqa testni tanlang.') : T('Could not open the test', 'Testni ochib boʻlmadi') + ': ' + esc(errT(e))}</p><button data-go="listening">← Listening</button></div>`; return }
  if (mode === 'part' && !t.parts[part - 1]) return go('listening');
  const key = lsKey(n, mode, part), cur = cpCurGet('lscur', key), resume = !!cur; /* the audio sets the pace, so an unfinished test can always go on from its place */
  if (mode === 'mock' && !resume && !mockFree('l', n) && !(await live(planUse('mock', 'l' + n)))) return planStop('mock', 'listening');
  LS.E = { t, mode, part, key, cur: mode === 'part' ? part : 1, ans: resume ? cur.ans : {}, start: resume ? Date.now() - cpCurEl(cur) * 1000 : Date.now(), rev: false, back: mode === 'part' ? 'lpart' : 'listening', backId: mode === 'part' ? part : undefined, ap: 0, apos: resume ? cur.apos || 0 : 0, endAt: resume ? cur.endAt || 0 : 0 };
  const E = LS.E;
  app.innerHTML = `<div class="card" style="max-width:560px;margin:4vh auto;text-align:center"><p class="note">${T('The test is open.', 'Test ochiq.')}</p><button class="pri" id="lsBack">${T('Back to the test', 'Testga qaytish')}</button></div>`;
  $('#lsBack').onclick = () => lsRender();
  if (mode === 'part') { lsRender(); if (resume) alertBox(T('Your earlier answers were restored.', 'Avvalgi javoblaringiz tiklandi.')); return }
  if (resume && E.endAt) { lsRender(); return }
  /* mock: a start screen (browsers need a tap before audio plays) */
  lsRender();
  const d = document.createElement('div'); d.className = 'lstart';
  const rs = resume && cur.ap;
  d.innerHTML = `<div class="card"><div style="font-size:46px">🎧</div><h2 style="margin:6px 0">Listening Test ${n}</h2><p style="font-size:17px;line-height:1.55">${T('6 parts, 35 questions. Each recording is played twice, like the real exam. You can pause the audio with the ⏸ button at the top. Before each part you have time to read the questions. After the last part you get 3 minutes to check.', '6 ta part, 35 ta savol. Har bir yozuv ikki marta eshittiriladi, xuddi haqiqiy imtihondagidek. Audioni yuqoridagi ⏸ tugmasi bilan toʻxtatib turish mumkin. Har bir partdan oldin savollarni oʻqish uchun vaqt beriladi. Oxirgi partdan keyin tekshirish uchun 3 daqiqa bor.')}</p>
   <p class="note">🔊 ${T('Put on headphones and check the volume.', 'Quloqchin taqing va ovoz balandligini tekshiring.')}</p><button class="pri big" id="lsGo">▶ ${rs ? T('Continue from Part ', 'Davom etish: Part ') + cur.ap : T('Start the test', 'Testni boshlash')}</button></div>`;
  document.body.appendChild(d); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Listening Test ' + n); d.querySelector('#lsGo').focus({ preventScroll: true });
  d.querySelector('#lsGo').onclick = () => { d.remove(); if (!rs) E.start = Date.now(); lsMockPlay(rs ? cur.ap : 1, rs ? Math.max(0, (cur.apos || 0) - 3) : 0) };
};

async function lsSubmit() {
  const E = LS.E; if (!E || E.rev) return; /* a second tap or the timer: the result is saved once */
  clearInterval(LS.timer); if (LS.au) LS.au.pause();
  const qs = lsQsOf(E), secs = Math.max(0, Math.min(7200, Math.round((Date.now() - E.start) / 1000)));
  E.score = qs.filter(q => lsOk(E.t, q, E.ans[q])).length; E.tot = qs.length; E.secs = secs; E.rev = true; E.when = Date.now();
  cpCurDel('lscur', E.key);
  lsSaveLocal(E.t.id, E.mode, E.part, E.score, E.tot);
  const me = ME(); E.saved = null;
  if (me && cloudOn()) {
    const A = {}; qs.forEach(q => A[q] = E.ans[q] || '');
    cpSend(E, 'listening_save', { p_sid: me.sid, p_pin: me.pin, p_test: E.t.id, p_mode: E.mode, p_part: E.mode === 'part' ? E.part : null, p_correct: E.score, p_total: E.tot, p_secs: secs, p_answers: A }, () => { LS.me = null });
  }
  lsClose(); lsResult(); cpLastKeep('l', E);
  if (window.hwRlDone) hwRlDone('l', E.t.id, E.mode, E.part, E.score, E.tot);
}

function lsResult() {
  const E = LS.E; if (!E || !E.rev) return go('listening');
  const t = E.t, parts = E.mode === 'mock' ? t.parts : [t.parts[E.part - 1]];
  const wrong = lsQsOf(E).filter(q => !lsOk(t, q, E.ans[q]));
  const pct = Math.round(E.score / E.tot * 100), s75 = window.rl75 ? rl75(E.score, 35) : Math.round(E.score / 35 * 75); /* one curve site-wide: brand/prep.js */
  const bars = parts.map(P => { const q = lsQs(P), c = q.filter(x => lsOk(t, x, E.ans[x])).length; return `<div><span>Part ${P.n}</span><i><b style="width:${c / q.length * 100}%"></b></i><span><b>${c}</b>/${q.length}</span></div>` }).join('');
  const words = parts.flatMap(P => (P.words || []).map((w, i) => Object.assign({ id: 'l:' + t.id + ':' + P.n + ':' + i }, w)));
  /* next open test of the same part (or mock) that is not done yet; not for duel / homework / level-check runs */
  const nx = /^(listening|lpart)$/.test(E.back) && !rdGuided(E, 'ltest') ? Array.from({ length: LS.n }, (_, i) => i + 1).find(n => n > t.id && !lsLocked(n) && !(E.mode === 'mock' && mockShut('l', n)) && !lsBest(n, E.mode, E.part)) : 0;
  app.innerHTML = `<div style="max-width:980px;margin:0 auto"><div class="row" style="justify-content:space-between"><button data-go="${E.back}" ${E.backId ? `data-id="${E.backId}"` : ''}>← ${T('Back', 'Orqaga')}</button><span class="note">Listening Test ${t.id} · ${E.mode === 'mock' ? T('Full mock', 'Toʻliq mock') : 'Part ' + E.part}</span></div>
  <div class="card rres" style="margin-top:14px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="note">${T('Your result', 'Natijangiz')}</div><div class="big3">${E.score} / ${E.tot}</div><div class="note" style="margin-top:6px">${pct}% · ⏱ ${lsFmt(E.secs)}</div></div>
   ${E.mode === 'mock' ? `<div style="text-align:right"><div class="note">${T('Multilevel score (estimate)', 'Multilevel ball (taxminiy)')}</div><div class="big3" style="color:var(--acc)">${s75}<small style="font-size:20px;color:#fff">/75</small></div><span class="chip" style="--c:var(--acc);color:var(--acc-ink)">${cefr(s75)}</span></div>` : ''}</div>
   ${parts.length > 1 ? `<div class="rbars">${bars}</div>` : ''}
   ${cpSaveBox(E)}</div>
  <h2>${wrong.length ? `❌ ${T('Your mistakes', 'Xatolaringiz')} (${wrong.length})` : '🎉 ' + T('No mistakes!', 'Birorta xato yoʻq!')}</h2>
  ${wrong.length ? `<p class="note" style="margin-top:-6px">${T('Tap a question: you get the explanation, the transcript and the moment in the audio.', 'Savolni bosing: izoh, transkript va audiodagi oʻsha joy chiqadi.')}</p><div class="card" style="padding:8px 8px"><table class="tbl">${wrong.map(q => `<tr style="cursor:pointer" data-rw="${q}"><td style="width:46px"><span class="qn">${q}</span></td><td><span style="color:var(--red);text-decoration:line-through">${esc(E.ans[q] || '—')}</span> → <b style="color:var(--ok)">${esc(lsAns(t, q))}</b></td><td style="text-align:right"><button class="rexb">💡 ${T('Why', 'Izoh')}</button></td></tr>`).join('')}</table></div>` : ''}
  <div class="row" style="margin-top:16px"><button class="pri big" id="lsRev">🎧 ${T('Review with the audio and transcript', 'Audio va transkript bilan koʻrib chiqish')}</button><button class="big" data-go="ltest" data-id="${t.id}|${E.mode}${E.mode === 'part' ? '|' + E.part : ''}">🔁 ${T('Try again', 'Qayta ishlash')}</button>${nx ? `<button class="big" data-go="ltest" data-id="${nx}|${E.mode}${E.mode === 'part' ? '|' + E.part : ''}">${T('Next', 'Keyingisi')}: ${E.mode === 'part' ? 'Part ' + E.part + ' · ' : ''}Test ${nx} →</button>` : ''}${cpShareBtn(E)}</div>
  ${words.length ? `<h2>📚 ${T('Words from this test', 'Testdagi soʻzlar')} (${words.length})</h2><div class="card"><div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="note">${T('Learn these words: they come up again in other tests.', 'Bu soʻzlarni yodlang: ular boshqa testlarda ham uchraydi.')}</span><button class="pri" id="lsCards">🃏 ${T('Add all to My words', 'Hammasini Lugʻatimga qoʻshish')}</button></div><table class="rwl">${words.map(w => `<tr><td>${esc(w.en)}</td><td class="ps">${esc(w.pos)}</td><td>${esc(w.uz)}</td></tr>`).join('')}</table></div>` : ''}</div>`;
  app.querySelectorAll('[data-rw]').forEach(r => r.onclick = () => { const q = +r.dataset.rw; E.cur = lsPartOf(t, q).n; lsRender(); lsExplain(q, true) });
  $('#lsRev').onclick = () => { E.cur = E.mode === 'part' ? E.part : 1; lsRender() };
  const c = $('#lsCards'); if (c) c.onclick = () => { const L = store.get('rdwords', []), have = new Set(L.map(x => x.id)); let k = 0; for (const w of words) if (!have.has(w.id)) { L.push({ id: w.id, w: w.en, uz: w.uz, ex: '' }); k++ } store.set('rdwords', L); c.disabled = true; c.textContent = '✅ ' + T(`${k} words added to My words.`, `${k} ta soʻz Lugʻatimga qoʻshildi.`) };
  anim();
}

/* fromList: opened from the mistakes list of the result page, so closing it goes back to that list */
function lsExplain(q, fromList) {
  const E = LS.E, t = E.t, A = t.ans[q]; if (!A) return;
  const P = lsPartOf(t, q), v = E.ans[q] || '', ok = lsOk(t, q, v);
  document.querySelector('.rmod')?.remove();
  const m = document.createElement('div'); m.className = 'rmod';
  m.innerHTML = `<div class="card rexp"><div class="row" style="justify-content:space-between"><h3 style="margin:0"><span class="qn">${q}</span> ${ok ? '✅ ' + T('Correct', 'Toʻgʻri') : '❌ ' + T('Mistake', 'Xato')}</h3><button id="rmX" aria-label="${T('Close', 'Yopish')}">✕</button></div>
   <div class="yr"><span class="note">${T('Your answer', 'Sizning javobingiz')}</span><b style="color:${ok ? 'var(--ok)' : 'var(--red)'}">${esc(lsShow(t, q, v) || '—')}</b><span class="note">${T('Correct answer', 'Toʻgʻri javob')}</span><b style="color:var(--ok)">${esc(lsShow(t, q, t.ans[q].a[0]) === t.ans[q].a[0] ? lsAns(t, q) : lsShow(t, q, t.ans[q].a[0]))}</b></div>
   ${A.t != null ? `<button class="pri" id="rmPlay" style="width:100%">🎧 ${T('Listen to this moment', 'Shu joyni tinglash')} (${lsFmt(A.t)})</button>` : ''}
   ${A.ev ? `<div class="box"><small>${T('In the audio', 'Audioda')}</small>${esc(A.ev)}${A.evuz ? `<span style="display:block;color:var(--mut);margin-top:4px">${esc(A.evuz)}</span>` : ''}</div>` : ''}
   ${A.uz ? `<div class="box"><small>${T('Explanation', 'Izoh')}</small>${esc(A.uz)}</div>` : ''}
   ${A.why ? `<div class="box"><small>${T('Why not the others', 'Nega boshqasi emas')}</small>${esc(A.why)}</div>` : ''}
   ${A.note ? `<div class="box"><small>✍️ ${T('What to write while listening', 'Tinglayotganda nima yozish kerak')}</small>${esc(A.note)}</div>` : ''}
   <div class="row" style="margin-top:10px"><button id="rmX2">${T('Close', 'Yopish')}</button></div></div>`;
  document.body.appendChild(m);
  const pl = m.querySelector('#rmPlay'), a = lsAudio();
  let mine = false; /* this window started the audio: its button now pauses / resumes it */
  const sync = () => { if (!pl || !document.body.contains(pl)) { a.removeEventListener('play', sync); a.removeEventListener('pause', sync); return } if (!mine) return; pl.textContent = a.paused ? '▶ ' + T('Continue', 'Davom ettirish') : '⏸ ' + T('Pause', 'Toʻxtatish') };
  const close = cpModal(m, `${T('Question', 'Savol')} ${q}: ${T('Explanation', 'Izoh')}`, () => { if (mine && !a.paused) { a.pause(); LS.stopAt = 0 } m.remove(); if (fromList) lsClose() });
  m.onclick = e => { if (e.target === m) close() }; m.querySelector('#rmX').onclick = close; m.querySelector('#rmX2').onclick = close;
  if (pl) {
    a.addEventListener('play', sync); a.addEventListener('pause', sync);
    pl.onclick = () => {
      if (mine && !a.paused) { a.pause(); return }
      if (mine && LS.stopAt && a.currentTime < LS.stopAt) { a.play().catch(lsPlayErr); return }
      if (E.cur !== P.n) { E.cur = P.n; lsRender() }
      mine = true; lsPlayPart(P, Math.max(0, A.t - 1), true); LS.stopAt = A.t + 25; pl.textContent = '⏸ ' + T('Pause', 'Toʻxtatish');
    };
  }
}

/* ---------- download (print to PDF) ---------- */
async function lsPrint(n, btn) {
  const old = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = '…' }
  let t; try { await lsState(); if (lsLocked(n)) return RD.dead ? rdDeadCard('listening') : go('premium'); t = await lsLoad(n) } catch (e) { if (btn) { btn.disabled = false; btn.textContent = old } if (e.code === 'login') return go('account'); if (/wrong pin/i.test(e.message)) return rdDeadCard('listening'); return alertBox(errMsg(e)) }
  if (btn) { btn.disabled = false; btn.textContent = old }
  const gap = s => esc(s).replace(/\{\{(\d+)\}\}/g, (_, q) => ` <b>(${q})</b> __________ `);
  const opt = o => `<p class="o"><b>${o.k}</b> ${esc(o.text)}</p>`;
  const part = P => {
    let h = `<h2>Part ${P.n}</h2><p class="ins">${esc(P.instr)}</p>`;
    if (P.type === 'reply') h += P.qs.map(q => `<p><b>${q.n}.</b></p>` + q.opts.map(opt).join('')).join('');
    else if (P.type === 'gap') h += (P.title ? `<h3 style="text-align:center">${esc(P.title)}</h3>` : '') + P.lines.map(l => l.h ? `<h4>${esc(l.h)}</h4>` : `<p>${gap(l.t)}</p>`).join('');
    else if (P.type === 'match') h += P.qs.map(q => `<p><b>${q.n}.</b> ${esc(q.text)} ________</p>`).join('') + P.opts.map(opt).join('');
    else if (P.type === 'map') h += `<div style="max-width:560px">${P.img ? `<img src="${new URL(P.img, location.href).href}" alt="${T('Map', 'Xarita')}" style="width:100%">` : lsMapSVG(P.map, P.title)}</div>` + P.qs.map(q => `<p><b>${q.n}.</b> ${esc(q.text)} ________</p>`).join('');
    else if (P.type === 'mcq') h += P.groups.map(g => `<h3>${esc(g.title)}</h3><p><i>${esc(g.ctx)}</i></p>` + g.qs.map(q => `<p><b>${q.n}.</b> ${esc(q.text)}</p>` + q.opts.map(opt).join('')).join('')).join('');
    return h;
  };
  const key = t.parts.map(P => `<h3>Part ${P.n}</h3><table><tr><th>Q</th><th>${T('Answer', 'Javob')}</th><th>${T('Explanation', 'Izoh')}</th></tr>${lsQs(P).map(q => { const A = t.ans[q]; return `<tr><td><b>${q}</b></td><td><b>${esc(A.a.slice(0, 3).join(' / '))}</b></td><td>${esc(A.uz || '')}${A.ev ? `<br><i>${esc(A.ev)}</i>` : ''}</td></tr>` }).join('')}</table><h4>${T('Words', 'Yangi soʻzlar')}</h4><table>${(P.words || []).map(w => `<tr><td><b>${esc(w.en)}</b></td><td>${esc(w.pos)}</td><td>${esc(w.uz)}</td></tr>`).join('')}</table>`).join('');
  const tr = t.parts.map(P => `<h3>Part ${P.n}</h3>` + P.script.map(s => `<p>${s.sp ? `<b>${esc(s.sp)}:</b> ` : ''}${esc(s.text)}</p>`).join('')).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CEFRprep - Listening Test ${n}</title><style>@page{size:A4;margin:14mm}body{font:12.5px/1.5 Onest,Arial,sans-serif;color:#0f2a4a}h1{font-size:22px;margin:0 0 4px;color:#0f2a4a}h2{font-size:17px;margin:18px 0 6px;color:#1b5fa8;border-bottom:2px solid #3ddc97;padding-bottom:3px;break-after:avoid}h3{font-size:14px;margin:12px 0 4px}h4{margin:10px 0 4px}p{margin:0 0 7px}.o{margin-left:18px}.ins{background:#f1e6f7;padding:6px 10px;border-radius:6px}table{width:100%;border-collapse:collapse;margin:4px 0 10px}td,th{border:1px solid #d9c9e3;padding:4px 6px;text-align:left;vertical-align:top}.pb{break-before:page}.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0f2a4a;padding-bottom:6px;margin-bottom:10px}svg{width:100%;height:auto}</style></head><body>
   <div class="hd"><div><h1>Multilevel Listening Test ${n}</h1><div>6 parts · 35 questions · ~35 minutes</div></div><div style="text-align:right"><b>CEFRprep</b><br><span style="font-size:9.5px;color:#5b6b80">by Xurshidbek Rasulov</span><br>Listening</div></div>${t.parts.map(part).join('')}
   <div class="pb"></div><h1>${T('Answer key and explanations', 'Javoblar va izohlar')}</h1>${key}<div class="pb"></div><h1>${T('Transcript', 'Transkript')}</h1>${tr}</body></html>`;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  f.contentDocument.open(); f.contentDocument.write(window.wmHTML ? wmHTML(html) : html); f.contentDocument.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print() } catch (e) { const w = window.open('', '_blank'); if (w) { w.document.write(window.wmHTML ? wmHTML(html) : html); w.document.close() } } setTimeout(() => f.remove(), 60000) }, 600);
}

/* ---------- teacher: Listening results ---------- */
RV.lres = async function () {
  lsStop(); app.innerHTML = skel(4);
  let L; try { L = await rpc('t_listening', { pw: tpw() }) } catch (e) { app.innerHTML = `<div class="card"><p class="note">${/function|schema/i.test(e.message) ? T('Run listening_setup.sql in Supabase first.', 'Avval Supabaseda listening_setup.sql ni ishga tushiring.') : esc(errMsg(e))}</p></div>`; return }
  const mocks = L.filter(r => r.m === 'mock'), avg = mocks.length ? Math.round(mocks.reduce((a, r) => a + r.c, 0) / mocks.length * 10) / 10 : '–';
  const people = new Set(L.map(r => r.sid)).size;
  app.innerHTML = `<h1>🎧 Listening ${T('results', 'natijalari')}</h1>
  <div class="stats"><div class="card stat" style="--c:var(--blue)"><div class="big2">${L.length}</div><div class="note">${T('attempts (120 days)', 'urinish (120 kun)')}</div></div><div class="card stat" style="--c:var(--a2)"><div class="big2">${people}</div><div class="note">${T('students', 'oʻquvchi')}</div></div><div class="card stat" style="--c:var(--c1)"><div class="big2">${avg}</div><div class="note">${T('average mock score /35', 'oʻrtacha mock /35')}</div></div></div>
  <div class="card" style="margin-top:16px"><div class="row" style="margin-bottom:10px"><input id="lq" placeholder="${T('Search by name or phone', 'Ism yoki telefon boʻyicha qidirish')}" style="flex:1;min-width:200px"><select id="lm" style="width:auto"><option value="">${T('All', 'Hammasi')}</option><option value="mock">Mock</option><option value="part">Part</option></select></div>
  ${L.length ? `<table class="tbl stack" id="lt"><tr><th>${T('Student', 'Oʻquvchi')}</th><th>Test</th><th>${T('Result', 'Natija')}</th><th>${T('Time', 'Vaqt')}</th><th>${T('Date', 'Sana')}</th><th></th></tr>${L.map(r => `<tr data-n="${esc((r.name + ' ' + (r.phone || '')).toLowerCase())}" data-m="${r.m}"><td><b>${esc(r.name)}</b>${r.prem ? ' <span class="pill rprem" style="font-size:11px">⭐</span>' : ''}<div class="note" style="font-size:13px">${esc([r.group, r.phone ? '+' + r.phone : ''].filter(Boolean).join(' · '))}</div></td><td>Test ${r.t} · ${r.m === 'mock' ? 'Mock' : 'Part ' + r.p}</td><td><b>${r.c}/${r.n}</b>${r.m === 'mock' ? ` <span class="note">≈${(window.cz75 ? cz75(r.c, 35) : Math.round(r.c / 35 * 75))}/75</span>` : ''}</td><td>${lsFmt(r.secs)}</td><td>${new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td><td><button data-lr="${r.id}">${T('Answers', 'Javoblar')}</button></td></tr>`).join('')}</table>` : `<p class="note">${T('No Listening attempts yet.', 'Hali Listening urinishlari yoʻq.')}</p>`}</div>`;
  const filt = () => { const q = $('#lq').value.toLowerCase().trim(), m = $('#lm').value; app.querySelectorAll('#lt tr[data-n]').forEach(tr => tr.classList.toggle('hide', !!(q && !tr.dataset.n.includes(q)) || !!(m && tr.dataset.m !== m))) };
  $('#lq').oninput = filt; $('#lm').onchange = filt;
  app.querySelectorAll('[data-lr]').forEach(b => b.onclick = async () => {
    b.disabled = true; try {
      const r = await rpc('t_listening_one', { pw: tpw(), p_id: +b.dataset.lr }); const t = await lsLoad(r.t);
      LS.E = { t, mode: r.m, part: r.p || 0, ans: r.answers || {}, rev: true, score: r.c, tot: r.n, secs: r.secs || 0, cur: r.m === 'part' ? r.p : 1, back: 'lres', key: '', saved: undefined };
      lsRender(); const top = document.querySelector('.rx-top b'); if (top) top.textContent = r.name + ' · Test ' + r.t;
      const rr = document.getElementById('rxRes'); if (rr) rr.remove();
    } catch (e) { alertBox(errMsg(e)) } b.disabled = false;
  });
};
