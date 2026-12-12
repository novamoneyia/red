#!/usr/bin/env python3
"""NovaMoney Scan indexer (phase 2).

Follows the chain through CometBFT tx_search (kv tx indexer), decodes EVM txs from
JSON-RPC receipts and Cosmos txs from the LCD, and stores them in SQLite: address
history, ERC-20 transfers/balances/holders and daily stats. Serves a read-only JSON
API on 127.0.0.1:3005, published by nginx at https://scan.testnet.novamoney.io/api/.

    python3 indexer.py            sync loop + API
    python3 indexer.py --rebuild  delete the database first (full backfill)
"""
import json
import os
import re
import sqlite3
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

COMET_URL = os.environ.get('COMET_URL', 'http://127.0.0.1:26657')
RPC_URL = os.environ.get('RPC_URL', 'http://127.0.0.1:8545')
LCD_URL = os.environ.get('LCD_URL', 'http://127.0.0.1:1317')
DB_PATH = os.environ.get('INDEXER_DB', '/var/lib/novamoney-indexer/index.db')
PORT = int(os.environ.get('INDEXER_PORT', '3005'))
POLL_SECONDS = float(os.environ.get('INDEXER_POLL', '3'))

PER_PAGE = 25           # API page size
MAX_PAGE = 400          # deeper OFFSETs are full scans: 10,000 rows per list is plenty (CN-010)
SEARCH_PAGE = 100       # tx_search page size
MAX_SEARCH_PAGES = 20   # one sync pass handles at most 2,000 txs
CALL_GAS = hex(300_000)  # gas for token metadata eth_calls (name/symbol/decimals/totalSupply)
HEAD_MARGIN = 5        # the kv tx indexer can lag the commit: re-scan the last blocks

TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
ZERO_ADDR = '0x' + '0' * 40
METHODS = {
    'a9059cbb': 'transfer', '095ea7b3': 'approve', '23b872dd': 'transferFrom', '40c10f19': 'mint',
    '42966c68': 'burn', '79cc6790': 'burnFrom', 'a22cb465': 'setApprovalForAll', 'f2fde38b': 'transferOwnership',
}
ADDR_KEYS = ('from_address', 'to_address', 'voter', 'proposer', 'delegator_address', 'validator_address',
             'validator_addr', 'sender', 'depositor', 'granter', 'grantee')
ADDR_RE = re.compile(r'^0x[0-9a-f]{40}$')
CHASH_RE = re.compile(r'^[0-9A-F]{64}$')
TX_COLS = ('hash', 'cosmos_hash', 'height', 'ts', 'kind', 'action', 'from_addr', 'to_addr',
           'value', 'fee', 'status', 'contract', 'detail')

SCHEMA = """
CREATE TABLE IF NOT EXISTS txs (
  hash TEXT PRIMARY KEY, cosmos_hash TEXT, height INTEGER NOT NULL, ts INTEGER NOT NULL,
  kind TEXT NOT NULL, action TEXT, from_addr TEXT, to_addr TEXT, value TEXT, fee TEXT,
  status INTEGER, contract TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS txs_height ON txs(height DESC);
CREATE TABLE IF NOT EXISTS addr_txs (
  address TEXT NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL, height INTEGER NOT NULL,
  PRIMARY KEY (address, hash, role));
CREATE INDEX IF NOT EXISTS addr_txs_addr ON addr_txs(address, height DESC);
CREATE TABLE IF NOT EXISTS tokens (
  address TEXT PRIMARY KEY, name TEXT, symbol TEXT, decimals INTEGER, total_supply TEXT,
  holders INTEGER NOT NULL DEFAULT 0, transfers INTEGER NOT NULL DEFAULT 0, first_height INTEGER);
CREATE TABLE IF NOT EXISTS token_transfers (
  hash TEXT NOT NULL, log_index INTEGER NOT NULL, token TEXT NOT NULL, from_addr TEXT, to_addr TEXT,
  amount TEXT NOT NULL, height INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (hash, log_index));
CREATE INDEX IF NOT EXISTS tt_token ON token_transfers(token, height DESC);
CREATE INDEX IF NOT EXISTS tt_from ON token_transfers(from_addr, height DESC);
CREATE INDEX IF NOT EXISTS tt_to ON token_transfers(to_addr, height DESC);
CREATE TABLE IF NOT EXISTS balances (
  token TEXT NOT NULL, holder TEXT NOT NULL, amount TEXT NOT NULL, PRIMARY KEY (token, holder));
CREATE TABLE IF NOT EXISTS supply_daily (day TEXT PRIMARY KEY, supply TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
"""


