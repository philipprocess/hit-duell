/* Baut app.js und app.css und hängt eine Prüfsumme an die Adressen, damit niemand eine alte Fassung aus dem Zwischenspeicher bekommt */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
await build({ entryPoints: ['src/main.jsx'], bundle: true, minify: true, target: ['es2019', 'safari14', 'chrome80'], jsx: 'automatic', jsxImportSource: 'preact', outfile: 'app.js', logLevel: 'warning' });
await build({ entryPoints: ['src/style.css'], bundle: true, minify: true, target: ['safari14', 'chrome80'], external: ['fonts/*'], outfile: 'app.css', logLevel: 'warning' });
const sum = f => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8);
let h = readFileSync('index.html', 'utf8');
for (const f of ['app.js', 'app.css']) h = h.replace(new RegExp(`"${f.replace('.', '\\.')}(\\?v=\\w+)?"`), `"${f}?v=${sum(f)}"`);
writeFileSync('index.html', h); console.log('gebaut', h.match(/app\.\w+\?v=\w+/g).join(' '));
