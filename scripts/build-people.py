"""Blender: postacie Rocketbox -> zwarte siatki, macierze kości na klatkę i atlasy tekstur.
Pozy z parasolem i na rowerze powstają tutaj, z kinematyki odwrotnej.
Uruchomienie: blender -b --factory-startup -P scripts/build-people.py"""
import bpy, json, os, re, numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = ROOT + '/.cache/assets/people/', ROOT + '/public/people/'
TMP = ROOT + '/.cache/people_png/'
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
FACE = ('Eye', 'Jaw', 'Lip', 'Tongue', 'Mouth', 'Masseter', 'Caninus', 'lip', 'Cheek', 'brow', 'Nose')
# Z w górę -> Y w górę, przód postaci na +Z.
C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def norm(n): return re.sub(r'^Bip\d+', 'Bip01', n)

def load_clip(path, count, longest=99, timed=False):
    """Pozy kości w układzie świata: nazwa -> [klatka] macierz 4x4."""
    reset(); bpy.ops.import_scene.fbx(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    act = arm.animation_data.action; a, b = (int(v) for v in act.frame_range)
    fps = bpy.context.scene.render.fps; b = min(b, a + round(longest * fps)); fr = {}
    # Długie klipy postojowe próbkujemy rzadko, chód klatka po klatce.
    for f in (range(a, b + 1) if not count else np.linspace(a, b, count).round().astype(int).tolist()):
        bpy.context.scene.frame_set(f)
        w = arm.matrix_world
        for p in arm.pose.bones: fr.setdefault(norm(p.name), []).append(np.array(w @ p.matrix))
        fr.setdefault('__root', []).append(np.array(w))
    rest = {norm(x.name): np.array(arm.matrix_world @ x.matrix_local) for x in arm.data.bones}
    return ({k: np.array(v) for k, v in fr.items()}, rest, len(fr['__root']), *([(b - a) / fps] if timed else []))

def unscale(m):
    r = m[:3, :3].copy(); r /= np.linalg.norm(r, axis=0); return r

# Każda osoba dostaje własny zestaw nagrań, więc w tłumie widać różne chody i gesty.
SETS = {'walk': ['walk_neutral_01', 'walk_cool_01', 'walk_neutral_02', 'walk_fast_01', 'walk_neutral_03'], 'stroll': ['walk_stroll_01', 'walk_slow_01', 'walk_stroll_02', 'walk_slow_02', 'walk_cool_02', 'walk_slow_01', 'walk_stroll_01'],
        'idle': ['idle_neutral_01', 'idle_waiting_01', 'idle_touch_hair_01'], 'look': ['idle_look_around_01', 'idle_look_around_02'], 'sit': ['sit_chair_breathe_01'], 'sit2': ['sit_chair_idle_look_around', 'sit_chair_gestic_thoughtful'],
        'talk': ['gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_excited_01', 'gestic_laugh_low'], 'phone': ['cell_phone_textmessage', 'cell_phone_talk_01', 'cell_phone_textmessage'], 'pick': ['crouch']}
# Liczba próbek i najdłuższy wycinek w sekundach; 0 to chód klatka po klatce.
TAKE = {'idle': (32, 12), 'look': (32, 99), 'sit': (16, 99), 'sit2': (24, 8), 'talk': (48, 6), 'phone': (32, 6), 'pick': (40, 4)}
def orth(m):
    u, _, v = np.linalg.svd(m); return u @ v
# Nie każde nagranie istnieje w obu wersjach.
def sets(g, k): return [n for n in SETS[k] if n == 'crouch' or os.path.exists(f'{SRC}anim/{g}_{n}.fbx')]
cache = {}
def clip(g, k, n):
    if (g, k, n) in cache: return cache[g, k, n]
    if k == 'pick':
        # Kucnięcie, sięgnięcie po rzecz i powstanie jako jeden ruch.
        parts = [load_clip(f'{SRC}anim/{g}_{q}.fbx', c) for q, c in (('crouch_in', 13), ('crouch_gestic', 14), ('crouch_out', 13))]; rest = parts[0][1]
        fr = {b: np.concatenate([p[0][b] for p in parts]) for b in parts[0][0]}; idx, fps = np.arange(40), 10
        # Szwy między nagraniami i powrót do postawy wygładza krótkie przejście.
        for b in fr:
            for c in (13, 27):
                for q, w in ((c - 1, 0.33), (c, 0.67)): A, B = fr[b][c - 2].copy(), fr[b][c + 1].copy(); m = A * (1 - w) + B * w; m[:3, :3] = orth(m[:3, :3]) * np.linalg.norm(A[:3, 0]); fr[b][q] = m
    else:
        walk = k in ('walk', 'stroll'); cnt, longest = (0, 99) if walk else TAKE[k]
        fr, rest, cnt, secs = load_clip(f'{SRC}anim/{g}_{n}.fbx', cnt, longest, True); fps = 30 if walk else round(cnt / secs, 2); idx = np.arange(cnt)
        if walk:
            # Pętla: klatka najbardziej podobna do pierwszej, najwcześniej po 0.7 s.
            names = [b for b in fr if b != '__root']
            q = np.stack([fr[b][:, :3, :3].reshape(cnt, 9) / 1 for b in names if 'Thigh' in b or 'Calf' in b or 'Arm' in b or 'Foot' in b], 1).reshape(cnt, -1)
            q = q / np.abs(q).max(); d = [np.linalg.norm(q[i] - q[0]) + (np.linalg.norm(q[min(i + 1, cnt - 1)] - q[1])) for i in range(cnt)]
            lo = min(20, cnt - 2); idx = np.arange(0, lo + int(np.argmin(d[lo:])))
        else:
            # Domknięcie pętli: ostatnie próbki zbliżają się do pierwszej.
            for b in fr:
                for q in range(1, 5): w = 1 - q / 5; a = fr[b][cnt - q]; m = a * (1 - w) + fr[b][0] * w; m[:3, :3] = orth(m[:3, :3]) * np.linalg.norm(a[:3, 0]); fr[b][cnt - q] = m
    print('KLIP', g, k, n, cnt if k != 'pick' else 40, len(idx), 'próbek/s', fps); cache[g, k, n] = (fr, rest, idx, fps); return cache[g, k, n]

# Wczytanie nagrania czyści scenę, więc wszystkie są gotowe, zanim powstanie pierwsza postać.
for g in 'mf':
    for k in SETS:
        for n in dict.fromkeys(sets(g, k)): clip(g, k, n)

# --- Pozy, których nie ma w nagraniach: dłoń na parasolu i jazda na rowerze. Układ Blendera: Z w górę, przód -Y, prawa strona -X.
RIDER, CRANKS = 'Male_Adult_04', 24
BUSKER, BEAT = 'Male_Adult_08', 24
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def about(axis, a):
    x, y, z = unit(axis); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def between(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); n = np.linalg.norm(v)
    return np.eye(3) if n < 1e-7 else about(v, np.arctan2(n, a @ b))

class Rig:
    """Poza jako słownik macierzy świata; obrót kości zabiera ze sobą wszystkie jej dzieci."""
    def __init__(self, pose, bones):
        self.p = pose; self.kids = {b.name: [b.name] + [c.name for c in b.children_recursive if c.name in pose] for b in bones}
    def at(self, n): return self.p[n][:3, 3].copy()
    def turn(self, n, R):
        o = self.at(n)
        for k in self.kids[n]: self.p[k][:3, 3] = o + R @ (self.p[k][:3, 3] - o); self.p[k][:3, :3] = R @ self.p[k][:3, :3]
    def shift(self, d):
        for m in self.p.values(): m[:3, 3] += d
    def reach(self, a, b, e, target, pole):
        """Kończyna z dwóch kości sięga do celu; `pole` mówi, w którą stronę zgina się łokieć albo kolano."""
        A, B, E = self.at(a), self.at(b), self.at(e); l1, l2 = np.linalg.norm(B - A), np.linalg.norm(E - B)
        d = np.asarray(target) - A; D = min(np.linalg.norm(d), (l1 + l2) * 0.995); u = unit(d); q = np.asarray(pole, float); q = unit(q - u * (q @ u))
        x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); knee = A + u * x + q * np.sqrt(max(l1 * l1 - x * x, 0))
        self.turn(a, between(B - A, knee - A)); self.turn(b, between(self.at(e) - self.at(b), A + u * D - self.at(b)))
        return float(np.linalg.norm(self.at(e) - target))
    def grip(self, side, across, d, curl):
        """Ustawia dłoń (across: od małego palca do wskazującego, d: od nadgarstka do palców) i zaciska palce."""
        h = f'Bip01 {side} Hand'; f = lambda n: f'Bip01 {side} Finger{n}'; sg = 1 if side == 'R' else -1
        def basis(ac, dd): dd = unit(dd); ac = np.asarray(ac, float); ac = unit(ac - dd * (ac @ dd)); return np.column_stack([ac, dd, np.cross(ac, dd)])
        self.turn(h, basis(across, d) @ basis(self.at(f(1)) - self.at(f(4)), self.at(f(2)) - self.at(h)).T)
        palm = sg * np.cross(unit(across), unit(d)); axis = np.cross(d, palm)
        for n in '1234':
            for j, a in (('', 0.9), ('1', 1.25), ('2', 0.8)):
                if f(n + j) in self.p: self.turn(f(n + j), about(axis, a * curl))
        for j, a in (('', 0.35), ('1', 0.4), ('2', 0.5)):
            if f('0' + j) in self.p: self.turn(f('0' + j), about(np.cross(unit(self.at(f('0' + j)) - self.at(h)), palm), a * curl))

