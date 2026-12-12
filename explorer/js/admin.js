/* Moved out of admin.html for a strict CSP (CN-005b). */
// ── Config ──
const host = window.location.hostname;
const RPC_URL = window.location.protocol + '//' + host.replace('explorer.', 'rpc.');
const API_URL = window.location.protocol + '//' + host.replace('explorer.', 'api.');   // Cosmos LCD
const SCAN_URL = window.location.protocol + '//' + host.replace('explorer.', 'scan.');
const IDX_URL = '/api';   // novamoney-indexer, proxied same-origin by nginx (read-only GET)
const WHALE_THRESHOLD = 20000;
const MAX_SUPPLY = 210000000;
// Access control is nginx auth_basic on /admin.html (admin.htpasswd). There is
// deliberately no JavaScript password gate: it added no security and shipped
// the password hash to every visitor (offline-crackable).

// Genesis/keyring accounts (labels match the evmosd keyring key names on the VPS).
const SYSTEM_WALLETS = {
    '0x788698824557908ea83569e994d9a10f13855c5e': 'Team',
    '0x7b7592b3e2a2c3f18a3aea752417b62b4bda1623': 'Faucet',
    '0x8ee4ba58cea579642e2e4a8f1f607fcd0f8f8bda': 'Reserve',
    '0xee4105eff321e1b1147d49846728d94ef5292753': 'Validator 1',
};

// ── Helpers ──
function short(s, n=10) { return s ? s.slice(0, n) + '…' + s.slice(-6) : '-'; }
function timeAgo(ts) {
    const diff = Math.floor(Date.now()/1000) - ts;
    if (diff < 60) return diff + 's ago';
    if (diff < 3600) return Math.floor(diff/60) + 'm ago';
    if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
    return Math.floor(diff/86400) + 'd ago';
}
// wei (hex "0x…" or decimal string) → NVM number, 4 decimals kept.
function nvm(wei) {
    try { return Number(BigInt(wei || 0) / 10n ** 14n) / 1e4; } catch (e) { return 0; }
}
function fmtNVM(n) { return Number(n).toLocaleString('en-US', {maximumFractionDigits: 2}); }
function fmtInt(n) { return Number(n).toLocaleString('en-US'); }
// HTML-escape every value from API/RPC/user input before innerHTML injection (CWE-79).
function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
function addrLink(a, label) {
    if (!a) return '-';
    return `<a class="addr" href="${SCAN_URL}/#/address/${escHtml(a)}" target="_blank" rel="noopener">${escHtml(label || short(a))}</a>`;
}
function txLink(hash, kind) {
    const path = kind === 'cosmos' ? '#/cosmos-tx/' : '#/tx/';
    return `<a class="hash" href="${SCAN_URL}/${path}${escHtml(hash)}" target="_blank" rel="noopener">${escHtml(short(hash))}</a>`;
}
function errRow(cols, e) {
    return `<tr><td colspan="${cols}" class="err">Error: ${escHtml(e.message)}</td></tr>`;
}
function pager(id, page, hasNext, fn) {
    document.getElementById(id).innerHTML =
        `<button ${page <= 1 ? 'disabled' : ''} data-call="${fn}" data-args="[${page - 1}]">← Prev</button>` +
        `<span>Page ${page}</span>` +
        `<button ${hasNext ? '' : 'disabled'} data-call="${fn}" data-args="[${page + 1}]">Next →</button>`;
}

async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(url.replace(/\?.*/, '') + ' → HTTP ' + res.status);
    return res.json();
}
const lcd = path => getJSON(API_URL + path);
const idx = path => getJSON(IDX_URL + path);

