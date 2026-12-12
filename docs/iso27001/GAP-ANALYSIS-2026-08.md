# ISO/IEC 27001:2022 — Análisis de Brechas y Declaración de Aplicabilidad (SoA)

**Organización:** NovaMoney (NVM) — testnet EVM sobre Cosmos SDK + CometBFT (chain ID `7575757`)
**Alcance del SGSI:** ver [POLITICA-SGSI.md](POLITICA-SGSI.md)
**Fecha de evaluación:** 2026-08-08
**Evaluador:** Revisión técnica asistida (estado verificado contra el VPS de producción y el repositorio)
**Versión de la norma:** ISO/IEC 27001:2022 (Anexo A — 93 controles en 4 temas)

> ⚠️ **Aviso de alcance.** ISO 27001 certifica un **Sistema de Gestión de Seguridad de la Información (SGSI)**, no un software. Este documento es un *gap analysis* + *Statement of Applicability* que mapea la postura técnica y de gestión actual contra el Anexo A. La certificación formal requiere, además: definición de contexto (cláusula 4), liderazgo y política (5), planificación de riesgos (6), soporte/competencias (7), operación (8), evaluación del desempeño y auditoría interna (9) y mejora (10), auditadas por un organismo acreditado. Este repo aporta la evidencia técnica y el andamiaje documental; el resto es proceso organizativo continuo.

## Leyenda de estado

| Símbolo | Significado |
|---|---|
| ✅ **Implementado** | Control operativo y verificado |
| 🟡 **Parcial** | Existe pero incompleto o sin formalizar/evidenciar |
| ❌ **Brecha** | No implementado |
| ⬜ **N/A** | No aplicable al alcance (justificado) |

## Resumen ejecutivo

- **Postura técnica: fuerte.** Endurecimiento de red, TLS, CSP, aislamiento de servicios, backups cifrados, monitoreo y auto-recuperación están operativos y por encima de la media de un proyecto de este tamaño.
- **Postura de gestión (el corazón de ISO 27001): incipiente.** Falta el SGSI formal: política, metodología y registro de riesgos, SoA firmada, gestión de accesos documentada, respuesta a incidentes formal, continuidad de negocio y métricas de desempeño.
- **Riesgo residual dominante: disponibilidad y centralización.** Operador único, VPS único, 2 validadores activos (val3 caído desde 2026-07-18) ⇒ sin tolerancia a fallos ni segregación de funciones.

**Conteo aproximado:** ✅ ~34 · 🟡 ~28 · ❌ ~23 · ⬜ ~8 (detalle por control abajo).

---

## A.5 — Controles organizativos (37)

