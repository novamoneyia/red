"""Self-check for rpc-guard.py with a fake slow node. Run: python deploy/security/test_rpc_guard.py"""
import importlib.util, json, os, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class FakeNode(BaseHTTPRequestHandler):
    def do_POST(self):
        msg = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        calls = msg if isinstance(msg, list) else [msg]
        if any(c['method'] == 'eth_call' for c in calls):
            time.sleep(1)  # an expensive EVM call
        out = [{'jsonrpc': '2.0', 'id': c['id'], 'result': '0x1'} for c in calls]
        body = json.dumps(out if isinstance(msg, list) else out[0]).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json')
        if self.headers.get('Origin'):
            self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_OPTIONS(self):  # like evmosd: answers the CORS preflight itself
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST')
        self.send_header('Access-Control-Allow-Headers', self.headers.get('Access-Control-Request-Headers', ''))
        self.end_headers()

    def log_message(self, *a): pass


node = ThreadingHTTPServer(('127.0.0.1', 0), FakeNode)
threading.Thread(target=node.serve_forever, daemon=True).start()
os.environ.update(UPSTREAM=f'http://127.0.0.1:{node.server_address[1]}', HEAVY_SLOTS='2', HEAVY_WAIT='0.3')
spec = importlib.util.spec_from_file_location('guard', Path(__file__).parent / 'rpc-guard.py')
g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
srv = ThreadingHTTPServer(('127.0.0.1', 0), g.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}'


def post(payload):
    req = urllib.request.Request(URL, data=json.dumps(payload).encode(), method='POST',
                                 headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def call(method, i=1):
    return {'jsonrpc': '2.0', 'id': i, 'method': method, 'params': []}


try:
    assert post(call('eth_blockNumber')) == (200, {'jsonrpc': '2.0', 'id': 1, 'result': '0x1'})
    s, r = post([call('eth_chainId', i) for i in range(10)])
    assert s == 200 and len(r) == 10, (s, r)                       # batch at the cap passes
    s, r = post([call('eth_chainId', i) for i in range(11)])
    assert s == 200 and 'batch too large' in r['error']['message'], r   # over the cap never reaches the node

    # Three concurrent eth_call with two slots: one is turned away, cheap calls still flow.
    res = []
    ts = [threading.Thread(target=lambda: res.append(post(call('eth_call'))[0])) for _ in range(3)]
    [t.start() for t in ts]; time.sleep(0.1)
    t0 = time.time(); assert post(call('eth_blockNumber'))[0] == 200 and time.time() - t0 < 0.5
    [t.join() for t in ts]
    assert sorted(res) == [200, 200, 503], res
    # A heavy call hidden in a small batch takes a slot too, and slots are released afterwards.
    assert post([call('eth_chainId'), call('eth_call', 2)])[0] == 200
    assert post(call('eth_call'))[0] == 200
    # CORS passes through: preflight, a forwarded POST, and the guard's own errors.
    o = {'Origin': 'https://scan.testnet.novamoney.io'}
    req = urllib.request.Request(URL, method='OPTIONS', headers={**o, 'Access-Control-Request-Method': 'POST',
                                                                 'Access-Control-Request-Headers': 'content-type'})
    with urllib.request.urlopen(req, timeout=5) as r:
        assert r.status == 204 and r.headers['Access-Control-Allow-Origin'] == '*', r.status
        assert r.headers['Access-Control-Allow-Headers'] == 'content-type'
    for payload in (call('eth_blockNumber'), [call('eth_chainId', i) for i in range(11)]):
        req = urllib.request.Request(URL, data=json.dumps(payload).encode(), method='POST',
                                     headers={**o, 'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=5) as r:
            assert r.headers.get_all('Access-Control-Allow-Origin') == ['*'], r.headers
    # GET is refused.
    req = urllib.request.Request(URL, method='GET')
    try:
        urllib.request.urlopen(req, timeout=5); raise AssertionError('GET accepted')
    except urllib.error.HTTPError as e:
        assert e.code == 405
    print('rpc-guard self-checks: OK')
finally:
    srv.shutdown(); node.shutdown()
