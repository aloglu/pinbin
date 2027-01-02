// The route planner for a board that you solder. It knows no project. The data says which points there are, what connects to what,
// which parts may move and which pins may swap. The planner chooses their places, the order of the points in each connection, and the
// way of every wire on the back. It works in millimeters from the middle of the board, seen from the side with the parts.
import { partOrder } from '../static/js/engine/project.js';
import { QUARTER, legsAt, lieOf } from '../static/js/engine/fit.js';
import { footprint } from '../static/js/engine/own-shape.js';
import { SOLDER, lineCross, lineLen, segCross, segDist, solderCheck } from '../static/js/engine/solder.js';
import { bodyBoxOf, canOverlap, hits, hitsRow, padsOf, spansOf } from '../static/js/engine/solder-fit.js';
import { makeSolder, planCables, solderCast, wireFault } from '../static/js/engine/solder-project.js';

class NoLayout extends Error {}

const boxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; }, apart2 = (a, b, e) => a[0] > b[2] + e || b[0] > a[2] + e || a[1] > b[3] + e || b[1] > a[3] + e;
const postBox = ([x, y, r]) => [x - r, y - r, x + r, y + r];

export function solderer(need) {
  const { cols, rows } = need, { XY, half, parted, judge } = solderCheck(need), pitch = need.pitch, kinds = Object.keys(need.variants).slice(0, 1); // The first variant is planned in full. Each other one keeps all its wires and changes only one.
  const turnOf = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x];
  const postBoxes = (need.posts || []).map(postBox), fixedHoles = new Set(Object.values(need.at).map(o => `${o[0]},${o[1]}`));
  const edgeOk = (p, e) => !e || (e == 'left' ? Math.min(...p.map(v => v[0])) == 1 : e == 'right' ? Math.max(...p.map(v => v[0])) == cols : e == 'top' ? Math.min(...p.map(v => v[1])) == 1 : Math.max(...p.map(v => v[1])) == rows);
  const spotsOf = id => {
    const m = need.move[id], l = [];
    for (const t of m.turns) for (const s of m.spans || [0]) {
      const rel = m.box ? m.box(t, s) : null;
      for (let c = 1; c <= cols; c++) for (let r = 1; r <= rows; r++) { // Every place where this part fits, away from everything that does not move
        const pads = Object.fromEntries(Object.entries(m.pads).map(([k, [x, y]]) => { const [a, b] = turnOf([x === 'n' ? s : x, y], t); return [k, [c + a, r + b]]; })), p = Object.values(pads);
        if (p.some(v => v[0] < 1 || v[0] > cols || v[1] < 1 || v[1] > rows || fixedHoles.has(`${v[0]},${v[1]}`)) || !edgeOk(p, m.edge)) continue;
        let bx;
        if (rel) { const [ox, oy] = XY([c, r]); bx = [ox + rel[0], oy + rel[1], ox + rel[2], oy + rel[3]]; }
        else { const q = p.map(XY), mid = [0, 1].map(i => (Math.min(...q.map(v => v[i])) + Math.max(...q.map(v => v[i]))) / 2), [w, h] = t % 2 ? [m.body[1], m.body[0]] : m.body, wide = s ? s * pitch / 2 + .4 : 0; bx = [mid[0] - Math.max(w, t % 2 ? 0 : wide), mid[1] - Math.max(h, t % 2 ? wide : 0), mid[0] + Math.max(w, t % 2 ? 0 : wide), mid[1] + Math.max(h, t % 2 ? wide : 0)]; }
        // A hand layout may overhang the edge. Keep it if the saved-plan
        // checks allow it. New locations still use the normal search limits.
        const keep = m.saved?.x == c && m.saved.y == r && (m.saved.turn || 0) == t && (!s || m.saved.span == s);
        if (!keep && (need.keep.some(k => hits(bx, k)) || (m.box && (bx[0] < -half[0] - 1.5 || bx[2] > half[0] + 1.5 || bx[1] < -half[1] - 1.5 || bx[3] > half[1] + 1.5)))) continue;
        if ((need.posts || []).some((q, i) => !keep && hits(bx, postBoxes[i]) || p.some(v => { const u = XY(v); return Math.hypot(u[0] - q[0], u[1] - q[1]) < q[2] + SOLDER.pad - (keep ? .05 : 0); }))) continue;
        if ((m.near || []).every(([a, b, d]) => !need.at[b] || Math.hypot(...XY(pads[a]).map((v, i) => v - XY(need.at[b])[i])) <= d)) l.push({ c, r, t, s, pads, bx, rows: m.rows?.(c, r, t) || [], holes: p.map(v => v[0] * 128 + v[1]) });
      }
    }
    if (!l.length) throw new NoLayout('No place for ' + id);
    return l;
  };
  const ids = Object.keys(need.move), SPOT = Object.fromEntries(ids.map(id => [id, spotsOf(id)])), free = Object.keys(need.nets).filter(n => need.nets[n].pins?.length > 1);
  const padsOf = s => Object.assign({}, need.at, ...ids.map(id => s.place[id].pads));
  const clash = (a, b, ia, ib, gap = need.gap || 0) => {
    if (a.holes.some(h => b.holes.includes(h))) return true;
    if (!b.rows.length && a.rows.some(x => hitsRow(x, b.bx)) || !a.rows.length && b.rows.some(x => hitsRow(x, a.bx))) return true; // A low part may stand below a raised one, but not inside its sockets
    if (need.over && need.over(ia, ib)) return false;
    return hits(a.bx, b.bx, gap);
  };
  const fitsOne = (s, id, spot) => ids.every(b => b == id || !clash(spot, s.place[b], id, b));
  const chain = (s, v, n) => [...s.order[v][n]].map(k => k == '*' ? s.pin[n] : k); // * stands for the pin of the board
  const wiresOf = (s, v) => Object.keys(s.order[v]).flatMap(n => { const l = chain(s, v, n); return l.slice(1).map((b, i) => ({ net: n, a: l[i], b })); });
  const nearPairs = need.near || []; // [[padA, padB, maxMm]] between movable parts

  // A quick score with straight lines. It is only there to compare many layouts.
  function guess(s) {
    const at = padsOf(s), P = {}; for (const k in at) P[k] = XY(at[k]); let c = 0;
    for (const [a, b, lim] of nearPairs) if (P[a] && P[b]) { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (d > lim) c += (d - lim) * 18; }
    for (const v of kinds) { const W = wiresOf(s, v), used = new Set(W.flatMap(w => [w.a, w.b])), l = W.map(w => [P[w.a], P[w.b], w]); c += 120 * parted(W).length;
      for (const k of need.always || []) used.add(k);
      for (let i = 0; i < l.length; i++) { const [a, b, w] = l[i]; c += Math.hypot(a[0] - b[0], a[1] - b[1]) * .35; for (const k of used) if (k != w.a && k != w.b && segDist(P[k], a, b) < SOLDER.clear) c += 14; for (let j = i + 1; j < l.length; j++) if (segCross(a, b, l[j][0], l[j][1])) c += 45; } }
    return c / kinds.length;
  }
  const copy = s => ({ place: { ...s.place }, pin: { ...s.pin }, order: Object.fromEntries(kinds.map(v => [v, Object.fromEntries(Object.entries(s.order[v]).map(([n, l]) => [n, [...l]]))])) });
  function initial(I) { // Largest bodies / fewest choices first, so tight boards still find a starting layout
    const order = [...ids].sort((a, b) => SPOT[a].length - SPOT[b].length);
    for (let attempt = 0; attempt < 200; attempt++) {
      const place = {}; let ok = true;
      for (const id of order) {
        const list = SPOT[id], start = I(list.length); let pick = null;
        for (let k = 0; k < list.length; k++) { const cand = list[(start + k) % list.length]; if (Object.entries(place).every(([b, q]) => !clash(cand, q, id, b))) { pick = cand; break; } }
        if (!pick) { ok = false; break; }
        place[id] = pick;
      }
      if (ok) return place;
    }
    throw new NoLayout('Parts do not fit together on this board');
  }
  function search({ seed = 1, steps = 200000, hot = 60, ms = Infinity } = {}) {
    let q = seed * 7919 + 17; const R = () => (q = Math.imul(q ^ q >>> 15, 1 | q), q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q, ((q ^ q >>> 14) >>> 0) / 4294967296), I = n => Math.floor(R() * n), any = l => l[I(l.length)];
    let s = { place: initial(I), pin: {}, order: {} };
    const taken = new Set(Object.values(need.nets).filter(n => n.pins?.length == 1).map(n => n.pins[0])); const give = l => { if (!l.length) return true; const n = l[0]; for (const p of need.nets[n].pins) if (!taken.has(p)) { taken.add(p); s.pin[n] = p; if (give(l.slice(1))) return true; taken.delete(p); } return false; }; if (!give([...free].sort((a, b) => need.nets[a].pins.length - need.nets[b].pins.length))) throw new NoLayout('Not enough pins');
    for (const n in need.nets) if (need.nets[n].pins?.length == 1) s.pin[n] = need.nets[n].pins[0];
    for (const v of kinds) s.order[v] = Object.fromEntries(Object.entries(need.nets).map(([n, o]) => [n, [...(o.pins ? ['*'] : []), ...o.pads]]));
    let g = guess(s), best = s, bg = g; const long = kinds.flatMap(v => Object.keys(s.order[v]).filter(n => s.order[v][n].length > 2).map(n => [v, n]));
    const t0 = Date.now(); let late = 0;
    for (let t = 0; t < steps && late < 1; t++) {
      if (ms < Infinity && t % 128 == 127) late = (Date.now() - t0) / ms;
      const T = hot * (.4 / hot) ** Math.max(t / steps, late), z = copy(s), m = R();
      if (ids.length && (m < .3 || !free.length && !long.length)) {
        const id = any(ids), p = z.place[id];
        const cand = R() < .3 ? any(SPOT[id]) : any(SPOT[id].filter(o => Math.abs(o.c - p.c) + Math.abs(o.r - p.r) <= 2));
        if (!cand || !fitsOne(z, id, cand)) continue;
        z.place[id] = cand;
      } else if (m < .4 && free.length) {
        const n = any(free), p = any(need.nets[n].pins), o = free.find(k => k != n && z.pin[k] == p);
        if (o) { if (!need.nets[o].pins.includes(z.pin[n])) continue; z.pin[o] = z.pin[n]; }
        z.pin[n] = p;
      } else if (long.length) {
        const [v, n] = any(long), l = z.order[v][n];
        if (R() < .5) { const i = I(l.length), [k] = l.splice(i, 1); l.splice(I(l.length + 1), 0, k); }
        else { let i = I(l.length), j = I(l.length); if (i > j) [i, j] = [j, i]; l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse()); }
        if (R() < .4) for (const u of kinds) if (u != v && z.order[u][n]?.length == l.length) z.order[u][n] = [...l];
      } else continue;
      const k = guess(z); if (k <= g || R() < Math.exp((g - k) / T)) { s = z; g = k; if (g < bg) { best = s; bg = g; } }
    }
    return { s: best, guess: bg };
  }

  // The real ways. A wire never lies on a solder point of another wire. It goes around, and it may lie over another wire only when there is no better way.
  const nx = Math.floor((2 * half[0] - 2 * SOLDER.edge) / SOLDER.step) + 1, ny = Math.floor((2 * half[1] - 2 * SOLDER.edge) / SOLDER.step) + 1, gx = i => (i - (nx - 1) / 2) * SOLDER.step, gy = j => (j - (ny - 1) / 2) * SOLDER.step, DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function router(s, v, { cross = 34, turn = 1.6, ways = {}, wires } = {}) {
    const at = padsOf(s); let W = wires || wiresOf(s, v); const used = [...new Set([...W.flatMap(w => [w.a, w.b]), ...(need.always || [])])], P = Object.fromEntries(used.map(k => [k, XY(at[k])])), N = nx * ny, near = Array.from({ length: N }, () => null), G = new Float64Array(N * 9), seen = new Int32Array(N * 9), from = new Int32Array(N * 9); let stamp = 0;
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
    while (long.length && Date.now() < end) { n++; const z = copy(s), l = z.order[v][long[R() < .75 ? long.reduce((a, k, i) => s.order[v][k].length > s.order[v][long[a]].length ? i : a, 0) * (R() < .6) || I(long.length) : I(long.length)]]; if (R() < .5) { const [k] = l.splice(I(l.length), 1); l.splice(I(l.length + 1), 0, k); } else { let i = I(l.length), j = I(l.length); if (i > j) [i, j] = [j, i]; l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse()); }
      const { r, undo } = G.swap(z), T = 18 * (1 - (Date.now() - t0) / ms) + .1; if (r && (r.J.score <= cur.J.score || R() < Math.exp((cur.J.score - r.J.score) / T))) { s = z; cur = r; if (r.J.score < best.J.score) { best = r; bestS = z; } } else undo(); }
    const F = router(bestS, v); F.exact(); const last = F.all(10); if (last && last.J.score < best.J.score) best = last; return { ...best, s: bestS, tries: n };
  }
  // Another variant: leave one connection out and join its point to the end of another one. Every other wire stays where it is.
  function variant(s, wires, name) {
    const { without, join: [net, pad] } = need.variants[name], ways = Object.fromEntries(wires.map(w => [[w.a, w.b].join(), w.path])); let best = null;
    for (const front of [true, false]) { const z = copy(s), l = z.order[kinds[0]][net]; delete z.order[kinds[0]][without]; front ? l.unshift(pad) : l.push(pad); const G = router(z, kinds[0], { ways }), W = wiresOf(z, kinds[0]), i = W.findIndex(w => w.a == pad || w.b == pad); G.exact(); if (G.again([i]) < 0) continue; const o = G.result(); if (!best || o.J.score < best.J.score) best = o; }
    return best;
  }
  // General variant: keep every wire from the base variant whose two ends still share the same net, and route only the new or changed connections
  function routeVariant(s, wires, varNets) {
    const ways = Object.fromEntries(wires.map(w => [[w.a, w.b].join(), w.path])), v0 = kinds[0], base = s.order[v0], order = {}, at = padsOf(s);
    for (const [n, pads] of Object.entries(varNets)) {
      if (pads.length < 2) continue;
      const keep = (base[n] || []).filter(k => pads.includes(k)), extra = pads.filter(k => !keep.includes(k));
      if (!extra.length) { order[n] = keep; continue; }
      const list = [...keep];
      for (const pad of extra) { // Attach each added pad to the nearest end so unchanged wires stay intact
        if (!list.length) { list.push(pad); continue; }
        const p = XY(at[pad]), d0 = Math.hypot(p[0] - XY(at[list[0]])[0], p[1] - XY(at[list[0]])[1]), d1 = Math.hypot(p[0] - XY(at[list.at(-1)])[0], p[1] - XY(at[list.at(-1)])[1]);
        d0 < d1 ? list.unshift(pad) : list.push(pad);
      }
      order[n] = list;
    }
    const z = { ...copy(s), order: { [v0]: order } }, G = router(z, v0, { ways }), W = wiresOf(z, v0), fresh = W.map((w, i) => ways[[w.a, w.b].join()] || ways[[w.b, w.a].join()] ? -1 : i).filter(i => i >= 0);
    G.exact();
    if (!fresh.length) return G.result();
    return G.again(fresh) < 0 ? G.all(8) : G.result();
  }
  return { router, clash, search, route, refine, variant, routeVariant, judge, padsOf, wiresOf, guess, XY, SPOT };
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

