// The route planner for a breadboard. The agent says which parts there are and what connects to what. The planner chooses the
// places of the parts, the holes, the pins of the board and the order of the wires. It works in millimetres, seen from above.
// A layout is { place: { part: { x, y, turn, span } }, wires: [{ slot, net, a, b, k }] }. judge() measures any layout, also one made by hand.
const HOLE = hole, PLAN_R = { link: .62, sleeve: 1.24, lead: .4, leg: .3 }; // Half widths: a short bent wire, the black end of a jumper wire, a bare end, a leg
const ROW_AT = Object.fromEntries(Object.entries(ROWY).map(([r, y]) => [y, r])), seg2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; const u = p[0] - a[0] - t * dx, v = p[1] - a[1] - t * dy; return Math.sqrt(u * u + v * v); };
const meet = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const segs = (a, b, c, d) => meet(a, b, c, d) ? 0 : Math.min(seg2(a, c, d), seg2(b, c, d), seg2(c, a, b), seg2(d, a, b));

function planner(need) {
  const keep = f => { const m = new Map(); return k => { let v = m.get(k); if (v === undefined) m.set(k, v = f(k)); return v; }; }, hole = keep(k => HOLE(k)), once = (f, m = new Map()) => (id, p) => { const k = id + p.x + ',' + p.y + ',' + p.turn + ',' + p.span; let v = m.get(k); if (!v) m.set(k, v = f(id, p)); return v; };
  const parts = need.parts, ids = Object.keys(parts), stage = id => parts[id].stage || 0;
  const spin = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x];
  const legsOf = once((id, p) => parts[id].legs(p.span).map(([n, x, y]) => { const [u, v] = spin([x, y], p.turn); return [n, p.x + u, p.y + v]; }));
  const fits = (id, p) => legsOf(id, p).every(([, x, y]) => x >= 1 && x <= 30 && ROW_AT[y] && !ROW_AT[y][1]);
  const mm = (x, y) => [2.63 + x * PITCH, 5.41 + y * PITCH];
  const shapes = once((id, p) => { const [cx, cy] = mm(p.x, p.y); return parts[id].body(p.span).map(o => { if (o.w) { const [x, y] = spin([o.x, o.y], p.turn), t = p.turn % 2; return { x: cx + x, y: cy + y, w: (t ? o.h : o.w) / 2, h: (t ? o.w : o.h) / 2 }; } const a = spin(o.a, p.turn), b = spin(o.b, p.turn); return { a: [cx + a[0], cy + a[1]], b: [cx + b[0], cy + b[1]], r: o.r }; }); });
  const gap = (o, p) => o.w ? Math.hypot(Math.max(0, Math.abs(p[0] - o.x) - o.w), Math.max(0, Math.abs(p[1] - o.y) - o.h)) : seg2(p, o.a, o.b) - o.r;
  const lineGap = (o, a, b) => { { const x0 = o.w ? o.x - o.w : Math.min(o.a[0], o.b[0]) - o.r, x1 = o.w ? o.x + o.w : Math.max(o.a[0], o.b[0]) + o.r, y0 = o.w ? o.y - o.h : Math.min(o.a[1], o.b[1]) - o.r, y1 = o.w ? o.y + o.h : Math.max(o.a[1], o.b[1]) + o.r, d = Math.max(Math.min(a[0], b[0]) - x1, x0 - Math.max(a[0], b[0]), Math.min(a[1], b[1]) - y1, y0 - Math.max(a[1], b[1])); if (d > 12) return d; } if (!o.w) return segs(a, b, o.a, o.b) - o.r; if (Math.abs(a[0] - o.x) < o.w && Math.abs(a[1] - o.y) < o.h) return 0; const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o.x + i * o.w, o.y + j * o.h]); return Math.min(...c.map((q, i) => segs(a, b, q, c[(i + 1) % 4]))); };
  const apart = (o, q) => o.w && q.w ? Math.hypot(Math.max(0, Math.abs(o.x - q.x) - o.w - q.w), Math.max(0, Math.abs(o.y - q.y) - o.h - q.h)) : o.w ? lineGap(o, q.a, q.b) - q.r : q.w ? lineGap(q, o.a, o.b) - o.r : segs(o.a, o.b, q.a, q.b) - o.r - q.r;
  const strip = keep(k => k[1] == '.' ? k : /\d/.test(k[1]) ? (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1) : k.slice(0, 2));
  const off = k => k[1] == '.', spotOf = keep(k => need.point(k)); // Where a pin of a loose board is, before the board moves

  function judge(L) { // Everything that is wrong with a layout, and a score. Lower is better.
    const D = L.desk || {}, at = k => { if (!off(k)) return hole(k); const p = spotOf(k), d = D[k[0]]; return d ? [p[0] + d[0], p[1] + d[1]] : p; }; // desk: how far each loose board moved
    const pathOf = w => { const a = at(w.a), b = at(w.b), d = off(w.a) && D[w.a[0]] || [0, 0], l = need.path?.(w, [a[0] - d[0], a[1] - d[1]], [b[0] - d[0], b[1] - d[1]]); return l ? l.map(p => [p[0] + d[0], p[1] + d[1]]) : [a, b]; }; // The line of the wire as the picture draws it
    const bad = [], S = {}, legs = [], bodies = [], own = {}, put = (k, net, who) => { const s = strip(k); if (own[s] && own[s][0] != net) bad.push(['joins', s, own[s][1], who]); own[s] ||= [net, who]; };
    for (const id of ids) { const p = L.place[id]; for (const [n, x, y] of legsOf(id, p)) { const k = ROW_AT[y] + x; legs.push([id, k, hole(k)]); put(k, parts[id].net[n] || `${id}.${n}`, id); } for (const o of shapes(id, p)) bodies.push([id, o]); }
    const W = L.wires.map(w => ({ ...w, pts: pathOf(w), st: need.nets[w.net].stage || w.st || 0, ph: need.nets[w.net].kind == 'gnd' ? 0 : need.nets[w.net].kind == 'pow' ? 2 : 1 })); W.forEach((w, i) => { w.i = i; });
    const seen = {}; for (const [id, k] of [...legs, ...W.flatMap(w => [[w.slot, w.a], [w.slot, w.b]])]) { if (seen[k]) bad.push(['same place', k, seen[k], id]); seen[k] = id; }
    for (const w of W) for (const k of [w.a, w.b]) if (!off(k)) put(k, w.net, w.slot);
    const reach = {}; const link = (a, b) => { const f = x => reach[x] === undefined || reach[x] == x ? x : f(reach[x]); reach[f(a)] = f(b); }, root = x => reach[x] === undefined || reach[x] == x ? x : root(reach[x]);
    for (const w of W) link(strip(w.a), strip(w.b)); for (const n in need.nets) if (need.nets[n].hub) need.nets[n].pins.forEach(p => link(p, need.nets[n].pins[0])); // The board joins its own GND sockets
     for (const n in need.nets) { const e = [...legs.filter(([id, k]) => own[strip(k)][0] == n).map(l => strip(l[1])), ...(need.nets[n].on || [])]; if (new Set(e.map(root)).size > 1) bad.push(['not joined', n, '', '']); if (need.nets[n].pins && !need.nets[n].pins.some(p => root(p) == root(e[0]))) bad.push(['no pin', n, '', '']); }
    for (let i = 0; i < bodies.length; i++) { const [id, o] = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) if (bodies[j][0] != id && apart(o, bodies[j][1]) < .4) bad.push(['too close', id, bodies[j][0], '']);
      for (const [q, k, p] of legs) if (q != id && gap(o, p) < PLAN_R.leg) bad.push(['covers', id, k, q]);
      for (const w of W) { for (const k of [w.a, w.b]) if (!off(k) && gap(o, at(k)) < (w.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve)) bad.push(['covers', id, k, w.slot]); if (w.k == 'link' && lineGap(o, w.pts[0], w.pts[1]) < PLAN_R.link) bad.push(['covers', id, 'path', w.slot]); } }
    for (const w of W) if (w.k == 'link') { const [a, b] = w.pts; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 10.2 * PITCH) bad.push(['too long', w.slot, '', '']);
      for (const [id, k, p] of legs) if (seg2(p, a, b) < PLAN_R.link + PLAN_R.leg) bad.push(['covers', w.slot, k, id]);
      for (const v of W) if (v != w) { for (const k of [v.a, v.b]) if (!off(k) && seg2(at(k), a, b) < PLAN_R.link + (v.k == 'link' ? PLAN_R.lead : PLAN_R.sleeve)) bad.push(['covers', w.slot, k, v.slot]); if (v.k == 'link' && v.slot > w.slot && segs(a, b, ...v.pts) < 2 * PLAN_R.link) bad.push(['cross', w.slot, v.slot, '']); } }
    const cross = []; for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const p = W[i].pts, q = W[j].pts; let n = 0; for (let a = 1; a < p.length; a++) for (let b = 1; b < q.length; b++) if (meet(p[a - 1], p[a], q[b - 1], q[b])) n++; if (n) cross.push([W[i].slot, W[j].slot, n]); }
    // Order: ground, signals, power, in each stage. A high wire blocks what goes under it later, so the lower thing goes first.
    const near = (w, k) => { if (off(k)) return false; const p = at(k), q = w.pts; for (let i = 1; i < q.length; i++) if (p[0] > Math.min(q[i - 1][0], q[i][0]) - 2.6 && p[0] < Math.max(q[i - 1][0], q[i][0]) + 2.6 && p[1] > Math.min(q[i - 1][1], q[i][1]) - 2.6 && p[1] < Math.max(q[i - 1][1], q[i][1]) + 2.6 && seg2(p, q[i - 1], q[i]) < 2.6) return true; return false; }, blk = W.map(w => W.map(v => w != v && w.st <= v.st && w.k != 'link' && (near(w, v.a) || near(w, v.b)))), blocks = (w, v) => blk[w.i][v.i];
    const order = [], late = []; for (const st of [0, 1]) for (const ph of [0, 1, 2]) { const l = W.filter(w => w.st == st && w.ph == ph); while (l.length) { let b = 0, bn = 1e9; l.forEach((w, i) => { const n = l.filter(v => v != w && blocks(w, v)).length * 10 + (w.k != 'link'); if (n < bn) { bn = n; b = i; } }); order.push(l.splice(b, 1)[0]); } }
    order.forEach((w, i) => order.slice(i + 1).forEach(v => { if (blocks(w, v)) late.push([w.slot, v.slot]); })); for (const w of W) if (w.k != 'link' && !w.st) for (const [id, o] of bodies) if (stage(id)) for (let i = 1; i < w.pts.length; i++) if (lineGap(o, w.pts[i - 1], w.pts[i]) < 1.5) { late.push([w.slot, id]); break; }
    // Your hand comes from the front. No high wire may hang over a knob or a button, or between it and the front edge.
    const hand = []; for (const id of ids) if (parts[id].hand) { const l = shapes(id, L.place[id]), x0 = Math.min(...l.map(o => o.x - o.w)) - 2, x1 = Math.max(...l.map(o => o.x + o.w)) + 2, y0 = Math.min(...l.map(o => o.y - o.h)) - 2, z = { x: (x0 + x1) / 2, w: (x1 - x0) / 2, y: (y0 + 80) / 2, h: (80 - y0) / 2 }; for (const w of W) if (w.k != 'link' && w.pts.some((p, i) => i && lineGap(z, w.pts[i - 1], p) <= 0)) hand.push([w.slot, id]); }
    for (const w of W) if (w.k != 'link') for (const [id, o] of bodies) if (parts[id].clear && w.pts.some((p, i) => i && lineGap(o, w.pts[i - 1], p) < parts[id].clear)) hand.push([w.slot, id]);
    const view = need.sight ? W.filter(w => w.k != 'link' && w.pts.some((p, i) => i && lineGap(need.sight(D), w.pts[i - 1], p) <= 0)).map(w => w.slot) : [], tall = W.filter(w => w.k != 'link' && !off(w.a) && !off(w.b)).length; // Wires in front of the screen, and high wires from hole to hole
    const len = W.reduce((s, w) => s + w.pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - w.pts[i][0], p[1] - w.pts[i][1]), 0), 0), slant = W.filter(w => w.k == 'link' && Math.abs(w.pts[0][0] - w.pts[1][0]) > .1 && Math.abs(w.pts[0][1] - w.pts[1][1]) > .1).length;
    if (need.desk) { const l = need.rooms(D); l.forEach(([n, a], i) => l.slice(i + 1).forEach(([q, b]) => { if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) bad.push(['too close', n, q, '']); })); }
    let tight = 0; for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) if (bodies[i][0] != bodies[j][0]) { const c = Math.max(parts[bodies[i][0]].finger || 1, parts[bodies[j][0]].finger || 1), g = apart(bodies[i][1], bodies[j][1]); if (g < c) tight += (c - g) / c; }
    const crossings = cross.reduce((s, c) => s + c[2], 0);
    return { bad, cross, crossings, late, hand, view, tall, len, slant, tight, order: order.map(w => w.slot), desk: D, score: bad.length * 400 + crossings * 100 + late.length * 70 + hand.length * 180 + view.length * 70 + tall * 30 + W.length * 25 + slant * 6 + tight * 25 + len * .12 };
  }

  // From the choices of the search to wires. Legs of one connection that share a strip need no wire.
  function lay(s) {
    const used = new Set(), byNet = {}, B = [], wires = []; for (const id of ids) { for (const [n, x, y] of legsOf(id, s.place[id])) { const k = ROW_AT[y] + x, net = parts[id].net[n]; used.add(k); if (net) ((byNet[net] ||= {})[strip(k)] ||= []).push([`${id}.${n}`, id]); } B.push(...shapes(id, s.place[id])); }
    const c = slot => s.c[slot] ||= { r: 0, d: 0, j: 0, x: 3 }, free = (z, r) => !used.has(z) && B.every(o => gap(o, hole(z)) >= r);
    const inStrip = (z, slot, r) => { const rows = z.slice(0, 2) == 'hi' ? 'jihgf' : 'abcde', n = z.slice(2), l = [...rows].map(q => q + n).filter(k => free(k, r)); const k = l[Math.min(c(slot).r, l.length - 1)] || rows[c(slot).r % 5] + n; used.add(k); return k; };
    const inRail = (rail, x) => { for (let d = 0; d < 30; d++) for (const q of [x + d, x - d]) if (q >= 1 && q <= 30 && railHas(q) && !used.has(rail + q)) { used.add(rail + q); return rail + q; } return rail + 1; };
    const col = z => +z.slice(2), feeds = {};
    for (const n in need.nets) { const N = need.nets[n], comps = Object.entries(byNet[n] || {}).map(([z, l]) => [z, l[0][0], Math.max(...l.map(q => stage(q[1])))]);
      if (N.hub) { const rail = slot => N.hub[N.pins.length > 1 ? c(slot).j % N.hub.length : s.side % N.hub.length];
        for (const [z, slot, st] of comps) { const r = rail(slot), a = inStrip(z, slot, PLAN_R.lead), b = inRail(r, col(z) + c(slot).d); feeds[r] = 1; wires.push({ slot, net: n, a, b, k: Math.hypot(...hole(a).map((v, i) => v - hole(b)[i])) > 10.2 * PITCH ? 'mm' : 'link', st }); }
        for (const p of N.on || []) { const r = rail(p); feeds[r] = 1; wires.push({ slot: p, net: n, a: p, b: inRail(r, c(p).x), k: need.wire(p) }); }
        let i = 0; for (const r of N.hub) if (feeds[r]) wires.push({ slot: 'in ' + r, net: n, a: s.pin[n + i] || N.pins[i], b: inRail(r, c('in ' + r).x), k: 'mm' }), i++;
      } else { const z = comps.map(q => [q[0], q[1]]); // One wire from piece to piece, then one to the board
        for (let i = 1; i < z.length; i++) { const a = inStrip(z[i - 1][0], z[i - 1][1] + '>', PLAN_R.lead), b = inStrip(z[i][0], z[i][1] + '<', PLAN_R.lead); wires.push({ slot: z[i][1] + '<', net: n, a, b, k: Math.hypot(...hole(a).map((v, j) => v - hole(b)[j])) > 10.2 * PITCH ? 'mm' : 'link' }); }
        if (N.pins) for (const p of N.on || []) wires.push({ slot: p, net: n, a: p, b: s.pin[n], k: need.wire(p) });
        if (N.pins && z.length) wires.push({ slot: n, net: n, a: inStrip(z[s.end % z.length][0], n, PLAN_R.sleeve), b: s.pin[n], k: 'mm' }); } }
    return { place: s.place, desk: s.desk, wires, pin: s.pin };
  }

  function search({ seed = 1, runs = 6, steps = 40000, moves = true, log } = {}) {
    let q = seed * 7919 + 17; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n), any = l => l[I(l.length)];
    const copy = s => ({ ...s, desk: { ...s.desk }, place: { ...s.place }, pin: { ...s.pin }, c: Object.fromEntries(Object.entries(s.c).map(([k, v]) => [k, { ...v }])) }), spot = id => { for (;;) { const p = { x: 1 + I(30), y: 3 + I(12), turn: any(parts[id].turns), span: any(parts[id].spans || [0]) }; if (fits(id, p)) return p; } };
    const pinNets = Object.keys(need.nets).filter(n => need.nets[n].pins && !need.nets[n].hub), hubs = Object.keys(need.nets).filter(n => need.nets[n].hub && need.nets[n].pins.length > 1);
    let best = null; for (let run = 0; run <= runs; run++) { const last = run == runs, hot = last ? 25 : 160; // The last run starts from the best layout and only makes small changes
      const taken = new Set(); let s = { place: {}, pin: {}, c: {}, side: 0, end: 0, desk: {} }; for (const id of ids) s.place[id] = moves ? spot(id) : { ...need.start[id] };
      for (const n of pinNets) { const l = need.nets[n].pins.filter(p => !taken.has(p)); taken.add(s.pin[n] = moves ? any(l) : l[0]); } for (const n of hubs) need.nets[n].pins.forEach((p, i) => { s.pin[n + i] = p; });
      if (last) s = copy(best.state); let L = lay(s), J = judge(L); for (let t = 0; t < steps; t++) {
        const T = hot * (1.2 / hot) ** (t / steps), z = copy(s), m = R(); if (m < .05 && need.desk && moves) { const k = any(Object.keys(need.desk)), [x0, x1, y0, y1] = need.desk[k], o = z.desk[k] || [0, 0], g = (v, a, b) => Math.max(a, Math.min(b, v + 5 * (I(7) - 3))); z.desk[k] = [g(o[0], x0, x1), g(o[1], y0, y1)]; }
        else if (m < .42) { const id = any(ids), p = { ...z.place[id] }; if (R() < .12) z.place[id] = spot(id); else { if (R() < .6) p.x += any([-3, -2, -1, 1, 2, 3]); if (R() < .3) p.y += any([-1, 1, -3, 3]); if (R() < .15) p.turn = any(parts[id].turns); if (parts[id].spans && R() < .15) p.span = any(parts[id].spans); if (!fits(id, p)) continue; z.place[id] = p; } }
        else if (m < .47) { const a = any(ids), b = any(ids), p = { ...z.place[a], x: z.place[b].x }, r = { ...z.place[b], x: z.place[a].x }; if (a == b || !fits(a, p) || !fits(b, r)) continue; z.place[a] = p; z.place[b] = r; }
        else if (m < .62) { const n = any(pinNets), p = any(need.nets[n].pins), o = pinNets.find(k => z.pin[k] == p && k != n); if (o) { if (!need.nets[o].pins.includes(z.pin[n])) continue; z.pin[o] = z.pin[n]; } z.pin[n] = p; }
        else if (m < .66 && hubs.length) { const n = any(hubs), l = need.nets[n].pins, i = I(l.length), j = I(l.length); [z.pin[n + i], z.pin[n + j]] = [z.pin[n + j], z.pin[n + i]]; }
        else if (m < .68) z.side ^= 1; else if (m < .69) z.end++;
        else { const k = any(Object.keys(z.c)); if (!k) continue; const c = z.c[k], w = R(); if (w < .35) c.r = I(5); else if (w < .55) c.d = I(5) - 2; else if (w < .65) c.j ^= 1; else c.x = R() < .5 ? 1 + I(30) : Math.max(1, Math.min(30, c.x + I(7) - 3)); }
        const M = lay(z), K = judge(M); if (K.score <= J.score || R() < Math.exp((J.score - K.score) / T)) { s = z; L = M; J = K; if (!best || J.score < best.judge.score) best = { ...L, judge: J, run, state: copy(s) }; } }
      log?.(run, J.score, J.bad.length, J.crossings); }
    return best;
  }
  return { judge, lay, search, legsOf, shapes, strip, fits };
}
