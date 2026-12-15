import bpy, math, os, sys
from mathutils import Vector
from math import pi,sin,cos,sqrt,copysign
import bmesh
D=[
 (11,'Scoria24',3.60,5.57,2.00,1.02,.36,0xce1727,0xffda88),
 (12,'Tempest20',3.51,5.48,1.98,.99,.36,0x122653,0xff8c14),
 (13,'IonW15',3.56,5.52,1.99,1.,.36,0xb1bdc5,0x0bf1ca),
 (14,'CobaltGT',2.72,4.79,2.04,1.12,.36,0x1856ba,0xbceeff),
 (15,'HornetZ',2.74,4.69,2.02,1.26,.37,0xffaa09,0x202b35),
]
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OUT=os.path.abspath(A[0] if A else '/tmp/vx10-motor')
os.makedirs(OUT,exist_ok=True)
def rgb(h):
 v=[((h>>i)&255)/255 for i in (16,8,0)]
 return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)+(1,)
def mat(n,h,r=.35,m=0,e=0,coat=0):
 a=bpy.data.materials.new(n); a.diffuse_color=rgb(h); a.use_nodes=True
 b=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',rgb(h)),('Metallic',m),('Roughness',r),('Emission Color',rgb(h)),('Emission Strength',e),('Coat Weight',coat),('Coat Roughness',.14)]:
  b.inputs[k].default_value=v
 return a
def mesh(n,vs,fs,m,smooth=False):
 me=bpy.data.meshes.new(n); me.from_pydata([(x,-z,y) for x,y,z in vs],[],fs)
 me.update()
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 ob=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(ob);me.materials.append(m)
 for p in me.polygons:p.use_smooth=smooth and len(p.vertices)==4
 return ob
def rings(n,rs,m,sm=True):
 q=len(rs[0]);v=sum(rs,[])
 fs=[(j*q+k,j*q+(k+1)%q,(j+1)*q+(k+1)%q,(j+1)*q+k) for j in range(len(rs)-1) for k in range(q)]
 fs += [tuple(reversed(range(q))),tuple(range(len(v)-q,len(v)))]
 return mesh(n,v,fs,m,sm)
def pwr(x,p):return copysign(abs(x)**p,x)
def loft(n,p,m,q=20,pow=.62):
 # z, half-width, lower and upper y, x center
 return rings(n,[[(xc+w*pwr(cos(2*pi*k/q),pow),(lo+hi)/2+(hi-lo)/2*pwr(sin(2*pi*k/q),pow),z) for k in range(q)] for z,w,lo,hi,xc in p],m)
def poly(n,pts,m,depth=.024):
 return rings(n,[pts,[(x,y-depth,z) for x,y,z in pts]],m,False)
def tube(n,p,r,m,q=8):
 rs=[]
 for i,pa in enumerate(p):
  tan=(Vector(p[min(i+1,len(p)-1)])-Vector(p[max(i-1,0)])).normalized()
  u=tan.cross(Vector((0,1,0)))
  if u.length<.01:u=tan.cross(Vector((1,0,0)))
  u.normalize();v=tan.cross(u)
  rs.append([tuple(Vector(pa)+r*(u*cos(2*pi*k/q)+v*sin(2*pi*k/q))) for k in range(q)])
 return rings(n,rs,m)
def blade(n,p,m,q=12):
 # x, y, z, chord and section thickness; twisted cambered section
 return rings(n,[[(x,y+.2*c*cos(2*pi*k/q)+t*sin(2*pi*k/q),z+.5*c*cos(2*pi*k/q)) for k in range(q)] for x,y,z,c,t in p],m)
def fin(n,x,p,m,t=.033):
 return rings(n,[[(x-t/2,y,z) for y,z in p],[(x+t/2,y,z) for y,z in p]],m,False)
def paint(m,i):
 return m
