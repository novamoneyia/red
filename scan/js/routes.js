// Pure routing: URL -> {page, params}; search text -> hash route. No DOM here.
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const TXH = /^0x[0-9a-fA-F]{64}$/;
const CHASH = /^[0-9a-fA-F]{64}$/;
const BECH = /^evmos1[02-9ac-hj-np-z]{38}$/;
const LISTS = ['blocks', 'txs', 'validators', 'contracts', 'network', 'tokens', 'stats'];

function routeFor(kind, value, extra) {
  if (kind === 'block' && /^\d+$/.test(value)) return { page: 'block', params: { n: Number(value) } };
  if (kind === 'tx' && TXH.test(value)) return { page: 'tx', params: { hash: value.toLowerCase() } };
  if (kind === 'address' && (ADDR.test(value) || BECH.test(value))) return { page: 'address', params: { address: value, ...extra } };
  if (kind === 'token' && ADDR.test(value)) return { page: 'token', params: { address: value.toLowerCase(), ...extra } };
  if (kind === 'cosmos-tx' && CHASH.test(value)) return { page: 'cosmostx', params: { hash: value.toUpperCase() } };
  return { page: 'notfound', params: {} };
}

export function parseRoute({ pathname = '/', hash = '', search = '' }) {
  // Legacy explorer links: /tx/0x…, /address/0x…, /block/123 and ?address=0x…
  const legacy = pathname.match(/^\/(tx|address|block)\/([^/?#]+)/);
  if (legacy && !hash) return routeFor(legacy[1], legacy[2], {});
  const q = new URLSearchParams(search).get('address');
  if (q && !hash) return routeFor('address', q, {});

  const [path, query] = hash.replace(/^#/, '').split('?');
  const qs = new URLSearchParams(query || '');
  const parts = path.split('/').filter(Boolean);
  const page = Math.max(1, Number(qs.get('p')) || 1);
  const extra = { page };
  if (qs.get('tab')) extra.tab = qs.get('tab');
  if (parts.length === 0) return { page: 'home', params: {} };
  if (parts.length === 1 && LISTS.includes(parts[0])) return { page: parts[0], params: { page } };
  if (parts.length === 2) return routeFor(parts[0], decodeURIComponent(parts[1]), extra);
  return { page: 'notfound', params: {} };
}

export function classifySearch(text) {
  const s = (text || '').trim();
  if (/^\d+$/.test(s)) return '#/block/' + s;
  if (TXH.test(s)) return '#/tx/' + s.toLowerCase();
  if (CHASH.test(s)) return '#/cosmos-tx/' + s.toUpperCase();
  if (ADDR.test(s) || BECH.test(s)) return '#/address/' + s;
  return null;
}
