'use strict';
// 640 x 240 RGBA, no native dependencies. Static artwork baked at build time.
const {Composition}=require('./composition');
const W=640,H=240,WHITE=[247,239,255],DIM=[180,161,201],RED=[255,69,99];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const hex=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
function decode(data){return Buffer.from(data,'base64');}
class Renderer {
 constructor(db){this.art={};['comfort','eco','sport','plus'].forEach(k=>{let a=db.json(k+'.json');let bg=decode(a.background),sprite=decode(a.sprite);if(bg.length!==W*H*4||sprite.length!==150*83*4)throw Error('invalid asset '+k);this.art[k]={bg,sprite,c:hex(a.accent)};});this.fonts=db.json('glyphs.json');Object.keys(this.fonts).forEach(k=>{const f=this.fonts[k];Object.keys(f.data).forEach(c=>{f.data[c]=decode(f.data[c]);});});this.lastMode=null;this.changeAt=0;this.composition=new Composition(this.art);}
 pixel(buf,x,y,c,alpha){x=Math.round(x);y=Math.round(y);if(x<0||x>=W||y<0||y>=H||alpha<=0)return;let p=(y*W+x)*4;for(let i=0;i<3;i++)buf[p+i]=Math.round(buf[p+i]*(1-alpha)+c[i]*alpha);buf[p+3]=255;}
 line(buf,x,y,u,v,c,w){let n=Math.ceil(Math.hypot(u-x,v-y));for(let i=0;i<=n;i++){let a=n?i/n:0;for(let j=0;j<w;j++)this.pixel(buf,x+(u-x)*a+j-(w-1)/2,y+(v-y)*a,c,1);}}
 arc(buf,x,y,r,start,end,c,w){for(let a=start;a<=end;a+=.6){let rad=a*Math.PI/180;for(let j=0;j<w;j++)this.pixel(buf,x+(r-j)*Math.cos(rad),y+(r-j)*Math.sin(rad),c,1);}}
 glyph(buf,s,x,y,size,c){let f=this.fonts[size];s=String(s);let left=Math.round(x-s.length*f.w/2),top=Math.round(y-f.h/2);for(let k=0;k<s.length;k++){let a=f.data[s[k]];if(!a)continue;for(let v=0;v<f.h;v++)for(let u=0;u<f.w;u++){let n=a[v*f.w+u];if(n)this.pixel(buf,left+k*f.w+u,top+v,c,n/255);}}}
 sprite(buf,m,x,y,alpha){let a=this.art[m].sprite;for(let v=0;v<83;v++)for(let u=0;u<150;u++){let p=(v*150+u)*4;if(a[p+3])this.pixel(buf,x+u,y+v,[a[p],a[p+1],a[p+2]],a[p+3]/255*alpha);}}
 dial(buf,x,v,max,c){if(v===null)return;let angle=135+270*clamp(v/max,0,1);this.arc(buf,x,126,75,135,angle,c,7);let a=angle*Math.PI/180;this.line(buf,x,126,x+64*Math.cos(a),126+64*Math.sin(a),WHITE,3);}
 frame(s,now,motion){return this.composition.frame(s,now,motion);}
 // Opaque legacy artwork retained for offline reference only, never sent by Controller.
 legacyFrame(s,now,motion){let m=s.mode;if(!this.art[m])throw Error('unknown mode');let a=this.art[m],b=Buffer.from(a.bg),c=a.c;if(m!==this.lastMode){this.oldMode=this.lastMode;this.lastMode=m;this.changeAt=now;}let q=clamp((s.rpm-1500)/5000,0,1),dt=now-this.changeAt,p=clamp(dt/900,0,1),warn=(s.oil!==null&&s.oil>=266)||(s.coolant!==null&&s.coolant>=239);let tint=warn?RED:s.oil!==null&&s.oil<140?[126,180,255]:c;
  if(motion&&!warn){for(let i=0;i<20;i++){let x=238+i*37%164,y=110-(now/30+i*13)%70;this.pixel(b,x,y,tint,q*.7);this.pixel(b,x+1,y,tint,q*.5);}if(this.oldMode&&p<1){this.arc(b,320,75,45+15*Math.sin(p*Math.PI),0,360,tint,2);this.sprite(b,this.oldMode,245,31,Math.max(0,1-p*2));this.sprite(b,m,245,31,Math.max(0,p*2-1));}else this.sprite(b,m,245,31+Math.round(Math.sin(now/400)*2),1);}else this.sprite(b,m,245,31,1);
  this.dial(b,132,s.rpm,7000,s.rpm>=6500?RED:c);this.dial(b,508,s.coolant,260,s.coolant!==null&&s.coolant>=239?RED:c);
  const val=(n,d)=>n===null?'--':Math.round(n).toString();
  // Clear needle center areas before writing values, never substitute a fake reading.
  const block=(x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.pixel(b,i,j,[11,8,17],1);};
  block(89,137,86,34);block(465,137,86,34);this.glyph(b,val(s.rpm),132,155,26,WHITE);this.glyph(b,val(s.coolant),508,155,26,warn?RED:WHITE);
  this.glyph(b,val(s.speed/1.609344),320,121,38,WHITE);this.glyph(b,s.stage,320,181,26,WHITE);this.glyph(b,val(s.oil),244,190,17,warn?RED:DIM);this.glyph(b,val(s.fuel),396,190,17,DIM);this.glyph(b,s.range===null?'--':val(s.range/1.609344),138,221,12,WHITE);
  for(let i=0;i<22;i++)for(let y=151;y<156;y++)for(let x=254+i*6;x<258+i*6;x++)this.pixel(b,x,y,i/22<q?c:[52,37,65],1);
  return b;
 }
}
module.exports={Renderer,W,H};
