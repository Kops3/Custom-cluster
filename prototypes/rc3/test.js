'use strict';
const assert=require('assert');
const {FS,uniforms,paint}=require('./phantom-effect');
let count=0;
function test(n,f){f();console.log('PASS '+n);count++;}
const sample={rpm:4000,mode:'sport',motion:true,burst:0.5};
test('RPM charge scales and clamps',()=>{for(const [rpm,v] of [[0,0],[1500,0],[4000,.5],[6500,1],[9000,1]])assert.strictEqual(uniforms({...sample,rpm}).u_charge[0],v);});
test('four distinct mode palettes',()=>assert.strictEqual(new Set(['comfort','eco','sport','plus'].map(mode=>uniforms({...sample,mode}).u_tint.join(','))).size,4));
test('reduced motion suppresses burst and clock motion',()=>{const u=uniforms({...sample,motion:false});assert.deepStrictEqual(u.u_burst,[0]);assert.deepStrictEqual(u.u_motion,[0]);});
test('invalid telemetry rejects without defaults',()=>{for(const rpm of [null,NaN,Infinity,-1,9001,'4000'])assert.throws(()=>uniforms({...sample,rpm}));assert.throws(()=>uniforms({...sample,mode:'unknown'}));});
test('uniform payloads match pinned client shape',()=>{const calls=[];paint({benchOnly:true,uniform:(...a)=>calls.push(a)},1,sample);assert.strictEqual(calls.length,4);assert(calls.every(a=>a[0]===1&&a[2].every(Number.isFinite)&&a[2].length<=4));});
test('no live adapter permitted',()=>{assert.throws(()=>paint({uniform:()=>{}},1,sample));assert.throws(()=>paint({benchOnly:true,uniform:()=>{}},0,sample));});
test('shader uses renderer clock and bounded opacity',()=>{assert(FS.includes('uniform highp float u_time'));assert(FS.includes('0.0, 0.65'));});
console.log('PASS '+count+' tests');
