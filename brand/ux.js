/* CEFRprep "easy to follow" layer (2026-12-09), prep site only. Three signature features and a first-visit flow:
   - #welcome  5 short questions before sign-up → "your route" card → level test (data: mls_onb)
   - #level    level test: 3 short parts (Listening P2, Listening P5, Reading P3 of Test 3), ~20 min → 0–75 estimate (mls_lvl)
   - #map      level map: every Reading / Listening part, accuracy, points lost, the part that costs the most, next task
   - #mistakes mistake book: every wrong answer with its Uzbek explanation, asked again 1 → 3 → 7 days later (mls_mbook)
   - #today    "Bugungi 20 daqiqa": one button a day = 5 mistakes + 1 weak part + 5 words (mls_today)
   Attempts are recorded by wrapping rdResult / lsResult (mls_patt). A route (mls_route) strings tests together
   (level test, today) and shows a "next step" banner on top of each result page.
   Uses the main script's helpers (T, esc, app, go, store, ME, rdState, lsState, rdLoad, lsLoad …) at call time only. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const q$ = s => app.querySelector(s);
  const cv = () => window.__curView ? __curView() : 'home';
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const G = (k, d) => store.get(k, d), S = (k, v) => store.set(k, v);
  const lvOf = s => s == null ? '—' : s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : T('below B1', 'B1 dan past');
  const LVC = { C1: '#7c3aed', B2: '#2f6fd6', B1: '#14a39a' };
  const chip = l => `<span class="xlv" style="--c:${LVC[l] || '#9a6b00'}">${esc(l)}</span>`;
  const to75 = (c, n) => window.rl75 ? rl75(c, n) : Math.round(c / n * 75); /* one curve site-wide: brand/prep.js */
  const SKN = { r: 'Reading', l: 'Listening', w: 'Writing', s: 'Speaking' };
  const SKC = { r: '#2f6fd6', l: '#14a39a', w: '#e0702e', s: '#9b4fc4' };
  const SKI = { r: 'book-open', l: 'headphones', w: 'pen-line', s: 'mic' };
  /* label of an item: Reading / Listening "Part 3", Writing / Speaking items keep their own label in p ("Task 1.1", "Part 2") */
  const PL = x => x.s === 'w' || x.s === 's' ? String(x.p || '') : 'Part ' + x.p;
  const META = x => x.s === 'w' ? (x.t ? 'Test ' + x.t : '') : x.s === 's' ? T('practice feedback', 'mashq feedbacki') : `Test ${x.t} · ${T('Q', 'savol')} ${x.q}`;
  const PARTS = { r: [1, 2, 3, 4, 5], l: [1, 2, 3, 4, 5, 6] };
  const NQ = { r: { 1: 6, 2: 8, 3: 6, 4: 9, 5: 6 }, l: { 1: 8, 2: 6, 3: 4, 4: 5, 5: 6, 6: 6 } };
  const PN = (s, p) => { try { return s === 'r' ? rdPN(p) : lsPN(p) } catch (e) { return 'Part ' + p } };
  const MIN = { r: { 1: 6, 2: 10, 3: 9, 4: 14, 5: 10 }, l: { 1: 5, 2: 5, 3: 5, 4: 5, 5: 7, 6: 6 } };
  /* one short Uzbek strategy per part (shown on the map and in the mistake book) */
  const TIP = {
    r: {
      1: ['Look at the words around the gap: noun or verb, singular or plural? The answer is a word from the same text.', 'Boʻshliq atrofiga qarang: ot kerakmi yoki feʼl, birlikmi yoki koʻplik? Javob shu matndagi soʻz.'],
      2: ['Underline 2–3 needs of each person (time, price, place), then find the advert that meets ALL of them.', 'Har bir odamning 2–3 ta talabini (vaqt, narx, joy) belgilang va HAMMASIGA mos eʼlonni toping.'],
      3: ['Read the first and last sentence of the paragraph: the heading is its main idea, not one detail.', 'Paragrafning birinchi va oxirgi gapini oʻqing: sarlavha bitta detal emas, asosiy gʻoya.'],
      4: ['Questions follow the text order. True / False / No info: if the text does not say it, the answer is No info.', 'Savollar matn tartibida. True / False / No info: matnda aytilmagan boʻlsa, javob No info.'],
      5: ['Find the paragraph the summary covers first; then check the part of speech each gap needs.', 'Avval summary qaysi paragrafga tegishli ekanini toping, keyin har bir boʻshliqqa qaysi soʻz turkumi kerakligini aniqlang.'],
    },
    l: {
      1: ['Listen for the question word (How often, Where, Why…): the right reply answers exactly that.', 'Savol soʻziga quloq soling (How often, Where, Why…): toʻgʻri javob aynan shunga javob beradi.'],
      2: ['Before the audio, guess what each gap needs: a number, a name, a noun. Check the spelling.', 'Audiodan oldin har bir boʻshliqqa nima kerakligini taxmin qiling: son, ism yoki ot. Imloni tekshiring.'],
      3: ['Speakers often mention several options; the answer is what they finally say they feel or do.', 'Soʻzlovchilar bir nechta variantni tilga oladi; javob ular oxirida nima his qilishi yoki qilishi.'],
      4: ['Follow the speaker on the map from the start point: left, right, opposite, next to.', 'Xaritada boshlangʻich nuqtadan soʻzlovchining yoʻlidan boring: left, right, opposite, next to.'],
      5: ['Read the questions in the pause. The words you hear are usually not the same words as in the options.', 'Pauzada savollarni oʻqing. Eshitgan soʻzlaringiz odatda variantdagi soʻzlar bilan bir xil boʻlmaydi.'],
      6: ['The sentence on the page is a paraphrase; write the exact word you hear, usually 1–2 words.', 'Qogʻozdagi gap qayta ifodalangan; eshitgan soʻzni aynan yozing, odatda 1–2 soʻz.'],
    },
  };
  const tip = (s, p) => { const x = TIP[s] && TIP[s][p]; return x ? T(x[0], x[1]) : '' };

  /* ---------- attempts (per part) ---------- */
  function partsOf(s, E) {
    const t = E.t, out = {};
    if (s === 'r') { const ps = E.mode === 'mock' ? [1, 2, 3, 4, 5] : [E.part]; for (const p of ps) { const q = rdQs(p); out[p] = [q.filter(x => rdOk(t, x, E.ans[x])).length, q.length] } }
    else { const ps = E.mode === 'mock' ? t.parts : [t.parts[E.part - 1]]; for (const P of ps) { const q = lsQs(P); out[P.n] = [q.filter(x => lsOk(t, x, E.ans[x])).length, q.length] } }
    return out;
  }
  function attempts() { return G('patt', []) }
  /* per-part stats: the last 3 attempts of that part (any test), seeded from older best results */
  function stats(s) {
    const A = attempts().filter(a => a.s === s), R = {};
    for (const p of PARTS[s]) {
      const L = A.filter(a => a.P && a.P[p]).slice(-3).map(a => a.P[p]);
      if (!L.length) { const B = G(s === 'r' ? 'rdbest' : 'lsbest', {}); for (const k in B) { const [, m, pp] = k.split(':'); if (m === 'part' && +pp === p && B[k] && B[k].n) L.push([B[k].c, B[k].n]) } }
      if (!L.length) { R[p] = null; continue }
      const c = L.reduce((x, y) => x + y[0], 0), n = L.reduce((x, y) => x + y[1], 0), nq = Math.round(n / L.length) || NQ[s][p];
      const acc = n ? c / n : 0;
      R[p] = { acc, k: L.length, nq };
    }
    /* points a part costs on the 0–75 scale: the site-wide curve window.rl75 (not linear 75/35), measured from this
       student's own estimated raw score in the skill → "fix this part and your estimate goes up by about N" */
    const known = PARTS[s].filter(p => R[p]), avg = known.length ? known.reduce((x, p) => x + R[p].acc, 0) / known.length : 0;
    let raw = 0; for (const p of PARTS[s]) raw += (R[p] ? R[p].acc : avg) * NQ[s][p];
    for (const p of known) { const miss = (1 - R[p].acc) * NQ[s][p]; R[p].lost = Math.max(0, to75(Math.min(35, raw + miss), 35) - to75(raw, 35)) }
    return R;
  }
  function est(s) {
    const R = stats(s), known = PARTS[s].filter(p => R[p]);
    if (!known.length) return null;
    const avg = known.reduce((x, p) => x + R[p].acc, 0) / known.length;
    let e = 0; for (const p of PARTS[s]) e += (R[p] ? R[p].acc : avg) * NQ[s][p];
    return { v: to75(e, 35), known: known.length, all: PARTS[s].length };
  }
  function weakest() {
    let best = null;
    for (const s of ['r', 'l']) { const R = stats(s); for (const p of PARTS[s]) { const x = R[p]; if (x && (!best || x.lost > best.lost)) best = { s, p, ...x } } }
    return best;
  }
  /* a part to practise when there is no data yet: from the "hardest skill" answer, else Reading Part 1 */
  function firstPick() {
    const o = G('onb', null), h = (o && o.hard) || [];
    if (h.includes('l') && !h.includes('r')) return { s: 'l', p: 2 };
    return { s: 'r', p: h.includes('r') ? 3 : 1 };
  }

  /* ---------- mistake book ---------- */
  const MB = () => G('mbook', { items: {}, done: 0 });
  const BOX = [1, 3, 7];
  const clip = (x, n) => { x = String(x || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x };
  const strip = x => String(x || '').replace(/<[^>]+>/g, ' ');
  /* the question text and its options, taken from the test data */
  function qInfo(s, t, q) {
    const P = s === 'r' ? t.parts[rdPartOf(q) - 1] : lsPartOf(t, q);
    let text = '', opts = null, mode = 'type';
    const find = (o, up) => {
      if (!o || typeof o !== 'object') return null;
      if (Array.isArray(o)) { for (const x of o) { const r = find(x, up); if (r) return r } return null }
      if (+o.n === q && (o.text || o.opts)) return { o, up };
      for (const k in o) if (k !== 'words' && k !== 'script' && typeof o[k] === 'object') { const r = find(o[k], o.opts || o.heads ? o : up); if (r) return r }
      return null;
    };
    const hit = find(P, P);
    if (hit) { text = hit.o.text || ''; opts = hit.o.opts || (hit.up && (hit.up.opts || hit.up.heads)) || P.opts || P.heads || null }
    if (!text) { const all = []; const walk = o => { if (typeof o === 'string') all.push(o); else if (o && typeof o === 'object') for (const k in o) if (k !== 'words' && k !== 'script') walk(o[k]) }; walk(P);
      const src = all.find(x => x.includes('{{' + q + '}}'));
      if (src) { const i = src.indexOf('{{' + q + '}}'), a = Math.max(src.lastIndexOf('.', i - 1), src.lastIndexOf('?', i - 1), src.lastIndexOf('!', i - 1)) + 1; let b = src.slice(i).search(/[.?!](\s|$)/); b = b < 0 ? src.length : i + b + 1;
        text = src.slice(a, b).replace('{{' + q + '}}', '_____').replace(/\{\{\d+\}\}/g, '…') } }
    const A = t.ans[q] || {};
    if (s === 'l' && P && P.type === 'reply') text = T('You hear: ', 'Siz eshitasiz: ') + (A.ev || '').replace(/^[“"]|[”"]$/g, '');
    if (opts && opts.length) mode = 'pick';
    if (s === 'r' && typeof rdTF === 'function' && rdTF(t, q)) { mode = 'pick'; opts = [{ k: 'TRUE', text: 'True' }, { k: 'FALSE', text: 'False' }, { k: 'NOT GIVEN', text: 'No info' }].filter(o => (t.ans[q].a || []).length) }
    if (P && P.type === 'map') { mode = 'reveal'; opts = null }
    if (s === 'r' && P && P.type === 'head') text = clip(strip(text), 420);
    return { x: clip(strip(text), 520), o: opts ? opts.slice(0, 12).map(o => ({ k: String(o.k), text: clip(strip(o.text), 150) })) : null, mode, type: P && P.type };
  }
  function bookAdd(s, E, wrong, right) {
    const B = MB(), t = E.t, now = Date.now(), day = DAY();
    for (const q of wrong) {
      const id = s + ':' + t.id + ':' + q, A = t.ans[q] || {}, inf = qInfo(s, t, q), part = s === 'r' ? rdPartOf(q) : lsPartOf(t, q).n;
      const show = s === 'r' ? rdShow : lsShow, ans = s === 'r' ? rdAns : lsAns;
      B.items[id] = { s, t: t.id, q, p: part, x: inf.x, o: inf.o, mode: inf.mode, a: A.a || [], y: clip(show(t, q, E.ans[q]) || '—', 120), ra: clip(ans(t, q), 160), uz: clip(A.uz || '', 700), ev: clip(A.evuz ? A.ev + ' — ' + A.evuz : A.ev || '', 300), at: now, box: 0, due: day + 1, miss: ((B.items[id] || {}).miss || 0) + 1 };
    }
    let fixed = 0;
    for (const q of right) { const id = s + ':' + t.id + ':' + q; if (B.items[id]) { delete B.items[id]; B.done = (B.done || 0) + 1; fixed++ } }
    const ids = Object.keys(B.items); if (ids.length > 200) ids.sort((a, b) => B.items[a].at - B.items[b].at).slice(0, ids.length - 200).forEach(k => delete B.items[k]);
    S('mbook', B); return fixed;
  }
  /* Writing / Speaking feedback mistakes → the same book. L = [{y: wrong, ra: correct, uz: why}] */
  window.uxBookAddX = function (s, label, t, L) {
    const B = MB(), now = Date.now(), day = DAY(); let n = 0;
    for (const m of L || []) {
      const y = clip(m.y, 160), ra = clip(m.ra, 200); if (!y || !ra || y === ra) continue;
      let h = 0; for (const c of s + y.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const id = s + ':' + h.toString(36);
      if (B.items[id]) continue;
      B.items[id] = { s, t: t || '', q: 0, p: label || '', x: T('Correct this: ', 'Toʻgʻrilang: ') + y, o: null, mode: 'reveal', a: [ra], y, ra, uz: clip(m.uz || '', 500), ev: '', at: now + n, box: 0, due: day + 1, miss: 1 }; n++;
    }
    const ids = Object.keys(B.items); if (ids.length > 200) ids.sort((a, b) => B.items[a].at - B.items[b].at).slice(0, ids.length - 200).forEach(k => delete B.items[k]);
    if (n) S('mbook', B); return n;
  };
  const dueList = () => { const B = MB(), d = DAY(); return Object.entries(B.items).filter(([, x]) => x.due <= d).sort((a, b) => a[1].due - b[1].due || a[1].at - b[1].at) };

  /* ---------- routes (level test, today) ---------- */
  const LEVEL = [{ s: 'l', t: 3, p: 2 }, { s: 'l', t: 3, p: 5 }, { s: 'r', t: 3, p: 3 }];
  const stepGo = st => [st.s === 'r' ? 'rtest' : 'ltest', `${st.t}|part|${st.p}`];
  const stepName = st => `${SKN[st.s]} · Part ${st.p}`;
  function startRoute(k, steps) {
    /* guests sign up first and then see the level-test intro (not a running Listening part): RV.level is gated in brand/guide.js */
    if (k === 'level' && !(window.ME && ME()) && !(window.isT && isT())) { try { localStorage.removeItem('mls_route') } catch (e) { } return go('level') }
    S('route', { k, steps, i: 0, res: [], at: Date.now() }); const [v, id] = stepGo(steps[0]); go(v, id) }
  function routeAfter(s, E, part) {
    const R = G('route', null); if (!R || !R.steps || R.i >= R.steps.length || Date.now() - R.at > 7 * 864e5) return null;
    const st = R.steps[R.i]; if (st.s !== s || +st.t !== +E.t.id || E.mode !== 'part' || +st.p !== +E.part) return null;
    R.res.push(part[E.part]); R.i++; S('route', R); return R;
  }
  function finishLevel(R) {
    const c = R.res.reduce((x, y) => x + y[0], 0), n = R.res.reduce((x, y) => x + y[1], 0);
    const v = to75(n ? c / n * 35 : 0, 35); S('lvl', { v, lv: lvOf(v), c, n, at: Date.now(), parts: R.res });
    try { localStorage.removeItem('mls_route') } catch (e) { }
    return v;
  }
  function banner(html) { const b = document.createElement('div'); b.className = 'card ubn'; b.innerHTML = html; const w = app.firstElementChild; (w || app).insertBefore(b, w ? w.firstChild : null) }

  /* wrap the result pages: record the attempt once, fill the mistake book, advance a route */
  const seen = new Set();
  function afterResult(s) {
    const E = s === 'r' ? (typeof RD !== 'undefined' && RD.E) : (typeof LS !== 'undefined' && LS.E); if (!E || !E.rev || !E.when) return;
    const key = s + E.t.id + ':' + E.when; let R = null, fixed = 0;
    if (!seen.has(key)) {
      seen.add(key);
      const part = partsOf(s, E), qs = s === 'r' ? rdQsOf(E) : lsQsOf(E), ok = q => s === 'r' ? rdOk(E.t, q, E.ans[q]) : lsOk(E.t, q, E.ans[q]);
      const A = attempts(); A.push({ s, t: E.t.id, m: E.mode, at: E.when, P: part }); S('patt', A.slice(-300));
      const blank = q => { const v = E.ans[q]; return v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.filter(x => x != null && String(x).trim()).length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) };
      /* a question left empty is not a mistake to learn from: it stays out of the book */
      try { fixed = bookAdd(s, E, qs.filter(q => !ok(q) && !blank(q)), qs.filter(ok)) } catch (e) { console.warn('mbook', e) }
      R = routeAfter(s, E, part);
      if (R && R.k === 'today' && R.i >= R.steps.length) { todayMark(1); try { localStorage.removeItem('mls_route') } catch (e) { } }
      afterResult.last = { key, R, fixed, wrong: qs.filter(q => !ok(q) && !blank(q)).length, empty: qs.filter(q => !ok(q) && blank(q)).length };
    } else if (afterResult.last && afterResult.last.key === key) ({ R, fixed } = afterResult.last);
    const L = afterResult.last && afterResult.last.key === key ? afterResult.last : {};
    if (R && R.k === 'level') {
      if (R.i < R.steps.length) { const nx = R.steps[R.i], [v, id] = stepGo(nx);
        banner(`<div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${T('Level test', 'Daraja testi')}: ${R.i}/${R.steps.length} ${T('done', 'tayyor')}</b><small>${T('Next', 'Keyingisi')}: ${stepName(nx)} · ~${MIN[nx.s][nx.p]} ${T('min', 'daq')}</small></span><button class="pri" data-go="${v}" data-id="${id}">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button></div>`) }
      else { const v = finishLevel(R); banner(`<div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${T('Level test finished!', 'Daraja testi tugadi!')}</b><small>${T('Your estimated score', 'Taxminiy balingiz')}: ${v}/75 · ${esc(lvOf(v))}</small></span><button class="pri" data-go="level">${T('See my result', 'Natijani koʻrish')} ${I('arrow-right')}</button></div>`) }
    } else if (R && R.k === 'today') {
      banner(`<div class="ubr"><span class="ubi">${I('zap')}</span><span><b>${T('Today\'s 20 minutes', 'Bugungi 20 daqiqa')}: ${todayDone()}/3</b><small>${T('The part is done. Keep going.', 'Part bajarildi. Davom eting.')}</small></span><button class="pri" data-go="today">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button></div>`);
    } else if (L.wrong || L.fixed || L.empty) {
      const em = L.empty ? T(`${L.empty} left empty (not added to the book)`, `${L.empty} ta savol boʻsh qoldi (daftarga qoʻshilmadi)`) : '';
      banner(`<div class="ubr"><span class="ubi">${I('notebook-pen')}</span><span><b>${L.wrong ? T(`${L.wrong} mistakes went to your mistake book`, `${L.wrong} ta xato Xato daftariga tushdi`) : ''}${L.wrong && L.fixed ? ' · ' : ''}${L.fixed ? T(`${L.fixed} fixed`, `${L.fixed} tasi tuzatildi`) : ''}${!L.wrong && !L.fixed ? em : ''}</b><small>${L.wrong && em ? em + '. ' : ''}${L.wrong || L.fixed ? T('They come back in a few days until you get them right.', 'Ular toʻgʻri javob bermaguningizcha bir necha kundan keyin qaytib keladi.') : T('Next time try every question: a guess is better than an empty box.', 'Keyingi safar har bir savolga javob bering: taxmin boʻsh joydan yaxshiroq.')}</small></span><button data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button></div>`);
    }
  }
  function wrapResult(name, s) { const o = window[name]; if (typeof o !== 'function' || o.__ux) return; const f = function () { const r = o.apply(this, arguments); try { afterResult(s) } catch (e) { console.warn('ux', e) } return r }; f.__ux = 1; window[name] = f }

  /* ---------- today ---------- */
  function todayState() { const d = DAY(); let x = G('today', null); if (!x || x.d !== d) x = { d, s: [0, 0, 0] }; return x }
  function todayMark(i) { const x = todayState(); x.s[i] = 1; S('today', x); if (x.s.every(Boolean) && window.prepCelebrate) setTimeout(() => prepCelebrate(1, T('Today\'s 20 minutes done', 'Bugungi 20 daqiqa bajarildi')), 300) }
  const todayDone = () => todayState().s.filter(Boolean).length;
  window.uxToday = () => ({ done: todayDone(), d: todayState() });

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.uw{max-width:760px;margin:0 auto}.uw.wide{max-width:1000px}
.uob{max-width:620px;margin:2vh auto 0}
.uprog{display:flex;gap:6px;margin:4px 0 18px}.uprog i{flex:1;height:6px;border-radius:99px;background:var(--line)}.uprog i.on{background:var(--acc)}
.uobh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.uobh button{min-height:36px;padding:4px 10px;border:0;background:none;color:var(--mut)}
.uob h1{font-size:clamp(26px,4vw,34px);margin:0 0 6px}.uob .sub{color:var(--mut);margin:0 0 18px;font-size:16px}
.uopts{display:grid;gap:10px}.uopts.two{grid-template-columns:1fr 1fr}
.uopt{display:flex;gap:14px;align-items:center;text-align:left;padding:14px 16px;border:1.5px solid var(--line);border-radius:16px;background:var(--card);min-height:64px;font-weight:500;width:100%}
.uopt:hover{border-color:color-mix(in srgb,var(--acc) 60%,var(--line))}
.uopt.on{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 12%,var(--card));box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 22%,transparent)}
.uopt .oi{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--soft);color:var(--ink);font-size:20px}
.uopt b{display:block;font-size:16.5px;color:var(--ink)}.uopt small{display:block;color:var(--mut);font-size:14px;margin-top:2px;line-height:1.35}
.uopt .ck{margin-left:auto;flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;color:transparent}
.uopt.on .ck{background:var(--acc);border-color:var(--acc);color:var(--acc-ink)}
.ugo{width:100%;margin-top:18px}
.uobd{padding:16px}.uobd label{display:block;font-weight:700;margin-bottom:8px}.uobd input{width:100%;font-size:18px;min-height:52px}.uobd .note{margin:10px 0 0}
.usum{border-radius:20px;padding:18px;background:linear-gradient(135deg,var(--hero),#173f6b);color:#fff;margin:6px 0 16px}
.usum .ut{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#9fe9c6}
.usum h2{color:#fff;margin:6px 0 12px;font-size:20px}
.ugr{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ugr div{background:rgba(255,255,255,.09);border-radius:12px;padding:10px 12px}.ugr small{display:block;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#a9bcd1}.ugr b{font-size:16px}
.usteps{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.usteps li{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.usteps .n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:var(--soft);color:var(--ink);font-size:14px}
.usteps li.ok .n{background:var(--acc);color:var(--acc-ink)}.usteps li.cur{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 18%,transparent)}
.usteps b{display:block;font-size:16px}.usteps small{display:block;color:var(--mut);font-size:14px;margin-top:2px;line-height:1.35}
.usteps .act{margin-left:auto;flex:none;align-self:center}
.ubn{margin:0 0 14px;padding:12px 14px;border:1.5px solid var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--card))}
.ubr{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.ubr>span:nth-child(2){flex:1;min-width:200px}.ubr b{display:block;font-size:16px}.ubr small{display:block;color:var(--mut);font-size:14px}
.ubi{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--acc);color:var(--acc-ink);font-size:20px}
.umap{display:grid;gap:8px}
.umr{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,2fr) auto;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:var(--card)}
.umr .pn{font-size:14.5px;line-height:1.25}.umr .pn b{display:block;font-size:15px}.umr .pn small{color:var(--mut);font-size:12.5px}
.umb{height:12px;border-radius:99px;background:color-mix(in srgb,var(--mut) 16%,transparent);overflow:hidden}.umb i{display:block;height:100%;border-radius:99px;background:var(--c)}
.umr .pv{font-weight:800;font-size:15px;text-align:right;min-width:64px}.umr .pv small{display:block;font-weight:600;color:var(--mut);font-size:12px}
.umr.weak{border-color:#e5484d;box-shadow:0 0 0 3px rgba(229,72,77,.12)}
.umr.na .pv{color:var(--mut);font-weight:600}
.utiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0 18px}
.utile{border:1px solid var(--line);border-radius:16px;padding:12px;background:var(--card)}.utile small{display:flex;gap:6px;align-items:center;color:var(--mut);font-weight:700;font-size:13px}.utile b{display:block;font-size:26px;margin-top:4px}.utile b small{display:inline;font-size:14px}
.uweak{border:0;background:linear-gradient(135deg,#fff1f1,#ffe4e4);border-radius:20px;padding:18px;margin:0 0 16px}
html[data-pt=dark] .uweak{background:linear-gradient(135deg,#3a1c22,#2a1519)}
.uweak .ut{color:#c0392b;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
html[data-pt=dark] .uweak .ut{color:#ff8d8d}
.uweak h2{margin:6px 0 4px;font-size:21px}.uweak p{margin:6px 0}
.uq{padding:18px}.uq .uqh{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;color:var(--mut);font-size:13px;font-weight:700}
.uq .uqx{font-size:18px;line-height:1.5;margin:12px 0;font-weight:600}
.uq .uqo{display:grid;gap:8px}.uq .uqo button{justify-content:flex-start;text-align:left;font-weight:500;min-height:46px;padding:8px 12px;gap:10px}
.uq .uqo button b{flex:none;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;background:var(--soft)}
.uq .uqo button.good{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,var(--card))}.uq .uqo button.bad{border-color:var(--red);background:color-mix(in srgb,var(--red) 12%,var(--card))}
.uq .uqo button.good,.uq .uqo button.good:disabled{border-color:var(--ok)!important;background:color-mix(in srgb,var(--ok) 22%,transparent)!important;opacity:1}.uq .uqo button.bad,.uq .uqo button.bad:disabled{border-color:var(--red)!important;background:color-mix(in srgb,var(--red) 20%,transparent)!important;opacity:1}
.uq .ufb{margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--soft);line-height:1.5}
.uq input{font-size:18px}
.umi{padding:14px 16px}.umi .uqh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--mut);font-weight:700}
.umi .x{margin:8px 0;font-weight:600;line-height:1.45}.umi .ya{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:15px}
.umi .ya s{color:var(--red)}.umi .ya b{color:var(--ok)}.umi details{margin-top:8px}.umi summary{cursor:pointer;color:var(--blue-d);font-weight:700;font-size:14px}
.utag{display:inline-flex;gap:4px;align-items:center;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:800;color:#fff;background:var(--c)}
.uempty{text-align:center;padding:26px 18px}.uempty .ubi{margin:0 auto 10px;width:56px;height:56px;font-size:28px}
.uchips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}.uchips button{min-height:36px;padding:4px 14px;border-radius:99px;font-size:14px}.uchips button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.uring{--p:0;width:92px;height:92px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--acc) calc(var(--p)*1%),color-mix(in srgb,var(--mut) 18%,transparent) 0);flex:none}
.uring b{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;background:var(--card);font-size:22px}
.ulv .ulvok{display:flex;gap:8px;align-items:center;margin:0 0 12px;padding:10px 14px;border-radius:14px;background:color-mix(in srgb,var(--acc) 12%,var(--card));border:1px solid color-mix(in srgb,var(--acc) 45%,var(--line));font-weight:600;font-size:15px}
.ulv .ulvok svg{flex:none;color:var(--ok)}
.ulvf{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:8px}.ulvf li{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.45}.ulvf li svg{flex:none;width:20px;height:20px;margin-top:1px;color:var(--mut)}
.ulveta{display:flex;gap:14px;align-items:center;margin-top:14px;padding:16px 18px}.ulveta>div{flex:1;min-width:0}.ulveta .note{margin:4px 0 0;font-size:14.5px;line-height:1.45}
.ulvw{display:block;font-size:clamp(22px,6vw,28px);font-weight:800;letter-spacing:-.02em;line-height:1.15}.ulvw small{font-size:15px;font-weight:700;color:var(--mut)}
.ulv #lvPlan{margin-top:16px}
.ulvd{margin-top:14px;padding:12px 16px}.ulvd summary{cursor:pointer;font-weight:700;min-height:28px;display:flex;align-items:center}.ulvd .usteps{margin-top:12px}
.ulvl{text-align:center;margin-top:16px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;align-items:center}.ulvl a{display:inline-flex;gap:5px;align-items:center;min-height:32px}.ulvl svg{width:16px;height:16px}
.uwc{display:grid;gap:10px}.uwc .card{padding:14px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center;cursor:pointer}.uwc .card b{font-size:18px}.uwc .card span{color:var(--mut)}
.uwc .card.op span{color:var(--ink);font-weight:700}
@media(max-width:560px){.usteps li{flex-wrap:wrap}.usteps li>span:nth-child(2){flex:1 1 calc(100% - 50px);min-width:0}.usteps .act{margin-left:42px;align-self:auto}}
@media(max-width:760px){.uopts.two{grid-template-columns:1fr}.utiles{grid-template-columns:1fr 1fr}.umr{grid-template-columns:1fr auto;gap:6px 10px}.umr .umb{grid-column:1/-1;grid-row:2}.ugr{grid-template-columns:1fr 1fr}}
`;
  document.head.appendChild(st);

  /* =====================================================================
     1. first visit (guests from the landing "Bepul boshlash"; 2026-12-21 rework with ideas from a competitor review):
        target → exam date (sets mls_exam: the home "Imtihongacha N kun" chip) → "Nima xalaqit beryapti?" → minutes a day
        → name → 6-question mini check (explanation after each answer) → weak spots → plan card with the student's name
        → level test (sign-up first for guests, brand/guide.js). All kept in mls_onb / mls_onbd / mls_onbi (synced keys).
        No pledge screen, no timers, no pop-ups: one page at a time.
     ===================================================================== */
  const s2d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5), d2s = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const exLeft = ex => { if (!ex || !/^\d{4}-\d\d-\d\d$/.test(ex)) return null; const n = s2d(ex) - DAY(); return n >= 0 && n <= 400 ? n : null };
  const whenOf = n => n == null ? '0' : n <= 31 ? '1' : n <= 92 ? '3' : '6';
  const firstName = s => String(s || '').trim().split(/\s+/)[0] || '';
  const OBQ = () => [
    { k: 'target', h: T('Which level do you need?', 'Qaysi daraja kerak?'), sub: T('On the 0–75 Multilevel scale.', 'Multilevel 0–75 ballik shkalasi boʻyicha.'), o: [
      ['B1', 'flag', 'B1', T('38–50 points', '38–50 ball')], ['B2', 'flag', 'B2', T('51–64 points', '51–64 ball')], ['C1', 'trophy', 'C1', T('65–75 points', '65–75 ball')], ['?', 'circle-help', T('Not sure yet', 'Hali bilmayman'), T('The level test will show where you are', 'Daraja testi qayerdaligingizni koʻrsatadi')]] },
    { k: 'exam', date: 1, h: T('When is your exam?', 'Imtihoningiz qachon?'), sub: T('We count the days for you and plan the pace.', 'Kunlarni sanab boramiz va shunga qarab surʼatni tanlaymiz.') },
    { k: 'hard', multi: 1, h: T('What is holding you back?', 'Nima xalaqit beryapti?'), sub: T('Pick one or more. Your plan starts from this.', 'Bittasini yoki bir nechtasini tanlang. Rejangiz shundan boshlanadi.'), o: [
      ['r', 'book-open', T('Reading takes too long', 'Reading uzoq vaqt oladi'), ''], ['l', 'headphones', T('I miss things in Listening', 'Listeningda eshitmay qolaman'), ''], ['w', 'pen-line', T('I don\'t know how to write the tasks', 'Writingni qanday yozishni bilmayman'), ''], ['s', 'mic', T('I freeze in Speaking', 'Speakingda gapira olmay qolaman'), ''],
      ['g', 'ruler', T('Grammar mistakes', 'Grammatik xatolar'), ''], ['v', 'a-large-small', T('Too few words', 'Soʻz boyligim kam'), ''], ['t', 'hourglass', T('Not enough time in the exam', 'Imtihonda vaqt yetmaydi'), ''], ['m', 'repeat', T('I can\'t study every day', 'Har kuni muntazam oʻqiy olmayman'), '']] },
    { k: 'mins', h: T('How much time a day can you study?', 'Kuniga qancha vaqt ajrata olasiz?'), sub: T('Even 20 minutes a day works if it is every day.', 'Har kuni boʻlsa, 20 daqiqa ham natija beradi.'), o: [
      ['15', 'clock', T('15–20 minutes', '15–20 daqiqa'), T('One short session', 'Bitta qisqa mashgʻulot')], ['30', 'clock', T('About 30 minutes', '30 daqiqa atrofida'), T('A session and one extra part', 'Mashgʻulot va yana bitta part')], ['60', 'clock', T('An hour or more', '1 soat va undan koʻp'), T('Daily session plus a full mock each week', 'Har kungi mashgʻulot va haftada bitta toʻliq mock')]] },
    { k: 'name', text: 1, h: T('What is your name?', 'Ismingiz nima?'), sub: T('We put it on your plan.', 'Rejangizga yozib qoʻyamiz.') },
  ];
  const HN = () => ({ r: 'Reading', l: 'Listening', w: 'Writing', s: 'Speaking', g: T('Grammar', 'Grammatika'), v: T('Vocabulary', 'Soʻz boyligi'), t: T('Timing', 'Vaqt'), m: T('Daily habit', 'Har kungi odat') });
  /* one line of advice per "what is holding you back" answer, shown on the plan card (max 2) */
  const ADV = () => ({
    r: T('Reading: one part a day, questions first, then the text.', 'Reading: kuniga bitta part, avval savollar, keyin matn.'),
    l: T('Listening: read the questions in the pause and guess the answer type.', 'Listening: pauzada savollarni oʻqing va javob turini taxmin qiling.'),
    w: T('Writing: learn the task plan, then get a free check.', 'Writing: vazifa rejasini oʻrganing, keyin bepul tekshiruvdan oʻting.'),
    s: T('Speaking: answer out loud every day, even for one minute.', 'Speaking: har kuni ovoz chiqarib javob bering, hatto 1 daqiqa boʻlsa ham.'),
    g: T('Grammar: every wrong answer goes to your mistake book with an Uzbek explanation.', 'Grammatika: har bir xato javob oʻzbekcha izoh bilan Xato daftaringizga tushadi.'),
    v: T('Words: 5 new words a day in "Today\'s 20 minutes".', 'Soʻzlar: «Bugungi 20 daqiqa» da kuniga 5 ta yangi soʻz.'),
    t: T('Timing: practise parts with the timer on, like in the exam.', 'Vaqt: partlarni imtihondagidek taymer bilan ishlang.'),
    m: T('Habit: one button a day, 20 minutes. Your streak keeps you going.', 'Odat: kuniga bitta tugma, 20 daqiqa. Seriyangiz sizni ushlab turadi.'),
  });
  /* the mini check: 6 short questions in the exam's style, written for this screen only (not taken from any test) */
  const MQ = () => [
    { s: 'g', tag: T('Grammar', 'Grammatika'), x: 'If I ___ more time last year, I would have passed the exam.', o: ['had', 'had had', 'have had', 'would have'], a: 1,
      e: T('Past condition: If + had + V3, … would have + V3. So "had had".', 'Oʻtgan zamon shart gapi: If + had + V3 …, would have + V3. Shuning uchun «had had».') },
    { s: 'r', tag: 'Reading · Part 1', ctx: 'The library opens at nine, but most students only arrive after lunch.', x: 'Because of this, the reading room is usually ___ in the morning.', o: ['quiet', 'crowded', 'closed', 'noisy'], a: 0,
      e: T('The clue is in the sentence before the gap: students come after lunch, so the morning is quiet.', 'Kalit boʻshliqdan oldingi gapda: talabalar tushlikdan keyin keladi, demak ertalab xona jim (quiet).') },
    { s: 'v', tag: T('Vocabulary', 'Soʻz boyligi'), x: 'Please ___ attention to the instructions before you start.', o: ['make', 'take', 'pay', 'give'], a: 2,
      e: T('"Pay attention" is a fixed phrase (collocation). We don\'t say "make / take attention".', '«Pay attention» turgʻun birikma (collocation). «make / take attention» deyilmaydi.') },
    { s: 'l', tag: 'Listening · Part 2', x: T('You hear: "The course starts on the thirteenth, not the thirtieth as the leaflet says." Which date do you write?', 'Siz eshitasiz: "The course starts on the thirteenth, not the thirtieth as the leaflet says." Qaysi sanani yozasiz?'), o: ['3rd', '13th', '30th', '31st'], a: 1,
      e: T('Two dates are heard and one is corrected ("not the thirtieth"). Listen for the stress: thirTEEN vs THIRty.', 'Ikki sana aytiladi, biri rad etiladi («not the thirtieth»). Urgʻuga quloq soling: thirTEEN (13) va THIRty (30).') },
    { s: 'r', tag: 'Reading · Part 4', ctx: 'Dilnoza started learning Korean two years ago. Now she practises with an online tutor every Saturday.', x: T('"Her tutor lives in Korea."', '«Her tutor lives in Korea.»'), o: ['True', 'False', 'No info'], a: 2,
      e: T('The text never says where the tutor lives, so the answer is No info. Check the text, not what seems likely.', 'Matnda oʻqituvchi qayerda yashashi aytilmagan, shuning uchun javob No info. Taxminni emas, matnni tekshiring.') },
    { s: 'v', tag: T('Word form', 'Soʻz yasalishi'), x: 'The new bus line has made the trip much more ___ for local people.', o: ['convenience', 'convenient', 'conveniently', 'convene'], a: 1,
      e: T('"more + adjective": convenient. Convenience is a noun, conveniently an adverb.', '«more + sifat» kerak: convenient. Convenience ot, conveniently ravish.') },
  ];
  /* weak spot rows: what was wrong in the mini check → what to do and where */
  const WK = () => ({
    g: ['ruler', T('Grammar', 'Grammatika'), T('Tenses and conditionals: 30 short lessons with exercises.', 'Zamonlar va shart gaplar: mashqli 30 ta qisqa dars.'), 'grammar'],
    v: ['a-large-small', T('Vocabulary and word forms', 'Soʻz boyligi va soʻz yasalishi'), T('Collocations and word forms decide Reading Parts 1 and 5.', 'Birikmalar va soʻz shakllari Reading 1- va 5-partlarini hal qiladi.'), 'words'],
    r: ['book-open', 'Reading', T('Find the clue in the text, not in what seems true.', 'Javob kalitini taxmindan emas, matndan toping.'), 'reading'],
    l: ['headphones', 'Listening', T('Numbers, dates and corrections ("not … but …").', 'Sonlar, sanalar va tuzatishlar («not … but …»).'), 'listening'],
  });
  RV.welcome = async function (arg) {
    const Q = OBQ(), M = MQ(), A = Object.assign({ hard: [], qz: [] }, G('onbd', {}));
    if (!Array.isArray(A.qz)) A.qz = [];
    if (A.exam === undefined) { const ex = G('exam', null); if (exLeft(ex) != null) A.exam = ex }
    let i = arg === 'edit' || A.first !== undefined ? 0 : Math.min(+(G('onbi', 0)) || 0, Q.length), busy = 0;
    delete A.first; /* the old 5-question version (2026-12-09) had 'first': start again from step 1, keep the answers */
    const saveD = () => { S('onbd', A); S('onbi', i) };
    const ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
    if (!i && !A.target) ev('onb_start');
    const TOT = Q.length + M.length;
    const prog = k => `<div class="uprog">${Array.from({ length: TOT }, (_, x) => `<i class="${x <= k ? 'on' : ''}"></i>`).join('')}</div>`;
    const setExam = v => {
      A.exam = v || null; A.when = whenOf(exLeft(v));
      if (v) { A.exSet = 1; if (ME() && window.gwSaveExam) gwSaveExam(v); else { S('exam', v); S('examPend', v) } }
      else if (A.exSet) { A.exSet = 0; try { localStorage.removeItem('mls_examPend') } catch (e) { } if (ME() && window.gwSaveExam) gwSaveExam(null); else try { localStorage.removeItem('mls_exam') } catch (e) { } }
    };
    const draw = () => {
      if (cv() !== 'welcome') return;
      if (i >= Q.length) return A.qz.length < M.length ? quiz() : A.qzSeen ? summary() : weak();
      const q = Q[i], multi = !!q.multi, sel = v => multi ? A.hard.includes(v) : A[q.k] === v;
      let body;
      if (q.date) {
        const t = DAY(), live = exLeft(A.exam) != null;
        body = `<div class="card uobd"><label for="obDate">${T('Exam date', 'Imtihon sanasi')}</label><input type="date" id="obDate" min="${d2s(t)}" max="${d2s(t + 400)}" value="${live ? esc(A.exam) : ''}">
          <p class="note" id="obDn" aria-live="polite">${live ? cdText(exLeft(A.exam)) : T('Find it on your exam registration (my.gov.uz / the centre).', 'Sanani roʻyxatdan oʻtgan joyingizdan bilasiz (my.gov.uz yoki markaz).')}</p></div>
          <button class="pri big ugo" id="obNext" ${live ? '' : 'disabled'}>${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>
          <button class="big ugo" style="margin-top:10px" id="obNoDate">${I('circle-help')}${T('No date yet', 'Sana hali yoʻq')}</button>`;
      } else if (q.text) {
        const nm = A.name || (ME() && ME().name) || G('lastName', '') || '';
        body = `<div class="card uobd"><label for="obName">${T('First name (and surname, if you like)', 'Ismingiz (xohlasangiz, familiya ham)')}</label><input id="obName" maxlength="60" autocomplete="name" value="${esc(nm)}" placeholder="${T('e.g. Aziza Karimova', 'masalan: Aziza Karimova')}"></div>
          <button class="pri big ugo" id="obNext" ${nm.trim().length >= 2 ? '' : 'disabled'}>${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>`;
      } else {
        body = `<div class="uopts${q.o.length > 4 ? ' two' : ''}" role="${multi ? 'group' : 'radiogroup'}">${q.o.map(([v, ic, b, s]) => `<button type="button" class="uopt${sel(v) ? ' on' : ''}" data-v="${esc(v)}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${sel(v)}"><span class="oi">${I(ic)}</span><span><b>${b}</b>${s ? `<small>${s}</small>` : ''}</span><span class="ck">${I('check')}</span></button>`).join('')}</div>
          ${multi ? `<button class="pri big ugo" id="obNext" ${A.hard.length ? '' : 'disabled'}>${T('Continue', 'Davom etish')} ${I('arrow-right')}</button>` : ''}`;
      }
      app.innerHTML = `<div class="uob"><div class="uobh">${i ? `<button id="obBack">${I('chevron-left')}${T('Back', 'Orqaga')}</button>` : `<span></span>`}<span class="note">${i + 1} / ${TOT}</span></div>
        ${prog(i)}<h1>${q.h}</h1><p class="sub">${q.sub}</p>${body}
        ${i === 0 ? `<p class="note" style="text-align:center;margin-top:18px">${T('About 3 minutes, free, no sign-up yet.', 'Taxminan 3 daqiqa, bepul, hozircha roʻyxatdan oʻtmasdan.')}<br>${ME() ? '' : `${T('Already have an account?', 'Akkauntingiz bormi?')} <a href="#" data-go="account">${T('Log in', 'Kirish')}</a> · `}<a href="#" data-go="tests">${T('Skip and see the tests', 'Oʻtkazib yuborish, testlarni koʻrish')}</a></p>` : ''}</div>`;
      app.querySelectorAll('.uopt').forEach(b => b.onclick = () => {
        const v = b.dataset.v;
        if (multi) { A.hard = A.hard.includes(v) ? A.hard.filter(x => x !== v) : A.hard.concat(v); b.classList.toggle('on'); b.setAttribute('aria-checked', b.classList.contains('on')); q$('#obNext').disabled = !A.hard.length; saveD(); return }
        if (busy) return; busy = 1; setTimeout(() => { busy = 0 }, 240);
        A[q.k] = v; app.querySelectorAll('.uopt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b) }); i++; saveD(); setTimeout(draw, 220);
      });
      const nb = q$('#obNext'), dt = q$('#obDate'), nm = q$('#obName');
      if (dt) dt.oninput = () => { const n = exLeft(dt.value); nb.disabled = n == null; q$('#obDn').textContent = n == null ? (dt.value ? T('Choose a date in the next 13 months.', 'Keyingi 13 oy ichidagi sanani tanlang.') : '') : cdText(n) };
      if (nm) { nm.oninput = () => { nb.disabled = nm.value.trim().length < 2 }; nm.onkeydown = e => { if (e.key === 'Enter' && !nb.disabled) nb.click() } }
      if (nb) nb.onclick = () => {
        if (dt) setExam(dt.value);
        if (nm) A.name = nm.value.replace(/\s+/g, ' ').trim().slice(0, 60);
        i++; saveD(); draw();
      };
      const nd = q$('#obNoDate'); if (nd) nd.onclick = () => { setExam(null); i++; saveD(); draw() };
      const bk = q$('#obBack'); if (bk) bk.onclick = () => { i--; saveD(); draw() };
      window.scrollTo(0, 0);
    };
    const cdText = n => n === 0 ? T('The exam is today.', 'Imtihon bugun.') : T(`${n} days until the exam.`, `Imtihongacha ${n} kun qoldi.`);
    /* the mini check: one question per screen, the explanation right after the answer, then "Next" */
    const quiz = () => {
      const k = A.qz.length, q = M[k];
      app.innerHTML = `<div class="uob"><div class="uobh"><span class="note">${T('Mini check · about 2 minutes', 'Mini-sinov · taxminan 2 daqiqa')}</span><span class="note">${Q.length + k + 1} / ${TOT}</span></div>
        ${prog(Q.length + k)}${k ? '' : `<p class="sub" style="margin-bottom:12px">${T('6 short questions in the exam style. After each answer you see why.', 'Imtihon uslubidagi 6 ta qisqa savol. Har bir javobdan keyin sababini koʻrasiz.')}</p>`}
        <div class="card uq"><div class="uqh"><span>${esc(q.tag)}</span><span>${k + 1} / ${M.length}</span></div>
          ${q.ctx ? `<p style="margin:12px 0 0;line-height:1.5;color:var(--mut)">${esc(q.ctx)}</p>` : ''}<p class="uqx">${esc(q.x)}</p>
          <div class="uqo">${q.o.map((o, j) => `<button type="button" data-j="${j}"><b>${'ABCD'[j]}</b>${esc(o)}</button>`).join('')}</div><div id="obFb"></div></div></div>`;
      app.querySelectorAll('.uqo button').forEach(b => b.onclick = () => {
        if (A.qz.length > k) return;
        const j = +b.dataset.j, ok = j === q.a; A.qz.push(ok ? 1 : 0); saveD();
        app.querySelectorAll('.uqo button').forEach((x, n) => { x.disabled = true; if (n === q.a) x.classList.add('good'); else if (n === j) x.classList.add('bad') });
        if (window.prepSfx) try { prepSfx(ok ? 'good' : 'bad') } catch (e) { }
        const last = A.qz.length >= M.length;
        q$('#obFb').innerHTML = `<div class="ufb"><b style="color:${ok ? 'var(--ok)' : 'var(--red)'}">${ok ? T('Correct!', 'Toʻgʻri!') : T('Not quite.', 'Notoʻgʻri.') + ' ' + T('Answer', 'Javob') + ': ' + esc(q.o[q.a])}</b><br>${q.e}</div>
          <button class="pri big ugo" id="obQn">${last ? T('See my weak spots', 'Zaif joylarimni koʻrish') : T('Next', 'Keyingi')} ${I('arrow-right')}</button>`;
        q$('#obQn').onclick = () => draw(); q$('#obQn').focus({ preventScroll: true });
      });
      window.scrollTo(0, 0);
    };
    const weakOf = () => { const w = []; M.forEach((q, n) => { if (!A.qz[n] && !w.includes(q.s)) w.push(q.s) }); return w };
    const weak = () => {
      const ok = A.qz.filter(Boolean).length, w = weakOf(), W = WK();
      if (!A.qzEv) { A.qzEv = 1; saveD(); ev('onb_quiz') }
      app.innerHTML = `<div class="uob">${prog(TOT)}
        <h1>${ok === M.length ? T('All correct!', 'Hammasi toʻgʻri!') : T('Your weak spots', 'Zaif joylaringiz')}</h1>
        <p class="sub">${T(`${ok} of ${M.length} correct.`, `${M.length} tadan ${ok} tasi toʻgʻri.`)} ${ok === M.length ? T('A strong start. The level test will show the exact parts where points are lost.', 'Yaxshi boshlanish. Daraja testi ball aynan qaysi partlarda ketayotganini koʻrsatadi.') : T('This is what to fix first:', 'Avval shularni tuzatish kerak:')}</p>
        ${w.length ? `<ol class="usteps">${w.map((s, n) => `<li${n ? '' : ' class="cur"'}><span class="n">${I(W[s][0])}</span><span><b>${W[s][1]}</b><small>${W[s][2]}</small></span></li>`).join('')}</ol>` : ''}
        <p class="note" style="margin-top:12px">${T('6 questions is only a first look; the 20-minute level test gives your score out of 75.', '6 ta savol faqat birinchi qarash; 20 daqiqalik daraja testi 75 dan aniq balingizni beradi.')}</p>
        <button class="pri big ugo" id="obPlan">${I('calendar-days')}${T('See my plan', 'Rejamni koʻrish')} ${I('arrow-right')}</button></div>`;
      q$('#obPlan').onclick = () => { A.qzSeen = 1; saveD(); draw() };
      window.scrollTo(0, 0);
    };
    /* the plan card: the student's name, target, exam countdown, the fixes that come first, then ONE button */
    const summary = () => {
      const w = weakOf(), o = { target: A.target, when: A.when || whenOf(exLeft(A.exam)), exam: A.exam || null, hard: A.hard, mins: A.mins, name: A.name || '', weak: w, quiz: A.qz.filter(Boolean).length + '/' + M.length, at: Date.now() };
      S('onb', o); if (!A.planEv) { A.planEv = 1; saveD(); ev('onb_plan') }
      const hn = HN(), W = WK(), adv = ADV(), fn = firstName(o.name), n = exLeft(o.exam);
      const focus = [...new Set(w.map(s => hn[s]).concat((o.hard || []).filter(h => 'rlwsgv'.includes(h)).map(h => hn[h])))].slice(0, 2).join(', ') || '—';
      const tips = (o.hard || []).map(h => adv[h]).filter(Boolean).slice(0, 2);
      const lead = n != null && n <= 31 ? T('Little time: we start with the level test and go straight to the parts that cost you the most points.', 'Vaqt kam: daraja testidan boshlaymiz va eng koʻp ball yoʻqotayotgan partlarga oʻtamiz.')
        : T('First we find where you lose points, then you fix it a little every day.', 'Avval qayerda ball yoʻqotayotganingizni topamiz, keyin har kuni ozgina tuzatib borasiz.');
      const me = ME();
      app.innerHTML = `<div class="uob">${prog(TOT)}
        <h1>${fn ? T(`${esc(fn)}, your plan is ready`, `${esc(fn)}, rejangiz tayyor`) : T('Your plan is ready', 'Rejangiz tayyor')}</h1><p class="sub">${lead}</p>
        <div class="usum"><span class="ut">${fn ? T(`${esc(fn)}'s plan`, `${esc(fn)}ning rejasi`) : T('Built from your answers', 'Javoblaringizdan tuzildi')}</span><h2>${T('Target', 'Maqsad')}: ${o.target && o.target !== '?' ? esc(o.target) : T('find out with the level test', 'daraja testi koʻrsatadi')}</h2>
          <div class="ugr"><div><small>${T('Exam', 'Imtihon')}</small><b>${n == null ? T('no date yet', 'sana yoʻq') : n === 0 ? T('today', 'bugun') : T(`in ${n} days`, `${n} kun qoldi`)}</b></div><div><small>${T('Fix first', 'Avval tuzatish')}</small><b>${esc(focus)}</b></div><div><small>${T('Every day', 'Har kuni')}</small><b>${esc(o.mins || '20')} ${T('min', 'daq')}</b></div><div><small>${T('Mini check', 'Mini-sinov')}</small><b>${esc(o.quiz)}</b></div></div></div>
        ${tips.length ? `<ul class="ulvf">${tips.map(t => `<li>${I('lightbulb')}<span>${t}</span></li>`).join('')}</ul>` : ''}
        <ol class="usteps">
          <li class="cur"><span class="n">1</span><span><b>${T('Level test · ~20 min', 'Daraja testi · ~20 daqiqa')}</b><small>${T('3 short parts. You get an estimated 0–75 score.', '3 ta qisqa part. Taxminiy 0–75 ball olasiz.')}</small></span></li>
          <li><span class="n">2</span><span><b>${T('Level map', 'Daraja xaritasi')}</b><small>${T('Every part of Reading and Listening: where you lose the most points.', 'Reading va Listening ning har bir parti: eng koʻp ball qayerda ketayotgani.')}</small></span></li>
          <li><span class="n">3</span><span><b>${T('Today\'s 20 minutes, every day', 'Har kuni "Bugungi 20 daqiqa"')}</b><small>${T('One button: your old mistakes, your weakest part and new words.', 'Bitta tugma: eski xatolaringiz, eng zaif partingiz va yangi soʻzlar.')}</small></span></li>
        </ol>
        <button class="pri big ugo" id="obLvl">${I('circle-play')}${T('Start the level test', 'Daraja testini boshlash')}</button>
        ${me ? '' : `<p class="note" style="text-align:center">${T('Free sign-up first, so your plan and results are saved. No card needed.', 'Avval bepul roʻyxatdan oʻtasiz: rejangiz va natijalaringiz saqlanadi. Karta kerak emas.')}</p>`}
        <p class="note" style="text-align:center;margin-top:14px"><a href="#" id="obEdit">${T('Change answers', 'Javoblarni oʻzgartirish')}</a></p></div>`;
      q$('#obLvl').onclick = () => go('level'); /* guests: sign-up first (brand/guide.js GATED), then the level-test intro */
      q$('#obEdit').onclick = e => { e.preventDefault(); i = 0; A.qzSeen = 0; saveD(); draw() };
      window.scrollTo(0, 0);
    };
    draw();
  };
  /* sign-up form: the name from the plan card is already written in (the student can still change it) */
  if (window.onRoute) window.onRoute(v => {
    if (v !== 'account' || ME()) return;
    const fill = () => { const f = document.getElementById('ph_name'), o = G('onb', null); if (f && !f.value && o && o.name) f.value = o.name };
    setTimeout(fill, 60); setTimeout(fill, 400);
  }, true);

  /* "B2 gacha ~N hafta" on the level test result (2026-12-16 onboarding). Simple on purpose, and the student sees the assumption:
     - target: B2 = 51/75 (lvOf bands above); a student already at B2 aims at C1 = 65; at C1 there is no target, only "keep it".
     - pace: about +1 point a week on the 0–75 scale at 20 minutes a day (the free "Bugungi 20 daqiqa" plan, 3 short steps).
       On the site's curve (window.rl75) B1 → B2 is 13 → 20 correct answers out of 35 = 38 → 51 points, so +1 point a week is
       roughly one more correct answer every two weeks. This is an ASSUMPTION, not a measurement: calibrate it with the
       2-week level checks (brand/check.js, mls_chk) once enough students have two results.
     - weeks = gap / pace rounded up, at least 2; over 12 weeks the months are added so a long road reads honestly. */
  const ETA_PACE = 1, ETA_MIN = 20;
  function lvlEta(v) {
    v = +v || 0; if (v >= 65) return null;
    const t = v >= 51 ? 'C1' : 'B2', goal = t === 'C1' ? 65 : 51, gap = goal - v, w = Math.max(2, Math.ceil(gap / ETA_PACE));
    return { t, goal, gap, w, m: Math.max(1, Math.round(w / 4.35)) };
  }
  window.uxLvlEta = lvlEta;
  const PLAN_V = 'today'; /* "Rejamni koʻrish": the daily plan "Bugungi 20 daqiqa" (free; the ETA assumes it) */

  /* =====================================================================
     2. level test
     ===================================================================== */
  RV.level = async function () {
    const R = G('route', null), lv = G('lvl', null), on = R && R.k === 'level' && R.i < R.steps.length;
    const steps = (on ? R.steps : LEVEL).map((st, k) => { const ok = on && k < R.i, cur = on ? k === R.i : k === 0, r = on && R.res[k];
      return `<li class="${ok ? 'ok' : ''}${cur ? ' cur' : ''}"><span class="n">${ok ? I('check') : k + 1}</span><span><b>${stepName(st)} · ${esc(PN(st.s, st.p))}</b><small>${ok && r ? `${r[0]}/${r[1]} ${T('correct', 'toʻgʻri')}` : `${NQ[st.s][st.p]} ${T('questions', 'savol')} · ~${MIN[st.s][st.p]} ${T('min', 'daq')}`}</small></span></li>` }).join('');
    if (on || !lv) {
      /* the intro: what it is, how long, when the timer starts. A student who has just signed up sees one calm line on top
         (no pop-up) and a quiet "later" link: skipping keeps every page open as before. */
      const me = ME(), fresh = !!me && !on && Date.now() - (+G('lvlFirst', 0) || 0) < 864e5;
      const first = me && me.name ? String(me.name).trim().split(/\s+/)[0] : '';
      app.innerHTML = `<div class="uw ulv">${fresh ? `<p class="ulvok">${I('check')}<span>${T('Your account is ready' + (first ? ', ' + esc(first) : '') + '. First step: the level test.', 'Akkauntingiz tayyor' + (first ? ', ' + esc(first) : '') + '. Birinchi qadam: daraja testi.')}</span></p>` : ''}
        <div class="xhd"><span class="xhi">${I('flag')}</span><div><h1>${T('Level test', 'Daraja testi')}</h1><p class="note">${T('About 20 minutes · 3 short parts · free', 'Taxminan 20 daqiqa · 3 ta qisqa part · bepul')}</p></div></div>
        <div class="card" style="padding:18px"><p style="margin:0 0 12px;font-size:16px">${T('18 questions from the real exam format. At the end: your estimated score out of 75, your level and how long to B2.', 'Haqiqiy imtihon formatidagi 18 ta savol. Oxirida: 75 dan taxminiy ballingiz, darajangiz va B2 gacha qancha vaqt kerakligi.')}</p>
        <ul class="ulvf"><li>${I('timer')}<span>${T('The timer starts only when you tap Start. Each part has its own time.', 'Taymer faqat «Boshlash» ni bosganingizda ishga tushadi. Har bir partning oʻz vaqti bor.')}</span></li>
          <li>${I('headphones')}<span>${T('Listening comes first: put on headphones and find a quiet place.', 'Avval Listening: quloqchin taqing va tinch joy toping.')}</span></li>
          <li>${I('list-checks')}<span>${T('Not sure? Write your best guess: an empty answer never scores.', 'Bilmasangiz, taxmin yozing: boʻsh javob ball bermaydi.')}</span></li></ul>
        <ol class="usteps">${steps}</ol>
        <button class="pri big ugo" id="lvGo">${I('circle-play')}${on && R.i ? T('Continue', 'Davom etish') + ` (${R.i + 1}/${R.steps.length})` : T('Start', 'Boshlash')}</button>
        ${on && R.i ? `<p class="note" style="text-align:center;margin:12px 0 0"><a href="#" id="lvRe">${T('Start again from the first part', 'Birinchi partdan qayta boshlash')}</a></p>` : ''}</div>
        <p class="note">${T('Writing and Speaking are not in this test. For them: a Writing check and the free Speaking demo.', 'Writing va Speaking bu testda yoʻq. Ular uchun: Writing tekshiruvi va bepul Speaking demo.')} <a href="#" data-go="writing">Writing</a> · <a href="#" data-go="demo">Speaking demo</a></p>
        ${fresh ? `<p class="note" style="text-align:center;margin-top:6px"><a href="#" data-go="home">${T('Later, take me to the home page', 'Keyinroq, bosh sahifaga oʻtish')}</a></p>` : ''}</div>`;
      q$('#lvGo').onclick = () => { if (on) { const [v, id] = stepGo(R.steps[R.i]); go(v, id) } else startRoute('level', LEVEL) };
      const re = q$('#lvRe'); if (re) re.onclick = e => { e.preventDefault(); startRoute('level', LEVEL) };
      return;
    }
    /* the result: estimated score, level, "B2 gacha ~N hafta" and ONE main button to the plan */
    const pct = Math.round(lv.v / 75 * 100), w = weakest(), E = lvlEta(lv.v);
    const etaHTML = E ? `<div class="card ulveta"><span class="ubi">${I('calendar-days')}</span><div><b class="ulvw">${T(`~${E.w} weeks to ${E.t}`, `${E.t} gacha ~${E.w} hafta`)}${E.w > 12 ? ` <small>(${T(`≈ ${E.m} months`, `≈ ${E.m} oy`)})</small>` : ''}</b>
        <p class="note">${T(`At ${ETA_MIN} minutes a day, about +${ETA_PACE} point a week: ${E.goal} − ${lv.v} = ${E.gap} points.`, `Kuniga ${ETA_MIN} daqiqa mashq bilan haftasiga taxminan +${ETA_PACE} ball: ${E.goal} − ${lv.v} = ${E.gap} ball.`)}</p></div></div>`
      : `<div class="card ulveta"><span class="ubi">${I('trophy')}</span><div><b class="ulvw">${T('You are at C1', 'Siz C1 darajasidasiz')}</b><p class="note">${T(`Keep it: ${ETA_MIN} minutes a day and one full mock a week.`, `Uni saqlang: kuniga ${ETA_MIN} daqiqa mashq va haftada bitta toʻliq mock.`)}</p></div></div>`;
    app.innerHTML = `<div class="uw ulv"><div class="xhd"><span class="xhi">${I('flag')}</span><div><h1>${T('Your level test result', 'Daraja testi natijasi')}</h1><p class="note">${T('Listening + Reading · 18 questions', 'Listening + Reading · 18 ta savol')}</p></div></div>
      <div class="card" style="padding:20px"><span class="xtag">${I('trending-up')} ${T('Estimated level', 'Taxminiy daraja')}</span>
        <div class="row" style="align-items:flex-end;gap:12px;margin-top:8px">${chip(lv.lv)}<div class="xbig">${lv.v}<small> / 75</small></div><span class="note">${T('(estimate)', '(taxminiy)')}</span></div>
        <div class="xbar"><i style="width:${pct}%"></i><em style="left:${38 / 75 * 100}%"></em><em style="left:${51 / 75 * 100}%"></em><em style="left:${65 / 75 * 100}%"></em><span style="left:${38 / 75 * 100}%">B1</span><span style="left:${51 / 75 * 100}%">B2</span><span style="left:${65 / 75 * 100}%">C1</span></div>
        <p class="note" style="margin:0">${T(`${lv.c} of ${lv.n} correct. An estimate, not an official result: full mocks give a more exact score.`, `${lv.n} tadan ${lv.c} tasi toʻgʻri. Bu taxmin, rasmiy natija emas: toʻliq mocklar aniqroq ball beradi.`)}</p></div>
      ${etaHTML}
      <button class="pri big ugo" id="lvPlan" data-go="${PLAN_V}">${I('calendar-days')}${T('See my plan', 'Rejamni koʻrish')} ${I('arrow-right')}</button>
      <details class="card ulvd"><summary>${T('Details: each part', 'Batafsil: partlar boʻyicha')}</summary>
        <ol class="usteps">${LEVEL.map((st, k) => { const r = (lv.parts || [])[k] || [0, 0]; return `<li class="ok"><span class="n">${I('check')}</span><span><b>${stepName(st)} · ${esc(PN(st.s, st.p))}</b><small>${r[0]}/${r[1]} ${T('correct', 'toʻgʻri')}</small></span></li>` }).join('')}</ol>
        ${w ? `<p style="margin:12px 0 0"><b>${I('target')} ${T('Biggest loss so far', 'Hozircha eng katta yoʻqotish')}: ${SKN[w.s]} Part ${w.p} · ${esc(PN(w.s, w.p))}</b></p><p class="note" style="margin:4px 0 0">${tip(w.s, w.p)}</p>` : ''}</details>
      <p class="note ulvl"><a href="#" data-go="score">${I('gauge')}${T('My level', 'Darajam')}</a> · <a href="#" id="lvAgain">${T('Take the level test again', 'Daraja testini qayta topshirish')}</a>${ME() ? '' : ` · <a href="#" data-go="account">${T('Save results: sign up with your phone', 'Natijani saqlash: telefon bilan roʻyxatdan oʻting')}</a>`}</p></div>`;
    q$('#lvAgain').onclick = e => { e.preventDefault(); startRoute('level', LEVEL) };
  };

  /* =====================================================================
     3. level map
     ===================================================================== */
  async function bestTest(s, p) {
    try { await (s === 'r' ? rdState() : lsState()) } catch (e) { }
    const B = G(s === 'r' ? 'rdbest' : 'lsbest', {}), lk = n => { try { return s === 'r' ? rdLocked(n) : lsLocked(n) } catch (e) { return n > 3 } };
    const N = (s === 'r' ? typeof RD !== 'undefined' && RD.n : typeof LS !== 'undefined' && LS.n) || 30;
    for (let n = 1; n <= N; n++) if (!lk(n) && !B[`${n}:part:${p}`]) return n;
    for (let n = 1; n <= N; n++) if (!lk(n)) return n;
    return 1;
  }
  async function practisePart(s, p, route) {
    const n = await bestTest(s, p), st = { s, t: n, p };
    if (route) return startRoute(route, [st]);
    const [v, id] = stepGo(st); go(v, id);
  }
  window.uxPractise = practisePart;
  const barC = a => a == null ? 'var(--line)' : a >= .75 ? '#12a36b' : a >= .5 ? '#f5b700' : '#e5484d';
  function mapHTML() {
    const w = weakest(), eR = est('r'), eL = est('l'), lv = G('lvl', null), wl = G('plv', null), mb = Object.keys(MB().items).length;
    const tile = (ic, name, v, sub) => `<div class="utile"><small>${I(ic)}${name}</small><b>${v == null ? '—' : v}${v == null ? '' : '<small class="note"> /75</small>'}</b><span class="note" style="font-size:12.5px">${sub}</span></div>`;
    const sub = e => e ? `${lvOf(e.v)} · ${e.known}/${e.all} ${T('parts', 'part')}` : T('no results yet', 'hali natija yoʻq');
    const rows = s => { const R = stats(s); return PARTS[s].map(p => { const x = R[p], weak = w && w.s === s && w.p === p;
      return `<div class="umr${x ? '' : ' na'}${weak ? ' weak' : ''}"><span class="pn"><b>Part ${p} · ${esc(PN(s, p))}</b><small>${x ? `${x.k} ${T(x.k === 1 ? 'attempt' : 'attempts', 'urinish')}` : T('not tried yet', 'hali ishlanmagan')}</small></span>
        <span class="umb" style="--c:${barC(x && x.acc)}"><i style="width:${x ? Math.max(4, Math.round(x.acc * 100)) : 0}%"></i></span>
        <span class="pv">${x ? Math.round(x.acc * 100) + '%' : `<button class="sm" data-ux="${s}|${p}">${T('Try', 'Sinash')}</button>`}${x ? `<small>${x.lost ? '−' + x.lost + ' ' + T('pts', 'ball') : T('no loss', 'yoʻqotish yoʻq')}</small>` : ''}</span></div>` }).join('') };
    const none = !eR && !eL;
    return `<h2 style="margin-bottom:4px">${I('map')} ${T('Level map', 'Daraja xaritasi')}</h2><p class="note" style="margin:0 0 12px">${T('Every part of the exam: how you do and how many points it costs you.', 'Imtihonning har bir parti: qanday ishlayapsiz va u sizga necha ball yoʻqotmoqda.')}</p>
      ${none ? `<div class="card uempty"><span class="ubi">${I('flag')}</span><h2 style="margin:0 0 6px">${T('Your map is empty for now', 'Xaritangiz hozircha boʻsh')}</h2><p class="note" style="margin:0 0 14px">${T('Take the 20-minute level test: the map fills in by itself.', '20 daqiqalik daraja testini ishlang: xarita oʻzi toʻladi.')}</p><button class="pri big" data-go="level">${I('circle-play')}${T('Start the level test', 'Daraja testini boshlash')}</button></div>` : ''}
      <div class="utiles">${tile('book-open', 'Reading', eR && eR.v, sub(eR))}${tile('headphones', 'Listening', eL && eL.v, sub(eL))}${tile('pen-line', 'Writing', null, wl ? T('last check', 'oxirgi tekshiruv') + ': ' + esc(wl) : `<a href="#" data-go="writing">${T('get a check', 'tekshiruvdan oʻting')}</a>`)}${tile('flag', T('Level test', 'Daraja testi'), lv && lv.v, lv ? esc(lv.lv) : `<a href="#" data-go="level">${T('take it', 'topshirish')}</a>`)}</div>
      ${w && w.lost ? `<div class="uweak"><span class="ut">${I('target')} ${T('Most points are lost here', 'Eng koʻp ball shu yerda ketmoqda')}</span><h2>${SKN[w.s]} Part ${w.p} · ${esc(PN(w.s, w.p))}</h2>
        <p>${T(`You get about ${Math.round(w.acc * 100)}% right here. That costs you about <b>${w.lost} points</b> out of 75.`, `Bu yerda taxminan ${Math.round(w.acc * 100)}% toʻgʻri ishlayapsiz. Bu sizga 75 dan taxminan <b>${w.lost} ball</b> yoʻqotmoqda.`)}</p>
        <p><b>${T('How to fix it', 'Qanday tuzatish')}:</b> ${tip(w.s, w.p)}</p>
        <div class="row" style="margin-top:10px"><button class="pri" data-ux="${w.s}|${w.p}">${I('circle-play')}${T('Practise this part', 'Shu partni mashq qilish')} · ~${MIN[w.s][w.p]} ${T('min', 'daq')}</button>${mb ? `<button data-go="mistakes">${I('notebook-pen')}${T('Mistake book', 'Xato daftari')} (${mb})</button>` : ''}</div></div>` : ''}
      <h2>${I('book-open')} Reading</h2><div class="umap">${rows('r')}</div>
      <h2 style="margin-top:22px">${I('headphones')} Listening</h2><div class="umap">${rows('l')}</div>
      <p class="note" style="margin-top:16px">${T('Each bar is your last 3 attempts of that part, in any test. Points are an estimate on the 0–75 scale. Your map is kept on this device.', 'Har bir chiziq shu partdagi oxirgi 3 ta urinishingiz (istalgan testda). Ballar 0–75 shkalasida taxminiy. Xarita shu qurilmada saqlanadi.')}</p>`;
  }
  window.uxMap = { html: mapHTML, bind: root => root.querySelectorAll('[data-ux]').forEach(b => b.onclick = () => { const [s, p] = b.dataset.ux.split('|'); b.disabled = true; practisePart(s, +p) }) };
  /* #map, #predict, #calc, #darajam → RV.score: aliases live in brand/extra.js (the owner of the Darajam page) */

  /* =====================================================================
     4. mistake book
     ===================================================================== */
  function quizCard(id, x, k, tot, onDone) {
    const head = `<div class="uqh"><span class="utag" style="--c:${SKC[x.s]}">${I(SKI[x.s])}${SKN[x.s]} · ${esc(PL(x))}</span><span>${k + 1} / ${tot}</span></div>`;
    const ans = (x.a || []).map(a => String(a).toLowerCase().replace(/[’‘]/g, "'").replace(/[".,;:!?]/g, '').trim());
    const norm = v => String(v || '').toLowerCase().replace(/[’‘]/g, "'").replace(/^(a|an|the) /, '').replace(/[".,;:!?]/g, '').replace(/\s+/g, ' ').trim();
    const fb = ok => `<div class="ufb"><b style="color:${ok ? 'var(--ok)' : 'var(--red)'}">${ok ? I('circle-check') + ' ' + T('Correct!', 'Toʻgʻri!') : I('circle-x') + ' ' + T('Not quite', 'Notoʻgʻri')}</b><br>${T('Answer', 'Javob')}: <b>${esc(x.ra)}</b>${x.uz ? `<p style="margin:8px 0 0">${esc(x.uz)}</p>` : ''}${x.ev && x.s === 'l' ? `<p class="note" style="margin:6px 0 0">${I('volume-2')} ${esc(x.ev)}</p>` : ''}</div><button class="pri big ugo" id="uqNext">${k + 1 < tot ? T('Next', 'Keyingisi') : T('Finish', 'Tugatish')} ${I('arrow-right')}</button>`;
    let body = '';
    if (x.mode === 'pick' && x.o) body = `<div class="uqo">${x.o.map(o => `<button data-k="${esc(o.k)}"><b>${esc(o.k.length > 3 ? o.k[0] : o.k)}</b><span>${esc(o.text)}</span></button>`).join('')}</div>`;
    else if (x.mode === 'type') body = `<form id="uqF" class="row" style="gap:8px"><input id="uqI" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${T('Your answer', 'Javobingiz')}" style="flex:1;min-width:180px"><button class="pri">${T('Check', 'Tekshirish')}</button></form>`;
    else body = `<p class="note">${T('Remember the answer, then check.', 'Javobni eslang, keyin tekshiring.')}</p><div class="row"><button class="pri" id="uqShow">${T('Show the answer', 'Javobni koʻrish')}</button></div>`;
    app.innerHTML = `<div class="uw"><div class="row" style="justify-content:space-between"><button data-go="mistakes">← ${T('Mistake book', 'Xato daftari')}</button><span class="note">${META(x)}</span></div>
      <div class="card uq" style="margin-top:12px">${head}<div class="uqx">${esc(x.x || T('Question ', 'Savol ') + x.q)}</div>${body}<div id="uqFb"></div></div>
      <p class="note">${T('Last time you wrote', 'Oldingi safar javobingiz')}: <s>${esc(x.y)}</s></p></div>`;
    const done = ok => {
      const B = MB(), it = B.items[id];
      if (it) { if (ok) { if (it.box >= BOX.length - 1) { delete B.items[id]; B.done = (B.done || 0) + 1 } else { it.box++; it.due = DAY() + BOX[it.box] } } else { it.box = 0; it.due = DAY() + 1; it.miss = (it.miss || 0) + 1 } S('mbook', B) }
      q$('#uqFb').innerHTML = fb(ok); q$('#uqNext').onclick = () => onDone(ok); q$('#uqNext').focus();
    };
    if (x.mode === 'pick') app.querySelectorAll('.uqo button').forEach(b => b.onclick = () => { if (q$('#uqNext')) return; const ok = ans.includes(norm(b.dataset.k)) || ans.includes(norm(b.dataset.k[0])); b.classList.add(ok ? 'good' : 'bad'); if (!ok) app.querySelectorAll('.uqo button').forEach(z => { if (ans.includes(norm(z.dataset.k)) || ans.includes(norm(z.dataset.k[0]))) z.classList.add('good') }); done(ok) });
    else if (x.mode === 'type') { q$('#uqI').focus(); q$('#uqF').onsubmit = e => { e.preventDefault(); if (q$('#uqNext')) return; const v = norm(q$('#uqI').value); if (!v) return; done(ans.some(a => norm(a) === v)) } }
    else q$('#uqShow').onclick = () => { q$('#uqShow').parentNode.innerHTML = `<button class="srsb no" id="uqN">${T('Didn\'t know', 'Bilmadim')}</button><button class="srsb yes pri" id="uqY">${T('Knew it', 'Bildim')}</button>`; q$('#uqFb').innerHTML = `<div class="ufb">${T('Answer', 'Javob')}: <b>${esc(x.ra)}</b>${x.uz ? `<p style="margin:8px 0 0">${esc(x.uz)}</p>` : ''}</div>`; q$('#uqN').onclick = () => done(false); q$('#uqY').onclick = () => done(true) };
  }
  function runQuiz(list, after) {
    let k = 0, good = 0;
    const next = () => { if (cv() !== 'mistakes') return; if (k >= list.length) return after(good, list.length); const [id, x] = list[k]; quizCard(id, x, k, list.length, ok => { if (ok) good++; k++; next() }) };
    next();
  }
  RV.mistakes = async function (arg) {
    const B = MB(), all = Object.entries(B.items), due = dueList();
    if (arg === 'quiz' || arg === 'today') {
      const list = due.length ? due.slice(0, arg === 'today' ? 5 : 15) : [];
      if (!list.length) { if (arg === 'today') { todayMark(0); return go('today') } return go('mistakes') }
      return runQuiz(list, (g, n) => {
        if (window.exPts && g) exPts('mbook', arg + ':' + new Date().toISOString().slice(0, 10), Math.min(10, g));
        if (arg === 'today') todayMark(0);
        app.innerHTML = `<div class="uw"><div class="card uempty"><span class="ubi">${I(g === n ? 'party-popper' : 'notebook-pen')}</span><h2 style="margin:0 0 6px">${T(`${g} of ${n} right`, `${n} tadan ${g} tasi toʻgʻri`)}</h2><p class="note" style="margin:0 0 14px">${T('Right answers come back later; after three in a row a mistake leaves the book. Wrong ones come back tomorrow.', 'Toʻgʻri javoblar keyinroq qaytadi; ketma-ket uch marta toʻgʻri boʻlsa, xato daftardan chiqadi. Notoʻgʻrilari ertaga qaytadi.')}</p>
          <div class="row" style="justify-content:center">${arg === 'today' ? `<button class="pri big" data-go="today">${T('Back to today', 'Bugungi rejaga qaytish')} ${I('arrow-right')}</button>` : `<button class="pri big" data-go="mistakes">${T('Back to the book', 'Daftarga qaytish')}</button><button class="big" data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button>`}</div></div></div>`;
      });
    }
    const flt = ['r', 'l', 'w', 's'].includes(arg) ? arg : '';
    const L = all.filter(([, x]) => !flt || x.s === flt).sort((a, b) => b[1].at - a[1].at);
    const byPart = {}; all.forEach(([, x]) => { const k = SKN[x.s] + ' · ' + PL(x); byPart[k] = (byPart[k] || 0) + 1 });
    const top = Object.entries(byPart).sort((a, b) => b[1] - a[1])[0];
    const when = x => { const d = x.due - DAY(); return d <= 0 ? T('to review today', 'bugun takrorlanadi') : d === 1 ? T('tomorrow', 'ertaga') : T(`in ${d} days`, `${d} kundan keyin`) };
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('notebook-pen')}</span><div><h1>${T('Mistake book', 'Xato daftari')}</h1><p class="note">${T('One book for every mistake: wrong answers in Reading and Listening, and mistakes from your Writing and Speaking feedback, with explanations in Uzbek. Each comes back until you get it right three times.', 'Barcha xatolar bitta daftarda: Reading va Listening dagi xato javoblar hamda Writing va Speaking feedbackidagi xatolar, oʻzbekcha izohi bilan. Uch marta toʻgʻri javob bermaguningizcha qaytib keladi.')}</p></div></div>
      ${all.length ? `<div class="card" style="padding:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="uring" style="--p:${Math.round((B.done || 0) / ((B.done || 0) + all.length) * 100)}"><b>${all.length}</b></div><div style="flex:1;min-width:200px"><b style="font-size:18px">${T(`${due.length} to review today`, `Bugun ${due.length} ta takrorlash`)}</b><p class="note" style="margin:4px 0 0">${T(`${B.done || 0} mistakes fixed so far.`, `Hozirgacha ${B.done || 0} ta xato tuzatildi.`)}${top ? ' ' + T(`Most mistakes: ${top[0]}.`, `Eng koʻp xato: ${top[0]}.`) : ''}</p></div>${due.length ? `<button class="pri big" data-go="mistakes" data-id="quiz">${I('circle-play')}${T('Review now', 'Hozir takrorlash')}</button>` : `<span class="note">${I('circle-check')} ${T('Nothing due today', 'Bugun takrorlash yoʻq')}</span>`}</div>
        <div class="uchips"><button data-go="mistakes" class="${flt ? '' : 'on'}">${T('All', 'Hammasi')} (${all.length})</button>${['r', 'l', 'w', 's'].map(s => `<button data-go="mistakes" data-id="${s}" class="${flt === s ? 'on' : ''}">${SKN[s]} (${all.filter(([, x]) => x.s === s).length})</button>`).join('')}</div>
        ${L.length ? '' : `<div class="card"><p class="note" style="margin:0">${EMPTY[flt] || ''}</p></div>`}
        <div style="display:grid;gap:10px">${L.slice(0, 60).map(([id, x]) => `<div class="card umi"><div class="uqh"><span class="utag" style="--c:${SKC[x.s]}">${SKN[x.s]} · ${esc(PL(x))}</span><span>${META(x)}</span><span style="margin-left:auto">${when(x)}</span></div>
          ${x.x ? `<div class="x">${esc(clip(x.x, 220))}</div>` : ''}<div class="ya"><s>${esc(x.y)}</s>${I('arrow-right')}<b>${esc(x.ra)}</b></div>
          ${x.uz ? `<details><summary>${T('Why', 'Izoh')}</summary><p style="margin:6px 0 0;line-height:1.5">${esc(x.uz)}</p>${tip(x.s, x.p) ? `<p class="note" style="margin:6px 0 0">${I('lightbulb')} ${tip(x.s, x.p)}</p>` : ''}</details>` : ''}</div>`).join('')}</div>`
      : `<div class="card uempty"><span class="ubi">${I('notebook-pen')}</span><h2 style="margin:0 0 6px">${T('No mistakes saved yet', 'Hali xato yoʻq')}</h2><p class="note" style="margin:0 0 14px">${T('Take any Reading or Listening part or get Writing / Speaking feedback: every mistake comes here with its explanation.', 'Istalgan Reading yoki Listening partini ishlang yoki Writing / Speaking feedback oling: har bir xato izohi bilan shu yerga tushadi.')}</p><button class="pri big" data-go="level">${I('flag')}${T('Start with the level test', 'Daraja testidan boshlash')}</button></div>`}
      ${flt === 's' || (!flt && !all.length) ? '<div id="mbS"></div>' : ''}
      <p class="note" style="margin-top:14px">${T('The mistake book is kept on this device.', 'Xato daftari shu qurilmada saqlanadi.')}</p></div>`;
    /* Speaking: the most frequent mistake types from all your feedback (saved online, Premium) */
    const sb = q$('#mbS'), me = ME(); if (!sb || !me || !window.hubMistakes) return;
    let prem = false; try { prem = !!(window.pmState && await pmState()) } catch (e) { }
    if (!prem || cv() !== 'mistakes' || !sb.isConnected) return;
    let h; try { h = await rpc('student_hub', { p_sid: me.sid, p_pin: me.pin }) } catch (e) { return }
    const ML = hubMistakes(h); if (!ML.length || !sb.isConnected) return;
    sb.innerHTML = `<div class="card pcard" style="margin-top:14px"><h2 style="margin:0 0 8px">${I('mic')} ${T('Speaking: my frequent mistakes', 'Speaking: takroriy xatolarim')}</h2>${mistakesHTML(ML)}</div>`;
    sb.querySelectorAll('[data-mq]').forEach(b => b.onclick = () => { const x = ML[+b.dataset.mq]; b.classList.add('hide'); mistakeQuiz(b.nextElementSibling, x.ex, x.c) });
  };
  const EMPTY = {
    get r() { return T('No Reading mistakes yet.', 'Hali Reading xatosi yoʻq.') },
    get l() { return T('No Listening mistakes yet.', 'Hali Listening xatosi yoʻq.') },
    get w() { return T('No Writing mistakes yet. Send a text in Writing: the mistakes from its feedback come here.', 'Hali Writing xatosi yoʻq. Writing da matn yuboring: feedbackdagi xatolar shu yerga tushadi.') },
    get s() { return T('No Speaking mistakes yet. Record an answer in Speaking practice and get feedback.', 'Hali Speaking xatosi yoʻq. Speaking mashqida javob yozib, feedback oling.') },
  };

  /* =====================================================================
     5. today's 20 minutes
     ===================================================================== */
  RV.today = async function () {
    const x = todayState(), due = dueList().length, mbN = Object.keys(MB().items).length, w = weakest(), pick = w || firstPick();
    let prem = false; try { prem = !!(window.pmState && await Promise.race([pmState(), new Promise(r => setTimeout(() => r(false), 3000))])) } catch (e) { }
    let Wn = 0; try { Wn = window.wordsDue ? await wordsDue(prem) : 0 } catch (e) { }
    if (cv() !== 'today') return;
    const n = x.s.filter(Boolean).length, cur = x.s.findIndex(v => !v);
    const item = (i, ic, b, sub, btn) => `<li class="${x.s[i] ? 'ok' : ''}${i === cur ? ' cur' : ''}"><span class="n">${x.s[i] ? I('check') : i + 1}</span><span><b>${b}</b><small>${sub}</small></span><span class="act">${x.s[i] ? `<span class="note">${T('Done', 'Bajarildi')}</span>` : btn}</span></li>`;
    const s1 = due ? item(0, 'notebook-pen', T(`${Math.min(5, due)} old mistakes`, `${Math.min(5, due)} ta eski xato`), T('From your mistake book · ~4 min', 'Xato daftaridan · ~4 daq'), `<button class="${cur === 0 ? 'pri' : ''}" data-go="mistakes" data-id="today">${T('Start', 'Boshlash')}</button>`)
      : item(0, 'notebook-pen', T('Old mistakes', 'Eski xatolar'), mbN ? T('Nothing due today. Well done!', 'Bugun takrorlash yoʻq. Barakalla!') : T('No mistakes saved yet: they appear after your tests.', 'Hali xato yoʻq: ular testlardan keyin paydo boʻladi.'), `<button id="tSkip0">${T('OK', 'Tushunarli')}</button>`);
    const s2 = item(1, SKI[pick.s], `${SKN[pick.s]} · Part ${pick.p}: ${esc(PN(pick.s, pick.p))}`, (w ? T(`Your weakest part · ~${MIN[pick.s][pick.p]} min`, `Eng zaif partingiz · ~${MIN[pick.s][pick.p]} daq`) : T(`A good first part · ~${MIN[pick.s][pick.p]} min`, `Boshlash uchun yaxshi part · ~${MIN[pick.s][pick.p]} daq`)), `<button class="${cur === 1 ? 'pri' : ''}" id="tPart">${T('Start', 'Boshlash')}</button>`);
    const s3 = Wn ? item(2, 'layers', T('My words', 'Lugʻatim'), T(`${Wn} cards · ~5 min`, `${Wn} ta karta · ~5 daq`), `<button class="${cur === 2 ? 'pri' : ''}" id="tCards">${T('Start', 'Boshlash')}</button>`)
      : item(2, 'layers', T('My words', 'Lugʻatim'), T('No cards today. Tap any word in a test or article and press "Add to My words".', 'Bugun karta yoʻq. Test yoki maqoladagi istalgan soʻzni bosib «Lugʻatimga qoʻshish» ni bosing.'), `<button id="tSkip2">${T('OK', 'Tushunarli')}</button>`);
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('zap')}</span><div><h1>${T('Today\'s 20 minutes', 'Bugungi 20 daqiqa')}</h1><p class="note">${T('The daily button of My plan: three short steps. Do them in order; you can stop and come back.', '«Mening rejam» ning kunlik tugmasi: uchta qisqa qadam. Tartib bilan bajaring; toʻxtab, keyin qaytsangiz ham boʻladi.')}</p></div></div>
      <div class="card" style="padding:18px"><div class="row" style="gap:16px;align-items:center;margin-bottom:14px"><div class="uring" style="--p:${Math.round(n / 3 * 100)}"><b>${n}/3</b></div><div><b style="font-size:18px">${n === 3 ? T('All done for today!', 'Bugungi reja bajarildi!') : T('Today', 'Bugun')}</b><p class="note" style="margin:4px 0 0">${n === 3 ? T('Come back tomorrow: new mistakes and a new part are waiting.', 'Ertaga qayting: yangi xatolar va yangi part kutmoqda.') : window.prepStreak ? T(`Streak: ${prepStreak().n} days`, `Ketma-ket: ${prepStreak().n} kun`) : ''}</p></div></div>
        <ol class="usteps">${s1}${s2}${s3}</ol></div>
      ${n === 3 ? `<div class="row" style="margin-top:14px"><button class="pri big" data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button><button class="big" data-go="plan">${I('calendar-days')}${T('My plan', 'Mening rejam')}</button></div>` : ''}
      ${!ME() ? `<p class="note" style="margin-top:14px">${T('Tip: sign up with your phone and connect Telegram; the bot reminds you once a day.', 'Maslahat: telefon bilan roʻyxatdan oʻting va Telegramni ulang, bot kuniga bir marta eslatadi.')} <a href="#" data-go="account">${T('Sign up', 'Roʻyxatdan oʻtish')}</a></p>` : ''}</div>`;
    const sk0 = q$('#tSkip0'); if (sk0) sk0.onclick = () => { todayMark(0); RV.today() };
    const sk2 = q$('#tSkip2'); if (sk2) sk2.onclick = () => { todayMark(2); RV.today() };
    const tp = q$('#tPart'); if (tp) tp.onclick = () => { tp.disabled = true; practisePart(pick.s, pick.p, 'today') };
    const tc = q$('#tCards'); if (tc) tc.onclick = () => { todayMark(2); go('cards') };
  };

  /* =====================================================================
     6. "Lugʻatim": one card queue for every word you save (tests, articles, tap-to-translate, feedback phrases).
        Saved words stay in mls_rdwords (old key, so nothing is lost); review state in mls_srs.
     ===================================================================== */
  window.wordAdd = function (L) {
    const W = G('rdwords', []), have = new Set(W.map(x => x.id)); let n = 0;
    for (const w of [].concat(L || [])) {
      const en = String(w.w || '').trim(); if (!en) continue;
      const id = w.id || 'u:' + en.toLowerCase().slice(0, 60);
      if (have.has(id) || W.some(x => String(x.w || '').toLowerCase() === en.toLowerCase())) continue;
      W.push({ id, w: en, uz: String(w.uz || ''), ex: String(w.ex || '') }); have.add(id); n++;
    }
    if (n) S('rdwords', W); return n;
  };
  RV.words = async function () {
    let prem = false; try { prem = !!(window.pmState && await Promise.race([pmState(), new Promise(r => setTimeout(() => r(false), 3000))])) } catch (e) { }
    let due = 0; try { due = window.wordsDue ? await wordsDue(prem) : 0 } catch (e) { }
    if (cv() !== 'words') return;
    const W = G('rdwords', []).slice().reverse(), SR = G('srs', {});
    const st = id => { const x = SR[id]; return !x ? T('new', 'yangi') : x[0] >= 5 ? T('learned', 'oʻrganildi') : T(`box ${x[0]}`, `${x[0]}-quti`) };
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('layers')}</span><div><h1>${T('My words', 'Lugʻatim')}</h1><p class="note">${T('Every word you save, from tests, articles or any word you tap, goes into one card queue. Review a few cards a day.', 'Testlar, maqolalar yoki bosib tarjima qilgan istalgan soʻzingiz bitta kartochka navbatiga tushadi. Har kuni bir nechta kartani takrorlang.')}</p></div></div>
      <div class="card" style="padding:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="uring" style="--p:${W.length ? Math.round(W.filter(x => SR[x.id] && SR[x.id][0] >= 5).length / W.length * 100) : 0}"><b>${W.length}</b></div><div style="flex:1;min-width:200px"><b style="font-size:18px">${due ? T(`${due} cards for today`, `Bugun ${due} ta karta`) : T('No cards for today', 'Bugun karta yoʻq')}</b><p class="note" style="margin:4px 0 0">${T('"Knew it" cards come back later, "Didn\'t know" cards come back sooner.', '«Bildim» deganlaringiz kamroq, «Bilmadim» deganlaringiz tez-tez qaytadi.')}</p></div>${due ? `<button class="pri big" data-go="cards">${I('circle-play')}${T('Start cards', 'Kartalarni boshlash')}</button>` : ''}</div>
      <button class="card" data-go="wpath" style="margin-top:12px;width:100%;display:flex;gap:12px;align-items:center;text-align:left;padding:14px 16px">${I('map')}<span style="flex:1"><b>${T('Word path', 'Soʻz yoʻli')}</b><br><small class="note">${T('Words of your level by topic', 'Darajangizdagi soʻzlar mavzu boʻyicha')}</small></span>${I('chevron-right')}</button><div class="card" style="margin-top:12px"><b>${I('lightbulb')} ${T('How to add words', 'Soʻz qanday qoʻshiladi')}</b><ul style="margin:8px 0 0;padding-left:20px;line-height:1.6"><li>${T('Tap any word in a Reading or Listening test, or in an article, and press "Add to My words".', 'Reading, Listening testida yoki maqolada istalgan soʻzni bosing va «Lugʻatimga» ni bosing.')}</li><li>${T('After a test or article: "Add all words to My words".', 'Test yoki maqoladan keyin: «Hammasini Lugʻatimga qoʻshish».')}</li><li>${T('Stronger phrases from your Speaking feedback come in by themselves.', 'Speaking feedbackidagi kuchliroq iboralar oʻzi tushadi.')}</li></ul>
        <p class="note" style="margin:10px 0 0">${prem ? I('star') + ' ' + T('Premium: the words of every Speaking topic, idioms and linkers are in your queue too.', 'Premium: har bir Speaking mavzusi soʻzlari, idioma va bogʻlovchilar ham navbatingizda.') : I('star') + ' ' + T('With Premium the words of every Speaking topic, idioms and linkers join your queue.', 'Premium bilan har bir Speaking mavzusi soʻzlari, idioma va bogʻlovchilar ham navbatga qoʻshiladi.') + ` <a href="#" data-go="premium">Premium →</a>`}</p></div>
      ${W.length ? `<h2>${T('Saved words', 'Saqlangan soʻzlar')} <span class="note">(${W.length})</span></h2><div class="card" style="padding:6px 14px"><table class="tbl">${W.slice(0, 300).map(x => `<tr data-wid="${esc(x.id)}"><td><b>${esc(x.w)}</b></td><td>${esc(x.uz || '')}</td><td class="note" style="white-space:nowrap">${st(x.id)}</td><td style="text-align:right;white-space:nowrap"><button class="sm" data-wsay="${esc(x.w)}" aria-label="${T('Listen', 'Tinglash')}">🔊</button> <button class="sm" data-wdel="${esc(x.id)}" aria-label="${T('Remove', 'Oʻchirish')}">✕</button></td></tr>`).join('')}</table></div>` : `<div class="card uempty" style="margin-top:12px"><span class="ubi">${I('layers')}</span><h2 style="margin:0 0 6px">${T('No saved words yet', 'Hali saqlangan soʻz yoʻq')}</h2><p class="note" style="margin:0 0 14px">${T('Open any Reading test or article and tap a word.', 'Istalgan Reading testi yoki maqolani oching va soʻzni bosing.')}</p><button class="pri big" data-go="articles">${T('Open articles', 'Maqolalarni ochish')}</button></div>`}
      <p class="note" style="margin-top:14px">${T('My words are kept on this device.', 'Lugʻatim shu qurilmada saqlanadi.')}</p></div>`;
    /* empty list: one tap gives a starter deck from the free Speaking topics, so the cards work on day one */
    const ue = app.querySelector('.uempty');
    if (ue && !W.length && typeof bank === 'function') {
      const b = document.createElement('button'); b.className = 'pri'; b.style.marginTop = '12px'; b.innerHTML = I('sparkles') + ' ' + T('Add 20 starter words', '20 ta boshlangʻich soʻz qoʻshish'); ue.appendChild(b);
      b.onclick = async () => { b.disabled = true; try { const B = await bank(); const L = []; (B.topics || []).slice(0, 5).forEach(t => (t.vocab || []).slice(0, 4).forEach(v => L.push({ id: 'st:' + t.id + ':' + v.w, w: v.w, uz: v.uz, ex: v.ex }))); wordAdd(L); RV.words() } catch (e) { b.disabled = false } };
    }
    app.querySelectorAll('[data-wsay]').forEach(b => b.onclick = () => { if (window.sayWord) sayWord(b.dataset.wsay) });
    app.querySelectorAll('[data-wdel]').forEach(b => b.onclick = () => { const id = b.dataset.wdel; S('rdwords', G('rdwords', []).filter(x => x.id !== id)); b.closest('tr').remove() });
  };

  /* =====================================================================
     2026-12-12 merge. "Takrorlash" = Mistake book + My words (one page, two tabs);
     "Darajam" = Level test + My score (menu goes to the test until it is done, then to the score page).
     ===================================================================== */
  function revTabs(k) {
    if (cv() !== k || app.querySelector('.revtabs')) return;
    const n1 = dueList().length, W = G('rdwords', []).length;
    const nav = document.createElement('div'); nav.className = 'revtabs';
    nav.innerHTML = `<p class="revk">${I('repeat')} ${T('Review', 'Takrorlash')}</p><div class="revt" role="tablist">${[['mistakes', 'notebook-pen', T('Mistakes', 'Xatolar'), n1], ['words', 'layers', T('Words', 'Soʻzlar'), W]].map(([v, ic, l, c]) => `<button role="tab" aria-selected="${v === k}" class="${v === k ? 'on' : ''}" data-go="${v}">${I(ic)}${l}${c ? ` <span class="revc">${c}</span>` : ''}</button>`).join('')}</div>`;
    const w = app.firstElementChild; (w || app).insertBefore(nav, w ? w.firstChild : null);
  }
  ['mistakes', 'words'].forEach(k => { const o = RV[k]; if (typeof o !== 'function' || o.__rv) return; const f = async function (arg) { const r = await o.apply(this, arguments); if (arg !== 'quiz' && arg !== 'today') try { revTabs(k) } catch (e) { } return r }; f.__rv = 1; RV[k] = f });
  window.uxLevelCard = function () {
    const lv = G('lvl', null); if (!lv && !(window.uxInfo && uxInfo().tried)) return ''; /* nothing yet: the empty level map below has the start button */
    return `<div class="card ubn" style="margin-bottom:18px"><div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${lv ? T('Level test', 'Daraja testi') + `: ${lv.v}/75 · ${esc(lv.lv || lvOf(lv.v))} (${T('estimate', 'taxminiy')})` : T('Start with the level test', 'Daraja testidan boshlang')}</b><small>${lv ? T('Taken', 'Topshirilgan') + ' ' + new Date(lv.at).toLocaleDateString('ru-RU') + '. ' + T('Take it again in a few weeks to see your progress.', 'Bir necha haftadan keyin qayta topshirib, oʻsishingizni koʻring.') : T('20 minutes, 3 short parts, free.', '20 daqiqa, 3 ta qisqa part, bepul.')}</small></span><button data-go="level">${lv ? T('Retake', 'Qayta topshirish') : T('Start', 'Boshlash')} ${I('arrow-right')}</button></div></div>`;
  };
  const rvSt = document.createElement('style');
  rvSt.textContent = `.revtabs{margin:0 0 18px}.revk{margin:0 0 8px;color:var(--mut);font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px}.revt{display:flex;gap:6px;padding:4px;border-radius:var(--r-md);background:var(--soft);border:1px solid var(--line);max-width:420px}.revt button{flex:1;min-height:44px;border:0;border-radius:var(--r-sm);background:none;font-weight:700;color:var(--mut);display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:none}.revt button.on{background:var(--card);color:var(--ink);box-shadow:var(--sh-1)}.revc{font-size:12px;min-width:20px;padding:1px 6px;border-radius:999px;background:var(--mint-s);color:var(--mint-d)}`;
  document.head.appendChild(rvSt);

  /* ---------- dashboard / tools helpers for prep.js ---------- */
  window.uxInfo = function () {
    const lv = G('lvl', null), w = weakest(), B = MB(), eR = est('r'), eL = est('l');
    const tried = attempts().length > 0 || Object.keys(G('rdbest', {})).length + Object.keys(G('lsbest', {})).length > 0;
    return { lv, w, eR, eL, tried, mb: Object.keys(B.items).length, due: dueList().length, fixed: B.done || 0, today: todayState(), onb: G('onb', null), wname: w ? `${SKN[w.s]} Part ${w.p} · ${PN(w.s, w.p)}` : '' };
  };

  /* ---------- profile (prep): level, mistakes, streak, points and the recent results ---------- */
  window.prepProfile = function (me, r) {
    const U = uxInfo(), st = window.prepStreak ? prepStreak().n : 0;
    const v = U.lv ? U.lv.v : null;
    const tl = (ic, b, sub, go) => `<button class="card stat" data-go="${go}" style="text-align:left"><div class="big2">${b}</div><div class="note">${I(ic)} ${sub}</div></button>`;
    const fmt = at => { const d = new Date(at); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') };
    const A = attempts().slice(-8).reverse();
    return `<div class="stats">${tl('graduation-cap', v != null ? v + '<small style="font-size:16px">/75</small>' : '—', v != null ? T('level test', 'daraja testi') + ' · ' + esc(lvOf(v)) + ' (' + T('estimate', 'taxminiy') + ')' : T('take the level test', 'daraja testini ishlang'), v != null ? 'score' : 'level')}${tl('notebook-pen', U.mb, T('in the mistake book', 'ta xato daftarda'), 'mistakes')}${tl('flame', st, T('days in a row', 'kun ketma-ket'), 'today')}${tl('trophy', r?.total ?? 0, T('points · leaderboard', 'ball · reyting'), 'leaders')}</div>
      ${A.length ? `<h2>${T('Recent results', 'Oxirgi natijalar')}</h2><div class="card" style="padding:6px 14px"><table class="tbl">${A.map(a => { const c = Object.values(a.P).reduce((x, y) => x + y[0], 0), n = Object.values(a.P).reduce((x, y) => x + y[1], 0); return `<tr><td class="note">${fmt(a.at)}</td><td>${SKN[a.s]} Test ${a.t} · ${a.m === 'mock' ? T('full mock', 'toʻliq mock') : 'Part ' + Object.keys(a.P)[0]}</td><td style="text-align:right"><b>${c}/${n}</b></td></tr>` }).join('')}</table></div>` : ''}`;
  };

  /* ---------- profile photo (2026-12-20, Islamov): the student puts their own photo on the profile page.
     mls_avatar = "<sid>|data:image/jpeg;base64,…": a 256 px square JPEG (~15–25 KB) made in the browser, kept on the account
     through brand/sync.js (SYNC_KEYS 'avatar' → st_state_put, no new SQL). It is a string on purpose: when another account logs
     in on the same phone sync.js keeps the server copy for strings, and the photo is shown only for the sid it was made for.
     Shown on the profile page, the desktop profile menu (hub.js) and the phone "Men" tab (prep.js). Others never see it. */
  (window.SYNC_KEYS = window.SYNC_KEYS || []).push('avatar');
  const AVOK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  window.prepAvaUrl = function (me) {
    me = me || (window.ME && ME()); if (!me || !me.sid) return '';
    const v = G('avatar', ''); if (typeof v !== 'string') return '';
    const i = v.indexOf('|'); return i > 0 && v.slice(0, i) === String(me.sid) && AVOK.test(v.slice(i + 1)) ? v.slice(i + 1) : '';
  };
  const CAM = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>';
  const avIni = me => esc(String(me.name || '').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase());
  /* profile page: big round photo (or initials) with a camera badge; tap = choose a photo */
  window.prepAvaBtn = function (me) {
    const u = prepAvaUrl(me);
    return `<button type="button" class="pava" data-ava aria-label="${u ? T('Change profile photo', 'Profil rasmini almashtirish') : T('Add a profile photo', 'Profil rasmini qoʻyish')}">${u ? `<img src="${u}" alt="">` : `<span>${avIni(me)}</span>`}<i>${CAM}</i></button>`;
  };
  window.prepAvaLinks = function (me) {
    const u = prepAvaUrl(me);
    return `<p class="pavl"><button type="button" class="lnk" data-ava>${u ? T('Change photo', 'Rasmni almashtirish') : T('Add a photo', 'Rasm qoʻyish')}</button>${u ? ` · <button type="button" class="lnk" data-avadel>${T('Remove', 'Olib tashlash')}</button>` : ''}<span class="pave" role="alert"></span></p>`;
  };
  function avaShrink(f) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(f), im = new Image();
      const end = e => { URL.revokeObjectURL(u); e ? no(e) : 0 };
      im.onload = () => {
        try {
          const w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h); if (!s || w * h > 40e6) throw new Error('size');
          const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n);
          x.imageSmoothingQuality = 'high'; x.drawImage(im, (w - s) / 2, (h - s) / 2, s, s, 0, 0, n, n);
          const d = c.toDataURL('image/jpeg', .82); end(); d.length > 1000 ? ok(d) : no(new Error('empty'));
        } catch (e) { end(e) }
      };
      im.onerror = () => end(new Error('decode'));
      im.src = u;
    });
  }
  const avErr = t => { const e = document.querySelector('.pave'); if (e) e.textContent = t; else if (window.alertBox) alertBox(t) };
  const avRedraw = () => { try { if (cv() === 'account') go('account'); else if (window.navUpdate) navUpdate() } catch (e) { } };
  function avaPick() {
    const me = window.ME && ME(); if (!me) return;
    let inp = document.getElementById('avaIn');
    if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'avaIn'; inp.hidden = true; document.body.appendChild(inp) }
    inp.value = '';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (f.type && !/^image\//.test(f.type)) return avErr(T('Choose a photo (JPG or PNG).', 'Rasm tanlang (JPG yoki PNG).'));
      if (f.size > 25e6) return avErr(T('This photo is too big. Choose a smaller one.', 'Rasm juda katta. Kichikroq rasm tanlang.'));
      avErr(T('Saving…', 'Saqlanmoqda…'));
      try { const d = await avaShrink(f); const m = ME(); if (!m || m.sid !== me.sid) return; if (S('avatar', me.sid + '|' + d) !== false) avRedraw() }
      catch (e) { avErr(T('This photo could not be opened. Try another one (JPG or PNG).', 'Bu rasmni ochib boʻlmadi. Boshqa rasm tanlang (JPG yoki PNG).')) }
    };
    inp.click();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ava]')) { e.preventDefault(); avaPick() }
    else if (e.target.closest('[data-avadel]')) { e.preventDefault(); const m = window.ME && ME(); if (m) S('avatar', m.sid + '|'); avRedraw() /* "<sid>|" = removed: reaches the other phones too */ }
  });
  const avSt = document.createElement('style');
  avSt.textContent = `.pavh{display:flex;align-items:center;gap:14px;min-width:0}.pavh h1{overflow-wrap:anywhere}
.pava{position:relative;flex:none;width:76px;height:76px;min-height:0;padding:0;border-radius:50%;border:2px solid var(--line);background:var(--plum,#0f2a4a);color:var(--acc,#3ddc97);display:grid;place-items:center;font-weight:800;font-size:26px;box-shadow:var(--sh-1);cursor:pointer}
.pava img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.pava i{position:absolute;right:-2px;bottom:-2px;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--mint,#3ddc97);color:#0b1f33;border:2px solid var(--card,#fff)}
.pavl{margin:4px 0 0;font-size:14px;color:var(--mut)}.pavl .lnk{background:none!important;border:0!important;box-shadow:none!important;padding:6px 0;min-height:32px;color:var(--blue)!important;font-weight:700;font-size:14px;cursor:pointer}
.pave{display:block;font-size:13px;color:var(--mut)}.pave:empty{display:none}
.av img,.tav{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}.av:has(img){background:none}
.ptab .ic img.tav{width:24px;height:24px}
@media (max-width:480px){.pava{width:64px;height:64px;font-size:22px}}`;
  document.head.appendChild(avSt);

  /* ---------- section pages: a "continue" card first, the plan / Premium card lower ---------- */
  function sectionTop(s) {
    const x = app.querySelector('.rstat'); if (!x || app.querySelector('.ucont')) return;
    const cur = G(s === 'r' ? 'rdcur' : 'lscur', null), R = stats(s);
    let worst = null; for (const p of PARTS[s]) { const y = R[p]; if (y && (!worst || y.lost > worst.lost)) worst = { p, ...y } }
    const notTried = PARTS[s].find(p => !R[p]);
    let html;
    if (cur && cur.k) { const [n, m, p] = cur.k.split(':');
      html = `<span class="ubi">${I('circle-play')}</span><span><b>${T('Unfinished test', 'Tugallanmagan test')}: ${SKN[s]} Test ${n}${m === 'part' ? ' · Part ' + p : ' · ' + T('full mock', 'toʻliq mock')}</b><small>${T('Your answers are saved.', 'Javoblaringiz saqlangan.')}</small></span><button class="pri" data-go="${s === 'r' ? 'rtest' : 'ltest'}" data-id="${n}|${m}${m === 'part' ? '|' + p : ''}">${T('Continue', 'Davom ettirish')} ${I('arrow-right')}</button>` }
    else { const p = worst && worst.lost ? worst.p : notTried || (worst ? worst.p : 1);
      const why = worst && worst.lost && p === worst.p ? T(`You get ${Math.round(worst.acc * 100)}% here: the biggest loss in ${SKN[s]}.`, `Bu yerda ${Math.round(worst.acc * 100)}% toʻgʻri: ${SKN[s]} dagi eng katta yoʻqotish.`) : T('You have not tried this part yet.', 'Bu partni hali ishlamagansiz.');
      html = `<span class="ubi">${I('target')}</span><span><b>${T('Next for you', 'Siz uchun keyingisi')}: Part ${p} · ${esc(PN(s, p))}</b><small>${why} ~${MIN[s][p]} ${T('min', 'daq')}</small></span><button class="pri" data-uxp="${s}|${p}">${T('Start', 'Boshlash')} ${I('arrow-right')}</button>` }
    const c = document.createElement('div'); c.className = 'card ubn ucont'; c.innerHTML = `<div class="ubr">${html}</div>`;
    x.parentNode.insertBefore(c, x);
    const b = c.querySelector('[data-uxp]'); if (b) b.onclick = () => { const [s2, p2] = b.dataset.uxp.split('|'); b.disabled = true; practisePart(s2, +p2) };
    const dl = [...app.querySelectorAll('h2')].find(h => /PDF|download|Yuklab/i.test(h.textContent)); if (dl) dl.parentNode.insertBefore(x, dl); else app.appendChild(x);
    x.style.marginBottom = '6px';
  }
  function wrapRV(name, s) { const o = RV[name]; if (typeof o !== 'function' || o.__ux) return; const f = async function () { const r = await o.apply(this, arguments); try { if (cv() === name) sectionTop(s) } catch (e) { console.warn('ux', e) } return r }; f.__ux = 1; RV[name] = f }

  function boot() { wrapResult('rdResult', 'r'); wrapResult('lsResult', 'l'); wrapRV('reading', 'r'); wrapRV('listening', 'l') }
  boot(); addEventListener('load', boot);
})();
