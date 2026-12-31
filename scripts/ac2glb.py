# FlightGear aircraft (.ac) -> .glb, metres, nose +x, wheels on y 0: python scripts/ac2glb.py model.ac paint.png out.glb (31 Dec 2026, the 777)
import re,json,struct,sys,io,numpy as np
from PIL import Image
src,tex,out=sys.argv[1:4]
L=open(src,errors='replace').read().split('\n'); i=0; mats=[]
SK=re.compile(r'(spot|flare|flash|Strobe|Beacon|nav|light$|taxi.*-on|cabinlighting|redlight|Rils|Lils)',re.I)
P={}  # node -> lists
def poly(name,verts,surfs,textured):
    for m,refs in surfs:
        if len(refs)<3: continue
        node='Reversers' if name.startswith('Reversers') else 'Fan' if 'fan' in name else 'Glass' if name=='Glass' else 'Chrome' if 'Chrome' in name else 'Paint' if textured else 'Plain%d'%m
        g=P.setdefault(node,dict(v=[],uv=[]))
        for k in range(1,len(refs)-1):
            for q in (refs[0],refs[k],refs[k+1]): g['v'].append(verts[q[0]]); g['uv'].append((q[1],1-q[2]))
def obj(off,rot):
    global i
    kids=0; name=''; textured=False; loc=np.zeros(3); R=np.eye(3); verts=None; surfs=[]; i+=1
    while True:
        l=L[i]
        if l.startswith('name '): name=l[5:].strip().strip('"')
        elif l.startswith('data '): i+=1
        elif l.startswith('texture '): textured='paint1' in l
        elif l.startswith('loc '): loc=np.array(list(map(float,l.split()[1:])))
        elif l.startswith('rot '): R=np.array(list(map(float,l.split()[1:]))).reshape(3,3).T
        elif l.startswith('numvert'):
            n=int(l.split()[1]); verts=np.array([list(map(float,x.split()[:3])) for x in L[i+1:i+1+n]]).reshape(-1,3); i+=n
        elif l.startswith('SURF'):
            m=0
            while not L[i+1].startswith('refs'):
                i+=1
                if L[i].startswith('mat'): m=int(L[i].split()[1])
            n=int(L[i+1].split()[1]); refs=[(int(a.split()[0]),float(a.split()[1]),float(a.split()[2])) for a in L[i+2:i+2+n]]; surfs.append((m,refs)); i+=1+n
        elif l.startswith('kids'):
            kids=int(l.split()[1]); i+=1; break
        i+=1
    o=off+rot@loc; r=rot@R
    if verts is not None and len(verts) and not SK.search(name):
        w=(r@verts.T).T+o; w=np.c_[-w[:,0],w[:,1],-w[:,2]]; poly(name,w,surfs,textured)
    for _ in range(kids): obj(o,r)
while not L[i].startswith('OBJECT'):
    if L[i].startswith('MATERIAL'): mats.append(L[i])
    i+=1
obj(np.zeros(3),np.eye(3))
allv=np.concatenate([np.array(g['v']) for g in P.values()]); y0=allv[:,1].min(); print(allv.min(0),allv.max(0)); 
buf=b''; bv=[];acc=[];nodes=[];meshes=[];M=[]
im=Image.open(tex).convert('RGB'); b=io.BytesIO(); im.save(b,'JPEG',quality=92); img=b.getvalue()
def add(a,t,mm=False):
    global buf
    d=a.astype('<f4').tobytes(); bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(d))); buf+=d
    x=dict(bufferView=len(bv)-1,componentType=5126,count=len(a),type=t)
    if mm: x['min']=a.min(0).tolist();x['max']=a.max(0).tolist()
    acc.append(x); return len(acc)-1
for n,g in P.items():
    v=np.array(g['v'],np.float32)-np.array([0,y0,0],np.float32); uv=np.array(g['uv'],np.float32)
    pb=dict(metallicFactor=0.05,roughnessFactor=0.4)
    if n in('Paint','Reversers','Fan'): pb['baseColorTexture']={'index':0}
    elif n=='Glass': pb.update(baseColorFactor=[.02,.03,.04,1],roughnessFactor=.1,metallicFactor=.5)
    elif n=='Chrome': pb.update(baseColorFactor=[.75,.77,.8,1],roughnessFactor=.2,metallicFactor=.95)
    else: c=list(map(float,re.search(r'rgb (\S+) (\S+) (\S+)',mats[int(n[5:])]).groups())); pb.update(baseColorFactor=[x**2.2*.8 for x in c]+[1])
    M.append(dict(name=n,pbrMetallicRoughness=pb,doubleSided=True)); meshes.append(dict(name=n,primitives=[dict(attributes=dict(POSITION=add(v,'VEC3',True),TEXCOORD_0=add(uv,'VEC2')),material=len(M)-1)])); nodes.append(dict(name=n,mesh=len(meshes)-1)); print(n,len(v)//3,v.min(0).round(2),v.max(0).round(2))
buf+=b'\0'*(-len(buf)%4); bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(img))); buf+=img; buf+=b'\0'*(-len(buf)%4)
J=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,materials=M,accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(buf))],images=[dict(bufferView=len(bv)-1,mimeType='image/jpeg')],textures=[dict(source=0,sampler=0)],samplers=[dict(magFilter=9729,minFilter=9987)])
s=json.dumps(J).encode(); s+=b' '*(-len(s)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(s)+len(buf))+struct.pack('<I',len(s))+b'JSON'+s+struct.pack('<I',len(buf))+b'BIN\0'+buf); print(len(buf))
