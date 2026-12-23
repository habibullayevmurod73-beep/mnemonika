"""Barg shodasi, archa shoxi, o't tupi — shaffof fonli, rang + normal"""
from texlib import *
import sys
N = 2048; F = 1024
class Cv:
    def __init__(s): s.c = Image.new('RGB', (N, N), (60, 80, 36)); s.a = Image.new('L', (N, N), 0); s.n = Image.new('RGB', (N, N), (128, 128, 255)); s.dc, s.da, s.dn = ImageDraw.Draw(s.c), ImageDraw.Draw(s.a), ImageDraw.Draw(s.n)
    def poly(s, p, col, nn): p = [tuple(q) for q in p]; s.dc.polygon(p, fill=tuple(int(v) for v in np.clip(col, 0, 255))); s.da.polygon(p, fill=255); s.dn.polygon(p, fill=tuple(int(v) for v in np.clip(np.array(nn) * 127 + 128, 0, 255)))
    def line(s, p, col, w, both=True):
        p = [tuple(q) for q in p]; s.dc.line(p, fill=tuple(int(v) for v in np.clip(col, 0, 255)), width=int(w), joint='curve')
        if both: s.da.line(p, fill=255, width=int(w)); s.dn.line(p, fill=(128, 128, 255), width=int(w))
    def out(s, name, bark=None, size=F, sh=True):
        A = np.asarray(s.a) / 255.; C = np.asarray(s.c) / 255.; W = np.asarray(s.n) / 255.
        if bark is not None: B = np.asarray(Image.open(os.path.join(OUT, bark + '_c.webp')).resize((160, N))) / 255.; C = C.copy(); C[:, -160:] = B; A = A.copy(); A[:, -160:] = 1; W = W.copy(); W[:, -160:] = np.asarray(Image.open(os.path.join(OUT, bark + '_n.webp')).resize((160, N))) / 255.
        ims = lambda a: np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((size, size), Image.BOX)) for i in range(3)], -1)
        a1 = np.asarray(Image.fromarray(A.astype(np.float32)).resize((size, size), Image.BOX)); C = ims(C * A[..., None]) / np.maximum(a1, 1e-3)[..., None]; W = ims(W * A[..., None]) / np.maximum(a1, 1e-3)[..., None]
        # rangni shaffof joyga yoyish (mip chetlari oqarmasin)
        m = (a1 > .02).astype(float); C *= m[..., None]; W *= m[..., None]; acc, aw, am = C.copy(), W.copy(), m.copy()
        for q in (2, 5, 12, 40, 160):
            k = blur(m, q); f = np.stack([blur(C[..., i], q) for i in range(3)], -1) / np.maximum(k, 1e-4)[..., None]; g = np.stack([blur(W[..., i], q) for i in range(3)], -1) / np.maximum(k, 1e-4)[..., None]; t = (am < .5) & (k > .01); acc[t] = f[t]; aw[t] = g[t]; am[t] = 1
        Image.fromarray(np.dstack([u8(acc), u8(a1)]), 'RGBA').save(os.path.join(OUT, name + '_c.webp'), quality=92, exact=True, method=4); Image.fromarray(u8(aw)).save(os.path.join(OUT, name + '_n.webp'), quality=90)
        bg = np.ones((size, size, 3)) * .72; SHEET.append((name, Image.fromarray(u8(mix(bg, acc, a1))))); print(name, (a1 > .5).mean())
def leaf(cv, x, y, a, L, col, r, wid=.62, ser=9):
    """bitta barg: ikki yarmi turlicha yoritilgan, tomirli, arrasimon chetli"""
    d = np.array([np.cos(a), np.sin(a)]); q = np.array([-d[1], d[0]]); p0 = np.array([x, y]); t = np.linspace(0, 1, ser * 2 + 1); w = np.sin(np.pi * t ** .78) ** .9 * L * wid * .5; w[1::2] *= .90; bend = (r.random() - .5) * .35; mid = [p0 + d * L * u + q * bend * L * u * u for u in t]; fold = .25 + .35 * r.random(); tilt = (r.random(2) - .5) * .9
    for sd, k in ((1, 1.10), (-1, .86)):
        pp = [m + q * ww * sd for m, ww in zip(mid, w)]; nn = np.array([-q[0] * sd * fold + tilt[0], q[1] * sd * fold + tilt[1], 1.]); nn /= np.linalg.norm(nn); cv.poly(pp + mid[::-1], col * k, nn)
        for u in range(3, len(t) - 3, 3): cv.line([mid[u], mid[u + 1] * .3 + pp[u + 1] * .7], col * k * 1.14, 1, False)
    cv.line(mid, col * 1.32, max(1, L / 26), False)
def lcol(r, base, dep): return np.array(base) * (.74 + .42 * r.random()) * (.46 + .6 * dep) * np.array([1 + (r.random() - .5) * .28, 1, 1 + (r.random() - .5) * .2])
def branchy(name, seed, base, bark, Lm, nt, wid=.62):
    r = np.random.default_rng(seed); cv = Cv(); W0 = N * .91; cx = W0 / 2; tw = []
    def grow(x, y, a, L, w, d):
        n = 7; p = [np.array([x, y])]; 
        for i in range(n): a += (r.random() - .5) * .22; p.append(p[-1] + np.array([np.cos(a), np.sin(a)]) * L / n)
        tw.append((p, w, d))
        if d < 2:
            for i in range(1, n + 1):
                for s in (-1, 1):
                    if r.random() < (.95 if d == 0 else .62): grow(*p[i], a + s * (.55 + r.random() * .5), L * (.34 + .24 * r.random()) * (1.18 - i / n * .55), w * .5, d + 1)
    grow(cx, N * .985, -np.pi / 2, N * .80, 15, 0); 
    for p, w, d in tw: cv.line(p, np.array([84, 66, 46]) * (.8 + .2 * d), max(2, w))
    lv = []
    for p, w, d in tw:
        for i in range(1 if d else 3, len(p)):
            for _ in range(nt if d else 1): s = r.choice((-1, 1)); dr = p[i] - p[i - 1]; lv.append((p[i] - dr * r.random(), np.arctan2(dr[1], dr[0]) + s * (.35 + r.random() * .95)))
    r.shuffle(lv); m = len(lv)
    for k, (p, a) in enumerate(lv):
        L = Lm * (.7 + .5 * r.random()); e = p + np.array([np.cos(a), np.sin(a)]) * L
        if 10 < min(p[0], e[0]) and max(p[0], e[0]) < W0 - 14 and 8 < min(p[1], e[1]): leaf(cv, *p, a, L, lcol(r, base, k / m), r, wid)
    cv.out(name, bark)
