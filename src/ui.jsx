/* Bausteine, die Handy und Fernseher teilen */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';
import { decOf } from './decades.js';
import { PixelYear } from './devices.jsx';
import * as g from './game.js';
import { G } from './game.js';
import { reelAt } from './rounds.js';
import { calm } from './util.js';

export const worldVars = d => ({ '--bg': d.bg, '--deep': d.deep, '--ink': d.ink, '--paper': d.paper, '--pk': d.pink, '--pop': d.pop, '--pi': d.popInk, '--c1': d.c1, '--c2': d.c2, '--c3': d.c3 });
export const yearFont = y => ({ 70: 'Year70', 80: 'Year80', 90: 'y90', '00': 'px', 10: 'Year10', 20: 'Year20' }[decOf(y).key] || 'y90');

export const EMOJI = ['🦊', '🐸', '🦄', '🐼', '🦁', '🐙', '🦩', '🐝', '🦖', '🐧', '🦥', '🐨', '🐯', '🐷', '🦜', '🐬', '🍕', '🌮', '🍩', '🍉', '🥑', '🌶️', '🍾', '🍹', '👑', '🚀', '⚡', '🔥', '🎸', '🥁', '🎤', '💎'];
export const COL = ['#FF4D6D', '#1FA2FF', '#FFB400', '#16B981', '#9B5CFF', '#FF7A1A', '#00B8C4', '#F03EA0', '#7AB800', '#5468FF', '#C98A00', '#E0503A'];

export function Logo({ size }) {
  return <span class="logo" style={size ? { fontSize: size + 'px' } : null} aria-label="Hit-Duell"><span>Hit</span><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#17100F" /><circle cx="20" cy="20" r="14.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.4" /><circle cx="20" cy="20" r="8" fill="var(--pop)" /><circle cx="20" cy="20" r="2" fill="#17100F" /></svg><span>Duell</span></span>;
}

/* Spielfigur: Emoji auf farbigem Plattenlabel */
export function Token({ p, cls, children }) {
  const ini = (p.name || '?').trim().slice(0, 1).toUpperCase();
  return <span class={'tok ' + (cls || '')} style={{ '--tc': COL[(p.c || 0) % COL.length] }}><b class={p.av ? 'em' : ''}>{p.av || ini}</b>{children}</span>;
}

/* Passt Text in die Breite ein: erst schmaler laufen lassen, dann verkleinern, dann umbrechen */
export function Fit({ children, max, min = 16, wide = 118, slim = 58, lines = 2, cls, tag: T = 'div' }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return; let dead = false;
    const run = () => {
      if (dead || !el.isConnected) return; const w = el.clientWidth; if (!w) return;
      el.style.whiteSpace = 'nowrap'; el.style.fontSize = max + 'px';
      const fits = () => el.scrollWidth <= w + .5;
      el.style.fontStretch = wide + '%'; if (fits()) return;
      let lo = slim, hi = wide; el.style.fontStretch = lo + '%';
      if (fits()) { for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; el.style.fontStretch = m + '%'; if (fits()) lo = m; else hi = m; } el.style.fontStretch = lo + '%'; return; }
      const need = max * w / el.scrollWidth;
      if (need >= max * (lines > 1 ? .8 : 0) || lines === 1) { el.style.fontSize = Math.max(min, need * .99) + 'px'; return; }
      el.style.whiteSpace = 'normal'; let s = max * .92; el.style.fontSize = s + 'px';
      for (let k = 0; k < 14 && s > min && (el.scrollHeight > s * 1.06 * lines + 4 || el.scrollWidth > w + 1); k++) { s *= .93; el.style.fontSize = s + 'px'; }
    };
    /* Erst mit der geladenen Schrift stimmen die Breiten, deshalb danach noch einmal messen */
    const ff = document.fonts; run(); if (ff && ff.ready) ff.ready.then(run); if (ff && ff.addEventListener) ff.addEventListener('loadingdone', run);
    addEventListener('resize', run); return () => { dead = true; removeEventListener('resize', run); if (ff && ff.removeEventListener) ff.removeEventListener('loadingdone', run); };
  }, [children, max, wide, slim, lines]);
  return <T ref={ref} class={'fit ' + (cls || '')} style={{ fontSize: max + 'px' }}>{children}</T>;
}

