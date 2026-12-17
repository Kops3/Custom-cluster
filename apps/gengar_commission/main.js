'use strict';
const mgu = require('./kit/mgu');
const {decode, rows, detail} = require('./telemetry');
const specs = [["SPEED","Speed (mph)","de.bmw.infotainment.vehicle.Vehicle2","statusCarSpeed2","rs"],["GEAR","Selector","de.bmw.infrastructure.VehicleInformation","statusGearboxDrive","s"],["STATE","Vehicle state","de.bmw.infrastructure.VehicleCondition","VehicleCondition","s"],["RPM","Engine RPM","de.bmw.infotainment.vehicle.CDS","statusEngineSpeed2","rs"],["MODE","Drive mode (raw)","de.bmw.infotainment.drivingexcitement.FES","statusFESVehicleDynamicSwitchHMI","rs"]];
mgu.run({async start(ctx) {
  const cache = Object.create(null), subs = Object.create(null);
  function ingest(key, data) {
    const value = decode(key, data);
    cache[key] = {value, at: Date.now()};
  }
  // No background service, polling, diagnostic requests or vehicle writes.
  // Subscribe once; the upstream kit reads the initial value when a getter exists.
  await Promise.all(specs.map(async ([key, label, iface, field]) => {
    try {
      subs[key] = await ctx.signals.watch(iface, '1', {
        [field]: value => ingest(key, value)
      }, ctx.log);
    } catch (e) { subs[key] = {available:false,error:true}; ctx.log.warn('Gengar: ' + key + ' unavailable'); }
  }));
  async function draw() {
    if (!ctx.ui.isVisible('MAIN')) return;
    const values = rows(cache, subs, Date.now());
    await Promise.all(specs.map(([key]) => ctx.ui.text(key, values[key] === '--' ? detail(cache[key], subs[key], Date.now()) : values[key], 0, 'Text2ndCol')));
    await ctx.ui.text('STATUS', 'Read-only: ' + Object.keys(values).filter(k=>values[k] !== '--').length + '/5 fresh');
  }
  ctx.loop('MAIN', 1, draw);
}});
