#!/usr/bin/env python3
"""Static pages Google can read (the app itself lives behind #hash routes):
   qollanma/*.html (exam guides), oferta.html, maxfiylik.html, robots.txt, sitemap.xml.
   Numbers come from brand/counts.js (tools/counts.py). When the domain changes, edit BASE and run again:
   python3 tools/counts.py && python3 tools/seo_pages.py"""
import json, os, re, html, datetime
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://xurshidrasulov189-creator.github.io/cefrzone-mock/'
TODAY = datetime.date.today().isoformat()
C = json.loads(re.search(r'window\.COUNTS = (\{.*?\});', open(os.path.join(R, 'brand/counts.js')).read()).group(1))
E = html.escape

CSS = """*{box-sizing:border-box}body{margin:0;font:17px/1.65 'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f2a4a;background:#f6f8fb}
a{color:#1b6fd6}header{background:#0f2a4a;color:#fff;padding:14px max(4vw,16px)}header .in,main,footer .in{max-width:860px;margin:0 auto}
header a{color:#fff;text-decoration:none;font-weight:800;font-size:20px;display:inline-flex;gap:10px;align-items:center}header a img{width:30px;height:30px}
header nav{float:right;margin-top:4px}header nav a{font-size:15px;font-weight:600;margin-left:16px;color:#cfe0f2}
main{padding:26px 16px 40px}h1{font-size:clamp(28px,5vw,38px);line-height:1.2;margin:6px 0 12px}h2{margin:30px 0 10px;font-size:24px}h3{margin:20px 0 6px}
.lead{font-size:19px;color:#3a5470}.card{background:#fff;border:1px solid #e3e9f1;border-radius:16px;padding:18px 20px;margin:16px 0}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;font-size:16px}@media(max-width:600px){table{font-size:14px}th,td{padding:6px 5px;overflow-wrap:break-word}table{display:block;overflow-x:auto}}th,td{border:1px solid #e3e9f1;padding:8px 10px;text-align:left}th{background:#eef3f9}
.cta{display:inline-block;background:#3ddc97;color:#0f2a4a;font-weight:800;padding:13px 22px;border-radius:999px;text-decoration:none;margin:8px 8px 0 0}.cta.s{background:#fff;border:2px solid #0f2a4a}
.note{color:#5b6b80;font-size:15px}.lvl{font-weight:800}.toc a{display:block;padding:10px 0;border-bottom:1px solid #e3e9f1;text-decoration:none;font-weight:700}.toc span{display:block;font-weight:400;color:#5b6b80;font-size:15px}
footer{border-top:1px solid #e3e9f1;background:#fff;padding:20px 16px;font-size:14px;color:#5b6b80}footer a{margin-right:14px}
@media(max-width:600px){header nav{display:none}}"""

