"""Turns the restaurant's photograph and the rendered scenes into the files the page uses.

python tools/images.py room             grade the photograph (also the backdrop for the scenes)
python tools/images.py scenes <dir>     <dir>/out and <dir>/final, as written by tools/3d
"""
import glob
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, '..', 'public', 'img')
PHOTO = os.path.join(HERE, '..', 'research', 'photos', 'room-w9maidavale.jpg')


def grade():
    """Taken in daylight with the colour pushed up; brought back to the evening.
    Darker, warmer, the blossom a dusky pink. Nothing is added, removed or cut out."""
    im = cv2.resize(cv2.imread(PHOTO), None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    h, s, v = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32))
    pink = np.clip(1 - np.abs(h - 160) / 22, 0, 1)
    pink = cv2.GaussianBlur(pink * np.clip((s - 30) / 60, 0, 1), (0, 0), 1.5)
    h, s = h + pink * 9, s * (1 - 0.26 * pink) * 0.90
    x = (v / 255) ** 1.75 * (1 - 0.24 * pink)
    hsv = np.dstack([h % 180, np.clip(s, 0, 255), np.clip(x * 255, 0, 255)]).astype(np.uint8)
    f = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB).astype(np.float32) / 255 * np.array([1.14, 0.97, 0.76])
    H, W = f.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]
    glow = np.exp(-(((xx / W - 0.40) / 0.46) ** 2 + ((yy / H - 0.46) / 0.42) ** 2))   # light from the lamps and the kitchen
    f = np.clip(f * (0.50 + 0.80 * glow)[..., None], 0, 1)
    f = np.clip(f + 0.35 * (f - cv2.GaussianBlur(f.astype(np.float32), (0, 0), 1.6)), 0, 1)
    return (f * 255).astype(np.uint8)


def save(im, name, q=62, avif=52, width=None):
    if width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(IMG, name + '.webp'), quality=q, method=6)
    if avif: im.save(os.path.join(IMG, name + '.avif'), quality=avif, speed=5)


def scenes(src):
    out = lambda n: os.path.join(src, 'out', n + '.png')
    have = lambda n: os.path.exists(out(n))
    for n in [f'{s}-{v}-{l}' for v in ('wide', 'tall') for s, ls in (('hero', ('both', 'room', 'candle')), ('after', ('both', 'room'))) for l in ls] + ['top-wide', 'top-tall']:
        if have(n):
            s, *r = n.split('-'); name = f'{s}-{r[1]}-{r[0]}' if len(r) == 2 else n
            save(Image.open(out(n)).convert('RGB'), name)
    for kind in ('glide', 'pour'):
        for f in sorted(glob.glob(out(f'{kind}-*'))):
            if kind == 'glide' and int(f[-6:-4]) % 2: continue   # the page works out the views in between
            save(Image.open(f).convert('RGB'), os.path.basename(f)[:-4], q=66, avif=None)
    # the pizzas were lit on their own: match them to the light on the table, using the one that appears in both
    fit = None
    if have('glide-wide-50') and os.path.exists(os.path.join(src, 'final', 'margherita.png')):
        scene = Image.open(out('glide-wide-50')).convert('RGB'); W, H = scene.size; side = round(H * 0.79)
        x, y = round(W * 0.619 - side / 2), round(H * 0.5 - side / 2)
        a = np.asarray(scene.crop((x, y, x + side, y + side))).astype(float)
        p = np.asarray(Image.open(os.path.join(src, 'final', 'margherita.png')).resize((side, side), Image.LANCZOS)).astype(float)
        m = p[..., 3] > 250; lum = lambda q: q[..., :3] @ np.array([0.3, 0.59, 0.11]); k = np.linspace(1, 99, 25)
        fit = (np.percentile(lum(p)[m], k), np.percentile(lum(a)[m], k))
    for f in sorted(glob.glob(os.path.join(src, 'final', '*.png'))):
        p = np.asarray(Image.open(f)).astype(float).copy()
        if fit:   # as bright as it would be on the table, and warmer; whites are left alone so the cheese stays cheese
            w = np.array([0.3, 0.59, 0.11]); l = np.maximum(p[..., :3] @ w, 1); gain = np.clip(np.interp(l, *fit) / l, 0.3, 1.6)
            c = p[..., :3] * (0.35 + 0.65 * gain)[..., None]; L = (c @ w)[..., None]
            chroma = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), 1)
            p[..., :3] = (L + (c - L) * (1 + 0.45 * np.clip((chroma - 0.18) / 0.3, 0, 1))[..., None]) * np.array([1.07, 0.95, 0.74])
        n = p.shape[0]; yy, xx = np.mgrid[0:n, 0:n]; r = np.hypot(xx - n / 2, yy - n / 2) / (n / 2)
        p[..., 3] *= 1 - np.clip((r - 0.915) / 0.075, 0, 1) ** 2 * (3 - 2 * np.clip((r - 0.915) / 0.075, 0, 1))   # the shadow fades out before the picture ends
        im = Image.fromarray(np.clip(p, 0, 255).astype(np.uint8), 'RGBA').resize((840, 840), Image.LANCZOS)
        im.save(os.path.join(IMG, f'pizza-{os.path.basename(f)[:-4]}.webp'), quality=70, alpha_quality=80, method=6)


if __name__ == '__main__':
    os.makedirs(IMG, exist_ok=True)
    if sys.argv[1] == 'room':
        im = Image.fromarray(grade()); save(im, 'room-1242', width=1242); save(im, 'room-720', width=720)
        if len(sys.argv) > 2: im.save(sys.argv[2], quality=92)
    else: scenes(sys.argv[2])
    files = glob.glob(os.path.join(IMG, '*')); print(len(files), 'files', round(sum(map(os.path.getsize, files)) / 1e6, 2), 'MB')
