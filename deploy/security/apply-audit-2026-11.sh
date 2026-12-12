#!/bin/bash
# Applies the 2026-11 security-audit fixes on the VPS. Run as root on the VPS
# after staging the files (see "Staging" below). Every replaced file is backed
# up first under $STG/backup; each step verifies itself and stops on failure.
#
# Staging (from the repo root, on the workstation): files are copied to
# /root/deploy-sec-20261104/{bin,www-explorer,www-landing,...} — already done
# on 2026-11-04 by the audit session.
set -euo pipefail
umask 022

STG=/root/deploy-sec-20261104
BK=$STG/backup
WWW=/home/novamoney/node/www
mkdir -p "$BK/webroot"
step() { echo; echo "=== $*"; }
trap 'echo "!!! FAILED at: $BASH_COMMAND — backups in $BK"' ERR

step "1/6 nginx (deny dotfiles/backups/scripts, exact /verify, Grafana auth_basic, faucet rate limit, CSP without jsdelivr)"
cp -a /etc/nginx/sites-enabled/novamoney "$BK/nginx-novamoney.orig"
cp -a /etc/nginx/snippets/security-headers.conf "$BK/security-headers.conf.orig"
cp -a /etc/nginx/sites-available/faucet "$BK/nginx-faucet.orig"
install -m 644 "$STG/nginx-novamoney" /etc/nginx/sites-enabled/novamoney
install -m 644 "$STG/security-headers.conf" /etc/nginx/snippets/security-headers.conf
install -m 644 "$STG/nginx-faucet" /etc/nginx/sites-available/faucet
if ! nginx -t; then
    echo "nginx -t failed: restoring previous config"
    cp -a "$BK/nginx-novamoney.orig" /etc/nginx/sites-enabled/novamoney
    cp -a "$BK/security-headers.conf.orig" /etc/nginx/snippets/security-headers.conf
    cp -a "$BK/nginx-faucet.orig" /etc/nginx/sites-available/faucet
    nginx -t && systemctl reload nginx
    exit 1
fi
systemctl reload nginx

step "2/6 verify-contract service: script + data out of the web root, systemd sandbox"
cp -a /etc/systemd/system/verify-contract.service "$BK/verify-contract.service.orig"
install -d -o novamoney -g novamoney -m 750 /var/lib/novamoney-verify
[ -f /var/lib/novamoney-verify/verified-contracts.json ] || \
    install -o novamoney -g novamoney -m 640 "$WWW/explorer/verified-contracts.json" /var/lib/novamoney-verify/verified-contracts.json
install -m 755 "$STG/bin/novamoney-verify-contract" /usr/local/bin/novamoney-verify-contract
install -m 644 "$STG/verify-contract.service" /etc/systemd/system/verify-contract.service
systemctl daemon-reload
systemctl restart verify-contract
sleep 2
systemctl is-active --quiet verify-contract
python3 - <<'EOF'
import json, urllib.request
d = json.load(open("/var/lib/novamoney-verify/verified-contracts.json"))
a = next(iter(d))
r = json.load(urllib.request.urlopen(f"http://127.0.0.1:3002/verify?address={a}"))
assert r["address"] == a, r
print("verify-contract OK:", len(d), "entries served from /var/lib/novamoney-verify")
EOF

step "3/6 web files (explorer, IDE, admin, whitepaper, self-hosted Chart.js)"
for f in index.html ide.html admin.html fetch-vendor.sh; do cp -a "$WWW/explorer/$f" "$BK/webroot/explorer-$f"; done
cp -a "$WWW/landing/whitepaper.html" "$BK/webroot/landing-whitepaper.html"
install -m 644 "$STG"/www-explorer/{index.html,ide.html,admin.html} "$WWW/explorer/"
install -m 755 "$STG/www-explorer/fetch-vendor.sh" "$WWW/explorer/"
install -m 644 "$STG/www-landing/whitepaper.html" "$WWW/landing/"
install -d -m 755 "$WWW/landing/assets/vendor"
install -m 644 "$STG/www-landing/assets/vendor/chart.umd.js" "$WWW/landing/assets/vendor/"
# Backups, old server script and old JSON out of the public web roots.
find "$WWW/explorer" "$WWW/landing" -maxdepth 1 -type f \
    \( -name '*.bak*' -o -name 'verify-contract.py' -o -name 'verified-contracts.json' \) \
    -exec mv -t "$BK/webroot/" {} +
# Files extracted from Windows tarballs kept uid 197609 (no such user): make root own them.
chown -R root:root "$WWW/explorer" "$WWW/landing"

step "4/6 faucet (idempotent sends, nonce lock, Telegram single-use + log redaction)"
cp -a /usr/local/bin/novamoney-faucet "$BK/novamoney-faucet.orig"
install -m 755 "$STG/bin/novamoney-faucet" /usr/local/bin/novamoney-faucet
systemctl restart novamoney-faucet
sleep 2
if ! systemctl is-active --quiet novamoney-faucet || ! curl -fsS -m 5 http://127.0.0.1:3003/api/stats >/dev/null; then
    echo "faucet failed to start: restoring previous version"
    install -m 755 "$BK/novamoney-faucet.orig" /usr/local/bin/novamoney-faucet
    systemctl restart novamoney-faucet
    exit 1
fi
echo "faucet OK"

step "5/6 monitoring scripts (backup umask/pipefail/partial alerts, RPC arithmetic guards, alert token off argv)"
# (recover-val*/fork-check were installed here on 2026-11-04 and retired the same day — see deploy/monitoring/README.md)
for f in novamoney-backup novamoney-alert; do
    cp -a "/usr/local/bin/$f" "$BK/$f.orig"
    bash -n "$STG/bin/$f"
    install -m 755 "$STG/bin/$f" "/usr/local/bin/$f"
done
chmod 700 /var/backups/novamoney

step "6/6 external checks"
E=https://explorer.testnet.novamoney.io
check() { local got; got=$(curl -s -o /dev/null -w '%{http_code}' "$1"); [ "$got" = "$2" ] && echo "  ok  $2 $1" || { echo "  BAD $got (want $2) $1"; return 1; }; }
check "$E/admin.html" 401
check "$E/verify-contract.py" 404
check "$E/verified-contracts.json" 404
check "$E/.env" 404
check "https://grafana.testnet.novamoney.io/" 401
check "https://testnet.novamoney.io/assets/vendor/chart.umd.js" 200
curl -sI https://testnet.novamoney.io/ | grep -i content-security-policy | grep -q jsdelivr && { echo "  BAD CSP still allows jsdelivr"; exit 1; } || echo "  ok  CSP without jsdelivr"
/usr/local/bin/novamoney-alert "Security audit fixes applied (2026-11). Test alert: token no longer in curl argv."
echo; echo "ALL STEPS DONE. Backups: $BK"
