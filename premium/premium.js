/* CEFR ZONE — Premium tier: Free vs Premium page, Speaking topic limits, personal 1-month plan (questionnaire + daily tasks),
   plan-bot Telegram link. Loaded after reading/reading.js; uses its RD/rdState for the Premium flag and the main script's
   helpers (exported to window) at call time. */
var PM = { cfg: null, goal: undefined, gsid: null };
const PM_SK = {
  speaking: ['🎙', 'Speaking'], reading: ['📖', 'Reading'], listening: ['🎧', 'Listening'], writing: ['✍️', 'Writing'],
  grammar: ['📐', 'Grammar'], vocabulary: ['🔤', 'Vocabulary'], mock: ['⭐', 'Mock'], review: ['🔁', 'Takrorlash'],
};
const pmFreeN = () => +(PM.cfg?.free_topics ?? 5);
const pmFreePhr = () => +(PM.cfg?.free_phrases ?? 0);
const pmIsPrem = () => !!(typeof RD !== 'undefined' && RD.me && RD.me.premium);
async function pmState(force) {
  const t = [];
  if (typeof rdState === 'function') t.push(rdState(force).catch(() => { }));
  if ((!PM.cfg || force) && cloudOn()) t.push(rpc('prem_cfg', {}).then(c => { PM.cfg = c || {} }).catch(() => { PM.cfg = PM.cfg || { free_topics: 5 } }));
  await Promise.all(t);
  return pmIsPrem();
}
/* index of a topic in the bank: the first N topics are free */
const pmTopicLocked = (B, id) => { const i = (B?.topics || []).findIndex(t => t.id === id); return i >= pmFreeN() && !pmIsPrem() };

/* Premium plans: [{m: months, price}] or [{d: days, price}] (e.g. 15 days). Discount is against paying the 30-day price for the same time. */
const pmD = p => +(p && (p.d || p.m * 30)) || 0;
const pmSom = n => String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' soʻm';
/* never show "0 soʻm": last plans seen from the server, else the standard prices */
const PM_DEF_PLANS = [{ d: 15, price: 20000 }, { m: 1, price: 49000 }, { m: 3, price: 129000 }];
function pmPlans() {
  const ok = L => (L || []).filter(p => p && pmD(p) > 0 && p.price > 0).sort((a, b) => pmD(a) - pmD(b));
  let P = ok(PM.cfg?.plans);
  if (P.length) { try { localStorage.setItem('mls_pmplans', JSON.stringify(P)) } catch (e) { } return P }
  try { P = ok(JSON.parse(localStorage.getItem('mls_pmplans') || '[]')) } catch (e) { P = [] }
  if (P.length) return P;
  const one = typeof RD !== 'undefined' && RD.cfg?.price;
  return one > 0 ? [{ m: 1, price: one }] : PM_DEF_PLANS;
}
function pmDisc(p, P) { const b = (P || pmPlans()).find(x => pmD(x) === 30); if (!b || pmD(p) <= 30) return 0; return Math.max(0, Math.round((1 - p.price / (b.price * pmD(p) / 30)) * 100)) }
const pmMon = m => m === 1 ? T('1 month', '1 oy') : T(m + ' months', m + ' oy');
const pmPer = p => pmD(p) === 30 ? pmSom(p.price) + ' / ' + T('month', 'oy') : pmSom(p.price) + ' / ' + pmLen(p);
const pmLen = p => { const d = pmD(p); return d % 30 ? T(d + ' days', d + ' kun') : pmMon(d / 30) };
function pmSel() { const P = pmPlans(), d = +store.get('pmPlanD', 0) || +store.get('pmPlan', 0) * 30; return P.find(p => pmD(p) === d) || P.find(p => pmD(p) === 90) || P[P.length - 1] }
function pmPlansHTML(sel) { const P = pmPlans(), best = P.reduce((a, p) => pmDisc(p, P) > pmDisc(a, P) ? p : a, P[0]);
  return `<div class="pmplans">${P.map(p => { const d = pmDisc(p, P); return `<button type="button" class="pmpl ${pmD(p) === pmD(sel) ? 'on' : ''}" data-pm="${pmD(p)}"><span class="rd"></span><span class="pn">${pmLen(p)}${d ? `<span class="pmdisc">−${d}%</span>` : ''}${p === best && d ? `<span class="pmbest">${T('best value', 'eng foydali')}</span>` : ''}<small>${pmD(p) > 30 ? T(`${pmSom(Math.round(p.price / (pmD(p) / 30) / 1000) * 1000)} a month`, `oyiga ${pmSom(Math.round(p.price / (pmD(p) / 30) / 1000) * 1000)}`) + (d ? ` · ${T('you save', 'tejaysiz')} ${pmSom(Math.round(P.find(x => pmD(x) === 30).price * pmD(p) / 30 - p.price))}` : '') : pmD(p) < 30 ? T('Try Premium at a low price', 'Premiumni arzon narxda sinab koʻring') : pmD(p) + ' ' + T('days', 'kun')}</small></span><span class="pp">${pmSom(p.price)}</span></button>` }).join('')}</div>` }
function pmBindPlans(root, onPick) { root.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { store.set('pmPlanD', +b.dataset.pm); root.querySelectorAll('[data-pm]').forEach(x => x.classList.toggle('on', x === b)); onPick && onPick(pmSel()) }) }

