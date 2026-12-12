# NovaMoney Testnet Faucet

HTTP service que entrega 5 NVM por usuario cada 24h. Autenticación con **Twitter OAuth 2.0 y/o Telegram Login Widget** para resistencia anti-sybil (cada usuario puede elegir cualquiera de los dos providers; namespaces de cooldown separados — `tw:<id>` para Twitter, `tg:<id>` para Telegram). Stack: Python stdlib + `eth_account`, SQLite, nginx, systemd.

## Arquitectura

```
   Usuario (browser)
        │
        │ HTTPS
        ▼
   faucet.testnet.novamoney.io (nginx + SSL)
        │
        ├── /                              → faucet.html (estático, dark theme)
        ├── /api/auth/twitter             → proxy 127.0.0.1:3003 (Twitter OAuth)
        ├── /api/auth/twitter/callback    → proxy 127.0.0.1:3003
        ├── /api/auth/telegram/callback   → proxy 127.0.0.1:3003 (verifica HMAC del bot)
        ├── /api/auth/config              → proxy 127.0.0.1:3003 (qué providers están enabled)
        ├── /api/status                   → proxy 127.0.0.1:3003
        ├── /api/claim                    → proxy 127.0.0.1:3003 → firma tx + envía
        └── /api/stats                    → proxy 127.0.0.1:3003
                                    │
                                    ▼
                            faucet-server.py
                                    │
                            ┌───────┴────────┐
                            │                │
                       SQLite DB        JSON-RPC val1
                       (claims)         (eth_sendRawTransaction)
```

**Rate limit en 3 capas** (todas con ventana de 24h):
1. Por `twitter_id` (primaria)
2. Por `wallet_address` (mismo wallet, diferente Twitter no funciona)
3. Por `ip_address` (mismo IP, diferente Twitter ni wallet no funciona)

Cualquiera de las 3 que detecte cooldown activo, bloquea el claim.

## Setup paso a paso

### Fase 1 — App de Twitter OAuth 2.0

1. Ve a https://developer.twitter.com/en/portal/dashboard
2. **Create Project** → nombre `NovaMoney`
3. Crea una **App** dentro del proyecto → nombre `novamoney-faucet`
4. Pestaña **User authentication settings** → **Set up**:
   - App permissions: **Read**
   - Type of App: **Web App, Automated App or Bot**
   - Callback URI: `https://faucet.testnet.novamoney.io/api/auth/twitter/callback`
   - Website URL: `https://testnet.novamoney.io`
   - Terms: `https://testnet.novamoney.io/privacy.html`
   - Privacy policy: `https://testnet.novamoney.io/privacy.html`
5. Save → Te da **Client ID** y **Client Secret**. Cópialos al gestor de contraseñas inmediatamente — el Secret solo se muestra una vez.

### Fase 2 — Generar wallet del faucet

En tu PC (no en val1, así la private key no toca producción más de lo necesario):

```bash
cd ~/redcripto
cargo run -p redcripto-keygen
```

Sale algo así:

```
Private key: 0x1234abcd...
Address:     0xfacef000...
```

**Guarda ambos**. La address es pública (la verás on-chain), la private key es secreta y la pondremos en `/etc/novamoney/faucet.env`.

### Fase 3 — Fundear el faucet

Desde una dirección con balance (la prefundada del génesis, por ejemplo `0x5bc23CDa7A031D38e4BD36f749f2DeeCD44963aD`), envía **10,000 NVM** a la address del faucet vía MetaMask o `eth_sendTransaction`.

10,000 NVM = 2,000 claims de 5 NVM. Cuando se vacíe, le mandas más.

Verifica:

```bash
curl -s -X POST http://<VPS_IP>:8545 -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xFAUCET_ADDR","latest"],"id":1}' \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(f'{int(r[\"result\"], 16) / 10**18} NVM')"
```

### Fase 4 — Instalar deps Python en val1

```bash
ssh root@<VPS_IP>
apt update && apt install -y python3-pip
# Use the hash-locked requirements file (CWE-1357 — full transitive lock with
# SHA-256 hashes; pip refuses any package that doesn't match).
pip3 install --require-hashes --break-system-packages -r deploy/faucet/requirements.txt
python3 -c "from eth_account import Account; print(Account.create().address)"
# Si imprime una address, todo bien.
```

### Fase 5 — Crear el directorio de datos

```bash
ssh root@<VPS_IP>
mkdir -p /var/lib/novamoney-faucet /etc/novamoney
chown novamoney:novamoney /var/lib/novamoney-faucet
chmod 750 /var/lib/novamoney-faucet
```

### Fase 6 — Escribir `/etc/novamoney/faucet.env`

Ejecutar en el servidor del faucet, reemplazando los placeholders por valores reales. Las claves nunca se comparten ni se guardan en el repositorio:

