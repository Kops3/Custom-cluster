'use strict';
// Only this gallery process. PNG buffers use RHMI, with no recorded GPU frames.
process.env.MGU_RENDERER='software';
const mgu=require('./kit/mgu'),pack=require('./kit/pack'),path=require('path');
const {Gallery}=require('./gallery');
mgu.run({async start(ctx){
 const db=pack.open(path.join(__dirname,'data'));
 const g=new Gallery(ctx.ui,db,ctx.log);
 ctx.ui.onClick('BTN_THEMES',()=>g.openMenu());
 ['COMFORT','ECO','SPORT','PLUS'].forEach(k=>ctx.ui.onClick(k,()=>g.select(k.toLowerCase())));
 ctx.ui.onVisible((name,on)=>g.visibility(name,on));
 if(ctx.ui.isVisible('MAIN'))await g.show();
}});