(function () {
  const s = document.createElement('style');
  s.textContent = `
.prembtn{background:linear-gradient(135deg,#ffe94d,#f6c400)!important;color:#340040!important;border-color:#e8b800!important;font-weight:800!important}
.pmlock{position:absolute;top:10px;right:10px;font-size:12px;font-weight:800;background:var(--plum);color:#fff;border-radius:99px;padding:3px 9px}
.tcard{position:relative}.tcard.lk{opacity:1}.tcard.lk .ti{filter:grayscale(.6)}
.pmt{border-radius:22px;padding:22px;border:2px solid var(--line);background:#fff}.pmt.pp{border-color:var(--plum);background:linear-gradient(180deg,#fbf6ff,#fff);box-shadow:0 14px 40px -18px rgba(52,0,64,.45)}
.pmt h2{margin:0;display:flex;align-items:center;gap:10px}.pmt .pr{font-size:26px;font-weight:800;margin:6px 0 2px}.pmt .pr small{font-size:15px;font-weight:600;color:var(--mut)}
.pmt table{width:100%;border-collapse:collapse;margin-top:12px}.pmt td{padding:9px 4px;border-top:1px solid var(--line);font-size:15px;vertical-align:top}.pmt td:last-child{text-align:right;font-weight:700;white-space:nowrap;padding-left:10px}
.pmt td.no{color:#b3a6ba}.pmt td.ok{color:#0b7a4f}.pmt tr.off td:first-child{color:#9b8fa3}
.pmq{max-width:760px;margin:0 auto}.pmq .qb{margin-top:14px}.pmq h3{margin:0 0 4px;font-size:19px}.pmq .note{margin:0 0 10px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips button{border-radius:99px;padding:9px 16px;font-weight:700;min-height:0}.chips button.on{background:var(--plum);color:#fff;border-color:var(--plum)}
.pmday{display:flex;flex-direction:column;gap:8px;margin-top:10px}.pmtk{display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:#fff}
.pmtk.ok{background:#f0fbf5;border-color:#bfe8d2}.pmtk.ok .tt{text-decoration:line-through;color:#6c8f7c}
.pmtk .cb{width:30px;height:30px;min-height:0;padding:0;border-radius:9px;font-size:16px;flex:none}.pmtk .tt{flex:1;font-size:16px}.pmtk .tm{font-size:13px;color:var(--mut);white-space:nowrap}
.pmbar{height:10px;border-radius:99px;background:#efe6f3;overflow:hidden}.pmbar i{display:block;height:100%;background:linear-gradient(90deg,var(--plum),#8a3aa0);border-radius:99px}
.pmmonth{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:14px}.pmmonth .card{margin:0;padding:14px}.pmmonth .card.cur{border:2px solid var(--plum)}.pmmonth .card.past{opacity:.7}
.pmmonth ul{margin:6px 0 0;padding-left:18px;font-size:14px}.pmmonth li.ok{color:#0b7a4f;text-decoration:line-through}
.pmjump{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px;padding:10px 14px;border-radius:14px;border:1px solid var(--amb,#FFB547);background:var(--amb-s,#fff6e6);color:var(--ink);font-weight:600;min-height:44px;text-align:left}.pmjump b{font-size:17px}.pmjump .pjt{flex:1 1 200px}.pmjump .pjt b,.pmjump .pjt i{white-space:nowrap;font-style:normal}.pmjump .pjg{margin-left:auto;color:var(--amb-d,#b37400);font-weight:800}
.pmplans{display:flex;flex-direction:column;gap:8px;margin-top:10px}.pmpl{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:2px solid var(--line);border-radius:14px;padding:10px 14px;background:#fff;min-height:0;font-weight:600}
.pmpl.on{border-color:var(--plum);background:#fbf6ff;box-shadow:0 0 0 3px rgba(52,0,64,.08)}.pmpl .rd{width:18px;height:18px;border-radius:50%;border:2px solid var(--plum);flex:none;display:grid;place-items:center}.pmpl.on .rd:after{content:'';width:9px;height:9px;border-radius:50%;background:var(--plum)}
.pmpl .pn{flex:1}.pmpl .pn small{display:block;color:var(--mut);font-weight:500;font-size:13px}.pmpl .pp{font-size:18px;font-weight:800;white-space:nowrap}.pmdisc{background:#e8fff1;color:#0b7a4f;border-radius:99px;padding:2px 8px;font-size:12px;font-weight:800;margin-left:6px}.pmbest{background:var(--acc);color:var(--acc-ink);border-radius:99px;padding:2px 8px;font-size:11px;font-weight:800;margin-left:6px}
.pmfin{display:flex;gap:12px;align-items:center;background:#effcf5;border:2px solid #9be0bb;border-radius:16px;padding:12px 16px;margin-top:12px;font-size:28px}.pmfin b{display:block;font-size:19px;color:#0b7a4f}.pmfin span{font-size:15px;color:#3d6b52}
.pmm h1{font-size:24px;margin:0 0 2px}.pmm>.note{margin:0 0 4px;font-size:14px}.pmm>.card{margin-top:10px!important;padding:12px!important}
.pmm .pmt{padding:14px;border-radius:18px;margin-top:12px}.pmm .pmt .pr{font-size:22px;margin:0}.pmm .pmplans{gap:6px;margin-top:8px}.pmm .pmpl{padding:8px 10px}.pmm .pmpl .pp{font-size:16px}.pmm .pmpl .pn small{font-size:12px}
.pmx{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;line-height:1.3;background:#fff;border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.pmx th{position:sticky;top:0;background:#fbf6ff;font-size:12.5px;padding:8px 4px;text-align:center;border-bottom:2px solid var(--line);z-index:1}.pmx th small{display:block;font-weight:600;color:var(--mut);font-size:11px}.pmx th.pp{color:var(--plum)}
.pmx td{padding:7px 6px;border-top:1px solid var(--line);vertical-align:top}.pmx td:nth-child(n+2){text-align:center;font-weight:700;font-size:12px;width:24%}.pmx td:nth-child(3){background:#fbf6ff}
.pmx td.ok{color:#0b7a4f}.pmx td.no{color:#b3a6ba}
.pmhero{display:flex;gap:14px;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,#340040,#5d1a70);color:#fff;border-radius:22px;padding:18px 22px;margin-top:14px}.pmhero b{font-size:19px}.pmhero .note{color:#e9d8f0;margin:2px 0 0}
.pmw{max-width:1040px;margin:0 auto}.pmhd h1{margin:0 0 2px}.pmhd .note{margin:0;font-size:17px}
.pmok{margin-top:14px!important;text-align:center;border:2px solid var(--acc)!important}
.pmgrid{display:grid;grid-template-columns:330px 1fr;grid-template-areas:"tour ben" "tour mine" "tour scl" "tour buy";grid-template-rows:auto auto auto 1fr;gap:16px 22px;margin-top:16px;align-items:start}
.pmtw{grid-area:tour;position:sticky;top:12px}.pmben{grid-area:ben}.pmmw{grid-area:mine}.pmbx{grid-area:buy;margin:0!important}.pmscale{grid-area:scl;margin:0!important}
.pmben{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pmb{display:flex;gap:12px;align-items:flex-start;background:var(--card,#fff);border:1px solid var(--line);border-radius:18px;padding:14px}
.pmb .ic,.pmmc .ic,.pmshi{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:14px;background:var(--mint-s,#fbf6ff);color:var(--mint-d,var(--plum));font-size:22px}
.pmb b{display:block;font-size:16.5px;line-height:1.25}.pmb small{display:block;color:var(--mut);font-size:14px;line-height:1.35;margin-top:3px}
.pmmine{margin:0!important;padding:16px!important}.pmmine h3{margin:0 0 10px;font-size:17px}
.pmmg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.pmmc{display:flex;align-items:center;gap:10px;border-radius:14px;background:var(--card2,#fbf6ff);border:1px solid var(--line);padding:8px 10px;font-size:13.5px;line-height:1.2}
.pmmc .ic{width:34px;height:34px;border-radius:10px;font-size:17px}.pmmc .tx{display:block;min-width:0}.pmmc .tx b{display:block;font-size:21px;font-weight:800;line-height:1.1}.pmmc .tx span{display:block}
.pmval{position:relative;background:var(--card,#fff);color:var(--ink);border:1px solid var(--line);border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:var(--sh-1);-webkit-mask:radial-gradient(circle 7px at 50% 100%,transparent 6.5px,#000 7px) 0 0/18px 100% repeat-x;mask:radial-gradient(circle 7px at 50% 100%,transparent 6.5px,#000 7px) 0 0/18px 100% repeat-x;padding-bottom:30px}
.pvhd h3{margin:8px 0 10px;font-size:19px;line-height:1.25;letter-spacing:-.01em}
.pvtag{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--amb-d);background:var(--amb-s);border-radius:99px;padding:4px 10px}
.pvl{list-style:none;margin:0;padding:0;border-top:2px dashed var(--line)}
.pvl li{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px dashed var(--line);font-size:14px;line-height:1.25}
.pvl .ic{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:9px;background:var(--mint-s,#effcf5);color:var(--mint-d,#0b7a4f);font-size:15px}
.pvl .t{flex:1;min-width:0;color:var(--mut)}.pvl b{font-size:16px;font-weight:800;white-space:nowrap}.pvl b small{font-size:11.5px;font-weight:700;color:var(--mut)}
.pmval.go .pvl li{animation:pvIn .45s var(--ease,ease-out) both;animation-delay:calc(var(--i)*60ms)}
@keyframes pvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.pvsum{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:12px 0 4px;border-bottom:2px dashed var(--line)}.pvsum span{font-weight:700;color:var(--mut)}.pvsum b{font-size:18px;font-weight:800}.pvsum .pvc{font-size:26px;color:var(--mint-d,#0b7a4f);font-variant-numeric:tabular-nums}
.pvpay{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:12px 0 2px}.pvpay span{font-weight:700;color:var(--mut)}.pvpay b{font-size:22px;font-weight:800}.pvpay b small{font-size:13px;color:var(--mut)}
.pvone{display:flex;gap:8px;align-items:center;margin:8px 0 0;padding:8px 12px;border-radius:12px;border:1.5px dashed var(--amb);color:var(--ink);font-size:14.5px;font-weight:600;transform:rotate(-1.2deg)}.pvone .li{flex:none;color:var(--amb-d);font-size:18px}.pvone b{color:var(--amb-d);font-size:18px;white-space:nowrap}
@media(prefers-reduced-motion:reduce){.pmval.go .pvl li{animation:none}}
.pmcalc{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:22px;margin-top:16px!important;padding:20px!important;border:2px solid var(--amb)!important;background:linear-gradient(160deg,var(--amb-s),var(--card,#fff) 55%)!important}
.pmcalc h2{margin:8px 0 6px;font-size:22px;line-height:1.2;letter-spacing:-.02em}.pcin label{display:block;font-size:13px;font-weight:700;color:var(--mut);margin:10px 0 5px}
.pcs{display:flex;gap:6px;flex-wrap:wrap}.pcs button{flex:1 1 0;min-width:58px;min-height:44px;padding:6px 8px;border-radius:12px;border:1.5px solid var(--line);background:var(--card,#fff);color:var(--ink);font-weight:700;font-size:14.5px;box-shadow:none}
html .pmcalc .pcs button.on{border-color:var(--amb-d)!important;background:var(--amb)!important;color:var(--amb-ink)!important;box-shadow:0 8px 18px -10px rgba(255,164,46,.9)}
.pcout{background:var(--card,#fff);border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px}
.pco1{display:flex;flex-direction:column;gap:2px}.pcpath{display:inline-flex;align-items:center;gap:6px;font-weight:800;color:var(--amb-d);font-size:15px}.pcpath small{font-weight:700;color:var(--mut)}
.pcbig{font-size:38px;font-weight:800;line-height:1.05;letter-spacing:-.03em}.pcbig span{font-variant-numeric:tabular-nums}.pcsub{color:var(--mut);font-size:14px}
.pcg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pcg span{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;border-radius:12px;background:var(--card2,#f7f9fb);border:1px solid var(--line)}
.pcg i{font-style:normal;color:var(--mint-d,#0b7a4f);font-size:17px;display:grid}.pcg b{font-size:19px;font-weight:800}.pcg small{font-size:11.5px;color:var(--mut);font-weight:600}
.pcfb,.pchave p{display:flex;gap:8px;align-items:flex-start;margin:0;font-size:14px;line-height:1.4}.pcfb .li{flex:none;margin-top:2px;color:var(--mint-d,#0b7a4f)}
.pchave{border-top:1px dashed var(--line);padding-top:10px}.pchl{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:700;color:var(--mut)}.pchl b{color:var(--ink);font-size:16px}
.pcbar{display:block;height:10px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0 8px}.pcbar i{display:block;height:100%;border-radius:99px;background:var(--amb-g);transition:width .6s var(--ease,ease-out)}
.pchave p .li{flex:none;margin-top:2px;color:var(--ok,#16a06a)}.pcnote{margin:0;font-size:12px;color:var(--mut)}
.pmpath{margin-top:16px!important;padding:18px 20px!important;overflow:hidden}.pphd{display:flex;align-items:center;gap:10px;margin-bottom:14px}.pphd h3{margin:0;font-size:18px}
.ppsm{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);border:1px solid var(--line);border-radius:99px;padding:2px 8px}
.ppl{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);gap:10px;position:relative}
.ppl:before,.ppl:after{content:'';position:absolute;left:22px;right:22px;top:21px;height:4px;border-radius:4px;background:var(--line)}
.ppl:after{background:var(--amb-g);transform-origin:left;transform:scaleX(0);transition:transform 1.8s var(--ease,ease-out)}.pmpath.go .ppl:after{transform:scaleX(1)}
.ppl li{position:relative;z-index:1;display:flex;flex-direction:column;gap:3px;opacity:.25;transform:translateY(8px);transition:opacity .4s,transform .4s;transition-delay:calc(var(--i)*300ms)}
.pmpath.go .ppl li{opacity:1;transform:none}
.ppd{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--card,#fff);border:3px solid var(--amb);color:var(--amb-d);font-size:20px;margin-bottom:4px}
.ppl li:last-child .ppd{background:var(--amb);color:var(--amb-ink)}
.ppk{font-size:12px;font-weight:800;color:var(--amb-d);text-transform:uppercase;letter-spacing:.04em}.ppl b{font-size:14px;line-height:1.25}.ppl small{font-size:12.5px;color:var(--mut);line-height:1.35}
.pmscale{padding:16px!important}.pmscale h3{display:flex;gap:8px;align-items:center;margin:0 0 6px;font-size:17px}.pmscale h3>.li{color:var(--amb-d);flex:none}
.psw{position:relative;height:270px;margin:0 4px}.psbeam{position:absolute;left:19%;right:19%;top:34px;height:6px;border-radius:6px;background:var(--ink);transition:transform 1s cubic-bezier(.34,1.4,.64,1)}
.psbeam i{position:absolute;left:50%;top:-9px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--amb);border:3px solid var(--ink)}
.psfoot{position:absolute;left:50%;top:40px;bottom:6px;width:6px;margin-left:-3px;background:var(--ink);border-radius:3px}.psfoot:after{content:'';position:absolute;bottom:-4px;left:-30px;width:66px;height:8px;border-radius:6px;background:var(--ink)}
.pspan{position:absolute;top:72px;width:38%;text-align:center;border-radius:0 0 22px 22px;padding:10px 8px 12px;border:2px solid var(--line);border-top:4px solid var(--ink);background:var(--card2,#f7f9fb);transition:transform 1s cubic-bezier(.34,1.4,.64,1)}
.pspan:before{content:'';position:absolute;left:50%;top:-42px;width:2px;height:38px;margin-left:-1px;background:var(--ink);opacity:.7}.pspan.l{left:0}.pspan.r{right:0;border-color:var(--amb);border-top-color:var(--ink);background:var(--amb-s)}
.pspan .psic{display:grid;place-items:center;width:34px;height:34px;margin:0 auto 4px;border-radius:10px;background:var(--card,#fff);color:var(--mut);font-size:17px}.pspan.r .psic{background:var(--amb);color:var(--amb-ink)}
.pspan b{display:block;font-size:17px}.pspan.r b{color:var(--amb-d)}.pspan ul{list-style:none;margin:4px 0 0;padding:0;font-size:12.5px;line-height:1.45;color:var(--mut)}.pspan.r ul{color:var(--ink);font-weight:600}
.pmscale.go .psbeam{transform:rotate(6deg)}.pmscale.go .pspan.l{transform:translateY(-15px)}.pmscale.go .pspan.r{transform:translateY(15px)}
.pmscale .pcn{margin:8px 0 0;font-size:14px;line-height:1.4;font-weight:600}
@media(max-width:760px){.pmcalc{grid-template-columns:1fr;gap:14px;padding:14px!important}.pmcalc h2{font-size:20px}.pcbig{font-size:32px}
.ppl{grid-template-columns:1fr;gap:14px;padding-left:0}.ppl:before,.ppl:after{left:21px;right:auto;top:22px;bottom:22px;width:4px;height:auto}.ppl:after{transform:scaleY(0);transform-origin:top}.pmpath.go .ppl:after{transform:scaleY(1)}
.ppl li{display:grid;grid-template-columns:46px 1fr;column-gap:12px;row-gap:1px}.ppl li .ppd{grid-row:1/4;margin:0}.pspan{width:38%}.psw{height:290px}.pspan ul{font-size:12px}}
@media(prefers-reduced-motion:reduce){.ppl li,.ppl:after,.psbeam,.pspan,.pcbar i{transition:none!important}}
/* ---- AURORA Premium (2026-12-14): navy hero with moving amber/violet/mint light, glass cards, motion ---- */
.pmaur{position:relative;overflow:hidden;isolation:isolate;display:flex;gap:22px;align-items:center;padding:28px 28px 24px;border-radius:28px;color:#fff;background:linear-gradient(150deg,#173f6b 0%,#0f2a4a 55%,#081a2e 100%);box-shadow:0 30px 60px -34px rgba(8,26,46,.9),0 0 0 1px rgba(255,255,255,.08) inset}
html[data-pt=dark] .pmaur{background:linear-gradient(150deg,rgba(23,63,107,.75),rgba(8,26,46,.6));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.pao{position:absolute;z-index:-1;border-radius:50%;filter:blur(40px);opacity:.75;pointer-events:none;animation:paoM 14s ease-in-out infinite alternate}
.pao.a{width:340px;height:260px;right:-60px;top:-90px;background:rgba(255,181,71,.55)}.pao.b{width:320px;height:260px;left:-90px;bottom:-120px;background:rgba(124,92,255,.55);animation-delay:-5s}.pao.c{width:240px;height:200px;left:45%;top:-110px;background:rgba(61,220,151,.4);animation-delay:-9s}
@keyframes paoM{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(-30px,20px,0) scale(1.15)}100%{transform:translate3d(25px,-10px,0) scale(.95)}}
.pastar{position:relative;flex:none;display:grid;place-items:center;width:92px;height:92px;border-radius:28px;font-size:42px;color:var(--amb-ink,#3d2400);background:var(--amb-g);box-shadow:0 0 0 6px rgba(255,181,71,.18),0 18px 40px -12px rgba(255,164,46,.8);animation:paStar 3.6s ease-in-out infinite}
.pastar i{position:absolute;inset:-10px;border-radius:34px;background:conic-gradient(from 0deg,transparent,rgba(255,213,140,.9),transparent 30%,transparent 50%,rgba(169,155,255,.8),transparent 80%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;padding:2px;animation:paSpin 6s linear infinite}
@keyframes paStar{50%{transform:translateY(-5px) rotate(-4deg)}}@keyframes paSpin{to{transform:rotate(360deg)}}
.patx{flex:1;min-width:0}.pakick{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#a9c1dc}
.pmaur h1{margin:0 0 2px!important;font-size:44px;line-height:1.05;letter-spacing:-.03em;color:#fff}.pmaur h1 span{background:linear-gradient(90deg,#FFB547,#ffd98a 45%,#ffb0c8);-webkit-background-clip:text;background-clip:text;color:transparent}
.pmaur .note{color:#d5e3f3!important}.pmaur .sexam{color:#d5e3f3}.pmaur .sexam b{color:#fff}.pmaur .sexam .li{color:#FFB547}
.pmaur .pmjump{background:rgba(255,255,255,.1)!important;border-color:rgba(255,181,71,.6)!important;color:#fff!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}.pmaur .pmjump .pjg{color:#FFB547!important}
.pachips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.pachips span{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:99px;font-size:13px;font-weight:700;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.16);animation:paChip .5s var(--ease,ease-out) both;animation-delay:calc(.15s + var(--i)*90ms)}.pachips .li{color:#7ef3c0}
@keyframes paChip{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:none}}
.pmw .prembtn.big{position:relative;overflow:hidden}.pmw .prembtn.big:after{content:'';position:absolute;top:0;bottom:0;left:-40%;width:30%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.65),transparent);transform:skewX(-20deg);animation:paShine 3.2s ease-in-out infinite}
@keyframes paShine{0%,55%{left:-40%}100%{left:130%}}
.pmbx{border-width:2px!important;border-color:rgba(255,181,71,.7)!important;box-shadow:0 0 0 6px rgba(255,181,71,.1),0 30px 60px -30px rgba(255,164,46,.55)!important}
.pmpl{background:var(--card,#fff)!important;color:var(--ink)}.pmpl.on{border-color:var(--amb)!important;background:var(--amb-s)!important;box-shadow:0 0 0 3px rgba(255,181,71,.2)!important}.pmpl .rd{border-color:var(--amb-d)!important}.pmpl.on .rd:after{background:var(--amb-d)!important}
.pmb,.pmmc{transition:transform .25s var(--ease,ease-out),box-shadow .25s}@media(hover:hover){.pmb:hover,.pmmc:hover{transform:translateY(-3px);box-shadow:0 16px 30px -18px rgba(109,76,255,.55)}}
.pmb .ic{background:linear-gradient(135deg,rgba(61,220,151,.18),rgba(124,92,255,.16))!important}
.pmx{background:var(--card,#fff)}html[data-pt=dark] .pmx th{background:var(--card2)}html[data-pt=dark] .pmx td:nth-child(3){background:rgba(255,181,71,.08)}
@media(max-width:760px){.pmaur{flex-direction:column;align-items:flex-start;gap:14px;padding:20px 18px;border-radius:24px}.pastar{width:64px;height:64px;border-radius:20px;font-size:30px}.pmaur h1{font-size:34px}.pachips span{font-size:12px;padding:5px 9px}}
@media(prefers-reduced-motion:reduce){.pao,.pastar,.pastar i,.pachips span,.pmw .prembtn.big:after{animation:none!important}}
html.mlite .pao{display:none}
.pmdet{margin-top:20px;border:1px solid var(--line);border-radius:18px;background:var(--card,#fff);padding:4px 14px 14px}
.pmdet summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:800;font-size:16px;padding:12px 2px 8px}.pmdet summary::-webkit-details-marker{display:none}
.pmdet .ar{transition:transform .2s;color:var(--mut)}.pmdet[open] .ar{transform:rotate(180deg)}
.pmsh{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center}
.pmshbg{position:absolute;inset:0;background:rgba(8,19,34,.55);opacity:0;transition:opacity .2s}.pmsh.on .pmshbg{opacity:1}
.pmshc{position:relative;width:min(460px,100%);background:var(--card,#fff);color:var(--ink);border-radius:24px 24px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));text-align:center;transform:translateY(100%);transition:transform .28s cubic-bezier(.2,.8,.2,1);box-shadow:0 -20px 50px -20px rgba(0,0,0,.4)}
.pmsh.on .pmshc{transform:none}
@media(min-width:761px){.pmsh{align-items:center}.pmshc{border-radius:24px;transform:translateY(30px);opacity:0;transition:transform .25s,opacity .2s}.pmsh.on .pmshc{opacity:1}}
.pmshc .pmshi{margin:0 auto;width:60px;height:60px;border-radius:18px;font-size:30px}.pmshc h2{margin:8px 0 6px;font-size:22px}.pmshc p{margin:0 0 16px;color:var(--mut);font-size:16px;line-height:1.45}.pmshc .prembtn{width:100%}
.pmshtag{display:inline-block;margin-top:10px;font-size:12px;font-weight:800;border-radius:99px;padding:3px 10px;background:var(--acc);color:var(--acc-ink)}
.pmshall{background:transparent!important;border:0!important;box-shadow:none!important;color:var(--blue-d,var(--plum))!important;font-weight:700;margin-top:8px;min-height:0;padding:8px}
.pmshx{position:absolute;top:10px;right:10px;width:36px;height:36px;min-height:0;padding:0;border-radius:50%}
.pmlk{max-width:620px;margin:4vh auto 0!important;text-align:center}
@media(max-width:560px){.pmtk{flex-wrap:wrap;row-gap:6px}.pmtk .tt{flex:1 1 calc(100% - 90px)}.pmtk .tm{margin-left:auto}}
@media(max-width:760px){.pmgrid{grid-template-columns:1fr;grid-template-areas:"ben" "mine" "tour" "scl" "buy";gap:12px}.pmtw{position:static;width:100%;margin:0}
.pmben{grid-template-columns:1fr 1fr;gap:8px}.pmb{flex-direction:column;gap:8px;padding:12px}.pmb b{font-size:15px}.pmb small{font-size:12.5px}.pmb .ic{width:38px;height:38px;font-size:19px}
.pmmg{grid-template-columns:1fr 1fr}.pmmc .tx b{font-size:18px}.pmhd h1{font-size:26px}.pmhd .note{font-size:15px}.pmdet{padding:2px 8px 10px}}
`;
  document.head.appendChild(s);
})();

