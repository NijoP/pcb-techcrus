#!/usr/bin/env python3
import pcbnew, math
from pcbnew import VECTOR2I, FromMM, ToMM
b=pcbnew.LoadBoard("LightDome_gnd_stitched.kicad_pcb")
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()
pcbnew.ZONE_FILLER(b).Fill(b.Zones())

# collect GND fill outlines as nodes: (layer, idx). Keep poly handles.
polys={}   # layer -> SHAPE_POLY_SET
for z in b.Zones():
    if z.GetNetCode()!=gnd: continue
    for lyr in (pcbnew.F_Cu,pcbnew.B_Cu):
        if z.IsOnLayer(lyr): polys[lyr]=z.GetFilledPolysList(lyr)
nodes=[]
for lyr,ps in polys.items():
    for i in range(ps.OutlineCount()):
        nodes.append((lyr,i,abs(ps.Outline(i).Area())/1e12))
idx={(l,i):k for k,(l,i,a) in enumerate(nodes)}
par=list(range(len(nodes)))
def find(x):
    while par[x]!=x: par[x]=par[par[x]]; x=par[x]
    return x
def uni(a,c):
    ra,rc=find(a),find(c)
    if ra!=rc: par[ra]=rc

def contain_idx(lyr,pt):
    ps=polys.get(lyr)
    if not ps: return None
    for i in range(ps.OutlineCount()):
        if ps.Contains(pt,i): return i
    return None

# vias link F-outline & B-outline they sit in
gvias=[t.GetPosition() for t in b.GetTracks() if t.GetClass()=='PCB_VIA' and t.GetNetCode()==gnd]
for vp in gvias:
    fi=contain_idx(pcbnew.F_Cu,vp); bi=contain_idx(pcbnew.B_Cu,vp)
    if fi is not None and bi is not None and (pcbnew.F_Cu,fi) in idx and (pcbnew.B_Cu,bi) in idx:
        uni(idx[(pcbnew.F_Cu,fi)], idx[(pcbnew.B_Cu,bi)])
# TH GND pads also link F&B
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()!=gnd or p.GetDrillSize().x<=0: continue
        pp=p.GetPosition(); fi=contain_idx(pcbnew.F_Cu,pp); bi=contain_idx(pcbnew.B_Cu,pp)
        if fi is not None and bi is not None: uni(idx[(pcbnew.F_Cu,fi)], idx[(pcbnew.B_Cu,bi)])

# cluster areas
from collections import defaultdict
carea=defaultdict(float); cnodes=defaultdict(list)
for k,(l,i,a) in enumerate(nodes):
    r=find(k); carea[r]+=a; cnodes[r].append((l,i,a))
main=max(carea,key=lambda r:carea[r])
print("clusters:",{r:round(carea[r],0) for r in carea})
print("main area:",round(carea[main],0))

# collision check for via
VIA_DIA=FromMM(0.6);VIA_DRILL=FromMM(0.3);CLEAR=FromMM(0.18);KEEP=VIA_DIA/2+CLEAR;H2H=FromMM(0.5)
segs=[];circ=[];holes=[]
for t in b.GetTracks():
    if t.GetClass()=='PCB_VIA':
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
    for hx,hy in holes:
        if math.hypot(px-hx,py-hy)<H2H+VIA_DRILL/2:return False
    for x1,y1,x2,y2,hw in segs:
        if psd(px,py,x1,y1,x2,y2)<KEEP+hw:return False
    for cx,cy,cr in circ:
        if math.hypot(px-cx,py-cy)<KEEP+cr:return False
    return True

