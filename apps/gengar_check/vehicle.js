'use strict';
// The foreground check owns these readers. It never derives Park from speed,
// the selected artwork, NP, a saved value, or a missing subscription.
const {IFACE,FIELD,decode}=require('./drive_mode');
const {selection,stage,condition,rpm,speed}=require('./safety');
const VEHICLE='de.bmw.infrastructure.VehicleInformation';
const SPECS=[
 ['speed','de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2',400,1200,v=>speed(v.speedVehicleCentreOfGravity)],
 ['park',VEHICLE,'DataPowerTrain2',0,2500,v=>selection(v.statusGearSelectionDrive)],
 ['alternate',VEHICLE,'statusGearboxDrive',0,2500,v=>stage(v.statusActualStageDrive)],
 ['state','de.bmw.infrastructure.VehicleCondition','VehicleCondition',0,2500,v=>condition(v.statusConditionVehicle)],
 ['rpm','de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2',800,1500,v=>rpm(v.actualValueRPMEngineCrankshaft)],
 ['mode',IFACE,FIELD,1500,5000,decode]
];
const ageLimit={};SPECS.forEach(s=>{ageLimit[s[0]]=s[4];});
function close(proxy){
 if(proxy&&proxy.shutdown)Promise.resolve().then(()=>proxy.shutdown()).catch(()=>{});
}
class Vehicle {
 constructor(signals,clock,changed){
  this.signals=signals;this.clock=clock;this.changed=changed;
  this.closed=false;this.groups={};this.samples={};this.requests={};this.lastRead={};
 }
 start(){
  for(const key of new Set(SPECS.map(s=>s[1]))){
   const group=this.groups[key]={available:false,rows:SPECS.filter(s=>s[1]===key)};
   this.connect(key,group).catch(()=>this.available(group,false));
  }
 }
 available(group,on){
  if(this.closed)return;
  if(!on){
   group.rows.forEach(([k])=>{delete this.samples[k];delete this.lastRead[k];});
   group.epoch=(group.epoch||0)+1;
  }
  group.available=!!on;this.changed();
 }
 async connect(iface,group){
  const s=this.signals;
  const proxy=await s.proxy(iface,'1');
  if(this.closed){close(proxy);return;}
  group.proxy=proxy;
  await s.onAvailable(proxy,v=>this.available(group,v));
  for(const row of group.rows){
   if(this.closed)return;
   if(row[0]==='mode')continue;
   await s.on(proxy,row[2],value=>{
    if(this.closed||!group.available)return;
    this.accept(row,value,this.clock());
   });
  }
 }
 accept(row,value,at){
  if(this.closed)return;
  let v=null;
  try{if(value&&typeof value==='object')v=row[5](value);}catch(e){}
  this.samples[row[0]]={v,at};
  this.changed();
 }
 tick(){
  if(this.closed)return;
  const now=this.clock();
  for(const row of SPECS){
   const [k,iface,field,interval]=row,g=this.groups[iface];
   if(!interval||!g||!g.available||!g.proxy||this.requests[k]||
     (this.lastRead[k]!=null&&now-this.lastRead[k]<interval))continue;
   const prev=this.samples[k],epoch=g.epoch;
   this.lastRead[k]=now;this.requests[k]=true;
   // Keep the original request time, and reject responses that cross a
   // notification or an availability edge. Never refresh from cached state.
   Promise.resolve().then(()=>{
    if(!this.closed&&g.available&&epoch===g.epoch)return g.proxy.getValue(field,interval);
   }).then(value=>{
    const age=this.clock()-now;
    if(!this.closed&&g.available&&epoch===g.epoch&&prev===this.samples[k]&&age>=0&&age<=interval)
     this.accept(row,value,now);
   }).catch(()=>{}).then(()=>{this.requests[k]=false;});
  }
 }
 value(k){
  const s=this.samples[k],age=s?this.clock()-s.at:-1;
  return s&&age>=0&&age<=ageLimit[k]?s.v:null;
 }
 reason(){
  if(this.closed)return 'Check closed';
  for(const [k,iface] of SPECS){
   if(k==='alternate'&&!this.samples.alternate)continue;
   const label={park:'Park',alternate:'Selector A',state:'Ignition',mode:'Drive mode',rpm:'RPM',speed:'Speed'}[k];
   const g=this.groups[iface],v=this.value(k);
   if(!g||!g.available)return label+' offline';
   if(v==null)return label+(!this.samples[k]?' pending':this.samples[k].v==null?' invalid':' stale');
   if(k==='speed'&&v!==0)return 'Vehicle moving';
   if(k==='park'&&v!=='P')return 'Park required';
   if(k==='alternate'&&v!=='P')return 'Selector mismatch';
   if(k==='state'&&v!==7&&v!==10)return 'Ignition state blocked';
  }
  return '';
 }
 stop(){
  if(this.closed)return;
  this.closed=true;
  for(const iface of Object.keys(this.groups))close(this.groups[iface].proxy);
  this.samples={};
 }
}
module.exports={Vehicle,SPECS};