/* ---------- small lock card used by gated places ---------- */
function pmLockHTML(title, text) {
  const P = pmPlans(), one = P.find(p => pmD(p) === 30) || P[0];
  return `<div class="card pmlk"><div style="font-size:46px">⭐</div><span class="pmshtag">⭐ Premium</span><h1 style="font-size:28px">${title}</h1><p class="note" style="font-size:16px">${text}</p>
  <div class="row" style="justify-content:center"><button class="pri big prembtn" onclick="pmBuyGo()">⭐ ${T('Get Premium', 'Premium olish')}${one && one.price ? ' · ' + pmPer(one) : ''}</button></div>
  <div class="row" style="justify-content:center;margin-top:6px"><button class="pmshall" data-go="premium" data-pmall>${T('What else is in Premium?', 'Premiumda yana nimalar bor?')} →</button><button class="pmshall" data-go="learn">← ${T('Practice', 'Mashqlar')}</button></div></div>`;
}
/* feedback button on practice answers: Premium only. Returns true when it showed the lock. */
async function pmFbLock(w) {
  if (!ME()) return false;
  if (await pmState()) return false;
  if (!w.isConnected) return true;
  w.innerHTML = `<button class="pfbgo" data-go="premium">📝 ${T('Get feedback', 'Feedback olish')} · ⭐ Premium</button>`;
  return true;
}

/* ---------- Free vs Premium ----------
   Short page first (students do not read long lists): a 20-second screen tour, 4 big benefits, "what opens for you" with
   the student's own numbers, plans + Buy. The full Free vs Premium table stays behind "Batafsil". */
const pmI = (n, e) => window.SITE === 'prep' && window.LI ? LI(n) : e;
function pmRows() {
  const F = pmFreeN(), prep = window.SITE === 'prep';
  return [
    ...(prep ? [] : [[T('Speaking Mock exam (with the teacher\'s code)', 'Speaking Mock imtihon (ustoz kodi bilan)'), '✅', '✅']]),
    ...(prep ? [] : [[T('Mock recordings and feedback in Telegram', 'Mock yozuvlari va feedback Telegramda'), '✅', '✅']]),
    [T('Speaking practice topics', 'Speaking mashq mavzulari'), T(`${F} topics`, `${F} ta mavzu`), T('all topics', 'hamma mavzular')],
    [T('B2 / C1 sample answers and vocabulary', 'B2 / C1 namuna javoblar va lugʻat'), T(`${F} topics`, `${F} ta mavzuda`), T('all topics', 'hamma mavzuda')],
    [T('Idioms and linking phrases', 'Idiomalar va bogʻlovchilar'), (pmFreePhr() ? T(`${pmFreePhr()} of each`, `${pmFreePhr()} tadan`) : '–'), T('100 of each', '100 tadan')],
    ...(prep ? [] : [[T('Mock parts practice', 'Mock qismlari mashqi'), '✅', '✅']]),
    [T('Feedback on every practice answer', 'Har bir mashq javobiga feedback'), '–', T('10 a day', 'kuniga 10 ta')],
    [T(`Full Speaking mock on your own, any time (${CN('speakingMocks')} mocks)`, `Istalgan vaqtda mustaqil toʻliq Speaking mock (${CN('speakingMocks')} ta mock)`), '–', '✅'],
    [T('Reading tests', 'Reading testlari'), T('3 tests', '3 ta test'), T('all tests + explanations + PDF', 'hammasi + izohlar + PDF')],
    [T('Listening tests (real exam audio flow)', 'Listening testlari (haqiqiy imtihon audiosi tartibida)'), T('3 tests', '3 ta test'), T(`all ${CN('listening')} tests + transcripts + explanations + PDF`, `hamma ${CN('listening')} ta test + transkript + izohlar + PDF`)],
    [T('Writing tests (Task 1.1, 1.2, Part 2, full mocks)', 'Writing testlari (Task 1.1, 1.2, Part 2, toʻliq mock)'), T('Tests 1–3', '1–3-testlar'), T(`all ${CN('writing')} tests`, `hamma ${CN('writing')} ta test`)],
    [T('Feedback on your Writing (marks, mistakes, better version)', 'Writing yozuvlaringizga feedback (ball, xatolar, yaxshilangan variant)'), T(`${typeof wrFreeN === 'function' ? wrFreeN() : 3} texts`, `${typeof wrFreeN === 'function' ? wrFreeN() : 3} ta matn`), T('every day', 'har kuni')],
    [T('Writing templates and useful phrases', 'Writing shablonlari va foydali iboralar'), T('structure + Task 1.1', 'tuzilish + Task 1.1'), T('all tasks + model answers', 'hammasi + namuna javoblar')],
    [T('Template exercises and "build your answer"', 'Shablon mashqlari va «javob qurish»'), T('2 exercises', '2 ta mashq'), T('all exercises', 'hamma mashqlar')],
    [T('Articles B1 / B2 / C1 with word lists and exercises', 'B1 / B2 / C1 maqolalar, soʻzlar roʻyxati va mashqlar'), T('5 per level', 'har darajada 5 ta'), T(`all ${CN('articles')} + PDF`, `hamma ${CN('articles')} ta + PDF`)],
    [T('Personal 1-month study plan', 'Shaxsiy 1 oylik reja'), '–', '✅'],
    [T('Daily Telegram reminders of your tasks', 'Har kungi vazifalar Telegramda eslatiladi'), '–', '✅'],
    [T('Progress chart and frequent mistakes', 'Progress grafigi va takroriy xatolar'), '–', '✅'],
    [T('Daily word cards', 'Har kungi soʻz kartalari'), '–', '✅'],
    [T('Leaderboard and homework', 'Reyting va uyga vazifa'), '✅', '✅'],
  ];
}
/* the 4 big benefits */
const pmBen = () => [
  ['calendar-days', '📅', T('A personal plan for every day', 'Har kuni shaxsiy reja'), T('Day-by-day tasks up to your exam date, with Telegram reminders.', 'Imtihon sanangizgacha kunma-kun vazifalar, Telegramda eslatma.')],
  ['message-square-quote', '📝', T('Feedback on every answer', 'Har javobingizga feedback'), T('Speaking and Writing: score, mistakes and a better version.', 'Speaking va Writing: ball, xatolar va yaxshilangan variant.')],
  ['layout-grid', '📚', T('Every test is open', 'Hamma testlar ochiq'), T('70 Reading, 70 Listening, 70 Writing tests and a full Speaking mock.', '70 Reading, 70 Listening, 70 Writing testi va toʻliq Speaking mock.')],
  ['layers', '🃏', T('My words: full card queue', 'Lugʻatim: toʻliq kartochkalar'), T('Every Speaking topic\'s words, idioms and linkers, plus questions about your feedback.', 'Har bir Speaking mavzusi soʻzlari, idioma va bogʻlovchilar, feedback boʻyicha savollar.')],
];
/* "what opens for you": numbers of things that are locked for this student now */
async function pmOpenCounts() {
  let topics = 0; try { const B = window.bank ? await bank() : null; topics = Math.max(0, (B?.topics?.length || 0) - pmFreeN()) } catch (e) { }
  const rd = typeof RD !== 'undefined' ? RD.n - (typeof rdFree === 'function' ? rdFree() : 3) : 27;
  const ls = typeof LS !== 'undefined' ? LS.n - (typeof lsFree === 'function' ? lsFree() : 3) : 27;
  const wr = (typeof WR !== 'undefined' && WR.tests ? WR.tests.length : (+CN('writing') || 70)) - (typeof WR_FREE_T !== 'undefined' ? WR_FREE_T : 3);
  const gr = (typeof GR !== 'undefined' && GR.L ? (GR.L.lessons || GR.L).length || 30 : (+CN('grammar') || 30)) - (typeof GR_FREE !== 'undefined' ? GR_FREE.length : 9);
  const ar = (+CN('articles') || 150) - 3 * (typeof AR_FREE !== 'undefined' ? AR_FREE : 5);
  const ph = 341 - 4 * pmFreePhr();
  return [
    [topics, 'mic', '🎙', T('Speaking topics', 'Speaking mavzusi')],
    [wr, 'pen-line', '✍️', T('Writing tests', 'Writing testi')],
    [rd, 'book-open', '📖', T('Reading tests', 'Reading testi')],
    [ls, 'headphones', '🎧', T('Listening tests', 'Listening testi')],
    [gr, 'ruler', '📐', T('grammar lessons', 'grammatika darsi')],
    [ar, 'newspaper', '📰', T('articles', 'maqola')],
    [ph, 'message-circle', '💬', T('idioms, linkers, phrases and phrasal verbs', 'idioma, bogʻlovchi, ibora va frazali feʼl')],
  ].filter(x => x[0] > 0);
}
/* "what 49 000 soʻm buys": a receipt of everything in Premium + a "price per test" slider (replaced the phone screen tour, 2026-12-14).
   Honest only: every number comes from the site itself (test counts, 10 feedback a day, plan days). */
async function pmValRows() {
  let tp = 0; try { const B = window.bank ? await bank() : null; tp = B?.topics?.length || 0 } catch (e) { }
  const rd = typeof RD !== 'undefined' && RD.n ? RD.n : (+CN('reading') || 70), ls = typeof LS !== 'undefined' && LS.n ? LS.n : (+CN('listening') || 70);
  const wr = typeof WR !== 'undefined' && WR.tests ? WR.tests.length : (+CN('writing') || 70);
  const gr = typeof GR !== 'undefined' && GR.L ? (GR.L.lessons || GR.L).length || 30 : (+CN('grammar') || 30);
  const ar = +CN('articles') || 150;
  return [
    [rd, 'book-open', T('Reading tests with explanations', 'Reading testi, izohlari bilan'), 1],
    [ls, 'headphones', T('Listening tests with transcripts', 'Listening testi, transkript bilan'), 1],
    [wr, 'pen-line', T('Writing tests with model answers', 'Writing testi, namuna javoblar bilan'), 1],
    [tp, 'mic', T('Speaking topics with B2/C1 answers', 'Speaking mavzusi, B2/C1 javoblar bilan'), 0],
    [300, 'message-square-quote', T('feedback on your answers (10 a day)', 'javobingizga feedback (kuniga 10 ta)'), 0, n => T(`<small>up to</small> ${n}`, `${n} <small>gacha</small>`)],
    [gr, 'ruler', T('grammar lessons', 'grammatika darsi'), 0],
    [ar, 'newspaper', T('articles with Uzbek word lists', 'maqola, oʻzbekcha soʻzlar bilan'), 0],
    [341, 'message-circle', T('idioms, linkers and phrases', 'idioma, bogʻlovchi va ibora'), 0],
    [30, 'calendar-days', T('days of a personal plan + Telegram reminders', 'kunlik shaxsiy reja + Telegram eslatma'), 0],
  ].filter(r => r[0] > 0);
}
function pmValHTML(R, prem) {
  const tests = R.filter(r => r[3]).reduce((a, r) => a + r[0], 0), all = R.reduce((a, r) => a + r[0], 0);
  const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `<div class="pmval" id="pmVal" data-tests="${tests}" data-all="${all}">
   <div class="pvhd"><span class="pvtag">${pmI('receipt', '🧾')} ${prem ? T('Your Premium', 'Sizning Premiumingiz') : T('1 month of Premium', '1 oylik Premium')}</span>
    <h3>${prem ? T('What you have every month', 'Har oy sizda bor') : T('What you get for the price of a month', 'Bir oylik narxga nima olasiz')}</h3></div>
   <ul class="pvl">${R.map((r, i) => `<li style="--i:${i}"><span class="ic">${pmI(r[1], '•')}</span><span class="t">${r[2]}</span><b>${r[4] ? r[4](num(r[0])) : num(r[0])}</b></li>`).join('')}</ul>
   <div class="pvsum"><span>${T('Total', 'Jami')}</span><b><span class="pvc" data-n="${all}">${num(all)}</span>+ ${T('things to learn from', 'ta material')}</b></div>
   ${prem ? '' : `<div class="pvpay"><span>${T('You pay', 'Siz toʻlaysiz')}</span><b id="pvPrice"></b></div>
   <p class="pvone">${pmI('coins', '🪙')}<span id="pvOne"></span></p>
`}
  </div>`;
}
function pmValRun(prem) {
  const R = $('#pmVal'); if (!R) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const c = R.querySelector('.pvc'); if (c && !reduce && 'IntersectionObserver' in window) {
    const N = +c.dataset.n, f = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const io = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; io.disconnect(); R.classList.add('go'); const t0 = performance.now(); const st = now => { const p = Math.min(1, (now - t0) / 1200); c.textContent = f(Math.round(N * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(st) }; requestAnimationFrame(st) }, { threshold: .3 });
    c.textContent = '0'; io.observe(R);
  } else R.classList.add('go');
  if (prem) return;
  const pr = $('#pvPrice');
  const upd = () => {
    const p = typeof pmSel === 'function' ? pmSel() : null; if (!p) return;
    const month = Math.round(p.price / Math.max(1, pmD(p) / 30));
    const o = $('#pvOne'), all = +R.dataset.all; if (o && all) o.innerHTML = T(`That is about <b>${pmSom(Math.max(10, Math.round(month / all / 5) * 5))}</b> for one thing to learn from`, `Bitta material taxminan <b>${pmSom(Math.max(10, Math.round(month / all / 5) * 5))}</b>ga tushadi`);
    pr.innerHTML = pmD(p) === 30 ? pmSom(p.price) : `${pmSom(month)} <small>/ ${T('month', 'oy')}</small>`;
  };
  upd();
  $('#pmPl')?.addEventListener('click', () => setTimeout(upd, 0));
}

