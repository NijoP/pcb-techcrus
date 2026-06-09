/* ============================================================================
 * Techcrus "Light Dome" — MOTOR DRIVERS ×4 section generator   (EasyEDA Pro)
 * Source of truth: docs/build_sheet.md §13 / net_connection.md §14
 * Same engine as the other section scripts.
 *
 * Per channel n=1..4 (low-side N-FET, each drives up to 2 motors in parallel):
 *   Qn AO3400A : G=Qn_G(gate node)  D=Mn  S=GND
 *   Dn SS54    : A=Mn  K=VSYS        (5A flyback/freewheel — polarity is CRITICAL)
 *   MPnV/MPnM  : VSYS / Mn solder pads (no connector; motor across VSYS->Mn)
 *   Rg(n)  47  : PWMn -> Qn_G        (R24/26/28/30, 47R gate series — GPIO-safe peak)
 *   Rgs(n) 100k: Qn_G -> GND         (R25/27/29/31, pulldown => OFF at boot)
 *   C(n)  100n : Mn -> VSYS          (C22/23/24/25, motor-terminal EMI cap)
 * Shared bulk: C26 22uF, C27 22uF  (VSYS->GND, at the FET cluster)
 *
 * ⚠ REVIEW NOTES:
 *   - Dn = SS54 (5A, SMC/DO-214AB) — upsized from SS14 (1A) for the ~4-5A
 *     channel sizing (2 motors). Larger footprint; check PCB room at layout.
 *   - Parallel-FET Qn' (C-10) is DNP — NOT placed here (populate after thermal test).
 *   - Diodes mapped by NAME (A/K). If a symbol uses numbered pins it will log
 *     UNMATCHED — do NOT guess flyback polarity; report the pin names.
 *
 * RUN: open the MOTORS page (NEW PAGE of the SAME schematic — see CLAUDE.md) >
 *      F12 > Settings>Extensions>Standalone Script > paste > Run Script.
 *      THEN: Design (D) > Annotate (project-wide).
 * ========================================================================== */
