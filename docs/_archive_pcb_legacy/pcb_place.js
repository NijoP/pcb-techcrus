/* ============================================================================
 * Techcrus "Light Dome" — TWO-LAYER, INDUSTRIAL-SPACING PLACEMENT  (v11)
 * Region plan: docs/21. Fixes v10's fatal flaw: everything was on TOP at 0.25 mm
 * clearance → sub-mm gaps, unroutable. v11:
 *   • USE BOTH LAYERS — decoupling CAPS go on the BOTTOM under their IC (short via,
 *     halves top-side density); ICs/connectors/FETs/LEDs/resistors on TOP;
 *     optical+ToF stay BOTTOM-centre (face-down). Bottom-centre = GNDA island (reserved).
 *   • SPACING — courtyard clearance 0.6 mm/side ⇒ ≥1.2 mm gaps, enforced per-layer.
 *   • SELF-DRC — after placing, measure REAL pairwise courtyard gaps (placed pad
 *     geometry + body margin) and report every same-layer pair < 0.4 mm. 0 = clean.
 *   • Pin-aware (decap on power pin, gate-R at FET gate) + rotation to current flow.
 * Layers Top=1 Bottom=2 Outline=11. units=mil(39.37/mm). Run via Advanced ▸ Run Script.
 * ========================================================================== */
