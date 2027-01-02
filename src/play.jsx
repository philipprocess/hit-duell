/* Handy-Ansichten einer Runde: Jahr ziehen, antworten und einloggen, auflösen, Zwischenstand */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { clamp, fmt, fp, punkte, punkten, plus, calm } from './util.js';
import { BYID, shortTitle, tinyTitle, shortArtist, fullArtist } from './songs.js';
import { Count, Fit, Icon, Sleeve, Timer, Token, Toks, Year, useGuard, useReel, usePast } from './ui.jsx';
import * as ru from './rounds.js';
import * as g from './game.js';
import { pid, S, Q, G } from './game.js';
import { play } from './sfx.js';
import { fx } from './fx.js';
import { RACE, RACE_MS } from './timing.js';
import { Frame, Head, Btn } from './phone.jsx';

const title = id => tinyTitle(BYID[id].t), artist = id => shortArtist(BYID[id].a);
const name = id => id === pid ? 'Du' : g.P(id).name;
const snd = f => { if (g.iSound()) f(); };

/* ---------- Rahmen mit Uhr und Steuerleiste ---------- */
export function Round() {
  const s = S(), q = Q(), [sheet, setSheet] = useState(''); usePast(s.ph === 'intro' ? ru.REEL_MS : 0);
  const k = s.n + s.ph + s.k, y = g.worldYear(), tv = g.tvOn();
  useEffect(() => { scrollTo(0, 0); }, [s.n, s.k, s.ph === 'ask' || s.ph === 'load' ? 'a' : s.ph]);
  const V = s.ph === 'intro' ? Intro : s.ph === 'gold' ? Gold : s.ph === 'load' || s.ph === 'ask' ? Ask : s.ph === 'show' ? Show : Table;
  return <Frame y={y} quick={s.ph === 'intro'} cls={'rd p-' + s.ph} head={<Head sheet={sheet} setSheet={setSheet} />} top={<Timer cls={s.ph === 'ask' || s.ph === 'load' ? '' : 'hid'} onSec={n => snd(() => play.sec(n === 1))} />} dock={G.isHost && <Dock />}>
    {s.pz && <p class="paused">Spiel angehalten.{!G.isHost && ' Gleich geht es weiter.'}</p>}
    <V key={s.ph === 'load' || s.ph === 'ask' ? s.n + 'a' + s.k : k} q={q} sp={g.step()} tv={tv} />
  </Frame>;
}
/* Leiste des Admins: immer an derselben Stelle, immer genau eine Sache zu tun */
function Dock() {
  const s = S(), q = Q(), sp = g.step(), card = usePast(s.ph === 'intro' ? ru.CARD_AT : 0), ask = s.ph === 'ask' || s.ph === 'load', all = ask ? g.expected(sp).filter(g.on) : [], miss = ask ? g.missing() : [];
  const slow = usePast(1500), late = s.ph === 'load' && slow && g.far() ? g.tuning() : [];
  const hier = g.where(), tap = useGuard(hier + !!s.pz), go = tap(() => g.skip(hier));
  const main = s.pz ? ['Weiterspielen', tap(g.resume)] : s.ph === 'table' ? [s.n + 2 >= s.N ? 'Zum Finale' : g.halftime() ? 'Zweite Hälfte starten' : 'Nächstes Jahr ziehen', go] : s.ph === 'show' ? [q.g === 'finale' ? 'Zur Siegerehrung' : 'Weiter', go] : s.ph === 'intro' || s.ph === 'gold' ? ['Los geht’s', go, !card] : null;
  return <div class="dk">{main ? <Btn disabled={main[2]} onClick={main[1]}>{main[0]}</Btn>
    : <div class="dkm">{late.length ? <p>Lädt noch bei <Toks ids={late} max={4} /></p> : s.ph === 'load' ? <p>Musik startet …</p> : miss.length ? <p>Fehlen noch <Toks ids={miss} max={5} /></p> : <p>{all.length ? 'Alle sind fertig.' : 'Läuft …'}</p>}<button type="button" class="lnk" onClick={go}>{!all.length ? 'Überspringen' : sp.show ? 'Jetzt auflösen' : 'Nicht warten'}</button></div>}</div>;
}
/* Worauf gerade alle warten, solange der Admin weitertippt. Steht die Bühne daneben, sagt sie das schon. */
const Next = ({ children }) => !G.isHost && !G.duo && !S().T && !S().pz ? <p class="next">{g.hostName()} {children}</p> : null;

