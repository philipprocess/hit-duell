/* Spielzustand und Ablauf. G ist der eine gemeinsame Zustand, change() zeichnet neu.
   Das Gerät des Admins ist der Taktgeber: Es schaltet die Phasen weiter und wertet aus, alle anderen zeigen nur an.
   Phasen: intro → (gold) → je Schritt load → ask → show → table → nächste Runde */
import { ls, params, LOCAL, rid, at, PATH, calm } from './util.js';
import { store } from './store.js';
import { BYID } from './songs.js';
import * as ru from './rounds.js';
import { M } from './mstate.js';

let pid0 = ls.get('hd-pid'); if (!pid0) { pid0 = rid(12); ls.set('hd-pid', pid0); }
if (/^[a-z0-9]{4,16}$/.test(params.get('pid') || '')) pid0 = params.get('pid');
export const pid = pid0;
const INST = rid(6); /* dieses Fenster */

export const G = { ready: false, fatal: '', code: null, room: null, isHost: false, tv: false, view: 'home', link: true, toast: '', first: true, tap: false, mute: false, ton: false, duo: false };
/* Diese Seite ist nur das Bühnenbild neben den Antworten, siehe Stage in main.jsx */
export const INSET = params.get('mit') === '1';
let paint = () => {};
export const onChange = f => { paint = f; };
export const change = () => paint();
let toastT = null;
export function toast(msg, ms = 2800) { G.toast = msg; change(); clearTimeout(toastT); toastT = setTimeout(() => { G.toast = ''; change(); }, ms); }
export const now = () => store ? store.serverNow() : Date.now();

/* ---------- Einstellungen ---------- */
export const CFG0 = { v: 2, dec: [1980, 1990, 2000, 2010, 2020], lvl: 1, len: 24, slow: 1, far: 0, off: [] };
/* Ältere gespeicherte Einstellungen behalten Jahrzehnte, Stufe und Minispiele, bekommen aber die neuen Längen und das ruhige Tempo */
const clean = c => ({ ...CFG0, ...c, ...(c && c.v === 2 ? null : { v: 2, len: CFG0.len, slow: CFG0.slow }), dec: Array.isArray(c && c.dec) && c.dec.length ? c.dec : CFG0.dec, off: Array.isArray(c && c.off) ? c.off : [] });
const parse = s => { try { return clean(JSON.parse(s)); } catch (e) { return clean({}); } };
let cfgS = null, cfgV = null;
export const cfg = () => { const s = at(G.room, 'meta', 'cfg') || ''; if (s !== cfgS) { cfgS = s; cfgV = parse(s); } return cfgV; };
export const savedCfg = () => parse(ls.get('hd-cfg') || '');
/* „Jeder zu Hause“ gilt nur für diesen Raum. Sonst dröhnten beim nächsten Abend im selben Zimmer alle Handys. */
export function setCfg(patch) { const c = clean({ ...cfg(), ...patch }); ls.set('hd-cfg', JSON.stringify({ ...c, far: 0 })); return setMeta({ cfg: JSON.stringify(c) }); }
/* Jeder zu Hause: Alle sind im Call, und die Musik läuft auf jedem Gerät gleichzeitig */
export const far = () => !!G.room && !!cfg().far;

