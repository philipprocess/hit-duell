/* Minispiele: Auswahl von Jahr und Songs, Ablauf der Schritte, Wertung. Reine Rechenregeln ohne Anzeige. */
import { BYID, SONGS, YEARS, judge, shortTitle, gnorm } from './songs.js';
import { shuffle } from './util.js';
import { RACE_MS } from './timing.js';

export const GAMES = {
  hit: { name: 'Hitparade', rule: 'Vier Songs, welcher ist der größte Hit? Sortier sie nach ihren Spotify-Streams.', w: 3 },
  blitz: { name: 'Blitzraten', rule: 'Drei Songs. Tipp an, welcher gerade läuft. Schnelle Antworten bringen mehr Punkte.', rule3: 'Drei Songs. Schreib auf, wie sie heißen und wer sie singt.', w: 3 },
  jahr: { name: 'Zeitreise', rule: 'Drei Songs. Aus welchem Jahr sind sie? Je näher du liegst, desto mehr Punkte.', w: 2 },
  mehr: { name: 'Mehr oder weniger', rule: 'Hat der neue Song mehr Streams als der davor? Jede richtige Antwort in Folge bringt mehr Punkte.', w: 2 },
  duell: { name: 'Duell', rule: 'Zwei treten gegeneinander an. Alle anderen setzen auf den Sieger.', rule2: 'Ihr zwei gegeneinander. Wer zuerst richtig tippt, holt den Song.', min: 2, w: 2 },
  mic: { name: 'Mikro frei', rule: 'Die Musik stoppt mitten im Song, einer singt weiter. Die anderen stimmen ab.', min: 3, w: 1 },
  finale: { name: 'Finale', rule: 'Ein letzter Song, nur wenige Sekunden lang. Setz so viele Punkte, wie du dich traust.' }
};
export const ruleOf = (g, lvl, n) => (g === 'blitz' && lvl === 3 && GAMES.blitz.rule3) || (g === 'duell' && n < 3 && GAMES.duell.rule2) || GAMES[g].rule;
export const ALL = ['hit', 'blitz', 'jahr', 'mehr', 'duell', 'mic'];
const WARM = ['blitz', 'hit', 'mehr'];
export const LEVELS = { 1: 'Locker', 2: 'Normal', 3: 'Kenner' };
export const decKey = y => Math.floor(y / 10) * 10;

/* ---------- Zufall mit Gedächtnis ---------- */
const rnd = Math.random;
const weighted = (arr, f) => { const w = arr.map(f); let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) if ((x -= w[i]) <= 0) return arr[i]; return arr[arr.length - 1]; };
const sinceLast = (hist, ok) => { let n = 0; for (let i = hist.length - 1; i >= 0 && !ok(hist[i]); i--) n++; return n; };

/* Jahrzehnte, die der Gruppe liegen. Mögen alle etwas anderes, gibt es keine Lieblinge: Dann reicht die gleichmäßige Mischung. */
export function hotDecades(aff, dec) {
  const top = Math.max(0, ...dec.map(d => aff[d] || 0)), v = dec.filter(d => (aff[d] || 0) > .2 && aff[d] >= .6 * top);
  return v.length <= dec.length * .6 ? v : [];
}
/* Nie zweimal dasselbe Jahrzehnt hintereinander, lange nicht gesehene öfter, spätestens jede dritte Runde ein Liebling */
export function nextDecade(ctx, not = []) {
  const { dec, hist, aff } = ctx, last = hist.length ? hist[hist.length - 1].d : 0, hot = hotDecades(aff, dec);
  let free = dec.filter(d => d !== last && !not.includes(d)); if (!free.length) free = dec.filter(d => !not.includes(d)); if (!free.length) free = dec;
  const hf = free.filter(d => hot.includes(d)), cf = free.filter(d => !hot.includes(d)), dry = sinceLast(hist, h => hot.includes(h.d));
  const c = hf.length && (dry >= 2 || !cf.length || rnd() < .34) ? hf : cf.length ? cf : free;
  return weighted(c, d => 1 + sinceLast(hist, h => h.d === d));
}
/* Goldenes Jahr: selten, aber nie öfter als fünf Runden am Stück keins */
const goldNow = ctx => { if (!ctx.hist.length) return false; const n = sinceLast(ctx.hist, h => h.gold); return rnd() < (n >= 5 ? 1 : n >= 3 ? .42 : n >= 1 ? .17 : .05); };
export function nextGame(ctx) {
  const can = ctx.games.filter(g => (GAMES[g].min || 1) <= ctx.ids.length); if (!can.length) return 'blitz';
  /* Zum Warmwerden etwas Einfaches, danach erst jedes Spiel einmal, bevor sich eins wiederholt */
  const warm = can.filter(g => WARM.includes(g)); if (!ctx.hist.length && warm.length) return weighted(warm, g => GAMES[g].w);
  const last = ctx.hist.length ? ctx.hist[ctx.hist.length - 1].g : '', free = can.length > 1 ? can.filter(g => g !== last) : can, cnt = g => ctx.hist.filter(h => h.g === g).length, low = Math.min(...free.map(cnt));
  return weighted(free.filter(g => cnt(g) === low), g => GAMES[g].w);
}

