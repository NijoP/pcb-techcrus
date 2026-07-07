#!/usr/bin/env python3
"""Reconstruct pin->net from a live schematic dump by coordinate-matching pins to wire vertices."""
import json, sys, collections

DUMP = sys.argv[1] if len(sys.argv) > 1 else "verification/snapshots/live_dump_2026-07-07.json"
OUT  = sys.argv[2] if len(sys.argv) > 2 else "verification/snapshots/live_netlist_2026-07-07.json"

d = json.load(open(DUMP)); v = d.get("v", d)
comps, wires = v["components"], v["wires"]

# map every wire vertex (x,y) -> set(nets)
vtx = collections.defaultdict(set)
for w in wires:
    net = w.get("net")
    if not net: continue
    ln = w.get("line") or []
    for i in range(0, len(ln) - 1, 2):
        vtx[(round(ln[i]), round(ln[i+1]))].add(net)

nets = collections.defaultdict(list)          # net -> [ "DES.pin(name)" ]
comp_pins = {}                                 # des -> {pin: net}
unconnected = []                               # (des, pin, name)
for c in comps:
    des = c.get("des")
    if not des: continue
    comp_pins[des] = {}
    for p in c.get("pins", []):
        if "num" not in p: continue
        key = (round(p["x"]), round(p["y"]))
        ns = vtx.get(key)
        if ns and len(ns) == 1:
            net = next(iter(ns))
            nets[net].append(f"{des}.{p['num']}({p.get('name')})")
            comp_pins[des][p["num"]] = net
        elif ns and len(ns) > 1:
            net = sorted(ns)[0]
            nets[net].append(f"{des}.{p['num']}({p.get('name')})*MULTI")
            comp_pins[des][p["num"]] = net + "*MULTI"
        else:
            unconnected.append({"des": des, "pin": p["num"], "name": p.get("name")})

result = {
    "counts": {"components": len([c for c in comps if c.get('des')]),
               "wires": len(wires), "nets": len(nets),
               "connected_pins": sum(len(x) for x in nets.values()),
               "unconnected_pins": len(unconnected)},
    "nets": {k: sorted(v) for k, v in sorted(nets.items())},
    "components": comp_pins,
    "unconnected": unconnected,
    "inventory": [{"des": c.get("des"), "name": c.get("name"), "lcsc": c.get("lcsc")}
                  for c in comps if c.get("des")],
}
json.dump(result, open(OUT, "w"), indent=1)
print("nets:", len(nets), "connected:", result["counts"]["connected_pins"],
      "unconnected:", len(unconnected))

# diff vs old baseline
try:
    old = json.load(open("verification/live_netlist.json"))
    old_nets = set(old.get("nets", {}).keys())
    new_nets = set(nets.keys())
    print("NET delta  + :", sorted(new_nets - old_nets))
    print("NET delta  - :", sorted(old_nets - new_nets))
    old_des = {c.get("designator") or c.get("des") for c in
               (old.get("inventory") or old.get("components", {}).keys() if isinstance(old.get("components"), dict) else [])}
except Exception as e:
    print("diff skipped:", e)

# component delta by designator vs doc-01 count (108)
print("current real components:", result["counts"]["components"])
