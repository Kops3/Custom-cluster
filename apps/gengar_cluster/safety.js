'use strict';
// No guessed or demo values may authorize a panel layer. Units from the reference kit's car.js.
const TTL={speed:1200,stage:2500,stageA:2500,condition:2500,rpm:1500,mode:5000,oil:6000,coolant:6000,fuel:10000,range:10000};
const numeric=(n,min,max)=>typeof n==='number'&&isFinite(n)&&n>=min&&n<=max;
function speed(v){return numeric(v,0,65534)?v/64:null;}
function rpm(v){return numeric(v,0,65534)&&v/4<=9000?v/4:null;}
function temp(v){return numeric(v,0,254)?(v-48)*1.8+32:null;}
function stage(v){if(typeof v!=='number'&&typeof v!=='string')return null;const m={P:'P',R:'R',N:'N',D:'D',1:'P',2:'R',3:'N',4:'D'};return Object.prototype.hasOwnProperty.call(m,v)?m[v]:null;}
// DataPowerTrain2 enum differs from statusGearboxDrive. Never infer P from NP.
function selection(v){if(typeof v==='string'){const m={N:1,R:2,P:3,NP:4};v=Object.prototype.hasOwnProperty.call(m,v)?m[v]:/^_[1-9]$/.test(v)?4+Number(v.slice(1)):null;}if(!Number.isInteger(v))return null;if(v===1)return 'N';if(v===2)return 'R';if(v===3)return 'P';if(v>=5&&v<=13)return 'D';return null;}
function condition(v){const n=({PRUEFEN_ANALYSE_DIAGNOSE:7,FAHREN:10,FAHRBEREITSCHAFT_HERSTELLEN:8,FAHRBEREITSCHAFT_BEENDEN:12,WOHNEN:5})[v]||v;return typeof n==='number'&&n>=1&&n<=12?n:null;}
function mode(v){const map={1:'sport',2:'plus',3:'sport',4:'comfort',5:'comfort',6:'comfort',7:'eco',8:'eco',9:'eco',SPORT_DYNAMIC:'sport',SPORT:'sport',SPORT_EXPERT:'plus',SPORT_PLUS:'plus',SPORT_INDIVIDUAL:'sport',COMFORT:'comfort',COMFORT_PLUS:'comfort',COMFORT_INDIVIDUAL:'comfort',ECO_PRO_EFFICIENT:'eco',ECO_PRO:'eco',ECO_PRO_PLUS:'eco',ECO_PRO_INDIVIDUAL:'eco'};return Object.prototype.hasOwnProperty.call(map,v)?map[v]:null;}
class Gate {
 constructor(clock){this.clock=clock||Date.now;this.values={};this.armed=false;this.active=false;this.reason='disarmed';}
 put(k,value){this.values[k]={value,at:this.clock()};}
 get(k){const v=this.values[k];return v&&v.value!==null&&v.value!==undefined&&this.clock()-v.at<=TTL[k]&&this.clock()>=v.at?v.value:null;}
 check(){if(!this.armed)return 'disarmed';if(this.get('speed')!==0)return 'speed nonzero or missing/stale';if(this.get('stage')!=='P')return 'park not confirmed';const a=this.values.stageA;if(a&&this.clock()>=a.at&&this.clock()-a.at<=TTL.stageA&&a.value!=='P')return 'selector sources conflict or A invalid';const c=this.get('condition');if(c!==7&&c!==10)return 'ignition not confirmed';if(this.get('rpm')===null)return 'RPM not confirmed';if(this.get('mode')===null)return 'mode not confirmed';return null;}
 arm(){this.armed=true;this.reason=this.check();if(this.reason){this.armed=false;this.active=false;return false;}this.active=true;return true;}
 disarm(reason){this.armed=false;this.active=false;this.reason=reason||'disarmed';}
 poll(){const r=this.check();if(r){this.disarm(r);return false;}return true;}
 snapshot(){const a={};Object.keys(TTL).forEach(k=>{a[k]=this.get(k);});return a;}
}
module.exports={Gate,speed,rpm,temp,stage,selection,condition,mode,numeric};
