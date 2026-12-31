/* Musik. Zwei Quellen:
   dz = Hörproben (30 Sekunden, Deezer-Schnittstelle), ohne Anmeldung, direkt im Browser, AirPlay-fähig
   sp = Spotify-Fernsteuerung (ganze Songs), nur für freigeschaltete Konten */
import { ls, params, sleep, LOCAL, HOME, PATH } from './util.js';
import { store } from './store.js';
import { BYID, shortTitle } from './songs.js';
import { sfxMute } from './sfx.js';
import { G, change, toast, Q, R, songSt, meta, markPlaying, markStopped, setMeta, revealSong, lastCall, addCover, tvOn, tvSound, tvSay, nextSong, at_ } from './game.js';

export const M = { st: 'idle', i: -1, r: -1, err: '', len: 30 };
export const isSp = () => !!(G.room && meta().src === 'sp');
export const onTv = () => !!(G.room && meta().out === 'tv' && !isSp());

/* ---------- Hörproben nachschlagen (JSONP, weil die Schnittstelle kein CORS anbietet) ---------- */
let jc = 0; const cache = {}, pending = {};
function jsonp(url, ms = 9000) {
  return new Promise((ok, no) => {
    const n = 'hdcb' + (++jc) + '_' + Date.now().toString(36), s = document.createElement('script');
    const end = () => { clearTimeout(t); s.remove(); setTimeout(() => { try { delete window[n]; } catch (e) {} }, 20000); };
    const t = setTimeout(() => { window[n] = () => {}; end(); no(new Error('keine Antwort')); }, ms);
    window[n] = d => { end(); ok(d); }; s.onerror = () => { end(); no(new Error('nicht erreichbar')); };
    s.src = url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + n; document.head.appendChild(s);
  });
}
const API = 'https://api.deezer.com';
function fresh(c) {
  if (!c || !c.pv) return false;
  const m = /exp=(\d+)/.exec(c.pv), left = m ? m[1] * 1000 - Date.now() : NaN;
  if (left > 0 && left < 36e5) return left > 45e3;
  return Date.now() - c.at < 5 * 60e3;
}
export function track(dz, force) {
  if (!force && fresh(cache[dz])) return Promise.resolve(cache[dz]);
  if (pending[dz]) return pending[dz];
  return pending[dz] = (async () => {
    try {
      for (let k = 0; k < 6; k++) {
        const d = await jsonp(API + '/track/' + dz);
        if (d && d.error) { if (d.error.code === 4) { await sleep(900 + Math.random() * 900); continue; } throw new Error(d.error.message || 'Fehler ' + d.error.code); }
        if (d && d.id) return cache[dz] = { pv: d.preview || '', cv: (d.album && (d.album.cover_big || d.album.cover_medium)) || '', lk: d.link || '', at: Date.now() };
      }
      throw new Error('gerade überlastet');
    } finally { delete pending[dz]; }
  })();
}
export const known = dz => cache[dz];

/* Zu Rundenbeginn alle vier Songs nachschlagen, damit ▶ sofort startet */
let prepKey = '';
export async function prepareRound() {
  if (!Q()) return; const r = R(), q = Q(), key = G.code + r + ':' + (meta().started || 0);
  const stale = q.s.some(id => !fresh(cache[BYID[id].dz]));
  if (prepKey === key && !stale) return; prepKey = key;
  for (const id of q.s) { try { await track(BYID[id].dz); } catch (e) {} }
  preload();
}
function preload() {
  if (isSp() || (G.isHost && onTv()) || M.st === 'playing' || M.st === 'loading') return;
  const k = nextSong(); if (k < 0 || !Q()) return; const c = cache[BYID[Q().s[k]].dz], a = el();
  if (fresh(c) && a.dataset.u !== c.pv) { a.dataset.u = c.pv; a.src = c.pv; }
}

