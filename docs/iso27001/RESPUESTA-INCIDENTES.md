# Plan de Respuesta a Incidentes de Seguridad

**Organización:** NovaMoney (NVM)
**Versión:** 1.0 — 2026-08-08
**Marco:** ISO/IEC 27001:2022 Anexo A.5.24–A.5.28
**Próxima revisión:** 2027-02-08

## 1. Objetivo

Definir el proceso para **detectar, clasificar, contener, erradicar, recuperar y aprender** de incidentes de seguridad e interrupciones operativas de la red NovaMoney.

## 2. Clasificación de severidad

| Severidad | Definición | Ejemplos | Tiempo objetivo de respuesta |
|---|---|---|---|
| **S1 – Crítico** | Pérdida de servicio, compromiso de claves o datos | Cadena detenida, `BOTH DOWN`, clave de validador comprometida, wipe de datos | Inmediato (< 15 min) |
| **S2 – Alto** | Degradación grave o riesgo de S1 | Un validador caído, fork silencioso, disco >95%, exposición de servicio | < 1 h |
| **S3 – Medio** | Anomalía sin impacto inmediato | REORGs excesivos, backup fallido 1 día, alerta de disco >85% | < 24 h |
| **S4 – Bajo** | Informativo | REORG ocasional, side-fork resuelto | Monitorear |

## 3. Detección y notificación

Fuentes de detección (control A.8.16):
- **Monitor cron** (`/etc/cron.d/novamoney-ops`: backup, disco, balance del faucet, indexador y, desde 2026-11-20, **`novamoney-halt-check` cada minuto**: cadena parada >60 s, validador caído/retrasado, AppHash distinto) → alertas a Telegram vía `novamoney-alert`. Los detectores/auto-recovery de la era Rust (`novamoney-health`) se retiraron el 2026-11-04.
- **Log central**: `/var/log/novamoney-reorgs.log`.
- **Grafana + Prometheus** (dashboards de consenso/nodo).
- **Bot de Telegram** (`/status`, `/fork`, `/alturas`) para consulta bajo demanda.
- Reporte manual del operador.

Todo evento S1/S2 genera alerta push automática. Ver mapa de eventos→acción en la skill `monitoreo`.

## 4. Procedimiento de respuesta (ciclo)

### 4.1 Detección y registro
Confirmar el evento en el log y/o Grafana. Anotar hora (UTC del sistema), síntoma y severidad.

### 4.2 Contención
| Incidente | Contención inmediata | Runbook |
|---|---|---|
| Validador caído (S2) | Triage sin destruir datos | skill `bloques` Paso 1 |
| `BOTH DOWN` (S1) | **No** disparar recovery manual doble; evaluar restore | skill `monitoreo` + `bloques` Paso 1 |
| Fork silencioso (S2) | Auto-recovery ya dispara; verificar resultado | skill `monitoreo` |
| Disco >95% (S1/S2) | Truncar syslog, vacuum journald | skill `monitoreo` Paso 8 |
| Clave comprometida (S1) | Rotar clave, actualizar `genesis.json` validator set, revocar SSH | Sección 6 |
| AppHash distinto / cadena detenida (S1) | Diagnóstico solo lectura; **no** repetir rollbacks | Sección 6b |
| Servicio expuesto/atacado (S2) | Ajustar ufw/nginx rate-limit, aislar | Sección 6 |

### 4.3 Erradicación
Eliminar la causa raíz (proceso duplicado, LOCK de RocksDB, config errónea, IP obsoleta, dependencia vulnerable). Preferir el **fix estructural** sobre el parche temporal (principio del proyecto).

### 4.4 Recuperación
- Restaurar servicio (restart ordenado: val1 → esperar healthy → val2/val3).
- Si hay pérdida de datos: restaurar desde `/var/backups/novamoney/<fecha>/` (ver skill `monitoreo` Paso 9) — **destructivo, uno por uno, nunca ambos validadores a la vez**.
- Verificar: altura avanzando, `catching_up=false`, N validadores BONDED, métricas en Grafana.

### 4.5 Lecciones aprendidas (post-mortem)
Para todo S1/S2, documentar en un archivo de memoria/incidente:
1. Qué pasó y línea de tiempo.
2. Causa raíz.
3. Fix aplicado (temporal + estructural).
4. Acción preventiva y control ISO afectado.

