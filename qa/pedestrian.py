"""Headless Blender export. Parts use shoulder and hip origins for animation."""
import bpy,math,sys
from pathlib import Path
from math import cos,sin,pi
out=Path(sys.argv[-1])
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def part(name,origin,shapes):
 points=[];faces=[];tones=[]
 for color,sections in shapes:
  start=len(points)
  for i,(x,y,z,w,d) in enumerate(sections):
   for j in range(12):
    a=j*pi/6
    points.append((x+w*cos(a),-z-d*sin(a),y))
    tones.append([(((color>>k)&255)/255)**2.2 for k in (16,8,0)]+[1])
    if i:
     n=start+12*i+j;q=start+12*i+(j+1)%12
     faces.append((n-12,n,q,q-12))
  faces.extend([tuple(range(start,start+12)),tuple(reversed(range(len(points)-12,len(points))))])
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(points,[],faces);mesh.update()
 color=mesh.color_attributes.new('Tint','BYTE_COLOR','POINT')
 for v,t in zip(color.data,tones):v.color=t
 for f in mesh.polygons:f.use_smooth=True
 o=bpy.data.objects.new(name,mesh)
 bpy.context.collection.objects.link(o)
 x,y,z=origin;o.location=x,-z,y
 return o
def ring(a,b,w,d,x=0,z=0):
 return [(x,a,z,w,d),(x,b,z,w,d)]
for i,(cloth,skin,hair) in enumerate([(0xbb4f2a,0x91482b,0x231511),(0x27588e,0xd8a07e,0x44261b),(0xe4b14b,0x6b412c,0x181718),(0x397460,0xb67c5d,0x31232a)]):
 prefix='Walker'+str(i)
 shapes=[
 (0x212a38,ring(.79,.98,.178,.118)),
 (cloth,[(0,.91,0,.192,.133),(0,1.03,0,.169,.117),(0,1.24,0,.203,.14),(0,1.41,0,.241,.131),(0,1.48,0,.146,.098),(0,1.49,0,.091,.089)]),
 (0x273037,ring(.91,.942,.196,.14)),(skin,ring(1.47,1.568,.067,.062)),
 (skin,[(0,1.52,.041,.045,.069),(0,1.584,.012,.097,.105),(0,1.65,0,.109,.115),(0,1.718,-.011,.098,.102),(0,1.748,-.01,.061,.058)]),
 (skin,[(0,1.588,.115,.021,.024),(0,1.644,.099,.014,.014)]),
 (hair,[(0,1.59,-.079,.089,.047),(0,1.68,-.009,.119,.129),(0,1.742,-.013,.104,.109),(0,1.77,-.01,.049,.074)]),
 (0x17283a,ring(1.29,1.319,.214,.152))]
 if i%2:shapes.extend([(cloth,ring(1.691,1.72,.125,.144,z=.05)),(cloth,ring(1.715,1.776,.117,.127))])
 else:shapes.append((hair,ring(1.294,1.66,.088,.076,z=-.133)))
 for side in [-1,1]:
  shapes.append((0x191a1c,ring(1.628,1.645,.016,.01,x=side*.043,z=.105)))
 part(prefix,(i*1.15,0,0),shapes)
 part(prefix+'Arm',(i*1.15+.229,1.391,0),[
 (skin,[(0,-.699,.1,.034,.046),(0,-.616,.083,.048,.063),(0,-.546,.069,.038,.04),(0,-.37,-.006,.061,.074),(0,-.287,-.013,.059,.063)]),
 (cloth,[(0,-.338,-.027,.072,.081),(0,-.134,0,.083,.096),(0,.014,0,.087,.085),(0,.061,0,.051,.048)])])
 part(prefix+'Leg',(i*1.15+.093,.876,0),[
 (0x273447,[(0,-.779,-.013,.073,.076),(0,-.592,-.018,.08,.09),(0,-.432,.018,.075,.088),(0,-.296,0,.092,.114),(0,.034,0,.094,.126)]),
 (0x17191f,[(0,-.855,.06,.08,.154),(0,-.81,.06,.076,.157),(0,-.751,0,.073,.079)]),
 (0xe8e1ce,ring(-.874,-.849,.08,.157,z=.06))])
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Pedestrians.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'walkers.glb'),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_normals=True)
