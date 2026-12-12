/* Moved out of dashboard.html for a strict CSP (CN-005b). */
// ── Config ──────────────────────────────────────────────────
let RPC_URL = window.location.protocol + '//' + window.location.hostname.replace('explorer.', 'rpc.');
let API_URL = window.location.protocol + '//' + window.location.hostname.replace('explorer.', 'api.');
let REFRESH_SEC = 5;
let refreshTimer = null;

// ── Tab switching ───────────────────────────────────────────
function switchTab(name) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.getElementById('tab-' + name).classList.add('active');
    event.target.classList.add('active');

    if (name === 'overview') loadOverview();
    if (name === 'blocks') loadBlocks();
    if (name === 'oracle') loadOracle();
    if (name === 'indexer') loadIndexer();
    if (name === 'settings') checkConnections();
}

// ── Helpers ─────────────────────────────────────────────────
function short(s, n=10) { return s ? s.slice(0, n) + '...' + s.slice(-6) : '-'; }
function timeAgo(ts) {
    const diff = Math.floor(Date.now()/1000) - ts;
    if (diff < 60) return diff + 's ago';
    if (diff < 3600) return Math.floor(diff/60) + 'm ago';
    return Math.floor(diff/3600) + 'h ago';
}
function formatPrice(p) {
    if (p >= 1000) return '$' + p.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
    if (p >= 1) return '$' + p.toFixed(4);
    return '$' + p.toFixed(8);
}
// HTML-escape values from API/RPC before injecting via innerHTML (CWE-79).
function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

async function rpcCall(method, params=[]) {
    const res = await fetch(RPC_URL, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({jsonrpc:'2.0', method, params, id:1})
    });
    const json = await res.json();
    return json.result;
}

async function apiGet(path) {
    const res = await fetch(API_URL + path);
    return await res.json();
}

async function apiPost(path, body) {
    const res = await fetch(API_URL + path, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(body)
    });
    return await res.json();
}

async function rpcCallSafe(method, params=[]) {
    try { return await rpcCall(method, params); } catch(e) { return null; }
}

async function getRecentBlocks(limit, withTxs = false) {
    const latestHex = await rpcCall('eth_blockNumber', []);
    const latestNum = parseInt(latestHex, 16);
    const calls = [];
    for (let i = 0; i < limit; i++) {
        const bn = Math.max(0, latestNum - i);
        calls.push(rpcCallSafe('eth_getBlockByNumber', ['0x' + bn.toString(16), withTxs]));
    }
    return (await Promise.all(calls)).filter(Boolean);
}

