// EXECUTE ToF removal (delete 3 comps + their stub/TOF-net wires). Does NOT save.
const root = window._EXTAPI_ROOT_;
await root.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const comps = await root.sch_PrimitiveComponent.getAll();
const wires = await root.sch_PrimitiveWire.getAll();

const TARGET_DES = ["U12","R9","R10"];
const TOF_NETS = new Set(["TOF_XSHUT","TOF_INT"]);
const targets = comps.filter(c => TARGET_DES.includes(c.designator));
const pinXY = new Set();
const compIds = [];
for (const c of targets){
  const id = c.primitiveId || c.id; compIds.push({des:c.designator, id});
  const pins = await root.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  (pins||[]).forEach(p => pinXY.add(Math.round(p.x)+","+Math.round(p.y)));
}
const wireIds = [];
for (const w of wires){
  const id = w.primitiveId || w.id; const ln = w.line || [];
  let touch=false; for(let i=0;i<ln.length-1;i+=2){ if(pinXY.has(Math.round(ln[i])+","+Math.round(ln[i+1]))){touch=true;break;} }
  if (TOF_NETS.has(w.net) || touch) wireIds.push(id);
}

const out = {plan:{wires:wireIds.length, comps:compIds.length},
             wireBefore:wires.length, compBefore:comps.length, del:{wires:[],comps:[]}};

// helper: try delete(id) then delete([id]); report which worked by checking count
async function delWire(id){
  const b=(await root.sch_PrimitiveWire.getAll()).length;
  try{ await root.sch_PrimitiveWire.delete(id); }catch(e){}
  let a=(await root.sch_PrimitiveWire.getAll()).length;
  if(a===b){ try{ await root.sch_PrimitiveWire.delete([id]); }catch(e){} a=(await root.sch_PrimitiveWire.getAll()).length; }
  return a<b;
}
async function delComp(id){
  const b=(await root.sch_PrimitiveComponent.getAll()).length;
  try{ await root.sch_PrimitiveComponent.delete(id); }catch(e){}
  let a=(await root.sch_PrimitiveComponent.getAll()).length;
  if(a===b){ try{ await root.sch_PrimitiveComponent.delete([id]); }catch(e){} a=(await root.sch_PrimitiveComponent.getAll()).length; }
  return a<b;
}

for (const id of wireIds){ out.del.wires.push({id, ok: await delWire(id)}); }
for (const c of compIds){ out.del.comps.push({des:c.des, id:c.id, ok: await delComp(c.id)}); }

out.wireAfter = (await root.sch_PrimitiveWire.getAll()).length;
out.compAfter = (await root.sch_PrimitiveComponent.getAll()).length;
out.okWires = out.del.wires.filter(x=>x.ok).length;
out.okComps = out.del.comps.filter(x=>x.ok).length;
return out;