/* ---------- Lesen ---------- */
export const meta = () => G.room.meta;
export const S = () => (G.room && G.room.g) || {};
export const N = () => S().n || 0;
export const Q = (n = N()) => at(G.room, 'h', n);
export const hist = () => { const h = (G.room && G.room.h) || {}; return Object.keys(h).map(Number).sort((a, b) => a - b).map(k => h[k]).filter(Boolean); };
export const players = () => Object.entries((G.room && G.room.players) || {}).filter(([, p]) => p && p.name).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
export const ranked = () => players().sort((a, b) => (b[1].score || 0) - (a[1].score || 0) || (a[1].joined || 0) - (b[1].joined || 0));
export const P = id => at(G.room, 'players', id) || { name: '?', c: 0 };
export const me = () => at(G.room, 'players', pid);
export const env = () => { const c = cfg(), ids = players().map(([id]) => id); return { lvl: c.lvl, slow: !!c.slow, n: ids.length, ids }; };
export const step = (k = S().k || 0) => Q() ? ru.stepOf(Q(), k, env()) : null;
export const ans = (k = S().k || 0, n = N()) => at(G.room, 'an', n, k) || {};
export const res = (k = S().k || 0, n = N()) => at(G.room, 'rs', n, k) || {};
export const allRes = (n = N()) => at(G.room, 'rs', n) || {};
export const sum = (n = N()) => at(G.room, 'sm', n) || {};
export const cover = id => at(G.room, 'cv', id) || '';
export const on = id => P(id).on !== false;
/* Wer antworten soll, und wer davon noch fehlt (wer offline ist, hält niemanden auf) */
export const expected = (sp = step()) => sp ? (sp.who || env().ids).filter(id => at(G.room, 'players', id, 'name')) : [];
export const missing = () => { const a = ans(); return expected().filter(id => on(id) && !a[id]); };
export const mineToDo = (sp = step()) => !!me() && !!sp && (!sp.who || sp.who.includes(pid));
export const jokerOf = id => at(G.room, 'jk', id);
export const jokerNow = id => jokerOf(id) === N();
/* Ein Joker je Halbzeit */
export const jokerFree = id => { const j = jokerOf(id), h = ru.halfOf(S().N || 0); return j == null || (h > 0 && N() >= h && j < h); };
/* Ist nach dieser Runde Halbzeit? */
export const halftime = (n = N()) => ru.halfOf(S().N || 0) === n + 1;
export const factor = (id, n = N()) => { const j = jokerOf(id) === n, q = Q(n) || {}; return j && q.gold ? 3 : j || q.gold ? 2 : 1; };
export const elapsed = () => { const s = S(); return (s.pz || now()) - (s.t0 || 0); };
/* Welche Farbwelt gilt: geheime Jahre bleiben bis zur Auflösung neutral */
export function worldYear() {
  const s = S(), q = Q(); if (!q) return 1985;
  if (q.g === 'finale') return 1; if (s.ph === 'intro' && !calm() && elapsed() < ru.REEL_MS) { const o = Q(N() - 1); return N() > 0 && o ? (o.y || BYID[o.s[o.s.length - 1]].y) : 0; }
  if (q.g !== 'jahr') return q.y; if (s.ph === 'show') return BYID[step().song].y; if (s.ph === 'table') return BYID[q.s[q.s.length - 1]].y; return 0;
}
/* Plätze mit Gleichstand: 1, 1, 3 … */
export function places(list = ranked()) { let place = 0, prev = null; return list.map(([id, p], i) => { if ((p.score || 0) !== prev) { place = i + 1; prev = p.score || 0; } return { id, p, place }; }); }
export const tvs = () => Object.keys((G.room && G.room.tv) || {}).length > 0;
/* Zu Hause sieht jeder nur sein eigenes Gerät: Ein Handy zeigt alles selbst, am Computer steht die Bühne direkt daneben */
export const tvOn = () => far() ? G.duo : tvs();
export const look = () => G.duo ? 'Schau auf die Bühne.' : 'Schaut auf den Fernseher.';
export const tvSound = () => !far() && Object.values((G.room && G.room.tv) || {}).some(t => t && t.snd);
/* Welches Gerät macht die Musik? Ohne freigeschalteten Fernseher immer das des Admins. */
export const tvPlays = () => !!G.room && meta().out === 'tv' && tvSound();
const tvBoss = () => Object.entries((G.room && G.room.tv) || {}).filter(([, t]) => t && t.snd).map(([id]) => id).sort()[0];
export const iPlay = () => !!G.room && (far() ? G.tv ? G.ton : !G.mute && !otherWindow() : G.tv ? tvPlays() && tvBoss() === G.tvId : G.isHost && meta().hi === INST && !tvPlays());
/* Effekte kommen vom Fernseher, ohne Fernseher vom Gerät des Admins */
export const iSound = () => !!G.room && (far() ? G.tv ? G.ton : !G.mute : G.tv || (G.isHost && !tvSound()));
export const soundReport = (k, s) => far() ? G.tv ? null : store.update(G.code, { ['g/rd/' + pid]: { k, s } }) : store.update(G.code, { 'g/sr': { k, s, w: G.tv ? 'tv' : 'host' } });
/* Musik nur auf diesem Gerät aus, gilt bis zum nächsten Raum */
export const setMute = v => { G.mute = !!v; if (v) ls.set('hd-mute', G.code); else ls.del('hd-mute'); change(); };
export const setTon = () => store.update(G.code, { ['players/' + pid + '/ton']: 1 });
/* Jeder zu Hause: wer sich für den laufenden Song noch nicht gemeldet hat */
const house = () => { const ids = players().filter(([, p]) => p.on !== false).map(([id]) => id), h = meta().host; return ids.includes(h) ? ids : [h, ...ids]; };
const heard = id => { const r = at(G.room, 'g', 'rd', id), c = S().snd; return r && c && r.k === c.k ? r.s : ''; };
export const tuning = () => house().filter(id => !heard(id) && at(G.room, 'players', id, 'name'));
export const saveCovers = o => { const p = {}; for (const id in o) if (!cover(id)) p['cv/' + id] = o[id]; if (Object.keys(p).length) store.update(G.code, p); };