/* ---------- Songs aussuchen ---------- */
/* Erst Songs, die an den letzten Abenden nicht dran waren, dann alle passenden, notfalls auch weniger bekannte */
const pool = (y, ctx, need) => { const all = SONGS[y] || []; for (let l = ctx.lvl; l <= 3; l++) { const a = all.filter(s => s.f <= l && !ctx.used.has(s.id)), b = a.filter(s => !ctx.old.has(s.id)); if (b.length >= need) return b; if (a.length >= need) return a; } return all.slice(); };
function pickYear(d, ctx, need) {
  const ys = YEARS.filter(y => decKey(y) === d), can = (y, old) => (SONGS[y] || []).filter(s => s.f <= ctx.lvl && !ctx.used.has(s.id) && (old || !ctx.old.has(s.id))).length >= need, neu = y => !ctx.usedY.has(y);
  for (const f of [y => neu(y) && can(y), y => neu(y) && can(y, 1), y => can(y, 1), neu]) { const a = ys.filter(f); if (a.length) return a[Math.floor(rnd() * a.length)]; }
  return ys[Math.floor(rnd() * ys.length)];
}
const GAP = [0, 1.22, 1.13, 1.05];
/* Streams müssen sich deutlich genug unterscheiden, sonst ist es reines Raten */
function spread(list, n, gap, ok) {
  for (let g = gap; g > .99; g -= .03) for (let k = 0; k < 60; k++) { const a = shuffle(list.slice()).slice(0, n); if (ok(a, Math.max(1.004, g))) return a; }
  return shuffle(list.slice()).slice(0, n);
}
const apart = (a, g) => { const s = a.slice().sort((x, z) => z.p - x.p); return s.every((x, i) => !i || s[i - 1].p / x.p >= g); };
const chained = (a, g) => { let up = 0; const ok = a.every((x, i) => { if (!i) return true; const u = x.p > a[i - 1].p; up += u ? 1 : 0; return (u ? x.p / a[i - 1].p : a[i - 1].p / x.p) >= g; }); return ok && up > 0 && up < a.length - 1; };
const act = a => gnorm(a.split(/,|&| feat/i)[0]);
/* Drei falsche Antworten, die glaubwürdig klingen: ähnliche Zeit, am liebsten dieselbe Richtung */
export function options(s, ctx, avoid = new Set()) {
  const span = ctx.lvl === 1 ? 7 : 4, lv = Math.max(ctx.lvl === 3 ? 2 : ctx.lvl, 1), t0 = gnorm(shortTitle(s.t));
  let all = YEARS.filter(y => Math.abs(y - s.y) <= span).flatMap(y => SONGS[y]).filter(x => x.id !== s.id && !avoid.has(x.id) && x.f <= lv && act(x.a) !== act(s.a) && gnorm(shortTitle(x.t)) !== t0);
  const same = shuffle(all.filter(x => x.k === s.k)), rest = shuffle(all.filter(x => x.k !== s.k)), out = [], seen = new Set();
  const take = (a, n) => { for (const x of a) { if (out.length >= n) return; if (seen.has(act(x.a)) || out.includes(x)) continue; seen.add(act(x.a)); out.push(x); } };
  take(same, ctx.lvl === 1 ? 2 : 3); take(rest, 3); take(same, 3);
  return shuffle([s.id, ...out.map(x => x.id)]);
}
const least = (ids, cnt) => { const m = Math.min(...ids.map(i => cnt[i] || 0)); return shuffle(ids.filter(i => (cnt[i] || 0) === m)); };

