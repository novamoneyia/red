#!/bin/bash
# Install the NovaMoney ops scripts and their cron schedule from this repo (run as root on the VPS
# from the repo root). Strips CR line endings (files edited on Windows) and keeps a copy of
# whatever it replaces in /root/ops-backup-<date>/.
set -euo pipefail
B=/root/ops-backup-$(date +%Y%m%d-%H%M%S); mkdir -p "$B"
for f in alert backup claim-rewards disk-maintenance faucet-balance-check halt-check health-check indexer-check; do
    src=deploy/monitoring/novamoney-$f; dst=/usr/local/bin/novamoney-$f
    [ -e "$dst" ] && cp -p "$dst" "$B/"
    tr -d '\r' < "$src" > "$dst.new" && chmod 755 "$dst.new" && mv "$dst.new" "$dst"
done
[ -e /etc/cron.d/novamoney-ops ] && cp -p /etc/cron.d/novamoney-ops "$B/"
tr -d '\r' < deploy/monitoring/novamoney-ops.cron > /etc/cron.d/novamoney-ops && chmod 644 /etc/cron.d/novamoney-ops
echo "installed; previous copies in $B"
