/* "Oxirgi 10 kun" (view `p10`, 2026-12-25): a ready 10-day plan before the exam, loaded on demand (index.html LZ). No server part.
   The day comes from the saved exam date (boost.js pmRec: 10 days left = day 1, 1 day left = day 10); without a date, or with a later one,
   the student starts it by hand. 5 Reading/Listening/Writing mocks and 1 Speaking mock: exactly what Standard (10 days) opens.
   mls_p10 = {run, start, d: {"day:task": 1}, t: {"day:task": test number}}. A mock is ticked by itself when its result exists; the rest by hand. */
(function () {
  const app = document.getElementById('app'), I = n => window.LI ? LI(n) : '', cv = () => window.__curView ? __curView() : '';
  const G = () => { const x = store.get('p10', null); return x && typeof x === 'object' ? Object.assign({ d: {}, t: {} }, x) : { d: {}, t: {} } }, S = x => store.set('p10', x);
  const DAY = () => Math.floor((Date.now() + 5 * 36e5) / 864e5);
  const SK = { r: 'Reading', l: 'Listening', w: 'Writing' };
  /* [kind, minutes]; kinds in task() */
  const DAYS = () => [
    [T('Where are you now?', 'Hozir qayerdasiz?'), [['mr', 60], ['mist', 10]]],
    [T('Weak part and a formal email', 'Zaif part va rasmiy email'), [['weak', 15], ['t12', 25], ['cards', 5]]],
    [T('Listening mock', 'Listening mock'), [['ml', 35], ['mist', 10]]],
    [T('Weak part and Speaking', 'Zaif part va Speaking'), [['weak', 15], ['sp', 15], ['cards', 5]]],
    [T('Writing mock', 'Writing mock'), [['mw', 60], ['fb', 10]]],
    [T('Mistakes and an informal email', 'Xatolar va norasmiy email'), [['mist', 15], ['t11', 15], ['weak', 15]]],
    [T('Speaking mock', 'Speaking mock'), [['ms', 15], ['cards', 10]]],
    [T('Essay and weak part', 'Esse va zaif part'), [['t2', 40], ['weak', 15]]],
    [T('Like the exam day', 'Imtihon kunidek'), [['ml', 35], ['mr', 60], ['mist', 10]]],
    [T('A light last day', 'Yengil oxirgi kun'), [['cards', 10], ['tpl', 10], ['bag', 5]]],
  ];
  const best = (s, n) => { try { return s === 'r' ? rdBest(n, 'mock') : s === 'l' ? store.get('lsbest', {})[n + ':mock:0'] || (typeof lsBest === 'function' && lsBest(n, 'mock')) : typeof wrDone === 'function' ? wrDone(n, 'mock') : store.get('wrdone', {})[n + ':mock:'] } catch (e) { return null } };
  const open = (s, n) => { try { return !rdLocked(n) && !mockShut(s, n) } catch (e) { return n <= 3 } };
  /* a test for every mock of the plan: the one already started, else the next one without a result */
  function tests(x) {
    const used = { r: [], l: [], w: [] }, R = {}, each = f => DAYS().forEach(([, L], i) => L.forEach(([k], j) => { const m = /^m([rlw])$/.exec(k); if (m) f(m[1], i + ':' + j) }));
    each((s, k) => { if (x.t[k]) { R[k] = x.t[k]; used[s].push(x.t[k]) } });
    each((s, k) => { if (R[k]) return; let n = 1; while (n <= 70 && (used[s].includes(n) || best(s, n) || !open(s, n))) n++; if (n > 70) { n = [1, 2, 3].find(z => !used[s].includes(z)) || 1 } used[s].push(n); R[k] = n });
    return R;
  }
  function task(k, n) {
    const w = window.uxInfo ? uxInfo().w : null, m = /^m([rlw])$/.exec(k);
    if (m) return { ic: 'clipboard-check', b: `${SK[m[1]]} mock · Test ${n}`, s: T('In one go, with the clock, no dictionary.', 'Bir oʻtirishda, vaqt bilan, lugʻatsiz.'), go: ({ r: 'rtest', l: 'ltest', w: 'wtest' })[m[1]], id: n + '|mock' };
    return ({
      mist: () => ({ ic: 'notebook-pen', b: T('Go through your mistakes', 'Xatolarni koʻrib chiqish'), s: T('Read why each answer was wrong, then answer again.', 'Har bir javob nega xato boʻlganini oʻqing, keyin qayta javob bering.'), go: 'mistakes' }),
      weak: () => ({ ic: 'target', b: w ? `${SK[w.s]} Part ${w.p}` : T('Your weak part', 'Zaif partingiz'), s: w ? T('You lose most points here now.', 'Hozir eng koʻp ball shu yerda ketmoqda.') : T('It appears after your first mock. Until then: Reading Part 3.', 'Birinchi mockdan keyin aniqlanadi. Hozircha: Reading Part 3.'), weak: w ? [w.s, w.p] : ['r', 3] }),
      cards: () => ({ ic: 'layers', b: T('Word cards', 'Soʻz kartalari'), s: T('Only words you have already saved: no new lists now.', 'Faqat saqlagan soʻzlaringiz: endi yangi roʻyxat yodlamang.'), go: 'cards' }),
      sp: () => ({ ic: 'mic', b: T('One Speaking topic', 'Bitta Speaking mavzusi'), s: T('Say your answers aloud and record them.', 'Javoblarni ovoz chiqarib ayting va yozib oling.'), go: 'learn' }),
      ms: () => ({ ic: 'mic', b: 'Speaking mock', s: T('All parts in a row. Do not stop when you make a mistake.', 'Hamma part ketma-ket. Xato qilsangiz ham toʻxtamang.'), go: 'pmock' }),
      t11: () => ({ ic: 'pen-line', b: 'Writing Task 1.1', s: T('Informal email, about 50 words.', 'Norasmiy email, 50 soʻzga yaqin.'), go: 'wtask', id: 't11' }),
      t12: () => ({ ic: 'pen-line', b: 'Writing Task 1.2', s: T('Formal email, 120–150 words.', 'Rasmiy email, 120–150 soʻz.'), go: 'wtask', id: 't12' }),
      t2: () => ({ ic: 'pen-line', b: T('Writing Part 2: essay', 'Writing Part 2: esse'), s: T('180–200 words. Leave 5 minutes to check.', '180–200 soʻz. Tekshirishga 5 daqiqa qoldiring.'), go: 'wtask', id: 't2' }),
      fb: () => ({ ic: 'message-circle', b: T('Read the feedback of your mock', 'Mock feedbackini oʻqish'), s: T('Write down your three most frequent mistakes.', 'Eng koʻp takrorlangan uchta xatoni yozib qoʻying.'), go: 'whist' }),
      tpl: () => ({ ic: 'clipboard-list', b: T('Read the Writing templates once', 'Writing shablonlarini bir marta oʻqish'), s: T('No writing today, only reading.', 'Bugun yozmaysiz, faqat oʻqiysiz.'), go: 'wtpl' }),
      bag: () => ({ ic: 'circle-check', b: T('Get ready for the exam day', 'Imtihon kuniga tayyorlanish'), s: T('Identity document ready, place and time checked on my.gov.uz, early sleep.', 'Shaxsni tasdiqlovchi hujjat tayyor, joy va vaqt my.gov.uz da tekshirilgan, erta uxlash.') }),
    })[k]();
  }
  const isDone = (x, R, i, j, k) => { const key = i + ':' + j, m = /^m([rlw])$/.exec(k); return !!(x.d[key] || (m && x.t[key] && best(m[1], x.t[key]))) };
  RV.p10 = async function () {
    app.innerHTML = skel(3);
    try { await live(Promise.race([rdState(), new Promise(r => setTimeout(r, 4000))])) } catch (e) { }
    let see = 0; /* another day the student opened */
    const draw = () => {
      if (cv() !== 'p10') return;
      const rec = window.pmRec ? pmRec() : null, left = rec ? rec.n : null, byExam = left != null && left >= 0 && left <= 10;
      let x = G(); const run = byExam ? rec.exam : x.start ? 'm' + x.start : '';
      if (run && x.run !== run) { x = { run, start: byExam ? 0 : x.start, d: {}, t: {} }; S(x) }
      const D = DAYS(), day = byExam ? Math.min(10, 11 - left) : x.start ? DAY() - x.start + 1 : 0, R = tests(x), over = !byExam && day > 10, on = day >= 1 && !over;
      const cnt = i => D[i][1].filter(([k], j) => isDone(x, R, i, j, k)).length, all = D.reduce((a, d) => a + d[1].length, 0), ok = D.reduce((a, _, i) => a + cnt(i), 0);
      const list = i => `<ol class="usteps p10l">${D[i][1].map(([k, mn], j) => { const t = task(k, R[i + ':' + j]), dn = isDone(x, R, i, j, k), key = i + ':' + j;
        return `<li class="${dn ? 'ok' : ''}"><span class="n">${dn ? I('check') : j + 1}</span><span><b>${esc(t.b)}</b><small>${esc(t.s)} ~${mn} ${T('min', 'daq')}</small></span><span class="act">${on && i === day - 1 && (t.go || t.weak) ? `<button class="${dn ? '' : 'pri'}" data-p10="${key}|${k}">${dn ? T('Open', 'Ochish') : T('Start', 'Boshlash')}</button>` : ''}${on && i <= day - 1 ? `<button data-tick="${key}" aria-pressed="${dn}" aria-label="${T('Done', 'Bajarildi')}: ${esc(t.b)}">${dn ? '✓' : T('Done', 'Bajardim')}</button>` : ''}</span></li>` }).join('')}</ol>`;
      const mins = i => D[i][1].reduce((a, t) => a + t[1], 0);
      const top = byExam && left === 0 ? `<div class="card"><h2 style="margin:0 0 6px">${T('Your exam is today. Good luck!', 'Imtihoningiz bugun. Omad!')}</h2><p style="margin:0">${T('No tests today. Eat, take your document and leave home early.', 'Bugun test ishlamang. Ovqatlaning, hujjatingizni oling va uydan erta chiqing.')}</p></div>`
        : on ? `<div class="card"><small class="p10k">${T(`Day ${day} of 10`, `${day}-kun / 10`)}${byExam ? ' · ' + T(`${left} ${left === 1 ? 'day' : 'days'} to the exam`, `imtihongacha ${left} kun`) : ''}</small><h2 style="margin:4px 0 12px">${esc(D[day - 1][0])} <span class="note" style="font-size:15px;font-weight:500">~${mins(day - 1)} ${T('min', 'daq')}</span></h2>${list(day - 1)}</div>`
          : over ? `<div class="card"><h2 style="margin:0 0 6px">${T('The 10 days are over', '10 kun tugadi')}</h2><p>${T(`You did ${ok} of ${all} tasks.`, `${all} ta vazifadan ${ok} tasini bajardingiz.`)}</p><button class="pri" id="p10s">${T('Start again', 'Qaytadan boshlash')}</button></div>`
            : `<div class="card"><h2 style="margin:0 0 6px">${left != null ? T(`${left} days to your exam`, `Imtihoningizgacha ${left} kun`) : T('When is your exam?', 'Imtihoningiz qachon?')}</h2><p>${left != null ? T('The plan starts by itself when 10 days are left. You can also start it today.', 'Reja imtihonga 10 kun qolganda oʻzi boshlanadi. Xohlasangiz, bugun ham boshlashingiz mumkin.') : T('Choose your exam session: the plan starts by itself when 10 days are left. Or start it today.', 'Imtihon sessiyangizni tanlang: reja 10 kun qolganda oʻzi boshlanadi. Yoki bugun boshlang.')}</p><div class="row"><button class="pri" id="p10s">${T('Start today', 'Bugun boshlash')}</button><button data-go="sanalar">${T('Exam dates', 'Imtihon sanalari')}</button></div></div>`;
      app.innerHTML = `<div class="uw p10"><button data-go="plan" style="margin-bottom:12px">← ${T('My plan', 'Mening rejam')}</button><div class="xhd"><span class="xhi">${I('calendar-days')}</span><div><h1>${T('The last 10 days', 'Oxirgi 10 kun')}</h1><p class="note">${T('What to do each day before the exam: a mock every second day, your weak part, your mistakes, and a light last day.', 'Imtihondan oldin har kuni nima qilish: kun ora mock, zaif part, xatolar ustida ish va yengil oxirgi kun.')}</p></div></div>
        ${top}<h2>${T('All 10 days', 'Hamma 10 kun')}${run ? ` <span class="note" style="font-size:15px">${ok}/${all}</span>` : ''}</h2>
        <div class="card p10a">${D.map((d, i) => `<details ${see === i + 1 ? 'open' : ''} data-i="${i + 1}"><summary><b class="p10n${on && i === day - 1 ? ' cur' : ''}">${i + 1}</b><span>${esc(d[0])}</span><small>${cnt(i) === d[1].length ? '✓' : `~${mins(i)} ${T('min', 'daq')}`}</small></summary>${list(i)}</details>`).join('')}</div>
        <p class="note">${T('Feeling tired? Leave out one short task, but never the mock. Do not learn a new topic in the last two days.', 'Charchasangiz, bitta qisqa vazifani tashlab keting, lekin mockni oʻtkazib yubormang. Oxirgi ikki kunda yangi mavzu boshlamang.')}</p>
        ${typeof wrPrem === 'function' && wrPrem() || window.RD && RD.me?.premium ? '' : `<p class="note">${T('The plan is free. Tests 1–3 of each section are open to everyone, the others open with Premium.', 'Reja bepul. Har boʻlimning 1–3-testlari hammaga ochiq, qolganlari Premium bilan ochiladi.')}</p>`}</div>`;
      const q = s => app.querySelector(s), s0 = q('#p10s');
      if (s0) s0.onclick = () => { S({ run: 'm' + DAY(), start: DAY(), d: {}, t: {} }); if (window.prepEv) try { prepEv('p10_start') } catch (e) { } draw(); scrollTo(0, 0) };
      app.querySelectorAll('.p10a details').forEach(d => d.ontoggle = () => { if (d.open) see = +d.dataset.i; else if (see === +d.dataset.i) see = 0 });
      app.querySelectorAll('[data-tick]').forEach(b => b.onclick = () => { const y = G(), k = b.dataset.tick; if (y.d[k]) delete y.d[k]; else y.d[k] = 1; S(y); const at = scrollY; draw(); scrollTo(0, at) });
      app.querySelectorAll('[data-p10]').forEach(b => b.onclick = () => {
        const [key, k] = b.dataset.p10.split('|'), t = task(k, R[key]);
        if (/^m[rlw]$/.test(k)) { const y = G(); y.t[key] = R[key]; S(y) }
        if (t.weak) { b.disabled = true; return window.uxPractise ? uxPractise(t.weak[0], t.weak[1]) : go(t.weak[0] === 'r' ? 'rpart' : 'lpart', t.weak[1]) }
        go(t.go, t.id);
      });
      anim();
    };
    draw();
  };
  const st = document.createElement('style');
  st.textContent = `.p10k{color:var(--mut);font-weight:700;font-size:14px}.p10l .act{display:flex;gap:8px;flex-wrap:wrap}.p10l .act button{min-height:44px}
.p10a{padding:4px 16px}.p10a details{border-bottom:1px solid var(--line)}.p10a details:last-child{border-bottom:0}.p10a summary{display:flex;align-items:center;gap:12px;min-height:56px;cursor:pointer;list-style:none}.p10a summary::-webkit-details-marker{display:none}.p10a summary span{flex:1;min-width:0;font-weight:600}.p10a summary small{color:var(--mut);white-space:nowrap}.p10a .usteps{margin:0 0 14px}
.p10n{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--soft)}.p10n.cur{background:var(--acc);color:var(--acc-ink)}`;
  document.head.appendChild(st);
})();
