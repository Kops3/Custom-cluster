'use strict';
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),Module=require('module');
const stage=path.resolve(process.argv[2]), stub=path.resolve(process.argv[3]);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gengar-check-'));
const js=path.join(stage,'source/javascript');
const {decode,rows,detail}=require(path.join(js,'telemetry'));
assert.equal(decode('SPEED',{speedVehicleCentreOfGravity:0}),'0.0');
assert.equal(decode('RPM',{actualValueRPMEngineCrankshaft:2800}),'700');
assert.equal(decode('GEAR',{statusActualStageDrive:1}),'P');
assert.equal(decode('GEAR',{statusActualStageDrive:0}),null);
assert.equal(decode('RPM',{actualValueRPMEngineCrankshaft:65535}),null);
assert.equal(rows({RPM:{value:'700',at:0}},{RPM:{available:true}},5001).RPM,'--');
assert.equal(rows({RPM:{value:'700',at:1}},{RPM:{available:false}},2).RPM,'--');
assert.equal(detail(null,{available:true},0),'No sample');
assert.equal(detail({value:'P',at:0},{available:true},5001),'Stale');
assert.equal(detail({value:null,at:0},{available:true},1),'Invalid sample');
assert.equal(detail(null,{available:false,error:true},0),'Provider error');
assert.equal(detail(null,{available:false},0),'Unavailable');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:3}),'P');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:'P'}),'P');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:4}),'N/P ambiguous');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:'NP'}),'N/P ambiguous');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:'_3'}),'D3');
assert.equal(decode('GEAR2',{statusGearSelectionDrive:0}),null);
assert.equal(detail({value:'P',at:0},{available:true},5001,'GEAR2'),'Stale: P');
const {makeRefresh}=require(path.join(js,'refresh'));
assert.equal(detail({value:'0.0',at:0},{available:true},5001,'SPEED'),'Stale: 0.0');
async function checkRefresh(){
  let calls=0, got=0, visible=true, t=0;
  const sub={available:true,proxy:{getValue:(f,ms)=>{assert.equal(f,'speed');assert.equal(ms,3000);calls++;return Promise.resolve({speedVehicleCentreOfGravity:0});}}};
  const ctx={ui:{isVisible:()=>visible},signals:{loadConfig:()=>({fields:{speed:{getter:true}}})}};
  const refresh=makeRefresh(ctx,[['SPEED','','i','speed'],['GEAR2','','i','gear']],{SPEED:sub,GEAR2:sub},{},()=>{got++;},()=>t);
  refresh();refresh();await new Promise(r=>setImmediate(r));assert.equal(calls,1);assert.equal(got,1);
  t=2500;visible=false;refresh();assert.equal(calls,1);
  visible=true;refresh();await new Promise(r=>setImmediate(r));assert.equal(calls,2);assert.equal(got,2);
  t=5000;ctx.signals.loadConfig=()=>({fields:{speed:{}}});refresh();assert.equal(calls,2);
}
const original=Module._load;
Module._load=function(req) {
  if (/cluster_render_client|cluster-render|\/diag$|\/readonly-diag$/.test(req)) throw Error('Forbidden module: '+req);
  return original.apply(this,arguments);
};
const hu=require(stub).headUnit(stage,{live:true,dataDir:dir,image:()=>Promise.resolve()});
const shown={};
hu.ui.text=async (name,value)=>{shown[name]=value;};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label){for(let i=0;i<100;i++){if(fn())return;await wait(50);}throw Error('Timeout: '+label);}
async function test(){
  await checkRefresh();
  hu.start();
  await until(()=>hu.ui.isVisible('MAIN'),'main screen');
  hu.feed('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2',{speedVehicleCentreOfGravity:0});
  hu.feed('de.bmw.infrastructure.VehicleInformation','statusGearboxDrive',{statusActualStageDrive:1});
  hu.feed('de.bmw.infrastructure.VehicleInformation','DataPowerTrain2',{statusGearSelectionDrive:3});
  hu.feed('de.bmw.infrastructure.VehicleCondition','VehicleCondition',{statusConditionVehicle:10});
  hu.feed('de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2',{actualValueRPMEngineCrankshaft:2800});
  hu.feed('de.bmw.infotainment.drivingexcitement.FES','statusFESVehicleDynamicSwitchHMI',{actualValueModeDrivingExperience:4});
  await until(()=>shown.RPM==='700'&&shown.GEAR==='P'&&shown.GEAR2==='P'&&shown.SPEED==='0.0','live rows');
  assert.equal(shown.MODE,'4');assert.equal(shown.STATE,'10');
  console.log('PASS: upstream head-unit stub + center screen + six telemetry rows; no cluster client');
}
test().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
