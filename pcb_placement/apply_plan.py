#!/usr/bin/env python3
"""Generate the CDP JS that applies placement_plan.json to the live EasyEDA board.
Writes /tmp/apply.js  -> run with:  python3 /tmp/cdp.py eval /tmp/apply.js
Frame: ex = mx*U, ey = -my*U (U=39.3700787 mil/mm); layer TOP=1, BOTTOM=2.
"""
import json
U = 39.3700787
plan = json.load(open('pcb_placement/placement_plan.json'))['plan']
items = []
for des, p in plan.items():
    items.append({'des': des,
                  'x': round(p['mx']*U), 'y': round(-p['my']*U),
                  'rot': int(p['rot']), 'layer': 1 if p['layer'] == 'TOP' else 2})
js = (
"(async()=>{const eda=window._EXTAPI_ROOT_;const P="
+ json.dumps(items) +
";const comps=await eda.pcb_PrimitiveComponent.getAll();const m={};"
"for(const c of comps)m[c.designator]=c.primitiveId;"
"let ok=0;const miss=[];for(const it of P){const id=m[it.des];"
"if(!id){miss.push(it.des+':NOID');continue;}"
"try{await eda.pcb_PrimitiveComponent.modify(id,{x:it.x,y:it.y,rotation:it.rot,layer:it.layer});ok++;}"
"catch(e){miss.push(it.des+':'+(''+e).slice(0,40));}}"
"try{await eda.pcb_Document.navigateToRegion(-200,1775,200,-2365);}catch(e){}"
"return {ok,miss};})();"
)
open('/tmp/apply.js', 'w').write(js)
print(f"wrote /tmp/apply.js  ({len(items)} components)")