/* ---------- Auszeichnungen über das ganze Spiel ---------- */
export function awards() {
  const ps = players(); if (ps.length < 2) return [];
  const st = {}; ps.forEach(([id]) => { st[id] = { ear: 0, rank: 0, year: 0, fast: 0, sing: 0, gold: 0, fire: 0 }; });
  hist().forEach((q, n) => {
    const rs = allRes(n), an = at(G.room, 'an', n) || {};
    Object.keys(rs).forEach(k => { const sp = ru.stepOf(q, +k, env()); let top = null; Object.entries(rs[k] || {}).forEach(([id, x]) => { const z = st[id]; if (!z || !x) return;
      if (sp.kind === 'ask' || sp.kind === 'duel') { if (x.ok) { z.ear++; const t = at(an, k, id, 't'); if (t != null && (!top || t < top.t)) top = { id, t }; } }
      if (sp.kind === 'text') z.ear += x.p / 50; if (sp.kind === 'rank') z.rank += String(x.d).split('2').length - 1; if (sp.kind === 'more' && x.ok) z.rank++;
      if (sp.kind === 'year') z.year += x.p; if (sp.kind === 'vote' && id === q.a) z.sing = Math.max(z.sing, x.p); }); if (top) st[top.id].fast++; });
    const s = sum(n); Object.entries(s).forEach(([id, x]) => { if (st[id] && x) st[id].gold = Math.max(st[id].gold, x.t || 0); });
  });
  const best = k => { const top = Math.max(...ps.map(([id]) => st[id][k])); return top > 0 ? { top, who: ps.filter(([id]) => st[id][k] === top).map(([id, p]) => ({ id, p })) } : null; };
  const out = [], add = (k, name, txt) => { const b = best(k); if (b && b.who.length <= 2) out.push({ k, name, who: b.who, txt: txt(Math.round(b.top)) }); };
  add('ear', 'Goldenes Ohr', n => `${n}-mal richtig gehört`); add('fast', 'Schnellster Finger', n => `${n}-mal als Erster richtig`);
  add('rank', 'Chart-Profi', n => `${n}-mal die Streams richtig eingeschätzt`); add('year', 'Zeitreisender', n => `${n} Punkte mit Jahreszahlen`);
  add('gold', 'Beste Runde', n => `${n} Punkte in einer einzigen Runde`); add('sing', 'Stimmwunder', () => 'Applaus fürs Weitersingen');
  return out;
}

/* ---------- Raum betreten und verlassen ---------- */
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => CODE_CH[b % CODE_CH.length]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const keep = () => (INSET ? '&mit=1' : '') + (LOCAL ? '&local=1' : '') + (params.get('pid') ? '&pid=' + params.get('pid') : '') + (params.get('app') ? '&app=1' : '');
export const joinUrl = () => location.origin + PATH + '?r=' + G.code + (LOCAL ? '&local=1' : '');
export const tvUrl = () => location.origin + PATH + '?tv=1&r=' + G.code + (LOCAL ? '&local=1' : '');
/* Derselbe Platz in einem anderen Browser: für den Umzug von der App nach Safari, falls dort der Ton hakt */
export const moveUrl = () => location.origin + PATH + '?r=' + G.code + '&pid=' + pid;
const setUrl = q => history.replaceState(null, '', location.pathname + (q ? '?' + q.replace(/^&/, '') : ''));
function freeColor(ps) { const used = new Set(Object.values(ps || {}).map(p => p && p.c)); for (let i = 0; i < 12; i++) if (!used.has(i)) return i; return Math.floor(Math.random() * 12); }

export async function createRoom({ name, av }) {
  let c; for (let i = 0; i < 8; i++) { c = newCode(); if (!(await store.exists(c))) break; }
  const data = { meta: { host: pid, hi: INST, status: 'lobby', created: Date.now(), v: 5, out: 'host', cfg: JSON.stringify(savedCfg()) }, players: {} };
  if (name) data.players[pid] = { name, av: av || '', c: 0, score: 0, on: true, joined: Date.now(), fav: +ls.get('hd-fav') || null };
  await store.create(c, data); enter(c);
}
export async function joinRoom(c, name, av) {
  const room = await store.get(c); if (!room || !room.meta) throw new Error('Diesen Raum gibt es nicht. Prüf den Code auf dem Fernseher oder beim Admin.');
  if (room.meta.v !== 5) { location.href = PATH.replace(/[^/]*$/, '') + 'klassisch/?r=' + c; return; }
  const old = at(room, 'players', pid) || {}, others = { ...(room.players || {}) }; delete others[pid];
  await store.update(c, { ['players/' + pid]: { name, av: av || '', c: old.c ?? freeColor(others), score: old.score || 0, on: true, joined: old.joined || Date.now(), fav: old.fav || +ls.get('hd-fav') || null } });
  enter(c);
}
/* Name und Figur ändern, auch mitten im Spiel */
export const saveMe = ({ name, av }) => { ls.set('hd-name', name); ls.set('hd-av', av); return me() ? store.update(G.code, { ['players/' + pid + '/name']: name, ['players/' + pid + '/av']: av }) : null; };
/* Der Admin kann mitspielen oder nur leiten */
export const joinIn = v => store.update(G.code, { ['players/' + pid]: v ? { name: ls.get('hd-name') || 'Admin', av: ls.get('hd-av') || '', c: freeColor(G.room.players), score: 0, on: true, joined: Date.now(), fav: +ls.get('hd-fav') || null } : null });
/* Wer das Spiel leitet, für Sätze wie „Anna startet gleich“ */
export const hostName = () => { const p = G.room && at(G.room, 'players', meta().host); return p && p.name ? p.name : 'Der Admin'; };
export const setFav = d => { ls.set('hd-fav', d || ''); return store.update(G.code, { ['players/' + pid + '/fav']: d || null }); };

