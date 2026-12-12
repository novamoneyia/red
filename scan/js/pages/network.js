import { html, mount } from '../html.js';
import { lcd } from '../api.js';
import { t } from '../i18n.js';
import { card, fill, table, rowsDl, badge } from '../ui.js';
import { formatNVM, formatInt, formatNum, pct } from '../format.js';
import { loadTokenomics, MAX_SUPPLY } from '../chain.js';

const share = (x) => Number(BigInt(x) / 10n ** 15n);

function govBadge(status) {
  const k = status.replace('PROPOSAL_STATUS_', '').toLowerCase();
  const kind = k === 'passed' ? 'ok' : k === 'rejected' || k === 'failed' ? 'bad' : 'warn';
  return badge(t('gov_' + (['passed', 'rejected', 'failed', 'voting_period', 'deposit_period'].includes(k) ? k : 'unspecified')), kind);
}

export async function render(main) {
  mount(main, html`
    <h1>${t('nav_network')}</h1>
    <h2>${t('tokenomics')}</h2>
    <section class="cards" id="tk"></section>
    <div class="panel" id="params"></div>
    <h2>${t('governance')}</h2>
    <div class="panel" id="gov"></div>`);
  const tok = loadTokenomics();

  fill(main.querySelector('#tk'), async () => {
    const k = await tok;
    return html`
      ${card(t('c_supply'), formatNVM(k.supply, 0) + ' NVM', t('c_supply_sub', { p: pct(Number(k.supply / 10n ** 18n), MAX_SUPPLY, 2) }))}
      ${card(t('max_supply'), formatInt(MAX_SUPPLY) + ' NVM', t('max_supply_sub'))}
      ${card(t('c_emission'), formatNum(k.daily, 0) + ' NVM', t('annual', { n: formatNum(k.daily * 365, 0) }))}
      ${card(t('staking_apr'), formatNum(k.apr, 1) + '%', t('apr_note'))}
      ${card(t('community_pool'), formatNVM(k.communityPool, 2) + ' NVM', t('community_tax', { p: formatNum(k.communityTax * 100, 1) }))}`;
  });

  fill(main.querySelector('#params'), async () => {
    const k = await tok;
    const e = k.params.exponential_calculation;
    return rowsDl([
      [t('inflation'), k.params.enable_inflation ? badge(t('enabled'), 'ok') : badge(t('disabled'), 'warn')],
      [t('emission_curve'), html`<span class="mono">daily = (a·(1−r)^period + c) / 3 / 365</span>`],
      ['a', formatNum(Number(e.a), 0)],
      ['r', e.r.includes('.') ? e.r.replace(/0+$/, '').replace(/\.$/, '') : e.r],   // exact on-chain string; Number() would round the last digit
      ['c', formatNum(Number(e.c), 0)],
      [t('period'), String(k.period)],
      [t('staking_share'), formatNum(Number(k.params.inflation_distribution.staking_rewards) * 100, 1) + '%'],
    ]);
  });

  fill(main.querySelector('#gov'), async () => {
    const { proposals } = await lcd('/cosmos/gov/v1/proposals?pagination.reverse=true&pagination.limit=20', 30000);
    return table(['#', t('title'), t('status'), t('yes'), t('voting_end')], proposals.map((p) => {
      const tl = p.final_tally_result;
      const total = ['yes_count', 'no_count', 'abstain_count', 'no_with_veto_count'].reduce((s, key) => s + share(tl[key]), 0);
      return [
        String(p.id),
        p.title || '—',
        govBadge(p.status),
        total ? pct(share(tl.yes_count), total, 1) : '—',
        p.voting_end_time ? p.voting_end_time.slice(0, 10) : '—',
      ];
    }), t('no_proposals'));
  });
}
