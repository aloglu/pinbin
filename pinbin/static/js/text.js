// Words and small pieces of markup.
import { WORDS, cap0 } from './engine/core.js';

// Pin labels in screen pixels, around a drawing at x0,y0 with s pixels per millimeter.
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const words = t => esc(t).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, l) => `<button class="word" data-word="${k[0].toUpperCase() + k.slice(1)}">${l || k}</button>`);
export const plain = t => t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, l) => l || k);
// Makes the first use of a known word in a plain text open its meaning.
const KNOWN = [['voltage divider', 'voltage divider'], ['breadboard', 'breadboard'], ['resistors?', 'resistor'], ['LEDs?', 'LED'], ['ground', 'ground'], ['GND', 'ground']];
export const mark = t => { const done = new Set([...t.matchAll(/\[\[([^\]|]+)/g)].map(m => m[1])); for (const [re, k] of KNOWN) { if (done.has(k)) continue; let hit = false; t = t.split(/(\[\[.*?\]\])/).map(s => s.startsWith('[[') || hit ? s : s.replace(RegExp(`\\b${re}\\b`), m => { hit = true; return `[[${k}|${m}]]`; })).join(''); if (hit) done.add(k); } return t; };

export const I = {
  l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l7 7-7 7"/></svg>',
  ok: '<svg class="ok" viewBox="0 0 24 24" aria-label="Done"><path d="M4 13l5 5L20 6"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" stroke-width="3.5"/></svg>',
  cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 4.5H5L7.5 15.5H18L20.5 7.5H5.8"/><path d="M9 19.5h.1M16.5 19.5h.1" stroke-width="3"/></svg>',
  box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5h17v4h-17zM5 9v10.5h14V9M9.5 13h5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4.5L16.5 4 20 7.5 9.5 18z"/></svg>', out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L6.5 17.5"/></svg>',
  p: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', m: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
};
export const units = t => t.replace(/(\d) (?=(V|mA|mAh|A|mm|cm|m|kΩ|MΩ|Ω|nF|µF)(?![A-Za-z0-9]))/g, '$1\u00a0').replace(/(\d) × (?=\d)/g, '$1\u00a0×\u00a0');
export const txt = t => words(units(mark(t)).replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (all, w, l) => WORDS[cap0(w)] ? all : (l || '|' + w).slice(1))).replace(/class="word"/g, 'class="w"'); // Only words that Pinbin explains get a line under them
export const lab = k => `<span class="s ${k}">${{ stop: 'Stop', check: 'Check first', none: 'No problem found' }[k]}</span>`;
export const clock = at => new Date(at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const when = at => { const d = new Date(at), o = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }; if (d.getFullYear() != new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleString('en-US', { ...o, hourCycle: 'h23' }); };
export const who = c => ({ owner: 'You', agent: 'Your agent', import: 'Import from the old Pinbin' })[c.actor] || c.actor.replace(/^agent /, '');
