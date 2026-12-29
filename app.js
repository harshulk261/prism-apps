(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* ---------- run a drawing loop only while its element is on screen ---------- */
const loops = new Map();
const eye = new IntersectionObserver(es => es.forEach(e => { const l = loops.get(e.target); l.on = e.isIntersecting; kick(l); }), { rootMargin: '80px' });
const kick = l => { if (l.on && !l.raf && !document.hidden) { l.last = performance.now(); l.raf = requestAnimationFrame(l.tick); } };
const loop = (el, fn) => { const l = { on: false, raf: 0, last: 0, tick: now => { l.raf = 0; const dt = Math.min((now - l.last) / 1000, .05); l.last = now; if (fn(dt, now) !== false && l.on && !document.hidden) l.raf = requestAnimationFrame(l.tick); } };
  loops.set(el, l); eye.observe(el); return () => kick(l); };
document.addEventListener('visibilitychange', () => loops.forEach(kick));

/* ---------- top bar ---------- */
const bar = $('.bar'), links = $$('.bar nav a');
const stuck = () => bar.classList.toggle('stuck', scrollY > 12); stuck();
addEventListener('scroll', stuck, { passive: true });
const spy = new IntersectionObserver(es => es.forEach(e => { const a = links.find(l => l.hash === '#' + e.target.id); if (a) a.setAttribute('aria-current', e.isIntersecting); }), { rootMargin: '-45% 0px -54% 0px' });
['prism', 'eq', 'faq'].forEach(id => spy.observe(document.getElementById(id)));

/* ---------- reveal, and pause icons that are off screen ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach(el => io.observe(el));
const nap = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)));
$$('#stage,.cards').forEach(el => nap.observe(el));
$$('.live').forEach(ic => { ic.addEventListener('click', () => { ic.classList.remove('hop'); void ic.offsetWidth; ic.classList.add('hop'); buzz([10, 40, 10]); setTimeout(() => ic.classList.remove('hop'), ic.dataset.t || 760); }); });

/* ---------- phones lean toward the pointer ---------- */
const stage = $('#stage');
if (!still && matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const [a, b] = stage.children;
  let queued = false, x = 0, y = 0;
  addEventListener('pointermove', e => { x = e.clientX / innerWidth - .5; y = e.clientY / innerHeight - .5;
    if (queued || scrollY > innerHeight) return; queued = true;
    requestAnimationFrame(() => { queued = false; a.style.transform = `rotateY(${7 + x * 12}deg) rotateX(${-y * 8}deg)`; b.style.transform = `rotateY(${-7 + x * 12}deg) rotateX(${-y * 8}deg)`; }); }, { passive: true });
}

/* ---------- screenshot galleries ---------- */
const icon = d => `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
$$('.gal').forEach(g => {
  const track = g.querySelector('.track'), cap = g.querySelector('.cap'), nav = g.querySelector('.gnav'), shots = [...track.children];
  nav.innerHTML = `<button class="arr" type="button" aria-label="Previous screenshot">${icon('M15 5l-7 7 7 7')}</button><div class="dots">${shots.map((_, i) => `<button type="button" aria-label="Screenshot ${i + 1} of ${shots.length}"></button>`).join('')}</div><button class="arr" type="button" aria-label="Next screenshot">${icon('M9 5l7 7-7 7')}</button>`;
  const dots = [...nav.querySelectorAll('.dots button')], [prev, next] = nav.querySelectorAll('.arr');
  let cur = -1, want = 0, hand = false;   // want: where the last tap is heading, so quick taps add up
  const go = i => (hand = false, track.scrollTo({ left: (want = (i + shots.length) % shots.length) * track.clientWidth, behavior: still ? 'auto' : 'smooth' }));
  const sync = () => { const i = Math.round(track.scrollLeft / (track.clientWidth || 1)); if (i === cur || !shots[i]) return; cur = i;
    cap.textContent = shots[i].dataset.cap; dots.forEach((d, j) => d.setAttribute('aria-current', j === i)); };
  track.addEventListener('scroll', () => { sync(); if (hand) want = cur; }, { passive: true });
  ['pointerdown', 'wheel', 'touchstart'].forEach(t => track.addEventListener(t, () => hand = true, { passive: true }));
  prev.onclick = () => go(want - 1); next.onclick = () => go(want + 1); dots.forEach((d, i) => d.onclick = () => go(i));
  track.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); go(want + s); } });
  let w = track.clientWidth; new ResizeObserver(() => { if (track.clientWidth !== w) { w = track.clientWidth; track.scrollTo({ left: cur * w, behavior: 'instant' }); } }).observe(track);
  sync();
});

/* ---------- canvas helper ---------- */
const fit = c => { const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2), x = c.getContext('2d');
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };
const FONT = "500 13px 'Google Sans Flex',system-ui,sans-serif";

/* ---------- Prism demo: same rules as the app ----------
   Thermal guard steps Performance down to Balanced while hot. On MAX it is paused. */
const PROF = [{ fps: 60, heat: 33, jit: 1.2 }, { fps: 90, heat: 37, jit: 2.2 }, { fps: 115, heat: 44, jit: 3 }, { fps: 120, heat: 46, jit: 3.4 }];
const btns = $$('#prof button'), guard = $('#guard'), say = $('#warn'), oF = $('#sFps'), oL = $('#sLow'), oH = $('#sTmp'), fc = $('#fpsC');
const N = 110, STEP = 1 / 24;
let prof = 1, held = false, heat = 36.5, fps = 90, hist = Array(N + 2).fill(90), acc = 0, uiT = 0;
const tell = () => { const t = prof === 3 ? 'MAX runs hot and drains the battery faster. Thermal guard is paused.'
    : held ? 'Holding Balanced while the phone cools.'
    : prof === 2 && !guard.checked && heat > 42 ? 'Too hot, so the phone is slowing the game down.'
    : ['The coolest phone and the longest battery.', 'A good fit for most games.', guard.checked ? 'Faster. Thermal guard steps in if the phone runs hot.' : 'Faster, but the phone warms up.'][prof]; if (say.textContent !== t) say.textContent = t; };
const pick = p => { prof = p; held = false; btns.forEach((b, i) => b.setAttribute('aria-pressed', i === p)); guard.disabled = p === 3; tell(); };
btns.forEach((b, i) => b.onclick = () => { pick(i); buzz(12); wakeP(); });
guard.onchange = () => { held = false; buzz(12); tell(); wakeP(); };
const sim = () => {
  if (prof === 2 && guard.checked) { if (heat > 41.5) held = true; else if (heat < 38) held = false; } else held = false;
  const p = PROF[held ? 1 : prof]; heat += (p.heat - heat) * .22 * STEP;
  const drop = prof === 2 && !guard.checked && heat > 42 ? (heat - 42) * 24 : 0;
  fps += (p.fps - drop - fps) * 5 * STEP;
  hist.push(Math.max(24, fps + (Math.random() - .5) * 2 * p.jit - (Math.random() < .03 ? p.jit * 3 + (drop ? 12 : 0) : 0))); hist.shift();
};
const drawP = k => {
  const [x, W, H] = fit(fc), L = 34, Y = f => H - 10 - f / 132 * (H - 20), X = i => L + (i - 1 - k) / (N - 1) * (W - L);
  x.font = FONT; x.fillStyle = '#A5A2B4'; x.strokeStyle = '#ffffff14'; x.lineWidth = 1;
  [30, 60, 90, 120].forEach(f => { const y = Math.round(Y(f)) + .5; x.beginPath(); x.moveTo(L, y); x.lineTo(W, y); x.stroke(); x.fillText(f, 0, y + 4); });
  x.save(); x.beginPath(); x.rect(L, 0, W - L, H); x.clip();
  x.beginPath(); x.moveTo(X(0), Y(hist[0]));
  for (let i = 1; i < hist.length - 1; i++) x.quadraticCurveTo(X(i), Y(hist[i]), (X(i) + X(i + 1)) / 2, (Y(hist[i]) + Y(hist[i + 1])) / 2);
  const g = x.createLinearGradient(L, 0, W, 0);
  prof === 3 ? ['#4DABF7', '#9775FA', '#F783AC', '#FFB86B'].forEach((c, i) => g.addColorStop(i / 3, c)) : (g.addColorStop(0, '#D0BCFF33'), g.addColorStop(.6, '#D0BCFF'));
  x.strokeStyle = g; x.lineWidth = 3; x.lineJoin = x.lineCap = 'round'; x.stroke();
  x.lineTo(W + 20, H); x.lineTo(0, H); x.closePath(); const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#D0BCFF38'); v.addColorStop(1, '#D0BCFF00'); x.fillStyle = v; x.fill();
  x.restore();
};
const wakeP = loop(fc, (dt, now) => {
  if (still) { for (let i = 0; i < 400; i++) sim(); drawP(0); uiT = 0; }
  else { acc += dt; while (acc >= STEP) { acc -= STEP; sim(); } drawP(acc / STEP); }
  if (now - uiT > 220) { uiT = now; const r = hist.slice(-50); oF.textContent = Math.round(r.reduce((a, b) => a + b) / 50); oL.textContent = Math.round(Math.min(...hist.slice(-90)));
    oH.firstChild.data = heat.toFixed(1); oH.classList.toggle('hot', heat > 41); tell(); }
  return !still;
});
pick(1);

/* ---------- Prismatic EQ demo ---------- */
const FQ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], LB = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const PRE = { Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], Bass: [7, 6, 4.5, 2, 0, 0, 0, 0, 0, 0], Vocal: [-2, -1.5, -1, 1, 3, 4, 3.5, 2, 0, -1], Treble: [0, 0, 0, 0, 0, .5, 2, 4, 5.5, 6], 'V-shape': [6.5, 5.5, 3.5, 1, -1, -2, 0, 2, 3.5, 4.5] };
const ec = $('#eqC'), bands = $('#bands'), lab = $('#lab'), pre = $('#presets'), KNOB = 30;
bands.innerHTML = FQ.map((f, i) => `<input type="range" min="-12" max="12" step="0.5" aria-orientation="vertical" aria-label="${LB[i].replace('k', ' kilo')}hertz band">`).join('');
lab.innerHTML = LB.map(l => `<span><b></b>${l}</span>`).join('');
pre.innerHTML = Object.keys(PRE).map(k => `<button type="button">${k}</button>`).join('');
const sl = [...bands.children], vals = [...lab.querySelectorAll('b')], pb = [...pre.children];
let flat = false, goal = PRE['V-shape'].slice(), pos = goal.slice(), vel = Array(10).fill(0), filt = null, scope = null, ctx = null, playing = false, noise = null, timer = 0, step = 0, nextT = 0;
const fmt = v => (v < 0 ? '\u2212' : '') + Math.abs(v);
const label = i => { vals[i].textContent = fmt(goal[i]); sl[i].setAttribute('aria-valuetext', goal[i] + ' decibels'); };
const to = i => flat ? 0 : goal[i];   // where a band is heading; flat while you hold Compare
const tune = i => { if (filt) filt[i].gain.setTargetAtTime(to(i), ctx.currentTime, .03); };
const mark = name => pb.forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
goal.forEach((v, i) => { sl[i].value = v; label(i); }); mark('V-shape');
sl.forEach((s, i) => s.addEventListener('input', () => { const old = goal[i], v = +s.value; goal[i] = pos[i] = v; vel[i] = 0; label(i); tune(i); mark('');
  if (old * v < 0 || (old && !v)) buzz(8); wakeE(); }));
pb.forEach(b => b.onclick = () => { goal = PRE[b.textContent].slice(); goal.forEach((_, i) => { label(i); tune(i); }); mark(b.textContent); buzz(12); wakeE(); });
const bins = new Uint8Array(1024), lvl = new Float32Array(48);
const wakeE = loop(ec, dt => {
  let busy = playing;
  for (let i = 0; i < 10; i++) { if (pos[i] === to(i)) continue;
    if (still) pos[i] = to(i); else { for (let k = 0; k < 4; k++) { vel[i] += ((to(i) - pos[i]) * 260 - vel[i] * 19) * dt / 4; pos[i] += vel[i] * dt / 4; }
      if (Math.abs(to(i) - pos[i]) < .02 && Math.abs(vel[i]) < .05) pos[i] = to(i); else busy = true; }
    sl[i].step = 'any'; sl[i].value = pos[i]; if (pos[i] === to(i)) sl[i].step = .5; }
  const [x, W, H] = fit(ec), Y = v => KNOB / 2 + (12 - v) / 24 * (H - KNOB), X = i => (i + .5) / 10 * W;
  if (scope && (playing || lvl.some(v => v > .01))) { if (playing) scope.getByteFrequencyData(bins); else busy = true;
    const n = lvl.length, w = W / n; for (let i = 0; i < n; i++) { const f = 24 * Math.pow(800, i / n), v = playing ? bins[Math.min(1023, Math.round(f / ctx.sampleRate * 2048))] / 255 : 0;
      lvl[i] += (v - lvl[i]) * (1 - Math.exp(-dt * (v > lvl[i] ? 30 : 9))); const h = lvl[i] * H * .8; if (h < 1) continue;
      x.fillStyle = `hsla(${225 + i * 2.2},85%,74%,.24)`; x.beginPath(); x.roundRect ? x.roundRect(i * w + 1.5, H - h, w - 3, h, 4) : x.rect(i * w + 1.5, H - h, w - 3, h); x.fill(); } }
  x.lineWidth = 1; for (const d of [12, 6, 0, -6, -12]) { x.strokeStyle = d ? '#ffffff10' : '#ffffff2e'; const y = Math.round(Y(d)) + .5; x.beginPath(); x.moveTo(6, y); x.lineTo(W - 6, y); x.stroke(); }
  const p = [[6, Y(pos[0])], ...pos.map((v, i) => [X(i), Y(v)]), [W - 6, Y(pos[9])]];
  x.beginPath(); x.moveTo(...p[0]);
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
  const g = x.createLinearGradient(0, 0, W, 0); ['#FFB86B', '#F783AC', '#9775FA', '#4DABF7'].forEach((c, i) => g.addColorStop(i / 3, c));
  x.strokeStyle = g; x.lineCap = 'round'; x.globalAlpha = .2; x.lineWidth = 13; x.stroke(); x.globalAlpha = 1; x.lineWidth = 4; x.stroke();
  x.lineTo(W - 6, Y(0)); x.lineTo(6, Y(0)); x.closePath(); x.globalAlpha = .13; x.fillStyle = g; x.fill(); x.globalAlpha = 1;
  return busy;
});
new ResizeObserver(() => wakeE()).observe(ec);

const cmp = $('#cmp');
const hold = on => { if (flat === on) return; flat = on; cmp.classList.toggle('on', on); cmp.querySelector('span').textContent = on ? 'Without the EQ' : 'Hold to compare'; goal.forEach((_, i) => tune(i)); buzz(10); wakeE(); };
cmp.addEventListener('pointerdown', e => { if (e.button) return; cmp.setPointerCapture(e.pointerId); hold(true); });
['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(t => cmp.addEventListener(t, () => hold(false)));
cmp.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
cmp.addEventListener('keyup', () => hold(false));
cmp.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- skin switch ---------- */
const skB = $$('#skinB button'), skS = $('#skinP .scr'), skI = [...skS.querySelectorAll('img')], skT = $('#skinS');
let skin = 0, skTm = 0;
skB.forEach((b, i) => b.onclick = () => { if (i === skin) return; skin = i; buzz(12);
  skB.forEach((o, k) => o.setAttribute('aria-pressed', k === i)); clearTimeout(skTm);
  const show = () => { skI.forEach((m, k) => m.classList.toggle('top', k === skin)); skT.textContent = b.textContent + ' is on.'; };
  if (still) return show();
  skT.textContent = 'Updating…'; skS.classList.remove('go'); skS.classList.add('busy');
  skTm = setTimeout(() => { show(); skS.classList.replace('busy', 'go'); buzz([10, 40, 10]); skTm = setTimeout(() => skS.classList.remove('go'), 900); }, 1250); });

/* ---------- a link to a question also opens it ---------- */
const openQ = () => { const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') d.open = true; };
addEventListener('hashchange', openQ); openQ();
$$('a[href="#warn-help"]').forEach(a => a.addEventListener('click', () => $('#warn-help').open = true));

/* ---------- the beat, made in the browser after a tap ---------- */
const playB = $('#play'), aud = $('#aud');
const build = () => {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  filt = FQ.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; b.gain.value = to(i); return b; });
  const m = ctx.createGain(), comp = ctx.createDynamicsCompressor(); m.gain.value = .45;
  scope = ctx.createAnalyser(); scope.fftSize = 2048; scope.smoothingTimeConstant = .6;
  filt.reduce((a, b) => (a.connect(b), b)); filt[9].connect(m); m.connect(comp); comp.connect(scope); scope.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
};
const env = (g, t, a, pk, dec) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dec); };
const osc = (type, f, t, len, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); o.start(t); o.stop(t + len); return o; };
const kickD = t => { const g = ctx.createGain(); env(g, t, .005, 1, .45); osc('sine', 140, t, .5, g).frequency.exponentialRampToValueAtTime(42, t + .18); g.connect(filt[0]); };
const hiss = (t, type, f, pk, dec) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; q.type = type; q.frequency.value = f; env(g, t, .002, pk, dec); s.connect(q).connect(g).connect(filt[0]); s.start(t); s.stop(t + dec + .05); };
const BASS = [41.2, 41.2, 49, 36.7], CH = [[164.8, 196, 246.9], [164.8, 196, 246.9], [196, 246.9, 293.7], [146.8, 185, 220]];
const bass = (t, f) => { const q = ctx.createBiquadFilter(), g = ctx.createGain(); q.type = 'lowpass'; q.frequency.value = 380; env(g, t, .01, .35, .28); osc('sawtooth', f * 2, t, .3, q); q.connect(g).connect(filt[0]); };
const pad = (t, notes, len) => notes.forEach(n => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.06, t + .2); g.gain.linearRampToValueAtTime(.0001, t + len); osc('triangle', n * 2, t, len + .05, g); g.connect(filt[0]); });
const sched = () => { const sp = .15; while (nextT < ctx.currentTime + .15) { const s = step % 16, br = Math.floor(step / 16) % 4;
  if (s === 0 || s === 8 || s === 10) kickD(nextT); if (s === 4 || s === 12) hiss(nextT, 'bandpass', 1800, .5, .18); hiss(nextT, 'highpass', 7000, s % 2 ? .12 : .22, .06);
  if (s % 4 === 0 || s === 14) bass(nextT, BASS[br]); if (s === 0) pad(nextT, CH[br], sp * 15); nextT += sp; step++; } };
const face = on => { playB.querySelector('span').textContent = on ? 'Stop' : 'Play a beat'; playB.querySelector('path').setAttribute('d', on ? 'M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z' : 'M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z'); };
playB.onclick = async () => {
  playing = !playing; face(playing); clearInterval(timer);
  if (!playing) { aud.textContent = 'Headphones make the bass easier to hear.'; return; }
  aud.textContent = 'Drag a dot or pick a preset to hear the change.';
  try { if (!ctx) build(); await ctx.resume(); if (!playing) return; step = 0; nextT = ctx.currentTime + .05; clearInterval(timer); timer = setInterval(sched, 25); wakeE(); }
  catch (e) { playing = false; face(false); aud.textContent = 'Sound could not start in this browser.'; } };
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) playB.click(); });
document.fonts && document.fonts.ready.then(() => wakeP());
})();
