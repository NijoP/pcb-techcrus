(async () => {
  const R = [];
  const push = s => R.push(s);
  try {
    // learn coordinate scale from a real component pad
    const comps = await eda.pcb_PrimitiveComponent.getAll();
    let px = 0, py = 0, gotPad = false;
    for (const c of comps.slice(0, 5)) {
      const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.primitiveId);
      if (pins && pins.length) { px = pins[0].x; py = pins[0].y; gotPad = true; break; }
    }
    push('padXY=' + Math.round(px) + ',' + Math.round(py));
    // arities
    for (const m of ['pcb_PrimitiveLine','pcb_PrimitiveVia','pcb_PrimitivePour','pcb_PrimitiveRegion','pcb_PrimitiveFill','pcb_PrimitivePolyline']) {
      push(m + '.arity=' + (eda[m] && eda[m].create ? eda[m].create.length : 'NA'));
    }
    // scratch spot: offset from the pad, on a clear area
    const sx = px + 400, sy = py; // ~10mm to the side (mil)

    // --- LINE: known V3 sig create(net, layer, x1,y1,x2,y2) ---
    try {
      const before = (await eda.pcb_PrimitiveLine.getAll()).length;
      const id = await eda.pcb_PrimitiveLine.create('', 1, sx, sy, sx + 200, sy);
      const after = (await eda.pcb_PrimitiveLine.getAll()).length;
      push('LINE create -> id=' + JSON.stringify(id) + ' d=' + (after - before));
      if (after > before) { try { const nid = (typeof id !== 'undefined' && id) ? id : (await eda.pcb_PrimitiveLine.getAll()).slice(-1)[0].primitiveId; await eda.pcb_PrimitiveLine.delete(nid); push('LINE deleted'); } catch (e) { push('LINE del ERR ' + e.message); } }
    } catch (e) { push('LINE create ERR: ' + (e && e.message)); }

    // --- VIA: try create(net, x, y) then create(net, x, y, drill, dia) ---
    let viaOK = false;
    for (const args of [['GND', sx + 300, sy], ['GND', sx + 300, sy, 12, 18], [{net:'GND', x: sx + 300, y: sy}]]) {
      try {
        const before = (await eda.pcb_PrimitiveVia.getAll()).length;
        const id = await eda.pcb_PrimitiveVia.create(...(Array.isArray(args) ? args : [args]));
        const after = (await eda.pcb_PrimitiveVia.getAll()).length;
        if (after > before) { push('VIA create OK sig=' + JSON.stringify(args) + ' id=' + JSON.stringify(id)); viaOK = true; try { const nid = (id) ? id : (await eda.pcb_PrimitiveVia.getAll()).slice(-1)[0].primitiveId; await eda.pcb_PrimitiveVia.delete(nid); push('VIA deleted'); } catch (e) {} break; }
        else push('VIA sig ' + JSON.stringify(args) + ' -> no add');
      } catch (e) { push('VIA sig ' + JSON.stringify(args).slice(0,40) + ' ERR: ' + (e && e.message)); }
    }

    // --- POUR: the hard one. try several signatures on layer 1, a small square ---
    const sq = [[sx + 500, sy - 100], [sx + 700, sy - 100], [sx + 700, sy + 100], [sx + 500, sy + 100]];
    const flat = sq.flat();
    const pourSigs = [
      ['GND', 1, sq],
      ['GND', 1, flat],
      [1, 'GND', sq],
      ['GND', 1, [sq]],
      [{net:'GND', layer:1, pointArr: sq}]
    ];
    let pourOK = false;
    for (const args of pourSigs) {
      try {
        const before = (await eda.pcb_PrimitivePour.getAll()).length;
        const id = await eda.pcb_PrimitivePour.create(...args);
        const after = (await eda.pcb_PrimitivePour.getAll()).length;
        if (after > before) { push('POUR create OK sig=' + JSON.stringify(args).slice(0,60) + ' id=' + JSON.stringify(id)); pourOK = true; try { const nid = (id) ? id : (await eda.pcb_PrimitivePour.getAll()).slice(-1)[0].primitiveId; await eda.pcb_PrimitivePour.delete(nid); push('POUR deleted'); } catch (e) {} break; }
        else push('POUR sig ' + JSON.stringify(args).slice(0,30) + ' -> no add');
      } catch (e) { push('POUR sig ' + JSON.stringify(args).slice(0,30) + ' ERR: ' + (e && String(e.message)).slice(0,50)); }
    }
    push('SUMMARY viaOK=' + viaOK + ' pourOK=' + pourOK);
  } catch (e) { push('FATAL ' + (e && e.message)); }
  eda.sys_MessageBox.showInformationMessage('CREATEPROBE::' + R.join(' || '));
})();
