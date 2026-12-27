// The places of the names in the picture of a project. Each name is a box with a line to its point.
// A name never covers another name or a ring, and no line crosses another line or goes through a name, as long as there is room.
export const HIGH = 28; // Pixels: how high a name is
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), span = (a, b, c, d) => Math.min(b, d) - Math.max(a, c); // How much two stretches share. Below 0: the space between them

// Where the line ends: at the near side of the box, or in the middle of its top or bottom
export function endOf([x, y], [bx, by, w]) {
  const beside = Math.max(bx - x, x - bx - w), over = Math.max(by - y, y - by - HIGH);
  return beside > over ? [x < bx ? bx : bx + w, by + HIGH / 2] : [bx + w / 2, y < by ? by : by + HIGH];
}
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
export const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0; // Do the lines a to b and c to d cross?
export function through([x, y], [u, v], [bx, by, w], air = 0) { // Does the line go through this box, with some air around it?
  let from = 0, to = 1;
  for (const [p, d, a, b] of [[x, u - x, bx - air, bx + w + air], [y, v - y, by - air, by + HIGH + air]]) {
    if (!d) { if (p <= a || p >= b) return false; continue; }
    const s = (a - p) / d, t = (b - p) / d; from = Math.max(from, Math.min(s, t)); to = Math.min(to, Math.max(s, t));
  }
  return from < to;
}
const RING = 11, AIR = 9; // Pixels: a ring with the space around it, and the air that a new place needs, so that the name can stay there for some time
const onRing = (b, [x, y], air) => { const r = RING + air; return Math.max(0, span(b[0], b[0] + b[2], x - r, x + r)) * Math.max(0, span(b[1], b[1] + HIGH, y - r, y + r)) / (4 * r * r); };
const near = ([a, b], [c, d], [x, y]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l && clamp(((x - a) * (c - a) + (y - b) * (d - b)) / l, 0, 1); return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y); }; // From a line to a point

// What is wrong between two names. 0: nothing
const between = (p, q, air = 0) => (span(p.b[0], p.b[0] + p.w, q.b[0], q.b[0] + q.w) > -3 - air && span(p.b[1], p.b[1] + HIGH, q.b[1], q.b[1] + HIGH) > -3 - air ? 900 : 0)
  + (cross(p.at, p.e, q.at, q.e) ? 600 : 0) + (through(p.at, p.e, q.b, air) ? 600 : 0) + (through(q.at, q.e, p.b, air) ? 600 : 0) + 500 * (onRing(p.b, q.at, air) + onRing(q.b, p.at, air));
const own = (p, legs, air = 0) => 500 * onRing(p.b, p.at, 0) + legs.reduce((n, [a, b]) => n + (through(a, b, p.b, air) ? 500 : 0), 0);
export const faults = (l, legs = []) => l.reduce((n, p, i) => n + own(p, legs) + l.slice(i + 1).reduce((m, q) => m + between(p, q), 0), 0);

