# Erzeugt die App-Icons aus icon.svg (Entwurf A „Drive-F“: rotes F aus Flow-Balken, Drive-Pfeil in die türkise Endzone,
# türkiser Stopp-Balken). Quadratisch ohne Transparenz: iOS rundet selbst ab.
# Aufruf: python3 icons.py <Ausgabe-Ordner>   (braucht: pip install cairosvg)
import sys, os, cairosvg
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else here
for name, src, size in [('apple-touch-icon.png', 'icon.svg', 180), ('icon-192.png', 'icon.svg', 192), ('icon-512.png', 'icon.svg', 512),
                        ('icon-maskable-512.png', 'icon-maskable.svg', 512), ('favicon-32.png', 'icon.svg', 32)]:
    cairosvg.svg2png(url=os.path.join(here, src), write_to=os.path.join(out, name), output_width=size, output_height=size)
