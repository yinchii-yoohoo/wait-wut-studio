import numpy as np, trimesh, fast_simplification as fs
from skimage import measure; from scipy import ndimage as nd
z=np.load('skin.npz'); v=z['v']; f=z['f']
zz=v[:,2]; K=[1000,1120,1240,1330,1395,1440,1481,1520]           # original heights (mm)
dy=np.interp(zz,K,[64,61.6,57.3,58.9,63.2,64,69,69]); dz=np.interp(zz,K,[-79.5,-80.9,-79.3,-78.8,-80.7,-88.2,-91.5,-91.5]); dx=np.interp(zz,K,[1.4,.7,1.9,1.4,1.4,-.2,-.4,0])
k=np.interp(zz,[1450,1530],[1,1.056])
x=v[:,0]+dx; y=zz+dy; q=-v[:,1]+dz; cy,cz=1625.,8.      # the head is 5.6 % bigger in the other set: grow it about its middle
p=np.stack([x*k,(y-cy)*k+cy,(q-cz)*k+cz],1)*.001
H=.0018; lo=np.array([-.27,.93,-.20]); hi=np.array([.27,1.76,.20]); D=np.ceil((hi-lo)/H).astype(int); print(D)
keep=((p[f]>lo)&(p[f]<hi)).all((1,2)); t=p[f[keep]]; print(len(t))
g=np.zeros(D,bool)
# sample every triangle densely
e=np.max(np.linalg.norm(np.stack([t[:,1]-t[:,0],t[:,2]-t[:,1],t[:,0]-t[:,2]]),axis=2),0); n=np.clip(np.ceil(e/(H*.6)).astype(int),1,12)
for k in np.unique(n):
    q=t[n==k]
    for i in range(k+1):
        for j in range(k+1-i):
            a=i/k; b=j/k; s=q[:,0]*(1-a-b)+q[:,1]*a+q[:,2]*b; c=((s-lo)/H).astype(int); c=c[((c>=0)&(c<D)).all(1)]; g[c[:,0],c[:,1],c[:,2]]=True
g=nd.binary_dilation(g,iterations=2)       # close pinholes
out=~g; lab,_=nd.label(out); ids=np.unique(np.concatenate([lab[0].ravel(),lab[-1].ravel(),lab[:,-1].ravel(),lab[:,:,0].ravel(),lab[:,:,-1].ravel()])); ids=ids[ids>0]
solid=~np.isin(lab,ids)
# close mouth, nose and ear openings
r=5; st=nd.generate_binary_structure(3,1); solid=nd.binary_closing(np.pad(solid,8,mode='edge'),st,iterations=r)[8:-8,8:-8,8:-8]; solid=nd.binary_fill_holes(solid)
lab,k=nd.label(solid); sz=nd.sum(solid,lab,range(1,k+1)); solid=lab==(1+int(np.argmax(sz))); print('solid share',solid.mean())
np.savez_compressed('solid.npz',s=solid,lo=lo,H=H)
# --- second step: solid.npz -> glass.glb
import numpy as np, trimesh, re, json, fast_simplification as fs
from skimage import measure; from scipy import ndimage as nd
z=np.load('solid.npz'); s=z['s']; lo=z['lo']; H=float(z['H'])
d=nd.distance_transform_edt(s).astype(np.float32)*H-nd.distance_transform_edt(~s).astype(np.float32)*H
# a slightly fuller skin round the trunk and nose, so no bone comes near the surface
yy=lo[1]+np.arange(s.shape[1])*H; fat=np.interp(yy,[1.0,1.3,1.42,1.47,1.55,1.75],[.007,.007,.006,.002,.003,.003])
d+=fat[None,:,None].astype(np.float32); d=np.clip(d,-.02,.02); d=nd.gaussian_filter(d,1.5)
v,f,n,_=measure.marching_cubes(-d,0.0,spacing=(H,H,H)); v+=lo
print('mc',len(f)); v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=60000)
m=trimesh.Trimesh(v,f); c=m.split(only_watertight=False); m=max(c,key=lambda q:len(q.faces)); trimesh.smoothing.filter_taubin(m,iterations=8)
if m.volume<0: m.invert()
R=lambda p: np.stack([p[:,2],p[:,1],-p[:,0]],1)
out=trimesh.Scene(); m.vertices=R(np.asarray(m.vertices)); out.add_geometry(m,node_name='skin',geom_name='skin')
G=trimesh.load('ec.glb'); P={}
for n in G.graph.nodes_geometry:
    T,g=G.graph[n]; q=G.geometry[g]; P[n]=trimesh.Trimesh(R(trimesh.transform_points(q.vertices,T)),q.faces,process=True)
C=['Atlas','Axis','Third cervical vertebra','Fourth cervical vertebra','Fifth cervical vertebra','Sixth cervical vertebra','Seventh cervical vertebra']
print([k for k in P if re.search('axis|dens',k,re.I)][:5])
grp={}; used=set()
for i,n in enumerate(C): grp[f'C{i+1}']=[n]; used.add(n)
disc=[k for k in P if 'Intervertebral disk' in k]; cd=[k for k in disc if 'cervical' in k or 'axis' in k.lower()]; print(cd)
grp['discs_neck']=cd
grp['skull']=[k for k in P if P[k].bounds[0][1]>1.49 and k not in used and k not in disc and re.search('bone|Mandible|tooth|Vomer|concha|axilla|cartilage',k) and 'hyroid' not in k and 'Hyoid' not in k]
grp['trunk']=[k for k in P if P[k].bounds[0][1]>1.0 and P[k].bounds[1][1]<1.48 and re.search('vertebra|rib$|costal cartilage|clavicle|scapula|Manubrium|sternum|Xiphoid|humerus|Intervertebral disk',k) and k not in used and k not in cd]
grp['spine']=[k for k in grp['trunk'] if re.search('vertebra',k)]; grp['ribs']=[k for k in grp['trunk'] if k not in grp['spine']]; del grp['trunk']
J={}
for k,l in grp.items():
    if k=='discs_neck':
        for n in l: out.add_geometry(P[n],node_name='D_'+n.split(' of ')[1].split()[0],geom_name='D_'+n.split(' of ')[1].split()[0]); J[n]=P[n].centroid.round(4).tolist()
        continue
    q=trimesh.util.concatenate([P[n] for n in l]); print(k,len(l),len(q.faces),q.bounds.round(3).tolist()); out.add_geometry(q,node_name=k,geom_name=k)
for i,n in enumerate(C): J[f'C{i+1}']=P[n].centroid.round(4).tolist()
json.dump(J,open('joints.json','w'),indent=0); print(J)
for g in out.geometry.values(): g.visual=trimesh.visual.ColorVisuals(g); g.vertex_normals
b=out.export(file_type='glb'); open('/home/claude/wait-wut-studio/public/models/headrest/glass.glb','wb').write(b); print(len(b)/1e6)
