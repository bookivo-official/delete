"""Blender 4.3. Generate two leafy sprays from geometry, then bake their albedo
and coverage for use on bent boughs. All coordinates are in metres."""
import bpy, math, random, sys
from mathutils import Vector as V
from math import sin, cos, pi
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True,parents=True)
random.seed(501)
r=random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
verts=[]; faces=[]; colors=[]; uv=[]
def face(points,c,tex=None):
    base=len(verts)
    verts.extend(points)
    faces.append(tuple(range(base,len(verts))))
    colors.extend([c]*len(points))
    uv.extend(tex or [(0,0)]*len(points))
def flush(name):
    g=bpy.data.meshes.new(name)
    g.from_pydata(verts,[],faces)
    g.update()
    a=g.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for row,col in zip(a.data,colors): row.color=(*col,1)
    if any(x or y for x,y in uv):
        tex=g.uv_layers.new()
        for loop in g.loops:tex.data[loop.index].uv=uv[loop.vertex_index]
    ob=bpy.data.objects.new(name,g)
    scene.collection.objects.link(ob)
    verts.clear();faces.clear();colors.clear();uv.clear()
    return ob
def tone(rgb,k):return tuple(x*k for x in rgb)
for pine in (0,1):
    origin=V((pine*2-1,-.94,0))
    def twig(start,angle,length,depth,thick):
        axis=V((sin(angle),cos(angle),0))
        side=V((axis.y,-axis.x,0))
        end=start+axis*length+V((0,0,.005))
        face([start-side*thick,start+side*thick,end+side*thick*.2,end-side*thick*.2],(.12,.075,.035))
        n=(11,7,6)[depth] if not pine else (25,9,9)[depth]
        for j in range(n):
            t=(j+r(.1,.9))/n
            s=(-1)**j
            p=start.lerp(end,t)
            a=angle+s*r(.45,1.17)
            if depth<2:
                twig(p,a,(1-t*.79)*length*(.43 if not depth else .39),depth+1,thick*.47)
            if depth>=1:
                size=r(.063,.142) if not pine else r(.035,.093)
                d=V((sin(a),cos(a),r(.02,.14)))*size
                w=V((d.y,-d.x,0))*(r(.21,.45) if not pine else .087)
                c=tone((.15,.238,.046) if not pine else (.071,.128,.049),r(.36,1.64)*(1+t*.33))
                mid=p+d*.5+V((0,0,.003))
                for k in [-1,1]:
                    face([p,p+d*.37+w*k,p+d*.76+w*k*.74,p+d,mid],tone(c,1+k*.17))
    twig(origin,0,1.72,0,.017)
