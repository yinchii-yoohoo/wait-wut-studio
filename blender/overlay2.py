import sys,json,numpy as np
from PIL import Image, ImageDraw
REF='wait-wut-studio/docs/style/refs/hatchback-car-side.png'
X0,XR,XF,X1=500,1000,2792,3339; GY=1395; S=1.49e-3; WB=2.670; L=4.361
RO=0.792; FO=L-WB-RO; OFF=RO+WB/2   # official F70 overhangs: rear 792, front 899
def m2px(xm):
    m=xm+OFF
    if m<RO: return X0+m/RO*(XR-X0)
    if m<RO+WB: return XR+(m-RO)/WB*(XF-XR)
    return XF+(m-RO-WB)/FO*(X1-XF)
m2pxv=np.vectorize(m2px)
d=sys.argv[1]
sil=np.array(Image.open(d+'hb_side_sil.png').convert('RGBA'))[:,:,3]>128
h,w=sil.shape; mpp=5.0/w
def edges(img,thr=18):
    a=np.array(Image.open(img).convert('RGBA')).astype(int); rgb=a[:,:,:3]; al=a[:,:,3]>128
    e=np.zeros(al.shape,bool)
    for dy,dx in ((0,1),(1,0)):
        diff=np.abs(rgb-np.roll(np.roll(rgb,dy,0),dx,1)).sum(2)>thr
        e|=diff&al&np.roll(np.roll(al,dy,0),dx,1)
    return e
E=edges(d+'hb_side_parts.png')|edges(d+'hb_side_mats.png')
outl=sil&~(np.roll(sil,1,0)&np.roll(sil,-1,0)&np.roll(sil,1,1)&np.roll(sil,-1,1))
ys,xs=np.nonzero(E|outl)
xm=(xs+0.5-w/2)*mpp; zm=0.75-(ys+0.5-h/2)*mpp
# hide spokes/rims (keep tyre outline)
keep=np.ones(len(xm),bool)
for xc in (-1.335,1.335): keep&=np.hypot(xm-xc,zm-0.3235)>0.300
xm,zm=xm[keep],zm[keep]
ref=Image.open(REF).convert('RGBA'); bg=Image.new('RGBA',ref.size,(250,246,236,255)); bg.alpha_composite(ref)
bg=Image.blend(bg,Image.new('RGBA',ref.size,(255,255,255,255)),0.35)
dr=ImageDraw.Draw(bg)
F=json.load(open('hb/features_m.json'))
for k,v in F.items():
    if not isinstance(v,list) or len(v)<2: continue
    pts=[(m2px(x),GY-z/S) for x,z in v]
    closed=k in ('fuel_door','tail_lamp','head_lamp','mirror','front_intake','b_pillar')
    dr.line(pts+([pts[0]] if closed else []),fill=(20,90,235,255),width=5)
px=m2pxv(xm); py=GY-zm/S
for a,b in zip(px,py): dr.point((a,b),fill=(225,25,25,255))
img=bg.convert('RGB'); img.save('hb/ov2_full.png')
img.resize((1920,1080)).save(sys.argv[2])
img.crop((450,380,1500,1420)).save('hb/ov2_rear.png'); img.crop((1400,380,2450,1300)).save('hb/ov2_mid.png'); img.crop((2300,550,3380,1420)).save('hb/ov2_front.png')
