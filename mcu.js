/* ============================================================================
 * Techcrus "Light Dome" — MCU section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md §8 / net_connection.md §9 + §1 GPIO map
 * Same engine as usb.js / charger.js / ldo.js / fuelgauge.js / expander.js.
 *
 * Part:  U1 ESP32-C3-MINI-1U-N4(X)  (-1U = EXTERNAL antenna / integrated IPEX)
 * Passives: C13 10uF, C14 100nF (+3V3 decouple) · R19 10k + C15 100nF (EN reset RC)
 *           R20 10k (IO9/IMU_CS boot-strap pull-up, idle-high)
 *
 * Nets (build_sheet §8 / GPIO map §1):
 *   3V3=+3V3  GND(all)=GND  EN=EN
 *   IO0=PWM1 IO1=PWM2 IO20=PWM3 IO21=PWM4
 *   IO4=SPI_SCLK IO5=SPI_MISO IO6=SPI_MOSI IO7=OF_CS
 *   IO9=IMU_CS (==IO9 node; ONE net) IO3=IMU_INT
 *   IO2=I2C_SDA(strap) IO8=I2C_SCL(strap) IO10=WS_DIN
 *   IO18=USB_DM IO19=USB_DP   ANT/RF pad=ANT (only if the module symbol exposes it)
 *
 * ⚠ §9 NOTE: -1U has an onboard IPEX antenna connector — a SEPARATE J2 U.FL
 *   (build_sheet §9) is likely redundant. Resolve at the RF section.
 *
 * RUN: open the MCU page (a NEW PAGE of the SAME schematic — see CLAUDE.md) >
 *      F12 > Settings>Extensions>Standalone Script > paste > Run Script.
 *      THEN: Design (D) > Annotate (project-wide).
 * ========================================================================== */
(async function () {
  var BASE_X = 500, BASE_Y = 300, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[MCU] "+m); }catch(e){} }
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
  function valueCode(kind,val){ return kind==="C" ? eia(capPF(val),1,100) : eia(ohms(val),100,1000); } // C:10uF=106,100nF=104; R:10k=1002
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

  // ---- MCU block (build_sheet §8) -----------------------------------------
  // [ref, query, token, pinMap, x, y]
  //   Map keyed by module pin NAME. IO# primary; GPIO# aliases for the criticals.
  //   IO9 == IMU_CS (single node). ANT/RF only present on some symbols.
  var PARTS = [
    ["U1","ESP32-C3-MINI-1U-N4","mini-1u|c3-mini-1u",   // STRICT -1U (external-antenna variant)
      { "3V3":"+3V3", "VDD":"+3V3", "VDD3P3":"+3V3",
        "GND":"GND", "EP":"GND", "EPAD":"GND", "GND_PAD":"GND", "VSS":"GND",
        "EN":"EN", "CHIP_EN":"EN", "RST":"EN",
        "IO0":"PWM1",  "GPIO0":"PWM1",
        "IO1":"PWM2",  "GPIO1":"PWM2",
        "IO20":"PWM3", "GPIO20":"PWM3", "RXD0":"PWM3", "U0RXD":"PWM3",
        "IO21":"PWM4", "GPIO21":"PWM4", "TXD0":"PWM4", "U0TXD":"PWM4",
        "IO4":"SPI_SCLK", "GPIO4":"SPI_SCLK",
        "IO5":"SPI_MISO", "GPIO5":"SPI_MISO",
        "IO6":"SPI_MOSI", "GPIO6":"SPI_MOSI",
        "IO7":"OF_CS",    "GPIO7":"OF_CS",
        "IO9":"IMU_CS",   "GPIO9":"IMU_CS",     // == IO9 boot-strap node (R20 pull-up)
        "IO3":"IMU_INT",  "GPIO3":"IMU_INT",
        "IO2":"I2C_SDA",  "GPIO2":"I2C_SDA",    // strap (R17 -> high at boot)
        "IO8":"I2C_SCL",  "GPIO8":"I2C_SCL",    // strap (R18 -> high at boot)
        "IO10":"WS_DIN",  "GPIO10":"WS_DIN",
        "IO18":"USB_DM",  "GPIO18":"USB_DM", "USB_D-":"USB_DM", "DM":"USB_DM",
        "IO19":"USB_DP",  "GPIO19":"USB_DP", "USB_D+":"USB_DP", "DP":"USB_DP",
        "ANT":"ANT", "RF":"ANT", "RFOUT":"ANT", "RF_OUT":"ANT",
        "NC":null },
      BASE_X, BASE_Y]
  ];
  var PASSIVES = [
    ["C13","C","10u","+3V3","GND"],   // bulk decouple
    ["C14","C","100n","+3V3","GND"],  // HF decouple
    ["R19","R","10k","EN","+3V3"],    // EN pull-up
    ["C15","C","100n","EN","GND"],    // EN reset RC
    ["R20","R","10k","IMU_CS","+3V3"] // IO9 boot-strap (idle-high)
  ];

  L("=== MCU section — build_sheet §8 (ESP32-C3-MINI-1U-N4X U1) ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var P=PARTS[n], dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no -1U match (go ONLINE; confirm the EXTERNAL-antenna -1U variant)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+P[4]+","+P[5]+")  ⚠ CONFIRM -1U (external antenna)");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,P[4],P[5],undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wirePins(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%6)*260, py=BASE_Y+750;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== MCU: "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  if(skipped) L("Skipped: ESP32-C3-MINI-1U not matched — make sure EasyEDA is ONLINE, then re-run.");
  L("Check the log for UNMATCHED U1 pins -> add the real symbol pin name to the pinMap & re-run.");
  L("⚠ Confirm SELECTED is the -1U variant; note the §9 onboard-IPEX vs J2 U.FL question.");
  L("Then run  Design (D) > Annotate (project-wide).  Verify vs build_sheet §8.");
  try{ eda.sys_ToastMessage.showMessage("MCU: "+placed+" parts + "+pp+" passives — see [MCU] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
