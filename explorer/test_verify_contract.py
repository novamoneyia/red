"""Self-check for verify-contract.py (real bytecode verification).

Needs a solc binary named solc-<version>[.exe] in $SOLC_DIR (default /opt/solc).
Run: SOLC_DIR=/path/to/solc python explorer/test_verify_contract.py
A fake JSON-RPC node serves eth_getCode for "deployed" contracts.
"""
import importlib.util, json, os, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).parent
PORT, RPC_PORT = 3911, 3912
SRC = """// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;
contract Box {
    uint256 public immutable seed;
    uint256 public v;
    constructor(uint256 s) { seed = s; }
    function set(uint256 x) external { v = x + seed; }
}
"""
SRC_COMMENT = SRC.replace("contract Box {", "// same logic, different comment\ncontract Box {")
SRC_EVIL = SRC.replace("v = x + seed;", "v = x * seed;")

spec = importlib.util.spec_from_file_location("vc", HERE / "verify-contract.py")
vc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vc)
VER = sorted(vc.installed_compilers())[0]

def deployed(source, optimizer=True, fill=0xAB):
    """Runtime code as a node would hold it: immutables filled by the constructor."""
    runtime, refs = vc.compile_runtime(source, "Box", VER, optimizer, 200, "paris")
    code = bytearray(bytes.fromhex(runtime))
    for rs in refs.values():
        for r in rs:
            code[r["start"]:r["start"] + r["length"]] = bytes([fill]) * r["length"]
    return "0x" + code.hex()

A, B, C = ("0x" + c * 40 for c in "abc")
CHAIN = {A: deployed(SRC), B: deployed(SRC_COMMENT), C: "0x"}

class FakeRPC(BaseHTTPRequestHandler):
    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        body = json.dumps({"jsonrpc": "2.0", "id": 1, "result": CHAIN.get(req["params"][0].lower(), "0x")}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a): pass

threading.Thread(target=HTTPServer(("127.0.0.1", RPC_PORT), FakeRPC).serve_forever, daemon=True).start()
data = os.path.join(tempfile.mkdtemp(), "v.json")
# A legacy entry (stored before bytecode verification existed): readable, but never "verified".
D = "0x" + "d" * 40
json.dump({D: {"source": "contract Legacy {}", "name": "Legacy", "compiler": "v" + VER, "verified": 1}}, open(data, "w"))
srv = subprocess.Popen([sys.executable, str(HERE / "verify-contract.py"), str(PORT)],
                       env={**os.environ, "VERIFIED_FILE": data, "RPC_URL": f"http://127.0.0.1:{RPC_PORT}",
                            "MAX_CATALOG_BYTES": "10000"},   # tiny cap to exercise CN-002
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)
ip = iter(range(1, 1000))

def post(addr, source=SRC, name="Box", compiler=VER, optimizer=True, client=None):
    body = {"address": addr, "source": source, "name": name, "compiler": compiler,
            "optimizer": optimizer, "runs": 200, "evmVersion": "paris"}
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/verify", method="POST", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "X-Real-IP": client or f"10.0.0.{next(ip)}"})
    try:
        r = urllib.request.urlopen(req, timeout=90)
        return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)