/* ---------- Neue Runde ---------- */
function Intro({ q }) {
  const s = S(), yr = useReel(q, end => snd(() => { if (end) play.hit(); else play.tick(); })), card = usePast(ru.CARD_AT), fin = q.g === 'finale', n = g.env().n, stand = !yr;
  const jk = g.jokerNow(pid), open = !fin && g.me() && (jk || g.jokerFree(pid)), last = s.n === s.N - 2 ? 'Letzte Chance vor dem Finale.' : g.halftime() ? 'Letzte Chance, zur Halbzeit kommt ein neuer.' : '';
  useEffect(() => { if (g.S().t0 && g.elapsed() < 400) snd(play.whoosh); }, []);
  const joker = <button type="button" class={'jk' + (jk ? ' on' : '')} aria-pressed={jk} onClick={() => g.setJoker(!jk)}><b>×2</b><span><strong>{jk ? 'Joker gesetzt' : 'Joker setzen?'}</strong><small>{jk ? 'Diese Runde zählt für dich doppelt.' : last || 'Verdoppelt deine Punkte in dieser Runde.'}</small></span></button>;
  /* Jahr und Regeln stehen groß auf der Bühne, hier bleibt nur der eigene Joker */
  if (G.duo) return card && open ? <section class="card gm sho">{joker}</section> : <p class="wait">{fin ? 'Gleich geht es um alles.' : 'Gleich geht es los.'}</p>;
  return <div class="intro">
    <p class="in-r">{fin ? 'Letzte Runde' : `Runde ${s.n + 1} von ${s.N}`}</p>
    {fin ? <p class="in-fin"><Fit max={92} min={50} wide={118} lines={1}>Finale</Fit></p>
      : <div class={'in-y' + (stand ? ' hit' : '')}>{stand && !q.y ? <Year y={0} val="????" cls="q4x" /> : <Year y={yr || q.y} />}</div>}
    <section class={'card gm' + (card ? ' sho' : '')}>
      {!fin && <h1>{ru.GAMES[q.g].name}</h1>}<p class="lead">{s.swap ? 'Keiner wollte singen, also wird geraten. ' : ''}{ru.ruleOf(q.g, g.cfg().lvl, n)}</p>
      {open && joker}
    </section>
    {card && <Next>startet die Runde.</Next>}
  </div>;
}
function Gold({ q }) {
  useEffect(() => { snd(() => { play.gold(); fx.sides(60); }); if (!g.iSound()) fx.sides(40); }, []);
  return <div class="goldp"><Icon n="fire" /><h1>Goldenes Jahr!</h1><p>{g.jokerNow(pid) ? 'Alle Punkte zählen doppelt, mit deinem Joker sogar dreifach.' : 'Alle Punkte zählen in dieser Runde doppelt.'}</p></div>;
}

/* ---------- Antworten ---------- */
/* Ruft f kurz vor Ablauf der Zeit auf: Was schon eingetragen ist, zählt auch ohne „Einloggen“ */
function useLast(f) {
  const s = S(), ref = useRef(); ref.current = f;
  useEffect(() => { if (s.ph !== 'ask' || !s.T || s.pz) return; const t = setTimeout(() => { if (!g.ans()[pid]) ref.current(); }, Math.max(0, s.T - g.elapsed() - 120)); return () => clearTimeout(t); }, [s.ph, s.t0, s.T, s.pz]);
}
/* Stand unter der Antwort: eingeloggt, und auf wen noch gewartet wird. Beim Admin steht das in der Leiste. */
function Waiting({ done, sp }) {
  const s = S(), miss = g.missing().filter(id => id !== pid), who = miss.length ? <>Fehlen noch <Toks ids={miss} max={5} /></> : 'Alle sind fertig.';
  if (s.ph !== 'ask') return <p class="wait">{s.ph === 'load' ? 'Ohren auf …' : ''}</p>;
  if (!done) return sp.who && !sp.who.includes(pid) && !G.isHost ? <p class="wait">{who}</p> : null;
  return <div class="wait"><span class="okd"><Icon n="check" /> Eingeloggt</span>{!G.isHost && <span class="ms">{who}</span>}</div>;
}
/* Erst „Einloggen“, danach an derselben Stelle „Ändern“ */
const Lock = ({ a, can, onLock, onEdit, off, children }) => a ? can && <Btn kind="paper" onClick={onEdit}>Ändern</Btn> : <Btn disabled={!can || off} onClick={onLock}>{children || 'Einloggen'}</Btn>;
const Title = ({ sub, children }) => <div class="ttl">{sub && <p>{sub}</p>}<h2>{children}</h2></div>;

