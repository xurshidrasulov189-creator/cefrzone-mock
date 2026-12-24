/* CEFRprep admin: student history + monthly PDF reports (2026-12-15, Islamov).
   The admin, and a teacher for their own groups (isU, tools/teacher_1224.sql); every RPC checks who is calling.
   Islamov 2026-12-15 (2nd ask): HOMEWORK ONLY - no general R/L/W/S platform usage. Shows: % of homework tasks done,
   visits, total time, most / least done task types, lesson-by-lesson table.
   RV.hwrep('<group id>|<period>')   one centre group table + group PDF
   RV.hwrs('<student id>|<period>')  one student + PDF
   Period keys: m30 (last 30 days), d7, tm (this month), pm (last month), d90.
   Data: tools/student_report.sql (a_rep_group, a_rep_student, a_rep_find). Time on the platform is estimated from the
   visits pings (page change + every ~5 min while the tab is open). Loaded on first open by the stub in index.html. */
(function () {
  const pw = () => gPw();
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
  const fail = (e, back) => `<div class="card"><h1>📈 ${T('Reports', 'Hisobotlar')}</h1><p>${sqlMissing(e) ? T('Run tools/student_report.sql in Supabase first (one time).', 'Avval Supabase SQL editorida tools/student_report.sql ni bir marta ishga tushiring.') : esc(errMsg(e))}</p>${back || ''}</div>`;

  function dayBars(day, p) {
    const out = [], d = new Date(p.from); let max = 1;
    for (let i = 0; i < p.days; i++) { const k = iso(d); const v = day && day[k] ? +day[k][0] : 0; out.push([k, v, day && day[k] ? +day[k][1] : 0]); max = Math.max(max, v); d.setDate(d.getDate() + 1) }
    return `<div class="rpday">${out.map(([k, v, n]) => `<i class="${v ? '' : 'z'}" style="height:${v ? Math.max(4, v / max * 100) : 0}%" title="${dLabel(k)}: ${hm(v)}${n ? ' · ' + n + ' ' + T('visits', 'kirish') : ''}"></i>`).join('')}</div><div class="rpdx"><span>${dLabel(out[0][0])}</span><span>${T('max', 'eng koʻp')}: ${hm(max)}</span><span>${dLabel(out[out.length - 1][0])}</span></div>`;
  }
  /* homework task types (same keys as hw.js TK) */
  const TKN = { wb: 'Workbook', rd: 'Reading', ls: 'Listening', vt: 'Vocab test', vocab: 'Lugʻat', gr: 'Grammatika', sp: 'Speaking', art: 'Maqola', sc: 'Script / Writing', wr: 'Writing (xat)', sh: 'Shadowing', dc: 'Diktant' };
  const TKC = { wb: '#2fbf71', rd: '#4f8cff', ls: '#22c3a6', vt: '#5cc8ff', vocab: '#3aa0c9', gr: '#c77dff', sp: '#f2668b', art: '#6c7bff', sc: '#8b6cf6', sh: '#ff8a65', dc: '#ffb547' };
  const pct = (a, b) => b ? Math.round(a / b * 100) : null;
  const hwP = W => W && W.hw && +W.hw.tt ? pct(+W.hw.td, +W.hw.tt) : null;
  /* task types sorted from most done to least done (share of given tasks handed in) */
  const tkRows = hw => Object.entries((hw && hw.tk) || {}).map(([k, v]) => [k, TKN[k] || k, +v[0], +v[1], pct(+v[1], +v[0])]).sort((a, b) => b[4] - a[4] || b[3] - a[3]);
  const mostLeast = hw => { const r = tkRows(hw); return r.length ? [r[0], r.length > 1 ? r[r.length - 1] : null] : [null, null] };
  function pbars(rows, pdf) {
    return `<div class="${pdf ? 'hb' : 'rphb'}">${rows.map(([k, l, n, d, p]) => `<span><span class="rpdot" style="background:${TKC[k] || '#9aa5b5'}"></span>${esc(l)}</span><div class="${pdf ? 't' : 'tr'}"><div class="b" style="width:${Math.max(2, p || 0)}%;background:${TKC[k] || '#9aa5b5'}"></div></div><span class="nw"><b>${p ?? 0}%</b> <small class="note">${d}/${n}</small></span>`).join('')}</div>`;
  }
  const hwMins = view => Object.entries(view || {}).filter(([v]) => /^hw/.test(v)).reduce((a, [, m]) => a + (+m || 0), 0);

  /* one-paragraph summary in Uzbek (admin reads it, also goes into the PDF) */
  function summary(R, p) {
    const A = R.act || {}, H = (R.work || {}).hw, nm = (R.name || '').split(' ')[0] || 'Oʻquvchi', tot = +A.mins || 0;
    let s = '';
    if (H && +H.given) { const [mo, le] = mostLeast(H); s += `${esc(nm)} ${p.days} kun ichida berilgan ${H.given} ta dars vazifasining <b>${hwP(R.work) ?? 0}%</b> ini bajardi (${H.td}/${H.tt} vazifa, ${H.done} ta dars toʻliq).`;
      if (mo) s += ` Eng koʻp bajargani: <b>${esc(mo[1])}</b> (${mo[4]}%)`; if (le && le[0] !== mo[0]) s += `, eng kam: <b>${esc(le[1])}</b> (${le[4]}%)`; if (mo) s += '.' }
    else s += `${esc(nm)}ga ${p.days} kun ichida uyga vazifa berilmagan.`;
    s += +A.days ? ` Platformaga ${A.days} kun, ${A.sessions} marta kirdi, jami <b>${hm(tot)}</b> vaqt sarfladi.` : ' Shu davrda platformaga umuman kirmadi.';
    if (R.prev && +R.prev.mins) { const d = Math.round((tot - R.prev.mins) / R.prev.mins * 100); if (Math.abs(d) >= 10) s += ` Oldingi davrga nisbatan vaqt ${d > 0 ? d + '% koʻpaydi' : Math.abs(d) + '% kamaydi'}.` }
    return s;
  }
  const lsRows = (H, pdf) => (H && H.ls || []).filter(l => +l.n < 100).map(l => { const ks = Object.keys(l.s || {}).filter(k => k !== 'wbn' && k !== 'wbt').sort((a, b) => Object.keys(TKN).indexOf(a) - Object.keys(TKN).indexOf(b)), d = ks.filter(k => l.s[k] === true).length, all = ks.length && d === ks.length;
    return `<tr><td class="nw"><b>${+l.n}-dars</b></td><td class="nw">${new Date(l.at).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit' })}</td><td class="nw">${all ? '🟢' : d ? '🟡' : '🔴'} ${d}/${ks.length}</td><td>${ks.map(k => `<span style="white-space:nowrap;${l.s[k] === true ? '' : 'color:var(--red,#d93b3b)'}">${l.s[k] === true ? '✓' : '✗'} ${esc(TKN[k] || k)}</span>`).join(pdf ? ', ' : ' · ')}</td></tr>` }).join('');

  /* ================= one student ================= */
  RV.hwrs = async function (arg) {
    if (!isT() && !isU()) return go('teacher');
    addCss();
    const [sid, pk = 'm30'] = String(arg || '').split('|'), p = period(pk);
    app.innerHTML = skel(4);
    let R; try { R = await rpc('a_rep_student', { pw: pw(), p_sid: sid, p_from: p.f, p_to: p.t }) } catch (e) { app.innerHTML = fail(e); return }
    if (!R) { app.innerHTML = fail(new Error(T('Student not found.', 'Oʻquvchi topilmadi.'))); return }
    const A = R.act || {}, H = (R.work || {}).hw, P = R.prev || {}, tot = +A.mins || 0, gid = R.group?.id || '', [mo, le] = mostLeast(H);
    app.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="sm" data-go="hwrep" data-id="${esc(gid + '|' + pk)}">← ${R.group ? esc(R.group.name) : T('Reports', 'Hisobotlar')}</button>
      <div class="row" style="gap:6px">${gid ? `<button class="sm" data-go="hwst" data-id="${esc(sid)}">📚 ${T('Handed-in work', 'Topshirgan ishlari')}</button>` : ''}<button class="pri sm" id="rpPdf">📄 PDF ${T('report', 'hisobot')}</button></div></div>
      <h1 style="margin:12px 0 2px">${esc(R.name || '')}</h1>
      <p class="note" style="margin:0">${R.phone ? esc(R.phone) + ' · ' : ''}${R.group ? esc(R.group.name) : T('no group', 'guruhsiz')} · ${T('last seen', 'oxirgi kirish')}: ${ago(R.seen)}</p>
      ${chips(pk, 'hwrs', sid)}<p class="note" style="margin:0">${pLabel(p)}</p>
      <div class="rpk"><div class="card"><small>${T('Homework done', 'Vazifalar bajarilgan')}</small><b>${hwP(R.work) == null ? '—' : hwP(R.work) + '%'}</b><small>${H && +H.given ? `${+H.td}/${+H.tt} ${T('tasks', 'vazifa')} · ${+H.done}/${+H.given} ${T('lessons full', 'dars toʻliq')}` : T('no homework given', 'vazifa berilmagan')}</small></div>
        <div class="card"><small>${T('Visits', 'Kirishlar')}</small><b>${+A.sessions || 0}</b><small>${+A.days || 0} ${T('days', 'kun')}</small> ${delta(A.sessions, P.sessions)}</div>
        <div class="card"><small>${T('Total time', 'Jami vaqt')}</small><b>${hm(tot)}</b><small>${T('on homework pages', 'uyga vazifa sahifalarida')} ${hm(hwMins(A.view))}</small> ${delta(tot, P.mins)}</div>
        <div class="card"><small>${T('Most / least done', 'Eng koʻp / eng kam')}</small><b style="font-size:17px">${mo ? esc(mo[1]) + ' ' + mo[4] + '%' : '—'}</b><small>${le && le[0] !== mo[0] ? T('least', 'eng kam') + ': ' + esc(le[1]) + ' ' + le[4] + '%' : ''}</small></div></div>
      <div class="card"><p class="rpsum">${summary(R, p)}</p></div>
      ${tkRows(H).length ? `<div class="card"><h3 style="margin-top:0">${T('Tasks: most → least done', 'Vazifalar: eng koʻp → eng kam bajarilgan')}</h3>${pbars(tkRows(H))}</div>` : ''}
      ${H && (H.ls || []).length ? `<div class="card rpwrap"><h3 style="margin-top:0">${T('Lessons', 'Darslar')}</h3><table class="rptb"><tr><th>${T('Lesson', 'Dars')}</th><th>${T('Given', 'Berilgan')}</th><th>${T('Done', 'Bajarildi')}</th><th>${T('Tasks', 'Vazifalar')}</th></tr>${lsRows(H)}</table></div>` : ''}
      <div class="card"><h3 style="margin-top:0">${T('Time on the platform per day', 'Kunlik vaqt')}</h3>${dayBars(A.day, p)}</div>`;
    $('#rpPdf').onclick = () => printIt(studentDoc(R, p));
  };

  /* ================= one centre group ================= */
  RV.hwrep = async function (arg) {
    if (!isT() && !isU()) return go('teacher');
    addCss();
    let [gid, pk = 'm30'] = String(arg || '').split('|');
    if (!gid || gid === '-') gid = store.get('rpG', '') || '';
    const p = period(pk);
    app.innerHTML = skel(4);
    let G; try { G = await rpc('a_rep_group', { pw: pw(), p_gid: gid || '00000000-0000-0000-0000-000000000000', p_from: p.f, p_to: p.t }) } catch (e) { app.innerHTML = fail(e); return }
    if (!G.group && (G.groups || []).length) return RV.hwrep(G.groups[0].id + '|' + pk);
    store.set('rpG', gid);
    const M = G.members || [], act = M.filter(m => +m.act.days > 0), tot = M.reduce((a, m) => a + (+m.act.mins || 0), 0);
    const all = M.reduce((o, m) => { Object.entries((m.work.hw && m.work.hw.tk) || {}).forEach(([k, v]) => { o[k] = o[k] || [0, 0]; o[k][0] += +v[0]; o[k][1] += +v[1] }); return o }, {});
    const GH = { tk: all, tt: Object.values(all).reduce((a, v) => a + v[0], 0), td: Object.values(all).reduce((a, v) => a + v[1], 0) };
    const name = G.group ? G.group.name : '';
    app.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h1 style="margin:0">📈 ${T('Homework reports', 'Uyga vazifa hisoboti')}</h1><button class="sm" data-go="hwadm" data-id="g">📚 ${T('Groups', 'Guruhlar')}</button></div>
      <p class="note" style="margin:4px 0 8px">${isU() ? T('Only you see this: your own groups.', 'Buni faqat siz koʻrasiz: oʻz guruhlaringiz.') : T('Only you (admin) see this.', 'Buni faqat siz (admin) koʻrasiz.')}</p>
      ${(G.groups || []).length ? `<div class="rpch">${G.groups.map(g => `<button class="sm${g.id === gid ? ' pri' : ''}" data-go="hwrep" data-id="${esc(g.id + '|' + pk)}">${esc(g.name)}</button>`).join('')}</div>` : `<div class="card"><p style="margin:0">${T('No groups yet.', 'Hali guruh yoʻq.')}</p></div>`}
      <div class="row" style="gap:6px;margin:4px 0"><input id="rpQ" placeholder="🔎 ${T('Student: name or phone', 'Oʻquvchi: ism yoki telefon')}" style="flex:1;margin:0;min-width:180px"></div><div id="rpQR"></div>
      ${chips(pk, 'hwrep', gid)}
      ${G.group ? `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px"><h2 style="margin:0">${esc(name)} <small class="note">${pLabel(p)}</small></h2>${M.length ? `<button class="pri sm" id="rpGPdf">📄 ${T('Group PDF', 'Guruh PDF')}</button>` : ''}</div>
      <div class="rpk"><div class="card"><small>${T('Homework done', 'Vazifalar bajarilgan')}</small><b>${GH.tt ? pct(GH.td, GH.tt) + '%' : '—'}</b><small>${+G.lessons} ${T('lessons in the period', 'dars shu davrda')}</small></div>
        <div class="card"><small>${T('Active students', 'Faol oʻquvchilar')}</small><b>${act.length}<small> / ${M.length}</small></b></div>
        <div class="card"><small>${T('Total time', 'Jami vaqt')}</small><b>${hm(tot)}</b><small>${T('per student', 'bir oʻquvchiga')} ${hm(M.length ? tot / M.length : 0)}</small></div></div>
      ${tkRows(GH).length ? `<div class="card"><h3 style="margin-top:0">${T('Tasks: most → least done', 'Vazifalar: eng koʻp → eng kam bajarilgan')}</h3>${pbars(tkRows(GH))}</div>` : ''}
      ${M.length ? `<div class="card rpwrap"><table class="rptb"><tr><th>${T('Student', 'Oʻquvchi')}</th><th>${T('Homework', 'Vazifa')}</th><th>${T('Lessons', 'Dars')}</th><th>${T('Visits', 'Kirish')}</th><th>${T('Time', 'Vaqt')}</th><th>${T('Most', 'Eng koʻp')}</th><th>${T('Least', 'Eng kam')}</th><th>${T('Last seen', 'Oxirgi')}</th><th></th></tr>
        ${M.slice().sort((a, b) => (hwP(b.work) ?? -1) - (hwP(a.work) ?? -1) || (+b.act.mins || 0) - (+a.act.mins || 0)).map(m => { const A = m.act, H = m.work.hw, [mo, le] = mostLeast(H), hp = hwP(m.work); return `<tr class="${+A.days ? '' : 'z'}"><td><a href="#" data-go="hwrs" data-id="${esc(m.id + '|' + pk)}"><b>${esc(m.name)}</b></a>${m.phone ? `<br><small class="note">${esc(m.phone)}</small>` : ''}</td>
          <td class="nw"><b class="${hp != null && hp < 50 ? 'rpbad' : ''}">${hp == null ? '—' : hp + '%'}</b></td><td class="nw">${H && +H.given ? `${+H.done}/${+H.given}` : '—'}</td><td>${+A.sessions || 0}</td><td class="nw">${+A.days ? hm(A.mins) : '<span class="rpbad">0</span>'}</td>
          <td>${mo ? esc(mo[1]) : '—'}</td><td>${le && le[0] !== mo[0] ? esc(le[1]) : '—'}</td><td class="nw">${ago(m.seen)}</td>
          <td class="nw"><button class="sm" data-go="hwrs" data-id="${esc(m.id + '|' + pk)}">📈</button> <button class="sm" data-pdf="${esc(m.id)}" title="PDF">📄</button></td></tr>` }).join('')}</table></div>` : `<div class="card"><p class="note" style="margin:0">${T('No students in this group yet.', 'Bu guruhda hali oʻquvchi yoʻq.')}</p></div>`}` : ''}
      <p class="note">${T('Homework % = tasks handed in out of all tasks given in the period. Time is estimated from page visits (about every 5 minutes while the site is open); a pause of 30+ minutes counts as a new visit.', 'Vazifa % = shu davrda berilgan barcha vazifalardan topshirilganlari. Vaqt sahifa tashriflaridan taxminan hisoblanadi (sayt ochiq turganda ~5 daqiqada bir belgi); 30 daqiqadan uzun tanaffus yangi kirish hisoblanadi.')}</p>`;
    let qt; $('#rpQ').oninput = e => { clearTimeout(qt); qt = setTimeout(async () => { const q = e.target.value.trim(), h = $('#rpQR'); if (q.length < 2) { h.innerHTML = ''; return }
      try { const L = await rpc('a_rep_find', { pw: pw(), q }); h.innerHTML = L.length ? `<div class="card" style="margin:6px 0">${L.map(x => `<a href="#" data-go="hwrs" data-id="${esc(x.id + '|' + pk)}" style="display:block;padding:6px 0"><b>${esc(x.name)}</b> <small class="note">${esc(x.phone || '')}${x.group ? ' · ' + esc(x.group) : ''} · ${ago(x.seen)}</small></a>`).join('')}</div>` : `<p class="note">${T('Nobody found.', 'Hech kim topilmadi.')}</p>` } catch (er) { h.innerHTML = `<p class="note">${esc(errMsg(er))}</p>` } }, 350) };
    app.querySelectorAll('[data-pdf]').forEach(b => b.onclick = async () => { b.disabled = true; try { const R = await rpc('a_rep_student', { pw: pw(), p_sid: b.dataset.pdf, p_from: p.f, p_to: p.t }); printIt(studentDoc(R, p)) } catch (e) { alertBox(errMsg(e)) } b.disabled = false });
    if ($('#rpGPdf')) $('#rpGPdf').onclick = () => printIt(groupDoc(G, name, p, tot, act.length, GH));
  };

  /* ================= PDF (print → "Save as PDF") ================= */
  const PCSS = `<style>@page{size:A4;margin:14mm 12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Inter,system-ui,Arial,sans-serif;color:#13233a;font-size:12.5px;line-height:1.45;margin:0}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2fbf71;padding-bottom:8px;margin-bottom:12px}
.hd h1{font-size:20px;margin:0}.hd .br{font-weight:800;font-size:16px}.hd .br span{color:#2fbf71}.mut{color:#5b6b82}
.kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.kp div{border:1px solid #dfe6ef;border-radius:10px;padding:8px 10px}
.kp b{display:block;font-size:19px}.kp small{color:#5b6b82}.rpup{color:#1f9d57;font-weight:700;font-size:11px}.rpdn{color:#d93b3b;font-weight:700;font-size:11px}
h2{font-size:14px;margin:16px 0 6px;color:#0f2a4a}.sum{background:#f1f7f4;border-left:4px solid #2fbf71;padding:8px 12px;border-radius:6px}
.days{display:flex;align-items:flex-end;gap:2px;height:80px;border-bottom:1px solid #cfd8e3}.days i{flex:1;background:#7c5cff;border-radius:2px 2px 0 0}.days i.z{background:#e3e8ef;height:2px!important}
.dx{display:flex;justify-content:space-between;font-size:10px;color:#5b6b82}.rpdot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.hb{display:grid;grid-template-columns:150px 1fr 110px;gap:4px 8px;align-items:center}.hb .t{background:#edf1f6;height:9px;border-radius:9px;overflow:hidden}.hb .b{height:100%;border-radius:9px}.nw{white-space:nowrap}.note{color:#5b6b82}
table{width:100%;border-collapse:collapse;font-size:11.5px}th{text-align:left;color:#5b6b82;font-weight:600;border-bottom:1.5px solid #cfd8e3;padding:4px 6px}td{border-bottom:1px solid #e6ebf1;padding:4px 6px;vertical-align:top}
tr.z td{color:#9aa5b5}.bad{color:#d93b3b;font-weight:700}.ft{margin-top:18px;font-size:10px;color:#5b6b82;border-top:1px solid #e6ebf1;padding-top:6px}.nb{page-break-inside:avoid}</style>`;
  const head = (title, sub) => `<div class="hd"><div><div class="br">CEFR<span>prep</span></div><h1>${title}</h1><div class="mut">${sub}</div></div><div class="mut" style="text-align:right">${T('Made', 'Tayyorlandi')}: ${new Date().toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })}<br>${T('For the teacher only', 'Faqat ustoz uchun')}</div></div>`;
  function studentDoc(R, p) {
    const A = R.act || {}, H = (R.work || {}).hw, P = R.prev || {}, tot = +A.mins || 0, [mo, le] = mostLeast(H);
    const out = [], d = new Date(p.from); let max = 1;
    for (let i = 0; i < p.days; i++) { const k = iso(d), v = A.day && A.day[k] ? +A.day[k][0] : 0; out.push(v); max = Math.max(max, v); d.setDate(d.getDate() + 1) }
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(R.name)} · ${pLabel(p)}</title>${PCSS}</head><body>
      ${head(`${esc(R.name)} · uyga vazifa hisoboti`, `${pLabel(p)} (${p.days} kun)${R.group ? ' · ' + esc(R.group.name) : ''}${R.phone ? ' · ' + esc(R.phone) : ''}`)}
      <div class="kp"><div><small>Vazifalar bajarilgan</small><b>${hwP(R.work) == null ? '—' : hwP(R.work) + '%'}</b><small>${H && +H.given ? `${+H.td}/${+H.tt} vazifa · ${+H.done}/${+H.given} dars toʻliq` : 'vazifa berilmagan'}</small></div>
        <div><small>Kirishlar</small><b>${+A.sessions || 0}</b><small>${+A.days || 0} kun</small> ${delta(A.sessions, P.sessions)}</div>
        <div><small>Jami vaqt</small><b>${hm(tot)}</b>${delta(tot, P.mins)}</div>
        <div><small>Eng koʻp / eng kam</small><b style="font-size:15px">${mo ? esc(mo[1]) + ' ' + mo[4] + '%' : '—'}</b><small>${le && le[0] !== mo[0] ? 'eng kam: ' + esc(le[1]) + ' ' + le[4] + '%' : ''}</small></div></div>
      <div class="sum">${summary(R, p)}</div>
      ${tkRows(H).length ? `<div class="nb"><h2>Vazifalar: eng koʻp → eng kam bajarilgan</h2>${pbars(tkRows(H), true)}</div>` : ''}
      ${H && (H.ls || []).length ? `<h2>Darslar</h2><table><tr><th>Dars</th><th>Berilgan</th><th>Bajarildi</th><th>Vazifalar</th></tr>${lsRows(H, true)}</table>` : ''}
      <div class="nb"><h2>Kunlik vaqt</h2><div class="days">${out.map(v => `<i class="${v ? '' : 'z'}" style="height:${v ? Math.max(4, v / max * 100) : 0}%"></i>`).join('')}</div><div class="dx"><span>${dLabel(p.f)}</span><span>eng koʻp: ${hm(max)}</span><span>${dLabel(p.t)}</span></div></div>
      <div class="ft">Vazifa % = shu davrda berilgan barcha vazifalardan topshirilganlari. Vaqt CEFRprep sahifa tashriflaridan taxminan hisoblangan. ▲▼ — oldingi ${p.days} kunga nisbatan.</div></body></html>`;
  }
  function groupDoc(G, name, p, tot, nAct, GH) {
    const M = (G.members || []).slice().sort((a, b) => (hwP(b.work) ?? -1) - (hwP(a.work) ?? -1));
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)} · ${pLabel(p)}</title>${PCSS}</head><body>
      ${head(`${esc(name)} · uyga vazifa hisoboti`, `${pLabel(p)} (${p.days} kun) · ${M.length} oʻquvchi · ${+G.lessons} dars`)}
      <div class="kp"><div><small>Vazifalar bajarilgan</small><b>${GH.tt ? pct(GH.td, GH.tt) + '%' : '—'}</b></div><div><small>Faol oʻquvchilar</small><b>${nAct} / ${M.length}</b></div><div><small>Jami vaqt</small><b>${hm(tot)}</b></div><div><small>Bir oʻquvchiga</small><b>${hm(M.length ? tot / M.length : 0)}</b></div></div>
      ${tkRows(GH).length ? `<div class="nb"><h2>Vazifalar: eng koʻp → eng kam bajarilgan</h2>${pbars(tkRows(GH), true)}</div>` : ''}
      <h2>Oʻquvchilar</h2><table><tr><th>#</th><th>Oʻquvchi</th><th>Vazifa</th><th>Dars toʻliq</th><th>Kirish</th><th>Vaqt</th><th>Eng koʻp</th><th>Eng kam</th><th>Oxirgi kirish</th></tr>
      ${M.map((m, i) => { const A = m.act, H = m.work.hw, [mo, le] = mostLeast(H), hp = hwP(m.work); return `<tr class="${+A.days ? '' : 'z'}"><td>${i + 1}</td><td><b>${esc(m.name)}</b></td><td class="${hp != null && hp < 50 ? 'bad' : ''}">${hp == null ? '—' : hp + '%'}</td><td>${H && +H.given ? `${+H.done}/${+H.given}` : '—'}</td><td>${+A.sessions || 0}</td><td>${hm(A.mins)}</td><td>${mo ? esc(mo[1]) : '—'}</td><td>${le && le[0] !== mo[0] ? esc(le[1]) : '—'}</td><td>${m.seen ? new Date(m.seen).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '—'}</td></tr>` }).join('')}</table>
      <div class="ft">Vazifa % = shu davrda berilgan barcha vazifalardan topshirilganlari. Vaqt sahifa tashriflaridan taxminan hisoblangan. Kulrang qatorlar: shu davrda platformaga kirmagan.</div></body></html>`;
  }
  function printIt(html) {
    const doc = window.wmHTML ? wmHTML(html) : html;
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(doc); f.contentDocument.close(); window.__lastReport = html;
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print() } catch (e) { const w = window.open('', '_blank'); if (w) { w.document.write(doc); w.document.close() } } setTimeout(() => f.remove(), 60000) }, 500);
  }
})();
