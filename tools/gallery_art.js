'use strict';
// Host-only artwork generator. Converts existing project sprite PNG-equivalent RGBA to
// static 1600x520 center-display cards. No live or simulated instrument readings.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const src=path.resolve(__dirname,'../apps/gengar_cluster/data'),out=process.argv[2];
const W=1600,H=520;
function crc(b){let v=-1;for(const x of b){v^=x;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);}return(v^-1)>>>0;}
function chunk(name,data){const n=Buffer.from(name),p=Buffer.concat([n,data]),l=Buffer.alloc(4),s=Buffer.alloc(4);l.writeUInt32BE(data.length);s.writeUInt32BE(crc(p));return Buffer.concat([l,p,s]);}
function png(b){const h=Buffer.alloc(13);h.writeUInt32BE(W,0);h.writeUInt32BE(H,4);h[8]=8;h[9]=6;const scan=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)b.copy(scan,y*(W*4+1)+1,y*W*4,(y+1)*W*4);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);}
for(const m of ['comfort','eco','sport','plus']){
 const a=JSON.parse(fs.readFileSync(path.join(src,m+'.json'),'utf8')),sprite=Buffer.from(a.sprite,'base64'),c=[1,3,5].map(i=>parseInt(a.accent.slice(i,i+2),16));
 if(sprite.length!==150*83*4||c.some(x=>!Number.isFinite(x)))throw Error('bad source artwork');
 const b=Buffer.alloc(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=(y*W+x)*4,glow=Math.max(0,1-Math.hypot((x-800)/800,(y-260)/340))*.25;
  for(let j=0;j<3;j++)b[p+j]=Math.round([10,8,19][j]+c[j]*glow);b[p+3]=255;
  if((y===16||y===503)&&x>100&&x<1500){for(let j=0;j<3;j++)b[p+j]=c[j];}
  const u=Math.floor((x-425)/5),v=Math.floor((y-52)/5);
  if(u>=0&&u<150&&v>=0&&v<83){const q=(v*150+u)*4,alpha=sprite[q+3]/255;for(let j=0;j<3;j++)b[p+j]=Math.round(b[p+j]*(1-alpha)+sprite[q+j]*alpha);}
 }
 fs.writeFileSync(path.join(out,m+'.json'),JSON.stringify({png:png(b).toString('base64')}));
}
console.log('PASS generated four static theme cards from original artwork');
