# Plan de Seguridad Técnico — NovaMoney

**Objetivo del documento:** eliminar el punto único de compromiso más grave de la red — **las dos claves de validador viven en texto plano (0600) en el mismo VPS** — migrando la firma de consenso a un **remote signer (tmkms)**. Hoy, `root` en el VPS = robo de ambas claves = control total de la cadena. Con tmkms, comprometer el nodo **ya no** entrega la clave.

**Versión:** 1.0 — 2026-08-08 · **Responsable:** Daniel · **Complementa:** [iso27001/GESTION-RIESGOS.md](iso27001/GESTION-RIESGOS.md) (R-01, R-03) y el reporte Cyber Neo (`~/Desktop/cyber-neo-report-*`).

> ⚠️ **ADVERTENCIA DE DOBLE-FIRMA.** Toda operación con claves de validador arriesga un **tombstone permanente + slashing** si la misma clave firma dos bloques distintos a la misma altura. Cada paso de este plan está diseñado para que **exista un único firmante activo en todo momento**. No improvises el orden. Prueba primero en val2 (menos crítico).

---

## 1. Estado actual verificado (2026-08-08)

| Parámetro | Valor |
|---|---|
| Tipo de clave de consenso | **ed25519** (`tendermint/PubKeyEd25519`) → compatible con tmkms softsign **y** YubiHSM2 |
| chain-id | `novamoney_7575757-1` |
| Nodo | evmosd v20.0.0 · CometBFT **v0.38.12** · cosmos-sdk 0.50.9-evmos |
| Privval actual | basado en archivo (`priv_validator_laddr = ""`) |
| Clave val1 | `/root/.novamoney-cosmos/config/priv_validator_key.json` (0600) |
| Clave val2 | `/root/.novamoney-cosmos-val2/config/priv_validator_key.json` (0600) |
| **Ambas en el mismo VPS** | **Sí** (VPS de producción) — el riesgo a eliminar |
| Estado de firma | `data/priv_validator_state.json` (altura ~1.834.040) |
| Host | 4 vCPU / 7.8 GiB RAM |

**Riesgo que ataca este plan:** compromiso único (root en el VPS o credenciales del operador) → ambas claves → toma de consenso. Ver análisis de probabilidad completo (sesión 2026-08-08).

---

## 2. Principio de diseño

```
ANTES (hoy):
  [ VPS Contabo ] ── evmosd val1 ──> firma con priv_validator_key.json (en disco)
                 └── evmosd val2 ──> firma con priv_validator_key.json (en disco)
  root en el VPS  =  ambas claves  =  control total

DESPUÉS (objetivo):
  [ Host firmante A ] tmkms(val1) ──WireGuard──> evmosd val1 (SIN clave en disco)
  [ Host firmante B ] tmkms(val2) ──WireGuard──> evmosd val2 (SIN clave en disco)
  root en el nodo  ≠  la clave (vive en el host firmante / HSM)
```

El nodo deja de tener la clave: solo abre un socket privval y **pide firmas** a tmkms por un canal cifrado. La clave nunca sale del firmante (softsign) o del chip (HSM).

---

## 3. Fases (incremental, de menor a mayor garantía)

| Fase | Qué | Garantía | Coste | Cuándo |
|---|---|---|---|---|
| **0 — Interina** | tmkms softsign en el **mismo VPS**, bajo usuario dedicado no-root + systemd hardened | Baja (root aún puede leer la key file de tmkms) — solo valida el mecanismo | $0 | Opcional, días |
| **1 — Objetivo (softsign remoto)** | tmkms softsign en un **host firmante separado** (otro proveedor/región) por validador, vía WireGuard | **Alta** — root en el nodo ya no da la clave | ~$5–10/mes/VM | **Meta principal** |
| **2 — HSM** | YubiHSM2 en el host firmante; la clave nunca es extraíble | Máxima — ni root en el firmante extrae la clave | ~$650 hardware | Cuando NVM tenga valor real |

> **Recomendación:** salta la Fase 0 si ya puedes levantar una VM pequeña. La Fase 1 es la que de verdad rompe el "un servidor = todo". La Fase 0 solo sirve para practicar el procedimiento sin gastar.

Este plan detalla **Fase 1** (softsign remoto) — la de mayor impacto/coste. La Fase 2 es un cambio de `provider` en la config (sección 9).

---

## 4. Arquitectura objetivo (Fase 1)