// ── Overview ────────────────────────────────────────────────
async function loadOverview() {
    try {
        const [chainIdHex, latestHex, gasPriceHex] = await Promise.all([
            rpcCall('eth_chainId', []),
            rpcCall('eth_blockNumber', []),
            rpcCall('eth_gasPrice', [])
        ]);
        const chainId = parseInt(chainIdHex, 16);
        const latestNum = parseInt(latestHex, 16);
        const gasPriceGwei = (parseInt(gasPriceHex, 16) / 1e9).toFixed(2);

        const blocks = await getRecentBlocks(8, false);

        let avgBlockTime = 3.0;
        if (blocks.length >= 2) {
            const diffs = [];
            for (let i = 0; i < blocks.length - 1; i++)
                diffs.push(parseInt(blocks[i].timestamp, 16) - parseInt(blocks[i+1].timestamp, 16));
            avgBlockTime = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        }

        document.getElementById('statusDot').className = 'status-dot';
        document.getElementById('statusText').textContent = 'Connected';
        document.getElementById('blockCounter').textContent = '#' + latestNum;

        document.getElementById('overviewCards').innerHTML = `
            <div class="card">
                <div class="label">Latest Block</div>
                <div class="value">#${latestNum.toLocaleString()}</div>
                <div class="sub">Chain ID: ${chainId}</div>
            </div>
            <div class="card">
                <div class="label">Block Time</div>
                <div class="value">${avgBlockTime.toFixed(1)}s</div>
                <div class="sub">Average last 8 blocks</div>
            </div>
            <div class="card">
                <div class="label">Max Supply</div>
                <div class="value">210M</div>
                <div class="sub">NVM — emission −2%/year, no halving</div>
            </div>
            <div class="card">
                <div class="label">Validators</div>
                <div class="value">2</div>
                <div class="sub">Active in consensus</div>
            </div>
            <div class="card">
                <div class="label">Gas Price</div>
                <div class="value">${gasPriceGwei}</div>
                <div class="sub">Gwei</div>
            </div>
        `;

        let rows = '';
        for (const b of blocks) {
            const blockNum = parseInt(b.number, 16);
            const ts = parseInt(b.timestamp, 16);
            rows += `<tr>
                <td><strong>#${blockNum.toLocaleString()}</strong></td>
                <td class="hash">${short(b.hash)}</td>
                <td class="addr">${short(b.miner)}</td>
                <td>${(b.transactions||[]).length}</td>
                <td>${parseInt(b.gasUsed,16).toLocaleString()}</td>
                <td>${timeAgo(ts)}</td>
            </tr>`;
        }
        document.getElementById('overviewBlocks').innerHTML = rows || '<tr><td colspan=6 style="text-align:center;color:#555">No blocks yet</td></tr>';
    } catch(e) {
        document.getElementById('statusDot').className = 'status-dot offline';
        document.getElementById('statusText').textContent = 'Offline';
        console.error('Overview error:', e);
    }
}

// ── Blocks ──────────────────────────────────────────────────
async function loadBlocks() {
    try {
        const blocks = await getRecentBlocks(20, false);
        let rows = '';
        for (const b of blocks) {
            const blockNum = parseInt(b.number, 16);
            const ts = parseInt(b.timestamp, 16);
            rows += `<tr>
                <td><strong>#${blockNum.toLocaleString()}</strong></td>
                <td class="hash">${short(b.hash, 12)}</td>
                <td class="addr">${short(b.miner, 12)}</td>
                <td>${(b.transactions||[]).length}</td>
                <td>${parseInt(b.gasUsed,16).toLocaleString()}</td>
                <td>${new Date(ts * 1000).toLocaleTimeString()}</td>
            </tr>`;
        }
        document.getElementById('blocksTable').innerHTML = rows;
    } catch(e) { console.error('Blocks error:', e); }
}

async function searchBlock() {
    const num = document.getElementById('blockSearch').value;
    if (!num) return;
    try {
        const blockNumHex = '0x' + parseInt(num).toString(16);
        const b = await rpcCall('eth_getBlockByNumber', [blockNumHex, false]);
        if (b) {
            const blockNum = parseInt(b.number, 16);
            const ts = parseInt(b.timestamp, 16);
            const gasUsed = parseInt(b.gasUsed, 16);
            const gasLimit = parseInt(b.gasLimit, 16);
            document.getElementById('blockDetail').style.display = 'block';
            document.getElementById('blockDetail').innerHTML = `
                <div class="card">
                    <div class="label">Block #${blockNum}</div>
                    <table style="width:100%;margin-top:12px">
                        <tr><td style="color:#888;width:140px">Hash</td><td class="hash">${escHtml(b.hash)}</td></tr>
                        <tr><td style="color:#888">Parent Hash</td><td class="hash">${escHtml(b.parentHash)}</td></tr>
                        <tr><td style="color:#888">Miner</td><td class="addr">${escHtml(b.miner)}</td></tr>
                        <tr><td style="color:#888">Timestamp</td><td>${new Date(ts*1000).toLocaleString()}</td></tr>
                        <tr><td style="color:#888">Transactions</td><td>${(b.transactions||[]).length}</td></tr>
                        <tr><td style="color:#888">Gas Used</td><td>${gasUsed.toLocaleString()} / ${gasLimit.toLocaleString()}</td></tr>
                    </table>
                </div>`;
        } else {
            document.getElementById('blockDetail').style.display = 'block';
            document.getElementById('blockDetail').innerHTML = `<div class="card"><div class="label" style="color:#ef4444">Block not found</div></div>`;
        }
    } catch(e) { console.error('Block search error:', e); }
}

