# NovaMoney ops scripts (Cosmos / evmosd)

Run as root on the Contabo VPS, installed in `/usr/local/bin/`.

| Script | Purpose | Schedule |
|--------|---------|----------|
| `novamoney-backup` | Daily backup of validator keys (`priv_validator_key.json`, `node_key.json`), genesis, mnemonics and systemd units to `/var/backups/novamoney/`. Also ships a GPG-encrypted off-site copy. Alerts **PARTIAL** when val3, gpg or off-site fails. | `0 4 * * *` |
| `novamoney-disk-maintenance` | Vacuums journald and prunes old rotated logs | `0 3 * * 0` |
| `novamoney-faucet-balance-check` | Alerts when the faucet wallet drops below its threshold | `0 */6 * * *` |
| `novamoney-halt-check` | Alerts (CRIT) when no block for >60 s, a node's CometBFT RPC (val1 `:26657`, val2 `:26667`, non-validator rpc-node `:26677`) stops answering or lags >20 blocks, or `wrong Block.Header.AppHash` / `CONSENSUS FAILURE` / a lost IAVL write (`iavl set error`, `Value missing for key` — P10, cosmos/iavl#1007) appears in the logs. Re-alerts every 30 min while it lasts, announces recovery. `DRY_RUN=1` + `MAX_AGE=-1` / `MAX_LAG=-1` to test. Added after the 2026-11-20 halt. Also pings healthchecks.io (URL in `/etc/novamoney/hc-ping-url`, root 0600, not in git): OK → ping, problem → `/fail`; if pings stop (VPS/cron down) healthchecks.io alerts on its own. | `* * * * *` |
| `novamoney-health-check` | Every 5 min: alerts (WARN) when a NovaMoney service is down (validators, rpc-node, rpc-guard, indexer, api-adapter, faucet, verify-contract, bot, nginx, prometheus, grafana, fail2ban), val1/val2 leave the active set (jailed/unbonded), disk >85% or RAM >90%. Re-alerts hourly, announces recovery. `--daily` sends a Telegram report at 00:00. Replaced the June `soak-monitor`/`soak-summary` on 2026-11-22. `DRY_RUN=1` to test (`DISK_MAX=1` forces an alert). | `*/5`, `0 0` |
| `novamoney-alert` | Sends a Telegram alert (token passed through `curl -K`, never in argv) and logs it to `/var/log/novamoney-reorgs.log` | called by the others |

The schedule is `novamoney-ops.cron` → `/etc/cron.d/novamoney-ops`.

## Install / update

From the repo root on the VPS (or a copy of `deploy/monitoring/` there), as root:

```bash
bash deploy/monitoring/install.sh
```

It installs every script above plus the cron file, strips Windows CR line endings, and keeps the
replaced copies in `/root/ops-backup-<date>/`. `novamoney-alert` reads `TELEGRAM_BOT_TOKEN` /
`TELEGRAM_CHAT_ID` from `/etc/novamoney/telegram.env`; the halt-check ping URL lives in
`/etc/novamoney/hc-ping-url` (not in git).

## Inventory of `/usr/local/bin/novamoney-*` (2026-11-22)

| On the VPS | Source in this repo | Runs as |
|---|---|---|
| `novamoney-alert`, `-backup`, `-claim-rewards`, `-disk-maintenance`, `-faucet-balance-check`, `-halt-check`, `-health-check`, `-indexer-check` | `deploy/monitoring/` | cron `novamoney-ops` |
| `novamoney-faucet` | `deploy/faucet/faucet-server.py` | `novamoney-faucet.service` |
| `novamoney-indexer` | `deploy/indexer/indexer.py` | `novamoney-indexer.service` |
| `novamoney-rpc-guard` | `deploy/security/rpc-guard.py` | `novamoney-rpc-guard.service` |
| `novamoney-verify-contract` | `explorer/verify-contract.py` | `verify-contract.service` |
| `novamoney-api-adapter` | `deploy/services/novamoney-api-adapter` | `novamoney-api-adapter.service` |
| `novamoney-bot` | `deploy/services/novamoney-bot` | `novamoney-bot.service` |

Node services (`novamoney-cosmos`, `-cosmos-val2`, `-cosmos-rpc`) run `/root/go/bin/evmosd`; see
`deploy/node/` and `/root/cosmos/EVMOSD-BUILD.md` on the VPS.

## Retired 2026-11-22

`novamoney-soak-monitor` / `novamoney-soak-summary` (June 3-validator soak test, cron
`novamoney-soak`), the pre-R2 `novamoney-backup.bak-20261108` and Rust-era state files in
`/var/lib/novamoney-bot/`: archived in `/root/retired-scripts-20261122/` (README, restore = `mv` back).

## Retired 2026-11-04 (Rust era)

The auto-recovery and fork/stuck detectors were written for the decommissioned Rust node: `novamoney.service`, `novamoney-val2/val3` and `/home/novamoney/node/data`. Their cron had been disabled since 2026-05-23. They were removed from this repo and archived on the VPS in `/root/retired-rust-scripts-20261104/` (with a README).

- `novamoney-recover-val1`, `novamoney-recover-val2`
- `novamoney-stuck-check`, `novamoney-val1-stuck-check`, `novamoney-val3-stuck-check`
- `novamoney-fork-check`, `novamoney-divergence-check`, `novamoney-12h-test`
- `novamoney-health.cron`
- `novamoney-web.service`

**Do not reinstall them on the Cosmos chain.** They stop and wipe validator data directories that no longer exist. The recover scripts also evaluated raw RPC output in bash arithmetic, which is a root command-injection pattern. CometBFT gives BFT finality, so the fork/reorg recovery they implemented has no equivalent need. The history remains in git (`git log -- deploy/monitoring/`).
