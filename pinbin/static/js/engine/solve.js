// Shared electrical network solver for breadboards and boards for solder. No part or project is named here.
// Finds the voltage at every connected node and the current through resistors, lights, diodes and loads.
export const SHUT = 1e8, CLEAR = 1e-4, ENDLESS = 5000; // Ω, Ω and mA. More than ENDLESS through a v-part means no resistor is on the way

// The switch and button combinations that can be closed at the same time. Up to 8 press contacts: all combinations. Above 8: alone, in pairs, and all together (partial = true).
export function choices(ways) {
  const parts = [...new Set(ways.filter(w => w.at).map(w => w.o))], press = ways.filter(w => w.press);
  let l = [[]];
  for (const o of parts) l = l.flatMap(c => [c, ...[...new Set(ways.filter(w => w.o == o && w.at).map(w => w.at))].map(at => [...c, ...ways.filter(w => w.o == o && w.at == at)])]);
  const partial = press.length > 8, sets = [[]];
  if (!partial) for (const w of press) sets.push(...sets.map(s => [...s, w]));
  else {
    for (let i = 0; i < press.length; i++) { sets.push([press[i]]); for (let j = i + 1; j < press.length; j++) sets.push([press[i], press[j]]); }
    sets.push([...press]);
  }
  const out = l.flatMap(c => sets.map(s => [...c, ...s])).sort((a, b) => a.length - b.length);
  out.partial = partial;
  return out;
}

// Group ways that can affect each other: ways sharing a non-fixed node or belonging to the same multi-position switch stay together.
export function splitWays(ways, fixedNets) {
  const fix = new Set(fixedNets), up = {}, root = x => up[x] === undefined ? x : (up[x] = root(up[x])), join = (a, b) => { a = root(a); b = root(b); if (a != b) up[a] = b; };
  const byNet = {}, byAt = {};
  ways.forEach((w, i) => {
    if (w.at) { if (byAt[w.o.id] !== undefined) join(i, byAt[w.o.id]); else byAt[w.o.id] = i; }
    for (const n of [w.a, w.b]) if (!fix.has(n)) { if (byNet[n] !== undefined) join(i, byNet[n]); else byNet[n] = i; }
  });
  const groups = {};
  ways.forEach((w, i) => (groups[root(i)] ||= []).push(w));
  return Object.values(groups);
}

// The voltage of every connection when these contacts are closed. ohm: 0 acts as a direct wire.
export function solve(closed, joined, fixed, ohms) {
  const up = {}, root = n => up[n] === undefined ? n : root(up[n]), join = (a, b) => { a = root(a); b = root(b); if (a != b) up[a] = b; };
  for (const [a, b] of [...joined, ...closed.map(w => [w.a, w.b]), ...ohms.filter(w => w.ohm === 0).map(w => [w.a, w.b])]) join(a, b);
  const at = {}, clash = []; for (const s of fixed(root)) { const r = root(s.net), was = at[r]; if (was && was.kind != s.kind) clash.push([was, s]); at[r] ||= s; }
  const l = ohms.filter(w => w.ohm > 0).map(w => ({ ...w, x: root(w.a), y: root(w.b) })).filter(w => w.x != w.y), v = Object.fromEntries(Object.entries(at).map(([r, s]) => [r, s.v])), free = [], reach = Object.keys(at);
  for (const r of reach) for (const w of l) for (const [p, q] of [[w.x, w.y], [w.y, w.x]]) if (p == r && !reach.includes(q)) { reach.push(q); free.push(q); }
  const m = free.map((n, i) => { const row = Array(free.length + 1).fill(0); for (const w of l) for (const [p, q] of [[w.x, w.y], [w.y, w.x]]) if (p == n) { row[i] += 1 / w.ohm; if (w.drop) row[free.length] += (p == w.x ? 1 : -1) * w.drop / w.ohm; if (at[q]) row[free.length] += at[q].v / w.ohm; else row[free.indexOf(q)] -= 1 / w.ohm; } return row; }); // What comes in goes out again
  for (let i = 0; i < free.length; i++) for (let j = 0; j < free.length; j++) if (j != i) { const f = m[j][i] / m[i][i]; for (let k = i; k <= free.length; k++) m[j][k] -= f * m[i][k]; }
  free.forEach((n, i) => { v[n] = m[i][free.length] / m[i][i]; });
  return { closed, clash, root, of: n => v[root(n)], held: n => at[root(n)], out: n => l.reduce((s, w) => s + (w.x == root(n) ? v[w.x] - v[w.y] - (w.drop || 0) : w.y == root(n) ? v[w.y] - v[w.x] + (w.drop || 0) : 0) / w.ohm, 0) || 0 };
}

// The same with lights, diodes and loads. A light that is off lets almost nothing through. A light that is on takes its volts away and holds nothing back, so only a resistor limits the current.
// A load, such as a motor, takes its mA at the volts that it gets.
export function lit(closed, joined, fixed, ohms, soft) {
  const on = new Set(), load = new Map(), at = () => solve(closed, joined, fixed, [...ohms, ...soft.map(w => ({ ...w, ohm: load.get(w) ?? (on.has(w) ? CLEAR : SHUT), drop: on.has(w) ? w.v : 0 }))]);
  let s = at();
  const across = w => (s.of(w.a) ?? 0) - (s.of(w.b) ?? 0);
  const settle = () => { for (let i = 0; i < 999; i++) { const next = soft.find(w => w.v && (on.has(w) ? across(w) < w.v - 1e-9 : across(w) > w.v + 1e-9)); if (!next) return; if (!on.delete(next)) on.add(next); s = at(); } };
  settle();
  for (const w of soft) if (!w.v) { const u = across(w); if (w.one ? u > .01 : Math.abs(u) > .01) load.set(w, Math.abs(u) / w.ma * 1000); }
  s = at(); settle();
  return { ...s, through: w => on.has(w) ? (across(w) - w.v) / CLEAR * 1000 : load.has(w) ? Math.abs(across(w)) / load.get(w) * 1000 : 0, across };
}
