/* ============================================================================
 * EasyEDA SECTION SCHEMATIC TEMPLATE  —  edit ONLY the CONFIG block.
 * ----------------------------------------------------------------------------
 * One section per file. Connectivity is by NET NAME (named wire stubs), so the
 * netlist is correct regardless of placement. Run in:
 *   Settings > Extensions > Standalone Script  (open F12 Console first).
 * After running:  Design (D) > Annotate  (project-wide) for unique designators.
 *
 * The engine below is proven — it: token-matches parts (never blind [0]),
 * rejects resistor/cap ARRAYS, routes net stubs by pin rotation (no shorts),
 * normalizes pin names, retries the (rate-limited) online search, and logs
 * SKIP / UNMATCHED / wire-FAIL so you can fix-and-rerun.
 * ========================================================================== */
(async function () {
  /* ====================== CONFIG — EDIT THIS ONLY ====================== */
  var SECTION = "CHARGER";          // label for logs
  var BASE_X = 400, BASE_Y = 300;   // where to start placing on the page

  // PARTS: [ref, searchQuery, matchToken(s, |-separated), pinMap, dx, dy]
  //   pinMap keys = symbol PIN NAME (or "#<pinNumber>"); value = NET (null = no-connect)
  var PARTS = [
    ["U1","TP4056","tp4056",
      {VCC:"VBUS",CE:"VBUS",BAT:"BAT+",PROG:"CHG_PROG",TEMP:"CHG_TEMP",
       CHRG:"CHG_STAT",STDBY:null,EP:"GND",GND:"GND"}, 0, 0]
  ];

  // PASSIVES: [ref, "R"|"C", value, netA(pin1), netB(pin2)]
  var PASSIVES = [
    ["R1","R","2k","CHG_PROG","GND"],
    ["R2","R","10k","CHG_TEMP","GND"],
    ["R3","R","1k","CHG_STAT","+3V3"],
    ["C1","C","10u","BAT+","GND"],
    ["C2","C","1u","VBUS","GND"]
  ];

  var OUT = 90;   // net-label stub length (longer = labels clear the symbol body)
  /* ===================== END CONFIG — engine below ===================== */

  var LOG = [];
  function L(m){ LOG.push(""+m); try{ console.log("[GEN] "+m); }catch(e){} }
  function sleep(ms){ return new Promise(function(r){ try{ setTimeout(r,ms); }catch(e){ r(); } }); }
  function sign(v){ return v>0?1:(v<0?-1:0); }

  async function searchRetry(q){
    for(var k=0;k<4;k++){
      try{ return await eda.lib_Device.search(q); }
      catch(e){ L("  search try "+(k+1)+"/4 '"+q+"': "+(e&&e.message||e)); await sleep(800); }
    }
    L("  search GAVE UP '"+q+"' (online search erroring — wait & re-run)"); return null;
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
  // axis from pin rotation (horizontal pin -> horizontal stub), direction from centroid
  function pinDir(pin, mx, my){
    var r = ((Number(pin.rotation)||0)%360+360)%360;
    if(r===0 || r===180) return [sign(pin.x-mx)||1, 0];
    return [0, sign(pin.y-my)||1];
  }
  // value + type passive picker; rejects ARRAYS; prefers a clean single
  function valStr(kind,v){ return kind==="R"
    ? v.replace(/R$/,"Ω").replace(/k$/,"kΩ").replace(/M$/,"MΩ")
    : v.replace(/n$/,"nF").replace(/u$/,"uF").replace(/p$/,"pF"); }
  function isArray(n){ var s=(n||"").toLowerCase(); return /^4d\d|cay16|cay10|exb-|exb_|isolated|array|network|网络|\brn\b/.test(s); }
  function isWrongType(n,kind){ var s=(n||"").toLowerCase();
    if(kind==="R") return /(x7r|x5r|np0|c0g|\bcap\b|capacitor)/.test(s) && !/(res|ohm|waf|rc0603|crcw|erj)/.test(s);
    return /(resistor|\bres\b|0603waf|crcw|erj)/.test(s) && !/(cap|x7r|x5r|np0|c0g|cl10|cl05|grm|gcm)/.test(s); }
  // value verification via EIA code in the part name (online search is non-deterministic)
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
  function valueCode(kind,val){ // C:1uF=105,100nF=104; R>=100:100k=1003,5.1k=5101; R<100:33=33R0
    if(kind==="C") return eia(capPF(val),1,100);
    var R=ohms(val); if(R==null) return null;
    return R>=100 ? eia(R,100,1000) : rLowCode(R);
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
    if(seen.length){ if(code) L("    VALUE MISMATCH: wanted "+val+" (code "+code+") — none matched; picked "+seen[0].name+" — VERIFY"); else L("    -> "+seen[0].name); return seen[0]; }
    return null;
  }
  var DESIG_KEY=null;
  async function discoverProps(){ try{ var n=await eda.sch_PrimitiveComponent.getAllPropertyNames();
    if(Array.isArray(n)) DESIG_KEY=n.filter(function(k){return /designat|refdes|prefix/i.test(k);})[0]||null; }catch(e){} }
  async function setDesignator(comp, ref){   // best-effort; Annotate is the reliable path
    var pid=comp&&comp.primitiveId; if(pid==null||!eda.sch_PrimitiveComponent.modify) return;
    var tries=[]; if(DESIG_KEY){ var o={}; o[DESIG_KEY]=ref; tries.push(o); }
    tries.push({designator:ref},{Designator:ref});
    for(var i=0;i<tries.length;i++){ try{ await eda.sch_PrimitiveComponent.modify(pid,tries[i]); }catch(e){} }
  }
  async function wireByMap(ref, comp, map){
    var pid=comp&&comp.primitiveId; if(pid==null) return;
    var pins=[]; try{ pins=await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid)||[]; }catch(e){ return; }
    if(!pins.length) return;
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } mx/=pins.length; my/=pins.length;
    for(var i=0;i<pins.length;i++){ var p=pins[i], net=netForPin(map,p);
      if(net===undefined){ L("  UNMATCHED "+ref+" #"+p.pinNumber+" '"+p.pinName+"'"); continue; }
      if(net===null) continue;
      var d=pinDir(p,mx,my);
      try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], net); }
      catch(e){ L("  wire FAIL "+ref+" '"+net+"' @("+p.x+","+p.y+"): "+(e&&e.message||e)); }
    }
  }
  async function wireTwoPin(comp, netA, netB){
    var pid=comp&&comp.primitiveId; if(pid==null) return;
    var pins=[]; try{ pins=await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid)||[]; }catch(e){ return; }
    var mx=0,my=0; for(var i=0;i<pins.length;i++){ mx+=pins[i].x; my+=pins[i].y; } if(pins.length){ mx/=pins.length; my/=pins.length; }
    for(var i=0;i<pins.length;i++){ var p=pins[i], net=(String(p.pinNumber)==="1")?netA:netB; // by pin NUMBER (order-safe)
      var d=pinDir(p,mx,my);
      try{ await eda.sch_PrimitiveWire.create([p.x,p.y,p.x+d[0]*OUT,p.y+d[1]*OUT], net); }catch(e){} }
  }

  L("=== "+SECTION+" — section build ===");
  await discoverProps();
  var placed=0, skipped=0;
  for(var n=0;n<PARTS.length;n++){
    var P=PARTS[n], x=BASE_X+(P[4]||0)*700, y=BASE_Y+(P[5]||0)*450;
    var dev=await pick(P[1],P[2]);
    if(!dev){ L("SKIP "+P[0]+" — no match for token '"+P[2]+"' (add by hand / go online)"); skipped++; await sleep(150); continue; }
    L("SELECTED "+P[0]+" = "+dev.name+" @("+x+","+y+")");
    var comp; try{ comp=await eda.sch_PrimitiveComponent.create(dev,x,y,undefined,0); }
    catch(e){ L("create FAIL "+P[0]+": "+(e&&e.message||e)); skipped++; await sleep(150); continue; }
    await setDesignator(comp,P[0]); await wireByMap(P[0],comp,P[3]); placed++; await sleep(150);
  }
  var pp=0;
  for(var m=0;m<PASSIVES.length;m++){
    var pa=PASSIVES[m], px=BASE_X+(m%6)*260, py=BASE_Y+650+Math.floor(m/6)*230;
    var dev2=await pickPassive(pa[1],pa[2]);
    if(!dev2){ L("passive "+pa[0]+" ("+pa[2]+") not found"); await sleep(150); continue; }
    var c2; try{ c2=await eda.sch_PrimitiveComponent.create(dev2,px,py); }catch(e){ await sleep(150); continue; }
    await setDesignator(c2,pa[0]); L("  "+pa[0]+" = "+dev2.name);
    await wireTwoPin(c2, pa[3], pa[4]); pp++; await sleep(150);
  }
  L("=== "+SECTION+": "+placed+" parts, "+skipped+" skipped, "+pp+" passives ===");
  L("Designators: run  Design (D) > Annotate (PROJECT-WIDE).  Then verify vs build_sheet.");
  try{ eda.sys_ToastMessage.showMessage(SECTION+": "+placed+" parts + "+pp+" passives — see [GEN] console.",4); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
