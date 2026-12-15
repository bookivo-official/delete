import bpy, math, random, sys, os, bmesh
from math import cos,sin,pi
from mathutils import Vector
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/vx10-trees'
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
mat=bpy.data.materials.new("Forest | baked species colors")
mat.use_nodes=True
nodes=mat.node_tree.nodes
col=nodes.new('ShaderNodeVertexColor'); col.layer_name='COLOR_0'
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.93
mat.node_tree.links.new(col.outputs['Color'],shader.inputs['Base Color'])
species=['Alpine Fir','Lodgepole Pine','Blue Spruce','Golden Larch','Silver Birch','Quaking Aspen','Himalayan Cedar','Coastal Palm']
palette=[
('#383329',['#233d31','#365640','#587054']),
('#4e3c2f',['#354335','#4c6445','#647957']),
('#433f39',['#254348','#385957','#568078']),
('#513f34',['#3d5031','#57673c','#7d7c45']),
('#b3aaa0',['#3d5433','#607743','#889653']),
('#8b8675',['#3f5534','#668149','#8fa357']),
('#40382f',['#294b3e','#3e6653','#638373']),
('#644a38',['#365239','#527548','#7b9454'])]
def rgb(h):
    q=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in q)
def shade(c,k): return tuple(min(1,x*k) for x in c)
class Model:
  def __init__(self,seed):
    self.r=random.Random(seed); self.v=[]; self.f=[]; self.c=[]
  def add(self,vs,fs,c,var=.15,light=False):
    b=len(self.v)
    self.v.extend(vs)
    for f in fs:
      self.f.append(tuple(b+i for i in f))
      avg=sum(vs[i][2] for i in f)/len(f)
      fac=self.r.uniform(1-var,1+var)
      if light: fac*=.84+min(avg,1)*.28
      self.c.append((*shade(c,fac),1))
  def tube(self,points,rs,c,n=6,twist=0):
    vs=[]
    for i,p in enumerate(points):
      p=Vector(p); a=Vector(points[max(0,i-1)]); b=Vector(points[min(len(points)-1,i+1)])
      w=(b-a).normalized(); u=w.cross(Vector((0,0,1) if abs(w.z)<.90 else (1,0,0))).normalized(); v=w.cross(u).normalized()
      for j in range(n):
        t=j*2*pi/n+twist
        vs.append(p+rs[i]*(cos(t)*u+sin(t)*v))
    fs=[tuple(reversed(range(n)))]
    for ring in range(len(points)-1):
      fs.extend((ring*n+j,ring*n+(j+1)%n,(ring+1)*n+(j+1)%n,(ring+1)*n+j) for j in range(n))
    fs.append(tuple(range(len(vs)-n,len(vs))))
    self.add(vs,fs,c)
  def tuft(self,p,s,c,n=7,a=0,profile='leaf'):
    x,y,z=p; rx,ry,rz=s
    vs=[(x+.14*rx,y,z-rz)]
    rings=[(-.42,.78),(.02,1),(.51,.74)]
    if profile=='needle':rings=[(-.34,.94),(.12,1),(.52,.56)]
    for ri,(h,r) in enumerate(rings):
      for j in range(n):
        t=a+2*pi*j/n+(ri%2)*pi/n*.55
        e=self.r.uniform(.73,1.19)
        vs.append((x+rx*cos(t)*r*e+h*rx*.16,y+ry*sin(t)*r*e,z+rz*(h+self.r.uniform(-.15,.15))))
    vs.append((x-rx*.13,y+ry*.08,z+rz))
    fs=[]
    for j in range(n):
      i=(j+1)%n
      fs.extend([(0,1+i,1+j),(1+j,1+i,1+n+j),(1+n+j,1+i,1+n+i),
       (1+n+j,1+n+i,1+2*n+j),(1+2*n+j,1+n+i,1+2*n+i),
       (1+2*n+j,1+2*n+i,len(vs)-1)])
    self.add(vs,fs,c,.19,True)
  def export_mesh(self,name):
    mesh=bpy.data.meshes.new(name+'_Mesh');mesh.from_pydata(self.v,[],self.f);mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    # Reverse winding in-place without rebuilding mesh, so per-face colors stay attached.
    bm.faces.ensure_lookup_table()
    for f in bm.faces: f.material_index=0
    bm.to_mesh(mesh);bm.free()
    color=mesh.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=color
    for k,poly in enumerate(mesh.polygons):
      for j in poly.loop_indices:color.data[j].color=self.c[k]
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)
    return ob

