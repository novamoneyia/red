#!/bin/bash
# Rebuild the NovaMoney evmosd from scratch, exactly as in production (run as root on the VPS
# from the repo root): evmos v20.0.0 + Go 1.26.11 + IAVL v1.1.2 with the cosmos/iavl#1007
# backport + the dependency set pinned in this directory's go.mod/go.sum.
#
#   bash deploy/node/evmosd-build/build.sh [workdir]     (default /root/build-evmosd)
#
# Never `make install` (it would overwrite the binary the validators run). The result is
# <workdir>/evmos/build/evmosd; install it under a new name and switch nodes one by one.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../../.." && pwd)
W=${1:-/root/build-evmosd}
GO=/usr/local/go1.26.11/bin/go
IAVL=/root/cosmos/iavl-v1.1.2-p1007
[ -x "$GO" ] || { echo "Go 1.26.11 missing at $GO"; exit 1; }
free_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$free_mb" -ge 3500 ] || { echo "only ${free_mb} MB RAM available: the build needs ~3 GB (see M1)"; exit 1; }

mkdir -p "$W"
if [ ! -d "$IAVL" ]; then   # IAVL v1.1.2 + backport of cosmos/iavl#1007 (I7)
    GOFLAGS=-mod=mod "$GO" mod download github.com/cosmos/iavl@v1.1.2
    cp -r "$("$GO" env GOMODCACHE)/github.com/cosmos/iavl@v1.1.2" "$IAVL" && chmod -R u+w "$IAVL"
    python3 "$REPO/deploy/forensics/patch_iavl_1007.py" "$IAVL/nodedb.go"
fi
rm -rf "$W/evmos"
git clone -q https://github.com/evmos/evmos.git "$W/evmos"
cd "$W/evmos" && git -c advice.detachedHead=false checkout -q eca13ef2521a9ef13c32e80b1b147230bdb155b5   # v20.0.0
cp "$HERE/go.mod" "$HERE/go.sum" .
systemd-run --wait --pipe --quiet -p MemoryMax=3G -p Nice=19 -p WorkingDirectory="$W/evmos" \
    -E HOME=/root -E GOTOOLCHAIN=local -E GOFLAGS="-mod=mod -p=2" -E PATH="$(dirname "$GO"):/usr/bin:/bin" \
    /usr/bin/make build
"$GO" version -m build/evmosd | grep -E "cometbft/cometbft|ibc-go/v8|=>.*iavl"
sha256sum build/evmosd