def page(path, title, desc, body, faq=None, kind='Article'):
    depth = path.count('/')
    up = '../' * depth
    q = '?src=qollanma' if path.startswith('qollanma/') else ''  # guide pages tag their app links for the admin funnel
    url = BASE + path.replace('index.html', '')
    ld = [{"@context": "https://schema.org", "@type": kind, "headline": title, "description": desc, "inLanguage": "uz",
           "url": url, "dateModified": TODAY, "publisher": {"@type": "Organization", "name": "CEFRprep", "url": BASE}}]
    if faq:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
        body += '<h2>Koʻp soʻraladigan savollar</h2>' + ''.join(f'<div class="card"><h3 style="margin-top:0">{E(q)}</h3><p style="margin:0">{E(a)}</p></div>' for q, a in faq)
    doc = f"""<!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)} | CEFRprep</title><meta name="description" content="{E(desc)}"><link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}brand/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}brand/favicon-32.png"><style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False)}</script></head><body>
<header><div class="in"><a href="{up}{q}"><img src="{up}brand/icon-192.png" alt="">CEFRprep</a><nav><a href="{up}qollanma/">Qoʻllanma</a><a href="{up}{q}#level">Daraja testi</a><a href="{up}{q}#premium">Premium</a></nav></div></header>
<main>{body}</main>
<footer><div class="in"><a href="{up}{q}">CEFRprep platformasi</a><a href="{up}qollanma/">Qoʻllanma</a><a href="{up}oferta.html">Ommaviy oferta</a><a href="{up}maxfiylik.html">Maxfiylik siyosati</a><a href="https://t.me/cefrpre_p">Telegram</a><p style="margin:10px 0 0">© {TODAY[:4]} CEFRprep · by Xurshidbek Rasulov</p></div></footer>
</body></html>
"""
    p = os.path.join(R, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w').write(doc)
    return url

CTA = lambda up='../', q='?src=qollanma': f'<p><a class="cta" href="{up}{q}#level">Bepul daraja testini boshlash</a><a class="cta s" href="{up}{q}">CEFRprep ni ochish</a></p>'

# ---------- score table (same approximate bands as the app: brand/extra.js conv75) ----------
PTS = [(0, 0), (10, 38), (18, 51), (28, 65), (35, 75)]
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
<p>Reading va Listening da 35 tadan savol bor. Rasmiy jadval eʼlon qilinmaydi (ball Rasch modeli bilan hisoblanadi), shuning uchun quyidagi jadval <b>taxminiy</b>: koʻp ishlatiladigan chegaralar 10 ta toʻgʻri ≈ 38 (B1), 18 ≈ 51 (B2), 28 ≈ 65 (C1), 35 = 75.</p>
<table><tr><th>Toʻgʻri javoblar (35 tadan)</th><th>Taxminiy ball</th><th>Daraja</th></tr>{rows}</table>
<div class="card"><b>Oʻz balingizni hisoblang.</b> CEFRprep dagi «Mening balim» sahifasida kalkulyator bor: toʻgʻri javoblar sonini yozasiz va 0–75 balni koʻrasiz. 20 daqiqalik daraja testi esa har bir part sizga necha ball yoʻqotayotganini koʻrsatadi.
{CTA()}</div>""",
  [('B2 uchun Reading da nechta toʻgʻri javob kerak?', 'Taxminan 18 ta (35 tadan). Bu 51 ballga toʻgʻri keladi. Aniq chegara har imtihonda biroz farq qilishi mumkin.'),
   ('C1 uchun necha ball kerak?', '65 va undan yuqori ball C1 hisoblanadi. Reading yoki Listening da bu taxminan 28 ta toʻgʻri javob.'),
   ('Jadval rasmiymi?', 'Yoʻq. Rasmiy hisoblash jadvali eʼlon qilinmaydi, bu jadval koʻp ishlatiladigan taxminiy chegaralar asosida tuzilgan.')]))

pages.append(('qollanma/reading-part-1-maslahatlar.html', 'Multilevel Reading Part 1: boʻshliqni toʻldirish boʻyicha maslahatlar',
  'Multilevel Reading tuzilishi (5 part, 35 savol, 60 daqiqa) va Part 1 gap filling uchun amaliy maslahatlar: soʻzni matndan qanday topish, grammatika belgilari, keng tarqalgan xatolar.',
  f"""<h1>Reading Part 1: boʻshliqni toʻldirish boʻyicha maslahatlar</h1>
<p class="lead">Part 1 Reading ning eng oson qismi, lekin koʻp oʻquvchi shu yerda arzon ball yoʻqotadi. Quyida bu partni qanday ishlash kerakligi.</p>
<h2>Reading tuzilishi</h2>
<table><tr><th>Part</th><th>Savollar</th><th>Topshiriq</th><th>Daraja</th></tr>
<tr><td>1</td><td>1–6</td><td>Boʻshliqni toʻldirish: matndan bitta soʻz</td><td>A2–B1</td></tr>
<tr><td>2</td><td>7–14</td><td>Moslashtirish: odamlar va eʼlonlar</td><td>B1</td></tr>
<tr><td>3</td><td>15–20</td><td>Har bir paragrafga sarlavha tanlash</td><td>B2</td></tr>
<tr><td>4</td><td>21–29</td><td>Test + True / False / Not given</td><td>B2–C1</td></tr>
<tr><td>5</td><td>30–35</td><td>Xulosani toʻldirish + test</td><td>C1</td></tr></table>
<p>Jami 35 savol, taxminan 60 daqiqa. Part 1 ga 6–8 daqiqadan koʻp vaqt sarflamang.</p>
<h2>Part 1 da nima soʻraladi</h2>
<p>Qisqa matnda 6 ta boʻshliq bor. Har biriga <b>bitta soʻz</b> yoziladi. Kerakli soʻz matnning boshqa joyida uchraydi: odatda boʻshliqdan oldingi yoki keyingi gaplarda shu mavzu haqida gap boradi.</p>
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
<div class="card"><b>Mashq qiling.</b> CEFRprep da {C['reading']} ta Reading testi bor; har bir xato oʻzbekcha izoh bilan «Xato daftari» ga tushadi va 1, 3, 7 kundan keyin qayta soʻraladi. Birinchi 3 ta test bepul.
{CTA()}</div>""",
  [('Part 1 da nechta savol bor?', '6 ta savol (1–6). Har biriga matndan bitta soʻz yoziladi.'),
   ('Javobni katta harf bilan yozish kerakmi?', 'Odatda harf kattaligi ahamiyatsiz, lekin imlo toʻgʻri boʻlishi shart.'),
   ('Part 1 ga qancha vaqt ajratish kerak?', '6–8 daqiqa. Qolgan vaqt qiyinroq Part 3–5 uchun kerak.')]))

pages.append(('qollanma/listening-maslahatlar.html', 'Multilevel Listening: 6 part va har biri uchun maslahatlar',
  'Multilevel Listening tuzilishi: 6 part, 35 savol. Qisqa javoblar, eslatma toʻldirish, soʻzlovchilarni moslash, xarita, suhbatlar va maʼruza uchun amaliy maslahatlar.',
  f"""<h1>Multilevel Listening: 6 part va maslahatlar</h1>
<p class="lead">Listening da 35 ta savol bor. Har bir partning oʻz usuli bor: qayerga eʼtibor berishni bilsangiz, audio tezroq «ochiladi».</p>
<table><tr><th>Part</th><th>Topshiriq</th><th>Daraja</th><th>Asosiy maslahat</th></tr>
<tr><td>1</td><td>Qisqa javoblar: eng mos javobni tanlang</td><td>A2–B1</td><td>Gap ohangiga va kim gapirayotganiga quloq soling.</td></tr>
<tr><td>2</td><td>Eslatmani toʻldirish: soʻz yoki son</td><td>B1</td><td>Raqamlar, sanalar va imloni oldindan kuting.</td></tr>
<tr><td>3</td><td>Soʻzlovchilarni moslash (4 kishi, 6 variant)</td><td>B1–B2</td><td>Variantlardagi kalit soʻzlarning sinonimlarini oʻylab qoʻying.</td></tr>
<tr><td>4</td><td>Xaritani belgilash</td><td>B2</td><td>Boshlangʻich nuqtani toping va <i>opposite, next to, behind</i> kabi soʻzlarni kuzating.</td></tr>
<tr><td>5</td><td>Uchta suhbat: A, B yoki C</td><td>B2–C1</td><td>Birinchi eshitgan variant koʻpincha tuzoq: soʻzlovchi fikrini oʻzgartiradi.</td></tr>
<tr><td>6</td><td>Maʼruza: gapni toʻldirish</td><td>C1</td><td>Boʻshliqdan oldingi soʻzni eshitganingizda diqqatni oshiring; bitta soʻz yozing.</td></tr></table>
<h2>Umumiy maslahatlar</h2>
<ol><li>Audio boshlanishidan oldin savollarni oʻqing va kalit soʻzlarni belgilang.</li><li>Bitta savolda qolib ketmang: oʻtkazib yuborsangiz, keyingisiga oʻting.</li><li>Imlo va koʻplik shakli ham baholanadi.</li><li>Har kuni 15–20 daqiqa quloqchin bilan tinglang: podkast, yangiliklar, maʼruzalar.</li></ol>
<div class="card"><b>Mashq qiling.</b> CEFRprep da {C['listening']} ta Listening testi, transkript va har bir javobga oʻzbekcha izoh bor. Har bir soʻzni bosib tarjimasini koʻrish mumkin.
{CTA()}</div>""",
  [('Listening da nechta savol bor?', '35 ta savol, 6 ta partda.'),
   ('Listening ga qanday tayyorlanish kerak?', 'Har kuni 15–20 daqiqa haqiqiy formatdagi testlarni ishlang va xatolaringizni transkript bilan tekshiring.')]))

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
<div class="card"><b>Yozganingizni tekshirtiring.</b> CEFRprep da {C['writing']} ta Writing testi, shablonlar va mashqlar bor; yozganingizga xatolar va kuchliroq iboralar bilan feedback olasiz (bepul tarifda 3 ta tekshiruv).
{CTA()}</div>""",
  [('Writing ga qancha vaqt beriladi?', 'Jami taxminan 60 daqiqa: Task 1.1 ga 10, Task 1.2 ga 20, Part 2 ga 30 daqiqa ajratish tavsiya etiladi.'),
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
<div class="card"><b>Haqiqiy formatda mashq qiling.</b> CEFRprep da {C['speakingMocks']} ta Speaking mock va {C['speakingTopics']} ta mashq mavzusi bor: namuna javoblar, iboralar va javobingizga feedback.
{CTA()}</div>""",
  [('Speaking qancha davom etadi?', 'Taxminan 15 daqiqa, 4 qismda (Part 1.1, 1.2, 2 va 3).'),
   ('Part 3 da nima qilish kerak?', 'Berilgan mavzu boʻyicha tarafdor va qarshi fikrlarni keltirib, oʻz pozitsiyangizni asoslaysiz.')]))

toc = ''.join(f'<a href="{os.path.basename(p)}">{E(t)}<span>{E(d)}</span></a>' for p, t, d, *_ in pages)
pages.insert(0, ('qollanma/index.html', 'Multilevel (CEFR) imtihoniga tayyorgarlik qoʻllanmasi',
  'Multilevel imtihoni boʻyicha bepul qoʻllanma: ball jadvali, Reading, Listening, Writing va Speaking formati hamda maslahatlar.',
  f"""<h1>Multilevel (CEFR) imtihoniga tayyorgarlik qoʻllanmasi</h1>
<p class="lead">Imtihon formati, ball jadvali va har bir koʻnikma boʻyicha amaliy maslahatlar. Bepul, oʻzbek tilida.</p>
<div class="card toc">{toc}</div>
<div class="card"><b>CEFRprep da:</b> {C['reading']} ta Reading, {C['listening']} ta Listening, {C['writing']} ta Writing testi, {C['speakingMocks']} ta Speaking mock, {C['grammar']} ta grammatika darsi va {C['articles']} ta maqola.
{CTA()}</div>""", None, 'CollectionPage'))

# ---------- legal pages ----------
LEGAL_UPD = '2026-12-11'
pages.append(('oferta.html', 'Ommaviy oferta (CEFRprep Premium)', 'CEFRprep platformasining Premium obunasi boʻyicha ommaviy oferta shartlari.', f"""<h1>Ommaviy oferta</h1>
<p class="note">Oxirgi yangilanish: {LEGAL_UPD}</p>
<p>Ushbu hujjat CEFRprep onlayn platformasi (keyingi oʻrinlarda «Platforma») egasi <b>Xurshidbek Rasulov</b> (keyingi oʻrinlarda «Ijrochi») tomonidan har qanday shaxsga (keyingi oʻrinlarda «Foydalanuvchi») Premium xizmatini taklif qiluvchi ommaviy ofertadir. Toʻlovni amalga oshirish ushbu shartlarga toʻliq rozilik (aksept) hisoblanadi.</p>
<h2>1. Xizmat</h2><p>1.1. Platforma Multilevel (CEFR) imtihoniga tayyorlanish uchun testlar, mashqlar, oʻquv materiallari va avtomatik feedback beradi.</p><p>1.2. Platformaning bir qismi bepul. Premium obuna tanlangan muddatga barcha testlar, toʻliq mocklar, shaxsiy oʻquv reja va boshqa Premium imkoniyatlarni ochadi. Premium imkoniyatlar roʻyxati Platformaning «Premium» sahifasida koʻrsatiladi.</p>
<h2>2. Narx va toʻlov</h2><p>2.1. Tariflar va narxlar «Premium» sahifasida soʻmda koʻrsatiladi. Toʻlov paytida koʻrsatilgan narx amal qiladi.</p><p>2.2. Toʻlov «Premium» sahifasida koʻrsatilgan usulda amalga oshiriladi. Toʻlov tasdiqlangach, Premium Foydalanuvchi akkauntida ochiladi; qoʻlda tasdiqlashda bu odatda 24 soat ichida boʻladi.</p><p>2.3. Premium muddati ochilgan kundan boshlab hisoblanadi. Muddat uzaytirilsa, yangi kunlar joriy muddat oxiriga qoʻshiladi.</p>
<h2>3. Pulni qaytarish</h2><p>3.1. Toʻlov qilingan, lekin Premium 3 kun ichida ochilmagan boʻlsa, Foydalanuvchi pulni toʻliq qaytarib olishi mumkin.</p><p>3.2. Platformadagi texnik nosozlik tufayli Premium imkoniyatlaridan 3 kundan ortiq foydalanib boʻlmagan boʻlsa, Ijrochi shu kunlarni bepul qoʻshib beradi yoki foydalanilmagan qism uchun pulni qaytaradi.</p><p>3.3. Boshqa hollarda, Premium ochilgandan soʻng toʻlov qaytarilmaydi.</p>
<h2>4. Tomonlarning majburiyatlari</h2><p>4.1. Ijrochi Platformaning ishlashini taʼminlashga harakat qiladi; profilaktik ishlar paytida qisqa uzilishlar boʻlishi mumkin.</p><p>4.2. Foydalanuvchi akkaunt parolini boshqalarga bermaydi, materiallarni koʻchirib tarqatmaydi va Platformadan faqat shaxsiy tayyorgarlik uchun foydalanadi. Akkauntni boshqalar bilan boʻlishish aniqlansa, Premium toʻxtatilishi mumkin.</p><p>4.3. Platformadagi ball va darajalar taxminiy; rasmiy imtihon natijasini kafolatlamaydi.</p>
<h2>5. Shaxsiy maʼlumotlar</h2><p>Foydalanuvchi maʼlumotlari <a href="maxfiylik.html">Maxfiylik siyosati</a> asosida ishlanadi.</p>
<h2>6. Boshqa shartlar</h2><p>6.1. Ijrochi ushbu shartlarni oʻzgartirishi mumkin; yangi tahrir shu sahifada eʼlon qilingan kundan kuchga kiradi va oldin toʻlangan muddatga taʼsir qilmaydi.</p><p>6.2. Nizolar muzokara yoʻli bilan, kelishilmasa Oʻzbekiston Respublikasi qonunchiligiga muvofiq hal qilinadi.</p>
<h2>7. Ijrochi</h2><p>Xurshidbek Rasulov, CEFRprep platformasi egasi.<br>Aloqa: Telegram <a href="https://t.me/cefrpre_p">@cefrpre_p</a><br>Sayt: <a href="{BASE}">{BASE}</a></p>""", None, 'WebPage'))

pages.append(('maxfiylik.html', 'Maxfiylik siyosati', 'CEFRprep qanday maʼlumotlarni yigʻadi, ularni nima uchun ishlatadi va qanday himoyalaydi.', f"""<h1>Maxfiylik siyosati</h1>
<p class="note">Oxirgi yangilanish: {LEGAL_UPD}</p>
<p>CEFRprep (Xurshidbek Rasulov) Foydalanuvchilarning shaxsiy maʼlumotlarini faqat Platforma ishlashi uchun zarur hajmda yigʻadi va ishlaydi.</p>
<h2>1. Qanday maʼlumotlar yigʻiladi</h2><ul>
<li><b>Akkaunt:</b> telefon raqam, ism-familiya, parol (faqat shifrlangan, qaytarib boʻlmaydigan koʻrinishda saqlanadi).</li>
<li><b>Oʻqish natijalari:</b> test javoblari va ballari, xato daftari, daraja xaritasi, Lugʻatim, oʻquv reja va streak.</li>
<li><b>Ovoz yozuvlari:</b> Speaking mashqlari va mocklaridagi javoblaringiz yozuvi.</li>
<li><b>Writing matnlari:</b> tekshiruvga yuborgan matnlaringiz.</li>
<li><b>Telegram:</b> botni ulasangiz, Telegram chat ID (xabar yuborish uchun); parolni tiklashda Telegram orqali yuborgan telefon raqamingiz (faqat akkaunt raqami bilan solishtirish uchun).</li>
<li><b>Toʻlov:</b> toʻlov cheki rasmi va summa (Premium ni tasdiqlash uchun). Karta maʼlumotlari Platformada saqlanmaydi.</li>
<li><b>Texnik:</b> qurilma uchun tasodifiy identifikator, ochilgan sahifalar va xatolar statistikasi (Platformani yaxshilash uchun).</li></ul>
<h2>2. Nima uchun ishlatiladi</h2><ul><li>Akkauntga kirish va progressni turli qurilmalarda saqlash.</li><li>Natijalar, feedback va oʻquv rejani koʻrsatish.</li><li>Telegram orqali feedback, eslatma va parolni tiklash kodini yuborish.</li><li>Premium toʻlovini tasdiqlash.</li></ul>
<h2>3. Kimga beriladi</h2><p>Maʼlumotlar sotilmaydi va reklama uchun berilmaydi. Platforma ishlashi uchun quyidagi xizmatlardan foydalaniladi: Supabase (maʼlumotlar bazasi va fayllar), GitHub Pages (sayt), Telegram (bot xabarlari), Google Gemini API (Writing va Speaking javoblarini avtomatik tahlil qilish: matn va ovoz yozuvi faqat feedback tayyorlash uchun yuboriladi).</p>
<h2>4. Qancha saqlanadi</h2><ul><li>Ovoz yozuvlari: 30 kungacha, keyin avtomatik oʻchiriladi (ballar va izohlar qoladi).</li><li>Akkaunt va natijalar: akkaunt mavjud ekan. Akkauntni oʻchirishni soʻrasangiz, 30 kun ichida oʻchiriladi.</li><li>Toʻlov cheklari: tasdiqlangandan keyin buxgalteriya uchun zarur muddat.</li></ul>
<h2>5. Himoya</h2><p>Maʼlumotlar bazasiga toʻgʻridan-toʻgʻri kirish yopiq; har bir soʻrov akkaunt kaliti bilan tekshiriladi. Parollar bcrypt bilan shifrlanadi. Parolni tiklash faqat Telegram orqali tasdiqlangan kod bilan amalga oshiriladi.</p>
<h2>6. Huquqlaringiz</h2><p>Oʻz maʼlumotlaringizni koʻrish, tuzatish yoki oʻchirishni soʻrash huquqiga egasiz. Buning uchun Telegram orqali yozing: <a href="https://t.me/cefrpre_p">@cefrpre_p</a>.</p>
<h2>7. Bolalar</h2><p>16 yoshgacha boʻlgan foydalanuvchilar Premium ni ota-onasi yoki vasiysi roziligi bilan oladi.</p>
<h2>8. Oʻzgarishlar</h2><p>Siyosat oʻzgarsa, yangi tahrir shu sahifada eʼlon qilinadi.</p>""", None, 'WebPage'))

urls = [page(*p) for p in pages]
open(os.path.join(R, 'robots.txt'), 'w').write(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n")
sm = ''.join(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod></url>\n' for u in [BASE] + urls)
open(os.path.join(R, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}</urlset>\n')
print('\n'.join(urls))
