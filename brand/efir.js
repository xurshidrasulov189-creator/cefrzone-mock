/* CEFRprep: a strip under the header that reminds everybody (guests too) about a live lesson in the Telegram channel (2027-01-01).
   It shows a countdown, then "live now", and goes away by itself at `to`. Next lesson: change E below, bump ?v= in index.html,
   and add a news item with act:'efir', bell:1, from / to in news/news.json.
   Only on the pages in OK: never in a test, in sign-up or on the payment page. ✕ hides it until the lesson starts; the second ✕ hides it for good. */
(function () {
  if ((window.SITE || 'prep') !== 'prep') return;
  const E = { id: 'wt2_0101', from: '2027-01-01T00:00:00+05:00', at: '2027-01-01T20:30:00+05:00', to: '2027-01-01T22:00:00+05:00',
    t: '<span class="efrd">How to get </span>C1 in Writing Task 2', en: 'Xurshidbek Rasulov (CEFR 71) marks 3 essays live in our Telegram channel.', uz: 'Xurshidbek Rasulov (CEFR 71) Telegram kanalimizda 3 ta inshoni jonli tekshiradi.' };
  const URL_ = 'https://t.me/+pITbZC_aIQ0zOTQy';
  const OK = /^(home|reading|listening|writing|learn|tests|hub|news|articles|grammar|words|mistakes|score|today|plan|month|leaders|yutuqlar|weekly|help|sanalar|friends|course|hw)$/;
  const FROM = Date.parse(E.from), AT = Date.parse(E.at), TO = Date.parse(E.to);
  const now = () => { try { return pmNow() } catch (e) { return Date.now() } };
  if (now() >= TO) return;
  const ev = n => { try { if (window.prepEv) prepEv(n) } catch (e) { } };
  const t = (en, uz) => window.T ? T(en, uz) : uz;
  const KEY = 'mls_efir_' + E.id, hid = () => { try { return localStorage.getItem(KEY) || '' } catch (e) { return '' } };
  function open() {
    ev('efir_open'); const W = window.Telegram && Telegram.WebApp;
    if (W && W.initData && W.openTelegramLink) try { W.openTelegramLink(URL_); return } catch (e) { }
    window.open(URL_, '_blank', 'noopener');
  }
  const st = document.createElement('style');
  st.textContent = `
.efr{box-sizing:border-box;width:100%;flex:none;background:#0f2a4a;color:#fff;border-bottom:1px solid rgba(255,255,255,.1)}.efr[hidden]{display:none!important}
.efr>div{max-width:1360px;margin:0 auto;padding:10px max(4vw,16px);display:flex;align-items:center;gap:14px}
.efrt{flex:1;min-width:0;line-height:1.35}.efrt small{display:block;font-size:13px;color:rgba(255,255,255,.8)}.efrt b{display:block;font-size:15.5px;color:#fff}
.efrt .efrk{display:flex;align-items:center;gap:7px;font-weight:700;color:#fff}.efrk i{width:8px;height:8px;border-radius:50%;background:#ff5a52;flex:none}
.efr.on .efrk i{animation:efrp 1.4s ease-in-out infinite}@keyframes efrp{50%{opacity:.25}}
.efr button{flex:none;min-height:42px!important;border:0!important;font:inherit;cursor:pointer;box-shadow:none!important}
.efr .efrgo{background:#fff!important;color:#0f2a4a!important;font-weight:800;font-size:14.5px;border-radius:12px!important;padding:0 16px!important}
.efr .efrx{width:42px;padding:0!important;background:transparent!important;color:rgba(255,255,255,.8)!important;display:grid;place-items:center;margin-right:-10px}.efr .efrx svg{width:18px;height:18px}
@media(max-width:640px){.efr>div{padding:10px 12px;gap:8px}.efrd{display:none!important}.efrt b{font-size:14.5px}.efr .efrgo{padding:0 12px!important}.efr .efrx{width:40px;margin-right:-8px}}
@media(prefers-reduced-motion:reduce){.efr.on .efrk i{animation:none}}`;
  document.head.appendChild(st);
  const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
    return t(`starts in ${h ? h + ' h ' : ''}${r || !h ? r + ' min' : ''}`.trim(), `${h ? h + ' soat ' : ''}${r || !h ? r + ' daqiqa' : ''}`.trim() + ' qoldi') };
  let bar = null, sig = '', seen = 0;
  function draw() {
    const n = now(), on = n >= AT, c = document.body.classList, h = hid();
    let v = 'home'; try { v = __curView() } catch (e) { }
    const show = n >= FROM && n < TO && OK.test(v) && !c.contains('inexam') && !c.contains('rdx-on') && !document.querySelector('.rx') && h !== 'live' && !(h && !on);
    if (!show) { if (bar) bar.hidden = true; return }
    if (!bar) {
      const H = document.querySelector('header'); if (!H) return;
      bar = document.createElement('aside'); bar.className = 'efr'; H.insertAdjacentElement('afterend', bar);
      bar.addEventListener('click', e => { if (e.target.closest('.efrx')) { try { localStorage.setItem(KEY, now() >= AT ? 'live' : 'pre') } catch (x) { } ev('efir_x'); bar.hidden = true } else if (e.target.closest('.efrgo')) open() });
    }
    bar.hidden = false; if (!seen) { seen = 1; ev('efir_show') }
    const k = on ? t('Live now', 'Hozir jonli efirda') : t('Live today at 20:30', 'Jonli dars bugun 20:30 da') + `<span class="efrd">· ${left(AT - n)}</span>`, s = k + t('e', 'u');
    if (s === sig) return; sig = s; bar.classList.toggle('on', on); bar.setAttribute('aria-label', t('Live lesson', 'Jonli dars'));
    bar.innerHTML = `<div><div class="efrt"><small class="efrk"><i></i>${k}</small><b lang="en">${E.t}</b><small class="efrd">${t(E.en, E.uz)}</small></div>
      <button type="button" class="efrgo">${on ? t('Watch', 'Efirga kirish') : t('Open channel', 'Kanalga kirish')}</button><button type="button" class="efrx" aria-label="${t('Close', 'Yopish')}">${window.LI ? LI('x') : '✕'}</button></div>`;
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-nact="efir"]')) open() });
  const boot = () => {
    draw(); if (window.onRoute) onRoute(() => draw(), true);
    let mt = 0; const a = document.getElementById('app'); /* a test opened or closed without a page change */
    if (a) new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(draw, 150) }).observe(a, { childList: true });
    const tm = setInterval(() => { draw(); if (now() >= TO) clearInterval(tm) }, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) draw() });
  };
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
