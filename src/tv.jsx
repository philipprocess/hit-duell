/* Fernseher-Ansicht: eine Bühne von 1280 × 720, auf den Bildschirm skaliert */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fp, punkte, plus, liste, clamp, calm, setMotion, PATH } from './util.js';
import { BYID, shortTitle, tinyTitle, shortArtist, fullArtist } from './songs.js';
import { decOf } from './decades.js';
import { Device } from './devices.jsx';
import { Backdrop, Count, Fit, Icon, Logo, Qr, Sleeve, Timer, Token, Toks, Year, useAfter, usePast, useReel, worldVars } from './ui.jsx';
import * as ru from './rounds.js';
import * as g from './game.js';
import { G, S, Q, change, INSET } from './game.js';
import * as mu from './music.js';
import { sfx, sfxUnlock, play } from './sfx.js';
import { fx } from './fx.js';
import { useLobbyYear } from './phone.jsx';
import { Move, recap, yearSpan } from './play.jsx';
import { RACE, RACE_MS } from './timing.js';

const NF2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), NF0 = new Intl.NumberFormat('de-DE');
const num = v => v >= 1000 ? NF2.format(v / 1000) + ' Mrd.' : NF0.format(Math.round(v)) + ' Mio.';
const title = id => tinyTitle(BYID[id].t), artist = id => shortArtist(BYID[id].a), nm = id => g.P(id).name;
/* Neben den eigenen Antworten am Computer heißt es nicht „auf dem Handy“ */
const WO = INSET ? 'rechts' : 'auf dem Handy';
/* Läuft gerade hörbar Musik? Für Pegel und drehende Platten */
const live = () => { const s = S(); return !s.pz && !!s.snd && s.snd.st === 'play' && !s.snd.mu && s.ph !== 'load' && !(s.snd.cut && s.ph === 'ask' && g.elapsed() > s.snd.cut * 1000); };
const EQ = Array.from({ length: 26 }, (_, i) => [(.42 + (i * 37 % 11) / 22).toFixed(2), (-(i * 53 % 17) / 13).toFixed(2)]);
const Eq = ({ on, n = 26 }) => <i class={'eq' + (on ? ' on' : '')} aria-hidden="true">{EQ.slice(0, n).map(([d, l], i) => <i key={i} style={{ animationDuration: d + 's', animationDelay: l + 's' }} />)}</i>;

/* ---------- Publikum am unteren Rand: Wer eingeloggt ist, steht auf ---------- */
function Audience({ done, say, skip = [], tag }) {
  const ps = g.players().filter(([id]) => !skip.includes(id)), n = ps.length, size = Math.min(66, Math.floor(1180 / Math.max(1, n) / 1.36));
  return <div class="aud" style={{ '--t': size + 'px' }}>{ps.map(([id, p], i) => { const ok = done && done(id), t = tag && tag(id); return <span key={id} class={'a' + (ok ? ' up' : '') + (p.on === false ? ' dim' : '')} style={{ '--i': i }}><Token p={p}>{ok && <i class="tick"><Icon n="check" /></i>}{t && <i class="bub">{t}</i>}{g.jokerNow(id) && S().ph !== 'table' && <i class="jkb">×2</i>}</Token><small>{p.name}</small></span>; })}{say && <p>{say}</p>}</div>;
}
/* Der Klick gibt Ton und Vollbild frei. Sind Animationen auf dem Gerät abgeschaltet, sagt der Knopf dazu, dass er sie einschaltet. */
const Act = () => { const c = calm(); if (g.far()) return <button type="button" class="act"><Icon n="play" /> Einmal klicken: {c ? 'Vollbild und Animationen an' : 'Vollbild an'}</button>; return <span class="actw"><button type="button" class="act"><Icon n="play" /> Einmal klicken: {c ? 'Ton und Animationen an' : 'Ton und Vollbild an'}</button>{c && <button type="button" class="act2" data-calm="1">Ohne Animationen</button>}</span>; };
/* Worauf gerade alle warten, solange der Admin weitertippt */
const Next = ({ cls, children }) => !S().T && !S().pz ? <p class={'nx ' + (cls || '')}>{g.hostName()} {children}</p> : null;
const Top = ({ act }) => { const s = S(), q = Q(); return <header class="tt">{INSET ? <span /> : <Logo size={38} />}<span class="ttr">{q && q.gold && s.ph !== 'intro' && g.meta().status === 'play' && <span class="gld"><Icon n="fire" /> Goldenes Jahr: alles doppelt</span>}{!act ? <Act /> : INSET ? null : <><span class="pill">Mitspielen: Raum <b>{G.code}</b></span><Ton /></>}</span></header>; };
/* Jeder zu Hause: Der Ton kommt schon aus dem Handy. Wer ihn lieber vom Fernseher hätte, schaltet ihn hier ein. */
const Ton = () => g.far() ? <button type="button" class="ton" data-ton="1"><Icon n={G.ton ? 'spk' : 'mute'} /> Ton {G.ton ? 'an' : 'aus'}</button> : null;

