/* global SONGS_V */
/* Songliste und Bewertung getippter Antworten */
export let SONGS = null, YEARS = [];
export const BYID = {};
export async function loadSongs() {
  const r = await fetch('songs.json?v=' + SONGS_V); if (!r.ok) throw new Error('Songliste: Fehler ' + r.status);
  const raw = await r.json(), S = {};
  for (const [y, arr] of Object.entries(raw)) S[y] = arr.map(([id, t, a, p, dz, k, am]) => (BYID[id] = { id, t, a, p, dz, am: am || 0, y: +y, f: +(k || '2p')[0], k: (k || '2p')[1] }));
  SONGS = S; YEARS = Object.keys(S).map(Number).sort((a, b) => a - b);
}
/* Kurzer Titel ohne Zusätze wie „- Radio Edit“ oder „(feat. …)“ */
export const shortTitle = t => { const b = t.replace(/\s*[([](feat|with|ft)\.?\s[^)\]]*[)\]]/i, '').split(/ - /)[0].trim(); return b || t; };
/* Für enge Stellen: lange Klammerzusätze weglassen */
export const tinyTitle = t => { const s = shortTitle(t); return s.length > 28 && / [([]/.test(s) ? s.split(/ [([]/)[0] : s; };

/* Interpreten: doppelte Nennungen zusammenfassen, für Antwortknöpfe bei drei und mehr nur der erste */
const WHOLE = ['Earth, Wind & Fire', 'Grover Washington, Jr.', 'Tyler, The Creator'];
const names = a => { const w = WHOLE.find(k => a.startsWith(k)); let n = (w ? [w, ...a.slice(w.length).split(',')] : a.split(',')).map(x => x.trim()).filter(Boolean); n = n.filter((x, i) => n.indexOf(x) === i); return n.filter(x => !n.some(y => y !== x && !WHOLE.includes(y) && y.split(/ & | and /).includes(x))); };
export const fullArtist = a => names(a).join(', ');
export const shortArtist = a => { const n = names(a); return n.length < 3 ? n.join(', ') : n[0]; };

const STOP = new Set(['the', 'a', 'an', 'and', 'und', 'der', 'die', 'das', 'feat', 'ft', 'with', 'of', 'de', 'la', 'el', 'le', 'von', 'vs']);
const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eins: '1', zwei: '2', drei: '3', vier: '4', funf: '5', fuenf: '5', sechs: '6', sieben: '7', acht: '8', neun: '9', zehn: '10' };
export function gnorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/\$/g, 's').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => NUM[w] || w).join(' '); }
function lev(a, b) { if (a === b) return 0; const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
const tokEq = (x, y) => x === y || (x.length >= 4 && y.length >= 4 && lev(x, y) <= 1) || (x.length >= 8 && y.length >= 8 && lev(x, y) <= 2);
export function fuzzyMatch(guess, target, minCover) {
  const g = gnorm(guess), t = gnorm(target); if (!g || !t) return false;
  if (g === t || g.replace(/ /g, '') === t.replace(/ /g, '')) return true;
  const L = Math.max(g.length, t.length); if (L >= 4 && 1 - lev(g, t) / L >= 0.8) return true;
  const gs = g.split(' ').filter(w => !STOP.has(w)), ts = t.split(' ').filter(w => !STOP.has(w));
  if (!gs.length || !ts.length) return false;
  if (!gs.every(w => ts.some(x => tokEq(w, x)))) return false;
  return ts.filter(x => gs.some(w => tokEq(w, x))).length / ts.length >= minCover;
}
/* Auch der Klammerzusatz zählt („Everybody Dance Now“), solange er kein Versionshinweis ist */
const titleTargets = t => { const extra = (t.match(/[([]([^)\]]+)[)\]]/g) || []).map(x => x.slice(1, -1)).filter(x => !/\b(feat|ft|with|remix|mix|version|edit|remaster|remastered|from|live|soundtrack|ver)\b/i.test(x)); return [...new Set([t.split(/ - | \(| \[/)[0], shortTitle(t), t, ...extra])]; };
const artistTargets = a => [...new Set([a, ...a.split(/,|&| feat\.?| ft\.?| x | and | with /i).map(s => s.trim()).filter(Boolean)])];
export function judge(g, song) {
  if (!g) return { t: 0, a: 0 };
  return { t: titleTargets(song.t).some(x => fuzzyMatch(g.t, x, 0.7)) ? 1 : 0, a: artistTargets(song.a).some(x => fuzzyMatch(g.a, x, 0.5)) ? 1 : 0 };
}
