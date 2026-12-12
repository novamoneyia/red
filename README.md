# NovaMoney (NVM)

**NovaMoney** is a high-performance, EVM-compatible Layer 1 blockchain — chain ID `7575757`.
Full Ethereum tooling support (MetaMask, ethers.js, Hardhat, Foundry, Solidity), instant
BFT finality in ~3 seconds, and near-zero fees.

- 🌐 Site: https://testnet.novamoney.io · 🔍 Explorer: https://explorer.testnet.novamoney.io · 💻 IDE: https://ide.testnet.novamoney.io
- 🔑 RPC: https://rpc.testnet.novamoney.io · 🛡️ Security: https://testnet.novamoney.io/seguridad.html

## Stack

The live network runs on **Cosmos SDK + CometBFT with the go-ethereum EVM (`evmosd`)** —
Tendermint BFT Proof-of-Stake with on-chain staking, slashing and jail, and state-sync.
It exposes the standard Ethereum JSON-RPC, so any EVM wallet, contract or tool works
against it unchanged.

> **History:** NovaMoney's first implementation was a from-scratch Rust L1 (`redcripto-*`).
> It was **retired in 2026** in favor of the battle-tested Cosmos stack. The Rust codebase is
> no longer part of this repo but remains in git history for reference.

## What's in this repository

This repo holds the **web layer, off-chain services, reference contracts and docs** — not the
chain node (that runs as `evmosd` on the production servers).

| Path | Contents |
|------|----------|
| `landing/` | Marketing site, whitepaper, API docs, faucet, security report (trilingual EN/ES/PT) |
| `explorer/` | Block explorer, dashboard, admin panel, browser Solidity IDE, `verify-contract.py` |
| `deploy/` | Off-chain Python services (faucet, TPS benchmark) and monitoring runbooks |
| `contracts/` | Reference Solidity contracts, deployable on the EVM chain |
| `scripts/` | Cosmos operational helpers (e.g. `stake-val3.py`) |
| `docs/` | Developer, validator and RPC guides |

## Connect a wallet

Add the network manually in MetaMask:

- **Network name:** NovaMoney
- **RPC URL:** `https://rpc.testnet.novamoney.io`
- **Chain ID:** `7575757`
- **Currency symbol:** `NVM`
- **Block explorer:** `https://explorer.testnet.novamoney.io`

Then grab free testnet NVM from the [faucet](https://testnet.novamoney.io/faucet.html) and deploy a
contract straight from the [browser IDE](https://ide.testnet.novamoney.io) — no local setup required.

## Quick RPC check

```bash
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
# -> {"jsonrpc":"2.0","id":1,"result":"0x7398cd"}   (7575757)
```

## License

MIT OR Apache-2.0
