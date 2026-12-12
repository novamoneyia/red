// The only data-access layer. RPC + LCD are public; /verify is same-origin (nginx proxy).
export const RPC_URL = 'https://rpc.testnet.novamoney.io';
export const LCD_URL = 'https://api.testnet.novamoney.io';

const cache = new Map();   // key -> {exp, promise}

async function fetchJSON(url, init = {}, timeout = 8000) {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(url, { ...init, signal: ctl.signal });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = new Error(body.error || body.message || 'HTTP ' + res.status);
        e.status = res.status;
        throw e;
      }
      return body;
    } catch (e) {
      if (e.status || attempt >= 1) throw e;   // one retry, network errors only
    } finally {
      clearTimeout(timer);
    }
  }
}

function cached(key, ttl, fn) {
  if (!(ttl > 0)) return fn();
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.promise;
  const promise = fn().catch((e) => { cache.delete(key); throw e; });
  cache.set(key, { exp: Date.now() + ttl, promise });
  return promise;
}

export function rpc(method, params = [], ttl = 0) {
  return cached('rpc:' + method + JSON.stringify(params), ttl, async () => {
    const body = await fetchJSON(RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    if (body.error) throw new Error(body.error.message || 'RPC error');
    return body.result;
  });
}

export const lcd = (path, ttl = 0) => cached('lcd:' + path, ttl, () => fetchJSON(LCD_URL + path));

export async function verifyGet(query) {
  try { return await fetchJSON('/verify?' + query); }
  catch (e) { if (e.status === 404) return null; throw e; }
}

export const verifyPost = (body) => fetchJSON('/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}, 90000);

export const latestHeight = async () => Number(BigInt(await rpc('eth_blockNumber')));
// Finalized blocks never change (CometBFT instant finality): cache them for a minute.
export const getBlock = (n, full = false) => rpc('eth_getBlockByNumber', ['0x' + Number(n).toString(16), full], 60000);

// Phase-2 indexer API, same-origin (nginx /api/ -> novamoney-indexer on 127.0.0.1:3005).
export const idx = (path, ttl = 0) => cached('idx:' + path, ttl, () => fetchJSON('/api' + path));
