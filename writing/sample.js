/* One full Writing feedback, open to everyone, also to a guest (view `wsample`, 2026-12-25). Loaded on demand (index.html LZ).
   The essay was written by us for this page (it says so): never replace it with a student's text. It answers Part 2 of the free Writing Test 1
   and is drawn by the same code as real feedback (writing.js wrResultHTML), so the sample always looks like the real page.
   Nothing here goes to the server, the mistake book or "My writing". */
(function () {
  const TXT = `Nowadays community centres are less popular than before, because people have the internet and many places for entertainment. However, I think that community centres still important in modern cities.

Firstly, people in big cities often feels lonely. They live in tall buildings and do not know their neighbours. In a community centre they can meet new people and spend time together. For example, my grandmother goes to a chess club every Saturday and she has found there three new friends.

Secondly, community centres give cheap courses for children and adults. Private lessons are very expensive, so many families cannot pay for them. If there will be a centre near their home, their children can learn English or drawing for a small price.

On the other hand, some people say that we can find all informations on the internet. I am agree that the internet is useful, but it cannot replace real communication. Also, some centres are old, so the government should to repair them.

In conclusion, I believe that community centres are very important, because they help people to make friends and learn new things. Every district should have one, and young people should visit it more often.`;
  const FB = {
    level: 'B1',
    tips_uz: [
      'Yozib boʻlgach, har bir gapda feʼl borligini tekshiring: «centres still important» emas, «centres are still important».',
      'if dan keyin will ishlatmang: «If there is a centre…, children can…».',
      'Har bir sababdan keyin bitta aniq misol yozing. Siz birinchi sababda shunday qildingiz, ikkinchisida ham qoʻshing.',
    ],
    tasks: {
      t2: {
        level: 'B1', marks: { task: 3, organisation: 3, vocabulary: 3, grammar: 3 },
        summary_uz: 'Fikringiz aniq, ikkita sabab va qarama-qarshi fikr bor, hajmi ham yetarli. Ballni asosan oddiy grammatik xatolar va tez-tez takrorlangan sodda soʻzlar pasaytirdi.',
        missing_uz: 'Ikkinchi sababga (arzon kurslar) misol berilmagan. Bitta aniq misol javobni ishonchliroq qiladi.',
        register_uz: 'Uslub esse uchun mos: qisqartma va ogʻzaki iboralar yoʻq. Hajm 180–200 soʻz oraligʻida.',
        mistakes: [
          { wrong: 'community centres still important', correct: 'community centres are still important', why_uz: 'Gapda feʼl yoʻq. Sifat (important) oldidan am / is / are kerak.' },
          { wrong: 'people in big cities often feels', correct: 'people in big cities often feel', why_uz: 'people koʻplikda, shuning uchun feʼlga -s qoʻshilmaydi.' },
          { wrong: 'she has found there three new friends', correct: 'she has found three new friends there', why_uz: 'Joyni bildiruvchi soʻz (there) odatda toʻldiruvchidan keyin, gap oxirida keladi.' },
          { wrong: 'If there will be a centre', correct: 'If there is a centre', why_uz: 'Shart gapda if dan keyin kelasi zamon emas, Present Simple ishlatiladi.' },
          { wrong: 'all informations', correct: 'all the information', why_uz: 'information sanalmaydigan ot: -s olmaydi. Bu yerda all dan keyin the ham qoʻyiladi: all the information.' },
          { wrong: 'I am agree', correct: 'I agree', why_uz: 'agree feʼl, uning oldidan am kerak emas.' },
          { wrong: 'should to repair', correct: 'should repair', why_uz: 'should dan keyin feʼl to siz yoziladi.' },
        ],
        better: [
          { instead: 'give cheap courses', use: 'offer affordable courses' },
          { instead: 'very important', use: 'essential' },
          { instead: 'some people say that', use: 'some people argue that' },
          { instead: 'they help people to make friends', use: 'they bring people together' },
        ],
        improved: `Nowadays, community centres are less popular than before, because people have the internet and many other places for entertainment. However, I believe that they are still essential in modern cities.

Firstly, people in big cities often feel lonely. In a community centre, they can meet new people and spend time together. For example, my grandmother goes to a chess club every Saturday, and she has found three new friends there.

Secondly, community centres offer affordable courses for children and adults. Private lessons are expensive, so many families cannot pay for them. If there is a centre near their home, their children can learn English or drawing for a small price. For instance, my cousin learned to draw at our local centre before he entered an art college.

On the other hand, some people argue that we can find all the information we need on the internet. I agree that the internet is useful, but it cannot replace real communication. It is also true that some centres are old, so the government should repair them.

In conclusion, community centres are essential because they bring people together and give them a chance to learn. Every district should have one.`,
      },
    },
  };
  /* the text with every mistake marked and numbered like the list above it */
  const marked = () => { let h = esc(TXT); FB.tasks.t2.mistakes.forEach((m, i) => { h = h.replace(esc(m.wrong), `<mark class="wsm">${esc(m.wrong)}<sup>${i + 1}</sup></mark>`) }); return h };
  RV.wsample = async function () {
    if (window.wrClose) wrClose(); app.innerHTML = skel(3);
    try { await live(wrLoad()) } catch (e) { /* without the tests only the model answer and the word list are missing */ }
    const R = { t: 1, m: 'task', k: 't2', answers: { t2: TXT }, fb: FB }, t = WR.tests && wrTest(1), me = ME();
    if (!document.getElementById('wsSt')) { const s = document.createElement('style'); s.id = 'wsSt'; s.textContent = '.wsm{background:color-mix(in srgb,var(--red) 16%,transparent);color:inherit;border-radius:5px;padding:1px 3px}.wsm sup{color:var(--red);font-weight:800;font-size:11px;margin-left:2px;line-height:0}.wsq{margin:14px 0 0;padding:12px 16px;border-radius:var(--r-md,14px);background:var(--soft);font-size:16px;line-height:1.5}'; document.head.appendChild(s) }
    const cta = `<button class="pri big" data-go="wtest" data-id="1|task|t2">✍️ ${T('Write my own answer', 'Oʻzim ham yozib koʻraman')}</button>`;
    app.innerHTML = `<div style="max-width:980px;margin:0 auto"><button data-go="writing">← Writing</button>
      <h1 style="margin:14px 0 4px">${T('A full feedback sample', 'Toʻliq feedback namunasi')}</h1>
      <p class="note" style="margin:0;font-size:16px">${T('We wrote this essay ourselves as an example. The text you send is checked in the same form: marks, every mistake with a reason, stronger phrases and a better version.', 'Bu esseni misol uchun oʻzimiz yozdik. Siz yuborgan matn ham xuddi shu koʻrinishda tekshiriladi: ballar, har bir xato sababi bilan, kuchliroq iboralar va yaxshilangan variant.')}</p>
      <p class="wsq"><b>${T('Question', 'Savol')}:</b> Are community centres still important in modern cities?</p>
      ${wrResultHTML(R)}
      <div class="row" style="margin-top:16px">${cta}<button class="big" data-go="writing">${T('All Writing tests', 'Hamma Writing testlari')}</button></div>
      ${me ? '' : `<p class="note" style="margin:10px 0 0">${T(`Sign up first: ${wrFreeN()} checks are free.`, `Avval roʻyxatdan oʻtasiz: ${wrFreeN()} ta tekshiruv bepul.`)}</p>`}</div>`;
    const el = app.querySelector('[data-wvt="t2"]'); el.innerHTML = marked();
    app.querySelectorAll('[data-wv] button').forEach(b => b.onclick = () => {
      app.querySelectorAll('[data-wv] button').forEach(y => y.classList.toggle('on', y === b));
      if (b.dataset.v === 'mine') el.innerHTML = marked(); else el.textContent = b.dataset.v === 'imp' ? FB.tasks.t2.improved : t.m.t2;
    });
    anim(); if (window.prepEv) try { prepEv('wsample') } catch (e) { }
  };
})();
