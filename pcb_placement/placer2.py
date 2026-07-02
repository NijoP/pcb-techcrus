#!/usr/bin/env python3
"""Placer v2 — production-grade: anchors first, then hug each support part to its
IC (spiral-from-anchor => decaps tight to their IC by construction). Uses REAL
measured footprint bboxes from the live board (accurate, rotation-aware).

Passes:
  1. Anchors: fixed overrides at exact coords; others shelf-packed into their
     group's zone (collision + hole + board checked).
  2. Members: each hugged to its anchor (nearest free spot spiralling out).
Bulk VSYS caps (C1/C2/C36) reassigned from Q6 to the motor cluster (load point).
"""
import json, re, math, collections
U = 39.3700787
BW, BH = 40.0, 55.0
EDGE = 0.4
GAP  = 0.45
HOLES = [(3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5)]; KR = 2.6
INFLATE = {'USBC1':1.0,'SW1':0.5}

after = json.load(open('/tmp/pcb_after.json'))
bundle = json.load(open('pcb_placement/placement_input.json'))
sw = json.load(open('pcb_placement/swarm_result.json'))
directive = sw['directive']; electrical = sw['electrical']
npads = {c['des']: c['npads'] for c in bundle['components']}
group = {c['des']: c['group'] for c in bundle['components']}
zones = {z['name']: z for z in directive['zones']}
gtar  = {g['group']: g for g in directive['group_targets']}
ovr   = {o['des']: o for o in directive['part_overrides']}
# manual corrections (Z_USB / Z_STATUS overlap ~2mm in x): shift status LEDs clear of USB-C
if 'D7' in ovr: ovr['D7']['x_mm'] = 21.5

# ---- real native footprint size (measure at current rotation, un-swap rot 90/270) ----
def pref(pid):
    m=re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pb=collections.defaultdict(list)
for p in after['P']: pb[pref(p['id'])].append(p)
comp_rot={c['id']:(c.get('rotation') or 0) for c in after['C']}
size={}
for c in after['C']:
    xs=[];ys=[]
    for pd in pb[c['id']]:
        shp=pd.get('pad')
        if isinstance(shp,list) and shp and shp[0]=='POLYGON':
            pts=shp[1]; i=0
            while i<len(pts):
                if isinstance(pts[i],(int,float)) and i+1<len(pts) and isinstance(pts[i+1],(int,float)): xs.append(pts[i]);ys.append(pts[i+1]);i+=2
                else:i+=1
            continue
        w=h=0
        if isinstance(shp,list) and len(shp)>=3 and isinstance(shp[1],(int,float)): w=float(shp[1]);h=float(shp[2])
        r=(pd.get('rotation') or 0)%180
        if 45<abs(r)<135: w,h=h,w
        xs+=[pd['x']-w/2,pd['x']+w/2]; ys+=[pd['y']-h/2,pd['y']+h/2]
    if not xs: continue
    w=(max(xs)-min(xs))/U; h=(max(ys)-min(ys))/U
    if int(round(comp_rot[c['id']]))%180==90: w,h=h,w   # native (un-rotate)
    inf=INFLATE.get(c['des'], 0.3 if (group.get(c['des']) in ('MOTOR','BATTERY','LIGHTDOME') and npads.get(c['des'],2)==1) else 0.0)
    size[c['des']]=(max(w,0.6)+inf, max(h,0.6)+inf)

def eff(des, rot):
    w,h=size.get(des,(1.6,0.9))
    if int(round(rot))%180==90: w,h=h,w
    return w,h

# ---- clusters (reassign bulk caps to motor load) ----
clusters={cl['anchor']:list(cl.get('members',[])) for cl in electrical['clusters'] if cl['anchor'] in size}
# move VSYS bulk to the motor cluster (place at the FET drains)
BULK=['C1','C2','C36']
motor_anchor='Q1' if 'Q1' in clusters else next((a for a in clusters if group.get(a)=='MOTOR'),None)
for a in clusters: clusters[a]=[m for m in clusters[a] if m not in BULK]
if motor_anchor:
    for b in BULK:
        if b in size and b not in clusters[motor_anchor]: clusters[motor_anchor].append(b)

# ---- placement state ----
placed={}   # des -> (cx,cy,rot,layer)
occ={1:[],2:[]}
for hx,hy in HOLES:
    occ[1].append((hx-KR,hy-KR,hx+KR,hy+KR)); occ[2].append((hx-KR,hy-KR,hx+KR,hy+KR))
