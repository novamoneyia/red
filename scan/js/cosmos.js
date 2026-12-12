// Readable labels for indexed transactions (pure: `t` is injected, unit-tested).
import { formatNVM } from './format.js';

const VOTE = {
  VOTE_OPTION_YES: 'vote_yes', VOTE_OPTION_NO: 'vote_no',
  VOTE_OPTION_ABSTAIN: 'vote_abstain', VOTE_OPTION_NO_WITH_VETO: 'vote_veto',
};

// Same selector map as deploy/indexer/indexer.py (METHODS).
const METHODS = {
  a9059cbb: 'transfer', '095ea7b3': 'approve', '23b872dd': 'transferFrom', '40c10f19': 'mint',
  '42966c68': 'burn', '79cc6790': 'burnFrom', a22cb465: 'setApprovalForAll', f2fde38b: 'transferOwnership',
};

export const methodName = (input) => METHODS[(input || '').slice(2, 10)] || (input || '').slice(0, 10);

export function cosmosSummary(detail, t) {
  const d = detail || {};
  switch (d.type) {
    case 'MsgVote': return t('cx_vote', { option: t(VOTE[d.option] || 'vote_unknown'), id: d.proposal_id });
    case 'MsgSend': return t('cx_send', { amount: formatNVM(d.amount || '0') });
    case 'MsgSubmitProposal': return t('cx_proposal', { id: d.proposal_id || '?' });
    case 'MsgDelegate': return t('cx_delegate', { amount: formatNVM(d.amount || '0') });
    case 'MsgUndelegate': return t('cx_undelegate', { amount: formatNVM(d.amount || '0') });
    case 'MsgCreateValidator': return t('cx_create_validator');
    case 'MsgUnjail': return t('cx_unjail');
    case 'MsgWithdrawDelegatorReward': return t('cx_withdraw');
    default: return d.type || '?';
  }
}

export function txAction(tx, t) {
  if (tx.kind === 'cosmos') return cosmosSummary(tx.detail, t);
  if (tx.action === 'Transfer') return t('act_transfer');
  if (tx.action === 'Contract creation') return t('contract_creation');
  return tx.action || '?';
}