- **1 host firmante por validador** (ideal). Si el presupuesto obliga a uno solo, puede firmar para ambos chains, pero vuelve a ser un punto único — documentar como deuda.
- **WireGuard** entre nodo y firmante: el enlace privval va cifrado y el firmante **no expone puertos** a internet (solo el peer WireGuard del nodo).
- **Doble cifrado**: WireGuard (capa de red) + Secret Connection de tmkms (capa de aplicación, autentica al nodo por su clave).
- El firmante corre **solo tmkms** (superficie mínima), SSH key-only, ufw deny-incoming salvo el puerto WireGuard.

```
            WireGuard (udp/51820)              privval TCP (26659) sobre el túnel
[ firmante-val2 ] 10.10.0.2  <───────────────>  10.10.0.1 [ VPS: evmosd val2 ]
   tmkms                                             priv_validator_laddr = tcp://10.10.0.1:26659
   softsign key (val2)                               (SIN priv_validator_key.json en el nodo)
   state file (anti doble-firma)
```

**Dirección de conexión (importante):** el **nodo escucha** en `priv_validator_laddr` y **tmkms marca** hacia él. No al revés.

---

## 5. Requisitos previos

- [ ] VM firmante (Fase 1): 1 vCPU / 1 GiB RAM basta. Proveedor/región **distinto** a Contabo (Hetzner, otra región GCP, etc.).
- [ ] Rust toolchain en el firmante (`rustup`) para compilar tmkms, o binario oficial.
- [ ] **tmkms ≥ 0.13** (soporte del protocolo privval de CometBFT 0.34/0.37/0.38). ⚠️ **Verificar en las release notes de tmkms** que la versión elegida soporta CometBFT 0.38 antes de producción.
- [ ] WireGuard en nodo y firmante.
- [ ] Ventana de mantenimiento (la cadena es 2-de-2: reiniciar val2 la detiene ~segundos; aceptable en testnet).
- [ ] Backup **cifrado y offline** de `priv_validator_key.json` de val2 (ya lo tienes en el backup GPG diario — confírmalo antes de empezar).

---

## 6. Procedimiento de migración — PILOTO en val2

> Orden diseñado para que **nunca** haya dos firmantes activos. Ejecuta paso a paso; no continúes si un paso falla.

### 6.1 Preparar el host firmante

```bash
# En firmante-val2 (Debian/Ubuntu)
adduser --system --group --home /var/lib/tmkms tmkms
apt-get update && apt-get install -y build-essential pkg-config libusb-1.0-0-dev
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"

# Compilar tmkms con softsign (Fase 1). Para HSM: --features=yubihsm
cargo install tmkms --features=softsign --version '>=0.13'

# Inicializar árbol de config
tmkms init /etc/tmkms
mkdir -p /etc/tmkms/secrets /etc/tmkms/state
chown -R tmkms:tmkms /etc/tmkms
chmod 700 /etc/tmkms/secrets
```

### 6.2 WireGuard nodo ↔ firmante

```bash
# Ejemplo mínimo. Nodo = 10.10.0.1, firmante = 10.10.0.2
# --- en ambos: apt-get install -y wireguard ; wg genkey | tee privkey | wg pubkey > pubkey ---
# /etc/wireguard/wg-signer.conf (NODO / VPS)
[Interface]
Address = 10.10.0.1/24
ListenPort = 51820
PrivateKey = <priv-nodo>
[Peer]
PublicKey = <pub-firmante>
AllowedIPs = 10.10.0.2/32
# (firmante marca al nodo; añade Endpoint del nodo en el lado firmante)

# Levantar en ambos: systemctl enable --now wg-quick@wg-signer
# ufw: permitir 51820/udp SOLO desde la IP pública del otro extremo.
```

### 6.3 Exportar la clave de val2 a tmkms (softsign)

```bash
# 1) Copia SEGURA (scp sobre WireGuard o cifrada) del key file de val2 al firmante:
#    /root/.novamoney-cosmos-val2/config/priv_validator_key.json  ->  firmante:/tmp/val2.json
# 2) En el firmante, importar al formato tmkms softsign:
sudo -u tmkms tmkms softsign import /tmp/val2.json /etc/tmkms/secrets/val2-consensus.key
shred -u /tmp/val2.json           # borrar la copia temporal en claro
chmod 600 /etc/tmkms/secrets/val2-consensus.key
```

### 6.4 Sembrar el estado anti doble-firma (CRÍTICO)

```bash
# Toma la última altura firmada por val2 (del nodo):
#   jq -c '{height,round,step}' /root/.novamoney-cosmos-val2/data/priv_validator_state.json
# Crea el state de tmkms con una altura >= a esa (evita que tmkms firme una altura ya firmada):
cat > /etc/tmkms/state/novamoney_7575757-1-val2.json <<'EOF'
{"height":"1834100","round":"0","step":0,"block_id":null}
EOF
chown tmkms:tmkms /etc/tmkms/state/novamoney_7575757-1-val2.json
# NOTA: usa una altura ligeramente por ENCIMA de la última firmada real al momento del corte.
```

