'use strict';
// Stationary center-screen RHMI gallery only; no vehicle signals or cluster renderer.
const MODES=['comfort','eco','sport','plus'];
const FIRST_DELAY=350, RETRY_DELAY=750;
class Gallery {
 constructor(ui,db,log){
  this.ui=ui;this.log=log;this.mode='comfort';this.images={};this.request=null;
  this.artVisible=false;this.opening=false;
  for(const m of MODES){
   const rec=db.json(m+'.json');
   if(!rec||typeof rec.png!=='string')throw Error('missing theme '+m);
   const b=Buffer.from(rec.png,'base64');
   if(b.length<32||b.length>1024*1024||b.readUInt32BE(0)!==0x89504e47||b.readUInt32BE(16)!==960||b.readUInt32BE(20)!==312)throw Error('invalid theme '+m);
   this.images[m]=b;
  }
 }
 cancel(){
  if(this.request&&this.request.timer)clearTimeout(this.request.timer);
  this.request=null;
 }
 create(){
  this.cancel();
  this.request={mode:this.mode,timer:null,started:false,attempt:0};
  return this.request;
 }
 async select(m){
  if(MODES.indexOf(m)===-1||!this.ui.isVisible('MAIN')||this.artVisible||this.opening)return;
  this.mode=m;
  const req=this.create();
  this.opening=true;
  try{
   await this.ui.open('ART');
   // Some ID7 units fail to report a secondary state's visible event.
   // Send artwork after navigation even when that callback never arrives.
   this.start(req);
  }catch(e){this.log.warn('gallery navigation: '+e.message);if(this.request===req)this.cancel();}
  finally{this.opening=false;}
 }
 visibility(name,on){
  if(name==='ART'){
   this.artVisible=on;
   if(!on){this.cancel();return;}
   this.start(this.request||this.create());
  }else if(name==='MAIN'&&on&&!this.opening&&!this.artVisible){
   // Returning to the menu also cancels any pending retry.
   this.cancel();
  }
 }
 start(req){
  if(this.request!==req||req.started)return;
  req.started=true;
  this.schedule(req,FIRST_DELAY);
 }
 schedule(req,delay){
  if(this.request!==req)return;
  req.timer=setTimeout(()=>{req.timer=null;this.push(req);},delay);
 }
 async push(req){
  if(this.request!==req)return;
  req.attempt++;
  try{
   this.log.info('gallery '+req.mode+' artwork attempt '+req.attempt+' (960x312)');
   await this.ui.image('ART_GFX',this.images[req.mode]);
  }catch(e){this.log.warn('gallery image: '+e.message);}
  // The kit's image promise can resolve before decoding finishes or even
  // after a logged transport error. Resubmit once, after the page settles.
  // Cancel on navigation; never run a recurring timer.
  if(this.request===req&&req.attempt===1&&this.artVisible)this.schedule(req,RETRY_DELAY);
 }
}
module.exports={Gallery, FIRST_DELAY, RETRY_DELAY};