let unwatch = null, stopPres = null, stopTv = null, hostPres = null;
const stopPresence = () => { if (stopPres) { try { stopPres(); } catch (e) {} stopPres = null; } };
/* Der letzte Raum, falls die App zwischendurch geschlossen wurde */
export const lastRoom = () => { try { const x = JSON.parse(ls.get('hd-last') || 'null'); return x && Date.now() - x.t < 8 * 36e5 ? x.c : ''; } catch (e) { return ''; } };
export const forget = () => ls.del('hd-last');
export function enter(c) {
  ls.set('hd-last', JSON.stringify({ c, t: Date.now() }));
  G.code = c; G.room = null; G.mute = ls.get('hd-mute') === c; let pres = false, n = 0; setUrl('r=' + c + keep());
  if (unwatch) unwatch();
  unwatch = store.watch(c, v => {
    if (!v || !v.meta) { goHome(G.isHost ? '' : 'Der Admin hat das Spiel beendet.'); return; }
    G.room = v; G.isHost = v.meta.host === pid; G.first = ++n === 1; /* erste Antwort nach dem Laden: nichts nachspielen */
    const inRoom = !!at(v, 'players', pid, 'name');
    if (!pres && inRoom) { pres = true; stopPres = store.presence(c, pid); }
    if (pres && !inRoom) { pres = false; stopPresence(); }
    if (G.isHost && !hostPres) { hostPres = store.hostPresence(c); store.update(c, { 'meta/hi': INST }); if (v.meta.status === 'play' && !tvPlays() && !hot()) G.tap = true; /* nach dem Neuladen braucht der Ton hier erst wieder einen Fingertipp */ }
    if (!G.isHost && hostPres) { hostPres(); hostPres = null; }
    change();
  }, e => { G.fatal = 'Verbindung zum Spiel fehlgeschlagen: ' + e.message; change(); });
}
export function enterTv(c) {
  G.tv = true; G.code = c; G.room = null; setUrl('tv=1&r=' + c + keep());
  const id = rid(8); G.tvId = id; let n = 0;
  if (unwatch) unwatch();
  unwatch = store.watch(c, v => {
    if (!v || !v.meta) { G.room = null; G.tvEnded = true; if (stopTv) { try { stopTv(); } catch (e) {} stopTv = null; } change(); return; }
    G.room = v; G.first = ++n === 1; if (!stopTv && !INSET) { stopTv = () => {}; stopTv = store.tvPresence(c, id, { on: true, snd: false }); }
    change();
  }, e => { G.fatal = 'Verbindung zum Spiel fehlgeschlagen: ' + e.message; change(); });
}
export const tvSay = patch => { if (!G.code || !G.tvId || INSET) return; const p = {}; for (const k in patch) p['tv/' + G.tvId + '/' + k] = patch[k]; store.update(G.code, p); };
export function goHome(msg) {
  if (!G.tv) forget();
  if (unwatch) unwatch(); unwatch = null; stopPresence(); if (hostPres) { try { hostPres(); } catch (e) {} hostPres = null; } if (stopTv) { try { stopTv(); } catch (e) {} stopTv = null; }
  Object.assign(G, { code: null, room: null, isHost: false, tv: false, tvEnded: false, view: 'home', tap: false }); params.delete('r'); params.delete('tv');
  setUrl(keep()); change(); if (msg) toast(msg, 4000);
}
export async function leaveGame() { const c = G.code; stopPresence(); try { await store.update(c, { ['players/' + pid]: null }); } catch (e) {} goHome('Du hast das Spiel verlassen.'); }
export async function endGame() { const c = G.code; if (unwatch) unwatch(); unwatch = null; try { await store.remove(c); } catch (e) { toast('Beenden hat nicht geklappt: ' + e.message); return; } goHome('Spiel beendet.'); }
export const removePlayer = id => store.update(G.code, { ['players/' + id]: null });
export const setMeta = patch => { const p = {}; for (const k in patch) p['meta/' + k] = patch[k]; return store.update(G.code, p); };
/* Jeder zu Hause: Hier läuft die Musik schon, wer übernimmt, muss nichts mehr freigeben */
const hot = () => far() && M.free;
/* Ist das Gerät des Admins länger weg, kann jemand anderes übernehmen */
export const hostGone = () => { const t = at(G.room, 'meta', 'gone'); return !G.isHost && !!t && now() - t > 12000; };
export const takeOver = () => { G.tap = !hot(); return setMeta({ host: pid, hi: INST, gone: null, out: 'host' }); };
export const otherWindow = () => G.isHost && meta().hi && meta().hi !== INST;
export const thisWindow = () => { G.tap = meta().status === 'play'; return setMeta({ hi: INST }); };

