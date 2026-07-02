#!/usr/bin/env python3
"""Integrate directive anchors + 3 block-designer outputs -> full 108-part plan.
Validate: coverage, grid, bounds, M2/optical keep-outs, pairwise overlaps, keep-aparts.
Output: pcb_placement/redo/placement_redo.json (+ prints audit)."""
import json, math, collections

BW, BH = 40.0, 55.0
HOLES = [(3.5, 3.5), (36.5, 3.5), (3.5, 51.5), (36.5, 51.5)]
RINGS = [((13.5, 27.5), 5.5), ((20.0, 27.5), 4.7)]   # optical, BOTTOM both-layer? directive: both_layers for parts
GRID = 0.25

inp = json.load(open('pcb_placement/placement_input.json'))
size0 = {c['des']: (c['w_mm'], c['h_mm']) for c in inp['components']}
nets = {c['des']: c['nets'] for c in inp['components']}
alldes = set(size0)

d = json.load(open('pcb_placement/redo/directive.json'))
plan = {}
for des, a in d['anchors'].items():
    plan[des] = {'x': a['x'], 'y': a['y'], 'rot': a['rot'], 'layer': a.get('side', 'TOP')}

# block designer outputs
logic = {"R36":{"x":8.0,"y":4.75,"rot":270,"layer":"TOP"},"R37":{"x":10.75,"y":4.75,"rot":270,"layer":"TOP"},"R38":{"x":13.5,"y":4.75,"rot":270,"layer":"TOP"},"R11":{"x":27.5,"y":5.0,"rot":270,"layer":"TOP"},"R26":{"x":22.25,"y":8.25,"rot":90,"layer":"TOP"},"R27":{"x":19.25,"y":11.5,"rot":0,"layer":"TOP"},"C27":{"x":19.0,"y":9.0,"rot":270,"layer":"BOTTOM"},"C28":{"x":20.5,"y":9.0,"rot":270,"layer":"BOTTOM"},"C30":{"x":22.0,"y":9.0,"rot":270,"layer":"BOTTOM"},"C13":{"x":5.5,"y":11.75,"rot":90,"layer":"BOTTOM"},"C14":{"x":7.5,"y":11.75,"rot":90,"layer":"BOTTOM"},"R14":{"x":5.5,"y":14.75,"rot":270,"layer":"BOTTOM"},"C15":{"x":7.5,"y":14.75,"rot":270,"layer":"BOTTOM"},"C16":{"x":5.5,"y":17.75,"rot":270,"layer":"BOTTOM"},"R16":{"x":7.5,"y":17.75,"rot":270,"layer":"BOTTOM"},"R15":{"x":14.25,"y":18.75,"rot":90,"layer":"BOTTOM"},"C33":{"x":24.25,"y":17.5,"rot":180,"layer":"BOTTOM"},"C34":{"x":24.25,"y":15.75,"rot":180,"layer":"BOTTOM"},"R34":{"x":31.5,"y":11.5,"rot":0,"layer":"BOTTOM"},"R35":{"x":31.5,"y":13.75,"rot":0,"layer":"BOTTOM"}}
power = {"R28":{"x":30.5,"y":30.0,"rot":180,"layer":"TOP"},"R29":{"x":28.0,"y":28.5,"rot":180,"layer":"TOP"},"R30":{"x":30.25,"y":21.0,"rot":180,"layer":"TOP"},"R13":{"x":38.5,"y":20.5,"rot":0,"layer":"TOP"},"C11":{"x":33.25,"y":21.0,"rot":180,"layer":"TOP"},"C12":{"x":36.5,"y":30.0,"rot":0,"layer":"TOP"},"C29":{"x":36.5,"y":26.25,"rot":180,"layer":"TOP"},"C37":{"x":36.5,"y":38.25,"rot":0,"layer":"TOP"},"C31":{"x":27.25,"y":34.0,"rot":90,"layer":"TOP"},"R31":{"x":27.25,"y":31.0,"rot":90,"layer":"TOP"},"C38":{"x":27.25,"y":36.75,"rot":90,"layer":"TOP"},"C26":{"x":36.5,"y":41.25,"rot":0,"layer":"TOP"},"R21":{"x":36.5,"y":39.75,"rot":0,"layer":"TOP"},"D5":{"x":28.0,"y":24.75,"rot":270,"layer":"TOP"},"C9":{"x":18.25,"y":40.25,"rot":90,"layer":"TOP"},"C10":{"x":15.5,"y":41.25,"rot":0,"layer":"TOP"},"C32":{"x":25.0,"y":37.0,"rot":0,"layer":"TOP"},"C35":{"x":18.25,"y":37.5,"rot":90,"layer":"TOP"},"R32":{"x":23.5,"y":39.25,"rot":0,"layer":"TOP"},"C1":{"x":23.75,"y":40.75,"rot":0,"layer":"TOP"},"C2":{"x":20.75,"y":40.75,"rot":0,"layer":"TOP"}}
sensor = {"C7":{"x":3.5,"y":32.5,"rot":0,"layer":"BOTTOM"},"C8":{"x":9.75,"y":34.25,"rot":0,"layer":"BOTTOM"},"C17":{"x":20.0,"y":36.0,"rot":0,"layer":"BOTTOM"},"C18":{"x":23.0,"y":34.25,"rot":0,"layer":"BOTTOM"},"C19":{"x":22.0,"y":37.75,"rot":0,"layer":"BOTTOM"},"C20":{"x":17.0,"y":34.25,"rot":0,"layer":"BOTTOM"},"C21":{"x":19.0,"y":37.75,"rot":0,"layer":"BOTTOM"},"C22":{"x":23.0,"y":36.0,"rot":0,"layer":"BOTTOM"},"C23":{"x":20.0,"y":34.25,"rot":0,"layer":"BOTTOM"},"C24":{"x":17.0,"y":36.0,"rot":0,"layer":"BOTTOM"},"R9":{"x":25.25,"y":25.75,"rot":90,"layer":"BOTTOM"},"R10":{"x":25.25,"y":28.75,"rot":90,"layer":"BOTTOM"},"R12":{"x":5.5,"y":26.5,"rot":0,"layer":"BOTTOM"},"R17":{"x":3.5,"y":31.0,"rot":0,"layer":"BOTTOM"}}

