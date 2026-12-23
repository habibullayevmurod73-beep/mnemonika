"""Haqiqiy yozuvlardan o'yin tovushlari. Ishlatish: blender -b --factory-startup -P snd.py -- <mp3 papka> <chiqish papka>
Manba: USC Cinema / Sunset Editorial to'plami (archive.org: SSE Library, Red Library), CC0."""
import aud, sys, os, glob, numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]; SR = 48000; rng = np.random.default_rng(5); os.makedirs(dst, exist_ok=True)
def load(k): f = [f for f in glob.glob(src + '/*.mp3') if k in f][0]; return aud.Sound.file(f).data().mean(1).astype(np.float64)
def fast(n): return min(2 ** a * 3 ** b * 5 ** c for a in range(26) for b in range(4) for c in range(3) if 2 ** a * 3 ** b * 5 ** c >= n)
def env(x, n): c = np.cumsum(np.pad(x * x, (n // 2 + 1, n - n // 2))); return np.sqrt(np.maximum(c[n:n + len(x)] - c[:len(x)], 0) / n + 1e-12)
def band(x, lo, hi):
    N = fast(len(x)); X = np.fft.rfft(x, N); f = np.fft.rfftfreq(N, 1 / SR); g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 6)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 6)
    return np.fft.irfft(X * g, N)[:len(x)]
def level(x, win=.6):   # sekin balandlik tebranishini tekislaydi
    e = env(x, int(SR * win)); return x / np.maximum(e, e.max() * .15)
def best(x, t0, t1, L):   # eng barqaror oyna
    h = SR // 4; a = int(t0 * SR); b = min(int(t1 * SR), len(x)); F = []
    for i in range(a, b - h, h): S = np.abs(np.fft.rfft(x[i:i + h] * np.hanning(h))) ** 2; F.append([np.log(S[int(p * h / SR):int(q * h / SR)].mean() + 1e-12) for p, q in ((40, 120), (120, 300), (300, 800), (800, 2500), (2500, 8000))])
    F = np.array(F); n = int(L * 4); sc = [F[i:i + n].std(0).sum() + np.abs(np.diff(F[i:i + n], axis=0)).max() * .3 for i in range(len(F) - n)]; return a + int(np.argmin(sc)) * h
def loop(x, i, L, xf=.5):
    n = int(L * SR); m = int(xf * SR); ref = x[i:i + m]; off = range(-2400, 2400, 6); s = [np.dot(ref, x[i + n + o:i + n + o + m]) / (np.linalg.norm(x[i + n + o:i + n + o + m]) + 1e-9) if i + n + o + m <= len(x) else -9 for o in off]; n += off[int(np.argmax(s))]
    y = x[i:i + n].copy(); t = np.linspace(0, np.pi / 2, m); y[:m] = x[i:i + m] * np.sin(t) + x[i + n:i + n + m] * np.cos(t); return y
def f0(x):
    y = band(x, 25, 400); y = y[:SR * 4]; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 19)) ** 2; ac = np.fft.irfft(S); a, b = int(SR / 130), int(SR / 18); k = a + int(np.argmax(ac[a:b])); return SR / k, ac[k] / ac[0]
def save(name, y, rms=.16):
    y = y * rms / np.sqrt((y * y).mean()); y = np.tanh(y * 1.15) / 1.15; f = f'{dst}/{name}.ogg'
    aud.Sound.buffer(y.astype(np.float32)[:, None], SR).write(f, SR, 1, aud.FORMAT_S16, aud.CONTAINER_OGG, aud.CODEC_VORBIS, 112000, 4096)
    z = aud.Sound.file(f).data(); q = z[:, 0]; print('SND', name, round(len(y) / SR, 2), 's', os.path.getsize(f) // 1024, 'KB', 'f0 %.1f Hz (%.2f)' % f0(y) if len(y) > SR * 4 else '', 'chok', round(float(abs(q[0] - q[-1])), 3), 'uzunlik', len(z) - len(y), 'cho`qqi', round(float(abs(q).max()), 2))
for name, k, a, b, L, lo, hi in (('truck_idle', 'R19-48', 8, 62, 10, 45, 9000), ('truck_work', 'R03-29', .8, 9.8, 6, 45, 9000), ('truck_low', 'R20-30', 1, 41, 9, 45, 9000), ('dozer', 'VEHCnst_Bulldozer', 12, 57, 11, 35, 9000), ('exc', 'backhoe', 20, 105, 12, 40, 9000), ('crane', 'crane_lifts', 34, 68, 10, 45, 8000), ('track', 'tank', 18, 41, 10, 260, 11000), ('pump', 'generator', 26, 54, 8, 180, 7000)):
    x = level(band(load(k), lo, hi)); save(name, loop(x, best(x, a, b, L + .6), L))
g = band(load('Truck_on_Gravel'), 900, 14000)[int(12 * SR):int(57 * SR)]; e = env(g, 480); med = np.median(e)
# shag'al-tuproq: yozuvdagi qirsillashlar ajratib olinadi va zich qatlam qilib qayta teriladi
q = e[::480]; pk = [i * 480 for i in range(10, len(q) - 30) if q[i] == q[i - 4:i + 5].max() and q[i] > med * 1.12]; print('SND qirs', len(pk))
save('gravel', loop(level(g, 1.2), best(g, 0, 44, 9.6), 9), .12)
def terra(L, dens, r0, r1, hi):
    n = int(L * SR); y = np.zeros(n)
    for _ in range(int(L * dens)):
        i = pk[rng.integers(len(pk))]; l = int(rng.uniform(.05, .22) * SR); r = rng.uniform(r0, r1); s = np.interp(np.arange(int(l / r)) * r, np.arange(l + 1), g[i - 1200:i - 1200 + l + 1]); m = len(s); w = np.minimum(np.arange(m) / 200, 1) * np.exp(-np.arange(m) / m * 3.2); j = rng.integers(n); s = s / (np.sqrt((s * s).mean()) + 1e-9) * w * rng.uniform(.25, 1) ** 1.6; np.add.at(y, (j + np.arange(m)) % n, s)
    return band(np.tile(y, 3), 60, hi)[n:2 * n]
save('dig', terra(7, 46, .28, .62, 5000)); save('pour', terra(6, 170, .6, 1.25, 11000), .13)
x = load('Drags_Metal'); 
for n, (a, b) in enumerate(((15.7, 18.6), (20.1, 22.6))): y = band(x[int(a * SR):int(b * SR)], 70, 9000); m = len(y); w = np.minimum(np.arange(m) / 2400, 1) * np.minimum((m - np.arange(m)) / 9600, 1); save('creak%d' % n, y * w, .12)
