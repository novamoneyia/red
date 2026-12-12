// Minimal Solidity ABI codec for the Read/Write Contract tab (E3).
// Types: address, bool, uint<N>, int<N>, bytes<N>, bytes, string and T[] of the static ones.
// Tuples/structs and nested arrays are not supported (the UI shows those functions as such).
// keccak-256 comes from the vendored js-sha3 (assets/vendor/sha3.min.js, same file as the IDE's):
// a hand-written keccak once produced wrong selectors here.

const keccak = (s) => globalThis.keccak_256(s);
const enc = new TextEncoder();
const dec = new TextDecoder();

const word = (n) => n.toString(16).padStart(64, '0');
const padRight = (h) => h + '0'.repeat((64 - (h.length % 64)) % 64);
const hexBytes = (v, what) => {
  const h = String(v).trim().replace(/^0x/i, '');
  if (!/^([0-9a-f]{2})*$/i.test(h)) throw new Error(`${what}: expected hex bytes (0x…)`);
  return h.toLowerCase();
};
function toBigInt(v, what) {
  const s = String(v).trim();
  if (!/^-?(0x[0-9a-f]+|\d+)$/i.test(s)) throw new Error(`${what}: expected an integer`);
  return s.startsWith('-') ? -BigInt(s.slice(1)) : BigInt(s);
}

// One codec per static base type: encode(value) -> 64 hex chars, decode(64 hex chars) -> value.
const STATIC = {
  address: () => ({
    encode(v, what) {
      const s = String(v).trim();
      if (!/^0x[0-9a-f]{40}$/i.test(s)) throw new Error(`${what}: expected an address 0x + 40 hex`);
      return s.slice(2).toLowerCase().padStart(64, '0');
    },
    decode: (w) => '0x' + w.slice(24),
  }),
  bool: () => ({
    encode(v, what) {
      const s = String(v).trim().toLowerCase();
      if (!['true', 'false', '1', '0'].includes(s)) throw new Error(`${what}: expected true or false`);
      return word(s === 'true' || s === '1' ? 1n : 0n);
    },
    decode: (w) => BigInt('0x' + w) !== 0n,
  }),
  uint: (bits) => ({
    encode(v, what) {
      const n = toBigInt(v, what);
      if (n < 0n || n >= 1n << BigInt(bits)) throw new Error(`${what}: out of range for uint${bits}`);
      return word(n);
    },
    decode: (w) => BigInt('0x' + w),
  }),
  int: (bits) => ({
    encode(v, what) {
      const n = toBigInt(v, what);
      const lim = 1n << BigInt(bits - 1);
      if (n < -lim || n >= lim) throw new Error(`${what}: out of range for int${bits}`);
      return word(n < 0n ? (1n << 256n) + n : n);
    },
    decode: (w) => { const n = BigInt('0x' + w); return n >= 1n << 255n ? n - (1n << 256n) : n; },
  }),
  bytesN: (size) => ({
    encode(v, what) {
      const h = hexBytes(v, what);
      if (h.length !== size * 2) throw new Error(`${what}: expected exactly ${size} bytes`);
      return padRight(h);
    },
    decode: (w) => '0x' + w.slice(0, size * 2),
  }),
};

// -> { arr, dynamic, codec } for a supported type, else null. codec is null for string/bytes.
function parseType(type) {
  const arr = type.endsWith('[]');
  const base = arr ? type.slice(0, -2) : type;
  let codec = null, m;
  if (base === 'string' || base === 'bytes') {
    if (arr) return null;                         // arrays of string/bytes not supported
    return { arr, dynamic: true, base, codec };
  }
  if (base === 'address' || base === 'bool') codec = STATIC[base]();
  else if ((m = /^(u?)int(\d*)$/.exec(base))) {
    const bits = m[2] === '' ? 256 : Number(m[2]);
    if (bits >= 8 && bits <= 256 && bits % 8 === 0) codec = STATIC[m[1] ? 'uint' : 'int'](bits);
  } else if ((m = /^bytes(\d+)$/.exec(base)) && +m[1] >= 1 && +m[1] <= 32) codec = STATIC.bytesN(+m[1]);
  return codec ? { arr, dynamic: arr, base, codec } : null;
}

