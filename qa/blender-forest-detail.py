import bpy, math, random, sys, os, bmesh
from math import cos,sin,pi
from mathutils import Vector
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/vx11-trees'
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
import numpy as np
try:
  from pathlib import Path
except ImportError: pass

# Straight-alpha unlit albedo atlas; Blender PBR lights each individual spray at runtime.
N=448
TEX=np.zeros((2*N,4*N,4),dtype=np.float32)
def raster(tile,x0,y0,x1,y1,width,base,kind=0,seed=0):
  rc=np.random.default_rng(seed%4294967296)
  pad=int(width+3);xa=max(0,int(min(x0,x1)-pad));xb=min(N,int(max(x0,x1)+pad+1))
  ya=max(0,int(min(y0,y1)-pad));yb=min(N,int(max(y0,y1)+pad+1))
  if xb<=xa or yb<=ya:return
  yy,xx=np.mgrid[ya:yb,xa:xb];dx=x1-x0;dy=y1-y0;length=max(1,math.hypot(dx,dy))
  t=((xx-x0)*dx+(yy-y0)*dy)/(length*length)
  u=((xx-x0)*dy-(yy-y0)*dx)/length
  v=np.clip(t,0,1)
  d=np.sqrt(u*u+((t-v)*length)**2)
  if kind==1: # Leaf blade, asymmetric petiole, sharp apex, finely serrated edge
    w=width*(np.sin(pi*v)**.68)*(.96+.04*np.cos(v*65))+.28
    vein=np.exp(-np.abs(u)*1.7)*.22
    rays=.045*np.cos(v*42+np.abs(u)*.70)*np.exp(-np.abs(u)*.16)
  elif kind==2:
    w=width*(1-.72*v);vein=0;rays=0
  else:
    w=width*(1-.60*v);vein=.13*np.exp(-np.abs(u));rays=0
  a=np.clip(w+.57-d,0,1)
  sub=tile[ya:yb,xa:xb];use=(a>sub[:,:,3]*.83)&(a>.02)
  grain=.94+.10*rc.random(a.shape)
  grad=(grain+vein+rays-.07*u/max(width,1))*(.95+.10*v)
  for k in range(3): sub[:,:,k][use]=np.clip((base[k]*grad)[use],0,1)
  sub[:,:,3]=np.maximum(sub[:,:,3],a)

foliage_colors=[(.23,.38,.20),(.27,.38,.17),(.23,.37,.31),(.39,.45,.19),
  (.37,.54,.23),(.43,.57,.22),(.23,.41,.25),(.29,.47,.20)]
for i in range(8):
  ri=random.Random(27179+i*1985)
  ci,ro=i%4,i//4;tile=TEX[ro*N:(ro+1)*N,ci*N:(ci+1)*N]
  base=foliage_colors[i]
  # Many distinct side shoots and soft bends form one sparse botanical spray, not a solid cutout.
  x0,y0=25,219
  main=[(25,219),(103,222),(187,214),(272,223),(367,234),(421,219)]
  stem=(.34,.28,.16) if i in (4,5,7) else (.24,.27,.15)
  for j in range(len(main)-1):raster(tile,*main[j],*main[j+1],max(1.1,3.0-.36*j),stem,0,j+i*40)
  for j in range(25 if i not in (4,5) else 15):
    t=.14+.815*j/(24 if i not in (4,5) else 14)
    sx=25+392*t;sy=222+6*sin(9*t)
    for side in (-1,1):
      # Alternate nested leaflets and branchlets, broader toward the middle and lighter at tips.
      shift=ri.uniform(-4,4);sy0=sy+shift;cx=sx+ri.uniform(6,45)*(1-t*.6)
      extent=(37+ri.uniform(53,144)*(sin(pi*t)**.78))*(1 if i not in (1,7) else 1.13)
      cy=sy0+side*extent
      if i==7: cx+=24
      raster(tile,sx,sy0,cx,cy,ri.uniform(.9,2.2),stem,0,j*2+i*70+side)
      if i in (4,5):
        count=3 if i==4 else 4
        for n in range(count):
          f=(n+1)/(count+1);xx=sx+(cx-sx)*f;yy=sy0+(cy-sy0)*f
          sgn=1 if n%2 else -1
          vx=sgn*ri.uniform(14,39);vy=side*ri.uniform(9,30)
          tint=ri.uniform(.74,1.27);c=tuple(v*tint for v in base)
          raster(tile,xx,yy,xx+vx,yy+vy,ri.uniform(5,11),c,1,j*90+n*3+11)
        raster(tile,cx,cy,cx+ri.uniform(-12,10),cy+side*ri.uniform(15,26),ri.uniform(6,10),base,1,j+421)
      else:
        # Individual tapered conifer needles (or palm strips) survive close-up and balance leaf density.
        count=16 if i!=7 else 11
        for n in range(count):
          f=.15+.85*n/count;xx=sx+(cx-sx)*f;yy=sy0+(cy-sy0)*f
          for k in (-1,1):
            vx=k*ri.uniform(5,26)*(1-f*.35);vy=side*ri.uniform(1,19)*(1-f*.37)
            tint=ri.uniform(.61,1.23);c=tuple(v*tint for v in base)
            raster(tile,xx,yy,xx+vx,yy+vy,ri.uniform(.75,1.9)*(1.35 if i in (6,7) else 1),c,2,8307+j*139+n*3+k)
