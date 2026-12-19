'use strict';
// One short-lived socket. No replay or automatic resume after losing the slot.
const W=160,H=96;
const LAYER=Object.freeze({target:'map',klass:'ambient',x:464,y:192,w:W,h:H,iw:W,ih:H,z:0,
 visible:true,exclusive:false,contend:false,guide_hold:false,yield:true,preload:false,prewarm:false,sampling:'nearest'});
function badge(db,m){
 if(['comfort','eco','sport','plus'].indexOf(m)<0)throw Error('mode');
 const b=Buffer.from(db.json(m+'-badge.json').rgba,'base64');
 if(b.length!==W*H*4)throw Error('size');
 let count=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const alpha=b[(y*W+x)*4+3];
  if(!alpha)continue;
  if(alpha>204||x<4||y<4||x>=W-4||y>=H-4)throw Error('bounds');
  count++;
 }
 if(!count)throw Error('empty');
 return b;
}
const {analyze,targetList,short}=require('./report');
function client(){
 const {ClusterRender}=require('./cluster_render_client');
 return new ClusterRender('gengar_check');
}
class Cluster {
 constructor(clock,guard,update,factory){
  this.clock=clock;this.guard=guard;this.update=update;this.factory=factory||client;this.session=null;
 }
 stop(reason,detail){
  const s=this.session;
  if(!s)return;
  this.session=null;
  try{if(s.ref)s.cr.drop(s.ref);}catch(e){}
  try{s.cr.close();}catch(e){}
  this.update(reason||'Stopped',false,detail||'',!!(s.stock&&s.ref));
 }
 check(){
  const s=this.session;
  if(!s)return false;
  const now=this.clock();
  const why=s.preview?this.guard():'';
  if(why)this.stop(why);
  else if(now<s.start||now-s.last>550)this.stop('Check interrupted');
  else if(now-s.start>=15000)this.stop('Preview ended');
  else if(!s.shown&&s.parkedAt!=null&&now-s.parkedAt>=1100)this.stop('BMW map still active','No handoff confirmed');
  else if(!s.live&&now-s.start>=4000)this.stop(s.ref?'Display not confirmed':'Renderer timed out');
  else if(s.request!=null&&now-s.request>1500)this.stop('Renderer silent');
  return this.session===s;
 }
 tick(){
  if(!this.check())return;
  const s=this.session;
  s.last=this.clock();
  const confirm=s.confirming&&s.last-s.report>=100;
  if(s.request==null&&(confirm||(s.live&&s.last-s.report>=(s.stock?400:700)))){
   s.request=s.last;
   try{s.cr.status();}catch(e){this.stop('Status failed');}
  }
 }
 start(pixels,allowBMW){
  if(this.session)return;
  const start=this.clock(),preview=!!pixels;
  if(preview&&this.guard()){this.update('Park check failed',false);return;}
  let cr;
  try{cr=this.factory();}catch(e){this.update('Client unavailable',false);return;}
  const s=this.session={cr,start,preview,last:start,request:null,ref:0,shown:false,layer:false,live:false};
  const listen=(event,fn)=>cr.on(event,(...args)=>{
   if(this.session!==s)return;
   try{if(this.check())fn(...args);}catch(e){this.stop('Renderer error');}
  });
  const shown=()=>{
   if(!s.live&&s.shown&&s.layer&&s.ref){
    s.live=true;s.report=this.clock();this.update('Renderer reports shown',true);
   }
  };
  listen('ready',()=>{
   s.targets=targetList(cr.targets);
   if(s.ready||cr.backend!=='id7'||!s.targets)
    return this.stop('Requires ID7 map');
   s.ready=true;s.request=this.clock();cr.status();
  });
  listen('status',report=>{
   if(!s.ready||s.request==null)return this.stop('Unexpected report');
   s.request=null;s.report=this.clock();
   const info=analyze(report,!!s.ref,s.targets,s.stock);
   if(info.reason)return this.stop(info.reason,info.detail);
   if(s.veto)return this.stop(s.veto.reason,s.veto.detail);
   if(s.ref)return;
   if(info.stock&&(!preview||allowBMW!==true))
    return this.stop('BMW map detected','Preview replaces map for 15 s');
   if(!preview)return this.stop('ID7 map available');
   // A button press is necessary. A read-only probe, a new owner or
   // a changing slot can never promote a free-slot request to a handoff.
   if(s.confirming&&!info.stock)return this.stop('Map changed','Check the display and retry');
   if(info.stock&&!s.confirming){s.confirming=true;return;}
   s.confirming=false;
   if(!this.check())return;
   s.stock=info.stock===true;
   // Only the standard ID7 map may be paused. Leave the turn box,
   // warning locks and assisted-view yield behavior under BMW control.
   s.ref=cr.image(s.stock?Object.assign({},LAYER,{contend:true}):LAYER);
   if(!s.ref||!cr.pixels(s.ref,null,pixels))this.stop('Image rejected');
  });
  listen('target',(name,state,holder,reason,guideDisabled,disabled)=>{
   if(name!=='map'&&name!=='panel')return;
   const label=name==='map'?'Map':'Panel';
   const detail=short([state,holder,reason].filter(Boolean).join(' '));
   const blocked=guideDisabled||disabled||holder==='stock'||holder==='foreign';
   if(!s.ref){
    // A target can change while the status reply is in flight. A positive
    // snapshot must not cancel an earlier conflicting event on this socket.
    if(blocked||state!=='idle'||holder!=='none'||reason||(s.targets&&!s.targets[name])){
     s.veto=s.veto||{reason:label+' unavailable',detail};
    }
    return;
   }
   // The renderer can first park our new scene behind BMW's map.
   // Never let a loss after 'shown' start a second handoff.
   if(name==='map'&&s.stock&&!s.shown&&state==='parked'&&holder==='stock'&&
      reason==='parked behind stock'&&!guideDisabled&&!disabled){
    if(s.parkedAt==null)s.parkedAt=this.clock();
    return;
   }
   if(blocked)return this.stop(label+' priority changed',detail);
   if(name==='panel'){
    if(!s.targets.panel||state!=='idle'||holder!=='none'||reason)this.stop('Panel changed',detail);
    return;
   }
   if(state==='shown'&&holder==='us'){s.shown=true;shown();return;}
   if(!s.shown&&state==='acquiring'&&(holder==='none'||holder==='us'))return;
   this.stop('Map released',detail);
  });
  listen('layer',(ref,state,reason)=>{
   if(!s.ref||s.ref!==ref)return this.stop('Layer mismatch');
   if(state==='shown'){s.layer=true;shown();return;}
   if(!s.layer&&(state==='waiting'||state==='stalled'))return;
   this.stop('Layer released',short([state,reason].filter(Boolean).join(' ')));
  });
  listen('host',(target,ev)=>{if(target==='map'&&ev.into)this.stop('Map hosted elsewhere');});
  listen('quarantine',reason=>{if(reason)this.stop('Renderer blocked');});
  listen('refused',(op,ref,why)=>this.stop('Renderer refused',short(why||op||'No reason given')));
  listen('disconnected',()=>this.stop('Renderer disconnected'));
  listen('error',()=>this.stop('Renderer error'));
  try{cr.connect();}catch(e){this.stop('Connection failed');}
 }
}
module.exports={Cluster,badge};
