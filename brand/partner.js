/* CEFRprep: the sales partner's page in the admin panel (view 'partner', menu line "Shohruhbek sales"). Server: tools/partner_1229.sql (a_partner).
   Only looks: the link, who came by it, who paid for which plan, both shares. Loaded on first use from brand/admin.js; globals are used at call time. */
(function () {
  const A = () => document.getElementById('app'), I = n => window.LI ? LI(n) : '';
  const cv = () => { try { return __curView() } catch (e) { return '' } };
  const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '), som = n => fmt(n) + ' ' + T('soum', 'soʻm');
  const PLN = { 1: 'Standard', 2: 'Pro', 3: 'Max' };
  const day = x => { const d = new Date(+new Date(x) + 5 * 36e5).toISOString(); return d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) };
  const who = p => `<b>${esc(p.name)}</b><small>${p.phone ? '+' + esc(String(p.phone).replace(/^\+/, '')) : '—'}</small>`;
  const st = document.createElement('style'); st.textContent = `
.ptn{max-width:1180px;margin:0 auto}.ptn>*+*{margin-top:14px}.ptn .card{margin-bottom:0;min-width:0}.ptn h3{margin:0 0 10px;font-size:16px}.ptn .note{margin:0}
.ptk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.ptk>div{padding:16px 18px;border-radius:20px;background:var(--card);border:1px solid var(--line);min-width:0}
.ptk span{display:block;font-size:13.5px;font-weight:600;color:var(--mut)}.ptk b{display:block;margin-top:8px;font-size:24px;line-height:1.2;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.ptk small{display:block;margin-top:4px;font-size:12.5px;color:var(--mut)}
.ptg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.ptl{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.ptl:first-of-type{border-top:0}.ptl>span{flex:1;min-width:0}.ptl small{display:block;font-size:12.5px;color:var(--mut)}.ptl code{font-size:14px;overflow-wrap:anywhere;color:var(--ink)}html body .ptl button{flex:none;min-height:44px}
.ptw{overflow-x:auto}.ptn table{width:100%;border-collapse:collapse;font-size:14px}.ptn th{font-size:12px;font-weight:600;color:var(--mut);text-align:left}.ptn td,.ptn th{padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:middle}.ptn tr:last-child td{border-bottom:0}
.ptn td small{display:block;font-size:12.5px;color:var(--mut)}.ptn .n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:900px){.ptk{grid-template-columns:repeat(2,minmax(0,1fr))}.ptg{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.ptw table{font-size:13px}.ptw td,.ptw th{padding:9px 3px}.ptw th{font-size:11px}.ptk{gap:10px}.ptk>div{padding:13px 14px}.ptk b{font-size:19px}.ptpay thead{display:none}.ptpay tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;padding:11px 0;border-bottom:1px solid var(--line)}.ptpay tr:last-child{border-bottom:0}.ptpay td{padding:0;border:0}.ptpay td:nth-child(1){grid-column:1/3}.ptpay td:nth-child(2){text-align:right}.ptpay td.n{text-align:left;white-space:normal}.ptpay td.n::before{content:attr(data-l);display:block;font-size:12px;color:var(--mut)}}`;
  document.head.appendChild(st);

  function page(P) {
    const mine = P.sum - P.share, nm = P.name.split(' ')[0], my = 100 - P.pct, site = 'https://cefrprepxr.uz/?src=' + P.code, tg = P.bot ? `https://t.me/${P.bot}?startapp=${P.code}` : '';
    const link = (u, t, d) => `<div class="ptl"><span><b>${t}</b><small>${d}</small><code>${esc(u)}</code></span><button type="button" class="sm" data-cp="${esc(u)}">${I('copy')} ${T('Copy', 'Nusxalash')}</button></div>`;
    const row = (l, r) => `<tr><td>${l}</td><td class="n">${fmt(r.st)}</td><td class="n">${fmt(r.sum)}</td><td class="n">${fmt(r.share)}</td><td class="n">${fmt(r.sum - r.share)}</td></tr>`;
    const head = l => `<thead><tr><th>${l}</th><th class="n">${T('Students', 'Oʻquvchi')}</th><th class="n">${T('Paid', 'Tushum')}</th><th class="n">${esc(nm)}</th><th class="n">${T('You', 'Siz')}</th></tr></thead>`;
    return `<h1>${esc(P.name)}</h1><p class="note">${T(`Students who came by ${esc(nm)}'s link. All money comes to your card; here it is only counted: ${P.pct}% ${esc(nm)}, ${my}% you${P.first_only ? ', first payment only' : ''}. Amounts in soum.`, `${esc(nm)} havolasi orqali kelgan oʻquvchilar. Pulning hammasi sizning kartangizga tushadi, bu yerda faqat hisoblanadi: ${P.pct}% ${esc(nm)}, ${my}% siz${P.first_only ? ', faqat birinchi toʻlovdan' : ''}. Summalar soʻmda.`)}</p>
    <div class="ptk">
      <div><span>${T('Partner revenue', 'Hamkorlik daromadi')}</span><b>${som(P.sum)}</b><small>${T('this month', 'shu oy')}: ${som(P.m_sum)}</small></div>
      <div><span>${T(`${esc(nm)}'s share`, `${esc(nm)} ulushi`)}, ${P.pct}%</span><b>${som(P.share)}</b><small>${T('this month', 'shu oy')}: ${som(P.m_share)}</small></div>
      <div><span>${T('Your share', 'Sizning ulushingiz')}, ${my}%</span><b>${som(mine)}</b><small>${T('this month', 'shu oy')}: ${som(P.m_sum - P.m_share)}</small></div>
      <div><span>${T('Bought Premium', 'Premium olganlar')}</span><b>${fmt(P.buyers)} ${T('students', 'oʻquvchi')}</b><small>${fmt(P.n)} ${T('payments', 'ta toʻlov')}${P.wait ? ` · <a href="#" data-go="rpay">${fmt(P.wait)} ${T('waiting for you', 'ta chek kutmoqda')}</a>` : ''}</small></div>
    </div>
    <div class="ptg">
      <div class="card"><h3>${T(`Links for ${esc(nm)}`, `${esc(nm)} uchun havolalar`)}</h3>${link(site, T('Site', 'Sayt'), T('For Instagram and everywhere else', 'Instagram va boshqa joylar uchun'))}${tg ? link(tg, 'Telegram', T('Opens CEFRprep inside Telegram', 'CEFRprep’ni Telegram ichida ochadi')) : ''}
        <p class="note" style="margin-top:8px">${T('Opened the link', 'Havolani ochgan')}: <b>${fmt(P.hits)}</b> ${T('devices', 'qurilma')} · ${T('students', 'oʻquvchi boʻlgan')}: <b>${fmt(P.joined)}</b> (${T('new', 'yangi')}: ${fmt(P.joined_new)}) · ${T('paid', 'toʻlagan')}: <b>${fmt(P.buyers)}</b></p></div>
      <div class="card"><h3>${T('By plan', 'Tariflar boʻyicha')}</h3><div class="ptw"><table>${head(T('Plan', 'Tarif'))}<tbody>${[1, 2, 3].map(t => row(PLN[t], P.plans.find(x => x.t === t) || { st: 0, sum: 0, share: 0 })).join('')}</tbody></table></div></div>
    </div>
    ${P.months.length ? `<div class="card"><h3>${T('By month', 'Oylar boʻyicha')}</h3><div class="ptw"><table>${head(T('Month', 'Oy'))}<tbody>${P.months.map(m => row(m.m.slice(5) + '.' + m.m.slice(0, 4), m)).join('')}</tbody></table></div></div>` : ''}
    <div class="card"><h3>${T('Payments', 'Toʻlovlar')}</h3>${P.pays.length ? `<table class="ptpay"><thead><tr><th>${T('Student', 'Oʻquvchi')}</th><th>${T('Plan', 'Tarif')}</th><th class="n">${T('Paid', 'Toʻladi')}</th><th class="n">${esc(nm)}</th><th class="n">${T('You', 'Siz')}</th></tr></thead><tbody>${P.pays.map(p => `<tr><td>${who(p)}</td><td><b>${PLN[p.t]}</b><small>${day(p.at)}${p.again ? ' · ' + T('renewal', 'uzaytirgan') : ''}</small></td><td class="n" data-l="${T('Paid', 'Toʻladi')}">${fmt(p.amount)}</td><td class="n" data-l="${esc(nm)}">${fmt(p.share)}</td><td class="n" data-l="${T('You', 'Siz')}">${fmt(p.amount - p.share)}</td></tr>`).join('')}</tbody></table>${P.n > P.pays.length ? `<p class="note" style="margin-top:8px">${T(`The last ${P.pays.length} payments. The sums above count all.`, `Oxirgi ${P.pays.length} ta toʻlov. Yuqoridagi summalar hammasini hisoblaydi.`)}</p>` : ''}` : `<p class="note">${T('No confirmed payment yet. A payment appears here when you confirm the receipt.', 'Hali tasdiqlangan toʻlov yoʻq. Chekni tasdiqlaganingizda toʻlov shu yerda chiqadi.')}</p>`}</div>
    ${P.free.length ? `<div class="card"><details><summary><b>${T('Came by the link, have not paid yet', 'Havola orqali kelgan, hali toʻlamagan')} (${fmt(P.joined - P.buyers)})</b></summary><table><tbody>${P.free.map(p => `<tr><td>${who(p)}</td><td class="n">${day(p.at)}</td></tr>`).join('')}</tbody></table></details></div>` : ''}`;
  }

  RV.partner = async function () {
    if (!isT() || !isAdm()) return go('teacher');
    A().innerHTML = skel(4); const box = A().firstElementChild; let L;
    try { L = await rpc('a_partner', { pw: tpw() }) } catch (e) {
      if (cv() !== 'partner' || !A().contains(box)) return;
      const m = String(e && e.message || e), no = /could not find|schema cache|PGRST202|does not exist/i.test(m);
      A().innerHTML = `<div class="ptn"><h1>Shohruhbek sales</h1><div class="card"><p>${no ? T('Run partner_1229.sql in Supabase (SQL Editor → New query → paste → Run), then open this page again.', 'Supabase’da partner_1229.sql ni ishga tushiring (SQL Editor → New query → paste → Run), keyin bu sahifani qayta oching.') : esc(typeof errT === 'function' ? errT(e) : m)}</p><button type="button" class="pri" data-go="partner">${T('Try again', 'Qayta urinish')}</button></div></div>`; return;
    }
    if (cv() !== 'partner' || !A().contains(box)) return;
    A().innerHTML = `<div class="ptn">${(L || []).map(page).join('')}</div>`;
    A().querySelectorAll('[data-cp]').forEach(b => b.onclick = async () => { const h = b.innerHTML; try { await navigator.clipboard.writeText(b.dataset.cp); b.textContent = T('Copied', 'Nusxalandi') } catch (e) { const r = document.createRange(); r.selectNodeContents(b.parentElement.querySelector('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = T('Selected', 'Belgilandi') } setTimeout(() => { b.innerHTML = h }, 1800) });
  };
})();
