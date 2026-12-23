"""Blender: postacie Rocketbox -> zwarte siatki, macierze kości na klatkę i atlasy tekstur.
Uruchomienie: blender -b --factory-startup -P scripts/build-people.py"""
import bpy, json, os, re, numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = ROOT + '/.cache/assets/people/', ROOT + '/public/people/'
TMP = ROOT + '/.cache/people_png/'
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
FACE = ('Eye', 'Jaw', 'Lip', 'Tongue', 'Mouth', 'Masseter', 'Caninus', 'lip', 'Cheek', 'brow', 'Nose')
CLIPS = {'walk': 'walk_neutral_01', 'stroll': 'walk_stroll_01', 'idle': 'idle_neutral_01', 'look': 'idle_look_around_01', 'sit': 'sit_chair_breathe_01'}
# Z w górę -> Y w górę, przód postaci na +Z.
C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def norm(n): return re.sub(r'^Bip\d+', 'Bip01', n)

def load_clip(path, count):
    """Pozy kości w układzie świata: nazwa -> [klatka] macierz 4x4."""
    reset(); bpy.ops.import_scene.fbx(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    act = arm.animation_data.action; a, b = (int(v) for v in act.frame_range)
    fr = {}
    # Długie klipy postojowe próbkujemy rzadko, chód klatka po klatce.
    for f in (range(a, b + 1) if not count else np.linspace(a, b, count).round().astype(int).tolist()):
        bpy.context.scene.frame_set(f)
        w = arm.matrix_world
        for p in arm.pose.bones: fr.setdefault(norm(p.name), []).append(np.array(w @ p.matrix))
        fr.setdefault('__root', []).append(np.array(w))
    rest = {norm(x.name): np.array(arm.matrix_world @ x.matrix_local) for x in arm.data.bones}
    return {k: np.array(v) for k, v in fr.items()}, rest, len(fr['__root'])

def unscale(m):
    r = m[:3, :3].copy(); r /= np.linalg.norm(r, axis=0); return r

clips = {}
for g in 'mf':
    for k, n in CLIPS.items():
        fr, rest, cnt = load_clip(f'{SRC}anim/{g}_{n}.fbx', 0 if k in ('walk', 'stroll') else 16 if k == 'sit' else 32)
        names = [b for b in fr if b != '__root']
        if k in ('walk', 'stroll'):
            # Pętla: klatka najbardziej podobna do pierwszej, najwcześniej po 0.7 s.
            q = np.stack([fr[b][:, :3, :3].reshape(cnt, 9) / 1 for b in names if 'Thigh' in b or 'Calf' in b or 'Arm' in b or 'Foot' in b], 1).reshape(cnt, -1)
            q = q / np.abs(q).max()
            d = [np.linalg.norm(q[i] - q[0]) + (np.linalg.norm(q[min(i + 1, cnt - 1)] - q[1])) for i in range(cnt)]
            lo = min(20, cnt - 2); end = lo + int(np.argmin(d[lo:]))
            idx = np.arange(0, end)
        else: idx = np.arange(cnt)
        clips[g, k] = (fr, rest, idx)
        print('KLIP', g, k, cnt, len(idx), 'fps', bpy.context.scene.render.fps)

def rot_axis(fr, i, names):
    return {b: unscale(fr[b][i]) for b in names}

manifest = {'clips': list(CLIPS), 'people': []}
blob = bytearray()
def put(a):
    global blob
    while len(blob) % 4: blob += b'\0'
    o = len(blob); blob += a.tobytes(); return o

for name in sorted(d for d in os.listdir(SRC) if d != 'anim' and os.path.isdir(SRC + d)):
    g = 'f' if 'Female' in name else 'm'
    reset(); bpy.ops.import_scene.fbx(filepath=f'{SRC}{name}/{name}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    for b in arm.data.bones:
        if norm(b.name) != b.name: b.name = norm(b.name)
    W = np.array(arm.matrix_world)
    bones = [b for b in arm.data.bones if not (any(s in b.name for s in FACE))]
    bi = {b.name: i for i, b in enumerate(bones)}
    rest = {b.name: W @ np.array(b.matrix_local) for b in bones}
    entry = {'name': name, 'bones': len(bones), 'clips': {}, 'lods': []}
    # Macierze skinowania na klatkę: obroty z animacji, długości kości z tej postaci.
    leg = lambda r: r['Bip01 Pelvis'][2, 3] - r['Bip01 L Foot'][2, 3]
    mats = []
    for k in CLIPS:
        fr, arest, idx = clips[g, k]; start = len(mats); feet = []; s = leg(rest) / leg(arest)
        for f in idx:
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
            row = []
            for b in bones:
                Rr = np.eye(4); Rr[:3, :3] = unscale(rest[b.name]); Rr[:3, 3] = rest[b.name][:3, 3]
                row.append(C @ pose[b.name] @ np.linalg.inv(Rr) @ np.linalg.inv(C))
            mats.append(np.array(row)[:, :3, :]); feet.append([(C @ pose[x])[[1, 2], 3] for x in ('Bip01 L Foot', 'Bip01 R Foot')])
        feet = np.array(feet); entry['clips'][k] = [start, len(idx)]
        if k in ('walk', 'stroll'):
            v = [-(feet[(i + 1) % len(feet), j, 1] - feet[i, j, 1]) * 30 for i in range(len(feet)) for j in [int(np.argmin(feet[i, :, 0]))]]
            entry['clips'][k].append(round(float(np.median(v)), 3))
        # Najniższa stopa ma stać na ziemi jak w pozie spoczynkowej.
        dy = float(feet[:, :, 0].min()) - float((C @ rest['Bip01 L Foot'])[1, 3])
        for i in range(start, len(mats)): mats[i][:, 1, 3] -= dy
    mats = np.array(mats)
    entry['mats'] = put(mats.astype(np.float16)); entry['frames'] = len(mats)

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
open(OUT + 'people.bin', 'wb').write(blob); json.dump(manifest, open(OUT + 'people.json', 'w'), separators=(',', ':'))
print('GOTOWE', len(blob) / 1e6, 'MB')
