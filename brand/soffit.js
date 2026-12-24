/* CEFRprep: "Soffit" animated WebGL2 gradient behind the landing hero.
   Source: GetLayers AI free layer "Soffit" (getlayers.ai/layer/soffit), commercial use allowed by its terms.
   Plain WebGL2, one triangle, one fragment shader. On the landing hero (section.ph) and the logged-in dashboard hero (.pdh).
   Off: prefers-reduced-motion (one still frame), html.mlite / no WebGL2 (CSS hero stays), pauses when off-screen or tab hidden. */
(function () {
  if (window.SITE && window.SITE !== 'prep') return;
  const CONFIG = {bgColor:'#062334',colorA:'#2b7be8',colorB:'#2bc8e8',colorC:'#4fe0d8',colorD:'#7fe8a0',
    ambient:.24,amount:.2,bounce:.38,bounceCurve:4.25,breathe:.29,contrast:2.45,cursor:1,curve:3.32,direct:.97,dither:.58,flow:.475,glow:.38,grain:0,grainAnim:0,
    horizon:.36,lacunarity:1.99,lift:.11,maxDpr:1,midpoint:.57,moteScale:7,motes:.074,parallax:.0137,rock:.12,roughness:.29,scale:1,sink:.24,speed:.33,
    spillCentre:.3,spillFloor:.26,spillWidth:2.18,spread:.41,steer:-.13,sweep:.5,tilt:1.87,vignette:.21,warp:2.58,warpScale:.78};
  const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2  iResolution;
uniform float iTime;
uniform vec2  iMouse;
uniform float uScale;
uniform vec3  uBg, uColorA, uColorB, uColorC, uColorD;
uniform float uSpeed, uTilt, uRock, uHorizon, uBreathe, uSpread, uCurve, uDirect;
uniform float uBounce, uBounceCurve;
uniform float uSpillCentre, uSpillWidth, uSpillFloor;
uniform float uAmount, uWarp, uWarpScale, uFlow, uRoughness, uLacunarity, uMotes, uMoteScale;
uniform float uAmbient, uContrast, uMidpoint, uSink, uGlow;
uniform float uGrain, uDither, uVignette;
uniform float uSteer, uLift, uSweep, uParallax;
#define OCTAVES 4
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float snoise(vec2 p) {
  const float K1 = 0.366025404, K2 = 0.211324865;
  vec2 i = floor(p + (p.x + p.y) * K1);
  vec2 a = p - i + (i.x + i.y) * K2;
  float m = step(a.y, a.x);
  vec2 o = vec2(m, 1.0 - m);
  vec2 b = a - o + K2;
  vec2 c = a - 1.0 + 2.0 * K2;
  vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
  vec3 n = h * h * h * h * vec3(dot(a, hash2(i)), dot(b, hash2(i + o)), dot(c, hash2(i + 1.0)));
  return dot(n, vec3(70.0));
}
float fbm(vec2 p) {
  float v = 0.0, amp = 0.5;
  for (int i = 0; i < OCTAVES; i++) { v += amp * snoise(p); p *= uLacunarity; amp *= uRoughness; }
  return v;
}
vec3 ramp4(float t) {
  vec3 c = mix(uColorA, uColorB, smoothstep(0.00, 0.36, t));
  c = mix(c, uColorC, smoothstep(0.32, 0.70, t));
  c = mix(c, uColorD, smoothstep(0.66, 1.00, t));
  return c;
}
float triDither(vec2 fc) {
  float a = fract(sin(dot(fc, vec2(12.9898, 78.233))) * 43758.5453);
  float b = fract(sin(dot(fc + 17.0, vec2(12.9898, 78.233))) * 43758.5453);
  return (a + b - 1.0) / 255.0;
}
uniform float uGrainAnim;
float houseGrain(vec2 fc) {
  uvec2 q = uvec2(fc) * uvec2(1597334677u, 3812015801u) + uint(floor(iTime * 24.0 * uGrainAnim)) * 2654435769u;
  uint n = q.x ^ q.y; n = n * 1664525u + 1013904223u; n ^= n >> 16u; n *= 2246822519u; n ^= n >> 13u;
  float a = float(n & 0xffffu) / 65535.0;
  n *= 3266489917u; n ^= n >> 16u;
  float b = float(n & 0xffffu) / 65535.0;
  return a + b - 1.0;
}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution) / iResolution.y;
  uv *= uScale;
  vec2 iM = iMouse * uScale;
  float t = iTime * uSpeed;
  vec2 p = uv - iM * uParallax;
  float tilt = uTilt + sin(t * 0.13) * uRock + iM.x * uSteer;
  vec2 dir = vec2(cos(tilt), sin(tilt));
  float axis = dot(p, dir);
  float across = dot(p, vec2(-dir.y, dir.x));
  vec2 q = vec2(fbm(p * uWarpScale + vec2(0.0, t * uFlow)), fbm(p * uWarpScale + vec2(5.2, 1.3) - t * uFlow * 0.7));
  float air = fbm(p + uWarp * q + vec2(t * 0.12, -t * 0.09)) * 0.5 + 0.5;
  float horizon = uHorizon + sin(t * 0.09 + 2.1) * uBreathe - iM.y * uLift;
  float alt = clamp(0.5 + (axis - horizon) * uSpread + (air - 0.5) * uAmount, 0.0, 1.0);
  float ac = (across - uSpillCentre - iM.x * uSweep) / max(0.05, uSpillWidth);
  float spill = mix(uSpillFloor, 1.0, exp(-ac * ac));
  float direct = pow(alt, max(0.05, uCurve)) * uDirect * spill;
  float bounce = uBounce * pow(1.0 - alt, max(0.05, uBounceCurve));
  float f = uAmbient + direct + bounce;
  f += uMotes * snoise(p * uMoteScale + vec2(-t * 0.5, t * 0.35)) * 0.5 * alt;
  f = clamp((f - uMidpoint) * uContrast + 0.5, 0.0, 1.0);
  vec3 col = ramp4(f);
  col += uColorD * uGlow * pow(f, 4.0);
  col = mix(uBg, col, smoothstep(0.0, max(0.01, uSink), f) * 0.90 + 0.10);
  col *= 1.0 - uVignette * dot(uv, uv);
  { float hgL = clamp(dot(col, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
    col += houseGrain(gl_FragCoord.xy) * uGrain * mix(1.0, 4.0 * hgL * (1.0 - hgL), 0.6); }
  col += triDither(gl_FragCoord.xy) * uDither;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
  const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] };
  let cur = null; /* {hero, canvas, stop} */
  /* 2026-12-14 lag fix: on phones the gradient is drawn at half resolution (it is a soft blur, nobody sees the difference) and ~30 fps */
  const PHONE = matchMedia('(pointer: coarse)').matches || innerWidth < 700;

  function mount(hero) {
    const canvas = document.createElement('canvas'); canvas.className = 'sfgl'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x };
    let prog;
    try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)) } catch (e) { console.warn('soffit', e); return null }
    gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
    const L = {}, loc = n => n in L ? L[n] : (L[n] = gl.getUniformLocation(prog, n));
    const u1 = (n, v) => gl.uniform1f(loc(n), v), u2 = (n, x, y) => gl.uniform2f(loc(n), x, y), u3 = (n, h) => { const c = hex(h); gl.uniform3f(loc(n), c[0], c[1], c[2]) };
    u3('uBg', CONFIG.bgColor); ['A', 'B', 'C', 'D'].forEach(k => u3('uColor' + k, CONFIG['color' + k]));
    Object.keys(CONFIG).forEach(k => { if (typeof CONFIG[k] === 'number' && !['cursor', 'maxDpr'].includes(k)) u1('u' + k[0].toUpperCase() + k.slice(1), CONFIG[k]) });
    hero.prepend(canvas); hero.classList.add('sfon');
    let W = 0, H = 0;
    const resize = () => { const dpr = Math.min(devicePixelRatio || 1, CONFIG.maxDpr) * (PHONE ? .5 : 1); const r = hero.getBoundingClientRect(); const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; gl.viewport(0, 0, w, h); u2('iResolution', w, h); u1('uScale', CONFIG.scale * Math.max(1, h / w * 1)) } };
    const ro = new ResizeObserver(() => requestAnimationFrame(resize)); ro.observe(hero); resize();
    const m = { x: 0, y: 0, ax: 0, ay: 0, tx: 0, ty: 0 };
    const aim = e => { const r = hero.getBoundingClientRect(); if (!r.height) return; m.tx = ((e.clientX - r.left) / r.width - .5) * (r.width / r.height); m.ty = .5 - (e.clientY - r.top) / r.height };
    addEventListener('pointermove', aim, { passive: true }); addEventListener('pointerdown', aim, { passive: true });
    let vis = true; const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; wake() }); io.observe(canvas);
    let prev = performance.now(), clock = 7, raf = 0, dead = false;
    u1('iTime', clock); u2('iMouse', 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const still = calm();
    /* off screen or a hidden tab: the loop stops completely and starts again when it is needed */
    const wake = () => { if (!dead && !still && !raf && vis && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(frame) } };
    document.addEventListener('visibilitychange', wake);
    function frame(now) {
      raf = 0; if (dead || !vis || document.hidden) return; raf = requestAnimationFrame(frame);
      if (PHONE && now - prev < 30) return; // phones: ~30 fps is enough for a slow gradient and halves the GPU work
      const raw = now - prev; prev = now;
      const ms = raw > 50 ? 50 : raw < 4.167 ? 4.167 : raw, s = ms > 36.7 ? 2.2 : ms * .06; clock += ms * .001;
      m.ax += (m.tx - m.ax) * .105 * s; m.ay += (m.ty - m.ay) * .105 * s; m.x += (m.ax - m.x) * .043 * s; m.y += (m.ay - m.y) * .043 * s;
      u1('iTime', clock); u2('iMouse', m.x, m.y); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    wake();
    requestAnimationFrame(() => canvas.classList.add('on'));
    return { hero, canvas, stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); removeEventListener('pointermove', aim); removeEventListener('pointerdown', aim); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext() } };
  }

  function check() {
    const hero = document.querySelector('#app section.ph, #app .pdh');
    const dark = document.documentElement.dataset.pt === 'dark'; /* light theme: white hero (prep.css), no canvas, no GPU work */
    if (cur && (!dark || !hero || cur.hero !== hero || !hero.contains(cur.canvas))) { cur.stop(); cur.canvas.remove(); cur.hero.classList.remove('sfon'); cur = null }
    if (!hero || cur || !dark || document.documentElement.classList.contains('mlite')) return;
    try { cur = mount(hero) } catch (e) { cur = null }
  }
  const st = document.createElement('style');
  st.textContent = `.sfgl{position:absolute;inset:0;width:100%;height:100%;z-index:-2;display:block;opacity:0;transition:opacity .9s ease;pointer-events:none}.sfgl.on{opacity:1}
section.ph.sfon .mblobs,.pdh.sfon .mblobs{display:none}
.pdh .sfgl{transform:scaleY(-1)}
.pdh.sfon{position:relative;overflow:hidden;isolation:isolate;background:#062334!important}
section.ph.sfon::after,.pdh.sfon::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,rgba(6,20,38,.55),rgba(6,20,38,.2) 55%,transparent),linear-gradient(0deg,rgba(8,20,38,.5),transparent 30%)}
@media (max-width:720px){section.ph.sfon::after,.pdh.sfon::after{background:linear-gradient(180deg,rgba(6,20,38,.45),rgba(6,20,38,.35) 45%,rgba(8,20,38,.7))}}`;
  document.head.appendChild(st);
  const go = () => { const app = document.getElementById('app'); if (!app) return setTimeout(go, 300); new MutationObserver(check).observe(app, { childList: true }); new MutationObserver(check).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pt'] }); check() };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
