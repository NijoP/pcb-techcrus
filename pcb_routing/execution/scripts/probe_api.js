(async () => {
  try {
    const out = [];
    const mods = Object.keys(eda).filter(k => /^pcb_/.test(k)).sort();
    out.push('nmods=' + mods.length);
    // modules whose methods decide script-vs-UI for routing + rules
    const interest = [
      'pcb_PrimitiveLine','pcb_PrimitiveTrack','pcb_PrimitiveVia','pcb_PrimitivePour',
      'pcb_PrimitiveFill','pcb_PrimitiveRegion','pcb_PrimitivePolyline','pcb_PrimitiveArc',
      'pcb_Drc','pcb_Rule','pcb_DesignRule','pcb_Net','pcb_NetClass','pcb_Layer',
      'pcb_Document','pcb_Route','pcb_AutoRouter','pcb_Setting'
    ];
    for (const m of interest) {
      if (!eda[m]) continue;
      let names = [];
      try { names = [...new Set(Object.getOwnPropertyNames(Object.getPrototypeOf(eda[m]) || {}).concat(Object.keys(eda[m])))]; } catch (e) {}
      names = names.filter(n => n !== 'constructor' && (() => { try { return typeof eda[m][n] === 'function'; } catch (e) { return false; } })());
      if (names.length) out.push(m + '{' + names.join(',') + '}');
    }
    // any module (beyond interest) with a create/route/pour/rule-looking method
    const extra = [];
    for (const m of mods) {
      if (interest.includes(m)) continue;
      let names = [];
      try { names = [...new Set(Object.getOwnPropertyNames(Object.getPrototypeOf(eda[m]) || {}).concat(Object.keys(eda[m])))]; } catch (e) {}
      const hot = names.filter(n => /create|route|pour|rule|class|diffpair|autoroute|plane|region|fill/i.test(n) && (() => { try { return typeof eda[m][n] === 'function'; } catch (e) { return false; } })());
      if (hot.length) extra.push(m + '{' + hot.join(',') + '}');
    }
    if (extra.length) out.push('EXTRA=' + extra.join(';'));
    out.push('ALL=' + mods.join(','));
    eda.sys_MessageBox.showInformationMessage('APIPROBE::' + out.join(' || '));
  } catch (e) {
    eda.sys_MessageBox.showInformationMessage('APIPROBE-ERR::' + (e && e.message));
  }
})();