def hold_umbrella(rig, rest):
    # Dłoń trzyma trzonek nieruchomo przed ramieniem, reszta ciała idzie.
    sh = rest['Bip01 R UpperArm'][:3, 3]; k = sh[2] / 1.42; grip = np.array([sh[0] * 0.92, -0.27 * k, sh[2] - 0.23 * k])
    ac, d = np.array([0, 0, 1.0]), unit([0.55, -0.83, 0]); palm = np.cross(ac, d)
    miss = rig.reach('Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand', grip - d * 0.085 * k - palm * 0.028 * k, [-0.45, 0.3, -1]); rig.grip('R', ac, d, 1)
    return grip, miss

def take_photo(rig, rest, i):
    # Obie dłonie trzymają telefon przed twarzą; drobne drżenie zamiast bezruchu.
    k = rest['Bip01 R UpperArm'][2, 3] / 1.42; c = np.array([0, -0.4 * k, rest['Bip01 Head'][2, 3] + 0.05 * k + 0.006 * np.sin(2 * np.pi * i / 12)]); miss = 0
    for side, sx in (('R', -1), ('L', 1)):
        ac, d = unit([0, -0.25, 1.0]), unit([-sx * 0.75, -0.65, 0.1]); palm = (1 if side == 'R' else -1) * np.cross(ac, d)
        miss = max(miss, rig.reach(f'Bip01 {side} UpperArm', f'Bip01 {side} Forearm', f'Bip01 {side} Hand', c + [sx * 0.07, 0.02, -0.02] - d * 0.07 * k, [sx * 0.55, 0.1, -1])); rig.grip(side, ac, d, 0.75)
    return c, miss
