/* Handy-Ansichten: Mitspieler und Admin */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ls, params, LOCAL, PATH, fmt, fp, punkte, liste, calm, osCalm, setMotion, shuffle } from './util.js';
import { store } from './store.js';
import { BYID, N_SONGS, orderIdx, shortTitle } from './songs.js';
import { decOf, DECADES } from './decades.js';
import { Device } from './devices.jsx';
import { Backdrop, EMOJI, Fit, Icon, Logo, Qr, Seg, Sheet, Sleeve, Toast, Token, Year, worldVars } from './ui.jsx';
import * as g from './game.js';
import { G, pid, change, toast } from './game.js';
import * as mu from './music.js';
import { M, sp } from './music.js';
import { sfx, sfxSet, sfxUnlock, play } from './sfx.js';
import { fx } from './fx.js';
import { RACE_MS } from './timing.js';
import { isNye, NyePhone } from './nye.jsx';

/* ---------- Rahmen ---------- */
function Frame({ y, head, dock, children, cls }) {
  return <div class={'app ' + (cls || '')} style={worldVars(decOf(y))}>
    <Backdrop y={y} par="xMinYMin slice" top="24%" />
    <header class="hd">{head}</header>
    <main class="mn">{children}</main>
    {dock && <footer class="dock">{dock}</footer>}
    <Toast /><NyePhone />
  </div>;
}
/* In der Lobby wechseln alle Handys und der Fernseher im selben Moment die Welt */
export function useLobbyYear(ms = 10000) {
  const pick = () => { const k = Math.floor((store ? store.serverNow() : Date.now()) / ms); return DECADES[k % 6] + [4, 5, 6, 3, 4, 3][k % 6]; };
  const [y, setY] = useState(pick);
  useEffect(() => { if (calm()) return; let t; const tick = () => { setY(pick()); const n = store ? store.serverNow() : Date.now(); t = setTimeout(tick, ms - n % ms + 30); }; tick(); return () => clearTimeout(t); }, [calm()]);
  return y;
}
const Btn = ({ kind = 'pop', ...p }) => <button type="button" {...p} class={'btn ' + kind + (p.class ? ' ' + p.class : '')} />;
/* Zweimal tippen statt Rückfrage-Fenster */
function Sure({ children, ask, onYes, kind = 'plain' }) {
  const [arm, setArm] = useState(false), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  return <Btn kind={arm ? 'warn' : kind} onClick={() => { if (arm) { setArm(false); onYes(); } else { setArm(true); t.current = setTimeout(() => setArm(false), 4000); } }}>{arm ? ask : children}</Btn>;
}

/* ---------- Start ---------- */
const Rules = () => <ol class="rules">
  <li><b>Hören und raten.</b> Ein Song läuft, keiner sieht, welcher. Schreib Titel und Interpret auf: je 0,5 Punkte.</li>
  <li><b>Sortieren.</b> Sind alle vier Songs des Jahres aufgedeckt, bringst du sie in die Reihenfolge ihrer Spotify-Streams, den größten Hit zuerst: 1 Punkt pro richtigem Platz.</li>
  <li><b>Bonus.</b> Stimmen alle vier Plätze, gibt es Extrapunkte.</li>
</ol>;
function Home() {
  const y = useLobbyYear(6000);
  return <Frame y={y} cls="home" head={<Logo />}>
    <div class="hero">
      <Device year={y} on key={y} cls="pop-in" />
      <div class="hero-t">
        <h1>Vier Songs, ein Jahr. Welcher ist der größte Hit?</h1>
        <div class="stack">
          <Btn onClick={() => go('create')}>Spiel erstellen</Btn>
          <Btn kind="paper" onClick={() => go('join')}>Mitspielen</Btn>
          <Btn kind="plain" onClick={() => go('tvjoin')}>Auf dem Fernseher zeigen</Btn>
        </div>
      </div>
    </div>
    <section class="card"><h2>So geht’s</h2><Rules /></section>
    {isNye() && <p class="foot">Silvester-Ausgabe: Auf dem Fernseher läuft der Countdown bis Mitternacht mit.</p>}
    {osCalm() && <p class="foot">{calm() ? 'Auf diesem Gerät sind Animationen ausgeschaltet. ' : 'Animationen laufen, obwohl sie auf diesem Gerät ausgeschaltet sind. '}<button type="button" class="lnk" onClick={toggleMotion}>{calm() ? 'Hier einschalten' : 'Ausschalten'}</button></p>}
    {LOCAL && <p class="foot">Testmodus: Das Spiel läuft nur in Tabs dieses Browsers.</p>}
  </Frame>;
}
const toggleMotion = () => { setMotion(calm()); change(); };
const go = v => { G.view = v; change(); scrollTo(0, 0); };
const Back = () => <button type="button" class="goback" onClick={() => { params.delete('r'); go('home'); }}>Zurück</button>;

function EmojiPick({ value, onPick }) {
  return <div class="emo" role="radiogroup" aria-label="Deine Figur">{EMOJI.map(e => <button type="button" role="radio" aria-checked={e === value} aria-label={'Figur ' + e} onClick={() => onPick(e)}>{e}</button>)}</div>;
}
const myEmoji = () => { let e = ls.get('hd-av'); if (!EMOJI.includes(e)) { e = shuffle(EMOJI.slice())[0]; ls.set('hd-av', e); } return e; };

