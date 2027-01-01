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

// A saved build uses the title as its key. Only new steps can take a suffix.
export function withExtraSteps(groups, added) {
  const used = new Set(groups.flatMap(([, steps]) => steps.filter(s => !added.includes(s)).map(s => slug(s.t))));
  for (const s of added) {
    const base = s.t;
    let i = 1;
    while (used.has(slug(s.t))) s.t = stepTitle(base + ' ' + ++i);
    used.add(slug(s.t));
  }
  return groups;
}
