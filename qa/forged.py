"""Bake four player wheel variants using the molded tyre profile of blender-wheel-upgrade.py.
Run blender -b -P qa/forged.py -- /tmp/forged
"""
import bpy, math, os, sys
from mathutils import Vector
from math import pi,cos,sin
OUT=os.path.abspath(sys.argv[sys.argv.index('--')+1]);os.makedirs(OUT,exist_ok=True)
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
def rebuild(kind):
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
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def forged(kind):
    setup()
    rebuild(kind)
    half,bead,n,split={'sport':(.145,.281,5,.19),'formula':(.195,.253,10,.0),
                      'utility':(.151,.237,6,.133),'luxury':(.151,.237,9,.084)}[kind]
    rim=paint('WheelRim_Smoked_Titanium',(.095,.115,.132),.235,.8)
    cut=paint('Diamond_cut_lip',(.53,.57,.6),.22,.82)
    iron=paint('Rotor_brushed',(.29,.28,.255),.39,.58)
    deep=paint('Vent_Cavity',(.009,.011,.013),.68)
    accent=paint('Forged_emblem',(.86,.12,.018),.27,.42)
    R=bead-.012
    shell('Rim barrel',[(-half,bead),(half,bead+.006),(half+.005,R),(half-.065,R-.009),(-half,R)],rim,64)
    shell('Polished bead',[(half+.003,bead),(half+.006,bead-.003),(half+.006,R)],cut,64)
    shell('Brake rotor',[(.012,.04),(.012,R*.82),(.042,R*.82),(.042,.043)],iron,56)
    shell('Hub',[(.04,.064),(half-.019,.072),(half-.012,.063),(half-.012,.002)],rim,36)
    shell('Centerlock',[(half-.01,.036),(half,.03),(half,0)],deep,32)
    shell('Medallion',[(half+.001,.029),(half+.002,.022)],accent,32)
    if kind=='formula':shell('Compound band',[(half+.001,.323),(half+.001,.307)],accent,64)
    def polar(x,r,a):return (x,r*cos(a),r*sin(a))
    def disc(v,f,x,r,a,radius,sides):
        i=len(v)
        v.extend((x,r*cos(a)+radius*cos(t*2*pi/sides),r*sin(a)+radius*sin(t*2*pi/sides)) for t in range(sides))
        f.append(tuple(range(i,i+sides)))
    for material,hole in [(deep,True),(cut,False)]:
        v=[];f=[]
        if hole:
            for row in range(3):
                for i in range(24):disc(v,f,.043,R*(.61+.08*row),i*pi/12+.08*row,.005,7)
        else:
            for i in range(5):disc(v,f,half-.009,.049,i*2*pi/5,.009,6)
        mesh('Vented disc' if hole else 'Hex fasteners',v,f,material)
    vs=[];fs=[];edges=[];ef=[]
    for j in range(n):
        for side in ([-1,1] if split else [1]):
            # A concave centre turns towards the tyre bead. Machine the edges
            # as a separate surface so custom wheel finishes retain highlights.
            prior=None
            for radius,x,shift,width in [(.052,half-.016,0,.019),(.115,half-.025,.16,.016),(R*.82,half-.001,.83,.011),(R+.004,half+.001,1,.015)]:
                a=j*2*pi/n+side*split*shift
                b=len(vs);c=len(edges)
                for offset,d in [(-1,-.027),(-1,-.004),(-.69,0),(.69,0),(1,-.004),(1,-.027)]:
                    vs.append(polar(x+d,radius,a+offset*width/radius))
                for offset in [.24,.65]:edges.append(polar(x+.0007,radius,a+offset*width/radius))
                if prior is not None:
                    for k in range(6):
                        l=(k+1)%6
                        fs.append((b-6+k,b+k,b+l,b-6+l))
                    ef.append((c-2,c,c+1,c-1))
                prior=b
    mesh('Split forged spokes',vs,fs,rim,True)
    mesh('Spoke edge milling',edges,ef,cut)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,kind+'.blend'),compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'vx_wheel_'+kind+'_detail.glb'),export_format='GLB',export_yup=True)
for kind in ['sport','utility','formula','luxury']:forged(kind)