export function buildRound(ctx, g) {
  const d = nextDecade(ctx), q = { g, d }; let y, a;
  const one = (dd, ok) => { for (let k = 0; k < 30; k++) { const yy = pickYear(dd, ctx, 3), p = pool(yy, ctx, 1).filter(ok || (() => true)); if (p.length) return p[Math.floor(rnd() * p.length)]; } return pool(pickYear(dd, ctx, 1), ctx, 1)[0]; };
  if (g === 'hit') { y = pickYear(d, ctx, 4); a = spread(pool(y, ctx, 4), 4, GAP[ctx.lvl], apart); }
  else if (g === 'mehr') { y = pickYear(d, ctx, 6); a = spread(pool(y, ctx, 6), 6, GAP[ctx.lvl], chained); }
  else if (g === 'blitz') { y = pickYear(d, ctx, 3); a = shuffle(pool(y, ctx, 3).slice()).slice(0, 3); }
  else if (g === 'duell') { y = pickYear(d, ctx, 3); a = shuffle(pool(y, ctx, 3).slice()).slice(0, 3); const o = least(ctx.ids, ctx.dueled), p = o.length > 1 ? o : o.concat(least(ctx.ids.filter(i => !o.includes(i)), ctx.dueled)); q.a = p[0]; q.b = p[1]; }
  else if (g === 'jahr') {
    /* Drei Songs, möglichst aus drei verschiedenen Jahrzehnten */
    a = [one(d)]; y = 0;
    while (a.length < 3) {
      const not = a.map(s => decKey(s.y)), fresh = s => !a.some(x => x.id === s.id); let s = null;
      for (let k = 0; k < 40 && !s; k++) { const x = one(nextDecade(ctx, ctx.dec.length > not.length ? not : not.slice(-1))); if (x && fresh(x)) s = x; }
      a.push(s || ctx.dec.flatMap(e => YEARS.filter(z => decKey(z) === e)).flatMap(z => SONGS[z]).find(fresh));
    }
  }
  else if (g === 'mic') { const s = one(d, x => x.f === 1 && x.k !== 'h' && x.k !== 'l'); y = s.y; a = [s]; }
  else { const s = one(d); y = s.y; a = [s]; }
  q.y = y; q.s = a.map(s => s.id);
  if (g === 'blitz' || g === 'duell' || g === 'finale') { const av = new Set(q.s); q.o = a.map(s => options(s, ctx, av)); }
  if (g !== 'finale' && goldNow(ctx)) q.gold = 1;
  return q;
}

/* ---------- Ablauf der Schritte ---------- */
export const REEL_MS = 4000, CARD_AT = REEL_MS + 900, GRACE = 700;
/* Zwei Tempi. Gemütlich (slow): Jahr ziehen und Runde starten tippt der Admin an, die Fristen sind weit, und die Musik darf ausspielen.
   Zügig: alles läuft von allein. 0 heißt: warten, bis der Admin weitertippt. */
