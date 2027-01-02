import { render } from 'preact';
import { useMemo } from 'preact/hooks';
import { params, sleep, LOCAL } from './util.js';
import { store, storeError } from './store.js';
import { loadSongs } from './songs.js';
import { G, onChange, change, enter, enterTv, toast, cleanCode, pid } from './game.js';
import { spBack } from './klassisch.js';
import { watchInstall, serviceWorker, isPhone } from './app.js';
import * as game from './game.js';
import * as rounds from './rounds.js';
import { BYID } from './songs.js';
import { M } from './mstate.js';
import * as mu from './music.js';
import { Phone } from './phone.jsx';
import { Tv } from './tv.jsx';
import { sfxUnlock } from './sfx.js';
import { fx } from './fx.js';

const root = document.getElementById('app');
/* Jeder zu Hause, aber am Computer: Neben den eigenen Antworten steht die große Bühne, die sonst der Fernseher zeigt.
   Sie ist dieselbe Seite in einem Rahmen (?mit=1), stumm und ohne Knöpfe. In der Lobby lädt sie schon unsichtbar vor. */
const roomy = () => !isPhone && innerWidth >= 1080 && innerHeight >= 560;
function Stage({ code, on }) {
  const src = useMemo(() => game.tvUrl() + '&mit=1', [code]);
  return <div class={'side' + (on ? ' on' : '')} onClick={() => toast('Deine Antwort tippst du rechts an.')}><iframe src={src} title="Bühne" tabIndex={-1} /></div>;
}
function App() {
  if (G.tv) return <Tv />;
  const can = !!G.room && game.far() && roomy(), on = can && game.meta().status !== 'lobby'; G.duo = on; fx.off = on; document.documentElement.classList.toggle('duo', on);
  return <>{can && <Stage code={G.code} on={on} />}<Phone /></>;
}
let wide = roomy(); addEventListener('resize', () => { if (roomy() !== wide) { wide = !wide; change(); } });
let queued = false;
onChange(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(<App tick={Math.random()} />, root); }); });

async function start() {
  if (spBack()) return; /* Spotify-Anmeldung der klassischen Version landet auf der Hauptadresse */
  if (!store) { G.fatal = 'Der Spielserver ist nicht erreichbar' + (storeError ? ' (' + storeError.message + ')' : '') + '. Prüf die Internetverbindung.'; change(); return; }
  change();
  store.onLink(v => { G.link = v; change(); });
  try { await loadSongs(); } catch (e) { G.fatal = 'Die Songliste konnte nicht geladen werden (' + e.message + ').'; change(); return; }
  try { await Promise.race([document.fonts.load('800 20px Anybody', 'Aäß1'), sleep(1500)]); } catch (e) {}
  const c = cleanCode(params.get('r')), tv = params.get('tv') === '1';
  if (c.length === 4) {
    try {
      const v = await store.get(c); G.ready = true;
      if (!v || !v.meta) { params.delete('r'); params.delete('tv'); history.replaceState(null, '', location.pathname); toast('Dieses Spiel gibt es nicht mehr.', 5000); }
      else if (v.meta.v !== 5) { location.replace('klassisch/' + location.search); return; }
      else if (tv) enterTv(c); else if (v.meta.host === pid || (v.players && v.players[pid] && v.players[pid].name)) enter(c); else { G.view = 'join'; }
    } catch (e) { G.fatal = 'Der Raum konnte nicht geladen werden (' + e.message + ').'; }
  } else { G.ready = true; if (tv) G.view = 'tvjoin'; else if (params.get('neu')) { G.view = params.get('neu') === '1' ? 'create' : 'join'; params.delete('neu'); } }
  change();
}
/* Jahreszahl-Schriften vorab laden, sonst blitzt beim ersten Mal nichts auf */
try { ['Year70', 'Year80', 'Year10', 'Year20'].forEach(f => document.fonts.load('40px ' + f, '0123456789')); } catch (e) {}
if (LOCAL) window.HD = { game, rounds, BYID, M, mu }; /* für automatische Tests */
start(); watchInstall(change); serviceWorker();
let wake = null;
/* Solange gespielt wird, schaltet sich kein Handy ab. Gäste in der Lobby und nach dem Spiel schon. */
async function awake() {
  const want = !!G.room && (G.isHost || G.tv || game.meta().status === 'play');
  try { if (!('wakeLock' in navigator)) return; if (want && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!want && wake) { const w = wake; wake = null; await w.release(); } } catch (e) {}
}
/* Jeder Fingertipp belebt einen gesperrten oder eingeschlafenen Ton wieder, auf jedem Gerät, das Musik spielt */
addEventListener('click', () => { if (!G.room || G.tv || !(G.isHost || game.far())) return; if (game.iSound()) sfxUnlock(); mu.wakeUp(); if (M.st === 'blocked') { mu.unlockAudio(); M.help = ''; } }, true);
setInterval(awake, 5000); document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; awake(); if (G.room && game.iPlay()) mu.wakeUp(); });
