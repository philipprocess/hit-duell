/* Datenhaltung: Firebase Realtime Database oder lokaler Testmodus (?local=1) */
import { ls, LOCAL } from './util.js';

function setPath(obj, path, val) { const k = path.split('/'); let o = obj; for (let i = 0; i < k.length - 1; i++) { if (typeof o[k[i]] !== 'object' || o[k[i]] === null) o[k[i]] = {}; o = o[k[i]]; } if (val === null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = val; }

function localStore() {
  const key = c => 'hd-local-' + c, subs = {};
  window.addEventListener('storage', e => { if (e.key && e.key.startsWith('hd-local-')) { const c = e.key.slice(9); (subs[c] || []).forEach(f => f(e.newValue ? JSON.parse(e.newValue) : null)); } });
  const read = c => { const v = ls.get(key(c)); return v ? JSON.parse(v) : null; };
  return {
    async exists(c) { return !!read(c); },
    async get(c) { return read(c); },
    async create(c, data) { ls.set(key(c), JSON.stringify(data)); },
    async update(c, patch) { const r = read(c) || {}; for (const [p, v] of Object.entries(patch)) setPath(r, p, v); ls.set(key(c), JSON.stringify(r)); (subs[c] || []).forEach(f => f(r)); },
    watch(c, cb) { (subs[c] = subs[c] || []).push(cb); setTimeout(() => cb(read(c)), 0); return () => { subs[c] = (subs[c] || []).filter(f => f !== cb); }; },
    async remove(c) { ls.del(key(c)); (subs[c] || []).forEach(f => f(null)); },
    presence() { return () => {}; },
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
