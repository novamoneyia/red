#!/usr/bin/env python3
"""One-shot script to re-stake val3 on a fresh chain.

Reads val1.key + val3.key from the standard locations on the Contabo VPS,
funds val3 with 33 NVM from val1 (genesis-funded), then submits a 32 NVM
stake deposit to the staking contract from val3.

Requires eth_account from the hash-locked faucet lock:
    pip3 install --require-hashes -r deploy/faucet/requirements.txt
Memory note: pass `to` as bytes, not hex
string — eth_account 0.13 expects raw 20-byte addresses for the legacy
transaction encoder.
"""
import json
import sys
import time
import urllib.request
from eth_account import Account

VAL1_KEY_PATH = "/etc/novamoney/validator-keys/val1.key"
VAL3_KEY_PATH = "/etc/novamoney/validator-keys/val3.key"
RPC = "http://127.0.0.1:8545"
CHAIN_ID = 7575757
STAKING_ADDR = "0x0000000000000000000000000000000000000100"
NVM = 10**18


def rpc(method, params=None):
    payload = json.dumps({
        "jsonrpc": "2.0",
        "method": method,
        "params": params or [],
        "id": 1,
    }).encode()
    req = urllib.request.Request(
        RPC, data=payload, headers={"Content-Type": "application/json"}
    )
    return json.loads(urllib.request.urlopen(req, timeout=10).read())


def wait_receipt(tx_hash, label):
    for i in range(30):
        time.sleep(2)
        r = rpc("eth_getTransactionReceipt", [tx_hash])
        if r.get("result"):
            blk = int(r["result"]["blockNumber"], 16)
            status = r["result"]["status"]
            gas = int(r["result"]["gasUsed"], 16)
            print(f"  {label} confirmed in block {blk} status={status} gasUsed={gas}")
            return r["result"]
    print(f"  ABORT: {label} not confirmed after 60s")
    sys.exit(1)


def main():
    val1_pk = open(VAL1_KEY_PATH).read().strip()
    val3_pk = open(VAL3_KEY_PATH).read().strip()
    val1 = Account.from_key(val1_pk)
    val3 = Account.from_key(val3_pk)
    print(f"val1 address: {val1.address}")
    print(f"val3 address: {val3.address}")

    val1_bal = int(rpc("eth_getBalance", [val1.address, "latest"])["result"], 16)
    val3_bal = int(rpc("eth_getBalance", [val3.address, "latest"])["result"], 16)
    print(f"val1 balance: {val1_bal / NVM:.4f} NVM")
    print(f"val3 balance: {val3_bal / NVM:.4f} NVM")

    if val1_bal < 34 * NVM:
        print(f"ABORT: val1 needs >= 34 NVM, has {val1_bal / NVM}")
        sys.exit(1)

    # Step 1: val1 → val3, 33 NVM (32 stake + 1 buffer for gas/deposit-call)
    nonce1 = int(rpc("eth_getTransactionCount", [val1.address, "latest"])["result"], 16)
    tx1 = {
        "nonce": nonce1,
        "to": bytes.fromhex(val3.address[2:]),
        "value": 33 * NVM,
        "gas": 21000,
        "gasPrice": 1_000_000_000,
        "chainId": CHAIN_ID,
        "data": b"",
    }
    signed1 = Account.sign_transaction(tx1, val1_pk)
    print("Step 1: val1 → val3, 33 NVM")
    res = rpc("eth_sendRawTransaction", ["0x" + signed1.raw_transaction.hex()])
    if "error" in res:
        print(f"  ABORT: {res['error']}")
        sys.exit(1)
    wait_receipt(res["result"], "funding")

    val3_bal = int(rpc("eth_getBalance", [val3.address, "latest"])["result"], 16)
    print(f"val3 balance after funding: {val3_bal / NVM:.4f} NVM")

    # Step 2: val3 → staking contract, 32 NVM with deposit() selector
    nonce3 = int(rpc("eth_getTransactionCount", [val3.address, "latest"])["result"], 16)
    tx2 = {
        "nonce": nonce3,
        "to": bytes.fromhex(STAKING_ADDR[2:]),
        "value": 32 * NVM,
        "gas": 200000,
        "gasPrice": 1_000_000_000,
        "chainId": CHAIN_ID,
        "data": bytes.fromhex("d0e30db0"),  # deposit()
    }
    signed2 = Account.sign_transaction(tx2, val3_pk)
    print("Step 2: val3 → staking contract, 32 NVM deposit")
    res = rpc("eth_sendRawTransaction", ["0x" + signed2.raw_transaction.hex()])
    if "error" in res:
        print(f"  ABORT: {res['error']}")
        sys.exit(1)
    receipt = wait_receipt(res["result"], "stake")

    if int(receipt["status"], 16) != 1:
        print("ABORT: stake tx reverted")
        sys.exit(1)

    print("")
    print("val3 staking deposit submitted. Activates at next epoch boundary (~32 blocks).")
    print("Run journalctl -u novamoney-val3 to watch for 'Produced block' once active.")


if __name__ == "__main__":
    main()
