// Curved things in numbers only: how round a thing must be, a soft line through points, a soft handle, and a wire or a tape on a reel.
// The flat drawing and the 3D model both use these points, so they cannot differ. Everything is in mm: x to the right, y toward the person, z up.
const pi = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), minus = (a, b) => a.map((v, k) => v - b[k]), long = a => Math.hypot(...a), unit = a => { const l = long(a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0), mix = (a, b, u) => a.map((v, k) => v + (b[k] - v) * u);

// So many sides that no flat one is more than 0.01 mm away from the real circle
export const sidesOf = (r, least = 32) => clamp(4 * Math.ceil(pi / Math.acos(1 - Math.min(.01 / Math.max(r, .01), .9)) / 4), least, 160);

// ---- An outline from an agent is a list of points. Where it turns a little at point after point, a curve was meant. A real corner stays a corner, and so does a long straight side
const SHARP = .65, NEXT = 3; // 37 degrees. A side that is three times as long as the next one is straight
export function curved(l, open = false) {
  const n = l.length, last = open ? n - 1 : n, at = k => open ? l[k] : l[(k + n) % n], side = k => at(k + 1) && at(k) ? minus(at(k + 1), at(k)) : null; if (n < 4) return l;
  const turn = l.map((_, k) => { const a = side(k - 1), b = side(k); return a && b && long(a) > 1e-6 && long(b) > 1e-6 ? Math.atan2(a[0] * b[1] - a[1] * b[0], dot(a, b)) : 0; });
  const small = k => { const t = open ? turn[k] : turn[(k + n) % n]; return t && Math.abs(t) > .01 && Math.abs(t) < SHARP ? Math.sign(t) : 0; };
  const soft = l.map((_, k) => small(k) && [small(k - 1), small(k + 1)].includes(small(k))); // A corner alone is a corner
  const way = l.map((_, k) => { // Where the curve goes at this point. null: a corner
    if (!soft[k]) return null; const a = side(k - 1), b = side(k), p = long(a), q = long(b); return unit(p > NEXT * q ? a : q > NEXT * p ? b : a.map((v, i) => v / p * q + b[i] / q * p));
  });
  const out = []; for (let k = 0; k < last; k++) {
    const a = at(k), b = at(k + 1), c = side(k), d = long(c); out.push(a); let u = way[k], v = way[open ? k + 1 : (k + 1) % n]; if (!u && !v || d < 1e-6) continue;
    const other = w => { const e = unit(c), f = 2 * dot(w, e); return e.map((x, i) => x * f - w[i]); }; u ||= other(v); v ||= other(u); // At a corner, the curve comes in as it goes out
    const bend = Math.acos(clamp(dot(u, v), -1, 1)); if (d * bend / 8 < .008) continue;
    const r = d / bend, steps = clamp(Math.ceil(bend / (2 * Math.acos(1 - Math.min(.01 / r, .5)))), 2, 12), h = d / 3 / Math.cos(bend / 4) ** 2, p = a.map((x, i) => x + u[i] * h), q = b.map((x, i) => x - v[i] * h);
    for (let s = 1; s < steps; s++) { const t = s / steps, w = 1 - t; out.push(a.map((x, i) => w ** 3 * x + 3 * w * w * t * p[i] + 3 * w * t * t * q[i] + t ** 3 * b[i])); }
  }
  if (open) out.push(l.at(-1)); return out;
}
export const corners = l => l.flatMap((p, k) => { const a = l[k - 1], b = l[k + 1]; if (!a || !b) return [p]; const u = minus(p, a), v = minus(b, p); return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], dot(u, v))) > SHARP ? [p, p] : [p]; }); // Twice at each real corner, so that the light changes there at once

