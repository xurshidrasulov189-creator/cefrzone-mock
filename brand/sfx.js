/* CEFRprep sound + vibration on answers (2026-12-13, Islamov: "hamma bajar").
   - correct answer: short two-note chime + light tap; wrong: soft low tone + double buzz;
     finished test / result: rising three-note chime; level up: four notes.
   - Sounds are made with Web Audio (no files to download). Telegram: its own haptics.
   - Only for ONE answer at a time (a review that marks 35 numbers at once stays quiet).
   - Silent while any audio/video plays (Listening). Switch in the Men sheet ("Ovoz va titrash"), stored mls_sfx. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const T2 = (en, uz) => (typeof window.T === 'function' ? window.T(en, uz) : uz);
  const on = () => { try { return localStorage.getItem('mls_sfx') !== '0' } catch (e) { return true } };
  const busy = () => [...document.querySelectorAll('audio,video')].some(m => !m.paused && !m.ended);
  let ac = null;
  const ctx = () => { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C() } if (ac.state === 'suspended') Promise.resolve(ac.resume()).catch(() => { }); /* iPhone refuses during a phone call: no sound, no error */ return ac };
  function tone(f, t0, d, type, vol) {
    const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t0;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, s);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol || .12, s + .012); g.gain.exponentialRampToValueAtTime(.0008, s + d);
    o.connect(g); g.connect(a.destination); o.start(s); o.stop(s + d + .02);
  }
  const tg = () => window.Telegram && Telegram.WebApp && Telegram.WebApp.HapticFeedback;
  function buzz(kind) {
    try { const h = tg(); if (h) { kind === 'bad' ? h.notificationOccurred('error') : kind === 'good' ? h.impactOccurred('light') : h.notificationOccurred('success'); return } } catch (e) { }
    if (navigator.vibrate) navigator.vibrate(kind === 'bad' ? [28, 50, 28] : kind === 'good' ? 14 : [12, 40, 12, 40, 30]);
  }
  function play(kind) {
    if (!on() || busy()) return;
    if (kind === 'good') { tone(880, 0, .16, 'sine', .11); tone(1318.5, .08, .22, 'sine', .1) }
    else if (kind === 'bad') { tone(220, 0, .22, 'triangle', .12); tone(185, .09, .25, 'triangle', .1) }
    else if (kind === 'done') { tone(659.3, 0, .18); tone(830.6, .1, .18); tone(987.8, .2, .32, 'sine', .11) }
    else if (kind === 'level') { [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, i * .11, i === 3 ? .45 : .2, 'sine', .11)) }
    buzz(kind);
  }
  window.prepSfx = play;

  /* answers: classes that motion.js also reacts to */
  const OKC = ['ok', 'good'], BADC = ['bad'];
  const ANS = '.qopts button, .ropt, .rg, .rsel, .mcq button, .gopt, .gx, [data-q], .lqrow, .xq button, .tf button';
  let lastRes = null;
  new MutationObserver(ms => {
    let g = 0, b = 0;
    for (const m of ms) {
      if (m.type !== 'attributes') continue; const e = m.target, old = m.oldValue || '';
      if (!e.classList || !e.matches || !e.matches(ANS) || e.closest('.rx')) continue;
      if (OKC.some(c => e.classList.contains(c) && !old.split(' ').includes(c))) g++;
      if (BADC.some(c => e.classList.contains(c) && !old.split(' ').includes(c))) b++;
    }
    if (g + b) play(b > g ? 'bad' : 'good');
    const r = document.querySelector('#app .rres, #app .lres, #app .wres'); if (r && r !== lastRes) { lastRes = r; play('done') }
    if (!r) lastRes = null;
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true, childList: true });
  /* level-up badge from motion.js */
  const lv = window.prepLevelUp; if (typeof lv === 'function') window.prepLevelUp = function () { play('level'); return lv.apply(this, arguments) };

  /* switch in the Men sheet, under the theme item */
  function addSwitch() {
    const th = document.querySelector('#psheet #shTheme'); if (!th || document.getElementById('shSfx')) return;
    const v = on();
    th.insertAdjacentHTML('afterend', `<button class="shi" id="shSfx" type="button" style="--c:#7c5cff"><span class="dic">${window.LI ? LI(v ? 'volume-2' : 'volume-x') : ''}</span><span><b>${T2('Sound and vibration', 'Ovoz va titrash')}</b><small>${v ? T2('On · tap to turn off', 'Yoqilgan · oʻchirish uchun bosing') : T2('Off · tap to turn on', 'Oʻchirilgan · yoqish uchun bosing')}</small></span></button>`);
    document.getElementById('shSfx').onclick = e => { e.stopPropagation(); try { localStorage.setItem('mls_sfx', on() ? '0' : '1') } catch (x) { } const b = document.getElementById('shSfx'); b.remove(); addSwitch(); if (on()) play('good') };
  }
  new MutationObserver(addSwitch).observe(document.body, { childList: true, subtree: true });
})();
