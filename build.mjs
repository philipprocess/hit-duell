/* Baut app.js, app.css und sw.js. Jede Adresse bekommt eine Prüfsumme, damit niemand eine alte Fassung aus dem Zwischenspeicher sieht. */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const sum = f => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8), target = ['es2019', 'safari14', 'chrome80'], log = { logLevel: 'warning' };
await build({ entryPoints: ['src/main.jsx'], bundle: true, minify: true, target, jsx: 'automatic', jsxImportSource: 'preact', define: { SONGS_V: JSON.stringify(sum('songs.json')) }, outfile: 'app.js', ...log });
await build({ entryPoints: ['src/style.css'], bundle: true, minify: true, target: ['safari14', 'chrome80'], external: ['fonts/*'], outfile: 'app.css', ...log });
let h = readFileSync('index.html', 'utf8'); const files = ['app.css', 'config.js', 'app.js'];
for (const f of files) h = h.replace(new RegExp(`"${f.replace('.', '\\.')}(\\?v=\\w+)?"`), `"${f}?v=${sum(f)}"`);
writeFileSync('index.html', h);
const shell = ['./', ...files.map(f => `${f}?v=${sum(f)}`), `songs.json?v=${sum('songs.json')}`, 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', ...readdirSync('fonts').filter(f => f.endsWith('.woff2')).map(f => 'fonts/' + f), ...(h.match(/https:\/\/www\.gstatic\.com\/[^"]+/g) || [])];
const v = createHash('sha1').update(shell.join() + h).digest('hex').slice(0, 8);
writeFileSync('sw.js', readFileSync('src/sw.js', 'utf8').replace('__V__', v).replace('__SHELL__', JSON.stringify(shell)));
console.log('gebaut', shell.slice(1, 5).join(' '), 'sw', v);
