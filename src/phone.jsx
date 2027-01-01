/* Handy-Ansichten außerhalb der Runden: Start, Beitreten, Lobby, Menü, Siegerehrung */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ls, params, LOCAL, PATH, fp, punkte, liste, calm, osCalm, setMotion, shuffle } from './util.js';
import { store } from './store.js';
import { BYID, shortTitle, fullArtist } from './songs.js';
import { decOf, DECADES, SECRET } from './decades.js';
import { Device } from './devices.jsx';
import { Backdrop, EMOJI, Fit, Icon, Logo, Qr, Seg, Sheet, Sleeve, Toast, Token, worldVars } from './ui.jsx';
import * as g from './game.js';
import { G, pid, change, toast } from './game.js';
import * as mu from './music.js';
import { M } from './mstate.js';
import { sfx, sfxSet, sfxUnlock, play } from './sfx.js';
import { fx } from './fx.js';
import { ALL, GAMES, LEVELS, minutes } from './rounds.js';
import { Round } from './play.jsx';
import { inst, install, isApp, isIos, isAndroid, inOther, safariUrl } from './app.js';

/* ---------- Rahmen ---------- */
export function Frame({ y, head, dock, children, cls, top, quick }) {
  return <div class={'app ' + (cls || '')} style={worldVars(decOf(y))}>
    <Backdrop y={y} par="xMinYMin slice" top="24%" quick={quick} />
    <header class="hd">{head}</header>{top}
    <main class="mn">{children}</main>
    {dock && <footer class="dock">{dock}</footer>}
    <Toast /><Help />
  </div>;
}
/* In der Lobby wechseln alle Handys und der Fernseher im selben Moment die Welt */
export function useLobbyYear(ms = 10000) {
  const pick = () => { const k = Math.floor((store ? store.serverNow() : Date.now()) / ms); return DECADES[k % 6] + [4, 5, 6, 3, 4, 3][k % 6]; };
  const [y, setY] = useState(pick);
  useEffect(() => { if (calm()) return; let t; const tick = () => { setY(pick()); const n = store ? store.serverNow() : Date.now(); t = setTimeout(tick, ms - n % ms + 30); }; tick(); return () => clearTimeout(t); }, [calm()]);
  return y;
}
export const Btn = ({ kind = 'pop', ...p }) => <button type="button" {...p} class={'btn ' + kind + (p.class ? ' ' + p.class : '')} />;
/* Zweimal tippen statt Rückfrage-Fenster */
function Sure({ children, ask, onYes, kind = 'plain' }) {
  const [arm, setArm] = useState(false), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  return <Btn kind={arm ? 'warn' : kind} onClick={() => { if (arm) { setArm(false); onYes(); } else { setArm(true); t.current = setTimeout(() => setArm(false), 4000); } }}>{arm ? ask : children}</Btn>;
}
const Chips = ({ options, value, onPick, label, multi }) => <div class="chips" role="group" aria-label={label}>{options.map(([v, t]) => { const on = multi ? value.includes(v) : v === value; return <button type="button" key={v} aria-pressed={on} onClick={() => onPick(v)}>{t}</button>; })}</div>;
export const decName = d => String(d).slice(2) + 'er';

/* ---------- Start ---------- */
const Rules = ({ all }) => <>
  <ol class="rules">
    <li><b>Ein Jahr wird gezogen.</b> Dazu kommt ein Minispiel, jede Runde ein anderes.</li>
    <li><b>Hören, tippen, einloggen.</b> Jeder sieht, wer noch fehlt. Sind alle fertig, wird sofort aufgelöst.</li>
    <li><b>Joker und goldene Jahre.</b> Dein Joker verdoppelt dir eine Runde. In goldenen Jahren zählt für alle alles doppelt.</li>
    <li><b>Finale.</b> Zum Schluss setzt jeder Punkte auf einen letzten Song.</li>
  </ol>
  {all && <div class="minis"><h3>Die Minispiele</h3>{ALL.map(k => <p key={k}><b>{GAMES[k].name}.</b> {GAMES[k].rule}</p>)}</div>}
