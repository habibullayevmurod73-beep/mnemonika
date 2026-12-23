from texlib import *
import sys
only = sys.argv[2:] ; 
def want(n): return not only or n in only
def pal(*cs):
    cs = [rgb(*c) for c in cs]
    def f(r): i = r.integers(len(cs)); return cs[i] * (0.82 + 0.34 * r.random())
    return f
g = lambda s, **k: noise(s, **k)
fine = noise(1, 0.15, 60, 480); med = noise(2, 0.9, 8, 200); big = noise(3, 1.4, 1, 24)
def crumbs(seed, cnts, rough=0.9):
    """Tuproq kesaklari: dumaloqroq, sirti donador"""
    H = noise(seed, 1.5, 2, 60) * 5; 
    for i, (c, a, b) in enumerate(cnts): stones(H, c, a, b, seed * 10 + i, embed=0.12, flat=0.8, roundk=0.6, pw=2.4, planes=7)
    d = noise(seed + 50, 0.7, 20, 420); H = H + d * rough + noise(seed + 51, 0.1, 150, 500) * 0.45 * rough; return warp(H, noise(seed + 52, 1, 20, 160) * 1.8, noise(seed + 53, 1, 20, 160) * 1.8)
if want('grass'):
    n = 2048; r = np.random.default_rng(5); soil = crumbs(60, [(3000, 2, 7), (300, 6, 16)]); sc = mix(rgb(70, 54, 38), rgb(104, 84, 60), n01(soil))
    I = Image.fromarray(u8(sc)).resize((n, n)); HI = Image.new('L', (n, n), 0); D = ImageDraw.Draw(I); E = ImageDraw.Draw(HI); dens = n01(noise(61, 1.3, 2, 30, 256)); dry = n01(noise(62, 1.3, 2, 40, 256)); cnt = 62000
    for k in range(cnt):
        t = k / cnt; x, y = r.random(2) * n; iu, iv = int(y / 8), int(x / 8); 
        if r.random() > 0.35 + dens[iu, iv] * 1.1: continue
        a = r.random() * 6.283; L = (14 + r.random() * 34) * (0.8 + 0.5 * dens[iu, iv]); w = 1.6 + r.random() * 2.4; b = (r.random() - .5) * 1.6; dead = r.random() < 0.10 + 0.30 * dry[iu, iv] ** 2
        c = (np.array([150, 132, 82]) if dead else np.array([62 + 26 * r.random() + 26 * dry[iu, iv], 92 + 30 * r.random(), 34 + 14 * r.random()])) * (0.5 + 0.58 * t) * (0.86 + 0.28 * r.random())
        pts = [(x + np.cos(a + b * s) * L * s, y + np.sin(a + b * s) * L * s) for s in (0, .33, .66, 1)]
        nx, ny = -np.sin(a), np.cos(a); ox = [-n if x > n - 60 else n if x < 60 else 0, 0]; oy = [-n if y > n - 60 else n if y < 60 else 0, 0]; hb = int(40 + 150 * t)
        for X in set(ox):
            for Y in set(oy):
                P = [(px + X, py + Y) for px, py in pts]; W = (w, w * .9, w * .6, 0.2); l = [(p[0] + nx * q, p[1] + ny * q) for p, q in zip(P, W)]; m = [(p[0] - nx * q, p[1] - ny * q) for p, q in zip(P, W)]
                D.polygon(l + m[::-1], fill=tuple(int(v) for v in np.clip(c, 0, 255))); D.polygon(P + m[::-1], fill=tuple(int(v) for v in np.clip(c * 0.80, 0, 255)))
                E.polygon(l + m[::-1], fill=hb); E.line(P, fill=min(255, hb + 34), width=2)
    C = np.asarray(I.resize((S, S), Image.LANCZOS)) / 255; h = np.asarray(HI.resize((S, S), Image.LANCZOS)) / 255.; A = np.clip(0.42 + h * 0.75, 0, 1)
    C = C * (0.93 + 0.05 * big[..., None]) ; save('grass', C, h * 9 + soil * 0.05, 0.62, 0.82 - 0.1 * h, A)
