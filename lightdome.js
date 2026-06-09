/* ============================================================================
 * Techcrus "Light Dome" — LIGHT DOME section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md §14 / net_connection.md §15
 * Same engine as the other section scripts.
 *
 * Parts:  LED1, LED2  WS2812B (2-LED 1-wire chain; scales to N)
 *         [option: SK6812 on +3V3 — C-9/OQ-09, steadier colour at low batt]
 * Passives: R32 330Ω data series · C28/C29 100nF per-LED decouple
 *
 * Nets (build_sheet §14):
 *   LED1: VDD=VSYS GND=GND DIN=LED1_DIN(=R32 junction) DOUT=WS_D2
 *   LED2: VDD=VSYS GND=GND DIN=WS_D2               DOUT=WS_DOUT
 *   R32 330Ω: WS_DIN(IO10) -> LED1_DIN  ·  C28/C29 100nF VSYS->GND
 *
 * ⚠ LOGIC LEVEL: WS2812B DIN VIH ≈ 0.7×VDD. On VSYS=4.2V that's ~2.94V; the
 *   3.3V GPIO clears it (in-spec, margin tightest at full batt). Only LED1.DIN
 *   matters (LED2 is driven by LED1.DOUT at VSYS). SK6812@+3V3 is the robust
 *   alternative (3.3V->3.3V) — see C-9/OQ-09.
 *
 * RUN: open the LIGHTDOME page (NEW PAGE of the SAME schematic — see CLAUDE.md) >
 *      F12 > Settings>Extensions>Standalone Script > paste > Run Script.
 *      THEN: Design (D) > Annotate (project-wide).
 * ========================================================================== */
(async function () {
  var BASE_X = 400, BASE_Y = 300, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[LED] "+m); }catch(e){} }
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
  function rLowCode(R){
    if(R>=10) return (""+Math.round(R*10))+"J";
    if(R>=1){ var s2=(""+Math.round(R*100)); while(s2.length<3) s2="0"+s2; return s2.slice(0,1)+"R"+s2.slice(1); }
    var s3=(""+Math.round(R*1000)); while(s3.length<3) s3="0"+s3; return "R"+s3;
  }
  function valueCode(kind,val){ // C:100nF=104; R>=100:330=3300,100k=1003; R<100:47=470J
    if(kind==="C") return eia(capPF(val),1,100);
    var R=ohms(val); if(R==null) return null;
    return R>=100 ? eia(R,100,1000) : rLowCode(R);
  }
  async function pickPassive(kind,val){
    var code = valueCode(kind,val);
    var queries=[ valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor") ];
    if(kind==="C") queries.push(valStr(kind,val)+" 0603 X7R capacitor");
    if(kind==="R"){ var Rv=ohms(val); if(Rv!=null && Rv<100) queries.unshift("0603WAF"+rLowCode(Rv)+"T5E"); }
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

  // ---- LIGHT DOME block (build_sheet §14) ---------------------------------
  // [ref, query, token, pinMap, dx, dy]
  //   WS2812B (5050): VDD/VSS/DIN/DOUT. DIN of LED1 = R32 junction (LED1_DIN).
  var PARTS = [
    ["LED1","WS2812B","ws2812",
      { VDD:"VSYS", VCC:"VSYS", "5V":"VSYS", VSS:"GND", GND:"GND",
        DIN:"LED1_DIN", DI:"LED1_DIN", DATA:"LED1_DIN", IN:"LED1_DIN",
        DOUT:"WS_D2", DO:"WS_D2", OUT:"WS_D2", NC:null }, 0, 0],
    ["LED2","WS2812B","ws2812",
      { VDD:"VSYS", VCC:"VSYS", "5V":"VSYS", VSS:"GND", GND:"GND",
        DIN:"WS_D2", DI:"WS_D2", DATA:"WS_D2", IN:"WS_D2",
        DOUT:"WS_DOUT", DO:"WS_DOUT", OUT:"WS_DOUT", NC:null }, 1, 0]
  ];
  var PASSIVES = [
    ["R32","R","330","WS_DIN","LED1_DIN"],   // data series on IO10
    ["C28","C","100n","VSYS","GND"],          // LED1 decouple
    ["C29","C","100n","VSYS","GND"]           // LED2 decouple
  ];

  L("=== LIGHT DOME section — build_sheet §14 (WS2812B ×2) ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var P=PARTS[n], x=BASE_X+(P[4]||0)*700, y=BASE_Y+(P[5]||0)*450;
    var dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no WS2812B match (go ONLINE; or SK6812 per C-9)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+x+","+y+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,x,y,undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wirePins(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%6)*260, py=BASE_Y+550;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== LIGHT DOME: "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  if(skipped) L("Skipped: WS2812B not matched — make sure EasyEDA is ONLINE, then re-run.");
  L("Check UNMATCHED — if DIN/DOUT are numbered pins, REPORT names (chain direction is critical).");
  L("Verify: LED1 DIN=LED1_DIN/DOUT=WS_D2 · LED2 DIN=WS_D2/DOUT=WS_DOUT · R32 WS_DIN->LED1_DIN ·");
  L("  VDD=VSYS, GND=GND, C28/C29 100n VSYS-GND. (SK6812@+3V3 is the C-9 alternative.)");
  L("Then run  Design (D) > Annotate (project-wide).  Verify vs build_sheet §14.");
  try{ eda.sys_ToastMessage.showMessage("LIGHT DOME: "+placed+" parts + "+pp+" passives — see [LED] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
