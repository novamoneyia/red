// Unit tests for NovaMoney Scan pure modules. Run: node scan/test_scan.mjs
import assert from 'node:assert/strict';
import { html, raw } from './js/html.js';
import { formatNVM, formatUnits, formatInt, formatNum, pct, formatGwei, shortHash, formatDate, timeAgo, decodeAbiString, hexToNum } from './js/format.js';
import { decode, toEvmos, toHexAddress } from './js/bech32.js';
import { parseRoute, classifySearch } from './js/routes.js';

// --- html: every interpolation is escaped, Safe values pass through ---
const evil = '<img src=x onerror=alert(1)>';
assert.equal(String(html`<td>${evil}</td>`), '<td>&lt;img src=x onerror=alert(1)&gt;</td>');
assert.equal(String(html`<a title="${'"x" onmouseover=1'}">`), '<a title="&quot;x&quot; onmouseover=1">');
assert.equal(String(html`${[html`<b>${'<'}</b>`, raw('<i>ok</i>')]}`), '<b>&lt;</b><i>ok</i>');
assert.equal(String(html`${null}${undefined}${false}${0}`), '0');

// --- format ---
assert.equal(formatNVM('0xde0b6b3a7640000'), '1');
assert.equal(formatNVM(10n ** 18n * 1234567n + 5n * 10n ** 17n), '1,234,567.5');
assert.equal(formatNVM('5292074999835593092855.918756009767932500'), '5,292.0749');
assert.equal(formatNVM(1n), '<0.0001');
assert.equal(formatNVM(0), '0');
assert.equal(formatNVM(10n ** 18n * 210000000n, 0), '210,000,000');
assert.equal(formatUnits(1500000n, 6, 2), '1.5');
assert.equal(formatInt(3995240), '3,995,240');
assert.equal(formatNum(193.158, 1), '193.2');
assert.equal(pct(1, 4), '25.00%');
assert.equal(pct(1, 0), '—');
assert.equal(formatGwei('0x7'), '7 wei');
assert.equal(formatGwei('0x3b9aca00'), '1.00 Gwei');
assert.equal(shortHash('0x' + 'a'.repeat(64)), '0xaaaaaaaa…aaaaaaaa');
assert.equal(formatDate(0), '1970-01-01 00:00:00 UTC');
const tStub = (k, v) => k + ':' + v.n;
assert.equal(timeAgo(100, 105, tStub), 'ago_s:5');
assert.equal(timeAgo(100, 165, tStub), 'ago_m:1');
assert.equal(timeAgo(0, 7200, tStub), 'ago_h:2');
assert.equal(hexToNum('0x3cf668'), 3995240);
const abi = '0x' + (32).toString(16).padStart(64, '0') + (3).toString(16).padStart(64, '0') + '4e5654'.padEnd(64, '0');
assert.equal(decodeAbiString(abi), 'NVT');
assert.equal(decodeAbiString('0x' + '4d4b52'.padEnd(64, '0')), 'MKR');   // bytes32 fallback
assert.equal(decodeAbiString('0x'), '');

// --- bech32 (real NovaMoney addresses) ---
const VAL1 = '0xee4105eff321e1b1147d49846728d94ef5292753';
assert.equal(toHexAddress('evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz'), VAL1);
assert.equal(toHexAddress('evmosvaloper1aeqstmlny8smz9rafxzxw2xefm6jjf6nxvg49l'), VAL1);
assert.equal(toEvmos(VAL1), 'evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz');
assert.equal(decode('evmosvalcons1udrratcyda7anetlclv3ygrxy3yap82gv7nwhp').hrp, 'evmosvalcons');
assert.throws(() => decode('evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yy'), /checksum/);