function Join({ code }) {
  const [c, setC] = useState(code || ''), [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const y = 1985;
  const send = async e => {
    e.preventDefault(); const cc = g.cleanCode(c), nm = n.trim().slice(0, 16);
    if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!nm) return setErr('Wie heißt du? Trag deinen Namen ein.');
    setBusy(true); setErr(''); ls.set('hd-name', nm); ls.set('hd-av', av); if (document.activeElement) document.activeElement.blur();
    try { await g.joinRoom(cc, nm, av); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return <Frame y={y} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>{code ? 'Spiel mit' : 'Mitspielen'}</h1>
      {code ? <p class="lead">Raum <b class="codeb">{code}</b></p> : <label class="line"><span>Code</span><input class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck={false} placeholder="KXTV" enterkeyhint="next" /></label>}
      <label class="line"><span>Name</span><input value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" autocorrect="off" spellcheck={false} placeholder="Dein Name" enterkeyhint="go" /></label>
      <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} />
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Beitreten'}</button>
    </form>
  </Frame>;
}
function Create() {
  const [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [plays, setPlays] = useState(true), [rounds, setRounds] = useState(10), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = async e => {
    e.preventDefault(); const nm = n.trim().slice(0, 16); if (plays && !nm) return setErr('Trag deinen Namen ein oder schalte „Ich spiele mit“ aus.');
    setBusy(true); setErr(''); if (nm) ls.set('hd-name', nm); ls.set('hd-av', av);
    try { await g.createRoom({ name: plays ? nm : '', av, rounds }); if (mu.hasSp && ls.get('hd-src') === 'sp' && mu.spConnected()) g.setMeta({ src: 'sp' }); } catch (x) { setErr('Das Spiel konnte nicht angelegt werden: ' + x.message); setBusy(false); }
  };
  return <Frame y={1974} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>Neues Spiel</h1>
      <p class="lead">Du bist Admin: Dieses Gerät startet die Songs und deckt sie auf.</p>
      <label class="switch"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /><i /><span>Ich spiele mit</span></label>
      {plays && <><label class="line"><span>Name</span><input value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" autocorrect="off" spellcheck={false} placeholder="Dein Name" enterkeyhint="go" /></label>
        <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} /></>}
      <p class="lbl">Runden</p><Rounds value={rounds} onPick={setRounds} />
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Lobby öffnen'}</button>
    </form>
  </Frame>;
}
const Rounds = ({ value, onPick }) => <><Seg label="Runden" value={value} onPick={onPick} options={[10, 20, 30, 40, 50].map(n => [n, n])} /><p class="hint">{value} Runden dauern ungefähr {value * 4 >= 60 ? (value * 4 / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Stunden' : value * 4 + ' Minuten'}. Zur Siegerehrung kannst du jederzeit früher springen.</p></>;
function TvJoin() {
  const [c, setC] = useState(''), [err, setErr] = useState('');
  const send = async e => { e.preventDefault(); const cc = g.cleanCode(c); if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!(await store.exists(cc))) return setErr('Diesen Raum gibt es nicht. Der Code steht auf dem Handy des Admins.'); g.enterTv(cc); };
  return <Frame y={2014} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}><h1>Fernseher</h1><p class="lead">Dieses Gerät zeigt das Spiel groß für alle und spielt nicht mit.</p>
      <label class="line"><span>Code</span><input class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck={false} placeholder="KXTV" /></label>
      {err && <p class="err" role="alert">{err}</p>}<button class="btn pop">Anzeigen</button></form>
  </Frame>;
}

/* ---------- Kopfzeile und Menü im Spiel ---------- */
function Head({ sheet, setSheet }) {
  const p = g.me(), m = g.meta();
  return <>
    {p ? <span class="who"><Token p={p} /><span><b>{p.name}</b>{m.status !== 'lobby' && <small>{punkte(p.score)}</small>}</span></span> : <span class="who"><Logo /></span>}
    <span class="hr">{!G.link && <span class="off">offline</span>}<button type="button" class="menu" aria-label="Menü" onClick={() => setSheet('menu')}><Icon n="more" /></button></span>
    {sheet === 'menu' && <Menu close={() => setSheet('')} to={setSheet} />}
    {sheet === 'music' && <Sheet title="Musik" onClose={() => setSheet('')}><Music /></Sheet>}
    {sheet === 'people' && <Sheet title="Mitspieler" onClose={() => setSheet('')}><People /></Sheet>}
    {sheet === 'rules' && <Sheet title="So geht’s" onClose={() => setSheet('')}><Rules /></Sheet>}
    {sheet === 'invite' && <Sheet title="Noch jemand?" onClose={() => setSheet('')}><Invite /></Sheet>}
    {sheet === 'tv' && <Sheet title="Fernseher" onClose={() => setSheet('')}><Tv /></Sheet>}
    {String(sheet).startsWith('check') && <Sheet title="Tipps prüfen" onClose={() => setSheet('')}><Check i={+sheet.slice(5)} /></Sheet>}
  </>;
}
function Menu({ close, to }) {
  const m = g.meta(), mid = m.status === 'question' || m.status === 'reveal';
  return <Sheet title={'Raum ' + G.code} onClose={close}><div class="stack">
    <Btn kind="paper" onClick={() => to('invite')}>Jemanden dazuholen</Btn>
    {G.isHost && <><Btn kind="paper" onClick={() => to('people')}>Mitspieler verwalten</Btn><Btn kind="paper" onClick={() => to('music')}>Musik einstellen</Btn><Btn kind="paper" onClick={() => to('tv')}>Fernseher verbinden</Btn></>}
    <Btn kind="paper" onClick={() => to('rules')}>So geht’s</Btn>
    {osCalm() && <Btn kind="paper" onClick={() => { toggleMotion(); close(); }}>{calm() ? 'Animationen einschalten' : 'Animationen ausschalten'}</Btn>}
    {G.isHost && mid && <Sure kind="paper" ask="Wirklich jetzt schon zur Siegerehrung?" onYes={() => { close(); mu.stopHere(true); mu.spStop(); g.finishNow(); }}>Früher Schluss: zur Siegerehrung</Sure>}
    {G.isHost ? <Sure ask="Wirklich für alle beenden?" onYes={() => { mu.stopHere(); mu.spStop(); g.endGame(); }}>Spiel für alle beenden</Sure> : <Sure ask="Wirklich verlassen?" onYes={g.leaveGame}>Spiel verlassen</Sure>}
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
function Tv() {
  const n = g.tvOn();
  return <div class="tvh">{n ? <p class="okl"><Icon n="check" /> Ein Fernseher ist verbunden.</p> : <p>Öffne auf dem Fernseher, Laptop oder iPad diese Adresse:</p>}
    <p class="addr">{location.host + PATH}</p>
    <p>Dort „Auf dem Fernseher zeigen“ wählen und <b>{G.code}</b> eingeben. Ein iPad oder MacBook bringst du per AirPlay (Bildschirm synchronisieren) auf einen Apple TV.</p>
    <Btn kind="ink" onClick={async () => { try { await navigator.clipboard.writeText(g.tvUrl()); toast('Fernseher-Link kopiert.'); } catch (e) { toast(g.tvUrl(), 8000); } }}>Fernseher-Link kopieren</Btn></div>;
}

/* ---------- Musik einstellen ---------- */
export function Music() {
  const src = g.meta().src === 'sp' ? 'sp' : 'dz', out = g.meta().out === 'tv' ? 'tv' : 'host';
  return <div class="music">
    {mu.hasSp && <Seg label="Quelle" value={src} onPick={mu.setSource} options={[['dz', 'Hörproben'], ['sp', 'Spotify']]} />}
    {src === 'dz' ? <>
      <p>Pro Song laufen 30 Sekunden von Deezer, verdeckt und ohne Anmeldung.</p>
      <p class="lbl">Der Ton kommt aus</p>
      <Seg label="Ausgabe" value={out} onPick={v => { mu.stopHere(); g.setMeta({ out: v }); }} options={[['host', 'Diesem Gerät'], ['tv', 'Dem Fernseher']]} />
      {out === 'host' ? <><div class="row"><Btn kind="ink" onClick={mu.testSound}>Ton testen</Btn>{mu.canAirPlay() && <Btn kind="ink" onClick={mu.airPlay}><Icon n="air" /> AirPlay</Btn>}</div>
        <p class="hint">HomePod, Apple TV oder Bluetooth-Box? Verbinde sie über AirPlay oder das Kontrollzentrum, wie sonst auch beim Musikhören.</p></>
        : !g.tvOn() ? <p class="note">Noch ist kein Fernseher verbunden. Bis dahin kommt der Ton aus diesem Gerät.</p>
        : g.tvSound() ? <p class="okl"><Icon n="check" /> Der Fernseher spielt den Ton ab.</p>
        : <p class="note">Klick einmal auf den Fernseher (Maus oder Fernbedienung), dann gibt er den Ton frei.</p>}
    </> : <Spotify />}
    {src === 'dz' && <label class="switch"><input type="checkbox" checked={sfx.on} onChange={e => { sfxSet(e.target.checked); sfxUnlock(); change(); }} /><i /><span>Effekte auf diesem Gerät, wenn kein Fernseher da ist</span></label>}
  </div>;
}
function Spotify() {
  useEffect(() => { mu.spLoad(); }, []);
  if (!mu.spConnected()) return <><p>Ganze Songs auf dem Spotify-Gerät deiner Wahl. Klappt nur mit Konten, die für Hit-Duell eingetragen sind (höchstens fünf), und mit Premium.</p><Btn kind="ink" onClick={() => mu.spConnect()}>Mit Spotify verbinden</Btn></>;
  if (sp.blocked) return <div class="note"><p><b>Dieses Spotify-Konto ist nicht freigeschaltet.</b> Anmelden hat geklappt, aber Spotify lässt für private Spiele nur eingetragene Konten zu. Mit den Hörproben geht es sofort weiter.</p><div class="row"><Btn onClick={() => mu.setSource('dz')}>Hörproben nehmen</Btn><Btn kind="ink" onClick={() => mu.spConnect(true)}>Anderes Konto</Btn></div></div>;
  const miss = sp.dev && sp.dev !== 'active' && !sp.devices.some(d => d.id === sp.dev);
  return <>
    <label class="line sel"><span>Gerät</span><select value={sp.dev || 'active'} onChange={e => { sp.dev = e.target.value; mu.spSaveDev(); change(); }}>
      <option value="active">Wo Spotify gerade läuft</option>
      {miss && <option value={sp.dev}>{(ls.get('hd-sp-devname') || 'Gewähltes Gerät') + ' (nicht erreichbar)'}</option>}
      {sp.devices.map(d => <option value={d.id}>{d.name + (d.is_active ? ' (spielt gerade)' : '')}</option>)}
    </select></label>
    {sp.err && <p class="err">{sp.err}</p>}
    <p class="hint">{sp.loading ? 'Geräte werden gesucht …' : 'Handy oder Lautsprecher fehlt? Spotify öffnen, dort kurz etwas abspielen, hierher zurückwechseln.'}</p>
    <p class="hint">Jeder Song läuft weiter, bis der nächste startet. Wird es still, legt das iPhone Spotify nämlich nach wenigen Sekunden schlafen.</p>
    <p class="lbl">Einstieg in den Song</p>
    <Seg label="Einstieg" value={sp.off} onPick={v => { sp.off = v; ls.set('hd-sp-off', v); change(); }} options={[[0, 'Anfang'], [30, '0:30'], [45, '0:45'], [60, '1:00']]} />
    <div class="row"><Btn kind="ink" onClick={() => mu.spDevices().then(d => toast(d.length ? d.length + (d.length === 1 ? ' Gerät gefunden.' : ' Geräte gefunden.') : 'Kein Gerät gefunden.'))}>Geräte neu suchen</Btn><Btn kind="plain" onClick={mu.spOut}>Spotify trennen</Btn></div>
  </>;
}

/* ---------- Lobby ---------- */
const Crowd = ({ list }) => <div class="crowd">{list.map(([id, p]) => <span class={'cw' + (p.on === false ? ' dim' : '')} key={id}><Token p={p} cls="pop-in" /><small>{id === pid ? 'Du' : p.name}</small></span>)}</div>;
function Lobby() {
  const y = useLobbyYear(), ps = g.players(), m = g.meta(), [sheet, setSheet] = useState('');
  useEffect(() => { if (G.isHost) mu.spLoad(); }, []);
  const n = ps.length, first = useRef(true), cnt = useRef(n);
  useEffect(() => { if (!first.current && n > cnt.current && G.isHost && !g.tvOn()) play.join(n); first.current = false; cnt.current = n; }, [n]);
  if (!G.isHost) return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />}>
    <div class="in"><Token p={g.me()} cls="xl pop-in" /><h1>Du bist dabei, {g.me().name}.</h1><p>Der Admin startet gleich.</p></div>
    <Crowd list={ps} />
    <section class="card"><h2>So geht’s</h2><Rules /></section>
  </Frame>;
  return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />} dock={<div class="dk"><p class="dks">{n === 0 ? 'Noch ist niemand da.' : n === 1 ? '1 Person ist dabei.' : `${n} Leute sind dabei.`}</p><Btn disabled={!n} onClick={() => { sfxUnlock(); mu.unlockHere(); g.startGame(); }}>Spiel starten</Btn></div>}>
    <section class="card"><Invite /></section>
    {n > 0 && <Crowd list={ps} />}
    <section class="card"><h2>Musik</h2><Music /></section>
    <section class="card"><h2>Runden</h2><Rounds value={m.rounds} onPick={v => g.setMeta({ rounds: v })} /><p class="lbl">Bonus, wenn alle vier Plätze stimmen</p><Seg label="Bonus" value={m.bonus ?? 2} onPick={v => g.setMeta({ bonus: v })} options={[0, 1, 2, 3, 4].map(k => [k, k ? '+' + k : 'keiner'])} /></section>
    <section class="card"><h2>Fernseher</h2><Tv /></section>
  </Frame>;
}

