"""JSON-RPC guard between nginx (rpc.) and evmosd :8545 (audit 2026-11, lead #13).

The public RPC is served by the val1 validator process. evmosd 20 has no batch limit, and its
eth_call runs on a background context (up to evm-timeout each), so a batch keeps burning CPU
after the client disconnects. This guard:
  - refuses batches longer than MAX_BATCH;
  - lets at most HEAVY_SLOTS requests that run the EVM (eth_call / eth_estimateGas / eth_getLogs)
    reach the node at once, so public traffic can never take every core from consensus.
Everything else is forwarded untouched. Local services (indexer, faucet, verify) keep using :8545.

Run: python3 rpc-guard.py [port]   (default 8547, upstream $UPSTREAM or http://127.0.0.1:8545)
"""
import json, os, sys, threading, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = os.environ.get('UPSTREAM', 'http://127.0.0.1:8545')
MAX_BATCH = int(os.environ.get('MAX_BATCH', 10))
MAX_BODY = 1024 * 1024  # same as nginx client_max_body_size
HEAVY = {'eth_call', 'eth_estimateGas', 'eth_getLogs'}
# ponytail: one global pool, not per-IP; nginx already limits each IP. Legit eth_call queues behind
# an attacker's, but consensus keeps its cores. Per-IP slots if testnet traffic ever needs it.
HEAVY_SLOTS = threading.BoundedSemaphore(int(os.environ.get('HEAVY_SLOTS', 2)))
HEAVY_WAIT = float(os.environ.get('HEAVY_WAIT', 10))
# CORS is the node's job (evmosd answers preflights and sets Allow-Origin); pass it through both ways
# or browsers (Scan, IDE, dapps) can't call the RPC.
CORS_IN = ('Origin', 'Access-Control-Request-Method', 'Access-Control-Request-Headers')


def rpc_error(code, message, id_=None):
    return {'jsonrpc': '2.0', 'id': id_, 'error': {'code': code, 'message': message}}


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def reply(self, status, body, ctype='application/json', extra=()):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        # Our own errors (413/503/batch) need Allow-Origin too, or the browser hides them.
        if not any(k.lower() == 'access-control-allow-origin' for k, _ in extra) and self.headers.get('Origin'):
            self.send_header('Access-Control-Allow-Origin', '*')
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def forward(self, method, raw=None):
        headers = {k: self.headers[k] for k in CORS_IN if self.headers.get(k)}
        if raw is not None:
            headers['Content-Type'] = 'application/json'
        req = urllib.request.Request(UPSTREAM, data=raw, method=method, headers=headers)
        try:
            # Generous: a full batch of eth_call may run MAX_BATCH x evm-timeout on the node.
            with urllib.request.urlopen(req, timeout=120) as r:
                resp, body = r, r.read()
        except urllib.error.HTTPError as e:
            resp, body = e, e.read()
        except OSError:
            return self.reply(502, rpc_error(-32603, 'upstream unavailable'))
        extra = [(k, v) for k, v in resp.headers.items() if k.lower().startswith('access-control-') or k.lower() == 'vary']
        self.reply(resp.status if hasattr(resp, 'status') else resp.code, body,
                   resp.headers.get('Content-Type', 'application/json'), extra)

    def do_OPTIONS(self):
        self.forward('OPTIONS')

    def do_POST(self):
        try:
            length = int(self.headers.get('Content-Length', ''))
        except ValueError:
            length = -1
        if not 0 <= length <= MAX_BODY:
            return self.reply(413, rpc_error(-32600, 'invalid or too large body'))
        raw = self.rfile.read(length)
        try:
            msg = json.loads(raw)
        except ValueError:
            msg = None  # let the node answer its own parse error
        calls = msg if isinstance(msg, list) else [msg]
        if isinstance(msg, list) and len(msg) > MAX_BATCH:
            return self.reply(200, rpc_error(-32600, f'batch too large (max {MAX_BATCH})'))
        heavy = any(isinstance(c, dict) and c.get('method') in HEAVY for c in calls)
        if heavy and not HEAVY_SLOTS.acquire(timeout=HEAVY_WAIT):
            ids = [c.get('id') for c in calls if isinstance(c, dict)]
            return self.reply(503, rpc_error(-32005, 'node busy, retry later', ids[0] if len(ids) == 1 else None))
        try:
            self.forward('POST', raw)
        finally:
            if heavy:
                HEAVY_SLOTS.release()

    def do_GET(self):
        self.reply(405, rpc_error(-32600, 'use POST'))

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8547
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