/* ---------- Was Mitspieler schicken ---------- */
export const answer = v => { const s = S(); return store.update(G.code, { ['an/' + N() + '/' + (s.k || 0) + '/' + pid]: { v, t: Math.max(0, Math.round(now() - s.t0 - (far() ? M.late : 0))) } }); };
export const unlock = () => store.update(G.code, { ['an/' + N() + '/' + (S().k || 0) + '/' + pid]: null });
export const setJoker = v => store.update(G.code, { ['jk/' + pid]: v ? N() : null });
export const like = v => store.update(G.code, { ['lk/' + N() + '/' + pid]: v ? 1 : null });
export const liked = (id = pid, n = N()) => !!at(G.room, 'lk', n, id);

/* ---------- Taktgeber (nur das Gerät des Admins) ---------- */
const upd = p => store.update(G.code, p);
let snd = 0;
const sound = (id, x) => ({ 'g/snd': { k: INST + (++snd), id: id || '', at: now(), ...x } });
const usedOld = () => { try { return JSON.parse(ls.get('hd-used') || '[]'); } catch (e) { return []; } };
const remember = ids => ls.set('hd-used', JSON.stringify([...usedOld().filter(x => !ids.includes(x)), ...ids].slice(-320)));

/* Was der Gruppe liegt: genannte Lieblingszeiten, Trefferquote je Jahrzehnt und wer „Mehr davon“ getippt hat */
export function affinity() {
  const ps = players(), n = ps.length || 1, out = {}, cnt = {}, hit = {}, rounds = {}, fire = {};
  ps.forEach(([, p]) => { if (p.fav) out[p.fav] = (out[p.fav] || 0) + 1 / n; });
  hist().forEach((q, r) => {
    const d = q.d; rounds[d] = (rounds[d] || 0) + 1; fire[d] = (fire[d] || 0) + Object.keys(at(G.room, 'lk', r) || {}).length / n;
    const rs = allRes(r); Object.keys(rs).forEach(k => { const sp = ru.stepOf(q, +k, env()); if (!['ask', 'text', 'duel'].includes(sp.kind)) return; const e = ru.decKey(BYID[sp.song].y); Object.values(rs[k] || {}).forEach(x => { cnt[e] = (cnt[e] || 0) + 1; hit[e] = (hit[e] || 0) + (x.ok ? 1 : 0); }); });
  });
  for (const d in cnt) if (cnt[d] >= 4) out[d] = (out[d] || 0) + Math.max(0, hit[d] / cnt[d] - .35);
  for (const d in fire) out[d] = (out[d] || 0) + .6 * fire[d] / rounds[d];
  return out;
}
function context() {
  const c = cfg(), used = new Set(), usedY = new Set(), dueled = {}, sung = {}, h = [], add = (o, id) => { o[id] = (o[id] || 0) + 1; };
  hist().forEach(q => { q.s.forEach(id => used.add(id)); if (q.y) usedY.add(q.y); else q.s.forEach(id => usedY.add(BYID[id].y)); if (q.g === 'duell') { add(dueled, q.a); add(dueled, q.b); } if (q.g === 'mic' && q.a) add(sung, q.a); h.push({ d: q.d, g: q.g, gold: q.gold || 0 }); });
  return { dec: c.dec, lvl: c.lvl, aff: affinity(), games: ru.ALL.filter(x => !c.off.includes(x)), ids: players().filter(([, p]) => p.on !== false).map(([id]) => id), hist: h, used, old: new Set(usedOld()), usedY, dueled, sung };
}
async function startRound(n, total, force) {
  const c = context(); if (force) c.hist = c.hist.slice(0, n);
  const kind = force || (n >= total - 1 ? 'finale' : ru.nextGame(c)), q = ru.buildRound(c, kind), t = now();
  q.w = ru.makeReel(q, c); remember(q.s);
  const seen = hist().slice(0, n).some(x => x.g === kind);
  await upd({ ['h/' + n]: q, ['an/' + n]: null, ['rs/' + n]: null, 'g/n': n, 'g/N': total, 'g/k': 0, 'g/ph': 'intro', 'g/t0': t, 'g/T': ru.introMs(q, seen, cfg().slow), 'g/c': 0, 'g/pz': null, 'g/sr': null, 'g/swap': force ? 1 : null, ...sound('', { st: 'stop' }) });
}
export async function startGame() {
  const patch = { 'meta/status': 'play', 'meta/started': Date.now(), 'meta/hi': INST, h: null, an: null, rs: null, sm: null, jk: null, lk: null, g: null };
  for (const id of Object.keys(G.room.players || {})) patch['players/' + id + '/score'] = 0;
  G.tap = false; await upd(patch); await startRound(0, cfg().len);
}
const phase = (ph, T, x) => upd({ 'g/ph': ph, 'g/t0': now(), 'g/T': T, ...x });
async function goStep(k) {
  const q = Q(), sp = ru.stepOf(q, k, env()), id = sp.kind === 'rank' ? q.s[0] : sp.song, base = { 'g/k': k, 'g/c': 0 };
  E.all = 0; E.bad = 0; E.first = 0;
  /* w: Zu Hause lädt jedes Gerät erst stumm vor und wartet auf die gemeinsame Startzeit */
  if (id) await phase('load', 0, { ...base, 'g/sr': null, 'g/rd': null, ...sound(id, { st: 'play', ...(far() ? { w: 1 } : {}), ...(sp.cut ? { cut: sp.cut } : {}) }) });
  else await phase('ask', sp.T, { ...base, ...(sp.kind === 'sing' ? { 'g/snd/mu': 1 } : sp.kind === 'vote' ? { 'g/snd/mu': null } : {}) });
}
const E = { busy: false, all: 0, bad: 0, fails: 0, first: 0, lazy: {} };
const ready = () => G.isHost && G.room && meta().status === 'play' && meta().hi === INST && !G.tap && Q() && !at(G.room, 'g', 'pz');

