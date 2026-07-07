#!/usr/bin/env python3
# Final connect for the last isolated GND pads via L-shaped (2-seg) jumpers on either layer.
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
mainidx={l:max(range(ps.OutlineCount()),key=lambda i:abs(ps.Outline(i).Area())) for l,ps in polys.items()}
def in_main(lyr,x,y):
    ps=polys.get(lyr)
    return ps is not None and ps.Contains(VECTOR2I(int(x),int(y)),mainidx[lyr])
TW=FromMM(0.25); TCLR=FromMM(0.15); need=TW/2+TCLR
segsL={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}; circL={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}
for t in b.GetTracks():
    if t.GetClass()=='PCB_TRACK' and t.GetNetCode()!=gnd and t.GetLayer() in segsL:
        s=t.GetStart();e=t.GetEnd(); segsL[t.GetLayer()].append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd: continue
        pp=p.GetPosition(); rr=max(p.GetSize().x,p.GetSize().y)/2
        for l in (pcbnew.F_Cu,pcbnew.B_Cu):
            if p.IsOnLayer(l): circL[l].append((pp.x,pp.y,rr))
def psd(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1;L2=dx*dx+dy*dy
    if L2==0:return math.hypot(px-x1,py-y1)
    t=max(0.,min(1.,((px-x1)*dx+(py-y1)*dy)/L2));return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def sclear(l,ax,ay,bx,by):
    L=math.hypot(bx-ax,by-ay); n=max(2,int(L/FromMM(0.15)))
    for k in range(n+1):
        px=ax+(bx-ax)*k/n; py=ay+(by-ay)*k/n
        for x1,y1,x2,y2,hw in segsL[l]:
            if psd(px,py,x1,y1,x2,y2)<need+hw: return False
        for cx,cy,cr in circL[l]:
            if math.hypot(px-cx,py-cy)<need+cr: return False
    return True
def addtrk(l,ax,ay,bx,by):
    tr=pcbnew.PCB_TRACK(b); tr.SetStart(VECTOR2I(int(ax),int(ay))); tr.SetEnd(VECTOR2I(int(bx),int(by)))
    tr.SetWidth(TW); tr.SetLayer(l); tr.SetNetCode(gnd); b.Add(tr)

# target pads: any GND pad not connected — recompute via ratsnest is hard; use the known 2
targets=[]
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd and f.GetReference() in ("C38","U11","C11") :
            targets.append((f.GetReference(),p))
placed=0
for ref,p in targets:
    pos=p.GetPosition(); px,py=pos.x,pos.y
    if in_main(pcbnew.F_Cu,px,py) or in_main(pcbnew.B_Cu,px,py):  # already tied
        continue
    done=False
    for l in ([pcbnew.F_Cu,pcbnew.B_Cu] if p.IsOnLayer(pcbnew.F_Cu) else [pcbnew.B_Cu,pcbnew.F_Cu]):
        if done: break
        # scan a mid-point M in a ring; both pad->M and M->main must be clear, M in main
        for R in range(4,50,3):
            r=FromMM(R/10.0)
            for a in range(0,360,10):
                mx=px+r*math.cos(math.radians(a)); my=py+r*math.sin(math.radians(a))
                if not in_main(l,mx,my): continue
                if sclear(l,px,py,mx,my):
                    addtrk(l,px,py,mx,my); placed+=1; done=True
                    print("  %s: jumper on %s len %.2fmm"%(ref,b.GetLayerName(l),ToMM(r))); break
            if done: break
    if not done: print("  %s: still no path"%ref)
print("final jumpers:",placed)
pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard("LightDome_gnd_stitched.kicad_pcb",b)