// ---- Plan a whole project on a board for solder, from its data alone
function pinLines(legs) { // Split a socketed part's legs into straight consecutive rows of pins
  const used = new Set(), out = [], by = (k, s) => {
    const groups = {}; for (const l of legs) if (!used.has(l[0])) (groups[l[k]] ||= []).push(l);
    for (const g of Object.values(groups)) {
      g.sort((a, b) => a[s] - b[s]); let run = [g[0]];
      const flush = () => { if (run.length > 1) { run.forEach(l => used.add(l[0])); out.push({ x: run[0][1], y: run[0][2], dt: k == 2 ? 0 : 1, len: run.length, names: run.map(l => l[0]) }); } };
      for (let i = 1; i < g.length; i++) if (g[i][s] == g[i - 1][s] + 1) run.push(g[i]); else { flush(); run = [g[i]]; }
      flush();
    }
  };
  by(2, 1); by(1, 2); return out;
}

function matchRows(data, cast) { // Pair every seated socket row (without legs of its own, and not a pin header) with its pin line on a socketed part
  const seats = Object.values(cast).filter(o => !o.beside && o.f.seat && o.f.legs), rows = Object.values(cast).filter(o => !o.beside && o.f.row && (o.f.contact || 'socket') == 'socket' && !Object.keys(o.legs || {}).length);
  const lines = Object.fromEntries(seats.map(s => [s.id, pinLines(s.f.legs)])), map = Object.fromEntries(seats.map(s => [s.id, []])), taken = new Set();
  const ptsOf = id => (data.solder || []).find(s => s.on.includes(id))?.pts || [];
  for (const r of rows) {
    const pts = ptsOf(r.id), hinted = r.under || pts.map(k => k.split('.')[0]).find(id => lines[id]);
    const pool = hinted ? [[hinted, lines[hinted]]] : Object.entries(lines);
    let pick = null;
    for (const [sid, ls] of pool) for (let i = 0; i < ls.length; i++) {
      const key = `${sid}:${i}`, ln = ls[i];
      if (taken.has(key) || ln.len != r.n) continue;
      if (pts.length && pts.every(k => k.startsWith(sid + '.') && ln.names.includes(k.split('.')[1]))) { pick = [sid, i, ln]; break; }
      pick ||= [sid, i, ln];
    }
    if (!pick) return { bad: `${r.id} has no matching row of ${r.n} pins on a socketed part. Name the part in under` };
    taken.add(`${pick[0]}:${pick[1]}`); map[pick[0]].push({ rowId: r.id, dx: pick[2].x, dy: pick[2].y, dt: pick[2].dt });
  }
  for (const [sid, ls] of Object.entries(lines)) if (ls.some((_, i) => !taken.has(`${sid}:${i}`))) return { bad: `${sid} needs a row of sockets in with for each of its pin rows` };
  return { map };
}

