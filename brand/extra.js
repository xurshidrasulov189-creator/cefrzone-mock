/* CEFRprep extra tools (2026-12-09, simplified 2026-12-11), prep site only:
   - free Speaking demo without sign-up (#demo): only linked from the landing page
   - "Mening ballim" (#score): score prediction + level map + 0–75 calculator on one page (old #map, #predict, #calc open it)
   - shadowing and dictation with the question-bank audio (#shadow)
   - askBox(): "ask a question about this feedback" under Writing and Speaking feedback (Premium; replaces the old tutor page)
   Uses the main script's helpers (T, esc, app, go, store, ME, rpc, CLOUD, bank, LANG …) at call time only.
   The demo and the questions go through the student-bot Edge Function; their limits are in new_features.sql. */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  Object.assign(window.LIP || {}, {
    calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    'audio-lines': '<path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'square-stop': '<rect width="14" height="14" x="5" y="5" rx="2"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  });
  const q$ = s => app.querySelector(s);
  const lvOf = s => s == null ? '—' : s >= 65 ? 'C1' : s >= 51 ? 'B2' : s >= 38 ? 'B1' : T('below B1', 'B1 dan past');
  const LVC = { C1: '#7c3aed', B2: '#2f6fd6', B1: '#14a39a' };
  const chip = l => `<span class="xlv" style="--c:${LVC[l] || '#9a6b00'}">${esc(l)}</span>`;
  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const page = (icon, title, sub, body, wide) => `<div class="xw${wide ? ' xwide' : ''}"><div class="xhd"><span class="xhi">${I(icon)}</span><div><h1>${title}</h1>${sub ? `<p class="note">${sub}</p>` : ''}</div></div>${body}</div>`;
  const fmtD = at => { const d = new Date(at); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear() };

  /* ---------- the 0–75 scale: one curve for the whole site, window.rl75 in brand/prep.js (loaded first) ---------- */
  const PTS = window.RL75_PTS || [[0, 0], [6, 20], [13, 38], [20, 51], [29, 65], [35, 75]];
  function conv75(c, tot) { if (!tot) return null; return window.rl75 ? rl75(c, tot) : Math.round(Math.max(0, Math.min(1, c / tot)) * 75) }
  window.cz75 = conv75;

  /* ---------- Edge Function call ---------- */
  async function fnPost(body) {
    const c = CLOUD(); let r, d;
    try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/student-bot', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }); d = await r.json().catch(() => ({})) }
    catch (e) { return { error: 'net' } }
    if (!r.ok && !d.error) d.error = 'busy';
    return d;
  }
  const b64 = bl => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = rej; f.readAsDataURL(bl) });
  const pickMime = () => { for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; return '' };

  /* simple recorder: rec = await recStart(); … const blob = await rec.stop() */
  async function recStart() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const m = pickMime(), r = new MediaRecorder(s, m ? { mimeType: m, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 }), ch = [];
    r.ondataavailable = e => e.data.size && ch.push(e.data); r.start(250);
    return {
      stream: s,
      stop: () => new Promise(res => { if (r.state === 'inactive') return res(new Blob(ch, { type: r.mimeType || m || 'audio/webm' }));
        r.addEventListener('stop', () => { s.getTracks().forEach(t => t.stop()); res(new Blob(ch, { type: r.mimeType || m || 'audio/webm' })) }, { once: true }); r.stop() }),
    };
  }
  const micErr = e => /NotAllowed|Permission|denied/i.test(String(e && (e.name || e.message))) ? T('The microphone is blocked. Allow it in your browser settings and try again.', 'Mikrofon bloklangan. Brauzer sozlamalarida ruxsat bering va qayta urinib koʻring.') : T('Could not start the microphone on this device.', 'Bu qurilmada mikrofonni yoqib boʻlmadi.');

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.xw{max-width:860px;margin:0 auto}.xw.xwide{max-width:1100px}
.xhd{display:flex;gap:14px;align-items:center;margin-bottom:16px}.xhd h1{margin:0}.xhd .note{margin:4px 0 0;font-size:16px}
.xhi{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;font-size:26px;background:color-mix(in srgb,var(--pt-acc,#3ddc97) 22%,transparent);color:var(--pt-ink,#0f2a4a)}
html[data-pt=dark] .xhi{color:#3ddc97}
.xlv{display:inline-block;padding:3px 12px;border-radius:99px;font-weight:800;color:#fff;background:var(--c)}
.xq{font-size:22px;font-weight:700;line-height:1.35;margin:8px 0 6px}
.xtag{display:inline-flex;gap:6px;align-items:center;font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--mut)}
.xrec{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:16px}
.xring{--p:0;width:86px;height:86px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#3ddc97 calc(var(--p)*1%),color-mix(in srgb,var(--mut) 18%,transparent) 0);flex:none}
.xring b{width:70px;height:70px;border-radius:50%;display:grid;place-items:center;background:var(--card,#fff);font-size:24px}
html[data-pt=dark] .xring b{background:#13233a}
.xbig{font-size:54px;font-weight:800;line-height:1}.xbig small{font-size:20px;color:var(--mut);font-weight:700}
.xbar{position:relative;height:12px;border-radius:99px;background:color-mix(in srgb,var(--mut) 16%,transparent);margin:14px 0 22px}
.xbar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#14a39a,#3ddc97)}
.xbar span{position:absolute;top:16px;transform:translateX(-50%);font-size:11px;font-weight:700;color:var(--mut)}
.xbar em{position:absolute;top:-3px;bottom:-3px;width:2px;background:color-mix(in srgb,var(--mut) 55%,transparent)}
.xgrid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}
.xsk{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center}
.xsk .ic{grid-row:span 2;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;color:#fff;background:var(--c);font-size:20px}
.xsk b{font-size:17px}.xin{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}
.xin input[type=number]{width:90px;font-size:20px;font-weight:800;text-align:center}.xin input[type=range]{flex:1;min-width:140px;accent-color:#14a39a}
.xseg{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:3px;gap:2px}.xseg button{min-height:32px;padding:4px 12px;border:0;border-radius:99px;background:none;font-size:13px;font-weight:700}
.xseg button.on{background:var(--pt-ink,#0f2a4a);color:#fff}
html[data-pt=dark] .xseg button.on{background:#3ddc97;color:#0b1625}
.xtl{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));margin-top:14px}
.xtool{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:16px;border:1px solid var(--line);border-radius:18px;background:var(--card,#fff);min-height:0;font-weight:500;width:100%}
html[data-pt=dark] .xtool{background:#13233a}
.xtool .ic{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;color:#fff;background:var(--c);font-size:20px}
.xtool b{display:block;font-size:16px}.xtool small{display:block;color:var(--mut);margin-top:2px;font-size:13px;line-height:1.35}
.xtool .xb{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;font-size:11px;font-weight:800;background:#ffe94d;color:#3a2a00;vertical-align:2px}
.xdemo{display:grid;grid-template-columns:1.2fr 1fr;gap:22px;align-items:center}
.xdemo .qbox{border-radius:18px;padding:18px;background:color-mix(in srgb,#3ddc97 14%,transparent);border:1px dashed color-mix(in srgb,#14a39a 50%,transparent)}
@media (max-width:760px){.xdemo{grid-template-columns:1fr}.xbig{font-size:44px}}
.xchips{display:flex;flex-wrap:wrap;gap:8px}.xchips button{min-height:36px;padding:6px 14px;border-radius:99px;font-size:14px}
.xchips button.on{background:var(--pt-ink,#0f2a4a);color:#fff;border-color:transparent}
.xsent{font-size:22px;line-height:1.5;font-weight:600;margin:10px 0}
.xtext span{cursor:pointer;border-radius:6px;padding:1px 2px}.xtext span.on{background:color-mix(in srgb,#3ddc97 35%,transparent)}.xtext span.dn{color:#0b7a4f}
.xdiff .ok{color:#0b7a4f;font-weight:700}.xdiff .miss{color:#b45309;text-decoration:underline wavy;font-weight:700}.xdiff .bad{color:#c0392b;text-decoration:line-through}
.xchat{display:flex;flex-direction:column;gap:10px;min-height:240px;max-height:62vh;overflow:auto;padding:6px 2px}
.xmsg{max-width:86%;padding:12px 14px;border-radius:16px;line-height:1.5;font-size:16px;white-space:normal;overflow-wrap:anywhere}
.xmsg.u{align-self:flex-end;background:var(--pt-ink,#0f2a4a);color:#fff;border-bottom-right-radius:4px}
.xmsg.a{align-self:flex-start;background:color-mix(in srgb,var(--mut) 12%,transparent);border-bottom-left-radius:4px}
.xmsg ul{margin:6px 0;padding-left:20px}.xmsg code{background:rgba(0,0,0,.08);padding:1px 5px;border-radius:5px}
.xsend{display:flex;gap:8px;margin-top:10px}.xsend textarea{flex:1;min-height:52px;max-height:160px;resize:vertical}
.xrep table{width:100%;border-collapse:collapse;font-size:15px}.xrep th,.xrep td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line)}
.xrep h2{margin:22px 0 8px;font-size:20px}.xrep .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.xrep .tile{border:1px solid var(--line);border-radius:14px;padding:12px}.xrep .tile b{display:block;font-size:26px}.xrep .tile span{color:var(--mut);font-size:13px}
@media print{header,#tabbar,#psheet,footer,#foot,.noprint,.ptoast{display:none!important}body{background:#fff!important}.xw{max-width:none}.card{box-shadow:none!important;break-inside:avoid}}
`;
  document.head.appendChild(st);

  /* =====================================================================
     1. Free Speaking demo (no sign-up)
     ===================================================================== */
  async function demoQ() { try { const B = await bank(), Q = []; B.topics.forEach(t => t.p11.forEach(x => Q.push(x.q))); return Q[Math.floor(Math.random() * Q.length)] } catch (e) { return 'Tell me about your hometown. What do you like most about living there?' } }
  const devId = () => { let d = store.get('demodev', ''); if (!d) { d = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('demodev', d) } return d };
  let demoRec = null, demoTm = 0;
  RV.demo = async function () {
    clearInterval(demoTm); if (demoRec) { try { await demoRec.stop() } catch (e) { } demoRec = null }
    const q = await live(demoQ());
    app.innerHTML = page('mic', T('Free Speaking demo', 'Bepul Speaking demo'), T('Find out your level without signing up: answer one question for 15 seconds.', 'Roʻyxatdan oʻtmasdan darajangizni biling: bitta savolga 15 soniya javob bering.'), `
     <div class="card"><span class="xtag">${I('audio-lines')} Part 1 · ${T('Question', 'Savol')}</span><p class="xq" id="dmQ">"${esc(q)}"</p>
      <p class="note" style="margin:0">${T('Tip: talk about yourself, give a reason and an example.', 'Maslahat: oʻzingiz haqingizda gapiring, sabab va misol keltiring.')}</p>
      <div class="xrec" id="dmR"><button class="pri big" id="dmGo">${I('mic')}${T('Turn on the microphone and speak', 'Mikrofonni yoqish va gapirish')}</button><button id="dmNew">${I('shuffle')}${T('Another question', 'Boshqa savol')}</button></div>
      <p class="note" style="margin:14px 0 0">${I('shield-check')} ${T('15 seconds · free · your voice is only used for the estimate and is not saved.', '15 soniya · bepul · ovozingiz faqat baholash uchun ishlatiladi va saqlanmaydi.')}</p></div>
     <div id="dmOut"></div>
     <div class="row" style="margin-top:16px"><button data-go="score">${I('calculator')}${T('Score calculator', 'Ball kalkulyatori')}</button><button data-go="learn">${I('mic')}${T('Speaking practice', 'Speaking mashqlari')}</button></div>`);
    q$('#dmNew').onclick = () => RV.demo();
    q$('#dmGo').onclick = () => demoRun(q);
  };
  async function demoRun(q) {
    const R = q$('#dmR'), out = q$('#dmOut'); out.innerHTML = '';
    try { demoRec = await recStart() } catch (e) { out.innerHTML = `<div class="card" style="margin-top:14px"><p style="margin:0">${micErr(e)}</p></div>`; return }
    const t0 = Date.now(), LEN = 15;
    R.innerHTML = `<span class="xring" id="dmRing"><b id="dmS">${LEN}</b></span><div><b style="font-size:18px">${T('Speak now…', 'Gapiring…')}</b><p class="note" style="margin:4px 0 10px">${T('The recording stops by itself after 15 seconds.', '15 soniyadan keyin yozish oʻzi toʻxtaydi.')}</p><button id="dmStop" disabled>${I('square-stop')}${T('Finish', 'Tugatish')}</button></div>`;
    const finish = async () => {
      clearInterval(demoTm); if (!demoRec) return; const r = demoRec; demoRec = null; const blob = await r.stop();
      if (!q$('#dmR')) return;
      if (blob.size < 3000 || Date.now() - t0 < 3500) { R.innerHTML = `<button class="pri big" id="dmGo">${I('mic')}${T('Try again', 'Qayta urinish')}</button>`; q$('#dmGo').onclick = () => demoRun(q); out.innerHTML = `<div class="card" style="margin-top:14px"><p style="margin:0">${T('The recording is too short. Speak for at least 5 seconds.', 'Yozuv juda qisqa. Kamida 5 soniya gapiring.')}</p></div>`; return }
      R.innerHTML = `<div class="spin"></div><b>${T('Listening to your answer… (10–30 seconds)', 'Javobingiz tinglanmoqda… (10–30 soniya)')}</b>`;
      const d = await fnPost({ demo: { dev: devId(), q, mime: blob.type, b64: await b64(blob), lang: LANG() } });
      if (!q$('#dmR')) return;
      if (!d.fb) {
        const m = { used: T('You have already used today\'s free demo on this device. Sign up for free to practise with feedback every day.', 'Bugungi bepul demo bu qurilmada ishlatib boʻlindi. Har kuni feedback bilan mashq qilish uchun bepul roʻyxatdan oʻting.'), net: T('No internet connection.', 'Internet aloqasi yoʻq.') }[d.error] || T('The demo is busy right now. Try again in a few minutes.', 'Demo hozir band. Bir necha daqiqadan keyin qayta urinib koʻring.');
        R.innerHTML = d.error === 'used' ? `<button class="pri big" data-go="account">${I('log-in')}${T('Sign up free', 'Bepul roʻyxatdan oʻtish')}</button>` : `<button class="pri big" id="dmGo">${I('rotate-ccw')}${T('Try again', 'Qayta urinish')}</button>`;
        const g = q$('#dmGo'); if (g) g.onclick = () => demoRun(q);
        out.innerHTML = `<div class="card" style="margin-top:14px"><p style="margin:0">${m}</p></div>`; return;
      }
      R.innerHTML = `<button id="dmNew2">${I('shuffle')}${T('Another question', 'Boshqa savol')}</button>`; q$('#dmNew2').onclick = () => RV.demo();
      out.innerHTML = demoResult(d.fb);
      if (window.prepCelebrate && d.fb.score75 >= 38) prepCelebrate(Math.min(1, d.fb.score75 / 75 + .2), T('Demo finished', 'Demo tugadi'));
    };
    q$('#dmStop').onclick = finish;
    demoTm = setInterval(() => {
      const s = (Date.now() - t0) / 1000, ring = q$('#dmRing'); if (!ring) { clearInterval(demoTm); if (demoRec) demoRec.stop(); demoRec = null; return }
      ring.style.setProperty('--p', Math.min(100, s / LEN * 100)); q$('#dmS').textContent = Math.max(0, Math.ceil(LEN - s));
      if (s >= 5) q$('#dmStop').disabled = false; if (s >= LEN) finish();
    }, 200);
  }
  function scoreBar(s) {
    const tick = (v, l) => `<em style="left:${v / 75 * 100}%"></em><span style="left:${v / 75 * 100}%">${l} ${v}</span>`;
    return `<div class="xbar"><i style="width:${Math.max(3, (s || 0) / 75 * 100)}%"></i>${tick(38, 'B1')}${tick(51, 'B2')}${tick(65, 'C1')}</div>`;
  }
  function demoResult(f) {
    const ok = f.level && f.level !== '—', s = Math.max(0, Math.min(75, Math.round(+f.score75 || 0)));
    return `<div class="card" style="margin-top:14px"><span class="xtag">${I('gauge')} ${T('Your estimated level', 'Taxminiy darajangiz')}</span>
      ${ok ? `<div class="row" style="align-items:flex-end;gap:16px;margin-top:8px"><div class="xbig">${s}<small> / 75</small></div>${chip(f.level)}</div>${scoreBar(s)}` : ''}
      ${f.summary ? `<p style="font-size:17px">${esc(f.summary)}</p>` : ''}
      ${f.good ? `<p>${I('thumbs-up', 't-ok')} <b>${T('Good', 'Yaxshi')}:</b> ${esc(f.good)}</p>` : ''}
      ${(f.improve || []).length ? `<p style="margin-bottom:4px">${I('target')} <b>${T('To improve', 'Yaxshilash uchun')}:</b></p><ul>${f.improve.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${f.better ? `<p>${I('sparkles')} <b>${T('A stronger way to say it', 'Kuchliroq variant')}:</b> <i>${esc(f.better)}</i></p>` : ''}
      ${f.transcript ? `<details><summary>${T('What we heard', 'Biz eshitgan matn')}</summary><p class="note">${esc(f.transcript)}</p></details>` : ''}
      <p class="note">${T('This is a rough estimate from a 15-second sample, not an official result.', 'Bu 15 soniyalik namunadan olingan taxminiy baho, rasmiy natija emas.')}</p>
      <div class="row">${ME() ? `<button class="pri" data-go="learn">${I('mic')}${T('Practise Speaking with feedback', 'Feedback bilan Speaking mashqi')}</button>` : `<button class="pri" data-go="account">${I('log-in')}${T('Sign up free and practise', 'Bepul roʻyxatdan oʻting va mashq qiling')}</button>`}<button data-go="score">${I('trending-up')}${T('My level', 'Darajam')}</button></div></div>`;
  }

  /* =====================================================================
     2. 0–75 score calculator
     ===================================================================== */
  const SKL = [['l', 'Listening', 'headphones', '#14a39a', 1], ['r', 'Reading', 'book-open', '#2f6fd6', 1], ['w', 'Writing', 'pen-line', '#e0702e', 0], ['s', 'Speaking', 'mic', '#9b4fc4', 0]];
  function calcInto(A) {
    const S = Object.assign({ l: { raw: 1, v: 20 }, r: { raw: 1, v: 20 }, w: { v: 50 }, s: { v: 50 } }, store.get('calc', {}));
    A.innerHTML = `<p class="note" style="margin:0 0 12px">${T('Enter your scores (0–75) or correct answers and see your Multilevel level.', 'Ballaringizni (0–75) yoki toʻgʻri javoblar sonini kiriting va Multilevel darajangizni biling.')}</p>
     <div class="xdemo" style="align-items:start"><div class="card">${SKL.map(([k, n, ic, c, rl]) => `<div class="xsk" style="--c:${c};margin-bottom:18px"><span class="ic">${I(ic)}</span><b>${n}</b>
       ${rl ? `<span class="xseg" data-k="${k}"><button data-m="1">${T('Correct of 35', '35 tadan toʻgʻri')}</button><button data-m="0">${T('Score 0–75', 'Ball 0–75')}</button></span>` : `<span class="note">${T('Score 0–75', 'Ball 0–75')}</span>`}
       <div class="xin" style="grid-column:1/-1"><input type="number" inputmode="numeric" data-k="${k}" min="0"><input type="range" data-k="${k}" min="0"><span class="note" data-o="${k}"></span></div></div>`).join('')}</div>
      <div class="card" id="clOut"></div></div>
     <p class="note">${T('Listening and Reading: correct answers are turned into points with an approximate table (6 ≈ 20, 13 ≈ 38, 20 ≈ 51, 29 ≈ 65); the official table is not published, so every score here is an estimate. The overall score is the average of the four skills.', 'Listening va Reading: toʻgʻri javoblar taxminiy jadval boʻyicha ballga oʻtkaziladi (6 ≈ 20, 13 ≈ 38, 20 ≈ 51, 29 ≈ 65); rasmiy jadval eʼlon qilinmagan, shuning uchun bu yerdagi har bir ball taxminiy. Umumiy ball toʻrt koʻnikmaning oʻrtachasi.')}</p>`;
    const pts = k => { const x = S[k]; return x.raw ? conv75(x.v, 35) : x.v };
    const draw = () => {
      store.set('calc', S);
      SKL.forEach(([k, , , , rl]) => {
        const x = S[k], mx = x.raw ? 35 : 75, n = A.querySelector(`input[type=number][data-k="${k}"]`), r = A.querySelector(`input[type=range][data-k="${k}"]`);
        n.max = r.max = mx; x.v = Math.max(0, Math.min(mx, +x.v || 0)); if (document.activeElement !== n) n.value = x.v; r.value = x.v;
        if (rl) A.querySelectorAll(`.xseg[data-k="${k}"] button`).forEach(b => b.classList.toggle('on', +b.dataset.m === (x.raw ? 1 : 0)));
        const p = pts(k); A.querySelector(`[data-o="${k}"]`).innerHTML = `${x.raw ? `= <b>${p}</b>/75 · ` : ''}${chip(lvOf(p))}`;
      });
      const all = SKL.map(([k]) => pts(k)), o = Math.round(avg(all)), lv = lvOf(o), nx = o < 38 ? 38 : o < 51 ? 51 : o < 65 ? 65 : null;
      A.querySelector('#clOut').innerHTML = `<span class="xtag">${I('gauge')} ${T('Overall', 'Umumiy')}</span><div class="row" style="align-items:flex-end;gap:16px;margin-top:8px"><div class="xbig">${o}<small> / 75</small></div>${chip(lv)}</div>${scoreBar(o)}
        ${nx ? `<p>${T(`For ${lvOf(nx)} you need <b>${nx - o}</b> more points on average (<b>${(nx - o) * 4}</b> in total across the four skills).`, `${lvOf(nx)} uchun oʻrtacha yana <b>${nx - o}</b> ball kerak (toʻrt koʻnikma boʻyicha jami <b>${(nx - o) * 4}</b> ball).`)}</p>` : `<p>${T('This is the highest level of the exam. Excellent!', 'Bu imtihonning eng yuqori darajasi. Ajoyib!')}</p>`}
        <table class="tbl">${SKL.map(([k, n], i) => `<tr><td>${n}</td><td><b>${all[i]}</b></td><td>${chip(lvOf(all[i]))}</td></tr>`).join('')}</table>
        <p class="note">${T('Weakest skill', 'Eng zaif koʻnikma')}: <b>${SKL[all.indexOf(Math.min(...all))][1]}</b></p>
        `;
    };
    A.querySelectorAll('input[data-k]').forEach(n => n.oninput = () => { S[n.dataset.k].v = +n.value || 0; draw() });
    A.querySelectorAll('.xseg button').forEach(b => b.onclick = () => { const k = b.closest('.xseg').dataset.k, x = S[k], raw = +b.dataset.m === 1; if (!!x.raw === raw) return; x.v = raw ? Math.round(PTS.reduce((best, p) => Math.abs(conv75(p[0], 35) - x.v) < Math.abs(conv75(best, 35) - x.v) ? p[0] : best, 0)) : conv75(x.v, 35); if (raw) { let b2 = 0; for (let c = 0; c <= 35; c++) if (Math.abs(conv75(c, 35) - x.v) <= Math.abs(conv75(b2, 35) - x.v)) b2 = c; x.v = b2 } x.raw = raw ? 1 : 0; draw() });
    draw();
  };

  /* =====================================================================
     3. Shadowing and dictation (question-bank audio, split into sentences)
     ===================================================================== */
  let AC = null; const ac = () => AC || (AC = new (window.AudioContext || window.webkitAudioContext)());
  const splitS = txt => String(txt).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g).map(s => s.trim()).filter(Boolean);
  const CLIPS = t => [...t.p11.map((x, i) => ['p11_' + (i + 1), 'Part 1.1', x.q, x]), ['p2', 'Part 2', t.p2.qs[0], t.p2], ['p3', 'Part 3', t.p3.topic, t.p3]];
  async function segment(url, n) {
    const ab = await (await fetch(url)).arrayBuffer(), buf = await ac().decodeAudioData(ab);
    const ch = buf.getChannelData(0), sr = buf.sampleRate, fl = Math.round(sr * .02), N = Math.floor(ch.length / fl), E = new Float32Array(N); let mx = 0;
    for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < fl; j++) { const v = ch[i * fl + j]; s += v * v } E[i] = Math.sqrt(s / fl); if (E[i] > mx) mx = E[i] }
    const th = mx * .05, runs = []; let s0 = -1;
    for (let i = 0; i < N; i++) { const sil = E[i] < th; if (sil && s0 < 0) s0 = i; if ((!sil || i === N - 1) && s0 >= 0) { runs.push([s0, i]); s0 = -1 } }
    const a = runs.length && runs[0][0] === 0 ? runs[0][1] : 0, lr = runs.length && runs[runs.length - 1][1] >= N - 2 ? runs[runs.length - 1] : null, z = lr ? lr[0] : N;
    const inner = runs.filter(r => r[0] > a && r[1] < z && r[1] - r[0] >= 5).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, n - 1).sort((x, y) => x[0] - y[0]);
    let cuts = inner.map(r => (r[0] + r[1]) / 2);
    if (cuts.length < n - 1) cuts = [...Array(n - 1)].map((_, i) => a + (z - a) * (i + 1) / n); // fallback: equal parts
    const B = [a, ...cuts, z].map(f => f * fl / sr);
    return { buf, seg: B.slice(0, -1).map((s, i) => [Math.max(0, s - .08), Math.min(buf.duration, B[i + 1] + .12)]) };
  }
  let SH = null;
  function shStop() { if (SH && SH.src) { try { SH.src.stop() } catch (e) { } SH.src = null } }
  /* iPhone: "Failed to start the audio device" (a phone call or another app holds the sound): resume() is refused and onended never comes, so
     "Listen" stayed silent and "Repeat after it" hung. Now: one more try with a fresh AudioContext, then a clear message, and the promise always ends. */
  const shMute = () => { const r = q$('#shRes'); if (r) r.textContent = T('The phone did not let the sound start. End the call or close the other app with sound, then press Listen again.', 'Telefon ovozni yoqishga ruxsat bermadi. Qoʻngʻiroqni tugating yoki ovoz chiqarayotgan boshqa ilovani yoping va «Tinglash»ni qayta bosing.') };
  function shPlay(i, rate, again) {
    shStop(); const me = SH, [s, e] = i < 0 ? [0, SH.buf.duration] : SH.seg[i], c = ac(), up = c.state === 'running' ? Promise.resolve() : Promise.resolve(c.resume());
    const src = c.createBufferSource(); src.buffer = SH.buf; src.playbackRate.value = rate || SH.rate; src.connect(c.destination);
    const sec = (e - s) / src.playbackRate.value, t0 = c.currentTime;
    return new Promise(res => {
      let w; const end = () => { clearTimeout(w); res() };
      src.onended = end; SH.src = src; src.start(0, s); src.stop(c.currentTime + sec);
      let last = t0; const chk = () => { if (c.currentTime === last) return end(); last = c.currentTime; w = setTimeout(chk, 1500) }; w = setTimeout(chk, sec * 1000 + 1500); // the sound clock stands still (blocked, or a call came in): stop waiting
      up.catch(() => {
        AC === c && (AC = null); try { Promise.resolve(c.close()).catch(() => { }) } catch (x) { }
        if (SH !== me || SH.src !== src || __curView() !== 'shadow') return end();
        if (again) { SH.src = null; shMute(); return end() }
        clearTimeout(w); shPlay(i, rate, true).then(res);
      });
    });
  }
  RV.shadow = async function (arg) {
    shStop();
    let B; try { B = await live(bank()) } catch (e) { app.innerHTML = `<div class="card"><p>${T('Could not load the materials. Check your internet.', 'Materiallarni yuklab boʻlmadi. Internetni tekshiring.')}</p></div>`; return }
    const done = store.get('shdone', {});
    const [tid, ck, lvl] = String(arg || '').split('|'), t = B.topics.find(x => x.id === tid);
    if (!t) {
      app.innerHTML = page('audio-lines', T('Shadowing and dictation', 'Shadowing va diktant'), T('Listen to native-like answers sentence by sentence, repeat them aloud or write them down.', 'Namuna javoblarni gapma-gap tinglang, ovoz chiqarib takrorlang yoki yozib oling.'), `
       <div class="xgrid" style="margin-bottom:16px"><div class="card"><b>${I('mic')} Shadowing</b><p class="note" style="margin:6px 0 0">${T('Listen to a sentence, then say it the same way: speed, stress and intonation. Compare your voice with the model.', 'Gapni tinglang va xuddi shunday ayting: tezlik, urgʻu va ohang. Ovozingizni namuna bilan solishtiring.')}</p></div>
       <div class="card"><b>${I('pen-line')} ${T('Dictation', 'Diktant')}</b><p class="note" style="margin:6px 0 0">${T('Listen and type what you hear. You see your mistakes and missing words at once.', 'Eshitganingizni yozing. Xatolar va tushib qolgan soʻzlar darhol koʻrinadi.')}</p></div></div>
       <h2>${T('Choose a topic', 'Mavzuni tanlang')}</h2><div class="xtl">${B.topics.map(x => { const n = Object.keys(done).filter(k => k.startsWith(x.id + '|')).length; return `<button class="xtool" data-go="shadow" data-id="${x.id}" style="--c:#14a39a"><span class="ic">${esc(x.icon || '')}</span><span><b>${esc(LANG() === 'uz' ? x.uz : x.en)}</b><small>${T('10 recordings · B2 and C1', '10 ta audio · B2 va C1')}${n ? ` · ${I('check')} ${n}` : ''}</small></span></button>` }).join('')}</div>`, 1);
      return;
    }
    if (!ck) {
      app.innerHTML = page('audio-lines', esc(LANG() === 'uz' ? t.uz : t.en), T('Choose a recording. B2 is easier, C1 is faster and richer.', 'Audioni tanlang. B2 osonroq, C1 tezroq va boyroq.'), `
       <div class="xgrid">${CLIPS(t).map(([k, p, q]) => `<div class="card"><span class="xtag">${p}</span><p style="font-weight:700;margin:6px 0 10px">${esc(q)}</p><div class="row">${['b2', 'c1'].map(l => `<button ${l === 'b2' ? 'class="pri"' : ''} data-go="shadow" data-id="${t.id}|${k}|${l}">${l.toUpperCase()}${done[t.id + '|' + k + '|' + l] ? ' ' + I('check') : ''}</button>`).join('')}</div></div>`).join('')}</div>
       <div class="row" style="margin-top:16px"><button data-go="shadow">${I('chevron-left')}${T('All topics', 'Barcha mavzular')}</button></div>`);
      return;
    }
    const clip = CLIPS(t).find(c => c[0] === ck); if (!clip) return go('shadow', t.id);
    const ans = clip[3][lvl] || clip[3].b2, S = splitS(ans.text), key = t.id + '|' + ck + '|' + lvl;
    app.innerHTML = page('audio-lines', `${clip[1]} · ${lvl.toUpperCase()}`, esc(clip[2]), `<div class="card"><div class="spin" style="margin:10px auto"></div><p class="note" style="text-align:center">${T('Preparing the audio…', 'Audio tayyorlanmoqda…')}</p></div>`);
    let seg; try { seg = await segment(`bank/audio/${t.id}_${ck}_${lvl}.mp3`, S.length) } catch (e) { q$('.card').innerHTML = `<p>${T('Could not load the audio. Check your internet.', 'Audioni yuklab boʻlmadi. Internetni tekshiring.')}</p>`; return }
    if (__curView() !== 'shadow') return;
    const HWS = window.__hwSh && window.__hwSh.key === key ? window.__hwSh : null; // opened as homework (hw/hw.js): one mode, 80% to pass
    SH = Object.assign(seg, { S, i: 0, rate: 1, mode: HWS ? (HWS.task === 'dc' ? 'dc' : 'sh') : store.get('shmode', 'sh'), key, my: null, dict: [], shp: [], with: false, hw: HWS });
    shRender(t, clip, lvl);
  };
  function shRender(t, clip, lvl) {
    const S = SH.S, i = SH.i, back = SH.hw ? `<button data-go="hwl" data-id="${SH.hw.lesson}">${I('chevron-left')}${T('Homework', 'Uyga vazifa')}</button>` : `<button data-go="shadow" data-id="${t.id}">${I('chevron-left')}${T('Recordings', 'Audiolar')}</button>`;
    const top = `<div class="row" style="justify-content:space-between;margin-bottom:12px">${SH.hw ? `<b>📚 ${T('Homework', 'Uyga vazifa')} · ${SH.mode === 'dc' ? T('Dictation', 'Diktant') : 'Shadowing'} · ${T('80% to pass', '80% kerak')}</b>` : ''}<span class="xseg" id="shM"${SH.hw ? ' hidden' : ''}><button data-m="sh" class="${SH.mode === 'sh' ? 'on' : ''}">${I('mic')} Shadowing</button><button data-m="dc" class="${SH.mode === 'dc' ? 'on' : ''}">${I('pen-line')} ${T('Dictation', 'Diktant')}</button></span>
      <span class="xseg" id="shR"><button data-r="1" class="${SH.rate === 1 ? 'on' : ''}">1×</button><button data-r="0.8" class="${SH.rate === .8 ? 'on' : ''}">0.8×</button><button data-r="0.65" class="${SH.rate === .65 ? 'on' : ''}">0.65×</button></span></div>`;
    const nav = `<div class="row" style="justify-content:space-between;margin-top:14px"><button id="shP" ${i ? '' : 'disabled'}>${I('chevron-left')}${T('Back', 'Orqaga')}</button><b>${i + 1} / ${S.length}</b><button class="pri" id="shN">${i < S.length - 1 ? T('Next', 'Keyingisi') + ' ' + I('arrow-right') : T('Finish', 'Tugatish') + ' ' + I('check')}</button></div>`;
    let body;
    if (SH.mode === 'sh') {
      body = `<div class="card">${top}<span class="xtag">${T('Sentence', 'Gap')} ${i + 1}</span><p class="xsent">${esc(S[i])}</p>
        <div class="row"><button class="pri" id="shL">${I('volume-2')}${T('Listen', 'Tinglash')}</button><button id="shRec">${I('mic')}${T('Repeat after it', 'Takrorlash')}</button><button id="shMy" ${SH.my ? '' : 'disabled'}>${I('play')}${T('My voice', 'Mening ovozim')}</button><button id="shCmp" ${SH.my ? '' : 'disabled'}>${I('repeat')}${T('Compare', 'Solishtirish')}</button></div>
        <label class="row" style="gap:8px;margin-top:12px;font-weight:500"><input type="checkbox" id="shW" ${SH.with ? 'checked' : ''} style="width:auto;min-height:0"> ${T('Speak along with the audio (use headphones)', 'Audio bilan birga gapirish (quloqchin bilan)')}</label>
        <p class="note" id="shRes" style="min-height:24px;margin:10px 0 0"></p>${nav}</div>
        <div class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between"><b>${T('Whole text', 'Butun matn')}</b><button class="sm" id="shAll">${I('volume-2')}${T('Play all', 'Hammasini tinglash')}</button></div><p class="xtext" style="line-height:1.7;margin:8px 0 0">${S.map((s, k) => `<span data-s="${k}" class="${k === i ? 'on' : k < i ? 'dn' : ''}">${esc(s)}</span>`).join(' ')}</p></div>`;
    } else {
      const r = SH.dict[i];
      body = `<div class="card">${top}<span class="xtag">${T('Sentence', 'Gap')} ${i + 1} · ${S[i].split(/\s+/).length} ${T('words', 'soʻz')}</span>
        <div class="row" style="margin:10px 0"><button class="pri" id="shL">${I('volume-2')}${T('Listen', 'Tinglash')}</button><button id="shL2">${I('volume-2')}${T('Slowly', 'Sekin')}</button></div>
        <textarea id="shT" rows="3" placeholder="${T('Type what you hear…', 'Eshitganingizni yozing…')}" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(r ? r.typed : '')}</textarea>
        <div class="row" style="margin-top:10px"><button class="pri" id="shC">${I('check')}${T('Check', 'Tekshirish')}</button></div>
        <div id="shRes" class="xdiff" style="margin-top:12px">${r ? dictHTML(r) : ''}</div>${nav}</div>`;
    }
    app.innerHTML = page('audio-lines', `${clip[1]} · ${lvl.toUpperCase()}`, esc(clip[2]), body + `<div class="row" style="margin-top:14px">${back}</div>`);
    app.querySelectorAll('#shM button').forEach(b => b.onclick = () => { shStop(); SH.mode = b.dataset.m; store.set('shmode', SH.mode); shRender(t, clip, lvl) });
    app.querySelectorAll('#shR button').forEach(b => b.onclick = () => { SH.rate = +b.dataset.r; app.querySelectorAll('#shR button').forEach(x => x.classList.toggle('on', x === b)) });
    const P = q$('#shP'), N = q$('#shN');
    P.onclick = () => { shStop(); SH.i--; SH.my = null; shRender(t, clip, lvl) };
    N.onclick = () => { shStop(); if (SH.i < S.length - 1) { SH.i++; SH.my = null; shRender(t, clip, lvl); return } shFinish(t, clip, lvl) };
    q$('#shL').onclick = () => shPlay(i);
    if (SH.mode === 'dc') {
      q$('#shL2').onclick = () => shPlay(i, .7);
      const ta = q$('#shT'); setTimeout(() => ta.focus(), 50);
      ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); q$('#shC').click() } };
      q$('#shC').onclick = () => { const r = diff(S[i], ta.value); r.typed = ta.value; SH.dict[i] = r; q$('#shRes').innerHTML = dictHTML(r) };
      setTimeout(() => shPlay(i), 300);
      return;
    }
    q$('#shW').onchange = e => SH.with = e.target.checked;
    app.querySelectorAll('.xtext [data-s]').forEach(s => s.onclick = () => { shStop(); SH.i = +s.dataset.s; SH.my = null; shRender(t, clip, lvl) });
    q$('#shAll').onclick = () => shPlay(-1);
    q$('#shMy').onclick = () => SH.my && new Audio(URL.createObjectURL(SH.my)).play();
    q$('#shCmp').onclick = async () => { await shPlay(i); await new Promise(r => setTimeout(r, 300)); if (SH.my) new Audio(URL.createObjectURL(SH.my)).play() };
    q$('#shRec').onclick = async () => {
      const btn = q$('#shRec'), res = q$('#shRes'), [s, e] = SH.seg[i], len = (e - s) / SH.rate; btn.disabled = true;
      if (!SH.with) { res.textContent = T('Listen…', 'Tinglang…'); await shPlay(i) }
      let rec; try { rec = await recStart() } catch (er) { res.textContent = micErr(er); btn.disabled = false; return }
      let heard = '', srErr = false; const SRc = window.SpeechRecognition || window.webkitSpeechRecognition; let sr = null;
      if (SRc) { try { sr = new SRc(); sr.lang = 'en-GB'; sr.interimResults = false; sr.continuous = true; sr.onresult = ev => { heard = [...ev.results].map(x => x[0].transcript).join(' ') }; sr.onerror = ev => { if (ev.error !== 'no-speech') srErr = true }; sr.start() } catch (er) { sr = null } }
      res.innerHTML = `${I('mic', 't-bad')} <b>${T('Say it now…', 'Endi ayting…')}</b>`;
      if (SH.with) shPlay(i);
      await new Promise(r => setTimeout(r, len * 1000 * (SH.with ? 1 : 1.5) + 1400));
      SH.my = await rec.stop(); if (sr) { try { sr.stop() } catch (er) { } await new Promise(r => setTimeout(r, 700)) }
      if (!q$('#shRec')) return;
      q$('#shMy').disabled = q$('#shCmp').disabled = false; btn.disabled = false;
      // score: speech recognition when it works; otherwise (no SR, SR error or SR silent, e.g. in Telegram) a recording with a voice in it counts as done
      SH.shp[i] = heard ? diff(S[i], heard).pct : (await voiced(SH.my)) ? 100 : 0;
      if (heard) { const d = diff(S[i], heard); res.innerHTML = `${T('Match', 'Mos kelish')}: <b>${d.pct}%</b> · <span class="xdiff">${d.ref.map(w => `<span class="${w.ok ? 'ok' : 'miss'}">${esc(w.w)}</span>`).join(' ')}</span>` }
      else res.textContent = T('Recorded. Press "My voice" or "Compare".', 'Yozib olindi. «Mening ovozim» yoki «Solishtirish»ni bosing.');
      if (SH.hw && SH.shp[i] === 0) res.textContent = T('No voice was heard. Say it again, clearly and a bit louder.', 'Ovozingiz eshitilmadi. Aniqroq va balandroq qayta ayting.');
      else if (SH.hw && !heard) res.textContent = '✅ ' + T('Recorded. Press "Compare" to check yourself, then go on.', 'Yozib olindi. «Solishtirish» bilan oʻzingizni tekshiring va davom eting.');
    };
    setTimeout(() => shPlay(i), 250);
  }
  async function voiced(blob) {
    try { const b = await ac().decodeAudioData(await blob.arrayBuffer()), ch = b.getChannelData(0), fl = Math.round(b.sampleRate * .02); let hit = 0;
      for (let i = 0; i + fl <= ch.length; i += fl) { let q = 0; for (let j = 0; j < fl; j++) q += ch[i + j] * ch[i + j]; if (Math.sqrt(q / fl) > .02) hit++ }
      return hit * .02 >= .5 } catch (e) { return true }
  }
  /* homework (hw/hw.js): score = average of every sentence (a skipped one counts 0), 80% to pass */
  async function shHwFinish(t, clip, lvl) {
    const H = SH.hw, dc = SH.mode === 'dc', S = SH.S, sc = S.map((_, k) => dc ? (SH.dict[k] ? SH.dict[k].pct : 0) : (SH.shp[k] ?? 0)), pct = Math.round(avg(sc));
    const miss = sc.map((v, k) => v < 80 ? k + 1 : 0).filter(Boolean), name = dc ? T('Dictation', 'Diktant') : 'Shadowing';
    let ok = pct >= 80, err = '';
    if (ok && window.hwShDone) { try { await window.hwShDone(H, pct) } catch (e) { ok = !!e.kept; err = errMsg(e) } }
    if (ok && window.prepCelebrate) prepCelebrate(pct / 100, name + ' · ' + pct + '%');
    app.innerHTML = page('audio-lines', ok ? T('Well done!', 'Barakalla!') : name, esc(clip[2]), `<div class="card"><div class="xbig">${pct}%<small> ${dc ? T('correct words', 'toʻgʻri soʻz') : T('match', 'mos kelish')}</small></div>
      <p style="font-size:18px">${ok && err ? '✅ ' + esc(err) : ok ? '✅ ' + T('Homework done! The next task is open.', 'Vazifa bajarildi! Keyingi vazifa ochildi.') : err ? '⚠️ ' + esc(err) : '❌ ' + T(`You need at least 80%. Do these sentences again: ${miss.join(', ')}.`, `Kamida 80% kerak. Shu gaplarni qayta bajaring: ${miss.join(', ')}.`)}</p>
      <div class="row" style="margin-top:12px">${ok ? `<button class="pri" data-go="hwl" data-id="${H.lesson}">${T('Homework', 'Uyga vazifa')} ${I('arrow-right')}</button>` : `<button class="pri" id="shAg">${I('rotate-ccw')}${T('Try again', 'Qayta urinish')}</button><button data-go="hwl" data-id="${H.lesson}">${T('Homework', 'Uyga vazifa')}</button>`}</div></div>`);
    const ag = q$('#shAg'); if (ag) ag.onclick = () => { SH.i = miss.length ? miss[0] - 1 : 0; SH.my = null; shRender(t, clip, lvl) };
  }
  /* word diff (longest common subsequence) */
  const norm = s => String(s).toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(Boolean);
  function diff(ref, typed) {
    const R = String(ref).split(/\s+/).filter(Boolean), A = R.map(w => norm(w).join(' ')), B = norm(typed), n = A.length, m = B.length;
    const L = [...Array(n + 1)].map(() => new Int16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = [], refR = []; let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { out.push({ t: 'ok', w: R[i] }); refR.push({ w: R[i], ok: 1 }); i++; j++ }
      else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { out.push({ t: 'bad', w: B[j] }); j++ }
      else { out.push({ t: 'miss', w: R[i] }); refR.push({ w: R[i], ok: 0 }); i++ }
    }
    const ok = refR.filter(x => x.ok).length;
    return { out, ref: refR, pct: n ? Math.round(ok / n * 100) : 0 };
  }
  const dictHTML = r => `<p style="font-size:18px;line-height:1.7;margin:0">${r.out.map(x => `<span class="${x.t}">${esc(x.w)}</span>`).join(' ')}</p><p style="margin:8px 0 0"><b>${r.pct}%</b> · <span class="ok">${T('correct', 'toʻgʻri')}</span> · <span class="miss">${T('missing', 'tushib qolgan')}</span> · <span class="bad">${T('wrong / extra', 'xato / ortiqcha')}</span></p>`;
  function shFinish(t, clip, lvl) {
    if (SH.hw) return shHwFinish(t, clip, lvl);
    const done = store.get('shdone', {}), D = SH.dict.filter(Boolean), pct = D.length ? Math.round(avg(D.map(x => x.pct))) : null;
    done[SH.key] = { at: Date.now(), m: SH.mode, pct }; store.set('shdone', done); if (window.exPts) exPts(SH.mode === 'dc' ? 'dictation' : 'shadow', SH.key, SH.mode === 'dc' ? Math.max(3, Math.round((pct || 0) / 10)) : 5);
    if (window.prepCelebrate) prepCelebrate(pct == null ? 1 : pct / 100, SH.mode === 'dc' ? T('Dictation', 'Diktant') + (pct != null ? ` · ${pct}%` : '') : 'Shadowing');
    app.innerHTML = page('audio-lines', T('Well done!', 'Barakalla!'), esc(clip[2]), `<div class="card">${SH.mode === 'dc' && pct != null ? `<div class="xbig">${pct}%<small> ${T('correct words', 'toʻgʻri soʻz')}</small></div>` : `<p style="font-size:18px">${T('You shadowed every sentence. Do it once more at full speed, then try the C1 version.', 'Hamma gaplarni takrorladingiz. Yana bir marta toʻliq tezlikda bajaring, keyin C1 variantini sinab koʻring.')}</p>`}
      <div class="row" style="margin-top:12px"><button class="pri" data-go="shadow" data-id="${t.id}|${clip[0]}|${lvl}">${I('rotate-ccw')}${T('Again', 'Qayta')}</button>${lvl === 'b2' ? `<button data-go="shadow" data-id="${t.id}|${clip[0]}|c1">C1 ${I('arrow-right')}</button>` : ''}<button data-go="shadow" data-id="${t.id}">${T('Other recordings', 'Boshqa audiolar')}</button></div></div>`);
  }

  /* =====================================================================
     4. Score prediction (student_report)
     ===================================================================== */
  const LV2S = { C1: 68, B2: 57, B1: 44, 'below B1': 30 };
  function skillRL(arr) {
    arr = arr || []; const mk = arr.filter(a => a.n >= 30);
    if (mk.length) { const last = mk.slice(-3); return { v: Math.round(avg(last.map(a => conv75(a.c, a.n)))), n: mk.length, src: 'mock', series: mk.map(a => [+new Date(a.at), conv75(a.c, a.n)]) } }
    const pt = arr.slice(-10); if (pt.length) { const c = pt.reduce((s, a) => s + a.c, 0), n = pt.reduce((s, a) => s + a.n, 0); return { v: conv75(c, n), n: pt.length, src: 'part' } }
    return null;
  }
  function predict(rep) {
    const K = {};
    K.l = skillRL(rep.listening); K.r = skillRL(rep.reading);
    const W = rep.writing || [], wm = W.filter(x => x.sc != null);
    if (wm.length) K.w = { v: Math.round(avg(wm.slice(-2).map(x => +x.sc))), n: wm.length, src: 'mock' };
    else { const L = []; W.slice(-3).forEach(x => Object.values(x.lv || {}).forEach(l => LV2S[l] && L.push(LV2S[l]))); if (L.length) K.w = { v: Math.round(avg(L)), n: W.length, src: 'task' } }
    const S = (rep.speaking || []).map(x => x.s75 != null ? +x.s75 : LV2S[x.level]).filter(x => x != null);
    if (S.length) K.s = { v: Math.round(avg(S.slice(-2))), n: S.length, src: 'mock' };
    const have = SKL.filter(([k]) => K[k]), o = have.length ? Math.round(avg(have.map(([k]) => K[k].v))) : null;
    // pace: Listening / Reading mocks over time, projected to the exam date
    let exam = rep.goal && rep.goal.exam ? new Date(rep.goal.exam) : null; if (exam && (isNaN(exam) || exam < Date.now())) exam = null;
    let proj = null;
    if (exam && o != null) {
      const days = (exam - Date.now()) / 864e5, P = {};
      have.forEach(([k]) => { let v = K[k].v; const s = K[k].series; if (s && s.length >= 3) { const xs = s.map(p => p[0] / 864e5), ys = s.map(p => p[1]), mx = avg(xs), my = avg(ys); const sl = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / (xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1); v = Math.max(0, Math.min(75, v + Math.max(-5, Math.min(10, sl * days)))) } P[k] = v });
      proj = { at: exam, v: Math.round(avg(Object.values(P))) };
    }
    return { K, o, n: have.length, proj, weak: have.length ? have.reduce((a, b) => K[a[0]].v <= K[b[0]].v ? a : b) : null };
  }
  const SRC = () => ({ mock: T('from full mocks', 'toʻliq mocklardan'), part: T('from parts (rough)', 'partlardan (taxminiy)'), task: T('from task feedback (rough)', 'topshiriq feedbackidan (taxminiy)') });
  const GO = { l: 'listening', r: 'reading', w: 'writing', s: 'pmock' };
  function predHTML(p, forParent) {
    if (p.o == null) return `<div class="card"><p style="margin:0">${forParent ? T('There are no test results yet.', 'Hali test natijalari yoʻq.') : T('No results yet. Take a Reading or Listening test and come back.', 'Hali natija yoʻq. Reading yoki Listening test ishlang va qayting.')}</p>${forParent ? '' : `<div class="row" style="margin-top:12px"><button class="pri" data-go="reading">Reading</button><button data-go="listening">Listening</button></div>`}</div>`;
    const r = p.n === 4 ? 4 : 6, lo = Math.max(0, p.o - r), hi = Math.min(75, p.o + r);
    return `<div class="card"><span class="xtag">${I('trending-up')} ${T('Predicted exam score', 'Taxminiy imtihon balli')}</span>
      <div class="row" style="align-items:flex-end;gap:16px;margin-top:8px"><div class="xbig">${p.o}<small> / 75</small></div>${chip(lvOf(p.o))}<span class="note">${T('likely range', 'ehtimoliy oraliq')} ${lo}–${hi}</span></div>${scoreBar(p.o)}
      <p class="note" style="margin:0">${T(`Based on ${p.n} of 4 skills.`, `4 ta koʻnikmadan ${p.n} tasi boʻyicha.`)}${p.n < 4 ? ' ' + T('Results in every skill make the prediction more accurate.', 'Har bir koʻnikmadan natija boʻlsa, prognoz aniqroq boʻladi.') : ''}</p>
      ${p.proj ? `<p style="margin:10px 0 0">${I('calendar-days')} ${T(`At this pace, on the exam day (${fmtD(p.proj.at)}): about <b>${p.proj.v}</b>`, `Shu surʼatda imtihon kuni (${fmtD(p.proj.at)}): taxminan <b>${p.proj.v}</b>`)} ${chip(lvOf(p.proj.v))}</p>` : ''}</div>
      <div class="xgrid" style="margin-top:14px">${SKL.map(([k, n, ic, c]) => { const x = p.K[k]; return `<div class="card xsk" style="--c:${c}"><span class="ic">${I(ic)}</span><b>${n}</b>${x ? `<span><b style="font-size:22px">${x.v}</b> <span class="note">/75</span> ${chip(lvOf(x.v))}<br><small class="note">${SRC()[x.src]} · ${x.n}</small></span>` : `<span class="note">${T('No results yet', 'Hali natija yoʻq')}${forParent ? '' : ` · <a href="#" data-go="${GO[k]}">${T('take a test', 'test ishlash')}</a>`}</span>`}</div>` }).join('')}</div>
      ${p.weak ? `<div class="card" style="margin-top:14px"><b>${I('target')} ${T('Focus', 'Eʼtibor bering')}: ${p.weak[1]}</b><p class="note" style="margin:6px 0 0">${T('Raising your weakest skill raises the overall score fastest.', 'Eng zaif koʻnikmani koʻtarish umumiy ballni eng tez oshiradi.')}</p>${forParent ? '' : `<div class="row" style="margin-top:10px"><button class="pri" data-go="${GO[p.weak[0]]}">${p.weak[1]} ${I('arrow-right')}</button></div>`}</div>` : ''}`;
  }
  const needLogin = (icon, title, text) => page(icon, title, text, `<div class="card"><p style="margin:0 0 12px">${T('Log in to use this. It is free.', 'Buning uchun kiring. Bu bepul.')}</p><button class="pri" data-go="account">${I('log-in')}${T('Log in', 'Kirish')}</button></div>`);
  /* =====================================================================
     4b. "Mening ballim": prediction + level map + calculator on one screen
     ===================================================================== */
  RV.score = async function () {
    const me = ME(), M = window.uxMap;
    app.innerHTML = page('gauge', T('My level', 'Darajam'), T('Level test, your estimated exam score, every exam part and the 0–75 calculator on one page.', 'Daraja testi, taxminiy imtihon ballingiz, imtihonning har bir parti va 0–75 kalkulyator bitta sahifada.'), `
      <nav class="sctabs" aria-label="${T('Sections', 'Boʻlimlar')}">${[['scTop', 'gauge', T('My score', 'Ballim')], ['scMap', 'map', T('Level map', 'Xarita')], ['scCalc', 'calculator', T('Calculator', 'Kalkulyator')]].map(([id, ic, l]) => `<button type="button" class="sm" data-sc="${id}">${I(ic)}${l}</button>`).join('')}</nav>
      <span id="scTop"></span>${window.uxLevelCard ? uxLevelCard() : ''}${window.chkHTML ? chkHTML() : ''}<section id="scPred"><h2>${I('trending-up')} ${T('Predicted exam score', 'Taxminiy imtihon balli')}</h2><div id="scPredB">${me ? skel(2) : `<div class="card">${(() => { const U = window.uxInfo ? uxInfo() : {}; const ok = e => e && e.known >= 2 ? e : null, r = ok(U.eR), l = ok(U.eL); if (!r && !l) return ''; const box = (n, e) => e ? `<div style="flex:1;min-width:130px;padding:12px 14px;border-radius:14px;background:var(--soft)"><span class="note">${n}</span><b style="display:block;font-size:28px">${e.v}<small style="font-size:14px;color:var(--mut)">/75</small></b><span class="note">${e.known}/${e.all} ${T('parts tried', 'part ishlangan')}</span></div>` : ''; return `<p style="margin:0 0 10px"><b>${T('From the tests on this device', 'Shu qurilmadagi testlaringizdan')}:</b></p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">${box('Reading', r)}${box('Listening', l)}</div>` })()}<p style="margin:0 0 12px">${T('Log in (free) and we predict your exam score from all your results.', 'Kiring (bepul) va barcha natijalaringizdan imtihon ballingizni taxmin qilamiz.')}</p><button class="pri" data-go="account">${I('log-in')}${T('Log in', 'Kirish')}</button></div>`}</div></section>
      <section id="scMap" style="margin-top:26px">${M ? M.html() : ''}</section>
      <details class="card scCalc" id="scCalc" style="margin-top:26px"><summary style="cursor:pointer;font-weight:800;font-size:18px">${I('calculator')} ${T('Score calculator', 'Ball kalkulyatori')} <span class="note" style="font-weight:400;font-size:14px">· ${T('type your scores and see the level', 'ballaringizni yozing va darajani biling')}</span></summary><div id="scCalcB" style="margin-top:14px"></div></details>`, 1);
    if (M) M.bind(q$('#scMap'));
    const cd = q$('#scCalc'); if (cd) { if (store.get('calc', null) && !me) cd.open = true; calcInto(q$('#scCalcB')) }
    const jump = id => { const el = q$('#' + id); if (!el) return; if (id === 'scCalc' && cd) cd.open = true; el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) };
    app.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => jump(b.dataset.sc));
    /* old deep links (#calc, #map, #predict) open this page at the right section */
    const old = { '#calc': 'scCalc', '#map': 'scMap', '#predict': 'scPred' }[location.hash]; if (old) setTimeout(() => jump(old), 60);
    if (!me) return;
    let rep; try { rep = await live(rpc('student_report', { p_sid: me.sid, p_pin: me.pin })) } catch (e) { const b = q$('#scPredB'); if (b) b.innerHTML = `<div class="card"><p style="margin:0">${/function|schema/i.test(e.message) ? T('This feature is being set up. Try again later.', 'Bu imkoniyat sozlanmoqda. Keyinroq urinib koʻring.') : esc(e.message)}</p></div>`; return }
    const b = q$('#scPredB'); if (__curView() !== 'score' || !b) return;
    b.innerHTML = predHTML(predict(rep || {})) + `<p class="note">${T('A prediction, not a promise: it uses your latest results and the approximate 0–75 bands.', 'Bu vaʼda emas, prognoz: oxirgi natijalaringiz va taxminiy 0–75 jadvalidan foydalanadi.')}</p>`;
  };
  /* "Darajam" has ONE owner: RV.score (this file). Old routes are aliases; #darajam is not in index.html's start-up list, so it is handled here. */
  ['map', 'predict', 'calc', 'darajam'].forEach(k => { RV[k] = () => go('score') });
  addEventListener('load', () => setTimeout(() => { try { if (/^#(darajam|mylevel)$/.test(location.hash) && __curView() === 'home') go('score') } catch (e) { } }, 0));

  /* =====================================================================
     5. Questions about feedback (Premium)
     ===================================================================== */
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .split(/\n/).reduce((a, l) => { const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/); if (m) { if (!a.ul) { a.h += '<ul>'; a.ul = 1 } a.h += `<li>${m[1]}</li>` } else { if (a.ul) { a.h += '</ul>'; a.ul = 0 } a.h += l.trim() ? `<p style="margin:4px 0">${l}</p>` : '' } return a }, { h: '', ul: 0 });
  const mdH = s => { const r = md(s); return r.h + (r.ul ? '</ul>' : '') };
  /* "Ask a question about this feedback": a small box under Writing / Speaking feedback (Premium, uses the tutor limit). */
  window.askBox = function (host, ctx) {
    if (!host || host.querySelector('.xask')) return;
    const box = document.createElement('div'); box.className = 'xask'; box.style.marginTop = '14px';
    box.innerHTML = `<button type="button" class="xaskb">${I('message-circle')}${T('Ask a question about this feedback', 'Feedback boʻyicha savol berish')}${window.pmIsPrem && pmIsPrem() ? '' : ' <span class="xb">Premium</span>'}</button>`;
    host.appendChild(box);
    const H = [];
    box.querySelector('.xaskb').onclick = async () => {
      const me = ME(); if (!me) return go('account');
      let prem = false; try { prem = !!(await pmState()) } catch (e) { }
      if (!prem) { if (window.pmSheet) pmSheet(['message-circle', '💬', T('Ask about your feedback', 'Feedback boʻyicha savol'), T('Not sure why something is a mistake? Ask and get an answer in Uzbek, right under your feedback.', 'Nega xato ekani tushunarsizmi? Soʻrang va javobni shu feedback ostida oʻzbekcha oling.')]); else go('premium'); return }
      box.innerHTML = `<div class="card" style="margin:0;padding:14px"><div class="xchat" style="max-height:340px"></div><div class="xsend"><textarea maxlength="800" placeholder="${T('For example: why is this wrong?', 'Masalan: nega bu xato?')}"></textarea><button class="pri" aria-label="${T('Send', 'Yuborish')}">${I('send')}</button></div><p class="note xl" style="margin:6px 0 0"></p></div>`;
      const C = box.querySelector('.xchat'), ta = box.querySelector('textarea'), sb = box.querySelector('.xsend button');
      const draw = () => { C.innerHTML = H.length ? H.map(m => `<div class="xmsg ${m.r}">${m.r === 'a' ? mdH(m.t) : esc(m.t).replace(/\n/g, '<br>')}</div>`).join('') : `<div class="xmsg a">${T('Ask anything about this feedback: a mistake, a word, how to say it better.', 'Shu feedback boʻyicha istalgan savol: xato, soʻz, qanday yaxshiroq aytish.')}</div>`; C.scrollTop = C.scrollHeight };
      draw(); ta.focus();
      let busy = false;
      const send = async () => {
        const t = ta.value.trim(); if (!t || busy) return; busy = true; ta.value = ''; H.push({ r: 'u', t }); draw();
        C.insertAdjacentHTML('beforeend', `<div class="xmsg a"><span class="spin" style="width:18px;height:18px;display:inline-block;vertical-align:middle"></span></div>`); C.scrollTop = C.scrollHeight;
        const d = await fnPost({ tutor: { sid: me.sid, pin: me.pin, lang: LANG(), msgs: H.slice(-8), ctx: String(ctx || '').slice(0, 3000) } });
        busy = false; if (!box.isConnected) return;
        if (d.a) H.push({ r: 'a', t: d.a }); else { H.pop(); ta.value = t }
        draw();
        if (d.left != null) box.querySelector('.xl').textContent = T(`Questions left today: ${d.left}`, `Bugun qolgan savollar: ${d.left}`);
        if (!d.a) C.insertAdjacentHTML('beforeend', `<div class="xmsg a">${{ limit: T('Today\'s questions are used up. Come back tomorrow!', 'Bugungi savollar tugadi. Ertaga qayting!'), premium: T('This is a Premium feature.', 'Bu Premium imkoniyati.'), login: T('Please log in again.', 'Iltimos, qaytadan kiring.'), net: T('No internet connection.', 'Internet aloqasi yoʻq.') }[d.error] || T('Busy right now. Try again in a minute.', 'Hozir band. Bir daqiqadan keyin qayta urinib koʻring.')}</div>`);
      };
      sb.onclick = send; ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } };
    };
  };

  /* =====================================================================
     6. Entry points on the landing page and the dashboard
     ===================================================================== */
  /* 2026-12-12 merge: Level test + My score = "Darajam"; Mistake book + My words = "Takrorlash"; shadowing lives in Speaking */
  const TOOLS = () => [
    ['darajam', 'gauge', '#e5484d', T('My level', 'Darajam'), T('Level test, predicted score, every part, calculator', 'Daraja testi, taxminiy ball, har bir part, kalkulyator')],
    ['mistakes', 'repeat', '#d97706', T('Review', 'Takrorlash'), T('Your mistakes and your words, as cards', 'Xatolaringiz va soʻzlaringiz, kartochkada')],
  ];
  const toolBtn = ([g, ic, c, n, s, pm]) => `<button class="xtool rv" data-go="${g}" style="--c:${c}"><span class="ic">${I(ic)}</span><span><b>${n}${pm ? '<span class="xb">Premium</span>' : ''}</b><small>${s}</small></span></button>`;
  window.prepTools = () => TOOLS();
  window.prepExtra = function (where) {
    if (where === 'landing') {
      const h = app.querySelector('.ph'); if (!h || app.querySelector('#xDemo')) return;
      h.insertAdjacentHTML('afterend', `<section class="ls" id="xDemo"><div class="card xdemo"><div><span class="xtag">${I('zap')} ${T('Instant demo', 'Tezkor demo')}</span><h2 style="margin:8px 0">${T('Find out your level without signing up', 'Roʻyxatdan oʻtmasdan darajangizni biling')}</h2><p class="note" style="font-size:16px">${T('Answer one Speaking question for 15 seconds and get your estimated level with tips. Free.', 'Bitta Speaking savoliga 15 soniya javob bering va maslahatlar bilan taxminiy darajangizni oling. Bepul.')}</p>
        <div class="row"><button class="pri big" data-go="demo">${I('mic')}${T('Try the free demo', 'Bepul demoni sinash')}</button><button class="big" data-go="score">${I('calculator')}${T('Score calculator', 'Ball kalkulyatori')}</button></div></div>
        <div class="qbox"><span class="xtag">${I('audio-lines')} Part 1</span><p class="xq">"Tell me about your hometown. What do you like most about living there?"</p><p class="note" style="margin:0">${I('timer')} 15 ${T('seconds', 'soniya')} · ${I('shield-check')} ${T('no sign-up', 'roʻyxatdan oʻtmasdan')}</p></div></div></section>`);
    }
    if (where === 'dashboard' && false) { /* Tools block merged into the "Mashq" group (2026-12-12) */
      const g = app.querySelector('#pdEnd') || app.querySelector('.pdg'); if (!g || app.querySelector('#xTools')) return;
      g.insertAdjacentHTML(g.id === 'pdEnd' ? 'beforebegin' : 'afterend', `<section class="hub hgrp" id="xTools"><div class="hh"><div><h2><span class="hgi">${I('zap')}</span>${T('Tools', 'Vositalar')}</h2><p>${T('My score, my words and shadowing.', 'Darajam, Lugʻatim va shadowing.')}</p></div></div><div class="xtl">${TOOLS().filter(t => !['mistakes', 'level'].includes(t[0])).map(toolBtn).join('')}</div></section>`);
    }
  };
})();
