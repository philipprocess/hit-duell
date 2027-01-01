/* Macht die App schnell und startklar: Die Seite selbst kommt immer zuerst aus dem Netz, alles mit Prüfsumme aus dem Speicher.
   Musik, Cover und Spielstände laufen hier nicht durch. Die Liste wird beim Bauen eingesetzt. */
const V = 'hd-c7959513', SHELL = ["./","app.css?v=96631c1c","config.js?v=539dd27c","app.js?v=e88ff34d","songs.json?v=9ec72f3b","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","fonts/anybody-latin-ext.woff2","fonts/anybody-latin.woff2","fonts/year10.woff2","fonts/year20.woff2","fonts/year70.woff2","fonts/year80.woff2","fonts/zeichen.woff2","https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"];
const put = async (c, u) => { try { const q = new Request(u, u.startsWith('http') ? { mode: 'no-cors' } : {}), r = await fetch(q); if (r.ok || r.type === 'opaque') await c.put(q, r); } catch (e) {} };
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => put(c, u))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('hd-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const page = async q => {
  const old = caches.match('./', { ignoreSearch: true });
  try { return await Promise.race([fetch(q), new Promise((_, no) => setTimeout(no, 4000))]); } catch (e) { return (await old) || fetch(q); }
};
const asset = async q => { const hit = await caches.match(q); if (hit) return hit; const r = await fetch(q); if (r.ok || r.type === 'opaque') { const c = await caches.open(V); c.put(q, r.clone()); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), root = new URL('./', self.location).pathname, mine = u.origin === self.location.origin && u.pathname.startsWith(root) && !/\/(klassisch\/|alt\.html|sw\.js)/.test(u.pathname);
  if (q.method !== 'GET' || q.headers.has('range')) return;
  if (mine && q.mode === 'navigate') e.respondWith(page(q)); else if (mine || u.href.startsWith('https://www.gstatic.com/firebasejs/')) e.respondWith(asset(q));
});
