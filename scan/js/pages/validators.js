import { html, mount } from '../html.js';
import { lcd } from '../api.js';
import { t } from '../i18n.js';
import { card, fill, table, badge } from '../ui.js';
import { formatNVM, formatInt, formatNum, pct, shortHash } from '../format.js';
import { loadValidators } from '../labels.js';
import { toHexAddress } from '../bech32.js';

export async function render(main) {
  mount(main, html`<h1>${t('nav_validators')}</h1><section class="cards" id="vc"></section><div class="panel" id="vl"></div>`);
  const data = (async () => {
    const [vals, pool, si, sp] = await Promise.all([
      loadValidators(),
      lcd('/cosmos/staking/v1beta1/pool', 10000),
      lcd('/cosmos/slashing/v1beta1/signing_infos?pagination.limit=100', 10000),
      lcd('/cosmos/slashing/v1beta1/params', 60000),
    ]);
    return {
      vals,
      bonded: BigInt(pool.pool.bonded_tokens),
      notBonded: BigInt(pool.pool.not_bonded_tokens),
      missed: new Map(si.info.map((i) => [toHexAddress(i.address), Number(i.missed_blocks_counter)])),
      window: Number(sp.params.signed_blocks_window),
    };
  })();

  fill(main.querySelector('#vc'), async () => {
    const d = await data;
    const active = d.vals.filter((v) => v.status === 'BOND_STATUS_BONDED' && !v.jailed).length;
    return html`
      ${card(t('active_validators'), active + ' / ' + d.vals.length)}
      ${card(t('bonded_stake'), formatNVM(d.bonded, 0) + ' NVM')}
      ${card(t('not_bonded'), formatNVM(d.notBonded, 0) + ' NVM')}
      ${card(t('signing_window'), formatInt(d.window) + ' ' + t('blocks_word'))}`;
  });

  fill(main.querySelector('#vl'), async () => {
    const d = await data;
    const sorted = d.vals.slice().sort((a, b) => (b.tokens > a.tokens ? 1 : b.tokens < a.tokens ? -1 : 0));
    const share = (x) => Number(x / 10n ** 15n);
    return table([t('rank'), t('validator'), t('status'), t('voting_power'), t('stake'), t('commission'), t('uptime')], sorted.map((v, i) => {
      const bonded = v.status === 'BOND_STATUS_BONDED' && !v.jailed;
      const status = v.jailed ? badge(t('jailed'), 'bad') : bonded ? badge(t('active'), 'ok') : badge(t('inactive'), 'warn');
      const missed = d.missed.get(v.cons);
      return [
        String(i + 1),
        html`<strong>${v.moniker}</strong><div class="sub"><a class="mono" href="#/address/${v.evm}">${shortHash(v.evm, 8, 6)}</a></div>`,
        status,
        bonded ? pct(share(v.tokens), share(d.bonded), 2) : '—',
        formatNVM(v.tokens, 0) + ' NVM',
        formatNum(v.commission * 100, 1) + '%',
        bonded && missed !== undefined ? pct(d.window - Math.min(missed, d.window), d.window, 2) : '—',
      ];
    }));
  });
}
