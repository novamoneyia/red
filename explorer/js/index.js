/* Moved out of index.html for a strict CSP (CN-005b). */
    const RPC = window.location.protocol + '//' + window.location.hostname.replace('explorer.', 'rpc.');

    // --- RPC helpers ---
    let rpcId = 1;
    async function rpc(method, params = []) {
        const res = await fetch(RPC, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', method, params, id: rpcId++ }),
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error.message);
        return json.result;
    }

    function hex(n) { return '0x' + n.toString(16); }
    function fromHex(s) { return parseInt(s, 16); }
    function short(h, n = 10) { return h ? h.slice(0, n) + '...' + h.slice(-6) : '-'; }
    function weiToEth(wei) {
        const n = BigInt(wei);
        const eth = Number(n) / 1e18;
        if (eth === 0) return '0';
        if (eth < 0.000001) return eth.toFixed(18).replace(/0+$/, '');
        if (eth < 0.001) return eth.toFixed(10).replace(/0+$/, '');
        if (eth < 1) return eth.toFixed(6);
        return eth.toFixed(4);
    }
    // Decode ERC-20 Transfer event logs
    const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
    function decodeTokenTransfers(logs) {
        const transfers = [];
        for (const log of logs) {
            if (log.topics && log.topics[0] === TRANSFER_TOPIC && log.topics.length >= 3) {
                const from = '0x' + (log.topics[1] || '').slice(26);
                const to = '0x' + (log.topics[2] || '').slice(26);
                const value = log.data && log.data !== '0x' ? BigInt(log.data) : 0n;
                transfers.push({ from, to, value, contract: log.address });
            }
        }
        return transfers;
    }
    function formatTokenAmount(value) {
        const eth = Number(value) / 1e18;
        if (eth === 0) return '0';
        if (eth >= 1000000) return eth.toLocaleString('en', {maximumFractionDigits: 2});
        if (eth >= 1) return eth.toLocaleString('en', {maximumFractionDigits: 4});
        if (eth < 0.000001) return eth.toFixed(18).replace(/0+$/, '');
        return eth.toFixed(6);
    }
    // HTML-escape any string before injecting via innerHTML. Used wherever a
    // value sourced from on-chain calls or RPC responses ends up inside a
    // template literal — token name/symbol, error messages, etc. (CWE-79)
    // Values placed inside inline onclick JS strings: only plain hex passes (CN-009).
    const jsAddr = (a) => (/^0x[0-9a-fA-F]{40}$/.test(a || '') ? a : '');
    const jsHash = (h) => (/^0x[0-9a-fA-F]{64}$/.test(h || '') ? h : '');
    function escHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    }
    // Cache for token info (symbol, name, decimals)
    const tokenCache = {};
    async function getTokenInfo(contractAddr) {
        if (tokenCache[contractAddr]) return tokenCache[contractAddr];
        try {
            // Call symbol() = 0x95d89b41
            const symResult = await rpc('eth_call', [{to: contractAddr, data: '0x95d89b41'}, 'latest']);
            // Call name() = 0x06fdde03
            const nameResult = await rpc('eth_call', [{to: contractAddr, data: '0x06fdde03'}, 'latest']);
            // Decode ABI string
            const decodeStr = (hex) => {
                if (!hex || hex === '0x' || hex.length < 130) return '';
                const len = parseInt(hex.slice(66, 130), 16);
                const str = hex.slice(130, 130 + len * 2);
                return str.match(/.{2}/g).map(b => String.fromCharCode(parseInt(b, 16))).join('').replace(/\0/g, '');
            };
            // Escape at the source: name/symbol come from arbitrary on-chain
            // contracts and could embed `<img src=x onerror=...>` payloads.
            // Every downstream consumer renders these via innerHTML.
            const info = {
                symbol: escHtml(decodeStr(symResult) || '???'),
                name:   escHtml(decodeStr(nameResult) || 'Unknown Token'),
            };
            tokenCache[contractAddr] = info;
            return info;
        } catch(e) {
            return { symbol: '???', name: 'Unknown' };
        }
    }
    function timeAgo(ts) {
        const diff = Math.floor(Date.now() / 1000) - fromHex(ts);
        if (diff < 60) return diff + 's ago';
        if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
        if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
        return Math.floor(diff / 86400) + 'd ago';
    }
    function fullDateTime(ts) {
        const d = new Date(fromHex(ts) * 1000);
        const offset = -d.getTimezoneOffset();
        const sign = offset >= 0 ? '+' : '-';
        const hh = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
        const mm = String(Math.abs(offset) % 60).padStart(2, '0');
        const gmt = 'GMT' + sign + hh + ':' + mm;
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') + ' ' +
            String(d.getHours()).padStart(2, '0') + ':' +
            String(d.getMinutes()).padStart(2, '0') + ':' +
            String(d.getSeconds()).padStart(2, '0') + ' ' + gmt;
    }
    function timeDisplay(ts) {
        return '<span title="' + fullDateTime(ts) + '">' + timeAgo(ts) + '</span> <span style="color:var(--text2);font-size:0.8em">(' + fullDateTime(ts) + ')</span>';
    }

    // --- Views ---
    function showView(id) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(id).classList.add('active');
    }

    // --- Stats ---
    async function updateStats() {
        try {
            const [blockNum, chainId, gasPrice, client] = await Promise.all([
                rpc('eth_blockNumber'),
                rpc('eth_chainId'),
                rpc('eth_gasPrice'),
                rpc('web3_clientVersion'),
            ]);
            document.getElementById('statBlockHeight').textContent = fromHex(blockNum).toLocaleString();
            document.getElementById('statChainId').textContent = fromHex(chainId);
            document.getElementById('statGasPrice').textContent = (fromHex(gasPrice) / 1e9).toFixed(0) + ' Gwei';
            document.getElementById('statClient').textContent = client;
        } catch (e) {
            document.getElementById('statBlockHeight').textContent = 'Offline';
        }
    }

    // --- Blocks list ---
    async function loadBlocks() {
        const latest = fromHex(await rpc('eth_blockNumber'));
        const tbody = document.getElementById('blocksTable');
        tbody.innerHTML = '';

        const count = Math.min(latest + 1, 20);
        for (let i = latest; i > latest - count && i >= 0; i--) {
            try {
                const block = await rpc('eth_getBlockByNumber', [hex(i), false]);
                if (!block) continue;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><a data-call="loadBlockDetail" data-args="[${fromHex(block.number)}]">#${fromHex(block.number)}</a></td>
                    <td class="mono"><a class="hash" data-call="loadBlockDetail" data-args="[${fromHex(block.number)}]">${short(block.hash)}</a></td>
                    <td class="mono addr">${short(block.miner, 8)}</td>
                    <td>${block.transactions.length}</td>
                    <td>${fromHex(block.gasUsed).toLocaleString()}</td>
                    <td>${timeDisplay(block.timestamp)}</td>
                `;
                tbody.appendChild(tr);
            } catch (e) {}
        }
    }

    // --- Block detail ---
    async function loadBlockDetail(num) {
        showView('viewBlockDetail');
        const block = await rpc('eth_getBlockByNumber', [hex(num), false]);
        if (!block) return;

        document.getElementById('blockDetail').innerHTML = `
            <div class="detail-row"><div class="detail-label">Block Number</div><div class="detail-value">${fromHex(block.number)}</div></div>
            <div class="detail-row"><div class="detail-label">Hash</div><div class="detail-value mono">${escHtml(block.hash)}</div></div>
            <div class="detail-row"><div class="detail-label">Parent Hash</div><div class="detail-value mono"><a class="hash" data-call="loadBlockDetail" data-args="[${fromHex(block.number)-1}]">${escHtml(block.parentHash)}</a></div></div>
            <div class="detail-row"><div class="detail-label">Validator</div><div class="detail-value mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(block.miner)}&quot;]">${escHtml(block.miner)}</a></div></div>
            <div class="detail-row"><div class="detail-label">Timestamp</div><div class="detail-value">${timeDisplay(block.timestamp)}</div></div>
            <div class="detail-row"><div class="detail-label">Transactions</div><div class="detail-value">${block.transactions.length}</div></div>
            <div class="detail-row"><div class="detail-label">Gas Used</div><div class="detail-value">${fromHex(block.gasUsed).toLocaleString()} / ${fromHex(block.gasLimit).toLocaleString()}</div></div>
            <div class="detail-row"><div class="detail-label">State Root</div><div class="detail-value mono" style="font-size:11px;">${escHtml(block.stateRoot)}</div></div>
        `;

        // Load transactions
        const txsCard = document.getElementById('blockTxsCard');
        const txsTbody = document.getElementById('blockTxsTable');
        txsTbody.innerHTML = '';

        if (block.transactions.length > 0) {
            txsCard.style.display = 'block';
            for (const txHash of block.transactions) {
                try {
                    const tx = await rpc('eth_getTransactionByHash', [txHash]);
                    const receipt = await rpc('eth_getTransactionReceipt', [txHash]);
                    if (!tx) continue;
                    const tr = document.createElement('tr');
                    const status = receipt && receipt.status === '0x1';
                    // Check for token transfers
                    const transfers = receipt ? decodeTokenTransfers(receipt.logs) : [];
                    let valueCol = `${weiToEth(tx.value)} NVM`;
                    if (transfers.length > 0) {
                        const t = transfers[0];
                        const tInfo = await getTokenInfo(t.contract);
                        valueCol += `<br><span style="color:var(--green);font-size:11px">${formatTokenAmount(t.value)} ${tInfo.symbol}</span>`;
                    }
                    // Calculate fee
                    const fee = receipt ? BigInt(receipt.gasUsed) * BigInt(tx.gasPrice) : 0n;
                    tr.innerHTML = `
                        <td class="mono"><a class="hash" data-call="loadTxDetail" data-args="[&quot;${jsHash(txHash)}&quot;]">${short(txHash)}</a></td>
                        <td class="mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(tx.from)}&quot;]">${short(tx.from, 8)}</a></td>
                        <td class="mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(tx.to || '')}&quot;]">${tx.to ? short(tx.to, 8) : '<span style="color:var(--green)">CREATE</span>'}</a></td>
                        <td>${valueCol}</td>
                        <td style="font-size:11px;color:var(--text2)">${weiToEth('0x' + fee.toString(16))} NVM</td>
                        <td><span class="badge ${status ? 'badge-success' : 'badge-fail'}">${status ? 'Success' : 'Failed'}</span></td>
                    `;
                    txsTbody.appendChild(tr);
                } catch (e) {}
            }
        } else {
            txsCard.style.display = 'none';
        }
    }

    // --- Tx detail ---
    async function loadTxDetail(hash) {
        showView('viewTxDetail');
        const [tx, receipt] = await Promise.all([
            rpc('eth_getTransactionByHash', [hash]),
            rpc('eth_getTransactionReceipt', [hash]),
        ]);
        if (!tx) return;

        // Get block timestamp for this transaction
        let txTimestamp = '';
        try {
            const txBlock = await rpc('eth_getBlockByNumber', [tx.blockNumber, false]);
            if (txBlock) txTimestamp = timeDisplay(txBlock.timestamp);
        } catch(e) {}

        const status = receipt && receipt.status === '0x1';
        // Calculate tx fee
        const gasUsed = receipt ? BigInt(receipt.gasUsed) : 0n;
        const gasPrice = BigInt(tx.gasPrice);
        const txFee = gasUsed * gasPrice;
        // Decode token transfers from logs
        const tokenTransfers = receipt ? decodeTokenTransfers(receipt.logs) : [];
        let tokenTransferHtml = '';
        if (tokenTransfers.length > 0) {
            tokenTransferHtml = '<div class="detail-row"><div class="detail-label">Token Transfers</div><div class="detail-value" id="tokenTransfersArea">Loading...</div></div>';
            // Async: fetch token symbols and update
            (async () => {
                let html = '';
                for (const t of tokenTransfers) {
                    const info = await getTokenInfo(t.contract);
                    html += `<div style="margin-bottom:8px;padding:10px;background:var(--bg3);border-radius:6px;">
                        <span style="color:var(--text3)">From</span> <a class="addr mono" data-call="loadAccount" data-args="[&quot;${jsAddr(t.from)}&quot;]" style="font-size:12px">${short(t.from, 8)}</a>
                        <span style="color:var(--text3)"> → </span> <a class="addr mono" data-call="loadAccount" data-args="[&quot;${jsAddr(t.to)}&quot;]" style="font-size:12px">${short(t.to, 8)}</a>
                        <br><span style="color:var(--green);font-weight:700;font-size:15px">${formatTokenAmount(t.value)} ${info.symbol}</span>
                        <span style="color:var(--text3);font-size:11px"> (${info.name} — <a class="addr mono" data-call="loadAccount" data-args="[&quot;${jsAddr(t.contract)}&quot;]" style="font-size:11px">${short(t.contract, 8)}</a>)</span>
                    </div>`;
                }
                const el = document.getElementById('tokenTransfersArea');
                if (el) el.innerHTML = html;
            })();
        }
        document.getElementById('txDetail').innerHTML = `
            <div class="detail-row"><div class="detail-label">Tx Hash</div><div class="detail-value mono">${escHtml(tx.hash)}</div></div>
            <div class="detail-row"><div class="detail-label">Status</div><div class="detail-value"><span class="badge ${status ? 'badge-success' : 'badge-fail'}">${status ? 'Success' : 'Failed'}</span></div></div>
            <div class="detail-row"><div class="detail-label">Block</div><div class="detail-value"><a data-call="loadBlockDetail" data-args="[${fromHex(tx.blockNumber)}]">#${fromHex(tx.blockNumber)}</a></div></div>
            <div class="detail-row"><div class="detail-label">Timestamp</div><div class="detail-value">${txTimestamp}</div></div>
            <div class="detail-row"><div class="detail-label">From</div><div class="detail-value mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(tx.from)}&quot;]">${escHtml(tx.from)}</a></div></div>
            <div class="detail-row"><div class="detail-label">To</div><div class="detail-value mono">${tx.to ? `<a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(tx.to)}&quot;]">${escHtml(tx.to)}</a>` : '<span style="color:var(--green)">Contract Creation</span>'}</div></div>
            ${receipt && receipt.contractAddress ? `<div class="detail-row"><div class="detail-label">Contract</div><div class="detail-value mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(receipt.contractAddress)}&quot;]">${escHtml(receipt.contractAddress)}</a></div></div>` : ''}
            <div class="detail-row"><div class="detail-label">Value</div><div class="detail-value">${weiToEth(tx.value)} NVM</div></div>
            ${tokenTransferHtml}
            <div class="detail-row"><div class="detail-label">Tx Fee</div><div class="detail-value">${weiToEth('0x' + txFee.toString(16))} NVM</div></div>
            <div class="detail-row"><div class="detail-label">Gas Used</div><div class="detail-value">${receipt ? fromHex(receipt.gasUsed).toLocaleString() : '-'}</div></div>
            <div class="detail-row"><div class="detail-label">Gas Price</div><div class="detail-value">${(fromHex(tx.gasPrice) / 1e9).toFixed(2)} Gwei</div></div>
            <div class="detail-row"><div class="detail-label">Nonce</div><div class="detail-value">${fromHex(tx.nonce)}</div></div>
            <div class="detail-row"><div class="detail-label">Input Data</div><div class="detail-value mono" style="font-size:11px;max-height:100px;overflow:auto;">${escHtml(tx.input || '0x')}</div></div>
        `;

        // Logs
        const logsCard = document.getElementById('txLogsCard');
        const logsTbody = document.getElementById('txLogsTable');
        logsTbody.innerHTML = '';

        if (receipt && receipt.logs && receipt.logs.length > 0) {
            logsCard.style.display = 'block';
            receipt.logs.forEach((log, i) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${i}</td>
                    <td class="mono addr">${escHtml(short(log.address, 8))}</td>
                    <td class="mono" style="font-size:11px;">${log.topics.map(t => escHtml(short(t, 12))).join('<br>')}</td>
                    <td class="mono" style="font-size:11px;max-width:200px;overflow:hidden;">${escHtml(short(log.data, 20))}</td>
                `;
                logsTbody.appendChild(tr);
            });
        } else {
            logsCard.style.display = 'none';
        }
    }

    // --- Contract source verification (server recompiles + compares bytecode) ---
    // Only what the server stored is shown — no local drafts that could look confirmed.
    const VERIFY_URL = window.location.protocol + '//' + window.location.hostname + '/verify';
    async function getVerifiedSource(addr) {
        try {
            const res = await fetch(VERIFY_URL + '?address=' + encodeURIComponent(addr.toLowerCase()));
            return res.ok ? await res.json() : null;
        } catch(e) { return null; }
    }
    async function saveVerifiedSource(addr, fields) {
        const res = await fetch(VERIFY_URL, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({address: addr.toLowerCase(), ...fields})
        });
        let body = {};
        try { body = await res.json(); } catch(e) {}
        if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status));
        return body;
    }

    // --- Account ---
    async function loadAccount(addr) {
        // Only real addresses reach the page: the value is also used inside onclick JS strings,
        // where HTML-escaping does not protect (CN-009).
        if (!/^0x[0-9a-fA-F]{40}$/.test(addr || '')) return;
        showView('viewAccount');
        const [balance, nonce, code] = await Promise.all([
            rpc('eth_getBalance', [addr, 'latest']),
            rpc('eth_getTransactionCount', [addr, 'latest']),
            rpc('eth_getCode', [addr, 'latest']),
        ]);

        const isContract = code && code !== '0x' && code.length > 2;
        let contractHtml = '';

        if (isContract) {
            // Read common ERC-20 functions
            let tokenInfo = '';
            try {
                const info = await getTokenInfo(addr);
                if (info.symbol && info.symbol !== '???') {
                    const supply = await rpc('eth_call', [{to: addr, data: '0x18160ddd'}, 'latest']);
                    const ownerData = await rpc('eth_call', [{to: addr, data: '0x8da5cb5b'}, 'latest']).catch(() => null);
                    const owner = ownerData && ownerData.length >= 66 ? '0x' + ownerData.slice(26) : '-';
                    tokenInfo = `
                        <div class="detail-row"><div class="detail-label">Token Name</div><div class="detail-value" style="color:var(--accent2);font-weight:600">${info.name}</div></div>
                        <div class="detail-row"><div class="detail-label">Symbol</div><div class="detail-value" style="font-weight:600">${info.symbol}</div></div>
                        <div class="detail-row"><div class="detail-label">Total Supply</div><div class="detail-value">${formatTokenAmount(BigInt(supply))} ${info.symbol}</div></div>
                        <div class="detail-row"><div class="detail-label">Owner</div><div class="detail-value mono"><a class="addr" data-call="loadAccount" data-args="[&quot;${jsAddr(owner)}&quot;]">${owner}</a></div></div>
                    `;
                }
            } catch(e) {}

            // Source: green only when the server matched it against the deployed bytecode.
            const verified = await getVerifiedSource(addr);
            let sourceHtml = '';
            if (verified) {
                const lineCount = verified.source.split('\n').length;
                const ok = verified.bytecode_verified === true;
                const badge = ok
                    ? `<span style="color:var(--green);font-weight:600" title="Recompiled on the server and compared with the deployed runtime bytecode.">&#10003; Verified &mdash; bytecode ${verified.match === 'full' ? 'exact match' : 'match (metadata differs)'}</span>`
                    : `<span style="color:var(--yellow);font-weight:600" title="Submitted before real verification existed. Not compared against the on-chain bytecode.">&#9888; Source submitted &mdash; NOT verified against bytecode</span>`;
                const settings = ok ? ` | optimizer ${verified.optimizer ? 'on (' + escHtml(String(verified.runs)) + ' runs)' : 'off'} | evm ${escHtml(verified.evmVersion || 'default')}` : '';
                sourceHtml = `
                    <div class="detail-row">
                        <div class="detail-label">Source Code</div>
                        <div class="detail-value">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
                                ${badge}
                                <span style="color:var(--text3);font-size:12px">${escHtml(verified.compiler || 'Solidity')} | ${escHtml(verified.name || '')}${settings} | ${lineCount} lines</span>
                            </div>
                            <button data-display-toggle="#sourceBox" style="background:var(--bg3);border:1px solid var(--border);color:var(--text2);padding:6px 14px;border-radius:6px;cursor:pointer;font-size:12px;margin-bottom:8px">Show/Hide Source Code (.sol)</button>
                            <div id="sourceBox" style="display:none"><pre style="background:#0d1117;border:1px solid var(--border);border-radius:8px;padding:16px;font-family:'Fira Code',monospace;font-size:12px;color:#c9d1d9;overflow:auto;max-height:600px;white-space:pre;line-height:1.6">${escHtml(verified.source)}</pre></div>
                            ${ok ? '' : verifyFormHtml(addr)}
                        </div>
                    </div>
                `;
            } else {
                sourceHtml = `
                    <div style="margin-top:16px">
                        <div style="color:var(--yellow);margin-bottom:8px;font-size:13px">&#9888; Contract source not verified</div>
                        ${verifyFormHtml(addr)}
                    </div>
                `;
            }

            contractHtml = `
                ${tokenInfo}
                <div class="detail-row"><div class="detail-label">Bytecode Size</div><div class="detail-value">${Math.floor((code.length - 2) / 2).toLocaleString()} bytes</div></div>
                <div class="detail-row">
                    <div class="detail-label">Bytecode</div>
                    <div class="detail-value">
                        <button data-display-toggle="#bytecodeBox" style="background:var(--bg3);border:1px solid var(--border);color:var(--text2);padding:4px 12px;border-radius:4px;cursor:pointer;font-size:12px">Show/Hide Bytecode</button>
                        <div id="bytecodeBox" style="display:none;margin-top:8px"><pre class="mono" style="font-size:11px;max-height:150px;overflow:auto;background:#0d1117;padding:12px;border-radius:6px;border:1px solid var(--border);word-break:break-all;white-space:pre-wrap">${escHtml(code)}</pre></div>
                    </div>
                </div>
                ${sourceHtml}
            `;
        }

        document.getElementById('accountDetail').innerHTML = `
            <div class="detail-row"><div class="detail-label">Address</div><div class="detail-value mono">${escHtml(addr)}</div></div>
            <div class="detail-row"><div class="detail-label">Type</div><div class="detail-value">${isContract ? '<span class="badge badge-success">Contract</span>' : 'EOA (Externally Owned)'}</div></div>
            <div class="detail-row"><div class="detail-label">Balance</div><div class="detail-value" style="font-size:18px;font-weight:700;color:var(--green);">${weiToEth(balance)} NVM</div></div>
            <div class="detail-row"><div class="detail-label">Nonce</div><div class="detail-value">${fromHex(nonce)}</div></div>
            ${contractHtml}
        `;
    }

    const FIELD = 'width:100%;padding:8px;margin-bottom:8px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:13px';
    function verifyFormHtml(addr) {
        return `
            <button data-call="showVerifyForm" style="background:var(--accent);color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-size:13px">Verify Contract</button>
            <div id="verifyForm" style="display:none;margin-top:12px">
                <div style="color:var(--text3);font-size:12px;margin-bottom:8px">The source is recompiled on the server and compared with the deployed bytecode. Use exactly the settings you deployed with.</div>
                <input id="verifyName" placeholder="Contract name to verify (e.g. MyToken)" style="${FIELD}">
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <select id="verifyCompiler" style="${FIELD};flex:1;min-width:140px"><option value="">Loading compilers...</option></select>
                    <select id="verifyEvm" style="${FIELD};flex:1;min-width:140px">
                        <option value="">EVM: compiler default</option><option value="paris">paris</option><option value="shanghai">shanghai</option><option value="london">london</option><option value="cancun">cancun</option>
                    </select>
                    <label style="display:flex;align-items:center;gap:6px;color:var(--text2);font-size:13px;margin-bottom:8px"><input type="checkbox" id="verifyOpt" checked> Optimizer</label>
                    <input id="verifyRuns" type="number" min="1" value="200" title="Optimizer runs" style="${FIELD};width:90px">
                </div>
                <textarea id="verifySource" placeholder="Paste the single-file Solidity source..." style="width:100%;height:300px;padding:12px;background:#0d1117;border:1px solid var(--border);border-radius:6px;color:#c9d1d9;font-family:monospace;font-size:12px;resize:vertical"></textarea>
                <button id="verifySubmit" data-call="submitVerify" data-args="[&quot;${jsAddr(addr)}&quot;]" style="margin-top:8px;background:var(--green);color:#fff;border:none;padding:8px 20px;border-radius:6px;cursor:pointer;font-size:13px">Verify</button>
                <div id="verifyResult" style="margin-top:8px;font-size:13px"></div>
            </div>`;
    }

    async function showVerifyForm() {
        document.getElementById('verifyForm').style.display = 'block';
        const sel = document.getElementById('verifyCompiler');
        try {
            const { compilers } = await (await fetch(VERIFY_URL + '?compilers=1')).json();
            sel.innerHTML = '';
            compilers.slice().reverse().forEach(v => sel.add(new Option('solc v' + v, v)));
        } catch(e) { sel.innerHTML = '<option value="">Compilers unavailable</option>'; }
    }

    function submitVerify(addr) {
        const name = document.getElementById('verifyName').value.trim();
        const source = document.getElementById('verifySource').value;
        const out = document.getElementById('verifyResult');
        if (!name || !source) { out.style.color = 'var(--yellow)'; out.textContent = 'Contract name and source are required.'; return; }
        const btn = document.getElementById('verifySubmit');
        btn.disabled = true; out.style.color = 'var(--text2)'; out.textContent = 'Compiling and comparing bytecode...';
        saveVerifiedSource(addr, {
            source, name,
            compiler: document.getElementById('verifyCompiler').value,
            optimizer: document.getElementById('verifyOpt').checked,
            runs: parseInt(document.getElementById('verifyRuns').value, 10) || 200,
            evmVersion: document.getElementById('verifyEvm').value,
        })
            .then(() => loadAccount(addr))
            .catch(e => { out.style.color = '#ef4444'; out.textContent = e.message; btn.disabled = false; });
    }

    // --- Search ---
    function handleSearch() {
        const q = document.getElementById('searchInput').value.trim();
        if (!q) return;

        if (/^\d+$/.test(q)) {
            loadBlockDetail(parseInt(q));
        } else if (q.startsWith('0x') && q.length === 66) {
            // Could be tx hash or block hash — try tx first
            loadTxDetail(q);
        } else if (q.startsWith('0x') && q.length === 42) {
            loadAccount(q);
        } else if (/^\d+$/.test(q.replace('0x', ''))) {
            loadBlockDetail(parseInt(q, q.startsWith('0x') ? 16 : 10));
        } else {
            alert('Enter a block number, tx hash (0x... 66 chars), or address (0x... 42 chars)');
        }
    }

    document.getElementById('searchInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') handleSearch();
    });

    // --- Detección automática de URL para Bloques, Tx y Direcciones ---
    async function checkUrlRouting() {
        const path = window.location.pathname || '';
        const hash = window.location.hash || '';
        const fullRoute = path + (hash ? '/' + hash.replace(/^#\/?/, '') : '');
        const params = new URLSearchParams(window.location.search);
        const query = params.get('q') || params.get('block') || params.get('tx') || params.get('address');

        if (query) {
            const input = document.getElementById('searchInput');
            if (input) input.value = query;
            handleSearch();
        } else if (fullRoute.includes('/block/')) {
            const raw = fullRoute.split('/block/')[1].replace(/^\/+|\/+$/g, '').split('/')[0].split('?')[0].trim();
            if (raw) {
                const input = document.getElementById('searchInput');
                if (input) input.value = raw;
                const num = parseInt(raw, raw.startsWith('0x') ? 16 : 10);
                if (!isNaN(num)) loadBlockDetail(num);
            }
        } else if (fullRoute.includes('/tx/')) {
            const txHash = fullRoute.split('/tx/')[1].replace(/^\/+|\/+$/g, '').split('/')[0].split('?')[0].trim();
            if (txHash) {
                const input = document.getElementById('searchInput');
                if (input) input.value = txHash;
                loadTxDetail(txHash);
            }
        } else if (fullRoute.includes('/address/')) {
            const addr = fullRoute.split('/address/')[1].replace(/^\/+|\/+$/g, '').split('/')[0].split('?')[0].trim();
            if (addr) {
                const input = document.getElementById('searchInput');
                if (input) input.value = addr;
                loadAccount(addr);
            }
        }
    }

    // --- Init ---
    async function init() {
        await updateStats();
        await loadBlocks();
        // Auto-refresh every 5 seconds
        setInterval(async () => {
            await updateStats();
            const blocksView = document.getElementById('viewBlocks');
            if (blocksView.classList.contains('active')) {
                await loadBlocks();
            }
        }, 5000);
        await checkUrlRouting();
    }

    window.addEventListener('popstate', checkUrlRouting);
    init();
    
