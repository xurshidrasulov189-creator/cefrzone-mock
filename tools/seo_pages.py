#!/usr/bin/env python3
"""Static pages Google can read (the app itself lives behind #hash routes):
   qollanma/*.html (exam guides), oferta.html, maxfiylik.html, robots.txt, sitemap.xml.
   Numbers come from brand/counts.js (tools/counts.py). When the domain changes, edit BASE and run again:
   python3 tools/counts.py && python3 tools/seo_pages.py"""
import json, os, re, html, datetime
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guide_quiz
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://cefrprepxr.uz/'
TODAY = datetime.date.today().isoformat()
C = json.loads(re.search(r'window\.COUNTS = (\{.*?\});', open(os.path.join(R, 'brand/counts.js')).read()).group(1))
E = html.escape
# the day the TEXT of a legal page last changed (shown on the page and in dateModified); change it together with the text
LEGAL_UPD = {'oferta.html': '2026-12-25', 'maxfiylik.html': '2026-12-24'}
# title (with " | CEFRprep" at most 60 characters) and description (at most 160) for search results
SHORT = {
    'qollanma/index.html': ('Multilevel (CEFR) imtihoni qoʻllanmasi', 'Multilevel imtihoni boʻyicha bepul qoʻllanma: ball jadvali, Reading, Listening, Writing va Speaking formati, maslahatlar.'),
    'qollanma/multilevel-ball-jadvali.html': ('Multilevel ball jadvali: 0–75 ball va daraja', 'Multilevel imtihonida B1, B2, C1 uchun necha ball kerak va Reading, Listeningdagi toʻgʻri javoblar soni boʻyicha taxminiy ball jadvali.'),
    'qollanma/imtihon-sanalari-2027.html': ('Multilevel imtihon sanalari 2027: roʻyxat', 'Ingliz tili Multilevel (CEFR) imtihoni 2027: yanvar, fevral va aprel sanalari, roʻyxatdan oʻtish va toʻlov muddatlari.'),
    'qollanma/reading-part-1-maslahatlar.html': ('Multilevel Reading Part 1: maslahatlar', 'Reading tuzilishi (5 part, 35 savol) va Part 1 uchun maslahatlar: soʻzni matndan qanday topish, grammatika belgilari, koʻp uchraydigan xatolar.'),
    'qollanma/listening-maslahatlar.html': ('Multilevel Listening: 6 part, maslahatlar', 'Multilevel Listening: 6 part, 35 savol. Qisqa javoblar, eslatma toʻldirish, xarita, suhbat va maʼruza uchun amaliy maslahatlar.'),
    'qollanma/writing-format.html': ('Multilevel Writing formati va soʻzlar soni', 'Multilevel Writing: norasmiy email (~50 soʻz), rasmiy email (120–150) va esse (180–200). Vaqt taqsimoti, tuzilish va maslahatlar.'),
    'qollanma/speaking-format.html': ('Multilevel Speaking formati: 4 ta part', 'Multilevel Speaking: shaxsiy savollar, rasmlarni solishtirish, 2 daqiqalik nutq va bahs qismi. Har bir part uchun maslahatlar.'),
    'qollanma/multilevel-speaking-savollari.html': ('Multilevel Speaking savollari mavzular boʻyicha', 'Multilevel Speaking mavzulari: oila, texnologiya, taʼlim, sayohat va boshqalar. Part 1.1 va Part 2 savollari hamda Part 3 bahs mavzusi.'),
    'qollanma/reading-test-1-bepul.html': ('Multilevel Reading test 1: bepul, 35 savol', 'Bepul Multilevel Reading testi: 5 part, 35 savol, imtihon formatida. Javoblar oʻzbekcha izoh bilan tekshiriladi.'),
    'qollanma/listening-test-1-bepul.html': ('Multilevel Listening test 1: bepul, 35 savol', 'Bepul Multilevel Listening testi: 6 part, 35 savol, audio, transkript va oʻzbekcha izohlar bilan.'),
    'qollanma/multilevel-mock-bepul.html': ('Multilevel mock bepul: har hafta yangi test', 'Har dushanba bitta toʻliq Reading va Listening mock 7 kunga bepul ochiladi. 0–75 ball, oʻzbekcha izoh va haftalik reyting.'),
}

CSS = """:root{--ink:#0f2a4a;--mut:#5b6b80;--lead:#3a5470;--bg:#f6f8fb;--card:#fff;--line:#e3e9f1;--soft:#eef3f9;--link:#1b6fd6}
html[data-pt=dark]{--ink:#e8eef6;--mut:#a3b4c8;--lead:#c3d0df;--bg:#0b1625;--card:#13233a;--line:#2a3c56;--soft:#1a2d47;--link:#8fc0ff;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;font:17px/1.65 'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--link)}header{background:#0f2a4a;color:#fff;padding:14px max(4vw,16px)}header .in,main,footer .in{max-width:860px;margin:0 auto}
header a{color:#fff;text-decoration:none;font-weight:800;font-size:20px;display:inline-flex;gap:10px;align-items:center}header a img{width:30px;height:30px;border-radius:7px}
header nav{float:right;margin-top:4px}header nav a{font-size:15px;font-weight:600;margin-left:16px;color:#cfe0f2}
main{padding:26px 16px 40px;overflow-wrap:break-word}h1{font-size:clamp(28px,5vw,38px);line-height:1.2;margin:6px 0 12px}h2{margin:30px 0 10px;font-size:24px}h3{margin:20px 0 6px}
.lead{font-size:19px;color:var(--lead)}.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin:16px 0}
table{width:100%;border-collapse:collapse;background:var(--card);border-radius:12px;overflow:hidden;font-size:16px}@media(max-width:600px){table{font-size:14px}th,td{padding:6px 5px;overflow-wrap:break-word}table{display:block;overflow-x:auto}}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left}th{background:var(--soft)}
.cta{display:inline-block;background:#3ddc97;color:#0f2a4a;font-weight:800;padding:13px 22px;border-radius:999px;text-decoration:none;margin:8px 8px 0 0}.cta.s{background:var(--card);color:var(--ink);border:2px solid var(--ink)}
.note{color:var(--mut);font-size:15px}.lvl{font-weight:800}.toc a{display:block;padding:10px 0;border-bottom:1px solid var(--line);text-decoration:none;font-weight:700}.toc span{display:block;font-weight:400;color:var(--mut);font-size:15px}
footer{border-top:1px solid var(--line);background:var(--card);padding:20px 16px;font-size:14px;color:var(--mut)}footer a{display:inline-block;padding:9px 0;margin-right:14px}
@media(max-width:600px){header nav{display:none}}.cols{columns:2;column-gap:24px}.cols li{break-inside:avoid}@media(max-width:420px){.cols{columns:1}}"""

