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
| `src/extra.ts` – Portierung von `tools/build_extra.py` (Kader, Profile, Bankwochen, Roh-Stats, Opportunity, Live-Meta, Historie) | fertig, **identisch**; gleichnamige Spieler jetzt eindeutig (Kaderspieler vor Free Agent) |
| Oberfläche mit Liga-ID-Eingabe, Login, Aufstellungen | offen |

## Befehle

```bash
cd app && npm install
npm run build
node dist/test/compare.js <Rohdaten-Ordner> <Ordner mit Python-Ergebnissen>   # Abgleich aller 11 Dateien
node dist/src/cli.js <Liga-ID> out/                                          # alle Datendateien live aus Sleeper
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