/* ---------- Runde ---------- */
let flush = null;
function Guess({ i }) {
  const r = g.R(), old = g.guessesFor(i)[pid] || {}, [t, setT] = useState(old.t || ''), [a, setA] = useState(old.a || ''), [st, setSt] = useState(old.t || old.a ? 'ok' : '');
  const v = useRef(), tm = useRef(null), second = useRef(); v.current = { t, a };
  const push = () => { clearTimeout(tm.current); tm.current = null; setSt('…'); return g.saveGuess(r, i, v.current.t, v.current.a).then(() => setSt('ok'), () => setSt('err')); };
  const later = () => { clearTimeout(tm.current); tm.current = setTimeout(push, 350); };
  useEffect(() => { flush = () => tm.current ? push() : Promise.resolve(); return () => { flush = null; if (tm.current) push(); }; }, []);
  const call = g.songSt(i).fl; useEffect(() => { if (call && tm.current) push(); }, [call]);
  const inp = { maxLength: 80, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: false };
  return <section class="label guess">
    <h2>Song {i + 1} läuft. Wer singt was?</h2>
    <label class="line"><span>Titel</span><input {...inp} data-g={i + '|t'} enterkeyhint="next" value={t} onInput={e => { setT(e.target.value); v.current.t = e.target.value; later(); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); second.current.focus(); } }} /></label>
    <label class="line"><span>Interpret</span><input {...inp} ref={second} data-g={i + '|a'} enterkeyhint="done" value={a} onInput={e => { setA(e.target.value); v.current.a = e.target.value; later(); }} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }} /></label>
    <p class="hint">{st === 'ok' && (t || a) ? 'Gespeichert. Bis zum Aufdecken kannst du ändern.' : st === '…' ? 'Speichert …' : st === 'err' ? 'Nicht gespeichert. Prüf deine Verbindung.' : 'Je 0,5 Punkte. Tippfehler sind okay.'}</p>
  </section>;
}
const Mark = ({ ok, children }) => <span class={'mk ' + (ok ? 'yes' : 'no')}><Icon n={ok ? 'check' : 'cross'} />{children}</span>;
function Shown({ i, setSheet }) {
  const s = BYID[g.Q().s[i]], x = g.songSt(i), r = g.gresFor(i)[pid], mine = g.guessesFor(i)[pid] || {}, all = Object.values(g.gresFor(i));
  return <section class="label shown">
    <Sleeve n={i + 1} st="r" cv={x.cv} />
    <div><Fit max={27} min={18} wide={104} lines={2}>{shortTitle(s.t)}</Fit><p class="art">{s.a}</p></div>
    {g.me() && r && <p class="marks"><Mark ok={r.t}>Titel{!r.t && mine.t ? `: „${mine.t}“` : ''}</Mark><Mark ok={r.a}>Interpret{!r.a && mine.a ? `: „${mine.a}“` : ''}</Mark></p>}
    <p class="lks"><span>Ganz anhören:</span><a href={mu.appleLink(s)} target="_blank" rel="noopener">Apple Music</a><a href={mu.spotifyLink(s)} target="_blank" rel="noopener">Spotify</a></p>
    {G.isHost && all.length > 0 && <button type="button" class="lnk" onClick={() => setSheet('check' + i)}>Tipps prüfen: {all.filter(z => z && z.t).length}-mal Titel, {all.filter(z => z && z.a).length}-mal Interpret richtig</button>}
  </section>;
}
function Check({ i }) {
  const s = BYID[g.Q().s[i]], gs = g.guessesFor(i), rs = g.gresFor(i);
  return <><p><b>{shortTitle(s.t)}</b>, {s.a}</p><p class="hint">Die App hat falsch gewertet? Tippe auf Titel oder Interpret, um es zu ändern.</p>
    <ul class="people chk">{g.players().map(([id, p]) => { const x = gs[id] || {}, r = rs[id] || {}; return <li key={id}><Token p={p} /><span><b>{p.name}</b><small>{x.t || x.a ? `${x.t || '–'} / ${x.a || '–'}` : 'nichts getippt'}</small></span><button type="button" class={'tg' + (r.t ? ' on' : '')} aria-pressed={!!r.t} onClick={() => g.toggleRes(i, id, 't')}>Titel</button><button type="button" class={'tg' + (r.a ? ' on' : '')} aria-pressed={!!r.a} onClick={() => g.toggleRes(i, id, 'a')}>Interpret</button></li>; })}</ul></>;
}
function Sort() {
  const q = g.Q(), mr = g.rankOfPlayer(pid), done = mr.length === N_SONGS, miss = g.players().filter(([id]) => !g.rankDone(id) && id !== pid).map(([, p]) => p.name);
  return <section class="sort">
    <h2>{done ? 'Steht.' : mr.length ? `Und Platz ${mr.length + 1}?` : 'Welcher läuft heute am meisten?'}</h2>
    <p>{done ? (miss.length ? `Es fehlen noch ${miss.length > 3 ? miss.length + ' Leute' : liste(miss)}.` : 'Alle sind fertig, gleich wird aufgelöst.') : 'Tippe die Songs an, den größten Hit zuerst.'}</p>
    <div class="picks">{q.s.map((id, i) => { const k = mr.indexOf(i), s = BYID[id]; return <button type="button" key={id} data-rank={i} class={'pick' + (k >= 0 ? ' on' : '')} aria-pressed={k >= 0} aria-label={`${s.t}, ${s.a}${k >= 0 ? ', Platz ' + (k + 1) : ''}`} onClick={() => { g.tapRank(i); if (navigator.vibrate) navigator.vibrate(12); }}><Sleeve n={i + 1} st="r" cv={g.songSt(i).cv} /><span><Fit max={21} min={16} wide={100} slim={66} lines={2} tag="strong">{shortTitle(s.t)}</Fit><small>{s.a}</small></span><i class="slot">{k >= 0 && <b class="bdg" key={'b' + k}>{k + 1}</b>}</i></button>; })}</div>
    {mr.length > 0 && <button type="button" class="lnk ctr" onClick={g.clearRank}>Neu sortieren</button>}
  </section>;
}
function YearHead({ y, on, small }) {
  const m = g.meta();
  return <div class={'yh' + (small ? ' sm' : '')}><div><Year y={y} /><p>Runde {m.round + 1} von {m.rounds}</p></div><Device year={y} on={on} key={y} cls="drop-in" /></div>;
}
function Round() {
  const q = g.Q(), cur = g.currentSong(), all = g.allRevealed(), plays = !!g.me(), key = G.code + g.R(), [sel, setSel] = useState(null), [sheet, setSheet] = useState('');
  useEffect(() => { setSel(null); }, [key, cur, all]);
  useEffect(() => { if (G.isHost) { mu.prepareRound(); const t = setInterval(() => mu.prepareRound(), 60000); return () => clearInterval(t); } }, [key]);
  const running = cur >= 0 && !all && (G.isHost && !mu.onTv() ? M.st === 'playing' : !g.meta().stop);
  const show = sel !== null ? sel : cur;
  return <Frame y={q.y} head={<Head sheet={sheet} setSheet={setSheet} />} dock={G.isHost && <Dock setSheet={setSheet} />}>
    <YearHead y={q.y} on={running} small={all && plays} />
    {!(all && plays) && <div class="strip">{q.s.map((id, i) => { const x = g.songSt(i), st = x.rv ? 'r' : x.p ? 'p' : 'h'; return <button type="button" key={id} class={show === i ? 'sel' : ''} disabled={st === 'h'} aria-label={`Song ${i + 1}`} onClick={() => setSel(i)}><Sleeve n={i + 1} st={st} cv={x.cv} /></button>; })}</div>}
    {all && plays ? <Sort /> : show < 0 ? <section class="label idle"><h2>{G.isHost ? 'Alle bereit?' : 'Ohren auf.'}</h2><p>{G.isHost ? 'Starte unten den ersten Song. Er läuft verdeckt, auch du siehst den Titel erst beim Aufdecken.' : 'Der erste Song startet gleich. Dann schreibst du hier Titel und Interpret auf.'}</p></section>
      : g.songSt(show).rv ? <Shown i={show} key={key + show} setSheet={setSheet} />
      : plays ? <Guess i={show} key={key + '-' + show} /> : <section class="label idle"><h2>Song {show + 1} läuft.</h2><p>Deck ihn auf, wenn alle geraten haben.</p></section>}
    {all && G.isHost && <div class="again">{q.s.map((id, i) => <button type="button" class="lnk" onClick={() => setSheet('check' + i)}>Tipps zu Song {i + 1}</button>)}</div>}
  </Frame>;
}

