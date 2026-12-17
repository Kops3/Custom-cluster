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
  hu.start();
  await until(()=>hu.ui.isVisible('MAIN'),'main screen');
  hu.feed('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2',{speedVehicleCentreOfGravity:0});
  hu.feed('de.bmw.infrastructure.VehicleInformation','statusGearboxDrive',{statusActualStageDrive:1});
  hu.feed('de.bmw.infrastructure.VehicleCondition','VehicleCondition',{statusConditionVehicle:10});
  hu.feed('de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2',{actualValueRPMEngineCrankshaft:2800});
  hu.feed('de.bmw.infotainment.drivingexcitement.FES','statusFESVehicleDynamicSwitchHMI',{actualValueModeDrivingExperience:4});
  await until(()=>shown.RPM==='700'&&shown.GEAR==='P'&&shown.SPEED==='0.0','live rows');
  assert.equal(shown.MODE,'4');assert.equal(shown.STATE,'10');
  console.log('PASS: upstream head-unit stub + center screen + five telemetry rows; no cluster client');
}
test().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1);});