async function tick() {
  if (E.busy || !ready()) return; E.busy = true;
  try {
    const s = S(), q = Q(), t = now(), due = s.T && t >= s.t0 + s.T;
    if (s.ph === 'intro') { if (due) await intro(); }
    else if (s.ph === 'gold') { if (due) await goStep(ru.firstStep(q, env())); }
    else if (s.ph === 'load') await loading(s, t);
    else if (s.ph === 'ask') await asking(s, q, t);
    else if (s.ph === 'show') { if (due) await after(); else if (!s.T) await linger(s, t); }
    else if (s.ph === 'table') { if (due) await startRound(N() + 1, s.N); else if (!s.T) await linger(s, t); }
  } catch (e) { console.error(e); } finally { E.busy = false; }
}
setInterval(tick, 120);
const intro = () => Q().gold ? phase('gold', ru.goldMs(cfg().slow)) : goStep(ru.firstStep(Q(), env()));

/* Wartet der Zwischenstand oder das Finale auf den Admin, läuft derselbe Song nicht endlos im Kreis: Danach kommen andere, die schon dran waren */
const passed = [];
async function interlude(s, t) {
  const c = s.snd || {}, long = c.id && BYID[c.id].am ? 59000 : 29500; if (t - (c.at || 0) < long) return;
  const all = [...new Set(hist().slice(0, N() + 1).flatMap(q => q.s))].filter(id => id !== c.id), fresh = all.filter(id => !passed.includes(id)), from = fresh.length ? fresh : all; if (!from.length) return;
  const id = from[Math.floor(Math.random() * from.length)]; passed.push(id); if (passed.length > 40) passed.shift(); await upd(sound(id, { st: 'play', rf: 1 }));
}

/* Im Call wird geredet: Dort läuft der Song nur noch kurz weiter, dann ist Ruhe */
const HUSH = 14000;
const linger = (s, t) => !far() ? interlude(s, t) : s.snd && s.snd.st === 'play' && t - s.t0 > (s.ph === 'show' ? 2 : 1) * HUSH ? upd(sound('', { st: 'stop' })) : null;

/* Zu Hause: Sobald alle vorgeladen haben, setzen alle Geräte im selben Moment ein. Auf einen Nachzügler warten wir kurz, er steigt dann mitten im Song ein.
   Wer zweimal nicht fertig wurde, hält niemanden mehr auf, bis sein Gerät sich wieder meldet. */
