#!/usr/bin/env python3
"""Finalize: authoritative real-geometry audit of the live board + regenerate all
deliverable data (placement_final.json with true rotations, annotated, table, heatmap)."""
import json, re, math, collections
U=39.3700787
d=json.load(open('/tmp/pcb_after.json'))
bundle=json.load(open('pcb_placement/placement_input.json'))
sw=json.load(open('pcb_placement/swarm_result.json'))
grp={c['des']:c['group'] for c in bundle['components']}; npd={c['des']:c['npads'] for c in bundle['components']}
nets={c['des']:c['nets'] for c in bundle['components']}
def pref(pid):
    m=re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pb=collections.defaultdict(list)
for p in d['P']: pb[pref(p['id'])].append(p)
INFLATE={'USBC1':1.0,'SW1':0.5}
def rects(cid):
    out=[]
    for pd in pb[cid]:
        shp=pd.get('pad')
        if isinstance(shp,list) and shp and shp[0]=='POLYGON':
            pts=shp[1];xs=[];ys=[];i=0
            while i<len(pts):
                if isinstance(pts[i],(int,float)) and i+1<len(pts) and isinstance(pts[i+1],(int,float)):xs.append(pts[i]);ys.append(pts[i+1]);i+=2
                else:i+=1
            out.append((min(xs),min(ys),max(xs),max(ys)));continue
        w=h=0
        if isinstance(shp,list) and len(shp)>=3 and isinstance(shp[1],(int,float)):w=float(shp[1]);h=float(shp[2])
        r=(pd.get('rotation') or 0)%180
        if 45<abs(r)<135:w,h=h,w
        out.append((pd['x']-w/2,pd['y']-h/2,pd['x']+w/2,pd['y']+h/2))
    return out
rects_d={c['des']:rects(c['id']) for c in d['C']}
comp={};rot={c['id']:c.get('rotation',0) for c in d['C']}
for c in d['C']:
    rs=rects_d[c['des']]
    if not rs: continue
    xs=[r[0] for r in rs]+[r[2] for r in rs];ys=[r[1] for r in rs]+[r[3] for r in rs]
    inf=INFLATE.get(c['des'],0.3 if (grp.get(c['des']) in ('MOTOR','BATTERY','LIGHTDOME') and npd.get(c['des'],2)==1) else 0.0)
    comp[c['des']]={'x0':min(xs)/U-inf/2,'x1':max(xs)/U+inf/2,'y0':-max(ys)/U-inf/2,'y1':-min(ys)/U+inf/2,'layer':c['layer'],
                    'cx':round((min(xs)+max(xs))/2/U,3),'cy':round(-(min(ys)+max(ys))/2/U,3),'rot':rot[c['id']]}
def inter(a,b,gap=0.0): return not(a['x1']+gap<=b['x0'] or b['x1']+gap<=a['x0'] or a['y1']+gap<=b['y0'] or b['y1']+gap<=a['y0'])
def padgap(a,b): return min(max(max(x[0]-y[2],y[0]-x[2]),max(x[1]-y[3],y[1]-x[3])) for x in rects_d[a] for y in rects_d[b])
holes=[(3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5)];KR=2.6
ov=[];oob=[];hv=[];des=list(comp)
for i in range(len(des)):
    a=comp[des[i]]
    if a['x0']<-0.6 or a['y0']<-0.6 or a['x1']>40.6 or a['y1']>55.6: oob.append(des[i])
    for hx,hy in holes:
        if inter(a,{'x0':hx-KR,'y0':hy-KR,'x1':hx+KR,'y1':hy+KR}): hv.append(des[i]);break
    for j in range(i+1,len(des)):
        b=comp[des[j]]
        if a['layer']!=b['layer']: continue
        if inter(a,b,gap=0.399): ov.append((des[i],des[j]))
