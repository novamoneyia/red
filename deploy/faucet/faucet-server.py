#!/usr/bin/env python3
"""NovaMoney testnet faucet.

Single-file HTTP service that:
- Authenticates users with Twitter OAuth 2.0 (PKCE).
- Sends 5 NVM per 24h per Twitter account + per wallet + per IP.
- Persists users/claims to SQLite.
- Signs transactions locally with eth_account and dispatches via JSON-RPC.

Endpoints (proxied behind nginx at https://faucet.testnet.novamoney.io/):
  GET  /                          - frontend (served by nginx, not here)
  GET  /api/status                - session + cooldown info
  GET  /api/auth/twitter          - start OAuth flow
  GET  /api/auth/twitter/callback - OAuth callback
  POST /api/auth/logout           - clear session
  POST /api/claim                 - request 5 NVM (body: {wallet})
  GET  /api/stats                 - public stats (faucet balance, total claims)

Env vars (read from /etc/novamoney/faucet.env):
  TWITTER_CLIENT_ID
  TWITTER_CLIENT_SECRET
  TWITTER_REDIRECT_URI       e.g. https://faucet.testnet.novamoney.io/api/auth/twitter/callback
  FAUCET_PRIVATE_KEY         hex, no 0x prefix
  FAUCET_ADDRESS             0x... (the public address derived from the private key)
  SESSION_SECRET             random 32+ byte hex string for HMAC-signing cookies
  RPC_URL                    e.g. http://127.0.0.1:8545
  CHAIN_ID                   7575757
  CLAIM_AMOUNT_WEI           amount per claim in wei (default 5e18 = 5 NVM)
  COOLDOWN_SECONDS           cooldown per user (default 86400 = 24h)
  DB_PATH                    sqlite path (default /var/lib/novamoney-faucet/faucet.db)
  LISTEN_HOST                bind address (default 127.0.0.1)
  LISTEN_PORT                port (default 3003)
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import urllib.parse
import urllib.request
from http import cookies as http_cookies
from http.server import HTTPServer, BaseHTTPRequestHandler
from socketserver import ThreadingMixIn

try:
    from eth_account import Account
except ImportError:
    print("ERROR: eth_account not installed. Run: pip install eth-account", file=sys.stderr)
    sys.exit(1)


# ─── Config ────────────────────────────────────────────────────────────

def env(name, default=None, required=False):
    v = os.environ.get(name, default)
    if required and not v:
        print(f"ERROR: required env var {name} not set", file=sys.stderr)
        sys.exit(1)
    return v


TWITTER_CLIENT_ID = env("TWITTER_CLIENT_ID", required=True)
TWITTER_CLIENT_SECRET = env("TWITTER_CLIENT_SECRET", required=True)
TWITTER_REDIRECT_URI = env("TWITTER_REDIRECT_URI", required=True)
# Telegram Login Widget — optional second auth provider. If unset, the
# /api/auth/telegram/callback endpoint returns 503 and the frontend button is
# hidden. To enable: set both env vars and run `/setdomain` in BotFather for
# the bot, pointing it at faucet.testnet.novamoney.io.
TELEGRAM_BOT_TOKEN = env("TELEGRAM_BOT_TOKEN")
TELEGRAM_BOT_USERNAME = env("TELEGRAM_BOT_USERNAME")  # e.g. "novamoney_bot" (no @)
FAUCET_PRIVATE_KEY = env("FAUCET_PRIVATE_KEY", required=True)
FAUCET_ADDRESS = env("FAUCET_ADDRESS", required=True).lower()
SESSION_SECRET = env("SESSION_SECRET", required=True).encode()
RPC_URL = env("RPC_URL", "http://127.0.0.1:8545")
CHAIN_ID = int(env("CHAIN_ID", "7575757"))
CLAIM_AMOUNT_WEI = int(env("CLAIM_AMOUNT_WEI", str(5 * 10**18)))
COOLDOWN_SECONDS = int(env("COOLDOWN_SECONDS", "86400"))
DB_PATH = env("DB_PATH", "/var/lib/novamoney-faucet/faucet.db")
LISTEN_HOST = env("LISTEN_HOST", "127.0.0.1")
LISTEN_PORT = int(env("LISTEN_PORT", "3003"))

ADDRESS_RE = re.compile(r"^0x[0-9a-fA-F]{40}$")
SESSION_TTL_SECONDS = 14 * 24 * 3600  # 2 weeks
PUBLIC_ORIGIN = "https://faucet.testnet.novamoney.io"


# ─── Database ──────────────────────────────────────────────────────────

def db_connect():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, isolation_level=None)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def db_init():
    conn = db_connect()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            twitter_id TEXT PRIMARY KEY,
            twitter_handle TEXT NOT NULL,
            twitter_name TEXT,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS claims (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            twitter_id TEXT NOT NULL,
            wallet_address TEXT NOT NULL,
            amount_wei TEXT NOT NULL,
            tx_hash TEXT,
            ip_address TEXT,
            claimed_at INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending'
        );
        CREATE INDEX IF NOT EXISTS idx_claims_twitter ON claims(twitter_id, claimed_at DESC);
        CREATE INDEX IF NOT EXISTS idx_claims_wallet ON claims(wallet_address, claimed_at DESC);
        CREATE INDEX IF NOT EXISTS idx_claims_ip ON claims(ip_address, claimed_at DESC);
        CREATE TABLE IF NOT EXISTS used_tg_auth (
            hash TEXT PRIMARY KEY,
            used_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS oauth_states (
            state TEXT PRIMARY KEY,
            code_verifier TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );
    """)
    conn.close()


