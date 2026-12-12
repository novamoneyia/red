> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# Guia de Operador de Nodo

Esta guia explica como instalar, configurar y operar un nodo RedCripto.

## Requisitos del sistema

### Minimos
- **CPU**: 2 cores
- **RAM**: 4 GB
- **Disco**: 50 GB SSD
- **Red**: 10 Mbps, puerto TCP abierto para P2P

### Recomendados (produccion)
- **CPU**: 4+ cores
- **RAM**: 8+ GB
- **Disco**: 200+ GB NVMe SSD
- **Red**: 100 Mbps, IP publica, puertos 30303 (P2P) y 8545 (RPC) accesibles

## Instalacion

### Compilar desde fuente

```bash
git clone https://github.com/tu-repo/redcripto.git
cd redcripto
cargo build --release
```

El binario estara en `target/release/redcripto`.

### Verificar instalacion

```bash
./target/release/redcripto --help
```

## Configuracion

### Genesis

Cada red necesita un archivo `genesis.json` que define:
- `chain_id`: Identificador unico de la red
- `alloc`: Cuentas pre-fondedas con balances iniciales
- `validators`: Validadores iniciales con su stake
- `gas_limit`: Limite de gas por bloque
- `timestamp`: Timestamp del bloque genesis

Ejemplo para una red de pruebas:

```json
{
    "chain_id": 7575757,
    "timestamp": 1700000000,
    "gas_limit": 30000000,
    "alloc": {
        "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266": {
            "balance": "1000000000000000000000000",
            "nonce": 0
        }
    },
    "validators": [
        {
            "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "stake": "32000000000000000000"
        }
    ]
}
```

**Importante**: Todos los nodos de la misma red deben usar exactamente el mismo `genesis.json`.

### Directorio de datos

El nodo almacena toda la informacion en el directorio `--datadir`:

```
data/
  LOCK
  CURRENT
  MANIFEST-*
  *.sst          # Archivos RocksDB (state, blocks, receipts, etc.)
  LOG
```

**No borrar** este directorio mientras el nodo esta corriendo. Si necesitas reiniciar desde cero, detene el nodo primero y luego borra el directorio.

## Modos de operacion

### Nodo completo (sin validacion)

Solo sincroniza la cadena y sirve RPC:

```bash
./redcripto \
  --datadir ./data \
  --rpc-port 8545 \
  --p2p-port 30303 \
  --genesis genesis.json \
  --bootnode /ip4/IP_BOOTNODE/tcp/30303/p2p/PEER_ID
```

### Nodo validador

Produce bloques y participa en el consenso:

```bash
./redcripto \
  --datadir ./data \
  --rpc-port 8545 \
  --p2p-port 30303 \
  --genesis genesis.json \
  --validator-key TU_CLAVE_PRIVADA_HEX \
  --block-time 12 \
  --bootnode /ip4/IP_BOOTNODE/tcp/30303/p2p/PEER_ID
```

## Parametros CLI

| Parametro | Default | Descripcion |
|-----------|---------|-------------|
| `--datadir` | `./data` | Directorio de almacenamiento |
| `--rpc-port` | `8545` | Puerto para JSON-RPC |
| `--p2p-port` | `30303` | Puerto para comunicacion P2P |
| `--validator-key` | (ninguno) | Clave privada hex del validador |
| `--genesis` | `genesis.json` | Ruta al archivo genesis |
| `--block-time` | `12` | Segundos entre bloques |
| `--bootnode` | (ninguno) | Multiaddress del bootnode (repetible) |

## Sincronizacion

### Primer inicio

Cuando el nodo inicia por primera vez:
1. Lee el `genesis.json` y crea el bloque 0
2. Inicializa las cuentas pre-fondeadas
3. Espera conexion con peers

### Sincronizacion con la red

Cuando se conecta a un peer:
1. Intercambia mensajes de status (chain_id, head block)
2. Si esta atrasado, solicita bloques en lotes de 64
3. Importa y ejecuta cada bloque secuencialmente
4. Cuando alcanza al head de la red, empieza a recibir bloques nuevos via gossip

### Verificar estado de sync

```bash
# Ver block number actual
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

## Monitoreo

### Logs

Los logs se controlan con la variable `RUST_LOG`:

```bash
# Solo info (default)
RUST_LOG=info ./redcripto ...

# Debug (verbose)
RUST_LOG=debug ./redcripto ...

# Solo errores
RUST_LOG=error ./redcripto ...

# Filtrar por modulo
RUST_LOG=redcripto=debug,libp2p=warn ./redcripto ...
```

### Metricas Prometheus

El nodo expone metricas en formato Prometheus. Metricas disponibles:
- Bloques producidos / importados
- Transacciones procesadas
- Gas usado
- Peers conectados
- Latencia de ejecucion

### Verificar salud del nodo

```bash
# Verificar que responde
curl -s https://rpc.testnet.novamoney.io \
  -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"web3_clientVersion","params":[],"id":1}'

# Verificar peers
curl -s https://rpc.testnet.novamoney.io \
  -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}'
```

## Seguridad

### RPC

- **No exponer** el puerto RPC (8545) a internet sin proteccion
- Usar un reverse proxy (nginx) con rate limiting
- Considerar autenticacion si el RPC es publico

### Claves

- **Nunca** compartir la clave privada del validador
- Almacenar la clave en un archivo con permisos restrictivos (`chmod 600`)
- Considerar un HSM (Hardware Security Module) para produccion

### Firewall

```bash
# Solo permitir P2P desde cualquier IP
ufw allow 30303/tcp

# Solo permitir RPC desde localhost
ufw allow from 127.0.0.1 to any port 8545
```

## Backup y restauracion

### Backup

```bash
# Detener el nodo primero
kill $(pgrep redcripto)

# Copiar el directorio de datos
cp -r ./data ./data_backup_$(date +%Y%m%d)
```

### Restauracion

```bash
# Detener el nodo
kill $(pgrep redcripto)

# Restaurar
rm -rf ./data
cp -r ./data_backup_20240101 ./data

# Reiniciar
./redcripto --datadir ./data ...
```

## Troubleshooting

### El nodo no produce bloques
- Verificar que `--validator-key` esta configurado
- Verificar que la direccion del validador esta en `genesis.json` > `validators`
- Verificar que el stake es >= 32 NVM

### No se conecta a peers
- Verificar que el puerto P2P (30303) esta abierto
- Verificar que el `--bootnode` es correcto
- Verificar que ambos nodos usan el mismo `genesis.json`

### RPC no responde
- Verificar que el puerto RPC (8545) esta correcto
- Verificar que no hay firewall bloqueando
- Verificar los logs del nodo

### Estado corrupto
- Detener el nodo
- Borrar el directorio de datos: `rm -rf ./data`
- Reiniciar — el nodo se sincronizara desde cero
