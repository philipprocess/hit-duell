/* Musik: 30-Sekunden-Hörproben von Deezer, ohne Anmeldung. Viele Songs haben eine zweite Hörprobe aus einer anderen Stelle (Apple), die nach der Auflösung läuft.
   Im selben Raum spielt genau ein Gerät (Handy des Admins oder Fernseher).
   Der Taktgeber legt den Auftrag unter g/snd ab, das spielende Gerät führt ihn aus und meldet unter g/sr, sobald wirklich etwas zu hören ist.
   Jeder zu Hause: Alle Geräte führen den Auftrag aus. Sie laden stumm vor, melden sich unter g/rd und setzen zur gemeinsamen Startzeit (go) ein. Siehe cue(). */
import { sleep } from './util.js';
import { BYID, shortTitle, shortArtist } from './songs.js';
import { M } from './mstate.js';
import { G, change, toast, meta, S, Q, now, iPlay, far, soundReport, saveCovers, cover } from './game.js';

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
function fresh(c) {
  if (!c || !c.pv) return false;
  const m = /exp=(\d+)/.exec(c.pv), left = m ? m[1] * 1000 - Date.now() : NaN;
  if (left > 0 && left < 36e5) return left > 45e3;
  return Date.now() - c.at < 5 * 60e3;
}
function track(dz, force) {
  if (!force && fresh(cache[dz])) return Promise.resolve(cache[dz]);
  if (pending[dz]) return pending[dz];
  return pending[dz] = (async () => {
    try {
      for (let k = 0; k < 6; k++) {
        const d = await jsonp('https://api.deezer.com/track/' + dz);
        if (d && d.error) { if (d.error.code === 4) { await sleep(700 + Math.random() * 900); continue; } throw new Error(d.error.message || 'Fehler ' + d.error.code); }
        if (d && d.id) return cache[dz] = { pv: d.preview || '', cv: (d.album && (d.album.cover_big || d.album.cover_medium)) || '', at: Date.now() };
      }
      throw new Error('gerade überlastet');
    } finally { delete pending[dz]; }
  })();
}
/* Zweite Hörproben der Runde in einem Rutsch nachschlagen. Klappt es nicht, läuft einfach die erste weiter. */
const alt = {};
async function second(ids) {
  const want = ids.filter(id => BYID[id].am && !alt[id]); if (!want.length) return;
  try { const r = await fetch('https://itunes.apple.com/lookup?country=de&id=' + want.map(id => BYID[id].am).join()), j = await r.json(); (j.results || []).forEach(x => { const id = want.find(z => BYID[z].am === x.trackId); if (id && x.previewUrl) alt[id] = x.previewUrl; }); } catch (e) {}
}
/* Zu Rundenbeginn alle Songs nachschlagen und die Cover für alle Geräte ablegen */
let prepKey = '', prepAt = 0, prepN = 0, warm = null;
async function prepare() {
  const q = Q(); if (!q) return; const key = q.s.join();
  /* Fehlt nach ein paar Sekunden noch ein Cover, wird höchstens zweimal nachgefasst */
  if (prepKey === key && !(prepN < 3 && Date.now() - prepAt > 4000 && q.s.some(id => !cover(id)))) return;
  prepN = prepKey === key ? prepN + 1 : 1; prepKey = key; prepAt = Date.now();
  second(q.s); const o = {}; await Promise.all(q.s.map(async id => { try { const c = await track(BYID[id].dz); if (c.cv) o[id] = c.cv; } catch (e) {} }));
  if (G.room && far() && !G.isHost) await sleep(2500);
  if (G.room) saveCovers(o);
}
/* Die nächste Hörprobe schon in den Zwischenspeicher des Browsers holen */
function warmUp(id) { const c = id && cache[BYID[id].dz]; if (!fresh(c) || (warm && warm.src === c.pv)) return; try { warm = warm || new Audio(); warm.preload = 'auto'; warm.src = c.pv; } catch (e) {} }

