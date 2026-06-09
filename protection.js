/* ============================================================================
 * Techcrus "Light Dome" — PROTECTION section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md  §4 (Cell Protection — DW01A + FS8205A)
 * Same engine as usb.js / charger.js (rotation-based net stubs, value+type
 * passive picker w/ array rejection, search retry).
 *
 * Parts:  U5 DW01A  +  Q7 FS8205A  +  R6 100Ω, C5 100nF
 * Topology (low-side protection):
 *   DW01A:  VDD<-DW_VDD(=BAT+ via R6)  VSS=B-  OD=Q7_ODG  OC=Q7_OCG  CS=GND
 *   FS8205A (dual N-FET in the cell- path):
 *           G1=Q7_ODG  G2=Q7_OCG  S1=B-(cell-)  S2=GND(pack-)  D1/D2=Q7_DRAIN(common)
 *   R6 BAT+-DW_VDD · C5 DW_VDD-B-
 * Cell wires BAT+ (cell+) and B- (cell-) via off-board solder tabs.
 *
 * RUN: open the PROTECTION page > F12 > Settings>Extensions>Standalone Script >
 *      paste > Run Script.  THEN: Design (D) > Annotate.
 * ========================================================================== */
(async function () {
  var BASE_X = 400, BASE_Y = 300, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[PRT] "+m); }catch(e){} }
  function sleep(ms){ return new Promise(function(r){ try{ setTimeout(r,ms); }catch(e){ r(); } }); }
  async function searchRetry(query){
    for(var k=0;k<4;k++){
      try{ return await eda.lib_Device.search(query); }
      catch(e){ L("  search try "+(k+1)+"/4 '"+query+"': "+(e&&e.message||e)); await sleep(800); }
    }
    L("  search GAVE UP '"+query+"'"); return null;
  }
  function hay(it){ return ((it.name||"")+" "+(it.symbolName||"")+" "+(it.manufacturer||"")+" "+(it.manufacturerId||"")+" "+(it.description||"")).toLowerCase(); }
  async function pick(query, token){
    var r = await searchRetry(query); if(r===null) return null;
    var arr = Array.isArray(r) ? r : (r && (r.deviceList||r.list||r.items||r.result||r.data));
    if(!arr || !arr.length){ L("  NO RESULTS '"+query+"'"); return null; }
    L("  cand['"+query+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
    var tks = token.toLowerCase().split("|");
    for(var i=0;i<arr.length;i++){ var h=hay(arr[i]); for(var t=0;t<tks.length;t++){ if(tks[t] && h.indexOf(tks[t])>=0) return arr[i]; } }
    return null;
  }
  function norm(s){ return (s||"").toString().toUpperCase().replace(/^[\/~\\]+/,"").replace(/#+$/,""); }
  function netForPin(map, pin){
    var bn = norm(pin.pinName), num = (pin.pinNumber||"").toString().toUpperCase();
    if (map[bn] !== undefined) return map[bn];
    if (map["#"+num] !== undefined) return map["#"+num];
    return undefined;
  }
  function sign(v){ return v>0?1:(v<0?-1:0); }
  function pinDir(pin, mx, my){
    var r = ((Number(pin.rotation)||0)%360+360)%360;
    if(r===0 || r===180) return [sign(pin.x-mx)||1, 0];
    return [0, sign(pin.y-my)||1];
  }
  var DESIG_KEY=null;
  async function discoverProps(){
    try{ var names = await eda.sch_PrimitiveComponent.getAllPropertyNames();
      if(Array.isArray(names)) DESIG_KEY = names.filter(function(k){return /designat|refdes|prefix/i.test(k);})[0]||null;
    }catch(e){}
  }
  async function setDesignator(comp, ref){
    var pid = comp && comp.primitiveId; if(pid==null || !eda.sch_PrimitiveComponent.modify) return;
    var tries=[]; if(DESIG_KEY){ var o={}; o[DESIG_KEY]=ref; tries.push(o); }
    tries.push({designator:ref},{Designator:ref});
    for(var i=0;i<tries.length;i++){ try{ await eda.sch_PrimitiveComponent.modify(pid, tries[i]); }catch(e){} }
  }
  async function wirePins(ref, comp, map){
    var pid = comp && comp.primitiveId; if(pid==null) return;
    var pins=[]; try{ pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid)||[]; }catch(e){ return; }
    if(!pins.length) return;
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } mx/=pins.length; my/=pins.length;
    for(var i=0;i<pins.length;i++){
      var pin=pins[i], net=netForPin(map,pin);
      if(net===undefined){ L("  UNMATCHED "+ref+" #"+pin.pinNumber+" '"+pin.pinName+"'"); continue; }
      if(net===null) continue;
      var d=pinDir(pin,mx,my);
      try{ await eda.sch_PrimitiveWire.create([pin.x, pin.y, pin.x+d[0]*OUT, pin.y+d[1]*OUT], net); }
      catch(e){ L("  wire FAIL "+ref+" '"+net+"' @("+pin.x+","+pin.y+"): "+(e&&e.message||e)); }
    }
  }
  async function place(p){
    var dev = await pick(p[1], p[2]);
    if(!dev){ L("SKIP "+p[0]+" — not found (token '"+p[2]+"') → add by hand"); return false; }
    L("SELECTED "+p[0]+" = "+dev.name+" @("+p[4]+","+p[5]+")");
    var comp; try{ comp = await eda.sch_PrimitiveComponent.create(dev,p[4],p[5],undefined,0); }
    catch(e){ L("create FAIL "+p[0]+": "+(e&&e.message||e)); return false; }
    await setDesignator(comp, p[0]);
    await wirePins(p[0], comp, p[3]); return true;
  }
  function valStr(kind,v){
    if(kind==="R") return v.replace(/R$/,"Ω").replace(/k$/,"kΩ").replace(/M$/,"MΩ");
    return v.replace(/n$/,"nF").replace(/u$/,"uF").replace(/p$/,"pF");
  }
  function isWrongType(name,kind){
    var s=(name||"").toLowerCase();
    if(kind==="R") return /(x7r|x5r|np0|c0g|\bcap\b|capacitor)/.test(s) && !/(res|ohm|waf|rc0603|crcw|erj)/.test(s);
    return /(resistor|\bres\b|0603waf|crcw|erj)/.test(s) && !/(cap|x7r|x5r|np0|c0g|cl10|cl05|grm|gcm)/.test(s);
  }
  function isArray(name){ var s=(name||"").toLowerCase(); return /^4d\d|cay16|cay10|exb-|exb_|isolated|array|network|网络|\brn\b/.test(s); }
  async function pickPassive(kind,val){
    var q = valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor");
    var r = await searchRetry(q); if(r===null) return null;
    var arr = Array.isArray(r)?r:(r&&(r.deviceList||r.list||r.items||r.result||r.data));
    if(!arr||!arr.length) return null;
    L("  pass['"+q+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
    var clean = arr.filter(function(it){ var n=it.name||it.symbolName; return !isArray(n) && !isWrongType(n,kind); });
    if(clean.length){ L("    -> "+clean[0].name); return clean[0]; }
    var nonArr = arr.filter(function(it){ return !isArray(it.name||it.symbolName); });
    return nonArr[0] || arr[0];
  }
  async function placePassive(pa, x, y){
    var dev = await pickPassive(pa[1], pa[2]);
    if(!dev){ L("passive "+pa[0]+" ("+pa[2]+") not found"); return false; }
    var comp; try{ comp = await eda.sch_PrimitiveComponent.create(dev,x,y); }catch(e){ L("passive "+pa[0]+" create FAIL"); return false; }
    await setDesignator(comp, pa[0]);
    L("  "+pa[0]+" = "+dev.name);
    var pins=[]; try{ pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.primitiveId)||[]; }catch(e){ return true; }
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } if(pins.length){ mx/=pins.length; my/=pins.length; }
    for(var i=0;i<pins.length;i++){
      var pin=pins[i], net=(String(pin.pinNumber)==="1")?pa[3]:pa[4];
      var d=pinDir(pin,mx,my);
      try{ await eda.sch_PrimitiveWire.create([pin.x,pin.y,pin.x+d[0]*OUT,pin.y+d[1]*OUT], net); }catch(e){}
    }
    return true;
  }

  // ---- PROTECTION block (build_sheet §4) ----------------------------------
  // [ref, query, token, pinMap, x, y]
  var PARTS = [
    ["U5","DW01A","dw01",
      // this symbol names the control/sense pins DOUT/COUT/VM (= OD/OC/CS).
      {VDD:"DW_VDD",VSS:"B-",GND:"B-",
       DOUT:"Q7_ODG",COUT:"Q7_OCG",VM:"GND",NC:null,
       OD:"Q7_ODG",OC:"Q7_OCG",CS:"GND",CSI:"GND",TD:null}, BASE_X, BASE_Y],
    ["Q7","FS8205A","8205|fs8205",
      {G1:"Q7_ODG",G2:"Q7_OCG",S1:"B-",S2:"GND",D1:"Q7_DRAIN",D2:"Q7_DRAIN",D:"Q7_DRAIN",
       "#1":"Q7_ODG","#2":"B-","#3":"Q7_OCG","#4":"Q7_DRAIN","#5":"Q7_DRAIN","#6":"GND"}, BASE_X+700, BASE_Y]
  ];
  var PASSIVES = [
    ["R6","R","100R","BAT+","DW_VDD"],
    ["C5","C","100n","DW_VDD","B-"]
  ];

  L("=== PROTECTION section — build_sheet §4 ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){ if(await place(PARTS[n])) placed++; else skipped++; await sleep(150); }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%4)*260, py=BASE_Y+650;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== PROTECTION: "+placed+" parts placed, "+skipped+" skipped, "+pp+" passives placed ===");
  if(skipped) L("Skipped: not matched online — re-run, or add by hand.");
  L("VERIFY (safety-critical): confirm FS8205A pin mapping G1/G2/S1/S2 against the symbol;");
  L("  and DW01A VSS=B- / CS=GND. Then run Design (D) > Annotate.");
  try{ eda.sys_ToastMessage.showMessage("PROTECTION: "+placed+" parts + "+pp+" passives. VERIFY FS8205A pins + Annotate.",5); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
