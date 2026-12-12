// Tagged-template HTML builder that escapes every interpolation by default.
// Chain data (token names, logs, verified source…) is treated as hostile input.
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

export class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

export const esc = (v) => String(v).replace(/[&<>"'`]/g, (c) => ESC[c]);
export const raw = (s) => new Safe(String(s));

function part(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += part(values[i]) + strings[i + 1];
  return new Safe(out);
}

export function mount(el, content) {
  el.innerHTML = part(content);
}
