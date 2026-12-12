# Metodología y Registro de Análisis de Riesgos

**Organización:** NovaMoney (NVM)
**Versión:** 1.0 — 2026-08-08
**Marco:** ISO/IEC 27001:2022 cláusula 6.1 + ISO 27005 (guía)
**Próxima revisión:** 2027-02-08

## 1. Metodología

Evaluación cualitativa de riesgos. Cada riesgo se puntúa por **Probabilidad (P)** × **Impacto (I)** en escala 1–5; el **Nivel de Riesgo = P × I** (1–25).

| Nivel (P×I) | Categoría | Tratamiento requerido |
|---|---|---|
| 1–5 | Bajo | Aceptar / monitorear |
| 6–12 | Medio | Mitigar en plazo planificado |
| 15–25 | Alto | Mitigar de inmediato o aceptar formalmente con justificación |

**Opciones de tratamiento:** Mitigar (aplicar controles) · Aceptar (documentar) · Transferir (seguro/proveedor) · Evitar (eliminar la actividad).

## 2. Registro de riesgos

| ID | Riesgo | Activo | P | I | Nivel | Tratamiento | Controles / Acción | Estado |
|---|---|---|---|---|---|---|---|---|
| R-01 | **Halt de la cadena por caída de 1 validador** (2 activos, peso casi igual ⇒ <2/3) | Red / disponibilidad | 4 | 5 | **20 Alto** | Mitigar | Revivir val3 → 3 BONDED; monitor stuck/fork; auto-recovery. Ref. A.8.14 | 🔴 Abierto |
| R-02 | **Pérdida total por fallo del VPS único** (sin redundancia geográfica) | Infraestructura | 2 | 5 | **10 Medio** | Mitigar | Backups cifrados off-site; evaluar 2.º proveedor/región; BCP/DR. Ref. A.5.30 | 🟡 Parcial |
| R-03 | **Compromiso de clave de validador** (robo/exfiltración) | Claves | 2 | 5 | **10 Medio** | Mitigar | Permisos 600, keyring cifrado, backup GPG; considerar HSM/remote signer (tmkms). Ref. A.8.24 | 🟡 Parcial |
| R-04 | **Fallo/corrupción de backups sin detección** | Datos | 2 | 4 | **8 Medio** | Mitigar | Alertas BACKUP OK/FAIL; **falta prueba de restauración**; retención local baja (1 día). Ref. A.8.13 | 🟡 Parcial |
| R-05 | **Filtración de secretos al repositorio** (claves, mnemonics, telegram.env) | Código | 2 | 5 | **10 Medio** | Mitigar | `.gitignore` cubre patrones; historial verificado limpio (2026-08); falta escaneo pre-commit. Ref. A.8.12 | 🟡 Parcial |
| R-06 | **Explotación de servicio expuesto** (RPC, verify, faucet) | Servicios | 3 | 4 | **12 Medio** | Mitigar | Métodos peligrosos deshabilitados, rate limits, CORS, aislamiento loopback, ufw deny. Ref. A.8.20/8.26 | 🟢 Controlado |
| R-07 | **XSS/inyección en capa web / IDE** | Web | 2 | 3 | **6 Medio** | Mitigar | CSP/HSTS, `textContent`/`escHtml`, libs self-hosted verificadas. Ref. A.8.28 | 🟢 Controlado |
| R-08 | **Acceso no autorizado por SSH** | Infraestructura | 3 | 5 | **15 Alto** | Mitigar | Key-only, root prohibit-password, fail2ban (5151 baneos). Añadir MFA/hardware key en workstation. Ref. A.8.5 | 🟢 Controlado |
| R-09 | **Agotamiento de disco por loop de logs** (incidente 2026-05-18) | Infraestructura | 2 | 4 | **8 Medio** | Mitigar | Caps journald (2G), logrotate maxsize, alerta disco >85%. Ref. A.8.6/8.15 | 🟢 Controlado |
| R-10 | **Vulnerabilidad en dependencias** (go-ethereum, cosmos-sdk, libs Python/JS) | Software | 3 | 4 | **12 Medio** | Mitigar | unattended-upgrades OS; falta SCA de deps de app. Ref. A.8.8 | 🟡 Parcial |
| R-11 | **Centralización / operador único** (sin segregación de funciones) | Gobernanza | 4 | 3 | **12 Medio** | Aceptar | Riesgo aceptado por fase del proyecto; mitigar con registro y 4-ojos en cambios críticos. Ref. A.5.3 | 🟡 Aceptado |
| R-12 | **Indisponibilidad de proveedor cloud** (Contabo/GCP) | Proveedores | 2 | 4 | **8 Medio** | Transferir/Mitigar | SLA del proveedor; backups off-site en proveedor distinto. Ref. A.5.22 | 🟡 Parcial |
| R-13 | **Doble-firma / slashing por mala configuración** (ej. clave duplicada en 2 nodos) | Red | 2 | 5 | **10 Medio** | Mitigar | Procedimientos de recovery evitan arranque duplicado; genesis validator set controlado. Ref. A.8.32 | 🟢 Controlado |
| R-14 | **Pérdida de PII del faucet** (OAuth X) | Datos personales | 2 | 3 | **6 Medio** | Mitigar | Minimización; TLS; política de privacidad publicada. Ref. A.5.34 | 🟡 Parcial |

## 3. Riesgos que requieren acción inmediata (Nivel Alto)

- **R-01 (20)** — restaurar 3.º validador. *Acción principal en curso; bloqueada en acceso a GCP.*
- **R-08 (15)** — ya controlado técnicamente; reforzar con MFA en la estación del operador.

## 4. Aceptación formal de riesgos

Los riesgos marcados **Aceptado** (R-11) han sido evaluados y aceptados por el Responsable del SGSI dada la fase actual del proyecto (operador-fundador único). Se revisarán al incorporar colaboradores o al crecer el valor económico de la red.

## 5. Revisión

Este registro se revisa semestralmente y tras cada incidente de severidad alta. Cada mitigación completada actualiza el estado y, si procede, el [gap analysis / SoA](GAP-ANALYSIS-2026-08.md).

---
*Referencias: ISO/IEC 27001:2022 cláusula 6.1.2–6.1.3; ISO/IEC 27005.*
