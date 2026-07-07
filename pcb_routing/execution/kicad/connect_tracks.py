#!/usr/bin/env python3
# Connect the last isolated GND fragments (boxed-in pads) with short GND jumper tracks + via.
import pcbnew, math
from pcbnew import VECTOR2I, FromMM, ToMM
b=pcbnew.LoadBoard("LightDome_gnd_stitched.kicad_pcb")
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
polys={}
for z in b.Zones():
    if z.GetNetCode()!=gnd: continue
    for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
        if z.IsOnLayer(lyr): polys[lyr]=z.GetFilledPolysList(lyr)
def contain_idx(lyr,pt):
    ps=polys.get(lyr)
    if not ps: return None
    for i in range(ps.OutlineCount()):
        if ps.Contains(pt,i): return i
    return None
# main-plane outline index per layer = the largest
main_idx={}
for lyr,ps in polys.items():
    main_idx[lyr]=max(range(ps.OutlineCount()), key=lambda i:abs(ps.Outline(i).Area()))
# obstacles for track clearance (non-GND copper per layer)
TW=FromMM(0.25); TCLR=FromMM(0.15)
segsL={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}; circL={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}
for t in b.GetTracks():
    if t.GetClass()!='PCB_TRACK' or t.GetNetCode()==gnd: continue
    if t.GetLayer() in segsL:
        s=t.GetStart();e=t.GetEnd(); segsL[t.GetLayer()].append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd: continue
        pos=p.GetPosition(); r=max(p.GetSize().x,p.GetSize().y)/2
        for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
            if p.IsOnLayer(lyr): circL[lyr].append((pos.x,pos.y,r))
def psd(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1;L2=dx*dx+dy*dy
    if L2==0:return math.hypot(px-x1,py-y1)
    t=max(0.,min(1.,((px-x1)*dx+(py-y1)*dy)/L2));return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def seg_clear(lyr,ax,ay,bx,by):
    # sample along the segment, check clearance to non-GND copper on that layer
    L=math.hypot(bx-ax,by-ay); n=max(2,int(L/FromMM(0.2)))
    need=TW/2+TCLR
    for k in range(n+1):
        px=ax+(bx-ax)*k/n; py=ay+(by-ay)*k/n
        for x1,y1,x2,y2,hw in segsL[lyr]:
            if psd(px,py,x1,y1,x2,y2)<need+hw: return False
        for cx,cy,cr in circL[lyr]:
            if math.hypot(px-cx,py-cy)<need+cr: return False
    return True
# isolated GND pads = GND pad NOT inside the main outline on its layer(s), and its local fill is small
gpads=[p for f in b.GetFootprints() for p in f.Pads() if p.GetNetCode()==gnd]
def on_main(pad):
    for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
        if pad.IsOnLayer(lyr):
            ci=contain_idx(lyr,pad.GetPosition())
            if ci==main_idx.get(lyr): return True
    return False
iso=[p for p in gpads if not on_main(p)]
print("isolated GND pads:",len(iso))
placed=0
for p in iso:
    pos=p.GetPosition()
    # nearest point on a main outline on a routable layer, try each layer the pad is on
    best=None
    for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
        if not p.IsOnLayer(lyr): continue
        ps=polys[lyr]; mi=main_idx[lyr]; ol=ps.Outline(mi)
        for k in range(ol.PointCount()):
            q=ol.CPoint(k); d=math.hypot(q.x-pos.x,q.y-pos.y)
            if best is None or d<best[0]: best=(d,lyr,q.x,q.y)
    if not best: continue
    d,lyr,qx,qy=best
    # step the endpoint slightly INTO the main fill
    if seg_clear(lyr,pos.x,pos.y,qx,qy):
        tr=pcbnew.PCB_TRACK(b); tr.SetStart(VECTOR2I(int(pos.x),int(pos.y))); tr.SetEnd(VECTOR2I(int(qx),int(qy)))
        tr.SetWidth(TW); tr.SetLayer(lyr); tr.SetNetCode(gnd); b.Add(tr); placed+=1
        print("  jumper %s %.2fmm from %s.%s"%(b.GetLayerName(lyr),ToMM(d),p.GetParent().GetReference(),p.GetPadName()))
    else:
        print("  NO clear direct jumper for %s.%s (d=%.2f) - needs manual finish"%(p.GetParent().GetReference(),p.GetPadName(),ToMM(d)))
print("jumper tracks placed:",placed)
pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard("LightDome_gnd_stitched.kicad_pcb",b)
