(async () => {
  const R = [];
  const P = s => R.push(s);
  try {
    const comps = await eda.pcb_PrimitiveComponent.getAll();
    let px = 0, py = 0;
    for (const c of comps.slice(0, 5)) { const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.primitiveId); if (pins && pins.length) { px = pins[0].x; py = pins[0].y; break; } }
    const x0 = px + 600, y0 = py; // scratch area (internal units)
    const pts = [[x0, y0 - 100], [x0 + 200, y0 - 100], [x0 + 200, y0 + 100], [x0, y0 + 100]];

    // 1. reveal param names from the function source (minified but often keeps names)
    try { P('POUR.src=' + eda.pcb_PrimitivePour.create.toString().replace(/\s+/g,' ').slice(0, 220)); } catch (e) {}
    try { P('POURED.arity=' + (eda.pcb_PrimitivePoured && eda.pcb_PrimitivePoured.create ? eda.pcb_PrimitivePoured.create.length : 'NA')); } catch (e) {}

    // 2. MathPolygon
    let poly = null;
    try { poly = await eda.pcb_MathPolygon.createPolygon(pts); P('MathPolygon.createPolygon OK type=' + (poly && (poly.primitiveType || typeof poly))); } catch (e) { P('MathPolygon ERR ' + (e && e.message).slice(0,40)); }

    // 3. Pour.create signature sweep (9 args). Try polygon object + many orderings.
    const pourSigs = [
      ['polyObj:net,layer,poly', ['GND', 1, poly]],
      ['polyObj:layer,net,poly', [1, 'GND', poly]],
      ['net,layer,poly,fill,clr', ['GND', 1, poly, 0, 10]],
      ['net,layer,pts,extra', ['GND', 1, pts, 0, 10, 0, 0, false, false]],
      ['net,layer,flatpts', ['GND', 1, pts.flat()]],
      ['obj', [{ net: 'GND', layer: 1, polygon: poly, pointArr: pts }]]
    ];
    let pourOK = false;
    for (const [name, args] of pourSigs) {
      try {
        const before = (await eda.pcb_PrimitivePour.getAll()).length;
        const id = await eda.pcb_PrimitivePour.create(...args);
        const after = (await eda.pcb_PrimitivePour.getAll()).length;
        if (after > before) { P('POUR OK [' + name + '] id=' + JSON.stringify(id).slice(0,60)); pourOK = true; try { await eda.pcb_PrimitivePour.delete(id || (await eda.pcb_PrimitivePour.getAll()).slice(-1)[0].primitiveId); } catch (e) {} break; }
        else P('POUR [' + name + '] no-add');
      } catch (e) { P('POUR [' + name + '] ERR ' + (e && String(e.message)).slice(0,26)); }
    }

    // 4. Region.create (arity 6) and Fill.create (arity 6)
    for (const mod of ['pcb_PrimitiveRegion', 'pcb_PrimitiveFill']) {
      const sigs = [['net,layer,pts', ['GND', 1, pts]], ['net,layer,poly', ['GND', 1, poly]], ['layer,pts', [1, pts]], ['net,layer,flat', ['GND', 1, pts.flat()]]];
      for (const [name, args] of sigs) {
        try {
          const before = (await eda[mod].getAll()).length;
          const id = await eda[mod].create(...args);
          const after = (await eda[mod].getAll()).length;
          if (after > before) { P(mod + ' OK [' + name + ']'); try { await eda[mod].delete(id || (await eda[mod].getAll()).slice(-1)[0].primitiveId); } catch (e) {} break; }
        } catch (e) { P(mod + ' [' + name + '] ERR ' + (e && String(e.message)).slice(0,22)); }
      }
    }
    P('SUMMARY pourOK=' + pourOK);
  } catch (e) { P('FATAL ' + (e && e.message)); }
  eda.sys_MessageBox.showInformationMessage('POURPROBE::' + R.join(' || '));
})();