const STEPS = [22, 36, 64, 104].flatMap(far => [-14, 12, -44, 22, 44, -72, 76].map(down => [far, down]));
const NUDGE = [12, 24, 40].flatMap(d => [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]); // Small moves from the place where a name is
// l: { at: the point, w: the width of the name, box: its usual place, end: where its line usually ends }. room: [left, top, right, bottom].
// legs: lines [from, to] of the legs and wires that hang above the holes. No name covers them. avoid: points that a name covers only if there is no other place. was: the places before the view moved a little, from the points, or nothing for a name that is new. Gives each name its place b and the end e of its line.
export function placeNames(l, room, { legs = [], avoid = null, was = null } = {}) {
  const inside = ([x, y], w) => [clamp(x, room[0], Math.max(room[0], room[2] - w)), clamp(y, room[1], Math.max(room[1], room[3] - HIGH)), w];
  const put = (p, box, end) => { const b = inside(box, p.w), moved = b[0] != box[0] || b[1] != box[1]; return { ...p, b, e: end && !moved ? end : endOf(p.at, b) }; };
  const usual = l.map(p => put(p, p.box, p.end)), kept = was && l.map((p, i) => was[i] ? put(p, [p.at[0] + was[i][0], p.at[1] + was[i][1]]) : usual[i]);
  if (kept && !faults(kept, legs)) return kept; // While the view moves, each name stays with its point
  if (!avoid && !faults(usual, legs)) return usual;
  // A new place needs air around it. While the view moves, as few names as possible move, and as little as possible
  let air = kept ? AIR : 0; const covers = p => (avoid || []).reduce((n, [x, y]) => n + (span(p.b[0], p.b[0] + p.w, x - 5, x + 5) > 0 && span(p.b[1], p.b[1] + HIGH, y - 5, y + 5) > 0 ? 8 : 0), 0);
  const stays = (p, i) => { const d = kept ? Math.hypot(p.b[0] - kept[i].b[0], p.b[1] - kept[i].b[1]) : 0; return d ? 60 + d : 0; };
  const alone = (p, i) => own(p, legs, air) + covers(p) + Math.hypot(p.e[0] - p.at[0], p.e[1] - p.at[1]) / 3 + stays(p, i) + l.reduce((n, q, j) => n + (j != i && near(p.at, p.e, q.at) < 7 + air ? 60 : 0), 0);
  const cost = (p, i, all) => alone(p, i) + all.reduce((n, q, j) => n + (j == i ? 0 : between(p, q, air)), 0);
  const places = l.map((p, i) => { const [x, y] = p.at; return [usual[i], ...[...STEPS.flatMap(([far, down]) => [[x + far, y + down], [x - far - p.w, y + down]]), [x - p.w / 2, y + 26], [x - p.w / 2, y - 54], ...kept ? NUDGE.map(([a, b]) => [kept[i].b[0] + a, kept[i].b[1] + b]) : []].map(b => put(p, b))]; });
  let now = kept || usual;
  for (let turn = 0; turn < 3 * l.length && (faults(now, legs) || !kept); turn++) { // Each time, the one change that helps most
    let best = null, most = kept ? 0 : 12; // Without a fault, only for a good reason
    now.forEach((p, i) => {
      if (kept && !own(p, legs) && !now.some((q, j) => j != i && between(p, q))) return;
      const is = cost(p, i, now);
      for (const q of places[i]) { const c = is - cost(q, i, now); if (c > most) { best = [[i, q]]; most = c; } }
      now.forEach((q, j) => { // Two names whose lines cross can change places
        if (j <= i || !cross(p.at, p.e, q.at, q.e)) return;
        const a = put(l[i], p.at[0] < p.b[0] ? q.b : [q.b[0] + q.w - p.w, q.b[1]]), b = put(l[j], q.at[0] < q.b[0] ? p.b : [p.b[0] + p.w - q.w, p.b[1]]), next = now.with(i, a).with(j, b);
        const c = is + cost(q, j, now) - between(p, q, air) - cost(a, i, next) - cost(b, j, next) + between(a, b, air); if (c > most) { best = [[i, a], [j, b]]; most = c; }
      });
    });
    if (!best) { if (!air) break; air = 0; continue; } // No place has air around it, so a tight one must do
    for (const [i, q] of best) now = now.with(i, q);
  }
  return now;
}

