from texlib import *
import sys
only = sys.argv[2:]
def want(n): return n in only or not only
fine = noise(1, 0.15, 60, 480); med = noise(2, 0.9, 8, 200); big = noise(3, 1.4, 1, 24); Y, X = np.mgrid[0:S, 0:S]
def lines(n, seed, lmin, lmax, ang=None, w=1, curve=.15, sz=S, pw=1):
    r = np.random.default_rng(seed); I = Image.new('L', (sz, sz), 0); D = ImageDraw.Draw(I)
    for _ in range(n):
        x, y = r.random(2) * sz; a = r.random() * 6.283 if ang is None else ang + (r.random() - .5) * .3; L = lmin + (lmax - lmin) * r.random() ** 2.5; v = int(60 + 195 * r.random() ** pw); b = (r.random() - .5) * curve; p = [(x + np.cos(a + b * t) * L * t, y + np.sin(a + b * t) * L * t) for t in (0, .3, .6, 1)]
        for ox in (-sz, 0, sz):
            for oy in (-sz, 0, sz):
                if -L < x + ox < sz + L and -L < y + oy < sz + L: D.line([(u + ox, q + oy) for u, q in p], fill=v, width=w)
    return np.asarray(I) / 255.
if want('wear'):
    # R — chang/kir, G — urilib ko'chgan bo'yoq va tirnalish, B — zang; normal: mayda "apelsin po'stlog'i", ezilish, ko'chgan chet
    dust = n01(noise(200, 1.15, 2, 300) + .35 * noise(201, .5, 30, 400)); chip = ss(1.75, 2.0, noise(202, .95, 8, 300) + .55 * noise(203, 1.4, 1, 10)); sc = lines(420, 204, 10, 190); sc2 = lines(1500, 205, 4, 60, pw=2) * .55
    G = np.clip(chip + np.maximum(sc, sc2) * .55, 0, 1); rust = np.clip(ss(1.0, 2.4, noise(202, .95, 8, 300) + .55 * noise(203, 1.4, 1, 10) + .3 * med), 0, 1); H = noise(206, .5, 90, 260) * .06 + noise(207, 1.8, 2, 14) * 1.5 - blur(chip, .8) * 1.5 - sc * .35
    C = np.stack([dust, G, rust], -1); save('wear', C, H, 1, .5)
if want('steel'):
    d = lines(9000, 210, 20, 260, w=1, curve=.3, pw=2); C = mix(rgb(132, 134, 136), rgb(178, 178, 176), n01(noise(211, 1, 2, 200))); C = C * (1 + (d - .3) * .16 + fine * .03)[..., None]; ru = ss(.9, 2.2, noise(212, 1, 5, 300) + .4 * big); C = mix(C, mix(rgb(104, 62, 36), rgb(150, 92, 52), n01(fine + med)), ru * .75); H = -d * .7 + noise(213, .8, 20, 300) * .3 + ru * fine * .5
    save('steel', C, H, .7, np.clip(.36 + .1 * n01(med) + ru * .45 - d * .06, .1, 1))
if want('rust'):
    k = n01(noise(220, .95, 3, 400)); C = mix(rgb(74, 42, 26), rgb(158, 92, 48), k); C = mix(C, rgb(188, 122, 66), ss(.7, 1, k) * .6); C = mix(C, rgb(66, 58, 54), ss(.6, 2, noise(221, 1.2, 2, 100)) * .7); C = C * (1 + fine * .09)[..., None]; f1, f2, _ = worley(26, 222); H = k * 4 + fine * .6 + noise(223, .6, 40, 400) * .8; save('rust', C, H, .8, .86)
if want('rubber'):
    C = np.ones((S, S, 3)) * rgb(38, 37, 36); C = mix(C, rgb(98, 88, 74), n01(noise(230, 1.1, 2, 300)) ** 2.2 * .55); C = C * (1 + fine * .09)[..., None]; H = noise(231, .6, 60, 400) * .3 - lines(500, 232, 6, 40) * .8; save('rubber', C, H, .8, np.clip(.8 + .07 * med, .5, 1))
