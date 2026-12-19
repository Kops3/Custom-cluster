'use strict';
// Status snapshots are taken from the pinned C++ SlotManager with a fake port.
const assert=require('assert'),fs=require('fs'),path=require('path'),EventEmitter=require('events');
const js=path.resolve(process.argv[2],'source/javascript');
const {analyze,targetList}=require(path.join(js,'report'));
const {Cluster,badge}=require(path.join(js,'cluster'));
const db=require(path.join(js,'kit/pack')).open(path.join(js,'data'));
const px=badge(db,'sport');
const [initial,promoted,returned]=fs.readFileSync(process.argv[3],'utf8').split('end-report\n');
const targets='map:1088x480',offered=targetList(targets);
const live=promoted+'layer 1 image of gengar_check on map, ambient z 0, guide_hold 0: shown\n';
const bmw='0x1000300';
assert(initial.includes(bmw)&&promoted.includes('map 3')&&returned.includes(bmw));
assert(analyze(initial,false,offered).stock);
assert(analyze(initial.replace(bmw,'0x01000300'),false,offered).stock);
assert(analyze(returned,false,offered).stock);
assert(!analyze(live,true,offered,true).reason);
assert(analyze(live,true,offered,false).reason);
assert(analyze(live.replace(bmw,'0x1000314'),true,offered,true).reason);
assert(analyze(live.replace('map 3','map 1'),true,offered,true).reason);
const busy=[
 initial.replace(bmw,'0x1000301'),initial.replace(bmw,'0x1000310'),initial.replace(bmw,'0xabcd01'),
 initial.replace('status 2','status 0'),initial.replace('map 1','map 2'),
 initial.replace('map 1','map 3'),initial.replace('map 1','map 1, 0x108 class 1 map 1'),
 initial.replace('0x10004f0','0x1000400'),
 initial+'slot 0x111 status 2: 0x1000360 class 0 map 1\n',
 initial+'slot 0x105 status 2: 0x1000314 class 0 map 1\n',
 initial+'slot 0x103 status 2: 0x1000310 class 0 map 1\n',
 initial+'slot 0x203 status 2: 0x1000400 class 0 map 1\n',
 initial+'layer 5 image of display on map, alert z 9: shown\n',
 initial+'loss guard: waiting\n',initial+initial
];
for(const report of busy)assert(analyze(report,false,offered).reason,report);
let now=0,guard='',cr,msg='',requests=0,opened=0,drops=0;
class Mock extends EventEmitter {
 constructor(){super();this.backend='id7';this.targets=targets;}
 connect(){this.emit('ready');}
 close(){}
 status(){requests++;}
 image(opts){
  assert.strictEqual(opts.contend,true);assert.strictEqual(opts.guide_hold,false);
  assert.strictEqual(opts.yield,true);assert.strictEqual(opts.target,'map');
  assert.strictEqual(opts.klass,'ambient');assert.strictEqual(opts.exclusive,false);
  opened++;return 1;
 }
 pixels(ref,rects,pixels){assert(pixels.equals(px));return true;}
 drop(){drops++;}
}
const link=new Cluster(()=>now,()=>guard,v=>{msg=v;},()=>{cr=new Mock();return cr;});
const reply=text=>cr.emit('status',text);
function tick(dt){now+=dt;link.tick();}
function propose(){
 const n=requests;link.start(px,true);reply(initial);
 assert(link.session&&!link.session.ref);tick(50);assert.equal(requests,n+1);tick(50);assert.equal(requests,n+2);
}
function begin(){
 propose();reply(initial);assert(link.session.ref);
 cr.emit('target','map','acquiring','none');
 cr.emit('layer',1,'waiting');
 cr.emit('target','map','parked','stock','parked behind stock',false,false);
}
function show(){
 begin();tick(20);assert(link.session);
 cr.emit('target','map','shown','us');cr.emit('layer',1,'shown');assert(link.session.live);
}
link.start();reply(initial);assert(!link.session);assert.equal(msg,'BMW map detected');
link.start(px,false);reply(initial);assert(!link.session);assert.equal(opened,0);
for(const changed of busy){propose();reply(changed);assert(!link.session);assert.equal(opened,0);}
propose();guard='Park lost';reply(initial);guard='';assert(!link.session&&!opened);
propose();link.stop();reply(initial);assert(!link.session&&!opened);
begin();tick(500);tick(500);tick(100);assert(!link.session);assert.equal(msg,'BMW map still active');
begin();guard='Vehicle moving';tick(1);guard='';assert(!link.session);
show();cr.emit('target','map','parked','stock','parked behind stock');assert(!link.session);
show();tick(400);reply(live+'slot 0x105 status 2: 0x1000314 class 0 map 1\n');assert(!link.session);
show();tick(400);reply(live.replace('status 2','status 0'));assert(!link.session);
show();tick(400);reply(live+'slot 0x111 status 2: 0x1000360 class 0 map 1\n');assert(!link.session);
show();tick(400);reply(live.replace(bmw,'0x1000351'));assert(!link.session);
show();cr.emit('disconnected');assert(!link.session);
show();for(let i=0;i<150;i++){tick(100);if(link.session&&link.session.request!=null)reply(live);}
assert.equal(msg,'Preview ended');assert(!link.session);assert.equal(opened,drops);
console.log('PASS pinned slot reports, exact BMW scene, two reads, confirmation timeout, no restart, priority and 15 s expiry');