/* ===== Premium value blocks v2 (2026-12-14, Islamov chose: calculator on top, the 30-day path under it, the scale instead of the price comparison).
   Honest: the calculator is a plan estimate (days × tasks a day), never a promised score; the path is labelled as a sample. ===== */
const pmNum = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const PMC_LV = ['A2', 'B1', 'B2', 'C1'];
const pmCalcGet = () => { const d = store.get('pmcalc', null) || {}; const ex = store.get('exam', null); let days = d.days || 30;
  if (!d.days && typeof ex === 'string' && /^\d{4}-\d\d-\d\d$/.test(ex)) { const n = Math.ceil((Date.parse(ex + 'T00:00:00Z') - Date.now()) / 864e5); if (n >= 7 && n <= 120) days = n }
  const my = (store.get('lvl', null) || {}).lv; const cur = d.cur || (PMC_LV.includes(my) ? my : 'B1');
  return { cur, goal: d.goal || PMC_LV[Math.min(3, PMC_LV.indexOf(cur) + 1)], days, min: d.min || 40 } };
function pmCalcHTML() {
  const c = pmCalcGet(), seg = (k, opts, v) => `<div class="pcs" role="radiogroup" data-k="${k}">${opts.map(o => `<button type="button" role="radio" aria-checked="${o[0] == v}" class="${o[0] == v ? 'on' : ''}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  return `<div class="card pmcalc" id="pmCalc"><div class="pcin">
   <span class="pvtag">${pmI('target', '🎯')} ${T('Your path', 'Sizning yoʻlingiz')}</span>
   <h2>${T('How much practice does your goal need?', 'Maqsadingizga qancha mashq kerak?')}</h2>
   <label>${T('My level now', 'Hozirgi darajam')}</label>${seg('cur', PMC_LV.slice(0, 3).map(x => [x, x]), c.cur)}
   <label>${T('My goal', 'Maqsadim')}</label>${seg('goal', PMC_LV.slice(1).map(x => [x, x]), c.goal)}
   <label>${T('Days to the exam', 'Imtihongacha')}</label>${seg('days', [[14, T('2 weeks', '2 hafta')], [30, T('1 month', '1 oy')], [60, T('2 months', '2 oy')], [90, T('3 months', '3 oy')]], [14, 30, 60, 90].includes(c.days) ? c.days : 0)}
   <label>${T('Time a day', 'Kuniga vaqtim')}</label>${seg('min', [[20, '20 ' + T('min', 'daq')], [40, '40 ' + T('min', 'daq')], [60, '1 ' + T('h', 'soat')], [90, '1,5 ' + T('h', 'soat')]], c.min)}
  </div><div class="pcout" id="pcOut" aria-live="polite"></div></div>`;
}
function pmCalcRun(avail) {
  const W = $('#pmCalc'); if (!W) return;
  const draw = () => {
    const c = pmCalcGet(), O = $('#pcOut'); if (!O) return;
    const tpd = { 20: 1, 40: 2, 60: 3, 90: 4 }[c.min] || 2, need = c.days * tpd, gap = Math.max(1, PMC_LV.indexOf(c.goal) - PMC_LV.indexOf(c.cur));
    const q = Math.floor(need / 4), r = need % 4, S = [['book-open', 'Reading', q + (r > 0)], ['headphones', 'Listening', q + (r > 1)], ['pen-line', 'Writing', q + (r > 2)], ['mic', 'Speaking', q]];
    const fb = S[2][2] + S[3][2], fill = Math.min(100, need / avail * 100);
    const n0 = +O.dataset.n || 0; O.dataset.n = need;
    O.innerHTML = `<div class="pco1"><span class="pcpath">${c.cur} ${pmI('arrow-right', '→')} ${c.goal}${gap > 1 ? ` <small>${T(`${gap} steps`, `${gap} pogʻona`)}</small>` : ''}</span>
      <b class="pcbig"><span id="pcN">${need}</span> ${T('tasks', 'ta mashq')}</b><span class="pcsub">${T(`${c.days} days × ${tpd} a day`, `${c.days} kun × kuniga ${tpd} ta`)}</span></div>
     <div class="pcg">${S.map(s => `<span><i>${pmI(s[0], '•')}</i><b>${s[2]}</b><small>${s[1]}</small></span>`).join('')}</div>
     <p class="pcfb">${pmI('message-square-quote', '📝')}<span>${T(`<b>${fb}</b> of them come back with feedback: score, mistakes and a better version.`, `Shundan <b>${fb}</b> tasiga feedback keladi: ball, xatolar va yaxshilangan variant.`)}</span></p>
     <div class="pchave"><div class="pchl"><span>${T('In Premium', 'Premiumda bor')}</span><b>${avail} ${T('tasks', 'ta mashq')}</b></div><i class="pcbar"><i style="width:${fill.toFixed(1)}%"></i></i>
      <p>${pmI('circle-check', '✅')}<span>${need <= avail ? T(`Everything you need is there, with <b>${avail - need}</b> to spare.`, `Kerakli hammasi bor, yana <b>${avail - need}</b> tasi zaxirada qoladi.`) : T('Everything is there, and you can repeat any test as often as you like.', 'Hammasi bor, istalgan testni xohlagancha qayta ishlash mumkin.')}</span></p></div>
     <p class="pcnote">${T('A plan estimate, not a promised score: the result depends on your practice.', 'Bu reja hisobi, ball kafolati emas: natija mashqingizga bogʻliq.')}</p>`;
    const el = $('#pcN'); if (el && n0 && n0 !== need && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const t0 = performance.now(); const st = t => { const p = Math.min(1, (t - t0) / 450); el.textContent = Math.round(n0 + (need - n0) * p); if (p < 1) requestAnimationFrame(st) }; requestAnimationFrame(st) }
    pmPathDraw(c);
  };
  const snd = k => { try { window.prepTap && prepTap(k) } catch (e) { } };
  W.querySelectorAll('.pcs').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k, d = { ...pmCalcGet() };
    d[k] = k === 'cur' || k === 'goal' ? b.dataset.v : +b.dataset.v;
    if (PMC_LV.indexOf(d.goal) <= PMC_LV.indexOf(d.cur)) { if (k === 'cur') d.goal = PMC_LV[Math.min(3, PMC_LV.indexOf(d.cur) + 1)]; else d.cur = PMC_LV[Math.max(0, PMC_LV.indexOf(d.goal) - 1)] }
    store.set('pmcalc', d); setTimeout(() => snd('xp'), 120);
    W.querySelectorAll('.pcs').forEach(G => G.querySelectorAll('button').forEach(x => { const on = String(d[G.dataset.k]) === x.dataset.v; x.classList.toggle('on', on); x.setAttribute('aria-checked', on) }));
    draw();
  }));
  draw();
}
/* "Your 30 days" — a sample path, drawn when it scrolls into view */
function pmPathHTML() { return `<div class="card pmpath" id="pmPath"><div class="pphd"><h3 id="ppT"></h3><span class="ppsm">${T('sample', 'namuna')}</span></div><ol class="ppl" id="ppL"></ol></div>` }
function pmPathDraw(c) {
  const L = $('#ppL'), H = $('#ppT'); if (!L) return; const D = c.days, at = f => Math.max(2, Math.round(D * f));
  H.textContent = T(`Your ${D} days with Premium`, `Premium bilan sizning ${D} kuningiz`);
  const S = [
    [1, 'calendar-days', T('Day-by-day plan to your exam', 'Imtihongacha kunma-kun reja'), T('Reminders come to Telegram at your hour.', 'Eslatma oʻzingiz tanlagan soatda Telegramga keladi.')],
    [at(.1), 'message-square-quote', T('First Writing feedback', 'Birinchi Writing feedback'), T('You see exactly which mistakes cost you points.', 'Qaysi xato ball olib ketayotganini aniq koʻrasiz.')],
    [at(.3), 'book-x', T('Your mistake book fills up', 'Xato daftaringiz toʻladi'), T('Repeated mistakes stand out, you fix them one by one.', 'Takroriy xatolar koʻrinadi, birma-bir tuzatasiz.')],
    [at(.55), 'mic', T('Speaking with sample answers', 'Namuna javoblar bilan Speaking'), T('Every topic, B2/C1 answers and new words in your cards.', 'Har bir mavzu, B2/C1 javoblar, yangi soʻzlar kartochkalarda.')],
    [at(.8), 'clipboard-check', T('A full mock on your own', 'Mustaqil toʻliq mock'), T('Exam timing, the result comes to Telegram.', 'Imtihon vaqtida, natija Telegramga keladi.')],
    [D, 'flag', T(`Exam day: ready for ${c.goal}`, `Imtihon kuni: ${c.goal} sari tayyor`), T('Every part practised, your mistakes familiar.', 'Har bir part mashq qilingan, xatolaringiz tanish.')],
  ];
  L.innerHTML = S.map((s, i) => `<li style="--i:${i}"><span class="ppd">${pmI(s[1], '•')}</span><span class="ppk">${T('Day', '')} ${s[0]}${T('', '-kun')}</span><b>${s[2]}</b><small>${s[3]}</small></li>`).join('');
  const P = $('#pmPath'); if (P && !P.dataset.io) { P.dataset.io = 1; if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) P.classList.add('go'); else { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); P.classList.add('go') } }, { threshold: .25 }); io.observe(P) } }
}
/* the scale: one mock vs a month of Premium (no prices) */
function pmScaleHTML(tests) {
  return `<div class="card pmscale" id="pmScale"><h3>${pmI('scale', '⚖️')}<span>${T('One mock, or a whole month of practice?', 'Bitta mockmi yoki bir oylik mashqmi?')}</span></h3>
   <div class="psw"><div class="psbeam"><i></i></div><span class="psfoot"></span>
    <div class="pspan l"><span class="psic">${pmI('clipboard-check', '📋')}</span><b>${T('1 mock', '1 ta mock')}</b><ul><li>${T('once', 'bir marta')}</li><li>${T('a score only', 'faqat ball')}</li><li>${T('no explanations', 'izohsiz')}</li></ul></div>
    <div class="pspan r"><span class="psic">${pmI('star', '⭐')}</span><b>${tests} ${T('tests', 'ta test')}</b><ul><li>${T('explanation for every answer', 'har javobga izoh')}</li><li>${T('up to 300 feedback', '300 tagacha feedback')}</li><li>${T('mistake book + plan', 'xato daftari + reja')}</li></ul></div></div>
   <p class="pcn">${T('A mock shows what exam day feels like. Premium prepares you every day until then.', 'Mock imtihon kuni qanday boʻlishini koʻrsatadi. Premium esa shu kungacha har kuni tayyorlaydi.')}</p></div>`;
}
function pmScaleRun() { const P = $('#pmScale'); if (!P) return; if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return P.classList.add('go'); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(() => { P.classList.add('go'); try { window.prepTap && prepTap('open') } catch (x) { } }, 250) } }, { threshold: .5 }); io.observe(P) }
RV.premium = async function () {
  app.innerHTML = skel(3);
  const prem = await pmState(true), me = ME(), M = RD.me || {};
  if (curViewIs() !== 'premium') return;
  const rows = pmRows(), [cnt, vrows] = await Promise.all([prem ? [] : pmOpenCounts(), pmValRows()]), vtot = vrows.reduce((a, r) => a + r[0], 0);
  if (curViewIs() !== 'premium') return;
  const cell = v => v === '–' ? '<td class="no">✕</td>' : v === '✅' ? '<td class="ok">✓</td>' : `<td class="ok">${v}</td>`;
  const cta = prem
    ? `<div class="card pmok"><b style="font-size:18px">⭐ ${T('You have Premium', 'Sizda Premium bor')}</b>${M.until ? ` · ${T('until', 'gacha')} <b>${new Date(M.until).toLocaleDateString('ru-RU')}</b>` : ''}<div class="row" style="justify-content:center;margin-top:10px"><button class="pri" data-go="plan">📅 ${T('My plan', 'Mening rejam')}</button><button data-go="pmock">🎙 ${T('Full Speaking mock', 'Toʻliq Speaking mock')}</button></div></div>`
    : M.pay?.status === 'new' ? `<div class="card pmok"><b>⏳ ${T('Your payment is being checked.', 'Toʻlovingiz tekshirilmoqda.')}</b></div>` : '';
  const nm = me ? esc(String(me.name || '').split(' ')[0]) : '';
  const mine = cnt.length ? `<div class="card pmmine"><h3>${me ? T(`${nm}, this is what Premium opens for you`, `${nm}, Premium bilan sizga yana ochiladi`) : T('What Premium opens', 'Premium bilan ochiladi')}</h3>
   <div class="pmmg">${cnt.map(c => `<div class="pmmc"><span class="ic">${pmI(c[1], c[2])}</span><span class="tx"><b>${c[0]}</b><span>${T('', 'ta ')}${c[3]}</span></span></div>`).join('')}</div></div>` : '';
  app.innerHTML = `<div class="pmw"><div class="pmhd pmaur"><i class="pao a"></i><i class="pao b"></i><i class="pao c"></i>
  <span class="pastar" aria-hidden="true"><i></i>${pmI('crown', '👑')}</span>
  <div class="patx"><span class="pakick">CEFRprep</span><h1><span>Premium</span></h1><p class="note">${T('One payment, every section opens.', 'Bitta toʻlov, hamma boʻlim ochiladi.')}</p>
  <div class="pachips">${[['layers', T(`${pmNum(vtot)}+ things to learn from`, `${pmNum(vtot)}+ ta material`)], ['message-square-quote', T('10 feedback a day', 'kuniga 10 ta feedback')], ['calendar-days', T('personal plan', 'shaxsiy reja')], ['smartphone', T('phone, computer, Telegram', 'telefon, kompyuter, Telegram')]].map((c, i) => `<span style="--i:${i}">${pmI(c[0], '•')}${c[1]}</span>`).join('')}</div></div>${prem ? '' : (() => { const P = pmPlans(), lo = P.filter(x => pmD(x) >= 30).reduce((a, b) => (b.price / pmD(b) < a.price / pmD(a) ? b : a), P.find(x => pmD(x) >= 30) || P[0]), one = P.find(x => pmD(x) === 30) || P[0]; return `<button type="button" class="pmjump" onclick="document.querySelector('.pmbx')?.scrollIntoView({behavior:'smooth',block:'center'})"><span class="pjt"><b>${pmSom(one.price)}</b> / ${pmLen(one)}${lo !== one ? ` · <i>${T('from', 'oyiga')} ${pmSom(Math.round(lo.price / (pmD(lo) / 30) / 1000) * 1000)}${T('/month', 'dan')}</i>` : ''}</span><span class="pjg">${T('See plans', 'Tariflar')} ↓</span></button>` })()}</div>${cta}
  ${prem ? '' : pmCalcHTML() + pmPathHTML()}
  <div class="pmgrid">
   <div class="pmtw">${pmValHTML(vrows, prem)}</div>
   <div class="pmben">${pmBen().map(b => `<div class="pmb"><span class="ic">${pmI(b[0], b[1])}</span><span><b>${b[2]}</b><small>${b[3]}</small></span></div>`).join('')}</div>
   ${mine ? `<div class="pmmw">${mine}</div>` : ''}
   ${prem ? '' : pmScaleHTML(vrows.filter(r => r[3]).reduce((a, r) => a + r[0], 0))}
   <div class="pmt pp pmbx"><div class="pr" id="pmPr"></div><div id="pmPl">${pmPlansHTML(pmSel())}</div><button class="pri big prembtn pmbuy" style="width:100%;margin-top:12px"></button>${!prem && !me ? `<button class="big" style="width:100%;margin-top:8px" data-go="account">${T('Sign up free', 'Bepul roʻyxatdan oʻtish')}</button>` : ''}</div>
  </div>
  <details class="pmdet"><summary><span>${T('More: full Free vs Premium comparison', 'Batafsil: Bepul va Premium toʻliq solishtirish')}</span><span class="ar">▾</span></summary>
   <table class="pmx"><thead><tr><th></th><th>🆓 ${T('Free', 'Bepul')}<small>0 soʻm</small></th><th class="pp">⭐ Premium</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td>${cell(r[1])}${cell(r[2])}</tr>`).join('')}</tbody></table>
   <button class="pri big prembtn pmbuy" style="width:100%;margin-top:12px"></button></details></div>`;
  const prd = p => { const e = $('#pmPr'); if (e) e.innerHTML = `${pmSom(p.price)} <small>/ ${pmLen(p)}</small>`; app.querySelectorAll('.pmbuy').forEach(b => b.textContent = `🛒 ${prem ? T('Extend', 'Muddatni uzaytirish') : T('Get Premium', 'Premium olish')} · ${pmSom(p.price)}`) }; prd(pmSel()); pmBindPlans($('#pmPl'), prd);
  app.querySelectorAll('.pmbuy').forEach(b => b.onclick = pmBuyGo);
  pmValRun(prem);
  if (!prem) { pmCalcRun(vrows.filter(r => !['message-square-quote', 'message-circle', 'calendar-days'].includes(r[1])).reduce((a, r) => a + r[0], 0)); pmScaleRun() }
};

