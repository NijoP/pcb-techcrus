/* ============================================================================
 * Techcrus "Light Dome" — OPTICAL-FLOW section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md §11 / net_connection.md §12 (PMW3901)
 * Same engine as usb/charger/ldo/fuelgauge/expander/mcu/imu.
 *
 * Part:  U8 PMW3901MB-TXQT (bare COB, 4-wire SPI, bottom-centre, facing down)
 *        [alt: PAA5100JE near-field, pin-compatible — C-5, choose by hover height]
 *        U10 ME6211C18M5G-N  — DEDICATED 1.8V LDO for the sensor VDD (NEW)
 *
 * ⚠ CRITICAL (datasheet-verified): PMW3901 VDD abs-max = 2.1V (1.8-2.0V nom).
 *   VDD MUST NOT see +3V3. VDDIO is 1.8-3.6V (3V3 OK). VREG is the internal
 *   regulator output = BYPASS ONLY (4.7uF+100nF to GND), NOT a supply for VDD.
 *   => single-3V3 board needs a 1.8V LDO (U10) to make +1V8 for VDD.
 *
 * Nets (rebuilt per PMW3901MB ref schematic Fig.8):
 *   U8: VDDIO=+3V3  VDD=+1V8  VREG=OF_VREG(bypass)  GND=GNDA  LED_N=NC
 *       NRESET=+3V3(tied high)  NCS=OF_CS  MOSI=SPI_MOSI  MISO=SPI_MISO
 *       SCLK=SPI_SCLK  MOTION=OF_INT(->U9-P6)  centre-pad(29)=GNDA
 *   U10: VIN=+3V3 EN=+3V3 VOUT=+1V8 GND=GNDA
 *   Caps: C34 1u(VIN) · C19 1u +C18 100n(+1V8/VDD) · C35 100n(VDDIO)
 *         C31 4.7u +C33 100n(OF_VREG) · R21 10k OF_CS pull-up
 *
 * Shares the SPI bus with U2 (IMU); CS is DISTINCT (OF_CS vs IMU_CS).
 *
 * RUN: open the OPTFLOW page (a NEW PAGE of the SAME schematic — see CLAUDE.md) >
 *      F12 > Settings>Extensions>Standalone Script > paste > Run Script.
 *      THEN: Design (D) > Annotate (project-wide).
 * ========================================================================== */
(async function () {
  var BASE_X = 400, BASE_Y = 300, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[OF] "+m); }catch(e){} }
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

  // ---- OPTICAL-FLOW block (build_sheet §11) -------------------------------
  // [ref, query, token, pinMap, x, y]
  var PARTS = [
    ["U8","PMW3901","pmw3901|3901",
      { VDDIO:"+3V3",                              // IO supply (1.8-3.6V) -> 3V3
        VDD:"+1V8", VDDA:"+1V8",                   // core supply 1.8V (NOT +3V3!)
        VREG:"OF_VREG", VREGOUT:"OF_VREG",         // internal reg output -> bypass only
        GND:"GNDA", VSS:"GNDA", GND_PAD:"GNDA",
        SCLK:"SPI_SCLK", SCK:"SPI_SCLK", SCL:"SPI_SCLK",
        MOSI:"SPI_MOSI", SDIO:"SPI_MOSI", SDI:"SPI_MOSI", MO:"SPI_MOSI",
        MISO:"SPI_MISO", SDO:"SPI_MISO", MI:"SPI_MISO",
        NCS:"OF_CS", CS:"OF_CS",
        MOTION:"OF_INT", MOT:"OF_INT", INT:"OF_INT",
        NRESET:"+3V3", RESET:"+3V3", RST:"+3V3",   // tied high/deasserted (no reset driver)
        LED_N:null, "LED_N":null, LED:null,        // ref schematic: NC
        NC:null, DNC:null, EP:"GNDA", EPAD:"GNDA", PAD:"GNDA" },
      BASE_X, BASE_Y],
    ["U10","ME6211C18M5G","me6211c18|c18m5g|c18",  // 1.8V LDO for the sensor VDD
      { VIN:"+3V3", IN:"+3V3", VSS:"GNDA", GND:"GNDA",
        EN:"+3V3", CE:"+3V3", VOUT:"+1V8", OUT:"+1V8", NC:null, BP:null, BYP:null },
      BASE_X+700, BASE_Y]
  ];
  var PASSIVES = [
    ["C34","C","1u","+3V3","GNDA"],       // U10 VIN  (was C23 — collided with motor C23)
    ["C19","C","1u","+1V8","GNDA"],       // U10 VOUT + PMW3901 VDD bulk
    ["C18","C","100n","+1V8","GNDA"],     // PMW3901 VDD close decap
    ["C35","C","100n","+3V3","GNDA"],     // PMW3901 VDDIO decap (was C24 — collided with motor C24)
    ["C31","C","4.7u","OF_VREG","GNDA"],  // PMW3901 VREG bypass (bulk)
    ["C33","C","100n","OF_VREG","GNDA"],  // PMW3901 VREG bypass (HF)
    ["R21","R","10k","OF_CS","+3V3"]      // NCS idle-high
  ];

  L("=== OPTICAL-FLOW section — build_sheet §11 (PMW3901 U8) ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var P=PARTS[n], dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no PMW3901 match (go ONLINE; consider PAA5100JE alt — C-5)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+P[4]+","+P[5]+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,P[4],P[5],undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wirePins(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%6)*260, py=BASE_Y+650;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== OPTICAL-FLOW: "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  if(skipped) L("Skipped: PMW3901 not matched — make sure EasyEDA is ONLINE, then re-run.");
  L("Check the log for UNMATCHED U8/U10 pins -> add the real symbol pin name & re-run.");
  L("⚠ VERIFY: U8.VDD->+1V8 (NOT +3V3!), VDDIO->+3V3, VREG->OF_VREG (bypass only),");
  L("  U10 SELECTED is the 1.8V ME6211C18 variant, LED_N=NC, NCS->OF_CS (≠IMU_CS), SDI=MOSI/SDO=MISO.");
  L("Then run  Design (D) > Annotate (project-wide).  Verify vs build_sheet §11.");
  try{ eda.sys_ToastMessage.showMessage("OPTICAL-FLOW: "+placed+" parts + "+pp+" passives — see [OF] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
