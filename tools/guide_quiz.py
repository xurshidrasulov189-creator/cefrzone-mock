"""3-question mini test on every guide page (used by tools/seo_pages.py). The questions are written for these pages only: never copy one from a test.
item = (question, [options], index of the right option, why in Uzbek). Reading gaps keep the Part 1 rule: the answer stands in the sentence before the gap.
Each entry: (short intro, items, link of the last button without the ?src= part, its text)."""

QUIZ = {
 'qollanma/multilevel-ball-jadvali.html': ('Ball jadvalini tushundingizmi?', [
   ('Dilshod Readingda 57 ball oldi. Bu qaysi daraja?', ['B1', 'B2', 'C1'], 1, '51 dan 64 gacha ball B2 hisoblanadi.'),
   ('B1 darajasi necha balldan boshlanadi?', ['38', '45', '51'], 0, 'B1 oraligʻi 38–50 ball. 51 balldan B2 boshlanadi.'),
   ('Readingda 35 tadan 29 ta toʻgʻri javob taxminan necha ball?', ['51', '58', '65'], 2, 'Taxminiy jadvalda 29 ta toʻgʻri javob 65 ballga, yaʼni C1 ga toʻgʻri keladi.'),
  ], '#level', 'Oʻz darajamni bilish'),
 'qollanma/reading-part-1-maslahatlar.html': ('Boʻshliqqa qaysi soʻz tushadi? Javobni oldingi gapdan qidiring.', [
   ('Mr Hill repairs old bicycles in his garage. He gives the ____ to children who cannot buy one.', ['garage', 'bicycles', 'children'], 1, 'Oldingi gapda u bicycles (velosipedlar)ni tuzatadi. Bolalarga ham oʻshalarni beradi.'),
   ('The museum opened a small café last month. Visitors say the ____ is the best place to rest after the tour.', ['café', 'museum', 'month'], 0, 'Ekskursiyadan keyin dam olinadigan joy oldingi gapdagi café.'),
   ('Every autumn the villagers pick apples together. Most of the ____ are made into juice.', ['villagers', 'autumn', 'apples'], 2, 'Sharbat apples (olmalar)dan qilinadi. «are» ham koʻplikdagi ot kerakligini koʻrsatadi.'),
  ], '#reading', 'Toʻliq Reading testini boshlash'),
 'qollanma/listening-maslahatlar.html': ('Part 1 dagidek: gapni oʻqing va eng mos javobni tanlang.', [
   ('“My sister is singing on stage for the first time tonight.”', ['She must be nervous! I hope it goes well.', 'Yes, the song was too long.', 'I sang it twice.'], 0, 'Konsert hali boʻlmagan, shuning uchun yaxshi tilak mos. Qolgan ikki javob oʻtgan zamonda.'),
   ('“How far is the stadium from here?”', ['By bus.', 'At six o’clock.', 'About two kilometres.'], 2, '«How far» masofani soʻraydi, transport yoki vaqtni emas.'),
   ('“The lift is out of order again.”', ['I ordered it yesterday.', 'Then we will have to use the stairs.', 'Yes, it is very fast.'], 1, '«out of order» ishlamayapti degani, buyurtma bilan bogʻliq emas. «order» soʻzi tuzoq.'),
  ], '#listening', 'Audio bilan testni boshlash'),
 'qollanma/writing-format.html': ('Rasmiymi yoki norasmiy? Uch savolda tekshiring.', [
   ('Rasmiy email (Task 1.2) uchun qaysi gap mos?', ['I want you to fix it!', 'I would be grateful if you could look into this matter.', 'Can u check it pls?'], 1, 'Rasmiy emailda iltimos muloyim va toʻliq yoziladi, qisqartma ishlatilmaydi.'),
   ('Doʻstingizga yozilgan email (Task 1.1) nima bilan boshlanadi?', ['Dear Sir or Madam,', 'To whom it may concern,', 'Hi Kamola,'], 2, 'Doʻstga norasmiy salomlashuv yoziladi: Hi yoki Hey va ismi.'),
   ('Part 2 da nechta soʻz yozish kerak?', ['180–200', '120–150', '50 ga yaqin'], 0, '180–200 soʻz Part 2 uchun. 120–150 Task 1.2, 50 ga yaqin esa Task 1.1 hajmi.'),
  ], '#wsample', 'Toʻliq feedback namunasini koʻrish'),
 'qollanma/speaking-format.html': ('Formatni bilasizmi?', [
   ('Part 2 va Part 3 da qancha gapirasiz?', ['30 soniya', '1 daqiqa', '2 daqiqa'], 2, 'Ikkala qismda ham javobga 2 daqiqa beriladi.'),
   ('“Do you like cooking?” savoliga qaysi javob kuchliroq?', ['Yes, because it helps me relax. For example, I bake bread on Sundays.', 'Yes, I do.', 'Cooking is cooking.'], 0, 'Toʻliq javob: javob + sabab + misol.'),
   ('Part 3 da nima qilinadi?', ['Ikki rasm solishtiriladi', 'Mavzu boʻyicha tarafdor va qarshi fikrlar aytiladi', 'Oʻzingiz haqingizda qisqa savollarga javob beriladi'], 1, 'Rasmlarni solishtirish Part 1.2 da, shaxsiy savollar Part 1.1 da boʻladi.'),
  ], '#pmock', 'Speaking mockni boshlash'),
 'qollanma/multilevel-speaking-savollari.html': ('Javobingizni kuchaytiradigan iboralar', [
   ('Fikringizga misol keltirish uchun qaysi ibora mos?', ['On the other hand', 'For instance', 'To sum up'], 1, '«For instance» misol keltiradi, «On the other hand» qarama-qarshi fikrni boshlaydi, «To sum up» xulosa qiladi.'),
   ('Qaysi gap toʻgʻri?', ['I am interested in photography.', 'I am interesting in photography.', 'I interested in photography.'], 0, 'Oʻz qiziqishingiz haqida «I am interested in…» deysiz. «interesting» narsaning oʻzini tasvirlaydi.'),
   ('Soʻzni eslay olmasangiz, nima qilish yaxshiroq?', ['Jim turish', 'Oʻzbekcha aytish', 'Uni boshqa soʻzlar bilan tushuntirish'], 2, 'Masalan, «a thing you use to open bottles». Shunda nutq toʻxtamaydi va maʼno yetib boradi.'),
  ], '#pmock', 'Speaking mockni boshlash'),
 'qollanma/reading-test-1-bepul.html': ('Testdan oldin qizib oling: True, False yoki No information?', [
   ('Text: “The library is open every day except Monday.” Statement: The library is closed on Mondays.', ['True', 'False', 'No information'], 0, '«except Monday» dushanbadan tashqari degani, demak dushanba kuni yopiq.'),
   ('Text: “Sara moved to Bristol in 2019 to study law.” Statement: Sara enjoys living in Bristol.', ['True', 'False', 'No information'], 2, 'Matnda uning Bristolga nega koʻchgani bor, lekin u yerda yashash yoqishi haqida hech narsa aytilmagan.'),
   ('Text: “Only a few of the tickets were sold.” Statement: Most of the tickets were sold.', ['True', 'False', 'No information'], 1, '«only a few» atigi bir nechta degani, «most» esa koʻpchiligi. Fikrlar bir-biriga zid.'),
  ], '#reading', 'Reading test 1 ni boshlash'),
 'qollanma/listening-test-1-bepul.html': ('Testdan oldin qizib oling: soʻzlovchi nima demoqchi?', [
   ('“We were going to meet at five, but let’s make it half past.” Uchrashuv soat nechada?', ['5:00 da', '5:30 da', '4:30 da'], 1, 'Soʻzlovchi vaqtni oʻzgartirdi. Birinchi eshitilgan vaqt koʻpincha tuzoq boʻladi.'),
   ('“The bank is opposite the school, next to the pharmacy.” Bankning yonida nima bor?', ['Maktab', 'Bozor', 'Dorixona'], 2, '«next to» yonida, «opposite» roʻparasida degani. Maktab bankning roʻparasida.'),
   ('“I thought the film would be boring, but I couldn’t stop watching.” Film unga yoqdimi?', ['Ha', 'Yoʻq', 'Aytilmagan'], 0, '«but» dan keyingi fikr muhim: u filmdan koʻzini uza olmagan.'),
  ], '#listening', 'Listening test 1 ni boshlash'),
 'qollanma/multilevel-mock-bepul.html': ('Mockka tayyormisiz?', [
   ('Mock paytida bitta savolda qolib ketdingiz. Nima qilasiz?', ['Topmaguncha oʻylayman', 'Belgilab, keyingisiga oʻtaman', 'Testni toʻxtataman'], 1, 'Testning umumiy vaqti cheklangan. Belgilab oʻting, oxirida unga qaytasiz.'),
   ('Vaqt tugayapti, 3 ta savol boʻsh. Nima qilish kerak?', ['Taxmin qilib belgilash', 'Boʻsh qoldirish', 'Oldingi javoblarni oʻchirish'], 0, 'Boʻsh savol ball keltirmaydi. Taxmin esa toʻgʻri chiqishi mumkin.'),
   ('Mockdan keyin eng foydali ish qaysi?', ['Darhol yana bitta mock ishlash', 'Faqat ballni koʻrish', 'Xatolar izohini oʻqib chiqish'], 2, 'Ball oʻzi oʻsmaydi. Har bir xatoning sababini bilsangiz, keyingi safar uni takrorlamaysiz.'),
  ], '#weekly', 'Hafta mockini ochish'),
}

