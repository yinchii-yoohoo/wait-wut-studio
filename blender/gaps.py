import sys,numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
sys.path.insert(0,'hb')
REF='wait-wut-studio/docs/style/refs/hatchback-car-side.png'
X0,XR,XF,X1=500,1000,2792,3339; GY=1395; S=1.49e-3; WB=2.670; L=4.361
RO=0.792; FO=L-WB-RO; OFF=RO+WB/2   # official F70 overhangs: rear 792, front 899
def m2px(xm):
    m=xm+OFF
    if m<RO: return X0+m/RO*(XR-X0)
    if m<RO+WB: return XR+(m-RO)/WB*(XF-XR)
    return XF+(m-RO-WB)/FO*(X1-XF)
ref=np.array(Image.open(REF).convert('RGBA'))
rm=ndimage.binary_fill_holes(ref[:,:,3]>240)
sil=np.array(Image.open(sys.argv[1]).convert('RGBA'))[:,:,3]>128
h,w=sil.shape; mpp=5.0/w
# rasterise model into ref pixel space
ys,xs=np.nonzero(sil)
xm=(xs+0.5-w/2)*mpp; zm=0.75-(ys+0.5-h/2)*mpp
px=np.vectorize(m2px)(xm).astype(int); py=(GY-zm/S).astype(int)
mm=np.zeros_like(rm); ok=(px>=0)&(px<rm.shape[1])&(py>=0)&(py<rm.shape[0]); mm[py[ok],px[ok]]=True
mm=ndimage.binary_closing(mm,iterations=2)
only_ref=rm&~mm; only_mod=mm&~rm
print('px only in ref',only_ref.sum(),'only in model',only_mod.sum(),'ref area',rm.sum(),'IoU',round((rm&mm).sum()/(rm|mm).sum(),4))
lab,n=ndimage.label(ndimage.binary_opening(only_ref|only_mod,iterations=2))
sizes=ndimage.sum(np.ones_like(lab),lab,range(1,n+1))
for i in np.argsort(-sizes)[:12]:
    sl=ndimage.find_objects((lab==i+1).astype(int))[0]; kind='ref>model' if only_ref[lab==i+1].mean()>0.5 else 'model>ref'
    print(kind,int(sizes[i]),'x',sl[1].start,sl[1].stop,'y',sl[0].start,sl[0].stop)
vis=np.full(rm.shape+(3,),245,np.uint8); vis[rm&mm]=(170,180,190); vis[only_ref]=(30,90,230); vis[only_mod]=(230,40,30)
Image.fromarray(vis).crop((420,350,3420,1450)).resize((1500,550)).save(sys.argv[2])