```bash
ssh root@<VPS_IP>

# Genera un SESSION_SECRET aleatorio (32 bytes hex)
SESSION_SECRET=$(openssl rand -hex 32)
echo "Session secret generado (cópialo abajo): $SESSION_SECRET"

# Escribe el archivo (sustituye los <...>)
sudo tee /etc/novamoney/faucet.env > /dev/null <<EOF
TWITTER_CLIENT_ID=<TWITTER_CLIENT_ID_AQUI>
TWITTER_CLIENT_SECRET=<TWITTER_CLIENT_SECRET_AQUI>
TWITTER_REDIRECT_URI=https://faucet.testnet.novamoney.io/api/auth/twitter/callback
# Telegram Login Widget (OPCIONAL — si no se setea, solo se ofrece Twitter)
# Setup: en BotFather → tu bot → Bot Settings → Domain → faucet.testnet.novamoney.io
# Después: copia el token desde BotFather (/mybots → tu bot → API Token)
TELEGRAM_BOT_TOKEN=<BOT_TOKEN_DE_BOTFATHER>
TELEGRAM_BOT_USERNAME=<TuFaucetBot>
FAUCET_PRIVATE_KEY=<PRIVATE_KEY_SIN_0x>
FAUCET_ADDRESS=<0x_FAUCET_ADDRESS>
SESSION_SECRET=$SESSION_SECRET
RPC_URL=http://127.0.0.1:8545
CHAIN_ID=7575757
CLAIM_AMOUNT_WEI=5000000000000000000
COOLDOWN_SECONDS=86400
DB_PATH=/var/lib/novamoney-faucet/faucet.db
LISTEN_HOST=127.0.0.1
LISTEN_PORT=3003
EOF

sudo chown root:novamoney /etc/novamoney/faucet.env
sudo chmod 640 /etc/novamoney/faucet.env
sudo ls -la /etc/novamoney/faucet.env
```

El archivo es leído por root (al iniciar systemd) y pasado al proceso `novamoney`. La private key del faucet **no es accesible** a usuarios sin sudo.

### Fase 7 — Desplegar el binario del servicio

Desde tu PC:

```bash
scp deploy/faucet/faucet-server.py root@<VPS_IP>:/usr/local/bin/novamoney-faucet
scp deploy/faucet/faucet.service root@<VPS_IP>:/etc/systemd/system/novamoney-faucet.service
scp landing/faucet.html root@<VPS_IP>:/tmp/faucet.html
```

En val1:

```bash
ssh root@<VPS_IP>
chmod +x /usr/local/bin/novamoney-faucet
cp /tmp/faucet.html /home/novamoney/node/www/landing/faucet.html
chown novamoney:novamoney /home/novamoney/node/www/landing/faucet.html
rm /tmp/faucet.html
systemctl daemon-reload
systemctl enable --now novamoney-faucet
systemctl status novamoney-faucet --no-pager
journalctl -u novamoney-faucet -n 20 --no-pager
```

Espera ver `[faucet] starting on 127.0.0.1:3003`. Si falla, los logs te dirán por qué (env var faltante, eth_account no instalado, etc.).

### Fase 8 — DNS + nginx + SSL

**1. Apunta `faucet.testnet.novamoney.io` a `<VPS_IP>`:**

En Cloudflare → DNS → Add record:
- Type: `A`
- Name: `faucet`
- IPv4: `<VPS_IP>`
- Proxy status: **DNS only** (cubo gris) — necesitamos certbot, no podemos pasar por proxy CF aún

**2. Subir config nginx:**

Desde tu PC:

```bash
scp deploy/faucet/nginx-faucet.conf root@<VPS_IP>:/etc/nginx/sites-available/faucet
```

En val1:

```bash
ssh root@<VPS_IP>
ln -s /etc/nginx/sites-available/faucet /etc/nginx/sites-enabled/
nginx -t
```

Si `nginx -t` da error por SSL cert faltante, es esperado — todavía no lo emitimos. Comenta temporalmente las líneas `ssl_certificate*` y la sección `listen 443 ssl`. Recarga nginx con solo el bloque `:80`, emite el cert, luego descomenta.

