// Home: stat cards, 30-day activity chart, latest blocks (live RPC) and latest transactions (indexer).
import { html, mount } from '../html.js';
import { rpc, latestHeight, getBlock, idx } from '../api.js';
import { t } from '../i18n.js';
import { card, fill, table, blockLink, addrLink, badge } from '../ui.js';
import { formatNVM, formatNum, formatInt, pct, formatGwei, timeAgo, hexToNum, shortHash } from '../format.js';
import { loadValidators } from '../labels.js';
import { loadTokenomics, MAX_SUPPLY } from '../chain.js';
import { txAction } from '../cosmos.js';
import { chartInto } from '../charts.js';

const SHOW = 10;   // rows per "latest" list

const nowSec = () => Date.now() / 1000;
const range = (from, count) => Array.from({ length: count }, (_, i) => from - i).filter((n) => n >= 1);

async function stats() {
  const [h, tok, vals, gas] = await Promise.all([latestHeight(), loadTokenomics(), loadValidators(), rpc('eth_gasPrice', [], 10000)]);
  const back = Math.min(100, h - 1);
  const [bH, bOld] = await Promise.all([getBlock(h), getBlock(h - back)]);
  const avg = back > 0 ? (hexToNum(bH.timestamp) - hexToNum(bOld.timestamp)) / back : 0;
  const active = vals.filter((v) => v.status === 'BOND_STATUS_BONDED' && !v.jailed).length;
  const supplyNVM = Number(tok.supply / 10n ** 18n);
  const width = Math.min(100, (supplyNVM / MAX_SUPPLY) * 100).toFixed(2);
  return html`
    ${card(t('c_price'), t('c_price_val'), t('c_price_sub'))}
    ${card(t('c_block'), '#' + formatInt(h), t('c_block_sub', { s: formatNum(avg, 2) }))}
    ${card(t('c_supply'), formatNVM(tok.supply, 0) + ' NVM', html`<div class="bar"><span style="width:${width}%"></span></div>${t('c_supply_sub', { p: pct(supplyNVM, MAX_SUPPLY, 2) })}`)}
    ${card(t('c_emission'), formatNum(tok.daily, 0) + ' NVM', t('c_apr', { p: formatNum(tok.apr, 1) }))}
    ${card(t('c_validators'), active + ' / ' + vals.length, t('c_bonded', { p: pct(Number(tok.bonded / 10n ** 15n), Number(tok.supply / 10n ** 15n), 1) }))}
    ${card(t('c_gas'), formatGwei(gas), t('c_finality'))}`;
}

const blockRows = (blocks) => blocks.map((b) => [
  html`${blockLink(hexToNum(b.number))}<div class="sub">${timeAgo(hexToNum(b.timestamp), nowSec(), t)}</div>`,
  html`<span class="muted">${t('proposer')}</span> ${addrLink(b.miner)}`,
  html`${b.transactions.length} ${t('txns')}`,
]);

const txRows = (items) => items.map((x) => [
  html`<a class="mono" href="${x.kind === 'cosmos' ? '#/cosmos-tx/' : '#/tx/'}${x.hash}">${shortHash(x.hash)}</a><div class="sub">${timeAgo(x.ts, nowSec(), t)}</div>`,
  html`${badge(txAction(x, t), x.kind === 'cosmos' ? 'info' : 'neutral')}<div class="sub"><span class="muted">${t('from')}</span> ${addrLink(x.from_addr)}</div>`,
  html`<span class="amount">${formatNVM(x.value || '0')} NVM</span>`,
]);

export async function render(main) {
  mount(main, html`
    <section class="hero"><h1>${t('home_title')}</h1><p class="muted">${t('home_sub')}</p></section>
    <section class="cards" id="stats"></section>
    <div class="panel"><div class="panel-head"><h2>${t('daily_txs_30')}</h2><a href="#/stats">${t('nav_stats')} →</a></div><div id="c30"></div></div>
    <section class="two-col">
      <div class="panel"><div class="panel-head"><h2>${t('latest_blocks')}</h2><a href="#/blocks">${t('view_all')} →</a></div><div id="lb"></div></div>
      <div class="panel"><div class="panel-head"><h2>${t('latest_txs')}</h2><a href="#/txs">${t('view_all')} →</a></div><div id="lt"></div></div>
    </section>`);
  fill(main.querySelector('#stats'), stats);
  chartInto(main.querySelector('#c30'), async () => {
    const { items } = await idx('/stats/daily?days=30');
    return { labels: items.map((d) => d.day.slice(5)), data: items.map((d) => d.txs) };
  }, 'bar', t('chart_txs'));

  const lb = main.querySelector('#lb');
  const lt = main.querySelector('#lt');
  let top = 0;
  let blocks = [];
  const txsView = async () => table([], txRows((await idx('/txs?page=1')).items.slice(0, SHOW)), t('no_data'));

  fill(lb, async () => {
    const h = await latestHeight();
    blocks = await Promise.all(range(h, SHOW).map((n) => getBlock(n)));
    top = h;
    return table([], blockRows(blocks));
  });
  fill(lt, txsView);

  let busy = false;
  const timer = setInterval(async () => {
    if (document.hidden || busy || !top) return;
    busy = true;
    try {
      const h = await latestHeight();
      if (h > top) {
        const fresh = await Promise.all(range(h, Math.min(SHOW, h - top)).map((n) => getBlock(n)));
        top = h;
        blocks = [...fresh, ...blocks].slice(0, SHOW);
        mount(lb, table([], blockRows(blocks)));
        mount(lt, await txsView());
      }
    } catch { /* transient; the next tick retries */ } finally {
      busy = false;
    }
  }, 4000);
  return () => clearInterval(timer);
}
