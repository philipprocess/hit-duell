/* Songliste, Rundenplan und Bewertung der Tipps */
import { shuffle } from './util.js';
export let SONGS = null, YEARS = [];
export const BYID = {};
export const N_SONGS = 4, GUESS_PTS = 0.5;
export async function loadSongs() {
  const r = await fetch('songs.json?v=4'); if (!r.ok) throw new Error('Songliste: Fehler ' + r.status);
  const raw = await r.json(), S = {};
  for (const [y, arr] of Object.entries(raw)) S[y] = arr.map(([id, t, a, p, dz]) => (BYID[id] = { id, t, a, p, dz, y: +y }));
  SONGS = S; YEARS = Object.keys(S).map(Number).sort((a, b) => a - b);
}
/* Kurzer Titel ohne Zusätze wie „- Radio Edit“ oder „(feat. …)“ */
export const shortTitle = t => { const b = t.replace(/\s*[([](feat|with|ft)\.?\s[^)\]]*[)\]]/i, '').split(/ - /)[0].trim(); return b || t; };
/* Für enge Stellen: lange Klammerzusätze weglassen */
export const tinyTitle = t => { const s = shortTitle(t); return s.length > 28 && / [([]/.test(s) ? s.split(/ [([]/)[0] : s; };

export function buildPlan(n) {
  const used = new Set(), plan = [];
  while (plan.length < n) {
    const pass = shuffle(YEARS.slice()).slice(0, Math.min(YEARS.length, n - plan.length));
    if (!pass.length) break;
    let added = 0;
    for (const y of pass) {
      const pool = SONGS[y].filter(s => !used.has(s.id));
      if (pool.length < N_SONGS) continue;
      const span = Math.min(pool.length, 10), maxStart = pool.length - span;
      const start = Math.floor(Math.pow(Math.random(), 2) * (maxStart + 1));
      let pick = [];
      for (let k = 0; k < 25; k++) { pick = shuffle(pool.slice(start, start + span)).slice(0, N_SONGS); if (new Set(pick.map(s => s.p)).size === N_SONGS) break; }
      pick.forEach(s => used.add(s.id));
      plan.push({ y, s: pick.map(s => s.id) }); added++;
    }
    if (!added) break;
  }
  /* Nie zweimal hintereinander dasselbe Jahrzehnt, wenn es sich vermeiden lässt */
  const out = plan.slice(0, n);
  for (let i = 1; i < out.length; i++) {
    const dec = q => Math.floor(q.y / 10);
    if (dec(out[i]) === dec(out[i - 1])) { const j = out.findIndex((q, k) => k > i && dec(q) !== dec(out[i - 1])); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  }
  return out;
}
export const rankOf = ids => ids.slice().sort((a, b) => BYID[b].p - BYID[a].p);
export const orderIdx = q => rankOf(q.s).map(id => q.s.indexOf(id));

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
