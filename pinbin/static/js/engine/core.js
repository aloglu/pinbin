// Colors, words and small helpers that everything else uses.
import { ST } from '../state.js';

export const BLACK = '#22262a', RED = '#d8322b', BLUE = '#2a6fd0', YEL = '#f0b81c', GREEN = '#2f9a4c', WHITE = '#e9ebea', ORANGE = '#ef8b22', PURPLE = '#7d43a8', BROWN = '#8b5a2b', GRAY = '#8e949e';
// The person can use a wire of any color. A plan suggests one. The page, the pictures and the texts all take the color from here, so they always say what is on the desk.
// Black or white, whichever is easier to see on this color.
export const inkOn = c => { const [r, g, b] = c.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000' : '#fff'; };
export const COLORS = { Black: BLACK, Red: RED, Blue: BLUE, Green: GREEN, Yellow: YEL, White: WHITE, Orange: ORANGE, Brown: BROWN, Purple: PURPLE, Gray: GRAY }, colorOf = c => Object.keys(COLORS).find(n => COLORS[n] == c)?.toLowerCase() || '';
Object.defineProperty(COLORS, 'Grey', { value: GRAY }); // Records from before 25 December 2026 have the British spelling: Grey, colour and {colour X}. They still work, and the lists do not show it
export const asBuilt = (plan, l) => { const own = ST.wire?.[plan] || {}; return l.map(w => ({ ...w, plan: w.c, c: !w.bare && COLORS[own[w.id]] || w.c })); };
export const KINDS = { mm: 'Pin to pin', mf: 'Pin to socket', ff: 'Socket to socket', link: 'Short bent wire' };
// Red stands for plus and black for ground. The other way around, a mistake is easy to miss.
export const misled = w => { const j = (w.job || w.id)[0]; return j == 'g' && w.c == RED ? 'plus' : j == 'p' && w.c == BLACK ? 'ground' : ''; };
export const colorChecks = (pr, l) => { const W = pr.wires(), add = [['plus', 'ground', 'red'], ['ground', 'power', 'black']].flatMap(([m, job, c]) => { const b = W.filter(w => misled(w) == m), n = b.slice(0, 3).map(w => w.t), more = b.length - n.length; return b.length ? [['check', b.length > 1 ? `${b.length} ${job} wires are ${c}` : `A ${job} wire is ${c}`, `${cap0(c)} usually means ${m}, so you or a helper can mix it up later. Use another color if you can. If not, put tape on both ends. Look at: ${n.join(', ')}${more ? ` and ${more} more` : ''}.`, b.map(w => w.id)]] : []; }), t = takenSay(pr), i = l.findIndex(c => c[0] != 'stop'); return [...l.slice(0, i), ...(t ? [['check', 'Another build has parts that you need', t, taken(pr).flatMap(x => pr.obj?.[x.id] || [x.id])]] : []), ...add, ...l.slice(i)]; }, cap0 = t => t[0].toUpperCase() + t.slice(1);
// ---- Who has a part now. A project that is built keeps its parts. DESK holds other builds: a name, the project they belong to, and their parts.
export const DESK = [], needsOf = pr => typeof pr.needs == 'function' ? pr.needs() : pr.needs;
export const holders = (id, pr) => [...Object.values(PLAN).filter(p => p.done && p != pr).map(p => [p.name, needsOf(p)]), ...DESK.filter(d => d.of != pr?.id).map(d => [d.name, d.has])].map(([n, l]) => [n, l.find(x => x[0] == id)?.[1]]).filter(x => x[1]);
export const taken = pr => pr.done ? [] : needsOf(pr).flatMap(([id, n]) => { const p = P[id], by = holders(id, pr), used = by.reduce((a, x) => a + x[1], 0); return !p.count && !p.ord && used && p.own - used < n ? [{ id, used, own: p.own, by: by.map(x => x[0]) }] : []; }); // Without an exact number or with parts on their way, Pinbin cannot say
export const and = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0];
const wires = p => p.m3?.[0] == 'wires' ? (p.m3[1] == 'bent' ? 'short' : p.m3[1].replace(/ /g, '-')) + ' wires' : '', many = n => /s$/.test(n) ? n : n + (/(ch|sh|x)$/.test(n) ? 'es' : 's');
export function takenSay(pr) { const cut0 = n => (/^[A-Z][a-z]+\b(?! [A-Z][a-z])/.test(n) ? n[0].toLowerCase() + n.slice(1) : n).split(',')[0], l = taken(pr), g = {}; for (const x of l) (g[and(x.by)] ||= []).push(x); if (!l.length) return '';
  return Object.entries(g).map(([who, xs]) => `${cap0(who)} ${xs[0].by.length > 1 ? 'have' : 'has'} ${and(xs.map(x => `${x.used < x.own ? `${x.used} of your ${x.own}` : x.own > 1 ? `all your` : 'your only'} ${x.own > 1 ? wires(P[x.id]) || many(cut0(P[x.id].name)) : cut0(P[x.id].name).replace(/s$/, '')}`))}.`).join(' ') + ' Take a build apart before you start, or get more of these parts.'; }
export const P = {}, PINS = {}, PLAN = {}; // The parts, the pins of each drawing, and the projects
export const wireKey = w => JSON.stringify([w.board, w.k, !!w.off, ...[w.a, w.b].sort()]);
export const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const val = (v, u) => v >= 1e6 ? +(v / 1e6).toFixed(2) + '\u00a0M' + u : v >= 1e3 ? +(v / 1e3).toFixed(2) + '\u00a0k' + u : v + '\u00a0' + u;
const tidy = t => t.toLowerCase().replace(/\u00a0/g, ' ').replace(/µ/g, 'u').replace(/ω/g, 'ohm').replace(/(\d)k(\d)/g, '$1.$2k').replace(/(\d) (?=(p|n|u|k|m)?(f|v|a|ohm|h|w|k|m|cm|mm)\b)/g, '$1');
export const cut = t => tidy(t).split(/[^a-z0-9.]+/).filter(Boolean);

export const WORDS = {
  'LED': 'A small light. Electricity can go through it one way only, so its two legs are different. The long leg is plus and the short leg is minus.',
  'Ground': 'The way back. Electricity leaves the battery or USB cable, goes through a part, and must come back. Without a way back, nothing works. On boards it is marked GND.',
  'Current': 'How much electricity flows, like the amount of water that flows through a pipe. It is measured in milliamperes (mA). A small LED uses 20 mA at most.',
  'Voltage': 'How hard the electricity is pushed, like the pressure in a water pipe. It is measured in volts (V). Too many volts can break a part.',
  'Resistor': 'A part that holds electricity back, like a narrow piece of a water pipe. Its size is given in ohms (Ω). More ohms let less electricity through.',
  'Breadboard': 'A board for building without solder. You push parts and wires into the holes. Metal strips under the holes connect some of them to each other.',
  'Short circuit': 'A shortcut from plus to minus that does not go through a part. Wires and batteries can get very hot, and a fire can start. Unplug the power immediately.',
  'Polarity': 'Plus and minus. Some parts work one way around only, like a battery in a remote control. The wrong way around, they do not work, or they break.',
  'Signal': 'A message sent through a wire. The electricity in the wire goes on and off, and the part at the other end understands that. A button press is a simple example.',
};
export const RESULT = { stop: 'Stop', check: 'Check first', none: 'No problem found' };

// Only deliberate refusals can carry input details back to the agent.
export class DesignError extends Error {}