// --- routes ---
const H = '0x' + 'ab'.repeat(32);
assert.deepEqual(parseRoute({ hash: '' }), { page: 'home', params: {} });
assert.deepEqual(parseRoute({ hash: '#/block/12' }), { page: 'block', params: { n: 12 } });
assert.deepEqual(parseRoute({ hash: '#/tx/' + H.toUpperCase().replace('0X', '0x') }), { page: 'tx', params: { hash: H } });
assert.deepEqual(parseRoute({ hash: '#/address/evmos1aeqstmlny8smz9rafxzxw2xefm6jjf6ntz89yz' }).page, 'address');
assert.deepEqual(parseRoute({ hash: '#/blocks?p=3' }), { page: 'blocks', params: { page: 3 } });
assert.deepEqual(parseRoute({ hash: '#/validators' }), { page: 'validators', params: { page: 1 } });
assert.deepEqual(parseRoute({ pathname: '/tx/' + H, hash: '' }), { page: 'tx', params: { hash: H } });
assert.deepEqual(parseRoute({ pathname: '/', search: '?address=' + VAL1, hash: '' }), { page: 'address', params: { address: VAL1 } });
assert.deepEqual(parseRoute({ hash: '#/nope/1' }).page, 'notfound');
assert.deepEqual(parseRoute({ hash: '#/block/abc' }).page, 'notfound');
assert.equal(classifySearch(' 123 '), '#/block/123');
assert.equal(classifySearch(H), '#/tx/' + H);
assert.equal(classifySearch(VAL1), '#/address/' + VAL1);
assert.equal(classifySearch('hello'), null);

// --- i18n: identical key sets, interpolation, fallback ---
const { DICTS, t, setLang } = await import('./js/i18n.js');
const enKeys = Object.keys(DICTS.en).sort();
for (const l of ['es', 'pt']) assert.deepEqual(Object.keys(DICTS[l]).sort(), enKeys, 'i18n keys differ for ' + l);
for (const l of ['en', 'es', 'pt']) for (const k of enKeys) assert.ok(DICTS[l][k].trim(), `empty ${l}.${k}`);
setLang('es');
assert.equal(t('ago_s', { n: 5 }), DICTS.es.ago_s.replace('{n}', '5'));
setLang('xx');
assert.equal(t('nav_home'), DICTS.en.nav_home);

// --- tokenomics maths (live params on 2026-11-07) ---
const { dailyEmissionNVM, stakingAPR } = await import('./js/chain.js');
const P = { enable_inflation: true, exponential_calculation: { a: '11826000', r: '0.019710868257983878', c: '0' }, inflation_distribution: { staking_rewards: '1' } };
assert.equal(dailyEmissionNVM(P, 0), 10800);
assert.ok(Math.abs(dailyEmissionNVM(P, 1) - 10800 * (1 - 0.019710868257983878)) < 1e-6);
assert.equal(dailyEmissionNVM({ ...P, enable_inflation: false }, 0), 0);
assert.ok(Math.abs(stakingAPR(10800, P, 0.02, 1999999) - 193.158) < 0.01);

// --- validator consensus address: sha256(pubkey)[:20] == decoded evmosvalcons ---
const { sha256Hex20 } = await import('./js/labels.js');
assert.equal(await sha256Hex20('F6UEJMVV7O+alRRzF1X/yA+s5kvNf0QJteYI0SFhd9Y='), '0xe3463eaf046f7dd9e57fc7d91220662449d09d48');
assert.equal(toHexAddress('evmosvalcons1udrratcyda7anetlclv3ygrxy3yap82gv7nwhp'), '0xe3463eaf046f7dd9e57fc7d91220662449d09d48');