ovreal=[(a,b) for a,b in ov if padgap(a,b)*0.0254<0.4]
print(f"FINAL: courtyard-flagged={len(ov)} REAL(<0.4mm pad)={len(ovreal)} oob={len(oob)} hole={len(hv)}")
if ovreal: print("  REAL:",[(a,b,round(padgap(a,b)*0.0254,2)) for a,b in ovreal])
elif ov: print("  inflation-only:",[(a,b,round(padgap(a,b)*0.0254,2)) for a,b in ov])
# regenerate deliverables
plan={dd:{'mx':comp[dd]['cx'],'my':comp[dd]['cy'],'rot':comp[dd]['rot'],'layer':'TOP' if comp[dd]['layer']==1 else 'BOTTOM'} for dd in comp}
json.dump({'plan':plan,'source':'live EasyEDA board (final)','audit':{'real_overlaps':len(ovreal),'oob':len(oob),'hole':len(hv)}}, open('pcb_placement/placement_final.json','w'),indent=1)
ann={dd:{'group':grp.get(dd,'?'),'mx':comp[dd]['cx'],'my':comp[dd]['cy'],'layer':plan[dd]['layer'],'rot':comp[dd]['rot'],'nets':nets.get(dd,[])} for dd in comp}
json.dump(ann, open('pcb_placement/placement_final_annotated.json','w'),indent=1)
# table
byg=collections.defaultdict(list)
for dd,a in ann.items(): byg[a['group']].append((dd,a))
order=['MCU','USB','TOF','OPTFLOW','IMU','LDO_1V8','GND_TIE','EXPANDER','FUELGAUGE','CHARGE','PROTECTION','PWRCTRL','BATTERY','BUTTON','LDO_3V3','MOTOR','POWER_BULK','LIGHTDOME','STATUS_LED','PASSIVE_UNASSIGNED']
L=["# Light Dome — Final Component Placement Table (40x55mm, 4-layer)","",
   "Frame: mx 0..40 (L->R), my 0..55 (top->bottom). TOP=F.Cu, BOTTOM=B.Cu. Board center=(20,27.5).",
   f"Total {len(ann)} parts. TOP={sum(1 for a in ann.values() if a['layer']=='TOP')} BOTTOM={sum(1 for a in ann.values() if a['layer']=='BOTTOM')}.",
   "NOTE: assembly CPL/pick-place MUST be exported from EasyEDA (true footprint rotation), not this table.",""]
for g in order:
    if g not in byg: continue
    L.append(f"## {g} ({len(byg[g])})")
    for dd,a in sorted(byg[g]): L.append(f"- **{dd}** @({a['mx']:.1f},{a['my']:.1f}) {a['layer']} rot{a['rot']} — {', '.join(a['nets'][:6])}")
    L.append("")
open('pcb_placement/PLACEMENT_TABLE.md','w').write("\n".join(L))
# heatmap
CW,CH=5.0,5.0;NX,NY=8,11
gT=[[0.0]*NX for _ in range(NY)];gB=[[0.0]*NX for _ in range(NY)];aT=aB=0
for dd,a in comp.items():
    x0,y0,x1,y1=a['x0'],a['y0'],a['x1'],a['y1']
    g=gB if a['layer']==2 else gT
    if a['layer']==2: aB+=(x1-x0)*(y1-y0)
    else: aT+=(x1-x0)*(y1-y0)
    for iy in range(NY):
        for ix in range(NX):
            ox=max(0,min(x1,ix*CW+CW)-max(x0,ix*CW));oy=max(0,min(y1,iy*CH+CH)-max(y0,iy*CH))
            if ox>0 and oy>0: g[iy][ix]+=ox*oy
json.dump({'gridT':gT,'gridB':gB,'areaT':aT,'areaB':aB},open('pcb_placement/heatmap.json','w'))
def render(g):
    ch=' .:-=+*#%@';rows=[]
    for iy in range(NY):
        rows.append(f"  {iy*5:2d}mm |"+"".join(ch[min(9,int(g[iy][ix]/25*9.999))]*2 for ix in range(NX))+"|")
    return "\n".join(rows)
open('pcb_placement/heatmap.txt','w').write(f"TOP {aT:.0f}mm2 ({aT/2200*100:.0f}%)\n"+render(gT)+f"\n\nBOTTOM {aB:.0f}mm2 ({aB/2200*100:.0f}%)\n"+render(gB)+"\n")
print(f"regenerated: placement_final.json, annotated, PLACEMENT_TABLE.md, heatmap.json/.txt")
print(f"TOP {aT:.0f}mm2 ({aT/2200*100:.0f}%)  BOTTOM {aB:.0f}mm2 ({aB/2200*100:.0f}%)")
