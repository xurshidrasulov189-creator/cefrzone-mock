/* CEFRprep "easy to follow" layer (2026-12-09), prep site only. Three signature features and a first-visit flow:
   - #welcome  guests: 3 quick exercises with instant feedback (mls_qk) → 4 short questions → sign-up (data: mls_onb)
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

  /* today's step 1: up to 5 old mistakes that are due, else the ones made today (first day: nothing is due yet) */
  const todayList = () => { const L = dueList(); if (L.length) return L.slice(0, 5); const d = DAY();
    return Object.entries(MB().items).filter(([, x]) => !x.box && Math.floor((x.at + 5 * 36e5) / 864e5) === d).sort((a, b) => a[1].at - b[1].at).slice(0, 5) };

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
      /* the page opened again after a refresh (app.js lastRes): this attempt is already written, only the banner is drawn */
      const old = attempts().some(x => x.s === s && x.at === E.when && +x.t === +E.t.id);
      const part = partsOf(s, E), qs = s === 'r' ? rdQsOf(E) : lsQsOf(E), ok = q => s === 'r' ? rdOk(E.t, q, E.ans[q]) : lsOk(E.t, q, E.ans[q]);
      if (!old) { const A = attempts(); A.push({ s, t: E.t.id, m: E.mode, at: E.when, P: part }); S('patt', A.slice(-300)) }
      const blank = q => { const v = E.ans[q]; return v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.filter(x => x != null && String(x).trim()).length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) };
      /* a question left empty is not a mistake to learn from: it stays out of the book */
      if (!old) try { fixed = bookAdd(s, E, qs.filter(q => !ok(q) && !blank(q)), qs.filter(ok)) } catch (e) { console.warn('mbook', e) }
      if (!old) R = routeAfter(s, E, part);
      else { const Q = G('route', null), st = Q && Q.steps && Q.steps[Q.i - 1]; if (st && st.s === s && +st.t === +E.t.id && +st.p === +E.part && Date.now() - Q.at < 7 * 864e5) R = Q }
      /* any finished part counts as today's part, also one opened from the bot or the menu (2026-12-26) */
      if (!old && !R && !E.duel && !todayState().s[1]) todayMark(1);
      if (R && R.k === 'today' && R.i >= R.steps.length) { todayMark(1); try { localStorage.removeItem('mls_route') } catch (e) { } }
      afterResult.last = { key, R, fixed, ...fixPick(s, E, qs.filter(q => !ok(q) && !blank(q))), wrong: qs.filter(q => !ok(q) && !blank(q)).length, empty: qs.filter(q => !ok(q) && blank(q)).length };
    } else if (afterResult.last && afterResult.last.key === key) ({ R, fixed } = afterResult.last);
    const L = afterResult.last && afterResult.last.key === key ? afterResult.last : {};
    if (R && R.k === 'level') {
      if (R.i < R.steps.length) { const nx = R.steps[R.i], [v, id] = stepGo(nx);
        banner(`<div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${T('Level test', 'Daraja testi')}: ${R.i}/${R.steps.length} ${T('done', 'tayyor')}</b><small>${T('Next', 'Keyingisi')}: ${stepName(nx)} · ~${MIN[nx.s][nx.p]} ${T('min', 'daq')}</small></span><button class="pri" data-go="${v}" data-id="${id}">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button></div>`); midLevel() }
      else { const v = finishLevel(R); banner(`<div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${T('Level test finished!', 'Daraja testi tugadi!')}</b><small>${T('Your estimated score', 'Taxminiy ballingiz')}: ${v}/75 · ${esc(lvOf(v))}</small></span><button class="pri" data-go="level">${T('See my result', 'Natijani koʻrish')} ${I('arrow-right')}</button></div>`) }
    } else if (R && R.k === 'today') {
      banner(`<div class="ubr"><span class="ubi">${I('zap')}</span><span><b>${T('Today\'s 20 minutes', 'Bugungi 20 daqiqa')}: ${todayDone()}/3</b><small>${T('The part is done. Keep going.', 'Part bajarildi. Davom eting.')}</small></span><button class="pri" data-go="today">${T('Continue', 'Davom etish')} ${I('arrow-right')}</button></div>`);
    } else if (E.first && window.prepFirstBanner) {
      banner(prepFirstBanner(E)); /* first practice after sign-up (brand/funnel.js) */
    } else if (L.wrong || L.fixed || L.empty) {
      const em = L.empty ? T(`${L.empty} left empty (not added to the book)`, `${L.empty} ta savol boʻsh qoldi (daftarga qoʻshilmadi)`) : '';
      banner(`<div class="ubr"><span class="ubi">${I('notebook-pen')}</span><span><b>${L.wrong ? T(`${L.wrong} mistakes went to your mistake book`, `${L.wrong} ta xato «Xato daftari»ga tushdi`) : ''}${L.wrong && L.fixed ? ' · ' : ''}${L.fixed ? T(`${L.fixed} fixed`, `${L.fixed} tasi tuzatildi`) : ''}${!L.wrong && !L.fixed ? em : ''}</b><small>${L.wrong && em ? em + '. ' : ''}${L.wrong || L.fixed ? T('They come back in a few days until you get them right.', 'Ular toʻgʻri javob bermaguningizcha bir necha kundan keyin qaytib keladi.') : T('Next time try every question: a guess is better than an empty box.', 'Keyingi safar har bir savolga javob bering: taxmin boʻsh joydan yaxshiroq.')}</small></span>${fixOn(s, E) && L.ids && L.ids.length ? `<button class="pri" id="uFix">${T('Fix them now', 'Hozir tuzatish')} · ${fixTime(L.ids)} ${I('arrow-right')}</button>` : `<button data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button>`}</div>`);
      const fx = document.querySelector('#uFix'); if (fx) { if (L.fixSeen !== key) { L.fixSeen = key; if (window.prepEv) prepEv('mist_seen') } fx.onclick = () => { if (window.prepEv) prepEv('mist_go'); go('mistakes', 'now') } }
      easier(s, E);
    }
  }
  /* the second and later full mocks of a skill: the first one and this one, side by side (2026-12-25; switch PREP_FIX.grow).
     Only different tests are compared: the same test again is easier. No promise and no offer. */
  function growCard(s, E) {
    if (!(window.PREP_FIX && PREP_FIX.grow) || E.mode !== 'mock' || E.duel || document.querySelector('#uGrow')) return;
    const at = document.querySelector('.ubn'), M = attempts().filter(a => a.s === s && a.m === 'mock' && a.P && a.at <= E.when).sort((a, b) => a.at - b.at), now = M[M.length - 1];
    if (!now || now.at !== E.when || M.slice(0, -1).some(a => +a.t === +now.t)) return;
    const old = M[0]; if (old === now) return;
    const sc = a => to75(Object.values(a.P).reduce((x, p) => x + p[0], 0), 35), a = sc(old), b = sc(now), d = b - a;
    const D = PARTS[s].filter(p => old.P[p] && now.P[p]).map(p => [p, now.P[p][0] - old.P[p][0]]).sort((x, y) => d > 0 ? y[1] - x[1] : x[1] - y[1]), top = D[0];
    const n = M.length, bar = (l, v, c) => `<div class="ugr"><span>${l}</span><i><b class="${c}" style="width:${Math.max(4, Math.round(v / 75 * 100))}%"></b></i><strong>${v}</strong></div>`;
    const h = `<div class="card ugrow" id="uGrow"><h3>${I('trending-up')} ${T(`Before and now: ${SKN[s]}`, `Oldin va hozir: ${SKN[s]}`)}</h3>${bar(T('1st mock', '1-mock'), a, '')}${bar(T(`Mock ${n}`, `${n}-mock`), b, 'on')}
      <p>${d > 0 ? `<b>+${d} ${T('points', 'ball')}.</b> ${top && top[1] > 0 ? T(`You grew most in Part ${top[0]}: ${top[1]} more right answers.`, `Eng koʻp Part ${top[0]} da oʻsdingiz: ${top[1]} ta koʻproq toʻgʻri javob.`) : ''}`
        : d === 0 ? T('The same score as in your first mock.', 'Ball birinchi mockdagi bilan bir xil.') + (top && top[1] < 0 ? ' ' + T(`Look at Part ${top[0]} again.`, `Part ${top[0]} ni qayta koʻring.`) : '')
          : T(`${-d} points lower than the first mock. One mock is not a conclusion yet.`, `Birinchi mockdan ${-d} ball past. Bitta mock hali xulosa emas.`) + (top && top[1] < 0 ? ' ' + T(`Most was lost in Part ${top[0]}.`, `Eng koʻp yoʻqotish Part ${top[0]} da.`) : '')}</p><small>${T('An estimate on the 0–75 scale.', '0–75 shkalasida taxminiy.')}</small></div>`;
    const res = document.querySelector('.rres') || at; if (!res) return; res.insertAdjacentHTML('afterend', h); if (window.prepEv) prepEv('grow_seen');
  }
  /* between the parts of the level test: only "1/3 tayyor · Davom etish"; the full result of the part opens on request */
  function midLevel() {
    const b = document.querySelector('.ubn'), w = b && b.parentNode; if (!w) return;
    w.classList.add('ulvmid');
    const m = document.createElement('p'); m.className = 'note ulvmore'; m.innerHTML = `<button type="button">${T('Show this part\'s answers', 'Shu part javoblarini koʻrish')}</button>`;
    b.after(m); m.firstChild.onclick = () => { w.classList.remove('ulvmid'); m.remove() };
  }
  /* the free exercise on the mistakes of this result (2026-12-25, instead of the Premium offer; switch: PREP_FIX.mist in brand/funnel.js):
     up to 5 questions of the part with most mistakes, answered again without the text, then a new free test of the same part */
  const fixOn = (s, E) => !!(window.PREP_FIX && PREP_FIX.mist) && !E.duel && !window.__hwRl && !(typeof rdGuided === 'function' && rdGuided(E, s === 'r' ? 'rtest' : 'ltest')); /* homework runs stay in the homework */
  const fixTime = ids => { const n = Math.min(5, (ids || []).length); return T(`${n} ${n > 1 ? 'questions' : 'question'}`, `${n} ta savol`) };
  function fixPick(s, E, wrong) {
    const by = {}, B = MB(); wrong.forEach(q => { const it = B.items[s + ':' + E.t.id + ':' + q]; if (!it || it.mode === 'reveal' || (s === 'l' && it.p === 3)) return; /* a map or "Speaker 1" makes no sense without the picture / the sound */ const p = s === 'r' ? rdPartOf(q) : lsPartOf(E.t, q).n; (by[p] = by[p] || []).push(q) });
    const p = Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
    return { p: +p || 0, ids: p ? by[p].slice(0, 5).map(q => s + ':' + E.t.id + ':' + q) : [] };
  }
  window.uxTodayWrong = () => { const d = DAY(); return Object.values(MB().items).filter(x => Math.floor((x.at + 5 * 36e5) / 864e5) === d).length };
  /* the next test of this part that is open for the student and not done yet; 0 = none left */
  async function nextOpen(s, p) {
    try { if (s === 'l') await loadMod('listening'); await (s === 'r' ? rdState() : lsState()) } catch (e) { return -1 }
    const B = G(s === 'r' ? 'rdbest' : 'lsbest', {}), N = (s === 'r' ? RD.n : LS.n) || 0;
    for (let n = 1; n <= N; n++) if (!(s === 'r' ? rdLocked(n) : lsLocked(n)) && !B[`${n}:part:${p}`] && !B[`${n}:mock:0`]) return n;
    return N ? 0 : -1;
  }
  async function fixNow() {
    const L = afterResult.last, s = L && L.key[0], B = MB(), list = ((L && L.ids) || []).filter(id => B.items[id]).map(id => ['now:' + id, B.items[id]]); /* another id: the book's own dates stay */
    if (!list.length) return go('mistakes');
    runQuiz(list, async (g, n) => {
      if (window.prepEv) prepEv('mist_done');
      app.innerHTML = skel(2);
      const nx = L.p ? await nextOpen(s, L.p) : -1; if (cv() !== 'mistakes') return;
      let pr = true; try { pr = !!(window.pmState && await Promise.race([pmState(), new Promise(r => setTimeout(() => r(true), 3000))])) } catch (e) { }
      if (cv() !== 'mistakes') return;
      const pt = `${SKN[s]} Part ${L.p}`;
      app.innerHTML = `<div class="uw"><div class="card uempty"><span class="ubi">${I(g === n ? 'party-popper' : 'notebook-pen')}</span><h2 style="margin:0 0 6px">${T(`${g} of ${n} fixed`, `${n} tadan ${g} tasini tuzatdingiz`)}</h2>
        <p class="note" style="margin:0 0 14px">${T('They come back tomorrow, so that you remember them.', 'Esda qolishi uchun ular ertaga yana qaytadi.')}</p>
        <div class="row" style="justify-content:center">${nx > 0 ? `<button class="pri big" id="uFixNx">${T(`New: ${pt}, Test ${nx}`, `Yangisi: ${pt}, Test ${nx}`)} · ~${MIN[s][L.p]} ${T('min', 'daq')} ${I('arrow-right')}</button>` : ''}<button class="big${nx > 0 ? '' : ' pri'}" data-go="home">${T('Home', 'Bosh sahifa')}</button></div>
        ${nx === 0 && !pr ? `<p class="note" id="uFixPm" style="margin:14px 0 0">${T(`You have done every free ${pt}.`, `Bepul ${pt} mashqlarining hammasini ishladingiz.`)} <a href="#" class="uqpm" data-go="premium">${T('The rest is in Premium.', 'Davomi Premiumda.')}</a></p>` : ''}</div></div>`;
      window.scrollTo(0, 0);
      if (nx === 0 && !pr && window.prepEv) prepEv('mist_end');
      const b = q$('#uFixNx'); if (b) b.onclick = () => { if (window.prepEv) prepEv('mist_next'); go(s === 'r' ? 'rtest' : 'ltest', `${nx}|part|${L.p}`) };
    });
  }
  /* a hard result (under half right): one easier step instead of leaving with a low score (2026-12-23) */
  function easier(s, E) {
    const qs = s === 'r' ? rdQsOf(E) : lsQsOf(E), right = qs.filter(q => s === 'r' ? rdOk(E.t, q, E.ans[q]) : lsOk(E.t, q, E.ans[q])).length, B = document.querySelector('.ubr');
    if (!B || !qs.length || right / qs.length >= .5 || document.querySelector('#uEasy') || E.back === 'hw' || E.duel) return;
    const p1 = !(E.mode === 'part' && +E.part === 1); if (!p1 && document.querySelector('#uFix')) return; /* the same step is already in the banner */
    const t = p1 ? T(`A shorter one: ${s === 'r' ? 'Reading' : 'Listening'} Part 1`, `Osonrogʻi: ${s === 'r' ? 'Reading' : 'Listening'} Part 1`) : T('Look at these mistakes with explanations', 'Shu xatolarni izohi bilan koʻring');
    B.insertAdjacentHTML('afterend', `<div class="ubr" id="uEasy"><span class="ubi">${I('zap')}</span><span><b>${T('This one was hard, that is normal', 'Bu qiyinroq chiqdi, bu normal holat')}</b><small>${t}, ~${p1 ? MIN[s][1] : 4} ${T('min', 'daqiqa')}</small></span><button class="pri">${T('Start', 'Boshlash')} ${I('arrow-right')}</button></div>`);
    document.querySelector('#uEasy button').onclick = () => { if (window.prepEv) try { prepEv('easy_go') } catch (e) { } p1 ? practisePart(s, 1) : go('mistakes') };
  }
  function wrapResult(name, s) { const o = window[name]; if (typeof o !== 'function' || o.__ux) return; const f = function () { const r = o.apply(this, arguments); try { afterResult(s); growCard(s, s === 'r' ? RD.E : LS.E) } catch (e) { console.warn('ux', e) } if (window.sellResult) try { sellResult(s) } catch (e) { console.warn('ux', e) } return r }; f.__ux = 1; window[name] = f }

  /* ---------- today ---------- */
  function todayState() { const d = DAY(); let x = G('today', null); if (!x || x.d !== d) x = { d, s: [0, 0, 0] }; return x }
  function todayMark(i) { const x = todayState(); x.s[i] = 1; S('today', x); if (x.s.every(Boolean) && window.prepCelebrate) setTimeout(() => prepCelebrate(1, T('Today\'s 20 minutes done', 'Bugungi 20 daqiqa bajarildi')), 300) }
  /* word cards of today: the step is done when as many cards were answered as there were at the start (x.w), not when the page opens */
  const srsAhead = () => { const d = DAY(), Z = G('srs', {}); return Object.keys(Z).filter(k => Array.isArray(Z[k]) && Z[k][1] > d).length };
  const todayDone = () => { const x = todayState(); if (x.w && !x.s[2] && srsAhead() - x.k >= x.w) { todayMark(2); return todayState().s.filter(Boolean).length } return x.s.filter(Boolean).length };
  /* a step with nothing to do counts as done without a tap ("Bugun kerak emas") */
  function todayAuto(i) { const x = todayState(); x.s[i] = 1; x.e = x.e || {}; x.e[i] = 1; S('today', x) }
  window.uxStepGo = stepGo;
  window.uxToday = () => ({ done: todayDone(), d: todayState() });

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.uw{max-width:760px;margin:0 auto}.uw.wide{max-width:1000px}
.uob{max-width:620px;margin:2vh auto 0}
.uprog{display:flex;gap:6px;margin:4px 0 18px}.uprog i{flex:1;height:6px;border-radius:99px;background:var(--line)}.uprog i.on{background:var(--acc)}
.uobh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.uobh button{min-height:44px;padding:4px 10px;border:0;background:none;color:var(--mut)}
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
.uqt{margin:0 0 16px;padding:16px 18px;border-radius:16px;background:var(--soft);border-left:4px solid var(--acc);color:var(--ink);font-size:19px;line-height:1.45;font-weight:600}
.uqk h1{font-size:clamp(20px,5.4vw,26px);margin-bottom:14px}.uqk .uopt{min-height:56px;opacity:1;justify-content:flex-start}.uqk #qkNext{scroll-margin-bottom:calc(110px + var(--tg-safe-area-inset-bottom,0px))}@media(hover:none){.uqk .uopt:not(.ok):not(.no):hover{border-color:var(--line)}}
.uopt.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 13%,var(--card))}.uopt.ok .ck{background:var(--ok);border-color:var(--ok);color:#fff}
.uopt.no{border-color:var(--red);background:color-mix(in srgb,var(--red) 10%,var(--card))}.uopt.no .ck{background:var(--red);border-color:var(--red);color:#fff}
html[data-pt=dark] .uqk .uopt.ok{border-color:var(--ok)!important;background:color-mix(in srgb,var(--ok) 20%,var(--card))!important}html[data-pt=dark] .uqk .uopt.no{border-color:var(--red)!important;background:color-mix(in srgb,var(--red) 18%,var(--card))!important}
.uqf{margin-top:14px;padding:12px 14px;border-radius:14px;font-size:16px;line-height:1.45;color:var(--ink);background:color-mix(in srgb,var(--ok) 13%,var(--card))}.uqf.no{background:color-mix(in srgb,var(--red) 10%,var(--card))}
.ugrow{margin-top:14px;padding:16px 18px}.ugrow h3{margin:0 0 12px;font-size:18px;display:flex;gap:8px;align-items:center}.ugr{display:grid;grid-template-columns:64px 1fr 32px;gap:10px;align-items:center;margin:8px 0;font-size:15px}.ugr i{height:12px;border-radius:99px;background:color-mix(in srgb,var(--mut) 18%,transparent);overflow:hidden}.ugr i b{display:block;height:100%;border-radius:99px;background:var(--mut)}.ugr i b.on{background:var(--acc)}.ugr strong{text-align:right;font-size:18px}.ugrow p{margin:12px 0 4px;line-height:1.45}.ugrow small{color:var(--mut);font-size:14px}.uqpm{display:inline-block;padding:12px 4px;color:var(--amb-d,#8a5200);font-weight:700}html[data-pt=dark] .uqpm{color:var(--amb)}.uqn{text-align:center;margin-top:16px}.uqr{text-align:center;padding:26px 20px}.uqr .sub{margin-bottom:0}
.uqi{display:inline-grid;place-items:center;width:60px;height:60px;border-radius:18px;background:var(--mint-s);color:var(--mint-d)}.uqi svg{width:30px;height:30px}
.uqs{margin:10px 0 2px;font-size:26px;font-weight:700;color:var(--mut)}.uqs b{font-size:54px;font-weight:800;letter-spacing:-.03em;color:var(--ink)}
.uobd{padding:16px}.uobd label{display:block;font-weight:700;margin-bottom:8px}.uobd input{width:100%;font-size:18px;min-height:52px}.uobd .note{margin:10px 0 0}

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
.uchips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}.uchips button{min-height:44px;padding:4px 14px;border-radius:99px;font-size:14px}.uchips button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.uring{--p:0;width:92px;height:92px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--acc) calc(var(--p)*1%),color-mix(in srgb,var(--mut) 18%,transparent) 0);flex:none}
.uring b{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;background:var(--card);font-size:22px}
.ulv .ulvok{display:flex;gap:8px;align-items:center;margin:0 0 12px;padding:10px 14px;border-radius:14px;background:color-mix(in srgb,var(--acc) 12%,var(--card));border:1px solid color-mix(in srgb,var(--acc) 45%,var(--line));font-weight:600;font-size:15px}
.ulv .ulvok svg{flex:none;color:var(--ok)}
.ulvf{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:8px}.ulvf li{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.45}.ulvf li svg{flex:none;width:20px;height:20px;margin-top:1px;color:var(--mut)}
.ulveta{display:flex;gap:14px;align-items:center;margin-top:14px;padding:16px 18px}.ulveta>div{flex:1;min-width:0}.ulveta .note{margin:4px 0 0;font-size:14.5px;line-height:1.45}
.ulvw{display:block;font-size:clamp(22px,6vw,28px);font-weight:800;letter-spacing:-.02em;line-height:1.15}.ulvw small{font-size:15px;font-weight:700;color:var(--mut)}
.ulv #lvPlan{margin-top:16px}
.ulvmid>:not(.ubn):not(.ulvmore){display:none!important}.ulvmore{text-align:center}.ulvmore button{min-height:44px;font-size:14px}
.ulvd{margin-top:14px;padding:12px 16px}.ulvd summary{cursor:pointer;font-weight:700;min-height:28px;display:flex;align-items:center}.ulvd .usteps{margin-top:12px}
.ulvl{text-align:center;margin-top:16px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;align-items:center}.ulvl a{display:inline-flex;gap:5px;align-items:center;min-height:44px}.ulvl svg{width:16px;height:16px}

@media(max-width:560px){.usteps li{flex-wrap:wrap}.usteps li>span:nth-child(2){flex:1 1 calc(100% - 50px);min-width:0}.usteps .act{margin-left:42px;align-self:auto}}
@media(max-width:760px){.uopts.two{grid-template-columns:1fr}.utiles{grid-template-columns:1fr 1fr}.umr{grid-template-columns:1fr auto;gap:6px 10px}.umr .umb{grid-column:1/-1;grid-row:2}}
`;
  document.head.appendChild(st);

  /* =====================================================================
     1. first visit (Islamov 2026-12-21: "maximum 4 ta savol"): target score → current level (rough) → minutes a day →
        exam date, then straight to the full sign-up (phone, full name, own password; brand/guide.js + reading.js rdLogin).
        The exam date goes to mls_exam (home chip "Imtihongacha N kun"); a guest's date also to mls_examPend, which
        brand/grow.js pushes to the account once after sign-up. Answers: mls_onb / mls_onbd / mls_onbi (synced keys).
     ===================================================================== */
  const s2d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5), d2s = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const exLeft = ex => { if (!ex || !/^\d{4}-\d\d-\d\d$/.test(ex)) return null; const n = s2d(ex) - DAY(); return n >= 0 && n <= 400 ? n : null };
  window.uxExLeft = exLeft; /* sign-up page (reading.js) */
  const whenOf = n => n == null ? '0' : n <= 31 ? '1' : n <= 92 ? '3' : '6';
  const OBQ = () => [
    { k: 'target', h: T('What score do you want?', 'Maqsadingiz necha ball?'), sub: T('On the 0–75 Multilevel scale.', 'Multilevel 0–75 ballik shkalasi boʻyicha.'), o: [
      ['B1', 'flag', 'B1 · 38–50', T('B1 certificate', 'B1 sertifikat')], ['B2', 'flag', 'B2 · 51–64', T('B2 certificate', 'B2 sertifikat')], ['C1', 'trophy', 'C1 · 65–75', T('C1 certificate', 'C1 sertifikat')]] },
    { k: 'cur', h: T('What is your level now?', 'Hozirgi darajangiz qanday?'), sub: T('A rough guess is fine.', 'Taxminan boʻlsa ham yetadi.'), o: [
      ['A2', 'sparkles', T('Beginner / A2', 'Boshlangʻich / A2'), T('I understand simple texts', 'Oddiy matnlarni tushunaman')], ['B1', 'book-open', 'B1', T('I understand most everyday English', 'Kundalik inglizchaning koʻp qismini tushunaman')], ['B2', 'award', 'B2', T('I read and listen with few problems', 'Oʻqish va tinglashda muammo kam')], ['?', 'circle-help', T('I don\'t know', 'Bilmayman'), '']] },
    { k: 'mins', h: T('How much time a day can you study?', 'Kuniga qancha vaqt ajrata olasiz?'), sub: T('Even 20 minutes a day works if it is every day.', 'Har kuni boʻlsa, 20 daqiqa ham natija beradi.'), o: [
      ['15', 'clock', T('15–20 minutes', '15–20 daqiqa'), ''], ['30', 'clock', T('About 30 minutes', '30 daqiqa atrofida'), ''], ['60', 'clock', T('An hour or more', '1 soat va undan koʻp'), '']] },
    { k: 'exam', date: 1, h: T('When is your exam?', 'Imtihoningiz qachon?'), sub: T('We count the days for you.', 'Imtihongacha qolgan kunlarni sanab boramiz.') },
  ];
  /* 1a. the 1-minute exercise before the 4 questions (Islamov 2026-12-23: a guest first tries, then signs up): 3 easy items
         (A2–B1), right / wrong + a one-line reason at once, then the score. Guests only, once per device, can be skipped.
         mls_qk {i, a: [chosen option per item], done: time, skip, paid}. The XP shown on the result is really given at sign-up
         (brand/funnel.js stDone); uxQk() is read there and on the sign-up form (reading.js). */
  const QK = () => [
    { sk: 'Reading', t: 'Hi Dilnoza! Our lesson starts at 4:00 today, not 5:00. Please don\'t be late.', q: T('What time does the lesson start today?', 'Bugun dars soat nechada boshlanadi?'),
      o: ['5:00', '4:00', '4:30'], c: 1, x: T('“at 4:00 today, not 5:00” = today at 4:00, not at 5:00.', '«at 4:00 today, not 5:00», yaʼni bugun 5:00 da emas, 4:00 da.') },
    { sk: T('Grammar', 'Grammatika'), t: 'I was very tired, ____ I went to bed early.', q: T('Which word goes in the gap?', 'Boʻsh joyga qaysi soʻz mos?'),
      o: ['but', 'because', 'so'], c: 2, x: T('Tired → went to bed early. “so” shows the result.', 'Charchagan, shuning uchun erta yotgan. Natijani «so» (shuning uchun) bildiradi.') },
    { sk: 'Writing', t: 'Yesterday I go to the cinema.', q: T('Which word is wrong?', 'Qaysi soʻz xato?'),
      o: ['Yesterday', 'go', 'cinema'], c: 1, x: T('Yesterday is in the past, so “went”. Your own writing is checked like this too.', 'Yesterday = kecha, shuning uchun «went» boʻladi. Oʻzingiz yozgan matn ham shunday tekshiriladi.') },
  ];
  const qkOk = K => QK().reduce((n, q, k) => n + (K.a[k] === q.c ? 1 : 0), 0);
  let qkMem = null; /* the answer given on the landing, for a browser that cannot save */
  const qkGet = () => { const K = G('qk', null) || qkMem; if (!K || !Array.isArray(K.a)) return { i: 0, a: [] }; K.i = Math.max(0, Math.min(QK().length, Math.floor(+K.i) || 0)); return K };
  let qkSeen = 0; /* also in memory: a browser with blocked storage must not repeat the exercise forever */
  window.uxQk = () => { const K = qkGet(); if (!K.done || K.paid) return null; const c = qkOk(K); return { c, n: QK().length, xp: Math.max(1, c) * 5 } };
  /* question 1 on the landing itself (2026-12-25: most new devices left without tapping "Bepul boshlash"). A tap stores the answer
     and opens #welcome, where the same question shows right / wrong. The words are copied in index.html (early hero): change both. */
  window.uxHero = () => {
    if (!(window.PREP_FIX && PREP_FIX.hero) || ME()) return '';
    const K = qkGet(); if (K.a.length || K.seen || K.done || (G('onbd', {}) || {}).target) return '';
    const q = QK()[0];
    return `<div class="uhq"><small>${T('Try it now', 'Hozir sinab koʻring')}</small><p lang="en">${esc(q.t)}</p><b id="uhqQ">${q.q}</b><div role="group" aria-labelledby="uhqQ">${q.o.map((o, k) => `<button type="button" data-hq="${k}">${esc(o)}</button>`).join('')}</div></div>`;
  };
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-hq]'); if (!b) return;
    const K = qkGet(); if (!K.a.length) { K.a[0] = +b.dataset.hq; qkMem = K; S('qk', K); if (window.prepEv) try { prepEv('qk_start'); prepEv('qk_hero') } catch (x) { } }
    go('welcome');
  });
  window.uxQkPaid = () => { const K = qkGet(); K.paid = 1; S('qk', K) };
  /* signed in with a result nobody claimed = an existing account (a new one is paid before this): drop it, so the next person on a shared phone does not get it */
  if (window.onRoute) window.onRoute(() => { if (ME() && uxQk()) uxQkPaid() }, true);
  function quick(next) {
    const Q = QK(), K = qkGet(), ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
    const save = () => S('qk', K), leave = () => { K.seen = qkSeen = 1; save(); next() };
    /* the second tap of a double tap must not hit what has just been drawn under the finger */
    let at = 0; const fast = () => Date.now() - at < 350;
    if (!K.i && !K.a.length) ev('qk_start');
    const draw = () => {
      if (cv() !== 'welcome') return;
      at = Date.now();
      if (K.i >= Q.length) {
        const c = qkOk(K), n = Q.length, xp = Math.max(1, c) * 5;
        if (!K.done) { K.done = Date.now(); save(); ev('qk_done') }
        app.innerHTML = `<div class="uob uqk"><div class="card uqr"><span class="uqi">${I(c === n ? 'trophy' : 'flag')}</span>
          <p class="uqs"><b>${c}</b> / ${n}</p>
          <h1>${c === n ? T('Excellent, all correct!', 'Zoʻr, hammasi toʻgʻri!') : c === 2 ? T('Well done, 2 out of 3!', 'Yaxshi, 3 tadan 2 tasi toʻgʻri!') : T('You have made a start!', 'Boshladingiz, eng muhimi shu!')}</h1>
          <p class="sub">${c >= 2 ? T('Now let us build your plan.', 'Endi rejangizni tuzamiz.') : T('Every mistake here comes with a simple explanation, just like these.', 'Bu yerda har bir xato shunday oddiy tilda tushuntiriladi.')} ${T(`Save your result: ${xp} XP goes to your account.`, `Natijangizni saqlang: ${xp} XP akkauntingizga yoziladi.`)}</p>
          <button type="button" class="pri big ugo" id="qkSave">${T('Save my result', 'Natijani saqlash')} ${I('arrow-right')}</button>
          <p class="note" style="margin:12px 0 0">${T('4 short questions, then a free sign-up.', '4 ta qisqa savol, keyin bepul roʻyxatdan oʻtasiz.')}</p>${window.uxTour && uxTour() ? `<p style="margin:6px 0 0">${uxTour(T('First show me the platform · 1 minute', 'Avval platformani koʻrsating · 1 daqiqa'))}</p>` : ''}</div></div>`;
        q$('#qkSave').onclick = () => { if (fast()) return; ev('qk_save'); leave() };
        return window.scrollTo(0, 0);
      }
      const q = Q[K.i], a = K.a[K.i], did = a !== undefined, ok = a === q.c;
      app.innerHTML = `<div class="uob uqk"><div class="uobh"><b>${T('1-minute exercise', '1 daqiqalik mashq')} · ${q.sk}</b><span class="note">${K.i + 1} / ${Q.length}</span></div>
        <div class="uprog">${Q.map((_, k) => `<i class="${k <= K.i ? 'on' : ''}"></i>`).join('')}</div>
        <p class="uqt" lang="en">${esc(q.t)}</p><h1>${q.q}</h1>
        <div class="uopts">${q.o.map((o, k) => `<button type="button" class="uopt${did && k === q.c ? ' ok' : did && k === a ? ' no' : ''}" data-k="${k}"${did ? ' disabled' : ''}><b>${esc(o)}</b>${did && (k === q.c || k === a) ? `<span class="ck">${I(k === q.c ? 'check' : 'x')}</span>` : ''}</button>`).join('')}</div>
        <div id="qkFb" role="status">${did ? `<div class="uqf ${ok ? 'ok' : 'no'}"><b>${ok ? T('Correct!', 'Toʻgʻri!') : T('Not quite.', 'Notoʻgʻri.')}</b> ${q.x}</div>` : ''}</div>
        ${did ? `<button type="button" class="pri big ugo" id="qkNext">${K.i === Q.length - 1 ? T('See my result', 'Natijani koʻrish') : T('Next question', 'Keyingi savol')} ${I('arrow-right')}</button>`
          : `<p class="note uqn"><a href="#" id="qkSkip">${T('Skip', 'Oʻtkazib yuborish')}</a>${K.i ? '' : ` · ${T('Already have an account?', 'Akkauntingiz bormi?')} <a href="#" id="obIn">${T('Log in', 'Kirish')}</a>`}</p>`}</div>`;
      app.querySelectorAll('.uopt').forEach(b => b.onclick = () => { if (fast() || K.a[K.i] !== undefined) return; K.a[K.i] = +b.dataset.k; save(); draw(); const nx = q$('#qkNext'); if (nx) { nx.focus({ preventScroll: true }); nx.scrollIntoView({ block: 'nearest' }) } });
      const nx = q$('#qkNext'); if (nx) nx.onclick = () => { if (fast()) return; K.i++; save(); draw(); window.scrollTo(0, 0) };
      const sk = q$('#qkSkip'); if (sk) sk.onclick = e => { e.preventDefault(); if (fast()) return; K.skip = 1; ev('qk_skip'); leave() };
      const li = q$('#obIn'); if (li) li.onclick = e => { e.preventDefault(); if (fast()) return; S('authMode', 'in'); go('account') };
    };
    draw(); window.scrollTo(0, 0);
    { const nx = q$('#qkNext'); if (nx) nx.scrollIntoView({ block: 'nearest' }) } /* answered on the landing: the next button in view */
  }
  RV.welcome = async function (arg) {
    /* a guest who has not started the 4 questions yet: the quick exercise first */
    if (!ME() && arg !== 'edit' && !qkSeen && !qkGet().seen && !(G('onbd', {}) || {}).target) return quick(() => RV.welcome('quick'));
    const Q = OBQ(), A = G('onbd', {}) || {};
    const old = A.first !== undefined || A.qz !== undefined; /* earlier versions (2026-12-09 / 2026-12-21 morning): start again, keep matching answers */
    if (old) ['first', 'hard', 'name', 'qz', 'qzSeen', 'qzEv', 'planEv'].forEach(k => delete A[k]);
    if (A.exam === undefined) { const ex = G('exam', null); if (exLeft(ex) != null) A.exam = ex }
    let i = arg === 'edit' || old ? 0 : Math.min(+(G('onbi', 0)) || 0, Q.length - 1), busy = arg === 'quick' ? 1 : 0;
    if (busy) setTimeout(() => { busy = 0 }, 350); /* a double tap on "Natijani saqlash" must not choose a target */
    const saveD = () => { S('onbd', A); S('onbi', i) };
    const ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
    if (!i && !A.target) ev('onb_start');
    const setExam = v => {
      A.exam = v || null; A.when = whenOf(exLeft(v));
      if (v) { A.exSet = 1; if (ME() && window.gwSaveExam) gwSaveExam(v); else { S('exam', v); S('examPend', v) } }
      else if (A.exSet) { A.exSet = 0; try { localStorage.removeItem('mls_examPend') } catch (e) { } if (ME() && window.gwSaveExam) gwSaveExam(null); else try { localStorage.removeItem('mls_exam') } catch (e) { } }
    };
    const cdText = n => n === 0 ? T('The exam is today.', 'Imtihon bugun.') : T(`${n} days until the exam.`, `Imtihongacha ${n} kun qoldi.`);
    /* after question 4: save, then the full sign-up (guests) or home (signed in) */
    const finish = () => {
      S('onb', { target: A.target, cur: A.cur, mins: A.mins, exam: A.exam || null, when: A.when || '0', at: Date.now() }); ev('onb_done');
      try { localStorage.removeItem('mls_onbi') } catch (e) { }
      if (ME()) return go('home');
      S('afterLogin', 'home'); S('authMode', 'up'); go('account'); /* Islamov 2026-12-21: the 4 questions ARE the level check; no level test step after sign-up */
    };
    const draw = () => {
      if (cv() !== 'welcome') return;
      const q = Q[i], last = i === Q.length - 1;
      let body;
      if (q.date) {
        const t = DAY(), live = exLeft(A.exam) != null;
        body = `<div class="card uobd"><label for="obDate">${T('Exam date', 'Imtihon sanasi')}</label><input type="date" id="obDate" min="${d2s(t)}" max="${d2s(t + 400)}" value="${live ? esc(A.exam) : ''}">
          <p class="note" id="obDn" aria-live="polite">${live ? cdText(exLeft(A.exam)) : ''}</p>${window.examChips ? examChips(live ? A.exam : null) : ''}</div>
          <button class="pri big ugo" id="obNext" ${live ? '' : 'disabled'}>${ME() ? T('Save', 'Saqlash') : T('Continue to sign-up', 'Roʻyxatdan oʻtishga')} ${I('arrow-right')}</button>
          <button class="big ugo" style="margin-top:10px" id="obNoDate">${I('circle-help')}${T('No date yet', 'Sana hali yoʻq')}</button>`;
      } else {
        body = `<div class="uopts" role="radiogroup">${q.o.map(([v, ic, b, s]) => `<button type="button" class="uopt${A[q.k] === v ? ' on' : ''}" data-v="${esc(v)}" role="radio" aria-checked="${A[q.k] === v}"><span class="oi">${I(ic)}</span><span><b>${b}</b>${s ? `<small>${s}</small>` : ''}</span><span class="ck">${I('check')}</span></button>`).join('')}</div>`;
      }
      app.innerHTML = `<div class="uob"><div class="uobh">${i ? `<button id="obBack">${I('chevron-left')}${T('Back', 'Orqaga')}</button>` : `<span></span>`}<span class="note">${i + 1} / ${Q.length}</span></div>
        <div class="uprog">${Q.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
        <h1>${q.h}</h1><p class="sub">${q.sub}</p>${body}
        ${i === 0 && !ME() ? `<p class="note" style="text-align:center;margin-top:18px">${T('4 questions, then a free sign-up.', '4 ta savol, keyin bepul roʻyxatdan oʻtasiz.')}<br>${T('Already have an account?', 'Akkauntingiz bormi?')} <a href="#" id="obIn">${T('Log in', 'Kirish')}</a></p>` : ''}</div>`;
      app.querySelectorAll('.uopt').forEach(b => b.onclick = () => {
        if (busy) return; busy = 1; setTimeout(() => { busy = 0 }, 240);
        A[q.k] = b.dataset.v; app.querySelectorAll('.uopt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b) });
        i = Math.min(i + 1, Q.length - 1); saveD(); setTimeout(draw, 220);
      });
      const nb = q$('#obNext'), dt = q$('#obDate');
      if (dt) dt.oninput = () => { const n = exLeft(dt.value); nb.disabled = n == null; q$('#obDn').textContent = n == null ? (dt.value ? T('Choose a date in the next 13 months.', 'Keyingi 13 oy ichidagi sanani tanlang.') : '') : cdText(n) };
      if (dt) app.querySelectorAll('[data-ses]').forEach(b => b.onclick = () => { dt.value = b.dataset.ses; dt.oninput(); app.querySelectorAll('[data-ses]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b) }) });
      if (nb) nb.onclick = () => { setExam(dt.value); saveD(); finish() };
      const nd = q$('#obNoDate'); if (nd) nd.onclick = () => { setExam(null); saveD(); finish() };
      const bk = q$('#obBack'); if (bk) bk.onclick = () => { i--; saveD(); draw() };
      const li = q$('#obIn'); if (li) li.onclick = e => { e.preventDefault(); S('authMode', 'in'); go('account') };
      window.scrollTo(0, 0);
    };
    draw();
  };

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
  const PLAN_V = 'today'; /* "Bugungi mashqni boshlash": the daily plan "Bugungi 20 daqiqa" (free; the ETA assumes it) */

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
        <ul class="ulvf"><li>${I('timer')}<span>${T('The timer starts only when you tap Start.', 'Taymer faqat «Boshlash»ni bosganingizda ishga tushadi.')}</span></li>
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
        <p class="note">${T(`At ${ETA_MIN} minutes a day, ${E.gap} points to go. This is a rough count: it takes ${ETA_PACE} point of growth a week. The 2-week check shows your real speed.`, `Kuniga ${ETA_MIN} daqiqa mashq, yana ${E.gap} ball kerak. Bu hisob taxminiy: haftasiga ${ETA_PACE} ball oʻsish deb olindi. Haqiqiy tezligingizni 2 haftalik tekshiruv koʻrsatadi.`)}</p></div></div>`
      : `<div class="card ulveta"><span class="ubi">${I('trophy')}</span><div><b class="ulvw">${T('You are at C1', 'Siz C1 darajasidasiz')}</b><p class="note">${T(`Keep it: ${ETA_MIN} minutes a day and one full mock a week.`, `Uni saqlang: kuniga ${ETA_MIN} daqiqa mashq va haftada bitta toʻliq mock.`)}</p></div></div>`;
    /* the exam is nearer than the weeks to the goal: say what can still be done by that day */
    let rec = null; try { rec = window.pmRec ? pmRec() : null } catch (e) { }
    const exHTML = E && rec && rec.n > 0 && rec.n < E.w * 7 ? `<div class="card ulveta"><span class="ubi">${I('target')}</span><div><b>${T(`${rec.n} days to your exam`, `Imtihoningizgacha ${rec.n} kun`)}</b>
        <p class="note">${w ? T(`A real goal for this time: fix your weakest part, ${SKN[w.s]} Part ${w.p}.`, `Shu vaqt uchun real maqsad: eng zaif partingizni tuzatish, ${SKN[w.s]} Part ${w.p}.`) : T('A real goal for this time: practise every day.', 'Shu vaqt uchun real maqsad: har kuni mashq qilish.')}</p></div></div>` : '';
    app.innerHTML = `<div class="uw ulv"><div class="xhd"><span class="xhi">${I('flag')}</span><div><h1>${T('Your level test result', 'Daraja testi natijasi')}</h1><p class="note">${T('Listening + Reading · 18 questions', 'Listening + Reading · 18 ta savol')}</p></div></div>
      <div class="card" style="padding:20px"><span class="xtag">${I('trending-up')} ${T('Estimated level', 'Taxminiy daraja')}</span>
        <div class="row" style="align-items:flex-end;gap:12px;margin-top:8px">${chip(lv.lv)}<div class="xbig">${+lv.v || 0}<small> / 75</small></div><span class="note">${T('(estimate)', '(taxminiy)')}</span></div>
        <div class="xbar"><i style="width:${pct}%"></i><em style="left:${38 / 75 * 100}%"></em><em style="left:${51 / 75 * 100}%"></em><em style="left:${65 / 75 * 100}%"></em><span style="left:${38 / 75 * 100}%">B1</span><span style="left:${51 / 75 * 100}%">B2</span><span style="left:${65 / 75 * 100}%">C1</span></div>
        <p class="note" style="margin:0">${T(`${lv.c} of ${lv.n} correct. An estimate, not an official result: full mocks give a more exact score.`, `${lv.n} tadan ${lv.c} tasi toʻgʻri. Bu taxmin, rasmiy natija emas: toʻliq mocklar aniqroq ball beradi.`)}</p></div>
      ${etaHTML}${exHTML}
      <button class="pri big ugo" id="lvPlan" data-go="${PLAN_V}">${I('calendar-days')}${T('Start today\'s practice', 'Bugungi mashqni boshlash')} ${I('arrow-right')}</button>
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
    try { if (s === 'l') await loadMod('listening'); await (s === 'r' ? rdState() : lsState()) } catch (e) { }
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
  /* one practice a day for a student without a level (home card, brand/prep.js): first a part never tried, short ones first, then the weakest */
  window.uxOne = function () {
    const A = attempts(), dy = at => new Date(at).toDateString(), st = { r: stats('r'), l: stats('l') };
    const x = [['r', 1], ['l', 1], ['r', 2], ['l', 2]].map(([s, p]) => ({ s, p })).find(o => !st[o.s][o.p]) || weakest() || firstPick();
    return { now: A.some(a => dy(a.at) === dy(Date.now())), days: new Set(A.map(a => dy(a.at))).size, name: `${SKN[x.s]} · Part ${x.p}`, min: MIN[x.s][x.p], ic: SKI[x.s], go: () => practisePart(x.s, x.p) };
  };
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
      <div class="utiles">${tile('book-open', 'Reading', eR && eR.v, sub(eR))}${tile('headphones', 'Listening', eL && eL.v, sub(eL))}${tile('pen-line', 'Writing', null, wl ? T('last check', 'oxirgi tekshiruv') + ': ' + esc(wl) : `<a href="#" data-go="writing">${T('get a check', 'tekshiruvdan oʻting')}</a>`)}${tile('flag', T('Level test', 'Daraja testi'), lv && (+lv.v || 0), lv ? esc(lv.lv) : `<a href="#" data-go="level">${T('take it', 'topshirish')}</a>`)}</div>
      ${w && w.lost ? `<div class="uweak"><span class="ut">${I('target')} ${T('Most points are lost here', 'Eng koʻp ball shu yerda ketmoqda')}</span><h2>${SKN[w.s]} Part ${w.p} · ${esc(PN(w.s, w.p))}</h2>
        <p>${T(`You get about ${Math.round(w.acc * 100)}% right here. That costs you about <b>${w.lost} points</b> out of 75.`, `Bu yerda taxminan ${Math.round(w.acc * 100)}% toʻgʻri ishlayapsiz. Bu sizga 75 dan taxminan <b>${w.lost} ball</b> yoʻqotmoqda.`)}</p>
        <p><b>${T('How to fix it', 'Qanday tuzatish')}:</b> ${tip(w.s, w.p)}</p>
        <div class="row" style="margin-top:10px"><button class="pri" data-ux="${w.s}|${w.p}">${I('circle-play')}${T('Practise this part', 'Shu partni mashq qilish')} · ~${MIN[w.s][w.p]} ${T('min', 'daq')}</button>${mb ? `<button data-go="mistakes">${I('notebook-pen')}${T('Mistake book', 'Xato daftari')} (${mb})</button>` : ''}</div></div>` : ''}
      <h2>${I('book-open')} Reading</h2><div class="umap">${rows('r')}</div>
      <h2 style="margin-top:22px">${I('headphones')} Listening</h2><div class="umap">${rows('l')}</div>
      <p class="note" style="margin-top:16px">${T('Each bar is your last 3 attempts of that part, in any test. Points are an estimate on the 0–75 scale.', 'Har bir chiziq shu partdagi oxirgi 3 ta urinishingiz (istalgan testda). Ballar 0–75 shkalasida taxminiy.')}</p>`;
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
    if (!k) window.scrollTo(0, 0);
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
    if (arg === 'now') return fixNow();
    const B = MB(), all = Object.entries(B.items), due = dueList();
    if (arg === 'quiz' || arg === 'today') {
      const list = arg === 'today' ? todayList() : due.slice(0, 15);
      if (!list.length) { if (arg === 'today') { todayMark(0); return go('today') } return go('mistakes') }
      return runQuiz(list, (g, n) => {
        if (window.exPts && g) exPts('mbook', arg + ':' + new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10), Math.min(10, g));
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
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('notebook-pen')}</span><div><h1>${T('Mistake book', 'Xato daftari')}</h1><p class="note">${T('One book for every mistake: wrong answers in Reading and Listening, and mistakes from your Writing and Speaking feedback, with explanations in Uzbek. Each comes back until you get it right three times.', 'Barcha xatolar bitta daftarda: Reading va Listeningdagi xato javoblar hamda Writing va Speaking feedbackidagi xatolar, oʻzbekcha izohi bilan. Uch marta toʻgʻri javob bermaguningizcha qaytib keladi.')}</p></div></div>
      ${all.length ? `<div class="card" style="padding:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="uring" style="--p:${Math.round((B.done || 0) / ((B.done || 0) + all.length) * 100)}"><b>${all.length}</b></div><div style="flex:1;min-width:200px"><b style="font-size:18px">${T(`${due.length} to review today`, `Bugun ${due.length} ta takrorlash`)}</b><p class="note" style="margin:4px 0 0">${T(`${B.done || 0} mistakes fixed so far.`, `Hozirgacha ${B.done || 0} ta xato tuzatildi.`)}${top ? ' ' + T(`Most mistakes: ${top[0]}.`, `Eng koʻp xato: ${top[0]}.`) : ''}</p></div>${due.length ? `<button class="pri big" data-go="mistakes" data-id="quiz">${I('circle-play')}${T('Review now', 'Hozir takrorlash')}</button>` : `<span class="note">${I('circle-check')} ${T('Nothing due today', 'Bugun takrorlash yoʻq')}</span>`}</div>
        <div class="uchips"><button data-go="mistakes" class="${flt ? '' : 'on'}">${T('All', 'Hammasi')} (${all.length})</button>${['r', 'l', 'w', 's'].map(s => `<button data-go="mistakes" data-id="${s}" class="${flt === s ? 'on' : ''}">${SKN[s]} (${all.filter(([, x]) => x.s === s).length})</button>`).join('')}</div>
        ${L.length ? '' : `<div class="card"><p class="note" style="margin:0">${EMPTY[flt] || ''}</p></div>`}
        <div style="display:grid;gap:10px">${L.slice(0, 60).map(([id, x]) => `<div class="card umi"><div class="uqh"><span class="utag" style="--c:${SKC[x.s]}">${SKN[x.s]} · ${esc(PL(x))}</span><span>${META(x)}</span><span style="margin-left:auto">${when(x)}</span></div>
          ${x.x ? `<div class="x">${esc(clip(x.x, 220))}</div>` : ''}<div class="ya"><s>${esc(x.y)}</s>${I('arrow-right')}<b>${esc(x.ra)}</b></div>
          ${x.uz ? `<details><summary>${T('Why', 'Izoh')}</summary><p style="margin:6px 0 0;line-height:1.5">${esc(x.uz)}</p>${tip(x.s, x.p) ? `<p class="note" style="margin:6px 0 0">${I('lightbulb')} ${tip(x.s, x.p)}</p>` : ''}</details>` : ''}</div>`).join('')}</div>`
      : `<div class="card uempty"><span class="ubi">${I('notebook-pen')}</span><h2 style="margin:0 0 6px">${T('No mistakes saved yet', 'Hali xato yoʻq')}</h2><p class="note" style="margin:0 0 14px">${T('Take any Reading or Listening part or get Writing / Speaking feedback: every mistake comes here with its explanation.', 'Istalgan Reading yoki Listening partini ishlang yoki Writing / Speaking feedback oling: har bir xato izohi bilan shu yerga tushadi.')}</p><button class="pri big" data-go="level">${I('flag')}${T('Start with the level test', 'Daraja testidan boshlash')}</button></div>`}
      ${flt === 's' || (!flt && !all.length) ? '<div id="mbS"></div>' : ''}</div>`;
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
    get w() { return T('No Writing mistakes yet. Send a text in Writing: the mistakes from its feedback come here.', 'Hali Writing xatosi yoʻq. Writingda matn yuboring: feedbackdagi xatolar shu yerga tushadi.') },
    get s() { return T('No Speaking mistakes yet. Record an answer in Speaking practice and get feedback.', 'Hali Speaking xatosi yoʻq. Speaking mashqida javob yozib, feedback oling.') },
  };

  /* =====================================================================
     5. today's 20 minutes
     ===================================================================== */
  RV.today = async function () {
    const due = todayList().length, old = dueList().length, mbN = Object.keys(MB().items).length, w = weakest(), pick = w || firstPick();
    let prem = false; try { prem = !!(window.pmState && await Promise.race([pmState(), new Promise(r => setTimeout(() => r(false), 3000))])) } catch (e) { }
    let Wn = 0; try { Wn = window.wordsDue ? await wordsDue(prem) : 0 } catch (e) { }
    if (cv() !== 'today') return;
    todayDone(); if (!due && !todayState().s[0]) todayAuto(0); if (!Wn && !todayState().s[2]) todayState().w ? todayMark(2) : todayAuto(2);
    const x = todayState(), n = x.s.filter(Boolean).length, cur = x.s.findIndex(v => !v), E = x.e || {};
    const item = (i, ic, b, sub, btn) => `<li class="${x.s[i] ? 'ok' : ''}${i === cur ? ' cur' : ''}"><span class="n">${x.s[i] ? I('check') : i + 1}</span><span><b>${b}</b><small>${sub}</small></span><span class="act">${x.s[i] ? `<span class="note">${E[i] ? T('Not needed today', 'Bugun kerak emas') : T('Done', 'Bajarildi')}</span>` : btn}</span></li>`;
    const s1 = due ? item(0, 'notebook-pen', old ? T(`${due} old mistakes`, `${due} ta eski xato`) : T(`${due} of today\'s mistakes`, `Bugungi ${due} ta xato`), T('From your mistake book · ~4 min', 'Xato daftaridan · ~4 daq'), `<button class="${cur === 0 ? 'pri' : ''}" data-go="mistakes" data-id="today">${T('Start', 'Boshlash')}</button>`)
      : item(0, 'notebook-pen', T('Old mistakes', 'Eski xatolar'), mbN ? T('Nothing to review today: your mistakes come back tomorrow or later.', 'Bugun takrorlanadigani yoʻq: xatolaringiz ertaga yoki keyinroq qaytadi.') : T('No mistakes saved yet: they appear after your tests.', 'Hali xato yoʻq: ular testlardan keyin paydo boʻladi.'), '');
    const s2 = item(1, SKI[pick.s], `${SKN[pick.s]} · Part ${pick.p}: ${esc(PN(pick.s, pick.p))}`, (w ? T(`Your weakest part · ~${MIN[pick.s][pick.p]} min`, `Eng zaif partingiz · ~${MIN[pick.s][pick.p]} daq`) : T(`A good first part · ~${MIN[pick.s][pick.p]} min`, `Boshlash uchun yaxshi part · ~${MIN[pick.s][pick.p]} daq`)), `<button class="${cur === 1 ? 'pri' : ''}" id="tPart">${T('Start', 'Boshlash')}</button>`);
    const s3 = Wn ? item(2, 'layers', T('My words', 'Lugʻatim'), T(`${Wn} cards · ~5 min`, `${Wn} ta karta · ~5 daq`), `<button class="${cur === 2 ? 'pri' : ''}" id="tCards">${T('Start', 'Boshlash')}</button>`)
      : item(2, 'layers', T('My words', 'Lugʻatim'), T('No cards today. Tap any word in a test or article and press "My words" (on a phone in tests: ⋯ first).', 'Bugun karta yoʻq. Test yoki maqoladagi istalgan soʻzni bosib «Lugʻatimga»ni tanlang (telefonda testda avval ⋯ ni bosing).'), '');
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('zap')}</span><div><h1>${T('Today\'s 20 minutes', 'Bugungi 20 daqiqa')}</h1><p class="note">${T('Even one step counts for today. The rest is up to you.', 'Bittasini bajarsangiz ham bugun hisobga oʻtadi. Qolgani ixtiyoriy.')}</p></div></div>
      <div class="card" style="padding:18px"><div class="row" style="gap:16px;align-items:center;margin-bottom:14px"><div class="uring" style="--p:${Math.round(n / 3 * 100)}"><b>${n}/3</b></div><div><b style="font-size:18px">${n === 3 ? T('All done for today!', 'Bugungi reja bajarildi!') : T('Today', 'Bugun')}</b><p class="note" style="margin:4px 0 0">${n === 3 ? T('Come back tomorrow: new mistakes and a new part are waiting.', 'Ertaga qayting: yangi xatolar va yangi part kutmoqda.') : window.prepStreak ? T(`Streak: ${prepStreak().n} days`, `Ketma-ket: ${prepStreak().n} kun`) : ''}</p></div></div>
        <ol class="usteps">${s1}${s2}${s3}</ol></div>
      ${n === 3 ? `<div class="row" style="margin-top:14px"><button class="pri big" data-go="score">${I('gauge')}${T('My level', 'Darajam')}</button><button class="big" data-go="plan">${I('calendar-days')}${T('My plan', 'Mening rejam')}</button></div>` : ''}
      ${!ME() ? `<p class="note" style="margin-top:14px">${T('Tip: sign up with your phone and connect Telegram; the bot sends one short task in the morning and one in the evening.', 'Maslahat: telefon bilan roʻyxatdan oʻting va Telegramni ulang, bot ertalab va kechqurun bittadan qisqa vazifa yuboradi.')} <a href="#" data-go="account">${T('Sign up', 'Roʻyxatdan oʻtish')}</a></p>` : ''}</div>`;
    const tp = q$('#tPart'); if (tp) tp.onclick = () => { tp.disabled = true; practisePart(pick.s, pick.p, 'today') };
    const tc = q$('#tCards'); if (tc) tc.onclick = () => { const y = todayState(); if (!y.w) { y.w = Wn; y.k = srsAhead(); S('today', y) } go('cards') };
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
    const st = id => { const x = SR[id]; return !x ? T('new', 'yangi') : x[0] >= 5 ? T('learned', 'oʻrganildi') : T(`box ${+x[0] || 0}`, `${+x[0] || 0}-quti`) };
    app.innerHTML = `<div class="uw"><div class="xhd"><span class="xhi">${I('layers')}</span><div><h1>${T('My words', 'Lugʻatim')}</h1><p class="note">${T('Every word you save, from tests, articles or any word you tap, goes into one card queue. Review a few cards a day.', 'Testlar, maqolalar yoki bosib tarjima qilgan istalgan soʻzingiz bitta kartochka navbatiga tushadi. Har kuni bir nechta kartani takrorlang.')}</p></div></div>
      <div class="card" style="padding:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="uring" style="--p:${W.length ? Math.round(W.filter(x => SR[x.id] && SR[x.id][0] >= 5).length / W.length * 100) : 0}"><b>${W.length}</b></div><div style="flex:1;min-width:200px"><b style="font-size:18px">${due ? T(`${due} cards for today`, `Bugun ${due} ta karta`) : T('No cards for today', 'Bugun karta yoʻq')}</b><p class="note" style="margin:4px 0 0">${T('"Knew it" cards come back later, "Didn\'t know" cards come back sooner.', '«Bildim» deganlaringiz kamroq, «Bilmadim» deganlaringiz tez-tez qaytadi.')}</p></div>${due ? `<button class="pri big" data-go="cards">${I('circle-play')}${T('Start cards', 'Kartalarni boshlash')}</button>` : ''}</div>
      <button class="card" data-go="wpath" style="margin-top:12px;width:100%;display:flex;gap:12px;align-items:center;text-align:left;padding:14px 16px">${I('map')}<span style="flex:1"><b>${T('Word path', 'Soʻz yoʻli')}</b><br><small class="note">${T('Words of your level by topic', 'Darajangizdagi soʻzlar mavzu boʻyicha')}</small></span>${I('chevron-right')}</button><div class="card" style="margin-top:12px"><b>${I('lightbulb')} ${T('How to add words', 'Soʻz qanday qoʻshiladi')}</b><ul style="margin:8px 0 0;padding-left:20px;line-height:1.6"><li>${T('Tap any word in a Reading or Listening test, or in an article, and press "My words" (on a phone in tests: ⋯ first).', 'Reading, Listening testida yoki maqolada istalgan soʻzni bosing va «Lugʻatimga»ni tanlang (telefonda testda avval ⋯ ni bosing).')}</li><li>${T('After a test or article: "Add all words to My words".', 'Test yoki maqoladan keyin: «Hammasini Lugʻatimga qoʻshish».')}</li><li>${T('Stronger phrases from your Speaking feedback come in by themselves.', 'Speaking feedbackidagi kuchliroq iboralar oʻzi tushadi.')}</li></ul>
        <p class="note" style="margin:10px 0 0">${prem ? I('star') + ' ' + T('Premium: the words of every Speaking topic, idioms and linkers are in your queue too.', 'Premium: har bir Speaking mavzusi soʻzlari, idioma va bogʻlovchilar ham navbatingizda.') : I('star') + ' ' + T('With Premium the words of every Speaking topic, idioms and linkers join your queue.', 'Premium bilan har bir Speaking mavzusi soʻzlari, idioma va bogʻlovchilar ham navbatga qoʻshiladi.') + ` <a href="#" data-go="premium">Premium →</a>`}</p></div>
      ${W.length ? `<h2>${T('Saved words', 'Saqlangan soʻzlar')} <span class="note">(${W.length})</span></h2><div class="card" style="padding:6px 14px"><table class="tbl">${W.slice(0, 300).map(x => `<tr data-wid="${esc(x.id)}"><td><b>${esc(x.w)}</b></td><td>${esc(x.uz || '')}</td><td class="note" style="white-space:nowrap">${st(x.id)}</td><td style="text-align:right;white-space:nowrap"><button class="sm" data-wsay="${esc(x.w)}" aria-label="${T('Listen', 'Tinglash')}">${I('volume-2')}</button> <button class="sm" data-wdel="${esc(x.id)}" aria-label="${T('Remove', 'Oʻchirish')}">${I('x')}</button></td></tr>`).join('')}</table></div>` : `<div class="card uempty" style="margin-top:12px"><span class="ubi">${I('layers')}</span><h2 style="margin:0 0 6px">${T('No saved words yet', 'Hali saqlangan soʻz yoʻq')}</h2><p class="note" style="margin:0 0 14px">${T('Open any Reading test or article and tap a word.', 'Istalgan Reading testi yoki maqolani oching va soʻzni bosing.')}</p><button class="pri big" data-go="articles">${T('Open articles', 'Maqolalarni ochish')}</button></div>`}</div>`;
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
    return `<div class="card ubn" style="margin-bottom:18px"><div class="ubr"><span class="ubi">${I('flag')}</span><span><b>${lv ? T('Level test', 'Daraja testi') + `: ${+lv.v || 0}/75 · ${esc(lv.lv || lvOf(lv.v))} (${T('estimate', 'taxminiy')})` : T('Start with the level test', 'Daraja testidan boshlang')}</b><small>${lv ? T('Taken', 'Topshirilgan') + ' ' + new Date(lv.at).toLocaleDateString('ru-RU') + '. ' + T('Take it again in a few weeks to see your progress.', 'Bir necha haftadan keyin qayta topshirib, oʻsishingizni koʻring.') : T('20 minutes, 3 short parts, free.', '20 daqiqa, 3 ta qisqa part, bepul.')}</small></span><button data-go="level">${lv ? T('Retake', 'Qayta topshirish') : T('Start', 'Boshlash')} ${I('arrow-right')}</button></div></div>`;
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
.pavl{margin:4px 0 0;font-size:14px;color:var(--mut)}.pavl .lnk{background:none!important;border:0!important;box-shadow:none!important;padding:6px 0;min-height:44px;color:var(--blue)!important;font-weight:700;font-size:14px;cursor:pointer}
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
      const why = worst && worst.lost && p === worst.p ? T(`You get ${Math.round(worst.acc * 100)}% here: the biggest loss in ${SKN[s]}.`, `Bu yerda ${Math.round(worst.acc * 100)}% toʻgʻri: ${SKN[s]}dagi eng katta yoʻqotish.`) : T('You have not tried this part yet.', 'Bu partni hali ishlamagansiz.');
      html = `<span class="ubi">${I('target')}</span><span><b>${T('Next for you', 'Siz uchun keyingisi')}: Part ${p} · ${esc(PN(s, p))}</b><small>${why} ~${MIN[s][p]} ${T('min', 'daq')}</small></span><button class="pri" data-uxp="${s}|${p}">${T('Start', 'Boshlash')} ${I('arrow-right')}</button>` }
    const c = document.createElement('div'); c.className = 'card ubn ucont'; c.innerHTML = `<div class="ubr">${html}</div>`;
    x.parentNode.insertBefore(c, x);
    const b = c.querySelector('[data-uxp]'); if (b) b.onclick = () => { const [s2, p2] = b.dataset.uxp.split('|'); b.disabled = true; practisePart(s2, +p2) };
    const dl = [...app.querySelectorAll('h2')].find(h => /PDF|download|Yuklab/i.test(h.textContent)); if (dl) dl.parentNode.insertBefore(x, dl); else app.appendChild(x);
    x.style.marginBottom = '6px';
  }
  function wrapRV(name, s) { const o = RV[name]; if (typeof o !== 'function' || o.__ux) return; const f = async function () { const r = await o.apply(this, arguments); try { if (cv() === name) sectionTop(s) } catch (e) { console.warn('ux', e) } return r }; f.__ux = 1; RV[name] = f }

  function boot() { wrapResult('rdResult', 'r'); wrapResult('lsResult', 'l'); wrapRV('reading', 'r'); wrapRV('listening', 'l') }
  boot(); addEventListener('load', boot); addEventListener('mod', boot); /* 'mod': a module that loads on demand has arrived (index.html LZ) */
})();
