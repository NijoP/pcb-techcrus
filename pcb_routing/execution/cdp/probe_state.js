const root = window._EXTAPI_ROOT_;
const out = {rootKeys:Object.keys(root).sort()};
// find controllers that look like doc/project/tab/system managers
function methodsOf(obj){const s=new Set();let o=obj;while(o&&o!==Object.prototype){Object.getOwnPropertyNames(o).forEach(n=>{try{if(typeof obj[n]==='function')s.add(n)}catch(e){}});o=Object.getPrototypeOf(o);}return[...s].sort();}
out.managers={};
for(const k of out.rootKeys){
  if(/^(sys_|prj_|doc_|pro_|app_|editor|tab|nav|pcb_Doc|sch_Document|dmt_)/i.test(k)){
    try{out.managers[k]=methodsOf(root[k]).slice(0,40);}catch(e){out.managers[k]='ERR';}
  }
}
// try to learn current open document/page
async function tryc(label,fn){try{out[label]=await fn();}catch(e){out[label]='ERR '+String(e).slice(0,120);}}
await tryc('projInfo', async()=> root.prj_Project ? await root.prj_Project.getCurrentProjectInfo?.() : 'no prj_Project');
await tryc('netsCount', async()=>{const n=await root.sch_Net.getAllNets(); return Array.isArray(n)?n.length:typeof n;});
await tryc('netNames', async()=>{const n=await root.sch_Net.getAllNetsName?.(); return Array.isArray(n)?n.length:typeof n;});
// retry component fetch a few times with delay (doc may still hydrate)
for(let i=0;i<6;i++){
  try{ const c=await root.sch_PrimitiveComponent.getAll(); if(c&&c.length){ out.compRetry={try:i,count:c.length}; break; } out.compRetry={try:i,count:(c?c.length:'null')}; }
  catch(e){ out.compRetry={try:i,err:String(e).slice(0,80)}; }
  await new Promise(r=>setTimeout(r,3000));
}
return out;