export const introMs = (q, seen, slow) => slow ? 0 : CARD_AT + (q.g === 'finale' ? 9000 : seen ? 7500 : 10500);
export const goldMs = slow => slow ? 5200 : 3600;
export const tableMs = slow => slow ? 0 : 17000;
/* Sind alle fertig, bleibt ein Moment bis zur Auflösung. Gemütlich läuft jeder Song vorher mindestens so lange. */
export const settleMs = slow => slow ? 2000 : 900;
export const hearMs = (sp, slow) => !slow || sp.cut ? 0 : ['ask', 'text', 'year'].includes(sp.kind) ? 10000 : sp.kind === 'more' ? 5000 : 0;
/* Spiellängen am Maßstab von Mario Party: gemütlich etwa 30, 60 und 90 Minuten */
export const LENGTHS = [12, 24, 36], MORE = 6;
/* Nach so vielen Runden ist Halbzeit: Pause und ein neuer Joker für alle */
export const halfOf = N => N >= 10 ? Math.floor(N / 2) : 0;
/* Welches Jahr das Zählwerk nach e Millisekunden zeigt: erst schnell, dann immer langsamer */
export const reelAt = (w, e) => e >= REEL_MS ? -1 : Math.floor(w.length * Math.pow(Math.max(0, e) / REEL_MS, 1 / 2.1));
export function makeReel(q, ctx) {
  const ys = ctx.dec.flatMap(d => YEARS.filter(y => decKey(y) === d)), hot = hotDecades(ctx.aff, ctx.dec), isHot = hot.includes(q.d);
  /* Kurz vor Schluss ein Jahr aus der anderen Ecke: knapp daneben oder gerade noch Glück gehabt */
  const other = ys.filter(y => decKey(y) !== q.d && (!hot.length || hot.includes(decKey(y)) !== isHot)), pick = a => a[Math.floor(rnd() * a.length)], w = [];
  for (let i = 0; i < 15; i++) { let y; for (let k = 0; k < 9; k++) { y = pick(ys); if (y !== w[i - 1]) break; } w.push(y); }
  const near = other.length ? other : ys; w.push(pick(near), pick(near)); return w.join(',');
}
/* e: lvl, slow (gemütlich), n Mitspieler, ids */
export function stepOf(q, k, e) {
  const t = (quick, slow) => e.slow ? slow : quick, others = (...x) => e.ids.filter(i => !x.includes(i));
  switch (q.g) {
    case 'hit': return { kind: 'rank', clips: q.s, clip: t(9000, 14000), T: t(54000, 90000), show: RACE_MS + t(8000, 20000) };
    case 'blitz': return { kind: e.lvl === 3 ? 'text' : 'ask', song: q.s[k], opts: q.o[k], n: 3, T: e.lvl === 3 ? t(42000, 75000) : t(20000, 45000), fast: t(16000, 25000), show: t(12000, 24000) };
    case 'jahr': return { kind: 'year', song: q.s[k], n: q.s.length, T: t(28000, 50000), show: t(12000, 24000) };
    case 'mehr': return { kind: 'more', prev: q.s[k], song: q.s[k + 1], n: 5, T: t(14000, 30000), show: t(6500, 11000) };
    case 'duell': return k === 0 ? { kind: 'bet', who: others(q.a, q.b), T: t(15000, 30000), show: 0 } : { kind: 'duel', song: q.s[k - 1], opts: q.o[k - 1], who: [q.a, q.b], n: 3, T: t(18000, 30000), show: t(8000, 18000) };
    case 'mic': return [{ kind: 'dare', T: t(15000, 30000), show: 0 }, { kind: 'listen', song: q.s[0], who: [], T: t(13000, 15000), show: 0 }, { kind: 'sing', who: [], T: t(10000, 12000), show: 0 }, { kind: 'vote', who: others(q.a), T: t(14000, 25000), show: t(8000, 14000) }][k];
    default: return k === 0 ? { kind: 'stake', T: t(25000, 45000), show: 0 } : { kind: 'ask', fin: true, song: q.s[0], opts: q.o[0], n: 1, cut: CUT[e.lvl], T: t(22000, 35000), show: FIN_AT + finStep(e.n) * e.n + t(7000, 10000) };
  }
}
/* So viele Sekunden Musik gibt es im Finale */
export const CUT = [0, 3, 2, 2], FIN_AT = 2100;
/* Abstand, in dem die Ergebnisse im Finale aufgedeckt werden. Ab elf Leuten etwas dichter, damit es nicht zäh wird. */
export const finStep = n => Math.min(1300, 13000 / Math.max(1, n));
/* Ab wann das Handy das Ergebnis des Finales zeigt: nicht vor dem Fernseher */
export const finMs = (n, tv) => FIN_AT + 300 + (tv ? finStep(n) * n : 0);
/* Richtige Wette im Duell, die Hälfte bei unentschieden */
export const BET = 150;
export const firstStep = (q, e) => q.g === 'duell' && e.n < 3 ? 1 : 0;
/* Gewonnene Songs im Duell */
export const duelWins = (q, rs) => { const w = { [q.a]: 0, [q.b]: 0 }; for (const k of [1, 2, 3]) for (const id of [q.a, q.b]) if (rs && rs[k] && rs[k][id] && rs[k][id].ok) w[id]++; return w; };
/* Nächster Schritt oder -1 für die Punktetabelle */
export function nextStep(q, k, rs) {
  switch (q.g) {
    case 'hit': return -1;
    case 'blitz': return k < 2 ? k + 1 : -1;
    case 'jahr': return k < q.s.length - 1 ? k + 1 : -1;
    case 'mehr': return k < 4 ? k + 1 : -1;
    case 'duell': { if (k === 0) return 1; const w = duelWins(q, rs); return k >= 3 || w[q.a] > 1 || w[q.b] > 1 ? -1 : k + 1; }
    case 'mic': return k < 3 ? k + 1 : -1;
    default: return k < 1 ? 1 : -1;
  }
}