// ---- A soft line through points. Only the first three numbers of a point are its place, and the others follow softly
export function through(l, steps = 16) {
  const p = l.filter((q, k) => !k || long(minus(q.slice(0, 3), l[k - 1].slice(0, 3))) > 1e-6); if (p.length < 2) return p;
  const all = [mix(p[0], p[1], -1), ...p, mix(p.at(-1), p.at(-2), -1)], out = [p[0]], gap = (a, b) => Math.sqrt(long(minus(a.slice(0, 3), b.slice(0, 3)))) || 1e-4;
  for (let k = 1; k < all.length - 2; k++) {
    const [a, b, c, d] = all.slice(k - 1, k + 3), r = gap(a, b), s = gap(b, c), t = gap(c, d), m = b.map((v, i) => ((v - a[i]) / r - (c[i] - a[i]) / (r + s) + (c[i] - v) / s) * s), n = c.map((v, i) => ((v - b[i]) / s - (d[i] - b[i]) / (s + t) + (d[i] - v) / t) * s);
    for (let j = 1; j <= steps; j++) { const u = j / steps, u2 = u * u, u3 = u2 * u; out.push(b.map((v, i) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m[i] + (3 * u2 - 2 * u3) * c[i] + (u3 - u2) * n[i])); }
  }
  return out;
}
const ways = l => l.map((_, k) => unit(minus(l[Math.min(k + 1, l.length - 1)].slice(0, 3), l[Math.max(k - 1, 0)].slice(0, 3))));
const along = l => { const s = [0]; for (let k = 1; k < l.length; k++) s.push(s[k - 1] + long(minus(l[k].slice(0, 3), l[k - 1].slice(0, 3)))); return s; };
const pointAt = (l, s, want) => { let k = 1; while (k < s.length - 1 && s[k] < want) k++; return mix(l[k - 1], l[k], clamp((want - s[k - 1]) / (s[k] - s[k - 1] || 1), 0, 1)); };

// ---- A soft handle: rings of points around a line. Each point of the line is [x, y, z, width, height]. Its two ends are round, or flat: cut off
// sweep: only a piece of the way around, such as a cover on a handle. 0 is up, and 90 is to the right, for somebody who goes along the line
export function bodyRings({ line, square = 1, sweep, flat }) {
  const l = through(line, 24), s = along(l), all = s.at(-1), most = Math.max(...l.map(p => Math.max(p[3], p[4]))), way = minus(line.at(-1).slice(0, 3), line[0].slice(0, 3)), up = Math.abs(way[2]) > .8 * long(way) ? [0, -1, 0] : [0, 0, 1];
  const end = p => Math.min(all / 2.2, Math.min(p[3], p[4]) * .5), [e, f] = flat ? [0, 0] : [end(l[0]), end(l.at(-1))], at = [], N = 9;
  const far = most * .6, way3 = d => unit(minus(pointAt(l, s, Math.min(all, d + far)).slice(0, 3), pointAt(l, s, Math.max(0, d - far)).slice(0, 3))); // The way over a longer piece. So a wide place on one side does not turn the handle
  const t = s.map(way3), rings = c => { // A ring where the last one is far away, or where the way or the size changed since then. A flat place needs few
    const out = [e]; let change = 0; for (let k = 1; k < l.length; k++) { change += (Math.abs(l[k][3] - l[k - 1][3]) + Math.abs(l[k][4] - l[k - 1][4])) / most * 60 + long(minus(t[k], t[k - 1])) * 15; if (s[k] < all - f - .02 && s[k] > out.at(-1) + .02 && (s[k] - out.at(-1) > most / 4 || change > c)) { out.push(s[k]); change = 0; } } return [...out, all - f];
  };
  let fine = rings(1); for (let c = 1.4; fine.length > 260; c *= 1.4) fine = rings(c);
  if (flat) at.push([0, 0], [0, 1]); else for (let k = 0; k < N; k++) at.push([e * (1 - Math.cos(k / N * pi / 2)), Math.sin(k / N * pi / 2)]);
  for (const d of fine) at.push([d, 1]);
  if (flat) at.push([all, 1], [all, 0]); else for (let k = N - 1; k >= 0; k--) at.push([all - f * (1 - Math.cos(k / N * pi / 2)), Math.sin(k / N * pi / 2)]);
  const [from, wide] = sweep || [0, 360], m = Math.max(4, Math.ceil(48 * wide / 360)), power = c => Math.sign(c) * Math.abs(c) ** square, edge = Array.from({ length: wide < 360 ? m + 1 : m }, (_, k) => { const a = (from + wide * k / m) * pi / 180; return [power(Math.sin(a)) / 2, power(Math.cos(a)) / 2]; });
  const ring = wide < 360 ? [edge[0], ...edge, edge.at(-1), ...[...edge].reverse().map(p => p.map(v => v * .8))] : edge; // A cover is a thin skin with an inner side
  return at.map(([d, k]) => { const p = pointAt(l, s, d), t = way3(d), right = unit(cross(up, t)), top = cross(t, right); return ring.map(([u, v]) => [0, 1, 2].map(i => p[i] + (right[i] * u * p[3] + top[i] * v * p[4]) * k)); });
}