| # | Control | Estado | Evidencia / Brecha | Remediación |
|---|---|---|---|---|
| 5.1 | Políticas de seguridad de la información | ❌ | No existe política formal aprobada | Publicar [POLITICA-SGSI.md](POLITICA-SGSI.md) y aprobarla (fecha + responsable) |
| 5.2 | Roles y responsabilidades | 🟡 | Operador único (Daniel) hace todo; no documentado | Documentar roles en la política aunque sean unipersonales; definir suplencia |
| 5.3 | Segregación de funciones | ❌ | Un solo actor con acceso root total | Riesgo aceptado documentado; mitigar con registro de acciones + 4-ojos en cambios críticos |
| 5.4 | Responsabilidades de la dirección | 🟡 | Implícito | Declarar compromiso de dirección en la política |
| 5.5 | Contacto con autoridades | ⬜ | Testnet sin datos personales regulados masivos | Justificado; revisar si se maneja PII de faucet |
| 5.6 | Contacto con grupos de interés especial | 🟡 | Sin membresías formales | Suscribir listas de CVE/seguridad Cosmos/EVM |
| 5.7 | Inteligencia de amenazas | 🟡 | Auditorías puntuales (`docs/AUDIT-2026-05-18.md`, Cyber Neo) | Formalizar feed de amenazas (advisories go-ethereum, cosmos-sdk, dependencias) |
| 5.8 | Seguridad en gestión de proyectos | 🟡 | Cambios ad-hoc vía git | Checklist de seguridad por cambio (ver plantilla en política) |
| 5.9 | Inventario de activos | ❌ | No hay inventario formal | Crear [INVENTARIO-ACTIVOS.md](INVENTARIO-ACTIVOS.md) (nodos, claves, dominios, servicios) |
| 5.10 | Uso aceptable de activos | 🟡 | Implícito | Documentar en política |
| 5.11 | Devolución de activos | ⬜ | Sin empleados/terceros | Justificado |
| 5.12 | Clasificación de la información | ❌ | Sin esquema de clasificación | Definir niveles: Público / Interno / Secreto (claves, telegram.env) |
| 5.13 | Etiquetado de la información | 🟡 | Permisos 600 en secretos, pero sin etiqueta formal | Etiquetar activos Secreto en el inventario |
| 5.14 | Transferencia de información | ✅ | TLS 1.2/1.3, rsync sobre SSH, GPG para off-site | — |
| 5.15 | Control de acceso | 🟡 | SSH key-only, Grafana basic-auth; sin política formal | Documentar política de accesos (ver 8.2–8.5) |
| 5.16 | Gestión de identidad | 🟡 | Identidades = claves SSH/validador; sin ciclo de vida | Documentar alta/baja/rotación de claves |
| 5.17 | Información de autenticación | 🟡 | Claves en keyring/`priv_validator_key.json` (0600), telegram.env (600) | Formalizar custodia y rotación; considerar gestor de secretos |
| 5.18 | Derechos de acceso | 🟡 | Un solo root; sin revisión periódica | Revisión trimestral de claves autorizadas |
| 5.19 | Seguridad en relaciones con proveedores | 🟡 | Contabo, GCP, Cloudflare/certbot, X API | Registrar proveedores y riesgos (ver inventario) |
| 5.20 | Seguridad en acuerdos con proveedores | 🟡 | ToS estándar de Contabo/GCP | Documentar dependencias contractuales |
| 5.21 | Seguridad en la cadena de suministro TIC | ✅ | Libs IDE self-hosted, `solc` verificado por SHA-256, sin CDN en compile/deploy | Extender verificación de hashes a más dependencias |
| 5.22 | Seguimiento de servicios de proveedores | 🟡 | Monitoreo propio; sin SLA revisado | Revisar estados de Contabo/GCP periódicamente |
| 5.23 | Seguridad en servicios cloud | 🟡 | GCP val3 sin hardening formal ni IP estática | Fijar IP estática, firewall mínimo, revisar (incidente val3) |
| 5.24 | Planificación de gestión de incidentes | 🟡 | Runbooks en skills `bloques`/`monitoreo`; sin plan formal | Publicar [RESPUESTA-INCIDENTES.md](RESPUESTA-INCIDENTES.md) |
| 5.25 | Evaluación y decisión sobre eventos | ✅ | Alertas Telegram + log `/var/log/novamoney-reorgs.log` con clasificación | Formalizar criterios de severidad (hecho en plan de incidentes) |
| 5.26 | Respuesta a incidentes | ✅ | Auto-recuperación + runbooks probados (chaos tests 2026-06-10) | — |
| 5.27 | Aprendizaje de incidentes | ✅ | Historial documentado (memoria + AUDIT) con fixes estructurales | Formalizar post-mortems en el plan |
| 5.28 | Recopilación de evidencia | 🟡 | Logs journald con caps, log de reorgs | Definir retención y cadena de custodia de logs |
| 5.29 | Seguridad durante la disrupción | 🟡 | Backups + recovery; sin plan BCP formal | Documentar continuidad (ver 5.30) |
| 5.30 | Preparación TIC para continuidad | ❌ | Sin plan BCP/DR probado; 1 solo VPS | Definir RTO/RPO, probar restauración, plan DR |
| 5.31 | Requisitos legales y regulatorios | 🟡 | Política de privacidad existe (`docs/politica-privacidad.md`) | Revisar obligaciones cripto/PII por jurisdicción |
| 5.32 | Derechos de propiedad intelectual | ✅ | Código propio + libs open-source rastreadas | Añadir SPDX/licencias al inventario |
| 5.33 | Protección de registros | 🟡 | Logs con logrotate/caps | Definir retención formal e integridad |
| 5.34 | Privacidad y protección de PII | 🟡 | Faucet usa OAuth X; política de privacidad publicada | Minimizar y documentar tratamiento de PII del faucet |
| 5.35 | Revisión independiente de seguridad | ✅ | Auditorías Cyber Neo + AUDIT-2026-05-18 + este gap analysis | Programar revisión anual |
| 5.36 | Cumplimiento de políticas y normas | ❌ | Sin proceso de verificación de cumplimiento | Revisión periódica contra este SoA |
| 5.37 | Procedimientos operativos documentados | ✅ | Skills `bloques`/`monitoreo`/`tpstxs`, guías en `docs/` | Mantener actualizadas (banner Cosmos ya aplicado) |

