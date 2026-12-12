#!/usr/bin/env python3
"""NovaMoney RPC + TPS benchmark.

Two-phase test:
  1. read   — hammer eth_blockNumber with N concurrent workers for DURATION
              seconds, report req/sec and p50/p95/p99 latency.
  2. tx     — fund a fresh test account from --source-key, pre-sign COUNT
              self-transfers, submit them in parallel with WORKERS threads,
              then poll blocks and report:
                - submission rate (how fast RPC accepted them)
                - inclusion rate (how fast they made it on-chain)
                - peak TPS in a single block
                - average TPS across the inclusion window

Usage:
  ./tps-test.py read --rpc URL --duration 10 --workers 32
  ./tps-test.py tx   --rpc URL --source-key HEX --count 500 --workers 20
  ./tps-test.py both --rpc URL --source-key HEX           (runs both in sequence)

The source-key wallet only needs ~10 NVM. The script generates a fresh
test account, funds it, and self-transfers from there — your source wallet
never sees concurrent traffic.
"""

import argparse
import concurrent.futures
import json
import os
import secrets
import statistics
import sys
import time
import urllib.error
import urllib.request

try:
    from eth_account import Account
except ImportError:
    sys.exit("ERROR: pip install eth-account")


# ─── RPC client ────────────────────────────────────────────────────────

class Rpc:
    def __init__(self, url):
        self.url = url
        self._req_id = 0

    def call(self, method, params, timeout=10):
        self._req_id += 1
        body = json.dumps({"jsonrpc": "2.0", "id": self._req_id, "method": method, "params": params}).encode()
        req = urllib.request.Request(self.url, data=body, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())

    def get(self, method, params, timeout=10):
        r = self.call(method, params, timeout)
        if "error" in r:
            raise RuntimeError(f"RPC error: {r['error']}")
        return r["result"]


# ─── Phase 1: read throughput ──────────────────────────────────────────

