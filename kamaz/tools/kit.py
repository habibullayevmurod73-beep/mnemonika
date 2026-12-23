"""Blender detal ustaxonasi. Ishlatish: blender -b --factory-startup -P kit.py -- <dump.json> <kit.bin>
Har bir guruh uchun: 1) o'tkir qutilar qirrasi yumaloqlanadi; 2) bo'yalgan plitalar kesishgan joyga payvand choki yotqiziladi;
3) yupqa qopqoqlar burchagiga va gardishlarga bolt qo'yiladi. Yana alohida: shlang uchi, silindr boshchasi, xomut."""
import bpy, bmesh, json, sys, struct, math, time, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]; T0 = time.time()
D = json.load(open(src)); PAINT = {'orange', 'bed', 'yellow', 'yellowDark', 'tool', 'blue', 'green', 'chassis'}; METAL = PAINT | {'steel', 'steelDark', 'black', 'plastic', 'white', 'alu'}
rng = np.random.default_rng(3)
# ---------- modellar ----------
def out(bm, smooth=False, ang=35):
    me = bpy.data.meshes.new('x'); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(ang)); cn = me.corner_normals; n = np.empty(len(me.loops) * 3, np.float32); cn.foreach_get('vector', n); n = n.reshape(-1, 3)
    vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
    bpy.data.meshes.remove(me); return co, n
def lathe(bm, prof, seg, M=Matrix()):
    R = [[bm.verts.new(M @ Vector((r * math.cos(a), y, r * math.sin(a)))) for a in (k / seg * 2 * math.pi for k in range(seg))] for r, y in prof]
    for a, b in zip(R, R[1:]):
        for k in range(seg): bm.faces.new((a[k], b[k], b[(k + 1) % seg], a[(k + 1) % seg]))
    bm.faces.new(R[0]); bm.faces.new(R[-1][::-1]); return R
def bolt():
    """Birlik bolt: o'qi +y, kallak radiusi 1"""
    bm = bmesh.new(); lathe(bm, [(1.32, 0), (1.32, .16), (1.24, .22), (0, .22)][:3], 14)
    h = []
    for r, y in ((.9, .22), (1, .30), (1, .86), (.86, 1.0)): h.append([bm.verts.new((r * math.cos(k * math.pi / 3), y, r * math.sin(k * math.pi / 3))) for k in range(6)])
    for a, b in zip(h, h[1:]):
        for k in range(6): bm.faces.new((a[k], b[k], b[(k + 1) % 6], a[(k + 1) % 6]))
    bm.faces.new(h[-1][::-1]); lathe(bm, [(.52, .98), (.52, 1.22), (.42, 1.3)], 8); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
def fitting():
    """Shlang uchi: +y shlang tomonga. O'lcham: shlang radiusi = 1"""
    bm = bmesh.new(); lathe(bm, [(1.2, 0), (1.2, .2), (1.0, .3)], 14)
    hx = [[bm.verts.new((r * math.cos(k * math.pi / 3), y, r * math.sin(k * math.pi / 3))) for k in range(6)] for r, y in ((1.45, .3), (1.6, .42), (1.6, 1.3), (1.45, 1.42))]
    for a, b in zip(hx, hx[1:]):
        for k in range(6): bm.faces.new((a[k], b[k], b[(k + 1) % 6], a[(k + 1) % 6]))
    bm.faces.new(hx[0]); bm.faces.new(hx[-1][::-1])
    p = [(1.0, 1.4), (1.0, 1.8), (1.42, 1.9)]
    for i in range(5): p += [(1.42, 2.0 + i * .5), (1.28, 2.1 + i * .5), (1.28, 2.32 + i * .5), (1.42, 2.42 + i * .5)]
    lathe(bm, p + [(1.42, 4.6), (1.05, 4.75)], 14); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
def gland():
    """Silindr boshchasi: korpus radiusi = 1, +y shtok tomonga; chuqurchalar bilan"""
    bm = bmesh.new(); lathe(bm, [(1.0, -.9), (1.13, -.84), (1.13, -.5), (1.02, -.46), (1.02, -.40), (1.17, -.36), (1.17, .18), (1.1, .26), (.86, .26), (.82, .2), (.72, .2), (.72, .34), (.66, .38), (.6, .38)], 28)
    for k in range(6):
        a = k / 6 * 2 * math.pi; M = Matrix.Translation((math.cos(a) * .97, .24, math.sin(a) * .97)); lathe(bm, [(.085, 0), (.085, .1), (.06, .12)], 8, M)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
