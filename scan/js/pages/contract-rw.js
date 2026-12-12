// Read / Write Contract for bytecode-verified contracts (E3). The ABI comes from the verifier
// (GET /verify?address=…&abi=1, recompiled from the verified source). Reads use eth_call on the
// public RPC; writes go through the user's wallet (window.ethereum) with the nonce read from our
// RPC ('pending', so two quick writes don't reuse one), like the IDE: MetaMask's cached nonce for
// custom chains is unreliable. All ABI-derived
// text (names, values) is rendered through html`` (escaped): contract sources are untrusted.
import { html, mount } from '../html.js';
import { rpc, verifyGet, RPC_URL } from '../api.js';
import { t } from '../i18n.js';
import { badge, addrLink } from '../ui.js';
import * as abi from '../abi.js';

const CHAIN_ID = '0x' + (7575757).toString(16);
const isRead = (f) => f.stateMutability === 'view' || f.stateMutability === 'pure';
const usable = (f) => [...f.inputs, ...(f.outputs || [])].every((p) => abi.supported(p.type));

function fnForm(f, id) {
  const ok = usable(f);
  return html`<form class="verify-form rw-fn" data-fn="${id}">
    <div><strong class="mono">${f.name}</strong> <span class="muted mono">(${f.inputs.map((i) => i.type).join(', ')})${f.outputs && f.outputs.length ? ' → ' + f.outputs.map((o) => o.type).join(', ') : ''}</span>
      ${f.stateMutability === 'payable' ? badge('payable', 'warn') : ''}</div>
    ${ok ? html`
      ${f.inputs.map((p, j) => html`<label>${p.name || 'arg' + j} <span class="muted mono">${p.type}</span>
        <input name="a${j}" autocomplete="off" spellcheck="false" placeholder="${p.type.endsWith('[]') ? t('rw_array_hint') : p.type}" required></label>`)}
      ${f.stateMutability === 'payable' ? html`<label>${t('rw_value')}<input name="value" inputmode="decimal" placeholder="0"></label>` : ''}
      <div><button type="submit">${isRead(f) ? t('rw_query') : t('rw_send')}</button></div>`
      : html`<p class="muted">${t('rw_unsupported')}</p>`}
    <div class="rw-out" role="status"></div>
  </form>`;
}

function show(v, type) {
  if (Array.isArray(v)) return html`[${v.map((x, i) => html`${i ? ', ' : ''}${show(x, type.slice(0, -2))}`)}]`;
  if (type === 'address') return addrLink(v, { full: true });
  return html`<span class="mono">${typeof v === 'bigint' ? v.toString() : String(v)}</span>`;
}

let account = null;

async function connect(el) {
  const eth = window.ethereum;
  if (!eth) throw new Error(t('rw_no_wallet'));
  [account] = await eth.request({ method: 'eth_requestAccounts' });
  if ((await eth.request({ method: 'eth_chainId' })) !== CHAIN_ID) {
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID }] });
    } catch (e) {
      if (e.code !== 4902) throw e;
      await eth.request({ method: 'wallet_addEthereumChain', params: [{
        chainId: CHAIN_ID, chainName: 'NovaMoney Testnet', nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
        rpcUrls: [RPC_URL], blockExplorerUrls: [location.origin] }] });
    }
  }
  mount(el.querySelector('.rw-account'), html`${t('rw_connected')} ${addrLink(account, { full: true })}`);
  return account;
}

async function run(f, form, address) {
  const out = form.querySelector('.rw-out');
  const values = f.inputs.map((_, j) => form.elements.namedItem('a' + j).value);
  try {
    const data = abi.encodeCall(f, values);
    if (isRead(f)) {
      mount(out, html`<span class="muted">…</span>`);
      const res = await rpc('eth_call', [{ to: address, data }, 'latest']);
      const types = (f.outputs || []).map((o) => o.type);
      const vals = abi.decodeParams(types, res);
      mount(out, vals.length ? html`${vals.map((v, i) => html`<div>${f.outputs[i].name || types[i]}: ${show(v, types[i])}</div>`)}` : html`<span class="muted">${t('rw_ok')}</span>`);
      return;
    }
    const from = account || await connect(form.closest('.rw'));
    const value = f.stateMutability === 'payable' ? abi.parseNVM(form.elements.namedItem('value').value) : 0n;
    const tx = { from, to: address, data, value: '0x' + value.toString(16) };
    const gas = await rpc('eth_estimateGas', [tx]);
    tx.gas = '0x' + ((BigInt(gas) * 12n) / 10n).toString(16);
    tx.nonce = await rpc('eth_getTransactionCount', [from, 'pending']);
    mount(out, html`<span class="muted">${t('rw_confirm')}</span>`);
    const hash = await window.ethereum.request({ method: 'eth_sendTransaction', params: [tx] });
    mount(out, html`${badge(t('rw_sent'), 'ok')} <a class="mono" href="#/tx/${hash}">${hash}</a>`);
  } catch (e) {
    mount(out, html`${badge(t('rw_error'), 'bad')} <span class="mono">${(e && (e.data && e.data.message || e.message)) || String(e)}</span>`);
  }
}

export async function renderReadWrite(el, address) {
  let fns;
  try {
    fns = (await verifyGet('address=' + address + '&abi=1')).abi.filter((x) => x.type === 'function');
  } catch {
    mount(el, html`<p class="muted">${t('rw_unavailable')}</p>`);
    return;
  }
  const read = fns.filter(isRead), write = fns.filter((f) => !isRead(f));
  const all = [...read, ...write];
  mount(el, html`
    <h2>${t('rw_read')}</h2>
    ${read.length ? read.map((f) => fnForm(f, all.indexOf(f))) : html`<p class="muted">${t('rw_none')}</p>`}
    <h2>${t('rw_write')}</h2>
    <p><button type="button" class="rw-connect">${t('rw_connect')}</button> <span class="rw-account muted"></span></p>
    ${write.length ? write.map((f) => fnForm(f, all.indexOf(f))) : html`<p class="muted">${t('rw_none')}</p>`}`);
  el.querySelector('.rw-connect').addEventListener('click', () => connect(el).catch((e) =>
    mount(el.querySelector('.rw-account'), html`${badge(t('rw_error'), 'bad')} ${e.message || String(e)}`)));
  el.querySelectorAll('form.rw-fn').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    run(all[Number(form.dataset.fn)], form, address);
  }));
}
