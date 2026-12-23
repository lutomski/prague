"""Blender: rzeźby mostu Karola wyrzeźbione jako pola odległości i zamienione w siatki.
Układ rzeźby: x w prawo patrzącego, y w górę, z do patrzącego; stopy na y = 0, wzrost człowieka.
Uruchomienie: blender -b --factory-startup -P scripts/build-statues.py [-- podgląd.png]"""
import bpy, os, sys, math, numpy as np
import openvdb as vdb

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = ROOT + '/public/props/statues.glb'
V = lambda *a: np.array(a, np.float32)

class Clay:
    """Kostka gliny: pole odległości na siatce, do którego dokłada się bryły."""
    def __init__(self, lo, hi, h=0.009):
        self.lo, self.h = V(*lo), h; n = [int((b - a) / h) for a, b in zip(lo, hi)]
        self.x, self.y, self.z = np.meshgrid(*[np.arange(k, dtype=np.float32) * h + a for k, a in zip(n, lo)], indexing='ij'); self.d = np.full(n, 9, np.float32)
    def add(self, d, k=0.0):
        if k <= 0: self.d = np.minimum(self.d, d); return
        t = np.clip(0.5 + 0.5 * (self.d - d) / k, 0, 1); self.d = self.d * (1 - t) + d * t - k * t * (1 - t)
    def cut(self, d, k=0.0):
        d = -d
        if k <= 0: self.d = np.maximum(self.d, d); return
        t = np.clip(0.5 - 0.5 * (self.d - d) / k, 0, 1); self.d = self.d * (1 - t) + d * t + k * t * (1 - t)
    def ball(self, c, r):
        r = V(*r) if np.ndim(r) else V(r, r, r); a = [(self.x - c[0]) / r[0], (self.y - c[1]) / r[1], (self.z - c[2]) / r[2]]
        return (np.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2) - 1) * r.min()
    def limb(self, a, b, r0, r1):
        a, b = V(*a), V(*b); u = b - a; p = [self.x - a[0], self.y - a[1], self.z - a[2]]; t = np.clip((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / (u @ u), 0, 1)
        return np.sqrt(sum((q - v * t) ** 2 for q, v in zip(p, u))) - (r0 + (r1 - r0) * t)
    def box(self, c, half, axes=np.eye(3), r=0.0):
        p = [self.x - c[0], self.y - c[1], self.z - c[2]]; q = [np.abs(p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) - h + r for a, h in zip(np.asarray(axes, np.float32), half)]
        return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    def cloth(self, rows, folds, seed, sharp=1.0):
        """Szata: elipsy [y, x, z, szerokość, głębokość, głębokość fałd] i fałdy biegnące w dół."""
        R = np.array(rows, np.float32); R = R[np.argsort(R[:, 0])]; f = [np.interp(self.y, R[:, 0], R[:, i]) for i in range(1, 6)]; g = np.random.default_rng(seed)
        X, Z = self.x - f[0], self.z - f[1]; th = np.arctan2(X / f[2], Z / f[3]); w = 0
        for n, amp in folds:
            p, q, s = g.uniform(0, 6.28), g.uniform(-1.6, 1.6), g.uniform(0, 6.28); v = np.sin(n * th + p + q * self.y + 0.35 * np.sin(5 * self.y + s)); w = w + amp * (1 - 2 * np.abs(v) ** sharp)
        rad = np.sqrt((X / f[2]) ** 2 + (Z / f[3]) ** 2); d = (rad - 1) * np.minimum(f[2], f[3]) - w * f[4]
        return np.maximum(np.maximum(d, R[0, 0] - self.y), self.y - R[-1, 0]) * 0.8
    def mesh(self, name, tris, sway=0.0):
        g = vdb.FloatGrid(9.0); g.copyFromArray(self.d); g.transform = vdb.createLinearTransform(self.h); p, q = g.convertToQuads(0.0); p = np.asarray(p) + self.lo; t = np.clip(p[:, 1] / 1.75, 0, 1); p[:, 0] += sway * np.sin(t * math.pi * 1.5) * (p[:, 1] > 0); q = np.asarray(q)
        m = bpy.data.meshes.new(name); m.from_pydata([(a, -c, b) for a, b, c in p.tolist()], [], q.tolist()); m.update(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
        for kind, kw in (('SMOOTH', dict(factor=0.4, iterations=2)), ('TRIANGULATE', {}), ('DECIMATE', dict(ratio=min(1, tris / (2 * len(q)))))):
            e = o.modifiers.new(kind, kind); [setattr(e, k, v) for k, v in kw.items()]; bpy.ops.object.modifier_apply(modifier=kind)
        bpy.ops.object.shade_smooth(); o.select_set(False); print('RZEŹBA', name, len(o.data.polygons)); return o

def frame(y, z):
    """Osie prostopadłościanu: y wzdłuż dłuższego boku, z w stronę lica."""
    y = V(*y) / np.linalg.norm(y); z = V(*z); z = z - y * (z @ y); z /= np.linalg.norm(z); return np.array([np.cross(y, z), y, z])

def hand(c, wrist, way, up, r=0.021, curl=0.35):
    """Dłoń: płaska poduszka, cztery palce lekko zgięte i kciuk."""
    A = frame(way, up); x, y, z = A; p = V(*wrist); palm = p + y * 0.05; c.add(c.box(palm, (0.04, 0.052, 0.018), A, 0.015), 0.02)
    for i in range(4):
        a = palm + x * (0.031 - 0.021 * i) + y * 0.045; b = a + y * 0.042 - z * 0.012 * curl; e = b + (y * (1 - curl) - z * curl) * 0.04; c.add(c.limb(a, b, 0.0125, 0.0115), 0.006); c.add(c.limb(b, e, 0.0115, 0.0095), 0.004)
    a = palm + x * 0.038 - y * 0.02; c.add(c.limb(a, a + x * 0.03 + y * 0.05, 0.015, 0.011), 0.01)

def head(c, at, tilt, turn, beard=True, size=1.12):
    """Głowa z oczodołami, nosem, brodą; `tilt` pochyla do przodu, `turn` obraca w prawo patrzącego. Zwraca przelicznik punktów."""
    ct, st, cy, sy = math.cos(tilt), math.sin(tilt), math.cos(turn), math.sin(turn); A = np.array([[cy, 0, -sy], [st * sy, ct, st * cy], [ct * sy, -st, ct * cy]]); f = lambda x, y, z: V(*at) + A[0] * x + A[1] * y + A[2] * z
    save = c.x, c.y, c.z; p = [c.x - at[0], c.y - at[1], c.z - at[2]]; c.x, c.y, c.z = [(p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / size for a in A.astype(np.float32)]; new = Clay.__new__(Clay); new.__dict__.update(c.__dict__); new.d = np.full_like(c.d, 9); h = new
    h.add(h.ball((0, 0.02, -0.012), (0.083, 0.112, 0.1))); h.add(h.ball((0, -0.045, 0.022), (0.062, 0.078, 0.07)), 0.03); h.add(h.limb((-0.045, 0.026, 0.078), (0.045, 0.026, 0.078), 0.013, 0.013), 0.014)
    for s in (-1, 1): h.cut(h.ball((s * 0.034, 0.002, 0.1), (0.022, 0.015, 0.02)), 0.012); h.add(h.ball((s * 0.033, 0, 0.076), (0.0145, 0.0095, 0.012)), 0.003); h.add(h.ball((s * 0.046, -0.035, 0.066), (0.02, 0.018, 0.018)), 0.02); h.add(h.ball((s * 0.084, -0.008, -0.01), (0.01, 0.028, 0.017)), 0.006)
    h.add(h.limb((0, 0.018, 0.088), (0, -0.032, 0.115), 0.009, 0.0125), 0.01); h.add(h.ball((0, -0.066, 0.086), (0.022, 0.006, 0.012)), 0.006); h.add(h.ball((0, -0.079, 0.083), (0.018, 0.0065, 0.012)), 0.006)
    if beard:
        w = 0.004 * np.sin(h.x * 260 + 9 * np.sin(h.y * 45)); h.add(h.ball((0, -0.118, 0.064), (0.062, 0.07, 0.056)) + w * 1.6, 0.014)
        for s in (-1, 1): h.add(h.ball((s * 0.064, -0.055, 0.03), (0.02, 0.06, 0.034)) + w, 0.015); h.add(h.limb((s * 0.006, -0.053, 0.098), (s * 0.037, -0.075, 0.077), 0.011, 0.007), 0.004); h.add(h.ball((s * 0.021, -0.185, 0.072), (0.024, 0.04, 0.024)) + w, 0.012)
    c.x, c.y, c.z = save; return f, h

def nepomuk():
    c = Clay((-0.52, -0.13, -0.42), (0.6, 2.02, 0.46), 0.0085)
    # Sutanna do ziemi, komża za kolana z koronkowym rąbkiem, peleryna do łokci.
    c.add(c.cloth([(0.0, 0.01, 0.02, 0.285, 0.235, 0.034), (0.12, 0.01, 0.0, 0.26, 0.21, 0.032), (0.6, 0, 0, 0.225, 0.18, 0.02), (1.0, 0, 0, 0.2, 0.15, 0.01)], [(5, 0.55), (8, 0.45), (13, 0.2)], 4, 0.8))
    c.add(c.limb((-0.1, 0.03, 0.2), (-0.13, 0.025, 0.3), 0.045, 0.032), 0.015); c.add(c.limb((0.13, 0.03, 0.16), (0.17, 0.025, 0.26), 0.045, 0.032), 0.015)
    c.add(c.ball((0.095, 0.62, 0.11), (0.1, 0.2, 0.1)), 0.08)
    c.add(c.cloth([(0.4, 0.0, 0.01, 0.295, 0.238, 0.03), (0.52, 0, 0.005, 0.28, 0.222, 0.028), (0.8, 0, 0, 0.248, 0.195, 0.02), (1.05, 0, 0, 0.212, 0.165, 0.013), (1.4, 0, -0.01, 0.2, 0.135, 0.005)], [(6, 0.5), (11, 0.4), (17, 0.3), (23, 0.15)], 11, 0.75), 0.006)
    lace = c.cloth([(0.4, 0.0, 0.01, 0.301, 0.244, 0.03), (0.5, 0, 0.005, 0.288, 0.23, 0.028)], [(6, 0.5), (11, 0.4), (17, 0.3), (23, 0.15)], 11, 0.75); th = np.arctan2(c.x, c.z); c.add(lace + 0.007 * (np.sin(th * 34) * np.sin(c.y * 125) > 0.25), 0.002)
    c.add(c.limb((-0.17, 1.42, -0.02), (0.17, 1.44, -0.02), 0.095, 0.09), 0.06); c.add(c.limb((0, 1.4, -0.01), (0.012, 1.6, 0.012), 0.085, 0.062), 0.04)
    # Ramiona: prawe (po lewej patrzącego) opada do biodra z palmą, lewe przytula krucyfiks.
    c.add(c.limb((-0.215, 1.4, -0.02), (-0.33, 1.13, 0.0), 0.085, 0.082), 0.03); c.add(c.limb((-0.33, 1.13, 0.0), (-0.28, 0.93, 0.15), 0.078, 0.066), 0.03); c.add(c.limb((-0.335, 1.1, -0.02), (-0.31, 0.79, 0.03), 0.06, 0.03), 0.05)
    c.add(c.limb((0.215, 1.42, -0.02), (0.31, 1.17, 0.07), 0.085, 0.082), 0.03); c.add(c.limb((0.31, 1.17, 0.07), (0.12, 1.1, 0.2), 0.076, 0.052), 0.03); c.add(c.limb((0.3, 1.13, 0.05), (0.27, 0.9, 0.07), 0.06, 0.03), 0.05)
    c.add(c.limb((-0.28, 0.93, 0.15), (-0.265, 0.9, 0.18), 0.036, 0.03), 0.01); hand(c, (-0.268, 0.905, 0.175), (0.35, -0.75, 0.35), (0.2, 0.3, 1), curl=0.9); hand(c, (0.12, 1.1, 0.205), (-0.9, 0.42, 0.14), (0.1, 0.1, 1), curl=0.45)
    cape = [(1.1, 0, 0.0, 0.375, 0.215, 0.022), (1.25, 0, -0.005, 0.342, 0.195, 0.016), (1.4, 0, -0.012, 0.285, 0.165, 0.008), (1.49, 0.004, -0.01, 0.185, 0.13, 0.003), (1.56, 0.008, 0, 0.092, 0.088, 0)]
    open_ = np.abs(c.x - 0.02) - np.interp(c.y, [1.1, 1.45, 1.56], [0.085, 0.03, 0.0]); front = c.cloth(cape, [(7, 0.5), (12, 0.4), (19, 0.2)], 7, 0.8); c.add(np.where(c.z > 0, np.maximum(front, -open_), front), 0.012)
    c.add(np.maximum(c.box((0.02, 1.49, 0.115), (0.034, 0.03, 0.01), frame((0, 1, -0.35), (0, 0.35, 1)), 0.008), -9), 0.012)
    for i in range(5): c.add(c.ball((0.02, 1.4 - 0.045 * i, 0.152 + 0.004 * i), 0.009), 0.003)
    # Krucyfiks na skos: stopa krzyża w prawo i w dół, Chrystus od strony patrzącego.
    A = frame((-0.72, 0.62, -0.1), (0.25, 0.2, 1)); m = V(0.2, 1.27, 0.236); x, y, z = A; c.add(c.box(m, (0.036, 0.3, 0.016), A, 0.004)); c.add(c.box(m + y * 0.13, (0.155, 0.036, 0.016), A, 0.004))
    t = m + z * 0.032; c.add(c.limb(t + y * 0.1, t - y * 0.02, 0.027, 0.021), 0.006); c.add(c.ball(t + y * 0.155 + x * 0.008 + z * 0.006, 0.026), 0.004); c.add(c.limb(t - y * 0.02, t - y * 0.11 + z * 0.012, 0.021, 0.015), 0.006); c.add(c.limb(t - y * 0.11 + z * 0.012, t - y * 0.2, 0.014, 0.01), 0.004); c.add(c.limb(t - y * 0.015 - x * 0.02, t - y * 0.03 + x * 0.025, 0.021, 0.022), 0.005)
    for s in (-1, 1): c.add(c.limb(t + y * 0.095 + x * 0.02 * s, t + y * 0.14 + x * 0.13 * s - z * 0.008, 0.0125, 0.0085), 0.004)
    # Głowa pochylona ku krzyżowi i biret z trzema rogami.
    f, h = head(c, (0.02, 1.7, 0.045), 0.16, 0.24); save = h.d; brim = h.y - 0.05; r = np.interp(h.y, [0.05, 0.11, 0.185], [0.092, 0.094, 0.108]); px, pz = np.abs(h.x), np.abs(h.z + 0.012)
    cap = np.maximum(np.maximum((np.maximum(px, pz) * 0.55 + (px + pz) * 0.36) - r, -brim), h.y - 0.165) * 0.8; h.add(cap, 0.006); a = np.arctan2(h.x, h.z + 0.012)
    for q in (0, 2.094, -2.094): u = math.sin(q), math.cos(q); w = np.abs(h.x * u[1] - (h.z + 0.012) * u[0]) - 0.008; run = h.x * u[0] + (h.z + 0.012) * u[1]; h.add(np.maximum(np.maximum(w, h.y - (0.18 + run * 0.2)), np.maximum(np.maximum(-run, run - 0.1), 0.15 - h.y)) * 0.8, 0.006)
    for s in (-1, 1): h.add(h.ball((s * 0.082, 0.02, -0.03), (0.022, 0.06, 0.05)) + 0.004 * np.sin(h.y * 210), 0.012)
    c.add(h.d, 0.015)
    # Brązowa podstawa odlana razem z figurą.
    c.add(c.box((0, -0.045, 0.01), (0.34, 0.05, 0.31), r=0.008), 0.004)
    return c.mesh('nepomuk', 22000, 0.045)

# --- Złote dodatki: zwykłe siatki, nie glina.
def solid(name, verts, faces, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata([(a, -c, b) for a, b, c in np.asarray(verts, float).tolist()], [], faces); m.update(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if smooth:
        for p in m.polygons: p.use_smooth = True
    return o
class Parts:
    def __init__(self): self.v, self.f = [], []
    def put(self, v, f): n = len(self.v); self.v += [tuple(p) for p in v]; self.f += [[i + n for i in q] for q in f]
    def tube(self, pts, r, sides=6, closed=False):
        P = [V(*p) for p in pts]; n = len(P); ring = []
        for i, p in enumerate(P):
            a, b = P[(i - 1) % n if closed else max(i - 1, 0)], P[(i + 1) % n if closed else min(i + 1, n - 1)]; t = (b - a) / np.linalg.norm(b - a); u = np.cross(t, V(0.31, 0.2, 0.93)); u /= np.linalg.norm(u); w = np.cross(t, u); q = r[i] if np.ndim(r) else r; ring += [p + (u * math.cos(6.2832 * k / sides) + w * math.sin(6.2832 * k / sides)) * q for k in range(sides)]
        self.put(ring, [[i * sides + k, i * sides + (k + 1) % sides, ((i + 1) % n) * sides + (k + 1) % sides, ((i + 1) % n) * sides + k] for i in range(n if closed else n - 1) for k in range(sides)])
    def box(self, c, half, A=np.eye(3)):
        v = [V(*c) + A[0] * half[0] * a + A[1] * half[1] * b + A[2] * half[2] * d for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]; self.put(v, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
    def star(self, c, r, x, y, z):
        v = [V(*c) + (x * math.sin(math.pi * k / 6) + y * math.cos(math.pi * k / 6)) * (r if k % 2 == 0 else r * 0.42) for k in range(12)] + [V(*c) + z * r * 0.25, V(*c) - z * r * 0.25]; self.put(v, [[(k + 1) % 12, k, 12] for k in range(12)] + [[k, (k + 1) % 12, 13] for k in range(12)])
    def done(self, name): return solid(name, self.v, self.f)

def nepomuk_gold():
    g = Parts(); A = frame((-0.05, 1, 0.12), (0.1, 0, 1)); c = V(0.0, 1.76, -0.09); g.tube([c + (A[0] * math.sin(k * math.pi / 24) + A[1] * math.cos(k * math.pi / 24)) * 0.31 for k in range(48)], 0.0075, 6, True)
    for k in range(5): a = 2 * math.pi * k / 5; g.star(c + (A[0] * math.sin(a) + A[1] * math.cos(a)) * 0.31, 0.062, *A)
    # Palma: łukowata łodyga i pierzaste listki z obu stron.
    stem = [V(-0.215, 0.74, 0.24) * (1 - t) ** 2 + V(-0.33, 1.05, 0.27) * 2 * t * (1 - t) + V(-0.37, 1.66, 0.2) * t * t for t in np.linspace(0, 1, 22)]; g.tube(stem, np.linspace(0.011, 0.004, 22), 5)
    for i in range(6, 22):
        d = stem[min(i + 1, 21)] - stem[i - 1]; d /= np.linalg.norm(d); w = 0.17 * math.sin(math.pi * min(1, (i - 4) / 19)) + 0.03
        for s in (-1, 1): side = unit(np.cross(d, V(0.25, 0, 1))) * s; tip = stem[i] + d * w * 0.95 + side * w * 0.42 + V(0, 0, 0.02 * (i % 3 - 1)); n = np.cross(d, side) * 0.004; mid = stem[i] + (tip - stem[i]) * 0.4; e = unit(np.cross(tip - stem[i], n)) * 0.013; g.put([stem[i], mid + e + n, tip, mid - e + n, mid - n], [[0, 1, 2], [0, 2, 3], [0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]][:2] + [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]])
    return g.done('nepomuk_gold')
def unit(v): return np.asarray(v) / np.linalg.norm(v)

def mourner(name, john, seed):
    """Maria w welonie z dłońmi złożonymi na piersi albo Jan z dłonią na sercu, zapatrzeni w krzyż."""
    c = Clay((-0.5, -0.12, -0.42), (0.5, 1.95, 0.45), 0.0095); s = -1 if john else 1
    c.add(c.cloth([(0, 0.0, 0.0, 0.29, 0.24, 0.05), (0.5, 0.01 * s, 0, 0.235, 0.19, 0.032), (1.0, 0, 0, 0.185, 0.145, 0.014), (1.42, 0, -0.01, 0.185, 0.125, 0.004)], [(4, 0.55), (7, 0.5), (12, 0.2)], seed, 0.75)); c.add(c.ball((0.09 * s, 0.55, 0.1), (0.1, 0.24, 0.1)), 0.08)
    # Płaszcz zarzucony na skos.
    slope = c.y + 0.45 * s * c.x; m = c.cloth([(0.12, -0.02 * s, -0.015, 0.325, 0.26, 0.05), (0.6, 0, -0.01, 0.275, 0.215, 0.035), (1.0, 0, -0.01, 0.24, 0.18, 0.018), (1.38, 0, -0.012, 0.225, 0.15, 0.006), (1.5, 0, -0.01, 0.1, 0.095, 0)], [(5, 0.5), (9, 0.45), (15, 0.2)], seed + 3, 0.75); c.add(np.where(c.z > 0, np.maximum(m, 0.62 - slope), m), 0.012)
    c.add(c.limb((-0.17, 1.41, -0.01), (0.17, 1.41, -0.01), 0.08, 0.08), 0.05); c.add(c.limb((0, 1.4, 0), (0, 1.58, 0.01), 0.075, 0.055), 0.04)
    for q in (-1, 1):
        w = V(0.055 * q, 1.2 if not john or q == s else 1.02, 0.225 if not john or q == s else 0.2); e = V(0.285 * q, 1.12, 0.06); c.add(c.limb((0.2 * q, 1.4, -0.01), e, 0.075, 0.07), 0.03); c.add(c.limb(e, w, 0.07, 0.045), 0.025); c.add(c.limb(e, e - V(0.02 * q, 0.26, 0.02), 0.055, 0.02), 0.04); hand(c, w, (-0.5 * q, 0.8, 0.05), (0, 0, 1) if john else (-q, 0, 0.35), curl=0.15)
    f, h = head(c, (0.0, 1.66, 0.035), -0.2, 0.3 * s, beard=False)
    w = 0.005 * np.sin(h.x * 120 + 5 * np.sin(h.y * 30))
    if john: h.add(np.maximum(h.ball((0, 0.02, -0.03), (0.106, 0.128, 0.108)) + w, 0.045 * np.sign(h.y + 9) - (0.09 - h.z) * 0.6 - h.y * 0.35 * (h.z > 0)), 0.01); [h.add(h.ball((q * 0.088, -0.07, -0.03), (0.034, 0.1, 0.055)) + w, 0.02) for q in (-1, 1)]
    else: veil = np.maximum(h.ball((0, 0.0, -0.022), (0.122, 0.148, 0.128)), -h.ball((0, -0.02, 0.12), (0.076, 0.112, 0.1))); h.add(veil, 0.008); h.add(np.maximum(h.ball((0, -0.17, -0.03), (0.16, 0.16, 0.12)) + w, -h.ball((0, -0.08, 0.13), (0.07, 0.11, 0.09))), 0.03)
    c.add(h.d, 0.015); c.add(c.box((0, -0.05, 0), (0.33, 0.05, 0.29), r=0.01), 0.004); return c.mesh(name, 13000, 0.04 * s)

def christ():
    """Ciało na krzyżu; środek belek w (0, 0, 0), lico na z."""
    c = Clay((-0.86, -1.42, -0.06), (0.86, 0.36, 0.42), 0.0085); b = 0.11
    c.add(c.ball((0, -0.24, b + 0.02), (0.15, 0.19, 0.1))); c.add(c.ball((0.01, -0.44, b), (0.115, 0.15, 0.075)), 0.05)
    for q in (-1, 1):
        c.add(c.ball((0.068 * q, -0.18, b + 0.085), (0.07, 0.055, 0.03)), 0.02); c.add(c.limb((0.13 * q, -0.13, b), (0.42 * q, 0.02, b - 0.02), 0.05, 0.04), 0.03); c.add(c.limb((0.42 * q, 0.02, b - 0.02), (0.68 * q, 0.1, b - 0.05), 0.041, 0.024), 0.01); hand(c, (0.68 * q, 0.1, b - 0.05), (q, 0.25, 0), (0, 0, 1), curl=0.5)
        k = V(0.075 * q + 0.05, -0.93, b + 0.13 - 0.02 * q); c.add(c.limb((0.07 * q, -0.56, b + 0.01), k, 0.082, 0.056), 0.02); c.add(c.limb(k, (0.018 * q, -1.27, b + 0.01 + 0.03 * (q > 0)), 0.054, 0.032), 0.015); c.add(c.limb((0.018 * q, -1.27, b + 0.01 + 0.03 * (q > 0)), (0.0, -1.38, b + 0.07 + 0.03 * (q > 0)), 0.034, 0.024), 0.01)
    for i in range(3):
        for q in (-1, 1): c.cut(c.limb((0.05 * q, -0.3 - i * 0.035, b + 0.125), (0.13 * q, -0.33 - i * 0.03, b + 0.06), 0.006, 0.006), 0.01)
    c.add(c.cloth([(-0.74, 0.02, b + 0.02, 0.165, 0.115, 0.03), (-0.6, 0.01, b + 0.005, 0.15, 0.105, 0.02), (-0.5, 0, b, 0.128, 0.088, 0.01)], [(6, 0.6), (10, 0.4)], 5, 0.8), 0.01); c.add(c.limb((-0.14, -0.55, b + 0.04), (-0.2, -0.86, b + 0.03), 0.045, 0.02), 0.03)
    c.add(c.limb((0, -0.08, b + 0.01), (-0.025, 0.04, b + 0.05), 0.055, 0.045), 0.03); f, h = head(c, (-0.04, 0.095, b + 0.1), 0.6, -0.35, size=1.0); w = 0.005 * np.sin(h.x * 150 + 6 * np.sin(h.y * 40)); h.add(np.maximum(h.ball((0, 0.025, -0.03), (0.1, 0.12, 0.1)) + w, h.z - 0.07), 0.01)
    for q in (-1, 1): h.add(h.ball((q * 0.082, -0.09, -0.015), (0.03, 0.1, 0.04)) + w, 0.02)
    a = np.arctan2(h.x, h.z + 0.02); rim = np.sqrt((np.sqrt(h.x ** 2 + (h.z + 0.02) ** 2) - 0.103) ** 2 + (h.y - 0.06 - 0.008 * np.sin(a * 9)) ** 2) - 0.012; h.add(rim, 0.004); c.add(h.d, 0.015); return c.mesh('christ', 14000)

def mound():
    """Skała z trzema tarczami pod krzyżem."""
    c = Clay((-1.5, -0.05, -0.75), (1.5, 1.45, 0.85), 0.018); g = np.random.default_rng(8); c.add(c.ball((0, 0.1, 0), (1.25, 1.05, 0.55)))
    for i in range(70):
        a, b = g.uniform(-1.5, 1.5), g.uniform(-1, 1); y = 0.1 + 0.98 * math.cos(a) * math.sqrt(max(0, 1 - 0.3 * b * b)); c.add(c.box((1.2 * math.sin(a), y, 0.5 * b * math.cos(a * 0.6)), g.uniform(0.07, 0.19, 3), frame(g.uniform(-1, 1, 3) + V(0, 1.2, 0), g.uniform(-1, 1, 3)), 0.03), 0.025)
    for x, y, r in ((0, 0.5, 0.36), (-0.8, 0.32, 0.29), (0.8, 0.32, 0.29)):
        A = frame((0, 1, -0.35), (x * 0.35, 0.35, 1)); p = V(x, y, 0.6 - abs(x) * 0.12); c.add(c.ball(p - A[2] * 0.2, 0.2), 0.1); q = [(c.x - p[0]) * a[0] + (c.y - p[1]) * a[1] + (c.z - p[2]) * a[2] for a in A.astype(np.float32)]; w = np.sqrt((q[0] / 0.82) ** 2 + (np.where(q[1] < 0, q[1] * 0.8, q[1])) ** 2); c.add(np.maximum(w - r, np.abs(q[2]) - 0.05), 0.01); c.add(np.sqrt((w - r) ** 2 + q[2] ** 2) - 0.045, 0.01)
        for k in (-1, 1): c.add(c.ball(p + A[0] * r * 0.72 * k + A[1] * r * 0.82, 0.075), 0.02)
    return c.mesh('mound', 12000)

def relief(name, k):
    """Płaskorzeźba na cokole Nepomucena; druga siatka to fragment wytarty dotykiem do złota."""
    c = Clay((-0.55, -0.45, -0.06), (0.55, 0.45, 0.14), 0.007); c.add(c.box((0, 0, 0), (0.5, 0.4, 0.02), r=0.006)); c.add(np.maximum(c.box((0, 0, 0.01), (0.5, 0.4, 0.035), r=0.006), -c.box((0, 0, 0.05), (0.455, 0.355, 0.06))), 0.004); g = np.random.default_rng(k)
    man = lambda q, x, y, h, lean=0: (q.add(q.limb((x, y, 0.03), (x + lean * h * 0.5, y + h * 0.55, 0.035), h * 0.13, h * 0.09), 0.01), q.add(q.limb((x + lean * h * 0.5, y + h * 0.55, 0.035), (x + lean * h * 0.8, y + h * 0.78, 0.04), h * 0.09, h * 0.06), 0.01), q.add(q.ball((x + lean * h * 0.9, y + h * 0.92, 0.045), h * 0.072), 0.006), q.add(q.limb((x + lean * h * 0.6, y + h * 0.7, 0.05), (x + lean * h * 0.6 + h * 0.2 * (1 if g.uniform() > 0.5 else -1), y + h * 0.56, 0.06), h * 0.035, h * 0.028), 0.006))
    if k == 1:
        # Zrzucenie z mostu: arkady, tłum żołnierzy i spadający święty.
        for i in range(3): c.add(np.maximum(c.box((-0.3 + i * 0.3, -0.19, 0.02), (0.15, 0.13, 0.02)), -c.ball((-0.3 + i * 0.3, -0.29, 0.03), (0.1, 0.17, 0.2))), 0.004)
        c.add(c.box((0, -0.045, 0.025), (0.45, 0.018, 0.03)), 0.004)
        for i in range(8): man(c, -0.4 + i * 0.105, -0.04, g.uniform(0.27, 0.34), g.uniform(-0.2, 0.2))
        for i in range(5): c.add(c.limb((-0.36 + i * 0.13, 0.1, 0.03), (-0.33 + i * 0.14, 0.33, 0.03), 0.006, 0.004), 0.003)
        t = Clay((-0.55, -0.45, -0.06), (0.55, 0.45, 0.14), 0.007); t.add(t.limb((0.2, -0.08, 0.05), (0.27, -0.2, 0.055), 0.034, 0.03)); t.add(t.ball((0.295, -0.26, 0.055), 0.026), 0.008); t.add(t.limb((0.2, -0.08, 0.05), (0.13, -0.0, 0.05), 0.026, 0.014), 0.01); t.add(t.limb((0.25, -0.17, 0.06), (0.35, -0.2, 0.06), 0.013, 0.01), 0.006)
    else:
        # Spowiedź królowej: arkada kościoła, klęczące damy, rycerz głaszczący psa.
        for x in (-0.42, -0.1, 0.2, 0.42): c.add(c.limb((x, -0.3, 0.02), (x, 0.16, 0.02), 0.018, 0.016), 0.004)
        for x in (-0.26, 0.05, 0.31): c.add(np.maximum(np.sqrt((np.sqrt((c.x - x) ** 2 + (c.y - 0.16) ** 2) - 0.15) ** 2 + (c.z - 0.02) ** 2) - 0.014, 0.16 - c.y), 0.004)
        for x, h, l in ((-0.36, 0.5, 0.1), (-0.27, 0.46, 0.05), (0.02, 0.36, 0.25), (0.13, 0.42, -0.2), (0.3, 0.48, -0.1), (0.38, 0.45, 0)): man(c, x, -0.32, h, l)
        t = Clay((-0.55, -0.45, -0.06), (0.55, 0.45, 0.14), 0.007); t.add(t.limb((-0.2, -0.24, 0.05), (-0.1, -0.22, 0.05), 0.032, 0.036)); t.add(t.ball((-0.055, -0.165, 0.055), (0.032, 0.026, 0.026)), 0.015); [t.add(t.limb((x, -0.25, 0.05), (x, -0.32, 0.05), 0.012, 0.01), 0.005) for x in (-0.21, -0.18, -0.1, -0.075)]
    c.mesh(name, 5000); t.mesh(name + '_gold', 900)

HEBREW = '/Applications/Blender.app/Contents/Resources/' + bpy.app.version_string[:3] + '/datafiles/fonts/'
def letters(text, at, size=0.2):
    """Złote litery; każda osobno, więc kierunek pisma ustala rozmieszczenie."""
    font = bpy.data.fonts.load(next(os.path.join(HEBREW, f) for f in os.listdir(HEBREW) if 'Hebrew' in f)) if any(ord(q) > 0x590 for q in text) else None; out = []
    for q, (p, a) in zip(text, at):
        k = bpy.data.curves.new('l', 'FONT'); k.body = q; k.size = size; k.extrude = 0.02; k.align_x = 'CENTER'; k.align_y = 'CENTER'; k.resolution_u = 2; k.offset = 0.006
        if font: k.font = font
        o = bpy.data.objects.new('l', k); bpy.context.collection.objects.link(o); o.location = (p[0], -p[2], p[1]); o.rotation_euler = (math.pi / 2, -a, 0); out.append(o)
    return out
def calvary_gold():
    """Napis „Święty, Święty, Święty Pan Zastępów”: słowo nad krzyżem, reszta na łuku, od prawej do lewej."""
    H = '\u05e7\u05d3\u05d5\u05e9'; arc = [*H, None, *H, None, *'\u05d9\u05d4\u05d5\u05d4', None, *'\u05e6\u05d1\u05d0\u05d5\u05ea']; n = len(arc); z = 0.16; g = Parts(); R, cy = 1.12, 0.28; spot = lambda t: (V(R * math.sin(t), cy - R * math.cos(t) * 0.78, z), t)
    half = (n - 1) / 2; span = [(1 if i < half else -1) * (0.24 + 1.16 * abs(i - half) / half) for i in range(n)]; out = letters([q for q in arc if q], [spot(t) for t, q in zip(span, arc) if q]) + letters(H, [(V(0.27 - 0.18 * i, 1.02 - 0.05 * abs(1.5 - i) ** 2 * 0.4, 0.06), 0) for i in range(4)], 0.2) + letters('INRI', [(V(-0.17 + 0.115 * i, 0.68, 0.105), 0) for i in range(4)], 0.13)
    for q in (-1, 1): g.tube([spot(q * t)[0] + V(q * math.sin(t), -math.cos(t), 0) * 0.095 for t in np.linspace(0.16, 1.46, 24)], 0.01, 5)
    g.tube([V(x, 0.92 - 0.2 * x * x, 0.05) for x in np.linspace(-0.36, 0.36, 9)], 0.009, 5); g.box((0, 0.68, 0.08), (0.26, 0.085, 0.012))
    for q in (-1, 1): g.tube([V(0.26 * q, 0.6, 0.085), V(0.29 * q, 0.68, 0.1), V(0.26 * q, 0.76, 0.085)], 0.022, 6)
    o = g.done('calvary_gold')
    for q in bpy.context.selected_objects: q.select_set(False)
    for q in out: q.select_set(True)
    bpy.context.view_layer.objects.active = out[0]; bpy.ops.object.convert(target='MESH'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.select_set(False); return o

def bruncvik():
    c = Clay((-0.62, -0.13, -0.42), (0.62, 2.0, 0.5), 0.0088)
    # Zbroja: nogi z nakolannikami, fartuch, napierśnik, naramienniki i hełm z rondem.
    for q, k, a in ((-1, (-0.16, 0.5, 0.09), (-0.17, 0.07, 0.03)), (1, (0.12, 0.51, 0.04), (0.14, 0.07, -0.02))):
        c.add(c.limb((0.09 * q, 0.93, 0), k, 0.098, 0.065), 0.015); c.add(c.limb(k, a, 0.066, 0.043), 0.012); c.add(c.ball((k[0], k[1] - 0.14, k[2] - 0.03), (0.056, 0.11, 0.06)), 0.02); c.add(c.ball(V(*k) + V(0, 0, 0.03), (0.062, 0.062, 0.05)), 0.004); c.add(c.ball(V(*k) + V(0.05 * q, 0, 0.0), (0.022, 0.05, 0.05)), 0.004); c.add(c.limb(V(*a) + V(0, -0.03, 0.0), V(*a) + V(0.05 * q, -0.045, 0.16), 0.042, 0.026), 0.015)
    c.add(c.cloth([(0.72, 0, 0, 0.215, 0.165, 0.02), (0.95, 0, 0, 0.178, 0.135, 0.008), (1.02, 0, 0, 0.155, 0.12, 0)], [(8, 0.7), (16, 0.3)], 2, 0.8), 0.006)
    for i in range(3): c.add(c.cloth([(0.84 + i * 0.05, 0, 0, 0.21 - i * 0.012, 0.16 - i * 0.008, 0), (0.885 + i * 0.05, 0, 0, 0.193 - i * 0.012, 0.147 - i * 0.008, 0)], [(3, 0)], 1), 0.003)
    c.add(c.ball((0, 1.24, 0.005), (0.185, 0.25, 0.145)), 0.02); c.add(c.limb((0, 1.38, 0.1), (0, 1.05, 0.135), 0.03, 0.02), 0.05); c.add(c.cloth([(1.0, 0, 0, 0.17, 0.135, 0), (1.035, 0, 0, 0.17, 0.135, 0)], [(3, 0)], 1), 0.004); c.add(c.limb((-0.14, 1.44, -0.01), (0.14, 1.44, -0.01), 0.07, 0.07), 0.04); c.add(c.limb((0, 1.45, 0), (0, 1.6, 0.01), 0.07, 0.06), 0.02)
    for q, e, w in ((-1, (-0.36, 1.12, 0.03), (-0.27, 1.06, 0.27)), (1, (0.37, 1.17, -0.03), (0.33, 1.02, 0.17))):
        for i in range(3): c.add(c.ball((q * (0.215 + 0.022 * i), 1.43 - 0.05 * i, -0.005), (0.092, 0.062, 0.095)), 0.004)
        c.add(c.limb((0.22 * q, 1.4, 0), e, 0.062, 0.054), 0.01); c.add(c.ball(e, 0.066), 0.004); c.add(c.limb(e, w, 0.055, 0.044), 0.01); d = unit(V(*w) - V(*e)); c.add(c.limb(V(*w) - d * 0.06, V(*w) - d * 0.03, 0.06, 0.05), 0.004); c.add(c.ball(V(*w) + d * 0.04, (0.05, 0.05, 0.05)), 0.01)
        for i in range(4): p = V(*w) + d * 0.05; u = V(0, 0.045 - 0.028 * i, 0) if q < 0 else V(0.045 - 0.028 * i, 0, 0); c.add(c.limb(p + u + (V(0.03, 0, 0.025) if q < 0 else V(0, 0.02, 0.03)), p + u + (V(-0.03, 0, 0.03) if q < 0 else V(0, -0.03, 0.04)), 0.014, 0.013), 0.004)
    f, h = head(c, (0, 1.68, 0.02), 0.02, -0.25, beard=False, size=1.05)
    for q in (-1, 1): h.add(h.limb((q * 0.004, -0.053, 0.1), (q * 0.05, -0.066, 0.075), 0.009, 0.005), 0.004)
    helm = np.maximum(h.ball((0, 0.045, -0.012), (0.105, 0.115, 0.12)), 0.035 - h.y); brim = np.maximum(np.sqrt((h.x / 0.95) ** 2 + (h.z + 0.012) ** 2) - 0.15, np.abs(h.y - 0.04 + 0.25 * np.abs(h.x)) - 0.007); h.add(helm, 0.004); h.add(brim * 0.8, 0.01); h.add(np.maximum(np.sqrt((np.sqrt((h.y - 0.045) ** 2 + (h.z + 0.012) ** 2) - 0.12) ** 2 + h.x ** 2) - 0.014, 0.05 - h.y), 0.006); c.add(h.d, 0.012)
    # Tarcza z trzema wieżami Starego Miasta, stoi przy lewej nodze.
    A = frame((0.02, 1, -0.12), (0.18, 0.1, 1)); p = V(0.34, 0.53, 0.2); q = [(c.x - p[0]) * a[0] + (c.y - p[1]) * a[1] + (c.z - p[2]) * a[2] for a in A.astype(np.float32)]; half = np.interp(q[1], [-0.5, -0.42, -0.2, 0.5], [0.1, 0.19, 0.24, 0.24]); e = np.maximum(np.abs(q[0]) - half, np.abs(q[1]) - 0.5); c.add(np.maximum(e, np.abs(q[2]) - 0.028) * 0.8, 0.006); c.add(np.maximum(np.maximum(np.abs(q[0]) - half, np.abs(q[1]) - 0.5), np.maximum(-(e + 0.03), np.abs(q[2]) - 0.044)) * 0.8, 0.004)
    B = lambda x, y, a, b, t=0.05: c.add(c.box(p + A[0] * x + A[1] * y + A[2] * t * 0.5, (a, b, t * 0.5 + 0.02), A, 0.006), 0.003)
    B(0, -0.13, 0.15, 0.1); [B(x, y, 0.036, t) for x, y, t in ((-0.105, 0.06, 0.12), (0, 0.1, 0.15), (0.105, 0.06, 0.12))]; [c.add(c.limb(p + A[0] * x + A[1] * y + A[2] * 0.045, p + A[0] * x + A[1] * (y + 0.09) + A[2] * 0.04, 0.04, 0.004), 0.003) for x, y in ((-0.105, 0.19), (0, 0.26), (0.105, 0.19))]; c.cut(c.ball(p - A[1] * 0.15 + A[2] * 0.075, (0.045, 0.075, 0.03)), 0.004)
    # Lew siedzi po drugiej stronie, z głową przy kolanie.
    m = 0.008 * np.sin(c.x * 90 + 6 * np.sin(c.y * 40)) * np.cos(c.z * 60); c.add(c.ball((-0.33, 0.2, -0.13), (0.13, 0.19, 0.17))); c.add(c.limb((-0.33, 0.22, -0.06), (-0.33, 0.42, 0.08), 0.12, 0.1), 0.04); c.add(c.ball((-0.33, 0.48, 0.08), (0.15, 0.165, 0.13)) + m, 0.02); c.add(c.ball((-0.33, 0.5, 0.17), (0.078, 0.08, 0.08)), 0.02); c.add(c.ball((-0.33, 0.47, 0.245), (0.046, 0.038, 0.04)), 0.02)
    for q in (-1, 1): c.add(c.limb((-0.33 + 0.07 * q, 0.34, 0.12), (-0.33 + 0.075 * q, 0.04, 0.18), 0.045, 0.034), 0.02); c.add(c.ball((-0.33 + 0.075 * q, 0.025, 0.22), (0.046, 0.03, 0.06)), 0.012); c.add(c.ball((-0.33 + 0.1 * q, 0.6, 0.09), (0.03, 0.035, 0.02)), 0.008); c.cut(c.ball((-0.33 + 0.032 * q, 0.515, 0.245), (0.014, 0.01, 0.015)), 0.006); c.add(c.ball((-0.33 + 0.12 * q, 0.12, -0.04), (0.06, 0.12, 0.13)), 0.03)
    c.cut(c.limb((-0.37, 0.447, 0.275), (-0.29, 0.447, 0.275), 0.007, 0.007), 0.004); c.add(c.box((-0.02, -0.05, 0.02), (0.56, 0.055, 0.36), r=0.01), 0.004); return c.mesh('bruncvik', 24000)
def bruncvik_gold():
    g = Parts(); a = V(-0.255, 1.06, 0.325); d = unit(V(-0.02, 1, 0.03)); A = frame(d, (0, 0, 1)); g.tube([a - d * 0.13, a + d * 0.05], 0.014, 6); g.tube([a - d * 0.16, a - d * 0.13], 0.026, 6); g.box(a + d * 0.07, (0.115, 0.011, 0.013), A); b, t = a + d * 0.08, a + d * 1.05; w = A[0]; z = A[2]
    g.put([b + w * 0.022, b + z * 0.007, b - w * 0.022, b - z * 0.007, t + w * 0.013, t + z * 0.004, t - w * 0.013, t - z * 0.004, t + d * 0.07], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 8], [5, 6, 8], [6, 7, 8], [7, 4, 8]]); return g.done('bruncvik_gold')

def preview(path):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 1900, 1250; sc.render.filepath = path
    def mat(c, me, ro): m = bpy.data.materials.new('b'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; return m
    bronze, gold, stone = mat((0.13, 0.2, 0.165), 0.35, 0.55), mat((0.9, 0.55, 0.12), 0.9, 0.3), mat((0.16, 0.14, 0.12), 0, 0.9)
    # Kolumny: rzeźba, przesunięcie, skala; każda od przodu i z boku.
    show = {'nepomuk': (-2.3, 0), 'nepomuk_gold': (-2.3, 0), 'mary': (1.0, 0), 'john': (2.1, 0), 'bruncvik': (-0.2, 0), 'bruncvik_gold': (-0.2, 0), 'christ': (-2.2, -1.45), 'calvary_gold': (-2.2, -1.45), 'mound': (1.3, -2.8)}
    for o in list(bpy.context.collection.objects):
        o.data.materials.clear(); o.data.materials.append(gold if 'gold' in o.name else bronze if o.name in ('nepomuk', 'christ') else stone); x, y = show[o.name]; o.location = (x, 0, y)
        if o.name in ('nepomuk', 'nepomuk_gold', 'bruncvik', 'bruncvik_gold'): q = o.copy(); bpy.context.collection.objects.link(q); q.location.x = x + 1.02; q.rotation_euler.z = -0.8
        if o.name == 'christ': q = o.copy(); bpy.context.collection.objects.link(q); q.location.x = x + 1.7; q.rotation_euler.z = -0.9
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.62, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 5; s.angle = 0.03; so = bpy.data.objects.new('s', s); so.rotation_euler = (0.85, 0.2, 0.75); bpy.context.collection.objects.link(so)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 7.3; cam.location = (0.2, -8, -0.35); cam.rotation_euler = (math.pi / 2, 0, 0); sc.camera = cam; bpy.ops.render.render(write_still=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
nepomuk(); nepomuk_gold(); relief('relief_dog', 0); relief('relief_fall', 1); mourner('mary', False, 21); mourner('john', True, 33); christ(); mound(); calvary_gold(); bruncvik(); bruncvik_gold()
if '--' in sys.argv:
    for n in ('relief_dog', 'relief_dog_gold', 'relief_fall', 'relief_fall_gold'): bpy.data.objects.remove(bpy.data.objects[n])
    preview(sys.argv[sys.argv.index('--') + 1])
else: bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_materials='NONE', export_texcoords=False); print('ZAPISANE', os.path.getsize(OUT))
