'use strict';
const assert=require('assert'),path=require('path');
const js=path.resolve(process.argv[2],'source/javascript');
const {Vehicle,SPECS}=require(path.join(js,'vehicle'));
const {DriveMode,FIELD,decode,STALE}=require(path.join(js,'drive_mode'));
const {Gallery}=require(path.join(js,'gallery'));
const db=require(path.join(js,'kit/pack')).open(path.join(js,'data'));
const flush=()=>new Promise(r=>setImmediate(r));
const sample=v=>({actualValueModeDrivingExperience:v});
const good={speed:{speedVehicleCentreOfGravity:0},park:{statusGearSelectionDrive:3},alternate:{statusActualStageDrive:'P'},rpm:{actualValueRPMEngineCrankshaft:2800},state:{statusConditionVehicle:10},mode:sample('COMFORT')};
function signals(values){
 const seen={},subs={},available={};let closed=0;
 const api={
  async proxy(iface,inst){
   assert.equal(inst,'1');
   const p={iface,async getValue(field){
    const row=SPECS.find(r=>r[1]===iface&&r[2]===field);
    assert(row&&row[3]);return values[row[0]];
   },shutdown(){closed++;}};
   seen[iface]=p;return p;
  },
  async onAvailable(p,fn){available[p.iface]=fn;fn(true);},
  async on(p,field,fn){subs[field]=fn;}
 };
 return {api,subs,available,seen,closed:()=>closed};
}
async function vehicle(){
 let now=0,failures=0;
 const data=Object.assign({},good),fake=signals(data),v=new Vehicle(fake.api,()=>now,()=>{if(v.reason())failures++;});
 assert(v.reason());v.start();await flush();assert.equal(Object.keys(fake.seen).length,5);
 const emit=(k,value)=>fake.subs[SPECS.find(r=>r[0]===k)[2]](value);
 const updates=()=>['speed','rpm','park','alternate','state'].forEach(k=>emit(k,good[k]));
 updates();assert(v.reason());v.tick();await flush();assert.equal(v.reason(),'');
 for(const [k,field,invalid] of [
  ['speed','speedVehicleCentreOfGravity',[1,64,1024,-1,65535,null,'0',NaN,{},[0]]],
  ['park','statusGearSelectionDrive',['NP','N','D','R',1,2,4,5,'_1',null,{},['P']]],
  ['alternate','statusActualStageDrive',[3,4,'D','N','R','?',{},['P']]],
  ['state','statusConditionVehicle',[8,12,15,0,'unknown',['FAHREN']]],
  ['rpm','actualValueRPMEngineCrankshaft',[-1,65535,'0',null]]
 ]){
  for(const x of invalid){emit(k,{[field]:x});assert(v.reason(),k+' invalid');}
  emit(k,good[k]);assert.equal(v.reason(),'');
 }
 now=1201;assert(/Speed stale/.test(v.reason()));updates();
 now=2600;emit('speed',good.speed);emit('rpm',good.rpm);assert.equal(v.reason(),'');
 now=3702;emit('speed',good.speed);emit('rpm',good.rpm);assert(/Park stale/.test(v.reason()));
 updates();now=5001;updates();assert(/Drive mode stale/.test(v.reason()));
 v.tick();await flush();assert.equal(v.reason(),'');
 const iface=SPECS[1][1];fake.available[iface](false);assert(v.reason());fake.available[iface](true);assert(v.reason());
 updates();assert.equal(v.reason(),'');
 // A late zero-speed getter cannot supersede a newer moving notification.
 let reply;data.speed=new Promise(r=>{reply=r;});
 now+=410;v.tick();await flush();emit('speed',{speedVehicleCentreOfGravity:64});
 reply(good.speed);await flush();assert.equal(v.reason(),'Vehicle moving');
 // Simulate a trip with fresh Park erroneously stuck true. Never authorize a moving frame.
 let blocked=0;
 for(let i=1;i<=3600;i++){
  now+=100;const raw=1+(i*73)%8192;
  data.speed={speedVehicleCentreOfGravity:raw};data.mode=sample(1+i%9);
  ['rpm','park','alternate','state'].forEach(k=>emit(k,good[k]));emit('speed',data.speed);v.tick();await flush();
  if(v.reason()==='Vehicle moving')blocked++;
 }
 assert.equal(blocked,3600);
 v.stop();updates();await flush();assert(v.reason());assert.equal(fake.closed(),5);
 console.log('PASS vehicle signals, malformed values, stale getter race, loss, and 3600 moving samples blocked');
}
async function modes(){
 for(const [k,values] of Object.entries({eco:[7,8,9,'ECO PRO','ECO_PRO_EFFICIENT'],comfort:[4,5,6,'comfort'],sport:[1,3,'SPORT_DYNAMIC'],plus:[2,'SPORT_EXPERT','sport+']})){
  for(const v of values)assert.equal(decode(sample(v)),k);
 }
 for(const v of [null,false,'',{},0,31,'invalid',[1]])assert.strictEqual(decode(sample(v)),null);
 let now=0,visible=true,m=sample(7),closed=0;
 const tasks=new Set(),events=[];
 const clock={now:()=>now,after:(fn,ms)=>{const job={fn,at:ms+now};tasks.add(job);return job;},cancel:j=>tasks.delete(j)};
 async function advance(ms){
  now+=ms;
  for(const t of Array.from(tasks))if(tasks.has(t)&&t.at<=now){tasks.delete(t);t.fn();}
  await flush();
 }
 const api={loadConfig:()=>({fields:{[FIELD]:{getter:true}}}),proxy:async()=>({getValue:async()=>m,shutdown(){closed++;}})};
 const d=new DriveMode(api,()=>visible,(v,why)=>events.push(v||why),clock);
 await d.start();await flush();assert.deepEqual(events,['eco']);
 await advance(1200);assert.equal(events.length,1);
 m=sample(2);await advance(1200);assert.equal(events[1],'plus');
 m=null;await advance(STALE+1);assert.equal(events[2],'No drive mode');assert(!d.session);
 m=sample('other');await d.start();await flush();assert.equal(events[3],'Unknown drive mode');
 m=sample(1);await d.start();visible=false;await advance(1200);assert(!d.session);assert(!tasks.size);
 let done;m=new Promise(r=>{done=r;});visible=true;await d.start();d.stop();done(sample(3));await flush();
 assert(!tasks.size);assert.equal(closed,4);assert.equal(events.length,5);
 let menu=false;
 const ui={isVisible:k=>k==='MAIN'?!menu:k==='THEMES'&&menu,open:async()=>{menu=true;},close:async()=>{menu=false;},text:async()=>{},image:async()=>{},visible:async()=>{},enabled:async()=>{}};
 const g=new Gallery(ui,db,{info(){},warn(){}},null,api);
 m=sample(7);await g.openMenu();await g.select('auto');await flush();assert.equal(g.mode,'eco');assert(g.auto);
 g.focus(false);assert(!g.drive.session);
 m=sample('unknown');g.focus(true);await flush();assert.equal(g.mode,'comfort');assert(!g.auto);
 console.log('PASS FES decode, auto theme, manual fallback, visibility loss, deadline, cancellation');
}
vehicle().then(modes).then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
