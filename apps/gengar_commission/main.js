'use strict';
const mgu = require('./kit/mgu');
const {decode, rows, detail} = require('./telemetry');
const specs = [["SPEED","Speed (mph)","de.bmw.infotainment.vehicle.Vehicle2","statusCarSpeed2","rs"],["GEAR","Selector A","de.bmw.infrastructure.VehicleInformation","statusGearboxDrive","s"],["GEAR2","Selector B","de.bmw.infrastructure.VehicleInformation","DataPowerTrain2","s"],["STATE","Vehicle state","de.bmw.infrastructure.VehicleCondition","VehicleCondition","s"],["RPM","Engine RPM","de.bmw.infotainment.vehicle.CDS","statusEngineSpeed2","rs"],["MODE","Drive mode (raw)","de.bmw.infotainment.drivingexcitement.FES","statusFESVehicleDynamicSwitchHMI","rs"]];
mgu.run({async start(ctx) {
  const cache = Object.create(null), subs = Object.create(null);
  function ingest(key, data) {
    const value = decode(key, data);
    cache[key] = {value, at: Date.now()};
  }
  // No background service, polling, diagnostic requests or vehicle writes.
  // Subscribe once; the upstream kit reads the initial value when a getter exists.
  const groups = Object.create(null);
  specs.forEach(s => (groups[s[2]] || (groups[s[2]]=[])).push(s));
  await Promise.all(Object.keys(groups).map(async iface => {
    const handlers = {};
    groups[iface].forEach(([key,label,unused,field]) => { handlers[field] = value => ingest(key,value); });
    let sub;
    try { sub = await ctx.signals.watch(iface,'1',handlers,ctx.log); }
    catch(e) { sub = {available:false,error:true}; ctx.log.warn('Gengar: '+iface+' unavailable'); }
    groups[iface].forEach(([key]) => { subs[key] = sub; });
  }));
  async function draw() {
    if (!ctx.ui.isVisible('MAIN')) return;
    const values = rows(cache, subs, Date.now());
    await Promise.all(specs.map(([key]) => ctx.ui.text(key, values[key] === '--' ? detail(cache[key], subs[key], Date.now(), key) : values[key], 0, 'Text2ndCol')));
    await ctx.ui.text('STATUS', 'Read-only: ' + Object.keys(values).filter(k=>values[k] !== '--').length + '/6 fresh');
  }
  ctx.loop('MAIN', 1, draw);
}});
