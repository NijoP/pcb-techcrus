#!/usr/bin/env python3
# Targeted GND stitching: for each GND pad without a nearby GND via, spiral-search the closest
# clear spot and drop a GND via there (ties its local GND island to the opposite-layer plane).
# Additive only. Then refill + report GND ratsnest.
import pcbnew, sys, math
from pcbnew import FromMM

IN  = sys.argv[1] if len(sys.argv) > 1 else "clone_gnd_stitched.kicad_pcb"
OUT = sys.argv[2] if len(sys.argv) > 2 else "clone_gnd_final.kicad_pcb"
VIA_DIA=FromMM(0.60); VIA_DRILL=FromMM(0.30); CLEAR=FromMM(0.20)
KEEP_C=VIA_DIA/2+CLEAR

b=pcbnew.LoadBoard(IN)
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()

excl=[]
for f in b.GetFootprints():
    r=f.GetReference()
    if r in ("U5","U12"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
    if r.startswith("MH") or r.startswith("H"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.6)))

segs=[]; circ=[]; gnd_vias=[]
for t in b.GetTracks():
    cls=t.GetClass()
    if cls=='PCB_VIA' and t.GetNetCode()==gnd:
        p=t.GetPosition(); gnd_vias.append((p.x,p.y)); continue
    if t.GetNetCode()==gnd: continue
    if cls=='PCB_TRACK':
        s=t.GetStart(); e=t.GetEnd(); segs.append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
    elif cls=='PCB_VIA':
        p=t.GetPosition(); circ.append((p.x,p.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd: continue
        pos=p.GetPosition(); circ.append((pos.x,pos.y,max(p.GetSize().x,p.GetSize().y)/2))

def pt_seg_d(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1; L2=dx*dx+dy*dy
    if L2==0: return math.hypot(px-x1,py-y1)
    t=max(0.0,min(1.0,((px-x1)*dx+(py-y1)*dy)/L2))
    return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def clear(px,py):
    for ex,ey,er in excl:
        if math.hypot(px-ex,py-ey)<er+VIA_DIA/2: return False
    for x1,y1,x2,y2,hw in segs:
        if pt_seg_d(px,py,x1,y1,x2,y2)<KEEP_C+hw: return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP_C+cr: return False
    return True

gnd_pads=[p for f in b.GetFootprints() for p in f.Pads() if p.GetNetCode()==gnd]
placed=0; skipped_near=0; failed=0
for p in gnd_pads:
    pos=p.GetPosition(); pr=max(p.GetSize().x,p.GetSize().y)/2
    # skip if a GND via already close
    if any(math.hypot(pos.x-vx,pos.y-vy)<FromMM(1.2) for vx,vy in gnd_vias):
        skipped_near+=1; continue
    # spiral out from just outside the pad
    found=None
    r=pr+VIA_DIA/2+FromMM(0.05)
    step=FromMM(0.15); rmax=pr+FromMM(2.2)
    while r<=rmax and not found:
        for a in range(0,360,20):
            cx=pos.x+r*math.cos(math.radians(a)); cy=pos.y+r*math.sin(math.radians(a))
            if clear(cx,cy): found=(int(cx),int(cy)); break
        r+=step
    if found:
        v=pcbnew.PCB_VIA(b); v.SetPosition(pcbnew.VECTOR2I(*found))
        v.SetWidth(VIA_DIA); v.SetDrill(VIA_DRILL); v.SetNetCode(gnd); v.SetViaType(pcbnew.VIATYPE_THROUGH)
        b.Add(v); gnd_vias.append(found); placed+=1
    else:
        failed+=1
print(f"targeted vias placed:{placed} skipped(near-existing):{skipped_near} no-clear-spot:{failed}")
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
b.BuildConnectivity()
try: print("total unrouted ratsnest:", b.GetConnectivity().GetUnconnectedCount(True))
except Exception as e: print("ratsnest err",e)
pcbnew.SaveBoard(OUT,b)
print("saved",OUT)
