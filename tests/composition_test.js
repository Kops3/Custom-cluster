'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const app='../apps/gengar_cluster/',{Renderer}=require(app+'render'),{Composition,validate,inside,over,W,H,MAX_ALPHA}=require(app+'composition');
const db={json:f=>JSON.parse(fs.readFileSync(path.join(__dirname,app,'data',f),'utf8'))};
const r=new Renderer(db),s={mode:'comfort',rpm:700,oil:170,coolant:190,speed:0,stage:'P'};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
let n=0;
function test(name,f){f();console.log('PASS '+name);n++;}
test('straight alpha and bounded compositing',()=>{let b=Buffer.alloc(W*H*4);over(b,320,70,[200,100,50],.5);let i=(70*W+320)*4;assert.deepEqual(Array.from(b.slice(i,i+4)),[200,100,50,128]);over(b,320,70,[20,50,200],.5);assert(b[i+3]<=MAX_ALPHA);over(b,0,0,[255,255,255],1);assert.equal(b[3],0);assert(validate(b));});
test('all four real artwork variants satisfy guard and alpha cap',()=>{const hashes=[];for(const m of ['comfort','eco','sport','plus']){const b=r.frame(Object.assign({},s,{mode:m}),1000,false);assert(validate(b));assert(b.some((x,i)=>i%4===3&&x>0));hashes.push(hash(b));}assert.equal(new Set(hashes).size,4);});
test('every pixel outside experimental island zero across animation sequence',()=>{const c=new Composition(r.art);for(let i=0;i<48;i++){let b=c.frame(Object.assign({},s,{mode:['comfort','eco','sport','plus'][Math.floor(i/12)],rpm:700+i*120}),i*100,true,{opacity:i<4?i/4:i>43?(47-i)/4:1,shift:i%12/12});assert(validate(b));for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!inside(x,y))assert.equal(b.readUInt32LE((y*W+x)*4),0);}});
test('invalid frame and corrupted reserved pixel fail',()=>{assert(!validate(Buffer.alloc(4)));let b=r.frame(s,0,false);b[0]=1;assert(!validate(b));assert.throws(()=>r.frame(Object.assign({},s,{rpm:NaN}),0,true));});
test('motion and shift respond to time, shutdown fades to fully transparent',()=>{const c=new Composition(r.art);let a=c.frame(s,0,true,{opacity:1,shift:-1}),b=c.frame(Object.assign({},s,{rpm:6000}),400,true,{opacity:1,shift:.4}),z=c.frame(s,800,true,{opacity:0,shift:-1});assert.notEqual(hash(a),hash(b));assert(z.every(x=>x===0));});
test('motion disabled and thermal state suppress animation',()=>{const c=new Composition(r.art);assert.equal(hash(c.frame(s,0,false)),hash(c.frame(s,1000,false,{opacity:.2,shift:.3})));const hot=Object.assign({},s,{oil:270});assert.equal(hash(c.frame(hot,0,true,{opacity:1,shift:.1})),hash(c.frame(hot,900,true,{opacity:.2,shift:.9})));});
console.log('PASS '+n+' composition tests');