// --- phase 2: Cosmos action text, method names, new routes ---
const { cosmosSummary, txAction, methodName } = await import('./js/cosmos.js');
const tk = (k, v = {}) => k + JSON.stringify(v);
assert.equal(cosmosSummary({ type: 'MsgVote', proposal_id: '2', option: 'VOTE_OPTION_YES' }, tk), 'cx_vote{"option":"vote_yes{}","id":"2"}');
assert.equal(cosmosSummary({ type: 'MsgSend', amount: (50n * 10n ** 18n).toString() }, tk), 'cx_send{"amount":"50"}');
assert.equal(cosmosSummary({ type: 'MsgSubmitProposal', proposal_id: '3' }, tk), 'cx_proposal{"id":"3"}');
assert.equal(cosmosSummary({ type: 'MsgCreateValidator' }, tk), 'cx_create_validator{}');
assert.equal(cosmosSummary({ type: 'MsgFoo' }, tk), 'MsgFoo');
assert.equal(cosmosSummary(null, tk), '?');
assert.equal(txAction({ kind: 'evm', action: 'Transfer' }, tk), 'act_transfer{}');
assert.equal(txAction({ kind: 'evm', action: 'Contract creation' }, tk), 'contract_creation{}');
assert.equal(txAction({ kind: 'evm', action: 'approve' }, tk), 'approve');
assert.equal(txAction({ kind: 'cosmos', detail: { type: 'MsgUnjail' } }, tk), 'cx_unjail{}');
assert.equal(methodName('0xa9059cbb' + '0'.repeat(64)), 'transfer');
assert.equal(methodName('0xdeadbeef00'), '0xdeadbeef');
const TOK = '0x' + 'AB'.repeat(20);
assert.deepEqual(parseRoute({ hash: '#/token/' + TOK }), { page: 'token', params: { address: TOK.toLowerCase(), page: 1 } });
assert.deepEqual(parseRoute({ hash: '#/token/' + TOK + '?tab=transfers&p=3' }), { page: 'token', params: { address: TOK.toLowerCase(), page: 3, tab: 'transfers' } });
assert.deepEqual(parseRoute({ hash: '#/address/' + VAL1 + '?tab=tokens' }), { page: 'address', params: { address: VAL1, page: 1, tab: 'tokens' } });
assert.deepEqual(parseRoute({ hash: '#/cosmos-tx/' + 'aa'.repeat(32) }), { page: 'cosmostx', params: { hash: 'AA'.repeat(32) } });
assert.deepEqual(parseRoute({ hash: '#/tokens?p=2' }), { page: 'tokens', params: { page: 2 } });
assert.deepEqual(parseRoute({ hash: '#/stats' }), { page: 'stats', params: { page: 1 } });
assert.equal(classifySearch('ab'.repeat(32)), '#/cosmos-tx/' + 'AB'.repeat(32));
assert.equal(classifySearch('0x' + 'ab'.repeat(32)), '#/tx/0x' + 'ab'.repeat(32));

// --- the TESTNET notice is served by 3 sites (own origin each): copies must stay identical ---
const { readFileSync } = await import('node:fs');
const banner = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
assert.equal(banner('./assets/testnet-banner.js'), banner('../landing/assets/testnet-banner.js'), 'scan vs landing testnet-banner.js differ');
assert.equal(banner('./assets/testnet-banner.js'), banner('../explorer/testnet-banner.js'), 'scan vs explorer testnet-banner.js differ');
// The strict-CSP action dispatcher is copied in both web roots (CN-005b): keep them identical.
assert.equal(banner('../landing/js/actions.js'), banner('../explorer/js/actions.js'), 'landing vs explorer js/actions.js differ');

