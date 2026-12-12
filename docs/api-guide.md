> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# NovaMoney API Guide

## Arquitectura de APIs

NovaMoney expone 5 APIs que corren en 2 puertos:

```
Puerto 8545 - JSON-RPC (MetaMask, ethers.js, wallets)
Puerto 8546 - REST + GraphQL + Oracle + Indexer (dApps, backends, frontends)
```

```
                    ┌─────────────────────────────────────┐
                    │          NovaMoney Node              │
                    │                                     │
   MetaMask ──────► │  :8545  JSON-RPC (eth_*, net_*)     │
   ethers.js ─────► │                                     │
                    │                                     │
   Web Apps ──────► │  :8546  REST API (/api/v1/...)      │
   Mobile ────────► │         GraphQL (/graphql)          │
   Contratos ─────► │         Oracle (/api/v1/oracle/...) │
   Indexadores ───► │         Indexer (/api/v1/indexer/...)│
                    └─────────────────────────────────────┘
```

---

## 1. JSON-RPC API (Puerto 8545)

### Que hace
Es la API estandar de Ethereum. Permite a wallets (MetaMask) y librerias (ethers.js, web3.js) interactuar con la blockchain: enviar transacciones, leer balances, deployar contratos, consultar bloques.

### Metodos disponibles

| Metodo | Descripcion | Ejemplo de uso |
|--------|-------------|----------------|
| `eth_blockNumber` | Ultimo bloque | Saber la altura de la cadena |
| `eth_chainId` | ID de la red (7575757) | MetaMask identifica la red |
| `eth_getBalance` | Balance de una cuenta | Mostrar NVM en wallet |
| `eth_getTransactionCount` | Nonce de una cuenta | Firmar transacciones |
| `eth_getCode` | Bytecode de un contrato | Verificar si una direccion es contrato |
| `eth_sendRawTransaction` | Enviar tx firmada | Transferir NVM, deployar contratos |
| `eth_call` | Ejecutar lectura sin tx | Leer balanceOf() de un ERC-20 |
| `eth_estimateGas` | Estimar gas de una tx | Calcular fee antes de enviar |
| `eth_getTransactionReceipt` | Receipt de una tx | Verificar si una tx fue exitosa |
| `eth_getTransactionByHash` | Detalle de una tx | Mostrar from, to, value, gas |
| `eth_getBlockByNumber` | Detalle de un bloque | Explorador de bloques |
| `eth_getBlockByHash` | Bloque por hash | Busqueda por hash |
| `eth_gasPrice` | Precio del gas (20 Gwei) | Calcular fees |
| `eth_getLogs` | Logs/eventos de contratos | dApps leen eventos Transfer, Approval |
| `eth_getStorageAt` | Storage de un contrato | Leer variables de estado |
| `eth_accounts` | Cuentas del nodo (vacio) | MetaMask lo pide |
| `eth_mining` | Si esta validando (true) | Status del nodo |
| `eth_syncing` | Si esta sincronizando | Status de sync |
| `eth_maxPriorityFeePerGas` | Priority fee (1 Gwei) | Gas estimation EIP-1559 |
| `eth_feeHistory` | Historial de fees | MetaMask gas estimation |
| `net_version` | Network ID | Identificacion |
| `net_listening` | Si acepta conexiones | Status |
| `net_peerCount` | Numero de peers | Diagnostico |
| `web3_clientVersion` | Version del nodo | Identificacion |

### Como usarla

#### Con curl
```bash
# Obtener ultimo bloque
curl -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Respuesta: {"jsonrpc":"2.0","id":1,"result":"0x1a"}

# Obtener balance
curl -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266","latest"],"id":2}'

# Respuesta: {"jsonrpc":"2.0","id":2,"result":"0x152d3a4abc1994100000"}
```

#### Con ethers.js (JavaScript)
```javascript
const { ethers } = require('ethers');

const provider = new ethers.JsonRpcProvider('https://rpc.testnet.novamoney.io');

// Leer balance
const balance = await provider.getBalance('0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
console.log('Balance:', ethers.formatEther(balance), 'NVM');

// Enviar transaccion
const wallet = new ethers.Wallet('tu_clave_privada', provider);
const tx = await wallet.sendTransaction({
    to: '0xDestino...',
    value: ethers.parseEther('10.0'),
});
const receipt = await tx.wait();
console.log('TX confirmada en bloque:', receipt.blockNumber);
```

