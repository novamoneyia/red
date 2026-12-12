#!/usr/bin/env bash
# sync-to-vps.sh — Deploy the web layer from the repo (the source of truth) to
# the VPS, replacing manual per-file scp and the "pull-from-VPS-first" drift.
#
# Portable: uses only ssh + tar (works from Windows Git Bash — no rsync needed).
#
# SAFE BY DESIGN:
#   * DEFAULT IS DRY-RUN — lists the manifest, transfers nothing.
#   * --apply backs up each target dir on the VPS (/root/www-backups) first.
#   * tar extract only ADDS/overwrites — it never DELETES files that exist only
#     on the VPS, so vendor/ (self-hosted IDE libs) and verified-contracts.json
#     (live data) survive even though they are excluded from the transfer.
#
# Usage:
#   ./deploy/sync-to-vps.sh            # dry-run: list files that would deploy
#   ./deploy/sync-to-vps.sh --apply    # backup on VPS + deploy landing/ + explorer/
#
# Required env: VPS=root@host   Optional: WWW=/path/to/www
#
set -euo pipefail

VPS="${VPS:?set VPS=root@<host> before running}"
WWW="${WWW:-/home/novamoney/node/www}"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

APPLY=0
for a in "$@"; do
  case "$a" in
    --apply) APPLY=1 ;;
    -h|--help) grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown arg: $a (see --help)" >&2; exit 1 ;;
  esac
done

# Never transfer these (live data / server-only / junk). Because tar extract
# does not delete, excluding them here simply leaves the VPS copy untouched.
EXCLUDES=(
  --exclude=verified-contracts.json   # live data written by the verify-contract service
  --exclude=vendor                    # self-hosted IDE libs (gitignored; live only on VPS)
  --exclude=__pycache__
  --exclude=tests                     # test suite not needed on the server
  --exclude=*.bak.*                   # server-side backups
  --exclude=.DS_Store
)

deploy_dir() {
  local name="$1"                     # landing | explorer
  local src="$REPO_ROOT/$name"
  local dst="$WWW/$name"
  echo "== ${name}/  ->  ${VPS}:${dst}/ =="
  if [ "$APPLY" -eq 0 ]; then
    echo "  (dry-run) files that WOULD be deployed:"
    tar czf - "${EXCLUDES[@]}" -C "$src" . | tar tzf - | sed 's/^/    /'
  else
    ssh "$VPS" "mkdir -p /root/www-backups && tar czf /root/www-backups/${name}.\$(date +%Y%m%d-%H%M%S).tar.gz -C '$dst' . 2>/dev/null || true"
    tar czf - "${EXCLUDES[@]}" -C "$src" . | ssh "$VPS" "tar xzf - --no-same-owner -C '$dst'"  # else files keep the Windows uid
    echo "  deployed (pre-deploy backup in ${VPS}:/root/www-backups/)"
  fi
}

if [ "$APPLY" -eq 0 ]; then
  echo "===== DRY-RUN — nothing is transferred. Pass --apply to deploy. ====="
fi
deploy_dir landing
deploy_dir explorer
echo
if [ "$APPLY" -eq 0 ]; then
  echo "Review the manifest above, then re-run with --apply."
else
  echo "Deploy complete."
fi
