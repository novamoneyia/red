#!/bin/bash
# Deploys NovaMoney Scan phase 2: indexer service + /api/ route + new scan pages.
# Run as root on the VPS after staging into $STG: indexer.py, novamoney-indexer.service,
# novamoney-indexer-check, nginx-novamoney, scan.tar.gz, smoke_scan.sh.
# Backs up what it replaces; nginx rolls back on a failed test.
set -euo pipefail
umask 022

STG=/root/deploy-indexer-20261107
BK=$STG/backup
WWW=/home/novamoney/node/www/scan
mkdir -p "$BK"

echo "=== 1/6 indexer service"
[ -f /usr/local/bin/novamoney-indexer ] && cp -a /usr/local/bin/novamoney-indexer "$BK/"
python3 -m py_compile "$STG/indexer.py"
install -m 755 "$STG/indexer.py" /usr/local/bin/novamoney-indexer
install -m 644 "$STG/novamoney-indexer.service" /etc/systemd/system/novamoney-indexer.service
systemctl daemon-reload
systemctl enable novamoney-indexer >/dev/null 2>&1
systemctl restart novamoney-indexer

echo "=== 2/6 backfill (waits up to 3 min)"
for i in $(seq 1 60); do
    S=$(curl -fsS -m 3 http://127.0.0.1:3005/api/status 2>/dev/null || true)
    if [ -n "$S" ] && python3 -c 'import sys, json; d = json.loads(sys.argv[1]); sys.exit(0 if d["txs"] >= 2294 and d["chain_height"] - d["indexed_height"] <= 100 else 1)' "$S"; then
        echo "  indexed: $S"; break
    fi
    if [ "$i" -eq 60 ]; then echo "backfill not finished: $S"; journalctl -u novamoney-indexer -n 30 --no-pager; exit 1; fi
    sleep 3
done

echo "=== 3/6 nginx /api/ route"
cp -a /etc/nginx/sites-enabled/novamoney "$BK/nginx-novamoney.orig"
install -m 644 "$STG/nginx-novamoney" /etc/nginx/sites-enabled/novamoney
if ! nginx -t; then
    echo "nginx -t failed: restoring previous config"
    cp -a "$BK/nginx-novamoney.orig" /etc/nginx/sites-enabled/novamoney
    nginx -t && systemctl reload nginx
    exit 1
fi
systemctl reload nginx

echo "=== 4/6 scan files"
cp -a "$WWW" "$BK/scan.prev"
rm -rf "$WWW.new"
mkdir -p "$WWW.new"
tar -xzf "$STG/scan.tar.gz" -C "$WWW.new" --no-same-owner
chown -R root:root "$WWW.new"
find "$WWW.new" -type d -exec chmod 755 {} +
find "$WWW.new" -type f -exec chmod 644 {} +
rm -rf "$WWW"
mv "$WWW.new" "$WWW"

echo "=== 5/6 lag monitor (cron */10)"
install -m 755 "$STG/novamoney-indexer-check" /usr/local/bin/novamoney-indexer-check
grep -q novamoney-indexer-check /etc/cron.d/novamoney-ops || \
    printf '%s\n' '# Scan indexer lag check (alerts after 2 bad checks).' '*/10 * * * * root /usr/local/bin/novamoney-indexer-check' >> /etc/cron.d/novamoney-ops
/usr/local/bin/novamoney-indexer-check

echo "=== 6/6 smoke test"
bash "$STG/smoke_scan.sh"
echo "DONE. Backups: $BK"
