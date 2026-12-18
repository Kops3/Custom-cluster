'use strict';
// G20 FES, same instance and field as the commissioning app. No write or
// subscription permissions. One foreground getter at a time.
const IFACE='de.bmw.infotainment.drivingexcitement.FES';
const FIELD='statusFESVehicleDynamicSwitchHMI';
const GROUPS={
 comfort:['4','5','6','COMFORT','COMFORT_PLUS','COMFORT_INDIVIDUAL'],
 eco:['7','8','9','ECO_PRO_EFFICIENT','ECO_PRO','ECO_PRO_PLUS','ECO_PRO_INDIVIDUAL'],
 sport:['1','3','SPORT','SPORT_DYNAMIC','SPORT_INDIVIDUAL'],
 plus:['2','SPORT_EXPERT','SPORT_PLUS']
};
function decode(sample){
 const v=sample && sample.actualValueModeDrivingExperience;
 if(typeof v!=='string'&&!Number.isInteger(v))return null;
 const key=String(v).trim().toUpperCase().replace(/[ -]+/g,'_').replace(/^SPORT\+$/,'SPORT_PLUS');
 return Object.keys(GROUPS).find(m=>GROUPS[m].indexOf(key)>=0)||null;
}
function release(proxy){
 if(proxy&&typeof proxy.shutdown==='function')Promise.resolve().then(()=>proxy.shutdown()).catch(()=>{});
}
const TIMER={after:setTimeout,cancel:clearTimeout,now:()=>{const t=process.hrtime();return t[0]*1000+t[1]/1e6;}};
const INTERVAL=1200, TIMEOUT=1800, STALE=6000;
class DriveMode {
 constructor(signals,visible,notify,clock){
  this.signals=signals;this.visible=visible;this.notify=notify;this.clock=clock||TIMER;
  this.session=null;
 }
 stop(){
  const s=this.session;if(!s)return;
  this.session=null;this.clock.cancel(s.timer);this.clock.cancel(s.expire);
  release(s.proxy);
 }
 current(s){
  if(s!==this.session)return false;
  if(!this.visible()){this.stop();return false;}
  return true;
 }
 fail(s,reason){
  if(!this.current(s))return;
  this.stop();this.notify(null,reason);
 }
 deadline(s){
  this.clock.cancel(s.expire);
  s.expire=this.clock.after(()=>this.fail(s,'No drive mode'),STALE);
 }
 async start(){
  if(this.session||!this.visible())return;
  const s=this.session={last:null,proxy:null};
  this.deadline(s);
  try{
   const cfg=this.signals.loadConfig(IFACE);
   if(!cfg.fields||!cfg.fields[FIELD]||!cfg.fields[FIELD].getter)throw Error('no getter');
   const proxy=await this.signals.proxy(IFACE,'1');
   if(!this.current(s)){release(proxy);return;}
   s.proxy=proxy;
   if(!proxy||typeof proxy.getValue!=='function')throw Error('no reader');
   this.read(s);
  }catch(e){this.fail(s,'Drive mode unavailable');}
 }
 async read(s){
  if(!this.current(s))return;
  const t=this.clock.now();
  let sample;
  try{
   if(!s.proxy.isAvailable||s.proxy.isAvailable())sample=await s.proxy.getValue(FIELD,TIMEOUT);
  }catch(e){ /* transient errors are bounded by the deadline */ }
  if(!this.current(s))return;
  const elapsed=this.clock.now()-t;
  if(sample!=null&&elapsed>=0&&elapsed<=TIMEOUT){
   const mode=decode(sample);
   if(!mode){this.fail(s,'Unknown drive mode');return;}
   this.deadline(s);
   if(mode!==s.last){s.last=mode;this.notify(mode,null);}
  }
  if(this.current(s))s.timer=this.clock.after(()=>this.read(s),INTERVAL);
 }
}
module.exports={DriveMode,decode,IFACE,FIELD,INTERVAL,TIMEOUT,STALE};
