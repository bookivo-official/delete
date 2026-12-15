"""Velocity X mountain sculpt and material source. Run under Blender 4.x."""
import bpy, sys, json, math
from pathlib import Path
from mathutils import Vector, kdtree, noise

def sat(x):
    return max(0.0, min(1.0, x))
def smooth(a, b, x):
    t = sat((x - a) / (b - a))
    return t * t * (3 - 2 * t)
def lerp(a,b,t):
    return a + (b-a)*t
def mix(a,b,t):
    return tuple(lerp(x,y,t) for x,y in zip(a,b))
def linear(rgb):
    return tuple(((x / 255 + .055) / 1.055) ** 2.4 if x > 10.3 else x / (255 * 12.92) for x in rgb)
def field(x,z,scale, phase):
    return noise.noise(Vector((x / scale, z / scale, phase)), noise_basis='PERLIN_ORIGINAL')

def create(root, name, cold):
    raw = json.loads((root/(name+'.foundation.json')).read_text())
    source = list(zip(*[iter(raw['position'])]*3))
    road = kdtree.KDTree(len(raw['road']))
    for i,(x,y,z) in enumerate(raw['road']):
        road.insert((x,z,0),i)
    road.balance()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    step = abs(source[1][0]-source[0][0])
    side = raw['cells']+1
    clay = []
    protection = []
    geom_noise = []
    # Chisel downhill flutes into the existing elevation rather than raise
    # slopes. The protected road corridor retains its exact control vertices.
    for x,y,z in source:
        _,_,d = road.find((x,z,0))
        local = smooth(37, 112, d)
        rim = min((x-source[0][0])/(step*side),(source[side-1][0]-x)/(step*side),
                  (z-source[0][2])/(step*side),(source[-1][2]-z)/(step*side))
        local *= smooth(.01,.083,rim)
        a = (x*(.63 if cold else .85) + z*(.78 if cold else -.53))
        b = (-x*(.78 if cold else -.53) + z*(.63 if cold else .85))
        broad = field(a,b,105,7.3 if cold else 4.5)
        splinters = field(a,b*.39,39,2.7)
        grain = field(x,z,22,8.7)
        flute = smooth(.29,.80,abs(math.sin(a/(34 if cold else 39)+1.8*broad+.7*splinters)))
        shelf = smooth(.32,.87,abs(math.sin((y+b*.113)/13.4+1.9*broad)))
        ridge = (.57*flute+.26*shelf+.17*grain) * (19.6 if cold else 13.1)
        cut = local * max(0,ridge) * (.35+.65*smooth(1,83,y))
        clay.append(y-cut)
        protection.append(d)
        geom_noise.append((broad,splinters,grain,shelf))
    # Maintain continuity even across the sharpest carved flakes. Lowering
    # cannot introduce intersecting road geometry. Protected heights are exact.
    rise = step*1.58
    for i in range(len(clay)):
        if protection[i] <= 37:
            continue
        if i%side: clay[i] = min(clay[i], clay[i-1]+rise)
        if i>=side: clay[i] = min(clay[i], clay[i-side]+rise)
    for i in range(len(clay)-1,-1,-1):
        if protection[i] <= 37:
            continue
        if (i+1)%side: clay[i] = min(clay[i], clay[i+1]+rise)
        if i+side<len(clay): clay[i] = min(clay[i], clay[i+side]+rise)
    # Blender Z-up coordinates. glTF +Y-up export restores exact world x,z.
    verts=[(x,-z,clay[i]) for i,(x,y,z) in enumerate(source)]
    faces=[]
    for iz in range(side-1):
        for ix in range(side-1):
            a=iz*side+ix
            b=a+side
            faces.extend(((a,b,a+1),(b,b+1,a+1)))
    mesh=bpy.data.meshes.new(name+' sculpt | erosion and exposed strata')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    terrain=bpy.data.objects.new('Blender '+name.capitalize()+' mountain',mesh)
    bpy.context.collection.objects.link(terrain)
    terrain['vx_route']=6 if cold else 2
    terrain['vx_grid']=side
    terrain['vx_authoring']='Four erosion layers sculpted onto authored racing terrain; road heights protected'
    for p in mesh.polygons:
        p.use_smooth=True
    uv=mesh.uv_layers.new(name='World stone coordinates')
    uvbase=raw['uv']
    for loop in mesh.loops:
        i=loop.vertex_index
        uv.data[loop.index].uv=(uvbase[2*i],1-uvbase[2*i+1])
    mat=bpy.data.materials.new('Himalayan slate and old snow' if cold else 'Alpine grass and pale limestone')
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(1,1,1,1)
    bsdf.inputs['Roughness'].default_value=.98
    attr=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Geology'
    mat.node_tree.links.new(attr.outputs['Color'],bsdf.inputs['Base Color'])
    mesh.materials.append(mat)
    colors=mesh.color_attributes.new(name='Geology',type='FLOAT_COLOR',domain='POINT')
    mesh.color_attributes.active_color=colors
    top = linear((143,155,161) if cold else (111,133,87))
    dark = linear((53,66,65) if cold else (53,73,49))
    stone = linear((112,121,129) if cold else (124,115,97))
    lichen = linear((89,111,92) if cold else (97,110,74))
    snow = linear((196,209,211) if cold else (183,191,179))
    for v in mesh.vertices:
        i=v.index
        x,z,y=v.co.x,-v.co.y,v.co.z
        broad,splinters,grain,shelf=geom_noise[i]
        slope=1-max(0,v.normal.z)
        slope += (splinters + grain*.5)*.11
        snow_cover=(1-smooth(.15,.47,slope))*smooth(61 if cold else 108,116 if cold else 151,y+broad*25)
        grassy=smooth(-.28,.35,broad+grain*.35)
        rocky=smooth(.095,.47,slope+.078*shelf)
        material=mix(mix(dark,top,grassy),stone,rocky)
        material=mix(material,lichen,.22*smooth(.22,.67,grain+splinters*.36))
        material=mix(material,snow,snow_cover*(.67 if cold else .49))
        vein=.88+.18*smooth(.06,.91,shelf*.65+grain*.35)
        colors.data[i].color=(*(c*vein for c in material),1)
    bpy.context.view_layer.objects.active=terrain
    terrain.select_set(True)
    max_change=max(y-clay[i] for i,(_,y,_) in enumerate(source))
    max_slope=max(abs(clay[i]-clay[j])/step for i in range(len(clay))
                  for j in ([i+1] if (i+1)%side else [])+([i+side] if i+side<len(clay) else []))
    assert all(clay[i]<=y+1e-6 for i,(_,y,_) in enumerate(source))
    assert all(abs(clay[i]-y)<1e-6 for i,(_,y,_) in enumerate(source) if protection[i]<=37)
    assert min(p.normal.z for p in mesh.polygons)>.22
    print(name, 'triangles', len(faces), 'deepest sculpt', max_change, 'edge slope', max_slope,
          'minimum upward facing normal', min(p.normal.z for p in mesh.polygons))
    target=root/('vx_mountain_'+name)
    bpy.ops.export_scene.gltf(filepath=str(target)+'.glb',export_format='GLB',use_selection=True,export_extras=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(target)+'.blend',compress=True)

root=Path(sys.argv[sys.argv.index('--')+1])
low = '_low' if '--low' in sys.argv else ''
create(root,'alpine'+low,False)
create(root,'himalaya'+low,True)