// ── Oracle ──────────────────────────────────────────────────
async function loadOracle() {
    document.getElementById('priceCards').innerHTML = '<div class="card"><div class="label">Oracle</div><div class="sub">Price oracle not deployed on this testnet.</div></div>';
    return;
    try {
        const prices = await apiGet('/api/v1/oracle/prices');
        let cards = '';
        for (const p of prices.data) {
            const isStale = (Date.now()/1000 - p.timestamp) > 3600;
            cards += `
                <div class="price-card">
                    <div class="pair">${escHtml(p.pair)}</div>
                    <div class="price">${formatPrice(p.price)}</div>
                    <div class="meta ${isStale ? 'stale' : ''}">
                        Round #${p.round_id} | Source: ${escHtml(p.source)} | ${timeAgo(p.timestamp)}
                        ${isStale ? ' | STALE' : ''}
                    </div>
                </div>`;
        }
        document.getElementById('priceCards').innerHTML = cards;

        // Load history for first pair
        if (prices.data.length > 0) {
            const pair = prices.data[0].pair.replace('/', '-');
            const history = await apiGet('/api/v1/oracle/prices/' + pair + '/history');
            let rows = '';
            for (const h of (history.data || []).slice(-20).reverse()) {
                rows += `<tr>
                    <td>${escHtml(h.pair)}</td>
                    <td>${formatPrice(h.price)}</td>
                    <td>${escHtml(h.source)}</td>
                    <td>#${h.round_id}</td>
                    <td>${timeAgo(h.timestamp)}</td>
                </tr>`;
            }
            document.getElementById('priceHistory').innerHTML = rows || '<tr><td colspan=5 style="text-align:center;color:#555">No history yet</td></tr>';
        }
    } catch(e) { console.error('Oracle error:', e); }
}

async function updatePrice() {
    const pair = document.getElementById('oraclePair').value;
    const price = parseFloat(document.getElementById('oraclePrice').value);
    const reporter = document.getElementById('oracleReporter').value;
    if (!pair || !price) { alert('Fill in pair and price'); return; }

    try {
        const result = await apiPost('/api/v1/oracle/update', { pair, price, reporter });
        document.getElementById('oracleResult').textContent = result.success
            ? `Updated ${pair} = ${formatPrice(price)} (round #${result.data.round_id})`
            : `Error: ${result.error}`;
        loadOracle();
    } catch(e) {
        document.getElementById('oracleResult').textContent = 'Error: ' + e.message;
    }
}

// ── Indexer (client-side via RPC — no server required) ───────
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const INDEXER_DEPTH = 100;

