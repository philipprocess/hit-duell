# Hit-Duell

Musik-Partyspiel im Browser und als App: Ein Jahr wird gezogen, dazu kommt ein Minispiel. Alle hören, tippen und loggen ein, dann wird aufgelöst.

**Spielen:** https://philipprocess.github.io/hit-duell/

**Als App:** Auf der Startseite auf „Installieren“ tippen. Auf dem iPhone geht es in Safari über Teilen, „Zum Home-Bildschirm“.

## Minispiele

| Name | Worum es geht |
| --- | --- |
| Hitparade | vier Songs nach Spotify-Streams sortieren |
| Blitzraten | drei Songs erkennen, schnell sein lohnt sich (Kenner schreiben Titel und Interpret) |
| Zeitreise | das Jahr eines Songs schätzen |
| Mehr oder weniger | hat der nächste Song mehr Streams? Serien zählen mehr |
| Duell | zwei gegeneinander, alle anderen wetten |
| Mikro frei | die Musik stoppt, einer singt weiter, die anderen stimmen ab |
| Finale | Punkte auf einen letzten, sehr kurzen Ausschnitt setzen |

Jedes Minispiel bringt höchstens 300 Punkte. Der Joker verdoppelt eine Runde für eine Person, ein goldenes Jahr verdoppelt sie für alle.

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
