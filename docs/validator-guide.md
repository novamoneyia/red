> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# Guia de Validador - NovaMoney (NVM)

Como configurar y operar un nodo validador en la red NovaMoney.

## Requisitos para ser validador

- Minimo **32 NVM** para hacer stake
- Nodo corriendo 24/7 con buena conectividad
- Clave privada secp256k1 segura
- Maximo **100 validadores** en la red (Phase 1)

### Hardware recomendado

| Requisito | Minimo | Recomendado |
|-----------|--------|-------------|
| CPU | 2 cores | 4 cores |
| RAM | 4 GB | 8 GB |
| Disco | 50 GB SSD | 100 GB NVMe |
| OS | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS |
| Red | 100 Mbps | 1 Gbps |
| Puertos | 30303 (P2P) | 30303 + 8545 (RPC) |

## Paso 1: Generar clave de validador

```bash
cargo run -p redcripto-keygen
```

Salida ejemplo:
```
NovaMoney Key Generator
=======================
Private key: 0xREDACTED_PRIVATE_KEY
Address:     0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

GUARDA LA CLAVE PRIVADA EN UN LUGAR SEGURO.
```

**Guarda la clave privada**. Si la pierdes, pierdes acceso al validador y sus fondos.

## Paso 2: Hacer stake (hacerse validador)

### Opcion A: Staking on-chain (recomendado)

Enviar 32+ NVM al contrato de staking desde MetaMask o cualquier wallet:

**Contrato de staking**: `0x0000000000000000000000000000000000000100`

1. Abre MetaMask conectado a la red NovaMoney
   - RPC URL: `https://rpc.testnet.novamoney.io`
   - Chain ID: `7575757`
   - Symbol: `NVM`
2. Envia **32 NVM** (o mas) a la direccion del contrato: `0x0000000000000000000000000000000000000100`
3. La transaccion se confirma en el siguiente bloque
4. Tu stake se activa en la siguiente **epoch boundary** (cada 32 bloques, ~2 minutos)

Tambien puedes usar ethers.js:
```javascript
const { ethers } = require('ethers');
const provider = new ethers.JsonRpcProvider('https://rpc.testnet.novamoney.io');
const wallet = new ethers.Wallet('tu_clave_privada', provider);

const tx = await wallet.sendTransaction({
    to: '0x0000000000000000000000000000000000000100',
    value: ethers.parseEther('32'),  // 32 NVM minimo
    gasLimit: 100000,
    gasPrice: ethers.parseUnits('20', 'gwei'),
});
const receipt = await tx.wait();
console.log('Stake confirmado en bloque:', receipt.blockNumber);
```

### Opcion B: Registro en genesis (nueva red)

Para una nueva red, agrega tu direccion al `genesis.json`:

```json
{
    "validators": [
        {
            "address": "0xTU_DIRECCION",
            "stake": "32000000000000000000"
        }
    ],
    "alloc": {
        "0xTU_DIRECCION": {
            "balance": "100000000000000000000000",
            "nonce": 0
        }
    }
}
```

## Paso 3: Iniciar el nodo validador

### En VPS (produccion con systemd)

```bash
# 1. Instalar (si no lo has hecho)
git clone https://github.com/SucrePro/redcripto.git
cd redcripto
cargo build --release

# 2. Copiar binario
cp target/release/redcripto /home/novamoney/node/novamoney

# 3. Configurar clave (SIN el prefijo 0x)
echo 'TU_CLAVE_PRIVADA_SIN_0x' > /home/novamoney/node/config/validator.key
chmod 600 /home/novamoney/node/config/validator.key

# 4. Iniciar con systemd
systemctl start novamoney
systemctl enable novamoney

# 5. Ver logs
journalctl -u novamoney -f
```

### Ejecucion manual (desarrollo/testing)

```bash
./redcripto \
  --datadir ./data \
  --rpc-port 8545 \
  --p2p-port 30303 \
  --validator-key TU_CLAVE_PRIVADA_SIN_0x \
  --genesis genesis.json \
  --block-time 4
```

### Conectar a un nodo existente (bootnode)

```bash
./redcripto \
  --datadir ./data \
  --rpc-port 8545 \
  --p2p-port 30303 \
  --validator-key-file /etc/novamoney/keys/val_external.key \
  --genesis genesis.json \
  --block-time 4 \
  --node-key-path /home/novamoney/node/keys/val_external.key \
  --bootnode /ip4/<BOOTNODE_IP>/tcp/30303/p2p/12D3KooWHrg2iyigu7ahCAqRrJfNeXi4PVb2UcFncGx3krSo8b18
```

> ⚠️ El `bootnode` DEBE incluir `/p2p/<peer_id>` al final. Sin el peer_id,
> libp2p disca al puerto pero `net_peerCount` se queda en `0x0` permanentemente
> — es el síntoma #1 de "validador no produce" en operaciones.
>
> El peer_id de val1 (productivo) es `12D3KooWHrg2iyigu7ahCAqRrJfNeXi4PVb2UcFncGx3krSo8b18`.
> Para tu propio validador, léelo del log de arranque (`Local peer ID: 12D3Koo...`)
> y compártelo con cualquier otro nodo que vaya a bootnodearte.

