/* CEFRprep — Uzbek → English word finder (Writing editor).
   UZEN.find(text) → Promise<{q, groups:[{key, w, hits:[{en, gl}], near}], near:[...]}>
   Data: words/uz_en.json {p: Uzbek → [English…] ranked, s: single words of multi-word meanings}
   (built by writing-platform/source/uzen/build_uzen.py) and words/uz.json for the Uzbek glosses.
   Accepts Latin or Cyrillic Uzbek, any apostrophe (o', o`, oʻ), and inflected forms
   (kitoblarimizni → kitob, oʻqiyman → oʻqimoq). */
(function () {
  let R = null, G = null, loading = null;
  function load() {
    if (R) return Promise.resolve();
    if (!loading) loading = Promise.all([
      fetch('words/uz_en.json?v=1').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }),
      fetch('words/uz.json?v=2').then(r => r.ok ? r.json() : { d: {} }).catch(() => ({ d: {} }))
    ]).then(([a, b]) => { R = a; G = b.d || {} }).catch(e => { loading = null; throw e });
    return loading;
  }
  const CY = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' };
  function norm(s) {
    s = String(s || '').toLowerCase().trim();
    if (/[а-яёўқғҳ]/.test(s)) s = s.replace(/(^|[\s-])е/g, '$1ye').replace(/[а-яёўқғҳъь]/g, c => CY[c] ?? c);
    return s.replace(/[ʻʼ‘’`´]/g, "'").replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* noun / adjective endings (case, plural, possessive, -lik…) and verb endings (→ stem + moq) */
  const NS = ['larimizning', 'larimizni', 'laringizni', 'larimiz', 'laringiz', 'larining', 'larini', 'lardan', 'larda', 'larga', 'lari', 'lar', 'ning', 'imizni', 'ingizni', 'imiz', 'ingiz', 'dagi', 'dan', 'tan', 'ni', 'ga', 'ka', 'qa', 'da', 'ta', 'im', 'ing', 'miz', 'ngiz', 'si', 'dir', 'roq', 'lik', 'gi', 'i', 'm', 'ng'];
  const VS = ['moqchiman', 'moqchimiz', 'moqchi', 'yapmiz', 'yapman', 'yapsiz', 'yapti', 'moqda', 'aymiz', 'ayman', 'aysiz', 'aydi', 'yman', 'amiz', 'aman', 'asiz', 'adi', 'ydi', 'ganman', 'ganmiz', 'gandim', 'gan', 'kan', 'qan', 'dingiz', 'dimiz', 'dim', 'ding', 'dik', 'di', 'ishni', 'ishga', 'ishda', 'ishim', 'ishing', 'ish', 'sh', 'ib', 'b', 'sam', 'sa', 'masdan', 'mayman', 'madim', 'madi', 'ma', 'ingiz', 'ing', 'aylik', 'aylik', 'ylik', 'ylik', 'ay', 'y', 'a'];
  function bases(w) {
    const out = [], seen = new Set(), add = (s, d) => { if (s.length >= 2 && !seen.has(s)) { seen.add(s); out.push([s, d]) } };
    add(w, 0);
    for (let i = 0; i < out.length && i < 60; i++) {
      const [c, d] = out[i]; if (d >= 3) continue;
      for (const x of NS) if (c.endsWith(x) && c.length - x.length >= 2) {
        const b = c.slice(0, -x.length); add(b, d + 1);
        if (/g'$/.test(b)) add(b.slice(0, -2) + 'q', d + 1); else if (/g$/.test(b)) add(b.slice(0, -1) + 'k', d + 1); /* sogʻligʻi → sogʻliq, yuragi → yurak */
      }
      for (const x of VS) if (c.endsWith(x) && c.length - x.length >= 2) { add(c.slice(0, -x.length) + 'moq', d + 1); add(c.slice(0, -x.length) + 'lamoq', d + 2) }
    }
    return out;
  }
  const hitsOf = k => (R.p[k] || R.s[k] || []).map(en => ({ en, gl: G[en] || '' }));
  function near(q, not) {
    if (q.length < 3) return [];
    const r = []; for (const k in R.p) { if (k !== not && k.startsWith(q)) { r.push(k); if (r.length >= 8) break } }
    return r;
  }
  function one(w) {
    if (w.includes(' ') && R.p[w.replace(/ /g, '-')]) w = w.replace(/ /g, '-'); /* atrof muhit → atrof-muhit */
    if (R.p[w]) {
      const h = hitsOf(w), v = /sh$/.test(w) && bases(w).find(([b, d]) => d === 1 && /moq$/.test(b) && R.p[b]); /* tozalash → also tozalamoq */
      if (v) hitsOf(v[0]).forEach(x => { if (!h.some(y => y.en === x.en)) h.push(x) });
      return { key: w, w, hits: h.slice(0, 8), near: near(w, w).slice(0, 5) };
    }
    for (const [b] of bases(w).slice(1)) if (R.p[b]) return { key: b, w, hits: hitsOf(b), near: near(w).slice(0, 5) };
    if (R.s[w]) return { key: w, w, hits: hitsOf(w), near: near(w) };
    return { key: null, w, hits: [], near: near(w) };
  }
  async function find(text) {
    await load();
    const q = norm(text); if (!q) return { q, groups: [] };
    let all = one(q);
    if (!all.key && q.includes(' ')) { const h = one(q.replace(/ /g, '-')); if (h.key) all = h }
    if (all.key || !q.includes(' ')) return { q, groups: [all] };
    /* a phrase that is not in the list: try the longest known pieces, left to right */
    const ws = q.split(' '), groups = [];
    for (let i = 0; i < ws.length && groups.length < 6;) {
      let g = null, n;
      for (n = Math.min(4, ws.length - i); n >= 1; n--) { const s = ws.slice(i, i + n).join(' '); if (R.p[s]) { g = one(s); break } }
      if (!g) { n = 1; g = one(ws[i]) }
      if (g.key || ws[i].length > 2) groups.push(g);
      i += n;
    }
    return { q, groups };
  }
  window.UZEN = { find, load, norm, gt: s => 'https://translate.google.com/?sl=uz&tl=en&op=translate&text=' + encodeURIComponent(s) };
})();
