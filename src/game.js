/* Spielzustand und Ablauf. G ist der eine gemeinsame Zustand, change() zeichnet neu. */
import { ls, params, LOCAL, rid, at } from './util.js';
import { store } from './store.js';
import { BYID, N_SONGS, GUESS_PTS, buildPlan, orderIdx, judge } from './songs.js';

let pid0 = ls.get('hd-pid'); if (!pid0) { pid0 = rid(12); ls.set('hd-pid', pid0); }
if (/^[a-z0-9]{4,16}$/.test(params.get('pid') || '')) pid0 = params.get('pid');
export const pid = pid0;

export const G = { ready: false, fatal: '', code: null, room: null, isHost: false, tv: false, view: 'home', link: true, toast: '', first: true };
let paint = () => {};
export const onChange = f => { paint = f; };
export const change = () => paint();
let toastT = null;
export function toast(msg, ms = 2800) { G.toast = msg; change(); clearTimeout(toastT); toastT = setTimeout(() => { G.toast = ''; change(); }, ms); }

/* ---------- Lesen ---------- */
export const meta = () => G.room.meta;
export const R = () => G.room.meta.round;
export const Q = () => at(G.room, 'plan', R());
export const songSt = i => at(G.room, 'songs', R(), i) || {};
export const guessesFor = i => at(G.room, 'guesses', R(), i) || {};
export const gresFor = i => at(G.room, 'gres', R(), i) || {};
export const parseRank = s => s ? String(s).split(',').filter(x => x !== '').map(Number) : [];
export const rankOfPlayer = (id, r = R()) => parseRank(at(G.room, 'ranks', r, id));
export const players = () => Object.entries((G.room && G.room.players) || {}).filter(([, p]) => p && p.name).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
export const ranked = () => players().sort((a, b) => (b[1].score || 0) - (a[1].score || 0) || (a[1].joined || 0) - (b[1].joined || 0));
export const me = () => at(G.room, 'players', pid);
export const allRevealed = () => !!Q() && Q().s.every((_, i) => songSt(i).rv);
export const rankDone = id => rankOfPlayer(id).length === N_SONGS;
export const allSorted = () => { const a = players(); return a.length > 0 && allRevealed() && a.every(([id]) => rankDone(id)); };
export const hasGuess = (i, id) => { const g = guessesFor(i)[id]; return !!(g && (g.t || g.a)); };
/* Welcher Song ist gerade dran: der zuletzt gestartete */
export function currentSong() { let best = -1, t = 0; if (!Q()) return -1; Q().s.forEach((_, i) => { const l = songSt(i).last; if (l && l > t) { t = l; best = i; } }); return best; }
export const nextSong = () => Q() ? Q().s.findIndex((_, i) => !songSt(i).p && !songSt(i).rv) : -1;
export function guessPts(id, r = R()) { let g = 0; for (let i = 0; i < N_SONGS; i++) { const x = at(G.room, 'gres', r, i, id); if (x) g += GUESS_PTS * ((x.t || 0) + (x.a || 0)); } return g; }
export const lastOf = p => p.last && p.last.r === R() ? p.last : null;
export const gained = p => { const l = lastOf(p); return l ? l.hits + l.bonus + l.guess : 0; };
/* Plätze mit Gleichstand: 1, 1, 3 … */
export function places(list = ranked()) { let place = 0, prev = null; return list.map(([id, p], i) => { if (p.score !== prev) { place = i + 1; prev = p.score; } return { id, p, place }; }); }
export const tvOn = () => Object.keys((G.room && G.room.tv) || {}).length > 0;
export const tvSound = () => Object.values((G.room && G.room.tv) || {}).some(t => t && t.snd);

