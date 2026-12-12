// Tokenomics maths for Evmos v20 x/inflation (whitepaper §5): one mint per daily epoch,
// daily = (a·(1−r)^period + c) / 3 / 365.
import { lcd } from './api.js';

export const MAX_SUPPLY = 210000000;

export function dailyEmissionNVM(params, period) {
  if (!params.enable_inflation) return 0;
  const { a, r, c } = params.exponential_calculation;
  return (Number(a) * Math.pow(1 - Number(r), Number(period)) + Number(c)) / 3 / 365;
}

export function stakingAPR(dailyNVM, params, communityTax, bondedNVM) {
  const share = Number(params.inflation_distribution.staking_rewards) * (1 - Number(communityTax));
  return bondedNVM > 0 ? ((dailyNVM * 365 * share) / bondedNVM) * 100 : 0;
}

export async function loadTokenomics() {
  const [sup, pool, infl, per, dist, cp] = await Promise.all([
    lcd('/cosmos/bank/v1beta1/supply/by_denom?denom=anvm', 10000),
    lcd('/cosmos/staking/v1beta1/pool', 10000),
    lcd('/evmos/inflation/v1/params', 60000),
    lcd('/evmos/inflation/v1/period', 60000),
    lcd('/cosmos/distribution/v1beta1/params', 60000),
    lcd('/cosmos/distribution/v1beta1/community_pool', 10000),
  ]);
  const supply = BigInt(sup.amount.amount);
  const bonded = BigInt(pool.pool.bonded_tokens);
  const period = Number(per.period);
  const daily = dailyEmissionNVM(infl.params, period);
  const communityTax = Number(dist.params.community_tax);
  const communityPool = ((cp.pool || []).find((c) => c.denom === 'anvm') || { amount: '0' }).amount;
  return {
    supply, bonded, notBonded: BigInt(pool.pool.not_bonded_tokens), daily, period, communityTax, communityPool,
    params: infl.params,
    apr: stakingAPR(daily, infl.params, communityTax, Number(bonded / 10n ** 15n) / 1000),
  };
}
