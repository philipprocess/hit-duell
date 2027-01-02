# Hit-Duell

Musik-Partyspiel im Browser und als App: Ein Jahr wird gezogen, dazu kommt ein Minispiel. Alle hören, tippen und loggen ein, dann wird aufgelöst.

**Spielen:** https://philipprocess.github.io/hit-duell/

**Als App:** Auf der Startseite unten auf „Als App“ tippen. Auf dem iPhone geht es in Safari über Teilen, „Zum Home-Bildschirm“.

## Minispiele

| Name | Worum es geht |
| --- | --- |
| Hitparade | vier Songs nach Spotify-Streams sortieren |
| Blitzraten | drei Songs erkennen, schnell sein lohnt sich (Kenner schreiben Titel und Interpret) |
| Zeitreise | das Jahr von drei Songs schätzen |
| Mehr oder weniger | hat der nächste Song mehr Streams? Serien zählen mehr |
| Duell | zwei gegeneinander, alle anderen wetten |
| Mikro frei | die Musik stoppt, einer singt weiter, die anderen stimmen ab |
| Finale | Punkte auf einen letzten, sehr kurzen Ausschnitt setzen |

Jedes Minispiel bringt höchstens 300 Punkte. Der Joker verdoppelt eine Runde für eine Person (einer je Halbzeit), ein goldenes Jahr verdoppelt sie für alle.

### Länge und Tempo

Der Maßstab ist Mario Party: 12, 24 oder 36 Runden, gemütlich etwa 30, 60 oder 90 Minuten. Nach der Hälfte ist Pause, und jeder bekommt einen neuen Joker. Im Menü lässt sich das Finale jederzeit vorziehen.

| | Gemütlich (voreingestellt) | Zügig |
| --- | --- | --- |
| Nächstes Jahr, Runde starten, Siegerehrung | der Admin tippt | läuft von allein |
| Zeit für eine Antwort (Blitzraten) | 45 Sekunden, Uhr erst am Schluss sichtbar | 20 Sekunden |
| Song vor der Auflösung | mindestens 10 Sekunden | bis alle fertig sind |
| Auflösung mit Musik | 24 Sekunden, oder der Admin tippt weiter | 12 Sekunden |

Alle Zeiten stehen in `src/rounds.js` in `stepOf`. Im Zwischenstand läuft Musik aus den Songs, die schon dran waren.

Wechselt die Ansicht, zählt ein Tipp auf den großen Knopf erst nach 0,6 Sekunden (`useGuard` in `src/ui.jsx`). So überspringt ein später oder doppelter Tipp nichts.

### Jeder zu Hause

In der Lobby steht unter „Ort“, ob alle im selben Raum sitzen oder jeder zu Hause ist und ihr dabei telefoniert. Der Call läuft über eine beliebige andere App.

- **Musik:** Sie läuft auf jedem Gerät selbst, weil Calls Musik meist wegfiltern. Jedes Gerät lädt den Song stumm vor und meldet sich bereit (`g/rd`). Der Admin gibt eine gemeinsame Startzeit vor (`g/snd/go`), dann setzen alle im selben Moment ein (`cue` in `src/music.js`).
- **Nachzügler:** Auf ein langsames Gerät warten alle höchstens 3,5 Sekunden (`gather` in `src/game.js`). Es steigt dann mitten im Song an der richtigen Stelle ein, und die verlorene Zeit zählt bei schnellen Antworten nicht.
- **Ton:** Der Knopf mit dem Lautsprecher schaltet die Musik nur auf dem eigenen Gerät aus. Im Zwischenstand wird es nach 14 Sekunden still, damit man reden kann.
- **Am Computer:** Neben den eigenen Antworten steht die große Bühne, die sonst der Fernseher zeigt. Das ist dieselbe Seite in einem Rahmen (`?tv=1&mit=1`), ohne Ton und ohne Knöpfe.
- Die Einstellung gilt nur für diesen Raum. Das nächste Spiel startet wieder mit „Zusammen“.

### Welches Jahr kommt als Nächstes?

`src/rounds.js`, kurz gefasst: nie zweimal dasselbe Jahrzehnt hintereinander, lange nicht gesehene öfter, spätestens jede dritte Runde eins, das der Gruppe liegt (genannte Lieblingszeit, Trefferquote, „Mehr davon“). Etwa jede sechste Runde ist ein goldenes Jahr, spätestens nach fünf Runden ohne.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `index.html` | Seitengerüst |
| `app.js`, `app.css`, `sw.js` | fertig gebaut aus `src/`, nicht von Hand ändern |
| `manifest.webmanifest`, `icon-*.png` | Angaben für die Installation als App |
| `src/`, `build.mjs` | Quelltext (Preact) und Bauanleitung |
| `songs.json` | Songs je Jahr: `[Spotify-ID, Titel, Interpret, Streams in Mio., Deezer-ID, Stufe und Richtung, Apple-ID der zweiten Hörprobe]` |
| `config.js` | Firebase- und Spotify-Kennungen (öffentlich, keine Geheimnisse) |
| `klassisch/` | Version 4 mit Spotify-Fernsteuerung |
| `alt.html` | Version 3 |

Stufe: 1 kennt fast jeder, 2 kennen viele, 3 ist für Kenner. Richtung: p Pop, r Rock, h Hip-Hop und R&B, d Dance, l Latin.

`src/game.js` enthält den Ablauf, `src/rounds.js` die Regeln, `src/music.js` die Musik, `src/phone.jsx` und `src/play.jsx` die Handy-Ansichten, `src/tv.jsx` den Fernseher.

## Bauen

```
npm install
npm run build
```

Danach `index.html`, `app.js`, `app.css` und `sw.js` mit hochladen.

## Ausprobieren ohne Mitspieler

`?local=1` spielt nur in den Tabs dieses Browsers, ohne Server. Mit `&pid=test1` wird jeder Tab zu einer anderen Person.

Hörproben und Cover kommen von [Deezer](https://www.deezer.com), zweite Hörproben von [Apple Music](https://music.apple.com). Schriften: siehe `fonts/LICENSES.txt`.