/* Plattenhülle: verdeckt mit Nummer, nach dem Aufdecken mit Cover */
export function Sleeve({ n, st, cv, cls, children }) {
  const [ok, setOk] = useState(false);
  useEffect(() => { setOk(false); if (!cv) return; const im = new Image(); im.onload = () => setOk(true); im.src = cv; return () => { im.onload = null; }; }, [cv]);
  const open = st === 'r';
  return <span class={`slv s-${st} ${cls || ''}`}>
    <i class="rec" aria-hidden="true" />
    <span class={'flip' + (open ? ' open' : '')}>
      <span class="face back"><em>{n}</em></span>
      <span class="face front">{ok ? <img src={cv} alt="" /> : <em>{n}</em>}</span>
    </span>{children}
  </span>;
}

/* Jahreszahl in der Schrift ihres Jahrzehnts; val erlaubt eine andere Zahl (Countdown) */
export function Year({ y, cls, val }) {
  const f = yearFont(y), s = String(val ?? y);
  if (f === 'px') return <svg class={'yr yr-00 ' + (cls || '')} viewBox={`0 0 ${s.length * 60 - 10} 70`} role="img" aria-label={s}><PixelYear year={s} size={10} gap={1.4} fill="currentColor" /></svg>;
  return <span class={`yr yr-${f === 'y90' ? '90' : decOf(y).key} ${cls || ''}`} style={f === 'y90' ? null : { fontFamily: f }}>{s}</span>;
}

