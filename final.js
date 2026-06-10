/* ============================================================================
 * Techcrus "Light Dome" — FINAL WHOLE-BOARD SCHEMATIC GENERATOR  (single A0 sheet)
 * ----------------------------------------------------------------------------
 * Combines EVERY per-section script (usb / charger / protection / latch / ldo /
 * fuelgauge / expander / mcu / imu / optflow / tof / motors / lightdome) into ONE
 * generator that lays the whole board out on ONE A0 page, each section in its own
 * aligned, spaced cell. Connectivity is by NET NAME (named wire stubs) so every
 * shared rail/bus merges automatically across sections — this page IS the
 * consolidated schematic for the PCB.
 *
 * SOURCE OF TRUTH (verified section-by-section before assembling this file):
 *   docs/build_sheet.md          — place-and-wire truth source
 *   docs/net_connection.md (§19) — master net index (membership per net)
 *   detials/transcription*.md     — client brief / requirements
 *   docs/16_Engineering_Constraints_Verdict.md — C-1..C-10 hardening
 *
 * Every pin-map below is copied VERBATIM from the per-section .js that PASSED
 * senior-hw-review, so this final reflects ALL corrections made during the build:
 *   - PMW3901 VDD on dedicated +1V8 rail (U10 ME6211C18 LDO); VREG = bypass only
 *     (PMW3901 VDD abs-max 2.1V — must NOT see +3V3)
 *   - Motors: Rg 47Ω (ESP32 GPIO-safe peak), SS54 5A flyback, 5017 solder pads
 *   - IMU / PCF8574 / VL53L4CD / ESP32-C3 use the exact verified symbol pin names
 *   - MAX17048 CTG/EP -> GND ; PCF8574(T = 0x20) /INT -> EXP_INT
 *   - RF §9 + J2 U.FL DROPPED (the -1U module routes RF to its onboard IPEX)
 *   - Designator collision fixed (optical-flow caps -> C34/C35, motors keep C22-25)
 *   - Passive picker: EIA value-code verified + sub-100Ω exact UNI-ROYAL part #
 *
 * I2C addresses (distinct, no collision): U9 0x20 · U3 0x29 · U6 0x36.
 * SPI bus shared U1/U2/U8 with distinct CS (IMU_CS=IO9, OF_CS=IO7).
 *
 * LAYOUT: 5 columns x 3 rows of uniform cells. Within a cell, ICs/connectors sit
 *   on a small grid; the section's passives tile in a block beneath them; a
 *   best-effort text title marks the section. Net-stub length OUT keeps the net
 *   labels clear of the bodies. Tuned to sit inside the A0 border with margins.
 *
 * RUN on the empty A0 "final" page:  F12 (console) > Settings > Extensions >
 *   Standalone Script > paste > Run Script.  (~110 components; allow a few mins.)
 * AFTER: Design (D) > Annotate Designator > Range: Current Schematic > Start 1.
 *   Then add GNDA<->GND net-tie + D7 (OFF_TMR diode); Design > Check Nets.
 *
 * KNOWN CAVEATS (honest):
 *   1. §5 master latch + HW-off (Q5/Q6/Q8/SW1/D6 + RC) was never run through the
 *      per-section review loop — review it net-by-net before committing copper.
 *   2. D7 (OFF_TMR steering diode, build_sheet §5) is intentionally OMITTED here
 *      (unverified polarity) — add it by hand once the timer topology is confirmed.
 *   3. Auto-grid layout may need minor manual nudging for prettiness; connectivity
 *      is by net name, so it is correct regardless of exact positions.
 * ========================================================================== */
