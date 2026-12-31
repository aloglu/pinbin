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
  const bad = new Set();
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
  compare('ways', f.ways, s.ways, pathsAsText);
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
    for (const [rail, ps] of rails) for (const n of ps) {
      const r = s.supply[n];
      if (!r) continue;
      compare(n + ' volts', voltsOf(rail), r.volts);
      compare(n + ' current', f.spare?.[rail], r.spare);
      if (r.spare !== undefined) f.spare = { ...f.spare, [rail]: r.spare };
      else if (f.spare?.[rail] !== undefined) s.supply[n] = { ...r, spare: f.spare[rail] };
    }
    if (s.pin) {
      compare('pin volts', f.volts, s.pin.volts);
      compare('pin current', f.pinMax, s.pin.ma);
      compare('pin limit', f.most, s.pin.most);
      compare('total pin current', f.all, s.pin.all);
      compare('pin groups', f.groups, s.pin.groups, a => key(groups(a)));
      compare('measure', f.can.measure, s.pin.measure, a => key(sorted(a)));
      for (const n in f.num) compare('number of ' + n, f.num[n], s.pin.num?.[n]);
      if (f.num || s.pin.num) f.num = s.pin.num = { ...f.num, ...s.pin.num };
      for (const k of ['most', 'groups', 'all']) if (f[k] !== undefined || s.pin[k] !== undefined) f[k] = s.pin[k] = f[k] ?? s.pin[k];
    }
  } else if (f.mark == 'U' || s.supply && other.length) bad.add('main board');
  else {
    const feeds = (f.ways || []).filter(w => w.ma && /^GND$/i.test(w.to));
    if (s.gets) {
      for (const [n, lo, hi] of s.gets) {
        compare('volts at ' + n, f.volts, [lo, hi]);
        if (feeds.length && !feeds.some(w => w.from == n)) bad.add('power leg ' + n);
      }
      if (feeds.length) compare('current', feeds.reduce((m, w) => m + w.ma, 0), s.ma);
      if (s.gets.length == 1) {
        f.volts ??= s.gets[0].slice(1);
        if (!feeds.length && f.legs) f.ways = [...f.ways || [], { from: s.gets[0][0], to: 'GND', ma: s.ma, one: 1 }];
      }
      f.gets = s.gets;
      f.over = s.over;
    } else if (f.volts && feeds.length == 1) {
      s.gets = [[feeds[0].from, ...f.volts]];
      s.ma = feeds[0].ma;
      s.returnLeg = feeds[0].to;
    }
  }
  if (bad.size) f.conflict = s.conflict = 'The two drawings disagree about ' + [...bad].join(', ') + '. Check the part and its sheet before you use it.';
}
