"""Cuts the Grand's straight-on arch photo (Tourism-97) into three depth plates for the show's
camera push. Run once when the source photo changes:

    python scripts/theatre-plates.py "<path to Grand Theatre Tourism-97 (1).jpg>"

back  = the whole photo (the arch and stage sit here; the curtain lines up with it)
mid   = side walls, boxes and lower balcony (transparent hole where the arch is)
fore  = the front rows of seats, cropped to the bottom of the frame
Coordinates are fractions of the photo. Edges are feathered so the seams vanish while the
plates scale at different rates. Needs Pillow (pip install pillow).
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path("public/assets/theatre")
WIDTHS = [1280, 1920]  # 2880 caused GPU upload stalls
FORE_TOP = 0.64  # fore plate is cropped to start here (CSS places it at top: 64%)

FORE = [(0, 0.66), (0.08, 0.69), (0.2, 0.715), (0.35, 0.728), (0.5, 0.732), (0.65, 0.728),
        (0.8, 0.715), (0.92, 0.69), (1, 0.66), (1, 1), (0, 1)]
ARCH = [(0.225, 0.69), (0.225, 0.45), (0.24, 0.37), (0.3, 0.29), (0.39, 0.24), (0.5, 0.215),
        (0.61, 0.24), (0.7, 0.29), (0.76, 0.37), (0.775, 0.45), (0.775, 0.69)]


def mask(size, poly, inside=True, feather=0.006):
    w, h = size
    m = Image.new("L", size, 0 if inside else 255)
    ImageDraw.Draw(m).polygon([(x * w, y * h) for x, y in poly], fill=255 if inside else 0)
    return m.filter(ImageFilter.GaussianBlur(feather * w))


photo = Image.open(SRC).convert("RGB")
OUT.mkdir(parents=True, exist_ok=True)
for w in WIDTHS:
    img = photo.resize((w, round(w * photo.height / photo.width)), Image.LANCZOS)
    img.save(OUT / f"plate-back-{w}.webp", quality=72, method=6)

    mid = img.copy()
    mid.putalpha(mask(img.size, ARCH, inside=False))
    mid.save(OUT / f"plate-mid-{w}.webp", quality=70, method=6)

    fore = img.copy()
    fore.putalpha(mask(img.size, FORE))
    top = round(FORE_TOP * img.height)
    fore.crop((0, top, img.width, img.height)).save(OUT / f"plate-fore-{w}.webp", quality=70, method=6)
    print(w, "done")
