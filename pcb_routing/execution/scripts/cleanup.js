(async () => {
  const R=[]; const P=s=>R.push(s);
  try {
    for (const mod of ['pcb_PrimitivePour','pcb_PrimitiveFill','pcb_PrimitiveRegion']) {
      const all = await eda[mod].getAll();
      let del=0;
      for (const p of all) { try { await eda[mod].delete(p.primitiveId); del++; } catch(e){} }
      P(mod+': found='+all.length+' deleted='+del);
    }
    // re-verify
    P('AFTER pours='+(await eda.pcb_PrimitivePour.getAll()).length+' fills='+(await eda.pcb_PrimitiveFill.getAll()).length+' regions='+(await eda.pcb_PrimitiveRegion.getAll()).length);
  } catch(e){ P('ERR '+e.message); }
  eda.sys_MessageBox.showInformationMessage('CLEANUP::'+R.join(' || '));
})();
