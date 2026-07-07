#!/usr/bin/env python3
"""Minimal CDP driver for the EasyEDA Pro editor tab.

Usage:
  cdp.py version                      # print browser version
  cdp.py tabs                         # list page targets (url/title/id)
  cdp.py eval <file.js>               # eval JS file in the EasyEDA editor tab, print JSON result
  cdp.py eval - < script.js           # eval from stdin

Picks the tab whose URL contains 'easyeda.com/editor'. The JS is wrapped so its
last expression / an explicit `return`-style IIFE value is JSON-returned.
"""
import asyncio, json, sys, urllib.request
import websockets

PORT = 9222
EDITOR_MATCH = "easyeda.com/editor"

def _http(path):
    with urllib.request.urlopen(f"http://127.0.0.1:{PORT}{path}", timeout=5) as r:
        return json.loads(r.read().decode())

def pick_ws():
    tabs = _http("/json")
    pages = [t for t in tabs if t.get("type") == "page"]
    ed = [t for t in pages if EDITOR_MATCH in t.get("url", "")]
    target = (ed or pages)
    if not target:
        raise SystemExit("no page target found")
    return target[0]["webSocketDebuggerUrl"], target[0]

async def _eval(js, timeout=120):
    ws_url, tab = pick_ws()
    async with websockets.connect(ws_url, max_size=None, ping_interval=None) as ws:
        wrapped = "(async()=>{try{const __r=await (async()=>{%s})();"\
                  "return JSON.stringify({ok:true,v:__r});}"\
                  "catch(e){return JSON.stringify({ok:false,err:String(e&&e.stack||e)});}})()" % js
        await ws.send(json.dumps({"id":1,"method":"Runtime.enable"}))
        await ws.recv()
        await ws.send(json.dumps({"id":2,"method":"Runtime.evaluate","params":{
            "expression":wrapped,"awaitPromise":True,"returnByValue":True,"timeout":timeout*1000}}))
        while True:
            msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=timeout+5))
            if msg.get("id") == 2:
                res = msg.get("result",{})
                if "exceptionDetails" in res:
                    return {"ok":False,"err":json.dumps(res["exceptionDetails"])[:800]}
                val = res.get("result",{}).get("value")
                try: return json.loads(val)
                except Exception: return {"ok":True,"v":val}

async def _shot(outfile, timeout=60):
    ws_url, tab = pick_ws()
    import base64
    async with websockets.connect(ws_url, max_size=None, ping_interval=None) as ws:
        await ws.send(json.dumps({"id":1,"method":"Page.enable"})); await ws.recv()
        await ws.send(json.dumps({"id":2,"method":"Page.captureScreenshot",
                                  "params":{"format":"png","captureBeyondViewport":False}}))
        while True:
            msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=timeout))
            if msg.get("id") == 2:
                data = msg.get("result",{}).get("data")
                if not data: return {"ok":False,"err":str(msg)[:300]}
                open(outfile,"wb").write(base64.b64decode(data))
                return {"ok":True,"file":outfile,"bytes":len(base64.b64decode(data))}

def main():
    if len(sys.argv) < 2:
        print(__doc__); return
    cmd = sys.argv[1]
    if cmd == "shot":
        print(json.dumps(asyncio.run(_shot(sys.argv[2]))))
    elif cmd == "version":
        print(json.dumps(_http("/json/version"), indent=2))
    elif cmd == "tabs":
        for t in _http("/json"):
            if t.get("type")=="page":
                print(t.get("id"), "|", t.get("url","")[:90], "|", t.get("title","")[:40])
    elif cmd == "eval":
        src = sys.stdin.read() if sys.argv[2]=="-" else open(sys.argv[2]).read()
        print(json.dumps(asyncio.run(_eval(src)), indent=2))
    else:
        raise SystemExit(f"unknown cmd {cmd}")

if __name__ == "__main__":
    main()