/* ---------- Wiedergabe im Browser ---------- */
const TAU = Math.PI * 2;
/* Baut eine kleine WAV-Datei aus Tönen [Start in s, Frequenz]; ohne Töne ist es Stille */
function wav(notes, sec) {
  const sr = 22050, n = Math.floor(sr * sec), buf = new Uint8Array(44 + n * 2), dv = new DataView(buf.buffer);
  const str = (o, x) => { for (let i = 0; i < x.length; i++) dv.setUint8(o + i, x.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (const [s, f] of notes) if (t >= s) { const u = t - s, e = Math.exp(-u * 3.4) * Math.min(1, u * 200); v += e * (Math.sin(TAU * f * u) * .6 + Math.sin(TAU * f * 2 * u) * .25 + Math.sin(TAU * f * 3 * u) * .1); } dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * .42)) * 32767, true); }
  let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return 'data:audio/wav;base64,' + btoa(b);
}
/* Stille gibt den Ton auf dem iPhone innerhalb des Fingertipps frei, während die Hörprobe noch nachgeschlagen wird */
const SILENCE = wav([], .15);
let audio = null, tries = 0, loops = 0;
export function el() {
  if (audio) return audio;
  audio = document.createElement('audio'); audio.preload = 'auto'; audio.setAttribute('playsinline', ''); audio.setAttribute('x-webkit-airplay', 'allow'); audio.style.display = 'none'; document.body.appendChild(audio);
  const real = () => audio.dataset.u && audio.src === audio.dataset.u && M.i >= 0;
  audio.addEventListener('playing', () => { if (real()) { M.st = 'playing'; M.err = ''; M.len = audio.duration > 5 ? audio.duration : 30; tries = 0; say(); change(); } });
  audio.addEventListener('pause', () => { if (real() && M.st === 'playing' && !audio.ended) { M.st = 'paused'; say(); change(); } });
  /* Solange der Song verdeckt ist, läuft die Hörprobe von vorn weiter, damit es beim Tippen nicht still wird */
  audio.addEventListener('ended', () => { if (!real()) return; const st = G.room && M.r === R() && meta().status === 'question' ? songSt(M.i) : null; if (st && !st.rv && loops++ < 3) { try { audio.currentTime = 0; } catch (e) {} const p = audio.play(); if (p && p.catch) p.catch(() => { M.st = 'ended'; say(); change(); }); return; } M.st = 'ended'; say(); change(); });
  audio.addEventListener('error', () => { if (real()) retry(); });
  return audio;
}
const say = () => { if (G.tv) tvSay({ st: M.st, i: M.i }); };
function fail(msg) { M.st = 'error'; M.err = msg; say(); change(); }
async function retry() {
  if (tries++ > 1 || !Q() || M.i < 0) return fail('Die Hörprobe lädt nicht. Internet prüfen und nochmal auf Abspielen tippen.');
  const i = M.i; try { const c = await track(BYID[Q().s[i]].dz, true); if (M.i === i) start(c); } catch (e) { fail('Die Hörprobe lädt nicht (' + e.message + '). Nochmal auf Abspielen tippen.'); }
}
function start(c) {
  const a = el(); if (!c.pv) return fail('Für diesen Song gibt es keine Hörprobe. Deck ihn einfach auf.');
  if (a.dataset.u !== c.pv || a.src !== c.pv) { a.dataset.u = c.pv; a.src = c.pv; } else { try { a.currentTime = 0; } catch (e) {} }
  label(); const p = a.play();
  if (p && p.catch) p.catch(e => { if (e.name === 'NotAllowedError') { M.st = 'blocked'; M.err = 'Der Browser hat den Ton gesperrt. Tippe nochmal auf Abspielen.'; say(); change(); } else if (e.name !== 'AbortError') retry(); });
}
/* Auf Sperrbildschirm, HomePod und Apple TV steht so nur „Song 2“ statt des Titels */
function label() {
  try { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Song ' + (M.i + 1), artist: 'Hit-Duell', album: 'Runde ' + (R() + 1), artwork: [{ src: new URL('icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }] }); } catch (e) {}
}
export function playHere(i) {
  const s = BYID[Q().s[i]], c = cache[s.dz], a = el(); M.i = i; M.r = R(); M.err = ''; tries = 0; loops = 0;
  if (fresh(c)) { M.st = 'loading'; start(c); change(); return; }
  M.st = 'loading'; change(); a.dataset.u = ''; a.src = SILENCE; const p = a.play(); if (p && p.catch) p.catch(() => {});
  track(s.dz).then(c => { if (M.i === i && M.r === R()) start(c); }, e => { if (M.i === i) fail('Die Hörprobe lädt nicht (' + e.message + '). Nochmal auf Abspielen tippen.'); });
}
export function stopHere(soft) {
  if (!audio || audio.paused) { if (!isSp() && (M.st === 'playing' || M.st === 'loading')) M.st = 'paused'; return; }
  if (!soft) { audio.pause(); return; }
  let v = 1; const t = setInterval(() => { v -= .12; if (v <= 0) { clearInterval(t); audio.pause(); try { audio.volume = 1; } catch (e) {} } else { try { audio.volume = Math.max(0, v); } catch (e) {} } }, 80);
}
export const resumeHere = () => { if (audio) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } };
/* Fortschritt 0–1 des laufenden Songs */
export function progress(i) {
  if (M.i === i && M.r === (G.room ? R() : -1) && audio && audio.dataset.u && audio.src === audio.dataset.u) { const d = audio.duration > 5 ? audio.duration : 30; return Math.min(1, audio.currentTime / d); }
  return null;
}
export const canAirPlay = () => !!(window.HTMLMediaElement && HTMLMediaElement.prototype.webkitShowPlaybackTargetPicker);
export function airPlay() { const a = el(); if (!a.src) a.src = SILENCE; try { a.webkitShowPlaybackTargetPicker(); } catch (e) { toast('AirPlay lässt sich hier nicht öffnen. Nimm das Kontrollzentrum.'); } }