def open_car(i,wb,L,W,H,r,pa,li,cf,sk,mt,led):
 j=i-11; z=L/2; hw=W/2
 def p(v):return [(zz*z,w*hw,lo,hi,x) for zz,w,lo,hi,x in v]
 loft('Monocoque | headrest, tub and sculpted nose',p([(-.94,.11,.22,.32,0),(-.78,.23,.22,.52,0),(-.59,.25,.2,.62,0),(-.42,.31,.21,.81,0),(-.23,.33,.23,.88,0),(-.12,.36,.22,.78,0),(.06,.34,.23,.71,0),(.27,.28,.25,.69,0),(.5,.21,.26,.56-j*.022,0),(.73,.14,.21,.40-j*.014,0),(.94,.1+j*.02,.20,.28,0),(.994,.09,.20,.24,0)]),pa,q=28,pow=.75)
 loft('Engine cover | airbox and dorsal drop',p([(-.72,.06,.48,.54,0),(-.55,.18,.57,.72,0),(-.39,.19,.65,.88,0),(-.27,.14,.74,H,0),(-.19,.11,.79,H-.015,0),(-.17,.095,.81,.94,0)]),pa,q=20,pow=.95)
 loft('Airbox intake',p([(-.187,.105,.87,.97,0),(-.166,.09,.876,.958,0)]),sk,q=16,pow=.56)
 loft('Cockpit recess',p([(-.217,.217,.80,.911,0),(-.15,.235,.77,.845,0),(-.025,.184,.68,.789,0),(.06,.154,.69,.744,0)]),sk,q=18,pow=.67)
 for s in [-1,1]:
  stem='Port ' if s==-1 else 'Starboard '
  def pp(vals, center=.58):
   return [(zz*z,ww*hw,lo,hi,s*(center+dx)*hw) for zz,ww,lo,hi,dx in vals]
  b=[(-.68,.085,.18,.26,-.21),(-.52,.145,.17,.32,-.105),(-.31,.26,.16,.53,.008),(-.11,.28,.17,.57,.017),(.09-j*.055,.32-j*.027,.23,.63-j*.025,.02),(.18-j*.035,.29,.30,.60-j*.021,.02),(.21-j*.035,.21,.33,.54-j*.021,.016)]
  loft(stem+'sloping sidepod',pp(b),pa,q=20,pow=.47+j*.22)
  f=.218-j*.035
  loft(stem+'sidepod inlet',pp([(f-.032,.23,.342,.564-j*.021,.016),(f+.004,.21,.355,.547-j*.023,.017)]),sk,q=20,pow=.58)
  poly(stem+'Carbon ground-effect floor',[(s*x*hw,y,zz*z) for x,y,zz in [(.14,.139,-.89),(.69,.18,-.77),(.71,.141,-.58),(.93,.135,-.36),(.94,.137,.1),(.78,.145,.26),(.27,.145,.23),(.2,.143,-.21)]],cf,.036)
  for k in range(3+j):
   x=s*(.48+k*.097)*hw;fin(stem+'Floor strake',x,[(.14,.48),(.26+k*.014,.4),(.23+k*.018,.61),(.146,.74)],cf,.013)
  for d in (-1,1):
   wz=d*wb/2; xp=s*(hw-.177)
   tube(stem+'wishbone upper leading',[(s*.16,.51,wz-.31),(xp,.426,wz-.075)],.024,cf)
   tube(stem+'wishbone upper trailing',[(s*.17,.49,wz+.28),(xp,.426,wz-.075)],.021,cf)
   tube(stem+'lower wishbone',[(s*.17,.226,wz-.32),(xp,.286,wz+.053),(s*.19,.245,wz+.23)],.028,cf)
   tube(stem+'shock link',[(s*.23,.48,wz+.19),(xp,.282,wz+.05)],.016,mt)
  fw=(.94-j*.018)*hw
  for layer in range(3):
   blade(stem+'front wing element '+str(layer),[(s*x*fw,y+.048*layer,zz*z-.11*layer,ch*(1-.19*layer),.015-.002*layer) for x,y,zz,ch in [(.075,.155,.912,.38),(.31,.15,.916,.36),(.57,.16,.905,.35),(.83,.19,.872-j*.007,.31),(.992,.237,.866-j*.008,.27)]],pa if layer==1 else cf)
  fin(stem+'front wing fence',s*fw,[(.147,.76*z),(.21,.812*z),(.38,.806*z),(.365,.943*z),(.25,.978*z),(.173,.96*z)],pa if j==1 else cf)
  fin(stem+'front wing fence accent',s*(fw+.019),[(.27,.824*z),(.282,.83*z),(.317,.941*z),(.303,.939*z)],li,.005)
  poly(stem+'sidepod colorway',[(s*x*hw,y,zz*z) for x,y,zz in [( .58,.618-j*.025,.125-j*.052),(.7,.595-j*.025,.115-j*.052),(.705,.569-j*.02,.02-j*.03),(.62,.527,-.2),(.585,.513,-.234),(.628,.59,.01-j*.037)]],li,.005)
  tube(stem+'Halo cockpit bow',[(s*.294,.824,-.49),(s*.25,.889,-.22),(s*.222,.896,.02),(s*.15,.885,.196),(0,.86,.225)],.034,li if j==2 else cf,10)
  tube(stem+'Mirror arm',[(s*.255,.688,.4),(s*(.49+.027*j),.751,.33)],.017,cf)
  loft(stem+'aero mirror',[(.27,.09,.744,.805,s*(.495+j*.024)),(.35,.118,.742,.817,s*(.488+j*.024)),(.403,.085,.757,.8,s*(.48+j*.024))],pa,q=12,pow=.53)
 rw=(.65+j*.054)*hw
 for layer in range(2):
  blade('Rear multi-layer aeroplane',[(x*rw,H-.208+layer*.095+abs(x)*.024,-.899*z+layer*.168,(.43-abs(x)*.074)*(1-layer*.12),.021) for x in [-1,-.7,-.33,0,.33,.7,1]],pa if layer else cf)
 for s in [-1,1]:
  fin('Rear upright',s*rw,[(H-.33,-.99*z),(H-.349,-.751*z),(H-.11,-.742*z),(H-.054,-.842*z),(H-.058,-.993*z)],pa)
  fin('Rear endplate accent',s*(rw+.018),[(H-.115,-.965*z),(H-.096,-.942*z),(H-.16,-.777*z),(H-.18,-.794*z)],li,.007)
  tube('Swan neck wing mount',[(s*.115,.34,-.805*z),(s*.142,.64,-.863*z),(s*.149,H-.1,-.915*z)],.026,cf)
 for k in range(-3,4):
  x=k*.105; fin('Open diffuser vane',x,[(.14,-.64*z),(.303,-.97*z),(.238,-.992*z),(.12,-.84*z)],cf,.016)
 tube('Halo center post',[(0,.647,.525),(0,.775,.375),(0,.863,.227)],.034,cf,10)
 loft('Rear brake light housing',[(-.992*z,.103,.195,.315,0),(-.947*z,.091,.199,.33,0)],sk,q=12,pow=.42)
 for k in range(-3,4):
  tube('Rear rain-light chip',[(k*.023,.238,-.997*z),(k*.023,.275,-.997*z)],.007,led,6)
 poly('Nose center stripe',[(x,y,zz*z) for x,y,zz in [(-.055,.248,.97),(.055,.248,.97),(.078,.302,.875),(.076,.347-j*.01,.778),(.053,.419-j*.02,.696),(0,.44-j*.02,.678),(-.053,.419-j*.02,.696),(-.076,.347-j*.01,.778),(-.078,.302,.875)]],li,.008)
