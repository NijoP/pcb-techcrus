#!/usr/bin/env python3
"""Recommended polish: bring status LEDs D8/D9 (+ series R37/R38) into the
visible top-edge row aligned with D7, and nudge C37/C38 off the MH2 silk margin.
Freeze everyone else; spiral each target to a collision-free spot near its goal."""
import json, re, math, collections
U=39.3700787; BW,BH=40.0,55.0; EDGE=0.4; GAP=0.45
HOLES=[(3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5)]; KR=2.6
INFLATE={'USBC1':1.0,'SW1':0.5}
after=json.load(open('/tmp/pcb_after.json'))
bundle=json.load(open('pcb_placement/placement_input.json'))
grp={c['des']:c['group'] for c in bundle['components']}; npd={c['des']:c['npads'] for c in bundle['components']}
def pref(pid):
    m=re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pb=collections.defaultdict(list)
for p in after['P']: pb[pref(p['id'])].append(p)
def measure(cid):
    xs=[];ys=[]
    for pd in pb[cid]:
        shp=pd.get('pad')
        if isinstance(shp,list) and shp and shp[0]=='POLYGON':
            pts=shp[1];i=0
            while i<len(pts):
                if isinstance(pts[i],(int,float)) and i+1<len(pts) and isinstance(pts[i+1],(int,float)):xs.append(pts[i]);ys.append(pts[i+1]);i+=2
                else:i+=1
            continue
        w=h=0
        if isinstance(shp,list) and len(shp)>=3 and isinstance(shp[1],(int,float)):w=float(shp[1]);h=float(shp[2])
        r=(pd.get('rotation') or 0)%180
        if 45<abs(r)<135:w,h=h,w
        xs+=[pd['x']-w/2,pd['x']+w/2];ys+=[pd['y']-h/2,pd['y']+h/2]
    return xs,ys
size={};cur={}
for c in after['C']:
    xs,ys=measure(c['id'])
    if not xs: continue
    inf=INFLATE.get(c['des'],0.3 if (grp.get(c['des']) in ('MOTOR','BATTERY','LIGHTDOME') and npd.get(c['des'],2)==1) else 0.0)
    size[c['des']]=(max((max(xs)-min(xs))/U,0.6)+inf,max((max(ys)-min(ys))/U,0.6)+inf)
    cur[c['des']]=(((min(xs)+max(xs))/2)/U,-((min(ys)+max(ys))/2)/U,c['layer'])
TARGET={'D8':(24.5,3.0),'R37':(24.5,4.6),'D9':(27.0,3.0),'R38':(27.0,4.6),'C37':(31.4,2.4),'C38':(31.6,4.7)}
fixset=set(TARGET)
occ={1:[],2:[]}
for hx,hy in HOLES: occ[1].append((hx-KR,hy-KR,hx+KR,hy+KR)); occ[2].append((hx-KR,hy-KR,hx+KR,hy+KR))
placed={}
def rct(cx,cy,w,h,pad=0.0): return (cx-w/2-pad,cy-h/2-pad,cx+w/2+pad,cy+h/2+pad)
def coll(a,b): return not(a[2]<=b[0] or b[2]<=a[0] or a[3]<=b[1] or b[3]<=a[1])
for d in size:
    if d in fixset: continue
    cx,cy,l=cur[d]; placed[d]=(round(cx,3),round(cy,3),l); occ[l].append(rct(cx,cy,*size[d],pad=GAP/2))
def free(des,cx,cy,l):
    r=rct(cx,cy,*size[des],pad=GAP/2)
    if r[0]<EDGE or r[1]<EDGE or r[2]>BW-EDGE or r[3]>BH-EDGE: return False
    return not any(coll(r,o) for o in occ[l])
def spiral(des,cx0,cy0,l):
    for rr in [x*0.25 for x in range(0,120)]:
        steps=max(1,int(2*math.pi*rr/0.35)) if rr>0 else 1
        for k in range(steps):
            a=2*math.pi*k/steps; cx=round(cx0+rr*math.cos(a),3); cy=round(cy0+rr*math.sin(a),3)
            if free(des,cx,cy,l): placed[des]=(cx,cy,l); occ[l].append(rct(cx,cy,*size[des],pad=GAP/2)); return (cx,cy)
    return None
for d,(tx,ty) in TARGET.items():
    if d in size:
        r=spiral(d,tx,ty,cur[d][2])
        print(f"  {d} -> {r} (goal {tx},{ty})")
items=[{'des':d,'x':round(placed[d][0]*U),'y':round(-placed[d][1]*U)} for d in fixset if d in placed]
js=("(async()=>{const eda=window._EXTAPI_ROOT_;const P="+json.dumps(items)+";"
    "const cs=await eda.pcb_PrimitiveComponent.getAll();const m={};for(const c of cs)m[c.designator]=c.primitiveId;"
    "let ok=0;const miss=[];for(const it of P){const id=m[it.des];if(!id){miss.push(it.des);continue;}"
    "try{await eda.pcb_PrimitiveComponent.modify(id,{x:it.x,y:it.y});ok++;}catch(e){miss.push(it.des);}}return{ok,miss};})();")
open('/tmp/applypolish.js','w').write(js)
print(f"wrote /tmp/applypolish.js ({len(items)} parts)")
