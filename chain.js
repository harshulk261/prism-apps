/* The chain: 3D rings that carry the rainbow sweep from both app icons, pulled along a path by scrolling.
   Plain WebGL2, no library. Only links near the screen are drawn, and quality drops by itself on slow phones. */
(() => {
const cv = document.getElementById('chain');
const gl = cv.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
if (!gl) return;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Where the chain goes: [element, x, y, extra px, size].
   x is a fraction of the element, or L / R for the page margins, so links stay clear of text. */
const WIDE = [
  ['#stage', -.42, 0, -230, 1.3], ['#stage', -.32, 0, -95, 1.3], ['#stage', .08, 0, 20, 1.35], ['#stage', .6, .32, 0, 1.4], ['#stage', 'R', .5, 0, 1.4],
  ['#stage', .86, 1, 10, 1.3], ['#stage', .3, 1, 62, 1.2], ['#top', .3, 1, -62, 1.1], ['#prism', 'L', 0, 60, 1],
  ['#prism .phone', 'L', .3, 0, 1], ['#prism .phone', .5, .62, 0, 1], ['#prism .demo', .1, .3, 0, 1], ['#prism .demo', .7, .5, 0, 1], ['#prism .demo', 'R', .85, 0, 1],
  ['#prism .feats', 'R', .3, 0, 1], ['#prism .feats', 'R', 1, 42, 1], ['#prism', .72, 1, -62, 1], ['#prism', .3, 1, -70, 1.05], ['#eq', 'L', 0, 80, 1],
  ['#eq .demo', 'L', .2, 0, 1], ['#eq .demo', .5, .5, 0, 1], ['#eq .phone', .3, .35, 0, 1], ['#eq .phone', 'R', .7, 0, 1],
  ['#eq .feats', 'R', .3, 0, 1], ['#eq .feats', 'R', 1, 20, 1], ['#skins', 'R', .3, 0, 1], ['#skins', 'R', 1, 0, 1], ['#eq', .72, 1, -62, 1], ['#eq', .24, 1, -84, 1.05], ['#next', 'L', 0, 60, 1], ['#next', 'L', .55, 0, 1], ['#next', .2, 1, -70, 1], ['#next', .76, 1, -60, 1], ['#get', 'R', 0, 60, 1], ['.cards.dl', 'R', .25, 0, 1], ['.cards.dl', .5, .5, 0, 1], 
  ['.cards.dl', 'L', .75, 0, 1], ['.steps', 'L', .4, 0, 1], ['.steps', 'L', 1, 36, 1], ['#get', .26, 1, -64, 1], ['#get', .76, 1, -62, 1],
  ['#faq', 'R', 0, 50, 1], ['#faq', 'R', .45, 0, 1], ['#faq', 'R', .7, 0, 1], ['#faq', 1.08, .98, 0, 1] ];
const SLIM = [
  ['#stage', -.35, 0, -14, 1.2], ['#stage', .06, 0, 12, 1.2], ['#stage', .4, .08, 0, 1.25], ['#stage', .8, .42, 0, 1.25], ['#stage', 'R', .75, 0, 1.2],
  ['#top', .72, 1, -66, 1.2], ['#top', .25, 1, -52, 1.2], ['#prism', 'L', 0, 110, 1],
  ['#prism .phone', 'L', .05, 0, 1.15], ['#prism .phone', .5, .3, 0, 1.15], ['#prism .phone', 1.12, .6, 0, 1.15], ['#prism .demo', 'R', .3, 0, 1],
  ['#prism .feats', 'R', .3, 0, 1], ['#prism .feats', 'R', 1, 38, 1], ['#prism', .76, 1, -62, 1.1], ['#prism', .25, 1, -56, 1.2], ['#eq', 'L', 0, 110, 1],
  ['#eq .phone', 'L', .05, 0, 1.15], ['#eq .phone', .5, .35, 0, 1.15], ['#eq .phone', 1.12, .65, 0, 1.15], ['#eq .demo', 'R', .3, 0, 1],
  ['#eq .feats', 'R', .3, 0, 1], ['#eq .feats', 'R', 1, 20, 1], ['#skins', 'R', .5, 0, 1], ['#eq', .76, 1, -62, 1.1], ['#eq', .25, 1, -62, 1.2], ['#next', 'L', 0, 60, 1], ['#next', 'L', .6, 0, 1], ['#next', .25, 1, -56, 1.1], ['#next', .8, 1, -56, 1.2], ['#get', 'R', 0, 80, 1], ['.cards.dl', 'R', .06, 0, 1], ['.cards.dl', .5, .14, 0, 1], ['.cards.dl', 'L', .24, 0, 1],
  ['.steps', 'L', .3, 0, 1], ['.steps', 'L', 1, 36, 1], ['#get', .24, 1, -62, 1.1], ['#get', .75, 1, -72, 1.2], ['#faq', 'R', 0, 60, 1], ['#faq', 'R', .8, 0, 1], ['#faq', 1.3, 1, -10, 1] ];

/* ---------- shaders ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a;            // angle around the ring, angle around the band
layout(location=1) in vec4 iP;           // centre and size, in page pixels
layout(location=2) in vec4 iT;           // direction of the chain, colour offset
layout(location=3) in vec4 iN;           // second axis of the ring, scallop amount
uniform vec4 u;                          // view width, view height, camera distance, 0
out vec3 vN; out vec3 vP; out float vA; out float vZ;
void main(){
  float c=cos(a.x), s=sin(a.x), cb=cos(a.y), sb=sin(a.y);
  float w=1.+iN.w*cos(9.*a.x), dw=-9.*iN.w*sin(9.*a.x);
  float r=w+.135*cb;
  vec3 B=cross(iT.xyz,iN.xyz);
  vec2 e=normalize(vec2(1.,-dw/w));      // outward direction, bent by the scallops
  vec2 o=vec2(c*e.x-s*e.y, s*e.x+c*e.y);
  vec3 p=iP.xyz+iP.w*((c*iT.xyz+s*iN.xyz)*r+B*.105*sb);
  vN=(o.x*iT.xyz+o.y*iN.xyz)*cb*.8+B*sb;
  vP=p; vA=a.x/6.2831853+iT.w; vZ=p.z;
  float d=u.z-p.z;
  gl_Position=vec4(p.x*2./u.x*u.z, p.y*2./u.y*u.z, (-(p.z)/600.)*d, d);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in float vA; in float vZ;
uniform vec4 u; uniform vec3 tint;
out vec4 f;
vec3 sweep(float t){ t=fract(t);
  vec3 a=vec3(1.,.48,.147), b=vec3(.93,.227,.412), c=vec3(.309,.178,.956), d=vec3(.074,.407,.93);
  if(t<.27) return mix(a,b,t/.27); if(t<.52) return mix(b,c,(t-.27)/.25);
  if(t<.76) return mix(c,d,(t-.52)/.24); return mix(d,a,(t-.76)/.24); }
void main(){
  vec3 N=normalize(vN), V=normalize(vec3(0.,0.,u.z)-vP), R=reflect(-V,N);
  float nv=max(dot(N,V),0.), fr=pow(1.-nv,3.);
  vec3 base=sweep(vA);
  float key=max(dot(N,normalize(vec3(-.45,.75,.65))),0.);
  vec3 col=base*(.14+1.25*key+.26*(N.y*.5+.5));
  // two soft studio lights reflected in the enamel
  float box=smoothstep(.72,.95,dot(R,normalize(vec3(-.5,.72,.5))));
  float strip=smoothstep(.12,.0,abs(R.x-.55))*smoothstep(-.2,.5,R.z)*smoothstep(-.5,.4,R.y);
  col+=vec3(1.)*(box*.6+strip*.2)*(.35+.5*fr);
  col+=mix(sweep(vA+.2),tint,.4)*fr*.5;
  col*=mix(.34,1.,smoothstep(-130.,70.,vZ));
  col=mix(vec3(dot(col,vec3(.3,.55,.15))),col,1.18); col=max(col,0.); col=col/(1.+col*.18);
  f=vec4(sqrt(col),1.);
}`;
const prog = gl.createProgram();
for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
  const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
  if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(h)); return; }
  gl.attachShader(prog, h);
}
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
gl.useProgram(prog);
const uV = gl.getUniformLocation(prog, 'u'), uT = gl.getUniformLocation(prog, 'tint');

/* ---------- one ring, drawn many times ---------- */
const slim = () => innerWidth < 900;
const A = slim() ? 72 : 108, C = 12, MAX = 90, F = 12;
const verts = [], idx = [];
for (let i = 0; i <= A; i++) for (let j = 0; j <= C; j++) verts.push(i / A * Math.PI * 2, j / C * Math.PI * 2);
for (let i = 0; i < A; i++) for (let j = 0; j < C; j++) { const p = i * (C + 1) + j, q = p + C + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
const buf = (type, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
buf(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
const inst = new Float32Array(MAX * F);
buf(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, F * 4, k * 16); gl.vertexAttribDivisor(k + 1, 1); }
gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);

/* ---------- path ---------- */
const GAP = 1.6, CAM = 1500;
let W = 0, H = 0, R = 40, path = [], total = 0, ratio = slim() ? Math.min(devicePixelRatio || 1, 2) : 1.5;
const pageBox = el => { let x = 0, y = 0, e = el; while (e) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y, el.offsetWidth, el.offsetHeight]; };
function build() {
  W = cv.clientWidth; H = cv.clientHeight;
  R = Math.max(25, Math.min(50, W * .033));
  const side = (W - document.querySelector('.wrap').offsetWidth) / 2;
  const lane = side > R * 2.7 ? side / 2 : side - R * 1.45;   // centre of the margin, or mostly off the edge when it is narrow
  const pts = [];
  for (const [sel, x, fy, py, r] of slim() ? SLIM : WIDE) {
    const el = document.querySelector(sel); if (!el) continue;
    const b = pageBox(el);
    pts.push([x === 'L' ? lane : x === 'R' ? W - lane : b[0] + b[2] * x, b[1] + b[3] * fy + py, typeof x === 'string' ? 0 : Math.sin(pts.length * 2.1) * 34 - 30, r * R]);
  }
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  path = []; total = 0; let prev = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    const n = Math.max(4, Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 14));
    for (let k = 0; k < n; k++) {
      const q = [0, 1, 2, 3].map(c => cr(p[0][c], p[1][c], p[2][c], p[3][c], k / n));
      if (prev) total += Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]) / ((q[3] + prev[3]) / 2);
      q[4] = total; path.push(q); prev = q;
    }
  }
}
function size() {
  const w = Math.round(cv.clientWidth * ratio), h = Math.round(cv.clientHeight * ratio);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
}

