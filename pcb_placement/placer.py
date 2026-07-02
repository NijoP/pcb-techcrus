#!/usr/bin/env python3
"""Deterministic placer for the Light Dome 40x55 4-layer board.
Consumes the swarm DIRECTIVE + ELECTRICAL clusters and the geometry bundle;
emits a non-overlapping placement plan (des -> mx,my,rot,layer) with a self-audit.

Frame: (mx,my) mm, mx 0..40 left..right, my 0..55 top..bottom. TOP=1, BOTTOM=2.
"""
import json, sys, math, collections

BOARD_W, BOARD_H = 40.0, 55.0
EDGE_MARGIN = 0.5          # courtyard-to-edge
SPACING     = 0.5          # courtyard-to-courtyard (DFM >=0.4)
CLUSTER_GAP = 0.4          # inside a cluster (decaps tight to IC)
GRID_STEP   = 0.5

BUNDLE = 'pcb_placement/placement_input.json'
SWARM  = sys.argv[1] if len(sys.argv) > 1 else 'pcb_placement/swarm_result.json'
OUT    = 'pcb_placement/placement_plan.json'

bundle = json.load(open(BUNDLE))
comp = {c['des']: c for c in bundle['components']}
holes = bundle['mounting_holes']

sw = json.load(open(SWARM))
directive = sw['directive'] if 'directive' in sw else sw
electrical = sw.get('electrical') or {}

zones = {z['name']: z for z in directive.get('zones', [])}
group_targets = {gt['group']: gt for gt in directive.get('group_targets', [])}
overrides = {o['des']: o for o in directive.get('part_overrides', [])}

# ---------- helpers ----------
def eff_wh(des, rot):
    c = comp[des]; w, h = c['w_mm'], c['h_mm']
    if int(round(rot)) % 180 == 90:
        w, h = h, w
    # floor tiny parts so 0-size footprints still reserve space
    return max(w, 0.6), max(h, 0.6)

def collide(a, b):
    # a,b = (x0,y0,x1,y1); returns True if overlap (already spacing-inflated)
    return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])

def rect_of(cx, cy, w, h, pad=0.0):
    return (cx-w/2-pad, cy-h/2-pad, cx+w/2+pad, cy+h/2+pad)

# mounting-hole keepout rects (block BOTH layers)
hole_rects = [rect_of(h['x_mm'], h['y_mm'], 2*h['keepout_r_mm'], 2*h['keepout_r_mm']) for h in holes]

# ---------- clusters (with fallback auto-assign by shared net) ----------
assigned = set()
clusters = []  # list of (anchor, [members])
IC_GROUPS = {'MCU','EXPANDER','FUELGAUGE','CHARGE','PROTECTION','PWRCTRL',
             'LDO_3V3','LDO_1V8','IMU','OPTFLOW','TOF','USB','LIGHTDOME'}

for cl in electrical.get('clusters', []):
    a = cl.get('anchor')
    if a not in comp:
        continue
    mem = [m for m in cl.get('members', []) if m in comp and m != a and m not in assigned]
    clusters.append([a, mem])
    assigned.add(a); assigned.update(mem)

# fallback: any comp not yet in a cluster -> attach to an IC sharing a (power) net, else singleton
anchors = {c[0] for c in clusters}
def find_ic_for(des):
    nets = set(comp[des]['nets'])
    best = None; best_score = 0
    for ic in anchors:
        if ic == des: continue
        shared = nets & set(comp[ic]['nets'])
        if not shared: continue
        score = len(shared) + (5 if (shared & {'+3V3','+1V8','VSYS'}) else 0)
        if score > best_score:
            best_score = score; best = ic
    return best

cl_by_anchor = {c[0]: c for c in clusters}
for des in comp:
    if des in assigned:
        continue
    g = comp[des]['group']
    if g in IC_GROUPS or comp[des]['npads'] > 3:
        # this is itself an anchor-ish part -> own cluster
        clusters.append([des, []]); cl_by_anchor[des] = clusters[-1]
        anchors.add(des); assigned.add(des)
    else:
        ic = find_ic_for(des)
        if ic and ic in cl_by_anchor:
            cl_by_anchor[ic][1].append(des); assigned.add(des)
        else:
            clusters.append([des, []]); assigned.add(des)

# ---------- per-part layer ----------
def layer_of(des, anchor=None):
    if des in overrides and overrides[des].get('layer'):
        return overrides[des]['layer']
    ref = anchor or des
    g = comp[ref]['group']
    if ref in overrides and overrides[ref].get('layer'):
        return overrides[ref]['layer']
    if g in group_targets and group_targets[g].get('layer'):
        return group_targets[g]['layer']
    return 'TOP'

