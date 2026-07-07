const root = window._EXTAPI_ROOT_;
await root.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const out={};
try{ out.saveRet = await root.sch_Document.save(); }catch(e){ out.saveErr = String(e).slice(0,200); }
// confirm post-save counts
out.comps = (await root.sch_PrimitiveComponent.getAll()).length;
out.wires = (await root.sch_PrimitiveWire.getAll()).length;
return out;