/* ---------- Ein einziges Audio-Element: einmal angetippt, darf es danach ohne Tippen weiterspielen, auch über AirPlay ---------- */
const TAU = Math.PI * 2;
function wav(notes, sec) {
  const sr = 22050, n = Math.floor(sr * sec), buf = new Uint8Array(44 + n * 2), dv = new DataView(buf.buffer);
  const str = (o, x) => { for (let i = 0; i < x.length; i++) dv.setUint8(o + i, x.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (const [s, f] of notes) if (t >= s) { const u = t - s, e = Math.exp(-u * 3.4) * Math.min(1, u * 200); v += e * (Math.sin(TAU * f * u) * .6 + Math.sin(TAU * f * 2 * u) * .25 + Math.sin(TAU * f * 3 * u) * .1); } dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * .42)) * 32767, true); }
  let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return 'data:audio/wav;base64,' + btoa(b);
}
const SILENCE = wav([], .15);
let audio = null, cmd = null, tries = 0, watch = 0, cutT = 0, fade = 0, jingle = '';
function el() {
  if (audio) return audio;
  audio = document.createElement('audio'); audio.preload = 'auto'; audio.setAttribute('playsinline', ''); audio.setAttribute('x-webkit-airplay', 'allow'); audio.style.display = 'none'; document.body.appendChild(audio);
  audio.addEventListener('ended', () => {
    const c = cmd; if (!c || !c.live) return; if (c.cut) { set('ended'); return; }
    /* Erst die andere Stelle des Songs, dann wieder von vorn */
    c.i = (c.i + 1) % c.list.length;
    if (audio.src !== c.list[c.i]) audio.src = c.list[c.i]; try { audio.currentTime = 0; } catch (e) {} const p = audio.play(); if (p && p.catch) p.catch(() => {});
  });
  audio.addEventListener('error', () => { if (cmd && cmd.live) again('Datei'); });
  audio.addEventListener('pause', () => { if (cmd && cmd.live && M.st === 'playing' && !audio.ended && !S().pz) set('paused'); });
  audio.addEventListener('playing', () => { if (cmd && cmd.live && !(cmd.far && !cmd.in) && M.st !== 'playing' && audio.currentTime > 0) set('playing'); });
  return audio;
}
const set = st => { if (M.st === st) return; M.st = st; change(); };
const report = s => { if (cmd && !cmd.said) { cmd.said = true; if (G.room && (far() ? cmd.w : S().ph === 'load')) soundReport(cmd.k, s); } };
const fail = s => { set('error'); M.bad++; report(s); change(); };
function label() { try { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Hit-Duell', artist: 'Ohren auf', artwork: [{ src: new URL('icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] }); } catch (e) {} }
function quiet() { clearInterval(watch); clearTimeout(cutT); clearInterval(fade); try { el().volume = 1; } catch (e) {} }

/* Weicher Übergang zum nächsten Song, wo der Browser die Lautstärke ändern lässt (iPhones erlauben das nicht) */
async function soften() {
  const a = audio; if (!a || a.paused || a.muted) return; try { a.volume = .8; if (a.volume > .95) return; for (let v = .65; v > 0; v -= .15) { await sleep(55); a.volume = v; } } catch (e) {}
}
async function run(c, from = 0) {
  const soft = cmd && cmd.live && !from; clearInterval(watch); clearTimeout(cutT); clearTimeout(cueT); clearInterval(fade);
  /* Verspätung zählt je Song nur einmal: Aus- und wieder Einschalten bringt keinen Zeitvorteil */
  if (c.w && M.k !== c.k) { M.k = c.k; M.late = 0; M.set = false; }
  cmd = { ...c, live: false, said: false }; tries = 0; M.id = c.id; set('loading'); const mine = cmd;
  if (soft) { await soften(); if (cmd !== mine) return; if (audio) audio.pause(); } quiet();
  let t; try { t = await track(BYID[c.id].dz, c.re); } catch (e) { if (cmd === mine) fail('net'); return; }
  if (cmd === mine) start(t, from);
}
function start(t, from) {
  const a = el(), c = cmd; c.list = (c.rf && alt[c.id] ? [alt[c.id], t.pv] : [t.pv || alt[c.id]]).filter(Boolean); c.i = 0; const u = c.list[0]; if (!u) { fail('err'); return; }
  /* Zu Hause erst stumm. Nur beim allerersten Mal nicht: So zeigt sich, ob der Browser den Ton überhaupt erlaubt. */
  c.far = far(); a.muted = !!c.mu || (c.far && M.free); c.live = true; if (a.src !== u) a.src = u; try { a.currentTime = from; } catch (e) {} label();
  const p = a.play(); if (p && p.then) p.then(() => { if (!a.muted) M.free = true; if (cmd === c && c.far && !c.in) a.muted = true; }, e => { if (cmd !== c) return; if (e.name === 'NotAllowedError') { set('blocked'); report('blk'); } else if (e.name !== 'AbortError') again(e.name); });
  /* Erst wenn die Abspielposition wirklich läuft, gilt der Ton als da */
  clearInterval(watch); const t0 = Date.now(); let base = -1;
  watch = setInterval(() => {
    if (cmd !== c) { clearInterval(watch); return; } const x = a.currentTime; if (base < 0 || x < base) base = x;
    if (!a.paused && x - base > .06) { clearInterval(watch); M.bad = 0; if (c.far) { c.rdy = true; set('ready'); report('on'); cue(); return; } set('playing'); report('on'); if (c.cut) cutT = setTimeout(() => { if (cmd === c) { a.pause(); set('cut'); } }, c.cut * 1000); }
    /* Zu Hause hält ein langsames Netz niemanden sonst auf, also in Ruhe zu Ende laden */
    else if (Date.now() - t0 > (c.far ? 12000 : 4200) && M.st !== 'blocked') { clearInterval(watch); again('steht'); }
  }, 60);
}
async function again(why) {
  const c = cmd; if (!c) return; if (tries++ > 0) { M.err = why; fail(why === 'steht' ? 'tot' : 'err'); return; }
  c.live = false; if (c.rf) { c.rf = 0; alt[c.id] = ''; } try { const t = await track(BYID[c.id].dz, true); if (cmd === c) start(t, 0); } catch (e) { if (cmd === c) fail('err'); }
}
/* Gemeinsamer Einsatz: Zur Startzeit springt das stumm vorgeladene Lied an den Anfang und wird laut. Wer später fertig ist, steigt an der Stelle ein, an der alle anderen gerade sind.
   Der kurze Ausschnitt im Finale beginnt immer vorn, sonst bliebe davon nichts übrig. */
