/* Handy-Ansichten einer Runde: Jahr ziehen, antworten und einloggen, auflösen, Zwischenstand */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { clamp, fmt, fp, punkte, plus, calm } from './util.js';
import { BYID, shortTitle, tinyTitle, shortArtist, fullArtist } from './songs.js';
import { Count, Fit, Icon, Sleeve, Timer, Token, Toks, Year, useReel, usePast } from './ui.jsx';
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
/* Steuerleiste des Admins: immer an derselben Stelle, immer höchstens ein großer Knopf */
function Dock() {
  const s = S(), sp = g.step(), all = g.expected(sp).filter(g.on), n = all.length - g.missing().length, sing = (s.ph === 'show' || s.ph === 'table') && sp && !s.sa;
  const main = s.pz ? ['Weiterspielen', g.pause] : s.ph === 'table' ? [s.n + 2 >= s.N ? 'Zum Finale' : 'Nächste Runde', g.skip] : s.ph === 'show' ? ['Weiter', g.skip] : s.ph === 'intro' || s.ph === 'gold' ? ['Sofort starten', g.skip] : null;
  return <div class="dk">{main ? <div class="dkr">{!s.pz && <button type="button" class="rnd" aria-label="Spiel anhalten" onClick={g.pause}><Icon n="pause" /></button>}<Btn onClick={main[1]}>{main[0]}</Btn>{sing && !s.pz && <Btn kind="glass" onClick={g.singAlong}><Icon n="note" />Mitsingen</Btn>}</div>
    : <div class="dkr mid"><button type="button" class="rnd" aria-label="Spiel anhalten" onClick={g.pause}><Icon n="pause" /></button><p class="dks">{s.ph === 'load' ? 'Musik startet …' : all.length ? `${n} von ${all.length} eingeloggt` : 'Läuft …'}</p><button type="button" class="lnk" onClick={g.skip}>{all.length ? 'Jetzt auflösen' : 'Überspringen'}</button></div>}</div>;
}

