// The route planner for a board that you solder. It knows no project. The data says which points there are, what connects to what,
// which parts may move and which pins may swap. The planner chooses their places, the order of the points in each connection, and the
// way of every wire on the back. It works in millimeters from the middle of the board, seen from the side with the parts.
// No project uses it yet: the one board for solder that Pinbin has keeps the plan that it made. New boards come later.
import { SOLDER, lineCross, lineLen, segCross, segDist, solderCheck } from '../static/js/engine/solder.js';

const boxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; }, apart2 = (a, b, e) => a[0] > b[2] + e || b[0] > a[2] + e || a[1] > b[3] + e || b[1] > a[3] + e;

export function solderer(need) {
  const { cols, rows } = need, { XY, half, parted, judge } = solderCheck(need), pitch = need.pitch, kinds = Object.keys(need.variants).slice(0, 1); // The first variant is planned in full. Each other one keeps all its wires and changes only one.
  const turnOf = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x];
  const spotsOf = id => { const m = need.move[id], l = []; for (const t of m.turns) for (const s of m.spans || [0]) for (let c = 1; c <= cols; c++) for (let r = 1; r <= rows; r++) { // Every place where this part fits, away from everything that does not move
    const pads = Object.fromEntries(Object.entries(m.pads).map(([k, [x, y]]) => { const [a, b] = turnOf([x === 'n' ? s : x, y], t); return [k, [c + a, r + b]]; })), p = Object.values(pads), q = p.map(XY), mid = [0, 1].map(i => (Math.min(...q.map(v => v[i])) + Math.max(...q.map(v => v[i]))) / 2), [w, h] = t % 2 ? [m.body[1], m.body[0]] : m.body, wide = s ? s * pitch / 2 + .4 : 0, bx = [mid[0] - Math.max(w, t % 2 ? 0 : wide), mid[1] - Math.max(h, t % 2 ? wide : 0), mid[0] + Math.max(w, t % 2 ? 0 : wide), mid[1] + Math.max(h, t % 2 ? wide : 0)];
    if (p.some(v => v[0] < 1 || v[0] > cols || v[1] < 1 || v[1] > rows) || need.keep.some(k => hits(bx, k)) || p.some(v => Object.values(need.at).some(o => o[0] == v[0] && o[1] == v[1]))) continue;
    if ((m.near || []).every(([a, b, d]) => !need.at[b] || Math.hypot(...XY(pads[a]).map((v, i) => v - XY(need.at[b])[i])) <= d)) l.push({ c, r, t, s, pads, bx }); } if (!l.length) throw Error('No place for ' + id); return l; };
  const hits = (a, b) => a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6;
  const ids = Object.keys(need.move), SPOT = Object.fromEntries(ids.map(id => [id, spotsOf(id)])), free = Object.keys(need.nets).filter(n => need.nets[n].pins?.length > 1);
  const padsOf = s => Object.assign({}, need.at, ...ids.map(id => s.place[id].pads)), fits = s => ids.every((a, i) => ids.slice(i + 1).every(b => !hits(s.place[a].bx, s.place[b].bx)));
  const chain = (s, v, n) => [...s.order[v][n]].map(k => k == '*' ? s.pin[n] : k); // * stands for the pin of the board
  const wiresOf = (s, v) => Object.keys(s.order[v]).flatMap(n => { const l = chain(s, v, n); return l.slice(1).map((b, i) => ({ net: n, a: l[i], b })); });


  // A quick score with straight lines. It is only there to compare many layouts.
  function guess(s) {
    const at = padsOf(s), P = {}; for (const k in at) P[k] = XY(at[k]); let c = 0;
    for (const v of kinds) { const W = wiresOf(s, v), used = new Set(W.flatMap(w => [w.a, w.b])), l = W.map(w => [P[w.a], P[w.b], w]); c += 120 * parted(W).length;
      for (const k of need.always || []) used.add(k);
      for (let i = 0; i < l.length; i++) { const [a, b, w] = l[i]; c += Math.hypot(a[0] - b[0], a[1] - b[1]) * .35; for (const k of used) if (k != w.a && k != w.b && segDist(P[k], a, b) < SOLDER.clear) c += 14; for (let j = i + 1; j < l.length; j++) if (segCross(a, b, l[j][0], l[j][1])) c += 45; } }
    return c / kinds.length;
  }
  const copy = s => ({ place: { ...s.place }, pin: { ...s.pin }, order: Object.fromEntries(kinds.map(v => [v, Object.fromEntries(Object.entries(s.order[v]).map(([n, l]) => [n, [...l]]))])) });
  function search({ seed = 1, steps = 200000, hot = 60 } = {}) {
    let q = seed * 7919 + 17; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n), any = l => l[I(l.length)];
    let s, tries = 0; do { if (++tries > 50000) throw Error('Parts do not fit together on this board'); s = { place: Object.fromEntries(ids.map(id => [id, any(SPOT[id])])), pin: {}, order: {} }; } while (!fits(s));
    const taken = new Set(Object.values(need.nets).filter(n => n.pins?.length == 1).map(n => n.pins[0])); const give = l => { if (!l.length) return true; const n = l[0]; for (const p of need.nets[n].pins) if (!taken.has(p)) { taken.add(p); s.pin[n] = p; if (give(l.slice(1))) return true; taken.delete(p); } return false; }; if (!give([...free].sort((a, b) => need.nets[a].pins.length - need.nets[b].pins.length))) throw Error('Not enough pins');
    for (const n in need.nets) if (need.nets[n].pins?.length == 1) s.pin[n] = need.nets[n].pins[0];
    for (const v of kinds) s.order[v] = Object.fromEntries(Object.entries(need.nets).map(([n, o]) => [n, [...(o.pins ? ['*'] : []), ...o.pads]]));
    let g = guess(s), best = s, bg = g; const long = kinds.flatMap(v => Object.keys(s.order[v]).filter(n => s.order[v][n].length > 2).map(n => [v, n]));
    for (let t = 0; t < steps; t++) { const T = hot * (.4 / hot) ** (t / steps), z = copy(s), m = R();
      if (m < .3) { const id = any(ids), p = z.place[id]; if (R() < .3) z.place[id] = any(SPOT[id]); else { const l = SPOT[id].filter(o => Math.abs(o.c - p.c) + Math.abs(o.r - p.r) <= 2); z.place[id] = any(l); } if (!fits(z)) continue; }
      else if (m < .4 && free.length) { const n = any(free), p = any(need.nets[n].pins), o = free.find(k => k != n && z.pin[k] == p); if (o) { if (!need.nets[o].pins.includes(z.pin[n])) continue; z.pin[o] = z.pin[n]; } z.pin[n] = p; }
      else { const [v, n] = any(long), l = z.order[v][n]; if (R() < .5) { const i = I(l.length), [k] = l.splice(i, 1); l.splice(I(l.length + 1), 0, k); } else { let i = I(l.length), j = I(l.length); if (i > j) [i, j] = [j, i]; l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse()); } if (R() < .4) for (const u of kinds) if (u != v && z.order[u][n]?.length == l.length) z.order[u][n] = [...l]; }
      const k = guess(z); if (k <= g || R() < Math.exp((g - k) / T)) { s = z; g = k; if (g < bg) { best = s; bg = g; } } }
    return { s: best, guess: bg };
  }

  // The real ways. A wire never lies on a solder point of another wire. It goes around, and it may lie over another wire only when there is no better way.
  const nx = Math.floor((2 * half[0] - 2 * SOLDER.edge) / SOLDER.step) + 1, ny = Math.floor((2 * half[1] - 2 * SOLDER.edge) / SOLDER.step) + 1, gx = i => (i - (nx - 1) / 2) * SOLDER.step, gy = j => (j - (ny - 1) / 2) * SOLDER.step, DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function router(s, v, { cross = 34, turn = 1.6, ways = {} } = {}) {
    const at = padsOf(s); let W = wiresOf(s, v); const used = [...new Set([...W.flatMap(w => [w.a, w.b]), ...(need.always || [])])], P = Object.fromEntries(used.map(k => [k, XY(at[k])])), N = nx * ny, near = Array.from({ length: N }, () => null), G = new Float64Array(N * 9), seen = new Int32Array(N * 9), from = new Int32Array(N * 9); let stamp = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = [gx(i), gy(j)], l = used.filter(k => Math.hypot(p[0] - P[k][0], p[1] - P[k][1]) < SOLDER.clear); near[j * nx + i] = l.length ? l.map(k => used.indexOf(k)) : need.posts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + SOLDER.wire) ? [-1] : null; }
    const cells = p => { const l = new Set(); for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], [x0, x1] = [a[0], b[0]].sort((c, d) => c - d), [y0, y1] = [a[1], b[1]].sort((c, d) => c - d), g = (v, n) => v / SOLDER.step + (n - 1) / 2, e = SOLDER.beside; for (let j = Math.max(0, Math.floor(g(y0 - e, ny))); j <= Math.min(ny - 1, Math.ceil(g(y1 + e, ny))); j++) for (let i = Math.max(0, Math.floor(g(x0 - e, nx))); i <= Math.min(nx - 1, Math.ceil(g(x1 + e, nx))); i++) if (segDist([gx(i), gy(j)], a, b) < e - .01) l.add(j * nx + i); } return l; };
    let eager = 1.7, paths = W.map(() => null), on = W.map(() => null); const busy = new Float32Array(N);
    const find = (w, i0, press) => { // The cheapest way between two points, with a price for each turn and each wire below
      const [A, B] = [P[w.a], P[w.b]], ia = used.indexOf(w.a), ib = used.indexOf(w.b), ok = c => { const l = near[c]; if (!l) return true; for (const k of l) if (k != ia && k != ib) return false; return true; }, base = ++stamp, heap = [], push = (f, c) => { heap.push([f, c]); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; heap[i] = [f, c]; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= l[0]) break; heap[i] = heap[k]; i = k; } heap[i] = l; } return t; };
      const h = c => { const u = gx(c % nx) - B[0], v = gy(c / nx | 0) - B[1]; return eager * Math.sqrt(u * u + v * v); }; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = Math.hypot(gx(i) - A[0], gy(j) - A[1]), c = j * nx + i; if (d < SOLDER.step * .75 && ok(c)) { const q = c * 9 + 8; G[q] = d; seen[q] = base; from[q] = -1; push(d + h(c), q); } }
      let end = -1; while (heap.length) { const [f, q] = pop(), c = Math.floor(q / 9), d = q % 9; if (f > G[q] + h(c) + 1e-6) continue; if (h(c) < SOLDER.step * .75 * eager) { end = q; break; } const x = c % nx, y = c / nx | 0;
        for (let e = 0; e < 8; e++) { const [dx, dy] = DIR[e], X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const z = Y * nx + X; if (!ok(z)) continue; const u = d == 8 ? 0 : Math.min(Math.abs(d - e), 8 - Math.abs(d - e)); if (u > 2) continue; const g = G[q] + (dx && dy ? 1.41421356 : 1) * SOLDER.step + (u ? turn * u : 0) + Math.max(0, busy[z] - busy[c]) * cross * press + busy[z] * SOLDER.step * 1.5 * press, k = z * 9 + e; if (seen[k] != base || g < G[k] - 1e-9) { seen[k] = base; G[k] = g; from[k] = q; push(g + h(z), k); } } }
      if (end < 0) return null; const l = []; for (let q = end; q >= 0; q = from[q]) l.push([gx(Math.floor(q / 9) % nx), gy(Math.floor(q / 9) / nx | 0)]); l.reverse(); return [A, ...l, B]; };
    const clean = (a, b, w) => used.every(k => k == w.a || k == w.b || segDist(P[k], a, b) >= SOLDER.clear - .02) && need.posts.every(q => segDist(q, a, b) >= q[2] + SOLDER.wire - .02);
    const boxes = new WeakMap(), box = p => { let b = boxes.get(p); if (!b) boxes.set(p, b = boxOf(p)); return b; };
    const cost = (p, i) => { let c = lineLen(p) + turn * 1.6 * (p.length - 2); const x = boxOf(p); for (let j = 0; j < paths.length; j++) if (j != i && paths[j] && !apart2(x, box(paths[j]), SOLDER.beside)) c += cross * lineCross(p, paths[j]) + 4 * tight(p, paths[j], W[i], W[j]); return c; };
    const tight = (p, q, w, v) => { let n = 0; for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) { const a = p[i - 1], b = p[i], c = q[j - 1], d = q[j], e0 = SOLDER.beside; if (Math.min(a[0], b[0]) > Math.max(c[0], d[0]) + e0 || Math.min(c[0], d[0]) > Math.max(a[0], b[0]) + e0 || Math.min(a[1], b[1]) > Math.max(c[1], d[1]) + e0 || Math.min(c[1], d[1]) > Math.max(a[1], b[1]) + e0 || segCross(a, b, c, d)) continue; const e = Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b)); if (e < SOLDER.beside - .05 && ![w.a, w.b].some(k => (k == v.a || k == v.b) && [[a, c, d], [b, c, d], [c, a, b], [d, a, b]].some(([p0, x, y]) => segDist(p0, x, y) == e && Math.hypot(p0[0] - P[k][0], p0[1] - P[k][1]) < 2))) n++; } return n; };
    const simple = (p, i) => { let best = p, c = cost(p, i); for (let go = true; go;) { go = false; for (let a = 0; a < best.length - 2 && !go; a++) for (let b = best.length - 1; b > a + 1; b--) { if (!clean(best[a], best[b], W[i])) continue; const q = [...best.slice(0, a + 1), ...best.slice(b)]; const d = cost(q, i); if (d <= c + 1e-9) { best = q; c = d; go = true; break; } } } return best; };
    const lay = i => { if (on[i]) for (const c of on[i]) busy[c]++; }, lift = i => { if (on[i]) for (const c of on[i]) busy[c]--; }, extra = i => cost(paths[i], i) - lineLen(paths[i]);
    const again = (l, press = 1) => { let moved = 0; for (const i of l) { lift(i); const was = paths[i], raw = find(W[i], i, press); if (!raw) { lay(i); if (!was) return -1; continue; } const p = simple(raw.filter((q, j) => !j || j == raw.length - 1 || Math.abs((q[0] - raw[j - 1][0]) * (raw[j + 1][1] - q[1]) - (q[1] - raw[j - 1][1]) * (raw[j + 1][0] - q[0])) > 1e-6), i); if (!was || cost(p, i) < cost(was, i) - 1e-6) { paths[i] = p; on[i] = cells(p); moved++; } lay(i); } return moved; };
    const known = W.map(w => ways[[w.a, w.b].join()] || ways[[w.b, w.a].join()]?.slice().reverse()); known.forEach((p, i) => { if (p) { paths[i] = p; on[i] = cells(p); lay(i); } }); // Start from ways that exist already
    const all = (rounds = 8) => { const d = w => Math.hypot(P[w.a][0] - P[w.b][0], P[w.a][1] - P[w.b][1]), l = W.map((_, i) => i).sort((a, b) => d(W[a]) - d(W[b])); for (let r = 0; r < rounds; r++) { const m = again(r ? l.sort((a, b) => extra(b) - extra(a)) : l, Math.min(1, .5 + r * .25)); if (m < 0) return null; if (!m && r > 2) break; } return result(); };
    const result = () => { const wires = W.map((w, i) => ({ ...w, path: paths[i].map(q => q.map(v => +v.toFixed(2))) })); return { J: judge(wires, at), wires }; };
    // Try another order of the points in one connection. Only the wires that change get a new way, and then the wires that they touch.
    const swap = z => { const V = wiresOf(z, v), key = w => [w.a, w.b].sort().join(), old = new Map(W.map((w, i) => [key(w), i])), keep = { W, paths, on, busy: busy.slice() }, next = V.map(w => old.get(key(w)) ?? -1), gone = W.map((_, i) => i).filter(i => !next.includes(i)); gone.forEach(lift);
      const flip = (w, i) => W[i].a == w.a ? paths[i] : [...paths[i]].reverse(), np = V.map((w, i) => next[i] < 0 ? null : flip(w, next[i])), no = next.map(i => i < 0 ? null : on[i]); W = V; paths = np; on = no; const fresh = next.flatMap((i, j) => i < 0 ? [j] : []); let ok = again(fresh) >= 0;
      if (ok) { const near2 = W.map((_, i) => i).filter(i => !fresh.includes(i) && fresh.some(j => lineCross(paths[i], paths[j]))); again(near2); again(fresh); } return { r: ok ? result() : null, undo: () => { ({ W, paths, on } = keep); busy.set(keep.busy); } }; };
    return { all, again, swap, result, exact: () => { eager = 1; }, order: () => W.map((_, i) => i).sort((a, b) => extra(b) - extra(a)) };
  }
  const route = (s, v, o) => router(s, v, o).all();
  function refine(s, v, { seed = 1, ms = 20000 } = {}) { // Starts from the quick result and keeps only what makes the real wires better
    let q = seed * 104729 + 5; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n); s = copy(s); const G = router(s, v); let best = G.all(), cur = best; if (!best) return null; const long = Object.keys(s.order[v]).filter(n => s.order[v][n].length > 2), end = Date.now() + ms, t0 = Date.now(); let bestS = s, n = 0;
    while (Date.now() < end) { n++; const z = copy(s), l = z.order[v][long[R() < .75 ? long.reduce((a, k, i) => s.order[v][k].length > s.order[v][long[a]].length ? i : a, 0) * (R() < .6) || I(long.length) : I(long.length)]]; if (R() < .5) { const [k] = l.splice(I(l.length), 1); l.splice(I(l.length + 1), 0, k); } else { let i = I(l.length), j = I(l.length); if (i > j) [i, j] = [j, i]; l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse()); }
      const { r, undo } = G.swap(z), T = 18 * (1 - (Date.now() - t0) / ms) + .1; if (r && (r.J.score <= cur.J.score || R() < Math.exp((cur.J.score - r.J.score) / T))) { s = z; cur = r; if (r.J.score < best.J.score) { best = r; bestS = z; } } else undo(); }
    const F = router(bestS, v); F.exact(); const last = F.all(10); if (last && last.J.score < best.J.score) best = last; return { ...best, s: bestS, tries: n };
  }
  // Another variant: leave one connection out and join its point to the end of another one. Every other wire stays where it is.
  function variant(s, wires, name) {
    const { without, join: [net, pad] } = need.variants[name], ways = Object.fromEntries(wires.map(w => [[w.a, w.b].join(), w.path])); let best = null;
    for (const front of [true, false]) { const z = copy(s), l = z.order[kinds[0]][net]; delete z.order[kinds[0]][without]; front ? l.unshift(pad) : l.push(pad); const G = router(z, kinds[0], { ways }), W = wiresOf(z, kinds[0]), i = W.findIndex(w => w.a == pad || w.b == pad); G.exact(); if (G.again([i]) < 0) continue; const o = G.result(); if (!best || o.J.score < best.J.score) best = o; }
    return best;
  }
  return { search, route, refine, variant, judge, padsOf, wiresOf, guess, XY, SPOT };
}

