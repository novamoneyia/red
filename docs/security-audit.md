# Auditoria de Seguridad - RedCripto Blockchain

**Fecha original:** 2026-03-20
**Última revisión:** 2026-05-18 (ver `docs/AUDIT-2026-05-18.md` para el follow-up estructural completo)
**Alcance:** 8 crates, 52 archivos Rust
**Auditor:** Revision interna de codigo

---

## Resumen ejecutivo

Se identificaron **11 vulnerabilidades CRITICAS**, **6 HIGH**, **7 MEDIUM** y **4 LOW**. Las mas severas involucran falta de verificacion de firmas en attestations, buffer overflows en RLP decode, y falta de rollback de estado en reorgs.

### Estado post-2026-05-12 (security hardening tanda 1)

Hitos adicionales no cubiertos en este informe original:
- **C-1 (validator key en `ps aux`)**: FIXED — `--validator-key-file` agregado en `crates/node/src/main.rs:33-39` (commit `0ffad16`)
- **M-4 (api-bind default 0.0.0.0)**: FIXED — default ahora `127.0.0.1` (commit `623c8d5`)
- **M-5 (GraphQL playground)**: FIXED — flag `--graphql-playground` opt-in (commit `15a4327`)
- **eth_getLogs range cap**: reducido de 10k a 1k bloques (commit `623c8d5`)
- **TLS / headers / rate limit / verify-contract blocklist**: deployed via `deploy/security/`
- **Recovery scripts wipe-both safety**: shared `flock` + both-down check (commit `c64e183`)
- **fork_choice canonical re-import deadlock**: FIXED (commits `06deeff`, `d8a24b4`)
- **fork_choice prune-to-genesis**: FIXED (commit `c223a45`)

### Hallazgos estructurales pendientes (auditoría 2026-05-18)

El documento `docs/AUDIT-2026-05-18.md` documenta 10 críticos adicionales identificados en una auditoría profunda por 6 agentes especialistas. Estado actual:

- **#1 Block writes atómicos cross-CF**: FIXED (2026-05-18 follow-up). Cada bloque ahora se finaliza con un único `WriteBatch` sync=true que incluye header, receipts, tx_index, transactions, `latest_block` Y un journal pre-image en CF_BLOCK_JOURNAL. Crash recovery via `StateDB::recover_from_journal` en `ChainLoop::new`.
- **#2 `MerklePatriciaTrie::delete`**: FIXED — ahora restructura el trie correctamente (branch collapse, extension merge, leaf folding). Tests añadidos para empty-root, collapse, idempotencia.
- **#4 `find_common_ancestor`**: FIXED — retorna `Option<u64>`; `evaluate_head` trata `None` como SideFork (rechaza el reorg).
- **#7 Admin panel client-side auth**: defensa en profundidad — nginx Basic Auth es el gate real; el check client-side queda como hint para UX.
- **#8 Oracle update sin firma**: FIXED — `ORACLE_REPORTER_ADDRESSES` activa modo estricto con verificación ECDSA sobre `keccak256("OracleUpdate:<pair>:<price>:<ts>")`, ventana de replay 60s.
- **#10 XSS en dashboard/explorer**: FIXED — `escHtml()` envuelve todos los campos provenientes de oracle/verified-contract/indexer.