if want('dirt'):
    H = noise(70, 1.6, 1, 30) * 2.2; C = np.ones((S, S, 3)) * rgb(140, 116, 88); C = mix(C, rgb(118, 94, 68), ss(-.6, 1.4, med)); C = mix(C, rgb(156, 134, 105), ss(-1.5, 3, big + med * .6) * .7)
    P = pal((150, 138, 120), (120, 110, 98), (168, 152, 128), (104, 92, 80), (142, 118, 92)); H2 = H.copy(); stones(H2, 2600, 1.8, 5, 71, .15, .7, C, P, roundk=.2); stones(H2, 240, 5, 14, 72, .25, .55, C, P, roundk=.25)
    f1, f2, _ = worley(9, 73); wx = noise(74, 1.2, 4, 80) * 9; cr = warp(f2 - f1, wx, np.roll(wx, 300, 0)); crack = (1 - ss(0.0, 0.035, cr)) * ss(0.2, 1.2, noise(75, 1.4, 1, 8))
    H2 += fine * .38 + noise(76, .6, 30, 300) * .5 - crack * 3.2; C = C * (1 + fine * .055 + noise(77, .4, 60, 480) * .05)[..., None]; C = mix(C, C * .55, crack * .8); save('dirt', C, H2, .8, .93)
if want('mud'):
    H = crumbs(80, [(700, 6, 22), (120, 18, 46)], .6); H = blur(H, 5) * .8 + noise(81, 1.2, 10, 200) * .5; w = ss(.42, .30, n01(H)); H = np.maximum(H, np.percentile(H, 26)); C = mix(rgb(66, 50, 35), rgb(104, 82, 58), n01(H + big * 2)); C = C * (1 + fine * .03 + med * .04)[..., None]; save('mud', mix(C, C * .72, w), H, .75, np.clip(.62 - .5 * w + .06 * med, .1, .9))
if want('rock'):
    # yoriqli, qatlamli qoya
    wx, wy = noise(90, 1.5, 2, 40) * 15, noise(91, 1.5, 2, 40) * 15; H = noise(92, 1.35, 1, 200) * 10; C0 = np.zeros((S, S))
    for c, amp, sd in ((5, 30, 93), (11, 15, 94), (25, 6.5, 95)):
        f1, f2, ID = worley(c, sd, cy=int(c * 1.6)); f1, e = warp(f1, wx, wy), warp(f2 - f1, wx, wy); r = np.random.default_rng(sd); t = r.random(ID.max() + 1); ID = warp(ID.astype(float), np.round(wx), np.round(wy)).round().astype(int) % len(t); lv = t[ID]; tx, ty = (r.random(len(t)) - .5)[ID], (r.random(len(t)) - .5)[ID]; H += (tx * noise(sd + 200, 2.4, 1, 6) + ty * noise(sd + 300, 2.4, 1, 6)) * amp * 1.1 + lv * amp - (1 - ss(0, .10, e)) * amp * .42; C0 += (lv - .5) * (amp / 30)
    st = np.sin((np.mgrid[0:S, 0:S][0] / S * 26 + wx / 15 * .5 + wy / 15 * .55) * 6.283 * 1) ; H += st * 1.3 + noise(96, 1.0, 12, 400) * 2.0 + noise(97, .3, 120, 500) * .5
    C = mix(rgb(112, 107, 99), rgb(158, 150, 137), n01(C0 + big * .25)); C = mix(C, rgb(140, 118, 90), ss(.7, 2., noise(98, 1.3, 2, 60)) * .55); C = mix(C, rgb(92, 94, 88), ss(.9, 2.2, noise(99, 1.1, 3, 90)) * .5)
    lich = ss(1.25, 1.7, noise(100, 1.0, 10, 90) + .5 * big); C = mix(C, rgb(150, 152, 118), lich * .5); C = C * (1 + fine * .07 + med * .04)[..., None]; A = ao(H, .8, (4, 12, 34)); C = C * (.72 + .28 * A)[..., None]; save('rock', C, H, .62, np.clip(.86 + .06 * med, .6, 1), A)
if want('gravel'):
    H = noise(110, 1.4, 2, 50) * 3; C = np.ones((S, S, 3)) * rgb(108, 98, 84); P = pal((150, 146, 138), (128, 122, 114), (170, 160, 144), (106, 102, 98), (146, 128, 108), (182, 176, 166), (120, 108, 96)); stones(H, 9000, 2, 6, 111, .3, .7, C, P); stones(H, 4200, 5, 15, 112, .38, .72, C, P, pw=1.6); stones(H, 420, 12, 24, 113, .42, .7, C, P)
    H += noise(114, .8, 40, 400) * .35 + fine * .18; d = ss(.4, 1.8, big + med * .3); C = C * (1 + fine * .055 + noise(115, .7, 40, 400) * .06)[..., None]; C = mix(C, rgb(150, 134, 110), d * .4); save('gravel', C, H, .85, .9)