/* ---------- Auszeichnungen über das ganze Spiel ---------- */
export function awards() {
  const ps = players(); if (ps.length < 2) return [];
  const st = {}; ps.forEach(([id]) => { st[id] = { ear: 0, rank: 0, perfect: 0, title: 0, artist: 0 }; });
  const plan = G.room.plan || [], lastR = R();
  plan.forEach((q, r) => {
    if (r > lastR || !q) return;
    const ord = orderIdx(q);
    ps.forEach(([id]) => {
      for (let i = 0; i < N_SONGS; i++) { const x = at(G.room, 'gres', r, i, id); if (x) { st[id].title += x.t || 0; st[id].artist += x.a || 0; st[id].ear += (x.t || 0) + (x.a || 0); } }
      const mr = rankOfPlayer(id, r), hits = ord.filter((x, k) => mr[k] === x).length; st[id].rank += hits; if (hits === N_SONGS) st[id].perfect++;
    });
  });
  const best = k => { const top = Math.max(...ps.map(([id]) => st[id][k])); return top > 0 ? { top, who: ps.filter(([id]) => st[id][k] === top).map(([id, p]) => ({ id, p })) } : null; };
  const out = [], add = (k, name, txt) => { const b = best(k); if (b && b.who.length <= 3) out.push({ k, name, who: b.who, txt: txt(b.top) }); };
  add('ear', 'Goldenes Ohr', n => `${n}-mal Titel oder Interpret erkannt`);
  add('rank', 'Chart-Profi', n => `${n} ${n === 1 ? 'Song' : 'Songs'} auf dem richtigen Platz`);
  add('perfect', 'Perfekte Runde', n => n === 1 ? 'einmal alle vier richtig sortiert' : `${n}-mal alle vier richtig sortiert`);
  return out;
}

/* ---------- Raum betreten und verlassen ---------- */
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => CODE_CH[b % CODE_CH.length]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const keep = () => (LOCAL ? '&local=1' : '') + (params.get('pid') ? '&pid=' + params.get('pid') : '') + (params.get('now') ? '&now=' + params.get('now') : '');
export const joinUrl = () => location.origin + location.pathname.replace(/index\.html$/, '') + '?r=' + G.code + (LOCAL ? '&local=1' : '');
export const tvUrl = () => location.origin + location.pathname.replace(/index\.html$/, '') + '?tv=1&r=' + G.code + (LOCAL ? '&local=1' : '');
const setUrl = q => history.replaceState(null, '', location.pathname + (q ? '?' + q.replace(/^&/, '') : ''));

function freeColor(ps) { const used = new Set(Object.values(ps || {}).map(p => p && p.c)); for (let i = 0; i < 12; i++) if (!used.has(i)) return i; return Math.floor(Math.random() * 12); }