def phone_at(rig):
    """Telefon leży w prawej dłoni: dłuższy bok wzdłuż palców, ekran od strony wnętrza dłoni."""
    h, a, z = rig.at('Bip01 R Hand'), rig.at('Bip01 R Finger1'), rig.at('Bip01 R Finger4'); d = unit(rig.at('Bip01 R Finger2') - h); ac = unit(a - z); ac = unit(ac - d * (ac @ d)); palm = np.cross(ac, d)
    return h + d * 0.1 + palm * 0.03, ac, d, palm

def ride_bike(rig, rest, i):
    # Wymiary z src/life/bike.ts, w układzie jeźdźca: siodło, korba 0.16 m, chwyty kierownicy.
    rig.shift(np.array([0, 0.225, 1.03]) - rig.at('Bip01 Pelvis')); rig.turn('Bip01 Spine', about([1, 0, 0], 0.3)); rig.turn('Bip01 Neck', about([1, 0, 0], -0.22)); miss = 0; a = 2 * np.pi * i / CRANKS
    for side, sx, ph in (('R', -1, 0), ('L', 1, np.pi)):
        y, z = 0.03 - 0.16 * np.sin(a + ph), 0.29 + 0.16 * np.cos(a + ph)
        foot = f'Bip01 {side} Foot'; tilt = 0.22 + 0.16 * np.sin(a + ph - 0.6)
        miss = max(miss, rig.reach(f'Bip01 {side} Thigh', f'Bip01 {side} Calf', foot, [sx * 0.1, y + 0.095, z + 0.115 + 0.1 * np.sin(tilt)], [sx * 0.08, -1, 0.25]))
        rig.turn(foot, about([1, 0, 0], tilt) @ unscale(rest[foot]) @ np.linalg.inv(unscale(rig.p[foot])))
        ac, d = unit([-sx * 1.0, -1, 0]), unit([sx * 1.0, -1, -0.25])
        miss = max(miss, rig.reach(f'Bip01 {side} UpperArm', f'Bip01 {side} Forearm', f'Bip01 {side} Hand', np.array([sx * 0.29, -0.1, 1.06]) - d * 0.08 + [0, 0, 0.035], [sx * 0.7, 0.2, -1])); rig.grip(side, ac, d, 0.85)
    return miss

