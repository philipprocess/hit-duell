# Hit-Duell

Musik-Partyspiel im Browser: vier Songs aus einem Jahr, erst Titel und Interpret raten, dann nach Spotify-Streams sortieren.

**Spielen:** https://philipprocess.github.io/hit-duell/

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `index.html` | Seitengerüst |
| `app.js`, `app.css` | fertig gebaut aus `src/`, nicht von Hand ändern |
| `src/`, `build.mjs` | Quelltext (Preact) und Bauanleitung |
| `songs.json` | Songs je Jahr: `[Spotify-ID, Titel, Interpret, Streams in Mio., Deezer-ID]` |
| `config.js` | Firebase- und Spotify-Kennungen (öffentlich, keine Geheimnisse) |
| `alt.html` | vorige Version als Notnagel |

`src/game.js` enthält Regeln und Ablauf, `src/music.js` die Musik, `src/phone.jsx` die Handy-Ansichten, `src/tv.jsx` den Fernseher, `src/devices.jsx` die sechs Abspielgeräte und `src/decades.js` die Farben je Jahrzehnt.

## Bauen

```
npm install
npm run build
```

Danach `app.js` und `app.css` mit hochladen.

## Ausprobieren ohne Mitspieler

- `?local=1` spielt nur in den Tabs dieses Browsers, ohne Server. Mit `&pid=test1` wird jeder Tab zu einer anderen Person.
- `?now=2026-12-31T23:59:30` stellt für den Silvester-Countdown die Uhr vor.

Hörproben und Cover kommen von [Deezer](https://www.deezer.com). Schriften: siehe `fonts/LICENSES.txt`.
