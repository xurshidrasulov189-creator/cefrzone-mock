/* CEFRprep AI study chat (2026-12-26, Islamov: "add it, but not working yet, marked Tez orada").
   Loaded on the first visit of view 'aichat' (lazy map in index.html).
   window.AICHAT_SOON (hub/hub.js) = 1: everybody sees the "coming soon" page, no request is made and nothing costs money.
   To open it: tools/pending_all.sql is run, Edge Function "study-chat" (tools/study-chat.ts) is deployed with OPENAI_API_KEY, the admin's test passes and
   the switch on the admin Marketing tab is on; then AICHAT_SOON = 0 (menu badge, sign-up gate and the question box under Writing feedback follow it).
   - The page always says that it is a program. The conversation stays in this tab (last 30 messages, gone when it is closed); our database keeps counts and the answers a student reports.
   - window.aichatAdmin(el): test button, switch, limits and reported answers for the admin. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = n => window.LI ? LI(n) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const ev = n => { try { if (window.prepEv) prepEv(n) } catch (e) { } };
  const $ = i => document.getElementById(i), A = () => $('app');
  const post = async (body, ms) => {
    const c = CLOUD(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms || 90000); let r, d;
    try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/study-chat', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }); d = await r.json().catch(() => ({})) }
    catch (e) { return { error: 'net' } } finally { clearTimeout(tm) }
    if (!d || typeof d !== 'object') d = {}; if (!r.ok && !d.error) d.error = r.status === 404 ? 'off' : 'busy'; return d;
  };
  /* **bold**, `code` and lists of an answer; everything else is escaped */
  const md = s => { let h = '', ul = 0; esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<b>$1</b>').split('\n').forEach(l => { const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/); if (m) { if (!ul) { h += '<ul>'; ul = 1 } h += `<li>${m[1]}</li>` } else { if (ul) { h += '</ul>'; ul = 0 } if (l.trim()) h += `<p>${l}</p>` } }); return h + (ul ? '</ul>' : '') };
  const IDEAS = () => [['mic', T('Practise a Speaking conversation', 'Speaking suhbatini mashq qilish'), T('Ask me Speaking Part 1 questions one by one and correct my answers.', 'Menga Speaking Part 1 savollarini bittadan bering va javoblarimni tuzating.')],
    ['pen-line', T('Find ideas for an essay', 'Essega gʻoya topish'), T('Give me three ideas for an essay about living in a big city.', 'Katta shaharda yashash haqidagi essega uchta gʻoya bering.')],
    ['ruler', T('Understand a grammar rule', 'Grammatika qoidasini tushunish'), T('Explain the difference between Present Perfect and Past Simple.', 'Present Perfect va Past Simple farqini tushuntiring.')],
    ['languages', T('Learn how to use a word', 'Soʻzni ishlatishni oʻrganish'), T('How do I use the word "although"? Give me two examples.', '“Although” soʻzini qanday ishlataman? Ikkita misol bering.')]];
  const top = () => `<button type="button" data-go="home">← ${T('Home', 'Bosh sahifa')}</button>`;

  /* ---------- coming soon ---------- */
  function soon() {
    ev('aichat_soon');
    A().innerHTML = `<div class="aiw">${top()}<div class="card aisoon"><span class="aiic">${I('sparkles')}</span><span class="aitag">${T('Coming soon', 'Tez orada')}</span><h1>${T('AI assistant', 'AI yordamchi')}</h1>
      <p>${T('You will write any question about your preparation and get an answer at once. It is a program, not a teacher. It does not work yet, we are preparing it.', 'Tayyorgarlik boʻyicha istalgan savolingizni yozasiz va shu zahoti javob olasiz. Bu ustoz emas, dastur. Hozircha ishlamaydi, tayyorlayapmiz.')}</p>
      <h2>${T('It will help you to', 'Nimalarda yordam beradi')}</h2><ul class="aili">${IDEAS().map(x => `<li>${I(x[0])}<span>${x[1]}</span></li>`).join('')}</ul>
      <h2>${T('Until then', 'Ungacha')}</h2><div class="row"><button type="button" class="pri big" data-go="learn">${T('Practise Speaking', 'Speaking mashq qilish')}</button><button type="button" class="big" data-go="writing">${T('Write and get feedback', 'Writing yozib, feedback olish')}</button></div></div></div>`;
  }

  /* ---------- the chat ---------- */
  let S = null; /* {sid, L:[{r,t,x}], ctx, left, cap, busy} */
  const key = sid => 'mls_aichat_' + sid;
  const load = sid => { try { const L = JSON.parse(sessionStorage.getItem(key(sid))); return Array.isArray(L) ? L.filter(m => m && typeof m.t === 'string').slice(-30) : [] } catch (e) { return [] } };
  const save = s => { try { sessionStorage.setItem(key(s.sid), JSON.stringify(s.L.slice(-30))) } catch (e) { } };
  const E = { limit: () => T('Today\'s questions are used up. Come back tomorrow.', 'Bugungi savollar tugadi. Ertaga yana kiring.'), fast: () => T('Too fast. Wait a minute.', 'Juda tez yozyapsiz. Bir daqiqa kuting.'), login: () => T('Please log in again.', 'Iltimos, qaytadan kiring.'), net: () => T('No connection. Your question is still here, send it again.', 'Aloqa yoʻq. Savolingiz saqlandi, qayta yuboring.'), off: () => T('The assistant is resting now. Try later.', 'Yordamchi hozir yopiq. Keyinroq kiring.'), agree: () => T('Open this page again and confirm the note first.', 'Sahifani qayta ochib, avval eslatmani tasdiqlang.') };
  const err = e => (E[e] || (() => T('Busy right now. Try again in a minute.', 'Hozir band. Bir daqiqadan keyin qayta urinib koʻring.')))();
  const left = s => { const e = $('aiN'); if (e) e.textContent = T(`Questions left today: ${s.left}`, `Bugun qolgan savollar: ${s.left}`) };
  function draw(s, wait, bad) {
    const b = $('aiB'); if (!b) return;
    b.innerHTML = (s.L.length ? '' : `<div class="aim a"><p>${T('Hello! I am a program that helps with exam preparation. Ask me anything or choose one:', 'Salom! Men imtihonga tayyorgarlikda yordam beradigan dasturman. Savol yozing yoki bittasini tanlang:')}</p></div><div class="aich">${IDEAS().map((x, i) => `<button type="button" data-ai="q:${i}">${I(x[0])}<span>${x[1]}</span></button>`).join('')}</div>`)
      + s.L.map((m, i) => `<div class="aim ${m.r === 'a' ? 'a' : 'u'}">${m.r === 'a' ? md(m.t) : esc(m.t).replace(/\n/g, '<br>')}</div>${m.r === 'a' && !m.x ? `<button type="button" class="airep" data-ai="rep:${i}">${I('flag')}${T('Report', 'Shikoyat')}</button>` : ''}`).join('')
      + (wait ? `<div class="aim a" role="status"><span class="spin" style="width:18px;height:18px;display:inline-block;vertical-align:middle"></span> ${T('Writing…', 'Yozyapti…')}</div>` : '') + (bad ? `<div class="aim a bad" role="alert"><p>${esc(bad)}</p></div>` : '');
    b.scrollTop = b.scrollHeight;
  }
  async function send(s, t) {
    t = String(t || '').trim(); if (!t || s.busy) return; s.busy = true; const me = ME(), i = $('aiI');
    s.L.push({ r: 'u', t }); if (i) i.value = ''; draw(s, true); ev('aichat_ask');
    const d = await post({ chat: { sid: me.sid, pin: me.pin, lang: LANG() === 'en' ? 'en' : 'uz', ctx: s.ctx || '', msgs: s.L.filter(m => !m.x).slice(-10).map(m => ({ r: m.r, t: m.t })) } });
    s.busy = false; if (d.left != null) s.left = Math.max(0, +d.left || 0);
    if (d.a) { if (d.stop) s.L[s.L.length - 1].x = 1; s.L.push(Object.assign({ r: 'a', t: String(d.a) }, d.stop ? { x: 1 } : {})); save(s) } else s.L.pop();
    if (S !== s || cv() !== 'aichat') return;
    draw(s, false, d.a ? '' : err(d.error)); left(s); const j = $('aiI'); if (!d.a && j && !j.value) j.value = t;
  }
  function page(s) {
    A().innerHTML = `<div class="aiw">${top()}<div class="card aicard"><div class="aihd"><h1>${I('sparkles')}${T('AI assistant', 'AI yordamchi')}</h1><button type="button" class="sm" data-ai="new:1">${T('New chat', 'Yangi suhbat')}</button></div>
      ${s.ctx ? `<p class="note">${T('Ask about the Writing feedback you have just opened.', 'Hozir ochgan Writing feedbackingiz boʻyicha soʻrang.')}</p>` : ''}<div id="aiB" class="aib" role="log" aria-live="polite" tabindex="0" aria-label="${T('Conversation', 'Suhbat')}"></div>
      <form id="aiF"><textarea id="aiI" rows="2" maxlength="1000" placeholder="${T('Write your question', 'Savolingizni yozing')}" aria-label="${T('Question', 'Savol')}"></textarea><button type="submit" class="pri" aria-label="${T('Send', 'Yuborish')}">${I('send')}</button></form>
      <p class="note"><span id="aiN"></span> · ${T('A program answers and it can be wrong. Do not write your phone number, address or password.', 'Javobni dastur yozadi, u adashishi mumkin. Telefon raqam, manzil va parol yozmang.')}</p></div></div>`;
    draw(s); left(s);
    $('aiF').onsubmit = e => { e.preventDefault(); send(s, $('aiI').value) };
    $('aiI').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('aiF').requestSubmit() } };
  }
  function agree(s) {
    A().innerHTML = `<div class="aiw">${top()}<div class="card aisoon"><span class="aiic">${I('sparkles')}</span><h1>${T('Before you start', 'Boshlashdan oldin')}</h1><ul class="aili">
      <li>${I('circle-help')}<span>${T('A computer program answers you, not a person or a teacher. It can be wrong.', 'Sizga odam yoki ustoz emas, kompyuter dasturi javob beradi. U adashishi mumkin.')}</span></li><li>${I('lock')}<span>${T('Do not write your phone number, address, school or password.', 'Telefon raqam, manzil, maktab va parolingizni yozmang.')}</span></li>
      <li>${I('globe')}<span>${T('Your messages go to the OpenAI service to get an answer, without your name. We keep only the number of questions, and an answer if you report it to the admin.', 'Javob olish uchun xabarlaringiz ismingizsiz OpenAI xizmatiga yuboriladi. Bizda faqat savollar soni saqlanadi. Javobdan shikoyat qilsangiz, oʻsha savol va javob adminga koʻrinadi.')}</span></li></ul>
      <button type="button" class="pri big" id="aiY">${T('I am 13 or older, start', 'Yoshim 13 yoki undan katta, boshlash')}</button><button type="button" class="big" data-go="home">${T('I am younger', 'Yoshim kichikroq')}</button></div></div>`;
    $('aiY').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const m = ME(); await rpc('aichat_agree', { p_sid: m.sid, p_pin: m.pin }); if (S === s && cv() === 'aichat') page(s) } catch (x) { b.disabled = false; alertBox(errT(x)) } };
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest && e.target.closest('[data-ai]'), s = S; if (!t || !s || cv() !== 'aichat') return; const [k, v] = t.dataset.ai.split(':');
    if (k === 'q') return send(s, IDEAS()[+v][2]);
    if (k === 'new') { if (s.busy) return; s.L = []; s.ctx = ''; save(s); return page(s) }
    if (k === 'rep') { if (!t.dataset.y) { t.dataset.y = 1; t.textContent = T('Send this question and answer to the admin? Tap again', 'Shu savol va javob adminga yuborilsinmi? Yana bir bosing'); return } t.disabled = true; const m = ME(), q = s.L[+v - 1]; try { await rpc('aichat_report', { p_sid: m.sid, p_pin: m.pin, p_q: q ? q.t : '', p_a: s.L[+v].t }); t.textContent = T('Sent to the admin', 'Adminga yuborildi') } catch (x) { t.disabled = false; alertBox(/too many/.test(x.message) ? T('5 reports a day at most.', 'Kuniga koʻpi bilan 5 ta shikoyat.') : errT(x)) } }
  });

  RV.aichat = async function () {
    if (window.AICHAT_SOON) return soon();
    const me = ME(); if (!me) return go('account'); const s = S = { sid: me.sid, L: load(me.sid), ctx: '', left: 0 }; if (window.__aiCtx) { s.ctx = window.__aiCtx; s.L = []; window.__aiCtx = '' }
    A().innerHTML = `<div class="aiw">${top()}${skel(2)}</div>`; let r;
    try { r = await rpc('aichat_me', { p_sid: me.sid, p_pin: me.pin }) } catch (e) { if (S !== s || cv() !== 'aichat') return; if (noFn(e)) return soon(); A().innerHTML = `<div class="aiw">${top()}<div class="card"><p>${esc(errT(e))}</p><button type="button" class="pri" data-go="aichat">${T('Try again', 'Qayta urinish')}</button></div></div>`; return }
    if (S !== s || cv() !== 'aichat') return; if (!r || !r.on) return soon();
    s.left = +r.left || 0; r.ok ? page(s) : agree(s);
  };

  /* ---------- admin (Marketing tab) ---------- */
  window.aichatAdmin = async function (el) {
    const H = `<h3>${I('sparkles')}${T('AI chat', 'AI suhbat')}</h3>`; let d;
    try { d = await rpc('a_aichat', { pw: tpw() }) } catch (e) { el.innerHTML = H + `<p class="note2">${noFn(e) ? T('Students see "Coming soon". The server part is not installed yet.', 'Oʻquvchilar «Tez orada» yozuvini koʻradi. Server qismi hali oʻrnatilmagan.') : T('Did not load.', 'Yuklanmadi.')}</p>`; return }
    const F = [['free_day', T('Free student, a day', 'Bepul oʻquvchi, kuniga')], ['prem_day', T('Premium student, a day', 'Premium oʻquvchi, kuniga')], ['day_all', T('Everybody, a day', 'Hamma birga, kuniga')], ['month_all', T('Everybody, a month', 'Hamma birga, oyiga')]];
    el.innerHTML = H + `<p class="note2">${window.AICHAT_SOON ? T('Students see "Coming soon" now.', 'Hozir oʻquvchilar «Tez orada» yozuvini koʻradi.') + ' ' : ''}${T('Server switch', 'Serverdagi kalit')}: <b>${d.on ? T('on', 'yoqilgan') : T('off', 'oʻchiq')}</b> · ${T('questions today', 'bugungi savollar')}: ${+d.today} · ${T('this month', 'shu oyda')}: ${+d.month} / ${+d.month_all} · ${T('7 days: students', '7 kunda: oʻquvchi')} ${+d.students7}, ${T('failed', 'xato')} ${+d.fail7}, ${T('refused', 'rad etilgan')} ${+d.stop7}</p>
      <div class="row"><button type="button" class="sm" data-aa="ping">${T('Test the server', 'Serverni sinash')}</button><button type="button" class="sm" data-aa="on">${d.on ? T('Switch off', 'Oʻchirish') : T('Switch on', 'Yoqish')}</button></div><div id="aaR"></div>
      <div class="aafl">${F.map(f => `<label>${f[1]}<input type="number" min="0" data-f="${f[0]}" value="${+d[f[0]]}"></label>`).join('')}<button type="button" class="sm" data-aa="save">${T('Save limits', 'Limitlarni saqlash')}</button></div>
      ${(d.reports || []).map(r => `<div class="chad"><b>${esc(r.name)}</b><details><summary>${T('Reported answer', 'Shikoyat qilingan javob')}</summary><p>${esc(r.q)}</p><p><b>AI:</b> ${esc(r.a)}</p></details><button type="button" class="sm" data-aa="done:${+r.id}">${T('Seen', 'Koʻrdim')}</button></div>`).join('')}`;
    el.onclick = async e => {
      const b = e.target.closest('[data-aa]'); if (!b) return; const [k, v] = b.dataset.aa.split(':'); b.disabled = true;
      if (k === 'ping') { const r = await post({ ping: 1, pw: tpw() }); b.disabled = false; const o = el.querySelector('#aaR'); if (o) o.innerHTML = `<p class="note2">${r.a ? '<b>' + T('It works:', 'Ishlayapti:') + '</b> ' + esc(r.a) : '<b>' + T('It does not work:', 'Ishlamadi:') + '</b> ' + esc({ net: T('the function was not found or there is no internet', 'funksiya topilmadi yoki internet yoʻq'), off: T('the function is not deployed', 'funksiya oʻrnatilmagan'), nokey: T('OPENAI_API_KEY is missing', 'OPENAI_API_KEY qoʻyilmagan'), sql: T('the SQL is not run', 'SQL ishga tushirilmagan'), login: T('log in to the admin panel again', 'admin panelga qayta kiring') }[r.error] || r.error)}</p>`; return }
      const p = k === 'on' ? { on: !d.on } : k === 'done' ? { done: +v } : Object.fromEntries([...el.querySelectorAll('[data-f]')].map(i => [i.dataset.f, Math.round(+i.value) || 0]));
      try { await rpc('a_aichat_set', { pw: tpw(), p_d: p }); aichatAdmin(el) } catch (x) { b.disabled = false; alertBox(T('Did not work. Check the numbers.', 'Bajarilmadi. Sonlarni tekshiring.')) }
    };
  };

  const css = document.createElement('style'); css.textContent = `
.aiw{max-width:760px;margin:0 auto}html .aiw .big{white-space:normal;margin-bottom:10px;height:auto;max-width:100%;min-width:0}.aiw>.card{margin-top:14px}.aisoon h1{margin:14px 0 10px;font-size:28px}.aisoon h2{font-size:18px;margin:22px 0 10px}.aisoon p{font-size:16.5px;line-height:1.55;margin:0}
.aiic{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:16px;background:color-mix(in srgb,var(--acc) 22%,transparent);font-size:28px;vertical-align:middle}.aitag{display:inline-block;margin-left:12px;padding:6px 14px;border-radius:99px;background:#0f2a4a;color:#fff;font-size:14.5px;font-weight:700;vertical-align:middle}html[data-pt=dark] .aitag{background:#3ddc97;color:#0f2a4a}
.aili{list-style:none;margin:0;padding:0;display:grid;gap:10px}.aili li{display:flex;gap:12px;align-items:flex-start;font-size:16px;line-height:1.45}.aili svg.li{flex:none;width:22px;height:22px;margin-top:1px}.aisoon .aili+.big{margin-top:18px}
.aihd{display:flex;align-items:center;justify-content:space-between;gap:10px}.aihd h1{font-size:22px;margin:0;display:flex;gap:8px;align-items:center}.aib{display:flex;flex-direction:column;gap:10px;height:min(56vh,560px);overflow-y:auto;padding:12px 2px;outline-offset:-2px}.aib>*{flex:none}
.aim{max-width:86%;padding:11px 14px;border-radius:16px;font-size:16px;line-height:1.5;overflow-wrap:anywhere;box-sizing:border-box}.aim.u{align-self:flex-end;background:#dbf7e8;color:#0f2a4a;border-bottom-right-radius:5px}html[data-pt=dark] .aim.u{background:#12493a;color:#eafff5}.aim.a{align-self:flex-start;background:color-mix(in srgb,var(--mut) 13%,transparent);border-bottom-left-radius:5px}.aim p{margin:0 0 6px}.aim p:last-child{margin:0}.aim ul{margin:4px 0;padding-left:20px}.aim.bad{border:1px solid var(--red)}
.aich{display:grid;gap:8px}html .aich button{display:flex;gap:10px;align-items:center;justify-content:flex-start;text-align:left;min-height:48px;margin:0;white-space:normal}html .airep{align-self:flex-start;min-height:40px;margin:-6px 0 0;padding:4px 8px;border:0;background:none;box-shadow:none;color:var(--mut);font-size:13.5px;gap:6px}
#aiF{display:flex;gap:8px;align-items:flex-end;margin-top:8px}html #aiI{flex:1;min-width:0;margin:0;font-size:16px;line-height:1.4;padding:11px 13px;border-radius:14px;resize:none;box-sizing:border-box}html #aiF .pri{flex:none;width:52px;min-height:50px;margin:0;padding:0;justify-content:center}.aicard .note{margin:8px 0 0}
.aafl{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:12px}.aafl label{font-size:13.5px;display:grid;gap:4px}.aafl input{width:130px;box-sizing:border-box}`; document.head.appendChild(css);
})();
