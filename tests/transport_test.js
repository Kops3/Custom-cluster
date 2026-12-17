'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
const app='../apps/gengar_cluster/',{Renderer}=require(app+'render'),{validate,W,H}=require(app+'composition'),{framePacket,RECT}=require(app+'transport');
const db={json:f=>JSON.parse(fs.readFileSync(path.join(__dirname,app,'data',f),'utf8'))};
const r=new Renderer(db);
let screen=null;let bytes=0;
for(let i=0;i<64;i++){
 const s={mode:['comfort','eco','sport','plus'][Math.floor(i/16)],rpm:700+i*85,oil:175,coolant:190};
 const b=r.frame(s,i*100,true),p=framePacket(b,i===0);
 if(i===0){assert.equal(p.rects,null);screen=Buffer.from(p.pixels);}
 else {assert.deepEqual(p.rects,[RECT]);assert.equal(p.pixels.length,192*104*4);let off=0;const q=p.rects[0];for(let row=0;row<q.h;row++){p.pixels.copy(screen,((q.y+row)*W+q.x)*4,off,off+q.w*4);off+=q.w*4;}}
 assert(screen.equals(b));assert(validate(screen));bytes+=p.pixels.length;
}
const blank=Buffer.alloc(W*H*4),p=framePacket(blank,false);assert(p.pixels.every(x=>x===0));
blank[0]=1;assert.throws(()=>framePacket(blank,false));assert.throws(()=>framePacket(Buffer.alloc(2),true));
assert.equal(framePacket(Buffer.alloc(W*H*4),true).pixels.length,614400);
console.log('PASS partial transport: 64 reconstructed frames equal original, transparent clearing, invalid frames rejected; '+bytes+' payload bytes');
