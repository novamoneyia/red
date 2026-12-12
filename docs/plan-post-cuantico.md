# Plan post-cuántico de NovaMoney

**Versión:** 1.0, 2026-11-28 · **Revisar:** cada 6 meses o ante noticias de un ordenador cuántico capaz de romper criptografía ("CRQC").

## 1. Respuesta corta: ¿se puede dejar NovaMoney preparado?

**En parte, sí, y conviene empezar ya. Por completo, todavía no.**

- **Se puede hoy:** proteger todo lo que rodea a la cadena: copias de claves, accesos SSH, tráfico web e higiene de direcciones. También se puede diseñar para cambiar de algoritmo sin rehacer el sistema ("agilidad criptográfica").
- **No se puede todavía:** que las **firmas de la propia cadena** sean resistentes a ordenadores cuánticos. Ni Cosmos SDK, ni CometBFT, ni evmos/cosmos-evm, ni Ethereum ofrecen hoy firmas post-cuánticas en producción. Cuando el ecosistema las incorpore, NovaMoney podrá adoptarlas si para entonces corre un stack mantenido (ver C5 y §4).

## 2. La amenaza, en dos frases

Un ordenador cuántico suficientemente grande podría usar el **algoritmo de Shor** para obtener una clave privada a partir de su clave pública. Eso rompe ECDSA/secp256k1 (cuentas), Ed25519 (validadores) y X25519/ECDH (cifrado de sesiones). Los **hashes** (SHA-256, keccak-256) y el **cifrado simétrico AES-256** solo pierden la mitad de su seguridad (algoritmo de Grover) y siguen siendo seguros.

Dos riesgos distintos:
- **Firmas:** el problema empieza cuando exista el ordenador cuántico. No antes.
- **Cifrado ("guardar ahora, descifrar después"):** lo que alguien copie **hoy** cifrado con curvas elípticas podrá abrirlo en el futuro. **Esto es lo urgente.**

## 3. Inventario

| Pieza | Algoritmo hoy | Riesgo cuántico | Estado / acción |
|---|---|---|---|
| Cuentas EVM y Cosmos | secp256k1 (ECDSA) | Alto en el futuro | La dirección es un hash: la clave pública **no se expone hasta la primera transacción** → Q4 |
| Claves de consenso de validadores | Ed25519 | Alto en el futuro | Sin alternativa en CometBFT hoy → Q5 |
| Hashes de la cadena (bloques, estado, direcciones) | SHA-256, keccak-256 | Bajo | ✅ Nada que hacer |
| **Copia off-site de claves (R2)** | GPG cv25519 (curva elíptica) | **Alto ya (guardar ahora, descifrar después)** | **Q1, prioritario** |
| SSH de administración | `sntrup761x25519` híbrido | Bajo | ✅ Ya negociado con tu cliente (verificado 2026-11-28) |
| HTTPS (web, RPC, Grafana, admin) | Certificados **ECDSA P-256** (desde 2026-12-04; antes RSA-2048) + intercambio X25519 (TLS 1.3) | Medio: contraseñas basic-auth grabadas hoy podrían leerse después. La clave del certificado solo autentica en el momento: el riesgo de "guardar ahora, descifrar después" está en el intercambio de claves | Requiere OpenSSL ≥ 3.5 → Q2 |
| P2P entre nodos | X25519 + ChaCha20 | Bajo: el contenido es público (bloques y transacciones) | Seguir a CometBFT |
| Sesiones del faucet (HMAC) | HMAC-SHA256 | Bajo | ✅ |

## 4. Acciones

| # | Acción | Cuándo | Notas |
|---|---|---|---|
| **Q1** | **Copia de claves con cifrado post-cuántico.** Añadir al backup de R2 una capa con un destinatario híbrido ML-KEM-768 + X25519 (p. ej. `age` ≥ 1.3, identidad generada y guardada solo en el USB de Daniel), o una capa simétrica AES-256. Volver a subir la copia y **borrar las copias antiguas** cifradas solo con curva elíptica (con orden de Daniel). | Ya | Hay que probar la restauración (C3) |
| **Q2** | **TLS híbrido post-cuántico** (`X25519MLKEM768`) en nginx: necesita OpenSSL ≥ 3.5 (Ubuntu 26.04 LTS o posterior, o un proxy delante que ya lo ofrezca). Hacerlo junto con la próxima migración o reinstalación del VPS. | Con el próximo cambio de SO | Los navegadores modernos ya lo negocian |
| **Q3** | SSH: mantener un cliente moderno (OpenSSH ≥ 9.9 para `mlkem768x25519`). Opcional: exigir solo KEX post-cuántico, tras comprobar todos los clientes (túnel de val3, scripts). | Opcional | Hoy ya se negocia `sntrup761x25519` |
| **Q4** | **Higiene de direcciones:** las reservas (tesorería, team, reserve) en direcciones que **nunca han firmado**; no reutilizar para almacenamiento largo una dirección que ya expuso su clave pública. Documentarlo para usuarios en la web. | Ya (operativo) | Sin coste |
| **Q5** | **Agilidad criptográfica de la cadena:** la mainnet debería correr un stack **mantenido** (cosmos/evm, ver C5), para poder adoptar firmas post-cuánticas (ML-DSA, FIPS 204; SLH-DSA, FIPS 205; Falcon/FN-DSA) cuando Cosmos y Ethereum las incorporen, por ejemplo mediante abstracción de cuentas. evmos v20, sin mantenimiento, no recibirá ese cambio. | Hoja de ruta mainnet | Seguir CometBFT, Cosmos SDK y la investigación post-cuántica de Ethereum |
| **Q6** | **Plan de emergencia:** si se anuncia un ordenador cuántico capaz de romper criptografía, congelar operaciones sensibles, mover fondos a direcciones sin clave expuesta y aplicar la migración de firmas disponible en ese momento. | Documentar | Revisión semestral |

## 5. Referencias

NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA). OpenSSH ≥ 9.0 (`sntrup761x25519` por defecto), ≥ 9.9 (`mlkem768x25519`). OpenSSL ≥ 3.5 (ML-KEM en TLS).

## 6. Inventario de direcciones (Q4), medido el 2026-12-11

Una cuenta está **expuesta** si ha firmado alguna vez (`sequence` > 0): su clave pública se puede recuperar de la firma de la transacción en cadena, aunque el campo `pub_key` de la cuenta salga vacío (en las cuentas EVM suele quedar vacío).

| Cuenta | Dirección | NVM | `sequence` | Estado |
|---|---|---|---|---|
| Faucet | `0x7b7592b3e2a2c3f18a3aea752417b62b4bda1623` | ≈ 2.992.560 | 237 | Expuesta (firma a diario; inevitable) |
| Team | `0x788698824557908ea83569e994d9a10f13855c5e` | ≈ 1.900.000 | 3 | Expuesta |
| Reserve | `0x8ee4ba58cea579642e2e4a8f1f607fcd0f8f8bda` | 1.000.000 | 1 | Expuesta (firmó una vez) |
| Validador 1 | `0xee4105eff321e1b1147d49846728d94ef5292753` | ≈ 695.803 | 20 | Expuesta |

**Conclusión:** ninguna de las cuentas con fondos cumple "nunca ha firmado". En la testnet el valor es nominal y no hay acción urgente. **Para la mainnet:** crear tesorería, team y reserva en direcciones que nunca firman (se generan offline, se verifica `sequence` = 0) y mover fondos solo en caso de emergencia (ver [plan-emergencia-cuantica.md](plan-emergencia-cuantica.md)). Nota para usuarios: no reutilices para guardar a largo plazo una dirección que ya firmó.
