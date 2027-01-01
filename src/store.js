/* Datenhaltung: Firebase Realtime Database oder lokaler Testmodus (?local=1) */
import { ls, LOCAL } from './util.js';

function setPath(obj, path, val) { const k = path.split('/'); let o = obj; for (let i = 0; i < k.length - 1; i++) { if (typeof o[k[i]] !== 'object' || o[k[i]] === null) o[k[i]] = {}; o = o[k[i]]; } if (val === null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = val; }

/* Der Testmodus verhält sich wie die echte Datenbank: Leeres fällt weg, fortlaufende Zahlenschlüssel werden zu Listen,
   undefined und sich überschneidende Pfade sind Fehler. Sonst fiele so etwas erst im Spiel auf. */
const like = v => {
  if (v === null || v === undefined || typeof v !== 'object') return v;
  const o = {}; let n = 0, max = -1, ints = true;
  for (const k of Object.keys(v)) { const x = like(v[k]); if (x === null || x === undefined) continue; o[k] = x; n++; if (/^(0|[1-9]\d*)$/.test(k)) max = Math.max(max, +k); else ints = false; }
  if (!n) return null; if (ints && max < 2 * n) { const a = []; for (const k in o) a[k] = o[k]; return a; } return o;
};
function strict(patch) {
  const deep = (v, p) => { if (v === undefined || (typeof v === 'number' && !isFinite(v))) throw new Error('Datenbank: ungültiger Wert in ' + p); if (v && typeof v === 'object') for (const k in v) { if (/[.#$\[\]/]/.test(k)) throw new Error('Datenbank: Schlüssel ' + k); deep(v[k], p + '/' + k); } };
  const ks = Object.keys(patch); ks.forEach(k => { deep(patch[k], k); if (ks.some(z => z !== k && z.startsWith(k + '/'))) throw new Error('Datenbank: Pfade überschneiden sich bei ' + k); });
}
function localStore() {
  const key = c => 'hd-local-' + c, subs = {};
  window.addEventListener('storage', e => { if (e.key && e.key.startsWith('hd-local-')) { const c = e.key.slice(9); (subs[c] || []).forEach(f => f(e.newValue ? like(JSON.parse(e.newValue)) : null)); } });
  const read = c => { const v = ls.get(key(c)); return v ? JSON.parse(v) : null; };
  return {
    async exists(c) { return !!read(c); },
    async get(c) { return like(read(c)); },
    async create(c, data) { strict(data); ls.set(key(c), JSON.stringify(data)); },
    async update(c, patch) { strict(patch); const r = read(c) || {}; for (const [p, v] of Object.entries(patch)) setPath(r, p, v); ls.set(key(c), JSON.stringify(r)); (subs[c] || []).forEach(f => f(like(r))); },
    watch(c, cb) { (subs[c] = subs[c] || []).push(cb); setTimeout(() => cb(like(read(c))), 0); return () => { subs[c] = (subs[c] || []).filter(f => f !== cb); }; },
    async remove(c) { ls.del(key(c)); (subs[c] || []).forEach(f => f(null)); },
    presence() { return () => {}; }, hostPresence() { return () => {}; },
    tvPresence(c, id, val) { this.update(c, { ['tv/' + id]: val }); const off = () => this.update(c, { ['tv/' + id]: null }); window.addEventListener('pagehide', off); return off; },
    serverNow: () => Date.now(), onLink(cb) { cb(true); }
  };
}

function fireStore() {
  firebase.initializeApp(window.FIREBASE_CONFIG);
  const db = firebase.database(), ref = c => db.ref('rooms/' + c), con = db.ref('.info/connected');
  let off = 0; db.ref('.info/serverTimeOffset').on('value', s => { off = s.val() || 0; });
  return {
    async exists(c) { const s = await ref(c).child('meta').get(); return s.exists(); },
    async get(c) { const s = await ref(c).get(); return s.val(); },
    async create(c, data) { await ref(c).set(data); },
    async update(c, patch) { await ref(c).update(patch); },
    watch(c, cb, onErr) { const r = ref(c); const f = s => cb(s.val()); r.on('value', f, e => onErr && onErr(e)); return () => r.off('value', f); },
    async remove(c) { await ref(c).remove(); },
    presence(c, p) {
      const pr = db.ref('rooms/' + c + '/players/' + p + '/on');
      const f = s => { if (s.val() === true) { pr.onDisconnect().set(false); pr.set(true); } }; con.on('value', f);
      return () => { con.off('value', f); pr.onDisconnect().cancel(); };
    },
    /* Fällt das Gerät des Admins aus, vermerkt der Server die Zeit, damit jemand anderes übernehmen kann */
    hostPresence(c) {
      const gr = db.ref('rooms/' + c + '/meta/gone');
      const f = s => { if (s.val() === true) { gr.onDisconnect().set(firebase.database.ServerValue.TIMESTAMP); gr.remove(); } }; con.on('value', f);
      return () => { con.off('value', f); gr.onDisconnect().cancel(); };
    },
    /* Fernseher meldet sich im Raum an, damit Handys und Admin wissen, dass einer da ist */
    tvPresence(c, id, val) {
      const tr = db.ref('rooms/' + c + '/tv/' + id); let cur = val;
      const f = s => { if (s.val() === true) { tr.onDisconnect().remove(); tr.set(cur); } }; con.on('value', f);
      return () => { con.off('value', f); tr.onDisconnect().cancel(); tr.remove(); };
    },
    serverNow: () => Date.now() + off,
    onLink(cb) { con.on('value', s => cb(s.val() === true)); }
  };
}
export let store = null, storeError = null;
try { store = LOCAL ? localStore() : fireStore(); } catch (e) { storeError = e; }