/* ---------- contextual offer: tapping a 🔒 shows one line about that feature, not the whole page ---------- */
function pmCtx(view, el) {
  const id = el?.dataset?.id || '', B = window.__pmBankN || 0;
  const C = {
    speaking: ['mic', '🎙', T('Every Speaking topic', 'Hamma Speaking mavzulari'), T(`Premium opens all${B ? ' ' + B : ''} topics with B2/C1 sample answers, vocabulary and feedback on your answers.`, `Premium bilan${B ? ' ' + B + ' ta' : ''} mavzuning hammasi ochiladi: B2/C1 namuna javoblar, lugʻat va javoblaringizga feedback.`)],
    phrases: ['message-circle', '💬', T('100 idioms, 100 linkers, 81 phrases by part, 60 phrasal verbs', '100 idioma, 100 bogʻlovchi, 81 ta qismlar boʻyicha ibora, 60 frazali feʼl'), T('With examples, word cards and quizzes. They lift your Speaking and Writing score.', 'Misollar, soʻz kartalari va testlar bilan. Speaking va Writing ballingizni oshiradi.')],
    feedback: ['message-square-quote', '📝', T('Feedback on every answer', 'Har javobingizga feedback'), T('Send your answer and get a score, your mistakes and a better version. Up to 10 a day.', 'Javobingizni yuborasiz: ball, xatolar va yaxshilangan variantni olasiz. Kuniga 10 tagacha.')],
    reading: ['book-open', '📖', T(`All ${CN('reading')} Reading tests`, `Hamma ${CN('reading')} ta Reading testi`), T('Every test with explanations for each answer and a PDF.', 'Har bir test, har bir javobga izoh va PDF bilan.')],
    listening: ['headphones', '🎧', T(`All ${CN('listening')} Listening tests`, `Hamma ${CN('listening')} ta Listening testi`), T('Real exam audio flow, with transcripts and explanations.', 'Haqiqiy imtihon tartibidagi audio, transkript va izohlar bilan.')],
    writing: ['pen-line', '✍️', T(`All ${CN('writing')} Writing tests`, `Hamma ${CN('writing')} ta Writing testi`), T('Feedback on your Writing every day, all templates, model answers and exercises.', 'Har kuni Writing feedback, barcha shablonlar, namuna javoblar va mashqlar.')],
    grammar: ['ruler', '📐', T('All 30 grammar lessons', 'Hamma 30 ta grammatika darsi'), T('Every topic from your plan: the rule, exercises and using it in Speaking and Writing.', 'Rejangizdagi har bir mavzu: qoida, mashqlar, Speaking va Writing’da qoʻllash.')],
    articles: ['newspaper', '📰', T('All 150 articles', 'Hamma 150 ta maqola'), T('B1, B2 and C1, with Uzbek word lists, exercises and PDF.', 'B1, B2 va C1, oʻzbekcha soʻzlar roʻyxati, mashqlar va PDF bilan.')],
    plan: ['calendar-days', '📅', T('Your personal 1-month plan', 'Shaxsiy 1 oylik reja'), T('Tasks for every day up to your exam, reminders in Telegram, progress chart and word cards.', 'Imtihoningizgacha har kunlik vazifalar, Telegramda eslatma, progress grafigi va soʻz kartalari.')],
    mock: ['mic', '🎙', T('Full Speaking mock', 'Toʻliq Speaking mock'), T('Take a full Speaking mock on your own, any time. Results come to your Telegram.', 'Istalgan vaqtda mustaqil toʻliq Speaking mock. Natija Telegramingizga keladi.')],
    all: ['star', '⭐', 'Premium', T('All tests, feedback and your personal plan for one payment.', 'Barcha testlar, feedback va shaxsiy reja bitta toʻlovda.')],
  };
  let k = 'all';
  if (el && el.classList.contains('pfbgo')) k = 'feedback';
  else if (id === 'linkers' || id === 'idioms' || id === 'phrases' || id === 'phrasal') k = 'phrases';
  else k = ({ learn: 'speaking', topic: 'speaking', practice: 'speaking', vocab: 'phrases', reading: 'reading', rtest: 'reading', rpart: 'reading', rres: 'reading', listening: 'listening', ltest: 'listening', lpart: 'listening', lres: 'listening', writing: 'writing', wtask: 'writing', wtpl: 'writing', wdrill: 'writing', wbuild: 'writing', wtest: 'writing', wres: 'writing', whist: 'writing', grammar: 'grammar', gram: 'grammar', articles: 'articles', article: 'articles', podcasts: 'podcasts', pod: 'podcasts', plan: 'plan', month: 'plan', goal: 'plan', cards: 'plan', pmock: 'mock', tutor: 'tutor' })[view] || 'all';
  return C[k];
}
function pmSheet(c) {
  pmSheetClose();
  const P = pmPlans(), one = P.find(p => pmD(p) === 30) || P[0];
  const w = document.createElement('div'); w.className = 'pmsh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'pmShT');
  w.innerHTML = `<div class="pmshbg" data-x></div><div class="pmshc"><button type="button" class="pmshx" data-x aria-label="${T('Close', 'Yopish')}">✕</button>
   <span class="pmshi">${pmI(c[0], c[1])}</span><span class="pmshtag">⭐ Premium</span><h2 id="pmShT">${c[2]}</h2><p>${c[3]}</p>
   <button type="button" class="pri big prembtn" id="pmShBuy">⭐ ${T('Get Premium', 'Premium olish')}${one && one.price ? ` · ${pmPer(one)}` : ''}</button>
   <button type="button" class="pmshall" id="pmShAll">${T('What else is in Premium?', 'Premiumda yana nimalar bor?')} →</button></div>`;
  document.body.appendChild(w);
  const prevFocus = document.activeElement;
  w.querySelectorAll('[data-x]').forEach(x => x.onclick = () => pmSheetClose());
  $('#pmShBuy').onclick = () => { pmSheetClose(); pmBuyGo() };
  $('#pmShAll').onclick = () => { pmSheetClose(); go('premium') };
  w._k = e => { if (e.key === 'Escape') pmSheetClose() }; document.addEventListener('keydown', w._k);
  const v0 = window.__curView ? __curView() : ''; w._iv = setInterval(() => { if (!w.isConnected || (window.__curView && __curView() !== v0)) pmSheetClose() }, 300);
  w._pf = prevFocus; requestAnimationFrame(() => { w.classList.add('on'); $('#pmShBuy')?.focus({ preventScroll: true }) });
}
function pmSheetClose() { const w = document.querySelector('.pmsh'); if (!w) return; document.removeEventListener('keydown', w._k); clearInterval(w._iv); w.remove(); try { w._pf && w._pf.focus({ preventScroll: true }) } catch (e) { } }
window.pmSheet = pmSheet;
(function () {
  if (window.SITE !== 'prep') return;
  const SKIP = ['premium', 'rprem', 'rpay', 'home', 'account'];
  const LIST = ['learn', 'reading', 'listening', 'writing', 'grammar', 'articles'];
  let last = null;
  /* a tap on a locked item (data-go="premium"/"rprem") opens the short offer instead of the Premium page */
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (!g) return;
    const v = window.__curView ? __curView() : '';
    last = { go: g.dataset.go, view: v, t: Date.now(), el: g };
    if (!['premium', 'rprem'].includes(g.dataset.go) || SKIP.includes(v)) return;
    if (g.closest('nav,header,.tabbar,#tabbar,#psheet,.hubp,.npm,.pprem,.pmsh,[data-pmall]')) return;
    if (g.dataset.go === 'rprem' && g.classList.contains('big')) return; /* the big "Get Premium" buttons on lock pages go straight to payment */
    e.preventDefault(); e.stopImmediatePropagation(); last = null;
    pmSheet(pmCtx(v, g)); pmState().catch(() => { });
  }, true);
  /* a locked item that first opens its own page and then redirects (e.g. a locked Speaking topic): go back and show the offer */
  for (const k of ['premium', 'rprem']) {
    const orig = RV[k]; if (!orig) continue;
    RV[k] = function () {
      const L = last; last = null;
      if (L && Date.now() - L.t < 4000 && LIST.includes(L.view) && !['premium', 'rprem'].includes(L.go) && L.view !== L.go) {
        go(L.view); pmSheet(pmCtx(L.go, L.el)); return;
      }
      return orig.apply(this, arguments);
    };
  }
  /* topic count for the Speaking offer */
  setTimeout(() => { try { window.bank && bank().then(B => { window.__pmBankN = B?.topics?.length || 0 }).catch(() => { }) } catch (e) { } }, 1500);
})();
/* go to payment with the chosen plan; logs in / signs up first */
function pmBuyGo() { store.set('pmExt', pmIsPrem() ? 1 : 0); if (!ME()) { store.set('afterLogin', 'rprem'); return go('account') } go('rprem') }
function pmPayBind(F, onDone) {
  const me = ME(); let img = null;
  $('#payI').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { img = await rdShrink(f); const p = $('#payP'); p.src = img; p.classList.remove('hide') } catch (er) { $('#payE').textContent = T('Could not read the image.', 'Rasmni oʻqib boʻlmadi.') } };
  F.onsubmit = async e => {
    e.preventDefault(); const er = $('#payE'), b = e.submitter || F.querySelector('button[type=submit]');
    if (!img) return er.textContent = T('Choose the screenshot first.', 'Avval skrinshotni tanlang.');
    b.disabled = true; b.textContent = T('Sending…', 'Yuborilmoqda…');
    const amt = +String($('#payA').value).replace(/\D/g, '') || null, p = pmSel();
    try {
      try { await rpc('pay_request_d', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img, p_days: pmD(p) }) }
      catch (x) {
        if (!/function|schema|bad plan/i.test(x.message)) throw x;
        if (p.m && pmD(p) % 30 === 0) { try { await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img, p_months: pmD(p) / 30 }) } catch (y) { if (/function|schema|bad plan/i.test(y.message)) await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img }); else throw y } }
        else await rpc('pay_request', { p_sid: me.sid, p_pin: me.pin, p_amount: amt, p_img: img })
      }
      store.set('pmExt', 0); RD.me = null; onDone()
    } catch (x) { b.disabled = false; b.textContent = T('Send to the admin', 'Adminga yuborish'); er.textContent = /too many/i.test(x.message) ? T('Too many receipts today. Wait for the admin.', 'Bugun juda koʻp chek yuborildi. Admin javobini kuting.') : x.message }
  };
}
/* Premium students can extend: their own payment form (the Reading page only shows "You have Premium") */
function pmExtendView() {
  const c = RD.cfg || {}, M = RD.me || {}, sel = pmSel();
  app.innerHTML = `<div class="rpay"><button data-go="premium">← Premium</button><h1 style="margin:14px 0 4px">⭐ ${T('Extend Premium', 'Premium muddatini uzaytirish')}</h1><p class="note" style="font-size:16px;margin:0">${M.until ? T('Active until ', 'Hozir amal qiladi: ') + '<b>' + new Date(M.until).toLocaleDateString('ru-RU') + '</b>. ' : ''}${T('The new days are added to the end.', 'Yangi kunlar oxiriga qoʻshiladi.')}</p>
  ${M.pay?.status === 'new' ? `<div class="card" style="margin-top:16px;border:2px solid var(--acc);background:#fdffe0"><b>⏳ ${T('Your payment is being checked.', 'Toʻlovingiz tekshirilmoqda.')}</b></div>` : ''}
  <div class="card" style="margin-top:16px" id="pmXp"><h3 style="margin-top:0">${T('Choose a plan', 'Tarifni tanlang')}</h3>${pmPlansHTML(sel)}</div>
  <div class="card" style="margin-top:16px"><h3>1. ${T('Pay', 'Toʻlang')} <span class="pill rfree" id="pmXpr" style="font-size:16px">${pmSom(sel.price)}</span></h3><p class="note" style="margin-top:0">${T('Transfer the amount to this card with Click, Payme or any bank app.', 'Summani Click, Payme yoki istalgan bank ilovasi orqali shu kartaga oʻtkazing.')}</p>
   ${c.card ? `<div class="rcard"><div>${esc(c.card)}<small>${esc(c.holder || '')}</small></div></div>` : `<p class="note" style="color:var(--red)">${T('The card number is not set yet. Ask the centre.', 'Karta raqami hali kiritilmagan. Markazdan soʻrang.')}</p>`}${c.note ? `<p class="note" style="margin:10px 0 0">${esc(c.note)}</p>` : ''}</div>
  <form class="card" id="payF" style="margin-top:14px"><h3>2. ${T('Send the receipt', 'Chekni yuboring')}</h3>
   <label class="btn" style="margin:0;width:100%">📎 ${T('Choose a screenshot', 'Skrinshotni tanlash')}<input type="file" id="payI" accept="image/*" class="hide"></label><img id="payP" class="rprev hide" alt="">
   <label for="payA">${T('Amount paid', 'Toʻlangan summa')}</label><input id="payA" inputmode="numeric" value="${sel.price}">
   <p class="note" id="payE" role="alert" style="color:var(--red);min-height:22px"></p><button class="pri big" style="width:100%" type="submit">${T('Send to the admin', 'Adminga yuborish')}</button></form></div>`;
  pmBindPlans($('#pmXp'), p => { $('#pmXpr').textContent = pmSom(p.price); $('#payA').value = p.price });
  pmPayBind($('#payF'), async () => { await rdState(true); pmExtendView() });
}
const curViewIs = () => (window.__curView ? window.__curView() : 'premium');

