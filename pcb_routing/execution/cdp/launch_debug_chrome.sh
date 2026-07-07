#!/usr/bin/env bash
# Launch a headless Chrome on :9222 using a CLONE of the user's logged-in profile,
# so we inherit the authenticated EasyEDA session without touching the running Chrome.
# Reusable EasyEDA CDP driver bootstrap. Idempotent-ish: re-clones session-critical files.
set -u
SRC="$HOME/.config/google-chrome"
CLONE="/tmp/eda_chrome_clone"          # /tmp ok: transient runtime, tooling is in-repo
PORT="${1:-9222}"
URL="${2:-https://pro.easyeda.com/editor#id=6bc5d4089b4a4ca298b7935286f80404}"

echo "[*] cloning profile (excl caches) → $CLONE"
mkdir -p "$CLONE"
# rsync the whole profile except heavy caches; ignore 'vanished file' (live profile) exit 24
rsync -a --delete \
  --exclude 'Default/Cache' --exclude 'Default/Code Cache' --exclude 'Default/GPUCache' \
  --exclude 'Default/Service Worker/CacheStorage' --exclude 'Default/DawnCache' \
  --exclude 'Default/DawnGraphiteCache' --exclude 'Default/DawnWebGPUCache' \
  --exclude 'GrShaderCache' --exclude 'ShaderCache' --exclude '*/Cache' \
  --exclude 'component_crx_cache' --exclude 'Crash Reports' \
  "$SRC/" "$CLONE/" 2>/dev/null
rc=$?; [ $rc -ne 0 ] && [ $rc -ne 24 ] && echo "[!] rsync rc=$rc (continuing)"
# clear singleton locks so a 2nd chrome can use the clone
rm -f "$CLONE"/Singleton* 2>/dev/null

# kill any prior debug chrome on this clone
pkill -f "user-data-dir=$CLONE" 2>/dev/null; sleep 1

echo "[*] launching headless debug chrome on :$PORT"
nohup /opt/google/chrome/chrome \
  --user-data-dir="$CLONE" \
  --remote-debugging-port="$PORT" \
  --remote-allow-origins='*' \
  --headless=new \
  --window-size=1920,1200 --force-device-scale-factor=1 --hide-scrollbars \
  --no-first-run --no-default-browser-check \
  --disable-features=Translate,MediaRouter \
  "$URL" >/tmp/eda_chrome.log 2>&1 &
echo "[*] pid $!  — waiting for CDP…"
for i in $(seq 1 20); do
  if curl -s --max-time 1 "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1; then
    echo "[+] CDP up on :$PORT"; curl -s "http://127.0.0.1:$PORT/json/version" | head -c 200; echo; exit 0
  fi
  sleep 1
done
echo "[!] CDP did not come up — see /tmp/eda_chrome.log"; tail -5 /tmp/eda_chrome.log; exit 1