/* ---------- Lobby ---------- */
function TvLobby({ y, act }) {
  const n = g.players().length, cnt = useRef(n), c = g.cfg();
  useEffect(() => { if (n > cnt.current) play.join(n); cnt.current = n; }, [n]);
  return <><header class="tt"><Logo size={60} /><span class="ttr">{!act ? <Act /> : <Ton />}</span></header>
    <div class="lb-dev"><Device year={y} on key={y} cls="drop-in" /></div>
    <section class="lb-card"><Qr text={g.joinUrl()} /><div><h1>Spielt mit.</h1><p>Handykamera auf den Code halten.</p><Fit max={104} min={50} wide={100} slim={54} lines={1} cls="lb-code">{G.code}</Fit><p class="lb-url">{location.host + PATH.replace(/\/$/, '')}</p></div></section>
    <p class="lb-set">{c.len} Runden, etwa {ru.minutes(c.len, c.slow, c.lvl)} Minuten</p>
    <Audience say={n ? '' : 'Wer zuerst scannt, sitzt vorn.'} /></>;
}

/* ---------- Neue Runde: Das Zählwerk läuft, dann kommt das Minispiel ---------- */
function Intro({ q }) {
  const s = S(), yr = useReel(q, end => end ? play.hit() : play.tick()), stand = !yr, card = usePast(ru.CARD_AT), fin = q.g === 'finale', free = g.players().filter(([id]) => g.jokerFree(id) || g.jokerNow(id)).length;
  useEffect(() => { if (g.elapsed() < 400) play.whoosh(); }, []); useEffect(() => { if (card && g.elapsed() < ru.CARD_AT + 600) play.flip(); }, [card]);
  if (fin) return <div class={'intro tvfin' + (card ? ' isc' : '')}><p class="in-r">Letzte Runde</p><strong class="fn">Finale</strong><p class="sub">{ru.GAMES.finale.rule}</p>{card && <Next cls="nxi">startet das Finale.</Next>}</div>;
  return <div class={'intro' + (stand ? ' hit' : '') + (card ? ' isc' : '')}><p class="in-r">Runde {s.n + 1} von {s.N}</p>{stand && !q.y ? <Year y={0} val="????" cls="in-y q4x" /> : <Year y={yr || q.y} cls="in-y" />}
    {stand && <div class="in-d">{q.y ? <Device year={q.y} on cls="slam" /> : <Mystery on cls="slam" />}</div>}{stand && !card && <p class="in-l">{decOf(q.y).line}</p>}
    {card && <section class="gcard"><h1>{ru.GAMES[q.g].name}</h1><p>{s.swap ? 'Keiner wollte singen, also wird geraten. ' : ''}{ru.ruleOf(q.g, g.cfg().lvl, g.env().n)}</p>{free > 0 && <small><b>×2</b> {s.n === s.N - 2 ? 'Letzte Chance für euren Joker!' : `Joker? Jetzt ${WO} setzen.`}</small>}</section>}{card && <><Next cls="nxi">startet die Runde.</Next><Audience /></>}</div>;
}
function Gold({ q }) {
  useEffect(() => { play.gold(); fx.sides(120); }, []);
  return <div class="goldt"><Icon n="fire" /><h1>Goldenes Jahr!</h1><p>Alle Punkte zählen in dieser Runde doppelt.</p></div>;
}

/* ---------- Bausteine der Szenen ---------- */
const Left = ({ q, on }) => { const s = S(); return <><div class="qy"><Year y={q.y} /><p>Runde {s.n + 1} von {s.N}</p></div><div class="qd"><Device year={q.y} on={on} /></div></>; };
const Grow = ({ ids, pts, max = 9 }) => <span class={'toks' + (pts && ids.length < 6 ? ' wide' : '')}>{ids.slice(0, max).map(id => <Token key={id} p={g.P(id)} cls="pop-in">{pts && ids.length < 6 && pts(id) ? <i class="bub">{plus(pts(id))}</i> : null}</Token>)}{ids.length > max && <b>+{ids.length - max}</b>}</span>;
const voters = (an, v) => g.env().ids.filter(id => an[id] && an[id].v === v);
function useVerdict() { useEffect(() => { const all = Object.values(g.res()), n = all.filter(x => x.p > 0).length; if (n) { play.ok(n); if (n === all.length && n > 1) { play.cheer(1.8, .25); fx.sides(40); } } else play.no(); }, []); }
/* Vier Antworten; aufgelöst wandern die Spielfiguren an ihre Antwort */
function Four({ sp, shut, show, an, rs }) {
  return <div class={'four' + (shut ? ' shut' : '') + (show ? ' done' : '')}>{sp.opts.map((id, j) => { const ok = show && id === sp.song, w = show ? voters(an, j) : []; return <div key={id} class={'pko' + (ok ? ' ok' : show ? ' no' : '')} style={{ '--i': j }}>{shut ? <><i>{'ABCD'[j]}</i><span class="blank" /></> : <>{ok ? <Sleeve n="" st="r" cv={g.cover(id)} /> : <i>{'ABCD'[j]}</i>}<div><Fit max={31} min={18} wide={104} slim={60} lines={2}>{title(id)}</Fit><small>{artist(id)}</small>{w.length > 0 && <Grow ids={w} max={!ok ? 6 : w.length > 5 ? 4 : 5} pts={ok && !sp.fin ? id2 => rs[id2] && rs[id2].p : null} />}</div></>}</div>; })}</div>;
}