Pendientes (orden Block 2-4 del audit):
- `BlockHeader::hash` serde_json no canónico (#3) — pre-mainnet
- AttestationPool finality sin canonical check (#5) — Block 3
- Fast-sync snapshot sin verificación de `header.state_root` (#6) — Block 4
- Sync messages sin request-response binding (#9) — Block 4

Ver `docs/AUDIT-2026-05-18.md` para detalles + plan de remediación.

---

## CRITICAS (requieren fix inmediato)

### C1. Buffer overflow en decode_rlp_bytes
**Archivo:** `crates/core/src/transaction.rs:527-538`
**Problema:** No valida que el buffer tenga suficientes bytes antes de hacer slice. Transaccion malformada causa panic.
**Impacto:** Crash del nodo via RPC (DoS de toda la red).
**Estado:** FIXEADO

### C2. Missing recovery_id validation (EIP-1559)
**Archivo:** `crates/core/src/transaction.rs:307`
**Problema:** `v_raw as u8` acepta cualquier valor. Recovery ID debe ser 0 o 1.
**Impacto:** Transacciones con firma invalida entran al mempool.
**Estado:** FIXEADO

### C3. Integer overflow en EIP-155 v calculation
**Archivo:** `crates/core/src/transaction.rs:481-482`
**Problema:** `chain_id * 2 + 35` puede overflow para chain_id grandes.
**Impacto:** Chain ID spoofing, replay attacks cross-chain.
**Estado:** FIXEADO

### C4. Missing attestation signature verification
**Archivo:** `crates/consensus/src/pos.rs:121-164`
**Problema:** `on_attestation()` nunca verifica la firma contra el block_hash. Acepta cualquier firma.
**Impacto:** Un atacante puede fabricar attestations y finalizar bloques invalidos. BYPASS TOTAL DEL CONSENSO.
**Estado:** FIXEADO

### C5. Missing state rollback en reorg
**Archivo:** `crates/node/src/chain_loop.rs:357-363`
**Problema:** Cuando fork choice detecta reorg, los state changes del fork huerfano NO se revierten.
**Impacto:** Estado corrupto, double-spending.
**Estado:** FIXEADO — State snapshots + rollback implementado (max 256 bloques)

### C6. Unbounded message size en gossipsub
**Archivo:** `crates/network/src/swarm.rs`, `codec.rs`
**Problema:** No hay limite de tamano en mensajes de red. Un bloque de 10GB crashea todos los nodos.
**Impacto:** DoS de toda la red.
**Estado:** FIXEADO

### C7. Double reward vulnerability
**Archivo:** `crates/node/src/chain_loop.rs:305-312, 602-612`
**Problema:** Si un bloque producido localmente tambien llega via red, el reward se aplica dos veces.
**Impacto:** Inflacion, rewards injustos.
**Estado:** FIXEADO

### C8. Nonce race condition en RPC
**Archivo:** `crates/rpc/src/eth_api.rs:183-219`
**Problema:** Nonce check y pool.add_tx() no son atomicos. Dos txs con mismo nonce pueden entrar.
**Impacto:** Nonce collision, txs invalidas en pool.
**Estado:** FIXEADO

### C9. Unbounded fork choice tree
**Archivo:** `crates/consensus/src/fork_choice.rs:31-33, 144-162`
**Problema:** `calculate_subtree_weight()` es recursivo sin limite. Arbol profundo = stack overflow.
**Impacto:** DoS via block spam.
**Estado:** FIXEADO

### C10. Missing r/s length validation en signatures
**Archivo:** `crates/core/src/transaction.rs:309-320`
**Problema:** r_bytes y s_bytes aceptan cualquier longitud, se truncan silenciosamente.
**Impacto:** Signature malleability.
**Estado:** FIXEADO

### C11. Gas limit no enforced en block execution
**Archivo:** `crates/vm/src/block_executor.rs:37-70`
**Problema:** No verifica que cumulative_gas <= block.gas_limit durante ejecucion.
**Impacto:** Bloques invalidos aceptados, consensus split.
**Estado:** FIXEADO

---

## HIGH (fix en < 1 semana)

### H1. State inconsistency en block import
**Archivo:** `chain_loop.rs:298-328`
**Problema:** State commit y block storage no son atomicos. Si falla entre ambos, estado corrupto.

### H2. Missing transaction validation en RPC
**Archivo:** `eth_api.rs:169-240`
**Problema:** No valida gas_limit >= 21000, no verifica firma explicitamente.

### H3. Default gas limit de 30M en eth_call
**Archivo:** `eth_api.rs:251-255`
**Problema:** Sin gas limit, cualquier call usa 30M gas. DoS por calls costosas.

### H4. Nonce gap en TxPool get_pending
**Archivo:** `txpool.rs:167-175`
**Problema:** Block builder no requiere nonces secuenciales estrictos.

### H5. Attestation finality rule incompleta
**Archivo:** `attestation.rs:72-121`
**Problema:** Solo finaliza prev_justified, no el bloque actual.

### H6. Missing block validation completa en import
**Archivo:** `chain_loop.rs:273-290`
**Problema:** No verifica transactions_root, no detecta txs duplicadas.

---

## MEDIUM

### M1. Memory exhaustion en TxPool (sin limite de bytes, solo count)
### M2. Hardcoded test keys en genesis.rs (peligro si se usa en produccion)
### M3. Missing rate limiting por peer en P2P
### M4. Balance underflow posible en slashing multiple
### M5. Missing max attestation count en pool
### M6. Timing channels en signature recovery
### M7. Missing encoding size limit en RLP

---

## LOW

### L1. Missing input validation en transaction fields (gas_limit=0 aceptado)
### L2. Timing attack en signature recovery (early returns)
### L3. No encoding size limit en RLP output
### L4. fork_choice.parent_hash() no valida existencia del parent

---

## Prioridad de fixes

### Inmediato (antes de cualquier testnet)
1. **C4** - Verificar firmas de attestations (BYPASS DE CONSENSO)
2. **C1** - Bounds checks en RLP decode (CRASH via RPC)
3. **C2** - Validar recovery_id (0 o 1)
4. **C6** - Limite de tamano de mensajes de red
5. **C10** - Validar longitud de r/s
6. **C11** - Enforce gas limit en block execution

### Corto plazo (< 1 semana)
7. **C3** - Checked arithmetic en EIP-155
8. **C7** - Deduplicar rewards por block hash
9. **C8** - Atomicidad nonce check + pool add
10. **C9** - Limitar profundidad del fork choice tree
11. **H1-H6** - Todos los HIGH

### Medio plazo (< 1 mes)
12. **C5** - Implementar state rollback completo
13. **M1-M7** - Todos los MEDIUM

---

## Nota importante

Esta es una auditoria interna. Para un lanzamiento de produccion con fondos reales, se recomienda ENCARECIDAMENTE una auditoria externa por una firma especializada en seguridad de blockchain (Trail of Bits, OpenZeppelin, Consensys Diligence, etc.).
