'use strict';
// Keep the native software path that showed the PNGs on the owner's G20.
process.env.MGU_RENDERER='software';
const mgu=require('./kit/mgu'),pack=require('./kit/pack'),path=require('path');
const {Gallery}=require('./gallery');
const {Check}=require('./check');
mgu.run({async start(ctx){
 const db=pack.open(path.join(__dirname,'data'));
 const g=new Gallery(ctx.ui,db,ctx.log,ctx.settings,ctx.signals);
 const check=new Check(ctx,db,g);
 ctx.ui.onClick('BTN_CHECK',()=>g.openMenu('CHECK'));
 ctx.ui.onClick('PREVIEW',()=>check.preview());
 ctx.ui.onClick('STOP',()=>check.stop());
 ctx.ui.onClick('BTN_THEMES',()=>g.openMenu());
 ctx.ui.onClick('BTN_SIZE',()=>g.toggleSize());
 ['AUTO','COMFORT','ECO','SPORT','PLUS'].forEach(k=>ctx.ui.onClick(k,()=>g.select(k.toLowerCase())));
 ctx.ui.onVisible((name,on)=>{
  if(name==='CHECK'){if(on)check.sync();else check.leave();}
  else if(on)check.leave();
  g.visibility(name,on);
 });
 if(ctx.ui.onFocus)ctx.ui.onFocus((name,on)=>{if(name==='CHECK'){if(on)check.sync();else check.leave();}
  if(name==='MAIN')g.focus(on);});
 process.once('exit',()=>{check.leave();g.drive.stop();});
 if(ctx.ui.isVisible('MAIN'))g.visibility('MAIN',true);
}});
