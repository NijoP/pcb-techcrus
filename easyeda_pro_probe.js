/* ============================================================================
 * Light Dome — EasyEDA PRO API DISCOVERY PROBE  (Step 1 of 2)
 * ----------------------------------------------------------------------------
 * WHY: the full schematic generator needs 3 things confirmed on YOUR build
 *   (the Pro API is flagged "early/unstable"): the LIBRARY SEARCH method, the
 *   shape of the object create() returns, and the shape of a PIN object.
 *   This probe discovers all three and prints them. It changes nothing on your
 *   schematic except (optionally) placing ONE test resistor you can delete.
 *
 * HOW TO RUN:
 *   1. Open a schematic page.
 *   2. Press F12 to open the browser/devtools Console (so you can read output).
 *   3. Settings > Extensions > Standalone Script > paste this > Run Script.
 *   4. Copy EVERYTHING printed in the Console (lines starting with [PROBE])
 *      and paste it back to me. I'll return the finished generator.
 * ========================================================================== */
(async function () {
  var out = [];
  function L(m) { out.push("" + m); try { console.log("[PROBE] " + m); } catch (e) {} }
  function J(o) { try { return JSON.stringify(o); } catch (e) { return "<unstringifiable>"; } }
  function keys(o) { try { return Object.keys(o).join(", "); } catch (e) { return "?"; } }
  function methodsOf(o) {
    var s = new Set();
    try { Object.keys(o).forEach(function (k) { s.add(k); }); } catch (e) {}
    try {
      var p = Object.getPrototypeOf(o);
      while (p && p !== Object.prototype) {
        Object.getOwnPropertyNames(p).forEach(function (k) { if (k !== "constructor") s.add(k); });
        p = Object.getPrototypeOf(p);
      }
    } catch (e) {}
    return Array.from(s).join(", ");
  }

  L("===== Light Dome Pro-API probe =====");

  // 1) Which eda.* namespaces exist?
  try {
    var ns = Object.keys(eda).filter(function (k) { return /^(lib|sch|dmt|sys|prj|wks)_/.test(k); });
    L("eda namespaces: " + ns.join(", "));
  } catch (e) { L("enumerate eda failed: " + e); }

  // 2) Inspect every library-ish object for a search-like method
  try {
    Object.keys(eda).forEach(function (k) {
      if (/lib/i.test(k)) L("methods of eda." + k + " : " + methodsOf(eda[k]));
    });
  } catch (e) { L("lib inspect failed: " + e); }

  // 3) Try likely library-search calls with a common part and report result shape
  var QUERY = "TP4056";
  var device = null;
  var candidates = [
    ["lib_Device.search", function () { return eda.lib_Device.search(QUERY); }],
    ["lib_Device.searchDevice", function () { return eda.lib_Device.searchDevice(QUERY); }],
    ["lib_LibrariesList.search", function () { return eda.lib_LibrariesList.search(QUERY); }],
    ["lib_Library.search", function () { return eda.lib_Library.search(QUERY); }],
    ["lib_Symbol.search", function () { return eda.lib_Symbol.search(QUERY); }],
    ["sys_Library.search", function () { return eda.sys_Library.search(QUERY); }]
  ];
  for (var i = 0; i < candidates.length; i++) {
    var name = candidates[i][0], fn = candidates[i][1];
    try {
      var r = await fn();
      L("OK  " + name + " -> top-level keys: " + (Array.isArray(r) ? "Array(" + r.length + ")" : keys(r)));
      var arr = Array.isArray(r) ? r : (r && (r.deviceList || r.list || r.items || r.result || r.data));
      if (arr && arr.length) {
        L("    first item keys: " + keys(arr[0]));
        L("    first item: " + J(arr[0]).slice(0, 400));
        if (!device && (arr[0].uuid || arr[0].libraryUuid)) device = arr[0];
      } else if (r && (r.uuid || r.libraryUuid)) {
        L("    result is itself a device: " + J(r).slice(0, 400));
        if (!device) device = r;
      }
    } catch (e) {
      L("--  " + name + " : not available (" + (e && e.message ? e.message : e) + ")");
    }
  }

  // 4) If a device was found, place it and report create() + pin shapes
  if (device) {
    try {
      var comp = await eda.sch_PrimitiveComponent.create(device, 100, 100);
      L("create() returned keys: " + keys(comp));
      L("create() returned: " + J(comp).slice(0, 400));
      var pid = comp && (comp.primitiveId || comp.id || comp.pid ||
                (comp.getState && comp.getState().primitiveId));
      L("guessed primitiveId = " + pid);
      if (pid != null && eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId) {
        var pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid);
        L("pin count = " + (pins && pins.length));
        if (pins && pins.length) {
          L("first pin keys: " + keys(pins[0]));
          L("first pin: " + J(pins[0]).slice(0, 400));
        }
      } else {
        L("could not get pins (primitiveId or getAllPinsByPrimitiveId missing)");
      }
    } catch (e) { L("place/pin probe failed: " + e); }
  } else {
    L("NO library-search candidate worked — check the 'methods of eda.lib*' lines above for the real search method name.");
  }

  L("===== probe done — copy all [PROBE] lines back to me =====");
  try { eda.sys_ToastMessage.showMessage("Probe done — copy the [PROBE] lines from the F12 Console", 3); } catch (e) {}
  try { eda.sys_MessageBox.showInformationMessage(out.join("\n")); } catch (e) {}
})();
