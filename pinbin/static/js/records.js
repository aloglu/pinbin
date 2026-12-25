// The records of the workshop, as the server has them. P holds the parts, BUY the list To Buy, PROJECT the projects, DRAFTS the changes that wait for a yes, and BUILD what the person built or is building.
import { P, cut } from './engine/core.js';
import { SHAPES } from './engine/shapes.js';
import { unmarked } from './markdown.js';

export const AFTER = []; // Later files add what must follow after new records
export const BUY = {}, BUILD = {}, PROJECT = {}, DRAFTS = {};
const INDEX = []; // INDEX: the words of each part, for the search
export let VERSION = -1;

export function take(now) {
  VERSION = now.version;
  for (const l of [P, BUY, PROJECT, DRAFTS, BUILD]) for (const k of Object.getOwnPropertyNames(l)) delete l[k]; // Also the hidden parts of a draft
  for (const r of now.buy) BUY[r.id] = r;
  for (const r of now.project) PROJECT[r.id] = r;
  for (const r of now.draft || []) DRAFTS[r.id] = r;
  for (const r of now.build) BUILD[r.id] = r;
  for (const r of now.part) P[r.id] = partOf(r);
  INDEX.length = 0;
  for (const p of Object.values(P)) INDEX.push(wordsOf(p));
  AFTER.forEach(f => f());
}

// A record says what the part is. The drawing says how it looks.
export function partOf(r) {
  const look = r.look || r.id;
  return { ...SHAPES[look], ...r, look: SHAPES[look] ? look : '', what: r.what || '', care: r.care || '', own: r.owned, ord: sum(Object.values(BUY).filter(b => b.part == r.id && b.state == 'ordered')) };
}

// ---- Counting. A row of To Buy is 'buy', then 'ordered', then 'arrived'.
export const onList = () => Object.values(BUY).filter(b => b.state != 'arrived' && P[b.part]);
export const waiting = (id, state) => onList().filter(b => b.part == id && b.state == state);
const sum = l => l.reduce((a, b) => a + b.want, 0);
export const orderOf = b => b.order || 'Ordered';

export function countSay(p) {
  const has = p.count ? 'Not counted' : (p.owned ? `${p.owned} owned` : ''), ordered = sum(waiting(p.id, 'ordered'));
  if (has) return has;
  return ordered ? `${ordered} ordered` : waiting(p.id, 'buy').length ? 'To buy' : 'None';
}

// ---- Search. Each word must start a word of the part. A hit in the name counts most.
const FIELDS = [['name', 8], ['more', 6], ['type', 4], ['place', 4], ['say', 1]];
const wordsOf = p => ({
  id: p.id, name: cut(p.name), more: cut(p.model || ''), type: cut(p.type), place: cut(p.place || ''),
  say: cut([p.what.replace(/\[\[([^\]|]+\|)?|\]\]/g, ''), unmarked(p.note || '')].join(' ')),
});

export function search(q, index = INDEX) {
  const need = cut(q), hits = [];
  for (const e of index) {
    let score = 0;
    for (const w of need) {
      const f = FIELDS.find(([k]) => e[k].some(t => t.startsWith(w)));
      if (!f) { score = 0; break; }
      score += f[1] + (e[f[0]].includes(w) ? 1 : 0);
    }
    if (score) hits.push([score, e.id]);
  }
  return hits.sort((a, b) => b[0] - a[0]).map(h => h[1]);
}

const ORDER = new Intl.Collator('en', { numeric: true }).compare; // Much faster than localeCompare, which makes a new one for every pair
export const byName = (a, b) => ORDER(a.name, b.name);
// What a thing is called: “LED” for “Red LED, 5 mm”, and “resistor” for “Box of resistors, 600 pieces”
const nounOf = p => p.name.split(',')[0].trim().split(/\s+/).at(-1).toLowerCase().replace(/s$/, '');
export function similarTo(p, all) { // The same kind of thing first. A small group shows the rest too. A large one mixes too many things: a meter and a brush are both tools
  const group = all.filter(x => x.type == p.type && x.id != p.id).sort(byName), is = x => nounOf(x) == nounOf(p);
  return [...group.filter(is), ...group.length > 8 ? [] : group.filter(x => !is(x))];
}
export const places = () => [...new Set(Object.values(P).map(p => p.place).filter(Boolean))].sort(ORDER);

// ---- What a change did, in words
export const FIELD = {
  name: 'Name', type: 'Group', model: 'Model', what: 'Description', care: 'Advice', check: 'Warning', unsure: 'Not checked', facts: 'Facts', pins: 'Pins', src: 'Sources',
  look: 'Drawing', photo: 'Photo', place: 'Place', note: 'Note', count: 'Count in words', part: 'Part', want: 'Number to buy', state: 'State', order: 'Order', link: 'Shop page', price: 'Price',
  project: 'Project', variant: 'Variant', done: 'Steps', wires: 'Wire colours', fit: 'Legs and limits', say: 'Reason', actions: 'Changes', show: 'Project', parts: 'Changed parts',
  goal: 'Goal', about: 'About', board: 'Board', with: 'Parts', nets: 'Connections', apart: 'Distances', screen: 'Text on the screen', stages: 'First try', help: 'Help', checks: 'Checks', code: 'Program', plan: 'Layout',
  solder: 'Parts to solder', wiring: 'What each wire does', tests: 'Beep tests', variants: 'Variants', wire: 'Wire', sources: 'Sources', trial: 'Earlier try', archived: 'Archive',
};
const STATE = { buy: 'To buy', ordered: 'Ordered', arrived: 'Arrived', building: 'Started', built: 'Built', apart: 'Taken apart' };

export function didSay(d) {
  if (d.do == 'count') return `${d.was} → ${d.now} owned`;
  if (d.do != 'edit') return { create: { buy: 'On the To Buy list', build: 'Started' }[d.kind] || 'Added to Pinbin', remove: 'Removed', restore: 'Brought back' }[d.do];
  const short = v => typeof v == 'number' || typeof v == 'string' && v.length < 40, say = (k, v) => k == 'state' ? STATE[v] : k == 'note' && v ? unmarked(v) : v;
  return Object.entries(d.set).map(([k, [was, now]]) =>
    now === null ? `${FIELD[k]} cleared` : !short(now) ? `${FIELD[k]} changed` : was !== null && short(was) && k != 'state' ? `${FIELD[k]}: ${say(k, was)} → ${say(k, now)}` : k == 'state' ? say(k, now) : `${FIELD[k]}: ${say(k, now)}`).join(', ');
}
