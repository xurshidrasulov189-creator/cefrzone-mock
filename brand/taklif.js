/* "Invite friends, get Premium" (2026-12-27, tools/taklif_1227.sql, student bot /taklif). The bot counts and gives the gifts; here only:
   1. a friend's link (t.me/<bot>?startapp=d_<code>) opens the mini app right on the sign-up page, with the friend's name on top. {tgref} tells the
      bot function who invited: it reads only the start_param that Telegram signed. After sign-up one question: may the bot write (it asks for the last step).
   2. a card on the home page of a student who has done something: "my link" opens the bot (?start=taklif). Only while the promotion is on (ref_site). */
(function () {
  const G = (k, d) => { try { const v = localStorage.getItem('mls_' + k); return v === null ? d : JSON.parse(v) } catch (e) { return d } };
  const S = (k, v) => { try { localStorage.setItem('mls_' + k, JSON.stringify(v)) } catch (e) { } };
  const I = (n, c) => window.LI ? LI(n, c) : '';
  const q$ = s => document.querySelector(s), cv = () => { try { return window.__curView ? __curView() : '' } catch (e) { return '' } };
  const me = () => { try { return ME() } catch (e) { return null } };
  const ev = n => { if (window.prepEv) try { prepEv(n) } catch (e) { } };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- 1. came by a friend's link ---------- */
  let th = location.hash; try { th += '&' + (sessionStorage.getItem('mls_tgh') || '') } catch (e) { }
  const isRef = /tgWebAppStartParam=d_[a-f0-9]{10}(&|$)/.test(th);
  let by = '';
  const init = () => { try { return Telegram.WebApp.initData || '' } catch (e) { return '' } };
  function strip() {
    const F = q$('#phF'); if (!F || !by || q$('#tkBy') || me()) return;
    const d = document.createElement('div'); d.id = 'tkBy'; d.className = 'tkby'; d.setAttribute('role', 'status');
    d.innerHTML = `${I('users')}<span><b></b><small>${T('Sign up with one tap and do your first practice, it is free.', 'Bir tugma bilan roʻyxatdan oʻting va birinchi mashqni ishlang, bepul.')}</small></span>`;
    d.querySelector('b').textContent = T(`${by} invited you`, `${by} sizni taklif qildi`);
    F.before(d);
  }
  async function came() {
    let ss; try { ss = sessionStorage; if (ss.getItem('mls_tkl')) return; ss.setItem('mls_tkl', '1') } catch (e) { return }
    if (me()) return;
    const v0 = cv(), t0 = Date.now(); while (!init() && Date.now() - t0 < 8000) await wait(150);
    if (!init() || !window.gwFnPost) return;
    const r = await gwFnPost({ tgref: init() }).catch(() => null);
    if (!r || r.st !== 'wait' || me()) return;   /* off, an old student (logs in by itself) or the own link: the usual first page */
    by = String(r.by || '').slice(0, 24); ev('ref_in');
    if (cv() === v0 || cv() === 'home') { S('authMode', 'up'); go('account') }
    strip();
  }
  if (isRef) {
    const o = window.rdLogin; if (typeof o === 'function') window.rdLogin = function () { const r = o.apply(this, arguments); try { strip() } catch (e) { } return r };
    const d = window.stDone; if (typeof d === 'function') window.stDone = function (r, pw, isNew) {
      if (isNew && by) { ev('ref_new'); setTimeout(() => { try { if (window.prepTgMini && prepTgMini() && !prepTgWrites()) Telegram.WebApp.requestWriteAccess() } catch (e) { } }, 1200) }
      const n = q$('#tkBy'); if (n) n.remove();
      return d.apply(this, arguments);
    };
    if (document.readyState === 'complete') came(); else window.addEventListener('load', () => came().catch(() => { }));
  }

  /* ---------- 2. the card on the home page ---------- */
  let C = null, cAt = 0;
  async function card() {
    const m = me(); if (!m || cv() !== 'home' || Date.now() - G('tkx', 0) < 7 * 864e5) return;
    if (!(window.uxInfo && uxInfo().tried)) return;   /* a new student first practises */
    if (!C || Date.now() - cAt > 6e5) { try { C = await rpc('ref_site', {}) } catch (e) { C = null } cAt = Date.now() }
    const slot = q$('#pdEnd'); if (!C || !C.on || !C.bot || !slot || cv() !== 'home' || q$('#tkCard')) return;
    const url = 'https://t.me/' + encodeURIComponent(C.bot) + '?start=taklif', gift = d => d >= 28 ? T('1 month', '1 oylik') : T(`${+d} days`, `${+d} kunlik`);
    const c = document.createElement('div'); c.className = 'card tkc'; c.id = 'tkCard';
    c.innerHTML = `<button type="button" class="tkx" aria-label="${T('Close', 'Yopish')}">${I('x')}</button><span class="tki">${I('users')}</span>
      <div><b>${T('Invite friends, get Premium', 'Doʻst taklif qiling, Premium oling')}</b><p>${T(`${+C.g1n} friends: ${gift(C.g1d)} of Premium. ${+C.g2n} friends: ${gift(C.g2d)}. The bot gives you your own link and counts.`, `${+C.g1n} ta doʻst: ${gift(C.g1d)} Premium. ${+C.g2n} ta doʻst: ${gift(C.g2d)}. Bot sizga alohida link beradi va hisoblab boradi.`)}</p></div>
      <a class="btn" href="${url}" target="_blank" rel="noopener">${T('Get my link', 'Linkimni olish')}</a>`;
    slot.before(c); ev('ref_card');
    c.querySelector('.tkx').onclick = () => { S('tkx', Date.now()); c.remove() };
    c.querySelector('a').onclick = e => { ev('ref_go'); const W = window.Telegram && Telegram.WebApp; if (W && W.initData && W.openTelegramLink) { e.preventDefault(); W.openTelegramLink(url) } };
  }
  const oE = window.prepExtra;
  window.prepExtra = function (w) { if (oE) oE.apply(this, arguments); if (w === 'dashboard') setTimeout(() => card().catch(() => { }), 900) };

  const st = document.createElement('style');
  st.textContent = `.tkby{display:flex;gap:12px;align-items:center;max-width:480px;margin:14px auto -8px;padding:12px 16px;border-radius:16px;background:var(--mint-s,#e2f8ee);color:var(--ink)}.tkby svg{width:24px;height:24px;flex:none}.tkby b{display:block;font-size:16px;overflow-wrap:anywhere}.tkby small{font-size:14px;color:var(--mut);line-height:1.4}
.tkc{position:relative;display:grid;grid-template-columns:auto 1fr auto;gap:8px 14px;align-items:center;padding:16px 62px 16px 18px;margin:16px 0}.tkc b{font-size:16px;line-height:1.3}.tkc p{margin:3px 0 0;font-size:14px;line-height:1.45;color:var(--mut)}
.tki{display:grid;place-items:center;width:44px;height:44px;border-radius:13px;background:var(--mint-s,#e2f8ee);color:var(--ink)}.tki svg{width:22px;height:22px}.tkc .btn{min-height:44px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
.tkx{position:absolute;top:4px;right:4px;width:44px;height:44px;padding:0;border:0;background:none;color:var(--mut);display:grid;place-items:center;box-shadow:none}.tkx svg{width:18px;height:18px}
@media(max-width:640px){.tkc{grid-template-columns:auto 1fr;padding-right:18px}.tkc>div{padding-right:28px}.tkc .btn{grid-column:1/-1;box-sizing:border-box;width:100%}}
html[data-pt=dark] .tkby,html[data-pt=dark] .tki{background:color-mix(in srgb,var(--mint,#36d399) 16%,transparent)}`;
  document.head.appendChild(st);
})();
