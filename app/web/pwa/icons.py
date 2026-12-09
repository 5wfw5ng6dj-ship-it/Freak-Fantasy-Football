# Erzeugt die App-Icons (Football auf rotem Grund, Flow-Farben). Aufruf: python3 icons.py <Ausgabe-Ordner>
import sys, math
from PIL import Image, ImageDraw
out = sys.argv[1]
RED, TEAL, INK, WHITE = (224, 20, 42), (19, 168, 151), (10, 10, 12), (255, 255, 255)
def icon(size, maskable=False, rounded=True):
    S = size * 4  # supersampling
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if rounded and not maskable: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=RED)
    else: d.rectangle([0, 0, S, S], fill=RED)
    # diagonaler Streifen in Teal (Flow-Look)
    d.polygon([(S * 0.62, S), (S, S * 0.62), (S, S * 0.78), (S * 0.78, S)], fill=TEAL)
    k = 0.70 if maskable else 0.86  # sichere Zone bei maskierbaren Icons
    cx, cy, w, h = S / 2, S / 2, S * 0.62 * k, S * 0.36 * k
    # Football als gedrehte Linse
    pts = []
    for i in range(181):
        t = math.pi * i / 180
        pts.append((-w / 2 + w * i / 180, -h / 2 * math.sin(t)))
    for i in range(181):
        t = math.pi * i / 180
        pts.append((w / 2 - w * i / 180, h / 2 * math.sin(t)))
    a = math.radians(-35)
    rot = [(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in pts]
    d.polygon(rot, fill=WHITE)
    # Schnürung
    def R(x, y): return (cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a))
    lw = max(2, int(S * 0.018 * k))
    d.line([R(-w * 0.22, 0), R(w * 0.22, 0)], fill=RED, width=lw)
    for i in range(-2, 3):
        x = i * w * 0.09
        d.line([R(x, -h * 0.13), R(x, h * 0.13)], fill=RED, width=lw)
    # Nähte an den Enden
    for sgn in (-1, 1):
        d.line([R(sgn * w * 0.36, -h * 0.30), R(sgn * w * 0.36, h * 0.30)], fill=INK, width=lw)
    return im.resize((size, size), Image.LANCZOS)
icon(192).save(f'{out}/icon-192.png'); icon(512).save(f'{out}/icon-512.png')
icon(512, maskable=True).save(f'{out}/icon-maskable-512.png')
icon(180, rounded=False).convert('RGB').save(f'{out}/apple-touch-icon.png')
icon(32).save(f'{out}/favicon-32.png')
print('Icons geschrieben')