// ---- From a plan to wires that a person can follow. A plan holds the places (at), the pins (pin) and the wires of each variant.
// Which points must be joined in this variant
export const netsOf = (need, plan, v) => { const { without, join } = need.variants[v], l = {}; for (const n in need.nets) if (n != without) l[n] = [...(need.nets[n].pins ? [plan.pin[n]] : []), ...need.nets[n].pads, ...(join?.[0] == n ? [join[1]] : [])]; return l; };
// Ground first, then signals, then power. Each connection grows from the board pin or from its first point, so every wire starts where solder already is.
export function wireOrder(need, plan, v) {
  const out = []; for (const job of ['g', 's', 'p']) for (const [n, o] of Object.entries(need.nets)) { if (o.job != job) continue; let l = plan.wires[v].filter(w => w.net == n); if (!l.length) continue; const root = o.pins ? plan.pin[n] : o.pads[0], todo = [root];
    while (todo.length) { const a = todo.pop(), next = l.filter(w => w.a == a || w.b == a); l = l.filter(w => !next.includes(w)); for (const w of next) { const turn = w.a != a, b = turn ? w.a : w.b; out.push({ id: `${job}_${b}`, job, net: n, a, b, path: turn ? [...w.path].reverse() : w.path }); todo.push(b); } } }
  return out;
}
