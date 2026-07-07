#!/usr/bin/env python3
# Surgical fix: remove offending via + re-route U11 conservatively + strip fragment -> 0/0.
import pcbnew, math, collections
from pcbnew import VECTOR2I, FromMM
F="LightDome_gnd_stitched.kicad_pcb"
b=pcbnew.LoadBoard(F)
gnd=b.GetNetInfo().GetNetItem("GND").GetNetCode()

# 1. remove GND via causing the 4 hole_clearance @ (-3.393,-22.886)
hx,hy=FromMM(-3.393),FromMM(-22.886)
for t in list(b.GetTracks()):
    if t.GetClass()=='PCB_VIA' and t.GetNetCode()==gnd:
        p=t.GetPosition()
        if math.hypot(p.x-hx,p.y-hy)<FromMM(1.0): b.Remove(t); print("removed hole-clearance via")
# 2. remove existing GND jumper tracks near U11 (11.28,5.56) so we can re-route clean
ux,uy=FromMM(11.28),FromMM(5.56)
for t in list(b.GetTracks()):
    if t.GetClass()=='PCB_TRACK' and t.GetNetCode()==gnd:
        s=t.GetStart()
        if math.hypot(s.x-ux,s.y-uy)<FromMM(2.5): b.Remove(t)

# recreate zones fresh + fill, extract polys (pure python)
_xs=[];_ys=[]
for d in b.GetDrawings():
    if d.GetLayer()==pcbnew.Edge_Cuts:
        bb=d.GetBoundingBox(); _xs+=[bb.GetLeft(),bb.GetRight()]; _ys+=[bb.GetTop(),bb.GetBottom()]
BX0,BY0,BX1,BY1=min(_xs),min(_ys),max(_xs),max(_ys); EI=FromMM(1.0)
for z in [z for z in b.Zones() if (hasattr(z,'GetNetCode') and z.GetNetCode()==gnd)]: b.Remove(z)
ZON={}
for layer in (pcbnew.F_Cu,pcbnew.B_Cu):
    z=pcbnew.ZONE(b); z.SetLayer(layer); z.SetNetCode(gnd); z.SetIsFilled(False)
    z.SetLocalClearance(FromMM(0.1)); z.SetMinThickness(FromMM(0.15)); z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL); z.SetIslandRemovalMode(0)
    o=z.Outline(); o.NewOutline()
    for x,y in [(BX0+EI,BY0+EI),(BX1-EI,BY0+EI),(BX1-EI,BY1-EI),(BX0+EI,BY1-EI)]: o.Append(int(x),int(y))
    b.Add(z); ZON[layer]=z
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
POLY={l:[] for l in (pcbnew.F_Cu,pcbnew.B_Cu)}
for l in POLY:
    ps=ZON[l].GetFilledPolysList(l)
    for i in range(ps.OutlineCount()):
        ol=ps.Outline(i); POLY[l].append([(ol.CPoint(k).x,ol.CPoint(k).y) for k in range(ol.PointCount())])
def pip(x,y,poly):
    n=len(poly); ins=False; j=n-1
    for i in range(n):
        xi,yi=poly[i]; xj,yj=poly[j]
        if ((yi>y)!=(yj>y)) and (x<(xj-xi)*(y-yi)/(yj-yi+1e-9)+xi): ins=not ins
        j=i
    return ins
def cidx(l,x,y):
    for i,poly in enumerate(POLY[l]):
        if pip(x,y,poly): return i
    return None
def area(poly):
    a=0;n=len(poly)
    for i in range(n): x1,y1=poly[i];x2,y2=poly[(i+1)%n];a+=x1*y2-x2*y1
    return abs(a)/2
nodes=[(l,i) for l in POLY for i in range(len(POLY[l]))]; idx={n:k for k,n in enumerate(nodes)}; par=list(range(len(nodes)))
def fnd(x):
    while par[x]!=x: par[x]=par[par[x]]; x=par[x]
    return x
def uni(a,c):
    ra,rc=fnd(a),fnd(c)
    if ra!=rc: par[ra]=rc
def link(x,y):
    fi=cidx(pcbnew.F_Cu,x,y); bi=cidx(pcbnew.B_Cu,x,y)
    if fi is not None and bi is not None: uni(idx[(pcbnew.F_Cu,fi)],idx[(pcbnew.B_Cu,bi)])
