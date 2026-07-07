const root = window._EXTAPI_ROOT_;
await root.dmt_EditorControl.openDocument("36adcf10f5ac565a");
const out={};
try{
  const r = await root.sch_Drc.check();
  out.raw = r;
  if(Array.isArray(r)){
    out.count = r.length;
    out.byType = {};
    r.forEach(x=>{ const t=(x&&(x.type||x.title||x.rule||x.name))||'?'; out.byType[t]=(out.byType[t]||0)+1; });
    out.sample = r.slice(0,15);
  }
}catch(e){ out.err = String(e).slice(0,200); }
return out;
