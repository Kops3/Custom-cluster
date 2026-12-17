'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os'),Module=require('module'),crypto=require('crypto');
const stage=path.resolve(process.argv[2]),stub=path.resolve(process.argv[3]),js=path.join(stage,'source/javascript');
const original=Module._load;Module._load=function(req){if(/cluster_render_client|cluster-render|\/diag$|\/readonly-diag$/.test(req))throw Error('forbidden module '+req);return original.apply(this,arguments);};
const hu=require(stub).headUnit(stage,{live:true,dataDir:fs.mkdtempSync(path.join(os.tmpdir(),'gengar-gallery-')),image:()=>Promise.resolve()});
const hashes=[];hu.ui.image=async(name,b)=>{assert.equal(name,'ART_GFX');assert(Buffer.isBuffer(b));assert.equal(b.readUInt32BE(16),1600);assert.equal(b.readUInt32BE(20),520);hashes.push(crypto.createHash('sha256').update(b).digest('hex'));};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await wait(30);}throw Error('gallery timeout');}
async function main(){
 hu.start();await until(()=>hu.ui.isVisible('MAIN'));assert.equal(hashes.length,0);
 for(const name of ['COMFORT','ECO','SPORT','PLUS']){
  const n=hashes.length;hu.ui.comp(name).emit('action',{});await until(()=>hashes.length===n+1);
  assert(hu.ui.isVisible('ART'));assert(!hu.ui.isVisible('MAIN'));
  // A click while the artwork is visible must not change the selected image.
  hu.ui.comp('COMFORT').emit('action',{});await wait(80);assert.equal(hashes.length,n+1);
  await hu.ui.close('ART');assert(hu.ui.isVisible('MAIN'));
 }
 assert.equal(new Set(hashes).size,4);
 const n=hashes.length;await hu.ui.close('MAIN');hu.ui.comp('COMFORT').emit('action',{});await wait(150);assert.equal(hashes.length,n);
 await hu.ui.open('MAIN');assert.equal(hashes.length,n);
 hu.ui.comp('PLUS').emit('action',{});await until(()=>hashes.length===n+1);assert.equal(hashes[n],hashes[n-1]);
 assert.equal(Object.keys(hu.subs||{}).length,0);
 assert.deepEqual(hu.spec.signals||{},{});
 console.log('PASS: native RHMI menu and separate artwork screen, four distinct 1600x520 packed PNGs, no background image updates or custom signal subscriptions');
}
main().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