(async function () {
  var U=39.3700787, BW=70, BH=35, L_TOP=1, L_BOT=2, L_OUT=11;
  var CLR=0.8, P=0.4, EDGE=0.5, MINGAP=0.5, BODY=0.3, RES=16, RELAX_TARGET=0.65; // v18-good spacing (spread power fixed the cram)
  function X(x){return Math.round(x*U);} function Y(y){return Math.round(y*U);}
  var LOG=[]; function L(m){LOG.push(""+m);} L("=== Light Dome 70x35 — v21 restore v18-good + spread fallback ===");

  /* outline */
  try{ var ls=await eda.pcb_PrimitiveLine.getAll(); if(Array.isArray(ls)) for(var i=0;i<ls.length;i++){ try{ await eda.pcb_PrimitiveLine.delete(ls[i].primitiveId);}catch(e){} } }catch(e){}
  async function seg(a,b,c,d){ try{ await eda.pcb_PrimitiveLine.create("",L_OUT,a,b,c,d); return 1;}catch(e){return 0;} }
  await seg(X(0),Y(0),X(BW),Y(0)); await seg(X(BW),Y(0),X(BW),Y(BH)); await seg(X(BW),Y(BH),X(0),Y(BH)); await seg(X(0),Y(BH),X(0),Y(0));
  L("outline 70x35 redrawn (4 segs, layer 11)");

  var comps=[]; try{ comps=await eda.pcb_PrimitiveComponent.getAll(); }catch(e){}
  function mpn(c){return (((c.manufacturerId||"")+" "+(c.supplierId||""))+"").toLowerCase();}
  function desig(c){return ((c.designator||"")+"").toUpperCase();}
  function pid(c){return c.primitiveId;}
  function nets(c){var s=[];try{for(var i=0;i<(c.pads||[]).length;i++){var n=c.pads[i].net;if(n)s.push((""+n).toUpperCase());}}catch(e){}return s;}
  function hasNet(c,re){var ns=nets(c);for(var i=0;i<ns.length;i++)if(re.test(ns[i]))return ns[i];return null;}
  function inflate(c,w,h){ if(/type-c|31-m-12/i.test(mpn(c))) return [w+1.0,h+1.0]; return [w,h]; } // only USB-C body > pad bbox (others overcorrected)
  async function realSize(c){try{var ps=await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(pid(c));if(!ps||!ps.length)return [2,1.2];
    var x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(var i=0;i<ps.length;i++){var pd=ps[i],w=(pd.pad&&pd.pad[1])||10,h=(pd.pad&&pd.pad[2])||10;x0=Math.min(x0,pd.x-w/2);x1=Math.max(x1,pd.x+w/2);y0=Math.min(y0,pd.y-h/2);y1=Math.max(y1,pd.y+h/2);}return inflate(c,(x1-x0)/U,(y1-y0)/U);}catch(e){return [2,1.2];}}
  async function pinsOf(c){var out=[];try{var ps=await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(pid(c));var pads=c.pads||[];for(var i=0;i<ps.length;i++){var nt=(ps[i].net||(pads[i]&&pads[i].net)||"")+"";out.push({x:ps[i].x/U,y:ps[i].y/U,net:nt.toUpperCase()});}}catch(e){}return out;}
  async function place(c,x,y,r,layer){try{await eda.pcb_PrimitiveComponent.modify(pid(c),{x:X(x),y:Y(y),rotation:r||0,layer:(layer==="B"?L_BOT:L_TOP)});return 1;}catch(e){try{await eda.pcb_PrimitiveComponent.modify(pid(c),{x:X(x),y:Y(y),rotation:r||0});return 1;}catch(e2){return 0;}}}

  /* per-layer occupancy with CLR spacing */
  var occT={},occB={};
  function cells(x,y,w,h){var o=[],a=Math.floor((x-w/2)/P),b=Math.floor((x+w/2)/P),cc=Math.floor((y-h/2)/P),dd=Math.floor((y+h/2)/P);for(var i=a;i<=b;i++)for(var j=cc;j<=dd;j++)o.push(i+"_"+j);return o;}
  function freeAt(occ,x,y,w,h){if(x-w/2<EDGE||x+w/2>BW-EDGE||y-h/2<EDGE||y+h/2>BH-EDGE)return false;var cs=cells(x,y,w,h);for(var i=0;i<cs.length;i++)if(occ[cs[i]])return false;return true;}
  function mark(occ,x,y,w,h){var cs=cells(x,y,w,h);for(var i=0;i<cs.length;i++)occ[cs[i]]=1;}
  function findSpot(occ,sx,sy,w,h,bx,by,maxR){if(freeAt(occ,sx,sy,w,h))return {x:sx,y:sy};for(var r=1;r<=Math.ceil(maxR/P);r++){var best=null,bd=1e9;for(var dx=-r;dx<=r;dx++)for(var dy=-r;dy<=r;dy++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;var x=sx+dx*P,y=sy+dy*P;if(!freeAt(occ,x,y,w,h))continue;var d=(dx*P-(bx||0))*(dx*P-(bx||0))+(dy*P-(by||0))*(dy*P-(by||0));if(d<bd){bd=d;best={x:x,y:y};}}if(best)return best;}return null;}
  function inReserve(x,y){return Math.abs(x-BW/2)<RES/2 && Math.abs(y-BH/2)<RES/2;}

  /* reserve bottom-centre sensor/GNDA island */
  mark(occB, BW/2, BH/2, RES, RES);

  var placed=[], anchorPid={}; // {cx,cy,w,h,lay,d,anchor}
  function record(c,x,y,w,h,lay,anchor){placed.push({cx:x,cy:y,w:w+2*BODY,h:h+2*BODY,lay:(lay==="B"?2:1),d:desig(c),anchor:!!anchor}); if(anchor)anchorPid[pid(c)]=1;}

  /* ---- region anchors (docs/21). ICs/connectors TOP; optical+ToF BOTTOM ---- */
  var ANCH=[
    ["pmw3901",33,16,0,"B","OPTICAL"],["vl53l4",40,16,0,"B","TOF"],["42688",33,23,0,"T","IMU"],["me6211c18",41,23,0,"T","V18"],
    ["esp32",12,18,0,"T","MCU"],["me6211c33",25,30,0,"T","LDO3"],["pcf8574",38,30,0,"T","EXP"],
    ["type-c",67,17.5,90,"T","USB"],["31-m-12",67,17.5,90,"T","USB"],["usblc6",55,5,0,"T","USB"],["tp4056",52,11,0,"T","CHG"],
    ["17048",53,26,0,"T","FG"],["dw01",60,29,0,"T","PROT"],["fs8205",67,29,0,"T","PROT"],["ao3401",46,10,0,"T","LATCH"],["ts-1187",44,3,0,"T","BTN"]
  ];
  // motor channels seeded CLEAR of region C (top-centre) and F (latch): top-right & bottom edges
  var MCH={"M1":{fx:49,fy:31,px:49,py:33.6},"M2":{fx:58,fy:31,px:58,py:33.6},"M3":{fx:30,fy:4,px:30,py:1.4},"M4":{fx:53,fy:4,px:53,py:1.4}};

  var done={},anchorPins=[],groupCnt={};
  var HARD={pmw3901:1,vl53l4:1,esp32:1,"type-c":1,"31-m-12":1}; // mandatory exact positions (centre/edges)
  for(var pass=0;pass<2;pass++){
   for(var a=0;a<ANCH.length;a++){var key=ANCH[a][0],ax=ANCH[a][1],ay=ANCH[a][2],ar=ANCH[a][3],al=ANCH[a][4],ag=ANCH[a][5];
    var isHard=HARD[key]?1:0; if((pass===0)!==(isHard===1))continue;
    for(var i=0;i<comps.length;i++){var c=comps[i];if(done[pid(c)])continue;if(mpn(c).indexOf(key)<0)continue;
      var s=await realSize(c); var w=(ar===90||ar===270)?s[1]:s[0],h=(ar===90||ar===270)?s[0]:s[1]; var occ=(al==="B")?occB:occT;
      var sp=isHard?{x:ax,y:ay}:(findSpot(occ,ax,ay,w+2*CLR,h+2*CLR,0,0,18)||{x:ax,y:ay});
      await place(c,sp.x,sp.y,ar,al); mark(occ,sp.x,sp.y,w+2*CLR,h+2*CLR); record(c,sp.x,sp.y,w,h,al,true); done[pid(c)]=1; groupCnt[ag]=(groupCnt[ag]||0)+1;
      var ps=await pinsOf(c); for(var k=0;k<ps.length;k++) anchorPins.push({net:ps[k].net,x:ps[k].x,y:ps[k].y,cx:sp.x,cy:sp.y,g:ag,n:0});
      break;}}}
  L("anchors: "+Object.keys(groupCnt).length);

  /* ---- FETs: motor→channel, latch→cluster (TOP). pins join pool ---- */
  var latchSlots=[[44,9],[50,9],[44,6],[50,6],[47,12]],li=0,motF=0,latF=0,padN=0;
  for(var i=0;i<comps.length;i++){var c=comps[i];if(done[pid(c)])continue;if(!/AO3400|AO3401/i.test(mpn(c)))continue;
    var mn=hasNet(c,/^M[1-4]$/),s=await realSize(c);
    if(mn){var Pm=MCH[mn];var sp=findSpot(occT,Pm.fx,Pm.fy,s[0]+2*CLR,s[1]+2*CLR,0,0,8)||{x:Pm.fx,y:Pm.fy};await place(c,sp.x,sp.y,0,"T");mark(occT,sp.x,sp.y,s[0]+2*CLR,s[1]+2*CLR);record(c,sp.x,sp.y,s[0],s[1],"T",true);done[pid(c)]=1;motF++;
      var ps=await pinsOf(c);for(var k=0;k<ps.length;k++)anchorPins.push({net:ps[k].net,x:ps[k].x,y:ps[k].y,cx:sp.x,cy:sp.y,g:mn,n:0});}
    else{var sl=latchSlots[li%latchSlots.length];li++;var sp=findSpot(occT,sl[0],sl[1],s[0]+2*CLR,s[1]+2*CLR,0,0,6)||{x:sl[0],y:sl[1]};
      await place(c,sp.x,sp.y,0,"T");mark(occT,sp.x,sp.y,s[0]+2*CLR,s[1]+2*CLR);record(c,sp.x,sp.y,s[0],s[1],"T",true);done[pid(c)]=1;latF++;
      var ps2=await pinsOf(c);for(var k=0;k<ps2.length;k++)anchorPins.push({net:ps2[k].net,x:ps2[k].x,y:ps2[k].y,cx:sp.x,cy:sp.y,g:"LATCH",n:0});}}
  for(var i=0;i<comps.length;i++){var c=comps[i];if(done[pid(c)])continue;var mn=hasNet(c,/^M[1-4]$/);if(!mn||!hasNet(c,/VSYS/)||/^[RCDLQ]/.test(desig(c)))continue;
    var Pm=MCH[mn],s=await realSize(c),sp=findSpot(occT,Pm.px,Pm.py,s[0]+2*CLR,s[1]+2*CLR,0,(Pm.py>BH/2?1:-1),6)||{x:Pm.px,y:Pm.py};
    await place(c,sp.x,sp.y,0,"T");mark(occT,sp.x,sp.y,s[0]+2*CLR,s[1]+2*CLR);record(c,sp.x,sp.y,s[0],s[1],"T",true);done[pid(c)]=1;padN++;}
  L("FETs motor:"+motF+" latch:"+latF+" pads:"+padN);

  /* ---- LEDs top-centre ---- */
  function isLED(c){return hasNet(c,/^WS_/)!=null||/ws2812|sk6812/i.test(mpn(c));}
  var ledX=29;
  for(var i=0;i<comps.length;i++){var c=comps[i];if(done[pid(c)])continue;if(!isLED(c)||/^[RC]/.test(desig(c)))continue;
    var s=await realSize(c),sp=findSpot(occT,ledX,32,s[0]+2*CLR,s[1]+2*CLR,0,1,8);if(sp){await place(c,sp.x,sp.y,0,"T");mark(occT,sp.x,sp.y,s[0]+2*CLR,s[1]+2*CLR);record(c,sp.x,sp.y,s[0],s[1],"T",true);var ps=await pinsOf(c);for(var k=0;k<ps.length;k++)anchorPins.push({net:ps[k].net,x:ps[k].x,y:ps[k].y,cx:sp.x,cy:sp.y,g:"LED",n:0});done[pid(c)]=1;ledX+=7;}}

  /* ---- passives: pin-aware, CAPS→bottom-first (decap under IC), R→top-first ---- */
  function prio(net){if(/^(GND|GNDA|B-)$/.test(net))return 0;if(/^(\+3V3|\+1V8|VSYS|VBUS|BAT\+|DW_VDD|OF_VREG)$/.test(net))return 2;return 5;}
  var rest=comps.filter(function(c){return !done[pid(c)];});
  var szCache={}; for(var i=0;i<rest.length;i++){szCache[pid(rest[i])]=await realSize(rest[i]);}
  rest.sort(function(a,b){var sa=szCache[pid(a)],sb=szCache[pid(b)];return (sb[0]*sb[1])-(sa[0]*sa[1]);});
  var pinT=0,pinB=0,fb=0,fail=0;
  for(var i=0;i<rest.length;i++){var c=rest[i],ns=nets(c),s=szCache[pid(c)];
    var best=null,bestScore=-1;
    for(var pI=0;pI<anchorPins.length;pI++){var ap=anchorPins[pI];if(ns.indexOf(ap.net)<0)continue;var score=prio(ap.net)*100-ap.n*7-((ap.g==="MCU"&&prio(ap.net)===5)?60:0);if(score>bestScore){bestScore=score;best=ap;}}
    var isCap=/^C/.test(desig(c));
    if(best){var dx=best.x-best.cx,dy=best.y-best.cy,d=Math.sqrt(dx*dx+dy*dy)||1,gap=Math.max(s[0],s[1])/2+0.8;var bx=dx/d*gap,by=dy/d*gap;
      var rot=(Math.abs(bx)>=Math.abs(by))?0:90,w=(rot===90)?s[1]:s[0],h=(rot===90)?s[0]:s[1];
      var tx=best.x+bx,ty=best.y+by;
      // preferred layer: caps -> bottom (unless under sensor reserve); resistors -> top
      var preferB = isCap && !inReserve(tx,ty);
      var occ1=preferB?occB:occT, occ2=preferB?occT:occB, lay1=preferB?"B":"T", lay2=preferB?"T":"B";
      var sp=findSpot(occ1,tx,ty,w+2*CLR,h+2*CLR,bx,by,7);
      if(sp){await place(c,sp.x,sp.y,rot,lay1);mark(occ1,sp.x,sp.y,w+2*CLR,h+2*CLR);record(c,sp.x,sp.y,w,h,lay1,false);best.n++;(lay1==="B")?pinB++:pinT++;done[pid(c)]=1;continue;}
      var sp2=findSpot(occ2,tx,ty,w+2*CLR,h+2*CLR,bx,by,7);
      if(sp2){await place(c,sp2.x,sp2.y,rot,lay2);mark(occ2,sp2.x,sp2.y,w+2*CLR,h+2*CLR);record(c,sp2.x,sp2.y,w,h,lay2,false);best.n++;(lay2==="B")?pinB++:pinT++;done[pid(c)]=1;continue;}
    }
    // fallback: SPREAD across empty zones (incl. open space near ESP32) so they don't pile up
    var w=s[0],h=s[1];
    var fbSeeds=[[10,8],[10,28],[18,8],[18,28],[26,8],[30,18],[14,18],[22,18]]; var fs=fbSeeds[fb%fbSeeds.length];
    var spF=findSpot(occB,fs[0],fs[1],w+2*CLR,h+2*CLR,0,0,30)||findSpot(occT,fs[0],fs[1],w+2*CLR,h+2*CLR,0,0,30);
    if(spF){var onB=freeAt(occB,spF.x,spF.y,w+2*CLR,h+2*CLR);var occF=onB?occB:occT,layF=onB?"B":"T";await place(c,spF.x,spF.y,0,layF);mark(occF,spF.x,spF.y,w+2*CLR,h+2*CLR);record(c,spF.x,spF.y,w,h,layF,false);fb++;done[pid(c)]=1;}else fail++;
  }
  L("passives @pin TOP:"+pinT+" BOTTOM:"+pinB+"  fallback:"+fb+"  unplaced:"+fail);
  var nTop=placed.filter(function(b){return b.lay===1;}).length,nBot=placed.filter(function(b){return b.lay===2;}).length;
  L("LAYER SPLIT  TOP:"+nTop+"  BOTTOM:"+nBot+"  (target ~balanced)");

  /* ---- RELAXATION on REAL pad geometry (origin-offset-proof) → enforce MINGAP ---- */
  async function realBox(c){ var ps=await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(pid(c)); if(!ps||!ps.length)return null;
    var x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(var j=0;j<ps.length;j++){var pd=ps[j],w=(pd.pad&&pd.pad[1])||10,h=(pd.pad&&pd.pad[2])||10;x0=Math.min(x0,pd.x-w/2);x1=Math.max(x1,pd.x+w/2);y0=Math.min(y0,pd.y-h/2);y1=Math.max(y1,pd.y+h/2);}
    var iw=inflate(c,(x1-x0)/U,(y1-y0)/U); return {cx:(x0+x1)/2/U,cy:(y0+y1)/2/U,w:iw[0],h:iw[1]}; }
  comps=await eda.pcb_PrimitiveComponent.getAll(); // REFRESH: placement moved everything; the start snapshot's x/y are stale (caused bad origin offsets)
  var RB=[];
  for(var i=0;i<comps.length;i++){var c=comps[i];var bx=await realBox(c);if(!bx)continue;
    RB.push({c:c,cx:bx.cx,cy:bx.cy,w:bx.w+2*BODY,h:bx.h+2*BODY,lay:c.layer,anchor:!!anchorPid[pid(c)],ox:(c.x/U)-bx.cx,oy:(c.y/U)-bx.cy});}
  function gapOf(A,B){var dxc=B.cx-A.cx,dyc=B.cy-A.cy,gx=Math.abs(dxc)-(A.w+B.w)/2,gy=Math.abs(dyc)-(A.h+B.h)/2;return (gx<0&&gy<0)?Math.max(gx,gy):(gx<0?gy:(gy<0?gx:Math.sqrt(gx*gx+gy*gy)));}
  function clamp(P){P.cx=Math.max(EDGE+P.w/2,Math.min(BW-EDGE-P.w/2,P.cx));P.cy=Math.max(EDGE+P.h/2,Math.min(BH-EDGE-P.h/2,P.cy));}
  var iters=0; for(var iter=0;iter<100;iter++){iters++;var moved=false;
    for(var a=0;a<RB.length;a++)for(var b=a+1;b<RB.length;b++){var A=RB[a],B=RB[b];if(A.lay!==B.lay)continue;
      var dxc=B.cx-A.cx,dyc=B.cy-A.cy,gx=Math.abs(dxc)-(A.w+B.w)/2,gy=Math.abs(dyc)-(A.h+B.h)/2;
      var gap=(gx<0&&gy<0)?Math.max(gx,gy):(gx<0?gy:(gy<0?gx:Math.sqrt(gx*gx+gy*gy)));
      if(gap>=RELAX_TARGET)continue;
      var amt=(RELAX_TARGET-gap)+0.05, ux,uy; if(gx>=gy){ux=(dxc>=0?1:-1);uy=0;}else{ux=0;uy=(dyc>=0?1:-1);}
      var mA=!A.anchor,mB=!B.anchor;
      if(mA&&mB){A.cx-=ux*amt/2;A.cy-=uy*amt/2;B.cx+=ux*amt/2;B.cy+=uy*amt/2;moved=true;}
      else if(mB){B.cx+=ux*amt;B.cy+=uy*amt;moved=true;}
      else if(mA){A.cx-=ux*amt;A.cy-=uy*amt;moved=true;}
      clamp(A);clamp(B);
    }
    if(!moved)break;
  }
  var movedN=0; for(var i=0;i<RB.length;i++){var P=RB[i];if(P.anchor)continue;try{await eda.pcb_PrimitiveComponent.modify(pid(P.c),{x:X(P.cx+P.ox),y:Y(P.cy+P.oy)});movedN++;}catch(e){}}
  L("relaxation: "+iters+" iters, moved "+movedN+" passives");

  /* ---- final verification reads the REAL board (origin-offset-proof) ---- */
  async function reverify(){ var RB3=[]; for(var i=0;i<comps.length;i++){var c=comps[i];var bx=await realBox(c);if(!bx)continue;RB3.push({c:c,cx:bx.cx,cy:bx.cy,w:bx.w+2*BODY,h:bx.h+2*BODY,lay:c.layer});} return RB3; }
  var RBf=await reverify();
  var viol=[]; for(var a=0;a<RBf.length;a++)for(var b=a+1;b<RBf.length;b++){var A=RBf[a],B=RBf[b];if(A.lay!==B.lay)continue;var g=gapOf(A,B);if(g<MINGAP)viol.push({p:(A.c.designator||"?")+"~"+(B.c.designator||"?"),g:Math.round(g*100)/100});}
  viol.sort(function(a,b){return a.g-b.g;});
  L("=== FINAL DRC (REAL geom): "+viol.length+" spacing violations (<"+MINGAP+"mm) ===");
  if(viol.length) L("worst: "+viol.slice(0,12).map(function(v){return v.p+":"+v.g;}).join("  "));
  else L("✓ ALL gaps >= "+MINGAP+"mm — industrial spacing met");

  try{if(eda.pcb_Document&&eda.pcb_Document.zoomToBoardOutline)await eda.pcb_Document.zoomToBoardOutline();}catch(e){}
  try{eda.sys_ToastMessage.showMessage("v11: TOP "+nTop+" BOT "+nBot+" · spacing-viol "+viol.length,9);}catch(e){}
  try{eda.sys_MessageBox.showInformationMessage(LOG.join("\n"));}catch(e){}
})();