def bake_image(name,data):
  h,w,_=data.shape
  tmp=bpy.data.images.new(name,width=w,height=h,alpha=True)
  tmp.colorspace_settings.name='sRGB'
  tmp.pixels.foreach_set(data.reshape(-1))
  tmp.filepath_raw=os.path.join(OUT,name+'.png');tmp.file_format='PNG';tmp.save()
  pf=tmp.filepath_raw;bpy.data.images.remove(tmp)
  im=bpy.data.images.load(pf,check_existing=True);im.name=name;im.pack();return im

# Modeled bark is supplemented by lengthwise grooves in a compact tiling texture.
# The original branch color attributes still distinguish white birch, pale aspen and dark fir.
yy,xx=np.mgrid[0:512,0:512];x=xx/512;y=yy/512
rng=np.random.default_rng(287)
warp=.015*np.sin(y*64)+.020*np.sin(y*19+x*19)+.009*np.cos(y*181+x*23)
n=np.ones_like(x)
for f,p,w in [(17,0,.10),(31,8,.08),(53,6,.087),(85,9,.074),(163,3,.07),(229,5,.04)]:
  n+=w*np.sin((x+warp)*pi*2*f+p)
crack=np.maximum(0,np.cos((x+warp*.46)*2*pi*37+1.4*np.sin(44*y)))**18
n=(n-.45*crack+.12*(rng.random(x.shape)-.5))*0.76
BAR=np.empty((512,512,4),dtype=np.float32)
for k in range(3):BAR[:,:,k]=np.clip(n,.19,1)
BAR[:,:,3]=1
# Optional approved 2x2 image-generator reference maps, sampled into one mip-safe atlas.
needle_path=os.environ.get('VX_NEEDLE_ATLAS','');broad_path=os.environ.get('VX_LEAF_ATLAS','')
if needle_path and broad_path and os.path.isfile(needle_path) and os.path.isfile(broad_path):
  for ro,pth in enumerate((needle_path,broad_path)):
    raw=bpy.data.images.load(pth,check_existing=True)
    W,H=map(int,raw.size)
    pixels=np.empty(W*H*4,dtype=np.float32);raw.pixels.foreach_get(pixels);pixels=pixels.reshape(H,W,4)
    # Raster cells TL/TR/BL/BR. Blender has bottom-up row layout.
    for i in range(4):
      by=0 if i>=2 else H//2;bx=(i%2)*(W//2)
      cell=pixels[by:by+H//2,bx:bx+W//2]
      ys,xs=np.where(cell[:,:,3]>.32)
      if len(ys)<100 or len(ys)>cell.shape[0]*cell.shape[1]*.92:
        print("Atlas cell alpha invalid; using generated separate botanical raster",ro,i,flush=True);continue
      cell=cell[max(0,ys.min()-2):ys.max()+3,max(0,xs.min()-2):xs.max()+3]
      # Fit one entire spray into its padded slot. The left stem/branch origin maps toward tree joint.
      h,w=cell.shape[:2];margin=9
      ysamp=np.linspace(0,h-1,N-2*margin).astype(int)
      xsamp=np.linspace(0,w-1,N-2*margin).astype(int)
      t=np.zeros((N,N,4),dtype=np.float32)
      t[margin:-margin,margin:-margin]=cell[ysamp[:,None],xsamp[None,:]]
      # Keep enough transparency/color bleed around opaque needles for minification.
      TEX[ro*N:(ro+1)*N,i*N:(i+1)*N]=t
    bpy.data.images.remove(raw)
leaf_tex=bake_image('vx11_foliage_atlas',TEX)
bark_path=os.environ.get('VX_BARK_PATH','')
bark_img=bpy.data.images.load(bark_path,check_existing=True) if bark_path and os.path.isfile(bark_path) else bake_image('vx11_forest_bark',BAR)
bark_img.pack()

def make_pbr(name,target,alpha=False):
  m=bpy.data.materials.new(name)
  m.use_nodes=True
  nd=m.node_tree.nodes;ps=nd.get('Principled BSDF');links=m.node_tree.links
  ps.inputs['Roughness'].default_value=.94
  ps.inputs['Specular IOR Level'].default_value=.26 if alpha else .21
  tex=nd.new('ShaderNodeTexImage');tex.image=target
  tex.interpolation='Linear'
  if alpha:
    m.use_backface_culling=False
    # A glTF Alpha Clip graph: compare the texture alpha to .5,
    # recognized by Blender's glTF exporter for MASK instead of BLEND.
    cutoff=nd.new('ShaderNodeMath');cutoff.operation='GREATER_THAN'
    cutoff.inputs[1].default_value=.43
    links.new(tex.outputs['Alpha'],cutoff.inputs[0]);links.new(cutoff.outputs[0],ps.inputs['Alpha'])
    links.new(tex.outputs['Color'],ps.inputs['Base Color'])
  else:
    co=nd.new('ShaderNodeVertexColor');co.layer_name='COLOR_0'
    mix=nd.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.82
    links.new(co.outputs['Color'],mix.inputs[1]);links.new(tex.outputs['Color'],mix.inputs[2]);links.new(mix.outputs[0],ps.inputs['Base Color'])
  return m
mat=make_pbr("Forest | tiled bark and species tint",bark_img)
leafmat=make_pbr("Forest | individual foliage spray alpha atlas",leaf_tex,True)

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
    self.r=random.Random(seed);self.v=[];self.f=[];self.c=[];self.uv=[];self.mi=[];self.kind=0
  def add(self,vs,fs,c,var=.17,light=False,uvs=None,mi=0):
    b=len(self.v);self.v.extend(vs)
    for k,f in enumerate(fs):
      self.f.append(tuple(b+i for i in f))
      avg=sum(vs[i][2] for i in f)/len(f);fac=self.r.uniform(1-var,1+var)
      if light:fac*=.84+min(avg,1)*.28
      self.c.append((*shade(c,fac),1));self.mi.append(mi)
      self.uv.append(uvs[k] if uvs is not None else [(0,0)]*len(f))
  def tube(self,points,rs,c,n=6,twist=0):
    vs=[]; V=[0]; off=self.r.uniform(0,1)
    for i,p in enumerate(points):
      p=Vector(p);a=Vector(points[max(0,i-1)]);b=Vector(points[min(len(points)-1,i+1)])
      w=(b-a).normalized();u=w.cross(Vector((0,0,1) if abs(w.z)<.89 else (1,0,0))).normalized();v=w.cross(u).normalized()
      for j in range(n):
        t=j*2*pi/n+twist
        radial=1+.06*sin(t*3+.8+i*.66)+.04*cos(t*5-.4)
        vs.append(p+rs[i]*radial*(cos(t)*u+sin(t)*v))
      if i>0:V.append(V[-1]+(p-Vector(points[i-1])).length*3.6)
    fs=[];uv=[]
    fs.append(tuple(reversed(range(n))));uv.append([(0,0)]*n)
    for ring in range(len(points)-1):
      for j in range(n):
        q=(j+1)%n;a,b=(j/n)+off,((j+1)/n)+off
        fs.append((ring*n+j,ring*n+q,(ring+1)*n+q,(ring+1)*n+j))
        uv.append([(a,V[ring]),(b,V[ring]),(b,V[ring+1]),(a,V[ring+1])])
    fs.append(tuple(range(len(vs)-n,len(vs))));uv.append([(0,0)]*n)
    self.add(vs,fs,c,.13,True,uv)
  def card(self,base,axis,right,width,reverse=False):
    c,r=self.kind%4,self.kind//4
    U,V=c*.25,r*.5
    uv0=[(U+.001,V+.004),(U+.001,V+.496),(U+.125,V+.004),(U+.125,V+.496),(U+.249,V+.004),(U+.249,V+.496)]
    if reverse:uv0=[(x,V+.5-y+V) for x,y in uv0]
    base=Vector(base);axis=Vector(axis);R=Vector(right)*width
    mid=base+axis*.50;end=base+axis
    bend=axis.cross(R).normalized()*(axis.length*.085)
    pts=[base-R*.56,base+R*.56,mid-R+bend,mid+R+bend,end-R*.63,end+R*.63]
    faces=[(0,1,3),(0,3,2),(2,3,5),(2,5,4)]
    self.add(pts,faces,(1,1,1),0,False,[[uv0[i] for i in f] for f in faces],1)
  def tuft(self,p,s,c,n=7,a=0,profile='leaf'):
    # Clusters spread on many curved branches. Each cluster combines tilted sprays
    # and only tiny distant gaps, not a solid geometric mass or a whole-tree card.
    x,y,z=p;rx,ry,rz=s;K=self.kind
    count=8 if profile=='needle' else 6
    if K in (1,3,6):count=8
    for j in range(count):
      angle=a+j*(2*pi/count)+self.r.uniform(-.44,.44)
      u=Vector((cos(angle),sin(angle),0));w=Vector((-sin(angle),cos(angle),0))
      tilt=self.r.uniform(-.49,.54)
      if K in (2,6):tilt-=.11
      lift=self.r.uniform(-.35,.24)*(rz*1.1)
      center=Vector((x,y,z+lift))
      length=rx*self.r.uniform(1.23,1.83)
      axis=u*length+Vector((0,0,lift+tilt*rz))
      # Face normals point through distinct angles, giving surviving foliage when seen edge-on.
      roll=self.r.uniform(.27,1.27)
      if j%2:roll=-roll
      right=math.cos(roll)*w+Vector((0,0,math.sin(roll)))
      width=ry*self.r.uniform(.69,1.04)
      base=center-axis*self.r.uniform(.65,.87)
      self.card(base,axis,right,width,j%2==1)
  def export_mesh(self,name):
    mesh=bpy.data.meshes.new(name+'_Mesh');mesh.from_pydata(self.v,[],self.f);mesh.update()
    mesh.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='CORNER')
    mesh.uv_layers.new(name='UVMap')
    color=mesh.color_attributes['COLOR_0']
    mesh.color_attributes.active_color=color
    uv=mesh.uv_layers['UVMap'].uv
    mesh.materials.append(mat);mesh.materials.append(leafmat)
    for k,poly in enumerate(mesh.polygons):
      poly.material_index=self.mi[k]
      # Smooth the lengthwise wood without taking the geometric planes out of masking.
      poly.use_smooth=self.mi[k]==0
      for ix,j in enumerate(poly.loop_indices):
        color.data[j].color=self.c[k]
        uv[j].vector=self.uv[k][ix]
    if mesh.validate(clean_customdata=False): print('Repaired',name,flush=True)
    mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    return ob

