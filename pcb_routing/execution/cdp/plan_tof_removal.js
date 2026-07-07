// DRY RUN — plans the ToF removal, deletes nothing. Reports exactly what would be removed.
const root = window._EXTAPI_ROOT_;
await root.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const comps = await root.sch_PrimitiveComponent.getAll();
const wires = await root.sch_PrimitiveWire.getAll();

const TARGET_DES = ["U12","R9","R10"];               // ToF sensor + its 2 pull-ups
const TOF_NETS = new Set(["TOF_XSHUT","TOF_INT"]);   // nets that served ONLY the ToF

// collect target components + their pin coordinates
const targets = comps.filter(c => TARGET_DES.includes(c.designator));
const pinXY = new Set();
const targetInfo = [];
for (const c of targets){
  const id = c.primitiveId || c.id;
  const pins = await root.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  (pins||[]).forEach(p => pinXY.add(Math.round(p.x)+","+Math.round(p.y)));
  targetInfo.push({des:c.designator, id, name:c.component&&c.component.name, npins:(pins||[]).length});
}

// wires to delete: (a) any wire on a TOF-only net, (b) any wire with an endpoint at a target pin (stubs)
const delWires = [];
for (const w of wires){
  const id = w.primitiveId || w.id;
  const ln = w.line || [];
  let touch = false;
  for (let i=0;i<ln.length-1;i+=2){ if (pinXY.has(Math.round(ln[i])+","+Math.round(ln[i+1]))) { touch=true; break; } }
  if (TOF_NETS.has(w.net) || touch) delWires.push({id, net:w.net, line:ln});
}

// net labels (attributes) whose value is a TOF-only net
let delLabels = [];
try{
  const attrs = await root.sch_PrimitiveAttribute.getAll();
  delLabels = (attrs||[]).filter(a => TOF_NETS.has(a.value) || TOF_NETS.has(a.text))
                         .map(a => ({id:a.primitiveId||a.id, value:a.value||a.text, key:a.key||a.name}));
}catch(e){ delLabels = "attrErr:"+String(e).slice(0,60); }

// which nets lose members / become single-pin after removal (impact preview)
const impactNets = {};
for (const w of delWires){ if(w.net) impactNets[w.net]=(impactNets[w.net]||0)+1; }

return {
  targetComponents: targetInfo,
  targetPinCoords: [...pinXY],
  wiresToDelete: {count: delWires.length, byNet: impactNets,
                  sample: delWires.slice(0,6)},
  netLabelsToDelete: delLabels,
  note: "decoupling caps intentionally NOT deleted (would need geometric attribution; leaving them = harmless extra rail bypass on +3V3/GNDA)"
};
