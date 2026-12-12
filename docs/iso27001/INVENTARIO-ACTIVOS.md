# Inventario de Activos de Información

**Organización:** NovaMoney (NVM)
**Versión:** 1.0 — 2026-08-08
**Marco:** ISO/IEC 27001:2022 Anexo A.5.9, A.5.12
**Próxima revisión:** 2027-02-08

## Clasificación de la información

| Nivel | Definición | Ejemplos |
|---|---|---|
| 🔴 **Secreto** | Su exposición causa daño grave | Claves de validador, claves SSH/GPG, `telegram.env`, mnemonics |
| 🟠 **Interno** | Uso interno, no público | Configs, logs, backups, runbooks |
| 🟢 **Público** | Divulgación intencional | Datos on-chain, sitios web, docs, código público |

## 1. Activos de infraestructura

| Activo | Ubicación | Clasificación | Propietario | Controles |
|---|---|---|---|---|
| VPS principal | VPS de producción | 🟠 Interno | Daniel | ufw, SSH key-only, fail2ban, TLS |
| Validador 1 (evmosd) | VPS `/root/.novamoney-cosmos` | 🟠 Interno | Daniel | Aislado en loopback, backup diario |
| Validador 2 (evmosd) | VPS `/root/.novamoney-cosmos-val2` | 🟠 Interno | Daniel | Aislado, backup diario |
| Validador 3 (GCP) | GCP us-central1 (⚠️ caído desde 2026-07-18) | 🟠 Interno | Daniel | Túnel SSH, firewall — **a restaurar** |
| Dominios | `*.testnet.novamoney.io` (rpc/explorer/ide/api/grafana/admin) | 🟢 Público | Daniel | TLS, HSTS, rate limits |

## 2. Activos criptográficos (🔴 Secreto — máxima protección)

| Activo | Ubicación | Protección | Rotación |
|---|---|---|---|
| Clave validador 1/2 | `priv_validator_key.json` (0600), keyring evmosd | Permisos 600, backup GPG off-site | Ante compromiso |
| Clave SSH backup val3 | `/root/.ssh/id_ed25519_val3_backup` | 600, dedicada | Ante compromiso |
| Clave GPG de backup | Keyring root del VPS | Cifra bundles de claves | Anual (recomendado) |
| Credenciales Telegram | `/etc/novamoney/telegram.env` (600) | Solo root | Ante compromiso |
| Certificados TLS | certbot / Let's Encrypt | Renovación automática | 90 días (auto) |

> **Regla:** los activos 🔴 Secreto nunca salen del VPS sin cifrar (GPG). Los backups off-site que los contienen se tratan como Secreto en destino.

## 3. Servicios / aplicaciones

| Servicio | Puerto (interno) | Exposición | Clasificación | Controles |
|---|---|---|---|---|
| RPC EVM público | evmosd `:8545` → nginx `rpc.` | Público (filtrado) | 🟢 Público | Métodos peligrosos deshabilitados, rate limit |
| CometBFT RPC | `:26657` (localhost) | Interno | 🟠 Interno | Bind loopback |
| Métricas Prometheus (val2) | `:26670` | Interno | 🟠 Interno | ufw deny; **fijar bind 127.0.0.1** |
| Prometheus | `:9090` | Interno | 🟠 Interno | ufw deny; **fijar bind 127.0.0.1** |
| Grafana | `:3001` (localhost) | Interno vía nginx | 🟠 Interno | basic-auth, bind loopback |
| verify-contract | `:3002` (localhost) | Público vía nginx | 🟢 Público | Regex, cap 1MB, rate limit, CORS |
| Faucet | servicio Python | Público vía nginx | 🟢 Público | OAuth X, rate limit |
| API adapter | servicio | Interno/público | 🟠 Interno | Proxy nginx |
| Bot Telegram | `novamoney-bot.service` | Saliente | 🟠 Interno | Whitelist chat_id, solo lectura |

## 4. Datos y configuración

| Activo | Ubicación | Clasificación | Retención |
|---|---|---|---|
| `genesis.json` | `/root/.novamoney-cosmos/config/` | 🟠 Interno | Permanente (backup) |
| Backups | `/var/backups/novamoney/` + off-site GCP | 🟠/🔴 | Local ≥3 días (objetivo), off-site 5 |
| Logs de eventos | `/var/log/novamoney-reorgs.log` | 🟠 Interno | logrotate 4 semanas |
| Logs sistema | journald | 🟠 Interno | Cap 2G / 14 días |
| Repositorio código | `redcripto` (git local) | 🟢 Público (sin secretos) | Permanente |

## 5. Proveedores (cadena de suministro — A.5.19–5.23)

| Proveedor | Servicio | Criticidad | Riesgo |
|---|---|---|---|
| Contabo | VPS principal | Alta | Punto único de fallo (R-02) |
| Google Cloud | Validador 3 | Media | VM efímera se apagó (incidente val3) |
| Let's Encrypt / certbot | TLS | Media | Renovación automática |
| X (Twitter) API | OAuth faucet | Baja | Requiere plan pago activo |
| Telegram | Alertas/bot | Baja | Canal de notificación |

## 6. Mantenimiento

Este inventario se actualiza ante alta/baja de cualquier activo (nuevo validador, dominio, servicio o proveedor) y se revisa semestralmente. Toda alta de activo 🔴 Secreto exige definir su protección y rotación antes de entrar en producción.

---
*Referencias: ISO/IEC 27001:2022 A.5.9 (inventario), A.5.12 (clasificación), A.5.13 (etiquetado).*