def butt():
    """Silindr tubi: payvandlangan qopqoq, quloq va port"""
    bm = bmesh.new(); lathe(bm, [(1.0, .55), (1.09, .5), (1.12, .40), (1.09, .3), (1.05, .28), (1.05, -.06), (.9, -.2), (.55, -.24)], 28)
    M = Matrix.Rotation(math.pi / 2, 4, 'Z') ; lathe(bm, [(.78, -.62), (.86, -.55), (.86, .55), (.78, .62)], 22, M); lathe(bm, [(.42, -.75), (.42, .75)], 14, M)
    P = Matrix.Translation((0, .75, .95)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); lathe(bm, [(.34, -.1), (.34, .22), (.28, .27)], 6, P); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
def eye():
    """Shtok uchi: shtok radiusi = 1, +y tashqariga"""
    bm = bmesh.new(); lathe(bm, [(1.0, -2.4), (1.25, -2.2), (1.35, -1.2), (1.35, -.8)], 20); M = Matrix.Rotation(math.pi / 2, 4, 'Z'); lathe(bm, [(1.6, -1.3), (1.75, -1.15), (1.75, 1.15), (1.6, 1.3)], 24, M); lathe(bm, [(.95, -1.6), (.95, 1.6)], 16, M)
    lathe(bm, [(.2, 1.6), (.2, 1.85), (.3, 1.9), (.3, 2.0), (.14, 2.1)], 8); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
def clamp():
    """Xomut: quvur radiusi = 1; y — quvur o'qi, tagi −z tomonda"""
    bm = bmesh.new(); lathe(bm, [(1.0, -.55), (1.22, -.5), (1.22, .5), (1.0, .55)], 14); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, 0, -1.25)) @ Matrix.Diagonal((4.4, 1.0, .3, 1)))
    for s in (-1, 1): lathe(bm, [(.42, 0), (.42, .3), (.3, .36)], 6, Matrix.Translation((s * 1.7, 0, -1.1)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return out(bm)
BOLT = bolt()
# ---------- yozuvchi ----------
blob = bytearray()
def pack(co, n):
    q = np.concatenate([np.round(co, 5), np.round(n, 2)], 1); u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1); co = u[:, :3]; n = u[:, 3:]
    b = (co.min(0) + co.max(0)) / 2; s = max(1e-6, float(np.abs(co - b).max()) / 32000); r = {'v': len(co), 'c': len(inv), 'b': [round(float(x), 5) for x in b], 's': s, 'w': int(len(co) > 65535)}
    def put(a, k):
        while len(blob) % 4: blob.append(0)
        r[k] = len(blob); blob.extend(a.tobytes())
    put(np.round((co - b) / s).astype('<i2'), 'p'); put(np.clip(np.round(n * 127), -127, 127).astype('i1'), 'o'); put(inv.astype('<u4' if r['w'] else '<u2'), 'i'); return r
# ---------- yumaloqlash ----------
def bevel(par, mx):
    M = np.array(mx).reshape(4, 4).T; dims = [par['width'], par['height'], par['depth']]; m = min(dims)
    if m < .018 or max(dims) < .06: return None
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*dims, 1))); w = min(.009, m * .16)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=w, segments=2, profile=.5, affect='EDGES'); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    co = []; no = []; A = [None] * 3
    for p in me.polygons:
        big = p.area > w * w * 6 and max(abs(c) for c in p.normal) > .999
        vs = [me.vertices[i] for i in p.vertices]
        for k in range(1, len(vs) - 1):
            for v in (vs[0], vs[k], vs[k + 1]):
                co.append(v.co[:]); c = v.co; q = Vector([(c[i] - math.copysign(max(dims[i] / 2 - w, 0), c[i])) if abs(c[i]) > dims[i] / 2 - w + 1e-6 else 0 for i in range(3)]); no.append((q.normalized() if q.length > 1e-7 else p.normal)[:])
    bpy.data.meshes.remove(me); return np.array(co, np.float32), np.array(no, np.float32)   # mahalliy koordinatada (o'yin matritsani o'zi qo'llaydi)
