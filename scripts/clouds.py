"""Clouds for the Earth: noise on a sphere, stirred by cyclones and by the trade winds. Writes public/sky/clouds.jpg."""
import numpy as np
from PIL import Image
rng = np.random.default_rng(7)
W, H = 1024, 512
lon, lat = np.meshgrid((np.arange(W) + .5) / W * 2 * np.pi, np.pi / 2 - (np.arange(H) + .5) / H * np.pi)
p0 = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], -1).reshape(-1, 3).astype(np.float32)

lattice = rng.random((64, 64, 64), dtype=np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                out = out + w * lattice[(i[:, 0] + a) % 64, (i[:, 1] + b) % 64, (i[:, 2] + c) % 64]
    return out
def fbm(p, k, n, fall=.55):
    s = 0; a = 1; t = 0
    for _ in range(n):
        s = s + a * noise(p * k + 17.3 * k); t += a; a *= fall; k *= 2.03
    return s / t

# Cyclones: low pressure turns one way in the north, the other in the south.
C = []
for _ in range(64):
    y = rng.choice([-1, 1]) * np.radians(rng.uniform(28, 66)); x = rng.uniform(0, 2 * np.pi)
    C.append((np.array([np.cos(y) * np.cos(x), np.sin(y), np.cos(y) * np.sin(x)]), rng.uniform(.10, .26), rng.uniform(1.2, 3.2) * np.sign(y) * (1 if rng.random() < .8 else -.6)))
p = p0.copy()
STEPS = 36
for _ in range(STEPS):
    v = np.zeros_like(p)
    for c, r, g in C:
        d = p @ c
        v += (np.cross(c, p) * (g * np.exp((d - 1) / (r * r / 2)))[:, None]).astype(np.float32)
    s = p[:, 1]
    zonal = .55 * np.cos(6 * np.arcsin(np.clip(s, -1, 1))) # trades and westerlies
    v += np.cross(np.array([0, 1, 0]), p) * zonal[:, None]
    p = p - v * (1.1 / STEPS); p /= np.linalg.norm(p, axis=1, keepdims=True)
broad, mid, fine = fbm(p, 2.6, 4), fbm(p, 9, 5, .6), fbm(p * .5 + p0 * .5, 60, 4, .6)
y = p0[:, 1]; deg = np.degrees(np.arcsin(y))
belt = .10 * np.exp(-((deg - 6) / 7) ** 2) + .10 * np.exp(-((np.abs(deg) - 52) / 17) ** 2) - .09 * np.exp(-((np.abs(deg) - 24) / 9) ** 2)
eye = sum(np.exp((p0 @ c - 1) / (r * r / 3)) * .10 for c, r, g in C)
x = broad * .46 + mid * .40 + fine * .14 + belt + np.minimum(eye, .16)
o = np.clip((x - .515) / .20, 0, 1) ** 1.25 * (.55 + .75 * fine)
Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8).reshape(H, W)).save('public/sky/clouds.jpg', quality=84)
print('cover', o.mean())
