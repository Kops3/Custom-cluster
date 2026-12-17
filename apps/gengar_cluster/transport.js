'use strict';
// One complete zero-initialized frame per new layer, then the entire guarded island.
// Sending the whole island (including transparent pixels) clears previous effects.
const {BOX,W,H,validate}=require('./composition');
const RECT=Object.freeze({x:BOX.x,y:BOX.y,w:BOX.w,h:BOX.h});
function framePacket(b,initial){
 if(!validate(b))throw Error('composition boundary violation');
 if(initial)return {rects:null,pixels:b};
 const r=RECT,pixels=Buffer.alloc(r.w*r.h*4);
 for(let y=0;y<r.h;y++)b.copy(pixels,y*r.w*4,((r.y+y)*W+r.x)*4,((r.y+y)*W+r.x+r.w)*4);
 return {rects:[{x:r.x,y:r.y,w:r.w,h:r.h}],pixels};
}
module.exports={framePacket,RECT};
