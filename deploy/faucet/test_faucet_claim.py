"""Self-checks for the faucet claim path (double-pay, nonce race, Telegram replay,
log redaction). Run: python deploy/faucet/test_faucet_claim.py  (needs eth-account)."""
import importlib.util, json, os, socket, sqlite3, sys, tempfile, threading, time
from pathlib import Path

from eth_account import Account

acct = Account.create()
tmp = tempfile.mkdtemp()
os.environ.update({
    "TWITTER_CLIENT_ID": "x", "TWITTER_CLIENT_SECRET": "x", "TWITTER_REDIRECT_URI": "x",
    "FAUCET_PRIVATE_KEY": acct.key.hex(), "FAUCET_ADDRESS": acct.address,
    "SESSION_SECRET": "s", "DB_PATH": os.path.join(tmp, "f.db"), "TELEGRAM_BOT_TOKEN": "t",
})
spec = importlib.util.spec_from_file_location("faucet", Path(__file__).with_name("faucet-server.py"))
f = importlib.util.module_from_spec(spec)
spec.loader.exec_module(f)
f.db_init()

sent_nonces = []
mode = {"send": "ok"}

def fake_rpc(method, params):
    if method == "eth_getBalance":
        return hex(10**24)
    if method == "eth_getTransactionCount":
        n = len(sent_nonces)
        time.sleep(0.05)  # widen the read->send window to expose races
        return hex(n)
    if method == "eth_sendRawTransaction":
        if mode["send"] == "timeout":
            raise socket.timeout("read timed out")  # node may have accepted it
        if mode["send"] == "reject":
            raise RuntimeError("RPC error: {'message': 'insufficient fee'}")
        tx = Account.recover_transaction(params[0])  # noqa: F841 (valid signature)
        from eth_account._utils.legacy_transactions import Transaction
        sent_nonces.append(Transaction.from_bytes(bytes.fromhex(params[0][2:])).nonce)
        return "0xhash"
    raise AssertionError(method)

f.rpc_call = fake_rpc

def claim(tid, wallet, ip):
    h = object.__new__(f.Handler)
    out = {}
    h._get_session = lambda: {"tid": tid}
    h._read_json_body = lambda: {"wallet": wallet}
    h._client_ip = lambda: ip
    h._send_json = lambda status, payload, extra_headers=None: out.update(status=status, payload=payload)
    h.route_claim()
    return out

def status_of(tid):
    c = sqlite3.connect(os.environ["DB_PATH"])
    rows = c.execute("SELECT status, tx_hash FROM claims WHERE twitter_id=? ORDER BY id", (tid,)).fetchall()
    c.close()
    return rows

W = lambda i: "0x" + f"{i:040x}"

# 1. Lost response after broadcast: slot stays used -> no second payout.
mode["send"] = "timeout"
assert claim("u1", W(1), "1.1.1.1")["status"] == 502
assert status_of("u1")[0][0] == "unknown" and status_of("u1")[0][1].startswith("0x")
mode["send"] = "ok"
r = claim("u1", W(1), "1.1.1.1")
assert r["status"] == 429 and r["payload"]["error"] == "cooldown", r

# 2. Definitive node rejection: cooldown released, retry succeeds.
mode["send"] = "reject"
assert claim("u2", W(2), "2.2.2.2")["status"] == 502
assert status_of("u2")[0][0] == "failed"
mode["send"] = "ok"
r = claim("u2", W(2), "2.2.2.2")
assert r["status"] == 200, r
assert status_of("u2")[-1][0] == "sent" and status_of("u2")[-1][1] == r["payload"]["tx_hash"]

# 3. Concurrent claims from different users never reuse a nonce.
sent_nonces.clear()
ts = [threading.Thread(target=claim, args=(f"c{i}", W(100 + i), f"9.9.9.{i}")) for i in range(5)]
[t.start() for t in ts]; [t.join() for t in ts]
assert sorted(sent_nonces) == list(range(5)), sent_nonces

# 4. Telegram signature is single-use.
c = f.db_connect()
assert f.telegram_consume_auth(c, "abc") is True
assert f.telegram_consume_auth(c, "abc") is False
c.close()

# 4b. Telegram login is bound to this browser (CN-008): the callback needs the `n` nonce that
#     /api/auth/config put in the `ftg` cookie; `n` itself is ours, not part of Telegram's signature.
import hashlib, hmac as _hmac
def tg_query(n=None, tg_id="777", **extra):
    p = {"id": tg_id, "first_name": "Ana", "username": "ana", "auth_date": str(int(time.time())), **extra}
    chk = "\n".join(f"{k}={v}" for k, v in sorted(p.items()))
    p["hash"] = _hmac.new(hashlib.sha256(b"t").digest(), chk.encode(), hashlib.sha256).hexdigest()
    if n is not None:
        p["n"] = n
    return {k: [v] for k, v in p.items()}
def tg_call(query, cookie=""):
    h = object.__new__(f.Handler)
    h.headers = {"Cookie": cookie}
    out = {}
    h.send_error = lambda code, msg=None: out.update(code=code, msg=msg)
    h._send_redirect = lambda url, extra_headers=(): out.update(code=302, url=url)
    h.route_telegram_callback(query)
    return out
assert tg_call(tg_query(n="N1", tg_id="701"), cookie="ftg=N1")["code"] == 302           # same browser: ok
assert tg_call(tg_query(n="N1", tg_id="702"), cookie="ftg=OTHER")["code"] == 400        # someone else's link
assert tg_call(tg_query(tg_id="703"), cookie="ftg=N1")["code"] == 400                   # no nonce
assert tg_call(tg_query(n="N1", tg_id="704"))["code"] == 400                            # no cookie
# Audit 2026-11 #1: correctly signed, but the check string could be re-split into another id.
r = tg_call(tg_query(n="N1", tg_id="705", first_name="Ana\nid=1"), cookie="ftg=N1")
assert r["code"] == 400 and "signature" in r["msg"], r                                   # newline in a value
r = tg_call(tg_query(n="N1", tg_id="706", **{"x\nid": "1"}), cookie="ftg=N1")
assert r["code"] == 400 and "signature" in r["msg"], r                                   # key is not a field name

# 5. Query strings never reach the log.
h = object.__new__(f.Handler)
h.address_string = lambda: "127.0.0.1"
import io
buf, sys.stderr = io.StringIO(), io.StringIO()
h.log_message('"%s" %s %s', "GET /api/auth/telegram/callback?id=1&hash=deadbeef HTTP/1.1", "302", "-")
logged, sys.stderr = sys.stderr.getvalue(), sys.__stderr__
assert "deadbeef" not in logged and "<redacted>" in logged, logged

print("faucet claim self-checks: OK")
