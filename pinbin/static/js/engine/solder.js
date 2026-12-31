// Wires on the back of a board that you solder: is each one right, and how does it bend? It knows no project, and it works in millimeters from the middle of the board, seen from the side with the parts.
// The planner that finds the ways is node/solder-planner.js.
export const SOLDER = { pad: .95, wire: .5, gap: .1, edge: 1.2, step: .635 }; // Half widths of a solder point and a wire, the least space between two things, and how far a wire stays from the edge
SOLDER.clear = SOLDER.pad + SOLDER.wire + SOLDER.gap; SOLDER.beside = 2 * SOLDER.wire + SOLDER.gap;
export const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0, u = p[0] - a[0] - t * dx, v = p[1] - a[1] - t * dy; return Math.sqrt(u * u + v * v); };
export const segCross = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
export const lineCross = (p, q) => { let n = 0; for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) if (segCross(p[i - 1], p[i], q[j - 1], q[j])) n++; return n; }, lineLen = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);

// need: the board (cols, rows, pitch, size), its posts, how many wires a point can have (most), the points that must stay free (always), and the pairs that need a wire of their own (together)
export function solderCheck(need) {
  const { cols, rows, pitch } = need, XY = ([c, r]) => [(c - (cols + 1) / 2) * pitch, (r - (rows + 1) / 2) * pitch], half = need.size.map(v => v / 2);
  const parted = W => (need.together || []).filter(([a, b]) => !W.some(w => w.a == a && w.b == b || w.a == b && w.b == a)); // Points that need a wire of their own between them, such as a capacitor and the part that it helps
  // Everything that is wrong with the wires of a board, also with wires that a person planned. It does not use the search.
  function judge(W, at, nets) { // nets: what must be joined, by name. Without it, only the ways of the wires are checked.
    const P = Object.fromEntries(Object.entries(at).map(([k, h]) => [k, XY(h)])), used = [...new Set([...W.flatMap(w => [w.a, w.b]), ...(need.always || [])])], bad = [], cross = []; const n = { ...need.ends };
    for (const w of W) { const p = w.path; for (const [q, k] of [[p[0], w.a], [p.at(-1), w.b]]) if (Math.hypot(q[0] - P[k][0], q[1] - P[k][1]) > .02) bad.push(['misses', k, w.a + '-' + w.b]); for (const k of [w.a, w.b]) n[k] = (n[k] || 0) + 1;
      for (const k of used) if (k != w.a && k != w.b && p.some((b, i) => i && segDist(P[k], p[i - 1], b) < SOLDER.clear - .05)) bad.push(['covers', k, w.a + '-' + w.b]); if (p.some(q => Math.abs(q[0]) > half[0] - SOLDER.edge + .3 || Math.abs(q[1]) > half[1] - SOLDER.edge + .3) || need.posts.some(q => p.some((b, i) => i && segDist(q, p[i - 1], b) < q[2] + SOLDER.wire - .05))) bad.push(['off the board', '', w.a + '-' + w.b]); }
    for (const [a, b] of parted(W)) bad.push(['not direct', a, b]);
    for (const k in n) if (n[k] > need.most) bad.push(['too many wires', k, '']);
    for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const c = lineCross(W[i].path, W[j].path); if (c) cross.push([W[i].a + '-' + W[i].b, W[j].a + '-' + W[j].b, c]); }
    if (nets) bad.push(...traced(W, nets)); const crossings = cross.reduce((s, c) => s + c[2], 0), len = W.reduce((s, w) => s + lineLen(w.path), 0), bends = W.reduce((s, w) => s + w.path.length - 2, 0); return { bad, cross, crossings, len, bends, score: bad.length * 400 + crossings * 40 + len * .35 + bends * 3 };
  }
  return { XY, half, parted, judge };
}
function traced(W, nets) { // Follows the wires from point to point, and compares the result with the connections that the project asks for
  const up = {}, f = k => up[k] === undefined ? k : up[k] = f(up[k]), bad = [], home = {}, all = new Set(Object.values(nets).flat()); for (const w of W) { const [a, b] = [f(w.a), f(w.b)]; if (a != b) up[a] = b; else bad.push(['too many wires', w.b, w.a + '-' + w.b]); for (const k of [w.a, w.b]) if (!all.has(k)) bad.push(['not in the plan', k, w.a + '-' + w.b]); }
  for (const n in nets) { const r = [...new Set(nets[n].map(f))]; if (r.length > 1) bad.push(['not joined', nets[n].find(k => f(k) != r[0]), n]); for (const g of r) { if (home[g] && home[g] != n) bad.push(['joined by mistake', n, home[g]]); home[g] ||= n; } } return bad;
}
// Bends of a real wire are round. The points have the same distance, so a drawing can use them as they are.
export function softPath(path, r = 1, d = 1.2) {
  const p = [path[0]], go = (a, b, m) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * m / l, a[1] + (b[1] - a[1]) * m / l]; }; for (let i = 1; i < path.length - 1; i++) { const [a, q, b] = [path[i - 1], path[i], path[i + 1]], m = Math.min(r, Math.hypot(a[0] - q[0], a[1] - q[1]) / 2, Math.hypot(b[0] - q[0], b[1] - q[1]) / 2), u = go(q, a, m), v = go(q, b, m); for (let k = 0; k < 5; k++) { const t = k / 4; p.push([0, 1].map(j => (1 - t) ** 2 * u[j] + 2 * t * (1 - t) * q[j] + t * t * v[j])); } } p.push(path.at(-1));
  const len = lineLen(p), n = Math.max(6, Math.ceil(len / d)), out = []; let i = 1, done = 0; for (let k = 0; k < n; k++) { const t = len * k / n; for (;;) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (done + l >= t || i == p.length - 1) { out.push(l ? go(p[i - 1], p[i], t - done) : p[i]); break; } done += l; i++; } } return [...out, p.at(-1)];
}