async function rpcCall(method, params=[]) {
    const res = await fetch(RPC_URL, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({jsonrpc:'2.0', method, params, id: Date.now()})
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
}
async function rpcCallSafe(method, params=[]) {
    try { return await rpcCall(method, params); } catch(e) { return null; }
}
async function getRecentBlocks(limit) {
    const latestNum = parseInt(await rpcCall('eth_blockNumber', []), 16);
    const calls = [];
    for (let i = 0; i < limit; i++) {
        calls.push(rpcCallSafe('eth_getBlockByNumber', ['0x' + Math.max(0, latestNum - i).toString(16), false]));
    }
    return (await Promise.all(calls)).filter(Boolean);
}
function avgBlockTime(blocks) {
    if (blocks.length < 2) return 0;
    const first = parseInt(blocks[blocks.length - 1].timestamp, 16), last = parseInt(blocks[0].timestamp, 16);
    return (last - first) / (blocks.length - 1);
}

// bech32 data part → bytes (checksum not verified: input comes from our own LCD).
function bech32Bytes(s) {
    const CH = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
    const data = s.slice(s.lastIndexOf('1') + 1, -6);
    let acc = 0, bits = 0; const out = [];
    for (const c of data) {
        acc = ((acc << 5) | CH.indexOf(c)) & 0xfff; bits += 5;
        if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 0xff); }
    }
    return out;
}
const bytesHex = b => '0x' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
// CometBFT consensus address = first 20 bytes of sha256(ed25519 pubkey).
async function consHex(b64) {
    const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return bytesHex(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)).slice(0, 20));
}

// ── Chain data (same maths as scan/js/chain.js) ──
// Evmos v20 x/inflation mints once per daily epoch: daily = (a·(1−r)^period + c) / 3 / 365.
async function loadTokenomics() {
    const [sup, pool, infl, per, dist, cp] = await Promise.all([
        lcd('/cosmos/bank/v1beta1/supply/by_denom?denom=anvm'),
        lcd('/cosmos/staking/v1beta1/pool'),
        lcd('/evmos/inflation/v1/params'),
        lcd('/evmos/inflation/v1/period'),
        lcd('/cosmos/distribution/v1beta1/params'),
        lcd('/cosmos/distribution/v1beta1/community_pool'),
    ]);
    const p = infl.params, e = p.exponential_calculation, period = Number(per.period);
    const daily = p.enable_inflation ? (Number(e.a) * Math.pow(1 - Number(e.r), period) + Number(e.c)) / 3 / 365 : 0;
    const tax = Number(dist.params.community_tax);
    const bonded = nvm(pool.pool.bonded_tokens);
    const coin = (cp.pool || []).find(c => c.denom === 'anvm');
    return {
        supply: nvm(sup.amount.amount), bonded, notBonded: nvm(pool.pool.not_bonded_tokens),
        daily, period, tax, r: Number(e.r), a: Number(e.a), c: Number(e.c), enabled: p.enable_inflation,
        apr: bonded > 0 ? daily * 365 * Number(p.inflation_distribution.staking_rewards) * (1 - tax) / bonded * 100 : 0,
        communityPool: coin ? Number(coin.amount) / 1e18 : 0,
    };
}

async function loadValidatorSet() {
    const [v, si, sp, pool] = await Promise.all([
        lcd('/cosmos/staking/v1beta1/validators?pagination.limit=100'),   // the LCD refuses limit >= 200
        lcd('/cosmos/slashing/v1beta1/signing_infos?pagination.limit=100'),
        lcd('/cosmos/slashing/v1beta1/params'),
        lcd('/cosmos/staking/v1beta1/pool'),
    ]);
    const missed = new Map((si.info || []).map(i => [bytesHex(bech32Bytes(i.address)), i]));
    const vals = await Promise.all((v.validators || []).map(async x => {
        const cons = await consHex(x.consensus_pubkey.key);
        return {
            moniker: x.description?.moniker || x.operator_address,
            operator: x.operator_address,
            evm: bytesHex(bech32Bytes(x.operator_address)),
            jailed: x.jailed === true,
            bonded: x.status === 'BOND_STATUS_BONDED' && x.jailed !== true,
            status: x.status.replace('BOND_STATUS_', ''),
            tokens: nvm(x.tokens),
            commission: Number(x.commission?.commission_rates?.rate || 0),
            signing: missed.get(cons),
        };
    }));
    vals.sort((a, b) => b.tokens - a.tokens);
    return { vals, window: Number(sp.params.signed_blocks_window), bonded: nvm(pool.pool.bonded_tokens) };
}

