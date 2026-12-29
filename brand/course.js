/* CEFRprep online course (2026-12-29, Islamov: "add the section, mark it Tez orada, the videos come later").
   View 'course' (id = nothing: the course, a skill name: its parts, a number 1-24: one lesson of a member). Loaded on the first visit (lazy map in index.html).
   window.COURSE_SOON (hub/hub.js) = 1: everybody sees the "coming soon" pages, no request is made.
   To open it: tools/pending_all.sql is run, the admin fills the lessons and adds students (view 'courseadm', brand/courseadm.js) and switches the course on; then COURSE_SOON = 0.
   The server (tools/course_1229.sql) keeps the order watch -> exercises -> explanation -> homework, the deadlines and the attendance; this file only shows them.
   window.courseLessonHTML(d, preview) draws a lesson; the admin page uses it to show a lesson with a student's eyes. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = n => window.LI ? LI(n) : '', A = () => document.getElementById('app'), $ = i => document.getElementById(i);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const TZ = { timeZone: 'Asia/Tashkent' };
  const day = d => new Date(d).toLocaleDateString('ru-RU', Object.assign({ day: '2-digit', month: '2-digit' }, TZ));
  const dueT = d => day(new Date(d) - 6e4) + ', 23:59';                      /* the server keeps the first late moment: 00:00 of the next day */
  const link = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '';
  /* colours and icons of the skills are the ones of the Multilevel menu */
  const SK = {
    listening: ['Listening', 'headphones', '#14a39a', () => [['Part 1', T('Choose the right reply', 'Mos javobni tanlash')], ['Part 2', T('Fill in the notes', 'Eslatmani toʻldirish')], ['Part 3', T('Match the speakers', 'Soʻzlovchilarni moslash')], ['Part 4', T('Label the map', 'Xarita')], ['Part 5', T('Three extracts', 'Uchta suhbat')], ['Part 6', T('Lecture notes', 'Maʼruza')]]],
    reading: ['Reading', 'book-open', '#2f6fd6', () => [['Part 1', T('One word in each gap', 'Boʻshliqqa bitta soʻz')], ['Part 2', T('Match people and adverts', 'Odam va eʼlonni moslash')], ['Part 3', T('Choose the headings', 'Sarlavha tanlash')], ['Part 4', T('Choice and True / False / Not Given', 'Test va True / False / Not Given')], ['Part 5', T('Academic text and summary', 'Ilmiy matn va summary')]]],
    writing: ['Writing', 'pen-line', '#e0702e', () => [['Task 1.1', T('Letter to a friend', 'Doʻstga xat')], ['Task 1.2', T('Formal letter', 'Rasmiy xat')], ['Part 2', T('Essay', 'Esse')]]],
    speaking: ['Speaking', 'mic', '#9b4fc4', () => [['Part 1.1', T('Personal questions', 'Shaxsiy savollar')], ['Part 1.2', T('Compare two pictures', 'Ikki rasmni solishtirish')], ['Part 2', T('Two-minute talk', 'Ikki daqiqalik nutq')], ['Part 3', T('For and against', 'Yoqlab va qarshi')]]],
    mock: ['Mock', 'clipboard-check', '#1b3a60', () => []]
  };
  window.COURSE_SKILLS = Object.keys(SK).map(k => [k, SK[k][0]]);
  const back = (v, id, t) => `<button type="button" data-go="${v}"${id ? ` data-id="${id}"` : ''}>← ${t}</button>`;
  const soonTag = () => `<span class="cotag">${T('Coming soon', 'Tez orada')}</span>`;
  const tile = k => `<span class="coic" style="--c:${SK[k][2]}">${I(SK[k][1])}</span>`;

  /* ---------- coming soon ---------- */
  function soon(id) {
    if (window.prepEv) try { prepEv('course_soon') } catch (e) { }
    const k = ['listening', 'reading', 'writing', 'speaking'].includes(id) ? id : '';
    if (k) {
      A().innerHTML = `<div class="cow1">${back('course', '', 'Online course')}<div class="card cohead">${tile(k)}<div><h1>${SK[k][0]}</h1><p>${T('Every part of the exam gets its own lesson, homework and materials.', 'Imtihonning har bir partiga alohida dars, uyga vazifa va material.')}</p></div>${soonTag()}</div>
        <ul class="coparts">${SK[k][3]().map(p => `<li><b>${p[0]}</b><span>${p[1]}</span>${I('lock')}</li>`).join('')}</ul>
        <div class="card"><h2>${T('Practise this skill now', 'Hozir mashq qilish')}</h2><p>${T(`The lessons are being prepared. ${SK[k][0]} tests are already open.`, `Darslar tayyorlanmoqda. ${SK[k][0]} testlari esa hozir ochiq.`)}</p><button type="button" class="pri big" data-go="${k === 'speaking' ? 'learn' : k}">${T(`Open ${SK[k][0]}`, `${SK[k][0]} boʻlimini ochish`)}</button></div></div>`;
      return;
    }
    const STEP = [['circle-play', T('Recorded lesson', 'Yozib olingan dars'), T('Watch it when you have time.', 'Vaqtingiz boʻlganda koʻrasiz.')], ['list-checks', T('Exercises', 'Mashqlar'), T('On the part you have just learned.', 'Hozirgina oʻrgangan partingiz boʻyicha.')], ['clapperboard', T('Video explanation', 'Video tushuntirish'), T('Why each answer is right.', 'Har bir javob nega toʻgʻriligi.')], ['notebook-pen', T('Homework with a deadline', 'Muddatli uyga vazifa'), T('The teacher checks it and writes a comment.', 'Ustoz tekshirib, izoh yozadi.')], ['calendar-days', T('Attendance', 'Davomat'), T('Lessons and homework are both marked.', 'Dars ham, vazifa ham belgilab boriladi.')]];
    A().innerHTML = `<div class="cow1">${back('home', '', T('Home', 'Bosh sahifa'))}<div class="card cohead"><span class="coic" style="--c:#2a4f86">${I('graduation-cap')}</span><div><h1>Online course</h1><p>${T('24 recorded lessons, from the basics to C1 tasks.', '24 ta yozib olingan dars: boshlangʻich bilimdan C1 topshiriqlarigacha.')}</p></div>${soonTag()}</div>
      <div class="cogrid">${['listening', 'reading', 'writing', 'speaking'].map(s => `<button type="button" class="cosk" data-go="course" data-id="${s}">${tile(s)}<b>${SK[s][0]}</b><span>${T(`${SK[s][3]().length} parts`, `${SK[s][3]().length} ta part`)}</span><em>${T('Coming soon', 'Tez orada')}</em></button>`).join('')}</div>
      <div class="card"><h2>${T('What a lesson has', 'Bitta darsda nima boʻladi')}</h2><ol class="costeps">${STEP.map(s => `<li>${I(s[0])}<div><b>${s[1]}</b><span>${s[2]}</span></div></li>`).join('')}</ol></div></div>`;
  }

  /* ---------- a member: the 24 lessons ---------- */
  const ATT = () => ({ ok: [T('Attended', 'Keldi'), 'g'], late: [T('Late', 'Kechikdi'), 'a'], no: [T('Missed', 'Kelmadi'), 'r'], wait: ['', ''] });
  const HWT = () => ({ ok: [T('Handed in', 'Topshirdi'), 'g'], late: [T('Handed in late', 'Kech topshirdi'), 'a'], no: [T('Not handed in', 'Topshirmadi'), 'r'], wait: ['', ''] });
  const chip = (x, pre) => x[0] ? `<span class="coch ${x[1]}">${pre}: ${x[0]}</span>` : '';
  window.courseChips = l => chip(ATT()[l.seen], T('Lesson', 'Dars')) + chip(HWT()[l.hw], T('Homework', 'Vazifa')) + (l.checked && l.mark != null ? `<span class="coch g">${T('Mark', 'Baho')}: ${+l.mark}/5</span>` : '');
  function list(r) {
    const L = r.lessons || [], past = L.filter(l => l.seen !== 'wait'), hp = L.filter(l => l.hw !== 'wait'), pc = (a) => a.length ? Math.round(a.filter(x => x).length / a.length * 100) + '%' : '—';
    const next = L.find(l => l.open && (l.seen === 'wait' || l.seen === 'no' || l.hw === 'wait' || l.hw === 'no'));
    A().innerHTML = `<div class="cow1">${back('home', '', T('Home', 'Bosh sahifa'))}<h1>Online course</h1>
      <div class="cokpi"><div class="card"><small>${T('Lesson attendance', 'Darsga davomat')}</small><b>${pc(past.map(l => l.seen !== 'no'))}</b></div><div class="card"><small>${T('Homework handed in', 'Topshirilgan vazifa')}</small><b>${pc(hp.map(l => l.hw !== 'no'))}</b></div><div class="card"><small>${T('Lessons done', 'Tugagan darslar')}</small><b>${L.filter(l => l.hw === 'ok' || l.hw === 'late').length} / ${L.length}</b></div></div>
      ${next ? `<button type="button" class="pri big conext" data-go="course" data-id="${+next.n}">${T(`Go on: lesson ${+next.n}`, `Davom etish: ${+next.n}-dars`)}</button>` : ''}
      <div class="colist">${L.map(l => `<button type="button" class="cols${l.open ? '' : ' off'}" ${l.open ? `data-go="course" data-id="${+l.n}"` : 'disabled'}>${SK[l.skill] ? tile(l.skill) : ''}<span class="m"><b>${+l.n}. ${esc(l.title)}</b><small>${esc((SK[l.skill] || [''])[0])} · ${esc(l.part)}${l.level ? ' · ' + esc(l.level) : ''}</small><span class="chs">${courseChips(l)}</span></span><span class="r">${!l.ready ? T('Coming soon', 'Tez orada') : l.open ? T('until', 'muddat') + '<br>' + dueT(l.due) : I('lock') + ' ' + day(l.open_at)}</span></button>`).join('')}</div></div>`;
  }

  /* ---------- one lesson ---------- */
  function video(u) {
    u = link(u); if (!u) return `<p class="note">${T('The video will be added soon.', 'Video tez orada qoʻshiladi.')}</p>`;
    const y = u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (y) return `<div class="covid"><iframe src="https://www.youtube-nocookie.com/embed/${y[1]}?rel=0" title="${T('Video lesson', 'Video dars')}" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    if (/\.(mp4|webm|m4v)(\?|$)/i.test(u)) return `<div class="covid"><video src="${esc(u)}" controls playsinline preload="metadata" controlslist="nodownload"></video></div>`;
    return `<a class="btn pri" href="${esc(u)}" target="_blank" rel="noopener">${I('play')} ${T('Watch the video', 'Videoni ochish')}</a>`;
  }
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[’ʻʼ`]/g, "'").replace(/[\s.,!?;:"]+/g, ' ').trim();
  function exHTML(d, dr) {
    return (d.ex || []).map((e, i) => {
      const mine = d.exdone ? (d.mine || [])[i] : (dr || [])[i], keys = [].concat(e.a == null ? [] : e.a), good = d.exdone && keys.some(k => norm(k) === norm(mine) && norm(k));
      const body = Array.isArray(e.o) ? e.o.map((o, j) => { const c = String.fromCharCode(65 + j), on = norm(mine) === norm(c); return `<label class="coop${d.exdone && keys.some(k => norm(k) === norm(c)) ? ' ok' : d.exdone && on ? ' bad' : ''}"><input type="radio" name="coq${i}" value="${c}"${on ? ' checked' : ''}${d.exdone ? ' disabled' : ''}><b>${c}</b><span>${esc(o)}</span></label>` }).join('') : `<input type="text" class="coin" name="coq${i}" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(mine || '')}"${d.exdone ? ' disabled' : ''} aria-label="${T('Answer', 'Javob')} ${i + 1}">`;
      return `<fieldset class="coex"><legend>${i + 1}. ${esc(e.q)}</legend>${body}${d.exdone ? `<p class="coans ${good ? 'ok' : 'bad'}">${good ? T('Correct', 'Toʻgʻri') : T('Correct answer', 'Toʻgʻri javob') + ': ' + esc(keys.join(' / '))}${e.w ? '. ' + esc(e.w) : ''}</p>` : ''}</fieldset>`;
    }).join('');
  }
  window.courseLessonHTML = function (d, pv, dr) {
    dr = dr || {}; const st = (n, t, on, done, h) => `<section class="card cost${on ? '' : ' off'}"><h2><i>${done ? '✓' : n}</i>${t}</h2>${on ? h : `<p class="note">${I('lock')} ${T('Opens after the step above.', 'Yuqoridagi qadamdan keyin ochiladi.')}</p>`}</section>`;
    const mat = (d.mat || []).filter(m => m && link(m.u)), sent = d.sent, fl = dr.f || [];
    const hw = `<p class="cotx">${esc(d.hw || T('The homework will be added soon.', 'Vazifa tez orada qoʻshiladi.'))}</p>${d.due ? `<p class="note">${T('Deadline', 'Muddat')}: <b>${dueT(d.due)}</b></p>` : ''}
      ${sent ? `<div class="cosent"><b>${T('Handed in', 'Topshirildi')}${d.sent_at ? ' · ' + day(d.sent_at) : ''}</b>${sent.t ? `<p class="cotx">${esc(sent.t)}</p>` : ''}${(sent.f || []).length ? `<p class="note">${(sent.f || []).length} ${T('file(s)', 'ta fayl')}</p>` : ''}</div>` : ''}
      ${d.checked ? `<div class="cosent g"><b>${T('Mark', 'Baho')}: ${+d.mark}/5</b>${d.note ? `<p class="cotx">${esc(d.note)}</p>` : ''}</div>` : `<textarea id="coT" rows="6" maxlength="6000" placeholder="${T('Write your homework here', 'Vazifangizni shu yerga yozing')}" aria-label="${T('Homework', 'Uyga vazifa')}">${esc(dr.t || '')}</textarea>
      <div class="row cofl"><label class="btn">${I('paperclip')} ${T('Photo or PDF', 'Rasm yoki PDF')}<input type="file" id="coF" accept="image/*,application/pdf" multiple hidden></label><button type="button" id="coR">${I('mic')} <span>${T('Record voice', 'Ovoz yozish')}</span></button><span class="note" id="coN" role="status">${fl.length ? T(`${fl.length} file(s) ready`, `${fl.length} ta fayl tayyor`) : ''}</span>${fl.length ? `<button type="button" class="sm" id="coX">${T('Remove files', 'Fayllarni olib tashlash')}</button>` : ''}</div>
      <button type="button" class="pri big" id="coH">${sent ? T('Hand in again', 'Qayta topshirish') : T('Hand in', 'Topshirish')}</button>`}`;
    let n = 1, h = st(n++, T('Lesson', 'Dars'), true, d.seen, video(d.video) + (d.seen ? `<p class="coans ok">${T('Your attendance is marked.', 'Davomatingiz belgilandi.')}</p>` : d.code ? `<form id="coW" class="row cofl"><input id="coC" maxlength="60" autocomplete="off" placeholder="${T('Code word from the lesson', 'Darsda aytilgan kod soʻz')}" aria-label="${T('Code word from the lesson', 'Darsda aytilgan kod soʻz')}"><button class="pri">${T('I watched it', 'Darsni koʻrdim')}</button></form>` : `<form id="coW"><button class="pri big">${T('I watched it', 'Darsni koʻrdim')}</button></form>`));
    if (mat.length) h += `<section class="card"><h2>${I('folder-open')} ${T('Materials', 'Materiallar')}</h2><div class="row cofl">${mat.map(m => `<a class="btn" href="${esc(link(m.u))}" target="_blank" rel="noopener">${I('file-text')} ${esc(m.t || 'PDF')}</a>`).join('')}</div></section>`;
    if (d.exn) h += st(n++, T('Exercises', 'Mashqlar') + (d.exdone ? ` · ${+d.ok}/${+d.exn}` : ''), d.seen, d.exdone, exHTML(d, dr.a) + (d.exdone ? '' : `<p class="note">${T('You can send the answers once. Check them first.', 'Javoblar bir marta yuboriladi. Avval tekshirib oling.')}</p><button type="button" class="pri big" id="coE">${T('Check my answers', 'Javoblarni tekshirish')}</button>`));
    if (!d.hwopen || link(d.expl)) h += st(n++, T('Video explanation', 'Video tushuntirish'), d.hwopen, false, video(d.expl));
    h += st(n++, T('Homework', 'Uyga vazifa'), d.hwopen, !!sent, hw);
    const s = SK[d.skill];
    return `<div class="card cohead">${s ? tile(d.skill) : ''}<div><h1>${+d.n}. ${esc(d.title)}</h1><p>${esc(s ? s[0] : '')} · ${esc(d.part)}${d.level ? ' · ' + esc(d.level) : ''}</p></div></div>${h}`;
  };

  const FN = async body => {
    const c = CLOUD(); let r; try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/group-bot', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }) } catch (e) { throw new Error(T('No connection. Try again.', 'Aloqa yoʻq. Qayta urinib koʻring.')) }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.path) throw new Error(j.error && !/^(server|size)$/.test(j.error) ? j.error : T('The file was not uploaded. Try again.', 'Fayl yuklanmadi. Qayta urinib koʻring.')); return j.path;
  };
  const b64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b) });
  async function shrink(f) { if (!/^image\//.test(f.type)) return f; try { const m = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * s); c.height = Math.round(m.height * s); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || f), 'image/jpeg', .82)) } catch (e) { return f } }
  const msg = e => { const m = String(e && e.message || e); alertBox(/already checked/.test(m) ? T('The teacher has already checked this homework.', 'Ustoz bu vazifani tekshirib boʻlgan.') : /too many/.test(m) ? T('You have sent this homework too many times.', 'Bu vazifa juda koʻp marta yuborildi.') : /not in (the course|a group)/.test(m) ? T('The course is not open for this account.', 'Kurs bu akkaunt uchun ochilmagan.') : /lesson closed/.test(m) ? T('This lesson is not open yet.', 'Bu dars hali ochilmagan.') : errT(e)) };

  let rec = null; /* {mr, off} the recording in progress */
  const stopRec = drop => { if (!rec) return; rec.off = drop; try { rec.mr.stop() } catch (e) { } };
  if (window.onRoute) onRoute(() => stopRec(true));

  function draw(d, me) {
    const K = 'course_' + me.sid + '_' + d.n, dr = store.get(K, {}) || {}, save = () => store.set(K, dr), P = { p_sid: me.sid, p_pin: me.pin, p_n: d.n };
    if (d.sent && !d.checked && dr.t == null && !dr.f) { dr.t = d.sent.t || ''; dr.f = (d.sent.f || []).slice() } /* sending again replaces the old version, so start from it */
    A().innerHTML = `<div class="cow1">${back('course', '', T('All lessons', 'Hamma darslar'))}${courseLessonHTML(d, false, dr)}</div>`;
    const here = () => cv() === 'course' && A().contains(root), root = A().firstElementChild;
    const run = async (b, fn, a, ok) => { b.disabled = true; try { const r = await rpc(fn, Object.assign({}, P, a)); if (ok) ok(r); if (here() && !(r && r.e)) draw(r, me); return r } catch (e) { b.disabled = false; msg(e) } };
    const W = $('coW'); if (W) W.onsubmit = async e => { e.preventDefault(); const i = $('coC'), b = W.querySelector('button'); if (i && !i.value.trim()) return i.focus(); const r = await run(b, 'course_seen', { p_word: i ? i.value : '' }); if (r && r.e) { b.disabled = false; alertBox(r.e === 'word' ? T('This is not the code word. Listen for it in the lesson.', 'Kod soʻz notoʻgʻri. Uni dars ichida ustoz aytadi.') : T('Too many tries. Write to your teacher.', 'Urinishlar tugadi. Ustozingizga yozing.')) } };
    const read = () => (d.ex || []).map((e, i) => { const x = root.querySelector(`[name="coq${i}"]${Array.isArray(e.o) ? ':checked' : ''}`); return x ? x.value.trim() : '' });
    if ($('coE')) { root.addEventListener('input', e => { if (/^coq/.test(e.target.name || '')) { dr.a = read(); save() } }); $('coE').onclick = e => { const a = read(), k = a.findIndex(x => !x); if (k >= 0) { const f = root.querySelectorAll('.coex')[k]; f.scrollIntoView({ block: 'center' }); f.querySelector('input').focus(); return alertBox(T(`Answer question ${k + 1} first.`, `Avval ${k + 1}-savolga javob bering.`)) } run(e.currentTarget, 'course_ex', { p_a: a }) } }
    if (!$('coH')) return;
    dr.f = dr.f || []; $('coT').oninput = e => { dr.t = e.target.value; save() };
    const note = t => { const n = $('coN'); if (n && here()) n.textContent = t }, ready = () => note(dr.f.length ? T(`${dr.f.length} file(s) ready`, `${dr.f.length} ta fayl tayyor`) : '');
    const put = async (key, blob) => { if (dr.f.length >= 8) throw new Error(T('8 files at most.', 'Koʻpi bilan 8 ta fayl.')); note(T('Uploading…', 'Yuklanmoqda…')); dr.f.push(await FN({ [key]: { sid: me.sid, pin: me.pin, lesson: 0, mime: (blob.type || '').split(';')[0], b64: await b64(blob) } })); save() };
    const busy = on => { ['coH', 'coR', 'coF'].forEach(i => { if ($(i)) $(i).disabled = on }) };
    $('coF').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; busy(true); try { for (const f of fs) { const b = await shrink(f); if (b.size > 8e6) throw new Error(T('The file is bigger than 8 MB.', 'Fayl 8 MB dan katta.')); await put('upf', b) } } catch (x) { msg(x) } busy(false); if (here()) draw(d, me) };
    if ($('coX')) $('coX').onclick = () => { dr.f = []; save(); draw(d, me) };
    $('coR').onclick = async () => {
      const b = $('coR'); if (rec) return stopRec(false); let s, mr;
      try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); const mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m)); mr = new MediaRecorder(s, Object.assign({ audioBitsPerSecond: 24000 }, mt ? { mimeType: mt } : {})) } catch (e) { if (s) s.getTracks().forEach(t => t.stop()); return alertBox(T('The microphone did not open. Allow it, or open the site in Chrome or Safari.', 'Mikrofon ochilmadi. Ruxsat bering yoki saytni Chrome yoki Safari brauzerida oching.')) }
      if (!here()) return s.getTracks().forEach(t => t.stop());
      const me2 = rec = { mr, off: false }, ch = [], t0 = Date.now(), lb = b.querySelector('span'), tm = setInterval(() => { const q = Math.floor((Date.now() - t0) / 1000); lb.textContent = T('Stop', 'Toʻxtatish') + ` ${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; if (q >= 300) stopRec(false) }, 250);
      b.classList.add('rec'); $('coH').disabled = $('coF').disabled = true;
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = async () => { clearInterval(tm); s.getTracks().forEach(t => t.stop()); rec = null; if (me2.off) return; b.classList.remove('rec'); busy(true); try { if (Date.now() - t0 < 2000) throw new Error(T('Too short. Record again.', 'Juda qisqa. Qayta yozing.')); await put('up', new Blob(ch, { type: (mr.mimeType || 'audio/webm').split(';')[0] })) } catch (x) { msg(x) } busy(false); if (here()) draw(d, me) };
      mr.start(1000);
    };
    $('coH').onclick = e => { const t = $('coT').value.trim(); if (!t && !dr.f.length) return alertBox(T('Write the homework or add a file first.', 'Avval vazifani yozing yoki fayl qoʻshing.')); run(e.currentTarget, 'course_hw', { p_text: t, p_files: dr.f }, () => { store.del ? store.del(K) : store.set(K, {}) }) };
  }

  RV.course = async function (id) {
    if (window.COURSE_SOON) return soon(id);
    const me = ME(); if (!me || ['listening', 'reading', 'writing', 'speaking'].includes(id)) return soon(id);
    const n = /^\d{1,2}$/.test(String(id || '')) ? +id : 0; A().innerHTML = `<div class="cow1">${skel(4)}</div>`; const box = A().firstElementChild;
    try { const r = await rpc(n ? 'course_lesson' : 'course_me', Object.assign({ p_sid: me.sid, p_pin: me.pin }, n ? { p_n: n } : {})); if (cv() !== 'course' || !A().contains(box)) return; if (n) draw(r, me); else if (r && r.in) list(r); else soon() }
    catch (e) { if (cv() !== 'course' || !A().contains(box)) return; if (noFn(e)) return soon(); if (n && /not in the course|lesson closed/.test(e.message || '')) { msg(e); return go('course') } A().innerHTML = `<div class="cow1"><div class="card"><p>${esc(errT(e))}</p><button type="button" class="pri" data-go="course"${n ? ` data-id="${n}"` : ''}>${T('Try again', 'Qayta urinish')}</button></div></div>` }
  };

  const css = document.createElement('style'); css.textContent = `
.cow1{max-width:860px;margin:0 auto}.cow1>.card,.cow1>.cogrid,.cow1>.coparts,.cow1>.cokpi,.cow1>.colist{margin-top:14px}.cow1 h2{font-size:19px;margin:0 0 12px;display:flex;align-items:center;gap:10px}.cow1 h1{overflow-wrap:anywhere}
.cohead{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.cohead>div{flex:1 1 220px;min-width:0}.cohead h1{margin:0;font-size:clamp(23px,4vw,32px)}.cohead p{margin:4px 0 0;color:var(--mut);font-size:16px;line-height:1.45}
.coic{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:var(--c);color:#fff;font-size:26px}.cotag{padding:7px 14px;border-radius:99px;background:#0f2a4a;color:#fff;font-size:14.5px;font-weight:700}html[data-pt=dark] .cotag{background:#3ddc97;color:#0f2a4a}
.cogrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}html body .cosk{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:16px;border-radius:20px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-align:left;white-space:normal;margin:0;height:auto}.cosk .coic{margin-bottom:8px}.cosk b{font-size:18px}.cosk span:not(.coic){color:var(--mut);font-size:14.5px;font-weight:500}.cosk em{font-style:normal;font-size:13.5px;font-weight:700;color:var(--ink);margin-top:4px}
@media(max-width:720px){.cogrid{grid-template-columns:1fr 1fr}}
.costeps{list-style:none;margin:0;padding:0;display:grid;gap:14px}.costeps li{display:flex;gap:12px}.costeps .li{flex:none;width:24px;height:24px;margin-top:1px}.costeps b{display:block;font-size:16px}.costeps span{color:var(--mut);font-size:15px;line-height:1.4}
.coparts{list-style:none;padding:0;margin:0;border:1px solid var(--line);border-radius:20px;background:var(--card);overflow:hidden}.coparts li{display:flex;gap:12px;align-items:center;padding:15px 18px;border-top:1px solid var(--line);font-size:16px}.coparts li:first-child{border-top:0}.coparts b{flex:0 0 78px}.coparts span{flex:1;min-width:0}.coparts .li{flex:none;color:var(--mut)}
.cokpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.cokpi .card{margin:0;padding:14px}.cokpi small{color:var(--mut);font-size:13.5px}.cokpi b{display:block;font-size:25px}.conext{margin-top:14px!important}.cow1>h1{margin:14px 0 0}
.colist{display:grid;gap:8px}html body .cols{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-align:left;white-space:normal;margin:0;height:auto;font-weight:500}.cols.off{opacity:.72}.cols .coic{width:42px;height:42px;font-size:21px;border-radius:13px}.cols .m{flex:1;min-width:0}.cols .m b{display:block;font-size:16px;overflow-wrap:anywhere}.cols small{color:var(--mut);font-size:13.5px}.cols .r{flex:none;text-align:right;font-size:13px;color:var(--mut);line-height:1.35}.chs{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}.chs:empty{display:none}
.coch{font-size:12.5px;font-weight:700;padding:3px 9px;border-radius:99px;background:var(--soft);color:var(--ink)}.coch.g{background:color-mix(in srgb,var(--ok) 20%,var(--card))}.coch.a{background:color-mix(in srgb,#e0702e 22%,var(--card))}.coch.r{background:color-mix(in srgb,var(--red) 18%,var(--card))}
.cost h2 i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--soft);font-style:normal;font-size:15px}.cost.off{opacity:.75}.covid{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#000;margin-bottom:12px}.covid>*{position:absolute;inset:0;width:100%;height:100%;border:0}
.cofl{flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0}.cofl input:not([type=file]){flex:1 1 200px;min-width:0;margin:0}.cofl>*{margin:0}#coR.rec{border-color:var(--red);color:var(--red)}
.coex{border:0;border-top:1px solid var(--line);margin:0;padding:14px 0;min-width:0}.coex legend{float:left;width:100%;padding:0;margin-bottom:8px;font-weight:700;font-size:16px;line-height:1.45}.coex legend+*{clear:both}.coop{display:flex;gap:10px;align-items:center;min-height:44px;padding:8px 12px;margin:0 0 6px;border:1px solid var(--line);border-radius:12px;font-weight:500;cursor:pointer}.coop input{flex:none;width:18px;height:18px;margin:0}.coop.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,var(--card))}.coop.bad{border-color:var(--red)}.coin{max-width:340px;width:100%;box-sizing:border-box}
.coans{font-size:15px;line-height:1.45;margin:8px 0 0;font-weight:600}.coans.ok{color:var(--ok)}.coans.bad{color:var(--red)}.cotx{white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.55;margin:0 0 8px}.cosent{background:var(--soft);border-radius:14px;padding:12px 14px;margin:10px 0}.cosent.g{background:color-mix(in srgb,var(--ok) 14%,var(--card))}#coT{width:100%;box-sizing:border-box;font-size:16px}`; document.head.appendChild(css);
})();
