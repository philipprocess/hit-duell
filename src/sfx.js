/* Klangeffekte, live erzeugt (keine Dateien). Laufen auf dem Fernseher, ohne Fernseher auf dem Handy des Admins. */
import { ls } from './util.js';
let ctx = null, out = null, noise = null;
/* hush: Dieses Gerät soll gerade gar nichts von sich geben */
export const sfx = { on: ls.get('hd-sfx') !== '0', ready: false, hush: false };
export function sfxSet(v) { sfx.on = v; ls.set('hd-sfx', v ? '1' : '0'); }
export function sfxUnlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .5;
      const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ctx.resume(); sfx.ready = true;
  } catch (e) {}
}
const go = () => sfx.on && !sfx.hush && ctx && ctx.state === 'running';
function tone(f, t = 0, d = .2, { type = 'sine', v = .3, to = 0, a = .005 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(.0008, s + d); o.connect(g); g.connect(out); o.start(s); o.stop(s + d + .03);
}
function hiss(t = 0, d = .3, { f = 2000, to = 0, q = 1, v = .3, a = .01, type = 'bandpass' } = {}) {
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(.0008, s + d); n.connect(b); b.connect(g); g.connect(out); n.start(s, Math.random()); n.stop(s + d + .03);
}
export const play = {
  join(n = 0) { if (!go()) return; const f = [392, 440, 523, 587, 659, 784, 880, 988][n % 8]; tone(f, 0, .16, { type: 'triangle', v: .35 }); tone(f * 1.5, .07, .22, { type: 'triangle', v: .28 }); },
  tick() { if (!go()) return; hiss(0, .035, { f: 3400, q: 3, v: .22, a: .001 }); },
  whoosh() { if (!go()) return; hiss(0, .62, { f: 260, to: 3800, q: .8, v: .34, a: .22 }); },
  hit() { if (!go()) return; tone(150, 0, .5, { v: .75, to: 38 }); hiss(0, .22, { f: 900, q: .6, v: .3, a: .001 }); },
  flip() { if (!go()) return; hiss(0, .2, { f: 700, to: 2600, q: 1, v: .28, a: .05 }); tone(660, .16, .14, { type: 'triangle', v: .22 }); tone(988, .24, .3, { type: 'triangle', v: .24 }); },
  lock(n = 0) { if (!go()) return; tone(110, 0, .34, { v: .7, to: 46 }); const f = [330, 392, 494, 659][n % 4]; tone(f, .02, .3, { type: 'square', v: .09 }); tone(f * 1.5, .02, .3, { type: 'triangle', v: .16 }); },
  roll(d = 2) { if (!go()) return; const n = Math.floor(d * 22); for (let i = 0; i < n; i++) { const u = i / n; hiss(i * d / n, .07, { f: 240 + 90 * u, q: .8, v: .07 + .26 * u * u, a: .002, type: 'lowpass' }); } },
  fanfare() { if (!go()) return; [[0, 392], [.13, 523], [.26, 659], [.4, 784], [.62, 659], [.74, 1046]].forEach(([t, f], i) => { const d = i === 5 ? 1.2 : .2; tone(f, t, d, { type: 'sawtooth', v: .1 }); tone(f / 2, t, d, { type: 'square', v: .06 }); tone(f, t, d, { type: 'triangle', v: .2 }); }); this.cheer(2.4, .3); },
  cheer(d = 2.5, t = 0) { if (!go()) return; hiss(t, d, { f: 1500, q: .35, v: .2, a: .35 }); hiss(t + .1, d * .9, { f: 2600, q: .5, v: .1, a: .5 }); for (let i = 0; i < 46; i++) hiss(t + Math.random() * d * .85, .05, { f: 1200 + Math.random() * 1700, q: 2, v: .12 * Math.random() + .04, a: .001 }); },
  /* Richtig, falsch, eingeloggt */
  ok(n = 0) { if (!go()) return; const f = 587 * Math.pow(1.06, n % 6); [[0, f], [.09, f * 1.26], [.18, f * 1.5]].forEach(([t, x]) => tone(x, t, .26, { type: 'triangle', v: .3 })); },
  no() { if (!go()) return; tone(196, 0, .22, { type: 'square', v: .1 }); tone(147, .16, .36, { type: 'square', v: .1 }); },
  in(n = 0) { if (!go()) return; tone(740 + 60 * (n % 8), 0, .09, { type: 'triangle', v: .22 }); hiss(0, .05, { f: 2400, q: 2, v: .12, a: .001 }); },
  /* Die letzten drei Sekunden */
  sec(last) { if (!go()) return; tone(last ? 1046 : 784, 0, last ? .22 : .1, { type: 'triangle', v: .3 }); },
  /* Goldenes Jahr: Glitzern nach oben, dann Tusch */
  gold() { if (!go()) return; for (let i = 0; i < 16; i++) tone(784 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5) / 1.5), i * .045, .3, { type: 'triangle', v: .13 }); [392, 494, 587, 784].forEach(f => tone(f, .74, 1.3, { type: 'sawtooth', v: .07 })); this.cheer(1.8, .8); },
  /* Die Musik bricht ab wie bei einer angehaltenen Platte */
  brake() { if (!go()) return; tone(420, 0, .55, { type: 'sawtooth', v: .16, to: 46 }); hiss(0, .5, { f: 1800, to: 120, q: .7, v: .2, a: .01 }); },
  up() { if (!go()) return; tone(520, 0, .1, { type: 'triangle', v: .2, to: 780 }); },
  beep(last) { if (!go()) return; tone(last ? 1320 : 880, 0, last ? .7 : .14, { type: 'square', v: .13 }); tone(last ? 660 : 440, 0, last ? .7 : .14, { type: 'triangle', v: .3 }); },
  boom() { if (!go()) return; hiss(0, .9, { f: 700, to: 90, q: .5, v: .5, a: .002, type: 'lowpass' }); for (let i = 0; i < 9; i++) hiss(.22 + Math.random() * .5, .04, { f: 3800, q: 2, v: .09, a: .001 }); }
};
