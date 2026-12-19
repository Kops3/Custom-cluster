'use strict';
const {Vehicle}=require('./vehicle');
const {Cluster,badge}=require('./cluster');
const {NAMES}=require('./gallery');
const clock=()=>{const t=process.hrtime();return t[0]*1000+t[1]/1e6;};

class Check {
 constructor(ctx,db,gallery){
  this.ctx=ctx;this.db=db;this.gallery=gallery;this.run=null;
 }
 visible(){
  const ui=this.ctx.ui;
  return ui.isVisible('CHECK')&&(!ui.hasFocus||ui.hasFocus('CHECK'));
 }
 sync(){
  if(!this.visible())return this.leave();
  if(this.run)return;
  const s=this.run={ui:{},since:null,result:'Checking renderer',slot:'Reading ID7 map status'};
  s.vehicle=new Vehicle(this.ctx.signals,clock,()=>this.refresh(s));
  s.link=new Cluster(clock,()=>this.block(s),(msg,live,detail,hadBMW)=>{
   if(this.run!==s)return;
   s.slot=detail&&detail!==msg?detail:
    msg==='ID7 map available'||live?msg:'Check v1.1.2 | Park only';
   if(!live)s.allowBMW=msg==='BMW map detected';
   if(s.returnProbe){
    s.returnProbe=false;
    s.result=s.allowBMW?'BMW map reported back':'Check BMW map display';
    s.slot=s.allowBMW?'Confirm map on cluster':msg;
   }else if(s.preview){
    s.result=live?'Preview active | Stay in Park':msg;
    if(!live){
     s.preview=false;s.mode=null;
     if(hadBMW&&(msg==='Stopped'||msg==='Preview ended')){
      s.slot='Check BMW map returns';
      s.returnTimer=setTimeout(()=>{
       s.returnTimer=null;
       if(this.run!==s||s.link.session||this.block(s))return;
       // A single read-only check after drop. Never reissue the image.
       s.returnProbe=true;s.link.start();
      },750);
     }
    }
   }else s.result=msg==='ID7 map available'?'Renderer ready | Park only':msg;
   this.draw(s);
  });
  s.timer=setInterval(()=>this.refresh(s,true),100);
  s.vehicle.start();s.link.start();this.refresh(s,true);
 }
 leave(){
  const s=this.run;if(!s)return;
  this.run=null;clearInterval(s.timer);clearTimeout(s.returnTimer);
  s.link.stop('Check closed');s.vehicle.stop();
 }
 block(s){
  if(this.run!==s||!this.visible())return 'Screen closed';
  const reason=s.vehicle.reason();
  if(reason)return reason;
  if(s.since==null||clock()-s.since<500)return 'Confirming Park';
  if(s.preview&&s.mode!==s.vehicle.value('mode'))return 'Drive mode changed';
  return '';
 }
 refresh(s,poll){
  if(this.run!==s)return;
  try{
   if(!this.visible())return this.leave();
   if(poll)s.vehicle.tick();
   if(s.vehicle.reason())s.since=null;
   else if(s.since==null)s.since=clock();
   if(poll)s.link.tick();
   else if(s.preview)s.link.check();
   this.draw(s);
  }catch(e){
   this.leave();
   this.ctx.log.warn('Cluster check closed: '+e.message);
  }
 }
 preview(){
  const s=this.run;
  if(!s||!this.visible()||s.link.session||s.returnTimer)return;
  const reason=this.block(s);
  if(reason){s.result=reason;this.draw(s);return;}
  s.mode=s.vehicle.value('mode');
  const theme=this.gallery.auto?s.mode:this.gallery.manual;
  let pixels;
  try{pixels=badge(this.db,theme);}catch(e){s.result='Artwork invalid';this.draw(s);return;}
  s.preview=true;s.result='Stay in Park | Checking slot';s.slot='Requesting '+NAMES[theme];
  this.draw(s);
  const allowBMW=s.allowBMW===true;s.allowBMW=false;
  s.link.start(pixels,allowBMW);
 }
 stop(){
  const s=this.run;
  if(!s)return;
  clearTimeout(s.returnTimer);s.returnTimer=null;s.returnProbe=false;
  if(s.link.session)s.link.stop('Stopped');
  else {s.result='Stopped';this.draw(s);}
 }
 draw(s){
  if(this.run!==s||!this.visible())return;
  const car=NAMES[s.vehicle.value('mode')]||'Unknown';
  const txt={
   RESULT:s.result,READY:this.block(s)||'Park confirmed | Speed zero',
   MODE:'Car '+car+' | '+(this.gallery.auto?'Auto':'Art '+NAMES[this.gallery.manual]),SLOT:s.slot
  };
  for(const key of Object.keys(txt)){
   if(s.ui[key]===txt[key])continue;
   s.ui[key]=txt[key];
   Promise.resolve().then(()=>{
    if(this.run===s&&this.visible()&&s.ui[key]===txt[key])return this.ctx.ui.text(key,txt[key]);
   }).catch(()=>{if(s.preview)s.link.stop('Screen unavailable');});
  }
 }
}
module.exports={Check};
