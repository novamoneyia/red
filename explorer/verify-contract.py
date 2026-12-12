#!/usr/bin/env python3
"""Contract source verification for the NovaMoney explorer.

POST /verify recompiles the submitted Solidity source with the requested solc
version/settings and compares the result with the code actually deployed at the
address (eth_getCode). Only a bytecode match is stored and shown as verified:

  full    -> runtime bytecode identical, metadata hash included
  partial -> executable code identical, only the trailing CBOR metadata differs
             (e.g. comments/whitespace changed); still proves the logic

Immutable slots (filled in by the constructor) are masked before comparing.
Compilers are static solc binaries in $SOLC_DIR (deploy/security/install-solc.sh).

GET /verify?address=0x..  -> stored entry (legacy entries from before 2026-11
                             have bytecode_verified=false)
GET /verify?compilers=1   -> installed compiler versions
GET /verify?list=1        -> bytecode-verified contracts (no source), newest first
"""

import glob
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from http.server import HTTPServer, BaseHTTPRequestHandler
from socketserver import ThreadingMixIn
from urllib.parse import urlparse, parse_qs

VERIFIED_FILE = os.environ.get('VERIFIED_FILE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'verified-contracts.json')
SOLC_DIR = os.environ.get('SOLC_DIR', '/opt/solc')
RPC_URL = os.environ.get('RPC_URL', 'http://127.0.0.1:8545')
CORS_ORIGIN = 'https://ide.testnet.novamoney.io'
MAX_SOURCE_SIZE = 1024 * 1024  # 1MB max source code
MAX_NAME_LENGTH = 255
MAX_BODY_SIZE = 2 * 1024 * 1024  # 2MB max request body
ADDRESS_PATTERN = re.compile(r'^0x[0-9a-f]{40}$')
VERSION_PATTERN = re.compile(r'(\d+\.\d+\.\d+)')
EVM_PATTERN = re.compile(r'^[a-z]{3,20}$')
NAME_PATTERN = re.compile(r'^[A-Za-z_$][A-Za-z0-9_$]{0,254}$')
RATE_LIMIT = {}  # IP -> last_request_time
RATE_LIMIT_SECONDS = 10  # 1 compile per 10 seconds per client IP
MAX_ENTRIES = 2000  # total catalog quota (each entry up to MAX_SOURCE_SIZE)
# Total catalog size on disk: bounds the RAM of every parse (CN-002: 2000 x 1 MB would be ~2 GB
# on the host that runs both validators).
MAX_CATALOG_BYTES = int(os.environ.get('MAX_CATALOG_BYTES', 50 * 1024 * 1024))
# Per-submitter share of the catalog, so one anonymous client cannot fill it for everyone.
# ponytail: the submitter is the client IP (hashed); many IPs can still fill the global cap.
MAX_ENTRIES_PER_SUBMITTER = 50
MAX_BYTES_PER_SUBMITTER = int(os.environ.get('MAX_BYTES_PER_SUBMITTER', 5 * 1024 * 1024))
TRUSTED_PROXY = '127.0.0.1'  # nginx; only it may set X-Real-IP
COMPILE_TIMEOUT = 60  # seconds
CATALOG_LOCK = threading.Lock()
COMPILE_SLOT = threading.Semaphore(1)  # one solc at a time (CPU/RAM bound)

# System contracts whose verified source is canonical and lives in the node repo.
SYSTEM_CONTRACTS = {
    "0x0000000000000000000000000000000000000100",  # staking contract
}

# Solidity source never contains HTML/JS; a match means someone is trying to
# plant a script payload into an explorer view.
SUSPICIOUS_PATTERNS = [
    re.compile(r"<script", re.IGNORECASE),
    re.compile(r"javascript\s*:", re.IGNORECASE),
    re.compile(r"<iframe", re.IGNORECASE),
    re.compile(r"data:text/html", re.IGNORECASE),
    re.compile(r"onerror\s*=", re.IGNORECASE),
    re.compile(r"onclick\s*=", re.IGNORECASE),
]


class VerifyError(Exception):
    """Verification failed for a reason the submitter should see."""


# ─── Catalog ──────────────────────────────────────────────────────────

_catalog_cache = {'key': None, 'data': {}}


def load_verified():
    # Missing file = empty catalog. A corrupt file raises (-> 500) instead of
    # silently returning {} and letting the next write wipe every entry.
    # Parsed once per file version and shared read-only: callers that modify it copy first.
    if not os.path.exists(VERIFIED_FILE):
        return {}
    st = os.stat(VERIFIED_FILE)
    key = (st.st_mtime_ns, st.st_size)
    if _catalog_cache['key'] != key:
        with open(VERIFIED_FILE, 'r') as f:
            try:
                data = json.load(f)
            except json.JSONDecodeError as e:
                raise RuntimeError(f'verified catalog is corrupt: {e}') from None
        _catalog_cache.update(key=key, data=data)
    return _catalog_cache['data']


def entry_bytes(entry):
    """Bytes the entry occupies on disk (json.dump escapes non-ASCII, so chars == bytes)."""
    return len(json.dumps(entry, indent=2)) if entry else 0


def save_verified(data):
    # Atomic replace: an interrupted write can never leave a truncated catalog.
    tmp = VERIFIED_FILE + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(data, f, indent=2)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, VERIFIED_FILE)


