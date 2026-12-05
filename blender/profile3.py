# smoothed side outline + spline feature lines for hatchback v3
from PIL import Image; import numpy as np, json
from scipy.ndimage import median_filter, gaussian_filter1d
im=np.array(Image.open('wait-wut-studio/docs/style/refs/hatchback-car-side.png').convert('RGBA')).astype(int)
a=im[:,:,3]>240
X0,XR,XF,X1=500,1000,2792,3339; GY=1395; S=1.49e-3; WB=2.670; L=4.361
RO=0.792; FO=L-WB-RO; OFF=RO+WB/2   # official F70 overhangs: rear 792, front 899
def px2m(px):
    px=np.asarray(px,float)
    m=np.where(px<XR,(px-X0)/(XR-X0)*RO,np.where(px<XF,RO+(px-XR)/(XF-XR)*WB,RO+WB+(px-XF)/(X1-XF)*FO))
    return m-OFF
cols=np.arange(X0,X1+1)
top=np.array([np.nonzero(a[:,x])[0].min() for x in cols],float)
bot=np.array([np.nan if (abs(x-XR)<250 or abs(x-XF)<255) else np.nonzero(a[:,x])[0].max() for x in cols],float)
t740=top[cols==740][0]
m=(cols>=740)&(cols<=847); top[m]=t740+(455-t740)*(cols[m]-740)/107
t900=top[cols==900][0]; m=(cols>847)&(cols<900); top[m]=455+(t900-455)*(cols[m]-847)/53
xs=px2m(cols); zt=(GY-top)*S
bi=~np.isnan(bot); zb=(GY-np.interp(cols,cols[bi],bot[bi]))*S
zb=np.where((xs>1.70)&(xs<1.86),np.maximum(zb,0.215),zb)
def bridge(z,a_,b_):
    mm=(xs>=a_)&(xs<=b_); ia=np.argmin(abs(xs-a_)); ib=np.argmin(abs(xs-b_)); z[mm]=np.interp(xs[mm],[xs[ia],xs[ib]],[z[ia],z[ib]])
bridge(zt,-1.62,-1.02); bridge(zt,0.40,0.56); bridge(zt,0.78,0.95)
zt=median_filter(zt,7); zb=median_filter(zb,11)
def smooth_curve(x,z,sigma_m=0.006,ds=0.002):
    p=np.c_[x,z]; seg=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    s=np.arange(0,seg[-1],ds); X=np.interp(s,seg,p[:,0]); Z=np.interp(s,seg,p[:,1])
    k=sigma_m/ds; X2=gaussian_filter1d(X,k,mode='nearest'); Z2=gaussian_filter1d(Z,k,mode='nearest')
    X2[0],Z2[0],X2[-1],Z2[-1]=X[0],Z[0],X[-1],Z[-1]
    return np.maximum.accumulate(X2),Z2,s
Xt,Zt,st=smooth_curve(xs,zt,0.008); Xb,Zb,sb=smooth_curve(xs,zb,0.012)
# stations: every 8 mm of arc on top and bottom curves + every 8 mm in x
cand=np.r_[Xt[::5],Xb[::5],np.arange(xs[0],xs[-1],0.010),xs[-1]]
cand=np.sort(cand); st_x=[cand[0]]
for v in cand[1:]:
    if v-st_x[-1]>=0.002: st_x.append(v)
st_x=np.array(st_x)
def interp_mono(X,Z,q):
    u,i=np.unique(X,return_index=True); return np.interp(q,u,Z[i])
ZT=interp_mono(Xt,Zt,st_x); ZB=interp_mono(Xb,Zb,st_x); ZT=np.maximum(ZT,ZB+0.002)
prof={'x':st_x.round(5).tolist(),'zt':ZT.round(5).tolist(),'zb':ZB.round(5).tolist()}
# ---- feature lines: centripetal Catmull-Rom, resampled every ~6 mm
F=json.load(open('hb/features_m.json'))
def cr(points,closed=False,ds=0.006):
    P=np.array(points,float)
    if len(P)<3: 
        if len(P)<2: return P.tolist()
        n=max(2,int(np.hypot(*(P[1]-P[0]))/ds)); return np.linspace(P[0],P[1],n).round(5).tolist()
    if closed: P=np.vstack([P[-1],P,P[0],P[1]])
    else: P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]])
    out=[]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1:i+3]
        t0=0; t1=t0+np.linalg.norm(p1-p0)**0.5+1e-9; t2=t1+np.linalg.norm(p2-p1)**0.5+1e-9; t3=t2+np.linalg.norm(p3-p2)**0.5+1e-9
        n=max(2,int(np.linalg.norm(p2-p1)/ds))
        for t in np.linspace(t1,t2,n,endpoint=False):
            A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1; A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2; A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3
            B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2; B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3
            out.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    if not closed: out.append(P[-2])
    return np.array(out).round(5).tolist()
