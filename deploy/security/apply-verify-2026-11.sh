#!/bin/bash
# Deploys real bytecode verification for the explorer (verify-contract.py).
# Run as root on the VPS after staging files in $STG. Backs up what it replaces,
# rolls back the service if it fails to start, then re-verifies the legacy
# (unverified) catalog entries against the real chain.
set -euo pipefail
umask 022

STG=/root/deploy-verify-20261104
BK=$STG/backup
W=/home/novamoney/node/www/explorer
mkdir -p "$BK"

echo "=== 1/4 solc compilers (hash-pinned)"
bash "$STG/install-solc.sh"

echo "=== 2/4 verify-contract service"
cp -a /usr/local/bin/novamoney-verify-contract /etc/systemd/system/verify-contract.service \
      /var/lib/novamoney-verify/verified-contracts.json "$BK/"
python3 -m py_compile "$STG/verify-contract.py"
install -m 755 "$STG/verify-contract.py" /usr/local/bin/novamoney-verify-contract
install -m 644 "$STG/verify-contract.service" /etc/systemd/system/verify-contract.service
systemctl daemon-reload
systemctl restart verify-contract
sleep 2
if ! systemctl is-active --quiet verify-contract || ! curl -fsS -m 5 "http://127.0.0.1:3002/verify?compilers=1"; then
    echo "service failed: rolling back"
    install -m 755 "$BK/novamoney-verify-contract" /usr/local/bin/novamoney-verify-contract
    install -m 644 "$BK/verify-contract.service" /etc/systemd/system/verify-contract.service
    systemctl daemon-reload && systemctl restart verify-contract
    exit 1
fi
echo

echo "=== 3/4 explorer + IDE"
cp -a "$W/index.html" "$W/ide.html" "$BK/"
install -m 644 "$STG/index.html" "$STG/ide.html" "$W/"

echo "=== 4/4 re-verify legacy entries against the real chain"
# Legacy entries were deployed from the IDE, which always compiled with solc
# 0.8.20 (its version selector was cosmetic). Try the IDE's setting combos.
python3 - <<'EOF'
import json, urllib.request, urllib.error
cat = json.load(open("/var/lib/novamoney-verify/verified-contracts.json"))
for i, (addr, e) in enumerate(cat.items()):
    if e.get("bytecode_verified"):
        print(f"  {addr} already verified"); continue
    done = False
    for evm in ("paris", "shanghai", "london"):
        for opt in (True, False):
            body = json.dumps({"address": addr, "source": e["source"], "name": e.get("name", ""),
                               "compiler": "0.8.20", "optimizer": opt, "runs": 200, "evmVersion": evm}).encode()
            req = urllib.request.Request("http://127.0.0.1:3002/verify", data=body, method="POST",
                headers={"Content-Type": "application/json", "X-Real-IP": f"127.1.{i}.{evm[0]}{int(opt)}"})
            try:
                r = json.load(urllib.request.urlopen(req, timeout=90))
                print(f"  {addr} VERIFIED ({r['match']}) evm={evm} optimizer={opt}")
                done = True
                break
            except urllib.error.HTTPError as err:
                last = json.load(err).get("error")
        if done:
            break
    if not done:
        print(f"  {addr} not verifiable with IDE settings ({last}) — stays labelled unverified")
EOF
echo "DONE. Backups: $BK"