/* ---------- Szenen: Frage und Auflösung ---------- */
function Pick({ q, sp, k, show, shut, an, rs }) {
  return <><Left q={q} on={live()} />{show && <Verd />}<section class="pk">{show ? <Fit max={50} min={26} wide={112} lines={1} tag="h1">{shortTitle(BYID[sp.song].t)}</Fit> : <Fit max={50} min={26} wide={112} lines={1} tag="h1">{sp.fin ? 'Welcher Song war das?' : 'Welcher Song ist das?'}</Fit>}<p class="sub">{show ? `${fullArtist(BYID[sp.song].a)}, ${BYID[sp.song].y}` : sp.fin ? `Nur ${sp.cut} Sekunden Musik.` : `Song ${k + 1} von ${sp.n}`}</p><Four sp={sp} shut={shut} show={show} an={an} rs={rs} /></section></>;
}
const Verd = () => { useVerdict(); return null; };
function Text({ q, sp, k, show, an, rs }) {
  const s = BYID[sp.song], ids = g.env().ids, has = i => ids.filter(id => rs[id] && String(rs[id].d)[i] === '1');
  return <><Left q={q} on={live()} />{show && <Verd />}<section class="q1"><div class="q1m"><Sleeve n={k + 1} st={show ? 'r' : 'p'} cv={g.cover(sp.song)} cls="big" /><div class="q1t">{!show ? <><h1>Wer singt was?</h1><p class="sub">Song {k + 1} von {sp.n}</p><Eq on={live()} /></>
    : <div class="rv"><Fit max={66} min={34} wide={112} lines={2} tag="h1">{shortTitle(s.t)}</Fit><Fit max={34} min={20} wide={100} lines={2} cls="sub">{fullArtist(s.a)}</Fit>{[['Titel', 0], ['Interpret', 1]].map(([l, i]) => <div class="wh" key={l}><span>{l}</span>{has(i).length ? <Grow ids={has(i)} max={6} /> : <em>niemand</em>}</div>)}</div>}</div></div></section></>;
}
/* Platte ohne Namen für geheime Jahre */
const Mystery = ({ on, cls }) => <svg viewBox="0 0 400 400" class={'dev' + (on ? ' on' : '') + (cls ? ' ' + cls : '')}><circle cx="200" cy="200" r="196" fill="#0B0605" /><g fill="none" stroke="#3A2A25" stroke-width="2.5">{[184, 172, 160, 148, 136, 124, 112, 100].map(r => <circle key={r} cx="200" cy="200" r={r} />)}</g><g class="spin" style={{ transformOrigin: '200px 200px' }}><path d="M200 200L40 92A194 194 0 0 1 92 40ZM200 200L360 308A194 194 0 0 1 308 360Z" fill="#fff" opacity=".1" /><circle cx="200" cy="200" r="82" fill="var(--c1)" /><text x="200" y="240" text-anchor="middle" font-family="Anybody" font-weight="900" font-size="112" fill="#FFF3DC">?</text></g></svg>;
/* Zeitreise: Erst nur eine Platte ohne Namen, dann landen alle Tipps auf dem Zeitstrahl */
function YearScene({ sp, k, show, an, rs }) {
  const [from, to] = yearSpan(), s = BYID[sp.song], X = y => 90 + (y - from) / (to - from) * 1100, ids = g.env().ids.filter(id => an[id]).sort((a, b) => an[a].v - an[b].v), lanes = [], n = to - from, sz = ids.length < 7 ? 50 : ids.length < 10 ? 44 : 38;
  const spot = ids.map(id => { const x = X(an[id].v); let l = 0; while (lanes[l] != null && x - lanes[l] < sz + 9) l++; lanes[l] = x; return { id, x, l }; });
  /* Tippen viele dasselbe Jahr, rücken die Figuren im Stapel zusammen */
  const lh = Math.min(sz + 12, 215 / Math.max(1, lanes.length));
  return <>{show && <Verd />}{!show ? <><div class="mys"><Mystery on={live()} /></div>
    <section class="ys"><h1>Aus welchem Jahr ist der Song?</h1><p class="sub">Song {k + 1} von {sp.n}</p><Eq on={live()} /></section></>
    : <section class="yr1"><Sleeve n="" st="r" cv={g.cover(sp.song)} cls="big" /><div><Fit max={58} min={32} wide={110} lines={2} tag="h1">{shortTitle(s.t)}</Fit><Fit max={31} min={20} wide={100} lines={2} cls="sub">{fullArtist(s.a)}</Fit></div><Year y={s.y} cls="hitin" /></section>}
    <div class={'tl' + (show ? ' done' : '')}><i class="tlb" />{Array.from({ length: n + 1 }, (_, i) => from + i).filter(y => y % 5 === 0).map(y => <span key={y} class={y % 10 ? 't5' : ''} style={{ left: X(y) + 'px' }}>{y % 10 === 0 ? y : ''}</span>)}
      {show && <b class="flag" style={{ left: X(s.y) + 'px' }} />}{show && spot.map(z => <span class="tip1" key={z.id} style={{ left: z.x + 'px', bottom: 20 + z.l * lh + 'px', zIndex: 9 - z.l, '--z': sz + 'px' }}><Token p={g.P(z.id)} cls="drop-in">{rs[z.id] && rs[z.id].p > 0 && <i class="bub">{plus(rs[z.id].p)}</i>}</Token></span>)}</div></>;
}
function RankAsk({ q, sp, shut }) {
  const c = S().c || 0;
  return <><Left q={q} on={live()} /><section class="q4"><h1>Größter Hit zuerst!</h1><p class="sub">Sortiert {WO}. Es zählen die Spotify-Streams.</p><div class="q4g">{q.s.map((id, i) => <div key={id} class={!shut && c === i ? 'now' : ''} style={{ '--i': i }}><Sleeve n={i + 1} st="r" cv={g.cover(id)} /><Fit max={30} min={19} wide={100} lines={2}>{title(id)}</Fit><small>{artist(id)}</small>{!shut && c === i && <Eq on={live()} n={12} />}</div>)}</div></section></>;
}
/* Die Balken steigen gemeinsam, einer nach dem anderen bleibt stehen */
function Race({ q, rs }) {
  const vals = q.s.map(id => BYID[id].p), up = q.s.map((_, i) => i).sort((a, b) => vals[a] - vals[b]), max = vals[up[3]], H = 212, still = calm() || g.elapsed() > RACE_MS;
  const [locked, setLocked] = useState(still ? 4 : 0), bars = useRef([]), tops = useRef([]), nums = useRef([]);
  const put = v => q.s.forEach((_, i) => { const x = Math.min(v, vals[i]), h = Math.max(4, x / max * H); if (bars.current[i]) bars.current[i].style.transform = `scaleY(${h / H})`; if (tops.current[i]) tops.current[i].style.transform = `translateY(${-h}px)`; if (nums.current[i]) nums.current[i].textContent = v > 0 ? num(x) : ''; });
  useLayoutEffect(() => {
    if (still) { put(max); return; } put(0);
    /* Zeitplan: je Abschnitt vom vorigen zum nächsten Wert, dazwischen kurze Pausen */
    const plan = []; let t = RACE.lead, from = 0; up.forEach((i, k) => { plan.push({ a: t, b: t + RACE.seg[k], from, to: vals[i], k }); t += RACE.seg[k] + (RACE.hold[k] || 0); from = vals[i]; });
    let raf, n = 0, rolled = false; const t0 = performance.now() - Math.max(0, g.elapsed());
    const step = now => {
      const e = now - t0; let v = 0; for (const p of plan) { if (e < p.a) break; const u = clamp((e - p.a) / (p.b - p.a), 0, 1), z = p.k === 3 ? 1 - Math.pow(1 - u, 2.6) : u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; v = p.from + (p.to - p.from) * z; if (p.k === 3 && !rolled) { rolled = true; play.roll(RACE.seg[3] / 1000 - .1); } if (u >= 1 && n <= p.k) { n = p.k + 1; setLocked(n); if (n < 4) play.lock(p.k); else { play.fanfare(); fx.burst((160 + 320 * up[3]) / 1280, .3, 110); } } }
      put(v); if (n < 4) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, []);
  const right = pl => g.env().ids.filter(id => rs[id] && String(rs[id].d)[pl] === '2');
  return <><div class="ra-h"><Year y={q.y} /><h1>{locked < 4 ? 'Welcher Hit ist der größte?' : 'Das ist die Reihenfolge.'}</h1></div>
    <div class="race">{q.s.map((id, i) => { const k = up.indexOf(i), pl = 3 - k, ok = locked > k, s = BYID[id], w = right(pl); return <div key={id} class={'rc' + (ok ? ' ok' : '') + (ok && pl === 0 ? ' win' : '')}>
      <i class="rb" ref={e => { bars.current[i] = e; }} /><div class="rt" ref={e => { tops.current[i] = e; }}><b class="rn" ref={e => { nums.current[i] = e; }} /><Sleeve n={i + 1} st="r" cv={g.cover(id)}>{ok && <strong class="rp">{pl + 1}</strong>}</Sleeve></div>
      <div class="rf"><Fit max={27} min={14} wide={100} slim={50} lines={1}>{title(id)}</Fit><small>{artist(id)}</small><div class="rw">{ok && (w.length ? <Toks ids={w} max={7} pop /> : <em>keiner richtig</em>)}</div></div></div>; })}</div></>;
}
function More({ q, sp, k, show, shut, an, rs }) {
  const a = BYID[sp.prev], b = BYID[sp.song], up = b.p > a.p ? 1 : 0, late = usePast(show ? 850 : 1e9);
  useEffect(() => { if (show) play.roll(.7); }, []); useEffect(() => { if (show && late && g.elapsed() < 1600) { const n = Object.values(rs).filter(x => x.p).length; if (n) play.ok(n); else play.no(); } }, [late]);
  const side = (id, cls, x) => <section class={'ms1 ' + cls}><Sleeve n="?" st={cls === 'r' && shut ? 'h' : 'r'} cv={cls === 'r' && shut ? '' : g.cover(id)} cls="big" /><Fit max={33} min={19} wide={104} slim={58} lines={2}>{cls === 'r' && shut ? ' ' : title(id)}</Fit><small>{cls === 'r' && shut ? ' ' : artist(id)}</small><b class={show && cls === 'r' && late ? 'set' : ''}>{x}</b></section>;
  const grp = v => { const ids = voters(an, v), ok = show && late && v === up; return <div class={'ud u' + v + (ok ? ' ok' : show && late ? ' no' : '')}><Icon n={v ? 'up' : 'down'} /><strong>{v ? 'Mehr' : 'Weniger'}</strong>{show && <Grow ids={ids} pts={ok ? id => rs[id] && rs[id].p : null} />}</div>; };
  return <><div class="ra-h"><Year y={q.y} /><h1>Mehr oder weniger?</h1><span class="dots">{Array.from({ length: sp.n }, (_, i) => <i key={i} class={i < k ? 'w' : i === k ? 'c' : ''} />)}</span></div>{side(sp.prev, 'l', num(a.p))}<div class="mid2">{grp(1)}{grp(0)}</div>{side(sp.song, 'r', show ? <Count to={b.p} ms={800} fmt={num} /> : '?')}</>;
}
function Duel({ q, sp, k, show, shut, an, rs }) {
  const w = ru.duelWins(q, g.allRes()), bet = g.res(0), fans = id => g.env().ids.filter(z => bet[z] && bet[z].d === id), win = show ? [q.a, q.b].find(id => rs[id] && rs[id].ok) : '', over = Math.max(w[q.a], w[q.b]) > 1, s = BYID[sp.song];
  const P = ({ id, cls }) => <section class={'dp ' + cls + (show ? win === id ? ' win' : ' los' : '') + (!show && an[id] ? ' lk' : '')}><Token p={g.P(id)}>{!show && an[id] && <i class="tick"><Icon n="lock" /></i>}</Token><Fit max={36} min={20} wide={106} slim={60} lines={1}>{nm(id)}</Fit><em>{[0, 1].map(x => <i key={x} class={w[id] > x ? 'w' : ''} />)}</em>{fans(id).length > 0 && <Toks ids={fans(id)} max={5} />}</section>;
  return <>{show && <Verd />}<P id={q.a} cls="l" /><P id={q.b} cls="r" /><section class="pk du"><h1>{show ? win ? `${nm(win)} holt ${over ? 'das Duell' : 'den Song'}!` : 'Keiner wusste es.' : 'Wer ist schneller?'}</h1><p class="sub">{show ? `${shortTitle(s.t)}, ${s.y}` : `Song ${k}. Zwei Siege reichen.`}</p><Four sp={sp} shut={shut} show={show} an={an} rs={rs} /></section></>;
}
const Bet = ({ q }) => <><h1 class="mh">Wer gewinnt das Duell?</h1><p class="sub mh2">Setzt {WO}. Richtig bringt {ru.BET} Punkte.</p><div class="betp"><section><Token p={g.P(q.a)} cls="pop-in" /><strong>{nm(q.a)}</strong></section><b>gegen</b><section><Token p={g.P(q.b)} cls="pop-in" /><strong>{nm(q.b)}</strong></section></div></>;
function Mic({ q, sp, show, rs }) {
  const s = BYID[q.s[0]], r = show && rs[q.a]; useEffect(() => { if (sp.kind === 'sing') play.brake(); if (show) { play.fanfare(); if (r && r.p >= 180) fx.sides(110); } }, [sp.kind, show]);
  if (sp.kind === 'dare') return <div class="stg"><i class="cone" /><svg viewBox="0 0 24 24" class="bigmic"><rect x="7.6" y="1" width="8.8" height="13" rx="4.4" fill="var(--c1)" /><path d="M4.500 11a7.500 7.500 0 0 0 15 0M12 18.500V23M8 23h8" fill="none" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="round" /></svg><h1>Wer traut sich ans Mikro?</h1><p class="sub">Mitten im Song stoppt die Musik. Dann singt einer allein weiter.</p></div>;
  return <div class={'stg' + (sp.kind === 'sing' ? ' go' : '')}><i class="cone" /><Token p={g.P(q.a)} cls="star" /><h1>{show ? r && r.p >= 180 ? `Die Bühne gehört ${nm(q.a)}!` : `Mut wird belohnt, ${nm(q.a)}.` : sp.kind === 'listen' ? `Gleich singt ${nm(q.a)}.` : sp.kind === 'sing' ? `${nm(q.a)} singt!` : `Wie war ${nm(q.a)}?`}</h1><p class="sub">{show ? `${fp(r ? r.p : 0)} Punkte` : sp.kind === 'vote' ? `Stimmt ${WO} ab.` : `${shortTitle(s.t)} von ${artist(q.s[0])}`}</p></div>;
}

/* ---------- Finale ---------- */
/* Ab acht Leuten zweispaltig */
const grid = (n, h, one, max) => { const two = n > 7, rows = Math.ceil(n / (two ? 2 : 1)); return { two, rows, rh: Math.min(max, h / rows), w: two ? 590 : one, full: two ? 1210 : one }; };
const Row = ({ place, p, k, m, lead, children, cls }) => <div class={'st1' + (lead ? ' lead' : '') + (cls ? ' ' + cls : '')} style={{ width: m.w + 'px', transform: `translate(${Math.floor(k / m.rows) * 620}px, ${k % m.rows * m.rh}px)` }}><b>{place}</b><Token p={p} /><strong>{p.name}</strong>{children}</div>;
function Stake() {
  const pl = g.places(), a = g.ans(), m = grid(pl.length, 346, 760, 58);
  return <><h1 class="mh">Wie viel setzt ihr?</h1><p class="sub mh2">Gleich laufen nur {ru.CUT[g.cfg().lvl]} Sekunden Musik. Richtig: Einsatz dazu. Falsch: Einsatz weg.</p><div class={'sts fis' + (m.two ? ' two' : '')} style={{ width: m.full + 'px', '--rh': m.rh + 'px' }}>{pl.map((x, k) => <Row key={x.id} place={x.place} p={x.p} k={k} m={m} lead={k === 0 && x.p.score > 0}>{a[x.id] && <span class="lkd"><Icon n="lock" /> gesetzt</span>}<i>{fp(x.p.score)}</i></Row>)}</div></>;
}
/* Von hinten nach vorn: Einsatz, Antwort, neuer Stand. Erst danach sortiert sich die Tabelle neu. */
function FinShow({ sp, an, rs }) {
  const ST = ru.finStep(g.players().length), sm = g.sum(), base = g.players().map(([id, p]) => ({ id, p, o: (sm[id] || {}).o || 0 })).sort((a, b) => b.o - a.o || a.p.joined - b.p.joined), n = base.length, T0 = ru.FIN_AT, [k, setK] = useState(() => clamp(Math.floor((g.elapsed() - T0) / ST) + 1, 0, n)), end = usePast(T0 + ST * n + 500), stake = g.res(0);
  useEffect(() => { play.flip(); const t = base.map((_, i) => setTimeout(() => { setK(i + 1); const x = base[n - 1 - i], r = rs[x.id]; if (r && r.ok) play.ok(i); else play.no(); }, Math.max(0, T0 + i * ST - g.elapsed()))); return () => t.forEach(clearTimeout); }, []);
  useEffect(() => { if (end) play.whoosh(); }, [end]);
  const m = grid(n, 450, 860, 60), now = base.slice().sort((a, b) => (b.p.score || 0) - (a.p.score || 0) || a.p.joined - b.p.joined), pl = g.places(now.map(x => [x.id, x.p])), po = g.places(base.map(x => [x.id, { ...x.p, score: x.o }])), s = BYID[sp.song];
  return <><section class="fso"><Sleeve n="" st="r" cv={g.cover(sp.song)} /><div><Fit max={46} min={26} wide={110} lines={1} tag="h1">{shortTitle(s.t)}</Fit><p class="sub">{fullArtist(s.a)}, {s.y}</p></div></section>
    <div class={'sts fis' + (m.two ? ' two' : '')} style={{ width: m.full + 'px', '--rh': m.rh + 'px' }}>{base.map((x, i) => { const open = k >= n - i, r = rs[x.id] || { p: 0 }, st = stake[x.id] ? +stake[x.id].d || 0 : 0; return <Row key={x.id} place={end ? pl.find(z => z.id === x.id).place : po[i].place} p={x.p} k={end ? now.indexOf(x) : i} m={m} lead={end && now[0] === x} cls={open ? r.ok ? 'good' : 'bad' : 'hide'}><small>{open ? an[x.id] ? title(sp.opts[an[x.id].v]) : 'keine Antwort' : ''}</small><em class={open ? 'on' : ''}>{r.ok ? st ? plus(st) : 'richtig' : st && x.o ? plus(-Math.min(st, x.o)) : an[x.id] ? 'falsch' : '0'}</em><i>{fp(open ? x.p.score : x.o)}</i></Row>; })}</div>{end && <Next cls="nxt">startet gleich die Siegerehrung.</Next>}</>;
}

/* ---------- Zwischenstand: erst alter Stand, dann Zuwachs, dann neue Reihenfolge ---------- */
function Table({ q }) {
  const s = S(), sm = g.sum(), half = g.halftime(), ps = g.players().map(([id, p]) => ({ id, p, x: sm[id] || { t: 0, o: p.score || 0, m: 1 } })), n = ps.length, cols = n > 7 ? 2 : 1, rows = Math.ceil(n / cols), RH = Math.min(62, 440 / rows), a = usePast(900), b = usePast(2700), W = cols === 2 ? 590 : 960;
  useEffect(() => { if (half && g.elapsed() < 1500) { play.cheer(1.8, .1); fx.sides(70); } }, []);
  useEffect(() => { if (a && g.elapsed() < 1700) play.up(); }, [a]); useEffect(() => { if (b && g.elapsed() < 3600) play.whoosh(); }, [b]);
  const now = z => z.p.score || 0, by = f => (x, y) => f(y) - f(x) || (x.p.joined || 0) - (y.p.joined || 0), ord = ps.slice().sort(by(b ? now : z => z.x.o)), pls = Object.fromEntries(g.places(ord.map(z => [z.id, { score: b ? now(z) : z.x.o }])).map(x => [x.id, x.place])), top = Math.max(...ps.map(z => z.x.t)), best = ps.filter(z => z.x.t === top && top > 0);
  return <><div class="ra-h">{q.y && !half ? <Year y={q.y} /> : null}<h1>{half ? 'Halbzeit!' : best.length === 1 && b ? `${best[0].p.name} holt die Runde.` : 'Zwischenstand'}</h1></div><div class={'sts' + (cols === 2 ? ' two' : '')} style={{ width: cols * W + (cols - 1) * 30 + 'px', '--rh': RH + 'px' }}>{ps.map(z => { const k = ord.indexOf(z); return <div key={z.id} class={'st1' + (b && pls[z.id] === 1 && now(z) > 0 ? ' lead' : '')} style={{ width: W + 'px', transform: `translate(${Math.floor(k / rows) * (W + 30)}px, ${k % rows * RH}px)` }}><b>{pls[z.id]}</b><Token p={z.p} /><strong>{z.p.name}</strong><small>{recap(q, z.id)}</small>{b && s.n > 0 && <Move from={z.x.pl} to={pls[z.id]} />}{g.liked(z.id) && <span class="lkf"><Icon n="fire" /></span>}<em class={a ? 'on' : ''}>{z.x.m > 1 && <u>×{z.x.m}</u>}{z.x.t ? plus(z.x.t) : '0'}</em><i><Count from={z.x.o} to={now(z)} on={b} fmt={fp} /></i></div>; })}</div>
    {half ? <p class="nx nxt">Zeit für eine Pause. Danach hat jeder wieder einen Joker.</p> : <Next cls="nxt">{s.n + 2 >= s.N ? 'startet gleich das Finale.' : 'zieht gleich das nächste Jahr.'}</Next>}</>;
}

/* ---------- Siegerehrung ---------- */
function TvFinal({ still }) {
  const pls = g.places(), aw = g.awards(), a = useAfter(700, still), b = useAfter(2300, still), c = useAfter(4300, still), d = useAfter(6400, still), [k, setK] = useState(0);
  useEffect(() => { if (still) return; play.whoosh(); const t = [setTimeout(() => play.lock(0), 900), setTimeout(() => play.lock(1), 2500), setTimeout(() => play.roll(1.5), 2900), setTimeout(() => { play.fanfare(); fx.sides(110); fx.fireworks(14000, true); }, 4600)]; return () => t.forEach(clearTimeout); }, []);
  useEffect(() => { if (!d || aw.length < 2) return; const t = setInterval(() => setK(x => (x + 1) % aw.length), 6000); return () => clearInterval(t); }, [d]);
  const win = pls.filter(x => x.place === 1).map(x => x.p.name), on = [c, b, a], pod = (i, cls) => { const x = pls[i]; return <div class={'pd ' + (x && x.place === 1 ? 'p1' : cls) + (on[i] ? ' in' : '')}>{x && <><Token p={x.p} /><Fit max={x.place === 1 ? 40 : 31} min={17} wide={104} slim={56} lines={1} cls="pdn">{x.p.name}</Fit><div class="pb"><b>{x.place}</b><span>{punkte(x.p.score)}</span></div></>}</div>; };
  const rest = pls.slice(3, aw.length ? pls.length > 8 ? 7 : 8 : 11), more = pls.length - 3 - rest.length, w = aw[k % Math.max(1, aw.length)];
  return <><Fit max={66} min={34} wide={112} lines={1} tag="h1" cls="fi-h">{c && pls[0] ? `${liste(win)} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!` : 'Siegerehrung'}</Fit><div class="pods">{pod(1, 'p2')}{pod(0, 'p1')}{pod(2, 'p3')}</div>
    <div class={'fi-r' + (d ? ' in' : '')}>{rest.length > 0 && <ol>{rest.map(x => <li key={x.id}><b>{x.place}</b><Token p={x.p} /><strong>{x.p.name}</strong><i>{fp(x.p.score)}</i></li>)}{more > 0 && <li class="more">und {more} weitere</li>}</ol>}
      {w && <section class="award" key={w.k}><span class="toks">{w.who.map(z => <Token p={z.p} key={z.id} />)}</span><h2>{w.name}</h2><p>{liste(w.who.map(z => z.p.name))}: {w.txt}</p></section>}</div></>;
}

/* ---------- Bühne ---------- */
function Scene({ q }) {
  const s = S(), sp = g.step(), show = s.ph === 'show', shut = s.ph === 'load', an = g.ans(), rs = g.res(), k = s.k || 0, x = { q, sp, k, show, shut, an, rs }, n = Object.keys(an).length, cnt = useRef(n);
  useEffect(() => { if (!show && n > cnt.current) play.in(n); cnt.current = n; }, [n]);
  /* Nach dem kurzen Ausschnitt im Finale bleibt der Pegel stehen */
  usePast(s.snd && s.snd.cut && s.ph === 'ask' ? s.snd.cut * 1000 : 0);
  const el = sp.kind === 'rank' ? show ? <Race {...x} /> : <RankAsk {...x} /> : sp.fin && show ? <FinShow {...x} /> : sp.kind === 'ask' ? <Pick {...x} /> : sp.kind === 'text' ? <Text {...x} /> : sp.kind === 'year' ? <YearScene {...x} /> : sp.kind === 'more' ? <More {...x} /> : sp.kind === 'bet' ? <Bet {...x} /> : sp.kind === 'duel' ? <Duel {...x} /> : sp.kind === 'stake' ? <Stake /> : <Mic {...x} />;
  const hide = (sp.kind === 'rank' && show) || sp.kind === 'stake' || (sp.fin && show), skip = sp.kind === 'duel' || sp.kind === 'bet' ? [q.a, q.b] : ['listen', 'sing', 'vote'].includes(sp.kind) ? [q.a]
    /* Bei der Auflösung wandern alle mit Antwort zu ihr hoch, unten bleibt nur, wer keine hatte */
    : show && ['ask', 'year', 'more'].includes(sp.kind) ? Object.keys(an) : show && sp.kind === 'text' ? Object.keys(rs).filter(id => rs[id].p) : [];
  return <>{el}{!hide && <Audience done={show || sp.kind === 'duel' ? null : id => !!an[id]} skip={skip} />}</>;
}
export function Tv() {
  const st = G.room && g.meta().status, lob = useLobbyYear(st === 'final' ? 8000 : 10000), box = useRef(), [act, setAct] = useState(INSET), s = S(); usePast(s.ph === 'intro' ? ru.REEL_MS : 0);
  useLayoutEffect(() => { const f = () => { if (box.current) box.current.style.transform = `scale(${Math.min(innerWidth / 1280, innerHeight / 720)})`; }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); });
  sfx.hush = INSET || (g.far() && !G.ton);
  const wake = e => { const far = g.far(), ton = far && e && e.target && e.target.closest && e.target.closest('[data-ton]'); if (ton) { G.ton = !G.ton; change(); } if (!far || G.ton) { sfxUnlock(); mu.unlockAudio(); } if (!act) { if (calm() && !(e && e.target && e.target.dataset && e.target.dataset.calm)) setMotion(true); setAct(true); g.tvSay({ snd: true }); const d = document.documentElement; try { if (d.requestFullscreen) { if (!document.fullscreenElement) d.requestFullscreen().catch(() => {}); } else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen(); } catch (e) {} } };
  useEffect(() => { mu.drive(act); mu.preloadCovers(); });
  if (!G.room) return <div class="tv" style={worldVars(decOf(1974))}><Backdrop y={1974} /><div class="st" ref={box}><div class="tv-end"><Logo size={90} /><p>{G.fatal || (G.tvEnded ? 'Das Spiel ist zu Ende. Bis zum nächsten Mal.' : 'Verbinde …')}</p>{G.tvEnded && <button class="btn pop" onClick={() => g.goHome('')}>Zur Startseite</button>}</div></div></div>;
  const q = Q(), mid = st === 'play' && q, y = mid ? g.worldYear() : lob, key = `${g.meta().started || 0}:${s.n}:`, intro = mid && s.ph === 'intro';
  return <div class={'tv s-' + st + (mid ? ' ph-' + s.ph + ' k-' + q.g : '') + (intro ? ' s-intro' : '') } style={worldVars(decOf(y))} onClick={wake}>
    <Backdrop y={y} x={intro ? '50%' : '22%'} top={intro ? '34%' : '58%'} quick={intro} />
    <div class="st" ref={box}>
      {!mid ? st === 'final' ? <>{!INSET && <header class="tt"><Logo size={38} /><span class="ttr">{!act && <Act />}</span></header>}<TvFinal still={G.first || g.elapsed() > 9000} key="fin" /></> : st === 'lobby' ? <TvLobby y={y} act={act} /> : null : <>
        {!intro && s.ph !== 'gold' && <Top act={act} />}
        {intro ? <Intro q={q} key={key + q.g} /> : s.ph === 'gold' ? <Gold q={q} /> : s.ph === 'table' ? <Table q={q} key={key + 't'} /> : <Scene q={q} key={key + s.k + (s.ph === 'show' ? 's' : 'a')} />}
        {(s.ph === 'ask' || s.ph === 'load') && <Timer cls="tmb" onSec={n => play.sec(n === 1)} />}
        {s.pz && <div class="pz"><Icon n="pause" /><p>Angehalten</p></div>}</>}
    </div>
  </div>;
}