(async function () {
  var BASE_X = 300, BASE_Y = 250, OUT = 90, LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[MOT] "+m); }catch(e){} }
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
  // UNI-ROYAL 0603WAF sub-100Ω 1% codes: 10..99Ω => "<3sig>J" (47->470J, 33->330J);
  // 1..9.99Ω => "<d>R<dd>" (4.7->4R70); <1Ω => "R<ddd>".  (verified: 0603WAF470JT5E = 47Ω)
  function rLowCode(R){
    if(R>=10) return (""+Math.round(R*10))+"J";
    if(R>=1){ var s2=(""+Math.round(R*100)); while(s2.length<3) s2="0"+s2; return s2.slice(0,1)+"R"+s2.slice(1); }
    var s3=(""+Math.round(R*1000)); while(s3.length<3) s3="0"+s3; return "R"+s3;
  }
  function valueCode(kind,val){
    if(kind==="C") return eia(capPF(val),1,100);          // C:22uF=226,100nF=104
    var R=ohms(val); if(R==null) return null;
    return R>=100 ? eia(R,100,1000) : rLowCode(R);          // R>=100:100k=1003 ; R<100:33=33R0
  }
  async function pickPassive(kind,val){
    var code = valueCode(kind,val);
    var queries=[ valStr(kind,val)+" 0603 "+(kind==="R"?"resistor":"capacitor") ];
    if(kind==="C") queries.push(valStr(kind,val)+" 0603 X7R capacitor");
    if(kind==="R"){ var Rv=ohms(val); if(Rv!=null && Rv<100) queries.unshift("0603WAF"+rLowCode(Rv)+"T5E"); } // exact UNI-ROYAL PN: 47Ω=0603WAF470JT5E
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

  // ---- MOTOR block (build_sheet §13) — build 4 channels in a loop ----------
  var Q_REF  = ["Q1","Q2","Q3","Q4"];
  var D_REF  = ["D1","D2","D3","D4"];
  var RG_REF = ["R24","R26","R28","R30"];   // gate series 47R
  var RGS_REF= ["R25","R27","R29","R31"];   // gate pulldown 100k
  var C_REF  = ["C22","C23","C24","C25"];   // motor-terminal 100n
  // motor connection = SOLDER PADS (no connector): 2 test-point pads per channel
  // (MPnV=VSYS, MPnM=Mn). Size the pads for motor-wire gauge at PCB layout.
  var MPV_REF= ["MP1V","MP2V","MP3V","MP4V"];
  var MPM_REF= ["MP1M","MP2M","MP3M","MP4M"];
  var PARTS = [], PASSIVES = [];
  for (var n=1; n<=4; n++){
    var i=n-1, M="M"+n, PWM="PWM"+n, G="Q"+n+"_G", col=i;
    // [ref, query, token, pinMap, dx, dy]
    PARTS.push([ Q_REF[i], "AO3400A", "ao3400",
      { G:G, GATE:G, D:M, DRAIN:M, S:"GND", SOURCE:"GND", EP:"GND" }, col, 0 ]);
    PARTS.push([ D_REF[i], "SS54", "ss54",   // 5A flyback (SMC); map by NAME only — don't guess polarity
      { A:M, ANODE:M, K:"VSYS", KA:"VSYS", C:"VSYS", CATHODE:"VSYS", KATHODE:"VSYS" }, col, 1 ]);
    // solder pads = Keystone 5017 single-pad SMT test point (1 pin). Enlarge the
    // copper pad for motor-wire gauge/current at PCB layout.
    PARTS.push([ MPV_REF[i], "5017 test point", "5017",
      { "1":"VSYS", "#1":"VSYS", TP:"VSYS", PAD:"VSYS", P1:"VSYS", PIN:"VSYS" }, col, 2 ]);
    PARTS.push([ MPM_REF[i], "5017 test point", "5017",
      { "1":M, "#1":M, TP:M, PAD:M, P1:M, PIN:M }, col, 2.6 ]);
    // per-channel passives
    PASSIVES.push([ RG_REF[i], "R", "47",   PWM, G ]);     // PWMn -> gate (47R: GPIO-safe peak)
    PASSIVES.push([ RGS_REF[i],"R", "100k", G,  "GND" ]);  // gate -> GND (boot-off)
    PASSIVES.push([ C_REF[i],  "C", "100n", M,  "VSYS" ]); // motor EMI cap
  }
  // shared bulk
  PASSIVES.push(["C26","C","22u","VSYS","GND"]);
  PASSIVES.push(["C27","C","22u","VSYS","GND"]);

  L("=== MOTORS ×4 — build_sheet §13 ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var p=0;p<PARTS.length;p++){
    var P=PARTS[p], x=BASE_X+(P[4]||0)*700, y=BASE_Y+(P[5]||0)*430;
    var dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no match for '"+P[2]+"' (go ONLINE / add by hand)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+x+","+y+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,x,y,undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wirePins(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){ var px=BASE_X+(m%7)*240, py=BASE_Y+1450+Math.floor(m/7)*220;
    if(await placePassive(PASSIVES[m], px, py)) pp++; await sleep(150); }

  L("=== MOTORS: "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  if(skipped) L("Skipped parts: re-run ONLINE, or check the search token (esp. the header).");
  L("Check UNMATCHED — esp. Dn (flyback): if pins are numbered, REPORT names, don't guess polarity.");
  L("Verify per channel: Qn G=Qn_G/D=Mn/S=GND · Dn A=Mn/K=VSYS · MPnV=VSYS/MPnM=Mn (pads) ·");
  L("  Rg PWMn->Qn_G (47R) · Rgs Qn_G->GND (100k) · Cn Mn->VSYS (100n) · C26/C27 22u VSYS-GND.");
  L("Then run  Design (D) > Annotate (project-wide).  Verify vs build_sheet §13.");
  try{ eda.sys_ToastMessage.showMessage("MOTORS: "+placed+" parts + "+pp+" passives — see [MOT] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
