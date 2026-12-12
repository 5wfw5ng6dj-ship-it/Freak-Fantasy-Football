# Zusatzdaten der Website (jn, pinfo, roster, extra, bye, sched, raw, hist, opp, live_meta) mit dem gemeinsamen Rechenkern.
# Aufruf wie bisher: python3 tools/build_extra.py <Rohdaten-Ordner> <data.json> <Ausgabe-Ordner>
import os, subprocess, sys
eng = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'engine.mjs')
sys.exit(subprocess.call(['node', eng, 'extra', *sys.argv[1:4]]))