def closed_car(i,wb,L,W,H,r,pa,li,cf,sk,mt,led,white,glass):
 j=i-14; z=L/2; hw=W/2
 # Fender arch cutouts integral to a single exterior surface, preserving tire envelope.
 outlines=[(-1,.76,.51),(-.97,.88,.64),(-.88,.94,.72),(-.74,1,.78),(-.6,1,.79),(-.48,.97,.753),(-.32,.91,.676),(-.1,.91,.66),(.05,.92,.665),(.2,.94,.66),(.36,.96,.651+.018*j),(.49,.988,.69+.035*j),(.6,1,.724+.037*j),(.73,1,.686+.037*j),(.83,.95,.62+.045*j),(.93,.91,.54+.045*j),(.98,.82,.473+.07*j),(1,.68,.377+.067*j)]
 def env(a):
  for (a0,w0,y0),(a1,w1,y1) in zip(outlines,outlines[1:]):
   if a0<=a<=a1:
    t=(a-a0)/(a1-a0)
    return (w0*(1-t)+w1*t)*hw,y0*(1-t)+y1*t
  return outlines[-1][1]*hw,outlines[-1][2]
 def arch(zz):
  d=min(abs(zz-wb/2),abs(zz+wb/2));rr=r+.057
  return r+sqrt(max(0,rr*rr-d*d)) if d<rr else .183
 ss=sorted(set([round(v/64,6) for v in range(-64,65,2)] + [a for a,w,y in outlines]+[round((k*wb/2+v*(r+.058))/z,6) for k in [-1,1] for v in [-1,-.96,-.83,-.66,-.48,-.25,0,.25,.48,.66,.83,.96,1]]))
 rs=[]
 for a in ss:
  ww,peak=env(a);zz=a*z;yh=arch(zz)
  flare=max(0,min(1,(yh-.44)/.25))
  peak=max(peak,yh+.034)
  pts=[(0,.172),(.54*ww,.166),(.65*ww,max(.186,yh-.035*flare)),(.965*ww,max(.216,yh)),(ww,max(.297,yh+.007*flare)),(.985*ww,max(.477,yh+.016)),(.918*ww,peak),(.792*ww,peak+.011),(.654*ww,peak-.004),(.435*ww,peak-.02-(.027*flare)),(0,peak-.032-(.075*flare))]
  rs.append([(x,y,zz) for x,y in pts]+[(-x,y,zz) for x,y in pts[-2:0:-1]])
 rings('Wheel-arch-aware coachwork',rs,pa)
 cabin=[(-.73,.526,.68,.727,0),(-.63,.668,.68,.835+.062*j,0),(-.51,.68,.674,.969+.073*j,0),(-.37,.647,.677,1.062+.102*j,0),(-.2,.633,.681,H,0),(-.035,.615,.687,H-.002,0),(.09,.596,.689,H-.051,0),(.215+j*.033,.591,.685,H-.155,0),(.355+j*.04,.664,.657,.732+.008*j,0),(.411+j*.025,.673,.653,.694,0)]
 loft('Smoked panoramic glazing',[(a*z,w*hw,lo,hi,xc) for a,w,lo,hi,xc in cabin],glass,q=32,pow=.5)
 def roof(seq):
  for a,w,hi in seq:
   yield (a*z,w*hw,hi-.048,hi,0)
 loft('Clearcoated roof bridge and windshield header',list(roof([(-.422,.47,1.029+.086*j),(-.32,.535,1.095+.125*j),(-.2,.543,H+.012),(-.036,.523,H+.013),(.063,.478,H-.015),(.10,.395,H-.047)])),pa,q=22,pow=.37)
 for s in [-1,1]:
  tube('A pillar',[(s*.61,.692,.399*z),(s*.569,.786,.335*z),(s*.493,H-.118,.185*z),(s*.477,H-.04,.078*z)],.034,pa,9)
  tube('B pillar',[(s*.635,.705,-.184*z),(s*.624,.85+.025*j,-.2*z),(s*.563,H-.067,-.235*z)],.036,pa,9)
  tube('C pillar',[(s*.61,.717,-.636*z),(s*.62,.786,-.55*z),(s*.557,.895+.043*j,-.46*z),(s*.507,1.01+.072*j,-.394*z)],.035,pa,9)
  tube('Window sill trim',[(s*.64,.708,-.63*z),(s*.691,.705,-.27*z),(s*.66,.711,.07*z),(s*.676,.706,.4*z)],.022,cf,10)
  a=.2; x=s*(.76+j*.015)
  tube('Door mirror arm',[(s*.635,.726,a*z),(x,.804,a*z)],.022,cf,9)
  loft('Door mirror',[(a*z-.122,.075,.784,.854,x),(a*z-.054,.13,.781,.872,x),(a*z+.074,.108,.796,.858,x),(a*z+.112,.075,.804,.845,x)],pa,q=14,pow=.55)
  loft('Recessed handle',[(-.298*z,.018,.604,.653,s*.932),(-.195*z,.019,.604,.651,s*.936)],cf,q=10,pow=.43)
  poly('Front fender accent',[(s*x*hw,y,a*z) for x,y,a in [(.67,.646+j*.043,.823),(.91,.698+j*.04,.75),(.89,.737+j*.04,.682),(.84,.735+j*.038,.687),(.69,.668+j*.045,.799)]],li,.006)
  tube('Scalloped side sill',[(s*.856,.211,-.44*z),(s*.955,.214,-.333*z),(s*.942,.223,.175*z),(s*.92,.235,.386*z)],.041,cf,11)
  fin('Brake cooling outlet',s*.955,[(.384,-.363*z),(.522,-.331*z),(.635,-.234*z),(.525,-.18*z),(.461,-.22*z)],sk,.026)
  for k in range(4):
   xx=s*(.306+k*.082)
   tube('Fender vent louvre',[(xx,.771+.025*j,.489*z),(xx+s*.041,.789+.024*j,.458*z)],.012,cf,7)
  for name,pts in [
   ('Headlamp housing',[(s*.5,.533+.055*j,.955*z),(s*.72,.538+.06*j,.966*z),(s*.863,.614+.06*j,.854*z),(s*.859,.661+.049*j,.797*z),(s*.708,.616+.055*j,.845*z),(s*.534,.57+.044*j,.921*z)]),
   ('Side lower aero',[(s*.54,.302,.95*z),(s*.829,.367,1.003*z),(s*.903,.368,1.004*z),(s*.82,.213,.978*z),(s*.556,.192,.966*z)])]:
   poly(name,pts,sk,.043)
  a=[(s*.53,.553+.055*j,.957*z),(s*.709,.565+.06*j,.958*z),(s*.825,.631+.055*j,.852*z),(s*.852,.658+.049*j,.811*z)] if j==0 else [(s*.545,.6,.964*z),(s*.741,.625,.94*z),(s*.847,.713,.835*z)]
  tube('Signature headlamp DRL',a,.013,white,8)
  tube('Secondary headlamp DRL',[(x*.984,y-.021,zz-.005) for x,y,zz in a[:3]],.008,white,6)
  if j==0:
   tube('Horizontal rear DRL',[(s*.091,.591,-.998*z),(s*.531,.589,-1.006*z),(s*.776,.623,-.967*z),(s*.928,.626,-.925*z)],.015,led,8)
   tube('Rear braced secondary DRL',[(s*.501,.56,-1.005*z),(s*.79,.566,-.984*z)],.01,led,6)
  else:
   for k in [0,1]:
    xc=s*(.622+k*.204);zz=(-1.01+k*.05)*z
    tube('Split arrow taillamp',[(xc-s*.082,.6,zz),(xc+s*.011,.652,zz),(xc+s*.097,.629,zz),(xc+s*.058,.571,zz),(xc-s*.079,.566,zz)],.013,led,8)
  for k in range(1+j):
   xx=s*(.67-.134*k)
   tube('Exhaust machined outlet',[(xx,.293,-.976*z),(xx,.294,-1.005*z)],.074-j*.016,mt,18)
   tube('Recessed exhaust throat',[(xx,.293,-1.0055*z),(xx,.294,-1.0067*z)],.059-j*.015,sk,16)
 blade('Leading carbon splitter',[(x*hw,.16,.916*z,(.51-abs(x)*.125),.019) for x in [-1,-.78,-.48,0,.48,.78,1]],cf)
 blade('Lower radiator mesh insert',[(x,.331,.981*z,.10-abs(x)*.035,.085) for x in [-.48,-.37,0,.37,.48]],sk)
 for y in [.268,.299,.331,.364,.397]:
  tube('Radiator grille horizontal strake',[(-.447,y,1.001*z),(-.25,y,1.012*z),(0,y,1.019*z),(.25,y,1.012*z),(.447,y,1.001*z)],.007,cf,6)
 blade('Rear bumper diffuser',[(x*hw,.192,-.914*z,.403,.026) for x in [-.91,-.63,-.27,0,.27,.63,.91]],cf)
 for k in range(-3,4):
  fin('Functional diffuser blade',k*.183,[(.146,-.712*z),(.26,-.932*z),(.231,-1.013*z),(.143,-1.009*z)],cf,.018)
 if j==0:
  for s in [-1,1]:
   tube('Rear wing swan neck',[(s*.525,.694,-.744*z),(s*.531,.946,-.812*z),(s*.581,.994,-.93*z)],.037,cf,9)
   fin('Rear GT wing endplate',s*.921,[(.891,-1.012*z),(.979,-1.002*z),(1.025,-.827*z),(.95,-.801*z)],pa)
   poly('Twin hood stripes',[(s*.105,.735,.39*z),(s*.188,.735,.39*z),(s*.134,.486,.97*z),(s*.077,.471,.98*z)],li,.007)
  blade('Cobalt full-width GT aerofoil',[(x, .944+abs(x)*.019,-.916*z,.47-abs(x)*.13,.023) for x in [-.92,-.63,-.33,0,.33,.63,.92]],cf)
 else:
  blade('Hornet integrated ducktail',[(x,.677+abs(x)*.024,-.947*z,.249-abs(x)*.081,.039) for x in [-.924,-.824,-.49,0,.49,.824,.924]],pa)
  for s in [-1,1]:
   poly('Winged front hood vents',[(s*.172,.695,.78*z),(s*.221,.765,.558*z),(s*.455,.761,.549*z),(s*.284,.712,.744*z)],sk,.018)
   tube('Rear cooling gill',[(s*.58,.738,-.62*z),(s*.665,.749,-.676*z),(s*.716,.722,-.722*z)],.016,cf)