def page(path, title, desc, body, faq=None, kind='Article', src=None):
    depth = path.count('/')
    up = '../' * depth
    q = f'?src={src}' if src else '?src=qollanma' if path.startswith('qollanma/') else ''  # guide pages tag their app links for the admin funnel
    if not up and not q: up_l = './'  # an empty href would only reload the legal page itself
    else: up_l = up + q
    date = LEGAL_UPD.get(path, TODAY)
    title, desc = SHORT.get(path, (title, desc))
    url = BASE + path.replace('index.html', '')
    mini = guide_quiz.render(path, E, up)
    if mini:  # before the last card (the call to the app), with a short link under the lead
        i = body.rfind('<div class="card"><b>'); body = body[:i] + mini + body[i:]
        body = re.sub(r'(<p class="lead">.*?</p>)', lambda m: m.group(1) + '\n<p style="margin:0"><a href="#mini">Oʻzingizni sinang: 3 savol ↓</a></p>', body, count=1, flags=re.S)
    ld = [{"@context": "https://schema.org", "@type": kind, "headline": title, "description": desc, "inLanguage": "uz",
           "url": url, "dateModified": "@@DATE@@", "publisher": {"@type": "Organization", "name": "CEFRprep", "url": BASE}}]
    if faq:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
        body += '<h2>Koʻp soʻraladigan savollar</h2>' + ''.join(f'<div class="card"><h3 style="margin-top:0">{E(q)}</h3><p style="margin:0">{E(a)}</p></div>' for q, a in faq)
    doc = f"""<!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8"><script>/* old GitHub Pages link -> own domain (2026-12-20) */if(/\\.github\\.io$/.test(location.hostname))location.replace('https://cefrprepxr.uz'+location.pathname.replace(/^\\/cefrzone-mock/,'')+location.search+location.hash)</script><meta name="viewport" content="width=device-width,initial-scale=1"><script>/* the theme the student chose in the app (light by default) */try{{if(localStorage.getItem('mls_theme')==='dark')document.documentElement.dataset.pt='dark'}}catch(e){{}}</script>
<title>{E(title)} | CEFRprep</title><meta name="description" content="{E(desc)}"><link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="CEFRprep"><meta property="og:locale" content="uz_UZ"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}brand/og.png"><meta property="og:image:alt" content="CEFRprep: Multilevel imtihoniga tayyorgarlik"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}brand/favicon-32.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" media="print" onload="this.media='all'"><style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False)}</script></head><body>
<header><div class="in"><a href="{up_l}"><img src="{up}brand/icon-192.png" alt="" width="30" height="30">CEFRprep</a><nav><a href="{up}qollanma/">Qoʻllanma</a><a href="{up_l}#level">Daraja testi</a><a href="{up_l}#premium">Premium</a></nav></div></header>
<main>{body}</main>
<footer><div class="in"><a href="{up_l}">CEFRprep platformasi</a><a href="{up}qollanma/">Qoʻllanma</a><a href="{up}oferta.html">Ommaviy oferta</a><a href="{up}maxfiylik.html">Maxfiylik siyosati</a><a href="https://t.me/+pITbZC_aIQ0zOTQy">Telegram kanal</a><a href="tel:+998908367977">+998 90 836 79 77</a><a href="https://t.me/xurshidvdv">@xurshidvdv</a><p style="margin:10px 0 0">© {TODAY[:4]} CEFRprep · by Xurshidbek Rasulov</p></div></footer>
</body></html>
"""
    p = os.path.join(R, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    # the date moves only when the page really changed (same text → the old date stays)
    try: old = open(p, encoding='utf-8').read()
    except OSError: old = ''
    m = re.search(r'"dateModified": "([\d-]+)"', old)
    if path not in LEGAL_UPD and m and old == doc.replace('@@DATE@@', m.group(1)): date = m.group(1)
    open(p, 'w', encoding='utf-8').write(doc.replace('@@DATE@@', date))
    return url, date

CTA = lambda up='../', q='?src=qollanma': f'<p><a class="cta" href="{up}{q}#level">Bepul daraja testini boshlash</a><a class="cta s" href="{up}{q}">CEFRprepni ochish</a></p>'

# ---------- score table (same approximate bands as the app: brand/extra.js conv75) ----------
PTS = [(0, 0), (6, 20), (13, 38), (20, 51), (29, 65), (35, 75)]
def conv(c):
    for (x0, y0), (x1, y1) in zip(PTS, PTS[1:]):
        if c <= x1: return round(y0 + (c - x0) / (x1 - x0) * (y1 - y0))
    return 75
lv = lambda s: 'C1' if s >= 65 else 'B2' if s >= 51 else 'B1' if s >= 38 else 'B1 dan past'

pages = []
rows = ''.join(f'<tr><td>{c}</td><td>{conv(c)}</td><td class="lvl">{lv(conv(c))}</td></tr>' for c in range(35, -1, -1))
pages.append(('qollanma/multilevel-ball-jadvali.html', 'Multilevel ball jadvali: 0–75 ball va CEFR darajalari',
  'Multilevel (CEFR) imtihonida 0–75 ball qanday hisoblanadi: B1, B2, C1 chegaralari, Reading va Listening uchun toʻgʻri javoblar soni boʻyicha taxminiy ball jadvali.',
  f"""<h1>Multilevel ball jadvali: 0–75 ball va CEFR darajalari</h1>
<p class="lead">Multilevel imtihonida har bir koʻnikma (Listening, Reading, Writing, Speaking) 0 dan 75 gacha baholanadi. Ball qaysi CEFR darajasiga toʻgʻri kelishi quyidagi jadvalda.</p>
<h2>Ball va daraja</h2>
<table><tr><th>Ball (0–75)</th><th>Daraja</th></tr><tr><td>65–75</td><td class="lvl">C1</td></tr><tr><td>51–64</td><td class="lvl">B2</td></tr><tr><td>38–50</td><td class="lvl">B1</td></tr><tr><td>0–37</td><td class="lvl">B1 dan past</td></tr></table>
<p>Sertifikatda har bir koʻnikma alohida koʻrsatiladi. Umumiy natija toʻrt koʻnikma ballari asosida chiqariladi, shuning uchun bitta zaif koʻnikma umumiy darajani pastga tortadi.</p>
<h2>Reading va Listening: toʻgʻri javoblar soni → ball</h2>
<p>Reading va Listeningda 35 tadan savol bor. Rasmiy jadval eʼlon qilinmaydi (ball Rasch modeli bilan hisoblanadi), shuning uchun quyidagi jadval <b>taxminiy</b>: koʻp ishlatiladigan chegaralar 13 ta toʻgʻri ≈ 38 (B1), 20 ≈ 51 (B2), 29 ≈ 65 (C1), 35 = 75.</p>
<table><tr><th>Toʻgʻri javoblar (35 tadan)</th><th>Taxminiy ball</th><th>Daraja</th></tr>{rows}</table>
<div class="card"><b>Oʻz ballingizni hisoblang.</b> CEFRprepdagi «Darajam» sahifasida kalkulyator bor: toʻgʻri javoblar sonini yozasiz va 0–75 ballni koʻrasiz. 20 daqiqalik daraja testi esa har bir part sizga necha ball yoʻqotayotganini koʻrsatadi.
{CTA()}</div>""",
  [('B2 uchun Readingda nechta toʻgʻri javob kerak?', 'Taxminan 20 ta (35 tadan). Bu 51 ballga toʻgʻri keladi. Aniq chegara har imtihonda biroz farq qilishi mumkin.'),
   ('C1 uchun necha ball kerak?', '65 va undan yuqori ball C1 hisoblanadi. Reading yoki Listeningda bu taxminan 29 ta toʻgʻri javob.'),
   ('Jadval rasmiymi?', 'Yoʻq. Rasmiy hisoblash jadvali eʼlon qilinmaydi, bu jadval koʻp ishlatiladigan taxminiy chegaralar asosida tuzilgan.')]))

pages.append(('qollanma/reading-part-1-maslahatlar.html', 'Multilevel Reading Part 1: boʻshliqni toʻldirish boʻyicha maslahatlar',
  'Multilevel Reading tuzilishi (5 part, 35 savol, 60 daqiqa) va Part 1 gap filling uchun amaliy maslahatlar: soʻzni matndan qanday topish, grammatika belgilari, keng tarqalgan xatolar.',
  f"""<h1>Reading Part 1: boʻshliqni toʻldirish boʻyicha maslahatlar</h1>
<p class="lead">Part 1 Readingning eng oson qismi, lekin koʻp oʻquvchi shu yerda arzon ball yoʻqotadi. Quyida bu partni qanday ishlash kerakligi.</p>
<h2>Reading tuzilishi</h2>
<table><tr><th>Part</th><th>Savollar</th><th>Topshiriq</th><th>Daraja</th></tr>
<tr><td>1</td><td>1–6</td><td>Boʻshliqni toʻldirish: matndan bitta soʻz</td><td>A2–B1</td></tr>
<tr><td>2</td><td>7–14</td><td>Moslashtirish: odamlar va eʼlonlar</td><td>B1</td></tr>
<tr><td>3</td><td>15–20</td><td>Har bir paragrafga sarlavha tanlash</td><td>B2</td></tr>
<tr><td>4</td><td>21–29</td><td>Test + True / False / No information</td><td>B2–C1</td></tr>
<tr><td>5</td><td>30–35</td><td>Xulosani toʻldirish + test</td><td>C1</td></tr></table>
<p>Jami 35 savol, taxminan 60 daqiqa. Part 1 ga 6–8 daqiqadan koʻp vaqt sarflamang.</p>
<h2>Part 1 da nima soʻraladi</h2>
<p>Qisqa matnda 6 ta boʻshliq bor. Har biriga <b>bitta soʻz</b> yoziladi. Kerakli soʻz matnning boshqa joyida uchraydi: odatda boʻshliqdan oldingi gapda.</p>
<h2>7 ta maslahat</h2>
<ol>
<li><b>Avval butun matnni bir marta oʻqing.</b> Mavzuni tushunmasdan boʻshliqqa soʻz qoʻymang.</li>
<li><b>Boʻshliq atrofini oʻqing.</b> Oldingi gap koʻpincha javobni beradi: oʻsha soʻz yoki uning maʼnosi u yerda turadi.</li>
<li><b>Soʻz turkumini aniqlang.</b> Oldida <i>a / the</i> boʻlsa ot, <i>to</i> boʻlsa feʼl, <i>very</i> boʻlsa sifat kerak.</li>
<li><b>Grammatik shaklni tekshiring:</b> koʻplik (-s), oʻtgan zamon (-ed), uchinchi shaxs (-s).</li>
<li><b>Imloga eʼtibor bering.</b> Notoʻgʻri yozilgan soʻz xato hisoblanadi; soʻzni matndan aynan koʻchiring.</li>
<li><b>Bitta soʻz qoidasi.</b> Ikki soʻz yozsangiz, javob xato boʻladi.</li>
<li><b>Oxirida gapni toʻliq oʻqing.</b> Soʻzni qoʻyib, gap maʼnoli va grammatik toʻgʻri ekanini tekshiring.</li>
</ol>
<h2>Koʻp uchraydigan xatolar</h2>
<ul><li>Matnda boʻlmagan, «oʻzidan» soʻz yozish.</li><li>Soʻzni toʻgʻri topib, shaklini oʻzgartirmaslik (<i>study</i> oʻrniga <i>studies</i> kerak edi).</li><li>Part 1 da vaqtni yoʻqotib, Part 4–5 ga vaqt qolmasligi.</li></ul>
<div class="card"><b>Mashq qiling.</b> CEFRprepda {C['reading']} ta Reading testi bor; har bir xato oʻzbekcha izoh bilan «Xato daftari»ga tushadi va 1, 3, 7 kundan keyin qayta soʻraladi. Birinchi 3 ta test bepul.
{CTA()}</div>""",
  [('Part 1 da nechta savol bor?', '6 ta savol (1–6). Har biriga matndan bitta soʻz yoziladi.'),
   ('Javobni katta harf bilan yozish kerakmi?', 'Odatda harf kattaligi ahamiyatsiz, lekin imlo toʻgʻri boʻlishi shart.'),
   ('Part 1 ga qancha vaqt ajratish kerak?', '6–8 daqiqa. Qolgan vaqt qiyinroq Part 3–5 uchun kerak.')]))

pages.append(('qollanma/listening-maslahatlar.html', 'Multilevel Listening: 6 part va har biri uchun maslahatlar',
  'Multilevel Listening tuzilishi: 6 part, 35 savol. Qisqa javoblar, eslatma toʻldirish, soʻzlovchilarni moslash, xarita, suhbatlar va maʼruza uchun amaliy maslahatlar.',
  f"""<h1>Multilevel Listening: 6 part va maslahatlar</h1>
<p class="lead">Listeningda 35 ta savol bor. Har bir partning oʻz usuli bor: qayerga eʼtibor berishni bilsangiz, audio tezroq «ochiladi».</p>
<table><tr><th>Part</th><th>Topshiriq</th><th>Daraja</th><th>Asosiy maslahat</th></tr>
<tr><td>1</td><td>Qisqa javoblar: eng mos javobni tanlang</td><td>A2–B1</td><td>Gap ohangiga va kim gapirayotganiga quloq soling.</td></tr>
<tr><td>2</td><td>Eslatmani toʻldirish: soʻz yoki son</td><td>B1</td><td>Raqamlar, sanalar va imloni oldindan kuting.</td></tr>
<tr><td>3</td><td>Soʻzlovchilarni moslash (4 kishi, 6 ta fikr, 2 tasi ortiqcha)</td><td>B1–B2</td><td>Variantlardagi kalit soʻzlarning sinonimlarini oʻylab qoʻying.</td></tr>
<tr><td>4</td><td>Xaritani belgilash</td><td>B2</td><td>Boshlangʻich nuqtani toping va <i>opposite, next to, behind</i> kabi soʻzlarni kuzating.</td></tr>
<tr><td>5</td><td>Uchta suhbat: A, B yoki C</td><td>B2–C1</td><td>Birinchi eshitgan variant koʻpincha tuzoq: soʻzlovchi fikrini oʻzgartiradi.</td></tr>
<tr><td>6</td><td>Maʼruza: gapni toʻldirish</td><td>C1</td><td>Boʻshliqdan oldingi soʻzni eshitganingizda diqqatni oshiring; bitta soʻz yozing.</td></tr></table>
<h2>Umumiy maslahatlar</h2>
<ol><li>Audio boshlanishidan oldin savollarni oʻqing va kalit soʻzlarni belgilang.</li><li>Bitta savolda qolib ketmang: oʻtkazib yuborsangiz, keyingisiga oʻting.</li><li>Imlo va koʻplik shakli ham baholanadi.</li><li>Har kuni 15–20 daqiqa quloqchin bilan tinglang: podkast, yangiliklar, maʼruzalar.</li></ol>
<div class="card"><b>Mashq qiling.</b> CEFRprepda {C['listening']} ta Listening testi, transkript va har bir javobga oʻzbekcha izoh bor. Har bir soʻzni bosib tarjimasini koʻrish mumkin.
{CTA()}</div>""",
  [('Listeningda nechta savol bor?', '35 ta savol, 6 ta partda.'),
   ('Listeningga qanday tayyorlanish kerak?', 'Har kuni 15–20 daqiqa haqiqiy formatdagi testlarni ishlang va xatolaringizni transkript bilan tekshiring.')]))

pages.append(('qollanma/writing-format.html', 'Multilevel Writing: Task 1.1, 1.2 va Part 2 formati va soʻzlar soni',
  'Multilevel Writing formati: norasmiy email (~50 soʻz), rasmiy email (120–150 soʻz) va esse (180–200 soʻz). Vaqt taqsimoti, tuzilish va baholash boʻyicha maslahatlar.',
  f"""<h1>Multilevel Writing: format va maslahatlar</h1>
<p class="lead">Writing ikki qismdan iborat: Part 1 da bitta vaziyat boʻyicha ikkita email (norasmiy va rasmiy), Part 2 da esse yoki onlayn muhokamaga javob.</p>
<table><tr><th>Topshiriq</th><th>Nima yoziladi</th><th>Soʻzlar</th><th>Tavsiya etilgan vaqt</th></tr>
<tr><td>Task 1.1</td><td>Doʻstga norasmiy email</td><td>~50</td><td>10 daqiqa</td></tr>
<tr><td>Task 1.2</td><td>Rasmiy shaxsga email</td><td>120–150</td><td>20 daqiqa</td></tr>
<tr><td>Part 2</td><td>Fikringiz va sabablar (esse / onlayn muhokama)</td><td>180–200</td><td>30 daqiqa</td></tr></table>
<h2>Har bir topshiriq uchun</h2>
<h3>Task 1.1 (norasmiy)</h3><p>Salomlashish, vaziyatga munosabat, savolga javob, xayrlashish. Qisqa gaplar, <i>Hi / Hey, Take care</i> kabi iboralar.</p>
<h3>Task 1.2 (rasmiy)</h3><p><i>Dear Sir or Madam</i>, maqsad, 2–3 asosiy nuqta, aniq iltimos yoki taklif, <i>Yours faithfully</i>. Qisqartmalar (<i>don't, can't</i>) ishlatmang.</p>
<h3>Part 2 (esse)</h3><p>Kirish (fikringiz), 2 ta asosiy paragraf (sabab + misol), xulosa. Bogʻlovchilar: <i>Moreover, However, For instance, In conclusion</i>.</p>
<h2>Koʻp uchraydigan xatolar</h2><ul><li>Soʻzlar sonidan juda kam yoki juda koʻp yozish.</li><li>Rasmiy emailda norasmiy uslub.</li><li>Savolning barcha qismlariga javob bermaslik.</li></ul>
<div class="card"><b>Yozganingizni tekshirtiring.</b> CEFRprepda {C['writing']} ta Writing testi, shablonlar va mashqlar bor; yozganingizga xatolar va kuchliroq iboralar bilan feedback olasiz (bepul tarifda 3 ta tekshiruv).
{CTA()}</div>""",
  [('Writingga qancha vaqt beriladi?', 'Jami taxminan 60 daqiqa: Task 1.1 ga 10, Task 1.2 ga 20, Part 2 ga 30 daqiqa ajratish tavsiya etiladi.'),
   ('Soʻzlar soni oshib ketsa nima boʻladi?', 'Biroz oshishi muammo emas, lekin juda uzun matn vaqtni yeydi va xato ehtimolini oshiradi.')]))

pages.append(('qollanma/speaking-format.html', 'Multilevel Speaking: Part 1.1, 1.2, 2 va 3 formati',
  'Multilevel Speaking formati: shaxsiy savollar, ikki rasmni solishtirish, rasm boʻyicha 2 daqiqalik nutq va bahs (argument) qismi. Har bir part uchun maslahatlar va mashq.',
  f"""<h1>Multilevel Speaking: format va maslahatlar</h1>
<p class="lead">Speaking taxminan 15 daqiqa davom etadi va toʻrt qismdan iborat. Javoblaringiz yozib olinadi va keyin baholanadi.</p>
<table><tr><th>Part</th><th>Nima qilinadi</th><th>Daraja</th></tr>
<tr><td>1.1</td><td>Oʻzingiz haqingizda 3 ta qisqa savol</td><td>A2</td></tr>
<tr><td>1.2</td><td>Ikki rasmni solishtirish va savollarga javob</td><td>B1</td></tr>
<tr><td>2</td><td>Rasmni tasvirlash va 3 savolga javob, 2 daqiqa</td><td>B2</td></tr>
<tr><td>3</td><td>Mavzu boʻyicha «tarafdor va qarshi» fikrlar, 2 daqiqa</td><td>C1</td></tr></table>
<h2>Maslahatlar</h2>
<ol><li><b>Toʻliq javob bering:</b> javob + sabab + misol. Bir soʻzli javob ball bermaydi.</li><li><b>Vaqtni toʻldiring:</b> Part 2 va 3 da 2 daqiqa gapirishga tayyorlaning.</li><li><b>Bogʻlovchilar:</b> <i>On the one hand, On the other hand, That's why, To sum up</i>.</li><li><b>Toʻxtab qolmang:</b> soʻz topilmasa, boshqacha tushuntiring.</li><li><b>Oʻzingizni yozib eshiting:</b> talaffuz va takroriy xatolar shunda koʻrinadi.</li></ol>
<div class="card"><b>Haqiqiy formatda mashq qiling.</b> CEFRprepda {C['speakingMocks']} ta Speaking mock va {C['speakingTopics']} ta mashq mavzusi bor: namuna javoblar, iboralar va javobingizga feedback.
{CTA()}</div>""",
  [('Speaking qancha davom etadi?', 'Taxminan 15 daqiqa, 4 qismda (Part 1.1, 1.2, 2 va 3).'),
   ('Part 3 da nima qilish kerak?', 'Berilgan mavzu boʻyicha tarafdor va qarshi fikrlarni keltirib, oʻz pozitsiyangizni asoslaysiz.')]))

# ---------- SEO landing pages (2026-12-14): real data from the free files, app links tagged ?src=seo ----------
SEO = '?src=seo'
J = lambda f: json.load(open(os.path.join(R, f), encoding='utf-8'))

# (a) Speaking question topics: topic names + questions only (sample answers stay in the app)
BK = J('bank/bank_pub.json')['topics']
def sp_topic(i, t):
    p11 = ''.join(f'<li>{E(x["q"])}</li>' for x in t.get('p11', []) if x.get('q'))
    p2 = t.get('p2') or {}; p3 = t.get('p3') or {}
    p2q = ''.join(f'<li>{E(x)}</li>' for x in p2.get('qs', []))
    p3t = E(p3.get('topic', ''))
    return (f'<div class="card" id="{E(t["id"])}"><h3 style="margin-top:0">{i}. {E(t["uz"])} <span class="note">({E(t["en"])})</span></h3>'
            + (f'<p><b>Part 1.1</b></p><ul>{p11}</ul>' if p11 else '')
            + (f'<p><b>Part 2</b></p><ul>{p2q}</ul>' if p2q else '')
            + (f'<p><b>Part 3 (bahs)</b>: <i>{p3t}</i></p>' if p3t else '') + '</div>')
sp_list = ''.join(f'<li><a href="#{E(t["id"])}">{E(t["uz"])}</a></li>' for t in BK)
pages.append(('qollanma/multilevel-speaking-savollari.html', f'Multilevel Speaking savollari: {len(BK)} ta mavzu boʻyicha savollar',
  f'Multilevel Speaking uchun {len(BK)} ta mavzu: oila, texnologiya, taʼlim, sayohat va boshqalar. Har bir mavzu boʻyicha Part 1.1 va Part 2 savollari hamda Part 3 bahs mavzusi.',
  f"""<h1>Multilevel Speaking savollari: {len(BK)} ta mavzu</h1>
<p class="lead">Speakingda savollar odatda kundalik mavzulardan chiqadi. Quyida CEFRprepdagi {len(BK)} ta mashq mavzusi va ularning savollari. Har bir savolga ovoz chiqarib 30–40 soniya javob berib koʻring.</p>
<div class="card"><b>Qanday mashq qilish kerak.</b> Part 1.1 ga qisqa javob (javob + sabab + misol), Part 2 ga 2 daqiqalik nutq, Part 3 da «tarafdor» va «qarshi» fikrlar. Formatni <a href="speaking-format.html">Speaking formati</a> sahifasida oʻqing.</div>
<h2>Mavzular</h2><ol class="cols">{sp_list}</ol>
<h2>Savollar</h2>
{''.join(sp_topic(i + 1, t) for i, t in enumerate(BK))}
<div class="card"><b>Javobingizga feedback oling.</b> CEFRprepda har bir mavzu boʻyicha namuna javoblar (B2 va C1), iboralar va {C['speakingMocks']} ta Speaking mock bor. Javobingizni yozib, xatolar va kuchliroq iboralar boʻyicha feedback olasiz.
<p><a class="cta" href="../{SEO}#pmock">Speaking mockni boshlash</a><a class="cta s" href="../{SEO}#level">Bepul daraja testi</a></p></div>""",
  [('Multilevel Speakingda qaysi mavzular chiqadi?', 'Odatda kundalik hayot mavzulari: oila, ish va oʻqish, texnologiya, sogʻliq, sayohat, shahar hayoti, atrof-muhit va boshqalar. Bu sahifadagi mavzular shularni qamrab oladi.'),
   ('Savollarga javoblarni yodlash kerakmi?', 'Yoʻq. Yodlangan javob tabiiy eshitilmaydi. Har bir mavzu boʻyicha iboralarni oʻrganib, oʻz fikringizni oʻz soʻzlaringiz bilan aytishni mashq qiling.'),
   ('Part 1.1 ga qancha gapirish kerak?', 'Har bir savolga taxminan 30 soniya: javob, sabab va qisqa misol.')], 'Article', 'seo'))

# (b) free Reading / Listening test 1: describe the parts, no test text, link to start
RT = J('reading/t1.json')['parts']; LT = J('listening/t1.json')['parts']
rt = {p['n']: p for p in RT}; lt = {p['n']: p for p in LT}
pages.append(('qollanma/reading-test-1-bepul.html', 'Multilevel Reading test 1: bepul onlayn test (5 part, 35 savol)',
  'Bepul Multilevel Reading test 1: 5 part, 35 savol, haqiqiy imtihon formatida. Har bir part nimadan iborat, javoblar oʻzbekcha izoh bilan tekshiriladi.',
  f"""<h1>Multilevel Reading test 1: bepul onlayn test</h1>
<p class="lead">Haqiqiy imtihon formatidagi toʻliq Reading testi: 5 part, 35 savol, taxminan 60 daqiqa. Test 1, 2 va 3 bepul.</p>
<h2>Test 1 tarkibi</h2>
<table><tr><th>Part</th><th>Savollar</th><th>Topshiriq</th><th>Matn</th></tr>
<tr><td>1</td><td>1–6</td><td>Boʻshliqqa matndan bitta soʻz yozish</td><td>«{E(rt[1].get('title', '').title())}»</td></tr>
<tr><td>2</td><td>7–14</td><td>8 kishini 10 ta onlayn kursga moslashtirish (2 tasi ortiqcha)</td><td>Kurslar eʼlonlari</td></tr>
<tr><td>3</td><td>15–20</td><td>6 paragrafga sarlavha tanlash (8 ta sarlavha)</td><td>«{E(rt[3].get('title', ''))}»</td></tr>
<tr><td>4</td><td>21–29</td><td>Test va True / False / No information</td><td>«{E(rt[4].get('title', ''))}»</td></tr>
<tr><td>5</td><td>30–35</td><td>Xulosani toʻldirish va test</td><td>«{E(rt[5].get('title', ''))}»</td></tr></table>
<h2>Testdan keyin nima boʻladi</h2>
<ul><li>Har bir javob tekshiriladi va 0–75 ballik taxminiy natija chiqadi.</li><li>Xato javoblarga oʻzbekcha izoh beriladi: toʻgʻri javob matnning qaysi joyida turgani.</li><li>Matndagi qiyin soʻzlar oʻzbekcha tarjimasi bilan beriladi.</li><li>Xatolar «Xato daftari»ga tushadi va keyinroq qayta soʻraladi.</li></ul>
<p>Part 1 boʻyicha maslahatlar: <a href="reading-part-1-maslahatlar.html">Reading Part 1 maslahatlar</a>. Ball hisoblash: <a href="multilevel-ball-jadvali.html">ball jadvali</a>.</p>
<div class="card"><b>Testni boshlang.</b> Roʻyxatdan oʻtib, Reading boʻlimida Test 1 ni oching. Hammasi boʻlib {C['reading']} ta Reading testi bor.
<p><a class="cta" href="../{SEO}#reading">Reading test 1 ni boshlash</a><a class="cta s" href="../{SEO}#level">Bepul daraja testi</a></p></div>""",
  [('Reading test 1 haqiqatan bepulmi?', 'Ha. Reading boʻlimidagi dastlabki 3 ta test roʻyxatdan oʻtgan har bir foydalanuvchi uchun bepul.'),
   ('Test qancha vaqt oladi?', 'Imtihondagidek taxminan 60 daqiqa. Partlarni alohida ham ishlash mumkin.')], 'Article', 'seo'))

pages.append(('qollanma/listening-test-1-bepul.html', 'Multilevel Listening test 1: bepul onlayn test (6 part, 35 savol)',
  'Bepul Multilevel Listening test 1: 6 part, 35 savol, audio bilan, haqiqiy imtihon formatida. Har bir part nimadan iborat, transkript va oʻzbekcha izohlar.',
  f"""<h1>Multilevel Listening test 1: bepul onlayn test</h1>
<p class="lead">Audio bilan toʻliq Listening testi: 6 part, 35 savol, haqiqiy imtihon formatida. Test 1, 2 va 3 bepul.</p>
<h2>Test 1 tarkibi</h2>
<table><tr><th>Part</th><th>Savollar</th><th>Topshiriq</th></tr>
<tr><td>1</td><td>1–8</td><td>Qisqa gaplarni eshitib, eng mos javobni tanlash (A, B yoki C)</td></tr>
<tr><td>2</td><td>9–14</td><td>Nutqni eshitib, eslatmani toʻldirish: soʻz yoki son («{E(lt[2].get('title', ''))}»)</td></tr>
<tr><td>3</td><td>15–18</td><td>4 ta soʻzlovchini 6 ta fikrga moslash (2 tasi ortiqcha)</td></tr>
<tr><td>4</td><td>19–23</td><td>Xaritada 5 ta joyni belgilash (A–J)</td></tr>
<tr><td>5</td><td>24–29</td><td>Uchta qisqa suhbat, har biriga 2 ta savol (A, B yoki C)</td></tr>
<tr><td>6</td><td>30–35</td><td>Podkastni eshitib, gaplarni toʻldirish («{E(lt[6].get('title', ''))}»)</td></tr></table>
<h2>Testdan keyin nima boʻladi</h2>
<ul><li>Javoblar tekshiriladi va 0–75 ballik taxminiy natija chiqadi.</li><li>Har bir part uchun transkript ochiladi: nimani eshitmaganingizni koʻrasiz.</li><li>Qiyin soʻzlar oʻzbekcha tarjimasi bilan beriladi.</li></ul>
<p>Har bir part boʻyicha maslahatlar: <a href="listening-maslahatlar.html">Listening maslahatlar</a>.</p>
<div class="card"><b>Quloqchinni taqing va boshlang.</b> Roʻyxatdan oʻtib, Listening boʻlimida Test 1 ni oching. Hammasi boʻlib {C['listening']} ta Listening testi bor.
<p><a class="cta" href="../{SEO}#listening">Listening test 1 ni boshlash</a><a class="cta s" href="../{SEO}#level">Bepul daraja testi</a></p></div>""",
  [('Listening test 1 bepulmi?', 'Ha. Listening boʻlimidagi dastlabki 3 ta test roʻyxatdan oʻtgan har bir foydalanuvchi uchun bepul.'),
   ('Audio necha marta eshittiriladi?', 'Har bir yozuv ikki marta eshittiriladi. Imtihondagidek ishlash uchun audioni toʻxtatmasdan tinglang.')], 'Article', 'seo'))

# (c) weekly free mock (brand/week.js + tools/weekly_mock.sql)
pages.append(('qollanma/multilevel-mock-bepul.html', 'Multilevel mock bepul: har hafta yangi Reading va Listening mock',
  'Har dushanba CEFRprepda bitta toʻliq Reading va bitta toʻliq Listening mock 7 kunga hammaga bepul ochiladi. Ishlang, ballingizni biling va haftalik reytingda oʻrningizni koʻring.',
  f"""<h1>Multilevel mock bepul: Hafta mocki</h1>
<p class="lead">Har dushanba (Toshkent vaqti bilan) CEFRprepda bitta toʻliq Reading va bitta toʻliq Listening mock 7 kunga roʻyxatdan oʻtgan hamma uchun bepul ochiladi.</p>
<h2>Qanday ishlaydi</h2>
<ol><li><b>Dushanba:</b> yangi haftaning Reading va Listening mocki ochiladi. Bu Premium testlardan biri boʻladi.</li>
<li><b>7 kun:</b> mockni istalgan vaqtda ishlaysiz. Reading: 5 part, 35 savol, taxminan 60 daqiqa. Listening: 6 part, 35 savol.</li>
<li><b>Natija:</b> 0–75 ballik taxminiy natija va har bir xato boʻyicha oʻzbekcha izoh.</li>
<li><b>Reyting:</b> toʻliq ishlangan mocklar boʻyicha haftalik reyting: eng yaxshi 20 ta natija va sizning oʻrningiz.</li>
<li><b>Keyingi dushanba</b> mock yangisiga almashadi.</li></ol>
<h2>Nega har hafta mock ishlash kerak</h2>
<ul><li>Imtihon vaqtiga koʻnikasiz: 60 daqiqa diqqatni ushlab turish ham mashq talab qiladi.</li><li>Qaysi partda ball yoʻqotayotganingiz aniq koʻrinadi.</li><li>Haftama-hafta natijangiz oʻsayotganini kuzatasiz.</li></ul>
<p>Ball qanday hisoblanadi: <a href="multilevel-ball-jadvali.html">Multilevel ball jadvali</a>. Bepul testlar: <a href="reading-test-1-bepul.html">Reading test 1</a>, <a href="listening-test-1-bepul.html">Listening test 1</a>.</p>
<div class="card"><b>Shu haftaning mockini oching.</b> Roʻyxatdan oʻting va «Hafta mocki» boʻlimiga kiring.
<p><a class="cta" href="../{SEO}#weekly">Hafta mockini ochish</a><a class="cta s" href="../{SEO}#level">Bepul daraja testi</a></p></div>""",
  [('Hafta mocki uchun toʻlov kerakmi?', 'Yoʻq. Hafta mocki roʻyxatdan oʻtgan har bir foydalanuvchi uchun bepul. Boshqa testlarning bepul qismi: har boʻlimning dastlabki 3 ta testi.'),
   ('Mock qachon almashadi?', 'Har dushanba, Toshkent vaqti bilan. Oldingi haftaning mocki shu bilan yopiladi.'),
   ('Speaking va Writing mock ham bormi?', 'Hafta mocki Reading va Listeningdan iborat. Speaking va Writingni platformaning tegishli boʻlimlarida mashq qilasiz.')], 'Article', 'seo'))

# ---------- exam dates (the same list as brand/boost.js SES; add new sessions in both) ----------
EXAMS = [('Yanvar', '9–22-yanvar', '16–28-dekabr', '29-dekabr', '2026-12-28', '2027-01-22'),
         ('Fevral', '6–19-fevral', '22-dekabr – 9-yanvar', '10-yanvar', '2027-01-09', '2027-02-19'),
         ('Aprel', '10–30-aprel', '22-dekabr – 24-mart', '25-mart', '2027-03-24', '2027-04-30')]
ex_rows = ''.join(f'<tr><td><b>{n}</b></td><td>{a}</td><td>{r}<span class="left" data-reg="{d}" data-end="{e}"></span></td><td>{p}</td></tr>' for n, a, r, p, d, e in EXAMS)
pages.insert(0, ('qollanma/imtihon-sanalari-2027.html', 'Multilevel imtihon sanalari 2027: roʻyxat va toʻlov muddatlari',
  'Ingliz tili boʻyicha Multilevel (CEFR) milliy sertifikat imtihonlari 2027: yanvar, fevral va aprel sanalari, roʻyxatdan oʻtish va toʻlov muddatlari.',
  f"""<h1>Multilevel imtihon sanalari 2027</h1>
<p class="lead">2027-yilning birinchi yarmida ingliz tili boʻyicha milliy sertifikat imtihoni uch marta oʻtkaziladi: yanvar, fevral va aprelda.</p>
<style>@media(max-width:380px){{main th,main td{{padding:6px 3px;font-size:12px}}}}.left{{display:block;font-weight:800;font-size:14px}}.left.hot{{color:#c62828}}html[data-pt=dark] .left.hot{{color:#ff9c9c}}</style>
<table><tr><th>Sessiya</th><th>Imtihon</th><th>Roʻyxatdan oʻtish</th><th>Toʻlov, oxirgi kun</th></tr>{ex_rows}</table>
<p class="note">Ingliz tili imtihoni qogʻoz shaklida oʻtadi. Agentlik sanalarni oʻzgartirishi mumkin, shuning uchun ariza berishdan oldin <a href="https://my.gov.uz/" rel="noopener">my.gov.uz</a> da tekshiring.</p>
<div class="card"><b>Muddatni oʻtkazib yubormang.</b> CEFRprepda imtihoningizni tanlang va Telegramni ulang: roʻyxat yopilishiga 5, 3 va 1 kun qolganda hamda oxirgi kuni bot eslatadi.
<p><a class="cta" href="../?src=qollanma#sanalar">Imtihonimni tanlash</a><a class="cta s" href="../?src=qollanma#level">Bepul daraja testi</a></p></div>
<h2>Qanday roʻyxatdan oʻtiladi</h2>
<ol><li><a href="https://my.gov.uz/" rel="noopener">my.gov.uz</a> saytida chet tili imtihoniga ariza bering.</li><li>Imtihon topshiradigan hududni tanlang. Hududlar boʻyicha oʻrinlar soni cheklanmagan.</li><li>Imtihon toʻlovini (594 000 soʻm) belgilangan kungacha toʻlang.</li><li>Aniq kuningiz roʻyxat yopilgach belgilanadi va imtihondan kamida 3 kun oldin eʼlon qilinadi.</li></ol>
<h2>Nogironligi boʻlgan talabgorlar uchun</h2>
<p>Ingliz tili imtihoni elektron shaklda, alohida kunlarda oʻtadi: 10–12-fevral (roʻyxat 28-yanvargacha, toʻlov 29-yanvargacha) va 5–9-aprel (roʻyxat 25-martgacha, toʻlov 26-martgacha).</p>
<p class="note">Manba: Bilim va malakalarni baholash agentligining <a href="https://t.me/BaholashUz/12555" rel="noopener">rasmiy jadvali</a>, 2026-yil 25-dekabrda tekshirildi. Savollar uchun agentlik raqami: 1242.</p>
<script>/* days left, Tashkent time */(function(){{var t=Math.floor((Date.now()+18e6)/864e5);document.querySelectorAll('.left').forEach(function(e){{var d=function(k){{return Math.floor(Date.parse(e.dataset[k]+'T00:00:00Z')/864e5)-t}},n=d('reg');e.textContent=d('end')<0?'Imtihon oʻtgan':n<0?'Roʻyxat yopilgan':n===0?'Bugun yopiladi':n+' kun qoldi';if(n>=0&&n<=7)e.className='left hot'}})}})()</script>""",
  [('2027-yilda imtihon narxi qancha?', '594 000 soʻm (bazaviy hisoblash miqdorining 1,5 baravarining 90 foizi).'),
   ('Yanvar imtihoniga roʻyxat qachon yopiladi?', '2026-yil 28-dekabrda. Toʻlovni 29-dekabrgacha qilish kerak.'),
   ('Aniq imtihon kunimni qachon bilaman?', 'Aniq kun roʻyxat yopilgach belgilanadi va imtihondan kamida 3 kun oldin eʼlon qilinadi.'),
   ('Bir oyda ikki marta topshirsa boʻladimi?', 'Yoʻq. Bir oyda faqat bitta chet tilidan imtihon topshirish mumkin.')], 'Article'))

toc = ''.join(f'<a href="{os.path.basename(p)}">{E(t)}<span>{E(d)}</span></a>' for p, t, d, *_ in pages)
pages.insert(0, ('qollanma/index.html', 'Multilevel (CEFR) imtihoniga tayyorgarlik qoʻllanmasi',
  'Multilevel imtihoni boʻyicha bepul qoʻllanma: ball jadvali, Reading, Listening, Writing va Speaking formati hamda maslahatlar.',
  f"""<h1>Multilevel (CEFR) imtihoniga tayyorgarlik qoʻllanmasi</h1>
<p class="lead">Imtihon formati, ball jadvali va har bir koʻnikma boʻyicha amaliy maslahatlar. Bepul, oʻzbek tilida.</p>
<div class="card toc">{toc}</div>
<div class="card"><b>CEFRprepda:</b> {C['reading']} ta Reading, {C['listening']} ta Listening, {C['writing']} ta Writing testi, {C['speakingMocks']} ta Speaking mock, {C['grammar']} ta grammatika darsi va {C['articles']} ta maqola.
{CTA()}</div>""", None, 'CollectionPage'))

# ---------- legal pages ----------
pages.append(('oferta.html', 'Ommaviy oferta (CEFRprep Premium)', 'CEFRprep platformasining Premium obunasi boʻyicha ommaviy oferta shartlari.', f"""<h1>Ommaviy oferta</h1>
<p class="note">Oxirgi yangilanish: {LEGAL_UPD['oferta.html']}</p>
<p>Ushbu hujjat CEFRprep onlayn platformasi (keyingi oʻrinlarda «Platforma») egasi <b>Xurshidbek Rasulov</b> (keyingi oʻrinlarda «Ijrochi») tomonidan har qanday shaxsga (keyingi oʻrinlarda «Foydalanuvchi») Premium xizmatini taklif qiluvchi ommaviy ofertadir. Toʻlovni amalga oshirish ushbu shartlarga toʻliq rozilik (aksept) hisoblanadi.</p>
<h2>1. Xizmat</h2><p>1.1. Platforma Multilevel (CEFR) imtihoniga tayyorlanish uchun testlar, mashqlar, oʻquv materiallari va avtomatik feedback beradi.</p><p>1.2. Platformaning bir qismi bepul. Premium obuna tanlangan muddatga testlar, toʻliq mocklar, shaxsiy oʻquv reja va boshqa Premium imkoniyatlarni ochadi. Har bir tarif (Standard 10 kun, Pro 1 oy, Max 3 oy) nechta test, mock, maqola, dars va feedback ochishi toʻlov paytida Platformaning «Premium» sahifasida koʻrsatilganidek boʻladi. Agar tarifda oʻqituvchi tekshiruvi koʻrsatilgan boʻlsa, Foydalanuvchi har kalendar haftada bitta Writing matnini yuboradi; ishlatilmagan hafta keyingisiga oʻtmaydi.</p>
<h2>2. Narx va toʻlov</h2><p>2.1. Tariflar va narxlar «Premium» sahifasida soʻmda koʻrsatiladi. Toʻlov paytida koʻrsatilgan narx amal qiladi.</p><p>2.2. Toʻlov «Premium» sahifasida koʻrsatilgan usulda amalga oshiriladi. Toʻlov tasdiqlangach, Premium Foydalanuvchi akkauntida ochiladi; admin chekni tekshirib, Premiumni odatda 2 daqiqa ichida ochadi.</p><p>2.3. Premium muddati ochilgan kundan boshlab hisoblanadi. Muddat uzaytirilsa, yangi kunlar joriy muddat oxiriga qoʻshiladi.</p>
<h2>3. Pulni qaytarish</h2><p>3.1. Toʻlov qilingan, lekin Premium 3 kun ichida ochilmagan boʻlsa, Foydalanuvchi pulni toʻliq qaytarib olishi mumkin.</p><p>3.2. Platformadagi texnik nosozlik tufayli Premium imkoniyatlaridan 3 kundan ortiq foydalanib boʻlmagan boʻlsa, Ijrochi shu kunlarni bepul qoʻshib beradi yoki foydalanilmagan qism uchun pulni qaytaradi.</p><p>3.3. Boshqa hollarda, Premium ochilgandan soʻng toʻlov qaytarilmaydi.</p>
<h2>4. Tomonlarning majburiyatlari</h2><p>4.1. Ijrochi Platformaning ishlashini taʼminlashga harakat qiladi; profilaktik ishlar paytida qisqa uzilishlar boʻlishi mumkin.</p><p>4.2. Foydalanuvchi akkaunt parolini boshqalarga bermaydi, materiallarni koʻchirib tarqatmaydi va Platformadan faqat shaxsiy tayyorgarlik uchun foydalanadi. Akkauntni boshqalar bilan boʻlishish aniqlansa, Premium toʻxtatilishi mumkin.</p><p>4.3. Platformadagi ball va darajalar taxminiy; rasmiy imtihon natijasini kafolatlamaydi.</p>
<h2>5. Shaxsiy maʼlumotlar</h2><p>Foydalanuvchi maʼlumotlari <a href="maxfiylik.html">Maxfiylik siyosati</a> asosida ishlanadi.</p>
<h2>6. Boshqa shartlar</h2><p>6.1. Ijrochi ushbu shartlarni oʻzgartirishi mumkin; yangi tahrir shu sahifada eʼlon qilingan kundan kuchga kiradi va oldin toʻlangan muddatga taʼsir qilmaydi.</p><p>6.2. Nizolar muzokara yoʻli bilan, kelishilmasa Oʻzbekiston Respublikasi qonunchiligiga muvofiq hal qilinadi.</p>
<h2>7. Ijrochi</h2><p>Xurshidbek Rasulov, CEFRprep platformasi egasi.<br>Aloqa va savollar: telefon <a href="tel:+998908367977">+998 90 836 79 77</a>, Telegram <a href="https://t.me/xurshidvdv">@xurshidvdv</a><br>Telegram kanal: <a href="https://t.me/+pITbZC_aIQ0zOTQy">CEFRprep kanali</a><br>Sayt: <a href="https://cefrprepxr.uz/">https://cefrprepxr.uz/</a></p>""", None, 'WebPage'))

pages.append(('maxfiylik.html', 'Maxfiylik siyosati', 'CEFRprep qanday maʼlumotlarni yigʻadi, ularni nima uchun ishlatadi va qanday himoyalaydi.', f"""<h1>Maxfiylik siyosati</h1>
<p class="note">Oxirgi yangilanish: {LEGAL_UPD['maxfiylik.html']}</p>
<p>CEFRprep (Xurshidbek Rasulov) Foydalanuvchilarning shaxsiy maʼlumotlarini faqat Platforma ishlashi uchun zarur hajmda yigʻadi va ishlaydi.</p>
<h2>1. Qanday maʼlumotlar yigʻiladi</h2><ul>
<li><b>Akkaunt:</b> telefon raqam, ism-familiya, parol (faqat shifrlangan, qaytarib boʻlmaydigan koʻrinishda saqlanadi).</li>
<li><b>Oʻqish natijalari:</b> test javoblari va ballari, xato daftari, daraja xaritasi, Lugʻatim, oʻquv reja va seriya (ketma-ket kunlar).</li>
<li><b>Ovoz yozuvlari:</b> Speaking mashqlari va mocklaridagi javoblaringiz yozuvi.</li>
<li><b>Writing matnlari:</b> tekshiruvga yuborgan matnlaringiz. Max tarifida Writing matningizni ustoz (Xurshidbek Rasulov) oʻqiydi.</li>
<li><b>Profil rasmi:</b> oʻzingiz yuklagan rasm.</li>
<li><b>Fikrlar:</b> yuborgan fikringiz bosh sahifada ismingiz va familiyangizning birinchi harfi bilan koʻrsatilishi mumkin.</li>
<li><b>Uyga vazifa:</b> guruhingiz vazifasiga yuborgan javob va fayllaringiz.</li>
<li><b>Chat:</b> doʻstlaringizga yozgan xabarlaringiz. Ularni faqat ikkalangiz koʻrasiz. Shikoyat qilinsa, oʻsha chatdagi oxirgi xabarlar adminga koʻrinadi.</li>
<li><b>Birga Speaking (ovozli):</b> ovozingiz doʻstingizning qurilmasiga toʻgʻridan-toʻgʻri boradi, biz uni yozib olmaymiz va eshitmaymiz. Bunday ulanishda qurilmalaringiz bir-birining IP-manzilini koʻradi. Internetingiz toʻgʻridan-toʻgʻri ulanishga yoʻl qoʻymasa, javobingiz yozib olinib, doʻstingizga yuboriladi va u tinglab boʻlgach oʻchiriladi (tinglanmasa, koʻpi bilan 2 soatda). Aloqa yoʻlini topish uchun qurilmangiz Cloudflare va Google (STUN) serverlariga murojaat qiladi, ular IP-manzilingizni koʻradi, ovozni emas. Kim bilan gaplashganingiz, necha soniya gapirganingiz va qoʻyilgan baholar 30 kun saqlanadi.</li>
<li><b>Telegram:</b> botni ulasangiz, Telegram chat ID (xabar yuborish uchun); parolni tiklashda Telegram orqali yuborgan telefon raqamingiz (faqat akkaunt raqami bilan solishtirish uchun).</li>
<li><b>Toʻlov:</b> toʻlov cheki rasmi va summa (Premiumni tasdiqlash uchun). Karta maʼlumotlari Platformada saqlanmaydi.</li>
<li><b>Texnik:</b> qurilma uchun tasodifiy identifikator, ochilgan sahifalar va xatolar statistikasi (Platformani yaxshilash uchun).</li></ul>
<h2>2. Nima uchun ishlatiladi</h2><ul><li>Akkauntga kirish va progressni turli qurilmalarda saqlash.</li><li>Natijalar, feedback va oʻquv rejani koʻrsatish.</li><li>Telegram orqali feedback, eslatma va parolni tiklash kodini yuborish.</li><li>Premium toʻlovini tasdiqlash.</li></ul>
<h2>3. Kimga beriladi</h2><p>Maʼlumotlar sotilmaydi va reklama uchun berilmaydi. Platforma ishlashi uchun quyidagi xizmatlardan foydalaniladi: Supabase (maʼlumotlar bazasi va fayllar), oʻz serverimiz (sayt), Telegram (bot xabarlari), Google Gemini API (Writing va Speaking javoblarini avtomatik tahlil qilish: matn va ovoz yozuvi faqat feedback tayyorlash uchun yuboriladi). Shriftlar Google Fonts serveridan yuklanadi, bunda Google IP-manzilingizni koʻradi.</p>
<h2>4. Qancha saqlanadi</h2><ul><li>Ovoz yozuvlari: 30 kungacha, keyin avtomatik oʻchiriladi (ballar va izohlar qoladi).</li><li>Chat xabarlari: 90 kungacha, keyin avtomatik oʻchiriladi. Shikoyatga ilova qilingan nusxasi: koʻpi bilan 1 yil.</li><li>Akkaunt va natijalar: akkaunt mavjud ekan. Akkauntni oʻchirishni soʻrasangiz, 30 kun ichida oʻchiriladi.</li><li>Toʻlov cheklari: tasdiqlangandan keyin buxgalteriya uchun zarur muddat.</li></ul>
<h2>5. Himoya</h2><p>Maʼlumotlar bazasiga toʻgʻridan-toʻgʻri kirish yopiq; har bir soʻrov akkaunt kaliti bilan tekshiriladi. Parollar bcrypt bilan shifrlanadi. Parolni tiklash faqat Telegram orqali tasdiqlangan kod bilan amalga oshiriladi.</p>
<h2>6. Huquqlaringiz</h2><p>Oʻz maʼlumotlaringizni koʻrish, tuzatish yoki oʻchirishni soʻrash huquqiga egasiz. Buning uchun Telegramda <a href="https://t.me/xurshidvdv">@xurshidvdv</a> ga yozing yoki <a href="tel:+998908367977">+998 90 836 79 77</a> raqamiga qoʻngʻiroq qiling.</p>
<h2>7. Bolalar</h2><p>16 yoshgacha boʻlgan foydalanuvchilar Premiumni ota-onasi yoki vasiysi roziligi bilan oladi.</p>
<h2>8. Oʻzgarishlar</h2><p>Siyosat oʻzgarsa, yangi tahrir shu sahifada eʼlon qilinadi.</p>""", None, 'WebPage'))

urls = [page(*p) for p in pages]  # (url, date)
open(os.path.join(R, 'robots.txt'), 'w').write(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n")
sm = ''.join(f'  <url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n' for u, d in [(BASE, TODAY)] + urls)
open(os.path.join(R, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}</urlset>\n')
print('\n'.join(u for u, _ in urls))