for t in b.GetTracks():
    if t.GetClass()=='PCB_VIA' and t.GetNetCode()==gnd: p=t.GetPosition(); link(p.x,p.y)
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()==gnd and p.GetDrillSize().x>0: pp=p.GetPosition(); link(pp.x,pp.y)
ca=collections.defaultdict(float)
for k,(l,i) in enumerate(nodes): ca[fnd(k)]+=area(POLY[l][i])
main=max(ca,key=lambda r:ca[r])
def in_main(l,x,y):
    ci=cidx(l,x,y); return ci is not None and fnd(idx[(l,ci)])==main
# 3. strip island-maker vias
for t in list(b.GetTracks()):
    if t.GetClass()=='PCB_VIA' and t.GetNetCode()==gnd:
        p=t.GetPosition()
        if not (in_main(pcbnew.F_Cu,p.x,p.y) or in_main(pcbnew.B_Cu,p.x,p.y)): b.Remove(t)
# 4. re-route isolated pads with CONSERVATIVE margin
def obst(layer):
    segs=[];circ=[]
    for t in b.GetTracks():
        if t.GetClass()=='PCB_TRACK' and t.GetNetCode()!=gnd and t.GetLayer()==layer:
            s=t.GetStart();e=t.GetEnd(); segs.append((s.x,s.y,e.x,e.y,t.GetWidth()/2))
    for f in b.GetFootprints():
        for p in f.Pads():
            if p.GetNetCode()==gnd or not p.IsOnLayer(layer): continue
            pp=p.GetPosition(); circ.append((pp.x,pp.y,max(p.GetSize().x,p.GetSize().y)/2))
    return segs,circ
def psd(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1;L2=dx*dx+dy*dy
    if L2==0:return math.hypot(px-x1,py-y1)
    t=max(0.,min(1.,((px-x1)*dx+(py-y1)*dy)/L2));return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
GRID=FromMM(0.2); TW=FromMM(0.2); need=TW/2+FromMM(0.1)   # conservative: 0.32mm from obstacles
def maze(pad):
    pos=pad.GetPosition()
    for layer in ([pcbnew.F_Cu,pcbnew.B_Cu] if pad.IsOnLayer(pcbnew.F_Cu) else [pcbnew.B_Cu,pcbnew.F_Cu]):
        segs,circ=obst(layer)
        def free(x,y):
            for x1,y1,x2,y2,hw in segs:
                if psd(x,y,x1,y1,x2,y2)<need+hw: return False
            for cx,cy,cr in circ:
                if math.hypot(x-cx,y-cy)<need+cr: return False
            return True
        W=FromMM(20); sx=round(pos.x/GRID); sy=round(pos.y/GRID)
        seen={(sx,sy)}; came={}; dq=collections.deque([(sx,sy)]); found=None
        while dq:
            cx,cy=dq.popleft(); wx,wy=cx*GRID,cy*GRID
            if abs(wx-pos.x)>W or abs(wy-pos.y)>W: continue
            if (cx,cy)!=(sx,sy) and in_main(layer,wx,wy) and free(wx,wy): found=(cx,cy); break
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
                nx,ny=cx+dx,cy+dy
                if (nx,ny) in seen: continue
                if not free(nx*GRID,ny*GRID): continue
                seen.add((nx,ny)); came[(nx,ny)]=(cx,cy); dq.append((nx,ny))
        if found:
            path=[found]; cur=found
            while cur in came: cur=came[cur]; path.append(cur)
            path=path[::-1]
            pts=[VECTOR2I(int(pos.x),int(pos.y))]+[VECTOR2I(int(cx*GRID),int(cy*GRID)) for cx,cy in path]
            for i in range(len(pts)-1):
                tr=pcbnew.PCB_TRACK(b); tr.SetStart(pts[i]); tr.SetEnd(pts[i+1]); tr.SetWidth(TW); tr.SetLayer(layer); tr.SetNetCode(gnd); b.Add(tr)
            return b.GetLayerName(layer),len(path)
    return None
iso=[]
for f in b.GetFootprints():
    for p in f.Pads():
        if p.GetNetCode()!=gnd: continue
        pp=p.GetPosition(); om=any(p.IsOnLayer(l) and in_main(l,pp.x,pp.y) for l in (pcbnew.F_Cu,pcbnew.B_Cu))
        if not om: iso.append((f.GetReference(),p))
print("isolated:",[r for r,_ in iso])
for ref,p in iso:
    r=maze(p); print(("  routed %s on %s"%(ref,r[0])) if r else "  FAILED "+ref)
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
pcbnew.SaveBoard(F,b); print("saved")
