/* Handy-Ansichten außerhalb der Runden: Start, Beitreten, Lobby, Menü, Siegerehrung */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ls, params, LOCAL, PATH, fp, punkte, liste, calm, osCalm, setMotion, shuffle } from './util.js';
import { store } from './store.js';
import { BYID, shortTitle, fullArtist } from './songs.js';
import { decOf, DECADES, SECRET } from './decades.js';
import { Device } from './devices.jsx';
import { Backdrop, EMOJI, Fit, Icon, Logo, Qr, Seg, Sheet, Sleeve, Toast, Token, useAfter, useGuard, usePast, worldVars } from './ui.jsx';
import * as g from './game.js';
import { G, pid, change, toast } from './game.js';
import * as mu from './music.js';
import { M } from './mstate.js';
import { sfx, sfxSet, sfxUnlock, play } from './sfx.js';
import { fx } from './fx.js';
import { ALL, GAMES, LENGTHS, LEVELS, MORE, finMs, minutes } from './rounds.js';
import { Round } from './play.jsx';
import { inst, install, isApp, isIos, isAndroid, isPhone, isWin, inOther, safariUrl } from './app.js';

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
  useEffect(() => { if (calm()) return; let t; const tick = () => { setY(pick()); const n = store ? store.serverNow() : Date.now(); t = setTimeout(tick, ms - n % ms + 30); }; tick(); return () => clearTimeout(t); }, [calm(), ms]);
  return y;
}
export const Btn = ({ kind = 'pop', ...p }) => <button type="button" {...p} class={'btn ' + kind + (p.class ? ' ' + p.class : '')} />;
/* Zweimal tippen statt Rückfrage-Fenster */
function useSure(onYes) {
  const [arm, setArm] = useState(false), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  return [arm, () => { if (arm) { setArm(false); onYes(); } else { setArm(true); t.current = setTimeout(() => setArm(false), 4000); } }];
}
function Sure({ children, ask, onYes, kind = 'plain' }) { const [arm, tap] = useSure(onYes); return <Btn kind={arm ? 'warn' : kind} onClick={tap}>{arm ? ask : children}</Btn>; }
/* Zeilen wie in einem Einstellungsmenü: links worum es geht, rechts der aktuelle Stand */
const Row = ({ label, value, onClick, now }) => <button type="button" class={'rowb' + (now ? ' one' : '')} onClick={onClick}><b>{label}</b>{!now && <><span>{value}</span><Icon n="go" /></>}</button>;
function SureRow({ label, ask, onYes }) { const [arm, tap] = useSure(onYes); return <button type="button" class={'rowb one' + (arm ? ' wn' : '')} onClick={tap}><b>{arm ? ask : label}</b></button>; }
/* Genau eins gilt: Ein Tipp wählt und schließt */
const Opts = ({ value, options, onPick, label }) => <div class="ops" role="radiogroup" aria-label={label}>{options.map(([v, t, sub]) => <button type="button" role="radio" aria-checked={v === value} key={v} class="op" onClick={() => onPick(v)}><span><strong>{t}</strong><small>{sub}</small></span>{v === value && <Icon n="check" />}</button>)}</div>;
const Chips = ({ options, value, onPick, label, multi }) => <div class="chips" role="group" aria-label={label}>{options.map(([v, t]) => { const on = multi ? value.includes(v) : v === value; return <button type="button" key={v} aria-pressed={on} onClick={() => onPick(v)}>{t}</button>; })}</div>;
export const decName = d => String(d).slice(2) + 'er';

/* ---------- Start ---------- */
const Rules = ({ all }) => <>
  <ol class="rules">
    <li><b>Hören.</b> Jede Runde bringt ein neues Jahr und ein Minispiel.</li>
    <li><b>Einloggen.</b> Jeder tippt seine Antwort auf dem eigenen Gerät. Alle sehen, wer noch fehlt.</li>
    <li><b>Punkten.</b> Dein Joker verdoppelt eine Runde, zur Halbzeit bekommst du einen neuen. Goldene Jahre zählen für alle doppelt.</li>
    <li><b>Finale.</b> Zum Schluss setzt jeder Punkte auf einen letzten Song.</li>
  </ol>
  {all && <><h3>Die Minispiele</h3><dl class="minis">{ALL.map(k => <div key={k}><dt>{GAMES[k].name}</dt><dd>{GAMES[k].rule}</dd></div>)}</dl><h3>Jeder zu Hause</h3><p>Ihr sitzt nicht im selben Raum? Stell in der Lobby den Ort um und ruft euch an. Die Musik läuft dann bei allen gleichzeitig auf dem eigenen Gerät.</p></>}
