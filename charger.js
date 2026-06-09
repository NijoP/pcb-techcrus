/* ============================================================================
 * Techcrus "Light Dome" — CHARGER section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md  §2 (Charger — TP4056)
 * Same proven engine as usb.js (rotation-based net stubs, value+type passive
 * picker, search retry). Builds ONLY the charger block on the active page.
 *
 * Parts:  U4 TP4056  +  R3 2k, R4 10k, R5 1k, C3 10uF, C4 1uF
 * Nets (build_sheet §2):
 *   U4 VCC=VBUS  CE=VBUS  BAT=BAT+  PROG=CHG_PROG  TEMP=CHG_TEMP
 *      CHRG=CHG_STAT  STDBY=n/c  EP=GND  GND=GND
 *   R3 CHG_PROG-GND · R4 CHG_TEMP-GND · R5 CHG_STAT-+3V3 · C3 BAT+-GND · C4 VBUS-GND
 *
 * RUN: open the CHARGER schematic page > F12 (Console) >
 *      Settings > Extensions > Standalone Script > paste > Run Script.
 * THEN: Design (D) > Annotate  (assigns U4/R3/R4/R5/C3/C4 — the script API can't).
 * ========================================================================== */
(async function () {
  var BASE_X = 400, BASE_Y = 300, OUT = 90, LOG = [];   // OUT = net-label stub length
  function L(m){ LOG.push(""+m); try{ console.log("[CHG] "+m); }catch(e){} }
  function sleep(ms){ return new Promise(function(r){ try{ setTimeout(r,ms); }catch(e){ r(); } }); }
  async function searchRetry(query){
    for(var k=0;k<4;k++){
      try{ return await eda.lib_Device.search(query); }
      catch(e){ L("  search try "+(k+1)+"/4 '"+query+"': "+(e&&e.message||e)); await sleep(800); }
    }
    L("  search GAVE UP '"+query+"' (online search erroring — wait & re-run)");
    return null;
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
    try{
      var names = await eda.sch_PrimitiveComponent.getAllPropertyNames();
      if(Array.isArray(names)) DESIG_KEY = names.filter(function(k){return /designat|refdes|prefix/i.test(k);})[0] || null;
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
  function valStr(kind,v){
    if(kind==="R") return v.replace(/R$/,"Ω").replace(/k$/,"kΩ").replace(/M$/,"MΩ");
    return v.replace(/n$/,"nF").replace(/u$/,"uF").replace(/p$/,"pF");
  }
  function isWrongType(name,kind){
    var s=(name||"").toLowerCase();
    if(kind==="R") return /(x7r|x5r|np0|c0g|\bcap\b|capacitor)/.test(s) && !/(res|ohm|waf|rc0603|crcw|erj)/.test(s);
    return /(resistor|\bres\b|0603waf|crcw|erj)/.test(s) && !/(cap|x7r|x5r|np0|c0g|cl10|cl05|grm|gcm)/.test(s);
  }
  // reject multi-element ARRAYS/networks (4D03..., CAY16, EXB, "array"/"network")
  function isArray(name){ var s=(name||"").toLowerCase(); return /^4d\d|cay16|cay10|exb-|exb_|isolated|array|network|网络|\brn\b/.test(s); }
  async function pickPassive(kind,val){
    var q = valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor");
    var r = await searchRetry(q); if(r===null) return null;
    var arr = Array.isArray(r)?r:(r&&(r.deviceList||r.list||r.items||r.result||r.data));
    if(!arr||!arr.length) return null;
    L("  pass['"+q+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
    // prefer a clean SINGLE part: not an array, not the wrong type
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

  // ---- CHARGER block (build_sheet §2) -------------------------------------
  var U4 = ["U4","TP4056","tp4056",{VCC:"VBUS",CE:"VBUS",BAT:"BAT+",PROG:"CHG_PROG",TEMP:"CHG_TEMP",CHRG:"CHG_STAT",STDBY:null,EP:"GND",GND:"GND"}];
  var PASSIVES = [
    ["R3","R","2k","CHG_PROG","GND"],
    ["R4","R","10k","CHG_TEMP","GND"],
    ["R5","R","1k","CHG_STAT","+3V3"],
    ["C3","C","10u","BAT+","GND"],
    ["C4","C","1u","VBUS","GND"]
  ];

  L("=== CHARGER section — build_sheet §2 ===");
  await discoverProps();

  // place U4
  var dev = await pick(U4[1], U4[2]);
  if(!dev){ L("SKIP U4 TP4056 — not found (online search?) — add by hand"); }
  else {
    L("SELECTED U4 = "+dev.name+" @("+BASE_X+","+BASE_Y+")");
    var comp; try{ comp = await eda.sch_PrimitiveComponent.create(dev,BASE_X,BASE_Y,undefined,0); }
    catch(e){ comp=null; L("create FAIL U4: "+(e&&e.message||e)); }
    if(comp){ await setDesignator(comp,"U4"); await wirePins("U4",comp,U4[3]); }
  }
  await sleep(150);

  // passives in a row below U4
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){
    var px = BASE_X + (m%5)*260, py = BASE_Y + 650;
    if(await placePassive(PASSIVES[m], px, py)) pp++;
    await sleep(150);
  }

  L("=== CHARGER: U4 + "+pp+"/"+PASSIVES.length+" passives placed ===");
  L("Next: run  Design (D) > Annotate  to assign U4/R3/R4/R5/C3/C4 designators.");
  try{ eda.sys_ToastMessage.showMessage("CHARGER built: U4 + "+pp+" passives. Run Design>Annotate.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
