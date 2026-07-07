#!/usr/bin/env python3
"""Generate revert_tof.js from the pre-removal snapshot — recreate U12/R9/R10 + rewire by net-stub,
   and recreate the 2 expander-side TOF stubs. Uses the proven tof.js API pattern."""
import json

dump = json.load(open("verification/snapshots/live_dump_2026-07-07.json")); dv = dump.get("v", dump)
net  = json.load(open("verification/snapshots/live_netlist_2026-07-07.json"))
comps = {c["des"]: c for c in dv["components"] if c.get("des")}

def part(des, lcsc):
    c = comps[des]
    return {"des": des, "lcsc": lcsc, "x": c["x"], "y": c["y"], "rot": c.get("rot") or 0,
            "pinmap": net["components"][des]}   # {pinNum: netName}

targets = [part("U12", "C1864163"), part("R9", "C25804"), part("R10", "C25804")]

# expander-side TOF stubs (wires on TOF_* nets NOT touching U12/R9/R10 pins) — recreate verbatim
pinxy = set()
for des in ("U12", "R9", "R10"):
    for p in comps[des]["pins"]:
        pinxy.add((round(p["x"]), round(p["y"])))
exp_stubs = []
for w in dv["wires"]:
    if w.get("net") in ("TOF_XSHUT", "TOF_INT"):
        ln = w.get("line") or []
        touches = any((round(ln[i]), round(ln[i+1])) in pinxy for i in range(0, len(ln)-1, 2))
        if not touches:
            exp_stubs.append({"line": ln, "net": w["net"]})

data = {"targets": targets, "expStubs": exp_stubs}
js = """// AUTO-GENERATED revert of the ToF removal. Recreates U12/R9/R10 + net-stub wiring + expander stubs.
const eda = window._EXTAPI_ROOT_;
await eda.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const DATA = %s;
const OUT = 90, log = [];
function sign(v){ return v>0?1:(v<0?-1:0); }
function pinDir(pin, mx, my){ const r=((Number(pin.rotation)||0)%%360+360)%%360;
  return (r===0||r===180) ? [sign(pin.x-mx)||1,0] : [0,sign(pin.y-my)||1]; }
async function setDes(comp, ref){
  const pid = comp && comp.primitiveId; if(pid==null) return;
  for(const o of [{designator:ref},{Designator:ref}]){ try{ await eda.sch_PrimitiveComponent.modify(pid,o); }catch(e){} }
}
const created = [];
for(const t of DATA.targets){
  let dev=null;
  try{ const d=await eda.lib_Device.getByLcscIds([t.lcsc]); dev=Array.isArray(d)?d[0]:d; }catch(e){ log.push("getByLcsc FAIL "+t.des+" "+e); }
  if(!dev){ log.push("NO DEVICE "+t.des+" "+t.lcsc); continue; }
  let comp=null;
  try{ comp = await eda.sch_PrimitiveComponent.create(dev, t.x, t.y, undefined, t.rot); }
  catch(e){ log.push("create FAIL "+t.des+": "+e); continue; }
  await setDes(comp, t.des);
  // wire pins by net-stub using saved pinmap
  let pins=[]; try{ pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.primitiveId)||[]; }catch(e){}
  let mx=0,my=0; pins.forEach(p=>{mx+=p.x;my+=p.y;}); if(pins.length){mx/=pins.length;my/=pins.length;}
  let wired=0;
  for(const p of pins){
    const nn = t.pinmap[String(p.pinNumber)];
    if(nn===undefined || nn===null) continue;           // DNC/floating stays floating
    const d=pinDir(p,mx,my);
    try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], nn); wired++; }catch(e){ log.push("wire FAIL "+t.des+" p"+p.pinNumber); }
  }
  created.push({des:t.des, id:comp.primitiveId, pins:pins.length, wired});
}
// recreate expander-side TOF stubs verbatim (connect U7.9/U7.10 back onto the nets)
let expOk=0;
for(const s of DATA.expStubs){ try{ await eda.sch_PrimitiveWire.create(s.line, s.net); expOk++; }catch(e){ log.push("expStub FAIL "+s.net); } }
return {created, expStubsRecreated:expOk, expStubsPlanned:DATA.expStubs.length,
        compTotal:(await eda.sch_PrimitiveComponent.getAll()).length,
        wireTotal:(await eda.sch_PrimitiveWire.getAll()).length, log};
""" % json.dumps(data)
open("pcb_routing/execution/cdp/revert_tof.js", "w").write(js)
print("wrote revert_tof.js")
print("targets:", [(t["des"], t["lcsc"], t["x"], t["y"], t["rot"], len(t["pinmap"])) for t in targets])
print("exp stubs:", exp_stubs)
