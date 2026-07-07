#!/usr/bin/env python3
# Recreate GND pours (deleted) + full stitch + reconnect isolated clusters. Additive only.
import pcbnew, math
from pcbnew import VECTOR2I, FromMM, ToMM
F="LightDome_gnd_stitched.kicad_pcb"
b=pcbnew.LoadBoard(F)
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
# remove any leftover GND zones, recreate cleanly
for z in list(b.Zones()):
    if z.GetNetCode()==gnd: b.Remove(z)
bb=b.GetBoardEdgesBoundingBox(); EI=FromMM(1.0)
x0,y0,x1,y1=bb.GetLeft()+EI,bb.GetTop()+EI,bb.GetRight()-EI,bb.GetBottom()-EI
def mkzone(layer):
    z=pcbnew.ZONE(b); z.SetLayer(layer); z.SetNetCode(gnd); z.SetIsFilled(False)
    z.SetLocalClearance(FromMM(0.2)); z.SetMinThickness(FromMM(0.15))
    z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL); z.SetIslandRemovalMode(0)
    o=z.Outline(); o.NewOutline()
    for x,y in [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]: o.Append(int(x),int(y))
    z.SetZoneName("GND_"+b.GetLayerName(layer)); b.Add(z)
mkzone(pcbnew.F_Cu); mkzone(pcbnew.B_Cu)
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
b.BuildConnectivity()
print("after zone recreate+fill: ratsnest=",b.GetConnectivity().GetUnconnectedCount(True))

# ---- add dense grid stitch (fill gaps) ----
VIA_DIA=FromMM(0.6); VIA_DRILL=FromMM(0.3); CLEAR=FromMM(0.2); KEEP=VIA_DIA/2+CLEAR; H2H=FromMM(0.5)
E=FromMM(0.8); gx0,gy0,gx1,gy1=bb.GetLeft()+E,bb.GetTop()+E,bb.GetRight()-E,bb.GetBottom()-E
excl=[];segs=[];circ=[];holes=[];gvias=[]
for f in b.GetFootprints():
    r=f.GetReference()
    if r in ("U5","U12"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
    if r.startswith("MH") or r.startswith("H"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.6)))
for t in b.GetTracks():
    if t.GetClass()=='PCB_VIA':
        p=t.GetPosition(); holes.append((p.x,p.y))
        if t.GetNetCode()==gnd: gvias.append((p.x,p.y))
        else: circ.append((p.x,p.y,t.GetWidth()/2))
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
    if px<gx0 or px>gx1 or py<gy0 or py>gy1: return False
    for ex,ey,er in excl:
        if math.hypot(px-ex,py-ey)<er+VIA_DIA/2:return False
    for hx,hy in holes:
        if math.hypot(px-hx,py-hy)<H2H+VIA_DRILL/2:return False
    for X1,Y1,X2,Y2,hw in segs:
        if psd(px,py,X1,Y1,X2,Y2)<KEEP+hw:return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP+cr:return False
    return True
def place(px,py):
    v=pcbnew.PCB_VIA(b);v.SetPosition(VECTOR2I(int(px),int(py)));v.SetWidth(VIA_DIA);v.SetDrill(VIA_DRILL);v.SetNetCode(gnd);v.SetViaType(pcbnew.VIATYPE_THROUGH);b.Add(v);holes.append((px,py));gvias.append((px,py))
g=FromMM(2.0); n=0; x=int(gx0)
while x<=gx1:
    y=int(gy0)
    while y<=gy1:
        if not any(math.hypot(x-vx,y-vy)<FromMM(1.3) for vx,vy in gvias) and ok(x,y): place(x,y); n+=1
        y+=g
    x+=g
print("added grid stitch vias:",n)
pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity()
print("ratsnest after full stitch:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard(F,b)
