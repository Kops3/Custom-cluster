'use strict';
// All renderer traffic goes to a temporary local Unix socket or the fake below.
const assert=require('assert'),path=require('path'),fs=require('fs'),os=require('os'),net=require('net');
const EventEmitter=require('events');
const js=path.resolve(process.argv[2],'source/javascript');
const {Cluster,badge}=require(path.join(js,'cluster'));
const {analyze,targetList}=require(path.join(js,'report'));
const inspect=(report,shown)=>analyze(report,shown,targetList(hello.targets)).reason;
const {Check}=require(path.join(js,'check'));
const {DEFAULT_PATH}=require(path.join(js,'cluster_render_client'));
const {SPECS}=require(path.join(js,'vehicle'));
const db=require(path.join(js,'kit/pack')).open(path.join(js,'data'));
const idle='target map: slot 0x100 scene 0x10004f0 1088x480: idle\ntarget panel: slot 0x203 scene 0x10004f8 1920x720: idle\nslot 0x100 status 1: 0x0 class 0 map 0\n';
const live=idle.replace('480: idle','480: shown (us); rendered: renderer 0x1 subscribed for 1 s').replace('0x0 class 0 map 0','0x10004f0 class 0 map 1')+'layer 7 image of gengar_check on map, ambient z 0, guide_hold 0: shown\n';
const hello={ev:'hello',proto:1,backend:'id7',targets:'map:1088x480,panel:1920x720,hud:800x480'};
const px=badge(db,'eco');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,why){
 for(let n=0;n<150;n++){if(fn())return;await wait(15);}
 throw Error('timeout '+why);
}
function staticTests(){
 assert.equal(inspect(idle,false),'');assert.equal(inspect(live,true),'');
 for(const item of ['missing',idle.replace('status 1:','status 0:'),idle.replace('map 0','map 1'),idle.replace('1088','1920'),idle.replace('idle','waiting'),idle.replace('720: idle','720: shown (us)'),idle+'slot 0x111 status 1: 0x111 class 1 map 1\n',idle+'layer 9 image of other on map, alert z 9: shown\n',idle+idle]){
  assert(inspect(item,false));
 }
 for(const item of [live.replace('rendered:', 'renderer not subscribed:'),live.replace('ambient','alert'),live.replace('class 0 map 1','class 0 map 0'),live.replace('gengar_check','other'),live+'layer 10 image of other on map, content z 8: shown\n'])assert(inspect(item,true));
 const tiles=['comfort','eco','sport','plus'].map(m=>badge(db,m).toString('base64'));assert.equal(new Set(tiles).size,4);
 const bad=Buffer.from(px);bad[3]=1;
 assert.throws(()=>badge({json:()=>({rgba:bad.toString('base64')})},'sport'));
 assert.throws(()=>badge(db,'unknown'));
 console.log('PASS geometry, idle/occupied slot, assisted view, alert, stale/foreign report, badge bounds');
}
function reportTests(){
 const all=targetList(hello.targets),only=targetList('map:1088x480,hud:800x480');
 const mapOnly=idle.replace(/^target panel:.*\n/m,'');
 const alternate=idle.replace('1920x720','1600x600');
 const held=idle.replace('720: idle','720: shown (us); rendered')+
  'layer 14 image of test_overlay on panel, alert z 1: shown\n';
 const plain=idle.replace('720: idle','720: idle; scene published');
 assert.equal(analyze(plain,false,all).reason,'');
 assert.equal(analyze(plain.replace(/\n/g,'\r\n').replace('0x203','0x0203').replace('scene ','scene  '),false,all).reason,'');
 assert.equal(analyze(plain.replace('idle; scene published','idle (none)'),false,all).reason,'');
 assert.equal(analyze(mapOnly,false,only).reason,'');
 assert.equal(analyze(live.replace(/^target panel:.*\n/m,''),true,only).reason,'');
 assert.equal(analyze(mapOnly,false,all).reason,'Panel row missing');
 assert.equal(analyze(idle,false,only).reason,'Panel list mismatch');
 assert.equal(analyze(alternate,false,all).reason,'Panel layout mismatch');
 assert.equal(analyze(alternate,false,targetList('map:1088x480,panel:1600x600')).reason,'');
 assert.equal(analyze(held,false,all).reason,'Panel in use');
 assert.equal(analyze(held,false,all).detail,'Layer from test_overlay');
 assert.equal(analyze(plain+'slot 0x203 status 0: 0x0 class 0 map 0\n',false,all).reason,'Panel slot locked');
 assert.equal(analyze(plain+'slot 0x203 status 2: 0x111 class 0 map 2\n',false,all).reason,'Panel slot occupied');
 assert.equal(analyze(plain+'slot 0x203 status 1: 0x0 class 0 map 0\n',false,all).reason,'');
 for(const state of ['acquiring','unavailable','parked','lingering','shown','waiting','loaded','loading','idle (stock)','idle; scene kept fetched through the slot\'s lock','idle; rendered','surprise']){
  assert(analyze(idle.replace('720: idle','720: '+state),false,all).reason,state);
 }
 for(const h of ['map:1088x480,panel:','map:1088x480,panel:0x720','map:1088x480,map:1088x480','panel:1920x720','map:800x480'])assert.equal(targetList(h),null);
 for(const row of ['slot 0x100 status 1: 0x121 class 0 map 1','slot 0x100 status 1: 0x121 class 0 map 2','slot 0x100 status 1: 0x121 class 0 map 3','slot 0x100 status 1: 0x121 class 0 map 4','slot 0x100 status 0: 0x0 class 0 map 0']){
  assert(analyze(mapOnly.replace(/^slot 0x100.*$/m,row),false,only).reason);
 }
 assert(analyze(mapOnly+'layer 9 image of warning on panel, alert z 1: shown\n',false,only).reason);
 assert(analyze(mapOnly+'slot 0x111 status 2: 0x1000360 class 0 map 1\n',false,only).reason);
 assert(analyze(mapOnly+'slot 0x203 status 2: 0x1000400 class 0 map 1\n',false,only).reason);
 console.log('PASS ID7 target lists, panel-free configuration, idle annotations, layout mismatch, locks, warnings and owner details');
}
function stateTests(){
 let now=0,guard='',cr,opened=0,drops=0,closed=0,last='';
 class Fake extends EventEmitter{
  constructor(){super();this.backend='id7';this.targets=hello.targets;}
  connect(){}
  status(){}
  close(){closed++;}
  image(){opened++;return 1;}
  pixels(){return true;}
  drop(){drops++;}
 }
 const c=new Cluster(()=>now,()=>guard,msg=>{last=msg;},()=>{cr=new Fake();return cr;});
 function ready(){c.start(px);cr.emit('ready');cr.emit('status',idle);cr.emit('target','map','acquiring','none');cr.emit('layer',1,'waiting');cr.emit('target','map','shown','us');cr.emit('layer',1,'shown');assert(c.session&&c.session.live);}
 c.start();cr.emit('ready');cr.emit('status',idle);assert(!opened&&!c.session);
 c.start(px);cr.backend='id8';cr.emit('ready');assert(!opened&&!c.session);
 c.start(px);cr.emit('ready');guard='Park lost';cr.emit('status',idle);assert(!opened&&!c.session);guard='';
 c.start(px);cr.emit('ready');cr.emit('status',idle.replace('map 0','map 1'));assert(!opened&&!c.session);
 c.start(px);cr.emit('ready');cr.emit('target','panel','shown','us');cr.emit('target','panel','idle','none');
 cr.emit('status',idle);assert(!opened&&!c.session);assert.equal(last,'Panel unavailable');
 for(const event of [['target','map','parked','stock'],['target','panel','shown','us'],['target','map','waiting','foreign'],['target','map','shown','us','',true,false],['target','map','unknown','us'],['host','map',{into:'hud'}],['layer',1,'suspended'],['layer',1,'waiting'],['layer',1,'error'],['refused'],['error'],['quarantine','guard'],['disconnected']]){
  ready();cr.emit.apply(cr,event);assert(!c.session,event[0]);cr.emit('ready');assert.equal(drops,opened);
 }
 ready();guard='Vehicle moving';c.check();guard='';assert(!c.session);
 ready();now+=600;c.tick();assert(!c.session);
 ready();for(let i=0;i<25;i++){now+=100;c.tick();}assert(!c.session);assert.equal(last,'Renderer silent');
 ready();for(let i=0;i<150;i++){now+=100;c.tick();if(c.session&&c.session.request!=null)cr.emit('status',live);}
 assert(!c.session);assert.equal(last,'Preview ended');assert.equal(drops,opened);
 assert.equal(closed,opened+5);
 console.log('PASS refusal, focus/slot competition, no replay, movement, dead socket, timer stall and 15 second limit');
}
async function wire(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gengar-map-')),socket=path.join(temp,'test.sock');
 const ops=[],layers=[],frames=[],dropped=[],peers=new Set();
 let occupied=true,bmw=false;
 const stock=idle.replace('status 1: 0x0 class 0 map 0','status 2: 0x1000300 class 0 map 1');
 const swapped=live.replace('status 1: 0x10004f0','status 2: 0x1000300 class 0 map 3, 0x10004f0');
 const available=idle.replace('720: idle','720: idle; scene published');
 const busy=idle.replace('720: idle','720: shown (us)')+'layer 45 image of test_overlay on panel, alert z 9: shown\n';
 function send(s,v){
  const b=Buffer.from(JSON.stringify(v)),h=Buffer.alloc(5);h.writeUInt32LE(b.length+1,0);h[4]=0x4a;
  s.write(Buffer.concat([h,b]));
 }
 const server=net.createServer(s=>{
  peers.add(s);s.on('close',()=>peers.delete(s));s.on('error',()=>{});
  let data=Buffer.alloc(0),ref=null;
  s.on('data',b=>{
   data=Buffer.concat([data,b]);
   while(data.length>=5&&data.length>=4+data.readUInt32LE(0)){
    const size=data.readUInt32LE(0)+4,buf=data.slice(0,size);data=data.slice(size);
    if(buf[4]===0x46){
     assert.equal(buf.readUInt32LE(5),ref);assert.equal(buf.readUInt16LE(17),0);
     frames.push(buf.slice(19));assert(frames[frames.length-1].equals(px));
     if(bmw){
      send(s,{ev:'target',target:'map',state:'acquiring',holder:'none',reason:''});
      send(s,{ev:'target',target:'map',state:'parked',holder:'stock',reason:'parked behind stock'});
     }
     send(s,{ev:'target',target:'map',state:'shown',holder:'us'});send(s,{ev:'layer',state:'shown',ref});continue;
    }
    assert.equal(buf[4],0x4a);
    const m=JSON.parse(buf.slice(5).toString());ops.push(m.op);
    switch(m.op){
     case 'hello':assert.equal(m.app,'gengar_check');send(s,hello);send(s,{ev:'target',target:'map',state:'idle',holder:'none'});break;
     case 'status':send(s,{ev:'status',text:bmw?(ref?swapped:stock):ref?live:(occupied?busy:available)});break;
     case 'layer':ref=m.ref;layers.push(m);break;
     case 'drop':assert.equal(m.ref,ref);dropped.push(ref);ref=null;break;
     default:throw Error('unexpected '+m.op);
    }
   }
  });
 });
 await new Promise(r=>server.listen(socket,r));
 const connect=net.connect;
 net.connect=function(dest){assert.equal(dest,DEFAULT_PATH);return connect.call(net,socket);};
 const samples={speed:{speedVehicleCentreOfGravity:0},park:{statusGearSelectionDrive:'P'},alternate:{statusActualStageDrive:1},state:{statusConditionVehicle:10},rpm:{actualValueRPMEngineCrankshaft:2400},mode:{actualValueModeDrivingExperience:7}};
 const feeds={},texts={};let visible=true,focused=true;
 const ctx={ui:{isVisible:()=>visible,hasFocus:()=>focused,text:async(k,v)=>{texts[k]=v;}},log:{warn:console.error},signals:{
  proxy:async()=>({getValue:async field=>samples[SPECS.find(r=>r[2]===field)[0]],shutdown(){}}),
  onAvailable:async(p,fn)=>fn(true),on:async(p,f,fn)=>{feeds[SPECS.find(r=>r[2]===f)[0]]=fn;}
 }};
 const check=new Check(ctx,db,{auto:true,manual:'comfort'});
 const refresh=()=>Object.keys(feeds).forEach(k=>feeds[k](samples[k]));
 const timer=setInterval(refresh,120);
 try{
  check.sync();await until(()=>texts.RESULT==='Panel in use','busy panel');
  assert.equal(texts.SLOT,'Layer from test_overlay');assert(!layers.length);
  await until(()=>/Park confirmed/.test(texts.READY),'ready during conflict');
  check.preview();await until(()=>!check.run.link.session,'occupied preview');
  assert.equal(texts.RESULT,'Panel in use');assert(!layers.length);
  occupied=false;check.leave();check.sync();
  await until(()=>texts.SLOT==='ID7 map available','probe');
  assert.equal(layers.length,0);check.preview();assert.equal(layers.length,0);
  await until(()=>/Park confirmed/.test(texts.READY),'vehicle');
  check.preview();await until(()=>/Preview active/.test(texts.RESULT),'activation');
  const m=layers[0];
  for(const [k,v] of Object.entries({target:'map',kind:'image',class:'ambient',x:464,y:192,w:160,h:96,iw:160,ih:96,exclusive:0,contend:0,guide_hold:0,yield:1,prewarm:0,preload:0}))assert.strictEqual(m[k],v,k);
  await wait(920);assert(check.run.link.session.live);check.stop();await until(()=>dropped.length===1,'Stop');
  check.preview();await until(()=>frames.length===2,'second preview');feeds.park({statusGearSelectionDrive:'D'});
  await until(()=>dropped.length===2,'shift');await wait(820);assert.equal(layers.length,2);
  check.preview();await until(()=>frames.length===3,'third preview');focused=false;check.sync();
  await until(()=>dropped.length===3&&peers.size===0,'focus loss');assert(!check.run);
  focused=true;check.sync();await until(()=>check.run&&!check.run.link.session,'fresh probe');assert.equal(frames.length,3);
  visible=false;check.sync();assert(!check.run);assert.equal(ops.filter(s=>s==='layer').length,3);
  console.log('PASS real client socket, probe only, auto Eco badge bytes, explicit Stop, gear exit, focus loss, no rearm');
  bmw=true;visible=true;check.sync();
  await until(()=>texts.RESULT==='BMW map detected'&&/Park confirmed/.test(texts.READY),'stock probe');
  assert.equal(layers.length,3);assert.equal(frames.length,3);
  const base=ops.length;
  check.preview();await until(()=>/Preview active/.test(texts.RESULT),'BMW handoff');
  assert.deepEqual(ops.slice(base,base+4),['hello','status','status','layer']);
  assert.equal(layers.length,4);assert.equal(layers[3].contend,1);
  assert.equal(layers[3].guide_hold,0);assert.equal(layers[3].yield,1);assert.equal(layers[3].exclusive,0);
  await wait(990);assert(check.run.link.session.live);
  check.stop();await until(()=>dropped.length===4,'BMW release');
  await until(()=>texts.RESULT==='BMW map reported back'&&peers.size===0,'BMW readback');
  assert.deepEqual(ops.slice(-3),['drop','hello','status']);assert.equal(frames.length,4);
  visible=false;check.sync();
  console.log('PASS BMW map detection, explicit tap, wire flags, parked-to-shown, Stop, read-only return check');
 }finally{
  clearInterval(timer);check.leave();net.connect=connect;
  peers.forEach(s=>s.destroy());await new Promise(r=>server.close(r));fs.rmdirSync(temp);
 }
}
staticTests();reportTests();stateTests();wire().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
