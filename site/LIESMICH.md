# Website-Quellen

Die Website (`index.html` im Wurzelverzeichnis) wird aus den Dateien in `src/` gebaut. Bitte nur dort ändern.

```
node site/build.mjs             # baut index.html (prüft vorher Skript-Syntax und Klammern der Stile)
node site/build.mjs --pruefen   # nur prüfen
node app/web/build.mjs          # baut zuerst die Website, dann App, tools/engine.mjs und tools/pipeline.mjs
```

| Ordner | Inhalt |
| --- | --- |
| `src/kopf.html`, `src/koerper.html`, `src/ende.html` | HTML-Gerüst: Kopf, sichtbarer Grundaufbau mit SVG-Vorlagen, Abschluss |
| `src/stile/` | Stile in Ladereihenfolge: Basis, drei Looks, Popups, Kopfzeile, Buttons |
| `src/skript/` | Skript in Ladereihenfolge: Grundlagen, Einstellungen, Regeln, Ansichten, Grafiken, Live, Statistiken, Popups |
| `teile.json` | Reihenfolge aller Teile |

Die Skript-Teile teilen sich einen gemeinsamen Gültigkeitsbereich, genau wie vorher in der einen Datei: Reihenfolge in
`teile.json` beachten, wenn ein Teil Werte eines anderen schon beim Laden braucht. Texte stehen zweisprachig direkt an
ihrer Stelle (`L('Deutsch','English')`).