function orderVariantWires(wires, varNets, jobOf, brainId, wiring = {}) { // Ground, signal, power; each wire starts at an already-soldered pad
  const out = [];
  for (const job of ['g', 's', 'p']) for (const [n, pads] of Object.entries(varNets)) {
    if (pads.length < 2 || jobOf(n) != job) continue;
    let left = wires.filter(w => w.net == n); if (!left.length) continue;
    const root = (brainId && pads.find(k => k.startsWith(brainId + '.'))) || pads.find(k => !wiring[k]) || pads[0], todo = [root];
    while (todo.length) {
      const a = todo.pop(), next = left.filter(w => w.a == a || w.b == a); left = left.filter(w => !next.includes(w));
      for (const w of next) { const flip = w.a != a, b = flip ? w.a : w.b; out.push({ net: n, a, b, path: flip ? [...w.path].reverse() : w.path }); todo.push(b); }
    }
  }
  return out;
}

function placeLegless(legless, place, board, XY, boxes) { // Place battery, tape or other legless parts in free board space
  const half = board.size.map(v => v / 2), pBoxes = (board.posts || []).map(postBox), placed = {}, bat = legless.find(o => o.f.power);
  const freeAt = (o, x, y, avoid) => {
    const rel = bodyBoxOf(o, 0, 0), bx = [x + rel[0], y + rel[1], x + rel[2], y + rel[3]];
    if (bx[0] < -half[0] - 1 || bx[2] > half[0] + 1 || bx[1] < -half[1] - 1 || bx[3] > half[1] + 1) return false;
    return !pBoxes.some(p => hits(bx, p)) && !avoid.some(b => hits(bx, b, .4));
  };
  const findSpot = (o, near, avoid) => {
    let best = null, bd = Infinity;
    for (let x = Math.ceil(-half[0] + 4); x <= half[0] - 4; x += 2) for (let y = Math.ceil(-half[1] + 4); y <= half[1] - 4; y += 2) {
      if (!freeAt(o, x, y, avoid)) continue;
      const d = near ? Math.hypot(x - near[0], y - near[1]) : Math.hypot(x, y);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  };
  if (bat) {
    const sock = bat.plug && place[bat.plug], near = sock ? XY([sock.x, sock.y]) : null;
    const lowBoxes = boxes.filter(b => b.z <= (bat.f.z || 0)).map(b => b.bx);
    const pt = findSpot(bat, near, boxes.map(b => b.bx)) || findSpot(bat, near, lowBoxes) || [0, 0];
    placed[bat.id] = { mm: pt };
  }
  for (const o of legless) if (o != bat) {
    if (bat && (o.f.z || 0) <= (bat.f.z || 0)) { placed[o.id] = { mm: [...placed[bat.id].mm] }; continue; } // Tape or pad sitting under the battery
    const pt = findSpot(o, null, boxes.map(b => b.bx)) || [0, 0];
    placed[o.id] = { mm: pt };
  }
  return placed;
}

function placeBeside(beside, board) { // Place external parts neatly around the perfboard: main board on the left, others above
  const [bw, bh] = board.size, placed = {}, gap = 12;
  const sizeOf = o => o.f.offBox ? [o.f.offBox[1] - o.f.offBox[0], o.f.offBox[3] - o.f.offBox[2]] : o.f.size || [20, 14], size = o => sizeOf(o).map(v => +v.toFixed(1));
  // The room that a part takes: its size in the record, and what stands out over its edge in the model, such as a USB socket
  const dims = o => {
    const d = o.p?.m3?.[0] == 'data' && o.p.m3[1], own = o.f.offBox || [0, sizeOf(o)[0], 0, sizeOf(o)[1]], out = d && !o.f.row && footprint(d, lieOf(d, o.f)), b = out ? own.map((v, i) => Math[i % 2 ? 'max' : 'min'](v, out[i])) : own;
    return [b[1] - b[0], b[3] - b[2], -b[0], -b[2]];
  };
  const main = beside.find(o => o.f.supply), others = beside.filter(o => o != main && !o.in);
  if (main) {
    const [w, h, ox, oy] = dims(main);
    placed[main.id] = { off: [+(-bw / 2 - gap - w + ox).toFixed(1), +(-h / 2 + oy).toFixed(1)], size: size(main) };
  }
  if (others.length) {
    const totalW = others.reduce((s, o) => s + dims(o)[0], 0) + gap * (others.length - 1);
    const up = main && -totalW / 2 < -bw / 2 ? Math.max(bh, dims(main)[1]) : bh; // A long row reaches over the main board, so it stays above that one too
    let x = -totalW / 2;
    for (const o of others) {
      const [w, h, ox, oy] = dims(o);
      placed[o.id] = { off: [+(x + ox).toFixed(1), +(-up / 2 - gap - h + oy).toFixed(1)], size: size(o) };
      x += w + gap;
    }
  }
  return placed;
}

// The saved wires of this version. A version can be new, get another id, or be
// the only one left. Then start from the saved version with the most wires in common.
function savedWires(saved, id, nets) {
  if (saved.wires[id]) return saved.wires[id];
  const same = list => list.filter(w => nets[w.net]?.includes(w.a) && nets[w.net].includes(w.b)).length;
  return Object.values(saved.wires).reduce((best, list) => same(list) > same(best) ? list : best, []);
}

// Reconnect a saved tree before trying a new order. Keep each existing branch
// whose endpoints still belong to this net, including a renamed leg.
function repairWires(S, state, v, nets, previous, board, brainId, jobOf, wiring, blocked) {
  const at = S.padsOf(state), old = [], fresh = [], degree = new Map();
  const root = new Map(Object.keys(at).map(k => [k, k]));
  const count = k => degree.get(k) || 0;
  const join = (a, b) => {
    const x = root.get(a), y = root.get(b);
    if (x == y || count(a) >= board.most || count(b) >= board.most) return false;
    for (const [k, r] of root) if (r == y) root.set(k, x);
    for (const k of [a, b]) degree.set(k, count(k) + 1);
    return true;
  };
  for (const w of previous) {
    const pins = nets[w.net];
    if (!Array.isArray(pins)) continue;
    const end = k => {
      if (pins.includes(k)) return k;
      const same = pins.filter(q => q.split('.')[0] == k.split('.')[0]);
      if (same.length == 1) return same[0];
    };
    const a = end(w.a), b = end(w.b);
    if (a && b && join(a, b)) old.push({ ...w, a, b });
  }
  for (const [net, pins] of Object.entries(nets)) {
    // Join disconnected groups at the closest pair of available pads.
    const pairs = [];
    for (const [i, a] of pins.entries()) for (const b of pins.slice(i + 1)) {
      const d = Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]);
      pairs.push({ a, b, d });
    }
    for (const { a, b } of pairs.sort((x, y) => x.d - y.d)) if (join(a, b)) fresh.push({ net, a, b });
  }
  const wires = [...old, ...fresh];
  const check = solderCheck({ ...board, always: Object.keys(at) });
  const ways = {};
  for (const w of old) if (w.path?.length >= 2 && !check.judge([w], at).bad.length) ways[[w.a, w.b].join()] = w.path;
  const missing = wires.flatMap((w, i) => ways[[w.a, w.b].join()] ? [] : [i]);
  if (missing.length) {
    const G = S.router(state, v.id, { wires, ways });
    G.exact();
    for (const i of missing) if (G.again([i]) < 0) {
      blocked?.push(wires[i].b.split('.')[0], wires[i].a.split('.')[0]);
      return null;
    }
    const result = G.result();
    for (const i of missing) wires[i] = result.wires[i];
  }
  if (!fresh.length) return wires;
  // Only rebuild the order of trees with new branches. Other trees may
  // have hand-picked starting points and directions.
  const changed = new Set(fresh.map(w => w.net));
  const ordered = orderVariantWires(wires, nets, jobOf, brainId, wiring);
  const out = wires.filter(w => !changed.has(w.net));
  for (const job of ['g', 's', 'p']) {
    const additions = ordered.filter(w => changed.has(w.net) && jobOf(w.net) == job);
    const next = out.findIndex(w => 'gsp'.indexOf(jobOf(w.net)) > 'gsp'.indexOf(job));
    out.splice(next < 0 ? out.length : next, 0, ...additions);
  }
  return out;
}

