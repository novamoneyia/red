#!/bin/bash
# NovaMoney public smoke test: status codes, security headers, CORS, access controls, CSP per host.
# Run before and after any infra change and diff the outputs: bash deploy/security/smoke.sh > before.txt
# Output is stable (no heights/timestamps) so before/after runs can be diffed.
O='Origin: https://scan.testnet.novamoney.io'
J='Content-Type: application/json'
B='{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
code() { curl -s -m15 -o /dev/null -w '%{http_code}' "$@"; }
hdrs() { curl -s -m15 -I "$1" | tr -d '\r' | grep -ioE '^(strict-transport-security|content-security-policy|x-frame-options|x-content-type-options|referrer-policy|permissions-policy):' | tr 'A-Z' 'a-z' | sort | tr '\n' ' '; }
t() { printf '%-55s %s\n' "$1" "$2"; }

for u in https://testnet.novamoney.io/ https://testnet.novamoney.io/whitepaper.html https://testnet.novamoney.io/seguridad.html \
         https://explorer.testnet.novamoney.io/ https://scan.testnet.novamoney.io/ https://ide.testnet.novamoney.io/ \
         https://faucet.testnet.novamoney.io/; do
  t "GET $u" "$(code "$u")"
  t "  headers" "$(hdrs "$u")"
done
t "http->https testnet" "$(code http://testnet.novamoney.io/)"
t "admin.html no auth (401)" "$(code https://explorer.testnet.novamoney.io/admin.html)"
t "grafana no auth (401)" "$(code https://grafana.testnet.novamoney.io/)"
t "admin.html on scan (404)" "$(code https://scan.testnet.novamoney.io/admin.html)"
t "explorer /api/status" "$(code https://explorer.testnet.novamoney.io/api/status)"
t "explorer /api POST (403)" "$(code -X POST https://explorer.testnet.novamoney.io/api/status)"
t "scan /api/status" "$(code https://scan.testnet.novamoney.io/api/status)"
t "scan /api/addresses" "$(code https://scan.testnet.novamoney.io/api/addresses)"
t "scan /api/txs?min_value=20000" "$(code 'https://scan.testnet.novamoney.io/api/txs?min_value=20000')"
t "dotfile/backup blocked (404)" "$(code https://explorer.testnet.novamoney.io/verified-contracts.json)"
t "rpc POST eth_chainId" "$(curl -s -m15 -X POST -H "$J" -H "$O" --data "$B" https://rpc.testnet.novamoney.io/)"
t "rpc POST ACAO" "$(curl -s -m15 -i -X POST -H "$J" -H "$O" --data "$B" https://rpc.testnet.novamoney.io/ | tr -d '\r' | grep -i '^access-control-allow-origin')"
t "rpc OPTIONS preflight" "$(code -X OPTIONS -H "$O" -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type' https://rpc.testnet.novamoney.io/)"
t "rpc old block #300000" "$(curl -s -m15 -X POST -H "$J" --data '{"jsonrpc":"2.0","method":"eth_getBlockByNumber","params":["0x493e0",false],"id":1}' https://rpc.testnet.novamoney.io/ | grep -oE '"number":"0x[0-9a-f]+"')"
t "rpc batch 11 refused" "$(curl -s -m15 -X POST -H "$J" --data "[$(printf "$B,%.0s" {1..10})$B]" https://rpc.testnet.novamoney.io/ | grep -oE 'batch too large')"
t "lcd node_info" "$(code https://api.testnet.novamoney.io/cosmos/base/tendermint/v1beta1/node_info)"
t "lcd validators limit=100" "$(code 'https://api.testnet.novamoney.io/cosmos/staking/v1beta1/validators?pagination.limit=100')"
t "lcd limit=200 refused (400)" "$(code 'https://api.testnet.novamoney.io/cosmos/staking/v1beta1/validators?pagination.limit=200')"
t "lcd POST refused (403)" "$(code -X POST https://api.testnet.novamoney.io/cosmos/tx/v1beta1/txs)"
t "lcd ACAO" "$(curl -s -m15 -i -H "$O" https://api.testnet.novamoney.io/cosmos/base/tendermint/v1beta1/node_info | tr -d '\r' | grep -i '^access-control-allow-origin')"
t "verify GET" "$(code 'https://explorer.testnet.novamoney.io/verify?address=0x0000000000000000000000000000000000000000')"
t "TLS 1.1 refused" "$(curl -s -m15 -o /dev/null --tls-max 1.1 -w '%{http_code}' https://testnet.novamoney.io/ 2>/dev/null || echo refused)"
t "server_tokens hidden" "$(curl -s -m15 -I https://testnet.novamoney.io/ | tr -d '\r' | grep -i '^server:')"
# CN-002b: the IDE host serves only IDE files; its looser CSP must never cover explorer pages.
I=https://ide.testnet.novamoney.io; E=https://explorer.testnet.novamoney.io
loc() { curl -s -m15 -o /dev/null -w '%{http_code} %{redirect_url}' "$1"; }
csp() { curl -s -m15 -I "$1" | tr -d '\r' | grep -i '^content-security-policy' | grep -oE "script-src[^;]*"; }
t "ide / (200)" "$(loc $I/)"
t "ide /js/ide.js + /vendor/soljson (200 200)" "$(code $I/js/ide.js) $(code $I/vendor/soljson-v0.8.39.js)"
t "ide /dashboard.html -> explorer (301)" "$(loc $I/dashboard.html)"
t "ide /vendor/.git (404)" "$(code $I/vendor/.git)"
t "explorer /ide.html -> ide (301)" "$(loc $E/ide.html)"
t "ide CSP" "$(csp $I/)"
t "explorer CSP" "$(csp $E/)"
t "landing CSP" "$(csp https://testnet.novamoney.io/)"
# Grafana loads its plugins (incl. the Prometheus datasource) with eval: without it -> "No data".
t "grafana CSP" "$(csp https://grafana.testnet.novamoney.io/)"