def rct(cx,cy,w,h,pad=0.0): return (cx-w/2-pad,cy-h/2-pad,cx+w/2+pad,cy+h/2+pad)
def hit(r,lay):
    if r[0]<EDGE or r[1]<EDGE or r[2]>BW-EDGE or r[3]>BH-EDGE: return True
    for o in occ[lay]:
        if not(r[2]<=o[0] or o[2]<=r[0] or r[3]<=o[1] or o[3]<=r[1]): return True
    return False
def commit(des,cx,cy,rot,lay):
    w,h=eff(des,rot); placed[des]=(round(cx,3),round(cy,3),int(rot),lay)
    occ[lay].append(rct(cx,cy,w,h,pad=GAP/2))
def lay_of(des,anchor=None):
    o=ovr.get(des) or (ovr.get(anchor) if anchor else None)
    if o and o.get('layer'): return 1 if o['layer']=='TOP' else 2
    g=group.get(anchor or des); gt=gtar.get(g)
    if gt and gt.get('layer'): return 1 if gt['layer']=='TOP' else 2
    return 1

def scan(des,rot,lay):
    w,h=eff(des,rot); y=EDGE
    while y+h<=BH-EDGE:
        x=EDGE
        while x+w<=BW-EDGE:
            cx,cy=x+w/2,y+h/2
            if not hit(rct(cx,cy,w,h,pad=GAP/2),lay): commit(des,cx,cy,rot,lay); return True
            x+=0.5
        y+=0.5
    return False

# ---- PASS 1: anchors ----
def zone_of(anchor):
    g=group.get(anchor); gt=gtar.get(g)
    if gt and gt.get('zone') in zones: return zones[gt['zone']]
    return {'x_mm':EDGE,'y_mm':EDGE,'w_mm':BW-2*EDGE,'h_mm':BH-2*EDGE}
def clamp(des,cx,cy,rot):
    w,h=eff(des,rot)
    return (min(max(cx,w/2+EDGE),BW-w/2-EDGE), min(max(cy,h/2+EDGE),BH-h/2-EDGE))

anchors=list(clusters)
fixed=[]; zoned=[]
for a in anchors:
    o=ovr.get(a)
    rot=int(round((o.get('rotation') if o else None) or (gtar.get(group.get(a),{}).get('orientation_deg') or 0)))
    if o and 'x_mm' in o and 'y_mm' in o:
        fixed.append((a,rot))
    else:
        zoned.append((a,rot))
# fixed anchors first (client-hard exact; others clamped)
HARD={'U12','U5','U4','USBC1'}
for a,rot in fixed:
    o=ovr[a]; lay=lay_of(a)
    cx,cy=o['x_mm'],o['y_mm']
    if a not in HARD: cx,cy=clamp(a,cx,cy,rot)
    commit(a,cx,cy,rot,lay)
# zoned anchors: shelf-pack in their zone
byzone=collections.defaultdict(list)
for a,rot in zoned: byzone[gtar.get(group.get(a),{}).get('zone')].append((a,rot))
for zn,items in byzone.items():
    z=zones.get(zn) or {'x_mm':EDGE,'y_mm':EDGE,'w_mm':BW-2*EDGE,'h_mm':BH-2*EDGE}
    items.sort(key=lambda t:-eff(t[0],t[1])[1])
    x=z['x_mm']+0.3; y=z['y_mm']+0.3; rowh=0
    zx1=z['x_mm']+z['w_mm']-0.3; zy1=z['y_mm']+z['h_mm']-0.3
    for a,rot in items:
        w,h=eff(a,rot); lay=lay_of(a); guard=0; done=False
        while not done and guard<3000:
            guard+=1
            if x+w>zx1: x=z['x_mm']+0.3; y+=rowh+GAP; rowh=0
            if y+h>zy1: break
            cx,cy=x+w/2,y+h/2
            if not hit(rct(cx,cy,w,h,pad=GAP/2),lay):
                commit(a,cx,cy,rot,lay); x+=w+GAP; rowh=max(rowh,h); done=True
            else: x+=0.5
        if not done:  # spill: scan whole layer
            done=scan(a,rot,lay)