export const supported = (type) => parseType(type) !== null;

export function signature(fn) {
  return `${fn.name}(${fn.inputs.map((i) => i.type).join(',')})`;
}
export const selector = (fn) => keccak(signature(fn)).slice(0, 8);

// Array input as typed by a user: "[1, 2]" or ["0x…", "0x…"]. Elements are kept as strings
// (never JS numbers), so uint256 values above 2^53 are not silently rounded.
function parseList(v, what) {
  if (Array.isArray(v)) return v.map(String);
  const s = String(v).trim();
  if (!s.startsWith('[') || !s.endsWith(']')) throw new Error(`${what}: expected an array like [1, 2]`);
  const inner = s.slice(1, -1).trim();
  if (inner === '') return [];
  return inner.split(',').map((x) => x.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1'));
}

const encodeDynamicBytes = (hex) => word(BigInt(hex.length / 2)) + (hex ? padRight(hex) : '');

function encodeOne(t, v, what) {
  if (t.arr) {
    const list = parseList(v, what);
    return word(BigInt(list.length)) + list.map((x, i) => t.codec.encode(x, `${what}[${i}]`)).join('');
  }
  if (t.base === 'string') return encodeDynamicBytes([...enc.encode(String(v))].map((b) => b.toString(16).padStart(2, '0')).join(''));
  if (t.base === 'bytes') return encodeDynamicBytes(hexBytes(v, what));
  return t.codec.encode(v, what);
}

function typesOf(types) {
  return types.map((type) => {
    const t = parseType(type);
    if (!t) throw new Error(`type ${type} not supported`);
    return t;
  });
}

// Standard head/tail encoding of a parameter list. Returns hex without 0x.
export function encodeParams(types, values, names = []) {
  let head = '', tail = '';
  const ts = typesOf(types);
  const headLen = ts.length * 32;
  ts.forEach((t, i) => {
    const e = encodeOne(t, values[i], names[i] || `arg${i}`);
    if (t.dynamic) {
      head += word(BigInt(headLen + tail.length / 2));
      tail += e;
    } else head += e;
  });
  return head + tail;
}

export const encodeCall = (fn, values) =>
  '0x' + selector(fn) + encodeParams(fn.inputs.map((i) => i.type), values, fn.inputs.map((i) => i.name));

function readWord(hex, pos) {
  const w = hex.slice(pos * 2, pos * 2 + 64);
  if (w.length !== 64) throw new Error('return data too short');
  return w;
}

function decodeAt(t, hex, pos) {
  if (!t.dynamic) return t.codec.decode(readWord(hex, pos));
  const off = Number(BigInt('0x' + readWord(hex, pos)));
  const len = Number(BigInt('0x' + readWord(hex, off)));
  if (t.arr) return Array.from({ length: len }, (_, i) => t.codec.decode(readWord(hex, off + 32 + i * 32)));
  const data = hex.slice((off + 32) * 2, (off + 32 + len) * 2);
  if (data.length !== len * 2) throw new Error('return data too short');
  if (t.base === 'bytes') return '0x' + data;
  return dec.decode(Uint8Array.from(data.match(/../g) || [], (b) => parseInt(b, 16)));
}

// Decode return data (hex, with or without 0x) for a list of output types.
export function decodeParams(types, data) {
  const hex = String(data).replace(/^0x/i, '');
  return typesOf(types).map((t, i) => decodeAt(t, hex, i * 32));
}

// Parse a decimal NVM amount ("1.5") into wei (BigInt), no float rounding.
export function parseNVM(s) {
  const v = String(s).trim();
  if (v === '') return 0n;
  const m = /^(\d+)(?:\.(\d{0,18}))?$/.exec(v);
  if (!m) throw new Error('value: expected an NVM amount like 1.5');
  return BigInt(m[1]) * 10n ** 18n + BigInt((m[2] || '').padEnd(18, '0') || '0');
}