function Ask({ q, sp }) {
  const K = { ask: AskPick, duel: AskPick, text: AskText, year: AskYear, rank: AskRank, more: AskMore, bet: AskBet, dare: AskDare, listen: Sing, sing: Sing, vote: AskVote, stake: AskStake }[sp.kind], s = S(), a = g.ans(), cnt = useRef(Object.keys(a).length), n = Object.keys(a).length, past = usePast(0), on = s.ph === 'ask' && (past || !g.far()); /* zu Hause öffnen sich die Antworten erst mit dem gemeinsamen Einsatz */
  useEffect(() => { if (n > cnt.current) snd(() => play.in(n)); cnt.current = n; }, [n]);
  if (!g.me() && ['text', 'year', 'rank', 'dare', 'vote', 'stake'].includes(sp.kind)) return <Watch q={q} sp={sp} k={s.k} />;
  return <K q={q} sp={sp} k={s.k} a={a[pid]} can={g.mineToDo(sp) && on} wait={!on} />;
}
/* Der Admin spielt nicht mit: nur zeigen, was gerade läuft */
const Watch = ({ q, sp, k }) => <div class="mid1"><h1>{ru.GAMES[q.g].name}</h1><p class="lead">{{ text: `Song ${k + 1} von 3 läuft. Alle schreiben Titel und Interpret auf.`, year: `Song ${k + 1} von ${sp.n} läuft. Alle schätzen das Jahr.`, rank: 'Alle sortieren vier Songs nach ihren Streams.', dare: 'Wer traut sich ans Mikro?', vote: `Alle stimmen ab, wie ${g.P(q.a).name} war.`, stake: 'Alle überlegen sich ihren Einsatz.' }[sp.kind]}</p></div>;
const ABC = ['A', 'B', 'C', 'D'];
function AskPick({ q, sp, k, a, can, wait }) {
  const duel = sp.kind === 'duel', i = duel ? k - 1 : k, mine = g.mineToDo(sp), shut = duel && a;
  return <><Title sub={sp.fin ? g.me() ? `Dein Einsatz: ${punkte(stakeOf(pid))}` : `Nur ${sp.cut} Sekunden Musik` : `Song ${i + 1} von ${sp.n}`}>{duel && !mine ? `${g.P(q.a).name} gegen ${g.P(q.b).name}` : sp.fin ? 'Welcher Song war das?' : 'Welcher Song ist das?'}</Title>
    {duel && !G.duo && <Score q={q} />}
    {!(G.duo && !mine) && <div class={'opts' + (wait ? ' shut' : '') + (mine ? '' : ' see')}>{sp.opts.map((id, j) => <button type="button" key={id} class={'opt o' + j + (a ? a.v === j ? ' on' : ' off' : '')} disabled={!can || !!shut} aria-pressed={!!a && a.v === j} onClick={() => g.answer(j)}><i>{ABC[j]}</i>{wait ? <span class="blank" /> : <span><Fit max={23} min={15} wide={104} slim={66} lines={2}>{title(id)}</Fit><small>{artist(id)}</small></span>}</button>)}</div>}
    {duel && !mine ? <p class="wait">Nicht vorsagen! Du hast {betOf(pid) ? <>auf {g.P(betOf(pid)).name} gesetzt.</> : 'nicht gesetzt.'}</p> : <Waiting done={!!a} sp={sp} />}</>;
}
const stakeOf = id => { const r = g.res(0)[id]; return r ? +r.d || 0 : 0; };
const betOf = id => { const r = g.res(0)[id]; return r && r.d ? r.d : ''; };
/* Spielstand im Duell */
function Score({ q }) { const w = ru.duelWins(q, g.allRes()); return <div class="vs">{[q.a, q.b].map((id, i) => <span key={id} class={'vp v' + i}><Token p={g.P(id)} /><strong>{g.P(id).name}</strong><em>{[0, 1].map(x => <i key={x} class={w[id] > x ? 'w' : ''} />)}</em></span>)}</div>; }

function AskText({ sp, k, a, can, wait }) {
  const v0 = (a && a.v) || {}, [t, setT] = useState(v0.t || ''), [r, setR] = useState(v0.a || ''), second = useRef(), send = () => { if (document.activeElement) document.activeElement.blur(); g.answer({ t: t.trim().slice(0, 80), a: r.trim().slice(0, 80) }); };
  useLast(() => { if (t.trim() || r.trim()) send(); });
  const inp = { maxLength: 80, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: false, disabled: !!a };
  return <><Title sub={`Song ${k + 1} von ${sp.n}`}>Wer singt was?</Title>
    <form class="label guess" onSubmit={e => { e.preventDefault(); if (can && !a) send(); }}>
      <label class="line"><span>Titel</span><input {...inp} enterkeyhint="next" value={t} onInput={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); second.current.focus(); } }} /></label>
      <label class="line"><span>Interpret</span><input {...inp} ref={second} enterkeyhint="done" value={r} onInput={e => setR(e.target.value)} /></label>
      {!a && <button class="btn pop" disabled={!can}>{t.trim() || r.trim() ? 'Einloggen' : 'Keine Ahnung'}</button>}
      {!a && <p class="hint">Je 50 Punkte. Tippfehler sind okay.</p>}
    </form>{a && <Lock a={a} can={can} onEdit={g.unlock} />}<Waiting done={!!a} sp={sp} /></>;
}