async function loadIndexer() {
    document.getElementById('indexerCards').innerHTML =
        '<div class="card"><div class="label">Indexer</div><div class="sub" style="color:#888">Scanning last ' + INDEXER_DEPTH + ' blocks…</div></div>';
    try {
        const latestHex = await rpcCall('eth_blockNumber', []);
        const latest = parseInt(latestHex, 16);
        const fromBlock = Math.max(0, latest - INDEXER_DEPTH + 1);
        const fromHex = '0x' + fromBlock.toString(16);

        // Scan blocks for contract deployments + fetch all logs in parallel
        const [blocks, allLogs] = await Promise.all([
            (async () => {
                const calls = [];
                for (let i = 0; i < Math.min(INDEXER_DEPTH, 50); i++)
                    calls.push(rpcCallSafe('eth_getBlockByNumber', ['0x' + Math.max(0, latest - i).toString(16), true]));
                return (await Promise.all(calls)).filter(Boolean);
            })(),
            rpcCallSafe('eth_getLogs', [{ fromBlock: fromHex, toBlock: latestHex }])
        ]);

        // Contract deployments: tx.to === null
        const deployTxs = [];
        for (const b of blocks)
            for (const tx of (b.transactions || []))
                if (!tx.to || tx.to === '0x0000000000000000000000000000000000000000')
                    deployTxs.push(tx);

        const receipts = (await Promise.all(
            deployTxs.slice(0, 10).map(tx => rpcCallSafe('eth_getTransactionReceipt', [tx.hash]))
        )).filter(r => r && r.contractAddress);

        const logs = allLogs || [];
        const transferLogs = logs.filter(l => l.topics && l.topics[0] === TRANSFER_TOPIC && l.topics.length >= 3).slice(-10).reverse();
        const eventLogs   = logs.filter(l => l.topics && l.topics[0] !== TRANSFER_TOPIC).slice(-10).reverse();

        document.getElementById('indexerCards').innerHTML = `
            <div class="card"><div class="label">Blocks Scanned</div><div class="value">${INDEXER_DEPTH}</div><div class="sub">Live via RPC</div></div>
            <div class="card"><div class="label">Contracts Found</div><div class="value">${receipts.length}</div><div class="sub">In last 50 blocks</div></div>
            <div class="card"><div class="label">ERC-20 Transfers</div><div class="value">${transferLogs.length}</div><div class="sub">In last ${INDEXER_DEPTH} blocks</div></div>
            <div class="card"><div class="label">Total Events</div><div class="value">${logs.length}</div><div class="sub">In last ${INDEXER_DEPTH} blocks</div></div>
        `;

        // Contracts table
        let cRows = '';
        for (const r of receipts) {
            const tx = deployTxs.find(t => t.hash === r.transactionHash);
            cRows += `<tr>
                <td class="addr">${escHtml(short(r.contractAddress, 12))}</td>
                <td class="addr">${escHtml(short(tx ? tx.from : '-', 12))}</td>
                <td>#${parseInt(r.blockNumber, 16)}</td>
                <td>-</td><td>-</td>
            </tr>`;
        }
        document.getElementById('contractsTable').innerHTML = cRows ||
            '<tr><td colspan=5 style="text-align:center;color:#555;padding:16px">No contracts deployed in last 50 blocks</td></tr>';

        // Transfers table
        let tRows = '';
        for (const l of transferLogs) {
            const from = '0x' + l.topics[1].slice(26);
            const to   = '0x' + l.topics[2].slice(26);
            tRows += `<tr>
                <td class="addr">${escHtml(short(l.address, 10))}</td>
                <td class="addr">${escHtml(short(from, 10))}</td>
                <td class="addr">${escHtml(short(to, 10))}</td>
                <td>#${parseInt(l.blockNumber, 16)}</td>
            </tr>`;
        }
        document.getElementById('transfersTable').innerHTML = tRows ||
            '<tr><td colspan=4 style="text-align:center;color:#555;padding:16px">No ERC-20 transfers in last ' + INDEXER_DEPTH + ' blocks</td></tr>';

        // Events table
        let eRows = '';
        for (const l of eventLogs) {
            eRows += `<tr>
                <td class="addr">${escHtml(short(l.address, 10))}</td>
                <td class="hash">${escHtml(short(l.topics[0] || '-', 10))}</td>
                <td>#${parseInt(l.blockNumber, 16)}</td>
                <td class="hash">${escHtml(short(l.transactionHash, 10))}</td>
            </tr>`;
        }
        document.getElementById('eventsTable').innerHTML = eRows ||
            '<tr><td colspan=4 style="text-align:center;color:#555;padding:16px">No events in last ' + INDEXER_DEPTH + ' blocks</td></tr>';

    } catch(e) {
        console.error('Indexer error:', e);
        document.getElementById('indexerCards').innerHTML =
            '<div class="card"><div class="label" style="color:#ef4444">Error</div><div class="sub">' + escHtml(e.message) + '</div></div>';
    }
}

