(async () => {
  const R = [];
  const P = s => R.push(s);
  const src = f => { try { return f.toString().replace(/\s+/g, ' ').slice(0, 130); } catch (e) { return 'NA'; } };
  try {
    P('curCfg=' + await eda.pcb_Drc.getCurrentRuleConfigurationName());
    const all = await eda.pcb_Drc.getAllRuleConfigurations();
    P('allCfgs=' + JSON.stringify((all || []).map(c => (c && c.name) || c)).slice(0, 120));
    const classes = await eda.pcb_Drc.getAllNetClasses();
    P('nClasses=' + (classes ? classes.length : 'NA'));
    // structure of net rules for one net
    let nr = null;
    try { nr = await eda.pcb_Drc.getNetRules(); } catch (e) { P('getNetRules ERR ' + e.message); }
    if (nr) P('netRules.type=' + (Array.isArray(nr) ? 'arr[' + nr.length + '] sample=' + JSON.stringify(nr[0]).slice(0, 160) : JSON.stringify(nr).slice(0, 160)));
    // method signatures
    P('createNetClass' + src(eda.pcb_Drc.createNetClass).replace('async createNetClass', ''));
    P('addNetToNetClass' + src(eda.pcb_Drc.addNetToNetClass).replace('async addNetToNetClass', ''));
    P('overwriteNetRules' + src(eda.pcb_Drc.overwriteNetRules).replace('async overwriteNetRules', ''));
    P('overwriteNetByNetRules' + src(eda.pcb_Drc.overwriteNetByNetRules).replace('async overwriteNetByNetRules', ''));
    P('createDifferentialPair' + src(eda.pcb_Drc.createDifferentialPair).replace('async createDifferentialPair', ''));
    P('saveRuleConfiguration' + src(eda.pcb_Drc.saveRuleConfiguration).replace('async saveRuleConfiguration', ''));
    P('getRuleConfiguration' + src(eda.pcb_Drc.getRuleConfiguration).replace('async getRuleConfiguration', ''));
    P('overwriteCurrentRuleConfiguration' + src(eda.pcb_Drc.overwriteCurrentRuleConfiguration).replace('async overwriteCurrentRuleConfiguration', ''));
  } catch (e) { P('FATAL ' + (e && e.message)); }
  eda.sys_MessageBox.showInformationMessage('RULEPROBE::' + R.join(' || '));
})();
