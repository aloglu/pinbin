// Simple Markdown for notes: headings, bold, italic, lists and links. Anything else stays as the person typed it.
import { esc } from './text.js';

// A link waits as a number between two marks, so the rules for bold and italic never change its address
const A = '\uE000', Z = '\uE001', BACK = /\uE000(\d+)\uE001/g;
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)|https?:\/\/[^\s<>"]+/gi;
const BOLD = /\*\*(\S(?:.*?\S)?)\*\*(?!\*)/g, SLANT = /(^|[^\w*])([*_])(?=\S)((?:(?!\2).)*\S)\2(?![\w*])/g; // Not in 5*3*2 or GPIO_NUM_4

function inline(text, link, wrap, safe) { // link, wrap and safe say what becomes of a link, of bold and italic words, and of all other words
  const links = [], t = text.replace(/[\uE000\uE001]/g, '').replace(LINK, (all, name) => {
    const url = name ? /\]\((.*)\)$/.exec(all)[1] : all.replace(/[.,;:!?)'*_]+$/, ''); // The full stop after an address belongs to the sentence
    return `${A}${links.push([url, name || url]) - 1}${Z}${name ? '' : all.slice(url.length)}`;
  });
  return safe(t).replace(BOLD, (_, x) => wrap('b', x)).replace(SLANT, (_, before, sign, x) => before + wrap('i', x)).replace(BACK, (_, n) => link(...links[n]));
}
const html = t => inline(t, (url, name) => `<a class="t" href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`, (tag, x) => `<${tag}>${x}</${tag}>`, esc);
const bare = t => inline(t, (url, name) => name, (tag, x) => x, x => x);

const HEAD = /^#{1,3}\s+(?=\S)/, DOT = /^\s*[-*•]\s+(?=\S)/, NUMBER = /^\s*(\d{1,3})[.)]\s+(?=\S)/;
export function markdown(text) {
  const out = []; let open = null; // The paragraph or the list that the next line can still join
  const join = (kind, line, start) => { if (open?.kind != kind) out.push(open = { kind, start, lines: [] }); open.lines.push(html(line)); };
  for (const line of text.split(/\r?\n/)) {
    const n = NUMBER.exec(line);
    if (!line.trim()) open = null;
    else if (HEAD.test(line)) { out.push({ kind: 'h4', lines: [html(line.replace(HEAD, ''))] }); open = null; }
    else if (DOT.test(line)) join('ul', line.replace(DOT, ''));
    else if (n) join('ol', line.replace(NUMBER, ''), +n[1]);
    else join('p', line.trim());
  }
  return out.map(({ kind, start, lines }) => kind == 'p' || kind == 'h4' ? `<${kind}>${lines.join('<br>')}</${kind}>` : `<${kind}${start > 1 ? ` start="${start}"` : ''}>${lines.map(l => `<li>${l}</li>`).join('')}</${kind}>`).join('');
}
// The same words without the signs, for the search and for one line in a list
export const unmarked = text => text.split(/\r?\n/).map(l => bare(l.replace(HEAD, '').replace(DOT, '')).trim()).filter(Boolean).join('\n');
export const firstLine = text => unmarked(text).split('\n')[0];
