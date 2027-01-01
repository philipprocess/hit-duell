/* Kleine Helfer */
export const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
export const params = new URLSearchParams(location.search);
/* Auf GitHub Pages öffnet sich der Ordner von selbst. Auf einem Spiegel-Server muss „index.html“ in Einladungslink und QR-Code stehen bleiben. */
export const HOME = /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);
export const PATH = HOME ? location.pathname.replace(/index\.html$/, '') : location.pathname;
export const LOCAL = !window.FIREBASE_CONFIG || params.get('local') === '1';
export const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
export const fmt = m => m >= 1000 ? (m / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Mrd.' : Math.round(m).toLocaleString('de-DE') + ' Mio.';
export const fp = n => Math.round(n || 0).toLocaleString('de-DE');
export const punkte = n => fp(n) + (Math.round(n || 0) === 1 ? ' Punkt' : ' Punkte');
export const punkten = n => fp(n) + (Math.round(n || 0) === 1 ? ' Punkt' : ' Punkten');
export const plus = n => (n < 0 ? '−' : '+') + fp(Math.abs(n));
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const at = (o, ...k) => { for (const x of k) { if (o == null) return undefined; o = o[x]; } return o; };
export const liste = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];
/* Bewegung: Maßgeblich ist die Einstellung des Geräts. Wer Animationen dort abgeschaltet hat, kann sie hier bewusst einschalten. */
export const osCalm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
let motion = ls.get('hd-motion') === '1';
export const calm = () => osCalm() && !motion;
const markMotion = () => document.documentElement.classList.toggle('motion', motion);
export const setMotion = on => { motion = !!on; if (on) ls.set('hd-motion', '1'); else ls.del('hd-motion'); markMotion(); };
markMotion();