/* Kleiner Klangtest über denselben Weg wie die Musik (gibt den Ton auf dem iPhone gleich mit frei) */
let jingle = '';
export function testSound() { const a = el(); jingle = jingle || wav([[0, 523.25], [.16, 659.25], [.32, 783.99], [.48, 1046.5]], 1.7); M.i = -1; M.st = 'idle'; a.dataset.u = ''; a.src = jingle; const p = a.play(); if (p && p.catch) p.catch(() => toast('Der Ton ist gesperrt. Lautstärke prüfen und nochmal tippen.')); }
export function unlockHere() { if (isSp() && !G.tv) return null; const a = el(); if (a.dataset.u && !a.paused) return; a.dataset.u = ''; a.src = SILENCE; const p = a.play(); return p && p.catch ? p.catch(() => {}) : null; }

/* Im Spotify-Betrieb macht das Gerät des Admins selbst keinen Ton: Auf dem iPhone hält Spotify an, sobald eine andere App oder Seite Ton anmeldet. */
let quiet = false;
export function syncSound() {
  const q = !!(G.room && G.isHost && !G.tv && isSp()); if (q === quiet) return; quiet = q; sfxMute(q);
  if (q && audio) { const a = audio; audio = null; M.i = -1; M.st = 'idle'; try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} a.remove(); }
  try { if (navigator.audioSession) navigator.audioSession.type = q ? 'ambient' : 'auto'; } catch (e) {}
}

/* ---------- Was der Admin auslöst ---------- */
export async function hostPlay(i) {
  if (isSp()) {
    if (!spConnected()) { toast('Spotify ist nicht verbunden. Öffne „Musik“ und verbinde es, oder nimm die Hörproben.', 6000); return; }
    return spRun(i);
  }
  if (onTv() && tvOn()) { markPlaying(i); if (!tvSound()) toast('Klick einmal auf den Fernseher, damit dort der Ton läuft.', 6000); return; }
  playHere(i); markPlaying(i);
}
export async function hostPause() { if (isSp()) { spSeq++; try { await spPause(); M.st = 'paused'; if (onPhone()) toast('Pausiert. Auf dem iPhone schläft Spotify nach einer Pause schnell ein. Dann hilft dir das Spiel beim Aufwecken.', 6000); } catch (e) { toast(spHelp(e), 6000); } change(); } else if (onTv()) markStopped(); else stopHere(); }
export function hostResume(i) { if (isSp() || onTv()) hostPlay(i); else if (M.i === i && audio && audio.dataset.u && !audio.ended && audio.currentTime > 0) resumeHere(); else hostPlay(i); }
export async function hostReveal(i) {
  const r = R(), s = BYID[Q().s[i]], c = known(s.dz);
  /* Erst alle Handys ihren letzten Tipp abschicken lassen, dann werten */
  await lastCall(i); await sleep(480); if (!G.room || R() !== r) return; await revealSong(i, c);
  if (!c || !c.cv) { try { const x = await track(s.dz); if (G.room && at_(r, i)) addCover(r, i, x); } catch (e) {} }
}