def evergreen(m,kind,bark,colors):
    r=m.r
    config={
      # radius, tiers, bottom, tip-start, droop, crown taper, trunk lean
      0:(.229,8,.20,.94,-.012,1.03,-.012),
      1:(.159,4,.47,.89,.038,.63,.028),
      2:(.199,8,.20,.94,-.052,.93,-.016),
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
        m.tube([(cx(h),0,h-.011),mid,((mid[0]+end[0])*.5,(mid[1]+end[1])*.5,h+dz*.94),end],[.009*(1-u*.65),.0055,.0038,.0014],bark,5)
        # The outer cedar sprays flatten into shelves, while the spruce points hang down.
        zscale= .041 if kind==6 else .051 if kind in (2,3) else .064
        zscale*=1-u*.55
        for jj,p in enumerate((.42,.82) if i<4 else (.70,)):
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

def shed_color(c):return shade(c,1.36)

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
      for j in range(5):
        f=.08+.18*j; axis=pos(f+.21)-pos(f)
        m.card(pos(f),axis,cross+Vector((0,0,(-1)**j*.38)),.049*(1-.4*f),j%2==0)
      for j in range(1,9):
        s=j/9; center=pos(s)
        w=.060*(sin(pi*s)**.72)
        for side in (-1,1):
          tip=center+cross*(side*w)+direction*(.026+.018*s)+Vector((0,0,-w*.62))
          m.add([center,pos(s+.080),tip,center.lerp(tip,.50)+Vector((0,0,.006))],[(0,3,1),(1,3,2)],shed_color(colors[(i+j)%3]),.16,True)
    # Frond leaflet cards should be visible from the ground as well as above.
    mat.use_backface_culling=False

def transform_normalize(ob):
  sz=max(v.co.z for v in ob.data.vertices)
  for v in ob.data.vertices: v.co.z/=sz

assets=[]
for i,name in enumerate(species):
  bark,pal=palette[i];bark=rgb(bark);cols=list(map(rgb,pal))
  m=Model(1878+i*661);m.kind=i
  if i in (4,5): hardwood(m,i,bark,cols)
  elif i==7:palm(m,bark,cols)
  else:evergreen(m,i,bark,cols)
  ob=m.export_mesh('Tree_'+str(i))
  ob['species']=name;ob['origin']='Blender Z-up input; GLB +Y-up export with ground origin'
  transform_normalize(ob)
  assets.append(ob)
  ob.data.calc_loop_triangles()
  print('SPECIES',i,name,'verts',len(ob.data.vertices),'tris',len(ob.data.loop_triangles),'radius',round(max(math.hypot(v.co.x,v.co.y) for v in ob.data.vertices),3),flush=True)

for i,ob in enumerate(assets):
  ob.location=((i-3.5)*.74,0,0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'vx_forest_detail.blend'))
