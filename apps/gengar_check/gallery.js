'use strict';
const {DriveMode}=require('./drive_mode');
const NAMES={comfort:'Comfort',eco:'Eco Pro',sport:'Sport',plus:'Sport Plus'};
const valid=m=>Object.prototype.hasOwnProperty.call(NAMES,m);
function image(rec,w,h){
 const b=Buffer.from(rec.png,'base64');
 if(b.length<32||b.length>1024*1024||b.readUInt32BE(0)!==0x89504e47||
    b.readUInt32BE(16)!==w||b.readUInt32BE(20)!==h)throw Error('invalid card');
 return b;
}
class Gallery {
 constructor(ui,db,log,settings,signals){
  this.ui=ui;this.db=db;this.log=log;this.settings=settings;
  const saved=settings&&settings.get('manualMode');
  this.mode=this.manual=valid(saved)?saved:'comfort';
  this.large=false;this.auto=false;this.note='';this.lastStatus='';
  this.busy=false;this.pending=false;this.forcePending=false;
  this.menuRequested=false;this.navigating=false;this.images={};
  for(const m of Object.keys(NAMES))this.images[m]=image(db.json(m+'.json'),960,312);
  this.drive=new DriveMode(signals,()=>this.auto&&this.front(),(m,why)=>{
   if(!this.auto||!this.front())return;
   if(!m){this.auto=false;this.note=why;}else this.note='';
   const next=m||this.manual;
   if(next===this.mode)this.status('');
   else {this.mode=next;this.show();}
  });
 }
 front(){
  return this.ui.isVisible('MAIN')&&!this.menuRequested&&!this.navigating&&
    !this.ui.isVisible('THEMES')&&!this.ui.isVisible('CHECK')&&
    (!this.ui.hasFocus||this.ui.hasFocus('MAIN'));
 }
 status(code){
  const error=code&&code!=='SENT'&&code!=='REQUESTED'?code:'';
  const title=(this.auto?'Auto':'Gengar')+' | '+NAMES[this.mode];
  const status=error||this.note;
  this.lastStatus=title+(status?' | '+status:'');
  this.log.info(this.lastStatus+' '+(code||''));
  for(const key of ['INTRO','MAIN_TITLE'])Promise.resolve().then(()=>this.ui.text(key,this.lastStatus)).catch(e=>this.log.warn(e.message));
 }
 buttons(){
  for(const [k,label] of [['BTN_THEMES','Themes'],['BTN_CHECK','Cluster check'],['BTN_SIZE',this.large?'Compact view':'Large view']]){
   Promise.resolve().then(async()=>{
    await this.ui.visible(k,true);await this.ui.enabled(k,true);await this.ui.text(k,label);
   }).catch(e=>this.log.warn('bar '+k+' '+e.message));
  }
 }
 async openMenu(name){
  if(!this.front())return;
  this.drive.stop();this.navigating=true;this.menuRequested=true;
  try{await this.ui.open(name||'THEMES');}
  catch(e){this.menuRequested=false;this.log.warn(e.message);}
  finally{
   this.navigating=false;
   if(this.ui.isVisible('MAIN')&&!this.ui.isVisible('THEMES')&&!this.ui.isVisible('CHECK'))this.menuRequested=false;
  }
 }
 async select(m){
  if((m!=='auto'&&!valid(m))||(!this.menuRequested&&!this.ui.isVisible('THEMES'))||
     this.ui.isVisible('CHECK')||this.navigating)return;
  this.navigating=true;this.drive.stop();this.auto=m==='auto';this.note=this.auto?'Waiting for car':'';
  if(!this.auto){
   this.mode=this.manual=m;
   if(this.settings)this.settings.set('manualMode',m);
  }
  try{await this.ui.close('THEMES');}
  catch(e){this.log.warn(e.message);}
  finally{this.navigating=false;this.menuRequested=false;}
  await this.show(true);
  if(this.auto&&this.front())this.drive.start();
 }
 toggleSize(){
  if(!this.front())return;
  this.large=!this.large;this.note='';return this.show();
 }
 visibility(name,on){
  if(name==='THEMES'||name==='CHECK')this.menuRequested=on;
  if(name==='MAIN'&&on&&!this.ui.isVisible('THEMES')&&!this.ui.isVisible('CHECK'))this.menuRequested=false;
  if(!this.front()){this.drive.stop();return;}
  if((name==='MAIN'&&on)||(name!=='MAIN'&&!on))this.resume();
 }
 focus(on){if(!on)this.drive.stop();else if(this.front())this.resume();}
 resume(){
  if(this.auto){this.note='Waiting for car';this.drive.start();}
  this.show();
 }
 async show(force){
  if(this.ui.isVisible('THEMES')||this.ui.isVisible('CHECK')||(!force&&!this.front()))return;
  this.pending=true;this.forcePending=this.forcePending||!!force;
  if(this.busy)return;
  this.busy=true;
  try{
   while(this.pending){
    const explicit=this.forcePending;this.pending=false;this.forcePending=false;
    if(this.ui.isVisible('THEMES')||this.ui.isVisible('CHECK')||(!explicit&&!this.front()))continue;
    const m=this.mode,wide=this.large;
    const timer=setTimeout(()=>{if(this.front())this.status('WAIT '+(this.ui.galleryStage||'IMAGE'));},3000);
    try{
     const b=wide?image(this.db.json(m+'-large.json'),1600,520):this.images[m];
     await this.ui.image('MAIN_GFX',b);
     if(wide&&/^ERR/.test(this.ui.galleryStage||''))throw Error(this.ui.galleryStage);
     if(!this.pending&&(explicit||this.front()))this.status(this.ui.galleryStage||'REQUESTED');
    }catch(e){
     this.log.warn('image '+e.message);
     if(wide&&this.large){this.large=false;this.note='Compact restored';this.pending=true;}
     else this.status('ERROR');
    }finally{clearTimeout(timer);}
    if(this.front()||explicit)this.buttons();
   }
  }finally{this.busy=false;}
 }
}
module.exports={Gallery,NAMES};