/* ---------- drawing ---------- */
const TINT = { top: [.8, .7, 1], prism: [.55, .32, 1], eq: [.3, .5, 1], next: [.7, .5, 1], get: [1, .4, .7], faq: [.3, .7, 1] };
const secs = Object.keys(TINT).map(id => document.getElementById(id));
const tint = [.8, .7, 1];
let pull = scrollY, drift = 0, swing = 0, swingV = 0, enter = still ? 1 : 0;
function draw() {
  size();
  const top = scrollY, off = (pull * .55 + drift) / R, n0 = Math.ceil(-off / GAP), n1 = Math.floor((total - off) / GAP);
  let c = 0, i = 0;
  const ease = 1 - Math.pow(1 - enter, 3), slide = (1 - ease) * 9;
  for (let n = n0 - 6; n <= n1 && c < MAX; n++) {
    const s = n * GAP + off - slide; if (s < 0) continue; if (s >= total) break;
    while (i < path.length - 2 && path[i + 1][4] < s) i++;
    const a = path[i], b = path[i + 1], t = (s - a[4]) / (b[4] - a[4] || 1);
    const y = a[1] + (b[1] - a[1]) * t - top, r = a[3] + (b[3] - a[3]) * t;
    if (y < -r * 2.2 || y > H + r * 2.2) continue;
    const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
    // direction, smoothed over neighbouring samples
    const p = path[Math.max(0, i - 2)], q = path[Math.min(path.length - 1, i + 3)];
    let tx = q[0] - p[0], ty = -(q[1] - p[1]), tz = q[2] - p[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // every second link is turned a quarter, so neighbours hook through each other
    const nl = Math.hypot(tx, ty) || 1, nx = -ty / nl, ny = tx / nl;
    const mx = ny * tz, my = -nx * tz, mz = nx * ty - ny * tx;
    const ang = (n & 1 ? Math.PI / 2 : 0) + .62 + Math.sin(n * .9) * .13 + swing * (.7 + .3 * Math.sin(n * 1.7));
    const ca = Math.cos(ang), sa = Math.sin(ang), o = c++ * F;
    inst[o] = x - W / 2; inst[o + 1] = H / 2 - y; inst[o + 2] = z; inst[o + 3] = r;
    inst[o + 4] = tx; inst[o + 5] = ty; inst[o + 6] = tz; inst[o + 7] = ((n * .13) % 1 + 1) % 1;
    inst[o + 8] = nx * ca + mx * sa; inst[o + 9] = ny * ca + my * sa; inst[o + 10] = mz * sa; inst[o + 11] = n & 1 ? .045 : 0;
  }
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (!c) return;
  gl.uniform4f(uV, W, H, CAM, 0); gl.uniform3fv(uT, tint);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, c * F);
  gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, c);
}

