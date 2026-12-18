'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),os=require('os');
const js=path.resolve(process.argv[2],'source/javascript'),kit=path.join(js,'kit');
const {Display}=require(path.join(kit,'display'));
const db=require(path.join(kit,'pack')).open(path.join(js,'data'));
const png=Buffer.from(db.json('comfort.json').png,'base64');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gallery-test-'));
const log={info(){},warn(){},debug(){}};
const spec=require(path.join(kit,'app-spec.json'));
const entry=fs.readFileSync(path.join(js,'app.js'),'utf8');
assert(entry.indexOf("process.env.MGU_RENDERER='software'")>=0);
assert(entry.indexOf("process.env.MGU_RENDERER='software'")<entry.indexOf("require('./kit/mgu')"));
process.env.MGU_RENDERER='software';
async function test(file,fail,patched){
 const src=fs.readFileSync(file,'utf8');
 const Ui=vm.runInNewContext(src.slice(src.indexOf('class Ui {'),src.indexOf('/* ---------------- home-screen widget'))+'\nUi',
 {Buffer,fs,path,log,HmiText:class {},RHMI_RES:fail==='WRITE'?path.join(dir,'absent'):dir,RUN_TAG:'bench',setTimeout,clearTimeout});
 let sent=false,hidden=false;
 const graphic={async setValue(row,cell,h,t){
  assert.deepEqual([row,cell,h,t],[0,'Graphic',42,'Asset']);
  if(fail==='SET')throw Error('set failed');sent=true;
 }};
 const bundle={async createResourceHandles(files){
  assert(fs.readFileSync(files[0]).equals(png));if(fail==='CREATE')throw Error('refused');
 },getResourceHandle(){return fail==='HANDLE'?null:42;}};
 const ui=new Ui({rhmiApplication:{getByName:k=>k==='MAIN_GFX'&&fail!=='COMPONENT'?graphic:null,getResourceBundle(){if(fail==='BUNDLE')throw Error('bundle');return bundle;}}});
 const d=ui.display=new Display(ui,log,spec,{get(){},onChange(){}},()=>({}));
 assert(!d.gpu&&!d.poll);
 ui.visible=(k,v)=>{hidden=!v;};
 d.gpu={ready:true,native:true,touch:true,screen:{w:1920,h:720}};
 d._hmiBar();assert(hidden);d.gpu=null;d._hmiBar();assert(!hidden);
 await ui.image('MAIN_GFX',png);
 assert.equal(sent,!fail);
 if(patched)assert.equal(ui.galleryStage,fail?'ERR '+fail:'SENT');
 else assert.equal(ui.galleryStage,undefined);
}
(async()=>{
 await test(process.argv[3],'CREATE',false);
 console.log('PASS original Ui.image resolves despite rejected resource creation; simulated GPU ownership hides bar');
 for(const fail of ['COMPONENT','BUNDLE','WRITE','CREATE','HANDLE','SET',null])await test(path.join(kit,'mgu.js'),fail,true);
 console.log('PASS real kit Ui and Display with simulated SDK, six error stages and successful PNG assignment');
})().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});

