'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os'),Module=require('module'),crypto=require('crypto');
const stage=path.resolve(process.argv[2]),stub=path.resolve(process.argv[3]),js=path.join(stage,'source/javascript');
const original=Module._load;Module._load=function(req){if(/cluster_render_client|cluster-render|\/diag$|\/readonly-diag$/.test(req))throw Error('forbidden module '+req);return original.apply(this,arguments);};
const {Gallery}=require(path.join(js,'gallery'));
const db=require(path.join(js,'kit','pack')).open(path.join(js,'data'));
const hashes=[],hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const expected=m=>hash(Buffer.from(db.json(m+'.json').png,'base64'));
function image(name,b){assert.equal(name,'MAIN_GFX');assert(Buffer.isBuffer(b));assert(['960x312','1600x520'].indexOf(b.readUInt32BE(16)+'x'+b.readUInt32BE(20))>=0);hashes.push(hash(b));return Promise.resolve();}
const hu=require(stub).headUnit(stage,{live:true,dataDir:fs.mkdtempSync(path.join(os.tmpdir(),'gengar-gallery-')),image});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<150;i++){if(fn())return;await wait(30);}throw Error('gallery timeout');}
async function main(){
 const spec=hu.spec;assert.equal(spec.screens[0].name,'MAIN');assert.equal(spec.screens[0].kind,'canvas');
 await hu.start();await until(()=>hashes.length===1);assert(hu.ui.isVisible('MAIN'));assert.equal(hashes[0],expected('comfort'));
 for(const name of ['ECO','SPORT','PLUS','COMFORT']){
  const n=hashes.length;
  hu.ui.comp('BTN_THEMES').emit('action',{});await until(()=>hu.ui.isVisible('THEMES'));
  assert(!hu.ui.isVisible('MAIN'));assert.equal(hashes.length,n);
  hu.ui.comp(name).emit('action',{});await until(()=>hashes.length===n+1);
  assert(hu.ui.isVisible('MAIN'));assert(!hu.ui.isVisible('THEMES'));assert.equal(hashes[n],expected(name.toLowerCase()));
 }
 assert.equal(new Set(hashes).size,4);
 hu.ui.comp('BTN_SIZE').emit('action',{});await until(()=>hashes[hashes.length-1]===expected('comfort-large'));
 hu.ui.comp('BTN_SIZE').emit('action',{});await until(()=>hashes[hashes.length-1]===expected('comfort'));
 const n=hashes.length;
 hu.ui.comp('BTN_THEMES').emit('action',{});await until(()=>hu.ui.isVisible('THEMES'));
 await hu.ui.close('THEMES');await until(()=>hashes.length>n);assert.equal(hashes[hashes.length-1],expected('comfort'));
 assert(hu.ui.isVisible('MAIN'));
 await hu.ui.close('MAIN');const hidden=hashes.length;
 hu.ui.comp('ECO').emit('action',{});hu.ui.comp('BTN_THEMES').emit('action',{});await wait(100);assert.equal(hashes.length,hidden);
 await hu.ui.open('MAIN');await until(()=>hashes.length===hidden+1);assert.equal(hashes[hidden],expected('comfort'));
 assert.equal(Object.keys(hu.subs||{}).length,0);assert.equal(hu.spec.screens[2].name,"CHECK");
 // Simulate a missing THEMES visibility notification and delayed MAIN return.
 const drawn=[],log={info(){},warn(){}};
 let mainVisible=true;
 const fake={isVisible:k=>k==='MAIN'&&mainVisible,open:async k=>{assert.equal(k,'THEMES');mainVisible=false;},close:async k=>{assert.equal(k,'THEMES');},image:async(k,b)=>{assert.equal(k,'MAIN_GFX');drawn.push(hash(b));},text:async()=>{},visible:async()=>{},enabled:async()=>{}};
 const g=new Gallery(fake,db,log);
 await g.show();assert.equal(drawn[0],expected('comfort'));
 await g.openMenu();await g.select('sport');assert.equal(drawn[1],expected('sport'));
 mainVisible=true;g.visibility('MAIN',true);await until(()=>drawn.length===3);
 assert.equal(drawn[2],expected('sport'));
 let saved;
 const settings={set(k,v){assert.equal(k,'manualMode');saved=v;},get(){return saved;}};
 const h=new Gallery(fake,db,log,settings);
 await h.openMenu();await h.select('plus');assert.equal(saved,'plus');
 const j=new Gallery(fake,db,log,settings);assert.equal(j.mode,'plus');assert(!j.auto);
 mainVisible=true;
 fake.image=async(k,b)=>{if(b.readUInt32BE(16)>960)throw Error('resource');drawn.push(hash(b));};
 await j.toggleSize();assert(!j.large);assert.equal(drawn[drawn.length-1],expected('plus'));
 console.log('PASS four themes, hidden clicks, navigation, compact restore, saved choice, gallery opens no renderer');
}
main().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});

