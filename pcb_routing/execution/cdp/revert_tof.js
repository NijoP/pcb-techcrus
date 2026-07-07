// AUTO-GENERATED revert of the ToF removal. Recreates U12/R9/R10 + net-stub wiring + expander stubs.
const eda = window._EXTAPI_ROOT_;
await eda.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const DATA = {"targets": [{"des": "U12", "lcsc": "C1864163", "x": 585, "y": 2570, "rot": 0, "pinmap": {"12": "GNDA", "11": "+3V3", "10": "I2C_SCL", "9": "I2C_SDA", "7": "TOF_INT", "6": "GNDA", "5": "TOF_XSHUT", "4": "GNDA", "3": "GNDA", "2": "GNDA", "1": "+3V3"}}, {"des": "R9", "lcsc": "C25804", "x": 540, "y": 2790, "rot": 0, "pinmap": {"2": "+3V3", "1": "TOF_XSHUT"}}, {"des": "R10", "lcsc": "C25804", "x": 800, "y": 2790, "rot": 0, "pinmap": {"2": "+3V3", "1": "TOF_INT"}}], "expStubs": [{"line": [2070, 775, 1970, 775], "net": "TOF_INT"}, {"line": [2070, 765, 1970, 765], "net": "TOF_XSHUT"}]};
const OUT = 90, log = [];
function sign(v){ return v>0?1:(v<0?-1:0); }
function pinDir(pin, mx, my){ const r=((Number(pin.rotation)||0)%360+360)%360;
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