# ---- PASS 2: hug members to their anchor ----
def hug(des,ax,ay,lay):
    w,h=eff(des,0)
    best=None
    for r in [x*0.25 for x in range(1,120)]:
        steps=max(8,int(2*math.pi*r/0.35))
        for k in range(steps):
            ang=2*math.pi*k/steps
            cx=round(ax+r*math.cos(ang),3); cy=round(ay+r*math.sin(ang),3)
            if not hit(rct(cx,cy,w,h,pad=GAP/2),lay):
                commit(des,cx,cy,0,lay); return r
    scan(des,0,lay); return None
memdist=[]
for a in anchors:
    if a not in placed: continue
    ax,ay,_,alay=placed[a]
    for m in sorted(clusters[a], key=lambda m:-size.get(m,(1,1))[0]*size.get(m,(1,1))[1]):
        if m not in size or m in placed: continue
        lay=lay_of(m,a)
        # member on same layer as anchor unless overridden
        r=hug(m,ax,ay,lay)
        if m in placed: memdist.append((math.hypot(placed[m][0]-ax,placed[m][1]-ay),m,a))

# any leftover parts
for des in size:
    if des not in placed:
        lay=lay_of(des); scan(des,0,lay)

# ---- audit ----
def audit():
    v={'overlap':[],'oob':[],'hole':[],'missing':[d for d in size if d not in placed]}
    ds=list(placed)
    for d in ds:
        cx,cy,rot,lay=placed[d]; w,h=eff(d,rot); r=rct(cx,cy,w,h)
        if r[0]<-0.05 or r[1]<-0.05 or r[2]>BW+0.05 or r[3]>BH+0.05: v['oob'].append(d)
        for hx,hy in HOLES:
            if not(r[2]<=hx-KR or hx+KR<=r[0] or r[3]<=hy-KR or hy+KR<=r[1]): v['hole'].append(d); break
    for i in range(len(ds)):
        for j in range(i+1,len(ds)):
            a,b=ds[i],ds[j]
            if placed[a][3]!=placed[b][3]: continue
            ra=rct(placed[a][0],placed[a][1],*eff(a,placed[a][2]),pad=0)
            rb=rct(placed[b][0],placed[b][1],*eff(b,placed[b][2]),pad=GAP-0.001)
            if not(ra[2]<=rb[0] or rb[2]<=ra[0] or ra[3]<=rb[1] or rb[3]<=ra[1]): v['overlap'].append((a,b))
    return v
v=audit()
md=sorted(d[0] for d in memdist)
print(f"placed {len(placed)}/{len(size)}  by_layer={collections.Counter(placed[d][3] for d in placed)}")
print(f"AUDIT overlaps={len(v['overlap'])} oob={len(v['oob'])} hole={len(v['hole'])} missing={len(v['missing'])}")
if v['overlap'][:10]: print("  overlaps:",v['overlap'][:10])
if v['oob']: print("  oob:",v['oob'])
if v['hole']: print("  hole:",v['hole'])
if v['missing']: print("  missing:",v['missing'])
if md: print(f"decap-locality: median={md[len(md)//2]:.2f}mm max={md[-1]:.2f}mm  >6mm={sum(1 for x in md if x>6)}/{len(md)}")

plan={d:{'mx':placed[d][0],'my':placed[d][1],'rot':placed[d][2],'layer':'TOP' if placed[d][3]==1 else 'BOTTOM'} for d in placed}
json.dump({'plan':plan,'audit':{k:(len(val) if k!='overlap' else val) for k,val in v.items()}}, open('pcb_placement/placement_plan.json','w'),indent=1)
items=[{'des':d,'x':round(placed[d][0]*U),'y':round(-placed[d][1]*U),'rot':placed[d][2],'layer':placed[d][3]} for d in placed]
js=("(async()=>{const eda=window._EXTAPI_ROOT_;const P="+json.dumps(items)+";"
    "const cs=await eda.pcb_PrimitiveComponent.getAll();const m={};for(const c of cs)m[c.designator]=c.primitiveId;"
    "let ok=0;const miss=[];for(const it of P){const id=m[it.des];if(!id){miss.push(it.des);continue;}"
    "try{await eda.pcb_PrimitiveComponent.modify(id,{x:it.x,y:it.y,rotation:it.rot,layer:it.layer});ok++;}catch(e){miss.push(it.des);}}"
    "try{await eda.pcb_Document.navigateToRegion(-90,1665,90,-2255);}catch(e){}return{ok,miss};})();")
open('/tmp/apply.js','w').write(js)
print("wrote placement_plan.json + /tmp/apply.js")
