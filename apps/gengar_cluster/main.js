'use strict';
const mgu=require('./kit/mgu');
const path=require('path');
const pack=require('./kit/pack');
const {ClusterRender}=require('./cluster_render_client');
const {Renderer}=require('./render');
const {Controller}=require('./controller');
let active=null;
mgu.run({async start(ctx){try{if(active)active.stop();const r=new Renderer(pack.open(path.join(__dirname,'data')));active=new Controller(ctx,r,()=>new ClusterRender('gengar_cluster'));process.once('exit',()=>{if(active)active.stop();});await active.start();}catch(e){if(active)active.stop();ctx.log.error('Gengar parked preview failed: '+(e&&e.stack||e));}}});
