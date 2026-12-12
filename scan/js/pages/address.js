import { html, mount } from '../html.js';
import { rpc, idx, verifyGet, verifyPost } from '../api.js';
import { t } from '../i18n.js';
import { fill, rowsDl, badge, copyBtn, table, txTable, tabs, pager, addrLink, txLink } from '../ui.js';
import { formatNVM, formatUnits, formatInt, hexToNum, timeAgo, shortHash } from '../format.js';
import { toEvmos, toHexAddress } from '../bech32.js';
import { labelFor } from '../labels.js';
import { render as notFound } from './notfound.js';
import { renderReadWrite } from './contract-rw.js';

export async function render(main, { address, tab = 'txs', page = 1 }) {
  let hex;
  let bech;
  try {
    if (address.startsWith('evmos1')) { hex = toHexAddress(address); bech = address; }
    else { hex = address.toLowerCase(); bech = toEvmos(hex); }
  } catch {
    return notFound(main);
  }
  const label = labelFor(hex);
  const base = '#/address/' + hex;
  mount(main, html`
    <h1>${t('address')} ${label ? html`<span class="tag">${label}</span>` : ''}</h1>
    <p class="addr-line"><span class="mono break">${hex}</span> ${copyBtn(hex)}</p>
    <div class="panel" id="ov"></div>
    <div class="panel" id="src" hidden></div>
    <div class="panel">${tabs(base, tab, [['txs', t('tab_txs')], ['transfers', t('token_transfers')], ['tokens', t('tab_tokens')]])}<div id="tc"></div></div>`);

  fill(main.querySelector('#ov'), async () => {
    const [bal, nonce, code] = await Promise.all([
      rpc('eth_getBalance', [hex, 'latest']),
      rpc('eth_getTransactionCount', [hex, 'latest']),
      rpc('eth_getCode', [hex, 'latest']),
    ]);
    const isContract = Boolean(code && code !== '0x');
    if (isContract) contractSection(main.querySelector('#src'), hex);
    return rowsDl([
      [t('balance'), html`<strong>${formatNVM(bal)} NVM</strong>`],
      [t('cosmos_address'), html`<span class="mono break">${bech}</span> ${copyBtn(bech)}`],
      [t('type'), isContract ? badge(t('contract'), 'info') : t('eoa')],
      [t('txs_sent'), formatInt(hexToNum(nonce))],
      isContract ? [t('bytecode_size'), formatInt((code.length - 2) / 2) + ' bytes'] : null,
    ]);
  });
  fill(main.querySelector('#tc'), () => tabContent(hex, tab, page, base));
}

async function tabContent(hex, tab, page, base) {
  if (tab === 'transfers') {
    const r = await idx(`/address/${hex}/transfers?page=${page}`);
    const now = Date.now() / 1000;
    return html`${table([t('tx_hash'), t('token'), t('from'), t('to'), t('amount'), t('age')], r.items.map((x) => [
      txLink(x.hash),
      html`<a href="#/token/${x.token}">${x.symbol || shortHash(x.token, 8, 6)}</a>`,
      addrLink(x.from_addr),
      addrLink(x.to_addr),
      html`<span class="amount">${formatUnits(x.amount, x.decimals ?? 18)} ${x.symbol || ''}</span>`,
      timeAgo(x.ts, now, t),
    ]), t('no_transfers'))}${pager(base + '?tab=transfers', page, r.has_next)}`;
  }
  if (tab === 'tokens') {
    const r = await idx(`/address/${hex}/tokens?page=${page}`);
    return html`${table([t('token'), t('amount')], r.items.map((x) => [
      html`<a href="#/token/${x.token}"><strong>${x.name || '?'}</strong> <span class="muted">(${x.symbol || '?'})</span></a>`,
      html`<span class="amount">${formatUnits(x.amount, x.decimals ?? 18)} ${x.symbol || ''}</span>`,
    ]), t('no_holdings'))}${pager(base + '?tab=tokens', page, r.has_next)}`;
  }
  const r = await idx(`/address/${hex}/txs?page=${page}`);
  return html`${txTable(r.items, t('no_history'))}${pager(base + '?tab=txs', page, r.has_next)}`;
}

function contractSection(el, hex) {
  el.hidden = false;
  fill(el, async () => {
    const entry = await verifyGet('address=' + hex);
    if (entry && entry.bytecode_verified === true) {
      setTimeout(() => renderReadWrite(el.querySelector('.rw'), hex), 0);   // after fill() mounts
      return html`<div class="rw"></div>
        <h2>${t('contract_source')}</h2>
        <p>${badge('✓ ' + t(entry.match === 'full' ? 'verified_full' : 'verified_partial'), 'ok')}
          <span class="muted">${entry.name} · ${entry.compiler} · ${t('optimizer')} ${entry.optimizer ? t('on') + ' (' + entry.runs + ')' : t('off')} · EVM ${entry.evmVersion}</span></p>
        <pre class="code">${entry.source}</pre>`;
    }
    setTimeout(() => wireForm(el, hex), 0);   // after fill() mounts the form
    return html`<h2>${t('contract_source')}</h2>
      ${entry ? html`<p>${badge('⚠ ' + t('unverified_legacy'), 'warn')}</p><pre class="code">${entry.source}</pre>` : html`<p>${badge(t('not_verified'), 'neutral')}</p>`}
      <form class="verify-form" id="vf">
        <p class="muted">${t('verify_help')}</p>
        <label>${t('contract_name')}<input name="cname" required pattern="[A-Za-z_$][A-Za-z0-9_$]*" autocomplete="off"></label>
        <div class="row">
          <label>${t('compiler')}<select name="compiler" required></select></label>
          <label>EVM<select name="evm"><option value="">${t('evm_default')}</option><option>paris</option><option>shanghai</option><option>london</option><option>cancun</option></select></label>
          <label class="check"><input type="checkbox" name="opt" checked> ${t('optimizer')}</label>
          <label>${t('runs')}<input name="runs" type="number" min="1" value="200"></label>
        </div>
        <label>${t('source_code')}<textarea name="src" rows="14" required spellcheck="false"></textarea></label>
        <div><button type="submit">${t('verify')}</button> <span class="verify-msg" role="status"></span></div>
      </form>`;
  });
}

async function wireForm(el, hex) {
  const form = el.querySelector('#vf');
  if (!form) return;
  const sel = form.elements.namedItem('compiler');
  try {
    const { compilers } = await verifyGet('compilers=1');
    mount(sel, html`${compilers.slice().reverse().map((v) => html`<option value="${v}">solc ${v}</option>`)}`);
  } catch {
    mount(sel, html`<option value="">—</option>`);
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = form.elements;
    const msg = form.querySelector('.verify-msg');
    const btn = form.querySelector('button');
    btn.disabled = true;
    msg.className = 'verify-msg';
    msg.textContent = t('verifying');
    try {
      await verifyPost({
        address: hex,
        name: f.namedItem('cname').value.trim(),
        compiler: f.namedItem('compiler').value,
        evmVersion: f.namedItem('evm').value,
        optimizer: f.namedItem('opt').checked,
        runs: Number(f.namedItem('runs').value) || 200,
        source: f.namedItem('src').value,
      });
      contractSection(el, hex);
    } catch (err) {
      msg.className = 'verify-msg bad';
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
}
