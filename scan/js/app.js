// Bootstrap: theme, language, header/footer, search, hash router and network status pill.
import { html, mount } from './html.js';
import { parseRoute, classifySearch } from './routes.js';
import { t, setLang, getLang, LANGS } from './i18n.js';
import { rpc } from './api.js';
import { loadValidators } from './labels.js';
import { runRetry } from './ui.js';
import { formatInt, hexToNum } from './format.js';

const PAGES = {
  home: () => import('./pages/home.js'),
  block: () => import('./pages/block.js'),
  tx: () => import('./pages/tx.js'),
  address: () => import('./pages/address.js'),
  blocks: () => import('./pages/blocks.js'),
  txs: () => import('./pages/txs.js'),
  validators: () => import('./pages/validators.js'),
  contracts: () => import('./pages/contracts.js'),
  network: () => import('./pages/network.js'),
  tokens: () => import('./pages/tokens.js'),
  token: () => import('./pages/token.js'),
  stats: () => import('./pages/stats.js'),
  cosmostx: () => import('./pages/cosmostx.js'),
  notfound: () => import('./pages/notfound.js'),
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

let cleanup = null;
let navSeq = 0;

function renderChrome() {
  document.documentElement.lang = getLang();
  mount(document.getElementById('nav'), html`
    <a href="#/">${t('nav_home')}</a><a href="#/blocks">${t('nav_blocks')}</a><a href="#/txs">${t('nav_txs')}</a>
    <a href="#/tokens">${t('nav_tokens')}</a><a href="#/validators">${t('nav_validators')}</a><a href="#/contracts">${t('nav_contracts')}</a>
    <a href="#/stats">${t('nav_stats')}</a><a href="#/network">${t('nav_network')}</a>`);
  document.getElementById('q').placeholder = t('search_placeholder');
  document.getElementById('search-btn').textContent = t('search');
  document.getElementById('net-badge').textContent = t('testnet_badge');
  document.getElementById('footer-note').textContent = t('footer_note');
  mount(document.getElementById('footer-links'), html`
    <a href="https://testnet.novamoney.io/whitepaper.html">${t('f_whitepaper')}</a>
    <a href="https://testnet.novamoney.io/seguridad.html">${t('f_security')}</a>
    <a href="https://testnet.novamoney.io/api-docs.html">${t('f_api')}</a>
    <a href="https://ide.testnet.novamoney.io">${t('f_ide')}</a>
    <a href="https://explorer.testnet.novamoney.io">${t('f_classic')}</a>`);
  document.getElementById('lang').value = getLang();
}

async function route() {
  const seq = ++navSeq;
  if (cleanup) { cleanup(); cleanup = null; }
  const { page, params } = parseRoute(location);
  const mod = await PAGES[page]();
  if (seq !== navSeq) return;
  window.scrollTo(0, 0);
  const done = await mod.render(document.getElementById('app'), params);
  if (seq !== navSeq) { if (done) done(); return; }   // user navigated away meanwhile
  cleanup = done || null;
}

async function pollStatus() {
  const pill = document.getElementById('status');
  try {
    const b = await rpc('eth_getBlockByNumber', ['latest', false]);
    const age = Math.max(0, Math.floor(Date.now() / 1000) - hexToNum(b.timestamp));
    pill.className = 'status ' + (age <= 15 ? 'ok' : age <= 60 ? 'warn' : 'bad');
    pill.textContent = age <= 60 ? t('status_ok', { n: formatInt(hexToNum(b.number)), s: age }) : t('status_stalled', { s: age });
  } catch {
    pill.className = 'status bad';
    pill.textContent = t('status_down');
  }
}

function init() {
  const theme = store.get('scan-theme');
  if (theme) document.documentElement.dataset.theme = theme;
  setLang(store.get('scan-lang') || (navigator.language || 'en').slice(0, 2));

  const sel = document.getElementById('lang');
  mount(sel, html`${LANGS.map((l) => html`<option value="${l}">${l.toUpperCase()}</option>`)}`);
  sel.addEventListener('change', () => { setLang(sel.value); store.set('scan-lang', getLang()); renderChrome(); route(); pollStatus(); });

  document.getElementById('theme').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    store.set('scan-theme', document.documentElement.dataset.theme);
  });

  document.getElementById('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('q');
    const msg = document.getElementById('search-msg');
    const target = classifySearch(q.value);
    if (!target) { msg.textContent = t('search_invalid'); return; }
    msg.textContent = '';
    q.value = '';
    location.hash = target;
  });

  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) {
      if (navigator.clipboard) navigator.clipboard.writeText(c.dataset.copy);
      c.textContent = '✓';
      setTimeout(() => { c.textContent = '⧉'; }, 1200);
    }
    const r = e.target.closest('[data-retry]');
    if (r) runRetry(r.dataset.retry);
  });

  // Legacy links (/tx/0x…, ?address=…) reach this shell via nginx try_files: normalise to hash routes.
  if (location.pathname !== '/' || new URLSearchParams(location.search).has('address')) {
    const { page, params } = parseRoute(location);
    const hash = page === 'block' ? '#/block/' + params.n
      : page === 'tx' ? '#/tx/' + params.hash
        : page === 'address' ? '#/address/' + params.address : '#/';
    history.replaceState(null, '', '/' + hash);
  }

  renderChrome();
  window.addEventListener('hashchange', route);
  // Validator monikers label addresses; don't block the first paint on them for long.
  Promise.race([loadValidators(), new Promise((r) => setTimeout(r, 2000))]).catch(() => {}).finally(route);
  pollStatus();
  setInterval(() => { if (!document.hidden) pollStatus(); }, 5000);
}

init();