/* Senderskala wie am alten Radio: Das Jahr wird unter der Nadel durchgezogen */
const TICK = 24;
function Tuner({ from, to, value, onChange, off }) {
  const ref = useRef(), drag = useRef(null), cur = useRef(value); cur.current = value;
  useLayoutEffect(() => { ref.current.scrollLeft = (value - from) * TICK; }, []);
  const scroll = () => { const v = clamp(from + Math.round(ref.current.scrollLeft / TICK), from, to); if (v !== cur.current) { cur.current = v; onChange(v); try { if (navigator.vibrate) navigator.vibrate(4); } catch (e) {} } };
  const go = v => ref.current.scrollTo({ left: (clamp(v, from, to) - from) * TICK, behavior: Math.abs(v - value) < 4 && !calm() ? 'smooth' : 'auto' });
  return <div class={'tun' + (off ? ' off' : '')}>
    <button type="button" class="rnd" aria-label="Ein Jahr früher" disabled={off || value <= from} onClick={() => go(value - 1)}>−</button>
    <div class="tunw"><div class="tuns" ref={ref} role="slider" tabIndex={off ? -1 : 0} aria-label="Jahr" aria-valuemin={from} aria-valuemax={to} aria-valuenow={value} onScroll={scroll}
      onKeyDown={e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key]; if (d) { e.preventDefault(); go(value + d); } }}
      onPointerDown={e => { if (e.pointerType !== 'mouse' || off) return; drag.current = { x: e.clientX, s: ref.current.scrollLeft }; ref.current.setPointerCapture(e.pointerId); ref.current.style.scrollSnapType = 'none'; }}
      onPointerMove={e => { if (drag.current) ref.current.scrollLeft = drag.current.s - (e.clientX - drag.current.x); }} onPointerUp={() => { if (drag.current) { drag.current = null; ref.current.style.scrollSnapType = ''; go(cur.current); } }}>
      <div class="tunr" style={{ '--n': to - from + 1 }}>{Array.from({ length: to - from + 1 }, (_, i) => { const y = from + i; return <i key={y} class={y % 10 === 0 ? 't10' : y % 5 === 0 ? 't5' : ''}>{y % 10 === 0 ? <b>{y}</b> : null}</i>; })}</div></div><span class="needle" /></div>
    <button type="button" class="rnd" aria-label="Ein Jahr später" disabled={off || value >= to} onClick={() => go(value + 1)}>+</button>
  </div>;
}
export const yearSpan = () => { const d = g.cfg().dec; return [Math.min(...d), Math.min(2025, Math.max(...d) + 9)]; };
function AskYear({ sp, k, a, can, wait }) {
  const [from, to] = yearSpan(), [y, setY] = useState(a ? a.v : Math.round((from + to) / 2)), moved = useRef(false);
  useLast(() => { if (moved.current) g.answer(y); });
  return <><Title sub={`Song ${k + 1} von ${sp.n}`}>Aus welchem Jahr ist der Song?</Title>
    <section class="label dial"><div class="dy"><Year y={y} /></div><Tuner from={from} to={to} value={y} off={!!a} onChange={v => { moved.current = true; setY(v); }} /></section>
    <Lock a={a} can={can} onLock={() => g.answer(y)} onEdit={g.unlock}>{y} einloggen</Lock><Waiting done={!!a} sp={sp} /></>;
}

function AskRank({ q, sp, a, can, wait }) {
  const s = S(), [o0, setO] = useState([]), o = a ? String(a.v).split(',').map(Number) : o0, tap = i => { if (!a) setO(x => x.includes(i) ? x.filter(z => z !== i) : x.concat(i)); };
  useLast(() => { if (o.length) g.answer(o.join()); });
  return <><Title sub="Der Reihe nach antippen">Größter Hit zuerst!</Title>
    <div class="picks">{q.s.map((id, i) => { const p = o.indexOf(i), on = !wait && s.c === i && s.ph === 'ask'; return <button type="button" key={id} class={'pick' + (p >= 0 ? ' on' : '')} disabled={!!a} aria-label={`${title(id)}${p >= 0 ? `, Platz ${p + 1}` : ''}`} onClick={() => tap(i)}><Sleeve n={i + 1} st="r" cv={g.cover(id)}>{on && <em class="nowp"><i /><i /><i /></em>}</Sleeve><span><Fit max={21} min={15} wide={102} slim={64} lines={2}>{title(id)}</Fit><small>{artist(id)}</small></span><span class="slot">{p >= 0 && <em class="bdg">{p + 1}</em>}</span></button>; })}</div>
    <Lock a={a} can={can} off={o.length < 4} onLock={() => g.answer(o.join())} onEdit={() => { setO(o); g.unlock(); }} /><Waiting done={!!a} sp={sp} /></>;
}

