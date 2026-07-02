#!/usr/bin/env python3
"""Cross-review fixes (critical #1 + #2): relocate the motor switch block OUT of
the 10mm sensor keep-out ring (protect U12 ToF + U5 optical-flow), and fix the
protection/power B- loop + Q6 thermal. Everything else is FROZEN at its current
good position. Motor parts are constrained >=RING mm from both sensors.
"""
import json, re, math, collections
U=39.3700787
BW,BH=40.0,55.0; EDGE=0.4; GAP=0.45; RING=10.0
HOLES=[(3.5,3.5),(36.5,3.5),(3.5,51.5),(36.5,51.5)]; KR=2.6
INFLATE={'USBC1':1.0,'SW1':0.5}

after=json.load(open('/tmp/pcb_after.json'))
bundle=json.load(open('pcb_placement/placement_input.json'))
sw=json.load(open('pcb_placement/swarm_result.json'))
grp={c['des']:c['group'] for c in bundle['components']}; npd={c['des']:c['npads'] for c in bundle['components']}
clusters={c['anchor']:list(c.get('members',[])) for c in sw['electrical']['clusters']}

def pref(pid):
    m=re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pb=collections.defaultdict(list)
for p in after['P']: pb[pref(p['id'])].append(p)
ids={c['des']:c['id'] for c in after['C']}; lay={c['des']:c['layer'] for c in after['C']}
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
size={}; cur={}
for c in after['C']:
    xs,ys=measure(c['id'])
    if not xs: continue
    inf=INFLATE.get(c['des'],0.3 if (grp.get(c['des']) in ('MOTOR','BATTERY','LIGHTDOME') and npd.get(c['des'],2)==1) else 0.0)
    size[c['des']]=(max((max(xs)-min(xs))/U,0.6)+inf, max((max(ys)-min(ys))/U,0.6)+inf)
    cur[c['des']]=(((min(xs)+max(xs))/2)/U, -((min(ys)+max(ys))/2)/U, c['layer'])

U12=(20.0,27.5); U5=(14.5,27.5)
def in_ring(cx,cy):
    return math.hypot(cx-U12[0],cy-U12[1])<RING or math.hypot(cx-U5[0],cy-U5[1])<RING

# ---- fix set ----
MOTOR=[d for d in size if grp.get(d)=='MOTOR'] + ['C1','C2','C36']
PWRFIX={'Q5':(34.0,14.0),'U11':(30.8,10.5),'Q6':(33.5,20.5)}
fixset=set(MOTOR)|set(PWRFIX)

# ---- freeze everyone else ----
occ={1:[],2:[]}
for hx,hy in HOLES:
    occ[1].append((hx-KR,hy-KR,hx+KR,hy+KR)); occ[2].append((hx-KR,hy-KR,hx+KR,hy+KR))
placed={}
def rct(cx,cy,w,h,pad=0.0): return (cx-w/2-pad,cy-h/2-pad,cx+w/2+pad,cy+h/2+pad)
def collide(a,b): return not(a[2]<=b[0] or b[2]<=a[0] or a[3]<=b[1] or b[3]<=a[1])
for d in size:
    if d in fixset: continue
    cx,cy,l=cur[d]; placed[d]=(round(cx,3),round(cy,3),l); occ[l].append(rct(cx,cy,*size[d],pad=GAP/2))
def free(des,cx,cy,lay,ring=True):
    w,h=size[des]; r=rct(cx,cy,w,h,pad=GAP/2)
    if r[0]<EDGE or r[1]<EDGE or r[2]>BW-EDGE or r[3]>BH-EDGE: return False
    if ring and des in MOTOR and in_ring(cx,cy): return False
    for o in occ[lay]:
        if collide(r,o): return False
    return True
def commit(des,cx,cy,lay):
    placed[des]=(round(cx,3),round(cy,3),lay); occ[lay].append(rct(cx,cy,*size[des],pad=GAP/2))
def spiral(des,cx0,cy0,lay,ring=True):
    for rr in [x*0.3 for x in range(0,140)]:
        steps=max(1,int(2*math.pi*rr/0.4)) if rr>0 else 1
        for k in range(steps):
            a=2*math.pi*k/steps
            cx=round(cx0+rr*math.cos(a),3); cy=round(cy0+rr*math.sin(a),3)
            if free(des,cx,cy,lay,ring): commit(des,cx,cy,lay); return (cx,cy)
    return None

