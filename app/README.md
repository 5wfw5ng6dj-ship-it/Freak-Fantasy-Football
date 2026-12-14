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
| `web/` – Liga-App: Startmaske (Sleeper-Benutzername → Ligen, oder Liga-ID), rechnet im Browser, zeigt die unveränderte Website | fertig, Vorschau unter `/app/` |
| `src/lineup.ts` – eigene Aufstellungen ersetzen die Sleeper-Starter (mit Prüfung gegen Kader der Woche und Kaderplätze) | fertig, getestet |
| `backend/schema.sql` – Supabase: Logins, Mitglieder, Aufstellungen, OL-Wahl, Sperre je Spieler zum Kickoff | fertig, gegen Postgres 16 getestet |
| `web/editor.ts` – Aufstellungs-Editor im Playbook-Look: Drag & Drop (Maus, Finger) oder Antippen, OL als ganze Line oder 5 Einzelspieler, Sperren nach ESPN-Spielstatus | fertig, speichert vorerst im Browser |
| `web/cloud.ts` + Kontofenster – Login per E-Mail-Code oder -Link (Link löst erst nach Klick ein, scannerfest; Vorlagen in `backend/mail`, Einrichtung in `backend/MAIL-EINRICHTEN.md`), Liga aktivieren (Kommissar), Einladungslinks je Team, Mitglieder entfernen, gemeinsames Speichern | fertig, Ablauf gegen Postgres getestet (`test/cloud/`); aktiv sobald `app/config.json` existiert |
| PWA – Manifest, Icons, Service Worker, Installationshinweis | fertig |
| `src/optimize.ts` – Optimierer nach Duell-Wertung (Vorsprung inkl. K-Floor, Stops, Big Plays, OL-Wahl), Knopf „Beste Aufstellung“ | fertig, getestet (`test/optimize.ts`, Abgleich mit der Website) |
| `src/balance.ts` – Duell-Balance: IDP-Faktor je Gruppe für Ligen mit weniger IDP, Vorschlag aus dem Punkteverhältnis zur Referenzliga | fertig (`test/balance.ts`) |
| `test/variants.ts` – vier künstliche Kaderaufbauten (IDP-light, Superflex + Einzelpositionen, ohne K/DEF, 2 TE + W/R-Flex) | Website und App ohne Fehler |
| Supabase-Projekt anlegen (`backend/EINRICHTEN.md`), Import von Kickoffs/Spieler-Teams | offen (braucht ein Supabase-Konto) |

## Befehle

```bash
cd app && npm install
npm run build
node dist/test/compare.js <Rohdaten-Ordner> <Ordner mit Python-Ergebnissen>   # Abgleich aller 11 Dateien
node dist/src/cli.js <Liga-ID> out/                                          # alle Datendateien live aus Sleeper
node dist/test/olpick.js <players.json>                                # OL-Wahl testen
node dist/test/lineup.js <Rohdaten-Ordner>                             # eigene Aufstellungen testen
node web/build.mjs ../index.html web/out                               # Liga-App bauen
psql -d <db> -f backend/test_stub.sql -f backend/schema.sql -f backend/test.sql   # Datenbank-Regeln testen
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

## Bekannte Grenzen der Liga-App

- **FG-Distanzen:** kommen im Browser aus `../live_meta.json` der Liga-Seite (`fgmiss`), damit exakt wie auf der Liga-Seite.
- **Ohne `config.json`** speichert die App Aufstellung und OL-Wahl nur im Browser.
- **Spielerdatenbank:** 15 MB beim ersten Laden, danach 20 Stunden im Browser-Cache.