/* Hintergrundmuster der sechs Welten, 1280 × 720 */
const PAT = {
  70: <g fill="none" stroke-width="44"><circle cx="-10" cy="740" r="640" stroke="#C9481B" /><circle cx="-10" cy="740" r="596" stroke="#F7994A" /><circle cx="-10" cy="740" r="552" stroke="var(--c1)" /><circle cx="-10" cy="740" r="508" stroke="var(--c2)" /></g>,
  80: <><defs><clipPath id="sun"><path d="M0 90H700V360H0ZM0 374H700V404H0ZM0 422H700V446H0ZM0 468H700V486H0ZM0 512H700V524H0ZM0 554H700V562H0Z" /></clipPath></defs><circle cx="282" cy="350" r="250" fill="var(--c1)" clip-path="url(#sun)" opacity=".9" /><g stroke="var(--c2)" stroke-width="2.5" opacity=".55"><path d="M0 604H1280M0 622H1280M0 648H1280M0 684H1280" />{Array.from({ length: 25 }, (_, i) => <path d={`M${640 + (i - 12) * 46} 604L${640 + (i - 12) * 190} 720`} />)}</g></>,
  90: <><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="13"><path d="M52 212l34-34 34 34 34-34 34 34 34-34" stroke="var(--c1)" /><path d="M1030 74c18-30 40 30 58 0s40 30 58 0 40 30 58 0" stroke="#fff" /><path d="M64 634c18-30 40 30 58 0s40 30 58 0" stroke="var(--c3)" /><path d="M1196 610l40 0 0-40" stroke="var(--c1)" /></g><path d="M432 118l74 22-56 54Z" fill="var(--c3)" /><path d="M476 616a44 44 0 0 1 88 0Z" fill="var(--c2)" /><circle cx="40" cy="430" r="30" fill="none" stroke="var(--c2)" stroke-width="13" /><path d="M1222 300l52 30-52 30Z" fill="var(--c2)" /><g fill="var(--c1)">{Array.from({ length: 20 }, (_, i) => <circle cx={534 + (i % 5) * 20} cy={350 + Math.floor(i / 5) * 20} r="4.5" />)}</g></>,
  '00': <><path d="M0 600C180 520 330 690 560 620S960 540 1280 650V720H0Z" fill="var(--deep)" opacity=".38" /><g>{[[80, 180, 64], [470, 120, 40], [30, 520, 90], [520, 470, 28], [1210, 160, 72], [1130, 80, 30], [1240, 420, 46], [420, 640, 54]].map(([x, y, r]) => <g><circle cx={x} cy={y} r={r} fill="#fff" opacity=".24" /><circle cx={x} cy={y} r={r - 3} fill="none" stroke="#fff" stroke-width="3" opacity=".6" /><path d={`M${x - r * .55} ${y - r * .2}a${r * .6} ${r * .6} 0 0 1 ${r * .42} -${r * .42}`} fill="none" stroke="#fff" stroke-width={r * .11} stroke-linecap="round" /></g>)}</g></>,
  10: <g><path d="M0 0L250 0 120 200Z" fill="var(--deep)" opacity=".35" /><path d="M0 0L120 200 0 330Z" fill="var(--deep)" opacity=".6" /><path d="M0 330L120 200 270 420Z" fill="var(--c2)" opacity=".55" /><path d="M120 200L250 0 420 170Z" fill="var(--c2)" opacity=".28" /><path d="M120 200L420 170 270 420Z" fill="var(--deep)" opacity=".2" /><path d="M0 330L270 420 0 600Z" fill="var(--deep)" opacity=".3" /><path d="M0 600L270 420 330 720 0 720Z" fill="var(--c2)" opacity=".34" /><path d="M270 420L560 560 330 720Z" fill="var(--deep)" opacity=".42" /><path d="M270 420L420 170 560 560Z" fill="var(--deep)" opacity=".12" /><path d="M1280 0V210L1130 0Z" fill="var(--deep)" opacity=".5" /><path d="M1130 0L1280 210 1010 120Z" fill="var(--c2)" opacity=".3" /><path d="M1280 720V520L1120 720Z" fill="var(--c1)" /></g>,
  20: <><defs>{[['b1', 'var(--c2)'], ['b2', 'var(--c1)'], ['b3', 'var(--c3)'], ['b4', '#FF5AA0']].map(([id, c]) => <radialGradient id={id}><stop offset="0" stop-color={c} /><stop offset=".45" stop-color={c} stop-opacity=".62" /><stop offset="1" stop-color={c} stop-opacity="0" /></radialGradient>)}</defs><circle cx="60" cy="640" r="420" fill="url(#b1)" /><circle cx="430" cy="90" r="300" fill="url(#b2)" opacity=".8" /><circle cx="1230" cy="690" r="430" fill="url(#b3)" opacity=".75" /><circle cx="1240" cy="40" r="300" fill="url(#b4)" opacity=".55" /></>,
  /* Rillen einer Schallplatte */
  xx: <><g fill="none" stroke="#FFF3DC" stroke-width="3">{Array.from({ length: 27 }, (_, i) => <circle cx="236" cy="330" r={208 + i * 38} stroke-opacity={i % 5 === 4 ? .2 : .075} />)}</g><path d="M236 330L1340 -80V220ZM236 330L-400 620 -60 960Z" fill="#FFF3DC" opacity=".045" /></>,
  /* Strahlen fürs Finale */
  fi: <g fill="var(--c1)">{Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2 + .1, b = a + .17; return <path d={`M640 330L${(640 + 1300 * Math.cos(a)).toFixed(0)} ${(330 + 1300 * Math.sin(a)).toFixed(0)}L${(640 + 1300 * Math.cos(b)).toFixed(0)} ${(330 + 1300 * Math.sin(b)).toFixed(0)}Z`} opacity={i % 2 ? .11 : .2} />; })}</g>
};
export function Pattern({ y, par = 'xMidYMid slice' }) { return <svg class="pat" viewBox="0 0 1280 720" preserveAspectRatio={par} aria-hidden="true">{PAT[decOf(y).key]}</svg>; }

/* Hintergrund mit Blende: die neue Welt wächst als Kreis über die alte */
export function Backdrop({ y, par, x = '50%', top = '40%', quick }) {
  const [cur, setCur] = useState(y), [old, setOld] = useState(null), t = useRef();
  if (decOf(cur) !== decOf(y)) { setOld(cur); setCur(y); clearTimeout(t.current); t.current = setTimeout(() => setOld(null), 950); }
  useEffect(() => { const c = decOf(y).bg; document.body.style.background = c; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = c; }, [y]);
  const layer = (yy, cls) => <div key={decOf(yy).key} class={'wld ' + cls} style={{ ...worldVars(decOf(yy)), '--x': x, '--y': top }}><Pattern y={yy} par={par} /></div>;
  return <div class="bd" aria-hidden="true">{old !== null && layer(old, '')}{layer(cur, old !== null ? 'wipe' + (quick ? ' quick' : '') : '')}</div>;
}

