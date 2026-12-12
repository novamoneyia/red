// Lazy-loaded, self-hosted Chart.js (scan/assets/vendor/chart.umd.js = landing copy, SHA-256 pinned).
import { html } from './html.js';
import { fill } from './ui.js';
import { t } from './i18n.js';

let loading = null;

export function loadChart() {
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/assets/vendor/chart.umd.js';
      s.onload = () => resolve(window.Chart);
      s.onerror = () => { loading = null; reject(new Error('chart.js failed to load')); };
      document.head.append(s);
    });
  }
  return loading;
}

const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export async function drawChart(canvas, type, labels, data, label) {
  if (!canvas) return null;
  const Chart = await loadChart();
  const gold = cssVar('--gold');
  const muted = cssVar('--muted');
  return new Chart(canvas, {
    type,
    data: { labels, datasets: [{ label, data, backgroundColor: gold, borderColor: gold, borderWidth: type === 'line' ? 2 : 0, pointRadius: data.length < 10 ? 3 : 0, tension: 0.25 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: muted, maxTicksLimit: 8, maxRotation: 0 }, grid: { display: false } },
        y: { beginAtZero: type !== 'line', ticks: { color: muted, precision: 0 }, grid: { color: cssVar('--border') } },
      },
    },
  });
}

// Fill `el` with a chart. load() resolves to {labels, data}; failures show the standard retry box.
export function chartInto(el, load, type, label) {
  return fill(el, async () => {
    const { labels, data } = await load();
    if (!labels.length) return html`<p class="empty">${t('no_data')}</p>`;
    setTimeout(() => drawChart(el.querySelector('canvas'), type, labels, data, label).catch((e) => console.warn('[scan] chart', e)), 0);
    return html`<div class="chart-box"><canvas role="img" aria-label="${label}"></canvas></div>`;
  });
}
