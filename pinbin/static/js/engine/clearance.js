// Does something lie on a hole that another wire or leg needs? The answer comes from sizes in millimeters, not from the picture.
// The owner found a red wire that had to go into a hole under a black wire. This check runs on the page and in the tests.
export const SLEEVE = 1.24, TOUCH = .15; // Half of the black end of a jumper wire in mm, and how far it may press against the edge of the main board. A wide board leaves about 1.14 mm to the next hole, and the black end then leans a little

export const awayFrom = (o, [x, y]) => { // Millimeters between a point and the edge of a body
  if (o.p) return Math.hypot(Math.max(0, Math.abs(x - o.p[0]) - o.w), Math.max(0, Math.abs(y - o.p[1]) - o.h)); const [a, b] = [o.a, o.b], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1])) - o.r; };
const through = (o, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1; for (let i = 0; i <= n; i++) if (awayFrom(o, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]) < .9) return true; return false; }; // Every half millimeter of the wire
const cuts = (p, q) => { const s = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return s(p.a, p.b, q.a) * s(p.a, p.b, q.b) < 0 && s(q.a, q.b, p.a) * s(q.a, q.b, p.b) < 0; };
export const AIR = 17; // How high a jumper wire is at least, in mm above the holes: its black end is 14 mm long, and then the wire goes up before it bends. Nothing higher can stand under it
export function clashes(pr) { // [what lies on top, the hole, what needs it]
  if (!pr.bodies) return []; const B = pr.bodies(), l = [], need = [...pr.seats.map(([id, k]) => [id, k, .3]), ...pr.wires().flatMap(w => [w.a, w.b].filter(k => k[1] != '.').map(k => [w.id, k, w.k == 'link' ? .4 : SLEEVE]))]; // The black end of a jumper wire is 2.5 mm wide
  for (const o of B) for (const [id, k, r] of need) if (id != o.id && awayFrom(o, pr.point(k)) < r - (r == SLEEVE && o.id == pr.main?.id ? TOUCH : 0)) l.push([o.id, k, id]);
  B.filter(o => o.wire).forEach((o, i, L) => L.slice(i + 1).forEach(q => { if (cuts(o, q)) l.push([o.id, 'crossing', q.id]); }));
  for (const w of pr.wires()) if (w.k != 'link') { const p = pr.path?.(w) || [pr.point(w.a), pr.point(w.b)]; for (const o of B) if (o.high > AIR && p.some((q, i) => i && through(o, p[i - 1], q) && !l.some(c => c[0] == w.id && c[2] == o.id))) l.push([w.id, 'over', o.id]); }
  return l;
}