// ---- The names of a part with few pins: outside its shape, on the side that is nearer to the pin
const turnOf = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export function hull(points) { // The outline around all points
  const l = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = l => l.reduce((h, p) => { while (h.length > 1 && turnOf(h.at(-2), h.at(-1), p) <= 0) h.pop(); return [...h, p]; }, []).slice(0, -1);
  return l.length < 3 ? l : [...half(l), ...half(l.reverse())];
}
export function reachAt(outline, from, to) { // The left and the right end of the outline between two heights. Nothing if it does not reach there
  const xs = outline.flatMap(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length], a = Math.max(from, Math.min(y, v)), b = Math.min(to, Math.max(y, v)); if (a > b) return [];
    return y == v ? [x, u] : [a, b].map(h => x + (u - x) * (h - y) / (v - y));
  });
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}
export function together(at, near = 6) { // Pins that stand close to each other, in mm, get the same number
  const group = at.map((p, i) => i);
  at.forEach((a, i) => at.forEach((b, j) => { if (j < i && group[i] != group[j] && Math.hypot(...a.map((v, k) => v - b[k])) < near) { const [is, was] = [group[i], group[j]].sort((a, b) => a - b); group.forEach((g, k) => { if (g == was) group[k] = is; }); } }));
  return group;
}
// The names stand under their stripes. If two of them are too close, they move apart as little as possible. xs: the stripes. ws: how wide the names are.
export function spread(xs, ws, from, to) {
  const x = [...xs];
  for (let k = 0; k < 60; k++) {
    for (let i = 1; i < x.length; i++) { const over1 = (ws[i - 1] + ws[i]) / 2 - (x[i] - x[i - 1]); if (over1 > 0) { x[i - 1] -= over1 / 2; x[i] += over1 / 2; } }
    x.forEach((v, i) => x[i] = Math.max(from + ws[i] / 2, Math.min(to - ws[i] / 2, v)));
  }
  return x;
}

const PITCH = 34, HALF = 15, STAY = 40; // Pixels: from one name to the next, half a name, and how much nearer the other side must be before names change sides
// q: the pins on the screen. wide: the widths of the names. group: from together(). room: [left, top, right, bottom]. was: true for each name that stood at the left, false at the right.
// Gives each name { left, at: its left top corner, end: where its line ends }.
export function placeBeside(q, wide, group, outline, room, was = []) {
  const way = q.map((p, i) => { const [a, b] = reachAt(outline, p[1] - HALF, p[1] + HALF) || [p[0], p[0]]; return [p[0] - a + 3 * Math.max(0, room[0] + wide[i] + 14 - a), b - p[0] + 3 * Math.max(0, b + 14 + wide[i] - room[2])]; }); // To the left and to the right. A side without room is far away
  const mean = (g, s) => { const l = way.filter((w, i) => group[i] == g); return l.reduce((a, w) => a + w[s], 0) / l.length; };
  const left = group.map(g => { const d = mean(g, 1) - mean(g, 0), old = was.find((w, i) => group[i] == g && w != null); return old != null && Math.abs(d) < STAY ? old : d >= 0; }), out = [];
  for (const s of [true, false]) {
    const l = q.map((p, i) => i).filter(i => left[i] == s).sort((a, b) => q[a][1] - q[b][1]), y = spread(l.map(i => q[i][1]), l.map(() => PITCH), room[1], room[3]), x = [];
    for (let a = 0, b; a < l.length; a = b) { // Names that touch each other stand in one column
      for (b = a + 1; b < l.length && y[b] - y[b - 1] < PITCH + 2;) b++;
      const r = reachAt(outline, y[a] - HALF, y[b - 1] + HALF), pins = l.slice(a, b).map(i => q[i][0]), e = s ? Math.min(...pins.map(v => v - 26), r ? r[0] - 14 : 1 / 0) : Math.max(...pins.map(v => v + 26), r ? r[1] + 14 : -1 / 0);
      const most = Math.max(...l.slice(a, b).map(i => wide[i])), end = s ? Math.max(room[0] + most, e) : Math.min(room[2] - most, e); for (let i = a; i < b; i++) x[i] = end;
    }
    for (let again = true; again;) { // Two names whose lines cross change places. This makes the lines shorter each time, so it ends
      again = false; for (let j = 1; j < l.length; j++) for (let i = 0; i < j; i++) if (cross(q[l[i]], [x[i], y[i]], q[l[j]], [x[j], y[j]])) { [l[i], l[j]] = [l[j], l[i]]; again = true; }
    }
    l.forEach((i, j) => { const e = s ? Math.max(room[0] + wide[i], x[j]) : Math.min(room[2] - wide[i], x[j]); out[i] = { left: s, at: [s ? e - wide[i] : e, y[j] - HALF], end: [e, y[j]] }; });
  }
  return out;
}