// ── GraphQL (client-side resolver — no server required) ─────
function gqlFields(query, type) {
    const re = new RegExp('\\b' + type + '\\s*(?:\\([^)]*\\))?\\s*\\{([^}]*)\\}');
    const m = query.match(re);
    if (!m) return null;
    return m[1].trim().split(/\s+/).filter(f => /^\w+$/.test(f));
}
function pickFields(obj, fields) {
    if (!fields || !fields.length) return obj;
    const out = {};
    for (const f of fields) if (f in obj) out[f] = obj[f];
    return out;
}
async function gqlResolveNetwork(fields) {
    const [chainIdHex, latestHex] = await Promise.all([
        rpcCallSafe('eth_chainId', []),
        rpcCallSafe('eth_blockNumber', [])
    ]);
    return pickFields({
        chainId: parseInt(chainIdHex, 16),
        chainName: 'NovaMoney',
        symbol: 'NVM',
        latestBlock: parseInt(latestHex, 16),
        maxSupply: '210,000,000 NVM',
        blockReward: 'decaying emission: 10,800 NVM/day in year 1, -2%/year',
        maxValidators: 5
    }, fields);
}
async function gqlResolveBlocks(limit, fields) {
    const blocks = await getRecentBlocks(Math.min(limit, 20), false);
    return blocks.map(b => pickFields({
        number: parseInt(b.number, 16),
        hash: b.hash,
        validator: b.miner,
        timestamp: parseInt(b.timestamp, 16),
        gasUsed: parseInt(b.gasUsed, 16),
        transactionCount: (b.transactions || []).length
    }, fields));
}
async function gqlResolveLatestBlock(fields) {
    const latestHex = await rpcCall('eth_blockNumber', []);
    const b = await rpcCall('eth_getBlockByNumber', [latestHex, false]);
    return pickFields({
        number: parseInt(b.number, 16),
        hash: b.hash,
        validator: b.miner,
        timestamp: parseInt(b.timestamp, 16),
        gasUsed: parseInt(b.gasUsed, 16),
        transactionCount: (b.transactions || []).length
    }, fields);
}
async function gqlResolveAccount(address, fields) {
    const [balHex, nonceHex, code] = await Promise.all([
        rpcCallSafe('eth_getBalance', [address, 'latest']),
        rpcCallSafe('eth_getTransactionCount', [address, 'latest']),
        rpcCallSafe('eth_getCode', [address, 'latest'])
    ]);
    return pickFields({
        address,
        balanceNvm: Number(BigInt(balHex || '0x0')) / 1e18,
        nonce: parseInt(nonceHex || '0x0', 16),
        isContract: !!(code && code !== '0x')
    }, fields);
}
async function runGraphQL() {
    const query = document.getElementById('graphqlQuery').value;
    const resultEl = document.getElementById('graphqlResult');
    resultEl.textContent = 'Running…';
    const data = {};
    const errors = [];
    try {
        if (/\bnetwork\s*\{/.test(query)) {
            try { data.network = await gqlResolveNetwork(gqlFields(query, 'network')); }
            catch(e) { errors.push({ path: 'network', message: e.message }); }
        }
        const blocksMatch = query.match(/\bblocks\s*(?:\(\s*limit\s*:\s*(\d+)\s*\))?\s*\{/);
        if (blocksMatch) {
            const limit = parseInt(blocksMatch[1] || '5');
            try { data.blocks = await gqlResolveBlocks(limit, gqlFields(query, 'blocks')); }
            catch(e) { errors.push({ path: 'blocks', message: e.message }); }
        }
        if (/\blatestBlock\s*\{/.test(query)) {
            try { data.latestBlock = await gqlResolveLatestBlock(gqlFields(query, 'latestBlock')); }
            catch(e) { errors.push({ path: 'latestBlock', message: e.message }); }
        }
        const accountMatch = query.match(/\baccount\s*\(\s*address\s*:\s*"([^"]+)"/);
        if (accountMatch) {
            try { data.account = await gqlResolveAccount(accountMatch[1], gqlFields(query, 'account')); }
            catch(e) { errors.push({ path: 'account', message: e.message }); }
        }
        if (!Object.keys(data).length && !errors.length) {
            errors.push({ message: 'No recognized fields. Use: network, blocks, latestBlock, account(address:"0x...")' });
        }
        const out = { data };
        if (errors.length) out.errors = errors;
        resultEl.textContent = JSON.stringify(out, null, 2);
    } catch(e) {
        resultEl.textContent = JSON.stringify({ errors: [{ message: e.message }] }, null, 2);
    }
}

const PRESETS = {
    network: `{
  network {
    chainId
    chainName
    symbol
    latestBlock
    maxSupply
    blockReward
    maxValidators
  }
}`,
    blocks: `{
  blocks(limit: 5) {
    number
    hash
    validator
    timestamp
    gasUsed
    transactionCount
  }
}`,
    account: `{
  account(address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266") {
    address
    balanceNvm
    nonce
    isContract
  }
}`,
    combined: `{
  network {
    chainName
    latestBlock
    symbol
  }
  latestBlock {
    number
    hash
    validator
    transactionCount
  }
  account(address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266") {
    balanceNvm
    nonce
  }
}`
};

function loadPreset() {
    const sel = document.getElementById('graphqlPresets').value;
    if (sel && PRESETS[sel]) {
        document.getElementById('graphqlQuery').value = PRESETS[sel];
    }
}

// ── Settings ────────────────────────────────────────────────
function saveSettings() {
    RPC_URL = document.getElementById('rpcUrl').value;
    API_URL = document.getElementById('apiUrl').value;
    REFRESH_SEC = parseInt(document.getElementById('refreshInterval').value) || 5;
    startAutoRefresh();
    checkConnections();
    loadOverview();
}

async function checkConnections() {
    const el = document.getElementById('connectionStatus');
    let html = '';

    try {
        const block = await rpcCall('eth_blockNumber');
        html += `<div style="color:#22c55e">JSON-RPC (${escHtml(RPC_URL)}): Connected — Block #${parseInt(block, 16).toLocaleString()}</div>`;
    } catch(e) {
        html += `<div style="color:#ef4444">JSON-RPC (${escHtml(RPC_URL)}): Failed — ${escHtml(e.message)}</div>`;
    }

    try {
        const info = await apiGet('/cosmos/base/tendermint/v1beta1/node_info');
        const moniker = info?.default_node_info?.moniker || info?.node_info?.moniker || 'node';
        html += `<div style="color:#22c55e">Cosmos REST (${escHtml(API_URL)}): Connected — ${escHtml(moniker)}</div>`;
    } catch(e) {
        html += `<div style="color:#ef4444">Cosmos REST (${escHtml(API_URL)}): Failed — ${escHtml(e.message)}</div>`;
    }

    html += `<div style="color:#888">GraphQL: client-side resolver (no server needed)</div>`;
    html += `<div style="color:#888">Indexer: client-side via eth_getLogs (no server needed)</div>`;
    el.innerHTML = html;
}

// ── Auto-refresh ────────────────────────────────────────────
function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
        const active = document.querySelector('.tab-content.active');
        if (active.id === 'tab-overview') loadOverview();
    }, REFRESH_SEC * 1000);
}

// ── Init ────────────────────────────────────────────────────
document.getElementById('rpcUrl').value = RPC_URL;
document.getElementById('apiUrl').value = API_URL;
loadOverview();
startAutoRefresh();
