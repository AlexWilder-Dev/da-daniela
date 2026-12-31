"""Makes every web image from the one photograph of the room.

    pip install pillow numpy scipy opencv-python-headless
    python3 tools/images.py

room      the photograph, untouched apart from size
blossom   the same photograph with everything but the ceiling blossom removed,
          at the same size, so the two line up exactly when stacked
petal-*   single florets for the ones that fall
"""
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as nd
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = root / 'public/img'
im = cv2.imread(str(root / 'research/photos/room-w9maidavale.jpg'))
H0, W0 = im.shape[:2]

def save(rgb, name, w, q=(58, 78)):
    p = Image.fromarray(rgb)
    if p.width != w:
        p = p.resize((w, round(p.height * w / p.width)), Image.LANCZOS)
    p.save(out / f'{name}-{w}.avif', quality=q[0], speed=4)
    p.save(out / f'{name}-{w}.webp', quality=q[1], method=6)
    return p

rgb = cv2.cvtColor(im, cv2.COLOR_BGR2RGB)
for w in (480, 828):
    save(rgb, 'room', w)
Image.fromarray(rgb).save(out / 'room.jpg', quality=84, optimize=True, progressive=True)

S = 2
big = cv2.resize(im, None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
hue, sat, val = [c.astype(float) for c in cv2.split(cv2.cvtColor(big, cv2.COLOR_BGR2HSV))]
pink = (hue > 138) & (hue < 178) & (sat > 38) & (val > 95)
pale = ((hue > 130) | (hue < 8)) & (sat > 14) & (val > 200)
leaf = (hue > 22) & (hue < 62) & (sat > 45) & (val > 60)
grow = lambda m, k: cv2.dilate(m.astype(np.uint8), np.ones((k, k))) > 0
m = ((pink | pale) & grow(pink, 9)) | (leaf & grow(pink, 13))
disc = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, disc(13))
lab, n = nd.label(m)
size = nd.sum(m, lab, range(1, n + 1))
# the row behind the bicycle stays part of the photograph
box = nd.find_objects(lab)
keep = np.zeros_like(m)
for i in range(n):
    y, x = box[i]
    if size[i] > 5000 and y.start < 440 * S / 2:
        keep[lab == i + 1] = 1
gap, g = nd.label(nd.binary_fill_holes(keep) & (keep == 0))
for i, s in enumerate(nd.sum(gap > 0, gap, range(1, g + 1))):
    if s < 900:
        keep[gap == i + 1] = 1
keep = cv2.erode(keep, disc(5))
a = cv2.GaussianBlur(keep.astype(np.float32) * 255, (0, 0), 1.0).clip(0, 255).astype(np.uint8)
cut = np.dstack([cv2.cvtColor(big, cv2.COLOR_BGR2RGB), a])
cut[a == 0] = 0
ys = np.where(a.any(1))[0]
print('blossom ends at', ys.max() / big.shape[0])
crop = cut[: int(big.shape[0] * 0.7)]
for w in (828, 1240):
    save(crop, 'blossom', w, (50, 72))

# florets: the brightest round clusters, feathered into petal shapes
rng = np.random.default_rng(3)
yy, xx = np.mgrid[-1:1:72j, -1:1:72j]
picks, tries = [], 0
while len(picks) < 5 and tries < 9000:
    tries += 1
    y, x = rng.integers(40, 620), rng.integers(500, 1580)
    if a[y:y + 72, x:x + 72].shape != (72, 72) or a[y:y + 72, x:x + 72].min() < 250: continue
    p = big[y:y + 72, x:x + 72]
    if cv2.cvtColor(p, cv2.COLOR_BGR2GRAY).mean() < 135 or any(abs(y - b) + abs(x - c) < 160 for b, c in picks): continue
    picks.append((y, x))
for i, (y, x) in enumerate(picks):
    t = np.arctan2(yy, xx); r = np.hypot(xx, yy)
    edge = .72 + .16 * np.cos(5 * t + i) + .05 * np.cos(9 * t + 2 * i)
    al = (np.clip((edge - r) / .09, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([cv2.cvtColor(big[y:y + 72, x:x + 72], cv2.COLOR_BGR2RGB), al])).resize((44, 44), Image.LANCZOS).save(out / f'petal-{i}.webp', quality=80)