const LEAD = 700, WAIT = 3500;
async function gather(s, t) {
  const ids = house(), got = id => heard(id), good = ids.filter(id => got(id) === 'on' || got(id) === 'mut'), open = ids.filter(id => !got(id) && !(E.lazy[id] > 1));
  good.forEach(id => { E.lazy[id] = 0; });
  if (good.length) { E.first = E.first || t; if (open.length && t - E.first < WAIT) return true; open.forEach(id => { E.lazy[id] = (E.lazy[id] || 0) + 1; }); E.fails = 0; M.help = ''; const go = now() + LEAD; await phase('ask', step().T, { 'g/t0': go, 'g/snd/go': go }); return true; }
  /* Ist der Ton überall noch gesperrt, zeigt jedes Gerät seinen Hinweis, und wir warten auf den ersten Tipp */
  return ids.some(id => got(id) === 'blk') || (open.length > 0 && t - s.t0 < 9000);
}
/* Die Uhr startet erst, wenn die Musik wirklich läuft */
async function loading(s, t) {
  if (far() && await gather(s, t)) return;
  const sp = step(), r = far() ? { k: s.snd.k, s: 'err' } : s.sr;
  if (r && r.k === s.snd.k && r.s === 'on') { E.fails = 0; M.help = ''; await phase('ask', sp.T); return; }
  if (r && r.k === s.snd.k && r.s === 'blk') { M.help = 'blk'; change(); return; }
  if (r && r.k === s.snd.k && r.s === 'tot') { M.help = 'tot'; await upd({ 'g/pz': now() }); change(); return; }
  /* net = Nachschlagen klappt nicht (Internet), err = nur dieser eine Song klemmt */
  if ((r && r.k === s.snd.k && (r.s === 'err' || r.s === 'net')) || t - s.t0 > 9000) {
    if (++E.bad < 2) { await phase('load', 0, { 'g/sr': null, 'g/rd': null, ...sound(s.snd.id, { st: 'play', re: 1, ...(s.snd.w ? { w: 1 } : {}), ...(s.snd.cut ? { cut: s.snd.cut } : {}) }) }); return; }
    if (++E.fails > 1 || (r && r.s === 'net')) { E.fails = 0; M.help = 'err'; await upd({ 'g/pz': now() }); change(); return; }
    /* Ein einzelner Song ohne Ton: Sortieren und Vergleichen gehen auch still, alles andere wird übersprungen */
    if (sp.kind === 'rank' || sp.kind === 'more') await phase('ask', sp.T); else { toast('Eine Hörprobe lädt nicht. Weiter geht’s.'); await after(true); }
  }
}
async function asking(s, q, t) {
  const sp = step(), e = Math.max(0, t - s.t0), over = e >= s.T + (sp.who && !sp.who.length ? 0 : ru.GRACE);
  if (sp.kind === 'rank') { const c = Math.floor(e / sp.clip) % q.s.length; if (c !== (s.c || 0) && e < s.T) await upd({ 'g/c': c, ...sound(q.s[c], { st: 'play' }) }); }
  /* Alle fertig: kurz durchatmen, und im gemütlichen Tempo den Song erst noch ein Stück laufen lassen */
  const a = ans(), miss = missing(), some = expected(sp).length > 0, slow = cfg().slow, solved = sp.kind === 'duel' && sp.who.some(id => a[id] && sp.opts[a[id].v] === sp.song);
  if (over) return resolve();
  if (some && (!miss.length || solved) && Object.keys(a).length) { E.all = E.all || t; if (t - E.all >= (solved ? far() ? 900 : 400 : ru.settleMs(slow)) && e >= ru.hearMs(sp, slow)) return resolve(); } else E.all = 0;
}
async function resolve() {
  const n = N(), s = S(), k = s.k || 0, q = Q(), e = env(), sp = ru.stepOf(q, k, e), a = ans(), scores = {}; players().forEach(([id, p]) => { scores[id] = p.score || 0; });
  const out = ru.judgeStep(q, k, sp, a, e, allRes(), scores), patch = { ['rs/' + n + '/' + k]: out };
  if (sp.kind === 'dare') {
    const c = context(), yes = Object.keys(out).filter(id => out[id].ok), min = Math.min(...yes.map(id => c.sung[id] || 0)), pool = yes.filter(id => (c.sung[id] || 0) === min);
    if (!pool.length) { await startRound(n, s.N, 'blitz'); return; } /* keiner traut sich: dann eben Blitzraten */
    patch['h/' + n + '/a'] = pool[Math.floor(Math.random() * pool.length)];
  }
  if (sp.fin) players().forEach(([id, p]) => { patch['players/' + id + '/score'] = Math.max(0, (p.score || 0) + (out[id] ? out[id].p : 0)); patch['sm/' + n + '/' + id] = { b: out[id] ? out[id].p : 0, m: 1, t: out[id] ? out[id].p : 0, o: p.score || 0 }; });
  if (!sp.show) { await upd(patch); return after(); }
  /* Zur Auflösung springt die Musik an die zweite Stelle des Songs, wenn es eine gibt */
  const top = sp.kind === 'rank' ? q.s[ru.orderOf(q.s)[0]] : sp.cut || (['ask', 'text', 'year'].includes(sp.kind) && BYID[sp.song].am) ? sp.song : '';
  /* Im gemütlichen Tempo bleibt das Ergebnis des Finales stehen, bis der Admin zur Siegerehrung ruft */
  await phase('show', sp.fin && e.slow ? 0 : sp.show, { ...patch, ...(top ? sound(top, { st: 'play', rf: 1 }) : {}) });
}
async function after() {
  const k = S().k || 0, nx = ru.nextStep(Q(), k, allRes()); if (nx >= 0) return goStep(nx);
  if (Q().g === 'finale') { await upd({ 'meta/status': 'final', 'g/ph': 'end', 'g/t0': now() }); return; }
  return finishRound();
}
async function finishRound() {
  const n = N(), q = Q(), rs = allRes(), ids = env().ids, x = ru.extras(q, rs, ids), patch = {}, old = Object.fromEntries(places().map(z => [z.id, z.place]));
  players().forEach(([id, p]) => {
    let b = 0; Object.keys(rs).forEach(k => { const r = at(rs, k, id); if (r) b += r.p || 0; });
    const m = factor(id), t = (b + (x[id] || 0)) * m; patch['sm/' + n + '/' + id] = { b, x: x[id] || 0, m, t, o: p.score || 0, pl: old[id] }; if (t) patch['players/' + id + '/score'] = (p.score || 0) + t;
  });
  await phase('table', halftime(n) ? 0 : ru.tableMs(cfg().slow), patch);
}

