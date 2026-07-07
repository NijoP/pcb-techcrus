const root = window._EXTAPI_ROOT_;
if(!root) return {api:false};
const out = {api:true, controllers:{}};
// enumerate sch_* controllers and their method names (incl prototype chain)
function methodsOf(obj){
  const s=new Set();
  let o=obj;
  while(o && o!==Object.prototype){ Object.getOwnPropertyNames(o).forEach(n=>{ if(typeof obj[n]==='function') s.add(n); }); o=Object.getPrototypeOf(o); }
  return [...s].sort();
}
for(const k of Object.keys(root)){
  if(!/^sch_/i.test(k)) continue;
  try{ out.controllers[k]=methodsOf(root[k]); }catch(e){ out.controllers[k]='ERR '+e; }
}
// component + wire counts to confirm schematic is loaded
try{
  const comps = await root.sch_PrimitiveComponent.getAll();
  out.componentCount = comps.length;
  out.sampleComp = comps.slice(0,1).map(c=>({id:c.primitiveId||c.id, des:c.designator, name:c.component&&c.component.name, keys:Object.keys(c).slice(0,30)}));
  // find U12 (ToF) and U8 (IMU)
  const byDes = {};
  comps.forEach(c=>{ if(c.designator) byDes[c.designator]=c; });
  out.U12 = byDes.U12 ? {id:byDes.U12.primitiveId||byDes.U12.id, name:byDes.U12.component&&byDes.U12.component.name, keys:Object.keys(byDes.U12)} : null;
  out.U8  = byDes.U8  ? {id:byDes.U8.primitiveId||byDes.U8.id,  name:byDes.U8.component&&byDes.U8.component.name} : null;
  out.hasR9 = !!byDes.R9; out.hasR10 = !!byDes.R10;
}catch(e){ out.compErr = String(e); }
try{ const w = await root.sch_PrimitiveWire.getAll(); out.wireCount = w.length; }catch(e){ out.wireErr=String(e); }
return out;
