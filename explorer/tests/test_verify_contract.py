#!/usr/bin/env python3
"""Security-focused regression suite for verify-contract.py.

Runs against a locally-running instance:  python explorer/verify-contract.py 3002
then:                                       python explorer/tests/test_verify_contract.py 3002

Dependency-free (urllib only). Covers the security/validation logic that the
TestSprite Free plan (1 auto-generated case) does not reach: address validation,
source size cap, anti-phishing content filter, system-contract protection,
invalid JSON, per-IP rate limit, the GET read-back endpoint, CORS preflight,
and unknown-path handling.

NOTE: the server rate-limits POSTs to 1 per 10s per IP, so POST cases are spaced
out. Expect ~90s total runtime.
"""
import json
import sys
import time
import urllib.request
import urllib.error

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3002
BASE = f"http://127.0.0.1:{PORT}"
RL = 10.5  # seconds to wait to clear the 10s/IP rate limit before a POST

EXISTING = "0x6a53ec57e3a756bc00d6c7bc90f16172895bae97"  # NovaDollar, pre-seeded
SYSTEM = "0x0000000000000000000000000000000000000100"

passed = 0
failed = 0


def _req(method, path, body=None, raw=None, headers=None):
    url = BASE + path
    data = None
    if raw is not None:
        data = raw.encode()
    elif body is not None:
        data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        resp = urllib.request.urlopen(req, timeout=10)
        return resp.status, resp.read().decode(), dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print(f"  PASS  {name}")
    else:
        failed += 1
        print(f"  FAIL  {name}  {detail}")


def post(addr, source="contract X {}", **extra):
    body = {"address": addr, "source": source}
    body.update(extra)
    return _req("POST", "/verify", body=body)


print(f"== verify-contract security suite against {BASE} ==")

# --- GET / OPTIONS / 404 (not rate-limited, run fast) ---
st, bd, _ = _req("GET", f"/verify?address={EXISTING}")
check("GET existing -> 200 + source", st == 200 and "source" in bd, f"got {st}")

st, bd, _ = _req("GET", "/verify?address=0x1111111111111111111111111111111111111111")
check("GET missing -> 404", st == 404, f"got {st}")

st, bd, _ = _req("GET", "/verify?address=0xBAD")
check("GET invalid address -> 400", st == 400, f"got {st}")

st, _, hdrs = _req("OPTIONS", "/verify")
allow = hdrs.get("Access-Control-Allow-Methods", "")
check("OPTIONS -> 200 + CORS Allow GET", st == 200 and "GET" in allow, f"got {st} methods={allow!r}")

st, _, _ = _req("GET", "/nope")
check("GET unknown path -> 404", st == 404, f"got {st}")

# --- Rate limit: two rapid POSTs, second must be 429 ---
time.sleep(RL)
st1, _, _ = post("0x00000000000000000000000000000000000000a1")
st2, _, _ = post("0x00000000000000000000000000000000000000a2")
check("rate limit: 1st POST 200, 2nd within 10s -> 429",
      st1 == 200 and st2 == 429, f"got {st1}, {st2}")

# --- Validation POSTs (each spaced past the rate limit) ---
cases = [
    ("POST invalid address -> 400", lambda: post("0xBAD"), 400),
    ("POST missing source -> 400", lambda: _req("POST", "/verify",
        body={"address": "0x00000000000000000000000000000000000000b1", "source": ""}), 400),
    ("POST source > 1MB -> 400", lambda: post(
        "0x00000000000000000000000000000000000000b2", source="a" * (1024 * 1024 + 10)), 400),
    ("POST anti-phishing <script> -> 400", lambda: post(
        "0x00000000000000000000000000000000000000b3",
        source="contract X { } <script>alert(1)</script>"), 400),
    ("POST system contract -> 403", lambda: post(SYSTEM), 403),
    ("POST invalid JSON -> 400", lambda: _req("POST", "/verify", raw="{not json"), 400),
    ("POST valid + GET readback -> 200/200", None, None),  # handled specially below
]

for name, fn, expect in cases:
    time.sleep(RL)
    if name.startswith("POST valid + GET"):
        addr = "0x00000000000000000000000000000000000000c9"
        st, _, _ = post(addr, source="contract Ok {}", name="Ok", compiler="0.8.19")
        stg, bdg, _ = _req("GET", f"/verify?address={addr}")
        check(name, st == 200 and stg == 200 and "contract Ok" in bdg, f"post={st} get={stg}")
    else:
        st, bd, _ = fn()
        check(name, st == expect, f"got {st}: {bd[:80]}")

print(f"\n== RESULT: {passed} passed, {failed} failed ==")
sys.exit(1 if failed else 0)
