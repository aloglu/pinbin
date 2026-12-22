// Does something lie on a hole that another wire or leg needs? The answer comes from sizes in millimetres, not from the picture.
// The owner found a red wire that had to go into a hole under a black wire. This check runs on the page and in the tests.
TIMER.bodies = () => { // What covers the board, seen from above: a line or a box with a thickness around it
  const at = (k, dx = 0, dy = 0) => { const [x, y] = hole(k); return [x + dx, y + dy]; }, dot = (id, p, r) => ({ id, a: p, b: p, r }), box = (id, p, w, h) => ({ id, p, w: w / 2, h: h / 2 }), res = (id, a, b) => { const p = hole(a), q = hole(b), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l * 2.1, (q[1] - p[1]) / l * 2.1]; return { id, a: [m[0] - u[0], m[1] - u[1]], b: [m[0] + u[0], m[1] + u[1]], r: 1.15 }; };
  return [box('ec11', at('g5', 0, EC.back), 12.2, 12), box('ec11', at('g5', 0, EC.back), 16.8, 2.6), box('btn', at('c11', 0, -2.5 * PITCH), 12, 12), dot('buzz', at('a24', 1.5 * PITCH), 6), dot('led', at('h18', PITCH / 2), 2.9), box('npn', at('d28', 0, .65), 4.8, 3.6), res('r220', 'f14', 'f18'), res('r1000', 'e28', 'g28'),
    ...TIMER.wires().filter(w => w.k == 'link').map(w => ({ id: w.id, a: hole(w.a), b: hole(w.b), r: .62 }))];
};
const awayFrom = (o, [x, y]) => { // Millimetres between a point and the edge of a body
  if (o.p) return Math.hypot(Math.max(0, Math.abs(x - o.p[0]) - o.w), Math.max(0, Math.abs(y - o.p[1]) - o.h)); const [a, b] = [o.a, o.b], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1])) - o.r; };
const cuts = (p, q) => { const s = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return s(p.a, p.b, q.a) * s(p.a, p.b, q.b) < 0 && s(q.a, q.b, p.a) * s(q.a, q.b, p.b) < 0; };
function clashes(pr) { // [what lies on top, the hole, what needs it]
  if (!pr.bodies) return []; const B = pr.bodies(), l = [], need = [...pr.seats.map(([id, k]) => [id, k, .3]), ...pr.wires().flatMap(w => [w.a, w.b].filter(k => k[1] != '.').map(k => [w.id, k, w.k == 'link' ? .4 : 1.24]))]; // The black end of a jumper wire is 2.5 mm wide
  for (const o of B) for (const [id, k, r] of need) if (id != o.id && awayFrom(o, hole(k)) < r) l.push([o.id, k, id]);
  B.filter(o => o.a && /^[gsp]\d/.test(o.id)).forEach((o, i, L) => L.slice(i + 1).forEach(q => { if (cuts(o, q)) l.push([o.id, 'crossing', q.id]); })); return l;
}
{ // A plan with such a mistake shows Stop as its first check
  const was = TIMER.checks; TIMER.checks = () => { const c = clashes(TIMER), name = id => TIMER.wires().find(w => w.id == id)?.t || P[TIMER.obj.ledr && id == 'led' ? 'ledr' : id].name; return [...c.map(([a, k, b]) => ['stop', `${name(a)} is in the way of ${name(b)}`, `Both need the place at ${k}. Do not build this part. Tell your agent.`, [a, b]]), ...colourChecks(TIMER, was())]; };
}