def rounded_quad(c,r=0.015,n=6):
    c=np.array(c,float); out=[]
    for i in range(len(c)):
        a_,b_,d_=c[i-1],c[i],c[(i+1)%len(c)]
        u=(a_-b_)/np.linalg.norm(a_-b_); v=(d_-b_)/np.linalg.norm(d_-b_)
        p=b_+u*r; q=b_+v*r
        for t in np.linspace(0,1,n): out.append(((1-t)**2*p+2*(1-t)*t*b_+t**2*q))
    return np.array(out).round(5).tolist()
G={}
for k in ('dlo_top','dlo_belt','rear_door_cut','front_rear_cut','front_door_cut','shoulder','lower_crease','rear_bumper_seam','rear_diffuser_top'):
    G[k]=cr(F[k])
G['b_pillar']=F['b_pillar']; G['c_split']=F['c_split']; G['sill_top']=F['sill_top']
G['fuel_door']=rounded_quad([F['fuel_door'][i] for i in (0,1,3,4)],0.018)
G['handle_r']=F['handle_r']; G['handle_f']=F['handle_f']; G['mirror']=F['mirror']
G['arch_R_rear']=F['arch_R_rear']; G['arch_R_front']=F['arch_R_front']
# our own headlamp & tail lamp outlines (side projection); bonnet seam follows the lamp top
HEAD_TOP=[(1.66,0.838),(1.80,0.853),(1.93,0.849),(2.03,0.828),(2.10,0.800),(2.16,0.775),(2.205,0.758)]
HEAD_BOT=[(2.212,0.682),(2.15,0.686),(2.05,0.713),(1.92,0.758),(1.78,0.800),(1.68,0.825)]
G['head_lamp']=cr(HEAD_TOP+HEAD_BOT,closed=True,ds=0.005)
TAIL=[(-2.075,0.968),(-2.00,0.976),(-1.92,0.971),(-1.85,0.956),(-1.825,0.936),(-1.86,0.912),(-1.94,0.893),(-2.02,0.880),(-2.078,0.874)]
G['tail_lamp']=cr(TAIL,closed=True,ds=0.005)
hs=[p for p in F['hood_seam'] if p[0]<1.45]+[(x,z+0.012) for x,z in HEAD_TOP if x>=1.80]
G['hood_seam']=cr(hs)
json.dump({'prof':prof,'feat':G},open('/mnt/user-data/outputs/hatchback_data.json','w'))
print('stations',len(st_x),'x',st_x[0],st_x[-1],'zt max',ZT.max(),'zb min',ZB.min())
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig=plt.figure(figsize=(18,6)); plt.plot(st_x,ZT,'-',lw=0.8); plt.plot(st_x,ZB,'-',lw=0.8)
for k in ('dlo_top','dlo_belt','rear_door_cut','front_rear_cut','front_door_cut','hood_seam','head_lamp','tail_lamp','fuel_door','shoulder','lower_crease'):
    q=np.array(G[k]); plt.plot(q[:,0],q[:,1],lw=0.8)
plt.axis('equal'); plt.grid(alpha=0.3); plt.savefig('hb/prof3.png',dpi=90,bbox_inches='tight')
fig=plt.figure(figsize=(8,6)); 
for k in ('head_lamp','hood_seam'): q=np.array(G[k]); plt.plot(q[:,0],q[:,1],'.-',ms=2)
plt.plot(st_x,ZT); plt.xlim(1.5,2.25); plt.ylim(0.6,1.0); plt.grid(); plt.savefig('hb/prof3_front.png',dpi=90)
