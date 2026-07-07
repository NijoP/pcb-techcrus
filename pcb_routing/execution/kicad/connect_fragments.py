#!/usr/bin/env python3
# Tie every GND fill fragment to the main plane: drop a collision-checked GND via inside each
# fragment that lacks one (the via goes through to the big B.Cu GND plane). Refill, report.
import pcbnew, math
from pcbnew import FromMM, ToMM, VECTOR2I
b=pcbnew.LoadBoard("LightDome_gnd_stitched.kicad_pcb")
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
VIA_DIA=FromMM(0.6); VIA_DRILL=FromMM(0.3); CLEAR=FromMM(0.18); KEEP=VIA_DIA/2+CLEAR; H2H=FromMM(0.5)
# collision data (non-GND copper + all holes)
excl=[]; segs=[]; circ=[]; holes=[]; gvias=[]
for f in b.GetFootprints():
    r=f.GetReference()
    if r in ("U5","U12"): p=f.GetPosition(); excl.append((p.x,p.y,FromMM(2.5)))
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
    for ex,ey,er in excl:
        if math.hypot(px-ex,py-ey)<er+VIA_DIA/2:return False
    for hx,hy in holes:
        if math.hypot(px-hx,py-hy)<H2H+VIA_DRILL/2:return False
    for x1,y1,x2,y2,hw in segs:
        if psd(px,py,x1,y1,x2,y2)<KEEP+hw:return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP+cr:return False
    return True
placed=0
for z in b.Zones():
    if z.GetNetCode()!=gnd: continue
    for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
        if not z.IsOnLayer(lyr): continue
        poly=z.GetFilledPolysList(lyr)
        for i in range(poly.OutlineCount()):
            ol=poly.Outline(i)
            xs=[ol.CPoint(k).x for k in range(ol.PointCount())]; ys=[ol.CPoint(k).y for k in range(ol.PointCount())]
            cx=sum(xs)/len(xs); cy=sum(ys)/len(ys)
            area=abs(ol.Area())/1e12
            if area>200: continue  # main plane, skip
            # already has a GND via inside (within 1.2mm of centroid)?
            if any(math.hypot(cx-vx,cy-vy)<FromMM(1.2) for vx,vy in gvias): continue
            # find a clear point inside this fragment (must be inside polygon i AND clear)
            done=False
            cand=[(cx,cy)]
            r=FromMM(0.3)
            while r<FromMM(2.0):
                for a in range(0,360,30): cand.append((cx+r*math.cos(math.radians(a)),cy+r*math.sin(math.radians(a))))
                r+=FromMM(0.3)
            for (qx,qy) in cand:
                if not poly.Contains(VECTOR2I(int(qx),int(qy)),i): continue
                if not ok(qx,qy): continue
                v=pcbnew.PCB_VIA(b);v.SetPosition(VECTOR2I(int(qx),int(qy)));v.SetWidth(VIA_DIA);v.SetDrill(VIA_DRILL);v.SetNetCode(gnd);v.SetViaType(pcbnew.VIATYPE_THROUGH);b.Add(v)
                gvias.append((qx,qy)); placed+=1; done=True; break
print("fragment-tie vias placed:",placed)
pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard("LightDome_gnd_stitched.kicad_pcb",b)