def evergreen(m,kind,bark,colors):
    r=m.r
    config={
      # radius, tiers, bottom, tip-start, droop, crown taper, trunk lean
      0:(.229,6,.20,.91,-.012,1.16,-.012),
      1:(.159,4,.47,.89,.038,.63,.028),
      2:(.199,7,.20,.92,-.062,1.04,-.016),
      3:(.211,5,.26,.90,.019,.68,.018),
      6:(.251,5,.21,.88,-.041,.65,-.020)
    }
    radius,tiers,base,top,droop,power,lean=config[kind]
    cx=lambda h:lean*h*h+.010*sin(h*5)
    m.tube([(cx(h),0,h) for h in (0,.18,.40,.62,.82,.97)],[.024,.016,.012,.009,.006,.001],bark,7)
    for i in range(4):
      a=i*pi/2+.23
      m.tube([(cos(a)*.064,sin(a)*.064,.004),(cos(a)*.025,sin(a)*.025,.025),(0,0,.089)],[.002,.011,.010],bark,5)
    for i in range(tiers):
      u=i/(tiers-.13)
      h=base+(top-base)*u
      rad=radius*(1-u)**power
      count=5 if i<2 and kind==6 else (4 if i<3 else 3)
      for j in range(count):
        a=(j/count)*2*pi+i*2.41+r.uniform(-.18,.18)
        R=rad*r.uniform(.76,1.03); xx=cos(a);yy=sin(a)
        dz=droop*r.uniform(.73,1.15)*(1-u*.65)
        end=(cx(h)+R*xx,R*yy,h+dz+.014)
        mid=(cx(h)+.49*R*xx,.49*R*yy,h+dz*.45)
        m.tube([(cx(h),0,h-.011),mid,end],[.009*(1-u*.65),.0045,.0014],bark,5)
        # The outer cedar sprays flatten into shelves, while the spruce points hang down.
        zscale= .041 if kind==6 else .051 if kind in (2,3) else .064
        zscale*=1-u*.55
        for jj,p in enumerate((.46,.79) if i<2 else (.70,)):
          spread=R*(.44 if jj==0 else .31)+.012
          fc=(cx(h)+R*p*xx+yy*R*.09*(jj*2-1), R*p*yy-xx*R*.09*(jj*2-1),h+dz*p+.008)
          m.tuft(fc,(spread,spread*.91,zscale),colors[(j+i+jj)%3],5 if kind==2 else 6,a,'needle')
    m.tuft((cx(.92),0,.914),(.055 if kind==6 else .048,.045,.086),colors[1],7,.3,'needle')

def hardwood(m,kind,bark,colors):
    r=m.r
    sign=-1 if kind==4 else 1
    axis=lambda h: (sign*.050*h*h-.010*sin(h*6),.012*sin(h*4),h)
    if kind==4:
      # White taper with thin charcoal lenticels, not stripes floating beyond the bark.
      prev=0
      for index,h in enumerate((.078,.132,.188,.239,.286,.373,.42,.505,.557,.625,.72,.831)):
        c=shade(bark,1 if index%3!=1 else .31)
        m.tube([axis(prev),axis(h)],[.022*(1-prev)**.9,.022*(1-h)**.9],c,7);prev=h
    else:
      m.tube([axis(h) for h in (0,.16,.34,.56,.77,.88)],[.024,.020,.016,.012,.008,.003],bark,8)
    branches=[
      (.31,.65,.171),(.40,.72,.181),(.49,.78,.153),(.51,.80,.156),
      (.59,.84,.131),(.63,.88,.116),(.71,.90,.093),(.79,.94,.067)]
    for i,(start,end,R) in enumerate(branches):
      a=(i*2.399+.3); xx=cos(a); yy=sin(a)
      if kind==5:
        R*=.93 if i<4 else .76
        end+=.027
      x,y,z=axis(start)
      tip=(x+R*xx,y+R*yy,end)
      center=(x+R*.57*xx,y+R*.57*yy,start+(end-start)*.55)
      m.tube([(x,y,z),center,tip],[.012*(1-start),.0045,.001],bark,6)
      for j in range(2 if i<3 else 1):
        f=(.69+.17*j); bx=x+R*f*xx;by=y+R*f*yy;bz=start+(end-start)*f
        cc=(bx-.034*yy*(-1)**j,by+.034*xx*(-1)**j,bz+.026)
        m.tube([(bx,by,bz-.025),cc],[.005,.0012],bark,5)
        m.tuft(cc,(.064 if kind==4 else .072,.060,.079 if kind==4 else .095),colors[(i+j)%3],7,a)
      m.tuft(tip,(.069 if kind==4 else .073,.065,.069 if kind==4 else .085),colors[(i+1)%3],7,a+.27)
    m.tuft((sign*.046,.001,.914),(.064,.065,.086),colors[1],8,.4)

