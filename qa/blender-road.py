"""Nine independently styled Velocity X road bodies and two wheels.
Build: blender -b -t 2 --python generate_road.py -- /tmp/vx10-road
Vertices are authored in meters, +Z front in glTF; Blender conversion is centralized.
Original mesh and materials. No external geometry or textures.
"""
from pathlib import Path
from math import sin,cos,sqrt,pi,tau,atan2
import sys
import bpy,bmesh
from mathutils import Vector

OUT=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path.cwd()
OUT.mkdir(parents=True,exist_ok=True)
# reference: src/fleet.js at 2c965d50; body specs are independent of physics.
# station tuples: normalized length from rear (-1), shoulder height in m, half width factor, crown rise.
DATA={
16: ('Sovereign',3.55,5.78,2.05,1.65,.407,'736486',.24,[
(-1,.83,.79,.02),(-.92,.94,.95,.05),(-.62,1.00,.99,.035),(-.35,.985,.975,.025),(.12,.95,.975,.027),(.51,1.005,.99,.04),(.76,1.025,.965,.035),(.93,1.014,.86,.022),(1,.97,.72,.02)],
[(-1.99,.92,.94),(-1.28,.81,1.59),(-.83,.79,1.65),(.26,.77,1.63),(.63,.77,1.53),(1.11,.9,1.02)],'lux'),
17: ('Atlas_110',3.03,4.91,2,1.98,.44,'81934d',.37,[
(-1,1.15,.89,.02),(-.94,1.18,.94,.035),(-.68,1.18,.95,.036),(-.2,1.175,.935,.035),(.26,1.179,.934,.035),(.55,1.181,.96,.047),(.86,1.175,.958,.043),(.98,1.147,.9,.033),(1,1.10,.82,.02)],
[(-2.18,.865,1.19),(-2.12,.79,1.93),(-1.89,.8,1.978),(.45,.79,1.977),(.70,.77,1.93),(1.14,.9,1.219)],'atlas'),
18: ('Ridge_4X',2.45,4.05,1.88,1.92,.45,'d39842',.395,[
(-1,1.09,.87,.02),(-.92,1.13,.92,.025),(-.65,1.13,.965,.03),(-.24,1.12,.92,.03),(.22,1.121,.91,.029),(.57,1.12,.96,.045),(.84,1.121,.946,.04),(.965,1.10,.878,.029),(1,1.055,.76,.018)],
[(-1.87,.86,1.15),(-1.83,.751,1.855),(-1.57,.745,1.92),(.20,.735,1.92),(.42,.742,1.87),(.82,.86,1.158)],'ridge'),
19: ('Granite_63',2.89,4.82,2.01,1.97,.445,'316867',.345,[
(-1,1.145,.9,.02),(-.94,1.172,.96,.025),(-.63,1.164,.976,.028),(-.19,1.163,.96,.03),(.25,1.17,.958,.036),(.61,1.175,.973,.04),(.87,1.177,.97,.035),(.98,1.16,.903,.02),(1,1.115,.81,.015)],
[(-2.23,.9,1.16),(-2.17,.837,1.916),(-1.94,.83,1.969),(.54,.807,1.967),(.74,.79,1.923),(1.026,.906,1.207)],'granite'),
20: ('Altitude',2.76,4.8,1.91,1.81,.414,'496ba5',.30,[
(-1,.92,.82,.025),(-.93,.99,.94,.035),(-.61,1.055,.985,.045),(-.18,1.06,.97,.03),(.25,1.059,.95,.03),(.58,1.069,.977,.033),(.85,1.025,.941,.034),(.96,.991,.866,.019),(1,.94,.72,.015)],
[(-2.18,.88,.99),(-1.79,.78,1.67),(-1.42,.75,1.775),(-.62,.75,1.81),(.29,.76,1.77),(.62,.746,1.68),(1.28,.9,1.09)],'altitude'),
21: ('Ronin_R',2.78,4.68,1.96,1.37,.37,'baa9c9',.185,[
(-1,.75,.81,.025),(-.94,.82,.95,.036),(-.66,.86,.99,.04),(-.30,.812,.981,.029),(.1,.79,.946,.026),(.53,.818,.957,.042),(.73,.806,.951,.04),(.96,.736,.84,.032),(1,.686,.72,.02)],
[(-1.70,.875,.845),(-.99,.815,1.09),(-.57,.751,1.305),(-.07,.72,1.37),(.42,.73,1.293),(.52,.75,1.23),(1.09,.87,.865)],'ronin'),
22: ('Sora_IV',2.55,4.54,1.85,1.31,.353,'853e3a',.17,[
(-1,.684,.74,.025),(-.92,.759,.891,.036),(-.65,.789,.972,.03),(-.28,.747,.945,.025),(.12,.728,.929,.022),(.54,.74,.98,.04),(.76,.742,.965,.032),(.959,.683,.862,.03),(1,.621,.72,.017)],
[(-1.86,.89,.768),(-1.23,.826,1.02),(-.68,.756,1.246),(-.29,.727,1.31),(.20,.725,1.266),(.35,.74,1.212),(.91,.89,.765)],'sora'),
23: ('Emerald_M',2.855,4.8,1.94,1.39,.366,'278068',.181,[
(-1,.766,.85,.026),(-.94,.834,.94,.029),(-.66,.855,.99,.04),(-.28,.815,.975,.03),(.16,.824,.945,.027),(.53,.856,.96,.052),(.77,.834,.945,.061),(.97,.783,.86,.034),(1,.743,.74,.028)],
[(-1.84,.90,.84),(-1.32,.823,1.047),(-.78,.749,1.32),(-.38,.73,1.39),(.31,.726,1.332),(.47,.74,1.265),(1.07,.874,.88)],'emerald'),
24: ('Havoc_RT',2.95,5.04,2.03,1.47,.383,'823446',.184,[
(-1,.801,.85,.012),(-.94,.863,.941,.025),(-.69,.864,.99,.027),(-.26,.827,.957,.029),(.13,.818,.94,.033),(.53,.882,.976,.046),(.77,.881,.977,.043),(.965,.837,.882,.03),(1,.806,.82,.018)],
[(-1.82,.91,.867),(-1.11,.846,1.142),(-.66,.76,1.4),(-.35,.74,1.47),(.26,.73,1.391),(.45,.744,1.31),(.942,.889,.904)],'havoc')
}
def c(p):
    x,y,z=p
    return x,-z,y

