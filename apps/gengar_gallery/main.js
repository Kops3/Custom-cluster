'use strict';
const mgu=require('./kit/mgu'),pack=require('./kit/pack'),path=require('path');
const {Gallery}=require('./gallery');
mgu.run({async start(ctx){
 const db=pack.open(path.join(__dirname,'data'));
 const g=new Gallery(ctx.ui,db,ctx.log);
 ['COMFORT','ECO','SPORT','PLUS'].forEach(k=>ctx.ui.onClick(k,()=>g.select(k.toLowerCase())));
 ctx.ui.onVisible((name,on)=>{if(name==='MAIN'&&on)g.show();});
 if(ctx.ui.isVisible('MAIN'))await g.show();
}});