placed=0
for r in list(carea):
    if r==main: continue
    linked=False
    for (l,i,a) in cnodes[r]:
        ps=polys[l]; ol=ps.Outline(i)
        # sample points inside this isolated outline
        xs=[ol.CPoint(k).x for k in range(ol.PointCount())]; ys=[ol.CPoint(k).y for k in range(ol.PointCount())]
        x0,x1=min(xs),max(xs); y0,y1=min(ys),max(ys)
        other=pcbnew.B_Cu if l==pcbnew.F_Cu else pcbnew.F_Cu
        step=FromMM(0.5); yy=y0
        while yy<=y1 and not linked:
            xx=x0
            while xx<=x1:
                pt=VECTOR2I(int(xx),int(yy))
                if ps.Contains(pt,i):
                    oi=contain_idx(other,pt)
                    if oi is not None and find(idx[(other,oi)])==main and ok(xx,yy):
                        v=pcbnew.PCB_VIA(b);v.SetPosition(pt);v.SetWidth(VIA_DIA);v.SetDrill(VIA_DRILL);v.SetNetCode(gnd);v.SetViaType(pcbnew.VIATYPE_THROUGH);b.Add(v)
                        placed+=1; linked=True; break
                xx+=step
            yy+=step
        if linked: break
    if not linked:
        # route a jumper track from a GND pad in this cluster to the nearest main-plane fill point
        TW=FromMM(0.25); TCLR=FromMM(0.15); need=TW/2+TCLR
        tsegs={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}; tcirc={pcbnew.F_Cu:[],pcbnew.B_Cu:[]}
        for t in b.GetTracks():
            if t.GetClass()=='PCB_TRACK' and t.GetNetCode()!=gnd and t.GetLayer() in tsegs:
                s=t.GetStart();e=t.GetEnd(); tsegs[t.GetLayer()].append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
        for f in b.GetFootprints():
            for p in f.Pads():
                if p.GetNetCode()==gnd: continue
                pp=p.GetPosition(); rr=max(p.GetSize().x,p.GetSize().y)/2
                for lyr2 in (pcbnew.F_Cu,pcbnew.B_Cu):
                    if p.IsOnLayer(lyr2): tcirc[lyr2].append((pp.x,pp.y,rr))
        def sclear(lyr2,ax,ay,bx,by):
            L=math.hypot(bx-ax,by-ay); n=max(2,int(L/FromMM(0.2)))
            for k in range(n+1):
                px=ax+(bx-ax)*k/n; py=ay+(by-ay)*k/n
                for x1,y1,x2,y2,hw in tsegs[lyr2]:
                    if psd(px,py,x1,y1,x2,y2)<need+hw: return False
                for cx,cy,cr in tcirc[lyr2]:
                    if math.hypot(px-cx,py-cy)<need+cr: return False
            return True
        # candidate GND pads inside this cluster's outlines
        cand=[]
        for (l,i,a) in cnodes[r]:
            ps=polys[l]
            for f in b.GetFootprints():
                for p in f.Pads():
                    if p.GetNetCode()==gnd and p.IsOnLayer(l) and ps.Contains(p.GetPosition(),i):
                        cand.append((p,l))
        done2=False
        for (p,l) in cand:
            pos=p.GetPosition(); ps=polys[l]; mi=main_idx=max(range(ps.OutlineCount()),key=lambda k:abs(ps.Outline(k).Area())); ol=ps.Outline(mi)
            pts=sorted([(math.hypot(ol.CPoint(k).x-pos.x,ol.CPoint(k).y-pos.y),ol.CPoint(k).x,ol.CPoint(k).y) for k in range(ol.PointCount())])
            for d,qx,qy in pts[:8]:
                if sclear(l,pos.x,pos.y,qx,qy):
                    tr=pcbnew.PCB_TRACK(b); tr.SetStart(VECTOR2I(int(pos.x),int(pos.y))); tr.SetEnd(VECTOR2I(int(qx),int(qy)))
                    tr.SetWidth(TW); tr.SetLayer(l); tr.SetNetCode(gnd); b.Add(tr); placed+=1; done2=True
                    print("  jumper track %s %.2fmm placed for cluster area %.1f"%(b.GetLayerName(l),ToMM(d),carea[r])); break
            if done2: break
        if not done2:
            print("  cluster area %.1f: no clear jumper (manual finish)"%carea[r])
print("cluster-link vias/tracks placed:",placed)
pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity()
print("ratsnest:",b.GetConnectivity().GetUnconnectedCount(True))
pcbnew.SaveBoard("LightDome_gnd_stitched.kicad_pcb",b)