async function walletLabels() {
    const labels = new Map(Object.entries(SYSTEM_WALLETS));
    try {
        const { vals } = await loadValidatorSet();
        for (const v of vals) labels.set(v.evm, 'Validator: ' + v.moniker);
    } catch (e) { console.warn('validator labels:', e); }
    return labels;
}

// ── Tab switching ──
function switchTab(name, el) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.getElementById('tab-' + name).classList.add('active');
    el.classList.add('active');

    if (name === 'overview') loadOverview();
    if (name === 'transactions') loadTransactions(1);
    if (name === 'whales') loadWhales(1);
    if (name === 'wallets') loadWallets(1);
    if (name === 'validators') loadValidators();
    if (name === 'health') loadHealth();
}

// ── OVERVIEW ──
function barChart(items, key, color, title, summable = true) {
    const W = 600, H = 140, max = Math.max(1, ...items.map(i => i[key]));
    const bw = W / items.length;
    const bars = items.map((it, i) => {
        const h = Math.round(it[key] / max * (H - 10));
        return `<rect x="${(i * bw + 1).toFixed(1)}" y="${H - h}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h}" fill="${color}" rx="2">` +
               `<title>${escHtml(it.day)}: ${fmtInt(it[key])}</title></rect>`;
    }).join('');
    const total = items.reduce((s, i) => s + i[key], 0);
    return `<div class="chart">
        <div class="label"><span>${title}</span><span>${summable ? fmtInt(total) + ' in ' + items.length + 'd · ' : ''}max ${fmtInt(max)}/day</span></div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg>
        <div class="axis"><span>${escHtml(items[0]?.day)}</span><span>${escHtml(items[items.length - 1]?.day)}</span></div>
    </div>`;
}

async function loadOverview() {
    try {
        const [chainIdHex, blocks] = await Promise.all([rpcCall('eth_chainId', []), getRecentBlocks(10)]);
        const latestNum = parseInt(blocks[0].number, 16);
        document.getElementById('statusDot').className = 'status-dot';
        document.getElementById('statusText').textContent = 'Connected';
        document.getElementById('blockHeight').textContent = '#' + latestNum;

        const [tk, vs, st, stats] = await Promise.all([
            loadTokenomics().catch(() => null), loadValidatorSet().catch(() => null),
            idx('/status').catch(() => null), idx('/stats/daily?days=30').catch(() => null),
        ]);
        const active = vs ? vs.vals.filter(v => v.bonded).length : null;
        const jailed = vs ? vs.vals.filter(v => v.jailed).length : 0;
        const na = '<span class="muted">n/a</span>';

        document.getElementById('overviewCards').innerHTML = `
            <div class="card">
                <div class="label">Block Height</div>
                <div class="value">#${fmtInt(latestNum)}</div>
                <div class="sub">Chain ID: ${parseInt(chainIdHex, 16)} · ${avgBlockTime(blocks).toFixed(1)}s/block</div>
            </div>
            <div class="card">
                <div class="label">Total Supply</div>
                <div class="value">${tk ? fmtNVM(tk.supply) : na}</div>
                <div class="sub">${tk ? (tk.supply / MAX_SUPPLY * 100).toFixed(3) + '% of 210M NVM' : ''}</div>
            </div>
            <div class="card">
                <div class="label">Daily Emission</div>
                <div class="value">${tk ? fmtNVM(tk.daily) : na}</div>
                <div class="sub">NVM/day · staking APR ${tk ? tk.apr.toFixed(1) + '%' : 'n/a'}</div>
            </div>
            <div class="card ${jailed ? 'alert' : (active ? 'ok' : '')}">
                <div class="label">Validators</div>
                <div class="value">${vs ? active + ' / ' + vs.vals.length : na}</div>
                <div class="sub">${jailed ? jailed + ' jailed ⚠' : 'Active in consensus'}</div>
            </div>
            <div class="card">
                <div class="label">Indexed Txs</div>
                <div class="value">${st ? fmtInt(st.txs) : na}</div>
                <div class="sub">${st ? fmtInt(st.addresses) + ' wallets · ' + st.tokens + ' tokens' : ''}</div>
            </div>
        `;
        document.getElementById('overviewCharts').innerHTML = stats
            ? barChart(stats.items, 'txs', '#f97316', 'Daily transactions') +
              barChart(stats.items, 'active_addresses', '#ef4444', 'Daily active addresses', false)
            : '';

        let rows = '';
        for (const b of blocks) {
            const miner = (b.miner || '').toLowerCase();
            rows += `<tr>
                <td><strong>#${fmtInt(parseInt(b.number, 16))}</strong></td>
                <td class="hash">${escHtml(short(b.hash))}</td>
                <td>${addrLink(miner, SYSTEM_WALLETS[miner])}</td>
                <td>${(b.transactions || []).length}</td>
                <td>${fmtInt(parseInt(b.gasUsed, 16))}</td>
                <td>${timeAgo(parseInt(b.timestamp, 16))}</td>
            </tr>`;
        }
        document.getElementById('overviewBlocks').innerHTML = rows;
    } catch(e) {
        document.getElementById('statusDot').className = 'status-dot offline';
        document.getElementById('statusText').textContent = 'Offline';
        console.error('loadOverview error:', e);
    }
}

