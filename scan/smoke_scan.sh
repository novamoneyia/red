#!/bin/bash
# Smoke test for NovaMoney Scan. Usage: bash scan/smoke_scan.sh  (SCAN_URL to override)
set -uo pipefail
S=${SCAN_URL:-https://scan.testnet.novamoney.io}
RPC=https://rpc.testnet.novamoney.io
LCD=https://api.testnet.novamoney.io
fail=0
check() {
    local got
    got=$(curl -s -o /dev/null -w '%{http_code}' "$1")
    if [ "$got" = "$2" ]; then echo "  ok   $2 $1"; else echo "  FAIL $got (want $2) $1"; fail=1; fi
}
check "$S/" 200
check "$S/assets/scan.css" 200
check "$S/assets/favicon.svg" 200
check "$S/js/app.js" 200
for p in home block tx address blocks txs validators contracts network notfound tokens token stats cosmostx; do check "$S/js/pages/$p.js" 200; done
check "$S/tx/0x$(printf '0%.0s' $(seq 1 64))" 200          # legacy path -> SPA shell
check "$S/.env" 404
check "$S/js/app.js.bak" 404
check "$S/test_scan.mjs" 404
check "$S/verify?compilers=1" 200
if curl -s "$S/verify?list=1" | grep -q '0xe9f8a28d798184fc6bd51041bc3fec77c617c4b6'; then echo "  ok   verified list contains 0xe9f8…"; else echo "  FAIL verified list"; fail=1; fi
if curl -sI "$S/" | grep -qi '^content-security-policy'; then echo "  ok   CSP header"; else echo "  FAIL CSP header"; fail=1; fi
if curl -sI "$S/" | grep -qi '^strict-transport-security'; then echo "  ok   HSTS header"; else echo "  FAIL HSTS header"; fail=1; fi
H=$(curl -s -X POST "$RPC" -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}' | grep -o '"result":"0x[0-9a-f]*"' | cut -d'"' -f4)
if [ -n "$H" ]; then echo "  ok   RPC height $((H))"; else echo "  FAIL RPC"; fail=1; fi
if curl -s "$LCD/cosmos/staking/v1beta1/validators" | grep -q operator_address; then echo "  ok   LCD validators"; else echo "  FAIL LCD"; fail=1; fi
check "$S/assets/vendor/chart.umd.js" 200
ST=$(curl -s "$S/api/status")
if printf '%s' "$ST" | python3 -c 'import sys, json; d = json.load(sys.stdin); sys.exit(0 if d["txs"] >= 2294 and d["chain_height"] - d["indexed_height"] <= 100 else 1)' 2>/dev/null; then
    echo "  ok   indexer status $ST"; else echo "  FAIL indexer status $ST"; fail=1; fi
if curl -s "$S/api/address/0x7b7592b3e2a2c3f18a3aea752417b62b4bda1623/txs" | grep -q '"hash"'; then
    echo "  ok   faucet address history"; else echo "  FAIL faucet address history"; fail=1; fi
check "$S/api/address/0xZZ/txs" 400
check "$S/api/nope" 404
[ $fail -eq 0 ] && echo "SMOKE OK" || echo "SMOKE FAILED"
exit $fail
