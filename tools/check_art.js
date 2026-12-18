'use strict';
// Host-only artwork generator. Converts existing project sprite PNG-equivalent RGBA to
// static 960x312 center-display cards. No live or simulated instrument readings.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const src=path.resolve(__dirname,'../apps/gengar_cluster/data'),out=process.argv[2];
const W=960,H=312;
function crc(b){let v=-1;for(const x of b){v^=x;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);}return(v^-1)>>>0;}
function chunk(name,data){const n=Buffer.from(name),p=Buffer.concat([n,data]),l=Buffer.alloc(4),s=Buffer.alloc(4);l.writeUInt32BE(data.length);s.writeUInt32BE(crc(p));return Buffer.concat([l,p,s]);}
function png(b,W,H){const h=Buffer.alloc(13);h.writeUInt32BE(W,0);h.writeUInt32BE(H,4);h[8]=8;h[9]=6;const scan=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)b.copy(scan,y*(W*4+1)+1,y*W*4,(y+1)*W*4);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);}
const characters={comfort:'eco',eco:'comfort',sport:'sport',plus:'plus'};
const read=m=>JSON.parse(fs.readFileSync(path.join(src,m+'.json'),'utf8'));
for(const m of Object.keys(characters)){
 const a=read(m),sprite=Buffer.from(read(characters[m]).sprite,'base64'),c=[1,3,5].map(i=>parseInt(a.accent.slice(i,i+2),16));
 if(sprite.length!==150*83*4||c.some(x=>!Number.isFinite(x)))throw Error('bad source artwork');
 const b=Buffer.alloc(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=(y*W+x)*4,glow=Math.max(0,1-Math.hypot((x-480)/500,(y-150)/200))*.25;
  for(let j=0;j<3;j++)b[p+j]=Math.round([10,8,19][j]+c[j]*glow);b[p+3]=255;
  if((y===10||y===301)&&x>60&&x<900){for(let j=0;j<3;j++)b[p+j]=c[j];}
  const u=Math.floor((x-255)/3),v=Math.floor((y-31)/3);
  if(u>=0&&u<150&&v>=0&&v<83){const q=(v*150+u)*4,alpha=sprite[q+3]/255;for(let j=0;j<3;j++)b[p+j]=Math.round(b[p+j]*(1-alpha)+sprite[q+j]*alpha);}
 }
 fs.writeFileSync(path.join(out,m+'.json'),JSON.stringify({png:png(b,W,H).toString('base64')}));
}


// Host build only. Never load a PNG decoder on the car.
const {execFileSync}=require('child_process');
for(const m of Object.keys(characters)){
 const raw=read(characters[m]),srcPng=path.resolve(__dirname,'../artwork',characters[m]+'.png');
 const c=[1,3,5].map(i=>parseInt(read(m).accent.slice(i,i+2),16));
 const art=execFileSync('convert',[srcPng,'-alpha','on','-resize','700x460','-background','none','-gravity','center','-extent','700x460','-depth','8','rgba:-'],{maxBuffer:2000000});
 if(art.length!==700*460*4)throw Error('large art format');
 const width=1600,height=520,b=Buffer.alloc(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=(y*width+x)*4,q=((y-30)*700+x-450)*4;
  const a=x>=450&&x<1150&&y>=30&&y<490?art[q+3]/255:0;
  const r=Math.pow((x-800)/450,2)+Math.pow((y-260)/245,2);
  const light=Math.exp(-r)*.31;
  for(let j=0;j<3;j++){
   const base=[8,9,15][j]+c[j]*light;
   b[p+j]=Math.round(a?art[q+j]*a+base*(1-a):base);
  }
  b[p+3]=255;
 }
 fs.writeFileSync(path.join(out,m+'-large.json'),JSON.stringify({png:png(b,width,height).toString('base64')}));
 // Small static straight-alpha image for the map slot, with a transparent guard.
 const tile=Buffer.alloc(160*96*4),sprite=Buffer.from(raw.sprite,'base64');
 for(let y=0;y<83;y++)for(let x=0;x<150;x++){
  const i=4*(y*150+x),j=4*((y+6)*160+x+5);
  if(!sprite[i+3])continue;
  sprite.copy(tile,j,i,i+3);tile[j+3]=Math.round(sprite[i+3]*.80);
 }
 fs.writeFileSync(path.join(out,m+'-badge.json'),JSON.stringify({rgba:tile.toString('base64')}));
}
console.log('PASS generated compact, large, and guarded badge assets');
