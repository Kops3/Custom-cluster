from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import math,base64,json
root=Path(__file__).resolve().parents[1]; dest=root/'apps/gengar_cluster/data'; dest.mkdir(exist_ok=True)
W,H=640,240
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def F(size,b=False):return ImageFont.truetype(bold if b else font,size)
def raw(im):return base64.b64encode(im.tobytes()).decode()
themes={'comfort':('CUTE SHADOW','#c79cef','#20132e'),'eco':('FRIENDLY SHADE','#a897f2','#13142b'),'sport':('MEGA','#ba59ff','#240c3e'),'plus':('PRIMAL SHADOW','#ff4b9a','#2a0b2d')}
for k,(name,col,bg) in themes.items():
 im=Image.new('RGBA',(W,H),'#08050d'); d=ImageDraw.Draw(im)
 for y in range(H):
  for x in range(W):
   q=max(0,1-math.hypot((x-320)/390,(y-90)/240)); a=tuple(int(bg[i:i+2],16) for i in (1,3,5)); im.putpixel((x,y),tuple(int(5+(v-5)*q*q) for v in a)+(255,))
 d=ImageDraw.Draw(im); d.rounded_rectangle((2,2,637,237),radius=12,outline=col,width=1)
 def txt(x,y,s,z=11,c='#d5c5e2',b=False):d.text((x,y),s,font=F(z,b),fill=c,anchor='mm')
 txt(320,13,name+' EDITION',12,col,True); txt(320,26,'PARKED TEST / FACTORY DISPLAY REQUIRED',9,'#ffd09b',True)
 for cx,lab,maxv in [(132,'ENGINE RPM',7000),(508,'COOLANT °F',260)]:
  cy=126;r=75; d.ellipse((cx-r-5,cy-r-5,cx+r+5,cy+r+5),fill='#0b0811',outline=col,width=1);d.arc((cx-r,cy-r,cx+r,cy+r),135,405,fill='#382948',width=7)
  for j in range(29):
   a=math.radians(135+270*j/28);q=r-10 if j%4==0 else r-5
   d.line((cx+(r-2)*math.cos(a),cy+(r-2)*math.sin(a),cx+q*math.cos(a),cy+q*math.sin(a)),fill='#a18cb7',width=1)
  for j in range(5):
   a=math.radians(135+j*67.5);txt(cx+55*math.cos(a),cy+55*math.sin(a),str(round(j*maxv/4/1000,1)).rstrip('0').rstrip('.') if cx==132 and j else str(round(j*maxv/4)) if cx==508 else '0',9)
  txt(cx,197,lab,11,col,True)
 txt(320,139,'MPH',10);txt(320,198,'GEAR',9);txt(244,176,'OIL °F',9);txt(396,176,'FUEL L',9)
 d.rounded_rectangle((17,211,622,231),radius=4,fill='#160d20',outline='#493258');txt(76,221,'RANGE MI',9);txt(320,221,'G20  /  #094',10,col,True);txt(552,221,'LIVE / READ ONLY',9,'#c2b0d5')
 a=Image.open(root/'artwork'/f'{k}.png').convert('RGBA');a.thumbnail((150,83),Image.Resampling.LANCZOS); spr=Image.new('RGBA',(150,83));spr.alpha_composite(a,((150-a.width)//2,(83-a.height)//2));
 (dest/f'{k}.json').write_text(json.dumps({'background':raw(im),'sprite':raw(spr),'accent':col},separators=(',',':')))
 if k=='plus':
  im.alpha_composite(spr,(245,31)); im.save(root/'native-preview.png');spr.resize((150,150)).save(root/'apps/gengar_cluster/icon.png')
glyphs={}
for size in (12,17,26,38):
 f=F(size,True);w=math.ceil(max(f.getlength(c) for c in '0123456789.-PNA D/'))+2;h=size+7
 data={}
 for c in '0123456789.-PNA D/':
  im=Image.new('L',(w,h));d=ImageDraw.Draw(im);d.text((w/2,h/2),c,font=f,anchor='mm',fill=255);data[c]=raw(im)
 glyphs[str(size)]={'w':w,'h':h,'data':data}
(dest/'glyphs.json').write_text(json.dumps(glyphs,separators=(',',':')))
