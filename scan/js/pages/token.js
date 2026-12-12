import { html, mount } from '../html.js';
import { idx } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, rowsDl, addrLink, txLink, blockLink, tabs, pager, copyBtn } from '../ui.js';
import { formatInt, formatUnits, formatNum, timeAgo } from '../format.js';
import { render as notFound } from './notfound.js';

export async function render(main, { address, tab = 'holders', page = 1 }) {
  const base = '#/token/' + address;
  mount(main, html`
    <h1>${t('token')} <span class="mono">${address}</span> ${copyBtn(address)}</h1>
    <div class="panel" id="ov"></div>
    <div class="panel">${tabs(base, tab, [['holders', t('holders')], ['transfers', t('token_transfers')]])}<div id="tc"></div></div>`);
  const meta = idx('/token/' + address);
  meta.catch(() => {});   // handled by both sections below

  fill(main.querySelector('#ov'), async () => {
    let k;
    try { k = await meta; } catch (e) { if (e.status === 404) { notFound(main); return ''; } throw e; }
    return rowsDl([
      [t('token'), html`<strong>${k.name || '?'}</strong> <span class="muted">(${k.symbol || '?'})</span>`],
      [t('total_supply'), k.total_supply != null ? html`${formatUnits(k.total_supply, k.decimals ?? 18, 4)} ${k.symbol || ''}` : '—'],
      [t('decimals'), String(k.decimals ?? '—')],
      [t('holders'), formatInt(k.holders)],
      [t('transfers_word'), formatInt(k.transfers)],
      [t('contract'), addrLink(address, { full: true })],
    ]);
  });

  fill(main.querySelector('#tc'), async () => {
    const k = await meta;
    const dec = k.decimals ?? 18;
    if (tab === 'transfers') {
      const r = await idx(`/token/${address}/transfers?page=${page}`);
      const now = Date.now() / 1000;
      return html`${table([t('tx_hash'), t('block'), t('age'), t('from'), t('to'), t('amount')], r.items.map((x) => [
        txLink(x.hash), blockLink(x.height), timeAgo(x.ts, now, t), addrLink(x.from_addr), addrLink(x.to_addr),
        html`<span class="amount">${formatUnits(x.amount, dec)} ${k.symbol || ''}</span>`,
      ]), t('no_transfers'))}${pager(base + '?tab=transfers', page, r.has_next)}`;
    }
    const r = await idx(`/token/${address}/holders?page=${page}`);
    return html`${table(['#', t('holder'), t('amount'), t('share')], r.items.map((x, i) => [
      String((page - 1) * 25 + i + 1), addrLink(x.holder),
      html`<span class="amount">${formatUnits(x.amount, dec)} ${k.symbol || ''}</span>`,
      x.share != null ? formatNum(x.share * 100, 2) + '%' : '—',
    ]), t('no_data'))}${pager(base + '?tab=holders', page, r.has_next)}`;
  });
}
