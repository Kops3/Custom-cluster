'use strict';
const assert=require('assert'),{makeRefresh}=require('../apps/gengar_cluster/refresh');
async function main(){
 let t=0,enabled=true,calls=0,applied=0,resolve;
 const gate={values:{speed:{value:0,at:0}}};
 const sub={available:true,proxy:{getValue:(field,ms)=>{assert.equal(field,'statusCarSpeed2');assert.equal(ms,3000);calls++;return new Promise(r=>{resolve=r;});}}};
 const ctx={signals:{loadConfig:()=>({fields:{statusCarSpeed2:{getter:true}}})}};
 const refresh=makeRefresh(ctx,{speed:sub},gate,()=>t,()=>enabled,{speed:()=>{applied++;}});
 const settle=()=>new Promise(r=>setImmediate(r));
 refresh();refresh();assert.equal(calls,1);resolve({});await settle();assert.equal(applied,1);
 t=500;refresh();gate.values.speed={value:10,at:t};resolve({});await settle();assert.equal(applied,1);
 t=1000;refresh();t=1600;resolve({});await settle();assert.equal(applied,1);
 enabled=false;refresh();assert.equal(calls,3);
 enabled=true;refresh();sub.available=false;resolve({});await settle();assert.equal(applied,1);
 t=2200;refresh();assert.equal(calls,4);
 console.log('PASS bounded read-only refresh: single flight, interval, notification wins, late response, hidden and unavailable provider');
}
main().catch(e=>{console.error(e.stack);process.exit(1);});
