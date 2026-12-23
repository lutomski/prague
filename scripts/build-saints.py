"""Blender: pozostałe 28 posągów i grup mostu Karola, każda według zdjęć prawdziwej.
Układ grupy: x w prawo patrzącego z jezdni, y od nawierzchni w górę, z do patrzącego.
Ostatnie cztery to pomniki na placach. Uruchomienie: blender -b --factory-startup -P scripts/build-saints.py -- [--only a,b] [--part i/n] [--preview katalog]
Bez --preview zapisuje części do .cache/saints; `scripts/pack-saints.ts` składa z nich public/props/saints.bin."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d=None: ARG[ARG.index(k) + 1] if k in ARG else d
H = 0.0125

# --- Postać ---------------------------------------------------------------
def shift(c, dy, fn):
    """Rysuje górę ciała tak, jakby stała: `dy` mówi, o ile klęczący albo siedzący jest niżej."""
    keep = c.y; c.y = c.y + dy; fn(); c.y = keep

def fold(c, rows, seed, amp=1.0): return c.cloth(rows, [(5, 0.8 * amp), (8, 0.62 * amp), (13, 0.34 * amp)], seed, 0.72)

def arm(c, q, e, w, way, up=(0, 0, 1), curl=0.35, wide=False, bare=False):
    s = V(0.2 * q, 1.41, -0.01); e, w = V(*e), V(*w); a = 0.062 if bare else 0.082
    c.add(c.limb(s, e, a, a * 0.9), 0.03); c.add(c.limb(e, w, a * 0.86, 0.036 if bare else 0.055), 0.02)
    if wide: c.add(c.limb(e + (w - e) * 0.35, w + V(0, -0.1, 0), 0.07, 0.075), 0.03); c.add(c.limb(e + (w - e) * 0.6 - V(0, 0.08, 0), e + (w - e) * 0.75 - V(0, 0.22, 0), 0.055, 0.04), 0.06)
    d = unit(w - e); c.add(c.limb(w, w + d * 0.03, 0.034, 0.03), 0.01); hand(c, w + d * 0.02, way, up, curl=curl)

def hair(h, kind, seed=0):
    n = 0.006 * np.sin(h.x * 95 + 6 * np.sin(h.y * 34 + seed)) * np.cos(h.z * 60); face = (0.055 - h.z) * -1
    cap = lambda r=(0.108, 0.13, 0.118), y=0.024: np.maximum(h.ball((0, y, -0.022), r) + n, np.minimum(h.z - 0.04, 0.062 - h.y))
    if kind == 'curls':
        g = np.random.default_rng(seed + 5); h.add(cap(), 0.01)
        for i in range(26): a, b = g.uniform(-2.3, 2.3), g.uniform(-0.5, 1.3); h.add(h.ball((0.103 * math.sin(a + math.pi) * math.cos(b), 0.02 + 0.115 * math.sin(b), -0.022 + 0.108 * math.cos(a + math.pi) * math.cos(b)), 0.027), 0.008)
    if kind in ('short', 'long'): h.add(cap(), 0.01)
    if kind == 'long':
        for q in (-1, 1): h.add(h.limb((0.09 * q, 0.02, -0.02), (0.1 * q, -0.19, 0.01), 0.036, 0.03) + n, 0.015)
        h.add(h.ball((0, -0.09, -0.08), (0.1, 0.13, 0.05)) + n, 0.02)
    if kind == 'tonsure': h.add(np.maximum(h.ball((0, 0.02, -0.02), (0.108, 0.075, 0.115)) + n, np.minimum(h.z - 0.045, 0.055 - h.y)), 0.006)
    if kind in ('veil', 'hood'):
        r = 0.0 if kind == 'veil' else 0.012; h.add(np.maximum(h.ball((0, 0.0, -0.022), (0.122 + r, 0.15 + r, 0.13 + r)), -h.ball((0, -0.02, 0.13), (0.078, 0.115, 0.1))), 0.008); h.add(np.maximum(h.ball((0, -0.17, -0.035), (0.165, 0.16, 0.12)) + n, -h.ball((0, -0.08, 0.13), (0.07, 0.12, 0.09))), 0.03)

def hat(h, kind):
    a, r = np.arctan2(h.x, h.z + 0.012), np.sqrt(h.x ** 2 + (h.z + 0.012) ** 2)
    if kind == 'mitre':
        w = np.interp(h.y, [0.05, 0.2, 0.3, 0.4], [0.098, 0.116, 0.075, 0.004]); d = np.interp(h.y, [0.05, 0.4], [0.108, 0.035]); h.add(np.maximum(np.maximum((np.sqrt((h.x / w) ** 2 + ((h.z + 0.012) / d) ** 2) - 1) * np.minimum(w, d), 0.045 - h.y), h.y - 0.39) * 0.7, 0.004)
        h.add(np.maximum(np.maximum((np.sqrt((h.x / 0.104) ** 2 + ((h.z + 0.012) / 0.113) ** 2) - 1) * 0.1, 0.045 - h.y), h.y - 0.08), 0.004); h.add(np.maximum(np.maximum(np.abs(h.x) - 0.013, (np.sqrt((h.x / w) ** 2 + ((h.z + 0.012) / d) ** 2) - 1.08) * np.minimum(w, d)), np.maximum(0.06 - h.y, h.y - 0.33)), 0.003)
    if kind == 'crown':
        top = 0.115 + 0.05 * np.abs(np.cos(a * 4)) ** 3; h.add(np.maximum(np.maximum(np.abs(r - 0.112 - 0.12 * np.maximum(h.y - 0.06, 0)) - 0.011, 0.055 - h.y), h.y - top) * 0.7, 0.003); h.add(np.sqrt((r - 0.116) ** 2 + (h.y - 0.068) ** 2) - 0.014, 0.003)
    if kind == 'cap':  # Książęca czapka z futrzanym otokiem.
        h.add(h.ball((0, 0.1, -0.012), (0.105, 0.09, 0.11)), 0.004); h.add(np.sqrt((r - 0.1) ** 2 + (h.y - 0.075) ** 2) - 0.027 + 0.004 * np.sin(a * 22) * np.sin(h.y * 190), 0.004); h.add(h.ball((0, 0.2, -0.012), 0.018), 0.01)
    if kind == 'biret':
        px, pz = np.abs(h.x), np.abs(h.z + 0.012); h.add(np.maximum(np.maximum(np.maximum(px, pz) * 0.55 + (px + pz) * 0.36 - np.interp(h.y, [0.05, 0.19], [0.092, 0.112]), 0.05 - h.y), h.y - 0.175) * 0.8, 0.006); h.add(h.ball((0, 0.185, -0.012), 0.022), 0.006)
        for q in (0, 2.094, -2.094): u = math.sin(q), math.cos(q); w = np.abs(h.x * u[1] - (h.z + 0.012) * u[0]) - 0.009; run = h.x * u[0] + (h.z + 0.012) * u[1]; h.add(np.maximum(np.maximum(w, h.y - (0.19 + run * 0.2)), np.maximum(np.maximum(-run, run - 0.1), 0.15 - h.y)) * 0.8, 0.006)
    if kind == 'beret': h.add(h.ball((0.01, 0.115, -0.015), (0.16, 0.045, 0.155)) + 0.0014 * np.sin(a * 9), 0.008); h.add(np.sqrt((r - 0.103) ** 2 + (h.y - 0.075) ** 2) - 0.02, 0.006)
    if kind == 'turban':
        for i in range(4): h.add(np.sqrt((r - 0.112 + 0.012 * i) ** 2 + (h.y - 0.06 - 0.034 * i - 0.014 * np.sin(a + i)) ** 2) - 0.032 + 0.003 * np.sin(a * 16 + i * 2), 0.006)
        h.add(h.ball((0, 0.13, -0.012), (0.09, 0.075, 0.09)), 0.01)

def wings(c, q, up=0.3, out=0.5, z=-0.16, y=1.32):
    """Skrzydło z trzech rzędów piór; `out` rozchyla, `up` unosi końce."""
    for row, (L, w, n) in enumerate(((0.95, 0.05, 8), (0.62, 0.048, 7), (0.36, 0.042, 6))):
        for i in range(n):
            t = i / (n - 1); root = V(q * (0.07 + 0.27 * out * (1 - t) + 0.05), y + 0.2 * up + 0.34 * (1 - t) * (0.4 + up) - 0.12 * t, z - 0.02 - 0.05 * (1 - t) + 0.018 * row); d = unit(V(q * (0.18 + out * 0.5 * (1 - t)), -1 + 0.35 * (1 - t) * up, -0.04)); l = L * (0.62 + 0.38 * math.sin(math.pi * (0.25 + 0.6 * t)))
            A = frame(d, (0.25 * q, 0, 1)); c.add(c.box(root + d * l / 2, (w * (1 - 0.15 * t), l / 2, 0.011), A, 0.01), 0.006)
    c.add(c.limb((0.07 * q, y, z + 0.03), (q * (0.12 + 0.3 * out), y + 0.34 * (0.4 + up) + 0.2 * up, z - 0.02), 0.05, 0.04), 0.03)

def saint(name, tris=5200, robe='habit', mantle=None, L=None, R=None, tilt=0.1, turn=0.0, beard=False, long_beard=0, hairs=None, cap=None, extra=None, seed=1, sway=0.035, drop=0, lo=(-0.78, -0.03, -0.55), hi=(0.78, 2.2, 0.68), knee=1, at=(0, 1.66, 0.035), wing=None, h=H):
    """Składa postać z szat, płaszcza, ramion i głowy. L i R to ramiona po lewej i prawej patrzącego."""
    c = Clay(lo, hi, h); up = lambda fn: shift(c, drop, fn)
    if drop:  # Klęczy: uda w przód, stopy z tyłu.
        c.add(fold(c, [(0, 0, 0.02, 0.29, 0.36, 0.045), (0.2, 0, 0.03, 0.26, 0.3, 0.035), (0.42, 0, 0, 0.22, 0.2, 0.02), (0.62, 0, -0.02, 0.185, 0.145, 0.01)], seed)); c.add(c.limb((0.09 * knee, 0.34, 0.05), (0.12 * knee, 0.26, 0.3), 0.12, 0.09), 0.06); c.add(c.limb((-0.1 * knee, 0.3, 0), (-0.13 * knee, 0.1, 0.24), 0.12, 0.08), 0.06)
    elif robe == 'armor':
        for q, k, a in ((-1, (-0.13, 0.5, 0.07), (-0.15, 0.07, 0.03)), (1, (0.13, 0.51, 0.03), (0.16, 0.07, -0.02))):
            c.add(c.limb((0.09 * q, 0.93, 0), k, 0.1, 0.066), 0.015); c.add(c.limb(k, a, 0.066, 0.045), 0.012); c.add(c.ball(V(*k) + V(0, 0, 0.03), (0.062, 0.062, 0.05)), 0.004); c.add(c.limb(V(*a) + V(0, -0.03, 0), V(*a) + V(0.05 * q, -0.045, 0.16), 0.044, 0.028), 0.015)
        c.add(fold(c, [(0.62, 0, 0, 0.225, 0.175, 0.03), (0.95, 0, 0, 0.18, 0.138, 0.01), (1.04, 0, 0, 0.16, 0.125, 0)], seed), 0.006); c.add(c.ball((0, 1.24, 0.005), (0.185, 0.25, 0.145)), 0.02); c.add(c.cloth([(1.0, 0, 0, 0.172, 0.138, 0), (1.04, 0, 0, 0.172, 0.138, 0)], [(3, 0)], 1), 0.004)
    elif robe == 'tunic':
        for q in (-1, 1): k = V(0.12 * q, 0.5, 0.06 - 0.03 * q * knee); c.add(c.limb((0.09 * q, 0.85, 0), k, 0.095, 0.062), 0.015); c.add(c.limb(k, (0.15 * q, 0.08, -0.02 * q * knee), 0.06, 0.038), 0.012); c.add(c.ball(k - V(0, 0.15, 0.03), (0.055, 0.11, 0.058)), 0.02); c.add(c.limb((0.15 * q, 0.04, -0.02 * q * knee), (0.19 * q, 0.025, 0.14 - 0.02 * q * knee), 0.042, 0.026), 0.015)
        c.add(fold(c, [(0.5, 0, 0.01, 0.25, 0.195, 0.045), (0.8, 0, 0, 0.215, 0.17, 0.028), (1.02, 0, 0, 0.165, 0.13, 0.01), (1.42, 0, -0.01, 0.19, 0.128, 0.006)], seed), 0.008)
    elif robe == 'bare':
        for q in (-1, 1): k = V(0.1 * q, 0.5, 0.05 - 0.03 * q * knee); c.add(c.limb((0.08 * q, 0.88, 0), k, 0.09, 0.058), 0.015); c.add(c.limb(k, (0.11 * q, 0.07, -0.03 * q * knee), 0.055, 0.034), 0.012); c.add(c.ball(k - V(0, 0.14, 0.03), (0.05, 0.1, 0.052)), 0.02); c.add(c.limb((0.11 * q, 0.03, -0.03 * q * knee), (0.14 * q, 0.02, 0.13 - 0.03 * q * knee), 0.036, 0.022), 0.012); c.add(c.ball((0.075 * q, 1.29, 0.085), (0.078, 0.06, 0.035)), 0.02)
        c.add(c.ball((0, 1.24, 0), (0.165, 0.2, 0.11)), 0.02); c.add(c.ball((0, 1.02, 0), (0.13, 0.17, 0.09)), 0.05); c.add(fold(c, [(0.66, 0, 0.01, 0.2, 0.155, 0.045), (0.85, 0, 0, 0.175, 0.135, 0.025), (0.97, 0, 0, 0.15, 0.11, 0.01)], seed), 0.008)
    else:
        w = robe == 'woman'; c.add(fold(c, [(0, 0, 0.02, 0.31 if w else 0.275, 0.26 if w else 0.23, 0.055 if w else 0.038), (0.5, 0.01, 0, 0.245 if w else 0.225, 0.2 if w else 0.18, 0.04 if w else 0.026), (1.0, 0, 0, 0.17 if w else 0.19, 0.135 if w else 0.148, 0.014), (1.12, 0, 0, 0.152 if w else 0.185, 0.12 if w else 0.14, 0.008), (1.42, 0, -0.01, 0.18, 0.125, 0.004)], seed)); c.add(c.ball((0.09 * knee, 0.57, 0.11), (0.095, 0.23, 0.1)), 0.08)
        if w: [c.add(c.ball((0.07 * q, 1.26, 0.09), (0.065, 0.06, 0.05)), 0.03) for q in (-1, 1)]
        for q in (-1, 1): c.add(c.limb((0.1 * q, 0.03, 0.17), (0.14 * q, 0.022, 0.29), 0.042, 0.028), 0.015)
        if robe == 'habit': b = np.sqrt((np.sqrt((c.x / 0.2) ** 2 + (c.z / 0.155) ** 2) * 0.17 - 0.172) ** 2 + (c.y - 1.0) ** 2) - 0.014; c.add(b, 0.004); c.add(c.limb((-0.07 * knee, 0.99, 0.155), (-0.08 * knee, 0.45, 0.215), 0.012, 0.014), 0.004)
    def upper():
        if drop: c.add(fold(c, [(1.0, 0, 0, 0.185, 0.145, 0.012), (1.42, 0, -0.01, 0.19, 0.125, 0.004)], seed), 0.03)
        c.add(c.limb((-0.17, 1.42, -0.01), (0.17, 1.42, -0.01), 0.085 if robe != 'bare' else 0.066, 0.085 if robe != 'bare' else 0.066), 0.05); c.add(c.limb((0, 1.4, 0), (at[0] * 0.7, 1.58, 0.012), 0.075, 0.056), 0.04)
        for q, a in ((-1, L), (1, R)):
            if a: arm(c, q, **a)
        if mantle == 'cape':  # Mucet i kaptur zakonnika.
            c.add(c.cloth([(1.08, 0, 0, 0.35, 0.2, 0.03), (1.25, 0, -0.005, 0.325, 0.19, 0.02), (1.4, 0, -0.012, 0.275, 0.165, 0.008), (1.49, 0, -0.01, 0.18, 0.13, 0.003), (1.55, 0, 0, 0.09, 0.085, 0)], [(6, 0.5), (11, 0.4)], seed + 7, 0.8), 0.014); c.add(c.ball((0, 1.47, -0.1), (0.13, 0.09, 0.085)), 0.03)
        if mantle in ('cope', 'cloak', 'drape', 'wrap'):
            m = fold(c, [(0.08 + drop, 0, -0.03, 0.35, 0.27, 0.06), (0.6 + drop * 0.5, 0, -0.02, 0.32, 0.23, 0.045), (1.05, 0, -0.012, 0.3, 0.195, 0.02), (1.38, 0, -0.012, 0.25, 0.16, 0.008), (1.5, 0, -0.01, 0.12, 0.1, 0)], seed + 3); gap = {'cope': np.interp(c.y, [0, 1.1, 1.42], [0.24, 0.17, 0.02]) - np.abs(c.x), 'cloak': np.where(c.y > 1.36, 0.05 - np.abs(c.x), 9.0), 'drape': 0.72 - (c.y + 0.5 * knee * c.x), 'wrap': np.full_like(c.y, -9)}[mantle]
            c.add(np.where(c.z > -0.01, np.maximum(m, gap), m), 0.012)
            if mantle == 'cope': c.add(c.box((0, 1.4, 0.14), (0.05, 0.028, 0.02), r=0.008), 0.006)
        if wing: [wings(c, q, **wing) for q in (-1, 1)]
        f, k = head(c, at, tilt, turn, beard=beard)
        if long_beard: k.add(k.ball((0, -0.15 - long_beard / 2, 0.075), (0.052, 0.05 + long_beard, 0.034)) + 0.005 * np.sin(k.x * 210 + 7 * np.sin(k.y * 40)), 0.02)
        if hairs: hair(k, hairs, seed)
        if cap: hat(k, cap)
        c.add(k.d, 0.012)
        if extra: extra(c)
    up(upper); return cast(c, name, tris, sway)

def cast(c, name, tris, sway=0.0):
    """Odlew: siatka z gliny jako tablice wierzchołków i trójkątów, pełna i uproszczona na daleki plan."""
    tris = int(tris * 0.66)
    o = c.mesh(name, tris, sway); out = []
    for k in (0, 1):
        if k: bpy.context.view_layer.objects.active = o; o.select_set(True); e = o.modifiers.new('D', 'DECIMATE'); e.ratio = min(1, max(260, tris * 0.11) / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='D')
        m = o.data; v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3)[:, [0, 2, 1]] * V(1, 1, -1); f = np.array([p.vertices[:] for p in m.polygons], np.int32); out.append((v, f))
    bpy.data.objects.remove(o); return out

def putto(name='putto', L=((-0.2, 0.62, 0.08), (-0.26, 0.78, 0.14)), R=((0.2, 0.55, 0.1), (0.12, 0.5, 0.2)), seed=1, tris=2200, wing=True, tilt=0.0, turn=0.3, sit=False):
    """Pulchne dziecko ze wstęgą na biodrach, wzrost 1 m."""
    c = Clay((-0.45, -0.03, -0.35), (0.45, 1.12, 0.45), 0.011); c.add(c.ball((0, 0.47, 0.01), (0.12, 0.13, 0.105))); c.add(c.ball((0, 0.62, 0), (0.11, 0.12, 0.085)), 0.04)
    for q in (-1, 1): k = V(0.09 * q, 0.36, 0.2) if sit else V(0.08 * q, 0.22, 0.05 - 0.04 * q); a = V(0.1 * q, 0.1, 0.22) if sit else V(0.09 * q, 0.04, -0.04 * q); c.add(c.limb((0.06 * q, 0.4, 0), k, 0.078, 0.055), 0.02); c.add(c.limb(k, a, 0.052, 0.034), 0.01); c.add(c.limb(a, a + V(0.02 * q, -0.015, 0.075), 0.032, 0.022), 0.008)
    for q, (e, w) in ((-1, L), (1, R)): c.add(c.limb((0.1 * q, 0.7, 0), e, 0.046, 0.038), 0.015); c.add(c.limb(e, w, 0.037, 0.026), 0.008); c.add(c.ball(w, 0.032), 0.008)
    c.add(fold(c, [(0.3, 0, 0, 0.16, 0.13, 0.04), (0.46, 0, 0, 0.14, 0.12, 0.02)], seed), 0.012); c.add(c.limb((-0.12, 0.45, -0.08), (0.2, 0.3, -0.16), 0.05, 0.03), 0.03); c.add(c.limb((0, 0.72, 0), (0, 0.8, 0.01), 0.045, 0.042), 0.02)
    if wing:
        for q in (-1, 1):
            for i in range(5): d = unit(V(q * (0.9 - 0.16 * i), 0.55 - 0.3 * i, -0.25)); c.add(c.box(V(0.05 * q, 0.66, -0.09) + d * 0.13, (0.028, 0.13 - 0.01 * i, 0.009), frame(d, (0.2 * q, 0, 1)), 0.008), 0.008)
    f, h = head(c, (0, 0.89, 0.02), tilt, turn, beard=False, size=1.05); hair(h, 'curls', seed); c.add(h.d, 0.01); return cast(c, name, tris)

def rock(name, w, hgt, d, seed=1, clouds=False, cave=None, tris=5000, h=0.03, top=0.35):
    c = Clay((-w * 1.15, -0.05, -d * 1.2), (w * 1.15, hgt * 1.1, d * 1.2), h); g = np.random.default_rng(seed)
    if not clouds: k = np.interp(c.y, [0, hgt], [1, top]); c.add(np.maximum((np.sqrt((c.x / (w * k)) ** 2 + (c.z / (d * k)) ** 2) - 1) * d * 0.6 * k, c.y - hgt))
    for i in range(int(46 + 40 * w * hgt)):
        t = g.uniform(0, 1); k = 1 + (top - 1) * t; a = g.uniform(0, 6.28); p = V(w * k * 0.86 * math.sin(a), t * hgt * 0.97, d * k * 0.86 * math.cos(a)); s = (0.16 + 0.1 * g.uniform()) * (0.6 + 0.35 * min(w, 1.4))
        c.add(c.ball(p, V(1.15, 0.85, 1) * s) if clouds else c.box(p, g.uniform(0.45, 1.05, 3) * s, frame(g.uniform(-1, 1, 3) + V(0, 1.4, 0), g.uniform(-1, 1, 3)), 0.03), 0.05 if clouds else 0.03)
    if clouds: c.add(np.maximum(np.sqrt((c.x / (w * 0.75)) ** 2 + (c.z / (d * 0.75)) ** 2) - 1, np.abs(c.y - hgt / 2) - hgt / 2) * d * 0.5)
    if cave: x, y, r = cave; c.cut(np.maximum(c.limb((x, 0, d), (x, y, d), r, r), 0.12 * d - c.z), 0.03)
    return cast(c, name, tris)

# --- Zwierzęta i przedmioty z gliny ---------------------------------------
def lion(name='lion', tris=2600):
    c = Clay((-0.55, -0.03, -0.3), (0.62, 0.72, 0.36), 0.0125); m = 0.01 * np.sin(c.x * 80 + 6 * np.sin(c.y * 40)) * np.cos(c.z * 55); c.add(c.limb((-0.3, 0.24, -0.02), (0.18, 0.28, 0.02), 0.15, 0.15)); c.add(c.ball((0.3, 0.42, 0.06), (0.17, 0.2, 0.17)) + m, 0.03); c.add(c.ball((0.38, 0.45, 0.15), (0.085, 0.09, 0.09)), 0.02); c.add(c.ball((0.42, 0.41, 0.23), (0.05, 0.042, 0.045)), 0.02); c.cut(c.limb((0.38, 0.385, 0.27), (0.46, 0.385, 0.26), 0.01, 0.01), 0.005)
    for x, z in ((0.28, 0.16), (0.1, -0.14), (-0.3, 0.13), (-0.34, -0.14)): c.add(c.limb((x, 0.2, z), (x + 0.12, 0.03, z + 0.02), 0.06, 0.042), 0.03)
    c.add(c.limb((-0.44, 0.26, -0.02), (-0.5, 0.05, 0.12), 0.03, 0.022), 0.03); return cast(c, name, tris)
def deer(name='deer'):
    c = Clay((-0.3, -0.02, -0.4), (0.3, 1.25, 0.4), 0.012); c.add(c.limb((0, 0, -0.15), (0, 0.45, 0.02), 0.15, 0.085)); c.add(c.limb((0, 0.45, 0.02), (0, 0.5, 0.1), 0.085, 0.08), 0.03); c.add(c.limb((0, 0.5, 0.1), (0, 0.4, 0.31), 0.075, 0.04), 0.02)
    for q in (-1, 1):
        c.add(c.ball((0.11 * q, 0.57, 0.03), (0.07, 0.03, 0.04)), 0.01); p = [V(0.04 * q, 0.56, 0.06), V(0.14 * q, 0.78, -0.02), V(0.2 * q, 1.0, 0.02), V(0.15 * q, 1.2, 0.08)]
        for a, b in zip(p, p[1:]): c.add(c.limb(a, b, 0.02, 0.017), 0.008)
        for i, t in ((1, (0.1, 0.12, 0.14)), (2, (0.09, 0.1, 0.1))): c.add(c.limb(p[i], p[i] + V(t[0] * q, t[1], t[2]), 0.016, 0.009), 0.006)
    return cast(c, name, 1800)
def dog(name='dog'):
    c = Clay((-0.35, -0.02, -0.2), (0.45, 0.6, 0.25), 0.012); c.add(c.limb((-0.2, 0.22, 0), (0.12, 0.3, 0), 0.1, 0.11)); c.add(c.limb((0.12, 0.3, 0), (0.2, 0.44, 0.05), 0.08, 0.075), 0.02); c.add(c.limb((0.2, 0.44, 0.05), (0.33, 0.4, 0.08), 0.07, 0.035), 0.01)
    for x, z in ((0.14, 0.08), (0.12, -0.08), (-0.2, 0.09), (-0.2, -0.09)): c.add(c.limb((x, 0.22, z), (x + 0.02, 0.02, z), 0.045, 0.03), 0.02)
    return cast(c, name, 1300)
def disc(name, r, relief_=True, tris=1200):
    """Okrągła albo owalna tarcza z obramieniem."""
    rx, ry = r; c = Clay((-rx - 0.06, -ry - 0.06, -0.09), (rx + 0.06, ry + 0.06, 0.12), 0.011); w = (np.sqrt((c.x / rx) ** 2 + (c.y / ry) ** 2) - 1) * min(rx, ry); c.add(np.maximum(w, np.abs(c.z) - 0.03)); c.add(np.sqrt(w ** 2 + (c.z - 0.02) ** 2) - 0.03, 0.01)
    if relief_: c.add(c.ball((0, 0, 0.02), (rx * 0.4, ry * 0.45, 0.05)) + 0.008 * np.sin(c.x * 60) * np.cos(c.y * 45), 0.02)
    return cast(c, name, tris)
def banner(name='banner'):
    c = Clay((-0.05, -0.75, -0.12), (0.5, 0.05, 0.12), 0.011); z = 0.045 * np.sin(c.x * 15 + c.y * 3); w = np.interp(c.y, [-0.75, -0.55, 0], [0.05, 0.3, 0.42]); c.add(np.maximum(np.maximum(np.abs(c.z - z) - 0.016, np.maximum(-c.x, c.x - w)), np.maximum(c.y, -0.72 - c.y)) * 0.7); return cast(c, name, 900)
def flesh_lying(name='lying'):
    """Martwy Chrystus na kolanach Marii: tułów wsparty po lewej, nogi w prawo."""
    c = Clay((-1.0, -0.35, -0.35), (1.15, 0.75, 0.5), 0.0125); c.add(c.limb((-0.55, 0.4, 0.05), (-0.18, 0.18, 0.08), 0.15, 0.12)); c.add(c.limb((-0.18, 0.18, 0.08), (0.02, 0.12, 0.08), 0.125, 0.13), 0.04); c.add(c.limb((-0.6, 0.45, -0.12), (-0.55, 0.42, 0.22), 0.07, 0.07), 0.04)
    for q, k, a in ((-1, (0.42, 0.3, 0.0), (0.82, 0.02, 0.0)), (1, (0.45, 0.2, 0.2), (0.88, -0.04, 0.16))): c.add(c.limb((0.05, 0.12, 0.08 + 0.07 * q), k, 0.1, 0.068), 0.02); c.add(c.limb(k, a, 0.066, 0.04), 0.012); c.add(c.limb(a, V(*a) + V(0.07, 0.09, 0.03), 0.038, 0.024), 0.012)
    c.add(c.limb((-0.55, 0.42, 0.22), (-0.42, 0.12, 0.33), 0.055, 0.045), 0.015); c.add(c.limb((-0.42, 0.12, 0.33), (-0.36, -0.16, 0.34), 0.042, 0.028), 0.01); c.add(c.ball((-0.35, -0.22, 0.34), (0.035, 0.06, 0.025)), 0.01); c.add(fold(c, [(-0.12, 0.02, 0.1, 0.24, 0.17, 0.04), (0.24, -0.04, 0.09, 0.19, 0.14, 0.02)], 5), 0.012)
    c.add(c.limb((-0.58, 0.46, 0.04), (-0.68, 0.54, 0.08), 0.055, 0.05), 0.02); f, h = head(c, (-0.78, 0.6, 0.12), -0.5, -0.6, beard=True, size=1.0); hair(h, 'long', 2); c.add(h.d, 0.012); return cast(c, name, 5200)
def flesh_bowed(name='bowed'):
    """Chrystus zwieszony z krzyża ku klęczącej Luitgardzie; środek belek w (0, 0, 0)."""
    c = Clay((-1.0, -1.7, -0.12), (0.85, 0.5, 0.75), 0.0135); c.add(c.limb((-0.12, -0.2, 0.3), (0.02, -0.62, 0.16), 0.155, 0.115)); c.add(c.limb((-0.3, -0.12, 0.3), (0.12, -0.05, 0.2), 0.07, 0.07), 0.04); c.add(c.limb((0.14, -0.04, 0.18), (0.4, 0.12, 0.08), 0.054, 0.045), 0.02); c.add(c.limb((0.4, 0.12, 0.08), (0.62, 0.26, 0.06), 0.043, 0.028), 0.01); hand(c, (0.62, 0.26, 0.06), (1, 0.35, 0), (0, 0, 1), curl=0.6)
    c.add(c.limb((-0.32, -0.14, 0.32), (-0.52, -0.4, 0.46), 0.056, 0.048), 0.02); c.add(c.limb((-0.52, -0.4, 0.46), (-0.55, -0.68, 0.5), 0.045, 0.03), 0.01); hand(c, (-0.55, -0.68, 0.5), (0, -1, 0.1), (0.3, 0, 1), curl=0.4)
    for q in (-1, 1): k = V(0.02 + 0.09 * q, -1.08, 0.34); c.add(c.limb((0.03 + 0.07 * q, -0.68, 0.16), k, 0.092, 0.062), 0.02); c.add(c.limb(k, (0.05 + 0.03 * q, -1.5, 0.14), 0.058, 0.034), 0.012); c.add(c.limb((0.05 + 0.03 * q, -1.5, 0.14), (0.04 + 0.03 * q, -1.62, 0.22), 0.034, 0.022), 0.01)
    c.add(fold(c, [(-0.95, 0.02, 0.2, 0.2, 0.17, 0.05), (-0.62, 0.03, 0.15, 0.145, 0.12, 0.02)], 9), 0.012); c.add(c.limb((-0.16, -0.06, 0.32), (-0.24, 0.04, 0.4), 0.056, 0.05), 0.02); f, h = head(c, (-0.28, 0.1, 0.46), 0.75, -0.45, beard=True, size=1.0); hair(h, 'long', 4); c.add(h.d, 0.012); return cast(c, name, 5600)

# --- Grupa ----------------------------------------------------------------
class Faces(Parts):
    """Ściany z własnymi wierzchołkami, więc krawędzie kamienia zostają ostre."""
    def put(self, v, f):
        for q in f: n = len(self.v); self.v += [tuple(v[i]) for i in q]; self.f.append([n + i for i in range(len(q))])
class Group:
    def __init__(self): self.near, self.far, self.base, self.gold, self.posts = [], [], Faces(), Parts(), []
    def put(self, m, x=0, y=0, z=0, turn=0.0, s=1.0, tip=0.0, flip=False):
        """Stawia odlew; `turn` obraca w prawo patrzącego, `tip` przechyla w płaszczyźnie widoku. Zwraca przelicznik punktów figury."""
        ct, st, cp, sp = math.cos(turn), math.sin(turn), math.cos(tip), math.sin(tip); M = (np.array([[cp, sp, 0], [-sp, cp, 0], [0, 0, 1]]) @ np.array([[ct, 0, st], [0, 1, 0], [-st, 0, ct]])).astype(np.float32) * s; k = V(-1, 1, 1) if flip else V(1, 1, 1); T = lambda p: (np.asarray(p, np.float32) * k) @ M.T + V(x, y, z)
        for l, (v, f) in ((self.near, m[0]), (self.far, m[1])): l.append((T(v), f[:, ::-1] if flip else f))
        return T
    def tier(self, x, z, prof, n=4, turn=0.0):
        """Kamienny cokół z profilu [(y, pół szerokości, pół głębokości)]; `n` boków, 4 to prostokąt."""
        u = [(math.sin(a), math.cos(a)) for a in (2 * math.pi * (i + 0.5) / n for i in range(n))]; k = math.sqrt(2) if n == 4 else 1; ct, st = math.cos(turn), math.sin(turn); R = [[V(x + (a * k * w) * ct + (b * k * d) * st, y, z - (a * k * w) * st + (b * k * d) * ct) for a, b in u] for y, w, d in prof]
        for a, b in zip(R, R[1:]): self.base.put(a + b, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)])
        self.base.put(R[-1], [list(range(n))])
    def ped(self, x, z, y0, y1, w, d, waist=0.86, turn=0.0, n=4, plate=True):
        """Typowy cokół: stopa, trzon z wcięciem, gzyms i tablica z przodu."""
        h = y1 - y0; a, b = w / 2, d / 2; self.tier(x, z, [(y0, a * 1.12, b * 1.12), (y0 + h * 0.1, a * 1.12, b * 1.12), (y0 + h * 0.13, a, b), (y0 + h * 0.18, a * waist * 1.04, b * waist * 1.04), (y0 + h * 0.5, a * waist * 0.97, b * waist * 0.97), (y0 + h * 0.8, a * waist, b * waist), (y0 + h * 0.84, a * 0.98, b * 0.98), (y0 + h * 0.89, a * 1.02, b * 1.02), (y0 + h * 0.92, a * 1.16, b * 1.16), (y0 + h * 0.97, a * 1.18, b * 1.18), (y1, a * 1.05, b * 1.05)], n, turn)
        if plate: self.base.box((x, y0 + h * 0.49, z + b * waist * 0.98), (a * 0.56, h * 0.24, 0.025)); self.base.box((x, y0 + h * 0.49, z + b * waist * 0.98), (a * 0.66, h * 0.28, 0.012))
    def slab(self, x, y0, y1, z, w, d): self.tier(x, z, [(y0, w / 2, d / 2), (y1, w / 2, d / 2)])
    def bar(self, a, b, r, gold=True, **k): (self.gold if gold else self.base).tube([a, b], r, 6)
    def cross(self, p, h, r=0.018, gold=True, tip=0.0):
        g = self.gold if gold else self.base; c, s = math.cos(tip), math.sin(tip); q = lambda x, y: V(*p) + V(x * c + y * s, y * c - x * s, 0); g.tube([q(0, 0), q(0, h)], r, 6); g.tube([q(-h * 0.3, h * 0.68), q(h * 0.3, h * 0.68)], r, 6)
    def halo(self, T, at=(0, 1.86, -0.06), r=0.24, n=5):
        c = T(at); s = np.linalg.norm(T((0, 1, 0)) - T((0, 0, 0))); [self.gold.star(c + V(math.sin(a), 0.25 * math.cos(a) + 0.05, math.cos(a)) * r * s, 0.05 * s, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)) for a in (2 * math.pi * k / n for k in range(n))]; self.gold.tube([c + V(math.sin(a), 0.25 * math.cos(a) + 0.05, math.cos(a)) * r * s for a in np.linspace(0, 6.12, 28)], 0.006 * s, 5, True)
    def ledge(self, w=2.6, d=1.5, y=1.15): self.tier(0, 0, [(0, w / 2, d / 2), (y - 0.16, w / 2, d / 2), (y - 0.16, w / 2 + 0.06, d / 2 + 0.06), (y, w / 2 + 0.06, d / 2 + 0.06)])

A = lambda e, w, way, up=(0, 0, 1), curl=0.35, **k: dict(e=e, w=w, way=way, up=up, curl=curl, **k)
DOWN_L, DOWN_R = A((-0.32, 1.13, 0.02), (-0.33, 0.88, 0.12), (0, -1, 0.3), (-1, 0, 0.3)), A((0.32, 1.13, 0.02), (0.33, 0.88, 0.12), (0, -1, 0.3), (1, 0, 0.3))
CHEST_L, CHEST_R = A((-0.31, 1.13, 0.05), (-0.09, 1.2, 0.21), (1, 0.35, 0), wide=True), A((0.31, 1.13, 0.05), (0.09, 1.2, 0.21), (-1, 0.35, 0), wide=True)
HOLD_L, HOLD_R = A((-0.33, 1.12, 0.03), (-0.2, 1.06, 0.26), (0.5, 0.3, 0.8), (0, 1, -0.2), 0.8, wide=True), A((0.33, 1.12, 0.03), (0.2, 1.06, 0.26), (-0.5, 0.3, 0.8), (0, 1, -0.2), 0.8, wide=True)
UP_L, UP_R = A((-0.36, 1.33, 0.1), (-0.47, 1.62, 0.2), (-0.2, 1, 0.15), curl=0.3), A((0.36, 1.33, 0.1), (0.47, 1.62, 0.2), (0.2, 1, 0.15), curl=0.3)
OUT_L, OUT_R = A((-0.39, 1.24, 0.08), (-0.6, 1.2, 0.26), (-0.9, 0.05, 0.4), (0, 1, 0.3), 0.2), A((0.39, 1.24, 0.08), (0.6, 1.2, 0.26), (0.9, 0.05, 0.4), (0, 1, 0.3), 0.2)
def book(c, p, up=(0.1, 1, -0.3), z=(0, 0.3, 1), s=1.0): F = frame(up, z); c.add(c.box(p, (0.095 * s, 0.13 * s, 0.03), F, 0.008), 0.004); c.cut(np.maximum(np.maximum(c.box(V(*p) + F[0] * 0.012, (0.1 * s, 0.118 * s, 0.021), F), -c.box(p, (0.08 * s, 0.2 * s, 0.2), F)), -9), 0.002)
def orb(c, p, r=0.07): c.add(c.ball(p, r)); c.add(c.limb(V(*p) + V(0, r, 0), V(*p) + V(0, r + 0.07, 0), 0.01, 0.01), 0.006); c.add(c.limb(V(*p) + V(-0.03, r + 0.045, 0), V(*p) + V(0.03, r + 0.045, 0), 0.009, 0.009), 0.003)
def child(c, p, s=0.5, turn=0.4, arm_=(0.1, 0.12, 0.12)):
    """Dzieciątko na ręku: tułów, nogi, rączka i głowa z lokami."""
    p = V(*p); c.add(c.ball(p, V(0.13, 0.17, 0.115) * s * 1.6), 0.01); [c.add(c.limb(p + V(0.05 * q, -0.1, 0.05) * s * 1.6, p + V(0.08 * q - 0.02, -0.3 + 0.05 * q, 0.16) * s * 1.6, 0.052 * s * 1.6, 0.03 * s * 1.6), 0.01) for q in (-1, 1)]; c.add(c.limb(p + V(0.08, 0.1, 0.04) * s * 1.6, p + V(*arm_) * s * 2, 0.035 * s * 1.6, 0.024 * s * 1.6), 0.008)
    keep = c.d; f, h = head(c, p + V(0, 0.33, 0.03) * s * 1.6, 0.05, turn, beard=False, size=1.25 * s * 1.25); hair(h, 'curls', 3); c.add(h.d, 0.012)
def crozier(g, T, p, top=2.35, foot=0.02):
    a, b = V(*p), V(p[0] + 0.02, top, p[2] - 0.02); g.gold.tube([T((p[0], foot, p[2] + 0.05)), T(a), T(b)], 0.017, 6); g.gold.tube([T(b + V(0.085 * (1 - math.cos(t)) * (1 - t / 9), 0.09 * math.sin(t) * (1 - t / 9) + 0.02, 0)) for t in np.linspace(0, 5.2, 16)], np.linspace(0.017, 0.01, 16), 6)
madonna = lambda n, seed=3, scepter=False: saint(n, 5600, 'woman', 'drape', L=A((-0.33, 1.14, 0.06), (-0.27, 1.02, 0.28), (0.3, -0.2, 1), (0, 1, 0), 0.4), R=A((0.32, 1.12, 0.05), (0.18, 1.08, 0.24), (-0.7, 0.2, 0.7), (0, 1, 0), 0.4), tilt=0.12, turn=0.25, hairs='veil', cap='crown', seed=seed, knee=-1, extra=lambda c: child(c, (0.24, 1.32, 0.17), 0.42, -0.2))
angel = lambda n, L, R, seed=5, out=0.35, up=0.35, turn=0.0, extra=None, tris=5600: saint(n, tris, 'woman', None, L=L, R=R, tilt=0.05, turn=turn, hairs='curls', seed=seed, wing=dict(up=up, out=out), extra=extra, lo=(-0.85, -0.03, -0.6))

G = {}
def group(f): G[f.__name__] = f; return f

@group
def bernard(g):
    g.ledge(3.6, 1.6); g.tier(0, 0, [(1.15, 1.62, 0.66), (1.4, 1.62, 0.66), (1.45, 1.45, 0.56), (2.0, 1.4, 0.52), (2.06, 1.5, 0.6), (2.16, 1.5, 0.6)]); g.ped(1.05, 0, 1.4, 2.75, 0.95, 0.95); g.tier(-1.05, 0, [(1.4, 0.5, 0.5), (1.7, 0.42, 0.42), (2.5, 0.4, 0.4), (2.6, 0.5, 0.5), (2.72, 0.5, 0.5)], 16)
    g.put(rock('c', 0.62, 1.75, 0.5, 3, True, top=0.5), 0, 2.1); g.put(rock('c2', 0.42, 0.6, 0.4, 4, True), -0.5, 2.1, 0.2); g.put(madonna('m'), 0, 3.8, 0, 0, 1.06)
    g.put(saint('b', 5400, 'habit', 'cape', L=A((-0.3, 1.2, 0.18), (-0.25, 1.3, 0.42), (-0.3, 0.6, 0.8), (0, 0.5, -1)), R=CHEST_R, tilt=-0.3, turn=-0.6, hairs='tonsure', drop=0.42, seed=8), 1.05, 2.75, 0, -0.55, 1.2)
    a, b = V(-1.35, 3.95, 0.3), V(-0.42, 2.35, 0.55); y = unit(a - b); F = frame(y, (0, 0, 1)); g.base.box((a + b) / 2, (0.085, 0.95, 0.06), F); g.base.box(a - y * 0.42, (0.5, 0.085, 0.06), F)
    for x, yy, z, t, s in ((-1.12, 2.72, 0.0, 0.3, 0.95), (-0.62, 3.0, 0.12, -0.3, 0.85), (0.55, 2.3, 0.35, 0.5, 0.75), (-0.1, 2.2, 0.55, 0, 0.7)): g.put(putto('p', seed=int(x * 9 + 20), sit=yy < 2.5), x, yy, z, t, s)
@group
def dominik(g):
    g.ledge(3.9, 1.6); g.ped(-1.25, 0, 1.15, 2.7, 1.0, 0.95); g.ped(1.25, 0, 1.15, 2.7, 1.0, 0.95); g.ped(0, 0, 1.15, 2.85, 1.25, 1.05, 0.95); g.slab(0, 1.3, 2.5, -0.1, 2.9, 0.6)
    g.put(rock('c', 0.6, 1.6, 0.5, 6, True, top=0.55), 0, 2.8); c = Clay((-0.5, -0.5, -0.5), (0.5, 0.5, 0.5), 0.02); c.add(c.ball((0, 0, 0), 0.4)); g.put(cast(c, 'k', 900), 0, 3.75, 0.12); g.put(madonna('m', 5), 0, 4.1, 0, 0, 1.0)
    g.put(saint('d', 5400, 'habit', 'cape', L=CHEST_L, R=A((0.37, 1.35, 0.08), (0.5, 1.6, 0.18), (0.5, 0.9, 0.1), wide=True), tilt=-0.15, turn=0.7, hairs='tonsure', beard=True, seed=4), -1.3, 2.7, 0, 0.35, 1.2)
    g.put(saint('t', 5400, 'habit', 'cape', R=CHEST_R, L=A((-0.38, 1.36, 0.1), (-0.5, 1.58, 0.2), (-0.3, 1, 0.1), wide=True), tilt=-0.15, turn=-0.7, hairs='tonsure', seed=9, knee=-1, extra=lambda c: book(c, (-0.55, 1.78, 0.2), (0.3, 1, 0), (0.3, 0, 1), 1.15)), 1.3, 2.7, 0, -0.35, 1.2)
    g.put(putto('p', seed=3, sit=True), 0.55, 2.8, 0.4, 0.4, 0.85); g.put(putto('p', seed=6, sit=True), -0.42, 2.8, 0.45, -0.3, 0.8); g.put(dog(), 0.0, 2.85, 0.55, 0, 0.7)
@group
def cyril(g):
    g.slab(0, 0, 1.1, 0, 3.2, 1.6); g.put(rock('r', 1.35, 0.75, 0.75, 5, top=0.95), 0, 1.05); y = 1.75
    g.put(saint('c', 6200, 'habit', 'drape', L=A((-0.33, 1.4, 0.08), (-0.36, 1.72, 0.12), (0, 1, 0), curl=0.1), R=CHEST_R, beard=True, long_beard=0.05, hairs='long', tilt=0.1, seed=2), 0.32, y + 0.62, -0.18, -0.1, 1.42); g.put(saint('m', 5600, 'habit', 'cope', L=HOLD_L, R=HOLD_R, beard=True, long_beard=0.07, hairs='hood', tilt=0.18, turn=-0.2, seed=12, extra=lambda c: book(c, (0, 1.08, 0.33), (0, 1, 0.5), (0, 0.5, 1))), -0.42, y + 0.5, -0.15, 0.2, 1.24)
    g.put(rock('r2', 0.8, 0.75, 0.42, 7, top=0.9), 0, y - 0.05, -0.2); g.put(saint('s', 5000, 'woman', None, L=A((-0.3, 1.2, 0.18), (-0.12, 1.36, 0.34), (0.3, 1, 0.2)), R=A((0.3, 1.2, 0.18), (0.12, 1.36, 0.34), (-0.3, 1, 0.2)), tilt=-0.35, hairs='long', drop=0.42, seed=6), 0.02, y - 0.02, 0.42, 0.1, 1.15)
    g.put(saint('a', 5000, 'tunic', 'cloak', L=DOWN_L, R=CHEST_R, tilt=0.35, turn=0.3, hairs='curls', beard=True, seed=8), -0.9, y - 0.1, 0.25, 0.6, 1.02); g.put(saint('b', 5000, 'woman', 'drape', L=CHEST_L, R=DOWN_R, tilt=0.4, turn=-0.4, hairs='veil', drop=0.42, seed=10), 0.88, y - 0.08, 0.28, -0.6, 1.15)
@group
def anna(g):
    g.ledge(2.2, 1.5); g.ped(0, 0, 1.15, 3.0, 1.35, 1.1, 0.74); g.tier(0, 0, [(3.0, 0.5, 0.4), (3.16, 0.48, 0.38)])
    g.put(saint('a', 7600, 'woman', 'drape', L=A((-0.33, 1.14, 0.08), (-0.26, 0.98, 0.28), (-0.4, -0.5, 0.8)), R=A((0.34, 1.12, 0.06), (0.2, 1.08, 0.26), (-0.6, 0.2, 0.7), (0, 1, 0)), tilt=0.14, turn=-0.2, hairs='veil', seed=4, knee=-1, extra=lambda c: (child(c, (0.3, 1.36, 0.16), 0.46, -0.3, (0.17, 0.1, 0.12)), orb(c, (0.5, 1.5, 0.28), 0.08))), 0.12, 3.16, 0, 0, 1.24)
    g.put(saint('m', 4600, 'woman', 'drape', L=CHEST_L, R=A((0.3, 1.15, 0.12), (0.26, 1.18, 0.34), (0.5, 0.3, 0.7)), tilt=-0.1, turn=0.6, hairs='curls', seed=7), -0.4, 3.16, 0.16, 0.5, 0.86)
@group
def antonin(g):
    g.ledge(2.2, 1.5); g.ped(0, 0, 1.15, 2.75, 1.25, 1.1, 0.85); [g.tier(q * 1.5, -0.35, [(1.15, 0.16, 0.16), (1.18, 0.16, 0.16), (1.22, 0.07, 0.07), (1.35, 0.2, 0.2), (1.6, 0.24, 0.24), (1.66, 0.29, 0.29), (1.72, 0.29, 0.29)], 14) for q in (-1, 1)]
    T = g.put(saint('a', 7600, 'habit', 'cape', L=A((-0.34, 1.12, 0.02), (-0.38, 0.86, 0.1), (0, -1, 0.3), (-1, 0, 0.3)), R=A((0.34, 1.18, 0.06), (0.36, 1.2, 0.3), (0.3, 0.2, 1), (0, 1, 0), wide=True), tilt=0.2, turn=0.45, hairs='tonsure', seed=5), -0.12, 2.75, 0, 0, 1.26)
    g.tier(0.42, 0.12, [(2.75, 0.2, 0.2), (2.9, 0.2, 0.2), (2.98, 0.13, 0.15), (3.6, 0.16, 0.16), (3.68, 0.22, 0.2), (3.78, 0.22, 0.2)]); g.put(putto('p', L=((-0.2, 0.68, 0.06), (-0.32, 0.74, 0.02)), R=((0.2, 0.66, 0.08), (0.24, 0.84, 0.14)), seed=4, wing=False, turn=-0.6, tilt=-0.1), 0.42, 3.78, 0.1, -0.4, 0.86); g.halo(T, r=0.2)
@group
def vit(g):
    g.ledge(2.9, 1.7); g.put(rock('r', 1.25, 2.05, 0.85, 9, cave=(-0.1, 0.3, 0.22), top=0.42, tris=8000), 0, 1.1)
    T = g.put(saint('v', 7400, 'armor', 'cloak', L=A((-0.36, 1.18, 0.06), (-0.12, 1.12, 0.24), (1, 0, 0.2)), R=A((0.36, 1.16, 0.06), (0.14, 1.04, 0.25), (-1, 0.1, 0.2)), tilt=0.15, turn=-0.35, beard=True, hairs='long', cap='cap', seed=6), 0, 3.05, 0, 0, 1.24); g.cross(T((-0.02, 1.98, 0.02)), 0.17, 0.011)
    L = lion(); g.put(L, 0.55, 2.35, 0.42, 0.3, 0.95); g.put(L, -0.75, 1.75, 0.55, 0.2, 0.95, flip=True); g.put(L, 0.72, 1.35, 0.68, 0.1, 0.85)
@group
def kosma(g):
    g.ledge(4.0, 1.6); g.ped(-1.35, 0, 1.15, 2.6, 0.95, 0.9); g.ped(1.35, 0, 1.15, 2.6, 0.95, 0.9); g.ped(0, 0, 1.15, 2.9, 1.0, 0.95, 0.72); g.slab(0, 1.2, 1.5, 0, 2.9, 0.8); g.put(rock('c', 0.55, 0.3, 0.45, 3, True), 0, 2.85)
    T = g.put(saint('s', 6400, 'bare', 'cloak', L=A((-0.36, 1.2, 0.08), (-0.42, 0.98, 0.26), (-0.4, -0.3, 0.9), (0, 1, 0), bare=True), R=A((0.34, 1.16, 0.04), (0.28, 1.28, 0.22), (0, 1, 0.1), (-1, 0, 0.3), 0.9, bare=True), tilt=0.12, turn=-0.15, beard=True, hairs='long', seed=5), 0, 3.05, 0.05, 0, 1.12)
    a, b = T((0.34, 0.1, 0.1)), T((0.24, 2.1, -0.02)); F = frame(b - a, (0, 0, 1)); g.base.box((a + b) / 2, (0.055, np.linalg.norm(b - a) / 2, 0.045), F); g.base.box(b - unit(b - a) * 0.36, (0.42, 0.055, 0.045), F)
    [g.gold.tube([T((0.1 * u, 1.86 + 0.1 * v, -0.03)), T((0.2 * u, 1.86 + 0.22 * v, -0.05))], 0.012, 5) for u, v in ((-1, 0), (0, 1), (1, 0))]
    for q, n, sd in ((-1, 'k', 3), (1, 'd', 8)): g.put(saint(n, 5600, 'habit', 'drape', L=HOLD_L if q < 0 else CHEST_L, R=CHEST_R if q < 0 else HOLD_R, tilt=0.05, turn=-0.4 * q, beard=q > 0, hairs='curls', cap='beret', seed=sd, knee=q, extra=lambda c, q=q: (c.add(c.limb((0.12 * q, 1.06, 0.33), (0.12 * q, 1.16, 0.33), 0.06, 0.05), 0.006), c.add(c.ball((0.12 * q, 1.2, 0.33), 0.035), 0.01))), 1.35 * q, 2.6, 0, -0.2 * q, 1.18)
@group
def norbert(g):
    g.ledge(4.0, 1.6, 1.0); [(g.ped(x, 0, 1.0, y, 1.05, 1.0, 0.9)) for x, y in ((-1.3, 2.75), (0, 3.05), (1.3, 2.75))]; g.slab(0, 1.0, 2.35, -0.15, 3.0, 0.55)
    T = g.put(saint('w', 6000, 'armor', 'cloak', L=A((-0.36, 1.16, 0.05), (-0.4, 1.3, 0.25), (0.2, 1, 0), (1, 0, 0), 0.9), R=A((0.38, 1.14, -0.02), (0.22, 0.98, 0.16), (-1, 0, 0.2)), turn=0.2, beard=True, hairs='short', cap='cap', seed=3), -1.3, 2.75, 0, 0.1, 1.12); g.bar(T((-0.42, 0.02, 0.28)), T((-0.36, 2.35, 0.22)), 0.018, False); g.put(banner(), *T((-0.36, 2.3, 0.22)), 0, 0.85, flip=True)
    T = g.put(saint('n', 6400, 'habit', 'cope', L=CHEST_L, R=A((0.35, 1.2, 0.05), (0.32, 1.42, 0.25), (0, 1, 0.2), (-1, 0, 0), 0.8), beard=True, cap='mitre', turn=-0.1, seed=9), 0, 3.05, 0, 0, 1.22); p = T((0.33, 1.56, 0.27)); g.tier(p[0], p[2], [(p[1], 0.07, 0.06), (p[1] + 0.06, 0.05, 0.05), (p[1] + 0.12, 0.09, 0.07), (p[1] + 0.32, 0.09, 0.07), (p[1] + 0.48, 0.01, 0.01)]); [g.tier(p[0] + q * 0.1, p[2], [(p[1] + 0.12, 0.025, 0.025), (p[1] + 0.3, 0.025, 0.025), (p[1] + 0.4, 0.004, 0.004)]) for q in (-1, 1)]
    T = g.put(saint('z', 6400, 'habit', 'cope', L=A((-0.36, 1.18, 0.05), (-0.14, 1.2, 0.26), (1, 0.2, 0)), R=A((0.35, 1.12, 0.05), (0.24, 1.0, 0.28), (-0.6, 0, 0.6)), beard=True, long_beard=0.05, hairs='long', cap='crown', turn=-0.35, seed=6, knee=-1), 1.3, 2.75, 0, -0.1, 1.2); g.gold.tube([T((0.24, 1.25, 0.36)), T((0.22, 1.02, 0.36)), T((0.12, 0.2, 0.36))], 0.014, 5); g.gold.tube([T((0.15, 1.08, 0.37)), T((0.31, 1.05, 0.37))], 0.013, 5)
@group
def augustin(g):
    g.ledge(2.4, 1.5); g.ped(0, 0, 1.15, 3.1, 1.15, 1.0, 0.8); [g.tier(q * 0.68, 0.05, [(1.33, 0.16, 0.3), (1.6, 0.13, 0.3), (1.85, 0.05, 0.28)]) for q in (-1, 1)]
    T = g.put(saint('a', 7800, 'habit', 'cope', L=A((-0.36, 1.36, 0.08), (-0.44, 1.68, 0.16), (0, 1, 0.1), (1, 0, 0.2), 0.9, wide=True), R=A((0.35, 1.16, 0.06), (0.32, 1.12, 0.3), (0.2, 0.6, 0.6), (-1, 0, 0.2), 0.9), tilt=0.08, turn=-0.15, beard=True, long_beard=0.09, cap='mitre', seed=7, extra=lambda c: (c.add(c.ball((-0.44, 1.86, 0.19), (0.055, 0.06, 0.05)), 0.01), c.add(c.limb((-0.44, 1.9, 0.19), (-0.435, 1.98, 0.19), 0.03, 0.008), 0.01))), -0.05, 3.1, 0, 0, 1.25); crozier(g, T, (0.33, 1.15, 0.36)); g.put(putto('p', R=((0.18, 0.56, 0.12), (0.08, 0.5, 0.24)), L=((-0.18, 0.56, 0.12), (-0.05, 0.48, 0.24)), seed=5, wing=False, tilt=0.35), 0.44, 3.1, 0.28, 0.2, 0.8); [g.base.box((-0.42, 3.13 + 0.06 * i, 0.34), (0.16 - 0.02 * i, 0.03, 0.11)) for i in range(3)]
@group
def kajetan(g):
    g.ledge(2.7, 1.5, 1.3); g.tier(0, 0, [(1.3, 0.85, 0.55), (1.5, 0.8, 0.5), (1.6, 0.6, 0.45), (2.1, 0.85, 0.6), (2.35, 0.9, 0.62), (2.45, 1.0, 0.68), (2.55, 0.95, 0.65)], 20)
    c = Clay((-0.6, -0.05, -0.5), (0.6, 3.5, 0.5), 0.022); r = np.random.default_rng(3); k = np.interp(c.y, [0, 3.0], [0.36, 0.1]); c.add((np.sqrt(c.x ** 2 + c.z ** 2) - k) * 0.9)
    for i in range(52): t = r.uniform(0, 1); a = r.uniform(0, 6.28); w = 0.36 - 0.24 * t; c.add(c.ball((w * math.sin(a), 0.1 + 2.9 * t, w * math.cos(a)), r.uniform(0.09, 0.15) * (1 - 0.3 * t)), 0.04)
    c.add(c.ball((-0.05, 3.16, 0), (0.12, 0.15, 0.09)), 0.03); c.add(c.ball((0.05, 3.18, 0), (0.12, 0.13, 0.09)), 0.03); g.put(cast(c, 'o', 6000), 0.12, 2.5, -0.22)
    for i, (x, y, z) in enumerate(((0.35, 3.5, 0.1), (0.02, 4.45, 0.05), (0.3, 4.9, 0.0), (0.0, 5.25, 0.05), (0.5, 3.0, 0.1))):
        c = Clay((-0.24, -0.2, -0.2), (0.24, 0.2, 0.2), 0.012); f, h = head(c, (0, 0, 0), 0, 0, beard=False, size=0.95); hair(h, 'curls', i); c.add(h.d); [c.add(c.box((0.16 * q, -0.03, -0.05), (0.08, 0.04, 0.01), r=0.008), 0.02) for q in (-1, 1)]; g.put(cast(c, 'ch', 700), x, y, z, 0.3 * (i % 3 - 1), 1.05)
    g.put(saint('k', 6600, 'habit', 'cape', L=CHEST_L, R=A((0.35, 1.14, 0.06), (0.3, 1.06, 0.3), (0.3, 0.4, 0.8), (0, 1, 0)), tilt=-0.05, turn=-0.2, hairs='short', beard=True, seed=8, extra=lambda c: book(c, (0.24, 1.14, 0.36))), -0.18, 2.6, 0.2, 0.1, 1.14)
    for q in (-1, 1): g.put(putto('p', seed=4 + q, sit=True), 0.85 * q, 2.35, 0.2, 0.3 * q, 0.85)
@group
def krtitel(g):
    g.ledge(2.0, 1.5); g.ped(0, 0, 1.15, 2.85, 1.2, 1.1, 0.9)
    T = g.put(saint('j', 7800, 'woman', 'drape', L=A((-0.42, 1.38, 0.1), (-0.66, 1.46, 0.22), (-1, 0.12, 0.2), curl=0.25, bare=True), R=A((0.36, 1.16, 0.05), (0.16, 1.18, 0.26), (-1, 0.1, 0.1), bare=True), tilt=0.05, turn=-0.15, beard=True, hairs='long', seed=11), 0, 2.85, 0, 0, 1.28)
    a, b = T((0.3, 0.05, 0.3)), T((0.24, 2.25, 0.2)); g.gold.tube([a, b], 0.017, 6); g.gold.tube([b - V(0.3, 0.32, 0), b + V(0.3, -0.32, 0)], 0.016, 6); g.gold.tube([b + V(math.sin(t * 5) * 0.09, -0.32 - t * 0.55, 0.03) for t in np.linspace(0, 1, 14)], 0.026, 4)
@group
def juda(g):
    g.ledge(2.1, 1.5); g.ped(0, 0, 1.15, 2.9, 1.25, 1.1, 0.78)
    g.put(saint('j', 7600, 'habit', 'drape', L=CHEST_L, R=A((0.35, 1.13, 0.04), (0.36, 0.95, 0.24), (0, -0.7, 0.6), (1, 0, 0.2), 0.8), tilt=0.12, turn=0.3, beard=True, hairs='curls', seed=9, knee=-1, extra=lambda c: c.add(c.limb((0.41, 0.96, 0.26), (0.38, 0.03, 0.2), 0.035, 0.06) + 0.008 * np.sin(c.y * 40), 0.01)), 0, 2.9, 0, 0, 1.24)
@group
def benicius(g):
    g.ledge(2.0, 1.5); g.ped(0, 0, 1.15, 3.05, 1.15, 1.05, 0.72)
    g.put(saint('f', 7800, 'habit', 'cope', L=CHEST_L, R=A((0.35, 1.15, 0.06), (0.16, 1.12, 0.26), (-1, 0.1, 0.2)), tilt=-0.06, turn=0.35, hairs='tonsure', seed=5, extra=lambda c: (book(c, (0.2, 1.26, 0.3), (0.2, 1, -0.1)), [c.add(c.limb((0.2 + 0.03 * i, 1.32, 0.28), (0.18 + 0.05 * i, 1.55, 0.3), 0.012, 0.022), 0.004) for i in range(-1, 4)])), 0, 3.05, 0, 0, 1.24)
    a = np.linspace(0, 6.283, 25)[:-1]; g.base.tube([V(-0.42 + 0.13 * math.sin(t), 3.12, 0.3 + 0.13 * math.cos(t)) for t in a], 0.035, 6, True)
@group
def luitgarda(g):
    g.ledge(3.2, 1.7); g.ped(0, 0, 1.15, 2.2, 2.3, 1.3, 0.96); g.put(rock('c', 1.15, 0.55, 0.62, 5, True, top=0.8), 0, 2.15); g.put(rock('c2', 0.5, 2.1, 0.42, 8, True, top=0.45), 0.62, 2.3, -0.2)
    a, b = V(0.1, 2.5, -0.12), V(0.28, 5.25, -0.12); F = frame(b - a, (0, 0, 1)); g.base.box((a + b) / 2, (0.1, 1.38, 0.08), F); m = a + (b - a) * 0.82; g.base.box(m, (0.85, 0.1, 0.08), frame((0.06 - 0.35, 1, 0), (0, 0, 1)))
    g.put(flesh_bowed(), *(m + V(0, 0, 0.05)), 0, 1.15, tip=-0.12)
    g.put(saint('l', 6800, 'woman', 'cape', L=A((-0.3, 1.25, 0.16), (-0.1, 1.42, 0.38), (0.3, 1, 0.1)), R=A((0.32, 1.28, 0.12), (0.34, 1.5, 0.3), (0.2, 1, 0)), tilt=-0.4, turn=0.5, hairs='veil', drop=0.38, seed=4), -0.78, 2.6, 0.22, 0.85, 1.25)
    for x, y, z, t, s, q in ((0.75, 2.6, 0.4, -0.3, 0.95, 1), (0.82, 3.55, 0.12, 0.2, 0.85, 0), (0.6, 4.35, 0.05, -0.2, 0.75, 0), (0.12, 2.6, 0.5, 0.4, 0.8, 1)): g.put(putto('p', seed=int(y * 7), sit=bool(q)), x, y, z, t, s)
@group
def borgia(g):
    g.ledge(3.6, 1.6); g.ped(0, 0, 1.15, 2.95, 1.5, 1.05, 0.88); g.ped(1.15, 0, 1.15, 2.75, 0.85, 0.9, 0.85, plate=False); g.ped(-1.15, 0, 1.15, 2.2, 0.85, 0.9, 0.9, plate=False); g.tier(0, 0, [(2.95, 0.6, 0.45), (3.0, 0.52, 0.4), (3.3, 0.5, 0.38), (3.38, 0.58, 0.45)])
    g.put(saint('f', 7200, 'habit', 'cope', L=OUT_L, R=CHEST_R, tilt=0.05, turn=0.25, beard=True, cap='biret', seed=3), 0, 3.38, 0, 0, 1.24)
    D = disc('d', (0.25, 0.29)); T = g.put(angel('a', DOWN_L, UP_R, 5, turn=0.4), 1.15, 2.75, 0, -0.2, 1.02); g.put(D, *(T((0.46, 1.86, 0.24))), -0.2, 1.05); T = g.put(angel('b', A((-0.36, 1.2, 0.1), (-0.42, 1.28, 0.32), (0, 1, 0.2)), CHEST_R, 9, turn=-0.4), -1.15, 2.2, 0.05, 0.3, 0.98); g.put(D, *(T((-0.46, 1.5, 0.36))), 0.3, 1.05)
@group
def matha(g):
    g.ledge(3.7, 1.8, 1.0); g.put(rock('r', 1.35, 2.5, 0.78, 12, cave=(0.42, 0.62, 0.36), top=0.62, tris=10000), 0.15, 0.98)
    for i in range(6): g.base.tube([V(0.27 + 0.12 * i, 1.0, 0.78), V(0.27 + 0.12 * i, 1.94, 0.74)], 0.013, 5)
    for y in (1.3, 1.65): g.base.tube([V(0.2, y, 0.785), V(0.95, y, 0.785)], 0.013, 5)
    g.put(saint('j', 5800, 'habit', 'cape', L=CHEST_L, R=A((0.37, 1.18, 0.08), (0.5, 1.12, 0.3), (0.8, 0, 0.5), (0, 1, 0)), tilt=0.1, turn=0.3, beard=True, hairs='tonsure', seed=4), -0.42, 3.4, 0, 0.2, 1.16); g.put(saint('f', 5800, 'habit', 'cape', L=A((-0.36, 1.18, 0.08), (-0.42, 1.1, 0.3), (-0.6, 0.1, 0.7), (0, 1, 0)), R=CHEST_R, tilt=0.1, turn=-0.3, beard=True, long_beard=0.08, hairs='hood', seed=7), 0.62, 3.4, 0, -0.25, 1.16)
    g.put(saint('i', 4800, 'habit', None, L=CHEST_L, R=CHEST_R, tilt=0.25, turn=0.4, beard=True, long_beard=0.12, hairs='long', drop=0.42, seed=9), 1.05, 2.45, 0.42, -0.2, 1.05)
    g.put(saint('t', 6800, 'habit', 'cloak', L=A((-0.4, 1.15, 0.0), (-0.2, 0.98, 0.14), (0.8, -0.3, 0.2)), R=A((0.36, 1.12, 0.04), (0.2, 1.0, 0.24), (-1, 0.1, 0.1)), tilt=0.25, turn=0.45, beard=True, cap='turban', seed=6, extra=lambda c: ([c.add(c.limb((-0.1, y, 0.165), (0.1, y, 0.165), 0.012, 0.012), 0.004) for y in np.linspace(1.08, 1.34, 6)], c.add(c.limb((0.02, 1.0, 0.18), (0.16, 0.72, 0.24), 0.026, 0.018), 0.004), c.add(c.ball((0, 1.1, 0.06), (0.2, 0.17, 0.13)), 0.05))), -0.92, 1.0, 0.62, 0.1, 1.2)
    T = g.put(deer(), 0.05, 2.75, 0.5, 0.1, 0.9); g.cross(T((0, 0.72, 0.06)), 0.3, 0.013); g.put(dog(), 1.12, 1.0, 0.75, 0.4, 0.95, flip=True); g.put(disc('d', (0.24, 0.32)), 0.62, 2.55, 0.66, 0.1)
@group
def serafin(g):
    g.ledge(3.4, 1.5); [g.ped(x, 0, 1.15, y, w, 1.0, 0.82) for x, y, w in ((-1.0, 2.6, 0.95), (0, 2.85, 1.05), (1.0, 2.6, 0.95))]; g.slab(0, 1.15, 2.3, 0, 2.4, 0.6)
    g.put(saint('f', 7200, 'habit', None, L=CHEST_L, R=A((0.33, 1.12, 0.05), (0.18, 1.1, 0.26), (-0.8, 0.2, 0.3)), tilt=0.05, beard=True, hairs='hood', seed=6, extra=lambda c: c.add(c.ball((0, 1.44, 0.02), (0.2, 0.08, 0.16)), 0.03)), 0, 2.85, 0, 0, 1.28)
    g.put(angel('a', CHEST_L, DOWN_R, 3, out=0.12, up=0.5, turn=0.3), -1.0, 2.6, 0, 0.3, 1.1); g.put(angel('b', HOLD_L, HOLD_R, 8, out=0.12, up=0.5, turn=-0.2, extra=lambda c: c.add(c.box((0, 1.1, 0.34), (0.17, 0.2, 0.018), frame((0, 1, 0.1), (0, 0, 1)), 0.01), 0.004)), 1.0, 2.6, 0, -0.3, 1.1)
@group
def ludmila(g):
    g.ledge(3.0, 1.6); g.ped(0, 0, 1.15, 2.85, 2.0, 1.15, 0.84); g.tier(0, 0, [(2.85, 0.55, 0.42), (3.0, 0.5, 0.38)])
    T = g.put(saint('l', 7600, 'woman', 'drape', L=A((-0.33, 1.13, 0.1), (-0.22, 0.96, 0.32), (-0.3, -0.6, 0.7)), R=A((0.38, 1.36, 0.06), (0.52, 1.6, 0.14), (0.1, 1, 0.1), curl=0.8), tilt=0.12, turn=-0.3, hairs='long', cap='cap', seed=8, extra=lambda c: c.add(fold(c, [(1.12, 0.5, 0.12, 0.11, 0.07, 0.02), (1.72, 0.53, 0.14, 0.055, 0.05, 0.008)], 3, 0.55), 0.03)), 0.12, 3.0, 0, 0, 1.24); g.cross(T((-0.02, 1.98, 0.02)), 0.16, 0.012)
    g.put(saint('w', 4800, 'tunic', 'cloak', L=HOLD_L, R=HOLD_R, tilt=0.25, turn=0.35, hairs='long', cap='cap', seed=4, extra=lambda c: book(c, (0, 1.05, 0.34), (0, 1, 0.8), (0, 0.8, 1))), -0.42, 2.95, 0.22, 0.4, 0.82); g.put(putto('p', seed=2, sit=True, turn=-0.4), 0.78, 2.85, 0.2, -0.3, 0.95); g.put(disc('d', (0.24, 0.32)), -0.85, 3.12, 0.1, 0.2)
@group
def vincenc(g):
    g.ledge(3.2, 1.7); g.tier(0, 0, [(1.15, 1.3, 0.7), (1.35, 1.3, 0.7), (1.42, 1.1, 0.58), (2.7, 1.05, 0.55), (2.78, 1.2, 0.66), (2.9, 1.32, 0.76), (3.02, 1.32, 0.76), (3.06, 1.2, 0.68)]); g.base.box((0, 2.0, 0.56), (0.62, 0.42, 0.02)); [g.base.box((-0.45 + 0.3 * i, 1.95, 0.585), (0.012, 0.12, 0.01)) for i in range(4)]; g.base.box((0.2, 2.05, 0.585), (0.018, 0.28, 0.012)); g.base.box((0.2, 2.18, 0.585), (0.1, 0.018, 0.012))
    g.put(saint('v', 6800, 'habit', 'cape', L=A((-0.3, 1.52, 0.06), (-0.2, 1.84, 0.12), (0.1, 1, 0), curl=0.15, wide=True), R=A((0.37, 1.18, 0.1), (0.44, 1.02, 0.32), (0.3, -0.3, 0.9), (0, 1, 0)), tilt=0.15, turn=0.3, hairs='tonsure', seed=5), -0.42, 3.06, 0, 0.1, 1.24)
    T = g.put(saint('p', 6800, 'habit', 'cope', L=CHEST_L, R=A((0.36, 1.16, 0.06), (0.36, 1.12, 0.3), (0.2, 0.6, 0.6), (-1, 0, 0.2), 0.9), tilt=0.1, turn=-0.3, beard=True, long_beard=0.07, cap='mitre', seed=9), 0.55, 3.06, -0.05, -0.2, 1.16); crozier(g, T, (0.37, 1.15, 0.36), 2.0)
    g.base.box((-1.0, 3.3, 0.2), (0.3, 0.22, 0.34), frame((0.2, 1, 0), (0.1, 0, 1))); g.put(putto('p', seed=7, sit=True, wing=False), -1.0, 3.35, 0.2, 0.3, 0.75); g.put(saint('k', 3800, 'bare', None, L=DOWN_L, R=DOWN_R, tilt=0.4, hairs='curls', beard=True, drop=0.42, seed=3), 0.78, 3.06, 0.45, -0.3, 0.8)
    # Trzy popiersia dźwigające gzyms: Turek, diabeł i starzec.
    for x, cap, hr, sd in ((-1.02, 'turban', None, 4), (1.02, None, 'hood', 6)): g.put(saint('b', 4600, 'habit', None, L=CHEST_L, R=CHEST_R, tilt=0.3, turn=0.2 if x < 0 else -0.2, beard=True, long_beard=0.05, cap=cap, hairs=hr, seed=sd), x, 1.2, 0.62, 0.35 * (1 if x > 0 else -1), 0.88)
@group
def vojtech(g):
    g.ledge(2.1, 1.5); g.ped(0, 0, 1.15, 2.95, 1.05, 1.0, 0.95); [g.put(putto('p', seed=4 + q, wing=False), 0.55 * q, 1.35, 0.38, 0.3 * q, 0.95) for q in (-1, 1)]
    g.put(saint('v', 7600, 'habit', 'cope', L=A((-0.36, 1.28, 0.1), (-0.38, 1.52, 0.24), (0.1, 1, 0.1), curl=0.2), R=A((0.35, 1.14, 0.06), (0.24, 1.08, 0.3), (0.1, 0.3, 0.9), (0, 1, 0), wide=True), tilt=0.02, turn=0.2, beard=True, long_beard=0.06, cap='mitre', seed=10, extra=lambda c: book(c, (0.2, 1.18, 0.33), (0.2, 1, -0.2))), 0, 2.95, 0, 0, 1.24)
@group
def krystof(g):
    g.ledge(2.4, 1.7); g.ped(0, 0, 1.15, 2.95, 1.45, 1.25, 0.8)
    for x in (-1, 1):
        for z in (-1, 1): [g.base.tube([V(x * 0.62 + 0.03 * math.sin(t * 22 + p), 1.4 + 1.1 * t, z * 0.52 + 0.03 * math.cos(t * 22 + p)) for t in np.linspace(0, 1, 26)], 0.05, 6) for p in (0, math.pi)]
    T = g.put(saint('k', 7800, 'tunic', 'cloak', L=A((-0.42, 1.18, 0.0), (-0.2, 1.0, 0.12), (0.8, -0.2, 0.2), bare=True), R=A((0.37, 1.24, 0.08), (0.38, 1.36, 0.3), (0, 1, 0.1), (-1, 0, 0.2), 0.9, bare=True), tilt=0.05, turn=-0.3, beard=True, hairs='curls', seed=7, extra=lambda c: child(c, (-0.2, 1.62, -0.02), 0.5, 0.2)), 0, 2.95, 0, 0, 1.3); g.base.tube([T((0.44, 0.02, 0.3)), T((0.4, 1.9, 0.3))], 0.034, 7); g.gold.tube([T((0.4, 1.9, 0.3)), T((0.395, 2.12, 0.3))], 0.034, 7)
@group
def mikulas(g):
    g.ledge(2.2, 1.5); g.ped(0, 0, 1.15, 3.0, 1.05, 1.0, 0.86); [g.tier(q * 0.62, 0.05, [(1.33, 0.16, 0.3), (1.6, 0.12, 0.3), (1.8, 0.05, 0.28)]) for q in (-1, 1)]
    g.put(saint('m', 7600, 'habit', 'cape', L=OUT_L, R=A((0.36, 1.2, 0.08), (0.26, 1.22, 0.28), (-0.8, 0.2, 0.4)), tilt=0.28, turn=-0.35, hairs='tonsure', seed=8), 0, 3.0, 0, 0, 1.26); g.put(putto('p', R=((0.18, 0.7, 0.08), (0.1, 0.88, 0.14)), L=((-0.18, 0.6, 0.1), (-0.12, 0.64, 0.22)), seed=8, wing=False, tilt=-0.2, turn=-0.4), 0.22, 3.0, 0.4, -0.2, 0.98)
@group
def vaclav(g):
    g.ledge(2.2, 1.5); g.ped(0, 0, 1.15, 2.6, 1.35, 1.2, 0.84)
    T = g.put(saint('v', 7800, 'armor', 'cloak', L=A((-0.35, 1.14, 0.06), (-0.07, 1.22, 0.25), (0.6, 0.8, 0), (1, 0, 0.2), 0.15), R=A((0.35, 1.14, 0.06), (0.07, 1.2, 0.25), (-0.6, 0.8, 0), (-1, 0, 0.2), 0.15), tilt=0.05, beard=True, hairs='long', cap='crown', seed=12), 0, 2.6, 0, 0, 1.3); g.base.tube([T((0.32, 0.02, 0.12)), T((0.24, 2.25, 0.1))], 0.024, 6); g.put(banner(), *T((0.245, 2.2, 0.1)), -0.3, 1.0); g.put(disc('d', (0.24, 0.34)), *T((0.46, 0.55, 0.12)), 0.5, 1.2)
@group
def barbora(g):
    g.ledge(3.7, 1.6); g.tier(0, 0, [(1.15, 1.5, 0.68), (1.3, 1.6, 0.74), (1.55, 1.5, 0.68), (1.7, 1.35, 0.6)], 24); g.ped(0, 0.05, 1.6, 3.25, 0.95, 1.0, 0.85); [g.ped(q * 1.15, 0, 1.6, 2.75, 1.0, 0.9, 0.9) for q in (-1, 1)]
    g.put(saint('b', 7000, 'woman', 'drape', L=A((-0.4, 1.2, 0.0), (-0.24, 1.05, 0.16), (0.8, -0.1, 0.2)), R=A((0.36, 1.2, 0.08), (0.4, 1.36, 0.28), (0, 1, 0.1), (-1, 0, 0), 0.9), tilt=0.02, turn=0.45, hairs='long', cap='crown', seed=5, extra=lambda c: (c.add(c.ball((0.42, 1.58, 0.3), (0.06, 0.07, 0.06))), c.add(c.limb((0.42, 1.52, 0.3), (0.42, 1.44, 0.3), 0.016, 0.03), 0.01))), 0, 3.25, 0.05, 0, 1.2)
    T = g.put(saint('m', 6000, 'woman', 'drape', L=CHEST_L, R=HOLD_R, tilt=0.12, turn=0.3, hairs='curls', cap=None, seed=9), -1.15, 2.75, 0, 0.25, 1.08); g.cross(T((-0.02, 1.2, 0.3)), 0.3, 0.013); T = g.put(saint('e', 6000, 'woman', 'drape', L=HOLD_L, R=DOWN_R, tilt=0.2, turn=0.2, hairs='veil', cap='crown', seed=3, knee=-1), 1.15, 2.75, 0, -0.25, 1.08)
    g.put(saint('z', 3200, 'habit', None, L=CHEST_L, R=UP_R, tilt=-0.4, turn=-0.4, hairs='curls', drop=0.42, seed=6), 1.55, 2.75, 0.25, -0.5, 0.66); g.put(lion(), -1.4, 2.72, 0.35, 0.2, 0.6, flip=True)
@group
def xaver(g):
    g.ledge(3.6, 1.8, 0.9); g.tier(0, 0, [(0.9, 1.3, 0.78), (1.1, 1.3, 0.78), (1.15, 1.18, 0.7), (1.35, 1.18, 0.7)]); g.tier(0, 0, [(1.35, 0.5, 0.35), (2.9, 0.5, 0.35)]); g.tier(0, 0, [(2.9, 1.0, 0.55), (3.0, 1.1, 0.62), (3.18, 1.1, 0.62), (3.22, 1.0, 0.55)])
    T = g.put(saint('x', 7000, 'habit', 'cope', L=CHEST_L, R=A((0.32, 1.5, 0.04), (0.32, 1.84, 0.1), (0, 1, 0), curl=0.8, wide=True), tilt=0.15, turn=-0.5, beard=True, hairs='curls', seed=5), 0, 3.55, -0.1, 0, 1.2); g.cross(T((0.32, 1.84, 0.14)), 0.4, 0.014); g.put(rock('r', 0.5, 0.4, 0.35, 3, top=0.8), 0, 3.18, -0.1)
    lift_l, lift_r = A((-0.36, 1.45, 0.08), (-0.3, 1.74, 0.12), (0, 1, 0), (0, 0, 1), 0.7, bare=True), A((0.36, 1.45, 0.08), (0.3, 1.74, 0.12), (0, 1, 0), (0, 0, 1), 0.7, bare=True)
    for x, z, t, cap, hr, sd, rb in ((-0.85, 0.42, -0.3, 'turban', None, 3, 'tunic'), (-0.3, 0.55, 0.1, None, 'curls', 6, 'bare'), (0.32, 0.55, -0.1, None, 'long', 8, 'habit'), (0.88, 0.42, 0.3, None, 'short', 11, 'bare')): g.put(saint('n', 4600, rb, None, L=lift_l if x < 0 else CHEST_L, R=lift_r if x > 0 else DOWN_R, tilt=0.25, turn=-0.3 * x, beard=x < 0, cap=cap, hairs=hr, seed=sd), x, 1.35, z, t, 0.95)
    for q in (-1, 1): g.put(saint('u', 4200, 'habit', 'cloak' if q < 0 else None, L=CHEST_L, R=CHEST_R, tilt=-0.3, turn=0.5 * -q, hairs='curls', drop=0.42, seed=7 + q), 0.72 * q, 3.22, 0.1, -0.7 * q, 0.95)
@group
def ivo(g):
    g.ledge(3.3, 1.7); g.tier(-0.5, 0, [(1.15, 0.72, 0.72), (1.5, 0.72, 0.72), (1.56, 0.6, 0.6), (1.7, 0.54, 0.54), (3.0, 0.52, 0.52), (3.08, 0.62, 0.62), (3.2, 0.66, 0.66), (3.26, 0.6, 0.6)], 26); g.ped(0.78, 0, 1.15, 2.1, 1.25, 1.1, 0.9)
    g.base.tube([V(-0.5 + 0.56 * math.sin(a), 2.5 - 0.22 * abs(math.sin(a * 2)), 0.56 * math.cos(a)) for a in np.linspace(-1.6, 1.6, 26)], 0.06, 7)
    g.put(saint('i', 7200, 'habit', 'cape', L=HOLD_L, R=OUT_R, tilt=0.08, turn=0.25, beard=True, hairs='curls', cap='beret', seed=7, extra=lambda c: book(c, (-0.3, 0.98, 0.26), (0.2, 1, 0), (-0.3, 0.2, 1), 1.1)), -0.5, 3.26, 0, 0.1, 1.24)
    g.put(saint('j', 6400, 'woman', 'drape', L=CHEST_L, R=OUT_R, tilt=0.1, turn=0.35, hairs='veil', drop=0.3, seed=9), 0.72, 2.1, 0.05, 0.3, 1.2); g.put(saint('v', 4200, 'habit', None, L=CHEST_L, R=CHEST_R, tilt=0.1, turn=-0.3, beard=True, hairs='curls', seed=4), 0.55, 2.35, -0.35, 0, 1.02); g.put(putto('p', seed=5, wing=False), 1.22, 2.1, 0.35, -0.3, 0.9); g.put(putto('p', seed=9, wing=False, sit=True), 0.35, 2.1, 0.5, 0.3, 0.8)
@group
def josef(g):
    g.ledge(2.1, 1.5, 1.05); g.ped(0, 0, 1.05, 2.95, 1.25, 1.15, 0.86); [g.base.tube([V(q * 0.5, 1.4, r * 0.46), V(q * 0.5, 2.55, r * 0.46)], 0.07, 8) for q in (-1, 1) for r in (-1, 1)]
    T = g.put(saint('j', 7600, 'habit', 'drape', L=A((-0.33, 1.14, 0.06), (-0.24, 1.0, 0.28), (-0.4, -0.3, 0.8)), R=A((0.34, 1.13, 0.05), (0.2, 1.1, 0.28), (-0.3, 0.7, 0.5), curl=0.8), tilt=0.2, turn=-0.2, beard=True, hairs='long', seed=6, knee=-1), 0.12, 2.95, -0.04, 0, 1.28); g.base.tube([T((0.12, 0.98, 0.33)), T((0.24, 1.3, 0.34)), T((0.28, 1.56, 0.3))], 0.012, 5); [g.gold.star(T(p), 0.055, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)) for p in ((0.28, 1.58, 0.31), (0.22, 1.46, 0.34), (0.32, 1.45, 0.32))]
    g.put(saint('d', 4600, 'habit', None, L=A((-0.34, 1.2, 0.1), (-0.36, 1.42, 0.24), (0, 1, 0.1), curl=0.2), R=DOWN_R, tilt=-0.05, turn=0.1, hairs='curls', seed=4), -0.42, 2.95, 0.2, 0.05, 0.84)
@group
def pieta(g):
    g.ledge(3.2, 1.7); g.tier(0, 0, [(1.15, 1.25, 0.65), (1.35, 1.25, 0.65), (1.42, 1.12, 0.56), (2.15, 1.12, 0.56), (2.22, 1.28, 0.68), (2.36, 1.3, 0.7), (2.4, 1.2, 0.64)]); y = 2.4
    g.put(flesh_lying(), 0.02, y + 0.42, 0.22, 0, 1.12); g.put(rock('r', 1.0, 0.35, 0.45, 4, top=0.85), 0, y - 0.02, 0.05)
    g.put(saint('m', 6000, 'woman', 'drape', L=A((-0.3, 1.14, 0.14), (-0.22, 0.98, 0.34), (0.3, -0.2, 0.9)), R=A((0.3, 1.14, 0.14), (0.12, 1.0, 0.34), (0.2, -0.3, 0.9)), tilt=0.35, turn=-0.3, hairs='veil', drop=0.36, seed=5), -0.42, y + 0.05, -0.12, 0.1, 1.22); g.put(saint('j', 6000, 'habit', 'drape', L=CHEST_L, R=CHEST_R, tilt=0.25, turn=-0.1, hairs='long', seed=8), 0.12, y + 0.12, -0.28, 0, 1.24)
    g.put(saint('g', 5600, 'woman', 'drape', L=A((-0.32, 1.12, 0.18), (-0.24, 0.92, 0.42), (-0.2, -0.3, 0.9)), R=A((0.3, 1.12, 0.18), (0.05, 0.98, 0.42), (-0.6, -0.1, 0.7)), tilt=0.55, turn=-0.3, hairs='long', drop=0.42, seed=3), 0.78, y, 0.0, -0.65, 1.16)
    g.cross((0.18, y, -0.5), 3.15, 0.1, False); g.base.box((0.18, 5.62, -0.4), (0.17, 0.15, 0.02)); o = letters('INRI', [(V(0.1 + 0.16 * (i % 2), 5.69 - 0.14 * (i // 2), -0.375), 0) for i in range(4)], 0.13)
    for q in o:
        bpy.context.view_layer.objects.active = q; [s.select_set(False) for s in bpy.context.selected_objects]; q.select_set(True); bpy.ops.object.convert(target='MESH'); q = bpy.context.view_layer.objects.active; W = q.matrix_basis; g.gold.put([(p.x, p.z, -p.y) for p in (W @ v.co for v in q.data.vertices)], [list(p.vertices) for p in q.data.polygons]); bpy.data.objects.remove(q)
    g.gold.box((0.02, y - 0.1, 0.72), (0.05, 0.08, 0.05)); g.bar(V(0.02, y + 0.3, 0.72), V(0.02, y - 0.02, 0.72), 0.01)

# --- Pomniki na placach ----------------------------------------------------
@group
def hus(g):
    # Niski, szeroki kamienny cokół o falującym obrysie, na nim jedna brązowa fala z figurami.
    g.tier(0, 0, [(0, 7.9, 5.4), (0.32, 7.9, 5.4), (0.32, 7.2, 4.8), (0.62, 7.2, 4.8), (0.62, 5.7, 3.5), (0.9, 5.5, 3.35), (2.0, 5.2, 3.1), (2.15, 5.0, 2.95)], 44)
    for x, y, z, w, h, d, sd, t in ((-1.2, 1.95, 0, 2.4, 0.75, 1.7, 3, 0.62), (2.3, 1.95, -0.1, 2.3, 1.35, 1.75, 5, 0.6), (-3.4, 1.95, 0, 1.5, 0.75, 1.5, 7, 0.7)): g.put(rock('r', w, h, d, sd, True, top=t, tris=3400, h=0.06), x, y, z)
    g.put(saint('hus', 12000, 'habit', 'wrap', L=A((-0.29, 1.13, 0.04), (-0.08, 1.1, 0.12), (1, 0, 0)), R=A((0.29, 1.13, 0.04), (0.08, 1.1, 0.12), (-1, 0, 0)), tilt=-0.06, turn=0.35, beard=True, hairs='short', seed=3, sway=0.03, extra=lambda c: c.add(fold(c, [(-0.02, 0.03, -0.06, 0.46, 0.4, 0.06), (0.35, 0.02, -0.03, 0.36, 0.29, 0.05), (0.8, 0, -0.02, 0.31, 0.23, 0.035)], 6), 0.05)), -1.35, 2.35, 0.35, 0.15, 2.5)
    # Husyci z pawężą po prawej.
    for x, z, t, s, rb, mt, cap, hr, dr, sd in ((1.9, 0.2, -0.3, 1.8, 'armor', 'cloak', 'cap', 'long', 0, 4), (2.7, 0.55, 0.3, 1.75, 'tunic', 'cloak', None, 'long', 0, 6), (3.3, -0.35, 0.5, 1.7, 'armor', None, 'cap', 'short', 0, 8), (1.3, -0.7, -0.4, 1.7, 'tunic', 'drape', None, 'curls', 0, 10), (3.9, 0.7, 0.9, 1.6, 'tunic', None, None, 'short', 0.42, 12), (2.2, -1.2, 2.8, 1.65, 'habit', 'cloak', None, 'hood', 0, 5)): g.put(saint('w', 5600, rb, mt, L=HOLD_L if sd % 4 else CHEST_L, R=OUT_R if sd == 12 else CHEST_R, tilt=0.18, turn=0.2, beard=True, hairs=hr, cap=cap, drop=dr, seed=sd), x, 2.75, z, t, s)
    c = Clay((-0.8, -1.2, -0.2), (0.8, 1.2, 0.25), 0.022); c.add(c.box((0, 0, 0), (0.62, 1.05, 0.05), r=0.05)); c.add(c.limb((0, -1, 0.05), (0, 1, 0.05), 0.12, 0.12), 0.1); g.put(cast(c, 's', 1600), 1.75, 3.7, 0.95, -0.15, 1.05, tip=-0.22)
    # Wygnańcy po lewej i matka z dziećmi z tyłu.
    for x, z, t, s, hr, sd, bd in ((-3.0, 0.5, 0.7, 1.7, 'hood', 3, False), (-3.9, 0.1, -0.5, 1.6, 'long', 6, True), (-4.1, 0.9, 0.2, 1.45, 'veil', 9, False), (-3.2, -0.9, 2.6, 1.6, 'veil', 11, False)): g.put(saint('e', 4800, 'woman', 'drape', L=CHEST_L, R=CHEST_R, tilt=0.55, turn=0.3, beard=bd, hairs=hr, drop=0.42, seed=sd), x, 2.25, z, t, s)
    g.put(saint('m', 5600, 'woman', 'drape', L=HOLD_L, R=HOLD_R, tilt=0.35, hairs='veil', drop=0.2, seed=8, extra=lambda c: child(c, (0.05, 1.12, 0.3), 0.42)), -0.6, 2.4, -1.2, math.pi, 1.75); [g.put(putto('p', seed=4 + q, wing=False), -0.6 + 0.85 * q, 2.4, -1.45, math.pi + 0.3 * q, 1.35) for q in (-1, 1)]
@group
def karel(g):
    g.tier(0, 0, [(0, 2.5, 2.5), (0.3, 2.5, 2.5), (0.3, 2.1, 2.1), (0.6, 2.1, 2.1)], 32); g.tier(0, 0, [(0.6, 1.55, 1.55), (1.0, 1.55, 1.55), (1.1, 1.4, 1.4), (1.25, 1.4, 1.4)]); g.tier(0, 0, [(1.25, 0.85, 0.85), (4.0, 0.85, 0.85), (4.15, 1.12, 1.12), (4.35, 1.15, 1.15), (4.4, 0.92, 0.92), (5.1, 0.88, 0.88), (5.2, 1.0, 1.0), (5.35, 1.02, 1.02), (5.4, 0.9, 0.9)])
    # Cztery wydziały uniwersytetu na tronach w ostrołukowych wnękach, na narożnikach doradcy cesarza pod pinaklami.
    seat = [saint('f', 4600, 'woman', 'drape', L=HOLD_L if k % 2 else CHEST_L, R=CHEST_R if k % 2 else HOLD_R, tilt=0.15, turn=0.15, hairs='veil' if k % 2 else 'long', cap='crown' if k == 0 else None, drop=0.36, seed=4 + k, extra=(lambda c: book(c, (0, 1.02, 0.33), (0, 1, 0.8), (0, 0.8, 1))) if k != 2 else None) for k in range(4)]
    side = [saint('d', 4600, 'habit' if k % 2 else 'armor', 'cape' if k % 2 else 'cloak', L=CHEST_L, R=DOWN_R, tilt=0.1, turn=0.1, beard=k > 1, hairs='long', cap=('cap', 'beret', None, 'mitre')[k], seed=7 + k) for k in range(4)]
    for k in range(4):
        a = k * math.pi / 2; s, c = math.sin(a), math.cos(a); P = lambda u, y, d: V(u * c + d * s, y, -u * s + d * c); p = P(0, 1.25, 1.02); g.put(seat[k], *p, a, 1.12); F = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
        for q in (-1, 1): g.base.tube([P(0.68 * q, 1.25, 0.98), P(0.68 * q, 3.2, 0.98)], 0.06, 7); g.base.tube([P(0.68 * q * math.cos(t), 3.2 + 0.85 * math.sin(t) ** 0.8 if t else 3.2, 0.98) for t in np.linspace(0, 1.57, 9)], 0.05, 6)
        for t in range(3): g.base.tube([P(0.34 * (t - 1) + 0.13 * math.cos(z), 3.72 - 0.12 * abs(t - 1) + 0.13 * math.sin(z), 0.99) for z in np.linspace(0, 6.283, 13)[:-1]], 0.022, 5, True)
        e = P(1.0, 0, 1.0); g.tier(e[0], e[2], [(1.25, 0.24, 0.24), (1.95, 0.2, 0.2), (2.05, 0.3, 0.3), (2.12, 0.3, 0.3)], 8); g.put(side[k], e[0], 2.12, e[2], a + math.pi / 4, 0.92); g.tier(e[0], e[2], [(3.95, 0.3, 0.3), (4.1, 0.32, 0.32), (4.3, 0.18, 0.18), (5.0, 0.03, 0.03), (5.05, 0.07, 0.07), (5.12, 0.02, 0.02)], 8); g.base.tube([P(0.86, 2.1, 0.86), P(0.86, 4.0, 0.86)], 0.05, 6)
    g.base.box((0, 4.75, 0.9), (0.62, 0.22, 0.02)); [g.gold.box((0, 4.68 + 0.13 * i, 0.93), (0.48 - 0.12 * i, 0.03, 0.006)) for i in range(2)]
    T = g.put(saint('k', 12000, 'habit', 'cope', L=A((-0.36, 1.2, 0.08), (-0.5, 1.12, 0.3), (-0.7, 0, 0.7), (0, 1, 0), 0.7), R=A((0.35, 1.13, 0.04), (0.28, 0.98, 0.25), (-0.4, -0.2, 0.8)), tilt=0.12, turn=-0.12, beard=True, long_beard=0.05, hairs='long', cap='crown', seed=10, extra=lambda c: (c.add(c.limb((-0.62, 1.2, 0.36), (-0.5, 0.98, 0.42), 0.035, 0.035), 0.004), c.add(c.box((-0.52, 0.86, 0.44), (0.09, 0.12, 0.012), frame((0.2, 1, 0), (0, 0.1, 1)), 0.005), 0.004), c.add(c.ball((-0.48, 0.7, 0.45), (0.05, 0.05, 0.015)), 0.006))), 0, 5.4, 0, 0, 2.15); g.base.tube([T((0.31, 1.05, 0.33)), T((0.36, 0.12, 0.25))], 0.05, 6); g.base.tube([T((0.22, 1.02, 0.34)), T((0.42, 1.0, 0.3))], 0.04, 6)
@group
def maria(g):
    c = Clay((-0.5, -0.05, -0.45), (0.5, 0.3, 0.5), 0.0125); c.add(c.ball((0, 0, 0), (0.36, 0.24, 0.32))); [c.add(c.limb((0.3 * math.sin(a), 0.14 + 0.03 * i, 0.3 * math.cos(a)), (0.3 * math.sin(a + 0.6), 0.17 + 0.03 * i, 0.3 * math.cos(a + 0.6)), 0.05, 0.05), 0.02) for i, a in enumerate(np.linspace(-1.5, 1.6, 6))]; g.put(cast(c, 's', 1600))
    T = g.put(saint('m', 12000, 'woman', 'drape', L=A((-0.3, 1.16, 0.08), (-0.05, 1.27, 0.25), (0.35, 1, 0), (1, 0, 0.2), 0.1), R=A((0.3, 1.16, 0.08), (0.05, 1.27, 0.25), (-0.35, 1, 0), (-1, 0, 0.2), 0.1), tilt=0.06, turn=-0.15, hairs='long', seed=6), 0, 0.2); g.halo(T, (0, 1.72, -0.12), 0.27, 12)
    g.base.box((0, 0.02, 0), (0.36, 0.04, 0.34))
@group
def andel(g):
    c = Clay((-0.75, -0.05, -0.4), (0.75, 0.6, 0.5), 0.014); c.add(c.limb((-0.4, 0.18, 0.05), (0.2, 0.2, 0.05), 0.15, 0.13)); c.add(c.ball((0.42, 0.3, 0.14), 0.13), 0.04); [c.add(c.limb((x, 0.18, 0.08), (x + 0.12, 0.05, 0.34), 0.05, 0.035), 0.03) for x in (-0.5, -0.1, 0.15)]; [c.add(c.limb((0.42, 0.38, 0.12), (0.42 + 0.16 * q, 0.5, 0.1), 0.03, 0.012), 0.01) for q in (-1, 1)]; g.put(cast(c, 'd', 2600))
    T = g.put(saint('a', 7800, 'tunic', 'drape', L=DOWN_L, R=A((0.4, 1.42, 0.02), (0.36, 1.72, 0.06), (0, 1, 0.1), curl=0.9), tilt=0.3, turn=-0.1, hairs='curls', seed=9, wing=dict(up=0.45, out=0.4), lo=(-0.85, -0.03, -0.6)), 0, 0.28, -0.02, 0, 0.95, ); g.base.tube([T((0.36, 1.84, 0.14)), T((-0.05, 2.12, 0.2))], 0.02, 5); g.base.box((0, 0.02, 0), (0.5, 0.04, 0.35))

# --- Zapis ----------------------------------------------------------------
def tri(f): return [[q[0], q[i], q[i + 1]] for q in f for i in range(1, len(q) - 1)]
def join(l):
    if not l: return np.zeros((0, 3), np.float32), np.zeros((0, 3), np.int32)
    n = np.cumsum([0] + [len(v) for v, _ in l]); return np.concatenate([v for v, _ in l]), np.concatenate([f + k for (_, f), k in zip(l, n)])
def show(name, m, path):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 14; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 520, 700; sc.render.filepath = f'{path}/{name}.png'; made = []
    for (v, f), col, me, ro in zip(m, ((0.2, 0.17, 0.13), (0.28, 0.25, 0.2), (0.9, 0.55, 0.12)), (0, 0, 0.9), (0.9, 0.9, 0.3)):
        if not len(v): continue
        q = bpy.data.materials.new('b'); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro
        o = solid('s', v, f.tolist(), col[0] == 0.2); o.data.materials.append(q); made.append(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.62, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 5; s.angle = 0.03; so = bpy.data.objects.new('s', s); so.rotation_euler = (0.85, 0.2, -0.75); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); made += [so, cam]; [bpy.context.collection.objects.link(o) for o in (so, cam)]
    top = max(v[:, 1].max() for v, _ in m if len(v)); cam.data.lens = 50; D = float(opt('--dist', '9.2')); cam.location = (0, -D, D * 0.185); cam.rotation_euler = (math.pi / 2 + 0.2, 0, 0); cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 34; sc.camera = cam; bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in made]

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); i, n = map(int, opt('--part', '0/1').split('/')); names = opt('--only').split(',') if opt('--only') else list(G)[i::n]; out = opt('--preview'); dst = ROOT + '/.cache/saints'; os.makedirs(out or dst, exist_ok=True)
    for name in names:
        g = Group(); G[name](g); m = [join(g.near), (np.array(g.base.v, np.float32).reshape(-1, 3), np.array(tri(g.base.f), np.int32).reshape(-1, 3)), (np.array(g.gold.v, np.float32).reshape(-1, 3), np.array(tri(g.gold.f), np.int32).reshape(-1, 3)), join(g.far)]
        print('GRUPA', name, *[len(f) for _, f in m], flush=True)
        if out: show(name, m[:3], out); continue
        for k, (v, f) in zip(('stone', 'base', 'gold', 'far'), m): v.astype('<f4').tofile(f'{dst}/{name}.{k}.v'); f.astype('<u4').tofile(f'{dst}/{name}.{k}.i')