# ---------- payvand ----------
class P: pass
def tri_seg(a, b):
    """Ikki uchburchak kesishmasi"""
    n1 = (a[1] - a[0]).cross(a[2] - a[0]); n2 = (b[1] - b[0]).cross(b[2] - b[0])
    if n1.length < 1e-10 or n2.length < 1e-10: return None
    n1.normalize(); n2.normalize(); d = n1.cross(n2)
    if d.length < .5: return None
    d.normalize()
    def cut(t, n, o):
        s = [(v - o).dot(n) for v in t]; r = []
        for i in range(3):
            j = (i + 1) % 3
            if (s[i] > 0) != (s[j] > 0): r.append(t[i].lerp(t[j], s[i] / (s[i] - s[j])))
        return r if len(r) == 2 else None
    p = cut(a, n2, b[0]); q = cut(b, n1, a[0])
    if not p or not q: return None
    o = p[0]; f = lambda x: (x - o).dot(d); p0, p1 = sorted(map(f, p)); q0, q1 = sorted(map(f, q)); lo, hi = max(p0, q0), min(p1, q1)
    if hi - lo < 2e-4: return None
    return o + d * lo, o + d * hi, n1, n2
def chain(S, tol=.004):
    key = lambda v: (round(v.x / tol), round(v.y / tol), round(v.z / tol)); E = {}
    for i, s in enumerate(S):
        for e in (0, 1): E.setdefault(key(s[e]), []).append((i, e))
    used = set(); L = []
    def near(v):
        k = key(v)
        for dx in (0, -1, 1):
            for dy in (0, -1, 1):
                for dz in (0, -1, 1):
                    for i, e in E.get((k[0] + dx, k[1] + dy, k[2] + dz), ()):
                        if i not in used and (S[i][e] - v).length < tol: return i, e
    for i in range(len(S)):
        if i in used: continue
        used.add(i); l = [(S[i][0], S[i][2], S[i][3]), (S[i][1], S[i][2], S[i][3])]
        for side in (1, 0):
            while True:
                r = near(l[-1][0] if side else l[0][0])
                if not r: break
                j, e = r; used.add(j); it = (S[j][1 - e], S[j][2], S[j][3]); l.append(it) if side else l.insert(0, it)
        L.append(l)
    return L
def bead(l, R):
    """l: (nuqta, n1, n2) zanjiri. Tangachali chok: har .011 m da bitta to'lqin"""
    pts = [l[0]]
    for q in l[1:]:
        if (q[0] - pts[-1][0]).length > .003: pts.append(q)
    if len(pts) < 2: return None
    seg = [(b[0] - a[0]).length for a, b in zip(pts, pts[1:])]; tot = sum(seg)
    if tot < .11: return None
    n = max(3, int(tot / (R * 1.7))) * 2; rings = []; i = 0; acc = 0; ph = rng.random() * 6
    for k in range(n + 1):
        s = tot * k / n
        while i < len(seg) - 1 and s > acc + seg[i]: acc += seg[i]; i += 1
        a, b = pts[i], pts[i + 1]; t = min(1, (s - acc) / seg[i]); c = a[0].lerp(b[0], t); d = (b[0] - a[0]).normalized(); n1 = b[1]; n2 = b[2]
        e1 = (n2 - n1 * n1.dot(n2)); e2 = (n1 - n2 * n1.dot(n2))
        if e1.length < .1 or e2.length < .1: return None
        e1.normalize(); e2.normalize(); r = R * (1.10 if k % 2 else .80) * (1 + .10 * math.sin(s * 23 + ph)) * min(1, .35 + 1.3 * min(s, tot - s) / R)
        re = R * .98 * min(1, .35 + 1.3 * min(s, tot - s) / R); A = c + e1 * re * 1.05 - n1 * .001; B = c + e2 * re * 1.05 - n2 * .001   # chok cheti silliq, tangacha faqat o'rtasida
        out_ = (e1 + e2); out_ = out_ / max(out_.length, .3); rings.append(([A, c + e1 * r * .72 + e2 * r * .30, c + e1 * r * .50 + e2 * r * .50 + out_ * r * .06 + d * R * .3 * (k % 2), c + e1 * r * .30 + e2 * r * .72, B], d))
    co = np.array([[v[:] for v in r[0]] for r in rings], np.float32); g0 = np.gradient(co, axis=0); g1 = np.gradient(co, axis=1); N = np.cross(g0, g1); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    m = len(rings) // 2; o = (rings[m][0][2] - pts[0][0]); mid = co[m, 2] - (co[m, 0] + co[m, 4]) / 2
    if (N[m, 2] * mid).sum() < 0: N = -N; fl = True
    else: fl = False
    q = []
    for a in range(len(rings) - 1):
        for b in range(4):
            i0, i1, i2, i3 = (a, b), (a + 1, b), (a + 1, b + 1), (a, b + 1); t = [i0, i1, i2, i0, i2, i3]; q += t[::-1] if fl else t
    q = np.array(q); return co[q[:, 0], q[:, 1]], N[q[:, 0], q[:, 1]], tot