def bench_read(rpc_url, duration, workers):
    print(f"\n{'=' * 60}")
    print(f"  PHASE 1 — RPC read throughput")
    print(f"  Method: eth_blockNumber")
    print(f"  Workers: {workers}")
    print(f"  Duration: {duration}s")
    print(f"{'=' * 60}")

    end_time = time.monotonic() + duration
    latencies = []
    success = 0
    errors = 0
    lock_obj = __import__("threading").Lock()

    def worker():
        nonlocal success, errors
        rpc = Rpc(rpc_url)
        local_lat = []
        local_ok = 0
        local_err = 0
        while time.monotonic() < end_time:
            t0 = time.monotonic()
            try:
                rpc.get("eth_blockNumber", [], timeout=5)
                local_lat.append(time.monotonic() - t0)
                local_ok += 1
            except Exception:
                local_err += 1
        with lock_obj:
            latencies.extend(local_lat)
            nonlocal_var = None  # noqa
            success_local = local_ok
            errors_local = local_err
        return success_local, errors_local

    t_start = time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(worker) for _ in range(workers)]
        for f in futures:
            ok, err = f.result()
            success += ok
            errors += err
    elapsed = time.monotonic() - t_start

    rps = success / elapsed
    lat_ms = sorted(l * 1000 for l in latencies)
    p50 = lat_ms[len(lat_ms) // 2] if lat_ms else 0
    p95 = lat_ms[int(len(lat_ms) * 0.95)] if lat_ms else 0
    p99 = lat_ms[int(len(lat_ms) * 0.99)] if lat_ms else 0
    avg = sum(lat_ms) / len(lat_ms) if lat_ms else 0

    print(f"\n  Requests:  {success:>10,} successful, {errors:>6,} errors")
    print(f"  Throughput: {rps:>10.1f} req/s  ({success / elapsed:.0f} req/s sustained)")
    print(f"  Latency:    p50={p50:.1f}ms  p95={p95:.1f}ms  p99={p99:.1f}ms  avg={avg:.1f}ms")


# ─── Phase 2: tx throughput ────────────────────────────────────────────

def wait_for_balance(rpc, addr, min_wei, timeout_s=30):
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        bal = int(rpc.get("eth_getBalance", [addr, "latest"]), 16)
        if bal >= min_wei:
            return bal
        time.sleep(0.5)
    return int(rpc.get("eth_getBalance", [addr, "latest"]), 16)


def fund_account(rpc, source_key, source_addr, dest, amount_wei, chain_id, gas_price=1_000_000_000):
    """Send a single funding tx and wait for inclusion."""
    nonce = int(rpc.get("eth_getTransactionCount", [source_addr, "pending"]), 16)
    tx = {
        "nonce": nonce,
        "gasPrice": gas_price,
        "gas": 21000,
        "to": dest,
        "value": amount_wei,
        "data": b"",
        "chainId": chain_id,
    }
    signed = Account.sign_transaction(tx, source_key)
    raw = signed.raw_transaction.hex() if hasattr(signed, "raw_transaction") else signed.rawTransaction.hex()
    if not raw.startswith("0x"):
        raw = "0x" + raw
    tx_hash = rpc.get("eth_sendRawTransaction", [raw])
    wait_for_balance(rpc, dest, amount_wei, timeout_s=30)
    return tx_hash


def bench_tx(rpc_url, source_key, count, workers, chain_id, senders):
    """Multi-sender TX throughput benchmark.

    Workaround for the txpool selection bug (txs of same sender with equal gas
    price get mis-ordered in by_price index, causing only 1 to be selected and
    rejected as 'future'). Strategy:

    1. Spawn `senders` fresh accounts, fund each sequentially from source
       (sequential => source only ever has 1 tx in pool, no contention).
    2. Each sender pre-signs `count/senders` self-transfers using DESCENDING
       gas prices per-sender. That makes nonce 0 the highest-price tx for
       that sender, ensuring by_price iteration sees nonces in correct order.
    3. Submit all txs in parallel.
    4. Track inclusion across blocks.
    """
    txs_per_sender = max(1, count // senders)
    actual_count = txs_per_sender * senders

    print(f"\n{'=' * 60}")
    print(f"  PHASE 2 — TX submission + inclusion throughput (multi-sender)")
    print(f"  Senders: {senders}  ×  Txs per sender: {txs_per_sender}  =  {actual_count} total")
    print(f"  Submission workers: {workers}")
    print(f"{'=' * 60}")

    rpc = Rpc(rpc_url)

    if chain_id is None:
        chain_id = int(rpc.get("eth_chainId", []), 16)
    latest = rpc.get("eth_getBlockByNumber", ["latest", False])
    gas_limit = int(latest["gasLimit"], 16)
    print(f"\n  Chain ID: {chain_id}")
    print(f"  Block gas limit: {gas_limit:,}")
    print(f"  Theoretical max txs/block: {gas_limit // 21000:,}")

    src = Account.from_key(source_key)
    src_addr = src.address
    print(f"\n  Source: {src_addr}")
    src_balance = int(rpc.get("eth_getBalance", [src_addr, "latest"]), 16)
    print(f"  Source balance: {src_balance / 10**18:.2f} NVM")
    fund_per_account_wei = 100_000_000_000_000_000  # 0.1 NVM = ~4700 txs of gas (supports per-sender 1024+ scenarios)
    total_needed = fund_per_account_wei * senders + 10**16  # + 0.01 NVM buffer
    if src_balance < total_needed:
        sys.exit(f"ERROR: source needs >= {total_needed / 10**18:.4f} NVM (has {src_balance / 10**18:.2f})")

    # Generate test accounts
    print(f"\n  [1/4] Generating {senders} fresh accounts and funding sequentially...")
    test_accounts = [Account.create() for _ in range(senders)]
    t_fund_start = time.monotonic()
    for i, acc in enumerate(test_accounts):
        fund_account(rpc, source_key, src_addr, acc.address, fund_per_account_wei, chain_id)
        if (i + 1) % 10 == 0 or i == len(test_accounts) - 1:
            print(f"        funded {i + 1}/{senders} in {time.monotonic() - t_fund_start:.1f}s")

    # Pre-sign all test txs with descending gas prices per sender
    # nonce 0 gets highest gas price, nonce N gets lowest — ensures by_price iteration
    # visits nonces in ascending order per sender, avoiding the selection bug.
    print(f"\n  [2/4] Pre-signing {actual_count} txs (descending gas price per sender)...")
    t_sign_start = time.monotonic()
    raw_txs = []
    base_gas_price = 1_000_000_000  # 1 gwei base
    for acc in test_accounts:
        for nonce in range(txs_per_sender):
            tx = {
                "nonce": nonce,
                # Highest gas price for nonce 0, monotonically decreasing
                "gasPrice": base_gas_price + (txs_per_sender - nonce) * 1000,
                "gas": 21000,
                "to": acc.address,
                "value": 1,
                "data": b"",
                "chainId": chain_id,
            }
            s = Account.sign_transaction(tx, acc.key)
            rawhex = s.raw_transaction.hex() if hasattr(s, "raw_transaction") else s.rawTransaction.hex()
            if not rawhex.startswith("0x"):
                rawhex = "0x" + rawhex
            raw_txs.append(rawhex)
    print(f"        signed {actual_count} txs in {time.monotonic() - t_sign_start:.2f}s")

    start_block = int(rpc.get("eth_blockNumber", []), 16)
    print(f"\n  [3/4] Starting block: {start_block}")
    print(f"        Submitting {actual_count} txs: 1 thread per sender, nonce-ordered ({senders} parallel)...")

    submit_results = [None] * actual_count
    t_submit_start = time.monotonic()

    # Cosmos/evmosd CheckTx enforces strict sequence order per sender: a tx with
    # nonce N+1 is only accepted once nonce N is already in the mempool. Submit
    # each sender's txs sequentially in nonce order (parallel across senders),
    # retrying briefly on "invalid sequence" races.
    def submit_sender(s_idx):
        rpc_local = Rpc(rpc_url)
        out = []
        for j in range(txs_per_sender):
            idx = s_idx * txs_per_sender + j
            err = None
            for attempt in range(6):
                try:
                    tx_hash = rpc_local.get("eth_sendRawTransaction", [raw_txs[idx]], timeout=10)
                    out.append((idx, tx_hash, None))
                    err = None
                    break
                except Exception as e:
                    err = str(e)[:120]
                    if "sequence" in err or "nonce" in err or "mempool is full" in err:
                        time.sleep(0.25 * (attempt + 1))
                        continue
                    break
            if err:
                out.append((idx, None, err))
        return out

    with concurrent.futures.ThreadPoolExecutor(max_workers=senders) as pool:
        for results in pool.map(submit_sender, range(senders)):
            for idx, tx_hash, err in results:
                submit_results[idx] = tx_hash if tx_hash else f"ERROR: {err}"

    t_submit_end = time.monotonic()
    submission_time = t_submit_end - t_submit_start
    submitted = sum(1 for r in submit_results if not str(r).startswith("ERROR"))
    submission_errors = actual_count - submitted
    print(f"        submitted {submitted}/{actual_count} in {submission_time:.2f}s ({submitted / submission_time:.1f} tx/s)")
    if submission_errors > 0:
        sample = next((r for r in submit_results if str(r).startswith("ERROR")), None)
        print(f"        {submission_errors} submission errors. sample: {sample}")

    print(f"\n  [4/4] Watching blocks for inclusion...")
    submitted_set = set(r for r in submit_results if not str(r).startswith("ERROR"))
    block_txs = {}
    seen = set()
    last_block_checked = start_block

    deadline = time.monotonic() + 180
    while time.monotonic() < deadline:
        current = int(rpc.get("eth_blockNumber", []), 16)
        while last_block_checked < current:
            last_block_checked += 1
            block = rpc.get("eth_getBlockByNumber", [hex(last_block_checked), False])
            in_block = [tx for tx in block["transactions"] if tx in submitted_set and tx not in seen]
            if in_block:
                block_txs[last_block_checked] = len(in_block)
                seen.update(in_block)
                print(f"        block #{last_block_checked}: +{len(in_block):>4} txs  (total included: {len(seen)}/{submitted})")
        if len(seen) >= submitted:
            break
        time.sleep(0.5)

    included = len(seen)

    if block_txs:
        block_ts = sorted(block_txs.keys())
        block_span = block_ts[-1] - block_ts[0] + 1
        time_span_s = block_span * 4
        peak_per_block = max(block_txs.values())
        avg_tps = included / time_span_s if time_span_s > 0 else 0
        peak_tps = peak_per_block / 4

        print(f"\n{'─' * 60}")
        print(f"  RESULTS")
        print(f"{'─' * 60}")
        print(f"  Submitted:        {submitted:>6} / {actual_count}  ({submitted / actual_count * 100:.1f}%)")
        print(f"  Included:         {included:>6} / {submitted}  ({included / submitted * 100 if submitted else 0:.1f}%)")
        print(f"  Submission rate:  {submitted / submission_time:>6.1f} tx/s  (RPC accept rate)")
        print(f"  Blocks involved:  {len(block_txs)}  (#{block_ts[0]} → #{block_ts[-1]})")
        print(f"  Peak per block:   {peak_per_block:>6} txs  ({peak_tps:.1f} TPS / {peak_per_block / (gas_limit // 21000) * 100:.1f}% of theoretical max)")
        print(f"  Avg TPS sustained:{avg_tps:>6.1f} TPS  (across {time_span_s}s inclusion window)")
    else:
        print(f"\n  No transactions were included within 60s — investigate.")


# ─── Main ──────────────────────────────────────────────────────────────

def main():
    p = argparse.ArgumentParser(description="NovaMoney RPC + TPS benchmark")
    p.add_argument("mode", choices=["read", "tx", "both"], help="benchmark to run")
    p.add_argument("--rpc", default="http://127.0.0.1:8545", help="JSON-RPC endpoint")
    p.add_argument("--chain-id", type=int, default=None, help="override chain id (default: auto)")
    p.add_argument("--duration", type=int, default=10, help="seconds for read benchmark (default 10)")
    p.add_argument("--count", type=int, default=500, help="number of txs for tx benchmark (default 500)")
    p.add_argument("--workers", type=int, default=20, help="concurrent workers (default 20)")
    p.add_argument("--source-key", default=os.environ.get("BENCH_SOURCE_KEY"), help="hex private key with >= 11 NVM (for tx mode); also reads from BENCH_SOURCE_KEY env")
    p.add_argument("--senders", type=int, default=10, help="number of distinct sender accounts (tx mode, default 10). Each gets 1 funding tx + count/senders test txs.")
    args = p.parse_args()

    print(f"Target: {args.rpc}")

    if args.mode in ("read", "both"):
        bench_read(args.rpc, args.duration, args.workers)

    if args.mode in ("tx", "both"):
        if not args.source_key:
            sys.exit("ERROR: --source-key (or BENCH_SOURCE_KEY env) is required for tx mode")
        source_key = args.source_key.removeprefix("0x")  # lstrip("0x") also ate leading zeros of the key
        bench_tx(args.rpc, source_key, args.count, args.workers, args.chain_id, args.senders)


if __name__ == "__main__":
    main()