#### Con MetaMask
1. Abrir MetaMask
2. Settings > Networks > Add Network
3. Network Name: `NovaMoney Testnet`
4. RPC URL: `https://rpc.testnet.novamoney.io`
5. Chain ID: `7575757`
6. Currency Symbol: `NVM`
7. Guardar y seleccionar la red

---

## 2. REST API (Puerto 8546)

### Que hace
API HTTP clasica con endpoints amigables. Ideal para backends web, apps mobile, y cualquier aplicacion que quiera leer datos de la blockchain sin usar JSON-RPC.

### Endpoints

#### GET /api/v1/health
Estado del nodo.

```bash
curl https://api.testnet.novamoney.io/api/v1/health
```
```json
{
  "status": "ok",
  "node": "NovaMoney/v0.1.0",
  "timestamp": 1711054800
}
```

#### GET /api/v1/network
Informacion de la red.

```bash
curl https://api.testnet.novamoney.io/api/v1/network
```
```json
{
  "success": true,
  "data": {
    "chain_id": 7575757,
    "chain_name": "NovaMoney",
    "currency": "NovaMoney",
    "symbol": "NVM",
    "max_supply": "210,000,000 NVM",
    "block_reward": "decaying emission, -2%/year (whitepaper 5.3)",
    "max_validators": 100,
    "latest_block": 42,
    "gas_price_gwei": 20
  }
}
```

#### GET /api/v1/stats
Estadisticas de la red.

```bash
curl https://api.testnet.novamoney.io/api/v1/stats
```
```json
{
  "success": true,
  "data": {
    "total_blocks": 42,
    "avg_block_time": 4.2,
    "avg_gas_per_block": 0
  }
}
```

#### GET /api/v1/blocks
Listar bloques recientes (paginado).

```bash
# Primeros 10 bloques
curl https://api.testnet.novamoney.io/api/v1/blocks

# Pagina 2, 20 por pagina
curl "https://api.testnet.novamoney.io/api/v1/blocks?page=2&limit=20"
```
```json
{
  "success": true,
  "data": [
    {
      "number": 42,
      "hash": "0xabc...",
      "parent_hash": "0xdef...",
      "validator": "0xf39f...",
      "timestamp": 1711054800,
      "gas_used": 21000,
      "gas_limit": 30000000,
      "transaction_count": 1,
      "transactions": ["0x123..."]
    }
  ]
}
```

#### GET /api/v1/blocks/latest
Ultimo bloque producido.

```bash
curl https://api.testnet.novamoney.io/api/v1/blocks/latest
```

#### GET /api/v1/blocks/:number
Bloque por numero.

```bash
curl https://api.testnet.novamoney.io/api/v1/blocks/42
```

#### GET /api/v1/accounts/:address
Informacion de una cuenta.

```bash
curl https://api.testnet.novamoney.io/api/v1/accounts/0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```
```json
{
  "success": true,
  "data": {
    "address": "0xf39f...",
    "balance": "100000000000000000000000",
    "balance_nvm": "100000 NVM",
    "nonce": 5,
    "is_contract": false
  }
}
```

#### GET /api/v1/transactions/:hash
Detalle de una transaccion.

```bash
curl https://api.testnet.novamoney.io/api/v1/transactions/0x13fe754f...
```
```json
{
  "success": true,
  "data": {
    "hash": "0x13fe...",
    "from": "0x3c44...",
    "to": "0x1234...",
    "value": "0",
    "gas_used": 21000,
    "status": "success",
    "block_number": 4,
    "contract_address": null,
    "logs_count": 0
  }
}
```

### Como usarla desde JavaScript
```javascript
// Obtener info de la red
const response = await fetch('https://api.testnet.novamoney.io/api/v1/network');
const data = await response.json();
console.log(data.data.latest_block);

// Obtener balance de una cuenta
const account = await fetch('https://api.testnet.novamoney.io/api/v1/accounts/0xf39f...');
const accountData = await account.json();
console.log(accountData.data.balance_nvm);
```

### Como usarla desde Python
```python
import requests

# Info de la red
r = requests.get('https://api.testnet.novamoney.io/api/v1/network')
print(r.json()['data']['latest_block'])

# Balance de cuenta
r = requests.get('https://api.testnet.novamoney.io/api/v1/accounts/0xf39f...')
print(r.json()['data']['balance_nvm'])
```

---

## 3. GraphQL API (Puerto 8546)

### Que hace
Permite hacer queries complejos a la blockchain pidiendo exactamente los campos que necesitas. Incluye un playground interactivo en el navegador (GraphiQL).

