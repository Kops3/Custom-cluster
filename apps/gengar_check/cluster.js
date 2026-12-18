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
function inspect(report,live){
 if(typeof report!=='string'||!report.length)return 'No slot report';
 const lines=report.split('\n');
 const one=prefix=>{
  const rows=lines.filter(l=>l.indexOf(prefix)===0);
  return rows.length===1?rows[0]:'';
 };
 const m=/^target map: slot 0x100 scene (0x[0-9a-f]+) 1088x480: (.+)$/.exec(one('target map:'));
 if(!m||m[1]==='0x0')return 'Unknown map geometry';
 if(!/^target panel: slot 0x203 scene 0x[0-9a-f]+ 1920x720: idle$/.test(one('target panel:')))return 'Panel busy or unknown';
 if(live?!/^shown \(us\)(; rendered(: .+)?)?$/.test(m[2]):m[2]!=='idle')return 'Map busy or unverified';
 const rows=one('slot 0x100 ');
 if(!/^slot 0x100 status [12]: 0x[0-9a-f]+ class \d+ map \d+(, 0x[0-9a-f]+ class \d+ map \d+)*$/.test(rows))return 'Map slot unconfirmed';
 const active=rows.split(': ')[1].split(', ').filter(l=>!/ map 0$/.test(l));
 if(live?(active.length!==1||active[0].split(' ')[0]!==m[1]):active.length!==0)return 'Map in use';
 if(lines.some(l=>/^slot 0x111 .* map [1-9]/.test(l)))return 'Assist view active';
 if(lines.some(l=>/^scene |^loss guard:/.test(l)))return 'Renderer occupied';
 const layers=lines.filter(l=>/^layer .* on (map|panel),/.test(l));
 if(live?(layers.length!==1||!/^layer \d+ image of gengar_check on map, ambient z 0, guide_hold 0: shown$/.test(layers[0])):layers.length!==0)return 'Another layer or alert';
 return '';
}
function client(){
 const {ClusterRender}=require('./cluster_render_client');
 return new ClusterRender('gengar_check');
}
class Cluster {
 constructor(clock,guard,update,factory){
  this.clock=clock;this.guard=guard;this.update=update;this.factory=factory||client;this.session=null;
 }
 stop(reason){
  const s=this.session;
  if(!s)return;
  this.session=null;
  try{if(s.ref)s.cr.drop(s.ref);}catch(e){}
  try{s.cr.close();}catch(e){}
  this.update(reason||'Stopped',false);
 }
 check(){
  const s=this.session;
  if(!s)return false;
  const now=this.clock();
  const why=s.preview?this.guard():'';
  if(why)this.stop(why);
  else if(now<s.start||now-s.last>550)this.stop('Check interrupted');
  else if(now-s.start>=15000)this.stop('Preview ended');
  else if(!s.live&&now-s.start>=4000)this.stop(s.ref?'Display not confirmed':'Renderer timed out');
  else if(s.request!=null&&now-s.request>1500)this.stop('Renderer silent');
  return this.session===s;
 }
 tick(){
  if(!this.check())return;
  const s=this.session;
  s.last=this.clock();
  if(s.live&&s.request==null&&s.last-s.report>=700){
   s.request=s.last;
   try{s.cr.status();}catch(e){this.stop('Status failed');}
  }
 }
 start(pixels){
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
   if(s.ready||cr.backend!=='id7'||String(cr.targets).split(',').indexOf('map:1088x480')<0)
    return this.stop('Requires ID7 map');
   s.ready=true;s.request=this.clock();cr.status();
  });
  listen('status',report=>{
   if(!s.ready||s.request==null)return this.stop('Unexpected report');
   s.request=null;s.report=this.clock();
   const why=inspect(report,!!s.ref);
   if(why)return this.stop(why);
   if(!preview)return this.stop('ID7 map available');
   if(s.ref)return;
   if(!this.check())return;
   s.ref=cr.image(LAYER);
   if(!s.ref||!cr.pixels(s.ref,null,pixels))this.stop('Image rejected');
  });
  listen('target',(name,state,holder,reason,guideDisabled,disabled)=>{
   if(name!=='map'&&name!=='panel')return;
   if(guideDisabled||disabled||holder==='stock'||holder==='foreign')return this.stop('Display priority changed');
   if(name==='panel'||!s.ref){
    if(state!=='idle'||holder!=='none')this.stop('Display occupied');
    return;
   }
   if(state==='shown'&&holder==='us'){s.shown=true;shown();return;}
   if(!s.shown&&state==='acquiring'&&(holder==='none'||holder==='us'))return;
   this.stop('Map released');
  });
  listen('layer',(ref,state)=>{
   if(!s.ref||s.ref!==ref)return this.stop('Layer mismatch');
   if(state==='shown'){s.layer=true;shown();return;}
   if(!s.layer&&(state==='waiting'||state==='stalled'))return;
   this.stop('Layer released');
  });
  listen('host',(target,ev)=>{if(target==='map'&&ev.into)this.stop('Map hosted elsewhere');});
  listen('quarantine',reason=>{if(reason)this.stop('Renderer blocked');});
  listen('refused',()=>this.stop('Renderer refused'));
  listen('disconnected',()=>this.stop('Renderer disconnected'));
  listen('error',()=>this.stop('Renderer error'));
  try{cr.connect();}catch(e){this.stop('Connection failed');}
 }
}
module.exports={Cluster,badge,inspect};