def group(g):
    ms = []; rep = []; add = {}; stat = [0, 0, 0.]
    for i, o in enumerate(g['m']):
        a = np.array(o['p'], np.float64).reshape(-1, 3); q = P(); q.i = i; q.mat = o['mat']; q.t = o['t']; q.lo = a.min(0); q.hi = a.max(0); q.dim = q.hi - q.lo; q.o = o; q.a = a; ms.append(q)
        if o['t'] == 'BoxGeometry' and o['par'].get('widthSegments', 1) == 1 and o['mat'] in METAL and not o['map']:   # yumaloq quti (RoundedBox) ham shu tur bilan keladi
            r = bevel(o['par'], o['mx'])
            if r: rep.append([i, pack(*r)]); stat[0] += 1
    st = [q for q in ms if q.mat in METAL and len(q.a) and q.dim.max() > .09]
    if not st or not any(q.mat in PAINT for q in st): return rep, add, stat
    for q in st:
        q.v = [Vector(x) for x in q.a]; q.f = [(k, k + 1, k + 2) for k in range(0, len(q.v), 3)]; q.bvh = BVHTree.FromPolygons(q.v, q.f)
        c = Vector((q.lo + q.hi) / 2); h = np.maximum(q.dim / 2, .004); sc = 1 + .003 / h; q.v2 = [Vector(((x - c)[k] * sc[k] + c[k] for k in range(3))) for x in q.v]
    def inside(p, skip=()):
        for q in st:
            if q in skip or any(p[k] < q.lo[k] - 1e-4 or p[k] > q.hi[k] + 1e-4 for k in range(3)): continue
            n = 0; o = p.copy(); d = Vector((.31, .87, .38)).normalized()
            for _ in range(24):
                h = q.bvh.ray_cast(o, d)
                if h[0] is None: break
                n += 1; o = h[0] + d * 1e-5
            if n % 2: return True
        return False
    W = [q for q in st if q.mat in PAINT and q.dim.max() > .14]; seen = set(); K = lambda v: tuple(int(math.floor(c / .016)) for c in v)
    for x in range(len(W)):
        for y in range(x + 1, len(W)):
            A, B = W[x], W[y]
            if A.mat != B.mat or np.any(A.lo > B.hi + .004) or np.any(B.lo > A.hi + .004): continue
            if len(A.f) > 3000 or len(B.f) > 3000: continue
            if B.dim.prod() > A.dim.prod(): A, B = B, A
            pr = A.bvh.overlap(BVHTree.FromPolygons(B.v2, B.f)); S = []
            if len(pr) > 6000: continue
            for i, j in pr:
                s = tri_seg([A.v[k] for k in A.f[i]], [B.v2[k] for k in B.f[j]])
                if not s: continue
                bis = s[2] + s[3]
                if bis.length < .4: continue
                bis.normalize(); L = (s[1] - s[0]).length; n = max(1, int(L / .06)); last = None
                for k in range(n):   # yopiq (ko'rinmas) bo'laklar tashlanadi
                    a, b = s[0].lerp(s[1], k / n), s[0].lerp(s[1], (k + 1) / n)
                    if not inside(a.lerp(b, .5) + bis * .014): S.append((a, b, s[2], s[3]))
            if not S: continue
            th = float(min(sorted(B.dim)[0], sorted(A.dim)[0])); R = min(.0125, max(.006, .0055 + th * .06))
            for l in chain(S):
                # shu joyda chok bo'lsa, ustiga yana yotqizilmaydi
                run = []; parts = []
                for q in l:
                    if K(q[0]) in seen: parts.append(run); run = []
                    else: run.append(q)
                parts.append(run); mine = set(K(q[0]) for q in l)
                for l2 in parts:
                  r = bead(l2, R) if len(l2) > 1 else None
                  if r: add.setdefault(A.mat, []).append(r[:2]); stat[2] += r[2]
                seen |= mine
    # boltlar
    pos = []
    for q in st:
        s = np.sort(q.dim); ax = int(np.argmin(q.dim)); rot = abs(np.abs(np.array(q.o['mx'])[:3]).max() - 1) < 1e-3 or q.t != 'BoxGeometry'
        if q.t in ('BoxGeometry', 'RoundedBoxGeometry') and .008 < s[0] <= .055 and .12 < s[1] < .95 and .16 < s[2] < 1.7 and np.allclose(np.abs(np.array(q.o['mx']).reshape(4, 4)[:3, :3]).max(0), 1, atol=1e-3):
            oth = [k for k in range(3) if k != ax]; r = .011 if s[1] < .3 else .014; ins = max(.028, r * 2.2)
            u, w = oth; nu = max(2, 1 + int(round((q.dim[u] - 2 * ins) / .34))); nw = max(2, 1 + int(round((q.dim[w] - 2 * ins) / .34))); cand = []
            for i in range(nu):
                for j in range(nw):
                    if i in (0, nu - 1) or j in (0, nw - 1): cand.append((q.lo[u] + ins + (q.dim[u] - 2 * ins) * i / (nu - 1), q.lo[w] + ins + (q.dim[w] - 2 * ins) * j / (nw - 1)))
            sides = []
            for sg in (-1, 1):
                fr = 0
                for cu, cw in cand:
                    p = [0, 0, 0]; p[u] = cu; p[w] = cw; p[ax] = q.hi[ax] + .012 if sg > 0 else q.lo[ax] - .012; fr += not inside(Vector(p), (q,))
                sides.append(fr / len(cand))
            for k, sg in enumerate((-1, 1)):
                if sides[k] > .7 and sides[1 - k] < .5:
                    for cu, cw in cand:
                        p = [0, 0, 0]; p[u] = cu; p[w] = cw; p[ax] = q.hi[ax] if sg > 0 else q.lo[ax]; d = [0, 0, 0]; d[ax] = sg; v = Vector(p)
                        if not inside(v + Vector(d) * .012, (q,)): pos.append((v, Vector(d), r))
        elif q.t == 'CylinderGeometry' and q.mat in ('steel', 'steelDark', 'yellow', 'yellowDark', 'chassis') and q.o['par'].get('radialSegments', 0) >= 10:
            pr = q.o['par']; R = min(pr['radiusTop'], pr['radiusBottom']); h = pr['height']
            if not (.075 <= R <= .5) or h > R * 1.6: continue
            M = np.array(q.o['mx']).reshape(4, 4).T; c = M[:3, 3]; d = M[:3, 1] / np.linalg.norm(M[:3, 1]); e = M[:3, 0] / np.linalg.norm(M[:3, 0]); f = np.cross(d, e); n = 6 if R < .16 else 8 if R < .28 else 12; r = min(.016, R * .13)
            for sg in (-1, 1):
                L = [c + d * sg * h / 2 + (e * math.cos(a) + f * math.sin(a)) * R * .7 for a in (k / n * 2 * math.pi for k in range(n))]
                if all(not inside(Vector(x + d * sg * .015), (q,)) for x in L) : pos += [(Vector(x), Vector(d * sg), r) for x in L]
    if pos:
        C, N = [], []
        for v, d, r in pos:
            M = np.array(d.to_track_quat('Y', 'Z').to_matrix()) @ np.array(Matrix.Rotation(rng.random() * 6.28, 3, 'Y')); C.append(BOLT[0] @ M.T * r + np.array(v[:])); N.append(BOLT[1] @ M.T)
        add['steelDark'] = add.get('steelDark', []) + [(np.concatenate(C).astype(np.float32), np.concatenate(N).astype(np.float32))]; stat[1] = len(pos)
    return rep, add, stat
# ---------- yurgizish ----------
H = {'parts': {}, 'k': {}}; S = [0, 0, 0.]; tr = 0
for g in D:
    t = time.time(); rep, add, st = group(g); A = [[m, pack(np.concatenate([a for a, _ in l]), np.concatenate([b for _, b in l]))] for m, l in add.items()]
    S = [a + b for a, b in zip(S, st)]; tr += sum(q['c'] // 3 for _, q in A)
    if rep or A: H['parts'][g['id']] = {'n': g['n'], 'rep': rep, 'add': A}
    if time.time() - t > 4: print('sekin', g['id'], g['n'], round(time.time() - t, 1), flush=True)
for k, f in (('bolt', bolt), ('fitting', fitting), ('gland', gland), ('butt', butt), ('eye', eye), ('clamp', clamp)): H['k'][k] = pack(*f())
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(dst, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob))
print('NATIJA qirra', S[0], 'bolt', S[1], 'payvand m', round(S[2], 1), 'qo`shilgan uchburchak', tr, 'MB', round((len(h) + len(blob)) / 1e6, 2), 'vaqt', round(time.time() - T0, 1))
