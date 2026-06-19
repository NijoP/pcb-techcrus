#!/usr/bin/env python3
"""JLCPCB-style DFM checker for a KiCad 7 .kicad_pcb (2-layer).

Encodes JLCPCB standard 2-layer capability rules as geometric checks so the
reviewer's DFM counts can be independently confirmed or refuted on real
geometry (not a CAD tool's opaque report). Senior-HW "verify the number" tool.

Categories: via-in-pad, pad-to-edge, pad-to-pad spacing, hole-to-hole (PTH)
spacing, silk-to-pad, silk-to-hole. Distances in mm.

Usage: python3 dfm_check.py <board.kicad_pcb>
Reads the file only; prints a report to stdout. Writes nothing.
"""
import sys, re, math

# --- JLCPCB standard 2-layer rules (mm) ---
R = dict(
    silk_to_pad=0.15,      # silk clearance to SMD/exposed copper pad (recommend 6mil)
    silk_to_hole=0.15,     # silk clearance to drilled hole edge
    pad_to_edge=0.20,      # copper/pad to board edge
    pad_to_pad=0.127,      # different-net pad clearance (5mil JLC min)
    hole_to_hole=0.50,     # PTH edge-to-edge (JLC min hole spacing)
)

def blocks(s, token):
    out=[]; i=0
    while True:
        i=s.find('('+token, i)
        if i<0: break
        d=0; j=i
        while j<len(s):
            c=s[j]
            if c=='(':d+=1
            elif c==')':
                d-=1
                if d==0: break
            j+=1
        out.append(s[i:j+1]); i=j+1
    return out

def f(x): return float(x)

def parse(path):
    s=open(path,errors='ignore').read()
    exs=[]; eys=[]
    for tok in ('gr_line','gr_rect','gr_arc','gr_poly'):
        for blk in blocks(s,tok):
            if 'Edge.Cuts' not in blk: continue
            for a,b in re.findall(r'\((?:start|end|xy|center)\s+([-\d.]+)\s+([-\d.]+)\)', blk):
                exs.append(f(a)); eys.append(f(b))
    edge=(min(exs),min(eys),max(exs),max(eys)) if exs else None

    pads=[]; holes=[]; silk=[]
    for fp in blocks(s,'footprint'):
        at=re.search(r'\(at ([-\d.]+) ([-\d.]+)(?:\s+([-\d.]+))?\)', fp)
        if not at: continue
        ox,oy=f(at.group(1)),f(at.group(2)); orot=f(at.group(3) or 0)
        ref=re.search(r'(?:property "Reference"|fp_text reference) "([^"]*)"', fp)
        ref=ref.group(1) if ref else '?'
        cos=math.cos(math.radians(orot)); sin=math.sin(math.radians(orot))
        def place(px,py):
            return (ox+px*cos-py*sin, oy+px*sin+py*cos)
        for pm in blocks(fp,'pad'):
            pat=re.search(r'\(at ([-\d.]+) ([-\d.]+)(?:\s+([-\d.]+))?\)', pm)
            sz=re.search(r'\(size ([-\d.]+) ([-\d.]+)\)', pm)
            if not pat or not sz: continue
            px,py=place(f(pat.group(1)),f(pat.group(2)))
            w,h=f(sz.group(1)),f(sz.group(2))
            net=re.search(r'\(net \d+ "([^"]*)"', pm)
            net=net.group(1) if net else ''
            dr=re.search(r'\(drill ([-\d.]+)\)', pm)
            ptype='smd' if '"smd"' in pm or ' smd ' in pm else ('thru' if 'thru_hole' in pm else 'other')
            pads.append(dict(x=px,y=py,w=w,h=h,net=net,ref=ref,type=ptype))
            if dr: holes.append((px,py,f(dr.group(1)),ref))
        for tag in ('fp_text','fp_line','fp_rect','fp_poly','fp_circle'):
            for g in blocks(fp,tag):
                if 'SilkS' not in g: continue
                pts=[]
                for a,b in re.findall(r'\((?:start|end|center|at|xy)\s+([-\d.]+)\s+([-\d.]+)', g):
                    pts.append(place(f(a),f(b)))
                silk.append((ref,pts))
    for vm in re.finditer(r'\(via\b(.*?)\)\s', s, re.S):
        blk=vm.group(0)
        at=re.search(r'\(at ([-\d.]+) ([-\d.]+)\)', blk)
        dr=re.search(r'\(drill ([-\d.]+)\)', blk)
        if at:
            d=f(dr.group(1)) if dr else 0.3
            holes.append((f(at.group(1)),f(at.group(2)),d,'via'))
    vias=[]
    for vm in re.finditer(r'\(via\b(.*?)\)\s', s, re.S):
        blk=vm.group(0)
        at=re.search(r'\(at ([-\d.]+) ([-\d.]+)\)', blk)
        net=re.search(r'\(net (\d+)\)', blk)
        if at: vias.append((f(at.group(1)),f(at.group(2)),net.group(1) if net else ''))
    return dict(edge=edge,pads=pads,holes=holes,silk=silk,vias=vias)