def play_accordion(rig, rest, i):
    # Wymiary z src/life/accordion.ts: klawiatura po prawej stoi, strona basowa odjeżdża w lewo razem z dłonią.
    a = 2 * np.pi * i / BEAT; bass = 0.09 + 0.15 * (0.5 - 0.5 * np.cos(a)); rig.turn('Bip01 Spine', about([0, 1, 0], 0.03 * np.sin(a))); rig.turn('Bip01 Head', about([1, 0, 0], 0.16 + 0.05 * np.sin(a))); miss = 0
    for side, wrist, d, pole in (('R', [-0.345, -0.4, 1.13 + 0.025 * np.sin(2 * a)], [0.95, 0.05, 0.12], [-0.6, 0.2, -1]), ('L', [bass + 0.045, -0.2, 1.13], [-0.1, -1, 0.1], [0.7, 0.3, -1])):
        ac = [0, 0, 1.0]; miss = max(miss, rig.reach(f'Bip01 {side} UpperArm', f'Bip01 {side} Forearm', f'Bip01 {side} Hand', wrist, pole)); rig.grip(side, ac, unit(d), 0.32 + (0.08 * np.sin(3 * a) if side == 'R' else 0))
    return miss
manifest = {'people': []}
LIGHT = ('Female_Adult_01', 'Female_Adult_02', 'Female_Adult_03', 'Female_Adult_08', 'Female_Adult_13', 'Female_Adult_17', 'Female_Child_01', 'Female_Party_02', 'Male_Adult_01', 'Male_Adult_09', 'Male_Adult_11', 'Male_Adult_14', 'Male_Adult_16', 'Male_Adult_20', 'Male_Child_02')
blob = bytearray(); grips = []
def put(a):
    global blob
    while len(blob) % 4: blob += b'\0'
    o = len(blob); blob += a.tobytes(); return o