# ─── Compiler + chain ─────────────────────────────────────────────────

def installed_compilers():
    out = {}
    for path in glob.glob(os.path.join(SOLC_DIR, 'solc-*')):
        m = VERSION_PATTERN.search(os.path.basename(path))
        if m:
            out[m.group(1)] = path
    return out


def _limit_resources():  # runs in the solc child (POSIX only)
    import resource
    resource.setrlimit(resource.RLIMIT_CPU, (COMPILE_TIMEOUT, COMPILE_TIMEOUT))
    resource.setrlimit(resource.RLIMIT_AS, (2 << 30, 2 << 30))


def compile_runtime(source, contract_name, version, optimizer, runs, evm_version):
    """Return (runtime_hex, immutable_references) for contract_name."""
    c = _compile(source, contract_name, version, optimizer, runs, evm_version,
                 ['evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences'])
    dep = c['evm']['deployedBytecode']
    if '__$' in dep['object']:
        raise VerifyError('Contracts with linked libraries are not supported yet')
    return dep['object'], dep.get('immutableReferences') or {}


ABI_CACHE = {}  # (address, verified timestamp) -> abi; one compile per verified contract (E3)


def abi_for(addr, entry):
    """ABI of a verified contract, recompiled from its stored source and settings. Nothing is
    written to the catalog: the cache lives in memory and is keyed by the verification time."""
    key = abi_key(addr, entry)
    if key not in ABI_CACHE:
        version = str(entry.get('compiler', '')).lstrip('v').split('+')[0]
        evm = entry.get('evmVersion')
        c = _compile(entry['source'], entry['name'], version, entry.get('optimizer'), entry.get('runs', 200),
                     None if evm in (None, '', 'default') else evm, ['abi'])
        ABI_CACHE[key] = c.get('abi', [])
    return ABI_CACHE[key]


def abi_key(addr, entry):
    return (addr, entry.get('verified'))


# Per-client compile quota (POST /verify and ABI cache misses): one compile per
# RATE_LIMIT_SECONDS. Checked first; taken only once the request is going to compile, so
# invalid input does not consume it.
def rate_limited(client_ip, now):
    return client_ip in RATE_LIMIT and now - RATE_LIMIT[client_ip] < RATE_LIMIT_SECONDS


def take_quota(client_ip, now):
    RATE_LIMIT[client_ip] = now
    for ip in [k for k, t in list(RATE_LIMIT.items()) if now - t > RATE_LIMIT_SECONDS]:
        RATE_LIMIT.pop(ip, None)