/* ---------- Fernseher als Lautsprecher ---------- */
let tvLast = 0, tvStop = 0;
export function tvAudio(ready) {
  if (!G.room || !Q()) return; const st = meta().status;
  if (!onTv() || st !== 'question') { if (audio && !audio.paused) stopHere(true); return; }
  prepareRound();
  let i = -1, t = 0; Q().s.forEach((_, k) => { const l = songSt(k).last; if (l && l > t) { t = l; i = k; } });
  const stop = meta().stop || 0;
  if (stop > t && stop !== tvStop) { tvStop = stop; stopHere(); return; }
  if (i >= 0 && ready && t !== tvLast && stop <= t) { tvLast = t; if (store.serverNow() - t < 25000) playHere(i); }
}

/* ---------- Spotify-Fernsteuerung (Web API, Anmeldung per PKCE) ---------- */
/* Die Spotify-Anmeldung ist nur für die Hauptadresse hinterlegt */
const SP_ID = HOME && window.SPOTIFY_CLIENT_ID || '', SP_REDIRECT = location.origin + PATH;
export const sp = { dev: ls.get('hd-sp-dev') || '', off: +(ls.get('hd-sp-off') ?? 45), devices: [], loaded: false, loading: false, err: '', blocked: false };
export const hasSp = !!SP_ID;
const spTok = () => { try { return JSON.parse(ls.get('hd-sp') || 'null'); } catch (e) { return null; } };
export const spConnected = () => !!(SP_ID && spTok());
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function spConnect(other) {
  const v = b64url(crypto.getRandomValues(new Uint8Array(48))); ls.set('hd-sp-ver', v);
  const ch = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const q = new URLSearchParams({ client_id: SP_ID, response_type: 'code', redirect_uri: SP_REDIRECT, code_challenge_method: 'S256', code_challenge: ch, scope: 'user-read-playback-state user-modify-playback-state', state: 'hd-' + (G.code || '') });
  if (other) q.set('show_dialog', 'true');
  location.href = 'https://accounts.spotify.com/authorize?' + q;
}
async function spToken(body) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: SP_ID, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (body.grant_type === 'refresh_token') ls.del('hd-sp'); throw new Error(j.error_description || j.error || 'Anmeldung fehlgeschlagen'); }
  const old = spTok() || {}; ls.set('hd-sp', JSON.stringify({ at: j.access_token, rt: j.refresh_token || old.rt, exp: Date.now() + (j.expires_in - 60) * 1000 }));
}
async function spAccess() { const t = spTok(); if (!t) throw new Error('Spotify ist nicht verbunden'); if (Date.now() > t.exp) await spToken({ grant_type: 'refresh_token', refresh_token: t.rt }); return spTok().at; }
async function spApi(method, path, body, soft) {
  const tok = await spAccess();
  const r = await fetch('https://api.spotify.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204 || r.status === 202) return null;
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  if (!r.ok) {
    const e = new Error((j && j.error && j.error.message) || txt.slice(0, 160) || ('Fehler ' + r.status)); e.status = r.status; e.reason = j && j.error && j.error.reason;
    /* Spotify lässt private Apps nur für den Besitzer und bis zu fünf eingetragene Konten zu. Anmelden klappt trotzdem, erst die Anfragen werden abgelehnt. */
    if (r.status === 403 && !soft && (/regist|allowlist|dashboard|not approved/i.test(e.message) || (method === 'GET' && e.reason !== 'PREMIUM_REQUIRED'))) { e.blocked = true; sp.blocked = true; }
    throw e;
  }
  return j;
}
export async function spDevices() {
  try {
    const j = await spApi('GET', '/me/player/devices'); sp.blocked = false; sp.err = '';
    sp.devices = ((j && j.devices) || []).filter(d => d.id && !d.is_restricted).sort((a, b) => (b.type === 'Smartphone') - (a.type === 'Smartphone') || b.is_active - a.is_active);
    const byName = sp.devices.find(d => d.name === ls.get('hd-sp-devname'));
    if (sp.dev && sp.dev !== 'active' && !sp.devices.some(d => d.id === sp.dev) && byName) sp.dev = byName.id;
    if (!sp.dev) { const ph = sp.devices.find(d => d.type === 'Smartphone'); sp.dev = ph ? ph.id : 'active'; }
    spSaveDev();
  } catch (e) { sp.err = e.blocked ? '' : e.message; sp.devices = []; }
  sp.loaded = true; sp.loading = false; change(); return sp.devices;
}
export function spLoad() { if (!sp.loaded && !sp.loading && spConnected()) { sp.loading = true; spDevices(); } }
export function spSaveDev() { ls.set('hd-sp-dev', sp.dev); const d = sp.devices.find(x => x.id === sp.dev); if (d) ls.set('hd-sp-devname', d.name); }
export function spOut() { ls.del('hd-sp'); Object.assign(sp, { loaded: false, devices: [], err: '', blocked: false }); change(); }
const devQ = () => sp.dev && sp.dev !== 'active' ? '?device_id=' + encodeURIComponent(sp.dev) : '';
async function spPlay(id) {
  /* Dreimal derselbe Song: So wird es auch bei langem Grübeln nicht still. Bei Stille legt das iPhone Spotify nach wenigen Sekunden schlafen. */
  const u = 'spotify:track:' + id, body = { uris: [u, u, u], position_ms: sp.off * 1000 };
  try { await spApi('PUT', '/me/player/play' + devQ(), body); }
  catch (e) {
    if (e.status !== 404) throw e; await spDevices(); let q = devQ();
    if (sp.dev === 'active' || !sp.devices.some(d => d.id === sp.dev)) { const ph = sp.devices.find(d => d.is_active) || sp.devices.find(d => d.type === 'Smartphone'); if (!ph) throw e; q = '?device_id=' + encodeURIComponent(ph.id); }
    await spApi('PUT', '/me/player/play' + q, body);
  }
}
async function spPause() { try { await spApi('PUT', '/me/player/pause' + devQ()); } catch (e) { if (e.status !== 403 || e.blocked) throw e; } }
export const spStop = () => { if (isSp() && spConnected() && (M.st === 'playing' || M.st === 'loading')) { spSeq++; M.st = 'paused'; spPause().catch(() => {}); } };
const onPhone = () => { const d = sp.devices.find(x => x.id === sp.dev) || sp.devices.find(x => x.is_active); return !!d && d.type === 'Smartphone'; };

/* Start mit Rückfrage: Ein schlafendes Spotify nimmt den Befehl oft an und spielt trotzdem nichts. Erst wenn der Song wirklich läuft, gilt er als gestartet. */
let spSeq = 0;
const nm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 12);
const isSong = (it, s) => !!it && (it.id === s.id || (it.linked_from && it.linked_from.id === s.id) || (nm(it.name) !== '' && nm(it.name) === nm(s.t)));
async function spConfirm(s, my) {
  let seen = 0, last = null;
  for (const w of [450, 600, 800, 1000]) {
    await sleep(w); if (my !== spSeq) return false;
    try { const p = await spApi('GET', '/me/player', null, true); seen++; last = p; if (p && p.is_playing && isSong(p.item, s)) return true; } catch (e) {}
  }
  /* Keine Rückfrage möglich oder es spielt etwas mit anderem Namen: dem angenommenen Befehl vertrauen */
  return !seen || !!(last && last.is_playing);
}
export async function spRun(i, n = 2) {
  if (M.st === 'loading' && M.i === i && M.r === R()) return; /* doppelt getippt */
  const my = ++spSeq, r = R(), s = BYID[Q().s[i]], cur = () => my === spSeq && G.room && R() === r;
  Object.assign(M, { i, r, st: 'loading', err: '', took: false }); change();
  let ok = false;
  try {
    for (let k = 0; k < n && !ok; k++) {
      if (k) { await sleep(500); if (!cur()) return; await spDevices(); }
      if (!cur()) return;
      try { await spPlay(s.id); M.took = true; } catch (e) { M.took = false; if (e.status === 404 || e.status >= 500) continue; throw e; }
      ok = await spConfirm(s, my);
    }
  } catch (e) { if (cur()) { M.st = 'error'; toast(spHelp(e), 7000); change(); } return; }
  if (!cur()) return;
  if (ok) { M.st = 'playing'; await markPlaying(i); } else M.st = 'asleep';
  change();
}
/* Falls die Rückfrage danebenliegt und der Song doch zu hören ist */
export function spTrust(i) { spSeq++; M.st = 'playing'; markPlaying(i); change(); }
/* Notausgang: diesen Song sofort als Hörprobe spielen und dabei bleiben */
export function toSamples(i) {
  spSeq++; spPause().catch(() => {}); ls.set('hd-src', 'dz'); G.room.meta.src = 'dz'; setMeta({ src: 'dz' }); syncSound();
  if (onTv() && tvOn()) markPlaying(i); else { playHere(i); markPlaying(i); }
}
export function setSource(v) { if (v === 'dz') { spSeq++; if (isSp() && spConnected() && M.st === 'playing') spPause().catch(() => {}); } else stopHere(); ls.set('hd-src', v); M.st = 'idle'; M.i = -1; setMeta({ src: v }); }
export const spHelp = e => e.blocked ? 'Dieses Spotify-Konto ist für Hit-Duell nicht freigeschaltet. Nimm die Hörproben, die laufen ohne Anmeldung.'
  : e.status === 404 || /device/i.test(e.message) ? 'Kein Spotify-Gerät erreichbar. Öffne kurz die Spotify-App, spiel etwas an, wechsle zurück und tippe nochmal auf Abspielen.'
  : e.status === 403 ? 'Spotify erlaubt das Abspielen nicht. Dafür braucht das Konto Premium.' : 'Spotify meldet: ' + e.message;
