#!/bin/bash
# Installs the solc compilers used by verify-contract.py for real bytecode
# verification. Static Linux binaries from soliditylang, each checked against a
# SHA-256 pinned here (taken from binaries.soliditylang.org/linux-amd64/list.json
# on 2026-11-04). Idempotent; run as root on the VPS.
set -euo pipefail
umask 022

DEST=/opt/solc
BASE=https://binaries.soliditylang.org/linux-amd64
# version  path  sha256
BUILDS="
0.8.19 solc-linux-amd64-v0.8.19+commit.7dd6d404 7a5c1d3dc9a8eba62bb2ec37192c9178ae5fe8a54a56e5573fd3c9c17cd9eb48
0.8.20 solc-linux-amd64-v0.8.20+commit.a1b79de6 0479d44fdf9c501c25337fdc540419f1593b884a87b47f023da4f1c700fda782
0.8.24 solc-linux-amd64-v0.8.24+commit.e11b9ed9 fb03a29a517452b9f12bcf459ef37d0a543765bb3bbc911e70a87d6a37c30d5f
0.8.26 solc-linux-amd64-v0.8.26+commit.8a97fa7a d5f23436f443edb85d8e76906d12f0a86ce0490e7663a9e608efeb7a93f149ef
0.8.28 solc-linux-amd64-v0.8.28+commit.7893614a 9a0fb7e0db2c0641dbae1c5cc645dc686820c83af516226abb1c0a2f76636f25
0.8.39 solc-linux-amd64-v0.8.39+commit.ce47f2c8 b8b0642d46838575d3177628b685564b52f51f2aee546cb4dce781951d23c666
"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
install -d -m 755 "$DEST"

echo "$BUILDS" | while read -r ver path sha; do
    [ -n "$ver" ] || continue
    if [ -x "$DEST/solc-$ver" ] && echo "$sha  $DEST/solc-$ver" | sha256sum -c --quiet - 2>/dev/null; then
        echo "solc $ver already installed"; continue
    fi
    curl -fsSL -o "$WORK/solc" "$BASE/$path"
    echo "$sha  $WORK/solc" | sha256sum -c --quiet - || { echo "HASH MISMATCH for solc $ver — aborting"; exit 1; }
    install -m 755 "$WORK/solc" "$DEST/solc-$ver"
    echo "solc $ver installed: $("$DEST/solc-$ver" --version | tail -1)"
done
