// One part has two mounting drawings. Resolve its electrical facts once, after
// inheritance. Keep both drawings intact so an old build can still be shown.
const sorted = a => [...a].sort();
const key = x => JSON.stringify(x, (_, v) => v && typeof v == 'object' && !Array.isArray(v)
  ? Object.fromEntries(sorted(Object.keys(v)).map(k => [k, v[k]])) : v);
const names = legs => legs.map(l => l[0]);
const pathsAsText = ways => key(sorted(ways.map(w => key(w))));
const groups = gs => sorted(gs.map(g => key({ ...g, pins: sorted(g.pins) })));

export function reconcile(f, s, voltsOf) {
  if (!s.legs || !f) return;
  const bad = new Set(), notes = [];
  // A load may draw the larger current. A source must meet the smaller rating.
  // Do not average values or change the stored record.
  const bound = (field, a, b, pick = Math.min, unit = 'mA') => {
    if (a === undefined || b === undefined || a === b) return a ?? b;
    const value = pick(a, b);
    notes.push(`${field} is ${a} ${unit} in one drawing and ${b} ${unit} in the other. Pinbin used ${value} ${unit}.`);
    return value;
  };
  const compare = (field, a, b, as = key) => {
    if (a !== undefined && b !== undefined && as(a) !== as(b)) bad.add(field);
  };
  const pins = names(s.legs), other = f.legs ? names(f.legs) : Object.keys(f.pin || {});
  if (other.length) compare('leg names', sorted(other), sorted(pins));
  // Both rigid drawings use the same origin and axes. A flexible leg has no fixed span.
  for (const [n, x, y] of f.legs || []) {
    const p = s.legs.find(l => l[0] == n);
    if (p && x !== undefined && x != 'n' && p[1] != 'n') compare('place of ' + n, [x, y], p.slice(1, 3));
  }
  if (f.ways && s.ways && pathsAsText(f.ways) != pathsAsText(s.ways)) {
    // Only match a path when its identity is unambiguous.
    const identity = ({ ma, ...w }) => key(w);
    const paths = f.ways.map(w => {
      const other = s.ways.filter(q => identity(q) == identity(w));
      if (!w.ma || other.length != 1 || !other[0].ma) return w;
      return { ...w, ma: bound('The load at ' + w.from, w.ma, other[0].ma, Math.max) };
    });
    if (new Set(f.ways.map(identity)).size != f.ways.length ||
        key(sorted(paths.map(identity))) != key(sorted(s.ways.map(identity))) ||
        paths.some(w => s.ways.some(q => identity(q) == identity(w) && !!q.ma != !!w.ma))) bad.add('ways');
    else f.ways = s.ways = paths;
  }
  compare('free', f.free, s.free, a => key(sorted(a)));
  for (const k of ['ways', 'free', 'holder']) {
    if (f[k] !== undefined) s[k] ??= f[k];
    if (s[k] !== undefined) f[k] ??= s[k];
  }
  for (const k of ['volts', 'charge', 'chargeMa']) compare('holder.' + k, f.holder?.[k], s.holder?.[k]);
  for (const k of ['needs', 'hears', 'gives', 'sends', 'both', 'io', 'volts', 'same']) if (f[k] !== undefined) s[k] = f[k];
  if (f.mark == 'U' && s.supply) {
    compare('ground pins', f.hubs.GND, s.gndPins, a => key(sorted(a)));
    s.gndPins ??= f.hubs.GND;
    const rails = Object.entries(f.hubs).filter(([k]) => k != 'GND');
    compare('power pins', sorted(rails.flatMap(([, ps]) => ps)), sorted(Object.keys(s.supply)));
    for (const [rail, ps] of rails) {
      let spare = f.spare?.[rail];
      for (const n of ps) {
        const r = s.supply[n];
        if (!r) continue;
        compare(n + ' volts', voltsOf(rail), r.volts);
        r.volts ??= voltsOf(rail);
        spare = bound('The available current at ' + n, spare, r.spare);
      }
      if (spare !== undefined) {
        f.spare = { ...f.spare, [rail]: spare };
        for (const n of ps) if (s.supply[n]) s.supply[n].spare = spare;
      }
    }
    // A legacy solder drawing may omit pin limits. The board still
    // has its documented drive current and analog pin assignments.
    if (!s.pin && f.volts) s.pin = { volts: f.volts, ma: f.pinMax, most: f.most ?? f.volts, measure: f.can.measure };
    if (s.pin) {
      compare('pin volts', f.volts, s.pin.volts);
      f.pinMax = s.pin.ma = bound('The current limit for one pin', f.pinMax, s.pin.ma);
      f.most = s.pin.most = bound('The pin voltage limit', f.most, s.pin.most, Math.min, 'V');
      f.all = s.pin.all = bound('The total pin current limit', f.all, s.pin.all);
      compare('pin groups', f.groups, s.pin.groups, a => key(groups(a)));
      compare('measure', f.can.measure, s.pin.measure, a => key(sorted(a)));
      for (const n in f.num) compare('number of ' + n, f.num[n], s.pin.num?.[n]);
      if (f.num || s.pin.num) f.num = s.pin.num = { ...f.num, ...s.pin.num };
      if (f.groups || s.pin.groups) f.groups = s.pin.groups = f.groups ?? s.pin.groups;
    }
  } else if (f.mark == 'U' || s.supply && other.length) bad.add('main board');
  else {
    const feeds = (f.ways || []).filter(w => w.ma && /^GND$/i.test(w.to));
    if (s.gets) {
      for (const [n, lo, hi] of s.gets) {
        compare('volts at ' + n, f.volts, [lo, hi]);
        if (feeds.length && !feeds.some(w => w.from == n)) bad.add('power leg ' + n);
      }
      if (feeds.length == 1 && s.gets.length == 1 && feeds[0].from == s.gets[0][0]) {
        s.ma = bound('The load at ' + feeds[0].from, feeds[0].ma, s.ma, Math.max);
        f.ways = s.ways = f.ways.map(w => w == feeds[0] ? { ...w, ma: s.ma } : w);
      } else if (feeds.length) {
        compare('power legs', sorted(feeds.map(w => w.from)), sorted(s.gets.map(g => g[0])));
        compare('current', feeds.reduce((m, w) => m + w.ma, 0), s.ma);
      }
      if (s.gets.length == 1) {
        f.volts ??= s.gets[0].slice(1);
        if (!feeds.length && f.legs && s.ma > 0) f.ways = [...f.ways || [], { from: s.gets[0][0], to: 'GND', ma: s.ma, one: 1 }];
      }
      f.gets = s.gets;
      f.over = s.over;
    } else if (f.volts && feeds.length == 1) {
      s.gets = [[feeds[0].from, ...f.volts]];
      s.ma = feeds[0].ma;
      s.returnLeg = feeds[0].to;
    }
  }
  if (notes.length) f.limitCheck = s.limitCheck = notes.join(' ') + ' Check the maker’s sheet before you add power.';
  if (bad.size) f.conflict = s.conflict = 'The two drawings disagree about ' + [...bad].join(', ') + '. Check the part and its sheet before you use it.';
}
