// Tiny HTML templating: html`...` escapes every interpolation unless it is
// another html`` result or wrapped in raw().
import { marked } from 'marked';

export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(String(s ?? ''));

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function render(v) {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += render(vals[i]) + strings[i + 1];
  return new Raw(out);
}

// Markdown written by volunteers. Raw HTML in the source is escaped, so the
// only markup that can appear is what markdown itself produces; links are
// limited to http(s), mailto and tel.
const renderer = new marked.Renderer();
renderer.html = ({ text }) => esc(text);
const linkRenderer = renderer.link.bind(renderer);
renderer.link = function (tok) {
  if (!/^(https?:|mailto:|tel:|\/)/i.test(tok.href)) return esc(tok.text);
  const out = linkRenderer(tok);
  return /^https?:/i.test(tok.href) ? out.replace('<a ', '<a rel="noopener" target="_blank" ') : out;
};
renderer.image = ({ text }) => esc(text);
marked.use({ renderer, gfm: true, breaks: true });

export const md = (src) => raw(marked.parse(String(src ?? '')));
export const mdInline = (src) => raw(marked.parseInline(String(src ?? '')));
