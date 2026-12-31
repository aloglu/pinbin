// No layout and no writes. Use the same active builds, variants and part
// resolver as a plan. The agent translates the idea into candidate part ids.
import { P, holders } from '../static/js/engine/core.js';
import { FIT, PADS, cableOf } from '../static/js/engine/fit.js';
import { applies } from '../static/js/engine/limits.js';
import { readyBread } from '../static/js/engine/project.js';
import { syncBuilds } from '../static/js/projects.js';
import { wrongFit } from './fit-data.js';

export function feasibility(goal, ids, method) {
  syncBuilds();
  const needed = new Map(), stock = [], gaps = [], questions = [], choices = [];
  for (const id of ids) needed.set(id, (needed.get(id) || 0) + 1);
  const available = id => P[id].count ? null : (P[id].owned ?? 0) - holders(id).reduce((n, [, used]) => n + used, 0);
  const inventory = Object.keys(P).filter(id => !P[id].ghost);
  const candidates = inventory.filter(id => !FIT[id]?.conflict && !PADS[id]?.conflict && (available(id) === null || available(id) > 0));
  const boards = candidates.filter(id => FIT[id]?.mark == 'U' || PADS[id]?.supply);
  const bread = candidates.filter(id => readyBread(P[id]) || id == 'bread');
  const perf = candidates.filter(id => PADS[id]?.board);
  const list = a => a.join(', ') || 'none found';
  if (method != 'solder') choices.push('Breadboard, USB power. Change wires easily. Bases: ' + list(bread) + '. Main boards: ' + list(boards.filter(id => FIT[id]?.mark == 'U')));
  if (method != 'breadboard') choices.push('Solder, permanent joints. Bases: ' + list(perf) + '. Main boards on the base: ' + list(boards.filter(id => PADS[id]?.supply)) + '. A board with contacts can also sit beside it.');
  if (method != 'solder' && !bread.length) questions.push('No free breadboard found.');
  if (method != 'breadboard' && !perf.length) questions.push('No free board for solder found.');
  const usb = new Set(inventory.filter(id => FIT[id]?.mark == 'U').map(id => cableOf(FIT[id])));
  const lead = id => ['mm', 'mf', 'ff', 'link', 'usbb'].includes(id) || usb.has(id);
  // The solder planner accepts a wire record without a component drawing.
  // A socket still needs its own drawing to be used as a component.
  const material = id => P[id].type == 'Wires and sockets' && !PADS[id] && !FIT[id] && !lead(id);
  if (!ids.length) {
    const groups = new Map();
    for (const id of inventory) {
      const { type, name } = P[id], f = FIT[id], s = PADS[id];
      if (['Tools', 'Screws and covers'].includes(type)) continue;
      const left = available(id);
      if (left !== null && left < 1) continue;
      const label = id + (name == id ? '' : ' (' + name.split(',')[0] + ')') + (left === null ? '?' : '');
      if (f?.conflict || s?.conflict) gaps.push(id + ' — ' + (f || s).conflict);
      else if (material(id)) {
        if (method != 'breadboard') add('Wire or socket, verify use', label);
      } else if (!f && !s && !bread.includes(id) && !lead(id)) add('No circuit data', label);
      else if (method == 'solder' ? !bread.includes(id) : method != 'breadboard' || !s || f) add(type, label);
    }
    function add(type, label) {
      if (!groups.has(type)) groups.set(type, []);
      groups.get(type).push(label);
    }
    for (const [type, labels] of groups) (type == 'No circuit data' ? gaps : stock).push(type + ': ' + labels.join(', '));
    questions.push('A question mark means the count is unknown. Check the selected records for ratings and warnings.');
  }
  for (const id of ids) if (FIT[id]?.mark == 'U') {
    const cable = cableOf(FIT[id]);
    if (!needed.has(cable)) needed.set(cable, 1);
  }
  const selected = [...needed.keys()];
  const parts = selected.map(id => ({ f: FIT[id] || PADS[id] })).filter(o => o.f);
  if (needed.size && method == 'breadboard' && !parts.some(o => o.f.mark == 'U')) gaps.push('Choose a main board for the breadboard.');
  if (needed.size && method != 'solder' && !selected.some(id => bread.includes(id))) questions.push('Choose a breadboard and check its size.');
  if (needed.size && method != 'breadboard' && !selected.some(id => perf.includes(id))) questions.push('Choose a base for solder and check its size.');
  if (method == 'solder' && selected.some(id => FIT[id] && !PADS[id]) &&
      !selected.some(id => PADS[id]?.legs || PADS[id]?.row)) {
    gaps.push('All selected parts sit beside the board. Choose a part to solder on it, such as a row of contacts, or use a breadboard.');
  }
  const main = ids.length ? selected.find(id => FIT[id]?.mark == 'U' || PADS[id]?.supply) : undefined;
  const volts = FIT[main]?.volts ?? PADS[main]?.pin?.volts;
  for (const id of selected) {
    const p = P[id], want = needed.get(id);
    if (!Object.hasOwn(P, id) || p.ghost) { gaps.push(id + ' has no record.'); continue; }
    const free = available(id), used = holders(id), f = FIT[id], s = PADS[id], options = [];
    const left = free === null ? 'not counted' : free + ' free of ' + p.owned;
    if (want && free !== null && free < want) gaps.push(id + ' is short by ' + (want - free) + '.');
    if (free === null) questions.push(id + ' needs a count.');
    if (p.unsure) questions.push(id + ' has details to verify.');
    for (const c of p.check || []) questions.push(id + ' — ' + c.title + '. ' + c.say);
    for (const c of p.fit?.checks || []) if (c[0] == 'check' && applies(c[4], parts, '')) questions.push(id + ' — ' + c[1] + '. ' + c[2]);
    const errors = p.fit ? wrongFit(id, p.fit) : [];
    if (errors.length) gaps.push(...errors);
    const base = readyBread(p) || id == 'bread', cable = lead(id) || p.fit?.amps;
    if (material(id)) {
      options.push('solder as hookup wire only');
      questions.push(id + ' — Confirm that this is hookup wire.' + (p.fit?.amps ? '' : ' Its current rating is unknown.') + ' A socket needs circuit data.');
    }
    if (base || f || cable && !s && !p.fit?.amps) options.push('breadboard');
    if (s || cable && !material(id)) options.push('solder');
    else if (f) options.push('solder beside the board');
    if (!options.length) gaps.push(id + ' has no circuit data. Read its sheet and add fit before planning with it.');
    else if (method != 'both' && !options.some(o => o.startsWith(method))) gaps.push(id + ' has no ' + method + ' fit.');
    if (s?.power && method != 'solder') questions.push(id + ' needs a solder plan with a checked battery path. Breadboards use USB.');
    if ((f?.legs || s?.legs) && !f?.board && f?.mark != 'U' && !s?.supply && !s?.gets && !(f?.ways || s?.ways)?.length) questions.push(id + ' has legs but no electrical limits.');
    const limit = f || s;
    if (limit?.limitCheck) questions.push(id + ' — ' + limit.limitCheck);
    if (volts && limit?.needs && limit.needs != volts) gaps.push(id + ' needs a ' + limit.needs + ' V main board. ' + main + ' uses ' + volts + ' V signals.');
    if (volts && (Array.isArray(limit?.volts) && limit.volts[0] > volts || s?.gets?.some(g => g[1] > volts))) questions.push(id + ' needs a higher supply. Check both signal directions and the voltage at every pin.');
    stock.push(id + ' | ' + p.name + (want ? ' | need ' + want : '') + ' | ' + left +
      (used.length ? ' (in ' + used.map(([n]) => n).join(', ') + ')' : '') + (p.ord ? ' | ordered ' + p.ord : '') + ' | ' + list(options));
  }
  const section = (name, rows) => [name, ...rows.map(t => '- ' + t)];
  return ['Goal: ' + goal, !ids.length ? 'Inventory only. Choose parts for the idea and repeat with ids.' :
    gaps.length ? 'Resolve these gaps before design.' : 'No known shortage in the list. This is only a parts check. Resolve open questions before design.',
    ...section('Missing or conflicting', gaps), ...section('Check first', questions),
    ...section('Choices to discuss', choices),
    'Confirm the size, controls and power with the person. Offer a smaller version or other parts before a purchase.',
    ...section('Parts', stock), 'Check sources, exact wire counts, fit, power, signal levels and the final program in a trial plan. Pinbin does not compile programs.'].join('\n');
}