/* ---------- Uhr und Ablauf ---------- */
/* true, sobald die laufende Phase ms alt ist; zeichnet dann von selbst neu */
export function usePast(ms) {
  const s = g.S(), left = ms - g.elapsed(), [, f] = useState(0);
  useEffect(() => { if (left <= 0 || s.pz) return; const t = setTimeout(() => f(x => x + 1), left + 12); return () => clearTimeout(t); }, [s.n, s.ph, s.k, s.t0, s.pz, ms]);
  return left <= 0;
}
/* Wechselt die Ansicht genau unter dem Finger, soll der Tipp nicht gleich das Nächste auslösen: kurz nach jedem Wechsel zählt er nicht */
export function useGuard(k, ms = 600) { const r = useRef({}); if (r.current.k !== k) r.current = { k, t: performance.now() }; return f => () => { if (performance.now() - r.current.t >= ms) f(); }; }
/* true, sobald diese Ansicht ms alt ist, mit still sofort */
export const useAfter = (ms, still) => { const [on, set] = useState(!!still); useEffect(() => { if (still) return; const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, []); return on; };
/* Zeitleiste der laufenden Frage. Läuft ohne CSS-Animation, damit sie auch bei reduzierter Bewegung stimmt.
   Im gemütlichen Tempo erscheint sie erst in den letzten zehn Sekunden. */
const LATE = 10000;
export function Timer({ cls, onSec }) {
  const box = useRef(), bar = useRef(), num = useRef(), last = useRef(99);
  useEffect(() => {
    let t; const f = () => { const s = g.S(), run = s.ph === 'ask' && s.T, left = run ? Math.max(0, s.T - Math.max(0, g.elapsed())) : 0, sec = Math.ceil(left / 1000), quiet = g.cfg().slow && !(run && left <= LATE);
      if (box.current) box.current.style.opacity = quiet ? 0 : '';
      if (bar.current) bar.current.style.transform = `scaleX(${run ? Math.min(1, left / (g.cfg().slow ? Math.min(s.T, LATE) : s.T)) : s.ph === 'load' ? 1 : 0})`; /* nie breiter als der Bildschirm, auch solange sie unsichtbar ist */
      if (num.current) num.current.textContent = run && sec <= 5 && sec > 0 ? sec : '';
      if (run && sec !== last.current) { last.current = sec; if (onSec && sec <= 3 && sec > 0 && !s.pz) onSec(sec); } t = setTimeout(f, 90); };
    f(); return () => clearTimeout(t);
  }, []);
  return <div ref={box} class={'tm ' + (cls || '')} aria-hidden="true"><i ref={bar} /><b ref={num} /></div>;
}
/* Zählwerk: auf allen Geräten dieselbe Jahresfolge im selben Takt. 0 = steht */
export function useReel(q, onTick) {
  const w = useMemo(() => String(q.w || '').split(',').map(Number).filter(Boolean), [q.w]), get = () => calm() || !w.length ? -1 : reelAt(w, g.elapsed()), [i, setI] = useState(get), cur = useRef(i);
  useEffect(() => { if (cur.current < 0) return; let raf; const f = () => { const k = get(); if (k !== cur.current) { cur.current = k; setI(k); if (onTick) onTick(k < 0); } if (k >= 0) raf = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(raf); }, [q.w]);
  return i < 0 ? 0 : w[Math.min(i, w.length - 1)];
}
/* Eine Reihe Spielfiguren */
export const Toks = ({ ids, max = 8, pop, badge }) => <span class="toks">{ids.slice(0, max).map(id => <Token key={id} p={g.P(id)} cls={pop ? 'pop-in' : ''}>{badge && badge(id)}</Token>)}{ids.length > max && <b>+{ids.length - max}</b>}</span>;
/* Punkte, die sich hochzählen */
export function Count({ to, from = 0, ms = 900, fmt, on = true }) {
  const ref = useRef(), put = v => { if (ref.current) ref.current.textContent = fmt(v); };
  useLayoutEffect(() => { if (!on) { put(from); return; } if (calm() || from === to) { put(to); return; } let raf; const t0 = performance.now(); const f = n => { const u = Math.min(1, (n - t0) / ms), e = 1 - Math.pow(1 - u, 3); put(from + (to - from) * e); if (u < 1) raf = requestAnimationFrame(f); }; put(from); raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [to, on]);
  return <span ref={ref} />;
}

export function Qr({ text }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return <svg class="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} shape-rendering="crispEdges" role="img" aria-label="QR-Code zum Mitspielen"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill="#160E1E" /></svg>;
}

export function Seg({ value, options, onPick, label }) {
  return <div class="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{t}</button>)}</div>;
}

/* Blatt von unten */
export function Sheet({ title, onClose, children }) {
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <div class="shw" onClick={e => { if (e.target === e.currentTarget) onClose(); }}><section class="sheet" role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button type="button" class="x" aria-label="Schließen" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" /></svg></button></header><div class="shb">{children}</div></section></div>;
}
export const Toast = () => G.toast ? <div class="toast" role="status">{G.toast}</div> : null;

const I = { spk: <><path d="M3 9h4.200L13 4.200v15.600L7.200 15H3Z" /><path d="M16.300 8.700a4.800 4.800 0 0 1 0 6.600M19 6a8.600 8.600 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" /></>, mute: <><path d="M3 9h4.200L13 4.200v15.600L7.200 15H3Z" /><path d="M16.500 9.300l5 5.400M21.500 9.300l-5 5.400" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" /></>, play: <path d="M7 4.5v15l12.5-7.5Z" />, pause: <path d="M6 4.5h4.4v15H6ZM13.6 4.5H18v15h-4.4Z" />, again: <path d="M12 5V1.8L6.8 6.2 12 10.6V7.4a4.9 4.9 0 1 1-4.9 4.9H4.7A7.3 7.3 0 1 0 12 5Z" />, more: <><circle cx="5" cy="12" r="2.3" /><circle cx="12" cy="12" r="2.3" /><circle cx="19" cy="12" r="2.3" /></>, check: <path d="M4.5 12.8l4.7 4.7L19.7 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />, cross: <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" />, air: <><path d="M4 16.5V6.2C4 5 4.9 4 6.2 4h11.6C19 4 20 5 20 6.2v10.3h-3.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /><path d="M12 13l6 7.5H6Z" /></>, note: <path d="M9 17.6V5.4l11-2.2v11.9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />, next: <path d="M5 5l9 7-9 7ZM15.6 5H19v14h-3.4Z" />, go: <path d="M9 4.500l7.500 7.500L9 19.500" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round" />, up: <path d="M12 4l8.5 10h-5v6.5h-7V14h-5Z" />, down: <path d="M12 20L3.5 10h5V3.5h7V10h5Z" />, mic: <><rect x="8.4" y="2" width="7.2" height="12" rx="3.6" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></>, fire: <path d="M12.6 1.8c.7 3.6-3.9 5.6-3.9 9.4 0 .9.3 1.6.8 2.2-1.6-.4-2.5-1.7-2.4-3.6C5 11.7 4 13.8 4 15.9 4 19.7 7.5 22.5 12 22.5s8-2.8 8-7c0-5.3-4.7-7.3-7.400-13.7Z" />, lock: <><rect x="4.5" y="10" width="15" height="11" rx="2.4" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.6" /></>, app: <><rect x="5" y="2" width="14" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2.4" /><path d="M12 7v7M9 11.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></>, share: <path d="M12 15V3.5M8 7l4-3.8L16 7M7 10.5H5.5v10h13v-10H17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" /> };
export const Icon = ({ n }) => <svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{I[n]}{n === 'note' && <><circle cx="6.4" cy="17.8" r="3" /><circle cx="17.4" cy="15.4" r="3" /></>}</svg>;