# ─── Sessions (HMAC-signed cookies) ────────────────────────────────────

def sign_session(twitter_id, twitter_handle, twitter_name):
    payload = json.dumps({
        "tid": twitter_id,
        "th": twitter_handle,
        "tn": twitter_name,
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }, separators=(",", ":")).encode()
    payload_b64 = base64.urlsafe_b64encode(payload).rstrip(b"=").decode()
    sig = hmac.new(SESSION_SECRET, payload_b64.encode(), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{sig}"


def verify_session(cookie_value):
    try:
        payload_b64, sig = cookie_value.rsplit(".", 1)
    except ValueError:
        return None
    expected = hmac.new(SESSION_SECRET, payload_b64.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padding = "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64 + padding))
    except Exception:
        return None
    if payload.get("exp", 0) < int(time.time()):
        return None
    return payload


# ─── Twitter OAuth 2.0 (PKCE) ──────────────────────────────────────────

def pkce_pair():
    code_verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(code_verifier.encode()).digest()
    ).rstrip(b"=").decode()
    return code_verifier, challenge


def twitter_authorize_url(state, challenge):
    params = {
        "response_type": "code",
        "client_id": TWITTER_CLIENT_ID,
        "redirect_uri": TWITTER_REDIRECT_URI,
        "scope": "users.read tweet.read",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    return "https://twitter.com/i/oauth2/authorize?" + urllib.parse.urlencode(params)


def twitter_exchange_code(code, code_verifier):
    body = urllib.parse.urlencode({
        "code": code,
        "grant_type": "authorization_code",
        "client_id": TWITTER_CLIENT_ID,
        "redirect_uri": TWITTER_REDIRECT_URI,
        "code_verifier": code_verifier,
    }).encode()
    creds = f"{TWITTER_CLIENT_ID}:{TWITTER_CLIENT_SECRET}".encode()
    auth = base64.b64encode(creds).decode()
    req = urllib.request.Request(
        "https://api.twitter.com/2/oauth2/token",
        data=body,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read())


def twitter_get_user(access_token):
    req = urllib.request.Request(
        "https://api.twitter.com/2/users/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read())


# ─── Telegram Login Widget verification ────────────────────────────────
# Spec: https://core.telegram.org/widgets/login#checking-authorization
# Telegram redirects the browser to the configured auth-url with query params
# (id, first_name, username, photo_url, auth_date, hash). The hash is an HMAC
# the bot can verify with its token — proves Telegram actually issued the login.

def telegram_verify_auth(params: dict) -> bool:
    """Return True iff the params constitute a valid Telegram Login signature.

    The check string is the alphabetically-sorted k=v pairs (excluding `hash`)
    joined by \n. The secret key is SHA256(bot_token). The computed HMAC-SHA256
    over (secret_key, check_string) must equal the received `hash`.
    """
    if not TELEGRAM_BOT_TOKEN:
        return False
    received_hash = params.get("hash", "")
    if not received_hash:
        return False
    check_pairs = [(k, v) for k, v in params.items() if k != "hash"]
    # The check string is "k=v" lines: a newline in a value, or anything but a plain field name as a
    # key, lets the same signed bytes be re-split into another id (audit 2026-11 #1).
    if any(not re.fullmatch(r"[a-z_]{1,32}", k) or "\n" in v for k, v in check_pairs):
        return False
    check_pairs.sort()
    check_string = "\n".join(f"{k}={v}" for k, v in check_pairs)
    secret_key = hashlib.sha256(TELEGRAM_BOT_TOKEN.encode()).digest()
    computed = hmac.new(secret_key, check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(computed, received_hash):
        return False
    # Reject stale auths. The widget redirects immediately after login, so a
    # short window suffices; single-use is enforced by telegram_consume_auth.
    try:
        auth_date = int(params.get("auth_date", "0"))
    except ValueError:
        return False
    if abs(int(time.time()) - auth_date) > TELEGRAM_AUTH_MAX_AGE:
        return False
    return True


TELEGRAM_AUTH_MAX_AGE = 600


def telegram_consume_auth(conn, received_hash) -> bool:
    """Mark a verified Telegram signature as used. False if it was already used
    (replay of a callback URL, e.g. leaked from a log or browser history)."""
    conn.execute("DELETE FROM used_tg_auth WHERE used_at < ?", (int(time.time()) - 2 * TELEGRAM_AUTH_MAX_AGE,))
    try:
        conn.execute("INSERT INTO used_tg_auth (hash, used_at) VALUES (?, ?)", (received_hash, int(time.time())))
    except sqlite3.IntegrityError:
        return False
    return True


# ─── Ethereum RPC ──────────────────────────────────────────────────────

def rpc_call(method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    req = urllib.request.Request(
        RPC_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        result = json.loads(resp.read())
    if "error" in result:
        raise RuntimeError(f"RPC error: {result['error']}")
    return result["result"]


def get_balance_wei(address):
    return int(rpc_call("eth_getBalance", [address, "latest"]), 16)


def get_nonce(address):
    return int(rpc_call("eth_getTransactionCount", [address, "pending"]), 16)


# Serializes nonce read -> sign -> broadcast so concurrent claims never reuse a
# nonce. ponytail: in-process lock, assumes a single faucet process (systemd
# unit); a multi-instance deploy would need a persistent nonce allocator.
SEND_LOCK = threading.Lock()


class TxRejected(Exception):
    """The node definitively rejected the tx (JSON-RPC error): nothing was sent."""


def sign_claim_tx(to_address, nonce):
    tx = {
        "nonce": nonce,
        "gasPrice": 1_000_000_000,  # 1 gwei
        "gas": 21000,
        "to": bytes.fromhex(to_address[2:] if to_address.startswith("0x") else to_address),
        "value": CLAIM_AMOUNT_WEI,
        "data": b"",
        "chainId": CHAIN_ID,
    }
    signed = Account.sign_transaction(tx, FAUCET_PRIVATE_KEY)
    raw = signed.raw_transaction.hex() if hasattr(signed, "raw_transaction") else signed.rawTransaction.hex()
    tx_hash = signed.hash.hex()
    return ("0x" + raw.removeprefix("0x"), "0x" + tx_hash.removeprefix("0x"))


def broadcast(raw):
    """Send a signed tx. Raises TxRejected only when the node answered with an
    error; any transport failure (timeout, reset) propagates as-is because the
    node may have accepted the tx before the response was lost."""
    try:
        return rpc_call("eth_sendRawTransaction", [raw])
    except RuntimeError as e:
        if "already known" in str(e).lower():
            return None  # node already has this exact tx: it was sent
        raise TxRejected(str(e)) from e


# ─── Business logic ────────────────────────────────────────────────────

def seconds_until_next_claim(conn, twitter_id, wallet, ip):
    now = int(time.time())
    cutoff = now - COOLDOWN_SECONDS
    rows = conn.execute("""
        SELECT MAX(claimed_at) FROM claims
        WHERE (twitter_id = ? OR wallet_address = ? OR ip_address = ?)
          AND claimed_at > ?
          AND status != 'failed'
    """, (twitter_id, wallet.lower() if wallet else "", ip, cutoff)).fetchone()
    last = rows[0] if rows and rows[0] else 0
    if not last:
        return 0
    return max(0, (last + COOLDOWN_SECONDS) - now)


def record_claim(conn, twitter_id, wallet, ip, tx_hash, status):
    now = int(time.time())
    conn.execute("""
        INSERT INTO claims (twitter_id, wallet_address, amount_wei, tx_hash, ip_address, claimed_at, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (twitter_id, wallet.lower(), str(CLAIM_AMOUNT_WEI), tx_hash, ip, now, status))


def upsert_user(conn, twitter_id, handle, name):
    now = int(time.time())
    conn.execute("""
        INSERT INTO users (twitter_id, twitter_handle, twitter_name, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(twitter_id) DO UPDATE SET twitter_handle=excluded.twitter_handle, twitter_name=excluded.twitter_name
    """, (twitter_id, handle, name, now))


# ─── HTTP handler ──────────────────────────────────────────────────────

class Handler(BaseHTTPRequestHandler):
    server_version = "NovaMoneyFaucet/1.0"

    def log_message(self, fmt, *args):
        # Strip query strings: OAuth/Telegram callbacks carry auth material there.
        msg = re.sub(r"\?\S*", "?<redacted>", fmt % args)
        sys.stderr.write(f"[faucet] {self.address_string()} - {msg}\n")

    def _send_json(self, status, payload, extra_headers=None):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _send_redirect(self, location, extra_headers=None):
        self.send_response(302)
        self.send_header("Location", location)
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()

    def _get_session(self):
        cookie_header = self.headers.get("Cookie", "")
        c = http_cookies.SimpleCookie()
        try:
            c.load(cookie_header)
        except Exception:
            return None
        if "fsession" not in c:
            return None
        return verify_session(c["fsession"].value)

    def _client_ip(self):
        return self.headers.get("X-Real-IP") or self.headers.get("X-Forwarded-For", "").split(",")[0].strip() or self.client_address[0]

    def _read_json_body(self, max_bytes=4096):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if not 0 <= length <= max_bytes:     # negative would read to EOF (CN-023)
            return None
        try:
            return json.loads(self.rfile.read(length))
        except Exception:
            return None

    # ─── routes ───────────────────────────────────────────────────────

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        path = url.path
        if path == "/api/status":
            return self.route_status()
        if path == "/api/auth/twitter":
            return self.route_oauth_start()
        if path == "/api/auth/twitter/callback":
            return self.route_oauth_callback(urllib.parse.parse_qs(url.query))
        if path == "/api/auth/telegram/callback":
            return self.route_telegram_callback(urllib.parse.parse_qs(url.query))
        if path == "/api/auth/config":
            return self.route_auth_config()
        if path == "/api/stats":
            return self.route_stats()
        self.send_error(404, "Not found")

    def do_POST(self):
        if self.path == "/api/claim":
            return self.route_claim()
        if self.path == "/api/auth/logout":
            return self.route_logout()
        self.send_error(404, "Not found")

    def route_status(self):
        conn = db_connect()
        sess = self._get_session()
        if not sess:
            self._send_json(200, {"signed_in": False})
            conn.close()
            return
        ip = self._client_ip()
        cooldown = seconds_until_next_claim(conn, sess["tid"], None, ip)
        conn.close()
        self._send_json(200, {
            "signed_in": True,
            "twitter_handle": sess["th"],
            "twitter_name": sess.get("tn"),
            "cooldown_seconds": cooldown,
            "claim_amount_nvm": CLAIM_AMOUNT_WEI / 10**18,
        })

    def route_oauth_start(self):
        state = secrets.token_urlsafe(24)
        code_verifier, challenge = pkce_pair()
        conn = db_connect()
        conn.execute(
            "INSERT INTO oauth_states (state, code_verifier, created_at) VALUES (?, ?, ?)",
            (state, code_verifier, int(time.time())),
        )
        # garbage-collect old states (> 10 min)
        conn.execute("DELETE FROM oauth_states WHERE created_at < ?", (int(time.time()) - 600,))
        conn.close()
        # Bind the state to this browser. The callback rejects any state value
        # whose cookie does not match — defeats login-CSRF where an attacker
        # gets the victim to complete THEIR oauth flow (CWE-352).
        state_cookie = http_cookies.SimpleCookie()
        state_cookie["fstate"] = state
        state_cookie["fstate"]["path"] = "/api/auth/twitter"
        state_cookie["fstate"]["max-age"] = 600
        state_cookie["fstate"]["httponly"] = True
        state_cookie["fstate"]["secure"] = True
        state_cookie["fstate"]["samesite"] = "Lax"
        self._send_redirect(
            twitter_authorize_url(state, challenge),
            extra_headers=[("Set-Cookie", state_cookie["fstate"].OutputString())],
        )

    def route_oauth_callback(self, query):
        code = (query.get("code") or [""])[0]
        state = (query.get("state") or [""])[0]
        if not code or not state:
            self.send_error(400, "Missing code or state")
            return
        # Verify the state cookie matches the URL state — without this, an
        # attacker who initiates their own oauth flow can ship the callback URL
        # to a victim and log the victim into the attacker's Twitter session.
        cookie_header = self.headers.get("Cookie", "")
        c = http_cookies.SimpleCookie()
        try:
            c.load(cookie_header)
        except Exception:
            c = http_cookies.SimpleCookie()
        cookie_state = c["fstate"].value if "fstate" in c else ""
        if not cookie_state or not hmac.compare_digest(cookie_state, state):
            self.send_error(400, "State mismatch")
            return
        conn = db_connect()
        # Filter by created_at to enforce TTL on the read path too (CWE-294).
        row = conn.execute(
            "SELECT code_verifier FROM oauth_states WHERE state = ? AND created_at > ?",
            (state, int(time.time()) - 600),
        ).fetchone()
        if not row:
            conn.close()
            self.send_error(400, "Invalid or expired state")
            return
        code_verifier = row[0]
        conn.execute("DELETE FROM oauth_states WHERE state = ?", (state,))

        try:
            tok = twitter_exchange_code(code, code_verifier)
        except Exception as e:
            conn.close()
            sys.stderr.write(f"[faucet] twitter_token_exchange_failed: {e}\n")
            self.send_error(502, "Twitter token exchange failed")
            return

        try:
            me = twitter_get_user(tok["access_token"])
        except Exception as e:
            conn.close()
            sys.stderr.write(f"[faucet] twitter_user_fetch_failed: {e}\n")
            self.send_error(502, "Twitter user fetch failed")
            return

        u = me.get("data", {})
        tid = str(u.get("id", ""))
        handle = u.get("username", "")
        name = u.get("name", "")
        if not tid or not handle:
            conn.close()
            self.send_error(502, "Twitter returned no user info")
            return

        upsert_user(conn, tid, handle, name)
        conn.close()

        session_value = sign_session(tid, handle, name)
        cookie = http_cookies.SimpleCookie()
        cookie["fsession"] = session_value
        cookie["fsession"]["path"] = "/"
        cookie["fsession"]["max-age"] = SESSION_TTL_SECONDS
        cookie["fsession"]["httponly"] = True
        cookie["fsession"]["secure"] = True
        cookie["fsession"]["samesite"] = "Lax"
        # Clear the fstate cookie now that we've consumed it.
        cookie["fstate"] = ""
        cookie["fstate"]["path"] = "/api/auth/twitter"
        cookie["fstate"]["max-age"] = 0
        cookie["fstate"]["httponly"] = True
        cookie["fstate"]["secure"] = True
        cookie["fstate"]["samesite"] = "Lax"
        self._send_redirect(
            PUBLIC_ORIGIN + "/",
            extra_headers=[
                ("Set-Cookie", cookie["fsession"].OutputString()),
                ("Set-Cookie", cookie["fstate"].OutputString()),
            ],
        )

    def route_telegram_callback(self, query):
        """Validate Telegram Login Widget signature and create a session.

        Telegram redirects here as GET with the params from the widget. We
        verify the HMAC, namespace the user under `tg:<id>` to keep the cooldown
        independent from Twitter users, and set the same `fsession` cookie.
        """
        if not TELEGRAM_BOT_TOKEN:
            self.send_error(503, "Telegram auth disabled")
            return
        # parse_qs returns lists — flatten to a plain dict[str, str].
        params = {k: v[0] for k, v in query.items() if v}
        # Bind the login to this browser (CN-008): `n` comes from our own auth-url and must
        # match the `ftg` cookie set by /api/auth/config. It is not part of Telegram's signature.
        nonce = params.pop("n", "")
        c = http_cookies.SimpleCookie()
        try:
            c.load(self.headers.get("Cookie", ""))
        except Exception:
            c = http_cookies.SimpleCookie()
        cookie_nonce = c["ftg"].value if "ftg" in c else ""
        if not nonce or not cookie_nonce or not hmac.compare_digest(cookie_nonce, nonce):
            self.send_error(400, "State mismatch")
            return
        if not telegram_verify_auth(params):
            self.send_error(400, "Invalid Telegram signature")
            return
        tg_id = params.get("id", "").strip()
        if not tg_id.isdigit():
            self.send_error(400, "Missing or invalid Telegram id")
            return
        # `tg:` prefix is reused as the session's tid value so the cooldown
        # query (WHERE twitter_id = ?) is automatically scoped — a Telegram
        # user with id=42 never collides with the Twitter user with id=42.
        tid = f"tg:{tg_id}"
        handle = params.get("username") or f"tg{tg_id}"
        name = params.get("first_name") or handle
        conn = db_connect()
        if not telegram_consume_auth(conn, params["hash"]):
            conn.close()
            self.send_error(400, "Telegram login already used")
            return
        upsert_user(conn, tid, handle, name)
        conn.close()

        session_value = sign_session(tid, handle, name)
        cookie = http_cookies.SimpleCookie()
        cookie["fsession"] = session_value
        cookie["fsession"]["path"] = "/"
        cookie["fsession"]["max-age"] = SESSION_TTL_SECONDS
        cookie["fsession"]["httponly"] = True
        cookie["fsession"]["secure"] = True
        cookie["fsession"]["samesite"] = "Lax"
        self._send_redirect(
            PUBLIC_ORIGIN + "/",
            extra_headers=[("Set-Cookie", cookie["fsession"].OutputString())],
        )

    def route_auth_config(self):
        """Public config the frontend reads to know which providers to show.

        When Telegram is enabled it also issues a per-browser nonce (cookie `ftg` + JSON
        `telegram_nonce`) that the frontend appends to the Telegram auth-url (CN-008).
        """
        telegram_enabled = bool(TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME)
        body = {
            "twitter_enabled": bool(TWITTER_CLIENT_ID),
            "telegram_enabled": telegram_enabled,
            "telegram_bot_username": TELEGRAM_BOT_USERNAME if TELEGRAM_BOT_TOKEN else None,
        }
        headers = []
        if telegram_enabled:
            nonce = secrets.token_urlsafe(16)
            ck = http_cookies.SimpleCookie()
            ck["ftg"] = nonce
            ck["ftg"]["path"] = "/api/auth/telegram"
            ck["ftg"]["max-age"] = 600
            ck["ftg"]["httponly"] = True
            ck["ftg"]["secure"] = True
            ck["ftg"]["samesite"] = "Lax"
            body["telegram_nonce"] = nonce
            headers.append(("Set-Cookie", ck["ftg"].OutputString()))
        self._send_json(200, body, extra_headers=headers)

    def route_logout(self):
        cookie = http_cookies.SimpleCookie()
        cookie["fsession"] = ""
        cookie["fsession"]["path"] = "/"
        cookie["fsession"]["max-age"] = 0
        cookie["fsession"]["httponly"] = True
        cookie["fsession"]["secure"] = True
        cookie["fsession"]["samesite"] = "Lax"
        self._send_json(200, {"ok": True}, extra_headers=[("Set-Cookie", cookie["fsession"].OutputString())])

    def route_claim(self):
        sess = self._get_session()
        if not sess:
            return self._send_json(401, {"error": "not_signed_in"})
        body = self._read_json_body()
        if not isinstance(body, dict) or not isinstance(body.get("wallet"), str):
            return self._send_json(400, {"error": "missing_wallet"})
        wallet = body["wallet"].strip()
        if not ADDRESS_RE.match(wallet):
            return self._send_json(400, {"error": "invalid_wallet"})
        wallet = wallet.lower()
        ip = self._client_ip()

        conn = db_connect()
        # Atomic: cooldown check + slot reservation in a single write transaction.
        # Without this, two concurrent POSTs from the same session both pass the
        # cooldown check before either records a claim, draining the faucet at 2x.
        # BEGIN IMMEDIATE acquires the write lock up front; a second concurrent
        # request blocks (or fails with `database is locked`) and is told to retry.
        # The actual on-chain tx is sent AFTER commit so the lock isn't held
        # across the slow network call.
        try:
            conn.execute("BEGIN IMMEDIATE")
        except sqlite3.OperationalError as e:
            conn.close()
            if "locked" in str(e):
                return self._send_json(429, {"error": "concurrent_claim"})
            raise

        try:
            cooldown = seconds_until_next_claim(conn, sess["tid"], wallet, ip)
            if cooldown > 0:
                conn.execute("ROLLBACK")
                conn.close()
                return self._send_json(429, {"error": "cooldown", "seconds_remaining": cooldown})
            # Reserve the slot BEFORE sending the tx. `seconds_until_next_claim`
            # filters out only `status='failed'`, so a `reserved` row counts as
            # used and blocks parallel callers.
            record_claim(conn, sess["tid"], wallet, ip, None, "reserved")
            conn.execute("COMMIT")
        except Exception:
            try:
                conn.execute("ROLLBACK")
            except Exception:
                pass
            conn.close()
            raise

        # Verify faucet has enough balance (+ small buffer for gas)
        try:
            faucet_balance = get_balance_wei(FAUCET_ADDRESS)
        except Exception as e:
            # Mark the reserved row as failed so the cooldown is released next cycle.
            try:
                conn.execute(
                    "UPDATE claims SET status='failed' WHERE twitter_id=? AND wallet_address=? AND status='reserved' AND tx_hash IS NULL",
                    (sess["tid"], wallet),
                )
            except Exception:
                pass
            conn.close()
            # Log full error server-side; redact for client to avoid info disclosure (CWE-209).
            sys.stderr.write(f"[faucet] rpc_unavailable: {e}\n")
            return self._send_json(503, {"error": "rpc_unavailable"})
        if faucet_balance < CLAIM_AMOUNT_WEI + 10**16:  # 0.01 NVM buffer for gas
            try:
                conn.execute(
                    "UPDATE claims SET status='failed' WHERE twitter_id=? AND wallet_address=? AND status='reserved' AND tx_hash IS NULL",
                    (sess["tid"], wallet),
                )
            except Exception:
                pass
            conn.close()
            return self._send_json(503, {"error": "faucet_empty"})

        # Persist the signed tx hash BEFORE broadcasting (status 'sending'). Only a
        # definitive node rejection releases the cooldown; a lost response keeps
        # the row in 'unknown' so a retry cannot pay the same user twice.
        # ponytail: 'unknown' rows are not reconciled automatically — check the
        # hash on the explorer; a reconciler is only worth it if these pile up.
        reserved = (sess["tid"], wallet)
        try:
            with SEND_LOCK:
                raw, tx_hash = sign_claim_tx(wallet, get_nonce(FAUCET_ADDRESS))
                conn.execute(
                    "UPDATE claims SET status='sending', tx_hash=? WHERE twitter_id=? AND wallet_address=? AND status='reserved' AND tx_hash IS NULL",
                    (tx_hash, *reserved),
                )
                broadcast(raw)
        except TxRejected as e:
            conn.execute(
                "UPDATE claims SET status='failed' WHERE twitter_id=? AND wallet_address=? AND status IN ('reserved','sending')",
                reserved,
            )
            conn.close()
            sys.stderr.write(f"[faucet] tx_rejected: {e}\n")
            return self._send_json(502, {"error": "tx_failed"})
        except Exception as e:
            # Nonce lookup failed before signing -> nothing sent, release.
            # Otherwise the outcome is ambiguous -> keep the slot used.
            conn.execute(
                "UPDATE claims SET status=CASE WHEN status='reserved' THEN 'failed' ELSE 'unknown' END "
                "WHERE twitter_id=? AND wallet_address=? AND status IN ('reserved','sending')",
                reserved,
            )
            conn.close()
            sys.stderr.write(f"[faucet] tx_send_ambiguous: {e}\n")
            return self._send_json(502, {"error": "tx_failed"})

        # Promote to sent.
        conn.execute(
            "UPDATE claims SET status='sent' WHERE twitter_id=? AND wallet_address=? AND status='sending' AND tx_hash=?",
            (*reserved, tx_hash),
        )
        conn.close()
        self._send_json(200, {
            "ok": True,
            "tx_hash": tx_hash,
            "amount_nvm": CLAIM_AMOUNT_WEI / 10**18,
            "explorer_url": f"https://explorer.testnet.novamoney.io/tx/{tx_hash}",
        })

    def route_stats(self):
        conn = db_connect()
        total = conn.execute("SELECT COUNT(*) FROM claims WHERE status = 'sent'").fetchone()[0]
        unique_users = conn.execute("SELECT COUNT(DISTINCT twitter_id) FROM claims WHERE status = 'sent'").fetchone()[0]
        conn.close()
        try:
            balance_wei = get_balance_wei(FAUCET_ADDRESS)
        except Exception:
            balance_wei = None
        self._send_json(200, {
            "total_claims": total,
            "unique_users": unique_users,
            "claim_amount_nvm": CLAIM_AMOUNT_WEI / 10**18,
            "cooldown_seconds": COOLDOWN_SECONDS,
            "faucet_balance_nvm": (balance_wei / 10**18) if balance_wei is not None else None,
            "faucet_address": FAUCET_ADDRESS,
        })


class ThreadingHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    db_init()
    print(f"[faucet] starting on {LISTEN_HOST}:{LISTEN_PORT}", file=sys.stderr)
    print(f"[faucet] faucet address: {FAUCET_ADDRESS}", file=sys.stderr)
    print(f"[faucet] chain id: {CHAIN_ID}, claim: {CLAIM_AMOUNT_WEI / 10**18} NVM, cooldown: {COOLDOWN_SECONDS}s", file=sys.stderr)
    server = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("[faucet] shutting down", file=sys.stderr)


if __name__ == "__main__":
    main()