for order, name in enumerate(sorted(d for d in os.listdir(SRC) if d != 'anim' and os.path.isdir(SRC + d))):
    g = 'f' if 'Female' in name else 'm'
    reset(); bpy.ops.import_scene.fbx(filepath=f'{SRC}{name}/{name}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    for b in arm.data.bones:
        if norm(b.name) != b.name: b.name = norm(b.name)
    W = np.array(arm.matrix_world)
    bones = [b for b in arm.data.bones if not (any(s in b.name for s in FACE))]
    bi = {b.name: i for i, b in enumerate(bones)}
    rest = {b.name: W @ np.array(b.matrix_local) for b in bones}
    entry = {'name': name, 'bones': len(bones), 'clips': {}, 'held': {}, 'light': name in LIGHT, 'lods': []}
    # Macierze skinowania na klatkę: obroty z animacji, długości kości z tej postaci.
    leg = lambda r: r['Bip01 Pelvis'][2, 3] - r['Bip01 L Foot'][2, 3]
    mats = []
    for k in ['walk', 'stroll', 'idle', 'look', 'sit', 'brolly', 'talk', 'phone', 'photo', 'pick', 'sit2', *(['ride'] if name == RIDER else []), *(['play'] if name == BUSKER else [])]:
        src = {'brolly': 'walk', 'ride': 'idle', 'photo': 'idle', 'play': 'idle'}.get(k, k); fr, arest, idx, fps = clip(g, src, sets(g, src)[order % len(sets(g, src))]); miss = 0; held = []
        if k == 'ride': idx = np.zeros(CRANKS, int)
        if k == 'play': idx, fps, hands = np.zeros(BEAT, int), 9, []
        if k == 'photo': idx, fps = np.arange(12), 6
        start = len(mats); feet = []; s = leg(rest) / leg(arest)
        for step, f in enumerate(idx):
            pose = {}
            for b in bones:
                R = unscale(fr[b.name][f]) if b.name in fr else unscale(rest[b.name])
                M = np.eye(4); M[:3, :3] = R
                if b.parent is None or b.parent.name not in pose:
                    p = fr[b.name][f][:3, 3] * s; root = fr['__root'][f][:3, 3] * s
                    M[:3, 3] = [p[0] - root[0], p[1] - root[1], p[2]]
                else:
                    pr, pp = rest[b.parent.name], pose[b.parent.name]
                    loc = np.linalg.inv(pr[:3, :3] / np.linalg.norm(pr[:3, :3], axis=0)) @ (rest[b.name][:3, 3] - pr[:3, 3])
                    M[:3, 3] = pp[:3, 3] + pp[:3, :3] @ loc
                pose[b.name] = M
            if k == 'brolly': hand, m = hold_umbrella(Rig(pose, bones), rest); miss = max(miss, m); entry['grip'] = [round(float(v), 3) for v in (C[:3, :3] @ hand)]
            if k == 'ride': miss = max(miss, ride_bike(Rig(pose, bones), rest, step))
            if k == 'play': rig = Rig(pose, bones); miss = max(miss, play_accordion(rig, rest, step)); hands.append(np.concatenate([C[:3, :3] @ rig.at(f'Bip01 {q} Finger2') for q in 'RL']))
            if k == 'photo': c, m = take_photo(Rig(pose, bones), rest, step); miss = max(miss, m); held.append((c, np.array([0, 0, 1.0]), np.array([1.0, 0, 0]), np.array([0, -1.0, 0])))
            if k == 'phone': held.append(phone_at(Rig(pose, bones)))
            row = []
            for b in bones:
                Rr = np.eye(4); Rr[:3, :3] = unscale(rest[b.name]); Rr[:3, 3] = rest[b.name][:3, 3]
                row.append(C @ pose[b.name] @ np.linalg.inv(Rr) @ np.linalg.inv(C))
            mats.append(np.array(row)[:, :3, :]); feet.append([(C @ pose[x])[[1, 2], 3] for x in ('Bip01 L Foot', 'Bip01 R Foot')])
        feet = np.array(feet); entry['clips'][k] = [start, len(idx)] + ([] if k in ('walk', 'stroll') else [0, fps])
        if k in ('walk', 'stroll'):
            v = [-(feet[(i + 1) % len(feet), j, 1] - feet[i, j, 1]) * 30 for i in range(len(feet)) for j in [int(np.argmin(feet[i, :, 0]))]]
            entry['clips'][k].append(round(float(np.median(v)), 3))
        # Najniższa stopa ma stać na ziemi jak w pozie spoczynkowej.
        dy = 0 if k == 'ride' else float(feet[:, :, 0].min()) - float((C @ rest['Bip01 L Foot'])[1, 3])
        if k == 'play': entry['hands'] = [[round(float(v) - (dy if j % 3 == 1 else 0), 3) for j, v in enumerate(h)] for h in hands]
        if k == 'brolly': entry['grip'][1] = round(entry['grip'][1] - dy, 3)
        if miss > 0.03: print('NIE SIĘGA', name, k, round(miss, 3))
        for i in range(start, len(mats)): mats[i][:, 1, 3] -= dy
        if held:
            g34 = []
            for o, ac, d, palm in held: Q = C[:3, :3] @ np.column_stack([ac, d, palm]); q = C[:3, :3] @ o; q[1] -= dy; g34.append(np.c_[Q, q])
            entry['held'][k] = len(grips) ; grips.extend(np.array(g34, np.float32).reshape(-1, 12).tolist())
    mats = np.array(mats)
    entry['frames'] = len(mats)
    # Różnice między kolejnymi klatkami jako liczby całkowite: po spakowaniu zajmują ułamek macierzy.
    q = (mats * 4096).round().clip(-32767, 32767).astype(np.int32); q[1:] -= q[:-1].copy(); q = q.astype(np.int16).reshape(len(mats), -1).T.copy()
    entry['mats'] = put(np.concatenate([(q & 255).astype(np.uint8).ravel(), ((q >> 8) & 255).astype(np.uint8).ravel()]))

    # Atlas 1536x1024: ciało, głowa, elementy przezroczyste (włosy, rzęsy).
    tx = {t.split('_')[-2]: SRC + name + '/' + t for t in os.listdir(SRC + name) if t.endswith('.tga')}
    slots = {'body': (0, 0, 1024, 1024), 'head': (1024, 0, 512, 512), 'opacity': (1024, 512, 512, 512)}
    atlas = np.zeros((1024, 1536, 4), np.float32); atlas[..., 3] = 1
    for s, (x, y, w, h) in slots.items():
        if s not in tx: continue
        im = bpy.data.images.load(tx[s]); im.scale(w, h); px = np.array(im.pixels[:], np.float32).reshape(h, w, -1)
        if s != 'opacity': px[..., 3] = 1
        atlas[y:y + h, x:x + w] = px
    im = bpy.data.images.new('atlas', 1536, 1024, alpha=True); im.pixels[:] = atlas.ravel(); im.filepath_raw = TMP + name + '.png'; im.file_format = 'PNG'; im.save()

    M = np.array(mesh.matrix_world); head = bi['Bip01 Head']
    for ratio in (0.75, 0.16):
        o = mesh.copy(); o.data = mesh.data.copy(); bpy.context.collection.objects.link(o); o.modifiers.clear()
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; o.modifiers.new('t', 'TRIANGULATE')
        dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
        co = np.array([v.co for v in me.vertices]); co = (C @ M @ np.c_[co, np.ones(len(co))].T).T[:, :3]
        gn = {gr.index: gr.name for gr in o.vertex_groups}
        sk = []
        for v in me.vertices:
            acc = {}
            for q in v.groups:
                n = gn[q.group]; j = bi.get(n, head if any(s in n for s in FACE) else None)
                if j is not None and q.weight > 0: acc[j] = acc.get(j, 0) + q.weight
            top = sorted(acc.items(), key=lambda t: -t[1])[:4] or [(0, 1)]; t = sum(w for _, w in top)
            sk.append(([j for j, _ in top] + [0] * (4 - len(top)), [w / t for _, w in top] + [0] * (4 - len(top))))
        uvl = me.uv_layers.active.data; NM = np.linalg.inv((C @ M)[:3, :3]).T
        mats_n = [('head' if 'head' in m.name.lower() else 'opacity' if 'opacity' in m.name.lower() else 'body') for m in me.materials]
        seen, V, I = {}, [], []
        for p in me.polygons:
            x, y, w, h = slots[mats_n[p.material_index]]
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index; u, vv = uvl[li].uv; u, vv = u % 1.0 if not 0 <= u <= 1 else u, vv % 1.0 if not 0 <= vv <= 1 else vv
                nr = NM @ np.array(me.corner_normals[li].vector); nr /= np.linalg.norm(nr) or 1
                key = (vi, round(u, 4), round(vv, 4), tuple(np.round(nr, 1)))
                if key not in seen: seen[key] = len(V); V.append((vi, (x + 1 + u * (w - 2)) / 1536, (y + 1 + vv * (h - 2)) / 1024, nr))
                I.append(seen[key])
        vi = np.array([v[0] for v in V])
        entry['lods'].append({'n': len(V), 'i': len(I),
            'pos': put(np.c_[(co[vi] * 8000).round().clip(-32767, 32767), np.zeros(len(vi))].astype(np.int16)),
            'nor': put(np.c_[np.array([v[3] for v in V]) * 127, np.zeros(len(vi))].astype(np.int8)),
            'uv': put((np.array([[v[1], v[2]] for v in V]) * 65535).clip(0, 65535).astype(np.uint16)),
            'si': put(np.array([sk[q][0] for q in vi]).astype(np.uint8)), 'sw': put((np.array([sk[q][1] for q in vi]) * 255).round().astype(np.uint8)),
            'idx': put(np.array(I, np.uint16))})
    entry['height'] = round(float(co[:, 1].max()), 2)
    manifest['people'].append(entry); print('OSOBA', name, entry['height'], [l['i'] // 3 for l in entry['lods']], entry['clips'])
import gzip
manifest['grips'] = put(np.array(grips, np.float32))
manifest['gripCount'] = len(grips); open(OUT + 'people.pack', 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); json.dump(manifest, open(OUT + 'people.json', 'w'), separators=(',', ':'))
print('GOTOWE', len(blob) / 1e6, 'MB')