# ---------- cluster local layout (offsets relative to ANCHOR CENTER) ----------
def cluster_layout(anchor, members, rot):
    aw, ah = eff_wh(anchor, rot)
    off = {anchor: (0.0, 0.0, aw, ah)}
    mem = sorted(members, key=lambda m: -comp[m]['area_mm2'])
    row_limit = max(aw, 3.2)
    x = -aw/2; y = ah/2 + CLUSTER_GAP; rowh = 0.0; startx = -aw/2
    for m in mem:
        mw, mh = eff_wh(m, 0)
        if x + mw > startx + row_limit and x > startx:
            x = startx; y += rowh + CLUSTER_GAP; rowh = 0.0
        off[m] = (x + mw/2, y + mh/2, mw, mh)
        x += mw + CLUSTER_GAP; rowh = max(rowh, mh)
    xs0 = [o[0]-o[2]/2 for o in off.values()]; xs1 = [o[0]+o[2]/2 for o in off.values()]
    ys0 = [o[1]-o[3]/2 for o in off.values()]; ys1 = [o[1]+o[3]/2 for o in off.values()]
    bb = (min(xs0), min(ys0), max(xs1), max(ys1))   # rel anchor center
    return off, bb

# ---------- placement ----------
plan = {}                       # des -> (mx,my,rot,layer)
occ = {'TOP': list(hole_rects), 'BOTTOM': list(hole_rects)}   # obstacle rects per layer

def add_cluster(anchor, members, anchor_cx, anchor_cy, rot, layer):
    off, bb = cluster_layout(anchor, members, rot)
    for des, (ox, oy, w, h) in off.items():
        cx, cy = anchor_cx + ox, anchor_cy + oy
        r = int(round(overrides[des]['rotation'])) if (des in overrides and 'rotation' in overrides[des]) else (rot if des == anchor else 0)
        plan[des] = (round(cx, 3), round(cy, 3), r, layer)
        occ[layer].append(rect_of(cx, cy, *eff_wh(des, r), pad=SPACING/2))

def fits(rect, layer):
    if rect[0] < EDGE_MARGIN or rect[1] < EDGE_MARGIN or rect[2] > BOARD_W-EDGE_MARGIN or rect[3] > BOARD_H-EDGE_MARGIN:
        return False
    for o in occ[layer]:
        if collide(rect, o):
            return False
    return True

def clamp_center(des, cx, cy, rot):
    w, h = eff_wh(des, rot)
    cx = min(max(cx, w/2+EDGE_MARGIN), BOARD_W-w/2-EDGE_MARGIN)
    cy = min(max(cy, h/2+EDGE_MARGIN), BOARD_H-h/2-EDGE_MARGIN)
    return cx, cy

# 1) fixed overrides (anchors with explicit x_mm,y_mm) first
fixed = set()
for anchor, members in clusters:
    o = overrides.get(anchor)
    if o and 'x_mm' in o and 'y_mm' in o:
        rot = int(round(o.get('rotation', group_targets.get(comp[anchor]['group'], {}).get('orientation_deg', 0) or 0)))
        lay = layer_of(anchor)
        cx, cy = clamp_center(anchor, o['x_mm'], o['y_mm'], rot)
        add_cluster(anchor, members, cx, cy, rot, lay)
        fixed.add(anchor)

# 2) zone-packed clusters
def default_zone(layer):
    return {'name':'_default','x_mm':EDGE_MARGIN,'y_mm':EDGE_MARGIN,
            'w_mm':BOARD_W-2*EDGE_MARGIN,'h_mm':BOARD_H-2*EDGE_MARGIN,'layer':layer}

# group clusters by (zone,layer)
buckets = collections.defaultdict(list)
for anchor, members in clusters:
    if anchor in fixed:
        continue
    g = comp[anchor]['group']
    gt = group_targets.get(g)
    zname = gt['zone'] if gt and gt.get('zone') in zones else None
    lay = layer_of(anchor)
    rot = int(round((gt.get('orientation_deg') if gt else 0) or 0))
    if anchor in overrides and 'rotation' in overrides[anchor]:
        rot = int(round(overrides[anchor]['rotation']))
    buckets[(zname, lay)].append((anchor, members, rot))

spilled = []
for (zname, lay), items in buckets.items():
    zone = zones.get(zname) or default_zone(lay)
    zx, zy = zone['x_mm']+0.3, zone['y_mm']+0.3
    zx1, zy1 = zone['x_mm']+zone['w_mm']-0.3, zone['y_mm']+zone['h_mm']-0.3
    # precompute cluster bboxes; place tallest first
    prepared = []
    for anchor, members, rot in items:
        off, bb = cluster_layout(anchor, members, rot)
        prepared.append((anchor, members, rot, off, bb, (bb[3]-bb[1])))
    prepared.sort(key=lambda t: -t[5])
    x = zx; y = zy; rowh = 0.0
    for anchor, members, rot, off, bb, ch in prepared:
        cw = bb[2]-bb[0]; ch = bb[3]-bb[1]
        placed = False; guard = 0
        while not placed and guard < 4000:
            guard += 1
            if x + cw > zx1:
                x = zx; y += rowh + SPACING; rowh = 0.0
            if y + ch > zy1:
                break  # zone full
            # anchor center within board frame; cluster top-left at (x,y)
            acx = x - bb[0]; acy = y - bb[1]
            # test all member rects
            ok = True
            test = []
            for des, (ox, oy, w, h) in off.items():
                r = int(round(overrides[des]['rotation'])) if (des in overrides and 'rotation' in overrides[des]) else (rot if des==anchor else 0)
                rc = rect_of(acx+ox, acy+oy, *eff_wh(des, r), pad=SPACING/2)
                test.append(rc)
                if not fits(rc, lay):
                    ok = False; break
            if ok:
                add_cluster(anchor, members, acx, acy, rot, lay)
                x += cw + SPACING; rowh = max(rowh, ch); placed = True
            else:
                x += GRID_STEP
        if not placed:
            spilled.append((anchor, members, rot, lay))

