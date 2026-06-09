/* ============================================================================
 * Techcrus "Light Dome" — EasyEDA PRO schematic GENERATOR  (v3, section-driven)
 * ----------------------------------------------------------------------------
 * Reference: docs/build_sheet.md + docs/net_connection.md
 *
 * >>> SET THE SECTION YOU WANT TO BUILD <<<   (build one, verify, then next)
 *     SECTION = "USB" | "CHARGER" | "PROTECTION" | "LATCH" | "LDO" |
 *               "FUELGAUGE" | "EXPANDER" | "MCU" | "IMU" | "FLOW" | "TOF" |
 *               "MOTORS" | "LED" | "ALL"
 *
 * v3 FIXES:
 *  - WIRE DIRECTION: stub now points OUTWARD from the symbol centre (left pins
 *    wire left, right pins wire right) — no more labels overlapping the body.
 *  - Pin-name normalisation: strips trailing '#'/leading '/~' so CHRG#, INT#,
 *    etc. match; added VSS/CE/EP/CSI/SBU pin names for the parts in your lib.
 *  - Strict picker keeps SKIPPING parts not in your offline library (no junk);
 *    each section logs what to add by hand.
 *  - Each section places in its OWN region, so ALL mode tiles without overlap.
 *
 * RUN: open schematic > F12 (Console) > Settings>Extensions>Standalone Script >
 *      paste > Run Script. To rebuild a section, delete its parts first.
 * ========================================================================== */