// --- abi (E3 Read/Write Contract): byte-exact against Python eth-abi 6.0.0 vectors ---
{
  const { createRequire } = await import('node:module');
  globalThis.keccak_256 = createRequire(import.meta.url)('./assets/vendor/sha3.min.js').keccak_256;
  const abi = await import('./js/abi.js');
  assert.equal(abi.selector({ name: 'transfer', inputs: [{ type: 'address' }, { type: 'uint256' }] }), 'a9059cbb');
  const VECTORS = [{"types": ["uint256", "address", "bool"], "values": [123, "0xabababababababababababababababababababab", true], "hex": "000000000000000000000000000000000000000000000000000000000000007b000000000000000000000000abababababababababababababababababababab0000000000000000000000000000000000000000000000000000000000000001"}, {"types": ["int8", "int256", "uint8"], "values": [-1, -123456789, 255], "hex": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff8a432eb00000000000000000000000000000000000000000000000000000000000000ff"}, {"types": ["bytes4", "bytes32"], "values": ["0xdeadbeef", "0x1111111111111111111111111111111111111111111111111111111111111111"], "hex": "deadbeef000000000000000000000000000000000000000000000000000000001111111111111111111111111111111111111111111111111111111111111111"}, {"types": ["string", "uint256", "bytes"], "values": ["hola ñandú 🚀", 7, "0x0102"], "hex": "0000000000000000000000000000000000000000000000000000000000000060000000000000000000000000000000000000000000000000000000000000000700000000000000000000000000000000000000000000000000000000000000a00000000000000000000000000000000000000000000000000000000000000011686f6c6120c3b1616e64c3ba20f09f9a8000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020102000000000000000000000000000000000000000000000000000000000000"}, {"types": ["uint256[]", "address", "bool[]"], "values": [[1, 2, 3], "0xcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd", [true, false]], "hex": "0000000000000000000000000000000000000000000000000000000000000060000000000000000000000000cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd00000000000000000000000000000000000000000000000000000000000000e00000000000000000000000000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000"}, {"types": ["string"], "values": [""], "hex": "00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000"}, {"types": ["bytes"], "values": ["0x"], "hex": "00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000"}, {"types": ["address[]"], "values": [["0xabababababababababababababababababababab", "0xcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"]], "hex": "00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000002000000000000000000000000abababababababababababababababababababab000000000000000000000000cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"}];
  const norm = (v) => typeof v === 'bigint' || typeof v === 'number' ? v.toString() : Array.isArray(v) ? v.map(norm) : typeof v === 'string' ? v.toLowerCase() : v;
  for (const { types, values, hex } of VECTORS) {
    assert.equal(abi.encodeParams(types, values), hex, 'encode ' + types);
    assert.deepEqual(norm(abi.decodeParams(types, hex)), norm(values), 'decode ' + types);
  }
  // Arrays typed in the form are parsed as text, never as JS numbers: no rounding above 2^53.
  const MAX = (1n << 256n) - 1n;
  const w = (n) => n.toString(16).padStart(64, '0');
  assert.equal(abi.encodeParams(['uint256[]'], [`[1234567890123456789, ${MAX}]`]),
    w(32n) + w(2n) + w(1234567890123456789n) + w(MAX));
  assert.equal(abi.encodeParams(['address[]'], ['["0x' + 'ab'.repeat(20) + '"]']), w(32n) + w(1n) + 'ab'.repeat(20).padStart(64, '0'));
  assert.equal(abi.encodeParams(['address[]'], ["['0x" + 'cd'.repeat(20) + "']"]), w(32n) + w(1n) + 'cd'.repeat(20).padStart(64, '0'));
  assert.equal(abi.encodeParams(['uint256[]'], ['[]']), w(32n) + w(0n));
  assert.throws(() => abi.encodeParams(['uint256[]'], ['1, 2']), /expected an array/);
  assert.throws(() => abi.encodeParams(['uint8'], ['256']), /out of range/);
  assert.throws(() => abi.encodeParams(['int8'], ['-129']), /out of range/);
  assert.throws(() => abi.encodeParams(['address'], ['0x123']), /address/);
  assert.throws(() => abi.encodeParams(['bytes4'], ['0x01']), /exactly 4 bytes/);
  assert.equal(abi.supported('tuple'), false);
  assert.equal(abi.supported('string[]'), false);
  assert.equal(abi.supported('uint256[]'), true);
  assert.equal(abi.parseNVM('1.5'), 1500000000000000000n);
  assert.equal(abi.parseNVM('0.000000000000000001'), 1n);
  assert.throws(() => abi.parseNVM('1e18'), /NVM amount/);
}

console.log('scan unit tests: OK');
