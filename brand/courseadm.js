/* CEFRprep online course, the admin's page (view 'courseadm', opened from Statistika -> Kontent). Server: tools/course_1229.sql (a_course, a_course_set).
   id: nothing = homework to check and students · 'l' = the 24 lessons · 'l5' = lesson 5 (edit, see it with a student's eyes) · a student's uuid = their attendance and deadlines.
   Loaded on first use. Uses the main script's globals at call time and courseLessonHTML / courseChips of brand/course.js. */
(function () {
  const A = () => document.getElementById('app'), $ = s => A().querySelector(s), I = n => window.LI ? LI(n) : '';
  const cv = () => { try { return __curView() } catch (e) { return '' } };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const set = d => rpc('a_course_set', { pw: tpw(), p_d: d });
  const today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
  const DN = () => LANG() === 'en' ? ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'] : ['1-kun', '2-kun', '3-kun', '4-kun', '5-kun', '6-kun', '7-kun'];
  const act = (b, d, ok) => { b.disabled = true; return set(d).then(() => ok ? ok() : go('courseadm')).catch(e => { b.disabled = false; alertBox(/bad link/.test(e.message) ? T('A video link must start with https://', 'Video havolasi https:// bilan boshlanishi kerak.') : /already used/.test(e.message) ? T('Students have already done this lesson: the number of exercises cannot change.', 'Oʻquvchilar bu darsni ishlab boʻlgan: mashqlar sonini oʻzgartirib boʻlmaydi.') : /already a member/.test(e.message) ? T('This student is already in the course. Change the start date on their own page.', 'Bu oʻquvchi kursda bor. Boshlash sanasini uning oʻz sahifasida oʻzgartiring.') : /changed/.test(e.message) ? T('The student has sent a new version. Open the page again.', 'Oʻquvchi yangi variant yubordi. Sahifani qayta oching.') : errT(e)) }) };
  const tab = (id, t, on) => `<button type="button" class="sm${on ? ' pri' : ''}" data-go="courseadm"${id ? ` data-id="${id}"` : ''}>${t}</button>`;
  const top = (D, on) => `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><h1 style="margin:0">Online course</h1><button type="button" class="sm" data-go="stats">← ${T('Statistics', 'Statistika')}</button></div>
    <p class="note">${T('Server', 'Server')}: <b>${D.cfg.on ? T('on', 'yoqilgan') : T('off', 'oʻchiq')}</b>${window.COURSE_SOON ? ' · ' + T('students see "Coming soon"', 'oʻquvchilar «Tez orada» yozuvini koʻradi') : ''}</p><div class="row" style="gap:8px;margin:0 0 14px">${tab('', T('Homework and students', 'Vazifa va oʻquvchilar'), on === 0)}${tab('l', T('Lessons', 'Darslar'), on === 1)}</div>`;

  function main(D) {
    const S = {}; (D.lessons || []).forEach(l => S[l.n] = l);
    const pct = (R, k) => { const p = R.filter(r => r[k] !== 'wait'); return p.length ? Math.round(p.filter(r => r[k] !== 'no').length / p.length * 100) + '%' : '—' };
    A().innerHTML = `<div class="cadm">${top(D, 0)}
      <div class="card"><h2>${T('To check', 'Tekshirish kerak')} (${D.work.length})</h2>${D.work.map((w, i) => `<form class="cawk" data-w="${i}"><b>${esc(w.name)}</b> <span class="note">${+w.n}. ${esc((S[w.n] || {}).title || '')}${w.ex_n ? ` · ${T('exercises', 'mashq')} ${+w.ex_ok}/${+w.ex_n}` : ''}${w.late ? ' · ' + T('sent after the deadline', 'muddatdan keyin yuborilgan') : ''}</span>${w.hw && w.hw.t ? `<p class="cotx">${esc(w.hw.t)}</p>` : ''}
        <div class="row cofl">${((w.hw && w.hw.f) || []).map((f, j) => `<button type="button" class="sm" data-f="${j}">${I(/\.(webm|ogg|m4a|mp3|wav)$/.test(f) ? 'headphones' : 'paperclip')} ${T('File', 'Fayl')} ${j + 1}</button>`).join('')}</div><div class="cafile"></div>
        <div class="row cofl"><select name="m" required aria-label="${T('Mark', 'Baho')}"><option value="">${T('Mark', 'Baho')}</option>${[5, 4, 3, 2, 1, 0].map(x => `<option value="${x}">${x} / 5</option>`).join('')}</select><input name="t" maxlength="2000" placeholder="${T('Comment for the student', 'Oʻquvchiga izoh')}" aria-label="${T('Comment', 'Izoh')}"><button class="pri sm">${T('Checked', 'Tekshirildi')}</button></div></form>`).join('') || `<p class="note">${T('Nothing to check now.', 'Hozircha tekshiriladigan vazifa yoʻq.')}</p>`}</div>
      <div class="card"><h2>${T('Students', 'Oʻquvchilar')} (${D.members.length})</h2>${D.members.map(m => `<button type="button" class="carow" data-go="courseadm" data-id="${esc(m.sid)}"><b>${esc(m.name)}</b><span>${m.active ? '' : T('paused', 'toʻxtatilgan') + ' · '}${T('lessons', 'dars')} ${pct(m.rows, 'seen')} · ${T('homework', 'vazifa')} ${pct(m.rows, 'hw')}</span></button>`).join('')}
        <form id="caS" class="row cofl"><input name="q" placeholder="${T('Name or phone of a student', 'Oʻquvchi ismi yoki telefoni')}" aria-label="${T('Find a student', 'Oʻquvchini topish')}"><label class="note">${T('Starts on', 'Boshlaydi')} <input name="d" type="date" value="${today()}"></label><button class="sm">${T('Find', 'Topish')}</button></form><div id="caR"></div></div>
      <div class="card"><h2>${T('Schedule and switch', 'Jadval va kalit')}</h2><p class="note">${T('Lesson days, counted from the student\'s first day:', 'Dars kunlari, oʻquvchining birinchi kunidan sanaladi:')}</p><form id="caC"><div class="row cofl">${DN().map((d, i) => `<label class="cack"><input type="checkbox" value="${i}"${D.cfg.off.includes(i) ? ' checked' : ''}> ${d}</label>`).join('')}</div>
        <div class="row cofl"><label class="note">${T('Days for the homework', 'Vazifaga necha kun')} <input name="due" type="number" min="0" max="30" value="${+D.cfg.due_days}" style="width:90px"></label><button class="sm">${T('Save', 'Saqlash')}</button></div></form>
        <p class="note">${T('A change moves the dates of every student.', 'Oʻzgartirsangiz, hamma oʻquvchining sanalari suriladi.')}</p><button type="button" class="sm" id="caO">${D.cfg.on ? T('Switch the course off', 'Kursni oʻchirish') : T('Switch the course on', 'Kursni yoqish')}</button></div></div>`;
    A().querySelectorAll('.cawk').forEach(f => {
      const w = D.work[+f.dataset.w]; f.onsubmit = e => { e.preventDefault(); act(f.querySelector('.pri'), { mark: { sid: w.sid, n: w.n, at: w.hw_at, mark: +f.m.value, note: f.t.value } }) };
      f.onclick = async e => {
        const b = e.target.closest('[data-f]'); if (!b) return; const p = w.hw.f[+b.dataset.f], au = /\.(webm|ogg|m4a|mp3|wav)$/.test(p), c = CLOUD(), box = f.querySelector('.cafile'); b.disabled = true;
        try { const r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/group-bot', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify({ [au ? 'au' : 'fl']: { pw: tpw(), path: p } }) }), u = (await r.json()).url; if (!/^https:\/\//.test(u || '')) throw 0; box.innerHTML = au ? `<audio controls src="${esc(u)}"></audio>` : /\.(jpg|png|webp)$/.test(p) ? `<img alt="" src="${esc(u)}">` : `<a href="${esc(u)}" target="_blank" rel="noopener">${T('Open the file', 'Faylni ochish')}</a>` } catch (x) { alertBox(T('The file did not open.', 'Fayl ochilmadi.')) } b.disabled = false;
      };
    });
    $('#caS').onsubmit = async e => { e.preventDefault(); const f = e.target, q = f.q.value.trim(); if (q.length < 2) return f.q.focus(); try { const L = await rpc('a_rep_find', { pw: tpw(), q }); $('#caR').innerHTML = L.map(x => `<div class="carow"><b>${esc(x.name)}</b><span>${esc(x.phone || '')}</span><button type="button" class="sm" data-add="${esc(x.id)}">${T('Add to the course', 'Kursga qoʻshish')}</button></div>`).join('') || `<p class="note">${T('Nobody found.', 'Topilmadi.')}</p>` } catch (x) { alertBox(errT(x)) } };
    $('#caR').onclick = e => { const b = e.target.closest('[data-add]'), d = $('#caS').d.value; if (b && d) act(b, { add: { sid: b.dataset.add, start: d } }) };
    $('#caC').onsubmit = e => { e.preventDefault(); const off = [...e.target.querySelectorAll('[type=checkbox]:checked')].map(x => +x.value); if (!off.length) return alertBox(T('Choose at least one day.', 'Kamida bitta kun tanlang.')); act(e.target.querySelector('button'), { off, due_days: Math.max(0, Math.min(30, Math.round(+e.target.due.value) || 0)) }) };
    $('#caO').onclick = e => act(e.currentTarget, { on: !D.cfg.on });
  }

  function lessons(D) {
    A().innerHTML = `<div class="cadm">${top(D, 1)}<div class="card">${D.lessons.map(l => `<button type="button" class="carow" data-go="courseadm" data-id="l${+l.n}"><b>${+l.n}. ${esc(l.title)}</b><span>${esc(l.skill)} · ${esc(l.part)} · ${l.d.video ? T('video ✓', 'video ✓') : T('no video', 'video yoʻq')} · ${l.ready ? T('open', 'ochiq') : T('coming soon', 'tez orada')}</span></button>`).join('') || `<p class="note">${T('The syllabus is not in the database yet.', 'Syllabus hali bazaga kiritilmagan.')}</p>`}</div></div>`;
  }

  function edit(D, n) {
    const l = D.lessons.find(x => x.n === n); if (!l) return go('courseadm', 'l'); const d = l.d || {}, F = (k, t, v, x) => `<label>${t}<input name="${k}" value="${esc(v || '')}" ${x || ''}></label>`, B = (k, t, v, r) => `<label>${t}<textarea name="${k}" rows="${r}">${esc(v || '')}</textarea></label>`;
    /* exercises as text: a line "1+ question", then options "A) …" (right one with *), or "= answer / answer", then "! why" */
    const exT = (d.ex || []).map(e => [e.q, ...(e.o ? e.o.map((o, i) => (String.fromCharCode(65 + i) === e.a ? '*' : '') + String.fromCharCode(65 + i) + ') ' + o) : ['= ' + [].concat(e.a).join(' / ')]), ...(e.w ? ['! ' + e.w] : [])].join('\n')).join('\n\n');
    A().innerHTML = `<div class="cadm">${top(D, 1)}<form class="card cafm" id="caL"><h2>${n}. ${T('lesson', 'dars')}</h2>${F('title', T('Title', 'Nomi'), l.title, 'maxlength="120" required')}
      <label>${T('Skill', 'Skill')}<select name="skill">${COURSE_SKILLS.map(s => `<option value="${s[0]}"${s[0] === l.skill ? ' selected' : ''}>${s[1]}</option>`).join('')}</select></label>${F('part', 'Part', l.part, 'maxlength="40"')}${F('level', T('Level', 'Daraja'), l.level, 'maxlength="20"')}
      ${F('video', T('Recorded lesson (YouTube or .mp4 link)', 'Yozilgan dars (YouTube yoki .mp4 havola)'), d.video, 'type="url" placeholder="https://"')}${F('word', T('Code word said in the lesson (attendance)', 'Darsda aytiladigan kod soʻz (davomat uchun)'), d.word, 'maxlength="60"')}${F('expl', T('Video explanation link', 'Video tushuntirish havolasi'), d.expl, 'type="url" placeholder="https://"')}
      ${B('mat', T('Materials: one a line, name | link', 'Materiallar: har qatorda bittadan, nomi | havola'), (d.mat || []).map(m => m.t + ' | ' + m.u).join('\n'), 3)}
      ${B('ex', T('Exercises: question, then A) B) C) with * before the right one, or = answer; ! why. An empty line between questions.', 'Mashqlar: savol, keyin A) B) C) variantlar (toʻgʻrisi oldida *), yoki = javob; ! izoh. Savollar orasida boʻsh qator.'), exT, 10)}
      ${B('hw', T('Homework', 'Uyga vazifa'), d.hw, 5)}<label class="cack"><input type="checkbox" name="ready"${l.ready ? ' checked' : ''}> ${T('Ready: members can open it on its day', 'Tayyor: kurs oʻquvchilari kuni kelganda ochadi')}</label>
      <div class="row cofl"><button class="pri">${T('Save', 'Saqlash')}</button><button type="button" id="caP">${I('eye')} ${T('See it as a student', 'Oʻquvchi koʻzi bilan')}</button></div></form><div id="caV"></div></div>`;
    const f = $('#caL');
    const read = () => {
      const bad = m => { alertBox(m); return null }, v = k => f[k].value.trim(), mat = [], ex = [];
      for (const s of v('mat').split('\n').map(x => x.trim()).filter(Boolean)) { const i = s.lastIndexOf('|'), u = s.slice(i + 1).trim(); if (i < 1 || !/^https:\/\/\S+$/.test(u)) return bad(T('Materials: write "name | https://…" on each line.', 'Materiallar: har qatorda «nomi | https://…» boʻlsin.')); mat.push({ t: s.slice(0, i).trim(), u }) }
      const blocks = v('ex').split(/\n\s*\n/).filter(x => x.trim());
      for (const [i, bl] of blocks.entries()) {
        const e = { q: '' }, o = [], q = [];
        for (const s of bl.split('\n').map(x => x.trim()).filter(Boolean)) { const m = s.match(/^(\*?)\s*([A-H])\)\s*(.+)$/); if (m) { if (m[1]) e.a = String.fromCharCode(65 + o.length); o.push(m[3]) } else if (s[0] === '=') e.a = s.slice(1).split('/').map(x => x.trim()).filter(Boolean); else if (s[0] === '!') e.w = s.slice(1).trim(); else q.push(s) }
        e.q = q.join(' '); if (o.length) e.o = o; if (!e.q || !e.a || !e.a.length || (o.length ? o.length < 2 || typeof e.a !== 'string' : false)) return bad(T(`Exercise ${i + 1}: the question or the right answer is missing.`, `${i + 1}-mashq: savol yoki toʻgʻri javob yoʻq.`)); ex.push(e);
      }
      const dd = Object.assign({}, d, { video: v('video'), word: v('word'), expl: v('expl'), hw: f.hw.value.trim(), mat, ex });
      if (f.ready.checked && !dd.video) return bad(T('Add the lesson video before you mark it ready.', 'Tayyor deb belgilashdan oldin dars videosini qoʻshing.'));
      return { n, title: v('title'), skill: f.skill.value, part: v('part'), level: v('level'), ready: f.ready.checked, d: dd };
    };
    f.onsubmit = e => { e.preventDefault(); const x = read(); if (x) act(f.querySelector('.pri'), { lesson: x }, () => { alertBox(T('Saved.', 'Saqlandi.')); go('courseadm', 'l') }) };
    $('#caP').onclick = () => { const x = read(); if (!x) return; const box = $('#caV'); box.innerHTML = `<p class="note">${T('Preview: every step is open, nothing is saved.', 'Koʻrib chiqish: hamma qadam ochiq, hech narsa saqlanmaydi.')}</p><div inert>${courseLessonHTML(Object.assign({}, x.d, { n, title: x.title, skill: x.skill, part: x.part, level: x.level, seen: true, exn: x.d.ex.length, exdone: true, ok: 0, mine: [], hwopen: true }), true)}</div>`; box.scrollIntoView() };
  }

  function student(D, sid) {
    const m = D.members.find(x => x.sid === sid); if (!m) return go('courseadm'); const dd = u => new Date(new Date(u) - 6e4 + 5 * 36e5).toISOString().slice(0, 10);
    A().innerHTML = `<div class="cadm">${top(D, 0)}<div class="card"><h2>${esc(m.name)}</h2><p><label class="note">${T('Started on (moves every date)', 'Boshlagan kuni (oʻzgarsa, hamma sana suriladi)')} <input type="date" id="caD" value="${esc(m.start)}"></label></p><button type="button" class="sm" id="caZ">${m.active ? T('Pause', 'Toʻxtatish') : T('Open again', 'Qayta ochish')}</button></div>
      <div class="card">${m.rows.map(l => `<div class="carow"><b>${+l.n}. ${esc(l.title)}</b><span class="chs">${courseChips(l)}${l.ex ? `<span class="coch">${T('Exercises', 'Mashq')}: ${+l.ex[0]}/${+l.ex[1]}</span>` : ''}${l.locked ? `<button type="button" class="sm" data-r="${+l.n}">${T('Code word: allow new tries', 'Kod soʻz: qayta urinishga ruxsat')}</button>` : ''}</span><label class="note">${T('Deadline', 'Muddat')} <input type="date" data-n="${+l.n}" value="${dd(l.due)}"></label></div>`).join('')}</div></div>`;
    $('#caZ').onclick = e => act(e.currentTarget, { pause: { sid, active: !m.active } });
    $('#caD').onchange = e => e.target.value && act(e.target, { add: { sid, start: e.target.value, move: true } }, () => go('courseadm', sid));
    A().querySelectorAll('[data-r]').forEach(b => b.onclick = () => act(b, { reset: { sid, n: +b.dataset.r } }, () => go('courseadm', sid)));
    A().querySelectorAll('[data-n]').forEach(i => i.onchange = () => i.value && act(i, { due: { sid, n: +i.dataset.n, until: i.value } }, () => { i.disabled = false; alertBox(T('The deadline is changed.', 'Muddat oʻzgardi.')) }));
  }

  RV.courseadm = async function (id) {
    if (!isT() || !isAdm()) return go('teacher');
    id = String(id || ''); A().innerHTML = `<div class="cadm">${skel(4)}</div>`; const box = A().firstElementChild; let D;
    try { await loadMod('course'); D = await rpc('a_course', { pw: tpw() }) } catch (e) { if (cv() !== 'courseadm' || !A().contains(box)) return; A().innerHTML = `<div class="card cadm"><h1>Online course</h1><p>${noFn(e) ? T('The server part is not installed yet: run tools/pending_all.sql. Students see "Coming soon".', 'Server qismi hali oʻrnatilmagan: pending_all.sql ni ishga tushiring. Oʻquvchilar «Tez orada» yozuvini koʻradi.') : esc(errT(e))}</p><button type="button" data-go="stats">← ${T('Statistics', 'Statistika')}</button></div>`; return }
    if (cv() !== 'courseadm' || !A().contains(box)) return;
    if (id === 'l') lessons(D); else if (/^l\d+$/.test(id)) edit(D, +id.slice(1)); else if (id) student(D, id); else main(D);
  };
  const css = document.createElement('style'); css.textContent = `.cadm{max-width:980px;margin:0 auto}.cadm>.card{margin-bottom:14px}.cadm h2{margin:0 0 10px;font-size:19px}html body .cadm .carow{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;width:100%;padding:12px 4px;border:0;border-top:1px solid var(--line);border-radius:0;background:none;box-shadow:none;color:var(--ink);text-align:left;white-space:normal;margin:0;min-height:48px;height:auto;font-weight:500}.cadm .carow b{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}.cadm .carow>span{color:var(--mut);font-size:14px}.cawk{border-top:1px solid var(--line);padding:14px 0;margin:0}.cafile img{max-width:100%;border-radius:12px}.cafile audio{width:100%}
.cafm{display:grid;gap:12px}.cafm label:not(.cack){display:grid;gap:5px;font-size:14.5px;font-weight:600}.cafm input:not([type=checkbox]),.cafm textarea,.cafm select{width:100%;box-sizing:border-box;margin:0}.cack{white-space:nowrap;display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:15px}.cack input{width:20px;height:20px;margin:0}`; document.head.appendChild(css);
})();