**3. Emitir SSL con certbot:**

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d faucet.testnet.novamoney.io
```

Certbot detecta nginx, emite el cert, y reescribe la config para usarlo. Reload nginx automáticamente.

**4. Verificar:**

```bash
curl -fsI https://faucet.testnet.novamoney.io/api/status
# debe responder HTTP 200 con {"signed_in":false}
```

### Fase 9 — Test end-to-end

1. Abre https://faucet.testnet.novamoney.io en tu navegador
2. Click "Sign in with X / Twitter" → completa OAuth → vuelve al faucet
3. Verifica que aparece tu handle `@tu_user`
4. Conecta MetaMask (o pega una wallet de prueba)
5. Click "Claim 5 NVM"
6. Espera ~4 segundos → mensaje de éxito con tx hash
7. Click el tx hash → abre en explorer.testnet.novamoney.io → ves la transferencia de 5 NVM
8. Intenta claim de nuevo → debe rechazarte con cooldown de 24h

## Mantenimiento

### Ver claims recientes

```bash
ssh root@<VPS_IP>
sudo -u novamoney sqlite3 /var/lib/novamoney-faucet/faucet.db \
  "SELECT datetime(claimed_at, 'unixepoch'), twitter_id, wallet_address, tx_hash, status FROM claims ORDER BY claimed_at DESC LIMIT 20;"
```

### Ver balance del faucet

```bash
curl -s https://faucet.testnet.novamoney.io/api/stats | jq
```

### Rellenar el faucet cuando se vacía

Desde MetaMask con la cuenta principal: envía 10,000 NVM más a la address del faucet. No hace falta reiniciar nada.

### Banear un usuario malicioso

```bash
ssh root@<VPS_IP>
# Por twitter_id (lo ves en la DB)
sudo -u novamoney sqlite3 /var/lib/novamoney-faucet/faucet.db \
  "INSERT INTO claims (twitter_id, wallet_address, amount_wei, ip_address, claimed_at, status) \
   VALUES ('THE_TWITTER_ID', '0x0000000000000000000000000000000000000000', '0', '0.0.0.0', strftime('%s','now') + 31536000, 'banned');"
```

Esto inserta un claim ficticio con `claimed_at` en el futuro (+1 año), que dispara el cooldown indefinidamente para ese twitter_id.

### Logs

```bash
journalctl -u novamoney-faucet -f
```

### Restart

```bash
systemctl restart novamoney-faucet
```

## Monitorización del balance

Añade al cron de salud para alertar cuando el faucet quede bajo:

```bash
sudo tee /usr/local/bin/novamoney-faucet-balance-check > /dev/null <<'BASH'
#!/bin/bash
BALANCE_NVM=$(curl -fsS https://faucet.testnet.novamoney.io/api/stats | python3 -c "import sys,json; print(json.load(sys.stdin).get('faucet_balance_nvm',0) or 0)")
if (( $(echo "$BALANCE_NVM < 500" | bc -l) )); then
    /usr/local/bin/novamoney-alert "Faucet running low: ${BALANCE_NVM} NVM left. Refill needed."
fi
BASH
sudo chmod +x /usr/local/bin/novamoney-faucet-balance-check

# Cron cada 6 horas
echo '0 */6 * * * root /usr/local/bin/novamoney-faucet-balance-check' | sudo tee -a /etc/cron.d/novamoney-ops
```

## Modelo de seguridad

| Vector | Mitigación |
|---|---|
| Bot crea 1000 cuentas Twitter y drena el faucet | OAuth requiere Twitter funcional + Twitter detecta y limita cuentas masivas |
| Mismo Twitter, varios wallets | Rate limit por `twitter_id` bloquea |
| Mismo wallet, varios Twitter | Rate limit por `wallet_address` bloquea |
| VPN rotando IPs con un Twitter | Rate limit por `twitter_id` bloquea |
| Atacante roba `FAUCET_PRIVATE_KEY` | Limita exposición: solo 10k NVM en hot wallet, resto en cold |
| Atacante roba `SESSION_SECRET` | Puede falsificar cookies. Mitiga: rota el secret cada 6 meses, fuerza re-login |
| RPC local caído | `eth_sendRawTransaction` falla, claim queda registrado como `failed`, no consume cooldown |
| Faucet vacío | Endpoint responde 503 antes de tocar la DB, no consume cooldown |

## Troubleshooting

| Síntoma | Causa | Solución |
|---|---|---|
| `eth_account not installed` al arrancar | pip no instaló | `pip3 install --require-hashes --break-system-packages -r deploy/faucet/requirements.txt` (nunca sin el lock: este host firma txs) |
| `Twitter token exchange failed: 401` | Client ID/Secret mal | Verifica `/etc/novamoney/faucet.env` |
| `Invalid or expired state` en callback OAuth | Tarda más de 10 min entre redirect y callback | Reintenta el flujo desde el inicio |
| Cookies no se mantienen entre redirects | nginx no pasa headers | Verifica `proxy_set_header X-Forwarded-Proto $scheme` |
| Tx queda `pending` siempre | RPC OK pero red congestionada | Aumenta `gasPrice` en `faucet-server.py` (línea de tx) |
| `faucet_empty` con balance > 0 | Buffer de gas insuficiente | Asegura ≥ 5.01 NVM en el faucet (cubre claim + gas) |
| 502 Bad Gateway de nginx | Servicio caído | `systemctl status novamoney-faucet` + journalctl |
