'use strict';
const assert=require('assert'),{AnimationState}=require('../tools/animation_state');
const base={running:true,mode:'comfort',rpm:700,gear:0,motion:true};
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
const step=(a,t,s)=>a.step(Object.assign({},base,s||{}),t);
test('startup and shutdown have bounded fades',()=>{let a=new AnimationState();assert.equal(step(a,0).opacity,0);assert(step(a,350).opacity>.4);assert.equal(step(a,700).phase,'active');assert.equal(step(a,800,{running:false}).phase,'shutdown');assert.equal(step(a,1100,{running:false}).opacity,.5);assert.equal(step(a,1400,{running:false}).opacity,0);});
test('gear changes trigger once only for engaged gears',()=>{let a=new AnimationState();step(a,0,{gear:1});step(a,700,{gear:1});assert.equal(step(a,800,{gear:2}).shift,0);assert(step(a,900,{gear:2}).shift>0);assert.equal(step(a,1500,{gear:2}).shift,-1);assert.equal(step(a,1600,{gear:0}).shift,-1);assert.equal(step(a,1700,{gear:1}).shift,-1);});
test('duplicate samples and cooldown do not restart projectile',()=>{let a=new AnimationState();step(a,0,{gear:1});step(a,700,{gear:1});step(a,800,{gear:2});assert(step(a,900,{gear:3}).shift>0);assert(step(a,1000,{gear:3}).shift>0);assert.equal(step(a,1500,{gear:3}).shift,-1);});
test('mode change, hot state and disabled motion cancel effects',()=>{let a=new AnimationState();step(a,0,{gear:1});step(a,700,{gear:1});step(a,800,{gear:2});assert.equal(step(a,900,{gear:3,mode:'sport'}).shift,-1);assert.equal(step(a,1000,{gear:4,mode:'sport',hot:true}).shift,-1);assert.equal(step(a,1100,{gear:5,mode:'sport',motion:false}).charge,0);});
test('RPM charge smooths, bounds and decays',()=>{let a=new AnimationState();step(a,0);let q=step(a,100,{rpm:6500}).charge;assert(q>0&&q<1);let p=step(a,200,{rpm:6500}).charge;assert(p>q&&p<1);assert(step(a,300,{rpm:700}).charge<p);});
test('invalid sample and reversed time reset to transparent',()=>{let a=new AnimationState();step(a,0);step(a,700);assert.equal(a.step(null,800).opacity,0);step(a,900);assert.equal(step(a,850).opacity,0);assert.equal(step(a,1000,{rpm:NaN}).opacity,0);});
console.log('PASS '+n+' animation state tests');
