/* CEFRprep — admin Statistika dashboard (view 'stats'). Loaded on demand by brand/admin.js (not in index.html) the first
   time an admin opens Statistika. 2026-12-14 redesign: one page with tabs (Umumiy · Oʻquvchilar · Pul · Kontent · Marketing · Texnik), "Bugungi ishlar" inbox
   with ready Telegram messages, monthly goal ring, sparklines, count-up / draw-in motion. Reads admin_stats + admin_funnel
   (admin_dashboard.sql, growth_funnel.sql), admin_insights / admin_student / admin_export (admin_insights.sql), admin_grow /
   admin_bcast (grow_features.sql). No new SQL. Uses main-script globals at call time: app, T, esc, rpc, store, go, isT, isAdm, tpw, cloudOn, skel.
   When you change this file, bump AD_SRC ?v= in brand/admin.js. */
(function () {
  /* =====================================================================
     dashboard
     ===================================================================== */
  const css = `
.ad{max-width:1180px;margin:0 auto;--s1:#2f6fd6;--s2:#16a06a;--s3:#d9822b;--s4:#7c5cff;min-width:0}
html[data-pt=dark] .ad{--s1:#5b9cf0;--s2:#34c98a;--s3:#f0a04b;--s4:#a48bff}
.ad h2{margin:0 0 10px;font-size:19px}.ad h3{margin:0 0 10px;font-size:16px;display:flex;align-items:center;gap:8px}.ad h3 .li{color:var(--mut)}
.ad .card{margin:0;min-width:0}.ad .note2{font-size:13px;color:var(--mut)}.ad svg{display:block}
.ad .cow{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -4px;padding:0 4px}
.ad table{width:100%;border-collapse:collapse;font-size:14px}.ad td,.ad th{padding:8px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}.ad tr:last-child td{border-bottom:0}
.ad th{font-size:12px;color:var(--mut);font-weight:600}.ad td.n,.ad th.n{text-align:right;font-variant-numeric:tabular-nums}
.ad .pl{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--soft);margin-left:4px;vertical-align:1px}.ad .pl.am{background:var(--amb-s,#fff3dc);color:var(--amb-d,#b26b00)}
/* hero */
.ad .ahero{position:relative;overflow:hidden;border-radius:var(--r-lg,20px);padding:22px 24px;color:#fff;background:radial-gradient(120% 140% at 100% 0%,rgba(61,220,151,.35),transparent 55%),radial-gradient(90% 120% at 0% 100%,rgba(124,92,255,.45),transparent 60%),linear-gradient(135deg,#0f2a4a,#132f57);box-shadow:var(--sh,0 12px 30px -16px rgba(15,42,74,.4))}
.ad .ahero::after{content:'';position:absolute;inset:-40% -10% auto auto;width:340px;height:340px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.12),transparent);animation:adFloat 9s ease-in-out infinite alternate;pointer-events:none}
@keyframes adFloat{to{transform:translate(-60px,40px) scale(1.15)}}
.ad .ahero h1{color:#fff;font-size:clamp(24px,3vw,34px);margin:0}.ad .ahero .sub{color:rgba(255,255,255,.72);font-size:13px;margin-top:4px}
.ad .ahr{display:flex;gap:16px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;position:relative;z-index:1}
.ad .alive{display:flex;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap}.ad .alive b{font-size:22px;font-variant-numeric:tabular-nums}
.ad .dot{width:10px;height:10px;border-radius:50%;background:#3ddc97;box-shadow:0 0 0 0 rgba(61,220,151,.6);animation:adPulse 1.8s infinite;flex:none}
@keyframes adPulse{70%{box-shadow:0 0 0 10px rgba(61,220,151,0)}100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}}
.ad .avs{display:flex}.ad .avs span{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;color:#0f2a4a;border:2px solid #132f57;margin-left:-8px;background:#3ddc97}.ad .avs span:first-child{margin-left:0}
.ad .avs span:nth-child(2){background:#9fc3ff}.ad .avs span:nth-child(3){background:#ffb547}.ad .avs span:nth-child(4){background:#c9b8ff}.ad .avs span.more{background:rgba(255,255,255,.2);color:#fff}
.ad .actl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ad .seg{display:inline-flex;border-radius:12px;padding:3px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.16)}
.ad .seg button{border:0;border-radius:9px;min-height:40px;padding:4px 12px;background:transparent;box-shadow:none;color:#fff;font-weight:700;font-size:14px}.ad .seg button.on{background:#fff!important;color:#0f2a4a!important}
.ad .hb2{min-height:42px;min-width:42px;border-radius:12px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.16);color:#fff;box-shadow:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;font-weight:700;font-size:14px}
.ad .hb2:hover{background:rgba(255,255,255,.2)}.ad .hb2.spin .li{animation:adSpin .8s linear infinite}@keyframes adSpin{to{transform:rotate(360deg)}}
.ad .young{margin:10px 0 0;font-size:12.5px;color:rgba(255,255,255,.75);position:relative;z-index:1}
/* tabs */
.ad .atabs{position:sticky;top:calc(var(--hdrh,64px) + 6px);z-index:5;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:14px 0 16px;padding:5px;border-radius:16px;background:var(--glass,var(--card));border:1px solid var(--glass-b,var(--line));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:var(--sh-1)}
.ad .atabs::-webkit-scrollbar{display:none}
.ad .atabs button{flex:none;border:0;box-shadow:none;background:transparent;min-height:42px;padding:6px 14px;border-radius:12px;font-weight:700;font-size:14px;color:var(--mut);display:inline-flex;align-items:center;gap:7px;position:relative}
.ad .atabs button.on{background:var(--ink)!important;color:var(--card)!important}html[data-pt=dark] .ad .atabs button.on{background:#fff!important;color:#0f2a4a!important}
.ad .bd{min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;display:inline-grid;place-items:center;line-height:1}.ad .atabs .bd{min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;display:inline-grid;place-items:center;line-height:1}
/* grids */
.ad .kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}@media(max-width:900px){.ad .kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ad .kp.k4{grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:900px){.ad .kp.k4{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ad .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.ad .g21{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px;margin-top:12px}
@media(max-width:900px){.ad .g2,.ad .g21{grid-template-columns:minmax(0,1fr)}}
.ad .sec{margin-top:22px}
/* KPI tiles */
.ad .k{position:relative;overflow:hidden;padding:14px 16px 12px;border-radius:var(--r-md,16px);background:var(--card);border:1px solid var(--line);text-align:left;display:block;width:100%;box-shadow:var(--sh-1);transition:transform .2s var(--ease),box-shadow .2s}
html[data-pt=dark] .ad .k{background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03)),var(--glass,var(--card));border-color:var(--glass-b,var(--line))}
.ad button.k:hover,.ad .k[data-tab]:hover{transform:translateY(-2px);box-shadow:var(--sh)}.ad .k[data-tab]{cursor:pointer}
.ad .k .l{font-size:12.5px;color:var(--mut);font-weight:700;display:flex;align-items:center;gap:6px;min-width:0}.ad .k .l>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ad .k .l .li{font-size:15px}
.ad .k .v{font-size:28px;font-weight:800;line-height:1.15;margin-top:6px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.ad .k .v.sm{font-size:21px}
.ad .k .s{font-size:12.5px;color:var(--mut);margin-top:3px}.ad .k svg.sp{position:absolute;right:12px;bottom:12px;width:38%!important;max-width:130px;height:36px!important;opacity:.9}
.ad .k .ic{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;font-size:16px;background:var(--soft)}
.ad .dl{font-size:11.5px;font-weight:800;padding:2px 7px;border-radius:999px;margin-left:8px;vertical-align:5px;letter-spacing:0;white-space:nowrap}.ad .dl.up{background:var(--mint-s,#e2f8ee);color:var(--mint-d,#16a06a)}.ad .dl.dn{background:rgba(229,72,77,.12);color:var(--red,#e5484d)}
.ad .k.amb .v{color:var(--amb-d,#b26b00)}html[data-pt=dark] .ad .k.amb .v{color:var(--amb,#ffb547)}
/* inbox */
.ad .ibx{display:flex;flex-direction:column;gap:8px}
.ad .it{border:1px solid var(--line);border-radius:14px;background:var(--card2,var(--card));overflow:hidden;transition:opacity .3s}
.ad .it>summary{list-style:none;display:flex;align-items:center;gap:12px;padding:11px 12px;cursor:pointer;min-height:52px}.ad .it>summary::-webkit-details-marker{display:none}
.ad .it .ii{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-size:18px;flex:none}
.ad .it .tt{flex:1;min-width:0}.ad .it .tt b{display:block;font-size:14.5px}.ad .it .tt small{display:block;color:var(--mut);font-size:12.5px;margin-top:1px}
.ad .it .cn{font-weight:800;font-size:15px;min-width:30px;height:30px;padding:0 8px;border-radius:999px;display:grid;place-items:center;background:var(--soft);font-variant-numeric:tabular-nums}
.ad .it .chev{transition:transform .25s var(--ease);color:var(--mut)}.ad .it[open] .chev{transform:rotate(90deg)}
.ad .it.done{opacity:.5}.ad .it.done .cn{background:var(--mint-s);color:var(--mint-d)}
.ad .it .bd2{padding:0 12px 12px;animation:adIn .3s var(--ease)}
.ad .pp{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--line);font-size:14px;flex-wrap:wrap}.ad .pp .nm{flex:1;min-width:120px}.ad .pp .nm small{display:block;color:var(--mut);font-size:12px}
.ad .pp a.sm,.ad .pp button.sm{min-height:40px;padding:4px 10px;font-size:13px;display:inline-flex;align-items:center;gap:5px;border-radius:10px;text-decoration:none}
.ad .ibf{display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:8px;flex-wrap:wrap}
.ad .t-red{background:rgba(229,72,77,.12);color:var(--red)}.ad .t-amb{background:var(--amb-s,#fff3dc);color:var(--amb-d,#b26b00)}.ad .t-mint{background:var(--mint-s);color:var(--mint-d)}.ad .t-blue{background:rgba(47,111,214,.12);color:var(--s1)}.ad .t-vio{background:var(--vio-s,rgba(124,92,255,.14));color:var(--s4)}
html[data-pt=dark] .ad .t-amb{color:var(--amb,#ffb547)}
.ad .clean{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:18px 8px}
/* goal ring + funnel */
.ad .ring{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.ad .ring svg{width:116px;height:116px;flex:none;transform:rotate(-90deg)}
.ad .ring .rv{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}.ad .ring circle.on{transition:stroke-dashoffset 1.2s var(--ease)}
.ad .fun{display:flex;flex-direction:column;gap:6px}.ad .fun .fs{position:relative;border-radius:10px;padding:8px 12px;color:#fff;font-size:13.5px;display:flex;justify-content:space-between;gap:8px;margin:0 auto;min-width:46%;transition:width .9s var(--ease)}
.ad{--fs4:#0e7a50}html[data-pt=dark] .ad{--fs4:var(--s2)}.ad .fun .fs{color:#fff}html[data-pt=dark] .ad .fun .fs{color:#0f2a4a}.ad .fun .fs b{font-variant-numeric:tabular-nums}.ad .fun .fs span{opacity:.85}
/* charts */
.ad .ch{position:relative}.ad .ch svg{width:100%;height:auto;overflow:visible}
.ad .pfun{list-style:none;margin:0;padding:0;display:grid;gap:8px}.ad .pfun li{display:grid;grid-template-columns:26px minmax(0,1.3fr) minmax(60px,1fr) auto 40px;align-items:center;gap:8px;font-size:14px}.ad .pfi svg{width:18px;height:18px;color:var(--mut)}.ad .pft{min-width:0}.ad .pfb{height:10px;border-radius:99px;background:var(--soft);overflow:hidden}.ad .pfb i{display:block;height:100%;border-radius:99px;background:var(--amb,#ffb547)}.ad .pfun b{text-align:right}.ad .pfun small{color:var(--mut);text-align:right}
@media(max-width:560px){.ad .pfun li{grid-template-columns:22px minmax(0,1fr) auto 36px}.ad .pfb{grid-column:2/-1;grid-row:2}}
.ad .tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--card);font-size:12.5px;padding:6px 10px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-110%);display:none;z-index:2}
.ad .lg{display:flex;gap:16px;font-size:12.5px;color:var(--mut);margin-bottom:6px;flex-wrap:wrap}.ad .lg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}
.ad .hb{display:grid;grid-template-columns:minmax(80px,150px) minmax(0,1fr) auto;gap:9px 10px;align-items:center;font-size:14px}
.ad .hb .b{height:10px;border-radius:999px;background:linear-gradient(90deg,var(--s1),color-mix(in srgb,var(--s1) 60%,var(--s4)));min-width:3px;width:0;transition:width .8s var(--ease)}
.ad .hb .tr{background:var(--soft);border-radius:999px}.ad .hb .n{font-variant-numeric:tabular-nums;font-weight:700;text-align:right;white-space:nowrap}
.ad .hm{display:grid;grid-template-columns:24px repeat(24,minmax(0,1fr));gap:2px;font-size:10px;color:var(--mut)}.ad .hm div{height:15px;border-radius:3px}.ad .hm .x{text-align:center;height:auto}
.ad .mb{display:flex;align-items:flex-end;gap:10px;height:170px;padding-top:18px}.ad .mb .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:12px;color:var(--mut);min-width:0}
.ad .mb .bar{width:100%;max-width:52px;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,var(--s2),color-mix(in srgb,var(--s2) 55%,var(--s1)));min-height:3px;position:relative;transform-origin:bottom;transition:transform .8s var(--ease)}
.ad .mb .bar.cur{background:linear-gradient(180deg,var(--amb,#ffb547),var(--s3))}.ad .mb .bar b{position:absolute;top:-17px;left:50%;transform:translateX(-50%);font-size:11px;color:var(--ink);white-space:nowrap}
.ad .co td,.ad .co th{text-align:center;font-variant-numeric:tabular-nums}.ad .co td:first-child,.ad .co th:first-child{text-align:left}.ad{--coh-ink:#fff}html[data-pt=dark] .ad{--coh-ink:#04140d}.ad .co td.c{border-radius:6px;font-weight:700;border:2px solid var(--card)}
.ad .tw{display:flex;flex-wrap:wrap;gap:4px}.ad .tw span{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--soft);font-variant-numeric:tabular-nums}
/* podium */
.ad .apod{display:flex;align-items:flex-end;justify-content:center;gap:10px;margin:6px 0 12px}.ad .apod>div{flex:1;max-width:120px;text-align:center;font-size:13px}
.ad .apod .apst{border-radius:12px 12px 4px 4px;display:grid;place-items:center;font-weight:800;font-size:20px;color:#0f2a4a;margin-top:6px;transform-origin:bottom;animation:adGrow .7s var(--ease) both}
.ad .apod .apav{width:44px;height:44px;border-radius:50%;margin:0 auto 4px;display:grid;place-items:center;font-weight:800;background:var(--soft);font-size:15px}
@keyframes adGrow{from{transform:scaleY(0)}}
/* finder + profiles */
.ad .find{display:flex;gap:8px;flex-wrap:wrap}.ad .find input{flex:1 1 220px;min-width:0;min-height:46px}@media(max-width:600px){.ad .find input{flex-basis:100%}.ad .find button{flex:1}}
.ad .pr{border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:10px;background:var(--card)}.ad .pr .kp{margin-top:10px;grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:600px){.ad .pr .kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ad .pr .k{padding:10px 12px}.ad .pr .k .v{font-size:19px}.ad .chip2{display:inline-block;font-size:12px;padding:2px 9px;border-radius:999px;background:var(--soft);margin:2px 4px 2px 0}
.ad details.pr>summary{list-style:none;cursor:pointer}.ad details.pr>summary::-webkit-details-marker{display:none}.ad .tl{font-size:13px}.ad .tl td{padding:4px 6px}
.ad a.tgi{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:10px;font-size:17px}.ad a.tgi:hover{background:var(--soft)}.ad .alv{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--mint-d);margin-right:6px;vertical-align:1px}
/* motion */
.ad .pane{animation:adIn .35s var(--ease) both}.ad .pane>*{animation:adIn .45s var(--ease) both}.ad .pane>*:nth-child(2){animation-delay:.05s}.ad .pane>*:nth-child(3){animation-delay:.1s}.ad .pane>*:nth-child(4){animation-delay:.15s}.ad .pane>*:nth-child(n+5){animation-delay:.2s}
@keyframes adIn{from{opacity:0;transform:translateY(10px)}}
.ad .draw{stroke-dasharray:var(--len);stroke-dashoffset:var(--len);animation:adDraw 1.1s var(--ease) forwards}@keyframes adDraw{to{stroke-dashoffset:0}}
.ad .area{opacity:0;animation:adFade .8s .5s forwards}@keyframes adFade{to{opacity:1}}
.ad .bcast textarea{width:100%;min-height:96px}
@media(max-width:600px){.ad .seg button{padding:4px 9px}.ad .dl{font-size:10.5px;padding:1px 5px}.ad .ahero{padding:18px 16px;border-radius:18px}.ad .k{padding:12px 13px 10px}.ad .k .v{font-size:23px}.ad .k .v.sm{font-size:17px}.ad .k .sp{display:none}.ad .hb{grid-template-columns:minmax(70px,110px) minmax(0,1fr) auto;font-size:13px}.ad td,.ad th{padding:7px 5px}.ad table{font-size:13px}.ad .ring svg{width:92px;height:92px}}
@media(prefers-reduced-motion:reduce){.ad *,.ad *::after{animation:none!important;transition:none!important}.ad .draw{stroke-dashoffset:0}.ad .area{opacity:1}}
.ad .akpi{margin:14px 0 0}.ad .akh{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.ad .akh h3{margin:0}
.ad .kseg{display:inline-flex;border-radius:12px;padding:3px;background:var(--soft);border:1px solid var(--line)}.ad .kseg button{border:0;border-radius:9px;min-height:40px;min-width:64px;padding:4px 12px;background:transparent;box-shadow:none;color:var(--mut);font-weight:700;font-size:13px}
.ad .kseg button.on{background:var(--ink)!important;color:var(--card)!important}html[data-pt=dark] .ad .kseg button.on{background:#fff!important;color:#0f2a4a!important}
.ad .k5{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}@media(max-width:1000px){.ad .k5{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:560px){.ad .k5{grid-template-columns:repeat(2,minmax(0,1fr))}.ad .k5>.k:last-child{grid-column:1/-1}}
.ad .k5 .k{box-shadow:none}.ad .k5 .k .v{font-size:24px}.ad .k5 .k .v.sm{font-size:18px}@media(max-width:600px){.ad .k5 .k .v{font-size:21px}.ad .k5 .k .v.sm{font-size:16px}}.ad .akpi .note2.foot{margin:10px 0 0;font-size:12px}
html.mlite .ad *,html.mlite .ad *::after{animation:none!important;transition:none!important}html.mlite .ad .draw{stroke-dashoffset:0}html.mlite .ad .area{opacity:1}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- small helpers ---------- */
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('mlite');
  const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const som = n => fmt(n) + ' soʻm';
  const short = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + ' ming' : fmt(n);
  const tz = s => new Date(new Date(s).getTime() + 5 * 3600e3); /* Tashkent = UTC+5, no DST */
  const z2 = n => String(n).padStart(2, '0');
  const dt = s => { if (!s) return '—'; const x = tz(s); return `${z2(x.getUTCDate())}.${z2(x.getUTCMonth() + 1)} ${z2(x.getUTCHours())}:${z2(x.getUTCMinutes())}` };
  const dd = s => { if (!s) return '—'; const x = tz(s); return `${z2(x.getUTCDate())}.${z2(x.getUTCMonth() + 1)}.${String(x.getUTCFullYear()).slice(2)}` };
  const dm = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) : '—';
  const ago = s => { if (!s) return '—'; const m = Math.round((Date.now() - new Date(s)) / 60e3); return m < 1 ? T('now', 'hozir') : m < 60 ? m + ' ' + T('min ago', 'daq oldin') : m < 1440 ? Math.round(m / 60) + ' ' + T('h ago', 'soat oldin') : Math.round(m / 1440) + ' ' + T('d ago', 'kun oldin') };
  const daysTo = s => Math.ceil((new Date(s) - Date.now()) / 864e5);
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const delta = (a, b) => { if (!b) return ''; const p = Math.round((a - b) / b * 100); return p ? `<span class="dl ${p > 0 ? 'up' : 'dn'}">${p > 0 ? '↑' : '↓'} ${Math.abs(p)}%</span>` : '' };
  const tgA = (ph, lbl) => ph ? `<a${lbl ? ' class="tgi" aria-label="Telegram"' : ''} href="https://t.me/+${esc(ph)}" target="_blank" rel="noopener">${lbl || '+' + esc(ph)}</a>` : '';
  const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const none = (t) => `<div class="clean">${window.prepPrepi ? prepPrepi('think', 54) : ''}<p class="note2" style="margin:0">${t || T('No data yet.', 'Hali maʼlumot yoʻq.')}</p></div>`;
  const XP = { 'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>', copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>', bug: '<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>', activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>' };
  const I = (n, c) => XP[n] ? `<svg class="li${c ? ' ' + c : ''}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${XP[n]}</svg>` : (window.LI ? LI(n, c) : '');
  const SITE_URL = () => location.origin + location.pathname.replace(/index\.html$/, '');

  const PAGES = () => ({ home: T('Home / dashboard', 'Bosh sahifa'), reading: 'Reading', rtest: 'Reading · test', rpart: 'Reading · part', listening: 'Listening', ltest: 'Listening · test', lpart: 'Listening · part', writing: 'Writing', wtest: 'Writing · test', wtask: 'Writing · task', wtpl: T('Writing templates', 'Writing shablonlar'), wdrill: T('Writing drills', 'Writing mashqlar'), whist: T('Writing history', 'Writing tarixi'), learn: T('Speaking practice', 'Speaking mashq'), topic: T('Speaking topic', 'Speaking mavzu'), pmock: T('Speaking self mock', 'Speaking mock'), vocab: T('Vocabulary', 'Soʻz boyligi'), articles: T('Articles', 'Maqolalar'), article: T('Article', 'Maqola'), grammar: T('Grammar', 'Grammatika'), gram: T('Grammar lesson', 'Grammatika dars'), words: T('My words', 'Lugʻatim'), cards: T('Word cards', 'Soʻz kartalari'), score: T('My level', 'Darajam'), level: T('Level test', 'Daraja testi'), mistakes: T('Mistake book', 'Xato daftari'), today: T("Today's 20 minutes", 'Bugungi 20 daqiqa'), plan: T('My plan', 'Mening rejam'), goal: T('Monthly plan', 'Oylik reja'), month: T('Monthly plan', 'Oylik reja'), leaders: T('Leaderboard', 'Reyting'), premium: 'Premium', rprem: T('Premium payment', 'Premium toʻlov'), account: T('Log in / account', 'Kirish / akkaunt'), demo: 'Demo', shadow: 'Shadowing', news: T('News', 'Yangiliklar'), welcome: T('Onboarding', 'Tanishuv'), centers: T('Learning centres', 'Markazlar sahifasi'), cert: T('Certificate', 'Sertifikat'), certs: T('My certificates', 'Sertifikatlarim'), weekly: T('Weekly mock', 'Hafta mocki'), duel: T('Duel', 'Duel'), hw: T('Homework', 'Uyga vazifa'), f_signup_lvl: T('Sign-up → level test', 'Roʻyxatdan oʻtib → daraja testi'), f_share_img: T('Result picture made', 'Natija rasmi olindi'), f_share_ok: T('Result shared', 'Natija ulashildi'), f_share_tg: T('Result shared in Telegram', 'Natija Telegramda ulashildi') });
  const KN = () => ({ reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: T('Speaking practice', 'Speaking mashq'), mock: 'Speaking mock', cards: T('Word cards', 'Soʻz kartalari'), srs: T('Word cards', 'Soʻz kartalari'), article: T('Articles', 'Maqolalar'), grammar: T('Grammar', 'Grammatika'), mbook: T('Mistake book', 'Xato daftari'), words: T('Words', 'Soʻzlar'), hwitem: T('Homework', 'Uy vazifa'), pay: T('Payment', 'Toʻlov'), topic: 'Speaking', quiz: 'Speaking quiz', mfix: T('Mistake fix', 'Xato tuzatish') });
  const SRCN = () => ({ direct: T('Direct / link', 'Toʻgʻridan-toʻgʻri'), instagram: 'Instagram', telegram: 'Telegram', tgapp: T('Telegram mini app', 'Telegram mini app'), google: 'Google', yandex: 'Yandex', facebook: 'Facebook', youtube: 'YouTube', other: T('Other sites', 'Boshqa saytlar'), admin: T('Admin message', 'Admin xabari'), ...(window.SRC_TAGS ? SRC_TAGS() : {}) });
  const ADMIN_PAGES = ['stats', 'teacher', 'settings', 'review', 'history', 'rpay', 'rres', 'lres', 'wteach', 'hwadm', 'hwst', 'hwrep', 'hwrs'];

  /* ---------- charts ---------- */
  function hbars(rows, color) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="hb">${rows.map(([l, n, sub]) => `<span>${esc(l)}</span><div class="tr"><div class="b" data-w="${Math.max(1.5, n / max * 100)}"${color ? ` style="background:${color}"` : ''}></div></div><span class="n">${fmt(n)}${sub ? `${/^%/.test(sub) ? '' : ' '}<span class="note2" style="font-weight:500">${sub}</span>` : ''}</span>`).join('')}</div>`;
  }
  function spark(vals, color) {
    if (!vals || vals.length < 2) return '';
    const W = 120, H = 34, max = Math.max(1, ...vals), min = Math.min(...vals), r = max - min || 1;
    const p = vals.map((v, i) => [(i / (vals.length - 1) * W).toFixed(1), (H - 3 - (v - min) / r * (H - 6)).toFixed(1)]);
    const d = 'M' + p.map(q => q.join(' ')).join('L'), id = 'sg' + Math.random().toString(36).slice(2, 7);
    return `<svg class="sp" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path class="area" d="${d}L${W} ${H}L0 ${H}Z" fill="url(#${id})"/><path class="draw" d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  const adW = () => matchMedia('(max-width: 600px)').matches ? 380 : matchMedia('(max-width: 900px)').matches ? 560 : 760;
  function lineChart(D) {
    if (!D.length) return none();
    const W = adW(), H = W < 500 ? 260 : 240, L = 36, R = 16, Tp = 14, B = 26, w = W - L - R, h = H - Tp - B, n = D.length;
    const max = Math.max(4, ...D.map(d => Math.max(d.v, d.a)));
    const nice = (() => { const s = Math.pow(10, Math.floor(Math.log10(max))), m = max / s; return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * s })();
    const x = i => L + (n <= 1 ? w / 2 : i / (n - 1) * w), y = v => Tp + h - v / nice * h;
    const path = k => D.map((d, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d[k]).toFixed(1)).join('');
    const area = k => path(k) + `L${x(n - 1).toFixed(1)} ${Tp + h}L${x(0).toFixed(1)} ${Tp + h}Z`;
    const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${L + w}" y1="${y(nice * f)}" y2="${y(nice * f)}" stroke="var(--line)" stroke-dasharray="${f ? '3 4' : ''}"/><text x="${L - 6}" y="${y(nice * f) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${fmt(nice * f)}</text>`).join('');
    const step = Math.ceil(n / 8), lab = D.map((d, i) => (i % step === 0 && n - 1 - i >= step / 2) || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${dm(d.d)}</text>` : '').join('');
    return `<div class="lg"><span><i style="background:var(--s1)"></i>${T('Visitors (devices)', 'Tashrif buyuruvchilar')}</span><span><i style="background:var(--s2)"></i>${T('Active students', 'Faol oʻquvchilar')}</span><span><i style="background:var(--s4)"></i>${T('New sign-ups', 'Yangi roʻyxat')}</span></div>
     <div class="ch" id="adLine"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Daily visitors and active students', 'Kunlik tashriflar va faol oʻquvchilar')}">
      <defs><linearGradient id="adGv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--s1)" stop-opacity=".25"/><stop offset="1" stop-color="var(--s1)" stop-opacity="0"/></linearGradient><linearGradient id="adGa" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--s2)" stop-opacity=".22"/><stop offset="1" stop-color="var(--s2)" stop-opacity="0"/></linearGradient></defs>
      ${grid}${lab}<path class="area" d="${area('v')}" fill="url(#adGv)"/><path class="area" d="${area('a')}" fill="url(#adGa)"/>
      <path class="draw" d="${path('v')}" fill="none" stroke="var(--s1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path class="draw" d="${path('a')}" fill="none" stroke="var(--s2)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path class="draw" d="${path('n')}" fill="none" stroke="var(--s4)" stroke-width="1.8" stroke-dasharray="0" stroke-linejoin="round"/>
      <line id="adX" x1="0" x2="0" y1="${Tp}" y2="${Tp + h}" stroke="var(--mut)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>
      <circle id="adC1" r="5" fill="var(--s1)" stroke="var(--card)" stroke-width="2" visibility="hidden"/><circle id="adC2" r="5" fill="var(--s2)" stroke="var(--card)" stroke-width="2" visibility="hidden"/>
      <rect x="${L}" y="${Tp}" width="${w}" height="${h}" fill="transparent" id="adHit"/></svg><div class="tip" id="adTip"></div></div>`;
  }
  function bindLine(D) {
    const box = document.getElementById('adLine'); if (!box || !D.length) return;
    const svg = box.querySelector('svg'), hit = box.querySelector('#adHit'), xl = box.querySelector('#adX'), tip = box.querySelector('#adTip'), c1 = box.querySelector('#adC1'), c2 = box.querySelector('#adC2');
    const W = adW(), H = W < 500 ? 260 : 240, L = 36, R = 16, Tp = 14, B = 26, w = W - L - R, h = H - Tp - B, n = D.length;
    const max = Math.max(4, ...D.map(d => Math.max(d.v, d.a))), nice = (() => { const s = Math.pow(10, Math.floor(Math.log10(max))), m = max / s; return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * s })(), y = v => Tp + h - v / nice * h;
    const move = e => {
      const r = svg.getBoundingClientRect(), px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * W;
      const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / w * (n - 1)))), xx = L + (n <= 1 ? w / 2 : i / (n - 1) * w), d = D[i];
      xl.setAttribute('x1', xx); xl.setAttribute('x2', xx); xl.setAttribute('visibility', 'visible');
      c1.setAttribute('cx', xx); c1.setAttribute('cy', y(d.v)); c2.setAttribute('cx', xx); c2.setAttribute('cy', y(d.a)); c1.setAttribute('visibility', 'visible'); c2.setAttribute('visibility', 'visible');
      tip.style.display = 'block'; tip.style.left = Math.min(Math.max(xx / W * r.width, 90), r.width - 90) + 'px'; tip.style.top = '18px';
      tip.innerHTML = `<b>${dm(d.d)}</b> · ${T('visitors', 'tashrif')} ${fmt(d.v)} · ${T('active', 'faol')} ${fmt(d.a)} · ${T('new', 'yangi')} ${fmt(d.n)}`;
    };
    const out = () => { [xl, c1, c2].forEach(e => e.setAttribute('visibility', 'hidden')); tip.style.display = 'none' };
    hit.addEventListener('mousemove', move); hit.addEventListener('touchstart', move, { passive: true }); hit.addEventListener('touchmove', move, { passive: true }); hit.addEventListener('mouseleave', out); hit.addEventListener('touchend', () => setTimeout(out, 1500));
  }
  function heat(H) {
    const m = {}; let max = 1; for (const [dw, hr, n] of H) { m[dw + ':' + hr] = n; max = Math.max(max, n) }
    const days = [T('Mon', 'Du'), T('Tue', 'Se'), T('Wed', 'Ch'), T('Thu', 'Pa'), T('Fri', 'Ju'), T('Sat', 'Sh'), T('Sun', 'Ya')];
    let h = `<div class="hm"><span></span>${Array.from({ length: 24 }, (_, i) => `<span class="x">${i % 3 === 0 ? i : ''}</span>`).join('')}`;
    for (let d = 1; d <= 7; d++) { h += `<span>${days[d - 1]}</span>`; for (let i = 0; i < 24; i++) { const n = m[d + ':' + i] || 0; h += `<div title="${days[d - 1]} ${i}:00 — ${n}" style="background:${n ? `color-mix(in srgb,var(--s1) ${Math.round(12 + n / max * 88)}%,var(--card))` : 'var(--soft)'}"></div>` } }
    return h + '</div>';
  }
  function bestHours(H) {
    const byH = Array(24).fill(0); for (const [, hr, n] of H) byH[hr] += n;
    return byH.map((n, h) => [h, n]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]).sort((a, b) => a - b);
  }
  function cohorts(C) {
    if (!C.some(c => c.n)) return none();
    const cell = (p, n) => { if (p == null) return '<td></td>'; const v = pct(p, n); return `<td class="c" title="${p}/${n}" style="background:color-mix(in srgb,var(--s2) ${Math.round(8 + v * .85)}%,var(--card));${v > 50 ? 'color:var(--coh-ink)' : ''}">${n ? v + '%' : '—'}</td>` };
    return `<div class="cow"><table class="co"><tr><th>${T('Joined (week of)', 'Qoʻshilgan hafta')}</th><th>${T('people', 'kishi')}</th><th>${T('wk 1', '1-hafta')}</th><th>2</th><th>3</th><th>4</th><th>5</th></tr>${C.map(c => `<tr><td>${dm(c.w)}</td><td>${c.n}</td>${(c.r || []).map(p => cell(p, c.n)).join('')}</tr>`).join('')}</table></div>`;
  }
  function months(M) {
    if (!M.length) return none();
    const max = Math.max(1, ...M.map(m => m.sum)), MN = T('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec', 'Yan Fev Mar Apr May Iyn Iyl Avg Sen Okt Noy Dek').split(' '), cur = new Date().toISOString().slice(0, 7);
    return `<div class="mb">${M.map(m => `<div class="c"><div class="bar${m.m === cur ? ' cur' : ''}" style="height:${Math.max(1.5, m.sum / max * 100)}%" title="${som(m.sum)} · ${T('new', 'yangi')} ${m.new} · ${T('renewed', 'uzaytirgan')} ${m.ren}"><b>${m.sum ? short(m.sum).replace(' mln', 'M').replace(' ming', 'k') : '0'}</b></div><div style="margin-top:5px">${MN[+m.m.slice(5) - 1]}</div><div style="font-size:11px">${m.new}+${m.ren}</div></div>`).join('')}</div>`;
  }
  function trendChart(D) {
    const W = 760, H = 220, L = 34, R = 16, Tp = 12, B = 24, w = W - L - R, h = H - Tp - B, n = D.length;
    const x = i => L + (n <= 1 ? w / 2 : i / (n - 1) * w), y = v => Tp + h - v / 100 * h;
    const S = [['r', 'var(--s1)', 'Reading %'], ['l', 'var(--s2)', 'Listening %'], ['w', 'var(--s3)', 'Writing (/75 → %)']];
    const val = (d, k) => d[k] == null ? null : k === 'w' ? Math.round(d.w / 75 * 100) : d[k];
    const path = k => { let p = '', on = false; D.forEach((d, i) => { const v = val(d, k); if (v == null) { on = false; return } p += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); on = true }); return p };
    const dots = (k, c) => D.map((d, i) => { const v = val(d, k); return v == null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${c}"><title>${dm(d.d)}: ${v}%</title></circle>` }).join('');
    const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${L + w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${v}</text>`).join('');
    const lab = D.map((d, i) => i % 2 === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${dm(d.d)}</text>` : '').join('');
    return `<div class="lg">${S.map(s => `<span><i style="background:${s[1]}"></i>${s[2]}</span>`).join('')}</div><div class="ch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Average results by week', 'Haftalik oʻrtacha natijalar')}">${grid}${lab}${S.map(s => `<path class="draw" d="${path(s[0])}" fill="none" stroke="${s[1]}" stroke-width="2.2" stroke-linejoin="round"/>${dots(s[0], s[1])}`).join('')}</svg></div>`;
  }

  /* ---------- motion: count-up, bars, line draw ---------- */
  function play(root) {
    root.querySelectorAll('.draw').forEach(p => { try { p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1) } catch (e) { p.classList.remove('draw') } });
    const bars = root.querySelectorAll('.hb .b[data-w]'), go2 = () => bars.forEach((b, i) => { b.style.transitionDelay = Math.min(i * 40, 400) + 'ms'; b.style.width = b.dataset.w + '%' });
    if (calm()) go2(); else requestAnimationFrame(() => requestAnimationFrame(go2));
    root.querySelectorAll('.mb .bar').forEach((b, i) => { if (calm()) return; b.style.transform = 'scaleY(0)'; b.style.transitionDelay = i * 60 + 'ms'; requestAnimationFrame(() => requestAnimationFrame(() => b.style.transform = '')) });
    root.querySelectorAll('[data-cnt]').forEach(el => {
      const to = +el.dataset.cnt || 0, suf = el.dataset.suf || '';
      if (calm() || to < 3) { el.textContent = fmt(to) + suf; return }
      const t0 = performance.now(), dur = 900;
      const tick = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e) + suf; if (k < 1) requestAnimationFrame(tick) };
      requestAnimationFrame(tick);
    });
    root.querySelectorAll('.ring circle.on').forEach(c => { const o = c.dataset.off; if (calm()) { c.style.strokeDashoffset = o; return } requestAnimationFrame(() => requestAnimationFrame(() => c.style.strokeDashoffset = o)) });
    root.querySelectorAll('.fun .fs[data-w]').forEach(f => { if (calm()) { f.style.width = f.dataset.w + '%'; return } f.style.width = '46%'; requestAnimationFrame(() => requestAnimationFrame(() => f.style.width = f.dataset.w + '%')) });
  }
  const cnt = (n, suf) => `<span data-cnt="${Math.round(+n || 0)}"${suf ? ` data-suf="${suf}"` : ''}>${fmt(n)}${suf || ''}</span>`;

  /* ---------- "today's jobs" inbox: who to write to, with a ready message ---------- */
  const DONE_KEY = () => 'adDone_' + new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const doneSet = () => new Set(store.get(DONE_KEY(), []) || []);
  const MSG = {
    exp: (p) => T(`Hi ${first(p.name)}! Your CEFRprep Premium ends on ${dd(p.until)}. Renew it so your preparation doesn't stop: ${SITE_URL()}#premium`, `Assalomu alaykum, ${first(p.name)}! CEFRprep Premium ${dd(p.until)} da tugaydi. Tayyorgarlik toʻxtab qolmasligi uchun uzaytirib qoʻying: ${SITE_URL()}#premium`),
    lap: (p) => T(`Hi ${first(p.name)}! Your Premium ended a few days ago. New tests were added this week. Shall we continue? ${SITE_URL()}#premium`, `Assalomu alaykum, ${first(p.name)}! Premium tugaganiga bir necha kun boʻldi. Shu hafta yangi testlar qoʻshildi. Davom ettiramizmi? ${SITE_URL()}#premium`),
    quiet: (p) => T(`Hi ${first(p.name)}! We missed you on CEFRprep. Today's 20-minute plan is ready for you: ${SITE_URL()}#today`, `Assalomu alaykum, ${first(p.name)}! Sizni CEFRprep’da sogʻindik. Bugungi 20 daqiqalik reja tayyor: ${SITE_URL()}#today`),
    exam: (p) => T(`${first(p.name)}, ${daysTo(p.exam)} days left until your exam! Try a full mock today to see where you are: ${SITE_URL()}#weekly`, `${first(p.name)}, imtihoningizga ${daysTo(p.exam)} kun qoldi! Bugun toʻliq mock ishlab, qayerdaligingizni koʻring: ${SITE_URL()}#weekly`),
    never: (p) => T(`Hi ${first(p.name)}! You signed up on CEFRprep but haven't tried a test yet. Start with the 10-minute level test: ${SITE_URL()}#level`, `Assalomu alaykum, ${first(p.name)}! CEFRprep’da roʻyxatdan oʻtdingiz, lekin hali test ishlamadingiz. 10 daqiqalik daraja testidan boshlang: ${SITE_URL()}#level`)
  };
  function person(p, kind, sub) {
    const msg = MSG[kind] ? MSG[kind](p) : '';
    return `<div class="pp"><span class="nm">${esc(p.name)}${p.prem ? ' <span class="pl am">⭐</span>' : ''}${p.tg ? ' <span class="pl">TG</span>' : ''}<small>${sub || ''}</small></span>${msg ? `<button class="sm" data-copy="${esc(msg)}">${I('copy')}${T('Message', 'Matn')}</button>` : ''}${p.phone ? `<a class="btn sm" href="https://t.me/+${esc(p.phone)}" target="_blank" rel="noopener"${msg ? ` data-copy2="${esc(msg)}"` : ''}>${I('send')}${T('Write', 'Yozish')}</a>` : ''}</div>`;
  }
  function inbox(S, Iq, A) {
    const it = [], D = doneSet();
    const add = (id, n, ic, tone, title, sub, body) => { if (n > 0) it.push({ id, n, ic, tone, title, sub, body }) };
    add('pay', S.pending || 0, 'wallet', 't-amb', T('Receipts to confirm', 'Tasdiqlanadigan cheklar'), T('Students wait for Premium after paying.', 'Oʻquvchilar toʻlovdan keyin Premiumni kutyapti.'), `<div class="ibf"><span class="note2">${T('Open Payments and press ✅.', 'Toʻlovlarni ochib ✅ bosing.')}</span><button class="pri sm" data-go="rpay">${T('Open Payments', 'Toʻlovlarni ochish')} ${I('arrow-right')}</button></div>`);
    const exp = S.expiring || [];
    add('exp', exp.length, 'hourglass', 't-amb', T('Premium ends in 3 days', 'Premium 3 kunda tugaydi'), T('A short message now helps them renew.', 'Hozir qisqa xabar yozsangiz, uzaytirishadi.'), exp.slice(0, 12).map(p => person(p, 'exp', T('ends', 'tugaydi') + ' ' + dt(p.until))).join(''));
    const lap = (Iq && Iq.lapsed) || [];
    add('lap', lap.length, 'rotate-ccw', 't-vio', T('Win back: Premium ended', 'Qaytarish: Premium tugagan'), T('Ended in the last 30 days.', 'Oxirgi 30 kunda tugagan.'), lap.slice(0, 12).map(p => person(p, 'lap', T('ended', 'tugagan') + ' ' + dd(p.until) + ' · ' + T('active', 'faol') + ' ' + ago(p.last))).join(''));
    const ex = ((Iq && Iq.exams) || []).filter(e => daysTo(e.exam) <= 10 && daysTo(e.exam) >= 0);
    add('exam', ex.length, 'calendar-days', 't-blue', T('Exam in the next 10 days', 'Imtihoniga 10 kundan kam qolgan'), T('Good moment to offer a full mock.', 'Toʻliq mock taklif qilish uchun ayni vaqt.'), ex.slice(0, 12).map(p => person(p, 'exam', dm(p.exam) + ' · ' + esc(p.cur || '?') + ' → ' + esc(p.target || '?'))).join(''));
    const pq = (Iq && Iq.prem_quiet) || [];
    add('pq', pq.length, 'moon', 't-amb', T('Premium, but not studying (5+ days)', 'Premium bor, lekin 5+ kun ishlamagan'), T('Paying students who stopped are the next to leave.', 'Toʻlab, toʻxtab qolganlar birinchi boʻlib ketadi.'), pq.slice(0, 10).map(p => person(p, 'quiet', p.last ? ago(p.last) : T('never', 'hech qachon'))).join(''));
    const idle = S.idle || [];
    add('idle', idle.length, 'user', 't-blue', T('Were active, quiet for 7+ days', 'Faol edi, 7+ kundan beri kirmagan'), T('Remind them with a friendly message.', 'Doʻstona xabar bilan eslating.'), idle.slice(0, 12).map(p => person(p, 'quiet', ago(p.last))).join(''));
    const leads = ((A && A.leads) || []).filter(l => Date.now() - new Date(l.created_at) < 14 * 864e5);
    add('lead', leads.length, 'building-2', 't-mint', T('Learning-centre requests', 'Oʻquv markazlari soʻrovlari'), T('Call them back: one centre = many students.', 'Qoʻngʻiroq qiling: bitta markaz = koʻp oʻquvchi.'), leads.map(l => `<div class="pp"><span class="nm"><b>${esc(l.center)}</b><small>${esc(l.person || '')}${l.students ? ' · ' + l.students + ' ' + T('students', 'oʻquvchi') : ''}${l.note ? ' · ' + esc(l.note) : ''}</small></span><a class="btn sm" href="tel:+${esc(l.phone)}">${I('smartphone')}+${esc(l.phone)}</a></div>`).join(''));
    add('err', (S.errors || []).length, 'bug', 't-red', T('Errors on students’ devices', 'Oʻquvchilar qurilmasidagi xatolar'), T('Last 7 days. Details in the Technical tab.', 'Oxirgi 7 kun. Batafsil Texnik boʻlimida.'), `<div class="ibf"><span class="note2">${esc(((S.errors || [])[0] || {}).msg || '')}</span><button class="sm" data-tab="tech">${T('Open', 'Ochish')} ${I('arrow-right')}</button></div>`);
    const left = it.filter(x => !D.has(x.id)).length;
    const html = it.length ? `<div class="ibx">${it.map(x => `<details class="it${D.has(x.id) ? ' done' : ''}" data-id="${x.id}"><summary><span class="ii ${x.tone}">${I(x.ic)}</span><span class="tt"><b>${x.title}</b><small>${x.sub}</small></span><span class="cn">${D.has(x.id) ? '✓' : x.n}</span>${I('chevron-right', 'chev')}</summary><div class="bd2">${x.body}<div class="ibf" style="justify-content:flex-end"><button class="sm ghost2" data-done="${x.id}">${D.has(x.id) ? T('Mark as not done', 'Bajarilmagan deb belgilash') : I('check') + T('Done for today', 'Bugunga bajarildi')}</button></div></div></details>`).join('')}</div>` : `<div class="clean">${window.prepPrepi ? prepPrepi('happy', 64) : ''}<b>${T('All clear for today!', 'Bugun hamma ish bajarilgan!')}</b><p class="note2" style="margin:0">${T('No receipts, no expiring Premium, no errors.', 'Chek, tugayotgan Premium va xato yoʻq.')}</p></div>`;
    return { html, left, total: it.length };
  }

  /* ---------- student finder ---------- */
  function profile(p, i) {
    const r = p.r || {}, l = p.l || {}, w = p.w || {}, g = p.goal;
    return `<details class="pr"${i ? '' : ' open'}><summary class="row" style="gap:8px;flex-wrap:wrap;align-items:baseline"><b style="font-size:17px">${esc(p.name)}</b>${p.prem ? `<span class="pl am">⭐ ${T('until', 'gacha')} ${dd(p.until)}</span>` : p.until ? `<span class="pl">${T('Premium ended', 'Premium tugagan')} ${dd(p.until)}</span>` : ''}${p.tg ? '<span class="pl">Telegram ✓</span>' : ''}<span class="note2">${tgA(p.phone)}</span></summary>
     <div class="note2" style="margin-top:4px">${esc(p.group || '')} · ${T('joined', 'qoʻshilgan')} ${dd(p.joined)} · ${T('last seen', 'oxirgi kirgan')} ${ago(p.seen)} · ${T('days on site', 'saytda boʻlgan kunlar')} ${p.days || 0} · ${T('came from', 'qayerdan')} ${esc(SRCN()[p.src] || p.src || '—')}</div>
     <div class="kp">
      <div class="k"><div class="l">Reading</div><div class="v">${r.p != null ? r.p + '%' : '—'}</div><div class="s">${r.n || 0} ${T('tests', 'test')}</div></div>
      <div class="k"><div class="l">Listening</div><div class="v">${l.p != null ? l.p + '%' : '—'}</div><div class="s">${l.n || 0} ${T('tests', 'test')}</div></div>
      <div class="k"><div class="l">Writing</div><div class="v">${w.s != null ? w.s + '/75' : '—'}</div><div class="s">${w.n || 0} ${T('tries', 'urinish')}${w.best != null ? ' · max ' + w.best : ''}</div></div>
      <div class="k"><div class="l">${T('Points · paid', 'Ball · toʻlagan')}</div><div class="v">${fmt(p.pts)}</div><div class="s">${som(p.paid)} (${p.pays || 0})</div></div></div>
     <div style="margin-top:8px"><span class="chip2">Speaking ${p.sp || 0}</span>${g ? `<span class="chip2">🎯 ${esc(g.cur || '?')} → ${esc(g.target || '?')}</span><span class="chip2">${T('exam', 'imtihon')} ${g.exam ? esc(dm(g.exam) + '.' + g.exam.slice(2, 4)) : T('not set', 'belgilanmagan')}</span>` : ''}</div>
     ${(p.feed || []).length ? `<div class="cow"><table class="tl" style="margin-top:8px">${p.feed.map(f => `<tr><td style="white-space:nowrap">${dd(f.at)}</td><td>${esc(KN()[f.k] || f.k)}</td><td>${esc(f.x && f.x !== 'x' ? f.x : '')}</td></tr>`).join('')}</table></div>` : `<p class="note2">${T('No actions yet.', 'Hali harakat yoʻq.')}</p>`}</details>`;
  }
  async function find(q, out) {
    q = q.trim(); if (q.length < 2) { out.innerHTML = ''; return }
    out.innerHTML = `<p class="note2">${T('Searching…', 'Qidirilmoqda…')}</p>`;
    try { const L = await rpc('admin_student', { pw: tpw(), q }); out.innerHTML = L.length ? L.map(profile).join('') + `<p class="note2" style="margin:6px 0 0">${L.length} ${T('found · tap a name to open', 'ta topildi · ochish uchun ismni bosing')}</p>` : `<p class="note2">${T('Nobody found.', 'Hech kim topilmadi.')}</p>` }
    catch (e) { out.innerHTML = `<p class="note2">${/could not find|schema|does not exist/i.test(e.message) ? T('Run admin_insights.sql in Supabase to use the finder.', 'Qidiruv uchun Supabase’da admin_insights.sql ni ishga tushiring.') : esc(e.message)}</p>` }
  }
  async function exportCsv(btn) {
    btn.disabled = true;
    try {
      const L = await rpc('admin_export', { pw: tpw() });
      const head = ['Ism', 'Telefon', 'Guruh', 'Qoʻshilgan', 'Oxirgi kirgan', 'Premium gacha', 'Telegram', 'Reading testlar', 'Reading %', 'Listening testlar', 'Listening %', 'Writing', 'Ball', 'Toʻlagan (soʻm)'];
      const c = v => { v = v == null ? '' : typeof v === 'boolean' ? (v ? 'ha' : 'yoʻq') : /^\d{4}-\d\d-\d\dT/.test(v) ? dd(v) : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
      const csv = '﻿' + [head, ...L].map(r => r.map(c).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'cefrprep_oquvchilar_' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000);
    } catch (e) { alertBox(e.message) }
    btn.disabled = false;
  }

  /* ---------- data ---------- */
  let CACHE = null; /* {days, at, S, F, I, A, errI, errA} */
  async function load(days, force) {
    if (!force && CACHE && CACHE.days === days && Date.now() - CACHE.at < 120e3) return CACHE;
    const pw = tpw(), [s, f, i, a] = await Promise.allSettled([rpc('admin_stats', { pw, p_days: days }), rpc('admin_funnel', { pw, p_days: days }), rpc('admin_insights', { pw, p_days: days }), rpc('admin_grow', { pw, p_days: days })]);
    if (s.status !== 'fulfilled') throw s.reason;
    const S = s.value || {}; if (f.status === 'fulfilled' && f.value && f.value.signed != null) S.funnel = f.value;
    CACHE = { days, at: Date.now(), S, I: i.status === 'fulfilled' ? i.value : null, A: a.status === 'fulfilled' ? a.value : null, errI: i.status === 'rejected' ? i.reason.message : '', errA: a.status === 'rejected' ? a.reason.message : '' };
    try { sessionStorage.setItem('mls_admpend', String(S.pending || 0)) } catch (e) { }
    if (window.__adNav) window.__adNav();
    return CACHE;
  }
  const noFn = m => /could not find|schema|does not exist/i.test(m || '');
  const sqlNote = (file, what) => `<div class="card"><p class="note2" style="margin:0">${I('triangle-alert')} ${T(`Run ${file} in Supabase (SQL Editor → New query → paste → Run) to see ${what}.`, `${what} koʻrish uchun Supabase’da ${file} ni ishga tushiring (SQL Editor → New query → paste → Run).`)}</p></div>`;

  /* ---------- "5 ta raqam" block at the top (tools/kpi_1216.sql: admin_kpi; 7 / 30 days vs the same span before) ---------- */
  const KPI = { days: +store.get('adKpiDays', 7) === 30 ? 30 : 7, data: null, err: '', at: 0, busy: false };
  function kpiHTML() {
    const d = KPI.days, X = KPI.data && KPI.data.days === d ? KPI.data : null;
    const seg = `<div class="kseg" role="group" aria-label="${T('Period', 'Davr')}">${[7, 30].map(n => `<button type="button" data-kd="${n}" class="${n === d ? 'on' : ''}" aria-pressed="${n === d}">${n} ${T('days', 'kun')}</button>`).join('')}</div>`;
    let body;
    if (KPI.err) body = `<p class="note2" style="margin:0">${I('triangle-alert')} ${noFn(KPI.err) ? T('Run tools/kpi_1216.sql in Supabase (SQL Editor → New query → paste → Run) to see these numbers.', 'Bu raqamlarni koʻrish uchun Supabase’da tools/kpi_1216.sql ni ishga tushiring (SQL Editor → New query → paste → Run).') : esc(KPI.err)}</p>`;
    else if (!X) body = `<p class="note2" style="margin:0">${T('Loading…', 'Yuklanmoqda…')}</p>`;
    else {
      const c = X.cur || {}, p = X.prev || {}, ct = c.tests || {}, pt = p.tests || {}, cp = c.pay || {}, pp = p.pay || {}, g = c.growth || {}, gp = p.growth || {};
      const was = v => `${T('before', 'oldin')} ${v}`;
      const sg = v => v == null ? '—' : esc((+v > 0 ? '+' : '') + (Math.round(+v * 10) / 10));
      const tiles = [
        { ic: 'user', l: T('New students', 'Yangi oʻquvchilar'), v: fmt(c.new), dl: delta(+c.new || 0, +p.new || 0), s: was(fmt(p.new)) },
        { ic: 'users', l: T('Active students', 'Faol oʻquvchilar'), v: fmt(c.active), dl: delta(+c.active || 0, +p.active || 0), s: was(fmt(p.active)) },
        { ic: 'list-checks', l: T('Tests taken', 'Ishlangan testlar'), v: fmt(ct.all), dl: delta(+ct.all || 0, +pt.all || 0), s: `R ${fmt(ct.r)} · L ${fmt(ct.l)} · W ${fmt(ct.w)} · S ${fmt(ct.s)}` },
        { ic: 'wallet', l: T('Payments', 'Toʻlovlar'), v: som(cp.sum), sm: 1, dl: delta(+cp.sum || 0, +pp.sum || 0), s: `${fmt(cp.n)} ${T('confirmed', 'ta tasdiqlangan')} · ${was(som(pp.sum))}` },
        { ic: 'trending-up', l: T('Score growth', 'Ball oʻsishi'), v: g.n ? sg(g.avg) + ' /75' : '—', sm: 1, dl: '', s: g.n ? `${fmt(g.n)} ${T('students', 'oʻquvchi')} · ${fmt(g.up)} ${T('improved', 'tasi oʻsdi')}${gp.n ? ' · ' + was(sg(gp.avg)) : ''}` : T('No student has 2+ full R/L mocks yet', '2+ toʻliq R/L mock ishlagan oʻquvchi hali yoʻq') }
      ];
      body = `<div class="k5">${tiles.map(t => `<div class="k"><div class="l">${I(t.ic)}<span>${t.l}</span></div><div class="v${t.sm ? ' sm' : ''}">${t.v}${t.dl}</div><div class="s">${t.s}</div></div>`).join('')}</div>
       <p class="note2 foot">${T('“Before” = the same number of days just before, up to the same hour. Tests: R/L/W attempts, S = Speaking feedbacks + mocks. Growth = last − first full Reading/Listening mock (0–75) of students with 2+ mocks.', '«Oldin» = undan oldingi xuddi shuncha kun, shu soatgacha. Testlar: R/L/W urinishlar, S = Speaking feedback + mock. Oʻsish = 2+ toʻliq R/L mock ishlaganlarning oxirgi − birinchi bali (0–75).')}</p>`;
    }
    return `<div class="card akpi" id="adKpi" aria-live="polite"><div class="akh"><h3>${I('gauge')}${T('5 numbers', '5 ta raqam')}</h3>${seg}</div>${body}</div>`;
  }
  function kpiPaint() { const el = app.querySelector('#adKpi'); if (el) { el.outerHTML = kpiHTML(); kpiBind() } }
  function kpiBind() {
    app.querySelectorAll('#adKpi [data-kd]').forEach(b => b.onclick = e => {
      e.stopPropagation(); const n = +b.dataset.kd; if (n === KPI.days) return;
      KPI.days = n; store.set('adKpiDays', n); KPI.err = ''; kpiPaint(); kpiLoad();
    });
  }
  async function kpiLoad(force) {
    if (KPI.busy) return;
    if (!force && KPI.data && KPI.data.days === KPI.days && Date.now() - KPI.at < 120e3) return;
    const d = KPI.days; KPI.busy = true;
    try { const r = await rpc('admin_kpi', { pw: tpw(), p_days: d }); if (r && typeof r === 'object' && r.cur) { KPI.data = r; KPI.at = Date.now(); KPI.err = '' } else KPI.err = T('Unexpected answer from the server.', 'Serverdan kutilmagan javob.') }
    catch (e) { KPI.data = null; KPI.err = (e && e.message) || 'error' }
    KPI.busy = false;
    if (d !== KPI.days) return kpiLoad(true);
    kpiPaint();
  }

  /* ---------- panes ---------- */
  const TABS = () => [['home', 'layout-grid', T('Overview', 'Umumiy')], ['people', 'users', T('Students', 'Oʻquvchilar')], ['money', 'wallet', T('Money', 'Pul')], ['content', 'book-open', T('Content', 'Kontent')], ['mkt', 'megaphone', 'Marketing'], ['tech', 'bug', T('Technical', 'Texnik')]];
  const per = days => ({ 1: T('today', 'bugun'), 7: T('7 days', '7 kun'), 30: T('30 days', '30 kun'), 90: T('90 days', '90 kun') }[days]);

  function paneHome(C) {
    const { S, I: Iq, A } = C, P = per(C.days), D = S.daily || [], F = S.funnel || {};
    const box = inbox(S, Iq, A);
    const curM = new Date().toISOString().slice(0, 7), mRev = ((Iq && Iq.months) || []).find(m => m.m === curM), monthSum = mRev ? mRev.sum : null;
    const goal = +store.get('adGoal', 0) || 0, gp = goal && monthSum != null ? Math.min(1, monthSum / goal) : 0, R = 46, Cc = 2 * Math.PI * R;
    const dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(), dleft = dim - new Date().getDate() + 1;
    const goalCard = `<div class="card"><h3>${I('target')}${T('Monthly revenue goal', 'Oylik daromad maqsadi')}</h3>${monthSum == null ? `<p class="note2" style="margin:0">${T('Needs admin_insights.sql.', 'admin_insights.sql kerak.')}</p>` : `<div class="ring"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" fill="none" stroke="var(--line)" stroke-width="11"/><circle class="on" cx="55" cy="55" r="${R}" fill="none" stroke="url(#adRg)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${Cc.toFixed(1)}" style="stroke-dashoffset:${Cc.toFixed(1)}" data-off="${(Cc * (1 - gp)).toFixed(1)}"/><defs><linearGradient id="adRg"><stop offset="0" stop-color="var(--acc,#3ddc97)"/><stop offset="1" stop-color="var(--s4)"/></linearGradient></defs></svg><div><div class="rv">${goal ? cnt(Math.round(gp * 100), '%') : `<span style="font-size:15px">${T('No goal yet', 'Maqsad qoʻyilmagan')}</span>`}</div><div class="note2">${T('This month', 'Shu oy')}: ${som(monthSum)}${goal ? ' / ' + short(goal) : ''}</div>${goal && gp < 1 ? `<div class="note2">${T(`${som(Math.ceil((goal - monthSum) / dleft / 1000) * 1000)} a day to reach it`, `Yetish uchun kuniga ${som(Math.ceil((goal - monthSum) / dleft / 1000) * 1000)}`)}</div>` : goal ? `<div class="note2" style="color:var(--mint-d)">🎉 ${T('Goal reached!', 'Maqsadga yetildi!')}</div>` : ''}<button class="sm" id="adGoalB" style="margin-top:8px">${goal ? T('Change goal', 'Maqsadni oʻzgartirish') : T('Set a goal', 'Maqsad qoʻyish')}</button></div></div>`}</div>`;
    const fr = [[T('Visited', 'Kirdi'), F.visitors || 0, 'var(--s1)'], [T('Signed up', 'Roʻyxatdan oʻtdi'), F.signed || 0, 'color-mix(in srgb,var(--s1) 55%,var(--s4))'], [T('Did a test', 'Test ishladi'), F.tried || 0, 'var(--s4)'], [T('Paid', 'Toʻladi'), F.paid || 0, 'var(--fs4)']];
    const fmax = Math.max(1, fr[0][1]);
    const funnel = `<div class="card"><h3>${I('layers')}${T('From visit to payment', 'Tashrifdan toʻlovgacha')} · ${P}</h3>${F.visitors != null ? `<div class="fun">${fr.map((r, i) => `<div class="fs" data-w="${Math.max(46, Math.round(46 + 54 * Math.sqrt(r[1] / fmax)))}" style="background:${r[2]}"><span>${r[0]}</span><b>${fmt(r[1])}${i ? ` · ${fr[i - 1][1] ? pct(r[1], fr[i - 1][1]) : 0}%` : ''}</b></div>`).join('')}</div><p class="note2" style="margin:10px 0 0">${T('% = share of the step above.', '% = oldingi bosqichdan oʻtganlar ulushi.')}</p>` : none()}</div>`;
    const tiles = [
      { l: T('Visitors', 'Tashriflar'), ic: 'users', v: S.visitors, p: S.visitors_prev, s: `${fmt(S.views)} ${T('page opens', 'ochilish')} · 📱 ${pct(S.mobile, (S.mobile || 0) + (S.desktop || 0))}%`, sp: D.map(d => d.v), c: 'var(--s1)', tab: 'mkt' },
      { l: T('Active students', 'Faol oʻquvchilar'), ic: 'activity', v: S.active, p: S.active_prev, s: `${T('today', 'bugun')} ${fmt(S.dau)} · 30 ${T('d', 'kun')} ${fmt(S.mau)}`, sp: D.map(d => d.a), c: 'var(--s2)', tab: 'people' },
      { l: T('New students', 'Yangi oʻquvchilar'), ic: 'user', v: S.new, p: S.new_prev, s: `${T('total', 'jami')} ${fmt(S.total)}`, sp: D.map(d => d.n), c: 'var(--s4)', tab: 'people' },
      { l: T('Revenue', 'Daromad'), ic: 'wallet', v: S.revenue, p: S.revenue_prev, s: `${fmt(S.paid)} ${T('payments', 'ta toʻlov')}`, sm: 1, money: 1, tab: 'money' },
      { l: '⭐ Premium', ic: '', v: S.premium, s: `${pct(S.premium, S.total)}% ${T('of all students', 'barcha oʻquvchidan')}`, amb: 1, tab: 'money' },
      { l: T('Visit → payment', 'Tashrif → toʻlov'), ic: 'trending-up', v: F.visitors ? Math.round(F.paid / F.visitors * 1000) / 10 : 0, raw: (F.visitors ? (Math.round(F.paid / F.visitors * 1000) / 10) : 0) + '%', s: `${T('signed up', 'roʻyxat')} ${pct(F.signed, F.visitors)}% · ${T('tried', 'sinab koʻrdi')} ${pct(F.tried, F.signed)}%`, tab: 'mkt' }
    ];
    return `<div class="pane">
     <div class="kp">${tiles.map(t => `<div class="k${t.amb ? ' amb' : ''}" data-tab="${t.tab}" role="button" tabindex="0"><div class="l">${t.ic ? I(t.ic) : ''}<span>${t.l}</span></div><div class="v${t.sm ? ' sm' : ''}">${t.raw ? esc(t.raw) : t.money ? cnt(t.v, ' soʻm') : cnt(t.v)}${t.p != null ? delta(t.v, t.p) : ''}</div><div class="s">${t.s}</div>${t.sp ? spark(t.sp, t.c) : ''}</div>`).join('')}</div>
     <div class="g21"><div class="card"><h3>${I('inbox')}${T("Today's jobs", 'Bugungi ishlar')} ${box.left ? `<span class="bd">${box.left}</span>` : ''}</h3><p class="note2" style="margin:-4px 0 10px">${T('Tap a row: the message is ready, press “Write” and paste it.', 'Qatorni bosing: matn tayyor, «Yozish»ni bosib, joylashtiring.')}</p>${box.html}</div>
      <div style="display:flex;flex-direction:column;gap:12px;min-width:0">${goalCard}${funnel}</div></div>
     <div class="card sec"><h3>${I('chart-column')}${T('Every day', 'Kunma-kun')} · ${P}</h3>${lineChart(D)}</div>
    </div>`;
  }

  function panePeople(C) {
    const { S, I: Iq } = C, P = per(C.days), top = S.top || [];
    const pod = top.length >= 3 ? `<div class="apod">${[1, 0, 2].map(i => { const r = top[i], h = [86, 64, 50][i], col = ['var(--amb,#ffb547)', '#d5dee9', '#f3c08a'][i]; return `<div><div class="apav">${esc(ini(r.name))}</div><b>${esc(first(r.name))}</b><div class="note2">${fmt(r.pts)} ${T('pts', 'ball')}</div><div class="apst" style="height:${h}px;background:${col};animation-delay:${i * .12}s">${i + 1}</div></div>` }).join('')}</div>` : '';
    const lv = (o) => ['A1', 'A2', 'B1', 'B2', 'C1', '?'].filter(k => o && o[k]).map(k => [k === '?' ? T("Don't know", 'Bilmaydi') : k, o[k]]);
    return `<div class="pane">
     <div class="card"><h3>${I('search')}${T('Find a student', 'Oʻquvchini topish')}</h3><form class="find" id="adFind"><input id="adQ" type="search" placeholder="${T('Name or phone', 'Ism yoki telefon')}" autocomplete="off" aria-label="${T('Name or phone', 'Ism yoki telefon')}"><button type="submit" class="pri">${T('Find', 'Topish')}</button><button type="button" id="adCsv">${I('download')}${T('All students (Excel)', 'Hammasi (Excel)')}</button></form><div id="adRes"></div></div>
     <div class="g2">
      <div class="card"><h3>${I('trophy')}${T('Most active', 'Eng faollar')} · ${P}</h3>${top.length ? pod + `<div class="cow"><table><tr><th>#</th><th>${T('Name', 'Ism')}</th><th class="n">${T('actions', 'harakat')}</th><th class="n">${T('points', 'ball')}</th></tr>${top.slice(3).map((r, i) => `<tr><td>${i + 4}</td><td>${esc(r.name)}</td><td class="n">${fmt(r.n)}</td><td class="n">${fmt(r.pts)}</td></tr>`).join('')}</table></div>` : none(T('No activity in this period.', 'Bu davrda faollik yoʻq.'))}</div>
      <div class="card"><h3>${I('clock')}${T('Last seen', 'Oxirgi kirganlar')}</h3>${(S.recent || []).length ? `<div class="cow"><table>${S.recent.slice(0, 12).map(r => { const on = Date.now() - new Date(r.seen) < 5 * 60e3; return `<tr><td>${on ? '<span class="alv"></span>' : ''}${esc(r.name)}${r.prem ? ' <span class="pl am">⭐</span>' : ''}${r.group && !/onlayn|sayt/i.test(r.group) ? `<div class="note2">${esc(r.group)}</div>` : ''}</td><td class="n">${ago(r.seen)}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>` }).join('')}</table></div>` : none()}</div>
      <div class="card"><h3>${I('user')}${T('Newest accounts', 'Yangi akkauntlar')}</h3>${(S.newest || []).length ? `<div class="cow"><table>${S.newest.map(r => `<tr><td>${esc(r.name)}</td><td class="n">${dt(r.at)}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>`).join('')}</table></div>` : none()}<p class="note2" style="margin:10px 0 0">${T('Signed up, never practised (2+ days)', 'Kirib, hech narsa ishlamagan (2+ kun)')}: <b>${fmt(S.never_n)}</b></p></div>
      <div class="card"><h3>${I('target')}${T('Levels (monthly plan form)', 'Darajalar (reja anketasi)')}</h3>${Iq && Iq.goals ? `<p class="note2" style="margin:0 0 6px">${T('Now', 'Hozir')}</p>${hbars(lv(Iq.lv_cur))}<p class="note2" style="margin:12px 0 6px">${T('Goal', 'Maqsad')}</p>${hbars(lv(Iq.lv_target), 'var(--s2)')}<p class="note2" style="margin:10px 0 0">${fmt(Iq.goals)} ${T('students filled the form.', 'oʻquvchi anketani toʻldirgan.')}</p>` : none()}</div>
     </div>
     ${Iq ? `<div class="card sec"><h3>${I('repeat')}${T('Do new students come back?', 'Yangi oʻquvchilar qaytib kelyaptimi?')}</h3>${cohorts(Iq.cohorts || [])}<p class="note2" style="margin:10px 0 0">${T('Each row = students who joined that week. Cells = share who did something in week 1, 2, 3… after joining.', 'Har qator — oʻsha haftada qoʻshilganlar. Kataklar — keyingi 1, 2, 3… haftada nimadir ishlaganlar ulushi.')}</p></div>
     <div class="card sec"><h3>${I('calendar-days')}${T('Exams in the next 30 days', 'Keyingi 30 kundagi imtihonlar')} (${(Iq.exams || []).length})</h3>${(Iq.exams || []).length ? `<div class="cow"><table><tr><th>${T('Exam', 'Imtihon')}</th><th>${T('Name', 'Ism')}</th><th>${T('Level', 'Daraja')}</th><th></th></tr>${Iq.exams.slice(0, 25).map(r => `<tr><td>${esc(dm(r.exam))} <span class="note2">(${daysTo(r.exam)} ${T('d', 'kun')})</span></td><td>${esc(r.name)}${r.prem ? ' <span class="pl am">⭐</span>' : ''}</td><td>${esc(r.cur || '?')} → ${esc(r.target || '?')}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>`).join('')}</table></div>` : none(T('Nobody entered an exam date in the next 30 days.', 'Keyingi 30 kunga imtihon sanasini hech kim kiritmagan.'))}</div>
     ${(Iq.groups || []).length > 1 ? `<div class="card sec"><h3>${I('users')}${T('Groups', 'Guruhlar')} · ${P}</h3><div class="cow"><table><tr><th>${T('Group', 'Guruh')}</th><th class="n">${T('students', 'oʻquvchi')}</th><th class="n">${T('active', 'faol')}</th><th class="n">⭐</th><th class="n">R</th><th class="n">L</th><th class="n">W</th></tr>${Iq.groups.map(g => `<tr><td>${esc(g.name)}</td><td class="n">${g.n}</td><td class="n">${g.act} <span class="note2">(${pct(g.act, g.n)}%)</span></td><td class="n">${g.prem}</td><td class="n">${g.r != null ? g.r + '%' : '—'}</td><td class="n">${g.l != null ? g.l + '%' : '—'}</td><td class="n">${g.w != null ? g.w + '/75' : '—'}</td></tr>`).join('')}</table></div></div>` : ''}` : `<div class="sec">${sqlNote('admin_insights.sql', T('retention, levels, exams and groups', 'qaytish, darajalar, imtihonlar va guruhlarni'))}</div>`}
    </div>`;
  }

  /* payment funnel, in order (2026-12-14): built only from event counts admin_grow already returns (visits.view =
     pm_view, pm_plan_*, rprem, pm_receipt, pm_sent) + paid payments from admin_stats. Distinct devices where the RPC gives them. */
  function payFunnel(C) {
    const { S, A } = C, P = per(C.days), L = (A && A.sections) || null;
    if (!L) return `<div class="card sec"><h3>${I('layers')}${T('Payment funnel', 'Toʻlov voronkasi')} · ${P}</h3><p class="note2" style="margin:0">${T('Needs admin_grow (grow_features.sql).', 'admin_grow kerak (grow_features.sql).')}</p></div>`;
    const by = {}; L.forEach(x => { by[x.v] = x });
    const nOf = v => { const x = by[v]; return x ? +(x.dev != null ? x.dev : x.n) || 0 : 0 };
    const sumOf = re => L.filter(x => re.test(x.v)).reduce((a, x) => a + (+(x.dev != null ? x.dev : x.n) || 0), 0);
    const rows = [
      ['star', T('Opened Premium page', 'Premium sahifasini ochdi'), nOf('pm_view')],
      ['list-checks', T('Chose a plan', 'Tarif tanladi'), sumOf(/^pm_plan_/)],
      ['credit-card', T('Opened the payment page', 'Toʻlov sahifasini ochdi'), nOf('rprem')],
      ['image', T('Added a receipt', 'Chek rasmini qoʻshdi'), nOf('pm_receipt')],
      ['send', T('Sent the receipt', 'Chekni yubordi'), nOf('pm_sent')],
      ['circle-check', T('Paid (confirmed ✅)', 'Toʻladi (✅ tasdiqlangan)'), +S.paid || 0]];
    const max = Math.max(1, ...rows.map(r => r[2]));
    const lk = sumOf(/^pm_lock_(?!buy$)/), lkb = nOf('pm_lock_buy'), buy = nOf('pm_buy'), lvd = nOf('f_lvl_done');
    return `<div class="card sec"><h3>${I('layers')}${T('Payment funnel', 'Toʻlov voronkasi')} · ${P}</h3>
      <ol class="pfun">${rows.map((r, i) => `<li><span class="pfi">${I(r[0])}</span><span class="pft">${r[1]}</span><span class="pfb"><i style="width:${Math.max(2, Math.round(r[2] / max * 100))}%"></i></span><b>${fmt(r[2])}</b><small>${i && rows[i - 1][2] ? pct(r[2], rows[i - 1][2]) + '%' : ''}</small></li>`).join('')}</ol>
      <p class="note2" style="margin:10px 0 0">${T('Lock taps', 'Qulf bosildi')}: <b>${fmt(lk)}</b> → ${T('"Get Premium" in the sheet', 'oynadagi «Premium olish»')}: <b>${fmt(lkb)}</b> · ${T('all "Get Premium" taps', 'jami «Premium olish»')}: <b>${fmt(buy)}</b> · ${T('Level test finished', 'Daraja testini tugatdi')}: <b>${fmt(lvd)}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('Devices per step (same page within 10 min counts once); % = share of the step above. New events (locks, level test) count from today.', 'Har bosqichda qurilmalar soni (10 daqiqa ichida bir xil sahifa bir marta); % = oldingi bosqichdan ulush. Yangi hodisalar (qulf, daraja testi) bugundan sanaladi.')}</p></div>`;
  }
  function paneMoney(C) {
    const { S, I: Iq } = C, P = per(C.days);
    if (!Iq) return `<div class="pane"><div class="kp k4"><div class="k"><div class="l">${T('Revenue', 'Daromad')} · ${P}</div><div class="v sm">${som(S.revenue)}</div></div></div>${payFunnel(C)}<div class="sec">${sqlNote('admin_insights.sql', T('money details', 'pul tahlilini'))}</div></div>`;
    const mix = (Iq.plan_mix || []);
    return `<div class="pane">
     <div class="kp k4">
      <div class="k"><div class="l">${I('wallet')}${T('Revenue, all time', 'Jami daromad')}</div><div class="v sm">${cnt(Iq.rev_all, ' soʻm')}</div><div class="s">${fmt(Iq.payers)} ${T('paying students', 'toʻlagan oʻquvchi')}</div></div>
      <div class="k"><div class="l">${I('user')}${T('Average per payer', 'Bir toʻlovchidan')}</div><div class="v sm">${cnt(Iq.ltv, ' soʻm')}</div><div class="s">${T('all their payments', 'barcha toʻlovlari')}</div></div>
      <div class="k"><div class="l">${I('repeat')}${T('Paid again', 'Qayta toʻlagan')}</div><div class="v">${cnt(pct(Iq.repeat, Iq.payers), '%')}</div><div class="s">${fmt(Iq.repeat)} / ${fmt(Iq.payers)}</div></div>
      <div class="k"><div class="l">${I('timer')}${T('Sign-up → 1st payment', 'Roʻyxat → 1-toʻlov')}</div><div class="v">${Iq.to_pay_days != null ? cnt(Math.max(0, Iq.to_pay_days)) : '—'}</div><div class="s">${T('median, days', 'mediana, kun')}${Iq.declined ? ' · ' + T('declined', 'rad etilgan') + ' ' + Iq.declined : ''}</div></div>
     </div>
     <div class="g2">
      <div class="card"><h3>${I('chart-column')}${T('Revenue by month', 'Oylik daromad')}</h3>${months(Iq.months || [])}<p class="note2" style="margin:10px 0 0">${T('Under each month: new payers + renewals. Amber = this month.', 'Har oy ostida: yangi toʻlovchilar + uzaytirganlar. Sariq — shu oy.')}</p></div>
      <div class="card"><h3>${I('crown')}${T('Which plans sell', 'Qaysi tarif sotilyapti')} · ${P}</h3>${mix.length ? hbars(mix.map(m => [m.days >= 80 ? T('3 months', '3 oy') : m.days >= 25 ? T('1 month', '1 oy') : m.days + ' ' + T('days', 'kun'), m.n, short(m.sum)]), 'var(--amb,#ffb547)') : none(T('No payments in this period.', 'Bu davrda toʻlov yoʻq.'))}
       <p class="note2" style="margin:14px 0 0">${T('Waiting for ✅', '✅ kutayotgan cheklar')}: <b>${fmt(S.pending)}</b> · <a href="#" data-go="rpay">${T('open Payments', 'Toʻlovlarni ochish')} →</a></p></div>
     </div>
     ${payFunnel(C)}
     <div class="card sec"><h3>${I('megaphone')}${T('Which source brings paying students', 'Qaysi manba toʻlovchi olib keladi')}</h3>${(Iq.src_conv || []).length ? `<div class="cow"><table><tr><th>${T('Source', 'Manba')}</th><th class="n">${T('visitors', 'tashrif')}</th><th class="n">${T('signed up', 'roʻyxat')}</th><th class="n">${T('paid (all time)', 'toʻlagan (jami)')}</th></tr>${Iq.src_conv.map(s => `<tr><td>${esc(SRCN()[s.s] || s.s)}</td><td class="n">${fmt(s.v)}</td><td class="n">${fmt(s.st)}</td><td class="n"><b>${fmt(s.p)}</b></td></tr>`).join('')}</table></div>` : none()}</div>
     <p class="note2" style="margin-top:12px">${T('People to write to (Premium ending, win-back, quiet Premium) are in Overview → Today’s jobs, with ready messages.', 'Yozish kerak boʻlgan odamlar (Premium tugayotgan, qaytarish, ishlamayotgan Premium) — Umumiy → Bugungi ishlar’da, tayyor matn bilan.')}</p>
    </div>`;
  }

  function paneContent(C) {
    const { S, I: Iq, A, days } = C, P = per(days), N = PAGES();
    const secs = ((A && A.sections) || []).filter(x => !ADMIN_PAGES.includes(x.v));
    const reach = ((Iq && Iq.reach) || []).filter(x => KN()[x.k]), act = (Iq && Iq.act_n) || 0, pa = (Iq && Iq.prem_act) || 0;
    const allK = ['reading', 'listening', 'writing', 'speaking', 'mock', 'cards', 'grammar', 'article', 'mbook', 'words'];
    const rmap = Object.fromEntries(reach.map(x => [x.k, x])), rrows = allK.map(k => [KN()[k], pct((rmap[k] || {}).n || 0, act), `% · ⭐ ${pct((rmap[k] || {}).pr || 0, pa)}%`]).sort((a, b) => b[1] - a[1]);
    const low = rrows.filter(r => r[1] < 15 && act >= 5).map(r => r[0]);
    const pages = secs.length ? secs : (S.pages || []).map(p => ({ v: p.v, n: p.n }));
    let leastFeat = '';
    if (window.newsFeat) { const PM = {}; pages.forEach(p => PM[p.v] = p.n); const lowF = newsFeat().map(f => [T(f[3], f[4]), PM[f[0]] || 0]).sort((a, b) => a[1] - b[1]).slice(0, 6); leastFeat = lowF.map(([n, c]) => `<span class="chip2">${esc(n)} · <b>${c ? fmt(c) : '0'}</b></span>`).join('') }
    const tests = (L, name) => L.length ? `<div class="cow"><table><tr><th>${name}</th><th class="n">${T('avg. correct', 'oʻrtacha')}</th><th class="n">${T('tries', 'urinish')}</th></tr>${[...L.slice(0, 5), ...(L.length > 10 ? L.slice(-5) : L.slice(5))].map((t, i) => `<tr><td>Test ${t.t}${i < 5 && L.length > 5 && t.p < 45 ? ' <span class="pl" style="background:rgba(229,72,77,.12);color:var(--red)">' + T('hard', 'qiyin') + '</span>' : ''}${t.p > 85 ? ' <span class="pl t-mint">' + T('easy', 'oson') + '</span>' : ''}</td><td class="n">${t.p}%</td><td class="n">${t.n}</td></tr>`).join('')}</table></div>` : none(T('Not enough attempts yet (3+ per test).', 'Hali urinishlar yetarli emas (har testga 3+).'));
    const tw = L => L.length ? `<div class="tw">${L.map(t => `<span>${t}</span>`).join('')}</div>` : `<p class="note2" style="margin:0">✅ ${T('All tests were used.', 'Hamma testlar ishlatilgan.')}</p>`;
    return `<div class="pane">
     <div class="g2" style="margin-top:0">
      <div class="card"><h3>${I('layers')}${T('Most opened sections', 'Eng koʻp ochilgan boʻlimlar')} · ${P}</h3>${pages.length ? hbars(pages.slice(0, 12).map(p => [N[p.v] || p.v, p.n, secs.length && p.st != null ? `· ${fmt(p.st)} ${T('st.', 'oʻq.')}` : ''])) : none()}<p class="note2" style="margin:10px 0 0">${T('Page opens (same page within 10 min counts once).', 'Sahifa ochilishi (10 daqiqa ichida bir xil sahifa bir marta).')}</p></div>
      <div class="card"><h3>${I('gauge')}${T('% of active students who used it', 'Faol oʻquvchilarning necha % i ishlatgan')}</h3>${act ? hbars(rrows.map(r => [r[0], r[1], r[2]]), 'var(--s2)') : none()}${low.length ? `<p class="note2" style="margin:10px 0 0">${I('triangle-alert')} ${T('Hardly used', 'Deyarli ishlatilmayapti')}: <b>${esc(low.join(', '))}</b></p>` : ''}${leastFeat ? `<p class="note2" style="margin:10px 0 4px">${T('Least opened new features', 'Eng kam ochilgan yangi imkoniyatlar')}:</p><div>${leastFeat}</div>` : ''}</div>
     </div>
     <div class="g2">
      <div class="card"><h3>${I('book-open')}Reading · ${T('hardest and easiest', 'eng qiyin va oson')}</h3>${tests(S.tests_r || [], 'Reading')}</div>
      <div class="card"><h3>${I('headphones')}Listening · ${T('hardest and easiest', 'eng qiyin va oson')}</h3>${tests(S.tests_l || [], 'Listening')}</div>
     </div>
     <p class="note2">${T('Last 90 days. A very low or very high score can mean a wrong key or a test that is too easy.', 'Oxirgi 90 kun. Juda past yoki juda yuqori natija notoʻgʻri kalit yoki juda oson testni bildirishi mumkin.')}</p>
     ${Iq ? `<div class="card sec"><h3>${I('trending-up')}${T('Results week by week', 'Natijalar haftama-hafta')}</h3>${(Iq.trend || []).some(t => t.r != null || t.l != null || t.w != null) ? trendChart(Iq.trend) : none()}<p class="note2" style="margin:10px 0 0">${T('Average correct answers of all students (12 weeks). Going up = students are improving.', 'Barcha oʻquvchilarning oʻrtacha natijasi (12 hafta). Koʻtarilsa — oʻquvchilar oʻsyapti.')}</p></div>
     <div class="g2">
      <div class="card"><h3>${I('folder-open')}${T('Tests nobody opened (90 days)', 'Hech kim ochmagan testlar (90 kun)')}</h3><p class="note2" style="margin:0 0 6px">Reading (${(Iq.unused_r || []).length})</p>${tw(Iq.unused_r || [])}<p class="note2" style="margin:12px 0 6px">Listening (${(Iq.unused_l || []).length})</p>${tw(Iq.unused_l || [])}</div>
      <div class="card"><h3>${I('pen-line')}${T('Most used Writing tests', 'Eng koʻp ishlangan Writing testlar')}</h3>${(Iq.tests_w || []).length ? `<div class="cow"><table><tr><th>Test</th><th class="n">${T('tries', 'urinish')}</th><th class="n">${T('avg. score', 'oʻrtacha ball')}</th></tr>${Iq.tests_w.map(t => `<tr><td>Test ${t.t}</td><td class="n">${t.n}</td><td class="n">${t.s != null ? t.s + '/75' : '—'}</td></tr>`).join('')}</table></div>` : none()}
       <p class="note2" style="margin:10px 0 0">${P}: ${T('full mocks', 'toʻliq mock')} ${(Iq.w_tasks || {}).mock || 0} · 1.1 ${(Iq.w_tasks || {}).t11 || 0} · 1.2 ${(Iq.w_tasks || {}).t12 || 0} · Task 2 ${(Iq.w_tasks || {}).t2 || 0}</p></div>
     </div>` : `<div class="sec">${sqlNote('admin_insights.sql', T('results trend and unused tests', 'natijalar trendi va ishlatilmagan testlarni'))}</div>`}
    </div>`;
  }

  function paneMkt(C) {
    const { S, A, days } = C, P = per(days), F = S.funnel || {}, H = S.heat || [], bh = bestHours(H), S2 = (A && A.streaks) || {};
    const k = (ic, l, v, s) => `<div class="k"><div class="l">${I(ic)}${l}</div><div class="v">${cnt(v)}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
    const bc = ((A && A.bcasts) || []).map(b => `<li>${esc(String(b.at).slice(0, 16).replace('T', ' '))} · ${b.sent == null ? T('sending…', 'yuborilmoqda…') : T(`sent to ${b.sent}`, `${b.sent} kishiga`)} · ${esc(b.text)}</li>`).join('');
    return `<div class="pane"><div class="card" id="adRev" style="margin-bottom:14px"></div>
     <div class="g2" style="margin-top:0">
      <div class="card"><h3>${I('globe')}${T('Where visitors come from', 'Qayerdan kelishyapti')} · ${P}</h3>${(S.sources || []).length ? hbars(S.sources.map(s => [SRCN()[s.s] || s.s, s.n])) : none()}<p class="note2" style="margin:10px 0 0">${T('Add ?src=insta1 to a post link to see which post brings students.', 'Post havolasiga ?src=insta1 qoʻshsangiz, qaysi post oʻquvchi olib kelganini koʻrasiz.')}</p></div>
      <div class="card"><h3>${I('user')}${T('New students came from', 'Yangi oʻquvchilar qayerdan')} · ${P}</h3>${(F.by_src || []).length ? `<div class="cow"><table><tr><th>${T('Source', 'Manba')}</th><th class="n">${T('signed up', 'roʻyxat')}</th><th class="n">${T('did a test', 'test')}</th><th class="n">${T('paid', 'toʻladi')}</th></tr>${F.by_src.map(x => `<tr><td>${esc(SRCN()[x.s] || x.s)}</td><td class="n">${fmt(x.n)}</td><td class="n">${fmt(x.t)}</td><td class="n"><b>${fmt(x.p)}</b></td></tr>`).join('')}</table></div>` : none()}${F.nudged ? `<p class="note2" style="margin:8px 0 0">🔔 ${T(`First-test reminder sent: ${F.nudged}, then did a test: ${F.nudged_ok}`, `Birinchi test eslatmasi: ${F.nudged} ta, keyin test ishladi: ${F.nudged_ok}`)}</p>` : ''}</div>
     </div>
     <div class="card sec"><h3>${I('clock')}${T('Busy hours', 'Eng faol soatlar')}</h3>${bh.length ? `<p style="margin:-2px 0 12px;font-size:14px">${I('send')} ${T('Best time to post in Telegram', 'Telegramga post qoʻyish uchun eng yaxshi vaqt')}: ${bh.map(h => `<span class="pl t-mint" style="font-size:13px">${z2(h)}:00</span>`).join(' ')}</p>` : ''}<div class="cow"><div style="min-width:420px">${heat(H)}</div></div><p class="note2" style="margin:10px 0 0">${T('Darker = more visits (Tashkent time).', 'Toʻqroq = koʻproq tashrif (Toshkent vaqti).')}</p></div>
     ${A ? `<div class="kp sec">${k('send', T('Telegram login', 'Telegram orqali kirgan'), A.tg_login, T(`${fmt(A.tg_new)} new in this period`, `shu davrda ${fmt(A.tg_new)} ta yangi`))}${k('flame', T('Streak 3+ days', 'Seriya 3+ kun'), S2.s3, `7+: ${fmt(S2.s7)} · 30+: ${fmt(S2.s30)} · ${T('best', 'eng uzun')} ${fmt(S2.best)}`)}${k('bell', T('Push subscriptions', 'Push obunalar'), A.push, T(`${fmt(A.push_st)} students`, `${fmt(A.push_st)} oʻquvchi`))}${k('award', T('Certificates', 'Sertifikatlar'), A.certs)}${k('calendar-days', T('Exam date set', 'Imtihon sanasi kiritgan'), A.exam_set)}${k('square', T('Freezes used', 'Muzlatish ishlatilgan'), A.freezes)}</div>
     <div class="card sec bcast"><h3>${I('megaphone')}${T('Message to all students', 'Barcha oʻquvchilarga xabar')}</h3><p class="note2" style="margin-top:0">${T('Goes to every student with the Telegram bot and every device with reminders on.', 'Telegram botli har bir oʻquvchiga va eslatmalar yoqilgan har bir qurilmaga boradi.')}${bh.length ? ' ' + T(`Best at ${z2(bh[0])}:00.`, `Eng yaxshisi ${z2(bh[0])}:00 da.`) : ''}</p>
      <textarea id="gwBc" rows="4" maxlength="3000">${esc(T('Registration for the Multilevel exam is open! Register on the UZBMB website (my.uzbmb.uz) and keep practising on CEFRprep every day.', 'Multilevel imtihoniga roʻyxatdan oʻtish ochildi! UZBMB saytida (my.uzbmb.uz) roʻyxatdan oʻting va CEFRprep’da har kuni mashq qilishda davom eting.'))}</textarea>
      <div class="row" style="margin-top:8px;gap:8px;align-items:center;flex-wrap:wrap"><button class="pri" id="gwBcGo">${I('megaphone')}${T('Send to everyone', 'Hammaga yuborish')}</button><span class="note2" id="gwBcE"></span></div>${bc ? `<ul class="note2" style="margin:12px 0 0;padding-left:18px">${bc}</ul>` : ''}</div>
     <div class="card sec"><h3>${I('building-2')}${T('Learning-centre requests', 'Oʻquv markazlari soʻrovlari')} (${(A.leads || []).length})</h3>${(A.leads || []).length ? `<div class="cow"><table><tr><th>${T('Date', 'Sana')}</th><th>${T('Centre', 'Markaz')}</th><th>${T('Name', 'Ism')}</th><th>${T('Phone', 'Telefon')}</th><th class="n">${T('Students', 'Oʻquvchi')}</th></tr>${A.leads.map(l => `<tr><td>${esc(String(l.created_at).slice(0, 10))}</td><td><b>${esc(l.center)}</b>${l.note ? `<br><small class="note2">${esc(l.note)}</small>` : ''}</td><td>${esc(l.person || '')}</td><td><a href="tel:+${esc(l.phone)}">+${esc(l.phone)}</a></td><td class="n">${l.students || '—'}</td></tr>`).join('')}</table></div>` : none(T('No requests yet.', 'Hali soʻrov yoʻq.'))}</div>` : `<div class="sec">${sqlNote('grow_features.sql', T('growth numbers, centre requests and the broadcast', 'oʻsish raqamlari, markaz soʻrovlari va xabar yuborishni'))}</div>`}
    </div>`;
  }

  function paneTech(C) {
    const { S, errI, errA } = C, PG = PAGES();
    const tf = S.track_from;
    return `<div class="pane">
     <div class="card"><h3>${I('bug')}${T('Errors on students’ devices', 'Oʻquvchilar qurilmasidagi xatolar')} · 7 ${T('days', 'kun')}</h3>${(S.errors || []).length ? `<div class="cow"><table><tr><th>${T('Error', 'Xato')}</th><th>${T('Page', 'Sahifa')}</th><th class="n">${T('times', 'marta')}</th><th class="n">${T('devices', 'qurilma')}</th><th class="n">${T('last', 'oxirgi')}</th></tr>${S.errors.map(r => `<tr><td style="word-break:break-word;min-width:200px"><code style="font-size:12px">${esc(r.msg)}</code><div class="note2" style="font-size:11px">${esc((r.ua || '').replace(/^Mozilla\/5\.0 /, '').slice(0, 80))}</div></td><td>${esc(PG[r.view] || r.view || '')}</td><td class="n">${r.n}</td><td class="n">${r.devs}</td><td class="n">${ago(r.last)}</td></tr>`).join('')}</table></div>` : `<div class="clean">${window.prepPrepi ? prepPrepi('happy', 56) : ''}<p class="note2" style="margin:0">✅ ${T('No errors reported.', 'Xato qayd etilmagan.')}</p></div>`}</div>
     <div class="card sec"><h3>${I('settings')}${T('Data status', 'Maʼlumotlar holati')}</h3>
      <table><tr><td>admin_dashboard.sql</td><td class="n">✅</td></tr><tr><td>admin_insights.sql</td><td class="n">${errI ? (noFn(errI) ? '⚠️ ' + T('not run', 'ishga tushirilmagan') : '⚠️ ' + esc(errI.slice(0, 80))) : '✅'}</td></tr><tr><td>grow_features.sql</td><td class="n">${errA ? (noFn(errA) ? '⚠️ ' + T('not run', 'ishga tushirilmagan') : '⚠️ ' + esc(errA.slice(0, 80))) : '✅'}</td></tr>
      <tr><td>${T('Visits counted since', 'Tashriflar sanalmoqda')}</td><td class="n">${tf ? dt(tf) : '—'}</td></tr><tr><td>${T('Devices: phone / computer', 'Qurilmalar: telefon / kompyuter')} · ${per(C.days)}</td><td class="n">${fmt(S.mobile)} / ${fmt(S.desktop)}</td></tr><tr><td>${T('Telegram-linked students', 'Telegram ulangan oʻquvchilar')}</td><td class="n">${fmt(S.tg)}</td></tr></table></div>
    </div>`;
  }
  const PANES = { home: paneHome, people: panePeople, money: paneMoney, content: paneContent, mkt: paneMkt, tech: paneTech };

  /* ---------- daily report text (copy for Telegram / notes) ---------- */
  function reportText(C) {
    const { S, I: Iq } = C, F = S.funnel || {}, P = per(C.days);
    return [`📊 CEFRprep · ${dt(S.now)} · ${P}`, `👥 ${T('Visitors', 'Tashriflar')}: ${fmt(S.visitors)} (${T('prev.', 'oldingi')} ${fmt(S.visitors_prev)})`, `🔥 ${T('Active students', 'Faol oʻquvchilar')}: ${fmt(S.active)} · ${T('today', 'bugun')} ${fmt(S.dau)}`, `🆕 ${T('New students', 'Yangi oʻquvchilar')}: ${fmt(S.new)} · ${T('total', 'jami')} ${fmt(S.total)}`, `⭐ Premium: ${fmt(S.premium)}`, `💰 ${T('Revenue', 'Daromad')}: ${som(S.revenue)} (${fmt(S.paid)} ${T('payments', 'toʻlov')})`, F.visitors != null ? `🧭 ${T('Funnel', 'Voronka')}: ${fmt(F.visitors)} → ${fmt(F.signed)} → ${fmt(F.tried)} → ${fmt(F.paid)}` : '', Iq && Iq.rev_all != null ? `🏦 ${T('All-time revenue', 'Jami daromad')}: ${som(Iq.rev_all)}` : '', S.pending ? `⏳ ${T('Receipts waiting', 'Kutayotgan cheklar')}: ${fmt(S.pending)}` : ''].filter(Boolean).join('\n');
  }
  async function copy(text, btn) {
    let ok2 = false;
    try { await navigator.clipboard.writeText(text); ok2 = true } catch (e) { try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); ok2 = document.execCommand('copy'); t.remove() } catch (x) { } }
    if (btn) { const o = btn.innerHTML; btn.innerHTML = ok2 ? I('check') + T('Copied', 'Nusxalandi') : T('Copy failed', 'Nusxalanmadi'); setTimeout(() => { if (btn.isConnected) btn.innerHTML = o }, 1600) }
   
    return ok2;
  }

  /* ---------- page ---------- */
  let TIMER = 0;
  function hello() { const h = tz(Date.now()).getUTCHours(); return h < 5 ? T('Good night', 'Xayrli tun') : h < 11 ? T('Good morning', 'Xayrli tong') : h < 18 ? T('Good afternoon', 'Xayrli kun') : T('Good evening', 'Xayrli kech') }
  function heroHTML(C) {
    const { S, days } = C, nm = S.online_names || [];
    const young = S.track_from ? Date.now() - new Date(S.track_from) < days * 864e5 : true;
    return `<div class="ahero"><div class="ahr"><div><h1>${hello()}, ${esc((() => { try { return (JSON.parse(sessionStorage.getItem('mls_role') || 'null') || {}).name } catch (e) { return '' } })() || 'Admin')}!</h1><div class="sub">${T('Statistics', 'Statistika')} · ${T('updated', 'yangilandi')} ${dt(S.now)} · ${T('Tashkent time', 'Toshkent vaqti')}</div>
      <div class="alive" id="adLive"><span class="dot"></span><b>${fmt(S.online)}</b><span>${T('on the site now', 'kishi hozir saytda')}</span>${nm.length ? `<span class="avs" title="${esc(nm.join(', '))}">${nm.slice(0, 4).map(n => `<span>${esc(ini(n))}</span>`).join('')}${nm.length > 4 ? `<span class="more">+${nm.length - 4}</span>` : ''}</span>` : ''}</div></div>
      <div class="actl"><div class="seg" role="tablist" aria-label="${T('Period', 'Davr')}">${[1, 7, 30, 90].map(d => `<button class="${d === days ? 'on' : ''}" data-days="${d}" aria-pressed="${d === days}">${{ 1: T('Today', 'Bugun'), 7: T('7 d', '7 kun'), 30: T('30 d', '30 kun'), 90: T('90 d', '90 kun') }[d]}</button>`).join('')}</div>
       <button class="hb2" id="adRef" aria-label="${T('Refresh', 'Yangilash')}" title="${T('Refresh', 'Yangilash')}">${I('refresh-cw')}</button><button class="hb2" id="adRep" title="${T('Copy a short report for Telegram', 'Telegram uchun qisqa hisobotni nusxalash')}">${I('copy')}${T('Report', 'Hisobot')}</button></div></div>
      ${young && S.track_from ? `<p class="young">ℹ️ ${T(`Visits are counted since ${dt(S.track_from)}.`, `Tashriflar ${dt(S.track_from)} dan beri sanalmoqda.`)}</p>` : ''}</div>`;
  }
  function render(C, tab, animate) {
    const ad = app.querySelector('.ad'); if (!ad) return;
    const box = inbox(C.S, C.I, C.A), errs = (C.S.errors || []).length;
    const tabs = TABS().map(([k, ic, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-tab="${k}">${I(ic)}${l}${k === 'home' && box.left ? `<span class="bd">${box.left}</span>` : ''}${k === 'tech' && errs ? `<span class="bd">${errs}</span>` : ''}</button>`).join('');
    ad.innerHTML = heroHTML(C) + kpiHTML() + `<div class="atabs" role="tablist">${tabs}</div><div id="adPane">${PANES[tab](C)}</div>`;
    if (!animate) ad.classList.add('nomo');
    play(ad); bindLine(C.S.daily || []); bind(C, tab); kpiBind(); kpiLoad(); if (window.prfAdmin && ad.querySelector('#adRev')) prfAdmin(ad.querySelector('#adRev'));
  }
  function bind(C, tab) {
    const ad = app.querySelector('.ad'); if (!ad) return;
    ad.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { go('stats', +b.dataset.days) });
    const ref = ad.querySelector('#adRef'); if (ref) ref.onclick = async () => { ref.classList.add('spin'); try { kpiLoad(true); const N = await load(C.days, true); render(N, tab, true) } catch (e) { alertBox(e.message) } ref.classList.remove('spin') };
    const rep = ad.querySelector('#adRep'); if (rep) rep.onclick = () => copy(reportText(C), rep);
    ad.onclick = e => {
      const t = e.target.closest('[data-tab]'); if (t && ad.contains(t)) { e.preventDefault(); const k = t.dataset.tab; store.set('adTab', k); render(C, k, true); const tb = app.querySelector('.atabs'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView({ block: 'start' }); return }
      const c = e.target.closest('[data-copy]'); if (c) { copy(c.dataset.copy, c); return }
      const c2 = e.target.closest('[data-copy2]'); if (c2) { copy(c2.dataset.copy2); return }
      const d = e.target.closest('[data-done]'); if (d) { const id = d.dataset.done, s = doneSet(); s.has(id) ? s.delete(id) : s.add(id); store.set(DONE_KEY(), [...s]); if (window.prepSfx && s.has(id)) try { prepSfx('good') } catch (x) { } render(C, 'home', false); return }
    };
    ad.querySelectorAll('.k[data-tab]').forEach(k => k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); k.click() } });
    const gb = ad.querySelector('#adGoalB'); if (gb) gb.onclick = async () => { const v = await rdText(T('Monthly revenue goal (soʻm):', 'Oylik daromad maqsadi (soʻm):'), store.get('adGoal', '') || ''); if (v == null) return; const n = +String(v).replace(/\D/g, ''); store.set('adGoal', n || 0); render(C, 'home', true) };
    const f = ad.querySelector('#adFind'); if (f) { const out = ad.querySelector('#adRes'); f.onsubmit = e => { e.preventDefault(); find(ad.querySelector('#adQ').value, out) }; ad.querySelector('#adCsv').onclick = e => exportCsv(e.currentTarget) }
    const b = ad.querySelector('#gwBcGo'); if (b) b.onclick = async () => {
      const t = ad.querySelector('#gwBc').value.trim(), er = ad.querySelector('#gwBcE');
      if (t.length < 10) return er.textContent = T('Write the message.', 'Xabarni yozing.');
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('Tap again to send to everyone', 'Hammaga yuborish uchun yana bosing'); b.classList.add('rec'); return }
      b.disabled = true;
      try { const r = await rpc('admin_bcast', { pw: tpw(), p_text: t }); er.textContent = '✅ ' + T(`Sending: Telegram ${r.tg}, push ${r.push}.`, `Yuborilmoqda: Telegram ${r.tg}, push ${r.push}.`) }
      catch (x) { b.disabled = false; delete b.dataset.sure; er.textContent = x.message }
    };
  }
  /* live "on the site now" every 60 s while the page is open and visible */
  function liveLoop(days) {
    clearInterval(TIMER);
    TIMER = setInterval(async () => {
      if (!window.__curView || window.__curView() !== 'stats') return clearInterval(TIMER);
      if (document.visibilityState !== 'visible') return;
      try { const N = await load(days, true), el = app.querySelector('#adLive b'); if (el) el.textContent = fmt(N.S.online) } catch (e) { }
    }, 60e3);
  }

  RV.stats = async function (arg) {
    if (!isT() || !isAdm()) return go('teacher');
    const days = [1, 7, 30, 90].includes(+arg) ? +arg : (store.get('adDays', 7) || 7);
    store.set('adDays', days);
    let tab = store.get('adTab', 'home'); if (!PANES[tab]) tab = 'home';
    if (!CACHE || CACHE.days !== days) app.innerHTML = `<div class="ad"><div class="ahero" style="min-height:150px"><h1>${T('Statistics', 'Statistika')}</h1><div class="sub">${T('Loading…', 'Yuklanmoqda…')}</div></div><div style="margin-top:16px">${skel(4)}</div></div>`;
    let C;
    try { C = await load(days) }
    catch (e) {
      app.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto"><h3>📊 ${T('Statistics', 'Statistika')}</h3><p class="note">${noFn(e.message) ? T('Run admin_dashboard.sql in Supabase (SQL Editor → New query → paste → Run), then open this page again.', 'Supabase’da admin_dashboard.sql ni ishga tushiring (SQL Editor → New query → paste → Run), keyin bu sahifani qayta oching.') : esc(e.message)}</p></div>`;
      return;
    }
    if (window.__curView && window.__curView() !== 'stats') return;
    if (!app.querySelector('.ad')) app.innerHTML = '<div class="ad"></div>';
    render(C, tab, true);
    liveLoop(days);
  };
})();
