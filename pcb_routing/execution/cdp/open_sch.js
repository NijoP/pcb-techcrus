const root = window._EXTAPI_ROOT_;
const PAGE="36adcf10f5ac565a", SCH="775c286c1163222d", PRJ="6bc5d4089b4a4ca298b7935286f80404";
const out={tries:[]};
async function getCount(){ try{const c=await root.sch_PrimitiveComponent.getAll(); return c?c.length:0;}catch(e){return 'ERR';} }
out.before = await getCount();
// candidate openDocument call forms
const forms = [
  ()=>root.dmt_EditorControl.openDocument(PAGE),
  ()=>root.dmt_EditorControl.openDocument({uuid:PAGE, itemType:'Schematic Page', parentSchematicUuid:SCH, projectUuid:PRJ}),
  ()=>root.dmt_EditorControl.openDocument(PRJ, PAGE),
  ()=>root.dmt_EditorControl.activateDocument(PAGE),
];
for(let i=0;i<forms.length;i++){
  if(out.opened) break;
  let r; try{ r=await forms[i](); out.tries.push({form:i, ret:JSON.stringify(r)?.slice(0,80)}); }
  catch(e){ out.tries.push({form:i, err:String(e).slice(0,100)}); continue; }
  // wait + check
  for(let j=0;j<6;j++){ await new Promise(s=>setTimeout(s,2500)); const c=await getCount(); if(typeof c==='number'&&c>0){ out.opened={form:i, count:c, waited:(j+1)*2.5}; break; } }
}
out.after = await getCount();
try{ out.curPage = (await root.dmt_Schematic.getCurrentSchematicPageInfo())?.name; }catch(e){ out.curPage='ERR'; }
return out;
