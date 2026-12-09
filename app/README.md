# Freak Fantasy Football – Rechenkern (Branch `app-dev`)

Ziel: Die Duell-Liga für **jede Sleeper-Liga-ID** berechnen, im Browser oder auf einem kleinen Server.
Die Website auf `main` bleibt davon unberührt, bis der Kern vollständig ist und bewusst umgestellt wird.

## Stand

| Teil | Status |
|---|---|
| `src/build.ts` – Portierung von `tools/build.py` (Wochen, Prognose, OL-Noten, Kicker, Stops, Big Plays) | fertig, **identisch** mit `build.py` |
| `src/scoring.ts` – eigene Scoring-Regeln inkl. exakter FG-Distanzen aus nflverse | fertig |
| `src/source.ts` – Sleeper live per Liga-ID | fertig |
| `src/olpick.ts` – OL-Wahl: ganze Line **oder** bis zu 5 einzelne OL-Spieler | Datenmodell fertig, Scoring für Einzelspieler offen (Faktor 1,00, `pending`) |
| Portierung von `tools/build_extra.py` (Kader, Profile, Roh-Stats, Opportunity, Historie) | offen |
| Oberfläche mit Liga-ID-Eingabe, Login, Aufstellungen | offen |

## Befehle

```bash
cd app && npm install
npm run build
node dist/test/compare.js <Rohdaten-Ordner> <data.json von build.py>   # Abgleich, muss "IDENTISCH" melden
node dist/src/cli.js <Liga-ID> data.json                               # live aus Sleeper berechnen
node dist/test/olpick.js <players.json>                                # OL-Wahl testen
```

## Rechengenauigkeit

Python rundet mit `round()` exakt und bei Gleichstand auf die gerade Ziffer, und `sum()` addiert ab Python 3.12 kompensiert.
`pyRound` und `PySum` in `src/pyround.ts` bilden beides nach. Ohne sie weichen Prognosewerte um 0,01 ab.

## OL-Wahl

```ts
type OLPick =
  | { kind: 'team'; team: 'BUF' }                                      // wie bisher
  | { kind: 'players'; players: { id: string; role: 'T'|'G'|'C'|'OL' }[] } // neu, max. 5, Teams frei mischbar
```

Das bisherige Speicherformat `{"<woche>": {"<roster_id>": "BUF"}}` wird mit `picksFromLegacy` übernommen.
Hinweis: Sleeper führt die meisten OL-Spieler nur als „OL“ ohne Tiefenposition. Wer Starter ist, lässt sich später aus den Snap-Anteilen ableiten.
