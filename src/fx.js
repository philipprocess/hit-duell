/* Konfetti und Feuerwerk auf einer Zeichenfläche über allem */
import { calm } from './util.js';
import { play } from './sfx.js';
let cv = null, cx = null, parts = [], raf = 0, W = 0, H = 0, last = 0, until = 0, next = 0, cols = ['#FFC933', '#FF62B8', '#4FE3FF', '#C9F03C', '#FF8A1F', '#B9A3FF'], quiet = false;
function size() { const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
function open() { if (cv) return; cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); cx = cv.getContext('2d'); size(); addEventListener('resize', size); }
function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
const rnd = (a, b) => a + Math.random() * (b - a);
function rocket() { const x = rnd(W * .12, W * .88), y = rnd(H * .12, H * .46); parts.push({ k: 'r', x: x + rnd(-60, 60), y: H + 10, tx: x, ty: y, t: 0, d: rnd(.7, 1.05), c: cols[Math.floor(Math.random() * cols.length)] }); }
function boom(p) {
  const n = 70, v = rnd(.75, 1.25) * Math.min(W, H) * .42, c2 = cols[Math.floor(Math.random() * cols.length)], ring = Math.random() < .3;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(-.05, .05), s = v * (ring ? 1 : Math.sqrt(Math.random())); parts.push({ k: 's', x: p.tx, y: p.ty, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: rnd(.9, 1.5), t: 0, c: i % 3 ? p.c : c2, z: rnd(1.6, 3.2) }); }
  if (!quiet) play.boom();
}
function step(now) {
  const dt = Math.min(.045, (now - last) / 1000); last = now; cx.clearRect(0, 0, W, H);
  if (now < until && now > next) { rocket(); if (Math.random() < .35) rocket(); next = now + rnd(230, 620); }
  const keep = [];
  for (const p of parts) {
    p.t += dt;
    if (p.k === 'c') { p.vy += 620 * dt; p.vx *= 1 - .9 * dt; p.vy *= 1 - 1.5 * dt; p.x += p.vx * dt + Math.sin(p.t * 3 + p.a) * 26 * dt; p.y += p.vy * dt; p.a += p.w * dt; if (p.y > H + 30 || p.t > 7) continue; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.t * p.w * .8)); cx.fillStyle = p.c; if (p.o) { cx.beginPath(); cx.arc(0, 0, p.s * .5, 0, 7); cx.fill(); } else cx.fillRect(-p.s / 2, -p.s * .32, p.s, p.s * .64); cx.restore(); keep.push(p); }
    else if (p.k === 'r') { const u = p.t / p.d; if (u >= 1) { boom(p); continue; } const e = 1 - (1 - u) * (1 - u); const x = p.x + (p.tx - p.x) * u, y = p.y + (p.ty - p.y) * e; cx.fillStyle = p.c; cx.beginPath(); cx.arc(x, y, 2.6, 0, 7); cx.fill(); cx.globalAlpha = .35; cx.fillRect(x - 1, y, 2, 26 * (1 - u) + 6); cx.globalAlpha = 1; keep.push(p); }
    else { p.vx *= 1 - 1.7 * dt; p.vy = p.vy * (1 - 1.7 * dt) + 95 * dt; const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt; const u = p.t / p.l; if (u >= 1) continue; cx.globalAlpha = 1 - u * u; cx.strokeStyle = p.c; cx.lineWidth = p.z; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(ox - p.vx * .03, oy - p.vy * .03); cx.lineTo(p.x, p.y); cx.stroke(); cx.globalAlpha = 1; keep.push(p); }
  }
  parts = keep;
  if (parts.length || now < until) raf = requestAnimationFrame(step); else { raf = 0; cx.clearRect(0, 0, W, H); }
}
export const fx = {
  off: false, /* steht die Bühne daneben, feiert nur sie */
  colors(c) { cols = c; },
  /* Stoß aus einem Punkt (Anteile der Bildschirmgröße) */
  burst(x = .5, y = .4, n = 90) { if (calm() || this.off) return; open(); const f = Math.min(W, H); for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), s = rnd(.5, 1.7) * f; parts.push({ k: 'c', x: W * x, y: H * y, vx: Math.cos(a) * s * .8, vy: Math.sin(a) * s, s: rnd(7, 15) * Math.max(.8, f / 720), a: rnd(0, 6), w: rnd(3, 9), t: 0, c: cols[i % cols.length], o: Math.random() < .25 }); } run(); },
  sides(n = 70) { this.burst(0, .75, n); this.burst(1, .75, n); },
  fireworks(ms = 12000, silent) { if (calm()) return; open(); quiet = !!silent; until = performance.now() + ms; next = 0; run(); },
  stop() { until = 0; parts = []; }
};
