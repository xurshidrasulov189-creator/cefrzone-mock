#!/usr/bin/env node
/* Answer lists of the Reading / Listening tests for the server (table test_answers, tools/scores_1224.sql).
     node tools/answer_keys.mjs OUT.sql READING_KEYS.json LISTENING_KEYS.json
   Reads reading/ and listening/ of this repo and the two key files kept outside it (project files, folder scripts of
   reading-platform and listening-platform).
   OUT.sql is SECRET (it holds the answers): never put it in the repo. Run this again whenever an accepted answer changes, and let the
   owner run the new SQL BEFORE the changed test goes live. Older versions stay in the table, so an open old page is still marked right. */
import fs from 'fs'; import crypto from 'crypto'; import path from 'path'; import { fileURLToPath } from 'url';
const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [out, ...keyFiles] = process.argv.slice(2);
if (!out || keyFiles.length !== 2 || path.resolve(out).startsWith(path.resolve(repo) + path.sep)) { console.error('give an output file outside the repo and the two key files'); process.exit(1) }
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('not found in the site code: ' + from); return src.slice(a, b) };
/* the site's own checking functions, so the server can never disagree with the page */
const L = fs.readFileSync(path.join(repo, 'listening/listening.js'), 'utf8'), R = fs.readFileSync(path.join(repo, 'reading/reading.js'), 'utf8');
const { lsOk, lsNorm, LS_HR, lsClock } = new Function('const lsPartOf=(t,q)=>t.parts.find(P=>q>=P.q[0]&&q<=P.q[1]);' + cut(L, 'const lsNorm =', 'const lsAns =') + ';return{lsOk,lsNorm,LS_HR,lsClock}')();
const { rdNorm } = new Function(cut(R, 'const rdNorm =', 'function rdOk') + ';return{rdNorm}')();
/* every way to type a clock time; those lsOk() accepts for a gap are stored next to the key */
const CLK = {}; for (let h = 1; h <= 24; h++) for (const w of h <= 12 ? [h, '0' + h, LS_HR[h - 1]] : [h]) for (let m = -1; m < 60; m += m < 0 ? 1 : 5) for (const x of ['', 'am', 'a.m.', 'a m', 'pm', 'p.m.', 'p m', "o'clock", 'oclock', 'o clock', 'o`clock', 'oʼclock'])
  for (const s of m < 0 ? [''] : [':', ' : ', '. ']) for (const g of x ? ['', ' '] : ['']) for (const a of ['', 'at ']) { const v = a + w + (m < 0 ? '' : s + String(m).padStart(2, '0')) + g + x, c = lsClock(v); if (c) (CLK[c.h + ':' + c.m] ||= []).push(v) }
const open = (p, k) => { const [iv, ct] = fs.readFileSync(p, 'utf8').trim().split('.').map(x => Buffer.from(x, 'base64')); const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(k, 'base64'), iv); d.setAuthTag(ct.subarray(-16)); return JSON.parse(Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]).toString()) };
const RP = [[1, 6], [7, 14], [15, 20], [21, 29], [30, 35]], rows = [];
for (const [k, dir, kf] of [['r', 'reading', keyFiles[0]], ['l', 'listening', keyFiles[1]]]) {
  const keys = JSON.parse(fs.readFileSync(kf, 'utf8'));
  for (let n = 1; n <= 70; n++) {
    const t = n <= 3 ? JSON.parse(fs.readFileSync(`${repo}/${dir}/t${n}.json`, 'utf8')) : open(`${repo}/${dir}/t${n}.enc`, keys[n]), a35 = [], len = [];
    for (let q = 1; q <= 35; q++) {
      const A = t.ans[q]; if (!A || !A.a.length) throw new Error(`${dir} ${n}: no answer for question ${q}`);
      const norm = k === 'r' ? rdNorm : lsNorm, a = new Set(A.a.map(norm)); a.delete('');
      const p = k === 'r' ? RP.findIndex(([x, y]) => q >= x && q <= y) + 1 : t.parts.find(P => q >= P.q[0] && q <= P.q[1]).n;
      if (k === 'l' && !/^[a-j]$/.test([...a][0])) for (const c of new Set(A.a.map(lsClock).filter(Boolean).map(c => c.h + ':' + c.m))) for (const s of CLK[c] || []) if (lsOk(t, q, s)) a.add(lsNorm(s));
      len[p - 1] = (len[p - 1] || 0) + 1; const x = [...a].join('|'); if (!x || /;/.test(x) || [...a].some(y => y.includes('|'))) throw new Error(`${dir} ${n}: question ${q}`); a35.push(x);
    }
    const ps = len.join(','), as = a35.join(';'); /* questions of each part; accepted answers of questions 1-35 */
    rows.push(`('${k}', ${n}, '${crypto.createHash('md5').update(ps + as).digest('hex').slice(0, 12)}', '${ps}', '${as.replace(/'/g, "''")}')`);
  }
}
fs.writeFileSync(out, `-- SECRET: the answers of the Reading and Listening tests (tools/answer_keys.mjs). Never put this file in the repo or a chat.
insert into public.test_answers (kind, test_no, ver, parts, a) values\n${rows.join(',\n')}
on conflict (kind, test_no, ver) do update set at = now();
-- this week's full mocks (the ranking) are counted once more from the saved answers
update public.reading_attempts x set correct = g[1], total = g[2] from (select id, public.test_grade('r', test_no, null, answers) g from public.reading_attempts where mode = 'mock' and created_at >= public.week_start() and jsonb_typeof(answers) = 'object' and answers <> '{}') y where y.id = x.id and g is not null and correct is distinct from g[1];
update public.listening_attempts x set correct = g[1], total = g[2] from (select id, public.test_grade('l', test_no, null, answers) g from public.listening_attempts where mode = 'mock' and created_at >= public.week_start() and jsonb_typeof(answers) = 'object' and answers <> '{}') y where y.id = x.id and g is not null and correct is distinct from g[1];\n`);
console.log(rows.length + ' tests, ' + fs.statSync(out).size + ' bytes');
