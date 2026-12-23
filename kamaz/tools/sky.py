"""Osmon: Poly Haven HDRI (CC0) -> tex/sky_*.webp. Kod: v = (L/LM)^(1/2.4), faqat yuqori yarim (-4..90 daraja), quyosh diski cheklangan."""
import sys, os, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex'); LM = 6.; EL = -4.
def hdr(p):
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = [int(x) for x in b[i:j].split()[1::2]]; d = np.frombuffer(b, np.uint8); o = j + 1; out = np.empty((h, w, 4), np.uint8)
    for y in range(h):
        o += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[o]); o += 1
                if n > 128: out[y, x:x + n - 128, c] = d[o]; o += 1; x += n - 128
                else: out[y, x:x + n, c] = d[o:o + n]; o += n; x += n
    e = out[..., 3].astype(np.float32); return out[..., :3].astype(np.float32) * np.where(e > 0, np.exp2(e - 136), 0)[..., None]
def rs(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((w, h), Image.BICUBIC)) for c in range(3)], -1)
def go(a):
    name, f, W, hi = a; L = hdr(f); h, w = L.shape[:2]; Y = L @ np.array([.21, .72, .07], np.float32)
    k = np.exp(-((np.arange(w) - w / 2) ** 2) / 200); top = Y[:h // 2]; sy, sx = np.unravel_index(np.argmax(np.where(top > np.percentile(top, 99.99), top, 0)), top.shape); az = sx / w * 360; el = 90 - sy / h * 180
    up = Y[int(h * .15):int(h * .47)]; ex = {'day': .62, 'over': .55, 'set': .42, 'clear': .5, 'night': .02}[name] / np.median(up); L = L * ex; H2 = int(round(W / 2 * (90 - EL) / 180)); Hf = W // 2
    if hi:
        T = Image.open(hi).convert('RGB').resize((W, Hf), Image.LANCZOS); T = (np.asarray(T).astype(np.float32) / 255) ** 2.2; lo = np.stack([np.asarray(Image.fromarray(T[..., c]).resize((w, h), Image.BOX)) for c in range(3)], -1); R = rs(np.minimum(L, 40) / (lo + .02), W, Hf); X = np.maximum(R * (T + .02), 0)
    else: X = np.maximum(rs(np.minimum(L, 40), W, Hf), 0)
    X = X[:H2]; X = X / (1 + np.maximum(X.max(-1, keepdims=True) - 3, 0) / 6); v = np.clip(X / LM, 0, 1) ** (1 / 2.4); v = v * 255 + np.random.default_rng(1).uniform(0, 1, X.shape[:2])[..., None]
    Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).save(f'{OUT}/sky_{name}.webp', quality=90, method=3); return name, X.shape, 'quyosh az/el', round(az, 1), round(el, 1), 'ko`rsatkich', [round(float(q), 2) for q in np.median(X, (0, 1))]
s = sys.argv[1]; J = [('day', s + '/kloofendal_48d_partly_cloudy_puresky.hdr', 8192, s + '/day_tm.jpg'), ('over', s + '/kloofendal_overcast_puresky.hdr', 2048, None), ('set', s + '/belfast_sunset_puresky.hdr', 2048, None), ('night', s + '/qwantani_night_puresky.hdr', 2048, None)]
with ThreadPoolExecutor(4) as p:
    for r in p.map(go, J): print(r)