El nodo mostrara:
```
INFO redcripto::builder: Validator address: 0xf39f...2266
INFO redcripto_rpc::server: JSON-RPC server listening on 0.0.0.0:8545
INFO redcripto::builder: Starting block production loop...
INFO redcripto::chain_loop: Block reward: 500000000000000000 wei (base=500000000000000000, fees=0, supply=.../210000000000000000000000000)
```

## Contrato de Staking

### Direccion
`0x0000000000000000000000000000000000000100`

### Funciones disponibles

| Funcion | Como llamar | Descripcion |
|---------|-------------|-------------|
| **deposit()** | Enviar NVM al contrato (sin data) | Hacer stake, minimo 32 NVM |
| **requestUnstake()** | Selector `0x2a3a2b4c` | Iniciar salida del validador |
| **completeUnstake()** | Selector `0x4e71d92d` | Retirar NVM despues del cooldown |
| **getValidators()** | Selector `0xb7ab4db5` (eth_call) | Ver lista de validadores |
| **getStake(address)** | Selector `0x96531623` (eth_call) | Ver stake de una direccion |

### Verificar tu stake via RPC

```bash
# Ver todos los validadores
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_call","params":[{"to":"0x0000000000000000000000000000000000000100","data":"0xb7ab4db5"},"latest"],"id":1}'

# Ver tu stake especifico (reemplaza TU_DIRECCION sin 0x, con padding a 32 bytes)
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_call","params":[{"to":"0x0000000000000000000000000000000000000100","data":"0x96531623000000000000000000000000TU_DIRECCION"},"latest"],"id":1}'
```

## Tokenomics NVM

### Supply

| Parametro | Valor |
|-----------|-------|
| **Max Supply** | **210,000,000 NVM** |
| Genesis allocation | 10,000,000 NVM (4.76%) |
| Disponible para minado | 200,000,000 NVM (95.24%) |
| **Tiempo hasta max supply** | **~50.7 anios** |

### Genesis Distribution

| Cuenta | NVM | Proposito |
|--------|-----|-----------|
| Validator 1 | 4,000,000 | Operador principal |
| Validator 2 | 2,000,000 | Segundo validador |
| Faucet | 2,500,000 | Distribucion a usuarios |
| Team | 1,000,000 | Desarrollo |
| Reserve | 500,000 | Cold storage |
| **Total** | **10,000,000** | |

### Recompensas (red Cosmos, emision activa desde 2026-11-04)

