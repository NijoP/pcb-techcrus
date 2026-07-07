// Swap IMU: delete U8 (ICM-42688-P, SPI) + its pin stubs; add LSM6DS3TR-C (C967633, I2C 0x6A) at same spot.
// Datasheet pin-map (LGA-14): 1 SDO/SA0->GNDA(0x6A) · 2 SDx->GNDA · 3 SCx->GNDA · 4 INT1->IMU_INT ·
// 5 VDDIO->+3V3 · 6/7 GND->GNDA · 8 VDD->+3V3 · 9 INT2->NC · 10/11 NC->NC · 12 CS->+3V3(force I2C) ·
// 13 SCL/SPC->I2C_SCL · 14 SDA/SDI->I2C_SDA.  Existing +3V3/GNDA decoupling near U8 is reused.
const eda = window._EXTAPI_ROOT_;
await eda.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const OUT = 90, log = [];
const NUMMAP = {1:"GNDA",2:"GNDA",3:"GNDA",4:"IMU_INT",5:"+3V3",6:"GNDA",7:"GNDA",8:"+3V3",9:null,10:null,11:null,12:"+3V3",13:"I2C_SCL",14:"I2C_SDA"};
// name fallback (in case symbol numbering differs) — decisive tokens only
function netByName(nm){ const s=(nm||"").toUpperCase();
  if(/INT2/.test(s)) return null;
  if(/SDA|SDI/.test(s)) return "I2C_SDA";
  if(/SCL|SPC/.test(s)) return "I2C_SCL";
  if(/INT1|(^|[^2])INT($|[^2])/.test(s)) return "IMU_INT";
  if(/VDD/.test(s)) return "+3V3";
  if(/\bCS\b|NCS/.test(s)) return "+3V3";
  if(/\bNC\b/.test(s)) return null;
  if(/GND|VSS|SDO|SA0|SD[X]|SC[X]/.test(s)) return "GNDA";
  return undefined; }
function sign(v){ return v>0?1:(v<0?-1:0); }
function pinDir(pin,mx,my){ const r=((Number(pin.rotation)||0)%360+360)%360; return (r===0||r===180)?[sign(pin.x-mx)||1,0]:[0,sign(pin.y-my)||1]; }
let DESKEY=null; try{ const ns=await eda.sch_PrimitiveComponent.getAllPropertyNames(); if(Array.isArray(ns)) DESKEY=ns.filter(k=>/designat|refdes|prefix/i.test(k))[0]||null; }catch(e){}
async function setDes(comp,ref){ const pid=comp&&comp.primitiveId; if(pid==null) return; const t=[]; if(DESKEY){const o={};o[DESKEY]=ref;t.push(o);} t.push({designator:ref},{Designator:ref}); for(const o of t){ try{ await eda.sch_PrimitiveComponent.modify(pid,o); }catch(e){} } }

// 1) locate U8 + its pin coords
const comps = await eda.sch_PrimitiveComponent.getAll();
const u8 = comps.find(c=>c.designator==="U8");
if(!u8){ return {err:"U8 not found"}; }
const u8id = u8.primitiveId||u8.id, ux=u8.x, uy=u8.y, urot=u8.rotation||0;
const pinXY = new Set();
const oldpins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(u8id);
(oldpins||[]).forEach(p=>pinXY.add(Math.round(p.x)+","+Math.round(p.y)));

// 2) delete wires touching U8 pins (IMU SPI/CS/INT/power stubs) — NOT the SPI bus itself
const wires = await eda.sch_PrimitiveWire.getAll();
let delW=0;
for(const w of wires){ const ln=w.line||[]; let t=false; for(let i=0;i<ln.length-1;i+=2){ if(pinXY.has(Math.round(ln[i])+","+Math.round(ln[i+1]))){t=true;break;} } if(t){ try{ await eda.sch_PrimitiveWire.delete(w.primitiveId||w.id); delW++; }catch(e){ try{await eda.sch_PrimitiveWire.delete([w.primitiveId||w.id]);delW++;}catch(e2){} } } }
// 3) delete old U8
let u8del=false; try{ await eda.sch_PrimitiveComponent.delete(u8id); u8del=true; }catch(e){ try{await eda.sch_PrimitiveComponent.delete([u8id]);u8del=true;}catch(e2){log.push("U8 del FAIL");} }

// 4) create LSM6DS3TR-C
let dev=null; try{ const d=await eda.lib_Device.getByLcscIds(["C967633"]); dev=Array.isArray(d)?d[0]:d; }catch(e){ log.push("getByLcsc FAIL "+e); }
if(!dev){ return {err:"LSM6DS3TR-C (C967633) not in library", delW, u8del}; }
let comp=null; try{ comp=await eda.sch_PrimitiveComponent.create(dev,ux,uy,undefined,urot); }catch(e){ return {err:"create FAIL "+e, delW, u8del}; }
await setDes(comp,"U8");

// 5) wire new IMU pins (number-map primary, name fallback)
const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.primitiveId)||[];
let mx=0,my=0; pins.forEach(p=>{mx+=p.x;my+=p.y;}); if(pins.length){mx/=pins.length;my/=pins.length;}
const pinLog=[]; let wired=0;
for(const p of pins){
  let net = NUMMAP[Number(p.pinNumber)];
  if(net===undefined) net = netByName(p.pinName);
  pinLog.push({num:p.pinNumber, name:p.pinName, net:(net===null?"NC":net===undefined?"?UNMAPPED":net)});
  if(net===null||net===undefined) continue;
  const d=pinDir(p,mx,my);
  try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], net); wired++; }catch(e){ log.push("wire FAIL p"+p.pinNumber); }
}
return { deletedWires:delW, u8deleted:u8del, newId:comp.primitiveId, newName:dev.name, deskey:DESKEY,
         pinCount:pins.length, wired, pinLog, log,
         compTotal:(await eda.sch_PrimitiveComponent.getAll()).length,
         wireTotal:(await eda.sch_PrimitiveWire.getAll()).length };