def _compile(source, contract_name, version, optimizer, runs, evm_version, outputs):
    """Compile with solc --standard-json and return the output for contract_name."""
    solc = installed_compilers().get(version)
    if not solc:
        raise VerifyError(f'Compiler {version} not available. Supported: {", ".join(sorted(installed_compilers())) or "none"}')
    settings = {
        'optimizer': {'enabled': bool(optimizer), 'runs': runs},
        'outputSelection': {'*': {'*': outputs}},
    }
    if evm_version:
        settings['evmVersion'] = evm_version
    std_input = json.dumps({'language': 'Solidity', 'sources': {'Contract.sol': {'content': source}}, 'settings': settings})
    with tempfile.TemporaryDirectory() as work:
        # Empty base/allow path: imports can't read anything else on the host.
        try:
            proc = subprocess.run(
                [solc, '--standard-json', '--base-path', work, '--allow-paths', work],
                input=std_input, capture_output=True, text=True, cwd=work, timeout=COMPILE_TIMEOUT,
                preexec_fn=_limit_resources if os.name == 'posix' else None,
            )
        except subprocess.TimeoutExpired:
            raise VerifyError('Compilation timed out')
    try:
        out = json.loads(proc.stdout)
    except json.JSONDecodeError:
        raise VerifyError('Compiler failed')
    errors = [e for e in out.get('errors', []) if e.get('severity') == 'error']
    if errors:
        raise VerifyError('Compilation error: ' + errors[0].get('formattedMessage', errors[0].get('message', ''))[:400])
    contracts = out.get('contracts', {}).get('Contract.sol', {})
    if contract_name not in contracts:
        raise VerifyError(f'Contract "{contract_name}" not found in source. Found: {", ".join(contracts) or "none"}')
    return contracts[contract_name]


def get_code(address):
    body = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'eth_getCode', 'params': [address, 'latest']}).encode()
    req = urllib.request.Request(RPC_URL, data=body, headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read())['result']


def _strip_metadata(code):
    # solc appends CBOR metadata followed by its 2-byte big-endian length.
    if len(code) < 2:
        return code
    n = int.from_bytes(code[-2:], 'big')
    return code[:-(n + 2)] if n + 2 <= len(code) else code


def compare_bytecode(onchain_hex, compiled_hex, immutable_refs):
    """Return 'full', 'partial' or None (no match)."""
    onchain = bytearray(bytes.fromhex(onchain_hex.removeprefix('0x')))
    compiled = bytearray(bytes.fromhex(compiled_hex.removeprefix('0x')))
    if not onchain or len(onchain) != len(compiled):
        return None
    for refs in immutable_refs.values():
        for r in refs:
            s, n = r['start'], r['length']
            onchain[s:s + n] = bytes(n)
            compiled[s:s + n] = bytes(n)
    if onchain == compiled:
        return 'full'
    if _strip_metadata(onchain) == _strip_metadata(compiled):
        return 'partial'
    return None


