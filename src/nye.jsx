/* Silvester: Countdown auf dem Fernseher, um Mitternacht Feuerwerk. Nur am 31.12. ab Mittag bis 1.1., 3 Uhr.
   Zum Ausprobieren: ?now=2026-12-31T23:58:40 an die Adresse hängen. */
import { useEffect, useState } from 'preact/hooks';
import { params } from './util.js';
import { store } from './store.js';
import { G, me } from './game.js';
import { decOf, DECADES } from './decades.js';
import { Pattern, Year, worldVars } from './ui.jsx';
import { fx } from './fx.js';
import { play } from './sfx.js';

const fake = params.get('now') ? Date.parse(params.get('now')) - Date.now() : 0;
export const now = () => (store ? store.serverNow() : Date.now()) + (fake || 0);
/* Millisekunden bis Mitternacht (negativ: schon neues Jahr), null außerhalb von Silvester */
export function toMidnight() {
  const d = new Date(now()), m = d.getMonth(), day = d.getDate(), h = d.getHours();
  if (m === 11 && day === 31 && h >= 12) return new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime();
  if (m === 0 && day === 1 && h < 3) return new Date(d.getFullYear(), 0, 1).getTime() - d.getTime();
  return null;
}
export const isNye = () => toMidnight() !== null;
const wanted = () => !(G.room && G.room.meta && G.room.meta.nye === false);
export const newYear = () => new Date(now() + 12 * 36e5).getFullYear();

export function NyeClock() {
  const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f(x => x + 1), 1000); return () => clearInterval(t); }, []);
  const left = toMidnight(); if (left === null || left < 0 || !wanted()) return null;
  const s = Math.ceil(left / 1000), p = n => String(n).padStart(2, '0');
  return <span class="nyc"><small>bis {newYear()}</small><b>{Math.floor(s / 3600)}:{p(Math.floor(s / 60) % 60)}:{p(s % 60)}</b></span>;
}
/* Letzte Minute und Mitternacht, füllt den Fernseher */
export function NyeShow() {
  const [, f] = useState(0), [gone, setGone] = useState(false);
  useEffect(() => { let t; const tick = () => { f(x => x + 1); t = setTimeout(tick, 1000 - now() % 1000 + 12); }; tick(); return () => clearTimeout(t); }, []);
  const left = toMidnight(), s = left === null ? null : Math.ceil(left / 1000), show = s !== null && s <= 60 && s > -80 && wanted() && !gone;
  useEffect(() => { if (!show) return; if (s > 0 && s <= 10) play.beep(false); if (s === 0) { play.beep(true); play.cheer(5, .3); fx.colors(['#FFC933', '#FF62B8', '#4FE3FF', '#FFFFFF', '#FF8A1F', '#B9A3FF']); fx.fireworks(76000); fx.sides(90); } }, [s, show]);
  if (!show) return null;
  /* Die letzten zehn Sekunden springen durch die Jahrzehnte */
  if (s > 0 && s <= 10) { const y = DECADES[(10 - s) % 6], d = decOf(y); return <div class="nye" style={{ ...worldVars(d), background: d.bg, color: d.ink }}><Pattern y={y} /><Year y={y} val={s} key={s} /></div>; }
  return <div class={'nye' + (s <= 0 ? ' bang' : '')} onClick={() => { if (s <= 0) { setGone(true); fx.stop(); } }}>
    {s > 0 ? <><p>Gleich ist {newYear()}.</p><strong key={s}>{s}</strong></> : <><strong>{newYear()}</strong><p>Frohes neues Jahr!</p></>}
  </div>;
}
/* Handys feiern kurz mit */
export function NyePhone() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const left = toMidnight(); if (left === null || left <= 0 || left > 12 * 36e5) return; let b;
    const a = setTimeout(() => { setOn(true); fx.fireworks(9000, true); b = setTimeout(() => setOn(false), 9000); }, left); return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (!on) return null; const p = G.room && me();
  return <div class="nyp" role="status" onClick={() => setOn(false)}><strong>{newYear()}</strong><p>Frohes neues Jahr{p ? ', ' + p.name : ''}!</p></div>;
}