/* ---------- Eingriffe des Admins ---------- */
const act = f => async (...a) => { for (let i = 0; E.busy && i < 40; i++) await new Promise(r => setTimeout(r, 25)); if (!G.room) return; E.busy = true; try { await f(...a); } catch (e) { toast('Das hat nicht geklappt: ' + e.message); } finally { E.busy = false; } };
/* Wo das Spiel gerade steht. Laden und Antworten gelten als dieselbe Stelle. */
export const where = () => { const s = S(); return [s.n || 0, s.ph === 'load' ? 'ask' : s.ph, s.k || 0].join(); };
/* „Weiter“: je nach Phase der nächste sinnvolle Schritt. Mit „von“ nur, wenn das Spiel noch dort steht: So überspringt ein doppelter Tipp nichts. */
export const skip = act(async von => { if (von && von !== where()) return; const s = S(); if (s.pz) await unpause(); if (s.ph === 'intro') await intro(); else if (s.ph === 'gold') await goStep(ru.firstStep(Q(), env())); else if (s.ph === 'ask' || s.ph === 'load') await resolve(); else if (s.ph === 'show') await after(); else if (s.ph === 'table') await startRound(N() + 1, s.N); });
const unpause = () => { const s = S(), d = now() - s.pz, c = s.snd || {}; return upd({ 'g/pz': null, 'g/t0': s.t0 + d, ...(c.at ? { 'g/snd/at': c.at + d } : {}), ...(c.go ? { 'g/snd/go': c.go + d } : {}) }); };
export const pause = act(() => S().pz ? unpause() : upd({ 'g/pz': now() }));
export const resume = act(() => S().pz ? unpause() : null);
export const retrySound = act(async () => { M.help = ''; G.tap = false; E.bad = 0; E.fails = 0; E.first = 0; change(); const s = S(); if (s.pz) await unpause(); if (s.ph === 'load') await phase('load', 0, { 'g/sr': null, 'g/rd': null, ...sound(s.snd.id, { st: 'play', ...(s.snd.w ? { w: 1 } : {}), ...(s.snd.cut ? { cut: s.snd.cut } : {}) }) }); });
/* Früher aufhören: Die nächste Runde wird das Finale */
export const finaleNext = act(async () => { if (N() + 2 < S().N) await upd({ 'g/N': N() + 2 }); });
/* Spiel beenden: zur Siegerehrung, oder zurück in die Lobby, wenn noch niemand Punkte hat */
export const finishNow = act(() => ranked().some(([, x]) => x.score > 0) ? upd({ 'meta/status': 'final', 'g/ph': 'end', 'g/t0': now(), 'g/pz': null, ...sound('', { st: 'stop' }) }) : toLobby());
export const extend = act(async m => { const n = hist().length; await upd({ 'meta/status': 'play', jk: null }); await startRound(n, n + m); });
const toLobby = () => upd({ 'meta/status': 'lobby', h: null, an: null, rs: null, sm: null, jk: null, lk: null, g: null });
export const backToLobby = act(toLobby);