export async function createRoom({ name, av, rounds }) {
  let c; for (let i = 0; i < 8; i++) { c = newCode(); if (!(await store.exists(c))) break; }
  const data = { meta: { host: pid, status: 'lobby', rounds: rounds || 10, round: 0, bonus: 2, created: Date.now(), v: 4 }, players: {} };
  if (name) data.players[pid] = { name, av: av || '', c: 0, score: 0, on: true, joined: Date.now() };
  await store.create(c, data); enter(c);
}
export async function joinRoom(c, name, av) {
  const room = await store.get(c); if (!room || !room.meta) throw new Error('Diesen Raum gibt es nicht. Prüf den Code auf dem Fernseher oder beim Admin.');
  const old = at(room, 'players', pid) || {}, others = { ...(room.players || {}) }; delete others[pid];
  await store.update(c, { ['players/' + pid]: { name, av: av || '', c: old.c ?? freeColor(others), score: old.score || 0, on: true, joined: old.joined || Date.now(), last: old.last || null } });
  enter(c);
}
let unwatch = null, stopPres = null, stopTv = null;
const stopPresence = () => { if (stopPres) { try { stopPres(); } catch (e) {} stopPres = null; } };
export function enter(c) {
  G.code = c; G.room = null; let pres = false, n = 0; setUrl('r=' + c + keep());
  if (unwatch) unwatch();
  unwatch = store.watch(c, v => {
    if (!v || !v.meta) { goHome(G.isHost ? '' : 'Der Admin hat das Spiel beendet.'); return; }
    G.room = v; G.isHost = v.meta.host === pid; G.first = ++n === 1; /* erste Antwort nach dem Laden: nichts nachspielen */
    const inRoom = !!at(v, 'players', pid, 'name');
    if (!pres && inRoom) { pres = true; stopPres = store.presence(c, pid); }
    if (pres && !inRoom) { pres = false; stopPresence(); }
    if (G.isHost) hostTick();
    change();
  }, e => { G.fatal = 'Verbindung zum Spiel fehlgeschlagen: ' + e.message; change(); });
}
export function enterTv(c) {
  G.tv = true; G.code = c; G.room = null; setUrl('tv=1&r=' + c + keep());
  const id = rid(8); G.tvId = id; let n = 0;
  if (unwatch) unwatch();
  unwatch = store.watch(c, v => {
    if (!v || !v.meta) { G.room = null; G.tvEnded = true; if (stopTv) { try { stopTv(); } catch (e) {} stopTv = null; } change(); return; }
    G.room = v; G.first = ++n === 1; if (!stopTv) { stopTv = () => {}; stopTv = store.tvPresence(c, id, { on: true, snd: false }); }
    change();
  }, e => { G.fatal = 'Verbindung zum Spiel fehlgeschlagen: ' + e.message; change(); });
}
export const tvSay = patch => { if (!G.code || !G.tvId) return; const p = {}; for (const k in patch) p['tv/' + G.tvId + '/' + k] = patch[k]; store.update(G.code, p); };
export function goHome(msg) {
  if (unwatch) unwatch(); unwatch = null; stopPresence(); if (stopTv) { try { stopTv(); } catch (e) {} stopTv = null; }
  clearTimeout(revealT); revealT = null;
  Object.assign(G, { code: null, room: null, isHost: false, tv: false, tvEnded: false, view: 'home' }); params.delete('r'); params.delete('tv');
  setUrl(keep()); change(); if (msg) toast(msg, 4000);
}
export async function leaveGame() { const c = G.code, r = at(G.room, 'meta', 'round') || 0; stopPresence(); try { await store.update(c, { ['players/' + pid]: null, ['ranks/' + r + '/' + pid]: null }); } catch (e) {} goHome('Du hast das Spiel verlassen.'); }
export async function endGame() { const c = G.code; if (unwatch) unwatch(); unwatch = null; try { await store.remove(c); } catch (e) { toast('Beenden hat nicht geklappt: ' + e.message); return; } goHome('Spiel beendet.'); }
export const removePlayer = id => store.update(G.code, { ['players/' + id]: null, ['ranks/' + R() + '/' + id]: null });
export const setMeta = patch => { const p = {}; for (const k in patch) p['meta/' + k] = patch[k]; return store.update(G.code, p); };

