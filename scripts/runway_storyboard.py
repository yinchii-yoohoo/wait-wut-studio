import glob
from PIL import Image,ImageDraw,ImageFont
S=[(4,'1',"This plane has landed."),(52,'1',"It can't stop."),(118,'2',"The brakes are on, and the end of the runway is coming fast."),(200,'3',"In heavy rain,"),(285,'3',"water gets trapped under the tyre and lifts it off the ground."),(350,'4',"Pilots call it hydroplaning."),(420,'4',"The plane is riding on water, not on the runway."),(500,'5',"Cars do it too, on a wet road."),
(545,'6',"Stronger brakes won't help."),(600,'6',"The water needs somewhere to go."),(650,'7',"So they cut the runway."),(730,'7',"Thousands of thin lines, from one side to the other."),(800,'8',"A three-kilometre runway can have almost eighty thousand of them."),(935,'9',"Each tyre squeezes the water into the lines,"),(985,'9',"and it shoots out at the sides."),(1062,'10',"Now the rubber touches the ground,"),
(1110,'10',"and the brakes can finally work."),(1165,'11',"Same plane, same rain."),(1222,'11',"With the lines, it stops."),(1246,'11',"Without them… (back to the first picture)")]
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; ft=ImageFont.truetype(F,27); fb=ImageFont.truetype(F.replace('Sans.','Sans-Bold.'),30)
def wrap(d,t,w):
    o=[];l=''
    for x in t.split():
        if d.textlength((l+' '+x).strip(),font=ft)>w: o.append(l); l=x
        else: l=(l+' '+x).strip()
    return o+[l]
W,H,TH=540,960,130
for k in range(3):
    im=Image.new('RGB',(4*(W+16)+16,((len(S[k*8:k*8+8])+3)//4)*(H+TH+16)+16),'#F6F1E7'); d=ImageDraw.Draw(im)
    for i,(fr,n,x) in enumerate(S[k*8:k*8+8]):
        a=Image.open(glob.glob(f'/tmp/rw/[ABC]/RunwayGrooves-{fr}.png')[0]).convert('RGB').resize((W,H),Image.LANCZOS); X=16+(i%4)*(W+16); Y=16+(i//4)*(H+TH+16); im.paste(a,(X,Y)); d.text((X+4,Y+H+8),n,font=fb,fill='#D63A14')
        for j,l in enumerate(wrap(d,x,W-70)): d.text((X+(36 if len(n)<2 else 58),Y+H+10+j*36),l,font=ft,fill='#14213D')
    im.save(f'out/runway-storyboard-{k+1}.jpg',quality=88)
