# Security hardening configs

Configuraciones de hardening de seguridad aplicadas en val1 tras la auditoría del 2026-05-12.

## Archivos

| Archivo | Destino en val1 | Propósito |
|---|---|---|
| `nginx-security.conf` | `/etc/nginx/conf.d/security.conf` | TLS deprecation, server_tokens off, rate limit zones |
| `nginx-security-headers.conf` | `/etc/nginx/snippets/security-headers.conf` | HSTS, X-Frame-Options, CSP-like headers — include en cada server block |
| `verify-contract.service` | `/etc/systemd/system/verify-contract.service` | Systemd unit del endpoint /verify (corre como novamoney en port 3002) |
| `nginx-novamoney-site.conf` | `/etc/nginx/sites-enabled/novamoney` | vhosts (landing, explorer, rpc, api, grafana, ide, scan) |
| `rpc-guard.py` + `rpc-guard.service` | `/usr/local/bin/novamoney-rpc-guard`, `novamoney-rpc-guard.service` | Proxy :8547 delante de evmosd :8545: lotes ≤10 y 2 llamadas EVM simultáneas (auditoría 2026-11 #13). Instalar con `apply-rpc-api-2026-11.sh` |

## Lo que arregla la tanda

| Hallazgo | Severidad | Fix aplicado |
|---|---|---|
| TLSv1.0/1.1 aceptados | Critical | `/etc/nginx/nginx.conf` editado: solo TLSv1.2 + TLSv1.3 |
| Sin headers de seguridad | Medium | Include snippet en cada server block (landing, explorer, rpc, api, ide, grafana) |
| Sin rate limit en RPC público | High | `limit_req zone=rpc_limit burst=100 nodelay` |
| nginx version en Server header | Medium | `server_tokens off` |
| admin.html accesible sin auth server-side | Medium | `location = /admin.html { return 404; }` en cada server |
| verify-contract acepta cualquier address | Critical | Blocklist `SYSTEM_CONTRACTS` + SUSPICIOUS_PATTERNS |
| Puerto 3000 con http.server expuesto | High | `novamoney-web.service` deshabilitado + regla UFW removida |
| Backup `landing.bak.20260422-0305/` expuesto | Medium | Borrado |

## Lo que quedó pendiente (necesita cambios de código del nodo)

- **C-1**: Validator keys en `ps aux` — requiere modificar `crates/node/src/main.rs` para aceptar `--validator-key-file` y leer desde archivo. Las claves ya existen en `/home/novamoney/node/keys/val{1,2}.key`. Cambiar el systemd unit a usar `--validator-key-file` en lugar de pasar el hex en la línea de comandos.
- **M-4**: API en `8546` bind a `0.0.0.0` en vez de `127.0.0.1`. Requiere flag de CLI o cambio en el binario.
- **M-5**: GraphQL playground en producción. Requiere flag para desactivarlo.

## Cómo reaplicar en otro nodo

```bash
# 1. Configs nginx
scp deploy/security/nginx-security.conf root@<host>:/etc/nginx/conf.d/security.conf
scp deploy/security/nginx-security-headers.conf root@<host>:/etc/nginx/snippets/security-headers.conf

# 2. Edit /etc/nginx/nginx.conf: cambiar `ssl_protocols TLSv1 TLSv1.1 TLSv1.2 TLSv1.3;` por `ssl_protocols TLSv1.2 TLSv1.3;`

# 3. Verify contract systemd unit
scp deploy/security/verify-contract.service root@<host>:/etc/systemd/system/
#    (verify-contract.py ya trae SYSTEM_CONTRACTS y SUSPICIOUS_PATTERNS; el antiguo patch-verify-contract.py se borró)
scp explorer/verify-contract.py root@<host>:/usr/local/bin/novamoney-verify-contract
ssh root@<host> 'systemctl daemon-reload && systemctl enable --now verify-contract'

# 4. nginx test + reload
ssh root@<host> 'nginx -t && systemctl reload nginx'
```

## fail2ban: basic-auth brute force (CN-013b, 2026-11-22)

`fail2ban-nginx-http-auth.local` → `/etc/fail2ban/jail.d/nginx-http-auth.local`. Bans an IP after 5 failed basic-auth attempts (Grafana and explorer `admin.html`) within 10 min, for 2 h (DEFAULT in `jail.local`). It reads `/var/log/nginx/error.log`, so it sets `backend = auto`: the DEFAULT backend is `systemd`. Check with `fail2ban-client status nginx-http-auth`.

## Strict CSP (CN-005b / CN-002, 2026-11-22)

`csp-externalize.py` rewrote the landing/explorer pages so they need no inline JS: inline `on*=` handlers became declarative `data-*` actions dispatched by `js/actions.js` (same file in `landing/js/` and `explorer/js/`), and inline `<script>` blocks moved to `js/<page>.js`. The `$csp_script_src` map in `nginx-novamoney-site.conf` is now `'self'` everywhere except the IDE (`'self' 'wasm-unsafe-eval' blob:`) and Grafana (`'unsafe-inline'`, its own bootstrap script). New pages must follow the same rule or they break silently.
