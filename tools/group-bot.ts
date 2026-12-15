// @ts-nocheck
// CEFRprep: GROUP bot for centre groups (Supabase Edge Function "group-bot"), 2026-12-11.
// Added to each centre Telegram group. Every 5 minutes (pg_cron "cp-homework", hw_setup.sql) it:
//   * posts the homework of a lesson as soon as the lesson ends, with a button to the platform;
//   * sends 3 reports before the next lesson: 🟢 / 🔴 for every student, with what is done and what is not;
//   * reminds the group 3 hours and 1 hour before the next lesson to come on time with book, notebook and finished homework.
// It also serves the private workbook pages (short signed links, only for group members and the admin)
// and stores Speaking homework recordings (private bucket "hw-audio", deleted after 30 days).
// Secret (Edge Functions -> Secrets): GROUP_BOT_TOKEN (from @BotFather). "Verify JWT" must be OFF for this function.
// After deploying, open <function URL>?setup=1&key=<SETUP_KEY> once. SETUP_KEY (Edge Functions -> Secrets, same secret as
// student-bot) is REQUIRED since 2026-12-14: without it ?setup is refused (anyone could re-point the webhook).

const env = (k) => (globalThis.Deno ? Deno.env.get(k) : process.env[k]) || "";
const SB = () => env("SUPABASE_URL").replace(/\/+$/, "");
const SKEY = () => {
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try { const o = JSON.parse(env("SUPABASE_SECRET_KEYS")); return Object.values(o)[0] || ""; } catch { return ""; }
};
const BOT = () => env("GROUP_BOT_TOKEN");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bg = (p) => { const q = p.catch((e) => console.error("bg", e)); if (globalThis.EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(q); else globalThis.__bg = q; };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const txt = (s, st = 200) => new Response(s, { status: st, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const skHeaders = () => { const k = SKEY(); return Object.assign({ apikey: k }, k.startsWith("eyJ") ? { Authorization: "Bearer " + k } : {}); };

async function rpc(fn, args) {
  const r = await fetch(SB() + "/rest/v1/rpc/" + fn, { method: "POST", headers: { "Content-Type": "application/json", ...skHeaders() }, body: JSON.stringify(args) });
  const t = await r.text();
  if (!r.ok) { let m = t; try { m = JSON.parse(t).message || t; } catch {} throw new Error(m); }
  return t ? JSON.parse(t) : null;
}
async function tg(method, body) {
  const r = await fetch("https://api.telegram.org/bot" + BOT() + "/" + method, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, description: "bad json" }));
  if (!j.ok && j.parameters?.retry_after) { await wait(j.parameters.retry_after * 1000 + 200); return tg(method, body); }
  if (!j.ok) throw new Error(method + ": " + j.description);
  return j.result;
}
const say = (chat, text, extra = {}) => tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
async function hookSecret() {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cp-group-hook:" + BOT()));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

/* ---------- Storage (private buckets) ---------- */
async function sign(bucket, paths, secs) {
  const r = await fetch(SB() + "/storage/v1/object/sign/" + bucket, { method: "POST", headers: { "Content-Type": "application/json", ...skHeaders() }, body: JSON.stringify({ expiresIn: secs, paths }) });
  const j = await r.json().catch(() => []);
  if (!r.ok) throw new Error("sign: " + JSON.stringify(j));
  const out = {};
  for (const x of j) if (x.signedURL) out[x.path] = SB() + "/storage/v1" + (x.signedURL.startsWith("/") ? "" : "/") + x.signedURL;
  return out;
}
async function upload(bucket, path, bytes, mime) {
  const r = await fetch(SB() + "/storage/v1/object/" + bucket + "/" + path, { method: "POST", headers: { "Content-Type": mime, "x-upsert": "true", "cache-control": "3600", ...skHeaders() }, body: bytes });
  if (!r.ok) throw new Error("upload: " + (await r.text()));
}
async function removeFiles(bucket, paths) {
  const r = await fetch(SB() + "/storage/v1/object/" + bucket, { method: "DELETE", headers: { "Content-Type": "application/json", ...skHeaders() }, body: JSON.stringify({ prefixes: paths }) });
  if (!r.ok) throw new Error("remove: " + (await r.text()));
}
const b64bytes = (s) => { const b = atob(String(s).replace(/^data:[^,]*,/, "")); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const pageName = (p) => "p" + String(p).padStart(3, "0") + ".webp";

/* ---------- words used in messages ---------- */
const DAYS = ["", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];
function when(iso) {
  const d = new Date(new Date(iso).getTime() + 5 * 3600e3); // Tashkent
  const t = String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  const now = new Date(Date.now() + 5 * 3600e3), day = (x) => Math.floor(x.getTime() / 864e5);
  const dd = day(d) - day(now);
  const dow = DAYS[((d.getUTCDay() + 6) % 7) + 1];
  return (dd === 0 ? "bugun" : dd === 1 ? "ertaga" : dow) + ", " + t;
}
let ART = null, VOC = null;
async function siteData(site) {
  if (!ART) ART = Object.assign({}, ...(await Promise.all(["b1", "b2"].map((lv) => fetch(site + `articles/${lv}.json`).then((r) => r.json()).then((j) => Object.fromEntries(j.a.map((a) => [a.id, a.t]))).catch(() => ({}))))));
  if (!VOC) VOC = await fetch(site + "hw/vocab.json").then((r) => r.json()).catch(() => ({}));
}
const PXT = ["ls", "rd", "sc", "sp", "vocab", "gr", "art", "vt", "wb", "dc", "sh"];
const TASK = { wb: "Workbook", ls: "Listening", rd: "Reading", gr: "Grammatika", vt: "Vocabulary test", vocab: "Lugʻat", sp: "Speaking", art: "Maqola", sc: "Script", sh: "Shadowing", dc: "Diktant", wr: "Writing (xat)" };
function taskList(d) {
  const L = [];
  if (d?.wb?.length) L.push(`📗 <b>Workbook ${esc((d.wbl || []).join(" va "))}</b> — platformada toʻliq bajariladi`);
  if (d?.px) {
    if (d.lp?.length) L.push(`🎧 <b>Listening</b> — Part ${esc(d.lp.join(" / "))}: yeching, izohni koʻchiring, rasmini yuklang`);
    if (d.rp?.length) L.push(`📖 <b>Reading</b> — Part ${esc(d.rp.join(" / "))}: yeching, izohni koʻchiring, rasmini yuklang`);
    if (d.wt) L.push(`✍️ <b>Writing</b> — Task ${esc(d.wt)}: yozib, rasmini yuklang`);
    if (d.sp?.topic) L.push(`🎤 <b>Speaking</b> — ${esc(d.sp.topic)} (har savolga ovozli javob)`);
    if (d.vocab?.length) L.push(`🔤 <b>Vocabulary</b> — Readingdagi ${d.vocab.length} ta soʻz (5 soniya)`);
    if (d.gr) L.push(`🧩 <b>Grammar</b> — ${esc(d.grt || "")}`);
    if (d.art) L.push(`📰 <b>Article</b> — «${esc(d.artt || "")}» + mashqlar`);
    L.push(`⬇️ Materiallarni PDF qilib platformadan yuklab olish mumkin`);
    return L;
  }
  if (d?.rd?.t) L.push(`📖 <b>Reading</b> — Test ${esc(d.rd.t)}, ${esc(d.rd.p)}-qism (60%+)`);
  if (d?.ls?.t) L.push(`🎧 <b>Listening</b> — Test ${esc(d.ls.t)}, ${esc(d.ls.p)}-qism (60%+)`);
  if (d?.vt) L.push(`🔤 <b>Vocabulary test</b> — Unit ${esc(d.vt)} (${VOC?.[d.vt]?.length || 50} ta soʻz, har biriga 5 soniya)`);
  if (d?.vocab?.length) L.push(`📝 <b>Lugʻat</b> — ${d.vocab.length} ta yangi soʻz`);
  if (d?.gr) L.push(`🧩 <b>Grammatika</b> — ${esc(String(d.gr).toUpperCase())} dars: mashqlar 70%+, speaking va writing`);
  if (d?.sp?.topic) L.push(`🎤 <b>Speaking</b> — ${esc(d.sp.topic)} (har savolga ovozli javob)`);
  if (d?.art) L.push(`📰 <b>Maqola (${esc(String(d.art).slice(0, 2).toUpperCase())})</b> — «${esc(ART?.[d.art] || d.art)}» + mashqlar`);
  if (d?.sct) L.push(`🎧 <b>Script</b> — audioni tinglab, eshitganingizni yozish (~1,5 daqiqa, 80%+)`);
  else if (d?.scw) L.push(`✍️ <b>Writing</b> — topshiriq, kamida ${esc(d.scw)} soʻz`);
  else if (d?.sp?.topic || d?.sc) L.push(`✍️ <b>Script</b> — speaking mavzusi boʻyicha oʻz matningiz (taxminan 250 soʻz)`);
  if (d?.wr?.q) L.push(`✉️ <b>Writing</b> — norasmiy xat (taxminan 80 soʻz)`);
  if (d?.sh) L.push(`🗣️ <b>Shadowing</b> — namuna javobni gapma-gap takrorlash (80%+)`);
  if (d?.dc) L.push(`🎧 <b>Diktant</b> — eshitib yozish (80%+)`);
  return L;
}
const btn = (site) => ({ reply_markup: { inline_keyboard: [[{ text: "📲 Platformada ochish", url: site + (String(site).includes("?") ? "&" : "?") + "src=guruh#hw" }]] } });

async function sendJob(j) {
  await siteData(j.site);
  if (j.k === "hw") {
    const d = j.d || {}, L = taskList(d);
    const text = `📚 <b>${esc(j.group)} · ${j.n}-dars uyga vazifasi</b>${d.u ? " (Unit " + esc(d.u) + ")" : ""}\n${d.t ? "<i>" + esc(d.t) + "</i>\n" : ""}\n`
      + L.map((x, i) => `${i + 1}. ${x}`).join("\n")
      + (d.wb?.length && L.length > 1 ? "\n\n⚠️ Vazifalar ketma-ket ochiladi: avval <b>Workbook</b>, u 100% boʻlgach keyingisi va hokazo." : L.length > 1 ? "\n\n⚠️ Vazifalar shu tartibda, ketma-ket ochiladi." : "")
      + (j.due ? `\n\n⏰ Muddat: keyingi dars — <b>${when(j.due)}</b>` : "");
    return say(j.chat, text, btn(j.site));
  }
  if (j.k === "rep") {
    const rows = j.rows || [];
    const ok = rows.filter((r) => isDone(r.st));
    const line = (r) => {
      if (isDone(r.st)) return `🟢 ${esc(r.name)} — hammasi bajarildi ✅`;
      /* short and clear for parents too: how many are done and which ones are left */
      const ks = (r.st.wb === undefined && !("sh" in r.st) ? PXT : Object.keys(TASK)).filter((t) => t in r.st);
      const nm = (t) => t === "sc" && !("sh" in r.st) ? "Writing" : TASK[t];
      const left = ks.filter((t) => !r.st[t]).map((t) => nm(t) + (t === "wb" && r.st.wbt > 1 ? ` (${r.st.wbn}/${r.st.wbt})` : ""));
      return `🔴 ${esc(r.name)} — ${ks.length - left.length}/${ks.length} bajarildi · qoldi: ${left.join(", ")}`;
    };
    const text = `📊 <b>${esc(j.group)} · ${j.n}-dars vazifasi — ${j.i}-hisobot</b>\n\n`
      + (rows.length ? rows.map(line).join("\n") : "Guruhda hali oʻquvchi yoʻq. Oʻquvchilar platformada «Uyga vazifa» boʻlimida guruh kodini kiritadi.")
      + `\n\n✅ Bajardi: <b>${ok.length}/${rows.length}</b>` + (j.due ? `\n⏰ Muddat: <b>${when(j.due)}</b>` : "")
      + (j.i === 3 && ok.length < rows.length ? "\n\n🔴 Hali bajarmaganlar — darsgacha ulguring!" : "");
    return say(j.chat, text, btn(j.site));
  }
  if (j.k === "rem") {
    const text = j.h === 3
      ? `⏰ <b>Darsga 3 soat qoldi</b> (${when(j.at)})\n\nKitob 📗, daftar 📓 va uyga vazifalaringizni toʻliq bajarib, darsga vaqtida keling!`
      : `🔔 <b>Darsga 1 soat qoldi</b> (${when(j.at)})\n\nKitob 📗, daftar 📓 va bajarilgan vazifalar bilan vaqtida keling. Kechikmang!`;
    return say(j.chat, text, j.h === 3 ? btn(j.site) : {});
  }
}
const isDone = (st) => Object.entries(st || {}).every(([k, v]) => k === "wbn" || k === "wbt" || v === true);

async function tick(key) {
  const jobs = await rpc("hw_due", { p_key: key });
  let n = 0;
  for (const j of jobs || []) { try { await sendJob(j); n++; } catch (e) { console.error("job", j.k, j.chat, e.message); } }
  // once an hour: delete Speaking recordings older than 30 days
  if (new Date().getUTCMinutes() < 5) {
    try {
      const old = await rpc("hw_old_audio", { p_key: key });
      if (old?.length) { await removeFiles("hw-audio", old); await rpc("hw_audio_gone", { p_key: key, p_paths: old }); }
    } catch (e) { console.error("cleanup", e.message); }
  }
  return n;
}

/* ---------- Telegram updates ---------- */
async function onUpdate(u) {
  const mcm = u.my_chat_member;
  if (mcm && ["member", "administrator"].includes(mcm.new_chat_member?.status) && ["group", "supergroup"].includes(mcm.chat?.type)) {
    await say(mcm.chat.id, "👋 Salom! Men CEFRprep guruh botiman: dars tugagach uyga vazifani yuboraman, 3 marta kim bajargani haqida hisobot beraman va darsdan 3 soat va 1 soat oldin eslataman.\n\nUlash uchun admin panel → <b>Uyga vazifa</b> → guruhdagi <code>/ulash KOD</code> buyrugʻini shu guruhga yozing.").catch(() => {});
    return;
  }
  const m = u.message; if (!m?.text) return;
  const chat = m.chat, text = m.text.trim();
  const ul = /^\/ulash(?:@\w+)?\s+([A-Za-z0-9]{4,12})/.exec(text);
  if (ul && ["group", "supergroup"].includes(chat.type)) {
    const g = await rpc("hw_link_chat", { p_link: ul[1], p_chat: String(chat.id), p_title: chat.title || "" }).catch(() => null);
    if (!g) return say(chat.id, "⚠️ Kod notoʻgʻri. Admin panel → Uyga vazifa boʻlimidagi kodni tekshiring.");
    const days = (g.days || []).map((d) => DAYS[d]).join(", ");
    return say(chat.id, `✅ Guruh ulandi: <b>${esc(g.name)}</b> (${esc(g.level)})\nDarslar: ${esc(days)}, ${esc(g.t)}\n\nEndi har dars tugagach uyga vazifa shu yerga keladi. Oʻquvchilar platformada <b>Uyga vazifa</b> boʻlimida guruh kodini bir marta kiritishi kerak.`);
  }
  if (/^\/ulash/.test(text)) return say(chat.id, "Bu buyruq faqat guruhda ishlaydi: botni guruhga qoʻshing va <code>/ulash KOD</code> yozing.");
  if (chat.type === "private") return say(chat.id, "👋 Bu CEFRprep guruh boti. U markaz guruhlarida ishlaydi: uyga vazifa, hisobotlar va dars eslatmalari.\n\nUyga vazifalarni platformadagi <b>Uyga vazifa</b> boʻlimida bajaring.");
}

async function setup(selfUrl) {
  const me = await tg("getMe", {});
  await tg("setWebhook", { url: selfUrl, secret_token: await hookSecret(), allowed_updates: ["message", "my_chat_member"], drop_pending_updates: true });
  await rpc("hw_set_bot", { p_bot: me.username, p_url: selfUrl });
  await tg("setMyCommands", { commands: [{ command: "ulash", description: "Guruhni ulash: /ulash KOD" }] }).catch(() => {});
  return me.username;
}

/* ---------- requests from the site ---------- */
async function onWb(b) {
  const who = await rpc("hw_auth", { p_sid: b.sid || null, p_pin: b.pin || null, p_pw: b.pw || null });
  const given = who.admin ? null : new Set((who.pages || []).map(Number)); // students: only pages given as homework
  const pages = [...new Set((b.pages || []).map((x) => +x).filter((x) => x >= 1 && x <= 200 && (!given || given.has(x))))].slice(0, 12);
  const s = await sign("workbook", pages.map(pageName), 900);
  return json({ name: who.name, urls: Object.fromEntries(pages.map((p) => [p, s[pageName(p)] || null])) });
}
async function onUp(b) {
  const who = await rpc("hw_auth", { p_sid: b.sid, p_pin: b.pin, p_pw: null });
  const bytes = b64bytes(b.b64 || "");
  if (bytes.length < 2000 || bytes.length > 5500000) return json({ error: "size" }, 400);
  const mime = /^audio\/(webm|ogg|mp4|mpeg|wav)/.exec(String(b.mime || ""))?.[0] || "audio/webm";
  const ext = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav" }[mime];
  const path = `${who.sid}/${+b.lesson || 0}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await upload("hw-audio", path, bytes, mime);
  return json({ path });
}
async function onUpFile(b) { // Practice homework: photo / pdf of the student's work (private bucket hw-files)
  const who = await rpc("hw_auth", { p_sid: b.sid, p_pin: b.pin, p_pw: null });
  const bytes = b64bytes(b.b64 || "");
  if (bytes.length < 500 || bytes.length > 8000000) return json({ error: "size" }, 400);
  const mime = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.exec(String(b.mime || ""))?.[0];
  if (!mime) return json({ error: "Faqat rasm yoki PDF" }, 400);
  const hx = (o: number, n: number) => Array.from(bytes.slice(o, o + n)).map((x) => x.toString(16).padStart(2, "0")).join("");
  const asc = (o: number, n: number) => String.fromCharCode(...bytes.slice(o, o + n));
  const okMagic = mime === "image/jpeg" ? hx(0, 3) === "ffd8ff" : mime === "image/png" ? hx(0, 4) === "89504e47"
    : mime === "image/webp" ? asc(0, 4) === "RIFF" && asc(8, 4) === "WEBP" : mime === "application/pdf" ? asc(0, 5) === "%PDF-" : asc(4, 4) === "ftyp";
  if (!okMagic) return json({ error: "Faqat rasm yoki PDF" }, 400);
  await rpc("hw_upf_tick", { p_sid: who.sid });
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "application/pdf": "pdf" }[mime];
  const path = `${who.sid}/${+b.lesson || 0}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await upload("hw-files", path, bytes, mime);
  return json({ path });
}
async function onFile(b) { // admin opens an uploaded file
  await rpc("hw_auth", { p_sid: null, p_pin: null, p_pw: b.pw || "" });
  const s = await sign("hw-files", [String(b.path)], 900);
  return json({ url: s[String(b.path)] || null });
}
async function onAudio(b) { // admin listens to a recording
  await rpc("hw_auth", { p_sid: null, p_pin: null, p_pw: b.pw || "" });
  const s = await sign("hw-audio", [String(b.path)], 900);
  return json({ url: s[String(b.path)] || null });
}
async function onWbUp(b) { // admin uploads one workbook page
  await rpc("hw_auth", { p_sid: null, p_pin: null, p_pw: b.pw || "" });
  const p = +b.page; if (!(p >= 1 && p <= 200)) return json({ error: "page" }, 400);
  const bytes = b64bytes(b.b64 || ""); if (bytes.length > 1900000) return json({ error: "size" }, 400);
  await upload("workbook", pageName(p), bytes, "image/webp");
  return json({ ok: true });
}

// constant-time compare of ?key= with the SETUP_KEY secret; returns an Uzbek error text, or "" when allowed
export function setupKeyError(url) {
  const sk = env("SETUP_KEY");
  if (!sk) return "Taqiqlangan: SETUP_KEY secret oʻrnatilmagan. Supabase → Edge Functions → Secrets ga SETUP_KEY (uzun tasodifiy soʻz) qoʻshing, keyin ?setup=1&key=<SETUP_KEY> ni oching.";
  const got = String(url.searchParams.get("key") || "");
  let d = got.length ^ sk.length; for (let i = 0; i < sk.length; i++) d |= sk.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
  return d === 0 ? "" : "Taqiqlangan: kalit notoʻgʻri. Havola oxiriga &key=<SETUP_KEY> qoʻshing.";
}

export async function handler(req) {
  const url = new URL(req.url), self = SB() + "/functions/v1/group-bot";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method === "GET") {
    if (url.searchParams.has("setup")) {
      const bad = setupKeyError(url); if (bad) return txt(bad, 403);
      try { const u = await setup(self); return txt(`Tayyor ✅ Guruh boti @${u} ulandi. Endi botni guruhlarga qoʻshing va admin panel → Uyga vazifa dagi /ulash KOD ni guruhga yozing.`); }
      catch (e) { console.error("setup", e); return txt("Xato yuz berdi. GROUP_BOT_TOKEN toʻgʻriligini tekshiring va Supabase → Edge Functions → group-bot → Logs ni qarang.", 500); }
    }
    return txt("CEFRprep group bot");
  }
  const body = await req.json().catch(() => ({}));
  try {
    if (body.update_id !== undefined) {
      if (req.headers.get("x-telegram-bot-api-secret-token") !== (await hookSecret())) return new Response("forbidden", { status: 401 });
      bg(onUpdate(body));
      return new Response("ok");
    }
    if (body.tick) {
      if (String(body.tick) !== (await rpc("hw_cfg_key", {}))) return json({ error: "bad key" }, 401);
      bg(tick(String(body.tick)).then((n) => console.log("sent", n)));
      return json({ queued: true });
    }
    if (body.wb) return await onWb(body.wb);
    if (body.up) return await onUp(body.up);
    if (body.au) return await onAudio(body.au);
    if (body.upf) return await onUpFile(body.upf);
    if (body.fl) return await onFile(body.fl);
    if (body.wbup) return await onWbUp(body.wbup);
  } catch (e) {
    const m = String(e?.message || e), known = /wrong pin|wrong password|not in a group/.exec(m);
    if (!known) console.error("group-bot request", m); // details only in the logs, never to the user (2026-12-14)
    return json({ error: known ? known[0] : "server" }, known ? 403 : 500);
  }
  return json({ error: "bad request" }, 400);
}

if (globalThis.Deno?.serve) Deno.serve(handler);
