'use strict';
const mgu=require('./kit/mgu');
const path=require('path');
const pack=require('./kit/pack');
const {ClusterRender}=require('./cluster_render_client');
const {Renderer}=require('./render');
const {Controller}=require('./controller');
const benchPermit=require('./bench_permission');
let active=null,starting=null;
// The settings page is not the owner of the panel layer. One controller per OAP process.
function ensure(ctx){
 if(active&&!starting)return Promise.resolve(active);
 if(starting)return starting;
 starting=Promise.resolve().then(async()=>{
  const r=new Renderer(pack.open(path.join(__dirname,'data')));
  active=new Controller(ctx,r,()=>new ClusterRender('gengar_cluster'),undefined,benchPermit);
  await active.start();return active;
 }).catch(e=>{if(active)active.stop();active=null;ctx.log.error('Gengar parked preview failed: '+(e&&e.stack||e));return null;});
 starting=starting.then(c=>{starting=null;return c;});return starting;
}
process.once('exit',()=>{if(active)active.stop();});
mgu.run({
 // The kit invokes background even on a manual launch. Autostart remains disabled.
 background(bg){return ensure(bg);},
 async start(ctx){const c=ctx.background||await ensure(ctx);if(c)c.attachUI(ctx.ui);}
});
