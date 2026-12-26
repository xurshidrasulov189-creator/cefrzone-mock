/* CEFRprep: CRM of the admin panel (2026-12-27). Server: tools/crm_1227.sql. Loaded on first use by brand/admin.js.
   RV.crm(id)   id = nothing: pipeline · 'tasks' · 'chats' · 'auto' (automatic messages) · a student's uuid: the student card.
   The stage of a student is counted by the server from real actions; the admin only marks "contacted" (by writing or calling) and "refused".
   Uses the main script's globals at call time: app, T, esc, rpc, go, store, tpw, isT, isAdm, skel, alertBox, errT, LI.
   When you change this file, bump its ?v= in brand/admin.js. */
(function () {
  const css = `.crm{max-width:1900px;margin:0 auto;min-width:0}.crm h1{font-size:clamp(23px,2.3vw,30px);margin:0;letter-spacing:-.028em}.crm h3{margin:0 0 10px;font-size:16px;display:flex;align-items:center;gap:8px}.crm h3 .li{color:var(--mut)}
.crm .card{margin:0;min-width:0}.crm .n2{font-size:13px;color:var(--mut);margin:0}.crm .hd{display:flex;gap:10px 16px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-bottom:14px}
.crm .seg{display:flex;gap:3px;padding:3px;border-radius:14px;background:var(--soft);border:1px solid var(--line);overflow-x:auto;scrollbar-width:none;max-width:100%}.crm .seg::-webkit-scrollbar{display:none}
html body .crm .seg button{flex:none;border:0!important;border-radius:11px;min-height:44px;padding:4px 14px;background:transparent!important;box-shadow:none;color:var(--mut);font-weight:700;font-size:14px;display:inline-flex;align-items:center;gap:7px}
html body .crm .seg button.on{background:var(--card)!important;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.14)}
.crm .bd{min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;font-weight:800;display:inline-grid;place-items:center;line-height:1}html[data-pt=dark] .crm .bd{color:#2a0708}
.crm .flt{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.crm .flt input{flex:1 1 220px;min-width:0}.crm .flt select{flex:0 1 220px;min-width:0}.crm .flt input,.crm .flt select{min-height:44px}
/* pipeline */
.crm .pipe{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(148px,1fr);gap:10px;overflow-x:auto;padding-bottom:8px;align-items:start}
.crm .col{--c:var(--s1);background:var(--soft);border-radius:18px;padding:10px;min-width:0}.crm .col>summary,.crm .col>.ch{display:flex;align-items:center;gap:8px;padding:2px 4px 8px;font-size:14px}.crm .ch i{width:9px;height:9px;border-radius:50%;background:var(--c);flex:none}.crm .ch b{flex:1;min-width:0}.crm .ch span{font-weight:800;font-variant-numeric:tabular-nums}
.crm .st-new{--c:var(--mut)}.crm .st-tried{--c:var(--s1)}.crm .st-hot{--c:var(--s3)}.crm .st-talk{--c:var(--s4)}.crm .st-paid{--c:var(--s2)}.crm .st-ended{--c:var(--amb-d,#b26b00)}html[data-pt=dark] .crm .st-ended{--c:var(--amb,#ffb547)}.crm .st-lost{--c:var(--red)}
html body .crm .pc{display:block;width:100%;text-align:left;background:var(--card)!important;color:var(--ink);border:1px solid var(--glass-b);border-radius:13px;box-shadow:var(--sh-1);padding:10px 11px;margin:0 0 7px;font-weight:500;min-height:44px;white-space:normal}html body .crm .pc:hover{border-color:var(--c)}
.crm .pc b{display:block;font-size:14px;overflow-wrap:anywhere}.crm .pc small{display:block;font-size:12.5px;color:var(--mut);margin-top:2px}.crm .tgs{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.crm .tgs:empty{display:none}
.crm .tg{font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--soft);color:var(--mut)}.crm .tg.r{background:color-mix(in srgb,var(--red) 13%,var(--card));color:var(--red)}.crm .tg.a{background:var(--amb-s,#fff3dc);color:var(--amb-d,#b26b00)}html[data-pt=dark] .crm .tg.a{color:var(--amb,#ffb547)}.crm .tg.g{background:var(--mint-s);color:var(--mint-d)}
html body .crm .more{width:100%;min-height:44px;background:transparent!important;border:0;box-shadow:none;color:var(--mut);font-size:13px;font-weight:700}
.crm .chips{display:none}
@media(max-width:900px){.crm .chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}html body .crm .chips button{flex:none;min-height:44px;padding:4px 12px;border-radius:12px;font-size:13.5px;font-weight:700;background:var(--card)!important;color:var(--mut);border:1px solid var(--line);box-shadow:none}html body .crm .chips button.on{color:var(--ink);border-color:var(--c);box-shadow:inset 0 0 0 1px var(--c)}
 .crm .pipe{display:block;overflow:visible}.crm .col{display:none;background:transparent;padding:0}.crm .col.on{display:block}.crm .col>.ch{display:none}}
.crm .crb{display:grid;grid-template-columns:minmax(110px,190px) minmax(0,1fr) auto;gap:8px 10px;align-items:center;font-size:14px}.crm .crb div{height:8px;border-radius:99px;background:var(--soft);overflow:hidden}.crm .crb i{display:block;height:100%;border-radius:99px;background:var(--s3)}.crm .crb b{font-variant-numeric:tabular-nums}
.crm .sec{margin-top:14px}
/* rows: tasks, chats */
.crm .crw{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);flex-wrap:wrap}.crm .crw:first-of-type{border-top:0}.crm .crw .m{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}.crm .crw small{display:block;color:var(--mut);font-size:12.5px}.crm .crw.dn .m b{text-decoration:line-through;color:var(--mut);font-weight:500}
html body .crm .ck{width:44px;height:44px;min-height:44px;padding:0;border-radius:12px;flex:none;display:grid;place-items:center;background:var(--soft)!important;border:1px solid var(--line);color:var(--mut);box-shadow:none}html body .crm .ck.on{background:var(--mint-s)!important;color:var(--mint-d)}
html body .crm .ln{background:transparent!important;border:0;box-shadow:none;padding:0 4px;min-height:44px;color:var(--blue);font-weight:700;font-size:13.5px}
html body .crm button.sm,html body .crm a.sm{min-height:44px;display:inline-flex;align-items:center;gap:6px}
/* card */
.crm .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px;align-items:start}.crm .cl{display:flex;flex-direction:column;gap:14px;min-width:0}@media(max-width:1000px){.crm .two{grid-template-columns:minmax(0,1fr)}}
.crm .pill{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:99px;font-size:13px;font-weight:700;background:color-mix(in srgb,var(--c) 15%,var(--card));color:var(--ink)}.crm .pill::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--c)}
.crm .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.crm .acts>*{text-decoration:none}
.crm .kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.crm .kv div{background:var(--soft);border-radius:13px;padding:9px 11px;min-width:0;overflow-wrap:anywhere}.crm .kv small{display:block;font-size:12px;color:var(--mut)}.crm .kv b{font-size:15px}@media(max-width:480px){.crm .kv{grid-template-columns:repeat(2,minmax(0,1fr))}}
.crm form{margin:0}.crm textarea{width:100%;min-height:84px;box-sizing:border-box;resize:vertical}.crm .fr{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center}.crm .fr input[type=date]{flex:0 1 170px;min-height:44px}.crm .fr input[type=text]{flex:1 1 200px;min-width:0;min-height:44px}
html body .crm .q{min-height:44px;padding:4px 12px;font-size:13px;font-weight:700;border-radius:12px;background:var(--soft)!important;color:var(--ink);border:1px solid var(--line);box-shadow:none}html body .crm .q.on{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
.crm .chat{max-height:380px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:2px 2px 10px}.crm .b1{max-width:86%;align-self:flex-start;background:var(--soft);border-radius:15px 15px 15px 5px;padding:8px 12px;font-size:14.5px;white-space:pre-wrap;overflow-wrap:anywhere}.crm .b1.o{align-self:flex-end;border-radius:15px 15px 5px 15px;background:color-mix(in srgb,var(--s1) 14%,var(--card))}.crm .b1 small{display:block;font-size:11.5px;color:var(--mut);margin-top:3px;white-space:normal}.crm .b1 small.bad{color:var(--red)}
.crm .tl{list-style:none;margin:0;padding:0}.crm .tl li{display:flex;gap:10px;padding:8px 0;border-top:1px solid var(--line);font-size:14px;align-items:flex-start}.crm .tl li:first-child{border-top:0}.crm .tl .li{flex:none;margin-top:3px;color:var(--mut);font-size:16px}.crm .tl span{flex:1;min-width:0;overflow-wrap:anywhere}.crm .tl time{flex:none;font-size:12.5px;color:var(--mut);white-space:nowrap}.crm .tl p{margin:2px 0 0;white-space:pre-wrap}
/* automatic messages */
.crm .rl{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))}.crm .rl textarea{min-height:176px}.crm .rl .top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}
html body .crm .sw{width:58px;height:44px;min-height:44px;flex:none;padding:0;border:0;background:transparent!important;box-shadow:none;position:relative}.crm .sw::before{content:"";position:absolute;left:3px;right:3px;top:7px;height:30px;border-radius:99px;background:var(--soft);border:1px solid var(--line);box-sizing:border-box}.crm .sw::after{content:"";position:absolute;left:7px;top:11px;width:22px;height:22px;border-radius:50%;background:var(--mut);transition:transform .18s}.crm .sw[aria-checked=true]::before{background:var(--s2);border-color:transparent}.crm .sw[aria-checked=true]::after{background:#fff;transform:translateX(22px)}
@media(prefers-reduced-motion:reduce){.crm .sw::after{transition:none}}`;
  if (!document.getElementById('crmCss')) { const s = document.createElement('style'); s.id = 'crmCss'; s.textContent = css; document.head.appendChild(s) }

  const I = n => window.LI ? LI(n) : '';
  const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const som = n => fmt(n) + ' soʻm';
  const tz = d => new Date(new Date(d).getTime() + 5 * 3600e3), z2 = n => String(n).padStart(2, '0'); /* Tashkent = UTC+5 */
  const dd = d => { if (!d) return '—'; const x = tz(d); return `${z2(x.getUTCDate())}.${z2(x.getUTCMonth() + 1)}.${String(x.getUTCFullYear()).slice(2)}` };
  const dt = d => { const x = tz(d); return `${z2(x.getUTCDate())}.${z2(x.getUTCMonth() + 1)} ${z2(x.getUTCHours())}:${z2(x.getUTCMinutes())}` };
  const day = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) : '';
  const ymd = n => tz(Date.now() + n * 864e5).toISOString().slice(0, 10); /* today + n days in Tashkent */
  const ago = s => { if (!s) return T('never', 'hech qachon'); const m = Math.round((Date.now() - new Date(s)) / 6e4); return m < 5 ? T('now', 'hozir') : m < 60 ? m + ' ' + T('min ago', 'daq oldin') : m < 1440 ? Math.round(m / 60) + ' ' + T('h ago', 'soat oldin') : Math.round(m / 1440) + ' ' + T('d ago', 'kun oldin') };
  const noFn = e => /could not find|schema cache|does not exist/i.test((e && e.message) || '');
  const ERR = e => { const m = String((e && e.message) || e || ''), D = { 'no telegram': T('This student has not connected Telegram: write to the phone number.', 'Bu oʻquvchi botni ulamagan: telefon raqamiga yozing.'), 'already sent': T('This message has just been sent.', 'Bu xabar hozirgina yuborilgan.'), 'reason needed': T('Choose a reason.', 'Sababini tanlang.'), 'bad date': T('Check the date.', 'Sanani tekshiring.'), 'text too short': T('The text must have 10 to 1500 letters.', 'Matn 10 tadan 1500 belgigacha boʻlsin.'), 'too long': T('The message is too long.', 'Xabar juda uzun.'), empty: T('Write the text first.', 'Avval matnni yozing.') }; const k = Object.keys(D).find(x => m.includes(x)); return k ? D[k] : errT(m) };
  const STAGES = () => [['new', T('New', 'Yangi'), T('signed up, no exercise yet', 'roʻyxatdan oʻtgan, hali mashq ishlamagan')], ['tried', T('Tried it', 'Sinab koʻrdi'), T('did a test or an exercise', 'test yoki mashq ishlagan')], ['hot', T('Interested', 'Qiziqdi'), T('opened Premium in the last 30 days', 'oxirgi 30 kunda Premiumni ochgan')], ['talk', T('Contacted', 'Bogʻlanildi'), T('you wrote or called in the last 30 days', 'oxirgi 30 kunda yozgansiz yoki qoʻngʻiroq qilgansiz')], ['paid', T('Premium', 'Premium'), T('Premium is open', 'Premium ochiq')], ['ended', T('Premium ended', 'Premium tugagan'), T('paid before, not now', 'oldin toʻlagan, hozir yoʻq')], ['lost', T('Refused', 'Rad etdi'), T('you marked it, with a reason', 'siz belgilagansiz, sababi bilan')]];
  const stName = k => (STAGES().find(s => s[0] === k) || [k, k])[1];
  const WHY = () => ({ qimmat: T('Too expensive', 'Qimmat'), vaqt: T('No time', 'Vaqti yoʻq'), qiyin: T('Too hard', 'Qiyin boʻldi'), imtihon: T('Already took the exam', 'Imtihonni topshirgan'), raqobat: T('Chose another course', 'Boshqa joyni tanladi'), ishonch: T('Does not trust online payment', 'Onlayn toʻlovga ishonmaydi'), javobsiz: T('Does not answer', 'Javob bermayapti'), boshqa: T('Another reason', 'Boshqa sabab') });
  const SRC = s => (window.SRC_TAGS ? SRC_TAGS()[s] : '') || ({ direct: T('Direct', 'Toʻgʻridan-toʻgʻri'), instagram: 'Instagram', telegram: 'Telegram', google: 'Google' })[s] || s || '—';
  const SEG = () => ({ site: T('Site students', 'Sayt oʻquvchilari'), centre: T('Centre groups', 'Markaz guruhlari'), teacher: T("Teachers' students", 'Ustozlar oʻquvchilari') });
  const twice = b => { if (b.dataset.sure) return true; b.dataset.sure = 1; const t = b.innerHTML; b.textContent = T('Sure?', 'Aniqmi?'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.innerHTML = t } }, 4000); return false };
  const call = (fn, a) => rpc(fn, { pw: tpw(), ...(a || {}) });
  /* a page that was left while loading is not drawn over the next one */
  let turn = 0;
  const open = () => { const t = ++turn; return () => t === turn && window.__curView && __curView() === 'crm' };
  const setN = B => { try { const n = B.tasks.filter(t => !t.done && t.due <= B.today).length + B.chats.filter(c => c.un).length; sessionStorage.setItem('mls_crmn', String(n)); window.__adNav && __adNav() } catch (e) { } };

  let B = null, bAt = 0;
  async function board(force) { if (!B || force || Date.now() - bAt > 60e3) { B = await call('crm_board'); bAt = Date.now(); setN(B) } return B }
  const fail = e => { app.innerHTML = `<div class="crm"><div class="card"><h1>CRM</h1><p>${noFn(e) ? T('One step is left: run the CRM SQL file in Supabase (SQL Editor → New query → paste → Run), then open this page again.', 'Bir qadam qoldi: Supabase’da CRM SQL faylini ishga tushiring (SQL Editor → New query → joylashtiring → Run), keyin bu sahifani qayta oching.') : esc(ERR(e))}</p><button class="pri" data-go="crm">${T('Try again', 'Qayta urinish')}</button></div></div>` };

  function head(tab) {
    const due = B ? B.tasks.filter(t => !t.done && t.due <= B.today).length : 0, un = B ? B.chats.filter(c => c.un).length : 0, bd = n => n ? `<span class="bd">${n}</span>` : '';
    return `<div class="hd"><h1>CRM</h1><nav class="seg" aria-label="CRM">${[['', T('Pipeline', 'Voronka'), ''], ['tasks', T('Tasks', 'Vazifalar'), bd(due)], ['chats', T('Messages', 'Xabarlar'), bd(un)], ['auto', T('Automatic messages', 'Avtomatik xabarlar'), '']].map(x => `<button data-go="crm"${x[0] ? ` data-id="${x[0]}"` : ''} class="${tab === x[0] ? 'on' : ''}"${tab === x[0] ? ' aria-current="page"' : ''}>${x[1]}${x[2]}</button>`).join('')}</nav></div>`;
  }

  /* ---------- pipeline ---------- */
  const F = { q: '', seg: store.get('crmSeg', 'site'), st: store.get('crmSt', 'hot'), n: {} };
  const tags = r => [r.un ? `<span class="tg r">${T('new message', 'yangi xabar')}</span>` : '', r.pend ? `<span class="tg a">${T('receipt waits', 'chek kutyapti')}</span>` : '', r.due ? `<span class="tg ${r.due <= B.today ? 'r' : ''}">${T('task', 'vazifa')} ${day(r.due)}</span>` : '', r.lc || r.why ? `<span class="tg">${esc(WHY()[r.lc || r.why] || r.lc || r.why)}</span>` : '', r.paid ? `<span class="tg g">${som(r.paid)}</span>` : ''].join('');
  const sub = r => r.st === 'hot' && r.pm ? T('Premium page', 'Premium sahifasi') + ': ' + ago(r.pm) : r.st === 'talk' && r.tk ? T('last contact', 'oxirgi aloqa') + ': ' + ago(r.tk) : r.st === 'paid' ? T('until', 'muddati') + ' ' + dd(r.u) : r.st === 'ended' && r.u ? T('ended', 'tugagan') + ' ' + dd(r.u) : r.st === 'new' ? T('signed up', 'qoʻshilgan') + ': ' + ago(r.c) : `${r.t} ${T(r.t === 1 ? 'test' : 'tests', 'ta test')} · ${ago(r.s || r.c)}`;
  const pc = r => `<button class="pc" data-go="crm" data-id="${esc(r.id)}"><b>${esc(r.n)}</b><small>${sub(r)}</small><span class="tgs">${tags(r)}</span></button>`;
  function pipe() {
    const q = F.q.trim().toLowerCase(), dg = q.replace(/\D/g, '');
    const L = B.rows.filter(r => (F.seg === 'all' || r.g === F.seg) && (!q || r.n.toLowerCase().includes(q) || dg.length > 2 && (r.ph || '').includes(dg)));
    const by = {}; L.forEach(r => (by[r.st] = by[r.st] || []).push(r));
    const time = r => new Date(r.st === 'hot' ? r.pm || 0 : r.st === 'talk' ? r.tk || 0 : r.st === 'new' ? r.c : r.s || r.c).getTime();
    const cur = q && !(by[F.st] || []).length ? (STAGES().find(s => by[s[0]]) || [F.st])[0] : F.st;
    const wh = Object.entries(B.why || {}).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...wh.map(w => w[1]));
    return `<p class="n2" style="margin:0 0 10px">${T('Students move by themselves: a test, the Premium page, a payment. You mark only “Refused”; writing or calling from the card marks “Contacted”.', 'Oʻquvchi oʻzi suriladi: test ishlasa, Premiumni ochsa, toʻlasa. Siz faqat «Rad etdi»ni belgilaysiz, kartadan yozsangiz yoki qoʻngʻiroq qilsangiz «Bogʻlanildi» boʻladi.')}</p><div class="chips" role="group" aria-label="${T('Stages', 'Bosqichlar')}">${STAGES().map(s => `<button class="st-${s[0]}${s[0] === cur ? ' on' : ''}" data-st="${s[0]}" aria-pressed="${s[0] === cur}">${s[1]} ${(by[s[0]] || []).length}</button>`).join('')}</div>
      <div class="pipe">${STAGES().map(s => { const x = (by[s[0]] || []).sort((a, b) => (b.un || 0) - (a.un || 0) || (s[0] === 'paid' ? new Date(a.u) - new Date(b.u) : time(b) - time(a))), n = F.n[s[0]] || 10; return `<section class="col st-${s[0]}${s[0] === cur ? ' on' : ''}" aria-label="${s[1]}"><div class="ch" title="${s[2]}"><i></i><b>${s[1]}</b><span>${x.length}</span></div>${x.slice(0, n).map(pc).join('') || `<p class="n2" style="padding:4px">${s[2]}</p>`}${x.length > n ? `<button class="more" data-more="${s[0]}">${T('Show more', 'Yana koʻrsatish')} (${x.length - n})</button>` : ''}</section>` }).join('')}</div>
      <div class="card sec"><h3>${I('circle-help')}${T('Why students stop', 'Nega toʻxtashyapti')} <span class="n2">${T('90 days', '90 kun')}</span></h3>${wh.length ? `<div class="crb">${wh.map(w => `<span>${esc(WHY()[w[0]] || w[0])}</span><div><i style="width:${Math.max(3, w[1] / mx * 100)}%"></i></div><b>${w[1]}</b>`).join('')}</div>` : `<p class="n2">${T('No reasons yet. They come from your “Refused” marks and from the buttons under the automatic messages.', 'Hali sabab yoʻq. Sabablar siz qoʻygan «Rad etdi» belgisidan va avtomatik xabar ostidagi tugmalardan yigʻiladi.')}</p>`}</div>`;
  }
  async function viewPipe(ok) {
    if (!B) app.innerHTML = skel(4);
    try { await board() } catch (e) { if (ok()) fail(e); return } if (!ok()) return;
    app.innerHTML = `<div class="crm">${head('')}<div class="flt"><input type="search" id="crQ" value="${esc(F.q)}" placeholder="${T('Name or phone', 'Ism yoki telefon')}" aria-label="${T('Name or phone', 'Ism yoki telefon')}" autocomplete="off"><select id="crS" aria-label="${T('Who', 'Kimlar')}">${[['all', T('All students', 'Hamma oʻquvchilar')], ...Object.entries(SEG())].map(x => `<option value="${x[0]}"${x[0] === F.seg ? ' selected' : ''}>${x[1]} (${x[0] === 'all' ? B.rows.length : B.rows.filter(r => r.g === x[0]).length})</option>`).join('')}</select></div><div id="crP">${pipe()}</div></div>`;
    const re = () => { app.querySelector('#crP').innerHTML = pipe() };
    app.querySelector('#crQ').oninput = e => { F.q = e.target.value; re() };
    app.querySelector('#crS').onchange = e => { F.seg = e.target.value; store.set('crmSeg', F.seg); re() };
    app.querySelector('#crP').addEventListener('click', e => { const s = e.target.closest('[data-st]'), m = e.target.closest('[data-more]'); if (s) { F.st = s.dataset.st; store.set('crmSt', F.st); re() } if (m) { F.n[m.dataset.more] = (F.n[m.dataset.more] || 10) + 40; re() } });
  }

  /* ---------- tasks ---------- */
  const taskForm = sid => `<form data-tf><div class="fr"><input type="text" name="x" maxlength="500" required placeholder="${sid ? T('For example: call about the exam', 'Masalan: imtihon haqida qoʻngʻiroq qilish') : T('What to do', 'Nima qilish kerak')}" aria-label="${T('Task', 'Vazifa')}"><input type="date" name="due" value="${ymd(1)}" min="${ymd(0)}" required aria-label="${T('Date', 'Sana')}"></div><div class="fr">${[[0, T('Today', 'Bugun')], [1, T('Tomorrow', 'Ertaga')], [3, T('In 3 days', '3 kundan keyin')], [7, T('In a week', '1 haftadan keyin')]].map(x => `<button type="button" class="q${x[0] === 1 ? ' on' : ''}" data-d="${ymd(x[0])}">${x[1]}</button>`).join('')}<button class="pri sm">${I('check')}${T('Add', 'Qoʻshish')}</button></div></form>`;
  function bindTask(box, sid, done) {
    const f = box.querySelector('[data-tf]'); if (!f) return;
    const mark = () => f.querySelectorAll('.q').forEach(b => b.classList.toggle('on', b.dataset.d === f.elements.due.value));
    f.querySelectorAll('.q').forEach(b => b.onclick = () => { f.elements.due.value = b.dataset.d; mark() }); f.elements.due.onchange = mark;
    f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.pri'); if (b.disabled) return; b.disabled = true; try { await call('crm_task_save', { p: { ...(sid ? { sid } : {}), x: f.elements.x.value, due: f.elements.due.value } }); await done() } catch (x) { alertBox(ERR(x)); b.disabled = false } };
  }
  const taskRow = (t, who) => `<div class="crw${t.done ? ' dn' : ''}"><button class="ck${t.done ? ' on' : ''}" data-tk="${+t.id}" data-v="${t.done ? 0 : 1}" aria-label="${t.done ? T('Mark as not done', 'Bajarilmagan deb belgilash') : T('Done', 'Bajarildi')}">${I('check')}</button><div class="m"><b>${esc(t.x)}</b><small>${t.done ? T('done', 'bajarildi') + ' ' + dd(t.done) : day(t.due)}</small></div>${who && t.sid ? `<button class="ln" data-go="crm" data-id="${esc(t.sid)}">${esc(t.n)}</button>` : ''}<button class="ln" data-tdel="${+t.id}" aria-label="${T('Delete', 'Oʻchirish')}">${I('trash-2')}</button></div>`;
  const bindRows = (box, done) => {
    box.querySelectorAll('[data-tk]').forEach(b => b.onclick = async () => { b.disabled = true; try { await call('crm_task_save', { p: { id: +b.dataset.tk, done: b.dataset.v === '1' } }); await done() } catch (e) { alertBox(ERR(e)); b.disabled = false } });
    box.querySelectorAll('[data-tdel]').forEach(b => b.onclick = async () => { if (!twice(b)) return; b.disabled = true; try { await call('crm_task_save', { p: { id: +b.dataset.tdel, del: true } }); await done() } catch (e) { alertBox(ERR(e)); b.disabled = false } });
  };
  async function viewTasks(ok, force) {
    if (!B) app.innerHTML = skel(3);
    try { await board(force) } catch (e) { if (ok()) fail(e); return } if (!ok()) return;
    const o = B.tasks.filter(t => !t.done), G = [[T('Overdue', 'Muddati oʻtgan'), o.filter(t => t.due < B.today)], [T('Today', 'Bugun'), o.filter(t => t.due === B.today)], [T('Later', 'Keyinroq'), o.filter(t => t.due > B.today)], [T('Done in the last 7 days', 'Oxirgi 7 kunda bajarilgan'), B.tasks.filter(t => t.done)]];
    app.innerHTML = `<div class="crm">${head('tasks')}<div class="card"><h3>${I('list-checks')}${T('New task', 'Yangi vazifa')}</h3><p class="n2">${T('A task about one student is added on the student’s card. Every morning at 08:20 the admin bot sends today’s list.', 'Bitta oʻquvchiga tegishli vazifa uning kartasida qoʻshiladi. Har kuni 08:20 da admin bot bugungi roʻyxatni yuboradi.')}</p>${taskForm()}</div>
      ${G.filter(g => g[1].length).map(g => `<div class="card sec"><h3>${g[0]} <span class="n2">${g[1].length}</span></h3>${g[1].map(t => taskRow(t, 1)).join('')}</div>`).join('') || `<div class="card sec"><p class="n2">${T('No tasks. Good.', 'Vazifa yoʻq. Hammasi joyida.')}</p></div>`}</div>`;
    const re = () => viewTasks(ok, true); bindTask(app, null, re); bindRows(app, re);
  }

  /* ---------- messages ---------- */
  async function viewChats(ok) {
    if (!B) app.innerHTML = skel(3);
    try { await board(true) } catch (e) { if (ok()) fail(e); return } if (!ok()) return;
    app.innerHTML = `<div class="crm">${head('chats')}<div class="card"><p class="n2" style="margin-bottom:6px">${T('What students write to the bot comes here and to your Telegram. In Telegram, answer with “Reply”.', 'Oʻquvchi botga yozgan xabar shu yerga va sizning Telegramingizga keladi. Telegramda shu xabarga «Reply» qilib javob bersangiz ham boradi.')}</p>${B.chats.map(c => `<div class="crw"><div class="m"><b>${esc(c.n)}</b> ${c.un ? `<span class="bd">${+c.un}</span>` : ''}<small>${c.dir === 'out' ? T('You', 'Siz') + ': ' : ''}${esc(c.x)}</small></div><small>${ago(c.at)}</small><button class="sm" data-go="crm" data-id="${esc(c.sid)}">${T('Open', 'Ochish')}</button></div>`).join('') || `<p class="n2">${T('No messages yet.', 'Hali xabar yoʻq.')}</p>`}</div></div>`;
  }

  /* ---------- automatic messages ---------- */
  const RULES = () => ({ pay: [T('Opened Premium, did not pay', 'Premiumni ochdi, toʻlamadi'), T('20 hours to 4 days after the Premium page.', 'Premium sahifasidan 20 soat oʻtgach, 4 kungacha.')], ended: [T('Premium ended', 'Premium tugadi'), T('2 to 10 days after the end, once per subscription.', 'Tugaganidan 2–10 kun keyin, har obunada bir marta.')], idle: [T('Has Premium, does not study', 'Premium bor, mashq qilmayapti'), T('After 5 days without an exercise, at most once in 14 days.', '5 kun mashq qilmasa, 14 kunda koʻpi bilan bir marta.')], gone: [T('Disappeared', 'Yoʻqolib qoldi'), T('Studied before, away for 10 to 45 days. Asks one question: why.', 'Oldin mashq qilgan, 10–45 kundan beri yoʻq. Bitta savol: nima xalaqit berdi.')] });
  async function viewAuto(ok) {
    app.innerHTML = `<div class="crm">${head('auto')}${skel(3)}</div>`; let R;
    try { const [r] = await Promise.all([call('crm_rules'), B ? 0 : board()]); R = r } catch (e) { if (ok()) fail(e); return } if (!ok()) return;
    app.innerHTML = `<div class="crm">${head('auto')}<div class="card"><p style="margin:0">${T(`Sent at 17:30, not on Sunday. One student gets at most one of these a week, and it replaces that evening’s reminder. The bot can write to ${fmt(R.reach)} of ${fmt(R.all)} students.`, `Har kuni 17:30 da ketadi, yakshanbadan tashqari. Bir oʻquvchiga haftasiga koʻpi bilan bitta, oʻsha kuni kechki eslatma oʻrniga boradi. Bot ${fmt(R.all)} oʻquvchidan ${fmt(R.reach)} tasiga yoza oladi.`)}</p><p class="n2" style="margin-top:6px">${T('Not sent to: students who refused, wait for a receipt, were contacted in the last 3 days, have an exam today or tomorrow, or typed /stop.', 'Bormaydi: rad etgan, cheki kutayotgan, oxirgi 3 kunda bogʻlanilgan, bugun yoki ertaga imtihoni bor va /stop yozganlarga.')}</p></div>
      <div class="rl sec">${R.rules.map(r => { const N = RULES()[r.k] || [r.k, '']; return `<div class="card" data-r="${esc(r.k)}"><div class="top"><div><h3 style="margin:0 0 4px">${N[0]}</h3><p class="n2">${N[1]}</p></div><button class="sw" role="switch" aria-checked="${!!r.on}" aria-label="${N[0]}"></button></div>
        <p style="margin:10px 0"><b>${r.on ? T('On.', 'Yoqilgan.') : T('Off.', 'Oʻchiq.')}</b> ${T(`Fits ${r.now} students now.`, `Hozir ${r.now} oʻquvchiga mos.`)}</p>
        <label class="n2" for="crT_${esc(r.k)}">${T('Text. {ism} = name, {sana} = end date, {kun} = days away', 'Matn. {ism} = ismi, {sana} = tugagan sana, {kun} = necha kundan beri yoʻq')}</label><textarea id="crT_${esc(r.k)}" maxlength="1500" rows="6">${esc(r.x)}</textarea><div class="fr"><button class="sm" data-sv>${T('Save the text', 'Matnni saqlash')}</button></div>
        ${r.sent ? `<div class="kv" style="margin-top:12px"><div><small>${T('Sent', 'Ketdi')}</small><b>${fmt(r.sent)}</b></div><div><small>${T('Answered', 'Javob berdi')}</small><b>${fmt(r.ans)}</b></div><div><small>${T('Came back in 3 days', '3 kunda qaytdi')}</small><b>${fmt(r.came)}</b></div><div><small>${T('Paid in 14 days', '14 kunda toʻladi')}</small><b>${fmt(r.paid)}</b></div></div>` : ''}</div>` }).join('')}
      <div class="card"><h3 style="margin:0 0 4px">${T('Premium ends in 3 days', 'Premium 3 kunda tugaydi')}</h3><p class="n2">${T(`Already works by itself: the bot reminds once per subscription. Sent in the last 30 days: ${fmt(R.renew)}.`, `Bu avvaldan oʻzi ishlaydi: bot har obunada bir marta eslatadi. Oxirgi 30 kunda ketgani: ${fmt(R.renew)}.`)}</p></div></div></div>`;
    app.querySelectorAll('[data-r]').forEach(c => {
      const k = c.dataset.r, sw = c.querySelector('.sw'), ta = c.querySelector('textarea');
      const save = async (p, b) => { b.disabled = true; try { await call('crm_rule_save', { p_k: k, p_on: null, p_txt: null, ...p }); return true } catch (e) { alertBox(ERR(e)); return false } finally { b.disabled = false } };
      sw.onclick = async () => { const on = sw.getAttribute('aria-checked') !== 'true'; if (await save({ p_on: on, p_txt: ta.value }, sw) && ok()) viewAuto(ok) };
      c.querySelector('[data-sv]').onclick = async e => { if (await save({ p_txt: ta.value }, e.currentTarget)) alertBox('✅ ' + T('Saved.', 'Saqlandi.')) };
    });
  }

  /* ---------- the student card ---------- */
  const FEED = () => ({ join: ['user', T('Signed up', 'Roʻyxatdan oʻtdi')], reading: ['book-open', 'Reading'], listening: ['headphones', 'Listening'], writing: ['pen-line', 'Writing'], speaking: ['mic', 'Speaking'], prem: ['crown', T('Opened the Premium page', 'Premium sahifasini ochdi')], pay: ['wallet', T('Payment', 'Toʻlov')], note: ['notebook-pen', T('Note', 'Izoh')], call: ['smartphone', T('You called', 'Qoʻngʻiroq qildingiz')], tg: ['send', T('You wrote in Telegram', 'Telegramda yozdingiz')], lost: ['circle-x', T('Refused', 'Rad etdi')], back: ['rotate-ccw', T('Back in work', 'Yana ishga olindi')], why: ['circle-help', T('Reason (student’s own answer)', 'Sababi (oʻquvchining oʻz javobi)')], task: ['circle-check', T('Task done', 'Vazifa bajarildi')] });
  const PAY = () => ({ ok: T('confirmed', 'tasdiqlangan'), no: T('declined', 'rad etilgan'), new: T('waiting', 'kutyapti') });
  const feedRow = f => { const N = FEED()[f.k] || ['clock', f.k]; let x = '';
    if (f.k === 'pay') { const [a, d] = String(f.x).split(' · '); x = `${som(a)} · ${esc(d)} ${T('days', 'kun')} · ${PAY()[f.c] || esc(f.c)}` } else if (f.k === 'prem') x = +f.x > 1 ? f.x + ' ' + T('times', 'marta') : ''; else x = [f.c ? esc(WHY()[f.c] || f.c) : '', f.x ? esc(f.x) : ''].filter(Boolean).join(' · ');
    return `<li>${I(N[0])}<span><b>${N[1]}</b>${x ? `<p>${x}</p>` : ''}</span><time>${f.k === 'prem' ? dd(f.at) : dt(f.at)}</time>${f.id && f.k !== 'why' ? `<button class="ln" style="min-height:28px" data-ldel="${+f.id}" aria-label="${T('Delete', 'Oʻchirish')}">${I('trash-2')}</button>` : ''}</li>` };
  const ST = () => ({ wait: T('waiting to be sent', 'yuborilmoqda'), going: T('being sent', 'yuborilmoqda'), sent: T('sent', 'yuborildi'), fail: T('not delivered', 'bormadi') });
  /* the text goes to the student, so it is Uzbek in both languages of the panel */
  const TPL = c => { const n = esc(String(c.n).trim().split(/\s+/)[0]); return [[T('Question', 'Savol'), `Assalomu alaykum, ${n}! Tayyorgarlik qanday ketyapti? Tushunmagan joyingiz boʻlsa, shu yerga yozing.`], [T('About Premium', 'Premium haqida'), `Assalomu alaykum, ${n}! Premium sahifasini koʻribsiz. Tariflar yoki toʻlov boʻyicha savolingiz bormi?`], [T('Exam', 'Imtihon'), `Assalomu alaykum, ${n}! Imtihoningiz qachon? Sanasini yozsangiz, avval nimadan boshlashni aytaman.`]] };
  let more = false;
  async function viewCard(ok, id, quiet) {
    if (!quiet) { app.innerHTML = skel(4); more = false } let c;
    try { c = await call('crm_card', { p_sid: id }) } catch (e) { if (ok()) fail(e); return } if (!ok()) return;
    bAt = 0; /* the lists are read again after a visit to a card */
    const draft = quiet && app.querySelector('#crMsg') ? app.querySelector('#crMsg').value : '', nd = quiet && app.querySelector('#crNote') ? app.querySelector('#crNote').value : '';
    const pr = (x, s) => x && x.n ? `${x.p != null ? x.p + '%' : x.s != null ? x.s + '/75' : '—'} <small style="display:inline">(${x.n})</small>` : '—';
    app.innerHTML = `<div class="crm"><p style="margin:0 0 10px"><button class="sm" data-go="crm">${I('arrow-right').replace('class="li', 'style="transform:scaleX(-1)" class="li')}${T('To the pipeline', 'Voronkaga qaytish')}</button></p>
     <div class="two"><div class="cl">
      <div class="card"><div class="hd" style="margin:0"><h1 style="font-size:23px;overflow-wrap:anywhere">${esc(c.n)}</h1><span class="pill st-${esc(c.st)}">${stName(c.st)}</span></div>
       <p class="n2" style="margin-top:4px">${c.ph ? '+' + esc(c.ph) : T('no phone', 'telefon yoʻq')}${c.gn ? ' · ' + esc(c.gn) : ''} · ${c.tg ? T('bot connected', 'bot ulangan') : c.tgl ? T('blocked the bot', 'botni bloklagan') : T('bot not connected', 'bot ulanmagan')}${c.tg && !c.rem ? ' · /stop' : ''}${c.pend ? ` · <button class="ln" style="min-height:0" data-go="rpay">${T('receipt waits', 'chek kutyapti')}</button>` : ''}</p>
       <div class="acts">${c.ph ? `<a class="btn sm" href="https://t.me/+${esc(c.ph)}" target="_blank" rel="noopener" data-c="tg">${I('send')}Telegram</a><a class="btn sm" href="tel:+${esc(c.ph)}" data-c="call">${I('smartphone')}${T('Call', 'Qoʻngʻiroq')}</a>` : ''}${c.st === 'lost' ? `<button class="sm" id="crBack">${I('rotate-ccw')}${T('Take back into work', 'Yana ishga olish')}</button>` : `<button class="sm" id="crLost" aria-expanded="false">${I('circle-x')}${T('Refused', 'Rad etdi')}</button>`}</div>
       <form id="crLF" hidden style="margin-top:12px"><p class="n2">${T('Why?', 'Nega?')}</p><div class="fr">${Object.entries(WHY()).map(w => `<button type="button" class="q" data-w="${w[0]}">${w[1]}</button>`).join('')}</div><div class="fr"><input type="text" name="x" maxlength="300" placeholder="${T('Comment (if you want)', 'Izoh (xohlasangiz)')}" aria-label="${T('Comment', 'Izoh')}"><button class="pri sm">${T('Save', 'Saqlash')}</button></div></form></div>
      <div class="card"><div class="kv"><div><small>Reading</small><b>${pr(c.r)}</b></div><div><small>Listening</small><b>${pr(c.l)}</b></div><div><small>Writing</small><b>${pr(c.w)}</b></div><div><small>Speaking</small><b>${+c.sp || '—'}</b></div><div><small>${T('Paid', 'Toʻlagan')}</small><b>${c.pays ? `${som(c.paid)} <small style="display:inline">(${+c.pays})</small>` : '—'}</b></div><div><small>Premium</small><b>${c.u ? (c.prem ? '' : T('ended ', 'tugagan ')) + dd(c.u) : '—'}</b></div><div><small>${T('Last seen', 'Oxirgi kirgan')}</small><b>${ago(c.s)}</b></div><div><small>${T('Came from', 'Qayerdan kelgan')}</small><b>${esc(SRC(c.src))}</b></div><div><small>${T('Exam', 'Imtihon')}</small><b>${/^\d{4}-\d\d-\d\d/.test(c.exam || '') ? esc(day(c.exam) + '.' + c.exam.slice(2, 4)) : '—'}</b></div></div></div>
      <div class="card" id="crTk"><h3>${I('list-checks')}${T('Tasks', 'Vazifalar')}</h3>${c.tasks.filter(t => !t.done).map(t => taskRow(t)).join('')}${taskForm(id)}</div>
     </div><div class="cl">
      <div class="card"><h3>${I('message-circle')}${T('Messages through the bot', 'Bot orqali yozishma')}</h3>${c.msgs.length ? `<div class="chat" id="crCh" tabindex="0" role="log" aria-label="${T('Messages', 'Xabarlar')}">${c.msgs.map(m => `<div class="b1${m.dir === 'out' ? ' o' : ''}">${esc(m.x)}<small class="${m.st === 'fail' ? 'bad' : ''}">${dt(m.at)}${m.dir === 'out' ? ' · ' + (ST()[m.st] || '') : ''}${m.rule ? ' · ' + T('automatic', 'avtomatik') : ''}</small></div>`).join('')}</div>` : ''}
       ${c.tg ? `<form id="crMF"><textarea id="crMsg" maxlength="3000" placeholder="${T('Write a message…', 'Xabar yozing…')}" aria-label="${T('Message', 'Xabar')}">${esc(draft)}</textarea><div class="fr">${TPL(c).map((t, i) => `<button type="button" class="q" data-t="${i}">${t[0]}</button>`).join('')}<button class="pri sm">${I('send')}${T('Send', 'Yuborish')}</button></div></form>` : `<p class="n2">${c.tgl ? T('The student blocked the bot. Write in Telegram or call.', 'Oʻquvchi botni bloklagan. Telegramda yozing yoki qoʻngʻiroq qiling.') : T('The student has not connected the bot. Write in Telegram or call.', 'Oʻquvchi botni ulamagan. Telegramda yozing yoki qoʻngʻiroq qiling.')}</p>`}</div>
      <div class="card"><h3>${I('clock')}${T('History', 'Tarix')}</h3><form id="crNF"><div class="fr" style="margin:0 0 8px"><input type="text" id="crNote" maxlength="2000" value="${esc(nd)}" placeholder="${T('Note, only you see it', 'Izoh, faqat siz koʻrasiz')}" aria-label="${T('Note', 'Izoh')}"><button class="sm">${T('Add', 'Qoʻshish')}</button></div></form><ul class="tl">${c.feed.slice(0, more ? 80 : 12).map(feedRow).join('')}</ul>${!more && c.feed.length > 12 ? `<button class="more" id="crMore">${T('Show all', 'Hammasini koʻrsatish')} (${c.feed.length})</button>` : ''}</div>
     </div></div></div>`;
    const $c = s => app.querySelector(s), re = () => ok() && viewCard(ok, id, true), ch = $c('#crCh'); if (ch) ch.scrollTop = ch.scrollHeight;
    const act = async (b, fn) => { if (b.disabled) return; b.disabled = true; try { await fn(); await re() } catch (e) { alertBox(ERR(e)); b.disabled = false } };
    app.querySelectorAll('[data-c]').forEach(a => a.addEventListener('click', () => call('crm_add', { p_sid: id, p_kind: a.dataset.c }).then(re).catch(e => alertBox(ERR(e)))));
    if ($c('#crBack')) $c('#crBack').onclick = e => act(e.currentTarget, () => call('crm_add', { p_sid: id, p_kind: 'back' }));
    const lf = $c('#crLF'); let w = '';
    if ($c('#crLost')) $c('#crLost').onclick = e => { lf.hidden = !lf.hidden; e.currentTarget.setAttribute('aria-expanded', String(!lf.hidden)) };
    lf.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { w = b.dataset.w; lf.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', x === b)) });
    lf.onsubmit = e => { e.preventDefault(); if (!w) return alertBox(T('Choose a reason.', 'Sababini tanlang.')); act(lf.querySelector('.pri'), () => call('crm_add', { p_sid: id, p_kind: 'lost', p_code: w, p_txt: lf.elements.x.value })) };
    $c('#crNF').onsubmit = e => { e.preventDefault(); const i = $c('#crNote'), x = i.value.trim(); if (!x) return i.focus(); act(e.target.querySelector('button'), async () => { await call('crm_add', { p_sid: id, p_kind: 'note', p_txt: x }); i.value = '' }) };
    app.querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { if (twice(b)) act(b, () => call('crm_log_del', { p_id: +b.dataset.ldel })) });
    if ($c('#crMore')) $c('#crMore').onclick = () => { more = true; re() };
    bindTask($c('#crTk'), id, re); bindRows($c('#crTk'), re);
    const mf = $c('#crMF'); if (!mf) return; const ta = $c('#crMsg');
    mf.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const d = document.createElement('textarea'); d.innerHTML = TPL(c)[+b.dataset.t][1]; ta.value = d.value; ta.focus() });
    mf.onsubmit = e => { e.preventDefault(); const x = ta.value.trim(); if (!x) return ta.focus(); act(mf.querySelector('.pri'), async () => { await call('crm_send', { p_sid: id, p_txt: x }); ta.value = ''; setTimeout(() => { if (ok() && !app.querySelector('#crMsg')?.value) re() }, 4000) }) };
  }

  RV.crm = function (id) {
    if (!isT() || !isAdm()) return go('teacher');
    const ok = open();
    if (/^[0-9a-f-]{36}$/i.test(id || '')) return viewCard(ok, id);
    return id === 'tasks' ? viewTasks(ok) : id === 'chats' ? viewChats(ok) : id === 'auto' ? viewAuto(ok) : viewPipe(ok);
  };
})();