/* make the payment page talk about Premium as a whole, not only Reading */
(function () {
  const orig = RV.rprem; if (!orig) return;
  RV.rprem = async function () {
    await orig.apply(this, arguments);
    const p = document.querySelector('.rpay > p.note'); if (p) p.textContent = T('All Speaking topics with feedback, a full Speaking mock any time, your personal 1-month plan with Telegram reminders, all Reading and Listening tests with explanations, Writing feedback every day with all templates and exercises.', 'Barcha Speaking mavzulari va feedback, istalgan vaqtda toʻliq Speaking mock, Telegram eslatmalari bilan shaxsiy 1 oylik reja, barcha Reading va Listening testlari va izohlar, har kuni Writing feedback, barcha shablon va mashqlar.');
    const back = document.querySelector('.rpay > button[data-go="reading"]'); if (back) { back.dataset.go = 'premium'; back.textContent = '← Premium' }
    const g = document.querySelector('.rpay button[data-go="reading"].pri'); if (g) { g.dataset.go = 'plan'; g.textContent = '📅 ' + T('Go to my plan', 'Rejamga oʻtish') }
    let F = $('#payF');
    if (!F) {
      if (!document.querySelector('.rpay') || !RD.me?.premium) return;
      await pmState();
      if (store.get('pmExt', 0)) return pmExtendView();
      const card = document.querySelector('.rpay'); if (card && !card.querySelector('.pmext')) card.insertAdjacentHTML('beforeend', `<p style="margin-top:12px"><button class="big pmext">🛒 ${T('Extend Premium', 'Premium muddatini uzaytirish')}</button></p>`);
      const x = document.querySelector('.pmext'); if (x) x.onclick = () => pmExtendView();
      return;
    }
    await pmState(); F = $('#payF'); if (!F) return;
    const step1 = F.previousElementSibling, pill = step1?.querySelector('h3 .pill');
    const box = document.createElement('div'); box.className = 'card'; box.style.marginTop = '16px';
    box.innerHTML = `<h3 style="margin-top:0">${T('Choose a plan', 'Tarifni tanlang')}</h3>${pmPlansHTML(pmSel())}`;
    step1?.parentNode.insertBefore(box, step1);
    const upd = p => { if (pill) pill.textContent = pmSom(p.price); const a = $('#payA'); if (a) a.value = p.price };
    upd(pmSel()); pmBindPlans(box, upd);
    pmPayBind(F, () => RV.rprem());
  };
})();