### 6.5 Configurar `/etc/tmkms/tmkms.toml`

```toml
[[chain]]
id = "novamoney_7575757-1"
key_format = { type = "bech32", account_key_prefix = "evmospub", consensus_key_prefix = "evmosvalconspub" }
state_file = "/etc/tmkms/state/novamoney_7575757-1-val2.json"
# ⚠️ Ajusta los prefijos bech32 al prefijo real de la cadena (verifica con `evmosd debug` /
#    la config de la cadena). Afecta solo el display/parseo, no la firma ed25519.

[[validator]]
chain_id = "novamoney_7575757-1"
addr = "tcp://10.10.0.1:26659"     # el nodo (por WireGuard)
secret_key = "/etc/tmkms/secrets/kms-identity.key"   # tmkms lo genera al primer arranque si no existe
protocol_version = "v0.34"         # CometBFT 0.34/0.37/0.38 — VERIFICAR con la versión de tmkms
reconnect = true

[[providers.softsign]]
chain_ids = ["novamoney_7575757-1"]
key_type = "consensus"
path = "/etc/tmkms/secrets/val2-consensus.key"
```

### 6.6 Systemd para tmkms (firmante)

```ini
# /etc/systemd/system/tmkms.service
[Unit]
Description=tmkms remote signer (val2)
After=network-online.target wg-quick@wg-signer.service
Wants=network-online.target
[Service]
User=tmkms
Group=tmkms
ExecStart=/root/.cargo/bin/tmkms start -c /etc/tmkms/tmkms.toml
Restart=on-failure
RestartSec=3
# Hardening
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/etc/tmkms/state
[Install]
WantedBy=multi-user.target
```

### 6.7 El corte (orden estricto — un solo firmante)

```bash
# 1) DETENER val2 (deja de firmar con la key local)
ssh vps 'systemctl stop novamoney-cosmos-val2'

# 2) Configurar el nodo para usar el remote signer
ssh vps 'sed -i "s|^priv_validator_laddr = .*|priv_validator_laddr = \"tcp://10.10.0.1:26659\"|" \
         /root/.novamoney-cosmos-val2/config/config.toml'
# 3) Sacar la clave del nodo (a backup offline). Cuando laddr está seteado, el nodo NO usa el file,
#    pero lo movemos para eliminar el material del host caliente:
ssh vps 'mv /root/.novamoney-cosmos-val2/config/priv_validator_key.json \
            /root/keys-offline/val2-priv_validator_key.json.MIGRATED && chmod 600 /root/keys-offline/*'

# 4) ARRANCAR tmkms (ahora es el único que tiene la clave)
ssh firmante 'systemctl enable --now tmkms'

# 5) ARRANCAR val2 — se conectará a tmkms por el socket privval
ssh vps 'systemctl start novamoney-cosmos-val2'
```

### 6.8 Verificación

```bash
# Nodo: debe conectar al remote signer y volver a producir
ssh vps 'journalctl -u novamoney-cosmos-val2 --since "2 min ago" | grep -iE "remote signer|signer|SignerListener|Produced|commit"'
# tmkms: debe loguear firmas con altura creciente y SIN "double sign"
ssh firmante 'journalctl -u tmkms --since "2 min ago" | grep -iE "signed|height|error|double"'
# Cadena: val2 vuelve al set y avanza altura
ssh vps 'curl -s 127.0.0.1:26670/... ; /root/go/bin/evmosd status --home /root/.novamoney-cosmos-val2 | jq .SyncInfo'
```
**Criterio de éxito:** val2 produce bloques, tmkms firma con altura creciente, cero advertencias de doble-firma, durante ≥ 30 min.

### 6.9 Rollback (si algo falla ANTES de confirmar éxito)

```bash
# 1) parar val2 y tmkms
ssh vps 'systemctl stop novamoney-cosmos-val2'
ssh firmante 'systemctl stop tmkms'
# 2) restaurar la clave local y quitar laddr
ssh vps 'mv /root/keys-offline/val2-priv_validator_key.json.MIGRATED \
            /root/.novamoney-cosmos-val2/config/priv_validator_key.json'
ssh vps 'sed -i "s|^priv_validator_laddr = .*|priv_validator_laddr = \"\"|" \
         /root/.novamoney-cosmos-val2/config/config.toml'
# 3) arrancar val2 con firma local
ssh vps 'systemctl start novamoney-cosmos-val2'
```
> **Regla de oro del rollback:** tmkms **apagado** antes de reactivar la firma local. Nunca los dos a la vez.