## 5. Reglas de oro (heredadas de incidentes reales)

1. **`BOTH DOWN` = intervención manual.** Nunca ejecutar `recover-val1` y `recover-val2` a la vez (incidente 2026-05-17: se borró toda la cadena). El flock compartido es defensa, no permiso.
2. **`genesis.json` gobierna el validator set** — toda rotación de clave debe reflejarse ahí o el nodo rechaza bloques en silencio.
3. **Restaurar de backup es destructivo** — solo si la cadena está totalmente perdida; usar el backup de *ayer* (el de hoy <04:00 CEST aún no corrió).
4. **Log vacío = red sana.** No interpretar el silencio como fallo.
5. **Backups off-site contienen claves** — nunca copiarlos sin cifrar a destinos externos.
6. **Ninguna acción que borre, resetee, restaure o compacte una base de datos sin orden explícita de Daniel para esa acción concreta.** Mover a un lado (`mv`) antes que borrar.
7. **AppHash distinto = la BD de un nodo está mal, no el bloque.** Rollbacks repetidos reejecutan sobre la misma BD; reconstruir el nodo malo por state-sync desde el sano (incidente 2026-11-20).

## 6b. Playbook: AppHash distinto / cadena detenida (S1)

Síntoma en logs: `prevote step: consensus deems this block invalid; prevoting nil err="wrong Block.Header.AppHash..."`.

1. **Confirmar (solo lectura):** `curl localhost:26657/status` y `:26667/status` (alturas), `dump_consensus_state` (ronda/votos), `journalctl -u novamoney-cosmos* | grep AppHash`.
2. **Descartar config:** mismo binario (`md5sum`), mismo `genesis.json`, `diff` de `app.toml`/`config.toml`.
3. **Localizar la diferencia:** `block_results` del último bloque en ambos nodos; comparar estado con `eth_getStorageAt`/`eth_getCode` (`:8545` val1, `:8555` val2) y LCD (`:1317` / `:1318`). Decidir qué nodo es correcto por la semántica de la tx (o por un nodo testigo no validador).
4. **Reparar el nodo malo** (con orden de Daniel): parar el nodo → `mv data data.broken-<fecha>` → copiar `priv_validator_state.json` a un `data/` nuevo → en `config.toml [statesync]` `enable=true`, `rpc_servers` = RPC del nodo sano (dos veces), `trust_height` = altura de su último snapshot, `trust_hash` = hash de ese bloque → arrancar. Pausar antes rpc-guard e indexador.
5. **Esperar rondas:** tras reparar, el nodo solo puede firmar rondas mayores que la última firmada; con 2 validadores puede tardar ~15 min en coincidir. No reiniciar el nodo sano.
6. **Cerrar:** `enable=false` en `[statesync]`, reactivar rpc-guard e indexador, verificar altura avanzando en ambos, documentar.

## 6. Playbook: compromiso de credenciales (S1)

1. **Contener:** revocar la clave SSH afectada (`~/.ssh/authorized_keys`), reiniciar `sshd`; si es clave de validador, detener el nodo afectado.
2. **Rotar:** generar clave nueva; para validador, actualizar keyring y `priv_validator_key.json`, y **reflejar en `genesis.json` validator set**.
3. **Erradicar:** revisar `fail2ban`/logs de acceso (`/var/log/auth.log`), buscar accesos anómalos.
4. **Recuperar:** reingresar el validador; verificar que no hubo doble-firma (riesgo de tombstone).
5. **Notificar:** si afecta a usuarios/fondos, comunicar según `landing/seguridad.html`.
6. **Aprender:** post-mortem + revisión de A.8.24/A.5.17.

## 7. Contactos y escalado

| Función | Contacto |
|---|---|
| Responsable del SGSI / operador | Daniel (canal Telegram del bot) |
| Proveedor VPS | Contabo (soporte) |
| Proveedor validador remoto | GCP (consola/soporte) |

---
*Referencias: ISO/IEC 27001:2022 A.5.24, A.5.25, A.5.26, A.5.27, A.5.28. Complementa las skills operativas `bloques` y `monitoreo`.*