let last = 0, drawn = 0, raf = 0, slow = 0, seen = 0, frozen = still, lastTop = scrollY, near = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const gap = now - last; last = now;
  const dt = Math.min(gap / 1000, .05), move = scrollY - pull;
  const busy = Math.abs(move) > .4 || Math.abs(swingV) > .02 || enter < 1 || scrollY !== lastTop;
  if (!busy && now - drawn < 30) { drift += dt * 9; return; }   // at rest, 30 frames a second is plenty
  if (busy && gap < 200) { seen++; if (gap > 24) slow++; if (seen === 60) { if (slow > 24) calm(); seen = slow = 0; } }
  drift += dt * 9; enter = Math.min(1, enter + dt / 1.5);
  const v = (scrollY - lastTop) / Math.max(dt, .001) / 1000; lastTop = scrollY;
  pull += move * (1 - Math.exp(-dt * 9));
  swingV += (-60 * swing - 6 * swingV + Math.max(-6, Math.min(6, v)) * 5) * dt; swing += swingV * dt;
  if (!(++near % 10)) { const mid = scrollY + H / 2; const s = secs.findLast(e => e.offsetTop <= mid) || secs[0]; frame.to = TINT[s.id]; }
  if (frame.to) for (let k = 0; k < 3; k++) tint[k] += (frame.to[k] - tint[k]) * (1 - Math.exp(-dt * 3));
  draw(); drawn = now;
}
function calm() {   // too slow for this device: fewer pixels first, then only move with the page
  if (ratio > .8) { ratio = Math.max(.75, ratio * .7); return; }
  frozen = true; cancelAnimationFrame(raf); raf = 0; pull = 0; enter = 1; swing = 0; draw();
}
const go = () => { if (!raf && !frozen && !document.hidden) { last = performance.now(); lastTop = scrollY; raf = requestAnimationFrame(frame); } };
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
document.addEventListener('visibilitychange', () => document.hidden ? stop() : go());
let ticking = false;
addEventListener('scroll', () => { if (frozen && !ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; draw(); }); } }, { passive: true });
const refit = () => { build(); if (!raf) draw(); };
new ResizeObserver(refit).observe(document.body); addEventListener('resize', refit);
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); frozen = true; cv.classList.remove('on'); });

if (frozen) pull = 0;
build(); draw(); cv.classList.add('on'); go();
})();
