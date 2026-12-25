// Does something lie on a hole that another wire or leg needs? The answer comes from sizes in millimeters, not from the picture.
// The owner found a red wire that had to go into a hole under a black wire. This check runs on the page and in the tests.
import { hole } from './drawing.js';

export const awayFrom = (o, [x, y]) => { // Millimeters between a point and the edge of a body
  if (o.p) return Math.hypot(Math.max(0, Math.abs(x - o.p[0]) - o.w), Math.max(0, Math.abs(y - o.p[1]) - o.h)); const [a, b] = [o.a, o.b], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1])) - o.r; };
const cuts = (p, q) => { const s = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return s(p.a, p.b, q.a) * s(p.a, p.b, q.b) < 0 && s(q.a, q.b, p.a) * s(q.a, q.b, p.b) < 0; };
export function clashes(pr) { // [what lies on top, the hole, what needs it]
  if (!pr.bodies) return []; const B = pr.bodies(), l = [], need = [...pr.seats.map(([id, k]) => [id, k, .3]), ...pr.wires().flatMap(w => [w.a, w.b].filter(k => k[1] != '.').map(k => [w.id, k, w.k == 'link' ? .4 : 1.24]))]; // The black end of a jumper wire is 2.5 mm wide
  for (const o of B) for (const [id, k, r] of need) if (id != o.id && awayFrom(o, hole(k)) < r) l.push([o.id, k, id]);
  B.filter(o => o.wire).forEach((o, i, L) => L.slice(i + 1).forEach(q => { if (cuts(o, q)) l.push([o.id, 'crossing', q.id]); })); return l;
}
