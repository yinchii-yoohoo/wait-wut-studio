import glob,sys
from PIL import Image,ImageDraw,ImageFont
S=[(0.1,'1',"This driver is stamping on the brake,"),(2.9,'1',"yet his car keeps letting go."),(6.35,'2',"If it held on, he'd slide straight into that sofa, even while steering away."),(10.3,'3',"Wheels that stop turning can't steer. They just skid straight on."),(14.6,'4',"That's why a sensor at each wheel watches how fast it spins."),(16.3,'5',"There, the front left is slowing down far too quickly."),(19.5,'6',"Click: a valve opens,"),(20.5,'6',"the brake lets go, and the wheel rolls again."),
(25.6,'7',"You know it as ABS, the anti-lock braking system."),(28.6,'7',"Bite, let go, bite again, as fast as a sewing machine."),(31.7,'8',"Each time, a pump shoves fluid back at the pedal."),(33.7,'8',"That's why it shakes under his foot."),(36.5,'9',"It feels like something broke."),(37.6,'9',"This is exactly when not to lift off."),(40.6,'10',"When your pedal shakes, keep pressing, and steer around it,"),(42.3,'10',"just like…  (back to the first frame)")]
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; fs=glob.glob('public/fonts/*nter*'); 
try: ft=ImageFont.truetype(F,27); fb=ImageFont.truetype(F.replace('Sans.','Sans-Bold.'),30)
except Exception: ft=fb=ImageFont.load_default(27)
def wrap(d,t,w):
    o=[];l=''
    for x in t.split():
        if d.textlength((l+' '+x).strip(),font=ft)>w: o.append(l); l=x
        else: l=(l+' '+x).strip()
    return o+[l]
W,H,TH=600,1067,150
for k in range(2):
    im=Image.new('RGB',(4*(W+16)+16,2*(H+TH+16)+16),'#F6F1E7'); d=ImageDraw.Draw(im)
    for i,(t,n,x) in enumerate(S[k*8:k*8+8]):
        f=glob.glob(f'/tmp/ab-e*/AbsBrakes-{round(t*30)}.png')[0]; a=Image.open(f).convert('RGB').resize((W,H),Image.LANCZOS); X=16+(i%4)*(W+16); Y=16+(i//4)*(H+TH+16); im.paste(a,(X,Y)); d.text((X+4,Y+H+8),n,font=fb,fill='#D63A14')
        for j,l in enumerate(wrap(d,x,W-60)): d.text((X+(48 if len(n)<2 else 60),Y+H+10+j*36),l,font=ft,fill='#14213D')
    im.save(f'out/abs-storyboard-{k+1}.jpg',quality=88); print(im.size)
