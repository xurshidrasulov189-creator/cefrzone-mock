/* CEFRprep — admin Statistika dashboard (view 'stats'). Loaded on demand by brand/admin.js (not in index.html) the first
   time an admin opens Statistika. 2026-12-14 redesign: one page with tabs (Umumiy · Oʻquvchilar · Pul · Kontent · Marketing · Texnik), "Bugungi ishlar" inbox
   with ready Telegram messages, monthly goal ring, sparklines, count-up / draw-in motion. Reads admin_stats + admin_funnel
   (admin_dashboard.sql, growth_funnel.sql), admin_insights / admin_student / admin_export (admin_insights.sql), admin_grow /
   admin_bcast (grow_features.sql). No new SQL. Uses main-script globals at call time: app, T, esc, rpc, store, go, isT, isAdm, tpw, cloudOn, skel.
   2026-12-22: white look (brand/adskin.css) with the parts in the left sidebar on computers (brand/admin.js), 4 key tiles, smooth charts.
   When you change this file, bump AD_SRC ?v= in brand/admin.js. */
(function () {
  /* =====================================================================
     dashboard
     ===================================================================== */
  const css = `
.ad{max-width:1900px;margin:0 auto;min-width:0}
/* chart colours if brand/adskin.css did not load */
body:not(.admx) .ad{--s1:#2f6fd6;--s2:#16a06a;--s3:#d9822b;--s4:#7c5cff}
.ad h2{margin:0 0 10px;font-size:19px}.ad h3{margin:0 0 10px;font-size:16px;display:flex;align-items:center;gap:8px}.ad h3 .li{color:var(--mut)}
.ad .card{margin:0;min-width:0}.ad .note2{font-size:13px;color:var(--mut)}.ad svg{display:block}.ad svg.li{display:inline-block}
.ad .cow{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -4px;padding:0 4px}
.ad table{width:100%;border-collapse:collapse;font-size:14px}.ad td,.ad th{padding:8px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}.ad tr:last-child td{border-bottom:0}
.ad th{font-size:12px;color:var(--mut);font-weight:600}.ad td.n,.ad th.n{text-align:right;font-variant-numeric:tabular-nums}
.ad .pl{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--soft);margin-left:4px;vertical-align:1px}.ad .pl.am{background:var(--amb-s,#fff3dc);color:var(--amb-d,#b26b00)}
/* page head */
.ad .ahero{padding:2px 4px 0}
.ad .ahero h1{font-size:clamp(25px,2.6vw,36px);font-weight:600;margin:0;display:flex;align-items:center;gap:10px;letter-spacing:-.028em}.ad .ahero h1 .li{color:var(--s3);font-size:.95em;flex:none}
.ad .ahero .sub{color:var(--mut);font-size:14px;margin-top:5px;display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}
.ad .ahr{display:flex;gap:12px 16px;justify-content:space-between;align-items:center;flex-wrap:wrap}
.ad .alive{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--mint-d);background:var(--mint-s);border-radius:9px;padding:3px 9px}.ad .alive b{font-variant-numeric:tabular-nums}
.ad .dot{width:8px;height:8px;border-radius:50%;background:var(--s2);flex:none}
@media(min-width:1100px) and (max-width:1439px){.ad .ahero .upd{display:none}}
.ad .actl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ad .seg,.ad .kseg{display:inline-flex;border-radius:13px;padding:3px;background:var(--soft);border:1px solid var(--line)}
html body .ad .seg button,html body .ad .kseg button{border:0!important;border-radius:10px;min-height:42px;padding:4px 13px;background:transparent!important;box-shadow:none;color:var(--mut);font-weight:700;font-size:13.5px}
html body .ad .seg button.on,html body .ad .kseg button.on{background:var(--card)!important;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.14)}
html body .ad .hb2{position:relative;min-height:44px;min-width:44px;border-radius:13px;background:var(--card);border:1px solid var(--line);color:var(--ink);box-shadow:var(--sh-1);display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:0 12px;font-weight:700;font-size:14px}
html body .ad .hb2.pri{background:var(--acc);color:var(--acc-ink);border-color:transparent;padding:0 16px}.ad .hb2 .rd{position:absolute;top:9px;right:10px;width:8px;height:8px;border-radius:50%;background:var(--red);box-shadow:0 0 0 2px var(--card)}
.ad .hb2.spin .li{animation:adSpin .8s linear infinite}@keyframes adSpin{to{transform:rotate(360deg)}}
.ad .young{margin:8px 0 0;font-size:12.5px;color:var(--mut)}
/* tabs */
.ad .atabs{position:sticky;top:calc(var(--hdrh,64px) + 6px);z-index:5;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;margin:14px 0 0;padding:4px;border-radius:16px;background:var(--card);border:1px solid var(--line);box-shadow:var(--sh-1)}
.ad .atabs::-webkit-scrollbar{display:none}
html body .ad .atabs button{flex:none;border:0;box-shadow:none;background:transparent;min-height:44px;padding:6px 13px;border-radius:12px;font-weight:700;font-size:14px;color:var(--mut);display:inline-flex;align-items:center;gap:7px}
html body .ad .atabs button.on{background:color-mix(in srgb,var(--s1) 13%,var(--card));color:var(--ink);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--s1) 26%,transparent)}.ad .atabs button.on .li{color:var(--s1)}
.ad .bd{min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;display:inline-grid;place-items:center;line-height:1}html[data-pt=dark] .ad .bd{color:#2a0708}
#adPane{margin-top:16px}
/* grids */
.ad .kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}@media(max-width:900px){.ad .kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ad .kp.k4{grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:900px){.ad .kp.k4{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ad .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}.ad .g21{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:14px;margin-top:14px}.ad .cols{align-items:start}.ad .col{min-width:0;display:flex;flex-direction:column;gap:14px}.ad .col>.g2{margin-top:0}
@media(max-width:900px){.ad .cols>.col{display:contents}.ad #adJobs{order:-1}.ad .cols .g2{margin-top:0}.ad .g2,.ad .g21{grid-template-columns:minmax(0,1fr)}}
.ad .sec{margin-top:14px}
/* KPI tiles */
.ad .k{position:relative;overflow:hidden;padding:15px 17px 14px;border-radius:22px;background:var(--card);border:1px solid var(--glass-b);text-align:left;display:block;width:100%;box-shadow:var(--sh-1);transition:transform .2s var(--ease),box-shadow .2s}
.ad .k[data-tab]{cursor:pointer}.ad .k[data-tab]:hover{transform:translateY(-2px);box-shadow:var(--sh)}
.ad .k .l{font-size:13.5px;color:var(--mut);font-weight:600;display:flex;align-items:center;gap:9px;min-width:0}.ad .k .l>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.ad .k .l>.li{--c:var(--s1);flex:none;box-sizing:border-box;width:32px;height:32px;padding:7px;border-radius:10px;color:var(--c);background:color-mix(in srgb,var(--c) 15%,var(--card))}
.ad .kp>.k:nth-child(4n+2) .l>.li,.ad .k5>.k:nth-child(4n+2) .l>.li{--c:var(--s2)}.ad .kp>.k:nth-child(4n+3) .l>.li,.ad .k5>.k:nth-child(4n+3) .l>.li{--c:var(--s4)}.ad .kp>.k:nth-child(4n+4) .l>.li,.ad .k5>.k:nth-child(4n+4) .l>.li{--c:var(--s3)}
.ad .k .l>.dl{margin-left:auto;flex:none;overflow:visible}
.ad .k .v{font-size:29px;font-weight:800;line-height:1.15;margin-top:9px;font-variant-numeric:tabular-nums;letter-spacing:-.03em}.ad .k .v.sm{font-size:23px}
.ad .k .s{font-size:12.5px;color:var(--mut);margin-top:4px}.ad .k.hs .v,.ad .k.hs .s{padding-right:104px}.ad .k svg.sp{position:absolute;right:15px;bottom:14px;width:96px;height:38px;overflow:visible}
.ad .dl{font-size:12px;font-weight:700;padding:3px 7px;border-radius:8px;margin-left:8px;vertical-align:5px;letter-spacing:0;white-space:nowrap}.ad .dl.up{background:var(--mint-s,#e2f8ee);color:var(--mint-d,#16a06a)}.ad .dl.dn{background:color-mix(in srgb,var(--red) 13%,var(--card));color:var(--red,#e5484d)}
.ad .k.amb .v{color:var(--amb-d,#b26b00)}html[data-pt=dark] .ad .k.amb .v{color:var(--amb,#ffb547)}
/* small wells inside a card */
.ad .wl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px}.ad .wl button,.ad .wl div{text-align:left;border:0!important;border-radius:13px;background:var(--soft)!important;box-shadow:none;padding:9px 12px;min-height:44px;font-weight:500;color:var(--ink);display:block}.ad .wl small{display:block;font-size:12px;color:var(--mut)}.ad .wl b{font-size:17px;font-variant-numeric:tabular-nums}.ad .wl .am b{color:var(--amb-d,#a35f00)}
.ad .don{display:flex;align-items:center;gap:22px;flex-wrap:wrap}.ad .don svg{width:138px;height:138px;flex:none}.ad .don .dll{flex:1;min-width:150px;display:grid;gap:10px;font-size:14px}.ad .don .dll span{display:flex;align-items:center;gap:8px}.ad .don .dll i{width:9px;height:9px;border-radius:50%;flex:none}.ad .don .dll b{margin-left:auto;font-variant-numeric:tabular-nums}
/* inbox */
.ad .ibx{display:flex;flex-direction:column;gap:8px}
.ad .it{border:1px solid var(--line);border-radius:14px;background:var(--card2,var(--card));overflow:hidden;transition:opacity .3s}
.ad .it>summary{list-style:none;display:flex;align-items:center;gap:12px;padding:11px 12px;cursor:pointer;min-height:52px}.ad .it>summary::-webkit-details-marker{display:none}
.ad .it .ii{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-size:18px;flex:none}
.ad .it .tt{flex:1;min-width:0}.ad .it .tt b{display:block;font-size:14.5px}.ad .it:not([open]) .tt small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ad .it .tt small{display:block;color:var(--mut);font-size:12.5px;margin-top:1px}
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
.ad .ring{width:auto;height:auto;margin:0;display:flex;align-items:center;gap:16px;flex-wrap:wrap}.ad .ring svg{width:116px;height:116px;flex:none;transform:rotate(-90deg)}
.ad .ring .rv{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}.ad .ring circle.on{transition:stroke-dashoffset 1.2s var(--ease)}
.ad .fun{display:flex;flex-direction:column;gap:6px}.ad .fun .fs{position:relative;border-radius:10px;padding:8px 12px;color:#fff;font-size:13.5px;display:flex;justify-content:space-between;gap:8px;margin:0 auto;min-width:46%;transition:width .9s var(--ease)}
.ad{--fs1:#1d4fa5;--fs2:#4a5fd0;--fs3:#8e44c4;--fs4:#1b7f35}html[data-pt=dark] .ad{--fs1:var(--s1);--fs2:#8c96f0;--fs3:var(--s4);--fs4:var(--s2)}.ad .fun .fs{color:#fff}html[data-pt=dark] .ad .fun .fs{color:#0f2a4a}.ad .fun .fs b{font-variant-numeric:tabular-nums}.ad .fun .fs span{opacity:.85}
/* charts */
.ad .ch{position:relative}.ad .ch svg{width:100%;height:auto;overflow:visible}
.ad .pfun{list-style:none;margin:0;padding:0;display:grid;gap:8px}.ad .pfun li{display:grid;grid-template-columns:26px minmax(0,1.3fr) minmax(60px,1fr) auto 40px;align-items:center;gap:8px;font-size:14px}.ad .pfi svg{width:18px;height:18px;color:var(--mut)}.ad .pft{min-width:0}.ad .pfb{padding:0;border:0;height:8px;border-radius:99px;background:var(--soft);overflow:hidden}.ad .pfb i{display:block;height:100%;border-radius:99px;background:var(--amb,#ffb547)}.ad .pfun b{text-align:right}.ad .pfun small{color:var(--mut);text-align:right}
@media(max-width:560px){.ad .pfun li{grid-template-columns:22px minmax(0,1fr) auto 36px}.ad .pfb{grid-column:2/-1;grid-row:2}}
.ad .tip{position:absolute;pointer-events:none;background:var(--card);color:var(--ink);border:1px solid var(--line);box-shadow:var(--sh);font-size:12.5px;padding:8px 11px;border-radius:11px;white-space:nowrap;transform:translate(-50%,-110%);display:none;z-index:2}
.ad .lg{display:flex;gap:16px;font-size:12.5px;color:var(--mut);margin-bottom:6px;flex-wrap:wrap}.ad .lg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}
.ad .hb{display:grid;grid-template-columns:minmax(80px,150px) minmax(0,1fr) auto;gap:9px 10px;align-items:center;font-size:14px}
.ad .hb .b{height:7px;border-radius:999px;background:var(--s1);min-width:3px;width:0;transition:width .8s var(--ease)}
.ad .hb .tr{background:var(--soft);border-radius:999px}.ad .hb .n{font-variant-numeric:tabular-nums;font-weight:700;text-align:right;white-space:nowrap}
.ad .hm{display:grid;grid-template-columns:24px repeat(24,minmax(0,1fr));gap:2px;font-size:10px;color:var(--mut)}.ad .hm div{height:15px;border-radius:3px}.ad .hm .x{text-align:center;height:auto}
.ad .mb{display:flex;align-items:flex-end;gap:10px;height:170px;padding-top:18px}.ad .mb .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:12px;color:var(--mut);min-width:0}
.ad .mb .bar{overflow:visible;flex:none;width:100%;max-width:52px;border-radius:8px 8px 3px 3px;background:var(--s1);min-height:3px;position:relative;transform-origin:bottom;transition:transform .8s var(--ease)}
.ad .mb .bar.cur{background:var(--s3)}.ad .mb .bar b{position:absolute;top:-17px;left:50%;transform:translateX(-50%);font-size:11px;color:var(--ink);white-space:nowrap}
.ad .co td,.ad .co th{text-align:center;font-variant-numeric:tabular-nums}.ad .co td:first-child,.ad .co th:first-child{text-align:left}.ad .co td.c{border-radius:6px;font-weight:700;border:2px solid var(--card)}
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
.ad .rth{margin:18px 0 8px;font-size:14px}.ad .rtb{display:flex;align-items:flex-end;gap:4px;height:170px}.ad .rtb>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:20px;position:relative;box-sizing:border-box}.ad .rtb b{font-size:12px;line-height:18px;font-variant-numeric:tabular-nums}.ad .rtb i{display:block;width:100%;max-width:46px;flex:none;border-radius:4px;margin-top:2px}.ad .rtb small{position:absolute;bottom:0;font-size:11px;color:var(--mut);white-space:nowrap}.ad .rtb.many{gap:1px}
.ad .bcast textarea{width:100%;min-height:96px}
@media(max-width:600px){.ad .seg button{padding:4px 9px}.ad .dl{font-size:10.5px;padding:1px 5px}.ad .actl{width:100%}.ad .actl .seg{flex:1 1 100%}.ad .actl .seg button{flex:1}.ad .actl .hb2.pri{flex:1}.ad .k .l{gap:7px;font-size:12.5px}.ad .k .l>.li{width:28px;height:28px;padding:6px;border-radius:9px}.ad .k.hs .v,.ad .k.hs .s{padding-right:0}.ad .k{padding:12px 13px 11px;border-radius:18px}.ad .k .v{font-size:23px}.ad .k .v.sm{font-size:17px}.ad .k .sp{display:none}.ad .hb{grid-template-columns:minmax(70px,110px) minmax(0,1fr) auto;font-size:13px}.ad td,.ad th{padding:7px 5px}.ad table{font-size:13px}.ad .ring svg{width:92px;height:92px}}
@media(prefers-reduced-motion:reduce){.ad *,.ad *::after{animation:none!important;transition:none!important}.ad .draw{stroke-dashoffset:0}.ad .area{opacity:1}}
.ad .akpi{margin:0}.ad .akpi .k{border-color:transparent;background:var(--soft);border-radius:16px}.ad .akpi .k .l>.li{width:28px;height:28px;padding:6px}.ad .akh{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.ad .akh h3{margin:0}
.ad .k5{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}@media(max-width:560px){.ad .k5{grid-template-columns:repeat(2,minmax(0,1fr))}.ad .k5>.k:last-child{grid-column:1/-1}}
.ad .k5 .k{box-shadow:none}.ad .k5 .k .v{font-size:24px}.ad .k5 .k .v.sm{font-size:18px}@media(max-width:600px){.ad .k5 .k .v{font-size:21px}.ad .k5 .k .v.sm{font-size:16px}}.ad .akpi .note2.foot{margin:10px 0 0;font-size:12px}
/* 2026-12-29 quieter look: numbers first, one accent, hairlines instead of boxes and colour chips */
.ad .find1{font-size:clamp(17px,1.5vw,21px);line-height:1.45;letter-spacing:-.012em;color:var(--mut);margin:2px 4px 18px;max-width:46em;text-wrap:pretty;animation:adIn .5s var(--ease) both}.ad .find1 b{color:var(--ink);font-weight:600}
.admx .ad .k{border-radius:16px;padding:18px 20px 17px}
.admx .ad .k .l{font-weight:500;font-size:14px;gap:8px}
.admx .ad .k .l>.li{--c:var(--mut)!important;width:18px;height:18px;padding:0;background:none;border-radius:0}
.admx .ad .k .v,.admx .ad .k .v.sm{font-size:clamp(25px,2.35vw,36px);font-weight:600;letter-spacing:-.04em;margin-top:14px;white-space:nowrap}
.admx .ad .k .s{font-size:13px;margin-top:5px}
.admx .ad .dl{background:none!important;padding:0;font-size:13.5px;font-weight:600}.admx .ad .dl.up{color:var(--s1)}.admx .ad .dl.dn{color:var(--mut)}.admx .ad .apod .apst{color:var(--ink)}.admx .ad .bd{background:var(--acc);color:var(--acc-ink)}
.admx .ad .k.hs .s{padding-right:96px}.admx .ad .k.hs .v{padding-right:0}.admx .ad .k svg.sp{right:18px;bottom:16px;width:84px;height:32px}
.admx .ad .akpi .k{background:none;border:0;border-top:1px solid var(--line);border-radius:0;padding:14px 2px 6px}.admx .ad .k5{gap:10px 26px}.admx .ad .akpi .k .v,.admx .ad .akpi .k .v.sm{font-size:21px!important;margin-top:8px;white-space:normal}.admx .ad .akpi .dl{margin-left:6px;vertical-align:2px;display:inline-block}
.admx .ad h3{font-size:17px;font-weight:600;letter-spacing:-.015em;margin-bottom:14px}.admx .ad h3>.li{display:none}
.admx .ad .fnl{list-style:none;margin:0;padding:0;display:grid;gap:15px}.admx .ad .fnl li,.ad .fnl li{display:grid;grid-template-columns:minmax(0,1fr) auto 44px;gap:7px 4px;align-items:baseline;font-size:15px}
.ad .fnl{list-style:none;margin:0;padding:0}.ad .fnl b{font-weight:600;font-variant-numeric:tabular-nums}.ad .fnl small{color:var(--mut);font-size:13px;text-align:right;font-variant-numeric:tabular-nums}
.ad .fnl i{grid-column:1/-1;height:4px;border-radius:4px;background:var(--soft);overflow:hidden}.ad .fnl u{display:block;height:100%;width:0;border-radius:4px;background:var(--s1);transition:width .9s var(--ease)}
.admx .ad .hb{gap:15px 12px;font-size:15px}.admx .ad .g2 .hb{grid-template-columns:minmax(0,112px) minmax(40px,1fr) auto}.admx .ad .hb .b,.admx .ad .hb .tr{height:4px}.admx .ad .hb .n{font-weight:600}
.admx .ad .ibx{gap:0;margin:0 -8px}.admx .ad .it{border:0;border-radius:12px;background:none}.admx .ad .it+.it{border-top:1px solid var(--line);border-radius:0}
.admx .ad .it>summary{padding:13px 8px;min-height:62px;transition:background .18s;border-radius:12px}.admx .ad .it>summary:hover{background:var(--soft)}
.admx .ad .it .ii{width:20px;height:20px;background:none!important;color:var(--mut)!important;border-radius:0}.admx .ad .it .ii.t-red{color:var(--red)!important}
.admx .ad .it .tt b{font-weight:600;font-size:15px}.admx .ad .it .tt small{font-size:13px}.admx .ad .it .cn{background:none;font-size:19px;font-weight:600;padding:0;min-width:22px}
.admx .ad .it.done .cn{color:var(--s1)}.admx .ad .it .chev{transition:transform .25s var(--ease),opacity .2s;opacity:.55}
.admx .ad .wl{gap:0;border-top:1px solid var(--line);margin-top:18px;padding-top:12px}.admx .ad .wl button,.admx .ad .wl div{background:none!important;padding:4px 0;border-radius:0}.admx .ad .wl b{font-size:19px;font-weight:600}
.admx .ad .ring .rv{font-weight:600;letter-spacing:-.03em}.admx .ad .alive{background:none;padding:0;color:var(--mut);font-weight:500}.admx .ad .alive b{color:var(--ink)}
.admx .ad .alive .dot{background:var(--s1);position:relative}.admx .ad .alive .dot::after{content:"";position:absolute;inset:0;border-radius:50%;background:var(--s1);animation:adLive 2.4s ease-out infinite}@keyframes adLive{from{opacity:.55;transform:scale(1)}70%,to{opacity:0;transform:scale(2.8)}}
html body.admx .ad .hb2,html body.admx .ad .hb2.pri{box-shadow:none;font-weight:600}html body.admx .ad .seg,html body.admx .ad .kseg{border:0;border-radius:12px}html body.admx .ad .seg button,html body.admx .ad .kseg button{font-weight:600;border-radius:9px}
.admx .ad .mb .bar{background:color-mix(in srgb,var(--s1) 38%,var(--card))}.admx .ad .mb .bar.cur{background:var(--s1)}.admx .ad .lg{font-size:13.5px}.admx .ad .lg i{height:2px;width:16px}
@media(max-width:600px){.admx .ad .k{padding:14px 15px 13px}.admx .ad .k .v,.admx .ad .k .v.sm{font-size:clamp(20px,5.9vw,25px);margin-top:9px}.admx .ad .k .l{font-size:13px}.admx .ad .k .l>.li{display:none}.admx .ad .k.hs .s{padding-right:0}.admx .ad .dl{font-size:12.5px}}
@supports(font-size:1cqw){.admx .ad .k{container-type:inline-size}.admx .ad .k .v,.admx .ad .k .v.sm{font-size:clamp(17px,13cqw,34px)}}
@media(prefers-reduced-motion:reduce){.admx .ad .alive .dot::after{display:none}}
/* 2026-12-30 "Kapital": revenue on one deep navy panel, three soft cards, receipts and plans under it */
.ad.busy #adPane{opacity:.55;transition:opacity .2s;pointer-events:none}.ad.swap .pane,.ad.swap .pane>*,.ad.swap .ahero{animation:none}
.admx .ad .pane>*{animation:adRise .56s var(--ez) both}@keyframes adRise{from{opacity:0;transform:translateY(22px)}}.admx .ad .pane>*:nth-child(2){animation-delay:.07s}.admx .ad .pane>*:nth-child(3){animation-delay:.14s}.admx .ad .pane>*:nth-child(4){animation-delay:.21s}.admx .ad .pane>*:nth-child(n+5){animation-delay:.28s}
.admx .ad .pane{animation:none}.admx .ad :is(.kp,.g2,.g21,.col){gap:20px}.admx .ad :is(.g2,.g21,.sec){margin-top:20px}.admx .ad .col>.g2{margin-top:0}.admx .ad .card{padding:24px}
.ad .vlt{padding:26px 30px 16px}.ad .vlt .vh{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;color:var(--mut);font-size:15px}
.ad .vlt .vn{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 12px;margin-top:4px}.ad .vlt .vn>b{font-size:clamp(36px,5.2vw,62px);font-weight:600;letter-spacing:-.035em;line-height:1.22;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums}.ad .vlt .vn small{font-size:18px;color:var(--mut)}
.ad .vlt .vp{margin:0;color:var(--mut);font-size:14.5px}.ad .vlt .vp em{font-style:normal;font-weight:700;color:#3ddc97;margin-right:4px}.ad .vlt .vp em.dn{color:#ffb4ab}
html body.admx .ad .vlt .seg{background:#ffffff14}html body.admx .ad .vlt .seg button{color:#b7c8dc}html body.admx .ad .vlt .seg button.on{background:#ffffff2b!important;color:#fff;box-shadow:none}
.ad .vch{position:relative;height:clamp(190px,30vh,280px);margin-top:12px;touch-action:pan-y}.ad .vch svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.ad .vch text{fill:#a9bcd4;font-size:12.5px}.ad .vch .gd line{stroke:#ffffff1c}
.ad .vch .l1{fill:none;stroke:#3ddc97;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}.ad .vch .l2{fill:none;stroke:#8ea5c2;stroke-width:1.6;stroke-dasharray:5 5}.ad .vch .cx{stroke:#ffffff59}.ad .vch .c1{fill:#fff;stroke:#3ddc97;stroke-width:3}.ad .vch .c2{fill:#8ea5c2}
.ad .vch .vt{position:absolute;left:0;top:0;pointer-events:none;opacity:0;background:#1d3e66;color:#fff;border-radius:12px;padding:9px 13px;font-size:13px;line-height:1.45;white-space:nowrap;box-shadow:0 12px 30px -10px #000a;transition:opacity .15s}.ad .vch .vt b{display:block;font-size:15.5px}.ad .vch .vt span{color:#a9bcd4;display:block}
.ad .vch.off{height:auto;margin:14px 0 8px;color:var(--mut);font-size:14px}
.ad .dg{display:inline-block;height:1.22em;overflow:hidden;vertical-align:top}.ad .dg>i{display:block;font-style:normal;line-height:1.22;text-align:center;transition:transform .8s var(--ez,ease)}
.admx .ad .kp.k3{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:20px}.admx .ad .kp.k3 .k{padding:22px 24px;border-radius:18px;min-height:128px}
@media(max-width:760px){.admx .ad .kp.k3{grid-template-columns:minmax(0,1fr);gap:12px;margin-top:14px}.admx .ad .kp.k3 .k{min-height:0;padding:16px 18px}.admx .ad .kp.k3 .k .v{font-size:27px!important;margin-top:4px}.admx .ad .kp.k3 .k svg.sp{display:block;width:112px;height:44px}.admx .ad .kp.k3 .k .s{padding-right:120px}.ad .vlt{padding:20px 18px 12px}.ad .vlt .vh .seg{width:100%}html body.admx .ad .vlt .seg button{flex:1;padding:4px 6px}.admx .ad .card{padding:18px}.admx .ad :is(.kp,.g2,.g21,.col){gap:14px}.admx .ad :is(.g2,.g21,.sec){margin-top:14px}}
.admx .ad .card .kp .k{box-shadow:none;background:var(--card2);padding:16px 18px}.admx .ad .kp.axv{padding:8px}.admx .ad .axv .k .l>.li{color:#a9bcd4}.admx .ad .axv .k[data-tab]:hover{transform:none}
.ad .rcs{display:grid}.ad .rc{display:grid;grid-template-columns:44px minmax(0,1.3fr) auto auto;gap:8px 14px;align-items:center;padding:13px 0;border-top:1px solid var(--line)}.ad .rc:first-child{border-top:0;padding-top:2px}
html body .ad .rc .rt{width:44px;height:44px;min-height:44px;padding:0;border:0;border-radius:12px;background:var(--on,var(--soft));color:var(--ink);font-weight:700;font-size:14px;display:grid;place-items:center;overflow:hidden;box-shadow:none}.ad .rc .rt img{width:100%;height:100%;object-fit:cover;cursor:zoom-in}
.ad .rc .rn b{display:block;font-weight:650;font-size:15px;overflow-wrap:anywhere}.ad .rc .rn small{color:var(--mut);font-size:13px}.ad .rc .rs{font-weight:700;font-size:15.5px;font-variant-numeric:tabular-nums;white-space:nowrap}.ad .rc .ra{display:flex;gap:8px}
html body .ad .rc .ra button{min-height:44px;padding:0 15px;border-radius:12px;font-size:14px;font-weight:650;justify-content:center}html body .ad .rc .ra button:not(.pri){background:none;border:1px solid var(--line);color:var(--ink);box-shadow:none}
@media(max-width:760px),(min-width:901px) and (max-width:1240px){.ad .rc{grid-template-columns:44px minmax(0,1fr) auto}.ad .rc .ra{grid-column:1/-1}.ad .rc .ra button{flex:1}}
.ad .spl{display:flex;height:46px;gap:3px;margin:4px 0 10px;animation:adWipe .8s .35s var(--ez,ease) both}@keyframes adWipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}.ad .spl i{flex:var(--v) 1 0;min-width:6px;background:var(--k);border-radius:5px;transition:flex .4s var(--ez,ease),opacity .2s}.ad .spl i:first-child{border-top-left-radius:12px;border-bottom-left-radius:12px}.ad .spl i:last-child{border-top-right-radius:12px;border-bottom-right-radius:12px}
.ad .pll>div{display:grid;grid-template-columns:12px 1fr auto auto;gap:12px;align-items:center;min-height:48px;border-top:1px solid var(--line);font-size:15px}.ad .pll>div:first-child{border:0}.ad .pll>div::before{content:"";width:12px;height:12px;border-radius:4px;background:var(--k)}.ad .pll span{color:var(--mut)}.ad .pll b{font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
html[data-pt=dark] .admx .ad .apod .apst{background:#2b5a8f!important;color:#fff}html[data-pt=dark] .admx .ad .co{--s2:#2f7fbf}@media(min-width:1000px){.admx .ad .k5{grid-template-columns:repeat(5,minmax(0,1fr))}}.admx .ad .dl.up{color:var(--mint-d)}.admx .ad .dl.dn{color:var(--red)}.admx .ad h3>.bd{background:none;color:var(--mut);font-size:16px;font-weight:600;padding:0;min-width:0}.admx .ad .alive .dot,.admx .ad .alive .dot::after{background:var(--s2)}
@media(prefers-reduced-motion:reduce){html .ad .dg>i{transition:none!important}}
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
  const ADMIN_PAGES = ['stats', 'teacher', 'settings', 'review', 'history', 'rpay', 'rres', 'lres', 'wteach', 'hwadm', 'hwst', 'hwrep', 'hwrs', 'courseadm', 'ustadm', 'crm', 'adtests', 'partner'];

  /* ---------- charts ---------- */
  function hbars(rows, color) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="hb">${rows.map(([l, n, sub]) => `<span>${esc(l)}</span><div class="tr"><div class="b" data-w="${Math.max(1.5, n / max * 100)}"${color ? ` style="background:${color}"` : ''}></div></div><span class="n">${fmt(n)}${sub ? `${/^%/.test(sub) ? '' : ' '}<span class="note2" style="font-weight:500">${sub}</span>` : ''}</span>`).join('')}</div>`;
  }
  /* smooth line through the points that never overshoots them (monotone cubic) */
  function curve(P) {
    const n = P.length; if (n < 3) return P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1));
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    let s = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 3; s += `C${(P[i][0] + h).toFixed(1)} ${(P[i][1] + m[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)} ${(P[i + 1][1] - m[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)} ${P[i + 1][1].toFixed(1)}` }
    return s;
  }
  function spark(vals, color) {
    if (!vals || vals.length < 2) return '';
    const W = 96, H = 38, max = Math.max(1, ...vals), min = Math.min(...vals), r = max - min || 1;
    const p = vals.map((v, i) => [i / (vals.length - 1) * (W - 4) + 1, H - 4 - (+v - min) / r * (H - 9)]), e = p[p.length - 1];
    const d = curve(p), id = 'sg' + Math.random().toString(36).slice(2, 7);
    return `<svg class="sp" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".26"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path class="area" d="${d}L${e[0]} ${H}L1 ${H}Z" fill="url(#${id})"/><path class="draw" d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle class="area" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="3" fill="${color}"/></svg>`;
  }
  function donut(rows, mid, sub) {
    const sum = rows.reduce((a, r) => a + (+r[1] || 0), 0); if (!sum) return none();
    const R = 54, C = 2 * Math.PI * R, gap = rows.filter(r => r[1]).length > 1 ? 4 : 0; let at = 0;
    return `<div class="don"><svg viewBox="0 0 138 138" role="img" aria-label="${rows.map(r => esc(r[0]) + ' ' + pct(r[1], sum) + '%').join(', ')}"><g transform="rotate(-90 69 69)">${rows.map(r => { const l = r[1] / sum * C, o = at; at += l; return r[1] ? `<circle cx="69" cy="69" r="${R}" fill="none" stroke="${r[2]}" stroke-width="19" stroke-dasharray="${Math.max(1, l - gap).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-o).toFixed(1)}"/>` : '' }).join('')}</g><text x="69" y="70" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">${mid}</text><text x="69" y="86" text-anchor="middle" font-size="11.5" fill="var(--mut)">${sub}</text></svg>
     <div class="dll">${rows.map(r => `<span><i style="background:${r[2]}"></i>${esc(r[0])}<b>${pct(r[1], sum)}%</b></span>`).join('')}</div></div>`;
  }
  const adW = () => matchMedia('(max-width: 600px)').matches ? 380 : matchMedia('(max-width: 900px)').matches ? 560 : 760;
  /* the top of the scale: a round number close above the highest day, so the line fills the chart */
  const niceMax = max => { const s = Math.pow(10, Math.floor(Math.log10(max))), m = max / s; return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find(q => m <= q) * s };
  function lineChart(D) {
    if (!D.length) return none();
    const W = adW(), H = W < 500 ? 260 : 240, L = 36, R = 16, Tp = 14, B = 26, w = W - L - R, h = H - Tp - B, n = D.length;
    const max = Math.max(4, ...D.map(d => Math.max(d.v, d.a)));
    const nice = niceMax(max);
    const x = i => L + (n <= 1 ? w / 2 : i / (n - 1) * w), y = v => Tp + h - v / nice * h;
    const path = k => curve(D.map((d, i) => [x(i), y(+d[k] || 0)]));
    const area = k => path(k) + `L${x(n - 1).toFixed(1)} ${Tp + h}L${x(0).toFixed(1)} ${Tp + h}Z`;
    const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${L + w}" y1="${y(nice * f)}" y2="${y(nice * f)}" stroke="var(--line)" /><text x="${L - 6}" y="${y(nice * f) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${fmt(nice * f)}</text>`).join('');
    const step = Math.ceil(n / 8), lab = D.map((d, i) => (i % step === 0 && n - 1 - i > step / 2) || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${dm(d.d)}</text>` : '').join('');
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
    const max = Math.max(4, ...D.map(d => Math.max(d.v, d.a))), nice = niceMax(max), y = v => Tp + h - v / nice * h;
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
    const cell = (p, n) => { if (p == null) return '<td></td>'; const v = pct(p, n); return `<td class="c" title="${p}/${n}" style="background:color-mix(in srgb,var(--s2) ${Math.round(8 + v * .6)}%,var(--card));">${n ? v + '%' : '—'}</td>` };
    return `<div class="cow"><table class="co"><tr><th>${T('Joined (week of)', 'Qoʻshilgan hafta')}</th><th>${T('people', 'kishi')}</th><th>${T('wk 1', '1-hafta')}</th><th>2</th><th>3</th><th>4</th><th>5</th></tr>${C.map(c => `<tr><td>${dm(c.w)}</td><td>${c.n}</td>${(c.r || []).map(p => cell(p, c.n)).join('')}</tr>`).join('')}</table></div>`;
  }
  function months(M) {
    if (!M.length) return none();
    const max = Math.max(1, ...M.map(m => m.sum)), MN = T('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec', 'Yan Fev Mar Apr May Iyn Iyl Avg Sen Okt Noy Dek').split(' '), cur = new Date().toISOString().slice(0, 7);
    return `<div class="mb">${M.map(m => `<div class="c"><div class="bar${m.m === cur ? ' cur' : ''}" style="height:calc((100% - 50px) * ${Math.max(.015, m.sum / max).toFixed(3)})" title="${som(m.sum)} · ${T('new', 'yangi')} ${m.new} · ${T('renewed', 'uzaytirgan')} ${m.ren}"><b>${m.sum ? short(m.sum).replace(' mln', 'M').replace(' ming', 'k') : '0'}</b></div><div style="margin-top:5px">${MN[+m.m.slice(5) - 1]}</div><div style="font-size:11px">${m.new}+${m.ren}</div></div>`).join('')}</div>`;
  }
  function trendChart(D) {
    const W = 760, H = 220, L = 34, R = 16, Tp = 12, B = 24, w = W - L - R, h = H - Tp - B, n = D.length;
    const x = i => L + (n <= 1 ? w / 2 : i / (n - 1) * w), y = v => Tp + h - v / 100 * h;
    const S = [['r', 'var(--s1)', 'Reading %'], ['l', 'var(--s2)', 'Listening %'], ['w', 'var(--s3)', 'Writing (/75 → %)']];
    const val = (d, k) => d[k] == null ? null : k === 'w' ? Math.round(d.w / 75 * 100) : d[k];
    const path = k => { const runs = [[]]; D.forEach((d, i) => { const v = val(d, k); if (v == null) runs.push([]); else runs[runs.length - 1].push([x(i), y(v)]) }); return runs.filter(q => q.length).map(curve).join('') };
    const dots = (k, c) => D.map((d, i) => { const v = val(d, k); return v == null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${c}"><title>${dm(d.d)}: ${v}%</title></circle>` }).join('');
    const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${L + w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${v}</text>`).join('');
    const lab = D.map((d, i) => i % 2 === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${dm(d.d)}</text>` : '').join('');
    return `<div class="lg">${S.map(s => `<span><i style="background:${s[1]}"></i>${s[2]}</span>`).join('')}</div><div class="ch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Average results by week', 'Haftalik oʻrtacha natijalar')}">${grid}${lab}${S.map(s => `<path class="draw" d="${path(s[0])}" fill="none" stroke="${s[1]}" stroke-width="2.2" stroke-linejoin="round"/>${dots(s[0], s[1])}`).join('')}</svg></div>`;
  }

  /* ---------- motion: count-up, bars, line draw ---------- */
  function play(root) {
    root.querySelectorAll('.draw').forEach(p => { try { p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1) } catch (e) { p.classList.remove('draw') } });
    const bars = root.querySelectorAll('.hb .b[data-w],.fnl u[data-w]'), go2 = () => bars.forEach((b, i) => { b.style.transitionDelay = Math.min(i * 40, 400) + 'ms'; b.style.width = b.dataset.w + '%' });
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
    add('pq', pq.length, 'moon', 't-amb', T('Premium, no practice for 5+ days', 'Premium bor, 5+ kun mashqsiz'), T('Paying students who stopped are the next to leave.', 'Toʻlab, toʻxtab qolganlar birinchi boʻlib ketadi.'), pq.slice(0, 10).map(p => person(p, 'quiet', p.last ? ago(p.last) : T('never', 'hech qachon'))).join(''));
    const idle = S.idle || [];
    add('idle', idle.length, 'user', 't-blue', T('Quiet for 7+ days', '7+ kundan beri kirmadi'), T('Remind them with a friendly message.', 'Doʻstona xabar bilan eslating.'), idle.slice(0, 12).map(p => person(p, 'quiet', ago(p.last))).join(''));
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
      const c = v => { v = v == null ? '' : typeof v === 'boolean' ? (v ? 'ha' : 'yoʻq') : /^\d{4}-\d\d-\d\dT/.test(v) ? dd(v) : typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && !/^[+-]?[\d\s().-]+$/.test(v) ? "'" + v : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
      const csv = '﻿' + [head, ...L].map(r => r.map(c).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'cefrprep_oquvchilar_' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000);
    } catch (e) { alertBox(errMsg(e)) }
    btn.disabled = false;
  }

  /* ---------- data ---------- */
  let CACHE = null; /* {days, at, S, F, I, A, D, T, errI, errA} */
  async function load(days, force) {
    if (!force && CACHE && CACHE.days === days && Date.now() - CACHE.at < 120e3) return CACHE;
    const pw = tpw(), [s, f, i, a, dr, rt, rf, pt] = await Promise.allSettled([rpc('admin_stats', { pw, p_days: days }), rpc('admin_funnel', { pw, p_days: days }), rpc('admin_insights', { pw, p_days: days }), rpc('admin_grow', { pw, p_days: days }), rpc('admin_drop', { pw, p_days: days }), rpc('admin_return', { pw, p_days: days }), rpc('admin_ref', { pw }), rpc('a_partner', { pw })]);
    if (s.status !== 'fulfilled') throw s.reason;
    const S = s.value || {}; if (f.status === 'fulfilled' && f.value && f.value.signed != null) S.funnel = f.value;
    CACHE = { days, at: Date.now(), S, P: pt.status === 'fulfilled' ? pt.value : null, D: dr.status === 'fulfilled' ? dr.value : null, T: rt.status === 'fulfilled' ? rt.value : null, R: rf.status === 'fulfilled' ? rf.value : null, errR: rf.status === 'rejected' ? rf.reason.message : '', errT: rt.status === 'rejected' ? rt.reason.message : '', I: i.status === 'fulfilled' ? i.value : null, A: a.status === 'fulfilled' ? a.value : null, errI: i.status === 'rejected' ? i.reason.message : '', errA: a.status === 'rejected' ? a.reason.message : '' };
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

  /* ---------- the vault: revenue of the period, added up day by day (2026-12-30) ----------
     The days come from the same list the Payments page uses (a_pay_list: the last 100 receipts). The line is drawn only when
     that list adds up to exactly the revenue the server counted, so the chart can never say something else than the number. */
  let PAYS = null, rolled = '';
  async function payLoad(C, force) {
    if (force || !PAYS || Date.now() - PAYS.at > 120e3) try { const D = await rpc('a_pay_list', { pw: tpw() }); PAYS = { at: Date.now(), R: (D && D.requests) || [], days: D && D.cfg && D.cfg.days } } catch (e) { PAYS = { at: 0, R: null } }
    if (CACHE === C && app.querySelector('#adV')) { vaultChart(C); receipts(C) }
  }
  /* rolling digits: every digit is a small column that slides to its place */
  function roll(el, n) {
    const t = fmt(n), o = rolled.replace(/\D/g, ''), d = t.replace(/\D/g, ''); rolled = t; el.setAttribute('aria-label', t); el.setAttribute('role', 'text');
    if (calm()) { el.textContent = t; return }
    const p = o.padStart(d.length, '0').slice(-d.length); let k = 0; const at = [];
    el.innerHTML = [...t].map(c => { if (!/\d/.test(c)) return '&nbsp;'; at.push(c); return `<span class="dg" aria-hidden="true"><i style="transform:translateY(${-10 * +p[k++]}%);transition-delay:${at.length * 26}ms">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].join('<br>')}</i></span>` }).join('');
    void el.offsetWidth; el.querySelectorAll('.dg>i').forEach((x, i) => x.style.transform = `translateY(${-10 * +at[i]}%)`);
    setTimeout(() => { if (el.isConnected && rolled === t) el.textContent = t }, 1500); /* plain text again: it can be copied and never breaks on zoom */
  }
  function vaultData(C) {
    const S = C.S, days = C.days, t0 = +new Date(S.since), R = PAYS && PAYS.R; if (!R || !t0) return null;
    const step = days === 1 ? 36e5 : days === 90 ? 6 * 864e5 : 864e5, N = Math.round(days * 864e5 / step), a = Array(N).fill(0), b = Array(N).fill(0); let sa = 0, sb = 0;
    R.forEach(x => { if (x.status !== 'ok') return; const i = Math.floor((+new Date(x.decided || x.at) - t0) / step), m = +x.amount || 0; if (i >= 0 && i < N) { a[i] += m; sa += m } else if (i < 0 && i >= -N) { b[i + N] += m; sb += m } });
    if (sa !== (+S.revenue || 0)) return null;
    const cum = v => { let s = 0; return v.map(x => s += x) }, last = Math.min(N - 1, Math.max(0, Math.floor((+new Date(S.now) - t0) / step)));
    const MS = T('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec', 'yan fev mar apr may iyn iyl avg sen okt noy dek').split(' ');
    const lab = i => { const x = tz(days === 90 ? Math.min(t0 + (i + 1) * step - 864e5, +new Date(S.now)) : t0 + i * step), q = z => T(`${z.getUTCDate()} ${MS[z.getUTCMonth()]}`, `${z.getUTCDate()}-${MS[z.getUTCMonth()]}`); return days === 1 ? z2(x.getUTCHours()) + ':00' : q(x) };
    return { A: cum(a), B: sb === (+S.revenue_prev || 0) ? cum(b) : null, N, last, lab };
  }
  let vPrev = null, vStop = null;
  function vaultChart(C) {
    const box = app.querySelector('#adVc'); if (!box) return; const D = vaultData(C); if (vStop) vStop();
    if (!D) { box.className = 'vch off'; box.innerHTML = PAYS && !PAYS.R ? T('The chart did not load. Press refresh.', 'Grafik yuklanmadi. Yangilash tugmasini bosing.') : T('There are too many payments in this period for the daily chart. Choose a shorter one.', 'Bu davrda toʻlovlar koʻp, kunlik grafik chizilmadi. Qisqaroq davrni tanlang.'); return }
    const { A, B, N, last, lab } = D, M = niceMax(Math.max(1, A[N - 1], B ? B[N - 1] : 0) < 1000 ? 100000 : Math.max(A[N - 1], B ? B[N - 1] : 0)); box.className = 'vch';
    const W = box.clientWidth, H = box.clientHeight, L = W < 560 ? 60 : 66, X = i => L + i * (W - L - 10) / Math.max(1, N - 1), Y = v => 10 + (1 - v) * (H - 40), sh = v => v >= 1e6 ? (Math.round(v / 1e5) / 10 + ' ' + T('m', 'mln')).replace('.', T('.', ',')) : v >= 1e3 ? Math.round(v / 1e3) + ' ' + T('k', 'ming') : fmt(v);
    const ticks = N < 9 && W > 620 ? A.map((_, i) => i) : (W > 620 ? [0, .25, .5, .75, 1] : [0, .5, 1]).map(t => Math.round(t * (N - 1))).filter((v, i, a) => a.indexOf(v) === i);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Revenue added up over the period', 'Davr davomida yigʻilgan daromad')}: ${som(C.S.revenue)}"><defs><linearGradient id="adVg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ddc97" stop-opacity=".36"/><stop offset="1" stop-color="#3ddc97" stop-opacity="0"/></linearGradient></defs><g class="gd">${(H > 220 ? [0, .25, .5, .75, 1] : [0, .5, 1]).map(t => `<line x1="${L}" x2="${W - 10}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 10}" y="${Y(t) + 4}" text-anchor="end">${sh(M * t)}</text>`).join('')}${ticks.map(i => `<text x="${X(i)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === N - 1 ? 'end' : 'middle'}">${lab(i)}</text>`).join('')}</g><path class="ar" fill="url(#adVg)"/><path class="l2"/><path class="l1"/><line class="cx" y1="6" y2="${Y(0)}" opacity="0"/><circle class="c2" r="4" opacity="0"/><circle class="c1" r="5.5"/></svg><div class="vt"></div>`;
    const q = c => box.querySelector(c), re = (a, n) => !a || a.length < 2 ? Array(n).fill(0) : Array.from({ length: n }, (_, i) => { const t = n < 2 ? 0 : i / (n - 1) * (a.length - 1), j = Math.floor(t); return a[j] + ((a[j + 1] == null ? a[j] : a[j + 1]) - a[j]) * (t - j) });
    const path = v => v.map((y, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1)).join(''), to = [...A, ...(B || Array(N).fill(0))].map(v => v / M);
    let now = to, held = 0;
    const set = (i, rest) => { i = Math.min(i, N - 1); const j = Math.min(i, last), x = X(i), t = q('.vt'); q('.c1').setAttribute('cx', X(j)); q('.c1').setAttribute('cy', Y(now[j])); q('.cx').setAttribute('x1', x); q('.cx').setAttribute('x2', x); q('.cx').setAttribute('opacity', rest ? 0 : 1); q('.c2').setAttribute('opacity', rest || !B ? 0 : 1); q('.c2').setAttribute('cx', x); q('.c2').setAttribute('cy', Y(now[N + i]));
      t.style.opacity = rest ? 0 : 1; if (!rest) { t.innerHTML = `<b>${som(A[j])}</b><span>${lab(j)}</span>${B ? `<span>${T('period before', 'oldingi davrda')}: ${fmt(B[i])}</span>` : ''}`; t.style.transform = `translate(${Math.max(0, Math.min(W - t.offsetWidth, x + (x > W / 2 ? -t.offsetWidth - 14 : 14)))}px,8px)` } };
    const draw = v => { now = v; const a = path(v.slice(0, last + 1)); q('.l1').setAttribute('d', a); q('.ar').setAttribute('d', a + `L${X(last)} ${Y(0)}L${X(0)} ${Y(0)}Z`); if (B) q('.l2').setAttribute('d', path(v.slice(N))); if (!held) set(last, 1) };
    draw(to);
    if (!calm()) {
      if (vPrev) { const fr = [...re(vPrev.slice(0, vPrev.length / 2), N), ...re(vPrev.slice(vPrev.length / 2), N)]; let id, t0; const f = t => { if (t0 == null) t0 = t; const p = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - p, 4); if (!q('.l1')) return; draw(to.map((v, i) => fr[i] + (v - fr[i]) * e)); if (p < 1) id = requestAnimationFrame(f) }; draw(fr); id = requestAnimationFrame(f); vStop = () => cancelAnimationFrame(id) }
      else if (q('.l1').animate) { const p = q('.l1'), n = p.getTotalLength(); p.animate([{ strokeDasharray: `${n} ${n}`, strokeDashoffset: n }, { strokeDasharray: `${n} ${n}`, strokeDashoffset: 0 }], { duration: 1100, easing: 'cubic-bezier(.5,0,.2,1)' }); ['.ar', '.l2', '.c1'].forEach(c => q(c).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 750, fill: 'backwards' })) }
    }
    vPrev = to;
    box.onpointermove = box.onpointerdown = e => { const r = box.getBoundingClientRect(); held = 1; set(Math.max(0, Math.min(N - 1, Math.round((e.clientX - r.left - L) / (W - L - 10) * (N - 1))))) };
    box.onpointerleave = box.onpointercancel = () => { held = 0; set(last, 1) };
  }
  let rzT = 0; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { const b = app.querySelector('#adVc'); if (b && PAYS && CACHE && b.dataset.w !== String(b.clientWidth)) { b.dataset.w = b.clientWidth; vaultChart(CACHE) } }, 150) });
  const planOf = d => d >= 80 ? ['Max', T('3 months', '3 oy'), 'var(--p2,var(--s2))', 2] : d >= 25 ? ['Pro', T('1 month', '1 oy'), 'var(--p1,var(--s1))', 1] : ['Standard', d + ' ' + T('days', 'kun'), 'var(--p3,var(--s3))', 3];
  const segHTML = days => `<div class="seg" role="group" aria-label="${T('Period', 'Davr')}">${[1, 7, 30, 90].map(d => `<button class="${d === days ? 'on' : ''}" data-days="${d}" aria-pressed="${d === days}">${{ 1: T('Today', 'Bugun'), 7: T('7 d', '7 kun'), 30: T('30 d', '30 kun'), 90: T('90 d', '90 kun') }[d]}</button>`).join('')}</div>`;
  function vaultHTML(C) {
    const { S, days } = C, p = S.revenue_prev ? Math.round((S.revenue - S.revenue_prev) / S.revenue_prev * 100) : null;
    const was = days === 1 ? T('yesterday', 'kecha') : T(`the ${days} days before`, `oldingi ${days} kunda`);
    return `<section class="axv vlt" id="adV"><div class="vh"><span>${T('Revenue', 'Yigʻilgan daromad')}</span>${segHTML(days)}</div><div class="vn"><b id="adVn">${rolled || fmt(S.revenue)}</b><small>soʻm</small></div><p class="vp">${p ? `<em class="${p < 0 ? 'dn' : ''}">${p > 0 ? '+' : '−'}${Math.abs(p)}%</em> ` : ''}${was} ${fmt(S.revenue_prev)} · ${fmt(S.paid)} ${T('payments', 'ta toʻlov')}</p><div class="vch" id="adVc"></div></section>`;
  }
  /* receipts that wait: the same decision as on the Payments page, right here */
  function receipts(C) {
    const box = app.querySelector('#adRcs'); if (!box) return; const L = ((PAYS && PAYS.R) || []).filter(r => r.status === 'new');
    if (PAYS && !PAYS.R) { box.innerHTML = `<p class="note2" style="margin:0">${T('The list did not load.', 'Roʻyxat yuklanmadi.')} <button class="sm" data-go="rpay">${T('Open Payments', 'Toʻlovlarni ochish')}</button></p>`; return }
    const pic = u => /^(data:image\/(png|jpe?g|webp|gif);|https:\/\/)/i.test(u || '');
    box.innerHTML = L.length ? `<div class="rcs">${L.slice(0, 4).map(r => { const q = planOf(+r.days || +PAYS.days || 30); return `<div class="rc"><button type="button" class="rt" data-rz aria-label="${T('Receipt', 'Chek')}: ${esc(r.name)}">${pic(r.img) ? `<img src="${esc(r.img)}" alt="">` : esc(ini(r.name))}</button><div class="rn"><b>${esc(r.name)}</b><small>${q[0]}, ${q[1]} · ${ago(r.at)}</small></div><span class="rs">${fmt(r.amount)}</span><div class="ra"><button type="button" data-rd="${+r.id}|0">${T('Reject', 'Rad etish')}</button><button type="button" class="pri" data-rd="${+r.id}|1">${T('Confirm', 'Tasdiqlash')}</button></div></div>` }).join('')}</div>${L.length > 4 ? `<p style="margin:12px 0 0"><button class="sm" data-go="rpay">${T(`All ${L.length}`, `Hammasi, ${L.length} ta`)} ${I('arrow-right')}</button></p>` : ''}` : `<p class="note2" style="margin:0;font-size:14.5px">${T('No receipts are waiting. New ones appear here and in Telegram.', 'Kutayotgan chek yoʻq. Yangisi shu yerda va Telegramda chiqadi.')}</p>`;
    box.querySelectorAll('[data-rz]').forEach(b => b.onclick = e => { e.stopPropagation(); const i = b.querySelector('img'); if (!i) return go('rpay'); const m = document.createElement('div'); m.className = 'rmod'; m.innerHTML = `<img src="${esc(i.src)}" alt="${T('Receipt picture', 'Chek rasmi')}" style="max-width:95vw;max-height:90vh;border-radius:12px">`; m.onclick = () => m.remove(); document.body.appendChild(m) });
    box.querySelectorAll('[data-rd]').forEach(b => b.onclick = async e => {
      e.stopPropagation(); const [id, y] = b.dataset.rd.split('|'), row = b.closest('.rc'), bs = row.querySelectorAll('button'); bs.forEach(x => x.disabled = true);
      try { await rpc('a_pay_decide', { pw: tpw(), p_id: +id, p_ok: y === '1' }) } catch (x) { bs.forEach(z => z.disabled = false); return alertBox(errMsg(x)) }
      if (window.axDone) await axDone(b, y === '1', row);
      if (!app.querySelector('#adRcs')) { CACHE = null; PAYS = null; return }
      try { const N = await load(C.days, true); PAYS = null; if (app.querySelector('#adRcs')) render(N, 'home', false) } catch (x) { }
    });
  }
  function plansCard(C) {
    const by = {}; ((C.I && C.I.plan_mix) || []).forEach(m => { const q = planOf(+m.days), o = by[q[0]] = by[q[0]] || { q, sum: 0, n: 0 }; o.sum += +m.sum || 0; o.n += +m.n || 0 });
    const L = Object.values(by).filter(x => x.sum).sort((a, b) => a.q[3] - b.q[3]), all = L.reduce((a, x) => a + x.sum, 0);
    return `<div class="card pls"><h3>${T('Revenue by plan', 'Daromad tariflar boʻyicha')}</h3>${all ? `<div class="spl" aria-hidden="true">${L.map(x => `<i style="--v:${(x.sum / all * 100).toFixed(1)};--k:${x.q[2]}"></i>`).join('')}</div><div class="pll">${L.map(x => `<div style="--k:${x.q[2]}">${x.q[0]}, ${x.q[1]}<span>${pct(x.sum, all)}%</span><b>${fmt(x.sum)}</b></div>`).join('')}</div>` : `<p class="note2" style="margin:0;font-size:14.5px">${T('No payments in this period.', 'Bu davrda toʻlov yoʻq.')}</p>`}</div>`;
  }
  function vaultBind(C) {
    const n = app.querySelector('#adVn'); if (!n) return; roll(n, +C.S.revenue || 0);
    const P = app.querySelector('.pls'); if (P) { const I2 = [...P.querySelectorAll('.spl i')]; P.querySelectorAll('.pll>div').forEach((d, k) => { const on = f => I2.forEach((x, i) => { x.style.flexGrow = f && i === k ? +x.style.getPropertyValue('--v') + 22 : ''; x.style.opacity = !f || i === k ? 1 : .35 }); d.onpointerenter = () => on(1); d.onpointerleave = () => on(0) }) }
    if (PAYS && Date.now() - PAYS.at < 120e3) { vaultChart(C); receipts(C) } else payLoad(C, true);
  }

  /* ---------- panes ---------- */
  const TABS = () => { const P = window.__adParts(); return [['home', 'layout-grid'], ['people', 'users'], ['money', 'wallet'], ['content', 'layers'], ['mkt', 'megaphone'], ['tech', 'gauge']].map(([k, ic]) => [k, ic, P[k][0], P[k][1]]) };
  const per = days => ({ 1: T('today', 'bugun'), 7: T('7 days', '7 kun'), 30: T('30 days', '30 kun'), 90: T('90 days', '90 kun') }[days]);

  function paneHome(C) {
    const { S, I: Iq, A } = C, P = per(C.days), D = S.daily || [], F = S.funnel || {};
    const box = inbox(S, Iq, A);
    const curM = new Date().toISOString().slice(0, 7), mRev = ((Iq && Iq.months) || []).find(m => m.m === curM), monthSum = mRev ? mRev.sum : null;
    const goal = +store.get('adGoal', 0) || 0, gp = goal && monthSum != null ? Math.min(1, monthSum / goal) : 0, R = 46, Cc = 2 * Math.PI * R;
    const dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(), dleft = dim - new Date().getDate() + 1;
    const goalCard = `<div class="card"><h3>${I('target')}${T('This month’s goal', 'Shu oy maqsadi')}</h3>${monthSum == null ? `<p class="note2" style="margin:0">${T('Needs admin_insights.sql.', 'admin_insights.sql kerak.')}</p>` : `<div class="ring"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" fill="none" stroke="var(--soft)" stroke-width="7"/><circle class="on" cx="55" cy="55" r="${R}" fill="none" stroke="url(#adRg)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${Cc.toFixed(1)}" style="stroke-dashoffset:${Cc.toFixed(1)}" data-off="${(Cc * (1 - gp)).toFixed(1)}"/><defs><linearGradient id="adRg"><stop offset="0" stop-color="var(--s1)"/><stop offset="1" stop-color="var(--s1)"/></linearGradient></defs></svg><div><div class="rv">${goal ? cnt(Math.round(gp * 100), '%') : `<span style="font-size:15px">${T('No goal yet', 'Maqsad qoʻyilmagan')}</span>`}</div><div class="note2">${T('This month', 'Shu oy')}: ${som(monthSum)}${goal ? ' / ' + short(goal) : ''}</div>${goal && gp < 1 ? `<div class="note2">${T(`${som(Math.ceil((goal - monthSum) / dleft / 1000) * 1000)} a day to reach it`, `Yetish uchun kuniga ${som(Math.ceil((goal - monthSum) / dleft / 1000) * 1000)}`)}</div>` : goal ? `<div class="note2" style="color:var(--mint-d)">${T('Goal reached!', 'Maqsadga yetildi!')}</div>` : ''}<button class="sm" id="adGoalB" style="margin-top:8px">${goal ? T('Change goal', 'Maqsadni oʻzgartirish') : T('Set a goal', 'Maqsad qoʻyish')}</button></div></div>`}<div class="wl"><button type="button" class="am" data-tab="money"><small>Premium</small><b>${fmt(S.premium)}</b> <small style="display:inline">${pct(S.premium, S.total)}%</small></button><button type="button" data-tab="mkt"><small>${T('Visit → payment', 'Tashrif → toʻlov')}</small><b>${F.visitors ? Math.round(F.paid / F.visitors * 1000) / 10 : 0}%</b></button></div></div>`;
    const fr = [[T('Visited', 'Kirdi'), F.visitors || 0, 'var(--fs1)'], [T('Signed up', 'Roʻyxatdan oʻtdi'), F.signed || 0, 'var(--fs2)'], [T('Did a test', 'Test ishladi'), F.tried || 0, 'var(--fs3)'], [T('Paid', 'Toʻladi'), F.paid || 0, 'var(--fs4)']];
    const fmax = Math.max(1, fr[0][1]);
    const funnel = `<div class="card"><h3>${I('layers')}${T('From visit to payment', 'Kirishdan toʻlovgacha')} <span class="note2" style="font-weight:500">${P}</span></h3>${F.visitors != null ? `<ol class="fnl">${fr.map((r, i) => `<li><span>${r[0]}</span><b>${fmt(r[1])}</b><small>${i ? (fr[i - 1][1] ? pct(r[1], fr[i - 1][1]) : 0) + '%' : ''}</small><i><u data-w="${r[1] ? Math.max(1, r[1] / fmax * 100).toFixed(1) : 0}"></u></i></li>`).join('')}</ol><p class="note2" style="margin:10px 0 0">${T('% = share of the step above.', '% = oldingi bosqichdan oʻtganlar ulushi.')}</p>` : none()}</div>`;
    const tiles = [
      { l: T('Active students', 'Faol oʻquvchilar'), ic: 'activity', v: S.active, p: S.active_prev, s: `${T('today', 'bugun')} ${fmt(S.dau)} · 30 ${T('d', 'kun')} ${fmt(S.mau)}`, sp: D.map(d => d.a), c: 'var(--s1)', tab: 'people' },
      { l: T('New students', 'Yangi oʻquvchilar'), ic: 'user', v: S.new, p: S.new_prev, s: `${T('total', 'jami')} ${fmt(S.total)}`, sp: D.map(d => d.n), c: 'var(--s1)', tab: 'people' },
      { l: T('Visitors', 'Tashriflar'), ic: 'users', v: S.visitors, p: S.visitors_prev, s: `${fmt(S.views)} ${T('page opens', 'ochilish')}`, sp: D.map(d => d.v), c: 'var(--s1)', tab: 'mkt' }
    ];
    const src = (S.sources || []).slice(0, 7), ssum = (S.sources || []).reduce((a, x) => a + (+x.n || 0), 0);
    return `<div class="pane">
     ${vaultHTML(C)}
     <div class="kp k3">${tiles.map(t => { const sp = t.sp ? spark(t.sp, t.c) : ''; return `<div class="k${sp ? ' hs' : ''}" data-tab="${t.tab}" role="button" tabindex="0"><div class="l">${I(t.ic)}<span>${t.l}</span>${t.p != null ? delta(t.v, t.p) : ''}</div><div class="v${t.sm ? ' sm' : ''}">${t.money ? cnt(t.v, ' soʻm') : cnt(t.v)}</div><div class="s">${t.s}</div>${sp}</div>` }).join('')}</div>
     <div class="g21 cols2"><div class="card"><h3>${T('Receipts to confirm', 'Tasdiqlanadigan cheklar')}${S.pending ? ` <span class="bd">${fmt(S.pending)}</span>` : ''}</h3><div id="adRcs"><p class="note2" style="margin:0">${T('Loading…', 'Yuklanmoqda…')}</p></div></div>${plansCard(C)}</div>
     <div class="g21 cols"><div class="col"><div class="card"><h3>${T('Day by day', 'Kunlik harakat')} <span class="note2" style="font-weight:500">${P}</span></h3>${lineChart(D)}</div>
       <div class="g2">${funnel}
        <div class="card"><h3>${I('globe')}${T('Where visitors come from', 'Mehmonlar qayerdan keladi')}</h3>${src.length ? hbars(src.map(x => [SRCN()[x.s] || x.s, x.n, pct(x.n, ssum) + '%'])) : none()}<p style="margin:12px 0 0"><button class="sm" data-tab="mkt">${T('More', 'Batafsil')} ${I('arrow-right')}</button></p></div></div></div>
      <div class="col"><div class="card" id="adJobs"><h3>${T("Today's jobs", 'Bugungi ishlar')} ${box.left ? `<span class="bd">${box.left}</span>` : ''}</h3><p class="note2" style="margin:-4px 0 10px">${T('Open a row: the message is already written.', 'Qatorni oching, xabar matni tayyor turibdi.')}</p>${box.html}</div>
       ${goalCard}</div></div>
     <div class="sec">${kpiHTML()}</div>
     ${refCard(C)}
    </div>`;
  }

  function panePeople(C) {
    const { S, I: Iq } = C, P = per(C.days), top = S.top || [];
    const pod = top.length >= 3 ? `<div class="apod">${[1, 0, 2].map(i => { const r = top[i], h = [86, 64, 50][i], col = ['color-mix(in srgb,var(--s2) 66%,var(--card))', 'color-mix(in srgb,var(--s2) 45%,var(--card))', 'color-mix(in srgb,var(--s2) 28%,var(--card))'][i]; return `<div><div class="apav">${esc(ini(r.name))}</div><b>${esc(first(r.name))}</b><div class="note2">${fmt(r.pts)} ${T('pts', 'ball')}</div><div class="apst" style="height:${h}px;background:${col};animation-delay:${i * .12}s">${i + 1}</div></div>` }).join('')}</div>` : '';
    const lv = (o) => ['A1', 'A2', 'B1', 'B2', 'C1', '?'].filter(k => o && o[k]).map(k => [k === '?' ? T("Don't know", 'Bilmaydi') : k, o[k]]);
    return `<div class="pane">
     <div class="card"><h3>${I('search')}${T('Find a student', 'Oʻquvchini topish')}</h3><form class="find" id="adFind"><input id="adQ" type="search" placeholder="${T('Name or phone', 'Ism yoki telefon')}" autocomplete="off" aria-label="${T('Name or phone', 'Ism yoki telefon')}"><button type="submit" class="pri">${T('Find', 'Topish')}</button><button type="button" id="adCsv">${I('download')}${T('All students (Excel)', 'Hammasi (Excel)')}</button></form><div id="adRes"></div></div>
     ${returnCard(C)}
     <div class="g2">
      <div class="card"><h3>${I('trophy')}${T('Most active', 'Eng faollar')} · ${P}</h3>${top.length ? pod + `<div class="cow"><table><tr><th>#</th><th>${T('Name', 'Ism')}</th><th class="n">${T('actions', 'harakat')}</th><th class="n">${T('points', 'ball')}</th></tr>${top.slice(3).map((r, i) => `<tr><td>${i + 4}</td><td>${esc(r.name)}</td><td class="n">${fmt(r.n)}</td><td class="n">${fmt(r.pts)}</td></tr>`).join('')}</table></div>` : none(T('No activity in this period.', 'Bu davrda faollik yoʻq.'))}</div>
      <div class="card"><h3>${I('clock')}${T('Last seen', 'Oxirgi kirganlar')}</h3>${(S.recent || []).length ? `<div class="cow"><table>${S.recent.slice(0, 12).map(r => { const on = Date.now() - new Date(r.seen) < 5 * 60e3; return `<tr><td>${on ? '<span class="alv"></span>' : ''}${esc(r.name)}${r.prem ? ' <span class="pl am">⭐</span>' : ''}${r.group && !/onlayn|sayt/i.test(r.group) ? `<div class="note2">${esc(r.group)}</div>` : ''}</td><td class="n">${ago(r.seen)}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>` }).join('')}</table></div>` : none()}</div>
      <div class="card"><h3>${I('user')}${T('Newest accounts', 'Yangi akkauntlar')}</h3>${(S.newest || []).length ? `<div class="cow"><table>${S.newest.map(r => `<tr><td>${esc(r.name)}</td><td class="n">${dt(r.at)}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>`).join('')}</table></div>` : none()}<p class="note2" style="margin:10px 0 0">${T('Signed up, never practised (2+ days)', 'Kirib, hech narsa ishlamagan (2+ kun)')}: <b>${fmt(S.never_n)}</b></p></div>
      <div class="card"><h3>${I('target')}${T('Levels (monthly plan form)', 'Darajalar (reja anketasi)')}</h3>${Iq && Iq.goals ? `<p class="note2" style="margin:0 0 6px">${T('Now', 'Hozir')}</p>${hbars(lv(Iq.lv_cur))}<p class="note2" style="margin:12px 0 6px">${T('Goal', 'Maqsad')}</p>${hbars(lv(Iq.lv_target), 'var(--s1)')}<p class="note2" style="margin:10px 0 0">${fmt(Iq.goals)} ${T('students filled the form.', 'oʻquvchi anketani toʻldirgan.')}</p>` : none()}</div>
     </div>
     ${Iq ? `<div class="card sec"><h3>${I('repeat')}${T('Do new students come back?', 'Yangi oʻquvchilar qaytib kelyaptimi?')}</h3>${cohorts(Iq.cohorts || [])}<p class="note2" style="margin:10px 0 0">${T('Each row = students who joined that week. Cells = share who did something in week 1, 2, 3… after joining.', 'Har qator — oʻsha haftada qoʻshilganlar. Kataklar — keyingi 1, 2, 3… haftada nimadir ishlaganlar ulushi.')}</p></div>
     <div class="card sec"><h3>${I('calendar-days')}${T('Exams in the next 30 days', 'Keyingi 30 kundagi imtihonlar')} (${(Iq.exams || []).length})</h3>${(Iq.exams || []).length ? `<div class="cow"><table><tr><th>${T('Exam', 'Imtihon')}</th><th>${T('Name', 'Ism')}</th><th>${T('Level', 'Daraja')}</th><th></th></tr>${Iq.exams.slice(0, 25).map(r => `<tr><td>${esc(dm(r.exam))} <span class="note2">(${daysTo(r.exam)} ${T('d', 'kun')})</span></td><td>${esc(r.name)}${r.prem ? ' <span class="pl am">⭐</span>' : ''}</td><td>${esc(r.cur || '?')} → ${esc(r.target || '?')}</td><td class="n">${tgA(r.phone, I('send'))}</td></tr>`).join('')}</table></div>` : none(T('Nobody entered an exam date in the next 30 days.', 'Keyingi 30 kunga imtihon sanasini hech kim kiritmagan.'))}</div>
     ${(Iq.groups || []).length > 1 ? `<div class="card sec"><h3>${I('users')}${T('Groups', 'Guruhlar')} · ${P}</h3><div class="cow"><table><tr><th>${T('Group', 'Guruh')}</th><th class="n">${T('students', 'oʻquvchi')}</th><th class="n">${T('active', 'faol')}</th><th class="n">⭐</th><th class="n">R</th><th class="n">L</th><th class="n">W</th></tr>${Iq.groups.map(g => `<tr><td>${esc(g.name)}</td><td class="n">${g.n}</td><td class="n">${g.act} <span class="note2">(${pct(g.act, g.n)}%)</span></td><td class="n">${g.prem}</td><td class="n">${g.r != null ? g.r + '%' : '—'}</td><td class="n">${g.l != null ? g.l + '%' : '—'}</td><td class="n">${g.w != null ? g.w + '/75' : '—'}</td></tr>`).join('')}</table></div></div>` : ''}` : `<div class="sec">${sqlNote('admin_insights.sql', T('retention, levels, exams and groups', 'qaytish, darajalar, imtihonlar va guruhlarni'))}</div>`}
    </div>`;
  }

  /* payment funnel, in order (2026-12-14): built only from event counts admin_grow already returns (visits.view =
     pm_view, pm_plan_*, rprem, pm_receipt, pm_sent) + paid payments from admin_stats. Distinct devices where the RPC gives them. */
  /* do students come back (2026-12-26, tools/retention_1226.sql admin_return): daily visits, return of new and older students, the way to
     payment, the bot's messages. "Came" = opened the site signed in, or did an exercise. Names of steps, never of students. */
  function returnCard(C) {
    const R = C.T, P = per(C.days);
    if (!R) return `<div class="sec">${sqlNote('pending_all.sql', T('how many students come back every day', 'oʻquvchilar har kuni qanchasi qaytishini'))}</div>`;
    const D = R.daily || [], n = R.new || {}, o = R.old || {}, nc = n.cur || {}, np = n.prev || {}, oc = o.cur || {}, op = o.prev || {}, B = R.bot || {}, M = R.msg || {};
    const avg = D.length ? D.reduce((a, x) => a + (+x.old || 0) + (+x.new || 0), 0) / D.length : 0, f1 = v => (Math.round(v * 10) / 10).toString().replace('.', T('.', ','));
    /* change in points against the period before; only with at least 5 students on both sides */
    const pp = (a, an, b, bn) => { if (!(an >= 5 && bn >= 5)) return ''; const x = pct(a, an) - pct(b, bn); return x ? `<span class="dl ${x > 0 ? 'up' : 'dn'}">${x > 0 ? '↑' : '↓'} ${Math.abs(x)} ${T('pts', 'band')}</span>` : '' };
    const tile = (ic, l, v, s, ch) => `<div class="k"><div class="l">${I(ic)}<span>${l}</span></div><div class="v">${v}${ch || ''}</div><div class="s">${s}</div></div>`;
    const of = (a, b) => b ? T(`${fmt(a)} of ${fmt(b)} students`, `${fmt(b)} oʻquvchidan ${fmt(a)} tasi`) : T('not enough days yet', 'hali kunlar yetarli emas');
    /* a short period has nobody whose days are over: then the students who joined in the period before are shown */
    const ret = (k, nk) => nc[nk] ? [pct(nc[k], nc[nk]) + '%', of(nc[k], nc[nk]), pp(nc[k], nc[nk], np[k], np[nk])] : np[nk] ? [pct(np[k], np[nk]) + '%', of(np[k], np[nk]) + ' · ' + T('joined in the period before', 'undan oldingi davrda qoʻshilganlar'), ''] : ['—', T('not enough days yet', 'hali kunlar yetarli emas'), ''];
    const max = Math.max(1, ...D.map(x => (+x.old || 0) + (+x.new || 0))), step = Math.ceil(D.length / 8);
    const bars = `<div class="lg"><span><i style="background:var(--s1)"></i>${T('Came back', 'Qaytib kelgan')}</span><span><i style="background:var(--s2)"></i>${T('New that day', 'Shu kuni qoʻshilgan')}</span></div>
      <div class="rtb${D.length > 31 ? ' many' : ''}" role="img" aria-label="${T('Students per day', 'Kunlik oʻquvchilar')}">${D.map((x, i) => { const a = +x.old || 0, b = +x.new || 0; return `<div title="${dm(x.d)}: ${T('came back', 'qaytgan')} ${a}, ${T('new', 'yangi')} ${b}, ${T('practised', 'mashq qilgan')} ${+x.prac || 0}"><b>${D.length <= 14 ? a + b : ''}</b>${b ? `<i style="height:calc((100% - 24px) * ${(b / max).toFixed(3)});background:var(--s2)"></i>` : ''}${a ? `<i style="height:calc((100% - 24px) * ${(a / max).toFixed(3)});background:var(--s1)"></i>` : ''}<small>${i % step === 0 || i === D.length - 1 ? dm(x.d) : ''}</small></div>` }).join('')}</div>`;
    const ch = R.chain || {}, cols = [['new', T('New students', 'Yangi oʻquvchilar')], ['old', T('Older students', 'Oldingi oʻquvchilar')]].filter(c => ch[c[0]]);
    const L = [['n', T('Came in this period', 'Shu davrda kirdi')], ['tg', T('Bot connected', 'Bot ulangan')], ['prac', T('Did an exercise', 'Mashq ishladi')], ['again', T('Came on another day too', 'Boshqa kuni ham keldi')], ['pm', T('Opened Premium', 'Premiumni ochdi')], ['pay', T('Paid', 'Toʻladi')]];
    const sm = (s, l) => { const x = M[s]; return x && x.n ? `<div><small>${l}</small><b>${pct(x.ok, x.n)}%</b><small>${fmt(x.n)} ${T('messages', 'xabar')} → ${fmt(x.ok)} ${T('practised in 4 hours', 'tasi 4 soatda mashq qildi')}</small></div>` : '' };
    const msgs = sm('m', T('Morning message', 'Ertalabki xabar')) + sm('e', T('Evening message', 'Kechki xabar'));
    return `<div class="card sec" id="adReturn"><h3>${I('repeat')}${T('Do students come back?', 'Oʻquvchilar qaytib kelyaptimi?')} · ${P}</h3>
      <div class="kp k4">${tile('users', T('A day, on average', 'Kuniga oʻrtacha'), f1(avg), T('signed-in students', 'akkauntli oʻquvchi'))}
      ${tile('user', T('New: next day', 'Yangi: ertasiga'), ...ret('d1', 'n1'))}
      ${tile('calendar-days', T('New: within 7 days', 'Yangi: 7 kun ichida'), ...ret('d7', 'n7'))}
      ${tile('activity', T('Older: came back', 'Oldingi: qaytdi'), oc.n ? pct(oc.back, oc.n) + '%' : '—', of(oc.back, oc.n) + (oc.back ? ` · ${f1(oc.days / oc.back)} ${T('days each', 'kundan')}` : ''), pp(oc.back, oc.n, op.back, op.n))}</div>
      <h4 class="rth">${T('Day by day', 'Kunlik harakat')}</h4>${bars}
      ${cols.length ? `<h4 class="rth">${T('From coming in to payment', 'Kirishdan toʻlovgacha')}</h4><div class="cow"><table><tr><th></th>${cols.map(c => `<th class="n">${c[1]}</th>`).join('')}</tr>${L.map(l => `<tr><td>${l[1]}</td>${cols.map(c => { const v = +ch[c[0]][l[0]] || 0, a = +ch[c[0]].n || 0; return `<td class="n"><b>${fmt(v)}</b>${l[0] !== 'n' && a ? ` <span class="note2">${pct(v, a)}%</span>` : ''}</td>` }).join('')}</tr>`).join('')}</table></div><p class="note2" style="margin:6px 0 0">${T('% = share of those who came in.', '% = kirganlardan ulushi.')}</p>` : ''}
      <h4 class="rth">${T('The bot', 'Bot')}</h4><div class="wl"><div><small>${T('Bot can write to', 'Bot yoza oladi')}</small><b>${fmt(B.on)} / ${fmt(B.all)}</b><small>${pct(B.on, B.all)}% · ${T('blocked the bot', 'botni bloklagan')}: ${fmt(B.bad)}</small></div><div><small>${T('In the channel', 'Kanalda')}</small><b>${fmt(B.chan)}</b><small>${T('not in the channel', 'kanalda emas')}: ${fmt(B.nochan)} · ${T('not checked yet', 'hali tekshirilmagan')}: ${fmt(Math.max(0, (B.tg || 0) - (B.chan || 0) - (B.nochan || 0)))}</small></div>${msgs}</div>
      <p class="note2" style="margin:10px 0 0">${T('“Came” = opened the site signed in or did an exercise. A new student counts for “next day” only when that day is over. The arrow compares with the same number of days before.', '«Kirdi» = akkaunt bilan saytni ochgan yoki mashq ishlagan. Yangi oʻquvchi «ertasiga» hisobiga oʻsha kun tugagach kiradi. Strelka: undan oldingi shuncha kunga nisbatan.')}</p></div>`;
  }
  /* "invite friends, get Premium": what the channel announcement brought (2026-12-27, tools/taklif_stat_1227.sql admin_ref). Counted from the
     announcement, not from the chosen period. Shown while the promotion runs and as long as it has numbers. */
  function refCard(C) {
    const R = C.R, H = `<h3>${I('users')}${T('Invite friends: what the announcement brought', 'Doʻst taklif qilish: eʼlon nechta odam olib keldi')}</h3>`;
    if (!R) return noFn(C.errR) ? `<div class="sec">${sqlNote('taklif_stat_1227.sql', T('how many people the announcement brought', 'eʼlon orqali nechta odam kelganini'))}</div>` : C.errR ? `<div class="card sec">${H}<p class="note2" style="margin:0">${I('triangle-alert')} ${esc(C.errR)}</p></div>` : '';
    if (!R.post_at || !(R.on || +R.post || +R.open)) return '';
    const tile = (ic, l, v, s) => `<div class="k"><div class="l">${I(ic)}<span>${l}</span></div><div class="v">${fmt(v)}</div><div class="s">${s}</div></div>`;
    const D = (R.days || []).slice().reverse(), top = R.top || [];
    return `<div class="card sec" id="adInvite">${H}
      <p class="note2" style="margin:-4px 0 12px">${T('Since', 'Hisob boshi:')} ${dt(R.post_at)} · <a href="https://t.me/c/5665812841/312" target="_blank" rel="noopener">${T('Open the announcement', 'Eʼlonni ochish')}</a> · ${R.on ? T('the promotion is on', 'aksiya yoqilgan') : T('the promotion is off', 'aksiya oʻchiq')}</p>
      <div class="kp k4">${tile('send', T('Came from the announcement', 'Eʼlondan kelib, link oldi'), R.post, `${T('new to us', 'bizda yangi')}: ${fmt(R.post_new)} · ${T('signed up', 'roʻyxatdan oʻtdi')}: ${fmt(R.post_join)}`)}
      ${tile('users', T('Friends by their links', 'Linkdan kirgan doʻstlar'), R.open, `${T('not counted', 'hisoblanmadi')}: ${fmt(R.no)}`)}
      ${tile('user', T('Friends signed up', 'Doʻstlar roʻyxatdan oʻtdi'), R.join, `${T('did an exercise', 'mashq ishladi')}: ${fmt(R.ex)}`)}
      ${tile('circle-check', T('Friends counted', 'Hisoblangan doʻstlar'), R.ok, `${T('gifts', 'sovgʻalar')}: ${fmt(R.g1n)} ${T('friends', 'ta doʻst')} ${fmt(R.g1)} · ${fmt(R.g2n)} ${T('friends', 'ta doʻst')} ${fmt(R.g2)}`)}</div>
      <div class="g2" style="margin-top:14px"><div><h4 class="rth">${T('Day by day', 'Kunlik harakat')}</h4><div class="cow"><table><tr><th>${T('Day', 'Kun')}</th><th class="n">${T('From the post', 'Eʼlondan')}</th><th class="n">${T('Friends came', 'Doʻst kirdi')}</th><th class="n">${T('Signed up', 'Roʻyxat')}</th></tr>${D.map(d => `<tr><td>${dm(d.d)}</td><td class="n"><b>${fmt(d.post)}</b></td><td class="n">${fmt(d.open)}</td><td class="n">${fmt(d.join)}</td></tr>`).join('')}</table></div></div>
      <div><h4 class="rth">${T('Most active inviters', 'Eng koʻp taklif qilganlar')}</h4>${top.length ? `<div class="cow"><table><tr><th>${T('Name', 'Ism')}</th><th class="n">${T('Came', 'Kirdi')}</th><th class="n">${T('Counted', 'Hisoblandi')}</th></tr>${top.map(t => `<tr><td>${esc(t.name)}</td><td class="n">${fmt(t.n)}</td><td class="n"><b>${fmt(t.ok)}</b></td></tr>`).join('')}</table></div>` : none(T('Nobody has brought a friend yet.', 'Hali hech kim doʻst olib kelmagan.'))}</div></div>
      <p class="note2" style="margin:10px 0 0">${T(`"From the announcement" = took a link in the bot after the post, without those who came from the card on the site (${fmt(R.site)}) or by a friend's link (${fmt(R.friend)}). It also holds those who typed /taklif themselves.`, `«Eʼlondan» = eʼlondan keyin botdan link olganlar. Saytdagi kartadan kelganlar (${fmt(R.site)}) va doʻstining linki bilan kelganlar (${fmt(R.friend)}) bunga kirmaydi. /taklif ni oʻzi yozganlar ham shu songa qoʻshiladi.`)}</p></div>`;
  }
  /* where new devices stop (tools/dropoff_1225.sql admin_drop); without that SQL the card is not shown */
  function dropCard(C) {
    const R = C.D && C.D.rows; if (!R || !Object.keys(R).length) return '';
    const N = [['none', T('Never signed up', 'Akkaunt ochmadi')], ['new', T('New account', 'Yangi akkaunt')], ['old', T('Old student, new device', 'Eski oʻquvchi, yangi qurilma')]].filter(x => R[x[0]]);
    const L = [['dev', T('Devices', 'Qurilma')], ['gone', T('Left at once', 'Darrov ketdi')], ['welcome', T('Tapped "Start"', 'Boshlashni bosdi')], ['qk', T('1-minute exercise done', '1 daqiqalik mashqni tugatdi')], ['onb', T('4 questions done', '4 savolni tugatdi')], ['account', T('Opened the sign-up page', 'Roʻyxat sahifasini ochdi')], ['tg', T('Telegram log-in started', 'Telegram bilan kirishni boshladi')], ['tgok', T('Telegram log-in done', 'Telegram bilan kirdi')], ['first', T('First practice done', 'Birinchi mashqni tugatdi')], ['pm', T('Premium page', 'Premium sahifasi')], ['pay', T('Payment page', 'Toʻlov sahifasi')]];
    return `<div class="card sec"><h3>${I('layers')}${T('Where new devices stop', 'Yangi qurilmalar qayerda toʻxtaydi')} · ${per(C.days)}</h3><div style="overflow-x:auto"><table class="tbl"><tr><th></th>${N.map(n => `<th>${n[1]}</th>`).join('')}</tr>${L.map(l => `<tr><td>${l[1]}</td>${N.map(n => { const v = +R[n[0]][l[0]] || 0, d = +R[n[0]].dev || 0; return `<td><b>${fmt(v)}</b>${l[0] !== 'dev' && d ? ` <small>${pct(v, d)}%</small>` : ''}</td>` }).join('')}</tr>`).join('')}</table></div><p class="note2" style="margin:8px 0 0">${T('Only devices seen for the first time in this period.', 'Faqat shu davrda birinchi marta kirgan qurilmalar.')}</p></div>`;
  }
  function payFunnel(C) {
    const { S, A } = C, P = per(C.days), L = (A && A.sections) || null;
    if (!L) return `<div class="card sec"><h3>${I('layers')}${T('Payment funnel', 'Toʻlov voronkasi')} · ${P}</h3><p class="note2" style="margin:0">${T('Needs admin_grow (grow_features.sql).', 'admin_grow kerak (grow_features.sql).')}</p></div>`;
    const by = {}; L.forEach(x => { by[x.v] = x });
    const nOf = v => { const x = by[v]; return x ? +(x.dev != null ? x.dev : x.n) || 0 : 0 };
    const sumOf = re => L.filter(x => re.test(x.v)).reduce((a, x) => a + (+(x.dev != null ? x.dev : x.n) || 0), 0);
    const rows = [
      ['star', T('Opened Premium page', 'Premium sahifasini ochdi'), nOf('pm_view')],
      ['list-checks', T('Chose a plan', 'Tarif tanladi (3 tarif yigʻindisi)'), sumOf(/^pm_plan_/)],
      ['credit-card', T('Opened the payment page', 'Toʻlov sahifasini ochdi'), nOf('rprem')],
      ['image', T('Added a receipt', 'Chek rasmini qoʻshdi'), nOf('pm_receipt')],
      ['send', T('Sent the receipt', 'Chekni yubordi'), nOf('pm_sent')],
      ['circle-check', T('Paid (confirmed ✅)', 'Toʻladi (✅ tasdiqlangan)'), +S.paid || 0]];
    const max = Math.max(1, ...rows.map(r => r[2]));
    const lk = sumOf(/^pm_lock_(?!buy$)/), lkb = nOf('pm_lock_buy'), buy = nOf('pm_buy'), lvd = nOf('f_lvl_done');
    return `<div class="card sec"><h3>${I('layers')}${T('Payment funnel', 'Toʻlov voronkasi')} · ${P}</h3>
      <ol class="pfun">${rows.map((r, i) => `<li><span class="pfi">${I(r[0])}</span><span class="pft">${r[1]}</span><span class="pfb"><i style="width:${Math.max(2, Math.round(r[2] / max * 100))}%"></i></span><b>${fmt(r[2])}</b><small>${i && rows[i - 1][2] ? pct(r[2], rows[i - 1][2]) + '%' : ''}</small></li>`).join('')}</ol>
      <p class="note2" style="margin:10px 0 0">${T('Lock taps', 'Qulf bosildi')}: <b>${fmt(lk)}</b> → ${T('"Get Premium" in the sheet', 'oynadagi «Premium olish»')}: <b>${fmt(lkb)}</b> · ${T('all "Get Premium" taps', 'jami «Premium olish»')}: <b>${fmt(buy)}</b> · ${T('Level test finished', 'Daraja testini tugatdi')}: <b>${fmt(lvd)}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('1-minute exercise before sign-up: started', '1 daqiqalik mashq (roʻyxatdan oldin): boshladi')} <b>${fmt(nOf('f_qk_start'))}</b> → ${T('finished', 'tugatdi')} <b>${fmt(nOf('f_qk_done'))}</b> → ${T('went on', 'davom etdi')} <b>${fmt(nOf('f_qk_save'))}</b> · ${T('skipped', 'oʻtkazib yubordi')} <b>${fmt(nOf('f_qk_skip'))}</b> · ${T('4 questions finished', '4 savolni tugatdi')} <b>${fmt(nOf('f_onb_done'))}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('First practice after sign-up: started', 'Birinchi mashq (roʻyxatdan keyin): boshladi')} <b>${fmt(nOf('f_first_start'))}</b> → ${T('finished', 'tugatdi')} <b>${fmt(nOf('f_first_done'))}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('First practice, after 3 gaps: seen', 'Birinchi mashq, 3 ta boʻshliqdan keyin: koʻrdi')} <b>${fmt(nOf('f_mid_seen'))}</b> → ${T('went on', 'davom etdi')} <b>${fmt(nOf('f_mid_go'))}</b> · ${T('later', 'keyinroq dedi')} <b>${fmt(nOf('f_mid_later'))}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('Bot page: seen', 'Bot sahifasi: koʻrdi')} <b>${fmt(nOf('f_bot_seen'))}</b> → ${T('tapped', 'bosdi')} <b>${fmt(nOf('f_bot_tap'))}</b> → ${T('connected', 'ulandi')} <b>${fmt(nOf('f_bot_ok'))}</b> · ${T('later', 'keyinroq dedi')} <b>${fmt(nOf('f_bot_later'))}</b> · ${T('was connected already', 'oldindan ulangan')} <b>${fmt(nOf('f_bot_had'))}</b> · ${T('cannot open Telegram', 'Telegramni ocha olmadi')} <b>${fmt(nOf('f_bot_help'))}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('Mistakes exercise after a result: seen', 'Natijadan keyin xatolar mashqi: koʻrdi')} <b>${fmt(nOf('f_mist_seen'))}</b> → ${T('started', 'boshladi')} <b>${fmt(nOf('f_mist_go'))}</b> → ${T('finished', 'tugatdi')} <b>${fmt(nOf('f_mist_done'))}</b> → ${T('new test', 'yangi testga oʻtdi')} <b>${fmt(nOf('f_mist_next'))}</b></p>
      <p class="note2" style="margin:6px 0 0">${T('Devices per step (same page within 10 min counts once); % = share of the step above. New events (locks, level test) count from today.', 'Har bosqichda qurilmalar soni (10 daqiqa ichida bir xil sahifa bir marta); % = oldingi bosqichdan ulush. Yangi hodisalar (qulf, daraja testi) bugundan sanaladi.')}</p></div>`;
  }
  /* sales partners (tools/partner_1229.sql): their part of the whole revenue, both shares */
  function partnerCard(C) {
    const L = C.P || []; if (!L.length) return '';
    const s = L.reduce((a, p) => a + +p.sum, 0), sh = L.reduce((a, p) => a + +p.share, 0), all = C.I ? +C.I.rev_all : null;
    return `<div class="card sec"><h3>${I('users')}${T('Partner revenue', 'Hamkorlik daromadi')}</h3><div class="cow"><table><tr><th>${T('Partner', 'Hamkor')}</th><th class="n">${T('Bought', 'Sotib oldi')}</th><th class="n">${T('Paid', 'Tushum')}</th><th class="n">${T('Their share', 'Uning ulushi')}</th><th class="n">${T('Your share', 'Sizning ulushingiz')}</th></tr>${L.map(p => `<tr><td><a href="#" data-go="partner">${esc(p.name)}</a></td><td class="n">${fmt(p.buyers)}</td><td class="n">${fmt(p.sum)}</td><td class="n">${fmt(p.share)}</td><td class="n"><b>${fmt(p.sum - p.share)}</b></td></tr>`).join('')}</table></div>
      ${all == null ? '' : `<p class="note2" style="margin:10px 0 0">${T('All money on your card', 'Kartangizga tushgan jami')}: <b>${som(all)}</b> · ${T('without partners', 'hamkorsiz')}: <b>${som(all - s)}</b> · ${T('partner revenue', 'hamkorlik')}: <b>${som(s)}</b> · ${T('yours after the shares', 'ulush ayirilgach sizniki')}: <b>${som(all - sh)}</b></p>`}</div>`;
  }
  function paneMoney(C) {
    const { S, I: Iq } = C, P = per(C.days);
    if (!Iq) return `<div class="pane"><div class="kp k4"><div class="k"><div class="l">${T('Revenue', 'Daromad')} · ${P}</div><div class="v sm">${som(S.revenue)}</div></div></div>${payFunnel(C)}${dropCard(C)}<div class="sec">${sqlNote('admin_insights.sql', T('money details', 'pul tahlilini'))}</div></div>`;
    const mix = (Iq.plan_mix || []);
    return `<div class="pane">
     <div class="kp k4 axv">
      <div class="k"><div class="l">${I('wallet')}${T('Revenue, all time', 'Jami daromad')}</div><div class="v sm">${cnt(Iq.rev_all, ' soʻm')}</div><div class="s">${fmt(Iq.payers)} ${T('paying students', 'toʻlagan oʻquvchi')}</div></div>
      <div class="k"><div class="l">${I('user')}${T('Average per payer', 'Bir toʻlovchidan')}</div><div class="v sm">${cnt(Iq.ltv, ' soʻm')}</div><div class="s">${T('all their payments', 'barcha toʻlovlari')}</div></div>
      <div class="k"><div class="l">${I('repeat')}${T('Paid again', 'Qayta toʻlagan')}</div><div class="v">${cnt(pct(Iq.repeat, Iq.payers), '%')}</div><div class="s">${fmt(Iq.repeat)} / ${fmt(Iq.payers)}</div></div>
      <div class="k"><div class="l">${I('timer')}${T('Sign-up → 1st payment', 'Roʻyxat → 1-toʻlov')}</div><div class="v">${Iq.to_pay_days != null ? cnt(Math.max(0, Iq.to_pay_days)) : '—'}</div><div class="s">${T('median, days', 'mediana, kun')}${Iq.declined ? ' · ' + T('declined', 'rad etilgan') + ' ' + Iq.declined : ''}</div></div>
     </div>
     <div class="g2">
      <div class="card"><h3>${I('chart-column')}${T('Revenue by month', 'Oylik daromad')}</h3>${months(Iq.months || [])}<p class="note2" style="margin:10px 0 0">${T('Under each month: new payers + renewals. The last bar is this month.', 'Har oy ostida: yangi toʻlovchilar + uzaytirganlar. Oxirgi ustun shu oy.')}</p></div>
      <div class="card"><h3>${I('crown')}${T('Which plans sell', 'Qaysi tarif sotilyapti')} · ${P}</h3>${mix.length ? hbars(mix.map(m => [m.days >= 80 ? T('3 months', '3 oy') : m.days >= 25 ? T('1 month', '1 oy') : m.days + ' ' + T('days', 'kun'), m.n, short(m.sum)]), 'var(--amb,#ffb547)') : none(T('No payments in this period.', 'Bu davrda toʻlov yoʻq.'))}
       <p class="note2" style="margin:14px 0 0">${T('Waiting for ✅', '✅ kutayotgan cheklar')}: <b>${fmt(S.pending)}</b> · <a href="#" data-go="rpay">${T('open Payments', 'Toʻlovlarni ochish')} →</a></p></div>
     </div>
     ${partnerCard(C)}${payFunnel(C)}${dropCard(C)}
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
    const pages = (secs.length ? secs : (S.pages || []).map(p => ({ v: p.v, n: p.n }))).filter(p => N[p.v] || !/^[a-z]{1,2}_/.test(p.v)); /* w_…, f_… are button events, not pages */
    let leastFeat = '';
    if (window.newsFeat) { const PM = {}; pages.forEach(p => PM[p.v] = p.n); const lowF = newsFeat().map(f => [T(f[3], f[4]), PM[f[0]] || 0]).sort((a, b) => a[1] - b[1]).slice(0, 6); leastFeat = lowF.map(([n, c]) => `<span class="chip2">${esc(n)} · <b>${c ? fmt(c) : '0'}</b></span>`).join('') }
    const tests = (L, name) => L.length ? `<div class="cow"><table><tr><th>${name}</th><th class="n">${T('avg. correct', 'oʻrtacha')}</th><th class="n">${T('tries', 'urinish')}</th></tr>${[...L.slice(0, 5), ...(L.length > 10 ? L.slice(-5) : L.slice(5))].map((t, i) => `<tr><td>Test ${t.t}${i < 5 && L.length > 5 && t.p < 45 ? ' <span class="pl" style="background:rgba(229,72,77,.12);color:var(--red)">' + T('hard', 'qiyin') + '</span>' : ''}${t.p > 85 ? ' <span class="pl t-mint">' + T('easy', 'oson') + '</span>' : ''}</td><td class="n">${t.p}%</td><td class="n">${t.n}</td></tr>`).join('')}</table></div>` : none(T('Not enough attempts yet (3+ per test).', 'Hali urinishlar yetarli emas (har testga 3+).'));
    const tw = L => L.length ? `<div class="tw">${L.map(t => `<span>${t}</span>`).join('')}</div>` : `<p class="note2" style="margin:0">✅ ${T('All tests were used.', 'Hamma testlar ishlatilgan.')}</p>`;
    return `<div class="pane">
     <div class="g2" style="margin-top:0">
      <div class="card"><h3>${I('layers')}${T('Most opened sections', 'Eng koʻp ochilgan boʻlimlar')} · ${P}</h3>${pages.length ? hbars(pages.slice(0, 12).map(p => [N[p.v] || p.v, p.n, secs.length && p.st != null ? `· ${fmt(p.st)} ${T('st.', 'oʻq.')}` : ''])) : none()}<p class="note2" style="margin:10px 0 0">${T('Page opens (same page within 10 min counts once).', 'Sahifa ochilishi (10 daqiqa ichida bir xil sahifa bir marta).')}</p></div>
      <div class="card"><h3>${I('gauge')}${T('% of active students who used it', 'Faol oʻquvchilarning necha % i ishlatgan')}</h3>${act ? hbars(rrows.map(r => [r[0], r[1], r[2]]), 'var(--s1)') : none()}${low.length ? `<p class="note2" style="margin:10px 0 0">${I('triangle-alert')} ${T('Hardly used', 'Deyarli ishlatilmayapti')}: <b>${esc(low.join(', '))}</b></p>` : ''}${leastFeat ? `<p class="note2" style="margin:10px 0 4px">${T('Least opened new features', 'Eng kam ochilgan yangi imkoniyatlar')}:</p><div>${leastFeat}</div>` : ''}</div>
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
    return `<div class="pane"><div class="card" id="adChat" style="margin-bottom:14px" hidden></div><div class="card" id="adRev" style="margin-bottom:14px"></div><div class="card" id="adAi" style="margin-bottom:14px" hidden></div>
     <div class="g2" style="margin-top:0">
      <div class="card"><h3>${I('globe')}${T('Where visitors come from', 'Mehmonlar qayerdan keladi')} · ${P}</h3>${(S.sources || []).length ? hbars(S.sources.map(s => [SRCN()[s.s] || s.s, s.n])) : none()}<p class="note2" style="margin:10px 0 0">${T('Add ?src=insta1 to a post link to see which post brings students.', 'Post havolasiga ?src=insta1 qoʻshsangiz, qaysi post oʻquvchi olib kelganini koʻrasiz.')}</p></div>
      <div class="card"><h3>${I('user')}${T('New students came from', 'Yangi oʻquvchilar qayerdan')} · ${P}</h3>${(F.by_src || []).length ? `<div class="cow"><table><tr><th>${T('Source', 'Manba')}</th><th class="n">${T('signed up', 'roʻyxat')}</th><th class="n">${T('did a test', 'test')}</th><th class="n">${T('paid', 'toʻladi')}</th></tr>${F.by_src.map(x => `<tr><td>${esc(SRCN()[x.s] || x.s)}</td><td class="n">${fmt(x.n)}</td><td class="n">${fmt(x.t)}</td><td class="n"><b>${fmt(x.p)}</b></td></tr>`).join('')}</table></div>` : none()}${F.nudged ? `<p class="note2" style="margin:8px 0 0">🔔 ${T(`First-test reminder sent: ${F.nudged}, then did a test: ${F.nudged_ok}`, `Birinchi test eslatmasi: ${F.nudged} ta, keyin test ishladi: ${F.nudged_ok}`)}</p>` : ''}</div>
     </div>
     <div class="g21"><div class="card"><h3>${I('clock')}${T('Busy hours', 'Eng faol soatlar')}</h3>${bh.length ? `<p style="margin:-2px 0 12px;font-size:14px">${I('send')} ${T('Best time to post in Telegram', 'Telegramga post qoʻyish uchun eng yaxshi vaqt')}: ${bh.map(h => `<span class="pl t-mint" style="font-size:13px">${z2(h)}:00</span>`).join(' ')}</p>` : ''}<div class="cow"><div style="min-width:420px">${heat(H)}</div></div><p class="note2" style="margin:10px 0 0">${T('Darker = more visits (Tashkent time).', 'Toʻqroq = koʻproq tashrif (Toshkent vaqti).')}</p></div>
      <div class="card"><h3>${I('smartphone')}${T('Devices', 'Qurilmalar')} · ${P}</h3>${donut([[T('Phone', 'Telefon'), +S.mobile || 0, 'var(--s1)'], [T('Computer', 'Kompyuter'), +S.desktop || 0, 'var(--s4)']], pct(S.mobile, (+S.mobile || 0) + (+S.desktop || 0)) + '%', T('phone', 'telefon'))}</div></div>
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
      <table><tr><td>${T('Visits and results', 'Tashriflar va natijalar')}<div class="note2">admin_dashboard.sql</div></td><td class="n">✅</td></tr><tr><td>${T('Revenue and student analysis', 'Daromad va oʻquvchilar tahlili')}<div class="note2">admin_insights.sql</div></td><td class="n">${errI ? (noFn(errI) ? '⚠️ ' + T('not run', 'ishga tushirilmagan') : '⚠️ ' + esc(errI.slice(0, 80))) : '✅'}</td></tr><tr><td>${T('Growth and messages', 'Oʻsish va xabarlar')}<div class="note2">grow_features.sql</div></td><td class="n">${errA ? (noFn(errA) ? '⚠️ ' + T('not run', 'ishga tushirilmagan') : '⚠️ ' + esc(errA.slice(0, 80))) : '✅'}</td></tr>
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
  const WD = () => T('Sunday Monday Tuesday Wednesday Thursday Friday Saturday', 'Yakshanba Dushanba Seshanba Chorshanba Payshanba Juma Shanba').split(' ');
  const MNF = () => T('January February March April May June July August September October November December', 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr').split(' ');
  function heroHTML(C, tab, left) {
    const { S, days } = C, nm = S.online_names || [], x = tz(Date.now());
    const young = S.track_from ? Date.now() - new Date(S.track_from) < days * 864e5 : true;
    const who = window.__adName || 'Admin';
    const tb = TABS().find(t => t[0] === tab) || [], title = tab === 'home' ? `<span>${hello()}, ${esc(who)}!</span>` : tb[2];
    const day = `${WD()[x.getUTCDay()]}, ${x.getUTCDate()}-${MNF()[x.getUTCMonth()]}`;
    return `<div class="ahero"><div class="ahr"><div><h1>${title}</h1><div class="sub"><span>${tab === 'home' ? T(day.replace('-', ' '), day) + (left ? ' · ' + T(`${left} jobs waiting`, `${left} ta ish kutmoqda`) : '') : esc(tb[3] || '')}</span><span class="upd" title="${T('Tashkent time', 'Toshkent vaqti')}">${T('updated', 'yangilandi')} ${dt(S.now).slice(-5)}</span>
      <span class="alive" id="adLive"${nm.length ? ` role="button" tabindex="0" title="${T('Who is here', 'Kimlar bor')}"` : ''}><span class="dot"></span><span><b>${fmt(S.online)}</b> ${T('on the site now', 'kishi hozir saytda')}</span></span>${nm.length ? `<span id="adWho" hidden style="flex-basis:100%">${esc(nm.join(', '))}</span>` : ''}</div></div>
      <div class="actl">${tab === 'home' ? '' : segHTML(days)}
       <button class="hb2" id="adBell" aria-label="${T("Today's jobs", 'Bugungi ishlar')}" title="${T("Today's jobs", 'Bugungi ishlar')}">${I('bell')}${left ? '<i class="rd"></i>' : ''}</button><button class="hb2" id="adRef" aria-label="${T('Refresh', 'Yangilash')}" title="${T('Refresh', 'Yangilash')}">${I('refresh-cw')}</button><button class="hb2 pri" id="adRep" title="${T('Copy a short report for Telegram', 'Telegram uchun qisqa hisobotni nusxalash')}">${I('copy')}${T('Report', 'Hisobot')}</button></div></div>
      ${young && S.track_from ? `<p class="young">${T(`Visits are counted since ${dt(S.track_from)}.`, `Tashriflar ${dt(S.track_from)} dan beri sanalmoqda.`)}</p>` : ''}</div>`;
  }
  let shown = '';
  function render(C, tab, animate) {
    const ad = app.querySelector('.ad'); if (!ad) return;
    const box = inbox(C.S, C.I, C.A), errs = (C.S.errors || []).length;
    const tabs = TABS().map(([k, ic, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-tab="${k}">${I(ic)}${l}${k === 'home' && box.left ? `<span class="bd">${box.left}</span>` : ''}${k === 'tech' && errs ? `<span class="bd">${errs}</span>` : ''}</button>`).join('');
    ad.innerHTML = heroHTML(C, tab, box.left) + `<div class="atabs" role="tablist">${tabs}</div><div id="adPane">${PANES[tab](C)}</div>`;
    if (!animate) ad.classList.add('nomo');
    play(ad); bindLine(C.S.daily || []); bind(C, tab); if (tab === 'home') { kpiBind(); kpiLoad(); vaultBind(C) } else { vPrev = null; rolled = '' }
    ad.classList.remove('busy'); ad.classList.toggle('swap', shown === tab && !!app.querySelector('#adPane') && animate === 'swap'); shown = tab;
    try { sessionStorage.setItem('mls_admjobs', String(box.left)); sessionStorage.setItem('mls_admerr', String(errs)) } catch (e) { }
    if (window.__adNav) __adNav();
    const bar = ad.querySelector('.atabs'), bon = bar && bar.querySelector('.on'); if (bon && bar.offsetParent) bar.scrollLeft = bon.offsetLeft - (bar.clientWidth - bon.offsetWidth) / 2;
    const jq = window.__adQ; if (jq && tab === 'people') { window.__adQ = ''; const q = ad.querySelector('#adQ'); q.value = jq; find(jq, ad.querySelector('#adRes')) }
    if (window.prfAdmin && ad.querySelector('#adRev')) prfAdmin(ad.querySelector('#adRev'));
    const ai = ad.querySelector('#adAi'); if (ai && window.loadMod) loadMod('aichat').then(() => { if (window.aichatAdmin) { ai.hidden = false; aichatAdmin(ai) } }).catch(() => { });
    const ch = ad.querySelector('#adChat'); if (ch && window.loadMod) loadMod('chat').then(() => { if (window.chatAdmin) { ch.hidden = false; chatAdmin(ch) } }).catch(() => { });
  }
  function bind(C, tab) {
    const ad = app.querySelector('.ad'); if (!ad) return;
    ad.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { go('stats', +b.dataset.days) });
    const ref = ad.querySelector('#adRef'); if (ref) ref.onclick = async () => { ref.classList.add('spin'); try { PAYS = null; if (tab === 'home') kpiLoad(true); else KPI.at = 0; const N = await load(C.days, true); render(N, tab, true) } catch (e) { alertBox(errMsg(e)) } ref.classList.remove('spin') };
    const lv = ad.querySelector('#adLive'), wh = ad.querySelector('#adWho'); if (lv && wh) { lv.style.cursor = 'pointer'; lv.onclick = () => { wh.hidden = !wh.hidden }; lv.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wh.hidden = !wh.hidden } } }
    const bell = ad.querySelector('#adBell'); if (bell) bell.onclick = () => { if (tab !== 'home') { store.set('adTab', 'home'); render(C, 'home', false) } const j = app.querySelector('#adJobs'); if (j) j.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }) };
    const rep = ad.querySelector('#adRep'); if (rep) rep.onclick = () => copy(reportText(C), rep);
    ad.onclick = e => {
      const t = e.target.closest('[data-tab]'); if (t && ad.contains(t)) { e.preventDefault(); const k = t.dataset.tab; store.set('adTab', k); render(C, k, true); const tb = app.querySelector('.atabs'); if (tb && (tb.offsetParent ? tb.getBoundingClientRect().top < 0 : scrollY > 200)) window.scrollTo(0, 0); return }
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
    const old = app.querySelector('.ad'), sw = !!old && shown === tab && !!old.querySelector('#adPane');
    if (sw) { if (!CACHE || CACHE.days !== days) old.classList.add('busy'); old.querySelectorAll('[data-days]').forEach(b => b.classList.toggle('on', +b.dataset.days === days)) } else { vPrev = null; rolled = '' }
    if (!sw && (!CACHE || CACHE.days !== days)) app.innerHTML = `<div class="ad"><div class="ahero" style="min-height:64px"><h1>${T('Statistics', 'Statistika')}</h1><div class="sub">${T('Loading…', 'Yuklanmoqda…')}</div></div><div style="margin-top:16px">${skel(4)}</div></div>`;
    let C;
    try { C = await load(days) }
    catch (e) {
      app.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto"><h3>📊 ${T('Statistics', 'Statistika')}</h3><p class="note">${noFn(e.message) ? T('Run admin_dashboard.sql in Supabase (SQL Editor → New query → paste → Run), then open this page again.', 'Supabase’da admin_dashboard.sql ni ishga tushiring (SQL Editor → New query → paste → Run), keyin bu sahifani qayta oching.') : esc(e.message)}</p></div>`;
      return;
    }
    if (window.__curView && window.__curView() !== 'stats') return;
    if (!app.querySelector('.ad')) app.innerHTML = '<div class="ad"></div>';
    render(C, tab, sw ? 'swap' : true);
    liveLoop(days);
  };
})();