if want('concrete'):
    H = noise(120, 1.5, 1, 30) * .8 + noise(121, .8, 20, 300) * .32 + fine * .25; r = np.random.default_rng(122); por = np.zeros((S, S)); I = Image.new('L', (S, S), 0); D = ImageDraw.Draw(I)
    for _ in range(260): x, y = r.random(2) * S; q = .8 + r.random() ** 4 * 3.2; D.ellipse((x - q, y - q * .8, x + q, y + q * .8), fill=255)
    por = blur(np.asarray(I) / 255., .7); f1, f2, _ = worley(3, 123); wx = noise(124, 1.1, 3, 120) * 16; e = warp(f2 - f1, wx, np.roll(wx, 200, 1)); ck = (1 - ss(0, .006, e)) * ss(.0, .8, noise(125, 1.4, 1, 6)); H -= por * 2.6 + ck * 2.4
    C = mix(rgb(142, 140, 134), rgb(178, 175, 167), n01(noise(126, 1.25, 1, 60))); C = mix(C, rgb(112, 108, 100), ss(-.5, 3, noise(127, 1.1, 1, 60)) * .6); C = C * (1 + fine * .035 + noise(128, .5, 50, 400) * .03)[..., None]; C = mix(C, C * .5, np.clip(por * .5 + ck * .8, 0, 1)); save('concrete', C, H, .9, np.clip(.84 + big * .03, .6, 1))
if want('sand'):
    y = np.mgrid[0:S, 0:S][0]; ph = y / S * 11 + noise(130, 1.9, 1, 7) * .35; s = np.sin(ph * 6.283); rip = (np.abs((ph % 1) - .3) < 9) * (ss(-1, 1, s) ** 1.4); m = ss(-.8, .9, noise(131, 1.6, 1, 6)); H = rip * 2.6 * m + noise(132, 1.3, 3, 60) * 2.2 + fine * .55 + noise(133, .1, 200, 512) * .5
    C = mix(rgb(176, 146, 104), rgb(212, 184, 138), n01(noise(134, 1.2, 1, 80) * .6 + rip * m * .5)); gr = np.random.default_rng(135).random((S, S)); C = C * (1 + fine * .06)[..., None]; C = mix(C, rgb(110, 84, 58), (gr > .972) * .45); C = mix(C, rgb(240, 226, 196), (gr < .022) * .5); save('sand', C, H, .75, .92)
if want('soil'):
    H = crumbs(140, [(9000, 2, 6), (2600, 5, 14), (420, 12, 30), (60, 26, 50)], 1.0); C = mix(rgb(62, 45, 31), rgb(112, 86, 62), n01(H * .5 + noise(141, .9, 6, 200) * 3 + big * 2)); C = C * (1 + fine * .10 + noise(142, .6, 40, 400) * .08)[..., None]; I = Image.fromarray(u8(C)); D = ImageDraw.Draw(I); r = np.random.default_rng(143)
    for _ in range(260):   # mayda ildiz va xas
        x, y = r.random(2) * S; a = r.random() * 6.283; L = 6 + r.random() * 26; q = tuple(int(v) for v in np.array([176, 150, 110]) * (.6 + .5 * r.random())); D.line([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L), (x + np.cos(a + .5) * L * 1.6, y + np.sin(a + .5) * L * 1.6)], fill=q, width=1)
    save('soil', np.asarray(I) / 255., H, .8, .97)
if want('clay'):
    H = crumbs(150, [(7000, 2, 6), (2400, 5, 15), (500, 12, 32), (80, 26, 54)], .85); C = mix(rgb(122, 80, 52), rgb(178, 128, 88), n01(H * .4 + noise(151, .9, 6, 200) * 3 + big * 2.4)); P = pal((150, 140, 126), (176, 160, 138)); C = C * (1 + fine * .08 + noise(152, .6, 40, 400) * .06)[..., None]; stones(H, 90, 3, 11, 153, .3, .8, C, P); save('clay', C, H, .8, .95)
if want('asphalt'):
    H = noise(160, 1.5, 1, 20) * .6; C = np.ones((S, S, 3)) * rgb(64, 63, 61); P = pal((104, 102, 98), (84, 83, 81), (126, 122, 115), (70, 70, 70), (98, 92, 84)); stones(H, 16000, 1.6, 4.6, 161, .12, .5, C, P); H = np.minimum(H, np.percentile(H, 78)); H += fine * .22; f1, f2, _ = worley(4, 162); wx = noise(163, 1.1, 3, 140) * 20; e = warp(f2 - f1, wx, np.roll(wx, 222, 0)); ck = (1 - ss(.001, .011, e)) * ss(.5, 1.2, noise(164, 1.4, 1, 5)); H -= ck * 3; C = C * (1 + fine * .07)[..., None]; C = mix(C, rgb(112, 106, 96), ss(-2, 3, big + med * .5) * .35); C = mix(C, rgb(40, 39, 38), ss(.6, 3, noise(165, 1.2, 1, 40)) * .5); C = mix(C, C * .4, ck * .9); save('asphalt', C, H, .8, np.clip(.86 + .04 * med, 0, 1))
sheet(sys.argv[1])
