# Plan de emergencia ante un ordenador cuántico (Q6)

**Versión:** 1.0, 2026-12-11 · **Revisar:** cada 6 meses (próxima: 2027-06) o ante cualquiera de los avisos de §1.
**Alcance:** testnet `novamoney_7575757-1` hoy y la mainnet futura. Complementa [plan-post-cuantico.md](plan-post-cuantico.md).

## 1. Cuándo se activa

Se activa si ocurre **cualquiera** de estos avisos (fuentes: NIST, CISA, comunicados de Google/IBM/otros, ePrint de IACR, equipos de Ethereum y Cosmos):

1. Alguien demuestra públicamente que rompe una clave ECDSA/secp256k1 o Ed25519 de tamaño real (no de juguete).
2. NIST o una agencia equivalente pide migrar con urgencia o adelanta sus plazos.
3. Ethereum o Cosmos declaran una emergencia criptográfica o publican una migración de firmas con fecha.

Sin aviso, no se hace nada de esto: solo la revisión semestral.

## 2. Qué se protege y en qué orden

| Prioridad | Qué | Por qué |
|---|---|---|
| 1 | Claves de validador (Ed25519) y fondos de las cuentas que **ya firmaron** | Su clave pública está expuesta en cadena: es lo primero que se podría atacar |
| 2 | Fondos de tesorería, team, reserva y faucet | Ver el inventario de Q4 en [plan-post-cuantico.md](plan-post-cuantico.md) §6 |
| 3 | Copias de claves (R2) | Ya cifradas con age híbrido (Q1); revisar que no queden copias solo-GPG |
| 4 | Accesos (SSH, HTTPS, Grafana) | Ya híbrido en SSH; HTTPS pendiente de Q2 |

## 3. Pasos, en orden

**Hora 0 a 24, contención (decide Daniel):**
1. Confirmar el aviso con **dos fuentes independientes** antes de actuar; evitar el pánico por un rumor.
2. Congelar operaciones sensibles: sin migraciones, upgrades ni propuestas de gobernanza nuevas.
3. Verificar que la copia post-cuántica de claves (`.age`) se restaura con la llave del USB (prueba C3) y que hay copia en el segundo USB.
4. Avisar a los usuarios en la web, en Telegram y en los canales sociales, en EN/ES/PT.

**Días 1 a 7, fondos:**
5. Generar direcciones nuevas que **nunca han firmado** (sin clave pública expuesta) para tesorería, team, reserva y faucet.
6. Mover los fondos de las direcciones que ya firmaron a esas direcciones nuevas. Una sola transacción por cuenta. Se hace con la firma actual mientras siga siendo segura; cuanto antes mejor.
7. Pedir a los usuarios lo mismo: mover a direcciones que no hayan firmado.

**Semanas 1 a 4, firmas:**
8. Aplicar la migración de firmas disponible en ese momento (ML-DSA, FIPS 204; SLH-DSA, FIPS 205; Falcon/FN-DSA), por ejemplo mediante abstracción de cuentas o la actualización de Cosmos SDK / CometBFT / cosmos-evm.
9. Rotar las claves de consenso de los validadores al esquema nuevo si CometBFT lo ofrece. Si aún no lo ofrece, anotar la fecha límite publicada.
10. Si la cadena corre un stack sin mantenimiento (evmos v20), esta migración **no será posible sin antes pasar a cosmos/evm**: de ahí que Q5 sea requisito de mainnet.

**Después:**
11. Retirar las copias antiguas y las claves anteriores, solo con orden expresa de Daniel.
12. Escribir un informe de lo ocurrido y actualizar este plan.

## 4. Qué se prepara ya (para que el día de la emergencia no haya sorpresas)

- Mainnet sobre un stack mantenido (cosmos/evm) para poder adoptar firmas nuevas (Q5).
- Direcciones de reserva que nunca firman: solo se mueven con una transacción cuando haga falta (Q4).
- Backup de claves con cifrado post-cuántico y restauración probada (Q1).
- Una dirección de destino vacía y preparada por cada cuenta importante, con su llave guardada fuera del VPS (pendiente; hacerlo con la mainnet).

## 5. Responsables

Hoy: Daniel decide y ejecuta; el asistente prepara y verifica. Con más validadores externos (V1–V6), cada operador rota su propia clave según este plan.