def wheel():
 rub=mat('TireSlick_Rubber',0x16181a,.81);side=mat('TireSlick_Sidewall',0x232425,.65);rim=mat('WheelRim_Titanium_Bronze',0xbcc1d4,.25,.79)
 brake=mat('Rotor_Carbon_Steel',0x585c63,.42,.68);hub=mat('WheelHub_Powdercoat',0x20242a,.41,.56)
 def lathe(n,section,m,N=64):
  # Cross-section in X/radial plane, revolve around +X and close first/last ring.
  Q=len(section);v=[(x,r*cos(2*pi*k/N),r*sin(2*pi*k/N)) for x,r in section for k in range(N)]
  f=[(j*N+k,j*N+(k+1)%N,((j+1)%Q)*N+(k+1)%N,((j+1)%Q)*N+k) for j in range(Q) for k in range(N)]
  mesh(n,v,f,m,True)
 lathe('Soft shoulder race slick',[(-.191,.265),(-.195,.296),(-.19,.326),(-.153,.357),(-.105,.369),(-.033,.37),(.035,.37),(.11,.366),(.158,.351),(.189,.324),(.195,.292),(.191,.265),(.112,.247),(-.111,.247)],rub)
 lathe('Molded aerodynamic sidewall',[(.186,.274),(.197,.284),(.198,.3),(.194,.323),(.184,.333),(.175,.323)],side)
 lathe('Forged barrel with machined outer lip',[(-.169,.218),(-.158,.249),(.126,.254),(.15,.259),(.179,.254),(.185,.246),(.172,.23),(.123,.226),(-.152,.215)],rim)
 lathe('Vented carbon rotor',[(.086,.02),(.094,.193),(.102,.204),(.12,.203),(.126,.189),(.124,.02)],brake)
 lathe('Center lock hub',[(.073,.006),(.09,.094),(.13,.094),(.16,.07),(.179,.053),(.189,.026),(.19,.005)],hub,40)
 for k in range(10):
  a=2*pi*k/10
  for d in [-1,1]:
   tube('Forged Y spoke',[(.142,.049*cos(a),.049*sin(a)),(.15,.119*cos(a+.025*d),.119*sin(a+.025*d)),(.163,.215*cos(a+.105*d),.215*sin(a+.105*d)),(.175,.235*cos(a+.111*d),.235*sin(a+.111*d))],.014,rim,7)
 for k in range(24):
  a=2*pi*k/24
  tube('Rotor dimples',[(.126,.188*cos(a),.188*sin(a)),(.128,.199*cos(a+.027),.199*sin(a+.027))],.0036,hub,5)
