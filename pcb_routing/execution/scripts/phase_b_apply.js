(async () => {
  const R = []; const P = s => R.push(s);
  const CLS = {
    'GND_PLANE': ['GND'],
    'GNDA_PLANE': ['GNDA'],
    'POWER_HC': ['VSYS', 'BAT+', 'B-', 'Q7_DRAIN'],
    'POWER_MOTOR': ['M1', 'M2', 'M3', 'M4'],
    'POWER': ['VBUS', '+3V3', 'DW_VDD'],
    'ANALOG_PWR': ['+1V8', 'OF_VREG'],
    'USB_DIFF': ['USB_DP', 'USB_DM'],
    'GATE': ['Q1_G', 'Q2_G', 'Q3_G', 'Q4_G', 'P_GATE', 'Q7_OCG', 'Q7_ODG'],
    'SIGNAL': ['CC1','CC2','CHG_PROG','CHG_STAT','CHG_TEMP','EN','EXP_INT','FG_ALRT','I2C_SCL','I2C_SDA','IMU_CS','IMU_INT','LDO_EN','LED1_DIN','LEDCHG_A','LEDHB_A','LEDPWR_A','LED_CHG','LED_HB','OF_CS','OF_INT','PDT_T','PWM1','PWM2','PWM3','PWM4','PWR_BTN_N','PWR_INT','PWR_KILL','SPI_MISO','SPI_MOSI','SPI_SCLK','TOF_INT','TOF_XSHUT','WS_D2','WS_DIN','WS_DOUT']
  };
  try {
    // 1. base the new ruleset on the 4-layer capability config
    try {
      const cfg4 = await eda.pcb_Drc.getRuleConfiguration('JLCPCB Capability(Multiple Layers Board)');
      if (cfg4) { await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg4); P('loaded 4L base'); }
    } catch (e) { P('4Lbase ERR ' + String(e.message).slice(0, 40)); }
    // 2. clone current -> new named ruleset
    try { await eda.pcb_Drc.saveRuleConfiguration('LightDome-4L-JLC'); P('cloned->LightDome-4L-JLC'); } catch (e) { P('save ERR ' + String(e.message).slice(0, 40)); }
    // 3. classes + net assignments
    let okc = 0, okn = 0, failn = [];
    for (const [name, nets] of Object.entries(CLS)) {
      try { await eda.pcb_Drc.createNetClass(name); okc++; } catch (e) { P('cls ' + name + ' ERR ' + String(e.message).slice(0, 30)); }
      for (const n of nets) { try { await eda.pcb_Drc.addNetToNetClass(name, n); okn++; } catch (e) { failn.push(n); } }
    }
    P('classes=' + okc + '/9 assigns=' + okn + '/61' + (failn.length ? ' FAILNETS=' + failn.join(',') : ''));
    // 4. USB differential pair
    try { await eda.pcb_Drc.createDifferentialPair('USB', 'USB_DP', 'USB_DM'); P('diffpair OK'); } catch (e) { P('diffpair ERR ' + String(e.message).slice(0, 40)); }
    // 5. persist + verify
    try { await eda.pcb_Drc.saveRuleConfiguration('LightDome-4L-JLC'); } catch (e) {}
    const cls = await eda.pcb_Drc.getAllNetClasses();
    const dps = await eda.pcb_Drc.getAllDifferentialPairs();
    P('VERIFY curCfg=' + await eda.pcb_Drc.getCurrentRuleConfigurationName());
    P('nClasses=' + (cls ? cls.length : 'NA') + ' names=' + JSON.stringify((cls || []).map(c => c.name || c.netClassName || c)).slice(0, 140));
    P('nDiffPairs=' + (dps ? dps.length : 'NA'));
  } catch (e) { P('FATAL ' + e.message); }
  eda.sys_MessageBox.showInformationMessage('PHASEB::' + R.join(' || '));
})();
