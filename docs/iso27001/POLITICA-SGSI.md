# Política del Sistema de Gestión de Seguridad de la Información (SGSI)

**Organización:** NovaMoney (NVM)
**Documento:** Política de Seguridad de la Información
**Versión:** 1.0 — 2026-08-08
**Aprobado por:** Daniel (Fundador / Responsable del SGSI)
**Marco de referencia:** ISO/IEC 27001:2022
**Próxima revisión:** 2027-02-08 (semestral o tras cambio estructural/incidente grave)

## 1. Propósito

Establecer el compromiso de NovaMoney con la protección de la **confidencialidad, integridad y disponibilidad** de la información y los activos que soportan su red blockchain (testnet EVM sobre Cosmos SDK + CometBFT, chain ID `7575757`) y sus servicios asociados.

## 2. Alcance del SGSI

Cubre los activos de información bajo control directo de NovaMoney:

**Dentro del alcance:**
- Nodos validadores y su infraestructura (VPS de producción; validador secundario).
- Claves criptográficas: claves de validador (`priv_validator_key.json`, keyring de evmosd), claves SSH, claves GPG de backup.
- Servicios off-chain: faucet, `verify-contract`, API adapter, bot de Telegram, monitoreo.
- Capa web: sitios `landing` y `explorer` (incluye IDE), servidos por nginx.
- Datos operativos: configuración, `genesis.json`, logs, backups.
- Repositorio de código `redcripto` y su historial.

**Fuera del alcance:**
- Software cliente de terceros (MetaMask, wallets de usuarios).
- Infraestructura física de los proveedores cloud (controlada por Contabo/GCP; heredada).
- La cadena pública on-chain en sí (datos públicos por diseño).

## 3. Principios

1. **Defensa en profundidad** — múltiples capas de control (firewall, aislamiento en loopback, proxy, TLS, cifrado).
2. **Mínimo privilegio** — accesos y exposición de servicios reducidos a lo estrictamente necesario.
3. **Seguro por defecto** — configuraciones endurecidas; métodos peligrosos deshabilitados.
4. **Trazabilidad** — todo evento de seguridad se registra y, si es crítico, se alerta.
5. **Mejora continua** — cada incidente genera un aprendizaje documentado y un fix estructural.

## 4. Objetivos de seguridad (medibles)

| Objetivo | Métrica | Meta |
|---|---|---|
| Disponibilidad de la red | Uptime de producción de bloques | ≥ 99.5% mensual |
| Tolerancia a fallos | Validadores activos (BONDED) | ≥ 3 |
| Backups verificados | Restauración de prueba exitosa | ≥ 1 por trimestre |
| Gestión de vulnerabilidades | Parcheo de vulnerabilidades críticas | ≤ 7 días |
| Respuesta a incidentes | Tiempo de detección de caída de validador | ≤ 11 min (monitor) |
| Exposición | Servicios internos accesibles externamente | 0 |

## 5. Roles y responsabilidades

> El proyecto opera hoy con un **único responsable** (operador-fundador). La segregación de funciones (A.5.3) se reconoce como riesgo aceptado y se mitiga con registro de acciones, backups pre-cambio y control de versiones. Al incorporar colaboradores, estos roles se separarán.

| Rol | Responsable | Funciones |
|---|---|---|
| Responsable del SGSI | Daniel | Aprobar políticas, aceptar riesgos, revisar el SoA |
| Operador de infraestructura | Daniel | VPS, validadores, backups, monitoreo |
| Desarrollo | Daniel | Código, contratos, capa web, revisión segura |
| Respuesta a incidentes | Daniel | Ejecutar runbooks (`bloques`, `monitoreo`) |

## 6. Cumplimiento

- El personal (actual y futuro) debe cumplir esta política y los procedimientos operativos (`docs/`, skills `bloques`/`monitoreo`/`tpstxs`).
- El cumplimiento se verifica contra la [Declaración de Aplicabilidad](GAP-ANALYSIS-2026-08.md) en cada revisión.
- Los incumplimientos se tratan según el [Plan de Respuesta a Incidentes](RESPUESTA-INCIDENTES.md).

## 7. Aprobación y control de cambios

Esta política es un documento vivo, versionado en el repositorio. Todo cambio requiere revisión del Responsable del SGSI y queda registrado en el historial de git.

---
*Referencias: ISO/IEC 27001:2022 cláusulas 5.1–5.3; Anexo A.5.1, A.5.4, A.5.36.*