</>;
function Home() {
  const y = useLobbyYear(6000), [sheet, setSheet] = useState('');
  const [back, setBack] = useState('');
  useEffect(() => { const c = g.lastRoom(); if (!c || !store) return; store.get(c).then(v => { if (v && v.meta && v.meta.v === 5 && (v.meta.host === pid || (v.players && v.players[pid]))) setBack(c); else g.forget(); }, () => {}); }, []);
  return <Frame y={y} cls="home" head={<Logo />}>
    {back && <section class="card back"><h2>Dein Spiel läuft noch.</h2><Btn onClick={() => g.enter(back)}>Zurück in Raum {back}</Btn></section>}
    <div class="hero">
      <Device year={y} on key={y} cls="pop-in" />
      <div class="hero-t">
        <h1>Wer erkennt<br />den Hit zuerst?</h1>
        <div class="stack">
          <Btn onClick={() => go('create')}>Spiel erstellen</Btn>
          <Btn kind="paper" onClick={() => go('join')}>Mitspielen</Btn>
          <Btn kind="plain" onClick={() => go('tvjoin')}>Auf dem Fernseher zeigen</Btn>
        </div>
      </div>
    </div>
    {!isApp() && !inst.done && <section class="card getapp"><img src="icon-180.png" alt="" /><div><h2>Hit-Duell als App</h2><p>Eigenes Symbol, ohne Browserleiste, kostenlos.</p></div><Btn kind="ink" onClick={async () => { if (inst.ev) { await install(); change(); } else setSheet('app'); }}>Installieren</Btn></section>}
    <section class="card"><h2>So geht’s</h2><Rules /></section>
    {osCalm() && <p class="foot">{calm() ? 'Auf diesem Gerät sind Animationen ausgeschaltet. ' : 'Animationen laufen, obwohl sie auf diesem Gerät ausgeschaltet sind. '}<button type="button" class="lnk" onClick={toggleMotion}>{calm() ? 'Hier einschalten' : 'Ausschalten'}</button></p>}
    <p class="foot">Ganze Songs über Spotify? Das geht nur in der <a href="klassisch/">klassischen Version</a>.</p>
    {LOCAL && <p class="foot">Testmodus: Das Spiel läuft nur in Tabs dieses Browsers.</p>}
    {sheet === 'app' && <Sheet title="Als App installieren" onClose={() => setSheet('')}><AppHelp /></Sheet>}
  </Frame>;
}
function AppHelp() {
  if (inOther) return <p>Du hast den Link in einer anderen App geöffnet. Öffne ihn zuerst in {isIos ? 'Safari' : 'Chrome'}, dann kannst du Hit-Duell installieren.</p>;
  if (isIos) return <><ol class="rules">
    <li>Tippe in Safari auf die <b>drei Punkte</b> neben der Adresse und dann auf <b>Teilen</b>. Auf älteren iPhones liegt Teilen <Icon n="share" /> direkt in der unteren Leiste.</li>
    <li>Scrolle nach unten und wähle <b>Zum Home-Bildschirm</b>.</li>
    <li>Lass „Als Web-App öffnen“ eingeschaltet und tippe auf <b>Hinzufügen</b>.</li>
  </ol><p class="hint">Mitspieler müssen nichts installieren. Für sie reicht der Link oder der QR-Code.</p></>;
  return <><ol class="rules">{isAndroid ? <>
    <li>Öffne in Chrome oben rechts das Menü mit den <b>drei Punkten</b>.</li>
    <li>Wähle <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>.</li></> : <>
    <li>In Chrome und Edge: Klick rechts in der Adressleiste auf das <b>Installieren-Symbol</b>.</li>
    <li>In Safari auf dem Mac: Ablage, <b>Zum Dock hinzufügen</b>.</li></>}
  </ol><p class="hint">Mitspieler müssen nichts installieren. Für sie reicht der Link oder der QR-Code.</p></>;
}
const toggleMotion = () => { setMotion(calm()); change(); };
const go = v => { G.view = v; change(); scrollTo(0, 0); };
const Back = () => <button type="button" class="goback" onClick={() => { params.delete('r'); go('home'); }}>Zurück</button>;