for src in (logic, power, sensor):
    plan.update(src)

# fixes decided by orchestrator:
plan['USBC1']['rot'] = 180   # pad geometry: signal row dy=-2.47 at rot0 => mouth faces +y (into board); 180 puts mouth flush off top edge

# ---- checks ----
missing = alldes - set(plan)
extra = set(plan) - alldes
print(f"coverage: {len(plan)}/108  missing={sorted(missing)}  extra={sorted(extra)}")

# gate resistor channel mapping sanity (R at ch anchor must share Qn_G net with its Q)
qg = {q: [n for n in nets[q] if n.endswith('_G')][0] for q in ('Q1','Q2','Q3','Q4')}
for q in qg:
    rg = [r for r in ('R1','R3','R5','R7') if qg[q] in nets[r]]
    rp = [r for r in ('R2','R4','R6','R8') if qg[q] in nets[r]]
    qx = plan[q]['x']
    print(f"  {q} gate={qg[q]} gateR={rg} (x={[plan[r]['x'] for r in rg]}) pd={rp} (x={[plan[r]['x'] for r in rp]}) Qx={qx}")

def dims(des):
    w, h = size0[des]
    if plan[des]['rot'] % 180 == 90: w, h = h, w
    return w, h

def bbox(des, pad=0.0):
    p = plan[des]; w, h = dims(des)
    return (p['x']-w/2-pad, p['y']-h/2-pad, p['x']+w/2+pad, p['y']+h/2+pad)

viol = collections.defaultdict(list)
EDGE_OK = {'USBC1'}          # deliberately flush
for des in plan:
    p = plan[des]
    if round(p['x']/GRID) * GRID != round(p['x'],4) or round(p['y']/GRID)*GRID != round(p['y'],4):
        viol['grid'].append(des)
    b = bbox(des)
    if des not in EDGE_OK and (b[0] < -0.01 or b[1] < -0.01 or b[2] > BW+0.01 or b[3] > BH+0.01):
        viol['oob'].append((des, [round(v,2) for v in b]))
    if des == 'USBC1' and (b[1] < -0.35 or b[3] > BH):
        viol['oob'].append((des, b))
    # M2 keepouts (whitelist documented CN/BT trade >= 2.0mm centre distance)
    for hx, hy in HOLES:
        dx = max(b[0]-hx, hx-b[2], 0); dy = max(b[1]-hy, hy-b[3], 0)
        dist = math.hypot(dx, dy)
        if dist < 2.6:
            tag = 'keepout_soft' if dist >= 2.0 else 'keepout_HARD'
            viol[tag].append((des, round(dist,2)))
    # optical rings: apply to all parts BOTH layers except the sensor itself
    for (cx, cy), r in RINGS:
        if des in ('U5','U12'): continue
        dx = max(b[0]-cx, cx-b[2], 0); dy = max(b[1]-cy, cy-b[3], 0)
        if math.hypot(dx, dy) < r - 0.01:
            viol['optical'].append((des, plan[des]['layer'], round(math.hypot(dx,dy),2)))

ds = sorted(plan)
GAP = 0.30
for i in range(len(ds)):
    for j in range(i+1, len(ds)):
        a, b = ds[i], ds[j]
        if plan[a]['layer'] != plan[b]['layer']: continue
        ra = bbox(a); rb = bbox(b, pad=GAP)
        if not (ra[2] <= rb[0] or rb[2] <= ra[0] or ra[3] <= rb[1] or rb[3] <= ra[1]):
            # compute actual gap
            gx = max(bbox(b)[0]-ra[2], ra[0]-bbox(b)[2])
            gy = max(bbox(b)[1]-ra[3], ra[1]-bbox(b)[3])
            g = max(gx, gy)
            viol['overlap' if g < 0 else 'tight'].append((a, b, round(g,2)))

# keep-apart: motor switching vs sensors
motor_sw = ['Q1','Q2','Q3','Q4','D1','D2','D3','D4']
mind = min(math.hypot(plan[m]['x']-sx, plan[m]['y']-sy) for m in motor_sw for (sx,sy),_ in RINGS)
print(f"motor-switch min centre dist to sensors: {mind:.1f} mm (>=10 req)")

for k, v in viol.items():
    print(f"[{k}] {len(v)}: {v[:14]}")
if not viol.get('overlap') and not viol.get('keepout_HARD') and not viol.get('oob') and not missing:
    json.dump({'plan': {k: plan[k] for k in sorted(plan)},
               'source': 'directive anchors + 3 block designers + orchestrator USBC1 rot fix',
               'board': {'w': BW, 'h': BH}}, open('pcb_placement/redo/placement_redo.json','w'), indent=1)
    print("WROTE pcb_placement/redo/placement_redo.json")
else:
    print("NOT WRITTEN — fix violations first")