# ─── HTTP ─────────────────────────────────────────────────────────────

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != '/verify':
            self.send_response(404)
            self.end_headers()
            return
        client_ip = self._client_ip()
        now = time.time()
        if rate_limited(client_ip, now):
            return self.send_error_response(429, 'Rate limited. Try again in a few seconds.')

        try:
            length = int(self.headers.get('Content-Length', 0))
        except ValueError:
            return self.send_error_response(400, 'Invalid Content-Length')
        if length < 0:      # read(-1) would read to EOF and bypass MAX_BODY_SIZE (CN-023)
            return self.send_error_response(400, 'Invalid Content-Length')
        if length > MAX_BODY_SIZE:
            return self.send_error_response(413, 'Request too large')
        try:
            req = json.loads(self.rfile.read(length))
            if not isinstance(req, dict):
                raise ValueError
        except (json.JSONDecodeError, ValueError):
            return self.send_error_response(400, 'Invalid JSON')

        addr = str(req.get('address', '')).lower().strip()
        source = req.get('source', '')
        name = str(req.get('name', '')).strip()
        m = VERSION_PATTERN.search(str(req.get('compiler', '')))
        evm_version = str(req.get('evmVersion', '') or '').strip().lower()
        try:
            runs = int(req.get('runs', 200))
        except (TypeError, ValueError):
            runs = -1

        if not ADDRESS_PATTERN.match(addr):
            return self.send_error_response(400, 'Invalid address format (must be 0x + 40 hex chars)')
        if addr in SYSTEM_CONTRACTS:
            return self.send_error_response(403, 'System contract; verified source is published in the node repo, not via this endpoint')
        if not source or not isinstance(source, str):
            return self.send_error_response(400, 'Source code required')
        if len(source) > MAX_SOURCE_SIZE:
            return self.send_error_response(400, f'Source too large (max {MAX_SOURCE_SIZE} bytes)')
        if any(p.search(source) for p in SUSPICIOUS_PATTERNS):
            return self.send_error_response(400, 'Source contains disallowed patterns (HTML/JS detected)')
        if not NAME_PATTERN.match(name):
            return self.send_error_response(400, 'Contract name required (the contract to verify, e.g. MyToken)')
        if not m:
            return self.send_error_response(400, 'Compiler version required (e.g. 0.8.20)')
        if evm_version and not EVM_PATTERN.match(evm_version):
            return self.send_error_response(400, 'Invalid evmVersion')
        if not 1 <= runs <= 2**32 - 1:
            return self.send_error_response(400, 'Invalid optimizer runs')

        # Compiling is expensive: the attempt consumes the client's quota.
        take_quota(client_ip, now)

        if not COMPILE_SLOT.acquire(timeout=5):
            return self.send_error_response(503, 'Verifier busy, try again shortly')
        try:
            code = get_code(addr)
            if not code or code == '0x':
                raise VerifyError('No contract deployed at this address')
            runtime, immutables = compile_runtime(source, name, m.group(1), req.get('optimizer'), runs, evm_version)
            match = compare_bytecode(code, runtime, immutables)
            if not match:
                raise VerifyError('Bytecode mismatch: the compiled source does not match the deployed contract '
                                  '(check contract name, compiler version, optimizer and EVM version)')
        except VerifyError as e:
            return self.send_error_response(400, str(e))
        except Exception as e:
            sys.stderr.write(f'[verify] internal error: {e!r}\n')
            return self.send_error_response(500, 'Internal error')
        finally:
            COMPILE_SLOT.release()

        submitter = hashlib.sha256(client_ip.encode()).hexdigest()[:16]
        entry = {
            'source': source,
            'name': name[:MAX_NAME_LENGTH],
            'compiler': 'v' + m.group(1),
            'optimizer': bool(req.get('optimizer')),
            'runs': runs,
            'evmVersion': evm_version or 'default',
            'verified': int(time.time() * 1000),
            'bytecode_verified': True,
            'match': match,
            'submitter': submitter,
        }
        new_bytes = entry_bytes(entry)
        try:
            with CATALOG_LOCK:
                verified = dict(load_verified())   # copy: the cached catalog is shared read-only
                prev = verified.get(addr)
                # A verified entry is only replaced by an exact (full) match, which pins the source
                # byte-for-byte via the metadata hash, or by its own submitter. Otherwise anyone could
                # swap the published source for comment-edited text (partial match).
                if prev and prev.get('bytecode_verified') and match != 'full' and prev.get('submitter') != submitter:
                    return self.send_error_response(409, 'Contract already verified')
                size = os.path.getsize(VERIFIED_FILE) if os.path.exists(VERIFIED_FILE) else 0
                mine = [e for a, e in verified.items() if a != addr and e.get('submitter') == submitter]
                if ((prev is None and len(verified) >= MAX_ENTRIES)
                        or size - entry_bytes(prev) + new_bytes > MAX_CATALOG_BYTES):
                    return self.send_error_response(507, 'Source catalog is full')
                if (len(mine) >= MAX_ENTRIES_PER_SUBMITTER
                        or sum(map(entry_bytes, mine)) + new_bytes > MAX_BYTES_PER_SUBMITTER):
                    return self.send_error_response(507, 'Your share of the source catalog is full')
                verified[addr] = entry
                save_verified(verified)
        except Exception as e:
            sys.stderr.write(f'[verify] catalog error: {e!r}\n')
            return self.send_error_response(500, 'Internal error')
        self._send_json(200, {'ok': True, 'address': addr, 'match': match})

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path != '/verify':
            self.send_response(404)
            self.end_headers()
            return
        params = parse_qs(parsed.query)
        if params.get('compilers'):
            return self._send_json(200, {'compilers': sorted(installed_compilers())})
        if params.get('list'):
            try:
                catalog = load_verified()
            except Exception:
                return self.send_error_response(500, 'Internal error')
            items = [{'address': a, 'name': e.get('name', ''), 'compiler': e.get('compiler', ''),
                      'match': e.get('match'), 'verified': e.get('verified')}
                     for a, e in catalog.items() if e.get('bytecode_verified')]
            items.sort(key=lambda x: x['verified'] or 0, reverse=True)
            return self._send_json(200, {'contracts': items})
        addr = (params.get('address', [''])[0] or '').lower().strip()
        if not ADDRESS_PATTERN.match(addr):
            return self.send_error_response(400, 'Invalid address format (must be 0x + 40 hex chars)')
        try:
            entry = load_verified().get(addr)
        except Exception:
            return self.send_error_response(500, 'Internal error')
        if not entry:
            return self.send_error_response(404, 'Contract not verified')
        if params.get('abi'):
            # Only bytecode-verified entries: the ABI then matches the deployed code.
            if not entry.get('bytecode_verified'):
                return self.send_error_response(404, 'Contract not verified')
            if abi_key(addr, entry) in ABI_CACHE:
                return self._send_json(200, {'address': addr, 'abi': ABI_CACHE[abi_key(addr, entry)]})
            # A cache miss compiles: same per-client quota and busy timeout as POST /verify.
            client_ip, now = self._client_ip(), time.time()
            if rate_limited(client_ip, now):
                return self.send_error_response(429, 'Rate limited. Try again in a few seconds.')
            take_quota(client_ip, now)
            if not COMPILE_SLOT.acquire(timeout=5):
                return self.send_error_response(503, 'Verifier busy, try again shortly')
            try:
                return self._send_json(200, {'address': addr, 'abi': abi_for(addr, entry)})
            except VerifyError as e:
                return self.send_error_response(422, str(e))
            except Exception:
                return self.send_error_response(500, 'Internal error')
            finally:
                COMPILE_SLOT.release()
        self._send_json(200, {'address': addr, **{k: v for k, v in entry.items() if k != 'submitter'}})

    def _client_ip(self):
        """Real client IP for rate limiting: behind nginx every TCP peer is 127.0.0.1, which
        would make the limit a single global one, so only the trusted proxy may set X-Real-IP."""
        ip = self.client_address[0]
        return self.headers.get('X-Real-IP', ip) if ip == TRUSTED_PROXY else ip

    def _send_json(self, code, payload):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', CORS_ORIGIN)
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode())

    def send_error_response(self, code, message):
        self._send_json(code, {'error': message})

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', CORS_ORIGIN)
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def log_message(self, format, *args):
        print(f"[verify] {args[0]}")


class ThreadingHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True  # a slow compile must not block address lookups


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3002
    print(f"Contract verification server on port {port}; compilers: {sorted(installed_compilers())}")
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
