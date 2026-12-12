"""Self-check for the NovaMoney Scan indexer. Run: python deploy/indexer/test_indexer.py
A fake CometBFT + EVM JSON-RPC + LCD server serves fixtures; asserts history, ERC-20
balances/holders, Cosmos decoding, idempotent re-sync, daily stats and the HTTP API."""
import importlib.util
import json
import os
import re
import tempfile
import threading
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

FAKE_PORT, API_PORT = 3921, 3922
E18 = 10 ** 18
A, B, T = '0x' + 'a1' * 20, '0x' + 'b2' * 20, '0x' + 'c3' * 20
ZERO = '0x' + '0' * 40
P = '0x' + 'd4' * 20                                   # hostile token contract (CN-001)
VAL1 = '0xee4105eff321e1b1147d49846728d94ef5292753'   # evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz
TEAM = '0x788698824557908ea83569e994d9a10f13855c5e'   # evmos10zrf3qj927gga2p4d85efkdppufc2hz7gulhk4
DAY1, DAY2 = 1700000000, 1700086400                    # 2023-11-14 / 2023-11-15 (UTC)
TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'


def h32(n):
    return '0x' + format(n, '064x')


def topic(addr):
    return '0x' + '0' * 24 + addr[2:]


def abi_str(s):
    b = s.encode().hex()
    return '0x' + format(32, '064x') + format(len(s), '064x') + b.ljust(64, '0')


