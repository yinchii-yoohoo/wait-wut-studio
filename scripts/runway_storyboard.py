import glob
from PIL import Image,ImageDraw,ImageFont
S=[(4,'1',"This plane has landed."),(56,'1',"It can't stop."),(118,'2',"The brakes are on, and the end of the runway is coming fast."),(190,'3',"Look at the wheels."),(240,'3',"They've almost stopped turning, and the plane hasn't."),(300,'4',"In heavy rain,"),(404,'4',"water gets trapped under the tyre and lifts it off the ground."),(454,'5',"Pilots call it hydroplaning."),
(530,'5',"The plane is riding on water, not on the runway."),(612,'6',"It can happen in your car too. You press the brake,"),(668,'6',"and you just keep sliding."),(716,'7',"Stronger brakes won't help."),(768,'7',"The water needs somewhere to go."),(832,'8',"So look down."),(868,'8',"Thin lines, cut across the runway,"),(912,'8',"thousands of them."),
(970,'9',"Now the water has a way out."),(1020,'9',"The tyre touches the ground,"),(1064,'9',"and the plane slows down."),(1130,'10',"Each one is just six millimetres deep."),(1186,'10',"In NASA tests, they gave tyres"),(1256,'10',"about ten times more grip on flooded concrete."),(1326,'11',"On a runway without them,"),(1377,'11',"in rain like this… (back to the first picture)")]
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; ft=ImageFont.truetype(F,27); fb=ImageFont.truetype(F.replace('Sans.','Sans-Bold.'),30)
def wrap(d,t,w):
    o=[];l=''
    for x in t.split():
        if d.textlength((l+' '+x).strip(),font=ft)>w: o.append(l); l=x
        else: l=(l+' '+x).strip()
    return o+[l]
W,H,TH=600,1067,130
for k in range(3):
    im=Image.new('RGB',(4*(W+16)+16,2*(H+TH+16)+16),'#F6F1E7'); d=ImageDraw.Draw(im)
    for i,(fr,n,x) in enumerate(S[k*8:k*8+8]):
        a=Image.open(glob.glob(f'/tmp/rw/[ABC]/RunwayGrooves-{fr}.png')[0]).convert('RGB').resize((W,H),Image.LANCZOS); X=16+(i%4)*(W+16); Y=16+(i//4)*(H+TH+16); im.paste(a,(X,Y)); d.text((X+4,Y+H+8),n,font=fb,fill='#D63A14')
        for j,l in enumerate(wrap(d,x,W-70)): d.text((X+(36 if len(n)<2 else 58),Y+H+10+j*36),l,font=ft,fill='#14213D')
    im.save(f'out/runway-storyboard-{k+1}.jpg',quality=88)
