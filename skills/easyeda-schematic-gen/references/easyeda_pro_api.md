# EasyEDA Pro Extension API — schematic generation reference

The "Standalone Script" box runs the **Pro `eda.*` API** (async/await). EasyEDA warns it is
early/unstable. Confirmed working on V2.2.45 "Full Online". Run from
**Settings ▸ Extensions ▸ Standalone Script ▸ Run Script** (open F12 console first).

## Confirmed API surface

### Library search (turn a part name into a placeable device)
- `await eda.lib_Device.search(query)` → **Array** of device items
  `{uuid, libraryUuid, name, symbolName, footprintName, manufacturer, manufacturerId, ...}`.
  Fuzzy & relevance-ranked. Also: `eda.lib_Device.getByLcscIds([ "C7519", ... ])`,
  `eda.lib_Device.searchByProperties(...)`. (`eda.lib_Symbol.search`, `eda.lib_Footprint.search`,
  `eda.lib_LibrariesList.getSystemLibraryUuid()` etc. also exist.)
  - **Offline mode** searches only the local/system library → specialty parts return junk/none.

### Place a component
- `await eda.sch_PrimitiveComponent.create(device, x, y, subPartName?, rotation?, mirror?, addIntoBom?, addIntoPcb?)`
  - `device` = a search item (works) **or** `{libraryUuid, uuid}`. Returns an object with
    `primitiveId`, `designator`, `component`, `symbol`, `footprint`, …
  - `getByLcscIds()`'s object shape has caused `create()` to throw "数据不符合规范" (data
    not compliant) — prefer feeding a **search() item** into `create()`.

### Read pins (to wire to them)
- `await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(primitiveId)` → array of pins
  `{x, y, pinNumber, pinName, rotation, pinLength, pinType, primitiveId}`.
  `x,y` is the pin's connection point; `rotation` ∈ {0,90,180,270}.

### Draw a wire / make a net  ← THIS is how connectivity happens
- `await eda.sch_PrimitiveWire.create([x1,y1,x2,y2], netName, color?, lineWidth?, lineType?)`.
  **The `netName` argument names the wire's net.** Same name anywhere = one node. There is
  **no standalone net-label primitive** in Pro (a net label is virtual — a name on a wire).
  Method to wire a pin = draw a short stub starting at `(pin.x,pin.y)` with the desired net.

### Net ports / power flags (alternative connectors)
- `eda.sch_PrimitiveComponent.createNetPort(direction, net, x, y, rot?, mirror?)`,
  `createNetFlag(identification, net, x, y, rot?, mirror?)`. Need a port/flag symbol UUID set
  first via `setNetPortComponentUuid_IN/OUT` / `setNetFlagComponentUuid_Ground/_Power`.
  Named wire stubs are simpler and were sufficient; net ports are the fallback if same-named
  wires ever fail to merge.

### Designators — CANNOT be set from the script
- `eda.sch_PrimitiveComponent.getAllPropertyNames()` returns **page** properties only
  (Border, Width, Title Block, Footprint, Device, …) — **no "Designator" field**, and
  `modify(primitiveId, {designator})` does nothing. **Set designators with `Design ▸ Annotate`.**
  Annotate **project-wide** so refdes are unique across pages.

### Misc
- `eda.sys_ToastMessage.showMessage(text, seconds)`, `eda.sys_MessageBox.showInformationMessage(text)`,
  `eda.dmt_EditorControl` (current document). `setTimeout` exists (guard it anyway).

## Pitfalls catalogue (each one cost a debug cycle — here's the fix + why)

1. **Never use `search()[0]`.** It's fuzzy: `"AO3400"`→a buzzer, `"WS2812B"`→an 820 pF cap,
   `"ESP32-C3-MINI-1U"`→a WROOM. **Fix:** token-match the result name (`hay()`); if nothing
   matches, **SKIP and log** (place nothing rather than junk).

