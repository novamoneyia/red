// Shared UI components. Everything returns Safe HTML from html.js (escaped by default).
import { html, mount } from './html.js';
import { shortHash, formatInt, formatNVM, timeAgo } from './format.js';
import { labelFor } from './labels.js';
import { t } from './i18n.js';
import { txAction } from './cosmos.js';

export const card = (label, value, sub = '') =>
  html`<div class="card"><div class="card-label">${label}</div><div class="card-value">${value}</div>${sub ? html`<div class="card-sub">${sub}</div>` : ''}</div>`;

export const badge = (text, kind = 'neutral') => html`<span class="badge badge-${kind}">${text}</span>`;

export const copyBtn = (text) =>
  html`<button class="copy" type="button" data-copy="${text}" title="${t('copy')}" aria-label="${t('copy')}">⧉</button>`;

export function addrLink(addr, { full = false } = {}) {
  if (!addr) return html`<span class="muted">—</span>`;
  const label = labelFor(addr);
  return html`<a class="mono" href="#/address/${addr}">${label ? html`<span class="tag">${label}</span> ` : ''}${full ? addr : shortHash(addr, 8, 6)}</a>`;
}

export const blockLink = (n) => html`<a href="#/block/${n}">${formatInt(n)}</a>`;
export const txLink = (h, full = false) => html`<a class="mono" href="#/tx/${h}">${full ? h : shortHash(h)}</a>`;

export function table(headers, rows, emptyText) {
  if (!rows.length) return html`<p class="empty">${emptyText || t('no_data')}</p>`;
  const head = headers.length ? html`<thead><tr>${headers.map((h) => html`<th>${h}</th>`)}</tr></thead>` : '';
  return html`<div class="table-wrap"><table>${head}<tbody>${rows.map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div>`;
}

export const rowsDl = (pairs) => html`<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;

export const skeleton = (lines = 3) => html`<div class="skeleton">${Array.from({ length: lines }, () => html`<div class="sk-line"></div>`)}</div>`;

const retries = new Map();
let retrySeq = 0;

// Skeleton now, content when load() resolves, retryable error box if it fails.
export async function fill(el, load) {
  if (!el) return;
  mount(el, skeleton());
  try {
    mount(el, await load());
  } catch (e) {
    const id = ++retrySeq;
    retries.set(id, () => fill(el, load));
    mount(el, html`<div class="error-box">${t('unavailable')} <button type="button" data-retry="${id}">${t('retry')}</button></div>`);
    console.warn('[scan]', e);
  }
}

export function runRetry(id) {
  const fn = retries.get(Number(id));
  retries.delete(Number(id));
  if (fn) fn();
}

export function pager(base, page, hasNext) {
  const sep = base.includes('?') ? '&' : '?';
  return html`<nav class="pager">
  ${page > 1 ? html`<a href="${base}${sep}p=${page - 1}">← ${t('newer')}</a>` : ''}
  <span class="muted">${t('page')} ${page}</span>
  ${hasNext ? html`<a href="${base}${sep}p=${page + 1}">${t('older')} →</a>` : ''}</nav>`;
}

// Indexed transactions (EVM + Cosmos) with their readable action.
export function txTable(items, emptyText) {
  const now = Date.now() / 1000;
  return table([t('tx_hash'), t('action'), t('block'), t('age'), t('from'), t('to'), t('value')], items.map((x) => [
    html`<a class="mono" href="${x.kind === 'cosmos' ? '#/cosmos-tx/' : '#/tx/'}${x.hash}">${shortHash(x.hash)}</a>${x.status === 0 ? html` ${badge('✗', 'bad')}` : ''}`,
    badge(txAction(x, t), x.kind === 'cosmos' ? 'info' : 'neutral'),
    blockLink(x.height),
    timeAgo(x.ts, now, t),
    addrLink(x.from_addr),
    x.to_addr ? addrLink(x.to_addr) : x.contract ? addrLink(x.contract) : html`<span class="muted">—</span>`,
    html`<span class="amount">${formatNVM(x.value || '0')} NVM</span>`,
  ]), emptyText);
}

export const tabs = (base, active, items) => html`<nav class="tabs" role="tablist">${items.map(([key, label]) =>
  html`<a role="tab" class="${key === active ? 'active' : ''}" aria-selected="${key === active ? 'true' : 'false'}" href="${base}?tab=${key}">${label}</a>`)}</nav>`;
