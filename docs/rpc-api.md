> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# API JSON-RPC

RedCripto expone una API JSON-RPC compatible con Ethereum en el puerto configurado (default: 8545).

## Formato de request

```bash
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"METHOD","params":[PARAMS],"id":1}'
```

## Namespace: eth

### eth_chainId

Retorna el chain ID de la red.

```bash
# Request
{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x73A04D"}  // 7575757
```

### eth_blockNumber

Retorna el numero del ultimo bloque.

```bash
# Request
{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0xa"}  // 10
```

### eth_gasPrice

Retorna el gas price actual en wei.

```bash
# Request
{"jsonrpc":"2.0","method":"eth_gasPrice","params":[],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x4a817c800"}  // 20 Gwei
```

### eth_getBalance

Retorna el balance de una cuenta en wei.

**Parametros:**
1. `address` (string) - Direccion Ethereum (20 bytes)
2. `block` (string, opcional) - "latest" o numero hex

```bash
# Request
{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266","latest"],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x21e19e0c9bab2400000"}  // 10000 ETH
```

### eth_getTransactionCount

Retorna el nonce (numero de transacciones enviadas) de una cuenta.

**Parametros:**
1. `address` (string)
2. `block` (string, opcional)

```bash
# Request
{"jsonrpc":"2.0","method":"eth_getTransactionCount","params":["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266","latest"],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x5"}  // 5 txs enviadas
```

### eth_getCode

Retorna el bytecode de un contrato.

**Parametros:**
1. `address` (string) - Direccion del contrato
2. `block` (string, opcional)

```bash
# Request
{"jsonrpc":"2.0","method":"eth_getCode","params":["0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512","latest"],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x6080604052..."}
```

Retorna `"0x"` si la direccion no es un contrato.

### eth_sendRawTransaction

Envia una transaccion firmada a la red.

**Parametros:**
1. `data` (string) - Transaccion RLP-encoded en hex

Soporta:
- **Legacy (type 0)**: RLP([nonce, gasPrice, gasLimit, to, value, data, v, r, s])
- **EIP-1559 (type 2)**: 0x02 || RLP([chainId, nonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit, to, value, data, accessList, v, r, s])

```bash
# Request
{"jsonrpc":"2.0","method":"eth_sendRawTransaction","params":["0x02f876..."],"id":1}

# Response (tx hash)
{"jsonrpc":"2.0","id":1,"result":"0x8ebaec9b2d785988..."}
```

**Validaciones:**
- Chain ID debe coincidir con la red
- Nonce debe ser >= nonce actual del sender
- Balance del sender debe cubrir value + gas * gasPrice

### eth_call

Ejecuta una llamada read-only al EVM (no modifica estado).

**Parametros:**
1. `transaction` (object):
   - `from` (string, opcional) - Direccion del caller
   - `to` (string) - Direccion del contrato
   - `gas` (string, opcional) - Gas limit
   - `gasPrice` (string, opcional)
   - `value` (string, opcional) - Wei a enviar
   - `data` (string, opcional) - Calldata (ABI-encoded)
2. `block` (string, opcional)

```bash
# Request - llamar balanceOf en un ERC-20
{"jsonrpc":"2.0","method":"eth_call","params":[{
  "to": "0xContrato",
  "data": "0x70a08231000000000000000000000000DireccionUsuario"
},"latest"],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x0000...000a"}  // 10 tokens
```

### eth_estimateGas

Estima el gas necesario para una transaccion.

**Parametros:** Mismo formato que `eth_call`.

```bash
# Request
{"jsonrpc":"2.0","method":"eth_estimateGas","params":[{
  "from": "0xSender",
  "to": "0xRecipient",
  "value": "0xde0b6b3a7640000"
}],"id":1}

# Response
{"jsonrpc":"2.0","id":1,"result":"0x5208"}  // 21000
```

### eth_getTransactionByHash

Retorna los detalles de una transaccion.

**Parametros:**
1. `hash` (string) - Hash de la transaccion

