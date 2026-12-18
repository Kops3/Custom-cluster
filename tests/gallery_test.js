'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os'),Module=require('module'),crypto=require('crypto');
const stage=path.resolve(process.argv[2]),stub=path.resolve(process.argv[3]),js=path.join(stage,'source/javascript');
const original=Module._load;Module._load=function(req){if(/cluster_render_client|cluster-render|\/diag$|\/readonly-diag$/.test(req))throw Error('forbidden module '+req);return original.apply(this,arguments);};
const {Gallery,FIRST_DELAY,RETRY_DELAY}=require(path.join(js,'gallery'));
const db=require(path.join(js,'kit','pack')).open(path.join(js,'data'));
const hashes=[],hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function image(name,b){assert.equal(name,'ART_GFX');assert(Buffer.isBuffer(b));assert.equal(b.readUInt32BE(16),960);assert.equal(b.readUInt32BE(20),312);hashes.push(hash(b));return Promise.resolve();}
const hu=require(stub).headUnit(stage,{live:true,dataDir:fs.mkdtempSync(path.join(os.tmpdir(),'gengar-gallery-')),image});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<150;i++){if(fn())return;await wait(30);}throw Error('gallery timeout');}
async function main(){
 // Use the real stub's display pipeline, not a replacement ui.image.
 await hu.start();await until(()=>hu.ui.isVisible('MAIN'));assert.equal(hashes.length,0);
 for(const name of ['COMFORT','ECO','SPORT','PLUS']){
  const n=hashes.length;hu.ui.comp(name).emit('action',{});await until(()=>hashes.length===n+1);
  assert(hu.ui.isVisible('ART'));assert(!hu.ui.isVisible('MAIN'));
  assert.equal(hashes[n],hash(Buffer.from(db.json(name.toLowerCase()+'.json').png,'base64')));
  hu.ui.comp('COMFORT').emit('action',{});await wait(80);assert.equal(hashes.length,n+1);
  await hu.ui.close('ART');assert(hu.ui.isVisible('MAIN'));
  await wait(RETRY_DELAY+100);assert.equal(hashes.length,n+1);
 }
 assert.equal(new Set(hashes).size,4);
 const n=hashes.length;await hu.ui.close('MAIN');hu.ui.comp('COMFORT').emit('action',{});await wait(FIRST_DELAY+100);assert.equal(hashes.length,n);
 await hu.ui.open('MAIN');assert.equal(hashes.length,n);
 hu.ui.comp('PLUS').emit('action',{});await until(()=>hashes.length===n+2);assert.equal(hashes[n],hashes[n+1]);assert.equal(hashes[n],hashes[n-1]);
 await wait(RETRY_DELAY+100);assert.equal(hashes.length,n+2);await hu.ui.close('ART');
 assert.equal(Object.keys(hu.subs||{}).length,0);assert.deepEqual(hu.spec.signals||{},{});
 // Reproduce a missed ART visibility callback: explicit open still sends the selected PNG.
 const raw=[],log={info(){},warn(){}};
 let menu=true;
 const fake={isVisible:k=>k==='MAIN'&&menu,open:async k=>{assert.equal(k,'ART');menu=false;},image:async (k,b)=>{assert.equal(k,'ART_GFX');raw.push(hash(b));}};
 const g=new Gallery(fake,db,log);
 await g.select('eco');await until(()=>raw.length===1);
 assert.equal(raw[0],hash(Buffer.from(db.json('eco.json').png,'base64')));
 await wait(RETRY_DELAY+100);assert.equal(raw.length,1);
 g.visibility('ART',false);menu=true;await g.select('sport');g.visibility('ART',true);
 await until(()=>raw.length===2);assert.equal(raw[1],hash(Buffer.from(db.json('sport.json').png,'base64')));
 g.visibility('ART',false);await wait(RETRY_DELAY+100);assert.equal(raw.length,2);
 menu=true;await g.select('comfort');g.visibility('ART',true);g.visibility('ART',false);
 await wait(FIRST_DELAY+100);assert.equal(raw.length,2);
 console.log('PASS: four distinct proven-size PNGs via display pipeline; missed visibility fallback, bounded retry, navigation cancellation, no custom signals');
}
main().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
