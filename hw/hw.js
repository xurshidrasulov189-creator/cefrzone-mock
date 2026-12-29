/* an old open tab (its app.js has no getFile()) loading this newer file: refresh the page once, the student gets the current version */
if (window.go && !window.getFile) { try { if (!sessionStorage.getItem('mls_oldtab')) { sessionStorage.setItem('mls_oldtab', '1'); location.reload() } } catch (e) { } }
/* CEFRprep — "Uyga vazifa": homework for centre groups (2026-12-11).
   Students enter their group code once. After every lesson the group bot posts that lesson's homework:
   Workbook pages (typed straight on the page), the unit Vocabulary test (5 seconds a word, a mistake starts it again),
   the teacher's own words, Speaking (recorded), Script (written) and a B1 article with exercises.
   Rule: until the lesson's Workbook is 100 % done, the other tasks stay locked.
   The workbook images live in a PRIVATE Storage bucket; the group bot (Edge Function "group-bot") hands out
   15-minute links only to group members and the admin. Pages are drawn on a canvas with the student's name.
   Admin and teacher part (a teacher sees only their own groups; plans, account and the admin's teacher list are in hw/ustoz.js): RV.hwadm (groups, lesson times, Telegram link, progress, syllabus editor, workbook upload).
   Server: hw_setup.sql. Uses the main script's globals at call time: app, $, T, esc, rpc, ME, go, store, skel, alertBox, CLOUD, isT, tpw. */
