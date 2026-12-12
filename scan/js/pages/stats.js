import { html, mount } from '../html.js';
import { idx } from '../api.js';
import { t } from '../i18n.js';
import { card, fill } from '../ui.js';
import { formatInt } from '../format.js';
import { chartInto } from '../charts.js';

export async function render(main) {
  mount(main, html`
    <h1>${t('stats_title')}</h1>
    <section class="cards" id="sc"></section>
    <section class="two-col">
      <div class="panel"><h2>${t('chart_txs')}</h2><div id="c1"></div></div>
      <div class="panel"><h2>${t('chart_active')}</h2><div id="c2"></div></div>
      <div class="panel"><h2>${t('chart_contracts')}</h2><div id="c3"></div></div>
      <div class="panel"><h2>${t('chart_supply')}</h2><div id="c4"></div></div>
    </section>`);
  fill(main.querySelector('#sc'), async () => {
    const s = await idx('/status');
    return html`${card(t('indexed_txs'), formatInt(s.txs))}${card(t('tokens_count'), formatInt(s.tokens))}${card(t('indexed_height'), '#' + formatInt(s.indexed_height))}`;
  });
  const daily = idx('/stats/daily?days=365');
  daily.catch(() => {});   // each chart shows its own retry box
  // Charts start at the first day with activity instead of a long run of empty days.
  const series = (key, map = (v) => v) => async () => {
    const { items } = await daily;
    const first = Math.max(0, items.findIndex((d) => d.txs > 0));
    const rows = items.slice(first).filter((d) => d[key] !== null && d[key] !== undefined);
    return { labels: rows.map((d) => d.day), data: rows.map((d) => map(d[key])) };
  };
  chartInto(main.querySelector('#c1'), series('txs'), 'bar', t('chart_txs'));
  chartInto(main.querySelector('#c2'), series('active_addresses'), 'bar', t('chart_active'));
  chartInto(main.querySelector('#c3'), series('new_contracts'), 'bar', t('chart_contracts'));
  chartInto(main.querySelector('#c4'), series('supply', (v) => Number(BigInt(v) / 10n ** 18n)), 'line', t('chart_supply'));
}