### 6.10 Promover a val1

Repite 6.1–6.9 para **val1** en un **segundo host firmante** (no reutilices el de val2 salvo aceptar el punto único). Hazlo **solo después** de ≥ 24 h de val2 estable con tmkms.

---

## 7. Interacción con el monitoreo / auto-recovery (¡importante!)

Tu auto-recovery (`novamoney-recover-val2`, skill `monitoreo`) hace **wipe destructivo de `data2/`** cuando val2 se queda stuck. Con tmkms:

- **Si tmkms cae → el nodo no puede firmar → val2 se detiene → `stuck-check` dispara recovery.** El wipe de `data2/` es inocuo (la clave ya no está ahí), pero **no arregla la causa** (tmkms caído) y gasta un ciclo.
- **Acción:** añadir al `stuck-check` una comprobación de salud de tmkms **antes** de disparar el wipe: si `tmkms.service` está caído o el socket privval no responde, alertar `TMKMS DOWN` y **NO** wipear — el fix es reiniciar tmkms, no la data.
- Añadir alerta si el enlace WireGuard cae (`wg show` sin handshake reciente).

---

## 8. Anti doble-firma — reglas absolutas

1. **Un solo firmante activo por clave, siempre.** Node-con-key-local **XOR** tmkms. Nunca ambos.
2. **Una sola instancia de tmkms por clave.** No corras dos tmkms con la misma softsign key.
3. **El `state_file` de tmkms es sagrado** — es el high-water-mark que impide firmar una altura pasada. No lo borres ni lo retrocedas.
4. **Si val3 (GCP) revive:** debe tener **su propia** clave distinta, jamás la de val1/val2. (Reutilizar una clave en dos nodos vivos = doble-firma garantizada = tombstone.)
5. **Migra un validador a la vez**, con verificación entre medias.

---

## 9. Fase 2 — Upgrade a HSM (YubiHSM2)

Cuando NVM tenga valor real, sustituye el provider `softsign` por `yubihsm` en el firmante (la clave deja de ser extraíble incluso con root en el firmante):

```toml
[[providers.yubihsm]]
adapter = { type = "usb" }
auth = { key = 1, password_file = "/etc/tmkms/secrets/yubihsm-password" }
keys = [{ chain_ids = ["novamoney_7575757-1"], key = 1, type = "consensus" }]
```
Importar la clave existente al HSM o generar una nueva en el chip (requiere rotación de validator set en `genesis.json` — ver skill `bloques` / memoria `feedback_genesis_validator_set`).

---

## 10. Checklist de ejecución

**Fase 1 — val2 (piloto):**
- [ ] VM firmante provisionada (proveedor/región distinto)
- [ ] tmkms ≥ 0.13 compilado; compatibilidad CometBFT 0.38 verificada
- [ ] WireGuard nodo↔firmante con handshake OK
- [ ] Backup GPG offline de la clave val2 confirmado
- [ ] Clave val2 importada a softsign; copia temporal `shred`-eada
- [ ] state_file sembrado ≥ última altura firmada
- [ ] tmkms.toml con prefijos bech32 y `protocol_version` correctos
- [ ] Corte 6.7 ejecutado en orden; clave sacada del host caliente
- [ ] Verificación 6.8 ≥ 30 min sin doble-firma
- [ ] `stuck-check` actualizado con health-check de tmkms (sección 7)

**Fase 1 — val1:** repetir en 2.º host firmante tras 24 h de val2 estable.

**Fase 2 — HSM:** cuando el valor económico lo justifique.

---

## 11. Medidas complementarias (fuera de tmkms, mismo objetivo de descentralizar el riesgo)

Estas potencian el efecto de tmkms (ver análisis de probabilidad):
1. **Distribuir los validadores** en hosts/proveedores distintos (revive val3 + un 3.º independiente) → comprometer un nodo ya no da 2/3.
2. **Revocar el `GH_TOKEN`** expuesto + 2FA hardware en GitHub, Contabo, GCP y el registrar DNS.
3. **Llave FIDO2 para SSH** + estación de administración dedicada.
4. **Proceso de parcheo** de evmosd/cosmos-sdk/CometBFT (hoy solo dependabot cubre el faucet).

---

*Documento vivo. Actualizar tras la migración de cada validador. Referencias: tmkms (Iqlusion), CometBFT remote signer (privval), [iso27001/](iso27001/), reporte Cyber Neo 2026-08-08.*