# ---- place protection/power fixes first ----
for d,(tx,ty) in PWRFIX.items():
    spiral(d,tx,ty,cur[d][2],ring=False)

# ---- motor block: 4 channel anchors in the bottom-right L, clear of ring ----
CH_ANCHORS={'Q1':(30.5,41.0),'Q2':(36.0,41.0),'Q3':(30.5,48.0),'Q4':(36.0,48.0)}
for q,(tx,ty) in CH_ANCHORS.items():
    if q in size: spiral(q,tx,ty,1)
# bulk near motor top
for b,(tx,ty) in {'C36':(33.0,36.5),'C1':(30.0,36.5),'C2':(36.0,36.5)}.items():
    if b in size and b not in placed: spiral(b,tx,ty,1)
# hug each channel's members to its Q (flyback tight to drain)
for q in ['Q1','Q2','Q3','Q4']:
    if q not in placed: continue
    ax,ay,_=placed[q]
    for m in clusters.get(q,[]):
        if m in size and m not in placed and grp.get(m)=='MOTOR':
            spiral(m,ax,ay,1)
# any remaining motor parts
for m in MOTOR:
    if m in size and m not in placed:
        spiral(m, 33.0, 45.0, 1)

# ---- audit ----
def audit():
    v={'overlap':[],'ring':[],'oob':[],'missing':[d for d in size if d not in placed]}
    ds=list(placed)
    for d in ds:
        cx,cy,l=placed[d]; w,h=size[d]; r=rct(cx,cy,w,h)
        if r[0]<-0.6 or r[1]<-0.6 or r[2]>BW+0.6 or r[3]>BH+0.6: v['oob'].append(d)
        if d in MOTOR and in_ring(cx,cy): v['ring'].append(d)
    for i in range(len(ds)):
        for j in range(i+1,len(ds)):
            a,b=ds[i],ds[j]
            if placed[a][2]!=placed[b][2]: continue
            ra=rct(placed[a][0],placed[a][1],*size[a]); rb=rct(placed[b][0],placed[b][1],*size[b],pad=GAP-0.001)
            if collide(ra,rb): v['overlap'].append((a,b))
    return v
v=audit()
# keep-apart verify
def cc(d): return placed[d][0],placed[d][1]
mind=min((math.hypot(cc(d)[0]-U12[0],cc(d)[1]-U12[1]) for d in MOTOR if d in placed), default=99)
mind5=min((math.hypot(cc(d)[0]-U5[0],cc(d)[1]-U5[1]) for d in MOTOR if d in placed), default=99)
bt2q5=math.hypot(cc('BT2')[0]-cc('Q5')[0],cc('BT2')[1]-cc('Q5')[1]) if 'Q5' in placed and 'BT2' in placed else -1
print(f"placed {len(placed)}/{len(size)}  overlaps={len(v['overlap'])} ring_viol={len(v['ring'])} oob={len(v['oob'])} missing={len(v['missing'])}")
if v['overlap'][:10]: print("  ov:",v['overlap'][:10])
if v['ring']: print("  ring:",v['ring'])
if v['missing']: print("  missing:",v['missing'])
print(f"  motor min dist to U12={mind:.1f}mm  to U5={mind5:.1f}mm (target>={RING})   BT2<->Q5={bt2q5:.1f}mm (target<=6)")
# emit apply JS (x,y only; rotations untouched)
items=[{'des':d,'x':round(placed[d][0]*U),'y':round(-placed[d][1]*U)} for d in fixset if d in placed]
js=("(async()=>{const eda=window._EXTAPI_ROOT_;const P="+json.dumps(items)+";"
    "const cs=await eda.pcb_PrimitiveComponent.getAll();const m={};for(const c of cs)m[c.designator]=c.primitiveId;"
    "let ok=0;const miss=[];for(const it of P){const id=m[it.des];if(!id){miss.push(it.des);continue;}"
    "try{await eda.pcb_PrimitiveComponent.modify(id,{x:it.x,y:it.y});ok++;}catch(e){miss.push(it.des);}}"
    "try{await eda.pcb_Document.navigateToRegion(-90,1665,90,-2255);}catch(e){}return{ok,miss};})();")
open('/tmp/applyfix.js','w').write(js)
print(f"wrote /tmp/applyfix.js ({len(items)} parts to move)")
