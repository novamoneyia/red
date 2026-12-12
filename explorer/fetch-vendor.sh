#!/bin/bash
# Fetch + verify the self-hosted IDE vendor libraries (CN-002 hardening).
#
# ide.html loads solc / js-sha3 / monaco from explorer/vendor/ (same-origin)
# instead of third-party CDNs, so a CDN compromise can't inject code into the
# compile+deploy path. This script reproduces explorer/vendor/ on a fresh deploy.
# Run from the explorer/ directory of the web root. Every download is checked
# against a SHA-256 pinned here (cross-checked 2026-11-04 against soliditylang's
# list.json, the npm registry dist.integrity and the copies deployed on the VPS);
# any mismatch aborts before anything is installed.
set -euo pipefail

VENDOR="$(cd "$(dirname "$0")" && pwd)/vendor"
SOLC_FILE="soljson-v0.8.39+commit.ce47f2c8.js"
SOLC_SHA256=f0458011dbcd48eb1e8e3311ed92d2c34906e5e55bf516c626b1efaf5d44fa58  # list.json 2026-11-22
SHA3_SHA256=4a432724268b529eeb505989358bb618b614c30031916742b5544fe82a3a6db1
MONACO_TGZ_SHA256=7e4c07b29ab9dc05f77e7a8f7d279ca04fca40e7d1a7c235892f60898ac9ef90

# Private scratch dir (not predictable /tmp paths another local user could pre-create).
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

fetch() {  # url dest sha256
    curl -fsSL -o "$2" "$1"
    echo "$3  $2" | sha256sum -c --quiet - || { echo "HASH MISMATCH for $1 — aborting"; exit 1; }
}

echo "[1/3] solc $SOLC_FILE"
fetch "https://binaries.soliditylang.org/bin/$SOLC_FILE" "$WORK/soljson.js" "$SOLC_SHA256"

echo "[2/3] js-sha3 0.9.3"
fetch "https://cdnjs.cloudflare.com/ajax/libs/js-sha3/0.9.3/sha3.min.js" "$WORK/sha3.min.js" "$SHA3_SHA256"

echo "[3/3] monaco-editor 0.44.0 (npm tarball -> min/vs)"
fetch "https://registry.npmjs.org/monaco-editor/-/monaco-editor-0.44.0.tgz" "$WORK/monaco.tgz" "$MONACO_TGZ_SHA256"
tar -xzf "$WORK/monaco.tgz" -C "$WORK" --no-same-owner package/min/vs

# All verified: install.
mkdir -p "$VENDOR/monaco"
install -m 644 "$WORK/soljson.js" "$VENDOR/soljson-v0.8.39.js"
install -m 644 "$WORK/sha3.min.js" "$VENDOR/sha3.min.js"
rm -rf "$VENDOR/monaco/vs"; cp -r "$WORK/package/min/vs" "$VENDOR/monaco/"

echo "Done. vendor/ ready ($(du -sh "$VENDOR" | cut -f1))."