const EmojiPick = ({ value, onPick }) => <div class="emo" role="radiogroup" aria-label="Deine Figur">{EMOJI.map(e => <button type="button" role="radio" aria-checked={e === value} aria-label={'Figur ' + e} onClick={() => onPick(e)}>{e}</button>)}</div>;
const myEmoji = () => { let e = ls.get('hd-av'); if (!EMOJI.includes(e)) { e = shuffle(EMOJI.slice())[0]; ls.set('hd-av', e); } return e; };
const inputs = { autocomplete: 'off', autocorrect: 'off', spellcheck: false };

function Join({ code }) {
  const [c, setC] = useState(code || ''), [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = async e => {
    e.preventDefault(); const cc = g.cleanCode(c), nm = n.trim().slice(0, 16);
    if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!nm) return setErr('Wie heißt du? Trag deinen Namen ein.');
    setBusy(true); setErr(''); ls.set('hd-name', nm); ls.set('hd-av', av); if (document.activeElement) document.activeElement.blur();
    try { await g.joinRoom(cc, nm, av); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return <Frame y={1985} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>{code ? 'Spiel mit' : 'Mitspielen'}</h1>
      {code ? <p class="lead">Raum <b class="codeb">{code}</b></p> : <label class="line"><span>Code</span><input {...inputs} class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocapitalize="characters" placeholder="KXTV" enterkeyhint="next" /></label>}
      <label class="line"><span>Name</span><input {...inputs} value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" placeholder="Dein Name" enterkeyhint="go" /></label>
      <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} />
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Beitreten'}</button>
    </form>
  </Frame>;
}
function Create() {
  const [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [plays, setPlays] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = async e => {
    e.preventDefault(); const nm = n.trim().slice(0, 16); if (plays && !nm) return setErr('Trag deinen Namen ein oder schalte „Ich spiele mit“ aus.');
    setBusy(true); setErr(''); if (nm) ls.set('hd-name', nm); ls.set('hd-av', av);
    try { await g.createRoom({ name: plays ? nm : '', av }); } catch (x) { setErr('Das Spiel konnte nicht angelegt werden: ' + x.message); setBusy(false); }
  };
  return <Frame y={1974} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>Neues Spiel</h1>
      <p class="lead">Du bist Admin: Dieses Gerät steuert das Spiel und spielt die Musik.</p>
      <label class="switch"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /><i /><span>Ich spiele mit</span></label>
      {plays && <><label class="line"><span>Name</span><input {...inputs} value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" placeholder="Dein Name" enterkeyhint="go" /></label>
        <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} /></>}
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Lobby öffnen'}</button>
    </form>
  </Frame>;
}
function TvJoin() {
  const [c, setC] = useState(''), [err, setErr] = useState('');
  const send = async e => { e.preventDefault(); const cc = g.cleanCode(c); if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!(await store.exists(cc))) return setErr('Diesen Raum gibt es nicht. Der Code steht auf dem Handy des Admins.'); g.enterTv(cc); };
  return <Frame y={2014} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}><h1>Fernseher</h1><p class="lead">Dieses Gerät zeigt das Spiel groß für alle und spielt nicht mit.</p>
      <label class="line"><span>Code</span><input {...inputs} class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocapitalize="characters" placeholder="KXTV" /></label>
      {err && <p class="err" role="alert">{err}</p>}<button class="btn pop">Anzeigen</button></form>
  </Frame>;
}