let cueT = 0;
const spot = (c, go) => c.cut ? 0 : Math.max(0, now() - go) / 1000 % (audio.duration > 5 ? audio.duration : 29.5);
function cue() {
  const c = cmd, a = audio, s = S().snd || {}; if (!c || !c.live || !c.far || !c.rdy || c.in || s.k !== c.k || S().pz) return;
  const go = s.go || (s.w ? 0 : s.at); if (!go) return; clearTimeout(cueT);
  const left = go - now(); if (left > 8) { cueT = setTimeout(cue, left); return; }
  c.in = true; if (s.w && !M.set) { M.set = true; M.late = Math.round(Math.min(4000, Math.max(0, -left))); } try { a.currentTime = spot(c, go); } catch (e) {} a.muted = !!s.mu;
  const p = a.play(); if (p && p.catch) p.catch(e => { if (cmd === c && e.name === 'NotAllowedError') set('blocked'); });
  /* Manche Browser halten ein stumm gestartetes Lied an, sobald es laut werden soll */
  setTimeout(() => { if (cmd === c && c.live && a.paused && !a.ended && (M.st === 'playing' || M.st === 'paused') && !S().pz) set('blocked'); }, 400);
  set('playing'); if (c.cut) cutT = setTimeout(() => { if (cmd === c) { a.pause(); set('cut'); } }, c.cut * 1000);
}
function stop(soft) {
  const a = audio; clearTimeout(cueT); if (cmd) cmd.live = false; cmd = null; clearInterval(watch); clearTimeout(cutT); clearInterval(fade); M.id = ''; if (!a || a.paused) { set('idle'); return; }
  if (!soft) { a.pause(); set('idle'); return; }
  let v = 1; fade = setInterval(() => { v -= .14; if (v <= 0) { clearInterval(fade); a.pause(); try { a.volume = 1; } catch (e) {} } else { try { a.volume = v; } catch (e) {} } }, 70); set('idle');
}

