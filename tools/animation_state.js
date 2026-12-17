'use strict';
// OFFLINE synthetic samples only; this module is not part of the MGU app.
const MODES=['comfort','eco','sport','plus'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=x=>x*x*(3-2*x);
class AnimationState {
 constructor(){this.reset();}
 reset(){this.last=null;this.phase='off';this.since=0;this.mode=null;this.gear=null;this.shiftAt=null;this.charge=0;this.lastSample=null;}
 step(s,t){
  if(!Number.isFinite(t)||(this.last!==null&&t<this.last)){this.reset();return this.output(0,-1,0);}
  const dt=this.last===null?0:Math.min(250,t-this.last);this.last=t;
  const valid=s&&typeof s.running==='boolean'&&MODES.indexOf(s.mode)!==-1&&Number.isFinite(s.rpm)&&s.rpm>=0&&s.rpm<=9000&&Number.isInteger(s.gear)&&s.gear>=0&&s.gear<=9;
  if(!valid){this.reset();this.last=t;return this.output(0,-1,0);}
  const hot=s.hot===true, motion=s.motion!==false&&!hot;
  if(s.running){
   if(this.phase==='off'||this.phase==='shutdown'){this.phase='startup';this.since=t;this.shiftAt=null;this.gear=s.gear;this.charge=0;}
   if(this.phase==='startup'&&t-this.since>=700){this.phase='active';this.since=t;}
   if(this.mode!==s.mode){this.mode=s.mode;this.shiftAt=null;this.gear=s.gear;}
   if(this.phase==='active'&&motion&&this.gear>0&&s.gear>0&&s.gear!==this.gear&&(this.shiftAt===null||t-this.shiftAt>=350))this.shiftAt=t;
   this.gear=s.gear;
   if(!motion)this.shiftAt=null;
   const goal=clamp((s.rpm-1000)/5500,0,1);this.charge+= (goal-this.charge)*(1-Math.exp(-dt/180));
   this.lastSample=s;
  }else{
   if(this.phase==='startup'||this.phase==='active'){this.phase='shutdown';this.since=t;this.shiftAt=null;this.charge=0;}
   if(this.phase==='shutdown'&&t-this.since>=600){this.phase='off';this.gear=null;}
  }
  const opacity=this.phase==='off'?0:this.phase==='startup'?smooth(clamp((t-this.since)/700,0,1)):this.phase==='shutdown'?1-smooth(clamp((t-this.since)/600,0,1)):1;
  const shift=this.shiftAt===null?-1:(t-this.shiftAt)/650;
  return this.output(opacity,motion&&shift>=0&&shift<1?shift:-1,motion?this.charge:0);
 }
 output(opacity,shift,charge){return {phase:this.phase,opacity,shift,charge};}
}
module.exports={AnimationState};
