#!/usr/bin/env python3
# Clean, conservative GND ground-stitching on the bare clone. Additive only.
# GND zones F.Cu+B.Cu (solid connect, island-removal), + collision+hole-checked stitching vias.
import pcbnew, sys, math
from pcbnew import FromMM
IN="clone.kicad_pcb"; OUT="clone_gnd_clean.kicad_pcb"
b=pcbnew.LoadBoard(IN)
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
bb=b.GetBoardEdgesBoundingBox()
EI=FromMM(0.50)
x0,y0,x1,y1=bb.GetLeft()+EI,bb.GetTop()+EI,bb.GetRight()-EI,bb.GetBottom()-EI

def zone(layer):
    z=pcbnew.ZONE(b); z.SetLayer(layer); z.SetNetCode(gnd); z.SetIsFilled(False)
    z.SetLocalClearance(FromMM(0.20)); z.SetMinThickness(FromMM(0.127))
    z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL)
    try: z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
    except Exception: z.SetIslandRemovalMode(1)
    o=z.Outline(); o.NewOutline()
    for x,y in [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]: o.Append(int(x),int(y))
    z.SetZoneName("GND_"+b.GetLayerName(layer)); b.Add(z); return z
zone(pcbnew.F_Cu); zone(pcbnew.B_Cu)
pcbnew.ZONE_FILLER(b).Fill(b.Zones())

# stitching geometry
VIA_DIA=FromMM(0.60); VIA_DRILL=FromMM(0.30); CLEAR=FromMM(0.22); KEEP=VIA_DIA/2+CLEAR
H2H=FromMM(0.55)           # hole-to-hole (drill center to drill center min)
EDGE=FromMM(0.80)
excl=[]
holes=[]                    # (x,y) all existing drilled holes (pad-holes + vias)
for f in b.GetFootprints():
    r=f.GetReference()
    if r in ("U5","U12"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
    if r.startswith("MH") or r.startswith("H"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.6))); holes.append((p.x,p.y))
segs=[];circ=[]
for t in b.GetTracks():
    c=t.GetClass()
    if c=='PCB_VIA':
        p=t.GetPosition(); holes.append((p.x,p.y))
        if t.GetNetCode()!=gnd: circ.append((p.x,p.y,t.GetWidth()/2))
        continue
    if t.GetNetCode()==gnd: continue
    s=t.GetStart();e=t.GetEnd(); segs.append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        pos=p.GetPosition()
        if p.GetDrillSize().x>0: holes.append((pos.x,pos.y))
        if p.GetNetCode()==gnd: continue
        circ.append((pos.x,pos.y,max(p.GetSize().x,p.GetSize().y)/2))
def psd(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1;L2=dx*dx+dy*dy
    if L2==0:return math.hypot(px-x1,py-y1)
    t=max(0.,min(1.,((px-x1)*dx+(py-y1)*dy)/L2));return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def ok(px,py):
    if px<x0+FromMM(0.3) or px>x1-FromMM(0.3) or py<y0+FromMM(0.3) or py>y1-FromMM(0.3): return False
    for ex,ey,er in excl:
        if math.hypot(px-ex,py-ey)<er+VIA_DIA/2: return False
    for hx,hy in holes:
        if math.hypot(px-hx,py-hy)<H2H+VIA_DRILL/2: return False
    for X1,Y1,X2,Y2,hw in segs:
        if psd(px,py,X1,Y1,X2,Y2)<KEEP+hw: return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP+cr: return False
    return True
placed_pts=[]
def place(px,py):
    v=pcbnew.PCB_VIA(b); v.SetPosition(pcbnew.VECTOR2I(int(px),int(py)))
    v.SetWidth(VIA_DIA); v.SetDrill(VIA_DRILL); v.SetNetCode(gnd); v.SetViaType(pcbnew.VIATYPE_THROUGH)
    b.Add(v); holes.append((px,py)); placed_pts.append((px,py))
# grid
g=FromMM(2.5); x=int(x0)
while x<=x1:
    y=int(y0)
    while y<=y1:
        if ok(x,y): place(x,y)
        y+=g
    x+=g
ng=len(placed_pts)
# targeted near GND pads with no via within 1.4mm
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()!=gnd: continue
        pos=p.GetPosition(); pr=max(p.GetSize().x,p.GetSize().y)/2
        if any(math.hypot(pos.x-vx,pos.y-vy)<FromMM(1.4) for vx,vy in placed_pts): continue
        r=pr+VIA_DIA/2+FromMM(0.05); done=False
        while r<=pr+FromMM(2.4) and not done:
            for a in range(0,360,15):
                cx=pos.x+r*math.cos(math.radians(a));cy=pos.y+r*math.sin(math.radians(a))
                if ok(cx,cy): place(cx,cy); done=True; break
            r+=FromMM(0.12)
print(f"grid vias:{ng} targeted:{len(placed_pts)-ng} total:{len(placed_pts)}")
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard(OUT,b)
print("saved",OUT)