def pad_rect(p):
    return (p['x']-p['w']/2,p['y']-p['h']/2,p['x']+p['w']/2,p['y']+p['h']/2)

def pt_in_rect(x,y,r):
    return r[0]<=x<=r[2] and r[1]<=y<=r[3]

def rect_dist(a,b):
    dx=max(a[0]-b[2], b[0]-a[2], 0); dy=max(a[1]-b[3], b[1]-a[3], 0)
    return math.hypot(dx,dy)

def main(path):
    d=parse(path)
    edge=d['edge']; pads=d['pads']; holes=d['holes']; vias=d['vias']; silk=d['silk']
    print(f"board edge bbox: {edge}  ({edge[2]-edge[0]:.1f} x {edge[3]-edge[1]:.1f} mm)")
    print(f"pads={len(pads)} holes(drilled)={len(holes)} vias={len(vias)} silk-items={len(silk)}")
    smd=[p for p in pads if p['type']=='smd']

    vip=0; vipset=set()
    for vx,vy,vn in vias:
        for p in smd:
            if pt_in_rect(vx,vy,pad_rect(p)):
                vip+=1; vipset.add(p['ref']); break
    print(f"\n[via-in-pad]            {vip}  (refs: {sorted(vipset)[:15]})")

    pe=[]
    for p in pads:
        r=pad_rect(p)
        dmin=min(r[0]-edge[0], r[1]-edge[1], edge[2]-r[2], edge[3]-r[3])
        if dmin < R['pad_to_edge']:
            pe.append((p['ref'],round(dmin,3)))
    print(f"[pad-to-edge <{R['pad_to_edge']}]    {len(pe)}  {pe[:12]}")

    pp=0; ppset=set()
    n=len(pads)
    for i in range(n):
        a=pad_rect(pads[i])
        for j in range(i+1,n):
            if pads[i]['net'] and pads[i]['net']==pads[j]['net']: continue
            if pads[i]['ref']==pads[j]['ref']: continue
            b=pad_rect(pads[j])
            if abs(pads[i]['x']-pads[j]['x'])>3 or abs(pads[i]['y']-pads[j]['y'])>3: continue
            dd=rect_dist(a,b)
            if dd < R['pad_to_pad']:
                pp+=1; ppset.add(tuple(sorted((pads[i]['ref'],pads[j]['ref']))))
    print(f"[pad-to-pad <{R['pad_to_pad']}]   {pp}  pairs={sorted(ppset)[:12]}")

    hh=0; hhset=set()
    m=len(holes)
    for i in range(m):
        xi,yi,di,ri=holes[i]
        for j in range(i+1,m):
            xj,yj,dj,rj=holes[j]
            if abs(xi-xj)>2 or abs(yi-yj)>2: continue
            cc=math.hypot(xi-xj,yi-yj); e2e=cc-di/2-dj/2
            if e2e < R['hole_to_hole']:
                hh+=1; hhset.add(tuple(sorted((ri,rj))))
    print(f"[hole-to-hole <{R['hole_to_hole']}]   {hh}  pairs(sample)={sorted(hhset)[:12]}")

    sp=0; sh=0; spset=set(); shset=set()
    for ref,pts in silk:
        for (sx,sy) in pts:
            for p in smd:
                r=pad_rect(p)
                if pt_in_rect(sx,sy,r) or (min(abs(sx-r[0]),abs(sx-r[2]))<R['silk_to_pad'] and r[1]-0.2<=sy<=r[3]+0.2):
                    sp+=1; spset.add(ref); break
            for (hx,hy,hd,hr) in holes:
                if math.hypot(sx-hx,sy-hy) < hd/2 + R['silk_to_hole']:
                    sh+=1; shset.add(ref); break
    print(f"[silk-to-pad approx]    {sp} hits across refs {sorted(spset)[:12]}")
    print(f"[silk-to-hole approx]   {sh} hits across refs {sorted(shset)[:12]}")

if __name__=='__main__':
    main(sys.argv[1])
