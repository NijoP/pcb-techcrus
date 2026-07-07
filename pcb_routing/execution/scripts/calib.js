(async () => {
  const R=[]; const P=s=>R.push(s);
  try {
    // board outline bbox (layer 11) in data units
    const lines = await eda.pcb_PrimitiveLine.getAll();
    let mnx=1e15,mny=1e15,mxx=-1e15,mxy=-1e15,nol=0;
    for (const l of lines){ const ly=l.layer; if(ly==11){ nol++; mnx=Math.min(mnx,l.startX,l.endX); mxx=Math.max(mxx,l.startX,l.endX); mny=Math.min(mny,l.startY,l.endY); mxy=Math.max(mxy,l.startY,l.endY);} }
    P('outlineLines='+nol+' dataBBox='+[mnx,mny,mxx,mxy].map(v=>Math.round(v)).join(','));
    // convert the 4 corners to canvas/screen coords
    const conv = async (x,y)=>{ try{ const c=await eda.pcb_Document.convertDataOriginToCanvasOrigin(x,y); return Math.round(c.x)+','+Math.round(c.y);}catch(e){ return 'ERR:'+e.message.slice(0,20);} };
    P('TL='+await conv(mnx,mny)+' BR='+await conv(mxx,mxy)+' TR='+await conv(mxx,mny)+' BL='+await conv(mnx,mxy));
    // check for stray pours/fills my earlier draw may have created
    P('pours='+(await eda.pcb_PrimitivePour.getAll()).length+' fills='+(await eda.pcb_PrimitiveFill.getAll()).length+' regions='+(await eda.pcb_PrimitiveRegion.getAll()).length);
  } catch(e){ P('ERR '+e.message); }
  eda.sys_MessageBox.showInformationMessage('CALIB::'+R.join(' || '));
})();
