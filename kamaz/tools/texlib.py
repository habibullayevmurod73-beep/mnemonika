"""Tekstura yasash yordamchilari: hammasi takrorlanadigan (choksiz), avval balandlik, keyin rang/normal/yaltiroqlik."""
import numpy as np
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex')
S = 1024
def fr(n=S):
    f = np.fft.fftfreq(n) * n; r = np.fft.rfftfreq(n) * n; return np.hypot(f[:, None], r[None, :])
_F = {}
def FR(n):
    if n not in _F: _F[n] = fr(n)
    return _F[n]
def noise(seed, beta=1.0, lo=1, hi=512, n=S, ax=1.0, ay=1.0):
    """Spektral shovqin (o'rtacha 0, og'ish 1). beta katta — silliqroq; ax/ay — cho'zilish"""
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((n, n)))
    fy = np.fft.fftfreq(n) * n * ay; fx = np.fft.rfftfreq(n) * n * ax; q = np.hypot(fy[:, None], fx[None, :])
    a = np.where(q > 0, np.maximum(q, 1e-3) ** -beta, 0) * (1 / (1 + (lo / np.maximum(q, 1e-3)) ** 6)) * np.exp(-(q / hi) ** 4)
    o = np.fft.irfft2(f * a, s=(n, n)); return (o - o.mean()) / (o.std() + 1e-9)
def blur(h, s):
    n = h.shape[0]; q = FR(n); return np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (np.pi * q * s / n) ** 2), s=h.shape)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def n01(h, p=0.5): a, b = np.percentile(h, p), np.percentile(h, 100 - p); return np.clip((h - a) / (b - a + 1e-9), 0, 1)
def warp(h, dx, dy):
    n = h.shape[0]; y, x = np.mgrid[0:n, 0:n].astype(np.float64); x = x + dx; y = y + dy
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    if h.ndim == 3: fx = fx[..., None]; fy = fy[..., None]
    g = lambda a, b: h[b % n, a % n]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
def worley(c, seed, n=S, jit=0.95, cy=None):
    cy = cy or c; r = np.random.default_rng(seed); px = r.random((cy, c)) * jit + (1 - jit) / 2; py = r.random((cy, c)) * jit + (1 - jit) / 2
    y, x = np.mgrid[0:n, 0:n]; u = x / n * c; v = y / n * cy; iu = u.astype(int); iv = v.astype(int)
    f1 = np.full((n, n), 9.0); f2 = f1.copy(); ID = np.zeros((n, n), int)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a = (iu + i) % c; b = (iv + j) % cy; d = np.hypot(iu + i + px[b, a] - u, iv + j + py[b, a] - v); m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); ID = np.where(m, b * c + a, ID); f1 = np.where(m, d, f1)
    return f1, f2, ID
def stones(H, cnt, rmin, rmax, seed, embed=0.35, flat=0.75, C=None, col=None, pw=2.0, planes=9, roundk=0.0, idm=None):
    """Ko'p qirrali toshlarni ustma-ust tashlaydi. H o'zgaradi; C — rang (H,W,3); col(rng) — tosh rangi"""
    n = H.shape[0]; r = np.random.default_rng(seed)
    for k in range(cnt):
        R = rmin + (rmax - rmin) * r.random() ** pw; w = int(np.ceil(R * 1.35)); cx, cy = r.random(2) * n; ix, iy = int(cx), int(cy)
        g = np.arange(-w, w + 1); X = g[None, :] - (cx - ix); Y = g[:, None] - (cy - iy); a = r.random() * 6.283; el = 0.65 + r.random() * 0.35
        x = (X * np.cos(a) + Y * np.sin(a)); y = (-X * np.sin(a) + Y * np.cos(a)) / el
        ph = (np.arange(planes) + r.random(planes) * 0.8) / planes * 6.283; th = 0.75 + r.random(planes) * 0.65; d = R * (0.72 + r.random(planes) * 0.28)
        z = R * flat * (0.62 + 0.3 * r.random()) - (x * (r.random() - .5) + y * (r.random() - .5)) * 0.35
        for i in range(planes): z = np.minimum(z, (d[i] - (np.cos(ph[i]) * x + np.sin(ph[i]) * y) * np.sin(th[i])) / np.cos(th[i]) * flat)
        if roundk: q = 1 - (x * x + y * y) / (R * R); z = z * (1 - roundk) + roundk * R * flat * np.sqrt(np.maximum(q, 0)) * 0.8 - np.where(q < 0, R * roundk, 0)
        ys = (iy + g) % n; xs = (ix + g) % n; I = np.ix_(ys, xs); base = H[iy % n, ix % n] * 0.6 + H[I].mean() * 0.4 - R * embed; t = base + z; m = (z > 0) & (t > H[I]); h = H[I]; h[m] = t[m]; H[I] = h
        if C is not None: c = C[I]; c[m] = col(r); C[I] = c
        if idm is not None: c = idm[I]; c[m] = k + 1; idm[I] = c
    return H
def ao(h, s=1.0, sc=(3, 8, 24)):
    o = 0
    for k, q in enumerate(sc): o = o + np.clip((blur(h, q) - h) / q, 0, 3) * (0.55, 0.6, 0.6)[k % 3]
    return np.clip(1 - o * s, 0.08, 1)
def nrm(h, k=1.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, dy / l, 1 / l], -1)   # GL: y yuqoriga
def u8(a): return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
def rgb(*c): return np.array(c, float) / 255
def mix(a, b, t): t = t[..., None] if np.ndim(t) == 2 else t; return a * (1 - t) + b * t
SHEET = []
def lit(c, N, A, rough=None):
    L = np.array([-0.55, 0.5, 0.67]); L /= np.linalg.norm(L); d = np.clip((N * L).sum(-1), 0, 1); hv = L + np.array([0, 0, 1]); hv /= np.linalg.norm(hv); s = np.clip((N * hv).sum(-1), 0, 1) ** 40 * (0 if rough is None else (1 - rough) * 0.7)
    lin = np.clip(c, 0, 1) ** 2.2; o = lin * (d[..., None] * 2.0 + 0.45 * A[..., None]) + s[..., None]; return np.clip(o, 0, 1) ** (1 / 2.2)
def save(name, c, h, k, rough, a=None, size=None, q=90, metal=None):
    """name_c (rang), name_n (normal), name_m (R=balandlik, G=xiralik, B=AO)"""
    A = ao(h) if a is None else a; N = nrm(h, k); n = c.shape[0]; rough = np.broadcast_to(rough, (n, n)); H = n01(h, 0.05)
    ims = [('c', u8(c)), ('n', u8(N * 0.5 + 0.5)), ('m', u8(np.stack([H if metal is None else metal, rough, A], -1)))]
    for s, im in ims:
        I = Image.fromarray(im); I = I.resize((size, size), Image.LANCZOS) if size else I; I.save(os.path.join(OUT, f'{name}_{s}.webp'), quality=q if s != 'n' else 92, method=4)
    p = Image.fromarray(u8(lit(c, N, A, rough))).resize((512, 512), Image.LANCZOS); SHEET.append((name, p)); print(name, flush=True)
def sheet(f, cols=4, cell=440):
    r = (len(SHEET) + cols - 1) // cols; I = Image.new('RGB', (cols * cell, r * cell))
    for i, (n, p) in enumerate(SHEET): p = p.resize((cell - 4, cell - 4)); ImageDraw.Draw(p).text((6, 6), n, fill=(255, 0, 0)); I.paste(p, (i % cols * cell, i // cols * cell))
    I.save(f, quality=90)
