/* ============================================================================
 * Techcrus "Light Dome" — FUEL GAUGE section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md §6 / net_connection.md §7  (MAX17048 U6)
 * Same engine as usb.js / charger.js / protection.js / ldo.js
 * (rotation net stubs, value+type passive picker w/ array rejection, search retry).
 *
 * Parts:  U6 MAX17048G+T10 (TDFN-8)  +  C11 1uF, C12 100nF, R15 10k
 * Nets (build_sheet §6):
 *   U6  VDD/CELL=BAT+  GND=GND  SDA=I2C_SDA  SCL=I2C_SCL  ALRT=FG_ALRT  QSTRT=GND
 *       (CRITICAL: VDD senses the CELL directly = BAT+, NOT +3V3.  EP/pad -> GND)
 *   C11 BAT+-GND · C12 BAT+-GND · R15 FG_ALRT-+3V3 (open-drain alert pull-up)
 *
 * RUN: open the FUEL-GAUGE page (a NEW PAGE of the SAME schematic as the other
 *      sections — see CLAUDE.md) > F12 > Settings>Extensions>Standalone Script >
 *      paste > Run Script.  THEN: Design (D) > Annotate (project-wide).
 * ========================================================================== */
(async function () {
  var BASE_X = 400, BASE_Y = 300, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[FG] "+m); }catch(e){} }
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
  // value verification via EIA code in the part name (search is non-deterministic)
  function capPF(v){ var m=/^([\d.]+)\s*([pnu]?)/i.exec(v); if(!m) return null; var n=parseFloat(m[1]),u=m[2].toLowerCase(); return n*(u==="u"?1e6:u==="n"?1e3:1); }
  function ohms(v){ var m=/^([\d.]+)\s*([kmr]?)/i.exec(v); if(!m) return null; var n=parseFloat(m[1]),u=m[2].toLowerCase(); return n*(u==="k"?1e3:u==="m"?1e6:1); }
  function eia(x,minv,step){ if(!(x>=minv)) return null; var s=x,e=0; while(s>=step){ s/=10; e++; } return String(Math.round(s))+String(e); }
  function valueCode(kind,val){ return kind==="C" ? eia(capPF(val),1,100) : eia(ohms(val),100,1000); } // C:1uF=105,100nF=104; R:10k=1002
  async function pickPassive(kind,val){
    var code = valueCode(kind,val);
    var queries=[ valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor") ];
    if(kind==="C") queries.push(valStr(kind,val)+" 0603 X7R capacitor");
    var seen=[];
    for(var qi=0; qi<queries.length; qi++){
      var r=await searchRetry(queries[qi]); if(r===null) continue;
      var arr=Array.isArray(r)?r:(r&&(r.deviceList||r.list||r.items||r.result||r.data)); if(!arr||!arr.length) continue;
      L("  pass['"+queries[qi]+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
      var clean=arr.filter(function(it){ var n=it.name||it.symbolName; return !isArray(n)&&!isWrongType(n,kind); });
      seen=seen.concat(clean);
      if(code){ for(var i=0;i<clean.length;i++){ if((clean[i].name||"").indexOf(code)>=0){ L("    -> "+clean[i].name+" (value "+val+", code "+code+")"); return clean[i]; } } }
    }
    if(seen.length){ if(code) L("    ⚠ VALUE MISMATCH: wanted "+val+" (code "+code+") — none matched; picked "+seen[0].name+" — VERIFY/replace"); else L("    -> "+seen[0].name); return seen[0]; }
    return null;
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

  // ---- FUEL GAUGE block (build_sheet §6) ----------------------------------
  // [ref, query, token, pinMap, x, y]
  //   pinMap covers MAX17048 symbol pin-name variants. Unmapped pins log UNMATCHED
  //   (read the [FG] log, then add the symbol's real name here and re-run).
  //   Per MAX17048 datasheet (8-TDFN), verified pin-by-pin:
  //     VDD  -> BAT+  (single-cell supply, 2.5-4.5V ; bypass 0.1uF -> C12)
  //     CELL -> BAT+  (MAX17048: NOT internally connected; tie to BAT+ is benign
  //                    & keeps MAX17049 drop-in compatibility)
  //     CTG  -> GND   (datasheet: "Connect to Ground" — NOT a no-connect!)
  //     QSTRT-> GND   ("Connect to GND if not used")
  //     EP   -> GND   (datasheet: "Connect to GND")
  var PARTS = [
    ["U6","MAX17048","max17048",
      {VDD:"BAT+", CELL:"BAT+", VCELL:"BAT+", VBAT:"BAT+", "BAT+":"BAT+",
       GND:"GND", VSS:"GND",
       SDA:"I2C_SDA", SCL:"I2C_SCL",
       ALRT:"FG_ALRT", ALERT:"FG_ALRT", "ALRT_N":"FG_ALRT",
       QSTRT:"GND", QSTART:"GND", QST:"GND",
       CTG:"GND",                                   // mandated ground (was the FAIL)
       EP:"GND", EPAD:"GND", EP1:"GND", PAD:"GND", THERMALPAD:"GND",
       NC:null, EN:null},
      BASE_X, BASE_Y]
  ];
  var PASSIVES = [
    ["C11","C","1u","BAT+","GND"],
    ["C12","C","100n","BAT+","GND"],
    ["R15","R","10k","FG_ALRT","+3V3"]
  ];

  L("=== FUEL GAUGE section — build_sheet §6 (MAX17048 U6) ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var P=PARTS[n], dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no match for '"+P[2]+"' (go ONLINE: MAX17048 is not in the offline lib)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+P[4]+","+P[5]+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,P[4],P[5],undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wirePins(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%6)*260, py=BASE_Y+650;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== FUEL GAUGE: "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  if(skipped) L("Skipped: MAX17048 not matched — make sure EasyEDA is ONLINE, then re-run.");
  L("Check the log for UNMATCHED U6 pins -> add the real symbol pin name to the pinMap & re-run.");
  L("Then run  Design (D) > Annotate (project-wide).  Verify vs build_sheet §6.");
  try{ eda.sys_ToastMessage.showMessage("FUEL GAUGE: "+placed+" parts + "+pp+" passives — see [FG] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