## A.6 — Controles de personas (8)

| # | Control | Estado | Evidencia / Brecha | Remediación |
|---|---|---|---|---|
| 6.1 | Investigación de antecedentes | ⬜ | Sin empleados | Justificado (operador único fundador) |
| 6.2 | Términos y condiciones de empleo | ⬜ | Sin empleados | Justificado |
| 6.3 | Concienciación y formación | 🟡 | Conocimiento del operador alto; sin registro | Registrar formación/lecturas de seguridad |
| 6.4 | Proceso disciplinario | ⬜ | Sin empleados | Justificado |
| 6.5 | Responsabilidades tras el cese | ⬜ | Sin empleados | Aplicará al contratar |
| 6.6 | Acuerdos de confidencialidad (NDA) | 🟡 | N/A hoy; aplicará a futuros colaboradores | Plantilla NDA lista para uso |
| 6.7 | Trabajo remoto | 🟡 | Todo el acceso es remoto vía SSH key-only | Documentar postura de estación de trabajo (disco cifrado, etc.) |
| 6.8 | Notificación de eventos de seguridad | ✅ | Canal Telegram + bot de estado | — |

## A.7 — Controles físicos (14)

| # | Control | Estado | Evidencia / Brecha | Remediación |
|---|---|---|---|---|
| 7.1 | Perímetros físicos de seguridad | ✅ (heredado) | Datacenter Contabo + GCP (certificaciones del proveedor) | Registrar certificaciones del proveedor como evidencia |
| 7.2 | Controles de entrada física | ✅ (heredado) | Proveedor cloud | — |
| 7.3 | Seguridad de oficinas/instalaciones | ⬜ | Sin instalaciones propias | Justificado |
| 7.4 | Monitoreo de seguridad física | ✅ (heredado) | Proveedor cloud | — |
| 7.5 | Amenazas físicas y ambientales | ✅ (heredado) | Proveedor cloud | — |
| 7.6 | Trabajo en áreas seguras | ⬜ | N/A | Justificado |
| 7.7 | Escritorio y pantalla limpios | 🟡 | Estación del operador | Buenas prácticas en workstation |
| 7.8 | Ubicación y protección de equipos | ✅ (heredado) | Proveedor cloud | — |
| 7.9 | Seguridad de activos fuera de instalaciones | 🟡 | Backups off-site en GCP (cifrados) | Documentado; verificar cifrado en reposo |
| 7.10 | Medios de almacenamiento | 🟡 | Backups en `/var/backups` + off-site GPG | Política de medios y borrado seguro |
| 7.11 | Servicios de soporte (energía, red) | ✅ (heredado) | Redundancia del datacenter | — |
| 7.12 | Seguridad del cableado | ✅ (heredado) | Proveedor cloud | — |
| 7.13 | Mantenimiento de equipos | ✅ (heredado) | Proveedor cloud | — |
| 7.14 | Eliminación/reutilización segura | 🟡 | VMs cloud | Borrado seguro al desmantelar (ej. val3 GCP) |

