"""Catalog-write rules of verify-contract.py, without solc or a node (both stubbed).

Run: python explorer/test_verify_catalog.py
Regression for the 2026-11 audit findings:
  - catalog-overwrite-downgrade-full-to-partial (a verified entry is not replaceable by a partial match)
  - catalog-global-quota-no-per-submitter-accounting (per-submitter share, bytes measured as written)
"""
import importlib.util, json, os, tempfile, threading, urllib.error, urllib.request
from pathlib import Path

tmp = tempfile.mkdtemp()
os.environ.update(VERIFIED_FILE=os.path.join(tmp, "v.json"), MAX_CATALOG_BYTES="200000", MAX_BYTES_PER_SUBMITTER="60000")
spec = importlib.util.spec_from_file_location("vc", Path(__file__).parent / "verify-contract.py")
vc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vc)
vc.RATE_LIMIT_SECONDS = 0
vc.get_code = lambda addr: "0x6001"
ORIGINAL = "contract C {}"
# The deployer's exact source compiles to the deployed code (full); any other text differs only in metadata (partial).
vc.compile_runtime = lambda src, *a: ("6001", {})
vc.compare_bytecode = lambda code, runtime, imm, _cur=[None]: "full" if _cur[0] == ORIGINAL else "partial"
cur = vc.compare_bytecode.__defaults__[0]

srv = vc.ThreadingHTTPServer(("127.0.0.1", 0), vc.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/verify"


def post(addr, source, ip):
    cur[0] = source
    body = json.dumps({"address": addr, "source": source, "name": "C", "compiler": "0.8.20", "runs": 200}).encode()
    req = urllib.request.Request(URL, data=body, method="POST", headers={"Content-Type": "application/json", "X-Real-IP": ip})
    try:
        return urllib.request.urlopen(req, timeout=10).status
    except urllib.error.HTTPError as e:
        return e.code


def get(addr):
    return json.load(urllib.request.urlopen(f"{URL}?address={addr}", timeout=10))


A, B = "0x" + "a" * 40, "0x" + "b" * 40
try:
    # 1. Overwrite: the deployer's full match cannot be replaced by someone else's comment-edited source.
    assert post(A, ORIGINAL, "198.51.100.1") == 200 and get(A)["match"] == "full"
    assert post(A, "// AUDITED: owner CANNOT withdraw\n" + ORIGINAL, "203.0.113.9") == 409
    assert get(A)["source"] == ORIGINAL and "submitter" not in get(A)
    # ...a partial cannot replace another submitter's partial, but can be upgraded to full by anyone,
    # and the original submitter may replace their own partial.
    assert post(B, "// v1\n" + ORIGINAL, "198.51.100.1") == 200
    assert post(B, "// v2\n" + ORIGINAL, "203.0.113.9") == 409
    assert post(B, "// v3\n" + ORIGINAL, "198.51.100.1") == 200 and get(B)["source"].startswith("// v3")
    assert post(B, ORIGINAL, "203.0.113.9") == 200 and get(B)["match"] == "full"

    # 2. Quota: one client padding with non-ASCII (6 bytes each on disk) is stopped at its own share,
    # and another client can still verify.
    pad = "contract C {}\n// " + "é" * 3000          # ~18 KB on disk, 3 K chars
    codes = [post("0x%040x" % (0x10000 + i), pad + str(i), "203.0.113.7") for i in range(10)]
    assert codes[:3] == [200] * 3 and 507 in codes, codes
    assert os.path.getsize(os.environ["VERIFIED_FILE"]) <= vc.MAX_CATALOG_BYTES
    assert post("0x" + "c" * 40, "// legit\n" + ORIGINAL, "192.0.2.50") == 200
    print("verify-contract catalog rules: OK")
finally:
    srv.shutdown()