// ---- A wire or a tape that is wound around a reel. r: the radius of the whole winding, and high: how much of the reel it covers. thick: how thick it is, and wide: only for a tape
export const turnsOf = i => Math.max(1, Math.round(i.high / (i.wide || i.thick)));
export function endLine(i) { // The middle of its loose end. It lies on the winding, goes away from it in a straight line, and then through the points of end
  const [first] = i.end, R = i.r + i.thick / 2, d = Math.hypot(first[0], first[1]), leaves = Math.atan2(first[1], first[0]) - (d > R * 1.02 ? Math.acos(R / d) : .3), half = (i.wide || i.thick) / 2, z = clamp(first[2], half, Math.max(half, i.high - half)), on = [];
  for (let k = 0; k <= 9; k++) { const a = leaves - 1.4 * (1 - k / 9), r = R - i.thick * .9 * Math.max(0, 1 - k / 4); on.push([r * Math.cos(a), r * Math.sin(a), z]); }
  return through([...on, ...i.end], 10);
}
const weave = (u, v, w) => { const s = w / 2.5; return Math.cos(pi * (u + v) / s) * Math.cos(pi * (u - v) / s); }; // Thin wires that cross each other, from -1 (deep) to 1 (high)
// Rows of points. Each point is [x, y, z, how light it is]. The winding is one long strip, and its last row closes it
export function windingRows(i) {
  const n = turnsOf(i), pitch = i.high / n, tape = !!i.wide, m = !tape ? 6 : i.woven ? 12 : 6, around = tape && i.woven ? clamp(Math.ceil(2 * pi * i.r / (i.wide / 9)), 64, 800) : sidesOf(i.r, 48), out = [];
  for (let k = -Math.ceil(around / 2); k <= around * (n + .5); k++) { // Half a turn more at both ends, which its flat ends cut off
    const a = k / around * 2 * pi, z = pitch * k / around, loose = .08 * (1 + Math.sin(a * .37) * Math.cos(a * .11)), row = []; // A real winding is not perfect
    for (let j = 0; j <= m; j++) {
      const v = j / m * 2 - 1, bulge = tape ? (1 - Math.abs(v) ** 8) * .5 : Math.sqrt(1 - v * v) * .5, w = i.woven ? weave(a * i.r, v * pitch / 2, pitch) : 0, r = i.r - i.thick * (.5 - bulge + loose * bulge * 2 - w * bulge * .25);
      row.push([r * Math.cos(a), r * Math.sin(a), clamp(z + v * pitch / 2, 0, i.high), i.woven ? .72 + .28 * w : 1]);
    }
    out.push(row);
  }
  return out;
}
export function endRings(i) { // The loose end: a round wire, or a flat tape that stands on its edge as on the reel
  const l = endLine(i), s = along(l), all = s.at(-1), step = i.woven ? i.wide / 9 : Math.max(i.thick * .6, .4), n = clamp(Math.ceil(all / step), 8, 600), pts = Array.from({ length: n + 1 }, (_, k) => pointAt(l, s, all * k / n)), t = ways(pts), w = i.wide / 2, h = i.thick / 2, M = i.woven ? 12 : 6;
  const flat = v => [...Array.from({ length: M + 1 }, (_, j) => [h, (j / M * 2 - 1) * w * .96]), [h * .5, w], [-h * .5, w], ...Array.from({ length: M + 1 }, (_, j) => [-h, (1 - j / M * 2) * w * .96]), [-h * .5, -w], [h * .5, -w]].map(([a, b]) => { const q = i.woven && Math.abs(b) < w ? weave(v, b, i.wide) : 0; return [a * (1 + q * .25), b, i.woven ? .72 + .28 * q : 1]; });
  const round = Array.from({ length: 14 }, (_, k) => [h * Math.cos(k / 7 * pi), h * Math.sin(k / 7 * pi), 1]);
  return pts.map((p, k) => { const side = unit(cross([0, 0, 1], t[k])), up = cross(t[k], side); return (i.wide ? flat(all * k / n) : round).map(([a, b, c]) => [...[0, 1, 2].map(j => p[j] + side[j] * a + up[j] * b), c]); });
}