(async function () {
  var SECTION = "USB";      // <<< change me, then Run
  var SCALE = 1, OUT = 90, LOG = [];   // OUT = net-label stub length (longer = labels clear the body)
  function L(m){ LOG.push(""+m); try{ console.log("[GEN] "+m); }catch(e){} }
  function sleep(ms){ return new Promise(function(r){ try{ setTimeout(r,ms); }catch(e){ r(); } }); }
  async function searchRetry(query){
    for(var k=0;k<4;k++){
      try{ return await eda.lib_Device.search(query); }
      catch(e){ L("  search try "+(k+1)+"/4 '"+query+"': "+(e&&e.message||e)); await sleep(800); }
    }
    L("  search GAVE UP '"+query+"' (online search erroring — wait & re-run, check login/quota)");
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
  // axis from pin ROTATION (horizontal pin -> horizontal stub, never a colliding
  // perpendicular one); outward direction from the symbol centre (mx,my).
  function pinDir(pin, mx, my){
    var r = ((Number(pin.rotation)||0)%360+360)%360;
    if(r===0 || r===180) return [sign(pin.x-mx)||1, 0];   // horizontal pin
    return [0, sign(pin.y-my)||1];                          // vertical pin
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
      var d=pinDir(pin,mx,my), dx=d[0], dy=d[1];
      try{ await eda.sch_PrimitiveWire.create([pin.x, pin.y, pin.x+dx*OUT, pin.y+dy*OUT], net); }
      catch(e){ L("  wire FAIL "+ref+" '"+net+"' @("+pin.x+","+pin.y+"): "+(e&&e.message||e)); }
    }
  }
  async function place(p, baseX, baseY){
    // p = [ref, query, token, secCol, secRow, rot, pinMap, section]
    var x = Math.round((baseX + p[3]*460)*SCALE), y = Math.round((baseY + p[4]*380)*SCALE);
    var dev = await pick(p[1], p[2]);
    if(!dev){ L("SKIP "+p[0]+" — not in your library (token '"+p[2]+"') → add by hand"); return false; }
    L("SELECTED "+p[0]+" = "+dev.name+"  @("+x+","+y+")");
    var comp; try{ comp = await eda.sch_PrimitiveComponent.create(dev,x,y,undefined,p[5]||0); }
    catch(e){ L("create FAIL "+p[0]+": "+(e&&e.message||e)); return false; }
    await setDesignator(comp, p[0]);
    await wirePins(p[0], comp, p[6]); return true;
  }

  // section base origins (tile across the sheet for ALL mode; spaced for long stubs + passives)
  var ORIG = {
    USB:[200,200], CHARGER:[1900,200], PROTECTION:[3600,200], LATCH:[200,1500],
    LDO:[1900,1500], FUELGAUGE:[3600,1500], EXPANDER:[200,2800], MCU:[1900,2800],
    IMU:[3600,2800], FLOW:[200,4100], TOF:[1900,4100], MOTORS:[3600,4100], LED:[200,5400]
  };

  // ---- passive picker: search by VALUE + TYPE, discriminate R vs C ---------
  function valStr(kind,v){
    if(kind==="R") return v.replace(/R$/,"Ω").replace(/k$/,"kΩ").replace(/M$/,"MΩ");
    return v.replace(/n$/,"nF").replace(/u$/,"uF").replace(/p$/,"pF");
  }
  function isWrongType(name,kind){   // only reject the OBVIOUSLY wrong type
    var s=(name||"").toLowerCase();
    if(kind==="R") return /(x7r|x5r|np0|c0g|\bcap\b|capacitor)/.test(s) && !/(res|ohm|waf|rc0603|crcw|erj)/.test(s);
    return /(resistor|\bres\b|0603waf|crcw|erj)/.test(s) && !/(cap|x7r|x5r|np0|c0g|cl10|cl05|grm|gcm)/.test(s);
  }
  function isArray(name){ var s=(name||"").toLowerCase(); return /^4d\d|cay16|cay10|exb-|exb_|isolated|array|network|网络|\brn\b/.test(s); }
  async function genericRC(){ /* per-passive value search now — nothing to prefetch */ }
  async function pickPassive(kind,val){
    var q = valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor");
    var r = await searchRetry(q); if(r===null) return null;
    var arr = Array.isArray(r)?r:(r&&(r.deviceList||r.list||r.items||r.result||r.data));
    if(!arr||!arr.length) return null;
    L("  pass['"+q+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
    // prefer a clean SINGLE part: not an array/network, not the wrong type
    var clean = arr.filter(function(it){ var n=it.name||it.symbolName; return !isArray(n) && !isWrongType(n,kind); });
    if(clean.length){ L("    -> "+clean[0].name); return clean[0]; }
    var nonArr = arr.filter(function(it){ return !isArray(it.name||it.symbolName); });
    return nonArr[0] || arr[0];
  }
  var DESIG_KEY=null;
  async function discoverProps(){
    try{
      var names = await eda.sch_PrimitiveComponent.getAllPropertyNames();
      L("PROPERTY NAMES: "+(Array.isArray(names)?names.join(", "):JSON.stringify(names)));
      if(Array.isArray(names)) DESIG_KEY = names.filter(function(k){return /designat|refdes|prefix/i.test(k);})[0] || null;
    }catch(e){ L("getAllPropertyNames err: "+(e&&e.message||e)); }
    L("DESIG_KEY = "+DESIG_KEY);
  }
  async function setDesignator(comp, ref){
    var pid = comp && comp.primitiveId; if(pid==null || !eda.sch_PrimitiveComponent.modify) return;
    var tries=[];
    if(DESIG_KEY){ var o={}; o[DESIG_KEY]=ref; tries.push(o); }
    tries.push({designator:ref},{Designator:ref},{name:"Designator",value:ref},{prefix:ref});
    for(var i=0;i<tries.length;i++){ try{ await eda.sch_PrimitiveComponent.modify(pid, tries[i]); }catch(e){} }
  }
  async function placePassive(pa, x, y){
    // pa = [ref, "R"|"C", value, netA, netB]
    var dev = await pickPassive(pa[1], pa[2]);
    if(!dev){ L("passive "+pa[0]+" ("+pa[2]+") not found"); return false; }
    var comp; try{ comp = await eda.sch_PrimitiveComponent.create(dev,x,y); }catch(e){ L("passive "+pa[0]+" create FAIL"); return false; }
    await setDesignator(comp, pa[0]);
    L("  "+pa[0]+" = "+dev.name);
    var pins=[]; try{ pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.primitiveId)||[]; }catch(e){ return true; }
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } if(pins.length){ mx/=pins.length; my/=pins.length; }
    for(var i=0;i<pins.length;i++){
      var pin=pins[i], net=(String(pin.pinNumber)==="1")?pa[3]:pa[4];   // by PIN NUMBER only (order-safe)
      var d=pinDir(pin,mx,my), dx=d[0], dy=d[1];
      try{ await eda.sch_PrimitiveWire.create([pin.x,pin.y,pin.x+dx*OUT,pin.y+dy*OUT], net); }catch(e){}
    }
    return true;
  }

  // ref, kind, value, netA, netB, SECTION
  var PASSIVES = [
    ["R1","R","5.1k","CC1","GND","USB"],["R2","R","5.1k","CC2","GND","USB"],
    ["C1","C","10u","VBUS","GND","USB"],["C2","C","100n","VBUS","GND","USB"],
    ["R3","R","2k","CHG_PROG","GND","CHARGER"],["R4","R","10k","CHG_TEMP","GND","CHARGER"],["R5","R","1k","CHG_STAT","+3V3","CHARGER"],
    ["C3","C","10u","BAT+","GND","CHARGER"],["C4","C","1u","VBUS","GND","CHARGER"],
    ["R6","R","100R","BAT+","DW_VDD","PROTECTION"],["C5","C","100n","DW_VDD","B-","PROTECTION"],
    ["R7","R","100k","P_GATE","BAT+","LATCH"],["R8","R","10k","PWR_BTN_N","P_GATE","LATCH"],["R9","R","100k","PWR_BTN_N","BAT+","LATCH"],
    ["C6","C","1u","P_GATE","BAT+","LATCH"],["R10","R","100k","HOLD","GND","LATCH"],["R11","R","10k","HOLD","Q6G_NET","LATCH"],["R12","R","47k","Q6G_NET","GND","LATCH"],
    ["R13","R","10k","BTN_SENSE","BAT+","LATCH"],["R34","R","1M","OFF_TMR","VSYS","LATCH"],["C32","C","4.7u","OFF_TMR","GND","LATCH"],["R35","R","1M","OFF_TMR","GND","LATCH"],["R36","R","100k","OFF_TMR","GND","LATCH"],
    ["R14","R","100k","LDO_EN","VSYS","LDO"],["C7","C","1u","VSYS","GND","LDO"],["C8","C","10u","+3V3","GND","LDO"],["C9","C","1u","+3V3","GND","LDO"],["C10","C","100n","+3V3","GND","LDO"],
    ["C11","C","1u","BAT+","GND","FUELGAUGE"],["C12","C","100n","BAT+","GND","FUELGAUGE"],["R15","R","10k","FG_ALRT","+3V3","FUELGAUGE"],
    ["C30","C","100n","+3V3","GND","EXPANDER"],["R17","R","4.7k","I2C_SDA","+3V3","EXPANDER"],["R18","R","4.7k","I2C_SCL","+3V3","EXPANDER"],
    ["C13","C","10u","+3V3","GND","MCU"],["C14","C","100n","+3V3","GND","MCU"],["R19","R","10k","EN","+3V3","MCU"],["C15","C","100n","EN","GND","MCU"],["R20","R","10k","IMU_CS","+3V3","MCU"],
    ["C16","C","100n","+3V3","GNDA","IMU"],["C17","C","1u","+3V3","GNDA","IMU"],
    ["C18","C","100n","+3V3","GNDA","FLOW"],["C19","C","1u","+3V3","GNDA","FLOW"],["R21","R","10k","OF_CS","+3V3","FLOW"],
    ["C20","C","100n","+3V3","GNDA","TOF"],["C21","C","10u","+3V3","GNDA","TOF"],["R22","R","10k","TOF_XSHUT","+3V3","TOF"],["R23","R","10k","TOF_INT","+3V3","TOF"],
    ["R24","R","33R","PWM1","Q1G_NET","MOTORS"],["R25","R","100k","Q1G_NET","GND","MOTORS"],["R26","R","33R","PWM2","Q2G_NET","MOTORS"],["R27","R","100k","Q2G_NET","GND","MOTORS"],
    ["R28","R","33R","PWM3","Q3G_NET","MOTORS"],["R29","R","100k","Q3G_NET","GND","MOTORS"],["R30","R","33R","PWM4","Q4G_NET","MOTORS"],["R31","R","100k","Q4G_NET","GND","MOTORS"],
    ["C22","C","100n","M1","VSYS","MOTORS"],["C23","C","100n","M2","VSYS","MOTORS"],["C24","C","100n","M3","VSYS","MOTORS"],["C25","C","100n","M4","VSYS","MOTORS"],
    ["C26","C","22u","VSYS","GND","MOTORS"],["C27","C","22u","VSYS","GND","MOTORS"],
    ["R32","R","330R","WS_DIN","LED1_DIN","LED"],["C28","C","100n","VSYS","GND","LED"],["C29","C","100n","VSYS","GND","LED"]
  ];

  // ref, query, token, col, row, rot, pinMap, SECTION
  var PARTS = [
    ["J1","TYPE-C-31-M-12","type-c-31-m-12|type-c|typec|usb-c",0,0,0,{VBUS:"VBUS",GND:"GND",SHELL:"GND","D+":"USB_DP",DP1:"USB_DP",DP2:"USB_DP","D-":"USB_DM",DN1:"USB_DM",DN2:"USB_DM",CC1:"CC1",CC2:"CC2",SBU1:null,SBU2:null,SBUS1:null,SBUS2:null,EP:"GND",EH:"GND"},"USB"],
    ["D5","USBLC6-2SC6","usblc6",1,0,0,{"#1":"USB_DP","#2":"GND","#3":"USB_DM","#4":"USB_DM","#5":"VBUS","#6":"USB_DP"},"USB"],

    ["U4","TP4056","tp4056",0,0,0,{VCC:"VBUS",CE:"VBUS",BAT:"BAT+",PROG:"CHG_PROG",TEMP:"CHG_TEMP",CHRG:"CHG_STAT",STDBY:null,EP:"GND",GND:"GND"},"CHARGER"],

    ["U5","DW01A","dw01",0,0,0,{VDD:"DW_VDD",VSS:"B-",GND:"B-",OD:"Q7_ODG",OC:"Q7_OCG",CS:"GND",CSI:"GND",TD:null},"PROTECTION"],
    ["Q7","FS8205A","8205",1,0,0,{"#1":"Q7_ODG","#2":"B-","#3":"Q7_OCG","#4":"GND","#5":"GND","#6":"GND"},"PROTECTION"],

    ["Q5","AO3401A","ao3401",0,0,0,{G:"P_GATE",S:"BAT+",D:"VSYS","#1":"P_GATE","#2":"BAT+","#3":"VSYS"},"LATCH"],
    ["Q6","AO3400A","ao3400",1,0,0,{G:"Q6G_NET",S:"GND",D:"P_GATE","#1":"Q6G_NET","#2":"GND","#3":"P_GATE"},"LATCH"],
    ["Q8","AO3400A","ao3400",2,0,0,{G:"OFF_TMR",S:"GND",D:"HOLD","#1":"OFF_TMR","#2":"GND","#3":"HOLD"},"LATCH"],
    ["SW1","tactile switch","act45|act12|ts-1187|tactile|switch|button",0,1,0,{"#1":"PWR_BTN_N","#2":"GND"},"LATCH"],
    ["D6","SS14","ss14",1,1,0,{A:"VBUS",K:"VSYS","#1":"VBUS","#2":"VSYS"},"LATCH"],

    ["U7","ME6211C33","me6211",0,0,0,{VIN:"VSYS",IN:"VSYS",VSS:"GND",GND:"GND",EN:"LDO_EN",CE:"LDO_EN",VOUT:"+3V3",OUT:"+3V3",NC:null},"LDO"],

    ["U6","MAX17048","17048",0,0,0,{VDD:"BAT+",CELL:"BAT+",GND:"GND",SDA:"I2C_SDA",SCL:"I2C_SCL",ALRT:"FG_ALRT",QSTRT:"GND",CTG:null},"FUELGAUGE"],

    ["U9","PCF8574","pcf8574",0,0,0,{VDD:"+3V3",VCC:"+3V3",GND:"GND",VSS:"GND",SDA:"I2C_SDA",SCL:"I2C_SCL",A0:"GND",A1:"GND",A2:"GND",P0:"HOLD",P1:"BTN_SENSE",P2:"CHG_STAT",P3:"FG_ALRT",P4:"TOF_XSHUT",P5:"TOF_INT",P6:"OF_INT",P7:null,INT:null},"EXPANDER"],

    ["U1","ESP32-C3-MINI-1U-N4X","esp32-c3-mini-1u|c3-mini-1u",0,0,0,{"3V3":"+3V3",VDD:"+3V3",GND:"GND",EN:"EN",ANT:"ANT",RF:"ANT",IO0:"PWM1",IO1:"PWM2",IO20:"PWM3",IO21:"PWM4",IO4:"SPI_SCLK",IO5:"SPI_MISO",IO6:"SPI_MOSI",IO7:"OF_CS",IO9:"IMU_CS",IO3:"IMU_INT",IO2:"I2C_SDA",IO8:"I2C_SCL",IO10:"WS_DIN",IO18:"USB_DM",IO19:"USB_DP"},"MCU"],

    ["U2","ICM-42688-P","42688",0,0,0,{VDD:"+3V3",VDDIO:"+3V3",GND:"GNDA",SCLK:"SPI_SCLK",SCK:"SPI_SCLK",SDI:"SPI_MOSI",MOSI:"SPI_MOSI",SDO:"SPI_MISO",MISO:"SPI_MISO",CS:"IMU_CS",NCS:"IMU_CS",INT1:"IMU_INT",INT2:null},"IMU"],
    ["U8","PMW3901","pmw3901",0,0,0,{VDD:"+3V3",VDDIO:"+3V3",GND:"GNDA",SCLK:"SPI_SCLK",MOSI:"SPI_MOSI",MISO:"SPI_MISO",NCS:"OF_CS",CS:"OF_CS",MOTION:"OF_INT",RESET:"+3V3"},"FLOW"],
    ["U3","VL53L4CD","vl53l4",0,0,0,{VDD:"+3V3",AVDD:"+3V3",GND:"GNDA",SDA:"I2C_SDA",SCL:"I2C_SCL",XSHUT:"TOF_XSHUT",GPIO1:"TOF_INT"},"TOF"],

    ["Q1","AO3400A","ao3400",0,0,0,{G:"Q1G_NET",S:"GND",D:"M1","#1":"Q1G_NET","#2":"GND","#3":"M1"},"MOTORS"],
    ["Q2","AO3400A","ao3400",1,0,0,{G:"Q2G_NET",S:"GND",D:"M2","#1":"Q2G_NET","#2":"GND","#3":"M2"},"MOTORS"],
    ["Q3","AO3400A","ao3400",2,0,0,{G:"Q3G_NET",S:"GND",D:"M3","#1":"Q3G_NET","#2":"GND","#3":"M3"},"MOTORS"],
    ["Q4","AO3400A","ao3400",3,0,0,{G:"Q4G_NET",S:"GND",D:"M4","#1":"Q4G_NET","#2":"GND","#3":"M4"},"MOTORS"],
    ["D1","SS14","ss14",0,1,0,{A:"M1",K:"VSYS","#1":"M1","#2":"VSYS"},"MOTORS"],
    ["D2","SS14","ss14",1,1,0,{A:"M2",K:"VSYS","#1":"M2","#2":"VSYS"},"MOTORS"],
    ["D3","SS14","ss14",2,1,0,{A:"M3",K:"VSYS","#1":"M3","#2":"VSYS"},"MOTORS"],
    ["D4","SS14","ss14",3,1,0,{A:"M4",K:"VSYS","#1":"M4","#2":"VSYS"},"MOTORS"],

    ["LED1","WS2812B","ws2812",0,0,0,{VDD:"VSYS",VCC:"VSYS",VSS:"GND",GND:"GND",DIN:"LED1_DIN",DI:"LED1_DIN",DOUT:"WS_D2",DO:"WS_D2"},"LED"],
    ["LED2","WS2812B","ws2812",1,0,0,{VDD:"VSYS",VCC:"VSYS",VSS:"GND",GND:"GND",DIN:"WS_D2",DI:"WS_D2",DOUT:"WS_DOUT",DO:"WS_DOUT"},"LED"],
    ["J2","U.FL connector","u.fl|ufl|ipex",2,0,0,{"#1":"ANT",SIG:"ANT","#2":"GND","#3":"GND",GND:"GND"},"LED"]
  ];

  L("=== Light Dome v5 — building SECTION = "+SECTION+" ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var p=PARTS[n]; if(SECTION!=="ALL" && p[7]!==SECTION) continue;
    var base = ORIG[p[7]] || [200,200];
    var ok = await place(p, base[0], base[1]);
    if(ok) placed++; else skipped++;
    await sleep(150);
  }

  // passives for this section, laid out in a grid BELOW the named parts
  await genericRC();
  var pc=0, pp=0;
  for(var m=0;m<PASSIVES.length;m++){
    var pa=PASSIVES[m]; if(SECTION!=="ALL" && pa[5]!==SECTION) continue;
    var base = ORIG[pa[5]] || [200,200];
    var px = base[0] + (pc%6)*260, py = base[1] + 650 + Math.floor(pc/6)*230; pc++;
    if(await placePassive(pa, px, py)) pp++;
    await sleep(150);
  }
  L("=== "+SECTION+": "+placed+" parts placed, "+skipped+" parts skipped, "+pp+" passives placed ===");
  if(skipped) L("Skipped parts: not matched in library. Now ONLINE — most should be fetchable; re-run section if needed.");
  L("DESIGNATORS: the script API cannot set them (getAllPropertyNames has no Designator field).");
  L("  -> Run  Design (D) > Annotate  to auto-assign R1,R2,C1,C2,U1,J1,D1... (one click, doesn't affect nets).");
  try{ eda.sys_ToastMessage.showMessage(SECTION+": "+placed+" placed, "+skipped+" skipped — see [GEN] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