// ── TRANSACTIONS ──
function txRow(tx) {
    const val = nvm(tx.value);
    const isWhale = val >= WHALE_THRESHOLD;
    const status = tx.status === 0 ? '<span class="badge danger">Failed</span>'
        : tx.status === 1 ? '<span class="badge success">OK</span>' : '<span class="muted">—</span>';
    const to = tx.to_addr ? addrLink(tx.to_addr) : (tx.contract ? '<span class="badge info">Deploy</span>' : '-');
    return `<tr class="${isWhale ? 'whale-row' : ''}">
        <td>${txLink(tx.hash, tx.kind)}</td>
        <td>#${fmtInt(tx.height)}</td>
        <td>${timeAgo(tx.ts)}</td>
        <td><span class="badge ${tx.kind === 'cosmos' ? 'info' : 'warning'}">${escHtml(tx.action || tx.kind)}</span></td>
        <td>${addrLink(tx.from_addr)}</td>
        <td>${to}</td>
        <td>${fmtNVM(val)} ${isWhale ? '<span class="badge danger">WHALE</span>' : ''}</td>
        <td>${status}</td>
    </tr>`;
}

async function loadTransactions(page) {
    const tbody = document.getElementById('txTable');
    tbody.innerHTML = '<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Loading…</td></tr>';
    try {
        const [r, st] = await Promise.all([idx('/txs?page=' + page), idx('/status').catch(() => null)]);
        document.getElementById('txTotal').textContent = st ? fmtInt(st.txs) : '—';
        tbody.innerHTML = r.items.map(txRow).join('') ||
            '<tr><td colspan="8" class="muted" style="text-align:center;padding:30px">No transactions</td></tr>';
        pager('txPager', page, r.has_next, 'loadTransactions');
    } catch(e) { tbody.innerHTML = errRow(8, e); }
}

