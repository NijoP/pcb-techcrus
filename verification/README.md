# verification/ — Live schematic extraction & validation evidence (2026-07-01)

Authoritative, machine-extracted snapshot of the **live EasyEDA Pro schematic** (project
`6bc5d40…`, page P1.Schematic1) + the swarm validation verdict. This is the ground truth used
to validate the schematic before any PCB work.

| File | What |
|---|---|
| `00_ENGINEERING_VERDICT.md` | **START HERE** — Phase 5 understanding + Phase 6 verdict + must-fix list |
| `01_live_component_inventory.md` | 104 parts: device, decoded value, LCSC, footprint, live→intended designator |
| `02_live_reconstructed_netlist.md` | 57 nets → pin members (reconstructed from wire nets) |
| `03_designator_map_live_to_intended.md` | live refdes → `net_connection.md` designator (by device) — **use for all net checks** |
| `04_unconnected_and_nc_pins.md` | 47 no-wire pins (all legit NC/RESV/DNC/spare) |
| `05_device_connection_matrix.md` | per-device pin# → net (net-by-net review input) |
| `live_netlist.json` | machine-readable: `nets{}`, `components{}`, `unconnected[]` |

## Extraction method (reproducible)
1. **Logged-in Chrome on CDP:** clone the user's profile (`rsync` minus caches), `rm SingletonLock/Socket/Cookie`, launch `google-chrome --user-data-dir=<clone> --remote-debugging-port=9222 <project-url>`. (The chrome-devtools MCP spawns its *own* browser — it will NOT see the logged-in session; drive raw CDP instead: `/tmp/cdp.py`.)
2. **EasyEDA Pro API:** `window.eda` is undefined in the main world; the host API is **`window._EXTAPI_ROOT_`** (methods live on the prototype). Useful calls:
   - `sch_PrimitiveComponent.getAll()` → parts incl. `designator`, `manufacturerId`, `supplierId`(LCSC), `footprint`, `component.name`.
   - `sch_PrimitiveComponent.getAllPinsByPrimitiveId(id)` → pins with `pinNumber`, `pinName`, `x`, `y` (**no net field**).
   - `sch_PrimitiveWire.getAll()` → wires with `line`=[x1,y1,x2,y2…] and a **resolved `.net`** ← the connectivity source.
   - `sch_Netlist.getNetlist()` **hangs** (server RPC `getDisplayTitleById` times out); `sch_Net.getAllNets()` returns 0 → do NOT rely on them.
3. **Reconstruct pin→net:** pins & wires share the same coordinate units (scale 1); match each pin `(x,y)` to a wire endpoint → that wire's `.net`. (`/tmp/recon.py`) 336/383 pins matched; the 47 unmatched are genuine NC.

Regenerate: `/tmp/cdp.py eval /tmp/dump_sch.js > /tmp/sch_raw.json` → `python3 /tmp/recon.py` → `python3 /tmp/build_verification.py`.