/* ---------- Steuerleiste des Admins ---------- */
function Bar({ i }) {
  const ref = useRef();
  useEffect(() => { let t; const f = () => { let u = mu.progress(i); if (u === null) { const l = g.songSt(i).last; u = l && !g.meta().stop && !mu.isSp() ? Math.min(1, (store.serverNow() - l) / 30000) : 0; } if (ref.current) ref.current.style.transform = `scaleX(${u})`; t = setTimeout(f, 200); }; f(); return () => clearTimeout(t); }, [i]);
  return <i class="bar"><i ref={ref} /></i>;
}
function Dock({ setSheet }) {
  const m = g.meta(), cur = g.currentSong(), nx = g.nextSong(), ps = g.players(), [busy, setBusy] = useState(false);
  const act = f => async () => { sfxUnlock(); setBusy(true); try { await f(); } finally { setBusy(false); } };
  if (m.status === 'reveal') { const last = m.round + 1 >= m.rounds; return <div class="dk"><Btn disabled={busy} onClick={act(g.nextRound)}>{last ? 'Zur Siegerehrung' : 'Nächstes Jahr'}</Btn></div>; }
  if (mu.isSp() && M.st === 'asleep' && M.r === g.R()) return <Wake i={M.i} />;
  const spWait = mu.isSp() && M.st === 'loading' && M.r === g.R();
  if (g.allRevealed()) {
    const miss = ps.filter(([id]) => !g.rankDone(id)), pl = M.st === 'playing' && M.i === cur;
    return <div class="dk"><div class="miss">{miss.length ? <><span class="toks">{miss.slice(0, 7).map(([id, p]) => <Token p={p} key={id} cls={p.on === false ? 'dim' : ''} />)}</span><span>{miss.length === 1 ? `${miss[0][1].name} sortiert noch.` : `${miss.length} von ${ps.length} sortieren noch.`}</span></> : <span>Alle fertig, gleich wird aufgelöst.</span>}</div>
      <div class="dkr"><Btn kind="glass" onClick={() => pl ? mu.hostPause() : mu.hostResume(cur)}><Icon n={pl ? 'pause' : 'play'} />{pl ? 'Pause' : 'Nochmal hören'}</Btn>{miss.length > 0 && <Btn kind="glass" onClick={() => setSheet('people')}>Wer fehlt?</Btn>}</div></div>;
  }
  const hidden = cur >= 0 && !g.songSt(cur).rv, others = ps.filter(([id]) => id !== pid), n = others.filter(([id]) => g.hasGuess(cur, id)).length;
  const here = M.i === cur && M.r === g.R(), tv = mu.onTv() && g.tvOn(), stopped = tv ? !!m.stop : here ? M.st !== 'playing' && M.st !== 'loading' : true;
  const tvSt = tv && Object.values(G.room.tv || {}).find(t => t && t.i === cur && t.st);
  const line = spWait ? `Song ${M.i + 1} startet …` : here && M.st === 'loading' ? 'Song lädt …' : (here && M.err) || (tvSt && tvSt.st === 'error' ? 'Der Fernseher kann die Hörprobe nicht laden.' : '') ||
    (hidden ? (others.length ? `${n} von ${others.length} ${others.length === 1 ? 'Mitspieler hat' : 'Mitspielern haben'} getippt.` : 'Der Song läuft verdeckt.') : cur < 0 ? (mu.isSp() ? (M.st === 'playing' ? 'Der letzte Song läuft bis zum nächsten weiter.' : 'Musik über Spotify') : tv ? 'Der Ton kommt aus dem Fernseher.' : 'Der Ton kommt aus diesem Gerät.') : 'Weiter, wenn alle soweit sind.');
  return <div class="dk">{cur >= 0 && <Bar i={cur} key={g.R() + '-' + cur} />}
    <p class={'dks' + ((here && M.err) ? ' bad' : '')}>{line}{cur < 0 && <button type="button" class="lnk" onClick={() => setSheet('music')}>Musik einstellen</button>}</p>
    <div class="dkr">{cur >= 0 && <button type="button" class="rnd" data-pp aria-label={stopped ? 'Abspielen' : 'Pause'} onClick={() => stopped ? mu.hostResume(cur) : mu.hostPause()}><Icon n={stopped ? (here && M.st === 'paused' ? 'play' : 'again') : 'pause'} /></button>}
      {hidden ? <Btn data-rv={cur} disabled={busy} onClick={act(async () => { if (flush) await flush(); await mu.hostReveal(cur); })}>Aufdecken</Btn>
        : <Btn data-hplay={nx} disabled={busy || spWait} onClick={() => { sfxUnlock(); mu.hostPlay(nx); }}><Icon n="play" /> Song {nx + 1} abspielen</Btn>}</div></div>;
}