```bash
# Request
{"jsonrpc":"2.0","method":"eth_getTransactionByHash","params":["0x8ebaec9b..."],"id":1}

# Response
{
  "jsonrpc":"2.0","id":1,
  "result": {
    "hash": "0x8ebaec9b...",
    "nonce": "0x0",
    "blockHash": "0xabc...",
    "blockNumber": "0x5",
    "transactionIndex": "0x0",
    "from": "0xf39F...",
    "to": "0x7099...",
    "value": "0xde0b6b3a7640000",
    "gas": "0x5208",
    "gasPrice": "0x4a817c800",
    "input": "0x",
    "v": "0xa95",
    "r": "0x661d...",
    "s": "0x1a66...",
    "chainId": "0x73A04D"
  }
}
```

Retorna `null` si la transaccion no existe.

### eth_getTransactionReceipt

Retorna el receipt de una transaccion minada.

**Parametros:**
1. `hash` (string)

```bash
# Response
{
  "transactionHash": "0x8eb...",
  "blockHash": "0xabc...",
  "blockNumber": "0x5",
  "transactionIndex": "0x0",
  "from": "0xf39F...",
  "to": "0x7099...",
  "contractAddress": null,
  "gasUsed": "0x5208",
  "cumulativeGasUsed": "0x5208",
  "status": "0x1",
  "logs": []
}
```

- `status`: `"0x1"` = success, `"0x0"` = revert
- `contractAddress`: Solo presente si la tx creo un contrato
- `logs`: Array de logs emitidos por el contrato

### eth_getBlockByNumber

Retorna la informacion de un bloque.

**Parametros:**
1. `number` (string) - Numero hex o "latest"
2. `fullTransactions` (bool) - Si incluir txs completas o solo hashes

```bash
# Request
{"jsonrpc":"2.0","method":"eth_getBlockByNumber","params":["latest",false],"id":1}

# Response
{
  "number": "0xa",
  "hash": "0xabc...",
  "parentHash": "0xdef...",
  "miner": "0xf39F...",
  "stateRoot": "0x...",
  "transactionsRoot": "0x...",
  "receiptsRoot": "0x...",
  "gasLimit": "0x1c9c380",
  "gasUsed": "0xa410",
  "timestamp": "0x65a1b2c3",
  "transactions": ["0x8eb...", "0x9fc..."],
  "difficulty": "0x0",
  "totalDifficulty": "0x0",
  "baseFeePerGas": "0x4a817c800",
  "nonce": "0x0000000000000000"
}
```

## Namespace: net

### net_version

Retorna el network ID (chain ID como string decimal).

```bash
{"jsonrpc":"2.0","method":"net_version","params":[],"id":1}
# → {"result":"7575757"}
```

### net_listening

Retorna si el nodo esta aceptando conexiones P2P.

```bash
{"jsonrpc":"2.0","method":"net_listening","params":[],"id":1}
# → {"result":true}
```

### net_peerCount

Retorna el numero de peers conectados.

```bash
{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}
# → {"result":"0x3"}  // 3 peers
```

## Namespace: web3

### web3_clientVersion

Retorna la version del cliente.

```bash
{"jsonrpc":"2.0","method":"web3_clientVersion","params":[],"id":1}
# → {"result":"RedCripto/v0.1.0"}
```

## Uso con ethers.js

```javascript
import { JsonRpcProvider, Wallet, parseEther } from "ethers";

const provider = new JsonRpcProvider("http://127.0.0.1:8545");
const wallet = new Wallet("0xREDACTED_PRIVATE_KEY", provider);

// Enviar ETH
const tx = await wallet.sendTransaction({
    to: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    value: parseEther("1.0"),
});
console.log("TX hash:", tx.hash);

// Esperar confirmacion
const receipt = await tx.wait();
console.log("Status:", receipt.status);  // 1 = success
```

## Uso con MetaMask

1. Abrir MetaMask > Settings > Networks > Add Network
2. Configurar:
   - Network Name: `RedCripto`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `7575757`
   - Currency Symbol: `NVM` (NovaMoney)
3. Importar cuenta con clave privada

## Codigos de error

| Codigo | Significado |
|--------|-------------|
| `-32603` | Error interno (decode fallido, balance insuficiente, nonce incorrecto) |
| `-32600` | Request invalido |
| `-32601` | Metodo no encontrado |
| `-32602` | Parametros invalidos |
