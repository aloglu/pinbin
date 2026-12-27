// The route planner for a breadboard. The agent says which parts there are and what connects to what. The planner chooses the
// places of the parts, the holes, the pins of the board and the order of the wires. Only the server runs it. It works in millimeters, seen from above.
// A layout is { place: { part: { x, y, turn, span } }, wires: [{ slot, net, a, b, k }] }. judge() measures any layout, also one made by hand.
import { BREADS, PITCH, RIGHT, colsOf, hole, onRight } from '../static/js/engine/drawing.js';
import { AIR, SLEEVE, TOUCH } from '../static/js/engine/clearance.js';
import { ROW_AT, legsAt, seatX, shapesAt } from '../static/js/engine/fit.js';

const HOLE = hole, PLAN_R = { link: .62, sleeve: SLEEVE, lead: .4, leg: .3 }; // Half widths: a short bent wire, the black end of a jumper wire, a bare end, a leg
const seg2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; const u = p[0] - a[0] - t * dx, v = p[1] - a[1] - t * dy; return Math.sqrt(u * u + v * v); };
const within = (p, a, b, r) => p[0] > Math.min(a[0], b[0]) - r && p[0] < Math.max(a[0], b[0]) + r && p[1] > Math.min(a[1], b[1]) - r && p[1] < Math.max(a[1], b[1]) + r && seg2(p, a, b) < r; // The box around the line answers most questions at once
const meet = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const segs = (a, b, c, d) => meet(a, b, c, d) ? 0 : Math.min(seg2(a, c, d), seg2(b, c, d), seg2(c, a, b), seg2(d, a, b));
export const edges = o => o.w ? [o.x - o.w, o.x + o.w, o.y - o.h, o.y + o.h] : [Math.min(o.a[0], o.b[0]) - o.r, Math.max(o.a[0], o.b[0]) + o.r, Math.min(o.a[1], o.b[1]) - o.r, Math.max(o.a[1], o.b[1]) + o.r]; // Of a box, or of a round body: left, right, back, front
export const lineGap = (o, a, b) => { { const [x0, x1, y0, y1] = edges(o), d = Math.max(Math.min(a[0], b[0]) - x1, x0 - Math.max(a[0], b[0]), Math.min(a[1], b[1]) - y1, y0 - Math.max(a[1], b[1])); if (d > 12) return d; } if (!o.w) return segs(a, b, o.a, o.b) - o.r; if (Math.abs(a[0] - o.x) < o.w && Math.abs(a[1] - o.y) < o.h) return 0; const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o.x + i * o.w, o.y + j * o.h]); return Math.min(...c.map((q, i) => segs(a, b, q, c[(i + 1) % 4]))); }; // Millimeters from a line to a body. If it is further than 12, a smaller number that is still more than 12 is enough

