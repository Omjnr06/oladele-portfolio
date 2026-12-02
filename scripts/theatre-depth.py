# Builds the Lobby's depth view from its three real photo cut-outs (no model, no AI):
#   public/assets/theatre/lobby-photo-{1280,1920}.webp  the whole photo, flattened
#   public/assets/theatre/lobby-depth.png               0 = far (the stage), 255 = near (front rows)
# Run: python scripts/theatre-depth.py   (needs: pip install pillow numpy)
# Re-run it if the plate-*.webp files change.
import numpy as np
from PIL import Image, ImageFilter

A = "public/assets/theatre"
back = Image.open(f"{A}/plate-back-1920.webp").convert("RGBA")
mid = Image.open(f"{A}/plate-mid-1920.webp").convert("RGBA")
fore = Image.open(f"{A}/plate-fore-1920.webp").convert("RGBA")
W, H = back.size

photo = back.copy()
photo.alpha_composite(mid)
photo.alpha_composite(fore, (0, H - fore.size[1]))
photo = photo.convert("RGB")
photo.save(f"{A}/lobby-photo-1920.webp", quality=80)
photo.resize((1280, round(1280 * H / W)), Image.LANCZOS).save(f"{A}/lobby-photo-1280.webp", quality=80)

ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
v = ys / H

# Back plate: the arch and the stage opening are the far plane. They stay on one plane so the
# fabric curtain (a DOM layer in .gt-opening, scaled with the far plane) stays in register.
depth = np.zeros((H, W), np.float32)

# Mid plate: walls, boxes and the balcony get nearer toward the bottom; the ceiling comes
# forward toward the top edge, so the push passes under it.
m = np.asarray(mid)[..., 3].astype(np.float32) / 255
walls = 0.34 + 0.3 * v + 0.32 * np.clip((0.22 - v) / 0.22, 0, 1)
depth = depth * (1 - m) + walls * m

# Fore plate: the front rows, nearest at the bottom.
f = np.zeros((H, W), np.float32)
y0 = H - fore.size[1]
f[y0:] = np.asarray(fore)[..., 3].astype(np.float32) / 255
depth = depth * (1 - f) + (0.72 + 0.28 * (ys - y0) / fore.size[1]) * f

img = Image.fromarray((np.clip(depth, 0, 1) * 255).astype(np.uint8), "L")
# Grow the near edges a little before softening, so the stretch at a depth edge lands in the
# background behind it instead of warping the balcony fronts.
img = img.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(6))
img.resize((960, 640), Image.LANCZOS).save(f"{A}/lobby-depth.png", optimize=True)
print("wrote lobby-photo-1280/1920.webp and lobby-depth.png")