function planOneBoard(board, boardCast, data, brainId, variants, ms, saved, local, blocked) {
  const rows = matchRows(data, boardCast); if (rows.bad) return rows;
  const legged = Object.values(boardCast).filter(o => !o.beside && (o.f.legs && (!o.f.row || Object.keys(o.legs).length)));
  const legless = Object.values(boardCast).filter(o => !o.beside && !o.in && !o.f.legs && !o.f.row && !o.f.corner && !o.on);
  const v0 = variants[0], jobOf = n => n == 'GND' || data.nets?.[n]?.job == 'ground' ? 'g' : data.nets?.[n]?.job == 'power' ? 'p' : 's';
  const netsFor = v => {
    const out = {};
    for (const o of legged) for (const [l] of o.f.legs) { const k = `${o.id}.${l}`, n = v.legs && k in v.legs ? v.legs[k] : o.legs[l]; if (n) (out[n] ||= []).push(k); }
    return out;
  };
  const v0Nets = netsFor(v0), always = legged.flatMap(o => o.f.legs.map(([l]) => `${o.id}.${l}`));
  const together = [], near = [];
  for (const o of legged) if (o.helps && boardCast[o.helps]?.f.legs && !boardCast[o.helps].beside) for (const [l] of o.f.legs) {
    const net = v0.legs && `${o.id}.${l}` in v0.legs ? v0.legs[`${o.id}.${l}`] : o.legs[l];
    const target = net && boardCast[o.helps].f.legs.map(([q]) => `${o.helps}.${q}`).find(k => (v0.legs && k in v0.legs ? v0.legs[k] : boardCast[o.helps].legs[k.split('.')[1]]) == net);
    if (target) { together.push([`${o.id}.${l}`, target]); near.push([`${o.id}.${l}`, target, 12]); }
  }
  const move = Object.fromEntries(legged.map(o => [o.id, {
    pads: Object.fromEntries(o.f.legs.map(([l, x, y]) => [`${o.id}.${l}`, [x, y]])),
    saved: saved?.place[o.id],
    turns: o.f.turns || (!saved && o.f.plain && o.f.legs.length == 2 ? [0, 1] : [0, 1, 2, 3]),
    spans: spansOf(o.f),
    box: (t, s) => bodyBoxOf(o, t, s), edge: o.edge,
    ...(rows.map[o.id]?.length && { rows: (c, r, t) => rows.map[o.id].map(sr => rowBox(sr, c, r, t)) }),
  }]));
  const nets = Object.fromEntries(Object.entries(v0Nets).filter(([, l]) => l.length > 1).map(([n, pads]) => [n, { job: jobOf(n), pads }]));
  const baseNeed = { ...board, keep: [], at: {}, always, move, nets, together, near, gap: .4, variants: { [v0.id]: {} } };
  const over = (a, b) => canOverlap(boardCast[a], boardCast[b]);
  const { XY } = solderCheck(board);
  function rowBox(sr, c, r, t) { // The body of a socket row, when the part in it stands at this hole and turn
    const [dx, dy] = QUARTER([sr.dx, sr.dy], t), [x, y] = XY([c + dx, r + dy]), b = bodyBoxOf(boardCast[sr.rowId], (t + sr.dt) % 4);
    return [x + b[0], y + b[1], x + b[2], y + b[3]];
  }
  let S;
  try { S = solderer(saved ? { ...baseNeed, over } : baseNeed); } catch (e) { if (!(e instanceof NoLayout)) throw e; return { bad: e.message }; }
  if (saved) {
    const place = {};
    for (const o of Object.values(boardCast)) {
      const p = saved.place[o.id];
      if (p) place[o.id] = p;
      if (!p && o.seatRow && !local) return null;
      if (!p && !o.in && !o.on && !o.f.corner && !o.f.legs) return null;
    }
    if (local) {
      // Reserve compatible parts first. Try a nearby spot for a missing or
      // conflicting part. Socket rows move with the part that sits in them.
      const spots = {}, loose = [];
      const fits = (id, p) => Object.entries(spots).every(([k, q]) =>
        !S.clash(p, q, id, k, 0));
      for (const { id } of [...legged].sort((a, b) => Number(!!b.f.seat) - Number(!!a.f.seat) || S.SPOT[a.id].length - S.SPOT[b.id].length)) {
        const a = place[id], p = a && S.SPOT[id].find(p => p.c == a.x && p.r == a.y && p.t == (a.turn || 0) && (!p.s || p.s == a.span));
        if (p && id !== local && fits(id, p)) spots[id] = p;
        else loose.push(id);
      }

      for (const id of loose) {
        const a = place[id];
        const distance = p => a ? Math.hypot(p.c - a.x, p.r - a.y) + Number(p.t != a.turn) : 0;
        const p = S.SPOT[id].sort((x, y) => distance(x) - distance(y)).find(p => fits(id, p) && (id !== local || distance(p) > 0));
        if (!p) return null;
        spots[id] = p;
        place[id] = { x: p.c, y: p.r, turn: p.t, ...(p.s && { span: p.s }) };
      }
      for (const [id, list] of Object.entries(rows.map)) for (const sr of list) {
        const p = place[id], turn = p.turn || 0, [dx, dy] = QUARTER([sr.dx, sr.dy], turn);
        const r = place[sr.rowId];
        const next = { x: p.x + dx, y: p.y + dy, turn: (turn + sr.dt) % 4 };
        const holes = at => legsAt(boardCast[sr.rowId].f, at).map(([, x, y]) => [x, y].join()).sort().join(' ');
        if (!r || holes(r) != holes(next)) place[sr.rowId] = next;
      }
    }
    const state = { place: {} }, wires = {};
    for (const o of legged) {
      const p = place[o.id];
      if (!p || !Number.isInteger(p.x) || !Number.isInteger(p.y) || !spansOf(o.f).includes(p.span || 0)) return null;
      state.place[o.id] = { pads: Object.fromEntries(legsAt(o.f, p).map(([n, x, y]) => [o.id + '.' + n, [x, y]])) };
    }
    for (const v of variants) {
      const nets = netsFor(v);
      wires[v.id] = repairWires(S, state, v, nets, savedWires(saved, v.id, nets), board, brainId, jobOf, { ...data.wiring, ...v.wiring }, blocked);
      if (!wires[v.id]) return null;
    }
    return { place, wires };
  }
  const t0 = Date.now(); let best = null, lastErr = 'Parts do not fit together on this board';
  for (let pass = 0; pass < 2 && !best; pass++) {
    if (pass) { if (!legged.some(o => o.f.seat && (o.f.z || 0) >= 4)) break; S = solderer({ ...baseNeed, over }); }
    for (let seed = 1; seed <= 3 && Date.now() - t0 < ms; seed++) {
      const left = Math.max(800, ms - (Date.now() - t0));
      let found; try { found = S.search({ seed, steps: Math.min(80000, 15000 + legged.length * 4000), ms: Math.min(4000, Math.floor(left / 4)) }); } catch (e) { if (!(e instanceof NoLayout)) throw e; lastErr = e.message; continue; }
      const r = S.refine(found.s, v0.id, { seed, ms: Math.min(4000, Math.floor(left / 2)) });
      if (!r || r.J.bad.length) { lastErr = r ? r.J.bad.map(b => wireFault(b, boardCast, v0)).slice(0, 4).join('. ') : 'Wires could not be routed around all points'; continue; }
      const wires = { [v0.id]: orderVariantWires(r.wires, v0Nets, jobOf, brainId, data.wiring) };
      let ok = true;
      for (const v of variants.slice(1)) {
        const vn = netsFor(v), vr = S.routeVariant(r.s, r.wires, vn);
        if (!vr || vr.J.bad.length) { ok = false; lastErr = `Variant ${v.id} could not be routed` + (vr ? '. ' + vr.J.bad.map(b => wireFault(b, boardCast, v)).slice(0, 4).join('. ') : ''); break; }
        wires[v.id] = orderVariantWires(vr.wires, vn, jobOf, brainId, { ...data.wiring, ...v.wiring });
      }
      if (!ok) continue;
      const place = {}, boxes = [];
      for (const o of legged) {
        const p = r.s.place[o.id], hasN = o.f.legs.some(l => l[1] == 'n');
        place[o.id] = { x: p.c, y: p.r, turn: p.t, ...(hasN && { span: p.s }) };
        boxes.push({ id: o.id, z: o.f.z || 0, bx: p.bx }, ...p.rows.map(bx => ({ id: o.id, z: 0, bx })));
        for (const sr of rows.map[o.id] || []) { const [rx, ry] = QUARTER([sr.dx, sr.dy], p.t); place[sr.rowId] = { x: p.c + rx, y: p.r + ry, turn: (p.t + sr.dt) % 4 }; }
      }
      Object.assign(place, placeLegless(legless, place, board, S.XY, boxes));
      if (!best || r.J.score < best.score) best = { place, wires, score: r.J.score, crossings: r.J.crossings };
      if (!r.J.crossings || seed >= 2) break;
    }
  }
  return best ? best : { bad: lastErr };
}