branchy('leaf', 11, (96, 126, 50), 'bark', 104, 2)
def twigs(name, seed):
    # qishki yalang'och shox
    r = np.random.default_rng(seed); cv = Cv(); W0 = N * .91; out = []
    def grow(x, y, a, L, w, d):
        n = 8; p = [np.array([x, y])]
        for i in range(n): a += (r.random() - .5) * .30; p.append(p[-1] + np.array([np.cos(a), np.sin(a)]) * L / n)
        out.append((p, w, d))
        if d < 4:
            for i in range(1, n + 1):
                for s in (-1, 1):
                    if r.random() < (.85, .50, .34, .12)[d]: grow(*p[i], a + s * (.45 + r.random() * .5), L * (.40 + .26 * r.random()) * (1.2 - i / n * .6), max(w * .55, 2), d + 1)
    grow(W0 / 2, N * .985, -np.pi / 2, N * .72, 22, 0); out.sort(key=lambda t: -t[2])
    for p, w, d in out:
        if min(q[0] for q in p) > 8 and max(q[0] for q in p) < W0 - 14: c = np.array([104, 88, 72]) * (.8 + .3 * r.random()); cv.line(p, c * .72, max(4, w)); cv.line([q - np.array([1.2, 0]) for q in p], c * 1.15, max(2, w * .4), False)
    cv.out(name, 'bark')
twigs('twig', 14)
branchy('bush', 12, (104, 128, 58), 'bark', 74, 3, .5)
# archa shoxi
r = np.random.default_rng(21); cv = Cv(); W0 = N * .91; tw = []
def tgrow(x, y, a, L, w, d):
    n = 10; p = [np.array([x, y])]
    for i in range(n): a += (r.random() - .5) * .10; p.append(p[-1] + np.array([np.cos(a), np.sin(a)]) * L / n)
    tw.append((p, w, d))
    if d < 2:
        for i in range(1, n):
            for s in (-1, 1):
                if r.random() < (1 if d == 0 else .8): tgrow(*p[i], a + s * (.72 + r.random() * .22), L * ((.47 if d == 0 else .36) * (1.12 - i / n) + .05) * (.85 + .3 * r.random()), w * .55, d + 1)
tgrow(W0 / 2, N * .985, -np.pi / 2, N * .90, 15, 0)
tw.sort(key=lambda t: -t[2])
for p, w, d in tw:
    cv.line(p, np.array([88, 64, 42]), max(2, w)); seg = np.linalg.norm(p[-1] - p[0]); m = int(seg / 3.0)
    for k in range(m * 2):
        u = r.random() * (len(p) - 1); i = int(u); q = p[i] + (p[i + 1] - p[i]) * (u - i); dr = p[i + 1] - p[i]; a = np.arctan2(dr[1], dr[0]) + (1 if k % 2 else -1) * (.35 + r.random() * .55); L = 26 + r.random() * 24; e = q + np.array([np.cos(a), np.sin(a)]) * L; tip = u / (len(p) - 1); c = np.array([74, 92, 50]) * (.55 + .65 * r.random()) * (.72 + .42 * tip) + np.array([22, 22, 6]) * tip
        if max(q[0], e[0]) < W0 - 12: cv.line([q, e], c, 4 if r.random() < .5 else 3)
cv.out('pine', 'barkp')
# o't tupi: egilgan yaproqlar, boshoqlar
r = np.random.default_rng(31); cv = Cv(); K = 170
for k in range(K):
    t = k / K; x = N * (.5 + (r.random() - .5) * .62); H = N * (.32 + .62 * r.random() ** 1.3) * (1 - abs(x / N - .5) * .7); b = (r.random() - .5) * 1.1 + (x / N - .5) * 1.1; w = 9 + r.random() * 13; dead = r.random() < .16; c = (np.array([178, 160, 104]) if dead else np.array([92 + 34 * r.random(), 124 + 26 * r.random(), 52])) * (.5 + .6 * t); u = np.linspace(0, 1, 19); mid = [np.array([x + b * H * .62 * q * q, N - H * (q - .16 * abs(b) * q ** 3)]) for q in u]; ww = w * (1 - u ** 2.2) + .6
    for i in range(18):
        g = .55 + .62 * u[i]
        for sd, kk in ((1, 1.08), (-1, .84)): cv.poly([mid[i], mid[i + 1], mid[i + 1] + [ww[i + 1] * sd, 0], mid[i] + [ww[i] * sd, 0]], c * g * kk, (sd * .35, .1, .9))
    if r.random() < .10:
        for q in range(26): e = mid[-1] + np.array([(r.random() - .5) * 26, -q * 6.]); cv.line([mid[-1] + [0, -q * 6.], e], np.array([190, 168, 112]) * (.8 + .3 * r.random()), 5)
cv.out('tuft', None, 512)
sheet(sys.argv[1], 2, 700)