# ─── Helpers ──────────────────────────────────────────────────────────

def log(msg):
    print(f'[indexer] {msg}', file=sys.stderr, flush=True)


def connect(path=None):
    path = path or DB_PATH
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    conn = sqlite3.connect(path, isolation_level=None, timeout=30, check_same_thread=False)
    conn.execute('PRAGMA journal_mode=WAL')
    conn.executescript(SCHEMA)
    return conn


def get_meta(conn, key):
    row = conn.execute('SELECT value FROM meta WHERE key=?', (key,)).fetchone()
    return row[0] if row else None


def set_meta(conn, key, value):
    conn.execute('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
                 (key, str(value)))


def http_json(url, body=None, timeout=20):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'} if data else {})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def rpc(method, params):
    res = http_json(RPC_URL, {'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params})
    if 'error' in res:
        raise RuntimeError(f'{method}: {res["error"]}')
    return res['result']


_BECH = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'


def bech32_to_hex(addr):
    """evmos1… / evmosvaloper1… -> 0x… (same 20 bytes). Chain data: checksum not re-verified."""
    s = addr.lower()
    data = [_BECH.find(c) for c in s[s.rfind('1') + 1:-6]]
    acc = bits = 0
    out = []
    for v in data:
        acc = ((acc << 5) | v) & 0xfff
        bits += 5
        while bits >= 8:
            bits -= 8
            out.append((acc >> bits) & 0xff)
    return '0x' + bytes(out).hex()


def decode_abi_string(h):
    h = (h or '')[2:] if (h or '').startswith('0x') else (h or '')
    if len(h) < 64:
        return ''
    if len(h) >= 128 and int(h[:64], 16) == 32:
        n = int(h[64:128], 16)
        if n <= 1024:
            return bytes.fromhex(h[128:128 + 2 * n]).decode('utf-8', 'replace')
    return bytes.fromhex(h[:64]).rstrip(b'\0').decode('utf-8', 'replace')


def _call(token, data):
    try:
        # A view call needs a few thousand gas. Without a cap the node allows gas-cap (25M) for up to
        # evm-timeout (5s) per call, and anyone can deploy a token that burns it all (audit 2026-11 #4).
        return rpc('eth_call', [{'to': token, 'data': data, 'gas': CALL_GAS}, 'latest']) or '0x'
    except Exception:
        return '0x'


def token_meta(token):
    dec = _call(token, '0x313ce567')
    return {
        'name': decode_abi_string(_call(token, '0x06fdde03'))[:100],
        'symbol': decode_abi_string(_call(token, '0x95d89b41'))[:30],
        'decimals': min(int(dec, 16), 77) if dec not in ('0x', '') else 18,
        'total_supply': token_supply(token),
    }


def token_supply(token):
    v = u256(_call(token, '0x18160ddd'))
    return str(v) if v is not None else None


def u256(h):
    """Hex word from an untrusted contract -> int, or None if it is not a uint256.
    Anyone can deploy a token: an oversized value must be skipped, not crash the sync
    (int -> str of >4300 digits raises ValueError and would stall that block forever)."""
    h = (h or '0x')[2:] if (h or '').startswith('0x') else (h or '')
    if not h:
        return None
    if len(h) > 64:
        return None
    try:
        return int(h, 16)
    except ValueError:
        return None


def events_of(t):
    return [(e.get('type'), {a.get('key'): a.get('value') for a in e.get('attributes') or []})
            for e in (t.get('tx_result') or {}).get('events') or []]


# ─── Decoding ─────────────────────────────────────────────────────────

def decode_evm(ctx, eth_hash, ts):
    tx = rpc('eth_getTransactionByHash', [eth_hash])
    rc = rpc('eth_getTransactionReceipt', [eth_hash])
    if not tx or not rc:
        raise RuntimeError(f'EVM tx {eth_hash} not found yet')     # retried on the next pass
    inp = tx.get('input') or '0x'
    frm = tx['from'].lower()
    to = (tx.get('to') or '').lower() or None
    contract = (rc.get('contractAddress') or '').lower() or None
    if not to:
        action = 'Contract creation'
    elif inp in ('0x', ''):
        action = 'Transfer'
    else:
        action = METHODS.get(inp[2:10], inp[:10])
    price = int(rc.get('effectiveGasPrice') or tx.get('gasPrice') or '0x0', 16)
    height = int(ctx['height'])
    row = {
        'hash': eth_hash.lower(), 'cosmos_hash': ctx['hash'].upper(), 'height': height, 'ts': ts, 'kind': 'evm',
        'action': action, 'from_addr': frm, 'to_addr': to, 'value': str(int(tx.get('value') or '0x0', 16)),
        'fee': str(int(rc.get('gasUsed') or '0x0', 16) * price), 'status': 1 if rc.get('status') == '0x1' else 0,
        'contract': contract, 'detail': None,
        'addrs': [(frm, 'from')] + ([(to, 'to')] if to else []) + ([(contract, 'to')] if contract else []),
    }
    transfers = []
    for lg in rc.get('logs') or []:
        tp = [x.lower() for x in lg.get('topics') or []]
        if len(tp) == 3 and tp[0] == TRANSFER_TOPIC:   # ERC-20 only (ERC-721 has 4 topics)
            data = lg.get('data') or '0x'
            amount = u256(data) if data not in ('0x', '') else 0
            if amount is None:
                continue        # not a real ERC-20 amount: skip the log, keep syncing
            transfers.append({
                'hash': row['hash'], 'log_index': int(lg.get('logIndex') or '0x0', 16), 'token': lg['address'].lower(),
                'from_addr': '0x' + tp[1][-40:], 'to_addr': '0x' + tp[2][-40:],
                'amount': str(amount), 'height': height, 'ts': ts,
            })
    return row, transfers


def decode_cosmos(ctx):
    height = int(ctx['height'])
    try:
        lt = http_json(f"{LCD_URL}/cosmos/tx/v1beta1/txs/{ctx['hash']}")
    except urllib.error.HTTPError:
        # Undecodable tx (e.g. genesis-era): keep a minimal row instead of stalling the sync.
        hdr = http_json(f'{COMET_URL}/block?height={height}')['result']['block']['header']
        ts = int(datetime.fromisoformat(hdr['time'][:19] + '+00:00').timestamp())
        return {'hash': ctx['hash'].upper(), 'cosmos_hash': ctx['hash'].upper(), 'height': height, 'ts': ts,
                'kind': 'cosmos', 'action': '?', 'from_addr': None, 'to_addr': None, 'value': '0', 'fee': '0',
                'status': 1 if int((ctx.get('tx_result') or {}).get('code') or 0) == 0 else 0, 'contract': None,
                'detail': json.dumps({'type': '?', 'n': 0}), 'addrs': []}
    msgs = lt['tx']['body'].get('messages') or []
    ts = int(datetime.fromisoformat(lt['tx_response']['timestamp'].replace('Z', '+00:00')).timestamp())
    m = msgs[0] if msgs else {}
    typ = (m.get('@type') or '?').rsplit('.', 1)[-1]
    detail = {'type': typ, 'n': len(msgs)}
    addrs = []
    for msg in msgs:
        for k in ADDR_KEYS:
            v = msg.get(k)
            if isinstance(v, str) and v.startswith('evmos'):
                addrs.append(bech32_to_hex(v))
    value, to_addr = '0', None
    if typ == 'MsgSend':
        value = str(sum(int(c['amount']) for c in m.get('amount') or [] if c.get('denom') == 'anvm'))
        detail['amount'] = value
        to_addr = bech32_to_hex(m['to_address'])
    elif typ == 'MsgVote':
        detail['proposal_id'] = str(m.get('proposal_id'))
        detail['option'] = m.get('option')
    elif typ == 'MsgSubmitProposal':
        detail['title'] = (m.get('title') or '')[:120]
        for etype, attrs in events_of(ctx):
            if etype == 'submit_proposal' and attrs.get('proposal_id'):
                detail['proposal_id'] = attrs['proposal_id']
    elif typ in ('MsgDelegate', 'MsgUndelegate'):
        value = str((m.get('amount') or {}).get('amount', '0'))
        detail['amount'] = value
    fee_coins = ((lt['tx'].get('auth_info') or {}).get('fee') or {}).get('amount') or []
    fee = str(sum(int(c['amount']) for c in fee_coins if c.get('denom') == 'anvm'))
    uniq = list(dict.fromkeys(addrs))
    return {'hash': ctx['hash'].upper(), 'cosmos_hash': ctx['hash'].upper(), 'height': height, 'ts': ts,
            'kind': 'cosmos', 'action': typ, 'from_addr': uniq[0] if uniq else None, 'to_addr': to_addr,
            'value': value, 'fee': fee, 'status': 1 if int((ctx.get('tx_result') or {}).get('code') or 0) == 0 else 0,
            'contract': None, 'detail': json.dumps(detail), 'addrs': [(a, 'msg') for a in uniq]}


# ─── Storage ──────────────────────────────────────────────────────────

def add_balance(conn, token, holder, delta):
    if holder == ZERO_ADDR or delta == 0:
        return
    row = conn.execute('SELECT amount FROM balances WHERE token=? AND holder=?', (token, holder)).fetchone()
    old = int(row[0]) if row else 0
    new = old + delta
    if new == 0:
        conn.execute('DELETE FROM balances WHERE token=? AND holder=?', (token, holder))
    else:
        conn.execute('INSERT INTO balances (token, holder, amount) VALUES (?, ?, ?) '
                     'ON CONFLICT(token, holder) DO UPDATE SET amount=excluded.amount', (token, holder, str(new)))
    change = (1 if new > 0 else 0) - (1 if old > 0 else 0)
    if change:
        conn.execute('UPDATE tokens SET holders = holders + ? WHERE address=?', (change, token))


def store(conn, rows, transfers, cursor):
    """Write one block height atomically, with the cursor. Re-running it changes nothing."""
    touched = {tr['token'] for tr in transfers}
    new_meta = {tk: token_meta(tk) for tk in touched
                if not conn.execute('SELECT 1 FROM tokens WHERE address=?', (tk,)).fetchone()}
    supplies = {tk: token_supply(tk) for tk in touched - set(new_meta)
                if any(ZERO_ADDR in (tr['from_addr'], tr['to_addr']) for tr in transfers if tr['token'] == tk)}
    conn.execute('BEGIN IMMEDIATE')
    try:
        for r in rows:
            conn.execute(f'INSERT OR IGNORE INTO txs ({", ".join(TX_COLS)}) VALUES ({", ".join("?" * len(TX_COLS))})',
                         tuple(r[c] for c in TX_COLS))
            for addr, role in r['addrs']:
                conn.execute('INSERT OR IGNORE INTO addr_txs (address, hash, role, height) VALUES (?, ?, ?, ?)',
                             (addr, r['hash'], role, r['height']))
        for tk, m in new_meta.items():
            first = min(tr['height'] for tr in transfers if tr['token'] == tk)
            conn.execute('INSERT OR IGNORE INTO tokens (address, name, symbol, decimals, total_supply, first_height) '
                         'VALUES (?, ?, ?, ?, ?, ?)', (tk, m['name'], m['symbol'], m['decimals'], m['total_supply'], first))
        for tk, sup in supplies.items():
            if sup is not None:
                conn.execute('UPDATE tokens SET total_supply=? WHERE address=?', (sup, tk))
        for tr in transfers:
            cur = conn.execute('INSERT OR IGNORE INTO token_transfers (hash, log_index, token, from_addr, to_addr, amount, height, ts) '
                               'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                               (tr['hash'], tr['log_index'], tr['token'], tr['from_addr'], tr['to_addr'], tr['amount'], tr['height'], tr['ts']))
            if cur.rowcount != 1:
                continue        # already applied in an earlier pass
            amount = int(tr['amount'])
            add_balance(conn, tr['token'], tr['from_addr'], -amount)
            add_balance(conn, tr['token'], tr['to_addr'], amount)
            conn.execute('UPDATE tokens SET transfers = transfers + 1 WHERE address=?', (tr['token'],))
            for a in (tr['from_addr'], tr['to_addr']):
                if a != ZERO_ADDR:
                    conn.execute('INSERT OR IGNORE INTO addr_txs (address, hash, role, height) VALUES (?, ?, ?, ?)',
                                 (a, tr['hash'], 'token', tr['height']))
        set_meta(conn, 'last_height', cursor)
        conn.execute('COMMIT')
    except BaseException:
        conn.execute('ROLLBACK')
        raise


# ─── Sync ─────────────────────────────────────────────────────────────

def tx_search(min_height, page):
    query = urllib.parse.quote(f'"tx.height>{min_height}"')
    url = f'{COMET_URL}/tx_search?query={query}&page={page}&per_page={SEARCH_PAGE}&order_by=%22asc%22'
    return http_json(url)['result']


def sync_once(conn):
    """One pass: fetch every tx above the cursor (bounded), store it height by height."""
    head = int(http_json(f'{COMET_URL}/status')['result']['sync_info']['latest_block_height'])
    set_meta(conn, 'chain_height', head)
    cursor = int(get_meta(conn, 'last_height') or 0)
    safe_head = max(cursor, head - HEAD_MARGIN)
    txs, page, complete = [], 1, False
    while True:
        res = tx_search(cursor, page)
        txs += res.get('txs') or []
        if page * SEARCH_PAGE >= int(res.get('total_count') or 0):
            complete = True
            break
        # Stop at the cap only once the pass spans 2+ heights (the cut one is dropped below). A single
        # height is fetched whole: max_gas is unlimited, so one block can exceed the cap (audit 2026-11 #5).
        if page >= MAX_SEARCH_PAGES and txs[0]['height'] != txs[-1]['height']:
            break
        page += 1
    by_height = {}
    for t in txs:
        by_height.setdefault(int(t['height']), []).append(t)
    if not complete and len(by_height) > 1:
        del by_height[max(by_height)]   # may be cut by the page cap: the next pass fetches it whole
    block_ts = {}
    for h in sorted(by_height):
        jobs = []
        for t in by_height[h]:
            eth_hashes = list(dict.fromkeys(a['ethereumTxHash'] for etype, a in events_of(t)
                                            if etype == 'ethereum_tx' and a.get('ethereumTxHash')))
            if eth_hashes and h not in block_ts:
                block_ts[h] = int(rpc('eth_getBlockByNumber', [hex(h), False])['timestamp'], 16)
            jobs += [(t, eh) for eh in eth_hashes] or [(t, None)]
        # Benchmark blocks hold ~1,000 txs: decode them in parallel (2 RPC calls each).
        with ThreadPoolExecutor(max_workers=8) as pool:
            decoded = list(pool.map(lambda j: decode_evm(j[0], j[1], block_ts[h]) if j[1] else (decode_cosmos(j[0]), []), jobs))
        rows = [r for r, _ in decoded]
        transfers = [tr for _, trs in decoded for tr in trs]
        store(conn, rows, transfers, max(cursor, min(h, safe_head)))
    if complete:
        set_meta(conn, 'last_height', safe_head)
    return len(txs)


def _utc_day(ts):
    return datetime.fromtimestamp(ts, timezone.utc).date()


def snapshot_supply(conn, now=None):
    day = _utc_day(now if now is not None else time.time()).isoformat()
    if conn.execute('SELECT 1 FROM supply_daily WHERE day=?', (day,)).fetchone():
        return
    amount = http_json(f'{LCD_URL}/cosmos/bank/v1beta1/supply/by_denom?denom=anvm')['amount']['amount']
    conn.execute('INSERT OR IGNORE INTO supply_daily (day, supply) VALUES (?, ?)', (day, amount))


def stats_daily(conn, days, now=None):
    end = _utc_day(now if now is not None else time.time())
    start = end - timedelta(days=days - 1)
    start_ts = int(datetime(start.year, start.month, start.day, tzinfo=timezone.utc).timestamp())
    by_day = lambda sql: dict(conn.execute(sql, (start_ts,)).fetchall())
    txs = by_day("SELECT date(ts, 'unixepoch'), COUNT(*) FROM txs WHERE ts >= ? GROUP BY 1")
    active = by_day("SELECT date(t.ts, 'unixepoch'), COUNT(DISTINCT a.address) FROM addr_txs a "
                    "JOIN txs t ON t.hash = a.hash WHERE t.ts >= ? AND a.role IN ('from', 'to', 'msg') GROUP BY 1")
    contracts = by_day("SELECT date(ts, 'unixepoch'), COUNT(*) FROM txs WHERE contract IS NOT NULL AND ts >= ? GROUP BY 1")
    supply = dict(conn.execute('SELECT day, supply FROM supply_daily WHERE day >= ?', (start.isoformat(),)).fetchall())
    items = []
    for i in range(days):
        d = (start + timedelta(days=i)).isoformat()
        items.append({'day': d, 'txs': txs.get(d, 0), 'active_addresses': active.get(d, 0),
                      'new_contracts': contracts.get(d, 0), 'supply': supply.get(d)})
    return items


# ─── HTTP API ─────────────────────────────────────────────────────────

class ApiError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def int_param(qs, name, default, lo, hi):
    v = qs.get(name, [str(default)])[0]
    if not re.fullmatch(r'\d{1,6}', v) or not lo <= int(v) <= hi:
        raise ApiError(400, f'invalid {name}')
    return int(v)


def addr_param(a):
    a = a.lower()
    if not ADDR_RE.match(a):
        raise ApiError(400, 'invalid address')
    return a


def tx_dict(row):
    d = dict(row)
    d['detail'] = json.loads(d['detail']) if d.get('detail') else None
    return d


def paged(conn, sql, args, page, conv=dict):
    rows = conn.execute(sql + ' LIMIT ? OFFSET ?', (*args, PER_PAGE + 1, (page - 1) * PER_PAGE)).fetchall()
    return {'items': [conv(r) for r in rows[:PER_PAGE]], 'page': page, 'has_next': len(rows) > PER_PAGE}


ACTIVE_ROLES = "role IN ('from', 'to', 'msg')"   # an account that acted or was paid, not a token contract touched


def api_status(conn, m, qs):
    return {'indexed_height': int(get_meta(conn, 'last_height') or 0), 'chain_height': int(get_meta(conn, 'chain_height') or 0),
            'txs': conn.execute('SELECT COUNT(*) FROM txs').fetchone()[0],
            'tokens': conn.execute('SELECT COUNT(*) FROM tokens').fetchone()[0],
            'addresses': conn.execute(f'SELECT COUNT(DISTINCT address) FROM addr_txs WHERE {ACTIVE_ROLES}').fetchone()[0]}


def api_txs(conn, m, qs):
    page = int_param(qs, 'page', 1, 1, MAX_PAGE)
    if 'min_value' in qs:   # whale filter, in whole NVM; value is a wei decimal string
        # ponytail: CAST scan over txs, no index; fine at testnet size, add a numeric column if txs reach millions.
        nvm = int_param(qs, 'min_value', 0, 1, 999_999)
        return paged(conn, 'SELECT * FROM txs WHERE CAST(value AS REAL) >= ? ORDER BY height DESC, hash',
                     (nvm * 1e18,), page, tx_dict)
    return paged(conn, 'SELECT * FROM txs ORDER BY height DESC, hash', (), page, tx_dict)


def api_addresses(conn, m, qs):
    return paged(conn, 'SELECT address, COUNT(DISTINCT hash) AS txs, MIN(height) AS first_height, MAX(height) AS last_height '
                       f'FROM addr_txs WHERE {ACTIVE_ROLES} GROUP BY address ORDER BY last_height DESC, address', (),
                 int_param(qs, 'page', 1, 1, MAX_PAGE))


def api_address(conn, m, qs):
    a, what = addr_param(m.group(1)), m.group(2)
    page = int_param(qs, 'page', 1, 1, MAX_PAGE)
    if what == 'tokens':        # paginated: anyone can airdrop junk tokens to an address
        return paged(conn, 'SELECT b.token, t.name, t.symbol, t.decimals, b.amount FROM balances b '
                           'LEFT JOIN tokens t ON t.address = b.token WHERE b.holder=? '
                           'ORDER BY CAST(b.amount AS REAL) DESC, b.token', (a,), page)
    if what == 'transfers':
        return paged(conn, 'SELECT tt.*, t.name, t.symbol, t.decimals FROM token_transfers tt '
                           'LEFT JOIN tokens t ON t.address = tt.token WHERE tt.from_addr=? OR tt.to_addr=? '
                           'ORDER BY tt.height DESC, tt.log_index DESC', (a, a), page)
    return paged(conn, 'SELECT DISTINCT t.* FROM addr_txs a JOIN txs t ON t.hash = a.hash '
                       'WHERE a.address=? ORDER BY t.height DESC, t.hash', (a,), page, tx_dict)


def api_tokens(conn, m, qs):
    return paged(conn, 'SELECT * FROM tokens ORDER BY holders DESC, transfers DESC, address', (),
                 int_param(qs, 'page', 1, 1, MAX_PAGE))


def api_token(conn, m, qs):
    a, what = addr_param(m.group(1)), m.group(2)
    tok = conn.execute('SELECT * FROM tokens WHERE address=?', (a,)).fetchone()
    if not tok:
        raise ApiError(404, 'unknown token')
    if not what:
        return dict(tok)
    page = int_param(qs, 'page', 1, 1, MAX_PAGE)
    if what == 'transfers':
        return paged(conn, 'SELECT * FROM token_transfers WHERE token=? ORDER BY height DESC, log_index DESC', (a,), page)
    supply = int(tok['total_supply']) if tok['total_supply'] else 0

    def holder(r):
        return {'holder': r['holder'], 'amount': r['amount'], 'share': int(r['amount']) / supply if supply else None}
    return paged(conn, 'SELECT holder, amount FROM balances WHERE token=? ORDER BY CAST(amount AS REAL) DESC, holder',
                 (a,), page, holder)


def api_cosmos_tx(conn, m, qs):
    h = m.group(1).upper()
    if not CHASH_RE.match(h):
        raise ApiError(400, 'invalid hash')
    row = conn.execute("SELECT * FROM txs WHERE hash=? AND kind='cosmos'", (h,)).fetchone()
    if not row:
        raise ApiError(404, 'unknown cosmos tx')
    try:
        messages = http_json(f'{LCD_URL}/cosmos/tx/v1beta1/txs/{h}')['tx']['body'].get('messages') or []
    except Exception:
        messages = []
    return {'tx': tx_dict(row), 'messages': messages}


def api_stats(conn, m, qs):
    return {'items': stats_daily(conn, int_param(qs, 'days', 30, 1, 365))}


ROUTES = [
    (re.compile(r'^/api/status$'), api_status),
    (re.compile(r'^/api/txs$'), api_txs),
    (re.compile(r'^/api/addresses$'), api_addresses),
    (re.compile(r'^/api/address/([^/]+)/(txs|transfers|tokens)$'), api_address),
    (re.compile(r'^/api/tokens$'), api_tokens),
    (re.compile(r'^/api/token/([^/]+)(?:/(holders|transfers))?$'), api_token),
    (re.compile(r'^/api/cosmos-tx/([^/]+)$'), api_cosmos_tx),
    (re.compile(r'^/api/stats/daily$'), api_stats),
]


class Handler(BaseHTTPRequestHandler):
    server_version = 'NovaMoneyIndexer/1.0'

    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(u.query)
        for pattern, fn in ROUTES:
            m = pattern.match(u.path)
            if not m:
                continue
            conn = sqlite3.connect(DB_PATH, timeout=10)
            conn.row_factory = sqlite3.Row
            try:
                return self._send(200, fn(conn, m, qs))
            except ApiError as e:
                return self._send(e.code, {'error': str(e)})
            except Exception as e:
                log(f'API error on {u.path}: {e!r}')
                return self._send(500, {'error': 'internal error'})
            finally:
                conn.close()
        self._send(404, {'error': 'not found'})

    def log_message(self, fmt, *args):
        pass        # nginx already logs requests


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True


# ─── Main ─────────────────────────────────────────────────────────────

def sync_loop():
    conn = connect()
    delay = POLL_SECONDS
    while True:
        try:
            n = sync_once(conn)
            if n > SEARCH_PAGE:
                log(f'synced {n} txs, cursor {get_meta(conn, "last_height")}')
            snapshot_supply(conn)
            delay = POLL_SECONDS
        except Exception as e:
            log(f'sync error (retrying in {min(delay * 2, 60):.0f}s): {e!r}')
            delay = min(delay * 2, 60)
        time.sleep(delay)


def main():
    if '--rebuild' in sys.argv:
        for suffix in ('', '-wal', '-shm'):
            try:
                os.remove(DB_PATH + suffix)
            except FileNotFoundError:
                pass
    connect().close()
    threading.Thread(target=sync_loop, daemon=True).start()
    log(f'API on 127.0.0.1:{PORT}, db {DB_PATH}')
    Server(('127.0.0.1', PORT), Handler).serve_forever()


if __name__ == '__main__':
    main()
