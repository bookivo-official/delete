"""Original replacement wheel/tire detail for Velocity X shared wheel families.
Run: blender -b --python qa/blender-wheel-upgrade.py -- public/art /tmp/wheels
Preserves original non-tire geometry and origin; #26 uses a separate asset.
"""
import bpy, math, os, sys
from mathutils import Vector
from math import pi,cos,sin
SRC,OUT=map(os.path.abspath,sys.argv[sys.argv.index('--')+1:][:2]);os.makedirs(OUT,exist_ok=True)
# Game +Y up, +X axle, Blender +Z up is handled by glTF.
def paint(n,c,r,m=0):
    a=bpy.data.materials.new(n); a.diffuse_color=(*c,1); a.use_nodes=True
    p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m
    return a
def shell(n,profile,m,k=48):
    pts=[(x,r*cos(j*2*pi/k),r*sin(j*2*pi/k)) for x,r in profile for j in range(k)]
    faces=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(profile)-1) for j in range(k)]
    return mesh(n,pts,faces,m,True)
def mesh(n,v,f,m,smooth=False):
    a=bpy.data.meshes.new(n);a.from_pydata(v,[],f);a.update()
    o=bpy.data.objects.new(n,a);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    for p in a.polygons:p.use_smooth=smooth
    if smooth and hasattr(a,'set_sharp_from_angle'):a.set_sharp_from_angle(angle=math.radians(34))
    return o
def rebuild(kind,parts):
    util=kind=='utility';lux=kind=='luxury';sport=kind=='sport'; slick=kind=='formula'
    half={'sport':.145,'utility':.151,'luxury':.151,'formula':.195}[kind]
    bead={'sport':.281,'utility':.237,'luxury':.237,'formula':.253}[kind]
    rubber=paint('Tire_Molded_Rubber',(.018,.019,.020),.78)
    mark=paint('Tire_Recesses_and_Mold_Ribs',(.008,.009,.010),.79)
    sw=.158 if slick else .108
    p=[(-half+.006,bead),(-half,bead+.006),(-half,.323),(-half+.006,.341),(-half+.019,.357),(-sw,.368)]
    if slick:
        p+= [(-sw*.67,.37),(0,.370),(sw*.67,.37)]
    else:
        # Continuous rain channels recessed below the nominal rolling radius.
        for x in ([-.048,.048]):
            p+= [(x-.005,.369),(x-.0035,.3657),(x+.0035,.3657),(x+.005,.369)]
    p+= [(sw,.368),(half-.019,.357),(half-.006,.341),(half,.323),(half,bead+.006),(half-.006,bead),(-half+.006,bead)]
    made=[shell('Continuous_Tire_Carcass',p,rubber)]
    # Very subtle cast rubber rings across sidewalls, never on outermost tread.
    v=[];f=[]
    for side in (1,):
        for r in ([.282,.313] if slick else ([.303,.318] if sport else [.264,.313])):
            start=len(v)
            for k in range(32):
                a=k*2*pi/32
                for rr,x in [(r-.0018,half-.00035),(r,half+.00055),(r+.0017,half-.00035)]:v.append((side*x,rr*cos(a),rr*sin(a)))
            for k in range(32):
                l=(k+1)%32
                for z in range(2):f.append((start+k*3+z,start+l*3+z,start+l*3+z+1,start+k*3+z+1)[::side])
    if not slick:
        # Low contrast curved channel cuts laid on matching cylindrical tread.
        def tread_y(x):
            return next((ra+(rb-ra)*(x-xa)/(xb-xa) for (xa,ra),(xb,rb) in zip(p,p[1:]) if xa<=x<=xb and xb>xa),.358)
        for j in range(24 if util else 28):
            for side in (-1,1):
                a=j*2*pi/(24 if util else 28)+side*.047
                row=[.068,.092,.112] if util else [.062,.087,.110]
                b=len(v)
                for i,x in enumerate(row):
                    r=tread_y(side*x)+.0007
                    t=a+.024*i+.003*i*i
                    wa=.016 if util else .010
                    for theta in [t-wa,t+wa]:v.append((side*x,r*cos(theta),r*sin(theta)))
                for i in range(len(row)-1): f.append((b+2*i,b+2*i+1,b+2*i+3,b+2*i+2)[::side])
    made.append(mesh('Molded_Sidewall_Ribs_and_Tread',v,f,mark))
    # Replicate mount dimensions from original disk, never add rotating calipers.
    rotor=next((o for o in parts if any(m and ('disc' in m.name.lower() or 'rotor' in m.name.lower() or 'brake_exhaust' in m.name.lower()) for m in o.data.materials)),None)
    if rotor:
        points=[rotor.matrix_world@q.co for q in rotor.data.vertices]; outer=max(q.x for q in points); radius=max((q.y*q.y+q.z*q.z)**.5 for q in points)
        if .17<radius<.24:
            steel=paint('Brake_Rotor_Machined_Path',(.086,.088,.092),.39,.66)
            v=[];f=[]
            for row,(r1,r2) in enumerate([(radius*.68,radius*.72),(radius*.94,radius*.978)]):
                start=len(v)
                for k in range(32):
                    a=k*2*pi/32
                    for r in [r1,r2]:v.append((outer+.00065,r*cos(a),r*sin(a)))
                for k in range(32):
                    l=(k+1)%32;f.append((start+2*k,start+2*l,start+2*l+1,start+2*k+1)[::-1])
            made.append(mesh('Rotor_Lathe_Tracks',v,f,steel))
    return made
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def import_wheel(path):
    bpy.ops.import_scene.gltf(filepath=path);return [o for o in bpy.context.selected_objects if o.type=='MESH']
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def render(filename,moved):
    scene=bpy.context.scene
    scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=False
    scene.render.resolution_x=420;scene.render.resolution_y=330;scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Neutral softbox ambient');scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.19,.22,.28,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.4
    for name,loc,w,siz in [('Key',(.9,-.55,1.25),65,1.2),('Rim',(-.6,.6,.8),45,.8),('Bounce',(1,.7,.2),18,.9)]:
        l=bpy.data.lights.new(name,'AREA');l.energy=w;l.shape='DISK';l.size=siz
        o=bpy.data.objects.new(name,l);bpy.context.collection.objects.link(o);o.location=loc;aim(o,(0,0,0))
    ca=bpy.data.cameras.new('Wheel proof');cam=bpy.data.objects.new('Wheel proof',ca);bpy.context.collection.objects.link(cam)
    ca.type='ORTHO';ca.ortho_scale=1.02;cam.location=(1.35,-.77,.37);aim(cam,(0,0,0));scene.camera=cam
    scene.render.filepath=filename;bpy.ops.render.render(write_still=True)
for kind in ['sport','utility','luxury','formula']:
    setup();src=os.path.join(SRC,'vx_wheel_'+kind+'.glb')
    parts=import_wheel(src)
    render(os.path.join(OUT,kind+'-old.png'),False)
    setup();parts=import_wheel(src)
    removed=[o for o in parts if all(m and ('rubber' in m.name.lower() or 'tireslick_sidewall' in m.name.lower()) for m in o.data.materials)]
    for o in removed:bpy.data.objects.remove(o,do_unlink=True)
    keep=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert keep
    bpy.context.view_layer.update();made=rebuild(kind,keep)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep+made:o.select_set(True)
    bpy.context.view_layer.objects.active=made[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'vx_wheel_'+kind+'.glb'),export_format='GLB',use_selection=True,export_yup=True)
    render(os.path.join(OUT,kind+'-new.png'),True)
