#!/usr/bin/env python3
"""Real-geometry relaxation: read the live board's ACTUAL footprint bboxes,
nudge movable passives (spiral to nearest free spot) so every same-layer pair
has >=GAP clearance and nothing sits on a mounting-hole keepout. Footprint size
is position-independent, so this converges in-memory; apply once at the end.

Pinned = client-critical + all ICs + connectors (passives relax around them,
preserving decap-near-IC locality via nearest-spot search).
"""
import json, re, math, collections, sys
U = 39.3700787
GAP = 0.45           # target courtyard-to-courtyard (>= DFM 0.4)
BW, BH = 40.0, 55.0
EDGE = 0.4
HOLES = [(3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5)]; KR = 2.6

after = json.load(open('/tmp/pcb_after.json'))
bundle = json.load(open('pcb_placement/placement_input.json'))
npads = {c['des']: c['npads'] for c in bundle['components']}
group = {c['des']: c['group'] for c in bundle['components']}

def pref(pid):
    m = re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pads_by = collections.defaultdict(list)
for p in after['P']: pads_by[pref(p['id'])].append(p)

def real_bbox(cid):
    xs=[]; ys=[]
    for pd in pads_by[cid]:
        shp = pd.get('pad')
        if isinstance(shp,list) and shp and shp[0]=='POLYGON':
            pts = shp[1]; i=0
            while i < len(pts):
                if isinstance(pts[i],(int,float)) and i+1<len(pts) and isinstance(pts[i+1],(int,float)):
                    xs.append(pts[i]); ys.append(pts[i+1]); i+=2
                else: i+=1
            continue
        w=h=0
        if isinstance(shp,list) and len(shp)>=3 and isinstance(shp[1],(int,float)):
            w=float(shp[1]); h=float(shp[2])
        r=(pd.get('rotation') or 0)%180
        if 45<abs(r)<135: w,h=h,w
        xs+=[pd['x']-w/2, pd['x']+w/2]; ys+=[pd['y']-h/2, pd['y']+h/2]
    return xs, ys

parts = {}   # des -> {w,h,cx,cy,layer}
INFLATE = {'USBC1':1.0,'SW1':0.6}   # plastic shell underestimated by pad bbox
for c in after['C']:
    xs, ys = real_bbox(c['id'])
    if not xs: continue
    w = (max(xs)-min(xs))/U; h = (max(ys)-min(ys))/U
    cx = ((min(xs)+max(xs))/2)/U; cy = -((min(ys)+max(ys))/2)/U
    inf = INFLATE.get(c['des'], 0.3 if group.get(c['des']) in ('MOTOR','BATTERY','LIGHTDOME') and npads.get(c['des'],2)==1 else 0.0)
    parts[c['des']] = {'w':w+inf, 'h':h+inf, 'cx':cx, 'cy':cy, 'layer':c['layer']}

# pinned: client-critical + ICs + connectors (npads>2 or single-pin terminals)
PIN_NAMES = {'U12','U5','U4','USBC1','U10','U7','BT1','BT2','D7'}
def pinned(des):
    if des in PIN_NAMES: return True
    if npads.get(des,2) > 2: return True          # ICs, transistors, SOT
    if group.get(des) in ('BATTERY',): return True
    return False

def rect(p, pad=0.0):
    return (p['cx']-p['w']/2-pad, p['cy']-p['h']/2-pad, p['cx']+p['w']/2+pad, p['cy']+p['h']/2+pad)
def overlap(a,b,gap):
    ra=rect(a); rb=rect(b,gap)
    return not(ra[2]<=rb[0] or rb[2]<=ra[0] or ra[3]<=rb[1] or rb[3]<=ra[1])
def hole_hit(p):
    r=rect(p)
    for (hx,hy) in HOLES:
        if not(r[2]<=hx-KR or hx+KR<=r[0] or r[3]<=hy-KR or hy+KR<=r[1]): return True
    return False
def in_board(p):
    r=rect(p)
    return r[0]>=EDGE and r[1]>=EDGE and r[2]<=BW-EDGE and r[3]<=BH-EDGE
def clear_at(des, cx, cy):
    p = parts[des]; test={'w':p['w'],'h':p['h'],'cx':cx,'cy':cy,'layer':p['layer']}
    if not in_board(test) or hole_hit(test): return False
    for o,q in parts.items():
        if o==des or q['layer']!=p['layer']: continue
        if overlap(test,q,GAP): return False
    return True

def spiral(des):
    p = parts[des]; cx0,cy0=p['cx'],p['cy']
    for r in [x*0.3 for x in range(1,90)]:
        steps = max(8, int(2*math.pi*r/0.4))
        for k in range(steps):
            a = 2*math.pi*k/steps
            cx = round(cx0+r*math.cos(a),3); cy = round(cy0+r*math.sin(a),3)
            if clear_at(des,cx,cy): return cx,cy
    return None

def violators():
    bad=set(); des=list(parts)
    for i,a in enumerate(des):
        if hole_hit(parts[a]) or not in_board(parts[a]): bad.add(a)
        for b in des[i+1:]:
            if parts[a]['layer']!=parts[b]['layer']: continue
            if overlap(parts[a],parts[b],GAP): bad.add(a); bad.add(b)
    return bad

moved=0
for it in range(40):
    bad = violators()
    if not bad: break
    # move movable violators; if both pinned skip (report)
    movable = sorted([d for d in bad if not pinned(d)], key=lambda d: parts[d]['w']*parts[d]['h'])
    if not movable:
        # only pinned overlap -> nudge the smaller-area pinned that isn't client-hard
        hard={'U12','U5','U4','USBC1'}
        movable = sorted([d for d in bad if d not in hard], key=lambda d: parts[d]['w']*parts[d]['h'])
    progress=False
    for d in movable:
        sp = spiral(d)
        if sp:
            parts[d]['cx'],parts[d]['cy']=sp; moved+=1; progress=True
    if not progress: break

bad = violators()
print(f"relax iters done. moved={moved}  residual_violators={len(bad)}: {sorted(bad)[:12]}")

# write plan + apply JS (absolute mil)
plan={d:{'mx':round(parts[d]['cx'],3),'my':round(parts[d]['cy'],3),'layer':('TOP' if parts[d]['layer']==1 else 'BOTTOM')} for d in parts}
json.dump({'plan':plan}, open('pcb_placement/placement_plan_relaxed.json','w'), indent=1)
items=[{'des':d,'x':round(parts[d]['cx']*U),'y':round(-parts[d]['cy']*U)} for d in parts]
js=("(async()=>{const eda=window._EXTAPI_ROOT_;const P="+json.dumps(items)+";"
    "const cs=await eda.pcb_PrimitiveComponent.getAll();const m={};for(const c of cs)m[c.designator]=c.primitiveId;"
    "let ok=0;const miss=[];for(const it of P){const id=m[it.des];if(!id){miss.push(it.des);continue;}"
    "try{await eda.pcb_PrimitiveComponent.modify(id,{x:it.x,y:it.y});ok++;}catch(e){miss.push(it.des);}}"
    "return {ok,miss};})();")
open('/tmp/apply2.js','w').write(js)
print("wrote /tmp/apply2.js and placement_plan_relaxed.json")
