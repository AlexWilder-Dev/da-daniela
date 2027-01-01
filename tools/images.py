"""Makes the web images from the photograph of the room.

    pip install pillow numpy opencv-python-headless
    python3 tools/images.py

The photograph is kept whole. It was taken in daylight with the colour pushed up, so it is
graded towards the room in the evening: darker, warmer, and the blossom a dusky pink.
"""
import cv2, numpy as np
from PIL import Image
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = root / 'public/img'
im = cv2.imread(str(root / 'research/photos/room-w9maidavale.jpg'))
im = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
h, s, v = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32))

pink = np.clip(1 - np.abs(h - 160) / 22, 0, 1)
pink = cv2.GaussianBlur(pink * np.clip((s - 30) / 60, 0, 1), (0, 0), 1.5)
h = h + pink * 9
s = s * (1 - 0.26 * pink) * 0.90
x = v / 255
x = x ** 1.75
x = x * (1 - 0.24 * pink)
hsv = np.dstack([h % 180, np.clip(s, 0, 255), np.clip(x * 255, 0, 255)]).astype(np.uint8)
f = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB).astype(np.float32) / 255

lum = f.mean(axis=2, keepdims=True)
f = f * np.array([1.14, 0.97, 0.76])
H, W = lum.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
# light falls from the lamps and the kitchen, and the corners go dark
glow = np.exp(-(((xx / W - .40) / .46) ** 2 + ((yy / H - .46) / .42) ** 2))
f = f * (0.50 + 0.80 * glow)[..., None]
f = np.clip(f, 0, 1)
blur = cv2.GaussianBlur(f.astype(np.float32), (0, 0), 1.6)
f = np.clip(f + 0.35 * (f - blur), 0, 1)
pic = Image.fromarray((f * 255).astype(np.uint8))

for old in out.glob('*'):
    old.unlink()
for w in (828, 1656):
    p = pic.resize((w, round(pic.height * w / pic.width)), Image.LANCZOS)
    p.save(out / f'room-{w}.avif', quality=56, speed=4)
    p.save(out / f'room-{w}.webp', quality=76, method=6)
pic.resize((1200, round(pic.height * 1200 / pic.width)), Image.LANCZOS).save(out / 'room.jpg', quality=84, optimize=True, progressive=True)