/* Spotify ist auf dem iPhone eingeschlafen: hinspringen, Play tippen, zurück. Der Song startet dann von selbst. */
function Wake({ i }) {
  return <div class="dk wake"><p>Spotify schläft. Öffne es, tippe dort auf Play und komm zurück. Song {i + 1} startet dann von selbst.</p>
    <div class="dkr"><a class="btn pop" href="spotify:">Spotify öffnen</a><Btn kind="glass" onClick={() => mu.spRun(i, 3)}>Nochmal</Btn></div>
    <div class="wl">{M.took && <button type="button" class="lnk" onClick={() => mu.spTrust(i)}>Ich höre ihn schon</button>}<button type="button" class="lnk" onClick={() => mu.toSamples(i)}>Hörproben nehmen</button></div></div>;
}

/* ---------- Auflösung ---------- */
const seen = {};
function Board({ list }) {
  return <ol class="board">{g.places(list).map(({ id, p, place }) => { const l = g.lastOf(p), t = g.gained(p); return <li key={id} class={id === pid ? 'me' : ''}><b>{place}</b><Token p={p} /><span><strong>{id === pid ? 'Du' : p.name}</strong>{l && g.meta().status === 'reveal' && <small>{l.hits} richtig{l.bonus ? `, Bonus ${l.bonus}` : ''}{l.guess ? `, Raten ${fp(l.guess)}` : ''}</small>}</span><em>{g.meta().status === 'reveal' && t > 0 ? '+' + fp(t) : ''}</em><i>{fp(p.score)}</i></li>; })}</ol>;
}
function Result() {
  const q = g.Q(), r = g.R(), k = G.code + r + (g.meta().started || 0), [sheet, setSheet] = useState(''), [, force] = useState(0);
  /* Gewartet wird nur auf einen Fernseher, der beim Start der Auflösung schon da war. Kommt einer später dazu, bleibt das Ergebnis stehen. */
  if (!seen[k]) seen[k] = { t: G.first ? 1 : Date.now(), tv: g.tvOn() };
  const at0 = seen[k].t, tv = seen[k].tv && g.tvOn(), wait = tv && Date.now() - at0 < RACE_MS;
  /* Spotify läuft hier absichtlich weiter, sonst ist es beim nächsten Song nicht mehr erreichbar */
  useEffect(() => { if (G.isHost) mu.stopHere(true); }, [k]);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => force(x => x + 1), RACE_MS - (Date.now() - at0) + 50); return () => clearTimeout(t); }, [k, wait]);
  const p = g.me(), l = p && g.lastOf(p), ord = orderIdx(q), mr = g.rankOfPlayer(pid), max = BYID[q.s[ord[0]]].p, live = at0 > 1 && Date.now() - at0 < RACE_MS + 9000;
  useEffect(() => { if (!wait && live && l && l.hits === 4) fx.burst(.5, .45, 80); }, [wait]);
  /* Ohne Fernseher macht das Handy des Admins den Ton zur Auflösung */
  useEffect(() => { if (tv || !G.isHost || at0 === 1) return; const t = [0, 1, 2].map(n => setTimeout(() => play.lock(n), 150 + n * 900)).concat(setTimeout(() => play.fanfare(), 2850)); return () => t.forEach(clearTimeout); }, [k]);
  const head = <Head sheet={sheet} setSheet={setSheet} />;
  if (wait) return <Frame y={q.y} head={head} cls="ctrd"><div class="look"><Device year={q.y} on cls="pop-in" /><h1>Schaut auf den Fernseher.</h1><p>Dort läuft die Auflösung.</p></div></Frame>;
  return <Frame y={q.y} head={head} dock={G.isHost && <Dock setSheet={setSheet} />}>
    {l && <div class={'gain' + (live ? ' live' : '')}><strong>{g.gained(p) ? '+' + fp(g.gained(p)) : '0'}</strong><p>{l.hits === 4 ? 'Alle vier Plätze richtig.' : l.hits === 0 ? 'Kein Platz richtig.' : `${l.hits} von 4 Plätzen richtig.`}{l.guess ? ` Dazu ${punkte(l.guess)} fürs Raten.` : ''}</p></div>}
    <section class="label chart"><h2>{q.y} nach Streams</h2><ol class={live && !tv ? 'live' : ''}>{ord.map((i, pl) => { const s = BYID[q.s[i]], my = mr.indexOf(i); return <li key={i} style={{ '--d': (3 - pl) * .9 + 's' }}><b>{pl + 1}</b><Sleeve n={i + 1} st="r" cv={g.songSt(i).cv} /><span><strong>{shortTitle(s.t)}</strong><small>{s.a}</small><span class="sbr"><i class="sb"><i style={{ width: Math.max(4, s.p / max * 100) + '%' }} /></i><em>{fmt(s.p)}</em></span></span>{my >= 0 && <span class="you">{my === pl ? <Mark ok /> : <><Mark /><small>bei dir {my + 1}.</small></>}</span>}</li>; })}</ol></section>
    <section class="label"><h2>Punktestand</h2><Board /></section>
  </Frame>;
}

