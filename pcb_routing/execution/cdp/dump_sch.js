const root = window._EXTAPI_ROOT_;
// ensure schematic page active
try{ await root.dmt_EditorControl.openDocument("36adcf10f5ac565a"); }catch(e){}
const comps = await root.sch_PrimitiveComponent.getAll();
const out = {components:[], wires:[]};
for(const c of comps){
  const id = c.primitiveId || c.id;
  let pins=[];
  try{
    const ps = await root.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
    pins = (ps||[]).map(p=>({num:p.pinNumber, name:p.pinName, x:p.x, y:p.y, dot:(p.dot||p.dotPoint||null)}));
  }catch(e){ pins=[{err:String(e).slice(0,60)}]; }
  out.components.push({
    id, des:c.designator,
    name: c.component && (c.component.name || c.component.title),
    mfr: c.manufacturerId || (c.component&&c.component.manufacturerId),
    lcsc: c.supplierId || (c.component&&c.component.supplierId),
    x:c.x, y:c.y, rot:c.rotation,
    pins
  });
}
const wires = await root.sch_PrimitiveWire.getAll();
for(const w of wires){
  out.wires.push({ id:w.primitiveId||w.id, net:w.net, line:w.line||w.points||w.pointArr });
}
out.counts={components:out.components.length, wires:out.wires.length};
return out;
