'use strict';
const keys = ['SPEED','GEAR','STATE','RPM','MODE'];
const valid = (n, max) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
function decode(key, data) {
  if (!data || typeof data !== 'object') return null;
  switch (key) {
    case 'SPEED': return valid(data.speedVehicleCentreOfGravity,65534) ? (data.speedVehicleCentreOfGravity/64/1.609344).toFixed(1) : null;
    case 'RPM': return valid(data.actualValueRPMEngineCrankshaft,36000) ? String(Math.round(data.actualValueRPMEngineCrankshaft/4)) : null;
    case 'GEAR': { const g=data.statusActualStageDrive; return typeof g==='number'||typeof g==='string' ? ({1:'P',2:'R',3:'N',4:'D',P:'P',R:'R',N:'N',D:'D'})[g]||null : null; }
    case 'STATE': return raw(data.statusConditionVehicle);
    case 'MODE': return raw(data.actualValueModeDrivingExperience);
    default: return null;
  }
}
function raw(v) {
  return (typeof v==='number'&&Number.isFinite(v)) || (typeof v==='string'&&/^[A-Z0-9_]{1,48}$/.test(v)) ? String(v) : null;
}
function rows(cache, subs, now) {
  const out = {};
  keys.forEach(k => {
    const v=cache[k], sub=subs[k];
    out[k]=v&&sub&&sub.available===true&&!sub.error&&v.value!==null&&now>=v.at&&now-v.at<=5000?v.value:'--';
  });
  return out;
}
function detail(v, sub, now) {
  if (!sub) return 'No subscription';
  if (sub.error) return 'Provider error';
  if (!sub.available) return 'Unavailable';
  if (!v) return 'No sample';
  if (v.value === null) return 'Invalid sample';
  if (now < v.at || now-v.at > 5000) return 'Stale';
  return 'Fresh';
}
module.exports={decode,rows,detail};