def palm(m,bark,colors):
    axis=lambda h:(.147*h*h-.048*h, .022*sin(pi*h),h)
    for i in range(18):
      h=i*.0417; hi=h+.0417; rad=lambda z:.023-.008*z
      m.tube([axis(h),axis(h+.025),axis(hi)],[rad(h)*1.18,rad(h),rad(hi)],shade(bark,.77 if i%3==0 else 1.12),6)
    crown=Vector(axis(.744))
    m.tuft(crown,(.038,.034,.048),bark,6)
    for i in range(11):
      a=i*2.399; L=.217+(i%4)*.012
      direction=Vector((cos(a),sin(a),0)); cross=Vector((-sin(a),cos(a),0))
      lift=(.248 if i>=8 else .111)*(.82+(i%3)*.07)
      tail=.145 if i<8 else .044
      def pos(s): return crown+direction*L*s+Vector((0,0,lift*sin(s*pi*.83)-tail*s*s))
      m.tube([pos(s) for s in (0,.33,.68,1)],[.004,.003,.002,.0008],colors[1],4)
      for j in range(1,9):
        s=j/9; center=pos(s)
        w=.060*(sin(pi*s)**.72)
        for side in (-1,1):
          tip=center+cross*(side*w)+direction*(.026+.018*s)+Vector((0,0,-w*.62))
          m.add([center,pos(s+.080),tip,center.lerp(tip,.50)+Vector((0,0,.006))],[(0,3,1),(1,3,2)],colors[(i+j)%3],.17,True)
    # Frond leaflet cards should be visible from the ground as well as above.
    mat.use_backface_culling=False

def transform_normalize(ob):
  sz=max(v.co.z for v in ob.data.vertices)
  for v in ob.data.vertices: v.co.z/=sz

assets=[]
for i,name in enumerate(species):
  bark,pal=palette[i];bark=rgb(bark);cols=list(map(rgb,pal))
  m=Model(1878+i*661)
  if i in (4,5): hardwood(m,i,bark,cols)
  elif i==7:palm(m,bark,cols)
  else:evergreen(m,i,bark,cols)
  ob=m.export_mesh('Tree_'+str(i))
  ob['species']=name;ob['origin']='Blender Z-up input; GLB +Y-up export with ground origin'
  transform_normalize(ob)
  assets.append(ob)
  ob.data.calc_loop_triangles()
  print('SPECIES',i,name,'verts',len(ob.data.vertices),'tris',len(ob.data.loop_triangles),'radius',round(max(math.hypot(v.co.x,v.co.y) for v in ob.data.vertices),3),flush=True)

lods=[]
for i,ob in enumerate(assets):
  low=ob.copy();low.data=ob.data.copy();low.name='Tree_'+str(i)+'_LOD';low.data.name=low.name+'_Mesh'
  bpy.context.collection.objects.link(low)
  bpy.ops.object.select_all(action='DESELECT');low.select_set(True);bpy.context.view_layer.objects.active=low
  modifier=low.modifiers.new('Distant forest triangle budget','DECIMATE')
  modifier.ratio=.19 if i != 7 else .29
  bpy.ops.object.modifier_apply(modifier=modifier.name)
  if low.data.validate(verbose=False,clean_customdata=False): print("LOD repaired", i,flush=True)
  low.data.update(calc_edges=True)
  low.data.calc_loop_triangles()
  print('LOD',i,len(low.data.loop_triangles),flush=True)
  lods.append(low)
for i,(ob,low) in enumerate(zip(assets,lods)):
  ob.location=((i-3.5)*.68,0,0)
  low.location=((i-3.5)*.68,1.2,0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'vx_forest.blend'))
for ob in assets+lods: ob.location=(0,0,0)
for i,ob in enumerate(assets):
  bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True);bpy.context.view_layer.objects.active=ob
  bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'vx_tree_%d.glb'%i),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_attributes=False)
bpy.ops.object.select_all(action='DESELECT')
for ob in assets+lods:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'vx_forest.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_attributes=False)
if os.environ.get('VX_NO_RENDER'): sys.exit(0)
for ob in lods: bpy.data.objects.remove(ob,do_unlink=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=False
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006))
ground=bpy.context.object
gm=bpy.data.materials.new('Display | slate floor');gm.diffuse_color=(.10,.125,.143,1);ground.data.materials.append(gm)
for i,ob in enumerate(assets): ob.location=((i-3.5)*.68,0,0)
bpy.ops.object.camera_add(location=(.2,-6,2.14));camera=bpy.context.object
camera.rotation_euler=(Vector((0,0,.46))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=5.65;scene.camera=camera
bpy.ops.object.light_add(type='AREA',location=(-3,-3,6));key=bpy.context.object;key.data.energy=540;key.data.shape='DISK';key.data.size=6
key.rotation_euler=(-key.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA',location=(2,2,3));rim=bpy.context.object;rim.data.energy=210;rim.data.size=4
rim.rotation_euler=(-rim.location).to_track_quat('-Z','Y').to_euler()
scene.world.color=(.28,.28,.28)
scene.render.resolution_x=1680;scene.render.resolution_y=505;scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(OUT,'vx_forest_render.png')
bpy.ops.render.render(write_still=True)
