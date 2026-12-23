"""Blender: uproszczone rekwizyty Poly Haven -> public/props/*.glb"""
import bpy, os, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/public/props/'; os.makedirs(OUT, exist_ok=True)
for name, target, size in (('street_lamp_01', 1500, 512), ('street_lamp_02', 1400, 512), ('outdoor_table_chair_set_01', 2600, 512), ('gothic_statue', 12000, 1024), ('modular_street_seating', 2200, 512), ('potted_plant_04', 1500, 512)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/.cache/assets/models/{name}/{name}.gltf')
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; total = sum(len(o.data.polygons) for o in ms)
    for o in ms:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target / total)
        print('CZĘŚĆ', name, o.name, len(o.data.polygons), [round(v, 2) for v in o.location], [round(v, 2) for v in o.dimensions])
    for im in bpy.data.images:
        if im.size[0] > size: im.scale(size, size)
    bpy.ops.export_scene.gltf(filepath=OUT + name + '.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_apply=True, export_tangents=False)
