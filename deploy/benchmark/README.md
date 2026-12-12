# NovaMoney TPS Benchmark

Single-file Python script that measures both the RPC read throughput and the chain's transaction inclusion rate. Used to characterize NovaMoney's capacity and to spot regressions in tx selection / execution paths.

## Quick start

On val1 (or any host that can SSH to it):

```bash
# Read benchmark only (safe, doesn't touch the chain)
python3 deploy/benchmark/tps-test.py read --rpc http://127.0.0.1:8545 --duration 10

# TX benchmark (needs a funded source wallet)
BENCH_SOURCE_KEY=$(awk -F= '/^FAUCET_PRIVATE_KEY=/ {print $2}' /etc/novamoney/faucet.env) \
  python3 deploy/benchmark/tps-test.py tx --rpc http://127.0.0.1:8545 --count 500 --senders 10

# Both
BENCH_SOURCE_KEY=... python3 deploy/benchmark/tps-test.py both --rpc http://127.0.0.1:8545
```

## How it works

### Phase 1 — `read`

Hammers `eth_blockNumber` with N concurrent workers for `duration` seconds. Measures req/s and p50/p95/p99 latency. Purely tests the RPC HTTP layer.

### Phase 2 — `tx`

1. **Generate** N fresh test accounts (`--senders`)
2. **Fund** each sequentially from the source wallet — sequential funding means the source only ever has 1 tx in mempool at once, avoiding any single-sender contention
3. **Pre-sign** `count/senders` self-transfers per sender with descending gas prices (highest gas price for nonce 0, lower for higher nonces). This ensures the txpool's `by_price` index iterates each sender's txs in nonce order
4. **Submit** all txs in parallel through `eth_sendRawTransaction` with `--workers` threads
5. **Poll** new blocks, count which submitted tx hashes appear, calculate TPS metrics

## Output

```
Submitted:          1500 / 1500  (100.0%)        ← how many the RPC accepted
Included:           1500 / 1500  (100.0%)        ← how many made it on-chain
Submission rate:   615.5 tx/s                    ← RPC throughput
Blocks involved:  3  (#933735 → #933737)
Peak per block:    880 txs  (220.0 TPS / 61.6% of theoretical max)
Avg TPS sustained: 125.0 TPS  (across 12s inclusion window)
```

## Why two phases

Read and submit measure different bottlenecks. The HTTP layer can sustain ~800 reads/sec but tx inclusion is gated by per-block gas limit (30M / 21K simple-transfer = max 1,428 txs/block ≈ 357 TPS theoretical at 4s blocks) AND by the mempool per-sender cap of 64. Reading alone tells you nothing about real throughput; submission alone doesn't tell you whether the RPC could service queries during high load.

## Observed numbers (2026-05-12, single validator)

| Metric | Value | Notes |
|---|---|---|
| RPC read req/s | 788 sustained | `eth_blockNumber`, 32 workers, 10s window |
| RPC read p50 latency | 29 ms | |
| RPC read p99 latency | 180 ms | |
| RPC submission rate | ~615 tx/s | Limited by Python/SSL overhead, not the node |
| Peak block | 880 txs / 220 TPS | 61.6% of theoretical |
| Sustained TPS (1500 txs) | 125 TPS | across 3 blocks |
| Inclusion rate | 100% | all submitted txs landed on-chain |

## Tuning the test

| Flag | Default | Effect |
|---|---|---|
| `--count` | 500 | Total txs to submit |
| `--senders` | 10 | Distinct accounts. More senders → more txs/block (limited by per-sender pool cap of 64) |
| `--workers` | 20 | Concurrent submission threads |
| `--duration` | 10 | Seconds (read mode) |

For maximum throughput pushing the chain to its limit:
- Use `--senders` close to (or above) `1428 / per_sender_pool_cap` ≈ 22 to fill a full block
- Keep `count/senders` under 64 (per-sender pool cap)
- Example: `--count 1500 --senders 25 --workers 40` (60 txs per sender)

## History

This benchmark was created during a TPS investigation that uncovered two real bugs in the txpool selection / chain_loop filter:

1. **txpool `get_pending`**: iterated by global gas price, mishandled same-sender same-gas-price tiebreaks → only 1 tx per sender selected per block.
2. **chain_loop filter**: used static `state_db` nonce for each tx, didn't account for in-flight nonces accepted earlier in the same block → only first sequential tx per sender accepted.

Both were fixed in commit (see git log). Before the fix this benchmark would have reported ~2.5 TPS with the 500-tx test; after the fix it reports 125 TPS for the same test.

## Notes / gotchas

- **Funding takes a while**: 25 accounts × 3s per funding tx = ~75 s sequential. This is the dominant time component for big tests.
- **The script pauses the faucet** is NOT done automatically — if you're running against val1 and the faucet is active, you may want `systemctl stop novamoney-faucet` first to avoid the faucet wallet competing for nonces with the source wallet. The bench script uses the faucet's private key by default in the recipe above.
- **`BENCH_SOURCE_KEY` is sensitive**: it's the private key of the funding wallet. Export it from the env file, never paste it in commands directly that could leak to history or logs.