### Acceso
- **Playground**: Abrir `https://api.testnet.novamoney.io/graphql` en el navegador
- **API**: POST `https://api.testnet.novamoney.io/graphql`
- **Schema**: GET `https://api.testnet.novamoney.io/graphql/schema`

### Queries disponibles

#### network - Informacion de la red
```graphql
{
  network {
    chainId
    chainName
    symbol
    latestBlock
    maxSupply
    blockReward
    maxValidators
  }
}
```

#### block - Bloque por numero
```graphql
{
  block(number: 42) {
    number
    hash
    validator
    timestamp
    gasUsed
    transactionCount
  }
}
```

#### latestBlock - Ultimo bloque
```graphql
{
  latestBlock {
    number
    hash
    validator
    transactionCount
  }
}
```

#### blocks - Lista de bloques
```graphql
{
  blocks(limit: 5, offset: 0) {
    number
    hash
    validator
    timestamp
    transactionCount
  }
}
```

#### account - Informacion de cuenta
```graphql
{
  account(address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266") {
    address
    balance
    balanceNvm
    nonce
    isContract
  }
}
```

#### transaction - Transaccion por hash
```graphql
{
  transaction(hash: "0x13fe754f...") {
    hash
    from
    to
    value
    gasUsed
    status
    blockNumber
    contractAddress
    logsCount
  }
}
```

#### logs - Buscar logs/eventos
```graphql
{
  logs(fromBlock: 0, toBlock: 100, address: "0xContrato...", limit: 50) {
    address
    topics
    data
    blockNumber
    transactionHash
    logIndex
  }
}
```

#### Query combinado (el poder de GraphQL)
```graphql
{
  network {
    latestBlock
    symbol
  }
  latestBlock {
    number
    hash
    transactionCount
  }
  account(address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266") {
    balanceNvm
    nonce
  }
}
```

### Como usarla desde JavaScript
```javascript
const query = `{
  network { latestBlock symbol }
  latestBlock { number hash transactionCount }
}`;

const response = await fetch('https://api.testnet.novamoney.io/graphql', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
});
const result = await response.json();
console.log(result.data);
```

### Como usarla desde Python
```python
import requests

query = """
{
  network { latestBlock symbol }
  account(address: "0xf39f...") { balanceNvm nonce }
}
"""

r = requests.post('https://api.testnet.novamoney.io/graphql', json={'query': query})
print(r.json()['data'])
```

---

## 4. Oracle API (Puerto 8546)

### Que hace
Sistema de price feeds (precios) que permite a contratos inteligentes acceder a precios de activos externos (NVM/USD, ETH/USD, BTC/USD). Los reporters autorizados publican precios, y cualquiera puede consultarlos.

### Price feeds iniciales

| Par | Precio inicial | Descripcion |
|-----|---------------|-------------|
| NVM/USD | $0.01 | Precio de NovaMoney en dolares |
| NVM/ETH | 0.000005 | Precio de NVM en ETH |
| ETH/USD | $2,000 | Precio de Ethereum |
| BTC/USD | $65,000 | Precio de Bitcoin |

### Endpoints

#### GET /api/v1/oracle/pairs
Listar todos los pares disponibles.

```bash
curl https://api.testnet.novamoney.io/api/v1/oracle/pairs
```
```json
{
  "success": true,
  "data": ["NVM/USD", "NVM/ETH", "ETH/USD", "BTC/USD"],
  "count": 4
}
```

#### GET /api/v1/oracle/prices
Todos los precios actuales.

```bash
curl https://api.testnet.novamoney.io/api/v1/oracle/prices
```
```json
{
  "success": true,
  "data": [
    {
      "pair": "NVM/USD",
      "price": 0.01,
      "decimals": 8,
      "timestamp": 1711054800,
      "source": "genesis",
      "round_id": 1
    }
  ]
}
```

#### GET /api/v1/oracle/prices/:pair
Precio de un par especifico.

```bash
curl https://api.testnet.novamoney.io/api/v1/oracle/prices/NVM-USD
# Nota: usa - en la URL, se convierte automaticamente a /
```
```json
{
  "success": true,
  "data": {
    "pair": "NVM/USD",
    "price": 0.01,
    "decimals": 8,
    "timestamp": 1711054800,
    "source": "genesis",
    "round_id": 1,
    "is_stale": false,
    "age_secs": 120
  }
}
```

#### GET /api/v1/oracle/prices/:pair/history
Historial de precios de un par.

```bash
curl https://api.testnet.novamoney.io/api/v1/oracle/prices/NVM-USD/history
```

#### POST /api/v1/oracle/update
Actualizar un precio (solo reporters autorizados).

