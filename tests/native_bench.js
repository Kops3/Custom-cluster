'use strict';
// Host-only integration test: upstream RHMI/SOME-IP stub, actual pinned renderer
// client, and a local Unix socket implementing the small protocol subset we use.
const assert = require('assert'), net = require('net'), fs = require('fs');
const os = require('os'), path = require('path'), Module = require('module');
const stage = process.argv[2], stub = process.argv[3];
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gengar-bench-'));
const sockPath = path.join(root, 'render.sock');
const dataDir = path.join(root, 'data'); fs.mkdirSync(dataDir);
const {headUnit} = require(stub);
const js = path.join(stage, 'source/javascript');
const real = require(path.join(js, 'cluster_render_client.js')).ClusterRender;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, label) {
  for (let i = 0; i < 100; i++) { if (fn()) return; await wait(50); }
  throw Error('Timeout: ' + label);
}
function reply(s, o) {
  const b = Buffer.from(JSON.stringify(o)), m = Buffer.alloc(b.length + 5);
  m.writeUInt32LE(b.length + 1, 0); m[4] = 0x4a; b.copy(m, 5); s.write(m);
}
let frames = 0, layers = 0, connections = 0, closes = 0, failure = null, partial = 0, whole = 0;
const {validate}=require(path.join(js,'composition'));
const server = net.createServer(s => {
  connections++; let buf = Buffer.alloc(0), ref = 0, image = null;
  s.on('error', () => {});
  s.on('close', () => { closes++; });
  s.on('data', d => {
    try {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 5) {
        const n = buf.readUInt32LE(0);
        assert(n >= 1 && n < 8 * 1024 * 1024);
        if (buf.length < n + 4) break;
        const kind = buf[4], b = buf.slice(5, n + 4);
        buf = buf.slice(n + 4);
        if (kind === 0x4a) {
          const m = JSON.parse(b.toString());
          if (m.op === 'hello') {
            assert.equal(m.proto, 1); assert.equal(m.app, 'gengar_cluster');
            reply(s, {ev:'hello',backend:'test',targets:'panel'});
          } else if (m.op === 'layer') {
            assert.equal(m.kind, 'image'); assert.equal(m.target, 'panel');
            assert(!m.exclusive); assert(!m.contend); assert(!m.guide_hold); assert.equal(m.yield,1); assert.equal(m.iw, 640); assert.equal(m.ih, 240);
            assert(m.x >= 0 && m.y >= 0 && m.x + m.w <= 1920 && m.y + m.h <= 720);
            ref = m.ref; layers++; image=null;
          } else if (m.op === 'drop') { assert.equal(m.ref, ref); ref = 0; }
          else throw Error('Unexpected operation: ' + m.op);
        } else if (kind === 0x46) {
          assert(ref); assert.equal(b.readUInt32LE(0), ref);
          const nrect=b.readUInt16LE(12);
          if(nrect===0){
            assert.equal(b.length,14+640*240*4);image=Buffer.from(b.slice(14));whole++;
          }else{
            assert(image);assert(nrect>=1&&nrect<=32);
            let off=14+8*nrect;
            for(let k=0;k<nrect;k++){
              const p=14+k*8,x=b.readUInt16LE(p),y=b.readUInt16LE(p+2),w=b.readUInt16LE(p+4),h=b.readUInt16LE(p+6);
              assert(x===224&&y===16&&w===192&&h===104);
              for(let row=0;row<h;row++){assert(off+w*4<=b.length);b.copy(image,((y+row)*640+x)*4,off,off+w*4);off+=w*4;}
            }
            assert.equal(off,b.length);partial++;
          }
          assert(validate(image));
          frames++;
          reply(s, {ev:'layer',ref:ref,state:'shown'});
        } else throw Error('Unexpected frame type');
      }
    } catch (e) { failure = e; s.destroy(); }
  });
});
async function main() {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(sockPath, resolve); });
  // Route only the test client to the temporary socket; package bytes are unchanged.
  const load = Module._load;
  Module._load = function (req) {
    if (req === './bench_permission') return ()=>true;
    if (req === './cluster_render_client') return {ClusterRender: class extends real {
      constructor(id) { super(id, sockPath); }
    }};
    return load.apply(this, arguments);
  };
  const hu = headUnit(stage, {live:true,dataDir:dataDir,image:()=>Promise.resolve()});
  hu.start();
  await until(() => hu.ui.isVisible('MAIN'), 'settings screen');
  const IF = require(path.join(js, 'controller.js')).IF;
  let gear = 'P', speed = 0;
  function feed() {
    hu.feed(IF.speed,'statusCarSpeed2',{speedVehicleCentreOfGravity:speed});
    hu.feed(IF.gear,'DataPowerTrain2',{statusGearSelectionDrive:gear==='P'?3:5});
    hu.feed(IF.condition,'VehicleCondition',{statusConditionVehicle:10});
    hu.feed(IF.rpm,'statusEngineSpeed2',{actualValueRPMEngineCrankshaft:3200});
    hu.feed(IF.mode,'statusFESVehicleDynamicSwitchHMI',{actualValueModeDrivingExperience:4});
  }
  feed();
  const timer = setInterval(feed, 100);
  try {
    await wait(150);
    assert.equal(connections,0); assert.equal(hu.settings.get('arm'),false);
    hu.ui.comp('SET_ARM').emit('action',{});
    await until(() => frames >= 1 || failure, 'first packed-data frame');
    if (failure) throw failure;
    assert.equal(layers,1);
    const before = frames;
    await hu.ui.close('MAIN');
    assert(!hu.ui.isVisible('MAIN'));
    await until(() => frames > before || failure, 'background frame');
    if (failure) throw failure;
    assert.equal(connections,1); assert.equal(closes,0); assert(whole>=1&&partial>=1);
    gear = 'D'; feed();
    await until(() => closes === 1, 'gear-change disconnect');
    assert.equal(hu.settings.get('arm'),false);
    gear = 'P'; feed(); await wait(600);
    assert.equal(connections,1);
    assert(!failure);
    console.log('PASS: upstream stub + pinned client + packaged art: manual arm, full and partial wire frames, reconstructed guard pixels, hidden-menu refresh, gear release, no automatic re-arm');
  } finally { clearInterval(timer); }
}
main().then(() => process.exit(0), e => { console.error(e.stack || e); process.exit(1); });