bpy.ops.object.select_all(action='DESELECT')
for ob in assets: 
  ob.location=(0,0,0);ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'vx_forest_detail.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_attributes=False)
if os.environ.get('VX_NO_RENDER'): sys.stdout.flush(); os._exit(0)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=False
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006))
ground=bpy.context.object
gm=bpy.data.materials.new('Display | slate floor');gm.diffuse_color=(.10,.125,.143,1);ground.data.materials.append(gm)
for i,ob in enumerate(assets): ob.location=((i-3.5)*.68,0,0)
bpy.ops.object.camera_add(location=(.2,-6,2.14));camera=bpy.context.object
camera.rotation_euler=(Vector((0,0,.46))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=5.88;scene.camera=camera
bpy.ops.object.light_add(type='AREA',location=(-3,-3,6));key=bpy.context.object;key.data.energy=540;key.data.shape='DISK';key.data.size=6
key.rotation_euler=(-key.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA',location=(2,2,3));rim=bpy.context.object;rim.data.energy=210;rim.data.size=4
rim.rotation_euler=(-rim.location).to_track_quat('-Z','Y').to_euler()
scene.world.color=(.28,.28,.28)
scene.render.resolution_x=1680;scene.render.resolution_y=505;scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(OUT,'vx_forest_detail_render.png')
bpy.ops.render.render(write_still=True)

# Close view shows the native mesh around the branches and individual needle/leaf transparencies.
for ob in assets:
  ob.hide_render=(ob.name!='Tree_2' and ob.name!='Tree_4')
assets[2].location=(-.36,0,0);assets[4].location=(.36,0,0)
camera.location=(.1,-2.7,1.31)
camera.rotation_euler=(Vector((0,0,.61))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.ortho_scale=1.68
scene.render.resolution_x=1440;scene.render.resolution_y=1000
scene.render.filepath=os.path.join(OUT,'vx_forest_detail_close.png')
bpy.ops.render.render(write_still=True)
