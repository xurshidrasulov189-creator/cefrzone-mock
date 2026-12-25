/* CEFRprep: teachers with a subscription (Islamov 2026-12-24). Server: tools/teacher_1224.sql.
   RV.ustoz   a teacher's page: log-in, then the account (subscription, students, password)
   RV.ustadm  the admin's page "Ustozlar": opens accounts, switches on the free trial, writes down payments, prices
   USTOZ.plans(host, level, AD)  tab "Dars rejalari" of RV.hwadm: a 120-minute plan for every lesson, with printing
   The groups themselves are the admin's own screens (hw/hw.js, hw/report.js): the server shows a teacher only their own.
   Uses the main script's globals at call time: app, $, T, esc, rpc, go, store, skel, alertBox, errMsg, errT, ME, isT, isU, uTok, setU, setT, setTpw. Loaded on first use (index.html). */
(function () {
  const SITE = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const noSql = e => /could not find|schema cache|does not exist/i.test(e?.message || '');
  const sum = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+$)/g, ' ');
  const day = d => d ? new Date(d).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '—';
  const left = d => d ? Math.ceil((new Date(d) - Date.now()) / 864e5) : 0;
  const HELP = 'https://t.me/xurshidvdv';
  const KIND = () => ({ trial: T('Free trial', 'Bepul sinov'), paid: T('Payment', 'Toʻlov'), seats: T('Places changed', 'Joylar oʻzgardi'), stop: T('Stopped', 'Toʻxtatildi') });
  const css = `/* never "uz": body.lang-en hides that class */.uzw{max-width:980px;margin:0 auto}.uzk{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}.uzk .card{margin:0;padding:12px 14px}.uzk b{display:block;font-size:24px;line-height:1.25}.uzk small{color:var(--mut)}
.uzg{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 14px}.uzbar{height:9px;border-radius:9px;background:var(--soft);overflow:hidden;margin:6px 0}.uzbar i{display:block;height:100%;background:var(--ok,#2fbf71);border-radius:9px}
.uzp{padding:3px 10px;border-radius:99px;font-size:13px;font-weight:700;background:var(--soft);color:var(--mut);white-space:nowrap}.uzp.ok{background:var(--mint-s,#e3f5e7);color:var(--mint-d,#1b7f35)}.uzp.tr{background:var(--vio-s,#f3e9fb);color:var(--vio,#8e44c4)}.uzp.no{color:var(--red)}
.uzc{margin-top:12px}.uzc h3{margin:0}.uzc .row{flex-wrap:wrap;gap:6px}.uzf{margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.uzcopy{white-space:pre-wrap;background:var(--soft);border-radius:12px;padding:12px;font:inherit;margin:8px 0;overflow-wrap:anywhere}
.uzpl summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.uzpl summary::-webkit-details-marker{display:none}.uzpl summary .n{min-width:34px;height:34px;border-radius:10px;background:var(--soft);display:grid;place-items:center;font-weight:800}
.uzst{display:grid;grid-template-columns:74px 1fr;gap:4px 12px;padding:10px 0;border-top:1px solid var(--line)}.uzst time{font-weight:800;white-space:nowrap}.uzst p{margin:2px 0}.uzst.br{opacity:.65}
.uzgr{background:var(--soft);border-radius:14px;padding:12px 14px;margin-top:10px}.uzgr li{margin:2px 0}`;
  const addCss = () => { if (!document.getElementById('uzCss')) { const s = document.createElement('style'); s.id = 'uzCss'; s.textContent = css; document.head.appendChild(s) } };
  const sure = (b, t) => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t || T('Sure?', 'Aniqmi?'); return false };

  /* ================= the teacher ================= */
  RV.ustoz = async function () {
    addCss();
    if (!isU()) return login();
    app.innerHTML = skel(3);
    let me; try { me = (await rpc('hw_adm', { pw: uTok() })).me } catch (e) { if (isU()) app.innerHTML = `<div class="card uzw"><p>${noSql(e) ? T('The teacher panel is being set up. Try again a little later.', 'Ustoz paneli sozlanmoqda. Birozdan keyin qayta urinib koʻring.') : esc(errMsg(e))}</p><button class="pri" data-go="ustoz">${T('Try again', 'Qayta urinish')}</button></div>`; return }
    if (!me) { setU(''); return login() }
    const n = left(me.until), pc = me.seats ? Math.min(100, Math.round(me.used / me.seats * 100)) : 0;
    app.innerHTML = `<div class="uzw"><h1 style="margin-bottom:2px">${esc(me.name)}</h1><p class="note" style="margin:0">${T('Teacher account', 'Ustoz kabineti')} · ${T('login', 'login')}: <b>${esc(me.login)}</b></p>
      <div class="uzk"><div class="card"><small>${T('Subscription', 'Obuna')}</small><b>${me.on ? T(`${n} days left`, `${n} kun qoldi`) : T('Not active', 'Faol emas')}</b><small>${me.until ? (me.on ? T('until', 'gacha') + ': ' : T('ended', 'tugagan') + ': ') + day(me.until) : T('not switched on yet', 'hali yoqilmagan')}${me.on && me.kind === 'trial' ? ' · ' + T('free trial', 'bepul sinov') : ''}</small></div>
        <div class="card"><small>${T('Students', 'Oʻquvchilar')}</small><b>${+me.used} / ${+me.seats}</b><div class="uzbar"><i style="width:${pc}%"></i></div><small>${me.used >= me.seats ? T('no free places', 'boʻsh joy yoʻq') : T(`${me.seats - me.used} free places`, `${me.seats - me.used} ta boʻsh joy`)}</small></div>
        <div class="card"><small>${T('Groups', 'Guruhlar')}</small><b>${+me.groups}</b><button class="sm" data-go="hwadm" data-id="g">${T('Open the groups', 'Guruhlarni ochish')}</button></div></div>
      <div class="card"><h2 style="margin-top:0">${T('How to start', 'Qanday boshlanadi')}</h2><ol style="line-height:1.75;margin:0;padding-left:20px">
        <li>${T('Homework → New group: name, code, days and time of the lesson. Syllabus: Practice (24 lessons, 2 months).', 'Uyga vazifa → Yangi guruh: nomi, kodi, dars kunlari va vaqti. Syllabus: Practice (24 dars, 2 oy).')}</li>
        <li>${T('Give students the group code. They sign up on the site and type it in the Homework section, once.', 'Guruh kodini oʻquvchilarga bering. Ular saytda roʻyxatdan oʻtib, «Uyga vazifa» boʻlimiga kodni bir marta kiritadi.')}</li>
        <li>${T('Add the bot to your Telegram group as an admin and send the /ulash command from the group card.', 'Botni Telegram guruhingizga admin qilib qoʻshing va guruh kartasidagi /ulash buyrugʻini yuboring.')}</li>
        <li>${T('After every lesson the homework comes by itself. See the results in the group card and in Reports.', 'Har darsdan keyin vazifa oʻzi chiqadi. Natijalar guruh kartasida va Hisobotlarda.')}</li></ol>
        <p style="margin:12px 0 0"><a class="btn" href="${HELP}" target="_blank" rel="noopener">${me.on ? T('Questions and extending', 'Savol va obunani uzaytirish') : T('Switch the subscription on', 'Obunani yoqtirish')}</a></p></div>
      <form class="card" id="uzPw" style="max-width:460px"><h2 style="margin-top:0">${T('Change the password', 'Parolni almashtirish')}</h2>
        <label for="uzO">${T('Current password', 'Hozirgi parol')}</label><input id="uzO" type="password" autocomplete="current-password" required>
        <label for="uzN">${T('New password (at least 8 characters)', 'Yangi parol (kamida 8 belgi)')}</label><input id="uzN" type="password" autocomplete="new-password" minlength="8" required>
        <p class="note" id="uzE" role="alert" style="color:var(--red);min-height:20px"></p><button class="pri">${T('Save', 'Saqlash')}</button></form>
      ${me.on ? `<div class="card" style="max-width:460px;margin-top:12px"><h2 style="margin-top:0">${T('Premium for you', 'Oʻzingiz uchun Premium')}</h2><p style="margin:0 0 10px">${me.linked ? '✅ ' + T('Your own account has Premium while the subscription runs: all tests are open for your lessons.', 'Obuna davrida oʻz akkauntingizda Premium ochiq: darsda hamma testdan foydalanasiz.') : T('For class work you need the tests of the site. Sign up as a student on this device, then connect that account here.', 'Darsda saytdagi testlar kerak boʻladi. Shu qurilmada oddiy akkaunt oching, keyin uni shu yerda ulang.')}</p>${ME() ? `<button class="sm" id="uzLn">${me.linked ? T('Connect this account instead', 'Buning oʻrniga shu akkauntni ulash') : T('Connect', 'Ulash')}: ${esc(ME().name)}</button>` : me.linked ? '' : `<button class="sm" data-go="account">${T('Open an account', 'Akkaunt ochish')}</button>`}</div>` : ''}
      <p style="margin-top:14px"><button id="uzOut">${T('Log out on this device', 'Bu qurilmadan chiqish')}</button></p></div>`;
    if ($('#uzLn')) $('#uzLn').onclick = async e => { e.target.disabled = true; try { const s = ME(); await rpc('t_link', { pw: uTok(), p_sid: s.sid, p_pin: s.pin }); alertBox('✅ ' + T('Premium is on for this account. Refresh the page once.', 'Bu akkauntga Premium ulandi. Sahifani bir marta yangilang.')); RV.ustoz() } catch (x) { e.target.disabled = false; alertBox(errT(x)) } };
    $('#uzOut').onclick = () => { rpc('t_logout', { pw: uTok() }).catch(() => { }); setU(''); go('ustoz') };
    $('#uzPw').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'), er = $('#uzE'); er.textContent = '';
      if ($('#uzN').value.length < 8) return er.textContent = T('At least 8 characters.', 'Kamida 8 belgi.');
      b.disabled = true;
      try { if (await rpc('t_pw', { pw: uTok(), p_old: $('#uzO').value, p_new: $('#uzN').value })) { e.target.reset(); alertBox('✅ ' + T('The password is changed. Other devices are logged out.', 'Parol almashtirildi. Boshqa qurilmalar chiqarib yuborildi.')) } else er.textContent = T('The current password is wrong.', 'Hozirgi parol notoʻgʻri.') }
      catch (x) { er.textContent = /too many/.test(x.message) ? T('Too many tries. Try again in 15 minutes.', 'Urinishlar juda koʻp. 15 daqiqadan keyin qayta urinib koʻring.') : errT(x) }
      b.disabled = false };
  };
  function login() {
    app.innerHTML = `<form class="card" id="uzL" style="max-width:440px;margin:5vh auto 0"><h1 style="font-size:30px;margin-bottom:4px">${T('Teacher log-in', 'Ustoz kabineti')}</h1><p class="note" style="margin-top:0">${T('Homework for your groups. The login and password come from the CEFRprep admin.', 'Guruhlaringiz uchun uyga vazifa. Login va parolni CEFRprep admini beradi.')}</p>
      ${isT() ? `<p class="note">${T('You are logged in as the admin on this device. Logging in as a teacher ends that session.', 'Bu qurilmada admin sifatida kirgansiz. Ustoz sifatida kirsangiz, admin sessiyasi yopiladi.')}</p>` : ''}
      <label for="uzU">${T('Login', 'Login')}</label><input id="uzU" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required>
      <label for="uzP">${T('Password', 'Parol')}</label><input id="uzP" type="password" autocomplete="current-password" maxlength="72" required>
      <p class="note" id="uzE" role="alert" style="color:var(--red);min-height:20px"></p><button class="pri big" style="width:100%">${T('Log in', 'Kirish')}</button>
      <p class="note" style="margin:16px 0 0">${T('Do you teach and have no account yet?', 'Ustozsiz va hali akkauntingiz yoʻqmi?')} <a href="${HELP}" target="_blank" rel="noopener">${T('Write to us', 'Bizga yozing')}</a>. ${T('Students log in', 'Oʻquvchilar')} <a href="#" data-go="account">${T('here', 'bu yerdan kiradi')}</a>.</p></form>`;
    $('#uzL').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'), er = $('#uzE'); er.textContent = ''; b.disabled = true;
      try { const r = await rpc('t_login', { p_login: $('#uzU').value.trim(), p_pw: $('#uzP').value }); if (isT()) { setT(false); setTpw('') } setU(r.token, r.name); go('hwadm') }
      catch (x) { b.disabled = false; er.textContent = /password|login/i.test(x.message) ? T('Wrong login or password.', 'Login yoki parol notoʻgʻri.') : /too many|blocked/i.test(x.message) ? T('Too many tries. Try again in 15 minutes.', 'Urinishlar juda koʻp. 15 daqiqadan keyin qayta urinib koʻring.') : errT(x) } };
  }

  /* ================= the admin: teachers ================= */
  const genPw = () => { const A = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint32Array(10)); return [...r].map(x => A[x % A.length]).join('') };
  const TR = { 'ʻ': '', 'ʼ': '', "'": '', '’': '', '‘': '' };
  const toLogin = s => s.toLowerCase().replace(/[ʻʼ'’‘]/g, c => TR[c]).replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 24);
  let C = {};
  const priceOf = n => n <= 20 ? C.p1 : n <= 50 ? C.p2 : C.p3;
  const pwField = () => `<div><label>${T('Your admin password', 'Admin paroli')}</label><input name="apw" type="password" autocomplete="off" required></div>`;
  const loginText = (l, p) => `CEFRprep ustoz kabineti\n${SITE()}?ustoz\nLogin: ${l}\nParol: ${p}\n\nKirgach, «Kabinet» boʻlimida parolni almashtirib oling.`;
  function copyBox(h, l, p) {
    h.innerHTML = `<div class="card" style="border-left:4px solid var(--ok,#2fbf71)"><b>✅ ${T('Send this to the teacher', 'Ustozga shuni yuboring')}</b><pre class="uzcopy">${esc(loginText(l, p))}</pre><div class="row"><button class="pri sm" type="button">${T('Copy', 'Nusxa olish')}</button><span class="note">${T('The password is not shown again.', 'Parol keyin qayta koʻrsatilmaydi.')}</span></div></div>`;
    h.querySelector('button').onclick = async e => { try { await navigator.clipboard.writeText(loginText(l, p)); e.target.textContent = '✓ ' + T('Copied', 'Nusxalandi') } catch (x) { const r = document.createRange(); r.selectNodeContents(h.querySelector('pre')); const s = getSelection(); s.removeAllRanges(); s.addRange(r) } };
    h.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  /* seats + months + price → the sum, live */
  function payFields(seats) {
    return `<div class="uzg"><div><label>${T('Students (places)', 'Oʻquvchi soni (joy)')}</label><input name="seats" type="number" min="1" max="2000" inputmode="numeric" value="${seats || 20}" required></div>
      <div><label>${T('Months (30 days each)', 'Necha oy (30 kundan)')}</label><input name="months" type="number" min="1" max="12" value="1" required></div>
      <div><label>${T('Price for one student a month', '1 oʻquvchi uchun oyiga, soʻm')}</label><input name="price" type="number" min="0" max="1000000" inputmode="numeric"></div></div><p style="margin:8px 0" data-sum></p>`;
  }
  function payBind(F) {
    let own = false; const s = F.elements.seats, m = F.elements.months, p = F.elements.price, o = F.querySelector('[data-sum]');
    const up = () => { if (!own) p.value = priceOf(+s.value) ?? ''; const x = +s.value * +m.value * +p.value; o.innerHTML = p.value === '' ? `⚠️ ${T('There is no price for 21–50 students yet: write it here or in the prices.', '21–50 oʻquvchi uchun narx hali belgilanmagan: shu yerga yoki «Narxlar»ga yozing.')}` : `${T('Total', 'Jami')}: <b style="font-size:20px">${sum(x)} soʻm</b>` };
    s.oninput = m.oninput = up; p.oninput = () => { own = p.value !== ''; up() }; up();
  }
  RV.ustadm = async function () {
    if (!isT()) return go('teacher');
    addCss(); app.innerHTML = skel(4);
    let r; try { r = await rpc('a_tch_list', { pw: tpw() }) } catch (e) { app.innerHTML = `<div class="card"><h1>${T('Teachers', 'Ustozlar')}</h1><p>${noSql(e) ? T('Run the new combined SQL file in Supabase first.', 'Avval Supabaseda yangi umumiy SQL faylni ishga tushiring.') : esc(errMsg(e))}</p></div>`; return }
    C = r.cfg; const L = r.list || [], on = L.filter(t => t.on), mon = L.flatMap(t => t.log || []).filter(x => x.kind === 'paid' && Date.now() - new Date(x.at) < 30 * 864e5).reduce((a, x) => a + (+x.sum || 0), 0);
    app.innerHTML = `<div class="uzw"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h1 style="margin:0">${T('Teachers', 'Ustozlar')}</h1><button class="pri" id="uzNew">+ ${T('New teacher', 'Yangi ustoz')}</button></div>
      <p class="note" style="margin:4px 0 0">${T('A teacher works only with their own groups: they do not see other teachers, your groups or the rest of the panel.', 'Ustoz faqat oʻz guruhlari bilan ishlaydi: boshqa ustozlarni, sizning guruhlaringizni va panelning qolgan qismini koʻrmaydi.')}</p>
      <div class="uzk"><div class="card"><small>${T('Active teachers', 'Faol ustozlar')}</small><b>${on.length}</b><small>${T('of them on trial', 'shundan sinovda')}: ${on.filter(t => t.kind === 'trial').length}</small></div><div class="card"><small>${T('Their students', 'Oʻquvchilari')}</small><b>${L.reduce((a, t) => a + (+t.used || 0), 0)}</b></div><div class="card"><small>${T('Payments, 30 days', 'Toʻlovlar, 30 kun')}</small><b>${sum(mon)}</b><small>soʻm</small></div></div>
      <div id="uzBox"></div><div id="uzF"></div>
      ${L.map(card).join('') || `<div class="card uzc"><p style="margin:0">${T('No teachers yet. Press “New teacher”.', 'Hali ustoz yoʻq. «Yangi ustoz»ni bosing.')}</p></div>`}
      <details class="card uzc" ${C.p2 == null ? 'open' : ''}><summary><b>${T('Prices and rules', 'Narxlar va qoidalar')}</b></summary><form id="uzCfg" class="uzf"><div class="uzg">
        <div><label>${T('Up to 20 students, for one a month', '20 tagacha, 1 oʻquvchi oyiga')}</label><input name="p1" type="number" min="0" value="${C.p1 ?? ''}"></div>
        <div><label>${T('21 to 50 students', '21 dan 50 tagacha')}</label><input name="p2" type="number" min="0" value="${C.p2 ?? ''}" placeholder="${T('not set', 'belgilanmagan')}"></div>
        <div><label>${T('More than 50 students', '50 tadan koʻp')}</label><input name="p3" type="number" min="0" value="${C.p3 ?? ''}"></div>
        <div><label>${T('Trial, days', 'Bepul sinov, kun')}</label><input name="trial_days" type="number" min="1" max="60" value="${+C.trial_days}"></div>
        <div><label>${T('Trial, students', 'Sinovda oʻquvchi soni')}</label><input name="trial_seats" type="number" min="1" max="2000" value="${+C.trial_seats}"></div></div>
        <label class="row" style="margin-top:12px"><input type="checkbox" name="prem" ${C.prem ? 'checked' : ''} style="width:auto;min-height:0"> ${T("Premium is open for the teacher's students while the subscription runs", 'Obuna davrida ustozning oʻquvchilariga Premium ham ochiq')}</label>
        <button class="pri sm" style="margin-top:10px">${T('Save', 'Saqlash')}</button></form></details></div>`;
    const box = $('#uzBox'), re = () => RV.ustadm(), F = id => app.querySelector(`[data-uf="${id}"]`), T1 = id => L.find(t => t.id === id);
    const sub = async (id, p) => rpc('a_tch_sub', { pw: tpw(), p_id: id, p });
    $('#uzNew').onclick = () => newForm($('#uzF'), box);
    $('#uzCfg').onsubmit = async e => { e.preventDefault(); const f = e.target.elements, v = k => f[k].value === '' ? null : +f[k].value;
      try { await rpc('a_tch_cfg', { pw: tpw(), p: { p1: v('p1'), p2: v('p2'), p3: v('p3'), trial_days: v('trial_days'), trial_seats: v('trial_seats'), prem: f.prem.checked } }); alertBox('✅ ' + T('Saved.', 'Saqlandi.')); re() } catch (x) { alertBox(errT(x)) } };
    app.querySelectorAll('[data-ua]').forEach(b => b.onclick = async () => {
      const [a, id] = b.dataset.ua.split('|'), t = T1(id), f = F(id);
      if (a === 'unlink') { if (!sure(b)) return; b.disabled = true; try { await sub(id, { act: 'unlink' }); re() } catch (x) { alertBox(errT(x)); b.disabled = false } return }
      if (a === 'stop' || a === 'del') { if (!sure(b)) return; b.disabled = true; try { a === 'stop' ? await sub(id, { act: 'stop' }) : await rpc('a_teacher_delete', { pw: tpw(), p_id: id }); re() } catch (x) { alertBox(errT(x)); b.disabled = false } return }
      if (f.dataset.k === a) { f.innerHTML = ''; f.dataset.k = ''; return } f.dataset.k = a;
      const done = async (e, fn) => { e.preventDefault(); const g = e.target.querySelector('button.pri'), er = e.target.querySelector('[role=alert]'); g.disabled = true; er.textContent = ''; try { await fn(e.target.elements) } catch (x) { g.disabled = false; er.textContent = errT(x) } };
      const wrap = (h, l) => `<form class="uzf">${h}<p class="note" role="alert" style="color:var(--red);min-height:18px;margin:4px 0"></p><button class="pri sm">${l}</button></form>`;
      if (a === 'trial') { f.innerHTML = wrap(`<div class="uzg"><div><label>${T('Days', 'Necha kun')}</label><input name="days" type="number" min="1" max="60" value="${+C.trial_days}" required></div><div><label>${T('Students (places)', 'Oʻquvchi soni (joy)')}</label><input name="seats" type="number" min="1" max="2000" value="${Math.max(+C.trial_seats, +t.used)}" required></div></div>${t.trial_at ? `<p class="note">⚠️ ${T('This teacher already had a trial', 'Bu ustozga sinov berilgan')}: ${day(t.trial_at)}</p>` : ''}`, T('Switch on the free trial', 'Bepul sinovni yoqish'));
        f.firstChild.onsubmit = e => done(e, async x => { await sub(id, { act: 'trial', days: +x.days.value, seats: +x.seats.value }); alertBox('✅ ' + T('The trial is on.', 'Sinov yoqildi.')); re() }) }
      if (a === 'paid') { f.innerHTML = wrap(`${payFields(Math.max(+t.used, +t.seats || 0) || 20)}${t.on ? `<p class="note">${T('The new time is added after', 'Yangi muddat shu sanadan keyin qoʻshiladi')}: ${day(t.until)}</p>` : ''}`, T('Payment received', 'Toʻlov qabul qilindi')); payBind(f.firstChild);
        f.firstChild.onsubmit = e => done(e, async x => { const q = { act: 'paid', seats: +x.seats.value, months: +x.months.value }; if (x.price.value !== '') q.price = +x.price.value; const m = await sub(id, q); alertBox('✅ ' + T(`The subscription runs until ${day(m.until)}.`, `Obuna ${day(m.until)} gacha yoqildi.`)); re() }) }
      if (a === 'seats') { f.innerHTML = wrap(`<div class="uzg"><div><label>${T('Students (places)', 'Oʻquvchi soni (joy)')}</label><input name="seats" type="number" min="1" max="2000" value="${+t.seats || 20}" required></div></div><p class="note">${T('The end date does not change.', 'Tugash sanasi oʻzgarmaydi.')}</p>`, T('Save', 'Saqlash'));
        f.firstChild.onsubmit = e => done(e, async x => { await sub(id, { act: 'seats', seats: +x.seats.value }); re() }) }
      if (a === 'edit') { f.innerHTML = wrap(`<div class="uzg"><div><label>${T('Phone', 'Telefon')}</label><input name="phone" inputmode="tel" maxlength="20" value="${esc(t.phone || '')}" placeholder="90 123 45 67"></div><div><label>${T('Note (only you see it)', 'Izoh (faqat siz koʻrasiz)')}</label><input name="note" maxlength="500" value="${esc(t.note || '')}"></div></div>`, T('Save', 'Saqlash'));
        f.firstChild.onsubmit = e => done(e, async x => { await sub(id, { act: 'info', phone: x.phone.value, note: x.note.value }); re() }) }
      if (a === 'pw') { f.innerHTML = wrap(`<div class="uzg"><div><label>${T('Name', 'Ismi')}</label><input name="name" maxlength="80" value="${esc(t.name)}" required></div><div><label>Login</label><input name="login" maxlength="30" autocapitalize="none" value="${esc(t.login)}" required></div><div><label>${T('New password', 'Yangi parol')}</label><input name="npw" maxlength="72" autocomplete="off" value="${genPw()}" minlength="8" required></div>${pwField()}</div>`, T('Save the new password', 'Yangi parolni saqlash'));
        f.firstChild.onsubmit = e => done(e, async x => { const l = x.login.value.trim().toLowerCase(), p = x.npw.value; await rpc('a_teacher_save', { pw: x.apw.value, p_id: id, p_name: x.name.value.trim(), p_login: l, p_pw: p }); f.dataset.k = ''; copyBox(f, l, p) }) }
      if (a === 'log') f.innerHTML = `<div class="uzf">${(t.log || []).map(x => `<p style="margin:4px 0"><b>${KIND()[x.kind] || esc(x.kind)}</b> · ${day(x.at)}${x.seats ? ` · ${+x.seats} ${T('students', 'oʻquvchi')}` : ''}${x.days ? ` · ${+x.days} ${T('days', 'kun')}` : ''}${x.sum ? ` · <b>${sum(x.sum)} soʻm</b>` : ''}</p>`).join('') || `<p class="note">${T('Nothing yet.', 'Hali yoʻq.')}</p>`}</div>`;
    });
  };
  function card(t) {
    const n = left(t.until), st = t.on ? `<span class="uzp ${t.kind === 'trial' ? 'tr' : 'ok'}">${t.kind === 'trial' ? T('Trial', 'Sinov') : T('Paid', 'Toʻlangan')} · ${T(`${n} days left`, `${n} kun qoldi`)}</span>` : `<span class="uzp no">${t.until ? T('Ended', 'Tugagan') + ' ' + day(t.until) : T('Not switched on', 'Yoqilmagan')}</span>`;
    const b = (a, l, c) => `<button class="sm${c ? ' ' + c : ''}" data-ua="${a}|${t.id}">${l}</button>`;
    return `<div class="card uzc"><div class="row" style="justify-content:space-between"><h3>${esc(t.name)}</h3>${st}</div>
      <p class="note" style="margin:4px 0">Login: <b>${esc(t.login)}</b>${t.phone ? ` · +${esc(t.phone)}` : ''} · ${T('students', 'oʻquvchi')}: <b>${+t.used} / ${+t.seats}</b>${t.price ? ` · ${sum(t.price)} soʻm` : ''}</p>${t.note ? `<p class="note" style="margin:4px 0">📝 ${esc(t.note)}</p>` : ''}
      ${(t.gl || []).length ? `<p class="note" style="margin:4px 0">${T('Groups', 'Guruhlar')}: ${t.gl.map(g => `${esc(g.name)} (${+g.n})`).join(', ')}</p>` : ''}
      <div class="row" style="margin-top:8px">${t.on && t.kind === 'paid' ? '' : b('trial', `🎁 ${T(`${+C.trial_days}-day free trial`, `${+C.trial_days} kun bepul sinov`)}`)}${b('paid', '💳 ' + (t.on && t.kind === 'paid' ? T('Extend', 'Uzaytirish') : T('Payment', 'Toʻlov')), 'pri')}${t.on ? b('seats', '👥 ' + T('Places', 'Joylar')) : ''}${b('edit', '✏️ ' + T('Phone, note', 'Telefon, izoh'))}${t.linked ? b('unlink', '🔗 ' + T('Unlink their student account', 'Oʻquvchi akkauntini uzish')) : ''}${b('pw', '🔑 ' + T('Login, password', 'Login, parol'))}${b('log', '🧾 ' + T('History', 'Tarix'))}${t.on ? b('stop', '⏸ ' + T('Stop', 'Toʻxtatish')) : b('del', '🗑 ' + T('Delete', 'Oʻchirish'))}</div><div data-uf="${t.id}"></div></div>`;
  }
  function newForm(h, box) {
    if (h.innerHTML) { h.innerHTML = ''; return }
    h.innerHTML = `<form class="card uzc"><h3>${T('New teacher', 'Yangi ustoz')}</h3><div class="uzg">
      <div><label>${T('First name and surname', 'Ism va familiya')}</label><input name="name" maxlength="80" required></div><div><label>${T('Phone', 'Telefon')}</label><input name="phone" inputmode="tel" maxlength="20" placeholder="90 123 45 67"></div>
      <div><label>Login</label><input name="login" maxlength="30" autocapitalize="none" spellcheck="false" required></div><div><label>${T('Password', 'Parol')}</label><input name="npw" maxlength="72" minlength="8" autocomplete="off" value="${genPw()}" required></div>
      <div><label>${T('Switch on', 'Nimani yoqamiz')}</label><select name="start"><option value="trial">${T(`Free trial, ${+C.trial_days} days`, `Bepul sinov, ${+C.trial_days} kun`)}</option><option value="paid">${T('Paid subscription', 'Toʻlangan obuna')}</option><option value="">${T('Nothing yet', 'Hozircha hech narsa')}</option></select></div>${pwField()}</div>
      <div data-pay hidden>${payFields(20)}</div><p class="note" role="alert" style="color:var(--red);min-height:18px;margin:6px 0"></p><div class="row"><button class="pri">${T('Open the account', 'Akkaunt ochish')}</button><button type="button" data-x>${T('Cancel', 'Bekor qilish')}</button></div></form>`;
    const F = h.firstChild, f = F.elements, er = F.querySelector('[role=alert]'); let own = false, made = null;
    f.name.oninput = () => { if (!own) f.login.value = toLogin(f.name.value) }; f.login.oninput = () => { own = true };
    f.start.onchange = () => { F.querySelector('[data-pay]').hidden = f.start.value !== 'paid' }; payBind(F); F.querySelector('[data-x]').onclick = () => { h.innerHTML = '' }; f.name.focus();
    F.onsubmit = async e => { e.preventDefault(); const b = F.querySelector('button.pri'), l = f.login.value.trim().toLowerCase(), p = f.npw.value; er.textContent = '';
      if (!/^[a-z0-9._-]{3,30}$/.test(l)) return er.textContent = T('Login: 3 to 30 Latin letters or digits.', 'Login: 3–30 ta lotin harfi yoki raqam.');
      const ph = f.phone.value.replace(/\D/g, ''); if (ph && !/^(998)?\d{9}$/.test(ph)) return er.textContent = T('Check the phone number.', 'Telefon raqamni tekshiring.');
      if (f.start.value === 'paid' && f.price.value === '') return er.textContent = T('Write the price.', 'Narxni yozing.');
      b.disabled = true;
      try { /* the account may exist already when only the second step failed */
        made = await rpc('a_teacher_save', { pw: f.apw.value, p_id: made, p_name: f.name.value.trim(), p_login: l, p_pw: p });
        const s = q => rpc('a_tch_sub', { pw: tpw(), p_id: made, p: q });
        if (ph) await s({ act: 'info', phone: ph, note: '' });
        if (f.start.value === 'trial') await s({ act: 'trial' }); if (f.start.value === 'paid') await s({ act: 'paid', seats: +f.seats.value, months: +f.months.value, price: +f.price.value });
        await RV.ustadm(); copyBox($('#uzBox'), l, p);
      } catch (x) { b.disabled = false; er.textContent = errT(x) } };
  }

  /* ================= lesson plans ================= */
  async function plans(h, lvIn, AD) {
    addCss(); const levels = [...new Set(['Practice', ...((AD && AD.own) || [])])], lv = levels.includes(lvIn) ? lvIn : 'Practice';
    h.innerHTML = '<p class="note">…</p>';
    let P; try { P = await rpc('hw_plan_get', { pw: gPw(), p_level: 'Practice' }) } catch (e) { h.innerHTML = `<div class="card">${esc(noSql(e) ? T('Run the new combined SQL file in Supabase first.', 'Avval Supabaseda yangi umumiy SQL faylni ishga tushiring.') : errMsg(e))}</div>`; return }
    if (!(P || []).length) { h.innerHTML = `<div class="card"><p style="margin:0">${T('No lesson plans yet.', 'Hali dars rejasi yoʻq.')}</p></div>`; return }
    const G = ((AD && AD.groups) || []).filter(g => g.active && (g.level === 'Practice' || levels.includes(g.level)) && !(AD.me == null && g.teacher)), next = new Set(G.map(g => +g.next_n));
    h.innerHTML = `<div class="card"><p style="margin:0">${T('A ready plan for each of the 24 Practice lessons: 120 minutes, 3 lessons a week, 2 months. The class work prepares students for that day\'s homework. The class tests (11–34) are not in the homework.', 'Practice kursining 24 ta darsi uchun tayyor reja: 120 daqiqa, haftasiga 3 dars, 2 oy. Darsdagi ish oʻsha kungi uyga vazifaga tayyorlaydi. Darsda Test 11–34 ishlatiladi, ular uyga vazifada takrorlanmaydi.')}</p>${G.length ? `<p class="note" style="margin:8px 0 0">${G.map(g => `<b>${esc(g.name)}</b>: ${T('next lesson', 'keyingi dars')} №${+g.next_n}`).join(' · ')}</p>` : ''}<button class="sm" id="uzAll" style="margin-top:10px">🖨 ${T('Print all / PDF', 'Hammasini chop etish / PDF')}</button></div>
      ${P.map(x => { const d = x.d; return `<details class="card uzpl uzc" data-pn="${+x.n}" ${next.has(+x.n) && next.size === 1 ? 'open' : ''}><summary><span class="n">${+x.n}</span><span style="flex:1;min-width:150px"><b>${esc(d.topic)}</b><br><small class="note">${esc(d.t)} · ${esc(d.gr.t)}</small></span>${next.has(+x.n) ? `<span class="uzp ok">${T('next', 'keyingi')}</span>` : ''}</summary>${body(d)}<button class="sm" data-pp="${+x.n}" style="margin-top:10px">🖨 ${T('Print / PDF', 'Chop etish / PDF')}</button></details>` }).join('')}`;
    h.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => print(P.filter(x => +x.n === +b.dataset.pp)));
    $('#uzAll').onclick = () => print(P);
  }
  const body = d => `<p>${esc(d.aim)}</p><p class="note" style="margin:0 0 8px">🧰 ${d.need.map(esc).join(', ')}</p>
    ${d.steps.map(([a, b, t, x, m]) => `<div class="uzst${x ? '' : ' br'}"><time>${+a}–${+b}</time><div><b>${esc(t)}</b>${x ? `<p>${esc(x)}</p>` : ''}${m ? `<p class="note">${esc(m)}</p>` : ''}</div></div>`).join('')}
    <div class="uzgr"><b>🧩 ${esc(d.gr.t)}</b><p style="margin:6px 0">${esc(d.gr.r)}</p><ul style="margin:0;padding-left:20px">${d.gr.ex.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>
    <p class="note" style="margin:10px 0 0">🏠 ${d.hw.map(esc).join(' · ')}</p>`;
  function print(L) {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Practice, dars rejasi</title><style>@page{size:A4;margin:13mm 12mm}body{font:12.5px/1.45 Inter,system-ui,Arial,sans-serif;color:#13233a;margin:0}section{page-break-after:always}section:last-child{page-break-after:auto}h1{font-size:18px;margin:0}.h{border-bottom:3px solid #2fbf71;padding-bottom:6px;margin-bottom:8px}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #e1e7ee;padding:5px 6px;vertical-align:top}td:first-child{white-space:nowrap;font-weight:700;width:56px}small,.m{color:#5b6b82}.g{background:#f1f7f4;border-left:4px solid #2fbf71;padding:7px 10px;margin-top:9px}tr{page-break-inside:avoid}</style></head><body>${L.map(({ n, d }) => `<section><div class="h"><b>CEFRprep · Practice</b><h1>${+n}-dars · ${esc(d.topic)}</h1><span class="m">${esc(d.t)}</span></div><p>${esc(d.aim)}</p><p class="m">Kerak: ${d.need.map(esc).join(', ')}</p><table>${d.steps.map(([a, b, t, x, m]) => `<tr><td>${+a}–${+b}</td><td><b>${esc(t)}</b>${x ? '<br>' + esc(x) : ''}${m ? `<br><small>${esc(m)}</small>` : ''}</td></tr>`).join('')}</table><div class="g"><b>${esc(d.gr.t)}</b><br>${esc(d.gr.r)}<br>${d.gr.ex.map(e => '• ' + esc(e)).join('<br>')}</div><p class="m">Uyga vazifa: ${d.hw.map(esc).join(' · ')}</p></section>`).join('')}</body></html>`;
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close(); window.__lastPlan = html;
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print() } catch (e) { } setTimeout(() => f.remove(), 60000) }, 400);
  }
  window.USTOZ = { plans };
})();
