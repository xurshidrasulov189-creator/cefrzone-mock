/* CEFRprep live Speaking coach (2026-12-13, Islamov picked idea 1: "ELSA, but with Multilevel questions"). Prep site only.
   View 'coach' (#coach):
   1. "Talaffuz" (free): read a sentence aloud; while you speak, words turn green live (browser speech recognition);
      then missed words turn red, tap any word to hear it slowly + a short Uzbek tip for Uzbek-speaker sounds (th, w/v, -ed …).
      Sentences: sound drills written for Uzbek speakers + B2 sample answers from the question bank.
   2. "Savolga javob" (Premium): answer a real Multilevel question (30 or 60 s). The student-bot Edge Function ({coach})
      returns every word marked good/ok/bad, pronunciation problems with IPA + tip, grammar fixes and a corrected answer,
      which is read aloud; "Endi siz ayting" turns it into a read-aloud drill. If the function is the older version
      (no {coach}), the answer goes to {practice} and is mapped (no word colours then).
   3. "Qiyin soʻzlarim": words that came out red, to drill again (localStorage mls_coachw).
   Voice: the browser's English voice; if the browser has none (Telegram on Android) a logged-in student gets a WAV from {tts}.
   Uses the main script's window exports (app, T, esc, go, ME, store, CLOUD, bank, __curView, LANG). Never says "AI". */
