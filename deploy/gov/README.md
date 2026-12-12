# Governance proposals

JSON files of every on-chain proposal sent to the NovaMoney testnet (they also live in `/root/gov/` on the
VPS). The gov module authority is `evmos10d07y265gmmuvt4z0w9aw880jnsr700jcrztvm`.

| # | File | What | Status |
|---|---|---|---|
| 1 | `enable_inflation.json` | Enable inflation, flat 10,800 NVM/day | passed 2026-11-03 |
| 2 | `inflation_cap_210m.json` | Decaying emission that converges to the 210M cap | passed 2026-11-03 |
| 3 | `consensus_max_gas_40m.json` | Block `max_gas` 40,000,000 (was unlimited) | passed 2026-11-23 |
| 4 | `slashing_window_10000.json` | `signed_blocks_window` 100 -> 10,000 | passed 2026-11-23 |
| 5 | `evm_disable_ics20.json` | Remove the ICS20 precompile (`0x...0802`) from the EVM params | sent 2026-12-03, voting until 2026-12-04 13:49 UTC (yes 100 %); verify the params afterwards |

`evm_params_before-2026-12-02.json` is the live EVM params snapshot taken before #5. To revert #5, send a
proposal whose `MsgUpdateParams` carries those params again (message type `/ethermint.evm.v1.MsgUpdateParams`).

## Send and vote (on the VPS, as root)

```bash
E=/root/go/bin/evmosd; C="--keyring-backend test --chain-id novamoney_7575757-1 --gas auto --gas-adjustment 1.5 --gas-prices 10anvm --yes -o json"
$E tx gov submit-proposal /root/gov/<file>.json --from validator --home /root/.novamoney-cosmos --node tcp://127.0.0.1:26657 $C
$E tx gov vote <id> yes --from validator --home /root/.novamoney-cosmos --node tcp://127.0.0.1:26657 $C
$E tx gov vote <id> yes --from val2-operator --home /root/.novamoney-cosmos-val2 --node tcp://127.0.0.1:26667 $C
curl -s localhost:1319/cosmos/gov/v1/proposals/<id>/tally
```

Expedited proposals vote for 24 h and need 66.7 % yes. Check the result afterwards in the params, not only
in the proposal status (`/evmos/evm/v1/params`, `/cosmos/slashing/v1beta1/params`, `consensus_params`).
`--generate-only` validates the JSON; the CLI `--dry-run` cannot find the key by address on this node.
