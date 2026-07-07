const root = window._EXTAPI_ROOT_;
const out = {};
async function t(l,fn){try{out[l]=await fn();}catch(e){out[l]='ERR '+String(e).slice(0,140);}}
await t('project', ()=>root.dmt_Project.getCurrentProjectInfo());
await t('schematics', ()=>root.dmt_Schematic.getAllSchematicsInfo());
await t('curSchematic', ()=>root.dmt_Schematic.getCurrentSchematicInfo());
await t('pages', ()=>root.dmt_Schematic.getAllSchematicPagesInfo());
await t('curPage', ()=>root.dmt_Schematic.getCurrentSchematicPageInfo());
await t('curDoc', ()=>root.dmt_SelectControl.getCurrentDocumentInfo());
return out;
