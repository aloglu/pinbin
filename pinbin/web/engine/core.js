// Colours, words and small helpers that everything else uses.
railHas = c => c % 6; // The owner's breadboard has 400 holes, so each long line has 25, in groups of five. Their exact place is an estimate.
const BLACK = '#22262a', RED = '#d8322b', BLUE = '#2a6fd0', YEL = '#f0b81c', GREEN = '#2f9a4c', WHITE = '#e9ebea', ORANGE = '#ef8b22', PURPLE = '#7d43a8', BROWN = '#8b5a2b', GREY = '#8e949e';
// The person can use a wire of any colour. A plan suggests one. The page, the pictures and the texts all take the colour from here, so they always say what is on the desk.
// Black or white, whichever is easier to see on this colour.
const inkOn = c => { const [r, g, b] = c.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000' : '#fff'; };
const COLOURS = { Black: BLACK, Red: RED, Blue: BLUE, Green: GREEN, Yellow: YEL, White: WHITE, Orange: ORANGE, Brown: BROWN, Purple: PURPLE, Grey: GREY }, colourOf = c => Object.keys(COLOURS).find(n => COLOURS[n] == c)?.toLowerCase() || '';
const asBuilt = (plan, l) => { const own = typeof ST == 'object' && ST.wire?.[plan] || {}; return l.map(w => ({ ...w, plan: w.c, c: !w.bare && COLOURS[own[w.id]] || w.c })); };
const KINDS = { mm: 'Pin to pin', mf: 'Pin to socket', link: 'Short bent wire' };
// Red stands for plus and black for ground. The other way around, a mistake is easy to miss.
const misled = w => { const j = (w.job || w.id)[0]; return j == 'g' && w.c == RED ? 'plus' : j == 'p' && w.c == BLACK ? 'ground' : ''; };
const colourChecks = (pr, l) => { const W = pr.wires(), add = [['plus', 'ground', 'red'], ['ground', 'power', 'black']].flatMap(([m, job, c]) => { const b = W.filter(w => misled(w) == m), n = b.slice(0, 3).map(w => w.t), more = b.length - n.length; return b.length ? [['check', b.length > 1 ? `${b.length} ${job} wires are ${c}` : `A ${job} wire is ${c}`, `${cap0(c)} usually means ${m}, so you or a helper can mix it up later. Use another colour if you can. If not, put tape on both ends. Look at: ${n.join(', ')}${more ? ` and ${more} more` : ''}.`, b.map(w => w.id)]] : []; }), t = takenSay(pr), i = l.findIndex(c => c[0] != 'stop'); return [...l.slice(0, i), ...(t ? [['check', 'Another build has parts that you need', t, taken(pr).flatMap(x => pr.obj?.[x.id] || [x.id])]] : []), ...add, ...l.slice(i)]; }, cap0 = t => t[0].toUpperCase() + t.slice(1);
// ---- Who has a part now. A project that is built keeps its parts. DESK holds other builds: a name, the project they belong to, and their parts.
const DESK = [], needsOf = pr => typeof pr.needs == 'function' ? pr.needs() : pr.needs;
const holders = (id, pr) => [...Object.values(PLAN).filter(p => p.done && p != pr).map(p => [p.name, needsOf(p)]), ...DESK.filter(d => d.of != pr?.id).map(d => [d.name, d.has])].map(([n, l]) => [n, l.find(x => x[0] == id)?.[1]]).filter(x => x[1]);
const taken = pr => pr.done ? [] : needsOf(pr).flatMap(([id, n]) => { const p = P[id], by = holders(id, pr), used = by.reduce((a, x) => a + x[1], 0); return !p.count && !p.ord && used && p.own - used < n ? [{ id, used, own: p.own, by: by.map(x => x[0]) }] : []; }); // Without an exact number or with parts on their way, Pinbin cannot say
const and = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0];
function takenSay(pr) { const cut0 = n => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n).split(',')[0], l = taken(pr), g = {}; for (const x of l) (g[and(x.by)] ||= []).push(x); if (!l.length) return '';
  return Object.entries(g).map(([who, xs]) => `${cap0(who)} ${xs[0].by.length > 1 ? 'have' : 'has'} ${and(xs.map(x => `${x.used < x.own ? `${x.used} of your ${x.own}` : x.own > 1 ? `all your` : 'your only'} ${x.own > 1 ? P[x.id].say || cut0(P[x.id].name) : (P[x.id].say || cut0(P[x.id].name)).replace(/s$/, '')}`))}.`).join(' ') + ' Take a build apart before you start, or get more of these parts.'; }
const SONAR_AT = [0, 0], PICO_AT = [0, 0], SPIN = {}; // Only the Parking helper in models.js uses these
const SRC = {}; // Where a fact comes from: name, address, what it is
const TYPES = [['Boards', 'uno'], ['Screens', 'lcd'], ['Lights and sound', 'ledr'], ['Buttons and knobs', 'ec11'], ['Sensors', 'aht'], ['Small parts', 'r220'], ['Power', 'lipo'], ['Wires and sockets', 'mm'], ['Boards to build on', 'bread'], ['Screws and covers', 'post']];
const P = {}, PINS = {}, BOOK = [];
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const val = (v, u) => v >= 1e6 ? +(v / 1e6).toFixed(2) + '\u00a0M' + u : v >= 1e3 ? +(v / 1e3).toFixed(2) + '\u00a0k' + u : v + '\u00a0' + u;
const tidy = t => t.toLowerCase().replace(/\u00a0/g, ' ').replace(/µ/g, 'u').replace(/ω/g, 'ohm').replace(/(\d)k(\d)/g, '$1.$2k').replace(/(\d) (?=(p|n|u|k|m)?(f|v|a|ohm|h|w|k|m|cm|mm)\b)/g, '$1');
const cut = t => tidy(t).split(/[^a-z0-9.]+/).filter(Boolean);
const part = (id, name, type, own, what, care, more = {}) => P[id] = { id, name, type, own, what, care, use: {}, ...SHAPES[id], ...more };

const WORDS = {
  'LED': 'A small light. Electricity can go through it one way only, so its two legs are different. The long leg is plus and the short leg is minus.',
  'Ground': 'The way back. Electricity leaves the battery or USB cable, goes through a part, and must come back. Without a way back, nothing works. On boards it is marked GND.',
  'Current': 'How much electricity flows, like the amount of water that flows through a pipe. It is measured in milliamperes (mA). A small LED uses 20 mA at most.',
  'Voltage': 'How hard the electricity is pushed, like the pressure in a water pipe. It is measured in volts (V). Too many volts can break a part.',
  'Resistor': 'A part that holds electricity back, like a narrow piece of a water pipe. Its size is given in ohms (Ω). More ohms let less electricity through.',
  'Breadboard': 'A board for building without solder. You push parts and wires into the holes. Metal strips under the holes connect some of them to each other.',
  'Short circuit': 'A shortcut from plus to minus that does not go through a part. Wires and batteries can get very hot, and a fire can start. Unplug the power immediately.',
};
const RESULT = { stop: 'Stop', check: 'Check first', none: 'No problem found' };
