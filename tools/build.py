# Daten-Aktualisierung der Website: rechnet data.json mit dem gemeinsamen Rechenkern (TypeScript, gebündelt als engine.mjs).
# Der frühere Python-Rechenkern liegt unter archiv/python-kern/ und wird nicht mehr gepflegt.
# Aufruf wie bisher: python3 tools/build.py <Rohdaten-Ordner> <Ausgabe data.json>
import os, subprocess, sys
eng = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'engine.mjs')
sys.exit(subprocess.call(['node', eng, 'league', *sys.argv[1:3]]))
