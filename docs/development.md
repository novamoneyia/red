> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# Guia de Desarrollo

Como contribuir al desarrollo de RedCripto.

## Setup del entorno

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-repo/redcripto.git
cd redcripto
```

### 2. Instalar dependencias

**Rust** (1.75+):
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

**LLVM/Clang** (necesario para compilar RocksDB):
- Windows: `winget install LLVM.LLVM`
- Ubuntu: `sudo apt install clang libclang-dev`
- macOS: `xcode-select --install`

**Node.js** (para tests e2e):
```bash
# Tests e2e requieren Node.js 18+
cd tests/e2e && npm install
```

### 3. Compilar

```bash
cargo build        # debug
cargo build -r     # release
```

### 4. Ejecutar tests

```bash
# Unit tests
cargo test

# Tests de un crate especifico
cargo test -p redcripto-core
cargo test -p redcripto-consensus fork_choice

# Tests e2e (requiere nodo corriendo)
cd tests/e2e && npm test
```

## Estructura del workspace

```
Cargo.toml                  # Workspace root con todas las dependencias
crates/
  crypto/src/
    signing.rs              # KeyPair, Signature, ECDSA, recovery
    hashing.rs              # keccak256
    address.rs              # public_key_to_address
  core/src/
    transaction.rs          # Transaction, SignedTransaction, RLP encode/decode
    block.rs                # Block, BlockHeader, SealedBlock
    account.rs              # Account, StateDiff, AccountDiff
    txpool.rs               # TxPool con ordering, dedup, eviction
    genesis.rs              # GenesisConfig, cuentas dev
    eip1559.rs              # Base fee calculation
    receipt.rs              # TransactionReceipt
    ceremony.rs             # Genesis ceremony tooling
  storage/src/
    db.rs                   # RocksDB wrapper con column families
    state_db.rs             # StateDB (accounts, storage, code)
    block_db.rs             # BlockDB (headers, receipts, tx index)
    trie.rs                 # Merkle Patricia Trie (Ethereum-compatible)
    revm_db.rs              # Bridge: StateDB -> revm DatabaseRef
    pruning.rs              # State pruning
  vm/src/
    executor.rs             # TransactionExecutor (single tx)
    block_executor.rs       # BlockExecutor (batch txs)
  consensus/src/
    pos.rs                  # ProofOfStake engine
    validator.rs            # ValidatorSet, proposer selection
    attestation.rs          # AttestationPool, finality tracking
    fork_choice.rs          # LMD-GHOST fork choice
    slashing.rs             # Double-sign detection
    staking.rs              # Stake deposit/withdraw/slash
    rewards.rs              # Block rewards + fee distribution
    epoch.rs                # Epoch transitions
  network/src/
    swarm.rs                # NetworkService, NetworkHandle, events
    behaviour.rs            # Gossipsub + Kademlia + Identify
    codec.rs                # Network messages (blocks, txs, attestations)
    discovery.rs            # PeerManager
    sync.rs                 # SyncState, block range tracking
  rpc/src/
    eth_api.rs              # eth_* JSON-RPC methods
    net_api.rs              # net_*, web3_* methods
    server.rs               # RPC server setup
    types.rs                # RPC response types
    subscriptions.rs        # WebSocket subscriptions
  node/src/
    main.rs                 # CLI entry point (clap)
    builder.rs              # NodeBuilder — wires all components
    chain_loop.rs           # Block production + import + sync
    config.rs               # NodeConfig
    metrics.rs              # Prometheus metrics
```

## Flujo de una transaccion

```
1. Usuario firma tx con MetaMask/ethers.js (EIP-1559)
2. eth_sendRawTransaction recibe bytes RLP
3. decode_rlp() → SignedTransaction (recover sender from signature)
4. Validar: chain_id, nonce >= current, balance >= max_cost
5. TxPool.add_tx() → dedup, ordering by gas price
6. NetworkHandle.broadcast_tx() → gossipsub publish
7. Block producer: pool.get_pending() → ordered txs
8. BlockExecutor.execute_block() → revm EVM execution
9. State changes committed to StateDB → MPT root updated
10. Block stored in BlockDB, broadcast to peers
11. Attestations collected → finality tracked
```

## Agregar un nuevo RPC method

### 1. Definir en el trait

En `crates/rpc/src/eth_api.rs`:

```rust
#[rpc(server, namespace = "eth")]
pub trait EthApi {
    // ... existing methods ...

    #[method(name = "nuevoMetodo")]
    async fn nuevo_metodo(&self, param: String) -> RpcResult<String>;
}
```

### 2. Implementar

```rust
#[async_trait]
impl EthApiServer for EthApiImpl {
    async fn nuevo_metodo(&self, param: String) -> RpcResult<String> {
        // Tu implementacion
        Ok("resultado".to_string())
    }
}
```

### 3. Los tipos de respuesta van en `types.rs`

## Agregar un nuevo mensaje de red

### 1. Definir en codec.rs

```rust
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct MiMensaje {
    pub campo: u64,
}
```

### 2. Agregar al enum NetworkMessage

```rust
pub enum NetworkMessage {
    // ... existing ...
    MiMensaje(MiMensaje),
}
```

### 3. Manejar en swarm.rs

Agregar el case en `handle_behaviour_event` y opcionalmente en `NetworkCommand`.

## Convenciones de codigo

- **Sin unwrap en produccion**: Usar `?` o manejar errores explicitamente
- **Tracing para logs**: `tracing::info!`, `tracing::warn!`, `tracing::error!`
- **Tests**: Cada modulo nuevo debe tener tests en `#[cfg(test)] mod tests`
- **Formatting**: `cargo fmt` antes de commit
- **Linting**: `cargo clippy` — corregir warnings

## Tests e2e

Los tests e2e usan ethers.js v6 y verifican la compatibilidad con wallets reales.

### Correr tests e2e

```bash
# Terminal 1: iniciar nodo
cargo run -- --datadir ./data_test --block-time 3 \
  --validator-key REDACTED_PRIVATE_KEY

# Terminal 2: correr tests
cd tests/e2e
npm test
```

### Agregar un test e2e

Crear un archivo `test_mi_feature.mjs` en `tests/e2e/` y agregarlo a `test_all.mjs`.

La cuenta de prueba pre-fondeada:
- **Private key**: `0xREDACTED_PRIVATE_KEY`
- **Address**: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- **Balance**: 10,000 ETH (en genesis dev)