(function () {
  const HW = { me: null, at: 0, voc: null, arts: null, urls: {} };
  const WB_N = 81;
  const TK = ['wb', 'rd', 'ls', 'vt', 'vocab', 'gr', 'sp', 'art', 'sc', 'wr', 'sh', 'dc']; // rd/ls/gr: Practice syllabus (2026-12-15)
  const TN = () => ({ wb: 'Workbook', rd: 'Reading', ls: 'Listening', gr: T('Grammar', 'Grammatika'), vt: 'Vocabulary test', vocab: T('Words', 'Lugʻat'), sp: 'Speaking', sc: 'Script', art: T('Article', 'Maqola'), sh: 'Shadowing', dc: T('Dictation', 'Diktant'), wr: 'Writing' });
  const TI = { wb: '📗', rd: '📖', ls: '🎧', gr: '🧩', vt: '🔤', vocab: '📝', sp: '🎤', sc: '✍️', art: '📰', sh: '🗣️', dc: '🎧', wr: '✉️' };
  /* one colour per task type, the same on every homework screen (2026-12-27). --hc = colour, --ht = readable text of that colour (css below) */
  const HC = { wb: '#16803c', rd: '#2563eb', ls: '#0e7490', gr: '#7c3aed', vt: '#9333ea', vocab: '#b0219c', sp: '#dc2648', art: '#0f766e', sc: '#4f46e5', wr: '#c81e6e', sh: '#0369a1', dc: '#475569' };
  const kx = (L, k) => k === 'sc' && (L?.d?.px || L?.d?.scw) ? 'wr' : k; /* Practice: the script task is Writing */
  const hc = k => `style="--hc:${HC[k] || '#475569'}"`;
  const tile = k => `<span class="hwtl" ${hc(k)}>${TI[k]}</span>`, chip = (k, t) => `<span class="hwkc" ${hc(k)}>${TI[k]} ${t}</span>`;
  const DAYS = () => LANG() !== 'uz' ? ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
  const DS = () => LANG() !== 'uz' ? ['', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : ['', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
  const sqlMissing = e => /could not find|schema cache|does not exist/i.test(e?.message || '');
  const FN = () => CLOUD().url.replace(/\/+$/, '') + '/functions/v1/group-bot';
  async function fnCall(body) {
    let r; try { r = await fetch(FN(), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLOUD().key }, body: JSON.stringify(body) }) }
    catch (e) { throw new Error(T('No connection to the homework server.', 'Uyga vazifa serveriga ulanib boʻlmadi.')) }
    const j = await r.json().catch(() => ({ error: 'HTTP ' + r.status }));
    if (!r.ok || j.error) { const m = j.error || 'HTTP ' + r.status, me = ME(); if (m === 'wrong pin' && me && window.authLost) authLost(me.pin); throw new Error(m) }
    return j;
  }
  /* ---------- admin "student's eyes" preview: any level's lessons, nothing is saved on the server ---------- */
  HW.pv = null;
  window.hwPvOn = () => !!HW.pv;
  window.hwPvKey = what => HW.pv && isU() ? rpc('t_item_key', { pw: gPw(), p_what: what }) : null; /* a teacher's preview: key of a test, article or grammar lesson */
  const MEX = () => HW.pv ? HW.pv.who : ME();
  function stFor(d) { /* same task list as hw_tasks() in SQL */
    const st = {}, has = x => Array.isArray(x) ? x.length > 0 : !!(x && String(x) !== '');
    if (d.px) { [['ls', has(d.lp)], ['rd', has(d.rp)], ['sc', has(d.wt)], ['sp', has(d.sp?.topic)], ['vocab', has(d.vocab)], ['gr', has(d.gr)], ['art', has(d.art)]].forEach(([k, ok]) => ok && (st[k] = false)); return st }
    if (has(d.wb)) { st.wb = false; st.wbn = 0; st.wbt = d.wb.length }
    [['rd', has(d.rd?.t)], ['ls', has(d.ls?.t)], ['vt', has(d.vt)], ['vocab', has(d.vocab)], ['gr', has(d.gr)], ['sp', has(d.sp?.topic)], ['art', has(d.art)], ['sc', has(d.sp?.topic) || has(d.sc)], ['wr', has(d.wr?.q)], ['sh', has(d.sh)], ['dc', has(d.dc)]].forEach(([k, ok]) => ok && (st[k] = false));
    return st;
  }
  async function hrpc(fn, a) {
    if (!HW.pv) return rpc(fn, a);
    const M = HW.pv.me, L = M.lessons.find(l => String(l.id) === String(a.p_lesson));
    if (fn === 'hw_me') return M;
    if (fn === 'hw_px_key') return rpc('hw_px_key_adm', { pw: gPw(), p_id: a.p_id });
    if (fn === 'hw_ex_keys') return {};
    if (fn === 'hw_task') { if (L) { L.st[a.p_task] = true; L.done[a.p_task] = a.p_d || {} } return L ? L.st : {} }
    if (fn === 'hw_wb_save') { M.wb[a.p_page] = { items: a.p_items, done: !!a.p_done }; M.lessons.forEach(l => { if ('wb' in l.st) { l.st.wbn = l.d.wb.filter(q => M.wb[q]?.done).length; l.st.wb = l.st.wbn === l.st.wbt } }); return true }
    return rpc(fn, a);
  }
  /* saving a task or a Workbook page: without a connection the result waits on the device and goes out by itself (app.js rpcKeep) */
  const hsave = (fn, a) => HW.pv || !window.rpcKeep ? hrpc(fn, a) : rpcKeep(fn, a, a.p_sid + ':' + (a.p_page ?? a.p_lesson + ':' + a.p_task));
  const hfn = body => HW.pv ? Promise.resolve({ path: 'preview/0-00000000.jpg' }) : fnCall(body);
  function pvBar() {
    let b = document.getElementById('hwpvbar');
    if (!HW.pv) { if (b) b.remove(); return }
    if (!b) { b = document.createElement('div'); b.id = 'hwpvbar'; document.body.appendChild(b) }
    b.innerHTML = `👁 <b>${T("Student's view", 'Oʻquvchi koʻzi')}</b> · ${esc(HW.pv.level)} <button class="sm" type="button">✕ ${T('Exit', 'Chiqish')}</button>`;
    b.querySelector('button').onclick = () => { const lv = HW.pv.level; HW.pv = null; HW.me = null; HW.at = 0; HW.px = {}; pvBar(); go('hwadm', 'v|' + lv) };
  }
  async function pvOpen(level, n) {
    const S = await rpc('hw_syl_get', { pw: gPw(), p_level: level }), row = (S || []).find(x => +x.n === +n); if (!row) return alertBox(T('No such lesson.', 'Bunday dars yoʻq.'));
    const now = Date.now(), L = { id: 900000 + +n, n: +n, at: new Date(now).toISOString(), due: new Date(now + 2 * 864e5).toISOString(), d: row.d || {}, st: stFor(row.d || {}), done: {}, ck: {} };
    HW.pv = { level, who: { sid: '00000000-0000-0000-0000-000000000000', pin: '', name: 'Admin' }, me: { name: 'Admin', group: { name: T('Preview', 'Koʻrinish') + ' · ' + level, level, days: [], t: '', next: null }, lessons: [L], wb: {}, _sid: '00000000-0000-0000-0000-000000000000' } };
    HW.me = HW.pv.me; HW.at = Date.now(); HW.px = {}; HW.exks = null; pvBar(); go('hwl', L.id);
  }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const fmtWhen = iso => { if (!iso) return ''; const d = new Date(iso), now = new Date(); const t = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' }); const key = x => x.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }); const dd = Math.round((new Date(key(d)) - new Date(key(now))) / 864e5); const dow = (new Date(key(d)).getUTCDay() + 6) % 7 + 1; return (dd === 0 ? T('today', 'bugun') : dd === 1 ? T('tomorrow', 'ertaga') : dd === -1 ? T('yesterday', 'kecha') : DAYS()[dow] + ' ' + d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Tashkent' })) + ', ' + t };

  /* workbook pages: 1 cover, 2 inside cover, then 6 pages a unit (A, B, C, D, Reading & listening, Review), 75–80 Vox pop, 81 back */
  /* Beginner and Elementary workbooks (2026-12-26): only the pages of the syllabus, no D pages. Beginner 83–118 = A, B, C of units 1–12; Elementary 121–168 = A, B, C, Review of units 1–12.
     These pages exist only as exercises (hw/ex), there is no page picture in the private store. */
  const WB_LV = { Beginner: [83, 3], Elementary: [121, 4] }, WB_MAX = 168;
  const wbLv = l => WB_LV[Object.keys(WB_LV).find(k => String(l || '').toLowerCase().startsWith(k.toLowerCase()))];
  function wbLabel(p) {
    const nw = Object.values(WB_LV).find(([a, k]) => p >= a && p < a + 12 * k);
    if (nw) { const k = (p - nw[0]) % nw[1]; return Math.floor((p - nw[0]) / nw[1]) + 1 + ['A', 'B', 'C', ' Review'][k] }
    if (p === 1) return T('Cover', 'Muqova'); if (p === 2) return T('Inside cover', 'Ichki muqova'); if (p === 81) return T('Back cover', 'Orqa muqova');
    if (p >= 75) return 'Vox pop ' + (p - 74);
    const u = Math.floor((p - 3) / 6) + 1, k = (p - 3) % 6;
    return [u + 'A', u + 'B', u + 'C', u + 'D', u + ' · Reading & listening', u + ' · Review'][k];
  }
  function wbCode(c, lv) { c = String(c || '').trim(); const nw = wbLv(lv); let m;
    if (nw) { m = /^(\d{1,2})\s*([A-C]|R(?:eview)?)$/i.exec(c); const k = m ? 'ABCR'.indexOf(m[2][0].toUpperCase()) : -1; return m && +m[1] >= 1 && +m[1] <= 12 && k < nw[1] ? nw[0] + nw[1] * (m[1] - 1) + k : null }
    m = /^(\d{1,2})\s*([A-D])$/i.exec(c); if (m && +m[1] >= 1 && +m[1] <= 12) return 3 + 6 * (m[1] - 1) + 'ABCD'.indexOf(m[2].toUpperCase()); m = /^p?(\d{1,3})$/i.exec(c); return m && +m[1] >= 1 && +m[1] <= WB_N ? +m[1] : null }
  window.hwWbLabel = wbLabel;

  async function vocgap(k) { const u = /^[be]/.test(k || '') ? 'hw/vocgap_be.json?v=1' : 'hw/vocgap.json?v=1'; HW.vg = HW.vg || {}; if (!HW.vg[u]) HW.vg[u] = await fetch(u).then(r => r.json()).catch(() => null); return HW.vg[u] || {} }
  async function vocab() { if (!HW.voc) HW.voc = Object.assign({}, ...await Promise.all(['hw/vocab.json?v=2', 'hw/vocab_be.json?v=1'].map(u => fetch(u).then(r => r.json()).catch(() => ({}))))); return HW.voc }
  /* unit lists: "3" = Pre-Intermediate, "b3" = Beginner, "e3" = Elementary */
  const vtU = k => String(k || '').replace(/^[be]/, ''), vtL = k => (/^[be]/.exec(k || '') || [''])[0], vtOf = lv => wbLv(lv) ? String(lv)[0].toLowerCase() : '';
  /* short stories (our own texts) and what a level asks from a spoken answer */
  async function story() { if (!HW.sty) { const r = await fetch('hw/story.json?v=1'); if (!r.ok) throw new Error('HTTP ' + r.status); HW.sty = await r.json() } return HW.sty }
  const isStory = id => /^(bg|el)-\d\d$/.test(id || '');
  async function arts() { if (!HW.arts) HW.arts = (await Promise.all(['b1', 'b2'].map(lv => fetch(`articles/${lv}_pub.json?v=1`).then(r => r.json()).then(j => j.a.map(a => ({ id: a.id, t: a.t, ic: a.ic }))).catch(() => [])))).flat(); return HW.arts }
  /* grammar lesson titles (Practice syllabus) */
  const GRT = { g01: 'Present Simple vs Present Continuous', g02: 'Past Simple', g03: 'Present Perfect vs Past Simple', g04: 'Future forms', g05: 'Comparatives and superlatives', g06: 'Modal verbs: can, must, have to, should', g07: 'Countable and uncountable nouns', g08: 'Articles', g09: 'Prepositions of time and place', g10: 'Zero and First Conditional', g11: 'Second Conditional', g12: 'Third Conditional', g13: 'Passive voice', g14: 'Relative clauses', g15: 'Reported speech', g16: 'Gerund or infinitive', g17: 'Past Perfect and Past Continuous', g18: 'Modals of deduction', g19: 'used to, be used to, get used to', g20: 'Linking words', g21: 'Mixed conditionals', g22: 'Inversion', g23: 'Cleft sentences', g24: 'Participle clauses', g25: 'Advanced passive', g26: 'wish, if only, I\'d rather', g27: 'Hedging', g28: 'Future Perfect and Future Continuous', g29: 'Nominalisation', g30: 'Emphasis' };

  async function load(force) {
    if (HW.pv) { HW.me = HW.pv.me; return HW.me }
    const me = MEX(); if (!me || !cloudOn()) return null;
    if (HW.me && !force && Date.now() - HW.at < 15000 && HW.me._sid === me.sid) return HW.me;
    if (window.obFlush) await Promise.race([obFlush().catch(() => { }), new Promise(r => setTimeout(r, 4000))]); // waiting results first, so the lesson shows them as done
    HW.me = await hrpc('hw_me', { p_sid: me.sid, p_pin: me.pin }); HW.me._sid = me.sid; HW.at = Date.now();
    store.set('hwg', HW.me.group ? HW.me.group.name : '');
    return HW.me;
  }
  const lesson = id => (HW.me?.lessons || []).find(l => String(l.id) === String(id));
  /* Practice groups (d.px = lesson bundle id): own order, no workbook */
  const PXK = ['ls', 'rd', 'sc', 'sp', 'vocab', 'gr', 'art'];
  /* rough minutes per task (shown on the task list) */
  const pxMin = (L, k) => { const D = L.d || {}; return k === 'ls' ? 8 + 6 * (D.lp || []).length : k === 'rd' ? 10 + 12 * (D.rp || []).length : k === 'sc' ? ({ '1.1': 15, '1.2': 25 }[D.wt] || 35) : { sp: 15, vocab: 10, gr: 20, art: 20 }[k] || 15 };
  /* status of one task: checked by the teacher / handed in / locked / to do */
  const pxStat = (L, k) => { const ok = L.st[k] === true, ck = L.ck?.[k]; return ck && ok ? 'ck' : ok ? 'ok' : prevOf(L, k) ? 'lk' : 'todo' };
  const PXST = () => ({ ck: '✔ ' + T('Checked', 'Tekshirildi'), ok: '✓ ' + T('Handed in', 'Topshirildi'), lk: '🔒 ' + T('Locked', 'Yopiq'), todo: T('To do', 'Bajarish kerak') });
  const tasksOf = L => (L.d?.px ? PXK : TK).filter(k => k in (L.st || {}));
  const scLen = D => +D.scs ? [`${+D.scs} seconds`, `${+D.scs} soniya`] : ['1.5 minutes', '1,5 daqiqa']; // length of the Script recording
  const isDone = L => tasksOf(L).every(k => L.st[k] === true);
  const wbOk = L => !('wb' in L.st) || L.st.wb === true;
  /* strict chain: a task opens only when every task before it (TK order) is 100% done */
  /* "Qarz vazifa" (Islamov 2026-12-19): unfinished homework of the 3 lessons before this one must be done first */
  /* exam days (Islamov 2026-12-20): syllabus rows with d.exam (Mid-course after 6C, End-course after 12C): no lesson, no homework */
  const isExam = l => !!(l && l.d && l.d.exam);
  const examCard = l => `<div class="card hwexam"><b style="font-size:18px">📝 ${l.d.exam === 'end' ? T('End-course exam', 'Kurs yakuniy imtihoni') : T('Mid-course exam', 'Kurs oʻrtasidagi imtihon')}</b><p style="margin:4px 0 0">${esc(l.d.t || '')}${l.at ? ' · ' + fmtWhen(l.at) : ''}. ${T('No lesson and no homework on this day.', 'Bu kuni dars ham, uyga vazifa ham yoʻq.')}</p></div>`;
  const debtOf = L => { if (HW.pv || !L || L.w) return null; const t0 = new Date(L.at); return (HW.me?.lessons || []).filter(l => !isExam(l) && new Date(l.at) < t0).sort((x, y) => new Date(y.at) - new Date(x.at)).slice(0, 3).reverse().find(l => !l.w && !isDone(l)) || null };
  const debt0 = L => { let d = debtOf(L), n; while (d && (n = debtOf(d))) d = n; return d }; /* the first lesson to finish */
  const debtCard = L => { const db = debt0(L); return db ? `<div class="card hwdebt"><span class="hwtl" style="--hc:var(--red)">⏰</span><div><b>${T('Homework debt', 'Qarz vazifa')}: ${T('lesson ', '')}${db.n}${T('', '-dars')}</b><p>${T(`Lesson ${db.n} homework is not finished. Finish it first, then this lesson's homework opens.`, `${db.n}-dars vazifalari tugallanmagan. Avval ularni bajaring, shundan keyin bu darsning vazifalari ochiladi.`)}</p><button class="pri" data-go="hwl" data-id="${db.id}">▶ ${T('Do the debt', 'Qarzni bajarish')}</button></div></div>` : '' };
  /* l.w = the teacher took this lesson's homework off the list (tools/hw_control_1224.sql): never debt, still open for practice */
  /* all lessons are frozen from day a to day b (tools/hw_freeze_1227.sql): group.frz, shown from 7 days before */
  const dMon = d => { const [y, m, n] = String(d).split('-'); return LANG() !== 'uz' ? new Date(Date.UTC(+y, m - 1, +n)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : `${+n}-${['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][m - 1]}` };
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
  const frzCard = G => G && G.frz ? `<div class="card hwfrz"><b>❄️ ${G.frz.a <= today() ? T('Lessons are frozen', 'Darslar muzlatilgan') : T('Lessons will be frozen', 'Darslar muzlatiladi')}: ${dMon(G.frz.a)} – ${dMon(G.frz.b)}</b><p style="margin:4px 0 0">${T('There are no lessons on these days.', 'Bu kunlarda dars boʻlmaydi.')}${G.next ? ' ' + T('Next lesson', 'Keyingi dars') + ': <b>' + fmtWhen(G.next) + '</b>.' : ''}</p></div>` : '';
  const freeCard = l => l && l.w ? `<div class="card hwfree"><b>🆓 ${T('This homework is optional', 'Bu vazifa majburiy emas')}</b><p style="margin:4px 0 0">${T('Your teacher took it off the list. It is not a debt, but you can still do it for practice.', 'Ustozingiz bu dars vazifasini bekor qildi. U qarz hisoblanmaydi, xohlasangiz mashq uchun bajarishingiz mumkin.')}</p></div>` : '';
  const prevOf = (L, k) => { if (HW.pv) return null; if (debtOf(L)) return 'debt'; const t = tasksOf(L); return t.slice(0, Math.max(0, t.indexOf(k))).find(x => L.st[x] !== true) || null };
  const okUpTo = (L, k) => !prevOf(L, k);
  const SC_MIN = 220, SC_AIM = 250;
  /* the one task to do now: first unfinished workbook page, then the next task in the chain */
  const VIEW = { rd: 'hwrd', ls: 'hwls', gr: 'hwgr', vt: 'hwv', vocab: 'hwv', sp: 'hws', art: 'hwart', sc: 'hwsc', sh: 'hwsh', dc: 'hwsh', wr: 'hwwr' };
  function nextTask(L) {
    const db = debt0(L); if (db) { const n = nextTask(db); return n && Object.assign({}, n, { name: T(`Lesson ${db.n}`, `${db.n}-dars`) + ' · ' + n.name }) }
    const k = tasksOf(L).find(x => L.st[x] !== true); if (!k) return null;
    if (k === 'wb') { const p = (L.d?.wb || []).find(q => !HW.me.wb?.[q]?.done) ?? (L.d?.wb || [])[0]; return { k, view: 'hwp', id: p + '_' + L.id, name: 'Workbook ' + wbLabel(+p) } }
    if (L.d?.px && ['ls', 'rd', 'sc'].includes(k)) return { k, view: 'hwpx', id: L.id + '_' + k, name: tName(L, k) };
    return { k, view: VIEW[k], id: ['vt', 'vocab', 'sh', 'dc'].includes(k) ? L.id + '_' + k : L.id, name: tName(L, k) };
  }
  /* Practice lessons (d.scw set): the script task is a Multilevel Writing task with its own word minimum */
  const tName = (L, k) => k === 'sc' && (L?.d?.scw || L?.d?.px) ? 'Writing' : k === 'art' && isStory(L?.d?.art) ? T('Short story', 'Qisqa hikoya') : L?.d?.px && k === 'vocab' ? 'Vocabulary' : TN()[k];
  const goBtn = L => { const n = nextTask(L); return n ? `<button class="pri big hwgo" data-go="${n.view}" data-id="${n.id}"><span>▶ ${L.d?.px && !tasksOf(L).some(k => L.st[k] === true) ? T('Start', 'Boshlash') : T('Continue', 'Davom etish')}: ${esc(n.name)}</span></button>` : '' };
  window.hwNextBtn = lid => { const L = lesson(lid); return L ? goBtn(L) : '' };

  /* ---------- styles ---------- */
  const css = `
.hwh{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:flex-end}
.hwls{display:grid;gap:12px;margin-top:14px}
.hwlc{display:flex;gap:14px;align-items:center;text-align:left;padding:14px 16px;width:100%}
.hwlc .n{flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;font-weight:900;font-size:20px;background:var(--soft)}
.hwlc.ok .n{background:color-mix(in srgb,var(--a2) 30%,transparent)}.hwlc.no .n{background:color-mix(in srgb,#e11d48 16%,transparent)}
.hwlc .b{flex:1;min-width:0}.hwlc .b b{display:block;font-size:17px}.hwlc .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.hwch{font-size:13px;padding:2px 9px;border-radius:99px;background:var(--soft);font-weight:700}.hwch.ok{background:color-mix(in srgb,var(--a2) 26%,transparent)}
.hwt{display:flex;gap:14px;align-items:center;padding:14px 16px;text-align:left;width:100%;margin-top:10px}
.hwsw{display:inline;min-height:0;padding:0 3px;margin:0;border:0;border-radius:6px;background:color-mix(in srgb,var(--a2) 22%,transparent);color:inherit;font:inherit;font-weight:700;line-height:inherit;box-shadow:none}
.hwexam{margin:14px 0 0;border:2px solid var(--acc,#7c5cff)}
.hwfree{margin:14px 0 0;border:2px solid var(--line)}
.hwfrz{margin:14px 0 0;border:2px solid #38a3e8;background:color-mix(in srgb,#38a3e8 10%,var(--card))}.hwfrz .row{gap:10px;flex-wrap:wrap;align-items:center}
.hwfrz .fl{display:grid;grid-template-columns:1fr 1fr;gap:0 12px;max-width:460px}.hwfrz .fl input{width:100%;min-width:0}.hwfrz button{min-height:44px}
.fzg{border:0;padding:0;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:8px}.fzg legend{font-weight:600;padding:0;margin-bottom:6px}html #app .fzg label{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0;padding:6px 14px;border:1.5px solid var(--line);border-radius:12px;font-weight:600;cursor:pointer;overflow-wrap:anywhere}html #app .fzg input{width:18px;height:18px;min-height:0;margin:0;flex:none;accent-color:#0369a1}html #app .fzg label:has(input:checked){border-color:#38a3e8;background:color-mix(in srgb,#38a3e8 16%,var(--card))}[data-frb][hidden],[data-frg][hidden]{display:none!important}
.hwctl{margin-top:12px;border-top:1px solid var(--line);padding-top:12px}.hwctl h4{margin:18px 0 6px}.hwctl h4:first-child{margin-top:0}
.hwct{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:8px}.hwct.off{opacity:.7}.hwct.off .hwctn{text-decoration:line-through}
.hwct .row{gap:6px;flex-wrap:wrap;margin-top:8px}.hwct select,.hwctl .hwctr select{width:auto;max-width:100%;min-width:0;margin:0}
.hwctr{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}.hwctr>span:first-child{flex:1;min-width:150px}
.hwctl button.sm{min-height:44px}@media(max-width:420px){.hwct button.sm{padding-left:9px;padding-right:9px;font-size:13px}}.hwctl label.row{font-weight:500;margin:0;cursor:pointer}.hwctl input[type=checkbox]{width:20px;min-height:0;height:20px;margin:0}
.hwdebt{margin:14px 0 0;border:2px solid var(--red);background:color-mix(in srgb,var(--red) 8%,var(--card))}
.hwrank{margin-top:14px}.hwrk{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px}.hwrk.me{background:color-mix(in srgb,var(--a2) 16%,transparent);font-weight:700}
.hwrk .p{width:28px;text-align:center;flex:none;font-weight:800}.hwrk .nm{flex:1 1 40%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hwrk .bar{flex:1 1 30%;height:8px;border-radius:99px;background:var(--soft);overflow:hidden}.hwrk .bar i{display:block;height:100%;background:var(--a2);border-radius:99px}.hwrk b{width:44px;text-align:right;flex:none}
.hwt .ic{font-size:28px;flex:none}.hwt .b{flex:1}.hwt .b b{display:block;font-size:17px}.hwt.lk{opacity:.6}.hwt.ok{border-color:color-mix(in srgb,var(--a2) 60%,transparent)}
.hwt .hst{font-weight:800;white-space:nowrap}
.hwpg{position:relative;margin:0 auto;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.hwpg canvas{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.15);background:#fff}
.hwsc{overflow:auto;max-width:100%;border-radius:8px}
.hwi{position:absolute;transform:translate(-2px,-55%);font:600 var(--fs,14px)/1.15 'Segoe Print','Comic Sans MS',cursive,sans-serif;color:#1d4ed8;background:rgba(255,255,160,.85);border:1px dashed #1d4ed8;border-radius:4px;padding:1px 3px;min-height:0!important;height:auto;width:auto;min-width:2.5em;margin:0;outline:none;z-index:2}
.hwi:focus{background:#fff;border-style:solid;box-shadow:0 0 0 3px rgba(29,78,216,.25)}
.hwro .hwi{pointer-events:none}
.hwbar{position:sticky;top:64px;z-index:5;display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:10px 12px;margin-bottom:10px}
.hwgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.hwgrid button{padding:10px 6px;font-size:14px;display:flex;flex-direction:column;gap:2px;align-items:center}.hwgrid button.ok{border-color:var(--a2)}
.hwq{max-width:620px;margin:0 auto;text-align:center}
.hwq .w{font-size:clamp(28px,6vw,44px);font-weight:900;margin:18px 0 8px;line-height:1.15}
.hwq .tm{height:10px;border-radius:99px;background:var(--soft);overflow:hidden;margin:10px 0 18px}.hwq .tm i{display:block;height:100%;background:var(--acc);width:100%}
.hwq .op{display:grid;gap:10px}.hwq .op button{text-align:left;font-size:18px;padding:14px 16px;display:flex;gap:12px;align-items:center;justify-content:flex-start}
.hwq .op button b{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--soft)}
.hwq .op button.ok{background:color-mix(in srgb,var(--a2) 35%,transparent);border-color:var(--a2)}.hwq .op button.bad{background:color-mix(in srgb,#e11d48 22%,transparent);border-color:#e11d48}
.hwlock{padding:12px 16px;border-left:4px solid #e08a00;background:color-mix(in srgb,#e08a00 10%,transparent);border-radius:10px;margin-top:12px}
.hwban{display:flex;gap:14px;align-items:center;text-align:left;width:100%;margin:14px 0 0;padding:14px 18px;border:2px solid color-mix(in srgb,var(--acc) 70%,transparent)}
.hwban .ic{font-size:30px}.hwban b{display:block;font-size:17px}
.pdh+.hwban{position:relative;z-index:2;margin-top:calc(-1*clamp(44px,5vw,70px))}.pdh+.hwban+.pdg{margin-top:14px}
.hwmx{overflow:auto}.hwmx td,.hwmx th{text-align:center!important;white-space:nowrap}.hwmx td:first-child,.hwmx th:first-child{text-align:left!important}
.hwrec{font-size:22px;font-weight:900;margin:10px 0}
html button.hwgo{display:flex;width:100%;justify-content:center;align-items:center;gap:6px;margin:12px 0 4px;min-height:56px;font-size:18px;white-space:normal;text-align:center;line-height:1.3}
.hwt .hst{font-size:20px}.hwt{min-height:64px}
html #app [data-go="hwl"].sm,html #app [data-go="hw"].sm,html .hwq #hwX,html .hwq [data-ma]{min-height:42px;min-width:44px}
@media(max-width:700px){.hwbar{top:56px}}
body.tgfs .hwbar{top:calc(64px + var(--tgtop,0px))}@media(max-width:700px){body.tgfs .hwbar{top:calc(56px + var(--tgtop,0px))}}
.hwpxv{max-width:760px;margin:0 auto}html #app .hwpxv button,html #app .hwpxv .btn,html #app .hwpxv .hwtop button.sm,html #app .hwhero button,html #app .hwpdfs button{min-height:48px}
.hwtop{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 12px;flex-wrap:wrap}
.hwhero{margin-top:14px;padding:18px;border:2px solid color-mix(in srgb,var(--a2) 55%,transparent)}
.hwhr{display:flex;gap:16px;align-items:center;margin:12px 0 4px}.hwhr h2{margin:0 0 4px;font-size:22px}.hwhr p{margin:0}
.hwring{flex:none;width:88px;height:88px}.hwring circle{fill:none;stroke-width:9}.hwring .bg{stroke:var(--soft)}.hwring .fg{stroke:var(--a2);stroke-linecap:round;transition:stroke-dashoffset .6s}
.hwring text{font-weight:800;font-size:22px;fill:var(--ink)}
.hwstc{font-size:13px;font-weight:800;padding:3px 10px;border-radius:99px;white-space:nowrap;flex:none}
.hwstc.todo{background:color-mix(in srgb,var(--blue) 16%,transparent);color:var(--blue)}.hwstc.ok{background:color-mix(in srgb,var(--a2) 24%,transparent);color:var(--ink)}
.hwstc.ck{background:var(--a2);color:#0f2a4a}.hwstc.lk{background:var(--soft);color:var(--mut)}
.hwt .tm{display:block;font-size:13px;color:var(--mut);margin-top:2px}
.hwck{display:block;margin-top:6px;font-size:14px;padding:6px 10px;border-radius:10px;background:color-mix(in srgb,var(--a2) 14%,transparent);color:var(--ink)}
.hwpdfs{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0;align-items:center}
.hwstick{position:sticky;bottom:calc(10px + var(--albot,0px) + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)));z-index:6;box-shadow:0 10px 30px -8px rgba(15,42,74,.45)}
.hwdone{text-align:center}.hwdone .em{font-size:46px;line-height:1}
.hwcd{font-size:15px;font-weight:800;color:var(--blue)}
#hwpvbar{position:fixed;left:50%;transform:translateX(-50%);top:calc(8px + max(env(safe-area-inset-top,0px),var(--tgtop,0px)));z-index:250;background:#0f2a4a;color:#fff;border:2px solid #3ddc97;border-radius:99px;padding:4px 6px 4px 14px;font-size:14px;white-space:nowrap;display:flex;gap:8px;align-items:center;max-width:94vw;box-shadow:0 8px 24px rgba(0,0,0,.35)}#hwpvbar button{min-height:36px;color:#fff;background:transparent;border-color:#3ddc97}
.kr{position:relative;margin:14px 0 0;padding:14px 14px 16px;overflow:hidden}
.krh{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.krh h2{margin:0;font-size:18px;flex:1;min-width:0}.krh .c{font-weight:800;font-size:20px;white-space:nowrap}.krh .c small{color:var(--mut);font-size:13px;font-weight:700}
.krst{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.krst span{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:99px;font-size:13px;font-weight:800;background:var(--soft);white-space:nowrap}
.krp{display:flex;align-items:center;gap:10px;margin-top:8px}.krp .bar{flex:1;height:10px;border-radius:99px;background:var(--soft);overflow:hidden}.krp .bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#3ddc97,#5cc8ff,#7c5cff);background-size:200% 100%;animation:krsh 4s linear infinite}
@keyframes krsh{to{background-position:-200% 0}}
.krw{position:relative;margin:10px -14px 0}
.krm{height:min(62vh,540px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border-top:1px solid var(--line);border-bottom:1px solid var(--line);scrollbar-width:thin}
.kri{position:relative}.kri>svg{position:absolute;left:0;top:0;width:100%;overflow:visible}
.krb{position:absolute;left:0;right:0}.krb .em{position:absolute;font-size:52px;opacity:.22;line-height:1;pointer-events:none;filter:saturate(1.2)}
.krdv{position:absolute;left:0;right:0;display:flex;align-items:center;gap:8px;padding:0 12px;transform:translateY(-50%);pointer-events:none}
.krdv:before,.krdv:after{content:"";flex:1;border-top:1.5px dashed color-mix(in srgb,var(--ink) 18%,transparent)}
.krdv span{font-size:12.5px;font-weight:800;padding:4px 11px;border-radius:99px;background:var(--card);border:1px solid var(--line);white-space:nowrap;color:var(--ink)}
.krdv.r:after{flex:0 0 12px}.krdv.l:before{flex:0 0 12px}.krdv.ok span{background:color-mix(in srgb,#3ddc97 18%,var(--card));border-color:color-mix(in srgb,#3ddc97 45%,transparent)}
.krn{position:absolute;transform:translate(-50%,-50%);display:grid;place-items:center;border-radius:50%;font-weight:800;font-size:16px;padding:0;min-height:0;border:0;cursor:pointer;z-index:2}
.krn>span{display:grid;place-items:center}
.krn.dn{width:50px;height:50px;background:linear-gradient(150deg,#7ef3c0,#3ddc97 55%,#16a06a);color:#062a1b;box-shadow:0 8px 18px -8px rgba(61,220,151,.85),inset 0 -4px 0 rgba(0,0,0,.14)}
.krn.un{width:50px;height:50px;background:linear-gradient(150deg,#ffb1b4,#ff6b70);color:#4a0d10;box-shadow:0 8px 18px -8px rgba(229,72,77,.8),inset 0 -4px 0 rgba(0,0,0,.14)}
.krn.sk{width:42px;height:42px;background:var(--soft);color:var(--mut);border:2px solid var(--line)}
.krn.lk{width:46px;height:46px;background:var(--card2,var(--card));border:2px solid var(--line);color:var(--mut);box-shadow:inset 0 -4px 0 rgba(0,0,0,.12)}
.krn.nx{border:2px dashed var(--vio,#7c5cff);color:var(--vio,#7c5cff);animation:krnx 2s ease-in-out infinite}
@keyframes krnx{50%{transform:translate(-50%,-50%) scale(1.07)}}
.krn.ts{border-radius:15px;width:50px;height:50px}.krn.ts.lk{background:linear-gradient(150deg,#b9a8ff,#7c5cff);color:#fff;border:0;opacity:.75}
.krn.cu{width:76px;height:76px;background:linear-gradient(135deg,#9b84ff,#7c5cff 50%,#2f6fd6);color:#fff;box-shadow:0 0 0 6px rgba(124,92,255,.22),0 14px 34px -10px rgba(124,92,255,.95);animation:krg 2.4s ease-in-out infinite;z-index:3}
.krn.cu .prepi{width:60px;height:60px;animation:krbob 2.6s ease-in-out infinite}
@keyframes krg{50%{box-shadow:0 0 0 13px rgba(124,92,255,.08),0 14px 34px -10px rgba(124,92,255,.95)}}
@keyframes krbob{50%{transform:translateY(-4px)}}
.krn svg.li{width:22px;height:22px}
.krsr{position:absolute;transform:translate(-50%,-100%);display:flex;gap:1px;z-index:2;pointer-events:none}.krsr svg{width:15px;height:15px;color:color-mix(in srgb,var(--ink) 20%,transparent);filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))}.krsr svg.on{color:#3ddc97}
.krsr .m{transform:translateY(-4px)}
.krl{position:absolute;transform:translateY(-50%);font-size:12.5px;line-height:1.3;color:var(--mut);font-weight:600;z-index:1}.krl.l{text-align:right;transform:translate(-100%,-50%)}
.krl b{display:block;color:var(--ink);font-size:14px;font-weight:800}.krl .tt{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.krl em{font-style:normal;font-weight:800;color:var(--vio,#7c5cff);text-transform:uppercase;letter-spacing:.05em;font-size:12px}.krl .bad{color:var(--red,#e5484d);font-weight:800}.krl .dt{display:block;color:var(--vio,#7c5cff);font-weight:800}
.krl.fu b{color:var(--mut)}
.krhere{position:absolute;transform:translate(-50%,0);font-size:12px;font-weight:800;color:#fff;background:#6a48f5;padding:3px 10px;border-radius:99px;white-space:nowrap;z-index:3;box-shadow:0 6px 16px -6px #6a48f5}
.krhere:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:#6a48f5}
.krfin{position:absolute;left:14px;right:14px;display:flex;align-items:center;gap:12px;padding:12px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,#7c5cff 30%,var(--card)),color-mix(in srgb,#3ddc97 18%,var(--card)));border:1px solid color-mix(in srgb,#7c5cff 40%,transparent);z-index:2}
.krfin .fi{font-size:38px;line-height:1;flex:none}.krfin b{display:block;font-size:15.5px}.krfin small{display:block;color:var(--mut);font-size:12.5px;font-weight:600}
.krstart{position:absolute;transform:translate(-50%,-50%);font-size:12.5px;font-weight:800;padding:5px 12px;border-radius:99px;background:var(--card);border:1px solid var(--line);white-space:nowrap}
.krjump{position:absolute;right:12px;bottom:12px;z-index:5;min-height:38px;padding:6px 12px;font-size:13px;border-radius:99px;box-shadow:0 8px 20px -8px rgba(0,0,0,.6);display:none}
.krjump.on{display:inline-flex}
.krgo{width:100%;margin-top:12px}.krok{margin-top:12px;text-align:center;font-weight:800;font-size:17px}
.krhint{font-size:12px;color:var(--mut);text-align:center;margin:6px 0 0}
@media (prefers-reduced-motion:reduce){.krn.cu,.krn.cu .prepi,.krn.nx,.krp .bar i{animation:none}}
.hwsub{margin:0 0 10px;padding:12px 14px;border-left:4px solid var(--amb,#e0a100)}.hwsub.off{border-left-color:var(--red)}
@media(max-width:420px){.hwring{width:72px;height:72px}.hwhr h2{font-size:19px}.hwt{padding:12px}.hwt .ic{font-size:24px}}
/* ===== 2026-12-27 look: one colour per meaning, big targets ===== */
[style*="--hc"]{--ht:color-mix(in srgb,var(--hc) 82%,#000)}html[data-pt=dark] [style*="--hc"]{--ht:color-mix(in srgb,var(--hc) 38%,#fff)}
.hwtl .lic,.hwkc .lic,.hab .lic,.hwfx .lic,.hwtb .lic,.hwgi .lic,.hwst3 .lic,.hwds .lic,.hwln .lic,.hwsd .lic{color:inherit}
.hwtl{flex:none;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:22px;font-weight:800;line-height:1;background:var(--hc);color:#fff}.hwtl:not(:has(.lic)){font-size:17px;letter-spacing:-.02em}
.hwfx{display:flex;flex-wrap:wrap;gap:6px}.hwfx>span{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:99px;font-size:14px;font-weight:600;background:color-mix(in srgb,var(--hc) 12%,var(--card));color:var(--ht)}
.hwkc{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;font-size:12.5px;font-weight:700;line-height:1.35;background:color-mix(in srgb,var(--hc) 11%,var(--card));color:var(--ht)}
.hwks{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.hwsd{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:800;padding:4px 11px;border-radius:99px;white-space:nowrap;letter-spacing:0;background:var(--soft);color:var(--ink)}
.hwsd.ok{--hc:#16803c;--ht:color-mix(in srgb,#16803c 82%,#000);background:color-mix(in srgb,#16803c 15%,var(--card));color:var(--ht)}.hwsd.no{background:color-mix(in srgb,#dc2648 13%,var(--card));color:color-mix(in srgb,#dc2648 82%,#000)}
html[data-pt=dark] .hwsd.ok{color:#8fe3ab}html[data-pt=dark] .hwsd.no{color:#ffb0ba}
.hwsd.now{background:var(--hc);color:#fff}
.hwlk{flex:none;font-size:20px;color:var(--mut)}.hwlk .lic{color:inherit}
.hwey{display:block;font-size:13px;font-weight:800;color:var(--mint-d)}
.hwh2{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:28px 0 0;font-size:20px}
.hwtip{margin:16px 2px 0;color:var(--mut);font-size:14px}
html #app .hwx .hwls{gap:10px;margin-top:12px}html #app .hwx .hwt{margin-top:0}
html #app .hwx .hwt{border:1px solid var(--line);padding:12px 14px;gap:13px;opacity:1}
.hwx .hwt .b,.hwsr .b,.hwlc .b{min-width:0}.hwx .note{font-weight:500}
.hwx .hwt .b .note{display:block;font-size:14px;line-height:1.4;margin-top:2px}
html #app .hwx .hwt.now{border:2px solid var(--hc);background:color-mix(in srgb,var(--hc) 7%,var(--card))}
.hwt.lk .hwtl{background:color-mix(in srgb,var(--hc) 20%,var(--card));color:var(--ht)}.hwt.lk .b b{color:var(--mut)}
.hwx .hwt.ok .b .note{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
#app[data-hwk]::before{content:"";display:block;height:6px;border-radius:99px;background:var(--hc);margin:0 auto 14px;max-width:760px}#app[data-hwk] h1,#app[data-hwk] h2{color:var(--ht)}
html #app .hwx .hwlc{padding:12px 14px;gap:13px}.hwx .hwlc .n{width:46px;height:46px;border-radius:14px;font-size:18px;color:#fff}
.hwx .hwlc.ok .n{background:#16803c}.hwx .hwlc.no .n{background:#dc2648}.hwx .hwlc.fr .n{background:#64748b}
.hwds{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}.hwds i{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;font-size:14px;font-style:normal;background:var(--soft);color:var(--mut)}.hwds i.ok{background:var(--hc);color:#fff}
html #app .hwx .hwdebt{display:flex;gap:13px;align-items:flex-start;border:2px solid var(--red)}.hwdebt>div{flex:1;min-width:0}.hwdebt b{font-size:17px}.hwdebt p{margin:4px 0 12px}
.hwx .hwrank{margin-top:28px}
/* admin */
.hwtb{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:14px 0 18px}
html #app .hwtb button{display:flex;align-items:center;justify-content:flex-start;gap:9px;min-height:50px;padding:7px 10px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:14px;font-weight:700;line-height:1.2;text-align:left;box-shadow:none}
.hwtb i{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:18px;font-style:normal;background:color-mix(in srgb,var(--hc) 14%,var(--card));color:var(--ht)}
html #app .hwtb button.on{background:var(--hc);border-color:var(--hc);color:#fff}.hwtb .on i{background:rgba(255,255,255,.2);color:#fff}
.hwst3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}
.hwst3>div{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:0 9px;padding:12px 14px;border-radius:18px;background:color-mix(in srgb,var(--hc) 11%,var(--card));color:var(--ht)}.hwst3 i{font-style:normal;font-size:20px;display:flex}.hwst3 b{font-size:24px;line-height:1.1}.hwst3 span:not(.lic){grid-column:1/-1;font-size:13px;font-weight:600}
html #app .card.hwgc{margin-top:14px;padding:18px}
.hwgh{display:flex;gap:13px;align-items:center}.hwgh .t{min-width:0;flex:1}.hwgh h3{margin:0;font-size:18px;overflow-wrap:anywhere}.hwgc .hwgh h3{margin-bottom:5px;font-size:20px}.hwgc .hwgh>.hwtl{width:54px;height:54px;border-radius:16px}
.hwgi{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}
.hwgi>div{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-width:0;padding:11px 13px;border-radius:14px;background:color-mix(in srgb,var(--hc) 7%,var(--card))}
.hwgi small{font-size:12.5px;font-weight:700;color:var(--ht);display:flex;gap:5px;align-items:center}.hwgi b{font-size:15.5px;overflow-wrap:anywhere;line-height:1.3}.hwgi span:not(.lic){font-size:13.5px;color:var(--mut)}.hwgi .cd{letter-spacing:.03em}
html #app button.hwcp{min-height:44px;min-width:44px;padding:4px 0;border:0;background:none;box-shadow:none;color:var(--ht);font-size:13px;font-weight:700;text-decoration:underline;text-underline-offset:3px;text-align:left}
.hwga{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}
html #app button.hab{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;min-width:46px;padding:8px 10px;border-radius:14px;border:1px solid color-mix(in srgb,var(--hc) 26%,transparent);background:color-mix(in srgb,var(--hc) 11%,var(--card));color:var(--ht);font-size:14px;font-weight:700;line-height:1.2;white-space:normal;box-shadow:none}
.hab i{font-style:normal;font-size:19px;display:flex;flex:none}html #app button.hab:hover{background:color-mix(in srgb,var(--hc) 19%,var(--card))}
html #app button.hab[aria-expanded=true]{background:var(--hc);color:#fff;border-color:var(--hc)}
html #app button.hab.v{flex-direction:column;gap:4px;font-size:12.5px;padding:8px 4px}
.hwgm{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:12px;padding-top:8px;border-top:1px solid var(--line)}
html #app button.hwln{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:4px 4px;border:0;background:none;box-shadow:none;color:var(--mut);font-size:14px;font-weight:700}html #app button.hwln:hover{color:var(--ink)}html #app button.hwln.del{color:var(--red);margin-left:auto}html #app button.hwln[data-sure]{color:var(--red)}
.hwctl h4{display:flex;align-items:center;gap:8px;font-size:17px}
html #app .hwctl .hwct{border-radius:16px;padding:12px;background:var(--card2,var(--card))}
.hwch1{display:flex;gap:12px;align-items:center}.hwch1 .t{flex:1;min-width:0}.hwch1 b{display:block}.hwch1 .hwtl{width:42px;height:42px}
.hwpb{display:block;height:7px;border-radius:99px;background:color-mix(in srgb,var(--ink) 10%,transparent);margin-top:7px;overflow:hidden}.hwpb i{display:block;height:100%;border-radius:99px;background:#16a34a}
.hwc3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.hwlg{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:14px;font-size:13px;color:var(--mut)}
.hwc{display:inline-grid;place-items:center;min-width:42px;padding:5px 8px;border-radius:10px;font-size:13px;font-weight:800;background:var(--soft);color:var(--mut)}
.hwc.ok{background:#16803c;color:#fff}.hwc.mid{background:color-mix(in srgb,#2563eb 16%,var(--card));color:color-mix(in srgb,#2563eb 80%,#000)}.hwc.no{background:color-mix(in srgb,#dc2648 14%,var(--card));color:color-mix(in srgb,#dc2648 82%,#000)}
html[data-pt=dark] .hwc.mid{color:#b5ccff}html[data-pt=dark] .hwc.no{color:#ffb0ba}
.hwmt{margin-top:8px}.hwmt td,.hwmt th{padding-left:6px;padding-right:6px}.hwmt td:first-child,.hwmt th:first-child{position:sticky;left:0;z-index:1;background:var(--card);max-width:150px;white-space:normal!important}
html #app .hwsr{display:flex;align-items:center;gap:13px;width:100%;margin:0;padding:13px 14px;text-align:left;border:1px solid var(--line)}.hwsr .b{flex:1}.hwsr .b>b{display:block;font-size:16px;line-height:1.3}.hwsr .b>.note{display:block;font-size:13.5px}
.hwol{list-style:none;padding:0;margin:14px 0;counter-reset:h}.hwol li{counter-increment:h;position:relative;padding:3px 0 14px 42px;line-height:1.5}.hwol li:before{content:counter(h);position:absolute;left:0;top:0;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;font-weight:800;color:#fff;background:#0369a1}.hwol li:nth-child(2):before{background:#7c3aed}.hwol li:nth-child(3):before{background:#16803c}
html #app .hwmt td a{display:block;padding:12px 0 4px}html #app .hwmt td a+.note{display:block;margin:0 0 8px}html #app .hwmt button{min-height:44px}html #app .hwx summary{padding:11px 0}html #app .hwx button.sm{min-height:44px}
@media(max-width:1100px){.hwgi{grid-template-columns:1fr 1fr}}
@media(max-width:700px){.hwga{grid-template-columns:1fr 1fr}html #app .card.hwgc{padding:14px}.hwgi{gap:8px}.hwgi>div{padding:10px 11px}.hwtb{grid-template-columns:1fr 1fr}.hwgm{gap:0 14px}.hwst3>div{padding:10px 11px}.hwst3{gap:8px}.hwsr{flex-wrap:nowrap}}
@media(max-width:480px){.hwx .hwsd.ok{padding:7px}.hwsd.ok .tx{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.hwx .hwt.ok .b .note{-webkit-line-clamp:2}}
@media(max-width:420px){.hwx .hwtl{width:42px;height:42px;border-radius:12px;font-size:20px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- student: main page ---------- */
  RV.hw = async function () {
    const me = MEX();
    if (!me) { app.innerHTML = `<div class="card" style="max-width:560px;margin:4vh auto"><h1>📚 ${T('Homework', 'Uyga vazifa')}</h1><p>${T('Log in first. Then type the group code your teacher gave you, once, and your group\'s homework appears here.', 'Avval akkauntingizga kiring. Keyin ustozingiz bergan guruh kodini bir marta kiritasiz va guruhingiz uyga vazifalari shu yerda chiqadi.')}</p><button class="pri big" data-go="account">${T('Log in', 'Kirish')}</button></div>`; return }
    app.innerHTML = skel(4);
    let d; try { d = await live(load(true)) } catch (e) { app.innerHTML = `<div class="card"><h1>📚 ${T('Homework', 'Uyga vazifa')}</h1><p>${sqlMissing(e) ? T('This section is not switched on yet.', 'Bu boʻlim hali ishga tushirilmagan.') : esc(errMsg(e))}</p>${sqlMissing(e) ? '' : /wrong pin/i.test(e.message || '') ? `<button class="pri" data-go="account">${T('Log in', 'Kirish')}</button>` : `<button class="pri" data-go="hw">${T('Try again', 'Qayta urinish')}</button>`}</div>`; if (/wrong pin/i.test(e.message || '')) store.set('afterLogin', 'hw'); return }
    if (!d.group) {
      app.innerHTML = `<div class="card" style="max-width:560px;margin:4vh auto"><h1>📚 ${T('Homework', 'Uyga vazifa')}</h1>
      <p>${T('This section is for students whose teacher works with CEFRprep. Type the group code your teacher gave you. You do it only once.', 'Bu boʻlim ustozi CEFRprep bilan ishlaydigan oʻquvchilar uchun. Ustozingiz bergan guruh kodini kiriting. Bu faqat bir marta qilinadi.')}</p>
      <form id="hwJ"><label for="hwC">${T('Group code', 'Guruh kodi')}</label><input id="hwC" maxlength="20" autocomplete="off" style="text-transform:uppercase;font-weight:800;letter-spacing:.06em" placeholder="PI-01">
      <p class="note" id="hwE" role="alert" style="color:var(--red);min-height:20px"></p><button class="pri big" style="width:100%">${T('Join the group', 'Guruhga qoʻshilish')}</button></form></div>`;
      $('#hwJ').onsubmit = async e => { e.preventDefault(); const c = $('#hwC').value.trim(); if (!c) return $('#hwC').focus(); const b = e.target.querySelector('button'); b.disabled = true;
        try {
          const join = x => rpc('hw_join', { p_sid: me.sid, p_pin: me.pin, p_code: x }), c2 = c.toUpperCase().replace(/^([A-Z]+)[^A-Z0-9]*(\d+)$/, '$1-$2'); /* PI01, pi 01 = PI-01 */
          try { await join(c) } catch (er) { if (/wrong code/.test(er.message) && c2 !== c.toUpperCase()) await join(c2); else throw er }
          RV.hw() } catch (er) { ($('#hwE') || {}).textContent = /wrong code/.test(er.message) ? T('Wrong code. Check it with your teacher.', 'Kod notoʻgʻri. Ustozingizdan tekshirib oling.') : errT(er); b.disabled = false } };
      return;
    }
    const G = d.group, L0 = (d.lessons || []).slice().sort((x, y) => new Date(y.at) - new Date(x.at)), L = L0.filter(l => !isExam(l)), ex0 = L0[0] && isExam(L0[0]) ? L0[0] : null, open = L.filter(l => !l.w && !isDone(l)).length;
    const days = (G.days || []).map(x => DS()[x]).join(', '), cur = L[0], rest = L.slice(1);
    const A = cur ? await live(arts()) : [], V = cur ? await live(vocab()) : {}; if (cur) await live(exIndex().catch(() => { }));
    const card = l => { const ok = isDone(l), D = l.d || {}, ks = tasksOf(l), n = ks.filter(k => l.st[k] === true).length, op = l.w && !ok; return `<button class="card hwlc ${ok ? 'ok' : op ? 'fr' : 'no'}" data-go="hwl" data-id="${l.id}"><span class="n">${l.n}</span><span class="b"><b>${T('Lesson', 'Dars')} ${l.n}${D.u ? ' · Unit ' + esc(D.u) : ''}</b><span class="note">${esc(D.t || '')}</span>
        <span class="hwds">${ks.map(k => `<i class="${l.st[k] === true ? 'ok' : ''}" ${hc(kx(l, k))} title="${esc(tName(l, k))}">${TI[kx(l, k)]}</i>`).join('')}</span></span><span class="hwsd ${ok ? 'ok' : op ? 'fr' : 'no'}">${ok ? `✓ <span class="tx">${T('Done', 'Bajarildi')}</span>` : op ? T('Optional', 'Ixtiyoriy') : n + '/' + ks.length}</span></button>` };
    const left = open - (cur && !cur.w && !isDone(cur) ? 1 : 0);
    app.innerHTML = `<div class="hwx" style="max-width:860px;margin:0 auto"><h1 style="margin-bottom:8px">📚 ${T('Homework', 'Uyga vazifa')}</h1>
      <div class="hwfx"><span style="--hc:#4f46e5">👥 <b>${esc(G.name)}</b></span><span style="--hc:#0e7490">🗓 ${esc(days)} · ${esc(G.t)}</span>${G.next ? `<span style="--hc:#16803c">⏰ ${T('Next lesson', 'Keyingi dars')}: <b>${fmtWhen(G.next)}</b></span>` : ''}</div>
      ${G.on === false ? `<div class="card" style="margin-top:14px"><b>⏸ ${T('The group is paused', 'Guruh vaqtincha toʻxtatilgan')}</b><p class="note" style="margin:4px 0 0">${T('New homework does not arrive for now. What you have done is kept. Ask your teacher.', 'Hozircha yangi vazifa kelmaydi. Bajarganlaringiz saqlanadi. Ustozingizdan soʻrang.')}</p></div>` : frzCard(G)}${ex0 ? examCard(ex0) : ''}${cur ? debtCard(cur) + freeCard(cur) : ''}
      ${cur ? `<div data-lid="${cur.id}">${cur.d?.px ? '' : heroCard(cur)}${taskList(cur, A, V)}</div>` : `<div class="card hwhero" style="text-align:center"><p style="margin:0">${T('No homework yet. It appears here (and in your Telegram group) as soon as a lesson ends.', 'Hozircha vazifa yoʻq. Dars tugashi bilan u shu yerda (va Telegram guruhingizda) paydo boʻladi.')}</p></div>`}
      ${rest.length ? `<h2 class="hwh2">${T('Earlier lessons', 'Oldingi darslar')}${left > 0 ? ` <span class="hwsd no">${left} ${T('unfinished', 'ta tugallanmagan')}</span>` : ''}</h2><div class="hwls">${rest.map(card).join('')}</div>` : ''}
      <div id="hwRank"></div></div>`;
    bindLocks(); bindPdf(); rankCard(); // course road removed (Islamov 2026-12-20)
  };
  /* group ranking (Islamov 2026-12-19): share of homework done over the last 10 lessons, always on the main page. Needs tools/hw_rank.sql */
  async function rankCard() {
    const box = $('#hwRank'), me = MEX(); if (!box || HW.pv || !me) return;
    let R; try { R = await hrpc('hw_rank', { p_sid: me.sid, p_pin: me.pin }) } catch (e) { return }
    if (!Array.isArray(R) || R.length < 2 || !box.isConnected) return;
    const pc = x => Math.round(100 * (+x.d || 0) / Math.max(1, +x.t || 0)), mi = R.findIndex(x => x.me), M = ['🥇', '🥈', '🥉'];
    const show = R.map((x, i) => ({ x, i })).filter(({ i }) => i < 10 || i === mi);
    box.innerHTML = `<div class="card hwrank"><div class="row" style="justify-content:space-between;align-items:baseline"><h2 style="margin:0">🏆 ${T('Group ranking', 'Guruh reytingi')}</h2>${mi >= 0 ? `<b>${T('You', 'Siz')}: ${mi + 1}/${R.length}</b>` : ''}</div>
      <p class="note" style="margin:4px 0 10px">${T('Homework done in the last 10 lessons', 'Oxirgi 10 dars vazifalarining qanchasi bajarilgan')}</p>
      ${show.map(({ x, i }) => `${i === mi && mi >= 10 ? '<div class="note" style="text-align:center">⋯</div>' : ''}<div class="hwrk${x.me ? ' me' : ''}"><span class="p">${M[i] || i + 1}</span><span class="nm">${esc(x.n)}${x.me ? ' · ' + T('you', 'siz') : ''}</span><span class="bar"><i style="width:${pc(x)}%"></i></span><b>${pc(x)}%</b></div>`).join('')}</div>`;
  }


  /* task list of one lesson (main page + lesson page): Workbook first, then the others one by one */
  /* the lesson at a glance: ring, topic, deadline and ONE button (Practice groups have the same card in pxList) */
  function heroCard(L) {
    const ks = tasksOf(L), n = ks.filter(k => L.st[k] === true).length, D = L.d || {}, all = isDone(L);
    return `<div class="card hwhero"><div class="hwhr" style="margin-top:0">${ring(n, ks.length)}<div><span class="hwey">${T('Lesson', 'Dars')} ${L.n}${D.u ? ' · Unit ' + esc(D.u) : ''}</span><h2>${esc(D.t || T('Homework', 'Uyga vazifa'))}</h2>
      <p class="note">${all ? '✅ ' + T('All homework is done', 'Hamma vazifa bajarildi') : L.due ? '⏰ ' + T('Due', 'Muddat') + ': <b>' + fmtWhen(L.due) + '</b>' : ''}</p></div></div>${debtOf(L) ? '' : goBtn(L)}</div>`;
  }
  function taskList(L, A, V) {
    const D = L.d || {};
    if (D.px) return pxList(L);
    const nx = debtOf(L) ? null : tasksOf(L).find(k => L.st[k] !== true);
    const end = (ok, lk, now) => ok ? `<span class="hwsd ok">✓ <span class="tx">${T('Done', 'Bajarildi')}</span></span>` : lk ? `<span class="hwlk" role="img" aria-label="${T('Locked', 'Yopiq')}">🔒</span>` : now ? `<span class="hwsd now">${T('Now', 'Hozir')}</span>` : '';
    const row = (k, sub, view, vid) => { const ok = L.st[k] === true, pv = prevOf(L, k), lk = !ok && pv; return `<button class="card hwt${ok ? ' ok' : ''}${lk ? ' lk' : ''}${k === nx ? ' now' : ''}" ${hc(kx(L, k))} ${lk ? `data-lock="${pv}"` : `data-go="${view}" data-id="${vid}"`}>${tile(kx(L, k))}<span class="b"><b>${tName(L, k)}</b><span class="note">${sub}</span></span>${end(ok, lk, k === nx)}</button>` };
    let h = '';
    if ('wb' in L.st) h += (D.wb || []).map(p => { const w = HW.me.wb?.[p], ex = (HW.exi || []).includes(p), sc0 = (w?.items || []).find(x => x && x.k === 'ex'), sc = sc0 && sc0.n != null && sc0.s != null ? sc0 : null, lk = !w?.done && debtOf(L); return `<button class="card hwt${w?.done ? ' ok' : ''}${lk ? ' lk' : ''}${nx === 'wb' && !w?.done ? ' now' : ''}" ${hc('wb')} ${lk ? 'data-lock="debt"' : `data-go="hwp" data-id="${p}_${L.id}"`}>${tile('wb')}<span class="b"><b>Workbook ${esc(wbLabel(p))}</b><span class="note">${w?.done ? T('Done', 'Bajarildi') + (sc ? ` · ${sc.s}/${sc.n}` : '') : ex ? (sc ? T(`Last check: ${sc.s}/${sc.n} · finish it and check again`, `Oxirgi tekshiruv: ${sc.s}/${sc.n} · toʻliq bajarib, qayta tekshiring`) : T('Do the exercises and press “Check”', 'Mashqlarni bajaring va «Tekshirish»ni bosing')) : w?.items?.length ? T(`${w.items.length} answers · tap “Finished” when the page is complete`, `${w.items.length} ta javob · bet tugagach «Tugatdim»ni bosing`) : T('Type your answers on the page', 'Javoblarni betning oʻziga yozing')}</span></span>${end(w?.done, lk, nx === 'wb')}</button>` }).join('');
    const scr = x => x && L.done?.[x] && L.done[x].n ? ` · ${L.done[x].s}/${L.done[x].n}` : '';
    if ('rd' in L.st) h += row('rd', T(`Test ${+D.rd.t}, Part ${+D.rd.p} · 60%+ to pass`, `Test ${+D.rd.t}, ${+D.rd.p}-qism · oʻtish uchun 60%+`) + scr('rd'), 'hwrd', L.id);
    if ('ls' in L.st) h += row('ls', T(`Test ${+D.ls.t}, Part ${+D.ls.p} · 60%+ to pass`, `Test ${+D.ls.t}, ${+D.ls.p}-qism · oʻtish uchun 60%+`) + scr('ls'), 'hwls', L.id);
    if ('vt' in L.st) h += row('vt', T(`Unit ${vtU(D.vt)}: ${(V[D.vt] || []).length} words, 5 seconds each. One mistake starts it again. Then fill the gaps in 10 sentences (80%+).`, `Unit ${vtU(D.vt)}: ${(V[D.vt] || []).length} ta soʻz, har biriga 5 soniya. Bitta xato — boshidan. Keyin 10 ta gapda boʻshliqni toʻldirish (80%+).`), 'hwv', L.id + '_vt');
    if ('vocab' in L.st) h += row('vocab', T(`${D.vocab.length} new words, the same test`, `${D.vocab.length} ta yangi soʻz, xuddi shunday test`), 'hwv', L.id + '_vocab');
    if ('gr' in L.st) h += row('gr', esc(GRT[D.gr] || D.gr) + ' · ' + T('exercises 70%+, speaking and writing steps', 'mashqlar 70%+, speaking va writing qadamlari'), 'hwgr', L.id);
    if ('sp' in L.st) h += row('sp', esc(D.sp.topic) + ' · ' + T('answer, read the sample, answer again', 'javob, namunani oʻqish, qayta javob'), 'hws', L.id);
    if ('art' in L.st && isStory(D.art)) h += row('art', esc(D.artt || '') + ' · ' + T('read it and do the exercises (90%+)', 'oʻqing va mashqlarni bajaring (90%+)'), 'hwart', L.id);
    else if ('art' in L.st) { const a = A.find(x => x.id === D.art); h += row('art', esc(a ? a.t : D.art) + ' · ' + T('read it and do the exercises (90%+)', 'oʻqing va mashqlarni bajaring (90%+)'), 'hwart', L.id) }
    if ('sc' in L.st && D.sct) h += row('sc', T(`Listen (about ${scLen(D)[0]}) and type what you hear · 80%+ to pass`, `Tinglang (taxminan ${scLen(D)[1]}) va eshitganingizni yozing · oʻtish uchun 80%+`) + (L.done?.sc?.s ? ` · ${+L.done.sc.s || 0}%` : ''), 'hwsc', L.id);
    else if ('sc' in L.st && D.scw) h += row('sc', T(`Writing task, at least ${+D.scw} words`, `Writing topshirigʻi, kamida ${+D.scw} soʻz`), 'hwsc', L.id);
    else if ('sc' in L.st) h += row('sc', T(`Write your own script for the speaking topic (about ${SC_AIM} words)`, `Speaking mavzusi boʻyicha oʻz scriptingizni yozing (taxminan ${SC_AIM} soʻz)`), 'hwsc', L.id);
    if ('wr' in L.st) h += row('wr', T(`Informal letter · about 80 words (at least ${+D.wr.min || 60})`, `Norasmiy xat · taxminan 80 soʻz (kamida ${+D.wr.min || 60})`), 'hwwr', L.id);
    if ('sh' in L.st) h += row('sh', T('Listen and repeat a model answer sentence by sentence (80%+)', 'Namuna javobni gapma-gap tinglab, takrorlang (80%+)') + (L.done?.sh?.s ? ` · ${+L.done.sh.s || 0}%` : ''), 'hwsh', L.id + '_sh');
    if ('dc' in L.st) h += row('dc', T('Listen and write every sentence (80%+)', 'Har bir gapni tinglab, yozing (80%+)') + (L.done?.dc?.s ? ` · ${+L.done.dc.s || 0}%` : ''), 'hwsh', L.id + '_dc');
    return `${nx && tasksOf(L).length > 1 ? `<p class="hwtip">${T('The tasks open one by one: finish the first one and the next opens.', 'Vazifalar ketma-ket ochiladi: birini bajarsangiz, keyingisi ochiladi.')}</p>` : ''}<div class="hwls">${h}</div>`;
  }
  const bindLocks = () => app.querySelectorAll('[data-lock]').forEach(b => b.onclick = () => { if (b.dataset.lock === 'debt') { const db = debt0(lesson(b.closest('[data-lid]')?.dataset.lid) || HW.me?.lessons?.[0]); return alertBox('🔴 ' + T(`First finish the homework of lesson ${db?.n || ''} (debt).`, `Avval ${db?.n || ''}-dars qarz vazifasini bajaring.`)) } const n = b.dataset.ln || tName(lesson(b.closest('[data-lid]')?.dataset.lid), b.dataset.lock); alertBox('🔒 ' + T(`First finish “${n}”. Then this task opens.`, `Avval «${n}»ni bajaring. Shundan keyin bu vazifa ochiladi.`)) });

  /* ---------- student: one lesson ---------- */
  RV.hwl = async function (id) {
    if (!MEX()) return go('hw');
    app.innerHTML = skel(4);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L) return go('hw');
    if (isExam(L)) { app.innerHTML = `<div style="max-width:760px;margin:0 auto"><button class="sm" data-go="hw">← ${T('Homework', 'Uyga vazifa')}</button>${examCard(L)}</div>`; return }
    const D = L.d || {}, A = await live(arts()), V = await live(vocab()); await live(exIndex().catch(() => { }));
    if (D.px) { app.innerHTML = `<div class="hwx hwpxv">${pxTop('hw')}${debtCard(L)}${freeCard(L)}<div data-lid="${L.id}">${pxList(L)}</div></div>`; bindLocks(); bindPdf(); return }
    app.innerHTML = `<div class="hwx" style="max-width:760px;margin:0 auto"><button class="sm" data-go="hw">← ${T('Homework', 'Uyga vazifa')}</button>
      ${debtCard(L)}${freeCard(L)}<div data-lid="${L.id}">${heroCard(L)}${taskList(L, A, V)}</div></div>`;
    bindLocks(); bindPdf();
  };
  RV.hwart = async function (id) {
    await live(load(false).catch(() => { })); const L = lesson(id); if (!L || !L.d?.art) return go('hw');
    if (!okUpTo(L, 'art')) return go('hwl', id);
    if (L.d.px) { try { await live(pxLoad(L)) } catch (e) { return alertBox(errMsg(e)) } }
    if (isStory(L.d.art)) return storyView(L, id);
    window.__hwArt = { lesson: L.id, id: L.d.art }; go('article', L.d.art);
  };
  /* Beginner / Elementary (Islamov 2026-12-26): a short story with the words of the unit, then questions (90%+). hw/story.json: {id: {t, p: [text with *word*], w: [[word, uz]], ex: [HWX exercises]}} */
  async function storyView(L, id) {
    const me = MEX(); app.innerHTML = skel(3);
    let S; try { S = (await live(story()))[L.d.art]; if (!S) throw new Error('no story') } catch (e) { app.innerHTML = `<div class="card"><p>${T('The story did not load.', 'Hikoya yuklanmadi.')} ${esc(errMsg(e))}</p><button data-go="hwl" data-id="${esc(id)}">←</button></div>`; return }
    const uz = Object.fromEntries((S.w || []).map(w => [w[0].toLowerCase(), w[1]])), K = 'hwst_' + L.id;
    const para = p => esc(p).replace(/\*([^*|]+)(?:\|([^*]+))?\*/g, (_, w, k) => `<button type="button" class="hwsw" data-w="${(k || w).toLowerCase()}">${w}</button>`);
    app.innerHTML = `<div style="max-width:760px;margin:0 auto"><button class="sm" data-go="hwl" data-id="${esc(id)}">←</button><h1 style="margin:12px 0 4px">📖 ${esc(S.t)}</h1>
      <div class="card"><p class="note" style="margin-top:0">${T('Tap a marked word to see its meaning in Uzbek.', 'Belgilangan soʻzni bossangiz, oʻzbekcha maʼnosi chiqadi.')}</p><div lang="en" style="font-size:19px;line-height:1.75">${S.p.map(p => `<p style="margin:0 0 .8em">${para(p)}</p>`).join('')}</div><p id="stW" role="status" style="position:sticky;bottom:calc(var(--albot,80px));margin:0;font-weight:800;min-height:1.6em"></p></div>
      <h2 style="margin:18px 0 0">✍️ ${T('Exercises', 'Mashqlar')}</h2><div id="stX"></div>
      <div id="stR" style="margin-top:12px"></div><button class="pri big" id="stC" style="width:100%;margin:12px 0">${T('Check ✓', 'Tekshirish ✓')}</button></div>`;
    app.querySelectorAll('.hwsw').forEach(b => b.onclick = () => { const w = b.dataset.w; $('#stW').innerHTML = `<span class="pill" style="font-size:16px">${esc(b.textContent)} — ${esc(uz[w] || '')}</span>` });
    const R = HWX.render($('#stX'), { ex: S.ex }, { a: store.get(K, {}) }, { onChange: () => store.set(K, R.answers()) });
    $('#stC').onclick = async () => {
      const r = R.check(true), need = Math.ceil(.9 * r.n), box = $('#stR');
      if (r.empty) { box.innerHTML = `<p class="note">${T(`${r.empty} answer(s) are missing.`, `${r.empty} ta javob yozilmagan.`)}</p>`; return R.focusProblem() }
      if (r.s < need) { box.innerHTML = `<p style="font-weight:800;color:var(--red);margin:0">${r.s}/${r.n}. ${T(`You need ${need}. Read again and fix the red answers.`, `${need} ta kerak. Hikoyani qayta oʻqib, qizil javoblarni tuzating.`)}</p>`; return R.focusProblem() }
      const b = $('#stC'); b.disabled = true;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: 'art', p_d: { s: r.s, n: r.n, id: L.d.art } }); HW.at = 0; box.innerHTML = `<p style="font-weight:800;margin:0">✅ ${r.s}/${r.n} · ${T('Story done!', 'Hikoya bajarildi!')}</p>`; await load(true).catch(() => { }); const L2 = lesson(L.id); if (b.isConnected) b.outerHTML = (L2 && goBtn(L2)) || `<button class="pri big" data-go="hw" style="width:100%">✅ ${T('Back to homework', 'Uyga vazifaga qaytish')}</button>` }
      catch (e) { b.disabled = false; alertBox(errMsg(e)) }
    };
  }
  /* Reading / Listening part and Grammar lesson (Practice syllabus): open the normal page in homework mode.
     reading.js / listening.js / grammar.js ask hwRlOpen / hwGrOpen (no Premium lock, key from hw_rl_key) and report with hwRlDone / hwGrDone. */
  async function openRl(id, k) {
    await live(load(false).catch(() => { })); const L = lesson(id), x = L?.d?.[k]; if (!x || !x.t) return go('hw');
    if (!okUpTo(L, k)) return go('hwl', id);
    window.__hwRl = { lesson: L.id, k, sec: k === 'rd' ? 'r' : 'l', t: +x.t, p: +x.p }; go(k === 'rd' ? 'rtest' : 'ltest', `${+x.t}|part|${+x.p}`);
  }
  RV.hwrd = id => openRl(id, 'rd');
  RV.hwls = id => openRl(id, 'ls');
  RV.hwgr = async function (id) {
    await live(load(false).catch(() => { })); const L = lesson(id); if (!L || !L.d?.gr) return go('hw');
    if (!okUpTo(L, 'gr')) return go('hwl', id);
    if (L.d.px) { try { await live(pxLoad(L)) } catch (e) { return alertBox(errMsg(e)) } }
    window.__hwGr = { lesson: L.id, id: L.d.gr }; go('gram', L.d.gr);
    const d = (store.get('grDone', {}) || {})[L.d.gr]; if (d && d.ex >= 70 && d.sp && d.wr && L.st.gr !== true) window.hwGrDone(L.d.gr, d.ex);
  };
  window.hwRlOpen = (sec, n) => !!window.__hwRl && window.__hwRl.sec === sec && window.__hwRl.t === +n;
  window.hwGrOpen = id => !!window.__hwGr && window.__hwGr.id === id;
  async function taskDone(lid, k, p_d, okMsg) {
    const me = MEX(); if (!me) return;
    try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: lid, p_task: k, p_d }); HW.at = 0; alertBox('✅ ' + okMsg); await load(true).catch(() => { }) }
    catch (e) { alertBox(errMsg(e)) }
  }
  window.hwRlDone = function (sec, n, mode, part, s, tot, a) {
    const H = window.__hwRl; if (!H || H.sec !== sec || H.t !== +n || mode !== 'part' || H.p !== +part) return;
    if (H.px) { const k = 'hwpx_' + H.lesson + '_' + H.k, o = store.get(k, {}); o[part] = { s, n: tot }; store.set(k, o); alertBox('✅ ' + T('Done. Explanations are open: go back to the task, copy them and upload a photo.', 'Bajarildi. Izohlar ochildi: ularni daftarga koʻchiring va rasmini yuklang.')); setTimeout(() => go('hwpx', H.lesson + '_' + H.k), 2500); return }
    if (s < 0.6 * tot) { alertBox(T(`${s}/${tot}. You need 60% for the homework. Look at the explanations and try again.`, `${s}/${tot}. Uyga vazifa uchun 60% kerak. Izohlarni koʻrib, qayta urinib koʻring.`)); return }
    taskDone(H.lesson, H.k, { s, n: tot, t: +n, p: +part, a }, T(`${H.k === 'rd' ? 'Reading' : 'Listening'} homework done (${s}/${tot})! The next task is open.`, `${H.k === 'rd' ? 'Reading' : 'Listening'} vazifasi bajarildi (${s}/${tot})! Keyingi vazifa ochildi.`));
  };
  window.hwGrDone = function (gid, ex) {
    const H = window.__hwGr; if (!H || H.id !== gid) return;
    taskDone(H.lesson, 'gr', { id: gid, s: ex }, T('Grammar homework done! The next task is open.', 'Grammatika vazifasi bajarildi! Keyingi vazifa ochildi.'));
  };
  /* ======== Practice groups: lesson bundle hw/px/<id>.enc (key from hw_px_key), uploads, explanations ======== */
  const PXN = () => ({ ls: T('Parts', 'Qismlar'), rd: T('Parts', 'Qismlar') });
  const pxSt = (lid, k) => store.get('hwpx_' + lid + '_' + k, {});
  async function pxKey(id) { const me = MEX(); return hrpc('hw_px_key', { p_sid: me.sid, p_pin: me.pin, p_id: id }) }
  async function pxDec(url, key, bin) {
    const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const [iv, ct] = (await r.text()).trim().split('.'), u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', u8(key), 'AES-GCM', false, ['decrypt']);
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(iv) }, k, u8(ct));
    return bin ? out : JSON.parse(new TextDecoder().decode(out));
  }
  HW.px = {};
  async function pxLoad(L) {
    const id = L.d.px; if (HW.px[id]) return HW.px[id];
    const key = await pxKey(id); if (!key) throw new Error(T('Not available yet.', 'Hali ochilmagan.'));
    const B = await pxDec(`hw/px/${id}.enc?v=${L.d.pv || 1}`, key); B._key = key;
    /* hand the parts to the normal Reading / Listening / Article / Grammar pages */
    if (B.rd && typeof RD !== 'undefined') RD.cache[B.rd.t.id] = B.rd.t;
    if (B.ls && window.loadMod) await window.loadMod('listening').catch(() => { });
    if (B.ls && typeof LS !== 'undefined') LS.cache[B.ls.t.id] = B.ls.t;
    if (B.art && window.loadMod) await window.loadMod('articles').catch(() => { });
    if (B.art && typeof arPut === 'function') await arPut(B.art);
    else if (B.art && typeof arLoad === 'function') { const lv = B.art.id.split('-')[0], list = await arLoad(lv); if (!list.some(a => a.id === B.art.id)) list.push(B.art) }
    if (B.gr && window.loadMod) await window.loadMod('grammar').catch(() => { }); /* grammar.js loads on demand since 2026-12-16 */
    if (B.gr && typeof grPut === 'function') await grPut(B.gr);
    else if (B.gr && typeof grLoad === 'function') { const list = await grLoad(); if (!list.some(g => g.id === B.gr.id)) list.push(B.gr) }
    return HW.px[id] = B;
  }
  window.hwPxLoad = pxLoad;
  const PDFN = { ls: 'Listening', rd: 'Reading', wr: 'Writing', sp: 'Speaking', art: 'Article', vocab: 'Vocabulary', gr: 'Grammar' };
  async function pxPdf(L, btn, sk) {
    btn.disabled = true; const old = btn.textContent; btn.textContent = '…';
    try {
      const B = await pxLoad(L), f = sk && PDFN[sk] ? `${L.d.px}.${sk}` : L.d.px, buf = await pxDec(`hw/px/${f}.pdf.enc?v=${L.d.pv || 1}`, B._key, true);
      const url = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' })), a = document.createElement('a');
      a.href = url; a.download = `CEFRprep_${L.d.px}_${sk && PDFN[sk] ? PDFN[sk] : 'all'}.pdf`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (window.Telegram?.WebApp?.initData) alertBox(T('If the file did not save, open the page in the browser (⋯ → Open in browser).', 'Fayl saqlanmasa, sahifani brauzerda oching (⋯ → Brauzerda ochish).'));
    } catch (e) { alertBox(errMsg(e)) }
    btn.disabled = false; btn.textContent = old;
  }
  const PXSK = { ls: 'ls', rd: 'rd', sc: 'wr', sp: 'sp', art: 'art', vocab: 'vocab', gr: 'gr' };
  const pdfBtn = (L, k) => { const ss = Array.isArray(L.d.pdfs) ? L.d.pdfs.filter(x => PDFN[x]) : null;
    if (!ss) return `<button class="sm" data-pxpdf="${L.id}">⬇️ PDF ${T('materials', 'materiallar')}</button>`;
    const one = k && PXSK[k] && ss.includes(PXSK[k]) ? [PXSK[k]] : (k ? [] : ss);
    return one.map(x => `<button class="sm" data-pxpdf="${L.id}" data-sk="${x}">⬇️ ${PDFN[x]} PDF</button>`).join(' ') };
  const bindPdf = () => app.querySelectorAll('[data-pxpdf]').forEach(b => b.onclick = () => { const L = lesson(b.dataset.pxpdf); if (L) pxPdf(L, b, b.dataset.sk) });
  window.hwBindPdf = bindPdf;
  /* the same top line on every homework screen (the site header above it carries the CEFRprep logo) */
  const pxTop = (back, backId) => `<div class="hwtop"><button class="sm" data-go="${back}"${backId != null ? ` data-id="${backId}"` : ''}>← ${back === 'hw' ? T('Homework', 'Uyga vazifa') : T('Tasks', 'Vazifalar')}</button></div>`;
  window.hwPxTop = pxTop;
  const ring = (n, t) => { const r = 38, c = 2 * Math.PI * r; return `<svg class="hwring" viewBox="0 0 88 88" role="img" aria-label="${n}/${t}"><circle class="bg" cx="44" cy="44" r="${r}"/><circle class="fg" cx="44" cy="44" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - (t ? n / t : 0))).toFixed(1)}" transform="rotate(-90 44 44)"/><text x="44" y="51" text-anchor="middle">${n}/${t}</text></svg>` };
  function pxList(L) {
    const D = L.d, ks = tasksOf(L), nd = ks.filter(k => L.st[k] === true).length, all = isDone(L), ST = PXST(), nx = debtOf(L) ? null : ks.find(k => L.st[k] !== true);
    const row = (k, sub, view, vid) => { const sx = pxStat(L, k), ck = L.ck?.[k], lk = sx === 'lk' && prevOf(L, k);
      return `<button class="card hwt${sx === 'ok' || sx === 'ck' ? ' ok' : ''}${lk ? ' lk' : ''}${k === nx ? ' now' : ''}" ${hc(kx(L, k))} ${lk ? `data-lock="${lk}" data-ln="${esc(tName(L, lk))}"` : `data-go="${view}" data-id="${vid}"`}>${tile(kx(L, k))}<span class="b"><b>${tName(L, k)}</b><span class="note">${sub}</span><span class="tm">⏱ ~${pxMin(L, k)} ${T('min', 'daq')}</span>${ck && ck.c ? `<span class="hwck">💬 ${T('Teacher', 'Ustoz')}: ${esc(ck.c)}</span>` : ''}</span>${sx === 'todo' ? (k === nx ? `<span class="hwsd now">${T('Now', 'Hozir')}</span>` : '') : sx === 'lk' ? `<span class="hwlk" role="img" aria-label="${T('Locked', 'Yopiq')}">🔒</span>` : `<span class="hwsd ok">${ST[sx]}</span>`}</button>` };
    const pp = a => (a || []).join(', ');
    let h = '';
    if ('ls' in L.st) h += row('ls', `Part ${esc(pp(D.lp))} · ${T('solve, read the explanation, copy it, upload a photo', 'yeching, izohni oʻqing, koʻchiring, rasmini yuklang')}`, 'hwpx', L.id + '_ls');
    if ('rd' in L.st) h += row('rd', `Part ${esc(pp(D.rp))} · ${T('solve, read the explanation, copy it, upload a photo', 'yeching, izohni oʻqing, koʻchiring, rasmini yuklang')}`, 'hwpx', L.id + '_rd');
    if ('sc' in L.st) h += row('sc', `Task ${esc(D.wt || '')} · ${T('write it and upload a photo or file', 'yozing va rasm yoki faylini yuklang')}`, 'hwpx', L.id + '_sc');
    if ('sp' in L.st) h += row('sp', T('Answer (3.5/5+), read the sample aloud, answer again with 3 new things', 'Javob bering (3,5/5+), namunani ovoz chiqarib oʻqing, 3 ta yangi narsa bilan qayta javob bering'), 'hws', L.id);
    if ('vocab' in L.st) h += row('vocab', T(`${(D.vocab || []).length} words from the Reading, 5 seconds each. One mistake starts it again.`, `Readingdagi ${(D.vocab || []).length} ta soʻz, har biriga 5 soniya. Bitta xato — boshidan.`), 'hwv', L.id + '_vocab');
    if ('gr' in L.st) h += row('gr', esc(D.grt || '') + ' · ' + T('exercises 70%+', 'mashqlar 70%+'), 'hwgr', L.id);
    if ('art' in L.st) h += row('art', esc(D.artt || '') + ' · ' + T('read it, exercises 90%+', 'oʻqing, mashqlar 90%+'), 'hwart', L.id);
    const left = ks.filter(k => L.st[k] !== true).reduce((m, k) => m + pxMin(L, k), 0);
    const hero = `<div class="card hwhero"><div class="hwhr" style="margin-top:0">${ring(nd, ks.length)}<div><span class="hwey">${T('Homework', 'Uyga vazifa')}</span><h2>${T(`Lesson ${L.n}`, `${L.n}-dars`)}${D.t ? ' · ' + esc(D.t) : ''}</h2>
      <p class="note">${all ? '✅ ' + T('All handed in', 'Hammasi topshirildi') : `⏱ ~${left} ${T('min left', 'daqiqa qoldi')}`}${L.due && !all ? ' · ⏰ ' + T('due', 'muddat') + ': <b>' + fmtWhen(L.due) + '</b>' : ''}</p></div></div>
      ${all ? `<div class="hwdone"><div class="em">🎉</div><b style="font-size:19px">${T('Well done! Your homework was sent to the teacher.', 'Barakalla! Uyga vazifa ustozga yuborildi.')}</b><p class="note" style="margin:4px 0 0">${ks.every(k => L.ck?.[k]) ? '✔ ' + T('The teacher has checked everything.', 'Ustoz hammasini tekshirdi.') : T('You will see “Checked” here when the teacher looks at it.', 'Ustoz koʻrib chiqqach, bu yerda «Tekshirildi» chiqadi.')}</p></div>` : debtOf(L) ? '' : goBtn(L)}</div>`;
    if (all && !store.get('hwcel_' + L.id, 0)) { store.set('hwcel_' + L.id, 1); setTimeout(() => window.prepCelebrate && prepCelebrate(1, T('Homework sent to the teacher', 'Uyga vazifa ustozga yuborildi')), 300) }
    return `${hero}<div class="hwpdfs"><span class="note">⬇️ PDF:</span>${pdfBtn(L)}</div><div class="hwls">${h}</div>`;
  }
  /* image → jpeg ≤1600 px (phone photos are big); pdf as it is */
  async function shrink(f) {
    if (!/^image\//.test(f.type)) return f;
    try { const bmp = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || f), 'image/jpeg', .82)) } catch (e) { return f }
  }
  const b64of = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b) });
  RV.hwpx = async function (arg) {
    const [id, k] = String(arg || '').split('_'), me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L || !L.d?.px || !(k in L.st)) return go('hw'); if (!okUpTo(L, k)) return go('hwl', id);
    let B; try { B = await live(pxLoad(L)) } catch (e) { app.innerHTML = `<div class="card"><p>${esc(errMsg(e))}</p><button data-go="hwl" data-id="${id}">←</button></div>`; return }
    const D = L.d, done = L.st[k] === true, prev = L.done?.[k] || {}, st = pxSt(L.id, k), files = store.get('hwpxf_' + L.id + '_' + k, []);
    let body = '';
    if (k === 'ls' || k === 'rd') {
      const X = B[k], ps = X.parts, sec = k === 'rd' ? 'r' : 'l';
      const solved = ps.filter(p => st[p]).length;
      body = `<div class="card"><h3 style="margin-top:0">1. ${T('Solve the parts', 'Qismlarni yeching')}</h3>${ps.map(p => `<div class="row" style="justify-content:space-between;margin:8px 0"><b>Part ${+p}</b><span>${st[p] ? `✅ ${+st[p].s}/${+st[p].n}` : ''} <button class="sm" data-pxp="${+p}">${st[p] ? T('Again', 'Qayta') : T('Solve', 'Yechish')}</button></span></div>`).join('')}</div>
        <div class="card"><h3 style="margin-top:0">2. ${T('Explanations', 'Izohlar')}</h3>${solved < ps.length ? `<p class="note">🔒 ${T('Opens after you solve every part.', 'Hamma qismni yechganingizdan keyin ochiladi.')}</p>` : `<p class="note">${T('Copy each “Copy” box into your notebook (quote + reason).', 'Har bir «Koʻchiring» qutisini daftaringizga yozing (matndan dalil + sabab).')}</p>` + ps.map(p => { const P = X.t.parts[p - 1], [a, b] = P.q || [0, -1]; const qs = []; for (let q = a; q <= b; q++) qs.push(q); return `<h4>Part ${+p}</h4>` + qs.map(q => { const x = X.t.ans[String(q)] || {}; return `<div style="border-left:3px solid var(--line);padding:4px 10px;margin:8px 0"><b>${q}. ${esc((x.a || []).join(' / '))}</b>${x.cp ? `<div style="margin:6px 0;padding:8px 10px;border:2px dashed var(--line);border-radius:10px"><span class="note">✍️ ${T('Copy', 'Koʻchiring')}:</span>${x.ev ? `<p style="margin:4px 0"><i>“${esc(x.ev)}”</i></p>` : ''}<p style="margin:4px 0;font-weight:600">${esc(x.cp)}</p></div><details><summary class="note">${T('Full explanation', 'Toʻliq izoh')}</summary>${x.uz ? `<p style="margin:4px 0">${esc(x.uz)}</p>` : ''}${x.why ? `<p class="note" style="margin:4px 0">${esc(x.why)}</p>` : ''}</details>` : `${x.ev ? `<p style="margin:4px 0"><i>“${esc(x.ev)}”</i></p>` : ''}${x.uz ? `<p style="margin:4px 0">${esc(x.uz)}</p>` : ''}${x.why ? `<p class="note" style="margin:4px 0">${esc(x.why)}</p>` : ''}`}</div>` }).join('') }).join('')}</div>`;
      setTimeout(() => app.querySelectorAll('[data-pxp]').forEach(b => b.onclick = () => { window.__hwRl = { lesson: L.id, k, sec, t: X.t.id, p: +b.dataset.pxp, px: true }; go(k === 'rd' ? 'rtest' : 'ltest', `${X.t.id}|part|${+b.dataset.pxp}`) }));
    } else {
      const W = B.wr;
      body = `<div class="card">${W.ctx ? `<p style="white-space:pre-wrap;margin-top:0">${esc(W.ctx.trim())}</p>` : ''}<p style="white-space:pre-wrap"><b>${esc(String(W.task).trim())}</b></p>${W.tips ? `<p class="note">💡 ${esc(W.tips)}</p>` : ''}
        <p class="note">${T(`Write at least ${+W.min} words on paper (or type below), then upload a photo.`, `Kamida ${+W.min} soʻz yozing (qogʻozda yoki pastda), keyin rasmini yuklang.`)}</p>
        <textarea id="pxT" rows="8" style="width:100%;font-size:17px" placeholder="${T('Optional: type it here', 'Ixtiyoriy: shu yerga yozing')}">${esc(prev.text || store.get('hwpxt_' + L.id, ''))}</textarea><p class="note" id="pxW"></p></div>
        ${done && W.model ? `<div class="card"><h3 style="margin-top:0">📄 ${T('Model answer', 'Namuna javob')}</h3><p style="white-space:pre-wrap">${esc(W.model)}</p></div>` : ''}`;
    }
    const upTitle = k === 'sc' ? T('Upload your writing', 'Writingni yuklang') : T('Upload a photo of the solved test and your copied explanation', 'Yechilgan test va koʻchirilgan izoh rasmini yuklang');
    app.innerHTML = `<div class="hwpxv">${pxTop('hwl', id)}
      <h1 style="margin:4px 0 4px">${TI[k]} ${tName(L, k)}</h1><p class="note" style="margin:0 0 10px">${T('Lesson', 'Dars')} ${L.n} · ⏱ ~${pxMin(L, k)} ${T('min', 'daq')} · <span class="hwstc ${pxStat(L, k)}">${PXST()[pxStat(L, k)]}</span></p>
      ${L.ck?.[k]?.c ? `<p class="hwck">💬 ${T('Teacher', 'Ustoz')}: ${esc(L.ck[k].c)}</p>` : ''}<div class="hwpdfs" style="margin:0 0 12px">${pdfBtn(L, k)}</div>${body}
      <div class="card"><h3 style="margin-top:0">${k === 'sc' ? '' : '3. '}📎 ${upTitle}</h3>
      <label class="btn" style="display:inline-flex;margin:0">＋ ${T('Add photo / file', 'Rasm / fayl qoʻshish')}<input type="file" id="pxF" accept="image/*,application/pdf" multiple class="hide"></label>
      <p class="note" id="pxS">${files.length ? files.length + ' ' + T('file(s) uploaded', 'ta fayl yuklandi') + ' ✓' : ''}${prev.files?.length && !files.length ? prev.files.length + ' ' + T('file(s) handed in', 'ta fayl topshirilgan') : ''}</p>
      </div><button class="pri big hwstick" id="pxGo" style="width:100%">📤 ${T('Hand in', 'Topshirish')}</button></div>`;
    bindPdf();
    const wc = s => (String(s).trim().match(/\S+/g) || []).length;
    if (k === 'sc') { const u = () => { const n = wc($('#pxT').value); $('#pxW').textContent = n + ' ' + T('words', 'soʻz') + ' / ' + T(`at least ${+B.wr.min}`, `kamida ${+B.wr.min}`) + (n >= +B.wr.min ? ' ✓' : ''); store.set('hwpxt_' + L.id, $('#pxT').value) }; $('#pxT').oninput = u; u() }
    $('#pxF').onchange = async e => {
      const fs = [...e.target.files].slice(0, 6), s = $('#pxS'); const got = store.get('hwpxf_' + L.id + '_' + k, []);
      for (const [i, f] of fs.entries()) {
        s.textContent = `${T('Uploading', 'Yuklanmoqda')} ${i + 1}/${fs.length}…`;
        try { const b = await shrink(f); if (b.size > 8e6) throw new Error(T('File is too big (max 8 MB).', 'Fayl juda katta (8 MB gacha).')); const r = await hfn({ upf: { sid: me.sid, pin: me.pin, lesson: L.id, mime: b.type || f.type, b64: await b64of(b) } }); got.push(r.path) }
        catch (er) { alertBox(errMsg(er)) }
      }
      store.set('hwpxf_' + L.id + '_' + k, got); s.textContent = got.length + ' ' + T('file(s) uploaded', 'ta fayl yuklandi') + ' ✓'; mainBtn();
    };
    /* the one main button says what to do next: solve the next part → add a photo → hand in */
    const nextPart = () => k === 'sc' ? null : B[k].parts.find(p => !pxSt(L.id, k)[p]);
    const mainBtn = () => { const g = $('#pxGo'); if (!g) return; const np = nextPart(), got = store.get('hwpxf_' + L.id + '_' + k, []);
      g.textContent = np ? '▶ ' + T(`Solve Part ${np}`, `Part ${np} ni yechish`) : !got.length && !(k === 'sc' && wc($('#pxT')?.value || '') >= +B.wr.min) ? '📷 ' + T('Add a photo', 'Rasm yuklash') : '📤 ' + T('Hand in', 'Topshirish') };
    if (k === 'sc') $('#pxT').addEventListener('input', mainBtn);
    mainBtn();
    $('#pxGo').onclick = async () => {
      const np = nextPart(); if (np) return app.querySelector(`[data-pxp="${np}"]`)?.click();
      const got = store.get('hwpxf_' + L.id + '_' + k, []), p_d = { files: got };
      if (!got.length && !(k === 'sc' && wc($('#pxT').value) >= +B.wr.min)) return $('#pxF').click();
      if (k !== 'sc') { const X = B[k]; if (X.parts.some(p => !pxSt(L.id, k)[p])) return alertBox(T('Solve every part first.', 'Avval hamma qismni yeching.')); p_d.parts = pxSt(L.id, k) }
      else { const t = $('#pxT').value.trim(); if (t) p_d.text = t.slice(0, 6000); if (!got.length && wc(t) < +B.wr.min) return alertBox(T(`Upload a photo or type at least ${+B.wr.min} words.`, `Rasm yuklang yoki kamida ${+B.wr.min} soʻz yozing.`)) }
      if (k !== 'sc' && !got.length) return alertBox(T('Upload a photo of your work first.', 'Avval ishingiz rasmini yuklang.'));
      $('#pxGo').disabled = true;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: k, p_d }); HW.at = 0; store.set('hwpxf_' + L.id + '_' + k, []); alertBox('✅ ' + T('Handed in! The next task is open.', 'Topshirildi! Keyingi vazifa ochildi.')); await load(true).catch(() => { }); k === 'sc' ? RV.hwpx(arg) : go('hwl', id) }
      catch (er) { ($('#pxGo') || {}).disabled = false; alertBox(errMsg(er)) }
    };
  };
  RV.hwfilm = () => go('hw'); // Movies and series removed (Islamov, 2026-12-15)
  /* called by articles.js after "Check" */
  window.hwArtDone = async function (artId, s, n) {
    const H = window.__hwArt, me = MEX(); if (!H || H.id !== artId || !me) return;
    if (s < Math.ceil(0.9 * n)) { alertBox(T(`${s}/${n}. You need 90% (${Math.ceil(0.9 * n)}/${n}) for the homework. Read again and try once more.`, `${s}/${n}. Uyga vazifa uchun 90% (${Math.ceil(0.9 * n)}/${n}) kerak. Qayta oʻqib, yana urinib koʻring.`)); return }
    try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: H.lesson, p_task: 'art', p_d: { s, n, id: artId } }); HW.at = 0; alertBox('✅ ' + T('Article homework done! The next task is open.', 'Maqola vazifasi bajarildi! Keyingi vazifa ochildi.')); await load(true).catch(() => { }); const L = lesson(H.lesson), r = $('#arRes'), nb = L && goBtn(L); if (r && nb && !document.querySelector('.arsc~.hwgo')) r.closest('.arsc').insertAdjacentHTML('afterend', nb) }
    catch (e) { alertBox(errMsg(e)) }
  };
  window.hwArtOpen = id => window.__hwArt && window.__hwArt.id === id;
  /* shadowing / dictation: brand/extra.js RV.shadow does the work, calls hwShDone(H, pct) at the end */
  RV.hwsh = async function (arg) {
    const [id, k] = String(arg || '').split('_'); if (!MEX()) return go('hw');
    await live(load(false).catch(() => { })); const L = lesson(id); if (!L || !(k in L.st) || !L.d?.[k]) return go('hw');
    if (!okUpTo(L, k)) return go('hwl', id);
    window.__hwSh = { lesson: L.id, task: k, key: L.d[k] }; go('shadow', L.d[k]);
  };
  window.hwShDone = async function (H, pct) {
    const me = MEX(); await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: H.lesson, p_task: H.task, p_d: { s: pct, key: H.key } }); HW.at = 0;
  };

  /* ---------- workbook pages ---------- */
  async function pageUrls(pages, admin) {
    const need = pages.filter(p => !HW.urls[p] || HW.urls[p].exp < Date.now());
    if (need.length) {
      const me = MEX();
      const r = await fnCall({ wb: admin || HW.pv ? { pw: gPw(), pages: need } : { sid: me.sid, pin: me.pin, pages: need } });
      HW.wmName = r.name; for (const p of need) if (r.urls[p]) HW.urls[p] = { u: r.urls[p], exp: Date.now() + 12 * 60e3 };
    }
    return pages.map(p => HW.urls[p]?.u || null);
  }
  async function drawPage(cv, url, mark) {
    const img = new Image(); img.src = url; await img.decode();
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
    x.save(); x.globalAlpha = .09; x.fillStyle = '#5a1470'; x.font = `bold ${Math.round(cv.width / 32)}px sans-serif`;
    x.translate(cv.width / 2, cv.height / 2); x.rotate(-Math.PI / 6);
    const s = mark + ' · CEFRprep', w = x.measureText(s).width + cv.width / 8;
    for (let y = -cv.height; y < cv.height; y += cv.width / 7) for (let i = -2; i < 3; i++) x.fillText(s, i * w + (y / (cv.width / 7) % 2 ? w / 2 : 0) - w / 2, y);
    x.restore();
  }
  /* page view with typed answers; ro = read-only (admin) */
  function pageEditor(host, url, mark, items, ro, onChange) {
    host.innerHTML = `<div class="hwsc"><div class="hwpg${ro ? ' hwro' : ''}"><canvas></canvas></div></div>`;
    const pg = host.querySelector('.hwpg'), cv = pg.querySelector('canvas');
    pg.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('dragstart', e => e.preventDefault());
    const fs = () => pg.style.setProperty('--fs', Math.max(9, pg.clientWidth * .0165) + 'px');
    new ResizeObserver(fs).observe(pg); fs();
    const add = (it, focus) => {
      const i = document.createElement('input'); i.className = 'hwi'; i.value = it.t || ''; i.size = Math.max(3, (it.t || '').length + 1); i.readOnly = !!ro;
      i.style.left = (it.x * 100) + '%'; i.style.top = (it.y * 100) + '%'; i._it = it; i.setAttribute('autocomplete', 'off'); i.spellcheck = false;
      i.oninput = () => { it.t = i.value; i.size = Math.max(3, i.value.length + 1); onChange && onChange() };
      i.onblur = () => { if (!i.value.trim()) { items.splice(items.indexOf(it), 1); i.remove(); onChange && onChange() } };
      i.onkeydown = e => { if (e.key === 'Enter') i.blur() };
      pg.appendChild(i); if (focus) setTimeout(() => i.focus(), 0);
    };
    items.forEach(it => add(it));
    if (!ro) cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(); const it = { x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4), t: '' }; items.push(it); add(it, true) });
    return { ready: drawPage(cv, url, mark), zoom: z => { pg.style.width = (z * 100) + '%' } };
  }
  /* ---------- interactive exercises (hw/hwex.js); falls back to the page image when a page has none or the key SQL is not run ---------- */
  async function exIndex() { if (!HW.exi) HW.exi = await fetch('hw/ex/index.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : []).catch(() => []); return HW.exi }
  /* every page has its own key. Students get keys only for the pages of the lessons their group has had (hw_ex_keys);
     the admin gets the master key and derives the page key: HMAC-SHA256(master, "pNNN") */
  async function exKey(p, admin) {
    if (admin || HW.pv) {
      if (!HW.exm) HW.exm = await rpc('t_hw_ex_key', { pw: gPw() });
      if (!HW.exm) return null;
      const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      const k = await crypto.subtle.importKey('raw', u8(HW.exm), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('p' + String(p).padStart(3, '0'))));
      return btoa(String.fromCharCode(...sig));
    }
    if (!HW.exks || (!HW.exks[p] && Date.now() - HW.exkt > 30e3)) { const me = MEX(); HW.exks = await hrpc('hw_ex_keys', { p_sid: me.sid, p_pin: me.pin }) || {}; HW.exkt = Date.now() }
    return HW.exks[p] || null;
  }
  /* pages a student may open: only the workbook pages of lessons the group has already had */
  const myPages = () => new Set((HW.me?.lessons || []).flatMap(l => (l.d?.wb || []).map(Number)));
  async function exPage(p, admin) {
    if (!window.HWX || !(await exIndex()).includes(p)) return null;
    HW.exc = HW.exc || {}; if (HW.exc[p]) return HW.exc[p];
    const key = await exKey(p, admin); if (!key) return null;
    const r = await fetch('hw/ex/p' + String(p).padStart(3, '0') + '.enc', { cache: 'no-cache' }); if (!r.ok) return null;
    const [iv, ct] = (await r.text()).trim().split('.');
    const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', u8(key), 'AES-GCM', false, ['decrypt']);
    return HW.exc[p] = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(iv) }, k, u8(ct))));
  }
  window.hwExPage = exPage;
  const pageImg = (p, admin) => pageUrls([p], admin).then(([u]) => { if (!u) throw new Error('no image'); const im = new Image(); im.src = u; return im.decode().then(() => im) });
  async function exView(p, lid, X) {
    const me = MEX(), sv = HW.me.wb?.[p], saved = (sv?.items || []).find(x => x.k === 'ex') || {}; let done = !!sv?.done, tm = 0, dirty = false;
    app.innerHTML = `<div style="max-width:860px;margin:0 auto"><div class="card hwbar"><button class="sm" data-go="${lid ? 'hwl' : 'hw'}" data-id="${lid || ''}">←</button>
      <b style="flex:1">Workbook ${esc(X.code || wbLabel(p))}${X.title ? ' · ' + esc(X.title) : ''}</b><span class="note" id="hwSv"></span><button class="pri sm" id="hwCk">${done ? '✅ ' + T('Done', 'Bajarildi') : T('Check ✓', 'Tekshirish ✓')}</button></div>
      <p class="note" style="margin:0 0 6px">${T('Do every exercise, then press “Check”. Every answer must be right (100%).', 'Hamma mashqlarni bajaring va «Tekshirish»ni bosing. Hamma javob toʻgʻri boʻlishi kerak (100%).')}${saved.n ? ` · ${T('Last result', 'Oxirgi natija')}: <b>${saved.s}/${saved.n}</b>` : ''}</p>
      <div id="hwX"></div>
      <div class="row" style="margin:16px 0"><button class="pri big" id="hwCk2" style="flex:1">${T('Check ✓', 'Tekshirish ✓')}</button><button class="big" id="hwPgB">📄 ${T('Book page', 'Kitob beti')}</button></div><div id="hwPgV"></div></div>`;
    const img = p > WB_N ? null : pageImg(p); if (img) img.catch(() => { }); else $('#hwPgB').remove();
    const save = async (s, n, ok) => {
      clearTimeout(tm); dirty = false; ($('#hwSv') || {}).textContent = T('Saving…', 'Saqlanmoqda…');
      const it = [{ k: 'ex', a: R.answers(), s: s ?? saved.s ?? null, n: n ?? saved.n ?? null }];
      try { await hsave('hw_wb_save', { p_sid: me.sid, p_pin: me.pin, p_page: p, p_items: it, p_done: !!ok }); HW.me.wb = HW.me.wb || {}; HW.me.wb[p] = { items: it, done: !!ok }; HW.at = 0; ($('#hwSv') || {}).textContent = '✓ ' + T('Saved', 'Saqlandi'); return true }
      catch (e) { ($('#hwSv') || {}).textContent = '⚠️ ' + errMsg(e); dirty = !e.kept; return e }
    };
    const R = HWX.render($('#hwX'), X, saved, { img, step: matchMedia('(max-width: 700px)').matches, back: lid ? ['hwl', lid] : ['hw', ''], onEnd: () => check(), onChange: () => { dirty = true; if (done) { done = false; ($('#hwCk') || {}).textContent = T('Check ✓', 'Tekshirish ✓') } clearTimeout(tm); tm = setTimeout(() => save(null, null, false), 1500) } });
    const check = async () => {
      const r = R.check(true);
      if (r.empty) { alertBox(T(`${r.empty} answer(s) are missing. Do every exercise completely: until the workbook is complete, the next homework stays locked.`, `${r.empty} ta javob yozilmagan. Hamma mashqlarni toʻliq bajaring: workbook toʻliq bajarilmaguncha keyingi vazifalar ochilmaydi.`)); R.focusProblem(); await save(r.s, r.n, false); return }
      if (!r.ok) { alertBox(T(`Result: ${r.s}/${r.n}. Every answer must be right (100%). Fix the red answers and check again: until it is done correctly, the next homework stays locked.`, `Natija: ${r.s}/${r.n}. Hamma javob toʻgʻri boʻlishi kerak (100%). Qizil javoblarni tuzatib, qayta tekshiring: toʻgʻri bajarilmaguncha keyingi vazifalar ochilmaydi.`)); R.focusProblem(); await save(r.s, r.n, false); return }
      done = true; const sv1 = await save(r.s, r.n, true); if (sv1 !== true) { done = !!sv1.kept; return alertBox(errMsg(sv1)) } /* never say "done" when it was not saved */ ($('#hwCk') || {}).textContent = '✅ ' + T('Done', 'Bajarildi');
      let msg = `✅ ${r.s}/${r.n} — ${T('page done!', 'bet bajarildi!')}`;
      await load(true).catch(() => { }); const L = lid ? lesson(lid) : null; if (L && L.st.wb) msg += ' ' + T('The workbook is done: the next task is open now.', 'Workbook bajarildi: endi keyingi vazifa ochildi.');
      alertBox(msg);
      const nb = (L && goBtn(L)) || `<button class="pri big hwgo" data-go="hw">✅ ${T('Back to homework', 'Uyga vazifaga qaytish')}</button>`;
      R.setEnd && R.setEnd(nb.replace('hwgo', 'hwgo" style="margin:0;flex:1'));
      const r2 = $('#hwCk2'); if (r2) r2.outerHTML = nb.replace('hwgo', 'hwgo hwgo2" style="flex:1;margin:0');
    };
    $('#hwCk').onclick = check; $('#hwCk2').onclick = check;
    if (img) $('#hwPgB').onclick = async () => { const v = $('#hwPgV'); if (v.innerHTML) { v.innerHTML = ''; return } v.innerHTML = '<p class="note">…</p>'; try { const [u] = await pageUrls([p]); const ed = pageEditor(v, u, (HW.wmName || me.name || '') + (me.phone ? ' · ' + me.phone : ''), [], true); await ed.ready } catch (e) { v.innerHTML = esc(errMsg(e)) } };
    window.__hwLeave = () => { window.__hxCleanup && window.__hxCleanup(); return dirty ? save(null, null, false) : Promise.resolve() };
  }
  RV.hwp = async function (arg) {
    const [p0, lid] = String(arg || '').split('_'), p = +p0; if (!(p >= 1 && p <= WB_MAX)) return go('hw');
    const me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    if (!HW.me.group) return go('hw');
    const MY = myPages(); if (!MY.has(p)) { HW.at = 0; await live(load(true).catch(() => { })); if (!myPages().has(p)) { alertBox(T('This page opens when your teacher gives it as homework.', 'Bu bet ustozingiz uni uyga vazifa qilib berganda ochiladi.')); return go('hw') } }
    { const LL = lesson(lid); if (LL && debtOf(LL) && !HW.me.wb?.[p]?.done) return go('hwl', LL.id) }
    const X = await live(exPage(p).catch(() => null));
    if (X) return exView(p, lid, X);
    if (p > WB_N) { app.innerHTML = `<div class="card"><p>${T('This page did not open. Check the internet and try again.', 'Bu bet ochilmadi. Internetni tekshirib, qayta urinib koʻring.')}</p><button class="pri" id="hwRt">↻ ${T('Try again', 'Qayta urinish')}</button> <button data-go="hw">←</button></div>`; $('#hwRt').onclick = () => { HW.exi = null; RV.hwp(arg) }; return }
    const saved = HW.me.wb?.[p] || { items: [], done: false };
    const items = JSON.parse(JSON.stringify(saved.items || [])); let done = !!saved.done, z = 1, tm = 0, dirty = false;
    app.innerHTML = `<div style="max-width:1000px;margin:0 auto"><div class="card hwbar"><button class="sm" data-go="${lid ? 'hwl' : 'hw'}" data-id="${lid || ''}">←</button>
      <b style="flex:1">Workbook ${esc(wbLabel(p))}</b>
      <button class="sm" id="hwPv" ${p <= 1 ? 'disabled' : ''}>‹</button><button class="sm" id="hwNx" ${p >= WB_N ? 'disabled' : ''}>›</button>
      <button class="sm" id="hwZo">−</button><button class="sm" id="hwZi">+</button>
      <span class="note" id="hwSv"></span><button class="pri sm" id="hwDn"></button></div>
      <p class="note" style="margin:0 0 10px">✏️ ${T('Tap the place on the page where the answer goes and type. Tap “Finished” when the whole page is done.', 'Javob yoziladigan joyga bosing va yozing. Butun bet tugagach «Tugatdim»ni bosing.')}</p>
      <div id="hwPg"><div class="card" aria-busy="true"><span class="sk" style="height:60vh"></span></div></div></div>`;
    const go2 = q => go('hwp', q + (lid ? '_' + lid : ''));
    const MP = [...myPages()].sort((a, b) => a - b), pv = MP.filter(x => x < p).pop(), nx = MP.find(x => x > p);
    $('#hwPv').disabled = !pv; $('#hwNx').disabled = !nx; $('#hwPv').onclick = () => pv && go2(pv); $('#hwNx').onclick = () => nx && go2(nx);
    const btn = () => { if (!$('#hwDn')) return; $('#hwDn').textContent = done ? '✅ ' + T('Finished', 'Tugatildi') : T('Finished ✓', 'Tugatdim ✓'); $('#hwDn').classList.toggle('pri', !done) }; btn();
    const save = async () => {
      clearTimeout(tm); if (!dirty) return; dirty = false; ($('#hwSv') || {}).textContent = T('Saving…', 'Saqlanmoqda…');
      const clean = items.filter(i => (i.t || '').trim()).map(i => ({ x: i.x, y: i.y, t: i.t.trim().slice(0, 200) }));
      if (!clean.length) done = false;
      try { await hsave('hw_wb_save', { p_sid: me.sid, p_pin: me.pin, p_page: p, p_items: clean, p_done: done }); HW.me.wb = HW.me.wb || {}; HW.me.wb[p] = { items: clean, done }; HW.at = 0; ($('#hwSv') || {}).textContent = '✓ ' + T('Saved', 'Saqlandi') }
      catch (e) { ($('#hwSv') || {}).textContent = '⚠️ ' + errMsg(e); dirty = true }
      btn();
    };
    const changed = () => { dirty = true; ($('#hwSv') || {}).textContent = ''; clearTimeout(tm); tm = setTimeout(save, 1200) };
    $('#hwDn').onclick = async () => { if (!done && !items.some(i => (i.t || '').trim())) return alertBox(T('Type your answers on the page first.', 'Avval javoblarni betga yozing.')); done = !done; dirty = true; await save(); if (done && lid) { await load(true).catch(() => { }); const L = lesson(lid); if (L && L.st.wb) alertBox('✅ ' + T('Workbook done! The other tasks are open now.', 'Workbook bajarildi! Endi qolgan vazifalar ochildi.')) } };
    let ed;
    try { const [u] = await pageUrls([p]); if (!u) throw new Error(T('This page is not uploaded yet.', 'Bu bet hali yuklanmagan.')); ed = pageEditor($('#hwPg'), u, (HW.wmName || me.name || '') + (me.phone ? ' · ' + me.phone : ''), items, false, changed); await ed.ready }
    catch (e) { ($('#hwPg') || {}).innerHTML = `<div class="card"><p>${esc(errMsg(e))}</p></div>`; return }
    $('#hwZi').onclick = () => { z = Math.min(2.5, z + .5); ed.zoom(z) }; $('#hwZo').onclick = () => { z = Math.max(1, z - .5); ed.zoom(z) };
    window.__hwLeave = save;
  };
  RV.hwb = () => go('hw'); // the whole book is closed: pages open only as homework


  /* ---------- vocabulary test: 5 s a word, a mistake starts again ---------- */
  RV.hwv = async function (arg) {
    const [id, k] = String(arg || '').split('_'); const me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L || !(k in L.st)) return go('hw'); if (!okUpTo(L, k)) return go('hwl', id);
    const V = await live(vocab()), D = L.d || {};
    const words = (k === 'vt' ? V[D.vt] || [] : (D.vocab || [])).filter(w => w && w[0] && w[1]);
    if (words.length < 4) { app.innerHTML = `<div class="card"><p>${T('No words yet.', 'Soʻzlar hali kiritilmagan.')}</p><button data-go="hwl" data-id="${id}">←</button></div>`; return }
    const pool = [...new Set([...words.map(w => w[1]), ...Object.entries(V).filter(([u]) => vtL(u) === vtL(k === 'vt' ? D.vt : vtOf(HW.me.group?.level))).flatMap(([, x]) => x).map(w => w[1])])];
    const title = k === 'vt' ? 'Vocabulary test · Unit ' + esc(vtU(D.vt)) : tName(L, k);
    const best = store.get('hwvbest', {}), bk = L.id + '_' + k;
    /* Unit vocabulary test, step 2 (Islamov 2026-12-19): fill the gap in 10 sentences with the unit's words, 80%+ */
    const G = k === 'vt' ? ((await live(vocgap(D.vt)))[D.vt] || []).filter(x => x && x[0] && x[1] && x[0].includes('___')) : [], GN = Math.min(10, G.length), GOK = Math.ceil(GN * .8);
    const f5k = 'hwvt5_' + bk, step2 = GN >= 5;
    /* a wrong option must not share a meaning with the right one ("shahar" / "shahar, kent") */
    const sens = s => s.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;]/).map(x => x.trim()).filter(Boolean), near = (a, b) => { const B = sens(b); return a.toLowerCase() === b.toLowerCase() || sens(a).some(x => B.includes(x)) };
    let order, i, timer, raf, t0, busy;
    const intro = () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      if (step2 && !L.st[k] && store.get(f5k, 0)) return gapIntro();
      app.innerHTML = `<div class="hwq card"><button class="sm" data-go="hwl" data-id="${id}" style="float:left">←</button><h1 style="clear:both">${title}</h1>
        <p style="font-size:18px">${T(`${words.length} words. A word appears on the screen: pick the right meaning from a, b, c, d within <b>5 seconds</b>.`, `${words.length} ta soʻz. Ekranda soʻz chiqadi: <b>5 soniya</b> ichida a, b, c, d dan toʻgʻri maʼnosini tanlang.`)}</p>
        <p class="note">${T('One mistake or a missed word, and the test starts again from the beginning.', 'Bitta xato yoki vaqt tugasa — test boshidan boshlanadi.')}${best[bk] ? ' ' + T('Your best', 'Eng yaxshi natijangiz') + `: ${best[bk]}/${words.length}` : ''}${L.st[k] ? ' ✅ ' + T('Passed', 'Topshirilgan') : ''}</p>
        ${step2 ? `<p class="note">${T(`Then step 2: fill the gaps in ${GN} sentences with the unit's words (${GOK}/${GN} to pass).`, `Keyin 2-qadam: ${GN} ta gapdagi boʻshliqni unitning soʻzlari bilan toʻldirasiz (oʻtish uchun ${GOK}/${GN}).`)}</p>` : ''}
        <button class="pri big" id="hwGo" style="width:100%">▶ ${T('Start', 'Boshlash')}</button>${step2 && L.st[k] ? `<button class="big" id="hwG2" style="width:100%;margin-top:10px">✍️ ${T('Practise the gap-fill again', 'Gap toʻldirishni yana mashq qilish')}</button>` : ''}</div>`;
      $('#hwGo').onclick = start; const g2 = $('#hwG2'); if (g2) g2.onclick = gap;
    };
    const start = () => { order = shuffle(words); i = 0; q() };
    const q = () => {
      busy = false; const w = order[i], wrong = shuffle(pool.filter(x => !near(x, w[1]))).slice(0, 3), ops = shuffle([w[1], ...wrong]);
      app.innerHTML = `<div class="hwq card"><div class="row" style="justify-content:space-between"><span class="pill">${i + 1} / ${order.length}</span><button class="sm" id="hwX">✕</button></div>
        <div class="w" lang="en">${esc(w[0])}</div><div class="tm"><i id="hwTm"></i></div>
        <div class="op">${ops.map((o, j) => `<button data-o="${esc(o)}"><b>${'abcd'[j]}</b><span>${esc(o)}</span></button>`).join('')}</div></div>`;
      $('#hwX').onclick = intro;
      app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => pick(b));
      t0 = performance.now(); const bar = $('#hwTm');
      const step = () => { const f = 1 - (performance.now() - t0) / 5000; if (!bar.isConnected) return; bar.style.width = Math.max(0, f * 100) + '%'; if (f <= 0) return pick(null); raf = requestAnimationFrame(step) }; raf = requestAnimationFrame(step);
    };
    const pick = b => {
      if (busy) return; busy = true; cancelAnimationFrame(raf);
      const w = order[i], ok = b && b.dataset.o === w[1];
      app.querySelectorAll('[data-o]').forEach(x => { x.disabled = true; if (x.dataset.o === w[1]) x.classList.add('ok') }); if (b && !ok) b.classList.add('bad');
      if (ok) { i++; if (i > (best[bk] || 0)) { best[bk] = i; store.set('hwvbest', best) } if (i >= order.length) return pass(); timer = setTimeout(q, 350); return }
      app.querySelector('.hwq').insertAdjacentHTML('beforeend', `<p style="font-size:18px;color:var(--red);font-weight:800;margin-top:14px">${b ? '❌ ' + T('Wrong!', 'Xato!') : '⏱ ' + T('Time is up!', 'Vaqt tugadi!')} ${T('Starting again…', 'Boshidan boshlanadi…')}</p>`);
      timer = setTimeout(start, 2200);
    };
    const nrm = t => String(t || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[!?.…,;:]+$/g, '').replace(/-/g, ' ').replace(/\bi'm\b/g, 'i am').replace(/ise\b/g, 'ize').replace(/\b(a|an|the)\s+/g, '').replace(/\s+/g, ' ').trim();
    const gapIntro = () => {
      app.innerHTML = `<div class="hwq card"><button class="sm" data-go="hwl" data-id="${id}" style="float:left">←</button><h1 style="clear:both">${title}</h1>
        <p style="font-size:18px">✅ ${T('Step 1 is done: all words right.', '1-qadam bajarildi: hamma soʻz toʻgʻri.')}</p>
        <p style="font-size:18px">${T(`Step 2: fill the gap in ${GN} sentences with a word from this unit. The first letter is shown. You need ${GOK}/${GN}.`, `2-qadam: ${GN} ta gapdagi boʻshliqqa shu unitdagi soʻzni yozing. Birinchi harfi koʻrsatilgan. ${GOK}/${GN} kerak.`)}</p>
        <button class="pri big" id="hwG" style="width:100%">▶ ${T('Start step 2', '2-qadamni boshlash')}</button></div>`;
      $('#hwG').onclick = gap;
    };
    const gap = () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      const S = shuffle(G).slice(0, GN);
      app.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto;text-align:left"><div class="row" style="justify-content:space-between"><b>✍️ ${T('Fill the gap', 'Boʻshliqni toʻldiring')}</b><button class="sm" id="hwX">✕</button></div>
        <p class="note" style="margin:6px 0 4px">${T(`Write the missing word from Unit ${esc(vtU(D.vt))}. ${GOK}/${GN} to pass.`, `${esc(vtU(D.vt))}-unitdan tushib qolgan soʻzni yozing. Oʻtish uchun ${GOK}/${GN}.`)}</p>
        ${S.map((x, j) => { const [a, b] = x[0].split('___'); return `<div style="padding:12px 0;border-top:1px solid var(--line);font-size:17px;line-height:1.9" lang="en"><b>${j + 1}.</b> ${esc(a)}<input data-g="${j}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(x[1][0])}…" style="width:${Math.max(7, x[1].length + 2)}ch;max-width:100%;font-size:17px;padding:4px 8px;margin:0 4px">${esc(b)}<span data-gr="${j}"></span></div>` }).join('')}
        <p id="hwGR" style="font-size:18px;font-weight:800"></p><button class="pri big" id="hwGC" style="width:100%">✅ ${T('Check', 'Tekshirish')}</button></div>`;
      $('#hwX').onclick = intro;
      $('#hwGC').onclick = async () => {
        let ok = 0;
        S.forEach((x, j) => { const inp = app.querySelector(`[data-g="${j}"]`), g = nrm(inp.value) === nrm(x[1]); if (g) ok++; inp.disabled = true; inp.style.borderColor = g ? 'var(--a2)' : 'var(--red)'; app.querySelector(`[data-gr="${j}"]`).innerHTML = g ? ' ✅' : ` ❌ <b style="color:var(--a2)">${esc(x[1])}</b>` });
        const b = $('#hwGC'), r = $('#hwGR');
        if (ok < GOK) { r.innerHTML = `<span style="color:var(--red)">${ok}/${GN}. ${T(`You need ${GOK}. Look at the right answers and try new sentences.`, `${GOK} ta kerak. Toʻgʻri javoblarni koʻrib, yangi gaplar bilan qayta urinib koʻring.`)}</span>`; b.textContent = '↺ ' + T('Try again', 'Qayta urinish'); b.onclick = gap; return }
        r.textContent = `🎉 ${ok}/${GN}`; b.remove(); save(ok);
      };
    };
    const save = async gs => {
      app.insertAdjacentHTML('beforeend', `<div class="hwq card" style="margin-top:12px"><p class="note" id="hwPs">${T('Saving…', 'Saqlanmoqda…')}</p><button class="pri big" data-go="hwl" data-id="${id}">← ${T('Back to the lesson', 'Darsga qaytish')}</button></div>`);
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: k, p_d: Object.assign({ ok: true, n: words.length }, gs != null ? { g: gs, gn: GN } : {}) }); HW.at = 0; store.set(f5k, 0); ($('#hwPs') || {}).textContent = '✅ ' + T('Homework done.', 'Vazifa bajarildi.') }
      catch (e) { ($('#hwPs') || {}).textContent = '⚠️ ' + errMsg(e) }
    };
    const pass = async () => {
      if (step2 && !L.st[k]) { store.set(f5k, 1); return gapIntro() }
      app.innerHTML = `<div class="hwq card"><div style="font-size:64px">🎉</div><h1>${T('All words right!', 'Hamma soʻz toʻgʻri!')}</h1><p class="note" id="hwPs">${T('Saving…', 'Saqlanmoqda…')}</p><button class="pri big" data-go="hwl" data-id="${id}">← ${T('Back to the lesson', 'Darsga qaytish')}</button></div>`;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: k, p_d: { ok: true, n: words.length } }); HW.at = 0; ($('#hwPs') || {}).textContent = '✅ ' + T('Homework done.', 'Vazifa bajarildi.') }
      catch (e) { ($('#hwPs') || {}).textContent = '⚠️ ' + errMsg(e) }
    };
    intro();
  };

  /* ---------- speaking: record an answer ---------- */
  /* Speaking: one recording per question (Part 1) + one for the cue card (Part 2); a "Sample" button under each */
  /* Telegram on some phones gives no microphone to mini apps: offer the same page in the phone's browser */
  const aEl0 = i => app.querySelector(`[data-a="${i}"]`);
  function micHelp(box) {
    const tg = document.body.classList.contains('tg');
    const msg = tg ? T('Telegram did not give the microphone. Allow it in the phone settings (Telegram → Microphone), or open this page in the browser, log in with the same phone number and record there.', 'Telegram mikrofonga ruxsat bermadi. Telefon sozlamalarida Telegram → Mikrofon ruxsatini yoqing yoki shu sahifani brauzerda oching, oʻsha telefon raqam bilan kiring va oʻsha yerda yozing.')
      : T('Allow the microphone (the 🔒 or ⓘ sign next to the address) and try again.', 'Mikrofonga ruxsat bering (manzil yonidagi 🔒 yoki ⓘ belgisi) va qayta urinib koʻring.');
    if (!box) return alertBox(msg);
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    box.innerHTML = `<p class="note" style="color:var(--red);margin:0 0 8px">${msg}</p>${tg ? `<button class="pri" data-hwob>🌐 ${T('Open in the browser', 'Brauzerda ochish')}</button>` : ''}`;
    const b = box.querySelector('[data-hwob]'); if (b) b.onclick = () => { if (window.prepOpenSite) return prepOpenSite('hw', 'tgout'); const u = location.href.split('#')[0] + '#hw'; try { window.Telegram?.WebApp?.openLink ? Telegram.WebApp.openLink(u) : window.open(u, '_blank') } catch (e) { window.open(u, '_blank') } };
  }
  window.hwMicHelp = micHelp;
  RV.hws = async function (id) {
    const me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L || !('sp' in L.st)) return go('hw'); if (!okUpTo(L, 'sp')) return go('hwl', id);
    const S = L.d.sp, prev = L.done?.sp, NW = +S.nw || 3; /* S.sec / S.nw / S.lv: Beginner and Elementary answers are shorter (group-bot reads them too) */
    const PX = !!L.d.px, secOf = q => { const m = /\((\d{2,3})\s*s/i.exec(q); return m ? +m[1] : 30 };
    /* Practice lessons use the real exam timing: Part 1 — 5 s to think, 30/45 s to talk; Part 2 / 3 — 1 min to prepare, 2 min to talk */
    const Q = [...(S.qs || []).map((q, i) => ({ q, ma: (S.ma || [])[i] || '', min: 8, max: PX ? secOf(q) : 120, prep: PX ? 5 : 0, p: 1 })), ...(S.cue ? [{ q: S.cue, ma: S.cm || '', min: 45, max: PX ? 120 : 240, prep: PX ? 60 : 0, p: 2 }] : [])];
    if (!Q.length) Q.push({ q: S.topic, ma: '', min: 30, max: 240, p: 0 });
    const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), wcn = t => (String(t || '').match(/[A-Za-z0-9'’-]+/g) || []).length;
    /* Islamov 2026-12-19: no sample before answering. Every question: 1) answer, 30 s+, checked on a 0–5 scale, 3.5+ to pass;
       2) the sample opens: read it aloud; 3) answer again using 3+ new things from the sample. Server check: group-bot {spx}. */
    const SK = 'hwsp_' + L.id, P = Object.assign({}, store.get(SK, {})), FAIL = {};
    Q.forEach((x, i) => { if (!P[i] || P[i].q !== x.q) P[i] = { q: x.q, s: 1 } });
    const save = () => store.set(SK, P);
    const minOf = (x, st) => st === 2 ? Math.max(8, Math.round(wcn(x.ma) / 3.2)) : Math.min(+S.sec ? S.sec * (x.p === 2 ? 2 : 1) : Math.max(30, x.min), x.max - 1);
    const maxOf = (x, st) => st === 2 ? 300 : x.max;
    const STL = (x, st) => st === 1 ? T(`Step 1 of ${x.ma ? 3 : 1}: answer without help. Talk for at least ${minOf(x, 1)} seconds. You need 3.5 of 5.`, `${x.ma ? 3 : 1} qadamdan 1-qadam: yordamsiz javob bering. Kamida ${minOf(x, 1)} soniya gapiring. 5 balldan 3,5 kerak.`)
      : st === 2 ? T('Step 2 of 3: the sample is open. Read it aloud from start to end.', '3 qadamdan 2-qadam: namuna ochildi. Uni boshidan oxirigacha ovoz chiqarib oʻqing.')
        : T(`Step 3 of 3: answer the same question again in your own words. Use at least ${NW} new things from the sample (words, phrases, ideas). Do not read it. At least ${minOf(x, 3)} seconds.`, `3 qadamdan 3-qadam: shu savolga yana oʻz soʻzlaringiz bilan javob bering. Namunadan kamida ${NW} ta yangi narsa ishlating (soʻz, ibora, fikr). Namunani oʻqimang. Kamida ${minOf(x, 3)} soniya.`);
    app.innerHTML = `<div class="${PX ? 'hwpxv' : ''}" style="max-width:720px;margin:0 auto">${PX ? pxTop('hwl', id) + `<div class="hwpdfs" style="margin:0 0 8px">${pdfBtn(L, 'sp')}</div>` : `<button class="sm" data-go="hwl" data-id="${id}">←</button>`}<h1 style="margin:12px 0 4px">🎤 Speaking</h1>
      <div class="card"><h2 style="margin:0 0 6px">${esc(S.topic)}</h2><p class="note" style="margin:0">${T(`Answer each question first by yourself (at least ${+S.sec || 30} seconds, 3.5 of 5 to pass). Then the sample opens: read it aloud and answer again using at least ${NW} new things from it.`, `Har bir savolga avval oʻzingiz javob bering (kamida ${+S.sec || 30} soniya, 5 balldan 3,5 kerak). Keyin namuna ochiladi: uni ovoz chiqarib oʻqing va undan kamida ${NW} ta yangi narsa ishlatib, yana javob bering.`)}${PX ? ' ' + T('Press “Record”, get ready while the clock counts down, then talk.', '«Yozish»ni bosing, taymer sanab turganda tayyorlaning, keyin gapiring.') : ''}</p>${S.note ? `<p class="note">${esc(S.note)}</p>` : ''}
      ${prev ? `<p class="note" style="margin-bottom:0">✅ ${T('Already handed in. You can do it again.', 'Topshirilgan. Xohlasangiz qayta bajarishingiz mumkin.')}</p>` : ''}</div>
      ${Q.map((x, i) => `${x.p === 2 ? `<h3 style="margin:18px 0 6px">${esc(S.cl || 'Part 2 · Cue card')}</h3>` : x.p === 1 && i === 0 && S.cue ? '<h3 style="margin:18px 0 6px">Part 1</h3>' : ''}<div class="card hwq" data-q="${i}" style="margin-top:10px;text-align:left">
        <p style="margin:0 0 10px;font-weight:700;white-space:pre-wrap;${x.p === 2 ? 'padding:12px 14px;border:2px dashed var(--line);border-radius:12px' : ''}">${x.p === 1 ? (i + 1) + '. ' : ''}${esc(x.q)}</p>${((S.im || [])[i] || []).length ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin:0 0 10px">${S.im[i].filter(u => /^hw\/px\/img\/[\w.-]+$/.test(u)).map(u => `<img src="${esc(u)}" alt="" loading="lazy" style="flex:1 1 140px;max-width:100%;border-radius:10px;object-fit:cover">`).join('')}</div>` : ''}
        <div data-body="${i}"></div></div>`).join('')}
      <div class="card" style="margin-top:14px;text-align:center"><p class="note" id="hwN" style="margin-top:0"></p><button class="pri big${PX ? ' hwstick' : ''}" id="hwU" style="width:100%" disabled>📤 ${T('Hand in', 'Topshirish')}</button></div></div>`;
    bindPdf();
    const done = i => P[i].s >= 4;
    const cnt = () => { const n = Q.filter((_, i) => done(i)).length; $('#hwN').textContent = T(`${n} of ${Q.length} questions done`, `${Q.length} ta savoldan ${n} tasi bajarildi`); $('#hwU').disabled = n < Q.length };
    const card = i => {
      const x = Q[i], p = P[i], el = app.querySelector(`[data-body="${i}"]`); if (!el) return;
      const stars = p.b1 != null ? `<span class="pill">1: ${p.b1}/5</span>` : '';
      el.innerHTML = `${done(i) ? `<p style="margin:0;font-weight:700;color:var(--a2)">✅ ${T('Done', 'Bajarildi')} ${stars}${p.nw ? ` <span class="pill">+${p.nw} ${T('new', 'yangi')}</span>` : ''}</p><button class="sm" data-redo="${i}" style="margin-top:8px">↺ ${T('Do it again', 'Qayta bajarish')}</button>`
        : `<p class="note" style="margin:0 0 8px;font-weight:600">${STL(x, p.s)}</p>${p.s >= 2 && x.ma ? `<p style="white-space:pre-wrap;background:var(--soft);border-radius:12px;padding:10px 12px;margin:0 0 10px" lang="en">${esc(x.ma)}</p>` : ''}${stars ? `<p style="margin:0 0 8px">${stars}</p>` : ''}
        <div class="row" style="align-items:center;flex-wrap:wrap"><button class="pri" data-r="${i}">⏺ ${p.s === 2 ? T('Record reading', 'Oʻqishni yozish') : T('Record', 'Yozish')}</button><span class="hwrec" data-t="${i}" style="font-size:18px;margin:0 8px">${PX && p.s !== 2 ? (x.prep >= 60 ? '1:00 + ' : '') + fmt(x.max) : '0:00'}</span></div>`}
        <div data-a="${i}" style="margin-top:8px"></div>`;
      const rb = el.querySelector('[data-r]'); if (rb) rb.onclick = () => rec(i, rb);
      const rd = el.querySelector('[data-redo]'); if (rd) rd.onclick = () => { P[i] = { q: x.q, s: 1 }; save(); card(i); cnt() };
    };
    const show = (i, html) => { const a = app.querySelector(`[data-a="${i}"]`); if (a) a.innerHTML = html };
    /* send one recording to the checker; if the checker is not set up yet or keeps failing, accept by length only (nc) */
    const check = async (i, blob, sec) => {
      const x = Q[i], p = P[i], st = p.s;
      show(i, `<p class="note" style="margin:0">⏳ ${T('Checking your answer…', 'Javobingiz tekshirilmoqda…')}</p>`);
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob) });
      let r;
      try { r = HW.pv ? { ok: true, band: 5, cov: 100, new: ['…', '…', '…'], path: 'preview/0-00000000.webm' } : await fnCall({ spx: { sid: me.sid, pin: me.pin, lesson: L.id, q: i, stage: st, t1: st === 3 ? (p.t1 || '') : '', mime: blob.type, b64 } }) }
      catch (e) {
        const fk = i + '_' + st; FAIL[fk] = (FAIL[fk] || 0) + 1;
        if (/wrong pin|not in a group/.test(e.message)) return show(i, `<p class="note" style="color:var(--red);margin:0">⚠️ ${esc(errMsg(e))}</p>`);
        /* 2026-12-20: the checker failing must never block the student: accept by length now, the teacher sees "not checked" */
        try { r = { ok: true, nc: true, path: st === 2 ? null : (await hfn({ up: { sid: me.sid, pin: me.pin, lesson: L.id, mime: blob.type, b64 } })).path } }
        catch (e2) { return show(i, `<p class="note" style="color:var(--red);margin:0">⚠️ ${esc(errMsg(e2))}</p>`) }
      }
      if (r.nc) p.nc = true;
      if (!r.ok) {
        const why = st === 1 ? `${T('Score', 'Ball')}: <b>${+r.band || 0}/5</b> · ${T('3.5 needed', '3,5 kerak')}${+r.words < (+S.sec ? Math.round(S.sec * .8) : x.p === 2 ? 60 : 35) ? ' · ' + T('too few words: talk more', 'soʻz juda kam: koʻproq gapiring') : ''}`
          : st === 2 ? `${T('You read', 'Oʻqildi')}: <b>${+r.cov || 0}%</b> · ${T('70% needed. Read the whole sample aloud.', '70% kerak. Namunani toʻliq ovoz chiqarib oʻqing.')}`
            : r.copy ? T('You read the sample. Answer in your own words and add only a few new things from it.', 'Siz namunani oʻqib berdingiz. Oʻz soʻzlaringiz bilan javob bering, undan faqat bir nechta yangi narsa qoʻshing.')
              : `${T('New things from the sample', 'Namunadan yangi narsalar')}: <b>${(r.new || []).length}</b> · ${T(`at least ${NW} needed`, `kamida ${NW} ta kerak`)}${(r.new || []).length ? ' (' + r.new.map(esc).join(', ') + ')' : ''}`;
        return show(i, `<p style="margin:0;color:var(--red)">❌ ${why}</p>${r.uz ? `<p class="note" style="margin:6px 0 0">💬 ${esc(r.uz)}</p>` : ''}<p class="note" style="margin:6px 0 0">${T('Record again.', 'Qayta yozing.')}</p>`);
      }
      if (st === 1) Object.assign(p, { t1: r.tr || '', b1: r.band, p1: r.path, sec1: Math.round(sec), s: x.ma ? 2 : 4 });
      else if (st === 2) p.s = 3;
      else Object.assign(p, { p3: r.path, nw: (r.new || []).length, b3: r.band, sec3: Math.round(sec), s: 4 });
      save(); card(i); cnt();
      if (r.nc) show(i, `<p class="note" style="margin:0">✅ ${T('Accepted. The automatic check is not available right now, so your teacher will listen to it.', 'Qabul qilindi. Avtomatik tekshiruv hozir ishlamayapti, javobingizni ustoz eshitadi.')}</p>`);
      else if (st !== 2 && r.uz) show(i, `<p class="note" style="margin:0">${r.nc ? '' : `✅ ${st === 1 ? (+r.band || 0) + '/5' : '+' + (r.new || []).length + ' ' + T('new', 'yangi')} · `}💬 ${esc(r.uz)}</p>`);
      if (done(i)) { const nx = Q.findIndex((_, k) => !done(k)); if (nx >= 0) app.querySelector(`[data-q="${nx}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' }) }
    };
    let cur = null; // the recording in progress
    const stop = () => { if (cur && cur.rec.state !== 'inactive') cur.rec.stop() };
    window.__hwLeave = () => { if (cur && cur.cancel) cur.cancel(); else stop(); return Promise.resolve() };
    const rec = async (i, btn) => {
      const x = Q[i], st = P[i].s, mn = minOf(x, st), mx = maxOf(x, st), prep = PX && st !== 2 ? x.prep : 0;
      if (cur) { const was = cur.i; if (was !== i && cur.cancel) cur.cancel(); else stop(); if (was === i) return }
      if (!window.MediaRecorder || !navigator.mediaDevices) return micHelp(aEl0(i));
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch (e) { return micHelp(aEl0(i)) }
      const mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
      /* Safari can throw here or in start() when another app holds the microphone */
      let mr; try { mr = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 24000 }, mt ? { mimeType: mt } : {})) } catch (e) { stream.getTracks().forEach(t => t.stop()); return micHelp(aEl0(i)) }
      const chunks = [], tEl = app.querySelector(`[data-t="${i}"]`), aEl = app.querySelector(`[data-a="${i}"]`);
      if (prep) { /* exam timer: think / prepare first; a tap on the button starts talking at once */
        let go2, off = false; const p0 = Date.now(); cur = { i, rec: { state: 'prep', stop: () => go2() }, cancel: () => { off = true; go2() } };
        btn.textContent = '▶ ' + T('Start talking now', 'Hozir boshlash');
        await new Promise(res => { go2 = () => { clearInterval(pv); res() }; const pv = setInterval(() => { const l = prep - (Date.now() - p0) / 1000; tEl.innerHTML = `<span class="hwcd">${T('Get ready', 'Tayyorlaning')}: ${fmt(Math.max(0, Math.ceil(l)))}</span>`; if (l <= 0) go2() }, 200) });
        if (off || !app.contains(btn)) { stream.getTracks().forEach(t => t.stop()); if (cur && cur.i === i) cur = null; btn.textContent = '⏺ ' + T('Record', 'Yozish'); tEl.textContent = fmt(x.max); return }
        window.prepTap && prepTap('tick');
      }
      aEl.innerHTML = '';
      const t0 = Date.now();
      cur = { i, rec: mr }; btn.textContent = '⏹ ' + T('Stop', 'Toʻxtatish'); btn.classList.add('rec');
      const iv = setInterval(() => { const s = (Date.now() - t0) / 1000; tEl.textContent = prep ? '🔴 ' + fmt(Math.max(0, Math.ceil(mx - s))) : fmt(s) + (s < mn ? ' / ' + fmt(mn) : ' ✓'); if (s >= mx) stop() }, 250);
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        clearInterval(iv); stream.getTracks().forEach(t => t.stop()); if (cur && cur.rec === mr) cur = null; btn.classList.remove('rec');
        const sec = (Date.now() - t0) / 1000, blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] });
        btn.textContent = '⏺ ' + T('Record again', 'Qayta yozish');
        if (sec < mn - 0.5) { aEl.innerHTML = `<p class="note" style="color:var(--red);margin:0">${T(`Too short: talk for at least ${mn} seconds.`, `Juda qisqa: kamida ${mn} soniya gapiring.`)}</p>`; return }
        btn.disabled = true; check(i, blob, sec).finally(() => { if (btn.isConnected) btn.disabled = false });
      };
      mr.onerror = () => { try { if (mr.state !== 'inactive') mr.stop() } catch (e) { } };
      try { mr.start(1000) } catch (e) { clearInterval(iv); stream.getTracks().forEach(t => t.stop()); cur = null; btn.classList.remove('rec'); btn.textContent = '⏺ ' + T('Record', 'Yozish'); return micHelp(aEl) }
    };
    Q.forEach((_, i) => card(i)); cnt();
    $('#hwU').onclick = async () => {
      const u = $('#hwU'); if (Q.some((_, i) => !done(i))) return; u.disabled = true;
      try {
        const fin = Q.map((_, i) => P[i].p3 || P[i].p1).filter(Boolean);
        const p_d = { paths: fin, path: fin[0], p1: Q.map((_, i) => P[i].p1 || null), b: Q.map((_, i) => P[i].b1 ?? null), nw: Q.map((_, i) => P[i].nw ?? null), cue: !!S.cue, sec: Q.reduce((s, _, i) => s + (P[i].sec1 || 0) + (P[i].sec3 || 0), 0), v: 2 };
        if (Q.some((_, i) => P[i].nc)) p_d.nc = true;
        await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: 'sp', p_d });
        store.set(SK, {}); HW.at = 0; alertBox('✅ ' + T('Speaking handed in!', 'Speaking topshirildi!')); go('hwl', id);
      } catch (e) { u.disabled = false; u.textContent = '📤 ' + T('Try again', 'Qayta urinish'); alertBox(errMsg(e)) }
    };
  };

  /* ---------- script: write your own ---------- */
  RV.hwsc = async function (id) {
    const me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L || !('sc' in L.st)) return go('hw'); if (!okUpTo(L, 'sc')) return go('hwl', id);
    if (L.d.sct) return dict(L, id, me);
    const D = L.d, prev = L.done?.sc?.text || store.get('hwsc_' + L.id, ''), MIN = +D.scw || SC_MIN, AIM = +D.scw || SC_AIM, WR = !!D.scw;
    const wc = s => (s.trim().match(/\S+/g) || []).length;
    app.innerHTML = `<div style="max-width:760px;margin:0 auto"><button class="sm" data-go="hwl" data-id="${id}">←</button><h1 style="margin:12px 0 4px">✍️ ${WR ? 'Writing' : 'Script'}</h1>
      <div class="card"><p style="margin-top:0"><b>${esc(D.sc || T('Write your own script for the speaking topic:', 'Speaking mavzusi boʻyicha oʻz scriptingizni yozing:'))}</b></p>${D.sp?.topic && !WR ? `<p>🎤 ${esc(D.sp.topic)}</p>${D.sp.cue ? `<p style="padding:12px 14px;border:2px dashed var(--line);border-radius:12px">${esc(D.sp.cue)}</p>` : (D.sp.qs || []).length ? `<ol>${D.sp.qs.map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : ''}` : ''}
      <textarea id="hwS" rows="12" style="width:100%;font-size:17px;line-height:1.6" placeholder="${T('Write here in English…', 'Shu yerga ingliz tilida yozing…')}">${esc(prev)}</textarea>
      <div class="row" style="justify-content:space-between;margin-top:8px"><span class="note" id="hwW"></span><button class="pri" id="hwSS">📤 ${T('Hand in', 'Topshirish')}</button></div></div>
      ${L.done?.sc && D.scm ? `<div class="card"><h3 style="margin-top:0">📄 ${WR ? T('Model answer', 'Namuna javob') : T('Model script', 'Namuna script')}</h3><p style="white-space:pre-wrap">${esc(D.scm)}</p></div>` : ''}</div>`;
    const upd = () => { const n = wc($('#hwS').value); $('#hwW').textContent = n + ' ' + T('words', 'soʻz') + (WR ? '' : ` / ~${AIM}`) + (n < MIN ? ' · ' + T(`at least ${MIN}`, `kamida ${MIN}`) : ' ✓'); store.set('hwsc_' + L.id, $('#hwS').value) };
    $('#hwS').oninput = upd; upd();
    $('#hwSS').onclick = async () => {
      const t = $('#hwS').value.trim(); if (wc(t) < MIN) return alertBox(WR ? T(`Write at least ${MIN} words. Now: ${wc(t)}.`, `Kamida ${MIN} soʻz yozing. Hozir: ${wc(t)}.`) : T(`Write about ${AIM} words (at least ${MIN}). Now: ${wc(t)}.`, `Taxminan ${AIM} soʻz yozing (kamida ${MIN}). Hozir: ${wc(t)}.`));
      $('#hwSS').disabled = true;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: 'sc', p_d: { text: t.slice(0, 6000) } }); HW.at = 0; alertBox('✅ ' + (WR ? T('Writing handed in! The model answer is below.', 'Writing topshirildi! Namuna javob pastda.') : T('Script handed in! The next task is open.', 'Script topshirildi! Keyingi vazifa ochildi.'))); await load(true).catch(() => { }); WR && D.scm ? RV.hwsc(id) : go('hw') }
      catch (e) { ($('#hwSS') || {}).disabled = false; alertBox(errMsg(e)) }
    };
  };

  /* ---------- script = dictation (Pre-Intermediate, 2026-12-15): listen ~2 min, type it, 80 %+ ---------- */
  const CTR = { "can't": 'can not', cannot: 'can not', "won't": 'will not', "shan't": 'shall not', "let's": 'let us', "it's": 'it is', "that's": 'that is', "there's": 'there is', "what's": 'what is', "he's": 'he is', "she's": 'she is', "here's": 'here is', "who's": 'who is' };
  const dTok = t => String(t || '').toLowerCase().replace(/[’‘`]/g, "'").split(/[^a-z0-9']+/).filter(Boolean).flatMap(w => {
    w = w.replace(/^'+|'+$/g, ''); if (!w) return [];
    if (CTR[w]) return CTR[w].split(' ');
    const m = /^(.+?)(n't|'re|'ve|'ll|'m|'d|'s)$/.exec(w); if (!m) return [w.replace(/'/g, '')];
    const X = { "n't": 'not', "'re": 'are', "'ve": 'have', "'ll": 'will', "'m": 'am', "'d": 'would', "'s": '' }[m[2]];
    return X ? [m[1], X] : [m[1]] });
  function dScore(ref, txt) {
    const a = dTok(ref), b = dTok(txt); if (!a.length || !b.length) return 0;
    let p = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) { const c = [0]; for (let j = 1; j <= b.length; j++) c[j] = a[i - 1] === b[j - 1] ? p[j - 1] + 1 : Math.max(p[j], c[j - 1]); p = c }
    return Math.round(100 * p[b.length] / Math.max(a.length, b.length));
  }
  window.__hwDScore = dScore;
  function dict(L, id, me) {
    const D = L.d, dn = L.done?.sc, prev = dn?.text || store.get('hwdt_' + L.id, '');
    app.innerHTML = `<div style="max-width:760px;margin:0 auto"><button class="sm" data-go="hwl" data-id="${id}">←</button><h1 style="margin:12px 0 4px">🎧 Script · ${T('Dictation', 'Eshitib yozish')}</h1>
      <div class="card"><p style="margin-top:0"><b>${T(`Listen to the recording (about ${scLen(D)[0]}) and type exactly what you hear. You can pause and listen again as many times as you need. You pass with 80% or more.`, `Audioni tinglang (taxminan ${scLen(D)[1]}) va eshitganingizni aynan yozing. Toʻxtatib, xohlagancha qayta tinglash mumkin. 80% va undan yuqori boʻlsa, oʻtasiz.`)}</b></p>
      <audio id="dtA" controls preload="none" src="${esc(D.sca)}" style="width:100%"></audio>
      <div class="row" style="gap:6px;margin:8px 0;flex-wrap:wrap"><button class="sm" data-sk="-5">⏪ 5 ${T('s', 'son')}</button><button class="sm" data-sk="5">5 ${T('s', 'son')} ⏩</button><button class="sm" id="dtSl">🐢 0.8×</button></div>
      <textarea id="dtT" rows="12" style="width:100%;font-size:17px;line-height:1.6" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${T('Type what you hear…', 'Eshitganingizni shu yerga yozing…')}">${esc(prev)}</textarea>
      <div class="row" style="justify-content:space-between;margin-top:8px"><span class="note" id="dtW"></span><button class="pri" id="dtGo">✔ ${T('Check', 'Tekshirish')}</button></div><div id="dtR"></div></div>
      ${dn ? `<div class="card"><h3 style="margin-top:0">📄 ${T('The text', 'Matn')} · ${+dn.s || 0}%</h3><p style="white-space:pre-wrap">${esc(D.sct)}</p></div>` : ''}</div>`;
    const A = $('#dtA'), ta = $('#dtT');
    app.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { A.currentTime = Math.max(0, (A.currentTime || 0) + +b.dataset.sk) });
    $('#dtSl').onclick = e => { A.playbackRate = A.playbackRate === 1 ? .8 : 1; e.target.textContent = A.playbackRate === 1 ? '🐢 0.8×' : '▶ 1×' };
    ta.onpaste = e => { e.preventDefault(); alertBox(T('Type it yourself: listen and write.', 'Oʻzingiz yozing: tinglang va yozing.')) };
    const upd = () => { $('#dtW').textContent = dTok(ta.value).length + ' / ~' + dTok(D.sct).length + ' ' + T('words', 'soʻz'); store.set('hwdt_' + L.id, ta.value) };
    ta.oninput = upd; upd();
    $('#dtGo').onclick = async () => {
      const t = ta.value.trim(), s = dScore(D.sct, t);
      if (s < 80) { $('#dtR').innerHTML = `<p class="note" style="font-size:16px;margin:10px 0 0">❌ <b>${s}%</b> · ${T('You need 80%. Listen again and correct the missing or wrong words.', 'Kamida 80% kerak. Yana tinglab, tushib qolgan yoki xato soʻzlarni tuzating.')}</p>`; return }
      $('#dtGo').disabled = true;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: 'sc', p_d: { s, text: t.slice(0, 6000) } }); HW.at = 0; alertBox('✅ ' + s + '% · ' + T('Well done! The next task is open.', 'Barakalla! Keyingi vazifa ochildi.')); await load(true).catch(() => { }); RV.hwsc(id) }
      catch (e) { ($('#dtGo') || {}).disabled = false; alertBox(errMsg(e)) }
    };
  }

  /* ---------- Writing: one informal letter per lesson (Pre-Intermediate, 2026-12-15) ---------- */
  RV.hwwr = async function (id) {
    const me = MEX(); if (!me) return go('hw');
    app.innerHTML = skel(3);
    try { await live(load(false)) } catch (e) { return RV.hw() }
    const L = lesson(id); if (!L || !('wr' in L.st)) return go('hw'); if (!okUpTo(L, 'wr')) return go('hwl', id);
    const W = L.d.wr || {}, MIN = +W.min || 60, dn = L.done?.wr, prev = dn?.text || store.get('hwwr_' + L.id, '');
    const wc = s => (s.trim().match(/\S+/g) || []).length;
    app.innerHTML = `<div style="max-width:760px;margin:0 auto"><button class="sm" data-go="hwl" data-id="${id}">←</button><h1 style="margin:12px 0 4px">✉️ Writing · ${T('Informal letter', 'Norasmiy xat')}</h1>
      <div class="card"><p style="margin-top:0;white-space:pre-wrap;font-size:17px">${esc(W.q || '')}</p>
      <textarea id="wrT" rows="10" style="width:100%;font-size:17px;line-height:1.6" placeholder="${T('Dear …', 'Dear … (ingliz tilida yozing)')}">${esc(prev)}</textarea>
      <div class="row" style="justify-content:space-between;margin-top:8px"><span class="note" id="wrW"></span><button class="pri" id="wrGo">📤 ${T('Hand in', 'Topshirish')}</button></div></div>
      ${dn && W.m ? `<div class="card"><h3 style="margin-top:0">📄 ${T('Model letter', 'Namuna xat')}</h3><p style="white-space:pre-wrap">${esc(W.m)}</p></div>` : ''}</div>`;
    const upd = () => { const n = wc($('#wrT').value); $('#wrW').textContent = n + ' ' + T('words', 'soʻz') + ' / ~80' + (n < MIN ? ' · ' + T(`at least ${MIN}`, `kamida ${MIN}`) : ' ✓'); store.set('hwwr_' + L.id, $('#wrT').value) };
    $('#wrT').oninput = upd; upd();
    $('#wrGo').onclick = async () => {
      const t = $('#wrT').value.trim(); if (wc(t) < MIN) return alertBox(T(`Write at least ${MIN} words. Now: ${wc(t)}.`, `Kamida ${MIN} soʻz yozing. Hozir: ${wc(t)}.`));
      $('#wrGo').disabled = true;
      try { await hsave('hw_task', { p_sid: me.sid, p_pin: me.pin, p_lesson: L.id, p_task: 'wr', p_d: { text: t.slice(0, 6000) } }); HW.at = 0; alertBox('✅ ' + T('Letter handed in! The model letter is below.', 'Xat topshirildi! Namuna xat pastda.')); await load(true).catch(() => { }); RV.hwwr(id) }
      catch (e) { ($('#wrGo') || {}).disabled = false; alertBox(errMsg(e)) }
    };
  };

  /* ---------- dashboard banner and top-nav link for group members ---------- */
  function banner() {
    if (!MEX() || !store.get('hwg', '') || (window.isT && isT())) return;
    /* simplified home (2026-12-15): under the main card and tiles (#pdSlot, brand/prep.js), not above the main button */
    /* home v5 (Islamov 2026-12-29): the big banner is gone; group members have a small button beside the greeting, and "Uyga vazifa" in the menu */
    const chips = document.querySelector('.pd4h .achips');
    if (chips) {
      if (document.querySelector('#hwChip')) return; const c = document.createElement('button'), t = T('Homework', 'Uyga vazifa'); c.type = 'button'; c.id = 'hwChip'; c.className = 'hwchip'; c.dataset.go = 'hw'; c.innerHTML = (window.LI ? LI('notebook-pen') : '') + `<b>${t}</b>`; chips.prepend(c);
      load(false).then(d => { if (!d?.group) return c.remove(); const n = (d.lessons || []).filter(l => !isDone(l)).length; if (n) { c.insertAdjacentHTML('beforeend', `<i>${n}</i>`); c.setAttribute('aria-label', `${t}: ${T(n + ' unfinished', n + ' ta tugallanmagan')}`) } }).catch(() => { });
      return;
    }
    const slot = document.querySelector('#pdSlot'), at = slot || document.querySelector('.pdh'); if (!at || document.querySelector('.hwban')) return;
    const b = document.createElement('button'); b.className = 'card hwban'; b.dataset.go = 'hw';
    b.innerHTML = `<span class="ic">📚</span><span style="flex:1"><b>${T('Homework', 'Uyga vazifa')} · ${esc(store.get('hwg', ''))}</b><span class="note" id="hwBn">${T('Workbook, words, speaking, script, article', 'Workbook, lugʻat, speaking, script, maqola')}</span></span><span>→</span>`;
    at.insertAdjacentElement(slot ? 'beforebegin' : 'afterend', b);
    load(false).then(d => { if (!d?.group) { b.remove(); return } const n = (d.lessons || []).filter(l => !isDone(l)).length; const s = $('#hwBn'); if (s) s.textContent = n ? T(`${n} lesson(s) with unfinished homework`, `${n} ta darsda vazifa tugallanmagan`) + ' 🔴' : T('All done', 'Hammasi bajarilgan') + ' 🟢' }).catch(() => { });
  }
  const ph = window.prepHome; if (ph) window.prepHome = function () { const r = ph.apply(this, arguments); Promise.resolve(r).then(banner); return r };
  document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const j = 'abcd'.indexOf((e.key || '').toLowerCase()); const b = j >= 0 && app.querySelectorAll('.hwq [data-o]')[j]; if (b && !b.disabled) b.click() });
  /* flush an unsaved workbook page when leaving it */
  window.onRoute(v => { if (v !== 'article') window.__hwArt = null; if (v !== 'shadow') window.__hwSh = null; if (v !== 'rtest' && v !== 'ltest') window.__hwRl = null; if (v !== 'gram') window.__hwGr = null });
  /* the page of a task wears the colour of that task */
  window.onRoute((v, id) => { const k = v === 'hwp' ? 'wb' : v === 'shadow' && window.__hwSh ? 'sh' : /^(hwv|hwsh|hwpx)$/.test(v) ? String(id || '').split('_')[1] : Object.keys(VIEW).find(x => VIEW[x] === v); if (k && HC[k]) { app.dataset.hwk = k; app.style.setProperty('--hc', HC[k]) } else if (app.dataset.hwk) { delete app.dataset.hwk; app.style.removeProperty('--hc') } });
  window.onRoute(() => { const f = window.__hwLeave; window.__hwLeave = null; if (f) f().catch(() => { }) });
  /* this file may be loaded after the page (index.html loadHW), so run the warm-up either way */
  const warm = () => setTimeout(() => { if (MEX() && cloudOn()) load(false).catch(() => { }) }, 2500);
  if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm);

  /* =====================================================================
     ADMIN: groups, lesson times, Telegram, progress, syllabus, workbook
     ===================================================================== */
  const P = () => gPw(), teach = () => isT() || isU(); /* the admin or a teacher with their own groups (tools/teacher_1224.sql) */
  let AD = null;
  async function adm() { AD = await rpc('hw_adm', { pw: P() }); return AD }
  RV.hwadm = async function (arg) {
    if (!teach()) return go('teacher');
    app.innerHTML = skel(4);
    try { await adm() } catch (e) { app.innerHTML = `<div class="card"><h1>📚 ${T('Homework', 'Uyga vazifa')}</h1><p>${sqlMissing(e) ? T('Run hw_setup.sql in Supabase first (see the guide).', 'Avval Supabaseda hw_setup.sql ni ishga tushiring (yoʻriqnomaga qarang).') : esc(errMsg(e))}</p></div>`; return }
    if (HW.pv) { HW.pv = null; HW.me = null; HW.at = 0; HW.px = {}; pvBar(); navUpdate() }
    const me = AD.me || null, [tab, tlv] = String(arg || 'g').split('|');
    app.innerHTML = `<h1 style="margin-bottom:4px">📚 ${T('Homework', 'Uyga vazifa')}</h1><p class="note" style="margin:0 0 6px">${me ? T('Your groups: homework after every lesson, reports and reminders in Telegram.', 'Guruhlaringiz: har darsdan keyin uyga vazifa, Telegramda hisobot va eslatmalar.') : T('Centre groups: homework after every lesson, reports and reminders in Telegram.', 'Markaz guruhlari: har darsdan keyin uyga vazifa, Telegramda hisobot va eslatmalar.')}</p>${me ? subBar(me) : ''}
      <div class="hwtb" role="tablist">${[['g', '👥', T('Groups', 'Guruhlar'), '#2563eb'], ['v', '👁', T("Student's view", 'Oʻquvchi koʻzi bilan'), '#0f766e'], ['s', '📚', 'Syllabus', '#7c3aed'], ['d', '📋', T('Lesson plans', 'Dars rejalari'), '#c81e6e'], ...(me ? [] : [['w', '📗', 'Workbook', '#16803c']]), ['b', '🤖', T('Bot', 'Bot'), '#0369a1']].map(([k, i, l, c]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" style="--hc:${c}" data-go="hwadm" data-id="${k}"><i>${i}</i><span>${l}</span></button>`).join('')}</div><div id="hwAd" class="hwx"></div>`;
    ({ g: admGroups, s: admSyl, d: h => loadUstoz().then(() => USTOZ.plans(h, tlv, AD)).catch(e => { h.innerHTML = `<div class="card">${esc(errMsg(e))}</div>` }), w: me ? admGroups : admWb, b: admBot, v: h => admPv(h, tlv) })[tab]?.($('#hwAd'));
  };
  const LV = l => { l = String(l || ''); const m = AD && AD.me; return m && l.endsWith(' · ' + m.login) ? l.slice(0, -m.login.length - 3) : l }; /* a teacher's own syllabus is stored as "Name · login" */
  const levelsOf = first => [...new Set([...(AD.me ? [] : first), ...Object.keys(AD.levels || {}).sort((a, b) => (b === 'Practice') - (a === 'Practice') || a.localeCompare(b)), ...(AD.own || [])])];
  /* a teacher's subscription: days left, students, and what to do when it is over */
  function subBar(m) {
    const left = m.until ? Math.ceil((new Date(m.until) - Date.now()) / 864e5) : 0, dt = m.until ? new Date(m.until).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '';
    if (!m.on) return `<div class="card hwsub off"><b>⏸ ${m.until ? T('Your subscription ended on ', 'Obunangiz tugagan: ') + dt : T('Your subscription is not switched on yet', 'Obunangiz hali yoqilmagan')}</b><p class="note" style="margin:4px 0 10px">${T('Results stay here. Homework, reminders and changes start again after the payment.', 'Natijalar shu yerda turadi. Vazifa, eslatma va oʻzgartirishlar toʻlovdan keyin yana ishlaydi.')}</p><a class="btn pri sm" href="https://t.me/xurshidvdv" target="_blank" rel="noopener">${T('Write to us', 'Bizga yozish')}</a></div>`;
    return left <= 3 || m.used >= m.seats ? `<div class="card hwsub">${left <= 3 ? `<b>⏳ ${m.kind === 'trial' ? T('Free trial', 'Bepul sinov') : T('Subscription', 'Obuna')}: ${T(`${left} days left`, `${left} kun qoldi`)} (${dt})</b> ` : ''}${m.used >= m.seats ? `<span>👥 ${T(`All ${m.seats} places are used. A new student cannot join.`, `${m.seats} ta joyning hammasi band. Yangi oʻquvchi qoʻshila olmaydi.`)}</span> ` : ''}<a href="https://t.me/xurshidvdv" target="_blank" rel="noopener">${T('Extend', 'Uzaytirish')}</a></div>` : '';
  }
  /* every level's homework exactly as a student sees it (all tasks open, nothing saved) */
  async function admPv(h, lvIn) {
    const levels = [...new Set([...levelsOf(['Practice', 'Pre-Intermediate']), ...(AD.groups || []).map(g => g.level)])], sv = lvIn || store.get('hwpvlv', ''), lv = lvIn || levels.includes(sv) ? sv : levels[0];
    h.innerHTML = '<p class="note">…</p>';
    let S; try { S = await rpc('hw_syl_get', { pw: P(), p_level: lv }) } catch (e) { h.innerHTML = esc(errMsg(e)); return }
    const G = (AD.groups || []).filter(g => g.level === lv);
    h.innerHTML = `<div class="card"><p style="margin-top:0">${T('Open any lesson exactly as a student of this level sees it: tasks, tests, audio, PDFs, Speaking. All tasks are open and nothing is saved.', 'Istalgan darsni shu darajadagi oʻquvchi koʻrganidek oching: vazifalar, testlar, audio, PDF, Speaking. Hamma vazifa ochiq, hech narsa saqlanmaydi.')}</p>
      <div class="row" style="flex-wrap:wrap;gap:6px">${levels.map(l => `<button class="${l === lv ? 'pri ' : ''}sm" data-pvl="${esc(l)}">${esc(LV(l))}</button>`).join('')}</div>
      ${G.length ? `<p class="note" style="margin-bottom:0">${T('Groups of this level', 'Shu darajadagi guruhlar')}: ${G.map(g => `<b>${esc(g.name)}</b> (${T('next lesson', 'keyingi dars')} №${+g.next_n})`).join(', ')}</p>` : ''}</div>
      ${(S || []).length ? `<div class="hwls">${S.map(x => { const d = x.d || {}, ks = Object.keys(stFor(d)).filter(k => k !== 'wbn' && k !== 'wbt'); return `<button class="card hwsr" data-pvn="${+x.n}"><span class="hwtl" style="--hc:#0f766e">${+x.n}</span><span class="b"><b>${d.t ? esc(d.t) : +x.n + '-' + T('lesson', 'dars')}</b>${d.u ? `<span class="note">Unit ${esc(d.u)}</span>` : ''}<span class="hwks">${ks.map(k => chip(kx({ d }, k), k === 'sc' && (d.px || d.scw) ? 'Writing' : k === 'vocab' && d.px ? 'Vocabulary' : TN()[k])).join('')}</span></span><span class="hwsd now" style="--hc:#0f766e">${T('Open', 'Ochish')}</span></button>` }).join('')}</div>` : `<p class="note">${T('No lessons for this level yet.', 'Bu darajada hali dars yoʻq.')}</p>`}`;
    h.querySelectorAll('[data-pvl]').forEach(b => b.onclick = () => { store.set('hwpvlv', b.dataset.pvl); admPv(h, b.dataset.pvl) });
    h.querySelectorAll('[data-pvn]').forEach(b => b.onclick = async () => { b.disabled = true; try { await pvOpen(lv, +b.dataset.pvn) } catch (e) { b.disabled = false; alertBox(errMsg(e)) } });
  }
  function admBot(h) {
    const c = AD.cfg || {};
    h.innerHTML = `<div class="card"><h2 style="margin-top:0">🤖 ${T('Group bot', 'Guruh boti')}</h2>
      <p>${c.bot ? `✅ ${T('Connected', 'Ulangan')}: <a href="https://t.me/${esc(c.bot)}" target="_blank" rel="noopener"><b>@${esc(c.bot)}</b></a>` : `⚠️ ${T('Not connected yet. Follow the guide: BotFather → secret GROUP_BOT_TOKEN → deploy group-bot → open the setup link.', 'Hali ulanmagan. Yoʻriqnoma boʻyicha: BotFather → GROUP_BOT_TOKEN sekreti → group-bot ni deploy → setup havolasini ochish.')}`}</p>
      ${AD.me ? '' : `<details class="note"><summary>${T('Setup link', 'Setup havolasi')}</summary><code style="white-space:normal;overflow-wrap:anywhere">${esc((c.fn || '') + '?setup=1&key=<SETUP_KEY>')}</code></details>`}
      <ol class="hwol"><li>${T('Add the bot to the Telegram group of each class and make it an admin.', 'Botni har bir guruhingizning Telegram guruhiga qoʻshing va admin qiling.')}</li>
      <li>${T('In the group, send the command shown on the group card here, e.g. ', 'Guruhga shu yerdagi guruh kartasidagi buyruqni yozing, masalan ')}<code>/ulash 3FA9C2</code>.</li>
      <li>${T('Students: Homework section → group code (once).', 'Oʻquvchilar: Uyga vazifa boʻlimi → guruh kodi (bir marta).')}</li></ol>
      <p class="note">${T('The bot posts the homework when a lesson ends, sends 3 reports (🟢/🔴) before the next lesson and reminds the group 3 hours and 1 hour before it. Messages go out only from 08:00 to 22:00 (reports) and only for active groups.', 'Bot dars tugaganda vazifani yuboradi, keyingi darsgacha 3 ta hisobot (🟢/🔴) beradi va darsdan 3 soat va 1 soat oldin eslatadi. Hisobotlar faqat 08:00–22:00 oraligʻida va faqat faol guruhlarga.')}</p></div>
      <div class="card" style="margin-top:12px"><h2 style="margin-top:0">🔔 ${T('Daily reminder for the teacher', 'Ustozga kunlik eslatma')}</h2>
      <p style="margin-top:0">${T('Every morning at 07:00 on lesson days the bot writes to the teacher: today\'s lessons, from what time to what time, which group, which syllabus and unit.', 'Dars bor kuni ertalab 07:00 da bot ustozga yozadi: bugun qaysi darslari bor, soat nechidan nechigacha, qaysi guruh, qaysi syllabus va unit.')}</p>
      <label for="hwTg">${T('For which groups', 'Qaysi guruhlar uchun')}</label><select id="hwTg"><option value="">${AD.me ? T('All my groups', 'Hamma guruhlarim') : T('All centre groups', 'Markazning hamma guruhlari')}</option>${(AD.groups || []).map(g => `<option value="${g.id}">${esc(g.name)}${g.teacher && !AD.me ? ' · ' + esc(g.teacher) : ''}</option>`).join('')}</select>
      <div class="row" style="margin-top:10px"><button class="pri" id="hwTn">${T('Get a link', 'Havola olish')}</button></div><div id="hwTo" aria-live="polite"></div><div id="hwTl"></div></div>`;
    admRemind();
  }
  /* people who get the morning message (tools/tch_remind_1227.sql, group-bot /start u_...) */
  async function admRemind() {
    const bad = e => sqlMissing(e) ? T('Run the SQL file of the teacher reminder in Supabase first.', 'Avval Supabaseda ustoz eslatmasi SQL faylini ishga tushiring.') : /no bot/.test(e.message) ? T('The bot is not connected yet.', 'Bot hali ulanmagan.') : errT(e);
    const list = async () => {
      let L; try { L = await rpc('hw_tsubs', { pw: P() }) } catch (e) { if ($('#hwTl')) $('#hwTl').innerHTML = `<p class="note">${esc(bad(e))}</p>`; return }
      const o = $('#hwTl'); if (!o) return;
      o.innerHTML = `<h3 style="margin:16px 0 4px">${T('Who gets it', 'Kimlarga boradi')}</h3>` + ((L || []).map(x => `<div class="row" style="justify-content:space-between;gap:8px;margin:6px 0"><span style="overflow-wrap:anywhere;flex:1;min-width:0"><b>${esc(x.name || '—')}</b> <span class="note">· ${x.group ? esc(x.group) : T('all groups', 'hamma guruhlar')}${x.teacher ? ' · ' + esc(x.teacher) : ''}</span></span><button class="sm" data-tdel="${+x.id}">${T('Remove', 'Oʻchirish')}</button></div>`).join('') || `<p class="note" style="margin:0">${T('Nobody yet.', 'Hali hech kim.')}</p>`);
      o.querySelectorAll('[data-tdel]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Sure?', 'Aniqmi?'); return } b.disabled = true; await rpc('hw_tsub_del', { pw: P(), p_id: +b.dataset.tdel }).catch(e => alertBox(errT(e))); list() });
    };
    $('#hwTg').onchange = () => { $('#hwTo').innerHTML = '' };
    $('#hwTn').onclick = async e => {
      const b = e.currentTarget, o = $('#hwTo'); b.disabled = true;
      try {
        const u = (await rpc('hw_tcode_new', { pw: P(), p_gid: $('#hwTg').value || null })).url; if (!o.isConnected) return;
        o.innerHTML = `<p style="margin:12px 0 6px">${T('Open it yourself or send it to the teacher, then press Start in the bot. The link works for one person, 7 days.', 'Oʻzingiz oching yoki ustozga yuboring, keyin botda Start bosiladi. Havola bitta odam uchun, 7 kun ishlaydi.')}</p><p style="margin:0 0 8px"><code style="white-space:normal;overflow-wrap:anywhere">${esc(u)}</code></p><div class="row" style="flex-wrap:wrap;gap:8px"><a class="btn pri sm" href="${esc(u)}" target="_blank" rel="noopener">${T('Open in Telegram', 'Telegramda ochish')}</a><button class="sm" type="button" id="hwTc">${T('Copy', 'Nusxa olish')}</button><button class="sm" type="button" id="hwTr">${T('Refresh the list', 'Roʻyxatni yangilash')}</button></div>`;
        $('#hwTc').onclick = async ev => { const c = ev.currentTarget; try { await navigator.clipboard.writeText(u); c.textContent = '✓ ' + T('Copied', 'Nusxalandi') } catch (x) { const r = document.createRange(); r.selectNodeContents(o.querySelector('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r) } };
        $('#hwTr').onclick = list;
      } catch (x) { o.innerHTML = `<p class="note" role="alert" style="color:var(--red)">${esc(bad(x))}</p>` }
      b.disabled = false;
    };
    list();
  }
  function admGroups(h) {
    const G = AD.groups || [], own = G.filter(g => !g.teacher), oth = G.filter(g => g.teacher && !AD.me); if (AD.me) own.splice(0, own.length, ...G);
    const PAL = ['#2563eb', '#7c3aed', '#0f766e', '#dc2648', '#16803c', '#b0219c', '#0369a1', '#4f46e5'], col = g => PAL[G.indexOf(g) % PAL.length];
    const ab = (c, i, l, at) => `<button type="button" class="hab" style="--hc:${c}" ${at}><i>${i}</i><span>${l}</span></button>`;
    const card = g => `<div class="card hwgc" style="--hc:${col(g)}"><div class="hwgh"><span class="hwtl">${esc((String(g.name).match(/\d{2,4}/) || [String(g.name).trim().slice(0, 2).toUpperCase()])[0])}</span><div class="t"><h3>${esc(g.name)}</h3><div class="hwfx"><span>${esc(LV(g.level))}</span>${g.active ? '' : `<span style="--hc:#475569">⏸ ${g.sub_off ? T('paused: the subscription is over', 'toʻxtatilgan: obuna tugagan') : T('paused', 'toʻxtatilgan')}</span>`}${g.teacher && !AD.me ? `<span style="--hc:#475569">👥 ${esc(g.teacher)}</span>` : ''}<span data-frb="${g.id}" style="--hc:#0369a1" hidden></span></div></div></div>
        <div class="hwgi"><div style="--hc:#2563eb"><small>🗓 ${T('Lesson time', 'Dars vaqti')}</small><b>${(g.days || []).map(x => DS()[x]).join(', ')}</b><span>${esc(g.t_start)} · ${g.dur} ${T('min', 'daqiqa')}</span></div>
          <div style="--hc:#7c3aed"><small>⏰ ${T('Next lesson', 'Keyingi dars')}</small><b>${g.next ? fmtWhen(g.next) : '—'}</b><span>${T('lesson', '')} ${g.next_n}${T('', '-dars')}</span></div>
          <div style="--hc:#0f766e"><small>👥 ${T('Students', 'Oʻquvchilar')}: ${+g.members}</small><b class="cd">${esc(g.code)}</b><button type="button" class="hwcp" data-cp="${esc(g.code)}">${T('Copy the code', 'Koddan nusxa')}</button></div>
          ${g.chat ? `<div style="--hc:#16803c"><small>✅ Telegram</small><b>${esc(g.chat_title || g.chat)}</b><button type="button" class="hwcp" data-unl="${g.id}">${T('Unlink', 'Uzish')}</button></div>` : `<div style="--hc:#dc2648"><small>⚠️ ${T('Telegram is not linked', 'Telegram ulanmagan')}</small><b class="cd">/ulash ${esc(g.link)}</b><button type="button" class="hwcp" data-cp="/ulash ${esc(g.link)}">${T('Copy and send in the group', 'Nusxa olib, guruhga yozing')}</button></div>`}</div>
        <div class="hwga">${ab('#2563eb', '🗓', T('Lessons and debt', 'Darslar va qarz'), `data-gc="${g.id}" aria-expanded="false"`)}${ab('#16803c', '📊', T('Progress', 'Natijalar'), `data-gv="${g.id}" aria-expanded="false"`)}${ab('#7c3aed', '📈', T('Report', 'Hisobot'), `data-go="hwrep" data-id="${g.id}"`)}${ab('#0f766e', '👁', T("Student's view", 'Oʻquvchi koʻzi bilan'), `data-go="hwadm" data-id="v|${esc(g.level)}"`)}</div>
        <div data-gch="${g.id}"></div><div data-gvh="${g.id}"></div>
        <div class="hwgm">${own.includes(g) ? `<button type="button" class="hwln" data-frg="${g.id}" hidden>❄️ <span>${T('Freeze the lessons', 'Darslarni muzlatish')}</span></button>` : ''}<button type="button" class="hwln" data-gp="${g.id}">📤 <span>${T('Give the next homework now', 'Keyingi vazifani hozir berish')}</span></button><button type="button" class="hwln" data-ge="${g.id}">✏️ <span>${T('Edit', 'Tahrirlash')}</span></button><button type="button" class="hwln del" data-gd="${g.id}">🗑 <span>${T('Delete', 'Oʻchirish')}</span></button></div></div>`;
    const noTg = own.filter(g => g.active && !g.chat).length, stat = (c, i, n, l) => `<div style="--hc:${c}"><i>${i}</i><b>${n}</b><span>${l}</span></div>`;
    h.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:6px 0">${T('Groups', 'Guruhlar')}</h2><button class="pri" id="hgN">+ ${T('New group', 'Yangi guruh')}</button></div><div id="hgF"></div>
      ${own.length ? `<div class="hwst3">${stat('#2563eb', '👥', own.length, T('groups', 'ta guruh'))}${stat('#0f766e', '🎓', own.reduce((a, g) => a + (+g.members || 0), 0), T('students', 'ta oʻquvchi'))}${noTg ? stat('#dc2648', '⚠️', noTg, T('without Telegram', 'ta Telegramsiz')) : stat('#16803c', '✅', own.length, T('linked to Telegram', 'ta Telegramga ulangan'))}</div>` : ''}${G.length ? '<div id="hwFz"></div>' : ''}
      ${G.length ? own.map(card).join('') : `<div class="card" style="margin-top:12px"><p style="margin:0">${T('No groups yet. Create the first one.', 'Hali guruh yoʻq. Birinchisini yarating.')}</p></div>`}
      ${oth.length ? `<details style="margin-top:18px"><summary><b>${T("Teachers' groups", 'Ustozlarning guruhlari')} (${oth.length})</b></summary>${oth.map(card).join('')}</details>` : ''}`;
    if (G.length) frzView($('#hwFz'), own);
    $('#hgN').onclick = () => groupForm($('#hgF'), null);
    h.querySelectorAll('[data-ge]').forEach(b => b.onclick = () => { const f = $('#hgF'); groupForm(f, G.find(g => g.id === b.dataset.ge)); f.scrollIntoView({ behavior: 'smooth' }) });
    h.querySelectorAll('[data-cp]').forEach(b => b.onclick = async () => { const t = b.textContent; try { await navigator.clipboard.writeText(b.dataset.cp); b.textContent = '✓ ' + T('Copied', 'Nusxalandi'); setTimeout(() => { b.textContent = t }, 1600) } catch (e) { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); const s = getSelection(); s.removeAllRanges(); s.addRange(r) } });
    h.querySelectorAll('[data-gd]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; (b.querySelector('span:last-child') || b).textContent = T('Delete the group?', 'Guruh oʻchirilsinmi?'); return } await rpc('hw_group_del', { pw: P(), p_id: b.dataset.gd }).catch(e => alertBox(errMsg(e))); RV.hwadm('g') });
    h.querySelectorAll('[data-unl]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Sure?', 'Aniqmi?'); return } await rpc('hw_unlink', { pw: P(), p_id: b.dataset.unl }).catch(e => alertBox(errMsg(e))); RV.hwadm('g') });
    h.querySelectorAll('[data-gp]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; (b.querySelector('span:last-child') || b).textContent = T('Give it to the group now?', 'Guruhga hozir berilsinmi?'); return } try { const n = await rpc('hw_post_now', { pw: P(), p_id: b.dataset.gp }); alertBox(T(`Lesson ${n} homework is given. The bot posts it within 5 minutes.`, `${n}-dars vazifasi berildi. Bot uni 5 daqiqa ichida guruhga yuboradi.`)); RV.hwadm('g') } catch (e) { alertBox(errMsg(e)) } });
    /* one panel of a group is open at a time; its button stays coloured */
    const pan = (b, box, oth, fn) => { const o = b.closest('.hwga'), on = !box.innerHTML; o.querySelectorAll('[aria-expanded]').forEach(x => x.setAttribute('aria-expanded', x === b && on)); oth.innerHTML = ''; fn(box) };
    h.querySelectorAll('[data-gc]').forEach(b => { const i = b.dataset.gc, c = h.querySelector(`[data-gch="${i}"]`), v = h.querySelector(`[data-gvh="${i}"]`), b2 = h.querySelector(`[data-gv="${i}"]`);
      b.onclick = () => pan(b, c, v, x => ctlView(x, i)); b2.onclick = () => pan(b2, v, c, x => groupView(x, i)) });
  }
  /* "Darslarni muzlatish" (Islamov 2026-12-27): no lessons from day X to day Y in the chosen groups, each group has its own dates. Server: tools/hw_freeze_1227.sql */
  async function frzView(h, own, open, pre) {
    let R; try { R = await rpc('hw_frz', { pw: P() }) } catch (e) { if (h.isConnected && sqlMissing(e)) h.innerHTML = `<div class="card hwfrz"><b>❄️ ${T('Freeze the lessons', 'Darslarni muzlatish')}</b><p class="note" style="margin:4px 0 0">${T('Run the newest 9_darslarni_muzlatish.sql in Supabase first.', 'Avval Supabaseda yangi 9_darslarni_muzlatish.sql ni ishga tushiring.')}</p></div>`; return }
    if (!h.isConnected) return;
    R = R || [];
    const t = today(), pk = () => own.filter(g => h.querySelector(`[data-fzg="${g.id}"]`)?.checked), plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10), len = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
    const lessons = (a, b, gs) => { let n = 0; for (let d = a, i = 0; d <= b && i < 370; d = plus(d, 1), i++) { const w = new Date(d + 'T00:00:00Z').getUTCDay() || 7; gs.forEach(g => { if ((g.days || []).includes(w) && d >= String(g.start_date || '')) n++ }) } return n };
    document.querySelectorAll('[data-frb]').forEach(b => { const x = R.find(y => y.gid === b.dataset.frb); b.innerHTML = x ? `❄️ ${dMon(x.a)} – ${dMon(x.b)}` : ''; b.hidden = !x });
    document.querySelectorAll('[data-frg]').forEach(b => { b.hidden = false; b.onclick = async () => { await frzView(h, own, true, b.dataset.frg); h.scrollIntoView({ behavior: 'smooth' }) } });
    h.innerHTML = `<div class="card hwfrz"><div class="row" style="justify-content:space-between"><div class="hwgh" style="flex:1;min-width:220px"><span class="hwtl" style="--hc:#0369a1">❄️</span><div class="t"><h3>${T('Freeze the lessons', 'Darslarni muzlatish')}</h3><p class="note" style="margin:2px 0 0">${T('Choose the groups and the days: these groups have no lessons, homework or reminders then.', 'Guruh va kunlarni tanlang: oʻsha guruhlarda dars, vazifa va eslatma boʻlmaydi.')}</p></div></div>${open ? '' : `<button type="button" id="fzO">❄️ ${R.length ? T('Freeze another', 'Yana muzlatish') : T('Choose groups and dates', 'Guruh va muddatni tanlash')}</button>`}</div>
      ${R.map(x => `<div class="row" style="justify-content:space-between;margin-top:12px"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${x.g ? esc(x.g) : T('All groups', 'Hamma guruhlar')}</b><br>${dMon(x.a)} – ${dMon(x.b)} <span class="pill">${x.on ? T('frozen now', 'hozir muzlatilgan') : T('planned', 'rejada')}</span></span><button type="button" class="sm" data-fzd="${+x.id}">${x.on ? T('Start the lessons again', 'Darslarni davom ettirish') : T('Cancel', 'Bekor qilish')}</button></div>`).join('')}
      ${open ? `<form id="fzF" style="margin-top:14px"><fieldset class="fzg"><legend>${T('Which groups', 'Qaysi guruhlar')}</legend>${own.length > 1 ? `<label class="all"><input type="checkbox" id="fzAll"><span>${T('All groups', 'Hammasi')}</span></label>` : ''}${own.map(g => `<label><input type="checkbox" data-fzg="${g.id}"${own.length === 1 || g.id === pre ? ' checked' : ''}><span>${esc(g.name)}</span></label>`).join('')}</fieldset><div class="fl"><div><label for="fzA">${T('From', 'Qaysi kundan')}</label><input id="fzA" type="date" min="${t}" value="${t}" required></div><div><label for="fzB">${T('To (this day too)', 'Qaysi kungacha')}</label><input id="fzB" type="date" min="${t}" value="${plus(t, 6)}" required></div></div>
        <p class="note" id="fzI" style="margin:10px 0" aria-live="polite"></p><div class="row"><button class="pri">❄️ ${T('Freeze', 'Muzlatish')}</button><button type="button" id="fzC">${T('Close', 'Yopish')}</button></div></form>` : ''}</div>`;
    const err = e => alertBox(/overlap/.test(e.message) ? (n => T(`Already frozen on some of these days: ${n}. Untick it or choose other dates.`, `Bu kunlarning bir qismida allaqachon muzlatilgan: ${n}. Uni belgidan chiqaring yoki boshqa sana tanlang.`))(e.message.replace(/^.*overlap:?\s*/, '')) : sqlMissing(e) ? T('Run the newest 9_darslarni_muzlatish.sql in Supabase first: then each group can be frozen separately.', 'Avval Supabaseda yangi 9_darslarni_muzlatish.sql ni ishga tushiring: shunda har bir guruh alohida muzlatiladi.') : /bad period/.test(e.message) ? T('Check the dates: from today on, at most one year.', 'Sanalarni tekshiring: bugundan boshlab, koʻpi bilan bir yil.') : errT(e));
    if (!open) h.querySelector('#fzO').onclick = () => frzView(h, own, true);
    h.querySelectorAll('[data-fzd]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Sure?', 'Aniqmi?'); return } b.disabled = true; try { await rpc('hw_frz_del', { pw: P(), p_id: +b.dataset.fzd }); alertBox('✅ ' + T('The freeze is taken off.', 'Muzlatish olib tashlandi.')); RV.hwadm('g') } catch (e) { b.disabled = false; err(e) } });
    if (!open) return;
    const all = h.querySelector('#fzAll'), A = h.querySelector('#fzA'), B = h.querySelector('#fzB'), I = h.querySelector('#fzI'), go1 = h.querySelector('#fzF .pri');
    const upd = () => { const a = A.value, b = B.value, gs = pk(), dt = a && b && b >= a && a >= t && len(a, b) <= 367; B.min = a || t; go1.disabled = !dt || !gs.length; if (all) { all.checked = gs.length === own.length; all.indeterminate = gs.length > 0 && !all.checked }
      I.innerHTML = !dt ? T('The last day must not be before the first day.', 'Oxirgi kun birinchi kundan oldin boʻlmasin.') : !gs.length ? T('Choose at least one group.', 'Kamida bitta guruhni tanlang.')
        : (n => T(`${len(a, b)} days: <b>${n} lessons</b> in ${gs.length === 1 ? esc(gs[0].name) : gs.length + ' groups'} will not take place. After that ${gs.length === 1 ? 'the group goes' : 'every group goes'} on from the lesson where it stopped.`, `${len(a, b)} kun: ${gs.length === 1 ? esc(gs[0].name) + ' guruhida' : gs.length + ' ta guruhda'} <b>${n} ta dars</b> boʻlmaydi. Keyin ${gs.length === 1 ? 'guruh' : 'har bir guruh'} toʻxtagan darsidan davom etadi.`))(lessons(a, b, gs.filter(g => g.active))) };
    A.onchange = B.onchange = upd; h.querySelectorAll('[data-fzg]').forEach(x => x.onchange = upd); if (all) all.onchange = () => { const v = all.checked; h.querySelectorAll('[data-fzg]').forEach(x => { x.checked = v }); upd() }; upd();
    h.querySelector('#fzC').onclick = () => frzView(h, own);
    h.querySelector('#fzF').onsubmit = async e => { e.preventDefault(); go1.disabled = true; const names = pk().map(g => g.name).join(', '); try { await rpc('hw_frz_add', { pw: P(), p_from: A.value, p_to: B.value, p_gids: pk().map(g => g.id) }); alertBox('❄️ ' + T(`Lessons are frozen in ${names}: ${dMon(A.value)} – ${dMon(B.value)}`, `${names}: darslar muzlatildi, ${dMon(A.value)} – ${dMon(B.value)}`)); RV.hwadm('g') } catch (x) { go1.disabled = false; err(x) } };
  }
  function groupForm(f, g) {
    const lv = [...new Set([...levelsOf(['Pre-Intermediate']), ...(g ? [g.level] : [])])];
    const rnd = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return 'PR-' + [...crypto.getRandomValues(new Uint32Array(6))].map(x => A[x % A.length]).join('') }; /* a teacher's group code opens a paid place: not easy to guess */
    g = g || { name: '', code: AD.me ? rnd() : '', level: AD.me ? 'Practice' : 'Pre-Intermediate', days: [1, 3, 5], t_start: '14:00', dur: AD.me ? 120 : 90, start_date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }), next_n: 1, active: true };
    f.innerHTML = `<form class="card" id="hgFF" style="margin-top:12px"><h3 style="margin-top:0">${g.id ? T('Edit group', 'Guruhni tahrirlash') : T('New group', 'Yangi guruh')}</h3>
      <div class="grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 14px">
      <div><label>${T('Group name', 'Guruh nomi')}</label><input name="name" value="${esc(g.name)}" placeholder="${AD.me ? 'Practice 14:00' : 'Pre-Int 14:00'}" required></div>
      <div><label>${T('Code for students', 'Oʻquvchilar uchun kod')}</label><input name="code" value="${esc(g.code)}" placeholder="${AD.me ? 'PR-1400' : 'PI-1400'}" style="text-transform:uppercase" required></div>
      <div><label>${T('Level (syllabus)', 'Daraja (syllabus)')}</label><select name="level">${lv.map(l => `<option value="${esc(l)}" ${l === g.level ? 'selected' : ''}>${esc(LV(l))}</option>`).join('')}</select></div>
      <div><label>${T('Lesson starts', 'Dars boshlanishi')}</label><input name="t_start" type="time" value="${esc(g.t_start)}" required></div>
      <div><label>${T('Length, minutes', 'Davomiyligi, daqiqa')}</label><input name="dur" type="number" min="15" max="600" value="${g.dur}"></div>
      <div><label>${T('First lesson date', 'Birinchi dars sanasi')}</label><input name="start_date" type="date" value="${esc(g.start_date)}"></div>
      <div><label>${T('Next lesson no. (syllabus)', 'Keyingi dars № (syllabus)')}</label><input name="next_n" type="number" min="1" value="${g.next_n}"></div>
      </div><label>${T('Lesson days', 'Dars kunlari')}</label><div class="row">${[1, 2, 3, 4, 5, 6, 7].map(d => `<label class="pill" style="margin:0;cursor:pointer"><input type="checkbox" name="d" value="${d}" ${(g.days || []).includes(d) ? 'checked' : ''} style="width:auto;min-height:0"> ${DS()[d]}</label>`).join('')}</div>
      <label class="row" style="margin-top:14px"><input type="checkbox" name="active" ${g.active ? 'checked' : ''} style="width:auto;min-height:0"> ${T('Active (the bot works for this group)', 'Faol (bot shu guruh uchun ishlaydi)')}</label>
      <p class="note" id="hgE" style="color:var(--red)"></p><div class="row"><button class="pri">💾 ${T('Save', 'Saqlash')}</button><button type="button" id="hgC">${T('Cancel', 'Bekor qilish')}</button></div></form>`;
    $('#hgC').onclick = () => f.innerHTML = '';
    $('#hgFF').onsubmit = async e => {
      e.preventDefault(); const F = e.target, days = [...F.querySelectorAll('[name=d]:checked')].map(x => +x.value);
      if (!days.length) return $('#hgE').textContent = T('Pick the lesson days.', 'Dars kunlarini tanlang.');
      const p = { id: g.id || null, name: F.name.value, code: F.code.value, level: F.level.value, t_start: F.t_start.value, dur: +F.dur.value, start_date: F.start_date.value, next_n: +F.next_n.value, days, active: F.active.checked };
      try { await rpc('hw_group_save', { pw: P(), p }); RV.hwadm('g') } catch (er) { ($('#hgE') || {}).textContent = /duplicate|unique/.test(er.message) ? T('This code is taken.', 'Bu kod band.') : /^code:/.test(er.message) ? T('Code: 4 to 20 letters, digits or -', 'Kod: 4–20 ta lotin harfi, raqam yoki -') : errT(er) }
    };
  }
  async function groupView(h, id) {
    if (h.innerHTML) { h.innerHTML = ''; return }
    h.innerHTML = '<p class="note">…</p>';
    let r; try { r = await rpc('hw_group_view', { pw: P(), p_id: id }) } catch (e) { h.innerHTML = esc(errMsg(e)); return }
    const L = r.lessons || [], M = r.members || [];
    if (!M.length) { h.innerHTML = `<p class="note">${T('No students yet.', 'Hali oʻquvchi yoʻq.')}</p>`; return }
    const cell = (st, fr) => { if (!st) return '<span class="hwc">–</span>'; if (fr) return `<span class="hwc" title="${T('Not required', 'Majburiy emas')}">🆓</span>`; const ks = TK.filter(k => k in st), n = ks.filter(k => st[k] === true).length; return `<span class="hwc ${n === ks.length ? 'ok' : n || st.wbn ? 'mid' : 'no'}" title="${ks.map(k => (st[k] ? '✓ ' : '✗ ') + TN()[k]).join('\n')}">${n}/${ks.length}</span>` };
    h.innerHTML = `<div class="hwlg"><span class="hwc ok">✓</span> ${T('all done', 'hammasi bajarilgan')} <span class="hwc mid">3/7</span> ${T('started', 'boshlangan')} <span class="hwc no">0</span> ${T('not started', 'boshlanmagan')} <span class="hwc">🆓</span> ${T('not required', 'majburiy emas')}</div><div class="hwmx hwmt"><table class="tbl"><tr><th>${T('Student', 'Oʻquvchi')}</th>${L.map(l => `<th>${+l.n >= 100 ? '📝 ' + T('Exam', 'Imtihon') : l.n + '-' + T('l.', 'dars')}<br><small class="note">${new Date(l.at).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}</small></th>`).join('')}<th></th></tr>
      ${M.map(m => `<tr><td><a href="#" data-go="hwst" data-id="${m.sid}"><b>${esc(m.name)}</b></a>${m.phone ? `<small class="note">${esc(m.phone)}</small>` : ''}</td>${L.map(l => `<td>${cell(m.st[l.id], l.free)}</td>`).join('')}<td class="nw"><button class="sm" data-go="hwrs" data-id="${m.sid}" title="${T('History and report', 'Tarix va hisobot')}">📈</button> <button class="sm" data-md="${m.sid}">✕</button></td></tr>`).join('')}</table></div>`;
    h.querySelectorAll('[data-md]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Remove?', 'Chiqarilsinmi?'); return } await rpc('hw_member_del', { pw: P(), p_sid: b.dataset.md }).catch(e => alertBox(errMsg(e))); h.innerHTML = ''; groupView(h, id) });
  }
  /* lessons of a group by hand (Islamov 2026-12-24): forgive a debt, give another lesson, cancel, days off, a student's first lesson. Server: tools/hw_control_1224.sql */
  async function ctlView(h, id) {
    if (h.innerHTML) { h.innerHTML = ''; return }
    h.innerHTML = '<p class="note">…</p>';
    let r; try { r = await rpc('hw_ctl', { pw: P(), p_id: id }) } catch (e) { h.innerHTML = `<p class="note">${sqlMissing(e) ? T('Run hw_control_1224.sql in Supabase first.', 'Avval Supabaseda 6_dars_boshqaruvi.sql ni ishga tushiring.') : esc(errT(e))}</p>`; return }
    ctlDraw(h, id, r);
  }
  function ctlDraw(h, id, r) {
    const syl = r.syl || [], S = n => syl.find(x => +x.n === +n) || {}, L = r.lessons || [], act = L.filter(l => !l.off), les = syl.filter(x => !x.ex);
    const day = d => new Date(d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Tashkent' }), iso = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
    const nm = n => S(n).ex ? '📝 ' + T('Exam', 'Imtihon') : `${T(`Lesson ${+n}`, `${+n}-dars`)}${S(n).u ? ' · ' + esc(S(n).u) : ''}`;
    const opts = (sel, skip) => les.filter(x => +x.n !== +skip).map(x => `<option value="${+x.n}" ${+x.n === +sel ? 'selected' : ''}>${nm(x.n)}${x.t ? ' · ' + esc(String(x.t).slice(0, 40)) : ''}</option>`).join('');
    const card = l => { const ex = S(l.n).ex, all = +l.all, dn = +l.done, c = l.off ? '#475569' : ex ? '#7c3aed' : l.free ? '#0f766e' : all && dn === all ? '#16803c' : '#dc2648'; const bt = (cl, at, i, t) => `<button type="button" class="hab v" style="--hc:${cl}" ${at}><i>${i}</i><span>${t}</span></button>`;
      return `<div class="hwct${l.off ? ' off' : ''}" style="--hc:${c}" data-l="${l.id}"><div class="hwch1"><span class="hwtl">${ex ? '📝' : +l.n}</span><div class="t"><b class="hwctn">${nm(l.n)}</b><span class="note">${day(l.at)}${l.off ? ' · ' + T('cancelled', 'bekor qilingan') : ex ? '' : l.free ? ' · ' + T('no debt', 'qarz emas') : ` · ${dn}/${all} ${T('students finished', 'oʻquvchi bajardi')}`}</span>${l.off || ex || l.free || !all ? '' : `<span class="hwpb"><i style="width:${Math.round(100 * dn / all)}%"></i></span>`}</div></div>
      <div class="hwc3">${l.off ? bt('#16803c', 'data-a="restore"', '↩', T('Bring back', 'Qaytarish')) : `${ex ? '' : l.free ? bt('#dc2648', 'data-a="unfree"', '↩', T('Make it required', 'Yana majburiy qilish')) : bt('#0f766e', 'data-a="free"', '🆓', T('Remove the debt', 'Qarzni olib tashlash'))}${bt('#2563eb', 'data-f="swap"', '🔁', T('Give another lesson', 'Boshqa dars berish'))}${bt('#dc2648', 'data-f="cancel"', '🚫', T('Cancel', 'Bekor qilish'))}`}</div><div class="hwctf"></div></div>` };
    h.innerHTML = `<div class="hwctl"><h4>⏰ ${T('Next class', 'Keyingi dars')}</h4>
      <div class="hwctr"><span>${r.next ? `<b>${fmtWhen(r.next)}</b>` : T('No class in the next weeks', 'Yaqin haftalarda dars yoʻq')}</span>${r.next ? `<button class="sm" data-skip="${iso(r.next)}">🚫 ${T('No class on this day', 'Bu kuni dars boʻlmaydi')}</button>` : ''}</div>
      <div class="hwctr"><span>${T('Homework given after it', 'Undan keyin beriladigan vazifa')}</span><select data-next aria-label="${T('Next lesson', 'Keyingi dars')}">${S(r.next_n).n && !S(r.next_n).ex ? '' : `<option value="" selected>${T('course finished', 'kurs tugagan')}</option>`}${opts(r.next_n)}</select></div>
      ${(r.skip || []).length ? `<div class="hwctr"><span>${T('Days without a class', 'Dars yoʻq kunlar')}</span>${r.skip.map(d => `<button class="sm" data-unskip="${esc(d)}">${day(d)} ✕</button>`).join('')}</div>` : ''}
      <h4>📚 ${T('Given lessons', 'Berilgan darslar')}</h4>${L.length ? L.slice(0, 6).map(card).join('') + (L.length > 6 ? `<details style="margin-top:8px"><summary>${T('Earlier lessons', 'Oldingi darslar')} (${L.length - 6})</summary>${L.slice(6).map(card).join('')}</details>` : '') : `<p class="note">${T('No lessons yet.', 'Hali dars yoʻq.')}</p>`}
      <h4>👥 ${T("Each student's first lesson", 'Oʻquvchi qaysi darsdan boshlaydi')}</h4><p class="note" style="margin:0">${T('A new student gets homework from the day they joined. Earlier lessons are not a debt. You can change it here.', 'Yangi oʻquvchi guruhga qoʻshilgan kunidan boshlab vazifa oladi, oldingi darslar unga qarz boʻlmaydi. Kerak boʻlsa, shu yerda oʻzgartiring.')}</p>
      ${(r.members || []).map(m => { const days = [...new Map(act.map(l => [iso(l.at), l])).entries()]; return `<div class="hwctr"><span><b>${esc(m.name)}</b> <small class="note">${T('joined', 'qoʻshilgan')}: ${day(m.joined)}</small></span><select data-from="${m.sid}" aria-label="${esc(m.name)}"><option value="">${T('From the day they joined', 'Qoʻshilgan kunidan')}</option>${m.from && !days.some(([d]) => d === m.from) ? `<option value="${esc(m.from)}" selected>${day(m.from)}</option>` : ''}${days.map(([d, l]) => `<option value="${d}" ${d === m.from ? 'selected' : ''}>${nm(l.n)} (${day(l.at)})</option>`).join('')}</select></div>` }).join('') || `<p class="note">${T('No students yet.', 'Hali oʻquvchi yoʻq.')}</p>`}</div>`;
    const run = async (fn, a, ok) => { h.querySelectorAll('button,select').forEach(b => b.disabled = true);
      try { const x = await rpc(fn, Object.assign({ pw: P() }, a)); alertBox('✅ ' + ok); const g = (AD?.groups || []).find(y => y.id === id); if (g) g.next_n = x.next_n; ctlDraw(h, id, x) }
      catch (e) { alertBox(/already given/.test(e.message) ? T('This lesson is already on the list with another date.', 'Bu dars roʻyxatda boshqa sana bilan bor.') : errT(e)); h.innerHTML = ''; ctlView(h, id) } };
    const set = (p, ok) => run('hw_group_set', { p_id: id, p }, ok), lact = (l, a, p, ok) => run('hw_lesson_act', { p_lesson: +l, p_act: a, p: p || {} }, ok);
    const saved = T('Saved.', 'Saqlandi.');
    h.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Sure?', 'Aniqmi?'); return } set({ skip: b.dataset.skip }, T('No homework and no reminders on this day.', 'Bu kuni vazifa ham, eslatma ham boʻlmaydi.')) });
    h.querySelectorAll('[data-unskip]').forEach(b => b.onclick = () => set({ unskip: b.dataset.unskip }, saved));
    h.querySelector('[data-next]').onchange = e => { if (e.target.value) set({ next_n: +e.target.value }, saved) };
    h.querySelectorAll('[data-from]').forEach(s => s.onchange = () => set({ sid: s.dataset.from, from: s.value || null }, saved));
    h.querySelectorAll('[data-l]').forEach(c => {
      const l = L.find(x => String(x.id) === c.dataset.l), f = c.querySelector('.hwctf'), ex = S(l.n).ex, last = act[0] && act[0].id === l.id;
      c.querySelectorAll('[data-a]').forEach(b => b.onclick = () => lact(l.id, b.dataset.a, null, b.dataset.a === 'free' ? T('The debt is removed for the whole group.', 'Qarz butun guruhdan olib tashlandi.') : saved));
      c.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
        if (f.dataset.k === b.dataset.f) { f.innerHTML = ''; f.dataset.k = ''; return }
        f.dataset.k = b.dataset.f;
        if (b.dataset.f === 'cancel') {
          const again = ex || (last && +r.next_n === +l.n + 1);
          f.innerHTML = `<p style="margin:10px 0 0">${T('Students will no longer see this lesson. What they have done is kept.', 'Oʻquvchilarga bu dars koʻrinmaydi. Bajarganlari saqlanib qoladi.')}</p>${again ? `<label class="row"><input type="checkbox" checked> ${T('Give it at the next class', 'Uni keyingi darsda berish')}</label>` : ''}<div class="row"><button class="pri sm">${T('Cancel this lesson', 'Darsni bekor qilish')}</button></div>`;
          f.querySelector('button').onclick = () => lact(l.id, 'cancel', { again: !!f.querySelector('input')?.checked }, T('The lesson is cancelled.', 'Dars bekor qilindi.'));
          return;
        }
        const first = les.find(x => +x.n > +l.n) || les.find(x => +x.n !== +l.n); if (!first) return;
        f.innerHTML = `<div class="hwctr"><span>${T('Lesson to give', 'Beriladigan dars')}</span><select data-n>${opts(first.n, l.n)}</select></div><p class="note" data-w style="margin:6px 0 0"></p>
          <div class="hwctr"><span>${T('Next class after it', 'Undan keyingi dars')}</span><select data-x></select></div>
          <label class="row"><input type="checkbox" ${last ? 'checked' : ''}> ${T('The bot posts it to the group', 'Bot guruhga yuborsin')}</label><div class="row"><button class="pri sm">${T('Give this lesson', 'Shu darsni berish')}</button></div>`;
        const n = f.querySelector('[data-n]'), x = f.querySelector('[data-x]');
        const upd = () => { const nx = last ? (les.find(y => +y.n > +n.value) || {}).n : r.next_n; x.innerHTML = `${S(nx).n ? '' : `<option value="" selected>${T('as it is', 'oʻzgarmasin')}</option>`}${opts(nx)}`;
          const g = act.find(y => +y.n === +n.value); f.querySelector('[data-w]').textContent = g ? T(`Lesson ${g.n} was given on ${day(g.at)}. It moves to ${day(l.at)}, finished tasks are kept.`, `${g.n}-dars ${day(g.at)} kuni berilgan. U ${day(l.at)} sanasiga koʻchadi, bajarilganlari saqlanadi.`) : '' };
        n.onchange = upd; upd();
        f.querySelector('button').onclick = () => lact(l.id, 'swap', { n: +n.value, next: x.value ? +x.value : null, post: f.querySelector('input').checked }, T('The lesson is changed.', 'Dars almashtirildi.'));
      });
    });
  }
  const botErr = e => isU() && /admin only/.test(e?.message || '') ? T('Files open after the bot is updated. Try again later.', 'Fayllar bot yangilangach ochiladi. Keyinroq urinib koʻring.') : errMsg(e);
  /* one student's work */
  RV.hwst = async function (sid) {
    if (!teach()) return go('teacher');
    app.innerHTML = skel(4);
    let r; try { r = await rpc('hw_student', { pw: P(), p_sid: sid }) } catch (e) { app.innerHTML = `<div class="card">${esc(errMsg(e))}</div>`; return }
    const A = await arts(), W = r.wb || {}, pages = Object.keys(W).map(Number).sort((a, b) => a - b);
    app.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="sm" data-go="hwadm" data-id="g">← ${T('Groups', 'Guruhlar')}</button><button class="pri sm" data-go="hwrs" data-id="${esc(sid)}">📈 ${T('History and PDF report', 'Tarix va PDF hisobot')}</button></div><h1 style="margin:12px 0">${esc(r.name || '')}</h1>
      ${pages.length || !(window.isU && isU()) ? `<h2>📗 Workbook</h2>` : ''}<div class="hwgrid">${pages.length ? pages.map(p => `<button class="${W[p].done ? 'ok' : ''}" data-wp="${p}"><b>${esc(wbLabel(p))}</b><span class="note">${W[p].done ? '✅' : '✏️'} ${(W[p].items.find(x => x.k === 'ex') || {}).n ? (+W[p].items.find(x => x.k === 'ex').s || 0) + '/' + (+W[p].items.find(x => x.k === 'ex').n || 0) : +W[p].items.length || 0}</span></button>`).join('') : window.isU && isU() ? '' : `<p class="note">${T('Nothing yet.', 'Hali yoʻq.')}</p>`}</div><div id="hwWp" style="margin-top:12px"></div>
      <h2>${T('Tasks', 'Vazifalar')}</h2>${(r.done || []).length ? (r.done || []).map((x, ix) => `<div class="card" style="margin-top:10px"><b>${+x.n || ''}-${T('lesson', 'dars')} · ${TI[x.task] || ''} ${esc(TN()[x.task] || x.task)}</b>${x.ck ? ` <span class="hwstc ck">✔ ${T('Checked', 'Tekshirildi')}</span>` : ''} <span class="note">${new Date(x.at).toLocaleString('ru-RU')}</span>
        ${(x.d.files || []).length ? `<div class="row" style="flex-wrap:wrap;gap:6px">${x.d.files.map((f, k) => `<button class="sm" data-fl="${esc(f)}">📎 ${T('File', 'Fayl')} ${k + 1}</button>`).join('')}</div>` : ''}${x.d.parts ? `<span class="note"> ${Object.entries(x.d.parts).map(([p, v]) => `Part ${esc(p)}: ${+v.s}/${+v.n}`).join(' · ')}</span>` : ''}
        ${x.task === 'sc' || x.task === 'wr' ? `${x.d.s ? `<span class="note"> · ${+x.d.s}%</span>` : ''}<p style="white-space:pre-wrap">${esc(x.d.text || '')}</p>` : x.task === 'sp' ? (x.d.v === 2 ? `<p class="note" style="margin:4px 0">${T('First answers', '1-javob')}: ${(x.d.b || []).map(v => v == null ? '–' : +v || 0).join(', ')} /5 · ${T('new from sample', 'namunadan yangi')}: ${(x.d.nw || []).map(v => v == null ? '–' : +v || 0).join(', ')}${x.d.nc ? ' · ⚠️ ' + T('some answers were not checked automatically', 'baʼzi javoblar avtomatik tekshirilmagan') : ''}</p>` : '') + (x.d.gone ? `<p class="note">${T('Recording deleted after 30 days.', 'Yozuv 30 kundan keyin oʻchirilgan.')}</p>` : `<div class="row" style="flex-wrap:wrap;gap:6px">${(x.d.paths || [x.d.path]).map((p, k, a) => `<button class="sm" data-au="${esc(p)}">▶ ${a.length > 1 ? (x.d.cue && k === a.length - 1 ? 'Part 2' : (k + 1) + '-' + T('question', 'savol')) : T('Listen', 'Tinglash') + ' · ' + (+x.d.sec || '') + 's'}</button>`).join('')}</div>`) : x.task === 'art' ? `<span class="note"> · ${esc(A.find(a => a.id === (x.d.id || ''))?.t || '')} ${+x.d.s || 0}/${+x.d.n || 0}</span>` : x.task === 'rd' || x.task === 'ls' ? x.d.parts ? '' : `<span class="note"> · Test ${+x.d.t || ''}, ${+x.d.p || ''}-${T('part', 'qism')}: ${+x.d.s || 0}/${+x.d.n || 0}</span>` : x.task === 'gr' || x.task === 'sh' || x.task === 'dc' ? `<span class="note"> · ${esc(x.d.id || '')} ${+x.d.s || 0}%</span>` : `<span class="note"> · ${+x.d.n || ''} ${T('words, passed', 'soʻz, topshirildi')}</span>`}
        <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><input data-ckc="${ix}" maxlength="500" value="${esc(x.ck?.c || '')}" placeholder="${T('Comment for the student (optional)', 'Oʻquvchiga izoh (ixtiyoriy)')}" style="flex:1;min-width:180px;margin:0"><button class="${x.ck ? '' : 'pri '}sm" data-ck="${ix}">✔ ${x.ck ? T('Save', 'Saqlash') : T('Checked', 'Tekshirildi')}</button>${x.ck ? `<button class="sm" data-cku="${ix}" title="${T('Remove the check', 'Tekshiruvni olib tashlash')}">✕</button>` : ''}</div></div>`).join('') : `<p class="note">${T('Nothing yet.', 'Hali yoʻq.')}</p>`}`;
    const ckSet = async (b, ix, on) => { const x = r.done[ix]; b.disabled = true;
      try { await rpc('hw_check_set', { pw: P(), p_sid: sid, p_lesson: x.lesson, p_task: x.task, p_c: app.querySelector(`[data-ckc="${ix}"]`).value.trim(), p_on: on }); alertBox('✅ ' + (on ? T('Marked as checked. The student sees it.', 'Tekshirildi deb belgilandi. Oʻquvchi buni koʻradi.') : T('Check removed.', 'Tekshiruv olib tashlandi.'))); RV.hwst(sid) }
      catch (e) { b.disabled = false; alertBox(sqlMissing(e) ? T('Run tools/hw_practice2.sql in Supabase first.', 'Avval Supabaseda tools/hw_practice2.sql ni ishga tushiring.') : errMsg(e)) } };
    app.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => ckSet(b, +b.dataset.ck, true));
    app.querySelectorAll('[data-cku]').forEach(b => b.onclick = () => ckSet(b, +b.dataset.cku, false));
    app.querySelectorAll('[data-fl]').forEach(b => b.onclick = async () => { b.disabled = true; try { const { url } = await fnCall({ fl: { pw: P(), path: b.dataset.fl } }); if (url) window.open(url, '_blank') } catch (e) { alertBox(botErr(e)) } b.disabled = false });
    app.querySelectorAll('[data-au]').forEach(b => b.onclick = async () => { b.disabled = true; try { const { url } = await fnCall({ au: { pw: P(), path: b.dataset.au } }); b.insertAdjacentHTML('afterend', `<audio controls autoplay src="${esc(url)}" style="width:100%;margin-top:6px"></audio>`); b.remove() } catch (e) { b.disabled = false; alertBox(botErr(e)) } });
    app.querySelectorAll('[data-wp]').forEach(b => b.onclick = async () => { const p = +b.dataset.wp, h = $('#hwWp'); h.innerHTML = '<p class="note">…</p>';
      const exi = W[p].items.find(x => x.k === 'ex'); if (exi) { try { const X = await exPage(p, true); if (!X) throw new Error(T('Exercises not available.', 'Mashqlar topilmadi.')); h.innerHTML = `<p><b>Workbook ${esc(X.code || '')}</b> · ${T('result', 'natija')}: <b>${+exi.s || 0}/${+exi.n || 0}</b> ${W[p].done ? '✅' : ''}</p><div></div>`; const R = HWX.render(h.lastElementChild, X, exi, { ro: true }); R.check(true); h.scrollIntoView({ behavior: 'smooth' }) } catch (e) { h.innerHTML = esc(errMsg(e)) } return }
      try { const [u] = await pageUrls([p], true); const ed = pageEditor(h, u, 'Admin', JSON.parse(JSON.stringify(W[p].items)), true); await ed.ready; h.scrollIntoView({ behavior: 'smooth' }) } catch (e) { h.innerHTML = esc(errMsg(e)) } });
  };
  /* syllabus editor */
  async function admSyl(h, lvIn) {
    const tm = AD.me, L0 = levelsOf(['Pre-Intermediate']), sv = lvIn || store.get('hwlv', ''), lv = sv && (lvIn || L0.includes(sv)) ? sv : L0[0] || 'Practice', levels = [...new Set([...L0, lv])];
    const mine = !tm || (AD.own || []).includes(lv); /* a teacher reads the shared syllabus and changes their own copy */
    h.innerHTML = '<p class="note">…</p>';
    let S; try { S = await rpc('hw_syl_get', { pw: P(), p_level: lv }) } catch (e) { h.innerHTML = `<div class="card">${esc(errMsg(e))}</div>`; return }
    const A = await arts(), V = await vocab();
    const has = (d, k) => ({ ls: d.px ? d.lp : d.ls, rd: d.px ? d.rp : d.rd, sc: d.px ? d.wt : d.sc || d.sp?.topic, sp: d.sp?.topic, vocab: d.vocab && d.vocab.length, vt: d.vt, wb: d.wb && d.wb.length, gr: d.gr, art: d.art })[k];
    const what = d => ['wb', 'ls', 'rd', 'sc', 'sp', 'vt', 'vocab', 'gr', 'art'].filter(k => has(d, k)).map(k => chip(kx({ d }, k), k === 'vocab' ? `${T('Words', 'Lugʻat')} (${d.vocab.length})` : k === 'vt' ? `Vocab test (Unit ${esc(vtU(d.vt))}, ${(V[d.vt] || []).length})` : k === 'wb' ? 'Workbook ' + esc((d.wbl || []).join(', ')) : k === 'ls' || k === 'rd' ? TN()[k] + (d.px ? ' ' + (k === 'ls' ? d.lp : d.rp).map(Number).join('+') : ` T${+d[k].t}/${+d[k].p}`) : k === 'sc' && (d.px || d.scw) ? 'Writing' : TN()[k])).join('');
    h.innerHTML = `<div class="row" style="flex-wrap:wrap;gap:8px"><label style="margin:0" for="hsL">${T('Level', 'Daraja')}</label><select id="hsL" style="width:auto;max-width:100%">${levels.map(l => `<option value="${esc(l)}" ${l === lv ? 'selected' : ''}>${esc(LV(l))}</option>`).join('')}<option value="+">+ ${T('new empty syllabus…', 'yangi boʻsh syllabus…')}</option></select>${mine ? `<button class="pri sm" id="hsN">+ ${T('Lesson', 'Dars')}</button>` : `<button class="pri sm" id="hsCp">${T('Make my own copy', 'Oʻz nusxamni olish')}</button>`}${tm && mine ? `<button class="sm" id="hsDr">🗑 ${T('Delete the syllabus', 'Syllabusni oʻchirish')}</button>` : ''}</div>
      ${tm && !mine ? `<p class="note">${T('This is the ready CEFRprep syllabus: it updates by itself. To change lessons, make your own copy and choose it in your group.', 'Bu CEFRprepning tayyor syllabusi, u oʻzi yangilanib turadi. Darslarni oʻzgartirmoqchi boʻlsangiz, nusxa oling va guruhingizda oʻsha nusxani tanlang.')}</p>` : ''}<div id="hsF"></div>
      ${S.length ? `<div class="hwls">${S.map(x => { const d = x.d || {}; return `<div class="card hwsr"><span class="hwtl" style="--hc:#7c3aed">${d.exam ? '📝' : +x.n}</span><span class="b"><b>${esc(d.t || (+x.n + '-' + T('lesson', 'dars')))}</b>${d.u ? `<span class="note">Unit ${esc(d.u)}</span>` : ''}<span class="hwks">${what(d) || `<span class="note">${d.exam ? T('Exam day: no homework', 'Imtihon kuni: vazifa yoʻq') : T('No tasks', 'Vazifa yoʻq')}</span>`}</span></span>${mine ? `<button type="button" class="hab" style="--hc:#7c3aed" data-se="${+x.n}" aria-label="${T('Edit lesson', 'Darsni tahrirlash')} ${+x.n}"><i>✏️</i></button>` : `<button type="button" class="hab" style="--hc:#0f766e" data-go="hwadm" data-id="v|${esc(lv)}" title="${T("Student's view", 'Oʻquvchi koʻzi bilan')}" aria-label="${T("Student's view", 'Oʻquvchi koʻzi bilan')}"><i>👁</i></button>`}</div>` }).join('')}</div>` : `<div class="card" style="margin-top:12px"><p style="margin:0">${T('No lessons yet. Press “+ Lesson”.', 'Hali dars yoʻq. «+ Dars» tugmasini bosing.')}</p></div>`}
      <p class="note">${T('Lessons already given keep showing the latest version.', 'Berib boʻlingan darslarda ham eng soʻnggi variant koʻrinadi.')}</p>`;
    const newLv = async (from, def) => { const v = ((await rdText(T('Name of the syllabus', 'Syllabus nomi'), def)) || '').trim(); if (!v) return admSyl(h, lv);
      try { const nl = tm ? await rpc('hw_syl_copy', { pw: P(), p_from: from, p_title: v }) : v; if (tm) { AD.own = [...(AD.own || []), nl]; await adm() } store.set('hwlv', nl); admSyl(h, nl); if (tm && from) alertBox('✅ ' + T('Your copy is ready. Choose it in the group settings (✏️).', 'Nusxangiz tayyor. Uni guruh sozlamasida (✏️) tanlang.')) } catch (e) { alertBox(errMsg(e)); admSyl(h, lv) } };
    ($('#hsL') || {}).onchange = e => { const v = e.target.value; if (v === '+') return newLv('', tm ? T('My syllabus', 'Mening syllabusim') : 'Intermediate'); store.set('hwlv', v); admSyl(h, v) };
    if ($('#hsCp')) $('#hsCp').onclick = () => newLv(lv, 'Practice 2');
    if ($('#hsDr')) $('#hsDr').onclick = async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Delete?', 'Oʻchirilsinmi?'); return } try { await rpc('hw_syl_drop', { pw: P(), p_level: lv }); store.set('hwlv', ''); await adm(); admSyl(h) } catch (er) { alertBox(errMsg(er)); admSyl(h, lv) } };
    /* a ready Practice lesson: its tasks are fixed sets, so only the name, which tasks are given, and the words change */
    const PXK = [['lp', 'ls', 'Listening'], ['rp', 'rd', 'Reading'], ['wt', 'sc', 'Writing'], ['sp', 'sp', 'Speaking'], ['vocab', 'vocab', 'Vocabulary'], ['gr', 'gr', T('Grammar', 'Grammatika')], ['art', 'art', T('Article', 'Maqola')]];
    const formPx = async (n, d) => {
      const f = $('#hsF'); let B = d; if (lv !== 'Practice') try { B = ((await rpc('hw_syl_get', { pw: P(), p_level: 'Practice' })) || []).map(x => x.d).find(x => x.px === d.px) || d } catch (e) { }
      f.innerHTML = `<form class="card" id="hsFF" style="margin-top:12px"><h3 style="margin-top:0">${esc(LV(lv))} · ${n}-${T('lesson', 'dars')}</h3>
        <label for="hsT">${T('Lesson name', 'Dars nomi')}</label><input id="hsT" name="t" maxlength="120" value="${esc(d.t || '')}">
        <label>${T('Homework tasks of this lesson', 'Shu dars uyga vazifalari')}</label><div class="row" style="flex-wrap:wrap;gap:8px">${PXK.filter(([k]) => k in B).map(([k, t, l]) => `<label class="pill" style="margin:0;cursor:pointer;min-height:40px"><input type="checkbox" name="k" value="${k}" ${k in d ? 'checked' : ''} style="width:auto;min-height:0"> ${TI[t]} ${l}</label>`).join('')}</div>
        ${lv === 'Practice' ? `<p class="note">${T('Careful: this is the shared syllabus. A task taken out here disappears for every group and teacher.', 'Diqqat: bu umumiy syllabus. Bu yerda olib tashlangan vazifa hamma guruh va ustozlardan ketadi.')}</p>` : ''}
        <label for="hsV">${T('Words: one per line, “word - translation”', 'Soʻzlar: har qatorga bittadan, «soʻz - tarjima»')}</label><textarea id="hsV" name="vocab" rows="8">${esc((d.vocab || B.vocab || []).map(w => w[0] + ' - ' + w[1]).join('\n'))}</textarea>
        <p class="note" id="hsE" role="alert" style="color:var(--red)"></p><div class="row" style="flex-wrap:wrap"><button class="pri">💾 ${T('Save', 'Saqlash')}</button><button type="button" id="hsC">${T('Cancel', 'Bekor qilish')}</button><button type="button" id="hsD" style="margin-left:auto">🗑 ${T('Delete lesson', 'Darsni oʻchirish')}</button></div></form>`;
      f.scrollIntoView({ behavior: 'smooth' }); bindForm(n);
      $('#hsFF').onsubmit = async e => { e.preventDefault(); const F = e.target, ks = [...F.querySelectorAll('[name=k]:checked')].map(x => x.value), w = words(F.vocab.value); if (!ks.length) return $('#hsE').textContent = T('Leave at least one task.', 'Kamida bitta vazifa qoldiring.'); if (w === null) return;
        if (ks.includes('vocab') && !w.length) return $('#hsE').textContent = T('Write the words or take the Vocabulary task out.', 'Soʻzlarni yozing yoki Vocabulary vazifasini olib tashlang.');
        const nd = Object.assign({}, B, d, { t: F.t.value.trim() }); PXK.forEach(([k]) => { if (!ks.includes(k)) delete nd[k]; else if (!(k in nd)) nd[k] = B[k] }); if (ks.includes('vocab')) nd.vocab = w;
        save(n, nd) };
    };
    const words = v => { const L = v.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const m = s.split(/\s+[-–—=]\s+|\t/); return [m[0].trim(), (m.slice(1).join(' - ') || '').trim()] });
      if (L.some(w => !w[1])) return $('#hsE').textContent = T('Each word needs a translation: “word - translation”.', 'Har bir soʻzga tarjima kerak: «soʻz - tarjima».'), null;
      if (L.length && L.length < 4) return $('#hsE').textContent = T('At least 4 words (the test has 4 answers).', 'Kamida 4 ta soʻz (testda 4 ta javob bor).'), null; return L };
    const save = async (n, nd) => { try { await rpc('hw_syl_save', { pw: P(), p_level: lv, p_n: n, p_d: nd && JSON.parse(JSON.stringify(nd)) }); if (AD.levels) AD.levels[lv] = AD.levels[lv] || 1; admSyl(h, lv) } catch (er) { const x = $('#hsE'); if (x) x.textContent = errT(er); else alertBox(errT(er)) } };
    const bindForm = n => { $('#hsC').onclick = () => $('#hsF').innerHTML = ''; if ($('#hsD')) $('#hsD').onclick = e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Delete?', 'Oʻchirilsinmi?'); return } save(n, null) } };
    const NUM = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), sel = (nm, L, v, lb) => `<select name="${nm}" aria-label="${lb}"><option value="">—</option>${L.map(x => `<option value="${x}" ${String(v) === String(x) ? 'selected' : ''}>${lb} ${x}</option>`).join('')}</select>`;
    const form = (n, d) => {
      if (d && d.px) return formPx(n, d);
      const f = $('#hsF'); d = d || {};
      f.innerHTML = `<form class="card" id="hsFF" style="margin-top:12px"><h3 style="margin-top:0">${esc(LV(lv))} · ${n}-${T('lesson', 'dars')}</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 14px">
        <div><label>Unit</label><input name="u" value="${esc(d.u || '')}" placeholder="1B/C"></div>
        <div><label>${T('Lesson aim', 'Dars maqsadi')}</label><input name="t" value="${esc(d.t || '')}"></div>
        ${tm ? '' : `<div><label>Workbook ${T('(codes or page numbers)', '(kodlar yoki bet raqami)')}</label><input name="wbl" value="${esc((d.wbl || []).join(', '))}" placeholder="1B, 1C"></div>
        <div><label>Vocabulary test (Unit)</label><select name="vt"><option value="">—</option>${Object.keys(V).filter(u => vtL(u) === vtOf(lv) || u === String(d.vt)).sort((a, b) => vtU(a) - vtU(b)).map(u => `<option value="${esc(u)}" ${String(d.vt) === u ? 'selected' : ''}>Unit ${esc(vtU(u))} (${V[u].length})</option>`).join('')}</select></div>`}
        <div><label>Listening</label><div class="row" style="flex-wrap:nowrap">${sel('lst', NUM(1, 70), d.ls?.t, 'Test')}${sel('lsp', NUM(1, 6), d.ls?.p, 'Part')}</div></div>
        <div><label>Reading</label><div class="row" style="flex-wrap:nowrap">${sel('rdt', NUM(1, 70), d.rd?.t, 'Test')}${sel('rdp', NUM(1, 5), d.rd?.p, 'Part')}</div></div>
        <div><label>${T('Grammar', 'Grammatika')}</label><select name="gr"><option value="">—</option>${Object.entries(GRT).filter(([k]) => /^g\d\d$/.test(k)).map(([k, l]) => `<option value="${k}" ${k === d.gr ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div><label>${T('B1 article', 'B1 maqola')}</label><select name="art"><option value="">—</option>${isStory(d.art) ? `<option value="${esc(d.art)}" selected>${T('Story', 'Hikoya')} ${esc(d.art)}</option>` : ''}${A.map(a => `<option value="${a.id}" ${a.id === d.art ? 'selected' : ''}>${esc(a.id + ' · ' + a.t)}</option>`).join('')}</select></div></div>
        <label>${T('Your words for this lesson: one per line, “word - translation”', 'Shu dars uchun soʻzlaringiz: har qatorga bittadan, «soʻz - tarjima»')}</label><textarea name="vocab" rows="5" placeholder="get on well with - yaxshi chiqishmoq">${esc((d.vocab || []).map(w => w[0] + ' - ' + w[1]).join('\n'))}</textarea>
        <label>Speaking: ${T('topic', 'mavzu')}</label><input name="spt" value="${esc(d.sp?.topic || '')}" placeholder="Talk about your last holiday">
        <label>Speaking: ${T('questions, one per line', 'savollar, har qatorga bittadan')}</label><textarea name="spq" rows="4">${esc((d.sp?.qs || []).join('\n'))}</textarea>
        <label>Script: ${T('task (optional)', 'topshiriq (ixtiyoriy)')}</label><input name="sc" value="${esc(d.sc || '')}" placeholder="${T('Write your own script for the speaking topic', 'Speaking mavzusi boʻyicha oʻz scriptingizni yozing')}">
        <label>${T('Model script (shown after the student hands in)', 'Namuna script (oʻquvchi topshirgandan keyin koʻrinadi)')}</label><textarea name="scm" rows="4">${esc(d.scm || '')}</textarea>
        <p class="note" id="hsE" style="color:var(--red)"></p><div class="row"><button class="pri">💾 ${T('Save', 'Saqlash')}</button><button type="button" id="hsC">${T('Cancel', 'Bekor qilish')}</button>${S.some(x => +x.n === +n) ? `<button type="button" id="hsD" style="margin-left:auto">🗑 ${T('Delete lesson', 'Darsni oʻchirish')}</button>` : ''}</div></form>`;
      f.scrollIntoView({ behavior: 'smooth' }); bindForm(n);
      $('#hsFF').onsubmit = async e => {
        e.preventDefault(); const F = e.target;
        const codes = (F.wbl ? F.wbl.value : '').replace(/(\d)\s+review/gi, '$1Review').split(/[,;\s]+/).filter(Boolean), pages = codes.map(c => wbCode(c, lv));
        if (pages.some(p => !p)) return $('#hsE').textContent = T('Workbook: use codes like 1A, 2B or page numbers.', 'Workbook: 1A, 2B kabi kod yoki bet raqamini yozing.');
        const vocab = words(F.vocab.value); if (vocab === null) return;
        const tp = (t, p) => F[t].value && F[p].value ? { t: +F[t].value, p: +F[p].value } : undefined;
        if (!!F.lst.value !== !!F.lsp.value || !!F.rdt.value !== !!F.rdp.value) return $('#hsE').textContent = T('Choose both the test and the part.', 'Testni ham, partni ham tanlang.');
        const nd = Object.assign({}, d, { u: F.u.value.trim(), t: F.t.value.trim(), wb: pages, wbl: codes.map(c => /^\d+$/.test(c) ? 'p' + c : wbLv(lv) ? wbLabel(wbCode(c, lv)) : c.toUpperCase()), vt: F.vt?.value || undefined, ls: tp('lst', 'lsp'), rd: tp('rdt', 'rdp'), gr: F.gr.value || (/^g\d\d$/.test(d.gr || '') ? undefined : d.gr), art: F.art.value || undefined, vocab: vocab.length ? vocab : undefined, sc: F.sc.value.trim() || undefined, scm: F.scm.value.trim() || undefined, sp: F.spt.value.trim() ? Object.assign({}, d.sp || {}, { topic: F.spt.value.trim(), qs: F.spq.value.split('\n').map(s => s.trim()).filter(Boolean) }) : undefined });
        save(n, nd);
      };
    };
    if ($('#hsN')) $('#hsN').onclick = () => form(Math.max(0, ...S.filter(x => !x.d?.exam).map(x => x.n)) + 1, null);
    h.querySelectorAll('[data-se]').forEach(b => b.onclick = () => { const x = S.find(y => y.n === +b.dataset.se); form(x.n, x.d) });
  }
  /* workbook upload: the zip with p001.webp … p081.webp */
  function admWb(h) {
    h.innerHTML = `<div class="card"><h2 style="margin-top:0">📗 Workbook ${T('pages', 'betlari')}</h2>
      <p>${T('The pages are kept in a private store: only group members (with their name on the page) and the admin can open them, through 15-minute links. Nothing is in the public site files.', 'Betlar yopiq omborda saqlanadi: faqat guruh aʼzolari (betda ismi bilan) va admin 15 daqiqalik havola orqali ochadi. Ochiq sayt fayllarida hech narsa yoʻq.')}</p>
      <label class="btn pri" style="display:inline-flex;margin:0">📦 ${T('Upload the workbook zip', 'Workbook zip faylini yuklash')}<input type="file" id="hwZ" accept=".zip,application/zip" class="hide"></label>
      <p class="note" id="hwZs"></p><div id="hwZp"></div></div>
      <div class="card"><h3 style="margin-top:0">${T('Check a page', 'Betni tekshirish')}</h3><div class="row"><input id="hwCp" type="number" min="1" max="${WB_N}" value="3" style="width:110px"><button id="hwCb">${T('Show', 'Koʻrsatish')}</button></div><div id="hwCv" style="margin-top:12px;max-width:600px"></div></div>`;
    $('#hwCb').onclick = async () => { const p = +$('#hwCp').value, v = $('#hwCv'); v.innerHTML = '…';
      const X = await exPage(p, true).catch(() => null);
      if (X) { v.innerHTML = `<p><b>Workbook ${esc(X.code || '')}</b> · ${T('exercises as the student sees them (try them):', 'mashqlar oʻquvchi koʻradigandek (sinab koʻring):')}</p><div></div><div class="row" style="margin-top:10px"><button class="pri" data-ck>${T('Check ✓', 'Tekshirish ✓')}</button><span class="note" data-r></span></div>`; const R = HWX.render(v.children[1], X, {}, { img: pageImg(p, true) }); v.querySelector('[data-ck]').onclick = () => { const r = R.check(true); v.querySelector('[data-r]').textContent = `${r.s}/${r.n}` + (r.empty ? ` · ${r.empty} ${T('empty', 'boʻsh')}` : '') }; return }
      try { delete HW.urls[p]; const [u] = await pageUrls([p], true); if (!u) throw new Error(T('Not uploaded.', 'Yuklanmagan.')); const ed = pageEditor(v, u, 'Admin', [], true); await ed.ready } catch (e) { v.innerHTML = '⚠️ ' + esc(errMsg(e)) } };
    ($('#hwZ') || {}).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const s = $('#hwZs');
      if (!window.JSZip) { s.textContent = T('Loading…', 'Yuklanmoqda…'); if (window.loadJSZip) await window.loadJSZip().catch(() => { }) }
      if (!window.JSZip) return s.textContent = T('Zip reader did not load. Refresh the page.', 'Zip oʻquvchi yuklanmadi. Sahifani yangilang.');
      let z; try { z = await JSZip.loadAsync(f) } catch (er) { return s.textContent = '⚠️ ' + er.message }
      const files = Object.values(z.files).filter(x => !x.dir && /(?:^|\/)p(\d{3})\.webp$/i.test(x.name)).sort((a, b) => a.name.localeCompare(b.name));
      if (!files.length) return s.textContent = T('No p001.webp … files in this zip.', 'Bu zipda p001.webp … fayllari yoʻq.');
      let ok = 0, bad = [];
      for (const x of files) {
        const p = +/p(\d{3})\.webp$/i.exec(x.name)[1]; s.textContent = `${T('Uploading', 'Yuklanmoqda')} ${ok + bad.length + 1}/${files.length}…`;
        try { const b64 = await x.async('base64'); await fnCall({ wbup: { pw: P(), page: p, b64 } }); ok++ } catch (er) { bad.push(p + ': ' + er.message) }
      }
      HW.urls = {};
      s.innerHTML = `✅ ${ok} ${T('pages uploaded', 'ta bet yuklandi')}.` + (bad.length ? `<br>⚠️ ${bad.map(esc).join('<br>')}` : '');
    };
  }
})();