export function repairSolder(data) {
  const saved = data.plan;
  if (!saved?.place || !saved.wires || !!data.boards != !!saved.boards) return null;
  // First keep all positions, then release only conflicts. If a path is
  // blocked, try moving either of its ends before the full search.
  const blocked = [];
  for (const local of [false, true]) {
    const r = planSolder(data, { saved, local, blocked });
    if (r.plan) return r;
  }
  for (const local of new Set(blocked)) {
    const r = planSolder(data, { saved, local });
    if (r.plan) return r;
  }
  return null;
}

// ms: after this time it starts no new search. The server waits 75 seconds, and a slow computer needs more tries
export function planSolder(data, { ms = 40000, saved, local, blocked } = {}) {
  // Keep the authored solder sequence for the steps. Placement and
  // cable choices must not depend on instance names or insertion order.
  const parts = solderCast(data);
  const cast = Object.fromEntries(partOrder(data).map(id => [id, parts[id]]));
  const beside = Object.values(cast).filter(o => o.beside), variants = data.variants || [{ id: 'all' }], brain = Object.values(cast).find(o => o.f.supply);
  const external = board => {
    const out = placeBeside(beside, board);
    for (const o of beside) if (saved?.place[o.id]?.off) out[o.id] = saved.place[o.id];
    return out;
  };
  const validate = plan => {
    if (saved) {
      for (const flag of ['namedWires', 'individualMounts']) if (saved[flag]) plan[flag] = true;
      if (saved.cables && plan.cables) {
        const keep = { ...plan, cables: saved.cables };
        if (variants.every(v => saved.cables[v.id]?.every(w => cast[w.a.split('.')[0]] && cast[w.b.split('.')[0]])) && !makeSolder(data, keep).wrong().length) return { plan: keep };
      }
    }
    const wrong = makeSolder(data, plan).wrong();
    return wrong.length ? { bad: wrong.slice(0, 4).join('. ') } : { plan };
  };
  if (!data.boards) {
    const board = padsOf(data.board).board, r = planOneBoard(board, cast, data, brain?.id, variants, ms, saved, local, blocked);
    if (!r) return { bad: true };
    if (r.bad) return r;
    const place = { ...r.place, ...external(board) };
    const cables = beside.length ? Object.fromEntries(variants.map(v => [v.id, planCables(data, cast, place, null, v, r.wires[v.id])])) : undefined;
    return validate({ place, wires: r.wires, ...(cables && { cables }) });
  }
  const firstBoard = bid => { const i = (data.solder || []).findIndex(s => s.on.some(id => cast[id]?.board == bid)); return i < 0 ? 99 : i; };
  const bEntries = Object.entries(data.boards).sort(([a], [b]) => firstBoard(a) - firstBoard(b));
  const gap = 16, place = {}, wires = Object.fromEntries(variants.map(v => [v.id, []])), boardsAt = {};
  const bSpecs = bEntries.map(([bid, b]) => [bid, b, padsOf(b.part).board]);
  const totalW = bSpecs.reduce((s, [, , b]) => s + b.size[0], 0) + gap * (bSpecs.length - 1), maxH = Math.max(...bSpecs.map(([, , b]) => b.size[1]));
  let bx = -totalW / 2;
  for (const [bid, bSpec, board] of bSpecs) {
    const bCast = Object.fromEntries(Object.entries(cast).filter(([, o]) => !o.beside && !o.in && (o.board || (o.plug && cast[o.plug]?.board)) == bid));
    const r = planOneBoard(board, bCast, data, brain?.id, variants, Math.max(4000, Math.floor(ms / bSpecs.length)), saved, local, blocked);
    if (!r) return { bad: true };
    if (r.bad) return { bad: `${bSpec.name}: ${r.bad}` };
    for (const id of Object.keys(bCast)) place[id] = { ...r.place[id], board: bid };
    for (const v of variants) wires[v.id].push(...r.wires[v.id]);
    boardsAt[bid] = saved?.boards[bid] || { at: [+(bx + board.size[0] / 2).toFixed(1), 0] };
    bx += board.size[0] + gap;
  }
  Object.assign(place, external({ size: [totalW, maxH] }));
  const cables = Object.fromEntries(variants.map(v => [v.id, planCables(data, cast, place, boardsAt, v, wires[v.id])]));
  return validate({ boards: boardsAt, place, wires, cables });
}