/* ---------- Ablauf (steuert nur der Admin) ---------- */
const RESET = { votes: null, shown: null, songs: null, guesses: null, gres: null, ranks: null };
export async function startGame() {
  const plan = buildPlan(meta().rounds);
  const patch = { 'meta/status': 'question', 'meta/round': 0, 'meta/rounds': plan.length, 'meta/started': Date.now(), plan, ...RESET };
  for (const id of Object.keys(G.room.players || {})) { patch['players/' + id + '/score'] = 0; patch['players/' + id + '/last'] = null; }
  await store.update(G.code, patch);
}
export function markPlaying(i) { const st = songSt(i), now = store.serverNow(); return store.update(G.code, { ['songs/' + R() + '/' + i + '/p']: st.p || now, ['songs/' + R() + '/' + i + '/last']: now, 'meta/stop': null }); }
export const markStopped = () => store.update(G.code, { 'meta/stop': store.serverNow() });
export const lastCall = i => store.update(G.code, { ['songs/' + R() + '/' + i + '/fl']: store.serverNow() });
export async function revealSong(i, extra) {
  const r = R(), q = Q(), s = BYID[q.s[i]], g = guessesFor(i), now = store.serverNow(), base = 'songs/' + r + '/' + i + '/', patch = { [base + 'rv']: now };
  if (songSt(i).rv) return;
  if (!songSt(i).p) { patch[base + 'p'] = now; patch[base + 'last'] = now; }
  if (extra && extra.cv) patch[base + 'cv'] = extra.cv;
  if (extra && extra.lk) patch[base + 'lk'] = extra.lk;
  for (const [id, p] of players()) {
    const res = judge(g[id], s); patch['gres/' + r + '/' + i + '/' + id] = res;
    const add = GUESS_PTS * (res.t + res.a); if (add) patch['players/' + id + '/score'] = (p.score || 0) + add;
  }
  await store.update(G.code, patch);
}
export const at_ = (r, i) => !!at(G.room, 'songs', r, i);
export const addCover = (r, i, x) => store.update(G.code, { ['songs/' + r + '/' + i + '/cv']: x.cv || null, ['songs/' + r + '/' + i + '/lk']: x.lk || null });
export async function toggleRes(i, id, k) {
  const cur = gresFor(i)[id] || { t: 0, a: 0 }, nv = cur[k] ? 0 : 1, p = G.room.players[id]; if (!p) return;
  await store.update(G.code, { ['gres/' + R() + '/' + i + '/' + id + '/' + k]: nv, ['players/' + id + '/score']: (p.score || 0) + (nv ? GUESS_PTS : -GUESS_PTS) });
}
export async function tapRank(i) {
  if (meta().status !== 'question' || !songSt(i).rv) return;
  let cur = rankOfPlayer(pid); cur = cur.includes(i) ? cur.filter(x => x !== i) : cur.concat(i);
  await store.update(G.code, { ['ranks/' + R() + '/' + pid]: cur.length ? cur.join(',') : null });
}
export const clearRank = () => store.update(G.code, { ['ranks/' + R() + '/' + pid]: null });
export const saveGuess = (r, i, t, a) => store.update(G.code, { ['guesses/' + r + '/' + i + '/' + pid]: { t: t.slice(0, 80), a: a.slice(0, 80) } });

/* Aufgelöst wird erst, wenn alle fertig sortiert haben – mit 3 Sekunden Puffer zum Umentscheiden */
let revealing = false, revealT = null; const REVEAL_DELAY = 3000;
export function hostTick() {
  const ready = meta().status === 'question' && allSorted();
  if (!ready) { clearTimeout(revealT); revealT = null; return; }
  if (revealT || revealing) return;
  const r = R();
  revealT = setTimeout(async () => { revealT = null; if (G.room && meta().status === 'question' && R() === r && allSorted() && !revealing) { revealing = true; try { await resolveRound(); } finally { revealing = false; } } }, REVEAL_DELAY);
}
async function resolveRound() {
  const r = R(), ord = orderIdx(Q()), bonus = meta().bonus ?? 2, patch = { 'meta/status': 'reveal', 'meta/stop': store.serverNow() };
  for (const [id, p] of players()) {
    const mr = rankOfPlayer(id), hits = ord.filter((x, k) => mr[k] === x).length, b = hits === N_SONGS ? bonus : 0;
    patch['players/' + id + '/score'] = (p.score || 0) + hits + b;
    patch['players/' + id + '/last'] = { r, hits, bonus: b, guess: guessPts(id) };
  }
  await store.update(G.code, patch);
}
export async function nextRound() { const m = meta(); if (m.round + 1 >= m.rounds) await setMeta({ status: 'final', stop: store.serverNow() }); else await setMeta({ status: 'question', round: m.round + 1, stop: null }); }
/* Früher Schluss: ganze Runden zählen, eine angefangene Runde nicht für die Auszeichnungen */
export const finishNow = () => setMeta({ status: 'final', stop: store.serverNow() });
export const backToLobby = () => store.update(G.code, { 'meta/status': 'lobby', 'meta/round': 0, plan: null, ...RESET });
