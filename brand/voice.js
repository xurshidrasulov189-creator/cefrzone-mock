/* CEFRprep: two friends practise Speaking by voice (2026-12-24, stage 3 of the ranking plan; Islamov approved the picture).
   Loaded on the first visit of view 'voice' (lazy map in index.html): go('voice', 'h:' + handle) asks and invites, go('voice', code) is the talk.
   Data: tools/voice_1224.sql (voice_new, voice_get, voice_do). The server is the clock; this page draws what the server says.
   - The voice goes straight from phone to phone (WebRTC, free STUN servers only find the way). Nothing is recorded in this mode.
   - No direct way between the two networks (there is no paid relay server): mode 'rec'. The speaker's answer is recorded, sent as one clip and deleted after listening.
   - The talk goes on while the student is in the chat with the same friend; any other page switches the microphone off.
   - The questions are written for this page only and are in no Speaking mock (rule: every task is different). */
(function () {
  if (window.SITE !== 'prep' || !window.RANK) return;
  const { av, nm, E } = window.RANK;
  const I = n => window.LI ? LI(n) : '';
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const call = (fn, p, ms) => { const m = ME(); return within(rpc(fn, Object.assign({ p_sid: m.sid, p_pin: m.pin }, p)), ms || 10000).then(r => { if (!r || typeof r !== 'object') throw new Error('server'); return r }) };
  const noFn = e => /could not find|schema cache|PGRST202|does not exist/i.test(String(e && e.message || e));
  const ev = n => { try { if (window.prepEv) prepEv(n) } catch (e) { } };
  const first = n => String(n || '').split(' ')[0];
  const $ = i => document.getElementById(i), A = () => $('app');
  const ms = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  const Q = [
    ['Describe a time when you repaired something by yourself.', 'What was broken?', 'How did you repair it?', 'How did you feel when it worked again?'],
    ['Describe a teacher who made a subject interesting for you.', 'What subject was it?', 'What did this teacher do differently?', 'What do you still remember from the lessons?'],
    ['Describe a book that you found hard to stop reading.', 'What was it about?', 'When did you read it?', 'Who would you recommend it to?'],
    ['Describe a time when you had to apologise to someone.', 'What had happened?', 'What did you say?', 'How did the other person react?'],
    ['Describe a neighbour you know well.', 'How did you get to know each other?', 'What is this person like?', 'How do you help one another?'],
    ['Describe a skill you would like to learn in the future.', 'What is the skill?', 'Why do you need it?', 'How will you start learning it?'],
    ['Describe a market or shop that you often go to.', 'Where is it?', 'What do you usually buy there?', 'Why do you prefer it to other places?'],
    ['Describe a time when you forgot to do something important.', 'What did you forget?', 'What happened because of it?', 'What do you do now to remember things?'],
    ['Describe a time when you surprised a friend or a relative.', 'Who did you surprise?', 'How did you prepare it?', 'What was their reaction?'],
    ['Describe a film that made you laugh or cry.', 'What is the story?', 'Which moment touched you most?', 'Would you watch it again? Why?'],
    ['Describe a song that means a lot to you.', 'When did you first hear it?', 'What is it about?', 'When do you usually listen to it?'],
    ['Describe an important phone call that you made or received.', 'Who was on the phone?', 'What did you talk about?', 'What changed after the call?'],
    ['Describe the room in your home that you like most.', 'What does it look like?', 'What do you do there?', 'What would you change in it?'],
    ['Describe a street or area in your town that has changed a lot.', 'What was it like before?', 'What is different now?', 'Is the change good or bad? Why?'],
    ['Describe a famous person you would like to meet.', 'Who is this person?', 'What has he or she done?', 'What would you ask?'],
    ['Describe a time when you gave away something that belonged to you.', 'What did you give away?', 'Who did you give it to?', 'Were you sorry about it later?'],
    ['Describe a rule at school or at work that you do not agree with.', 'What is the rule?', 'Why do you think it is wrong?', 'What would be a better rule?'],
    ['Describe a promise that was difficult to keep.', 'What did you promise?', 'Why was it difficult?', 'Did you keep it in the end?'],
    ['Describe a morning when everything went wrong.', 'What went wrong first?', 'How did you deal with it?', 'How did the day end?'],
    ['Describe a school subject that was hard for you.', 'Why was it hard?', 'Who or what helped you?', 'What do you think about it now?'],
    ['Describe a hobby that you gave up.', 'What was the hobby?', 'Why did you stop?', 'Would you like to start again?'],
    ['Describe a job that you would enjoy doing.', 'What would you do every day?', 'What skills does it need?', 'What might be hard about it?'],
    ['Describe a time when you complained about bad service.', 'Where did it happen?', 'What was the problem?', 'How was it solved?'],
    ['Describe a letter or card that you have kept.', 'Who wrote it?', 'What does it say?', 'Why have you kept it?'],
    ['Describe a building that you find beautiful.', 'Where is it?', 'What does it look like?', 'What is it used for?'],
    ['Describe a time when you tried food from another country.', 'What did you eat?', 'Where did you try it?', 'Would you order it again?'],
    ['Describe a time when you found something that another person had lost.', 'What did you find?', 'What did you do with it?', 'Did you meet the owner?'],
    ['Describe a person who speaks a foreign language very well.', 'Who is it?', 'How did he or she learn it?', 'What can you copy from this person?'],
    ['Describe a small business you would like to open.', 'What would you sell or offer?', 'Who would your customers be?', 'What would you need to begin?'],
    ['Describe a time when you borrowed something from someone.', 'What did you borrow?', 'Why did you need it?', 'In what condition did you return it?'],
    ['Describe a historical place that you have visited.', 'Where is it?', 'What did you learn there?', 'Who would enjoy visiting it?'],
    ['Describe an invention that changed the way people live.', 'What is the invention?', 'How did people live without it?', 'Has it brought any problems?']];
  const CR = () => [T('Fluency', 'Ravonlik'), T('Vocabulary', 'Soʻz boyligi'), T('Grammar', 'Grammatika'), T('Pronunciation', 'Talaffuz')];

  /* V = the open talk: code, r = last answer of the server, at = when it came, mic = my MediaStream, pc = connection */
  let V = null, tick = 0;
  const live = v => V === v, here = v => V === v && cv() === 'voice' && $('voW');
  const canLive = () => !!window.RTCPeerConnection;

  /* ---------- microphone ---------- */
  async function mic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomic');
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  }
  const micErr = e => alertBox(e && e.message === 'nomic' ? T('This browser cannot use the microphone. Open the site in Chrome or Safari.', 'Bu brauzer mikrofonni ishlata olmaydi. Saytni Chrome yoki Safarida oching.')
    : e && e.name === 'NotFoundError' ? T('No microphone was found.', 'Mikrofon topilmadi.') : e && e.name === 'NotReadableError' ? T('Another app is using the microphone. Close it and try again.', 'Mikrofonni boshqa ilova ishlatyapti. Uni yopib, qayta urinib koʻring.')
      : T('The microphone is not allowed. Allow it in the settings of the browser or Telegram and try again.', 'Mikrofonga ruxsat yoʻq. Brauzer yoki Telegram sozlamalarida ruxsat bering va qayta urinib koʻring.'));
  const err = e => {
    const m = String(e && e.message || e);
    alertBox(/chat ban/.test(m) ? T('The chat and voice talks are closed for you after a complaint.', 'Shikoyatdan keyin siz uchun chat va ovozli suhbat yopilgan.') : /too many/.test(m) ? T('Too many invitations today. Try tomorrow.', 'Bugun juda koʻp taklif yubordingiz. Ertaga urinib koʻring.')
      : /not friends/.test(m) ? T('You are not friends any more.', 'Siz endi doʻst emassiz.') : T('It did not work. Check the internet.', 'Bajarilmadi. Internetni tekshiring.'));
  };

  /* ---------- how loud each side is: the bars under the names ---------- */
  let ax = null;
  function meter(st) {
    try { ax = ax || new (window.AudioContext || window.webkitAudioContext)(); if (ax.state === 'suspended') ax.resume().catch(() => { }); const n = ax.createAnalyser(); n.fftSize = 64; const s = ax.createMediaStreamSource(st); s.connect(n); return { n, s, b: new Uint8Array(n.frequencyBinCount) } } catch (e) { return null }
  }
  const unmeter = m => { try { m && m.s.disconnect() } catch (e) { } };
  function bars(id, m, on) {
    const e = $(id); if (!e) return; if (m) try { m.n.getByteFrequencyData(m.b) } catch (x) { }
    [...e.children].forEach((b, i) => { const h = on && m ? m.b[1 + i] / 255 : 0; b.style.transform = `scaleY(${Math.max(.13, h).toFixed(2)})` }); e.classList.toggle('on', !!on);
  }

  /* ---------- the direct connection ---------- */
  function unpc(v) { const c = v.pc; v.pc = null; if (!c) return; clearTimeout(c.t); try { c.p.ontrack = c.p.onconnectionstatechange = null; c.p.close() } catch (e) { } }
  const gathered = p => new Promise(ok => { if (p.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); ok() } }) });
  async function connect(v, r) {
    if (v.pc && v.pc.gen === r.gen) return; unpc(v);
    if (!canLive()) return act(v, { a: 'rec', gen: r.gen });
    let p; try { p = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }) } catch (e) { return act(v, { a: 'rec', gen: r.gen }) }
    const c = v.pc = { p, gen: r.gen, set: false }, ok = () => live(v) && v.pc === c;
    v.mic.getTracks().forEach(t => p.addTrack(t, v.mic));
    p.ontrack = e => { if (!ok() || e.track.kind !== 'audio') return; const s = e.streams[0] || new MediaStream([e.track]); v.au.srcObject = s; v.au.play().catch(() => { v.mute = true; draw(v, 1) }); unmeter(v.m2); v.m2 = meter(s) };
    p.onconnectionstatechange = () => {
      if (!ok()) return; const st = p.connectionState; clearTimeout(c.t); head(v);
      if (st === 'connected') { c.up = true; act(v, { a: 'live', gen: c.gen }); ev('voice_live') }
      else if (c.up && st === 'failed') act(v, { a: 're', gen: c.gen }); else if (c.up && st === 'disconnected') c.t = setTimeout(() => { if (ok()) act(v, { a: 're', gen: c.gen }) }, 6000);
    };
    /* a small line between the phones: "something has changed, ask the server" */
    const line = d => { c.d = d; d.onmessage = () => { if (ok() && !v.dq) v.dq = setTimeout(() => { v.dq = 0; poll(v) }, Math.max(0, 1000 - (Date.now() - v.sent))) } }; /* at most one question a second */
    if (r.a) line(p.createDataChannel('p')); else p.ondatachannel = e => line(e.channel);
    if (r.a) try { await p.setLocalDescription(await p.createOffer()); await gathered(p); if (ok()) act(v, { a: 'sdp', gen: c.gen, s: p.localDescription.sdp }) } catch (e) { if (ok()) act(v, { a: 'rec', gen: c.gen }) }
  }
  async function answer(v, r) {
    const c = v.pc; if (!c || c.gen !== r.gen || c.set || !r.sdp) return; c.set = true; const ok = () => live(v) && v.pc === c;
    try {
      await c.p.setRemoteDescription({ type: r.a ? 'answer' : 'offer', sdp: r.sdp });
      if (!r.a) { await c.p.setLocalDescription(await c.p.createAnswer()); await gathered(c.p); if (ok()) act(v, { a: 'sdp', gen: c.gen, s: c.p.localDescription.sdp }) }
    } catch (e) { if (ok()) act(v, { a: 'rec', gen: c.gen }) }
  }

  /* ---------- no direct connection: the answer is recorded and sent ---------- */
  function rec(v, r) {
    if (v.rec || !window.MediaRecorder) return; const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(m => { try { return MediaRecorder.isTypeSupported(m) } catch (e) { return false } });
    let m; try { m = new MediaRecorder(v.mic, Object.assign({ audioBitsPerSecond: 24000 }, mt ? { mimeType: mt } : {})) } catch (e) { return }
    const c = v.rec = { m, L: [], turn: r.turn, t0: Date.now() }; m.ondataavailable = e => { if (e.data && e.data.size) c.L.push(e.data) };
    m.onstop = async () => {
      if (!live(v) || c.off) { if (v.rec === c) v.rec = null; return } c.bl = new Blob(c.L, { type: String(m.mimeType || mt || 'audio/webm').split(';')[0] }); sendClip(v, c);
    };
    m.start(1000);
  }
  async function sendClip(v, c) {
    v.up = 'wait'; draw(v, 1);
    try {
      const b = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = no; f.readAsDataURL(c.bl) });
      const r = await call('voice_do', { p_code: v.code, p_d: { a: 'clip', s: b, mime: c.bl.type } }, 40000); if (!live(v)) return; v.up = ''; v.rec = null; take(v, r);
    } catch (e) { if (!live(v)) return; if (v.r.ph === 'talk') { v.up = 'bad'; draw(v, 1) } else { v.up = ''; v.rec = null } }
  }
  function unrec(v) { const c = v.rec; if (!c) return; c.off = true; v.rec = null; v.up = ''; try { if (c.m.state !== 'inactive') c.m.stop() } catch (e) { } }

  /* ---------- talking to the server ---------- */
  async function act(v, d) {
    if (!live(v)) return;
    v.fl++; v.ver++; const ver = v.ver;
    try { const r = await call('voice_do', { p_code: v.code, p_d: d }).finally(() => { v.fl-- }); if (!live(v)) return; if (ver < v.ok) return true; v.ok = ver; if (r.pts) v.pts = r.pts; take(v, r); try { v.pc && v.pc.d && v.pc.d.readyState === 'open' && v.pc.d.send('1') } catch (e) { } return true }
    catch (e) { if (!live(v)) return; if (/not friends|chat ban/.test(e.message)) { stop(); go('friends'); err(e); return } if (d.a !== 'sdp' && d.a !== 'live') { if (here(v)) err(e) } else { clearTimeout(v.rt); v.rt = setTimeout(() => { if (v.r.gen === d.gen) act(v, d) }, 1500) } }
  }
  const need = v => v.in && v.r.ph === 'play' && !v.r.my && v.clip !== v.r.turn && v.ct < 3;
  const pace = r => r.ph === 'conn' ? 1000 : r.ph === 'wait' ? 2500 : r.ph === 'rate' ? 5000 : r.mode === 'live' ? 3000 : 2000;
  async function poll(v) {
    if (!live(v)) return; clearTimeout(v.t); if (v.busy) { v.again = 1; return } v.busy = true; v.sent = Date.now(); const ver = v.ver, r = v.r, p = {};
    try {
      if (r.ph === 'conn' && v.pc && !v.pc.set) p.sdp = r.gen; if (need(v)) { p.clip = r.turn; v.ct++ }
      const x = await call('voice_get', { p_code: v.code, p_d: p }, p.clip != null ? 40000 : 10000); if (!live(v)) return; v.off = false; if (v.ver !== ver || v.fl) v.at0 = Date.now(); /* asked before my own action: too old */ else take(v, x);
    } catch (e) { if (!live(v)) return; if (/not friends|not found/.test(e.message)) { stop(); if (cv() === 'voice') go('friends'); err(e); return } v.off = true; head(v); if (p.clip != null) draw(v, 1) }
    finally { v.busy = false }
    if (!live(v) || v.r.ph === 'end') return; if (v.again) { v.again = 0; return poll(v) }
    clearTimeout(v.t); v.t = setTimeout(() => poll(v), need(v) ? v.ct ? 2000 : 100 : pace(v.r)); /* the clip is ready: fetch it now */
  }
  function take(v, r) {
    const o = v.r; if (r.p) { v.p = r.p; v.me = r.me } v.r = r; v.at = v.at0 = Date.now(); if (!o || o.ph !== r.ph || o.turn !== r.turn) v.ch = Date.now();
    if (r.clip) { v.clip = r.turn; try { const b = atob(r.clip), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++)u[i] = b.charCodeAt(i); v.src = URL.createObjectURL(new Blob([u], { type: r.mime })) } catch (e) { v.ct = 3 } delete r.clip }
    if (v.in) {
      if (r.ph === 'wait' && r.oin && r.on && !v.re) { v.re = 1; setTimeout(() => { v.re = 0 }, 3000); act(v, { a: 'in' }) }
      if (r.ph === 'conn') { unrec(v); connect(v, r); if (r.sdp) answer(v, r) }
      if (r.mode === 'rec') { unpc(v); if (v.mt) { v.mt = false; hear(v) } } /* the button is off in this mode */
      if (r.mode === 'rec' && r.ph === 'talk' && r.my) rec(v, r); else if (v.rec && v.rec.turn !== r.turn || v.rec && r.ph === 'prep') unrec(v);
      if (v.rec && r.ph === 'talk' && r.left <= 0 && v.rec.m.state === 'recording') v.rec.m.stop();
      if (r.ph === 'talk' && o.ph === 'prep' || r.ph === 'prep' && o.ph !== 'prep') try { if (window.prepTap) prepTap('tap') } catch (e) { }
    }
    if (r.ph === 'rate' || r.ph === 'end') quiet(v);
    const k = JSON.stringify([r.ph, r.mode, r.my, r.turn, r.gen, r.q, r.in, r.oin, r.mine, r.his, v.src && v.clip]); if (k !== v.key) { v.key = k; draw(v) } else head(v);
  }

  /* ---------- drawing ---------- */
  const left = v => Math.max(0, v.r.left - Math.floor((Date.now() - v.at) / 1000));
  function head(v) {
    if (!here(v)) return; const r = v.r, n = E(first(v.p.nm)), c = $('voC'); if (!c) return;
    const S = v.off ? ['r', T('No internet, trying again…', 'Internet yoʻq, qayta ulanyapti…')] : r.ph === 'wait' ? ['y', T('Waiting', 'Kutilmoqda')] : r.ph === 'rate' || r.ph === 'end' ? ['g', T('Finished', 'Tugadi')]
      : !r.on ? ['r', T(`${n} has left, waiting…`, `${n} chiqib ketdi, kutyapmiz…`)] : r.ph === 'conn' ? ['y', T('Connecting…', 'Ulanyapti…')] : r.mode === 'rec' ? ['y', T('Voice message mode', 'Ovozli xabar rejimi')] : v.pc && v.pc.p.connectionState !== 'connected' ? ['y', T('Weak connection', 'Aloqa sust')] : ['g', T('Good connection', 'Aloqa yaxshi')];
    c.className = 'voc ' + S[0]; c.lastChild.textContent = S[1].replace(/&#?\w+;/g, ''); const b = $('voN'); if (b) { b.hidden = !r.n; b.textContent = r.n }
    clock(v);
  }
  function clock(v) {
    const r = v.r, t = $('voT'), l = $('voL'), run = ['conn', 'prep', 'talk', 'play'].includes(r.ph); if (t) t.textContent = run ? ms(r.for + Math.floor((Date.now() - v.at) / 1000)) : '';
    if (l) { const s = left(v); l.textContent = T(ms(s) + ' left', ms(s) + ' qoldi'); l.classList.toggle('low', s <= 10) }
  }
  const btn = (k, i, t, o) => `<button type="button" class="vob${o && o.c ? ' ' + o.c : ''}" data-vo="${k}"${o && o.d ? ' disabled' : ''}${o && 'p' in o ? ` aria-pressed="${o.p}"` : ''}><i>${I(i)}${k === 'chat' ? '<em id="voN" hidden></em>' : ''}</i><small>${t}</small></button>`;
  function who(v, mine) {
    const r = v.r, p = mine ? v.me : v.p, sp = r.my === mine, t = r.ph === 'talk' ? (sp ? mine ? T('You are speaking', 'Gapiryapsiz') : T('Speaking', 'Gapiryapti') : mine ? T('You are listening', 'Tinglayapsiz') : T('Listening', 'Tinglayapti'))
      : r.ph === 'prep' ? (sp ? mine ? T('Get ready', 'Tayyorlaning') : T('Getting ready', 'Tayyorlanyapti') : T('Next', 'Keyingi navbat')) : r.ph === 'play' ? (sp ? T('Answer sent', 'Javob yuborildi') : mine ? T('You are listening', 'Tinglayapsiz') : T('Listening', 'Tinglayapti')) : r.ph === 'wait' && !(mine ? r.in : r.oin) ? T('Not here yet', 'Hali kirmadi') : '';
    return `<div class="vop${r.ph === 'talk' && sp ? ' sp' : ''}">${av(Object.assign({}, p, { on: false }), 84)}<div>${nm(mine ? T('You', 'Siz') : p.nm, p.t)}</div><small>${t}</small><span class="vow" id="${mine ? 'voM' : 'voO'}" aria-hidden="true">${'<b></b>'.repeat(15)}</span></div>`;
  }
  function body(v) {
    const r = v.r, n = E(first(v.p.nm)), q = Q[r.q % Q.length];
    if (r.ph === 'wait') return !v.in ? `<div class="voq"><h2>${r.a ? T('Your room is ready', 'Xonangiz tayyor') : T(`${n} is calling you to Speaking`, `${n} sizni Speakingga chaqiryapti`)}</h2><p>${T('One question each: 1 minute to prepare, up to 2 minutes to speak. Then you give marks to each other. About 7 minutes.', 'Har biringizga bittadan savol: 1 daqiqa tayyorgarlik, 2 daqiqagacha javob. Keyin bir-biringizga baho berasiz. Taxminan 7 daqiqa.')}</p><button type="button" class="pri big" data-vo="in">${I('mic')}${T('Turn on the microphone and enter', 'Mikrofonni yoqib kirish')}</button></div>`
      : `<div class="voq"><h2>${T(`Waiting for ${n}`, `${n} kutilmoqda`)}</h2><p>${T('The invitation is in your chat. A friend who is not on the site now will not see it, so send it by Telegram too.', 'Taklif chatingizga tushdi. Doʻstingiz hozir saytda boʻlmasa, uni koʻrmaydi. Telegramda ham yuborib qoʻying.')}</p><button type="button" class="pri big" data-vo="tg">${I('send')}${T('Send by Telegram', 'Telegramda yuborish')}</button></div><p class="von">${T('Keep this page open. The talk starts by itself when your friend enters.', 'Bu sahifani yopmang. Doʻstingiz kirishi bilan suhbat oʻzi boshlanadi.')}</p>`;
    if (r.ph !== 'rate' && r.ph !== 'end' && !v.in) return `<div class="voq"><h2>${T('The talk is going on', 'Suhbat davom etyapti')}</h2><button type="button" class="pri big" data-vo="in">${I('mic')}${T('Turn on the microphone and come back', 'Mikrofonni yoqib qaytish')}</button></div>`;
    if (r.ph === 'conn') return `<div class="voq"><h2>${T('Connecting you…', 'Sizlarni ulayapmiz…')}</h2><p>${T('It takes up to 25 seconds. If a direct call is not possible on this internet, you will go on with recorded answers.', '25 soniyagacha vaqt oladi. Internetingizda toʻgʻridan-toʻgʻri ulanib boʻlmasa, javoblarni yozib yuborish bilan davom etasiz.')}</p></div>`;
    if (r.ph === 'rate' || r.ph === 'end') return marks(v);
    const card = `<div class="voq"><div class="vor"><span>Speaking · Part 2</span><b id="voL"></b></div><h2 lang="en">${E(q[0])}</h2><ul lang="en">${q.slice(1).map(x => `<li>${E(x)}</li>`).join('')}</ul>`;
    const nx = r.turn === 0 ? T('Then it is the other one’s turn. After that you give marks to each other.', 'Keyin navbat almashadi, oxirida bir-biringizga baho berasiz.') : T('After this you give marks to each other.', 'Shundan keyin bir-biringizga baho berasiz.');
    const rm = r.mode === 'rec' ? T('No direct call on this internet, so answers are recorded and sent. ', 'Bu internetda toʻgʻridan-toʻgʻri ulanib boʻlmadi, shuning uchun javob yozib yuboriladi. ') : '';
    if (r.ph === 'prep') return card + (r.my ? `<button type="button" class="pri big" data-vo="start">${I('mic')}${T('I am ready, start', 'Tayyorman, boshlayman')}</button></div><p class="von">${rm}${T('When the time is up, your answer starts by itself.', 'Vaqt tugasa, javobingiz oʻzi boshlanadi.')}</p>` : `</div><p class="von">${rm}${T(`${n} is preparing. ${nx}`, `${n} tayyorlanyapti. ${nx}`)}</p>`);
    if (r.ph === 'talk') return card + (v.up === 'wait' ? `<p class="voup">${T('Sending your answer…', 'Javobingiz yuborilyapti…')}</p></div>` : v.up === 'bad' ? `<button type="button" class="pri big" data-vo="again">${I('triangle-alert')}${T('Not sent. Send again', 'Yuborilmadi. Qayta yuborish')}</button></div>` : r.my ? `<button type="button" class="pri big" data-vo="done">${I('circle-check')}${T('I have finished', 'Javobimni tugatdim')}</button></div>` : `</div><p class="von">${r.mode === 'rec' ? T(`${n} is recording the answer. You will hear it in a moment.`, `${n} javobini yozyapti. Birozdan keyin eshitasiz.`) : T(`Listen carefully: you will give a mark. ${nx}`, `Diqqat bilan tinglang, baho berasiz. ${nx}`)}</p>`);
    return card + (r.my ? `</div><p class="von">${T(`${n} is listening to your answer. ${nx}`, `${n} javobingizni tinglayapti. ${nx}`)}</p>` : v.ct > 2 && !v.src ? `<p class="voup">${T('The answer could not be loaded.', 'Javobni yuklab boʻlmadi.')}</p><button type="button" class="pri big" data-vo="done">${T('Go on', 'Davom etish')}</button></div>` : v.src ? `<audio id="voA" controls src="${v.src}"></audio><button type="button" class="pri big" data-vo="done">${I('circle-check')}${T('I have listened', 'Tinglab boʻldim')}</button></div>` : `<p class="voup">${T('Loading the answer…', 'Javob yuklanyapti…')}</p></div>`);
  }
  function marks(v) {
    const r = v.r, n = E(first(v.p.nm)), can = r.osec >= 15 && !r.mine && r.ph === 'rate';
    const give = `<div class="voq"><h2>${T(`How did ${n} speak?`, `${n} qanday gapirdi?`)}</h2><p>${T('1 is weak, 5 is excellent.', '1 sust, 5 aʼlo.')}</p>${CR().map((c, i) => `<div class="vog" role="group" aria-label="${c}"><span>${c}</span><div>${[1, 2, 3, 4, 5].map(k => `<button type="button" data-g="${i}:${k}" aria-pressed="${v.g[i] === k}">${k}</button>`).join('')}</div></div>`).join('')}<button type="button" class="pri big" data-vo="rate"${v.g.every(Boolean) ? '' : ' disabled'}>${T('Send the marks', 'Bahoni yuborish')}</button></div>`;
    const got = !r.sec && !r.osec ? `<h2>${T('There was no talk', 'Suhbat boʻlmadi')}</h2><p>${T('The invitation is over or was cancelled.', 'Taklif muddati oʻtgan yoki bekor qilingan.')}</p>` : r.his ? `<h2>${T(`Marks from ${n}`, `${n} bergan baho`)}</h2>${CR().map((c, i) => `<div class="vos"><span>${c}</span><i><b style="width:${+r.his[i] * 20}%"></b></i><em>${+r.his[i]}/5</em></div>`).join('')}`
      : r.sec < 15 ? `<h2>${T('The talk is over', 'Suhbat tugadi')}</h2><p>${T('You spoke less than 15 seconds, so there is no mark this time.', 'Siz 15 soniyadan kam gapirdingiz, shuning uchun bu safar baho yoʻq.')}</p>` : r.ph === 'rate' ? `<h2>${T('Thank you!', 'Rahmat!')}</h2><p>${T(`${n} has not given a mark yet. It appears here.`, `${n} hali baho bermadi. Baho shu yerda chiqadi.`)}</p>` : `<h2>${T('The talk is over', 'Suhbat tugadi')}</h2><p>${T(`${n} gave no mark.`, `${n} baho bermadi.`)}</p>`;
    return can ? give : `<div class="voq">${got}${r.sec ? `<p class="vosec">${T(`You spoke for ${ms(r.sec)}.`, `Siz ${ms(r.sec)} gapirdingiz.`)}${v.pts ? ' ' + T(`+${+v.pts} points.`, `+${+v.pts} ball.`) : ''}</p>` : ''}<button type="button" class="pri big" data-go="voice" data-id="h:${v.r.h}">${I('repeat')}${T('Once more', 'Yana bir marta')}</button><button type="button" class="big" data-go="chat" data-id="${v.r.h}">${I('message-circle')}${T('Go to the chat', 'Chatga oʻtish')}</button>${r.oin && r.in ? `<button type="button" class="big frred" data-vo="report">${I('flag')}${T('Report', 'Shikoyat qilish')}</button>` : ''}</div>`;
  }
  function draw(v, only) {
    if (!here(v)) return pill(); const r = v.r, run = ['conn', 'prep', 'talk', 'play'].includes(r.ph) && v.in, W = $('voW'), y = W.scrollTop;
    W.innerHTML = `<div class="voh"><span class="voc" id="voC"><i></i><span></span></span><b id="voT"></b></div><div class="vo2">${who(v, true)}${who(v, false)}</div>${v.mute ? `<button type="button" class="pri big vomu" data-vo="sound">${I('volume-2')}${T('Turn on the sound', 'Ovozni yoqish')}</button>` : ''}${body(v)}
      <div class="vof">${run ? btn('mic', 'mic', v.mt ? T('Off', 'Oʻchiq') : T('Microphone', 'Mikrofon'), { p: !v.mt, c: v.mt ? 'off' : '', d: r.mode === 'rec' }) + btn('chat', 'message-circle', T('Write', 'Yozish')) + btn('q', 'repeat', T('New question', 'Boshqa savol'), { d: !(r.ph === 'prep' && r.my && r.qn < 5) }) + btn('end', 'x', T('Finish', 'Tugatish'), { c: 'red' }) : btn('leave', 'x', r.ph === 'wait' ? T('Cancel', 'Bekor qilish') : T('Close', 'Yopish'), { c: 'red' })}</div>`;
    W.scrollTop = only ? y : 0; head(v); const a = $('voA'); if (a) a.play().catch(() => { });
  }
  document.addEventListener('click', e => {
    const v = V; if (!v || cv() !== 'voice') return; const g = e.target.closest && e.target.closest('[data-g]');
    if (g) { const [i, k] = g.dataset.g.split(':'); v.g[+i] = +k; g.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === g)); const s = document.querySelector('[data-vo=rate]'); if (s) s.disabled = !v.g.every(Boolean); return }
    const t = e.target.closest && e.target.closest('[data-vo]'); if (!t || t.disabled) return; const k = t.dataset.vo; if ((k === 'start' || k === 'done') && Date.now() - v.ch < 1500) return; /* a double tap must not answer the next question too */
    if (k === 'in') { t.disabled = true; enter(v).catch(x => { t.disabled = false; micErr(x) }) }
    else if (k === 'mic') { v.mt = !v.mt; hear(v); draw(v, 1) }
    else if (k === 'sound') { v.mute = false; v.au.play().catch(() => { }); draw(v, 1) }
    else if (k === 'chat') go('chat', v.r.h);
    else if (k === 'tg') tg(v);
    else if (k === 'again') sendClip(v, v.rec);
    else if (k === 'done' && v.rec && v.r.my) { if (v.rec.m.state === 'recording') { t.disabled = true; v.rec.m.stop() } }
    else if (k === 'done' && v.r.mode === 'rec' && v.r.my) alertBox(T('This browser cannot record. Open the site in Chrome or Safari.', 'Bu brauzer ovoz yoza olmaydi. Saytni Chrome yoki Safarida oching.'));
    else if (k === 'start' || k === 'q' || k === 'done') { t.disabled = true; act(v, { a: k }).then(o => { if (!o && t.isConnected) t.disabled = false }) }
    else if (k === 'rate') { t.disabled = true; ev('voice_rate'); act(v, { a: 'rate', r: v.g }).then(o => { if (!o && t.isConnected) t.disabled = false }) }
    else if (k === 'report') report(v);
    else if (k === 'end') sure(v);
    else if (k === 'leave') { const h = v.r.h; if (v.r.ph === 'wait' && v.r.a) call('voice_do', { p_code: v.code, p_d: { a: 'end' } }).catch(() => { }); stop(); go('chat', h) }
  });
  function sure(v) {
    const o = RANK.open(`<h2>${T('Finish the talk?', 'Suhbat tugatilsinmi?')}</h2><p class="note">${T('It ends for both of you.', 'Suhbat ikkalangiz uchun ham tugaydi.')}</p><button type="button" class="big frred" id="voY">${T('Finish', 'Tugatish')}</button><button type="button" class="big" data-rkx>${T('Go on', 'Davom etish')}</button>`, 'sh', T('Finish', 'Tugatish'));
    o.querySelector('#voY').onclick = () => { RANK.shut(); act(v, { a: 'end' }) };
  }
  function report(v) {
    const n = v.p.nm; loadMod('chat').then(() => { if (here(v)) chatReport(v.r.h, n, 'voice') }).catch(err);
  }
  function tg(v) {
    const u = 'https://t.me/share/url?url=' + encodeURIComponent(location.origin + location.pathname.replace(/[^/]*$/, '') + '?voice=' + v.code + '&src=dost') + '&text=' + encodeURIComponent(T('Let’s practise Speaking together, I am waiting for you.', 'Kel, birga Speaking qilamiz, seni kutyapman.'));
    if (!(typeof tgOpen === 'function' && tgOpen(u))) window.open(u, '_blank', 'noopener');
  }
  const hear = v => { if (v.mic) v.mic.getAudioTracks().forEach(t => { t.enabled = !v.mt }) };
  async function enter(v) {
    if (v.ent) return; v.ent = true; let s; try { s = v.mic || await mic() } finally { v.ent = false } if (!live(v)) { s.getTracks().forEach(t => t.stop()); return }
    v.mic = s; hear(v); if (!v.m1) v.m1 = meter(s); v.au.play().catch(() => { }); lock(v); v.in = true;
    s.getAudioTracks().forEach(t => t.onended = () => { if (live(v) && v.in && !['rate', 'end'].includes(v.r.ph)) { v.in = false; v.mic = null; unmeter(v.m1); v.m1 = null; draw(v) } });
    draw(v); if (!await act(v, { a: 'in' }) && live(v)) { v.in = false; quiet(v); draw(v) }
  }
  const lock = v => { try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { if (live(v) && !v.lk) v.lk = l; else l.release() }).catch(() => { }) } catch (e) { } };
  document.addEventListener('visibilitychange', () => { const v = V; if (document.hidden || !v) return; if (v.lk && v.lk.released) v.lk = null; if (v.in && !v.lk) lock(v); poll(v) });

  /* microphone, connection and screen lock off; the marks stay on the screen */
  function quiet(v) {
    unpc(v); unrec(v); if (v.mic) { v.mic.getTracks().forEach(t => { t.onended = null; t.stop() }); v.mic = null } unmeter(v.m1); unmeter(v.m2); v.m1 = v.m2 = null; v.au.srcObject = null; if (v.lk) { try { v.lk.release() } catch (e) { } v.lk = null }
  }
  function stop() { const v = V; if (!v) return; V = null; [v.t, v.rt, v.dq].forEach(clearTimeout); clearInterval(tick); quiet(v); if (v.src) URL.revokeObjectURL(v.src); pill() }
  function pill() { /* "back to Speaking" over the chat */
    let e = $('voPill'); const v = V; if (!v || !v.in || cv() !== 'chat' || v.r.ph === 'end' || v.r.ph === 'rate' && (v.r.mine || v.r.osec < 15)) { if (e) e.remove(); return }
    if (!e) { e = document.createElement('button'); e.id = 'voPill'; e.type = 'button'; document.body.appendChild(e); e.onclick = () => go('voice', V && V.code) }
    e.innerHTML = I(v.r.ph === 'rate' ? 'star' : 'mic') + (v.r.ph === 'rate' ? T('Give your friend a mark', 'Doʻstingizga baho bering') : v.r.ph === 'prep' && v.r.my ? T('Your turn: back to Speaking', 'Navbat sizniki: Speakingga qaytish') : T('Back to Speaking', 'Speakingga qaytish'));
  }
  if (window.onRoute) onRoute((c, i) => { const v = V; if (!v) return; if (c === 'voice' || c === 'chat' && v.in && String(i || '').startsWith(v.r.h)) return pill(); stop() }, true);
  window.addEventListener('pagehide', () => { const v = V; if (v) quiet(v) });

  function start(code) {
    const v = V = { code, r: null, g: [0, 0, 0, 0], ct: 0, fl: 0, ver: 0, ok: 0, sent: 0, ch: 0, at0: Date.now(), au: new Audio() }; v.au.autoplay = true; v.au.setAttribute('playsinline', ''); clearInterval(tick);
    tick = setInterval(() => {
      if (!live(v) || !v.r) return;
      if (v.in && Date.now() - v.at0 > 45e3 && !['rate', 'end'].includes(v.r.ph)) { v.in = false; quiet(v); draw(v); return } /* no word from the server: microphone off */
      if (v.rec && v.rec.m.state === 'recording' && left(v) <= 0) v.rec.m.stop(); if (!here(v)) return; const t = v.r.ph === 'talk';
      bars('voM', v.m1, t && v.r.my && !v.mt); bars('voO', v.m2, t && !v.r.my); if (++v.i % 4 === 0) clock(v);
    }, 120); v.i = 0; return v;
  }
  const shell = h => { A().innerHTML = `<div class="vo" id="voW">${h}</div>` };
  const fail = (t, b) => shell(`<div class="voq vomid"><h2>${t}</h2>${b || ''}<button type="button" class="big" data-go="friends">${T('Friends', 'Doʻstlar')}</button></div>`);
  RV.voice = async function (id) {
    id = String(id || sessionStorage.getItem('mls_vo') || ''); const h = (/^h:([0-9a-f]{20})$/.exec(id) || [])[1];
    if (h && V && V.in && V.r.h === h && !['rate', 'end'].includes(V.r.ph)) return go('voice', V.code); /* this talk is still going on */
    if (h) {
      stop(); const n = 'voAsk';
      shell(`<div class="voq vomid"><h2>${T('Speaking with a friend', 'Doʻst bilan Speaking')}</h2><ul class="voli"><li>${T('You both hear each other, like on the phone.', 'Telefondagidek bir-biringizni eshitasiz.')}</li><li>${T('One question each: 1 minute to prepare, up to 2 minutes to speak.', 'Har biringizga bittadan savol: 1 daqiqa tayyorgarlik, 2 daqiqagacha javob.')}</li><li>${T('Then you give marks to each other. About 7 minutes.', 'Keyin bir-biringizga baho berasiz. Taxminan 7 daqiqa.')}</li></ul><button type="button" class="pri big" id="${n}">${I('mic')}${T('Turn on the microphone and invite', 'Mikrofonni yoqib, taklif qilish')}</button><button type="button" class="big" data-go="chat" data-id="${h}">${T('Back', 'Orqaga')}</button></div>`);
      $(n).onclick = async e => {
        const b = e.currentTarget; b.disabled = true; let s; try { s = await mic() } catch (x) { b.disabled = false; return micErr(x) }
        const off = () => s.getTracks().forEach(t => t.stop()); if (!b.isConnected) return off();
        try { const r = await call('voice_new', { p_h: h }); if (!b.isConnected) return off(); ev('voice_new'); const v = start(r.code); v.mic = s; v.auto = 1; go('voice', r.code) } catch (x) { off(); b.disabled = false; if (noFn(x)) fail(T('Voice Speaking is being switched on. Come back a little later.', 'Ovozli Speaking ishga tushirilmoqda. Birozdan keyin kiring.')); else err(x) }
      }; return;
    }
    if (!/^[0-9a-f]{20}$/.test(id)) return go('friends'); try { sessionStorage.setItem('mls_vo', id) } catch (e) { } /* a reload comes back to the same talk */
    if (V && V.code === id && V.r) { shell(''); V.key = ''; draw(V); return poll(V) } /* back from the chat */
    let v = V && V.code === id ? V : null; if (!v) { stop(); v = start(id) } shell(`<div class="voq vomid">${skel(2)}</div>`);
    let r; try { r = await call('voice_get', { p_code: id, p_d: { p: 1 } }) } catch (e) {
      if (!live(v)) return; stop(); if (cv() !== 'voice') return;
      return fail(noFn(e) ? T('Voice Speaking is being switched on. Come back a little later.', 'Ovozli Speaking ishga tushirilmoqda. Birozdan keyin kiring.') : /not found|not friends/.test(e.message) ? T('This talk was not found.', 'Bu suhbat topilmadi.') : /wrong pin/.test(e.message) ? errT(e) : T('Did not load. ', 'Yuklanmadi. ') + E(errT(e)), /not found|not friends|wrong pin/.test(e.message) || noFn(e) ? '' : `<button type="button" class="pri big" data-go="voice" data-id="${id}">${T('Try again', 'Qayta urinish')}</button>`);
    }
    if (!live(v) || cv() !== 'voice') return; v.r = r; take(v, r); if (v.auto) { v.auto = 0; await enter(v).catch(micErr) } if (live(v) && v.r.ph !== 'end') poll(v);
  };

  const css = document.createElement('style'); css.textContent = `
.vo{position:fixed;inset:0;z-index:8000;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:14px;box-sizing:border-box;color:#fff;background:radial-gradient(500px 340px at 50% 12%,#4a2a8f,transparent),#0b1930;padding:calc(16px + max(var(--tgtop,0px),env(safe-area-inset-top,0px))) max(18px,calc(50vw - 250px)) calc(16px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)))}
body:has(.vo){overflow:hidden}body:has(.vo) .albox{z-index:9600!important}.vo>*{flex:none}
.voh{display:flex;align-items:center;justify-content:space-between;font-size:17px;min-height:34px}.voc{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:99px;background:rgba(255,255,255,.13);font-size:13.5px;font-weight:700}.voc>i{width:9px;height:9px;border-radius:50%;background:#ffc861;flex:none}.voc.g>i{background:#3ddc97}.voc.r>i{background:#ff6b72}
.vo2{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;margin-top:8px}.vop{min-width:0;display:flex;flex-direction:column;align-items:center;gap:7px}.vop small{min-height:19px;font-size:14px;font-weight:600;color:#a9bcd1}.vop.sp small{color:#7ef0bd}
html .vo .vop .rkn{flex-direction:column;gap:5px;max-width:100%}.vo .rkn b{color:#fff;font-size:16px}.vo .rkt1{color:#dfe8f4}.vo .rkt2{color:#7ef3c0}
.vow{display:flex;align-items:center;gap:3px;height:30px}.vow b{width:4px;height:28px;border-radius:2px;background:#4c6182;transform:scaleY(.13);transition:transform .12s linear}.vow.on b{background:#3ddc97}
.voq{background:#fff;color:#0f2a4a;border-radius:22px;padding:18px}.voq h2{margin:0 0 9px;font-size:19px;font-weight:800;line-height:1.35;color:#0f2a4a}.voq p{margin:0 0 6px;font-size:15px;line-height:1.5;color:#43556b}.voq ul{margin:0;padding-left:19px;font-size:15.5px;line-height:1.6;font-weight:500;color:#0f2a4a}
.vor{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.vor span{padding:6px 11px;border-radius:99px;background:#efe9ff;color:#5a27d6;font-size:13.5px;font-weight:800}.vor b{color:#5a27d6;font-size:16px;font-variant-numeric:tabular-nums}.vor b.low{color:#c0303a}
html .vo .big{width:100%;min-height:50px;margin:12px 0 0;justify-content:center;gap:8px}html .vo .voq .big:not(.pri){background:#f2f5fa!important;color:#0f2a4a!important;border:1px solid #dbe3ee!important}html .vo .voq .big.frred:not(.pri){color:#b4232c!important}
.von{margin:0;background:rgba(255,255,255,.09);border-radius:16px;padding:12px 14px;font-size:14.5px;line-height:1.45;color:#d5e4f7}.voq .voup{margin:12px 0 0;font-weight:700;color:#5a27d6}.voq audio{display:block;width:100%;margin-top:12px}.vomid{margin:auto 0}.voli li{margin:4px 0}
.vof{margin-top:auto;display:flex;justify-content:center;gap:16px;padding-top:8px}html .vob{width:72px;margin:0;padding:0;border:0;background:none!important;box-shadow:none;display:flex;flex-direction:column;align-items:center;gap:6px;color:#fff}.vob i{position:relative;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.15);display:grid;place-items:center;font-size:24px}.vob small{font-size:12.5px;font-weight:600;color:#d5e4f7;white-space:nowrap}.vob.red i{background:#d93a41}.vob.off i{background:#fff;color:#c0303a}.vob:disabled{opacity:.4}
.vob em{position:absolute;right:-2px;top:-3px;min-width:21px;height:21px;box-sizing:border-box;padding:0 5px;border-radius:99px;background:#3ddc97;color:#06321f;font:800 12.5px/21px inherit;font-style:normal;text-align:center}.vob em[hidden]{display:none}
.vog{margin-top:9px}.vog>span{display:block;margin-bottom:5px;font-size:15px;font-weight:700}.vog>div{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}html .vo .vog button{width:100%;min-height:44px;margin:0;padding:0;justify-content:center;border-radius:12px;background:#f2f5fa;color:#0f2a4a;border:1px solid #dbe3ee;font-size:16px;font-weight:800}html .vo .vog button[aria-pressed=true]{background:#5a27d6;border-color:#5a27d6;color:#fff}
.vos{display:grid;grid-template-columns:104px 1fr 34px;align-items:center;gap:9px;margin:9px 0;font-size:14.5px;font-weight:600}.vos i{height:9px;border-radius:9px;background:#e6ebf3;overflow:hidden}.vos i b{display:block;height:100%;background:#5a27d6;border-radius:9px}.vos em{font-style:normal;font-weight:800;text-align:right}.voq .vosec{margin:12px 0 0}
#voPill{position:fixed;z-index:8100;left:50%;transform:translateX(-50%);top:calc(76px + max(var(--tgtop,0px),env(safe-area-inset-top,0px)));min-height:44px;margin:0;padding:8px 16px;border:0;border-radius:99px;background:#5a27d6;color:#fff;font-weight:700;font-size:14.5px;gap:8px;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.28)}`;
  document.head.appendChild(css);
})();
