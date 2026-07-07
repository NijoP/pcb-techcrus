#!/bin/bash
# run_in_eda.sh <script.js> <marker>
# Inject <script.js> into the open EasyEDA Run-Script CodeMirror, run it, print the Tips-modal
# text whose innermost element startsWith <marker>. Robust: settle delays + focus-verify + retry.
# Calibrated: editor click (588,560), Run(676,847). Window 1920x941.
AB=/home/nijo/.local/opt/node-v22.22.2-linux-x64/bin/agent-browser
FILE="$1"; MARKER="${2:-RESULT}"
# auto-detect editor + Run button positions (the dialog can reopen at different spots)
COORDS=$("$AB" eval '(()=>{const e=document.querySelector(".cm-editor");if(!e)return "NOED";const r=e.getBoundingClientRect();let run=null;for(const b of document.querySelectorAll("button,.ivu-btn,[class*=btn]")){const t=(b.textContent||"").trim();if(/^Run/.test(t)){const rr=b.getBoundingClientRect();if(rr.width>0)run=Math.round(rr.x+rr.width/2)+","+Math.round(rr.y+rr.height/2);}}return Math.round(r.x+r.width/2)+","+Math.round(r.y+r.height/2)+";"+(run||"0,0");})()' 2>&1 | tail -1 | tr -d '"')
ED_X=$(echo "$COORDS" | cut -d';' -f1 | cut -d, -f1); ED_Y=$(echo "$COORDS" | cut -d';' -f1 | cut -d, -f2)
RUN_X=$(echo "$COORDS" | cut -d';' -f2 | cut -d, -f1); RUN_Y=$(echo "$COORDS" | cut -d';' -f2 | cut -d, -f2)
[ -z "$ED_X" ] || [ "$ED_X" = "NOED" ] && { echo "[run_in_eda] Run-Script dialog not open"; exit 5; }

focus_editor() {
  for i in 1 2 3 4; do
    "$AB" mouse move $ED_X $ED_Y >/dev/null 2>&1; sleep 0.2
    "$AB" mouse down left >/dev/null 2>&1; sleep 0.1
    "$AB" mouse up left >/dev/null 2>&1; sleep 0.3
    A=$("$AB" eval '(document.activeElement&&document.activeElement.className||"").indexOf("cm-content")>=0' 2>&1 | tail -1)
    [ "$A" = "true" ] && return 0
  done
  return 1
}

clear_editor() {
  for i in 1 2 3; do
    "$AB" press "Control+a" >/dev/null 2>&1; sleep 0.15
    "$AB" press "Delete"    >/dev/null 2>&1; sleep 0.2
    L=$("$AB" eval '((document.querySelector(".cm-content")||{}).textContent||"").length' 2>&1 | tail -1)
    [ "$L" = "0" ] && return 0
    focus_editor >/dev/null 2>&1
  done
  return 1
}

# close only a Tips/message modal (NOT the Run-Script dialog)
"$AB" eval '(()=>{for(const el of document.querySelectorAll("[class*=modal]")){const t=(el.textContent||"");if(/^\s*Tips/.test(t)||/APIPROBE|CREATEPROBE|SMOKE|RESULT|::/.test(t.slice(0,40))){for(const c of el.querySelectorAll("[class*=close],.ivu-modal-close")){try{c.click()}catch(e){}}}}return 1})()' >/dev/null 2>&1
sleep 0.3

focus_editor || { echo "[run_in_eda] FOCUS_FAIL"; exit 3; }
clear_editor || { echo "[run_in_eda] CLEAR_FAIL len=$("$AB" eval '((document.querySelector(".cm-content")||{}).textContent||"").length' 2>&1 | tail -1)"; exit 4; }

B64=$(base64 -w0 "$FILE")
PASTED=$("$AB" eval --base64 "$(printf '%s' "(()=>{const txt=new TextDecoder().decode(Uint8Array.from(atob('$B64'),c=>c.charCodeAt(0)));const cm=document.querySelector('.cm-content');cm.focus();const dt=new DataTransfer();dt.setData('text/plain',txt);cm.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));return cm.textContent.length;})()" | base64 -w0)" 2>&1 | tail -1)
SRC=$(wc -c < "$FILE")
echo "[run_in_eda] pasted=$PASTED chars (src $SRC)"
# sanity: pasted length should be within 25% of source (allowing newline collapse); warn if wildly off
python3 -c "import sys; p=int('$PASTED'); s=$SRC; sys.exit(0 if p>0 and p<=s+50 and p>=s*0.6 else 1)" || echo "[run_in_eda] WARN: paste length off — possible concatenation"

# run
"$AB" mouse move $RUN_X $RUN_Y >/dev/null 2>&1; sleep 0.2
"$AB" mouse down left >/dev/null 2>&1; sleep 0.1; "$AB" mouse up left >/dev/null 2>&1
sleep 2.5
# read the Tips-modal element whose text startsWith MARKER
"$AB" eval --base64 "$(printf '%s' "
(()=>{ const M=$(printf '%s' "$MARKER" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))');
  let best=null;
  for (const el of document.querySelectorAll('[class*=modal] *,[class*=Message] *,[class*=Notice] *')) {
    const t=(el.textContent||'').trim();
    if (t.startsWith(M) && (!best || t.length<best.length)) best=t;
  }
  return best || 'NO_RESULT_FOR::'+M;
})()" | base64 -w0)" 2>&1 | tail -1
