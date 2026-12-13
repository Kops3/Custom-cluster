'use strict';
// Parked-only commissioning controller. No vehicle setters, diagnostic requests, SSH or autostart.
const {Gate,speed,rpm,temp,stage,condition,mode,numeric}=require('./safety');
const {W,H}=require('./render');
const IF={speed:'de.bmw.infotainment.vehicle.Vehicle2',gear:'de.bmw.infrastructure.VehicleInformation',condition:'de.bmw.infrastructure.VehicleCondition',rpm:'de.bmw.infotainment.vehicle.CDS',mode:'de.bmw.infotainment.drivingexcitement.FES',fuel:'de.bmw.infotainment.KombiIF'};
class Controller {
 constructor(ctx,renderer,makeClient,clock){this.ctx=ctx;this.renderer=renderer;this.makeClient=makeClient;this.clock=clock||Date.now;this.gate=new Gate(this.clock);this.subs={};this.cr=null;this.ref=0;this.timer=null;this.closed=false;this.settingReset=false;this.lastFrame=0;}
 log(s){this.ctx.log.info('[Gengar] '+s);}
 async start(){const ctx=this.ctx; // never re-arm from an earlier session
  ctx.settings.set('arm',false);
  ctx.settings.onChange((key,val)=>{if(key==='arm'&&!this.settingReset){if(val===true)this.arm();else this.release('manual off');}});
  if(ctx.ui&&typeof ctx.ui.onVisible==='function')ctx.ui.onVisible((name,visible)=>{if(name==='MAIN'&&!visible&&this.gate.armed)this.release('menu closed');});
  const put=(key,fn)=>(v)=>{try{this.gate.put(key,fn(v||{}));}catch(e){this.gate.put(key,null);}if(this.gate.armed&&!this.gate.poll())this.release(this.gate.reason);};
  const watch=async (key,handlers)=>{try{this.subs[key]=await ctx.signals.watch(IF[key],'1',handlers,ctx.log,{pollMs:500});}catch(e){this.log('signal '+key+' unavailable');}};
  await Promise.all([
   watch('speed',{statusCarSpeed2:put('speed',v=>speed(v.speedVehicleCentreOfGravity))}),
   watch('gear',{statusGearboxDrive:put('stage',v=>stage(v.statusActualStageDrive))}),
   watch('condition',{VehicleCondition:put('condition',v=>condition(v.statusConditionVehicle))}),
   watch('rpm',{statusEngineSpeed2:put('rpm',v=>rpm(v.actualValueRPMEngineCrankshaft)),statusEngineTemperature:v=>{this.gate.put('oil',temp(v&&v.temperatureEngineOilDrive));this.gate.put('coolant',temp(v&&v.temperatureEngineDrive));}}),
   watch('mode',{statusFESVehicleDynamicSwitchHMI:put('mode',v=>mode(v.actualValueModeDrivingExperience))}),
   watch('fuel',{statusRangeTankStatus:v=>{v=v||{};this.gate.put('fuel',numeric(v.fluidLevelFuelTank,0,254)?v.fluidLevelFuelTank:null);this.gate.put('range',numeric(v.range,0,4094)?v.range:null);}})
  ]);
  if(this.closed)return;
  this.timer=setInterval(()=>{try{this.tick();}catch(e){this.release('renderer exception: '+e.message);}},100);
  this.log('ready; enable parked preview manually after valid signals arrive');
 }
 available(){return ['speed','gear','condition','rpm','mode'].every(k=>this.subs[k]&&this.subs[k].available===true&&!this.subs[k].error);}
 visible(){try{return this.ctx.ui&&typeof this.ctx.ui.isVisible==='function'&&this.ctx.ui.isVisible('MAIN')===true;}catch(e){return false;}}
 arm(){if(this.cr||this.gate.armed)return false;if(this.closed||!this.available()||!this.visible()||!this.gate.arm()){this.release(this.gate.reason||'required providers or screen unavailable');return false;}try{
  const cr=this.makeClient();this.cr=cr;
  cr.on('ready',()=>{try{if(this.cr!==cr)return;if(!this.gate.poll()||!this.available()||!this.visible())return this.release('interlock lost before renderer ready');if(this.ref)return;this.ref=cr.image({target:'panel',klass:'overlay',x:480,y:180,w:960,h:360,iw:W,ih:H,z:0,exclusive:false,visible:true});if(!this.ref)throw Error('image rejected');this.send();}catch(e){this.release(e.message);}});
  cr.on('disconnected',()=>{if(this.cr===cr)this.release('renderer disconnected');});
  cr.on('refused',(op,ref,why)=>{if(this.cr===cr)this.release('renderer refused '+op+': '+why);});
  cr.on('layer',(ref,state,why)=>{if(this.cr===cr&&ref===this.ref&&['error','hidden','stalled','suspended'].indexOf(state)!==-1)this.release('layer '+state+': '+why);});
  cr.on('target',(name,state,holder,why,guideDisabled,disabled)=>{if(this.cr===cr&&name==='panel'&&(disabled||guideDisabled))this.release('renderer target disabled');});
  this.armedAt=this.clock();cr.connect();this.log('parked commissioning armed');return true;
 }catch(e){this.release(e.message);return false;}}
 send(){if(!this.cr||!this.ref)return;const b=this.renderer.frame(this.gate.snapshot(),this.clock(),this.ctx.settings.get('motion')===true);if(!this.cr.pixels(this.ref,null,b))throw Error('frame rejected');this.lastFrame=this.clock();}
 tick(){if(!this.gate.armed)return;if(!this.available()||!this.visible()||!this.gate.poll())return this.release(this.gate.reason||'interlock lost');if(!this.ref&&this.clock()-this.armedAt>3000)return this.release('renderer ready timeout');if(this.ref&&this.clock()-this.lastFrame>=500)this.send();}
 release(reason){const was=this.gate.armed||this.cr;this.gate.disarm(reason);const c=this.cr;const r=this.ref;this.cr=null;this.ref=0;if(c){try{if(r)c.drop(r);}catch(e){}try{c.close();}catch(e){}}if(this.ctx.settings.get('arm')===true){this.settingReset=true;try{this.ctx.settings.set('arm',false);}finally{this.settingReset=false;}}if(was)this.log('released: '+reason);}
 stop(){this.closed=true;clearInterval(this.timer);this.release('app exit');Object.keys(this.subs).forEach(k=>{let s=this.subs[k];if(s&&s.shutdown)try{s.shutdown();}catch(e){}});}
}
module.exports={Controller,IF};
