// The route planner for a breadboard. The agent says which parts there are and what connects to what. The planner chooses the
// places of the parts, the holes, the pins of the board and the order of the wires. Only the server runs it. It works in millimeters, seen from above.
// A layout is { place: { part: { x, y, turn, span } }, wires: [{ slot, net, a, b, k }] }. judge() measures any layout, also one made by hand.
import { BREADS, PITCH, RIGHT, colsOf, hole, onRight } from '../static/js/engine/drawing.js';
import { AIR, SLEEVE, TOUCH } from '../static/js/engine/clearance.js';
import { ROW_AT, legsAt, seatX, shapesAt } from '../static/js/engine/fit.js';

// A neater route can never compensate for a blocked hole or a short.
export const betterLayout = (a, b) => !b || (!a.bad.length != !b.bad.length ? !a.bad.length : a.score < b.score);

const HOLE = hole, PLAN_R = { link: .62, sleeve: SLEEVE, lead: .4, leg: .3 }; // Half widths: a short bent wire, the black end of a jumper wire, a bare end, a leg
const seg2Sq = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0, u = px - ax - t * dx, v = py - ay - t * dy; return u * u + v * v; };
const seg2 = (p, a, b) => Math.sqrt(seg2Sq(p[0], p[1], a[0], a[1], b[0], b[1]));
const within = (p, a, b, r) => {
  const px = p[0], py = p[1], ax = a[0], ay = a[1], bx = b[0], by = b[1];
  return px > (ax < bx ? ax : bx) - r && px < (ax > bx ? ax : bx) + r && py > (ay < by ? ay : by) - r && py < (ay > by ? ay : by) + r && seg2Sq(px, py, ax, ay, bx, by) < r * r;
}; // The box around the line answers most questions at once
const meetXY = (ax, ay, bx, by, cx, cy, dx, dy) => ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) * ((bx - ax) * (dy - ay) - (by - ay) * (dx - ax)) < 0 && ((dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)) * ((dx - cx) * (by - cy) - (dy - cy) * (bx - cx)) < 0;
const meet = (a, b, c, d) => meetXY(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]);
const segsXY = (ax, ay, bx, by, cx, cy, dx, dy) => meetXY(ax, ay, bx, by, cx, cy, dx, dy) ? 0 : Math.sqrt(Math.min(seg2Sq(ax, ay, cx, cy, dx, dy), seg2Sq(bx, by, cx, cy, dx, dy), seg2Sq(cx, cy, ax, ay, bx, by), seg2Sq(dx, dy, ax, ay, bx, by)));
const segs = (a, b, c, d) => segsXY(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]);
export const edges = o => o.w ? [o.x - o.w, o.x + o.w, o.y - o.h, o.y + o.h] : [Math.min(o.a[0], o.b[0]) - o.r, Math.max(o.a[0], o.b[0]) + o.r, Math.min(o.a[1], o.b[1]) - o.r, Math.max(o.a[1], o.b[1]) + o.r]; // Of a box, or of a round body: left, right, back, front
export const lineGap = (o, a, b) => {
  const ax = a[0], ay = a[1], bx = b[0], by = b[1], minX = ax < bx ? ax : bx, maxX = ax > bx ? ax : bx, minY = ay < by ? ay : by, maxY = ay > by ? ay : by;
  if (o.w) {
    const x0 = o.x - o.w, x1 = o.x + o.w, y0 = o.y - o.h, y1 = o.y + o.h;
    const d = Math.max(minX - x1, x0 - maxX, minY - y1, y0 - maxY);
    if (d > 12) return d;
    if (Math.abs(ax - o.x) < o.w && Math.abs(ay - o.y) < o.h) return 0;
    return Math.min(segsXY(ax, ay, bx, by, x0, y0, x1, y0), segsXY(ax, ay, bx, by, x1, y0, x1, y1), segsXY(ax, ay, bx, by, x1, y1, x0, y1), segsXY(ax, ay, bx, by, x0, y1, x0, y0));
  }
  const oa = o.a, ob = o.b, r = o.r;
  const x0 = (oa[0] < ob[0] ? oa[0] : ob[0]) - r, x1 = (oa[0] > ob[0] ? oa[0] : ob[0]) + r, y0 = (oa[1] < ob[1] ? oa[1] : ob[1]) - r, y1 = (oa[1] > ob[1] ? oa[1] : ob[1]) + r;
  const d = Math.max(minX - x1, x0 - maxX, minY - y1, y0 - maxY);
  if (d > 12) return d;
  return segsXY(ax, ay, bx, by, oa[0], oa[1], ob[0], ob[1]) - r;
}; // Millimeters from a line to a body. If it is further than 12, a smaller number that is still more than 12 is enough
const nearWire = (w, p) => {
  const px = p[0], py = p[1];
  if (px <= w.x0 - 2.6 || px >= w.x1 + 2.6 || py <= w.y0 - 2.6 || py >= w.y1 + 2.6) return false;
  const q = w.pts;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], ax = a[0], ay = a[1], bx = b[0], by = b[1];
    if (px > (ax < bx ? ax : bx) - 2.6 && px < (ax > bx ? ax : bx) + 2.6 && py > (ay < by ? ay : by) - 2.6 && py < (ay > by ? ay : by) + 2.6 && seg2Sq(px, py, ax, ay, bx, by) < 6.76) return true;
  }
  return false;
};

