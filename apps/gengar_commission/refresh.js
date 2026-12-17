'use strict';
// Only request the two documented read-only getters, if the installed
// interface config actually exposes them. Receipt time is not ECU sample time.
function makeRefresh(ctx, specs, subs, cache, ingest, clock) {
  const now = clock || Date.now, busy = Object.create(null), last = Object.create(null);
  const allowed = specs.filter(s => s[0] === 'SPEED' || s[0] === 'MODE');
  return function refresh() {
    if (!ctx.ui.isVisible('MAIN')) return;
    allowed.forEach(([key,label,iface,field]) => {
      const sub=subs[key], t=now();
      if (!sub || sub.available!==true || sub.error || busy[key] || (last[key]!==undefined && t-last[key]<2000)) return;
      last[key]=t;
      try {
        const cfg=ctx.signals.loadConfig(iface);
        if (!cfg.fields || !cfg.fields[field] || !cfg.fields[field].getter ||
            !sub.proxy || typeof sub.proxy.getValue!=='function') return;
        const prior=cache[key];
        busy[key]=true;
        Promise.resolve(sub.proxy.getValue(field,3000)).then(value=>{
          if (ctx.ui.isVisible('MAIN') && subs[key]===sub && sub.available===true &&
              !sub.error && cache[key]===prior && now()>=t && now()-t<=3000) ingest(key,value);
        }).catch(()=>{}).then(()=>{busy[key]=false;});
      } catch(e) { busy[key]=false; }
    });
  };
}
module.exports={makeRefresh};