/* ---------- questionnaire ---------- */
const PM_Q = () => [
  { k: 'exam', ic: '📅', q: T('When do you want to take the CEFR exam?', 'CEFR imtihonini qachon topshirmoqchisiz?'), type: 'date', note: T('Choose a date, or press "Not sure yet".', 'Sanani tanlang yoki «Hali aniq emas» ni bosing.') },
  { k: 'cur', ic: '📊', q: T('What is your level now?', 'Hozirgi darajangiz qanaqa?'), opts: [['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['?', T("I don't know", 'Bilmayman')]] },
  { k: 'target', ic: '🎯', q: T('Which level do you want?', 'Qaysi darajani olmoqchisiz?'), opts: [['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1']] },
  { k: 'weak', ic: '😓', q: T('Which parts are the hardest for you?', 'Qaysi qismlar sizga eng qiyin?'), note: T('Choose 1 to 3.', '1 tadan 3 tagacha tanlang.'), multi: 3, opts: Object.keys(PM_SK).filter(k => !['mock', 'review'].includes(k)).map(k => [k, PM_SK[k][0] + ' ' + PM_SK[k][1]]) },
  { k: 'min', ic: '⏱', q: T('How much time can you study a day?', 'Kuniga dars qilishga qancha vaqt ajrata olasiz?'), opts: [['20', '20 ' + T('min', 'daq')], ['30', '30 ' + T('min', 'daq')], ['45', '45 ' + T('min', 'daq')], ['60', '1 ' + T('hour', 'soat')], ['90', '1.5 ' + T('hours', 'soat')], ['120', '2+ ' + T('hours', 'soat')]] },
  { k: 'days', ic: '🗓', q: T('How many days a week?', 'Haftada necha kun?'), opts: [['5', '5'], ['6', '6'], ['7', '7']] },
  { k: 'hour', ic: '🔔', q: T('When should the bot remind you?', 'Bot sizga soat nechada eslatsin?'), opts: ['7', '8', '9', '12', '15', '18', '19', '20', '21'].map(h => [h, String(h).padStart(2, '0') + ':00']) },
  { k: 'why', ic: '💡', q: T('Why do you need CEFR?', 'CEFR sizga nima uchun kerak?'), opt: 1, opts: [['uni', T('University / grant', 'Universitet / grant')], ['job', T('Job', 'Ish')], ['abroad', T('Study abroad', 'Chet elda oʻqish')], ['teacher', T('Teacher bonus', 'Oʻqituvchi ustamasi')], ['other', T('Other', 'Boshqa')]] },
  { k: 'prev', ic: '📝', q: T('Have you taken CEFR before? Your score (optional)', 'Avval CEFR topshirganmisiz? Natijangiz (ixtiyoriy)'), type: 'num', opt: 1 },
];
RV.goal = async function () {
  const me = ME(); if (!me) { store.set('afterLogin', 'goal'); return go('account') }
  app.innerHTML = skel(3);
  if (!(await pmState())) { app.innerHTML = pmLockHTML(T('Personal 1-month plan', 'Shaxsiy 1 oylik reja'), T('Answer a few questions and get a day-by-day plan for a month, with reminders in Telegram every day. This is a Premium feature.', 'Bir nechta savolga javob bering va bir oylik kunma-kun reja oling, har kuni Telegramda eslatib turiladi. Bu Premium imkoniyati.')); return }
  const g = await pmGoal(true), A = Object.assign({ min: '30', days: '6', hour: '19', weak: [] }, g?.answers || {});
  if (g?.hour != null) A.hour = String(g.hour);
  const today = pmToday();
  app.innerHTML = `<form class="pmq" id="pmF"><button type="button" data-go="plan">← ${T('My plan', 'Mening rejam')}</button><h1 style="margin:14px 0 4px">🎯 ${T('Your personal plan', 'Shaxsiy rejangiz')}</h1><p class="note" style="font-size:16px;margin:0">${T('Answer 9 short questions (2 minutes). We build a day-by-day plan for one month.', '9 ta qisqa savolga javob bering (2 daqiqa). Shunga qarab bir oylik kunma-kun reja tuzamiz.')}</p>
  ${PM_Q().map((q, i) => `<div class="card qb" data-k="${q.k}"><h3>${i + 1}. ${q.ic} ${q.q}${q.opt ? ` <span class="note" style="font-weight:400;font-size:14px">(${T('optional', 'ixtiyoriy')})</span>` : ''}</h3>${q.note ? `<p class="note">${q.note}</p>` : ''}
   ${q.type === 'date' ? `<div class="row"><input type="date" id="pmExam" min="${today}" value="${esc(A.exam || '')}" style="max-width:220px"><div class="chips"><button type="button" id="pmNoDate" class="${A.exam === '' || A.exam == null && g ? 'on' : ''}">${T('Not sure yet', 'Hali aniq emas')}</button></div></div>`
      : q.type === 'num' ? `<input id="pmPrev" inputmode="numeric" maxlength="3" placeholder="${T('e.g. 48', 'masalan: 48')}" value="${esc(A.prev || '')}" style="max-width:160px">`
        : `<div class="chips">${q.opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${(q.multi ? (A[q.k] || []).includes(v) : A[q.k] === v) ? 'on' : ''}">${l}</button>`).join('')}</div>`}</div>`).join('')}
  <p class="note" id="pmE" role="alert" style="color:var(--red);min-height:22px;margin-top:10px"></p><button class="pri big" style="width:100%" type="submit">✨ ${T('Build my plan', 'Rejamni tuzish')}</button>${g ? `<p class="note" style="text-align:center">${T('A new plan starts today and replaces the old one.', 'Yangi reja bugundan boshlanadi va eskisining oʻrnini oladi.')}</p>` : ''}</form>`;
  const Q = PM_Q();
  app.querySelectorAll('.qb').forEach(box => {
    const q = Q.find(x => x.k === box.dataset.k);
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      if (q.multi) { const L = A[q.k] = A[q.k] || [], v = b.dataset.v, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); else { if (L.length >= q.multi) L.shift(); L.push(v) } box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', L.includes(x.dataset.v))) }
      else { A[q.k] = A[q.k] === b.dataset.v && q.opt ? '' : b.dataset.v; box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === A[q.k])) }
    });
  });
  const nd = $('#pmNoDate'), ex = $('#pmExam');
  nd.onclick = () => { ex.value = ''; A.exam = ''; nd.classList.add('on') };
  ex.oninput = () => { A.exam = ex.value; nd.classList.toggle('on', !ex.value) };
  $('#pmF').onsubmit = async e => {
    e.preventDefault(); const er = $('#pmE'); A.exam = ex.value || (nd.classList.contains('on') ? '' : null); A.prev = $('#pmPrev').value.replace(/\D/g, '');
    const miss = [A.exam === null && 1, !A.cur && 2, !A.target && 3, !(A.weak || []).length && 4, !A.min && 5, !A.days && 6, !A.hour && 7].filter(Boolean);
    if (miss.length) { er.textContent = T('Please answer question ', 'Iltimos, quyidagi savolga javob bering: ') + miss.join(', '); app.querySelector(`.qb:nth-of-type(${miss[0]})`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
    if (A.exam && A.exam < today) return er.textContent = T('The exam date is in the past.', 'Imtihon sanasi oʻtib ketgan.');
    const btn = e.submitter || $('#pmF button[type=submit]'); btn.disabled = true; btn.textContent = T('Building…', 'Tuzilmoqda…');
    try {
      const B = await bank().catch(() => null), plan = pmGen(A, B);
      PM.goal = await rpc('goal_save', { p_sid: me.sid, p_pin: me.pin, p_answers: A, p_plan: plan, p_hour: +A.hour }); PM.gsid = me.sid;
      store.set('pmNew', 1); go('plan');
    } catch (x) { btn.disabled = false; btn.textContent = T('Build my plan', 'Rejamni tuzish'); er.textContent = /premium/i.test(x.message) ? T('Premium is needed.', 'Premium kerak.') : /function|schema/i.test(x.message) ? T('The plan is not set up yet (premium_setup.sql).', 'Reja hali sozlanmagan (premium_setup.sql).') : x.message }
  };
};

/* ---------- plan generator ---------- */
const pmToday = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
const pmAddDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const PM_LV = ['A1', 'A2', 'B1', 'B2', 'C1'];
const PM_GR = {
  low: ['Present Simple va Present Continuous', 'Past Simple (toʻgʻri va notoʻgʻri feʼllar)', 'Present Perfect va Past Simple farqi', 'Future: will / going to / Present Continuous', 'Comparatives va superlatives', 'Modal verbs: can, must, have to, should', 'Countable / uncountable: much, many, a lot of', 'Articles: a / an / the', 'Prepositions of time and place', 'Zero va First Conditional'],
  mid: ['Second Conditional', 'Third Conditional', 'Passive Voice (barcha zamonlarda)', 'Relative clauses: who, which, that, whose', 'Reported speech', 'Gerund va infinitive (enjoy doing / want to do)', 'Past Perfect va Past Continuous', 'Modals of deduction: must / might / can\'t have', 'Used to / be used to / get used to', 'Linking words: although, however, despite, whereas'],
  high: ['Mixed conditionals', 'Inversion: Not only…, Rarely…, Had I known…', 'Cleft sentences: What I like is…, It was… that…', 'Participle clauses', 'Advanced passive: It is said that…, He is believed to…', 'Wish / If only / I\'d rather', 'Hedging: tend to, it could be argued that…', 'Future Perfect va Future Continuous', 'Noun phrases va nominalisation', 'Emphasis: do / does / did, such / so'],
};
const PM_LI = [
  ['Listening: BBC Learning English «6 Minute English» — 1 epizod tinglang, 5 ta yangi soʻz yozing', 'low'],
  ['Listening: Multilevel Listening testidan 1 qism ishlang, xatolarni skript bilan tekshiring', 'all'],
  ['Listening: TED-Ed videosi (5 daq) — avval subtitrsiz, keyin inglizcha subtitr bilan tinglang', 'all'],
  ['Listening: shadowing — 2 daqiqalik audioni gapma-gap takrorlang', 'all'],
  ['Listening: inglizcha podcast 10 daq — asosiy 3 fikrni yozib oling', 'mid'],
  ['Listening: yangiliklar (BBC / VOA Learning English) — 1 ta xabar, raqam va ismlarni yozing', 'all'],
  ['Listening: Multilevel Listening toʻliq test (vaqt bilan), keyin xatolar tahlili', 'mid'],
];
const PM_WR = [
  ['Writing Task 1.1: doʻstingizga xat (50 soʻz) — yaqinda borgan joyingiz haqida', 'Writing 1.1'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — doʻkonga xizmat sifatidan shikoyat', 'Writing 1.2'],
  ['Writing Part 2: esse (180–200 soʻz) — «Onlayn taʼlim anʼanaviy darslardan yaxshimi?»', 'Writing 2'],
  ['Writing Task 1.1: doʻstingizga xat (50 soʻz) — yangi hobbingiz haqida', 'Writing 1.1'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — kursga yozilish haqida soʻrov', 'Writing 1.2'],
  ['Writing Part 2: esse (180–200 soʻz) — «Yoshlar telefonga juda koʻp vaqt sarflaydimi?»', 'Writing 2'],
  ['Writing: oldingi yozganingizni qayta oʻqing — grammatika, bogʻlovchilar va soʻz sonini tekshiring', 'Writing'],
  ['Writing Part 2: esse (180–200 soʻz) — «Shaharda yashash qishloqdan afzalmi?»', 'Writing 2'],
  ['Writing Task 1.2: rasmiy xat (120–150 soʻz) — mahalla kutubxonasiga taklif', 'Writing 1.2'],
];
function pmGen(A, B) {
  const today = pmToday(), M = Math.max(20, +A.min || 30), per = +A.days || 6;
  let len = 30, toExam = null;
  if (A.exam) { toExam = Math.round((Date.parse(A.exam) - Date.parse(today)) / 864e5); if (toExam >= 3 && toExam < 30) len = toExam }
  const cur = Math.max(0, PM_LV.indexOf(A.cur)), lv = A.cur === '?' ? 2 : cur, weak = A.weak || [];
  const W = { speaking: 2, reading: 1.5, listening: 1.5, writing: 1.5, grammar: 1, vocabulary: .8 };
  weak.forEach(k => { if (W[k] != null) W[k] += 3 });
  const sumW = Object.values(W).reduce((a, b) => a + b, 0), cred = Object.fromEntries(Object.keys(W).map(k => [k, Math.random() * .1]));
  const topics = (B?.topics || []).map(t => ({ id: t.id, name: t.uz || t.en })), gl = lv <= 1 ? PM_GR.low : lv === 2 ? PM_GR.low.slice(4).concat(PM_GR.mid) : lv === 3 ? PM_GR.mid.slice(2).concat(PM_GR.high) : PM_GR.high;
  const lis = PM_LI.filter(x => x[1] === 'all' || (lv <= 2 ? x[1] === 'low' : x[1] === 'mid'));
  const C = { sp: 0, rd: 0, gr: 0, li: 0, wr: 0, vo: 0 }, rdParts = lv <= 1 ? [1, 2, 1, 2, 3] : lv === 2 ? [1, 2, 3, 4, 2, 3] : [3, 4, 5, 4, 5, 2];
  const restDow = per >= 7 ? [] : per === 6 ? [6] : [3, 6];
  const nMain = M <= 20 ? 1 : M <= 45 ? 2 : M <= 75 ? 3 : 4, cardsM = M <= 30 ? 5 : 10, slot = Math.max(10, Math.round((M - cardsM) / nMain / 5) * 5);
  const task = (s, m) => {
    if (s === 'speaking') { const L = Math.max(1, topics.length), t = topics[C.sp % L], p = ['p11', 'p2', 'p3'][(C.sp + Math.floor(C.sp / L)) % 3]; C.sp++; if (!t) return { s, t: 'Speaking: mock qismlari mashqi', m, go: 'practice' }; return { s, t: `Speaking: «${t.name}» — ${{ p11: 'Part 1.1 (3 savol)', p2: 'Part 2 (rasm, 3 savol)', p3: 'Part 3 (for / against)' }[p]}, keyin B2/C1 namuna bilan solishtiring`, m, go: 'topic', id: t.id + '|' + p } }
    if (s === 'reading') { const n = C.rd % 10 + 1, p = rdParts[C.rd % rdParts.length]; C.rd++; return { s, t: `Reading Test ${n} — Part ${p}, xatolaringizning izohini oʻqing`, m, go: 'rtest', id: `${n}|part|${p}` } }
    if (s === 'grammar') { const g = gl[C.gr++ % gl.length], gid = window.grFind && grFind(g); return gid ? { s, t: `Grammar: ${g} — Grammatika boʻlimida dars: qoida, mashqlar, Speaking va Writingda qoʻllash`, m, go: 'gram', id: gid } : { s, t: `Grammar: ${g} — qoidani oʻrganing, 10 ta gap yozing va 3 tasini gapirib ayting`, m } }
    if (s === 'listening') { if (typeof LS === 'undefined') return { s, t: lis[C.li++ % lis.length][0], m }; const lp = lv <= 1 ? [1, 2, 3, 1, 2, 4] : lv === 2 ? [2, 3, 4, 5, 1, 6] : [4, 5, 6, 3, 5, 6], n = C.li % 30 + 1, p = lp[C.li % lp.length]; C.li++; return { s, t: `Listening Test ${n} — Part ${p}, xatolaringizni transkript bilan tekshiring`, m, go: 'ltest', id: `${n}|part|${p}` } }
    if (s === 'writing') return { s, t: PM_WR[C.wr++ % PM_WR.length][0], m };
    const t = topics[(C.vo++ * 3 + 1) % Math.max(1, topics.length)]; return t ? { s: 'vocabulary', t: `Lugʻat: «${t.name}» mavzusidagi 12 ta soʻz — kartochka va test (7/10 dan yuqori)`, m, go: 'topic', id: t.id + '|vocab' } : { s: 'vocabulary', t: 'Lugʻat: 15 ta yangi soʻz va misollar', m };
  };
  const days = [];
  for (let d = 1; d <= len; d++) {
    const date = pmAddDays(today, d - 1), dow = (d - 1) % 7, wk = Math.floor((d - 1) / 7);
    const last = toExam != null && toExam < 30 && d >= len - 1;
    if (last) { days.push({ date, focus: d === len ? T('Day before the exam', 'Imtihon oldidan') : T('Light review', 'Yengil takrorlash'), tasks: d === len ? [{ s: 'review', t: 'Soʻz kartalarini takrorlang va 2 ta Speaking javobini ovoz chiqarib ayting. Erta uxlang!', m: 15, go: 'cards' }] : [{ s: 'review', t: 'Takroriy xatolaringizni koʻrib chiqing va har biridan 1 ta toʻgʻri gap ayting', m: 15, go: 'plan' }, { s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' }] }); continue }
    if (restDow.includes(dow)) { days.push({ date, rest: true, focus: T('Rest day', 'Dam olish'), tasks: [] }); continue }
    const tasks = [];
    const mockDay = dow === (restDow.includes(6) ? 5 : 6) && M >= 30;
    if (mockDay) {
      if (wk % 2 === 0 || M >= 60) tasks.push({ s: 'mock', t: 'Toʻliq Speaking mock (15 daq) — natija va feedback Telegramga keladi', m: 20, go: 'pmock' });
      if (wk % 2 === 1 || M >= 60) { const n = (wk * 3) % 10 + 1; tasks.push({ s: 'mock', t: `Reading Test ${n} — toʻliq mock (60 daq)${M < 60 ? ', vaqtingiz kam boʻlsa 2 kunga boʻling' : ''}`, m: 60, go: 'rtest', id: `${n}|mock` }) }
      tasks.push({ s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' });
      days.push({ date, focus: T('Mock day', 'Mock kuni'), tasks }); continue;
    }
    const used = new Set();
    for (let i = 0; i < nMain; i++) {
      for (const k in cred) cred[k] += W[k];
      const s = Object.keys(cred).filter(k => !used.has(k)).sort((a, b) => cred[b] - cred[a])[0];
      cred[s] -= sumW; used.add(s); tasks.push(task(s, s === 'reading' || s === 'writing' ? Math.max(slot, 20) : slot));
    }
    tasks.push({ s: 'vocabulary', t: 'Bugungi soʻz kartalari', m: cardsM, go: 'cards' });
    days.push({ date, focus: [...used].map(k => PM_SK[k][1]).join(' + '), tasks });
  }
  return { v: 1, len, made: Date.now(), days };
}

/* ---------- goal data ---------- */
async function pmGoal(force) {
  const me = ME(); if (!me || !cloudOn()) return null;
  if (!force && PM.goal !== undefined && PM.gsid === me.sid) return PM.goal;
  try { const r = await rpc('goal_me', { p_sid: me.sid, p_pin: me.pin }); PM.goal = r?.goal || null; PM.bot = r?.bot || null; PM.gsid = me.sid }
  catch (e) { if (/wrong pin/i.test(e.message)) setMe(null); PM.goal = null }
  return PM.goal;
}
const pmDayNo = g => Math.round((Date.parse(g.today) - Date.parse(g.start)) / 864e5) + 1;
const pmDayDone = (g, n) => { const x = g.plan?.days?.[n - 1]; return !!x && x.tasks.length > 0 && x.tasks.every((_, j) => g.done?.[n + ':' + j]) };
const pmDaysDone = g => (g.plan?.days || []).filter((x, i) => x.tasks.length && pmDayDone(g, i + 1)).length;
const pmDateLbl = iso => { const d = new Date(iso + 'T00:00:00Z'); return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') };
const pmStats = g => { let n = 0, d = 0; (g.plan?.days || []).forEach((x, i) => (x.tasks || []).forEach((_, j) => { n++; if (g.done?.[(i + 1) + ':' + j]) d++ })); return { n, d } };
function pmTaskRow(g, day, i, x, ro) {
  /* plans made before the Grammar section have no link: find the lesson from the task text */
  if (x.s === 'grammar' && !x.go && window.grFind) { const gid = grFind(x.t); if (gid) x = Object.assign({}, x, { go: 'gram', id: gid }) }
  const ok = !!g.done?.[day + ':' + i], sk = PM_SK[x.s] || ['•', ''];
  return `<div class="pmtk ${ok ? 'ok' : ''}">${ro ? `<span class="cb" style="display:grid;place-items:center">${ok ? '✅' : '⬜'}</span>` : `<button class="cb" data-tk="${day}:${i}" aria-label="${T('Done', 'Bajarildi')}">${ok ? '✅' : ''}</button>`}<span style="font-size:20px">${sk[0]}</span><span class="tt">${esc(x.t)}</span><span class="tm">${x.m ? x.m + ' ' + T('min', 'daq') : ''}</span>${!ro && x.go ? `<button class="pri" data-pgo2="${esc(x.go)}" data-pid="${esc(x.id || '')}">${T('Open', 'Ochish')}</button>` : ''}</div>`;
}
function pmBindTicks(root, g, redraw) {
  const me = ME();
  root.querySelectorAll('[data-tk]').forEach(b => b.onclick = async () => {
    const k = b.dataset.tk, on = !g.done?.[k], [d, i] = k.split(':').map(Number);
    g.done = Object.assign({}, g.done); if (on) g.done[k] = true; else delete g.done[k]; redraw();
    try { g.done = await rpc('goal_tick', { p_sid: me.sid, p_pin: me.pin, p_day: d, p_i: i, p_on: on }) } catch (e) { alertBox(e.message) }
    if (on) { const day = g.plan.days[d - 1]; if (day && day.tasks.every((_, j) => g.done[d + ':' + j])) alertBox('🎉 ' + T("Today's plan is done. Great work!", 'Bugungi reja bajarildi. Barakalla!')) }
  });
  root.querySelectorAll('[data-pgo2]').forEach(b => b.onclick = () => { try { sessionStorage.setItem('grFrom', b.dataset.pgo2 === 'gram' ? 'plan' : '') } catch (e) { } go(b.dataset.pgo2, b.dataset.pid || undefined) });
}

/* block shown at the top of "My plan" (Premium). Returns html + bind(). */
async function pmPlanBlock() {
  const g = await pmGoal(true);
  if (!g) return { has: false, html: `<div class="pmhero"><span style="font-size:40px">🎯</span><div style="flex:1;min-width:220px"><b>${T('Build your personal 1-month plan', 'Shaxsiy 1 oylik rejangizni tuzing')}</b><p class="note">${T('9 short questions: exam date, level, the hardest parts, time a day. Then a day-by-day plan and daily Telegram reminders.', '9 ta qisqa savol: imtihon sanasi, daraja, eng qiyin qismlar, kunlik vaqt. Keyin kunma-kun reja va har kuni Telegram eslatma.')}</p></div><button class="big prembtn" data-go="goal">✨ ${T('Start', 'Boshlash')}</button></div>`, bind() { } };
  const box = { has: true, html: '<div id="pmBlk"></div>' };
  box.bind = () => {
    const el = $('#pmBlk'); if (!el) return;
    const draw = () => {
      const dn = pmDayNo(g), D = g.plan?.days || [], len = D.length, day = D[dn - 1], st = pmStats(g), A = g.answers || {};
      const exD = A.exam ? Math.round((Date.parse(A.exam) - Date.parse(g.today)) / 864e5) : null;
      const bot = g.bot || PM.bot, link = bot ? `https://t.me/${bot}?start=g_${g.code}` : '';
      let body;
      if (dn > len) body = `<p class="pdone">🏁 ${T('Your plan is finished. Build the next month\'s plan!', 'Rejangiz tugadi. Keyingi oy uchun yangi reja tuzing!')}</p><button class="pri big" data-go="goal">✨ ${T('New plan', 'Yangi reja')}</button>`;
      else if (!day) body = '';
      else if (day.rest && !day.tasks.length) body = `<p class="ptoday">😌 ${T('Rest day today. If you want, review your word cards for 10 minutes.', 'Bugun dam olish kuni. Xohlasangiz, 10 daqiqa soʻz kartalarini takrorlang.')}</p>`;
      else {
        const dd = day.tasks.filter((_, i) => g.done?.[dn + ':' + i]).length, mins = day.tasks.reduce((s, x) => s + (+x.m || 0), 0), all = dd === day.tasks.length, nx = D[dn];
        body = (all ? `<div class="pmfin">🎉 <div><b>${dn}-${T('day completed!', 'kun bajarildi!')}</b><span>${nx ? (nx.rest && !nx.tasks.length ? T('Tomorrow is a rest day.', 'Ertaga dam olish kuni.') : T(`Tomorrow, day ${dn + 1}: `, `Ertaga ${dn + 1}-kun: `) + esc(nx.focus || '')) : T('This was the last day of the plan.', 'Bu rejaning oxirgi kuni edi.')}</span></div></div>`
          : `<p class="ptoday" style="margin-bottom:0">👉 ${T('Today', 'Bugun')} (${dn}-${T('day', 'kun')}, ${pmDateLbl(day.date || g.today)}): <b>${esc(day.focus || '')}</b> · ~${mins} ${T('min', 'daq')} · ${dd}/${day.tasks.length} ✅</p>`)
          + `<div class="pmday">${day.tasks.map((x, i) => pmTaskRow(g, dn, i, x)).join('')}</div>`
          + (all ? '' : `<button class="pri big pmdone" style="width:100%;margin-top:12px">🏁 ${T(`Done: finish day ${dn}`, `Tugatdim: ${dn}-kunni yakunlash`)}</button>`);
      }
      el.innerHTML = `<div class="card pcard" style="border:2px solid var(--plum)"><div class="row"><h2 style="margin:0">🎯 ${T('My monthly plan', 'Oylik rejam')}</h2><span class="sp" style="flex:1"></span><span class="pill rprem" style="background:var(--plum);color:#fff">${Math.min(dn, len)}-${T('day', 'kun')} / ${len}</span></div>
      <p class="note" style="margin:6px 0 8px">${A.cur && A.cur !== '?' ? A.cur + ' → ' : ''}<b>${esc(A.target || '')}</b>${exD != null && exD >= 0 ? ` · ${T('exam in', 'imtihongacha')} <b>${exD} ${T('days', 'kun')}</b>` : ''} · ${T('days completed', 'bajarilgan kunlar')} <b>${pmDaysDone(g)}</b> · ${T('tasks', 'vazifalar')} ${st.d}/${st.n}</p><div class="pmbar"><i style="width:${st.n ? st.d / st.n * 100 : 0}%"></i></div>
      ${body}
      <div class="row" style="margin-top:14px"><button data-go="month">📆 ${T('Whole month', 'Butun oy')}</button><button data-go="goal">✏️ ${T('Change answers', 'Javoblarni oʻzgartirish')}</button></div>
      <div class="pwhy" style="margin-top:12px">${g.linked ? `<p>✈️ ${T('Telegram reminders are on at', 'Telegram eslatma har kuni soat')} <select id="pmHr" style="width:auto;display:inline-block;padding:4px 8px;margin:0 4px">${[6, 7, 8, 9, 10, 12, 14, 15, 17, 18, 19, 20, 21].map(h => `<option value="${h}" ${h === g.hour ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select>${T('', 'da')}. ${g.remind ? '' : '🔕 ' + T('(turned off in the bot)', '(botda oʻchirilgan)')} <button id="pmRm">${g.remind ? T('Turn off', 'Oʻchirish') : T('Turn on', 'Yoqish')}</button></p>`
          : link ? `<p style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:220px">🔔 ${T('Connect the plan bot: every day at', 'Reja botini ulang: har kuni soat')} <b>${String(g.hour).padStart(2, '0')}:00</b> ${T('it sends your tasks.', 'da bugungi vazifalaringizni yuboradi.')}</span><a class="btn pri" id="pmTg" href="${link}" target="_blank" rel="noopener">✈️ ${T('Connect Telegram', 'Telegramga ulash')}</a><button id="pmChk">${T('I pressed Start', 'Start bosdim')}</button></p>`
            : `<p>🔔 ${T('Telegram reminders will be available soon.', 'Telegram eslatmalari tez orada ishga tushadi.')}</p>`}</div></div>`;
      pmBindTicks(el, g, draw);
      const fb = el.querySelector('.pmdone'); if (fb) fb.onclick = async () => { fb.disabled = true; const me = ME(), n = pmDayNo(g), x = g.plan.days[n - 1], todo = x.tasks.map((_, j) => j).filter(j => !g.done?.[n + ':' + j]);
        try { for (const j of todo) g.done = await rpc('goal_tick', { p_sid: me.sid, p_pin: me.pin, p_day: n, p_i: j, p_on: true }); draw(); alertBox('🎉 ' + T(`Day ${n} completed. Well done!`, `${n}-kun bajarildi. Barakalla!`)) } catch (e) { fb.disabled = false; alertBox(e.message) } };
      const tgb = $('#pmTg'); if (tgb) tgb.onclick = e => { if (tgOpen(link)) e.preventDefault() };
      const ck = $('#pmChk'); if (ck) ck.onclick = async () => { await pmGoal(true); Object.assign(g, PM.goal || {}); if (!g.linked) alertBox(T('Not connected yet. Press Start in the bot, then try again.', 'Hali ulanmagan. Botda «Start» ni bosing va qayta urining.')); draw() };
      const me = ME(), hr = $('#pmHr'); if (hr) hr.onchange = async () => { try { Object.assign(g, await rpc('goal_set', { p_sid: me.sid, p_pin: me.pin, p_remind: null, p_hour: +hr.value })); alertBox(T('Saved.', 'Saqlandi.')) } catch (e) { alertBox(e.message) } };
      const rm = $('#pmRm'); if (rm) rm.onclick = async () => { try { Object.assign(g, await rpc('goal_set', { p_sid: me.sid, p_pin: me.pin, p_remind: !g.remind, p_hour: null })); draw() } catch (e) { alertBox(e.message) } };
    };
    draw();
    if (store.get('pmNew', 0)) { try { localStorage.removeItem('mls_pmNew') } catch (e) { } const c = document.createElement('div'); c.className = 'card'; c.style.cssText = 'border:2px solid var(--acc);background:#fdffe0'; c.innerHTML = '<b>🎉 ' + T('Your plan is ready!', 'Rejangiz tayyor!') + '</b> ' + T('Connect Telegram below so the bot reminds you every day.', 'Bot har kuni eslatib turishi uchun pastda Telegramni ulang.'); el.prepend(c) }
  };
  return box;
}

/* ---------- whole month ---------- */
RV.month = async function () {
  const me = ME(); if (!me) return go('account');
  app.innerHTML = skel(4);
  if (!(await pmState())) return go('plan');
  const g = await pmGoal(true); if (!g) return go('goal');
  const draw = () => {
    const dn = pmDayNo(g), D = g.plan?.days || [], st = pmStats(g);
    app.innerHTML = `<div style="max-width:1100px;margin:0 auto"><div class="row" style="justify-content:space-between"><button data-go="plan">← ${T('My plan', 'Mening rejam')}</button><span class="pill">${T('done', 'bajarildi')} ${st.d}/${st.n}</span></div><h1 style="margin:14px 0 4px">📆 ${T('My month', 'Oylik reja')}</h1><div class="pmbar"><i style="width:${st.n ? st.d / st.n * 100 : 0}%"></i></div>
    <div class="pmmonth">${D.map((x, i) => { const n = i + 1, cls = n === dn ? 'cur' : n < dn ? 'past' : '', d = new Date(x.date + 'T00:00:00Z'); return `<div class="card ${cls}"><div class="row"><b>${n}-${T('day', 'kun')}</b><span class="note">${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}</span><span class="sp" style="flex:1"></span>${pmDayDone(g, n) ? `<span class="pill" style="background:#e6f7ef;color:#0b7a4f">✅ ${T('done', 'bajarildi')}</span>` : n < dn && x.tasks.length ? `<span class="pill" style="background:#fff4e0;color:#a35b00">${x.tasks.filter((_, j) => g.done?.[n + ':' + j]).length}/${x.tasks.length}</span>` : ''}${n === dn ? `<span class="pill" style="background:var(--plum);color:#fff;margin-left:4px">${T('today', 'bugun')}</span>` : ''}</div><div class="note" style="margin-top:2px">${esc(x.focus || '')}</div>${x.tasks.length ? `<ul>${x.tasks.map((t, j) => `<li class="${g.done?.[n + ':' + j] ? 'ok' : ''}">${(PM_SK[t.s] || ['•'])[0]} ${esc(t.t)}</li>`).join('')}</ul>` : '<p class="note" style="margin:6px 0 0">😌</p>'}</div>` }).join('')}</div></div>`;
  };
  draw();
};

/* admin 💳 page: plans editor + the plan of each waiting receipt */
(function () {
  const orig = RV.rpay; if (!orig) return;
  RV.rpay = async function () {
    await orig.apply(this, arguments);
    const F = $('#pcF'); if (!F) return;
    await pmState(true); if (!$('#pcF')) return;
    let P = pmPlans().map(p => ({ d: pmD(p), price: p.price }));
    const h = document.createElement('h2'); h.textContent = '📦 ' + T('Premium plans', 'Premium tariflari');
    const box = document.createElement('div'); box.className = 'card';
    F.parentNode.insertBefore(box, F.previousElementSibling); F.parentNode.insertBefore(h, box);
    const draw = () => {
      box.innerHTML = `<p class="note" style="margin-top:0">${T('Students choose one of these. Length is in days: 15 = 15 days, 30 = 1 month, 90 = 3 months. The discount is counted against paying the 30-day price for the same time. ✅ gives the plan\'s days.', 'Oʻquvchi shulardan birini tanlaydi. Muddat kunlarda: 15 = 15 kun, 30 = 1 oy, 90 = 3 oy. Chegirma shu muddatga 30 kunlik narxda toʻlashga nisbatan hisoblanadi. ✅ tarifdagi kunlarni beradi.')}</p>
      <table class="tbl"><tr><th>${T('Days', 'Kun')}</th><th>${T('Price (soʻm)', 'Narx (soʻm)')}</th><th>${T('Discount', 'Chegirma')}</th><th></th></tr>${P.map((p, i) => `<tr><td><input data-k="d" data-i="${i}" inputmode="numeric" value="${p.d}" style="max-width:90px"> <small class="note">${pmLen(p)}</small></td><td><input data-k="price" data-i="${i}" inputmode="numeric" value="${p.price}" style="max-width:160px"></td><td><b style="color:#0b7a4f">${pmDisc(p, P) ? '−' + pmDisc(p, P) + '%' : '–'}</b></td><td>${P.length > 1 ? `<button data-rm="${i}">✕</button>` : ''}</td></tr>`).join('')}</table>
      <div class="row" style="margin-top:10px"><button id="plAdd">+ ${T('Add a plan', 'Tarif qoʻshish')}</button><button class="pri" id="plSave">${T('Save plans', 'Tariflarni saqlash')}</button></div><p class="note" id="plM" style="min-height:22px"></p>`;
      box.querySelectorAll('input[data-k]').forEach(x => x.oninput = () => { P[+x.dataset.i][x.dataset.k] = +x.value.replace(/\D/g, '') || 0; const tr = x.closest('tr'); const p = P[+x.dataset.i]; tr.querySelector('b').textContent = pmDisc(p, P) ? '−' + pmDisc(p, P) + '%' : '–' });
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.splice(+b.dataset.rm, 1); draw() });
      box.querySelector('#plAdd').onclick = () => { P.push({ d: (P[P.length - 1]?.d || 0) + 90, price: 0 }); draw() };
      box.querySelector('#plSave').onclick = async () => { const m = box.querySelector('#plM'); try { const r = await rpc('a_plans_set', { pw: tpw(), p_plans: P }); P = r.map(p => ({ d: pmD(p), price: p.price })); PM.cfg = null; RD.cfg = null; draw(); const mm = box.querySelector('#plM'); mm.style.color = 'var(--ok)'; mm.textContent = '✅ ' + T('Saved.', 'Saqlandi.'); const pp = $('#pc_p'), one = r.find(p => pmD(p) === 30); if (pp && one) pp.value = one.price } catch (x) { m.style.color = 'var(--red)'; m.textContent = /function|schema|no plans/i.test(x.message) ? T('Run new_features.sql in Supabase first.', 'Avval Supabase da new_features.sql ni ishga tushiring.') : x.message } };
    };
    draw();
    try {
      const D = await rpc('a_pay_days', { pw: tpw() });
      document.querySelectorAll('[data-pd$="|1"]').forEach(b => { const id = b.dataset.pd.split('|')[0], d = D[id]; if (!d) return; b.textContent = '✅ ' + T('Confirm', 'Tasdiqlash') + ` (+${d} ${T('days', 'kun')})`; const n = b.closest('.rreq')?.querySelector('p.note'); if (n && !n.querySelector('.pmdisc')) n.insertAdjacentHTML('beforeend', ` · <span class="pmdisc" style="margin:0">📦 ${pmLen({ d })}</span>`) });
    } catch (e) { }
  };
})();

window.pmState = pmState; window.pmTopicLocked = pmTopicLocked; window.pmFbLock = pmFbLock; window.pmPlanBlock = pmPlanBlock; window.pmLockHTML = pmLockHTML; window.pmFreeN = pmFreeN; window.pmFreePhr = pmFreePhr; window.pmIsPrem = pmIsPrem;

/* Telegram mini app: Telegram allows digital goods to be sold inside a mini app only for Stars, so there is no
   card + receipt payment here. The payment steps are replaced by one button that opens the site in the browser. */
(function () {
  const W = () => window.Telegram && Telegram.WebApp, inTg = () => document.body.classList.contains('tg') || !!(W() && W().initData);
  function swap() {
    if (!inTg()) return; const F = document.getElementById('payF'); if (!F || F.dataset.tgout) return; F.dataset.tgout = 1;
    const host = F.closest('.rpay') || F.parentNode;
    host.querySelectorAll('.rcard').forEach(c => { const k = c.closest('.card'); if (k) k.style.display = 'none' });
    F.style.display = 'none';
    const url = location.href.split('#')[0].split('?')[0] + '#rprem';
    const box = document.createElement('div'); box.className = 'card'; box.style.cssText = 'margin-top:16px;border:2px solid var(--plum);text-align:center';
    box.innerHTML = `<div style="font-size:40px">🌐</div><h3 style="margin:6px 0">${T('Buy Premium on the website', 'Premium saytda olinadi')}</h3>
     <p class="note" style="margin:0 0 12px">${T('Payments are not taken inside the Telegram app. Tap the button: CEFRprep opens in your browser. Log in with the same phone number and password and get Premium there. After payment Premium opens here too.', 'Telegram ilovasi ichida toʻlov qabul qilinmaydi. Tugmani bosing: CEFRprep brauzerda ochiladi. Oʻsha telefon raqam va parol bilan kiring va Premiumni oʻsha yerda oling. Toʻlovdan keyin Premium bu yerda ham ochiladi.')}</p>
     <button class="pri big" style="width:100%" type="button" id="pmTgOut">🌐 ${T('Open the website', 'Saytni ochish')}</button>`;
    F.parentNode.insertBefore(box, F);
    box.querySelector('#pmTgOut').onclick = () => { try { W().openLink(url) } catch (e) { window.open(url, '_blank') } };
  }
  function offer() {
    const F = document.getElementById('payF'); if (!F || F.dataset.of || F.style.display === 'none') return; F.dataset.of = 1;
    F.insertAdjacentHTML('beforeend', `<p class="note" style="font-size:13.5px;margin:10px 0 0">${T('By paying you accept the <a href="oferta.html" target="_blank">public offer</a>.', 'Toʻlov qilib, <a href="oferta.html" target="_blank">ommaviy oferta</a> shartlariga rozilik bildirasiz.')}</p>`);
  }
  new MutationObserver(() => { swap(); if (window.SITE === 'prep') offer() }).observe(document.documentElement, { childList: true, subtree: true });
})();
