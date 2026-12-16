import bpy, math, os, sys, json
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from bisect import bisect_right
from math import sin,cos,pi,sqrt
O=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/vx10-sport'
os.makedirs(O,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for collection in list(bpy.data.collections):
 if collection.name=='Collection': bpy.data.collections.remove(collection)
scene=bpy.context.scene
def group(name):
 c=bpy.data.collections.new(name); scene.collection.children.link(c); return c
BODY=group('Body | exterior and lamps')
WHEELS=group('Wheel assembly | independent pivots')
STUDIO=group('Studio | Blender preview only')
ACTIVE=BODY
def srgb(v):
 return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def color(hexv):
 return tuple(srgb(((hexv>>p)&255)/255) for p in [16,8,0])
def mat(n,h,m=.0,r=.5,coat=0,glow=0):
 a=bpy.data.materials.new(n);a.use_nodes=True
 c=color(h)
 a.diffuse_color=(*c,1)
 b=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',m),('Roughness',r),('Coat Weight',coat),('Coat Roughness',.22)]:
  b.inputs[k].default_value=v
 if glow:
  b.inputs['Emission Color'].default_value=(*c,1)
  b.inputs['Emission Strength'].default_value=glow
 return a
OR=mat('BodyPaint_Orange',0xf44b08,.105,.348,.047)
DOR=mat('OrangeShade_Folded_Lips',0xc84008,.105,.34,.09)
CA=mat('Carbon_Satin_Black',0x151b20,.24,.40,.18)
GR=mat('Graphite_Aero_Blades',0x2b3339,.52,.39,.15)
EC=mat('WheelWell_Deep_Black',0x090c0e,.01,.76)
GL=mat('Glass_Tinted_Smoke',0x111a20,.005,.32,.025)
HG=mat('Headlamp_Inner_Lens',0x151b20,.02,.38,.015)
LE=mat('Headlamp_LED_White',0xc0ccd6,.08,.27,.0,.32)
TL=mat('Taillamp_LED_Red',0xe92e39,.15,.24,.34,.75)
MK=mat('SideMarker_Amber',0xd9932e,.18,.29,.21,.28)
SEAM=mat('Shutline_Charcoal',0x171d24,.10,.65)
MET=mat('Brake_Exhaust_Gunmetal',0x343b40,.36,.49)
RU=mat('TireRubber',0x141619,.02,.75)
RR=mat('WheelRim_Matte_Graphite',0x111619,.20,.42,.03)
RC=mat('Caliper_Lava_Orange',0xbf3a11,.31,.34)
BOARD=mat('Plate_Graphite',0x293135,.29,.59)
for m,level in [(OR,.21),(DOR,.21),(GL,.10),(HG,.16)]:
 m.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=level
def V(p):
 x,y,z=p
 return (x,-z,y)
def mesh(n,vs,fs,m,smooth=False):
 g=bpy.data.meshes.new(n); g.from_pydata([V(v) for v in vs],[],fs);g.update()
 o=bpy.data.objects.new(n,g);ACTIVE.objects.link(o)
 if m:g.materials.append(m)
 if smooth:
  for q in g.polygons:q.use_smooth=True
 return o
def panel(n,rows,m,smooth=False,reverse=False):
 w=len(rows[0]); h=len(rows)
 f=[]
 for j in range(h-1):
  for i in range(w-1):
   a=j*w+i
   face=(a,a+w,a+w+1,a+1)
   f.append(face[::-1] if reverse else face)
 return mesh(n,[u for row in rows for u in row],f,m,smooth)
def box(n,c,sz,m,bevel=0):
 x,y,z=c; a,b,d=(v/2 for v in sz)
 vs=[(x+sx*a,y+sy*b,z+sz*d) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 o=mesh(n,vs,f,m)
 if bevel:
  b=o.modifiers.new('Edge radii','BEVEL');b.width=bevel;b.segments=2
  n=o.modifiers.new('Weighted panel normals','WEIGHTED_NORMAL');n.keep_sharp=True
 return o
def slab(n,points,delta,m):
 n0=len(points);a=list(points);d=list(delta)
 return mesh(n,a+[tuple(p[i]+d[i] for i in range(3)) for p in a],
  [tuple(range(n0)),tuple(range(2*n0-1,n0-1,-1))]+[(i,(i+1)%n0,(i+1)%n0+n0,i+n0) for i in range(n0)],m)
def curve(n,pts,r,m,res=3):
 c=bpy.data.curves.new(n,'CURVE');c.dimensions='3D';c.resolution_u=5;c.bevel_depth=r;c.bevel_resolution=res
 s=c.splines.new('POLY');s.points.add(len(pts)-1)
 for p,v in zip(s.points,pts):p.co=(*V(v),1)
 o=bpy.data.objects.new(n,c);ACTIVE.objects.link(o);c.materials.append(m)
 return o
def radial(n,axis,c,profile,m,N=36,cap=False):
 cx,cy,cz=c; vs=[]
 for d,R in profile:
  for j in range(N):
   a=j*2*pi/N
   if axis=='x':vs.append((cx+d,cy+R*cos(a),cz+R*sin(a)))
   elif axis=='z':vs.append((cx+R*cos(a),cy+R*sin(a),cz+d))
   else:vs.append((cx+R*cos(a),cy+d,cz+R*sin(a)))
 fs=[]
 for j in range(len(profile)-1):
  f=j*N
  for i in range(N):
   k=(i+1)%N
   face=(f+i,f+N+i,f+N+k,f+k)
   fs.append(face[::-1] if axis=='x' else face)
 if cap: fs += [tuple(reversed(range(N))),tuple(range((len(profile)-1)*N,len(profile)*N))]
 return mesh(n,vs,fs,m,True)
def patch(n,pts,m):return mesh(n,pts,[list(range(len(pts)))],m)
def orientation(loop):
 return sum(loop[i][0]*loop[(i+1)%len(loop)][1]-loop[(i+1)%len(loop)][0]*loop[i][1] for i in range(len(loop)))
def hole_winding(outer,hole):
 return hole[::-1] if orientation(outer)*orientation(hole)>0 else hole

def mirror(P,S):return [(x*S,y,z) for x,y,z in P]
def linear(xs,z):
 if z<=xs[0][0]:return xs[0][1:]
 if z>=xs[-1][0]:return xs[-1][1:]
 i=bisect_right([a[0] for a in xs],z)-1
 a,b=xs[i],xs[i+1];u=(z-a[0])/(b[0]-a[0])
 return tuple(x+(y-x)*u for x,y in zip(a[1:],b[1:]))

from mathutils.geometry import tessellate_polygon
from bisect import bisect_right
# Slot dimensions pinned to fleet.js. Each design has an authored axis, roof,
# shoulders, grille architecture, side sculpture, lighting and rear aero.
FLEET=[
 ('Vortex S1','concept',2.8,4.45,2.19,1.17,.60,.38,0xf63319),
 ('Phantom GT','pony',2.73,4.80,1.95,1.40,.86,.37,0x1b49a9),
 ('Apex RS','round',2.46,4.57,1.93,1.29,.68,.36,0xe9eef4),
 ('Titan X','coach',3.29,5.32,2.12,1.86,1.22,.44,0x2c3745),
 ('Spectre V8','blade',2.65,4.43,1.97,1.24,.64,.37,0xf2391f),
 ('Inferno R','teardrop',2.67,4.59,2.03,1.19,.56,.37,0xf96a09),
 ('Nemesis Z','arc',2.71,4.86,2.08,1.21,.74,.39,0x075fd7),
 ('Velocity One','fin',2.78,4.88,2.06,1.16,.51,.39,0xe6edf2),
 ('Solstice SV','wedge',2.70,4.87,2.08,1.16,.57,.37,0xef6310),
 ('Viridian ST','vent',2.62,4.56,1.99,1.19,.60,.36,0x80d81d),
 ('Argent BC','quad',2.81,4.71,2.05,1.22,.62,.38,0x9aaabd),
]
# body rows use [z/L, half width frac, center height ratio, sculpted shoulder ratio]
# across each longitudinal family. Explicitly defined, not varied by index noise.
BELTS={
 'concept':[(-1,.74,.52,.51),(-.77,.973,.63,.62),(-.62,.996,.73,.76),(-.37,.92,.68,.66),(-.09,.86,.62,.60),(.28,.89,.61,.62),(.60,1,.60,.69),(.81,.94,.49,.51),(1,.65,.38,.37)],
 'pony':[(-1,.88,.61,.60),(-.79,.971,.68,.64),(-.56,1,.708,.70),(-.31,.968,.66,.66),(.02,.944,.63,.63),(.34,.951,.65,.63),(.58,.992,.66,.65),(.82,.952,.63,.61),(1,.87,.60,.58)],
 'round':[(-1,.76,.62,.57),(-.80,.959,.69,.65),(-.59,1,.74,.72),(-.27,.93,.68,.65),(.04,.89,.58,.56),(.32,.897,.55,.58),(.58,.978,.55,.67),(.82,.919,.49,.61),(1,.72,.41,.42)],
 'coach':[(-1,.90,.72,.68),(-.83,.97,.74,.70),(-.62,1,.74,.72),(-.33,.975,.75,.72),(.01,.963,.73,.70),(.37,.976,.710,.70),(.62,.994,.675,.681),(.84,.966,.654,.658),(1,.92,.651,.641)],
 'blade':[(-1,.82,.57,.55),(-.81,.98,.64,.63),(-.59,1,.70,.76),(-.32,.91,.67,.62),(.05,.875,.61,.55),(.37,.904,.56,.57),(.61,.999,.55,.65),(.87,.93,.46,.52),(1,.68,.37,.36)],
 'teardrop':[(-1,.69,.56,.49),(-.83,.92,.63,.61),(-.55,.998,.73,.70),(-.25,1,.71,.65),(.03,.920,.62,.55),(.34,.887,.55,.53),(.58,.982,.53,.64),(.81,.928,.461,.55),(1,.71,.384,.38)],
 'arc':[(-1,.85,.60,.60),(-.83,.963,.67,.66),(-.59,.999,.71,.74),(-.30,.969,.69,.68),(.01,.906,.63,.62),(.33,.904,.59,.57),(.58,.979,.59,.67),(.82,.944,.576,.58),(1,.807,.552,.535)],
 'fin':[(-1,.73,.44,.45),(-.82,.93,.52,.53),(-.57,1,.66,.75),(-.24,.936,.65,.63),(.04,.883,.56,.52),(.32,.888,.53,.53),(.59,.996,.51,.64),(.81,.927,.470,.49),(1,.705,.369,.36)],
 'wedge':[(-1,.87,.55,.51),(-.82,.97,.65,.64),(-.58,1,.72,.765),(-.29,.96,.67,.66),(.05,.939,.59,.57),(.31,.965,.55,.57),(.60,.997,.53,.65),(.84,.94,.44,.49),(1,.76,.355,.345)],
 'vent':[(-1,.83,.53,.53),(-.84,.966,.59,.59),(-.58,1,.71,.74),(-.31,.935,.67,.66),(.03,.89,.615,.59),(.35,.943,.58,.55),(.59,.99,.55,.66),(.83,.955,.49,.54),(1,.73,.42,.425)],
 'quad':[(-1,.84,.63,.59),(-.82,.962,.68,.66),(-.57,1,.75,.755),(-.28,.949,.68,.64),(.03,.882,.61,.58),(.31,.888,.56,.56),(.59,.997,.55,.665),(.82,.92,.52,.56),(1,.76,.43,.426)],
}
# front glass/canopy foot, roof leading line, roof/rear break and rear glass foot.
# Each field is normalized along Z/L, with width fractions and top contours.
CAB={
 'concept':(.388,.07,-.30,-.66,.78,.59,.60,.63),
 'pony':(.20,-.015,-.37,-.73,.86,.68,.72,.81),
 'round':(.387,.205,-.270,-.815,.86,.70,.684,.80),
 'coach':(.442,.215,-.71,-.952,.895,.816,.839,.901),
 'blade':(.46,.12,-.31,-.70,.77,.565,.578,.57),
 'teardrop':(.51,.174,-.406,-.76,.75,.51,.526,.56),
 'arc':(.458,.134,-.33,-.69,.78,.55,.558,.64),
 'fin':(.48,.17,-.47,-.71,.71,.493,.464,.49),
 'wedge':(.491,.122,-.41,-.72,.80,.52,.60,.625),
 'vent':(.453,.094,-.29,-.70,.79,.57,.587,.63),
 'quad':(.463,.142,-.36,-.76,.765,.53,.537,.57),
}
def hexmix(a,b,t):
 return sum(round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift for shift in [0,8,16])
def area2(loop):
 return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(loop,loop[1:]+loop[:1]))
def tess_high(n,outer,holes,xyz,m):
 out=[]
 for loop in holes:
  out.append(loop if area2(loop)*area2(outer)<0 else loop[::-1])
 allp=[p for l in [outer,*out] for p in l]
 chart=[[Vector((x,y,0)) for x,y in l] for l in [outer,*out]]
 fs=tessellate_polygon(chart)
 return mesh(n,[xyz(x,y) for x,y in allp],fs,m)
def lerp(a,b,t):return a+(b-a)*t
def ease(a,b,x):
 t=max(0,min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
def span(a,b,n):return [lerp(a,b,j/(n-1)) for j in range(n)]
def flatcurve(n,pts,r,m):
 return curve(n,pts,r,m,1)
def yfoil(n,upper,depth,m):return slab(n,upper,(0,-depth,0),m)
def body_model(slot):
 global ACTIVE
 name,k,wb,length,wide,H,hood,r,painthex=FLEET[slot];L=length*.5;W=wide*.5
 fAx=wb*.5+(.09 if slot==0 else 0);bAx=-wb*.5+(.09 if slot==0 else 0)
 ACTIVE=group(f'{slot:02d} | {name} | editable body');body=ACTIVE
 base=mat('BodyPaint_%02d'%slot,painthex,.28,.32,.30)
 hue=mat('PaintFold_%02d'%slot,hexmix(painthex,0x241d1b,.31),.24,.35,.19)
 hoodglass=mat('Glass_Window_%02d'%slot,0x182632,.12,.245,.12)
 bright=mat('Metal_Exterior_%02d'%slot,0xb9c3ca if k=='coach' else 0x626b74,.57,.36,.12)
 # hood and shoulder share the same front/rear arcs as the wheel geometry
 sill=.28 if k=='coach' else .127 if k in ['fin','teardrop'] else .157
 atelier=slot in (0,2,4,5,6,7,8,9,10)
 if atelier:
  rows=BELTS[k]
  rows[-1]=(1,.91 if slot in (8,9) else .875,*rows[-1][2:])
  rows[0]=(-1,.909,*rows[0][2:])
 refine=k in ['concept','pony','coach','wedge']
 def widthrow(z):
  rows=BELTS[k]
  x=z/L
  a,b,c=linear(rows,x)
  if (atelier or refine) and rows[0][0]<x<rows[-1][0]:
   j=bisect_right([q[0] for q in rows],x)-1
   l,r0=rows[j:j+2]; t=(x-l[0])/(r0[0]-l[0]); q=r0[0]-l[0]
   before=rows[max(j-1,0)]; after=rows[min(j+2,len(rows)-1)]
   def tang(u,v):
    return (2*u*v/(u+v)) if u*v>0 else 0
   def cp(i):
    w=(r0[i]-l[i])/q
    m0=tang((l[i]-before[i])/(l[0]-before[0]),w) if j else w
    m1=tang(w,(after[i]-r0[i])/(after[0]-r0[0])) if j+2<len(rows) else w
    return (2*t**3-3*t*t+1)*l[i]+(t**3-2*t*t+t)*q*m0+(-2*t**3+3*t*t)*r0[i]+(t**3-t*t)*q*m1
   a,b,c=[cp(i) for i in [1,2,3]]
  return W*a,H*b,H*c
 def opening(z):
  d=min(abs(z-fAx),abs(z-bAx));A=r+(.069 if k=='coach' else .046)
  if d>A:return sill
  return max(sill,r+sqrt(max(0,A*A-d*d)))
 def side(z,y,s,plus=0):
  w,cen,h=widthrow(z);edge=max(h,opening(z)+.018)
  t=max(0,min(1,(y-sill)/max(.1,edge-sill)))
  pinch=(.12 if k in ['teardrop','fin','blade','arc','quad'] else .02 if k=='coach' else .055)
  pinch*=max(0,1-abs(z+.07)/(wb*.51))
  x=w*(.925+.075*t)-W*pinch*sin(pi*t)**2
  if refine:
   belly=max(0,1-abs(z/wb)*1.37)
   if k=='coach':
    x+=W*(-.035*sin(pi*t)**2*belly+.013*sin(2*pi*t)-.016*(1-t)**4)
   elif k=='pony':
    shoulder=.041*math.exp(-((z-bAx)/(.39*wb))**2)
    x+=W*(shoulder*sin(pi*t)**2-.048*belly*sin(pi*t)**2)
   elif k=='concept':
    x+=W*(-.05*belly*sin(pi*t)**2+.011*sin(2*pi*t))
   elif k=='wedge':
    x+=W*(-.024*belly*sin(pi*t)**2-.015*(1-t)**2)
  # Tuck the lower rocker and roll the top of the door into the shoulder.
  x+=.024*sin(pi*t)-.022*sin(2*pi*t)
  return ((x+plus)*s,y,z)
 def cage(z):
  w,c,h=widthrow(z);h=max(h,opening(z)+.018)
  crown=h+(.015 if k=='coach' else .026)
  blend=.48 if k in ['wedge','blade','fin','vent'] else .54
  if refine:
   longitudinal=max(0,1-abs(z-fAx*.92)/(L*.72))
   ridge={'pony':.040,'coach':.027,'concept':.016,'wedge':.002}[k]*longitudinal
   if k=='pony':
    return [(0,c,z),(.19*w,c+.012+ridge*.40,z),(.39*w,c+ridge,z),(.50*w,lerp(c,crown,.15)+ridge*.57,z),(.66*w,lerp(c,crown,.39),z),(.81*w,lerp(c,crown,.71),z),(.94*w,crown,z),(w,h,z)]
   if k=='coach':
    return [(0,c,z),(.24*w,c+.004+ridge*.45,z),(.52*w,c+ridge,z),(.67*w,lerp(c,crown,.35)+ridge*.45,z),(.78*w,lerp(c,crown,.71),z),(.91*w,crown,z),(w,h,z)]
   if k=='concept':
    return [(0,c,z),(.24*w,c+.009+ridge,z),(.46*w,c+.017,z),(.62*w,lerp(c,crown,.39)-.024*longitudinal,z),(.82*w,lerp(c,crown,.81),z),(.94*w,crown,z),(w,h,z)]
   if k=='wedge':
    return [(0,c,z),(.31*w,c+.002,z),(.58*w,c,z),(.75*w,lerp(c,crown,.21),z),(.91*w,crown,z),(w,h,z)]
  return [(0,c,z),(.24*w,c+.004,z),(.53*w,c,z),(.78*w,lerp(c,crown,blend),z),(.91*w,crown,z),(w,h,z)]
 # Corner cutting gives the outer shoulder a continuous curved highlight
 # while leaving the belt edge and centre seam at their original stations.
 def section(z):
  points=cage(z)
  for _ in range(1):
   new=[points[0]]
   for p,q in zip(points,points[1:]):
    for a in (.21,.79):
     new.append((lerp(p[0],q[0],a),lerp(p[1],q[1],a),z))
   points=new+[points[-1]]
  # Inner tyre shoulder clearance, also at full front steering lock.
  dz=min(abs(z-fAx),abs(z-bAx))
  if dz<r:
   limit=r+sqrt(max(0,r*r-dz*dz))+.026
   points=[(x,y+max(0,limit-y)*ease(.49*W,.702*W,x),z) for x,y,z in points]
  return points
 def bonnet(x,z):
  return linear([(a,y) for a,y,z in section(z)],abs(x))[0]
 pts=set(span(-L,L,53)+[q[0]*L for q in BELTS[k]])
 archR=r+(.069 if k=='coach' else .046)
 for z0 in [bAx,fAx]:
  for q in span(.003,pi-.003,25):pts.add(z0+archR*cos(q))
 zs=sorted(pts)
 for s in [-1,1]:
  panel('Profiled_Fender_and_Deck_'+str(s),[mirror(section(z),s) for z in zs],base,k in ['round','arc','teardrop','quad'],s<0)
  rows=[]
  for z in zs:
   y0=opening(z)
   sh=section(z)[-1][1]
   rows.append([side(z,lerp(sh,y0,t),s) for t in [0,.047,.119,.209,.34,.5,.66,.8,.92,1]])
  panel('Sculpted_Side_And_Wheel_Cutouts_'+str(s),rows,base,k not in ['wedge','blade'],s>0)
  for ai,z0 in enumerate([bAx,fAx]):
   arch=[]
   m=19 if k=='coach' else 20
   for a in span(.12,pi-.12,m):
    z=z0+archR*cos(a);y=r+archR*sin(a);x,_,_=side(z,y,s)
    arch.append([(x+s*.002,y,z)]+[(x-s*d,min(y-.016,bonnet(x-s*d,z)-.022),z) for d in (.066,.143)])
   panel('Deep_Fender_Well_%s_%d'%(s,ai),arch,EC,True,s>0)
   if k=='coach':
    outlines=[side(z0+(archR+.015)*cos(a),r+(archR+.015)*sin(a),s,.009) for a in span(.025,pi-.025,19)]
    flatcurve('SUV_Fender_Cladding_'+str(s)+'_'+str(ai),outlines,.023,CA)
  xa=.94 if k=='coach' else .93
  skid=[(W*xa,sill+.006,bAx+.43),(W*(xa+.056),sill-.006,.18),(W*(xa+.041),sill-.004,fAx-.43),
        (W*.858,sill+.061,fAx-.43),(W*.801,sill+.075,.12),(W*.85,sill+.094,bAx+.42)]
  yfoil('Carved_Lower_Rocker_'+str(s),mirror(skid,s),.026,CA if k in ['coach','fin','vent','quad'] else hue)
 if atelier or k in ('pony','coach'):
  # Roll the leading and trailing edges back around the corners, keeping
  # displacement zero at both wheel openings.
  def roll(x,z):
   ax=(fAx if z>0 else -bAx)+archR
   u=max(0,(abs(z)-ax)/(L-ax))
   return z+(.155 if z<0 else -.19 if slot in (8,9) else -.235)*u**2*(abs(x)/W)**3
  for ob in body.objects:
   if ob.name.startswith(('Profiled_Fender','Sculpted_Side')):
    for v in ob.data.vertices:
     v.co.y=-roll(v.co.x,-v.co.y)
 # Glasshouse built from a unique canopy profile, not a generic sphere.
 nose,peak,bend,tail,wb0,wt0,wt1,wb1=CAB[k]
 front=[(s*W*wb0*f,bonnet(f*W*wb0,nose*L)+.006,nose*L-.036*f*f) for s,f in [(-1,1),(-1,.66),(-1,.32),(1,0),(1,.32),(1,.66),(1,1)]]
 top=[(s*W*wt0*f,H*(.994-.027*f*f),peak*L-.044*f*f) for s,f in [(-1,1),(-1,.66),(-1,.32),(1,0),(1,.32),(1,.66),(1,1)]]
 backU=[(s*W*wt1*f,H*((.94 if k=='pony' else .958 if k in ['fin','teardrop'] else .986)-.030*f*f),bend*L+.028*f*f) for s,f in [(-1,1),(-1,.66),(-1,.32),(1,0),(1,.32),(1,.66),(1,1)]]
 backD=[(s*W*wb1*f,bonnet(f*W*wb1,tail*L)+.012,tail*L+.041*f*f) for s,f in [(-1,1),(-1,.66),(-1,.32),(1,0),(1,.32),(1,.66),(1,1)]]
 def bowed(rowsA,rowsB,bulge=.028):
  return [[(lerp(a[0],b[0],t),lerp(a[1],b[1],t)+bulge*sin(pi*t)*(1-.62*abs(a[0])/W),lerp(a[2],b[2],t))
    for a,b in zip(rowsA,rowsB)] for t in span(0,1,8)]
 screen=bowed(front,top,.042 if k!='coach' else .021)
 panel('Raked_Flush_Windscreen',screen,hoodglass,True,True)
 # Fit the upholstery between the canopy rails on each wheelbase.
 leather=mat('Cabin_Alcantara',0x252933,.025,.73)
 stitch=mat('Cabin_Oxblood',0xc13222,.04,.55)
 shelf=[]
 for t in span(0,1,21):
  z=lerp(tail*L+.07,nose*L-.07,t)
  w=W*(lerp(wb1,wb0,t)-.04)
  shelf.append([(x,bonnet(x,z)+.018,z) for x in span(-w,w,13)])
 panel('Stitched dash and rear shelf',shelf,leather,True)
 seatZ=lerp(peak,bend,.47)*L
 for seatSide in (-1,1):
  sx=.31*W*seatSide
  rows=[]
  for h,w,depth in [(.58,.185,.11),(.70,.20,.067),(.78,.213,.022),(.815,.187,.018),(.84,.122,0),(.90,.113,-.023),(.92,.084,-.027)]:
   rows.append([(sx+w*u,h*H,seatZ+depth+.081*u*u) for u in span(-1,1,11)])
  panel('Bucket seat with shoulder wings',rows,leather,True)
  for j in (1,9):
   flatcurve('Contrast welt',[row[j] for row in rows],.006,stitch)
  for j in (3,7):
   flatcurve('Harness strap',[(x,y,z+.012) for x,y,z in [row[j] for row in rows[:5]]],.019,stitch)
  flatcurve('Headrest crest',[(sx+u,.881*H-.018*(u==0),seatZ) for u in (-.033,0,.033)],.006,bright)
 cx=.31*W; cy=.742*H; cz=lerp(peak,nose,.28)*L
 def grip(a):
  return (cx+.157*cos(a),cy+.139*sin(a),cz+.04*sin(a))
 flatcurve('Flat bottom wheel rim',[grip(a) for a in span(-.33*pi,1.33*pi,31)]+[grip(-.33*pi)],.017,leather)
 flatcurve('Wheel center marker',[grip(a) for a in (1.49,1.57,1.65)],.018,stitch)
 for a in (0,pi,1.5*pi):
  flatcurve('Steering spoke',[(cx,cy,cz),grip(a)],.014,GR)
 box('Airbag',(cx,cy,cz),(.115,.091,.07),leather,.024)
 flatcurve('Mirror mount',[(0,H*.99,peak*L),(0,H*.92,peak*L)],.011,GR)
 box('Auto dimming rear view mirror',(0,H*.92,peak*L),(.234,.063,.046),CA,.016)
 flatcurve('Lower windscreen seal',screen[0],.014,CA)
 flatcurve('Roof weatherstrip',top,.011,CA)
 for idx in (0,3):
  pts=[(x,y+.013,z+.006) for x,y,z in screen[1][idx:idx+4]]
  flatcurve('Aerodynamic wiper',pts,.011,GR)
  flatcurve('Blade arm',[screen[0][idx+2],pts[1]],.008,CA)
 if atelier:
  for s in [-1,1]:
   q=[]
   for x,z in [(0,.959),(.047,.98),(.044,.985),(.018,.982),(0,.972)]:
    x*=s
    q.append((x,bonnet(x,z*L)+.012,roll(x,z*L)))
   slab('V nose insignia',q,(0,-.008,0),bright)
   flatcurve('Emblem outline',q[:3],.004,EC)
 for f in range(1,7):
  row=bowed(backD,backU,.021)[f]
  if k not in ('fin','quad','blade','vent','wedge'):
   flatcurve('Heated rear windscreen',[(x,y+.003,z-.002) for x,y,z in row],.0017,GR)
 roofM=CA if k in ['fin','teardrop','blade'] else base
 panel('Distinct_Roof_Upper_Contour',bowed(backU,top,.024 if k in ['round','arc'] else .01),roofM,True)
 panel('Rear_Fastback_Engine_Cover',bowed(backD,backU,.021),hoodglass if k not in ['fin','quad','blade'] else CA,True)
 for s,idx in [(-1,0),(1,-1)]:
  p,q,t,u=[P[idx] for P in [front,top,backU,backD]]
  mid=(s*W*.796,lerp(p[1],u[1],.55)+.039,lerp(p[2],u[2],.47))
  ir=(
    [p,q,t,u,mid] if k in ['coach','pony','round','arc'] else
    [p,q,(t[0]*1.01,t[1]-.013,t[2]+.035),(u[0]*1.07,u[1]+.024,u[2]+.13),mid])
  vs=[(x+s*.004,y+.007,z) for x,y,z in ir]
  center=tuple(sum(v[j] for v in vs)/5 for j in range(3))
  panel('Convex quarter glass', [[(lerp(center[0],x,f)+s*.023*(1-f*f),lerp(center[1],y,f),lerp(center[2],z,f)) for x,y,z in vs+vs[:1]] for f in (.001,.36,.75,1)],hoodglass,True)
  flatcurve('Polished window sill',[(x+s*.008,y-.007,z) for x,y,z in [vs[0],vs[-1],vs[-2]]],.006,bright)
  flatcurve('Window_Perimeter_'+str(s),vs+[vs[0]],.010,CA)
  flatcurve('A_Pillar_'+str(s),[p,q],.024 if k=='coach' else .016,base)
  flatcurve('Rear_Buttress_'+str(s),[t,u],.054 if k=='coach' else .020 if k=='fin' else .030,base)
  joint=tuple(lerp(a,b,.58 if k=='coach' else .66) for a,b in zip(q,t))
  flatcurve('Quarter_Window_Black_Pillar_'+str(s),[joint,mid],.026 if k=='coach' else .012,CA)
  if k=='coach':
   joint2=tuple(lerp(a,b,.29) for a,b in zip(q,t))
   mid2=tuple(lerp(a,b,.42) for a,b in zip(p,mid))
   flatcurve('SUV_Front_Door_Pillar_'+str(s),[joint2,mid2],.024,CA)
   zq=lerp(u[2],t[2],.43);yh=H*.978
   flatcurve('Roof_Rail_'+str(s),[(s*W*.66,yh,t[2]-.16),(s*W*.65,yh+.020,zq),(s*W*.687,yh,q[2]-.19)],.020,bright)
  mz=p[2]-.11; my=p[1]+(.145 if k=='coach' else .104)
  mirrorpoly=[(.824*W,my-.016,mz+.076),(.965*W,my+.032,mz+.059),(1.074*W,my+.026,mz-.026),(1.067*W,my-.014,mz-.115),(.877*W,my-.028,mz-.079)]
  slab('Mirror_Sculpted_Housing_'+str(s),mirror(mirrorpoly,s),(0,-.046,0),base if k not in ['fin','blade'] else CA)
  if atelier:
   box('Mirror turn signal',(s*W*.942,my-.01,mz+.061),(.128,.013,.014),LE,.005)
  flatcurve('Mirror_Stem_'+str(s),[p,(W*.846*s,my-.028,mz),(.951*W*s,my,mz-.054)],.015,CA)
 # Side intakes use individually configured vector profiles on the side shell.
 side_arches={
  'concept':[(-.31,.24),(-.81,.25),(-.73,.62),(-.29,.55),(-.04,.41)],
  'blade':[(-.51,.22),(-.92,.28),(-.87,.64),(-.63,.72),(-.26,.48)],
  'teardrop':[(-.49,.25),(-.91,.30),(-.83,.65),(-.52,.69),(-.12,.49),(-.25,.39)],
  'arc':[(-.25,.30),(-.85,.32),(-.79,.66),(-.61,.78),(-.18,.64),(.02,.44)],
  'fin':[(-.75,.25),(-.99,.37),(-.76,.66),(-.39,.70),(-.24,.55),(-.43,.36)],
  'wedge':[(-.60,.24),(-.92,.30),(-.86,.66),(-.61,.68),(-.51,.58),(-.56,.37)],
  'vent':[(-.79,.36),(-.91,.44),(-.85,.68),(-.64,.66),(-.54,.54)],
  'quad':[(-.33,.23),(-.85,.29),(-.83,.56),(-.49,.62),(-.31,.47)],
 }
 for s in [-1,1]:
  zx0=fAx-.41;zx1=bAx+.46 if k not in ['coach','pony'] else bAx+.40
  door=[side(zx0,H*.56,s,.007),side(zx0-.08,sill+.072,s,.010),side(zx1+.08,sill+.084,s,.009),side(zx1,H*.55,s,.006)]
  if k=='coach':
   door=[side(zx0,H*.67,s,.007),side(zx0-.07,sill+.03,s,.009),side(zx1,sill+.03,s,.009),side(zx1+.034,H*.67,s,.007)]
  path=[]
  for a,b in zip(door,door[1:]):
   for t in span(0,1,10)[:-1]:
    path.append(side(lerp(a[2],b[2],t),lerp(a[1],b[1],t),s,.0055))
  flatcurve('Door edge gasket',path+[door[-1]],.004,SEAM)
  rail=[side(z,sill+.047+.054*((z+.18)/wb)**2,s,.017) for z in span(bAx+archR+.04,fAx-archR-.04,19)]
  panel('Carbon rocker lip',[[p,(p[0]+.032*s,p[1]-.023,p[2]),(p[0]+.025*s,sill-.016,p[2])] for p in rail],CA,True)
  flatcurve('Rocker polished inset',[(x+.033*s,y-.024,z) for x,y,z in rail],.005,bright)
  for center in [fAx,bAx]:
   ring=[]
   for a in span(.05,pi-.05,35):
    z=center+archR*cos(a)
    x,y,_=side(z,r+archR*sin(a),s,.003)
    ring.append([(x,y,z),(x+.008*s,y+.009*sin(a),z+.009*cos(a)),(x+.001*s,y+.017*sin(a),z+.017*cos(a))])
   panel('Rolled arch flange',ring,hue,True)
  # Wrap the side repeater around the actual wing contour.
  z=fAx+archR+.056
  if z<L-.08:
   flatcurve('Side repeater',[side(z+t,sill+.182-.19*t,s,.014) for t in span(0,.073,6)],.009,MK)
  if k=='coach':
   flatcurve('Rear_Door_Opening_'+str(s),[side(-.35,H*.70,s,.005),side(-.38,H*.64,s,.006),side(-.40,sill+.047,s,.007)],.006,SEAM)
  mid=side((p[2] if isinstance(p,tuple) else 0)*.55 if False else zx1+.37,H*(.632 if k=='coach' else .585),s,.010)
  box('Door_Hidden_Release_'+str(s),mid,(.015,.019,.117),CA,.003)
  if k in side_arches:
   pr=side_arches[k]
   # Keep all intake features on the panel between wheel openings.
   def Tj(q,y):
    z=max(bAx+.39,min(fAx-.42,q*wb*.48))
    return side(z,y*H,s,.020)
   vv=[Tj(z,y) for z,y in pr]
   c=(sum(v[0] for v in vv)/len(vv),sum(v[1] for v in vv)/len(vv),sum(v[2] for v in vv)/len(vv))
   frame=[(x+s*.017,lerp(c[1],y,1.07),lerp(c[2],z,1.08)) for x,y,z in vv]
   lip=[(x+s*.010,y,z) for x,y,z in vv]
   Nv=len(vv); mesh('Deep_Intake_Sculpted_Perimeter_'+str(s),frame+lip,[(j,(j+1)%Nv,(j+1)%Nv+Nv,j+Nv) for j in range(Nv)],hue)
   patch('Side_Intake_Opening_'+str(s),lip,EC)
   for y in span(min(p[1] for p in lip)+.054,max(p[1] for p in lip)-.054,6):
    cuts=[]
    for p,q in zip(lip,lip[1:]+lip[:1]):
     if min(p[1],q[1])<=y<max(p[1],q[1]):
      cuts.append(tuple(lerp(a,b,(y-p[1])/(q[1]-p[1])) for a,b in zip(p,q)))
    if len(cuts)==2:
     flatcurve('Side duct louvre',[(x+.012*s,y,z) for x,y,z in cuts],.007,GR)
   if k in ['blade','vent','quad']:
    for j in range(5):
     dz=(j-2)*.036
     a=(c[0]+s*.022,c[1]-.072,c[2]+dz)
     b=(c[0]+s*.023,c[1]+.067,c[2]+dz+.012)
     flatcurve('Intake_Duct_Grille_%s_%d'%(s,j),[a,b],.005,GR)
   if k=='arc':
    flatcurve('Hypercar_C_Arc_Two_Tone_'+str(s),[Tj(-.79,.32),Tj(-.94,.55),Tj(-.78,.70),Tj(-.38,.673),Tj(.03,.51)],.016,bright)
  if k in ['pony','vent','blade']:
   flatcurve('Deep_Shoulder_Door_Crease_'+str(s),[side(fAx-.22,H*.58,s,.003),side(fAx-.54,H*.55,s,.008),side(-.08,H*.51,s,.013),side(bAx+.31,H*.55,s,.008)],.006,hue)
 # Front fascia corners have their own silhouette and recessed intake architecture.
 sweep={'concept':.43,'pony':.25,'round':.40,'coach':.23,'blade':.46,'teardrop':.41,'arc':.28,'fin':.52,'wedge':.37,'vent':.33,'quad':.35}[k]
 def fp(x,y,d=0):
  u=x/(.963*W)
  edge=side(L,y,1)[0]
  return (edge*u,y,roll(edge*u,L)+d)
 top=[(W*f,bonnet(widthrow(L)[0]*f/.963,L)) for f in span(-.963,.963,17)]
 low=sill*.84;outer=top+[(W*f,low+(.014 if k=='coach' else .023)*f*f) for f in span(.963,-.963,17)]
 front_h=min(y for x,y in top)
 base_y=low+(front_h-low)*.26
 bh=front_h-low
 if k in ['pony','coach','arc']:
  if k=='arc':
   hole=[(.345*W*sin(a),lerp(base_y,front_h-.041,(cos(a)+1)/2)) for a in span(0,2*pi-.001,16)]
  else:
   edge=.49 if k=='pony' else .45
   floor=front_h-(front_h-base_y)*(.60 if k=='pony' else .71)
   hole=[(-(edge-.07)*W,floor),( (edge-.07)*W,floor),((edge+.005)*W,floor+.065),
      ((edge+.020)*W,front_h-.085),((edge-.051)*W,front_h-.045),(-(edge-.051)*W,front_h-.045),(-(edge+.020)*W,front_h-.085),(-(edge+.005)*W,floor+.065)]
 else:
  edge=.24 if k in ['vent','fin'] else .34
  hole=[(-edge*W,base_y-.028),(edge*W,base_y-.028),((edge+.079)*W,base_y+.088),(-(edge+.079)*W,base_y+.088)]
 sides=[]
 for s in [-1,1]:
  a=.545 if k in ['pony','coach','arc'] else .422
  Bz=.876 if k not in ['round','coach'] else .827
  L0=base_y-.013; L1=base_y+.124 if k!='coach' else front_h-.19
  if k in ['wedge','fin','blade']:
   loop=[(s*W*a,L0),(s*W*Bz,L0+.006),(s*W*(Bz+.018),L1),(s*W*(a+.075),L1+.012)]
  elif k in ['teardrop','round','quad']:
   loop=[(s*W*a,L0+.039),(s*W*(a+.106),L0),(s*W*(Bz-.044),L0),(s*W*Bz,L1-.022),(s*W*(Bz-.079),L1+.018),(s*W*(a+.071),L1+.016)]
  else:
   loop=[(s*W*a,L0+.017),(s*W*(Bz-.03),L0),(s*W*Bz,L1-.007),(s*W*(a+.031),L1)]
  sides.append(loop)
 if k in ['pony','coach']:
  # A separate low breath slot, interrupted by a painted crash bar below
  # the raised main grille. Keep it within the actual bumper plan contour.
  fl=base_y-.040 if k=='pony' else base_y-.125
  ww=.472*W
  central=[(-ww,fl+.003),(ww,fl+.003),(ww+.036,fl+.071),(-ww-.036,fl+.071)]
  sides.append(central)
 if atelier:
  noseW=widthrow(L)[0]
  def lip(u,t,d=0):
   x=u*(noseW*(.925+.075*t)+.024*sin(pi*t)-.022*sin(2*pi*t))
   return (x,lerp(sill,bonnet(noseW*u,L),t),roll(x,L)+d)
  for sign in (-1,1):
   # Each vertical station carries an independently shaped duct throat.
   if slot in (8,9):
    profile=[(0,.015,.39),(.30,.015,.44),(.42,.06,.55),(.46,.08,.58),(.62,.04,.68),(.90,.02,.78),(.95,.04,.65),(1,.08,.52)]
   else:
    profile=[(0,.11,.57),(.27,.065,.54),(.46,.05,.47),(.51,.07,.45),(.65,.1,.51),(.83,.16,.68),(.93,.22,.61),(1,.25,.52)]
   for idx,(a,b) in enumerate(zip(profile,profile[1:])):
    cols=[tuple(lerp(x,y,t) for x,y in zip(a,b)) for t in span(0,1,5)]
    for label,material,depths in [
      ('chin',CA,lambda l,h:[(0,.012),(l,.016)]),
      ('floor',GR,lambda l,h:[(l,.016),(l+.045,-.072)]),
      ('radiator',EC,lambda l,h:[(l+.045,-.072),(h-.04,-.072)]),
      ('ceiling',CA,lambda l,h:[(h-.04,-.072),(h,0)]),
      ('brow',base,lambda l,h:[(h,0),(h+.07,.012),(1,0)])]:
     panel('Front_'+label,[[lip(sign*u,t,d) for t,d in depths(lo,hi)] for u,lo,hi in cols],material,True,sign<0)
    if idx in (2,6):
     panel('Air curtain bridge',[[lip(sign*(u+.085*(hi-t)),t,.018) for t in (lo,hi)] for u,lo,hi in cols],base,True,sign<0)
     for u,lo,hi in (a,b):
      panel('Duct reveal',[[lip(sign*(u+.085*(hi-t)),t,d) for d in (.018,-.078)] for t in (lo,hi)],CA)
   if slot==6:
    pts=[lip(sign*.273*cos(a),.415+.311*sin(a),.035) for a in span(-pi/2,pi/2,25)]
    flatcurve('Oval alloy intake frame',pts,.012,bright)
    patch('Oval intake screen',[(x,y,z-.013) for x,y,z in pts],EC)
   blade=[lip(sign*u,0,.057) for u in span(0,1,15)]
   yfoil('Swept splitter',blade+[(x,y,z-.19) for x,y,z in reversed(blade)],.037,CA)
 else:
  tess_high('Front_Nose_With_Real_Three_Vents',outer,[hole,*sides],fp,base)
  for s in [-1,1]:
   # Contoured lamp bezels and a downturned corner blade.
   for y in [base_y+.021,base_y+.057]:
    flatcurve('Corner grille',[fp(s*x*W,y,.014) for x in span(.59,.79,8)],.009,GR)
   flatcurve('Valance blade',[fp(s*x*W,low+.019,.026) for x in span(.49,.96,14)],.013,CA)
  for j,Q in enumerate([hole,*sides]):
   outside=[fp(x,y) for x,y in Q];inside=[fp(x*.986,lerp(base_y,y,.96),-.066) for x,y in Q];n=len(Q)
   mesh(f'Front_Duct_Deep_Sidewalls_{j}',outside+inside,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],CA)
   patch(f'Front_Duct_Screen_{j}',inside,EC)
   cn=sum(x for x,y in Q)/n;cy=sum(y for x,y in Q)/n
   if j==0 and k=='coach':
    for i,x in enumerate(span(-.352*W,.352*W,15)):
     flatcurve(f'Coach_Deep_Vertical_Chrome_{i}',[fp(x,floor+.012,-.048),fp(x,front_h-.068,-.046)],.006,bright)
    flatcurve('Coach_Thin_Machined_Reveal',[fp(x,y,.002) for x,y in Q+Q[:1]],.008,bright)
   elif j==0 and k=='pony':
    flatcurve('Pony_Blackened_Machined_Intake_Lip',[fp(x,y,.003) for x,y in Q+Q[:1]],.011,GR)
    for i in range(4):
     yy=lerp(floor,front_h-.072,(i+.8)/5)
     flatcurve('Pony_Wide_Grille_Spanner_'+str(i),[fp(x,yy,-.027) for x in [-.41*W,0,.41*W]],.005,GR)
   elif j==0 and k=='arc':
    flatcurve('Arc_Horseshoe_Thin_Metal_Grille',[fp(x,y,.003) for x,y in Q+Q[:1]],.012,bright)
   else:
    rangeX=max(x for x,y in Q)-min(x for x,y in Q)
    for i in range(4):
     y=cy+(i-1.5)*.021
     flatcurve('Grille_Blade_%s_%d'%(j,i),[fp(cn-rangeX*.31,y,-.058),fp(cn+rangeX*.31,y,-.058)],.0045,bright if k=='pony' and j==0 else GR)
  splitter=[fp(W*f,low-.027+(f*f)*.018,.020) for f in span(-.95,.95,13)]
  yfoil('Hand_Shaped_Front_Carbon_Splitter',splitter+[(x,y,z-.14) for x,y,z in reversed(splitter)],.022,CA)
 # Eleven front signatures. Their housings and LED paths are distinct.
 for s in [-1,1]:
  if k in ['pony','coach']:
   if k=='coach':zK=.955;xK=.72;shape=[(.57,.94),(.903,.98),(.901,.83),(.571,.79)]
   elif k=='arc':zK=.97;xK=.76;shape=[(.563,.93),(.876,.926),(.905,.80),(.604,.83)]
   else:zK=.978;xK=.74;shape=[(.579,.924),(.91,.898),(.886,.76),(.574,.78)]
   hs=[fp(s*W*x,front_h*y,.004) for x,y in shape]
   slab('Face_Headlamp_Housing_'+str(s),hs,(0,0,-.025),HG)
   if k=='pony':
    for j in range(3):
     x=(.625+j*.10)*W*s
     flatcurve('Muscle_Triple_Slash_%d_%s'%(j,s),[fp(x,front_h*.793,.008),fp(x+s*.028,front_h*.878,.008)],.008,LE)
   elif k=='arc':
    for j in range(4):
     x=(.623+j*.061)*W*s
     flatcurve('Hypercar_Quad_Headlamp_Cell_%d_%s'%(j,s),[fp(x,front_h*.857,.009),fp(x+s*.035,front_h*.857,.009)],.009,LE)
   else:
    de=[fp(s*W*.598,front_h*.91,.012),fp(s*W*.864,front_h*.948,.012),fp(s*W*.861,front_h*.845,.012),fp(s*W*.649,front_h*.825,.012)]
    flatcurve('Tall_Daytime_Light_Bracket_'+str(s),de,.010,LE)
  else:
   if atelier:
    # Conformal lens strip. Follow the deck sweep including the arch crown.
    def on_skin(u,f,dy):
     z=L*f
     x=s*u*widthrow(z)[0]
     return x,bonnet(x,z)+dy,roll(x,z)
    def optic(u,v,dy):
     if slot==2:
      x=.493+.377*u
      f=.934-.037*u+.035*sin(pi*u)**.55
      width=.006+.082*sin(pi*u)**.55
     elif slot==0:
      x=.43+.51*u
      f=.948-.085*u*u
      width=.014+.065*sin(u*pi)**.69
     elif slot in (5,7,6):
      x=.54+.41*u
      f=.956-.146*u**1.7
      width=.008+.084*sin(u*pi)**.8
     else:
      x=.48+.47*u
      f=.969-.076*u
      width=.004+(.102 if slot==8 else .079)*min(u*1.5,(1-u)*3.0)
     return on_skin(x,f-width*v,dy+.004)
    panel('Smoked swept optical recess',[[optic(u,v,.009) for v in span(0,1,7)] for u in span(0,1,25)],HG,True)
    def guide(a,b,v0,v1,r,mat):
     curve('Optical light guide',[optic(lerp(a,b,t),lerp(v0,v1,t),.019) for t in span(0,1,13)],r,mat,1)
    if slot==2:
     for v in [.12,.88]:guide(.019,.981,v,v,.009,LE)
    else:guide(.035,.96,.16,.16,.011,LE)
    guide(.04,.94,.99,.99,.005,bright)
    if slot in (8,9):
     guide(.66,.88,.18,.84,.01,LE)
    for c in ([.32,.49] if slot in (8,9) else [.32,.52,.72]):
     for radius,dy,material in [(.042,.021,bright),(.032,.026,GL),(.019,.028,LE)]:
      x,y,z=optic(c,.58,dy)
      radial('Aspheric projector','y',(x,y,z),[(0,radius),(.009,radius*.8)],material,16,True)
    curve('Bonnet shutline',[on_skin(.38+.22*t,.95-.48*t,.005) for t in span(0,1,25)],.0035,SEAM,1)
    for i in range(3):
     z=.69-.033*i
     panel('Recessed bonnet louvre',[[on_skin(u,f,.008) for u in span(.32,.48,6)] for f in (z,z+.014)],EC)
    for j in range(2):
     curve('Carbon turning vane',[lip(s*u,.22+.131*j,.002) for u in span(.51,.92,11)],.012,GR,1)
    for j in range(11):
     u=(j+.5)*.036
     curve('Radiator fins',[lip(s*u,t,-.04) for t in (.16,.40)],.004,GR,1)
    continue
   shape={
    'concept':[(.60,.874),(.828,.862),(.928,.684),(.83,.68),(.735,.75)],
    'round':[(.637,.835),(.673,.899),(.816,.878),(.895,.804),(.909,.700),(.855,.641),(.721,.674),(.661,.746)],
    'blade':[(.601,.886),(.851,.858),(.944,.721),(.859,.675),(.756,.727)],
    'teardrop':[(.63,.875),(.83,.842),(.935,.622),(.863,.656),(.781,.725)],
    'fin':[(.566,.877),(.808,.863),(.930,.767),(.878,.722),(.663,.819)],
    'wedge':[(.603,.875),(.842,.846),(.936,.662),(.814,.603),(.710,.734)],
    'vent':[(.632,.891),(.876,.856),(.940,.671),(.848,.610),(.723,.767)],
    'quad':[(.608,.886),(.782,.893),(.925,.779),(.911,.669),(.799,.659),(.740,.752)],
   }[k]
   def lens_point(x,z,off=.003):
    if refine:
     x=min(x,widthrow(z)[0]*.938)
    return (s*x,bonnet(x,z)+off,z)
   coords=[(x*W,z*L) for x,z in shape]
   center=(sum(x for x,z in coords)/len(coords),sum(z for x,z in coords)/len(coords))
   Rw=[]
   for t in ([.001,.27,.53,.77,1] if refine else [.32,.68,1]):
    perimeter=(coords+coords[:1])
    if refine:
     perimeter=[(lerp(a[0],b[0],q/4),lerp(a[1],b[1],q/4)) for a,b in zip(perimeter,perimeter[1:]) for q in range(4)]+coords[:1]
    Rw.append([lens_point(lerp(center[0],xx,t),lerp(center[1],zz,t),.004 if refine else .0055) for xx,zz in perimeter])
   panel('Flush_Hood_Headlamp_Tapered_Lens_'+str(s),Rw,HG,True,s<0)
   edge=[lens_point(W*x,L*z,.008 if refine else .013) for x,z in shape]
   def light_track(n,points,r,m):
    if not refine:
     flatcurve(n,points,r,m);return
    q=[(lerp(abs(a[0]),abs(b[0]),j/7),lerp(a[2],b[2],j/7)) for a,b in zip(points,points[1:]) for j in range(7)]
    q.append((abs(points[-1][0]),points[-1][2]))
    flatcurve(n,[lens_point(x,z,.009) for x,z in q],min(r,.0046),m)
   if k=='quad':
    for ii in range(4):
     xx=(.684+.062*(ii%2))*W;zz=(.773+.051*(ii//2))*L
     radial('Argent_Orb_Headlamp_%s_%d'%(s,ii),'y',(s*xx,bonnet(xx,zz)+.014,zz),[(0,.026),(.008,.017)],LE,12,True)
   elif k=='round':
    flatcurve('Curved_White_Halo_'+str(s),edge[1:7],.008,LE)
   elif k in ['wedge','vent']:
    light_track('Swept_White_Headlamp_Y_'+str(s),edge[:3],.006,LE)
    xx=.811*W;zz=.741*L
    light_track('Forward_Y_Stem_'+str(s),[edge[2],(s*xx,bonnet(xx,zz)+.014,zz)],.006,LE)
   else:
    zz=lerp(shape[0][1],shape[-2][1],.30)*L;xx=.745*W
    light_track('Arrow_Headlamp_Daylight_'+str(s),[edge[0],(s*xx,bonnet(xx,zz)+.012,zz),edge[2]],.007,LE)
 # Tall rear lid, tail signature, cooling outlets and exhaust grouping.
 def rp(x,y,d=0):
  return (x,y,roll(x,-L)-d)
 rearH=min(H*.79,widthrow(-L)[1])
 rearTop=[(W*f,rearH-.04*f*f) for f in span(-.906,.906,13)]
 rearOutside=rearTop+[(W*f,sill-.029+.023*f*f) for f in span(.906,-.906,13)]
 rearHole=[(-.52*W,sill+.029),(.52*W,sill+.029),(.63*W,min(rearH-.114,sill+.242)),(-.63*W,min(rearH-.114,sill+.242))]
 tess_high('Rear_Bumper_Diffuser_Open',rearOutside,[rearHole],rp,base)
 yfoil('Rear_Undertray_and_Diffuser',[rp(x,sill-.018,.023) for x in [-W*.87,-W*.49,W*.49,W*.87]]+[(W*.737,sill-.026,-L+.36),(-W*.737,sill-.026,-L+.36)],.055,CA)
 patch('Rear_Diffuser_Duct_Black',[rp(x,y,-.032) for x,y in rearHole],EC)
 box('Rear_Blank_Plate',(0,lerp(sill,rearH,.55),-L-.008),(.272,.083,.014),BOARD,.004)
 for s in [-1,1]:
  y=rearH-.064
  if k in ['pony','coach']:
   x0=.47 if k=='pony' else .735
   hp=[rp(s*W*x,y0,.007) for x,y0 in [(.46,y-.11),(.876,y-.11),(.876,y+.015),(.46,y+.017)]]
   slab('Rear_Tail_Pocket_'+str(s),hp,(0,0,.025),HG if refine else CA)
   if k=='pony':
    for j in range(3):
     x=s*W*(x0+.103*j)
     q=[rp(x-s*.012,y-.085,.011),rp(x,y-.018,.014),rp(x+s*.031,y-.017,.014),rp(x+s*.019,y-.087,.011)]
     slab('Pony_Red_Tail_Lens_Segment_%d_%s'%(j,s),q,(0,0,.008),TL)
   else:
    for j in range(2):
     yy=y-.034-j*.032
     q=[rp(s*W*.477,yy,.013),rp(s*W*.807,yy+.007,.013),rp(s*W*.85,yy+.017,.013)]
     flatcurve('Coach_Horizontal_Tail_Fiber_%d_%s'%(j,s),q,.006,TL)
  else:
   def rear(u,h,d=.019):
    return rp(W*s*u,rearH+h,d)
   panel('Recessed smoked rear lamp fascia',[[rear(u,h,.013) for h in (-.192+.05*u,-.042)] for u in span(0,.891,28)],HG,True,s<0)
   # Dark cooling screen above a swept painted bridge. The diffuser
   # rises toward the wheel, leaving room for the outboard reflectors.
   def bridge(u):
    return sill-rearH+.168+.056*ease(.46,.83,u)
   panel('Lower diffuser',[[rear(u,h,d) for h,d in [(sill-rearH-.024,.042),(bridge(u)-.045,.029),(bridge(u),.055)]] for u in span(0,.86,25)],CA,True,s<0)
   panel('Floating rear bumper',[[rear(u,bridge(u)+h,d) for h,d in [(-.006,.055),(.003,.072),(.031,.077),(.047,.043)]] for u in span(0,.863,25)],base,True,s<0)
   panel('Recessed cooler',[[rear(u,h,.027) for h in (bridge(u)+.037,-.185+.05*u)] for u in span(0,.865,23)],EC,True,s<0)
   for j in range(3):
    curve('Rear air exit slat',[rear(u,lerp(bridge(u)+.045,-.182+.05*u,(j+.5)/3),.042) for u in span(.25,.83,15)],.006,GR,1)
   flatcurve('Ruby retroreflector',[rear(u,bridge(u)+.015,.082) for u in span(.683,.825,9)],.009,TL)
   flatcurve('Diffuser lower rim',[rear(u,sill-rearH-.019+.036*ease(.46,.85,u),.068) for u in span(0,.85,24)],.012,GR)
   panel('Plate plinth',[[rp(x*s,y,.084) for y in (.356,.496)] for x in (0,.262)],CA)
   if slot in (0,2,10):
    for u in (.54,.728):
     pts=[rear(u+.078*cos(a),-.099+.039*sin(a),.039) for a in span(0,2*pi,25)]
     curve('Oval stop lamp bezel',pts,.016,MET,1)
     curve('Oval red light pipe',[(x,y,z-.015) for x,y,z in pts],.011,TL,2)
   elif slot in (5,7,6):
    curve('Swept blade tail lamp',[rear(u,-.119+.06*(u/.85)**3,.029) for u in span(.08,.85,25)],.011,TL,2)
   else:
    for j in range(1 if slot==8 else 3):
     u=.655-.172*j
     curve('Forked stop lamps',[rear(x,h,.029) for x,h in [(u+.144,-.064),(u,-.097),(u+.141,-.136)]],.012,TL,2)
    curve('Center ribbon',[rear(x,-.097,.03) for x in span(0,u,14)],.008,TL,1)
   for u in (.16,.32,.485):
    slab('Diffuser strake',[rear(u,h,d) for h,d in [(sill-rearH-.058,.069),(sill-rearH+.085,.047),(sill-rearH+.09,-.12),(sill-rearH-.058,-.15)]],(.017,0,0),GR)
   if slot in (8,9):
    for i in range(5):
     a=.62+i*.054
     y0=lerp(backU[3][1],backD[3][1],a)
     z0=lerp(backU[3][2],backD[3][2],a)
     yfoil('Engine cover cooling vane',[(x,y0+.047-.08*x*x,z0+dz) for x,dz in [(-.5,0),(.5,0),(.5,.069),(-.5,.069)]],.015,CA)
  if k not in ['coach','round','fin']:
   for j in range(2 if k in ['pony','quad'] or slot in (0,9) else 1):
    xx=s*(.11+j*.098 if k=='quad' else W*(.64+.124*j));rad=.053 if k=='quad' else .057
    zz=rp(xx,sill+.087,.081 if atelier else .016)[2]
    if atelier:
     radial('Rolled exhaust rim','z',(xx,sill+.101,zz),[(-.028,rad),(-.036,rad),(-.037,rad*.83),(-.024,rad*.81)],bright,24)
    radial('Exhaust_Tip_%s_%d'%(s,j),'z',(xx,sill+.101,zz),[(.018,rad),(-.022,rad),(-.035,rad*.76),(.016,rad*.77)],MET,18)
    radial('Exhaust_Core_%s_%d'%(s,j),'z',(xx,sill+.101,zz),[(0,rad*.744),(.017,rad*.733)],EC,12,True)
  for j in ([] if atelier else [0,1]):
   x=s*W*(.396+j*.167)
   slab('Rear_Diffuser_Fin_%s_%d'%(s,j),[(x,sill-.048,-L+.025),(x,sill+.082,-L+.006),(x,sill+.041,-L+.41),(x,sill-.048,-L+.38)],(.027,0,0),CA)
 if k=='fin':
  slab('Integrated_Longtail_Dorsal_Fin',[(0,H*.85,-.39*L),(0,H*.735,-.62*L),(0,H*.61,-.96*L),(0,H*.55,-.96*L),(0,H*.635,-.56*L)],(.036,0,0),CA)
 if k in ['concept','round','blade','teardrop','fin','wedge','vent','quad']:
  wh={'concept':.87,'round':.72,'blade':.62,'teardrop':.59,'fin':.62,'wedge':.75,'vent':.86,'quad':.82}[k]
  wy=rearH+{'concept':.14,'round':.09,'blade':.13,'teardrop':.09,'fin':.05,'wedge':.13,'vent':.26,'quad':.155}[k]
  wp=[(W*f*wh,wy+f*f*.039,-L+.105+abs(f)**2*.055) for f in span(-1,1,9)]
  if atelier and slot in (8,9):
   for sign in (-1,1):
    x=sign*wh*W
    slab('Spoiler endplate',[(x,wy+dy,-L+dz) for dy,dz in [(.008,.143),(.109,.132),(.088,.281),(.014,.315)]],(.014*sign,0,0),CA)
  yfoil('Tailored_Rear_Aero_Spoiler',wp+[(x,y+.031,z+.166-abs(x)*.034) for x,y,z in reversed(wp)],.034,base if k in ['wedge','round','quad'] else CA)
  for s in [-1,1]:
   x=s*W*wh*.56
   slab('Spoiler_Mount_'+str(s),[(x,rearH,-L+.23),(x,wy,-L+.20),(x,wy+.02,-L+.14),(x,rearH,-L+.136)],(.031,0,0),CA)
 if k in ['pony','vent','teardrop','quad','blade']:
  n=5 if k=='pony' else 6
  for i in range(n):
   zz=L*(.49+i*.037)
   for s in [-1,1]:
    xx= W*(.29+(.14 if k=='vent' else 0))*s
    pts=[]
    for ww,dz in [(-.071,-.022),(.065,-.020),(.091,.019),(-.051,.029)]:
     x=xx+ww*s;z=zz+dz
     pts.append((x,bonnet(x,z)+.004,z))
    patch('Functional_Style_Hood_Extractors_%d_%s'%(i,s),pts,EC)
 if k in ['pony','coach','arc']:
  for s in [-1,1]:
   xx=W*s*(.47 if k=='coach' else .36)
   pts=[(xx,bonnet(xx,q*L)+.009,q*L) for q in [.29,.51,.68,.838]]
   flatcurve('Muscle_Bonnet_Power_Crease_'+str(s),pts,.012 if k=='pony' else .007,hue)
 yfoil('Low_Visible_Undertray',[(-W*.775,sill-.045,-L+.142),(W*.775,sill-.045,-L+.142),(W*.85,sill-.041,L-.32),(-W*.85,sill-.041,L-.32)],.027,CA)
 return body
# Shared right road wheel. Parts are modeled around their axle, not baked textures.
def model_wheels(name,centers,r):
 global ACTIVE
 c=group(name);ACTIVE=c
 for s,x,z in centers:
  profile=[(-.145,r*.77),(-.145,r*.89),(-.119,r*.965),(-.078,r*.993),(.080,r*.993),(.123,r*.97),(.145,r*.89),(.145,r*.77)]
  radial('TireRubber_'+str(s),'x',(x,r,z),profile,RU,30)
  outer=x+s*.142
  radial('Forged_Rim_Bead_'+str(s),'x',(outer,r,z),[(-s*.025,r*.738),(0,r*.786),(s*.016,r*.78),(s*.017,r*.746),(-s*.040,r*.727)],RR,30)
  radial('Brake_Disc_'+str(s),'x',(outer-s*.049,r,z),[(-s*.008,r*.59),(s*.008,r*.59)],MET,24,True)
  radial('WheelRim_Dark_Hub_'+str(s),'x',(outer,r,z),[(-s*.025,r*.196),(s*.017,r*.149),(s*.020,r*.093)],RR,16,True)
  for j in range(5):
   a=j*2*pi/5
   for k in [-1,1]:
    p=[]
    for l,o,d in [(.14,0,.011),(.41,.050*k,.004),(.75,.18*k,.017),(.748,.31*k,.019),(.43,.14*k,.009),(.15,.09*k,.010)]:
     t=a+o;p.append((outer+s*d,r+l*r*cos(t),z+l*r*sin(t)))
    slab('Forged_Split_Spoke_'+str(j)+'_'+str(k),p,(-s*.017,0,0),RR)
  for j in range(5):
   a=j*2*pi/5
   radial('Dark_Bolt_'+str(j),'x',(outer+s*.021,r+r*.109*cos(a),z+r*.109*sin(a)),[(0,.009),(s*.006,.008)],RR,6,True)
 return c
# Batch duplicated Blender evaluated geometries per material. The editable
# originals keep separate named pieces. No source game or Three mesh is read.
def export(filename,coll,wheel=False):
 global ACTIVE
 tmp=group('Temporary export')
 ACTIVE=tmp;batches={}
 offset=Vector(V((0,.37,0))) if wheel else Vector()
 dg=bpy.context.evaluated_depsgraph_get()
 for o in coll.objects:
  if o.type not in ['MESH','CURVE']:continue
  ev=o.evaluated_get(dg);g=ev.to_mesh()
  g.calc_loop_triangles()
  for tri in g.loop_triangles:
   pn=g.polygons[tri.polygon_index];mn=pn.material_index
   if not o.data.materials:continue
   if mn>=len(o.data.materials):mn=0
   m=o.data.materials[mn]
   if not m:continue
   vv,ff=batches.setdefault(m,(dict(),[]))
   indices=[]
   for v in tri.vertices:
    q=ev.matrix_world@g.vertices[v].co-offset
    key=tuple(round(n,5) for n in q)
    if key not in vv:vv[key]=len(vv)
    indices.append(vv[key])
   if len(set(indices))==3:ff.append(indices)
  ev.to_mesh_clear()
 out=[];t=0
 for m,(v,f) in batches.items():
  # convert back to game space since mesh() applies the Blender axis transform
  ps=[(x,z,-y) for x,y,z in v]
  ob=mesh(m.name,ps,f,m,m in [RU,RR,GL] or m.name.startswith('Glass_'))
  if m.name.startswith(('BodyPaint_','PaintFold_')):
   import bmesh
   bm=bmesh.new()
   bm.from_mesh(ob.data)
   bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
   bm.to_mesh(ob.data)
   bm.free()
   ob.data.set_sharp_from_angle(angle=math.radians(54))
   for face in ob.data.polygons:face.use_smooth=True
  out.append(ob)
  t+=len(f)
 bpy.ops.object.select_all(action='DESELECT')
 for o in out:o.select_set(True)
 bpy.context.view_layer.objects.active=out[0]
 bpy.ops.export_scene.gltf(filepath=os.path.join(O,filename),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,
   export_cameras=False,export_lights=False,export_extras=True,export_normals=True)
 print('FLEET_ASSET',filename,t,len(out),os.stat(os.path.join(O,filename)).st_size,flush=True)
 for o in out:bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(tmp)
 return t
SELECT=[int(x) for x in os.environ.get('VX_CAR_IDS','0,1,2,3,4,5,6,7,8,9,10').split(',')]
models={}
for i in SELECT:
 c=body_model(i);models[i]=c;export('vx_car_%02d.glb'%i,c)
if os.environ.get('VX_BODY_ONLY'):
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(O,'GT.blend'),compress=True)
 sys.exit(0)
wheel=model_wheels('Center Axle | Right road wheel',[(1,0,0)],.37)
wheel.hide_render=True;wheel.hide_viewport=True
# Editable multi-collection Blender scene and true contact-sheet renders.
ACTIVE=STUDIO
floor=mat('Studio Matte Neutral',0x676d77,.0,.79)
box('Studio seamless floor',(0,-.07,0),(150,.08,150),floor)
world=bpy.data.worlds.new('Soft Neutral World');world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.26,.28,.31,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.58
scene.world=world
def aim(o,p):o.rotation_euler=(Vector(V(p))-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,p,target,power,w,h,color=(1,1,1)):
 l=bpy.data.lights.new(name,'AREA');l.energy=power;l.shape='RECTANGLE';l.size=w;l.size_y=h;l.color=color
 o=bpy.data.objects.new(name,l);STUDIO.objects.link(o);o.location=V(p);aim(o,target)
light('Softbox key',(-4.8,5.6,3.9),(0,.25,0),660,5.4,4.1,(1,.95,.89))
light('Studio fill',(5,3.8,1.2),(0,.32,0),440,4.8,3.3,(.87,.94,1))
light('Rear silhouette kicker',(-2.5,4.1,-4.5),(0,.39,0),395,4,2.4,(.94,.98,1))
camData=bpy.data.cameras.new('Comparable Fleet Front 3-Quarter')
cam=bpy.data.objects.new('Comparable Fleet Front 3-Quarter',camData);STUDIO.objects.link(cam);scene.camera=cam
camData.lens=53
scene.render.engine='CYCLES';scene.cycles.samples=34;scene.cycles.use_denoising=False
scene.render.resolution_x=650;scene.render.resolution_y=390;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='AgX';scene.view_settings.exposure=-.20
scene.render.threads_mode='FIXED';scene.render.threads=min(4,os.cpu_count() or 4)
def visible(i):
 for j,c in models.items():c.hide_render=j!=i;c.hide_viewport=j!=i
def view(i):
 name,k,wb,length,wide,H,hood,r,painthex=FLEET[i]
 l=length/4.57
 cam.location=V((6.50*l,2.45+(H-1.18)*.8,7.35*l));aim(cam,(0,H*.50,0))
visible(SELECT[0]);view(SELECT[0])
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(O,'Velocity_X_Fleet_Premium_Refinement.blend'))
if os.environ.get('VX_NO_RENDER')!='1':
 for i in SELECT:
  name,k,wb,length,wide,H,hood,r,painthex=FLEET[i]
  visible(i);view(i)
  x=.98 if i==0 else wide*.5-.135
  tires=model_wheels('Temporary preview wheel placement',[(s,s*x,f*wb*.5+(.09 if i==0 else 0)) for s in [-1,1] for f in [-1,1]],r)
  scene.render.filepath=os.path.join(O,f'vx_front_{i:02d}.png')
  bpy.ops.render.render(write_still=True)
  cam.location=V((6.50*length/4.57,2.32+(H-1.18)*.8,-7.35*length/4.57));aim(cam,(0,H*.50,0))
  scene.render.filepath=os.path.join(O,f'vx_rear_{i:02d}.png')
  bpy.ops.render.render(write_still=True)
  for o in list(tires.objects):bpy.data.objects.remove(o,do_unlink=True)
  bpy.data.collections.remove(tires)

