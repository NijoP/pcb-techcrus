(async () => {
  try {
    const comps = await eda.pcb_PrimitiveComponent.getAll();
    const nets = new Set();
    for (const c of comps) { const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.primitiveId); for (const p of pins) if (p.net) nets.add(p.net); }
    eda.sys_MessageBox.showInformationMessage('SMOKE-OK::comps=' + comps.length + '::nets=' + nets.size);
  } catch (e) {
    eda.sys_MessageBox.showInformationMessage('SMOKE-ERR::' + (e && e.message));
  }
})();
