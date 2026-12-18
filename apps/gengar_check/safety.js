'use strict';
// No guessed or demo values may authorize a preview. Units from the reference kit's car.js.
const numeric=(n,min,max)=>typeof n==='number'&&isFinite(n)&&n>=min&&n<=max;
function speed(v){return numeric(v,0,65534)?v/64:null;}
function rpm(v){return numeric(v,0,65534)&&v/4<=9000?v/4:null;}
function stage(v){if(typeof v!=='number'&&typeof v!=='string')return null;const m={P:'P',R:'R',N:'N',D:'D',1:'P',2:'R',3:'N',4:'D'};return Object.prototype.hasOwnProperty.call(m,v)?m[v]:null;}
// DataPowerTrain2 enum differs from statusGearboxDrive. Never infer P from NP.
function selection(v){if(typeof v==='string'){const m={N:1,R:2,P:3,NP:4};v=Object.prototype.hasOwnProperty.call(m,v)?m[v]:/^_[1-9]$/.test(v)?4+Number(v.slice(1)):null;}if(!Number.isInteger(v))return null;if(v===1)return 'N';if(v===2)return 'R';if(v===3)return 'P';if(v>=5&&v<=13)return 'D';return null;}
function condition(v){if(typeof v!=='string'&&!Number.isInteger(v))return null;const n=({PRUEFEN_ANALYSE_DIAGNOSE:7,FAHREN:10,FAHRBEREITSCHAFT_HERSTELLEN:8,FAHRBEREITSCHAFT_BEENDEN:12,WOHNEN:5})[v]||v;return typeof n==='number'&&n>=1&&n<=12?n:null;}

module.exports={speed,rpm,stage,selection,condition};