```bash
curl -X POST https://api.testnet.novamoney.io/api/v1/oracle/update \
  -H "Content-Type: application/json" \
  -d '{
    "pair": "NVM/USD",
    "price": 0.015,
    "reporter": "system"
  }'
```
```json
{
  "success": true,
  "data": {
    "pair": "NVM/USD",
    "price": 0.015,
    "decimals": 8,
    "timestamp": 1711054900,
    "source": "system",
    "round_id": 2
  }
}
```

#### GET /api/v1/oracle/config
Configuracion del oracle.

```bash
curl https://api.testnet.novamoney.io/api/v1/oracle/config
```
```json
{
  "success": true,
  "data": {
    "authorized_reporters": ["system", "genesis"],
    "max_staleness_secs": 3600,
    "min_reporters": 1
  }
}
```

### Como agregar un nuevo par de precios
```bash
curl -X POST https://api.testnet.novamoney.io/api/v1/oracle/update \
  -H "Content-Type: application/json" \
  -d '{
    "pair": "SOL/USD",
    "price": 150.0,
    "reporter": "system"
  }'
```

### Como crear un bot de precios (JavaScript)
```javascript
// Bot que actualiza precios cada 60 segundos
async function updatePrices() {
  // Obtener precio real de una API externa (ejemplo: CoinGecko)
  const cgResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum,bitcoin&vs_currencies=usd');
  const prices = await cgResponse.json();

  // Publicar en el oracle de NovaMoney
  await fetch('https://api.testnet.novamoney.io/api/v1/oracle/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pair: 'ETH/USD',
      price: prices.ethereum.usd,
      reporter: 'system',
    }),
  });

  await fetch('https://api.testnet.novamoney.io/api/v1/oracle/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pair: 'BTC/USD',
      price: prices.bitcoin.usd,
      reporter: 'system',
    }),
  });

  console.log('Prices updated:', new Date().toISOString());
}

// Ejecutar cada 60 segundos
setInterval(updatePrices, 60000);
updatePrices();
```

---

## 5. Indexer API (Puerto 8546)

### Que hace
Indexa automaticamente todos los bloques, transacciones, eventos y contratos de la blockchain. Permite buscar eventos de contratos, ver transfers de tokens ERC-20, listar contratos deployados, y ver holders de tokens.

El indexer corre en background cada 2 segundos, indexando nuevos bloques automaticamente.

### Endpoints

#### GET /api/v1/indexer/stats
Estadisticas del indexer.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/stats
```
```json
{
  "success": true,
  "data": {
    "indexed_blocks": 100,
    "indexed_events": 45,
    "indexed_contracts": 3,
    "indexed_transfers": 12,
    "last_indexed_block": 100
  }
}
```

#### GET /api/v1/indexer/events
Buscar eventos con filtros.

```bash
# Todos los eventos recientes
curl https://api.testnet.novamoney.io/api/v1/indexer/events

# Eventos de un contrato especifico
curl "https://api.testnet.novamoney.io/api/v1/indexer/events?address=0xContrato..."

# Eventos en un rango de bloques
curl "https://api.testnet.novamoney.io/api/v1/indexer/events?from_block=10&to_block=50&limit=100"

# Eventos por signature (topic0)
curl "https://api.testnet.novamoney.io/api/v1/indexer/events?event=0xddf252ad..."
```
```json
{
  "success": true,
  "data": [
    {
      "contract_address": "0x1234...",
      "event_signature": "0xddf252ad...",
      "topics": ["0xddf252ad...", "0x000...from", "0x000...to"],
      "data": "0x0000...amount",
      "block_number": 42,
      "transaction_hash": "0xabc...",
      "log_index": 0,
      "timestamp": 1711054800
    }
  ],
  "total": 1
}
```

#### GET /api/v1/indexer/contracts
Listar todos los contratos deployados.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/contracts
```
```json
{
  "success": true,
  "data": [
    {
      "address": "0x5678...",
      "creator": "0xf39f...",
      "creation_tx": "0xabc...",
      "creation_block": 5,
      "event_count": 12,
      "transaction_count": 1
    }
  ],
  "total": 1
}
```

#### GET /api/v1/indexer/contracts/:address
Detalle de un contrato.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/contracts/0x5678...
```

#### GET /api/v1/indexer/contracts/:address/events
Eventos de un contrato especifico.

```bash
curl "https://api.testnet.novamoney.io/api/v1/indexer/contracts/0x5678.../events?limit=50"
```

#### GET /api/v1/indexer/transfers
Buscar transfers ERC-20.

```bash
# Todos los transfers
curl https://api.testnet.novamoney.io/api/v1/indexer/transfers

