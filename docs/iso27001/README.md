# SGSI NovaMoney — Documentación ISO/IEC 27001:2022

Andamiaje del Sistema de Gestión de Seguridad de la Información (SGSI) de NovaMoney, alineado con **ISO/IEC 27001:2022**.

> ⚠️ ISO 27001 certifica un **sistema de gestión**, no un software. Estos documentos aportan la evidencia técnica y el andamiaje documental necesarios; la certificación formal requiere además auditoría por un organismo acreditado. Ver aviso de alcance en el gap analysis.

## Documentos

| Documento | Propósito | Cláusula/Anexo ISO |
|---|---|---|
| [GAP-ANALYSIS-2026-08.md](GAP-ANALYSIS-2026-08.md) | Análisis de brechas + Declaración de Aplicabilidad (SoA) de los 93 controles del Anexo A + hoja de ruta | Anexo A completo |
| [POLITICA-SGSI.md](POLITICA-SGSI.md) | Política de seguridad, alcance, roles, objetivos medibles | Cl. 5.1–5.3, A.5.1 |
| [GESTION-RIESGOS.md](GESTION-RIESGOS.md) | Metodología + registro de 14 riesgos con tratamiento | Cl. 6.1, ISO 27005 |
| [RESPUESTA-INCIDENTES.md](RESPUESTA-INCIDENTES.md) | Plan de respuesta a incidentes + playbooks | A.5.24–5.28 |
| [INVENTARIO-ACTIVOS.md](INVENTARIO-ACTIVOS.md) | Inventario y clasificación de activos | A.5.9, A.5.12 |

## Estado actual (2026-08-08)

- **Postura técnica:** fuerte (~34 controles implementados).
- **Postura de gestión:** en formalización con estos documentos.
- **Riesgo dominante:** disponibilidad/centralización (2 validadores, VPS único, val3 caído).

## Documentación complementaria (fuera de esta carpeta)

- `docs/AUDIT-2026-05-18.md` — auditoría estructural (Top 10 críticos).
- `docs/security-audit.md` — auditoría de seguridad.
- `landing/seguridad.html` — informe público de seguridad/transparencia.
- Skills operativas: `bloques` (diagnóstico/reparación), `monitoreo` (alertas/backups), `tpstxs` (rendimiento).

## Mantenimiento

Documentos vivos. Revisión semestral (próxima: **2027-02-08**) o tras cambio estructural / incidente grave. Cada mitigación completada actualiza el estado en el gap analysis y el registro de riesgos.
