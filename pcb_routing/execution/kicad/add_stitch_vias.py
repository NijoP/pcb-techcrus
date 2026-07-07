#!/usr/bin/env python3
# Add collision-checked GND stitching vias to the GND-poured clone, then re-fill.
# Additive only. Vias clear ALL non-GND copper (any layer) by clearance; excluded from the
# optical FoV cones (U5/U12) and mounting-hole rings. Then refill + report GND connectivity.
import pcbnew, sys, math
from pcbnew import FromMM, ToMM

IN  = sys.argv[1] if len(sys.argv) > 1 else "clone_gnd.kicad_pcb"
OUT = sys.argv[2] if len(sys.argv) > 2 else "clone_gnd_stitched.kicad_pcb"
GRID_MM   = float(sys.argv[3]) if len(sys.argv) > 3 else 2.0
VIA_DIA   = FromMM(0.60); VIA_DRILL = FromMM(0.30)
CLEAR     = FromMM(0.20)                       # clearance to non-GND copper
KEEP_C    = VIA_DIA/2 + CLEAR                  # via-edge -> non-GND-copper-edge
EDGE_KEEP = FromMM(0.60)

b = pcbnew.LoadBoard(IN)
gnd_code = b.GetNetInfo().GetNetItem("GND").GetNetCode()
bb = b.GetBoardEdgesBoundingBox()
x0,y0,x1,y1 = bb.GetLeft()+EDGE_KEEP, bb.GetTop()+EDGE_KEEP, bb.GetRight()-EDGE_KEEP, bb.GetBottom()-EDGE_KEEP

# --- exclusion discs: optical sensors (r2.5) + mounting holes (r2.6) ---
excl = []
for f in b.GetFootprints():
    ref = f.GetReference()
    if ref in ("U5","U12"):  # PMW3901 optical-flow + VL53 ToF
        p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
    if ref.startswith("MH") or ref.startswith("H"):  # mounting holes
        p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.6)))

# --- collect NON-GND copper as primitives (union across layers, since via is through) ---
segs=[]   # (x1,y1,x2,y2, halfwidth)
circ=[]   # (x,y,radius)
for t in b.GetTracks():
    if t.GetNetCode()==gnd_code: continue
    cls=t.GetClass()
    if cls=='PCB_TRACK':
        s=t.GetStart(); e=t.GetEnd(); segs.append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
    elif cls=='PCB_VIA':
        p=t.GetPosition(); circ.append((p.x,p.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd_code: continue
        pos=p.GetPosition(); r=max(p.GetSize().x,p.GetSize().y)/2
        circ.append((pos.x,pos.y,r))

def pt_seg_d(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1; L2=dx*dx+dy*dy
    if L2==0: return math.hypot(px-x1,py-y1)
    t=max(0.0,min(1.0,((px-x1)*dx+(py-y1)*dy)/L2))
    return math.hypot(px-(x1+t*dx), py-(y1+t*dy))

def clear(px,py):
    for (ex,ey,er) in excl:
        if math.hypot(px-ex,py-ey) < er + VIA_DIA/2: return False
    for (x1,y1,x2,y2,hw) in segs:
        if pt_seg_d(px,py,x1,y1,x2,y2) < KEEP_C+hw: return False
    for (cx,cy,cr) in circ:
        if math.hypot(px-cx,py-cy) < KEEP_C+cr: return False
    return True

g=FromMM(GRID_MM); placed=0
x=int(x0)
while x<=x1:
    y=int(y0)
    while y<=y1:
        if clear(x,y):
            v=pcbnew.PCB_VIA(b); v.SetPosition(pcbnew.VECTOR2I(int(x),int(y)))
            v.SetWidth(VIA_DIA); v.SetDrill(VIA_DRILL); v.SetNetCode(gnd_code)
            v.SetViaType(pcbnew.VIATYPE_THROUGH)
            b.Add(v); placed+=1
        y+=g
    x+=g
print("stitching vias placed:", placed, "(grid %.1fmm)"%GRID_MM)

pcbnew.ZONE_FILLER(b).Fill(b.Zones())
b.BuildConnectivity()
try: print("total unrouted ratsnest:", b.GetConnectivity().GetUnconnectedCount(True))
except Exception as e: print("ratsnest err", e)
pcbnew.SaveBoard(OUT, b)
print("saved", OUT)
