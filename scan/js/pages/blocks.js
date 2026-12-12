import { html, mount } from '../html.js';
import { latestHeight, getBlock } from '../api.js';
import { t } from '../i18n.js';
import { fill, table, blockLink, addrLink, pager } from '../ui.js';
import { formatInt, timeAgo, hexToNum } from '../format.js';

const PER = 25;

export async function render(main, { page = 1 }) {
  mount(main, html`<h1>${t('nav_blocks')}</h1><div class="panel" id="list"></div>`);
  fill(main.querySelector('#list'), async () => {
    const top = await latestHeight();
    const start = top - (page - 1) * PER;
    const nums = Array.from({ length: PER }, (_, i) => start - i).filter((n) => n >= 1);
    const blocks = await Promise.all(nums.map((n) => getBlock(n)));
    const now = Date.now() / 1000;
    return html`${table([t('block'), t('age'), t('proposer'), t('txns'), t('gas_used')], blocks.map((b) => [
      blockLink(hexToNum(b.number)),
      timeAgo(hexToNum(b.timestamp), now, t),
      addrLink(b.miner),
      String(b.transactions.length),
      formatInt(hexToNum(b.gasUsed)),
    ]))}${pager('#/blocks', page, start - PER >= 1)}`;
  });
}
