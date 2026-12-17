'use strict';
// Host CPU microbenchmark, not a GPU or head-unit performance test.
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),Module=require('module');
const {Renderer}=require('../apps/gengar_cluster/render'),{Composition,validate,W,H}=require('../apps/gengar_cluster/composition');
const db={json:f=>JSON.parse(fs.readFileSync(path.join(__dirname,'../apps/gengar_cluster/data',f),'utf8'))},art=new Renderer(db).art;
const modes=['comfort','eco','sport','plus'];
const old=cp.execFileSync('git',['show','0c9632339373ed5c83769c7539ef47510f3cc581:apps/gengar_cluster/composition.js'],{encoding:'utf8'});
const mod=new Module('baseline',module);mod._compile(old,'baseline.js');
function sample(i){return {mode:modes[Math.floor(i/60)%4],rpm:700+(i%60)*92,oil:175,coolant:190};}
function bench(C){
 const r=new C(art),ms=[];for(let i=0;i<80;i++)r.frame(sample(i),i*50,true,{opacity:1,shift:i%60/60});
 r.reset();const start=process.hrtime();
 for(let i=0;i<360;i++){const t=process.hrtime(),b=r.frame(sample(i),i*50,true,{opacity:1,shift:i%60/60});if(!validate(b))throw Error('invalid benchmark frame');const d=process.hrtime(t);ms.push(d[0]*1000+d[1]/1e6);}
 const d=process.hrtime(start),elapsed=d[0]+d[1]/1e9;ms.sort((a,b)=>a-b);
 return {frames:ms.length,p50_ms:ms[Math.floor(ms.length*.5)],p95_ms:ms[Math.ceil(ms.length*.95)-1],max_ms:ms[ms.length-1],host_frames_per_second:ms.length/elapsed};
}
const result={environment:{node:process.version,platform:process.platform,cpu:os.cpus()[0].model},baseline:bench(mod.exports.Composition),optimized:bench(Composition),raw_full_frame_bytes:W*H*4,theoretical_full_frame_bytes_per_second:{fps2:W*H*4*2,fps20:W*H*4*20,fps30:W*H*4*30},notes:'Same synthetic workload and external pixel validation for both versions; excludes socket, target renderer, GPU, PNG encoding and physical display. New optional inner energy ring is not enabled for like-for-like comparison.'};
fs.writeFileSync(path.join(process.argv[2],'render-benchmark.json'),JSON.stringify(result,null,2)+'\n');console.log('BENCHMARK '+JSON.stringify(result));
