/* Fernseher-Ansicht: eine Bühne von 1280 × 720, auf den Bildschirm skaliert */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fp, punkte, liste, clamp, calm, setMotion } from './util.js';
import { BYID, N_SONGS, orderIdx, shortTitle, tinyTitle } from './songs.js';
import { decOf } from './decades.js';
import { Device } from './devices.jsx';
import { Backdrop, Fit, Icon, Logo, Qr, Sleeve, Token, Year, worldVars } from './ui.jsx';
import * as g from './game.js';
import { G, change } from './game.js';
import * as mu from './music.js';
import { M } from './music.js';
import { sfx, sfxUnlock, play } from './sfx.js';
import { fx } from './fx.js';
import { useLobbyYear } from './phone.jsx';
import { RACE, RACE_ALL, INTRO_MS } from './timing.js';
import { NyeClock, NyeShow } from './nye.jsx';

const useAfter = (ms, key) => { const [on, setOn] = useState(ms <= 0); useEffect(() => { if (ms <= 0) { setOn(true); return; } setOn(false); const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t); }, [key]); return on; };

/* Publikum am unteren Rand: Wer fertig ist, steht auf */
function Audience({ done, say }) {
  const ps = g.players(), n = ps.length, size = Math.min(66, Math.floor(1180 / Math.max(1, n) / 1.36));
  return <div class="aud" style={{ '--t': size + 'px' }}>{ps.map(([id, p], i) => { const ok = done && done(id); return <span key={id} class={'a' + (ok ? ' up' : '') + (p.on === false ? ' dim' : '')} style={{ '--i': i }}><Token p={p}>{ok && <i class="tick"><Icon n="check" /></i>}</Token><small>{p.name}</small></span>; })}{say && <p>{say}</p>}</div>;
}
/* Der Klick gibt Ton und Vollbild frei. Sind Animationen auf dem Gerät abgeschaltet, sagt der Knopf dazu, dass er sie einschaltet. */
const Act = () => { const c = calm(); return <span class="actw"><button type="button" class="act"><Icon n="play" /> Einmal klicken: {c ? 'Ton und Animationen an' : mu.onTv() ? 'Musik, Effekte, Vollbild' : 'Effekte und Vollbild'}</button>{c && <button type="button" class="act2" data-calm="1">Ohne Animationen</button>}</span>; };
const Top = ({ bare, act }) => <header class="tt"><Logo size={38} /><span class="ttr"><NyeClock />{!act && <Act />}{!bare && act && <span class="pill">Mitspielen: Raum <b>{G.code}</b></span>}</span></header>;

/* ---------- Lobby ---------- */
function TvLobby({ y, act }) {
  const n = g.players().length, cnt = useRef(n);
  useEffect(() => { if (n > cnt.current) play.join(n); cnt.current = n; }, [n]);
  const host = location.host + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  return <><header class="tt"><Logo size={60} /><span class="ttr"><NyeClock />{!act && <Act />}</span></header>
    <div class="lb-dev"><Device year={y} on key={y} cls="drop-in" /></div>
    <section class="lb-card"><Qr text={g.joinUrl()} /><div><h1>Spielt mit.</h1><p>Handykamera auf den Code halten.</p><Fit max={104} min={50} wide={100} slim={54} lines={1} cls="lb-code">{G.code}</Fit><p class="lb-url">{host}</p></div></section>
    <Audience say={n ? '' : 'Wer zuerst scannt, sitzt vorn.'} /></>;
}

/* ---------- Neue Runde: Zeitreise ins nächste Jahr ---------- */
function Intro({ y, from }) {
  const [cur, setCur] = useState(calm() ? y : from), [hit, setHit] = useState(calm());
  useEffect(() => {
    if (calm()) return; play.whoosh(); const steps = 13; let k = 0, t;
    const tick = () => { k++; const u = k / steps; if (k >= steps) { setCur(y); setHit(true); play.hit(); return; } setCur(Math.round(from + (y - from) * u)); play.tick(); t = setTimeout(tick, 55 + 130 * u * u); };
    t = setTimeout(tick, 420); return () => clearTimeout(t);
  }, [y]);
  const m = g.meta();
  return <div class={'intro' + (hit ? ' hit' : '')}><p class="in-r">Runde {m.round + 1} von {m.rounds}</p><Year y={cur} cls="in-y" />{hit && <div class="in-d"><Device year={y} on cls="slam" /></div>}{hit && <p class="in-l">{decOf(y).line}</p>}</div>;
}