(function () {
  if (window.SITE !== 'prep') return;
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const q$ = s => app.querySelector(s);
  const cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const prem = () => !!(window.pmIsPrem && pmIsPrem());
  const SRc = window.SpeechRecognition || window.webkitSpeechRecognition;
  const inTg = () => !!(window.Telegram && Telegram.WebApp && Telegram.WebApp.initData);
  const vib = (t) => { try { window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred(t) } catch (e) { } };

  /* ---------- Edge Function ---------- */
  async function fnPost(body, ms) {
    const c = CLOUD(); if (!c || !c.url) return { error: 'net' };
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms || 90000); let r, d;
    try { r = await fetch(c.url.replace(/\/+$/, '') + '/functions/v1/student-bot', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', apikey: c.key }, body: JSON.stringify(body) }); d = await r.json().catch(() => ({})) }
    catch (e) { return { error: 'net' } } finally { clearTimeout(tm) }
    d = d && typeof d === 'object' ? d : {};
    if (!r.ok && !d.error) d.error = 'busy';
    return d;
  }
  const b64 = bl => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = rej; f.readAsDataURL(bl) });
  const pickMime = () => { for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; return '' };
  async function recStart() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const m = pickMime(), r = new MediaRecorder(s, m ? { mimeType: m, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 }), ch = [];
    r.ondataavailable = e => e.data.size && ch.push(e.data); r.start(250);
    const fin = () => { s.getTracks().forEach(t => t.stop()); return new Blob(ch, { type: r.mimeType || m || 'audio/webm' }) };
    return { stream: s, stop: () => new Promise(res => { if (r.state === 'inactive') return res(fin()); r.addEventListener('stop', () => res(fin()), { once: true }); r.stop() }) };
  }
  const micErr = e => /NotAllowed|Permission|denied/i.test(String(e && (e.name || e.message))) ? T('The microphone is blocked. Allow it in your browser settings and try again.', 'Mikrofon bloklangan. Brauzer sozlamalarida ruxsat bering va qayta urinib koʻring.') : T('Could not start the microphone on this device.', 'Bu qurilmada mikrofonni yoqib boʻlmadi.');

  /* ---------- voice: browser English voice, else {tts} ---------- */
  let voices = [];
  const loadV = () => { try { voices = speechSynthesis.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang)) } catch (e) { } };
  try { if (window.speechSynthesis) { loadV(); speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', loadV) : 0 } } catch (e) { }
  const pickVoice = () => voices.find(v => /en-GB/i.test(v.lang) && /Google|Natural|Sonia|Libby|Ryan|Daniel|Serena/i.test(v.name)) || voices.find(v => /en-GB/i.test(v.lang)) || voices.find(v => /en-US/i.test(v.lang)) || voices[0];
  const ttsCache = new Map(); let curAudio = null;
  function stopVoice() { try { speechSynthesis.cancel() } catch (e) { } if (curAudio) { try { curAudio.pause() } catch (e) { } curAudio = null } }
  async function speak(text, slow) {
    text = String(text || '').trim(); if (!text) return; stopVoice();
    if (!voices.length) { loadV(); if (!voices.length) await new Promise(r => setTimeout(r, 400)), loadV() }
    if (window.speechSynthesis && voices.length) {
      return new Promise(res => { try { const u = new SpeechSynthesisUtterance(text); u.voice = pickVoice(); u.lang = u.voice ? u.voice.lang : 'en-GB'; u.rate = slow ? .68 : .95; let d = 0; const f = () => { if (!d) { d = 1; res() } }; u.onend = f; u.onerror = f; setTimeout(f, 2500 + text.length * (slow ? 160 : 110)); speechSynthesis.speak(u) } catch (e) { res() } });
    }
    const me = ME(); if (!me) { toast(T('Log in to hear the voice on this phone.', 'Bu telefonda ovozni eshitish uchun kiring.')); return }
    const k = (slow ? 's|' : 'n|') + text; let url = ttsCache.get(k);
    if (!url) {
      toast(T('Preparing the voice…', 'Ovoz tayyorlanmoqda…'));
      const d = await fnPost({ tts: { sid: me.sid, pin: me.pin, text, slow: !!slow } }, 40000);
      if (!d.wav) { toast(T('Could not play the voice now. Try again later.', 'Hozir ovozni ijro etib boʻlmadi. Keyinroq urinib koʻring.')); return }
      url = 'data:audio/wav;base64,' + d.wav; ttsCache.set(k, url); toast('')
    }
    return new Promise(res => { const a = new Audio(url); curAudio = a; a.onended = a.onerror = () => res(); a.play().catch(() => res()) });
  }
  function toast(msg) {
    let t = document.getElementById('cchToast'); if (!t) { t = document.createElement('div'); t.id = 'cchToast'; t.setAttribute('role', 'status'); document.body.appendChild(t) }
    if (!msg) { t.classList.remove('on'); return }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ---------- tips for Uzbek speakers (no server needed) ---------- */
  const SILENT = { know: 'k', knee: 'k', knife: 'k', knock: 'k', knowledge: 'k', write: 'w', wrong: 'w', written: 'w', listen: 't', often: 't', castle: 't', fasten: 't', island: 's', wednesday: 'd', half: 'l', walk: 'l', talk: 'l', could: 'l', would: 'l', should: 'l', calm: 'l', climb: 'b', comb: 'b', doubt: 'b', debt: 'b', thumb: 'b', honest: 'h', hour: 'h', honour: 'h', foreign: 'g', sign: 'g', design: 'g', answer: 'w', psychology: 'p', receipt: 'p', guest: 'u', guitar: 'u', building: 'u', business: 'i' };
  const IPA = { the: 'ðə', think: 'θɪŋk', thing: 'θɪŋ', three: 'θriː', through: 'θruː', thought: 'θɔːt', with: 'wɪð', that: 'ðæt', this: 'ðɪs', they: 'ðeɪ', there: 'ðeə', their: 'ðeə', weather: 'ˈweðə', whether: 'ˈweðə', work: 'wɜːk', world: 'wɜːld', word: 'wɜːd', walk: 'wɔːk', would: 'wʊd', very: 'ˈveri', vegetables: 'ˈvedʒtəblz', usually: 'ˈjuːʒuəli', comfortable: 'ˈkʌmftəbl', interesting: 'ˈɪntrəstɪŋ', important: 'ɪmˈpɔːtnt', development: 'dɪˈveləpmənt', photograph: 'ˈfəʊtəɡrɑːf', photography: 'fəˈtɒɡrəfi', environment: 'ɪnˈvaɪrənmənt', vocabulary: 'vəˈkæbjələri', advertisement: 'ədˈvɜːtɪsmənt', determine: 'dɪˈtɜːmɪn', clothes: 'kləʊðz', month: 'mʌnθ', health: 'helθ', wealth: 'welθ', breathe: 'briːð', birthday: 'ˈbɜːθdeɪ', mother: 'ˈmʌðə', father: 'ˈfɑːðə', brother: 'ˈbrʌðə', together: 'təˈɡeðə', education: 'ˌedʒuˈkeɪʃn', sheep: 'ʃiːp', ship: 'ʃɪp', full: 'fʊl', fool: 'fuːl', live: 'lɪv', leave: 'liːv', walked: 'wɔːkt', wanted: 'ˈwɒntɪd', played: 'pleɪd', watched: 'wɒtʃt', needed: 'ˈniːdɪd', lived: 'lɪvd' };
  function tips(word) {
    const w = String(word || '').toLowerCase().replace(/[^a-z']/g, ''), out = [];
    if (!w) return out;
    if (SILENT[w]) out.push(T(`"${SILENT[w]}" is silent in "${w}".`, `"${w}" soʻzida "${SILENT[w]}" harfi aytilmaydi.`));
    if (/th/.test(w)) out.push(T('th: put the tip of your tongue between your teeth and blow (not t, d, s or z).', 'th: til uchini tishlar orasiga qoʻying va havo chiqaring (t, d, s yoki z emas).'));
    if (/^w|[^a-z]w|wh/.test(' ' + w) && !SILENT[w]) out.push(T('w: round your lips and push them forward; your teeth must not touch your lip (not v).', 'w: lablarni dumaloq qilib oldinga choʻzing; tishlar labga tegmasin (v emas).'));
    if (/v/.test(w)) out.push(T('v: top teeth gently touch the lower lip, with voice.', 'v: yuqori tishlar pastki labga yengil tegadi, ovoz bilan.'));
    if (/[a-z]{2,}ed$/.test(w) && !/(eed|need|bed|red|shed)$/.test(w)) {
      const p = w.slice(0, -2), e = /[td]$/.test(p) ? '/ɪd/' : /(p|k|f|s|sh|ch|x|ss|c)$/.test(p) || /(ce|se|ke|pe)$/.test(w.slice(0, -1)) ? '/t/' : '/d/';
      out.push(T(`-ed here sounds ${e}.`, `Bu yerda -ed ${e} deb aytiladi${e === '/ɪd/' ? '' : ', alohida boʻgʻin emas'}.`));
    }
    if (/(tion|sion)s?$/.test(w)) out.push(T('-tion / -sion sounds "shən".', '-tion / -sion "shən" deb aytiladi.'));
    if (/ng$/.test(w)) out.push(T('-ng: no "g" sound at the end (sing = /sɪŋ/).', '-ng: oxirida "g" eshitilmasin (sing = /sɪŋ/).'));
    if (/(ee|ea)/.test(w)) out.push(T('ee / ea: a long /iː/, longer than Uzbek "i".', 'ee / ea: choʻziq /iː/, oʻzbekcha "i" dan uzunroq.'));
    if (/r/.test(w) && out.length < 2) out.push(T('r: soft, do not roll it; in British English an r before a consonant is not pronounced.', 'r: yumshoq ayting, titratmang; ingliz (British) talaffuzida undoshdan oldingi r aytilmaydi.'));
    if (!out.length && w.length > 6) out.push(T('Long word: say it slowly by syllables, then find the stressed one.', 'Uzun soʻz: boʻgʻinlab sekin ayting, keyin urgʻuli boʻgʻinni toping.'));
    return out.slice(0, 2);
  }

  /* ---------- drill sentences ---------- */
  const SOUNDS_ = () => [
    ['th', 'th /θ/ /ð/', ['I think the third question is the most difficult one.', 'My mother and father thought about it together.', 'There are three things that I really like about this city.', 'Both of my brothers have birthdays this month.', 'Although the weather was bad, they went there anyway.']],
    ['w', 'w / v', ['We usually walk to work when the weather is warm.', 'I would visit my village every week if I were free.', 'Social networks have a very wide influence on the world.', 'What was the worst view you have ever seen?', 'Video games waste a lot of valuable time.']],
    ['ed', '-ed', ['I watched a film and then walked home.', 'We wanted to go out, but it started to rain.', 'She needed help, so I helped her and she smiled.', 'They played football and talked about it for hours.', 'I visited my uncle and stayed there for a week.']],
    ['vow', T('long and short vowels', 'uzun va qisqa unlilar'), ['Please leave the ship and sit on that seat.', 'The pool is full of people this week.', 'I live near a big green park and feel free there.', 'He bought a cheap bag but it was not his.', 'Look at the moon over the wood.']],
    ['str', T('word stress', 'urgʻu'), ['Education is important for the development of the country.', 'Photography became my favourite hobby recently.', 'Protecting the environment is everybody\'s responsibility.', 'Advertisements can be quite interesting and comfortable to watch.', 'Technology has completely changed communication.']],
  ];
  let BANKQ = null;
  async function bankData() {
    if (BANKQ) return BANKQ; let B; try { B = await bank() } catch (e) { B = { topics: [] } }
    const sents = [], qs = [];
    (B.topics || []).forEach(t => {
      const tn = LANG() === 'uz' ? t.uz : t.en, P2 = t.p2 && !Array.isArray(t.p2) ? [t.p2] : (t.p2 || []);
      [['1.1', Array.isArray(t.p11) ? t.p11 : []], ['2', P2]].forEach(([part, arr]) => arr.forEach(x => {
        const qq = x && (x.q || (Array.isArray(x.qs) && x.qs.join('\n'))); if (qq) qs.push({ q: qq, part, topic: tn });
        const tx = x && x.b2 && x.b2.text; if (tx) String(tx).split(/(?<=[.!?])\s+/).forEach(s => { const n = s.split(/\s+/).length; if (n >= 6 && n <= 18) sents.push({ s, topic: tn }) });
      }));
    });
    return (BANKQ = { sents, qs });
  }
  const rnd = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- word alignment (LCS) ---------- */
  const nw = s => String(s).toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9']/g, '');
  const NUM = { '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten' };
  const heardWords = h => String(h).split(/\s+/).map(nw).filter(Boolean).map(w => NUM[w] || w);
  function align(ref, heard) {
    const A = ref.map(nw), B = heardWords(heard), n = A.length, m = B.length;
    const L = [...Array(n + 1)].map(() => new Int16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] && A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ok = new Array(n).fill(0); let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] && A[i] === B[j]) { ok[i] = 1; i++; j++ } else if (L[i][j + 1] >= L[i + 1][j]) j++; else i++ }
    A.forEach((a, k) => { if (!a) ok[k] = 1 });
    return ok;
  }

  /* ---------- hard words ---------- */
  const HW = () => store.get('coachw', {});
  function addHard(word, info) {
    const w = nw(word); if (!w || w.length < 2) return; const H = HW();
    H[w] = Object.assign(H[w] || { n: 0 }, info || {}, { n: ((H[w] && H[w].n) || 0) + 1, at: Date.now() });
    const keys = Object.keys(H); if (keys.length > 60) keys.sort((a, b) => H[a].at - H[b].at).slice(0, keys.length - 60).forEach(k => delete H[k]);
    store.set('coachw', H);
  }
  function goodHard(word) { const w = nw(word), H = HW(); if (H[w]) { H[w].ok = (H[w].ok || 0) + 1; if (H[w].ok >= 2) delete H[w]; store.set('coachw', H) } }

  /* ---------- page ---------- */
  const head = (sub) => `<div class="xhd"><span class="xhi">${I('speech')}</span><div><h1>${T('Live Speaking coach', 'Jonli Speaking murabbiy')}</h1><p class="note">${sub}</p></div></div>`;
  const tabs = k => `<div class="cch-tabs" role="tablist">
    <button role="tab" aria-selected="${k === 'read'}" data-go="coach" data-id="read">${I('volume-2')}${T('Pronunciation', 'Talaffuz')}</button>
    <button role="tab" aria-selected="${k === 'ans'}" data-go="coach" data-id="ans">${I('mic')}${T('Answer a question', 'Savolga javob')}${prem() ? '' : '<span class="xb">Premium</span>'}</button>
    <button role="tab" aria-selected="${k === 'hard'}" data-go="coach" data-id="hard">${I('target')}${T('My hard words', 'Qiyin soʻzlarim')}${Object.keys(HW()).length ? ` <small>${Object.keys(HW()).length}</small>` : ''}</button></div>`;
  let S = null; // current drill / answer state
  function cleanup() { stopVoice(); const s = S; S = null; if (!s) return; if (s.sr) { try { s.sr.abort() } catch (e) { } } if (s.rec) { s.rec.stop().catch(() => { }) } if (s.tm) { clearInterval(s.tm); clearTimeout(s.tm) } }

  window.RV = window.RV || {};
  RV.coach = async function (arg) {
    cleanup();
    const a = String(arg || ''), [k, ...rest] = a.split(':'), mode = ['read', 'ans', 'hard'].includes(k) ? k : 'read';
    app.innerHTML = `<div class="xw cch">${head(T('Speak, and see every word you said right or wrong at once. Then hear the correct version.', 'Gapiring va har bir soʻzingiz toʻgʻri yoki xato ekanini darhol koʻring. Keyin toʻgʻri variantni eshiting.'))}${tabs(mode)}<div id="cchB">${typeof skel === 'function' ? skel(2) : ''}</div></div>`;
    if (mode === 'read') return readHome(rest.join(':'));
    if (mode === 'ans') return ansHome();
    return hardHome();
  };
  const box = () => q$('#cchB');

  /* ===== 1. read aloud ===== */
  async function readHome(sel) {
    const D = await bankData(); if (cv() !== 'coach') return;
    let text = '', label = '';
    if (sel && sel.startsWith('t=')) { text = decodeURIComponent(sel.slice(2)); label = T('Your corrected answer', 'Tuzatilgan javobingiz') }
    else if (sel && sel.startsWith('w=')) { text = decodeURIComponent(sel.slice(2)); label = T('Hard word', 'Qiyin soʻz') }
    else {
      const snd = SOUNDS_().find(x => x[0] === sel);
      if (snd) { text = rnd(snd[2]); label = snd[1] }
      else if (sel === 'bank' && D.sents.length) { const x = rnd(D.sents); text = x.s; label = x.topic }
      else { const s0 = rnd(SOUNDS_()); text = rnd(s0[2]); label = s0[1]; sel = s0[0] }
    }
    const chips = `<div class="cch-chips">${SOUNDS_().map(s => `<button class="sm${s[0] === sel ? ' on' : ''}" data-go="coach" data-id="read:${s[0]}">${esc(s[1])}</button>`).join('')}${D.sents.length ? `<button class="sm${sel === 'bank' ? ' on' : ''}" data-go="coach" data-id="read:bank">${T('Sample answers', 'Namuna javoblar')}</button>` : ''}</div>`;
    drill(text, label, chips, sel);
  }
  function drill(text, label, chips, sel) {
    const W = text.split(/\s+/).filter(Boolean);
    S = { mode: 'read', text, W, ok: new Array(W.length).fill(0), done: false, my: null };
    const canLive = !!SRc;
    box().innerHTML = `${chips || ''}<div class="card cch-card">
      <div class="row" style="justify-content:space-between"><span class="xtag">${esc(label || T('Read aloud', 'Ovoz chiqarib oʻqing'))}</span><span class="cch-score" id="cchSc" hidden></span></div>
      <p class="cch-sent" id="cchS">${W.map((w, i) => `<button class="cw" data-i="${i}">${esc(w)}</button>`).join(' ')}</p>
      <div class="cch-ctl">
        <button id="cchL" class="cch-ib" aria-label="${T('Listen', 'Tinglash')}">${I('volume-2')}<span>${T('Listen', 'Tinglash')}</span></button>
        <button id="cchMic" class="cch-mic" aria-label="${T('Speak', 'Gapirish')}">${I('mic')}</button>
        <button id="cchSl" class="cch-ib" aria-label="${T('Slowly', 'Sekin')}">${I('hourglass')}<span>${T('Slowly', 'Sekin')}</span></button>
      </div>
      <p class="note cch-st" id="cchSt">${canLive ? T('Tap the microphone and read the sentence. Words turn green as you say them.', 'Mikrofonni bosing va gapni oʻqing. Aytgan soʻzlaringiz yashil boʻlib boradi.') : T('Tap the microphone and read the sentence.', 'Mikrofonni bosing va gapni oʻqing.')}</p>
      <div id="cchX"></div>
      <div class="row cch-nav"><button id="cchMy" class="sm" hidden>${I('circle-play')}${T('My voice', 'Mening ovozim')}</button><span style="flex:1"></span><button class="sm" id="cchNx">${I('shuffle')}${T('Next sentence', 'Keyingi gap')}</button></div>
    </div>${!canLive ? noLive() : ''}`;
    q$('#cchL').onclick = () => speak(text);
    q$('#cchSl').onclick = () => speak(text, true);
    q$('#cchNx').onclick = () => RV.coach('read:' + (sel && /^(th|w|ed|vow|str|bank)$/.test(sel) ? sel : ''));
    q$('#cchS').onclick = e => { const b = e.target.closest('.cw'); if (b) wordSheet(W[+b.dataset.i], null) };
    q$('#cchMic').onclick = () => S && S.recOn ? readStop() : readGo();
    q$('#cchMy').onclick = () => S && S.my && new Audio(URL.createObjectURL(S.my)).play();
    const ob = q$('#cchOut'); if (ob) ob.onclick = openOutside;
  }
  function noLive() {
    return `<div class="card cch-nolive"><p style="margin:0">${I('triangle-alert')} ${inTg()
      ? T('Live word checking does not work inside Telegram on this phone. Open the site in Chrome for green/red words.', 'Bu telefonda Telegram ichida soʻzlarni jonli tekshirib boʻlmaydi. Yashil/qizil soʻzlar uchun saytni Chrome’da oching.')
      : T('This browser cannot check words live. Use Chrome or Safari for green/red words.', 'Bu brauzer soʻzlarni jonli tekshira olmaydi. Yashil/qizil soʻzlar uchun Chrome yoki Safari’dan foydalaning.')}
      ${prem() ? T(' With Premium you still get a full check after you speak.', ' Premium bilan gapirib boʻlgach baribir toʻliq tekshiruv olasiz.') : ''}</p>${inTg() ? `<button class="sm" id="cchOut" style="margin-top:10px">${I('arrow-up-right')}${T('Open in browser', 'Brauzerda ochish')}</button>` : ''}</div>`;
  }
  function openOutside() { const u = location.href.split('#')[0] + '#coach'; try { window.Telegram?.WebApp?.openLink ? Telegram.WebApp.openLink(u) : window.open(u, '_blank') } catch (e) { window.open(u, '_blank') } }
  function paint() {
    if (!S) return; const sp = app.querySelectorAll('#cchS .cw');
    sp.forEach((b, i) => { b.classList.toggle('g', !!S.ok[i]); b.classList.toggle('r', S.done && !S.ok[i] && !S.mark); if (S.mark) { b.classList.remove('g', 'r', 'a'); b.classList.add(S.mark[i] || 'g') } });
  }
  async function readGo() {
    stopVoice(); const st = q$('#cchSt'), mic = q$('#cchMic');
    S.ok = new Array(S.W.length).fill(0); S.done = false; S.mark = null; S.heard = ''; paint(); q$('#cchX').innerHTML = ''; q$('#cchSc').hidden = true;
    try { S.rec = await recStart() } catch (e) { st.textContent = micErr(e); return }
    S.recOn = true; mic.classList.add('on'); mic.innerHTML = I('square'); vib('success');
    st.innerHTML = `<span class="cch-dot"></span> ${T('Listening… read the sentence', 'Tinglayapman… gapni oʻqing')}`;
    S.t0 = Date.now(); S.max = Math.max(6000, S.W.length * 900 + 4000);
    if (SRc) {
      try {
        const sr = new SRc(); S.sr = sr; sr.lang = 'en-GB'; sr.interimResults = true; sr.continuous = true; sr.maxAlternatives = 1;
        let fin = '';
        sr.onresult = ev => { let inter = ''; fin = ''; for (const r of ev.results) { if (r.isFinal) fin += ' ' + r[0].transcript; else inter += ' ' + r[0].transcript } S.heard = (fin + ' ' + inter).trim(); const ok = align(S.W, S.heard); S.ok = S.ok.map((v, i) => v || ok[i]); paint(); if (S.ok.every(Boolean)) setTimeout(() => S && S.recOn && readStop(), 500) };
        sr.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { S && (S.srFail = 1) } };
        sr.onend = () => { if (S && S.recOn && !S.srFail && Date.now() - S.t0 < S.max - 800) { try { sr.start() } catch (e) { } } };
        sr.start();
      } catch (e) { S.sr = null }
    }
    S.tm = setTimeout(() => S && S.recOn && readStop(), S.max);
  }
  async function readStop() {
    if (!S || !S.recOn) return; S.recOn = false; clearTimeout(S.tm);
    const mic = q$('#cchMic'), st = q$('#cchSt'); if (mic) { mic.classList.remove('on'); mic.innerHTML = I('mic') }
    if (S.sr) { try { S.sr.stop() } catch (e) { } await new Promise(r => setTimeout(r, 600)) }
    if (!S || !S.rec) return; const blob = await S.rec.stop(); if (!S) return; S.rec = null; S.my = blob; if (!q$('#cchS')) return;
    q$('#cchMy').hidden = false;
    const live = SRc && !S.srFail && S.heard;
    if (live) {
      S.done = true; paint(); const pct = Math.round(S.ok.filter(Boolean).length / S.W.length * 100);
      scoreBadge(pct); vib(pct >= 80 ? 'success' : 'warning');
      const bad = S.W.filter((w, i) => !S.ok[i]);
      bad.forEach(w => addHard(w)); S.W.forEach((w, i) => S.ok[i] && goodHard(w));
      st.innerHTML = pct === 100 ? `${I('party-popper')} ${T('Perfect! Every word was clear.', 'Zoʻr! Har bir soʻz aniq eshitildi.')}` : `${T('Red words were not heard clearly. Tap one to hear it and get a tip.', 'Qizil soʻzlar aniq eshitilmadi. Eshitish va maslahat uchun soʻzni bosing.')}`;
      if (window.exPts) exPts('coach', 'r' + new Date().toISOString().slice(0, 10), Math.min(10, 2 + Math.round(pct / 25)));
      if (prem() && pct < 100) q$('#cchX').innerHTML = `<button class="sm" id="cchDeep">${I('search')}${T('Detailed check of every sound', 'Har bir tovushni batafsil tekshirish')}</button>`;
    } else {
      st.textContent = prem() ? T('Checking your pronunciation…', 'Talaffuzingiz tekshirilmoqda…') : T('Recorded. Press "My voice" and compare it with "Listen".', 'Yozib olindi. "Mening ovozim" ni bosing va "Tinglash" bilan solishtiring.');
      if (prem()) return deepRead();
    }
    const dp = q$('#cchDeep'); if (dp) dp.onclick = deepRead;
  }
  function scoreBadge(pct) { const sc = q$('#cchSc'); if (!sc) return; sc.hidden = false; sc.className = 'cch-score ' + (pct >= 85 ? 'hi' : pct >= 60 ? 'md' : 'lo'); sc.textContent = pct + '%' }
  async function deepRead() {
    const me = ME(); if (!me || !S || !S.my) return; const st = q$('#cchSt'), X = q$('#cchX');
    X.innerHTML = waitHTML(); st.textContent = '';
    const d = await fnPost({ coach: { sid: me.sid, pin: me.pin, target: S.text, part: 'read', mime: S.my.type, b64: await b64(S.my) } });
    if (cv() !== 'coach' || !S) return;
    if (!d.fb || !d.coach) { X.innerHTML = errHTML(d.fb ? 'old' : d.error); return }
    const fb = d.fb, marks = S.W.map((w, i) => { const x = (fb.words || [])[i]; return x ? (x.s === 'bad' ? 'r' : x.s === 'ok' ? 'a' : 'g') : 'g' });
    S.mark = marks; paint(); scoreBadge(Math.round(+fb.pron || 0));
    (fb.pron_issues || []).forEach(p => addHard(p.word, { ipa: p.ipa, tip: p.tip_uz }));
    X.innerHTML = issuesHTML(fb) + (fb.summary_uz ? `<p class="cch-sum">${esc(fb.summary_uz)}</p>` : '');
    bindIssues(fb);
  }

  /* ===== word sheet ===== */
  function wordSheet(word, issue) {
    const w = String(word).replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''); if (!w) return;
    const ipa = issue && issue.ipa ? issue.ipa : IPA[w.toLowerCase()] ? '/' + IPA[w.toLowerCase()] + '/' : '';
    const tp = issue && issue.tip_uz ? [issue.tip_uz] : tips(w);
    let sh = document.getElementById('cchSh'); if (sh) sh.remove();
    sh = document.createElement('div'); sh.id = 'cchSh'; sh.className = 'cch-sh'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', w);
    sh.innerHTML = `<div class="cch-shb"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><b class="cch-w">${esc(w)}</b>${ipa ? `<span class="cch-ipa">${esc(ipa)}</span>` : ''}${issue && issue.heard ? `<div class="note">${T('You said', 'Siz aytdingiz')}: <s>${esc(issue.heard)}</s></div>` : ''}</div><button class="sm" id="cchShX" aria-label="${T('Close', 'Yopish')}">${I('x')}</button></div>
      ${tp.length ? `<ul class="cch-tips">${tp.map(t => `<li>${I('lightbulb')}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
      <div class="row" style="margin-top:12px"><button class="pri" id="cchShP">${I('volume-2')}${T('Listen', 'Tinglash')}</button><button id="cchShS">${I('hourglass')}${T('Slowly', 'Sekin')}</button><button id="cchShD">${I('mic')}${T('Practise', 'Mashq qilish')}</button></div></div>`;
    document.body.appendChild(sh);
    const close = () => sh.remove();
    sh.onclick = e => { if (e.target === sh) close() };
    sh.querySelector('#cchShX').onclick = close;
    sh.querySelector('#cchShP').onclick = () => speak(w);
    sh.querySelector('#cchShS').onclick = () => speak(w, true);
    sh.querySelector('#cchShD').onclick = () => { close(); go('coach', 'read:w=' + encodeURIComponent(w)) };
    speak(w, true);
  }

  /* ===== 2. answer a question (Premium) ===== */
  async function ansHome(qi) {
    const D = await bankData(); if (cv() !== 'coach') return; const B = box();
    if (!ME()) { B.innerHTML = `<div class="card cch-lock">${window.prepPrepi ? prepPrepi('wave', 64) : ''}<div><b>${T('Log in to answer questions', 'Savollarga javob berish uchun kiring')}</b><p class="note">${T('Your answer is checked word by word: pronunciation, grammar and the corrected version read aloud.', 'Javobingiz soʻzma-soʻz tekshiriladi: talaffuz, grammatika va tuzatilgan variant ovozda.')}</p><button class="pri" data-go="account">${I('log-in')}${T('Log in', 'Kirish')}</button></div></div>`; return }
    if (!prem()) { B.innerHTML = premHTML(); return }
    const pool = D.qs.length ? D.qs : [{ q: 'Tell me about your hometown. What do you like most about it?', part: '1.1', topic: '' }];
    const Q = qi || rnd(pool), secs = Q.part === '2' ? 60 : 30;
    S = { mode: 'ans', Q, secs };
    B.innerHTML = `<div class="card cch-card cch-q">
      <div class="row" style="justify-content:space-between"><span class="xtag">Part ${esc(Q.part)}${Q.topic ? ' · ' + esc(Q.topic) : ''}</span><span class="note">${secs} ${T('s', 'soniya')}</span></div>
      <p class="cch-qt">${Q.q.split('\n').map(esc).join('<br>')}</p>
      <div class="cch-ctl"><button id="cchQL" class="cch-ib">${I('volume-2')}<span>${T('Question', 'Savol')}</span></button>
        <button id="cchMic" class="cch-mic" aria-label="${T('Answer', 'Javob berish')}">${I('mic')}<svg class="cch-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/></svg></button>
        <button id="cchQN" class="cch-ib">${I('shuffle')}<span>${T('Another', 'Boshqasi')}</span></button></div>
      <p class="note cch-st" id="cchSt">${T(`Tap the microphone and answer in English (up to ${secs} s). Tap again to finish.`, `Mikrofonni bosing va inglizcha javob bering (${secs} soniyagacha). Tugatish uchun yana bosing.`)}</p>
      <p class="cch-live" id="cchLive" hidden></p></div>
      <div class="row cch-parts"><button class="sm${Q.part === '1.1' ? ' on' : ''}" id="cchP1">Part 1.1 · 30 s</button><button class="sm${Q.part === '2' ? ' on' : ''}" id="cchP2">Part 2 · 60 s</button></div>
      <div id="cchR"></div>`;
    q$('#cchQL').onclick = () => speak(Q.q.replace(/\n/g, ' '));
    q$('#cchQN').onclick = () => ansHome(rnd(pool.filter(x => x.part === Q.part)));
    q$('#cchP1').onclick = () => ansHome(rnd(pool.filter(x => x.part === '1.1')));
    q$('#cchP2').onclick = () => ansHome(rnd(pool.filter(x => x.part === '2')) || Q);
    q$('#cchMic').onclick = () => S && S.recOn ? ansStop() : ansGo();
    setTimeout(() => cv() === 'coach' && S && S.Q === Q && speak(Q.q.replace(/\n/g, ' ')), 350);
  }
  async function ansGo() {
    stopVoice(); const st = q$('#cchSt'), mic = q$('#cchMic'), live = q$('#cchLive');
    try { S.rec = await recStart() } catch (e) { st.textContent = micErr(e); return }
    S.recOn = true; S.t0 = Date.now(); mic.classList.add('on'); mic.firstElementChild.outerHTML = I('square'); vib('success');
    q$('#cchR').innerHTML = '';
    const ring = mic.querySelector('.cch-ring circle'), C = 2 * Math.PI * 46; if (ring) { ring.style.strokeDasharray = C; ring.style.strokeDashoffset = 0 }
    S.tm = setInterval(() => { if (cv() !== 'coach') return cleanup(); const el = (Date.now() - S.t0) / 1000, left = Math.max(0, S.secs - el); if (ring) ring.style.strokeDashoffset = C * (el / S.secs); st.innerHTML = `<span class="cch-dot"></span> ${T('Speaking…', 'Gapiryapsiz…')} <b>${Math.ceil(left)}</b> ${T('s', 's')}`; if (left <= 0) ansStop() }, 200);
    if (SRc) {
      try {
        const sr = new SRc(); S.sr = sr; sr.lang = 'en-GB'; sr.interimResults = true; sr.continuous = true; let fin = '';
        sr.onresult = ev => { let f = '', it = ''; for (const r of ev.results) { if (r.isFinal) f += ' ' + r[0].transcript; else it += ' ' + r[0].transcript } fin = f; live.hidden = false; live.innerHTML = `<span>${esc(f.trim())}</span> <i>${esc(it.trim())}</i>` };
        sr.onend = () => { if (S && S.recOn) { try { sr.start() } catch (e) { } } };
        sr.start();
      } catch (e) { S.sr = null }
    }
  }
  async function ansStop() {
    if (!S || !S.recOn) return; S.recOn = false; clearInterval(S.tm);
    if (S.sr) { try { S.sr.stop() } catch (e) { } }
    if (!S || !S.rec) return; const blob = await S.rec.stop(); if (!S) return; S.rec = null; S.my = blob; if (!q$('#cchMic')) return;
    const mic = q$('#cchMic'); mic.classList.remove('on'); mic.firstElementChild.outerHTML = I('mic');
    const st = q$('#cchSt'), R = q$('#cchR');
    if (Date.now() - S.t0 < 3000 || blob.size < 2500) { st.textContent = T('Too short. Speak for at least 5 seconds.', 'Juda qisqa. Kamida 5 soniya gapiring.'); return }
    st.textContent = ''; R.innerHTML = waitHTML(); mic.disabled = true;
    const me = ME(), body = { sid: me.sid, pin: me.pin, q: S.Q.q, part: S.Q.part, mime: blob.type, b64: await b64(blob) };
    let d = await fnPost({ coach: body });
    if (!d.coach && d.error === 'bad request') { // older function: use the practice feedback and map it
      d = await fnPost({ practice: body });
      if (d.fb) d = { fb: fromPractice(d.fb), old: 1 };
    }
    if (cv() !== 'coach' || !S || S.mode !== 'ans') return;
    mic.disabled = false;
    if (!d.fb) { R.innerHTML = errHTML(d.error); return }
    showResult(d.fb, d.old);
  }
  function fromPractice(f) {
    const words = String(f.transcript || '').split(/\s+/).filter(Boolean).map(w => ({ w, s: 'good' }));
    const p = f.crit && f.crit.p ? Math.round(f.crit.p / 9 * 100) : null, fl = f.crit && f.crit.fc ? Math.round(f.crit.fc / 9 * 100) : null, gr = f.crit && f.crit.gra ? Math.round(f.crit.gra / 9 * 100) : null;
    return { transcript: f.transcript, words, pron: p, fluency: fl, grammar_score: gr, pron_issues: [], grammar: (f.mistakes || []).map(m => ({ said: m.said, correct: m.correct, why_uz: m.why_uz })), corrected: f.model_answer || '', summary_uz: f.summary_uz, next_uz: (f.tips_uz || [])[0] || '', nowords: 1 };
  }
  const waitHTML = () => `<div class="card cch-wait">${window.prepPrepi ? prepPrepi('think', 56) : '<div class="spin"></div>'}<div><b>${T('Listening to every word…', 'Har bir soʻzingizni tinglayapman…')}</b><p class="note">${T('Usually 10–20 seconds.', 'Odatda 10–20 soniya.')}</p><div class="cch-bar"><i></i></div></div></div>`;
  const errHTML = e => `<div class="card"><p style="margin:0">${I('triangle-alert')} ${e === 'premium' ? T('This needs Premium.', 'Bu Premium bilan ishlaydi.') : e === 'login' ? T('Log in again, please.', 'Iltimos, qaytadan kiring.') : e === 'old' ? T('The detailed check is being switched on. Please try again later today.', 'Batafsil tekshiruv yoqilmoqda. Bugun keyinroq qayta urinib koʻring.') : e === 'net' ? T('No internet connection. Try again.', 'Internet yoʻq. Qayta urinib koʻring.') : T('The checker is busy right now. Try again in a minute.', 'Tekshiruv hozir band. Bir daqiqadan keyin qayta urinib koʻring.')}</p></div>`;
  const premHTML = () => `<div class="card cch-lock">${window.prepPrepi ? prepPrepi('wave', 64) : ''}<div><b>${T('Answer real exam questions with a coach', 'Haqiqiy imtihon savollariga murabbiy bilan javob bering')}</b>
    <ul class="cch-ul"><li>${I('check')}${T('Every word you said: green, amber or red', 'Aytgan har bir soʻzingiz: yashil, sariq yoki qizil')}</li><li>${I('check')}${T('Wrong sounds with a tip in Uzbek', 'Xato tovushlar va oʻzbekcha maslahat')}</li><li>${I('check')}${T('Grammar fixes and your corrected answer, read aloud', 'Grammatika tuzatishlari va tuzatilgan javobingiz ovozda')}</li></ul>
    <button class="pri prembtn" data-go="premium">${I('star')}${T('Get Premium', 'Premium olish')}</button><p class="note" style="margin-top:8px">${T('Pronunciation practice on the first tab is free.', 'Birinchi boʻlimdagi talaffuz mashqi bepul.')}</p></div></div>`;
  function ring(v, label) {
    const n = v == null ? null : Math.max(0, Math.min(100, Math.round(+v))), c = n == null ? '' : n >= 80 ? 'hi' : n >= 60 ? 'md' : 'lo', C = 2 * Math.PI * 26;
    return `<div class="cch-rg ${c}"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" class="bg"/><circle cx="30" cy="30" r="26" class="fg" style="stroke-dasharray:${C};stroke-dashoffset:${n == null ? C : C * (1 - n / 100)}"/></svg><b>${n == null ? '—' : n}</b><small>${label}</small></div>`;
  }
  function issuesHTML(fb) {
    const P = fb.pron_issues || []; if (!P.length) return '';
    return `<h3 class="cch-h">${I('volume-2')}${T('Sounds to fix', 'Tuzatish kerak boʻlgan tovushlar')}</h3><div class="cch-iss">${P.map((p, i) => `<div class="cch-is"><div><b>${esc(p.word)}</b> <span class="cch-ipa">${esc(p.ipa || '')}</span>${p.heard ? `<div class="note">${T('You said', 'Siz')}: <s>${esc(p.heard)}</s>${p.sound ? ` · ${esc(p.sound)}` : ''}</div>` : ''}<p>${esc(p.tip_uz || '')}</p></div><div class="cch-isb"><button class="sm pri" data-pi="${i}" data-a="p" aria-label="${T('Listen', 'Tinglash')}">${I('volume-2')}</button><button class="sm" data-pi="${i}" data-a="d" aria-label="${T('Practise', 'Mashq')}">${I('mic')}</button></div></div>`).join('')}</div>`;
  }
  function bindIssues(fb) {
    app.querySelectorAll('[data-pi]').forEach(b => b.onclick = () => { const p = fb.pron_issues[+b.dataset.pi]; if (b.dataset.a === 'p') speak(p.word, true); else go('coach', 'read:w=' + encodeURIComponent(p.word)) });
  }
  function showResult(fb, old) {
    const R = q$('#cchR'); if (!R) return; const words = fb.words || [];
    (fb.pron_issues || []).forEach(p => addHard(p.word, { ipa: p.ipa, tip: p.tip_uz }));
    const pr = fb.pron == null ? null : +fb.pron; vib(pr != null && pr >= 75 ? 'success' : 'warning');
    if (window.exPts) exPts('coach', 'a' + new Date().toISOString().slice(0, 10) + (S.n = (S.n || 0) + 1), 8);
    if (window.prepCelebrate && pr != null && pr >= 85) prepCelebrate(pr / 100, T('Pronunciation', 'Talaffuz') + ' · ' + pr + '%');
    const said = words.length ? `<p class="cch-said">${words.map((w, i) => `<button class="cw ${fb.nowords ? '' : w.s === 'bad' ? 'r' : w.s === 'ok' ? 'a' : 'g'}" data-wi="${i}">${esc(w.w)}</button>`).join(' ')}</p>` : `<p class="note">${T('No English speech was heard.', 'Inglizcha nutq eshitilmadi.')}</p>`;
    R.innerHTML = `<div class="card cch-res">
      <div class="cch-rgs">${ring(fb.pron, T('Pronunciation', 'Talaffuz'))}${ring(fb.fluency, T('Fluency', 'Ravonlik'))}${ring(fb.grammar_score, T('Grammar', 'Grammatika'))}</div>
      ${fb.summary_uz ? `<p class="cch-sum">${esc(fb.summary_uz)}</p>` : ''}
      <h3 class="cch-h">${I('message-square-quote')}${T('What you said', 'Siz aytganingiz')}</h3>${said}
      ${!fb.nowords && words.length ? `<p class="note cch-leg"><span class="g">●</span> ${T('clear', 'aniq')} <span class="a">●</span> ${T('small accent', 'biroz urgʻu')} <span class="r">●</span> ${T('fix it', 'tuzating')} · ${T('tap a word', 'soʻzni bosing')}</p>` : ''}
      ${issuesHTML(fb)}
      ${(fb.grammar || []).length ? `<h3 class="cch-h">${I('pen-line')}${T('Grammar', 'Grammatika')}</h3><div class="cch-gr">${fb.grammar.map(g => `<div><s>${esc(g.said)}</s> ${I('arrow-right')} <b>${esc(g.correct)}</b>${g.why_uz ? `<small>${esc(g.why_uz)}</small>` : ''}</div>`).join('')}</div>` : ''}
      ${fb.corrected ? `<div class="cch-cor"><h3 class="cch-h">${I('badge-check')}${T('The correct version', 'Toʻgʻri variant')}</h3><p>${esc(fb.corrected)}</p>
        <div class="row"><button class="pri" id="cchCP">${I('volume-2')}${T('Listen', 'Tinglash')}</button><button id="cchCS">${I('hourglass')}${T('Slowly', 'Sekin')}</button><button id="cchCD">${I('mic')}${T('Now you say it', 'Endi siz ayting')}</button></div></div>` : ''}
      ${fb.next_uz ? `<p class="cch-next">${I('target')} <span>${esc(fb.next_uz)}</span></p>` : ''}
      <div class="row" style="margin-top:14px"><button id="cchAg">${I('rotate-ccw')}${T('Answer again', 'Qayta javob berish')}</button><button id="cchNq">${I('shuffle')}${T('New question', 'Yangi savol')}</button></div></div>`;
    bindIssues(fb);
    R.querySelectorAll('[data-wi]').forEach(b => b.onclick = () => { const w = words[+b.dataset.wi]; const iss = (fb.pron_issues || []).find(p => nw(p.word) === nw(w.w)) || (w.heard ? { heard: w.heard } : null); wordSheet(w.w, iss) });
    const cp = q$('#cchCP'); if (cp) { cp.onclick = () => speak(fb.corrected); q$('#cchCS').onclick = () => speak(fb.corrected, true); q$('#cchCD').onclick = () => go('coach', 'read:t=' + encodeURIComponent(String(fb.corrected).slice(0, 400))) }
    q$('#cchAg').onclick = () => { R.innerHTML = ''; q$('#cchMic').click() };
    q$('#cchNq').onclick = () => ansHome();
    if (fb.corrected) setTimeout(() => cv() === 'coach' && q$('#cchCP') && speak(fb.corrected), 600);
    R.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* ===== 3. hard words ===== */
  function hardHome() {
    const H = HW(), K = Object.keys(H).sort((a, b) => (H[b].n - H[a].n) || (H[b].at - H[a].at));
    if (!K.length) { box().innerHTML = `<div class="card cch-lock">${window.prepPrepi ? prepPrepi('happy', 64) : ''}<div><b>${T('No hard words yet', 'Hali qiyin soʻzlar yoʻq')}</b><p class="note">${T('Words you say unclearly are saved here so you can practise them again.', 'Aniq aytilmagan soʻzlaringiz shu yerga tushadi, keyin ularni qayta mashq qilasiz.')}</p><button class="pri" data-go="coach" data-id="read">${I('mic')}${T('Start practising', 'Mashqni boshlash')}</button></div></div>`; return }
    box().innerHTML = `<p class="note">${T('Say a word right twice and it leaves the list.', 'Soʻzni 2 marta toʻgʻri aytsangiz, roʻyxatdan chiqadi.')}</p><div class="cch-hw">${K.map(k => `<button class="cch-hwi" data-w="${esc(k)}"><b>${esc(k)}</b><small>${esc(H[k].ipa || (IPA[k] ? '/' + IPA[k] + '/' : ''))}</small><span class="cch-n">×${H[k].n}</span></button>`).join('')}</div>`;
    app.querySelectorAll('.cch-hwi').forEach(b => b.onclick = () => wordSheet(b.dataset.w, H[b.dataset.w] && H[b.dataset.w].tip ? { ipa: H[b.dataset.w].ipa, tip_uz: H[b.dataset.w].tip } : null));
  }

  /* leaving the page stops the mic and the voice */
  /* (2026-12-14) on every page change instead of a 700 ms timer that ran forever; hiding the tab also stops the mic */
  const leave = () => { if (S && cv() !== 'coach') { cleanup(); const s = document.getElementById('cchSh'); if (s) s.remove() } };
  if (window.onRoute) window.onRoute(leave, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) leave() });

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `.cch-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px;padding:2px}.cch-tabs::-webkit-scrollbar{display:none}
.cch-tabs button{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:700;font-size:14px}
.cch-tabs button svg{width:17px;height:17px}.cch-tabs button[aria-selected=true]{background:var(--blue,#0f2a4a);border-color:transparent;color:#fff}.cch-tabs small{font-size:12px;padding:1px 7px;border-radius:99px;background:var(--acc,#3ddc97);color:#0f2a4a}
.cch-tabs .xb,.cch-lock .xb{display:inline-block;margin-left:4px;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:800;background:var(--amb,#FFB547);color:var(--amb-ink,#3a2a00)}
.cchb .xnew{display:inline-block;margin-left:4px;padding:1px 8px;border-radius:99px;font-size:11px;font-weight:800;background:var(--acc,#3ddc97);color:#0f2a4a;vertical-align:2px}
.cchb{border:1.5px solid var(--acc,#3ddc97)!important}
.cch-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.cch .cch-chips button,.cch .cch-nav button,.cch .cch-parts button,.cch-sh #cchShX{min-height:44px!important}.cch-chips button.on{background:var(--acc,#3ddc97);border-color:transparent;color:#0f2a4a}
.cch-card{position:relative;padding:18px}
.cch-sent,.cch-said{font-size:24px;line-height:1.65;margin:14px 0 6px;font-weight:600;letter-spacing:-.01em}
.cch-said{font-size:18px;line-height:1.8}
.cw{all:unset;cursor:pointer;display:inline-block;min-width:24px;text-align:center;padding:0 2px;border-radius:6px;transition:color .2s,background-color .2s;border-bottom:2px solid transparent}
.cw:focus-visible{outline:2px solid var(--acc,#3ddc97)}
.cw.g{color:var(--ok,#16a06a);background:color-mix(in srgb,var(--ok,#16a06a) 10%,transparent)}

.cw.r{color:var(--red,#e5484d);border-bottom-color:var(--red,#e5484d);background:color-mix(in srgb,var(--red,#e5484d) 9%,transparent)}
.cch-ctl{display:flex;align-items:center;justify-content:center;gap:22px;margin:16px 0 8px}
.cch-ib{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:64px;min-height:56px;border:0;background:none;color:var(--ink);font-size:12px;font-weight:700}.cch-ib svg{width:24px;height:24px;padding:10px;box-sizing:content-box;border-radius:99px;background:var(--soft);border:1px solid var(--line)}
.cch-mic{position:relative;width:84px;height:84px;border-radius:99px;border:0;display:grid;place-items:center;background:var(--acc,#3ddc97);color:#0f2a4a;box-shadow:var(--sh,0 12px 28px -12px rgba(0,0,0,.3));transition:transform .15s}
.cch-mic>svg:first-child{width:34px;height:34px}.cch-mic:active{transform:scale(.95)}
.cch-mic.on{background:var(--red,#e5484d);color:#fff;animation:cchP 1.4s ease-in-out infinite}
@keyframes cchP{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--red,#e5484d) 45%,transparent)}50%{box-shadow:0 0 0 14px transparent}}
.cch-ring{position:absolute;inset:-6px;width:96px;height:96px;transform:rotate(-90deg);pointer-events:none}.cch-ring circle{fill:none;stroke:transparent;stroke-width:4;stroke-linecap:round}.cch-mic.on .cch-ring circle{stroke:var(--red,#e5484d)}
.cch-st{text-align:center;min-height:22px;margin:4px 0 0}
.cch-dot{display:inline-block;width:9px;height:9px;border-radius:99px;background:var(--red,#e5484d);margin-right:4px;animation:cchB 1s infinite}@keyframes cchB{50%{opacity:.25}}
.cch-score{font-weight:800;font-size:18px;padding:3px 12px;border-radius:99px}.cch-score.hi,.cch-rg.hi{color:var(--ok,#16a06a);--rc:var(--ok,#16a06a)}.cch-score.md,.cch-rg.md{color:var(--warn,#d97706);--rc:var(--warn,#d97706)}.cch-score.lo,.cch-rg.lo{color:var(--red,#e5484d);--rc:var(--red,#e5484d)}
.cch-score.hi{background:color-mix(in srgb,var(--ok,#16a06a) 14%,transparent)}.cch-score.md{background:color-mix(in srgb,var(--warn,#d97706) 14%,transparent)}.cch-score.lo{background:color-mix(in srgb,var(--red,#e5484d) 12%,transparent)}
.cch-nav{margin-top:10px;gap:8px}
.cch-nolive{margin-top:12px;border-color:var(--warn,#d97706)}
.cch-qt{font-size:21px;font-weight:700;line-height:1.45;margin:12px 0 4px}
.cch-live{margin:10px 0 0;padding:10px 12px;border-radius:var(--r,12px);background:var(--soft);font-size:15px;line-height:1.5;max-height:120px;overflow:auto}.cch-live i{color:var(--mut)}
.cch-parts{margin:10px 0 4px;gap:8px}
.cch-wait{display:flex;gap:14px;align-items:center;margin-top:14px}.cch-wait p{margin:2px 0 8px}.cch-bar{height:6px;border-radius:99px;background:var(--soft);overflow:hidden;width:220px;max-width:100%}.cch-bar i{display:block;height:100%;width:40%;border-radius:99px;background:var(--acc,#3ddc97);animation:cchL 1.4s ease-in-out infinite}@keyframes cchL{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}
.cch-res{margin-top:14px}
.cch-rgs{display:flex;justify-content:space-around;gap:8px;flex-wrap:wrap}
.cch-rg{position:relative;width:96px;display:flex;flex-direction:column;align-items:center;--rc:var(--mut)}.cch-rg svg{width:72px;height:72px;transform:rotate(-90deg)}.cch-rg circle{fill:none;stroke-width:6;stroke-linecap:round}.cch-rg .bg{stroke:var(--soft)}.cch-rg .fg{stroke:var(--rc);transition:stroke-dashoffset .9s var(--ease,ease)}
.cch-rg b{position:absolute;top:22px;font-size:20px;font-weight:800;color:var(--ink)}.cch-rg small{font-size:12.5px;font-weight:700;color:var(--mut);margin-top:4px}
.cch-sum{font-size:15.5px;line-height:1.55;margin:12px 0 0}
.cch-h{display:flex;align-items:center;gap:8px;font-size:16px;margin:18px 0 8px}.cch-h svg{width:18px;height:18px;color:var(--mut)}
.cch-leg{font-size:13px;margin:0}.cch-leg .g{color:var(--ok,#16a06a)}.cch-leg .a{color:var(--warn,#d97706)}.cch-leg .r{color:var(--red,#e5484d)}
.cch-iss{display:grid;gap:8px}.cch-is{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:12px;border-radius:var(--r-md,16px);background:var(--soft);border:1px solid var(--line)}
.cch-is p{margin:6px 0 0;font-size:14.5px;line-height:1.5}.cch-is b{font-size:17px}.cch-isb{display:flex;gap:6px;flex:none}.cch-isb button{min-width:44px;min-height:44px;padding:0;justify-content:center}
.cch-ipa{font-family:ui-monospace,Menlo,monospace;font-size:14px;color:var(--mut);margin-left:4px}
.cch-gr{display:grid;gap:8px}.cch-gr>div{padding:10px 12px;border-radius:var(--r,12px);background:var(--soft);line-height:1.5}.cch-gr s{color:var(--red,#e5484d)}.cch-gr b{color:var(--ok,#16a06a)}.cch-gr svg{width:14px;height:14px;vertical-align:-2px;color:var(--mut)}.cch-gr small{display:block;color:var(--mut);font-size:13.5px;margin-top:2px}
.cch-cor{margin-top:16px;padding:14px;border-radius:var(--r-md,16px);border:1.5px solid var(--acc,#3ddc97);background:color-mix(in srgb,var(--acc,#3ddc97) 8%,transparent)}.cch-cor .cch-h{margin-top:0}.cch-cor p{font-size:16.5px;line-height:1.6;margin:0 0 12px}
.cch-next{display:flex;gap:8px;align-items:flex-start;margin:14px 0 0;font-weight:600}.cch-next svg{flex:none;width:18px;height:18px;margin-top:2px;color:var(--acc,#3ddc97)}
.cch-lock{display:flex;gap:14px;align-items:flex-start}.cch-lock p{margin:6px 0 12px}.cch-ul{list-style:none;padding:0;margin:10px 0 14px;display:grid;gap:6px}.cch-ul li{display:flex;gap:8px;align-items:flex-start}.cch-ul svg{flex:none;width:17px;height:17px;color:var(--ok,#16a06a);margin-top:2px}
.cch-hw{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.cch-hwi{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:64px;padding:12px;border-radius:var(--r-md,16px);background:var(--card);border:1px solid var(--line);text-align:left}.cch-hwi b{font-size:17px}.cch-hwi small{font-family:ui-monospace,Menlo,monospace;color:var(--mut)}.cch-n{position:absolute;top:10px;right:10px;font-size:12px;font-weight:800;color:var(--red,#e5484d)}
.cch-sh{position:fixed;inset:0;z-index:80;background:rgba(8,19,34,.55);display:flex;align-items:flex-end;justify-content:center;animation:cchF .18s ease}
.cch-shb{width:100%;max-width:520px;background:var(--card);color:var(--ink);border-radius:var(--r-lg,20px) var(--r-lg,20px) 0 0;padding:20px 18px calc(20px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)));box-shadow:var(--sh-3);animation:cchU .25s var(--ease,ease)}
@media (min-width:700px){.cch-sh{align-items:center}.cch-shb{border-radius:var(--r-lg,20px)}}
.cch-w{font-size:28px;font-weight:800;letter-spacing:-.02em}.cch-tips{list-style:none;padding:0;margin:12px 0 0;display:grid;gap:8px}.cch-tips li{display:flex;gap:8px;line-height:1.5}.cch-tips svg{flex:none;width:18px;height:18px;color:var(--mint-d,#16a06a);margin-top:2px}
@keyframes cchF{from{opacity:0}}@keyframes cchU{from{transform:translateY(30px);opacity:.4}}
#cchToast{position:fixed;left:50%;top:calc(14px + var(--tgtop,0px) + env(safe-area-inset-top,0px));transform:translate(-50%,-20px);opacity:0;pointer-events:none;z-index:100;background:var(--ink);color:var(--card);box-shadow:var(--sh-3);padding:10px 16px;border-radius:99px;font-weight:600;font-size:14px;transition:.2s;width:max-content;max-width:calc(100vw - 32px);text-align:center}#cchToast.on{opacity:1;transform:translate(-50%,0)}
.cch .cw{background-color:transparent!important;border:0!important;border-bottom:2px solid transparent!important;box-shadow:none!important;min-height:0!important;padding:0 2px!important;font:inherit!important;font-weight:inherit!important;color:inherit;border-radius:6px!important}
.cch .cw.g{color:var(--ok,#16a06a);background-color:color-mix(in srgb,var(--ok,#16a06a) 10%,transparent)!important}
.cch .cw.a{color:var(--warn,#d97706);border-bottom-color:var(--warn,#d97706)!important}
.cch .cw.r{color:var(--red,#e5484d);border-bottom-color:var(--red,#e5484d)!important;background-color:color-mix(in srgb,var(--red,#e5484d) 9%,transparent)!important}
.cch .cch-mic{background-color:var(--acc,#3ddc97)!important;border:0!important;color:#0f2a4a!important;padding:0!important}
.cch .cch-mic.on{background-color:var(--red,#e5484d)!important;color:#fff!important}
.cch .cch-mic:disabled{opacity:.5}
.cch .cch-ib{background-color:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
.cch .cch-ib svg.li{width:24px;height:24px}
html .cch .cch-chips button.on,html .cch .cch-parts button.on{background:var(--acc,#3ddc97)!important;border-color:transparent!important;color:#0f2a4a!important}
#hdrNav .ddi small{white-space:normal}
#cat-live .hubg{grid-template-columns:repeat(2,minmax(0,1fr))}
@media (max-width:560px){.cch-sent{font-size:21px}.cch-ctl{gap:14px}.cch-lock{flex-direction:column}}
@media (prefers-reduced-motion:reduce){.cch-mic.on,.cch-bar i,.cch-dot{animation:none}}`;
  document.head.appendChild(st);
})();
