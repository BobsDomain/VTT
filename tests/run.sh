#!/bin/bash
# Tabletop's tests. Each test file gets a fresh server (port 3999, DM key k1, an empty data folder).
#   bash tests/run.sh                 every tests/*.test.js
#   bash tests/run.sh camp30 mass25   just these
# Needs: npm ci, plus Playwright for the screen tests (npm i --no-save playwright && npx playwright install chromium).
# Prints PASS/FAIL per check; the last line of each file is ALL PASS or FAILED: …; exits 1 if any check failed.
cd "$(dirname "$0")/.."
REPO=$(pwd); export TT_DATA=${TT_DATA:-/tmp/tt-data}
files=(); if [ $# -eq 0 ]; then files=(tests/*.test.js); else for n in "$@"; do files+=("tests/${n%.test.js}.test.js"); done; fi
bad=0
for f in "${files[@]}"; do
  pkill -f "node $REPO/server.js" 2>/dev/null; sleep 0.5
  rm -rf "$TT_DATA" && mkdir -p "$TT_DATA"
  PORT=3999 DM_KEY=k1 DATA_DIR="$TT_DATA" TABLETOP_DDB_API=http://localhost:4001/ node "$REPO/server.js" > "$TT_DATA/../tt-server.log" 2>&1 &
  for i in $(seq 1 60); do curl -s -o /dev/null localhost:3999 && break; sleep 0.25; done
  out=$(NODE_PATH="$REPO/node_modules:${NODE_PATH:-}" timeout 600 node "$f" 2>&1); code=$?
  fails=$(grep -c '^FAIL' <<<"$out")
  echo "== $f: $(tail -1 <<<"$out")"
  grep '^FAIL' <<<"$out" | cut -c1-400
  if [ $code -ne 0 ] || [ "$fails" -gt 0 ] || ! grep -q '^ALL PASS' <<<"$out"; then bad=1; [ $code -ne 0 ] && tail -15 <<<"$out"; fi
done
pkill -f "node $REPO/server.js" 2>/dev/null
exit $bad