2. **Reject resistor/cap ARRAYS.** `"10kΩ 0603 resistor"` returned `4D03WGJ0103T5E` (a
   4-element array) as [0]; the 2-pin wiring then shorted it. **Fix:** `isArray()` rejects
   `^4D\d`, `CAY16`, `EXB`, "array/network"; prefer the first clean single.

3. **Passive value precision — verify the EIA code (online search is non-deterministic).**
   `"1µF"` came back with **only 100 nF / 470 pF / 30 pF** one run → the picker placed 100 nF for
   the 1 µF caps. **Fix:** compute the expected **EIA code** and require it in the chosen part's
   name; do a **2nd query** for caps (add `X7R`); if still missing, **log `VALUE MISMATCH`** and
   fix by hand / LCSC. Cap codes: `1µF=105, 100nF=104, 10µF=106, 10nF=103, 4.7µF=475, 22µF=226`.
   Resistor 4-digit: `100k=1003, 10k=1002, 1k=1001, 5.1k=5101, 2k=2001, 47k=4702, 100Ω=1000`.
   Use ASCII `uF` (not `µF`) in queries; only reject the *obviously* wrong type.

3b. **Pin the exact PACKAGE variant from the build sheet.** A family search returns multiple
   packages — `"ME6211C33"` returned the **DFN `U4AG-N`** first, but the build sheet wants the
   **SOT-23-5 `M5G-N`** (hand-rework-friendly per NFR-07). **Fix:** put the package suffix in the
   query/token (e.g. `query "ME6211C33M5G"`, `token "me6211c33m5g|m5g"`) so wrong-package variants
   are skipped. Always pick the footprint the build sheet specifies, not just the first match.

4. **Two-pin nets shorted to one net.** `(pin.pinNumber=="1" || i===0)` double-fired when a
   symbol returned pins reversed → both ends got net A (R1 = CC1/CC1). **Fix:** assign **by
   pin number only** (`pinNumber==="1" ? A : B`), never by index.

5. **Net labels overlapped / pins shorted (CC2/VBUS/GND).** A centroid-only stub direction
   chose *vertical* stubs for near-centre pins, which overlapped on stacked connectors.
   **Fix:** take the stub **axis from `pin.rotation`** (horizontal pin → horizontal stub),
   the **direction (sign) from the centroid**. `OUT≈90` so labels clear the body.

6. **Pin-name mismatches per symbol.** Symbols name pins differently than datasheets:
   TP4056 `CHRG#`/`EP`; DW01A uses **`DOUT/COUT/VM`** (= OD/OC/CS); ME6211 `VSS/CE`; USB-C
   `SBU1/2`,`EH`(shield). **Fix:** normalize trailing `#`/leading `/~`; map by **pin NAME**
   with `#<number>` fallback; include aliases; **read the `UNMATCHED` log and add the names**.
   This is safety-critical for protection ICs (unmapped `DOUT/COUT` = floating FET gates).

7. **Online search rate-limits / errors transiently.** All searches started throwing after
   rapid re-runs. **Fix:** `searchRetry()` 4× with 0.8 s backoff + ~150 ms between parts.

8. **Designators stay `?`** — see API note. Use **Annotate (project-wide)**.

9. **Separate schematics don't merge.** Building each section as its own *Schematic* doc
   means shared rails (`VBUS/BAT+/GND/+3V3`) won't connect and refdes collide. **Build all
   sections as PAGES of ONE schematic.**

10. **Offline library is limited.** TP4056/DW01A/FS8205A/AO3401/USB-C/USBLC6/ME6211/PCF8574/
    SS14 exist offline; ESP32-C3-MINI-1U, ICM-42688, VL53L4CD, PMW3901, MAX17048, AO3400,
    WS2812B usually need **online** fetch. Strict matching SKIPs the missing ones cleanly.

## Verification (always finish with this)
- Run **Design ▸ Check / DRC** and confirm each net's membership matches `net_connection.md`
  §19 (e.g. `I2C_SDA` = all the pins it should contain).
- No single-pin nets, no unintended duplicates, `GNDA`↔`GND` joined at one point.
- Hand the section to **senior-hw-review** for the net-by-net verdict before moving on.
