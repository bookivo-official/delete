"""Assemble the editable Blender bodies with the same wheel anchors as src/car.js.
Run from project root after the two body generators, passing their output folder.
"""
import bpy, math, sys
from pathlib import Path

folder = Path(sys.argv[sys.argv.index('--')+1]).resolve()
art = Path.cwd() / 'public/art'
specs = {1:(2.73,1.95,.37),2:(2.46,1.93,.36),3:(3.29,2.12,.44),4:(2.65,1.97,.37),
         6:(2.71,2.08,.39),7:(2.78,2.06,.39),10:(2.81,2.05,.38),0:(2.8,2.19,.38), 5:(2.67,2.03,.37), 8:(2.7,2.08,.37),
         9:(2.62,1.99,.36), 17:(3.03,2,.44), 18:(2.45,1.88,.45), 19:(2.89,2.01,.445)}
for slot, (wb, width, radius) in specs.items():
    sport = slot <= 10
    src = 'GT.blend' if sport else f'vx_car_{slot}_source.blend'
    if not (folder/src).exists():continue
    bpy.ops.wm.open_mainfile(filepath=str(folder/src))
    if sport:
        for col in list(bpy.data.collections):
            if not col.name.startswith(f'{slot:02d} |'):
                bpy.data.collections.remove(col)
    bpy.data.orphans_purge(do_recursive=True)
    if not any(o.type=="MESH" for o in bpy.context.scene.objects):continue
    wheel = 'sport' if sport and slot!=3 else 'utility'
    bpy.ops.import_scene.gltf(filepath=str(art/f'vx_wheel_{wheel}_detail.glb'))
    parts = [o for o in bpy.context.selected_objects if o.type=='MESH']
    assert parts and all(o.parent is None for o in parts)
    for side in (-1,1):
        for axle in (-1,1):
            pivot = bpy.data.objects.new('Wheel pivot',None)
            bpy.context.scene.collection.objects.link(pivot)
            pivot.location=(side*(.98 if slot==0 else width/2-.135),-axle*wb/2-(.09 if slot==0 else 0),radius)
            pivot.rotation_euler.z=math.pi if side<0 else 0
            pivot.scale=(radius/.37,)*3
            for part in parts:
                obj=part.copy()
                bpy.context.scene.collection.objects.link(obj)
                obj.parent=pivot
    for part in parts:
        bpy.data.objects.remove(part,do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='MATERIAL'
            space.overlay.show_overlays=False
            space.region_3d.view_distance=7
            space.region_3d.view_location=(0,0,.77)
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'VX-{slot:02d}.blend'),compress=True)
