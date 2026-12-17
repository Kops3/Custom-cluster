'use strict';
// Parked-only commissioning controller. No vehicle setters, diagnostic requests, SSH or autostart.
const {Gate,speed,rpm,temp,stage,selection,condition,mode,numeric}=require('./safety');
const {W,H}=require('./render');
const {framePacket}=require('./transport');
const {makeRefresh}=require('./refresh');
const monotonic=()=>{const t=process.hrtime();return t[0]*1000+t[1]/1000000;};
const IF={speed:'de.bmw.infotainment.vehicle.Vehicle2',gear:'de.bmw.infrastructure.VehicleInformation',condition:'de.bmw.infrastructure.VehicleCondition',rpm:'de.bmw.infotainment.vehicle.CDS',mode:'de.bmw.infotainment.drivingexcitement.FES',fuel:'de.bmw.infotainment.KombiIF'};
class Controller {
 constructor(ctx,renderer,makeClient,clock,benchPermit){this.ctx=ctx;this.ui=ctx.ui||null;this.renderer=renderer;this.makeClient=makeClient;this.clock=clock||monotonic;this.benchPermit=benchPermit||(()=>false);this.shown=false;this.fullFrameSent=false;this.refresh=null;this.gate=new Gate(this.clock);this.subs={};this.cr=null;this.ref=0;this.timer=null;this.closed=false;this.settingReset=false;this.lastFrame=0;}
 log(s){this.ctx.log.info('[Gengar] '+s);}
 async start(){const ctx=this.ctx; // never re-arm from an earlier session
  ctx.settings.set('arm',false);
  ctx.settings.onChange((key,val)=>{if(key==='arm'&&!this.settingReset){if(val===true)this.arm();else this.release('manual off');}});
  const put=(key,fn)=>(v)=>{try{this.gate.put(key,fn(v||{}));}catch(e){this.gate.put(key,null);}if(this.gate.armed&&!this.gate.poll())this.release(this.gate.reason);};
  const watch=async (key,handlers)=>{try{this.subs[key]=await ctx.signals.watch(IF[key],'1',handlers,ctx.log);}catch(e){this.log('signal '+key+' unavailable');}};
  await Promise.all([
   watch('speed',{statusCarSpeed2:put('speed',v=>speed(v.speedVehicleCentreOfGravity))}),
   watch('gear',{statusGearboxDrive:put('stageA',v=>stage(v.statusActualStageDrive)),DataPowerTrain2:put('stage',v=>selection(v.statusGearSelectionDrive))}),
   watch('condition',{VehicleCondition:put('condition',v=>condition(v.statusConditionVehicle))}),
   watch('rpm',{statusEngineSpeed2:put('rpm',v=>rpm(v.actualValueRPMEngineCrankshaft)),statusEngineTemperature:v=>{this.gate.put('oil',temp(v&&v.temperatureEngineOilDrive));this.gate.put('coolant',temp(v&&v.temperatureEngineDrive));}}),
   watch('mode',{statusFESVehicleDynamicSwitchHMI:put('mode',v=>mode(v.actualValueModeDrivingExperience))}),
   watch('fuel',{statusRangeTankStatus:v=>{v=v||{};this.gate.put('fuel',numeric(v.fluidLevelFuelTank,0,254)?v.fluidLevelFuelTank:null);this.gate.put('range',numeric(v.range,0,4094)?v.range:null);}})
  ]);
  if(this.closed)return;
  this.refresh=makeRefresh(ctx,this.subs,this.gate,this.clock,()=>!this.closed&&(this.visible()||this.gate.armed),{speed:put('speed',v=>speed(v.speedVehicleCentreOfGravity)),mode:put('mode',v=>mode(v.actualValueModeDrivingExperience))});
  this.timer=setInterval(()=>{try{this.tick();}catch(e){this.release('renderer exception: '+e.message);}},100);
  this.log('ready; enable parked preview manually after valid signals arrive');
 }
 available(){return ['speed','gear','condition','rpm','mode'].every(k=>this.subs[k]&&this.subs[k].available===true&&!this.subs[k].error);}
 // UI visibility is required only for explicit arming, not for maintaining the panel.
 attachUI(ui){this.ui=ui||null;}
 visible(){try{return this.ui&&typeof this.ui.isVisible==='function'&&this.ui.isVisible('MAIN')===true;}catch(e){return false;}}
 arm(){if(this.cr||this.gate.armed)return false;if(!this.benchPermit()) {this.release('physical renderer locked; bench only');return false;}if(this.closed||!this.available()||!this.visible()||!this.gate.arm()){this.release(this.gate.reason||'required providers or screen unavailable');return false;}try{
  const cr=this.makeClient();this.cr=cr;this.shown=false;this.fullFrameSent=false;
  cr.on('ready',()=>{try{if(this.cr!==cr)return;if(!this.gate.poll()||!this.available())return this.release('interlock lost before renderer ready');if(this.ref)return;this.ref=cr.image({target:'panel',klass:'overlay',x:480,y:180,w:960,h:360,iw:W,ih:H,z:0,exclusive:false,contend:false,guide_hold:false,yield:true,sampling:'nearest',visible:true});if(!this.ref)throw Error('image rejected');this.send();}catch(e){this.release(e.message);}});
  cr.on('disconnected',()=>{if(this.cr===cr)this.release('renderer disconnected');});
  cr.on('refused',(op,ref,why)=>{if(this.cr===cr)this.release('renderer refused '+op+': '+why);});
  cr.on('quarantine',why=>{if(this.cr===cr)this.release('renderer quarantine: '+why);});
  cr.on('layer',(ref,state,why)=>{if(this.cr!==cr||ref!==this.ref)return;if(state==='shown'){this.shown=true;return;}if(this.shown||['waiting','stalled'].indexOf(state)===-1)this.release('layer '+state+': '+why);});
  cr.on('target',(name,state,holder,why,guideDisabled,disabled)=>{if(this.cr!==cr||name!=='panel')return;if(disabled||guideDisabled||['parked','waiting','unavailable'].indexOf(state)!==-1||(this.shown&&state!=='shown')||['idle','acquiring','loading','loaded','shown'].indexOf(state)===-1)this.release('renderer target '+state+': '+why);});
  this.armedAt=this.clock();cr.connect();this.log('parked commissioning armed');return true;
 }catch(e){this.release(e.message);return false;}}
 send(){if(!this.cr||!this.ref)return;const b=this.renderer.frame(this.gate.snapshot(),this.clock(),this.ctx.settings.get('motion')===true);const packet=framePacket(b,!this.fullFrameSent);if(!this.cr.pixels(this.ref,packet.rects,packet.pixels))throw Error('frame rejected');this.fullFrameSent=true;this.lastFrame=this.clock();}
 tick(){if(this.refresh)this.refresh();if(!this.gate.armed)return;if(!this.available()||!this.gate.poll())return this.release(this.gate.reason||'interlock lost');if(!this.shown&&this.clock()-this.armedAt>3000)return this.release('renderer ready timeout');if(this.ref&&this.clock()-this.lastFrame>=500)this.send();}
 release(reason){const was=this.gate.armed||this.cr;this.gate.disarm(reason);const c=this.cr;const r=this.ref;this.cr=null;this.ref=0;this.shown=false;this.fullFrameSent=false;if(c){try{if(r)c.drop(r);}catch(e){}try{c.close();}catch(e){}}if(this.ctx.settings.get('arm')===true){this.settingReset=true;try{this.ctx.settings.set('arm',false);}finally{this.settingReset=false;}}if(was)this.log('released: '+reason);}
 stop(){this.closed=true;clearInterval(this.timer);this.release('app exit');Object.keys(this.subs).forEach(k=>{let s=this.subs[k];if(s&&s.shutdown)try{s.shutdown();}catch(e){}});}
}
module.exports={Controller,IF};
