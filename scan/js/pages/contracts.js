import { html, mount } from '../html.js';
import { verifyGet } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, badge, addrLink } from '../ui.js';
import { formatDate } from '../format.js';

export async function render(main) {
  mount(main, html`<h1>${t('nav_contracts')}</h1><p class="muted">${t('contracts_sub')}</p><div class="panel" id="cl"></div>`);
  fill(main.querySelector('#cl'), async () => {
    const res = await verifyGet('list=1');
    const contracts = (res && res.contracts) || [];
    return table([t('contract_name'), t('address'), t('compiler'), t('match'), t('verified_on')], contracts.map((c) => [
      html`<strong>${c.name}</strong>`,
      addrLink(c.address),
      c.compiler,
      badge('✓ ' + t(c.match === 'full' ? 'verified_full' : 'verified_partial'), 'ok'),
      c.verified ? formatDate(c.verified / 1000).slice(0, 10) : '—',
    ]), t('no_contracts'));
  });
}
