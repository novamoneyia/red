import { html, mount } from '../html.js';
import { idx } from '../api.js';
import { t } from '../i18n.js';
import { fill, rowsDl, badge, copyBtn, blockLink, addrLink } from '../ui.js';
import { formatNVM, formatDate, timeAgo } from '../format.js';
import { cosmosSummary } from '../cosmos.js';
import { render as notFound } from './notfound.js';

export async function render(main, { hash }) {
  mount(main, html`<h1>${t('cosmos_tx')}</h1><div class="panel" id="ov"></div><div class="panel" id="msgs"></div>`);
  const data = idx('/cosmos-tx/' + hash);
  data.catch(() => {});   // handled by both sections below

  fill(main.querySelector('#ov'), async () => {
    let r;
    try { r = await data; } catch (e) { if (e.status === 404) { notFound(main); return ''; } throw e; }
    const x = r.tx;
    return rowsDl([
      [t('tx_hash'), html`<span class="mono break">${x.hash}</span> ${copyBtn(x.hash)}`],
      [t('status'), x.status ? badge('✓ ' + t('success'), 'ok') : badge('✗ ' + t('failed'), 'bad')],
      [t('action'), badge(cosmosSummary(x.detail, t), 'info')],
      [t('block'), html`${blockLink(x.height)} ${badge(t('finalized'), 'ok')}`],
      [t('timestamp'), html`${timeAgo(x.ts, Date.now() / 1000, t)} <span class="muted">(${formatDate(x.ts)})</span>`],
      [t('signer'), addrLink(x.from_addr, { full: true })],
      x.to_addr ? [t('to'), addrLink(x.to_addr, { full: true })] : null,
      [t('fee'), formatNVM(x.fee || '0', 18) + ' NVM'],
    ]);
  });
  fill(main.querySelector('#msgs'), async () => {
    const r = await data;
    return html`<h2>${t('messages')} (${r.messages.length})</h2>${r.messages.map((m) => html`<pre class="code">${JSON.stringify(m, null, 2)}</pre>`)}`;
  });
}