if want('leather'):
    f1, f2, ID = worley(64, 240); wx = noise(241, 1, 10, 120) * 3; e = warp(f2 - f1, wx, np.roll(wx, 99, 0)); w = lines(70, 242, 80, 420, w=2, curve=1.2); H = ss(0, .35, e) * 2.4 + noise(243, .4, 100, 400) * .16 - blur(w, 1.6) * 2.2; C = np.ones((S, S, 3)) * .80 * (.80 + .16 * ss(0, .35, e) + .05 * med + .03 * big)[..., None]; save('leather', C, H, .8, np.clip(.58 - .14 * ss(.1, .4, e) + .06 * med, .2, 1))
if want('plastic'):
    f1, f2, _ = worley(110, 250); H = ss(.0, .5, f2 - f1) * 1.3 + noise(251, .5, 80, 300) * .25; C = np.ones((S, S, 3)) * .82 * (1 + .03 * med + .05 * (ss(0, .5, f2 - f1) - .5) + .04 * big)[..., None]; s = lines(200, 252, 10, 120, pw=2); C = mix(C, C * 1.25, s * .4); save('plastic', C, H - s * .4, .7, np.clip(.62 + .08 * med - .1 * s, .2, 1))
if want('fabric'):
    P = S / 64; u = X / P; v = Y / P; k = (np.floor(u + np.floor(v)) % 4) < 2; a = np.abs(np.sin(u * np.pi)); b = np.abs(np.sin(v * np.pi)); H = np.where(k, a * 1.5 + b * .5, b * 1.5 + a * .5) * 1.5 + noise(260, .3, 100, 480) * .35; C = np.ones((S, S, 3)) * .78 * (.66 + .16 * H / 3 + .10 * np.where(k, 1, 0) + .05 * fine + .05 * big)[..., None] * 1.15; f = lines(1600, 261, 4, 18); C = mix(C, C * 1.35, f * .5); save('fabric', C, H, .9, .96)
if want('bark'):
    # eman/terak: uzunchoq chuqur yoriqlar
    wx = noise(270, 1.3, 2, 60) * 16; f1, f2, ID = worley(13, 271, cy=5); e = warp(f2 - f1, wx, wx * .5); f1b, f2b, _ = worley(34, 272, cy=14); e2 = warp(f2b - f1b, wx, np.roll(wx, 77, 0)); H = ss(0, .42, e) * 13 + ss(0, .35, e2) * 4 + noise(273, .9, 4, 400, ax=1, ay=4) * 1.8 + fine * .4
    C = mix(rgb(58, 46, 36), rgb(136, 118, 98), n01(blur(H, 1) + med * 1.2)); C = mix(C, rgb(112, 120, 82), ss(1.1, 2.2, noise(274, 1, 4, 100)) * .45); C = C * (1 + fine * .07)[..., None]; save('bark', C, H, .8, .95)
if want('barkp'):
    # qarag'ay/archa: qizg'ish tangachalar
    wx = noise(280, 1.2, 3, 80) * 9; f1, f2, ID = worley(16, 281, cy=11); e = warp(f2 - f1, wx, np.roll(wx, 50, 1)); t = np.random.default_rng(282).random(ID.max() + 1); lv = t[warp(ID.astype(float), np.round(wx), np.round(np.roll(wx, 50, 1))).round().astype(int) % len(t)]; H = ss(0, .22, e) * (5 + 6 * lv) + noise(283, .9, 6, 400, ay=.5) * 1.5 + fine * .4; C = mix(rgb(54, 38, 29), mix(rgb(118, 78, 54), rgb(142, 112, 88), lv), ss(0, .25, e)); C = C * (1 + fine * .07 + med * .05)[..., None]; save('barkp', C, H, .8, .95)