def finish(stem):
 # Keep separate named sculpted parts in compressed editable Blender, batch GLB by material.
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,stem+'.blend'),compress=True)
 objs=list(bpy.context.scene.objects); groups={}
 for ob in objs:
  if ob.type=='MESH':groups.setdefault(ob.data.materials[0].name,[]).append(ob)
 for name,g in groups.items():
  bpy.ops.object.select_all(action='DESELECT')
  for ob in g: ob.select_set(True)
  bpy.context.view_layer.objects.active=g[0]
  if len(g)>1:bpy.ops.object.join()
  ob=bpy.context.view_layer.objects.active;ob.name=name
  ob.data.calc_loop_triangles()
 p=os.path.join(OUT,stem+'.glb')
 bpy.ops.export_scene.gltf(filepath=p,export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
 print('VXRESULT',stem,os.path.getsize(p),len(bpy.context.scene.objects),sum(len(o.data.loop_triangles) for o in bpy.context.scene.objects if o.type=='MESH'),flush=True)
def car(d):
 i,name,wb,L,W,H,r,colour,accent=d
 bpy.ops.wm.read_factory_settings(use_empty=True)
 pa=mat('BodyPaint_'+name,colour,.238,.57,coat=.57);li=mat('Livery_'+name,accent,.276,.29,coat=.35)
 cf=mat('Carbon_Satin',0x22292f,.42,.39);sk=mat('Intake_Black',0x080e15,.5,.14);mt=mat('Exhaust_And_Actuator_Ti',0x9aa5b2,.31,.8)
 led=mat('Taillamp_LED_Red',0xfd2c35,.23,.12,2.4);white=mat('Headlamp_LED_White',0xc5efff,.24,.08,2)
 glass=mat('Glass_Smoked',0x182e43,.125,.33,coat=.72)
 if i<14:open_car(i,wb,L,W,H,r,pa,li,cf,sk,mt,led)
 else:closed_car(i,wb,L,W,H,r,pa,li,cf,sk,mt,led,white,glass)
 finish('vx_car_'+str(i))
for d in D:
 if len(A)<2 or str(d[0]) in A[1:]:car(d)
if len(A)<2 or 'wheel' in A[1:]:
 bpy.ops.wm.read_factory_settings(use_empty=True);wheel();finish('vx_wheel_formula')

