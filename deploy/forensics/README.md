# Forensics: AppHash incident 2026-11-20 (root cause: cosmos/iavl#1007)

- `iavlcheck/main.go` — read-only checker for a Cosmos SDK `application.db` (IAVL v1). Opens goleveldb
  with `ReadOnly`, walks every module tree through the tree nodes (not the fast index) and reports
  missing nodes, fast-index vs tree mismatches and the `evm` params readability per version.
  Build it inside the evmos source tree so it links evmosd's exact iavl/cosmos-db versions:
  `cp -r iavlcheck <evmos>/cmd/ && go build -o iavlcheck ./cmd/iavlcheck`.
  Usage: `iavlcheck <dir-with-application.db> [store...]`, `... evm-detail`, `... evm-keys <version>`.
  Never point it at a running node's DB (it cannot open it anyway: goleveldb lock) — use a copy.
- `patch_iavl_1007.py` — backports cosmos/iavl#1007 (v1.3.2) into iavl v1.1.2 `nodedb.go: GetNode`:
  when node `(v,1)` is missing, read the root reformatted by pruning at `(v,0)`.
  `python3 patch_iavl_1007.py <copy-of-iavl@v1.1.2>/nodedb.go`, then
  `go mod edit -replace github.com/cosmos/iavl=<that copy>` in the evmos tree.
