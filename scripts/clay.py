"""Narzędzia rzeźbiarskie do Blendera: glina jako pole odległości, głowa, dłoń i zwykłe siatki dodatków.
Układ rzeźby: x w prawo patrzącego, y w górę, z do patrzącego; stopy na y = 0, wzrost człowieka."""
import bpy, os, math, numpy as np
import openvdb as vdb

V = lambda *a: np.array(a, np.float32)
def unit(v): return np.asarray(v) / np.linalg.norm(v)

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

HEBREW = '/Applications/Blender.app/Contents/Resources/' + bpy.app.version_string[:3] + '/datafiles/fonts/'
def letters(text, at, size=0.2):
    """Złote litery; każda osobno, więc kierunek pisma ustala rozmieszczenie."""
    font = bpy.data.fonts.load(next(os.path.join(HEBREW, f) for f in os.listdir(HEBREW) if 'Hebrew' in f)) if any(ord(q) > 0x590 for q in text) else None; out = []
    for q, (p, a) in zip(text, at):
        k = bpy.data.curves.new('l', 'FONT'); k.body = q; k.size = size; k.extrude = 0.02; k.align_x = 'CENTER'; k.align_y = 'CENTER'; k.resolution_u = 2; k.offset = 0.006
        if font: k.font = font
        o = bpy.data.objects.new('l', k); bpy.context.collection.objects.link(o); o.location = (p[0], -p[2], p[1]); o.rotation_euler = (math.pi / 2, -a, 0); out.append(o)
    return out