async function searchTx() {
    const q = document.getElementById('txSearch').value.trim();
    if (!q) return;
    const el = document.getElementById('txSearchResult');
    const card = rows => `<div class="card" style="margin-bottom:20px"><table style="width:100%">${rows}</table></div>`;
    const row = (k, v) => `<tr><td style="color:#888;width:120px">${k}</td><td>${v}</td></tr>`;
    try {
        if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
            const tx = await rpcCall('eth_getTransactionByHash', [q]);
            el.innerHTML = tx ? card(
                row('Hash', txLink(tx.hash, 'evm')) + row('Block', '#' + parseInt(tx.blockNumber, 16)) +
                row('From', addrLink(tx.from)) + row('To', tx.to ? addrLink(tx.to) : 'Contract Deploy') +
                row('Value', fmtNVM(nvm(tx.value)) + ' NVM') + row('Gas', fmtInt(parseInt(tx.gas, 16))))
                : '<div class="card err" style="margin-bottom:20px">Transaction not found</div>';
        } else if (/^\d{1,12}$/.test(q)) {
            const b = await rpcCall('eth_getBlockByNumber', ['0x' + Number(q).toString(16), false]);
            el.innerHTML = b ? card(
                row('Block', '#' + parseInt(b.number, 16)) + row('Hash', `<span class="hash">${escHtml(b.hash)}</span>`) +
                row('Proposer', addrLink(b.miner)) + row('Transactions', (b.transactions || []).length) +
                row('Gas Used', fmtInt(parseInt(b.gasUsed, 16))) + row('Time', escHtml(new Date(parseInt(b.timestamp, 16) * 1000).toLocaleString())))
                : '<div class="card err" style="margin-bottom:20px">Block not found</div>';
        } else {
            el.innerHTML = '<div class="card err" style="margin-bottom:20px">Enter a 0x… tx hash (66 chars) or a block number</div>';
        }
    } catch(e) { el.innerHTML = `<div class="card err">Error: ${escHtml(e.message)}</div>`; }
}

// ── WHALE ALERT ──
async function loadWhales(page) {
    const box = document.getElementById('whaleAlerts');
    box.innerHTML = '<div class="muted" style="text-align:center;padding:24px">Loading…</div>';
    try {
        const r = await idx(`/txs?min_value=${WHALE_THRESHOLD}&page=${page}`);
        r.items = r.items.filter(w => nvm(w.value) >= WHALE_THRESHOLD);   // never trust the filter blindly
        const total = r.items.reduce((s, w) => s + nvm(w.value), 0);
        const seen = (page - 1) * 25 + r.items.length;
        document.getElementById('whaleCount').textContent = fmtInt(seen) + (r.has_next ? '+' : '');
        document.getElementById('whaleTotal').textContent = fmtNVM(total);
        box.innerHTML = r.items.map(w => `<div class="log-entry">
            <div>
                <div class="amount">${fmtNVM(nvm(w.value))} NVM</div>
                <div class="detail"><span>From</span> ${addrLink(w.from_addr)}
                    <span style="margin:0 6px">→</span> <span>To</span> ${w.to_addr ? addrLink(w.to_addr) : 'Contract'}</div>
                <div class="detail"><span>Block #${fmtInt(w.height)}</span> &middot; ${txLink(w.hash, w.kind)}
                    &middot; <span>${escHtml(w.action || w.kind)}</span></div>
            </div>
            <div class="time">${timeAgo(w.ts)}<div class="muted">${escHtml(new Date(w.ts * 1000).toLocaleString())}</div></div>
        </div>`).join('') || `<div class="muted" style="text-align:center;padding:40px">
            No transaction of ${WHALE_THRESHOLD.toLocaleString()} NVM or more has ever been indexed.</div>`;
        pager('whalePager', page, r.has_next, 'loadWhales');
    } catch(e) { box.innerHTML = `<div class="err">Error: ${escHtml(e.message)}</div>`; }
}