/* ---------- Siegerehrung ---------- */
function Final() {
  const y = useLobbyYear(8000), pls = g.places(), my = pls.find(x => x.id === pid), top = pls[0], win = pls.filter(x => x.place === 1).map(x => x.p.name), wonBy = `Gewonnen ${win.length > 1 ? 'haben' : 'hat'} ${liste(win)}.`, [sheet, setSheet] = useState(''), aw = g.awards(), plan = (G.room.plan || []).slice(0, g.R() + 1);
  useEffect(() => { mu.stopHere(true); if (G.isHost) mu.spStop(); if (G.first) return; const w = g.tvOn() ? 5200 : 300; const t = setTimeout(() => { if (my && my.place === 1) { fx.fireworks(9000, true); fx.sides(60); } else fx.burst(.5, .35, 70); }, w); return () => clearTimeout(t); }, []);
  const songs = []; plan.forEach((q, r) => q.s.forEach((id, i) => { const x = ((G.room.songs || {})[r] || {})[i]; if (x && x.rv) songs.push({ s: BYID[id], cv: x.cv }); }));
  return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />} dock={G.isHost && <div class="dk"><Btn onClick={() => { mu.unlockHere(); g.backToLobby(); }}>Neues Spiel in dieser Lobby</Btn></div>}>
    <section class="label fin">{my ? <><Token p={my.p} cls="xl pop-in" /><h1>{my.place === 1 ? 'Du hast gewonnen!' : `Platz ${my.place}`}</h1><p>{my.place === 1 ? punkte(my.p.score) + '. Glückwunsch!' : `${punkte(my.p.score)}. ${wonBy}`}</p></> : top && <><Token p={top.p} cls="xl pop-in" /><h1>{liste(win)} {win.length > 1 ? 'haben' : 'hat'} gewonnen!</h1><p>{punkte(top.p.score)}</p></>}</section>
    <section class="label"><h2>Endstand</h2><Board /></section>
    {aw.length > 0 && <section class="label"><h2>Auszeichnungen</h2><ul class="aw">{aw.map(a => <li key={a.k}><span class="toks">{a.who.map(w => <Token p={w.p} key={w.id} />)}</span><span><strong>{a.name}</strong><small>{liste(a.who.map(w => w.id === pid ? 'Du' : w.p.name))}: {a.txt}</small></span></li>)}</ul></section>}
    {songs.length > 0 && <section class="label"><h2>Die Songs des Abends</h2><p class="hint">Weiterhören in deiner App:</p><ul class="sgs">{songs.map(({ s, cv }) => <li key={s.id}><Sleeve n="" st="r" cv={cv} /><span><strong>{shortTitle(s.t)}</strong><small>{s.a}, {s.y}</small><span class="lks"><a href={mu.appleLink(s)} target="_blank" rel="noopener">Apple Music</a><a href={mu.spotifyLink(s)} target="_blank" rel="noopener">Spotify</a></span></span></li>)}</ul><p class="hint">Hörproben und Cover: <a href="https://www.deezer.com" target="_blank" rel="noopener">Deezer</a></p></section>}
  </Frame>;
}

/* ---------- Auswahl der Ansicht ---------- */
export function Phone() {
  useLayoutEffect(() => { mu.syncSound(); });
  if (G.fatal) return <Frame y={1974} head={<Logo />}><section class="card"><h1>Das klappt gerade nicht.</h1><p>{G.fatal}</p><Btn onClick={() => location.reload()}>Neu laden</Btn></section></Frame>;
  if (!G.ready || (G.code && !G.room)) return <Frame y={1974} head={<Logo />} cls="ctrd"><div class="look"><Device year="1974" on /><p>Lädt …</p></div></Frame>;
  if (!G.room) return G.view === 'create' ? <Create /> : G.view === 'join' ? <Join code={g.cleanCode(params.get('r'))} /> : G.view === 'tvjoin' ? <TvJoin /> : <Home />;
  if (!G.isHost && !g.me()) return <Join code={G.code} />;
  const st = g.meta().status;
  return st === 'lobby' ? <Lobby /> : st === 'question' ? <Round key="q" /> : st === 'reveal' ? <Result key={'r' + g.R()} /> : <Final />;
}
