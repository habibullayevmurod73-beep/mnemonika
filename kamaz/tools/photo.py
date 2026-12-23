"""Foto-teksturalar (Poly Haven, CC0) -> o'yin formati: _c rang, _n normal (GL), _m (R balandlik, G xiralik, B soya).
Ishlatish: python photo.py <manba papkasi> [nomlar]. Rang o'rtachasi oldingi to'plamga moslanadi (material ranglari buzilmasin)."""
import sys, os, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex')
# nom: (o'lcham, rangni moslash 0..1, tekislash 0..1, AO kuchi)
SET = {'grass': (2048, .75, .5, 1.1), 'dirt': (2048, .8, .55, 1), 'mud': (2048, .7, .4, 1), 'rock': (2048, .85, .35, 1.2), 'gravel': (2048, .8, .5, 1.2), 'concrete': (2048, .9, .5, 1),
  'sand': (2048, .9, .6, 1), 'soil': (2048, .8, .45, 1.2), 'clay': (2048, .8, .5, 1.1), 'asphalt': (2048, .8, .6, 1), 'rust': (1024, .6, .3, 1), 'leather': (1024, 1, .5, 1), 'fabric': (1024, 1, .6, 1),
  'bark': (1024, .95, .4, 1.2), 'barkp': (1024, .7, .4, 1.2), 'wood': (1024, .85, .4, 1.1), 'plaster': (2048, 1, .5, 1), 'brick': (2048, .5, .4, 1.1), 'tile': (1024, 1, .4, 1.1), 'metalroof': (1024, 1, .5, 1)}
def blur(a, s):
    n = a.shape[0]; f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]); g = np.exp(-2 * (np.pi * f * s) ** 2)
    return np.fft.irfft2(np.fft.rfft2(a, axes=(0, 1)) * (g[..., None] if a.ndim == 3 else g), s=a.shape[:2], axes=(0, 1))
def rd(p, n, m='RGB'):
    I = Image.open(p)
    if m == 'L' and I.mode.startswith('I'): I = Image.fromarray((np.asarray(I) / 256).astype(np.uint8))
    I = I.convert(m); I = I if I.size == (n, n) else I.resize((n, n), Image.LANCZOS); return np.asarray(I).astype(np.float32) / 255
u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
def one(a):
    src, k = a; n, cm, fl, ak = SET[k]; c = rd(f'{src}/{k}_Diffuse.jpg', n) ** 2.2
    if k in ('leather', 'fabric', 'metalroof'): c = np.repeat(c.mean(-1, keepdims=True), 3, -1)
    if k in ('concrete', 'leather', 'fabric', 'clay'): c = c.mean((0, 1)) + (c - c.mean((0, 1))) * .55
    lo = blur(c, n / 7); c = c * (c.mean((0, 1)) / np.maximum(lo, 1e-3)) ** fl
    ref = os.path.join(src, '..', 'old', k + '_c.webp'); r = (np.asarray(Image.open(ref).convert('RGB')) / 255.) ** 2.2; t = r.mean((0, 1)); m = c.mean((0, 1)); c = c * (t / m) ** cm
    if cm >= .999: c = c * (t / c.mean((0, 1)))
    N = rd(f'{src}/{k}_nor_gl.jpg', n); q = lambda s, d: rd(f'{src}/{k}_{s}.jpg', n, 'L') if os.path.exists(f'{src}/{k}_{s}.jpg') else np.full((n, n), d, np.float32)
    H = q('Displacement', .5); A = q('AO', 1.) ** ak; R = q('Rough', .8); a0, a1 = np.percentile(H, .5), np.percentile(H, 99.5); H = np.clip((H - a0) / (a1 - a0 + 1e-4), 0, 1)
    if k == 'metalroof': H = H * 0 + .6
    if k == 'wood': c, H, R, A, N = (np.rot90(x) for x in (c, H, R, A, N)); N = np.stack([1 - N[..., 1], N[..., 0], N[..., 2]], -1)   # tola gorizontal
    for s, im, ql in (('c', u8(np.clip(c, 0, 1) ** (1 / 2.2)), 86), ('n', u8(N), 88), ('m', u8(np.stack([H, R, A], -1)), 84)): Image.fromarray(im).save(f'{OUT}/{k}_{s}.webp', quality=ql, method=4)
    return k, [round(float(v), 2) for v in m], [round(float(v), 2) for v in t], round(float(R.mean()), 2)
def wear(src):
    """R chang/dog', G ko'chgan bo'yoq va tirnalish, B zang: haqiqiy yemirilgan bo'yoq suratlaridan"""
    n = 1024; a = rd(f'{src}/w1_Diffuse.jpg', n); b = rd(f'{src}/w2_Diffuse.jpg', n); d = rd(f'{src}/concrete_Diffuse.jpg', n, 'L')
    f = lambda x, lo=1, hi=99: np.clip((x - np.percentile(x, lo)) / (np.percentile(x, hi) - np.percentile(x, lo)), 0, 1)
    paint = f(a.mean(-1) - .5 * blur(a.mean(-1), n / 6)); rust = f(b[..., 0] - b[..., 2] - .4 * blur(b[..., 0] - b[..., 2], n / 5)); dust = f(d - .6 * blur(d, n / 6))
    old = np.asarray(Image.open(os.path.join(src, '..', 'old', 'wear_c.webp')).convert('RGB')) / 255.
    def match(x, y): o = np.argsort(x, None); z = np.empty(x.size); z[o] = np.sort(y, None); return z.reshape(x.shape)   # taqsimot oldingidek — shader chegaralari o'zgarmaydi
    C = np.stack([match(dust, old[..., 0]), match(1 - paint, old[..., 1]), match(rust, old[..., 2])], -1); Image.fromarray(u8(C)).save(f'{OUT}/wear_c.webp', quality=92, method=4); return 'wear'
if __name__ == '__main__':
    src = sys.argv[1]; names = sys.argv[2:] or list(SET)
    with ProcessPoolExecutor(6) as p:
        w = p.submit(wear, src) if 'wear' in names or len(sys.argv) < 3 else None
        for r in p.map(one, [(src, k) for k in names if k in SET]): print(r, flush=True)
        if w: print(w.result())
