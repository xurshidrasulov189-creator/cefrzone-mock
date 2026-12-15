/* CEFRprep admin: student history + monthly PDF reports (2026-12-15, Islamov).
   ADMIN ONLY (app.js sends non-admins to 'teacher'; every RPC checks the admin password).
   RV.hwrep('<group id>|<period>')   one centre group: who comes, how often, how long, on what
   RV.hwrs('<student id>|<period>')  one student's history: sittings, days, hours, sections, time of day, results, homework
   Period keys: m30 (last 30 days), d7, tm (this month), pm (last month), d90.
   Data: tools/student_report.sql (a_rep_group, a_rep_student, a_rep_find). Time on the platform is estimated from the
   visits pings (page change + every ~5 min while the tab is open). Loaded on first open by the stub in index.html. */
(function () {
  const pw = () => tpw();
  const sqlMissing = e => /could not find|schema cache|does not exist/i.test(e?.message || '');
  const MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const tz = d => new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Tashkent' }));
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const PER = () => ({ m30: T('30 days', '30 kun'), d7: T('7 days', '7 kun'), tm: T('This month', 'Shu oy'), pm: T('Last month', 'Oʻtgan oy'), d90: T('90 days', '90 kun') });
  function period(k) {
    const now = tz(new Date()), to = new Date(now), from = new Date(now);
    if (k === 'd7') from.setDate(from.getDate() - 6);
    else if (k === 'd90') from.setDate(from.getDate() - 89);
    else if (k === 'tm') from.setDate(1);
    else if (k === 'pm') { from.setDate(1); from.setMonth(from.getMonth() - 1); to.setDate(0) }
    else from.setDate(from.getDate() - 29);
    return { f: iso(from), t: iso(to), from, to, days: Math.round((to - from) / 864e5) + 1 };
  }
  const dLabel = s => { const [y, m, d] = s.split('-').map(Number); return d + '-' + MON[m - 1] };
  const pLabel = p => dLabel(p.f) + ' – ' + dLabel(p.t) + ' ' + p.t.slice(0, 4);
  const hm = m => { m = Math.round(+m || 0); const h = Math.floor(m / 60); return h ? `${h} ${T('h', 'soat')}${m % 60 ? ' ' + (m % 60) + ' ' + T('min', 'daq') : ''}` : `${m} ${T('min', 'daq')}` };
  const ago = s => { if (!s) return '—'; const d = (Date.now() - new Date(s)) / 864e5; return d < 1 / 24 ? T('just now', 'hozirgina') : d < 1 ? Math.round(d * 24) + ' ' + T('h ago', 'soat oldin') : Math.floor(d) + ' ' + T('days ago', 'kun oldin') };
  const when = s => s ? new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

  /* page name → section */
  const SECS = [
    ['r', 'Reading', /^(rtest|rpart|reading|rres|rprem)$/],
    ['l', 'Listening', /^(ltest|lpart|listening|lres|lstrat)$/],
    ['w', 'Writing', /^(writing|wtask|wtest|wres|whist|wtpl|wdrill|wbuild|wpath)$/],
    ['s', 'Speaking', /^(learn|topic|pmock|speaking|shadow|vocab|bank|coach|mock)$/],
    ['hw', 'Uyga vazifa', /^hw/],
    ['ar', 'Maqolalar', /^articles?$/],
    ['g', 'Grammatika', /^gram(mar)?$/],
    ['wd', 'Lugʻat', /^(words|cards|srs)$/],
    ['m', 'Mock va duel', /^(weekly|duel|level|tests|demo)$/],
    ['mb', 'Xato daftari', /^mistakes$/],
    ['h', 'Bosh sahifa / reja', /^(home|today|plan|goal|month|score|yutuqlar|news|welcome|help|account|leaders|certs?)$/],
    ['p', 'Premium', /^(premium|rpay)$/]
  ];
  const COL = { r: '#4f8cff', l: '#22c3a6', w: '#8b6cf6', s: '#f2668b', hw: '#2fbf71', ar: '#3aa0c9', g: '#c77dff', wd: '#5cc8ff', m: '#6c7bff', mb: '#ff8a65', h: '#8a99b3', p: '#ffb547', o: '#9aa5b5' };
  function bySec(view) {
    const out = {};
    Object.entries(view || {}).forEach(([v, m]) => { const s = SECS.find(x => x[2].test(v)); const k = s ? s[0] : 'o'; out[k] = (out[k] || 0) + (+m || 0) });
    return Object.entries(out).map(([k, m]) => [k, (SECS.find(x => x[0] === k) || [0, T('Other', 'Boshqa')])[1], m]).sort((a, b) => b[2] - a[2]);
  }
  /* "what they practise most": skip the home page/plan and Premium page when there is real study time */
  const topStudy = view => { const s = bySec(view).filter(x => !['h', 'p', 'o'].includes(x[0])); return s.length && s[0][2] >= 1 ? s : [] };
  const delta = (a, b) => { a = +a || 0; b = +b || 0; if (!b) return a ? '<span class="rpup">▲ ' + T('new', 'yangi') + '</span>' : ''; const p = Math.round((a - b) / b * 100); return p === 0 ? '' : `<span class="${p > 0 ? 'rpup' : 'rpdn'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>` };

  const css = `<style id="rpCss">.rpk{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}
.rpk .card{margin:0;padding:12px 14px}.rpk b{display:block;font-size:24px;line-height:1.2}.rpk small{color:var(--mut)}
.rpup{color:var(--ok,#2fbf71);font-size:12px;font-weight:700}.rpdn{color:var(--red,#e5484d);font-size:12px;font-weight:700}
.rpday{display:flex;align-items:flex-end;gap:2px;height:120px;padding:6px 0 0;border-bottom:1px solid var(--line)}
.rpday i{flex:1;min-width:2px;background:var(--vio,#7c5cff);border-radius:3px 3px 0 0;position:relative}.rpday i.z{background:var(--line);height:2px!important}
.rpdx{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);margin-top:4px}
.rphb{display:grid;grid-template-columns:minmax(90px,max-content) 1fr auto;gap:6px 10px;align-items:center;font-size:14px}
.rphb .tr{background:var(--soft);border-radius:99px;height:10px;overflow:hidden}.rphb .b{height:100%;border-radius:99px}
.rptb{width:100%;border-collapse:collapse;font-size:14px}.rptb th{font-size:12px;color:var(--mut);text-align:left;font-weight:600;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
.rptb td{padding:8px;border-bottom:1px solid var(--line);vertical-align:top}.rptb tr.z td{opacity:.6}.rptb .nw{white-space:nowrap}
.rpwrap{overflow-x:auto;-webkit-overflow-scrolling:touch}.rpch{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.rpdot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:1px}
.rpsum{font-size:15px;line-height:1.55;margin:0}.rpbad{color:var(--red,#e5484d);font-weight:700}</style>`;
  const addCss = () => { if (!document.getElementById('rpCss')) document.head.insertAdjacentHTML('beforeend', css) };
  const chips = (cur, view, id) => `<div class="rpch">${Object.entries(PER()).map(([k, l]) => `<button class="sm${k === cur ? ' pri' : ''}" data-go="${view}" data-id="${esc(id + '|' + k)}">${l}</button>`).join('')}</div>`;
  const fail = (e, back) => `<div class="card"><h1>📈 ${T('Reports', 'Hisobotlar')}</h1><p>${sqlMissing(e) ? T('Run tools/student_report.sql in Supabase first (one time).', 'Avval Supabase SQL editorida tools/student_report.sql ni bir marta ishga tushiring.') : esc(e.message)}</p>${back || ''}</div>`;

  function hbars(rows, total) {
    const max = Math.max(1, ...rows.map(r => r[2]));
    return `<div class="rphb">${rows.map(([k, l, m]) => `<span><span class="rpdot" style="background:${COL[k] || COL.o}"></span>${esc(l)}</span><div class="tr"><div class="b" style="width:${Math.max(2, m / max * 100)}%;background:${COL[k] || COL.o}"></div></div><span class="nw"><b>${hm(m)}</b> <small class="note">${total ? Math.round(m / total * 100) + '%' : ''}</small></span>`).join('')}</div>`;
  }
  function dayBars(day, p) {
    const out = [], d = new Date(p.from); let max = 1;
    for (let i = 0; i < p.days; i++) { const k = iso(d); const v = day && day[k] ? +day[k][0] : 0; out.push([k, v, day && day[k] ? +day[k][1] : 0]); max = Math.max(max, v); d.setDate(d.getDate() + 1) }
    return `<div class="rpday">${out.map(([k, v, n]) => `<i class="${v ? '' : 'z'}" style="height:${v ? Math.max(4, v / max * 100) : 0}%" title="${dLabel(k)}: ${hm(v)}${n ? ' · ' + n + ' ' + T('visits', 'kirish') : ''}"></i>`).join('')}</div><div class="rpdx"><span>${dLabel(out[0][0])}</span><span>${T('max', 'eng koʻp')}: ${hm(max)}</span><span>${dLabel(out[out.length - 1][0])}</span></div>`;
  }
  const PARTS = [['Ertalab', '06–12', h => h >= 6 && h < 12], ['Kunduzi', '12–17', h => h >= 12 && h < 17], ['Kechqurun', '17–22', h => h >= 17 && h < 22], ['Tunda', '22–06', h => h >= 22 || h < 6]];
  const dayParts = hour => PARTS.map(([l, r, f], i) => [['r', 'l', 'w', 'g'][i], l + ' ' + r, Object.entries(hour || {}).filter(([h]) => f(+h)).reduce((a, [, n]) => a + (+n || 0), 0)]);

  /* one-paragraph summary in Uzbek (admin reads it, also goes into the PDF) */
  function summary(R, p) {
    const A = R.act || {}, W = R.work || {}, top = topStudy(A.view), tot = +A.mins || 0, nm = (R.name || '').split(' ')[0] || T('The student', 'Oʻquvchi');
    if (!+A.days) return `${esc(nm)} ${p.days} ${T('days: did not open the platform at all.', 'kun ichida platformaga umuman kirmadi.')}`;
    const parts = dayParts(A.hour).sort((a, b) => b[2] - a[2]);
    let s = `${esc(nm)} ${p.days} kun ichida <b>${A.days} kun</b> platformaga kirdi (${A.sessions} marta), jami <b>${hm(tot)}</b> shugʻullandi, faol kunlarda oʻrtacha ${hm(tot / A.days)}.`;
    if (top.length) s += ` Koʻproq <b>${esc(top[0][1])}</b> ustida ishladi (${Math.round(top[0][2] / Math.max(1, tot) * 100)}%)${top[1] ? `, keyin ${esc(top[1][1])}` : ''}.`;
    if (parts[0][2]) s += ` Asosan ${parts[0][1].split(' ')[0].toLowerCase()} kiradi.`;
    const tests = (+W.r?.n || 0) + (+W.l?.n || 0) + (+W.w?.n || 0);
    if (tests) s += ` ${tests} ta test/qism ishladi${W.r?.n ? `, Reading oʻrtacha ${W.r.p ?? '—'}%` : ''}${W.l?.n ? `, Listening ${W.l.p ?? '—'}%` : ''}${W.w?.n && W.w.s != null ? `, Writing ${W.w.s}/75` : ''}.`;
    if (W.hw && +W.hw.given) s += ` Uyga vazifa: ${W.hw.done}/${W.hw.given} dars toʻliq bajarilgan.`;
    if (R.prev && +R.prev.mins) { const d = Math.round((tot - R.prev.mins) / R.prev.mins * 100); if (Math.abs(d) >= 10) s += ` Oldingi davrga nisbatan vaqt ${d > 0 ? d + '% koʻpaydi' : Math.abs(d) + '% kamaydi'}.` }
    return s;
  }

  /* ================= one student ================= */
  RV.hwrs = async function (arg) {
    if (!isT()) return go('teacher');
    addCss();
    const [sid, pk = 'm30'] = String(arg || '').split('|'), p = period(pk);
    app.innerHTML = skel(4);
    let R; try { R = await rpc('a_rep_student', { pw: pw(), p_sid: sid, p_from: p.f, p_to: p.t }) } catch (e) { app.innerHTML = fail(e); return }
    if (!R) { app.innerHTML = fail(new Error(T('Student not found.', 'Oʻquvchi topilmadi.'))); return }
    const A = R.act || {}, W = R.work || {}, P = R.prev || {}, tot = +A.mins || 0, secs = bySec(A.view), gid = R.group?.id || '';
    app.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="sm" data-go="hwrep" data-id="${esc(gid + '|' + pk)}">← ${R.group ? esc(R.group.name) : T('Reports', 'Hisobotlar')}</button>
      <div class="row" style="gap:6px">${gid ? `<button class="sm" data-go="hwst" data-id="${esc(sid)}">📚 ${T('Homework work', 'Uyga vazifa ishlari')}</button>` : ''}<button class="pri sm" id="rpPdf">📄 PDF ${T('report', 'hisobot')}</button></div></div>
      <h1 style="margin:12px 0 2px">${esc(R.name || '')} ${R.prem ? '<span class="pill" style="background:var(--amb-s);color:var(--amb-d)">Premium</span>' : ''}</h1>
      <p class="note" style="margin:0">${R.phone ? esc(R.phone) + ' · ' : ''}${R.group ? esc(R.group.name) + ' · ' : T('no group · ', 'guruhsiz · ')}${T('joined', 'roʻyxatdan oʻtgan')} ${new Date(R.joined).toLocaleDateString('ru-RU')} · ${T('last seen', 'oxirgi kirish')}: ${ago(R.seen)}</p>
      ${chips(pk, 'hwrs', sid)}<p class="note" style="margin:0">${pLabel(p)} · ${T('compared with the same length before', 'taqqoslash: undan oldingi shuncha kun bilan')}</p>
      <div class="rpk"><div class="card"><small>${T('Visits', 'Kirishlar')}</small><b>${+A.sessions || 0}</b>${delta(A.sessions, P.sessions)}</div>
        <div class="card"><small>${T('Active days', 'Faol kunlar')}</small><b>${+A.days || 0}<small> / ${p.days}</small></b>${delta(A.days, P.days)}</div>
        <div class="card"><small>${T('Time on the platform', 'Platformada vaqt')}</small><b>${hm(tot)}</b>${delta(tot, P.mins)}</div>
        <div class="card"><small>${T('Per active day', 'Faol kunda oʻrtacha')}</small><b>${hm(A.days ? tot / A.days : 0)}</b></div></div>
      <div class="card"><p class="rpsum">${summary(R, p)}</p></div>
      <div class="card"><h3 style="margin-top:0">${T('Minutes per day', 'Kunlik vaqt')}</h3>${dayBars(A.day, p)}</div>
      <div class="card"><h3 style="margin-top:0">${T('What they practise most', 'Koʻproq nima ustida shugʻullanyapti')}</h3>${secs.length ? hbars(secs, tot) : `<p class="note">${T('No activity.', 'Faollik yoʻq.')}</p>`}</div>
      <div class="card"><h3 style="margin-top:0">${T('When they study', 'Qaysi vaqtda kiradi')}</h3>${hbars(dayParts(A.hour), tot)}</div>
      <div class="card"><h3 style="margin-top:0">${T('Results', 'Natijalar')}</h3><div class="rpk" style="margin:0">
        <div class="card"><small>Reading</small><b>${+W.r?.n || 0}</b><small>${W.r?.n ? T('avg', 'oʻrtacha') + ' ' + (W.r.p ?? '—') + '%' : ''}</small></div>
        <div class="card"><small>Listening</small><b>${+W.l?.n || 0}</b><small>${W.l?.n ? T('avg', 'oʻrtacha') + ' ' + (W.l.p ?? '—') + '%' : ''}</small></div>
        <div class="card"><small>Writing</small><b>${+W.w?.n || 0}</b><small>${W.w?.n && W.w.s != null ? T('avg', 'oʻrtacha') + ' ' + W.w.s + '/75' : ''}</small></div>
        ${W.hw ? `<div class="card"><small>${T('Homework (lessons)', 'Uyga vazifa (dars)')}</small><b>${+W.hw.done}<small> / ${+W.hw.given}</small></b><small>${+W.hw.tasks} ${T('tasks handed in', 'ta vazifa topshirgan')}</small></div>` : ''}</div>
        ${(W.tests || []).length ? `<div class="rpwrap" style="margin-top:12px"><table class="rptb"><tr><th>${T('Date', 'Sana')}</th><th>${T('Section', 'Boʻlim')}</th><th>Test</th><th>${T('Result', 'Natija')}</th></tr>${W.tests.map(t => `<tr><td class="nw">${when(t.at)}</td><td>${{ r: 'Reading', l: 'Listening', w: 'Writing' }[t.k]}</td><td>${+t.no}${t.pt ? ' · ' + t.pt + '-' + T('part', 'qism') : t.k !== 'w' ? ' · ' + T('full', 'toʻliq') : ''}</td><td class="nw">${t.k === 'w' ? (t.s != null ? t.s + '/75' : '—') : `${+t.c}/${+t.t} · ${Math.round(t.c / Math.max(1, t.t) * 100)}%`}</td></tr>`).join('')}</table></div>` : ''}</div>`;
    $('#rpPdf').onclick = () => printIt(studentDoc(R, p));
  };

  /* ================= a group (or students in no group) ================= */
  RV.hwrep = async function (arg) {
    if (!isT()) return go('teacher');
    addCss();
    let [gid, pk = 'm30'] = String(arg || '').split('|');
    if (!gid) gid = store.get('rpG', '') || '';
    if (gid === '-' && pk === 'd90') pk = 'm30'; // no-group list is capped at 120 days on the server
    const p = period(pk);
    app.innerHTML = skel(4);
    let G; try { G = await rpc('a_rep_group', { pw: pw(), p_gid: gid && gid !== '-' ? gid : null, p_from: p.f, p_to: p.t }) } catch (e) { app.innerHTML = fail(e); return }
    if (!gid && (G.groups || []).length) return RV.hwrep(G.groups[0].id + '|' + pk);
    store.set('rpG', gid);
    const M = G.members || [], act = M.filter(m => +m.act.days > 0), tot = M.reduce((a, m) => a + (+m.act.mins || 0), 0);
    const gsec = bySec(M.reduce((o, m) => { Object.entries(m.act.view || {}).forEach(([v, n]) => o[v] = (o[v] || 0) + (+n || 0)); return o }, {}));
    const hwM = M.filter(m => m.work.hw && +m.work.hw.given), hwP = hwM.length ? Math.round(hwM.reduce((a, m) => a + m.work.hw.done / m.work.hw.given, 0) / hwM.length * 100) : null;
    const name = G.group ? G.group.name : T('Students in no group', 'Guruhsiz oʻquvchilar');
    app.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h1 style="margin:0">📈 ${T('Student reports', 'Oʻquvchilar hisoboti')}</h1><button class="sm" data-go="hwadm" data-id="g">📚 ${T('Groups', 'Guruhlar')}</button></div>
      <p class="note" style="margin:4px 0 8px">${T('Only you (admin) see this. Students never see these numbers.', 'Buni faqat siz (admin) koʻrasiz. Oʻquvchilarga bu raqamlar koʻrinmaydi.')}</p>
      <div class="rpch">${(G.groups || []).map(g => `<button class="sm${g.id === gid ? ' pri' : ''}" data-go="hwrep" data-id="${esc(g.id + '|' + pk)}">${esc(g.name)}</button>`).join('')}<button class="sm${gid === '-' ? ' pri' : ''}" data-go="hwrep" data-id="${esc('-|' + pk)}">${T('No group', 'Guruhsiz')}</button></div>
      <div class="row" style="gap:6px;margin:4px 0"><input id="rpQ" placeholder="🔎 ${T('Any student: name or phone', 'Istalgan oʻquvchi: ism yoki telefon')}" style="flex:1;margin:0;min-width:180px"></div><div id="rpQR"></div>
      ${chips(pk, 'hwrep', gid)}
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px"><h2 style="margin:0">${esc(name)} <small class="note">${pLabel(p)}</small></h2>${M.length ? `<button class="pri sm" id="rpGPdf">📄 ${T('Group PDF', 'Guruh PDF')}</button>` : ''}</div>
      <div class="rpk"><div class="card"><small>${T('Active students', 'Faol oʻquvchilar')}</small><b>${act.length}<small> / ${M.length}</small></b></div>
        <div class="card"><small>${T('Total time', 'Jami vaqt')}</small><b>${hm(tot)}</b></div>
        <div class="card"><small>${T('Per student', 'Bir oʻquvchiga')}</small><b>${hm(M.length ? tot / M.length : 0)}</b></div>
        ${G.group ? `<div class="card"><small>${T('Homework done', 'Uyga vazifa bajarilgan')}</small><b>${hwP == null ? '—' : hwP + '%'}</b><small>${+G.lessons} ${T('lessons in the period', 'dars shu davrda')}</small></div>` : ''}</div>
      ${gsec.length ? `<div class="card"><h3 style="margin-top:0">${T('What the group practises most', 'Guruh koʻproq nima ustida ishlayapti')}</h3>${hbars(gsec.slice(0, 8), tot)}</div>` : ''}
      ${M.length ? `<div class="card rpwrap"><table class="rptb"><tr><th>${T('Student', 'Oʻquvchi')}</th><th>${T('Visits', 'Kirish')}</th><th>${T('Days', 'Kun')}</th><th>${T('Time', 'Vaqt')}</th><th>${T('Most on', 'Koʻproq')}</th><th>R / L / W</th>${G.group ? `<th>${T('Homework', 'Uyga v.')}</th>` : ''}<th>${T('Last seen', 'Oxirgi')}</th><th></th></tr>
        ${M.map(m => { const A = m.act, W = m.work, t = topStudy(A.view); return `<tr class="${+A.days ? '' : 'z'}"><td><a href="#" data-go="hwrs" data-id="${esc(m.id + '|' + pk)}"><b>${esc(m.name)}</b></a>${m.prem ? ' <small style="color:var(--amb-d)">★</small>' : ''}${m.phone ? `<br><small class="note">${esc(m.phone)}</small>` : ''}</td>
          <td>${+A.sessions || 0}</td><td>${+A.days || 0}</td><td class="nw">${+A.days ? hm(A.mins) : '<span class="rpbad">0</span>'}</td><td>${t.length ? `<span class="rpdot" style="background:${COL[t[0][0]]}"></span>${esc(t[0][1])}` : '—'}</td>
          <td class="nw">${+W.r?.n || 0} / ${+W.l?.n || 0} / ${+W.w?.n || 0}</td>${G.group ? `<td class="nw">${W.hw && +W.hw.given ? `${+W.hw.done}/${+W.hw.given}` : '—'}</td>` : ''}<td class="nw">${ago(m.seen)}</td>
          <td class="nw"><button class="sm" data-go="hwrs" data-id="${esc(m.id + '|' + pk)}">📈</button> <button class="sm" data-pdf="${esc(m.id)}" title="PDF">📄</button></td></tr>` }).join('')}</table></div>` : `<div class="card"><p class="note" style="margin:0">${T('No students here yet.', 'Bu yerda hali oʻquvchi yoʻq.')}</p></div>`}
      <p class="note">${T('Time is estimated from page visits (a ping on every page and about every 5 minutes while the site is open); a pause of 30+ minutes counts as a new visit.', 'Vaqt sahifa tashriflaridan hisoblanadi (har sahifa ochilganda va sayt ochiq turganda taxminan har 5 daqiqada belgi); 30 daqiqadan uzun tanaffus yangi kirish hisoblanadi.')}</p>`;
    let qt; $('#rpQ').oninput = e => { clearTimeout(qt); qt = setTimeout(async () => { const q = e.target.value.trim(), h = $('#rpQR'); if (q.length < 2) { h.innerHTML = ''; return }
      try { const L = await rpc('a_rep_find', { pw: pw(), q }); h.innerHTML = L.length ? `<div class="card" style="margin:6px 0">${L.map(x => `<a href="#" data-go="hwrs" data-id="${esc(x.id + '|' + pk)}" style="display:block;padding:6px 0"><b>${esc(x.name)}</b> <small class="note">${esc(x.phone || '')}${x.group ? ' · ' + esc(x.group) : ''} · ${ago(x.seen)}</small></a>`).join('')}</div>` : `<p class="note">${T('Nobody found.', 'Hech kim topilmadi.')}</p>` } catch (er) { h.innerHTML = `<p class="note">${esc(er.message)}</p>` } }, 350) };
    app.querySelectorAll('[data-pdf]').forEach(b => b.onclick = async () => { b.disabled = true; try { const R = await rpc('a_rep_student', { pw: pw(), p_sid: b.dataset.pdf, p_from: p.f, p_to: p.t }); printIt(studentDoc(R, p)) } catch (e) { alertBox(e.message) } b.disabled = false });
    if ($('#rpGPdf')) $('#rpGPdf').onclick = () => printIt(groupDoc(G, name, p, tot, act.length, hwP, gsec));
  };

  /* ================= PDF (print → "Save as PDF") ================= */
  const PCSS = `<style>@page{size:A4;margin:14mm 12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Inter,system-ui,Arial,sans-serif;color:#13233a;font-size:12.5px;line-height:1.45;margin:0}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2fbf71;padding-bottom:8px;margin-bottom:12px}
.hd h1{font-size:20px;margin:0}.hd .br{font-weight:800;font-size:16px}.hd .br span{color:#2fbf71}.mut{color:#5b6b82}
.kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.kp div{border:1px solid #dfe6ef;border-radius:10px;padding:8px 10px}
.kp b{display:block;font-size:19px}.kp small{color:#5b6b82}.up{color:#1f9d57;font-weight:700;font-size:11px}.dn{color:#d93b3b;font-weight:700;font-size:11px}
h2{font-size:14px;margin:16px 0 6px;color:#0f2a4a}.sum{background:#f1f7f4;border-left:4px solid #2fbf71;padding:8px 12px;border-radius:6px}
.days{display:flex;align-items:flex-end;gap:2px;height:90px;border-bottom:1px solid #cfd8e3}.days i{flex:1;background:#7c5cff;border-radius:2px 2px 0 0}.days i.z{background:#e3e8ef;height:2px!important}
.dx{display:flex;justify-content:space-between;font-size:10px;color:#5b6b82}
.hb{display:grid;grid-template-columns:150px 1fr 125px;gap:4px 8px;align-items:center}.hb .t{background:#edf1f6;height:9px;border-radius:9px;overflow:hidden}.hb .b{height:100%;border-radius:9px}.hb>span:last-child{white-space:nowrap}
table{width:100%;border-collapse:collapse;font-size:11.5px}th{text-align:left;color:#5b6b82;font-weight:600;border-bottom:1.5px solid #cfd8e3;padding:4px 6px}td{border-bottom:1px solid #e6ebf1;padding:4px 6px}
tr.z td{color:#9aa5b5}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.ft{margin-top:18px;font-size:10px;color:#5b6b82;border-top:1px solid #e6ebf1;padding-top:6px}
.nb{page-break-inside:avoid}</style>`;
  const pdelta = (a, b) => delta(a, b).replace('rpup', 'up').replace('rpdn', 'dn');
  const phb = (rows, total) => { const max = Math.max(1, ...rows.map(r => r[2])); return `<div class="hb">${rows.map(([k, l, m]) => `<span>${esc(l)}</span><div class="t"><div class="b" style="width:${Math.max(2, m / max * 100)}%;background:${COL[k] || COL.o}"></div></div><span><b>${hm(m)}</b> ${total ? Math.round(m / total * 100) + '%' : ''}</span>`).join('')}</div>` };
  const head = (title, sub) => `<div class="hd"><div><div class="br">CEFR<span>prep</span></div><h1>${title}</h1><div class="mut">${sub}</div></div><div class="mut" style="text-align:right">${T('Made', 'Tayyorlandi')}: ${new Date().toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })}<br>${T('For the admin only', 'Faqat admin uchun')}</div></div>`;
  function studentDoc(R, p) {
    const A = R.act || {}, W = R.work || {}, P = R.prev || {}, tot = +A.mins || 0;
    const out = [], d = new Date(p.from); let max = 1;
    for (let i = 0; i < p.days; i++) { const k = iso(d), v = A.day && A.day[k] ? +A.day[k][0] : 0; out.push(v); max = Math.max(max, v); d.setDate(d.getDate() + 1) }
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(R.name)} · ${pLabel(p)}</title>${PCSS}</head><body>
      ${head(`${esc(R.name)} · ${T('activity report', 'faoliyat hisoboti')}`, `${pLabel(p)} (${p.days} ${T('days', 'kun')})${R.group ? ' · ' + esc(R.group.name) : ''}${R.phone ? ' · ' + esc(R.phone) : ''}`)}
      <div class="kp"><div><small>${T('Visits', 'Kirishlar')}</small><b>${+A.sessions || 0}</b>${pdelta(A.sessions, P.sessions)}</div><div><small>${T('Active days', 'Faol kunlar')}</small><b>${+A.days || 0} / ${p.days}</b>${pdelta(A.days, P.days)}</div>
        <div><small>${T('Time on the platform', 'Platformada vaqt')}</small><b>${hm(tot)}</b>${pdelta(tot, P.mins)}</div><div><small>${T('Per active day', 'Faol kunda oʻrtacha')}</small><b>${hm(A.days ? tot / A.days : 0)}</b></div></div>
      <div class="sum">${summary(R, p)}</div>
      <div class="nb"><h2>${T('Minutes per day', 'Kunlik vaqt (daqiqa)')}</h2><div class="days">${out.map(v => `<i class="${v ? '' : 'z'}" style="height:${v ? Math.max(4, v / max * 100) : 0}%"></i>`).join('')}</div><div class="dx"><span>${dLabel(p.f)}</span><span>${T('max', 'eng koʻp')}: ${hm(max)}</span><span>${dLabel(p.t)}</span></div></div>
      <div class="two nb"><div><h2>${T('What they practised most', 'Koʻproq nima ustida shugʻullandi')}</h2>${phb(bySec(A.view).slice(0, 9), tot)}</div><div><h2>${T('When they study', 'Qaysi vaqtda kiradi')}</h2>${phb(dayParts(A.hour), tot)}
        <h2>${T('Results', 'Natijalar')}</h2><table><tr><td>Reading</td><td><b>${+W.r?.n || 0}</b> ${T('tests/parts', 'test/qism')}</td><td>${W.r?.n ? (W.r.p ?? '—') + '%' : '—'}</td></tr><tr><td>Listening</td><td><b>${+W.l?.n || 0}</b> ${T('tests/parts', 'test/qism')}</td><td>${W.l?.n ? (W.l.p ?? '—') + '%' : '—'}</td></tr><tr><td>Writing</td><td><b>${+W.w?.n || 0}</b> ${T('tasks', 'ish')}</td><td>${W.w?.n && W.w.s != null ? W.w.s + '/75' : '—'}</td></tr>${W.hw ? `<tr><td>${T('Homework', 'Uyga vazifa')}</td><td><b>${+W.hw.done}/${+W.hw.given}</b> ${T('lessons', 'dars')}</td><td>${+W.hw.tasks} ${T('tasks', 'vazifa')}</td></tr>` : ''}</table></div></div>
      ${(W.tests || []).length ? `<h2>${T('Tests in the period', 'Davrdagi testlar')}</h2><table><tr><th>${T('Date', 'Sana')}</th><th>${T('Section', 'Boʻlim')}</th><th>Test</th><th>${T('Result', 'Natija')}</th></tr>${W.tests.slice(0, 30).map(t => `<tr><td>${when(t.at)}</td><td>${{ r: 'Reading', l: 'Listening', w: 'Writing' }[t.k]}</td><td>${+t.no}${t.pt ? ' · ' + t.pt + '-qism' : t.k !== 'w' ? ' · toʻliq' : ''}</td><td>${t.k === 'w' ? (t.s != null ? t.s + '/75' : '—') : `${+t.c}/${+t.t} (${Math.round(t.c / Math.max(1, t.t) * 100)}%)`}</td></tr>`).join('')}</table>` : ''}
      <div class="ft">${T('Time is estimated from page visits on CEFRprep (about every 5 minutes while the site is open). Compared with the previous', 'Vaqt CEFRprep sahifa tashriflaridan taxminan hisoblangan (sayt ochiq turganda ~5 daqiqada bir belgi). ▲▼ — oldingi')} ${p.days} ${T('days.', 'kunga nisbatan.')}</div></body></html>`;
  }
  function groupDoc(G, name, p, tot, nAct, hwP, gsec) {
    const M = G.members || [];
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)} · ${pLabel(p)}</title>${PCSS}</head><body>
      ${head(`${esc(name)} · ${T('group report', 'guruh hisoboti')}`, `${pLabel(p)} (${p.days} ${T('days', 'kun')}) · ${M.length} ${T('students', 'oʻquvchi')}`)}
      <div class="kp"><div><small>${T('Active students', 'Faol oʻquvchilar')}</small><b>${nAct} / ${M.length}</b></div><div><small>${T('Total time', 'Jami vaqt')}</small><b>${hm(tot)}</b></div><div><small>${T('Per student', 'Bir oʻquvchiga')}</small><b>${hm(M.length ? tot / M.length : 0)}</b></div><div><small>${T('Homework done', 'Uyga vazifa')}</small><b>${hwP == null ? '—' : hwP + '%'}</b></div></div>
      ${gsec.length ? `<div class="nb"><h2>${T('What the group practised most', 'Guruh koʻproq nima ustida ishladi')}</h2>${phb(gsec.slice(0, 8), tot)}</div>` : ''}
      <h2>${T('Students', 'Oʻquvchilar')}</h2><table><tr><th>#</th><th>${T('Student', 'Oʻquvchi')}</th><th>${T('Visits', 'Kirish')}</th><th>${T('Days', 'Kun')}</th><th>${T('Time', 'Vaqt')}</th><th>${T('Most on', 'Koʻproq')}</th><th>R / L / W</th>${G.group ? `<th>${T('Homework', 'Uyga v.')}</th>` : ''}<th>${T('Last seen', 'Oxirgi kirish')}</th></tr>
      ${M.map((m, i) => { const A = m.act, W = m.work, t = topStudy(A.view); return `<tr class="${+A.days ? '' : 'z'}"><td>${i + 1}</td><td><b>${esc(m.name)}</b></td><td>${+A.sessions || 0}</td><td>${+A.days || 0}</td><td>${hm(A.mins)}</td><td>${t.length ? esc(t[0][1]) : '—'}</td><td>${+W.r?.n || 0} / ${+W.l?.n || 0} / ${+W.w?.n || 0}</td>${G.group ? `<td>${W.hw && +W.hw.given ? `${+W.hw.done}/${+W.hw.given}` : '—'}</td>` : ''}<td>${m.seen ? new Date(m.seen).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '—'}</td></tr>` }).join('')}</table>
      <div class="ft">${T('Time is estimated from page visits on CEFRprep. Grey rows: did not open the platform in this period.', 'Vaqt CEFRprep sahifa tashriflaridan taxminan hisoblangan. Kulrang qatorlar: shu davrda platformaga kirmagan.')}</div></body></html>`;
  }
  function printIt(html) {
    const doc = window.wmHTML ? wmHTML(html) : html;
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(doc); f.contentDocument.close(); window.__lastReport = html;
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print() } catch (e) { const w = window.open('', '_blank'); if (w) { w.document.write(doc); w.document.close() } } setTimeout(() => f.remove(), 60000) }, 500);
  }
})();