CSS = """<style>.mq .mqq{margin:18px 0 0;font-weight:700}.mq .mqo{display:grid;gap:8px;margin:10px 0 0}.mq button{font:inherit;text-align:left;min-height:48px;padding:10px 14px;border:2px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);cursor:pointer}.mq button:disabled{cursor:default;opacity:1}.mq button.ok{border-color:#12a36b;font-weight:800}.mq button.no{border-color:#e5484d}.mq .mqw{margin:8px 0 0;padding:10px 14px;border-radius:12px;background:var(--soft);font-size:16px}.mq .mqr{margin:18px 0 0;padding-top:14px;border-top:1px solid var(--line)}.mq [hidden]{display:none}</style>"""
JS = """<script>/* mini test: works without the app and sends nothing */(function(){var b=document.getElementById('mini'),qs=b.querySelectorAll('.mqi'),n=0,ok=0;qs.forEach(function(q){var a=+q.dataset.a,B=q.querySelectorAll('button');B.forEach(function(x,i){x.onclick=function(){B.forEach(function(y,j){y.disabled=true;if(j===a){y.className='ok';y.textContent='✓ '+y.textContent}else if(j===i){y.className='no';y.textContent='✗ '+y.textContent}});if(i===a)ok++;n++;var w=q.querySelector('.mqw');w.textContent=(i===a?'Toʻgʻri! ':'Xato. ')+w.dataset.t;w.hidden=false;if(n===qs.length){var r=b.querySelector('.mqr');r.querySelector('b').textContent=qs.length+' tadan '+ok+' ta toʻgʻri.';r.hidden=false}}})})})()</script>"""


def render(path, esc, up='../'):
    """'' for a page without a mini test, else the block and its script"""
    if path not in QUIZ:
        return ''
    intro, items, link, label = QUIZ[path]
    body = ''.join(
        f'<div class="mqi" data-a="{a}"><p class="mqq">{i}. {esc(q)}</p><div class="mqo">'
        + ''.join(f'<button type="button">{esc(o)}</button>' for o in opts)
        + f'</div><p class="mqw" role="status" data-t="{esc(why)}" hidden></p></div>'
        for i, (q, opts, a, why) in enumerate(items, 1))
    return (f'{CSS}<section class="card mq" id="mini"><h2 style="margin:0">Oʻzingizni sinang: 3 savol</h2><p class="note" style="margin:4px 0 0">{esc(intro)}</p>{body}'
            f'<div class="mqr" role="status" hidden><b></b><p style="margin:4px 0 0">CEFRprepda har bir savol shunday izohlanadi.</p><a class="cta" href="{up}?src=mini_test{link}">{esc(label)}</a></div>'
            f'<noscript><p class="note">Javoblarni koʻrish uchun brauzerda JavaScript yoqilgan boʻlishi kerak.</p></noscript></section>{JS}')
