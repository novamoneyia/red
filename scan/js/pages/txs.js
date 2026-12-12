// All transactions (EVM + Cosmos) from the indexer, newest first.
import { html, mount } from '../html.js';
import { idx } from '../api.js';
import { t } from '../i18n.js';
import { fill, txTable, pager } from '../ui.js';

export async function render(main, { page = 1 }) {
  mount(main, html`<h1>${t('nav_txs')}</h1><div class="panel" id="list"></div>`);
  fill(main.querySelector('#list'), async () => {
    const r = await idx('/txs?page=' + page);
    return html`${txTable(r.items, t('no_data'))}${pager('#/txs', page, r.has_next)}`;
  });
}
