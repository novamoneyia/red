// Pure formatting helpers. No DOM, no network: unit-tested in scan/test_scan.mjs.
export const toBig = (v) => (typeof v === 'bigint' ? v : BigInt(v ?? 0));   // '0x…', decimal string or integer
export const hexToNum = (h) => Number(toBig(h));

export const groupInt = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function formatUnits(value, decimals = 18, maxFrac = 4) {
  // Cosmos Dec strings carry ".000…"; only the integer part is base units.
  const raw = typeof value === 'string' && value.includes('.') ? value.split('.')[0] : value;
  const v = toBig(raw);
  const neg = v < 0n;
  const a = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const whole = groupInt((a / base).toString());
  const frac = decimals ? (a % base).toString().padStart(decimals, '0').slice(0, maxFrac).replace(/0+$/, '') : '';
  if (!frac && a > 0n && a < base && maxFrac > 0) return (neg ? '-' : '') + '<0.' + '0'.repeat(maxFrac - 1) + '1';
  return (neg ? '-' : '') + whole + (frac ? '.' + frac : '');
}

export const formatNVM = (wei, maxFrac = 4) => formatUnits(wei, 18, maxFrac);
export const formatInt = (n) => groupInt(String(n));

export function formatNum(x, digits = 2) {
  const [i, d] = Number(x).toFixed(digits).split('.');
  return groupInt(i) + (d ? '.' + d : '');
}

export const pct = (num, den, digits = 2) => (den ? formatNum((num / den) * 100, digits) + '%' : '—');

export function formatGwei(wei) {
  const w = toBig(wei);
  if (w < 10_000_000n) return w.toString() + ' wei';      // below 0.01 Gwei: show wei
  return formatNum(Number(w) / 1e9, 2) + ' Gwei';
}

export const shortHash = (h, head = 10, tail = 8) =>
  (h && h.length > head + tail + 3 ? h.slice(0, head) + '…' + h.slice(-tail) : h || '');

export const formatDate = (sec) => new Date(sec * 1000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');

// `t(key, vars)` is injected so this stays pure.
export function timeAgo(sec, nowSec, t) {
  const d = Math.max(0, Math.floor(nowSec - sec));
  if (d < 60) return t('ago_s', { n: d });
  if (d < 3600) return t('ago_m', { n: Math.floor(d / 60) });
  if (d < 86400) return t('ago_h', { n: Math.floor(d / 3600) });
  return t('ago_d', { n: Math.floor(d / 86400) });
}

// ABI-encoded string return value (name()/symbol()); falls back to bytes32 strings.
export function decodeAbiString(hex) {
  const h = (hex || '').replace(/^0x/, '');
  if (h.length < 64) return '';
  const bytes = (s) => Uint8Array.from((s.match(/../g) || []).map((x) => parseInt(x, 16)));
  if (h.length >= 128) {
    const off = parseInt(h.slice(0, 64), 16) * 2;
    const len = parseInt(h.slice(off, off + 64), 16);
    if (off === 64 && len <= 1024) return new TextDecoder().decode(bytes(h.slice(off + 64, off + 64 + len * 2)));
  }
  return new TextDecoder().decode(bytes(h.slice(0, 64)).filter((b) => b !== 0));
}
