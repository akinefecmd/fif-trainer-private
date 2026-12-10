"""Schneidet eine Abbildung aus einem Prüfungs-PDF aus und legt sie für die App ab.

  python3 bild.py <pdf> <Frage-ID> <Seite> <x0,y0,x1,y1> [--dpi 200] [--farbe]

Koordinaten sind Bruchteile der Seite (0..1), z. B. 0.1,0.35,0.9,0.6.
Ergebnis: content/bilder/<Frage-ID>.webp (max. 1400 px breit, ca. 30-120 KB).
Danach `npm run data` ausführen. Nur interne Nutzung (IHK-Urheberrecht).
"""
import argparse, glob, os, subprocess, sys, tempfile
from PIL import Image, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('pdf'); ap.add_argument('id'); ap.add_argument('page', type=int); ap.add_argument('box')
ap.add_argument('--dpi', default='200'); ap.add_argument('--farbe', action='store_true', help='in Farbe (Schilder, Diagramme)')
ap.add_argument('--vorschau', action='store_true', help='nur ganze Seite als /tmp/seite.png ausgeben')
a = ap.parse_args()

with tempfile.TemporaryDirectory() as tmp:
    args = ['pdftoppm', '-r', a.dpi, '-f', str(a.page), '-l', str(a.page), '-png']
    if not a.farbe: args.append('-gray')
    subprocess.run(args + [a.pdf, os.path.join(tmp, 's')], check=True)
    im = Image.open(glob.glob(os.path.join(tmp, 's*.png'))[0]); im.load()
if a.vorschau:
    im.save('/tmp/seite.png'); print('/tmp/seite.png', im.size); sys.exit()
W, H = im.size
x0, y0, x1, y1 = map(float, a.box.split(','))
crop = im.crop((int(W * x0), int(H * y0), int(W * x1), int(H * y1)))
# weißen Rand entfernen, kleinen Rand lassen
bg = Image.new(crop.mode, crop.size, 255 if crop.mode == 'L' else (255, 255, 255))
from PIL import ImageChops
diff = ImageChops.difference(crop.convert('L'), bg.convert('L')).point(lambda v: 255 if v > 30 else 0)
bbox = diff.getbbox()
if bbox: crop = crop.crop((max(0, bbox[0] - 12), max(0, bbox[1] - 12), min(crop.width, bbox[2] + 12), min(crop.height, bbox[3] + 12)))
if crop.width > 1400: crop = crop.resize((1400, round(crop.height * 1400 / crop.width)), Image.LANCZOS)
out = os.path.join(ROOT, 'content', 'bilder', f'{a.id}.webp')
os.makedirs(os.path.dirname(out), exist_ok=True)
crop.save(out, 'WEBP', quality=72, method=6)
print(out, crop.size, f'{os.path.getsize(out) // 1024} KB')