/* ---------- Kopfzeile und Menü im Spiel ---------- */
export function Head({ sheet, setSheet }) {
  const p = g.me(), m = g.meta(), s = g.S(), mid = m.status === 'play' && s.N, fac = mid && p && s.ph !== 'intro' && g.Q() && g.Q().g !== 'finale' ? g.factor(pid) : 1;
  return <>
    {p ? <span class="who"><Token p={p} /><span><b>{p.name}</b>{m.status !== 'lobby' && <small>{punkte(p.score)}</small>}</span></span> : <span class="who"><Logo /></span>}
    <span class="hr">{!G.link ? <span class="off">offline</span> : mid ? <span class="rno">{fac > 1 && <u>×{fac}</u>}Runde {s.n + 1}/{s.N}</span> : null}<button type="button" class="menu" aria-label="Menü" onClick={() => setSheet('menu')}><Icon n="more" /></button></span>
    {sheet === 'menu' && <Menu close={() => setSheet('')} to={setSheet} />}
    {sheet === 'music' && <Sheet title="Musik" onClose={() => setSheet('')}><Music /></Sheet>}
    {sheet === 'people' && <Sheet title="Mitspieler" onClose={() => setSheet('')}><People /></Sheet>}
    {sheet === 'rules' && <Sheet title="So geht’s" onClose={() => setSheet('')}><Rules all /></Sheet>}
    {sheet === 'invite' && <Sheet title="Noch jemand?" onClose={() => setSheet('')}><Invite /></Sheet>}
    {sheet === 'tv' && <Sheet title="Fernseher" onClose={() => setSheet('')}><TvHelp /></Sheet>}
  </>;
}
function Menu({ close, to }) {
  const m = g.meta(), mid = m.status === 'play', pz = g.S().pz;
  return <Sheet title={'Raum ' + G.code} onClose={close}><div class="stack">
    {G.isHost && mid && <Btn kind="ink" onClick={() => { g.pause(); close(); }}>{pz ? 'Weiterspielen' : 'Spiel anhalten'}</Btn>}
    <Btn kind="paper" onClick={() => to('invite')}>Jemanden dazuholen</Btn>
    {G.isHost && <><Btn kind="paper" onClick={() => to('people')}>Mitspieler verwalten</Btn><Btn kind="paper" onClick={() => to('music')}>Musik einstellen</Btn><Btn kind="paper" onClick={() => to('tv')}>Fernseher verbinden</Btn></>}
    <Btn kind="paper" onClick={() => to('rules')}>So geht’s</Btn>
    {osCalm() && <Btn kind="paper" onClick={() => { toggleMotion(); close(); }}>{calm() ? 'Animationen einschalten' : 'Animationen ausschalten'}</Btn>}
    {G.isHost && mid && <Sure kind="paper" ask="Wirklich jetzt schon zur Siegerehrung?" onYes={() => { close(); g.finishNow(); }}>Früher Schluss: zur Siegerehrung</Sure>}
    {G.isHost ? <Sure ask="Wirklich für alle beenden?" onYes={g.endGame}>Spiel für alle beenden</Sure> : <Sure ask="Wirklich verlassen?" onYes={g.leaveGame}>Spiel verlassen</Sure>}
  </div></Sheet>;
}
function People() {
  const ps = g.players();
  return <ul class="people">{ps.map(([id, p]) => <li key={id}><Token p={p} /><span><b>{p.name}</b>{p.on === false && <small>gerade offline</small>}</span>{id === pid ? <small>du</small> : <Sure ask="Wirklich?" onYes={() => g.removePlayer(id)}>Entfernen</Sure>}</li>)}</ul>;
}
function Invite() {
  const url = g.joinUrl();
  const share = async () => { try { if (navigator.share) { await navigator.share({ title: 'Hit-Duell', text: 'Spiel mit bei Hit-Duell, Raum ' + G.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); toast('Link kopiert.'); } catch (e) { toast(url, 6000); } };
  return <div class="inv"><Qr text={url} /><div><Fit max={62} min={24} wide={112} slim={56} lines={1} cls="big-code">{G.code}</Fit><p class="hint">Kamera auf den Code halten oder den Link schicken.</p><Btn kind="ink" onClick={share}>Link teilen</Btn></div></div>;
}
function TvHelp() {
  const n = g.tvOn();
  return <div class="tvh">{n ? <p class="okl"><Icon n="check" /> Ein Fernseher ist verbunden.</p> : <p>Öffne auf dem Fernseher, Laptop oder iPad diese Adresse:</p>}
    <p class="addr">{location.host + PATH}</p>
    <p>Dort „Auf dem Fernseher zeigen“ wählen und <b>{G.code}</b> eingeben. Ein iPad oder MacBook bringst du per AirPlay (Bildschirm synchronisieren) auf einen Apple TV.</p>
    <Btn kind="ink" onClick={async () => { try { await navigator.clipboard.writeText(g.tvUrl()); toast('Fernseher-Link kopiert.'); } catch (e) { toast(g.tvUrl(), 8000); } }}>Fernseher-Link kopieren</Btn></div>;
}
export function Music() {
  const out = g.meta().out === 'tv' ? 'tv' : 'host', [test, setTest] = useState('');
  const run = async () => { setTest('…'); sfxUnlock(); const ok = await mu.testSound(); setTest(ok ? 'ok' : 'err'); mu.redo(); };
  return <div class="music">
    {(g.tvOn() || out === 'tv') && <><p class="lbl">Der Ton kommt aus</p><Seg label="Ausgabe" value={out} onPick={v => g.setMeta({ out: v })} options={[['host', 'Diesem Gerät'], ['tv', 'Dem Fernseher']]} /></>}
    {out === 'tv' && g.tvOn() ? g.tvSound() ? <p class="okl"><Icon n="check" /> Der Fernseher spielt den Ton ab.</p> : <p class="note">Klick einmal auf den Fernseher (Maus oder Fernbedienung), dann gibt er den Ton frei.</p>
      : <>{out === 'tv' && <p class="note">Gerade ist kein Fernseher verbunden. Bis dahin kommt der Ton aus diesem Gerät.</p>}
        <div class="row"><Btn kind="ink" onClick={run}>Ton testen</Btn>{mu.canAirPlay() && <Btn kind="ink" onClick={mu.airPlay}><Icon n="air" /> AirPlay</Btn>}</div>
        {test === 'ok' ? <p class="okl"><Icon n="check" /> Der Ton läuft. Nichts gehört? Dann ist es nur zu leise.</p> : test === 'err' ? <NoSound /> : <p class="hint">HomePod, Apple TV oder Bluetooth-Box verbindest du über AirPlay oder das Kontrollzentrum, wie sonst beim Musikhören.</p>}</>}
    <label class="switch"><input type="checkbox" checked={sfx.on} onChange={e => { sfxSet(e.target.checked); sfxUnlock(); change(); }} /><i /><span>Effekte auf diesem Gerät, wenn kein Fernseher da ist</span></label>
  </div>;
}
/* In Apps vom Home-Bildschirm verstummt auf manchen iPhones der Ton, bis man sie neu startet. In Safari läuft er. */
export const NoSound = ({ short }) => isApp() && isIos ? <div class="note"><p>{!short && <b>Es kommt kein Ton. </b>}Das ist ein bekannter Fehler bei Apps vom Home-Bildschirm. Schließ die App ganz und öffne sie neu. Hilft das nicht, spiel in Safari weiter, dein Platz bleibt erhalten.</p><a class="btn ink" href={safariUrl(G.code ? g.moveUrl() : location.origin + PATH)}>In Safari weiterspielen</a></div>
  : <div class="note"><p>{!short && <b>Es kommt kein Ton. </b>}Prüf Lautstärke, Stummschalter und Internet und lade die Seite notfalls neu. Dein Platz im Spiel bleibt erhalten.</p></div>;

/* Der Admin muss helfen: Ton freigeben, Internet prüfen, Fenster übernehmen */
function Help() {
  if (!G.room || G.tv) return null; const st = g.meta().status;
  if (g.otherWindow()) return <div class="shw"><section class="sheet helps"><h2>Das Spiel läuft in einem anderen Fenster.</h2><p>Nur ein Fenster kann steuern.</p><Btn onClick={g.thisWindow}>Hier weiterspielen</Btn></section></div>;
  if (G.isHost && st === 'play' && (G.tap || M.help)) {
    const go = () => { if (M.help === 'tot') mu.rebuild(); sfxUnlock(); mu.unlockAudio(); mu.redo(); g.retrySound(); };
    return <div class="shw"><section class="sheet helps">{M.help === 'tot' ? <><h2>Es kommt kein Ton.</h2><p>Das Spiel wartet. Ein Tipp startet den Ton neu.</p><Btn onClick={go}>Ton neu starten</Btn><NoSound short /></> : M.help === 'err' ? <><h2>Die Musik lädt nicht.</h2><p>Das Spiel wartet. Prüf kurz das Internet.</p>{isApp() && isIos && <NoSound />}<Btn onClick={go}>Nochmal versuchen</Btn></>
      : g.meta().out === 'tv' && g.tvSound() && M.help ? <><h2>Der Fernseher braucht einen Klick.</h2><p>Klick dort einmal auf das Bild, dann läuft der Ton.</p><Btn onClick={go}>Erledigt</Btn></>
      : <><h2>Kurz antippen, dann geht es weiter.</h2><p>Der Browser gibt den Ton erst nach einem Fingertipp frei.</p><Btn onClick={go}>Weiterspielen</Btn></>}</section></div>;
  }
  if (g.hostGone()) return <div class="toast stay"><p>Das Gerät des Admins ist weg.</p><Btn onClick={() => { sfxUnlock(); mu.unlockAudio(); g.takeOver(); }}>Ich übernehme</Btn></div>;
  return null;
}

/* ---------- Lobby ---------- */
const Crowd = ({ list }) => <div class="crowd">{list.map(([id, p]) => <span class={'cw' + (p.on === false ? ' dim' : '')} key={id}><Token p={p} cls="pop-in" /><small>{id === pid ? 'Du' : p.name}</small></span>)}</div>;
const span = dec => { const d = dec.slice().sort((a, b) => a - b), row = d.every((x, i) => !i || x === d[i - 1] + 10); return d.length === 1 ? 'nur ' + decName(d[0]) : row ? decName(d[0]) + ' bis ' + decName(d[d.length - 1]) : liste(d.map(decName)); };
const LVL = { 1: 'Große Hits, die fast jeder kennt. Antworten zum Antippen.', 2: 'Auch Songs, die nicht jeder parat hat. Antworten zum Antippen.', 3: 'Alle 1.248 Songs. Titel und Interpret tippt ihr selbst.' };
function Settings() {
  const c = g.cfg(), pick = d => { const s = c.dec.includes(d) ? c.dec.filter(x => x !== d) : [...c.dec, d].sort((a, b) => a - b); if (s.length) g.setCfg({ dec: s }); else toast('Ein Jahrzehnt muss dabei sein.'); };
  const game = k => { const off = c.off.includes(k) ? c.off.filter(x => x !== k) : [...c.off, k]; if (off.length < ALL.length) g.setCfg({ off }); else toast('Ein Minispiel muss dabei sein.'); };
  return <section class="card set"><h2>Spiel einstellen</h2>
    <p class="lbl">Aus welcher Zeit?</p><Chips label="Jahrzehnte" multi value={c.dec} onPick={pick} options={DECADES.map(d => [d, decName(d)])} />
    <p class="lbl">Wie schwer?</p><Seg label="Schwierigkeit" value={c.lvl} onPick={v => g.setCfg({ lvl: v })} options={[1, 2, 3].map(k => [k, LEVELS[k]])} /><p class="hint">{LVL[c.lvl]}</p>
    <p class="lbl">Wie lange?</p><Seg label="Länge" value={c.len} onPick={v => g.setCfg({ len: v })} options={[[5, 'Kurz'], [7, 'Normal'], [11, 'Lang']]} /><p class="hint">{c.len} Runden, ungefähr {minutes(c.len, c.slow, c.lvl)} Minuten. Danach könnt ihr verlängern.</p>
    <p class="lbl">Wie schnell?</p><Seg label="Tempo" value={c.slow ? 1 : 0} onPick={v => g.setCfg({ slow: v })} options={[[0, 'Zügig'], [1, 'Gemütlich']]} /><p class="hint">{c.slow ? 'Mehr Zeit zum Überlegen und Mitsingen. Nach jeder Runde tippst du auf Weiter.' : 'Das Spiel läuft von allein durch. Anhalten geht jederzeit.'}</p>
    <p class="lbl">Minispiele</p><Chips label="Minispiele" multi value={ALL.filter(k => !c.off.includes(k))} onPick={game} options={ALL.map(k => [k, GAMES[k].name])} /><p class="hint">Duell geht ab zwei, Mikro frei ab drei Leuten.</p>
  </section>;
}
function Fav() {
  const p = g.me(); if (!p) return null;
  return <section class="card"><h2>Deine Musikzeit?</h2><p>Tipp an, was du am besten kennst. Spätestens jede dritte Runde kommt ein Jahr, das eurer Truppe liegt.</p>
    <Chips label="Deine Musikzeit" value={p.fav || 0} onPick={d => g.setFav(d)} options={[...DECADES.map(d => [d, decName(d)]), [0, 'Egal']]} /></section>;
}
function Lobby() {
  const y = useLobbyYear(), ps = g.players(), m = g.meta(), c = g.cfg(), [sheet, setSheet] = useState('');
  const n = ps.length, first = useRef(true), cnt = useRef(n), auto = useRef(m.out === 'tv');
  useEffect(() => { if (!first.current && n > cnt.current && G.isHost && !g.tvOn()) play.join(n); first.current = false; cnt.current = n; }, [n]);
  /* Ein freigeschalteter Fernseher übernimmt den Ton von selbst, umschalten geht jederzeit */
  useEffect(() => { if (G.isHost && g.tvSound() && !auto.current) { auto.current = true; if (m.out !== 'tv') { g.setMeta({ out: 'tv' }); toast('Der Ton kommt jetzt vom Fernseher.', 4000); } } }, [g.tvSound()]);
  const head = <Head sheet={sheet} setSheet={setSheet} />;
  if (!G.isHost) return <Frame y={y} head={head}>
    <div class="hello"><Token p={g.me()} cls="xl pop-in" /><h1>Du bist dabei, {g.me().name}.</h1><p>Gleich geht es los: {c.len} Runden, {span(c.dec)}, {LEVELS[c.lvl]}.</p></div>
    <Crowd list={ps} /><Fav />
    <section class="card"><h2>So geht’s</h2><Rules /></section>
  </Frame>;
  return <Frame y={y} head={head} dock={<div class="dk"><p class="dks">{n === 0 ? 'Noch ist niemand da.' : n === 1 ? '1 Person ist dabei.' : `${n} Leute sind dabei.`}</p><Btn disabled={!n} onClick={() => { sfxUnlock(); mu.unlockAudio(); if (g.iPlay()) mu.alive().then(ok => { if (!ok && G.room && g.iPlay()) { M.help = 'tot'; g.pause(); change(); } }); g.startGame(); scrollTo(0, 0); }}>Spiel starten</Btn></div>}>
    <section class="card"><Invite /></section>
    {n > 0 && <Crowd list={ps} />}
    <Settings /><Fav />
    <section class="card"><h2>Musik</h2><Music /></section>
    <section class="card"><h2>Fernseher</h2><TvHelp /></section>
  </Frame>;
}

/* ---------- Siegerehrung ---------- */
function Final() {
  const pls = g.places(), win = pls.filter(x => x.place === 1), mine = pls.find(x => x.id === pid), aw = g.awards(), y = useLobbyYear(8000), [sheet, setSheet] = useState(''), songs = g.hist().slice(0, g.N() + 1).flatMap(q => q.s).filter((x, i, a) => a.indexOf(x) === i);
  useEffect(() => { if (G.first) return; const t = setTimeout(() => { if (G.isHost && !g.tvOn()) { play.fanfare(); } if (win.some(x => x.id === pid) || !g.tvOn()) fx.sides(70); }, g.tvOn() ? 5000 : 500); return () => clearTimeout(t); }, []);
  return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />} dock={G.isHost && <div class="dk"><div class="dkr"><Btn kind="glass" onClick={g.backToLobby}>Neues Spiel</Btn><Btn onClick={() => { sfxUnlock(); mu.unlockAudio(); g.extend(4); }}>Noch 4 Runden</Btn></div></div>}>
    <section class="card fin">{win.length > 0 && <><span class="toks">{win.slice(0, 3).map(x => <Token key={x.id} p={x.p} cls="xl pop-in" />)}</span><h1>{win.some(x => x.id === pid) && win.length === 1 ? 'Du gewinnst!' : `${liste(win.map(x => x.p.name))} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!`}</h1><p>{punkte(win[0].p.score)}{mine && mine.place > 1 ? `. Du bist auf Platz ${mine.place}.` : ''}</p></>}</section>
    <section class="card board"><ol>{pls.map(x => <li key={x.id} class={x.id === pid ? 'me' : ''}><b>{x.place}</b><Token p={x.p} /><span><strong>{x.p.name}</strong></span><i>{fp(x.p.score)}</i></li>)}</ol></section>
    {aw.length > 0 && <section class="card"><h2>Auszeichnungen</h2><ul class="aw">{aw.slice(0, 4).map(a => <li key={a.k}><span class="toks">{a.who.map(z => <Token key={z.id} p={z.p} />)}</span><span><strong>{a.name}</strong><small>{liste(a.who.map(z => z.p.name))}: {a.txt}</small></span></li>)}</ul></section>}
    {songs.length > 0 && <section class="card sgs"><h2>Die Songs des Abends</h2><ul>{songs.map(id => { const s = BYID[id]; return <li key={id}><Sleeve n="" st="r" cv={g.cover(id)} /><span><strong>{shortTitle(s.t)}</strong><small>{fullArtist(s.a)}, {s.y}</small><p class="lks"><a href={mu.appleLink(s)} target="_blank" rel="noopener">Apple Music</a><a href={mu.spotifyLink(s)} target="_blank" rel="noopener">Spotify</a></p></span></li>; })}</ul></section>}
  </Frame>;
}

/* ---------- Auswahl der Ansicht ---------- */
export function Phone() {
  useEffect(() => { if (G.room && G.isHost) mu.drive(!G.tap); mu.preloadCovers(); });
  if (G.fatal) return <Frame y={1974} head={<Logo />}><section class="card"><h1>Keine Verbindung</h1><p>{G.fatal}</p><Btn onClick={() => location.reload()}>Nochmal versuchen</Btn></section></Frame>;
  if (!G.ready || (G.code && !G.room)) return <Frame y={1974} head={<Logo />} cls="ctrd"><div class="look"><Device year={1974} on /><p>Platte wird aufgelegt …</p></div></Frame>;
  if (!G.room) return G.view === 'create' ? <Create /> : G.view === 'join' ? <Join code={g.cleanCode(params.get('r')).length === 4 ? g.cleanCode(params.get('r')) : ''} /> : G.view === 'tvjoin' ? <TvJoin /> : <Home />;
  if (!g.me() && !G.isHost) return <Join code={G.code} />;
  const st = g.meta().status;
  return st === 'lobby' ? <Lobby /> : st === 'final' ? <Final /> : g.Q() ? <Round /> : <Frame y={SECRET} head={<Logo />} cls="ctrd"><div class="look"><p>Das erste Jahr wird gezogen …</p></div></Frame>;
}
