'use strict';
// Bounded read-only refresh. Request receipt is not proof of ECU sample time.
// Do not let a delayed getter replace any newer notification or revive stale Park.
const FIELDS={speed:['de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2',500],mode:['de.bmw.infotainment.drivingexcitement.FES','statusFESVehicleDynamicSwitchHMI',2000]};
function makeRefresh(ctx,subs,gate,clock,enabled,handlers){
 const pending=Object.create(null),last=Object.create(null);
 return function refresh(){
  if(!enabled())return;
  Object.keys(FIELDS).forEach(key=>{
   const [iface,field,interval]=FIELDS[key],s=subs[key],t=clock();
   if(!s||s.available!==true||s.error||pending[key]||(last[key]!==undefined&&t-last[key]<interval))return;
   last[key]=t;
   try{
    const cfg=ctx.signals.loadConfig(iface);
    if(!cfg.fields||!cfg.fields[field]||!cfg.fields[field].getter||!s.proxy||typeof s.proxy.getValue!=='function')return;
    const prior=gate.values[key];pending[key]=true;
    Promise.resolve(s.proxy.getValue(field,3000)).then(value=>{
     const age=clock()-t;
     if(enabled()&&subs[key]===s&&s.available===true&&!s.error&&gate.values[key]===prior&&age>=0&&age<=interval)handlers[key](value);
    }).catch(()=>{}).then(()=>{pending[key]=false;});
   }catch(e){pending[key]=false;}
  });
 };
}
module.exports={makeRefresh};