</>;
function Home() {
  const y = useLobbyYear(6000), [sheet, setSheet] = useState(''), [busy, setBusy] = useState(false), close = () => setSheet('');
  const [back, setBack] = useState('');
  useEffect(() => { const c = g.lastRoom(); if (!c || !store) return; store.get(c).then(v => { if (v && v.meta && v.meta.v === 5 && (v.meta.host === pid || (v.players && v.players[pid]))) setBack(c); else g.forget(); }, () => {}); }, []);
  /* Wer schon einmal gespielt hat, landet ohne Umweg in der Lobby. Name und Figur ändert man dort mit einem Tipp. */
  const create = async () => { const nm = ls.get('hd-name'); if (!nm) return go('create'); setBusy(true); try { await g.createRoom({ name: nm, av: myEmoji() }); scrollTo(0, 0); } catch (x) { toast('Das Spiel konnte nicht angelegt werden: ' + x.message, 5000); setBusy(false); } };
  return <Frame y={y} cls="home" head={<Logo />}>
    <div class="hero">
      <Device year={y} on key={y} cls="pop-in" />
      <div class="hero-t">
        <h1>Wer erkennt<br />den Hit zuerst?</h1>
        <div class="stack">
          {back && <Btn onClick={() => g.enter(back)}>Zurück in Raum {back}</Btn>}
          <Btn kind={back ? 'paper' : 'pop'} disabled={busy} onClick={create}>{busy ? 'Moment …' : 'Spiel erstellen'}</Btn>
          <Btn kind="paper" onClick={() => go('join')}>Mitspielen</Btn>
        </div>
        <nav class="links"><button type="button" onClick={() => setSheet('rules')}>So geht’s</button><button type="button" onClick={() => go('tvjoin')}>Fernseher</button>{!isApp() && !inst.done && <button type="button" onClick={() => setSheet('app')}>Als App</button>}</nav>
      </div>
    </div>
    {calm() && <p class="foot">Animationen sind auf diesem Gerät aus. <button type="button" class="lnk" onClick={toggleMotion}>Einschalten</button></p>}
    {LOCAL && <p class="foot">Testmodus: Das Spiel läuft nur in Tabs dieses Browsers.</p>}
    {sheet === 'app' && <Sheet title="Hit-Duell als App" onClose={close}><p>Mit eigenem Symbol und ohne Browserleiste, kostenlos. Mitspieler brauchen nur den Link oder den QR-Code.</p>{inst.ev ? <Btn onClick={async () => { await install(); close(); change(); }}>Jetzt installieren</Btn> : <AppHelp />}</Sheet>}
    {sheet === 'rules' && <Sheet title="So geht’s" onClose={close}><Rules all /><p class="hint">Ganze Songs über Spotify gibt es nur in der <a href="klassisch/">klassischen Version</a>.</p></Sheet>}
  </Frame>;
}
function AppHelp() {
  if (inOther) return <p>Du hast den Link in einer anderen App geöffnet. Öffne ihn zuerst in {isIos ? 'Safari' : 'Chrome'}, dann kannst du Hit-Duell installieren.</p>;
  if (isIos) return <><ol class="rules">
    <li>Tippe in Safari auf die <b>drei Punkte</b> neben der Adresse und dann auf <b>Teilen</b>. Auf älteren iPhones liegt Teilen <Icon n="share" /> direkt in der unteren Leiste.</li>
    <li>Scrolle nach unten und wähle <b>Zum Home-Bildschirm</b>.</li>
    <li>Lass „Als Web-App öffnen“ eingeschaltet und tippe auf <b>Hinzufügen</b>.</li>
  </ol></>;
  return <><ol class="rules">{isAndroid ? <>
    <li>Öffne in Chrome oben rechts das Menü mit den <b>drei Punkten</b>.</li>
    <li>Wähle <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>.</li></> : <>
    <li>In Chrome und Edge: Klick rechts in der Adressleiste auf das <b>Installieren-Symbol</b>.</li>
    <li>In Safari auf dem Mac: Ablage, <b>Zum Dock hinzufügen</b>.</li></>}
  </ol></>;
}
const toggleMotion = () => { setMotion(calm()); change(); };
const go = v => { G.view = v; change(); scrollTo(0, 0); };
const Back = () => <button type="button" class="goback" onClick={() => { params.delete('r'); go('home'); }}>Zurück</button>;

const EmojiPick = ({ value, onPick }) => <div class="emo" role="radiogroup" aria-label="Deine Figur">{EMOJI.map(e => <button type="button" role="radio" aria-checked={e === value} aria-label={'Figur ' + e} onClick={() => onPick(e)}>{e}</button>)}</div>;
const myEmoji = () => { let e = ls.get('hd-av'); if (!EMOJI.includes(e)) { e = shuffle(EMOJI.slice())[0]; ls.set('hd-av', e); } return e; };
const inputs = { autocomplete: 'off', autocorrect: 'off', spellcheck: false };

