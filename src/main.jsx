import { render } from 'preact';
import { params, sleep } from './util.js';
import { store, storeError } from './store.js';
import { loadSongs } from './songs.js';
import { G, onChange, change, enter, enterTv, toast, cleanCode, pid } from './game.js';
import { spCallback } from './music.js';
import { Phone } from './phone.jsx';
import { Tv } from './tv.jsx';

const root = document.getElementById('app');
const App = () => G.tv ? <Tv /> : <Phone />;
let queued = false;
onChange(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(<App tick={Math.random()} />, root); }); });

async function start() {
  if (!store) { G.fatal = 'Der Spielserver ist nicht erreichbar' + (storeError ? ' (' + storeError.message + ')' : '') + '. Prüf die Internetverbindung.'; change(); return; }
  change();
  store.onLink(v => { G.link = v; change(); });
  await spCallback().catch(() => {});
  try { await loadSongs(); } catch (e) { G.fatal = 'Die Songliste konnte nicht geladen werden (' + e.message + ').'; change(); return; }
  try { await Promise.race([document.fonts.load('800 20px Anybody', 'Aäß1'), sleep(1500)]); } catch (e) {}
  const c = cleanCode(params.get('r')), tv = params.get('tv') === '1';
  if (c.length === 4) {
    try {
      const v = await store.get(c); G.ready = true;
      if (!v || !v.meta) { params.delete('r'); params.delete('tv'); history.replaceState(null, '', location.pathname); toast('Dieses Spiel gibt es nicht mehr.', 5000); }
      else if (tv) enterTv(c); else if (v.meta.host === pid || (v.players && v.players[pid] && v.players[pid].name)) enter(c); else { G.view = 'join'; }
    } catch (e) { G.fatal = 'Der Raum konnte nicht geladen werden (' + e.message + ').'; }
  } else { G.ready = true; if (tv) G.view = 'tvjoin'; }
  change();
}
/* Jahreszahl-Schriften vorab laden, sonst blitzt beim ersten Mal nichts auf */
try { ['Year70', 'Year80', 'Year10', 'Year20'].forEach(f => document.fonts.load('40px ' + f, '0123456789')); } catch (e) {}
start();
let wake = null;
async function awake() { try { if ('wakeLock' in navigator && !wake && G.room && (G.isHost || G.tv)) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
setInterval(awake, 5000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') awake(); });