(async function () {

  /* ========================= ENGINE (proven) ========================== */
  var OUT = 100, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[FINAL] "+m); }catch(e){} }
  function sleep(ms){ return new Promise(function(r){ try{ setTimeout(r,ms); }catch(e){ r(); } }); }

  // online lib search with backoff (Pro search is rate-limited & fuzzy)
  async function searchRetry(q){
    for(var k=0;k<4;k++){
      try{ return await eda.lib_Device.search(q); }
      catch(e){ L("  search try "+(k+1)+"/4 '"+q+"': "+(e&&e.message||e)); await sleep(800); }
    }
    L("  search GAVE UP '"+q+"' (online erroring — wait & re-run)");
    return null;
  }
  function hay(it){
    return ((it.name||"")+" "+(it.symbolName||"")+" "+(it.manufacturer||"")+" "+
            (it.manufacturerId||"")+" "+(it.description||"")).toLowerCase();
  }
  // NEVER take search()[0] — token-match the result name (rejects wrong parts)
  async function pick(query, token){
    var r = await searchRetry(query); if(r===null) return null;
    var arr = Array.isArray(r) ? r : (r && (r.deviceList||r.list||r.items||r.result||r.data));
    if(!arr || !arr.length){ L("  NO RESULTS '"+query+"'"); return null; }
    L("  cand['"+query+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
    var tks = token.toLowerCase().split("|");
    for(var i=0;i<arr.length;i++){
      var h=hay(arr[i]);
      for(var t=0;t<tks.length;t++){ if(tks[t] && h.indexOf(tks[t])>=0) return arr[i]; }
    }
    return null;
  }
  // normalise a pin name: strip leading /~\ and trailing # so #INT, /INT, INT# match
  function norm(s){ return (s||"").toString().toUpperCase().replace(/^[\/~\\]+/,"").replace(/#+$/,""); }
  function netForPin(map, pin){
    var bn = norm(pin.pinName), num = (pin.pinNumber||"").toString().toUpperCase();
    if(map[bn]    !== undefined) return map[bn];
    if(map["#"+num]!== undefined) return map["#"+num];
    return undefined;
  }
  function sign(v){ return v>0?1:(v<0?-1:0); }
  // stub axis from pin ROTATION, outward sign from the symbol centroid (no shorts)
  function pinDir(pin, mx, my){
    var r = ((Number(pin.rotation)||0)%360+360)%360;
    if(r===0||r===180) return [sign(pin.x-mx)||1, 0];   // horizontal pin -> horizontal stub
    return [0, sign(pin.y-my)||1];                       // vertical   pin -> vertical   stub
  }
  var DESIG_KEY=null;
  async function discoverProps(){
    try{
      var n = await eda.sch_PrimitiveComponent.getAllPropertyNames();
      if(Array.isArray(n)) DESIG_KEY = n.filter(function(k){return /designat|refdes|prefix/i.test(k);})[0]||null;
    }catch(e){}
  }
  async function setDesignator(comp, ref){    // best-effort; project-wide Annotate is the reliable path
    var pid=comp&&comp.primitiveId; if(pid==null||!eda.sch_PrimitiveComponent.modify) return;
    var tries=[]; if(DESIG_KEY){ var o={}; o[DESIG_KEY]=ref; tries.push(o); }
    tries.push({designator:ref},{Designator:ref});
    for(var i=0;i<tries.length;i++){ try{ await eda.sch_PrimitiveComponent.modify(pid,tries[i]); }catch(e){} }
  }
  async function wirePins(ref, comp, map){
    var pid=comp&&comp.primitiveId; if(pid==null) return;
    var pins=[]; try{ pins=await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid)||[]; }catch(e){ return; }
    if(!pins.length) return;
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } mx/=pins.length; my/=pins.length;
    for(var i=0;i<pins.length;i++){
      var p=pins[i], net=netForPin(map,p);
      if(net===undefined){ L("  UNMATCHED "+ref+" #"+p.pinNumber+" '"+p.pinName+"'"); continue; }
      if(net===null) continue;     // intentional no-connect
      var d=pinDir(p,mx,my);
      try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], net); }
      catch(e){ L("  wire FAIL "+ref+" '"+net+"' @("+p.x+","+p.y+"): "+(e&&e.message||e)); }
    }
  }

  /* ---- passive picker: EIA value-code VERIFIED; sub-100Ω exact PN ----- */
  function valStr(kind,v){
    return kind==="R" ? v.replace(/R$/,"Ω").replace(/k$/,"kΩ").replace(/M$/,"MΩ")
                      : v.replace(/n$/,"nF").replace(/u$/,"uF").replace(/p$/,"pF");
  }
  function isWrongType(n,kind){
    var s=(n||"").toLowerCase();
    if(kind==="R") return /(x7r|x5r|np0|c0g|\bcap\b|capacitor)/.test(s) && !/(res|ohm|waf|rc0603|crcw|erj)/.test(s);
    return /(resistor|\bres\b|0603waf|crcw|erj)/.test(s) && !/(cap|x7r|x5r|np0|c0g|cl10|cl05|grm|gcm)/.test(s);
  }
  function isArray(n){ var s=(n||"").toLowerCase(); return /^4d\d|cay16|cay10|exb-|exb_|isolated|array|network|网络|\brn\b/.test(s); }
  function capPF(v){ var m=/^([\d.]+)\s*([pnu]?)/i.exec(v); if(!m) return null; var n=parseFloat(m[1]),u=m[2].toLowerCase(); return n*(u==="u"?1e6:u==="n"?1e3:1); }
  function ohms(v){ var m=/^([\d.]+)\s*([kmr]?)/i.exec(v); if(!m) return null; var n=parseFloat(m[1]),u=m[2].toLowerCase(); return n*(u==="k"?1e3:u==="m"?1e6:1); }
  function eia(x,minv,step){ if(!(x>=minv)) return null; var s=x,e=0; while(s>=step){ s/=10; e++; } return String(Math.round(s))+String(e); }
  // UNI-ROYAL 0603WAF sub-100Ω 1% codes: 10..99 -> "<3sig>J" (47->470J,33->330J)
  function rLowCode(R){
    if(R>=10) return (""+Math.round(R*10))+"J";
    if(R>=1){ var s2=(""+Math.round(R*100)); while(s2.length<3) s2="0"+s2; return s2.slice(0,1)+"R"+s2.slice(1); }
    var s3=(""+Math.round(R*1000)); while(s3.length<3) s3="0"+s3; return "R"+s3;
  }
  function valueCode(kind,val){     // C:1uF=105,100nF=104,10uF=106,22uF=226,4.7uF=475 ; R>=100:100k=1003 ; R<100:47=470J ; 0Ω=0000
    if(kind==="C") return eia(capPF(val),1,100);
    var R=ohms(val); if(R==null) return null;
    if(R===0) return "0000";
    return R>=100 ? eia(R,100,1000) : rLowCode(R);
  }
  async function pickPassive(kind,val){
    var code=valueCode(kind,val);
    var queries=[ valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor") ];
    if(kind==="C") queries.push(valStr(kind,val)+" 0603 X7R capacitor");
    if(kind==="R"){ var Rv=ohms(val);
      if(Rv===0) queries.unshift("0603WAF0000T5E");                      // 0Ω jumper (GNDA<->GND net-tie)
      else if(Rv!=null&&Rv<100) queries.unshift("0603WAF"+rLowCode(Rv)+"T5E"); } // 47Ω=0603WAF470JT5E
    var seen=[];
    for(var qi=0;qi<queries.length;qi++){
      var r=await searchRetry(queries[qi]); if(r===null) continue;
      var arr=Array.isArray(r)?r:(r&&(r.deviceList||r.list||r.items||r.result||r.data)); if(!arr||!arr.length) continue;
      L("  pass['"+queries[qi]+"'] -> "+arr.slice(0,3).map(function(x){return x.name;}).join(" | "));
      var clean=arr.filter(function(it){ var n=it.name||it.symbolName; return !isArray(n)&&!isWrongType(n,kind); });
      seen=seen.concat(clean);
      if(code){ for(var i=0;i<clean.length;i++){ if((clean[i].name||"").indexOf(code)>=0){ L("    -> "+clean[i].name+" ("+val+", "+code+")"); return clean[i]; } } }
    }
    if(seen.length){ if(code) L("    ⚠ VALUE MISMATCH "+val+" (code "+code+") — picked "+seen[0].name+" — VERIFY"); else L("    -> "+seen[0].name); return seen[0]; }
    return null;
  }

  /* ---- placement primitives ----------------------------------------- */
  async function placePart(p, x, y){          // p = {ref,q,tok,col,row,map}
    var dev=await pick(p.q,p.tok);
    if(!dev){ L("SKIP "+p.ref+" — no match (token '"+p.tok+"') → ensure ONLINE / add by hand"); return false; }
    L("SELECTED "+p.ref+" = "+dev.name+" @("+x+","+y+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,x,y,undefined,0); }
    catch(e){ L("create FAIL "+p.ref+": "+(e&&e.message||e)); return false; }
    await setDesignator(comp,p.ref);
    await wirePins(p.ref,comp,p.map);
    return true;
  }
  async function placePassive(pa, x, y){      // pa = {ref,kind,val,a,b}
    var dev=await pickPassive(pa.kind,pa.val);
    if(!dev){ L("passive "+pa.ref+" ("+pa.val+") not found"); return false; }
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,x,y); }catch(e){ L("passive "+pa.ref+" create FAIL"); return false; }
    await setDesignator(comp,pa.ref); L("  "+pa.ref+" = "+dev.name);
    var pins=[]; try{ pins=await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.primitiveId)||[]; }catch(e){ return true; }
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } if(pins.length){ mx/=pins.length; my/=pins.length; }
    for(var i=0;i<pins.length;i++){
      var p=pins[i], net=(String(p.pinNumber)==="1")?pa.a:pa.b;    // by pin NUMBER (order-safe)
      var d=pinDir(p,mx,my);
      try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], net); }catch(e){}
    }
    return true;
  }
  async function labelSection(name, x, y){    // best-effort title text (silent if unsupported)
    try{ if(eda.sch_PrimitiveText && eda.sch_PrimitiveText.create){ await eda.sch_PrimitiveText.create(name, x, y); return; } }catch(e){}
    try{ if(eda.sch_PrimitiveText && eda.sch_PrimitiveText.add){ await eda.sch_PrimitiveText.add(name, x, y); } }catch(e){}
  }

  /* ============================ LAYOUT ================================ */
  var MARGIN_X=320, MARGIN_Y=320;       // top-left inset inside the A0 border
  var CELL_W=2350, CELL_H=2800;         // uniform section cell (5 cols x 3 rows fit A0)
  var PART_DX=470, PART_DY=400;         // spacing of ICs/connectors inside a cell
  var LABEL_H=150;                      // gap under the section title
  var PASS_COLS=6, PASS_DX=260, PASS_DY=240, PASS_GAP=140;  // passive sub-grid

  /* ===================== SECTIONS — verbatim configs ================== */
  /* Each: {name, gx, gy, parts:[{ref,q,tok,col,row,map}], passives:[{ref,kind,val,a,b}]} */
  var SECTIONS = [

    /* ---------------- §1  USB-C input + ESD  (cell 0,0) -------------- */
    { name:"USB-C + ESD", gx:0, gy:0, parts:[
        { ref:"J1", q:"TYPE-C-31-M-12", tok:"type-c-31-m-12|type-c|typec|usb-c", col:0, row:0, map:{
            VBUS:"VBUS", GND:"GND", SHELL:"GND",
            "D+":"USB_DP", DP1:"USB_DP", DP2:"USB_DP",
            "D-":"USB_DM", DN1:"USB_DM", DN2:"USB_DM",
            CC1:"CC1", CC2:"CC2",
            SBU1:null, SBU2:null, SBUS1:null, SBUS2:null, EP:"GND", EH:"GND" } },
        { ref:"D5", q:"USBLC6-2SC6", tok:"usblc6", col:2, row:0, map:{
            "#1":"USB_DP", "#2":"GND", "#3":"USB_DM", "#4":"USB_DM", "#5":"VBUS", "#6":"USB_DP" } }
      ], passives:[
        { ref:"R1", kind:"R", val:"5.1k", a:"CC1", b:"GND" },
        { ref:"R2", kind:"R", val:"5.1k", a:"CC2", b:"GND" },
        { ref:"C1", kind:"C", val:"10u",  a:"VBUS", b:"GND" },
        { ref:"C2", kind:"C", val:"100n", a:"VBUS", b:"GND" }
      ] },

    /* ---------------- §2  Charger TP4056  (cell 1,0) ----------------- */
    { name:"Charger TP4056", gx:1, gy:0, parts:[
        { ref:"U4", q:"TP4056", tok:"tp4056", col:0, row:0, map:{
            VCC:"VBUS", CE:"VBUS", BAT:"BAT+", PROG:"CHG_PROG", TEMP:"CHG_TEMP",
            CHRG:"CHG_STAT", STDBY:null, EP:"GND", GND:"GND" } }
      ], passives:[
        { ref:"R3", kind:"R", val:"2k",  a:"CHG_PROG", b:"GND" },
        { ref:"R4", kind:"R", val:"10k", a:"CHG_TEMP", b:"GND" },
        { ref:"R5", kind:"R", val:"1k",  a:"CHG_STAT", b:"+3V3" },
        { ref:"C3", kind:"C", val:"10u", a:"BAT+", b:"GND" },
        { ref:"C4", kind:"C", val:"1u",  a:"VBUS", b:"GND" }
      ] },

    /* ---------------- §3  Cell protection DW01A+FS8205A (cell 2,0) --- */
    { name:"Cell Protection", gx:2, gy:0, parts:[
        { ref:"U5", q:"DW01A", tok:"dw01", col:0, row:0, map:{
            VDD:"DW_VDD", VSS:"B-", GND:"B-",
            DOUT:"Q7_ODG", COUT:"Q7_OCG", VM:"GND", NC:null,   // this symbol names them DOUT/COUT/VM
            OD:"Q7_ODG", OC:"Q7_OCG", CS:"GND", CSI:"GND", TD:null } },
        { ref:"Q7", q:"FS8205A", tok:"8205|fs8205", col:2, row:0, map:{
            G1:"Q7_ODG", G2:"Q7_OCG", S1:"B-", S2:"GND",
            D1:"Q7_DRAIN", D2:"Q7_DRAIN", D:"Q7_DRAIN",        // dual-FET common drain node
            "#1":"Q7_ODG", "#2":"B-", "#3":"Q7_OCG", "#4":"Q7_DRAIN", "#5":"Q7_DRAIN", "#6":"GND" } }
      ], passives:[
        { ref:"R6", kind:"R", val:"100R", a:"BAT+", b:"DW_VDD" },
        { ref:"C5", kind:"C", val:"100n", a:"DW_VDD", b:"B-" }
      ] },

    /* ---------------- §5  Master latch + Hardware-OFF (cell 3,0) -----
       REVIEW: not section-verified; D7 (OFF_TMR diode) omitted — add by hand. */
    { name:"Master Latch + HW-OFF", gx:3, gy:0, parts:[
        { ref:"Q5", q:"AO3401A", tok:"ao3401", col:0, row:0, map:{ G:"P_GATE", S:"BAT+", D:"VSYS", "#1":"P_GATE", "#2":"BAT+", "#3":"VSYS" } },
        { ref:"Q6", q:"AO3400A", tok:"ao3400", col:1, row:0, map:{ G:"Q6_G", S:"GND", D:"P_GATE", "#1":"Q6_G", "#2":"GND", "#3":"P_GATE" } },
        { ref:"Q8", q:"AO3400A", tok:"ao3400", col:2, row:0, map:{ G:"OFF_TMR", S:"GND", D:"HOLD", "#1":"OFF_TMR", "#2":"GND", "#3":"HOLD" } },
        { ref:"SW1", q:"tactile switch", tok:"act45|act12|ts-1187|tactile|switch|button", col:0, row:1, map:{ "#1":"PWR_BTN_N", "#2":"GND" } },
        { ref:"D6", q:"SS14", tok:"ss14", col:2, row:1, map:{ A:"VBUS", K:"VSYS", "#1":"VBUS", "#2":"VSYS" } }
      ], passives:[
        { ref:"R7",  kind:"R", val:"100k", a:"P_GATE",    b:"BAT+" },
        { ref:"R8",  kind:"R", val:"10k",  a:"PWR_BTN_N", b:"P_GATE" },
        { ref:"R9",  kind:"R", val:"100k", a:"PWR_BTN_N", b:"BAT+" },
        { ref:"C6",  kind:"C", val:"1u",   a:"P_GATE",    b:"BAT+" },
        { ref:"R10", kind:"R", val:"100k", a:"HOLD",      b:"GND" },
        { ref:"R11", kind:"R", val:"10k",  a:"HOLD",      b:"Q6_G" },
        { ref:"R12", kind:"R", val:"47k",  a:"Q6_G",      b:"GND" },
        { ref:"R13", kind:"R", val:"10k",  a:"BTN_SENSE", b:"BAT+" },
        { ref:"R34", kind:"R", val:"1M",   a:"OFF_TMR",   b:"VSYS" },
        { ref:"C32", kind:"C", val:"4.7u", a:"OFF_TMR",   b:"GND" },
        { ref:"R35", kind:"R", val:"1M",   a:"OFF_TMR",   b:"GND" },
        { ref:"R36", kind:"R", val:"100k", a:"OFF_TMR",   b:"GND" }
      ] },

    /* ---------------- §6  LDO 3.3V ME6211  (cell 4,0) --------------- */
    { name:"LDO 3.3V ME6211", gx:4, gy:0, parts:[
        { ref:"U7", q:"ME6211C33M5G", tok:"me6211c33m5g|m5g-n|m5g", col:0, row:0, map:{
            VIN:"VSYS", IN:"VSYS", VSS:"GND", GND:"GND",
            EN:"LDO_EN", CE:"LDO_EN", VOUT:"+3V3", OUT:"+3V3", NC:null, BP:null, BYP:null } }
      ], passives:[
        { ref:"R14", kind:"R", val:"100k", a:"LDO_EN", b:"VSYS" },
        { ref:"C7",  kind:"C", val:"1u",   a:"VSYS",   b:"GND" },
        { ref:"C8",  kind:"C", val:"10u",  a:"+3V3",   b:"GND" },
        { ref:"C9",  kind:"C", val:"1u",   a:"+3V3",   b:"GND" },
        { ref:"C10", kind:"C", val:"100n", a:"+3V3",   b:"GND" },
        { ref:"R37", kind:"R", val:"0",    a:"GNDA",   b:"GND" }  // single-point star-ground tie (place at one point at layout)
      ] },

    /* ---------------- §7  Fuel gauge MAX17048  (cell 0,1) -----------
       VDD/CELL on BAT+ (NOT +3V3); CTG & EP -> GND per datasheet. */
    { name:"Fuel Gauge MAX17048", gx:0, gy:1, parts:[
        { ref:"U6", q:"MAX17048", tok:"max17048", col:0, row:0, map:{
            VDD:"BAT+", CELL:"BAT+", VCELL:"BAT+", VBAT:"BAT+", "BAT+":"BAT+",
            GND:"GND", VSS:"GND", SDA:"I2C_SDA", SCL:"I2C_SCL",
            ALRT:"FG_ALRT", ALERT:"FG_ALRT", "ALRT_N":"FG_ALRT",
            QSTRT:"GND", QSTART:"GND", QST:"GND",
            CTG:"GND", EP:"GND", EPAD:"GND", EP1:"GND", PAD:"GND", THERMALPAD:"GND",
            NC:null, EN:null } }
      ], passives:[
        { ref:"C11", kind:"C", val:"1u",   a:"BAT+", b:"GND" },
        { ref:"C12", kind:"C", val:"100n", a:"BAT+", b:"GND" },
        { ref:"R15", kind:"R", val:"10k",  a:"FG_ALRT", b:"+3V3" }
      ] },

    /* ---------------- §8  I2C pull-ups + Expander PCF8574T (cell 1,1) */
    { name:"I2C + Expander PCF8574T", gx:1, gy:1, parts:[
        { ref:"U9", q:"PCF8574T", tok:"pcf8574", col:0, row:0, map:{
            VDD:"+3V3", VCC:"+3V3", VSS:"GND", GND:"GND", SDA:"I2C_SDA", SCL:"I2C_SCL",
            A0:"GND", A1:"GND", A2:"GND",                       // addr 0x20 (non-A part)
            P0:"HOLD", P1:"BTN_SENSE", P2:"CHG_STAT", P3:"FG_ALRT",
            P4:"TOF_XSHUT", P5:"TOF_INT", P6:"OF_INT", P7:null,
            INT:"EXP_INT", NINT:"EXP_INT", "#INT":"EXP_INT", "/INT":"EXP_INT" } }
      ], passives:[
        { ref:"R17", kind:"R", val:"4.7k", a:"I2C_SDA", b:"+3V3" },
        { ref:"R18", kind:"R", val:"4.7k", a:"I2C_SCL", b:"+3V3" },
        { ref:"C30", kind:"C", val:"100n", a:"+3V3",    b:"GND" }
      ] },

    /* ---------------- §9  MCU ESP32-C3-MINI-1U-N4X (cell 2,1) -------
       No ANT pin (-1U onboard IPEX); IO20/IO21 expose as RXD0/TXD0. */
    { name:"MCU ESP32-C3-MINI-1U", gx:2, gy:1, parts:[
        { ref:"U1", q:"C2911374", tok:"c2911374|esp32-c3-mini-1u|mini-1u", col:0, row:0, map:{  // ⚠ LIBRARY DEFECT: this device's symbol has 61 pins but the real module/footprint has 53 (pins 54-61 are phantom EPAD/GND). DRC errors "pins 54-61 no pad". FIX AT PART LEVEL — not generator-fixable: replace U1 with a device whose symbol matches the 53-pad footprint, or edit the footprint/symbol so the EPAD maps cleanly to GND. Pins 54-61 are redundant GND/EPAD (no signal pin lost).
            "3V3":"+3V3", VDD:"+3V3", VDD3P3:"+3V3",
            GND:"GND", EP:"GND", EPAD:"GND", GND_PAD:"GND", VSS:"GND",
            EN:"EN", CHIP_EN:"EN", RST:"EN",
            IO0:"PWM1",  GPIO0:"PWM1",
            IO1:"PWM2",  GPIO1:"PWM2",
            IO20:"PWM3", GPIO20:"PWM3", RXD0:"PWM3", U0RXD:"PWM3",
            IO21:"PWM4", GPIO21:"PWM4", TXD0:"PWM4", U0TXD:"PWM4",
            IO4:"SPI_SCLK", GPIO4:"SPI_SCLK",
            IO5:"SPI_MISO", GPIO5:"SPI_MISO",
            IO6:"SPI_MOSI", GPIO6:"SPI_MOSI",
            IO7:"OF_CS",    GPIO7:"OF_CS",
            IO9:"IMU_CS",   GPIO9:"IMU_CS",                     // == IO9 strap (R20 pull-up)
            IO3:"IMU_INT",  GPIO3:"IMU_INT",
            IO2:"I2C_SDA",  GPIO2:"I2C_SDA",                    // strap (R17 -> high@boot)
            IO8:"I2C_SCL",  GPIO8:"I2C_SCL",                    // strap (R18 -> high@boot)
            IO10:"WS_DIN",  GPIO10:"WS_DIN",
            IO18:"USB_DM",  GPIO18:"USB_DM", "USB_D-":"USB_DM", DM:"USB_DM",
            IO19:"USB_DP",  GPIO19:"USB_DP", "USB_D+":"USB_DP", DP:"USB_DP",
            // EPAD / module ground: map every ground-ish + the phantom EPAD pins (53-61) to GND
            // so the module's main GND/thermal pad is net-tied regardless of symbol numbering.
            "#53":"GND","#54":"GND","#55":"GND","#56":"GND","#57":"GND","#58":"GND","#59":"GND","#60":"GND","#61":"GND",
            "53":"GND","54":"GND","55":"GND","56":"GND","57":"GND","58":"GND","59":"GND","60":"GND","61":"GND",
            ANT:null, RF:null, RFOUT:null, RF_OUT:null, NC:null } }
      ], passives:[
        { ref:"C13", kind:"C", val:"10u",  a:"+3V3", b:"GND" },
        { ref:"C14", kind:"C", val:"100n", a:"+3V3", b:"GND" },
        { ref:"R19", kind:"R", val:"10k",  a:"EN",   b:"+3V3" },
        { ref:"C15", kind:"C", val:"100n", a:"EN",   b:"GND" },
        { ref:"R20", kind:"R", val:"10k",  a:"IMU_CS", b:"+3V3" }
      ] },

    /* ---------------- §10 IMU ICM-42688-P (cell 3,1) ---------------
       Exact symbol pin names; INT2/FSYNC/CLKIN muxed pin -> NC. */
    { name:"IMU ICM-42688-P", gx:3, gy:1, parts:[
        { ref:"U2", q:"ICM-42688-P", tok:"icm-42688|42688-p|42688", col:0, row:0, map:{
            VDD:"+3V3", VDDIO:"+3V3", GND:"GNDA", VSS:"GNDA",
            SCLK:"SPI_SCLK", SCL:"SPI_SCLK", "SCL/SCLK":"SPI_SCLK",
            SDI:"SPI_MOSI", MOSI:"SPI_MOSI", SDA:"SPI_MOSI", "SDA/SDI":"SPI_MOSI",
            SDO:"SPI_MISO", MISO:"SPI_MISO", AD0:"SPI_MISO", "SDO/AD0":"SPI_MISO", "AD0/SDO":"SPI_MISO",
            CS:"IMU_CS", NCS:"IMU_CS", "AP_CS":"IMU_CS",
            INT1:"IMU_INT", INT:"IMU_INT", "INT1/INT":"IMU_INT",
            "AP_SDO/AP_AD0":"SPI_MISO",          // pin1  SDO=MISO
            "AP_SCL/AP_SCLK":"SPI_SCLK",         // pin13 SCLK
            "AP_SDA/AP_SDIO/AP_SDI":"SPI_MOSI",  // pin14 SDI=MOSI
            "INT2/FSYNC/CLKIN":null,             // pin9  muxed, all unused -> NC
            FSYNC:"GNDA", INT2:null, RESV:null, RSV:null, RESERVED:null, NC:null,
            EP:"GNDA", EPAD:"GNDA", PAD:"GNDA" } }
      ], passives:[
        { ref:"C16", kind:"C", val:"100n", a:"+3V3", b:"GNDA" },
        { ref:"C17", kind:"C", val:"1u",   a:"+3V3", b:"GNDA" }
      ] },

    /* ---------------- §11 Optical-flow PMW3901 + 1.8V LDO (cell 4,1)
       PMW3901 VDD on +1V8 (U10 LDO); VREG bypass-only; VDDIO on +3V3. */
    { name:"Optical-Flow PMW3901 + 1V8 LDO", gx:4, gy:1, parts:[
        { ref:"U8", q:"PMW3901", tok:"pmw3901|3901", col:0, row:0, map:{
            VDDIO:"+3V3", VDD:"+1V8", VDDA:"+1V8",
            VREG:"OF_VREG", VREGOUT:"OF_VREG",                 // internal reg output -> bypass only
            GND:"GNDA", VSS:"GNDA", GND_PAD:"GNDA",
            SCLK:"SPI_SCLK", SCK:"SPI_SCLK", SCL:"SPI_SCLK",
            MOSI:"SPI_MOSI", SDIO:"SPI_MOSI", SDI:"SPI_MOSI", MO:"SPI_MOSI",
            MISO:"SPI_MISO", SDO:"SPI_MISO", MI:"SPI_MISO",
            NCS:"OF_CS", CS:"OF_CS",
            MOTION:"OF_INT", MOT:"OF_INT", INT:"OF_INT",
            NRESET:"+3V3", RESET:"+3V3", RST:"+3V3",           // tied high (no reset driver)
            LED_N:null, "LED_N":null, LED:null,                // ref schematic: NC
            NC:null, DNC:null, EP:"GNDA", EPAD:"GNDA", PAD:"GNDA" } },
        { ref:"U10", q:"ME6211C18M5G", tok:"me6211c18|c18m5g|c18", col:2, row:0, map:{
            VIN:"+3V3", IN:"+3V3", VSS:"GNDA", GND:"GNDA",
            EN:"+3V3", CE:"+3V3", VOUT:"+1V8", OUT:"+1V8", NC:null, BP:null, BYP:null } }
      ], passives:[
        { ref:"C34", kind:"C", val:"1u",   a:"+3V3",    b:"GNDA" },  // U10 VIN
        { ref:"C19", kind:"C", val:"1u",   a:"+1V8",    b:"GNDA" },  // U10 VOUT + VDD bulk
        { ref:"C18", kind:"C", val:"100n", a:"+1V8",    b:"GNDA" },  // VDD decap
        { ref:"C35", kind:"C", val:"100n", a:"+3V3",    b:"GNDA" },  // VDDIO decap
        { ref:"C31", kind:"C", val:"4.7u", a:"OF_VREG", b:"GNDA" },  // VREG bypass bulk
        { ref:"C33", kind:"C", val:"100n", a:"OF_VREG", b:"GNDA" },  // VREG bypass HF
        { ref:"R21", kind:"R", val:"10k",  a:"OF_CS",   b:"+3V3" }
      ] },

    /* ---------------- §12 ToF VL53L4CD (cell 0,2) ------------------
       AVDD 2.6-3.5V OK on +3V3; all numbered grounds -> GNDA; DNC float. */
    { name:"ToF VL53L4CD", gx:0, gy:2, parts:[
        { ref:"U3", q:"VL53L4CD", tok:"vl53l4cd|53l4cd|vl53l4", col:0, row:0, map:{
            AVDD:"+3V3", VDD:"+3V3", AVDDVCSEL:"+3V3", "AVDD_VCSEL":"+3V3", VDDVCSEL:"+3V3", AVDDSENSOR:"+3V3",
            GND:"GNDA", GND1:"GNDA", GND2:"GNDA", GND3:"GNDA", GND4:"GNDA", GND5:"GNDA", GND6:"GNDA",
            AVSS:"GNDA", VSS:"GNDA", GNDVCSEL:"GNDA", "GND_VCSEL":"GNDA", AVSSVCSEL:"GNDA",
            SDA:"I2C_SDA", SCL:"I2C_SCL",
            XSHUT:"TOF_XSHUT", SHUT:"TOF_XSHUT",
            GPIO1:"TOF_INT", "GPIO1/INT":"TOF_INT", GPIO:"TOF_INT", INT:"TOF_INT",
            DNC:null, NC:null, EP:"GNDA", EPAD:"GNDA", PAD:"GNDA" } }
      ], passives:[
        { ref:"C20", kind:"C", val:"100n", a:"+3V3", b:"GNDA" },
        { ref:"C21", kind:"C", val:"10u",  a:"+3V3", b:"GNDA" },
        { ref:"R22", kind:"R", val:"10k",  a:"TOF_XSHUT", b:"+3V3" },
        { ref:"R23", kind:"R", val:"10k",  a:"TOF_INT",   b:"+3V3" }
      ] },

    /* ---------------- §13 Motor drivers x4 (cell 1,2) --------------
       Q row0, D(SS54) row1, 5017 solder pads MPnV row2 / MPnM row3. */
    { name:"Motor Drivers x4", gx:1, gy:2, parts:[
        { ref:"Q1", q:"AO3400A", tok:"ao3400", col:0, row:0, map:{ G:"Q1_G", GATE:"Q1_G", D:"M1", DRAIN:"M1", S:"GND", SOURCE:"GND", "#1":"Q1_G", "#2":"GND", "#3":"M1", EP:"GND" } },
        { ref:"Q2", q:"AO3400A", tok:"ao3400", col:1, row:0, map:{ G:"Q2_G", GATE:"Q2_G", D:"M2", DRAIN:"M2", S:"GND", SOURCE:"GND", "#1":"Q2_G", "#2":"GND", "#3":"M2", EP:"GND" } },
        { ref:"Q3", q:"AO3400A", tok:"ao3400", col:2, row:0, map:{ G:"Q3_G", GATE:"Q3_G", D:"M3", DRAIN:"M3", S:"GND", SOURCE:"GND", "#1":"Q3_G", "#2":"GND", "#3":"M3", EP:"GND" } },
        { ref:"Q4", q:"AO3400A", tok:"ao3400", col:3, row:0, map:{ G:"Q4_G", GATE:"Q4_G", D:"M4", DRAIN:"M4", S:"GND", SOURCE:"GND", "#1":"Q4_G", "#2":"GND", "#3":"M4", EP:"GND" } },
        { ref:"D1", q:"SS54", tok:"ss54", col:0, row:1, map:{ A:"M1", ANODE:"M1", K:"VSYS", KA:"VSYS", C:"VSYS", CATHODE:"VSYS", KATHODE:"VSYS" } },
        { ref:"D2", q:"SS54", tok:"ss54", col:1, row:1, map:{ A:"M2", ANODE:"M2", K:"VSYS", KA:"VSYS", C:"VSYS", CATHODE:"VSYS", KATHODE:"VSYS" } },
        { ref:"D3", q:"SS54", tok:"ss54", col:2, row:1, map:{ A:"M3", ANODE:"M3", K:"VSYS", KA:"VSYS", C:"VSYS", CATHODE:"VSYS", KATHODE:"VSYS" } },
        { ref:"D4", q:"SS54", tok:"ss54", col:3, row:1, map:{ A:"M4", ANODE:"M4", K:"VSYS", KA:"VSYS", C:"VSYS", CATHODE:"VSYS", KATHODE:"VSYS" } },
        { ref:"MP1V", q:"5017 test point", tok:"5017", col:0, row:2, map:{ "1":"VSYS","#1":"VSYS",TP:"VSYS",PAD:"VSYS",P1:"VSYS" } },
        { ref:"MP2V", q:"5017 test point", tok:"5017", col:1, row:2, map:{ "1":"VSYS","#1":"VSYS",TP:"VSYS",PAD:"VSYS",P1:"VSYS" } },
        { ref:"MP3V", q:"5017 test point", tok:"5017", col:2, row:2, map:{ "1":"VSYS","#1":"VSYS",TP:"VSYS",PAD:"VSYS",P1:"VSYS" } },
        { ref:"MP4V", q:"5017 test point", tok:"5017", col:3, row:2, map:{ "1":"VSYS","#1":"VSYS",TP:"VSYS",PAD:"VSYS",P1:"VSYS" } },
        { ref:"MP1M", q:"5017 test point", tok:"5017", col:0, row:3, map:{ "1":"M1","#1":"M1",TP:"M1",PAD:"M1",P1:"M1" } },
        { ref:"MP2M", q:"5017 test point", tok:"5017", col:1, row:3, map:{ "1":"M2","#1":"M2",TP:"M2",PAD:"M2",P1:"M2" } },
        { ref:"MP3M", q:"5017 test point", tok:"5017", col:2, row:3, map:{ "1":"M3","#1":"M3",TP:"M3",PAD:"M3",P1:"M3" } },
        { ref:"MP4M", q:"5017 test point", tok:"5017", col:3, row:3, map:{ "1":"M4","#1":"M4",TP:"M4",PAD:"M4",P1:"M4" } }
      ], passives:[
        { ref:"R24", kind:"R", val:"47",   a:"PWM1", b:"Q1_G" },  { ref:"R25", kind:"R", val:"100k", a:"Q1_G", b:"GND" },
        { ref:"R26", kind:"R", val:"47",   a:"PWM2", b:"Q2_G" },  { ref:"R27", kind:"R", val:"100k", a:"Q2_G", b:"GND" },
        { ref:"R28", kind:"R", val:"47",   a:"PWM3", b:"Q3_G" },  { ref:"R29", kind:"R", val:"100k", a:"Q3_G", b:"GND" },
        { ref:"R30", kind:"R", val:"47",   a:"PWM4", b:"Q4_G" },  { ref:"R31", kind:"R", val:"100k", a:"Q4_G", b:"GND" },
        { ref:"C22", kind:"C", val:"100n", a:"M1", b:"VSYS" },    { ref:"C23", kind:"C", val:"100n", a:"M2", b:"VSYS" },
        { ref:"C24", kind:"C", val:"100n", a:"M3", b:"VSYS" },    { ref:"C25", kind:"C", val:"100n", a:"M4", b:"VSYS" },
        { ref:"C26", kind:"C", val:"22u",  a:"VSYS", b:"GND" },   { ref:"C27", kind:"C", val:"22u",  a:"VSYS", b:"GND" }
      ] },

    /* ---------------- §14 Light dome WS2812B x2 (cell 2,2) --------- */
    { name:"Light Dome WS2812B", gx:2, gy:2, parts:[
        { ref:"LED1", q:"WS2812B", tok:"ws2812", col:0, row:0, map:{
            VDD:"VSYS", VCC:"VSYS", "5V":"VSYS", VSS:"GND", GND:"GND",
            DIN:"LED1_DIN", DI:"LED1_DIN", DATA:"LED1_DIN", IN:"LED1_DIN",
            DOUT:"WS_D2", DO:"WS_D2", OUT:"WS_D2", NC:null } },
        { ref:"LED2", q:"WS2812B", tok:"ws2812", col:2, row:0, map:{
            VDD:"VSYS", VCC:"VSYS", "5V":"VSYS", VSS:"GND", GND:"GND",
            DIN:"WS_D2", DI:"WS_D2", DATA:"WS_D2", IN:"WS_D2",
            DOUT:"WS_DOUT", DO:"WS_DOUT", OUT:"WS_DOUT", NC:null } }
      ], passives:[
        { ref:"R32", kind:"R", val:"330",  a:"WS_DIN", b:"LED1_DIN" },
        { ref:"C28", kind:"C", val:"100n", a:"VSYS",   b:"GND" },
        { ref:"C29", kind:"C", val:"100n", a:"VSYS",   b:"GND" }
      ] }
  ];

  /* ============================ BUILD ================================ */
  L("=== FINAL whole-board schematic — "+SECTIONS.length+" sections on one A0 page ===");
  await discoverProps();
  var totParts=0, totSkip=0, totPass=0;

  for(var s=0;s<SECTIONS.length;s++){
    var sec=SECTIONS[s];
    var baseX = MARGIN_X + sec.gx*CELL_W, baseY = MARGIN_Y + sec.gy*CELL_H;
    L("---- ["+(s+1)+"/"+SECTIONS.length+"] "+sec.name+"  @cell("+sec.gx+","+sec.gy+") base("+baseX+","+baseY+") ----");
    await labelSection(sec.name, baseX, baseY);

    // place named parts on the sub-grid; track the deepest part row
    var maxRow=0;
    for(var i=0;i<sec.parts.length;i++){
      var p=sec.parts[i]; if((p.row||0)>maxRow) maxRow=p.row||0;
      var x=baseX + (p.col||0)*PART_DX, y=baseY + LABEL_H + (p.row||0)*PART_DY;
      if(await placePart(p,x,y)) totParts++; else totSkip++;
      await sleep(150);
    }
    // passives tile in a block BELOW the parts (computed per-section, no overlap)
    var passY0 = baseY + LABEL_H + (maxRow+1)*PART_DY + PASS_GAP;
    for(var m=0;m<sec.passives.length;m++){
      var pa=sec.passives[m];
      var px=baseX + (m%PASS_COLS)*PASS_DX, py=passY0 + Math.floor(m/PASS_COLS)*PASS_DY;
      if(await placePassive(pa,px,py)) totPass++;
      await sleep(150);
    }
  }

  L("=== FINAL DONE: "+totParts+" parts placed, "+totSkip+" skipped, "+totPass+" passives ===");
  if(totSkip) L("SKIPPED parts: ensure EasyEDA is ONLINE; read the SKIP/UNMATCHED lines & re-run.");
  L("Watch UNMATCHED — esp. Dn SS54 (A/K), U2 ICM exact pins, LED1/2 DIN/DOUT, U1/U9 pins.");
  L("NEXT 1: Design (D) > Annotate Designator > Range: Current Schematic > Custom Start 1.");
  L("NEXT 2: add GNDA<->GND net-tie (0Ω/NetTie); add D7 OFF_TMR diode (build_sheet §5, verify polarity).");
  L("NEXT 3: Design > Check Nets — reconcile each net vs net_connection.md §19.");
  try{ eda.sys_ToastMessage.showMessage("FINAL: "+totParts+" parts + "+totPass+" passives, "+totSkip+" skipped — see [FINAL] console.",6); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.slice(-70).join("\n")); }catch(e){}
})();
