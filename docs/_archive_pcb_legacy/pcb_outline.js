/* ============================================================================
 * Techcrus "Light Dome" — STEP 1 ONLY: draw the board outline (EasyEDA Pro PCB)
 * Draws a BOARD_MM x BOARD_MM square on the Board Outline layer (id 11) and
 * clears any stray outline lines first. Run on the PCB doc, then verify, then
 * run pcb_place.js for the component placement.
 * Layer ids confirmed on this build: Board Outline = 11 · units = mil (39.37/mm).
 * Ctrl+Z undoes it.
 * ========================================================================== */
(async function () {
  var BOARD_MM = 45;            // board edge (mm) — set to your sphere-allowed max
  var BASE_X = 0, BASE_Y = 0;   // board lower-left (mil)
  var U = 39.3700787;           // mil per mm
  var L_OUTLINE = 11;           // Board Outline Layer
  var W = Math.round(0.15*U);   // outline line width (~0.15 mm)
  var LOG=[]; function L(m){ LOG.push(""+m); try{ console.log("[OUTLINE] "+m); }catch(e){} }
  function X(mm){ return Math.round(BASE_X + mm*U); }
  function Y(mm){ return Math.round(BASE_Y + mm*U); }

  // 1) clear stray outline lines (layer 11) + any left on 53 from earlier runs
  try{ var all=await eda.pcb_PrimitiveLine.getAll();
    if(Array.isArray(all)){ for(var i=0;i<all.length;i++){ if(all[i].layer===11||all[i].layer===53){ try{ await eda.pcb_PrimitiveLine.delete(all[i].primitiveId); }catch(e){} } } } }catch(e){}

  // 2) draw the square (4 segments) on the Board Outline layer
  async function seg(x1,y1,x2,y2){ try{ await eda.pcb_PrimitiveLine.create({layerId:L_OUTLINE,startX:x1,startY:y1,endX:x2,endY:y2,width:W}); return true; }catch(e){ L("seg fail: "+(e&&e.message||e)); return false; } }
  var a=X(0), b=Y(0), c=X(BOARD_MM), d=Y(BOARD_MM);
  var ok = await seg(a,b,c,b); await seg(c,b,c,d); await seg(c,d,a,d); await seg(a,d,a,b);
  L(ok ? ("board outline "+BOARD_MM+"x"+BOARD_MM+"mm drawn on layer "+L_OUTLINE) : "outline draw FAILED");
  try{ if(eda.pcb_Document&&eda.pcb_Document.zoomToBoardOutline) await eda.pcb_Document.zoomToBoardOutline(); }catch(e){}
  try{ eda.sys_ToastMessage.showMessage("Board outline "+BOARD_MM+"x"+BOARD_MM+"mm drawn — verify, then run pcb_place.js.",5); }catch(e){}
  try{ eda.sys_MessageBox.showInformationMessage(LOG.join("\n")); }catch(e){}
})();