# Transfers de un token especifico
curl "https://api.testnet.novamoney.io/api/v1/indexer/transfers?token=0xToken..."

# Transfers enviados desde una direccion
curl "https://api.testnet.novamoney.io/api/v1/indexer/transfers?from=0xSender..."

# Transfers recibidos por una direccion
curl "https://api.testnet.novamoney.io/api/v1/indexer/transfers?to=0xReceiver..."
```
```json
{
  "success": true,
  "data": [
    {
      "token_address": "0x5678...",
      "from": "0xf39f...",
      "to": "0x1234...",
      "value": "0x0000...amount",
      "block_number": 42,
      "transaction_hash": "0xabc...",
      "timestamp": 1711054800
    }
  ],
  "total": 1
}
```

#### GET /api/v1/indexer/tokens/:token/transfers
Transfers de un token especifico.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/tokens/0x5678.../transfers
```

#### GET /api/v1/indexer/tokens/:token/holders
Holders (poseedores) de un token.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/tokens/0x5678.../holders
```
```json
{
  "success": true,
  "data": [
    { "address": "0xf39f...", "balance": "0x56bc75e2d63100000" },
    { "address": "0x1234...", "balance": "0xde0b6b3a7640000" }
  ],
  "total": 2
}
```

#### GET /api/v1/indexer/reindex
Forzar re-indexacion completa desde bloque 0.

```bash
curl https://api.testnet.novamoney.io/api/v1/indexer/reindex
```
```json
{
  "success": true,
  "message": "Reindexed 100 blocks: 45 events, 3 contracts, 12 transfers"
}
```

### Como crear un dashboard con el Indexer (JavaScript)
```javascript
async function dashboard() {
  // Stats del indexer
  const stats = await (await fetch('https://api.testnet.novamoney.io/api/v1/indexer/stats')).json();
  console.log(`Indexed: ${stats.data.indexed_blocks} blocks, ${stats.data.indexed_contracts} contracts`);

  // Listar contratos
  const contracts = await (await fetch('https://api.testnet.novamoney.io/api/v1/indexer/contracts')).json();
  for (const c of contracts.data) {
    console.log(`Contract: ${c.address} by ${c.creator} (${c.event_count} events)`);

    // Holders de cada token
    const holders = await (await fetch(`https://api.testnet.novamoney.io/api/v1/indexer/tokens/${c.address}/holders`)).json();
    console.log(`  Holders: ${holders.total}`);
  }

  // Ultimos transfers
  const transfers = await (await fetch('https://api.testnet.novamoney.io/api/v1/indexer/transfers?limit=5')).json();
  for (const t of transfers.data) {
    console.log(`Transfer: ${t.from} -> ${t.to} (${t.value})`);
  }
}

dashboard();
```

---

## Resumen de todas las APIs

| API | Puerto | Base URL | Metodo | Uso principal |
|-----|--------|----------|--------|---------------|
| JSON-RPC | 8545 | `https://rpc.testnet.novamoney.io` | POST | Wallets, ethers.js |
| REST | 8546 | `https://api.testnet.novamoney.io/api/v1/` | GET | Web apps, mobile |
| GraphQL | 8546 | `https://api.testnet.novamoney.io/graphql` | POST (GET para playground) | Queries complejos |
| Oracle | 8546 | `https://api.testnet.novamoney.io/api/v1/oracle/` | GET/POST | Price feeds |
| Indexer | 8546 | `https://api.testnet.novamoney.io/api/v1/indexer/` | GET | Eventos, tokens, holders |

## Como arrancar el nodo con todas las APIs

```bash
# Linux/Mac
./target/release/redcripto \
  --datadir ./data \
  --rpc-port 8545 \
  --p2p-port 30303 \
  --genesis genesis.json \
  --validator-key TU_CLAVE_PRIVADA \
  --block-time 4

# Windows
target\debug\redcripto.exe ^
  --datadir data ^
  --rpc-port 8545 ^
  --p2p-port 30303 ^
  --genesis genesis.json ^
  --validator-key TU_CLAVE_PRIVADA ^
  --block-time 4
```

Al arrancar veras:
```
JSON-RPC server listening on 0.0.0.0:8545
REST API listening on http://0.0.0.0:8546/api/v1/
GraphQL playground at http://0.0.0.0:8546/graphql
Oracle API at http://0.0.0.0:8546/api/v1/oracle/
Indexer API at http://0.0.0.0:8546/api/v1/indexer/
```
