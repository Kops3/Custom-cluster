'use strict';
// ID7 renderer status. The app only draws to map. Check the service's own
// target list rather than assuming every installation offers a 1920x720 panel.
// cluster-render 0.9.4 documents this one BMW Map view scene in slot
// 0x100. Other BMW scenes, other apps and other slots never qualify.
const BMW_MAP='0x1000300',RENDER_MAP='0x10004f0';
const HEX=/^0x0*([0-9a-f]+)$/i;
function id(v){return String(v).replace(HEX,(_,digits)=>'0x'+digits.toLowerCase());}
function short(s){return String(s).replace(/[^a-z0-9 .;:()_+,/-]/gi,'').slice(0,40);}
function targetList(list){
 const names=String(list).split(',').map(v=>v.trim());
 const offered={};
 for(const name of names){
  const m=/^(map|panel):([1-9]\d{0,4}x[1-9]\d{0,4})$/.exec(name);
  if(!m){if(!/^[a-z][a-z0-9_]*:[1-9]\d{0,4}x[1-9]\d{0,4}$/.test(name))return null;continue;}
  if(offered[m[1]])return null;
  offered[m[1]]=m[2];
 }
 return offered.map==='1088x480'?offered:null;
}
function target(lines,name){
 const rows=lines.filter(l=>new RegExp('^target '+name+'\\b','i').test(l));
 if(!rows.length)return null;
 if(rows.length!==1)return {error:'duplicate rows'};
 const v=rows[0].replace(/^target [^:]+:\s*/i,'');
 const m=/^slot (0x[\da-f]+) scene (0x[\da-f]+) (\d+x\d+): (.+)$/i.exec(v);
 if(!m)return {error:v};
 return {slot:id(m[1]),scene:id(m[2]),size:m[3],state:m[4],raw:v};
}
function slot(lines,key){
 const rows=lines.filter(l=>{
  const m=/^slot (0x[\da-f]+)\b/i.exec(l);return m&&id(m[1])===key;
 });
 if(!rows.length)return null;
 if(rows.length>1)return {error:'Duplicate '+key+' rows'};
 const m=/^slot 0x[\da-f]+ status ([012]): (.+)$/i.exec(rows[0]);
 if(!m)return {error:short(rows[0])};
 const active=[],hidden=[],foreground=[];
 for(const token of m[2].split(/,\s*/)){
  const item=/^(0x[\da-f]+) class \d+ map ([0123])$/i.exec(token);
  if(!item)return {error:short(token)};
  // The service defines 0 as unmapped, 1 and 2 as foreground and
  // background, and 3 as invisible. Only a nonzero scene can hold a slot.
  const scene=id(item[1]);
  if(item[2]==='3')hidden.push(scene);
  if(item[2]==='1')foreground.push(scene);
  if(item[2]==='1'||item[2]==='2'){
   if(scene==='0x0')return {error:'Missing owner on '+key};
   active.push(scene);
  }
 }
 return {status:Number(m[1]),active,hidden,foreground};
}
function owner(lines,name){
 const row=lines.find(l=>l.indexOf('layer ')===0&&l.includes(' on '+name+','));
 const app=row&&/ of ([a-z0-9_.-]+) on /i.exec(row);
 return app?'Layer from '+short(app[1]):'';
}
function idle(state){
 return /^idle(?: \(none\))?(?:; scene published)?$/.test(state);
}
function analyze(report,live,offered,hadBMW){
 const fail=(reason,detail)=>({reason,detail:short(detail||reason)});
 if(!offered||offered.map!=='1088x480')return fail('Requires ID7 map');
 if(typeof report!=='string'||!report.trim())return fail('No slot report');
 const lines=report.split('\n').map(l=>l.trim().replace(/[ \t]+/g,' '));
 const m=target(lines,'map'),p=target(lines,'panel');
 if(!m||m.error||m.slot!=='0x100'||m.size!==offered.map||m.scene==='0x0')
  return fail('Unknown map geometry',m?(m.error||m.raw):'No map target row');
 const panelOwner=owner(lines,'panel');
 if(!p&&offered.panel)return fail('Panel row missing','Advertised panel '+offered.panel);
 if(p){
  if(p.error)return fail('Panel report invalid',p.error);
  if(!offered.panel)return fail('Panel list mismatch',p.raw);
  if(p.size!==offered.panel||p.slot!=='0x203'||p.scene==='0x0')
   return fail('Panel layout mismatch',p.slot+' '+p.size+' vs '+offered.panel);
  if(!idle(p.state)){
   const state=p.state.split(/[ ;]/)[0];
   const labels={shown:'Panel in use',waiting:'Panel waiting',parked:'Panel reserved',
    unavailable:'Panel unavailable',loaded:'Panel preloaded',loading:'Panel loading',
    lingering:'Panel clearing',acquiring:'Panel starting'};
   const label=Object.prototype.hasOwnProperty.call(labels,state)?labels[state]:'Panel state unconfirmed';
   return fail(label,panelOwner||p.state);
  }
 }
 if(panelOwner)return fail('Panel layer present',panelOwner);
 const panel=slot(lines,'0x203');
 if(panel){
  if(panel.error)return fail('Panel slot unreadable',panel.error);
  if(panel.status===0)return fail('Panel slot locked','0x203 disabled');
  if(panel.active.length||panel.status===2)return fail('Panel slot occupied','0x203 '+(panel.active[0]||'in use'));
 }
 if(live?!/^shown \(us\)(; rendered(: .+)?)?$/.test(m.state):!idle(m.state))
  return fail(live?'Map unverified':'Map '+short(m.state).slice(0,28),owner(lines,'map')||m.state);
 const map=slot(lines,m.slot);
 if(!map||map.error)return fail('Map slot unconfirmed',map?map.error:'No 0x100 slot row');
 if(map.status===0)return fail('Map slot locked','0x100 disabled');
 const stock=!live&&m.scene===RENDER_MAP&&map.active.length===1&&
  map.foreground[0]===BMW_MAP&&!map.hidden.length;
 // A re-mapped BMW scene can be parked invisibly behind this preview.
 // Seeing it in front, or any other parked scene, must end our session.
 if(map.hidden.length&&!(live&&hadBMW===true&&m.scene===RENDER_MAP&&
    map.hidden.length===1&&map.hidden[0]===BMW_MAP))
  return fail('Map reserved','0x100 '+map.hidden.join(', '));
 if(live){
  if(map.active.length!==1||map.active[0]!==m.scene||map.foreground[0]!==m.scene||
     (hadBMW&&m.scene!==RENDER_MAP))return fail('Map owner changed','0x100 '+(map.active.join(', ')||'unknown'));
 }else if(!stock&&(map.active.length||map.status===2)){
  if(map.active.length===1&&map.active[0]===BMW_MAP){
   if(!map.foreground.length)return fail('BMW map in background','Wait for normal map view');
   return fail('Unexpected renderer map',m.scene);
  }
  return fail('Map in use','0x100 '+(map.active.join(', ')||'not free'));
 }
 const assist=slot(lines,'0x111');
 if(assist&&(assist.error||assist.active.length||assist.hidden.length||assist.status===2))
  return fail('Check assist view',assist.error||'Assist view active');
 // Reject reported turn guidance and the seat-belt panel. A parked
 // (map 3) seat-belt scene can be present even when no warning is shown.
 for(const l of lines){
  if(!/^slot /i.test(l))continue;
  if(/\b0x0*1000314 class \d+ map [12]\b/i.test(l))return fail('BMW warning active','Preview blocked');
  if(/\b0x0*100(?:0301|031[0-3]|020[01]|021[01]) class \d+ map [12]\b/i.test(l))
   return fail('Guidance active','Wait until guidance ends');
 }
 if(lines.some(l=>/^scene |^loss guard:/.test(l)))return fail('Renderer occupied','Scene or loss guard active');
 const layers=lines.filter(l=>/^layer .* on (map|panel),/.test(l));
 if(live?(layers.length!==1||!/^layer \d+ image of gengar_check on map, ambient z 0, guide_hold 0: shown$/.test(layers[0])):layers.length!==0)
  return fail('Another layer or alert',owner(lines,'map')||'Check active display apps');
 if(stock)return {reason:'',stock:true,detail:'BMW map | 0x1000300'};
 return {reason:'',stock:false,detail:p?'Panel idle | Map '+(live?'shown':'free'):'Map only | '+(live?'shown':'free')};
}
module.exports={analyze,targetList,short};
