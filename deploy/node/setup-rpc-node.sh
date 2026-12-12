#!/bin/bash
# I3 (incident 2026-11-20): full NON-validator node that serves the public LCD, the Scan
# indexer, the faucet and contract verification, so the validators only do consensus.
# It is also a third executor of every block: if val1 and val2 disagree on an AppHash,
# the one matching this node is the healthy one.
#
# State-syncs from val2's latest snapshot. Has its own random priv_validator_key and is
# never registered as a validator. Run once as root on the VPS.
set -euo pipefail
B=/root/go/bin/evmosd
H=/root/.novamoney-cosmos-rpc
SRC=/root/.novamoney-cosmos-val2
[ -e "$H" ] && { echo "$H already exists, aborting"; exit 1; }

$B init novamoney-rpc --chain-id novamoney_7575757-1 --home "$H" >/dev/null 2>&1
cp "$SRC/config/genesis.json" "$SRC/config/app.toml" "$SRC/config/config.toml" "$H/config/"
C=$H/config/config.toml; A=$H/config/app.toml
VAL1=$($B tendermint show-node-id --home /root/.novamoney-cosmos)
VAL2=$($B tendermint show-node-id --home "$SRC")

# Ports: CometBFT RPC 26677, P2P 26676 (localhost only), ABCI 26678.
sed -i \
 -e 's|^moniker = .*|moniker = "novamoney-rpc"|' \
 -e 's|^proxy_app = .*|proxy_app = "tcp://127.0.0.1:26678"|' \
 -e 's|^laddr = "tcp://127.0.0.1:26667"|laddr = "tcp://127.0.0.1:26677"|' \
 -e 's|^laddr = "tcp://0.0.0.0:26666"|laddr = "tcp://127.0.0.1:26676"|' \
 -e 's|^pprof_laddr = .*|pprof_laddr = ""|' \
 -e 's|^prometheus = .*|prometheus = false|' \
 -e "s|^persistent_peers = .*|persistent_peers = \"$VAL1@127.0.0.1:26656,$VAL2@127.0.0.1:26666\"|" \
 "$C"
# Ports: LCD 1319, gRPC 9093, EVM JSON-RPC 8565/8566, EVM metrics 6067.
# Keep ~17 days of blocks (432000 at ~3.4 s) so this node's disk stays bounded;
# full history for the public RPC stays on val2 (rpc-guard UPSTREAM).
sed -i \
 -e 's|tcp://localhost:1318|tcp://localhost:1319|' \
 -e 's|localhost:9092|localhost:9093|' \
 -e 's|127.0.0.1:8555|127.0.0.1:8565|' \
 -e 's|127.0.0.1:8556|127.0.0.1:8566|' \
 -e 's|127.0.0.1:6066|127.0.0.1:6067|' \
 -e 's|^snapshot-interval = .*|snapshot-interval = 0|' \
 -e 's|^min-retain-blocks = .*|min-retain-blocks = 432000|' \
 "$A"

TH=$(ls "$SRC/data/snapshots" | grep -E '^[0-9]+$' | sort -n | tail -1)
TX=$(curl -s "http://127.0.0.1:26667/block?height=$TH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["result"]["block_id"]["hash"])')
python3 - "$C" "$TH" "$TX" <<'EOF'
import re, sys
p, th, tx = sys.argv[1:]
s = open(p).read()
i = s.index('[statesync]'); j = s.index('[blocksync]')
sec = s[i:j]
sec = re.sub(r'(?m)^enable = .*', 'enable = true', sec, count=1)
sec = re.sub(r'(?m)^rpc_servers = .*', 'rpc_servers = "http://127.0.0.1:26667,http://127.0.0.1:26667"', sec)
sec = re.sub(r'(?m)^trust_height = .*', f'trust_height = {th}', sec)
sec = re.sub(r'(?m)^trust_hash = .*', f'trust_hash = "{tx}"', sec)
open(p, 'w').write(s[:i] + sec + s[j:])
EOF

cat > /etc/systemd/system/novamoney-cosmos-rpc.service <<'EOF'
[Unit]
Description=NovaMoney Cosmos+EVM testnet — non-validator RPC/LCD node (I3)
After=network-online.target novamoney-cosmos.service novamoney-cosmos-val2.service
Wants=network-online.target

[Service]
Type=simple
User=root
Environment="PATH=/root/go/bin:/usr/local/go/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
Environment=HOME=/root
ExecStart=/root/go/bin/evmosd start --home /root/.novamoney-cosmos-rpc
Restart=on-failure
RestartSec=5
LimitNOFILE=65536
KillMode=control-group
TimeoutStopSec=30
MemoryMax=2G

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
grep -nE '^(moniker|proxy_app|laddr|persistent_peers|pprof_laddr|prometheus) ' "$C"
sed -n '/\[statesync\]/,/\[blocksync\]/p' "$C" | grep -E '^(enable|rpc_servers|trust_height|trust_hash) '
grep -nE '^(address|ws-address|metrics-address|snapshot-interval|min-retain-blocks|pruning) ' "$A"
