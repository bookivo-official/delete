# blender -b -t 2 -P tools/prepare.py -- /tmp/art
import bpy,os,sys
from mathutils import Vector
folder=sys.argv[-1]
def read(file):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=os.path.join(folder,file))
def export(file):
 bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/art/'+file+'.glb'),export_materials='NONE',export_texcoords=file!='concept',export_yup=True)
def simplify(o,n):
 if len(o.data.polygons)>n:
  m=o.modifiers.new('budget','DECIMATE');m.ratio=n/len(o.data.polygons)
  bpy.context.view_layer.objects.active=o
  bpy.ops.object.modifier_apply(modifier=m.name)
def remove(o):bpy.data.objects.remove(o,do_unlink=True)
read('concept.glb')
objects=list(bpy.context.scene.objects)
for o in objects:
 if o.type=='MESH':
  tr=o.matrix_world.copy();o.parent=None;o.matrix_world=tr
for o in objects:
 if o.type!='MESH' or o.name.startswith(('License','InteriorSteeringEmblem','Axles')):remove(o);continue
 if o.name.startswith('Wheel'):
  print('Wheel',o.name,[round(i,3) for i in o.dimensions])
  if not o.name.startswith('WheelRearL'):remove(o);continue
 o.data=o.data.copy()
 simplify(o,2500 if 'Rim' in o.name else 700 if o.name.startswith(('Wheel','Interior')) else 2700)
export('concept')
for k,target in [('rock_07',280),('fern_02',310)]:
 read(k+'/model.gltf')
 for o in list(bpy.context.scene.objects):
  if o.type!='MESH' or k=='fern_02' and not o.name.endswith('_c'): remove(o);continue
  o.location=(0,0,0);simplify(o,target)
 export(k)
