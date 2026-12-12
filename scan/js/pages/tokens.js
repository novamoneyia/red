import { html, mount } from '../html.js';
import { idx } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, addrLink, pager } from '../ui.js';
import { formatInt, formatUnits } from '../format.js';

export async function render(main, { page = 1 }) {
  mount(main, html`<h1>${t('nav_tokens')}</h1><p class="muted">${t('tokens_sub')}</p><div class="panel" id="tl"></div>`);
  fill(main.querySelector('#tl'), async () => {
    const r = await idx('/tokens?page=' + page);
    return html`${table(['#', t('token'), t('address'), t('holders'), t('transfers_word'), t('total_supply')], r.items.map((k, i) => [
      String((page - 1) * 25 + i + 1),
      html`<a href="#/token/${k.address}"><strong>${k.name || '?'}</strong> <span class="muted">(${k.symbol || '?'})</span></a>`,
      addrLink(k.address),
      formatInt(k.holders),
      formatInt(k.transfers),
      k.total_supply != null ? html`<span class="amount">${formatUnits(k.total_supply, k.decimals ?? 18, 2)} ${k.symbol || ''}</span>` : '—',
    ]), t('no_tokens'))}${pager('#/tokens', page, r.has_next)}`;
  });
}
