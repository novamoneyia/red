// Validator directory and labels for well-known addresses.
import { lcd } from './api.js';
import { decode, bytesToHex } from './bech32.js';

// Genesis wallets (evmosd keyring names on the VPS). Validator 1's wallet is
// labelled through the validator directory (it is its operator account).
const GENESIS = {
  '0x788698824557908ea83569e994d9a10f13855c5e': 'Team',
  '0x7b7592b3e2a2c3f18a3aea752417b62b4bda1623': 'Faucet',
  '0x8ee4ba58cea579642e2e4a8f1f607fcd0f8f8bda': 'Reserve',
};

let byEvm = new Map();   // operator account 0x… -> moniker

// CometBFT consensus address = first 20 bytes of sha256(ed25519 pubkey).
export async function sha256Hex20(base64Key) {
  const bin = Uint8Array.from(atob(base64Key), (c) => c.charCodeAt(0));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bin));
  return bytesToHex(digest.slice(0, 20));
}

export async function loadValidators() {
  const { validators } = await lcd('/cosmos/staking/v1beta1/validators?pagination.limit=100', 30000);
  const list = await Promise.all(validators.map(async (v) => ({
    moniker: (v.description && v.description.moniker) || v.operator_address,
    operator: v.operator_address,
    evm: bytesToHex(decode(v.operator_address).bytes),   // EVM block "miner" is this address
    cons: await sha256Hex20(v.consensus_pubkey.key),
    status: v.status,
    jailed: v.jailed,
    tokens: BigInt(v.tokens),
    commission: Number(v.commission.commission_rates.rate),
  })));
  byEvm = new Map(list.map((v) => [v.evm, v.moniker]));
  return list;
}

export function labelFor(addr) {
  const a = (addr || '').toLowerCase();
  return byEvm.get(a) || GENESIS[a] || null;
}