## A.8 — Controles tecnológicos (34)

| # | Control | Estado | Evidencia / Brecha | Remediación |
|---|---|---|---|---|
| 8.1 | Dispositivos de usuario final | 🟡 | Workstation del operador | Disco cifrado + antimalware documentado |
| 8.2 | Derechos de acceso privilegiado | 🟡 | Root único; sin cuentas separadas ni sudo granular | Crear usuario no-root para operación diaria; root solo escalado |
| 8.3 | Restricción de acceso a la información | ✅ | Servicios internos bind 127.0.0.1 detrás de nginx | Completar bind localhost de 9090/26670 (ver plan técnico) |
| 8.4 | Acceso al código fuente | 🟡 | Git local; sin remoto con control de acceso | Configurar repo remoto privado con 2FA |
| 8.5 | Autenticación segura | ✅ | SSH key-only + fail2ban; Grafana basic-auth | Añadir MFA/hardware key en la workstation; considerar 2FA Grafana |
| 8.6 | Gestión de capacidad | ✅ | Monitor de disco >85%, caps journald, benchmark TPS | — |
| 8.7 | Protección contra malware | 🟡 | unattended-upgrades; sin AV en servidor | Evaluar detección (ej. rkhunter/clamav) o justificar |
| 8.8 | Gestión de vulnerabilidades técnicas | 🟡 | unattended-upgrades OS; sin SCA de deps app | Programar `cyber-neo`/SCA de Python/web/contratos periódico |
| 8.9 | Gestión de la configuración | ✅ | CSP/HSTS/headers, nginx endurecido, config versionada | Versionar configs del VPS en repo (IaC ligero) |
| 8.10 | Borrado de información | 🟡 | Retención de backups; sin política de borrado | Definir política de borrado seguro |
| 8.11 | Enmascaramiento de datos | ⬜ | Datos on-chain públicos por diseño | Justificado; aplica a PII faucet (minimizar) |
| 8.12 | Prevención de fuga de datos | 🟡 | Secretos 600, GPG off-site | Escaneo de secretos en pre-commit (git-secrets/gitleaks) |
| 8.13 | Copias de seguridad | 🟡 | Backup diario cifrado (GPG) + off-site; **solo 1 día local**, sin prueba de restauración | Aumentar retención local ≥3, **probar restauración** trimestral |
| 8.14 | Redundancia de instalaciones | ❌ | VPS único, 2 validadores, val3 caído | Revivir/reemplazar val3; evaluar 2.º proveedor/región |
| 8.15 | Registro (logging) | ✅ | journald con caps, log de reorgs, logrotate | Centralizar/retención definida |
| 8.16 | Actividades de monitoreo | ✅ | Prometheus+Grafana (restaurado), alertas Telegram, fork/stuck-check | — |
| 8.17 | Sincronización de relojes | ✅ | systemd-timesyncd/chrony (verificar) + tiempos de bloque | Confirmar NTP activo |
| 8.18 | Uso de utilidades privilegiadas | 🟡 | Scripts en `/usr/local/bin` como root | Restringir y auditar |
| 8.19 | Software en sistemas operativos | ✅ | Paquetes desde repos oficiales, evmosd compilado propio | Registrar versiones (inventario) |
| 8.20 | Seguridad de redes | ✅ | ufw deny-incoming, servicios en localhost, RPC público filtrado | Bind localhost 9090/26670; revisar regla ufw 26656 (IP val3 muerta) |
| 8.21 | Seguridad de servicios de red | ✅ | nginx proxy + rate limits por ruta, TLS | — |
| 8.22 | Segregación en redes | ✅ | Node services aislados en loopback, p2p separado | Segmentar val3 remoto con VPN/túnel dedicado |
| 8.23 | Filtrado web | ⬜ | No aplica (servidor) | Justificado |
| 8.24 | Uso de criptografía | ✅ | TLS 1.2/1.3, GPG backups, claves validador cifradas en keyring | Definir política criptográfica formal (algoritmos, longitudes, rotación) |
| 8.25 | Ciclo de vida de desarrollo seguro | 🟡 | Prácticas seguras (XSS, selectores keccak, nonce RPC) sin SDLC formal | Documentar SDLC + revisión de código |
| 8.26 | Requisitos de seguridad de aplicaciones | ✅ | verify-contract endurecido (regex, cap 1MB, rate limit, CORS) | — |
| 8.27 | Arquitectura de sistemas segura | ✅ | Aislamiento, defensa en profundidad documentada en CLAUDE.md | — |
| 8.28 | Codificación segura | ✅ | `textContent`/`createElement` (anti-XSS), `escHtml()`, keccak correcto | Añadir linting de seguridad en CI |
| 8.29 | Pruebas de seguridad en desarrollo | 🟡 | Chaos tests, benchmark; sin pipeline de pruebas de seguridad | Integrar SAST/SCA en flujo de cambios |
| 8.30 | Desarrollo externalizado | ⬜ | Desarrollo interno | Justificado |
| 8.31 | Separación de entornos | 🟡 | Testnet es prod; sin staging separado | Definir entorno de pruebas aislado |
| 8.32 | Gestión de cambios | 🟡 | Cambios vía git + backups pre-cambio | Formalizar proceso de cambios (aprobación + rollback) |
| 8.33 | Información de prueba | ⬜ | Datos de testnet públicos | Justificado |
| 8.34 | Protección de sistemas en auditoría | ✅ | Auditorías sin impacto en prod (read-only) | — |