export function planner(need) {
  const grid = need.grid || BREADS.half, railHas = c => grid.has(c > RIGHT ? c - RIGHT : c);
  const keep = f => { const m = new Map(); return k => { let v = m.get(k); if (v === undefined) m.set(k, v = f(k)); return v; }; }, hole = keep(k => HOLE(k, grid)), once = (f, m = new Map()) => (id, p) => { const k = id + p.x + ',' + p.y + ',' + p.turn + ',' + p.span; let v = m.get(k); if (!v) m.set(k, v = f(id, p)); return v; };
  const parts = need.parts, ids = Object.keys(parts), stage = id => parts[id].stage || 0;
  const legsOf = once((id, p) => legsAt(parts[id], p));
  // A main board that stands in the breadboard. Its pins have names such as U.D4, and each one is the strip of holes where it stands. A wire to a pin goes into a free hole of that strip.
  const main = need.main, MX = main && seatX(parts[main]), rowsOf = main ? need.rows : [];
  const COLS = colsOf(grid).filter(c => c <= (need.most || Infinity)), sameSide = (x, d) => { const s = x > RIGHT ? RIGHT : 0; return s + Math.max(1, Math.min(grid.n, need.most || grid.n, x - s + d)); }, isCol = new Set(COLS), RAIL1 = COLS.find(railHas); // most: use only so many columns from the left
  const stripsOf = p => Object.fromEntries(legsOf(main, p).map(([n, x, y]) => [`U.${n}`, strip(ROW_AT[y] + x)]));
  const inHoles = (id, p) => (id != main || p.x == MX && rowsOf.includes(p.y)) && legsOf(id, p).every(([, x, y]) => isCol.has(x) && ROW_AT[y] && !ROW_AT[y][1]);
  const shapes = once((id, p) => id == main ? shapesAt(parts[id], p).map(o => ({ ...o, own: 1 })) : shapesAt(parts[id], p));
  const gap = (o, p) => o.w ? Math.hypot(Math.max(0, Math.abs(p[0] - o.x) - o.w), Math.max(0, Math.abs(p[1] - o.y) - o.h)) : within(p, o.a, o.b, o.r + 3) ? seg2(p, o.a, o.b) - o.r : 3; // Nobody asks for more than 3 mm
  const apart = (o, q) => o.w && q.w ? Math.hypot(Math.max(0, Math.abs(o.x - q.x) - o.w - q.w), Math.max(0, Math.abs(o.y - q.y) - o.h - q.h)) : o.w ? lineGap(o, q.a, q.b) - q.r : q.w ? lineGap(q, o.a, o.b) - o.r : segs(o.a, o.b, q.a, q.b) - o.r - q.r;
  // A wide main board has only one place. Then the search never even tries a place that the board covers
  const fixed = main && rowsOf.length == 1 && { x: MX, y: rowsOf[0], turn: parts[main].turns[0], span: 0 }, fits = (id, p) => inHoles(id, p) && (!fixed || id == main || clearOf(id, p)[0]);
  const its = keep(() => new Set(Object.values(stripsOf(fixed)))), clearOf = once((id, p) => [legsOf(id, p).every(([, x, y]) => !its().has(strip(ROW_AT[y] + x))) && shapes(id, p).every(o => shapes(main, fixed).every(q => apart(o, q) >= .4))]);
  const strip = keep(k => k[1] == '.' ? k : /\d/.test(k[1]) ? (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1) : k.slice(0, 2) + (onRight(k) ? '*' : '')); // The long lines of two breadboards do not touch. A * is on the right one
  const off = k => k[1] == '.', spotOf = keep(k => need.point(k)); // Where a pin of a loose board is, before the board moves

  function judge(L) { // Everything that is wrong with a layout, and a score. Lower is better.
    const Z = main ? stripsOf(L.place[main]) : {}, pinAt = p => Z[p] || p, netAt = {}; if (main) { for (const n in L.pin) if (need.nets[n]?.pins && !need.nets[n].hub) netAt[L.pin[n]] = n; for (const n in need.nets) if (need.nets[n].hub) need.nets[n].pins.forEach(p => { netAt[p] = n; }); }
    const D = L.desk || {}, at = k => { if (!off(k)) return hole(k); const p = spotOf(k), d = D[k[0]]; return d ? [p[0] + d[0], p[1] + d[1]] : p; }; // desk: how far each loose board moved
    const pathOf = w => { const a = at(w.a), b = at(w.b), d = off(w.a) && D[w.a[0]] || [0, 0], l = need.path?.(w, [a[0] - d[0], a[1] - d[1]], [b[0] - d[0], b[1] - d[1]]); return l ? l.map(p => [p[0] + d[0], p[1] + d[1]]) : [a, b]; }; // The line of the wire as the picture draws it
    const bad = [], legs = [], bodies = [], own = {}, put = (k, net, who) => { const s = strip(k); if (own[s] && own[s][0] != net) bad.push(['joins', s, own[s][1], who]); own[s] ||= [net, who]; };
    for (const id of ids) { const p = L.place[id]; for (const [n, x, y] of legsOf(id, p)) { const k = ROW_AT[y] + x; legs.push([id, k, hole(k)]); put(k, id == main ? netAt[`U.${n}`] || `U.${n}` : parts[id].net[n] || `${id}.${n}`, id); } for (const o of shapes(id, p)) bodies.push([id, o]); }
    if (main) { const its = new Set(Object.values(Z)); for (const [id, k] of legs) if (id != main && its.has(strip(k))) bad.push(['too close', main, id, '']); } // Only wires go into the strips of its pins
    const W = L.wires.map(w => ({ ...w, pts: pathOf(w), st: need.nets[w.net].stage || w.st || 0, ph: need.nets[w.net].kind == 'gnd' ? 0 : need.nets[w.net].kind == 'pow' ? 2 : 1 })); W.forEach((w, i) => { w.i = i; });
    const seen = {}; for (const [id, k] of [...legs, ...W.flatMap(w => [[w.slot, w.a], [w.slot, w.b]])]) { if (seen[k]) bad.push(['same place', k, seen[k], id]); seen[k] = id; }
    for (const w of W) for (const k of [w.a, w.b]) if (!off(k)) put(k, w.net, w.slot);
    const reach = {}; const link = (a, b) => { const f = x => reach[x] === undefined || reach[x] == x ? x : f(reach[x]); reach[f(a)] = f(b); }, root = x => reach[x] === undefined || reach[x] == x ? x : root(reach[x]);
    for (const w of W) link(strip(w.a), strip(w.b)); for (const n in need.nets) if (need.nets[n].hub) need.nets[n].pins.forEach(p => link(pinAt(p), pinAt(need.nets[n].pins[0]))); // The board joins its own GND sockets
     for (const n in need.nets) { const e = [...legs.filter(([id, k]) => own[strip(k)][0] == n).map(l => strip(l[1])), ...(need.nets[n].on || [])]; if (new Set(e.map(root)).size > 1) bad.push(['not joined', n, '', '']); if (need.nets[n].pins && !(main && !need.nets[n].hub ? [L.pin[n]] : need.nets[n].pins).some(p => root(pinAt(p)) == root(e[0]))) bad.push(['no pin', n, '', '']); }
    for (let i = 0; i < bodies.length; i++) { const [id, o] = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) if (bodies[j][0] != id && apart(o, bodies[j][1]) < .4) bad.push(['too close', id, bodies[j][0], '']);
      for (const [q, k, p] of legs) if (q != id && gap(o, p) < PLAN_R.leg) bad.push(['covers', id, k, q]);
      for (const w of W) { for (const k of [w.a, w.b]) if (!off(k) && gap(o, at(k)) < (w.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve - (id == main ? TOUCH : 0))) bad.push(['covers', id, k, w.slot]); if (w.k == 'link' && lineGap(o, w.pts[0], w.pts[1]) < PLAN_R.link) bad.push(['covers', id, 'path', w.slot]); } }
    for (const [id, o] of bodies) if (parts[id].high > AIR) for (const w of W) if (w.k != 'link' && w.pts.some((p, i) => i && lineGap(o, w.pts[i - 1], p) < 1)) bad.push(['over', w.slot, id, '']); // A wire in the air would go through a part that is this high
    for (const w of W) if (w.k == 'link') { const [a, b] = w.pts; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 10.2 * PITCH || onRight(w.a) != onRight(w.b)) bad.push(['too long', w.slot, '', '']);
      for (const [id, k, p] of legs) if (within(p, a, b, PLAN_R.link + PLAN_R.leg)) bad.push(['covers', w.slot, k, id]);
      for (const v of W) if (v != w) { for (const k of [v.a, v.b]) if (!off(k) && within(at(k), a, b, PLAN_R.link + (v.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve))) bad.push(['covers', w.slot, k, v.slot]); if (v.k == 'link' && v.slot > w.slot && segs(a, b, ...v.pts) < 2 * PLAN_R.link) bad.push(['cross', w.slot, v.slot, '']); } }
    const cross = []; for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const p = W[i].pts, q = W[j].pts; let n = 0; for (let a = 1; a < p.length; a++) for (let b = 1; b < q.length; b++) if (meet(p[a - 1], p[a], q[b - 1], q[b])) n++; if (n) cross.push([W[i].slot, W[j].slot, n]); }
    // Order: ground, signals, power, in each stage. A high wire blocks what goes under it later, so the lower thing goes first.
    const near = (w, k) => { if (off(k)) return false; const p = at(k), q = w.pts; for (let i = 1; i < q.length; i++) if (p[0] > Math.min(q[i - 1][0], q[i][0]) - 2.6 && p[0] < Math.max(q[i - 1][0], q[i][0]) + 2.6 && p[1] > Math.min(q[i - 1][1], q[i][1]) - 2.6 && p[1] < Math.max(q[i - 1][1], q[i][1]) + 2.6 && seg2(p, q[i - 1], q[i]) < 2.6) return true; return false; }, blk = W.map(w => W.map(v => w != v && w.st <= v.st && w.k != 'link' && (near(w, v.a) || near(w, v.b)))), blocks = (w, v) => blk[w.i][v.i];
    const order = [], late = []; for (const st of [0, 1]) for (const ph of [0, 1, 2]) { const l = W.filter(w => w.st == st && w.ph == ph); while (l.length) { let b = 0, bn = 1e9; l.forEach((w, i) => { const n = l.filter(v => v != w && blocks(w, v)).length * 10 + (w.k != 'link'); if (n < bn) { bn = n; b = i; } }); order.push(l.splice(b, 1)[0]); } }
    order.forEach((w, i) => order.slice(i + 1).forEach(v => { if (blocks(w, v)) late.push([w.slot, v.slot]); })); for (const w of W) if (w.k != 'link' && !w.st) for (const [id, o] of bodies) if (stage(id)) for (let i = 1; i < w.pts.length; i++) if (lineGap(o, w.pts[i - 1], w.pts[i]) < 1.5) { late.push([w.slot, id]); break; }
    // Your hand comes from the front. No high wire may hang over a knob or a button, or between it and the front edge.
    const hand = []; for (const id of ids) if (parts[id].hand) { const l = shapes(id, L.place[id]).map(edges), x0 = Math.min(...l.map(o => o[0])) - 2, x1 = Math.max(...l.map(o => o[1])) + 2, y0 = Math.min(...l.map(o => o[2])) - 2, z = { x: (x0 + x1) / 2, w: (x1 - x0) / 2, y: (y0 + 80) / 2, h: (80 - y0) / 2 }; for (const w of W) if (w.k != 'link' && w.pts.some((p, i) => i && lineGap(z, w.pts[i - 1], p) <= 0)) hand.push([w.slot, id]); }
    for (const w of W) if (w.k != 'link') for (const [id, o] of bodies) if (parts[id].clear && w.pts.some((p, i) => i && lineGap(o, w.pts[i - 1], p) < parts[id].clear)) hand.push([w.slot, id]);
    const view = need.sight ? W.filter(w => w.k != 'link' && w.pts.some((p, i) => i && lineGap(need.sight(D), w.pts[i - 1], p) <= 0)).map(w => w.slot) : [], tall = W.filter(w => w.k != 'link' && !off(w.a) && !off(w.b)).length; // Wires in front of the screen, and high wires from hole to hole
    if (need.things) for (const o of need.things(D)) for (const w of W) if (w.k != 'link' && w.pts.some((p, i) => i && lineGap(o, w.pts[i - 1], p) <= 0)) hand.push([w.slot, o.id]);
    const len = W.reduce((s, w) => s + w.pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - w.pts[i][0], p[1] - w.pts[i][1]), 0), 0), slant = W.filter(w => w.k == 'link' && Math.abs(w.pts[0][0] - w.pts[1][0]) > .1 && Math.abs(w.pts[0][1] - w.pts[1][1]) > .1).length;
    for (const [a, b, d] of need.apart || []) { const g = Math.min(...shapes(a, L.place[a]).flatMap(o => shapes(b, L.place[b]).map(q => apart(o, q)))); if (g < d) bad.push(['too near', a, b, '']); } // For example a light and a light sensor
    if (need.desk) { const l = need.rooms(D); l.forEach(([n, a], i) => l.slice(i + 1).forEach(([q, b]) => { if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) bad.push(['too close', n, q, '']); })); }
    let tight = 0; for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) if (bodies[i][0] != bodies[j][0]) { const c = Math.max(parts[bodies[i][0]].finger || 1, parts[bodies[j][0]].finger || 1), g = apart(bodies[i][1], bodies[j][1]); if (g < c) tight += (c - g) / c; }
    const crossings = cross.reduce((s, c) => s + c[2], 0);
    return { bad, cross, crossings, late, hand, view, tall, len, slant, tight, order: order.map(w => w.slot), desk: D, score: bad.length * 400 + crossings * 100 + late.length * 70 + hand.length * 180 + view.length * 70 + tall * 30 + W.length * 25 + slant * 6 + tight * 25 + len * .12 };
  }

  // From the choices of the search to wires. Legs of one connection that share a strip need no wire.
  function lay(s) {
    const used = new Set(), byNet = {}, B = [], wires = []; for (const id of ids) { for (const [n, x, y] of legsOf(id, s.place[id])) { const k = ROW_AT[y] + x, net = parts[id].net[n]; used.add(k); if (net) ((byNet[net] ||= {})[strip(k)] ||= []).push([`${id}.${n}`, id]); } B.push(...shapes(id, s.place[id])); }
    const Z = main ? stripsOf(s.place[main]) : {}, c = slot => s.c[slot] ||= { r: 0, d: 0, j: 0, x: 3 }, free = (z, r) => !used.has(z) && B.every(o => gap(o, hole(z)) >= r - (r == PLAN_R.sleeve && o.own ? TOUCH : 0));
    const inStrip = (z, slot, r) => { const rows = z.slice(0, 2) == 'hi' ? 'jihgf' : 'abcde', n = z.slice(2), l = [...rows].map(q => q + n).filter(k => free(k, r)); const k = l[Math.min(c(slot).r, l.length - 1)] || rows[c(slot).r % 5] + n; used.add(k); return k; };
    const inRail = (rail, x) => { for (let d = 0; d < grid.n + 4; d++) for (const q of [x + d, x - d]) if (isCol.has(q) && railHas(q) && !used.has(rail + q)) { used.add(rail + q); return rail + q; } return rail + RAIL1; };
    const col = z => +z.slice(2), feeds = {}, mm = need.wire('U.'), far = (a, b) => onRight(a) != onRight(b) || Math.hypot(...hole(a).map((v, i) => v - hole(b)[i])) > 10.2 * PITCH; // A short bent wire never goes from one breadboard to the other
    const toPin = (slot, p, a, from) => { // The wire from a hole to a pin of the main board. from: the hole that it leaves, or the function that finds one
      if (!main) return { a: a(PLAN_R.sleeve), b: p, k: mm }; const f = c('U ' + slot).f, r = f ? PLAN_R.sleeve : PLAN_R.lead, x = a(r), y = inStrip(Z[p], 'U ' + slot, r); return { a: x, b: y, k: f || far(x, y) ? 'mm' : 'link', pin: p }; };
    for (const n in need.nets) { const N = need.nets[n], comps = Object.entries(byNet[n] || {}).map(([z, l]) => [z, l[0][0], Math.max(...l.map(q => stage(q[1])))]);
      if (N.hub) { const rail = slot => N.hub[N.pins.length > 1 ? c(slot).j % N.hub.length : s.side % N.hub.length];
        for (const [z, slot, st] of comps) { const r = rail(slot), a = inStrip(z, slot, PLAN_R.lead), b = inRail(r, col(z) + c(slot).d); feeds[strip(b)] = 1; wires.push({ slot, net: n, a, b, k: far(a, b) ? 'mm' : 'link', st }); }
        for (const p of N.on || []) { const b = inRail(rail(p), c(p).x); feeds[strip(b)] = 1; wires.push({ slot: p, net: n, a: p, b, k: need.wire(p) }); }
        for (const r of N.hub) if (feeds[r + '*']) { feeds[r] = 1; wires.push({ slot: 'over ' + r, net: n, a: inRail(r, grid.n - 1 + c('over ' + r).d), b: inRail(r, RIGHT + 1 + c('over ' + r).j), k: 'mm' }); } // It brings ground or power to the right breadboard
        let i = 0; for (const r of N.hub) if (feeds[r]) { const p = s.pin[n + i] || N.pins[i], q = main && toPin('in ' + r, p, () => inRail(r, col(Z[p]) + c('in ' + r).d)); wires.push(main ? { ...q, slot: 'in ' + r, net: n, a: q.b, b: q.a } : { slot: 'in ' + r, net: n, a: p, b: inRail(r, c('in ' + r).x), k: mm }); i++; }
      } else { const z = comps.map(q => [q[0], q[1]]); // One wire from piece to piece, then one to the board
        for (let i = 1; i < z.length; i++) { const a = inStrip(z[i - 1][0], z[i - 1][1] + '>', PLAN_R.lead), b = inStrip(z[i][0], z[i][1] + '<', PLAN_R.lead); wires.push({ slot: z[i][1] + '<', net: n, a, b, k: far(a, b) ? 'mm' : 'link' }); }
        if (z.length && !(main && N.pins)) for (const p of N.on || []) wires.push({ slot: p, net: n, a: p, b: inStrip(z[0][0], p, PLAN_R.sleeve), k: need.wire(p) }); // A thing beside the breadboard goes to the parts of its connection. A socket of the main board holds one wire only
        else if (N.pins) for (const p of N.on || []) wires.push({ slot: p, net: n, a: p, ...main ? { b: inStrip(Z[s.pin[n]], p, PLAN_R.sleeve), pin: s.pin[n] } : { b: s.pin[n] }, k: need.both(p) });
        if (N.pins && z.length) wires.push({ slot: n, net: n, ...toPin(n, s.pin[n], r => inStrip(z[s.end % z.length][0], n, r)) }); } }
    return { place: s.place, desk: s.desk, wires, pin: s.pin };
  }

  function search({ seed = 1, runs = 6, steps = 40000, moves = true, log, ms = Infinity } = {}) { // ms: the most time for each run. A slow computer then cools down faster instead of failing
    let q = seed * 7919 + 17; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n), any = l => l[I(l.length)];
    const copy = s => ({ ...s, desk: { ...s.desk }, place: { ...s.place }, pin: { ...s.pin }, c: Object.fromEntries(Object.entries(s.c).map(([k, v]) => [k, { ...v }])) });
    const spot = id => { if (id == main) return rowsOf.length ? { x: MX, y: any(rowsOf), turn: parts[id].turns[0], span: 0 } : null; for (let k = 0; k < 500; k++) { const p = { x: any(COLS), y: 3 + I(12), turn: any(parts[id].turns), span: any(parts[id].spans || [0]) }; if (fits(id, p)) return p; } for (const x of COLS) for (let y = 3; y < 15; y++) for (const turn of parts[id].turns) for (const span of parts[id].spans || [0]) { const p = { x, y, turn, span }; if (fits(id, p)) return p; } return null; };
    const pinNets = Object.keys(need.nets).filter(n => need.nets[n].pins && !need.nets[n].hub), hubs = Object.keys(need.nets).filter(n => need.nets[n].hub && need.nets[n].pins.length > 1);
    let best = null; for (let run = 0; run <= runs; run++) { const last = run == runs, hot = last ? 25 : 160; // The last run starts from the best layout and only makes small changes
      const taken = new Set(); let s = { place: {}, pin: {}, c: {}, side: 0, end: 0, desk: {} }; for (const id of ids) { const p = moves ? spot(id) : { ...need.start[id] }; if (!p) return null; s.place[id] = p; }
      for (const n of pinNets) { const l = need.nets[n].pins.filter(p => !taken.has(p)); taken.add(s.pin[n] = moves ? any(l.length ? l : need.nets[n].pins) : l[0]); } /* If the others took all of its pins, two share one now, and the search parts them */ for (const n of hubs) need.nets[n].pins.forEach((p, i) => { s.pin[n + i] = p; });
      if (last) s = copy(best.state); let L = lay(s), J = judge(L), late = 0; const t0 = Date.now(); for (let t = 0; t < steps && late < 1; t++) { if (ms < Infinity && t % 64 == 63) late = (Date.now() - t0) / ms;
        const T = hot * (1.2 / hot) ** Math.max(t / steps, late), z = copy(s), m = R(); if (m < .05 && need.desk && Object.keys(need.desk).length && moves) { const k = any(Object.keys(need.desk)), [x0, x1, y0, y1] = need.desk[k], o = z.desk[k] || [0, 0], g = (v, a, b) => Math.max(a, Math.min(b, v + 5 * (I(7) - 3))); z.desk[k] = [g(o[0], x0, x1), g(o[1], y0, y1)]; }
        else if (m < .42) { const id = any(ids), p = { ...z.place[id] }; if (id == main) z.place[id] = spot(id); else if (R() < .12) z.place[id] = spot(id); else { if (R() < .6) p.x += any([-3, -2, -1, 1, 2, 3]); if (isCol.has(RIGHT + 1) && R() < .1) p.x += p.x > RIGHT ? -RIGHT : RIGHT; if (R() < .3) p.y += any([-1, 1, -3, 3]); if (R() < .15) p.turn = any(parts[id].turns); if (parts[id].spans && R() < .15) p.span = any(parts[id].spans); if (!fits(id, p)) continue; z.place[id] = p; } }
        else if (m < .47) { const a = any(ids), b = any(ids), p = { ...z.place[a], x: z.place[b].x }, r = { ...z.place[b], x: z.place[a].x }; if (a == b || !fits(a, p) || !fits(b, r)) continue; z.place[a] = p; z.place[b] = r; }
        else if (m < .62) { if (!pinNets.length) continue; const n = any(pinNets), p = any(need.nets[n].pins), o = pinNets.find(k => z.pin[k] == p && k != n); if (o) { if (!need.nets[o].pins.includes(z.pin[n])) continue; z.pin[o] = z.pin[n]; } z.pin[n] = p; }
        else if (m < .66 && hubs.length) { const n = any(hubs), l = need.nets[n].pins, i = I(l.length), j = I(l.length); [z.pin[n + i], z.pin[n + j]] = [z.pin[n + j], z.pin[n + i]]; }
        else if (m < .68) z.side ^= 1; else if (m < .69) z.end++;
        else { const k = any(Object.keys(z.c)); if (!k) continue; const c = z.c[k], w = R(); if (main && k.startsWith('U ') && w < .15) c.f ^= 1; else if (w < .35) c.r = I(5); else if (w < .55) c.d = I(5) - 2; else if (w < .65) c.j ^= 1; else c.x = R() < .5 ? any(COLS) : sameSide(c.x, I(7) - 3); }
        const M = lay(z), K = judge(M); if (K.score <= J.score || R() < Math.exp((J.score - K.score) / T)) { s = z; L = M; J = K; if (!best || J.score < best.judge.score) best = { ...L, judge: J, run, state: copy(s) }; } }
      log?.(run, J.score, J.bad.length, J.crossings); }
    return best;
  }
  return { judge, lay, search, legsOf, shapes, strip, fits, seats: rowsOf.length };
}