try:
    s, r = post(A)
    assert s == 200 and r["match"] == "full", (s, r)               # exact source, immutables masked
    s, r = post(B, client="10.9.9.2")
    assert s == 200 and r["match"] == "partial", (s, r)            # only metadata (comment) differs
    s, r = post(A, source=SRC_EVIL)
    assert s == 400 and "mismatch" in r["error"], (s, r)           # different logic is rejected
    s, r = post(A, optimizer=False)
    assert s == 400 and "mismatch" in r["error"], (s, r)           # wrong settings are rejected
    s, r = post(A, compiler="0.4.11")
    assert s == 400 and "not available" in r["error"], (s, r)
    s, r = post(C)
    assert s == 400 and "No contract" in r["error"], (s, r)
    s, r = post(A, name="Nope")
    assert s == 400 and "not found" in r["error"], (s, r)
    entry = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?address={A}"))
    assert entry["bytecode_verified"] is True and entry["compiler"] == "v" + VER
    assert json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?compilers=1"))["compilers"] == [VER]
    # E3: ABI of a verified contract, recompiled from the stored source; unverified -> 404.
    abi = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?address={A}&abi=1"))["abi"]
    fns = {x["name"]: x["stateMutability"] for x in abi if x["type"] == "function"}
    assert fns == {"seed": "view", "v": "view", "set": "nonpayable"}, fns
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?address={C}&abi=1")
        raise AssertionError("abi for an unverified address must 404")
    except urllib.error.HTTPError as e:
        assert e.code == 404, e.code
    lst = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?list=1"))["contracts"]
    assert {c["address"] for c in lst} == {A, B} and all("source" not in c for c in lst), lst
    # A failed attempt on A did not overwrite the verified entry.
    assert json.load(open(data))[A]["source"] == SRC
    # Rate limit per real client; invalid input does not consume it.
    assert post("bad", client="9.9.9.9")[0] == 400
    assert post(A, client="9.9.9.9")[0] == 200
    assert post(A, client="9.9.9.9")[0] == 429
    # ABI: a cached ABI is served even to a rate-limited client; a cache miss compiles, so it
    # takes the same per-client quota as POST (B's ABI was never requested -> miss -> 429).
    def abi_get(addr, client):
        req = urllib.request.Request(f"http://127.0.0.1:{PORT}/verify?address={addr}&abi=1", headers={"X-Real-IP": client})
        try:
            return urllib.request.urlopen(req).status
        except urllib.error.HTTPError as e:
            return e.code
    # 9.9.9.9 just re-verified A, so A's cached ABI (keyed by verification time) is stale.
    assert abi_get(A, "9.9.9.9") == 429                    # miss + rate-limited client
    assert abi_get(A, "10.7.7.7") == 200                   # another client recompiles it
    assert abi_get(A, "9.9.9.9") == 200                    # now cached: no quota needed
    assert abi_get(B, "9.9.9.9") == 429
    assert abi_get(B, "10.8.8.8") == 200 and abi_get(B, "10.8.8.8") == 200   # second one from cache
    assert post(A, client="10.8.8.8")[0] == 429          # that ABI compile took 10.8.8.8's quota
    assert abi_get(D, "10.5.5.5") == 404                  # legacy, not bytecode-verified: no ABI
    # Total catalog size is capped (CN-002): a padded source that would push it over is refused,
    # and the entries already there stay readable.
    time.sleep(vc.RATE_LIMIT_SECONDS)   # 10.9.9.2 verified B just before: let its rate limit expire
    s, r = post(B, source=SRC + "\n// " + "x" * 20000, client="10.9.9.2")   # B's own submitter
    assert s == 507 and "full" in r["error"], (s, r)
    # Another client cannot replace B's verified (partial) source with comment-edited text.
    s, r = post(B, source=SRC_COMMENT + "// AUDITED\n")
    assert s == 409, (s, r)
    assert len(json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/verify?address={B}"))["source"]) < 20000
    # A malformed Content-Length is a clean 400, not an unhandled exception (CN-023).
    import http.client
    for bad in ("abc", "-1"):
        c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=10)
        c.putrequest("POST", "/verify"); c.putheader("Content-Length", bad); c.putheader("X-Real-IP", "8.8.4." + str(next(ip)))
        c.endheaders(); assert c.getresponse().status == 400, bad; c.close()
    # Corrupt catalog is never overwritten.
    open(data, "w").write("{corrupt")
    assert post(A)[0] == 500 and open(data).read() == "{corrupt"
    print(f"verify-contract self-checks (solc {VER}): OK")
finally:
    srv.terminate()
