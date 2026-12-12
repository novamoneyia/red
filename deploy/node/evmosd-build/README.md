# evmosd build recipe (C5 / I7)

`go.mod` and `go.sum` here are the exact dependency set of `/root/go/bin/evmosd-c5`, built on
2026-11-28. `build.sh` rebuilds it from a clean clone. The recipe is:

- evmos **v20.0.0** (`eca13ef`). This is the final evmos release, with no upstream maintenance.
- **Go 1.26.11**.
- **IAVL v1.1.2 + the backport of cosmos/iavl#1007**, the root cause of the 2026-11-20 halt
  (`replace github.com/cosmos/iavl => /root/cosmos/iavl-v1.1.2-p1007`, made by
  `deploy/forensics/patch_iavl_1007.py`). **Every future build must keep this replace.**
- **CometBFT 0.38.26** (was 0.38.12) and **ibc-go 8.8.0** (was 8.5.1).
- Patched `x/crypto`, `x/net`, `x/text`, gRPC 1.83.1, protobuf 1.36 and other libraries:
  13 direct and 86 indirect modules changed.
- The evmos cosmos-sdk fork (`v0.50.9-evmos`) and go-ethereum fork are unchanged; they cannot move.

## Running binaries (sha256)

| Binary | Runs on | sha256 |
|---|---|---|
| `/root/go/bin/evmosd` (Go 1.26.11 + iavl#1007, old deps) | val1, val2 | `e8f8851d73808fc4284954a7e78376044b4aaff9b9621a5cc38c0aab902f55c1` |
| `/root/go/bin/evmosd-c5` (this recipe) | rpc-node since 2026-11-28 | `673e5c8e434adacd5587353053c61876b04cbe9b02ee7ca6cb40d1187985a2fe` |

Go embeds build paths, so a rebuild in another directory gives a different sha256. Check
`go version -m build/evmosd` instead: it must show CometBFT 0.38.26, ibc-go 8.8.0 and the iavl replace.

## Changelog review (2026-11-28)

- **CometBFT 0.38.13 → 0.38.26:** no `STATE-BREAKING` section. 0.38.22 is `API-BREAKING` only:
  - a p2p PeerSet rename (internal);
  - Sr25519 removed (the chain uses ed25519);
  - `broadcast_tx_*` errors while block/state syncing. The faucet sends through the EVM JSON-RPC,
    so it is unaffected.
- **ibc-go 8.5.1 → 8.8.0:** 8.6.1 and 8.7.0 are security releases (GO-2025-3494, GO-2025-3517).
  The chain only has the built-in localhost client and connection and **0 channels**, so these
  IBC code paths carry no traffic.
- **govulncheck -mode=binary:** 68 known vulnerabilities before, 8 after. The rest need CometBFT
  1.x, the cosmos-sdk fork, or library versions this set cannot take.

## Verification before the validators switch

1. A test node with this binary executed 239 blocks (1,525 benchmark txs) with the same AppHash as val2.
2. rpc-node runs it on its existing database. Every block it follows is checked against the
   header AppHash, so a divergence stops it with `wrong Block.Header.AppHash`, which
   `novamoney-halt-check` alerts on.
3. The rpc-node test only exercises the transaction types the chain actually sees. Before
   switching val2 and val1, send at least one of each common Cosmos message through it: bank send,
   delegate, withdraw-rewards, gov vote. Then confirm rpc-node is still in step.