/* ---------- Frage ---------- */
/* Pegel, der ausschlägt, solange Musik läuft */
const EQ = Array.from({ length: 26 }, (_, i) => [(.42 + (i * 37 % 11) / 22).toFixed(2), (-(i * 53 % 17) / 13).toFixed(2)]);
const Eq = ({ on }) => <i class={'eq' + (on ? ' on' : '')} aria-hidden="true">{EQ.map(([d, l], i) => <i key={i} style={{ animationDuration: d + 's', animationDelay: l + 's' }} />)}</i>;
const Who = ({ k, i, label }) => { const rs = g.gresFor(i), w = g.players().filter(([id]) => rs[id] && rs[id][k]); return <div class="wh"><span>{label}</span>{w.length ? <span class="toks">{w.slice(0, 9).map(([id, p], j) => <Token key={id} p={p} cls="pop-in" />)}{w.length > 9 && <b>+{w.length - 9}</b>}</span> : <em>niemand</em>}</div>; };
function Question({ q }) {
  const cur = g.currentSong(), all = g.allRevealed(), x = cur >= 0 ? g.songSt(cur) : {}, st = all ? 'sort' : cur < 0 ? 'wait' : x.rv ? 'shown' : 'hear', s = cur >= 0 ? BYID[q.s[cur]] : null, m = g.meta(), rv = q.s.filter((_, i) => g.songSt(i).rv).length;
  const hold = useRef(rv), [late, setLate] = useState(all);
  useEffect(() => { if (rv > hold.current) { play.flip(); } hold.current = rv; }, [rv]);
  /* Der vierte Song bleibt kurz groß stehen, bevor alle vier zum Sortieren erscheinen */
  useEffect(() => { if (!all) { setLate(false); return; } if (late) return; const t = setTimeout(() => setLate(true), 4200); return () => clearTimeout(t); }, [all]);
  const view = st === 'sort' && !late ? 'shown' : st, on = st === 'hear' && !m.stop && (!mu.onTv() || M.st === 'playing');
  return <><div class="qy"><Year y={q.y} /><p>Runde {m.round + 1} von {m.rounds}</p></div><div class="qd"><Device year={q.y} on={on || (st === 'shown' && !m.stop)} /></div>
    {view === 'sort' ? <section class="q4" key="sort"><h1>Welcher läuft heute am meisten?</h1><p class="sub">Sortiert auf dem Handy, den größten Hit zuerst.</p><div class="q4g">{q.s.map((id, i) => <div key={id} style={{ '--i': i }}><Sleeve n={i + 1} st="r" cv={g.songSt(i).cv} /><Fit max={30} min={19} wide={100} lines={2}>{shortTitle(BYID[id].t)}</Fit><small>{BYID[id].a}</small></div>)}</div></section>
      : <section class="q1" key="one"><div class="q1m"><Sleeve n={cur < 0 ? 1 : cur + 1} st={cur < 0 ? 'h' : x.rv ? 'r' : 'p'} cv={x.cv} cls="big" key={'b' + cur} />
        <div class="q1t">{view === 'wait' ? <><h1>Gleich läuft Song 1.</h1><p class="sub">Handys raus, Ohren auf.</p></> : view === 'hear' ? <><h1>Song {cur + 1} läuft.</h1><p class="sub">Schreibt Titel und Interpret auf.</p><Eq on={on} /></>
          : <div class="rv" key={'rv' + cur}><Fit max={68} min={36} wide={112} lines={2} tag="h1">{shortTitle(s.t)}</Fit><Fit max={34} min={20} wide={100} lines={2} cls="sub">{s.a}</Fit><Who k="t" i={cur} label="Titel erkannt" /><Who k="a" i={cur} label="Interpret erkannt" /></div>}</div></div>
        <div class="q1s">{q.s.map((id, i) => { const z = g.songSt(i), zs = z.rv ? 'r' : z.p ? 'p' : 'h'; return <div key={id} class={i === cur ? 'cur' : ''}><Sleeve n={i + 1} st={zs} cv={z.cv} /><small>{z.rv ? tinyTitle(BYID[id].t) : ''}</small></div>; })}</div></section>}
    <Audience done={view === 'hear' ? id => g.hasGuess(cur, id) : view === 'sort' ? g.rankDone : null} /></>;
}

