'use strict';
// Straight-alpha decorative layer for a SIMULATED panel, not a measured OEM safe area.
// Every pixel outside this experimental island (including a four-pixel guard) is zero.
const W=640,H=240,BOX=Object.freeze({x:224,y:16,w:192,h:104,guard:4}),MAX_ALPHA=224;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function inside(x,y){return x>=BOX.x+BOX.guard&&x<BOX.x+BOX.w-BOX.guard&&y>=BOX.y+BOX.guard&&y<BOX.y+BOX.h-BOX.guard;}
function over(buf,x,y,c,alpha){
 x=Math.round(x);y=Math.round(y);
 if(!inside(x,y)||!Number.isFinite(alpha)||alpha<=0)return;
 const i=(y*W+x)*4,sa=clamp(alpha,0,1),da=buf[i+3]/255,oa=sa+da*(1-sa);
 for(let k=0;k<3;k++)buf[i+k]=Math.round((c[k]*sa+buf[i+k]*da*(1-sa))/oa);
 buf[i+3]=Math.min(MAX_ALPHA,Math.round(oa*255));
}
function validate(b){
 if(!Buffer.isBuffer(b)||b.length!==W*H*4)return false;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(b[i+3]>MAX_ALPHA||(!inside(x,y)&&(b[i]||b[i+1]||b[i+2]||b[i+3])))return false;}
 return true;
}
// Precompute radial falloff kernels; no per-particle square roots during rendering.
const kernels={};
function disc(b,x,y,r,c,a){
 if(!kernels[r]){const k=[];for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const d=Math.hypot(dx,dy);if(d<=r)k.push([dx,dy,1-d/(r+1)]);}kernels[r]=k;}
 for(const k of kernels[r])over(b,x+k[0],y+k[1],c,a*k[2]);
}
class Composition{
 constructor(art){this.art=art;this.sprites={};for(const m of Object.keys(art)){const src=art[m].sprite,k=[];for(let j=0;j<83;j++)for(let i=0;i<150;i++){const p=(j*150+i)*4;if(src[p+3])k.push([i,j,[src[p],src[p+1],src[p+2]],src[p+3]/255]);}this.sprites[m]=k;}this.reset();}
 reset(){this.lastMode=null;this.oldMode=null;this.changed=0;}
 sprite(b,mode,x,y,a){if(a<=0)return;for(const p of this.sprites[mode])over(b,x+p[0],y+p[1],p[2],p[3]*a);}
 frame(s,now,motion,fx){
  const b=Buffer.alloc(W*H*4),m=s.mode;
  if(!Object.prototype.hasOwnProperty.call(this.art,m)||!Number.isFinite(now)||!Number.isFinite(s.rpm))throw Error('invalid decorative frame');
  if(m!==this.lastMode){this.oldMode=this.lastMode;this.lastMode=m;this.changed=now;}
  const hot=(s.oil!==null&&s.oil>=266)||(s.coolant!==null&&s.coolant>=239);
  const animate=motion===true&&!hot,c=this.art[m].c,q=fx&&Number.isFinite(fx.charge)?clamp(fx.charge,0,1):clamp((s.rpm-1000)/5500,0,1),p=clamp((now-this.changed)/900,0,1);
  // Optional lifecycle and shift effects are supplied ONLY by the desktop simulator.
  const phase=animate&&fx&&Number.isFinite(fx.opacity)?clamp(fx.opacity,0,1):1;
  if(phase===0)return b;
  const y=animate?29+Math.round(Math.sin(now/240)*2):29;
  if(animate){
   for(let i=0;i<24;i++){const t=(i/24)*Math.PI*2+now/550;const r=24+q*20+(i%3)*3;disc(b,320+Math.cos(t)*r,70+Math.sin(t)*r,2+Math.floor(q*3),c,(.08+.35*q)*phase);}
   if(fx&&Number.isFinite(fx.charge)){for(let j=0;j<8;j++){const t=j*Math.PI/4-now/360,rad=16+q*15;disc(b,320+Math.cos(t)*rad,70+Math.sin(t)*rad,2,[238,205,255],q*.32*phase);}}
   if(this.oldMode&&p<1){this.sprite(b,this.oldMode,245,y,(1-p)*phase);this.sprite(b,m,245,y,p*phase);}
   else this.sprite(b,m,245,y,phase);
   if(fx&&Number.isFinite(fx.shift)&&fx.shift>=0&&fx.shift<1){
    const travel=fx.shift,dir=(m==='sport'||m==='plus')?-1:1;
    const x=320+dir*(18+65*travel),yy=70-17*travel;
    for(let i=4;i>=1;i--)disc(b,x-dir*i*6,yy+i,3+i,c,.18*(1-travel)*phase);
    disc(b,x,yy,8+Math.round(4*(1-travel)),c,.85*phase);
    disc(b,x,yy,4,[242,213,255],.9*phase);
   }
  }else this.sprite(b,m,245,29,1);
  if(!validate(b))throw Error('composition validation failed');
  return b;
 }
}
module.exports={Composition,validate,inside,over,BOX,MAX_ALPHA,W,H};