const streak = (id, k) => { let n = 0; for (let j = k - 1; j >= 0 && g.res(j)[id] && g.res(j)[id].ok; j--) n++; return n; };
function AskMore({ q, sp, k, a, can, wait }) {
  const n = streak(pid, k), x = BYID[sp.prev];
  return <><Title sub={`Vergleich ${k + 1} von ${sp.n}`}>Mehr oder weniger Streams?</Title>
    <div class="cmp"><section class="label old"><Sleeve n="" st="r" cv={g.cover(sp.prev)} /><div><Fit max={19} min={14} wide={100} slim={64} lines={2}>{title(sp.prev)}</Fit><small>{artist(sp.prev)}</small><b>{fmt(x.p)}</b></div></section>
      <section class="label neu"><Sleeve n="?" st={wait ? 'h' : 'r'} cv={wait ? '' : g.cover(sp.song)} /><div>{wait ? <span class="blank" /> : <><Fit max={25} min={16} wide={104} slim={64} lines={2}>{title(sp.song)}</Fit><small>{artist(sp.song)}</small></>}{n > 0 && <p class="ser">{n} in Folge, jetzt geht es um {20 * (n + 1)} Punkte.</p>}</div></section></div>
    <div class="two">{[[1, 'up', 'Mehr'], [0, 'down', 'Weniger']].map(([v, ic, t]) => <button type="button" key={v} class={'bt b' + v + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} aria-pressed={!!a && a.v === v} onClick={() => g.answer(v)}><Icon n={ic} /><span>{t}</span></button>)}</div>
    <Waiting done={!!a} sp={sp} /></>;
}
function AskBet({ q, sp, a, can }) {
  const mine = pid === q.a || pid === q.b;
  return mine ? <div class="mid1"><Score q={q} /><h1>Du gegen {g.P(pid === q.a ? q.b : q.a).name}</h1><p class="lead">Wer zuerst richtig tippt, holt den Song. Zwei Songs gewinnen.</p><Waiting sp={sp} /></div>
    : <><Title sub={`Richtig gesetzt bringt ${ru.BET} Punkte.`}>Wer gewinnt das Duell?</Title><div class="two face">{[q.a, q.b].map(id => <button type="button" key={id} class={'bt' + (a ? a.v === id ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(id)}><Token p={g.P(id)} /><span>{g.P(id).name}</span></button>)}</div><Waiting done={!!a} sp={sp} /></>;
}
const AskDare = ({ sp, a, can }) => <><Title sub="Die Musik stoppt mitten im Song.">Wer singt dann weiter?</Title><div class="two">{[[1, 'mic', 'Ich!'], [0, 'cross', 'Heute nicht']].map(([v, ic, t]) => <button type="button" key={v} class={'bt' + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(v)}><Icon n={ic} /><span>{t}</span></button>)}</div><p class="tip">Bis zu 300 Punkte für den Auftritt. Bei mehreren entscheidet das Los.</p><Waiting done={!!a} sp={sp} /></>;
function Sing({ q, sp }) {
  const i = sp.kind === 'sing', me = q.a === pid, s = BYID[q.s[0]];
  useEffect(() => { if (i) { snd(play.brake); try { if (me && navigator.vibrate) navigator.vibrate([80, 60, 160]); } catch (e) {} } }, [i]);
  if (G.duo && !me) return null; /* der Auftritt läuft auf der Bühne */
  return <div class={'mid1 micv' + (i ? ' go' : '')}><Token p={g.P(q.a)} cls="xl" /><h1>{i ? me ? 'Jetzt du!' : `${g.P(q.a).name} singt!` : me ? 'Gleich bist du dran.' : `${g.P(q.a).name} ist gleich dran.`}</h1><p class="lead">{i ? 'Weitersingen, bis die Musik zurückkommt.' : 'Sobald die Musik stoppt, geht es ohne sie weiter.'}</p><SongCard id={q.s[0]} /></div>;
}
const AskVote = ({ q, sp, a, can }) => pid === q.a ? <div class="mid1"><Token p={g.P(pid)} cls="xl" /><h1>Die anderen stimmen ab.</h1><Waiting sp={sp} /></div>
  : <><Title sub="Wer mit der Mehrheit stimmt, bekommt 50 Punkte.">Wie war {g.P(q.a).name}?</Title><div class="two">{[[1, '🔥', 'Stark'], [0, '🙉', 'Naja']].map(([v, e, t]) => <button type="button" key={v} class={'bt' + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(v)}><em>{e}</em><span>{t}</span></button>)}</div><Waiting done={!!a} sp={sp} /></>;
function AskStake({ sp, a, can }) {
  const sc = (g.me() && g.me().score) || 0, val = pc => pc === 100 ? Math.max(sc, 100) : Math.round(sc * pc / 100 / 5) * 5, pl = g.places().find(x => x.id === pid);
  return <><Title sub={g.me() ? `Platz ${pl ? pl.place : '?'} mit ${punkten(sc)}` : ''}>Wie viel setzt du?</Title>
    {g.me() && <div class="stk">{[[0, 'Nichts'], [25, 'Ein Viertel'], [50, 'Die Hälfte'], [100, sc < 100 ? 'Hundert Punkte' : 'Alles']].filter(([pc]) => !pc || val(pc)).map(([pc, t]) => <button type="button" key={pc} class={'bt' + (a ? a.v === pc ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(pc)}><span>{t}</span><b>{pc ? '± ' + fp(val(pc)) : '0'}</b></button>)}</div>}
    <p class="tip">Richtig geraten: Einsatz dazu. Falsch: Einsatz weg.</p><Waiting done={!!a} sp={sp} /></>;
}

/* ---------- Auflösung ---------- */
/* Steht die Bühne daneben, ist der Song dort schon groß zu sehen */
function SongCard({ id, year, streams }) { const s = BYID[id]; return G.duo ? null : <section class="label sc"><Sleeve n="" st="r" cv={g.cover(id)} /><div><Fit max={25} min={16} wide={104} slim={64} lines={2}>{shortTitle(s.t)}</Fit><small>{fullArtist(s.a)}</small>{year && <b>{s.y}</b>}{streams && <b>{fmt(s.p)}</b>}</div></section>; }
function Verdict({ r, good, bad, none }) {
  const ok = r && r.p > 0; return <div class={'ver ' + (ok ? 'yes' : 'no')}>{ok ? <strong>{plus(r.p)}</strong> : <span class="vx"><Icon n="cross" /></span>}<h1>{!r || r.d === 'x' ? none || 'Keine Antwort' : ok ? good : bad}</h1></div>;
}
/* Wer hat was getippt: bei jedem Spiel dieselbe Liste, eine Zeile pro Person. Oben steht, wer am meisten geholt hat, im Finale wer vorn liegt. */
function Who({ ids = g.env().ids, txt, pts, end }) {
  const rank = end ? id => g.P(id).score || 0 : pts, list = ids.slice().sort((a, b) => rank(b) - rank(a)).map(id => [id, pts(id) || 0]);
  return <ol class="wl">{list.map(([id, n]) => <li key={id} class={id === pid ? 'me' : ''}><Token p={g.P(id)} /><span><strong>{name(id)}</strong><small>{txt(id)}</small></span><span class="pt">{end && <i>{end(id)}</i>}<em class={n > 0 ? 'good' : n < 0 ? 'bad' : ''}>{n ? plus(n) : '0'}</em></span></li>)}</ol>;
}
const got = rs => id => (rs[id] && rs[id].p) || 0;
function useVerdictSound(r, late = 0) { useEffect(() => { const t = setTimeout(() => snd(() => { const all = Object.values(g.res()), n = all.filter(x => x.p > 0).length; if (n) { play.ok(n); if (n === all.length && n > 1) play.cheer(1.6, .25); } else play.no(); }), late); return () => clearTimeout(t); }, []); }

function Show({ q, sp, tv }) { const K = { ask: sp.fin ? ShowFin : ShowPick, duel: ShowDuel, text: ShowText, year: ShowYear, rank: ShowRank, more: ShowMore, vote: ShowVote }[sp.kind]; return K ? <K q={q} sp={sp} k={S().k} rs={g.res()} an={g.ans()} tv={tv} /> : null; }
function ShowPick({ sp, rs, an }) {
  useVerdictSound();
  return <>{rs[pid] && <Verdict r={rs[pid]} good="Richtig!" bad="Daneben." none="Zu spät." />}<SongCard id={sp.song} year /><Who txt={id => an[id] ? title(sp.opts[an[id].v]) : 'keine Antwort'} pts={got(rs)} /></>;
}
function ShowText({ sp, rs, an }) {
  const say = id => { const d = String((rs[id] || {}).d || '00'), v = an[id] && an[id].v, own = v && [v.t, v.a].filter(Boolean).join(', '); return d === '11' ? 'Titel und Interpret' : d === '10' ? 'nur den Titel' : d === '01' ? 'nur den Interpreten' : own ? `„${own}“` : v ? 'keine Ahnung' : 'keine Antwort'; }, my = an[pid] && an[pid].v; useVerdictSound();
  return <>{rs[pid] && <Verdict r={my && (my.t || my.a) ? rs[pid] : null} good={rs[pid].p === 100 ? 'Beides richtig!' : String(rs[pid].d)[0] === '1' ? 'Titel stimmt.' : 'Interpret stimmt.'} bad="Nichts davon." none="Keine Antwort." />}<SongCard id={sp.song} year /><Who txt={say} pts={got(rs)} /></>;
}
const off = d => d === 0 ? 'genau' : d === 1 ? 'ein Jahr daneben' : `${d} Jahre daneben`;
function ShowYear({ sp, rs, an }) {
  const r = rs[pid], d = r ? +r.d : 99, cap = x => x[0].toUpperCase() + x.slice(1); useVerdictSound();
  return <>{r && <Verdict r={r} good={d === 0 ? 'Genau getroffen!' : cap(off(d)) + '.'} bad={an[pid] ? cap(off(d)) + '.' : 'Keine Antwort.'} />}<SongCard id={sp.song} year /><Who txt={id => an[id] ? `${an[id].v}, ${off(+rs[id].d)}` : 'kein Tipp'} pts={got(rs)} /></>;
}
function ShowRank({ q, rs, an, tv }) {
  const ord = ru.orderOf(q.s), past = usePast(RACE_MS), still = past || calm(), r = rs[pid], mine = an[pid] ? String(an[pid].v).split(',').map(Number) : [], max = BYID[q.s[ord[0]]].p, T = n => RACE.lead + RACE.seg.slice(0, n + 1).reduce((a, b) => a + b, 0) + RACE.hold.slice(0, n).reduce((a, b) => a + b, 0);
  useEffect(() => { if (!g.iSound() || still) return; const e = g.elapsed(), t = [0, 1, 2, 3].map(i => setTimeout(() => i < 3 ? play.lock(i) : play.fanfare(), Math.max(0, T(i) - e))); t.push(setTimeout(() => play.roll(1.6), Math.max(0, T(3) - 1700 - e))); return () => t.forEach(clearTimeout); }, []);
  const shown = [0, 1, 2, 3].map(i => usePast(still ? 0 : T(3 - i)));
  return <>{still && r ? <Verdict r={r} good={r.ok ? 'Alle vier richtig!' : 'Nicht schlecht.'} bad="Leider nichts." none="Keine Antwort." /> : <Title>{tv ? g.look() : 'Und der größte Hit ist …'}</Title>}
    {!(G.duo && !still) && <section class="card chart"><ol>{ord.map((x, pl) => { const id = q.s[x], on = shown[pl] || still, c = r && mine.length ? +String(r.d)[pl] : -1, w = g.env().ids.filter(z => rs[z] && String(rs[z].d)[pl] === '2'); return <li key={id} class={on ? 'on' : ''}><b>{pl + 1}</b>{on ? <><Sleeve n="" st="r" cv={g.cover(id)} /><span><strong>{title(id)}</strong><span class="sbr"><i class="sb"><i style={{ width: BYID[id].p / max * 100 + '%' }} /></i><em>{fmt(BYID[id].p)}</em></span>{still && <Toks ids={w} max={9} />}</span>{still && c >= 0 && <span class={'mk ' + (c === 2 ? 'yes' : c === 1 ? 'alm' : 'no')}>{c === 2 ? <Icon n="check" /> : c === 1 ? <em>fast</em> : <Icon n="cross" />}</span>}</> : <span class="blank" />}</li>; })}</ol></section>}
  </>;
}
function ShowMore({ sp, k, rs, an }) {
  const a = BYID[sp.prev], b = BYID[sp.song], up = b.p > a.p ? 1 : 0, r = rs[pid], d = r ? +r.d : 0; useVerdictSound(r, 700);
  return <>{r && <Verdict r={an[pid] ? r : null} good={d > 1 ? `Richtig, ${d} in Folge!` : 'Richtig!'} bad={streak(pid, k) ? 'Serie gerissen.' : 'Daneben.'} none="Zu spät." />}
    {!G.duo && <section class="label sc"><Sleeve n="" st="r" cv={g.cover(sp.song)} /><div><Fit max={22} min={15} wide={104} slim={64} lines={2}>{title(sp.song)}</Fit><small>{artist(sp.song)}</small><b><Count to={b.p} ms={800} fmt={fmt} /></b><small>{up ? 'mehr' : 'weniger'} als „{title(sp.prev)}“ mit {fmt(a.p)}</small></div></section>}
    <Who txt={id => an[id] ? an[id].v ? 'mehr' : 'weniger' : 'keine Antwort'} pts={got(rs)} /></>;
}
function ShowDuel({ q, sp, rs, an }) {
  const w = [q.a, q.b].find(id => rs[id] && rs[id].ok), all = ru.duelWins(q, g.allRes()), done = Math.max(all[q.a], all[q.b]) > 1; useVerdictSound();
  return <>{!G.duo && <Score q={q} />}<h1 class="duh">{w ? `${w === pid ? 'Du holst' : g.P(w).name + ' holt'} ${done ? 'das Duell' : 'den Song'}!` : 'Keiner wusste es.'}</h1><SongCard id={sp.song} year />
    <Who ids={[q.a, q.b]} txt={id => an[id] ? title(sp.opts[an[id].v]) + (!rs[id].ok && sp.opts[an[id].v] === sp.song ? ', zu langsam' : '') : 'keine Antwort'} pts={got(rs)} /></>;
}
function ShowVote({ q, rs, an }) {
  const r = rs[q.a] || { p: 0, d: '0/0' }; useVerdictSound();
  return <>{!G.duo && <div class="mid1"><Token p={g.P(q.a)} cls="xl pop-in" /><h1>{r.p >= 180 ? 'Die Bühne gehört ' : 'Mut wird belohnt: '}{q.a === pid ? 'dir' : g.P(q.a).name}{r.p >= 180 ? '!' : '.'}</h1><p class="lead">{fp(r.p)} Punkte für den Auftritt</p></div>}<Who ids={g.env().ids.filter(id => id !== q.a)} txt={id => an[id] ? an[id].v ? 'stimmt für Stark' : 'stimmt für Naja' : 'keine Stimme'} pts={got(rs)} /></>;
}
function ShowFin({ sp, rs, an, tv }) {
  const ps = g.env().ids, all = usePast(ru.finMs(ps.length, tv)), r = rs[pid], ok = r && r.ok, st = stakeOf(pid); useVerdictSound();
  return <>{!all ? <Title>{tv ? g.look() : 'Wer hat es gewusst?'}</Title> : r && <Verdict r={{ p: ok ? Math.max(1, st) : 0, d: '' }} good={st ? `${punkte(st)} gewonnen!` : 'Richtig, aber nichts gesetzt.'} bad={st ? `${punkte(st)} verloren.` : an[pid] ? 'Falsch, aber nichts gesetzt.' : 'Keine Antwort.'} />}
    <SongCard id={sp.song} year />{all && !G.duo && <><Who txt={id => an[id] ? title(sp.opts[an[id].v]) : 'keine Antwort'} pts={got(rs)} end={id => fp(g.P(id).score)} /><Next>startet gleich die Siegerehrung.</Next></>}</>;
}

/* ---------- Zwischenstand: wer hat was geholt ---------- */
/* Die Runde einer Person in wenigen Worten */
export function recap(q, id, n = g.N()) {
  const rs = g.allRes(n), ks = Object.keys(rs).filter(k => rs[k]).map(Number), r = k => rs[k] && rs[k][id], hits = f => ks.filter(k => r(k) && f(r(k))).length;
  if (q.g === 'hit') { const x = r(0), z = c => String(x.d).split(c).length - 1; if (!x) return ''; if (x.d === 'x') return 'keine Antwort'; const ja = z('2'), fast = z('1'); return x.ok ? 'alle vier richtig' : !fast ? `${ja} von 4 richtig` : ja ? `${ja} richtig, ${fast} fast` : `${fast} fast richtig`; }
  if (q.g === 'jahr') { const d = ks.map(k => r(k) ? +r(k).d : 99).filter(x => x < 99), m = d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : 0; return !d.length ? 'kein Tipp' : d.every(x => !x) ? 'immer genau' : m < 1 ? 'fast immer genau' : m === 1 ? 'Ø 1 Jahr daneben' : `Ø ${m} Jahre daneben`; }
  if (q.g === 'duell') {
    if (id === q.a || id === q.b) { const w = ru.duelWins(q, rs)[id]; return w > 1 ? 'Duell gewonnen' : w ? 'ein Song geholt' : 'kein Song geholt'; }
    const b = rs[0] && rs[0][id], x = g.sum(n)[id]; return !b || !b.d ? 'nicht gesetzt' : x && x.x > ru.BET / 2 ? 'richtig gesetzt' : x && x.x ? 'unentschieden' : 'falsch gesetzt';
  }
  if (q.g === 'mic') { if (id === q.a) return 'hat gesungen'; const x = r(3); return !x || x.d === '' ? 'keine Stimme' : x.ok ? 'mit der Mehrheit' : 'gegen die Mehrheit'; }
  if (ks.some(k => r(k) && /^[01]{2}$/.test(String(r(k).d)))) return `${ks.reduce((a, k) => a + (r(k) ? String(r(k).d).split('1').length - 1 : 0), 0)} von ${ks.length * 2} richtig`;
  return `${hits(x => x.ok)} von ${ks.length} richtig`;
}
/* Plätze gutgemacht oder verloren */
export const Move = ({ from, to }) => !from || !to || from === to ? null : <span class={'mv ' + (to < from ? 'up' : 'dn')} aria-label={to < from ? `${from - to} Plätze gewonnen` : `${to - from} Plätze verloren`}><Icon n={to < from ? 'up' : 'down'} />{Math.abs(from - to)}</span>;
function Table({ q }) {
  const s = S(), sm = g.sum(), late = usePast(1800), half = g.halftime(), list = g.players().map(([id, p]) => ({ id, p, x: sm[id] || { t: 0, o: p.score || 0, m: 1 } })), ord = list.slice().sort((a, b) => (late ? (b.p.score || 0) - (a.p.score || 0) : b.x.o - a.x.o) || (a.p.joined || 0) - (b.p.joined || 0)), pls = Object.fromEntries(g.places(ord.map(z => [z.id, { score: late ? z.p.score : z.x.o }])).map(z => [z.id, z.place])), lk = g.liked();
  useEffect(() => { if (g.elapsed() < 800) snd(play.up); const t = setTimeout(() => snd(play.whoosh), 1700); return () => clearTimeout(t); }, []);
  const H = 62, like = g.me() && !half && <button type="button" class={'like' + (lk ? ' on' : '')} aria-pressed={lk} onClick={() => g.like(!lk)}><Icon n="fire" />{lk ? 'Kommt jetzt öfter' : 'Mehr aus dieser Zeit'}</button>, mein = sm[pid];
  if (G.duo) return <>{mein && late && <><div class="ver">{mein.t > 0 ? <strong>{plus(mein.t)}</strong> : <Token p={g.me()} />}<h1>Platz {pls[pid]}</h1></div><p class="lead">{recap(q, pid)}{mein.m > 1 && `, ${mein.m === 2 ? 'doppelt' : 'dreifach'} gezählt`}</p></>}{late && like}</>;
  return <>{half && <div class="half"><h1>Halbzeit!</h1><p>Zeit für eine Pause. Danach hat jeder wieder einen Joker.</p></div>}
    <section class="card board tab"><h2>{half ? 'Zwischenstand' : ru.GAMES[q.g].name + (q.gold ? ', goldenes Jahr' : '')}</h2><ol style={{ height: list.length * H + 'px' }}>{list.map(z => <li key={z.id} class={z.id === pid ? 'me' : ''} style={{ transform: `translateY(${ord.indexOf(z) * H}px)` }}><b>{pls[z.id]}</b><Token p={z.p} /><span><strong>{name(z.id)}{late && s.n > 0 && <Move from={z.x.pl} to={pls[z.id]} />}</strong><small>{recap(q, z.id)}</small></span><span class="pt"><i><Count from={z.x.o} to={z.p.score || 0} on={late} fmt={fp} /></i><em class={z.x.t > 0 ? 'good' : ''}>{z.x.m > 1 && <u>×{z.x.m}</u>}{z.x.t ? plus(z.x.t) : '0'}</em></span></li>)}</ol></section>
    {like}
    <Next>{s.n + 2 >= s.N ? 'startet gleich das Finale.' : half ? 'startet die zweite Hälfte.' : 'zieht gleich das nächste Jahr.'}</Next>
  </>;
}
