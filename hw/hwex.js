/* CEFRprep — interactive Workbook exercises (2026-12-12).
   Each workbook page used in homework is rebuilt as exercises with answer keys (hw/ex/pNNN.enc, AES-GCM;
   each page has its own key; the server gives students only the keys of pages already given as homework: hw_ex_keys / t_hw_ex_key).
   Exercise types (t): pick {a|b|c} choices · gap ___ blanks · text (one answer line) · seq (order lines) ·
   match (choose from opts) · mc (one option) · write (free text, not scored, only has to be written).
   Item {ex:1} = the book's example (shown filled in, not scored). Listening/pronunciation tasks are left out (no audio).
   window.HWX.render(host, page, saved, opts) -> { check() -> {s, n, empty, ok}, answers() } */
(function () {
  const PASS = 1; // share of right answers needed to finish a page
  const css = `
.hx{max-width:820px;margin:0 auto}
.hx .hxe{margin-top:14px}.hx .hxe h3{margin:0 0 2px;font-size:15px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.hx .hxq{font-weight:800;font-size:17px;margin:4px 0 10px}
.hx .hxi{display:flex;gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap;line-height:1.9}
.hx .hxi>.no{flex:none;width:24px;font-weight:800;color:var(--mut)}.hx .hxi>.bd{flex:1;min-width:0}
.hx .hxi.exm{opacity:.7}
.hx input.hxg{display:inline-block;width:auto;min-width:5em;max-width:100%;min-height:0;height:auto;padding:2px 8px;margin:0 3px;font:inherit;border-radius:8px;border:1.5px solid var(--line)}
.hx input.hxt{width:100%;min-height:0;padding:8px 10px;margin-top:4px}
.hx .hxp{display:inline-flex;flex-wrap:wrap;gap:4px;margin:0 3px;vertical-align:middle}
.hx .hxp button{min-height:0;padding:2px 10px;font-size:15px;border-radius:99px;font-weight:600}
.hx .hxp button.on{background:var(--plum);color:#fff;border-color:var(--plum)}
.hx select.hxs{width:auto;max-width:100%;min-height:0;padding:3px 8px;display:inline-block}
.hx .hxbank{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.hx .hxbank button{min-height:0;background:var(--soft);border:1.5px solid var(--line);border-radius:10px;padding:4px 12px;font-weight:700;font-size:15px}.hx .hxbank button.used{opacity:.45}
.hx .hxuz{font-size:14px;color:var(--mut);margin:-4px 0 8px}.hx .hxbank-n{font-size:13px;color:var(--mut);margin:-2px 0 6px}
.hx .hxm{display:none}.hx.step .hxi.cur .hxm{display:flex;flex-direction:column;gap:8px;width:100%;margin:10px 0 0}.hx.step .hxi.cur select.hxs[data-m]{display:none}
.hx .hxm button{text-align:left;justify-content:flex-start;min-height:46px;font-size:16px;font-weight:600;line-height:1.35;padding:8px 14px;border-radius:12px;white-space:normal}.hx .hxm button.on{background:var(--plum);color:#fff;border-color:var(--plum)}.hx .hxm button.used:not(.on){opacity:.5}
.hx .hxsq,.hx.step .hxi.cur.hxsq{display:block}.hx .sqo{list-style:none;margin:0 0 10px;padding:0;counter-reset:q}.hx .sqo li{display:flex;gap:10px;align-items:flex-start;padding:6px 10px;margin:0 0 5px;font-size:14.5px;border:1.5px solid var(--line);border-radius:12px;background:var(--card,#fff);line-height:1.45;cursor:pointer}
.hx .sqo li b{flex:none;width:24px;height:24px;border-radius:50%;background:var(--plum);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px}.hx .sqo li.fx{opacity:.7;cursor:default}.hx .sqo li.fx b{background:var(--mut)}
.hx .sqo li.hole{border-style:dashed;color:var(--mut);cursor:default}.hx .sqo li.hole b{background:var(--soft);color:var(--mut)}
.hx .sqp{display:flex;flex-direction:column;gap:8px}.hx .sqp button{text-align:left;justify-content:flex-start;white-space:normal;line-height:1.4;min-height:48px;font-size:16px;font-weight:600;padding:8px 14px;border-radius:12px;border-style:dashed}
.hx .sqh{font-size:14px;line-height:1.45;color:var(--mut);margin:0 0 8px}.hx .sqt{margin:14px 0 6px;font-weight:800}.hx.step .hxi.cur.hxsq{font-size:16px;line-height:1.45}.hx .sqp:empty{display:none}
.hx .hxtx{background:var(--soft);border-radius:12px;padding:12px 16px;margin-bottom:10px;line-height:1.7;font-family:Georgia,serif}.hx .hxtx p{margin:0 0 .7em}
.hx .ok{border-color:var(--a2)!important;background:color-mix(in srgb,var(--a2) 22%,transparent)!important}
.hx .bad{border-color:#e11d48!important;background:color-mix(in srgb,#e11d48 14%,transparent)!important}
.hx button.on.ok{background:var(--a2)!important;color:#fff}.hx button.on.bad{background:#e11d48!important;color:#fff}
.hx .emp{outline:2px dashed #e08a00;outline-offset:2px}
.hx .key{display:block;font-size:13.5px;color:var(--a2);font-weight:700}
.hx .hxpic{margin:6px 0 10px;max-width:100%;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12)}
.hx textarea.hxw{width:100%;min-height:110px}
.hx.step .hxe{display:none}.hx.step .hxe.cur{display:block}
.hx.step .hxi{display:none}.hx.step .hxi.cur,.hx.step .hxi.exm{display:flex}
.hx.step .hxi.cur{font-size:19px;line-height:2.1;border:0;padding:14px 0}
.hx.step .hxi.cur .hxp{display:flex;width:100%;gap:8px;margin:8px 0}.hx.step .hxi.cur .hxp button{flex:1 1 40%;min-height:48px;font-size:17px;border-radius:12px}
.hx.step .hxi.cur select.hxs{display:block;width:100%;min-height:48px;font-size:16px;margin:8px 0}
.hx.step .hxi.cur input.hxg{min-height:40px;font-size:18px}.hx.step .hxi.cur input.hxt{min-height:48px;font-size:18px}
body.hxstep #tabbar{display:none!important}body.hxstep .hwbar{position:static}body.hxstep #hwCk,body.hxstep #hwCk2{display:none}body.hxstep,html body.tabon.hxstep{--albot:122px}body.hxstep{padding-bottom:150px}.hxbar .bt [data-n]{font-size:16px;padding:0 4px;white-space:nowrap;min-width:0}
body.hxkb .hxbar .pg,body.hxkb .hxbar .ln{display:none}body.hxkb,html body.tabon.hxkb{--albot:70px}body.hxkb>.albox{display:none}@media(max-width:380px){.hx.step .hxi.cur{font-size:17px;line-height:1.8;padding:8px 0}.hx .hxm{gap:6px}.hx .hxm button{min-height:42px;font-size:15px;padding:6px 12px}}body.hxstep .hwgo2{display:none}.hxbar .ln{align-items:center}.hxbar .hxx{min-height:40px;padding:4px 10px;font-size:14px;flex:none}
.hxbar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:var(--card,#fff);border-top:1px solid var(--line);box-shadow:0 -6px 20px rgba(0,0,0,.08);padding:8px 12px calc(8px + max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)))}
.hxbar .pg{height:6px;border-radius:99px;background:var(--soft);overflow:hidden}.hxbar .pg i{display:block;height:100%;background:var(--acc,var(--plum))}
.hxbar .ln{display:flex;justify-content:space-between;gap:8px;font-size:14px;margin:6px 0;flex-wrap:wrap}.hxbar .ln [data-m]{font-weight:800}
.hxbar .bt{display:flex;gap:8px}.hxbar .bt button{min-height:52px;font-size:18px;flex:1;touch-action:manipulation}.hxbar .bt .pri{flex:2}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* answer comparison: case, punctuation, curly quotes and contractions don't matter */
  function norm(s) {
    s = String(s || '').toLowerCase().replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/£/g, '');
    s = s.replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not').replace(/\bcannot\b/g, 'can not')
      .replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would').replace(/\blet's\b/g, 'let us');
    return s.replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* "'s" can be "is", "has" or a possessive: try each reading */
  const vars = s => { const b = norm(s), f = x => x.replace(/'/g, '').replace(/\s+/g, ' ').trim(); return [f(b.replace(/'s\b/g, ' is')), f(b.replace(/'s\b/g, ' has')), f(b.replace(/'s\b/g, 's')), f(b)] };
  const same = (v, alts) => { if (!norm(v)) return false; const V = vars(v); return [].concat(alts).some(a => vars(a).some(x => V.includes(x))) };
  const esc2 = s => esc(String(s ?? ''));

  function render(host, page, saved, o) {
    o = o || {}; const A = JSON.parse(JSON.stringify((saved && saved.a) || {})), ro = !!o.ro;
    const val = (e, i) => (A[e.id] || {})[i];
    const set = (e, i, v) => { (A[e.id] = A[e.id] || {})[i] = v; o.onChange && o.onChange() };
    let h = `<div class="hx">`;
    for (const e of page.ex) {
      h += `<div class="card hxe" data-e="${esc2(e.id)}">${e.h ? `<h3>${esc2(e.h)}</h3>` : ''}<div class="hxq">${esc2(e.id)} · ${esc2(e.q)}</div>`;
      if (e.img && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(e.img)) h += `<img class="hxpic" src="${e.img}" alt="" style="width:100%;max-width:${Math.min(100, +e.iw || 100)}%">`;
      if (e.pic) h += `<canvas class="hxpic" data-pic="${e.pic.join(',')}"></canvas>`;
      if (e.text) h += `<div class="hxtx">${e.text.map(p => `<p>${esc2(p)}</p>`).join('')}</div>`;
      const HINT = { pick: T('Tap the right option.', 'Toʻgʻri variantni bosing.'), gap: T('Type the missing word(s) in the gap.', 'Boʻsh joyga kerakli soʻzni yozing.'), text: T('Type your answer in the box.', 'Javobni katakka yozing.'), match: T('Choose the right ending for each sentence.', 'Har bir gapga mos davomini tanlang.'), mc: T('Tap the right answer.', 'Toʻgʻri javobni bosing.'), write: T('Write your own answer in English.', 'Oʻz javobingizni ingliz tilida yozing.') };
      if (!ro && HINT[e.t]) h += `<p class="hxuz">💡 ${HINT[e.t]}</p>`;
      if (e.bank) h += `<div class="hxbank">${e.bank.map(w => `<button type="button" data-w="${esc2(w)}" ${ro ? 'disabled' : ''}>${esc2(w)}</button>`).join('')}</div>${ro ? '' : `<div class="hxbank-n">${/form/i.test(e.q || '') ? T('Tap a word to put it in the gap, then change its form if needed (e.g. give → gave).', 'Soʻzni bosing — u boʻsh joyga tushadi. Keyin kerak boʻlsa shaklini oʻzgartiring (masalan give → gave).') : T('Tap a word to put it in the gap.', 'Soʻzni bosing — u boʻsh joyga tushadi.')}</div>`}`;
      if (e.t === 'seq') { h += `<div class="hxi hxsq" data-i="-1"><span class="bd"><p class="sqh">${ro ? '' : T('Build the conversation: tap the lines below in the right order. A line you tap goes to the next number. Tap a numbered line to take it back.', 'Suhbatni tuzing: pastdagi gaplarni toʻgʻri tartibda bosing. Bosilgan gap keyingi raqamga tushadi. Raqamli gapni bossangiz, qaytib chiqadi.')}</p><ol class="sqo"></ol><p class="sqh sqt">${ro ? '' : T('Choose the next line:', 'Keyingi gapni tanlang:')}</p><div class="sqp"></div></span></div></div>`; continue }
      e.items.forEach((it, i) => {
        const exm = !!it.ex, dis = exm || ro ? 'disabled' : '';
        let b = '';
        if (e.t === 'pick') { let g = 0; b = esc2(it.s).replace(/\{([^}]*)\}/g, (_, opts) => { const k = g++, cur = exm ? it.a[k] : (val(e, i) || [])[k]; return `<span class="hxp" data-g="${k}">${opts.split('|').map((x, j) => `<button type="button" data-j="${j}" class="${cur === j ? 'on' : ''}" ${dis}>${x}</button>`).join('')}</span>` }) }
        else if (e.t === 'gap') { let g = 0; b = esc2(it.s).replace(/_{3,}/g, () => { const k = g++, cur = exm ? [].concat(it.a[k])[0] : (val(e, i) || [])[k] || ''; return `<input class="hxg" data-g="${k}" value="${esc2(cur)}" size="${Math.max(6, String(cur).length + 1)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${dis}>` }) }
        else if (e.t === 'text') b = `${esc2(it.s)}<input class="hxt" value="${esc2(exm ? it.a[0] : val(e, i) || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" ${dis}>`;
        else if (e.t === 'seq') b = `<select class="hxs" ${dis}><option value=""></option>${e.items.map((_, j) => `<option ${(exm ? it.a : +val(e, i)) === j + 1 ? 'selected' : ''}>${j + 1}</option>`).join('')}</select> ${esc2(it.s)}`;
        else if (e.t === 'match') b = `${esc2(it.s)} <select class="hxs" data-m ${dis}><option value=""></option>${e.opts.map((x, j) => `<option value="${j}" ${(exm ? it.a : val(e, i)) === j ? 'selected' : ''}>${esc2(x)}</option>`).join('')}</select>${exm ? '' : `<span class="hxm">${e.opts.map((x, j) => `<button type="button" data-j="${j}" class="${val(e, i) === j ? 'on' : ''}" ${dis}>${esc2(x)}</button>`).join('')}</span>`}`;
        else if (e.t === 'mc') b = `${esc2(it.s)}<span class="hxp" data-g="0" style="display:flex;margin-top:4px">${it.o.map((x, j) => `<button type="button" data-j="${j}" class="${(exm ? it.a : val(e, i)) === j ? 'on' : ''}" ${dis}>${esc2(x)}</button>`).join('')}</span>`;
        else if (e.t === 'write') b = `${esc2(it.s)}<textarea class="hxw" ${dis} placeholder="${T('Write in English…', 'Ingliz tilida yozing…')}">${esc2(val(e, i) || '')}</textarea><span class="note" data-wc></span>`;
        h += `<div class="hxi${exm ? ' exm' : ''}" data-i="${i}"><span class="no">${e.t === "seq" ? "" : i + 1}</span><span class="bd">${b}</span></div>`;
      });
      h += `</div>`;
    }
    host.innerHTML = h + `</div>`;
    // events
    /* put-in-order: tap lines into place (value per line = its position) */
    const fixedPos = e => new Set(e.items.filter(it => it.ex).map(it => it.a));
    function drawSeq(el, e) {
      const N = e.items.length, ol = el.querySelector('.sqo'), pool = el.querySelector('.sqp'), at = {};
      e.items.forEach((it, i) => { const p = it.ex ? it.a : val(e, i); if (p) at[p] = { it, i } });
      let hole = false; // empty places are not drawn, only the next one, so the lines to choose stay in view
      ol.innerHTML = [...Array(N)].map((_, k) => { const x = at[k + 1]; if (x) return `<li class="${x.it.ex ? 'fx' : ''}" data-i="${x.i}"><b>${k + 1}</b><span>${esc2(x.it.s)}</span></li>`; if (hole || ro) return ''; hole = true; return `<li class="hole"><b>${k + 1}</b><span>${T('next line — choose below', 'keyingi gap — pastdan tanlang')} ↓</span></li>` }).join('');
      const left = e.items.map((it, i) => ({ it, i })).filter(x => !x.it.ex && !val(e, x.i));
      pool.innerHTML = left.map(x => `<button type="button" data-i="${x.i}" ${ro ? 'disabled' : ''}>${esc2(x.it.s)}</button>`).join('');
      if (ro) return;
      pool.querySelectorAll('button').forEach(b => b.onclick = () => { const used = new Set([...fixedPos(e), ...e.items.map((_, i) => val(e, i)).filter(Boolean)]); let p = 1; while (used.has(p)) p++; set(e, +b.dataset.i, p); el.querySelector('.hxsq').classList.remove('emp'); drawSeq(el, e); const t = el.querySelector('.sqt'); if (t && pool.children.length) { const y = t.getBoundingClientRect().top; if (y > innerHeight * .55) scrollBy({ top: y - innerHeight * .3, behavior: 'smooth' }) } });
      ol.querySelectorAll('li[data-i]:not(.fx)').forEach(li => li.onclick = () => { set(e, +li.dataset.i, null); drawSeq(el, e) });
    }
    host.querySelectorAll('.hxe').forEach(el => {
      const e = page.ex.find(x => x.id === el.dataset.e);
      if (e.t === 'seq') drawSeq(el, e);
      if (e.bank && !ro) {
        let last = null; el.addEventListener('focusin', ev => { if (ev.target.matches('input.hxg,input.hxt')) last = ev.target });
        const mark = () => { const used = new Set(); el.querySelectorAll('input.hxg,input.hxt').forEach(x => x.value.trim() && used.add(norm(x.value))); el.querySelectorAll('.hxbank button').forEach(b => b.classList.toggle('used', used.has(norm(b.dataset.w)))) };
        el.addEventListener('input', mark); mark();
        el.querySelectorAll('.hxbank button').forEach(b => b.onclick = () => {
          const rows = [...el.querySelectorAll('.hxi.cur')], scope = rows.length ? rows : [el];
          const ins = scope.flatMap(x => [...x.querySelectorAll('input.hxg:not([disabled]),input.hxt:not([disabled])')]);
          const t = (last && ins.includes(last) && !last.value.trim() ? last : null) || ins.find(x => !x.value.trim()) || (last && ins.includes(last) ? last : null) || ins[0];
          if (!t) return; t.value = b.dataset.w; t.dispatchEvent(new Event('input', { bubbles: true })); last = ins[ins.indexOf(t) + 1] || t;
        });
      }
      el.querySelectorAll('.hxi').forEach(row => {
        const i = +row.dataset.i, it = e.items[i]; if (i < 0 || it.ex || ro) return;
        row.querySelectorAll('.hxp').forEach(sp => sp.querySelectorAll('button').forEach(bt => bt.onclick = () => {
          sp.querySelectorAll('button').forEach(x => x.classList.remove('on', 'ok', 'bad')); bt.classList.add('on'); row.classList.remove('emp');
          if (e.t === 'mc') set(e, i, +bt.dataset.j); else { const v = (val(e, i) || []).slice(); v[+sp.dataset.g] = +bt.dataset.j; set(e, i, v) }
        }));
        row.querySelectorAll('input.hxg').forEach(inp => inp.oninput = () => { inp.size = Math.max(6, inp.value.length + 1); inp.classList.remove('ok', 'bad'); const v = (val(e, i) || []).slice(); v[+inp.dataset.g] = inp.value; set(e, i, v) });
        const t = row.querySelector('input.hxt'); if (t) t.oninput = () => { t.classList.remove('ok', 'bad'); set(e, i, t.value) };
        const s = row.querySelector('select.hxs'), mb = row.querySelector('.hxm');
        const usedM = () => { if (!mb) return; const u = new Set(e.items.map((it2, k) => k !== i ? (it2.ex ? it2.a : val(e, k)) : null).filter(x => x != null)); mb.querySelectorAll('button').forEach(b => b.classList.toggle('used', u.has(+b.dataset.j))) };
        if (s) s.onchange = () => { s.classList.remove('ok', 'bad'); set(e, i, s.value === '' ? null : +s.value); mb && mb.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.j === s.value)) };
        if (mb) { mb.querySelectorAll('button').forEach(b => b.onclick = () => { mb.querySelectorAll('button').forEach(x => x.classList.remove('on', 'ok', 'bad')); b.classList.add('on'); s.value = b.dataset.j; s.classList.remove('ok', 'bad'); row.classList.remove('emp'); set(e, i, +b.dataset.j) }); row.addEventListener('pointerenter', usedM); usedM(); row._usedM = usedM }
        const w = row.querySelector('textarea.hxw'); if (w) { const wc = () => { const n = (w.value.trim().match(/\S+/g) || []).length; row.querySelector('[data-wc]').textContent = n + ' ' + T('words', 'soʻz') + (it.min ? ` / ${it.min}` : '') }; w.oninput = () => { wc(); set(e, i, w.value) }; wc() }
      });
    });
    // pictures: a part of the book page
    if (o.img) host.querySelectorAll('canvas[data-pic]').forEach(cv => { const [x, y, w, hh] = cv.dataset.pic.split(',').map(Number); o.img.then(im => { cv.width = Math.round(im.naturalWidth * w); cv.height = Math.round(im.naturalHeight * hh); cv.getContext('2d').drawImage(im, im.naturalWidth * x, im.naturalHeight * y, cv.width, cv.height, 0, 0, cv.width, cv.height); cv.style.width = Math.min(100, w * 160) + '%' }).catch(() => cv.remove()) });

    /* one item: marks it and returns {s, n, empty} */
    function itemCheck(e, i, show) {
      const r = { s: 0, n: 0, empty: 0 }, el = host.querySelector(`.hxe[data-e="${CSS.escape(e.id)}"]`);
      if (e.t === 'seq') {
        const box = el.querySelector('.hxsq'); box.classList.remove('emp'); box.querySelectorAll('.ok,.bad').forEach(x => x.classList.remove('ok', 'bad'));
        e.items.forEach((it, k) => { if (it.ex) return; r.n++; const v = val(e, k); if (!v) { r.empty++; box.classList.add('emp'); return } if (v === it.a) r.s++; if (show) box.querySelector(`.sqo li[data-i="${k}"]`)?.classList.add(v === it.a ? 'ok' : 'bad') });
        return r;
      }
      const it = e.items[i]; if (it.ex) return r;
      const row = el.querySelector(`.hxi[data-i="${i}"]`), v = val(e, i);
      row.classList.remove('emp'); row.querySelectorAll('.ok,.bad').forEach(x => x.classList.remove('ok', 'bad'));
      if (e.t === 'write') { const wn = (String(v || '').trim().match(/\S+/g) || []).length; if (wn < (it.min || 5)) { r.empty++; row.classList.add('emp') } return r }
      if (e.t === 'pick') { it.a.forEach((a, k) => { r.n++; const c = (v || [])[k]; const sp = row.querySelector(`.hxp[data-g="${k}"]`); if (c == null) { r.empty++; row.classList.add('emp'); return } if (c === a) r.s++; if (show) sp.querySelector('.on')?.classList.add(c === a ? 'ok' : 'bad') }); return r }
      if (e.t === 'gap') { it.a.forEach((a, k) => { r.n++; const c = (v || [])[k], inp = row.querySelector(`input[data-g="${k}"]`); if (!c || !String(c).trim()) { r.empty++; row.classList.add('emp'); return } const ok = same(c, a); if (ok) r.s++; if (show) inp.classList.add(ok ? 'ok' : 'bad') }); return r }
      r.n++;
      const inp = row.querySelector('input.hxt,select.hxs') || row.querySelector('.hxp .on');
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) { r.empty++; row.classList.add('emp'); return r }
      const ok = e.t === 'text' ? same(v, it.a) : v === it.a; if (ok) r.s++;
      if (show && inp) inp.classList.add(ok ? 'ok' : 'bad');
      if (show && e.t === 'match') row.querySelector('.hxm .on')?.classList.add(ok ? 'ok' : 'bad');
      return r;
    }
    function check(show) {
      let s = 0, n = 0, empty = 0;
      host.querySelectorAll('.key').forEach(x => x.remove());
      for (const e of page.ex) (e.t === 'seq' ? [-1] : e.items.map((_, i) => i)).forEach(i => { const r = itemCheck(e, i, show); s += r.s; n += r.n; empty += r.empty });
      return { s, n, empty, ok: !empty && n > 0 && s >= Math.ceil(n * PASS) };
    }

    /* phone: one question per screen, a bar at the bottom (exercise / question, Back, Check / Next) */
    let goStep = null, steps = [], endHTML = null, redraw = null;
    if (o.step && !ro) {
      const hx = host.firstElementChild; hx.classList.add('step'); document.body.classList.add('hxstep');
      for (const e of page.ex) { if (e.t === 'seq') { if (e.items.some(it => !it.ex)) steps.push({ e, i: -1 }); continue } e.items.forEach((it, i) => { if (!it.ex) steps.push({ e, i }) }) }
      const bar = document.createElement('div'); bar.className = 'hxbar'; document.body.appendChild(bar);
      let cur = 0, checked = false; endHTML = null;
      const exN = page.ex.filter(e => e.items.some(it => !it.ex));
      const draw = () => {
        const { e, i } = steps[cur], ei = exN.indexOf(e), its = e.t === 'seq' ? [1] : e.items.filter(it => !it.ex), qi = e.t === 'seq' ? 1 : e.items.slice(0, i + 1).filter(it => !it.ex).length;
        hx.querySelectorAll('.hxe').forEach(x => x.classList.toggle('cur', x.dataset.e === e.id));
        hx.querySelectorAll('.hxi').forEach(x => x.classList.toggle('cur', x.closest('.hxe').dataset.e === e.id && +x.dataset.i === i));
        const last = cur === steps.length - 1;
        bar.innerHTML = `<div class="pg"><i style="width:${Math.round((cur + 1) / steps.length * 100)}%"></i></div>
          <div class="ln">${o.back ? `<button type="button" class="sm hxx" data-go="${esc2(o.back[0])}" data-id="${esc2(o.back[1])}">← ${T('Tasks', 'Vazifalar')}</button>` : ''}<span style="flex:1">${T('Exercise', 'Mashq')} <b>${esc2(e.id)}</b> (${ei + 1}/${exN.length}) · ${T('question', 'savol')} <b>${qi}/${its.length}</b></span><span class="note" data-m></span></div>
          <div class="bt"><button type="button" data-b ${cur ? '' : 'disabled'}>◀</button><button type="button" class="pri" data-c>${T('Check', 'Tekshirish')}</button><button type="button" data-n>${last ? T('Finish', 'Yakunlash') : '▶'}</button></div>`;
        if (endHTML) { bar.querySelector('.bt').innerHTML = endHTML; return }
        bar.querySelector('[data-b]').onclick = () => goStep(cur - 1);
        bar.querySelector('[data-n]').onclick = () => last ? (o.onEnd && o.onEnd()) : goStep(cur + 1);
        bar.querySelector('[data-c]').onclick = () => {
          const r = itemCheck(e, i, true), m = bar.querySelector('[data-m]');
          if (r.empty) { m.textContent = T('Answer first.', 'Avval javob bering.'); m.style.color = '#e08a00'; return }
          if (r.s < r.n) { m.textContent = '❌ ' + T('Wrong — try again.', 'Notoʻgʻri — qayta urinib koʻring.'); m.style.color = '#e11d48'; return }
          m.textContent = '✅ ' + T('Right!', 'Toʻgʻri!'); m.style.color = 'var(--a2)';
          setTimeout(() => { if (steps[cur] && steps[cur].e === e && steps[cur].i === i) last ? (o.onEnd && o.onEnd()) : goStep(cur + 1) }, 650);
        };
        hx.querySelector('.hxi.cur')?._usedM?.();
        show();
      };
      /* top of the page (back button + title) when the question fits, else scroll the question just under the header */
      const show = () => {
        const hd = document.querySelector('header'), top = hd && getComputedStyle(hd).position !== 'static' ? hd.getBoundingClientRect().bottom : 0;
        const q = hx.querySelector('.hxi.cur') || hx.querySelector('.hxe.cur'); if (!q) return;
        scrollTo(0, 0); const r = q.getBoundingClientRect(), room = innerHeight - bar.offsetHeight - 12;
        if (r.bottom > room) scrollTo(0, Math.max(0, scrollY + Math.min(r.top - top - 10, r.bottom - room)));
      };
      /* phone keyboard open: make the bar small and keep the focused box above it */
      let H0 = innerHeight; const kb = () => { H0 = Math.max(H0, innerHeight); const vh = window.visualViewport ? visualViewport.height : innerHeight; document.body.classList.toggle('hxkb', vh < H0 * .75) };
      window.visualViewport ? visualViewport.addEventListener('resize', kb) : addEventListener('resize', kb);
      hx.addEventListener('focusin', ev => { if (ev.target.matches('input,textarea')) setTimeout(() => { kb(); const r = ev.target.getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight, lim = vh - bar.offsetHeight - 10; if (r.bottom > lim) scrollBy(0, r.bottom - lim); }, 350) });
      goStep = k => { if (k < 0 || k >= steps.length) return; cur = k; draw() }; redraw = () => draw();
      // swipe left / right
      let x0 = null; hx.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX }, { passive: true });
      hx.addEventListener('touchend', ev => { if (x0 == null) return; const dx = ev.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70 && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) goStep(cur + (dx < 0 ? 1 : -1)) }, { passive: true });
      // start at the first unanswered question
      const first = steps.findIndex(({ e, i }) => { if (i < 0) return e.items.some((it, k) => !it.ex && !val(e, k)); const v = val(e, i); return v == null || v === '' || (Array.isArray(v) && v.some(x => x == null || x === '')) || (Array.isArray(v) && !v.length) });
      goStep(first < 0 ? 0 : first);
      window.__hxCleanup = () => { bar.remove(); document.body.classList.remove('hxstep', 'hxkb'); window.visualViewport ? visualViewport.removeEventListener('resize', kb) : removeEventListener('resize', kb); window.__hxCleanup = null };
    }
    /* after a failed page check: jump to the first empty or wrong question */
    const focusProblem = () => {
      if (goStep) { const k = steps.findIndex(({ e, i }) => { const r = itemCheck(e, i, true); return r.empty || r.s < r.n }); if (k >= 0) goStep(k); return }
      host.querySelector('.emp,.bad')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    /* page done: the bar shows one button (e.g. "Continue: next task") instead of ◀ Check ▶ */
    const setEnd = html => { endHTML = html; redraw && redraw() };
    return { check, answers: () => A, focusProblem, step: !!goStep, setEnd };
  }
  window.HWX = { render, PASS, norm, same };
})();
