"""blender -b -P qa/heavy.py -- /tmp/heavy"""
from pathlib import Path
# Share the fleet's mesh, finish, and material batching utilities.
exec(Path(__file__).with_name('blender-sports-refined.py').read_text().split('SELECT=[')[0])
steel=mat('Alloy brushed',0x89929d,.79,.27)
mirror=mat('Mirror_Silver',0xa7c0ca,.9,.08)
seat=mat('Cabin_Nappa',0x36231c,.04,.65)
glass=mat('Glass_Window_heavy',0x1c2635,.23,.16)
for i,(name,wb,l,w,h,r,belt,foot,peak,end,back,paint) in enumerate([
 ('Bastion',3.25,5.28,2.22,2.02,.46,1.32,1.12,.55,-2.22,-2.45,0x164634),
 ('Hammerline',3.68,5.92,2.28,2.08,.49,1.38,1.22,.51,-1.19,-1.32,0xff7200),
 ('Caldera',3.09,5.17,2.13,1.76,.42,1.13,1.36,.44,-1.19,-2.34,0xb42017),
 ('Voltage',3.4,5.46,2.31,1.95,.48,1.32,1.49,.77,-1.98,-2.48,0xbac0cc)]):
 ACTIVE=group(str(26+i)+' | '+name)
 P=mat('BodyPaint_'+name,paint,.49,.23,.7)
 L=l/2; W=w/2; A=wb/2; R=r+.072
 def X(z):return W*(.935+.062*math.exp(-((abs(z)-A)/.54)**2)-.055*(abs(z)/L)**10)
 def Y(z):return belt-(.19 if i==2 else .094)*max(0,(z-foot)/(L-foot))**2
 def lip(z):return r+sqrt(max(0,R*R-(abs(z)-A)**2)) if abs(abs(z)-A)<=R else .35
 zs=sorted(set(span(-L,L,99)+[s*(A+R*cos(t)) for s in (-1,1) for t in span(0,pi,32)]))
 for s in [-1,1]:
  rows=[]
  for z in zs:
   x=s*X(z);y=Y(z);b=lip(z)
   rows.append([(x*.947,b,z),(x*.987,b+.038,z),(x*.965,lerp(b,y,.37),z),(x*.991,y-.115,z),(x,y-.073,z),(x*.99,y-.04,z),(x*.922,y,z),(x*.81,y+.016,z),(x*.65,y+.012,z),(x*.51,y+.043,z),(0,y+.05,z)])
  panel('Swept shoulders',rows,P,True)
  for f in [-1,1]:
   arc=[]
   for t in span(0,pi,34):
    z=f*A+R*cos(t);y=r+R*sin(t)
    arc.append([(s*(X(z)+d),y+a*sin(t),z+a*cos(t)) for d,a in [(-.25,0),(.025,0),(.054,.023),(.053,.066),(-.04,.095)]])
   panel('Wide track flares',arc,CA,True)
   flatcurve('Arch bead',[q[2] for q in arc],.008,steel)
   for row in arc[3::5]:box('Arch bolt',row[3],(.015,.023,.023),steel,.005)
  box('Power step',(s*W*.915,.32,0),(.16,.105,wb-2*R),CA,.032)
  box('Machined step edge',(s*W*.994,.34,0),(.022,.03,wb-2*R-.05),steel,.01)
  for z in [-A+R+.06,-.14,A-R-.06]:
   flatcurve('Door seam',[(s*X(z)*m,y,z) for m,y in [(.99,.4),(.97,.68),(.996,belt-.1),(.967,belt)]],.008,SEAM)
   if z<0:box('Recess handle',(s*X(z+.18),belt-.13,z+.18),(.033,.047,.208),GR,.015)
  for j in range(5):box('Bonnet heat extractor',(s*.55,Y(A+.08*j)+.053,A+.08*j),(.31,.035,.044),CA,.012)
  flatcurve('Hood shut line',[(s*.75,Y(z)+.026,z) for z in span(foot,L,14)],.008,SEAM)
  for z in (foot,back):
   flatcurve('Pillar',[(s*.88*W,belt,z),(s*.75*W,h-.042,peak if z==foot else end)],.051,P)
  panel('Side glazing',[[(s*.888*W,belt,back),(s*.888*W,belt,foot)],[(s*.753*W,h-.044,end),(s*.753*W,h-.044,peak)]],glass)
  for q in ([.52] if i==1 else [.24,.6]):
   flatcurve('B pillar',[(s*.89*W,belt,lerp(back,foot,q)),(s*.755*W,h-.044,lerp(end,peak,q))],.046,CA)
  flatcurve('Satin window surround',[(s*.89*W,belt+.015,back),(s*.89*W,belt+.015,foot)],.014,steel)
  flatcurve('Mirror arm',[(s*.89*W,belt+.085,foot-.28),(s*1.073*W,belt+.16,foot-.28)],.036,CA)
  box('Mirror housing',(s*1.091*W,belt+.19,foot-.28),(.256,.15,.153),CA,.045)
  box('Mirror face',(s*1.091*W,belt+.19,foot-.36),(.213,.121,.018),mirror,.009)
  box('Mirror turn strip',(s*1.091*W,belt+.19,foot-.2),(.197,.019,.014),MK)
  box('Sport seat',(s*.42,belt+.09,-.37),(.49,.45,.22),seat,.09)
  box('Headrest',(s*.42,belt+.337,-.39),(.292,.17,.14),seat,.06)
  if i in [0,3]:flatcurve('Roof rail',[(s*.68*W,h+u,z) for z,u in [(peak,0),(peak-.15,.069),(end+.15,.069),(end,0)]],.032,GR)
  if i==1:box('Bed edge',(s*.895*W,belt+.04,-2.14),(.11,.119,1.61),CA,.036)
 for z,k in [(foot,peak),(back,end)]:
  panel('Panoramic glass', [[(u*W*lerp(.88,.75,t),lerp(belt+.032,h-.03,t)+.026*(1-u*u),lerp(z,k,t)) for u in span(-1,1,13)] for t in span(0,1,6)],glass,True)
 box('Roof',(0,h-.04,(peak+end)/2),(1.55*W,.097,peak-end+.1),P,.047)
 box('Panoramic panel',(0,h+.011,(peak+end)/2),(1.29*W,.018,peak-end-.32),GL,.008)
 box('Spoiler',(0,h-.037,end-.06),(1.59*W,.065,.24),CA,.03)
 box('Third brake light',(0,h-.056,end-.185),(.63,.026,.018),TL)
 box('Cabin floor',(0,belt+.068,(back+foot)/2),(W*1.72,.04,foot-back-.12),CA)
 flatcurve('Wheel',[(.414+.17*cos(a),belt+.155+.157*sin(a),foot-.59+.05*sin(a)) for a in span(0,2*pi,30)],.021,CA)
 box('Chassis',(0,.47,0),(w-.68,.24,l-.16),EC,.1)
 if i==1:
  for x in span(-.87,.87,18):box('Tonneau',(x,belt+.062,-2.135),(.094,.04,1.55),GR,.01)
 for f in (-1,1):
  y=Y(f*L)
  box('Fascia',(0,(y+.35)/2,f*(L-.065)),(X(f*L)*2,y-.32,.16),P,.065)
  box('Armour bumper',(0,.435,f*L),(w*.937,.24,.178),CA,.066)
  box('Skid plate',(0,.34,f*(L+.072)),(1.29,.109,.109),steel,.03)
  for x in span(-.47,.47,7):box('Guard vent',(x,.36,f*(L+.134)),(.102,.044,.016),EC)
  for s in [-1,1]:
   box('Recovery eye',(s*.782,.42,f*(L+.095)),(.12,.079,.085),MK,.025)
   box('Driving pod',(s*.82,.63,f*(L+.022)),(.24,.122,.04),EC,.017)
   box('Fog light',(s*.82,.644,f*(L+.045)),(.168,.038,.014),LE if f>0 else TL)
 box('Recessed grille',(0,.5*(Y(L)+.553),L+.026),(1.14,Y(L)-.551,.072),EC,.034)
 for j in range([8,15,10,6][i]):
  x=lerp(-.49,.49,j/([8,15,10,6][i]-1))
  box('Grille vertical',(x,(Y(L)+.55)/2,L+.064),(.044,Y(L)-.595,.035),steel if i==0 else GR,.014)
 for y in span(.6,Y(L)-.051,9):box('Mesh slat',(0,y,L+.052),(1.09,.012,.024),GR)
 for s in [-1,1]:
  y=Y(L)-.124
  box('Projector recess',(s*.755,y,L+.025),(.385,.232,.089),HG,.04)
  for x in [.631,.74,.844]:box('Matrix optic',(s*x,y,L+.071),(.084,.082,.022),LE,.009)
  flatcurve('DRL',[(s*x,y+dy,L+.083) for x,dy in [[.58,.094],[.912,.094],[.919,-.097],[.76 if i==2 else .58,-.097]]],.015,LE)
  box('Tail lens',(s*.805,belt-.22,-L-.023),(.306,.396,.078),HG,.03)
  for k in range(3):
   flatcurve('Light blade',[(s*x,belt-.077-.095*k-d,-L-.07) for x,d in [(.676,0),(.902,0),(.902,.076)]],.018,TL)
  if i!=3:
   for x in [.704,.861]:
    radial('Exhaust','z',(s*x,.287,-L),[(-.133,.067),(.08,.067)],steel,24)
    radial('Bore','z',(s*x,.287,-L),[(-.134,.055),(-.1,.055)],EC,24,True)
 if i>=2:box('Rear light ribbon',(0,belt-.1,-L-.047),(1.47,.038,.036),TL,.014)
 if i==3:box('Front LED bridge',(0,Y(L)-.03,L+.086),(1.18,.045,.027),LE,.012)
 if i==1:
  for x in [-.25,0,.25]:box('Clearance lamp',(x,h+.04,peak),(.09,.048,.086),MK,.02)
 for s in [-1,1]:flatcurve('V emblem',[(s*.096,.954,L+.099),(0,.817,L+.099)],.019,steel)
 if i==0:
  box('Tailgate trim',(0,1.156,-L-.044),(1.32,.073,.06),steel,.018)
  for s in [-1,1]:
   for j in range(4):box('Fender gill',(s*X(.813),1.086+j*.047,.813),(.036,.028,.26),GR,.009)
 if i==1:
  box('Desert grille',(0,.94,L+.108),(1.138,.54,.063),EC,.028)
  for y in span(.73,1.147,5):
   for x in span(-.49,.49,10):
    flatcurve('Hex mesh',[(x+.057*cos(a),y+.052*sin(a),L+.143) for a in span(0,2*pi,7)],.007,GR)
  for x in (-.24,0,.24):box('Grille beacon',(x,1.204,L+.122),(.107,.042,.057),MK,.011)
  for s in [-1,1]:
   flatcurve('Bed sport bar',[(s*.86,1.42,-2.28),(s*.86,1.991,-1.42),(s*.86,1.42,-1.42)],.056,GR)
   flatcurve('Bed brace',[(s*.86,1.42,-1.89),(s*.86,1.91,-1.42)],.034,steel)
  box('Tailgate insert',(0,1.028,-L-.037),(1.31,.278,.068),GR,.032)
  box('Tailgate pull',(0,1.172,-L-.083),(.35,.065,.054),CA,.016)
 if i==2:
  for s in [-1,1]:
   slab('Intake',[(s*x,y,L+.105) for x,y in [(.09,.578),(.82,.578),(.946,.805),(.572,.832),(.48,.927),(.22,.9)]],(0,0,-.062),EC)
   for j in range(4):flatcurve('Louvre',[(s*.26,.606+j*.048,L+.118),(s*.813,.606+j*.048,L+.118)],.012,GR)
   flatcurve('Blade DRL',[(s*x,y,L+.122) for x,y in [(.2,.934),(.551,.961),(.697,.89),(.924,.965)]],.018,LE)
   flatcurve('Diffuser strake',[(s*.85,.34,-L-.06),(s*.53,.509,-L-.125),(s*.16,.509,-L-.125)],.031,CA)
   flatcurve('Rear wing stay',[(s*.6,1.16,-2.344),(s*.6,1.37,-2.45)],.04,CA)
  box('GT rear wing',(0,1.393,-2.45),(2.02,.059,.22),CA,.026)
 if i==3:
  box('EV shield',(0,.921,L+.11),(1.885,.547,.075),P,.034)
  box('Lamp mask',(0,1.113,L+.16),(1.88,.163,.03),EC,.014)
  for x in span(-.888,.888,17):box('Pixel bar',(x,1.113,L+.183),(.084,.083,.026),LE,.012)
  for x in span(-.81,.81,13):box('Cooling channel',(x,.727,L+.155),(.066,.138,.032),CA,.015)
  for s in [-1,1]:
   box('Taillight panel',(s*.807,1.092,-L-.09),(.31,.404,.046),EC,.02)
   for x in [.737,.805,.873]:box('Vertical LED',(s*x,1.1,-L-.122),(.032,.308,.026),TL,.012)
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(O,'Heavy.blend'),compress=True)
 export('vx_car_%02d.glb'%(26+i),ACTIVE)