/* ---------- Wertung ---------- */
export const YEAR_PTS = [100, 80, 65, 50, 40, 30, 20, 10];
export const orderOf = ids => ids.map((_, i) => i).sort((a, b) => BYID[ids[b]].p - BYID[ids[a]].p);
const five = n => Math.round(n / 5) * 5;
/* an: Antworten { id: { v, t } }, ergibt { id: { p Punkte, ok, d Aufschlüsselung } } */
export function judgeStep(q, k, sp, an, e, rs, scores) {
  const out = {}, ids = sp.who || e.ids, put = (id, p, ok, d) => { out[id] = { p, ok: ok ? 1 : 0 }; if (d !== undefined) out[id].d = d; };
  if (sp.kind === 'rank') { const ord = orderOf(q.s); ids.forEach(id => { const v = an[id] ? String(an[id].v).split(',').map(Number) : []; let p = 0, d = ''; ord.forEach((x, i) => { const at = v.indexOf(x), c = at === i ? 2 : at >= 0 && Math.abs(at - i) === 1 ? 1 : 0; d += c; p += c === 2 ? 60 : c === 1 ? 20 : 0; }); if (d === '2222') p += 60; put(id, v.length ? p : 0, d === '2222', v.length ? d : '0000'); }); }
  else if (sp.kind === 'ask') ids.forEach(id => { const a = an[id], ok = a && sp.opts[a.v] === sp.song; if (sp.fin) { const s = (rs && rs[0] && rs[0][id] && rs[0][id].d) || 0; put(id, ok ? s : -s, ok, s); } else put(id, ok ? 50 + five(50 * Math.max(0, 1 - a.t / sp.fast)) : 0, ok, a ? undefined : 'x'); });
  else if (sp.kind === 'text') ids.forEach(id => { const r = judge(an[id] && an[id].v, BYID[sp.song]); put(id, 50 * (r.t + r.a), r.t && r.a, '' + r.t + r.a); });
  else if (sp.kind === 'year') ids.forEach(id => { const a = an[id], df = a ? Math.abs(a.v - BYID[sp.song].y) : 99; put(id, YEAR_PTS[df] || 0, df === 0, df); });
  else if (sp.kind === 'more') { const up = BYID[sp.song].p > BYID[sp.prev].p ? 1 : 0; ids.forEach(id => { const ok = an[id] && an[id].v === up; let n = 0; for (let j = k - 1; j >= 0 && rs && rs[j] && rs[j][id] && rs[j][id].ok; j--) n++; put(id, ok ? 20 * (n + 1) : 0, ok, ok ? n + 1 : 0); }); }
  else if (sp.kind === 'duel') { const good = ids.filter(id => an[id] && sp.opts[an[id].v] === sp.song).sort((a, b) => an[a].t - an[b].t); ids.forEach(id => put(id, id === good[0] ? 100 : 0, id === good[0])); }
  else if (sp.kind === 'bet') ids.forEach(id => put(id, 0, 0, an[id] ? an[id].v : ''));
  else if (sp.kind === 'dare') ids.forEach(id => put(id, 0, an[id] && an[id].v === 1));
  else if (sp.kind === 'vote') { const v = ids.filter(id => an[id]), yes = v.filter(id => an[id].v === 1).length; const maj = yes * 2 === v.length ? -1 : yes * 2 > v.length ? 1 : 0; ids.forEach(id => { const ok = an[id] && (maj < 0 || an[id].v === maj); put(id, ok ? 50 : 0, ok, an[id] ? an[id].v : ''); }); put(q.a, v.length ? 60 + Math.round(24 * yes / v.length) * 10 : 120, yes * 2 >= v.length, yes + '/' + v.length); }
  else if (sp.kind === 'stake') ids.forEach(id => { const pc = an[id] ? an[id].v : 0, s = Math.max(scores[id] || 0, 0); put(id, 0, 0, pc === 100 ? Math.max(s, 100) : five(s * pc / 100)); });
  return out;
}
/* Zusatzpunkte am Rundenende: Siegprämie im Duell und gewonnene Wetten */
export function extras(q, rs, ids) {
  const out = {}; if (q.g !== 'duell') return out;
  const w = duelWins(q, rs), win = w[q.a] === w[q.b] ? '' : w[q.a] > w[q.b] ? q.a : q.b; if (win) out[win] = 100;
  ids.forEach(id => { if (id === q.a || id === q.b) return; const b = rs && rs[0] && rs[0][id] ? rs[0][id].d : ''; if (!b) return; out[id] = win ? (b === win ? BET : 0) : BET / 2; });
  return out;
}
/* Ungefähre Dauer in Minuten */
export const minutes = (rounds, slow, lvl) => Math.round(((rounds - 1) * (slow ? 2.5 : 1.8) * (lvl === 3 ? 1.15 : 1) + 2) / 5) * 5;
