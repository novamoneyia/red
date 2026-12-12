import { html, mount } from '../html.js';
import { t } from '../i18n.js';

export function render(main) {
  mount(main, html`<section class="notfound">
    <h1>${t('nf_title')}</h1>
    <p>${t('nf_text')}</p>
    <ul><li>${t('nf_tip1')}</li><li>${t('nf_tip2')}</li><li>${t('nf_tip3')}</li></ul>
    <p><a href="#/">← ${t('nav_home')}</a></p>
  </section>`);
}
