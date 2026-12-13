# Put a real white-background Printful mockup on a soft colored backdrop (shop grid look).
# Usage: python3 tools/product_backdrop.py in.jpg out.jpg HEXCOLOR [padding]
# Mug used: LOOSEBOX=692,766,1000,900 SEEDBOX="790,705,940,790;740,400,800,600" ... E4EBE3 0.08
# Sweatshirt F3ECE1 0.06, ornament F4E4E0, blanket E3EBF1 0.04.
# Put a real white-background product mockup on a soft colored backdrop.
# Only background pixels (near-white, connected to the image edge) are tinted; the product itself is untouched.
import sys
from PIL import Image, ImageFilter, ImageChops
import numpy as np
from collections import deque
src, out, hexcol = sys.argv[1], sys.argv[2], sys.argv[3]
pad = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape
near = a.min(axis=2) >= float(__import__("os").environ.get("TH", 243))
mask = np.zeros((h, w), bool)
q = deque()
for x in range(w):
    for y in (0, h - 1):
        if near[y, x] and not mask[y, x]: mask[y, x] = True; q.append((y, x))
for y in range(h):
    for x in (0, w - 1):
        if near[y, x] and not mask[y, x]: mask[y, x] = True; q.append((y, x))
import os
if os.environ.get("SEEDBOX"):  # extra seeds for an enclosed background pocket (e.g. inside a mug's shadow)
  for box in os.environ["SEEDBOX"].split(";"):
    x0, y0, x1, y1 = map(int, box.split(","))
    for y in range(y0, y1):
        for x in range(x0, x1):
            if near[y, x] and not mask[y, x]: mask[y, x] = True; q.append((y, x))
while q:
    y, x = q.popleft()
    for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
        ny, nx = y+dy, x+dx
        if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not mask[ny, nx]:
            mask[ny, nx] = True; q.append((ny, nx))
if os.environ.get("LOOSEBOX"):  # a soft shadow area with no product in it: tint all of it
    x0, y0, x1, y1 = map(int, os.environ["LOOSEBOX"].split(","))
    mask[y0:y1, x0:x1] |= a[y0:y1, x0:x1].min(axis=2) >= 200
# soften the edge of the mask by 2px so anti-aliased outlines blend
m = Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
m = np.asarray(m).astype(np.float32)[..., None] / 255
tint = np.array([int(hexcol[i:i+2], 16) for i in (0, 2, 4)], np.float32)
mult = a * tint / 255          # multiply keeps Printful's real soft shadows
res = a * (1 - m) + mult * m
img = Image.fromarray(res.clip(0, 255).astype(np.uint8))
if pad:  # add breathing room around the product, Hepper-style
    s = int(w * (1 + pad)); bg = Image.new("RGB", (s, s), tuple(int(t) for t in tint))
    bg.paste(img, ((s - w)//2, (s - h)//2)); img = bg.resize((w, h), Image.LANCZOS)
img.save(out, quality=86, optimize=True, progressive=True)
print(out, mask.mean().round(3))