/* ---------- Auflösung: Die Balken steigen gemeinsam, einer nach dem anderen bleibt stehen ---------- */
const NF2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), NF0 = new Intl.NumberFormat('de-DE');
const num = v => v >= 1000 ? NF2.format(v / 1000) + ' Mrd.' : NF0.format(Math.round(v)) + ' Mio.';
function Race({ q, still }) {
  const vals = q.s.map(id => BYID[id].p), up = q.s.map((_, i) => i).sort((a, b) => vals[a] - vals[b]), max = vals[up[3]], H = 212;
  const [locked, setLocked] = useState(still ? 4 : 0), bars = useRef([]), tops = useRef([]), nums = useRef([]);
  const put = v => q.s.forEach((_, i) => { const x = Math.min(v, vals[i]), h = Math.max(4, x / max * H); if (bars.current[i]) bars.current[i].style.transform = `scaleY(${h / H})`; if (tops.current[i]) tops.current[i].style.transform = `translateY(${-h}px)`; if (nums.current[i]) nums.current[i].textContent = v > 0 ? num(x) : ''; });
  useLayoutEffect(() => {
    if (still || calm()) { put(max); setLocked(4); return; } put(0);
    /* Zeitplan: je Abschnitt vom vorigen zum nächsten Wert, dazwischen kurze Pausen */
    const plan = []; let t = RACE.lead, from = 0; up.forEach((i, k) => { plan.push({ a: t, b: t + RACE.seg[k], from, to: vals[i], k }); t += RACE.seg[k] + (RACE.hold[k] || 0); from = vals[i]; });
    let raf, n = 0, rolled = false; const t0 = performance.now();
    const step = now => {
      const e = now - t0; let v = 0; for (const p of plan) { if (e < p.a) break; const u = clamp((e - p.a) / (p.b - p.a), 0, 1), z = p.k === 3 ? 1 - Math.pow(1 - u, 2.6) : u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; v = p.from + (p.to - p.from) * z; if (p.k === 3 && !rolled) { rolled = true; play.roll(RACE.seg[3] / 1000 - .1); } if (u >= 1 && n <= p.k) { n = p.k + 1; setLocked(n); if (n < 4) play.lock(p.k); else { play.fanfare(); const c = 160 + 320 * up[3]; fx.burst(c / 1280, .3, 110); } } }
      put(v); if (n < 4) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, []);
  const right = (i, pl) => g.players().filter(([id]) => g.rankOfPlayer(id)[pl] === i);
  return <><div class="ra-h"><Year y={q.y} /><h1>{locked < 4 ? 'Welcher Hit ist der größte?' : 'Das ist die Reihenfolge.'}</h1></div>
    <div class="race">{q.s.map((id, i) => { const k = up.indexOf(i), pl = 3 - k, ok = locked > k, s = BYID[id], w = right(i, pl); return <div key={id} class={'rc' + (ok ? ' ok' : '') + (ok && pl === 0 ? ' win' : '')}>
      <i class="rb" ref={e => { bars.current[i] = e; }} /><div class="rt" ref={e => { tops.current[i] = e; }}><b class="rn" ref={e => { nums.current[i] = e; }} /><Sleeve n={i + 1} st="r" cv={g.songSt(i).cv}>{ok && <strong class="rp">{pl + 1}</strong>}</Sleeve></div>
      <div class="rf"><Fit max={27} min={14} wide={100} slim={50} lines={1}>{tinyTitle(s.t)}</Fit><small>{s.a}</small><div class="rw">{ok && (w.length ? <>{w.slice(0, 6).map(([pid, p]) => <Token key={pid} p={p} cls="pop-in" />)}{w.length > 6 && <b>+{w.length - 6}</b>}</> : <em>keiner richtig</em>)}</div></div></div>; })}</div></>;
}

/* ---------- Punktestand: erst alter Stand, dann Zuwachs, dann neue Reihenfolge ---------- */
function Standings({ still, title }) {
  const ps = g.players(), n = ps.length, cols = n > 9 ? 2 : 1, rows = Math.ceil(n / cols), RH = Math.min(62, 520 / rows), [phase, setPhase] = useState(still ? 2 : 0);
  useEffect(() => { if (still) return; const a = setTimeout(() => { setPhase(1); play.up(); }, 900), b = setTimeout(() => { setPhase(2); play.whoosh(); }, 2300); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  const old = p => (p.score || 0) - g.gained(p), order = ps.slice().sort((a, b) => (phase < 2 ? old(b[1]) - old(a[1]) : (b[1].score || 0) - (a[1].score || 0)) || (a[1].joined || 0) - (b[1].joined || 0)).map(([id]) => id);
  const pls = Object.fromEntries((phase < 2 ? g.places(ps.map(([id, p]) => [id, { ...p, score: old(p) }]).sort((a, b) => b[1].score - a[1].score || a[1].joined - b[1].joined)) : g.places()).map(x => [x.id, x.place]));
  const W = cols === 2 ? 560 : 900;
  return <><div class="ra-h"><Year y={g.Q().y} /><h1>{title || 'Punktestand'}</h1></div><div class="sts" style={{ width: cols * W + (cols - 1) * 40 + 'px', '--rh': RH + 'px' }}>{ps.map(([id, p]) => { const k = order.indexOf(id), l = g.lastOf(p), t = g.gained(p); return <div key={id} class={'st1' + (phase === 2 && pls[id] === 1 && p.score > 0 ? ' lead' : '')} style={{ width: W + 'px', transform: `translate(${Math.floor(k / rows) * (W + 40)}px, ${k % rows * RH}px)` }}><b>{pls[id]}</b><Token p={p} /><strong>{p.name}</strong>{l && <small>{l.hits === 4 ? 'alle vier Plätze' : `${l.hits} ${l.hits === 1 ? 'Platz' : 'Plätze'}`}{l.guess ? `, Raten ${fp(l.guess)}` : ''}</small>}<em class={phase > 0 && t > 0 ? 'on' : ''}>+{fp(t)}</em><i>{fp(phase < 2 ? old(p) : p.score)}</i></div>; })}</div></>;
}

/* ---------- Siegerehrung ---------- */
function TvFinal({ still }) {
  const pls = g.places(), aw = g.awards(), a = useAfter(still ? 0 : 700, 'a'), b = useAfter(still ? 0 : 2300, 'b'), c = useAfter(still ? 0 : 4300, 'c'), d = useAfter(still ? 0 : 6400, 'd'), [k, setK] = useState(0);
  useEffect(() => { if (still) return; play.whoosh(); const t = [setTimeout(() => play.lock(0), 900), setTimeout(() => play.lock(1), 2500), setTimeout(() => play.roll(1.5), 2900), setTimeout(() => { play.fanfare(); fx.sides(110); fx.fireworks(16000, true); }, 4600)]; return () => t.forEach(clearTimeout); }, []);
  useEffect(() => { if (!d || aw.length < 2) return; const t = setInterval(() => setK(x => (x + 1) % aw.length), 6000); return () => clearInterval(t); }, [d]);
  const win = pls.filter(x => x.place === 1).map(x => x.p.name), on = [c, b, a], pod = (i, cls) => { const x = pls[i]; return <div class={'pd ' + (x && x.place === 1 ? 'p1' : cls) + (on[i] ? ' in' : '')}>{x && <><Token p={x.p} /><strong>{x.p.name}</strong><div class="pb"><b>{x.place}</b><span>{punkte(x.p.score)}</span></div></>}</div>; };
  const rest = pls.slice(3, aw.length ? 8 : 11), more = pls.length - 3 - rest.length, w = aw[k % Math.max(1, aw.length)];
  return <><Fit max={66} min={34} wide={112} lines={1} tag="h1" cls="fi-h">{c && pls[0] ? `${liste(win)} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!` : 'Siegerehrung'}</Fit><div class="pods">{pod(1, 'p2')}{pod(0, 'p1')}{pod(2, 'p3')}</div>
    <div class={'fi-r' + (d ? ' in' : '')}>{rest.length > 0 && <ol>{rest.map(x => <li key={x.id}><b>{x.place}</b><Token p={x.p} /><strong>{x.p.name}</strong><i>{fp(x.p.score)}</i></li>)}{more > 0 && <li class="more">und {more} weitere</li>}</ol>}
      {w && <section class="award" key={w.k}><span class="toks">{w.who.map(z => <Token p={z.p} key={z.id} />)}</span><h2>{w.name}</h2><p>{liste(w.who.map(z => z.p.name))}: {w.txt}</p></section>}</div></>;
}

/* ---------- Bühne ---------- */
let lastYear = 2025;
export function Tv() {
  const st = G.room && g.meta().status, lob = useLobbyYear(st === 'final' ? 8000 : 10000), box = useRef(), [act, setAct] = useState(false);
  useLayoutEffect(() => { const f = () => { if (box.current) box.current.style.transform = `scale(${Math.min(innerWidth / 1280, innerHeight / 720)})`; }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); });
  const wake = e => { sfxUnlock(); mu.unlockHere(); if (!act) { if (calm() && !(e && e.target && e.target.dataset && e.target.dataset.calm)) setMotion(true); setAct(true); g.tvSay({ snd: true }); const d = document.documentElement; try { if (d.requestFullscreen) { if (!document.fullscreenElement) d.requestFullscreen().catch(() => {}); } else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen(); } catch (e) {} } };
  /* Nach einem Neuladen gleich die passende Szene ohne Vorspann zeigen */
  const rkey = G.room ? `${G.code}:${g.meta().started || 0}:${g.R()}` : '', live = useRef({ k: '', r: '' }), fresh = useRef({});
  if (G.room && st === 'question' && live.current.k !== rkey) { fresh.current.intro = !G.first && g.currentSong() < 0 ? performance.now() : 0; fresh.current.from = lastYear; live.current.k = rkey; }
  if (G.room && st === 'reveal' && live.current.r !== rkey) { fresh.current.race = G.first ? 0 : performance.now(); live.current.r = rkey; }
  const [, f] = useState(0), left = st === 'question' && fresh.current.intro ? INTRO_MS - (performance.now() - fresh.current.intro) : st === 'reveal' && fresh.current.race ? RACE_ALL - (performance.now() - fresh.current.race) : 0;
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => f(x => x + 1), left + 30); return () => clearTimeout(t); }, [rkey, st]);
  useEffect(() => { mu.tvAudio(act); });
  useEffect(() => { if (st === 'question' && g.Q()) lastYear = g.Q().y; }, [rkey]);
  if (!G.room) return <div class="tv" style={worldVars(decOf(1974))}><Backdrop y={1974} /><div class="st" ref={box}><div class="tv-end"><Logo size={90} /><p>{G.fatal || (G.tvEnded ? 'Das Spiel ist zu Ende. Bis zum nächsten Mal.' : 'Verbinde …')}</p>{G.tvEnded && <button class="btn pop" onClick={() => g.goHome('')}>Zur Startseite</button>}</div></div></div>;
  const q = g.Q(), y = st === 'lobby' || st === 'final' || !q ? lob : q.y, intro = st === 'question' && left > 0 && g.currentSong() < 0, race = st === 'reveal' && left > 0;
  return <div class={'tv s-' + st + (intro ? ' s-intro' : '')} style={worldVars(decOf(y))} onClick={wake}>
    <Backdrop y={y} x="22%" top="58%" />
    <div class="st" ref={box}>
      {st === 'lobby' ? <TvLobby y={y} act={act} /> : <>
        {!intro && <Top bare={st === 'final'} act={act} />}
        {st === 'question' && (intro ? <Intro y={q.y} from={fresh.current.from} key={rkey} /> : <Question q={q} key={rkey} />)}
        {st === 'reveal' && (race ? <Race q={q} key={'x' + rkey} /> : <Standings still={!fresh.current.race} key={'s' + rkey} />)}
        {st === 'final' && <TvFinal still={G.first && !live.current.f} key="fin" />}</>}
    </div><NyeShow />
  </div>;
}
