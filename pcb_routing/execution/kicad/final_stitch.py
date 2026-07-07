#!/usr/bin/env python3
import pcbnew, sys, math
from pcbnew import FromMM
IN=sys.argv[1] if len(sys.argv)>1 else "clone_gnd_final.kicad_pcb"
OUT=sys.argv[2] if len(sys.argv)>2 else IN
VIA_DIA=FromMM(0.55); VIA_DRILL=FromMM(0.30); CLEAR=FromMM(0.18); KEEP_C=VIA_DIA/2+CLEAR
b=pcbnew.LoadBoard(IN)
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
for z in b.Zones():
    if z.GetNetCode()==gnd:
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL); z.SetMinThickness(FromMM(0.127)); z.SetLocalClearance(FromMM(0.15))
excl=[]
for f in b.GetFootprints():
    r=f.GetReference()
    if r in ("U5","U12"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
    if r.startswith("MH") or r.startswith("H"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.6)))
segs=[];circ=[];gvias=[]
for t in b.GetTracks():
    c=t.GetClass()
    if c=='PCB_VIA' and t.GetNetCode()==gnd: p=t.GetPosition(); gvias.append((p.x,p.y)); continue
    if t.GetNetCode()==gnd: continue
    if c=='PCB_TRACK': s=t.GetStart();e=t.GetEnd(); segs.append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
    elif c=='PCB_VIA': p=t.GetPosition(); circ.append((p.x,p.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd: continue
        pos=p.GetPosition(); circ.append((pos.x,pos.y,max(p.GetSize().x,p.GetSize().y)/2))
def psd(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1;L2=dx*dx+dy*dy
    if L2==0:return math.hypot(px-x1,py-y1)
    t=max(0.,min(1.,((px-x1)*dx+(py-y1)*dy)/L2));return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def clr(px,py):
    for ex,ey,er in excl:
        if math.hypot(px-ex,py-ey)<er+VIA_DIA/2:return False
    for x1,y1,x2,y2,hw in segs:
        if psd(px,py,x1,y1,x2,y2)<KEEP_C+hw:return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP_C+cr:return False
    return True
gp=[p for f in b.GetFootprints() for p in f.Pads() if p.GetNetCode()==gnd]
placed=0;fail=0
for p in gp:
    pos=p.GetPosition();pr=max(p.GetSize().x,p.GetSize().y)/2
    if any(math.hypot(pos.x-vx,pos.y-vy)<FromMM(0.9) for vx,vy in gvias): continue
    found=None;r=pr+VIA_DIA/2+FromMM(0.02)
    while r<=pr+FromMM(2.6) and not found:
        for a in range(0,360,15):
            cx=pos.x+r*math.cos(math.radians(a));cy=pos.y+r*math.sin(math.radians(a))
            if clr(cx,cy):found=(int(cx),int(cy));break
        r+=FromMM(0.1)
    if found:
        v=pcbnew.PCB_VIA(b);v.SetPosition(pcbnew.VECTOR2I(*found));v.SetWidth(VIA_DIA);v.SetDrill(VIA_DRILL);v.SetNetCode(gnd);v.SetViaType(pcbnew.VIATYPE_THROUGH);b.Add(v);gvias.append(found);placed+=1
    else: fail+=1
print("extra targeted vias:",placed,"no-spot:",fail)
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard(OUT,b)
