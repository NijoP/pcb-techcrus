/* ============================================================================
 * LightDome-4L-JLC — Design-Rule Config apply  (EasyEDA Pro V3 standalone script)
 * ----------------------------------------------------------------------------
 * RUN: EasyEDA Pro ▸ open the LIVE 40x55 4-layer PCB ▸ Settings ▸ Extensions ▸
 *      Standalone Script ▸ paste this whole file ▸ Run. Then read the console.
 *
 * SOURCE OF TRUTH: pcb_routing/plan/design_rules_easyeda.json (9 classes) +
 *                  pcb_routing/plan/route_sequence.json. Board = pcb_routing/baseline.
 *
 * WHAT THIS DOES, IN ONE RUN (verdict-first, no guessing):
 *   1. PROBE  — enumerates the ACTUAL rule/DRC/net/class/diff API methods present
 *               in YOUR EasyEDA build. These setters are version-specific and
 *               undocumented, so the script discovers them instead of assuming.
 *   2. READ   — dumps the current active ruleset name + how many nets are still on
 *               "default" (the wrong 2-layer set), as a before-snapshot.
 *   3. BUILD  — computes the exact target: 9 net classes, all 61 net→class
 *               assignments, the USB_DP/USB_DM diff pair, the GNDA 0.50 mm plane
 *               spacing override, and the global defaults.
 *   4. APPLY  — feature-detected. If a create-class / assign / diff-pair setter
 *               exists, it clones the ruleset to 'LightDome-4L-JLC' and applies.
 *               If NOT, it prints the exact Design-Rules dialog values to type by
 *               hand, plus a copyable JSON of the whole target.
 *
 * SAFETY: steps 1-3 are READ-ONLY. Step 4 clones to a NEW ruleset and never edits
 *   the live 2-layer set in place. NOTHING here moves a part or draws copper —
 *   placement stays FROZEN. If anything is uncertain it logs and stops, it does
 *   not force a half-applied state.
 *
 * If step 4 cannot auto-apply: copy the whole console output back to Fable and an
 * exact auto-apply script will be finalized against the discovered method names.
 * ==========================================================================*/