// ── WALLETS ──
async function loadWallets(page) {
    const tbody = document.getElementById('walletsTable');
    tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Loading…</td></tr>';

    Promise.all([idx('/status'), idx('/stats/daily?days=1')]).then(([st, sd]) => {
        document.getElementById('walletUniqueCount').textContent = fmtInt(st.addresses);
        document.getElementById('walletActiveCount').textContent = fmtInt(sd.items[0]?.active_addresses ?? 0);
    }).catch(() => { document.getElementById('walletUniqueCount').textContent = 'n/a'; });

    Promise.all([
        lcd('/cosmos/distribution/v1beta1/community_pool'),
        lcd('/cosmos/distribution/v1beta1/params')
    ]).then(([cp, dp]) => {
        const coin = (cp.pool || []).find(c => c.denom === 'anvm');
        document.getElementById('walletCommunityPool').textContent = fmtNVM(coin ? Number(coin.amount) / 1e18 : 0);
        document.getElementById('walletCommunityTax').textContent = (parseFloat(dp.params.community_tax) * 100).toFixed(1) + '%';
    }).catch(() => { document.getElementById('walletCommunityPool').textContent = 'n/a'; });

    try {
        const [r, labels] = await Promise.all([idx('/addresses?page=' + page), walletLabels()]);
        // Balances only for the 25 rows shown, in small batches to stay under the RPC rate limit.
        const bals = [];
        for (let i = 0; i < r.items.length; i += 8) {
            bals.push(...await Promise.all(r.items.slice(i, i + 8).map(w => rpcCallSafe('eth_getBalance', [w.address, 'latest']))));
        }
        let sum = 0;
        tbody.innerHTML = r.items.map((w, i) => {
            const bal = nvm(bals[i]); sum += bal;
            const label = labels.get(w.address);
            return `<tr>
                <td>${addrLink(w.address, w.address)}</td>
                <td>${label ? `<span class="badge ${label.startsWith('Validator') ? 'danger' : 'info'}">${escHtml(label)}</span>` : '<span class="muted">—</span>'}</td>
                <td>${bals[i] === null ? '<span class="muted">n/a</span>' : fmtNVM(bal)}</td>
                <td>${fmtInt(w.txs)}</td>
                <td>#${fmtInt(w.first_height)}</td>
                <td>#${fmtInt(w.last_height)}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">No wallets indexed</td></tr>';
        document.getElementById('walletTotalNVM').textContent = fmtNVM(sum);
        pager('walletPager', page, r.has_next, 'loadWallets');
    } catch(e) { tbody.innerHTML = errRow(6, e); }
}

async function lookupWallet() {
    const addr = document.getElementById('walletSearch').value.trim();
    const el = document.getElementById('walletResult');
    if (!ADDR_RE.test(addr)) {
        el.innerHTML = '<div class="card err" style="margin-bottom:20px">Enter a valid 0x address (40 hex chars)</div>';
        return;
    }
    const a = addr.toLowerCase();
    try {
        const [balHex, nonce, code, txs, labels] = await Promise.all([
            rpcCall('eth_getBalance', [a, 'latest']),
            rpcCall('eth_getTransactionCount', [a, 'latest']),
            rpcCall('eth_getCode', [a, 'latest']),
            idx(`/address/${a}/txs`).catch(() => ({ items: [] })),
            walletLabels(),
        ]);
        const label = labels.get(a);
        const recent = txs.items.slice(0, 5).map(tx => `<tr><td>${txLink(tx.hash, tx.kind)}</td><td>#${fmtInt(tx.height)}</td>
            <td>${escHtml(tx.action || tx.kind)}</td><td>${fmtNVM(nvm(tx.value))} NVM</td><td>${timeAgo(tx.ts)}</td></tr>`).join('');
        el.innerHTML = `<div class="card" style="margin-bottom:20px">
            <div class="label">Wallet ${escHtml(short(a, 16))} ${label ? '(' + escHtml(label) + ')' : ''}</div>
            <table style="width:100%;margin-top:10px">
                <tr><td style="color:#888;width:120px">Address</td><td>${addrLink(a, a)}</td></tr>
                <tr><td style="color:#888">Balance</td><td><strong>${fmtNVM(nvm(balHex))} NVM</strong></td></tr>
                <tr><td style="color:#888">Nonce</td><td>${parseInt(nonce, 16)} EVM txs sent</td></tr>
                <tr><td style="color:#888">Code</td><td>${code && code !== '0x' ? '<span class="badge info">Contract</span>' : 'EOA (External)'}</td></tr>
            </table>
            ${recent ? `<div class="label" style="margin-top:16px">Recent activity (indexer)</div><table style="width:100%">${recent}</table>`
                     : '<div class="muted" style="margin-top:12px">No indexed transactions for this address.</div>'}
        </div>`;
    } catch(e) { el.innerHTML = `<div class="card err">Error: ${escHtml(e.message)}</div>`; }
}

// ── VALIDATORS ──
async function loadValidators() {
    try {
        const { vals, window, bonded } = await loadValidatorSet();
        const active = vals.filter(v => v.bonded);
        const maxShare = active.length ? Math.max(...active.map(v => v.tokens)) / bonded : 0;
        const tolerant = active.length >= 4 && maxShare < 1 / 3;

        document.getElementById('validatorCards').innerHTML = `
            <div class="card ${vals.some(v => v.jailed) ? 'alert' : 'ok'}">
                <div class="label">Active Validators</div>
                <div class="value">${active.length} / ${vals.length}</div>
                <div class="sub">${vals.filter(v => v.jailed).length} jailed · max 100</div>
            </div>
            <div class="card">
                <div class="label">Bonded Stake</div>
                <div class="value">${fmtNVM(bonded)}</div>
                <div class="sub">NVM securing consensus</div>
            </div>
            <div class="card ${tolerant ? 'ok' : 'alert'}">
                <div class="label">Fault Tolerance</div>
                <div class="value" style="font-size:20px">${tolerant ? 'Yes' : 'None'}</div>
                <div class="sub">Largest validator holds ${(maxShare * 100).toFixed(1)}% · needs &lt;33.3% and ≥4 validators</div>
            </div>
            <div class="card">
                <div class="label">Signing Window</div>
                <div class="value">${fmtInt(window)}</div>
                <div class="sub">blocks · jailed below 50% signed</div>
            </div>`;

        document.getElementById('validatorTable').innerHTML = vals.map(v => {
            const badge = v.jailed ? 'danger' : (v.bonded ? 'success' : 'warning');
            const missed = v.signing ? Number(v.signing.missed_blocks_counter) : null;
            const until = v.jailed && v.signing ? escHtml(new Date(v.signing.jailed_until).toLocaleString()) : '';
            return `<tr>
                <td><strong>${escHtml(v.moniker)}</strong><div class="muted">${addrLink(v.evm)}</div></td>
                <td class="addr">${escHtml(short(v.operator, 16))}</td>
                <td><span class="badge ${badge}">${v.jailed ? 'JAILED' : escHtml(v.status)}</span>${until ? `<div class="muted">until ${until}</div>` : ''}</td>
                <td>${v.bonded ? (v.tokens / bonded * 100).toFixed(2) + '%' : '—'}</td>
                <td>${fmtNVM(v.tokens)}</td>
                <td>${(v.commission * 100).toFixed(1)}%</td>
                <td>${v.bonded && missed !== null ? ((window - Math.min(missed, window)) / window * 100).toFixed(1) + '%' : '—'}</td>
                <td>${missed === null ? '—' : fmtInt(missed)}</td>
            </tr>`;
        }).join('');
    } catch(e) {
        console.error('Validator error:', e);
        document.getElementById('validatorCards').innerHTML =
            `<div class="card alert"><div class="label">Error loading validators</div><div class="sub">${escHtml(e.message)}</div></div>`;
    }
}

// ── NODE HEALTH ──
async function loadHealth() {
    try {
        const [gasPriceHex, blocks, st, tk] = await Promise.all([
            rpcCall('eth_gasPrice', []),
            getRecentBlocks(20),
            idx('/status').catch(() => null),
            loadTokenomics(),
        ]);
        const bt = avgBlockTime(blocks);
        const avgGas = blocks.reduce((s, b) => s + parseInt(b.gasUsed, 16), 0) / blocks.length;
        const ageS = Math.floor(Date.now() / 1000) - parseInt(blocks[0].timestamp, 16);
        const lag = st ? st.chain_height - st.indexed_height : null;
        const idxOk = lag !== null && lag <= 30;

        document.getElementById('healthCards').innerHTML = `
            <div class="card ${ageS < 30 ? 'ok' : 'alert'}">
                <div class="label">Node Status</div>
                <div class="value" style="font-size:20px">${ageS < 30 ? 'Healthy' : 'Stalled?'}</div>
                <div class="sub">Last block ${ageS}s ago</div>
            </div>
            <div class="card">
                <div class="label">Avg Block Time</div>
                <div class="value">${bt.toFixed(2)}s</div>
                <div class="sub">Last 20 blocks</div>
            </div>
            <div class="card">
                <div class="label">Avg Gas/Block</div>
                <div class="value">${fmtInt(Math.round(avgGas))}</div>
                <div class="sub">Limit: ${fmtInt(parseInt(blocks[0].gasLimit, 16))}</div>
            </div>
            <div class="card">
                <div class="label">Gas Price</div>
                <div class="value">${parseInt(gasPriceHex, 16) < 1e7 ? fmtInt(parseInt(gasPriceHex, 16)) : (parseInt(gasPriceHex, 16) / 1e9).toFixed(2)}</div>
                <div class="sub">${parseInt(gasPriceHex, 16) < 1e7 ? 'wei' : 'Gwei'} (EIP-1559 base fee)</div>
            </div>
            <div class="card ${idxOk ? 'ok' : 'alert'}">
                <div class="label">Indexer</div>
                <div class="value" style="font-size:20px">${st ? (idxOk ? 'In sync' : 'Lagging') : 'Down'}</div>
                <div class="sub">${st ? `#${fmtInt(st.indexed_height)} · ${fmtInt(lag)} blocks behind chain` : '/api/status not responding'}</div>
            </div>
        `;

        // Projection from the live params: emission left after `years` from period 0.
        const emitted0 = n => (tk.a * (1 - Math.pow(1 - tk.r, n)) / tk.r + tk.c * n) / 3;
        const row = (k, v) => `<tr><td style="color:#888">${k}</td><td>${v}</td></tr>`;
        document.getElementById('supplyTable').innerHTML =
            row('Current Supply', `<strong>${fmtNVM(tk.supply)} NVM</strong>`) +
            row('Max Supply', '210,000,000 NVM') +
            row('Minted', (tk.supply / MAX_SUPPLY * 100).toFixed(3) + '%') +
            row('Remaining', fmtNVM(MAX_SUPPLY - tk.supply) + ' NVM') +
            row('Inflation', tk.enabled ? '<span class="badge success">Enabled</span>' : '<span class="badge danger">Disabled</span>') +
            row('Daily Emission', `${fmtNVM(tk.daily)} NVM/day (year ${tk.period + 1})`) +
            row('Annual Emission', fmtNVM(tk.daily * 365) + ' NVM') +
            row('Emission Curve', `−${(tk.r * 100).toFixed(2)}% per year, continuous (no halving) · a=${fmtInt(tk.a)}, c=${fmtInt(tk.c)}`) +
            row('Emitted by year 10 / 50 / 100', [10, 50, 100].map(n => fmtNVM(emitted0(n) / 1e6) + 'M').join(' / ') + ' NVM (from Nov 2026)') +
            row('Bonded / Not bonded', `${fmtNVM(tk.bonded)} / ${fmtNVM(tk.notBonded)} NVM (${(tk.bonded / tk.supply * 100).toFixed(1)}% bonded)`) +
            row('Staking APR', tk.apr.toFixed(2) + '% (after ' + (tk.tax * 100).toFixed(0) + '% community tax)') +
            row('Community Pool', fmtNVM(tk.communityPool) + ' NVM') +
            row('Genesis Allocation', '10,000,000 NVM (4.76%)');
    } catch(e) {
        console.error('Health error:', e);
        document.getElementById('healthCards').innerHTML =
            `<div class="card alert"><div class="label">Error</div><div class="sub">${escHtml(e.message)}</div></div>`;
    }
}

// ── App Start ──
loadOverview();
setInterval(() => { if (document.getElementById('tab-overview').classList.contains('active')) loadOverview(); }, 15000);
