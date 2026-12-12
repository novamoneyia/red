import { html, mount } from '../html.js';
import { lcd, latestHeight, getBlock } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, txLink, addrLink, rowsDl, badge, copyBtn } from '../ui.js';
import { formatNVM, formatInt, formatGwei, formatDate, timeAgo, hexToNum, pct } from '../format.js';
import { render as notFound } from './notfound.js';

export async function render(main, { n }) {
  const top = await latestHeight().catch(() => null);
  if (n < 1 || (top !== null && n > top)) return notFound(main);
  mount(main, html`
    <h1>${t('block')} <span class="mono">#${formatInt(n)}</span></h1>
    <div class="panel" id="ov"></div>
    <div class="panel"><h2>${t('transactions')}</h2><div id="btx"></div></div>`);
  const load = getBlock(n, true).then((b) => { if (!b) throw new Error('block not found'); return b; });

  fill(main.querySelector('#ov'), async () => {
    const [b, cosmos] = await Promise.all([load, lcd('/cosmos/base/tendermint/v1beta1/blocks/' + n, 60000).catch(() => null)]);
    const ts = hexToNum(b.timestamp);
    const gasUsed = hexToNum(b.gasUsed);
    const gasLimit = hexToNum(b.gasLimit);
    return rowsDl([
      [t('height'), html`${formatInt(n)} <span class="nav-arrows">${n > 1 ? html`<a href="#/block/${n - 1}" title="${t('prev')}">‹</a>` : ''}${top === null || n < top ? html`<a href="#/block/${n + 1}" title="${t('next')}">›</a>` : ''}</span>`],
      [t('status'), badge(t('finalized'), 'ok')],
      [t('timestamp'), html`${timeAgo(ts, Date.now() / 1000, t)} <span class="muted">(${formatDate(ts)})</span>`],
      [t('proposer'), addrLink(b.miner, { full: true })],
      [t('transactions'), html`${b.transactions.length} ${t('evm_txs')}${cosmos ? html` <span class="muted">· ${cosmos.block.data.txs.length} ${t('cosmos_txs')}</span>` : ''}`],
      [t('gas_used'), html`${formatInt(gasUsed)} <span class="muted">(${pct(gasUsed, gasLimit, 2)})</span>`],
      [t('gas_limit'), formatInt(gasLimit)],
      [t('base_fee'), b.baseFeePerGas ? formatGwei(b.baseFeePerGas) : '—'],
      [t('hash'), html`<span class="mono break">${b.hash}</span> ${copyBtn(b.hash)}`],
      [t('parent_hash'), n > 1 ? html`<a class="mono break" href="#/block/${n - 1}">${b.parentHash}</a>` : html`<span class="mono break">${b.parentHash}</span>`],
    ]);
  });

  fill(main.querySelector('#btx'), async () => {
    const b = await load;
    return table([t('tx_hash'), t('from'), t('to'), t('value')], b.transactions.map((x) => [
      txLink(x.hash),
      addrLink(x.from),
      x.to ? addrLink(x.to) : html`<span class="tag">${t('contract_creation')}</span>`,
      html`<span class="amount">${formatNVM(x.value)} NVM</span>`,
    ]), t('no_txs_block'));
  });
}
