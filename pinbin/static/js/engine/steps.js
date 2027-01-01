// The steps that every project has, and how a step is written.
import { slug } from './core.js';

// Build marks use at most 80 characters. Keep the end, including any part number.
export function stepTitle(t) {
  if (slug(t).length <= 80) return t;
  const chars = Array.from(t), tail = chars.slice(-28).join('').replace(/^\S+\s+/, '') || chars.slice(-28).join('');
  let n = 50;
  while (slug(chars.slice(0, n).join('') + ' … ' + tail).length > 80) n--;
  return chars.slice(0, n).join('').replace(/\s+\S*$/, '') + ' … ' + tail;
}
export const act = (t, b, on = [], o = {}) => ({ t: stepTitle(t), b, on, ...o });
export const OFF = 'Unplug immediately.', APART = short => [['No beep', 'ok', 'They do not touch.'], short ? ['One short beep', 'ok', 'The parts only fill up.'] : ['One short beep', '', 'Try again. It must stay silent.'], ['Keeps beeping', 'stop', 'They touch. Do not add power.'], ['On and off', 'stop', 'Something is loose. Find it.']];
export const meterStep = () => act('Test the meter', 'Turn the dial of your meter to the sound symbol. Touch its two metal tips together.', [], { res: [['No beep', '', 'Black goes into COM, red into VΩ.'], ['Keeps beeping', 'ok', 'The meter works.'], ['On and off', '', 'Press harder, or change its battery.']] });
export const place = (t, b, id, pts, o = {}) => act(t, b, [id], { pts, lift: [id], ...o }); // The picture holds the part above its holes

// A signal pin can supply a part. Follow the receiving leg in the active
// circuit. Leave wire ids, colors, labels and saved routing unchanged.
export function feedNets(parts, net) {
  const feeds = new Set();
  for (const o of parts) {
    const legs = o.f.gets?.map(([leg]) => leg) || (o.f.ways || [])
      .filter(w => w.ma > 0 && (w.one || net(o, w.to) == 'GND')).map(w => w.from);
    for (const leg of legs) {
      const n = net(o, leg);
      if (n && n != 'GND' && !o.f.gives?.includes(leg)) feeds.add(n);
    }
  }
  return feeds;
}

// The project supplies explicit titles in solder, tests and stages[].try.
// Keep this information out of the plan and the step data sent to the page.
const explicit = new WeakSet();
export function projectStep(step) {
  explicit.add(step);
  return step;
}

// Reserve every existing mark before numbering a new step or fixing a collision.
export function withExtraSteps(groups, added) {
  const claimed = new Set();
  const steps = groups.flatMap(([, list]) => list).filter(s => !added.includes(s));
  const used = new Set(steps.map(s => slug(s.t)));
  const conflicts = [];
  // Leave two explicit titles for the agent to correct. Give a wire priority
  // over other generated titles so its mark stays with the same connection.
  for (const s of steps.filter(s => explicit.has(s))) claimed.add(slug(s.t));
  for (const s of steps.filter(s => !explicit.has(s)).sort((a, b) => Number(!!b.wire) - Number(!!a.wire))) {
    const key = slug(s.t);
    if (claimed.has(key)) conflicts.push(s);
    claimed.add(key);
  }
  for (const s of conflicts) {
    if (s.lift) s.t = stepTitle(s.t + ' in place');
    else if (s.wire) s.t = stepTitle(s.t + ' wire');
  }
  for (const s of [...conflicts, ...added]) {
    const base = s.t;
    let i = 1;
    while (used.has(slug(s.t))) s.t = stepTitle(base + ' ' + ++i);
    used.add(slug(s.t));
  }
  return groups;
}