/* Bei jeder Änderung aufgerufen: bringt das Gerät auf den Stand des Auftrags */
let done = '', held = false, shy = '';
export function drive(unlocked = true) {
  if (!G.room || meta().status === 'lobby') { if (cmd) stop(true); done = ''; return; }
  const s = S(), c = s.snd, fern = far();
  if (!iPlay() || !unlocked) {
    if (cmd) stop(); done = '';
    /* Musik hier ausgeschaltet: sofort Bescheid geben, damit niemand auf dieses Gerät wartet */
    if (fern && G.mute && !G.tv && s.ph === 'load' && c && c.k !== shy) { shy = c.k; soundReport(c.k, 'mut'); } return;
  }
  if (meta().status === 'play') prepare(); if (!c) return;
  if (c.k !== done) {
    const age = now() - (c.go || c.at || 0), old = !done && age > 1500; done = c.k; held = false;
    if (c.st === 'stop') stop(true); else if (old && s.ph !== 'load') { const e = age / 1000; if (!c.cut && e < 90) run(c, fern ? 0 : e % 29); } else run(c);
  }
  if (audio && cmd) { if (!fern || cmd.in) audio.muted = !!c.mu; else cue(); if (fern && s.ph === 'table' && audio.volume > .5) audio.volume = .45; /* leiser, damit ihr reden könnt */ }
  if (s.pz && !held) { held = true; if (audio && cmd && !audio.paused) { audio.pause(); set('held'); } }
  else if (!s.pz && held) {
    held = false; if (audio && cmd && M.st === 'held') { const ok = !fern || cmd.in; if (fern && ok && !cmd.cut) try { audio.currentTime = spot(cmd, c.go || c.at); } catch (e) {} const p = audio.play(); set(ok ? 'playing' : 'ready'); if (p && p.catch) p.catch(() => set('blocked')); if (!ok) cue(); }
  }
  const q = Q(); if (q && q.s.length > 1) { const k = q.s.indexOf(c.id); warmUp(q.s[k + 1] || q.s[0]); } else if (q) warmUp(q.s[0]);
}
/* Im Fingertipp aufgerufen: gibt den Ton für alles Weitere frei */
export function unlockAudio() {
  const a = el(); if (cmd && cmd.live && M.st === 'blocked') {
    const c = cmd; c.said = false; if (c.far) { a.muted = false; c.in = false; } const p = a.play();
    if (p && p.then) p.then(() => { M.free = true; if (cmd !== c) return; if (c.far) { c.rdy = true; a.muted = true; set('ready'); report('on'); cue(); } else { set('playing'); report('on'); } }, () => {}); return;
  }
  if (cmd && !a.paused) return; a.muted = false; a.src = SILENCE; const p = a.play(); if (p && p.then) p.then(() => { M.free = true; }, () => {});
}
export const redo = () => { done = ''; };
/* Auf manchen iPhones verstummt der Ton, nachdem eine App vom Home-Bildschirm wieder geöffnet wurde. Ein frisches Audio-Element im Fingertipp hilft oft. */
export function rebuild() { clearInterval(watch); clearTimeout(cutT); cmd = null; if (!audio) return; const a = audio; audio = null; try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} a.remove(); M.st = 'idle'; M.free = false; }
/* Kurz nach dem Start prüfen, ob überhaupt etwas abgespielt wird (AirPlay braucht dafür bis zu zwei Sekunden). true = alles gut */
export const alive = () => sleep(3000).then(() => !audio || (cmd && cmd.live) || audio.ended || audio.currentTime > .02);
/* Kurz in einer anderen App gewesen oder angerufen worden: Das iPhone hält die Musik dann an */
export function wakeUp() { const c = cmd; if (!audio || !c || !c.live || !audio.paused || audio.ended || M.st !== 'paused' || S().pz) return; if (c.far && !c.cut) { const s = S().snd || {}; try { audio.currentTime = spot(c, s.go || s.at); } catch (e) {} } const p = audio.play(); if (p && p.then) p.then(() => { if (cmd === c) set('playing'); }, () => { if (cmd === c) set('blocked'); }); }
export const canAirPlay = () => !!(window.HTMLMediaElement && HTMLMediaElement.prototype.webkitShowPlaybackTargetPicker);
export function airPlay() { const a = el(); if (!a.src) a.src = SILENCE; try { a.webkitShowPlaybackTargetPicker(); } catch (e) { toast('AirPlay lässt sich hier nicht öffnen. Nimm das Kontrollzentrum.'); } }
/* Kleiner Klangtest über denselben Weg wie die Musik. Meldet, ob die Wiedergabe wirklich läuft. */
export function testSound() {
  const a = el(); jingle = jingle || wav([[0, 523.25], [.16, 659.25], [.32, 783.99], [.48, 1046.5]], 1.7); a.muted = false; a.src = jingle; const p = a.play(); if (p && p.catch) p.catch(() => {});
  return sleep(1100).then(() => { const ok = a.currentTime > .2; if (ok) { M.free = true; change(); } return ok; });
}
export const appleLink = s => 'https://music.apple.com/de/search?term=' + encodeURIComponent(shortTitle(s.t) + ' ' + shortArtist(s.a));
export const spotifyLink = s => 'https://open.spotify.com/track/' + s.id;
/* Cover frühzeitig laden, damit beim Aufdecken nichts nachkommt */
const seen = new Set();
export function preloadCovers() { const q = Q(); if (!q) return; q.s.forEach(id => { const u = cover(id); if (u && !seen.has(u)) { seen.add(u); new Image().src = u; } }); }