La emision **no es fija por bloque ni tiene halving**: el modulo `x/inflation` acuna una vez al dia y la cantidad **baja ~2% cada año** (curva exponencial continua) hasta converger al tope de **210M NVM** sin superarlo. Parametros on-chain (propuesta de gobernanza #2): `a = 11826000`, `r = 0.019710868257983878`, `c = 0`; emision diaria = `a·(1−r)^año / 3 / 365`.

| Año | Emision diaria | Emision anual |
|-----|----------------|---------------|
| 1 (nov 2026) | 10,800 NVM | ~3,942,000 NVM |
| 2 | ~10,587 NVM | ~3,864,000 NVM |
| 5 | ~9,973 NVM | ~3,640,000 NVM |
| 10 | ~9,028 NVM | ~3,295,000 NVM |
| 20 | ~7,399 NVM | ~2,701,000 NVM |
| 50 | ~4,072 NVM | ~1,486,000 NVM |

La mitad del suministro que falta por emitir sale en ~35 años; el resto se emite cada vez mas despacio.

| Concepto | Valor |
|----------|-------|
| **Destino de la emision** | 100% recompensas de staking, menos 2% de *community tax* |
| **Reparto** | Proporcional al stake (poder de voto) de cada validador; la comision del validador sale de lo que reciben sus delegadores |
| **Transaction fees** | Se suman a las recompensas de staking |
| **Block time** | ~3.4 s (~25,600 bloques/dia) |

Al acercarse a los 210M, la emision tiende a cero y las fees pasan a ser el ingreso principal.

### Como ver tus rewards

**1. Recompensas pendientes (API REST)**
```bash
curl -s https://api.testnet.novamoney.io/cosmos/distribution/v1beta1/delegators/<evmos1...>/rewards
```
Las recompensas se acumulan en el modulo de distribucion; **no** aparecen en MetaMask hasta reclamarlas:
```bash
evmosd tx distribution withdraw-rewards <evmosvaloper1...> --commission --from validator --chain-id novamoney_7575757-1
```

**2. Explorador**
`https://scan.testnet.novamoney.io/#/network` muestra la emision diaria actual, la curva y el APR de staking en vivo.

**3. Via RPC**
```bash
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xTU_DIRECCION","latest"],"id":1}'
```

**4. Via Explorer**
Abre https://explorer.testnet.novamoney.io y busca tu direccion.

**5. Supply total actual**
```bash
# Leer slot 10 del contrato de staking = total supply emitido
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getStorageAt","params":["0x0000000000000000000000000000000000000100","0xa","latest"],"id":1}'
```

## Slashing (penalizaciones)

### Que causa slashing

- **Double-sign**: Proponer dos bloques diferentes para la misma altura
- **Double-vote**: Atestar a dos bloques diferentes para la misma altura

### Consecuencias

1. **10% del stake** se pierde (reduccion de balance on-chain)
2. El validador queda **marcado como slashed**
3. No puede proponer ni atestar bloques hasta que sea rehabilitado

### Como evitar slashing

- **Nunca** ejecutar dos nodos validadores con la misma clave
- Asegurarse de que el nodo no tiene problemas de tiempo (NTP sincronizado)
- No manipular manualmente la base de datos del nodo
- Antes de migrar a otro servidor, **detener completamente** el nodo anterior

## Dejar de ser validador (Unstaking)

### Paso 1: Solicitar unstake
Enviar transaccion al contrato de staking con selector `requestUnstake()`:

```javascript
const tx = await wallet.sendTransaction({
    to: '0x0000000000000000000000000000000000000100',
    data: '0x2a3a2b4c',  // requestUnstake()
    gasLimit: 50000,
    gasPrice: ethers.parseUnits('20', 'gwei'),
});
```

### Paso 2: Esperar cooldown
- Cooldown: **256 bloques** (~17 minutos con block time de 4s)
- Durante el cooldown, tu stake sigue bloqueado
- Tu nodo deja de producir bloques en la siguiente epoch

### Paso 3: Retirar fondos
Despues del cooldown, enviar `completeUnstake()`:

```javascript
const tx = await wallet.sendTransaction({
    to: '0x0000000000000000000000000000000000000100',
    data: '0x4e71d92d',  // completeUnstake()
    gasLimit: 100000,
    gasPrice: ethers.parseUnits('20', 'gwei'),
});
```

Tus NVM se devuelven a tu wallet.

## Attestations y finality

Como validador, tu nodo automaticamente:

1. **Produce bloques** cuando es tu turno (rotacion determinista)
2. **Envia attestations** (votos) para bloques que recibe
3. **Participa en finality**: 2/3+ de validadores atestan = justified, dos consecutivos = finalized

Los bloques finalizados **no se pueden revertir** — es la garantia mas fuerte de la red.

## Monitoreo del validador

### Verificar que el nodo esta corriendo
```bash
systemctl status novamoney
```

### Verificar block production en logs
```bash
journalctl -u novamoney --since "1 hour ago" | grep "Produced block" | tail -5
```
```
INFO redcripto::chain_loop: Produced block #42 hash=0x... txs=3
INFO redcripto::chain_loop: Block reward: 500000000000000000 wei
```

### Verificar peers conectados
```bash
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}'
```

Si `peerCount` es 0, el validador esta produciendo bloques pero no tiene peers conectados.

### Verificar bloque actual
```bash
curl -s -X POST https://rpc.testnet.novamoney.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

### Monitoreo con Grafana
Dashboard de monitoring disponible en https://grafana.testnet.novamoney.io con metricas de CPU, RAM, disco, y red.

### Verificar salud de la API
```bash
curl -s https://api.testnet.novamoney.io/api/v1/health
```

## Mantenimiento

### Actualizar el nodo
```bash
# 1. Detener el nodo
systemctl stop novamoney

# 2. Actualizar codigo
cd /home/novamoney/node/src
git pull
cargo build --release

# 3. Copiar nuevo binario
cp target/release/redcripto /home/novamoney/node/novamoney

# 4. Reiniciar
systemctl start novamoney

# 5. Verificar
systemctl status novamoney
journalctl -u novamoney -f
```

El nodo se sincronizara automaticamente con los bloques perdidos.

### Migrar a otro servidor

1. Detener el nodo en el servidor viejo: `systemctl stop novamoney`
2. Copiar `genesis.json` y la clave privada al nuevo servidor
3. **No copiar** el directorio de datos — dejar que se sincronice
4. Iniciar el nodo en el nuevo servidor
5. **Verificar** que el nodo viejo esta completamente detenido (evitar double-sign = slashing)

### Rotacion de claves

1. Llamar `requestUnstake()` con la clave actual
2. Esperar cooldown (256 bloques, ~17 min)
3. Llamar `completeUnstake()` para recuperar fondos
4. Generar nueva clave con `redcripto-keygen`
5. Enviar stake al contrato con la nueva cuenta
6. Iniciar nodo con la nueva clave

## URLs de produccion

| Servicio | URL |
|----------|-----|
| Landing | https://testnet.novamoney.io |
| Whitepaper | https://testnet.novamoney.io/whitepaper.html |
| API Docs | https://testnet.novamoney.io/api-docs.html |
| Explorer | https://explorer.testnet.novamoney.io |
| JSON-RPC | https://rpc.testnet.novamoney.io |
| APIs | https://api.testnet.novamoney.io |
| Grafana | https://grafana.testnet.novamoney.io |
| GitHub | https://github.com/SucrePro/redcripto |
