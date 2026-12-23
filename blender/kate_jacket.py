import bpy, bmesh, math, re
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/wait-wut-studio/public/models/characters/character-kate.glb')
O=bpy.data.objects
arm=[o for o in O if o.type=='ARMATURE'][0]; arm.data.pose_position='REST'
for o in O: print(o.name,o.type,[round(x,3) for x in o.scale],[round(x,3) for x in o.dimensions], o.parent.name if o.parent else None)
body=[o for o in O if re.search('Body',o.name) and o.type=='MESH'][0]; shirt=[o for o in O if re.search('Shirt',o.name) and o.type=='MESH'][0]
print('mw',body.matrix_world, len(body.data.vertices))
def dup(o):
    n=o.copy(); n.data=o.data.copy(); bpy.context.collection.objects.link(n)
    for m in list(n.modifiers): n.modifiers.remove(m)
    return n
def keep(o,bones,thr):
    idx={g.index for g in o.vertex_groups if re.search(bones,g.name)}
    bm=bmesh.new(); bm.from_mesh(o.data); L=bm.verts.layers.deform.active
    bad=[v for v in bm.verts if sum(w for k,w in v[L].items() if k in idx)<thr]
    bmesh.ops.delete(bm,geom=bad,context='VERTS'); bm.to_mesh(o.data); bm.free()
b2=dup(body); keep(b2,r'ForeArm$|Arm$|Spine|Shoulder|Hips',0.5); s2=dup(shirt)
src=dup(body); src2=dup(shirt)  # weight sources
sc=[o for o in O if o.name==shirt.name][0]
# work in shirt-local units
xs=[v.co for v in shirt.data.vertices]; mn=Vector([min(c[i] for c in xs) for i in range(3)]); mx=Vector([max(c[i] for c in xs) for i in range(3)]); print('shirt box',mn,mx)
up=max(range(3),key=lambda i:0 if i==0 else (mx-mn)[i]); H=(mx-mn)[up]; unit=H/0.62; print('up axis',up,'unit',unit)
bpy.ops.object.select_all(action='DESELECT'); s2.select_set(True); b2.select_set(True); bpy.context.view_layer.objects.active=s2; bpy.ops.object.join(); j=s2
def mod(t,**k):
    m=j.modifiers.new(t,t)
    for a,b in k.items(): setattr(m,a,b)
    bpy.context.view_layer.objects.active=j
    with bpy.context.temp_override(object=j,active_object=j): bpy.ops.object.modifier_apply(modifier=m.name)
mod('SOLIDIFY',thickness=0.03*unit,offset=1.0)
mod('REMESH',mode='VOXEL',voxel_size=0.009*unit)
# keep only the biggest outer shell
bm=bmesh.new(); bm.from_mesh(j.data); seen=set(); isl=[]
for v in bm.verts:
    if v in seen: continue
    st=[v]; seen.add(v); g=[]
    while st:
        a=st.pop(); g.append(a)
        for e in a.link_edges:
            b=e.other_vert(a)
            if b not in seen: seen.add(b); st.append(b)
    isl.append(g)
isl.sort(key=len,reverse=True); print('islands',[len(i) for i in isl][:6])
for g in isl[1:]: bmesh.ops.delete(bm,geom=g,context='VERTS')
bm.to_mesh(j.data); bm.free()
mod('SMOOTH',factor=0.5,iterations=14)
mod('DECIMATE',ratio=min(1,26000/len(j.data.polygons)))
mod('SMOOTH',factor=0.5,iterations=6)
# weights from the real clothes and skin
j.vertex_groups.clear()
bpy.ops.object.select_all(action='DESELECT'); src.select_set(True); src2.select_set(True); bpy.context.view_layer.objects.active=src; bpy.ops.object.join()
names=[g.name for g in src.vertex_groups]
for n in names: j.vertex_groups.new(name=n)
m=j.modifiers.new('dt','DATA_TRANSFER'); m.object=src; m.use_vert_data=True; m.data_types_verts={'VGROUP_WEIGHTS'}; m.vert_mapping='POLYINTERP_NEAREST'; m.layers_vgroup_select_src='ALL'; m.layers_vgroup_select_dst='NAME'
with bpy.context.temp_override(object=j,active_object=j): bpy.ops.object.modifier_apply(modifier='dt')
# smooth weights over neighbours
bm=bmesh.new(); bm.from_mesh(j.data); L=bm.verts.layers.deform.verify(); bm.verts.ensure_lookup_table()
W=[dict(v[L].items()) for v in bm.verts]
for _ in range(8):
    N=[]
    for v in bm.verts:
        d={}; nb=[e.other_vert(v).index for e in v.link_edges]+[v.index]*2
        for i in nb:
            for k,w in W[i].items(): d[k]=d.get(k,0)+w/len(nb)
        N.append(d)
    W=N
# quilting: seams run round the body and round the sleeves, sharp grooves with full pillows between
bone=lambda n:[i for i,g in enumerate(j.vertex_groups) if re.search(n,g.name)]
A=set(bone(r'(Arm|ForeArm|Hand)$')); FA=set(bone('ForeArm$|Hand')); HD=set(bone('Hand')); HE=set(bone('Head|Neck')); LG=set(bone('UpLeg|Leg$'))
bm.normal_update(); nm=[v.normal.copy() for v in bm.verts]; cx=(mn[0]+mx[0])/2
for v in bm.verts:
    w=W[v.index]; a=sum(x for k,x in w.items() if k in A); X=abs(v.co[0]-cx)/unit; Y=(v.co[up])/unit
    a=1/(1+math.exp(-(a-0.5)*14)); q=lambda t:abs(math.sin(math.pi*t/0.085))**0.45
    v.co+=nm[v.index]*unit*(0.012*(q(Y)*(1-a)+q(X)*a)-0.004)
for v in bm.verts:
    w=sorted(W[v.index].items(),key=lambda t:-t[1])[:4]; t=sum(x for _,x in w) or 1; v[L].clear()
    for k,x in w: v[L][k]=x/t
kill=[v for v in bm.verts if sum(x for k,x in W[v.index].items() if k in HD)>0.4 or sum(x for k,x in W[v.index].items() if k in HE)>0.75]
bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(j.data); bm.free()
j.name='Jacket'; j.data.polygons.foreach_set('use_smooth',[True]*len(j.data.polygons))
for c in list(j.data.color_attributes): j.data.color_attributes.remove(c)
while j.data.uv_layers: j.data.uv_layers.remove(j.data.uv_layers[0])
j.data.materials.clear(); mt=bpy.data.materials.new('Jacket'); j.data.materials.append(mt)
if j.data.has_custom_normals:
    with bpy.context.temp_override(object=j,active_object=j,mesh=j.data): bpy.ops.mesh.customdata_custom_splitnormals_clear()
for o in list(bpy.data.objects):
    if o.type=='MESH' and o is not j: bpy.data.objects.remove(o,do_unlink=True)
m=j.modifiers.new('Armature','ARMATURE'); m.object=arm
print('final',len(j.data.vertices),len(j.data.polygons),j.parent.name if j.parent else None,[round(x,4) for x in j.scale])
xs=[v.co for v in j.data.vertices]; print([round(min(c[i] for c in xs),3) for i in range(3)],[round(max(c[i] for c in xs),3) for i in range(3)])
bpy.ops.export_scene.gltf(filepath='/home/claude/wait-wut-studio/public/models/characters/kate-jacket.glb',export_format='GLB',export_animations=False,export_yup=True,export_apply=False)