function Join({ code }) {
  const [c, setC] = useState(code || ''), [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [far, setFar] = useState(false);
  /* Schon vor dem Tipp nachsehen, ob jeder zu Hause spielt: Dann gibt „Beitreten“ gleich den Ton frei und spielt eine kurze Klangprobe */
  useEffect(() => { const cc = g.cleanCode(c); setFar(false); if (cc.length !== 4 || !store) return; let on = true; store.get(cc).then(v => { try { if (on) setFar(!!JSON.parse(v.meta.cfg).far); } catch (e) {} }, () => {}); return () => { on = false; }; }, [c]);
  const send = async e => {
    e.preventDefault(); const cc = g.cleanCode(c), nm = n.trim().slice(0, 16);
    if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!nm) return setErr('Wie heißt du? Trag deinen Namen ein.');
    setBusy(true); setErr(''); ls.set('hd-name', nm); ls.set('hd-av', av); if (document.activeElement) document.activeElement.blur();
    if (far) { sfxUnlock(); mu.testSound(); }
    try { await g.joinRoom(cc, nm, av); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return <Frame y={1985} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>{code ? 'Spiel mit' : 'Mitspielen'}</h1>
      {code ? <p class="lead">Raum <b class="codeb">{code}</b></p> : <label class="line"><span>Code</span><input {...inputs} class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocapitalize="characters" placeholder="KXTV" enterkeyhint="next" /></label>}
      <label class="line"><span>Name</span><input {...inputs} value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" placeholder="Dein Name" enterkeyhint="go" /></label>
      <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} />
      {far && <p class="hint">Ihr spielt im Call. Die Musik läuft bei dir, am besten mit Kopfhörern.</p>}
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Beitreten'}</button>
    </form>
  </Frame>;
}
function Create() {
  const [n, setN] = useState(ls.get('hd-name') || ''), [av, setAv] = useState(myEmoji), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = async e => {
    e.preventDefault(); const nm = n.trim().slice(0, 16); if (!nm) return setErr('Wie heißt du? Trag deinen Namen ein.');
    setBusy(true); setErr(''); ls.set('hd-name', nm); ls.set('hd-av', av);
    try { await g.createRoom({ name: nm, av }); } catch (x) { setErr('Das Spiel konnte nicht angelegt werden: ' + x.message); setBusy(false); }
  };
  return <Frame y={1974} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}>
      <h1>Neues Spiel</h1>
      <label class="line"><span>Name</span><input {...inputs} value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" placeholder="Dein Name" enterkeyhint="go" /></label>
      <p class="lbl">Deine Figur</p><EmojiPick value={av} onPick={setAv} />
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn pop" disabled={busy}>{busy ? 'Moment …' : 'Lobby öffnen'}</button>
      <p class="hint">Dieses Gerät steuert dann das Spiel und spielt die Musik.</p>
    </form>
  </Frame>;
}
function TvJoin() {
  const [c, setC] = useState(''), [err, setErr] = useState('');
  const send = async e => { e.preventDefault(); const cc = g.cleanCode(c); if (cc.length !== 4) return setErr('Der Code hat vier Buchstaben.'); if (!(await store.exists(cc))) return setErr('Diesen Raum gibt es nicht. Der Code steht auf dem Handy des Admins.'); g.enterTv(cc); };
  return <Frame y={2014} head={<><Logo /><Back /></>}>
    <form class="card form" onSubmit={send}><h1>Fernseher</h1><p class="lead">Dieses Gerät zeigt das Spiel groß für alle.</p>
      <label class="line"><span>Code</span><input {...inputs} class="code" value={c} onInput={e => setC(g.cleanCode(e.target.value))} maxLength="4" autocapitalize="characters" placeholder="KXTV" /></label>
      {err && <p class="err" role="alert">{err}</p>}<button class="btn pop">Anzeigen</button></form>
  </Frame>;
}