# 3) spill handling: scan the whole board for a free spot, tightening spacing
#    (overlap-free by construction; board-bounds always respected)
def scan_place(anchor, members, rot, lay, pad):
    off, bb = cluster_layout(anchor, members, rot)
    cw = bb[2]-bb[0]; ch = bb[3]-bb[1]
    y = EDGE_MARGIN
    while y + ch <= BOARD_H-EDGE_MARGIN:
        x = EDGE_MARGIN
        while x + cw <= BOARD_W-EDGE_MARGIN:
            acx, acy = x - bb[0], y - bb[1]
            ok = True
            for d in off:
                r = int(round(overrides[d]['rotation'])) if (d in overrides and 'rotation' in overrides[d]) else (rot if d==anchor else 0)
                rc = rect_of(acx+off[d][0], acy+off[d][1], *eff_wh(d, r), pad=pad)
                if rc[0] < EDGE_MARGIN or rc[1] < EDGE_MARGIN or rc[2] > BOARD_W-EDGE_MARGIN or rc[3] > BOARD_H-EDGE_MARGIN or any(collide(rc, o) for o in occ[lay]):
                    ok = False; break
            if ok:
                add_cluster(anchor, members, acx, acy, rot, lay); return True
            x += GRID_STEP
        y += GRID_STEP
    return False

unplaced = []
for anchor, members, rot, lay in spilled:
    if not (scan_place(anchor, members, rot, lay, SPACING/2)
            or scan_place(anchor, members, rot, lay, 0.15)
            or scan_place(anchor, members, rot, lay, 0.0)):
        unplaced.append(anchor)
if unplaced:
    print("WARN unplaced clusters:", unplaced)

# ---------- audit ----------
def audit():
    viol = {'overlap': [], 'out_of_board': [], 'hole': [], 'missing': []}
    for des in comp:
        if des not in plan:
            viol['missing'].append(des); continue
        mx, my, rot, lay = plan[des]
        w, h = eff_wh(des, rot)
        r = rect_of(mx, my, w, h)
        if r[0] < 0 or r[1] < 0 or r[2] > BOARD_W or r[3] > BOARD_H:
            viol['out_of_board'].append(des)
        for hr in hole_rects:
            if collide(rect_of(mx, my, w, h, pad=-0.0), hr):
                viol['hole'].append(des); break
    des_list = list(plan)
    for i in range(len(des_list)):
        for j in range(i+1, len(des_list)):
            a, b = des_list[i], des_list[j]
            if plan[a][3] != plan[b][3]:
                continue
            ra = rect_of(plan[a][0], plan[a][1], *eff_wh(a, plan[a][2]), pad=SPACING/2-0.05)
            rb = rect_of(plan[b][0], plan[b][1], *eff_wh(b, plan[b][2]), pad=0)
            if collide(ra, rb):
                viol['overlap'].append((a, b))
    return viol

v = audit()
by_layer = collections.Counter(plan[d][3] for d in plan)
json.dump({'plan': {d: {'mx': plan[d][0], 'my': plan[d][1], 'rot': plan[d][2], 'layer': plan[d][3]} for d in plan},
           'audit': {k: (len(val) if k != 'overlap' else val) for k, val in v.items()},
           'by_layer': dict(by_layer), 'nclusters': len(clusters), 'nfixed': len(fixed), 'nspilled': len(spilled)},
          open(OUT, 'w'), indent=1)

print(f"placed {len(plan)}/108  clusters={len(clusters)} fixed={len(fixed)} spilled={len(spilled)}")
print(f"layers: {dict(by_layer)}")
print(f"AUDIT: overlaps={len(v['overlap'])} out_of_board={len(v['out_of_board'])} hole={len(v['hole'])} missing={len(v['missing'])}")
if v['overlap'][:8]:  print("  overlap sample:", v['overlap'][:8])
if v['out_of_board']: print("  out_of_board:", v['out_of_board'][:12])
if v['hole']:         print("  hole viol:", v['hole'][:12])
if v['missing']:      print("  missing:", v['missing'][:12])
print(f"wrote {OUT}")