def iso(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


GAS = '0x3b9aca00'   # 1 gwei
EVM = {   # eth hash -> (height, tx, receipt)
    h32(1): (10, {'from': A, 'to': B, 'value': hex(5 * E18), 'input': '0x', 'gasPrice': GAS},
             {'status': '0x1', 'gasUsed': hex(21000), 'logs': []}),
    h32(2): (11, {'from': A, 'to': None, 'value': '0x0', 'input': '0x6080', 'gasPrice': GAS},
             {'status': '0x1', 'gasUsed': hex(500000), 'contractAddress': T,
              'logs': [{'address': T, 'topics': [TRANSFER, topic(ZERO), topic(A)], 'data': h32(1000 * E18), 'logIndex': '0x0'}]}),
    h32(3): (12, {'from': A, 'to': T, 'value': '0x0', 'input': '0xa9059cbb' + '0' * 128, 'gasPrice': GAS},
             {'status': '0x1', 'gasUsed': hex(50000),
              'logs': [{'address': T, 'topics': [TRANSFER, topic(A), topic(B)], 'data': h32(300 * E18), 'logIndex': '0x0'}]}),
    h32(4): (13, {'from': A, 'to': T, 'value': '0x0', 'input': '0x095ea7b3' + '0' * 128, 'gasPrice': GAS},
             {'status': '0x0', 'gasUsed': hex(30000), 'logs': []}),
}
VOTE_H, SEND_H = 'AA' * 32, 'BB' * 32
COSMOS = {   # cosmos hash -> (height, LCD /cosmos/tx/v1beta1/txs/{hash} body)
    VOTE_H: (14, {'tx': {'body': {'messages': [{'@type': '/cosmos.gov.v1.MsgVote', 'proposal_id': '2', 'option': 'VOTE_OPTION_YES',
                                                 'voter': 'evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz'}], 'memo': ''},
                          'auth_info': {'fee': {'amount': [{'denom': 'anvm', 'amount': '1000'}]}}},
                  'tx_response': {'timestamp': iso(DAY2)}}),
    SEND_H: (15, {'tx': {'body': {'messages': [{'@type': '/cosmos.bank.v1beta1.MsgSend',
                                                 'from_address': 'evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz',
                                                 'to_address': 'evmos10zrf3qj927gga2p4d85efkdppufc2hz7gulhk4',
                                                 'amount': [{'denom': 'anvm', 'amount': str(50 * E18)}]}], 'memo': ''},
                          'auth_info': {'fee': {'amount': [{'denom': 'anvm', 'amount': '2000'}]}}},
                  'tx_response': {'timestamp': iso(DAY2)}}),
}


def comet_txs():
    out = [{'hash': format(i + 1, '064X'), 'height': str(h), 'tx_result': {'code': 0, 'events': [
        {'type': 'ethereum_tx', 'attributes': [{'key': 'ethereumTxHash', 'value': eh}]}]}}
        for i, (eh, (h, _, _)) in enumerate(EVM.items())]
    out += [{'hash': ch, 'height': str(h), 'tx_result': {'code': 0, 'events': [
        {'type': 'message', 'attributes': [{'key': 'action', 'value': 'x'}]}]}} for ch, (h, _) in COSMOS.items()]
    return out


ETH_CALL = {'0x06fdde03': abi_str('<script>x</script>'), '0x95d89b41': abi_str('TKN'),
            '0x313ce567': h32(18), '0x18160ddd': h32(1000 * E18)}
CALL_GAS = set()   # gas sent with each eth_call (audit 2026-11 #4: never the node's 25M default)
POISON_CALL = {'0x18160ddd': '0x' + 'ff' * 2000, '0x313ce567': h32(18)}   # totalSupply > uint256


class Fake(BaseHTTPRequestHandler):
    def _send(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        if u.path == '/comet/status':
            return self._send({'result': {'sync_info': {'latest_block_height': '100'}}})
        if u.path == '/comet/tx_search':
            minh = int(re.search(r'tx\.height>(\d+)', q['query'][0]).group(1))
            page, per = int(q['page'][0]), int(q['per_page'][0])
            rows = sorted([t for t in comet_txs() if int(t['height']) > minh], key=lambda t: int(t['height']))
            return self._send({'result': {'txs': rows[(page - 1) * per: page * per], 'total_count': str(len(rows))}})
        m = re.match(r'^/lcd/cosmos/tx/v1beta1/txs/([0-9A-F]+)$', u.path)
        if m and m.group(1) in COSMOS:
            return self._send(COSMOS[m.group(1)][1])
        if u.path == '/lcd/cosmos/bank/v1beta1/supply/by_denom':
            return self._send({'amount': {'denom': 'anvm', 'amount': str(10_000_000 * E18)}})
        self._send({'error': 'not found'}, 404)

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        m, p = req['method'], req['params']
        if m == 'eth_getTransactionByHash':
            res = dict(EVM[p[0]][1], hash=p[0])
        elif m == 'eth_getTransactionReceipt':
            res = EVM[p[0]][2]
        elif m == 'eth_getBlockByNumber':
            res = {'timestamp': hex(DAY1)}
        elif m == 'eth_call':
            CALL_GAS.add(p[0].get('gas'))
            res = (POISON_CALL if p[0]['to'] == P else ETH_CALL).get(p[0]['data'], '0x')
        else:
            res = None
        self._send({'jsonrpc': '2.0', 'id': 1, 'result': res})

    def log_message(self, *a):
        pass


threading.Thread(target=HTTPServer(('127.0.0.1', FAKE_PORT), Fake).serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{FAKE_PORT}'
os.environ.update(COMET_URL=base + '/comet', RPC_URL=base + '/rpc', LCD_URL=base + '/lcd',
                  INDEXER_DB=os.path.join(tempfile.mkdtemp(), 'index.db'), INDEXER_PORT=str(API_PORT))
spec = importlib.util.spec_from_file_location('indexer', Path(__file__).with_name('indexer.py'))
ix = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ix)

conn = ix.connect()
q = lambda sql, *a: conn.execute(sql, a).fetchall()

# --- first sync ---
assert ix.sync_once(conn) == 6
assert ix.get_meta(conn, 'last_height') == '95'          # head 100 - margin 5
assert q('SELECT COUNT(*) FROM txs')[0][0] == 6
row = q("SELECT action, value, fee, status FROM txs WHERE hash=?", h32(1))[0]
assert row == ('Transfer', str(5 * E18), str(21000 * 10 ** 9), 1), row
assert q("SELECT action, contract FROM txs WHERE hash=?", h32(2))[0] == ('Contract creation', T)
assert q("SELECT action FROM txs WHERE hash=?", h32(3))[0][0] == 'transfer'
assert q("SELECT status FROM txs WHERE hash=?", h32(4))[0][0] == 0
assert set(q("SELECT address, role FROM addr_txs WHERE hash=?", h32(2))) == {(A, 'from'), (T, 'to'), (A, 'token')}

# --- ERC-20: token meta stored raw, balances and holders from mint + transfer ---
tok = q('SELECT name, symbol, decimals, total_supply, holders, transfers FROM tokens WHERE address=?', T)[0]
assert tok == ('<script>x</script>', 'TKN', 18, str(1000 * E18), 2, 2), tok
bal = dict(q('SELECT holder, amount FROM balances WHERE token=?', T))
assert bal == {A: str(700 * E18), B: str(300 * E18)}, bal

# --- Cosmos decoding ---
vote = q("SELECT kind, action, from_addr, detail, ts FROM txs WHERE hash=?", VOTE_H)[0]
assert vote[:3] == ('cosmos', 'MsgVote', VAL1) and vote[4] == DAY2
assert json.loads(vote[3]) == {'type': 'MsgVote', 'n': 1, 'proposal_id': '2', 'option': 'VOTE_OPTION_YES'}
send = q("SELECT to_addr, value, fee FROM txs WHERE hash=?", SEND_H)[0]
assert send == (TEAM, str(50 * E18), '2000'), send
assert {r[0] for r in q("SELECT hash FROM addr_txs WHERE address=?", VAL1)} == {VOTE_H, SEND_H}

# --- idempotency: re-sync from cursor 0 changes nothing ---
snap = lambda: (q('SELECT COUNT(*) FROM txs'), q('SELECT COUNT(*) FROM addr_txs'), q('SELECT * FROM tokens'),
                q('SELECT * FROM balances ORDER BY holder'), q('SELECT COUNT(*) FROM token_transfers'))
before = snap()
conn.execute("UPDATE meta SET value='0' WHERE key='last_height'")
ix.sync_once(conn)
assert snap() == before, 're-sync changed the database'

# --- daily stats ---
ix.snapshot_supply(conn, now=DAY2)
days = ix.stats_daily(conn, 2, now=DAY2 + 3600)
assert days == [
    {'day': '2023-11-14', 'txs': 4, 'active_addresses': 3, 'new_contracts': 1, 'supply': None},
    {'day': '2023-11-15', 'txs': 2, 'active_addresses': 2, 'new_contracts': 0, 'supply': str(10_000_000 * E18)},
], days

# --- HTTP API ---
threading.Thread(target=ix.Server(('127.0.0.1', API_PORT), ix.Handler).serve_forever, daemon=True).start()


def get(path):
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}{path}') as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


s, st = get('/api/status')
assert s == 200 and st == {'indexed_height': 95, 'chain_height': 100, 'txs': 6, 'tokens': 1, 'addresses': 5}, st
s, r = get('/api/txs?min_value=40')                           # whale filter: only the 50 NVM MsgSend
assert s == 200 and [x['hash'] for x in r['items']] == [SEND_H], r
assert [x['hash'] for x in get('/api/txs?min_value=5')[1]['items']] == [SEND_H, h32(1)]
assert get('/api/txs?min_value=0')[0] == 400 and get('/api/txs?min_value=abc')[0] == 400
s, r = get('/api/addresses')                                  # A, B, T (token contract as tx target), VAL1, TEAM
by = {x['address']: x for x in r['items']}
assert s == 200 and by[A]['txs'] == 4 and by[A]['first_height'] == 10 and by[VAL1]['last_height'] == 15, r
assert r['items'][0]['last_height'] == 15 and get('/api/addresses?page=0')[0] == 400
s, r = get(f'/api/address/{A.upper().replace("0X", "0x")}/txs')
assert s == 200 and [x['hash'] for x in r['items']] == [h32(4), h32(3), h32(2), h32(1)] and r['has_next'] is False
s, r = get(f'/api/address/{B}/txs')
assert {x['hash'] for x in r['items']} == {h32(1), h32(3)}
s, r = get(f'/api/address/{B}/tokens')
assert r['items'] == [{'token': T, 'name': '<script>x</script>', 'symbol': 'TKN', 'decimals': 18, 'amount': str(300 * E18)}], r
assert r['has_next'] is False and r['page'] == 1, r          # paginated like every list (CN-010)
s, r = get(f'/api/address/{B}/transfers')
assert len(r['items']) == 1 and r['items'][0]['symbol'] == 'TKN'
s, r = get('/api/tokens')
assert r['items'][0]['address'] == T and r['items'][0]['holders'] == 2
s, r = get(f'/api/token/{T}/holders')
assert [(x['holder'], x['share']) for x in r['items']] == [(A, 0.7), (B, 0.3)], r
s, r = get(f'/api/token/{T}/transfers')
assert len(r['items']) == 2
s, r = get('/api/cosmos-tx/' + VOTE_H.lower())
assert s == 200 and r['tx']['detail']['option'] == 'VOTE_OPTION_YES' and r['messages'][0]['@type'] == '/cosmos.gov.v1.MsgVote'
s, r = get('/api/txs')
assert [x['hash'] for x in r['items']][:2] == [SEND_H, VOTE_H] and r['items'][0]['detail']['type'] == 'MsgSend'
s, r = get('/api/stats/daily?days=2')
assert s == 200 and len(r['items']) == 2
assert get('/api/address/0xZZ/txs')[0] == 400
assert get('/api/txs?page=0')[0] == 400
assert get('/api/txs?page=401')[0] == 400                    # deep OFFSET scans are refused (CN-010)
assert get('/api/stats/daily?days=999')[0] == 400
assert get('/api/token/0x' + '99' * 20)[0] == 404
assert get('/api/cosmos-tx/' + 'CC' * 32)[0] == 404
assert get('/api/nope')[0] == 404

# --- a pass cut by the page cap never splits a block (bug seen on real data at height 327809) ---
COSMOS['DD' * 32] = (15, COSMOS[SEND_H][1])            # 2nd tx in block 15
ix.SEARCH_PAGE, ix.MAX_SEARCH_PAGES = 2, 1
c2 = ix.connect(os.path.join(tempfile.mkdtemp(), 'paged.db'))
for _ in range(10):
    ix.sync_once(c2)
assert c2.execute('SELECT COUNT(*) FROM txs').fetchone()[0] == 7

# --- hostile token: a >uint256 Transfer amount and totalSupply must not stall the sync (CN-001) ---
# int -> str of more than 4300 digits raises ValueError in Python >= 3.10.7; ~1.8 KB of hex is enough.
HUGE = '0x' + 'ff' * 2000
EVM[h32(5)] = (16, {'from': A, 'to': P, 'value': '0x0', 'input': '0xa9059cbb' + '0' * 128, 'gasPrice': GAS},
               {'status': '0x1', 'gasUsed': hex(50000), 'logs': [
                   {'address': P, 'topics': [TRANSFER, topic(A), topic(B)], 'data': HUGE, 'logIndex': '0x0'},
                   {'address': P, 'topics': [TRANSFER, topic(ZERO), topic(A)], 'data': h32(7), 'logIndex': '0x1'}]})
ix.SEARCH_PAGE, ix.MAX_SEARCH_PAGES = 100, 20
c3 = ix.connect(os.path.join(tempfile.mkdtemp(), 'poison.db'))
ix.sync_once(c3)
assert ix.get_meta(c3, 'last_height') == '95', 'sync stalled on a hostile log'
assert c3.execute('SELECT COUNT(*) FROM txs').fetchone()[0] == 8
assert c3.execute('SELECT log_index, amount FROM token_transfers WHERE token=?', (P,)).fetchall() == [(1, '7')]
assert c3.execute('SELECT total_supply FROM tokens WHERE address=?', (P,)).fetchone() == (None,)
assert CALL_GAS == {hex(300_000)}, CALL_GAS

# --- one block bigger than a whole pass is still indexed in full (audit 2026-11 #5: max_gas = -1) ---
for i in range(3):
    COSMOS[format(0xE0 + i, '02X') * 32] = (15, COSMOS[SEND_H][1])   # block 15 now holds 5 txs
ix.SEARCH_PAGE, ix.MAX_SEARCH_PAGES = 2, 1
c4 = ix.connect(os.path.join(tempfile.mkdtemp(), 'bigblock.db'))
for _ in range(10):
    ix.sync_once(c4)
assert c4.execute('SELECT COUNT(*) FROM txs WHERE height=15').fetchone()[0] == 5
assert c4.execute('SELECT COUNT(*) FROM txs').fetchone()[0] == 11
print('indexer self-checks: OK')