/* ---------- Kopfzeile, Menü und alles, was von unten hochfährt ---------- */
export function Head({ sheet, setSheet }) {
  const p = g.me(), m = g.meta(), s = g.S(), mid = m.status === 'play' && s.N, fin = mid && s.ph === 'show' && g.Q() && g.Q().g === 'finale', auf = usePast(fin ? finMs(g.env().n, g.tvOn()) : 0), vor = fin && !auf && g.sum()[pid], fac = mid && p && s.ph !== 'intro' && g.Q() && g.Q().g !== 'finale' ? g.factor(pid) : 1;
  return <>
    {p ? <button type="button" class="who" aria-label="Name und Figur ändern" onClick={() => setSheet('me')}><Token p={p} /><span><b>{p.name}</b>{m.status !== 'lobby' && <small>{punkte(vor ? vor.o : p.score)}</small>}</span></button> : <span class="who"><Logo /></span>}
    <span class="hr">{!G.link ? <span class="offl">offline</span> : mid && s.ph !== 'intro' ? <span class="rno">{fac > 1 && <u>×{fac}</u>}<span class={g.far() ? 'lg' : ''}>Runde </span>{s.n + 1}/{s.N}</span> : null}{g.far() && m.status !== 'lobby' && <Speaker />}<button type="button" class="menu" aria-label="Menü" onClick={() => setSheet('menu')}><Icon n="more" /></button></span>
    {sheet && PANEL[sheet] && <Panel k={sheet} to={setSheet} key={sheet} />}
  </>;
}
/* Musik nur auf diesem Gerät aus und an: für Leute, die zu zweit auf einem Sofa sitzen, oder wenn es an der Tür klingelt */
const flipMute = () => { const v = !G.mute; g.setMute(v); if (!v) { sfxUnlock(); mu.unlockAudio(); } toast(v ? 'Die Musik ist auf diesem Gerät aus.' : 'Die Musik ist wieder an.'); };
const Speaker = () => <button type="button" class={'menu spk' + (G.mute ? ' no' : '')} aria-label={G.mute ? 'Musik auf diesem Gerät einschalten' : 'Musik auf diesem Gerät ausschalten'} onClick={flipMute}><Icon n={G.mute ? 'mute' : 'spk'} /></button>;
const TEMPO = { 1: 'Gemütlich', 0: 'Zügig' }, ORT = { 0: 'Zusammen', 1: 'Jeder zu Hause' };
const dauer = m => ({ 30: 'eine halbe Stunde', 60: 'eine Stunde', 90: 'anderthalb Stunden' }[m] || m + ' Minuten');
function Menu({ to }) {
  const m = g.meta(), s = g.S(), mid = m.status === 'play', close = () => to('');
  return <div class="rows">
    {G.isHost && mid && <Row now label={s.pz ? 'Weiterspielen' : 'Spiel anhalten'} onClick={() => { g.pause(); close(); }} />}
    {G.isHost && mid && <Row label="Tempo" value={TEMPO[g.cfg().slow ? 1 : 0]} onClick={() => to('slow')} />}
    {m.status !== 'lobby' && <Row label="Leute dazuholen" onClick={() => to('invite')} />}
    {G.isHost && <Row label="Mitspieler" value={g.players().length || ''} onClick={() => to('people')} />}
    {g.far() ? (mid || !G.isHost) && <Row label="Ton und Bild" onClick={() => to('sound')} /> : G.isHost && mid && <Row label="Fernseher und Ton" value={g.tvOn() ? 'Verbunden' : ''} onClick={() => to('sound')} />}
    <Row label="So geht’s" onClick={() => to('rules')} />
    {osCalm() && <Row label="Animationen" value={calm() ? 'Aus' : 'An'} onClick={toggleMotion} />}
    {G.isHost && mid && s.n + 2 < s.N && <SureRow label="Finale vorziehen" ask="Wirklich nur noch das Finale?" onYes={() => { close(); g.finaleNext(); toast('Die nächste Runde ist das Finale.', 4000); }} />}
    {G.isHost ? mid ? <SureRow label="Spiel beenden" ask="Wirklich jetzt zur Siegerehrung?" onYes={() => { close(); g.finishNow(); }} /> : <SureRow label="Raum schließen" ask="Wirklich für alle schließen?" onYes={g.endGame} /> : <SureRow label="Spiel verlassen" ask="Wirklich verlassen?" onYes={g.leaveGame} />}
  </div>;
}
function People() {
  const ps = g.players(); if (!ps.length) return <p>Noch ist niemand da.</p>;
  return <ul class="people">{ps.map(([id, p]) => <li key={id}><Token p={p} /><span><b>{p.name}</b>{p.on === false && <small>gerade offline</small>}</span>{id === pid ? <small>du</small> : <Sure ask="Wirklich?" onYes={() => g.removePlayer(id)}>Entfernen</Sure>}</li>)}</ul>;
}
/* Name, Figur und Lieblingszeit, für den Admin auch: mitspielen oder nur leiten */
function Me({ close }) {
  const p = g.me() || {}, [n, setN] = useState(p.name || ls.get('hd-name') || ''), [av, setAv] = useState(p.av || myEmoji()), done = () => { const nm = n.trim().slice(0, 16); if (nm) g.saveMe({ name: nm, av }); close(); };
  return <form class="me" onSubmit={e => { e.preventDefault(); done(); }}>
    <label class="line"><span>Name</span><input {...inputs} value={n} onInput={e => setN(e.target.value)} maxLength="16" autocomplete="nickname" placeholder="Dein Name" enterkeyhint="done" /></label>
    <EmojiPick value={av} onPick={setAv} />
    <p class="lbl">Deine Musikzeit</p><FavPick />
    {G.isHost && g.meta().status === 'lobby' && <Row now label="Nur leiten, nicht mitspielen" onClick={() => { close(); g.joinIn(false); }} />}
    <button class="btn pop">Fertig</button>
  </form>;
}
function Invite() {
  const url = g.joinUrl();
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Link kopiert.'); } catch (e) { toast(url, 6000); } };
  const share = async () => { try { if (navigator.share) { await navigator.share({ title: 'Hit-Duell', text: 'Spiel mit bei Hit-Duell, Raum ' + G.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; } return copy(); };
  if (g.far()) return <div class="inv away"><Fit max={84} min={34} wide={112} slim={56} lines={1} cls="big-code">{G.code}</Fit><p>Schick den Link in euren Chat.</p><Btn kind="ink" onClick={isPhone ? share : copy}>{isPhone ? 'Link teilen' : 'Link kopieren'}</Btn></div>;
  return <div class="inv"><Qr text={url} /><div><Fit max={62} min={24} wide={112} slim={56} lines={1} cls="big-code">{G.code}</Fit><p class="hint">Mit der Handykamera scannen.</p><Btn kind="ink" onClick={share}>Link teilen</Btn></div></div>;
}
/* ---------- Jeder zu Hause: Ton und Bild auf dem eigenen Gerät ---------- */
/* Anrufe drücken fremde Töne leise: das iPhone und Android auf demselben Gerät, Windows am Computer */
function CallTip() {
  const [open, setOpen] = useState(false);
  return <p class="hint">Am besten mit Kopfhörern. {isPhone ? 'Führt den Call lieber auf einem zweiten Gerät: Auf demselben Handy wird die Musik dabei leise.' : !isWin ? '' : open ? 'Windows dreht andere Töne leiser, sobald du telefonierst. Das schaltest du in den Einstellungen aus: System, Sound, Weitere Soundeinstellungen, Kommunikation, „Nichts unternehmen“.' : <button type="button" class="lnk" onClick={() => setOpen(true)}>Musik im Call zu leise?</button>}</p>;
}
function useTon() { const [st, set] = useState(''); return [st, async () => { set('…'); sfxUnlock(); const ok = await mu.testSound(); set(ok ? 'ok' : 'err'); mu.redo(); change(); }]; }
function MyTon() {
  const [st, run] = useTon(), ok = M.free && st !== 'err';
  return <section class="card">{ok ? <><h2 class="okh"><Icon n="check" /> Dein Ton ist an.</h2><CallTip /><Btn kind="paper" class="soft" onClick={run}>Nochmal testen</Btn></>
    : <><h2>Die Musik läuft bei dir.</h2><p>Tipp einmal, damit dein Gerät sie abspielen darf.</p><Btn onClick={run}>Ton anschalten</Btn>{st === 'err' && <NoSound />}</>}</section>;
}
function FarSound() {
  const [st, run] = useTon();
  return <div class="music">
    <label class="switch"><input type="checkbox" checked={!G.mute} onChange={flipMute} /><i /><span>Musik auf diesem Gerät</span></label>
    <p class="hint">Ihr sitzt zu mehreren in einem Zimmer? Dann lasst sie nur auf einem Gerät an.</p>
    <label class="switch"><input type="checkbox" checked={sfx.on} onChange={e => { sfxSet(e.target.checked); sfxUnlock(); change(); }} /><i /><span>Spielgeräusche</span></label>
    <Btn kind="paper" onClick={run}>Ton testen</Btn>{st === 'ok' ? <p class="okl"><Icon n="check" /> Der Ton läuft. Nichts gehört? Dann ist es nur zu leise.</p> : st === 'err' ? <NoSound /> : null}
    <CallTip />
    <h3>Großes Bild</h3>
    {isPhone ? <p>Öffne auf deinem Fernseher oder Laptop <b class="addr">{location.host + PATH.replace(/\/$/, '')}</b>, tippe auf „Fernseher“ und gib <b class="codeb">{G.code}</b> ein.</p>
      : <><p>Zeigt das Spiel wie auf einem Fernseher, zum Beispiel auf einem zweiten Monitor.</p><Btn kind="paper" onClick={() => window.open(g.tvUrl(), '_blank')}>In neuem Fenster öffnen</Btn></>}
  </div>;
}
/* Fernseher und Ton gehören zusammen: erst das Bild, dann woher die Musik kommt */
export const Sound = () => g.far() ? <FarSound /> : <RoomSound />;
function RoomSound() {
  const on = g.tvOn(), out = g.meta().out === 'tv' ? 'tv' : 'host', tvOut = out === 'tv' && on, [test, setTest] = useState('');
  const run = async () => { setTest('…'); sfxUnlock(); const ok = await mu.testSound(); setTest(ok ? 'ok' : 'err'); mu.redo(); };
  const copy = async () => { try { await navigator.clipboard.writeText(g.tvUrl()); toast('Link kopiert.'); } catch (e) { toast(g.tvUrl(), 8000); } };
  return <div class="music">
    {on ? <p class="okl"><Icon n="check" /> Der Fernseher ist verbunden.</p> : <><p>Öffne auf dem Fernseher oder Laptop <b class="addr">{location.host + PATH.replace(/\/$/, '')}</b>, tippe auf „Fernseher“ und gib <b class="codeb">{G.code}</b> ein.</p><p class="hint">Vom iPad oder Mac kommt das Bild per AirPlay auf einen Apple TV.</p><Btn kind="paper" onClick={copy}>Link kopieren</Btn></>}
    <h3>Ton</h3>
    {on && <Seg label="Der Ton kommt vom" value={out} onPick={v => g.setMeta({ out: v })} options={[['tv', 'Fernseher'], ['host', 'Dieses Gerät']]} />}
    {tvOut ? g.tvSound() ? <p class="okl"><Icon n="check" /> Der Fernseher spielt die Musik.</p> : <p class="note">Klick einmal auf den Fernseher (Maus oder Fernbedienung), dann gibt er den Ton frei.</p>
      : <><p class="hint">Die Musik kommt aus diesem Gerät. Eine Box verbindest du wie sonst auch, über Bluetooth oder AirPlay.</p>
        <div class="row"><Btn kind="paper" onClick={run}>Ton testen</Btn>{mu.canAirPlay() && <Btn kind="paper" onClick={mu.airPlay}><Icon n="air" /> AirPlay</Btn>}</div>
        {test === 'ok' ? <p class="okl"><Icon n="check" /> Der Ton läuft. Nichts gehört? Dann ist es nur zu leise.</p> : test === 'err' ? <NoSound /> : null}
        <label class="switch"><input type="checkbox" checked={sfx.on} onChange={e => { sfxSet(e.target.checked); sfxUnlock(); change(); }} /><i /><span>Spielgeräusche</span></label></>}
  </div>;
}
/* ---------- Einstellungen: je eine Frage pro Blatt ---------- */
const span = dec => { const d = dec.slice().sort((a, b) => a - b), row = d.every((x, i) => !i || x === d[i - 1] + 10); return d.length === DECADES.length ? 'Alle Jahrzehnte' : d.length === 1 ? 'Nur ' + decName(d[0]) : row ? decName(d[0]) + ' bis ' + decName(d[d.length - 1]) : liste(d.map(decName)); };
const LVL = { 1: 'Große Hits, die fast jeder kennt. Antworten zum Antippen.', 2: 'Auch Songs, die nicht jeder parat hat. Antworten zum Antippen.', 3: 'Alle 1.248 Songs. Titel und Interpret schreibt ihr selbst.' };
const mins = (n = g.cfg().len) => minutes(n, g.cfg().slow, g.cfg().lvl);
const Where = ({ close }) => <Opts label="Ort" value={g.cfg().far ? 1 : 0} onPick={v => { g.setCfg({ far: v }); close(); }} options={[[0, ORT[0], 'Alle in einem Raum. Ein Gerät spielt die Musik.'], [1, ORT[1], 'Ihr sprecht im Call. Die Musik läuft bei allen gleichzeitig auf dem eigenen Gerät.']]} />;
const Len = ({ close }) => <Opts label="Länge" value={g.cfg().len} onPick={v => { g.setCfg({ len: v }); close(); }} options={LENGTHS.map(n => [n, n + ' Runden', 'Etwa ' + dauer(mins(n))])} />;
const Slow = ({ close }) => <Opts label="Tempo" value={g.cfg().slow ? 1 : 0} onPick={v => { g.setCfg({ slow: v }); close(); }} options={[[1, 'Gemütlich', 'Du tippst weiter, wenn alle so weit sind. Viel Zeit zum Hören, Raten und Mitsingen.'], [0, 'Zügig', 'Läuft von allein durch, mit kürzeren Zeiten.']]} />;
const Lvl = ({ close }) => <Opts label="Schwierigkeit" value={g.cfg().lvl} onPick={v => { g.setCfg({ lvl: v }); close(); }} options={[1, 2, 3].map(k => [k, LEVELS[k], LVL[k]])} />;
function Dec({ close }) {
  const c = g.cfg(), pick = d => { const s = c.dec.includes(d) ? c.dec.filter(x => x !== d) : [...c.dec, d].sort((a, b) => a - b); if (s.length) g.setCfg({ dec: s }); else toast('Ein Jahrzehnt muss dabei sein.'); };
  return <><Chips label="Jahrzehnte" multi value={c.dec} onPick={pick} options={DECADES.map(d => [d, decName(d)])} /><p class="hint">Wählt alles, was ihr kennt. Nie kommt zweimal hintereinander dasselbe Jahrzehnt.</p><Btn onClick={close}>Fertig</Btn></>;
}
function Games({ close }) {
  const c = g.cfg(), flip = k => { const off = c.off.includes(k) ? c.off.filter(x => x !== k) : [...c.off, k]; if (off.length < ALL.length) g.setCfg({ off }); else { toast('Ein Minispiel muss dabei sein.'); change(); } };
  return <><div class="rows">{ALL.map(k => <label class="switch gsw" key={k}><input type="checkbox" checked={!c.off.includes(k)} onChange={() => flip(k)} /><span><b>{GAMES[k].name}</b><small>{GAMES[k].rule}{GAMES[k].min ? ` Ab ${GAMES[k].min === 2 ? 'zwei' : 'drei'} Leuten.` : ''}</small></span><i /></label>)}</div><Btn onClick={close}>Fertig</Btn></>;
}
const PANEL = { menu: [() => 'Raum ' + G.code, Menu], me: ['Das bist du', Me], people: ['Mitspieler', People], rules: ['So geht’s', () => <Rules all />], invite: ['Leute dazuholen', Invite], sound: [() => g.far() ? 'Ton und Bild' : 'Fernseher und Ton', Sound], far: ['Wo spielt ihr?', Where], len: ['Wie lange?', Len], slow: ['Welches Tempo?', Slow], lvl: ['Wie schwer?', Lvl], dec: ['Aus welcher Zeit?', Dec], games: ['Welche Minispiele?', Games] };
const Panel = ({ k, to }) => { const [t, C] = PANEL[k], close = () => to(''); return <Sheet title={typeof t === 'function' ? t() : t} onClose={close}><C close={close} to={to} /></Sheet>; };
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
  /* Zu Hause hilft sich jeder selbst, die anderen spielen so lange weiter */
  if (g.far() && !G.mute && st === 'play') {
    if (M.st === 'blocked' || M.st === 'paused') return <div class="shw"><section class="sheet helps"><h2>Kurz antippen, dann hörst du mit.</h2><p>Der Browser gibt den Ton erst nach einem Fingertipp frei.</p><Btn onClick={() => { mu.wakeUp(); if (M.st === 'blocked') mu.unlockAudio(); }}>Ton anschalten</Btn></section></div>;
    if (M.bad > 1) return <div class="shw"><section class="sheet helps"><h2>Bei dir kommt kein Ton an.</h2><p>Prüf kurz Lautstärke, Stummschalter und Internet. Die anderen spielen weiter.</p><Btn onClick={() => { M.bad = 0; mu.rebuild(); sfxUnlock(); mu.unlockAudio(); mu.redo(); change(); }}>Nochmal versuchen</Btn><Btn kind="plain" onClick={() => { M.bad = 0; g.setMute(true); }}>Ohne Ton weiterspielen</Btn></section></div>;
  }
  if (g.hostGone()) return <div class="toast stay"><p>Das Gerät des Admins ist weg.</p><Btn onClick={() => { sfxUnlock(); mu.unlockAudio(); g.takeOver(); }}>Ich übernehme</Btn></div>;
  return null;
}

/* ---------- Lobby ---------- */
const Crowd = ({ list, onMe }) => <div class="crowd">{list.map(([id, p]) => { const C = id === pid && onMe ? 'button' : 'span'; return <C class={'cw' + (p.on === false ? ' dim' : '')} key={id} {...(C === 'button' ? { type: 'button', onClick: onMe, 'aria-label': 'Name und Figur ändern' } : {})}><Token p={p} cls="pop-in" /><small>{id === pid ? 'Du' : p.name}</small></C>; })}</div>;
const FavPick = () => { const p = g.me() || {}; return <Chips label="Deine Musikzeit" value={p.fav || 0} onPick={d => g.setFav(d)} options={[...DECADES.map(d => [d, decName(d)]), [0, 'Egal']]} />; };
function Lobby() {
  const y = useLobbyYear(), ps = g.players(), m = g.meta(), c = g.cfg(), [sheet, setSheet] = useState(''), open = k => () => setSheet(k);
  const n = ps.length, first = useRef(true), cnt = useRef(n), auto = useRef(m.out === 'tv');
  useEffect(() => { if (!first.current && n > cnt.current && (g.far() ? g.iSound() : G.isHost && !g.tvOn())) play.join(n); first.current = false; cnt.current = n; }, [n]);
  /* Ein freigeschalteter Fernseher übernimmt den Ton von selbst, umschalten geht jederzeit */
  useEffect(() => { if (G.isHost && g.tvSound() && !auto.current) { auto.current = true; if (m.out !== 'tv') { g.setMeta({ out: 'tv' }); toast('Der Ton kommt jetzt vom Fernseher.', 4000); } } }, [g.tvSound()]);
  const head = <Head sheet={sheet} setSheet={setSheet} />;
  if (!G.isHost) return <Frame y={y} head={head}>
    <div class="hello"><button type="button" aria-label="Name und Figur ändern" onClick={open('me')}><Token p={g.me()} cls="xl pop-in" /></button><h1>Du bist dabei, {g.me().name}.</h1><p>{g.hostName()} startet gleich.</p></div>
    {g.far() && <MyTon />}
    <Crowd list={ps} />
    <section class="card"><h2>Deine Musikzeit?</h2><FavPick /><p class="hint">Solche Jahre kommen dann öfter.</p></section>
    <section class="card"><h2>So geht’s</h2><Rules /></section>
  </Frame>;
  const start = () => { sfxUnlock(); mu.unlockAudio(); if (g.iPlay()) mu.alive().then(ok => { if (!ok && G.room && g.iPlay()) { M.help = 'tot'; g.pause(); change(); } }); g.startGame(); scrollTo(0, 0); };
  const tap = useGuard('lobby'), deaf = c.far ? ps.filter(([id, p]) => id !== pid && p.on !== false && !p.ton).map(([, p]) => p.name) : [];
  return <Frame y={y} head={head} cls="lob" dock={<div class="dk"><p class="dks">{n === 0 ? 'Noch ist niemand da.' : n === 1 ? g.me() ? 'Bisher bist nur du dabei.' : 'Eine Person ist dabei.' : `${n} Leute sind dabei.`}{deaf.length > 0 && ` Ton fehlt noch bei ${deaf.length > 3 ? deaf.length + ' Leuten' : liste(deaf)}.`}</p><Btn disabled={!n} onClick={tap(start)}>Spiel starten</Btn></div>}>
    <div class="col"><section class="card"><Invite /></section>{n > 0 && <Crowd list={ps} onMe={open('me')} />}</div>
    <section class="card rows">
      <Row label="Ort" value={ORT[c.far ? 1 : 0]} onClick={open('far')} />
      <Row label="Länge" value={`${c.len} Runden, ${mins()} Min.`} onClick={open('len')} />
      <Row label="Tempo" value={TEMPO[c.slow ? 1 : 0]} onClick={open('slow')} />
      <Row label="Musik" value={span(c.dec)} onClick={open('dec')} />
      <Row label="Schwierigkeit" value={LEVELS[c.lvl]} onClick={open('lvl')} />
      <Row label="Minispiele" value={c.off.length ? `${ALL.length - c.off.length} von ${ALL.length}` : 'Alle sechs'} onClick={open('games')} />
      <Row label={c.far ? 'Ton und Bild' : 'Fernseher und Ton'} value={!c.far && g.tvOn() ? 'Verbunden' : ''} onClick={open('sound')} />
      {!g.me() && <Row label="Du leitest nur" value="Mitspielen" onClick={() => g.joinIn(true)} />}
    </section>
  </Frame>;
}

/* ---------- Siegerehrung ---------- */
/* Steht ein Fernseher, verrät das Handy den Sieger nicht vorher. Die Knöpfe des Admins kommen erst nach dem Jubel, damit kein später Tipp die Siegerehrung wegwischt. */
function Final() {
  const tv = useRef(g.tvOn()).current, still = useRef(G.first || g.elapsed() > 9000).current, show = useAfter(4600, still || !tv), done = useAfter(tv ? 9000 : 3500, still);
  const pls = g.places(), win = pls.filter(x => x.place === 1), mine = pls.find(x => x.id === pid), aw = g.awards(), y = useLobbyYear(8000), [sheet, setSheet] = useState(''), songs = g.hist().slice(0, g.N() + 1).flatMap(q => q.s).filter((x, i, a) => a.indexOf(x) === i);
  useEffect(() => { if (still) return; const t = setTimeout(() => { if (g.far() ? g.iSound() : G.isHost && !g.tvOn()) play.fanfare(); if (win.some(x => x.id === pid) || !g.tvOn()) fx.sides(70); }, g.tvOn() ? 5000 : 500); return () => clearTimeout(t); }, []);
  if (!show) return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />} cls="ctrd"><div class="mid1"><h1>{g.look()}</h1></div></Frame>;
  return <Frame y={y} head={<Head sheet={sheet} setSheet={setSheet} />} dock={G.isHost && done && <div class="dk in"><div class="dkr"><Btn kind="glass" onClick={() => { sfxUnlock(); mu.unlockAudio(); g.extend(MORE); }}>Noch {MORE} Runden</Btn><Btn onClick={g.backToLobby}>Neues Spiel</Btn></div></div>}>
    {G.duo ? mine && <section class="card fin"><span class="toks"><Token p={mine.p} cls="xl pop-in" /></span><h1>{mine.place === 1 ? win.length > 1 ? 'Du gewinnst mit!' : 'Du gewinnst!' : `Platz ${mine.place}`}</h1><p>{punkte(mine.p.score)}</p></section> : <section class="card fin">{win.length > 0 && <><span class="toks">{win.slice(0, 3).map(x => <Token key={x.id} p={x.p} cls="xl pop-in" />)}</span><h1>{win.some(x => x.id === pid) && win.length === 1 ? 'Du gewinnst!' : `${liste(win.map(x => x.p.name))} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!`}</h1><p>{punkte(win[0].p.score)}{mine && mine.place > 1 ? `. Du bist auf Platz ${mine.place}.` : ''}</p></>}</section>}
    {!G.duo && <section class="card board"><ol>{pls.map(x => <li key={x.id} class={x.id === pid ? 'me' : ''}><b>{x.place}</b><Token p={x.p} /><span><strong>{x.id === pid ? 'Du' : x.p.name}</strong></span><i>{fp(x.p.score)}</i></li>)}</ol></section>}
    {!G.duo && aw.length > 0 && <section class="card"><h2>Auszeichnungen</h2><ul class="aw">{aw.slice(0, 4).map(a => <li key={a.k}><span class="toks">{a.who.map(z => <Token key={z.id} p={z.p} />)}</span><span><strong>{a.name}</strong><small>{liste(a.who.map(z => z.p.name))}: {a.txt}</small></span></li>)}</ul></section>}
    {songs.length > 0 && <section class="card sgs"><h2>Die Songs des Abends</h2><ul>{songs.map(id => { const s = BYID[id]; return <li key={id}><Sleeve n="" st="r" cv={g.cover(id)} /><span><strong>{shortTitle(s.t)}</strong><small>{fullArtist(s.a)}, {s.y}</small><p class="lks"><a href={mu.appleLink(s)} target="_blank" rel="noopener">Apple Music</a><a href={mu.spotifyLink(s)} target="_blank" rel="noopener">Spotify</a></p></span></li>; })}</ul></section>}
  </Frame>;
}

/* ---------- Auswahl der Ansicht ---------- */
let said = '';
export function Phone() {
  useEffect(() => {
    mu.drive(!G.tap); mu.preloadCovers();
    /* Der Admin sieht in der Lobby, bei wem der Ton schon läuft */
    if (M.free && g.far() && g.me() && !g.me().ton && said !== G.code) { said = G.code; g.setTon(); }
  });
  if (G.fatal) return <Frame y={1974} head={<Logo />}><section class="card"><h1>Keine Verbindung</h1><p>{G.fatal}</p><Btn onClick={() => location.reload()}>Nochmal versuchen</Btn></section></Frame>;
  if (!G.ready || (G.code && !G.room)) return <Frame y={1974} head={<Logo />} cls="ctrd"><div class="look"><Device year={1974} on /><p>Platte wird aufgelegt …</p></div></Frame>;
  if (!G.room) return G.view === 'create' ? <Create /> : G.view === 'join' ? <Join code={g.cleanCode(params.get('r')).length === 4 ? g.cleanCode(params.get('r')) : ''} /> : G.view === 'tvjoin' ? <TvJoin /> : <Home />;
  if (!g.me() && !G.isHost) return <Join code={G.code} />;
  const st = g.meta().status;
  return st === 'lobby' ? <Lobby /> : st === 'final' ? <Final /> : g.Q() ? <Round /> : <Frame y={SECRET} head={<Logo />} cls="ctrd"><div class="look"><p>Das erste Jahr wird gezogen …</p></div></Frame>;
}
