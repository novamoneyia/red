#!/bin/bash
# Audit 2026-11 leads #13 (JSON-RPC batches) and #12 (open LCD). Run as root on the VPS from the
# repo root:  bash deploy/security/apply-rpc-api-2026-11.sh
# Rollback: cp $BK/novamoney /etc/nginx/sites-enabled/novamoney && nginx -t && systemctl reload nginx
set -euo pipefail
BK=/root/deploy-rpcapi-$(date +%Y%m%d-%H%M%S); mkdir -p "$BK"
cp /etc/nginx/sites-enabled/novamoney "$BK/"

install -m 755 deploy/security/rpc-guard.py /usr/local/bin/novamoney-rpc-guard
install -m 644 deploy/security/rpc-guard.service /etc/systemd/system/novamoney-rpc-guard.service
systemctl daemon-reload && systemctl enable --now novamoney-rpc-guard
sleep 1
# The guard must answer before nginx points at it.
curl -sf -X POST -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' http://127.0.0.1:8547 | grep -q 0x739

install -m 644 deploy/security/nginx-novamoney-site.conf /etc/nginx/sites-enabled/novamoney
nginx -t || { cp "$BK/novamoney" /etc/nginx/sites-enabled/novamoney; echo "nginx -t failed, restored"; exit 1; }
systemctl reload nginx
echo "applied; backup in $BK"