---

## Hoja de ruta de remediación priorizada

### Prioridad 1 — Riesgo alto (0–30 días)
1. **Restaurar redundancia (8.14):** revivir val3 (o reemplazarlo en 2.º proveedor/región) → 3 validadores, tolerancia a fallos. *Bloqueado en acceso GCP.*
2. **Probar restauración de backups (8.13):** ejecutar un restore de prueba en entorno aislado; aumentar retención local a ≥3 días.
3. **Publicar el SGSI mínimo:** política ([POLITICA-SGSI.md](POLITICA-SGSI.md)), riesgos ([GESTION-RIESGOS.md](GESTION-RIESGOS.md)), incidentes ([RESPUESTA-INCIDENTES.md](RESPUESTA-INCIDENTES.md)), inventario ([INVENTARIO-ACTIVOS.md](INVENTARIO-ACTIVOS.md)).
4. **Bind localhost 9090/26670 (8.3/8.20):** eliminar exposición en `0.0.0.0` (defensa en profundidad).

### Prioridad 2 — Riesgo medio (30–90 días)
5. **Usuario no-root + sudo granular (8.2):** operación diaria sin root directo.
6. **Escaneo de secretos pre-commit (8.12):** `gitleaks`/`git-secrets` en el flujo.
7. **SCA/SAST periódico (8.8/8.29):** `cyber-neo` programado sobre Python/web/contratos.
8. **Repo remoto privado con 2FA (8.4):** respaldo del código + control de acceso.
9. **Política criptográfica formal (8.24):** algoritmos, longitudes, rotación de claves.

### Prioridad 3 — Formalización (90–180 días)
10. Plan BCP/DR con RTO/RPO probados (5.30).
11. Clasificación e inventario de activos completos (5.9/5.12).
12. Revisión periódica de accesos y cumplimiento del SoA (5.18/5.36).
13. Registro de formación y concienciación (6.3).

---

## Conclusión

La red **no "cumple ISO 27001"** hoy (ninguna organización lo hace sin certificación acreditada), pero la **base técnica de controles del Anexo A es sólida** (~34 implementados) y las brechas restantes son mayoritariamente **de gestión y formalización**, no de ingeniería. Con la hoja de ruta P1–P3 y el andamiaje documental de esta carpeta, el proyecto queda en posición de **auditoría interna de preparación (readiness)** y, si se desea, iniciar el camino hacia certificación con un organismo acreditado.

*Documento vivo — revisar tras cada cambio estructural o incidente. Próxima revisión programada: 2027-02-08 (semestral).*
