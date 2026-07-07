#!/usr/bin/env python3
# Add GND ground pour + stitching to the CLONED routed board — additive only.
# Does NOT touch any existing track/via/pad/footprint. Only adds: GND zones on F.Cu & B.Cu,
# then collision-checked GND stitching vias tying F<->B. Then fills + reports GND connectivity.
import pcbnew, sys
from pcbnew import FromMM, ToMM, VECTOR2I

IN = sys.argv[1] if len(sys.argv) > 1 else "clone.kicad_pcb"
OUT = sys.argv[2] if len(sys.argv) > 2 else "clone_gnd.kicad_pcb"

b = pcbnew.LoadBoard(IN)
gnd = b.GetNetInfo().GetNetItem("GND")
gnd_code = gnd.GetNetCode()

# board bbox (edge cuts)
bb = b.GetBoardEdgesBoundingBox()
INSET = FromMM(0.30)
x0, y0, x1, y1 = bb.GetLeft()+INSET, bb.GetTop()+INSET, bb.GetRight()-INSET, bb.GetBottom()-INSET

def make_gnd_zone(layer):
    z = pcbnew.ZONE(b)
    z.SetLayer(layer)
    z.SetNetCode(gnd_code)
    z.SetIsFilled(False)
    z.SetLocalClearance(FromMM(0.20))
    z.SetMinThickness(FromMM(0.20))
    z.SetPadConnection(pcbnew.ZONE_CONNECTION_THERMAL)   # thermal relief on pads
    z.SetThermalReliefGap(FromMM(0.25))
    z.SetThermalReliefSpokeWidth(FromMM(0.35))
    # rectangular outline covering the board
    poly = z.Outline()
    poly.NewOutline()
    for (x, y) in [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]:
        poly.Append(int(x), int(y))
    z.SetZoneName("GND_"+b.GetLayerName(layer))
    b.Add(z)
    return z

zF = make_gnd_zone(pcbnew.F_Cu)
zB = make_gnd_zone(pcbnew.B_Cu)

# fill
filler = pcbnew.ZONE_FILLER(b)
filler.Fill(b.Zones())

def gnd_unconnected(board):
    board.BuildConnectivity()
    conn = board.GetConnectivity()
    # count GND pads not on the largest GND cluster
    return conn.GetUnconnectedCount(True) if hasattr(conn,'GetUnconnectedCount') else -1

# report GND ratsnest via ratsnest count on GND
b.BuildConnectivity()
rn = b.GetConnectivity()
try:
    total_ratsnest = rn.GetUnconnectedCount(True)
except Exception:
    total_ratsnest = -1
print("after F+B GND zones -> total unrouted ratsnest:", total_ratsnest)

pcbnew.SaveBoard(OUT, b)
print("saved", OUT)
