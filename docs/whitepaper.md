> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.
>
> **Nota de tokenomics (noviembre 2026):** la emision esta activa desde el 4 de noviembre de 2026 (propuestas de gobernanza #1 y #2): curva decreciente que empieza en 10,800 NVM/dia y converge al tope de 210M sin superarlo. La seccion 5 refleja estos parametros; el whitepaper web vigente es v2.1 (landing/whitepaper.html).

# NovaMoney (NVM)

## A High-Performance EVM-Compatible Proof-of-Stake Blockchain

**Version 1.0 — March 2026**

---

## Abstract

NovaMoney is a Layer 1 blockchain designed for speed, low cost, and full compatibility with the Ethereum ecosystem. Built from scratch in Rust using the same Ethereum Virtual Machine (revm) that powers next-generation Ethereum clients, NovaMoney offers 4-second block finality, negligible transaction fees, and seamless integration with existing Ethereum tooling — MetaMask, Solidity, Hardhat, ethers.js, and thousands of deployed smart contracts.

With a hard maximum supply of 210,000,000 NVM enforced on-chain by a decaying emission curve, NovaMoney provides a predictable monetary policy that rewards long-term participation while maintaining network security through Proof of Stake consensus.

NovaMoney is purpose-built for real-world asset tokenization (RWA), decentralized finance (DeFi), and enterprise applications that demand Ethereum compatibility without Ethereum costs.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Design Philosophy](#2-design-philosophy)
3. [Technical Architecture](#3-technical-architecture)
4. [Consensus Mechanism](#4-consensus-mechanism)
5. [Tokenomics](#5-tokenomics)
6. [Smart Contract Platform](#6-smart-contract-platform)
7. [API & Developer Experience](#7-api--developer-experience)
8. [Security](#8-security)
9. [Use Cases](#9-use-cases)
10. [Roadmap](#10-roadmap)
11. [Conclusion](#11-conclusion)

---

## 1. Introduction

### The Problem

The blockchain industry faces a persistent trilemma: decentralization, security, and scalability. Ethereum, the dominant smart contract platform, achieves strong decentralization and security but suffers from high transaction costs ($5–50+ per transaction) and 12-second block times that limit its applicability for everyday use cases.

Alternative Layer 1 chains have emerged — BSC, Avalanche, Solana — each making different trade-offs. However, most either sacrifice decentralization for speed, use proprietary virtual machines that fragment the developer ecosystem, or carry the technical debt of rapid development without rigorous engineering.

### The Solution

NovaMoney takes a different approach: **start from zero, build in Rust, and get the fundamentals right.**

Rather than forking an existing chain or wrapping a modified Ethereum client, NovaMoney is a clean-room implementation of an EVM-compatible blockchain. Every component — from the cryptographic primitives to the P2P networking layer — is purpose-built with modern Rust, benefiting from memory safety guarantees, zero-cost abstractions, and native performance.

The result is a blockchain that:

- **Speaks Ethereum** — any Solidity contract, any Ethereum wallet, any dApp
- **Moves fast** — 4-second blocks with deterministic finality
- **Costs nothing** — fractions of a cent per transaction
- **Stays secure** — Proof of Stake with slashing, attestations, and fork choice
- **Runs lean** — a single 35MB binary, no JVM, no runtime dependencies

---

## 2. Design Philosophy

NovaMoney is built on four core principles:

### 2.1 Ethereum Compatibility First

Every design decision prioritizes compatibility with the Ethereum ecosystem. NovaMoney implements the same RLP encoding, the same transaction format (EIP-155, EIP-1559, EIP-2718), the same JSON-RPC API, and the same EVM opcodes. A developer who knows Ethereum already knows NovaMoney.

### 2.2 Simplicity Over Complexity

The codebase consists of 8 focused Rust crates, each with a single responsibility. There are no unnecessary abstractions, no plugin systems, no configuration matrices. The entire node compiles to a single binary. This simplicity is a feature: it reduces attack surface, accelerates auditing, and makes the system predictable.

### 2.3 Performance Through Engineering

NovaMoney uses `revm` — the same Rust EVM implementation used by Reth (Paradigm's Ethereum client) — for contract execution. The networking layer uses `libp2p` with gossipsub for message propagation and Kademlia for peer discovery. State is stored in RocksDB with Merkle Patricia Trie verification. Every component is chosen for production-grade reliability.

### 2.4 Sustainable Economics

The tokenomics are designed for the long term. There are no pre-mines disguised as "ecosystem funds," no inflationary surprises, no governance tokens that dilute holders. The rules are simple, transparent, and enforced on-chain: 210M maximum supply, a decaying emission that starts at 10,800 NVM/day and can never exceed the cap.

---

## 3. Technical Architecture

### 3.1 System Overview

```
┌─────────────────────────────────────────────────────────┐
│                    NovaMoney Node                       │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │  Crypto   │  │   Core   │  │ Storage  │              │
│  │ secp256k1 │  │  blocks  │  │ RocksDB  │              │
│  │ keccak256 │  │   txs    │  │   MPT    │              │
│  │  signing  │  │ accounts │  │ pruning  │              │
│  └──────────┘  └──────────┘  └──────────┘              │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │    VM    │  │Consensus │  │ Network  │              │
│  │  revm    │  │   PoS    │  │  libp2p  │              │
│  │ EIP-1559 │  │ slashing │  │ gossipsub│              │
│  │ executor │  │  epochs  │  │ kademlia │              │
│  └──────────┘  └──────────┘  └──────────┘              │
│                                                         │
│  ┌──────────────────────────────────────────────┐       │
│  │                  RPC Layer                    │       │
│  │  JSON-RPC │ REST │ GraphQL │ Oracle │ Indexer │       │
│  └──────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘
```

### 3.2 Crate Architecture

| Crate | Responsibility | Key Dependencies |
|-------|---------------|------------------|
| `redcripto-crypto` | Digital signatures (secp256k1), hashing (keccak256), address derivation | `k256`, `sha3` |
| `redcripto-core` | Block/transaction structures, accounts, genesis, EIP-1559, transaction pool | `alloy-primitives`, `alloy-rlp` |
| `redcripto-storage` | Persistent state (RocksDB), Merkle Patricia Trie, block database, state pruning | `rocksdb` |
| `redcripto-vm` | EVM execution, block execution, gas metering, staking contract | `revm v19` |
| `redcripto-consensus` | Proof of Stake, validator management, attestations, fork choice (LMD-GHOST), slashing, epoch rotation, rewards | — |
| `redcripto-network` | P2P networking, block/tx propagation, peer discovery, state sync | `libp2p` |
| `redcripto-rpc` | JSON-RPC (22 methods), REST API, GraphQL, Oracle, Indexer | `jsonrpsee`, `axum`, `async-graphql` |
| `redcripto-node` | Node binary, chain loop, block production, metrics (Prometheus) | `tokio`, `clap` |

### 3.3 Transaction Lifecycle

```
1. User signs transaction (MetaMask / ethers.js)
         │
2. eth_sendRawTransaction → RLP decode → signature recovery
         │
3. Validation: nonce, balance, gas limit, chain ID
         │
4. Transaction pool (ordered by gas price, max 4096 txs)
         │
5. Gossip to peers via libp2p gossipsub
         │
6. Block proposer collects txs from pool
         │
7. EVM execution (revm): state transitions, contract calls
         │
8. Block sealed: header + txs + receipts + state root
         │
9. Attestations from validators → finality
         │
10. Block propagated to network → peers import and verify
```

### 3.4 State Management

NovaMoney uses a **Merkle Patricia Trie** for state verification, the same data structure used by Ethereum. Every block header contains three roots:

- **State Root** — hash of all account balances, nonces, and storage
- **Transactions Root** — hash of all transactions in the block
- **Receipts Root** — hash of all execution receipts (logs, gas used, status)

This enables light client verification: any client can verify that a specific account balance or storage value is correct by checking a Merkle proof against the state root, without downloading the entire blockchain.

State is persisted in RocksDB with automatic pruning of historical states beyond a configurable retention window, keeping disk usage manageable for long-running validators.

---

## 4. Consensus Mechanism

### 4.1 Proof of Stake

NovaMoney uses a Proof of Stake consensus mechanism where validators must stake a minimum of **32 NVM** to participate in block production. This approach:

- Eliminates the energy waste of Proof of Work
- Aligns validator incentives with network health (stake at risk)
- Enables faster finality (no probabilistic confirmation)

### 4.2 Validator Selection

Block proposers are selected in a round-robin rotation weighted by stake. Each epoch (32 blocks, ~2 minutes) the active validator set is recalculated based on the on-chain staking contract.

If a designated proposer fails to produce a block within 3 slots, any active validator can step in to prevent chain stall — ensuring liveness even with partial validator participation.

### 4.3 Attestations & Finality

Validators attest to blocks they consider valid. A block is considered **finalized** when it receives attestations from validators representing more than 2/3 of the total staked NVM. Finalized blocks cannot be reverted, providing deterministic finality typically within 2–3 block times (~8–12 seconds).

### 4.4 Fork Choice: LMD-GHOST

When the network encounters competing chain tips (forks), NovaMoney uses a simplified **Latest Message Driven Greediest Heaviest Observed SubTree** (LMD-GHOST) algorithm. The fork with the most recent attestation weight wins, converging the network to a single canonical chain.

### 4.5 Slashing

Validators who act maliciously are penalized through slashing:

| Offense | Penalty | Detection |
|---------|---------|-----------|
| **Double signing** | Stake reduction | Two blocks signed for same slot |
| **Inactivity** | Gradual stake decay | Failure to attest for extended periods |

Slashing ensures that the cost of attacking the network always exceeds the potential gain.

### 4.6 On-Chain Staking

Anyone can become a validator by depositing 32+ NVM to the staking contract at address `0x0000000000000000000000000000000000000100`. The contract manages:

- Validator registration (deposit)
- Validator exit (withdrawal with cooldown)
- Active validator set (max 100 in Phase 1)
- Stake tracking and epoch transitions

This is a precompiled system contract — not a user-deployed Solidity contract — ensuring gas-efficient execution and protocol-level security.

---

## 5. Tokenomics

### 5.1 Supply

| Parameter | Value |
|-----------|-------|
| **Token name** | NovaMoney |
| **Symbol** | NVM |
| **Max supply** | 210,000,000 NVM |
| **Decimals** | 18 |
| **Emission start** | November 4, 2026 (governance proposals #1 and #2) |
| **Daily emission (year 1)** | 10,800 NVM (~0.42 NVM/block) |
| **Annual emission (year 1)** | ~3,942,000 NVM |
| **Annual decay** | ~1.97% per year (geometric) |
| **Block time** | ~3.4 seconds (measured) |
| **Emission recipients** | 100% staking rewards, minus 2% community tax |
| **Max supply reached** | Asymptotically — approached, never exceeded |

### 5.2 Genesis Distribution

| Allocation | Amount | % of Max Supply | Purpose |
|-----------|--------|-----------------|---------|
| Staking Contract | 1,000,000 NVM | 0.48% | System operations |
| Initial Validators (×2) | 1,000,000 NVM | 0.48% | Bootstrap network security |
| Faucet / Distribution | 3,000,000 NVM | 1.43% | User onboarding, airdrops |
| Team / Development | 3,000,000 NVM | 1.43% | Fund ongoing development |
| Strategic Reserve | 2,000,000 NVM | 0.95% | Partnerships, listings, emergencies |
| **Total Genesis** | **10,000,000 NVM** | **4.76%** | |
| **Validator Rewards (Emission)** | **200,000,000 NVM** | **95.24%** | Minted by the inflation module since 2026-11-04 |

### 5.3 Emission Schedule

NovaMoney uses a **decaying emission** enforced by the on-chain `x/inflation` module (Evmos v20). It mints once per day; the yearly amount starts at ~3.94M NVM (10,800 NVM/day) and decreases by ~1.97% each year. Because the curve is geometric, the total that can ever be emitted converges to the ~200M NVM remaining below the cap: supply approaches **210,000,000 NVM** but never exceeds it. No halvings, no sudden shocks — a smooth, predictable decline.

On-chain parameters: `a = 11,826,000`, `r = 0.019710868257983878`, `c = 0`, daily epochs, 100% to staking rewards. Daily emission = `a·(1−r)^year / 3 / 365`.

```
Nov 2026  (start)    9,998,010 NVM circulating   10,800 NVM/day
Nov 2027  (year 1)  13,950,810 NVM               10,587 NVM/day
Nov 2031  (year 5)  28,956,973 NVM                9,973 NVM/day
Nov 2036  (year 10) 46,109,892 NVM                9,028 NVM/day
Nov 2051  (year 25) 88,419,043 NVM                6,698 NVM/day
Nov 2076  (year 50) 136,087,098 NVM               4,072 NVM/day
Nov 2126  (year 100) 182,683,212 NVM              1,505 NVM/day
Nov 2226  (year 200) 206,268,801 NVM                206 NVM/day
∞                   → 210,000,000 NVM (never exceeded)
```

As emission decays, transaction fees become a growing share of validator income.

### 5.4 Transaction Fees

NovaMoney implements **EIP-1559** dynamic fee pricing:

- **Base fee** adjusts automatically based on network utilization
- **Minimum base fee** floor of 1 Gwei prevents zero-fee spam
- **Fees are not burned** (live Evmos v20 network): the full fee (base + priority) is collected and distributed every block to validators and delegators in proportion to bonded stake, minus the 2% community tax

At typical usage levels, a simple NVM transfer costs approximately **$0.001** — three orders of magnitude cheaper than Ethereum mainnet.

---

## 6. Smart Contract Platform

### 6.1 Full EVM Compatibility

NovaMoney executes the exact same bytecode as Ethereum. Any contract compiled with:

- Solidity (all versions)
- Vyper
- Huff
- Any language targeting EVM bytecode

...will run identically on NovaMoney. This includes all standard token interfaces:

| Standard | Support | Use Case |
|----------|---------|----------|
| ERC-20 | Full | Fungible tokens, stablecoins |
| ERC-721 | Full | NFTs, unique assets |
| ERC-1155 | Full | Multi-token (gaming, collectibles) |
| ERC-4626 | Full | Tokenized vaults (DeFi) |

### 6.2 Developer Tooling

Every Ethereum development tool works out of the box:

- **MetaMask** — wallet connection, transaction signing
- **Hardhat** — contract compilation, testing, deployment
- **Foundry** — fast Solidity testing and scripting
- **ethers.js / web3.js** — JavaScript/TypeScript integration
- **Remix IDE** — browser-based contract development
- **OpenZeppelin** — audited contract libraries
- **The Graph** — indexing (via compatible Indexer API)

### 6.3 Gas Model

| Operation | Gas Cost | Fee at 20 Gwei |
|-----------|----------|----------------|
| NVM transfer | 21,000 | 0.00042 NVM |
| ERC-20 transfer | ~65,000 | 0.0013 NVM |
| ERC-20 deploy | ~1,500,000 | 0.03 NVM |
| Complex DeFi tx | ~500,000 | 0.01 NVM |
| Block gas limit | 30,000,000 | — |

---

## 7. API & Developer Experience

NovaMoney provides five API layers for maximum flexibility:

### 7.1 JSON-RPC (Port 8545)

Standard Ethereum JSON-RPC with 22+ methods. Direct compatibility with MetaMask, ethers.js, web3.js, and all Ethereum tooling.

### 7.2 REST API (Port 8546)

Developer-friendly HTTP endpoints for web and mobile applications:

```
GET /api/v1/network          — chain info, tokenomics
GET /api/v1/blocks           — paginated block list
GET /api/v1/accounts/:addr   — balance, nonce, contract status
GET /api/v1/transactions/:hash — transaction details
GET /api/v1/health           — node health check
```

### 7.3 GraphQL (Port 8546)

Flexible query language with interactive playground:

```graphql
{
  network { chainName symbol latestBlock }
  account(address: "0x...") { balanceNvm nonce }
  blocks(limit: 10) { number hash transactionCount }
}
```

### 7.4 Oracle (Port 8546)

On-chain price feeds for smart contracts:

```
GET  /api/v1/oracle/prices       — all price feeds
GET  /api/v1/oracle/prices/NVM-USD — specific pair
POST /api/v1/oracle/update       — push price updates
```

Pre-configured pairs: NVM/USD, NVM/ETH, ETH/USD, BTC/USD.

### 7.5 Indexer (Port 8546)

Automatic blockchain indexing for dApp backends:

```
GET /api/v1/indexer/events           — search contract events
GET /api/v1/indexer/contracts        — deployed contracts
GET /api/v1/indexer/transfers        — ERC-20 transfers
GET /api/v1/indexer/tokens/:addr/holders — token holders
```

---

## 8. Security

### 8.1 Language-Level Safety

Rust's ownership model eliminates entire categories of vulnerabilities that plague C/C++ blockchain implementations:

- **No buffer overflows** — bounds checking at compile time
- **No use-after-free** — ownership and borrowing system
- **No data races** — thread safety guaranteed by the compiler
- **No null pointer dereferences** — Option type instead of null

### 8.2 Protocol-Level Security

| Mechanism | Protection |
|-----------|------------|
| PoS slashing | Penalizes malicious validators |
| Nonce validation | Prevents transaction replay |
| EIP-155 chain ID | Prevents cross-chain replay |
| Gas limits | Prevents computational DoS |
| Merkle proofs | Enables state verification |
| RLP encoding | Standard serialization (no custom formats) |

### 8.3 Network-Level Security

- **libp2p noise protocol** — encrypted peer-to-peer communication
- **Gossipsub** — message authentication and deduplication
- **Kademlia DHT** — decentralized peer discovery
- **Rate limiting** — per-peer message throttling

### 8.4 Audit Status

The codebase has undergone an internal security review covering:

- Cryptographic operations (signing, hashing, key derivation)
- Transaction validation and RLP decoding
- RPC input sanitization
- EVM execution boundaries
- Consensus logic (slashing, rewards, fork choice)
- Storage integrity (atomic operations, corruption resistance)

An external audit by a specialized blockchain security firm is planned before mainnet launch.

---

## 9. Use Cases

### 9.1 Real-World Asset Tokenization (RWA)

NovaMoney's low fees and fast finality make it ideal for tokenizing real-world assets:

- **Real estate** — fractional property ownership via ERC-20
- **Bonds and securities** — on-chain fixed income with automatic coupon payments
- **Commodities** — gold, silver, oil tokens backed by physical reserves
- **Invoice factoring** — tokenized receivables for supply chain finance

### 9.2 Decentralized Finance (DeFi)

Full EVM compatibility enables deployment of battle-tested DeFi protocols:

- Decentralized exchanges (Uniswap-style AMMs)
- Lending and borrowing (Aave/Compound-style)
- Stablecoin protocols
- Yield aggregators
- Options and derivatives

### 9.3 Enterprise Applications

For organizations requiring blockchain with controlled costs:

- Supply chain tracking and provenance
- Digital identity and credentialing
- Voting and governance systems
- Cross-border payment settlement

### 9.4 Gaming and Digital Collectibles

- In-game currencies (ERC-20)
- NFT items and characters (ERC-721)
- Multi-token game economies (ERC-1155)
- On-chain game logic via smart contracts

---

## 10. Roadmap

### Phase 1 — Foundation (Completed)

- [x] Core blockchain (8 Rust crates)
- [x] EVM execution via revm v19
- [x] Proof of Stake consensus with attestations and finality
- [x] P2P networking (libp2p gossipsub + kademlia)
- [x] JSON-RPC server (22 methods, MetaMask compatible)
- [x] On-chain staking contract
- [x] Tokenomics: 210M max supply, decaying emission live since 2026-11-04 (10,800 NVM/day year 1)
- [x] Block explorer and API dashboard
- [x] REST, GraphQL, Oracle, and Indexer APIs

### Phase 2 — Testnet (In Progress)

- [ ] Public testnet with multiple independent validators
- [ ] Faucet web application
- [ ] External security audit
- [ ] Performance benchmarking (target: 1000+ TPS)
- [ ] Documentation portal

### Phase 3 — Mainnet

- [ ] Genesis ceremony with founding validators
- [ ] Mainnet launch
- [ ] Block explorer hosting
- [ ] Exchange listings
- [ ] Bridge to Ethereum (wNVM ↔ NVM)

### Phase 4 — Ecosystem

- [ ] Developer grants program
- [ ] DeFi protocol partnerships
- [ ] RWA pilot projects
- [ ] Mobile wallet
- [ ] Layer 2 support (optimistic/zk rollups)

### Phase 5 — Scale

- [ ] Validator set expansion beyond 100
- [ ] Committee-based attestation aggregation
- [ ] Cross-chain bridges (Solana, Polkadot)
- [ ] Light client implementation
- [ ] EIP-4844 blob support for rollups

---

## 11. Conclusion

NovaMoney is not another Ethereum fork with a new logo. It is a ground-up implementation of an EVM-compatible blockchain, engineered in Rust for performance, security, and long-term sustainability.

With a 210 million token cap enforced on-chain by a decaying emission schedule, a Proof of Stake consensus that rewards honest participation, and full compatibility with the world's largest smart contract ecosystem, NovaMoney provides the infrastructure for the next generation of decentralized applications.

The code is open. The rules are transparent. The network is ready.

**Build on NovaMoney.**

---

*NovaMoney is open-source software released under the MIT / Apache-2.0 dual license.*

*GitHub: [github.com/SucrePro/redcripto](https://github.com/SucrePro/redcripto)*
