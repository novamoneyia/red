#!/bin/bash
# Deploys NovaMoney Scan to scan.testnet.novamoney.io. Run as root on the VPS after
# staging into $STG: scan.tar.gz (scan/ without tests), nginx-novamoney (repo conf),
# novamoney-verify-contract (explorer/verify-contract.py) and smoke_scan.sh.
# Every replaced file is backed up; nginx and the verify service roll back on failure.
set -euo pipefail
umask 022

STG=/root/deploy-scan-20261107
BK=$STG/backup
DOMAIN=scan.testnet.novamoney.io
CERT=testnet.novamoney.io
WWW=/home/novamoney/node/www/scan
mkdir -p "$BK"

echo "=== 1/5 TLS: add $DOMAIN to certificate $CERT"
if ! certbot certificates --cert-name "$CERT" 2>/dev/null | grep -q "$DOMAIN"; then
    DOMS=$(certbot certificates --cert-name "$CERT" 2>/dev/null | sed -n 's/^ *Domains: //p')
    ARGS=()
    for d in $DOMS $DOMAIN; do ARGS+=(-d "$d"); done
    certbot certonly --nginx --non-interactive --cert-name "$CERT" --expand "${ARGS[@]}"
fi
certbot certificates --cert-name "$CERT" | grep -q "$DOMAIN"

echo "=== 2/5 static files -> $WWW"
[ -d "$WWW" ] && cp -a "$WWW" "$BK/scan.prev"
rm -rf "$WWW.new"
mkdir -p "$WWW.new"
tar -xzf "$STG/scan.tar.gz" -C "$WWW.new" --no-same-owner
chown -R root:root "$WWW.new"
find "$WWW.new" -type d -exec chmod 755 {} +
find "$WWW.new" -type f -exec chmod 644 {} +
rm -rf "$WWW"
mv "$WWW.new" "$WWW"

echo "=== 3/5 verify service (GET /verify?list=1)"
cp -a /usr/local/bin/novamoney-verify-contract "$BK/"
python3 -m py_compile "$STG/novamoney-verify-contract"
install -m 755 "$STG/novamoney-verify-contract" /usr/local/bin/novamoney-verify-contract
systemctl restart verify-contract
sleep 2
if ! curl -fsS -m 5 "http://127.0.0.1:3002/verify?list=1" >/dev/null; then
    echo "verify service unhealthy: rolling back"
    install -m 755 "$BK/novamoney-verify-contract" /usr/local/bin/novamoney-verify-contract
    systemctl restart verify-contract
    exit 1
fi

echo "=== 4/5 nginx vhost"
cp -a /etc/nginx/sites-enabled/novamoney "$BK/nginx-novamoney.orig"
install -m 644 "$STG/nginx-novamoney" /etc/nginx/sites-enabled/novamoney
if ! nginx -t; then
    echo "nginx -t failed: restoring previous config"
    cp -a "$BK/nginx-novamoney.orig" /etc/nginx/sites-enabled/novamoney
    nginx -t && systemctl reload nginx
    exit 1
fi
systemctl reload nginx

echo "=== 5/5 smoke test"
bash "$STG/smoke_scan.sh"
echo "DONE. Backups: $BK"