export async function spCallback() {
  const st = params.get('state') || ''; if (!st.startsWith('hd-')) return;
  const rc = st.slice(3), c = params.get('code'), err = params.get('error');
  ['code', 'state', 'error'].forEach(k => params.delete(k)); if (rc) params.set('r', rc);
  history.replaceState(null, '', location.pathname + (rc ? '?r=' + rc : '') + (LOCAL ? '&local=1' : ''));
  if (err) { toast('Spotify wurde nicht verbunden.'); return; }
  try { await spToken({ grant_type: 'authorization_code', code: c, redirect_uri: SP_REDIRECT, code_verifier: ls.get('hd-sp-ver') || '' }); sp.loading = true; await spDevices(); if (!sp.blocked) toast('Spotify ist verbunden.'); }
  catch (e) { toast('Spotify konnte nicht verbunden werden: ' + e.message, 7000); }
}
/* Zurück aus der Spotify-App: den wartenden Song von selbst starten */
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || !G.isHost || !isSp() || !spConnected()) return; if (M.st === 'asleep' && Q() && M.r === R() && M.i >= 0) spRun(M.i, 6); else if (M.st !== 'loading') spDevices(); });

/* ---------- Ganze Songs woanders hören ---------- */
export const appleLink = s => 'https://music.apple.com/de/search?term=' + encodeURIComponent(shortTitle(s.t) + ' ' + s.a.split(',')[0]);
export const spotifyLink = s => 'https://open.spotify.com/track/' + s.id;