spray=flush('Maple and fir sprays')
m=bpy.data.materials.new('Leaf pigment');m.use_nodes=True
tree=m.node_tree
em=tree.nodes.new('ShaderNodeEmission')
v=tree.nodes.new('ShaderNodeVertexColor');v.layer_name='Color'
tree.links.new(v.outputs[0],em.inputs[0]);tree.links.new(em.outputs[0],tree.nodes['Material Output'].inputs[0])
spray.data.materials.append(m)
bpy.ops.object.camera_add(location=(0,0,5))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO';scene.camera.data.ortho_scale=4
scene.render.engine='CYCLES';scene.cycles.samples=4;scene.cycles.use_denoising=False
scene.view_settings.view_transform='Standard'
scene.render.resolution_x=1536;scene.render.resolution_y=768;scene.render.resolution_percentage=100
scene.render.film_transparent=True;scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=94
scene.render.filepath=str(out/'sprays.webp')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Leaf-studies.blend'),compress=True)
bpy.ops.render.render(write_still=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def taper(p,q,base,tip):
    d=(q-p).normalized()
    a=d.orthogonal().normalized()
    b=d.cross(a)
    for i in range(7):
        def vec(j):return a*cos(2*pi*j/7)+b*sin(2*pi*j/7)
        u,v=vec(i),vec(i+1)
        face([p+base*u,p+base*v,q+tip*v,q+tip*u],tone((.119,.074,.046),r(.59,1.09)),[(i/7,0),((i+1)/7,0),((i+1)/7,1),(i/7,1)])
def spray_card(p,d,w,pine,lum):
    u=pine*.5+.003
    v=u+.494
    for i in range(2):
        def point(j,k):
            return p+d*(j*.5)+w*k+V((0,0,-.17 if j==1 else 0))
        face([point(i,-1),point(i,1),point(i+1,1),point(i+1,-1)],tone((.89,1,.85),lum),[(u,i*.5),(v,i*.5),(v,i*.5+.5),(u,i*.5+.5)])
for pine in [0,1]:
    name='Fir' if pine else 'Maple'
    top=18 if pine else 13
    origin=V((0,0,-.68))
    limbs=[]
    for layer in range(10):
        t=(layer+1)/10
        peak=V((.25*sin(6*t) if pine else t*2,.32*sin(7*t),t*top))
        taper(origin,peak,.035+.39*(1-t+.1),.035+.39*(1-t))
        origin=peak
        if layer < (1 if pine else 3):continue
        for i in range(7 if pine else 5):
            a=i*2.4+layer*1.62+r(-.2,.2)
            axis=V((cos(a),sin(a),0))
            size=(1.25+3.6*(1-t)) if pine else 3.5+3.6*(1-t)+max(0,cos(a))*1.65
            mid=peak+axis*size*.58+V((0,0,r(-.5,.05) if pine else r(.7,1.7)))
            tip=mid+axis*size*.42+V((0,0,r(.05,.62) if pine else r(.4,1.4)))
            taper(peak,mid,.067 if pine else .151,.045 if pine else .084)
            taper(mid,tip,.044 if pine else .082,.012)
            limbs.append((peak,mid,tip,axis,t))
    flush(name+'Bark')
    for base,mid,end,axis,t in limbs:
        side=V((-axis.y,axis.x,0))
        for i in range(7 if pine else 14):
            f=i/(7 if pine else 14)
            p=base.lerp(mid,f*2) if f<.5 else mid.lerp(end,f*2-1)
            vec=(axis*r(.55,1.26)+side*((-1)**i)*r(.28,1.38)+V((0,0,r(-.58,.45) if pine else r(-.62,1.27)))).normalized()
            length=(1.75-.61*t if pine else 2.61)*r(.78,1.32)
            width=vec.cross(V((0,0,1))).normalized()
            width=(width+vec.cross(width)*r(-1.48,1.48)).normalized()
            spray_card(p,vec*length,width*length*.52,pine,r(.48,.97)*(.63+.52*t))
    flush(name+'Sprays')
# Cross-section templates. Lane wear, edge distress and folded steel flanges
# are swept through the game's banked centre line at load time.
for name,profile in [
 ('Pavement',[(x,.014*(1-abs(x)),shade) for x,shade in [(-1,.56),(-.992,.81),(-.93,.94),(-.76,.97),(-.62,.74),(-.56,.76),(-.47,.93),(-.37,.75),(-.31,.73),(-.16,.96),(0,.99),(.16,.96),(.31,.73),(.37,.75),(.47,.93),(.56,.76),(.62,.74),(.76,.97),(.93,.94),(.992,.81),(1,.56)]]),
 ('WBeam',[(9.94,.371,.39),(9.82,.411,.69),(9.781,.472,.96),(9.88,.556,.35),(9.89,.59,.52),(9.787,.688,.81),(9.782,.727,1),(9.82,.759,.98),(9.99,.759,.74)])]:
    for a,b in zip(profile,profile[1:]):
        ids=(a,b,b,a)
        face([(x,y,z) for (x,z,k),y in zip(ids,(0,0,-1,-1))],(1,1,1))
        colors[-4:]=[(k,k,k) for x,z,k in ids]
    flush(name)
bpy.ops.export_scene.gltf(filepath=str(out/'woodland.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True)
# Separate the editable studies for the artist after exporting origin-based GLBs.
atlas=bpy.data.images.load(str(out/'sprays.webp'))
atlas.pack()
for obj in scene.objects:
    obj.location.x=-12 if obj.name.startswith('Fir') else 12 if obj.name.startswith('Maple') else 0
    mat=bpy.data.materials.new(obj.name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    bsdf=nodes['Principled BSDF']
    if obj.name.endswith('Sprays'):
        tex=nodes.new('ShaderNodeTexImage')
        tex.image=atlas
        mat.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
        mat.node_tree.links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
    else:
        vertex=nodes.new('ShaderNodeVertexColor')
        vertex.layer_name='Color'
        mat.node_tree.links.new(vertex.outputs[0],bsdf.inputs['Base Color'])
    obj.data.materials.append(mat)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=45
        area.spaces.active.region_3d.view_location=(0,0,6)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Roadside.blend'),compress=True)
