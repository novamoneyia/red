import { html, mount } from '../html.js';
import { rpc, getBlock } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, blockLink, addrLink, rowsDl, badge, copyBtn } from '../ui.js';
import { formatNVM, formatUnits, formatInt, formatGwei, formatDate, timeAgo, hexToNum, toBig, pct, decodeAbiString } from '../format.js';
import { render as notFound } from './notfound.js';
import { methodName } from '../cosmos.js';

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const topicAddr = (topic) => '0x' + topic.slice(26);

async function tokenInfo(addr) {
  const call = (data) => rpc('eth_call', [{ to: addr, data }, 'latest'], 3600000).catch(() => '0x');
  const [name, symbol, dec] = await Promise.all([call('0x06fdde03'), call('0x95d89b41'), call('0x313ce567')]);
  return { name: decodeAbiString(name), symbol: decodeAbiString(symbol) || '?', decimals: dec && dec !== '0x' ? hexToNum(dec) : 18 };
}

function tokenTransfers(el, rc) {
  const logs = (rc && rc.logs || []).filter((l) => l.topics[0] === TRANSFER && l.topics.length === 3);
  if (!logs.length) return;
  el.hidden = false;
  fill(el, async () => {
    const infos = new Map();
    await Promise.all([...new Set(logs.map((l) => l.address))].map(async (a) => infos.set(a, await tokenInfo(a))));
    return html`<h2>${t('token_transfers')}</h2>${table([t('token'), t('from'), t('to'), t('amount')], logs.map((l) => {
      const info = infos.get(l.address);
      return [
        html`${addrLink(l.address)} <span class="muted">${info.name} (${info.symbol})</span>`,
        addrLink(topicAddr(l.topics[1])),
        addrLink(topicAddr(l.topics[2])),
        html`<span class="amount">${formatUnits(toBig(l.data === '0x' ? 0 : l.data), info.decimals)} ${info.symbol}</span>`,
      ];
    }))}`;
  });
}

function eventLogs(el, rc) {
  const logs = (rc && rc.logs) || [];
  if (!logs.length) return;
  el.hidden = false;
  mount(el, html`<h2>${t('logs')} (${logs.length})</h2>${logs.map((l) => html`
    <div class="panel">
      ${rowsDl([
        [t('log_address'), addrLink(l.address, { full: true })],
        [t('topics'), html`<pre class="code">${l.topics.map((tp, i) => `${i}: ${tp}`).join('\n')}</pre>`],
        [t('data'), html`<pre class="code">${l.data}</pre>`],
      ])}
    </div>`)}`);
}

export async function render(main, { hash }) {
  mount(main, html`
    <h1>${t('tx_details')}</h1>
    <div class="panel" id="ov"></div>
    <div class="panel" id="tok" hidden></div>
    <div id="logs" hidden></div>`);
  fill(main.querySelector('#ov'), async () => {
    const [tx, rc] = await Promise.all([rpc('eth_getTransactionByHash', [hash]), rpc('eth_getTransactionReceipt', [hash])]);
    if (!tx) { notFound(main); return ''; }
    tokenTransfers(main.querySelector('#tok'), rc);
    eventLogs(main.querySelector('#logs'), rc);
    const block = tx.blockNumber ? await getBlock(hexToNum(tx.blockNumber)) : null;
    const ts = block ? hexToNum(block.timestamp) : null;
    const price = toBig(rc && rc.effectiveGasPrice ? rc.effectiveGasPrice : tx.gasPrice);
    const gasUsed = rc ? toBig(rc.gasUsed) : null;
    const status = !rc ? badge(t('pending'), 'warn') : rc.status === '0x1' ? badge('✓ ' + t('success'), 'ok') : badge('✗ ' + t('failed'), 'bad');
    const input = tx.input && tx.input !== '0x' ? tx.input : null;
    return rowsDl([
      [t('tx_hash'), html`<span class="mono break">${tx.hash}</span> ${copyBtn(tx.hash)}`],
      [t('status'), status],
      [t('method'), badge(input ? methodName(input) : tx.to ? t('act_transfer') : t('contract_creation'), 'neutral')],
      [t('block'), tx.blockNumber ? html`${blockLink(hexToNum(tx.blockNumber))} ${badge(t('finalized'), 'ok')}` : '—'],
      ts !== null ? [t('timestamp'), html`${timeAgo(ts, Date.now() / 1000, t)} <span class="muted">(${formatDate(ts)})</span>`] : null,
      [t('from'), html`${addrLink(tx.from, { full: true })} ${copyBtn(tx.from)}`],
      [t('to'), tx.to
        ? html`${addrLink(tx.to, { full: true })} ${copyBtn(tx.to)}`
        : html`<span class="tag">${t('contract_creation')}</span> ${rc && rc.contractAddress ? html`${t('created_contract')}: ${addrLink(rc.contractAddress, { full: true })}` : ''}`],
      [t('value'), html`<strong>${formatNVM(tx.value, 18)} NVM</strong>`],
      [t('fee'), gasUsed !== null ? formatNVM(gasUsed * price, 18) + ' NVM' : '—'],
      [t('gas_price'), formatGwei(price)],
      [t('gas_used'), gasUsed !== null ? html`${formatInt(gasUsed.toString())} / ${formatInt(hexToNum(tx.gas))} <span class="muted">(${pct(Number(gasUsed), hexToNum(tx.gas), 2)})</span>` : formatInt(hexToNum(tx.gas))],
      [t('nonce'), html`${formatInt(hexToNum(tx.nonce))} <span class="muted">· ${t('position')} ${tx.transactionIndex ? hexToNum(tx.transactionIndex) : '—'}</span>`],
      [t('input_data'), input ? html`<div class="muted">${t('method_id')}: <span class="mono">${input.slice(0, 10)}</span></div><pre class="code">${input}</pre>` : '—'],
    ]);
  });
}