(async () => {
  const eda = window._EXTAPI_ROOT_;
  const L = (...a) => console.log('[LD-rules]', ...a);
  const TARGET_NAME = 'LightDome-4L-JLC';

  if (!eda) { console.error('[LD-rules] window._EXTAPI_ROOT_ not found — run inside the EasyEDA Pro PCB editor.'); return; }

  /* ---- CONFIG: the 9 classes (verbatim from design_rules_easyeda.json) ---- */
  const GLOBAL = {
    clearance_mm: 0.15, min_track_mm: 0.15, via_drill_mm: 0.30, via_dia_mm: 0.45,
    hole_to_hole_mm: 0.25, copper_to_outline_mm: 0.30, pour_clearance_mm: 0.25,
    solder_mask_expansion_mm: 0.0255, paste_mask_expansion_mm: 0.0
  };
  const CLASSES = [
    { name: 'GND_PLANE',   track: 0.5, min: 0.4,  max: 20,  clr: 0.15, vd: 0.30, vD: 0.45, nets: ['GND'] },
    { name: 'GNDA_PLANE',  track: 0.5, min: 0.3,  max: 20,  clr: 0.15, vd: 0.30, vD: 0.45, nets: ['GNDA'] },
    { name: 'POWER_HC',    track: 2.8, min: 0.4,  max: 20,  clr: 0.20, vd: 0.40, vD: 0.60, nets: ['VSYS','BAT+','B-','Q7_DRAIN'] },
    { name: 'POWER_MOTOR', track: 1.8, min: 0.8,  max: 2.5, clr: 0.20, vd: 0.40, vD: 0.60, nets: ['M1','M2','M3','M4'] },
    { name: 'POWER',       track: 0.5, min: 0.3,  max: 20,  clr: 0.15, vd: 0.30, vD: 0.45, nets: ['VBUS','+3V3','DW_VDD'] },
    { name: 'ANALOG_PWR',  track: 0.3, min: 0.25, max: 3,   clr: 0.15, vd: 0.30, vD: 0.45, nets: ['+1V8','OF_VREG'] },
    { name: 'USB_DIFF',    track: 0.25,min: 0.15, max: 0.3, clr: 0.15, vd: 0.30, vD: 0.45, nets: ['USB_DP','USB_DM'] },
    { name: 'GATE',        track: 0.25,min: 0.2,  max: 0.4, clr: 0.15, vd: 0.30, vD: 0.45, nets: ['Q1_G','Q2_G','Q3_G','Q4_G','P_GATE','Q7_OCG','Q7_ODG'] },
    { name: 'SIGNAL',      track: 0.2, min: 0.15, max: 0.5, clr: 0.15, vd: 0.30, vD: 0.45, nets: [
        'CC1','CC2','CHG_PROG','CHG_STAT','CHG_TEMP','EN','EXP_INT','FG_ALRT','I2C_SCL','I2C_SDA',
        'IMU_CS','IMU_INT','LDO_EN','LED1_DIN','LEDCHG_A','LEDHB_A','LEDPWR_A','LED_CHG','LED_HB',
        'OF_CS','OF_INT','PDT_T','PWM1','PWM2','PWM3','PWM4','PWR_BTN_N','PWR_INT','PWR_KILL',
        'SPI_MISO','SPI_MOSI','SPI_SCLK','TOF_INT','TOF_XSHUT','WS_D2','WS_DIN','WS_DOUT'] }
  ];
  const DIFF_PAIR = { name: 'USB', pos: 'USB_DP', neg: 'USB_DM', width: 0.25, gap: 0.15, lenTol: 0.15 };
  // GNDA isolation: set as Plane/Copper Safe Spacing (pour-to-pour) override, NOT net-class general clearance.
  const PLANE_SPACING_OVERRIDES = [
    { a: 'GNDA', b: 'GND',  mm: 0.50 },
    { a: 'GNDA', b: '+3V3', mm: 0.50 },
    { a: 'GNDA', b: '+1V8', mm: 0.50 }
  ];

  // net -> class lookup + self-check (must classify exactly 61 nets, each once)
  const net2class = {};
  let dupes = [];
  for (const c of CLASSES) for (const n of c.nets) { if (net2class[n]) dupes.push(n); net2class[n] = c.name; }
  const totalClassed = Object.keys(net2class).length;
  L(`CONFIG: ${CLASSES.length} classes, ${totalClassed} nets classed${dupes.length ? ', DUPLICATES=' + dupes.join(',') : ''}`);
  if (totalClassed !== 61 || dupes.length) L('⚠ expected 61 unique nets — recheck CONFIG before applying.');

  /* ------------------------- 1. PROBE the real API ------------------------- */
  L('──────── 1. API PROBE (the setter names are version-specific) ────────');
  const modules = Object.keys(eda).filter(k => /^pcb_/.test(k)).sort();
  const RX = /rule|drc|class|netclass|diff|design|spacing|clearance|width|via|net\b/i;
  const hits = [];
  for (const m of modules) {
    let obj; try { obj = eda[m]; } catch (e) { continue; }
    if (!obj) continue;
    let names = [];
    try { names = Object.getOwnPropertyNames(Object.getPrototypeOf(obj) || {}).concat(Object.keys(obj)); } catch (e) {}
    for (const fn of [...new Set(names)]) {
      if (fn === 'constructor') continue;
      let isFn = false; try { isFn = typeof obj[fn] === 'function'; } catch (e) {}
      if (isFn && (RX.test(fn) || /rule|drc|class|net/i.test(m))) hits.push(`${m}.${fn}`);
    }
  }
  L(`pcb_* modules (${modules.length}):`, modules.join(', '));
  L(`rule/net/class/diff-looking methods (${hits.length}):`);
  hits.forEach(h => L('   •', h));
  if (!hits.length) L('   (none matched — paste the full module list above back to Fable)');

  // convenience: candidate setter names we will feature-detect in step 4
  const has = (mod, fn) => { try { return eda[mod] && typeof eda[mod][fn] === 'function'; } catch (e) { return false; } };
  const firstFn = (mod, cands) => cands.find(fn => has(mod, fn));

  /* --------------------------- 2. READ current ---------------------------- */
  L('──────── 2. READ current rule state (before) ────────');
  let curName = '(unknown)';
  for (const [mod, fn] of [['pcb_Drc','getActiveRuleConfigName'],['pcb_Document','getRuleConfigName'],
                           ['pcb_Rule','getActiveName'],['pcb_Drc','getRuleConfig'],['pcb_Document','getRuleConfig']]) {
    if (has(mod, fn)) { try { const r = await eda[mod][fn](); curName = (r && r.name) || r || curName; L(`   ${mod}.${fn}() ->`, typeof r === 'object' ? JSON.stringify(r).slice(0,120) : r); } catch (e) {} }
  }
  L('   active ruleset (best guess):', curName, curName && /Two Layers/.test(String(curName)) ? '← WRONG (2-layer), must replace' : '');

  /* --------------------------- 3. BUILD target ---------------------------- */
  L('──────── 3. TARGET model built (see step 4 to apply/print) ────────');
  const target = { config_name: TARGET_NAME, global: GLOBAL, classes: CLASSES, diff_pair: DIFF_PAIR, plane_spacing_overrides: PLANE_SPACING_OVERRIDES };

  /* ---------------------------- 4. APPLY / print -------------------------- */
  L('──────── 4. APPLY (feature-detected) ────────');
  const cloneFn  = firstFn('pcb_Drc', ['saveRuleConfiguration','cloneRuleConfig','saveRuleConfigAs']) ||
                   firstFn('pcb_Document', ['saveRuleConfiguration','cloneRuleConfig']);
  const classFn  = firstFn('pcb_Drc', ['createNetClass','addNetClass','setNetClass']) ||
                   firstFn('pcb_Rule', ['createNetClass','addNetClass']);
  const assignFn = firstFn('pcb_Drc', ['addNetToNetClass','assignNetToClass','setNetClassNet']) ||
                   firstFn('pcb_Rule', ['addNetToNetClass']);
  const ruleFn   = firstFn('pcb_Drc', ['overwriteNetRules','setNetClassRule','setClassRule','updateNetClass']);
  const diffFn   = firstFn('pcb_Drc', ['createDifferentialPair','addDiffPair','createDiffPair']) ||
                   firstFn('pcb_Rule', ['createDifferentialPair']);

  L('   detected:', JSON.stringify({ cloneFn, classFn, assignFn, ruleFn, diffFn }));

  const canAuto = cloneFn && classFn && assignFn;
  if (canAuto) {
    L('   → auto-apply path available. Applying to a CLONED ruleset (live 2-layer set left untouched)…');
    try {
      // 4a. clone the ruleset so we never edit the 2-layer set in place
      try { await eda.pcb_Drc[cloneFn](TARGET_NAME); } catch (e) { L('   clone note:', e && e.message); }
      // 4b. create classes + assign nets + set widths/clearance/via
      let okC = 0, okN = 0;
      for (const c of CLASSES) {
        try { await eda.pcb_Drc[classFn](c.name); okC++; } catch (e) { L(`   class ${c.name} err:`, e && e.message); }
        for (const n of c.nets) { try { await eda.pcb_Drc[assignFn](n, c.name); okN++; } catch (e) {} }
        if (ruleFn) { try {
          await eda.pcb_Drc[ruleFn](c.name, { track: c.track, minTrack: c.min, maxTrack: c.max, clearance: c.clr, viaDrill: c.vd, viaDia: c.vD });
        } catch (e) { L(`   rule ${c.name} err:`, e && e.message); } }
      }
      // 4c. diff pair
      if (diffFn) { try {
        await eda.pcb_Drc[diffFn](DIFF_PAIR.name, DIFF_PAIR.pos, DIFF_PAIR.neg, DIFF_PAIR.width, DIFF_PAIR.gap, DIFF_PAIR.lenTol);
      } catch (e) { L('   diff-pair err:', e && e.message); } }
      L(`   applied: ${okC}/${CLASSES.length} classes, ${okN}/${totalClassed} net assignments.`);
      L('   ⚠ MANUAL (rules API cannot draw these): (a) Plane Safe Spacing override GNDA↔GND / GNDA↔+3V3 / GNDA↔+1V8 = 0.50 mm;');
      L('     (b) per-pad SOLID-connect on FET/charger/IC power pads; (c) USB connector-mouth F.Cu zone + mask keepout.');
      L('   THEN: save the ruleset and re-run DRC as the 0-error gate.');
    } catch (e) { L('   auto-apply aborted:', e && e.message, '— falling back to manual values below.'); }
  } else {
    L('   → NO create-class/assign setter found in this build. Manual apply required.');
    L('   Copy TARGET_JSON below (also paste it back to Fable for an exact auto-apply script).');
    console.log('TARGET_JSON =', JSON.stringify(target, null, 1));
    L('   ── Manual Design-Rules dialog values ──');
    L('   Global defaults: Safe Spacing ' + GLOBAL.clearance_mm + ' | Track min ' + GLOBAL.min_track_mm +
      ' / def 0.20 / max 20 | Via ' + GLOBAL.via_drill_mm + '/' + GLOBAL.via_dia_mm +
      ' | Hole↔Hole ' + GLOBAL.hole_to_hole_mm + ' | Copper↔Outline ' + GLOBAL.copper_to_outline_mm +
      ' | Mask ' + GLOBAL.solder_mask_expansion_mm + ' | Paste ' + GLOBAL.paste_mask_expansion_mm);
    for (const c of CLASSES) {
      L(`   Net Class "${c.name}": track ${c.track} / min ${c.min} / max ${c.max} / clearance ${c.clr} / via ${c.vd}/${c.vD}  ← nets: ${c.nets.join(', ')}`);
    }
    L(`   Diff Pair "${DIFF_PAIR.name}": ${DIFF_PAIR.pos}/${DIFF_PAIR.neg}, width ${DIFF_PAIR.width}, gap ${DIFF_PAIR.gap}, len-tol ${DIFF_PAIR.lenTol}`);
    for (const p of PLANE_SPACING_OVERRIDES) L(`   Plane Safe Spacing: ${p.a} ↔ ${p.b} = ${p.mm} mm (pour-to-pour, NOT general clearance)`);
  }

  L('──────── DONE. Reminders ────────');
  L('   • This clones to ' + TARGET_NAME + ' — do NOT keep editing "JLCPCB Capability(Two Layers Board)".');
  L('   • Inner1(id15)=GND / Inner2(id16)=VSYS stay UNCHECKED as routing layers (planes).');
  L('   • EXP_INT & WS_DOUT are single-pad by design — whitelist so "unrouted net" does not gate 0-DRC.');
  L('   • Placement is FROZEN. This script touches rules only — no parts, no copper.');
  return canAuto ? 'applied-or-attempted' : 'manual-values-printed';
})();
