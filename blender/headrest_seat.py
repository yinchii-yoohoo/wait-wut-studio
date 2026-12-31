# Hero car seat for the headrest clip: soft shapes as distance fields -> mesh. METRES, seat-back space: +x = towards the driver's back, +y = up along
# the seat back, z = sideways. Run: PYTHONPATH=/opt/np2 python3 blender/headrest_seat.py  -> public/models/headrest/seat.glb
import numpy as np, trimesh, fast_simplification as fs
from skimage import measure
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def rbox(x,y,z,hx,hy,hz,r):
    qx,qy,qz=np.abs(x)-hx+r,np.abs(y)-hy+r,np.abs(z)-hz+r
    return np.sqrt(np.maximum(qx,0)**2+np.maximum(qy,0)**2+np.maximum(qz,0)**2)+np.minimum(np.maximum(qx,np.maximum(qy,qz)),0)-r
def mesh(fn,lo,hi,h,faces):
    ax=[np.arange(a,b,h,dtype=np.float32) for a,b in zip(lo,hi)]; X,Y,Z=np.meshgrid(*ax,indexing='ij',sparse=True)
    d=np.broadcast_to(fn(X,Y,Z),[len(a) for a in ax]).astype(np.float32)
    v,f,_,_=measure.marching_cubes(-d,0,spacing=(h,)*3); v=v+np.array(lo); v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=faces)
    m=trimesh.Trimesh(v,f); trimesh.smoothing.filter_taubin(m,iterations=4)
    if m.volume<0: m.invert()
    return m
g=lambda d,w: np.exp(-(d/w)**2)
# --- the headrest cushion: middle at (0,0,0)
def cushion(x,y,z):
    x0=x-.018*(z/.13)**2*1.0+.010*(y/.09)**2                                      # hugs the head a little, leans over at the top
    d=rbox(x0,y,z*(1+.10*np.clip(-y/.09,-1,1)),.052,.093,.140,.046)
    d-=.006*np.clip(1-(z/.10)**2,0,1)*np.clip(1-(y/.07)**2,0,1)*(x>0)
    seam=np.abs(np.abs(z)-.088-.010*(y/.09)**2); d+=.0042*g(seam,.0032)*(x>-.03)       # two seams that split it in three
    d+=.0030*g(np.abs(x0+.018),.0026)                                              # the seam round the edge
    return d
# --- the seat back: from y=0 (hips) to y=.63 (shoulders)
def back(x,y,z):
    t=y/.63; w=.245-.040*np.clip((t-.62)/.38,0,1)**1.5-.012*np.clip(1-t*5,0,1)
    curve=.030*np.sin(np.pi*np.clip(t,0,1))                                        # fills the small of the back
    zz=np.abs(z); bol=np.clip((zz-.135)/.075,0,1); bol=bol*bol*(3-2*bol)
    thick=.052+.020*(1-t); front=curve+.047*bol*np.clip(1.15-t*.62,0,1)
    d=rbox(x-front*.5+.012,y-.315,z*(.245/w),thick+front*.5,.315,.245,.050)
    mid=np.clip((.128-zz)/.004,0,1)
    d+=.0050*g(np.abs(zz-.132),.0036)*(x>.0)                                       # seam between the middle and the sides
    for yy in (.13,.235,.34,.445): d+=.0044*g(np.abs(y-yy-.006*(zz/.13)**2),.0042)*mid*(x>.0)  # quilted middle
    d-=.0035*mid*(x>0)*np.abs(np.sin(np.pi*(y-.025)/.105))
    d+=.0050*g(np.abs(y-.530+.030*(zz/.2)**2),.0036)*(x>-.03)
    d+=.0030*g(np.abs(x-front*.55+.030),.0028)
    return d
def shell(x,y,z):                                                                   # hard plastic back with a net pocket line
    t=y/.63; w=.236-.040*np.clip((t-.62)/.38,0,1)**1.5
    d=rbox(x+.076+.006*np.cos(np.pi*(t-.5)),y-.30,z*(.236/w),.014,.285,.232,.013); return d+.002*g(np.abs(y-.20-.012*np.cos(z*9)),.003)
def cyl(p,q,r,n=40): return trimesh.creation.cylinder(radius=r,segment=[p,q],sections=n)
S=trimesh.Scene()
def add(m,n):
    m=trimesh.Trimesh(m.vertices,m.faces,process=True); m.vertex_normals; S.add_geometry(m,node_name=n,geom_name=n); print(n,len(m.faces),m.bounds.round(3).tolist())
add(mesh(cushion,(-.10,-.13,-.18),(.11,.13,.18),.0016,46000),'cushion')
add(mesh(back,(-.13,-.04,-.29),(.16,.68,.29),.0022,90000),'back')
add(mesh(shell,(-.13,-.04,-.27),(-.03,.62,.27),.0026,16000),'shell')
# two steel bars with notches; they go from inside the cushion down into the seat. Space: the cushion's
P=.070; bars=[]
for s in (-1,1):
    prof=[(0,-.262),(.0035,-.262),(.0058,-.257)]
    for i in range(5):
        y=-.225+i*.020
        if s>0: prof+=[(.0060,y-.003),(.0044,y-.0022),(.0044,y+.0022),(.0060,y+.003)]
    prof+=[(.0060,-.02),(0,-.02)]
    b=trimesh.creation.revolve(np.array(prof),sections=40); b.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2,[1,0,0])); b.apply_translation([-.012,0,s*P]); bars.append(b)
add(trimesh.util.concatenate(bars),'bars')
# plastic sleeves on top of the seat back. Space: the seat back's (top at y=.63)
sl=[]
for s in (-1,1):
    a=mesh(lambda x,y,z: np.maximum(rbox(x+.012,y-.634,z-s*P,.0165,.008,.021 if s>0 else .0165,.006),-(np.sqrt((x+.012)**2+(z-s*P)**2)-.0066)),(-.05,.61,s*P-.04),(.03,.66,s*P+.04),.0008,5000); sl.append(a)
add(trimesh.util.concatenate(sl),'sleeves')
bt=mesh(lambda x,y,z: rbox(x+.012,y-.634,z-P-.026,.0085,.0055,.010,.003),(-.04,.62,.07),(.02,.65,.12),.0007,3000); add(bt,'button')
b=S.export(file_type='glb'); open('public/models/headrest/seat.glb','wb').write(b); print(len(b)/1e6,'MB')