def srgb(n):
    n/=255
    return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4

def mat(name,color,metal=.0,rough=.45,coat=.0,emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    a=tuple(srgb(int(color[i:i+2],16)) for i in (0,2,4))+(1,)
    p.inputs['Base Color'].default_value=a
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Coat Weight'].default_value=coat
    if emit:
        p.inputs['Emission Color'].default_value=a
        p.inputs['Emission Strength'].default_value=emit
    m.diffuse_color=a
    return m

def palette(name,col):
    return {
      'p':mat('BodyPaint_'+name,col,.57,.255,.58),
      'k':mat('Trim_Anthracite','121820',.18,.42,.03),
      'i':mat('Vent_Interior','070b12',.13,.58),
      'j':mat('Intake_Mesh','252e38',.52,.39),
      'h':mat('Alloy_Brushed','95a3b3',.79,.25,.25),
      'g':mat('Glass_Smoked','253946',.42,.16,.52),
      'q':mat('Glass_Windscreen','3a5165',.47,.15,.69),
      'm':mat('Mirror_Silver','b5cde4',.87,.09,.41),
      'l':mat('Headlamp_LED_White','daeefe',.12,.21,.5,1.65),
      'r':mat('Taillamp_LED_Red','e62329',.2,.27,.4,1.23),
      'a':mat('Marker_Amber','f88b2a',.17,.34,.31,.62),
      't':mat('Rubber_Tread','1c2026',.06,.61),
      's':mat('Roof_Satin','292e39',.24,.36,.2),
    }

M={}
def mesh(name,vs,fs,key,smooth=False):
    d=bpy.data.meshes.new(name)
    d.from_pydata([c(v) for v in vs],[],fs)
    d.update()
    bm=bmesh.new();bm.from_mesh(d)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(d);bm.free()
    d.update()
    o=bpy.data.objects.new(name,d)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(M[key])
    for f in d.polygons:
        f.use_smooth=smooth
    return o

def bevel(o,width=.04,seg=2):
    b=o.modifiers.new('Tooling fillet','BEVEL')
    b.width=width;b.segments=seg;b.affect='EDGES'
    b=o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    b.keep_sharp=True
    return o

def box(name,p,dim,key,fillet=.025):
    x,y,z=p;a,b,d=(q/2 for q in dim)
    vs=[(x+u*a,y+v*b,z+w*d) for u,v,w in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    o=mesh(name,vs,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],key)
    return bevel(o,fillet,2) if fillet else o

def extr(name,vs,delta,key,edge=.0):
    n=len(vs)
    fs=[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=mesh(name,list(vs)+[tuple(a+b for a,b in zip(v,delta)) for v in vs],fs,key)
    return bevel(o,edge,2) if edge else o

def ring_profile(name,p,axis,profile,key,segments=32):
    def sample(ax,r,a):
        u,v = r*cos(a),r*sin(a)
        vals = (ax,u,v) if axis=='x' else (u,v,ax)
        return tuple(q+w for q,w in zip(p,vals))
    vs=[sample(ax,r,tau*i/segments) for ax,r in profile for i in range(segments)]
    fs=[(j*segments+i,j*segments+(i+1)%segments,((j+1)%len(profile))*segments+(i+1)%segments,((j+1)%len(profile))*segments+i) for j in range(len(profile)) for i in range(segments)]
    return mesh(name,vs,fs,key,True)

def cylinder(name,p,axis,rad,depth,key,n=20):
    return ring_profile(name,p,axis,[(-depth/2,.002),(-depth/2,rad*.94),(-depth*.36,rad),(depth*.36,rad),(depth/2,rad*.94),(depth/2,.002)],key,n)

def cord(name,pts,rad,key):
    results=[]
    for sz in range(len(pts)-1):
        a=Vector(c(pts[sz])); b=Vector(c(pts[sz+1]))
        if (a-b).length<1e-5: continue
        u=b-a;v=u.cross(Vector((.423,.819,.101))).normalized()*rad;w=u.normalized().cross(v)
        verts=[]
        for p in (a,b):
            for i in range(6):
                j=p+v*cos(i*tau/6)+w*sin(i*tau/6)
                verts.append((j.x,j.z,-j.y))
        results.append(mesh(name,verts,[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)]+[(5,4,3,2,1,0),(6,7,8,9,10,11)],key))
    return results

def smooth(t): return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t

def interpolate(pts,z):
    for i in range(1,len(pts)):
        if z<=pts[i][0]:
            t=max(0,(z-pts[i-1][0])/(pts[i][0]-pts[i-1][0]))
            a,b=pts[i-1],pts[i]
            return tuple(lerp(x,y,t) for x,y in zip(a[1:],b[1:]))
    return pts[-1][1:]

def loft(name,rs,key,smooth_normals=True):
    n=len(rs[0]); vs=[v for row in rs for v in row]
    fs=[tuple(range(n))[::-1],tuple(range((len(rs)-1)*n,len(rs)*n))]
    fs += [(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(rs)-1) for j in range(n)]
    return mesh(name,vs,fs,key,smooth_normals)

def clear():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for d in list(bpy.data.meshes):
        if not d.users: bpy.data.meshes.remove(d)
    for d in list(bpy.data.materials):
        if not d.users: bpy.data.materials.remove(d)

def car(idx):
    global M
    name,wb,L,W,H,R,C,sill,profile,cab,style=DATA[idx]
    clear(); M=palette(name,C)
    w=W*.5;l=L*.5
    rooftruck=style in ('atlas','ridge','granite')
    utility=rooftruck or style=='altitude'
    wi=R+.079 if utility else R+.073
    # Dense section mesh with blind inboard wheel wells, no Boolean artefacts.
    edge=set(l*row[0] for row in profile)
    for axle in (-wb/2,wb/2):
        for j in range(27):
            edge.add(axle+wi*cos(pi*j/26))
    edge.update(-l+L*i/74 for i in range(75))
    zs=sorted(z for z in edge if abs(z)<=l+.000001)
    def side(z):
        sh,wr,cv=interpolate(profile,z/l)
        lb=sill
        for center in (-wb/2,wb/2):
            if abs(z-center)<wi:
                lb=max(lb,R+sqrt(max(0,wi*wi-(z-center)**2)))
        return sh,w*wr,cv,min(lb,sh-.024)
    def point(z,frac,s=1,off=0):
        sh,x,cv,lb=side(z)
        if frac>=0:
            return s*(x*(.973+.027*sin(pi*frac)) +off),lerp(lb,sh,frac),z
        return s*((x*.973-.065*(-frac))+off),sh+.03*(-frac),z
    rings=[]
    for z in zs:
        sh,x,cv,lb=side(z)
        # Wide shoulders lead into curved front / rear decks. Arch roofs extend inward.
        left=[(-x*.46,lb-.014,z),(-x*.815,lb-.014,z),(-x*.944,lb+.007,z),point(z,0,-1),point(z,.29,-1),point(z,.69,-1),point(z,.91,-1),point(z,1,-1)]
        deck=[(x*u,sh+cv*(1-u*u),z) for u in (-.78,-.53,-.27,0,.27,.53,.78)]
        right=[(-v[0],v[1],v[2]) for v in left[::-1]]
        rings.append(left+deck+right)
    loft('Sculpted quarter panels • rocker • front and rear decks',rings,'p')
    # The wheelhouse return trim follows the exact measured tyre gap.
    for z0 in (-wb/2,wb/2):
        for sign in (-1,1):
            vs=[];fs=[]
            for i in range(23):
                a=pi*(.05+.90*i/22);z=z0+wi*cos(a)
                p=point(z,0,sign,.006)
                sh,x,cv,lb=side(z)
                band=.060 if rooftruck else .029 if utility else .011
                vs.extend([p,(p[0]+sign*(.058 if rooftruck else .017 if utility else .006),lb+band,z),(p[0]+sign*(.034 if rooftruck else .004),lb+band*(2 if utility else 1.4),z)])
                if i:
                    q=3*i
                    fs.extend([(q-3,q,q+1,q-2),(q-2,q+1,q+2,q-1)])
            # thin but enclosed to stay visible on both isometric cameras
            o=mesh('Wheel opening flare / hem',vs,fs,'k' if utility else 'p',True)
            so=o.modifiers.new('Return flange','SOLIDIFY');so.thickness=.009
    # Dome contour, A/B/C pillars, windshield and side glass.
    # Side apertures use interpolation along the taper, then become independently inset glazing pieces.
    wh=lambda z:interpolate(cab,z)
    z_start=cab[0][0];z_end=cab[-1][0]
    cabin_rows=[]
    for i in range(20):
        z=lerp(z_start,z_end,i/19)
        u,top=wh(z)
        sx=w*u
        sh,wx,cv,lb=side(z)
        lower=min(top-.003,sh+.008)
        r=[(-sx*1.017,lower-.025,z),(-sx,lower,z),(-sx*.943,lerp(lower,top,.50),z),(-sx*.836,top-.044,z),(-sx*.66,top-.013,z),(-sx*.33,top-.002,z),(0,top,z),(sx*.33,top-.002,z),(sx*.66,top-.013,z),(sx*.836,top-.044,z),(sx*.943,lerp(lower,top,.5),z),(sx,lower,z),(sx*1.017,lower-.025,z)]
        cabin_rows.append(r)
    loft('Roof presswork and pillars',cabin_rows,'s' if style in ('atlas','ridge','ronin') else 'p')
    def pane(z,f,s):
        u,top=wh(z); sh,wx,cv,lb=side(z)
        lo=min(top-.003,sh+.008)
        y=lerp(lo,top,f)-.002
        # match inboard rake and sculpted roof edge
        rx=interpolate([(0,1),(.50,.943),(1,.828)],f)[0]
        return (s*(w*u*rx+.013),y,z)
    if rooftruck:
        splits=[(cab[0][0]+.17,-1.07),(-1.015,-.22),(-.16,cab[-1][0]-.13)]
        if style=='ridge': splits=[(-1.64,-.79),(-.72,.69)]
    elif style in ('sora','ronin','havoc'): splits=[(cab[0][0]+.31,-.55),(-.485,cab[-1][0]-.16)]
    else: splits=[(cab[0][0]+.19,-1.06),(-1.00,-.23),(-.165,cab[-1][0]-.13)]
    for s in (-1,1):
        for a,b in splits:
            if b-a<.07: continue
            vs=[]
            for j in range(11):
                z=lerp(a,b,j/10);u,top=wh(z);shoulder=side(z)[0]
                usable=max(0,top-shoulder)
                fl=min(.32,.043/max(.05,usable))
                fh=max(fl+.055,1-.089/max(.116,usable))
                t=smooth(min(1,j/2,(10-j)/2))
                vs.extend([pane(z,lerp(fl+.03,fl,t),s),pane(z,lerp(fh-.08,fh,t),s)])
            fs=[(j*2,j*2+1,j*2+3,j*2+2) for j in range(10)]
            o=mesh('Recessed side glazing',vs,fs,'g')
            b=o.modifiers.new('Glazing thickness','SOLIDIFY');b.thickness=.011
        lower=[pane(lerp(z_start+.18,z_end-.12,j/13),.1,s) for j in range(14)]
        cord('Beltline brightwork',lower,.010,'h' if style in ('lux','granite','emerald') else 'k')
    # Screen panels conform to the cross section of the actual cabin deck.
    for rear in (True,False):
        a,b=(z_start+.050,cab[1][0]+.025) if rear else (cab[-2][0]-.015,z_end-.065)
        if b-a<.035: continue
        vs=[]
        for j in range(14):
            z=lerp(a,b,j/13);u,top=wh(z);sx=w*u
            for k in range(9):
                d=-1+2*k/8
                v=d*(.811 if rooftruck else .777)
                drop=interpolate([(0,0),(.33,.002),(.66,.013),(.836,.044)],abs(v))[0]
                vs.append((v*sx,top-drop+.005,z))
        fs=[(j*9+k,j*9+k+1,(j+1)*9+k+1,(j+1)*9+k) for j in range(13) for k in range(8)]
        o=mesh('Tinted rear glass' if rear else 'Tinted panoramic windscreen',vs,fs,'q',True)
        so=o.modifiers.new('Glazing thickness','SOLIDIFY');so.thickness=.004
    # Cut seams, real contrasting handles and side mirror housings.
    for s in (-1,1):
        doorz=([-.67,.51] if style in ('ronin','sora','havoc','ridge') else [-1.22,-.2,.53])
        for z in doorz:
            if min(abs(z-k) for k in (-wb/2,wb/2))<wi+.03 and not utility: continue
            cord('Stamped panel break',[point(z+.035*j/6,.21+.73*j/6,s,.003) for j in range(7)],.0043,'k')
        for z in ([-.61] if style in ('ronin','sora','havoc','ridge') else [-.851,.02]):
            xx,yy,zz=point(z,.92,s,.021)
            box('Flush door release',(xx,yy+.002,zz),(.035,.023,.20),'h' if style in ('lux','granite','emerald') else 'k',.01)
        z=cab[-1][0]-.34
        p=pane(z,.16,s)
        box('Mirror arm',(s*(abs(p[0])+.109),p[1]+.018,z),(.24,.048,.076),'k',.018)
        x=s*(abs(p[0])+.195)
        box('Mirror housing',(x,p[1]+.048,z),(.218,.094,.182),'p',.037)
        box('Mirror glass',(x,p[1]+.05,z-.082),(.176,.064,.024),'m',.013)
        if utility or style in ('ronin','sora','emerald','havoc'):
            box('Chassis rocker molding',(s*w*(.91 if utility else .936),sill-.005,.0),(.112 if utility else .083,.085 if utility else .056,wb-2*wi-.15),'k',.024)
    # Front and rear bumpers float on physical bumper volumes, with inset apertures.
    sh,fw,_,_=side(l)
    rh,rw,_,_=side(-l)
    f_y=(.55 if rooftruck else .432 if style=='altitude' else .38) + (sill-.18)*.16
    r_y=f_y+.025
    F=l-.004;B=-l+.004
    def fascia(name,z,y,width,hh,key='k'):
        a=width/2
        return extr(name,[(-a*.91,y-hh*.54,z),(-a,y+hh*.23,z),(-a*.91,y+hh*.51,z),(a*.91,y+hh*.51,z),(a,y+hh*.23,z),(a*.91,y-hh*.54,z)],(0,0,-.041 if z>0 else .041),key,.013)
    fascia('Front splitter or skid lip',F+.015,f_y-.108,fw*1.99,.08,'h' if style in ('atlas','altitude') else 'k')
    fascia('Rear diffuser or tow bumper',B-.015,r_y-.101,rw*1.96,.104,'h' if style=='atlas' else 'k')
    if rooftruck:
        box('Impact beam',(0,.512,F+.049),(1.83,.219,.216),'k',.049)
        box('Rear crossmember',(0,.51,B-.045),(1.83,.204,.185),'k',.043)
        fascia('Bash plate',F+.163,.446,.93,.116,'h')
        for sign in [-1,1]:
            box('Running board',(sign*w,.364,0),(.157,.085,wb-1.13),'k',.025)
            box('Board edge',(sign*(w+.071),.371,0),(.019,.022,wb-1.19),'h',.006)
            box('Bumper end cap',(sign*.702,.54,F+.116),(.382,.211,.14),'j',.038)
            x=sign*.702
            for rad,d,key in [(.081,.186,'i'),(.063,.20,'h'),(.051,.216,'q'),(.035,.227,'l')]:
                cylinder('Fog light assembly',(x,.537,F+d),'z',rad,.024,key,16)
            box('Indicator',(sign*.722,.746,F+.026),(.161,.059,.055),'a',.014)
            for z in (.71,1.59):
                box('Hood catch',(sign*.894,1.081,z),(.069,.122,.073),'k',.012)
            for z in (-.59,.54):
                for y in (.68,1.012):
                    box('Exposed hinge',(sign*.922,y,z),(.08,.051,.105),'j',.009)
            for j in range(4):
                box('Skid slot',(sign*(.057+.098*j),.449,F+.169),(.052,.064,.013),'i',.006)
    # Grille design family, each with designed apertures, distinct vents and lamp signatures.
    GH={'lux':(.73,.35,.69),'atlas':(.85,.215,.86),'ridge':(.85,.33,.86),'granite':(.90,.228,.80),'altitude':(.81,.213,.82),'ronin':(.51,.345,.98),'sora':(.492,.225,.94),'emerald':(.66,.264,.80),'havoc':(.689,.215,1.11)}
    gy,gh,gw=GH[style]
    if style=='emerald':
        for side_ in (-1,1):
            x=side_*.252
            for width,height,z,k in ((.47,.283,F+.014,'h'),(.425,.237,F+.023,'i')):
                extr('Twin upright motorsport intake',[(x-width*.5,gy-height*.45,z),(x-width*.48,gy+height*.46,z),(x+width*.45,gy+height*.5,z),(x+width*.5,gy-height*.42,z)],(0,0,-.022),k,.015)
            for ii in range(7):
                box('Vertical intake slat',(x+(ii-3)*.053,gy,F+.029),(.015,.178,.016),'j',.003)
    else:
        fascia('Grille bright perimeter',F+.018,gy,gw+.046,gh+.044,'h' if style in ('lux','granite','altitude') else 'k')
        fascia('Main recessed intake',F+.034,gy,gw,gh,'i')
        if style in ('lux','ridge'):
            count=21 if style=='lux' else 7
            spacing=gw/(count+2)
            for j in range(count):
                box('Upright intake blade',((j-(count-1)*.5)*spacing,gy,F+.044),(spacing*.28 if style=='lux' else .022,gh*.81,.015),'h' if style=='lux' else 'j',.003)
        else:
            count={'atlas':3,'granite':5,'altitude':8,'ronin':5,'sora':4,'havoc':2}[style]
            for j in range(count):
                box('Horizontal intake blade',(0,gy+(j-(count-1)*.5)*gh/(count+2),F+.041),(gw*.85,.016,.018),'h' if style in ('atlas','granite') else 'j',.004)
    if style in ('lux','altitude','atlas','granite','emerald'):
        fascia('Lower air or skid plate opening',F+.021,f_y,.75 if utility else .73,.12,'i')
    def light_poly(name,coords,z,key,s):
        return extr(name,[(x*s,y,z if not isinstance(z,tuple) else z[0]+z[1]*x) for x,y in coords],(0,0,-.024 if (z if isinstance(z,float) else z[0])>0 else .024),key,.008)
    for s in (-1,1):
        xo=fw*(.94 if not rooftruck else .97)
        mid=max(.52,xo-.14)
        hi=sh-.12
        if style in ('atlas','ridge','granite','sora','havoc'):
            if style=='atlas':
                box('Square headlamp housing',(s*mid,hi-.035,F+.015),(.303,.265,.073),'k',.038)
                box('Headlight assembly',(s*mid,hi-.032,F+.054),(.243,.201,.019),'l',.025)
                for k in (-1,1): box('Dark headlight divider',(s*mid,hi-.035+k*.032,F+.066),(.245,.012,.016),'j',.003)
            else:
                rr=.115 if style in ('ridge','granite') else .070
                centers=[mid] if style in ('ridge','granite') else [xo-.052,xo-.229]
                for x in centers:
                    cylinder('Projector surround',(s*x,hi-.017,F+.029),'z',rr*1.16,.063,'h' if style=='granite' else 'k')
                    ring_profile('Circular LED daytime running light',(s*x,hi-.017,F+.067),'z',[(-.022,rr*.94),(-.012,rr),(.0,rr),(.006,rr*.9),(.003,rr*.81),(-.019,rr*.81)],'l',26)
                    if rooftruck:
                        cylinder('Projector bezel',(s*x,hi-.017,F+.065),'z',.054,.015,'h')
                        cylinder('Beam core',(s*x,hi-.017,F+.078),'z',.041,.013,'l')
                    cylinder('Projector lens',(s*x,hi-.017,F+.047),'z',rr*.72,.029,'q',20)
        else:
            inn=xo-(.370 if style=='lux' else .378 if style=='altitude' else .304)
            coords=[(inn,hi-.018),(inn+.025,hi+.053),(xo-.05,hi+.066),(xo,hi+.030),(xo-.052,hi-.049)]
            light_poly('Swept smoked headlamp carrier',coords,(F+.086,-.057),'k',s)
            inp=[(inn+.031,hi+.012),(inn+.050,hi+.035),(xo-.063,hi+.049),(xo-.04,hi+.031),(xo-.066,hi+.012)]
            light_poly('Leading bright headlight signature',inp,(F+.095,-.057),'l',s)
            if style in ('ronin','emerald'):
                light_poly('Tracking daytime lamp tick',[(xo-.21,hi+.007),(xo-.122,hi+.012),(xo-.088,hi-.031),(xo-.128,hi-.029)],(F+.099,-.057),'l',s)
        if style not in ('atlas','granite','ridge'):
            x=fw*.69
            box('Brake cooling duct',(s*x,f_y+.03,F+.017),(.243,.142,.053),'i',.031)
            if style in ('ronin','emerald','havoc'): box('Air curtain strake',(s*x,f_y+.03,F+.048),(.018,.111,.023),'h' if style=='emerald' else 'j',.003)
        tailx=rw*.84
        ty=rh-.075
        if style in ('ridge','atlas','granite'):
            box('Vertical rear lamp backing',(s*tailx,ty-.07,B-.022),(.164,.241,.055),'k',.025)
            for j in range(3):
                box('Stacked tail light segment',(s*tailx,ty-.07+(j-1)*.065,B-.055),(.099,.045,.028),'r' if j!=1 or style=='granite' else 'a',.011)
        elif style in ('ronin','sora'):
            for j in (0,1):
                x=s*(tailx-.171*j)
                cylinder('Tail light graphite collar',(x,ty,B-.03),'z',.081,.069,'k',22)
                ring_profile('Round rear optical element',(x,ty,B-.065),'z',[(-.012,.066),(.013,.066),(.013,.051),(-.012,.051)],'r',24)
        else:
            ow=.30 if style=='lux' else .344
            light_poly('Tail lamp carrier',[(tailx-ow,ty-.053),(tailx-ow,ty+.024),(tailx+.092,ty+.028),(tailx+.10,ty-.032)],B-.015,'k',s)
            light_poly('LED tail blade',[(tailx-ow+.023,ty-.025),(tailx-ow+.023,ty+.006),(tailx+.07,ty+.013),(tailx+.073,ty-.012)],B-.041,'r',s)
            if style=='emerald': box('Rear lower blade',(s*(tailx-.091),ty-.063,B-.033),(.29,.026,.02),'r',.008)
        if style not in ('atlas','ridge'):
            exs=2 if style in ('emerald','havoc','granite') else 1
            for j in range(exs):
                cylinder('Exhaust tip',(s*(rw*.67+j*.106),r_y-.118,B-.036),'z',.042,.085,'h',16)
                cylinder('Inlaid exhaust inside',(s*(rw*.67+j*.106),r_y-.118,B-.083),'z',.033,.015,'i',14)
    box('Rear inset registration plate',(0,rh-.205,B-.027),(.288,.096,.025),'k',.014)
    box('Plate lip',(0,rh-.164,B-.043),(.24,.014,.014),'j',.004)
    if style=='havoc':
        box('Wide blackout rear lamp fascia',(0,rh-.112,B-.011),(rw*1.63,.125,.038),'k',.024)
        for s in (-1,1):
            box('Full width tail ribbon',(s*rw*.46,rh-.103,B-.044),(rw*.80,.025,.015),'r',.007)
        for s in (-1,1):
            box('Twin hood power heat extractors',(s*.231,.927,1.67),(.171,.055,.421),'k',.025)
            for j in range(5):
                box('Hood louver',(s*.231,.957,1.522+j*.072),(.128,.012,.023),'j',.002)
    if style in ('ronin','sora','emerald','havoc'):
        # Variant-specific span and mounting height. Keeps maximum height within original envelope.
        span,wing_y,wing_z,wing_depth={'ronin':(1.55,1.03,-1.887,.279),'sora':(1.35,1.10,-1.93,.263),'emerald':(1.31,.913,-2.167,.128),'havoc':(1.51,.927,-2.29,.129)}[style]
        for s in (-1,1):
            if style in ('ronin','sora'):
                box('Aero pedestal',(s*span*.295,(wing_y+rh)*.5,wing_z+.03),(.077,wing_y-rh+.052,.13),'k',.013)
                box('Rear wing endplate',(s*span*.50,wing_y+.022,wing_z),(.034,.125,wing_depth+.021),'k',.01)
        box('Aerofoil rear deck',(0,wing_y,wing_z),(span,.057,wing_depth),'p' if style=='sora' else 'k',.025)
    if rooftruck:
        for s in (-1,1):
            if style!='granite':
                for z in (-1.45,-.48):
                    box('Roof rail foot',(s*.58,H-.023,z),(.086,.054,.106),'k',.01)
                box('Integrated roof rail',(s*.58,H+.002,-.94),(.068,.035,1.42),'k',.012)
            if style=='atlas':
                box('Recovery loop',(s*.49,f_y-.098,F+.043),(.135,.068,.08),'a',.016)
        for sign in [-1,1]:
            box('Rear reflector',(sign*.68,.527,B-.146),(.192,.045,.018),'r',.006)
            box('Rear mud flap',(sign*w*.85,.314,-wb/2-.535),(.267,.264,.035),'t',.014)
        box('Upper brake lamp',(0,H-.067,cab[1][0]-.035),(.44,.041,.05),'r',.008)
        if style in ('ridge','granite'):
            rad=.365 if style=='ridge' else .338
            p=(0,rh+.025,B-.095)
            ring_profile('Cargo door spare wheel cover',p,'z',[(-.135,rad*.88),(-.132,rad*.96),(-.096,rad),(+.081,rad),(.12,rad*.94),(.13,rad*.86),(.10,rad*.72),(-.096,rad*.73)],'t' if style=='ridge' else 'k',36)
            if style=='ridge':
                for j in range(38):
                    a=tau*j/38
                    for i in [-1,1]:
                        def tread(t,r,z):
                            return (r*cos(t),p[1]+r*sin(t),p[2]+z*i)
                        extr('Chevron tread',[tread(a+dt,r,.005) for dt,r in [(0,rad-.006),(.099,rad-.006),(.099,rad+.017),(0,rad+.017)]],(-.016*sin(a)*i,.016*cos(a)*i,.097*i),'t')
                cylinder('Spare wheel well',(0,p[1],p[2]-.173),'z',.236,.024,'i',36)
                ring_profile('Spare bead',(0,p[1],p[2]-.193),'z',[(0,.243),(-.012,.229),(-.012,.216),(.021,.22)],'h')
                for j in range(6):
                    a=tau*j/6
                    extr('Spare spoke',[(r*cos(a+d),p[1]+r*sin(a+d),p[2]-.199) for r,d in [(.063,-.28),(.22,-.12),(.22,.144),(.063,.29)]],(0,0,.023),'j')
                    cylinder('Lug bolt',(.05*cos(a),p[1]+.05*sin(a),p[2]-.217),'z',.011,.013,'h',6)
                cylinder('Locking hub',(0,p[1],p[2]-.2),'z',.072,.026,'k')
            cylinder('Spare wheel hub shield',(0,p[1],p[2]-.128),'z',rad*.75,.06,'p',36)
            cylinder('Spare hub central cap',(0,p[1],p[2]-.171),'z',.094,.028,'h',20)
        if style=='atlas':
            box('Raised snorkel riser',(w*.77,1.40,1.0),(.10,.48,.115),'k',.014)
            box('Raised snorkel intake',(w*.77,1.649,1.0),(.137,.071,.146),'j',.021)
    if style=='altitude':
        box('Rear roof spoiler',(0,1.658,-1.96),(1.48,.057,.264),'k',.023)
        box('High mount brake light',(0,1.659,-2.089),(.68,.023,.026),'r',.005)
    if style=='lux':
        box('Hood brightwork center strip',(0,1.05,1.93),(.025,.014,1.43),'h',.005)
        box('Upright subtle hood ornament',(0,.999,F-.035),(.033,.096,.044),'h',.012)
    if style in ('ronin','emerald'):
        for s in (-1,1):
            xx,yy,zz=point(-.98,.66,s,.009)
            vp=[(xx,yy-.074,zz-.116),(xx+s*.010,yy+.066,zz-.158),(xx,yy+.042,zz+.121),(xx-s*.019,yy-.035,zz+.092)]
            extr('Functional side intake accent',vp,(-s*.019,0,0),'k',.008)
    return name

def wheel(style):
    global M
    clear()
    M=palette(style,'686d78')
    M['rim']=mat('WheelRim_Utility_Alloy' if style=='utility' else 'WheelRim_Luxury_Turbine','9da7b2' if style=='utility' else 'bbb4a9',.83,.24,.24)
    M['w']=mat('WheelRim_Inset_Titanium','505b66',.79,.35)
    M['rotor']=mat('Wheel_Brake_Disc','77828a',.84,.39)
    r=.37; d=.145
    ring_profile('LT sidewall, radius 0.37 / section width 0.29',(0,0,0),'x',[
        (-d*.8,.241),(-d*.975,.269),(-d,.298),(-d*.91,.332),(-d*.76,.354),(-d*.53,.362),(.0,.363),
        (d*.53,.362),(d*.76,.354),(d*.91,.332),(d,.298),(d*.975,.269),(d*.8,.241)
    ],'t',40)
    ring_profile('Cast rim well',(0,0,0),'x',[(-.123,.201),(-.12,.233),(.108,.233),(.127,.242),(.135,.239),(.135,.22),(.112,.209),(-.12,.194)],'rim',42)
    ring_profile('Inside bead seat',(0,0,0),'x',[(-.126,.212),(-.114,.239),(-.094,.241),(-.089,.225)],'w',40)
    cylinder('Vented brake rotor',(0,0,0),'x',.201,.038,'rotor',34)
    cylinder('Alloy hub',(0.095,0,0),'x',.079,.062,'rim',24)
    cylinder('Center cap',(0.127,0,0),'x',.054,.017,'w',24)
    for j in range(5):
        a=tau*j/5
        cylinder('Recessed lug',(.131,.059*cos(a),.059*sin(a)),'x',.0085,.012,'h',10)
    count=7 if style=='utility' else 19
    for j in range(count):
        a=tau*j/count
        coords=[(.064,a-.24),(.205,a-(.126 if count==7 else .045)),(.224,a-.046),(.221,a+(.162 if count==7 else .085)),(.164,a+(.118 if count==7 else .125)),(.075,a+.135)]
        vs=[(.104 if k in (0,5) else .123,rad*cos(a),rad*sin(a)) for k,(rad,a) in enumerate(coords)]
        extr('Forged alloy spoke' if count==7 else 'Directional turbine blade',vs,(-.034,0,0),'rim',.005)
    for j in range(36):
        a=tau*j/36
        for q in range(3):
            p=lerp(-.102,.102,q/2); shift=.047 if q==1 else -.025
            delta=.069 if style=='utility' else .046
            inner=.351 if q!=1 else .354
            outer=.366 if q!=1 else .37
            # curved chamfer illusion from alternating wide interlocking blocks
            coords=[(p-.05,a-delta*.69+shift),(p+.049,a-delta*.98+shift),(p+.048,a+delta*.54+shift),(p-.041,a+delta*.92+shift)]
            vs=[(x,rr*cos(b),rr*sin(b)) for rr in (inner,outer) for x,b in coords]
            mesh('Molded open-tread chevron' if style=='utility' else 'Low profile tread channel',vs,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'t')

def write_glb(name):
    # Merge evaluated mesh pieces by material, preserving high quality normals but reducing web draw overhead.
    dest=bpy.context.collection
    deps=bpy.context.evaluated_depsgraph_get()
    original=list(dest.objects)
    groups={}
    for ob in original:
        if ob.type!='MESH':continue
        eval_ob=ob.evaluated_get(deps)
        mesh_data=bpy.data.meshes.new_from_object(eval_ob,preserve_all_data_layers=True,depsgraph=deps)
        mesh_data.transform(ob.matrix_world)
        new=bpy.data.objects.new(ob.name,mesh_data)
        dest.objects.link(new)
        groups.setdefault(new.data.materials[0].name,[]).append(new)
    for ob in original: bpy.data.objects.remove(ob,do_unlink=True)
    for matname,objs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:o.select_set(True)
        bpy.context.view_layer.objects.active=objs[0]
        if len(objs)>1:bpy.ops.object.join()
        objs[0].name=name+'_'+matname
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB', export_texcoords=False, export_yup=True)
    bpy.context.scene.name=name

if __name__=='__main__':
    args = sys.argv[sys.argv.index('--')+2:] if '--' in sys.argv else []
    ids = [int(x) for x in args] if args else sorted(DATA)
    for idx in ids:
        name=car(idx)
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(f'vx_car_{idx}_source.blend')),compress=True)
        write_glb(f'vx_car_{idx}')
    if not args:
        for kind in ['utility','luxury']:
            wheel(kind)
            bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(f'vx_wheel_{kind}_source.blend')),compress=True)
            write_glb('vx_wheel_'+kind)