if want('wood'):
    # 6 ta taxta, tolalar X bo'ylab
    n = 6; b = (Y * n // S); r = np.random.default_rng(290); C = np.zeros((S, S, 3)); H = np.zeros((S, S)); wv = noise(291, 1.6, 1, 20, ax=3.5, ay=1) 
    for i in range(n):
        m = b == i; g = noise(292 + i, 1.0, 3, 400, ax=14, ay=1); ring = np.sin((Y / S * 46 + wv * 1.6 + r.random() * 9 + g * .25) * 6.283 / 2.1); k = .80 + .32 * r.random(); c = mix(rgb(134, 98, 62), rgb(186, 146, 98), n01(ring + g * .8)) * k; C[m] = c[m]; H[m] = (g * .5 + ring * .35 + r.random() * .8)[m]
    ed = np.minimum(Y % (S / n), S / n - Y % (S / n)); q = 1 - ss(0, 4, ed); H -= q * 5; C = mix(C, C * .3, q); C = C * (1 + fine * .03)[..., None]; gr = ss(.2, 2.2, noise(299, 1.2, 1, 60)); C = mix(C, rgb(128, 122, 112), gr * .45); save('wood', C, H, .7, .82)
if want('plaster'):
    H = noise(300, .7, 20, 300) * .9 + noise(301, 1.4, 2, 40) * 1.1 + fine * .3; C = np.ones((S, S, 3)) * rgb(226, 223, 216); C = C * (1 + noise(302, 1.2, 1, 80) * .035 + fine * .02)[..., None]; dr = ss(.5, 2.4, noise(303, 1.0, 2, 300, ax=1, ay=11)); C = mix(C, rgb(150, 142, 128), dr * .35); f1, f2, _ = worley(4, 304); wx = noise(305, 1.1, 3, 160) * 22; e = warp(f2 - f1, wx, np.roll(wx, 222, 0)); ck = (1 - ss(0, .005, e)) * ss(.7, 1.3, noise(306, 1.4, 1, 6)); H -= ck * 2.5; C = mix(C, C * .55, ck); save('plaster', C, H, .8, .92)
if want('brick'):
    n, m = 8, 24   # 8 x 24 g'isht; 2 m x 1.8 m
    wx = noise(310, 1, 10, 200) * 1.6; wy = noise(311, 1, 10, 200) * 1.6; row = np.floor((Y + wy) / S * m); u = ((X + wx) / S * n + (row % 2) * .5); col = np.floor(u) % n; fu = (u % 1) * S / n; fv = ((Y + wy) / S * m % 1) * S / m; e = np.minimum(np.minimum(fu, S / n - fu), np.minimum(fv, S / m - fv)); k = ss(2.0, 5.2, e + med * .5); r = np.random.default_rng(312); t = r.random((m, n)); q = r.random((m, n)); ri, ci = row.astype(int) % m, col.astype(int); T_ = t[ri, ci]; Q_ = q[ri, ci]
    bc = mix(rgb(146, 84, 58), rgb(190, 126, 88), T_); bc = mix(bc, rgb(104, 62, 50), ss(.86, .9, Q_) * .7); bc = bc * (1 + noise(313, .7, 20, 400) * .10 + fine * .07)[..., None]; mo = rgb(172, 164, 150) * (1 + noise(314, .5, 40, 400) * .07)[..., None]; C = mix(mo, bc, k); C = mix(C, rgb(196, 190, 180), ss(1.2, 2.4, noise(315, 1.1, 2, 100)) * .4); H = k * 6 + k * (T_ - .5) * 1.6 + noise(316, .6, 30, 400) * (.6 + .5 * k); save('brick', C, H, .8, .93)
if want('tile'):
    n = 10; wx = noise(320, 1, 8, 150) * .8; u, v = (X + wx) / S * n, (Y + np.roll(wx, 99, 0)) / S * n; a = np.minimum((u % 1), 1 - (u % 1)) * S / n; b = np.minimum((v % 1), 1 - (v % 1)) * S / n; e = np.minimum(a, b); r = np.random.default_rng(321); t = r.random((n, n)); tx, ty = r.random((n, n)) - .5, r.random((n, n)) - .5; i, j = np.floor(v).astype(int) % n, np.floor(u).astype(int) % n; k = ss(1.5, 5, e); H = k * 4 + t[i, j] * 1.6 + (tx[i, j] * (u % 1) + ty[i, j] * (v % 1)) * 2.4 + noise(322, .5, 40, 400) * .45
    C = mix(rgb(148, 144, 136), rgb(184, 178, 168), t[i, j]) * (1 + noise(323, .4, 50, 480) * .07 + med * .04)[..., None]; C = mix(rgb(84, 78, 68) * (1 + fine * .1)[..., None], C, k); C = mix(C, rgb(110, 104, 94), ss(.4, 2.4, noise(324, 1.2, 1, 60)) * .4); save('tile', C, H, .8, .9)
if want('metalroof'):
    # profnastil: 8 qirra
    p = (X / S * 8) % 1; pr = ss(.12, .24, p) * (1 - ss(.62, .74, p)); H = pr * 26 + noise(330, 1.6, 2, 20) * .8; C = np.ones((S, S, 3)) * .86 * (1 + .04 * big + .02 * fine)[..., None]; st = ss(.6, 2.4, noise(331, 1.0, 2, 300, ax=1, ay=16)); C = mix(C, rgb(128, 98, 74), st * .32); r = np.random.default_rng(332); I = Image.new('L', (S, S), 0); D = ImageDraw.Draw(I)
    for i in range(8):
        for y in (S * .12, S * .62): x = (i + .93) * S / 8; D.ellipse((x - 6, y - 6, x + 6, y + 6), fill=255)
    b = blur(np.asarray(I) / 255., .8); H += b * 3; C = mix(C, rgb(120, 116, 110), b * .7); C = C * (1 - .12 * (1 - pr))[..., None]; save('metalroof', C, H, .5, np.clip(.42 + st * .3 + .05 * med, .1, 1))
if want('straw'):
    C = np.ones((S, S, 3)) * rgb(120, 92, 48); I = Image.fromarray(u8(C)); D = ImageDraw.Draw(I); HI = Image.new('L', (S, S), 20); E = ImageDraw.Draw(HI); r = np.random.default_rng(340)
    for k in range(12000):
        x, y = r.random(2) * S; a = r.normal(0, .55); L = 20 + r.random() * 70; q = np.array([196, 164, 96]) * (.55 + .6 * r.random()) * (.7 + .35 * k / 12000); 
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -80 < x + ox < S + 80 and -80 < y + oy < S + 80: l = [(x + ox, y + oy), (x + ox + np.cos(a) * L, y + oy + np.sin(a) * L)]; D.line(l, fill=tuple(int(v) for v in np.clip(q, 0, 255)), width=2 + int(r.random() * 2)); E.line(l, fill=int(60 + 180 * k / 12000), width=3)
    h = np.asarray(HI) / 255.; save('straw', np.asarray(I) / 255., blur(h, .7) * 8, .8, .9)
if want('burlap'):
    P = S / 96; a = np.abs(np.sin((X + noise(350, 1, 5, 60) * 2) / P * np.pi)); b = np.abs(np.sin((Y + noise(351, 1, 5, 60) * 2) / P * np.pi)); k = (np.floor(X / P) + np.floor(Y / P)) % 2; H = np.where(k > 0, a * 1.6, b * 1.6) * 2 + fine * .3; C = mix(rgb(150, 124, 86), rgb(206, 180, 136), n01(H)) * (1 + big * .04 + med * .04)[..., None]; save('burlap', C, H, .9, .97)
sheet(sys.argv[1], 4)