/* ---------- Neue Runde ---------- */
function Intro({ q }) {
  const s = S(), yr = useReel(q, end => snd(() => { if (end) play.hit(); else play.tick(); })), card = usePast(ru.REEL_MS + 900), fin = q.g === 'finale', n = g.env().n, stand = !yr, open = card && !fin && g.me();
  const jk = g.jokerNow(pid), gone = g.jokerOf(pid) != null && !jk, last = s.n === s.N - 2;
  useEffect(() => { if (g.S().t0 && g.elapsed() < 400) snd(play.whoosh); }, []);
  return <div class="intro">
    <p class="in-r">{fin ? 'Letzte Runde' : `Runde ${s.n + 1} von ${s.N}`}</p>
    {fin ? <p class="in-fin"><Fit max={92} min={50} wide={118} lines={1}>Finale</Fit></p>
      : <div class={'in-y' + (stand ? ' hit' : '')}>{stand && !q.y ? <Year y={0} val="????" cls="q4x" /> : <Year y={yr || q.y} />}</div>}
    <section class={'card gm' + (card ? ' sho' : '')}>
      <h1>{ru.GAMES[q.g].name}</h1><p class="lead">{s.swap ? 'Keiner wollte singen, also wird geraten. ' : ''}{ru.ruleOf(q.g, g.cfg().lvl, n)}</p>
      {open && (gone ? <p class="hint">Dein Joker ist schon weg.</p> : <button type="button" class={'jk' + (jk ? ' on' : '')} aria-pressed={jk} onClick={() => g.setJoker(!jk)}><b>×2</b><span><strong>{jk ? 'Joker liegt' : 'Joker setzen'}</strong><small>{jk ? 'Diese Runde zählt für dich doppelt.' : last ? 'Letzte Chance: Diese Runde zählt doppelt.' : 'Einmal pro Spiel zählt eine Runde doppelt.'}</small></span></button>)}
    </section>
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
function Waiting({ done, sp, edit }) {
  const miss = g.missing().filter(id => id !== pid), s = S(); if (s.ph !== 'ask') return <p class="wait">{s.ph === 'load' ? 'Ohren auf …' : ''}</p>;
  if (!done) return sp.who && !sp.who.includes(pid) ? <p class="wait">{miss.length ? <>Es überlegen noch: <Toks ids={miss} max={6} /></> : 'Gleich wird aufgelöst.'}</p> : null;
  return <div class="wait wdone"><span class="okd"><Icon n="lock" /> Eingeloggt</span>{miss.length ? <span class="ms">Fehlen noch: <Toks ids={miss} max={6} /></span> : <span class="ms">Alle sind fertig.</span>}{edit && <button type="button" class="lnk" onClick={edit}>Ändern</button>}</div>;
}
const Title = ({ sub, children }) => <div class="ttl">{sub && <p>{sub}</p>}<h2>{children}</h2></div>;

function Ask({ q, sp }) {
  const K = { ask: AskPick, duel: AskPick, text: AskText, year: AskYear, rank: AskRank, more: AskMore, bet: AskBet, dare: AskDare, listen: Sing, sing: Sing, vote: AskVote, stake: AskStake }[sp.kind], s = S(), a = g.ans(), cnt = useRef(Object.keys(a).length), n = Object.keys(a).length;
  useEffect(() => { if (n > cnt.current) snd(() => play.in(n)); cnt.current = n; }, [n]);
  if (!g.me() && ['text', 'year', 'rank', 'dare', 'vote', 'stake'].includes(sp.kind)) return <Watch q={q} sp={sp} k={s.k} />;
  return <K q={q} sp={sp} k={s.k} a={a[pid]} can={g.mineToDo(sp) && s.ph === 'ask'} wait={s.ph === 'load'} />;
}
/* Der Admin spielt nicht mit: nur zeigen, was gerade läuft */
const Watch = ({ q, sp, k }) => <div class="mid1"><h1>{ru.GAMES[q.g].name}</h1><p class="lead">{{ text: `Song ${k + 1} von 3 läuft. Alle schreiben Titel und Interpret auf.`, year: `Song ${k + 1} von 2 läuft. Alle schätzen das Jahr.`, rank: 'Alle sortieren vier Songs nach ihren Streams.', dare: 'Wer traut sich ans Mikro?', vote: `Alle stimmen ab, wie ${g.P(q.a).name} war.`, stake: 'Alle überlegen sich ihren Einsatz.' }[sp.kind]}</p>{S().ph === 'ask' && g.missing().length > 0 && <p class="wait">Fehlen noch: <Toks ids={g.missing()} max={7} /></p>}</div>;
const ABC = ['A', 'B', 'C', 'D'];
function AskPick({ q, sp, k, a, can, wait }) {
  const duel = sp.kind === 'duel', i = duel ? k - 1 : k, mine = g.mineToDo(sp), shut = duel && a;
  return <><Title sub={sp.fin ? `Nur ${sp.cut} Sekunden Musik. Dein Einsatz: ${punkte(stakeOf(pid))}` : `Song ${i + 1} von ${sp.n}`}>{duel && !mine ? `${g.P(q.a).name} gegen ${g.P(q.b).name}` : sp.fin ? 'Welcher Song war das?' : 'Welcher Song ist das?'}</Title>
    {duel && <Score q={q} />}
    <div class={'opts' + (wait ? ' shut' : '') + (mine ? '' : ' see')}>{sp.opts.map((id, j) => <button type="button" key={id} class={'opt o' + j + (a ? a.v === j ? ' on' : ' off' : '')} disabled={!can || !!shut} aria-pressed={!!a && a.v === j} onClick={() => g.answer(j)}><i>{ABC[j]}</i>{wait ? <span class="blank" /> : <span><Fit max={23} min={15} wide={104} slim={66} lines={2}>{title(id)}</Fit><small>{artist(id)}</small></span>}</button>)}</div>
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
      {!a && <button class="btn pop" disabled={!can}><Icon n="lock" /> {t.trim() || r.trim() ? 'Einloggen' : 'Keine Ahnung'}</button>}
      {!a && <p class="hint">Je 50 Punkte. Tippfehler sind okay.</p>}
    </form><Waiting done={!!a} sp={sp} edit={can && a ? g.unlock : null} /></>;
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
    {!a && <Btn disabled={!can} onClick={() => g.answer(y)}><Icon n="lock" /> {y} einloggen</Btn>}<Waiting done={!!a} sp={sp} edit={can && a ? g.unlock : null} /></>;
}

function AskRank({ q, sp, a, can, wait }) {
  const s = S(), [o0, setO] = useState([]), o = a ? String(a.v).split(',').map(Number) : o0, tap = i => { if (!a) setO(x => x.includes(i) ? x.filter(z => z !== i) : x.concat(i)); };
  useLast(() => { if (o.length) g.answer(o.join()); });
  return <><Title>Größter Hit zuerst!</Title><p class="tip">Tipp die Songs der Reihe nach an. Es zählen die Spotify-Streams.</p>
    <div class="picks">{q.s.map((id, i) => { const p = o.indexOf(i), on = !wait && s.c === i && s.ph === 'ask'; return <button type="button" key={id} class={'pick' + (p >= 0 ? ' on' : '')} disabled={!!a} aria-label={`${title(id)}${p >= 0 ? `, Platz ${p + 1}` : ''}`} onClick={() => tap(i)}><Sleeve n={i + 1} st="r" cv={g.cover(id)}>{on && <em class="nowp"><i /><i /><i /></em>}</Sleeve><span><Fit max={21} min={15} wide={102} slim={64} lines={2}>{title(id)}</Fit><small>{artist(id)}</small></span><span class="slot">{p >= 0 && <em class="bdg">{p + 1}</em>}</span></button>; })}</div>
    {!a && <Btn disabled={!can || o.length < 4} onClick={() => g.answer(o.join())}><Icon n="lock" /> {o.length < 4 ? `Noch ${4 - o.length}` : 'Einloggen'}</Btn>}<Waiting done={!!a} sp={sp} edit={can && a ? () => { setO(o); g.unlock(); } : null} /></>;
}

const streak = (id, k) => { let n = 0; for (let j = k - 1; j >= 0 && g.res(j)[id] && g.res(j)[id].ok; j--) n++; return n; };
function AskMore({ q, sp, k, a, can, wait }) {
  const n = streak(pid, k), x = BYID[sp.prev];
  return <><Title sub={`Vergleich ${k + 1} von ${sp.n}`}>Mehr oder weniger Streams?</Title>
    <div class="cmp"><section class="label old"><Sleeve n="" st="r" cv={g.cover(sp.prev)} /><div><Fit max={19} min={14} wide={100} slim={64} lines={2}>{title(sp.prev)}</Fit><small>{artist(sp.prev)}</small><b>{fmt(x.p)}</b></div></section>
      <section class="label neu"><Sleeve n="?" st={wait ? 'h' : 'r'} cv={wait ? '' : g.cover(sp.song)} /><div>{wait ? <span class="blank" /> : <><Fit max={25} min={16} wide={104} slim={64} lines={2}>{title(sp.song)}</Fit><small>{artist(sp.song)}</small></>}<p class="ser">{n ? `Serie ${n}. Richtig bringt ${20 * (n + 1)} Punkte.` : 'Richtig bringt 20 Punkte.'}</p></div></section></div>
    <div class="two">{[[1, 'up', 'Mehr'], [0, 'down', 'Weniger']].map(([v, ic, t]) => <button type="button" key={v} class={'bt b' + v + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} aria-pressed={!!a && a.v === v} onClick={() => g.answer(v)}><Icon n={ic} /><span>{t}</span></button>)}</div>
    <Waiting done={!!a} sp={sp} /></>;
}
function AskBet({ q, sp, a, can }) {
  const mine = pid === q.a || pid === q.b;
  return mine ? <div class="mid1"><Score q={q} /><h1>Du gegen {g.P(pid === q.a ? q.b : q.a).name}</h1><p class="lead">Wer zuerst richtig tippt, holt den Song. Zwei Songs braucht ihr zum Sieg.</p><Waiting sp={sp} /></div>
    : <><Title sub={`Richtig gesetzt bringt ${ru.BET} Punkte.`}>Wer gewinnt das Duell?</Title><div class="two face">{[q.a, q.b].map(id => <button type="button" key={id} class={'bt' + (a ? a.v === id ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(id)}><Token p={g.P(id)} /><span>{g.P(id).name}</span></button>)}</div><Waiting done={!!a} sp={sp} /></>;
}
const AskDare = ({ sp, a, can }) => <><Title sub="Die Musik stoppt mitten im Song.">Wer singt dann weiter?</Title><div class="two">{[[1, 'mic', 'Ich!'], [0, 'cross', 'Heute nicht']].map(([v, ic, t]) => <button type="button" key={v} class={'bt' + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(v)}><Icon n={ic} /><span>{t}</span></button>)}</div><p class="tip">Bis zu 300 Punkte. Melden sich mehrere, entscheidet das Los.</p><Waiting done={!!a} sp={sp} /></>;
function Sing({ q, sp }) {
  const i = sp.kind === 'sing', me = q.a === pid, s = BYID[q.s[0]];
  useEffect(() => { if (i) { snd(play.brake); try { if (me && navigator.vibrate) navigator.vibrate([80, 60, 160]); } catch (e) {} } }, [i]);
  return <div class={'mid1 micv' + (i ? ' go' : '')}><Token p={g.P(q.a)} cls="xl" /><h1>{i ? me ? 'Jetzt du!' : `${g.P(q.a).name} singt!` : me ? 'Gleich bist du dran.' : `${g.P(q.a).name} ist gleich dran.`}</h1><p class="lead">{i ? 'Weitersingen, bis die Musik zurückkommt.' : 'Sobald die Musik stoppt, geht es ohne sie weiter.'}</p><SongCard id={q.s[0]} /></div>;
}
const AskVote = ({ q, sp, a, can }) => pid === q.a ? <div class="mid1"><Token p={g.P(pid)} cls="xl" /><h1>Die anderen stimmen ab.</h1><Waiting sp={sp} /></div>
  : <><Title sub="Wer mit der Mehrheit stimmt, bekommt 50 Punkte.">Wie war {g.P(q.a).name}?</Title><div class="two">{[[1, '🔥', 'Stark'], [0, '🙉', 'Naja']].map(([v, e, t]) => <button type="button" key={v} class={'bt' + (a ? a.v === v ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(v)}><em>{e}</em><span>{t}</span></button>)}</div><Waiting done={!!a} sp={sp} /></>;
function AskStake({ sp, a, can }) {
  const sc = (g.me() && g.me().score) || 0, val = pc => pc === 100 ? Math.max(sc, 100) : Math.round(sc * pc / 100 / 5) * 5, pl = g.places().find(x => x.id === pid);
  return <><Title sub={g.me() ? `Du hast ${punkte(sc)} und bist auf Platz ${pl ? pl.place : '?'}.` : ''}>Wie viel setzt du?</Title>
    {g.me() && <div class="stk">{[[0, 'Nichts'], [25, 'Ein Viertel'], [50, 'Die Hälfte'], [100, 'Alles']].map(([pc, t]) => <button type="button" key={pc} class={'bt' + (a ? a.v === pc ? ' on' : ' off' : '')} disabled={!can} onClick={() => g.answer(pc)}><span>{t}</span><b>{pc ? '± ' + fp(val(pc)) : '0'}</b></button>)}</div>}
    <p class="tip">Richtig geraten kommt der Einsatz dazu, falsch ist er weg.</p><Waiting done={!!a} sp={sp} /></>;
}

/* ---------- Auflösung ---------- */
function SongCard({ id, year, streams }) { const s = BYID[id]; return <section class="label sc"><Sleeve n="" st="r" cv={g.cover(id)} /><div><Fit max={25} min={16} wide={104} slim={64} lines={2}>{shortTitle(s.t)}</Fit><small>{fullArtist(s.a)}</small>{year && <b>{s.y}</b>}{streams && <b>{fmt(s.p)}</b>}</div></section>; }
function Verdict({ r, good, bad, none }) {
  const ok = r && r.p > 0; return <div class={'ver ' + (ok ? 'yes' : 'no')}>{ok ? <strong>{plus(r.p)}</strong> : <span class="vx"><Icon n="cross" /></span>}<h1>{!r || r.d === 'x' ? none || 'Keine Antwort' : ok ? good : bad}</h1></div>;
}
/* Wer hat was gewählt: je Antwort eine Zeile, die richtige zuerst */
const Group = ({ ok, label, ids, pts }) => <li class={ok ? 'ok' : ''}><Icon n={ok ? 'check' : 'cross'} /><span>{label}</span>{ids.length ? <span class="gp">{ids.map(id => <span key={id} class={id === pid ? 'me' : ''}><Token p={g.P(id)} /><small>{pts && pts(id) ? plus(pts(id)) : name(id)}</small></span>)}</span> : <em>niemand</em>}</li>;
function useVerdictSound(r, late = 0) { useEffect(() => { const t = setTimeout(() => snd(() => { const all = Object.values(g.res()), n = all.filter(x => x.p > 0).length; if (n) { play.ok(n); if (n === all.length && n > 1) play.cheer(1.6, .25); } else play.no(); }), late); return () => clearTimeout(t); }, []); }

function Show({ q, sp, tv }) { const s = S(), K = { ask: sp.fin ? ShowFin : ShowPick, duel: ShowDuel, text: ShowText, year: ShowYear, rank: ShowRank, more: ShowMore, vote: ShowVote }[sp.kind]; return <>{s.sa && <p class="alle"><Icon n="note" /> Alle zusammen!</p>}{K ? <K q={q} sp={sp} k={s.k} rs={g.res()} an={g.ans(s.k)} tv={tv} /> : null}</>; }
function ShowPick({ sp, rs, an }) {
  const ids = g.env().ids, by = j => ids.filter(id => an[id] && an[id].v === j), right = sp.opts.indexOf(sp.song), none = ids.filter(id => !an[id]); useVerdictSound();
  return <>{rs[pid] && <Verdict r={rs[pid]} good="Richtig!" bad="Daneben." none="Zu spät." />}<SongCard id={sp.song} year />
    <ul class="grp"><Group ok label={title(sp.song)} ids={by(right)} pts={id => rs[id] && rs[id].p} />{sp.opts.map((id, j) => j !== right && by(j).length > 0 && <Group key={id} label={title(id)} ids={by(j)} />)}{none.length > 0 && <Group label="Keine Antwort" ids={none} />}</ul></>;
}
function ShowText({ sp, rs, an }) {
  const ids = g.env().ids, has = i => ids.filter(id => rs[id] && String(rs[id].d)[i] === '1'), none = ids.filter(id => !rs[id] || rs[id].d === '00'), m = an[pid] && an[pid].v; useVerdictSound();
  return <>{rs[pid] && <Verdict r={rs[pid]} good={rs[pid].p === 100 ? 'Beides richtig!' : String(rs[pid].d)[0] === '1' ? 'Titel stimmt.' : 'Interpret stimmt.'} bad="Nichts davon." none="Keine Antwort." />}<SongCard id={sp.song} year />
    {m && rs[pid].p < 100 && (m.t || m.a) && <p class="tip">Du hattest: {[m.t, m.a].filter(Boolean).join(' – ')}</p>}
    <ul class="grp"><Group ok={has(0).length > 0} label="Titel" ids={has(0)} /><Group ok={has(1).length > 0} label="Interpret" ids={has(1)} />{none.length > 0 && <Group label="Nichts erkannt" ids={none} />}</ul></>;
}
function ShowYear({ sp, rs, an }) {
  const y = BYID[sp.song].y, l = g.env().ids.slice().sort((a, b) => (rs[a] ? +rs[a].d : 99) - (rs[b] ? +rs[b].d : 99)), r = rs[pid], d = r ? +r.d : 99; useVerdictSound();
  return <>{r && <Verdict r={r} good={d === 0 ? 'Genau getroffen!' : d === 1 ? 'Ein Jahr daneben.' : `${d} Jahre daneben.`} bad={an[pid] ? `${d} Jahre daneben.` : 'Keine Antwort.'} />}<SongCard id={sp.song} year />
    <ol class="nrl">{l.map(id => <li key={id} class={id === pid ? 'me' : ''}><Token p={g.P(id)} /><strong>{name(id)}</strong><span>{an[id] ? an[id].v : 'kein Tipp'}</span><em>{rs[id] && rs[id].p ? plus(rs[id].p) : '0'}</em></li>)}</ol></>;
}
function ShowRank({ q, rs, an, tv }) {
  const ord = ru.orderOf(q.s), past = usePast(RACE_MS), still = past || calm(), r = rs[pid], mine = an[pid] ? String(an[pid].v).split(',').map(Number) : [], max = BYID[q.s[ord[0]]].p, T = n => RACE.lead + RACE.seg.slice(0, n + 1).reduce((a, b) => a + b, 0) + RACE.hold.slice(0, n).reduce((a, b) => a + b, 0);
  useEffect(() => { if (!g.iSound() || still) return; const e = g.elapsed(), t = [0, 1, 2, 3].map(i => setTimeout(() => i < 3 ? play.lock(i) : play.fanfare(), Math.max(0, T(i) - e))); t.push(setTimeout(() => play.roll(1.6), Math.max(0, T(3) - 1700 - e))); return () => t.forEach(clearTimeout); }, []);
  const shown = [0, 1, 2, 3].map(i => usePast(still ? 0 : T(3 - i)));
  return <>{still && r ? <Verdict r={r} good={r.ok ? 'Alle vier richtig!' : 'Nicht schlecht.'} bad="Leider nichts." none="Keine Reihenfolge." /> : <Title>{tv ? 'Schaut auf den Fernseher.' : 'Und der größte Hit ist …'}</Title>}
    <section class="card chart"><ol>{ord.map((x, pl) => { const id = q.s[x], on = shown[pl] || still, c = r && mine.length ? +String(r.d)[pl] : -1, w = g.env().ids.filter(z => rs[z] && String(rs[z].d)[pl] === '2'); return <li key={id} class={on ? 'on' : ''}><b>{pl + 1}</b>{on ? <><Sleeve n="" st="r" cv={g.cover(id)} /><span><strong>{title(id)}</strong><span class="sbr"><i class="sb"><i style={{ width: BYID[id].p / max * 100 + '%' }} /></i><em>{fmt(BYID[id].p)}</em></span>{still && <Toks ids={w} max={9} />}</span>{still && c >= 0 && <span class={'mk ' + (c === 2 ? 'yes' : c === 1 ? 'alm' : 'no')}>{c === 2 ? <Icon n="check" /> : c === 1 ? <em>fast</em> : <Icon n="cross" />}</span>}</> : <span class="blank" />}</li>; })}</ol></section>
    {still && <p class="tip">Richtiger Platz 60, einer daneben 20, alle vier richtig 60 extra.</p>}</>;
}
function ShowMore({ sp, k, rs, an }) {
  const a = BYID[sp.prev], b = BYID[sp.song], up = b.p > a.p ? 1 : 0, ids = g.env().ids, by = v => ids.filter(id => an[id] && an[id].v === v), r = rs[pid], none = ids.filter(id => !an[id]), d = r ? +r.d : 0; useVerdictSound(r, 700);
  return <>{r && <Verdict r={r} good={d > 1 ? `Richtig, ${d} in Folge!` : 'Richtig!'} bad={streak(pid, k) ? 'Serie gerissen.' : 'Daneben.'} none="Zu spät." />}
    <section class="label sc"><Sleeve n="" st="r" cv={g.cover(sp.song)} /><div><Fit max={22} min={15} wide={104} slim={64} lines={2}>{title(sp.song)}</Fit><small>{artist(sp.song)}</small><b><Count to={b.p} ms={800} fmt={fmt} /></b><small>{up ? 'mehr' : 'weniger'} als „{title(sp.prev)}“ mit {fmt(a.p)}</small></div></section>
    <ul class="grp"><Group ok label={up ? 'Mehr' : 'Weniger'} ids={by(up)} pts={id => rs[id] && rs[id].p} />{by(1 - up).length > 0 && <Group label={up ? 'Weniger' : 'Mehr'} ids={by(1 - up)} />}{none.length > 0 && <Group label="Keine Antwort" ids={none} />}</ul></>;
}
function ShowDuel({ q, sp, rs, an }) {
  const w = [q.a, q.b].find(id => rs[id] && rs[id].ok), all = ru.duelWins(q, g.allRes()), done = Math.max(all[q.a], all[q.b]) > 1; useVerdictSound();
  return <><Score q={q} /><h1 class="duh">{w ? `${g.P(w).name} holt ${done ? 'das Duell' : 'den Song'}!` : 'Keiner wusste es.'}</h1><SongCard id={sp.song} year />
    <ul class="grp">{[q.a, q.b].map(id => <Group key={id} ok={rs[id] && rs[id].ok} label={an[id] ? title(sp.opts[an[id].v]) + (!rs[id].ok && sp.opts[an[id].v] === sp.song ? ' (zu langsam)' : '') : 'Keine Antwort'} ids={[id]} />)}</ul></>;
}
function ShowVote({ q, rs, an }) {
  const r = rs[q.a] || { p: 0, d: '0/0' }, ids = g.env().ids.filter(id => id !== q.a), by = v => ids.filter(id => an[id] && an[id].v === v); useVerdictSound();
  return <><div class="mid1"><Token p={g.P(q.a)} cls="xl pop-in" /><h1>{r.p >= 180 ? 'Die Bühne gehört ' : 'Mut wird belohnt: '}{q.a === pid ? 'dir' : g.P(q.a).name}{r.p >= 180 ? '!' : ''}</h1><p class="lead">{fp(r.p)} Punkte</p></div><ul class="grp"><Group ok label="Stark" ids={by(1)} /><Group label="Naja" ids={by(0)} /></ul></>;
}
function ShowFin({ sp, rs, an, tv }) {
  const ps = g.env().ids, all = usePast(2400 + (tv ? ru.FIN_STEP * ps.length : 0)), r = rs[pid], ok = r && r.ok, st = stakeOf(pid); useVerdictSound();
  return <><SongCard id={sp.song} year />{!all ? <Title>{tv ? 'Schaut auf den Fernseher.' : 'Wer hat es gewusst?'}</Title> : <>{r && <Verdict r={{ p: ok ? Math.max(1, st) : 0, d: '' }} good={st ? `${punkte(st)} gewonnen!` : 'Richtig, aber nichts gesetzt.'} bad={st ? `${punkte(st)} verloren.` : 'Falsch, aber nichts gesetzt.'} />}
    <ol class="nrl">{g.ranked().map(([id, p]) => <li key={id} class={id === pid ? 'me' : ''}><Token p={p} /><strong>{name(id)}</strong><span>{rs[id] && rs[id].p ? plus(rs[id].p) : '0'}</span><em>{fp(p.score)}</em></li>)}</ol></>}</>;
}

/* ---------- Zwischenstand: wer hat was geholt ---------- */
/* Ein Zeichen pro Frage: 2 richtig, 1 teilweise, 0 falsch, - nicht dabei */
export function marks(q, id, n = g.N()) {
  const rs = g.allRes(n); if (q.g === 'hit') { const r = rs[0] && rs[0][id]; return r ? String(r.d).split('').map(Number) : []; }
  if (q.g === 'duell') { if (id === q.a || id === q.b) return [1, 2, 3].filter(k => rs[k]).map(k => rs[k][id] && rs[k][id].ok ? 2 : 0); const x = g.sum(n)[id]; return x ? [x.x > ru.BET / 2 ? 2 : x.x ? 1 : 0] : []; }
  if (q.g === 'mic') { const r = rs[3] && rs[3][id]; return r ? [r.ok ? 2 : 0] : []; }
  return Object.keys(rs).filter(k => rs[k]).map(k => { const r = rs[k][id]; return !r ? 0 : r.ok ? 2 : r.p > 0 ? 1 : 0; });
}
/* Plätze gutgemacht oder verloren */
export const Move = ({ from, to }) => !from || !to || from === to ? null : <span class={'mv ' + (to < from ? 'up' : 'dn')} aria-label={to < from ? `${from - to} Plätze gewonnen` : `${to - from} Plätze verloren`}><Icon n={to < from ? 'up' : 'down'} />{Math.abs(from - to)}</span>;
export const Marks = ({ q, id }) => <span class="mrk">{marks(q, id).map((m, i) => <i key={i} class={'m' + m} />)}</span>;
function Table({ q }) {
  const s = S(), sm = g.sum(), late = usePast(1500), list = g.players().map(([id, p]) => ({ id, p, x: sm[id] || { t: 0, o: p.score || 0, m: 1 } })), ord = list.slice().sort((a, b) => (late ? (b.p.score || 0) - (a.p.score || 0) : b.x.o - a.x.o) || (a.p.joined || 0) - (b.p.joined || 0)), pls = Object.fromEntries(g.places(ord.map(z => [z.id, { score: late ? z.p.score : z.x.o }])).map(z => [z.id, z.place])), top = Math.max(...list.map(z => z.x.t)), lk = g.liked(), mine = sm[pid];
  useEffect(() => { if (g.elapsed() < 800) snd(play.up); const t = setTimeout(() => snd(play.whoosh), 1400); return () => clearTimeout(t); }, []);
  const H = 58;
  return <>{s.sa && <p class="alle"><Icon n="note" /> Alle zusammen!</p>}
    <section class="card board tab"><h2>{ru.GAMES[q.g].name}{q.gold ? ', goldenes Jahr' : ''}</h2><ol style={{ height: list.length * H + 'px' }}>{list.map(z => <li key={z.id} class={z.id === pid ? 'me' : ''} style={{ transform: `translateY(${ord.indexOf(z) * H}px)` }}><b>{pls[z.id]}</b><Token p={z.p} /><span><strong>{name(z.id)}</strong><span class="mrr"><Marks q={q} id={z.id} />{late && s.n > 0 && <Move from={z.x.pl} to={pls[z.id]} />}</span></span><em class={z.x.t === top && top > 0 ? 'top' : ''}>{z.x.m > 1 && <u>×{z.x.m}</u>}{z.x.t ? plus(z.x.t) : '0'}</em><i><Count from={z.x.o} to={z.p.score || 0} on={late} fmt={fp} /></i></li>)}</ol></section>
    {g.me() && <button type="button" class={'like' + (lk ? ' on' : '')} aria-pressed={lk} onClick={() => g.like(!lk)}><Icon n="fire" /><span><strong>{lk ? 'Notiert' : 'Mehr davon'}</strong><small>{lk ? 'Solche Jahre kommen jetzt öfter.' : q.y ? `War ${q.y} eure Zeit? Dann kommt Ähnliches öfter.` : 'War das eure Zeit? Dann kommt Ähnliches öfter.'}</small></span></button>}
  </>;
}