export function planner(need) {
  const grid = need.grid || BREADS.half, railHas = c => grid.has(c > RIGHT ? c - RIGHT : c);
  const keep = f => { const m = new Map(); return k => { let v = m.get(k); if (v === undefined) m.set(k, v = f(k)); return v; }; };
  const hole = keep(k => HOLE(k, grid));
  const parts = need.parts, ids = Object.keys(parts), stage = id => parts[id].stage || 0;
  const once = f => {
    const byId = Object.fromEntries(ids.map(id => [id, new Map()]));
    return (id, p) => {
      const m = byId[id], k = (p.x << 12) | (p.y << 7) | (p.turn << 4) | p.span;
      let v = m.get(k); if (v === undefined) m.set(k, v = f(id, p)); return v;
    };
  };
  const legsOf = once((id, p) => legsAt(parts[id], p));
  // Precompute [id, holeName, holeCoords, stripName, netOrNull] for every part placement
  const strip = keep(k => k[1] == '.' ? k : /\d/.test(k[1]) ? (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1) : k.slice(0, 2) + (onRight(k) ? '*' : '')); // The long lines of two breadboards do not touch. A * is on the right one
  const stripHoles = keep(z => { const rows = z.slice(0, 2) == 'hi' ? 'jihgf' : 'abcde', n = z.slice(2); return [rows[0] + n, rows[1] + n, rows[2] + n, rows[3] + n, rows[4] + n]; });
  // A main board that stands in the breadboard. Its pins have names such as U.D4, and each one is the strip of holes where it stands. A wire to a pin goes into a free hole of that strip.
  const main = need.main, MX = main && seatX(parts[main]), rowsOf = main ? need.rows : [];
  const COLS = colsOf(grid).filter(c => c <= (need.most || Infinity)), sameSide = (x, d) => { const s = x > RIGHT ? RIGHT : 0; return s + Math.max(1, Math.min(grid.n, need.most || grid.n, x - s + d)); }, isCol = new Set(COLS), RAIL1 = COLS.find(railHas); // most: use only so many columns from the left
  const stripsOf = p => Object.fromEntries(legsOf(main, p).map(([n, x, y]) => [`U.${n}`, strip(ROW_AT[y] + x)]));
  const inHoles = (id, p) => (id != main || p.x == MX && rowsOf.includes(p.y)) && legsOf(id, p).every(([, x, y]) => isCol.has(x) && ROW_AT[y] && !ROW_AT[y][1]);
  const shapes = once((id, p) => id == main ? shapesAt(parts[id], p).map(o => ({ ...o, own: 1 })) : shapesAt(parts[id], p));
  const placedLegs = once((id, p) => legsOf(id, p).map(([n, x, y]) => { const k = ROW_AT[y] + x; return [n, k, hole(k), strip(k)]; }));
  const off = k => k[1] == '.', spotOf = keep(k => need.point(k)); // Where a pin of a loose board is, before the board moves
  const isRight = grid.two ? keep(onRight) : () => false;
  const railMap = {}; for (const r of ['tn', 'tp', 'bn', 'bp']) { const m = {}; for (const q of COLS) if (railHas(q)) m[q] = r + q; railMap[r] = m; }
  const netNames = Object.keys(need.nets);
  const gap = (o, p) => {
    if (o.w) {
      const dx = Math.abs(p[0] - o.x) - o.w, dy = Math.abs(p[1] - o.y) - o.h;
      return dx > 0 ? (dy > 0 ? Math.sqrt(dx * dx + dy * dy) : dx) : (dy > 0 ? dy : 0);
    }
    return within(p, o.a, o.b, o.r + 3) ? seg2(p, o.a, o.b) - o.r : 3;
  }; // Nobody asks for more than 3 mm
  const apart = (o, q) => {
    if (o.w && q.w) {
      const dx = Math.abs(o.x - q.x) - o.w - q.w, dy = Math.abs(o.y - q.y) - o.h - q.h;
      return dx > 0 ? (dy > 0 ? Math.sqrt(dx * dx + dy * dy) : dx) : (dy > 0 ? dy : 0);
    }
    return o.w ? lineGap(o, q.a, q.b) - q.r : q.w ? lineGap(q, o.a, o.b) - o.r : segs(o.a, o.b, q.a, q.b) - o.r - q.r;
  };
  // A wide main board has only one place. Then the search never even tries a place that the board covers. Even when a main board can shift rows, strips that it occupies in every valid row stay off-limits to other parts.
  const fixed = main && rowsOf.length == 1 && { x: MX, y: rowsOf[0], turn: parts[main].turns[0], span: 0 };
  const its = keep(() => { const sets = rowsOf.map(y => new Set(Object.values(stripsOf({ x: MX, y, turn: parts[main].turns[0], span: 0 })))); return new Set([...sets[0]].filter(s => sets.every(q => q.has(s)))); });
  const clearOf = once((id, p) => [legsOf(id, p).every(([, x, y]) => !its().has(strip(ROW_AT[y] + x))) && (!fixed || shapes(id, p).every(o => shapes(main, fixed).every(q => apart(o, q) >= .4)))]);
  const fits = (id, p) => inHoles(id, p) && (!main || !rowsOf.length || id == main || clearOf(id, p)[0]);
  const bodyBox = o => o.w ? [o.x - o.w, o.x + o.w, o.y - o.h, o.y + o.h] : [Math.min(o.a[0], o.b[0]) - o.r, Math.max(o.a[0], o.b[0]) + o.r, Math.min(o.a[1], o.b[1]) - o.r, Math.max(o.a[1], o.b[1]) + o.r];
  const shaped = once((id, p) => shapes(id, p).map(o => [o, bodyBox(o)]));

  function judge(L) { // Everything that is wrong with a layout, and a score. Lower is better.
    const Z = main ? stripsOf(L.place[main]) : {}, pinAt = p => Z[p] || p, netAt = {}; if (main) { for (const n in L.pin) if (need.nets[n]?.pins && !need.nets[n].hub) netAt[L.pin[n]] = n; for (const n of netNames) if (need.nets[n].hub) need.nets[n].pins.forEach(p => { netAt[p] = n; }); }
    const D = L.desk || {}, at = k => { if (!off(k)) return hole(k); const p = spotOf(k), d = D[k[0]]; return d ? [p[0] + d[0], p[1] + d[1]] : p; }; // desk: how far each loose board moved
    const bad = [], legs = [], bodies = [], own = {}, put = (s, net, who) => { if (own[s] && own[s][0] != net) bad.push(['joins', s, own[s][1], who]); own[s] ||= [net, who]; };
    for (let ii = 0; ii < ids.length; ii++) {
      const id = ids[ii], p = L.place[id], pl = placedLegs(id, p), pNet = parts[id].net;
      for (let j = 0; j < pl.length; j++) { const [n, k, pt, s] = pl[j]; legs.push([id, k, pt, s]); put(s, id == main ? netAt[`U.${n}`] || `U.${n}` : pNet[n] || `${id}.${n}`, id); }
      const sh = shaped(id, p); for (let j = 0; j < sh.length; j++) bodies.push([id, sh[j][0], sh[j][1]]);
    }
    if (main) { const itsSet = new Set(Object.values(Z)); for (let i = 0; i < legs.length; i++) if (legs[i][0] != main && itsSet.has(legs[i][3])) bad.push(['too close', main, legs[i][0], '']); } // Only wires go into the strips of its pins
    const W = new Array(L.wires.length);
    for (let i = 0; i < L.wires.length; i++) {
      const w = L.wires[i], aOff = off(w.a), bOff = off(w.b), a = at(w.a), b = at(w.b);
      let pts;
      if (need.path) { const d = aOff && D[w.a[0]] || null, l = need.path(w, d ? [a[0] - d[0], a[1] - d[1]] : a, d ? [b[0] - d[0], b[1] - d[1]] : b); pts = l ? (d ? l.map(p => [p[0] + d[0], p[1] + d[1]]) : l) : [a, b]; }
      else pts = [a, b];
      let x0 = pts[0][0], x1 = x0, y0 = pts[0][1], y1 = y0;
      for (let j = 1; j < pts.length; j++) { const px = pts[j][0], py = pts[j][1]; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      const N = need.nets[w.net];
      W[i] = { slot: w.slot, net: w.net, a: w.a, b: w.b, k: w.k, st: N.stage || w.st || 0, ph: N.kind == 'gnd' ? 0 : N.kind == 'pow' ? 2 : 1, i, pts, aOff, bOff, aPt: a, bPt: b, aStrip: strip(w.a), bStrip: strip(w.b), x0, x1, y0, y1 };
    }
    const seen = {};
    for (let i = 0; i < legs.length; i++) { const id = legs[i][0], k = legs[i][1]; if (seen[k]) bad.push(['same place', k, seen[k], id]); seen[k] = id; }
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      if (seen[w.a]) bad.push(['same place', w.a, seen[w.a], w.slot]); seen[w.a] = w.slot;
      if (seen[w.b]) bad.push(['same place', w.b, seen[w.b], w.slot]); seen[w.b] = w.slot;
    }
    for (let i = 0; i < W.length; i++) { const w = W[i]; if (!w.aOff) put(w.aStrip, w.net, w.slot); if (!w.bOff) put(w.bStrip, w.net, w.slot); }
    const reach = {}; const root = x => { let r = x; while (reach[r] !== undefined && reach[r] != r) r = reach[r]; return r; }, link = (a, b) => { reach[root(a)] = root(b); };
    for (let i = 0; i < W.length; i++) link(W[i].aStrip, W[i].bStrip);
    for (let i = 0; i < netNames.length; i++) { const N = need.nets[netNames[i]]; if (N.hub) { const p0 = pinAt(N.pins[0]); for (let j = 0; j < N.pins.length; j++) link(pinAt(N.pins[j]), p0); } } // The board joins its own GND sockets
    for (let i = 0; i < netNames.length; i++) {
      const n = netNames[i], N = need.nets[n]; let r0 = null, multi = false;
      for (let j = 0; j < legs.length; j++) if (own[legs[j][3]][0] == n) { const r = root(legs[j][3]); if (r0 === null) r0 = r; else if (r != r0) multi = true; }
      if (N.on) for (let j = 0; j < N.on.length; j++) { const r = root(N.on[j]); if (r0 === null) r0 = r; else if (r != r0) multi = true; }
      if (multi) bad.push(['not joined', n, '', '']);
      if (N.pins) {
        let hasPin = false;
        if (main && !N.hub) hasPin = root(pinAt(L.pin[n])) == r0;
        else for (let j = 0; j < N.pins.length; j++) if (root(pinAt(N.pins[j])) == r0) { hasPin = true; break; }
        if (!hasPin) bad.push(['no pin', n, '', '']);
      }
    }
    let tight = 0;
    for (let i = 0; i < bodies.length; i++) {
      const [id, o, ob] = bodies[i], fi = parts[id].finger || 1, isMain = id == main, ox0 = ob[0], ox1 = ob[1], oy0 = ob[2], oy1 = ob[3];
      for (let j = i + 1; j < bodies.length; j++) if (bodies[j][0] != id) {
        const g = apart(o, bodies[j][1]);
        if (g < .4) bad.push(['too close', id, bodies[j][0], '']);
        const c = Math.max(fi, parts[bodies[j][0]].finger || 1);
        if (g < c) tight += (c - g) / c;
      }
      for (let j = 0; j < legs.length; j++) if (legs[j][0] != id) {
        const pt = legs[j][2];
        if (pt[0] > ox0 - PLAN_R.leg && pt[0] < ox1 + PLAN_R.leg && pt[1] > oy0 - PLAN_R.leg && pt[1] < oy1 + PLAN_R.leg && gap(o, pt) < PLAN_R.leg) bad.push(['covers', id, legs[j][1], legs[j][0]]);
      }
      for (let j = 0; j < W.length; j++) {
        const w = W[j], lim = w.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve - (isMain ? TOUCH : 0);
        if (!w.aOff && w.aPt[0] > ox0 - lim && w.aPt[0] < ox1 + lim && w.aPt[1] > oy0 - lim && w.aPt[1] < oy1 + lim && gap(o, w.aPt) < lim) bad.push(['covers', id, w.a, w.slot]);
        if (!w.bOff && w.bPt[0] > ox0 - lim && w.bPt[0] < ox1 + lim && w.bPt[1] > oy0 - lim && w.bPt[1] < oy1 + lim && gap(o, w.bPt) < lim) bad.push(['covers', id, w.b, w.slot]);
        if (w.k == 'link' && w.x1 > ox0 - PLAN_R.link && w.x0 < ox1 + PLAN_R.link && w.y1 > oy0 - PLAN_R.link && w.y0 < oy1 + PLAN_R.link && lineGap(o, w.pts[0], w.pts[1]) < PLAN_R.link) bad.push(['covers', id, 'path', w.slot]);
      }
    }
    for (let i = 0; i < bodies.length; i++) { const [id, o, ob] = bodies[i]; if (parts[id].high > AIR) for (let j = 0; j < W.length; j++) { const w = W[j]; if (w.k != 'link' && w.x1 > ob[0] - 1 && w.x0 < ob[1] + 1 && w.y1 > ob[2] - 1 && w.y0 < ob[3] + 1) { const pts = w.pts; for (let k = 1; k < pts.length; k++) if (lineGap(o, pts[k - 1], pts[k]) < 1) { bad.push(['over', w.slot, id, '']); break; } } } } // A wire in the air would go through a part that is this high
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (w.k != 'link') continue;
      const a = w.pts[0], b = w.pts[1], dx = a[0] - b[0], dy = a[1] - b[1];
      if (dx * dx + dy * dy > (10.2 * PITCH) ** 2 || isRight(w.a) != isRight(w.b)) bad.push(['too long', w.slot, '', '']);
      for (let j = 0; j < legs.length; j++) if (within(legs[j][2], a, b, PLAN_R.link + PLAN_R.leg)) bad.push(['covers', w.slot, legs[j][1], legs[j][0]]);
      for (let j = 0; j < W.length; j++) if (j != i) {
        const v = W[j], lim = PLAN_R.link + (v.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve);
        if (!v.aOff && within(v.aPt, a, b, lim)) bad.push(['covers', w.slot, v.a, v.slot]);
        if (!v.bOff && within(v.bPt, a, b, lim)) bad.push(['covers', w.slot, v.b, v.slot]);
        if (v.k == 'link' && v.slot > w.slot && segs(a, b, v.pts[0], v.pts[1]) < 2 * PLAN_R.link) bad.push(['cross', w.slot, v.slot, '']);
      }
    }
    const cross = []; let crossings = 0;
    for (let i = 0; i < W.length; i++) {
      const wi = W[i], p = wi.pts;
      for (let j = i + 1; j < W.length; j++) {
        const wj = W[j];
        if (wi.x1 < wj.x0 || wj.x1 < wi.x0 || wi.y1 < wj.y0 || wj.y1 < wi.y0) continue;
        const q = wj.pts; let n = 0;
        for (let a = 1; a < p.length; a++) for (let b = 1; b < q.length; b++) if (meet(p[a - 1], p[a], q[b - 1], q[b])) n++;
        if (n) { cross.push([wi.slot, wj.slot, n]); crossings += n; }
      }
    }
    // Order: ground, signals, power, in each stage. A high wire blocks what goes under it later, so the lower thing goes first.
    const wn = W.length, blk = new Uint8Array(wn * wn);
    for (let i = 0; i < wn; i++) {
      const w = W[i]; if (w.k == 'link') continue;
      const row = i * wn;
      for (let j = 0; j < wn; j++) if (i != j && w.st <= W[j].st) {
        const v = W[j];
        if (!v.aOff && nearWire(w, v.aPt) || !v.bOff && nearWire(w, v.bPt)) blk[row + j] = 1;
      }
    }
    const order = [], late = [];
    for (let st = 0; st <= 1; st++) for (let ph = 0; ph <= 2; ph++) {
      const l = []; for (let i = 0; i < wn; i++) if (W[i].st == st && W[i].ph == ph) l.push(W[i]);
      while (l.length) {
        let b = 0, bn = 1e9;
        for (let i = 0; i < l.length; i++) {
          const w = l[i], row = w.i * wn; let cnt = 0;
          for (let j = 0; j < l.length; j++) if (j != i && blk[row + l[j].i]) cnt++;
          const n = cnt * 10 + (w.k != 'link' ? 1 : 0);
          if (n < bn) { bn = n; b = i; }
        }
        order.push(l.splice(b, 1)[0]);
      }
    }
    for (let i = 0; i < order.length; i++) { const wi = order[i], row = wi.i * wn; for (let j = i + 1; j < order.length; j++) if (blk[row + order[j].i]) late.push([wi.slot, order[j].slot]); }
    for (let j = 0; j < wn; j++) { const w = W[j]; if (w.k != 'link' && !w.st) for (let bi = 0; bi < bodies.length; bi++) { const [id, o] = bodies[bi]; if (stage(id)) for (let i = 1; i < w.pts.length; i++) if (lineGap(o, w.pts[i - 1], w.pts[i]) < 1.5) { late.push([w.slot, id]); break; } } }
    // Your hand comes from the front. No high wire may hang over a knob or a button, or between it and the front edge.
    const hand = []; for (let ii = 0; ii < ids.length; ii++) { const id = ids[ii]; if (parts[id].hand) { const sh = shapes(id, L.place[id]); let x0 = 1e9, x1 = -1e9, y0 = 1e9; for (let j = 0; j < sh.length; j++) { const e = edges(sh[j]); if (e[0] < x0) x0 = e[0]; if (e[1] > x1) x1 = e[1]; if (e[2] < y0) y0 = e[2]; } x0 -= 2; x1 += 2; y0 -= 2; const z = { x: (x0 + x1) / 2, w: (x1 - x0) / 2, y: (y0 + 80) / 2, h: (80 - y0) / 2 }; for (let j = 0; j < wn; j++) { const w = W[j]; if (w.k != 'link') for (let i = 1; i < w.pts.length; i++) if (lineGap(z, w.pts[i - 1], w.pts[i]) <= 0) { hand.push([w.slot, id]); break; } } } }
    for (let j = 0; j < wn; j++) { const w = W[j]; if (w.k != 'link') for (let bi = 0; bi < bodies.length; bi++) { const [id, o] = bodies[bi], clr = parts[id].clear; if (clr) for (let i = 1; i < w.pts.length; i++) if (lineGap(o, w.pts[i - 1], w.pts[i]) < clr) { hand.push([w.slot, id]); break; } } }
    const view = []; if (need.sight) { const sBox = need.sight(D); for (let j = 0; j < wn; j++) { const w = W[j]; if (w.k != 'link') for (let i = 1; i < w.pts.length; i++) if (lineGap(sBox, w.pts[i - 1], w.pts[i]) <= 0) { view.push(w.slot); break; } } } // Wires in front of the screen, and high wires from hole to hole
    if (need.things) { const ts = need.things(D); for (let ti = 0; ti < ts.length; ti++) { const o = ts[ti]; for (let j = 0; j < wn; j++) { const w = W[j]; if (w.k != 'link') for (let i = 1; i < w.pts.length; i++) if (lineGap(o, w.pts[i - 1], w.pts[i]) <= 0) { hand.push([w.slot, o.id]); break; } } } }
    let len = 0, tall = 0, slant = 0;
    for (let j = 0; j < wn; j++) {
      const w = W[j], pts = w.pts;
      if (w.k != 'link' && !w.aOff && !w.bOff) tall++;
      if (w.k == 'link' && Math.abs(pts[0][0] - pts[1][0]) > .1 && Math.abs(pts[0][1] - pts[1][1]) > .1) slant++;
      for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1]; len += Math.sqrt(dx * dx + dy * dy); }
    }
    if (need.apart) for (let ai = 0; ai < need.apart.length; ai++) { const [a, b, d] = need.apart[ai], sa = shapes(a, L.place[a]), sb = shapes(b, L.place[b]); let g = Infinity; for (let i = 0; i < sa.length; i++) for (let j = 0; j < sb.length; j++) { const v = apart(sa[i], sb[j]); if (v < g) g = v; } if (g < d) bad.push(['too near', a, b, '']); } // For example a light and a light sensor
    if (need.desk) { const l = need.rooms(D); for (let i = 0; i < l.length; i++) { const [n, a] = l[i]; for (let j = i + 1; j < l.length; j++) { const [q, b] = l[j]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) bad.push(['too close', n, q, '']); } } }
    return { bad, cross, crossings, late, hand, view, tall, len, slant, tight, order: order.map(w => w.slot), desk: D, score: bad.length * 400 + crossings * 100 + late.length * 70 + hand.length * 180 + view.length * 70 + tall * 30 + wn * 25 + slant * 6 + tight * 25 + len * .12 };
  }

  // From the choices of the search to wires. Legs of one connection that share a strip need no wire.
  function lay(s) {
    const used = new Set(), byNet = {}, B = [], wires = [];
    for (let ii = 0; ii < ids.length; ii++) {
      const id = ids[ii], p = s.place[id], pl = placedLegs(id, p), pNet = parts[id].net;
      for (let j = 0; j < pl.length; j++) { const [n, k, , st] = pl[j], net = pNet[n]; used.add(k); if (net) ((byNet[net] ||= {})[st] ||= []).push([`${id}.${n}`, id]); }
      const sh = shapes(id, p); for (let j = 0; j < sh.length; j++) B.push(sh[j]);
    }
    const Z = main ? stripsOf(s.place[main]) : {};
    let ownC = false;
    const c = slot => { let v = s.c[slot]; if (!v) { if (!ownC) { s.c = { ...s.c }; ownC = true; } v = s.c[slot] = { r: 0, d: 0, j: 0, x: 3 }; } return v; };
    const free = (z, r) => {
      if (used.has(z)) return false;
      const pt = hole(z), isSl = r == PLAN_R.sleeve;
      for (let i = 0; i < B.length; i++) if (gap(B[i], pt) < r - (isSl && B[i].own ? TOUCH : 0)) return false;
      return true;
    };
    const inStrip = (z, slot, r) => {
      const hs = stripHoles(z), cr = c(slot).r;
      let count = 0, pick = '';
      for (let i = 0; i < 5; i++) if (free(hs[i], r)) { if (count <= cr) pick = hs[i]; count++; }
      const k = count ? pick : hs[cr % 5]; used.add(k); return k;
    };
    const inRail = (rail, x) => { const rm = railMap[rail]; for (let d = 0; d < grid.n + 4; d++) { const k1 = rm[x + d]; if (k1 && !used.has(k1)) { used.add(k1); return k1; } const k2 = rm[x - d]; if (k2 && !used.has(k2)) { used.add(k2); return k2; } } return rail + RAIL1; };
    const col = z => +z.slice(2), feeds = {}, mm = need.wire('U.'), far = (a, b) => { if (isRight(a) != isRight(b)) return true; const pa = hole(a), pb = hole(b), dx = pa[0] - pb[0], dy = pa[1] - pb[1]; return dx * dx + dy * dy > (10.2 * PITCH) ** 2; }; // A short bent wire never goes from one breadboard to the other
    const toPin = (slot, p, a) => { // The wire from a hole to a pin of the main board.
      if (!main) return { a: a(PLAN_R.sleeve), b: p, k: mm }; const f = c('U ' + slot).f, r = f ? PLAN_R.sleeve : PLAN_R.lead, x = a(r), y = inStrip(Z[p], 'U ' + slot, r); return { a: x, b: y, k: f || far(x, y) ? 'mm' : 'link', pin: p }; };
    for (let ni = 0; ni < netNames.length; ni++) { const n = netNames[ni], N = need.nets[n], comps = Object.entries(byNet[n] || {}).map(([z, l]) => [z, l[0][0], Math.max(...l.map(q => stage(q[1])))]);
      if (N.hub) { const rail = slot => N.hub[(c(slot).j + (N.pins.length < N.hub.length ? s.side : 0)) % N.hub.length];
        for (const [z, slot, st] of comps) { const r = rail(slot), a = inStrip(z, slot, PLAN_R.lead), b = inRail(r, col(z) + c(slot).d); feeds[strip(b)] = 1; wires.push({ slot, net: n, a, b, k: far(a, b) ? 'mm' : 'link', st }); }
        for (const p of N.on || []) { const b = inRail(rail(p), c(p).x); feeds[strip(b)] = 1; wires.push({ slot: p, net: n, a: p, b, k: need.wire(p) }); }
        for (const r of N.hub) if (feeds[r + '*']) { feeds[r] = 1; wires.push({ slot: 'over ' + r, net: n, a: inRail(r, grid.n - 1 + c('over ' + r).d), b: inRail(r, RIGHT + 1 + c('over ' + r).j), k: 'mm' }); } // It brings ground or power to the right breadboard
        const order = N.pins.length < N.hub.length && s.side ? [...N.hub].reverse() : N.hub;
        let i = 0, first = ''; for (const r of order) if (feeds[r]) {
          if (i < N.pins.length) { const p = s.pin[n + i] || N.pins[i], q = main && toPin('in ' + r, p, () => inRail(r, col(Z[p]) + c('in ' + r).d)); wires.push(main ? { ...q, slot: 'in ' + r, net: n, a: q.b, b: q.a } : { slot: 'in ' + r, net: n, a: p, b: inRail(r, c('in ' + r).x), k: mm }); first ||= r; i++; }
          else { const ac = c('across ' + r), x = Math.min(grid.n, ac.x > RIGHT ? ac.x - RIGHT : ac.x); wires.push({ slot: 'across ' + r, net: n, a: inRail(first, x), b: inRail(r, Math.max(1, Math.min(grid.n, x + ac.d))), k: 'mm' }); }
        }
      } else { const z = comps.map(q => [q[0], q[1]]); // One wire from piece to piece, then one to the board
        for (let i = 1; i < z.length; i++) { const a = inStrip(z[i - 1][0], z[i - 1][1] + '>', PLAN_R.lead), b = inStrip(z[i][0], z[i][1] + '<', PLAN_R.lead); wires.push({ slot: z[i][1] + '<', net: n, a, b, k: far(a, b) ? 'mm' : 'link' }); }
        if (z.length && !(main && N.pins)) for (const p of N.on || []) wires.push({ slot: p, net: n, a: p, b: inStrip(z[0][0], p, PLAN_R.sleeve), k: need.wire(p) }); // A thing beside the breadboard goes to the parts of its connection. A socket of the main board holds one wire only
        else if (N.pins) for (const p of N.on || []) wires.push({ slot: p, net: n, a: p, ...main ? { b: inStrip(Z[s.pin[n]], p, PLAN_R.sleeve), pin: s.pin[n] } : { b: s.pin[n] }, k: need.both(p) });
        if (N.pins && z.length) wires.push({ slot: n, net: n, ...toPin(n, s.pin[n], r => inStrip(z[s.end % z.length][0], n, r)) }); } }
    return { place: s.place, desk: s.desk, wires, pin: s.pin };
  }

  function search({ seed = 1, runs = 6, steps = 40000, moves = true, log, ms = Infinity } = {}) { // ms: the most time for each run. A slow computer then cools down faster instead of failing
    let q = seed * 7919 + 17; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n), any = l => l[I(l.length)];
    const copy = s => { const c = {}; for (const k in s.c) { const v = s.c[k]; c[k] = { r: v.r, d: v.d, j: v.j, x: v.x, ...v.f !== undefined && { f: v.f } }; } return { ...s, desk: { ...s.desk }, place: { ...s.place }, pin: { ...s.pin }, c }; };
    const spot = id => { if (id == main) return rowsOf.length ? { x: MX, y: any(rowsOf), turn: parts[id].turns[0], span: 0 } : null; for (let k = 0; k < 500; k++) { const p = { x: any(COLS), y: 3 + I(12), turn: any(parts[id].turns), span: any(parts[id].spans || [0]) }; if (fits(id, p)) return p; } for (const x of COLS) for (let y = 3; y < 15; y++) for (const turn of parts[id].turns) for (const span of parts[id].spans || [0]) { const p = { x, y, turn, span }; if (fits(id, p)) return p; } return null; };
    const pinNets = Object.keys(need.nets).filter(n => need.nets[n].pins && !need.nets[n].hub), hubs = Object.keys(need.nets).filter(n => need.nets[n].hub && need.nets[n].pins.length > 1);
    const deskKeys = need.desk ? Object.keys(need.desk) : [];
    const DXY = [-3, -2, -1, 1, 2, 3], DY = [-1, 1, -3, 3];
    let best = null; for (let run = 0; run <= runs; run++) { const last = run == runs, hot = last ? 25 : 160; // The last run starts from the best layout and only makes small changes
      const taken = new Set(); let s = { place: {}, pin: {}, c: {}, side: 0, end: 0, desk: {} }; for (const id of ids) { const p = moves ? spot(id) : { ...need.start[id] }; if (!p) return null; s.place[id] = p; }
      for (const n of pinNets) { const l = need.nets[n].pins.filter(p => !taken.has(p)); taken.add(s.pin[n] = moves ? any(l.length ? l : need.nets[n].pins) : l[0]); } /* If the others took all of its pins, two share one now, and the search parts them */ for (const n of hubs) need.nets[n].pins.forEach((p, i) => { s.pin[n + i] = p; });
      if (last && best) s = copy(best.state); let L = lay(s), J = judge(L), late = 0;
      if (betterLayout(J, best?.judge)) best = { ...L, judge: J, run, state: copy(s) };
      const t0 = Date.now(); for (let t = 0; t < steps && late < 1; t++) { if (ms < Infinity && t % 64 == 63) late = (Date.now() - t0) / ms;
        const T = hot * (1.2 / hot) ** Math.max(t / steps, late), m = R(); let z;
        if (m < .05 && deskKeys.length && moves) { const k = any(deskKeys), [x0, x1, y0, y1] = need.desk[k], o = s.desk[k] || [0, 0], g = (v, a, b) => Math.max(a, Math.min(b, v + 5 * (I(7) - 3))); z = { ...s, desk: { ...s.desk, [k]: [g(o[0], x0, x1), g(o[1], y0, y1)] } }; }
        else if (m < .42) { if (!ids.length) continue; const id = any(ids); let p; if (id == main) p = spot(id); else if (R() < .12) p = spot(id); else { p = { ...s.place[id] }; if (R() < .6) p.x += any(DXY); if (isCol.has(RIGHT + 1) && R() < .1) p.x += p.x > RIGHT ? -RIGHT : RIGHT; if (R() < .3) p.y += any(DY); if (R() < .15) p.turn = any(parts[id].turns); if (parts[id].spans && R() < .15) p.span = any(parts[id].spans); if (!fits(id, p)) continue; } z = { ...s, place: { ...s.place, [id]: p } }; }
        else if (m < .47) { if (ids.length < 2) continue; const a = any(ids), b = any(ids), p = { ...s.place[a], x: s.place[b].x }, r = { ...s.place[b], x: s.place[a].x }; if (a == b || !fits(a, p) || !fits(b, r)) continue; z = { ...s, place: { ...s.place, [a]: p, [b]: r } }; }
        else if (m < .62) { if (!pinNets.length) continue; const n = any(pinNets), p = any(need.nets[n].pins), o = pinNets.find(k => s.pin[k] == p && k != n); if (o && !need.nets[o].pins.includes(s.pin[n])) continue; z = { ...s, pin: { ...s.pin, ...(o ? { [o]: s.pin[n] } : {}), [n]: p } }; }
        else if (m < .66 && hubs.length) { const n = any(hubs), l = need.nets[n].pins, i = I(l.length), j = I(l.length); z = { ...s, pin: { ...s.pin, [n + i]: s.pin[n + j], [n + j]: s.pin[n + i] } }; }
        else if (m < .68) z = { ...s, side: s.side ^ 1 };
        else if (m < .69) z = { ...s, end: s.end + 1 };
        else { const ck = Object.keys(s.c), k = any(ck); if (!k) continue; const v = s.c[k], c = { r: v.r, d: v.d, j: v.j, x: v.x, ...v.f !== undefined && { f: v.f } }, w = R(); if (main && k.startsWith('U ') && w < .15) c.f ^= 1; else if (w < .35) c.r = I(5); else if (w < .55) c.d = I(5) - 2; else if (w < .65) c.j ^= 1; else c.x = R() < .5 ? any(COLS) : sameSide(c.x, I(7) - 3); z = { ...s, c: { ...s.c, [k]: c } }; }
        const M = lay(z), K = judge(M); if (betterLayout(K, best.judge)) best = { ...M, judge: K, run, state: copy(z) };
        if (K.score <= J.score || R() < Math.exp((J.score - K.score) / T)) { s = z; L = M; J = K; } }
      log?.(run, J.score, J.bad.length, J.crossings); }
    return best;
  }
  return { judge, lay, search, legsOf, shapes, strip, fits, seats: rowsOf.length };
}
