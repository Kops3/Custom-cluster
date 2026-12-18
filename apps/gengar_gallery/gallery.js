'use strict';
// Primary-canvas artwork: same MAIN/MAIN_GFX and PNG dimensions as working v1.0.9.
const MODES=['comfort','eco','sport','plus'];
class Gallery {
 constructor(ui,db,log){
  this.ui=ui;this.log=log;this.mode='comfort';this.images={};
  this.busy=false;this.pending=false;this.forcePending=false;
  this.menuRequested=false;this.navigating=false;
  for(const m of MODES){
   const rec=db.json(m+'.json');
   if(!rec||typeof rec.png!=='string')throw Error('missing theme '+m);
   const b=Buffer.from(rec.png,'base64');
   if(b.length<32||b.length>1024*1024||b.readUInt32BE(0)!==0x89504e47||b.readUInt32BE(16)!==960||b.readUInt32BE(20)!==312)throw Error('invalid theme '+m);
   this.images[m]=b;
  }
  this.log.info('Gengar gallery 1.0.13: primary MAIN canvas, four validated 960x312 PNGs');
 }
 status(code){
  const label='1.0.13 | '+this.mode.toUpperCase()+' | '+code;
  this.log.info(label);
  for(const key of ['INTRO','MAIN_TITLE'])Promise.resolve().then(()=>this.ui.text(key,label)).catch(e=>this.log.warn('status '+e.message));
 }
 async openMenu(){
  if(!this.ui.isVisible('MAIN')||this.menuRequested||this.navigating)return;
  this.menuRequested=true;this.navigating=true;
  try{await this.ui.open('THEMES');this.menuRequested=this.ui.isVisible('THEMES');}
  catch(e){this.menuRequested=false;this.log.warn('theme menu open: '+e.message);}
  finally{this.navigating=false;}
 }
 async select(m){
  // The native button click itself can arrive even on firmware omitting a state-visible event.
  if(MODES.indexOf(m)===-1||(!this.menuRequested&&!this.ui.isVisible('THEMES'))||this.navigating)return;
  this.mode=m;this.navigating=true;
  try{
   await this.ui.close('THEMES');this.menuRequested=false;
   // Explicit refresh on the original canvas even if returning visibility is delayed.
   await this.show(true);
  }catch(e){this.log.warn('theme selection: '+e.message);}
  finally{this.navigating=false;}
 }
 visibility(name,on){
  if(name==='THEMES'){
   this.menuRequested=on;
   if(!on&&!this.navigating&&this.ui.isVisible('MAIN'))this.show();
  }else if(name==='MAIN'&&on){
   if(!this.ui.isVisible('THEMES'))this.menuRequested=false;
   if(!this.navigating)this.show();
  }
 }
 async show(force){
  if(this.ui.isVisible('THEMES')||(!force&&(!this.ui.isVisible('MAIN')||this.menuRequested)))return;
  this.pending=true;this.forcePending=this.forcePending||!!force;
  if(this.busy)return;
  this.busy=true;
  try{
   while(this.pending){
    const explicit=this.forcePending;this.pending=false;this.forcePending=false;
    if(this.ui.isVisible('THEMES')||(!explicit&&(!this.ui.isVisible('MAIN')||this.menuRequested)))continue;
    const m=this.mode;
    this.log.info('gallery MAIN_GFX '+m+' PNG '+this.images[m].length+' bytes');
    const timer=setTimeout(()=>this.status('WAIT '+(this.ui.galleryStage||'IMAGE')),3000);
    try{
     await this.ui.image('MAIN_GFX',this.images[m]);
     this.status(this.ui.galleryStage||'REQUESTED');
    }finally{clearTimeout(timer);}
    // The kit's image promise is not proof that physical pixels were displayed.
    // Set the native bar label explicitly; v1.0.9's initial bar labels were not visible on this unit.
    Promise.resolve().then(async()=>{
     await this.ui.visible('BTN_THEMES',true);
     await this.ui.enabled('BTN_THEMES',true);
     await this.ui.text('BTN_THEMES','Themes');
    }).catch(e=>this.log.warn('theme button label: '+e.message));
   }
  }catch(e){this.status('ERROR');this.log.warn('gallery MAIN_GFX: '+e.message);}
  finally{this.busy=false;}
 }
}
module.exports={Gallery};
